#!/usr/bin/env python3
"""Show who owns MFC global lock 13 and the type library cache slot (P1.10na).

Reads Ballerburg.exe directly (stdlib only, no REA) and prints:
  1. the size of the lock table behind 0x4e4685 / 0x4e46f5, from its clean-up loop bounds,
  2. every rel32 call of 0x4e4685 with the constant lock index pushed before it,
  3. every RTTI vtable whose class derives from CCmdTarget, with slots +0x10 (OnFinalRelease),
     +0x18 (GetDispatchIID), +0x20 (GetTypeLibCache) and +0x24 (GetTypeLib),
  4. every place in the file that holds the address of the base GetTypeLibCache.

Usage:
  python3 -I tools_src/typelib_cache_lock.py extracted/exe/Ballerburg.exe
  python3 -I tools_src/typelib_cache_lock.py --selfcheck   (uses the local exe)
"""
import argparse
import os
import struct
import sys

# -I drops the script directory from sys.path; the PE/RTTI reader lives beside this file.
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from vtable_class_names import PE, type_name  # noqa: E402

TEXT = (0x401000, 0x4ED000)
RDATA = (0x4ED000, 0x4FE000)
LOCK, UNLOCK = 0x4E4685, 0x4E46F5
LOCK_TABLE, LOCK_SIZE = 0x237EDE0, 0x18  # array of CRITICAL_SECTION
LOCK_TABLE_END_IMM = 0x4E467B  # imm32 of `cmp ebx, end` at 0x4e4679
BASE_GET_CACHE = 0x4D7362  # xor eax, eax ; ret
# Neighbouring base slots +0x18, +0x1c, +0x24: equal reference counts mean that no vtable
# overrides GetTypeLibCache alone, also not one without RTTI.
SLOT_FAMILY = [0x4D735A, 0x4D735F, BASE_GET_CACHE, 0x4D7365]
NO_RTTI = [0x4ED9E8, 0x4EDC28, 0x4EDF80, 0x4EE0E8]
PUSH_WINDOW = 5  # bytes allowed between `push imm8` and the call


def lock_count(pe):
    return (pe.dword(LOCK_TABLE_END_IMM) - LOCK_TABLE) // LOCK_SIZE


def calls_to(pe, target):
    code = pe.read(TEXT[0], TEXT[1] - TEXT[0])
    pos = code.find(b"\xe8")
    while pos != -1 and pos + 5 <= len(code):
        va = TEXT[0] + pos
        if va + 5 + struct.unpack_from("<i", code, pos + 1)[0] == target:
            yield va
        pos = code.find(b"\xe8", pos + 1)


def lock_index(pe, call_va):
    """Constant of the nearest `push imm8` (6a ib) that ends at most a few bytes before the call."""
    before = pe.read(call_va - PUSH_WINDOW, PUSH_WINDOW)
    at = before.rfind(b"\x6a", 0, PUSH_WINDOW - 1)
    return None if at == -1 else before[at + 1]


def base_classes(pe, vtable):
    """All classes in the RTTI hierarchy of a vtable (signature 0: absolute pointers)."""
    hierarchy = pe.dword(pe.dword(vtable - 4) + 16)
    array = pe.dword(hierarchy + 12)
    names = []
    for i in range(pe.dword(hierarchy + 8)):
        td = pe.dword(pe.dword(array + 4 * i))
        raw = pe.read(td + 8, 160).split(b"\0")[0].decode("ascii", "replace")
        names.append(raw[4:].split("@")[0])
    return names


def rtti_vtables(pe):
    for va in range(RDATA[0] + 4, RDATA[1], 4):
        slot0 = pe.dword(va)
        if slot0 is None or not TEXT[0] <= slot0 < TEXT[1]:
            continue
        named = type_name(pe, va)
        if named:
            yield va, named[0], base_classes(pe, va)


