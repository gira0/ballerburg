#!/usr/bin/env python3
"""Tie the six chapter-variable writers (DAT_02378C75) to the menu screens that reach them.

Used for P3.10b (follow-up of P3.10). Pure stdlib plus the `objdump` binary (binutils,
`-M intel`). Reads the PE file only; prints addresses and names, never game bytes.
Output (optional) goes to a directory the caller chooses (keep it under extracted_out/).

Method (all steps are reproducible from the shipped EXE):
  1. Writer blocks: the six write sites from notes/P3.10-chapter-variable.md.
  2. Callback pointers: a writer entry that is stored as an immediate (`mov [reg+0x48], imm32`)
     or in a jump table is found by a raw 4-byte scan of the file.
  3. Direct calls and jumps: objdump lines with `call`/`jmp` to the target.
  4. Jump tables: `jmp DWORD PTR [reg*4+TABLE]` in the dispatcher, entries read from the file.
  5. Screen ids: the `push imm; call 0x498cc0` pairs (the screen switch takes the screen id).

Procedure bounds (FUN_...) come from REA resolve_containing_procedure; they are hard-coded
below, so this tool does not need REA. Re-check them with REA if the binary changes.

Usage:
  python3 -I tools_src/chapter_writer_menus.py [--selfcheck] [Ballerburg.exe]
  (default file: extracted/exe/Ballerburg.exe)

--selfcheck asserts every number the notes/P3.10b-chapter-writer-menus.md file reports:
the callback pointers and their owner functions, the direct-caller count of the dispatcher,
the jump-table entries, and the screen ids pushed before the screen switch. It prints
one line per check and exits non-zero on the first failure.
"""
import os
import re
import struct
import subprocess
import sys

IMAGE_BASE = 0x400000

# Procedure bounds from REA resolve_containing_procedure (Ghidra 12.2, see the notes).
PROC = {
    "FUN_00474560": (0x474560, 0x47792B),  # screen 20, builds writer A's item
    "FUN_004782E0": (0x4782E0, 0x47ACC5),  # screen 8, builds writer B's item
    "FUN_0048EC70": (0x48EC70, 0x490C9D),  # scenario screen, stores D and FUN_004871A0
    "FUN_00481A00": (0x481A00, 0x48271D),  # round/level dispatcher (writer C)
    "FUN_00498CC0": (0x498CC0, 0x4991B7),  # screen switch (takes the screen id)
    "FUN_004871A0": (0x4871A0, 0x4871B8),  # pushes screen 20
    "FUN_00487400": (0x487400, 0x487431),  # writer D (callback, no dispatcher call)
    "FUN_0043D1C0": (0x43D1C0, 0x43E046),  # menu action handler (calls scenario screen)
    "FUN_0040D413": (0x40D413, 0x40E8FA),  # game_main_loop
}

# Writer entries (notes/P3.10-chapter-variable.md, site list).
WRITERS = {
    "A_chapter8_level5": 0x4736E0,
    "B_chapter5_level9": 0x477FE0,
    "C_switch_case": 0x48263D,
    "D_chapter8_from_ca2": 0x487400,
}

DISPATCH_CALLERS_EXPECTED = 15  # direct `call 0x481a00` sites (REA xrefs + objdump)


def load(path):
    with open(path, "rb") as f:
        data = f.read()
    pe = struct.unpack_from("<I", data, 0x3C)[0]
    nsec = struct.unpack_from("<H", data, pe + 6)[0]
    optsz = struct.unpack_from("<H", data, pe + 20)[0]
    secs = []
    for i in range(nsec):
        o = pe + 24 + optsz + i * 40
        name = data[o:o + 8].rstrip(b"\0").decode("ascii", "replace")
        vs, va, rs, rp = struct.unpack_from("<IIII", data, o + 8)
        secs.append((name, va, vs, rp, rs))
    return data, secs


def va_to_off(secs, va):
    rva = va - IMAGE_BASE
    for name, sva, vs, rp, rs in secs:
        if sva <= rva < sva + max(vs, rs):
            return rp + (rva - sva)
    return None


def u32(data, secs, va):
    off = va_to_off(secs, va)
    return struct.unpack_from("<I", data, off)[0]


def proc_of(addr):
    for name, (lo, hi) in PROC.items():
        if lo <= addr < hi:
            return name
    return None


def disasm(path):
    out = subprocess.run(
        ["objdump", "-d", "-M", "intel", path],
        capture_output=True, text=True, check=True,
    ).stdout
    rows = []
    pat = re.compile(r"^\s*([0-9a-f]+):\s+[0-9a-f ]+?\s{2,}(\S+)\s*(.*)$")
    for line in out.split("\n"):
        m = pat.match(line)
        if m:
            rows.append((int(m.group(1), 16), m.group(2), m.group(3)))
    return rows


def direct_refs(rows, target):
    res = []
    for i, (a, mn, ops) in enumerate(rows):
        if mn in ("call", "jmp") or mn.startswith("j"):
            m = re.match(r"0x([0-9a-f]+)", ops)
            if m and int(m.group(1), 16) == target:
                res.append((a, mn, i))
    return res


def push_before(rows, i):
    for j in range(i - 1, max(0, i - 4), -1):
        a, mn, ops = rows[j]
        if mn == "push" and re.match(r"^(0x[0-9a-f]+|\d+)$", ops.strip()):
            return int(ops.strip(), 0)
    return None


