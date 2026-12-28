#!/usr/bin/env python3
"""Golden vectors for whole ticks with computer castles (P8.3sa): the original queue pump and frame pass, tick by tick.

Usage: python3 -I tools_src/computer_tick_vectors.py [--write | --selfcheck | --state MATCH TICK] [EXE]
       (needs `pip install unicorn`)

Builds on tools_src/whole_tick_vectors.py: 0x4079a0 and 0x414010 of the user's own EXE run once per tick on made-up
castles and terrain. Here castle 0 is a person, who gets random orders, and the others are computer castles, which the frame
pass lets think for themselves: targets (0x41f9d0, 0x41fde0), planner (0x415880), tax and alarm (0x418130), repair
(0x419af0), opponent (0x41f780), income (0x418fc0), aim (0x422960) and shots (0x4241f0). Nothing of that is replaced.
The range tables come from the game's own 0x412230.

For every tick the golden file holds gold, reserved gold and people of every castle and the random numbers, and a digest of the
rest: cells, weapons, counters, balls, fires, the waiting orders, and all that a computer castle remembers (pots, tax, alarm,
opponent, targets, corrections). port/test/computerTick.test.ts gives the port the same orders of the person and compares.
--write stores tools_src/golden/computer_tick.json, --selfcheck runs again and compares, --state prints one state.
The last three matches allow magic (P8.3sb): the computers learn and cast, and the digest then holds the magicians and the
weather too. Stubbed as in whole_tick_vectors.py and spell_vectors.py. No zeppelins. No game bytes are embedded.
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
_spec = importlib.util.spec_from_file_location("spell_vectors", os.path.join(HERE, "spell_vectors.py"))
sv = importlib.util.module_from_spec(_spec)
_layout, _castles = list(iv.LAYOUT), list(wt.CASTLES)
_spec.loader.exec_module(sv)                                       # its addresses; it loads its own copy of the other tools

GOLDEN = os.path.join(HERE, "golden", "computer_tick.json")
CASTLES = [(-14, 14, 0), (10, 14, 1), (-4, -8, 2), (4, -8, 3)]       # as in impact_vectors.py
TICKS, QUIET = 2400, 60
LEVEL, KIND, QUEEN, PALACE_CELL = 0x237F498, 0x237F487, 0x237F488, 0x237F442
UNASSIGNED, POTS = 0x237F424, (0x237F4E0, 0x237F4DC, 0x237F4E4, 0x237F4E8)
OPPONENT, ENEMIES, ALARM, STAGE, CURSOR, DIRECTIONS = 0x237F4B3, 0x237F4B4, 0x237F49A, 0x237F441, 0x237F499, 0x237F484
TARGETS, TARGET_ENTRIES, COMPASS = 0x23800D4, 12, 0x480C7E
RANGES = 0x412230
ORDER_STATES = {0: 0, 1: 0, 3: 0, 4: 0, 9: 0, 10: 0x22}              # queue state -> what its type byte counts from
# What the record Lv8_3_1 allows (port/src/sim/cpuState.ts freePlayRules), by queen.
QUEEN_WEAPON, QUEEN_RESEARCH = (1 << 4, 1 << 11, 1 << 15, 1 << 16), (1 << 13, 1 << 11, 1 << 14, 1 << 15)
ZEPPELIN = 0x34
BUILD_MASK, WEAPON_MASK, RESEARCH_MASK = 0x1F7C3041, 0xE760F, 0xF177F
# What the orders of the computer castles are counted as, by their state in the queue.
DEEDS = {"buildings": (0,), "weapons": (1,), "repairs": (3,), "shots": (10,), "research": (9,)}
TOTAL = {"buildings": 641, "weapons": 82, "repairs": 176, "shots": 831, "research": 80, "beaten": 5}
MATCHES = [
    {"seed": 31, "gold": [6000, 5000], "level": [0, 5], "kind": [0, 1], "people": [8, 10], "truce": 1},
    {"seed": 32, "gold": [9000, 4000, 9000, 1500], "level": [0, 2, 7, 10], "kind": [0, 0, 1, 2], "people": [8, 10, 10, 6],
     "truce": 0, "wind": [4711, 5, 3]},
    {"seed": 34, "gold": [9000, 20000], "level": [0, 10], "kind": [0, 2], "people": [8, 20], "truce": 0, "wind": [99, 5, 3]},
    {"seed": 41, "gold": [30000, 40000], "level": [0, 10], "kind": [0, 1], "people": [30, 40], "truce": 0},
    {"seed": 42, "gold": [30000, 60000, 40000], "level": [0, 9, 10], "kind": [0, 2, 0], "people": [30, 60, 50], "truce": 0, "wind": [7, 5, 3]},
    {"seed": 44, "gold": [30000, 60000, 60000, 60000], "level": [0, 8, 9, 10], "kind": [0, 2, 1, 2], "people": [30, 60, 50, 60], "truce": 2},
    # With magic: "spells" is what the level allows, "known" what each magician knows at the start, "start" the delay.
    {"seed": 51, "gold": [30000, 40000], "level": [0, 10], "kind": [0, 1], "people": [30, 40], "truce": 0, "spells": 0x37F, "known": 0},
    {"seed": 52, "gold": [30000, 60000, 60000], "level": [0, 9, 10], "kind": [0, 2, 0], "people": [30, 60, 50], "truce": 0, "spells": 0x37F,
     "known": 0x37F, "teams": [0, 1, 1]},
    {"seed": 53, "gold": [30000, 60000, 60000, 60000], "level": [0, 8, 9, 10], "kind": [0, 2, 1, 2], "people": [30, 60, 50, 60], "truce": 0,
     "spells": 0x37F, "known": 0x7F, "teams": [0, 1, 0, 1]},
    {"seed": 54, "gold": [30000, 60000, 60000], "level": [0, 10, 10], "kind": [0, 1, 2], "people": [30, 60, 60], "truce": 0, "spells": 0x37F,
     "known": 0x37F, "teams": [0, 1, 1], "ticks": 6000},                              # long, for more spells
]


class Machine(wt.Machine):
    STUBS = {k: v for k, v in {**wt.Machine.STUBS, **sv.Machine.STUBS}.items() if k != 0x422560}  # a fallen cell leaves the lists of targets
    MOST = 0                                                       # no limit: counting makes the planner ten times slower

    def ranges(self):
        """The game's range tables for the gravity of the match."""
        self.w(RANGES, self.exe.read(RANGES, 1))
        self.w(iv.FLAGS, b"\0" * 4096)
        self.u32(iv.FLAG_PTR, iv.FLAGS)
        self.w(mq.GRAVITY, struct.pack("<h", 34))
        self.call(RANGES, iv.HEIGHTS)
        self.w(RANGES, b"\xc3")                                    # the wind table is made by its caller
        self.uc.ctl_remove_cache(RANGES, RANGES + 1)
        return bytes(self.uc.mem_read(mq.RANGE_POWER + 0x22, 20))

    def match(self, rng, setup):
        n = self.n = len(setup["level"])
        iv.CASTLES = CASTLES[:n]
        power = self.ranges()
        base = {"seed": setup["seed"], "gold": setup["gold"], "tax": [30] * n, "income": [90] * n, "people": setup["people"],
                "auto": True, **({"wind": setup["wind"]} if "wind" in setup else {})}
        cells = super().match(rng, base)
        self.w(mq.RANGE_POWER + 0x22, power)
        self.w(wt.PLAYERS, struct.pack("<i", n))
        self.w(wt.RECORD + 0xF7, bytes([0, 200, 5, 0, 12, 240, 240, 240]))
        self.w(wt.RECORD + 0x104, [setup["truce"], 60])
        for p in range(4):
            o = p * rc.STRIDE
            for slot in range(13):                                 # no target
                at = rc.WEAPON - 2 + o + 36 * slot
                self.w(at + 0x14, struct.pack("<HH", 0xFF, 0xFF))
                self.w(at + 0x10, self.uc.mem_read(at + 0x0E, 2))  # heading of the last shot: as built (0x4091aa)
        self.magical = "spells" in setup
        teams = setup.get("teams", list(range(n)))
        if self.magical:
            self.w(sv.FOG, b"\0" * 10)
            self.w(sv.SKY, b"\2")
            self.w(sv.NORMAL_SKY, b"\2")
            for p in range(4):
                self.w(sv.IN_PLAY + p, [0 if p < n else 0xFF])
        for p in range(n):
            o, level, queen = p * rc.STRIDE, setup["level"][p], p
            others = sum(1 << q for q in range(n) if teams[q] != teams[p])
            if self.magical:
                self.w(wt.RECORD + 0xDC + 4 * p, struct.pack("<I", setup["spells"] | 1 << 12 + queen))
                self.w(wt.RECORD + 0x100 + p, [0])
                self.u32(sv.KNOWN + o, setup["known"])
                self.w(sv.BASE_INCOME + p, [90])
            self.w(wt.CELL_FREE + o, [len(iv.LAYOUT)])
            self.w(0x237F494 + o, [len(iv.WEAPONS)])
            # The game links unused records upwards and takes them from the top (0x4127fd, 0x412954). Here they are taken
            # from 0 on, so the links run the other way.
            for i in range(len(iv.LAYOUT), 200):
                self.w(rc.CELL + o + 12 * i - 1, [i - 1])
            for i in range(len(iv.WEAPONS), 13):
                self.w(rc.WEAPON + o + 36 * i - 1, [i - 1])
            self.w(wt.TEAM + o, [teams[p], 0])
            self.w(wt.INCOME + p, [90])
            self.w(wt.TAX + o, [30])
            self.w(wt.PEOPLE + o, struct.pack("<h", setup["people"][p]))
            self.w(wt.ROOM + o, struct.pack("<h", 10))
            self.u32(wt.GOLD + o, 0 if level else setup["gold"][p])
            self.u32(UNASSIGNED + o, setup["gold"][p] if level else 0)
            self.w(LEVEL + o, [level])
            self.w(wt.RECORD + 2 + p, [level])
            self.w(KIND + o, [setup["kind"][p], queen])
            self.w(wt.RECORD + 0x0A + p, [queen])
            self.w(wt.RECORD + 0x44 + p, [others])
            self.w(wt.RECORD + 0x48 + p, [others])
            self.w(OPPONENT + o, [p])
            self.w(CURSOR + o, [255])
            self.w(TARGETS + o, struct.pack("<HBB", 0xFF, 0, 0) * TARGET_ENTRIES)
            self.w(PALACE_CELL + o, [next(i for i, c in enumerate(iv.LAYOUT) if c[0] == 0x1D)])
            # Automatic repair as a new match sets it (0x4a0510). A computer castle has its planner's stage in the last byte.
            self.w(wt.PRIORITY + o, struct.pack("<3IbB", 0x55555555, 0x44551554, 1, 0x64, 0 if level else 5))
            if level:
                self.u32(wt.BUILDINGS + 4 * p, BUILD_MASK)
                self.u32(wt.ARMS + 4 * p, WEAPON_MASK | QUEEN_WEAPON[queen])
                self.u32(wt.RECORD + 0xB4 + 4 * p, RESEARCH_MASK | QUEEN_RESEARCH[queen])
            self.w(DIRECTIONS + o, struct.pack("<H", sum(compass(iv.CASTLES[p], iv.CASTLES[q]) << 4 * q for q in range(n) if q != p)))
        return cells

    def tick(self, now):
        self.u32(bp.CLOCK, now)
        self.call(bp.PUMP)
        self.call(wt.FRAME)
        assert not self.calls(0x4174B0), "a round ended on tick %d" % now
        self.log = []

    def castle(self, p):
        cells, guns, *rest = super().castle(p)
        for k, gun in enumerate(guns):
            if gun[2] == ZEPPELIN:                                 # its record has other fields (P8.3pg)
                raw = bytes(self.uc.mem_read(rc.WEAPON - 2 + p * rc.STRIDE + 36 * gun[0], 36))
                word, flags = struct.unpack_from("<HH", raw, 4)
                guns[k] = [gun[0], ZEPPELIN, word >> 14, word & 0xFFF, *struct.unpack_from("<6h", raw, 0xC), flags & 0xFFF, flags >> 12,
                           struct.unpack_from("<H", raw, 0x1E)[0] & 0xFFF, *struct.unpack_from("<2h", raw, 0x18), raw[0x1D]]
        return [cells, guns, *rest]

    def mind(self, p):
        o = p * rc.STRIDE
        if not self.b(LEVEL + o):
            return []
        aims = []
        for i, raw in self.chain(0x237F493 + o, rc.WEAPON + o, 36):
            # raw starts at +2 of the record
            if struct.unpack_from("<H", raw)[0] >> 10 == ZEPPELIN:
                aims.append([])
                continue
            turn, power, head = struct.unpack_from("<H", raw, 4)[0], raw[0x0B], struct.unpack_from("<H", raw, 0x0E)[0] & 0x3FF
            aims.append([*struct.unpack_from("<HH", raw, 0x12), turn, power, head])
        entries = [list(struct.unpack("<HBB", self.uc.mem_read(TARGETS + o + 4 * i, 4))) for i in range(TARGET_ENTRIES)]
        return [[self.long(a + o) for a in POTS], self.long(UNASSIGNED + o),
                [self.b(a + o) for a in (wt.TAX, ALARM, OPPONENT, ENEMIES, STAGE, CURSOR)], entries, aims]

    def waiting(self):
        """Orders that wait or run, in the order of the queue: state, castle, type, start."""
        out = []
        for _, r in self.records():
            state = r[0xC]
            if state == 10 and r[0xD] == 1:                        # a spell's order (0x4071c0), which the port keeps as the spell
                continue
            if state in ORDER_STATES:
                kind = r[0x14] if state == 9 else struct.unpack_from("<h", r, 0x14)[0]
                if state == 10:                                    # a zeppelin's flight carries no weapon type
                    place = self.uc.mem_read(rc.WEAPON + (r[0xE] & 3) * rc.STRIDE + 36 * r[0xF], 2)
                    if struct.unpack("<H", place)[0] >> 10 == ZEPPELIN:
                        kind = ZEPPELIN
                plus = 0 if kind == ZEPPELIN else ORDER_STATES[state]  # its bomb is loaded under the number of the weapon itself
                out.append([state, r[0xE] & 3, kind + plus, struct.unpack_from("<i", r)[0]])
        return out

    def state(self, now):
        balls = [list(struct.unpack_from("<3h", r, 0x1A)) for _, r in self.records() if r[0xC] == 6 and struct.unpack_from("<i", r)[0] <= now]
        out = [[self.castle(p) for p in range(self.n)], [self.mind(p) for p in range(self.n)], self.waiting(), balls, self.fires()]
        if self.magical:
            out += [[sv.Machine.magic(self, p) for p in range(self.n)], sv.Machine.weather(self)]
        return out

    half = sv.Machine.half

    def money(self):
        out = []
        for p in range(self.n):
            o = p * rc.STRIDE
            out += [self.long(wt.GOLD + o), self.long(wt.RESERVED + o), struct.unpack("<h", self.uc.mem_read(wt.PEOPLE + o, 2))[0]]
        return out + [self.long(wt.RAND) & 0xFFFFFFFF]