def references(pe, value):
    """VAs of every 4-byte copy of value in the file-backed sections."""
    needle = struct.pack("<I", value)
    found = []
    for vaddr, _, rawptr, rawsize in pe.sections:
        raw = pe.data[rawptr:rawptr + rawsize]
        pos = raw.find(needle)
        while pos != -1:
            found.append(pe.image_base + vaddr + pos)
            pos = raw.find(needle, pos + 1)
    return found


def analyse(path):
    with open(path, "rb") as f:
        pe = PE(f.read())
    vtables = list(rtti_vtables(pe))
    return {
        "locks": lock_count(pe),
        "lock_calls": [(va, lock_index(pe, va)) for va in calls_to(pe, LOCK)],
        "unlock_calls": [(va, lock_index(pe, va)) for va in calls_to(pe, UNLOCK)],
        "cmd_targets": [(va, name, [pe.dword(va + s) for s in (0x10, 0x18, 0x20, 0x24)])
                        for va, name, bases in vtables if "CCmdTarget" in bases],
        "maps": [(va, bases) for va, name, bases in vtables if name == "CTypeLibCacheMap"],
        "refs": references(pe, BASE_GET_CACHE),
        "family_refs": [len(references(pe, f)) for f in SLOT_FAMILY],
    }


def report(r):
    print("locks in table\t%d" % r["locks"])
    for kind in ("lock_calls", "unlock_calls"):
        for va, idx in r[kind]:
            print("%s\t0x%x\t%s" % (kind[:-6], va, "?" if idx is None else idx))
    print("vtable\tclass\t+0x10\t+0x18\t+0x20\t+0x24")
    for va, name, slots in r["cmd_targets"]:
        print("0x%x\t%s\t%s" % (va, name, "\t".join("0x%x" % s for s in slots)))
    for va, bases in r["maps"]:
        print("cache map vtable\t0x%x\t%s" % (va, " < ".join(bases)))
    print("references to 0x%x\t%d\t%s" % (BASE_GET_CACHE, len(r["refs"]),
                                         " ".join("0x%x" % v for v in r["refs"])))
    print("references per base slot\t%s" % " ".join(
        "0x%x:%d" % pair for pair in zip(SLOT_FAMILY, r["family_refs"])))


def default_exe():
    return os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                         "..", "extracted", "exe", "Ballerburg.exe"))


def selfcheck():
    path = default_exe()
    if not os.path.exists(path):
        print("selfcheck: media missing, skipped", file=sys.stderr)
        return 0
    r = analyse(path)
    assert r["locks"] == 17, r["locks"]
    assert all(i is not None and i < 17 for _, i in r["lock_calls"] + r["unlock_calls"])
    assert [va for va, i in r["lock_calls"] if i == 13] == [0x4B7712, 0x4B7742, 0x4D73C9]
    assert [va for va, i in r["unlock_calls"] if i == 13] == [0x4B772C, 0x4B784F, 0x4D73E2]
    targets = r["cmd_targets"]
    assert len(targets) == 23, len(targets)
    assert all(slots[1:] == [0x4D735A, BASE_GET_CACHE, 0x4D7365] for _, _, slots in targets)
    # 27 vtables hold the base slot: the 23 above plus 4 without RTTI, and nothing else refers to it.
    assert set(r["refs"]) - {va + 0x20 for va, _, _ in targets} == {va + 0x20 for va in NO_RTTI}
    assert r["family_refs"] == [27, 27, 27, 27], r["family_refs"]
    assert r["maps"] == [(0x4F0BDC, ["CTypeLibCacheMap", "CMapPtrToPtr", "CObject"])]
    print("selfcheck ok: 17 locks, 3 lock-13 sites, %d CCmdTarget vtables, %d references"
          % (len(targets), len(r["refs"])))
    return 0


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("exe", nargs="?")
    ap.add_argument("--selfcheck", action="store_true")
    a = ap.parse_args()
    if a.selfcheck:
        return selfcheck()
    if not a.exe:
        ap.error("exe required")
    report(analyse(a.exe))
    return 0


if __name__ == "__main__":
    sys.exit(main())
