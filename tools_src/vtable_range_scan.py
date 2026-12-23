#!/usr/bin/env python3
"""Scan a VA range for vtables and name each by MSVC RTTI (P1.10k).

A vtable at V is a 4-byte aligned address where the dword at V-4 is a Complete Object
Locator (COL) pointer, the COL signature is 0 or 1, the COL's TypeDescriptor name starts
with ".?A", and slot 0 at V is a code pointer into .text. Reuses the PE reader and
type_name() from vtable_class_names.py (P1.4j).

Pure stdlib. Output goes to stdout or --out (keep it under extracted_out/).

Usage:
  python3 -I tools_src/vtable_range_scan.py extracted/exe/Ballerburg.exe --lo 0x4ee208 --hi 0x4efb40
  python3 -I tools_src/vtable_range_scan.py --selfcheck
"""
import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from vtable_class_names import PE, type_name  # noqa: E402

TEXT_LO, TEXT_HI = 0x401000, 0x4EC000
RANGE_LO, RANGE_HI = 0x4EE208, 0x4EFB40
# Vtables of the static objects named in P1.15c (outside the range above).
OBJECT_VTABLES = [0x4EE238, 0x4EE250, 0x4EE0E8, 0x4EE228]


def scan(pe, lo, hi):
    found = []
    for va in range(lo, hi + 1, 4):
        r = type_name(pe, va)
        if r is None:
            continue
        slot0 = pe.dword(va)
        if slot0 is None or not (TEXT_LO <= slot0 < TEXT_HI):
            continue
        name, col, td = r
        found.append((va, name, col, td, slot0))
    return found


def run(path, lo, hi, out=None):
    with open(path, "rb") as f:
        pe = PE(f.read())
    rows = scan(pe, lo, hi)
    lines = ["vtable_va\tclass\tcol_va\ttd_va\tslot0"]
    for va, name, col, td, s0 in rows:
        lines.append("0x%x\t%s\t0x%x\t0x%x\t0x%x" % (va, name, col, td, s0))
    text = "\n".join(lines) + "\n"
    if out:
        os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
        with open(out, "w") as f:
            f.write(text)
    sys.stdout.write(text)
    return rows, pe


def selfcheck():
    path = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                         "..", "extracted", "exe", "Ballerburg.exe"))
    if not os.path.exists(path):
        print("selfcheck: media missing, skipped", file=sys.stderr)
        return 0
    rows, pe = run(path, RANGE_LO, RANGE_HI, None)
    vas = [r[0] for r in rows]
    assert len(rows) >= 1, "no vtables found in range"
    assert all(v % 4 == 0 for v in vas), "unaligned vtable"
    assert all(RANGE_LO <= v <= RANGE_HI for v in vas), "outside range"
    got = {r[0]: r[1] for r in rows}
    # Vtables already named by RTTI in P1.4j must come out with the same class.
    assert got.get(0x4EF5EC) == "CEdit", "CEdit 0x4ef5ec not found"
    assert got.get(0x4EE2DC) == "CFile", "CFile 0x4ee2dc not found"
    # 0x4efbfc (CMapPtrToPtr) lies just above the range; it must not be reported here.
    assert 0x4EFBFC not in got, "0x4efbfc is outside the range"
    assert len(rows) >= 34, "expected at least 34 RTTI vtables in range, got %d" % len(rows)
    print("selfcheck ok: %d vtables in 0x%x-0x%x" % (len(rows), RANGE_LO, RANGE_HI))
    return 0


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("exe", nargs="?")
    ap.add_argument("--lo", default="0x%x" % RANGE_LO)
    ap.add_argument("--hi", default="0x%x" % RANGE_HI)
    ap.add_argument("--out")
    ap.add_argument("--selfcheck", action="store_true")
    a = ap.parse_args()
    if a.selfcheck:
        return selfcheck()
    if not a.exe:
        ap.error("exe required")
    run(a.exe, int(a.lo, 0), int(a.hi, 0), a.out)
    return 0


if __name__ == "__main__":
    sys.exit(main())
