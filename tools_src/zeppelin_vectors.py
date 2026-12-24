#!/usr/bin/env python3
"""Golden vectors for the zeppelin (P8.3qd, P8.3pg): the original functions run in an emulator.

Usage: python3 -I tools_src/zeppelin_vectors.py [--write | --selfcheck] [EXE]      (needs `pip install unicorn`)

On the castles of impact_vectors.py:
  flights  a castle buys a zeppelin (0x406730). Then on every tick the pump 0x4079a0 (birth 0x4088c0, steering 0x40a230,
           launch 0x407a80, bomb 0x40a2c0 and 0x40a450), the fires 0x412e50 and the zeppelin's part 0x414445..0x414bad of the
           frame pass. A person loads, steers (0x4075a0) and drops at random; a computer castle gets targets from 0x4202d0
           and gives the order 0x4241f0 every 16 ticks. Record, bombs, gold and all buildings are compared
  strikes  0x4019b0 with 0x402b40 and 0x403820 for random steps of a ball near a moving zeppelin
  aims     0x422960 for ballistas (types 0x2b and 0x2c) at standing and moving zeppelins
--write stores tools_src/golden/zeppelin.json, which port/test/zeppelin.test.ts replays. --selfcheck compares.
No game bytes are embedded.
"""
import importlib.util
import json
import math
import os
import random
import struct
import sys
from unittest import mock

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location("impact_vectors", os.path.join(HERE, "impact_vectors.py"))
iv = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(iv)
rc, bp, mq = iv.rc, iv.bp, iv.mq
GOLDEN = os.path.join(HERE, "golden", "zeppelin.json")
SEED, TYPE, SHAPE, SLOT = 834, 0x34, 0x21, len(iv.WEAPONS)
ORDER_FIRE, ORDER_STEER, ASSIGN, AIM = 0x4241F0, 0x4075A0, 0x4202D0, 0x422960
FRAME, FRAME_END = 0x414445, 0x414BAD
UNIT, GOLD, OWED, LIST = 0x237FF00, 0x237F420, 0x237F428, 0x23800D4
RAND, DRIFT, FOG, CALM, NIGHT = 0x53C3B8, 0x238541C, 0x2399974, 0x2378C82, 0x2378C74
START, STRIDE = 1000, rc.STRIDE
BALLISTA = next(i for i, w in enumerate(iv.WEAPONS) if w[0] == 0x2C)
NO_GOAL = 0x7FFF


