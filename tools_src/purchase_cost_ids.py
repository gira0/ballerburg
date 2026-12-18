#!/usr/bin/env python3
"""Find the menu entries that queue cost ids 14 and 23 (P4.6h).

Reads the PE file with struct only. Entry k of the build-menu table at VA 0x52aac0 is
4 bytes (type, param, cost id, flags). Prints the entries whose cost id is 14 or 23.
Prints no game bytes beyond these numbers.

Usage: python3 -I tools_src/purchase_cost_ids.py [--selfcheck] [exe]
"""
import struct
import sys

IMAGE_BASE = 0x400000
MENU_TABLE = 0x52AAC0
ENTRIES = 0x200
IDS = (14, 23)


def load(path):
    data = open(path, 'rb').read()
    pe = struct.unpack_from('<I', data, 0x3C)[0]
    nsec = struct.unpack_from('<H', data, pe + 6)[0]
    optsz = struct.unpack_from('<H', data, pe + 20)[0]
    secs = []
    for i in range(nsec):
        o = pe + 24 + optsz + 40 * i
        vsz, va, rsz, rp = struct.unpack_from('<IIII', data, o + 8)
        secs.append((va, vsz, rp, rsz))
    return data, secs


def read(data, secs, va, n):
    rva = va - IMAGE_BASE
    for v, vs, rp, rs in secs:
        if v <= rva < v + max(vs, rs):
            off = rp + (rva - v)
            return data[off:off + n]
    raise ValueError('address not mapped: %#x' % va)


def scan(path):
    data, secs = load(path)
    hits = []
    for k in range(ENTRIES):
        t, p, cid, fl = read(data, secs, MENU_TABLE + 4 * k, 4)
        if cid in IDS:
            hits.append((k, t, p, cid, fl))
    return hits


def main():
    args = [a for a in sys.argv[1:] if a != '--selfcheck']
    path = args[0] if args else 'extracted/exe/Ballerburg.exe'
    hits = scan(path)
    for k, t, p, cid, fl in hits:
        print('k=%#x type=%d param=%d cost_id=%d flags=%d' % (k, t, p, cid, fl))
    if '--selfcheck' in sys.argv:
        ids = [h[3] for h in hits]
        assert 14 not in ids, 'id 14 unexpectedly in menu table'
        assert [h[0] for h in hits if h[3] == 23] == [0x42], 'id 23 entry moved'
        print('selfcheck ok: id 14 absent, id 23 only at k=0x42')


if __name__ == '__main__':
    main()
