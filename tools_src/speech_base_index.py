#!/usr/bin/env python3
"""Speech base index (callers of FUN_004658b0) and the clip name families (P5.7f).

Reads the user's own extracted/ tree; no game bytes are embedded.

  * finds every direct call of FUN_004658b0 and checks the index arithmetic in front of them:
    index = (DAT_02378c76 - 1) * 0x2c + DAT_02378c78 * 4 + repeat
  * reads the tutorial menu entries (0x52aac0) that set DAT_02378c76 and the hint delays (0x536560)
  * enumerates all tutorial indices and compares them with the speech names and files
  * measures the mp3 files frame by frame and compares them with word 0 of the sound records
  * groups the clip name (record word 1) of the 499 event records by speaker folder

Usage: python3 -I tools_src/speech_base_index.py [--selfcheck | --hints | --families]
"""
import collections
import math
import pathlib
import struct
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
EXE = ROOT / 'extracted/exe/Ballerburg.exe'
SPEECH = ROOT / 'extracted/Sound/Speech'
VIDEOS = ROOT / 'extracted/installer/app/Videos'
BASE = 0x400000
STARTER = 0x4658B0
RECORDS, N_RECORDS = 0x51A9D0, 631
CLIP_NAMES, SPEECH_NAMES = 0x51BD88, 0x51BDA8
DELAYS = 0x536560
MENU, MENU_END = 0x52AAC0, 0x52AB88      # 4-byte entries: ?, type (-> c75), value (-> c76), ?
EVENT_BASE = 0x84                        # FUN_00465930: record = 0x84 + event id + variant
TUTORIALS, STEPS, LINES = 3, 11, 4
LONGER = {'A01a': 1, 'A07a': 1, 'A09a': 1}   # records one second longer than the rounded-up file
# speaker group (folder, or folder plus letter/campaign) -> clip family
FAMILIES = {'GENIE': 'ERF', 'MAGIER': 'ZAU', 'K1': 'GKG', 'K2': 'OKG', 'K3': 'EKG', 'K4': 'BKG',
            'A': 'DIK', 'B': 'DIK', 'C': 'DIK', 'H': 'DIK', 'D': 'DUK', 'E': 'DUK', 'F': 'DUK'}


class Exe:
    def __init__(self, path=EXE):
        self.b = b = pathlib.Path(path).read_bytes()
        pe = struct.unpack_from('<I', b, 0x3C)[0]
        n, opt = struct.unpack_from('<H', b, pe + 6)[0], struct.unpack_from('<H', b, pe + 20)[0]
        self.secs = [struct.unpack_from('<IIII', b, pe + 24 + opt + 40 * i + 8) for i in range(n)]

    def rd(self, va, n):
        for vs, rva, rs, ro in self.secs:
            if rva <= va - BASE < rva + rs:
                return self.b[ro + va - BASE - rva:][:n]
        raise ValueError(hex(va))

    def u32(self, va):
        return struct.unpack('<I', self.rd(va, 4))[0]

    def name(self, va):
        return self.rd(self.u32(va), 16).split(b'\0')[0].decode('latin1')

    def calls(self, target):
        _, rva, rs, ro = self.secs[0]
        text, out = self.b[ro:ro + rs], []
        i = text.find(b'\xe8')
        while 0 <= i <= len(text) - 5:
            va = BASE + rva + i
            if va + 5 + struct.unpack_from('<i', text, i + 1)[0] == target:
                out.append(va)
            i = text.find(b'\xe8', i + 1)
        return out

    def records(self):
        return [struct.unpack('<4h', self.rd(RECORDS + 8 * i, 8)) for i in range(N_RECORDS)]


def index(tutorial, step, line):
    return (tutorial - 1) * 0x2C + step * 4 + line


BITRATE = {1: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
           2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160]}


def mp3_seconds(path):
    """Sum of the layer III frame durations (skips tags and other non-frame bytes)."""
    b = path.read_bytes()
    pos, secs = 0, 0.0
    if b[:3] == b'ID3':
        pos = 10 + sum((b[6 + i] & 0x7F) << (21 - 7 * i) for i in range(4))
    while pos + 4 <= len(b):
        h = struct.unpack_from('>I', b, pos)[0]
        ver, layer, br, sr, pad = h >> 19 & 3, h >> 17 & 3, h >> 12 & 15, h >> 10 & 3, h >> 9 & 1
        if h >> 21 != 0x7FF or ver == 1 or layer != 1 or br in (0, 15) or sr == 3:
            pos += 1
            continue
        mpeg1 = ver == 3
        rate = [44100, 48000, 32000][sr] // {3: 1, 2: 2, 0: 4}[ver]
        secs += (1152 if mpeg1 else 576) / rate
        pos += (144000 if mpeg1 else 72000) * BITRATE[1 if mpeg1 else 2][br] // rate + pad
    return secs


