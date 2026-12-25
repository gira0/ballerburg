#!/usr/bin/env python3
"""Golden vectors for whole ticks of a match (P8.3s): the original queue pump and frame pass, run together tick by tick.

Usage: python3 -I tools_src/whole_tick_vectors.py [--write | --selfcheck | --state MATCH TICK] [EXE]
       (needs `pip install unicorn`)

The main loop runs 0x4079a0 (order queue, call at 0x40e24d) and 0x414010 (frame pass, call at 0x40e252) and then counts
the tick (0x40e2c5). This tool runs both calls of the user's own EXE in an emulator, on two castles of people on made-up
terrain, and gives orders between the ticks as the menus do: build and buy (check 0x45ea92, order 0x406730), repair
(0x486db0), tear down (0x4070c0), aim, fire (0x4241f0), research (0x4072d0) and tax. The orders come from a seeded generator that looks at the emulated state.

For every tick the golden file holds gold, reserved gold, people and the state of the random numbers, and a digest of
the rest: every cell (index, tile, type, state, build ticks, durability), every weapon (word, heading, elevation, power),
the counters, the balls and the fires. port/test/wholeTick.test.ts gives the port the same orders and compares.
--write stores tools_src/golden/whole_tick.json, --selfcheck runs again and compares, --state prints one state.
Stubbed: drawing, sound, speech, hints, menus, and the random numbers that only place flames and smoke. The round check runs, but no round ends. No game bytes are embedded.
"""
import importlib.util
import json
import multiprocessing
import os
import random
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location("impact_vectors", os.path.join(HERE, "impact_vectors.py"))
iv = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(iv)
mq, rc, bp = iv.mq, iv.rc, iv.bp

GOLDEN = os.path.join(HERE, "golden", "whole_tick.json")
CASTLES = iv.CASTLES[:2]
iv.CASTLES = CASTLES
# Type 0x0e has a price but no model, and no castle of the game holds it: a second gate stands in its place.
iv.LAYOUT = [(0x0F if t == 0x0E else t, b, c) for t, b, c in iv.LAYOUT]
NEW_POWER = 99                                                     # range table entry of every weapon: the game computes it at the start
TICKS, QUIET = 2400, 60                                            # no orders in the last ticks
FRAME, REPAIR, TEAR_DOWN, RESEARCH_ORDER, FIRE = 0x414010, 0x486DB0, 0x4070C0, 0x4072D0, 0x4241F0
GOLD, RESERVED, PEOPLE, ROOM, TAX = 0x237F420, 0x237F428, 0x237F4A8, 0x237F4AC, 0x237F4B0
PRIORITY, THRESHOLD, KEEP = 0x237F434, 0x237F440, 0x237F441        # settings of the automatic repair
CELL_FREE, RUNNING, MAGE_REST, TEAM, LOST = 0x237F48D, 0x237F4B1, 0x237F4A2, 0x2380A1C, 0x2380A1D
AUTO_REPAIR_ORDER = 0x4275AC                                       # call of 0x406af0 in the automatic repair
CHAPTER, STEP, MODE, PLAYERS, RAND = 0x2378C75, 0x2378C76, 0x2378CA2, 0x534E80, 0x53C3B8
RECORD = 0x2399880                                                 # level record 0
INCOME, ARMS, FARM_PEOPLE, REPAIR_MINUTES, BUILDINGS = 0x2399930, 0x239994C, 0x2399979, 0x239997E, 0x23999B4
CHOSEN_CELL, CHOSEN_WEAPON = 0x23A3836, 0x23A3838                  # selection of the build menu
COST, FIGURES = 0x534F88, 0x2397920
GENIE, WALLS, RESERVED_TILE, FIRST_RUIN = 0x1A, 0x5B, 0xFE, 0xD0
BUILDS = [0, 0x0C, 0x0F, 0x12, 0x12, 0x13, 0x14, 0x15, 0x16, 0x18, 0x19]
SMALL, LARGE = [0x2B, 0x2C, 0x2E, 0x2F], [0x22, 0x23, 0x25, 0x26, 0x2D, 0x31]
STUDIES = [0x5B, 0x5C, 0x5D, 0x62, 0x64, 0x66, 0x6A]                 # those that build on no other research
MATCHES = [                                                        # wind: seed, strength and change; calm without it
    {"seed": 21, "gold": [1900, 9000], "tax": [30, 60], "income": [90, 60], "people": [8, 3], "auto": True},
    {"seed": 22, "gold": [60000, 700], "tax": [0, 45], "income": [15, 60], "people": [10, 10], "auto": False},
    {"seed": 23, "gold": [30000, 20000], "tax": [30, 30], "income": [40, 40], "people": [5, 9], "auto": True,
     "wind": [4711, 5, 3]},
]