def compass(p, q):
    """0x480c7e: direction 0..7 from castle q to castle p, by the middles of their boxes."""
    a, b = iv.box(*p), iv.box(*q)
    dx, dz = (a[0] + a[1] - b[0] - b[1]) >> 8, (a[2] + a[3] - b[2] - b[3]) >> 8
    return round(iv.math.atan2(dx, dz) / iv.math.tau * 8) & 7


def play(m, setup, stop=None):
    rng = random.Random(setup["seed"])
    cells = m.match(rng, setup)
    orders, money, shown, seen = [], [], [], set()
    for now in range(setup.get("ticks", TICKS)):
        if now < setup.get("ticks", TICKS) - QUIET and rng.random() < 0.15:
            m.u32(bp.CLOCK, now)
            given = wt.order(m, rng, 0, now, rng.randrange(1, m.n))
            m.log = []
            if given:
                orders.append([now, *given])
        m.tick(now)
        state = m.state(now)
        seen.update(map(tuple, state[2]))
        if now == stop:
            return m.money(), state, orders
        money.append(m.money())
        shown.append(iv.digest(state)[:8])
    changes = [[[n, row[k]] for n, row in enumerate(money) if n == 0 or money[n - 1][k] != row[k]] for k in range(3 * m.n + 1)]
    did = {name: sum(o[0] in states and o[1] > 0 for o in seen) for name, states in DEEDS.items()}
    did["beaten"] = sum(not m.b(LEVEL + p * rc.STRIDE) for p in range(1, m.n))
    return {"did": did, "setup": setup, "terrain": m.land, "cells": cells, "orders": orders, "money": changes, "states": shown, "left": m.durabilities()}


