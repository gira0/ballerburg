#!/usr/bin/env python3
"""Golden vectors for the doubled blast on a computer's palace (P8.3qe, P8.3o): the original functions run in an emulator.

Usage: python3 -I tools_src/alarm_blast_vectors.py [--write | --selfcheck] [EXE]      (needs `pip install unicorn`)

On the made-up castles and ground of impact_vectors.py, for random gold, people, time, CPU level and palace damage:
  0x418130  sets the tax rate and the alarm level of the castle
  0x4019b0  one step of a ball that comes down near its palace; its call 0x403820 does the damage, with and without the
            research that halves a blast, and with Magischer Sand, which pays the shooter for the damage
--write stores tools_src/golden/alarm_blast.json, which port/test/alarmBlast.test.ts replays. --selfcheck compares.
A hook on 0x40439e counts how often the game itself doubled the damage. No game bytes are embedded.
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
mq, rc, bp = iv.mq, iv.rc, iv.bp

GOLDEN = os.path.join(HERE, "golden", "alarm_blast.json")
SEED, SCENES, STEPS = 8315, 40, 20
UPKEEP, DOUBLED = 0x418130, 0x40439E
GOLD, PEOPLE, TAX, ALARM, QUEEN, SAND = 0x237F420, 0x237F4A8, 0x237F4B0, 0x237F49A, 0x237F488, 0x2378C84
PALACE_CELL, PALACE = 0x237F442, 0                                 # the palace is the first piece of the layout
FULL_PALACE = 0x535189
BLASTS = [0, 1, 2, 3, 4, 10, 11, 12, 13, 15, 16, 18, 20, 21, 22, 23, 24]


class Machine(iv.Machine):
    def __init__(self, exe):
        super().__init__(exe)
        self.doubled = 0
        self.uc.hook_add(self.unicorn.UC_HOOK_CODE, self.count, begin=DOUBLED, end=DOUBLED)

    @property
    def unicorn(self):
        import unicorn
        return unicorn

    def count(self, *_):
        self.doubled += 1

    def i32(self, addr):
        return struct.unpack("<i", self.uc.mem_read(addr, 4))[0]


def scene(m, rng):
    land = m.terrain(rng.randrange(1 << 31))
    start, steps = m.castles(rng), []
    full = m.exe.read(FULL_PALACE, 1)[0]
    for n in range(STEPS):
        victim, shooter = rng.randrange(4), rng.randrange(4)
        v = victim * rc.STRIDE
        if m.durabilities()[victim * (len(iv.LAYOUT) + 1) + PALACE] < 0:
            continue
        level = rng.choice([0, 1, 5, 9, 10])
        gold, people = [rng.choice([0, 200, 499, 500, 3000]) for _ in range(4)], rng.choice([0, 9, 10, 40])
        clock = rng.choice([500, 1919, 1920, 9000])
        palace, research = rng.randint(full // 2, full * 9 // 10), rng.choice([0, 0, 0x20])
        sand, queen = rng.randrange(2), rng.randrange(4)
        for owner in range(4):
            o = owner * rc.STRIDE
            m.u32(GOLD + o, gold[owner])
            m.w(PEOPLE + o, struct.pack("<h", people))
            m.w(mq.IS_CPU + o, [level if owner == victim else 0])
            m.w(ALARM + o, [0])
            m.w(bp.RESEARCH + o, [research])
            m.w(QUEEN + o, [queen])
            m.w(SAND + owner, [sand if owner == victim else 0])
        m.w(PALACE_CELL + v, [PALACE])
        m.w(rc.CELL + v + 12 * PALACE + 4, [palace])
        m.u32(bp.CLOCK, clock)
        m.call(UPKEEP, victim)
        alarm, tax = m.b(ALARM + v), m.b(TAX + v)
        _, b, c = iv.LAYOUT[PALACE]
        x, z = rc.centre(*iv.CASTLES[victim], b, c, m.exe.read(rc.SIZE + iv.LAYOUT[PALACE][0], 1)[0])
        end = [x + rng.randint(-900, 900), rng.randint(0, 300), z + rng.randint(-900, 900)]
        prev = [end[0] + rng.randint(-200, 200), end[1] - 900, end[2] + rng.randint(-200, 200)]
        t = rng.choice(BLASTS)
        m.w(rc.ACTOR, [shooter])
        m.u32(iv.STATUE, shooter)
        m.u32(iv.SHOT, 1000 + n)                                   # the game marks what a shot has damaged with it
        m.u32(iv.UNDER, 0xFFFFFFFF)
        m.w(iv.RECORD, b"\0" * 0x30)
        m.w(iv.RECORD, struct.pack("<h", t))
        m.w(iv.RECORD + 6, struct.pack("<3h", *end))
        m.w(iv.RECORD + 0x18, struct.pack("<3h", *prev))
        before = m.doubled
        m.call(iv.WALK, iv.RECORD, 0)
        m.w(rc.QHEAD, struct.pack("<hh", -1, 0))                   # explosions are part of impact_vectors.py
        for i in range(bp.SLOTS if m.log else 0):
            m.w(rc.QUEUE + 64 * i + 0x10, struct.pack("<h", i + 1))
        m.log = []
        steps.append({"victim": victim, "shooter": shooter, "level": level, "people": people, "clock": clock, "palace": palace,
                      "research": research, "sand": sand, "queen": queen, "type": t, "prev": prev, "cur": end, "gold": gold,
                      "alarm": alarm, "tax": tax, "doubled": m.doubled - before, "left": iv.digest(m.durabilities()),
                      "after": [m.i32(GOLD + o * rc.STRIDE) for o in range(4)]})
    return {"terrain": land, "cells": start, "steps": steps}


def generate(exe):
    m, rng = Machine(exe), random.Random(SEED)
    return {"scenes": [scene(m, rng) for _ in range(SCENES)]}


def main(argv):
    paths = [a for a in argv if not a.startswith("--")]
    exe = rc.Exe(paths[0] if paths else os.path.join(HERE, "..", "extracted", "exe", "Ballerburg.exe"))
    try:
        import unicorn  # noqa: F401
    except ImportError:
        print("emulation NOT run: pip install unicorn")
        return 1
    data = generate(exe)
    steps = [s for x in data["scenes"] for s in x["steps"]]
    alarms = [sum(s["alarm"] == a for s in steps) for a in range(3)]
    doubled = [s for s in steps if s["doubled"]]
    halved = sum(s["research"] != 0 for s in doubled)
    paid = sum(s["after"][s["shooter"]] > s["gold"][s["shooter"]] for s in doubled)
    print("%d impacts, alarm level 0/1/2: %d/%d/%d, doubled by the game: %d (%d of them halved by research, %d paid by the sand)" % (
        len(steps), *alarms, len(doubled), halved, paid))
    assert all(s["alarm"] == 2 and s["level"] for s in doubled)
    if "--write" in argv:
        with open(GOLDEN, "w") as f:
            f.write(mq.dump(data))
        print("wrote", os.path.relpath(GOLDEN))
    if "--selfcheck" in argv:
        with open(GOLDEN) as f:
            assert f.read() == mq.dump(data), "tools_src/golden/alarm_blast.json differs from the original code"
        print("selfcheck ok: the golden file equals the emulated original")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
