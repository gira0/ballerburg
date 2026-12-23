#!/usr/bin/env python3
"""Name table of the clip/speech starters, record sub ids and DAT_02191e70 writers (P5.7e).

Reads only extracted/exe/Ballerburg.exe (no game bytes are embedded; names are
read from the table at run time). Facts it checks, all from the disassembly
of FUN_004658b0 / FUN_004658c0 / FUN_004659c0 / FUN_00411ce0:

  * name table PTR_DAT_0051bd88: 140 string pointers (entries 0..139).
    0..7 are the single names BKG DIK EKG ERF GKG OKG ZAU DUK; 8..139 are
    A01a..A11d, B01a..B11d, C01a..C11d (four letters a..d per group).
  * sound records at 0x51a9d0, 8 bytes each, 631 records (stop at 0x51bd88):
      word0 (+0): length value, copied to DAT_0051bfb8
      word1 (+2): sub id 0..7, index into the name table 0..7 (clip name, e.g. DIK)
      word2 (+4): flag 0/1, picks the variant (1..3 or 6..7) in FUN_004659c0
      word3 (+6): equals the record index; speech name = table entry 8 + word3
  * speech path FUN_004658b0 (index < 0x277) plays Sound/Speech/%s.mp3 with the
    name at table 0x51bda8 (= 0x51bd88 + 32, entry 8 + index) and then starts
    the clip of the same record through FUN_004659c0.
  * DAT_02191e70 (screen-size directory index): the only writes are four
    instructions in FUN_00411ce0 (VA 0x411d10..0x411da4). Values 0 or 2.
    Index 0 -> directory 0640, index 2 -> directory 1024.

Usage: python3 -I tools_src/p5_7e_video_names.py [path-to-exe] | --selfcheck | --table
"""
import re
import struct
import sys

IMAGE_BASE = 0x400000
NAME_TABLE_VA = 0x51BD88          # PTR_DAT_0051bd88: string pointers
SPEECH_TABLE_VA = 0x51BDA8        # = NAME_TABLE_VA + 8 * 4
RECORDS_VA = 0x51A9D0             # 8-byte sound records
RECORD_COUNT = 631                # 0x277, bound checked by FUN_004658b0
SCREEN_IDX_VA = 0x2191E70         # DAT_02191e70
SINGLE = ['BKG', 'DIK', 'EKG', 'ERF', 'GKG', 'OKG', 'ZAU', 'DUK']
GROUP_RE = re.compile(r'^[ABC](0[1-9]|1[01])[a-d]$')
# Writes to DAT_02191e70 in FUN_00411ce0: (opcode VA, value)
WRITE_SITES = [(0x411D10, 2), (0x411D28, 0), (0x411D6C, 0), (0x411DA4, 2)]
# Expected sub-id counts over records 132..630 (the clip-only range)
CLIP_ONLY_SUB_COUNTS = [22, 191, 21, 10, 29, 30, 20, 176]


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


class Exe:
    def __init__(self, path):
        self.b, self.secs = load(path)

    def rd(self, va, n):
        o = off(self.secs, va)
        return self.b[o:o + n]

    def dw(self, va):
        return struct.unpack('<I', self.rd(va, 4))[0]

    def cstr(self, va):
        o = off(self.secs, va)
        return self.b[o:self.b.index(b'\0', o)].decode('latin1')

    def name_table(self):
        names = []
        for i in range(160):
            p = self.dw(NAME_TABLE_VA + 4 * i)
            if p < IMAGE_BASE or p >= IMAGE_BASE + 0x200000:
                break
            names.append(self.cstr(p))
        return names

    def records(self):
        return [struct.unpack('<HHHH', self.rd(RECORDS_VA + 8 * i, 8))
                for i in range(RECORD_COUNT)]

    def screen_idx_writes(self):
        """Addresses of store instructions (89 0d / c7 05 forms) to DAT_02191e70."""
        pat = struct.pack('<I', SCREEN_IDX_VA)
        found = []
        i = self.b.find(pat)
        while i != -1:
            op = self.b[i - 2:i]
            if op == b'\x89\x0d' or op == b'\xc7\x05':
                found.append(self.va_of_file(i - 2))
            i = self.b.find(pat, i + 1)
        return found

    def va_of_file(self, fo):
        for sva, size, ro in self.secs:
            if ro <= fo < ro + size:
                return IMAGE_BASE + sva + (fo - ro)
        raise ValueError(hex(fo))


def analyse(path):
    e = Exe(path)
    names = e.name_table()
    recs = e.records()
    speech = [e.cstr(e.dw(SPEECH_TABLE_VA + 4 * i)) for i in range(132)]
    writes = e.screen_idx_writes()
    return e, names, recs, speech, writes


def selfcheck(path):
    e, names, recs, speech, writes = analyse(path)
    assert len(names) == 140, len(names)
    assert names[:8] == SINGLE, names[:8]
    groups = names[8:]
    assert all(GROUP_RE.match(n) for n in groups), 'group names'
    assert groups == [f'{l}{n:02d}{s}' for l in 'ABC' for n in range(1, 12) for s in 'abcd'], 'order'
    assert e.dw(NAME_TABLE_VA + 4 * 140) == 0xFFFFFFFF, 'entry 140 is not a pointer'
    assert len(recs) == RECORD_COUNT
    assert all(r[3] == i for i, r in enumerate(recs)), 'word3 is the record index'
    assert all(0 <= r[1] <= 7 for r in recs), 'sub ids are 0..7'
    assert all(r[2] in (0, 1) for r in recs), 'flag is 0 or 1'
    # speech records 0..131 play one name each from the 132 A/B/C entries
    assert speech == groups[:132], 'speech names = table entries 8..139'
    assert all(recs[i][1] == 1 for i in range(132)), 'records 0..131 all sub 1 (DIK)'
    counts = [sum(1 for r in recs[132:] if r[1] == s) for s in range(8)]
    assert counts == CLIP_ONLY_SUB_COUNTS, counts
    assert sum(counts) == 499
    # DAT_02191e70: four stores, all in FUN_00411ce0, values 0 or 2 (the 1024 path stores 2)
    assert writes == [va for va, _ in WRITE_SITES], [hex(w) for w in writes]
    assert [v for _, v in WRITE_SITES] == [2, 0, 0, 2]
    assert all(0x411CE0 <= va <= 0x411DC0 for va in writes)
    print('selfcheck ok: 140 names, 631 records, 132 speech records, 499 clip-only, 4 DAT_02191e70 stores')


def table(path):
    e, names, recs, speech, writes = analyse(path)
    for i, n in enumerate(names):
        print(f'{i:3d} {n}')
    print('records (index, sub, flag, length):')
    for i, r in enumerate(recs[:12]):
        print(f'  {i:3d} sub={r[1]} ({names[r[1]]}) flag={r[2]} len={r[0]}')
    print('DAT_02191e70 stores:', [hex(w) for w in writes])


def main():
    args = sys.argv[1:]
    if args and args[0] == '--selfcheck':
        selfcheck('extracted/exe/Ballerburg.exe')
    elif args and args[0] == '--table':
        table('extracted/exe/Ballerburg.exe')
    else:
        table(args[0] if args else 'extracted/exe/Ballerburg.exe')


if __name__ == '__main__':
    main()
