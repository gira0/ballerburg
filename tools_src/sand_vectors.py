#!/usr/bin/env python3
"""Golden vectors for the gold of the Magischer Sand on explosions (P8.3u): the original functions run in an emulator.

Usage: python3 -I tools_src/sand_vectors.py [--write | --selfcheck] [EXE]      (needs `pip install unicorn`)

On the made-up castles and ground of impact_vectors.py, one explosion record (powder mill 0x14, crater 0x16, Eishauch
0x15) runs through
  0x40ac20  the start handler of an impact record, with 0x406540 and 0x403820
with a random "who did it" byte 0x23b4300, random sand on every castle and random queens. Recorded: the gold of the four
players, their damage statistics 0x23809f0 and the durability of all cells.
--write stores tools_src/golden/sand_explosions.json, which port/test/sandExplosions.test.ts replays. --selfcheck
compares. No game bytes are embedded.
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

GOLDEN = os.path.join(HERE, "golden", "sand_explosions.json")
SEED, SCENES, STEPS = 8303, 30, 25
START_IMPACT, WHO, GOLD, QUEEN, SAND, WORTH = 0x40AC20, 0x23B4300, 0x237F420, 0x237F488, 0x2378C84, 0x23809F0
EXPLOSIONS = [0x14, 0x15, 0x16]
FLAG_HIT = 0x10000000
INDEX = bp.SLOTS - 1                                               # a record that the removals do not reach


class Machine(iv.Machine):
    def i32(self, addr):
        return struct.unpack("<i", self.uc.mem_read(addr, 4))[0]


def scene(m, rng):
    land = m.terrain(rng.randrange(1 << 31))
    start, steps = m.castles(rng), []
    for n in range(STEPS):
        who = rng.randrange(4)
        sand = [int(rng.random() < 0.6) for _ in range(4)]
        queen = [1 if owner == who and rng.random() < 0.7 else rng.randrange(4) for owner in range(4)]
        gold = [rng.choice([0, 100, 3000]) for _ in range(4)]
        for owner in range(4):
            o = owner * rc.STRIDE
            m.u32(GOLD + o, gold[owner])
            m.w(QUEEN + o, [queen[owner]])
            m.w(SAND + owner, [sand[owner]])
            m.w(WORTH + o, b"\0\0")
        col, row, rot = iv.CASTLES[rng.randrange(4)]
        typ, b, c = rng.choice(iv.LAYOUT)
        x, z = rc.centre(col, row, rot, b, c, m.exe.read(rc.SIZE + typ, 1)[0])
        at = [x + rng.randint(-700, 700), iv.GROUND, z + rng.randint(-700, 700)]
        kind = rng.choice(EXPLOSIONS)
        m.w(WHO, [who])
        m.u32(iv.STATUE, who)
        m.u32(bp.CLOCK, 5000 + n)
        rec = rc.QUEUE + 64 * INDEX
        m.w(rec, b"\0" * 64)
        m.u32(rec + 8, 1000 + n)                                   # the shot that the handler makes current
        m.w(rec + 0x14, struct.pack("<h", kind))
        m.u32(rec + 0x18, FLAG_HIT)
        m.w(rec + 0x1C, struct.pack("<3h", *at))
        m.call(START_IMPACT, INDEX)
        assert m.b(WHO) == who, "the handler of an explosion does not set the byte"
        m.w(rc.QHEAD, struct.pack("<hh", -1, 0))                   # later explosions are part of impact_vectors.py
        for i in range(bp.SLOTS):
            m.w(rc.QUEUE + 64 * i + 0x10, struct.pack("<h", i + 1))
        m.log = []
        steps.append({"who": who, "sand": sand, "queen": queen, "gold": gold, "clock": 5000 + n, "type": kind, "at": at,
                      "after": [m.i32(GOLD + o * rc.STRIDE) for o in range(4)],
                      "worth": struct.unpack("<H", m.uc.mem_read(WORTH + who * rc.STRIDE, 2))[0],
                      "left": iv.digest(m.durabilities())})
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
    paid = [s for s in steps if s["after"][s["who"]] > s["gold"][s["who"]]]
    own = sum(s["sand"][s["who"]] for s in paid)
    print("%d explosions, %d did damage, %d paid by the sand (%d while the payer's own castle was under it)" % (
        len(steps), sum(s["worth"] > 0 for s in steps), len(paid), own))
    assert len(paid) >= 50
    if "--write" in argv:
        with open(GOLDEN, "w") as f:
            f.write(mq.dump(data))
        print("wrote", os.path.relpath(GOLDEN))
    if "--selfcheck" in argv:
        with open(GOLDEN) as f:
            assert f.read() == mq.dump(data), "tools_src/golden/sand_explosions.json differs from the original code"
        print("selfcheck ok: the golden file equals the emulated original")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
