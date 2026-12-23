#!/usr/bin/env python3
"""Show that no code fills the weight table DAT_02378c8a[0x22..0x35] (P4.16b).

The table is only read for object types 0x22..0x35, so its real bytes are
0x2378cac..0x2378cbf. They lie in the part of .data that has no file content, which Windows
loads as zero. The tool searches every byte offset of the EXE for a 32-bit value near the table, so
it does not depend on a disassembler staying in step, and reports:

- each reference into the table (readers and writers),
- each address constant below the table that code could index or fill upwards from, with the
  last byte that code reaches (loop bounds are asserted from the instruction bytes),
- the readers in Spawn.exe, found by the instruction pattern.

Usage:
  python3 -I tools_src/weight_table_refs.py [extracted/exe/Ballerburg.exe]
  python3 -I tools_src/weight_table_refs.py --selfcheck
"""
import re
import struct
import sys

EXE = 'extracted/exe/Ballerburg.exe'
SPAWN = 'extracted/exe/Spawn.exe'
BASE = 0x2378C8A
FIRST, LAST = 0x22, 0x35
LO, HI = BASE + FIRST, BASE + LAST
NODES = 0x2249EA8      # array of 10000 nodes of 124 bytes, filled at 0x4a8c30
NODE_COUNT, NODE_SIZE = 10000, 124
NODES_END = NODES + NODE_COUNT * NODE_SIZE

# Address constants from NODES_END up to the table that are used with an index register or loaded as
# a pointer: (constant, last byte written or read through it, reason).
REACH = [
    (0x2378A68, 0x2378A6B, 'CString object, ctor 0x4d2e72 (4 bytes)'),
    (0x2378A84, 0x2378AAB, 'pointer to 10 dwords set at 0x432084..0x4320e0'),
    (0x2378AB0, 0x2378B9F, 'store 0x43203a, 60 dwords (cmp ecx,0x3c at 0x432047)'),
    (0x2378C84, 0x2378C87, 'per player, 4 entries (0x40b6ad, 0x40c859, 0x4a05c4, 0x4a6c74)'),
    (0x2378C88, 0x2378C8B, 'per player, 4 entries (0x40b77e, 0x40c8ca, 0x4a05ba)'),
    (0x2378CA4, 0x2378CA7, 'per player, 4 entries (0x48109c, cmp eax,4 at 0x48145d)'),
]
# Instruction bytes behind the bounds above.
BOUNDS = {
    0x432047: '83f93c',        # cmp ecx,0x3c
    0x40B6BA: 'bf04000000',    # mov edi,4
    0x40B724: 'c744242c04000000',  # mov [esp+0x2c],4
    0x40C866: '81fe4c623802',  # cmp esi,0x238624c = 0x2380a1c + 4 * 0x160c
    0x4A05AD: '837dfc04',      # cmp [ebp-4],4
    0x48145D: '83f804',        # cmp eax,4
    0x4A8C6F: '81fa10270000',  # cmp edx,10000
    0x406958: '83fe22',        # cmp esi,0x22: lower types become kind 0, the rest kind 1
    0x4069DE: 'c6850c433a0201',  # kind byte = 1
}
READERS = [0x408FAF, 0x480DD0, 0x4818DE]


class Image:
    def __init__(self, path):
        self.data = d = open(path, 'rb').read()
        e = struct.unpack_from('<I', d, 0x3C)[0]
        count, optsize = struct.unpack_from('<H', d, e + 6)[0], struct.unpack_from('<H', d, e + 20)[0]
        self.base = struct.unpack_from('<I', d, e + 52)[0]
        self.sections = []
        for i in range(count):
            o = e + 24 + optsize + 40 * i
            vsize, va, rsize, raw = struct.unpack_from('<IIII', d, o + 8)
            name = d[o:o + 8].rstrip(b'\0').decode()
            self.sections.append((name, self.base + va, vsize, raw, rsize))

    def va(self, off):
        for _, va, _, raw, rsize in self.sections:
            if raw <= off < raw + rsize:
                return va + off - raw
        return None

    def at(self, va, n):
        for _, start, _, raw, rsize in self.sections:
            if start <= va < start + rsize:
                return self.data[raw + va - start:raw + va - start + n]
        raise ValueError(hex(va))

    def place(self, va):
        for name, start, vsize, _, rsize in self.sections:
            if start <= va < start + max(vsize, rsize):
                return name, va < start + rsize
        return None, False

    def refs(self, lo, hi):
        """(VA of the 4 bytes, value) for every byte offset whose dword is in lo..hi."""
        out = []
        for off in range(len(self.data) - 3):
            v = struct.unpack_from('<I', self.data, off)[0]
            if lo <= v <= hi:
                out.append((self.va(off), v))
        return out


