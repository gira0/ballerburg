#!/usr/bin/env python3
"""Writers of the E1 start flag, of the win flag 0x2380a1d, and the menu page behind k=236 (P5.8b).

Reads only extracted/exe/Ballerburg.exe with struct; embeds no game bytes, prints addresses and numbers.
- E1: `mov dword [ebp-0x28], imm32` in the main function, whose real start is 0x40d060. The scan of
  P5.8a started at 0x40d413 (a Ghidra split inside the function) and so missed the store.
- Win flag: every .text reference to 0x2380a1d + side*0x160c, sorted into stores and reads. The
  pointer loop at 0x40883d (store through eax at 0x40885e) is checked by its bytes.
- Menu: page of a menu word index k, from the page bases that FUN_00484cf0 builds.
- Clip 30 (Superwaffe): records are 4 bytes, so the clip byte is 0x52aac2 + 4*record.

Usage: python3 -I tools_src/chapter_end_flag_writers.py [exe] | --selfcheck [exe]
"""
import importlib.util
import os
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('menu_pages', os.path.join(HERE, 'menu_pages.py'))
mp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mp)

FLAG, STRIDE, SIDES = 0x2380A1D, 0x160C, 4
MAIN_START, MAIN_END = 0x40D060, 0x40E8FB
FINISH_TABLE = 0x518510          # finish handler per queue kind, called at 0x407a4a
BUILD_FINISHED = 0x408620

# store address -> value; None = value comes from a register
EXPECTED_STORES = {
    0x408868: None, 0x410E1C: None, 0x41646C: 0, 0x41657E: 0xFF, 0x416658: 1, 0x416A30: 0xFF,
    0x416ACD: 1, 0x416B20: 0xFF, 0x416B27: 0xFF, 0x416B2E: 0xFF, 0x416B35: 0xFF, 0x416B4B: 1,
    0x416DFB: 1, 0x416EF3: 0xFF, 0x417082: 1, 0x4170C5: 0xFF, 0x4171DE: 0, 0x417255: 0xFF,
    0x417347: 1, 0x41741D: 1, 0x417566: 1, 0x41757E: 0xFF, 0x417652: 0, 0x4179DC: 0xFF,
    0x4186AF: 0xFF, 0x41870B: 1, 0x418780: 0xFF, 0x42A457: 0xFF, 0x4A0BE5: 0,
}


def text_section(img):
    va, vsz, rp, rsz = img.secs[0]
    return mp.IMAGE_BASE + va, img.data[rp:rp + min(vsz, rsz)]


def flag_refs(img):
    """Return ({store address: value or None}, [other reference addresses of the operand])."""
    base, text = text_section(img)
    stores, other = {}, []
    for side in range(SIDES):
        needle = struct.pack('<I', FLAG + side * STRIDE)
        p = text.find(needle)
        while p >= 0:
            # SIB byte before the disp32: mod 10 rm 100, or mod 00 rm 100 with SIB base 101
            sib = (text[p - 2] & 0xC7 == 0x84
                   or (text[p - 2] & 0xC7 == 0x04 and text[p - 1] & 7 == 5))
            modrm = text[p - 2] if sib else text[p - 1]
            op_at = p - 3 if sib else p - 2
            memory = sib or modrm >> 6 == 2 or modrm & 0xC7 == 5
            if memory and text[op_at] == 0xC6 and modrm & 0x38 == 0:
                stores[base + op_at] = text[p + 4]
            elif memory and text[op_at] == 0x88:
                stores[base + op_at] = None
            else:
                other.append(base + p)
            p = text.find(needle, p + 1)
    return stores, other


def analyse(path):
    img = mp.Image(path)
    main = img.read(MAIN_START, MAIN_END - MAIN_START)
    e1 = [(MAIN_START + i, struct.unpack_from('<I', main, i + 3)[0])
          for i in range(len(main) - 7) if main[i:i + 3] == b'\xc7\x45\xd8']
    stores, other = flag_refs(img)
    base, count = mp.page_bases(img)
    slots = {s: count[s + 1] for s in range(mp.LAST_PAGE)}   # count[s + 1] is measured on page s

    def record(k):
        return img.word(mp.MENU_WORDS + 2 * k)

    def fields(r):
        return tuple(img.read(mp.MENU_RECS + 4 * r, 4))

    items = [(s, j, record(base[s] + j)) for s in slots for j in range(slots[s])]
    items = [(s, j, r) for s, j, r in items if r < 0x200]
    return dict(
        e1=e1, stores=stores, reads=len(other),
        loop=img.read(0x40883D, 5) == b'\xb8' + struct.pack('<I', FLAG),
        finish=struct.unpack('<I', img.read(FINISH_TABLE, 4))[0],
        page_of_236=[(s, 236 - base[s]) for s in slots if 0 <= 236 - base[s] < slots[s]],
        parent={s: img.word(mp.PAGE_BASE_SCAN + 2 * base[s]) for s in slots},
        bases=[base[s] for s in slots],
        to_24=[(s, j, r) for s, j, r in items if fields(r)[:2] == (1, 24)],
        to_31=[(s, j, r) for s, j, r in items if fields(r)[:2] == (1, 31)],
        clips=[fields(r)[2] for s, j, r in items if s == 31 and fields(r)[0] == 2],
        clip30=[(s, j, r) for s, j, r in items if fields(r)[2] == 30],
        rec179=[(s, j, fields(r)[2]) for s, j, r in items if r == 179],
    )


def main():
    args = [a for a in sys.argv[1:] if a != '--selfcheck']
    r = analyse(args[0] if args else 'extracted/exe/Ballerburg.exe')
    print('E1 flag stores (imm):', [(hex(a), v) for a, v in r['e1']])
    print('win flag stores: %d direct + 1 pointer loop; other references: %d' % (len(r['stores']), r['reads']))
    for a, v in sorted(r['stores'].items()):
        print('  %#x value %s' % (a, 'register' if v is None else hex(v)))
    print('k=236 is (page, slot)', r['page_of_236'], 'parent page', r['parent'][24])
    print('entries to page 24:', r['to_24'], ' to page 31:', r['to_31'], ' (page, slot, record)')
    print('clips on page 31:', r['clips'], ' clip 30 on any page:', r['clip30'])
    print('record 179 (page, slot, byte 2):', r['rec179'])
    if '--selfcheck' in sys.argv:
        assert r['e1'] == [(0x40D097, 1)]
        assert r['stores'] == EXPECTED_STORES
        assert r['loop'] and r['finish'] == BUILD_FINISHED
        assert r['page_of_236'] == [(24, 4)] and r['parent'][24] == 0 and r['parent'][31] == 24
        assert r['to_24'] == [(0, 4, 8)] and r['to_31'] == [(24, 4, 56)]
        assert 47 not in r['bases'] and 218 not in r['bases']
        assert [s for s, p in r['parent'].items() if p == 31] == []
        assert r['clips'] == [0, 10, 11, 12, 13, 20, 21, 22, 23, 25, 26, 27, 29, 31, 32]
        assert r['clip30'] == [] and r['rec179'] == [(12, 3, 22)]
        print('selfcheck ok')


if __name__ == '__main__':
    main()