class Machine(iv.Machine):
    # On top of the inherited stubs: the two messages about a lost weapon.
    STUBS = {**iv.Machine.STUBS, 0x42C220: 4}

    def __init__(self, exe):
        import unicorn
        # Nothing here reads the log of stubbed calls, and its hook on every instruction takes most of the time.
        with mock.patch.object(unicorn.Uc, "hook_add", lambda *a, **k: 0):
            super().__init__(exe)

    def scene(self, rng):
        land = self.terrain(rng.randrange(1 << 31))
        cells = self.castles(rng)
        for o in range(0, 4 * STRIDE, STRIDE):
            for i in range(SLOT, 13):
                self.w(rc.WEAPON - 2 + o + 36 * i, bytes([i + 1 if i < 12 else 255, 255]))
            self.w(0x237F494 + o, [SLOT])
            self.w(mq.CAP + o, [13])
        self.w(0x2399980, b"\0" * 4)
        self.w(NIGHT, b"\0")
        return {"terrain": land, "cells": cells}

    def unit(self, owner, slot=SLOT):
        return UNIT + owner * STRIDE + 36 * slot

    def record(self, owner):
        """Position, position before, heading, wanted heading, flags, goal and damage; None without a zeppelin."""
        raw = bytes(self.uc.mem_read(self.unit(owner), 36))
        if self.b(0x237F493 + owner * STRIDE) != SLOT:
            return None
        flags, want = struct.unpack_from("<H", raw, 6)[0], struct.unpack_from("<H", raw, 0x1E)[0]
        gx, gz = struct.unpack_from("<2h", raw, 0x18)
        return [*struct.unpack_from("<6h", raw, 0xC), flags & 0xFFF, want & 0xFFF, flags >> 12, gx, gz, raw[0x1D]]

    def frame(self, owner):
        ebp = self.STOP + 0x10000
        self.w(ebp - 0x25, struct.pack("<Bi", SLOT, owner))
        self.uc.reg_write(self.x86.UC_X86_REG_EBP, ebp)
        self.uc.reg_write(self.x86.UC_X86_REG_ESP, ebp - 0x200)
        self.uc.emu_start(FRAME, FRAME_END, count=200000)
        assert self.uc.reg_read(self.x86.UC_X86_REG_EIP) == FRAME_END

    def gold(self, owner):
        return struct.unpack("<i", self.uc.mem_read(GOLD + owner * STRIDE, 4))[0]

    def put(self, owner, x, z, heading, flags=0x2000):
        """A zeppelin in the slot after the weapons that flies on its heading, in the map as 0x414697 enters it."""
        y = struct.unpack("<i", struct.pack("<I", self.call(0x401540, x, z, iv.HEIGHTS)))[0] - 0xE00
        self.w(self.unit(owner), struct.pack("<BBHHHI", 255, SLOT - 1, TYPE << 10, 0x4000, flags | 0x1000 | heading, owner << 16 | SLOT)
               + struct.pack("<6h2hBBHH", x, y, z, x, y, z, NO_GOAL, 0, 0, 0, heading, 0) + b"\0" * 2)
        self.w(rc.WEAPON - 2 + owner * STRIDE + 36 * (SLOT - 1), [SLOT])
        self.w(0x237F493 + owner * STRIDE, [SLOT])
        self.call(0x402F30, x, y, z, SHAPE, heading >> 10, owner << 16 | SLOT)


def towards(record, place, rng):
    dx, dz = place[0] - record[0], place[1] - record[2]
    return (round(math.atan2(dz, dx) * 2048 / math.pi) + rng.randint(-60, 60)) & 0xFFF


def flight(m, rng, owner, computer, ticks):
    data = m.scene(rng)
    enemy = (owner + rng.randint(1, 3)) % 4
    level = rng.randint(1, 10) if computer else 0
    m.w(mq.IS_CPU + owner * STRIDE, [level])
    m.w(OWED + owner * STRIDE, b"\0" * 4)
    m.u32(GOLD + owner * STRIDE, 5000)
    m.u32(bp.CLOCK, START)
    assert m.call(bp.ORDER, owner, TYPE, 5, 5, 0) == 0
    orders, shas, states, seen = [], [], [], {"bombs": 0, "loads": 0}
    before = None
    for now in range(START + 1, START + 1 + ticks):
        m.u32(bp.CLOCK, now)
        m.call(bp.PUMP)
        m.call(iv.FIRES)
        if now == START + 1:
            m.w(OWED + owner * STRIDE, b"\0" * 4)
            m.u32(GOLD + owner * STRIDE, 5000)
        m.frame(owner)
        r = m.record(owner)
        flying = [struct.unpack_from("<3h", raw, 0x1A) for _, raw in m.records()
                  if raw[0xC] == 6 and struct.unpack_from("<h", raw, 0x14)[0] == 0x17 and struct.unpack_from("<i", raw)[0] <= now]
        if before and r:
            seen["bombs"] += before[8] & 1 and not r[8] & 1
            seen["loads"] += r[8] & 1 and not before[8] & 1
        before = r
        states.append([r, [list(b) for b in flying], m.gold(owner)])
        if len(states) == 32:
            shas.append(iv.digest([states, m.durabilities()]))
            states = []
        # Orders at the end of the tick, as the port's test gives them.
        n = now - START
        if computer:
            if n % 480 == 7 and not r[8] & 8:
                cell = rng.randrange(len(iv.LAYOUT))
                m.w(LIST + owner * STRIDE, struct.pack("<HBB", enemy << 14 | 0x100 | cell, 9, 0))
                m.call(ASSIGN, owner, enemy, SLOT, 0)
                orders.append([n, "goal", enemy, cell])
            if n % 16 == 0:
                m.call(ORDER_FIRE, owner, SLOT)
                orders.append([n, "fire"])
        else:
            draw = rng.random()
            if draw < (0.005 if r[8] & 1 else 0.05):
                m.call(ORDER_FIRE, owner, SLOT)
                orders.append([n, "fire"])
                if rng.random() < 0.3:
                    m.call(ORDER_FIRE, owner, SLOT)                # a second click on the same tick
                    orders.append([n, "fire"])
            elif draw < 0.02 and r[8] & 1:
                col, row, _ = iv.CASTLES[enemy]
                heading = towards(r, (col * 1024 + rng.randint(-4000, 4000), -row * 1024 + rng.randint(-4000, 4000)), rng) \
                    if rng.random() < 0.8 else rng.randrange(4096)
                go = int(rng.random() < 0.9)
                m.call(ORDER_STEER, owner, SLOT, heading | go << 13)
                orders.append([n, "steer", heading, go])
    return {"owner": owner, "level": level, "ticks": ticks, **data, "orders": orders, **seen, "last": before, "shas": shas,
            "left": m.durabilities()}


