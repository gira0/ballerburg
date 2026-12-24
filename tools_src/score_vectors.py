#!/usr/bin/env python3
"""Golden vectors for the score of a match (P8.5ff): the original functions run in an emulator.

Usage: python3 -I tools_src/score_vectors.py [--write | --selfcheck] [EXE]      (needs `pip install unicorn`)

Made-up matches of two to four castles run through the original code of the user's own EXE:
  samples  0x4156f8..0x415766 with 0x417770 (strength of a castle) and 0x417e30 (halving at 50 samples), for a series of
           clocks while the gold, the people, the counters and the castles change
  score    0x4283b0: the 13 compared values, the points for the best, the score and the order of the castles
--write stores tools_src/golden/scores.json, which port/test/score.test.ts replays. --selfcheck compares.
No game bytes are embedded.
"""
import importlib.util
import json
import os
import random
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location("impact_vectors", os.path.join(HERE, "impact_vectors.py"))
iv = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(iv)
rc, bp, mq = iv.rc, iv.bp, iv.mq
GOLDEN = os.path.join(HERE, "golden", "scores.json")
SEED = 855
SAMPLE, SAMPLE_END, SCORE = 0x4156F8, 0x415766, 0x4283B0
COUNT, PACE, INDEX, CHAPTER, MODE = 0x534E80, 0x2378C80, 0x2378C81, 0x2378C75, 0x2378CA2
RECORD, SIDE, RESULT, ORDER = 0x2399880, 0x239992C, 0x2398720, 0x534E94
PALACE = 0x1D
# Per castle: address and struct code of the values a match changes, in the order of the golden file.
VALUES = [("gold", 0x237F420, "i"), ("people", 0x237F4A8, "h"), ("shots", 0x23809EA, "H"), ("hits", 0x23809EC, "H"),
          ("lost", 0x23809EE, "H"), ("damage", 0x23809F0, "i"), ("ammunition", 0x23809F8, "i"), ("research", 0x23809FC, "i"),
          ("magic", 0x2380A00, "i"), ("income", 0x2380A04, "i"), ("time", 0x2380A08, "i")]
TEAM, WON, WON_BEFORE = 0x2380A1C, 0x2380A1D, 0x2380A29
SERIES = [(0x23807C4, 2), (0x2380828, 2), (0x238088C, 2), (0x2380954, 1), (0x2380986, 1)]   # strength, buildings, magic, weapons, research


class Machine(iv.Machine):
    def values(self, owner, values):
        for (_, addr, code), v in zip(VALUES, values):
            self.w(addr + owner * rc.STRIDE, struct.pack("<" + code, v))

    def lists(self, owner, cells, guns):
        """Buildings [type, durability] and weapons [type] as the lists that 0x417770 walks."""
        o = owner * rc.STRIDE
        for i, (typ, durability) in enumerate(cells):
            self.w(rc.CELL + o + 12 * i - 2, struct.pack("<BBHHBBI", 255, i + 1 if i + 1 < len(cells) else 255, typ << 10, 0,
                                                         durability, 0, 0))
        self.w(0x237F48C + o, [0 if cells else 255])
        for i, typ in enumerate(guns):
            self.w(rc.WEAPON + o + 36 * i - 2, struct.pack("<BBH", 255, i + 1 if i + 1 < len(guns) else 255, typ << 10))
        self.w(0x237F493 + o, [0 if guns else 255])
        group = self.exe.read(iv.GROUP + PALACE, 1)[0]
        self.w(iv.FINISHED + o + 2 * group, [sum(t == PALACE for t, _ in cells)])

    def sample(self, clock):
        self.u32(bp.CLOCK, clock)
        ebp = self.STOP + 0x10000
        self.uc.reg_write(self.x86.UC_X86_REG_EBP, ebp)
        self.uc.reg_write(self.x86.UC_X86_REG_ESP, ebp - 0x200)
        self.uc.emu_start(SAMPLE, SAMPLE_END)

    def series(self, owner):
        n = self.b(INDEX)
        return [list(struct.unpack("<%d%s" % (n, "BH"[size - 1]), self.uc.mem_read(at + owner * rc.STRIDE, n * size)))
                for at, size in SERIES]


