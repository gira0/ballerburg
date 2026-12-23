#!/usr/bin/env python3
"""Static field map of the weapon slot record (P4.1w): which instructions read or write each field.

  python3 -I tools_src/weapon_slot_access.py [--exe PATH] [--field 0x04] [--json OUT]
  python3 -I tools_src/weapon_slot_access.py --selfcheck

Scans the disassembly (objdump -d -M intel) of Ballerburg.exe for memory operands whose
displacement lies in the slot block of player 0 (0x237ff02 + field, the slot base used by
FUN_004241f0). Other players and slots use an index register with the same displacement, so one
displacement covers all of them. An access is classified by its mnemonic and operand position:
write = memory destination of mov/store-like mnemonics, rmw = memory destination of an arithmetic
or bit operation, read = memory source or cmp/test. lea is an address computation, not an access.

Limits: an access through a pointer to the record (no displacement) is not seen; the field map
describes the code that uses the constant displacement only. Contains no game bytes.
"""
import argparse
import json
import re
import subprocess
import sys

REC_BASE = 0x237FF02          # record +0 (type word) for player 0, slot 0
SCAN_LO, SCAN_HI = 0x237FF00, 0x237FF40   # displacement window: records +(-2)..+0x3e
DEFAULT_EXE = "extracted/exe/Ballerburg.exe"

LINE = re.compile(r"^\s*([0-9a-f]+):\t(\S+)\s*(.*)$")
MEM = re.compile(r"(BYTE|WORD|DWORD) PTR \[([^\]]*)\]")
DISP = re.compile(r"\+0x([0-9a-f]+)")
WRITE_MNEM = {"mov", "stos", "movs"}
RMW_MNEM = {"add", "sub", "or", "and", "xor", "inc", "dec", "neg", "not", "shl", "shr", "sar",
            "rol", "ror", "adc", "sbb"}
READ_MNEM = {"cmp", "test", "movsx", "movzx", "push", "imul", "mul", "div", "idiv"}
SIZE = {"BYTE": 1, "WORD": 2, "DWORD": 4}


def classify(mnem, operands):
    """Return read/write/rmw for a memory operand. operands is the raw operand text."""
    if mnem == "lea":
        return None
    first = operands.split(",")[0] if operands else ""
    dest_is_mem = "PTR [" in first
    if not dest_is_mem:
        return "read"
    if mnem in WRITE_MNEM:
        return "write"
    if mnem in RMW_MNEM:
        return "rmw"
    if mnem in ("xchg", "cmpxchg", "xadd"):
        return "rmw"
    return "read" if mnem in READ_MNEM else "write"


def scan(lines):
    """Yield (addr, mnemonic, field_offset, size, access, operands) for each record access."""
    for line in lines:
        m = LINE.match(line)
        if not m:
            continue
        addr, mnem, ops = int(m.group(1), 16), m.group(2), m.group(3)
        for size_name, body in MEM.findall(ops):
            d = DISP.search(body)
            if not d:
                continue
            disp = int(d.group(1), 16)
            if not SCAN_LO <= disp < SCAN_HI:
                continue
            access = classify(mnem, ops)
            if access is None:
                continue
            yield addr, mnem, disp - REC_BASE, SIZE[size_name], access, ops


def read_disasm(exe):
    out = subprocess.run(["objdump", "-d", "-M", "intel", "--no-show-raw-insn", exe],
                         check=True, capture_output=True, text=True).stdout
    return out.splitlines()


def field_table(hits):
    table = {}
    for addr, mnem, off, size, access, ops in hits:
        row = table.setdefault(off, {"size": size, "read": [], "write": [], "rmw": []})
        row[access].append(addr)
    return table


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--exe", default=DEFAULT_EXE)
    ap.add_argument("--field", help="only print the accesses to this record offset, e.g. 0x02")
    ap.add_argument("--json", help="write the field table to this file")
    ap.add_argument("--selfcheck", action="store_true")
    args = ap.parse_args(argv)
    if args.selfcheck:
        return selfcheck(args.exe)
    hits = list(scan(read_disasm(args.exe)))
    table = field_table(hits)
    want = int(args.field, 16) if args.field else None
    for off in sorted(table):
        if want is not None and off != want:
            continue
        r = table[off]
        print(f"+0x{off:02x} size {r['size']}: read {len(r['read'])}, write {len(r['write'])}, "
              f"rmw {len(r['rmw'])}")
        if want is not None:
            for kind in ("write", "rmw", "read"):
                for a in r[kind]:
                    print(f"   {kind:5s} {a:#x}")
    if args.json:
        with open(args.json, "w") as f:
            json.dump({f"0x{k:02x}": {"size": v["size"], "read": [hex(a) for a in v["read"]],
                                      "write": [hex(a) for a in v["write"]],
                                      "rmw": [hex(a) for a in v["rmw"]]}
                       for k, v in sorted(table.items())}, f, indent=1)
    return 0


def selfcheck(exe):
    """Asserts the counts reported in notes/P4.1w-reload-countdown.md on the local media."""
    hits = list(scan(read_disasm(exe)))
    table = field_table(hits)
    cd = table[0x02]                      # reload countdown word (bits 0..11) and flag bits (12..15)
    assert cd["size"] == 2
    assert (len(cd["read"]), len(cd["write"]), len(cd["rmw"])) == (36, 14, 2), cd
    assert len(hits) == sum(len(r["read"]) + len(r["write"]) + len(r["rmw"]) for r in table.values())
    assert 0x4099E5 in cd["write"] and 0x408EE6 in cd["write"] and 0x4143CB in cd["write"]
    assert 0x424BB4 in cd["write"] and 0x4254B2 in cd["write"] and 0x4A0F54 in cd["write"]
    assert 0x4143AA in cd["read"]         # per-tick decrement reads the word before writing it back
    assert table[0x06]["size"] == 4 and table[0x1A]["size"] == 1
    print(f"selfcheck ok: {len(hits)} record accesses, {len(table)} field offsets, "
          f"countdown {len(cd['read'])} reads / {len(cd['write'])} writes / {len(cd['rmw'])} rmw")
    return 0


if __name__ == "__main__":
    sys.exit(main())
