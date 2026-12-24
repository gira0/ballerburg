#!/usr/bin/env python3
"""Golden vectors for shot impacts and wind (P8.3pa, P8.3pc, P8.5eg): the original functions run in an emulator.

Usage: python3 -I tools_src/impact_vectors.py [--write | --selfcheck] [EXE]      (needs `pip install unicorn`)

Runs the original functions of the user's own EXE on four made-up castles (one per castle type) over made-up terrain:
  hits     0x4019b0 with its calls 0x402b40 (building faces), 0x403820 (direct and splash damage), 0x4048f0 (line of
           sight) and 0x405c20 (removal), for random steps of every hit type: flag, hit point, durability of all cells
  battles  0x406c10 for all kinds of weapons, then the pump 0x4079a0 and the fire pass 0x412e50 once per tick, with
           wind: every ball, every burning fire and the durability of all cells
  wind     0x411f20 for every wind strength and change
--write stores tools_src/golden/impacts.json, which port/test/impacts.test.ts replays. --selfcheck compares.
Drawing, sound and speech calls are stubbed. No game bytes are embedded.
"""
import hashlib
import importlib.util
import json
import math
import os
import random
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location("match_queue_vectors", os.path.join(HERE, "match_queue_vectors.py"))
mq = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(mq)
rc, bp = mq.rc, mq.bp

GOLDEN = os.path.join(HERE, "golden", "impacts.json")
SEED = 519
HEIGHTS, FLAGS, RECORD = 0x2620000, 0x2630000, 0x2640000
HEIGHT_PTR, FLAG_PTR = 0x2398518, 0x2399870
WALK, FIRES, WIND = 0x4019B0, 0x412E50, 0x411F20
BOX, SERIAL, SHOT, UNDER = 0x237F47C, 0x2378C68, 0x4FE160, 0x4FE164
FINISHED, GROUP, STATUE, RUINS = 0x237F4B6, 0x536520, 0x2378C70, 0x237F490
FIRE_HEAD, FIRE_FREE, FIRE = 0x534E9E, 0x534E9D, 0x2399B20
WIND_TABLE, WIND_BASE = 0x2384C60, 0x2399868
LEVEL, LEVEL_SIZE = 0x2399800, 0x144                               # level record 0; offsets below are absolute
GROUND = 40
CASTLES = [(-14, 14, 0), (10, 14, 1), (-4, -8, 2), (4, -8, 3)]   # start column, row and castle type
LAYOUT = [(0x1D, 12, 8), (0x15, 8, 4), (0x12, 8, 8), (0x1B, 2, 2), (0x19, 2, 8), (0x13, 8, 12), (0x14, 12, 13), (0x16, 12, 16),
          (0x18, 16, 13), (0x1A, 16, 16), (0x1C, 18, 6), (0x0F, 20, 2), (0x0E, 23, 2), (0x11, 2, 16), (0x15, 16, 3),
          (0x20, 23, 8), (0x1F, 23, 14), (0x20, 27, 8), (0x20, 27, 14), (0x1F, 27, 19), (0x0C, 21, 20), (0x0D, 23, 20),
          (0x0C, 29, 2), (0x0C, 29, 5), (0x06, 7, 1), (0x07, 8, 1), (0x08, 9, 1)]
LAYOUT += [(t % 6, 31, 6 + t) for t in range(12)] + [(6 + t % 6, 0, 4 + t) for t in range(12)]
LAYOUT += [(0x10, 7, 12), (0x15, 10, 8), (0x15, 6, 4), (0x10, 22, 12), (0x10, 26, 17), (0x15, 21, 16)]
EXPLOSIVE = (0x10, 0x15)
WEAPONS = [(0x26, 23, 8), (0x23, 23, 14), (0x2D, 27, 8), (0x31, 27, 14), (0x25, 27, 19), (0x2F, 21, 20), (0x2C, 23, 20),
           (0x33, 29, 2), (0x2E, 29, 5)]


