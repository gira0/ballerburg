#!/usr/bin/env python3
"""Golden vectors for hits on the gold transporter (P8.5fe): the original functions run in an emulator.

Usage: python3 -I tools_src/air_hit_vectors.py [--write | --selfcheck] [EXE]      (needs `pip install unicorn`)

On the castles of impact_vectors.py every castle sends a transporter (type 0x35). For each step the original
  flies    0x41487e..0x414a53, the walk of one tick (now and then the transporter is put near a castle or over open ground)
  strikes  0x4019b0 with 0x402b40 and 0x403820 for a random step of a ball near a transporter: flag, hit point, damage byte
           0x237ff1d, removal through 0x406220, statistics 0x23809ec and 0x23809f0, durability of all buildings
--write stores tools_src/golden/air_hits.json, which port/test/airTargets.test.ts replays. --selfcheck compares.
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
GOLDEN = os.path.join(HERE, "golden", "air_hits.json")
SEED, TYPE, SHAPE, SLOT = 85, 0x35, 0x1E, 12
FLY, FLY_END = 0x41487E, 0x414A53
UNIT = 0x237FF00
HITS, WORTH = 0x23809EC, 0x23809F0


def unit(owner):
    return UNIT + owner * rc.STRIDE + 36 * SLOT


def put(m, owner, x, z, goal):
    """A transporter in the slot after the weapons, in the map as 0x4088c0 enters it."""
    top = m.i32(iv.HEIGHT_PTR)
    y = struct.unpack("<i", struct.pack("<I", m.call(0x401540, x, z, top)))[0] - 0xE00
    m.w(unit(owner), struct.pack("<BBHHHI6h2h", 255, len(iv.WEAPONS) - 1, TYPE << 10, 0, 1000 | ((owner + 1) % 4) << 14, owner << 16 | SLOT,
                                 x, y, z, x, y, z, *goal) + b"\0" * 8)
    m.w(rc.WEAPON - 2 + owner * rc.STRIDE + 36 * (len(iv.WEAPONS) - 1), [SLOT])
    m.w(0x237F493 + owner * rc.STRIDE, [SLOT])
    m.call(0x402F30, x, y, z, SHAPE, 0, owner << 16 | SLOT)


class Machine(iv.Machine):
    def i32(self, at):
        return struct.unpack("<i", self.uc.mem_read(at, 4))[0]

    def fly(self, owner):
        ebp = self.STOP + 0x10000
        self.w(ebp - 0x25, struct.pack("<Bi", SLOT, owner))
        self.uc.reg_write(self.x86.UC_X86_REG_EBP, ebp)
        self.uc.reg_write(self.x86.UC_X86_REG_ESP, ebp - 0x200)
        self.uc.emu_start(FLY, FLY_END)

    def at(self, owner):
        return struct.unpack("<3h", self.uc.mem_read(unit(owner) + 0xC, 6))


def run(m, rng, count):
    land = m.terrain(rng.randrange(1 << 31))
    cells = m.castles(rng)
    for owner in range(4):
        m.w(HITS + owner * rc.STRIDE, b"\0" * 8)
    flying, steps = {}, []
    for n in range(count):
        owner = rng.randrange(4)
        new = None
        if owner not in flying:
            other = iv.CASTLES[rng.randrange(4)]
            spread = rng.choice([3000, 9000])
            new = [max(-30000, min(30000, v + rng.randint(-spread, spread))) for v in (other[0] * 1024, -other[1] * 1024)]
            # Too far to be reached in this run: the arrival is in support_transfer.py.
            goal = [-30000 if new[0] > 0 else 30000, rng.randint(-30000, 30000)]
            put(m, owner, *new, goal)
            flying[owner] = True
            new += goal
        for o in range(4):
            if o in flying:
                m.fly(o)
        x, y, z = place = m.at(owner)
        t = rng.choice([0, 9, 9, 10, 11, 15, 18])
        middle = [x + rng.randint(-250, 250), y + rng.randint(-500, 500), z + rng.randint(-250, 250)]
        way = [rng.randint(-600, 600) for _ in range(3)]
        start, end = [a - b for a, b in zip(middle, way)], [a + b for a, b in zip(middle, way)]
        if rng.random() < 0.15:                                    # also buildings under a raised square
            typ, b, c = rng.choice(iv.LAYOUT)
            bx, bz = rc.centre(*iv.CASTLES[owner], b, c, m.exe.read(rc.SIZE + typ, 1)[0])
            end = [bx, rng.randint(-1300, 100), bz]
            start = [bx + rng.randint(-600, 600), end[1] - rng.randint(-300, 900), bz + rng.randint(-600, 600)]
        ball = [max(-32000, min(32000, v)) for v in start + end]
        attacker = rng.randrange(4)
        m.w(rc.ACTOR, [attacker])
        m.u32(iv.STATUE, attacker)
        m.u32(bp.CLOCK, 5000 + n)
        m.u32(iv.SHOT, 1000 + n)
        m.u32(iv.UNDER, 0xFFFFFFFF)
        m.w(iv.RECORD, b"\0" * 0x30)
        m.w(iv.RECORD, struct.pack("<h", t))
        m.w(iv.RECORD + 6, struct.pack("<3h", *ball[3:]))
        m.w(iv.RECORD + 0x18, struct.pack("<3h", *ball[:3]))
        m.log = []
        m.call(iv.WALK, iv.RECORD, 0)
        hit = struct.unpack("<3hI", m.uc.mem_read(iv.RECORD + 0x1E, 10))
        m.w(rc.QHEAD, struct.pack("<hh", -1, 0))
        for i in range(bp.SLOTS):
            m.w(rc.QUEUE + 64 * i + 0x10, struct.pack("<h", i + 1))
        air = hit[3] >> 28 == 2 and hit[3] >> 20 & 15 == 0
        gone = damage = 0
        if air:
            victim = hit[3] >> 16 & 3
            assert hit[3] & 0xFFFF == SLOT
            gone = int(m.b(0x237F493 + victim * rc.STRIDE) != SLOT)
            damage = 12 if gone else m.b(unit(victim) + 0x1D)
            if gone:
                del flying[victim]
        stats = [struct.unpack("<HHi", m.uc.mem_read(HITS + o * rc.STRIDE, 8)) for o in range(4)]
        point = (0, 0, 0) if hit[3] in (0, 0x40000000) else hit[:3]
        steps.append([owner, new or 0, *place, t, attacker, *ball, *point, hit[3], damage, gone,
                      iv.digest([m.durabilities(), [[s[0], s[2]] for s in stats]])])
    return {"terrain": land, "cells": cells, "steps": steps}


def main(argv):
    paths = [a for a in argv if not a.startswith("--")]
    exe = rc.Exe(paths[0] if paths else os.path.join(HERE, "..", "extracted", "exe", "Ballerburg.exe"))
    try:
        import unicorn  # noqa: F401
    except ImportError:
        print("emulation NOT run: pip install unicorn")
        return 1
    m, rng = Machine(exe), random.Random(SEED)
    data = {"runs": [run(m, random.Random(rng.randrange(1 << 31)), 500) for _ in range(4)]}
    steps = [s for r in data["runs"] for s in r["steps"]]
    air = [s for s in steps if s[-4] >> 28 == 2 and s[-4] >> 20 & 15 == 0]
    counts = (len(steps), len(air), sum(s[-2] for s in air), sum(s[-4] >> 28 == 2 for s in steps) - len(air))
    print("%d steps, %d hits on transporters, %d of them shot down, %d hits on buildings" % counts)
    if "--write" in argv:
        with open(GOLDEN, "w") as f:
            f.write(mq.dump(data))
        print("wrote", os.path.relpath(GOLDEN))
    if "--selfcheck" in argv:
        with open(GOLDEN) as f:
            assert f.read() == mq.dump(data), "tools_src/golden/air_hits.json differs from the original code"
        assert counts == COUNTS, "other counts than in the notes"
        print("selfcheck ok: the golden file equals the emulated original")
    return 0


COUNTS = (2000, 428, 80, 124)

if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
