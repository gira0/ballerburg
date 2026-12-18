#!/usr/bin/env python3
"""Name the model-bank slots 0x11a..0x11d (P4.1r).

Reads Ballerburg.exe with plain struct parsing (no game bytes are printed except
the model path strings, which are not written to any committed file).
Checks the store instructions `mov ds:[slot], eax` (opcode a3) at the four loader
addresses in FUN_00431ae0 and the `push imm32` (opcode 68) of the string each
store takes its handle from, then reads the path string.

Usage: python3 -I tools_src/upgrade_object_names.py [--selfcheck] [exe]
"""
import struct
import sys

IMAGE_BASE = 0x400000
# (store address, slot address, push address of the string whose call result is stored)
STORES = [
    (0x433911, 0x221EFB8, 0x4338FD),
    (0x433920, 0x221EFBC, 0x43390C),
    (0x43392D, 0x221EFC0, 0x43391B),
    (0x433941, 0x221EFC4, 0x433932),
]
TABLE = 0x221EB50


def load(path):
    data = open(path, 'rb').read()
    pe = struct.unpack_from('<I', data, 0x3C)[0]
    nsec = struct.unpack_from('<H', data, pe + 6)[0]
    optsz = struct.unpack_from('<H', data, pe + 20)[0]
    secs = []
    for i in range(nsec):
        o = pe + 24 + optsz + i * 40
        vsz, va, rsz, raw = struct.unpack_from('<IIII', data, o + 8)
        secs.append((va, max(vsz, rsz), raw))
    return data, secs


def file_off(secs, va):
    rva = va - IMAGE_BASE
    for s, sz, raw in secs:
        if s <= rva < s + sz:
            return raw + (rva - s)
    raise ValueError(hex(va))


def cstr(data, secs, va):
    off = file_off(secs, va)
    return data[off:data.index(b'\0', off)].decode('latin1')


def table():
    rows = []
    data, secs = load(exe)
    for store, slot, push in STORES:
        assert data[file_off(secs, store)] == 0xA3, hex(store)
        assert struct.unpack_from('<I', data, file_off(secs, store) + 1)[0] == slot
        assert data[file_off(secs, push)] == 0x68, hex(push)
        s_va = struct.unpack_from('<I', data, file_off(secs, push) + 1)[0]
        idx = (slot - TABLE) // 4
        rows.append((idx, hex(slot), hex(push), cstr(data, secs, s_va)))
    return rows


def main():
    global exe
    args = [a for a in sys.argv[1:] if a != '--selfcheck']
    exe = args[0] if args else 'extracted/exe/Ballerburg.exe'
    rows = table()
    for idx, slot, push, name in rows:
        print(f'{idx:#x} ({idx}) slot {slot} push {push} {name}')
    if '--selfcheck' in sys.argv:
        names = [r[3] for r in rows]
        assert [r[0] for r in rows] == [0x11A, 0x11B, 0x11C, 0x11D]
        assert names == [
            'objects/Objects/mauerausbau.7do',
            'objects/Objects/splitterschutz.7do',
            'objects/Objects/feuerschutz.7do',
            'objects/Objects/waffenausbau.7do',
        ], names
        print('selfcheck ok')


if __name__ == '__main__':
    main()