class Machine(iv.Machine):
    STUBS = {k: v for k, v in iv.Machine.STUBS.items() if k != 0x42CB80}
    # Object heights, hints, exposure flags, the redraw at the end of the frame pass and the smoke of a fire.
    STUBS.update({0x44C650: 2, 0x42A6A0: 0, 0x4275E0: 0, 0x421380: 0, 0x449390: 1})
    # Random places of the flames in 0x4491d0, which also starts the fire. The match itself uses none of them.
    FLAME_DRAWS = (0x4491E7, 0x4491FC, 0x4492D0)

    def __init__(self, exe):
        import unicorn
        super().__init__(exe)
        for addr in self.FLAME_DRAWS:
            assert exe.read(addr, 1) == b"\xe8"
            self.uc.mem_write(addr, b"\x31\xc0\x90\x90\x90")
        self.by_himself = 0
        self.uc.hook_add(unicorn.UC_HOOK_CODE, self._mason, None, begin=AUTO_REPAIR_ORDER, end=AUTO_REPAIR_ORDER)
        self.cost = lambda t: struct.unpack("<h", exe.read(COST + 2 * t, 2))[0]
        self.size = lambda t: exe.read(rc.SIZE + t, 1)[0]

    def _mason(self, *_):
        self.by_himself += 1

    def long(self, va):
        return struct.unpack("<i", self.uc.mem_read(va, 4))[0]

    def match(self, rng, setup):
        self.land = self.terrain(rng.randrange(1 << 31))
        cells = self.castles(rng)
        if "wind" in setup:
            self.w(iv.WIND_TABLE, struct.pack("<512i", *iv.wind(self, *setup["wind"])))
        self.w(RECORD, b"\0" * 0x144)
        self.w(mq.GRAVITY, struct.pack("<h", 34))
        self.w(bp.LIMIT, b"\xc8")
        self.w(FARM_PEOPLE, b"\5")
        self.w(REPAIR_MINUTES, b"\xc8")
        self.w(CHAPTER, b"\x08\0")
        self.w(MODE, b"\2")
        self.w(PLAYERS, struct.pack("<i", 2))
        self.w(0x2378C74, b"\0")                                   # day
        self.w(FIGURES, b"\0" * 12 * 255)
        self.u32(RAND, setup["seed"])
        self.w(mq.RANGE_POWER + 0x22, [NEW_POWER] * 20)
        free, guns = len(iv.LAYOUT), len(iv.WEAPONS)
        for p in range(4):
            o = p * rc.STRIDE
            for i in range(free, 200):
                self.w(rc.CELL + o + 12 * i - 2, bytes([i + 1 if i < 199 else 255, 255]) + b"\0" * 10)
            for i in range(guns, 13):
                self.w(rc.WEAPON + o + 36 * i - 2, bytes([i + 1 if i < 12 else 255, 255]) + b"\0" * 34)
            self.w(CELL_FREE + o, [free if p < 2 else 255])
            self.w(0x237F494 + o, [guns if p < 2 else 255])
            self.w(mq.CAP + o, [12])
            self.w(MAGE_REST + o, struct.pack("<h", 0xFF))
            self.w(TEAM + o, [p, 0 if p < 2 else 0xFF])
            self.u32(BUILDINGS + 4 * p, 0x3FFFFFFF)
            self.u32(ARMS + 4 * p, 0xFFFFF)
        for p in range(2):
            o = p * rc.STRIDE
            self.u32(GOLD + o, setup["gold"][p])
            self.w(TAX + o, [setup["tax"][p]])
            self.w(INCOME + p, [setup["income"][p]])
            self.w(PEOPLE + o, struct.pack("<h", setup["people"][p]))
            self.w(ROOM + o, struct.pack("<h", 10))
            if setup["auto"]:                                      # what a new match sets (0x4a0510)
                self.w(PRIORITY + o, struct.pack("<3IbB", 0x55555555, 0x44551554, 1, 0x64, 5))
        self.log = []
        return cells

    def tick(self, now):
        self.u32(bp.CLOCK, now)
        self.call(bp.PUMP)
        self.call(FRAME)
        assert not self.calls(0x4174B0) and self.b(LOST) == self.b(LOST + rc.STRIDE) == 0, "a round ended on tick %d" % now
        self.log = []

    def chain(self, head, base, size):
        """Entries of a list, first one first: (index, record from its first word on)."""
        i, out = self.b(head), []
        while i != 255:
            raw = bytes(self.uc.mem_read(base - 2 + size * i, size))
            out.append((i, raw[2:]))
            i = raw[1]
        return out

    def castle(self, p):
        o = p * rc.STRIDE
        cells = []
        for i, raw in self.chain(0x237F48C + o, rc.CELL + o, 12):
            word, flags, dur = struct.unpack_from("<HHB", raw)
            cells.append([i, tile(word), word >> 10, flags >> 14, flags & 0xFFF, dur])
        guns = []
        for i, raw in self.chain(0x237F493 + o, rc.WEAPON + o, 36):
            place, word = struct.unpack_from("<HH", raw)
            power, _, head = struct.unpack_from("<BBH", raw, 10)
            guns.append([i, tile(place), place >> 10, word >> 14, word & 0xFFF, head & 0x3FF, (head >> 10) + 5, power])
        groups = self.uc.mem_read(iv.FINISHED + o, 36)
        rest = [self.b(rc.LIVE_B + o), self.b(rc.LIVE_W + o), self.long(bp.RESEARCH + o), self.b(RUNNING + o)]
        return [cells, guns, list(groups[::2]), list(groups[1::2]), rest]

    def state(self, now):
        balls = [list(struct.unpack_from("<3h", r, 0x1A)) for _, r in self.records() if r[0xC] == 6 and struct.unpack_from("<i", r)[0] <= now]
        return [self.castle(0), self.castle(1), balls, self.fires()]

    def money(self):
        out = []
        for p in range(2):
            o = p * rc.STRIDE
            out += [self.long(GOLD + o), self.long(RESERVED + o), struct.unpack("<h", self.uc.mem_read(PEOPLE + o, 2))[0]]
        return out + [self.long(RAND) & 0xFFFFFFFF]


