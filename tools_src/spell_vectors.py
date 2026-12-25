#!/usr/bin/env python3
"""Golden vectors for the 13 spells (P8.3v): the original code from the order to the end of each spell, tick by tick.

Usage: python3 -I tools_src/spell_vectors.py [--write | --selfcheck | --state MATCH TICK] [EXE]
       (needs `pip install unicorn`)

Runs whole ticks of the user's own EXE in an emulator as whole_tick_vectors.py does (order queue 0x4079a0, frame pass
0x414010), on two to four made-up castles with teams and queens, and casts spells with the original order 0x4071c0. The
queue runs the start 0x40aed0, the tick 0x40bb10 and the end 0x40c480, the frame pass the magician 0x4182f0. Between the
casts the castles build, shoot, repair and tear down, also their Magierturm. "rested" ends a rest early, so that spells
overlap; "learn" starts a research of a named spell as the menu does.

For every tick the golden file holds gold, reserved gold and people of every castle and the random numbers, and a digest
of the rest: cells in list order, weapons, counters, balls, fires, the magicians, shields, income, and the weather.
"craters" shoots at lava craters with the collision walk 0x4019b0 as impact_vectors.py does. "pots" runs the start handler for a computer castle and stores what each budget pot pays.
--write stores tools_src/golden/spells.json, which port/test/spellVectors.test.ts replays; --selfcheck compares.
Stubbed on top of whole_tick_vectors.py: the drawing of clouds, sparks and the caster's beam. No game bytes are embedded.
"""
import importlib.util
import json
import multiprocessing
import os
import random
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location("whole_tick_vectors", os.path.join(HERE, "whole_tick_vectors.py"))
wt = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(wt)
iv, mq, rc, bp = wt.iv, wt.mq, wt.rc, wt.bp

GOLDEN = os.path.join(HERE, "golden", "spells.json")
ALL_CASTLES = [(-14, 14, 0), (10, 14, 1), (-4, -8, 2), (4, -8, 3)]
TOWER, HOUSE, CRATER = 0x1B, 0x12, 0x10
# More houses, so that a plague has people to take.
LAYOUT = iv.LAYOUT + [(HOUSE, 2, 11), (HOUSE, 2, 13), (HOUSE, 4, 11), (HOUSE, 4, 13)]
iv.LAYOUT = LAYOUT
CAST, START_SPELL, FINISHED = 0x4071C0, 0x40AED0, 0x4210E0
REST, RESEARCH, SPELL, KNOWN = 0x237F4A2, 0x237F4A0, 0x237F4B2, 0x237F430
ACTIVE, SHIELD, SPENT, LOSSES = 0x237F443, 0x237F4B5, 0x2380A00, 0x23809EE
SAND, ICE, FOG, STORMS = 0x2378C84, 0x2378C88, 0x2378C82, 0x2378C83
QUEENS, QUEEN, IN_PLAY = 0x239988A, 0x237F488, 0x239992C
BASE_INCOME, SKY, NORMAL_SKY, RAIN, FOGS = 0x239AC90, 0x2399970, 0x239ACD0, 0x2399973, 0x2399974
POTS = (0x237F4E0, 0x237F4DC, 0x237F4E4, 0x237F4E8)
SPELLS = (0x6E, 0x6F, 0x70, 0x71, 0x72, 0x73, 0x74, 0x76, 0x77, 0x7A, 0x7B, 0x7C, 0x7D)
DIRECTED = (0x72, 0x73, 0x76, 0x77)
BASIC = 0x37F
TICKS, QUIET, FIRST = 2400, 100, 20
SHOTS_SEED = 616
MATCHES = [
    {"seed": 1, "teams": [0, 1], "queens": [0, 1], "people": 45},
    {"seed": 2, "teams": [0, 1], "queens": [2, 3], "people": 90},
    {"seed": 3, "teams": [0, 1, 2], "queens": [1, 2, 0], "people": 30},
    {"seed": 4, "teams": [0, 1, 1], "queens": [3, 0, 1], "people": 50},
    {"seed": 5, "teams": [0, 1, 0, 1], "queens": [2, 3, 1, 0], "people": 50},
    {"seed": 6, "teams": [0, 1, 2, 3], "queens": [3, 2, 1, 0], "people": 7},
    {"seed": 7, "teams": [0, 1, 2, 3], "queens": [3, 3, 0, 1], "people": 50, "wind": [815, 4, 4]},
    {"seed": 8, "teams": [0, 1, 0, 1], "queens": [0, 0, 1, 2], "people": 50, "wind": [4711, 5, 3]},
]


class RoundOver(Exception):
    pass