class Machine(mq.Machine):
    STUBS = {k: v for k, v in mq.Machine.STUBS.items() if k not in (0x402F30, 0x413920, 0x42CFF0)}
    STUBS.update({0x43F790: 1, 0x44D3A0: 4, 0x430A80: 4, 0x4A8F10: 0, 0x4A8E60: 0, 0x412230: 1, 0x44A490: 2, 0x4496A0: 2,
                  0x44A550: 2, 0x44A840: 2, 0x42C5A0: 3, 0x42CB80: 4})

    def __init__(self, exe):
        super().__init__(exe)
        self.uc.mem_write(0x401A88, exe.read(0x401A88, 2))         # the whole collision walk
        for addr in (0x4A8F10, 0x4A8E60):
            self.uc.mem_write(addr, b"\x31\xc0\xc3")               # no particles
        self.exe = exe

    def terrain(self, seed):
        heights, flags = terrain(seed)
        self.w(HEIGHTS, struct.pack("<16384h", *heights))
        self.w(FLAGS, flags)
        self.u32(HEIGHT_PTR, HEIGHTS)
        self.u32(FLAG_PTR, FLAGS)
        return seed

    def castles(self, rng, weak=()):
        """The layout for every castle, the types in `weak` close to falling; returns its turns and durabilities."""
        self.reset()
        self.w(WIND_TABLE, b"\0" * 0x800)
        self.w(WIND_BASE, b"\0" * 8)
        self.w(mq.GRAVITY, struct.pack("<h", 34))
        self.w(0x53BE48, b"\0")
        self.u32(SERIAL, 1)
        self.u32(STATUE, 0)
        self.w(FIRE_HEAD, b"\xff")
        self.w(FIRE_FREE, b"\0")
        self.w(0x2378CA8, b"\0")
        for i in range(50):
            self.w(FIRE + 10 * i, bytes([i + 1 if i < 49 else 255, 255]) + b"\0" * 8)
        for i in range(bp.SLOTS):
            self.w(rc.QUEUE + 64 * i, b"\0" * 64)
            self.w(rc.QUEUE + 64 * i + 0x10, struct.pack("<h", i + 1))
        out = []
        for owner, (col, row, rot) in enumerate(CASTLES):
            o = owner * rc.STRIDE
            self.w(mq.CASTLE + o, struct.pack("<bbh4h", col, row, GROUND, *box(col, row, rot)))
            self.w(mq.ROT + o, [rot])
            cells, groups = [], [0] * 18
            for i, (typ, b, c) in enumerate(LAYOUT):
                size, full = self.exe.read(rc.SIZE + typ, 1)[0], self.exe.read(bp.FULL + typ, 1)[0]
                turn, dur = rng.randint(0, 3), rng.randint(full // 4 + 1, full)
                dur = min(dur, 3) if typ in weak else dur
                last = i == len(LAYOUT) - 1
                self.w(rc.CELL + o + 12 * i - 2, struct.pack("<BBHHBBI", 255 if last else i + 1, i - 1 if i else 255,
                                                             typ << 10 | c << 5 | b, turn << 12, dur, 0, 0))
                self.grid(rc.GRID_CELL, owner, b, c, size, i)
                x, z = rc.centre(col, row, rot, b, c, size)
                self.call(0x402F30, x, GROUND, z, typ, rot + turn, (owner | 0x10) << 16 | i)
                groups[self.exe.read(GROUP + typ, 1)[0]] += 1
                cells.append([turn, dur])
            self.w(0x237F48C + o, bytes([len(LAYOUT) - 1]))
            self.w(RUINS + o, b"\xff\0\0")                        # no ruins: list, free list, count
            self.w(FINISHED + o, bytes(v for g in groups for v in (g, 0)))
            self.w(rc.LIVE_B + o, [sum(t <= 0x1D and t not in (0x10, 0x11) for t, _, _ in LAYOUT)])
            self.w(rc.LIVE_W + o, [len(WEAPONS) + 1])
            for i, (typ, b, c) in enumerate(WEAPONS):
                self.w(rc.WEAPON + o + 36 * i - 2, struct.pack("<BBH", 255 if i == len(WEAPONS) - 1 else i + 1, i - 1 if i else 255,
                                                               typ << 10 | c << 5 | b) + b"\0" * 32)
                below = self.b(rc.GRID_CELL + o + 24 * b + c)
                self.u32(0x237FF08 + o + 36 * i, (owner | 0x10) << 16 | below)
                self.grid(rc.GRID_WEAPON, owner, b, c, self.exe.read(rc.SIZE + typ, 1)[0], i)
            self.w(0x237F493 + o, bytes([len(WEAPONS) - 1]))
            self.w(mq.IS_CPU + o, [0])
            out.append(cells)
        self.log = []
        return out

    def durabilities(self):
        """Durability of every cell, -1 for the ones that are gone, and a bit per weapon that stands."""
        out = []
        for owner in range(len(CASTLES)):
            o = owner * rc.STRIDE
            grid = self.uc.mem_read(rc.GRID_CELL + o, 768)
            guns = self.uc.mem_read(rc.GRID_WEAPON + o, 768)
            out += [self.b(rc.CELL + o + 12 * i + 4) if grid[24 * b + c] == i else -1 for i, (_, b, c) in enumerate(LAYOUT)]
            out.append(sum(1 << i for i, (_, b, c) in enumerate(WEAPONS) if guns[24 * b + c] == i))
        return out

    def fires(self):
        i, out = self.b(FIRE_HEAD), []
        while i != 255:
            _, nxt, *rest = struct.unpack("<BBHHhh", self.uc.mem_read(FIRE + 10 * i, 10))
            out.append(rest)
            i = nxt
        return out


def terrain(seed):
    """Corner heights (as the game keeps them, y down) and cell flags from the game's random numbers."""
    def draw(n):
        nonlocal seed
        seed = (seed * 0x343FD + 0x269EC3) & 0xFFFFFFFF
        return (seed >> 16 & 0x7FFF) % n

    heights = [draw(501) - 250 for _ in range(16384)]
    return heights, bytes(0 if draw(10) else 0x80 for _ in range(4096))


def box(col, row, rot):
    x, z = col * 1024, -row * 1024
    return [(x, x + 0x2000, z - 0x1800, z - 1), (x - 0x1800, x - 1, z - 0x2000, z - 1),
            (x - 0x2000, x - 1, z, z + 0x17FF), (x, x + 0x17FF, z, z + 0x1FFF)][rot]


def digest(value):
    return hashlib.sha256(json.dumps(value, separators=(",", ":")).encode()).hexdigest()[:16]


def step(exe, rng):
    """A random step of a ball at a building or near a castle; some steps cross the edge of the world."""
    castle = CASTLES[rng.randrange(4)]
    if rng.random() < 0.02:
        return [0x7B00, -400, rng.randint(-9000, 9000)], [0x7D00, -300, rng.randint(-9000, 9000)]
    if rng.random() < 0.8:
        typ, b, c = rng.choice(LAYOUT)
        x, z = rc.centre(*castle, b, c, exe.read(rc.SIZE + typ, 1)[0])
        end = [x + rng.randint(-250, 250), rng.randint(-1300, 200), z + rng.randint(-250, 250)]
    else:
        x0, x1, z0, z1 = box(*castle)
        end = [rng.randint(x0 - 700, x1 + 700), rng.randint(-500, 300), rng.randint(z0 - 700, z1 + 700)]
    reach = rng.choice([60, 300, 900, 2500])
    return [end[0] + rng.randint(-reach, reach), end[1] - rng.randint(0, reach), end[2] + rng.randint(-reach, reach)], end


def hits(m, rng, count):
    land = m.terrain(rng.randrange(1 << 31))
    start, out = m.castles(rng), []
    for n in range(count):
        t = rng.choice([0, 1, 2, 3, 4, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 20, 21, 22, 23, 24])
        prev, cur = step(m.exe, rng)
        attacker, clock = rng.randrange(4), 5000 + n
        research = rng.choice([0, 0, 0x20])
        under = (rng.randrange(4), rng.randrange(len(LAYOUT))) if rng.random() < 0.2 else None
        for owner in range(4):
            m.w(bp.RESEARCH + owner * rc.STRIDE, [research])
        m.w(rc.ACTOR, [attacker])
        m.u32(STATUE, attacker)
        m.u32(bp.CLOCK, clock)
        m.u32(SHOT, 1000 + n)
        m.u32(UNDER, (under[0] | 0x10) << 16 | under[1] if under else 0xFFFFFFFF)
        m.w(RECORD, b"\0" * 0x30)
        m.w(RECORD, struct.pack("<h", t))
        m.w(RECORD + 6, struct.pack("<3h", *cur))
        m.w(RECORD + 0x18, struct.pack("<3h", *prev))
        result = m.call(WALK, RECORD, 0)
        hit = struct.unpack("<3hI", m.uc.mem_read(RECORD + 0x1E, 10))
        assert result == hit[3], "the walk returns another flag than it stores"
        m.w(rc.QHEAD, struct.pack("<hh", -1, 0))                   # explosions are part of the battles
        for i in range(bp.SLOTS if m.log else 0):
            m.w(rc.QUEUE + 64 * i + 0x10, struct.pack("<h", i + 1))
        m.log = []
        point = (0, 0, 0) if hit[3] in (0, 0x40000000) else hit[:3]
        out.append([t, *prev, *cur, attacker, research, *(under or (-1, -1)), *point, hit[3], digest(m.durabilities())])
    return {"terrain": land, "cells": start, "steps": out, "left": m.durabilities()}


def aim(owner, rng):
    """Heading step from a castle at another one, give or take 15 degrees."""
    x0, x1, z0, z1 = box(*CASTLES[owner])
    u0, u1, v0, v1 = box(*CASTLES[(owner + rng.randint(1, 3)) % 4])
    angle = round(math.atan2(u0 + u1 - x0 - x1, v0 + v1 - z0 - z1) / math.tau * 4096)
    return ((CASTLES[owner][2] * 1024 - angle & 0xFFF) * 16 // 91 + rng.randint(-30, 30)) % 720


def battle(m, rng, strength, ticks):
    land = m.terrain(rng.randrange(1 << 31))
    start = m.castles(rng, EXPLOSIVE)
    seed, change = rng.randrange(1 << 31), rng.randrange(1, 6)
    table = wind(m, seed, strength, change)
    m.w(WIND_TABLE, struct.pack("<512i", *table))
    clock = 1000 + rng.randint(0, 20000)
    base = [rng.randint(-40, 40), rng.randint(-40, 40)]
    m.w(WIND_BASE, struct.pack("<2i", *base))
    shots, lines, burning, blown = [], [], 0, 0
    for n in range(ticks):
        now = clock + n
        m.u32(bp.CLOCK, now)
        # The orders of a tick are given before it; the launch starts on the next one.
        if n < ticks - 700 and n % 8 == 0:
            owner, slot = rng.randrange(4), rng.randrange(len(WEAPONS))
            typ, b, c = WEAPONS[slot]
            o = owner * rc.STRIDE
            if m.b(rc.GRID_WEAPON + o + 24 * b + c) == slot:
                low, high = m.exe.read(0x535268 + 2 * typ, 2)
                order = [n, owner, slot, aim(owner, rng), rng.randint(low, high), rng.randint(20, 110)]
                m.w(mq.HEAD + o + 36 * slot, struct.pack("<H", order[4] - 5 << 10 | order[3]))
                m.w(mq.POWER + o + 36 * slot, [order[5]])
                m.w(mq.WORD + o + 36 * slot, struct.pack("<H", 0xC000))
                m.u32(bp.CLOCK, now - 1)
                m.call(0x406C10, owner, slot)
                m.u32(bp.CLOCK, now)
                shots.append(order)
        m.call(bp.PUMP)
        m.call(FIRES)
        queued = [r for _, r in m.records() if r[0xC] == 7 and struct.unpack_from("<i", r)[0] == now + 1]
        blown += sum(r[0x14] in (0x14, 0x16) for r in queued)
        balls = [list(struct.unpack_from("<3h", r, 0x1A)) for _, r in m.records() if r[0xC] == 6 and struct.unpack_from("<i", r)[0] <= now]
        fires = m.fires()
        burning = max(burning, len(fires))
        lines.append(digest([balls, fires, m.durabilities()]))
        m.log = []
    return {"terrain": land, "cells": start, "wind": [seed, strength, change], "base": base, "clock": clock, "shots": shots, "ticks": lines,
            "fires": burning, "explosions": blown, "left": m.durabilities()}


def wind(m, seed, strength, change):
    """The table the game makes; its caller seeds the random numbers with the level's seed (0x40de99)."""
    m.w(0x2378C77, b"\0")
    m.w(0x239996E, struct.pack("<hBB", 0, strength, change))
    m.w(0x2399975, b"\0")
    m.u32(0x53C3B8, seed)
    m.call(WIND, 0)
    return list(struct.unpack("<512i", m.uc.mem_read(WIND_TABLE, 0x800)))


def generate(exe):
    m, rng = Machine(exe), random.Random(SEED)
    out = {"castles": CASTLES, "layout": LAYOUT, "weapons": WEAPONS, "wind": [], "hits": [], "battles": []}
    for strength in range(9):
        for change in range(6):
            seed = rng.randrange(1 << 31)
            table = wind(m, seed, strength, change)
            out["wind"].append([seed, strength, change, *table[:2], *table[-2:], digest(table)])
    for section, args in [("hits", (500,))] * 8 + [("battles", (s, 1500)) for s in (0, 4, 8)]:
        seed = rng.randrange(1 << 31)
        case = random.Random(seed)
        out[section].append({"hits": hits, "battles": battle}[section](m, case, *args))
    return out


def main(argv):
    paths = [a for a in argv if not a.startswith("--")]
    exe = rc.Exe(paths[0] if paths else os.path.join(HERE, "..", "extracted", "exe", "Ballerburg.exe"))
    try:
        import unicorn  # noqa: F401
    except ImportError:
        print("emulation NOT run: pip install unicorn")
        return 1
    data = generate(exe)
    steps = [s for h in data["hits"] for s in h["steps"]]
    counts = {name: sum(s[-2] >> 28 == top for s in steps) for name, top in
              (("nothing", 0), ("ground", 1), ("building", 2), ("edge of the world", 4), ("water", 8))}
    print("%d steps: %s" % (len(steps), ", ".join("%s %d" % c for c in counts.items())))
    for b in data["battles"]:
        print("battle: %d shots, %d ticks, most fires at once %d, %d explosions, %d cells gone" % (
            len(b["shots"]), len(b["ticks"]), b["fires"], b["explosions"], b["left"].count(-1)))
    print("%d wind tables" % len(data["wind"]))
    if "--write" in argv:
        with open(GOLDEN, "w") as f:
            f.write(mq.dump(data))
        print("wrote", os.path.relpath(GOLDEN))
    if "--selfcheck" in argv:
        with open(GOLDEN) as f:
            assert f.read() == mq.dump(data), "tools_src/golden/impacts.json differs from the original code"
        assert (len(steps), len(data["wind"]), len(data["battles"])) == (4000, 54, 3)
        print("selfcheck ok: the golden file equals the emulated original")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
