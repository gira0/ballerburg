#!/usr/bin/env python3
"""Campaign level lock and movie lock, read from the menu page builder FUN_00483460 (P2.9a).

Reads only extracted/exe/Ballerburg.exe with struct; embeds no game data, prints addresses and numbers.
- finds the handler of each menu page through the switch at 0x48357c (byte table 0x484c60, jump table 0x484c1c)
- campaign pages: decodes the bit range that the handler tests in the mission mask 0x2399e14[profile]
- movie page 0x1f: decodes every "test bit, else remove slot" step
- emulates the removals (FUN_00484cb0) and lists what a given mission mask leaves selectable
- lists every direct store to the mission mask and to the chapter byte 0x2378c75

Usage: python3 -I tools_src/campaign_unlock_rule.py [--mask 0x7] [exe] | --selfcheck [exe]
"""
import argparse
import importlib.util
import os
import struct

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('menu_pages', os.path.join(HERE, 'menu_pages.py'))
mp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mp)

MASK, PROFILE, CHAPTER = 0x2399E14, 0x2399D40, 0x2378C75
CASE_BYTES, CASE_JUMPS, CASES = 0x484C60, 0x484C1C, 0x1F
REMOVE = 0x484CB0
START_CLIPS = 0x5364F7           # clip per chapter * 8 + level, read at 0x40d889
CAMPAIGN_PAGES = (0x07, 0x11, 0x12, 0x16)
MOVIE_PAGE = 0x1F
TYPE_LEVEL, TYPE_MOVIE = 1, 9     # record parameter: 1..4 = chapter, 9 = play a clip


def u32(img, va):
    return struct.unpack('<I', img.read(va, 4))[0]


def handler(img, page):
    """Case target of FUN_00483460 for a menu page (1..0x1f)."""
    return u32(img, CASE_JUMPS + 4 * img.read(CASE_BYTES + page - 1, 1)[0])


def call_target(img, va):
    assert img.read(va, 1)[0] == 0xE8, 'no call at %#x' % va
    return (va + 5 + struct.unpack('<i', img.read(va + 1, 4))[0]) & 0xFFFFFFFF


def level_lock(img, va):
    """Decode one campaign handler: {slot: mask bit that must be set}."""
    code = img.read(va, 0x3B)
    assert code[0:3] == b'\x0f\xbe\x15' and struct.unpack_from('<I', code, 3)[0] == PROFILE
    assert code[7] == 0xB3 and code[9] == 0xBE                       # mov bl, last / mov esi, bit
    last, bit = code[8], struct.unpack_from('<I', code, 10)[0]
    assert code[14:17] == b'\x8b\x3c\x95' and struct.unpack_from('<I', code, 17)[0] == MASK
    assert code[21] == 0xB8 and struct.unpack_from('<I', code, 22)[0] == 1      # mov eax, 1
    assert code[26:32] == b'\x8b\xce\xd3\xe0\x85\xc7'                # shl eax, cl; test edi, eax
    assert code[32:34] == b'\x75\x0d'                                # bit set: skip the removal
    assert code[34:39] == b'\x8a\xcb\xfe\xc1\x51'                    # push bl + 1
    assert call_target(img, va + 39) == REMOVE
    assert code[47:52] == b'\xfe\xcb\x4e\x84\xdb' and code[52] == 0x7D          # dec; loop while bl >= 0
    assert va + 54 + struct.unpack_from('b', code, 53)[0] == va + 21
    return {k + 1: bit - last + k for k in range(last, -1, -1)}


def movie_lock(img, va):
    """Decode the movie handler: {slot: mask bit}, in the order of the removals."""
    code = img.read(va, 0x100)
    assert code[0:3] == b'\x0f\xbe\x0d' and code[7:10] == b'\x8b\x1c\x8d'
    assert struct.unpack_from('<I', code, 10)[0] == MASK
    p, out = 14, {}
    while True:
        if code[p:p + 2] == b'\xf6\xc7':                             # test bh, imm8
            value, p = code[p + 2] << 8, p + 3
        elif code[p:p + 2] == b'\xf6\xc3':                           # test bl, imm8
            value, p = code[p + 2], p + 3
        elif code[p:p + 2] == b'\xf7\xc3':                           # test ebx, imm32
            value, p = struct.unpack_from('<I', code, p + 2)[0], p + 6
        else:                                                        # test r, r: sign bit
            value, p = {b'\x85\xdb': 1 << 31, b'\x84\xff': 1 << 15, b'\x84\xdb': 1 << 7}[code[p:p + 2]], p + 2
        assert bin(value).count('1') == 1
        assert code[p] in (0x75, 0x78) and code[p + 2] == 0x6A       # jne/js over; push slot
        slot = code[p + 3]
        assert call_target(img, va + p + 4) == REMOVE
        out[slot] = value.bit_length() - 1
        p += 12
        if slot == 1:
            return out


def visible(slots, lock, mask):
    """Emulate FUN_00484cb0 (delete the entry at a rank) for the locked slots, in handler order."""
    ranks = list(range(slots))
    for slot in sorted(lock, reverse=True):
        if not mask >> lock[slot] & 1:
            del ranks[slot]
    return ranks


