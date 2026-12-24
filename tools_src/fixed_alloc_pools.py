#!/usr/bin/env python3
"""List every MFC CFixedAlloc pool in the EXE and name its owner (P1.15e).

A pool is found through the constructor 0x4ad948 (block size, blocks per chunk). Every call of the
constructor, destructor, alloc (0x4ad9ac) and free (0x4ada3b) is attributed to the static pool in ECX.
Owners: the four CString pools are picked by size in 0x4d2c71 / 0x4d2cf3. The other four belong to
classes that MFC names itself: CRuntimeClass.CreateObject is the function that allocates from the
pool, and the vtable it stores has RTTI for the same class.
Prints addresses, sizes and MFC class names only.

Usage:
  python3 -I tools_src/fixed_alloc_pools.py extracted/exe/Ballerburg.exe
  python3 -I tools_src/fixed_alloc_pools.py --selfcheck
"""
import argparse
import os
import struct
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from vtable_class_names import PE, type_name  # noqa: E402
from weather_objects import callers, cstr, rel32_target  # noqa: E402

METHODS = {"ctor": 0x4AD948, "dtor": 0x4AD970, "alloc": 0x4AD9AC, "free": 0x4ADA3B}
CSTRING_ALLOC, CSTRING_FREE = 0x4D2C71, 0x4D2CF3
# CRuntimeClass: name, object size, schema, CreateObject, base class, next (static MFC).
RUNTIME_CLASSES = (0x4EE3B0, 0x4EEAC0, 0x4EEAE8, 0x4EFC18)


def ecx_pools(pe, site):
    """Pools passed in ECX at a call site: `mov ecx, imm32` in front of it, or before a jmp to it."""
    out = []
    if pe.read(site - 5, 1) == b"\xb9":
        out.append(pe.dword(site - 4))
    lo = site - 0x40
    code = pe.read(lo, 0x80)
    for i in range(len(code) - 6):
        if code[i] == 0xB9 and code[i + 5] == 0xEB:      # mov ecx, pool / jmp short site
            if lo + i + 7 + struct.unpack_from("b", code, i + 6)[0] == site:
                out.append(struct.unpack_from("<I", code, i + 1)[0])
    return out


def collect(pe):
    pools, sites = {}, {}
    for kind, addr in METHODS.items():
        sites[kind] = callers(pe, addr)
        for site in sites[kind]:
            found = ecx_pools(pe, site)
            assert found, "no pool for call at 0x%x" % site
            for pool in found:
                p = pools.setdefault(pool, {k: [] for k in METHODS})
                p[kind].append(site)
                if kind == "ctor":
                    p["block"] = push_imm(pe, site)
    for p in pools.values():
        p["owner"] = None
        if any(CSTRING_ALLOC <= s < CSTRING_FREE for s in p["alloc"]):
            p["owner"] = "CString"
    for rc in RUNTIME_CLASSES:
        create = pe.dword(rc + 12)
        # The first alloc call at or after CreateObject, and the vtable stored right after it.
        site = min(s for s in sites["alloc"] if s >= create)
        code = pe.read(site, 0x20)
        vtable = pe.dword(site + code.index(b"\xc7", 5) + 2)
        p = pools[ecx_pools(pe, site)[0]]
        p["owner"] = cstr(pe, pe.dword(rc))
        p.update(rtti=(type_name(pe, vtable) or [None])[0], vtable=vtable, create=create,
                 distance=site - create, object_size=pe.dword(rc + 4))
    return pools, sites


def push_imm(pe, site):
    """Block size and blocks per chunk: `push chunk; push block; mov ecx, pool; call ctor`."""
    code = pe.read(site - 12, 7)
    if code[3] == 0x6A and code[5] == 0x6A:              # both imm8
        return code[6], code[4]
    assert code[0] == 0x6A and code[2] == 0x68           # imm8, imm32
    return struct.unpack_from("<I", code, 3)[0], code[1]


def show(pools):
    for a in sorted(pools):
        p = pools[a]
        print("0x%x  %-15s block 0x%x x %d  %s%s" % (
            a, p["owner"], p["block"][0], p["block"][1],
            "  ".join("%s %s" % (k, ",".join(hex(s) for s in p[k])) for k in METHODS),
            "  vtable 0x%x CreateObject 0x%x object size 0x%x" % (p["vtable"], p["create"], p["object_size"])
            if "vtable" in p else ""))


def check(pe, pools, sites):
    # Completeness: 8 pools, each constructed and destroyed once, and no caller left over.
    assert len(pools) == 8
    assert {k: len(v) for k, v in sites.items()} == {"ctor": 8, "dtor": 8, "alloc": 5, "free": 6}
    for p in pools.values():
        assert len(p["ctor"]) == len(p["dtor"]) == len(p["alloc"]) == 1 and p["free"] and p["owner"]
        assert p["block"][1] == 0x40
    # CString: characters + 12-byte header + terminator, rounded up to 4.
    strings = {a: p["block"][0] for a, p in pools.items() if p["owner"] == "CString"}
    assert strings == {a: (n + 13 + 3) & ~3 for a, n in
                       ((0x237D020, 0x40), (0x237CFF8, 0x80), (0x237CFD0, 0x100), (0x237CFA8, 0x200))}
    # The named classes: runtime class, RTTI and object size agree.
    named = {a: p["owner"] for a, p in pools.items() if p["owner"] != "CString"}
    assert named == {0x237E858: "CTempWnd", 0x237EAE0: "CTempGdiObject",
                     0x237EB08: "CTempDC", 0x237ED58: "CTempMenu"}
    for a in named:
        p = pools[a]
        assert p["rtti"] == p["owner"] and p["object_size"] == p["block"][0]
        assert 0 <= p["distance"] < 0x20
    # 0x4d6ab9 returns a block to the CTempWnd pool; its only caller is the unwind funclet 0x4eb6f8.
    assert pools[0x237E858]["free"] == [0x4D6AC2, 0x4E2925]
    assert callers(pe, 0x4D6AB9) == [0x4EB6FB]
    assert rel32_target(pe, 0x4D6AC2) == METHODS["free"]
    # No indirect use: the four method addresses are stored nowhere in the file.
    assert all(struct.pack("<I", a) not in pe.data for a in METHODS.values())


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("exe", nargs="?")
    ap.add_argument("--selfcheck", action="store_true")
    a = ap.parse_args()
    if a.selfcheck and not a.exe:
        a.exe = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                              "..", "extracted", "exe", "Ballerburg.exe"))
        if not os.path.exists(a.exe):
            print("selfcheck: media missing, skipped", file=sys.stderr)
            return 0
    if not a.exe:
        ap.error("exe required")
    with open(a.exe, "rb") as f:
        pe = PE(f.read())
    pools, sites = collect(pe)
    show(pools)
    if a.selfcheck:
        check(pe, pools, sites)
        print("selfcheck ok")
    return 0


if __name__ == "__main__":
    sys.exit(main())