def play_alone(path, setup):
    import unicorn
    m = Machine(rc.Exe(path))
    try:
        return play(m, setup)
    except unicorn.UcError as error:                               # it cannot travel between processes
        raise RuntimeError("tick %d: %s at %#x" % (m.long(bp.CLOCK), error, m.uc.reg_read(m.x86.UC_X86_REG_EIP))) from None


def generate(path):
    with multiprocessing.get_context("fork").Pool(min(len(MATCHES), os.cpu_count() or 1)) as pool:
        matches = pool.starmap(play_alone, [(path, s) for s in MATCHES], chunksize=1)
    return {"castles": CASTLES, "layout": iv.LAYOUT, "weapons": iv.WEAPONS, "matches": matches}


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
        print("%d ticks, %d orders of the person, %d cells gone; the computers: %s" % (
            len(match["states"]), len(match["orders"]), match["left"].count(-1),
            ", ".join("%d %s" % (n, name) for name, n in match["did"].items())))
    if "--write" in argv:
        with open(GOLDEN, "w") as f:
            f.write(mq.dump(data))
        print("wrote", os.path.relpath(GOLDEN))
    if "--selfcheck" in argv:
        with open(GOLDEN) as f:
            assert f.read() == mq.dump(data), "tools_src/golden/computer_tick.json differs from the original code"
        shape = [(len(m["states"]), len(m["setup"]["level"]) - 1) for m in data["matches"]]
        assert shape == [(2400, n) for n in (1, 3, 1, 1, 2, 3, 1, 2, 3)] + [(6000, 2)], shape
        total = {name: sum(m["did"][name] for m in data["matches"]) for name in data["matches"][0]["did"]}
        assert total == TOTAL, total
        print("selfcheck ok: the golden file equals the emulated original")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
