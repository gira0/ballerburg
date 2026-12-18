#!/usr/bin/env python3
"""Name vtables by class from MSVC RTTI, read straight from the PE bytes (P1.4j).

For a vtable address V (VA): the Complete Object Locator pointer is the dword at V-4.
The COL's pTypeDescriptor is at COL+12 (RVA when signature == 1, absolute when 0).
The TypeDescriptor's mangled name (".?AV<class>@@") starts at TD+8.
Output: one line per vtable with the class name, the COL VA and the TD VA.

Pure stdlib, no REA. Does not embed game bytes in the repo: output goes to stdout
or the --out file (keep that under extracted_out/).

Usage:
  python3 -I tools_src/vtable_class_names.py extracted/exe/Ballerburg.exe --out extracted_out/vtable-names.tsv
  python3 -I tools_src/vtable_class_names.py --selfcheck   (uses the local exe)
"""
import argparse
import os
import struct
import sys

IMAGE_BASE_DEFAULT = 0x400000

# Vtables named in notes/P1.4i-interior-pointers.md and notes/P1.4e-receiver-types.md.
CANDIDATES = [
    0x4EFBFC,  # sub-object of 0x4d9938 (via 0x4d1cfa)
    0x4EF5EC,  # direct store at 0x47e9e0 offset 0x64
    0x4EE2DC,  # typed by 0x4d1fdc, see 0x401000
    0x4ED9BC,  # root store in 0x401000
    0x4EFD74,  # receiver set of the first six resolved sites in P1.4e
]
# Seen in P1.4h/P1.4i but not vtable-aligned: 0x4ebdb2 (not 4-byte aligned, unverified immediate).


class PE:
    def __init__(self, data):
        self.data = data
        if data[:2] != b"MZ":
            raise ValueError("not an MZ file")
        e_lfanew = struct.unpack_from("<I", data, 0x3C)[0]
        if data[e_lfanew:e_lfanew + 4] != b"PE\0\0":
            raise ValueError("no PE signature")
        nsec = struct.unpack_from("<H", data, e_lfanew + 6)[0]
        opt_size = struct.unpack_from("<H", data, e_lfanew + 20)[0]
        opt = e_lfanew + 24
        self.image_base = struct.unpack_from("<I", data, opt + 28)[0]
        sec = opt + opt_size
        self.sections = []
        for i in range(nsec):
            off = sec + 40 * i
            vsize, vaddr, rawsize, rawptr = struct.unpack_from("<IIII", data, off + 8)
            self.sections.append((vaddr, max(vsize, rawsize), rawptr, rawsize))

    def read(self, va, n):
        rva = va - self.image_base
        for vaddr, size, rawptr, rawsize in self.sections:
            if vaddr <= rva < vaddr + size:
                foff = rawptr + (rva - vaddr)
                if rva - vaddr + n > rawsize:
                    return None
                return self.data[foff:foff + n]
        return None

    def dword(self, va):
        b = self.read(va, 4)
        return None if b is None else struct.unpack("<I", b)[0]


def type_name(pe, va):
    """Return (class name, col_va, td_va) for the vtable at va, or None."""
    col = pe.dword(va - 4)
    if col is None:
        return None
    sig = pe.dword(col)
    if sig not in (0, 1):
        return None
    td_field = pe.dword(col + 12)
    if td_field is None:
        return None
    td = td_field + pe.image_base if sig == 1 else td_field
    raw = pe.read(td + 8, 160)
    if raw is None or not raw.startswith(b".?A"):
        return None
    end = raw.find(b"\0")
    mangled = raw[:end].decode("ascii", "replace")
    # ".?AVCMapPtrToPtr@@" -> "CMapPtrToPtr"; ".?AUfoo@@" is a struct
    body = mangled[4:]
    if body[:1] in ("V", "U", "W"):
        body = body[1:]
    name = body.split("@")[0]
    return name, col, td


def run(path, out=None):
    with open(path, "rb") as f:
        data = f.read()
    pe = PE(data)
    rows = []
    for va in CANDIDATES:
        r = type_name(pe, va)
        if r is None:
            rows.append((va, "-", "-", "-"))
        else:
            name, col, td = r
            rows.append((va, name, col, td))
    lines = ["vtable_va\tclass\tcol_va\ttd_va"]
    for va, name, col, td in rows:
        fmt = lambda x: x if isinstance(x, str) else "0x%x" % x
        lines.append("%s\t%s\t%s\t%s" % (fmt(va) if isinstance(va, str) else "0x%x" % va,
                                          name, fmt(col), fmt(td)))
    text = "\n".join(lines) + "\n"
    if out:
        os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
        with open(out, "w") as f:
            f.write(text)
    sys.stdout.write(text)
    return rows


def selfcheck():
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extracted", "exe", "Ballerburg.exe")
    path = os.path.normpath(path)
    if not os.path.exists(path):
        print("selfcheck: media missing, skipped", file=sys.stderr)
        return 0
    rows = run(path, None)
    got = {va: name for va, name, _, _ in rows}
    with open(path, "rb") as f:
        pe = PE(f.read())
    # The four named sub-object vtables must resolve to a class (they are real vtables).
    for va in (0x4EFBFC, 0x4EF5EC, 0x4EE2DC, 0x4EFD74):
        assert got[va] != "-", "vtable 0x%x has no RTTI" % va
    # Every vtable VA must be 4-byte aligned and its first slot must be a code pointer into .text.
    for va in CANDIDATES:
        assert va % 4 == 0, "0x%x not aligned" % va
        slot0 = pe.dword(va)
        assert slot0 is not None and 0x401000 <= slot0 < 0x4EC000, "0x%x slot0 0x%s not in .text" % (va, slot0)
    print("selfcheck ok")
    return 0


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("exe", nargs="?")
    ap.add_argument("--out")
    ap.add_argument("--selfcheck", action="store_true")
    a = ap.parse_args()
    if a.selfcheck:
        return selfcheck()
    if not a.exe:
        ap.error("exe required")
    run(a.exe, a.out)
    return 0


if __name__ == "__main__":
    sys.exit(main())