class Machine(wt.Machine):
    STUBS = {**wt.Machine.STUBS, 0x44E360: 3, 0x449540: 3, 0x4A4F80: 3, 0x4494F0: 1}

    def half(self, va):
        return struct.unpack("<h", self.uc.mem_read(va, 2))[0]

    def match(self, rng, setup):
        n = self.n = len(setup["teams"])
        iv.CASTLES = wt.CASTLES = ALL_CASTLES[:n]
        cells = super().match(rng, {"gold": [60000] * 2, "tax": [30] * 2, "income": [60] * 2, "people": [10] * 2, "auto": False, **{
            k: v for k, v in setup.items() if k in ("seed", "wind")}})
        self.w(wt.PLAYERS, struct.pack("<i", n))
        self.w(FOG, b"\0" * 10)
        self.w(SKY, b"\2")
        self.w(NORMAL_SKY, b"\2")
        for p in range(4):
            o, there = p * rc.STRIDE, p < n
            self.w(IN_PLAY + p, [0 if there else 0xFF])
            if not there:
                self.w(wt.TEAM + o, [p, 0xFF])
                continue
            self.w(wt.TEAM + o, [setup["teams"][p], 0])
            self.w(QUEENS + p, [setup["queens"][p]])
            self.w(QUEEN + o, [setup["queens"][p]])
            self.w(wt.CELL_FREE + o, [len(iv.LAYOUT)])
            self.w(0x237F494 + o, [len(iv.WEAPONS)])
            self.u32(wt.GOLD + o, 60000)
            self.w(wt.TAX + o, [30])
            self.w(wt.INCOME + p, [40 + 21 * p])
            self.w(BASE_INCOME + p, [40 + 21 * p])
            self.w(wt.PEOPLE + o, struct.pack("<h", setup["people"]))
            self.w(wt.ROOM + o, struct.pack("<h", 50))
            self.u32(KNOWN + o, BASIC | 1 << 12 + setup["queens"][p])
        return cells

    def tick(self, now):
        self.u32(bp.CLOCK, now)
        self.call(bp.PUMP)
        self.call(wt.FRAME)
        if self.calls(0x4174B0) or any(self.b(wt.LOST + p * rc.STRIDE) for p in range(self.n)):
            raise RoundOver
        self.log = []

    def magic(self, p):
        o = p * rc.STRIDE
        return [self.half(REST + o), self.half(RESEARCH + o), self.b(SPELL + o), self.long(KNOWN + o), self.b(ACTIVE + o),
                self.b(SHIELD + o), self.b(SAND + p), self.b(ICE + p), self.b(wt.INCOME + p), self.long(SPENT + o)]

    def weather(self):
        return [self.b(RAIN), self.b(FOGS), self.b(FOG), self.b(STORMS), self.b(SKY), self.long(iv.WIND_BASE), self.long(iv.WIND_BASE + 4)]

    def state(self, now):
        balls = [list(struct.unpack_from("<3h", r, 0x1A)) for _, r in self.records() if r[0xC] == 6 and struct.unpack_from("<i", r)[0] <= now]
        return [*map(self.castle, range(self.n)), balls, self.fires(), *map(self.magic, range(self.n)), self.weather()]

    def money(self):
        out = []
        for p in range(self.n):
            o = p * rc.STRIDE
            out += [self.long(wt.GOLD + o), self.long(wt.RESERVED + o), self.half(wt.PEOPLE + o)]
        return out + [self.long(wt.RAND) & 0xFFFFFFFF]


def spell_order(m, rng, setup, counts):
    """An order of magic that the state allows, or None. The spells cast least go first."""
    p = rng.randrange(m.n)
    o = p * rc.STRIDE
    tower = [c for c in m.castle(p)[0] if c[2] == TOWER and c[3] == 0]
    kind = rng.choices(["cast", "rested", "learn", "tower"], [60, 40, 6, 2])[0]
    rest, research, known = m.half(REST + o), m.half(RESEARCH + o), m.long(KNOWN + o)
    if kind == "rested" and rest != 0xFF:
        m.w(REST + o, struct.pack("<h", 0xFF))
        return ["rested", p]
    if kind == "tower" and tower and counts.get("tower", 0) < m.n - 1:
        counts["tower"] = counts.get("tower", 0) + 1
        assert m.call(wt.TEAR_DOWN, p, TOWER, tower[0][0]) == 0
        return ["demolish", p, tower[0][0]]
    if not tower or research:
        return None
    if kind == "learn":
        # As if the castle had not learnt the spell yet; the menu's draw is checked by research tests.
        spell = rng.choice([s for s in SPELLS if s != 0x70 and known >> s - 0x6E & 1])
        m.u32(KNOWN + o, known & ~(1 << spell - 0x6E))
        m.w(SPELL + o, [spell])
        m.w(RESEARCH + o, struct.pack("<h", 30))
        return ["learn", p, spell]
    able = [s for s in SPELLS if known >> s - 0x6E & 1]
    budget = m.long(wt.GOLD + o) + m.long(wt.RESERVED + o)
    if kind != "cast" or rest != 0xFF or budget < 700:
        return None
    least = min(counts.get(s, 0) for s in able)
    spell = rng.choice([s for s in able if counts.get(s, 0) == least])
    enemies = [q for q in range(m.n) if setup["teams"][q] != setup["teams"][p]]
    target = rng.choice(enemies) if spell in DIRECTED else p
    counts[spell] = counts.get(spell, 0) + 1
    m.call(CAST, p, target, spell, 1)
    return ["cast", p, spell, target]