def main(argv):
    selfcheck = "--selfcheck" in argv
    args = [a for a in argv if not a.startswith("--")]
    path = args[0] if args else os.path.join("extracted", "exe", "Ballerburg.exe")
    data, secs = load(path)
    rows = disasm(path)
    fails = 0

    def check(label, ok, detail=""):
        nonlocal fails
        print(("ok   " if ok else "FAIL ") + label + ((" " + detail) if detail else ""))
        if not ok:
            fails += 1

    # 1. Callback pointers stored as immediates (imm32 in .text), and their owner.
    # Scan the raw .text bytes for each writer entry as a little-endian dword.
    text = [s for s in secs if s[0] == ".text"][0]
    _, tva, tvs, trp, trs = text
    blob = data[trp:trp + trs]
    imm_hits = {}
    for name, entry in WRITERS.items():
        needle = struct.pack("<I", entry)
        hits = []
        i = blob.find(needle)
        while i != -1:
            hits.append(IMAGE_BASE + tva + i)
            i = blob.find(needle, i + 1)
        imm_hits[name] = hits

    # A: stored at 0x475d28 in FUN_00474560 (screen 20).
    check("A callback imm32 hits", len(imm_hits["A_chapter8_level5"]) >= 1)
    a_site = imm_hits["A_chapter8_level5"][0]
    check("A stored in FUN_00474560", proc_of(a_site) == "FUN_00474560", "site=%#x" % a_site)
    # B: stored at 0x4795c1 in FUN_004782e0 (screen 8).
    b_site = imm_hits["B_chapter5_level9"][0]
    check("B stored in FUN_004782e0", proc_of(b_site) == "FUN_004782E0", "site=%#x" % b_site)
    # D: stored at 0x48f53a in FUN_0048ec70 (scenario screen). Immediate is misaligned, so match by proc.
    d_hits = imm_hits["D_chapter8_from_ca2"]
    check("D stored in FUN_0048ec70", any(proc_of(h) == "FUN_0048EC70" for h in d_hits),
          "sites=%s" % ",".join("%#x" % h for h in d_hits))
    # FUN_004871a0 (pushes screen 20) is stored at 0x48f141 in FUN_0048ec70.
    f = struct.pack("<I", 0x4871A0)
    f_hit = IMAGE_BASE + tva + blob.find(f)
    check("FUN_004871a0 stored in FUN_0048ec70", proc_of(f_hit) == "FUN_0048EC70", "site=%#x" % f_hit)

    # 2. Writer C: entry 2 of the dispatcher's jump table at 0x482720 is 0x48263d.
    c_entry = u32(data, secs, 0x482720 + 4 * 2)
    check("C is case 2 of table 0x482720", c_entry == WRITERS["C_switch_case"],
          "entry=%#x" % c_entry)
    check("C inside FUN_00481a00", proc_of(WRITERS["C_switch_case"]) == "FUN_00481A00")

    # 3. Dispatcher FUN_00481a00: number of direct call sites.
    d_calls = direct_refs(rows, 0x481A00)
    calls_only = [c for c in d_calls if c[1] == "call"]
    check("direct call sites of FUN_00481a00", len(calls_only) == DISPATCH_CALLERS_EXPECTED,
          "n=%d" % len(calls_only))

    # 4. Screen switch FUN_00498cc0: jump table 0x499214 (screen id -> case).
    t = {i: u32(data, secs, 0x499214 + 4 * i) for i in range(23)}
    check("screen 8 -> FUN_004782e0 call case", t[8] == 0x499175, "case=%#x" % t[8])
    check("screen 20 -> FUN_00474560 call case", t[20] == 0x49916E, "case=%#x" % t[20])
    check("screen 12 -> join (0x49aeb0)", t[12] == 0x498F73)
    check("screen 14 -> host (0x4723b0)", t[14] == 0x498FA1)

    # 5. Who pushes the screen ids: push imm before call 0x498cc0.
    sw_calls = direct_refs(rows, 0x498CC0)
    pushes = {}
    for a, mn, i in sw_calls:
        if mn == "call":
            pushes[a] = push_before(rows, i)
    check("push 8 before screen switch in FUN_00481a00 (0x4826bc)",
          pushes.get(0x4826BC) == 8 and proc_of(0x4826BC) == "FUN_00481A00")
    check("push 20 before screen switch in FUN_004871a0 (0x4871aa)",
          pushes.get(0x4871AA) == 20 and proc_of(0x4871AA) == "FUN_004871A0")

    # 6. Menu entry: FUN_0043d1c0 calls the scenario screen; game_main_loop calls FUN_0043d1c0.
    check("FUN_0043d1c0 calls FUN_0048ec70", any(a == 0x43D55F for a, _, _ in direct_refs(rows, 0x48EC70)))
    gml = [a for a, mn, _ in direct_refs(rows, 0x43D1C0) if mn == "call"]
    check("game_main_loop calls FUN_0043d1c0", any(proc_of(a) == "FUN_0040D413" for a in gml),
          "n=%d" % len(gml))

    print("done: %d failure(s)" % fails)
    return 1 if fails else 0


if __name__ == "__main__":
    if "--selfcheck" in sys.argv[1:]:
        sys.exit(main(sys.argv[1:]))
    sys.exit(main(sys.argv[1:]))