def direct_stores(img, va):
    """Direct stores to va in .text: mov [va], r8 / imm8 / al, and [reg*4+va] with r32 / imm32."""
    sva, vsz, rp, rsz = img.secs[0]
    text, base = img.data[rp:rp + min(vsz, rsz)], mp.IMAGE_BASE + sva
    out, needle, p = [], struct.pack('<I', va), text.find(struct.pack('<I', va))
    while p >= 0:
        modrm, op = text[p - 1], text[p - 2]
        if op in (0x88, 0x89, 0xC6, 0xC7) and modrm & 0xC7 == 5:
            out.append(base + p - 2)
        elif modrm == 0xA2 or modrm == 0xA3:
            out.append(base + p - 1)
        elif text[p - 3] in (0x89, 0xC7) and text[p - 2] & 0xC7 == 4 and modrm & 0xC7 == 0x85:
            out.append(base + p - 3)
        p = text.find(needle, p + 1)
    return sorted(out)


def analyse(path):
    img = mp.Image(path)
    base, count = mp.page_bases(img)
    pages = {}
    for page in CAMPAIGN_PAGES + (MOVIE_PAGE,):
        h = handler(img, page)
        lock = movie_lock(img, h) if page == MOVIE_PAGE else level_lock(img, h)
        pages[page] = (h, mp.page_entries(img, base, page), lock)
    return img, pages


def selfcheck(path):
    img, pages = analyse(path)
    for chapter, page in enumerate(CAMPAIGN_PAGES, 1):
        h, entries, lock = pages[page]
        assert [(e[3], e[4]) for e in entries] == [(chapter, lv) for lv in range(1, 9)]
        # slot s = level s + 1 needs the bit of mission (chapter, level s)
        assert lock == {s: (chapter - 1) * 8 + s - 1 for s in range(1, 8)}
        assert visible(8, lock, 0) == [0]
        for won in range(256):
            want = [0] + [s for s in range(1, 8) if won >> (s - 1) & 1]
            assert visible(8, lock, won << 8 * (chapter - 1)) == want
        assert visible(8, lock, 0xFFFFFFFF & ~(0xFF << 8 * (chapter - 1))) == [0]   # other campaigns do not matter
    assert [pages[p][0] for p in CAMPAIGN_PAGES] == [0x4840EF, 0x48412A, 0x484165, 0x4841A0]
    h, entries, lock = pages[MOVIE_PAGE]
    assert h == 0x484290 and len(entries) == 15 and all(e[3] == TYPE_MOVIE for e in entries)
    assert sorted(lock) == list(range(1, 15)) and len(set(lock.values())) == 14
    clips = {entries[s][4]: b for s, b in lock.items()}
    assert [clips[c] for c in (10, 11, 12, 13)] == [7, 15, 23, 31]   # chapter-end clips need level 8
    # independent check: the ten weapon clips unlock with the mission that plays them at level start (P5.8, E2 grid)
    grid = {img.read(START_CLIPS + c * 8 + lv, 1)[0]: (c - 1) * 8 + lv - 1 for c in range(1, 5) for lv in range(8)}
    grid.pop(0)
    assert len(grid) == 10 and grid == {c: b for c, b in clips.items() if c >= 20}
    assert visible(15, lock, 0) == [0] and visible(15, lock, 0xFFFFFFFF) == list(range(15))
    assert direct_stores(img, MASK) == [0x42918C, 0x42C996, 0x4A16B0]
    assert direct_stores(img, CHAPTER) == [0x40DA66, 0x40DCBA, 0x4736E7, 0x477FE7, 0x482641, 0x487403]
    print('selfcheck OK: 4 campaign pages x 256 masks, 14 movie locks (10 match the start-clip table), 3 mask stores, 6 chapter stores')


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--selfcheck', action='store_true')
    ap.add_argument('--mask', type=lambda s: int(s, 0), default=0, help='mission mask of the profile')
    ap.add_argument('exe', nargs='?', default='extracted/exe/Ballerburg.exe')
    a = ap.parse_args()
    if a.selfcheck:
        return selfcheck(a.exe)
    img, pages = analyse(a.exe)
    for page, (h, entries, lock) in pages.items():
        shown = visible(len(entries), lock, a.mask)
        print('page %#04x handler %#x, mask %#010x:' % (page, h, a.mask))
        for s, e in enumerate(entries):
            what = 'clip %d' % e[4] if page == MOVIE_PAGE else 'chapter %d level %d' % (e[3], e[4])
            need = 'always' if s not in lock else 'bit %2d = chapter %d level %d won' % (
                lock[s], lock[s] // 8 + 1, lock[s] % 8 + 1)
            print('  slot %2d %-19s %-32s %s' % (s, what, need, 'shown' if s in shown else 'removed'))
    print('mask stores:', [hex(x) for x in direct_stores(img, MASK)])
    print('chapter stores:', [hex(x) for x in direct_stores(img, CHAPTER)])


if __name__ == '__main__':
    main()
