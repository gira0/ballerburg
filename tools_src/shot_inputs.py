#!/usr/bin/env python3
"""Shot inputs of Ballerburg.exe: power limit, match gravity, muzzle height and elevation per weapon type (P8.3mc).

Reads the tables and the few instructions that set these values from the user's own EXE and compares them with the
shots measured in the running game (tools_src/golden/shots.json, ai_stats.json). Stores no game bytes.

  python3 -I tools_src/shot_inputs.py [exe]             print the table per weapon type
  python3 -I tools_src/shot_inputs.py [exe] --selfcheck assert the numbers of notes/P8.3mc-shot-inputs.md
"""
import json
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BASE = 0x400000
MUZZLE = 0x534EB0      # int16 every 4 bytes, index = type
BLOCK = 0x534F18       # int16, index = block class 0..14
ELEVATION = 0x535268   # two bytes per type: lowest and highest step
TYPES = range(0x22, 0x34)
# (address, instruction bytes as decoded in the notes file)
CODE = {
    'human power key stops at 255 (cmp al,0xff)': (0x45CC0A, '3cff'),
    'human power key stops at 1 (cmp al,1)': (0x45CCBF, '3c01'),
    'human power drag stops at 255 (cmp eax,0xff)': (0x45CDAC, '3dff000000'),
    'match gravity, first writer: rand & 7': (0x42A2AE, '2507000080'),
    'match gravity, first writer: + 33': (0x42A2BA, '83c021'),
    'match gravity, second writer: rand & 7': (0x49D9F8, '2507000080'),
    'match gravity, second writer: + 33': (0x49DA04, '83c021'),
}


class Exe:
    def __init__(self, path):
        self.data = Path(path).read_bytes()

    def raw(self, va, n):
        return self.data[va - BASE:va - BASE + n]

    def s16(self, va):
        return struct.unpack('<h', self.raw(va, 2))[0]

    def muzzle(self, t):
        return -self.s16(MUZZLE + 4 * t)

    def elevation(self, t):
        low, high = self.raw(ELEVATION + 2 * t, 2)
        return min(high, max(low, 70 if t in (0x30, 0x33) else 38)) * 11


def selfcheck(exe):
    for what, (va, code) in CODE.items():
        got = exe.raw(va, len(code) // 2).hex()
        assert got == code, f'{what}: {got} at {va:#x}'
    assert [exe.muzzle(t) for t in (36, 37, 38, 46, 47)] == [330, 281, 600, 60, 60]
    block = [exe.s16(BLOCK + 2 * c) for c in range(15)]
    assert block[12] == block[14] == 945
    shots = json.loads((ROOT / 'tools_src/golden/shots.json').read_text())
    match = [s for s in shots if s['in_match']]
    assert len(match) == 16
    for s in match:
        assert s['elev'] == exe.elevation(s['type']), s
        assert 33 <= s['gravity'] <= 40, s
    stats = json.loads((ROOT / 'tools_src/golden/ai_stats.json').read_text())
    top = max(v['power']['max'] for v in stats.values() if isinstance(v, dict) and 'power' in v)
    assert 60 < top <= 255, top
    print(f'selfcheck ok: {len(CODE)} instructions, {len(match)} in-match shots, highest CPU power {top}')


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    exe = Exe(args[0] if args else ROOT / 'extracted/exe/Ballerburg.exe')
    if '--selfcheck' in sys.argv:
        selfcheck(exe)
        return
    print('type muzzle elevation')
    for t in TYPES:
        print(f'{t:#x} {exe.muzzle(t):6d} {exe.elevation(t):9d}')


if __name__ == '__main__':
    main()
