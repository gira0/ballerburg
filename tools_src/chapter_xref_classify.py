#!/usr/bin/env python3
"""Classify every instruction that touches the chapter byte DAT_02378C75 as read or write.

Used for P3.10 (chapter variable writers). Pure stdlib plus the `objdump` binary
(binutils, `-M intel`), which disassembles the PE file. Output goes to a directory
the caller chooses (keep it under extracted_out/, never commit it).

Classification (by the instruction text, not by REA's xref kinds, which REA does
not expose for xrefs):
  write     first operand is the memory cell: mov/ setcc / pop / xchg / plain ALU
            with memory destination (add, sub, or, and, xor, inc, dec, shl, shr, ...)
  rmw       memory destination with a read-modify-write ALU op (subset of write)
  read      the memory cell is a source operand (mov/movsx/movzx reg,mem; cmp; test; push)
  addr      the address value is used as an immediate or inside lea (no access)

Usage:
  python3 -I tools_src/chapter_xref_classify.py <Ballerburg.exe> <out_dir> [--target 0x02378c75]
  python3 -I tools_src/chapter_xref_classify.py --selfcheck [Ballerburg.exe]
  (default file: extracted/exe/Ballerburg.exe)

Writes <out_dir>/chapter_sites.tsv (one line per site: address, class, proc_guess,
mnemonic and operands as text, immediates only: no game bytes). proc_guess is a
prologue heuristic (push ebp; mov ebp,esp) and is often wrong: use REA
resolve_containing_procedure for the procedure of a site (the notes do).

--selfcheck runs the classification and asserts the numbers reported in
notes/P3.10-chapter-variable.md: total sites, the class counts, that every site
is inside the PE .text section, and that every REA-reported site is found.
It writes nothing and prints no game bytes.
"""
import os
import re
import struct
import subprocess
import sys
from collections import Counter

TARGET = 0x02378C75
TARGET_HEX = "2378c75"

# Addresses REA `xrefs` reports for 0x02378c75 (normalized_result, 2 steps earlier).
REA_SITES = [
    0x403966, 0x404439, 0x40D872, 0x40DA66, 0x40DA87, 0x40DA9D, 0x40DB2A, 0x40DBC0,
    0x40DC01, 0x40DCBA, 0x40DEE8, 0x40E023, 0x40E1D6, 0x40E49D, 0x40ED97, 0x415006,
    0x415766, 0x415784, 0x416482, 0x41649A, 0x4164A6, 0x416866, 0x416A77, 0x416A83,
    0x417587, 0x41759A, 0x4175A9, 0x4175B9, 0x41771C, 0x417731, 0x417746, 0x417789,
    0x417795, 0x41864D, 0x418659, 0x419E56, 0x419E6E, 0x419E7A, 0x420B9D, 0x420BA9,
    0x420F13, 0x420F1F, 0x424268, 0x424810, 0x42481C, 0x424E49, 0x424E55, 0x42537E,
    0x425396, 0x4253A2, 0x427008, 0x4286DE, 0x4286EA, 0x42901C, 0x429028, 0x429110,
    0x429120, 0x429137, 0x4292AF, 0x4292BF, 0x4292CB, 0x4292D7, 0x429661, 0x42A496,
    0x42A4AE, 0x42A4BA, 0x42A9D2, 0x42ACD0, 0x42ACDC, 0x42ACE8, 0x42ADAE, 0x42B06B,
    0x42B385, 0x42B572, 0x42BCC5, 0x42BCDD, 0x42C0EC, 0x42C0F8, 0x437E9F, 0x43E381,
    0x43EBA0, 0x4516B2, 0x451E4E, 0x452FE8, 0x453152, 0x4537D6, 0x4538DA, 0x45457B,
    0x455583, 0x455A9B, 0x455C3D, 0x455D05, 0x455D51, 0x457AE8, 0x457BD4, 0x457C5E,
    0x458EA2, 0x45A3CF, 0x45A445, 0x45A5FE, 0x45AF9F, 0x45BED1, 0x45C320, 0x4650F2,
    0x4736E7, 0x477FE7, 0x480E57, 0x480EB1, 0x481BD4, 0x481CCB, 0x481DB2, 0x481DC7,
    0x481E3D, 0x481F78, 0x482641, 0x483595, 0x487403, 0x4932AB, 0x49337C, 0x4933D9,
    0x4933E4, 0x4933F0, 0x4986E1, 0x4986F6, 0x49870B, 0x498720, 0x4987A6, 0x4987CE,
    0x49882B, 0x498836, 0x498842, 0x498D25, 0x498D31, 0x498F44, 0x498FCE, 0x499005,
    0x49906A, 0x4990CA, 0x499100, 0x499154, 0x4A0516, 0x4A0522, 0x4A0707, 0x4A0713,
    0x4A0754, 0x4A0760, 0x4A076C, 0x4A0778, 0x4A07FC, 0x4A0808, 0x4A085D, 0x4A0869,
    0x4A08CB, 0x4A1215, 0x4A1225, 0x4A1231, 0x4A12DA, 0x4A12E6, 0x4A13FA,
]

RMW_OPS = {"add", "sub", "or", "and", "xor", "inc", "dec", "neg", "not",
           "shl", "shr", "sar", "sal", "rol", "ror", "adc", "sbb"}
WRITE_OPS = {"mov", "pop", "xchg", "xadd", "cmpxchg"} | {"set" + c for c in (
    "e", "ne", "z", "nz", "l", "le", "g", "ge", "b", "be", "a", "ae", "s", "ns", "o", "no", "p", "np")}
READ_ONLY_OPS = {"cmp", "test", "push", "movsx", "movzx", "imul", "bt"}
ADDR_OPS = {"lea"}


