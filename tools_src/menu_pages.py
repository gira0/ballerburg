#!/usr/bin/env python3
"""Menu page -> hotspot -> cost id map for the build menu (P4.6j).

Reads Ballerburg.exe with struct only. Emulates the page-base table that FUN_00484cf0 builds
(base[0] = 0; base[s] = base[s-1] + group_count[s] + 2) and reads the menu word table at 0x52afba.
For a page s and hotspot slot j, the menu entry is k = word[0x52afba + 2*(base[s] + j)], and
entry k is the 4-byte record at 0x52aac0 + 4*k: type, param, cost id, flags.

Prints numbers only (no game bytes). Usage: python3 -I tools_src/menu_pages.py [--selfcheck] [exe]
"""
import struct
import sys

IMAGE_BASE = 0x400000
MENU_WORDS = 0x52AFBA      # word table read by FUN_00481a00 (entry index = base[s] + j)
MENU_RECS = 0x52AAC0       # 4-byte records: type, param, cost id, flags
PAGE_BASE_SCAN = 0x52AFB8  # start of the sentinel-scanned word table in FUN_00484cf0
SENTINEL = 0xFFFE
LAST_PAGE = 0x26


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


class Image:
    def __init__(self, path):
        self.data, self.secs = load(path)

    def read(self, va, n):
        rva = va - IMAGE_BASE
        for v, vs, rp, rs in self.secs:
            if v <= rva < v + max(vs, rs):
                off = rp + (rva - v)
                return self.data[off:off + n]
        raise ValueError('address not mapped: %#x' % va)

    def word(self, va):
        return struct.unpack('<H', self.read(va, 2))[0]


def page_bases(img):
    """Emulate FUN_00484cf0. Returns (base, count) lists indexed by page state."""
    base = [0] * (LAST_PAGE + 1)
    count = [0] * (LAST_PAGE + 1)
    eax = 1
    for edx in range(1, LAST_PAGE + 1):
        ecx = 0
        # The scan starts at eax; it counts the non-sentinel words up to the next sentinel.
        if img.word(PAGE_BASE_SCAN + 2 * eax) != SENTINEL:
            while True:
                ecx += 1
                eax += 1
                if img.word(PAGE_BASE_SCAN + 2 * eax) == SENTINEL:
                    break
        eax += 2
        count[edx] = ecx
        if edx < LAST_PAGE:
            base[edx] = (base[edx - 1] + ecx + 2) & 0xFFFF
    return base, count


def page_entries(img, base, s):
    """Hotspot slots of page s, up to the first sentinel word: list of (j, k, type, param, cost, flags)."""
    out = []
    for j in range(0x100):
        k = img.word(MENU_WORDS + 2 * (base[s] + j))
        if k == SENTINEL or k >= 0x200:
            break
        t, p, cid, fl = img.read(MENU_RECS + 4 * k, 4)
        out.append((j, k, t, p, cid, fl))
    return out


def main():
    args = [a for a in sys.argv[1:] if a != '--selfcheck']
    path = args[0] if args else 'extracted/exe/Ballerburg.exe'
    img = Image(path)
    base, count = page_bases(img)
    pages = [0x0B, 0x0C, 0x1F]
    result = {}
    for s in pages:
        ents = page_entries(img, base, s)
        result[s] = ents
        print('page %#x base %d, %d slots' % (s, base[s], len(ents)))
        for j, k, t, p, cid, fl in ents:
            print('  j=%2d k=%#04x type=%d param=%d cost_id=%d flags=%d' % (j, k, t, p, cid, fl))

    if '--selfcheck' in sys.argv:
        assert base[0x0B] == 94 and base[0x0C] == 112 and base[0x1F] == 262, 'page bases moved'
        p0b, p0c, p1f = result[0x0B], result[0x0C], result[0x1F]
        assert all(e[2] == 2 for e in p0b + p0c + p1f), 'a slot is not type 2'
        assert sorted(e[4] for e in p0b) == sorted([17, 34, 35, 36, 37, 38, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52])
        assert sorted(e[4] for e in p0c) == sorted([5, 11, 12, 13, 18, 19, 20, 21, 22, 24, 25, 26, 27, 28, 53])
        k42 = [e for e in p1f if e[1] == 0x42]
        assert len(k42) == 1 and k42[0][0] == 8 and k42[0][4] == 23, 'k=0x42 not at page 0x1f slot 8 with cost 23'
        assert img.word(MENU_WORDS + 2 * 270) == 0x42, 'word index 270 (0x10e) is not k=0x42'
        every = [e[4] for s in range(1, LAST_PAGE + 1) for e in page_entries(img, base, s)]
        assert 14 not in every, 'cost 14 reached on some menu page'
        assert 23 not in [e[4] for e in p0b + p0c], 'cost 23 on the 0x0b or 0x0c page'
        print('selfcheck ok')


if __name__ == '__main__':
    main()