def events():
    """(id, clip name, variants) of every FUN_0042bc60 event, from the P5.6c tool."""
    out = subprocess.run([sys.executable, '-I', str(ROOT / 'tools_src/sound_index_writers.py'),
                          str(EXE), '--speech'], capture_output=True, text=True, check=True).stdout
    rows = [[c.strip() for c in line.split('|')] for line in out.splitlines()]
    return [(int(r[0]), r[1], int(r[2])) for r in rows if len(r) == 6 and r[0].isdigit()]


def group(name):
    folder, stem = name.split('/')
    return {'Kampagne': stem[:2], 'Kugelschlepper': stem[0]}.get(folder, folder)


def families(e):
    recs = e.records()
    table, flags = collections.defaultdict(collections.Counter), collections.defaultdict(set)
    for ident, name, variants in events():
        for v in range(variants):
            _, sub, flag, _ = recs[EVENT_BASE + ident + v]
            table[group(name)][e.name(CLIP_NAMES + 4 * sub)] += 1
            flags[flag].add(name)
    return table, flags


def hints(e):
    recs = e.records()
    delay = struct.unpack('<132h', e.rd(DELAYS, 264))
    for t in range(1, TUTORIALS + 1):
        for s in range(STEPS):
            i = index(t, s, 0)
            yield t, s, i, [e.name(SPEECH_NAMES + 4 * (i + k)) for k in range(LINES)], \
                delay[i:i + LINES], recs[i:i + LINES]


def selfcheck():
    e = Exe()
    assert e.calls(STARTER) == [0x40E1F4, 0x421B70, 0x421BFD]
    # FUN_00421380: imul edx,edx,0x2c / lea eax,[edx+ecx*4]; main loop: lea eax,[edx*4-0x2c]
    assert e.rd(0x421B3B, 3)[2] == 0x2C and e.rd(0x421B3E, 3)[2] == 0x8A
    assert struct.unpack('<i', e.rd(0x40E1EC, 7)[3:])[0] == -0x2C
    menu = [e.rd(va, 4) for va in range(MENU, MENU_END, 4)]
    assert [(i, m[2]) for i, m in enumerate(menu) if m[1] == 6 and i >= 5] == [(18, 1), (19, 2), (20, 3)]
    rows, seen, longer = list(hints(e)), [], {}
    for t, s, i, names, delay, recs in rows:
        assert names == [f'{"ABC"[t - 1]}{s + 1:02d}{c}' for c in 'abcd']
        assert [r[2] for r in recs] == [0, 0, 1, 1]
        for k, (n, r) in enumerate(zip(names, recs)):
            path = SPEECH / f'{n.lower()}.mp3'
            extra = r[0] // 16 - math.ceil(mp3_seconds(path))
            if extra:
                longer[n] = extra
            seen.append(i + k)
        # line k+1 starts delay[k] seconds into the step: never while line k still runs
        starts = [0, *delay[:3]]
        assert all(starts[k + 1] >= starts[k] + recs[k][0] // 16 for k in range(3)), (t, s)
    assert seen == list(range(132)), 'every record 0..131 exactly once'
    assert longer == LONGER, longer
    assert all(r[0] % 16 == 0 for r in e.records())
    table, flags = families(e)
    assert {g: list(c) for g, c in table.items()} == {g: [f] for g, f in FAMILIES.items()}, table
    assert sum(sum(c.values()) for c in table.values()) == 488
    assert not flags[0] & flags[1]
    clips = {f'{f}_{n:04d}.sks' for f in set(FAMILIES.values()) for n in range(1, 8)}
    for d in ('0640', '1024'):
        assert {p.name for p in (VIDEOS / d).iterdir()} == clips
    print(f'selfcheck ok: 3 callers, 33 steps x 4 lines = indices 0..131, {132 - len(longer)} of 132 lengths = '
          'ceil(seconds) * 16 (3 are 1 s longer), 488 event records in 8 clip families, 56 clips per size')


def main():
    e = Exe()
    if '--selfcheck' in sys.argv:
        return selfcheck()
    if '--families' in sys.argv:
        table, flags = families(e)
        for g, c in table.items():
            print(g, dict(c))
        print('flag 0:', *sorted(flags[0]))
        print('flag 1:', len(flags[1]), 'other events')
        return
    print('tutorial step index names delay[s] length[s]')
    for t, s, i, names, delay, recs in hints(e):
        print(t, s, i, *names, delay, [r[0] // 16 for r in recs])


if __name__ == '__main__':
    main()
