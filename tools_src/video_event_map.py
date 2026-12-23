#!/usr/bin/env python3
"""Map game events to Bink video indices (P5.8).

Reads only extracted/exe/Ballerburg.exe (no game bytes are embedded; the clip
names are labels taken from the decompiled name table of FUN_00435ea0).

Static writers of the video index DAT_023a3839 (VA 0x23a3839):
  E1  session start, FUN_0040d413 (VA 0x40d413): writes 0 and calls the loader
      when a flag (local -0x28 == 1) is set and DAT_0221d364 == 0. Index 0 = Intro.
  E2  campaign level start, FUN_0040d413 (VA 0x40d870): for chapter c < 5 and
      level l, index = table[c*8 + l] at VA 0x5364f7, played when non-zero.
  E3  chapter end, FUN_0040d413 (gate at VA 0x40e4c8, write 0x40e4d5): for
      c < 5 and level 8, index = c + 9, when the byte at 0x2380a1d + ply*0x160c
      equals 1 and DAT_0053c374 == 0, DAT_00534e84 != 2, DAT_0221d38c == 0.
  E4  script state 31, FUN_00481a00 case 0x1f (VA 0x481a00): index = byte at
      0x52aac2 + sel. Only sel 179 gives 30 statically; the state path is runtime.

Usage: python3 -I tools_src/video_event_map.py [path-to-exe] | --selfcheck
"""
import os
import struct
import sys

IMAGE_BASE = 0x400000
TABLE_VA = 0x5364F7          # 5 chapters x 8 levels, one byte each
SCRIPT_VA = 0x52AAC2         # stride-1 video byte array read by FUN_00481a00
CHAPTER_END_FLAG_VA = 0x2380A1D
PLAYER_STRIDE = 0x160C

# Index -> clip name, from the 34 string pointers in FUN_00435ea0 (Videos\%s.bik).
NAMES = (
    ['Intro'] * 10 + ['Kampagne1', 'Kampagne2', 'Kampagne3', 'Kampagne4']
    + ['Intro'] * 6 + ['AtlantischeBallista', 'DickeLuise', 'Doppelkanone',
       'Feuerballista', 'Intro', 'HeisseGina', 'Hoellenorgel', 'LangerFritz',
       'Intro', 'Raketenwerfer2', 'Superwaffe', 'Trebuchet', 'Zeppelin', 'Intro']
)


def load(path):
    b = open(path, 'rb').read()
    pe = struct.unpack_from('<I', b, 0x3C)[0]
    nsec = struct.unpack_from('<H', b, pe + 6)[0]
    opt = struct.unpack_from('<H', b, pe + 20)[0]
    secs = []
    for i in range(nsec):
        vs, va, rs, ro = struct.unpack_from('<IIII', b, pe + 24 + opt + i * 40 + 8)
        secs.append((va, max(vs, rs), ro))
    return b, secs


def off(secs, va):
    rva = va - IMAGE_BASE
    for sva, size, ro in secs:
        if sva <= rva < sva + size:
            return ro + (rva - sva)
    raise ValueError(hex(va))


def analyse(path):
    b, secs = load(path)
    t = off(secs, TABLE_VA)
    grid = [[b[t + c * 8 + l] for l in range(8)] for c in range(5)]
    script = off(secs, SCRIPT_VA)
    hits = [i for i in range(1200) if b[script + i] == 30]
    return {'grid': grid, 'script30': hits, 'names': NAMES}


def events(r):
    """Yield (event, chapter, level, index, clip) rows."""
    rows = [('E1', None, None, 0, NAMES[0])]
    for c in range(5):
        for l in range(8):
            v = r['grid'][c][l]
            if v:
                rows.append(('E2', c, l, v, r['names'][v]))
        rows.append(('E3', c, 8, c + 9, r['names'][c + 9]))
    rows.append(('E4', None, None, 30, r['names'][30]))
    return rows


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    if len(sys.argv) > 1 and sys.argv[1] == '--selfcheck':
        r = analyse('extracted/exe/Ballerburg.exe')
        g = r['grid']
        cells = {(c, l): g[c][l] for c in range(5) for l in range(8) if g[c][l]}
        assert cells == {(1, 2): 27, (1, 6): 31, (2, 1): 20, (2, 2): 23, (2, 3): 32,
                         (2, 5): 25, (3, 1): 22, (3, 2): 21, (4, 1): 26, (4, 2): 29}, cells
        assert sorted(cells.values()) == [20, 21, 22, 23, 25, 26, 27, 29, 31, 32]
        assert len(NAMES) == 34
        assert NAMES.count('Intro') == 19, NAMES.count('Intro')
        assert NAMES[30] == 'Superwaffe' and NAMES[9] == 'Intro' and NAMES[13] == 'Kampagne4'
        # Index 0 is written by E1, indices 9..13 by E3, 30 only by E4.
        assert [NAMES[c + 9] for c in range(5)] == ['Intro', 'Kampagne1', 'Kampagne2',
                                                   'Kampagne3', 'Kampagne4']
        # Reachable by a static writer: 0, 9..13, the 10 table values, 30 (script only).
        reached = {0, 30} | set(range(9, 14)) | set(cells.values())
        unmatched = sorted(set(range(34)) - reached)
        assert unmatched == [1, 2, 3, 4, 5, 6, 7, 8, 14, 15, 16, 17, 18, 19, 24, 28, 33], unmatched
        assert r['script30'] == [179, 445], r['script30']
        print('selfcheck ok: 10 campaign clips, 5 chapter-end clips, 1 start clip, '
              'script-only index 30; unmatched indices', unmatched)
        return
    path = sys.argv[1] if len(sys.argv) > 1 else os.path.join(here, '..', 'extracted/exe/Ballerburg.exe')
    r = analyse(path)
    for ev, c, l, idx, clip in events(r):
        where = '' if c is None else f'chapter {c} level {l}'
        print(f'{ev}  {where:<18} index {idx:>2}  {clip}')


if __name__ == '__main__':
    main()
