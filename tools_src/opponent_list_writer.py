#!/usr/bin/env python3
"""Show who writes the opponent list opp_list 0x2380a1e and what it holds (P3.15c).

FUN_00480a40(level) walks the four player records with edi = 0x237f47c + p * 0x160c and stores
three bytes at [edi+0x15a2..0x15a4], which is 0x2380a1e..0x2380a20 for player 0. The list holds the
three other players, sorted by the angle FUN_004a02d0(own centre - other centre).

The tool
- searches every byte offset of the EXE for a 32-bit value inside the list (all are reads),
- checks the instruction bytes of the writer, its loop bound and the cursor reset,
- finds the same writer in Spawn.exe by pattern,
- computes the list for every level from the start-cell table (VA 0x5362c0, 12 bytes per level).

Usage:
  python3 -I tools_src/opponent_list_writer.py              # list per level
  python3 -I tools_src/opponent_list_writer.py --selfcheck
"""
import math
import re
import struct
import sys

EXE = 'extracted/exe/Ballerburg.exe'
SPAWN = 'extracted/exe/Spawn.exe'
STRIDE, PLAYERS = 0x160C, 4
OPP_LIST, OPP_CURSOR = 0x2380A1E, 0x2380A21
RECT = 0x237F47C          # x0 of player 0; base register of the writer
START_TABLE, LEVELS = 0x5362C0, 28
READERS = [0x410AE7, 0x43B4FE, 0x44F18B, 0x4548E7, 0x45D4F0, 0x486787, 0x48682F, 0x4868CF]
CODE = {
    0x480A4E: 'be78f43702',      # mov esi,0x237f478
    0x480B5B: 'c686a915000000',  # mov byte [esi+0x15a9],0: cursor reset
    0x480B7F: 'bf7cf43702',      # mov edi,0x237f47c
    0x480B93: '3b442430',        # cmp eax,[esp+0x30]: skip the player itself
    0x480C04: '3bd6',            # cmp edx,esi: compare two neighbouring angles
    0x480C06: '7e18',            # jle: swap only if the first is larger
    0x480C35: '8897a2150000',    # mov [edi+0x15a2],dl
    0x480C3F: '8887a3150000',    # mov [edi+0x15a3],al
    0x480C45: '888fa4150000',    # mov [edi+0x15a4],cl
    0x480C52: '81ffac4c3802',    # cmp edi,0x2384cac = RECT + 4 * STRIDE
}
# mov [edi+d],dl / mov edx,[esp+n] / mov [edi+d+1],al / mov [edi+d+2],cl / add edi,STRIDE
WRITER = re.compile(rb'\x88\x97(....)\x8b\x54\x24.\x88\x87(....)\x88\x8f(....)\x81\xc7\x0c\x16\x00\x00', re.S)


class Image:
    def __init__(self, path):
        self.data = d = open(path, 'rb').read()
        e = struct.unpack_from('<I', d, 0x3C)[0]
        count, optsize = struct.unpack_from('<H', d, e + 6)[0], struct.unpack_from('<H', d, e + 20)[0]
        self.base = struct.unpack_from('<I', d, e + 52)[0]
        self.sections = [struct.unpack_from('<IIII', d, e + 24 + optsize + 40 * i + 8) for i in range(count)]

    def va(self, off):
        for _, va, rsize, raw in self.sections:
            if raw <= off < raw + rsize:
                return self.base + va + off - raw
        return None

    def at(self, va, n):
        for _, start, rsize, raw in self.sections:
            if start <= va - self.base < start + rsize:
                off = raw + va - self.base - start
                return self.data[off:off + n]
        raise ValueError(hex(va))

    def refs(self, lo, hi):
        """VA of every dword (any byte offset) with a value in lo..hi."""
        return [self.va(o) for o in range(len(self.data) - 3)
                if lo <= struct.unpack_from('<I', self.data, o)[0] <= hi]


def writers(img):
    """(VA, displacement) of each three-byte store sequence."""
    out = []
    for m in WRITER.finditer(img.data):
        d = [struct.unpack('<I', g)[0] for g in m.groups()]
        if d[1] == d[0] + 1 and d[2] == d[0] + 2:
            out.append((img.va(m.start()), d[0]))
    return out


def centre(col, row, kind):
    """Castle centre in world units: rectangle switch of FUN_00480a40 (notes/P4.1i-castle-position.md)."""
    x, y = col * 0x400, -row * 0x400
    x0, x1, y0, y1 = [(x, x + 0x2000, y - 0x1800, y - 1), (x - 0x1800, x - 1, y - 0x2000, y - 1),
                      (x - 0x2000, x - 1, y, y + 0x17FF), (x, x + 0x17FF, y, y + 0x1FFF)][kind]
    return (x0 + x1) >> 1, (y0 + y1) >> 1


def angle(dx, dy):
    """FUN_004a02d0 without its table rounding: 4096 units per turn, minus atan2(dy, dx)."""
    return -math.atan2(dy, dx) * 2048 / math.pi % 4096


def level_lists(img, level):
    """Per player: [(angle, other player)] in list order."""
    raw = struct.unpack('12b', img.at(START_TABLE + level * 12, 12))
    c = [centre(*raw[3 * i:3 * i + 3]) for i in range(PLAYERS)]
    return [sorted((angle(c[p][0] - c[q][0], c[p][1] - c[q][1]), q) for q in range(PLAYERS) if q != p)
            for p in range(PLAYERS)]


def report():
    img = Image(EXE)
    print('level  player 0  player 1  player 2  player 3')
    for level in range(LEVELS):
        print(f'{level:5}  ' + '  '.join(f'{" ".join(str(q) for _, q in row):8}' for row in level_lists(img, level)))


def selfcheck():
    img = Image(EXE)
    assert img.refs(OPP_LIST, OPP_LIST + 2) == [a + 3 for a in READERS]
    for a in READERS:                       # mov r8,[base+index+disp32]: loads only
        assert img.at(a, 1) == b'\x8a', hex(a)
    for a, raw in CODE.items():
        assert img.at(a, len(raw) // 2).hex() == raw, hex(a)
    assert writers(img) == [(0x480C35, OPP_LIST - RECT)]
    assert 0x237F478 + 0x15A9 == OPP_CURSOR and RECT + PLAYERS * STRIDE == 0x2384CAC
    twin = writers(Image(SPAWN))
    assert len(twin) == 1 and twin[0][1] == OPP_LIST - RECT, twin
    gap, differs = 4096.0, 0
    for level in range(LEVELS):
        for p, row in enumerate(level_lists(img, level)):
            assert sorted(q for _, q in row) == [q for q in range(PLAYERS) if q != p]
            # An angle of exactly 0 (dy = 0, dx > 0) is also exactly 0 in the game (branch 0x4a035a).
            first = [row[0][0]] if row[0][0] else []
            gap = min([gap, 4096 - row[2][0]] + first + [b[0] - a[0] for a, b in zip(row, row[1:])])
            differs += [q for _, q in row] != [q for q in range(PLAYERS) if q != p]
    # The game takes the angle from a table. Larger gaps than its rounding keep the order the same.
    assert gap > 8, gap
    print(f'selfcheck ok: {len(READERS)} direct references, all reads; writer 0x{writers(img)[0][0]:x}, '
          f'Spawn.exe 0x{twin[0][0]:x}; {LEVELS * PLAYERS} lists, {differs} not in index order, '
          f'smallest angle gap {gap:.1f} of 4096')


if __name__ == '__main__':
    selfcheck() if '--selfcheck' in sys.argv[1:] else report()