def match(m, rng, long):
    castles, count = [], rng.choice([2, 2, 3, 4])
    chapter = rng.choice([0, 1, 3, 4, 5, 6, 7, 7, 8, 8])
    mode = rng.randrange(4)
    full = m.exe.read(bp.FULL, 0x22)
    big = rng.choice([1, 20])
    teams = rng.choice([[0, 1, 2, 3], [0, 0, 1, 1], [0, 1, 1, 1], [0, 1, 0, 1]])[:count]
    if len(set(teams)) == 1:
        teams[0] = 3
    m.w(INDEX, [0])
    m.w(PACE, [0])
    m.u32(COUNT, count)
    m.w(CHAPTER, [chapter])
    m.w(MODE, [mode])
    m.w(RECORD + 1, [0])
    now = []
    for owner in range(4):
        o = owner * rc.STRIDE
        for at, size in SERIES:
            m.w(at + o, b"\0" * 50 * size)
        here = owner < count
        # Only one person in a level against the computer.
        level = 0 if owner == 0 else rng.choice([1, 5, 9, 10] + [0] * (4 < chapter < 8))
        m.w(SIDE + owner, [owner if here else 255])
        m.w(RECORD + 2 + owner, [level])
        m.w(TEAM + o, [teams[owner] if here else owner])
        m.w(WON + o, b"\xff")
        m.w(WON_BEFORE + o, b"\xff")
        v = [0] * len(VALUES)
        cells, guns = [], []
        if here:
            v = [rng.randint(-50, 4000 * big), rng.randint(0, 900), rng.choice([0, 0, rng.randint(1, 30)]), 0, rng.randint(0, 3), 0, 0,
                 rng.choice([0, 1500]), rng.choice([0, 700]), 0, 0]
            types = [PALACE] + [rng.randrange(0x22) for _ in range(rng.randint(0, 40))]
            cells = [[t, rng.randint(1, full[t])] for t in types]
            guns = [rng.randint(0x22, 0x35) for _ in range(rng.randint(1, 12))]
            castles.append({"team": teams[owner], "level": level, "cells": cells, "guns": guns})
        m.values(owner, v)
        m.lists(owner, cells, guns)
        now.append(v)
    start = [v[:] for v in now[:count]]
    fallen, steps, clock = set(), [], 0
    for n in range(130 if long else rng.randint(1, 8)):
        pace = m.b(PACE)
        clock = ((clock >> 4 + pace) + rng.choice([1, 1, 1, 2])) * (16 << pace) + rng.choice([5, 5, 5, 5, 5, 5, 6])
        owner, change = rng.randrange(count), {}
        v = now[owner]
        for i in rng.sample(range(10), rng.randint(1, 5)):
            up = {0: 300, 1: 40, 2: 12, 3: 0, 4: 6, 5: 900, 6: 500, 7: 1500, 8: 700, 9: 800}[i] * (big if i > 4 else 1)
            v[i] = min(max(v[i] + rng.randint(0 if i > 1 else -up, up), 0 if i else -500), 30000 if i in (1, 2, 4) else 10 ** 9)
            change[i] = v[i]
        if v[2] > v[3]:
            v[3] = change[3] = rng.randint(v[3], v[2])
        falls = 0
        if not fallen and rng.random() < (0.01 if long else 0.08):
            fallen.add(owner)
            falls = 1
            m.lists(owner, [], [])
        m.values(owner, v)
        m.sample(clock)
        steps.append([clock, owner, [[i, x] for i, x in sorted(change.items())], falls])
    clock += rng.randrange(400)
    m.u32(bp.CLOCK, clock)
    team = rng.choice(teams + [-1])
    for owner in range(4):
        time = max(0, (clock >> 4) - (rng.randint(0, 4) if owner not in fallen else rng.randint(0, 60)))
        if owner < count:
            now[owner][10] = time
            m.values(owner, now[owner])
            m.w(WON + owner * rc.STRIDE, [1 if teams[owner] == team else 255])
    series = [m.series(o) for o in range(count)]
    if m.b(INDEX) == 0:
        return None                                                # the original would read the bytes before the series
    m.call(SCORE)
    out = struct.unpack("<116i", m.uc.mem_read(RESULT, 4 * 116))
    order = [i for i in m.uc.mem_read(ORDER, 4) if i < count]
    return {
        "chapter": chapter, "mode": mode, "castles": [{**c, "start": s} for c, s in zip(castles, start)], "steps": steps,
        "clock": clock, "times": [v[10] for v in now[:count]], "winners": team, "pace": m.b(PACE), "series": iv.digest(series),
        "order": order, "values": [[out[4 * f + o] for f in range(13)] for o in range(count)],
        "best": [sum(1 << f for f in range(13) if out[60 + 14 * o + f]) for o in range(count)], "points": [out[52 + o] for o in range(count)],
        "won": [int(m.b(WON + o * rc.STRIDE) == 1) for o in range(count)],
    }


def main(argv):
    paths = [a for a in argv if not a.startswith("--")]
    exe = rc.Exe(paths[0] if paths else os.path.join(HERE, "..", "extracted", "exe", "Ballerburg.exe"))
    try:
        import unicorn  # noqa: F401
    except ImportError:
        print("emulation NOT run: pip install unicorn")
        return 1
    m, rng = Machine(exe), random.Random(SEED)
    m.terrain(1)
    m.castles(rng)
    matches = [match(m, random.Random(rng.randrange(1 << 31)), n % 20 == 0) for n in range(180)]
    data = {"matches": [x for x in matches if x]}
    counts = (len(data["matches"]), sum(len(x["steps"]) for x in data["matches"]), sum(x["pace"] > 0 for x in data["matches"]),
              sum(p > 0 for x in data["matches"] for p in x["points"]))
    print("%d matches, %d clocks, %d matches with halved series, %d scores above 0" % counts)
    if "--write" in argv:
        with open(GOLDEN, "w") as f:
            f.write(mq.dump(data))
        print("wrote", os.path.relpath(GOLDEN))
    if "--selfcheck" in argv:
        with open(GOLDEN) as f:
            assert f.read() == mq.dump(data), "tools_src/golden/scores.json differs from the original code"
        assert counts == COUNTS, "other counts than in the notes"
        print("selfcheck ok: the golden file equals the emulated original")
    return 0


COUNTS = (176, 1936, 9, 464, 0)

if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