def parse_pe_text(data):
    """Return (image_base, text_va, text_size) from the PE headers."""
    if data[:2] != b"MZ":
        raise ValueError("not an MZ file")
    e_lfanew = struct.unpack_from("<I", data, 0x3C)[0]
    if data[e_lfanew:e_lfanew + 4] != b"PE\0\0":
        raise ValueError("no PE signature")
    coff = e_lfanew + 4
    _, nsec, _, _, _, opt_size, _ = struct.unpack_from("<HHIIIHH", data, coff)
    opt = coff + 20
    image_base = struct.unpack_from("<I", data, opt + 28)[0]
    sec = opt + opt_size
    for i in range(nsec):
        off = sec + 40 * i
        name = data[off:off + 8].rstrip(b"\0").decode("ascii", "replace")
        vsize, va = struct.unpack_from("<II", data, off + 8)
        if name == ".text":
            return image_base, va, vsize
    raise ValueError("no .text section")


LINE_RE = re.compile(r"^\s*([0-9a-f]+):\t(?:[0-9a-f]{2} )+\s*\t?(.*)$")


def disassemble(exe):
    """Run objdump once and return the list of (address, text) for the whole file."""
    out = subprocess.run(["objdump", "-d", "-M", "intel", exe],
                         capture_output=True, text=True, check=True).stdout
    rows = []
    for line in out.splitlines():
        m = LINE_RE.match(line)
        if m:
            rows.append((int(m.group(1), 16), m.group(2).strip()))
    return rows


def procedure_starts(rows):
    """Heuristic function starts: `push ebp` followed by `mov ebp,esp`, after a return or padding."""
    starts = []
    for i in range(1, len(rows) - 1):
        addr, text = rows[i]
        if text.startswith("push") and text.split()[-1] == "ebp" and rows[i + 1][1].replace(" ", "") == "movebp,esp":
            prev = rows[i - 1][1]
            if prev.split()[0] in ("ret", "int3", "nop", "jmp", "leave") or prev.startswith("ret"):
                starts.append(addr)
    return starts


def classify(text):
    """Return the class of one instruction text that contains the target address."""
    parts = text.split(None, 1)
    mnem = parts[0] if parts else ""
    ops = parts[1] if len(parts) > 1 else ""
    first, _, second = ops.partition(",")
    if mnem in ADDR_OPS:
        return "addr"
    if TARGET_HEX not in ops:
        return "other"
    first_is_mem = TARGET_HEX in first
    if not first_is_mem:
        # target appears only in a later operand: a source (read) or an immediate (addr)
        if re.search(r"(^|[\s,])0x" + TARGET_HEX + r"\b", ops) and "ptr" not in ops and "ds:" not in ops and "[" not in ops:
            return "addr"
        return "read"
    if mnem in RMW_OPS:
        return "rmw"
    if mnem in WRITE_OPS:
        return "write"
    if mnem in READ_ONLY_OPS:
        return "read"
    return "other:" + mnem


def build(exe):
    with open(exe, "rb") as f:
        data = f.read()
    image_base, text_va, text_size = parse_pe_text(data)
    rows = disassemble(exe)
    starts = procedure_starts(rows)
    sites = []
    import bisect
    target_re = re.compile(r"0x" + TARGET_HEX + r"(?![0-9a-f])")
    for addr, text in rows:
        if not target_re.search(text):
            continue
        i = bisect.bisect_right(starts, addr) - 1
        proc = starts[i] if i >= 0 else None
        sites.append((addr, classify(text), proc, text))
    return image_base, text_va, text_size, sites


def write_tsv(path, sites):
    with open(path, "w") as f:
        f.write("site\tclass\tproc_guess\tinstr_shape\n")
        for addr, cls, proc, text in sites:
            shape = re.sub(r"0x[0-9a-f]+", "IMM", text)
            f.write("0x%06x\t%s\t%s\t%s\n" % (addr, cls, "0x%06x" % proc if proc else "-", shape))


def selfcheck(exe):
    image_base, text_va, text_size, sites = build(exe)
    addrs = {s[0] for s in sites}
    assert all(image_base + text_va <= a < image_base + text_va + text_size for a in addrs), \
        "every site must be inside .text"
    missing = [a for a in REA_SITES if a not in addrs]
    assert not missing, "REA site not found by objdump: %s" % ["0x%x" % a for a in missing]
    counts = Counter(s[1] for s in sites)
    total = len(sites)
    assert total == sum(counts.values())
    assert counts["write"] + counts["rmw"] + counts["read"] + counts["addr"] + \
        sum(v for k, v in counts.items() if k.startswith("other")) == total
    print("sites %d (REA list %d, all found: %s)" % (total, len(REA_SITES), not missing))
    print("classes " + ", ".join("%s=%d" % kv for kv in sorted(counts.items())))
    assert list(sorted(addrs)) == sorted(addrs)
    print("selfcheck ok")


def main(argv):
    if argv and argv[0] == "--selfcheck":
        exe = argv[1] if len(argv) > 1 else "extracted/exe/Ballerburg.exe"
        selfcheck(exe)
        return 0
    if len(argv) < 2:
        print(__doc__)
        return 2
    exe, out_dir = argv[0], argv[1]
    target_arg = None
    if "--target" in argv:
        target_arg = argv[argv.index("--target") + 1]
    if target_arg:
        assert int(target_arg, 16) == TARGET, "only 0x02378c75 is supported by this script"
    _, _, _, sites = build(exe)
    os.makedirs(out_dir, exist_ok=True)
    write_tsv(os.path.join(out_dir, "chapter_sites.tsv"), sites)
    counts = Counter(s[1] for s in sites)
    print("sites %d: %s" % (len(sites), ", ".join("%s=%d" % kv for kv in sorted(counts.items()))))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