def play(m, setup, stop=None):
    rng = random.Random(setup["seed"])
    cells = m.match(rng, setup)
    orders, money, shown, counts = [], [], [], {}
    for now in range(TICKS):
        if FIRST <= now < TICKS - QUIET and rng.random() < 0.35:
            m.u32(bp.CLOCK, now)
            given = spell_order(m, rng, setup, counts) if rng.random() < 0.3 else wt.order(m, rng, rng.randrange(m.n), now)
            m.log = []
            if given:
                orders.append([now, *given])
        try:
            m.tick(now)
        except RoundOver:
            orders = [o for o in orders if o[0] < now]
            break
        state = m.state(now)
        if now == stop:
            return m.money(), state, orders
        money.append(m.money())
        shown.append(iv.digest(state)[:8])
    changes = [[[n, row[k]] for n, row in enumerate(money) if n == 0 or money[n - 1][k] != row[k]] for k in range(len(money[0]))]
    return {"setup": setup, "terrain": m.land, "cells": cells, "orders": orders, "money": changes, "states": shown,
            "left": m.durabilities()[:m.n * (len(iv.LAYOUT) + 1)]}


def pots(m):
    """Gold, spent gold and the four pots after the start of every spell of a computer castle that had 5000 in each."""
    m.match(random.Random(1), MATCHES[1])
    out = []
    for spell in SPELLS:
        m.w(mq.IS_CPU, [1])
        for va in (wt.GOLD, wt.RESERVED, *POTS):
            m.u32(va, 5000)
        m.u32(SPENT, 0)
        m.w(rc.QUEUE + 0x14, struct.pack("<4h", 0, 1, spell, 1) + b"\0" * 0x24)
        m.call(START_SPELL, 0)
        out.append([spell, *(m.long(va) for va in (wt.GOLD, wt.RESERVED, SPENT, *POTS))])
    return out


def craters(path):
    """Steps of balls that end near a crater: hit point, flag and damage."""
    iv.CASTLES = ALL_CASTLES
    everything, plain = iv.LAYOUT, iv.step

    def step(exe, rng):
        iv.LAYOUT = [piece for piece in everything if piece[0] == CRATER]
        try:
            prev, cur = plain(exe, rng)
        finally:
            iv.LAYOUT = everything
        # Down through the ground of the castle, where the crater lies.
        return [prev[0], iv.GROUND - rng.randint(50, 400), prev[2]], [cur[0], iv.GROUND + rng.randint(-60, 60), cur[2]]

    iv.step = step
    return iv.hits(iv.Machine(rc.Exe(path)), random.Random(SHOTS_SEED), 400)


def on_crater(shots):
    return sum(s[-2] >> 28 == 2 and LAYOUT[s[-2] & 0xFFFF][0] == CRATER for s in shots["steps"])


def job(path, which):
    if which == "craters":
        return craters(path)
    m = Machine(rc.Exe(path))
    return pots(m) if which is None else play(m, MATCHES[which])


def generate(path):
    with multiprocessing.get_context("fork").Pool(4) as pool:
        # The longest first: those with the most castles are last in the list.
        shots, paid, *matches = pool.starmap(job, [(path, i) for i in ["craters", None, *reversed(range(len(MATCHES)))]], chunksize=1)
    return {"castles": ALL_CASTLES, "layout": iv.LAYOUT, "weapons": iv.WEAPONS, "pots": paid, "craters": [shots], "matches": matches[::-1]}


def main(argv):
    which = None
    if "--state" in argv:
        at = argv.index("--state")
        which, tick = map(int, argv[at + 1:at + 3])
        argv = argv[:at] + argv[at + 3:]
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
    casts = {s: 0 for s in SPELLS}
    for match in data["matches"]:
        kinds = [o[1] for o in match["orders"]]
        for o in match["orders"]:
            if o[1] == "cast":
                casts[o[3]] += 1
        print("%d castles, %d ticks, %d orders (%s), %d cells gone" % (
            len(match["setup"]["teams"]), len(match["states"]), len(kinds),
            ", ".join("%s %d" % (k, kinds.count(k)) for k in sorted(set(kinds))), match["left"].count(-1)))
    print("%d of %d steps hit a crater" % (on_crater(data["craters"][0]), len(data["craters"][0]["steps"])))
    print("casts:", ", ".join("%#x %d" % c for c in casts.items()))
    if "--write" in argv:
        with open(GOLDEN, "w") as f:
            f.write(mq.dump(data))
        print("wrote", os.path.relpath(GOLDEN))
    if "--selfcheck" in argv:
        with open(GOLDEN) as f:
            assert f.read() == mq.dump(data), "tools_src/golden/spells.json differs from the original code"
        assert [min(casts.values()), sum(casts.values()), len(data["matches"])] == [5, 161, 8]
        assert on_crater(data["craters"][0]) == 4
        print("selfcheck ok: the golden file equals the emulated original")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