def strikes(m, rng, count):
    data, flying, steps = m.scene(rng), set(), []
    for n in range(count):
        owner = rng.randrange(4)
        new = 0
        if owner not in flying:
            col, row, _ = iv.CASTLES[rng.randrange(4)]
            x, z = (max(-30000, min(30000, v + rng.randint(-6000, 6000))) for v in (col * 1024, -row * 1024))
            new = [x, z, rng.randrange(4096)]
            m.put(owner, *new)
            flying.add(owner)
        for o in range(4):
            if o in flying:
                m.frame(o)
        x, y, z = m.record(owner)[:3]
        t = rng.choice([0, 9, 9, 9, 10, 11, 15, 18, 23])
        middle = [x + rng.randint(-250, 250), y + rng.randint(-500, 500), z + rng.randint(-250, 250)]
        way = [rng.randint(-600, 600) for _ in range(3)]
        ball = [max(-32000, min(32000, v)) for v in [a - b for a, b in zip(middle, way)] + [a + b for a, b in zip(middle, way)]]
        # Now and then the ball is the zeppelin's own bomb.
        own = int(rng.random() < 0.2)
        m.w(rc.ACTOR, [owner])
        m.u32(iv.STATUE, owner)
        m.u32(bp.CLOCK, 5000 + n)
        m.u32(iv.SHOT, 1000 + n)
        m.u32(iv.UNDER, owner << 16 | SLOT if own else 0xFFFFFFFF)
        m.w(iv.RECORD, b"\0" * 0x30)
        m.w(iv.RECORD, struct.pack("<h", t))
        m.w(iv.RECORD + 6, struct.pack("<3h", *ball[3:]))
        m.w(iv.RECORD + 0x18, struct.pack("<3h", *ball[:3]))
        m.call(iv.WALK, iv.RECORD, 0)
        hit = struct.unpack("<3hI", m.uc.mem_read(iv.RECORD + 0x1E, 10))
        for o in list(flying):
            if m.record(o) is None:
                flying.discard(o)
        # The game queues a launch for a loaded zeppelin that falls, and its removal takes the launch back at once.
        assert not any(raw[0xC] == 10 for _, raw in m.records())
        m.w(rc.QHEAD, struct.pack("<hh", -1, 0))
        for i in range(bp.SLOTS):
            m.w(rc.QUEUE + 64 * i + 0x10, struct.pack("<h", i + 1))
        point = (0, 0, 0) if hit[3] in (0, 0x40000000) else hit[:3]
        steps.append([owner, new, x, y, z, t, own, *ball, *point, hit[3],
                      *[(m.record(o) or [-1])[-1] if o in flying else -1 for o in range(4)], iv.digest(m.durabilities())])
    return {**data, "steps": steps}