def readers_by_pattern(img):
    """movzx dx|cx, byte [reg+table] followed by add/sub word [reg+disp32]: (VA, table)."""
    out = []
    for m in re.finditer(rb'\x66\x0f\xb6[\x80-\xbf](....)', img.data, re.S):
        nxt = img.data[m.end():m.end() + 24]
        if re.search(rb'\x66[\x01\x29][\x40-\xbf]', nxt):
            out.append((img.va(m.start()), struct.unpack('<I', m[1])[0]))
    return out


def analyse(path=EXE):
    img = Image(path)
    return img, img.refs(LO, HI), img.refs(BASE, BASE), img.refs(NODES_END, LO - 1)


def report(path=EXE):
    img, inside, base, below = analyse(path)
    print(f'table bytes 0x{LO:x}..0x{HI:x}: section, in file =', img.place(LO), img.place(HI))
    print('constants inside the table:', [(hex(a), hex(v)) for a, v in inside])
    print('uses of the base constant :', [hex(a) for a, _ in base])
    print(f'node array 0x{NODES:x}..0x{NODES_END - 1:x}')
    print(f'{len(below)} constants between the node array and the table, '
          f'{len({v for _, v in below})} different; indexed or pointer ones:')
    for v, last, why in REACH:
        print(f'  0x{v:x} reaches 0x{last:x}: {why}')


def selfcheck():
    img, inside, base, below = analyse()
    assert img.place(LO) == ('.data', False) and img.place(HI) == ('.data', False)
    # One constant inside the table: movzx ax, byte [0x2378cbe], a read.
    assert inside == [(0x408977, 0x2378CBE)], inside
    assert img.at(0x408973, 4) == bytes.fromhex('660fb605')
    assert 0x2378CBE - BASE == 0x34
    # The base constant: three indexed reads and one plain read of byte 0.
    assert [a for a, _ in base] == [a + 4 for a in READERS] + [0x4A5B25]
    for a in READERS:
        assert img.at(a, 3) == bytes.fromhex('660fb6'), hex(a)
    assert img.at(0x4A5B23, 2) == bytes.fromhex('8a0d')
    for a, raw in BOUNDS.items():
        assert img.at(a, len(raw) // 2).hex() == raw, (hex(a), img.at(a, len(raw) // 2).hex())
    assert NODES_END == 0x2378A68
    values = {v for _, v in below}
    for v, last, _ in REACH:
        assert v in values and last < LO, hex(v)
    spawn = Image(SPAWN)
    ours = [(a, t) for a, t in readers_by_pattern(img) if t == BASE]
    assert [a for a, _ in ours] == READERS, ours
    tables = {}
    for a, t in readers_by_pattern(spawn):
        tables.setdefault(t, []).append(a)
    twin = [(t, a) for t, a in tables.items() if len(a) == 3 and not spawn.place(t)[1]]
    assert len(twin) == 1, twin
    t = twin[0][0]
    hits = spawn.refs(t + FIRST, t + LAST)
    assert len(hits) == 1 and hits[0][1] == t + 0x34, hits
    assert spawn.at(hits[0][0] - 4, 4) == bytes.fromhex('660fb605')
    print(f'selfcheck ok: 0 writers, {len(READERS)} indexed readers + 1 direct reader (type 0x34), '
          f'{len(below)} constants below the table checked; Spawn.exe the same (table 0x{t:x})')


if __name__ == '__main__':
    if '--selfcheck' in sys.argv[1:]:
        selfcheck()
    else:
        report(*sys.argv[1:2])
