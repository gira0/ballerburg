#!/usr/bin/env python3
"""Check the evidence that names static objects A, B and C and function 0x4b770d (P1.15ea).

A (0x5611a8) is the rain effect, B (0x561118) the snow effect, C (0x22228d8) the
CWinApp-derived application object, 0x4b770d is MFC CCmdTarget::EnableTypeLib.
Every line printed is read from the PE: call sites, operands, tables and vtables.
Prints addresses and the names of files the EXE refers to, no other game data.

Usage:
  python3 -I tools_src/weather_objects.py extracted/exe/Ballerburg.exe
  python3 -I tools_src/weather_objects.py --selfcheck
"""
import argparse
import os
import struct
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from vtable_class_names import PE, type_name  # noqa: E402

TEXT_LO, TEXT_HI = 0x401000, 0x4ED000
OBJ_A, OBJ_B, OBJ_C = 0x5611A8, 0x561118, 0x22228D8
RAIN, SNOW = 0x2378C5C, 0x2378C60          # frame intensities 0..255
SOUND_NAMES = 0x534528                      # name string of sound index 0x32
SPELL_TABLE = 0x40C430                      # jump table of 0x40bb10, first id 0x6e
CWINAPP_VT, C_VT = 0x4EF84C, 0x4EE0E8
CWINAPP_SLOTS = 39                          # 0x00..0x98


def cstr(pe, va):
    out = b""
    while True:
        c = pe.read(va + len(out), 1)
        if not c or c == b"\0":
            return out.decode("latin-1")
        out += c


def rel32_target(pe, va):
    return va + 5 + struct.unpack("<i", pe.read(va + 1, 4))[0]


def callers(pe, target):
    """E8/E9 rel32 sites in .text that land on target."""
    text = pe.read(TEXT_LO, 0x4EC000 - TEXT_LO)
    return [TEXT_LO + i for i in range(len(text) - 5)
            if text[i] in (0xE8, 0xE9)
            and TEXT_LO + i + 5 + struct.unpack_from("<i", text, i + 1)[0] == target]


def method_calls(pe, obj):
    """Targets of `mov ecx, obj` followed directly by call/jmp rel32."""
    text = pe.read(TEXT_LO, 0x4EC000 - TEXT_LO)
    pat = b"\xb9" + struct.pack("<I", obj)
    out, i = [], text.find(pat)
    while i >= 0:
        for j in (i + 5, i + 8):            # +8: one fstp [esp] in between
            if text[j] in (0xE8, 0xE9):
                out.append((TEXT_LO + i, rel32_target(pe, TEXT_LO + j)))
                break
        i = text.find(pat, i + 1)
    return out


def collect(pe):
    r = {}
    r["calls_a"], r["calls_b"] = method_calls(pe, OBJ_A), method_calls(pe, OBJ_B)
    # Rain: the intensity passed to A.set (0x43cd0a) is the volume factor of ambient slot 2 (0x4a5f75),
    # whose sound index is the immediate stored at 0x4a5b65.
    r["rain_arg"] = pe.dword(0x43CD0A + 2)
    r["rain_volume"] = pe.dword(0x4A5F75 + 2)
    r["rain_sound"] = pe.dword(0x4A5B65 + 4)
    r["rain_sound_name"] = cstr(pe, SOUND_NAMES)
    # Snow: intensity scale at 0x43cc96; minimum 0x3c for level type 14..19; those types load the Schnee set.
    r["snow_arg"] = pe.dword(0x43CC96 + 3)
    r["snow_gate"] = (pe.read(0x43CCC9, 2), pe.read(0x43CCCD, 2), pe.read(0x43CCD6, 5))
    r["schnee_gate"] = (pe.read(0x437B95, 3), pe.read(0x437B9A, 3))
    r["schnee_sets"] = [cstr(pe, pe.dword(a + 1)) for a in (0x437B9F, 0x437BA9)]
    r["spell_rain"], r["spell_snow"] = (pe.dword(SPELL_TABLE + 4 * (i - 0x6E)) for i in (0x70, 0x7C))
    # C: vtable against CWinApp.
    r["diff_c"] = [4 * i for i in range(CWINAPP_SLOTS)
                   if pe.dword(CWINAPP_VT + 4 * i) != pe.dword(C_VT + 4 * i)]
    r["cwinapp"] = (type_name(pe, CWINAPP_VT) or [None])[0]
    r["c_runtime_class"] = cstr(pe, pe.dword(pe.dword(pe.dword(C_VT) + 1)))
    # EnableTypeLib: slot +0x20 default returns NULL, +0x24 default returns TYPE_E_CANTLOADLIBRARY.
    r["slot20"] = pe.read(pe.dword(CWINAPP_VT + 0x20), 3)
    r["slot24"] = pe.read(pe.dword(CWINAPP_VT + 0x24), 5)
    r["typelib_map"] = (type_name(pe, pe.dword(0x4B78C5 + 2)) or [None])[0]
    r["callers_4b770d"], r["callers_4b7961"] = callers(pe, 0x4B770D), callers(pe, 0x4B7961)
    r["abs_4b770d"] = pe.data.count(struct.pack("<I", 0x4B770D))
    return r


def show(r):
    for k, v in r.items():
        if isinstance(v, int):
            v = hex(v)
        elif isinstance(v, list):
            v = [hex(x) if isinstance(x, int) else x if isinstance(x, str)
                 else "0x%x->0x%x" % x for x in v]
        elif isinstance(v, bytes):
            v = v.hex()
        elif isinstance(v, tuple):
            v = [x.hex() for x in v]
        print("%-16s %s" % (k, v))


def check(r):
    assert [t for _, t in r["calls_a"]] == [0x4AA700, 0x4AA740, 0x4AA7D0, 0x4AA8C0, 0x4AA940, 0x4AA970]
    assert [t for _, t in r["calls_b"]] == [0x4AABD0, 0x4AAC10, 0x4AACC0, 0x4AAE20, 0x4AAE40, 0x4AAFB0]
    assert r["rain_arg"] == r["rain_volume"] == RAIN
    assert r["rain_sound"] == 0x32 and "platzregen" in r["rain_sound_name"]
    assert r["snow_arg"] == SNOW
    # cmp al,0xd / cmp al,0x14 / mov esi,0x3c
    assert r["snow_gate"] == (b"\x3c\x0d", b"\x3c\x14", b"\xbe\x3c\0\0\0")
    # cmp ebx,0xd / cmp ebx,0x14
    assert r["schnee_gate"] == (b"\x83\xfb\x0d", b"\x83\xfb\x14")
    assert len(r["schnee_sets"]) == 2 and all("Schnee" in s for s in r["schnee_sets"])
    assert (r["spell_rain"], r["spell_snow"]) == (0x40BBD2, 0x40C1A5)
    assert r["diff_c"] == [0x04, 0x28, 0x50]
    assert r["cwinapp"] == r["c_runtime_class"] == "CWinApp"
    assert r["slot20"] == b"\x33\xc0\xc3"
    assert r["slot24"] == b"\xb8" + struct.pack("<I", 0x80029C4A)
    assert r["typelib_map"] == "CTypeLibCacheMap"
    assert r["callers_4b770d"] == [] and r["abs_4b770d"] == 0
    assert r["callers_4b7961"] == [0x4B7725]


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
        r = collect(PE(f.read()))
    show(r)
    if a.selfcheck:
        check(r)
        print("selfcheck ok")
    return 0


if __name__ == "__main__":
    sys.exit(main())