def tile(word):
    return (word & 31) * 24 + (word >> 5 & 31)


def spots(m, p, typ):
    """Grid corners where the build menu would let the player put the piece."""
    o, n = p * rc.STRIDE, m.size(typ)
    cells, guns = m.uc.mem_read(rc.GRID_CELL + o, 768), m.uc.mem_read(rc.GRID_WEAPON + o, 768)
    small, out = typ in SMALL, []
    for b in range(33 - n):
        for c in range(25 - n):
            tiles = [24 * (b + i) + c + j for i in range(n) for j in range(n)]
            if any(guns[t] < FIRST_RUIN or guns[t] == RESERVED_TILE for t in tiles):
                continue
            if small:
                below = cells[tiles[0]]
                if below < 200:
                    word, flags = struct.unpack("<HH", m.uc.mem_read(rc.CELL + o + 12 * below, 4))
                    if word >> 10 in (0x0C, 0x0D) and flags >> 14 == 0 and not m.b(rc.CELL + o + 12 * below + 5):
                        out.append((b, c))
            elif all(cells[t] == 255 for t in tiles):
                out.append((b, c))
    return out


def order(m, rng, p, now, other=None):
    """Gives one random order the state allows; returns it as the test reads it, or None. Shots go at castle `other`."""
    other = 1 - p if other is None else other
    o = p * rc.STRIDE
    kind = rng.choices(["fire", "build", "buy", "repair", "remove", "dismiss", "research", "tax"], [60, 14, 6, 12, 3, 1, 9, 2])[0]
    budget = m.long(GOLD + o) + m.long(RESERVED + o)
    cells, guns, *_, rest = m.castle(p)
    if kind == "fire":
        ready = [g for g in guns if g[3] == 0 and m.word(mq.HEAD + o + 36 * g[0]) == m.word(mq.WANT + o + 36 * g[0])]
        if not ready:
            return None
        g = rng.choice(ready)
        if g[7] and rng.random() < 0.6:
            before = m.long(GOLD + o)
            m.call(FIRE, p, g[0])
            return ["fire", p, g[0]] if m.b(mq.WORD + o + 36 * g[0] + 1) >> 6 == 3 or m.long(GOLD + o) != before else None
        low, high = m.exe.read(0x535268 + 2 * g[2], 2)
        # At the other castle, now and then somewhere else.
        x0, x1, z0, z1 = iv.box(*iv.CASTLES[p])
        u0, u1, v0, v1 = iv.box(*iv.CASTLES[other])
        angle = round(iv.math.atan2(u0 + u1 - x0 - x1, v0 + v1 - z0 - z1) / iv.math.tau * 4096)
        turn = ((iv.CASTLES[p][2] * 1024 - angle & 0xFFF) * 16 // 91 + rng.randint(-22, 22)) % 720
        height, power = rng.randint(low, high), rng.randint(20, 90)
        m.w(mq.WANT + o + 36 * g[0], struct.pack("<H", height - 5 << 10 | turn))
        m.w(mq.POWER + o + 36 * g[0], [power])
        return ["aim", p, g[0], turn, height, power]
    if kind in ("build", "buy"):
        typ = rng.choice(BUILDS if kind == "build" else SMALL + LARGE)
        places = spots(m, p, typ)
        if not places or budget < m.cost(typ) or (kind == "buy" and rest[1] + m.b(rc.LIVE_W + o + 1) >= m.b(mq.CAP + o)):
            return None
        b, c = rng.choice(places)
        turn = rng.randint(0, 3)
        assert m.call(bp.ORDER, p, typ, b, c, turn) == 0
        return ["build", p, typ, b, c, turn]
    if kind == "repair":
        broken = [c for c in cells if c[3] == 0 and c[5] < m.b(bp.FULL + c[2]) and c[2] != 0x10 and not m.b(rc.CELL + o + 12 * c[0] + 5)]
        if not broken:
            return None
        cell = rng.choice(broken)
        above = m.b(rc.GRID_WEAPON + o + cell[1])
        m.u32(rc.LOCAL, p)
        m.w(CHOSEN_CELL, [cell[0]])
        m.w(CHOSEN_WEAPON, [above if above < 13 else 0xFF])
        m.call(REPAIR)
        m.u32(rc.LOCAL, 0)
        # 0: not enough gold for one point, and nothing happened.
        return ["repair", p, cell[0], int(m.word(rc.CELL + o + 12 * cell[0] + 2) >> 14 == 3)]
    if kind == "remove":
        choice = [c[0] for c in cells if c[2] not in (0x1D, 0x1F, 0x20, 0x10) and not m.b(rc.CELL + o + 12 * c[0] + 5)]
        cell = rng.choice(choice)
        typ = next(c[2] for c in cells if c[0] == cell)
        assert m.call(TEAR_DOWN, p, typ, cell) == 0
        return ["demolish", p, cell]
    if kind == "dismiss" and guns:
        g = rng.choice(guns)
        return ["dismiss", p, g[0]] if m.call(TEAR_DOWN, p, g[2], g[0]) == 0 else None
    if kind == "research":
        study = rng.choice(STUDIES)
        # 0x4072d0 would queue a second research in the tick before the first one starts and is marked (0x409b71); the port refuses it.
        waiting = getattr(m, "studies", {}).get(p) == now - 1
        if waiting or rest[3] or rest[2] & 1 << study - 0x5A or budget < m.cost(study) or not m.call(0x4210E0, p, GENIE, 0):
            return None
        m.call(RESEARCH_ORDER, p, study)
        m.studies = {**getattr(m, "studies", {}), p: now}
        return ["research", p, study]
    if kind == "tax":
        tax = rng.randrange(0, 81, 5)
        m.w(TAX + o, [tax])
        return ["tax", p, tax]
    return None


def play(m, setup, stop=None):
    rng = random.Random(setup["seed"])
    cells = m.match(rng, setup)
    orders, money, shown = [], [], []
    for now in range(TICKS):
        if now < TICKS - QUIET and rng.random() < 0.3:
            m.u32(bp.CLOCK, now)
            given = order(m, rng, rng.randrange(2), now)
            m.log = []
            if given:
                orders.append([now, *given])
        m.tick(now)
        state = m.state(now)
        if now == stop:
            return m.money(), state, orders
        money.append(m.money())
        shown.append(iv.digest(state)[:8])
    # One list per number, only the ticks on which it changes.
    changes = [[[n, row[k]] for n, row in enumerate(money) if n == 0 or money[n - 1][k] != row[k]] for k in range(7)]
    return {"setup": setup, "terrain": m.land, "cells": cells, "orders": orders, "money": changes, "states": shown, "automatic": m.by_himself, "left": m.durabilities()}


def play_alone(path, setup):
    return play(Machine(rc.Exe(path)), setup)


def generate(path):
    # Every match in its own process and emulator.
    with multiprocessing.get_context("fork").Pool(len(MATCHES)) as pool:
        matches = pool.starmap(play_alone, [(path, s) for s in MATCHES])
    return {"castles": CASTLES, "layout": iv.LAYOUT, "weapons": iv.WEAPONS, "matches": matches}


def captured_repairs():
    """The automatic repairs of a real match (notes/P7.6): 3 ticks after an income tick, and never below 500 gold."""
    with open(os.path.join(HERE, "golden", "economy.json")) as f:
        rows = [r for r in json.load(f)["rows"] if r["player"] == 2]
    income = [r["s"] for r in rows if r["event"] == "income"]
    repairs = [r for r in rows if r["eip"] == "0x427595"]
    for r in repairs:
        assert abs(r["s"] - max(s for s in income if s <= r["s"]) - 3 * 0.062) < 0.03 and r["gold"] >= 500
    assert len(repairs) == 11 and sum(r["gold"] == 500 for r in repairs) == 5
    return len(repairs)


def main(argv):
    if "--state" in argv:
        at = argv.index("--state")
        which, tick = map(int, argv[at + 1:at + 3])
        argv = argv[:at] + argv[at + 3:]
    else:
        which = None
    paths = [a for a in argv if not a.startswith("--")]
    path = paths[0] if paths else os.path.join(HERE, "..", "extracted", "exe", "Ballerburg.exe")
    try:
        import unicorn  # noqa: F401
    except ImportError:
        print("emulation NOT run: pip install unicorn")
        return 1
    if which is not None:
        money, state, orders = play(Machine(rc.Exe(path)), MATCHES[which], tick)
        print(json.dumps({"money": money, "state": state, "orders": orders[-5:]}))
        return 0
    data = generate(path)
    for match in data["matches"]:
        kinds = [o[1] for o in match["orders"]]
        print("%d ticks, %d orders (%s), %d automatic repairs, %d cells gone" % (
            len(match["states"]), len(kinds), ", ".join("%s %d" % (k, kinds.count(k)) for k in sorted(set(kinds))),
            match["automatic"], match["left"].count(-1)))
    if "--write" in argv:
        with open(GOLDEN, "w") as f:
            f.write(mq.dump(data))
        print("wrote", os.path.relpath(GOLDEN))
    if "--selfcheck" in argv:
        with open(GOLDEN) as f:
            assert f.read() == mq.dump(data), "tools_src/golden/whole_tick.json differs from the original code"
        for match in data["matches"]:
            assert len(match["states"]) == TICKS and {"fire", "build", "repair", "demolish", "research"} <= {o[1] for o in match["orders"]}
        assert [match["automatic"] for match in data["matches"]] == [7, 0, 41]
        print("%d automatic repairs in the captured match agree" % captured_repairs())
        print("selfcheck ok: the golden file equals the emulated original")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
