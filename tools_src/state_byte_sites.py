#!/usr/bin/env python3
"""Classify the 37 references to the state byte 0x023A383B as writes or reads (P3.11b).

Reads the instruction at each xref address with objdump (Intel syntax) from the
local game copy and sorts it into: immediate write (value known), register write
(value comes from AL/BL, see the notes), or read.

Usage:
  python3 -I tools_src/state_byte_sites.py extracted/exe/Ballerburg.exe
  python3 -I tools_src/state_byte_sites.py --selfcheck extracted/exe/Ballerburg.exe

The address list is the output of REA `xrefs 0x23A383B` (Ghidra 12.2). No game bytes
are embedded: the output is addresses, mnemonics and operand text only.
"""
import os
import re
import subprocess
import sys

STATE = 0x023A383B
XREFS = [
    0x40ED58, 0x40FA5E, 0x4318D6, 0x43A047, 0x43A379, 0x43C4CA, 0x43C4EB,
    0x45C46A, 0x45DFDD, 0x45E317, 0x45E9AC, 0x45EAB0, 0x45EBFC, 0x45EC0B,
    0x45EC2A, 0x481981, 0x48552D, 0x4855DC, 0x48569C, 0x4857CE, 0x485A44,
    0x485B60, 0x485C1B, 0x485CD5, 0x485DAD, 0x485DCE, 0x485E2E, 0x485E54,
    0x485E72, 0x485E8A, 0x485F1E, 0x485F61, 0x486008, 0x486150, 0x4861B0,
    0x4861C6, 0x486C96,
]
LINE = re.compile(r"^\s*([0-9a-f]+):\t[0-9a-f ]+\t(.*)$")
REG8 = {"al", "bl", "cl", "dl"}


def decode(exe, addr):
    out = subprocess.run(
        ["objdump", "-d", "-M", "intel", f"--start-address={hex(addr - 0x40)}",
         f"--stop-address={hex(addr + 0x10)}", exe],
        capture_output=True, text=True, check=True).stdout
    for line in out.splitlines():
        m = LINE.match(line)
        if m and int(m.group(1), 16) == addr and not m.group(2).startswith(".byte"):
            return m.group(2).strip()
    raise SystemExit(f"no instruction decoded at {hex(addr)}")


def classify(text):
    """Return ('imm', value) | ('reg', name) | ('read', None) for an instruction text."""
    mnem, _, ops = text.partition(" ")
    ops = ops.strip().lower()
    ops = re.sub(r"(byte|dword|word)\s+ptr\s+", "", ops)
    ops = ops.replace(" ", "")
    if "ds:0x23a383b" not in ops and "[0x23a383b]" not in ops:
        raise SystemExit(f"no state operand in: {text}")
    dst, _, src = ops.partition(",")
    if dst in ("ds:0x23a383b", "[0x23a383b]"):
        if mnem != "mov":
            raise SystemExit(f"unexpected store form: {text}")
        if re.fullmatch(r"0x[0-9a-f]+", src):
            return ("imm", int(src, 16))
        if src in REG8:
            return ("reg", src.upper())
        raise SystemExit(f"unclassified store: {text}")
    if src in ("ds:0x23a383b", "[0x23a383b]") and dst:
        return ("read", None)
    raise SystemExit(f"unclassified instruction: {text}")


def scan(exe):
    result = []
    for a in XREFS:
        kind, val = classify(decode(exe, a))
        result.append((a, kind, val))
    return result


def main(argv):
    selfcheck = "--selfcheck" in argv
    args = [a for a in argv if a != "--selfcheck"]
    if not args:  # default: the local copy next to this tool
        args = [os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extracted", "exe", "Ballerburg.exe")]
    if len(args) != 1:
        raise SystemExit(__doc__)
    rows = scan(args[0])
    imm = [r for r in rows if r[1] == "imm"]
    reg = [r for r in rows if r[1] == "reg"]
    rd = [r for r in rows if r[1] == "read"]
    if not selfcheck:
        for a, k, v in rows:
            print(f"{a:#08x} {k:4} {'' if v is None else (hex(v) if isinstance(v, int) else v)}")
    print(f"total={len(rows)} imm_writes={len(imm)} reg_writes={len(reg)} reads={len(rd)}")
    by_value = {}
    for _, _, v in imm:
        by_value[v] = by_value.get(v, 0) + 1
    print("immediate writes by value:", dict(sorted(by_value.items())))
    if selfcheck:
        assert len(rows) == 37, len(rows)
        assert len(set(XREFS)) == 37
        assert len(imm) == 20, len(imm)
        assert len(reg) == 9, len(reg)
        assert len(rd) == 8, len(rd)
        assert by_value == {0: 8, 1: 4, 2: 3, 3: 5}, by_value
        assert sorted(a for a, _, _ in rows) == sorted(XREFS)
        print("selfcheck ok")


if __name__ == "__main__":
    main(sys.argv[1:])