def aims(m, rng, count):
    data, out = m.scene(rng), []
    for _ in range(count):
        owner, typ = rng.randrange(4), rng.choice([0x2B, 0x2C])
        enemy = (owner + rng.randint(1, 3)) % 4
        near = iv.CASTLES[rng.choice([owner, enemy])]
        spread = rng.choice([3000, 9000])
        x, z = (max(-31000, min(31000, v + rng.randint(-spread, spread))) for v in (near[0] * 1024, -near[1] * 1024))
        heading, moving = rng.randrange(4096), int(rng.random() < 0.7)
        m.put(enemy, x, z, heading, 0x2000 * moving)
        m.frame(enemy)
        level, fog, seed = rng.randint(1, 10), int(rng.random() < 0.3), rng.getrandbits(31)
        drift, wind = rng.randint(-60, 60), [rng.randint(-220, 220), rng.randint(-220, 220)]
        w = m.unit(owner, BALLISTA)
        _, b, c = iv.WEAPONS[BALLISTA]
        m.w(w + 2, struct.pack("<H", typ << 10 | c << 5 | b))
        m.w(w + 0x14, struct.pack("<HH", enemy << 14 | SLOT, 0xFF))
        m.w(mq.IS_CPU + owner * STRIDE, [level])
        m.w(FOG, [fog])
        m.w(CALM, [fog])
        m.u32(RAND, seed)
        m.w(DRIFT + 2 * typ, struct.pack("<h", drift))
        m.w(iv.WIND_TABLE, struct.pack("<2i", *wind))
        m.u32(bp.CLOCK, 0)
        m.call(AIM, owner, BALLISTA)
        power, want = m.b(w + 0xC), m.word(w + 0x12)
        at = m.record(enemy)
        m.call(0x403630, *at[:3], SHAPE, at[6] >> 10, enemy << 16 | SLOT)
        out.append([owner, typ, enemy, x, z, heading, moving, level, fog, seed, drift, *wind, power, want & 0x3FF, (want >> 10) + 5])
    return {**data, "aims": out}


def generate(exe):
    m, rng = Machine(exe), random.Random(SEED)
    seeded = lambda: random.Random(rng.randrange(1 << 31))
    return {"flights": [flight(m, seeded(), owner, computer, 2400 if computer else 1600) for computer in (False, True) for owner in range(4)],
            "strikes": [strikes(m, seeded(), 400) for _ in range(3)], "aims": [aims(m, seeded(), 200) for _ in range(2)]}


def main(argv):
    paths = [a for a in argv if not a.startswith("--")]
    exe = rc.Exe(paths[0] if paths else os.path.join(HERE, "..", "extracted", "exe", "Ballerburg.exe"))
    try:
        import unicorn  # noqa: F401
    except ImportError:
        print("emulation NOT run: pip install unicorn")
        return 1
    data = generate(exe)
    steps = [s for r in data["strikes"] for s in r["steps"]]
    air = [s for s in steps if s[16] >> 28 == 2 and s[16] >> 20 & 15 == 0]
    counts = (sum(f["ticks"] for f in data["flights"]), sum(f["loads"] for f in data["flights"]),
              sum(f["bombs"] for f in data["flights"]), len(steps), len(air), sum(len(a["aims"]) for a in data["aims"]))
    print("%d ticks of flight, %d bombs loaded, %d dropped; %d strikes, %d on zeppelins; %d aims of ballistas" % counts)
    if "--write" in argv:
        with open(GOLDEN, "w") as f:
            f.write(mq.dump(data))
        print("wrote", os.path.relpath(GOLDEN))
    if "--selfcheck" in argv:
        with open(GOLDEN) as f:
            assert f.read() == mq.dump(data), "tools_src/golden/zeppelin.json differs from the original code"
        assert counts == COUNTS, "other counts than in the notes"
        print("selfcheck ok: the golden file equals the emulated original")
    return 0


COUNTS = (16000, 25, 21, 1200, 308, 400)

if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
