#!/usr/bin/env python3
"""Golden vectors for the end of a research and the upgrade of what stands (P8.3qh, P8.3pf): the original code emulated.

Usage: python3 -I tools_src/research_vectors.py [--write | --selfcheck] [EXE]      (needs `pip install unicorn`)

Four made-up castles (impact_vectors.py) with walls, towers and every weapon that has a better version. Castle 0 orders
a research with the original 0x4072d0; the original pump 0x4079a0 then runs once per tick (0x409a80, 0x409b90, 0x409bf0,
0x4074b0, 0x409610), and near the end also the reload code of the frame pass 0x414010:
  ends     every research id: cells, weapons, counters, masks, weapon limit, and the map of buildings that shots use
  sites    Mauerausbau while walls and towers are being built, repaired, damaged, shot down and torn down
  genie    the Universalgenie is torn down around the last tick of a research
  shots    a weapon with a better version is fired around the tick of its upgrade: every ball
  hits     random steps of a ball at castles whose walls went through Mauerausbau (0x4019b0, 0x402b40, 0x403820)
--write stores tools_src/golden/research.json, which port/test/research.test.ts replays. --selfcheck compares.
Drawing, sound and speech calls are stubbed. No game bytes are embedded.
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

GOLDEN = os.path.join(HERE, "golden", "research.json")
SEED = 610
IDS = range(0x5A, 0x6E)
WALLS = 0x5B
UPGRADED = {0x5D: 0x2E, 0x62: 0x2B, 0x63: 0x33, 0x64: 0x22, 0x66: 0x23}      # research id -> weapon that gets better
WEAPONS = [(0x22, 23, 8), (0x23, 23, 14), (0x22, 27, 8), (0x23, 27, 14), (0x24, 27, 19), (0x2E, 21, 20), (0x2B, 23, 20),
           (0x33, 29, 2), (0x2F, 29, 5), (0x2B, 7, 1), (0x2E, 31, 8)]
iv.WEAPONS = WEAPONS                                                          # the scene of impact_vectors.py uses them
RESEARCH_ORDER, REPAIR, TEAR_DOWN, FIRE, REMOVE = 0x4072D0, 0x406AF0, 0x4070C0, 0x406C10, 0x405C20
CELL_FREE, RUNNING, BUILDINGS, ARMS = 0x237F48D, 0x237F4B1, 0x23999B4, 0x239994C
ALL_BUILDINGS, ALL_ARMS = 0x3FFFFFFF, 0xFFFFF
GENIE = 0x1A
AROUND = 40                                                                   # ticks before and after the end that are compared


class Machine(iv.Machine):
    STUBS = {**iv.Machine.STUBS, 0x44C650: 2}
    upgrade_first = False

    def castles(self, rng, weak=()):
        out = super().castles(rng, weak)
        free = len(iv.LAYOUT)
        for owner in range(4):
            o = owner * rc.STRIDE
            for i in range(free, 200):
                self.w(rc.CELL + o + 12 * i - 2, bytes([i + 1 if i < 199 else 255, 255]) + b"\0" * 10)
            self.w(CELL_FREE + o, [free])
            self.w(mq.CAP + o, [2])
            self.u32(bp.RESEARCH + o, 0)
            self.u32(BUILDINGS + 4 * owner, ALL_BUILDINGS)
            self.u32(ARMS + 4 * owner, ALL_ARMS)
        if self.upgrade_first:
            self.u32(bp.CLOCK, 1000)
            for owner in range(4):
                self.call(RESEARCH_ORDER, owner, WALLS)
            for n in range(self.duration(WALLS) + 20):
                self.u32(bp.CLOCK, 1001 + n)
                self.call(bp.PUMP)
            assert self.queue_empty()
            self.log = []
        return out

    def duration(self, research):
        return struct.unpack("<h", self.exe.read(bp.BUILD_TIME + 2 * research, 2))[0] << 4

    def reload(self, owner, slot):
        """The part of the frame pass that counts a weapon's reload time down (match_queue_vectors.py frame_pass)."""
        ebp = self.STOP + 0x10000
        self.w(ebp - 0x25, struct.pack("<Bi", slot, owner))
        self.uc.reg_write(self.x86.UC_X86_REG_EBP, ebp)
        self.uc.reg_write(self.x86.UC_X86_REG_ESP, ebp - 0x200)
        self.uc.emu_start(0x41433E, 0x41441A)

    def chain(self, head, base, size):
        """Entries of a list, first one first: (index, record from its first word on)."""
        i, out = self.b(head), []
        while i != 255:
            raw = bytes(self.uc.mem_read(base - 2 + size * i, size))
            out.append((i, raw[2:]))
            i = raw[1]
        return out

    def cells(self, owner=0):
        """[tile, type, turn and state bits, ticks left, durability] in the order of the list."""
        o, out = owner * rc.STRIDE, []
        for _, raw in self.chain(0x237F48C + o, rc.CELL + o, 12):
            word, flags, dur = struct.unpack_from("<HHB", raw)
            out.append([tile(word), word >> 10, flags >> 12, flags & 0xFFF, dur])
        return out

    def index(self, at):
        """Cell of castle 0 on a tile."""
        i = self.b(rc.GRID_CELL + at)
        assert i < 200, "no building there"
        return i

    def weapons(self, owner=0):
        """[slot, type, state, countdown] in the order of the list."""
        o = owner * rc.STRIDE
        return [[i, struct.unpack_from("<H", raw)[0] >> 10, struct.unpack_from("<H", raw, 2)[0] >> 14, struct.unpack_from("<H", raw, 2)[0] & 0xFFF]
                for i, raw in self.chain(0x237F493 + o, rc.WEAPON + o, 36)]

    def rest(self, owner=0):
        """Counters, live counts, weapon limit, finished and running research, masks."""
        o = owner * rc.STRIDE
        long = lambda va: struct.unpack("<I", self.uc.mem_read(va, 4))[0]
        return [list(self.uc.mem_read(iv.FINISHED + o, 36)), self.b(rc.LIVE_B + o), self.b(rc.LIVE_W + o), self.b(mq.CAP + o),
                long(bp.RESEARCH + o), self.b(RUNNING + o), long(BUILDINGS + 4 * owner), long(ARMS + 4 * owner)]

    def squares(self):
        """[square, height, then per building in list order: owner, tile, type, turn] for every square of the map in use."""
        heads = struct.unpack("<8192h", self.uc.mem_read(0x23B43A0, 0x4000))
        out = []
        for square in range(4096):
            i, height = heads[2 * square:2 * square + 2]
            if height == 0:
                continue
            line = [square, height]
            while i != -1:
                nxt, _, _, _, typ, turn, _, name = struct.unpack("<4hBBHI", self.uc.mem_read(0x23B83C0 + 16 * i, 16))
                owner = name >> 16 & 3
                line += [owner, tile(self.word(rc.CELL + owner * rc.STRIDE + 12 * (name & 0xFFFF))), typ, turn & 3]
                i = nxt
            out.append(line)
        return out


def tile(word):
    """Place in the grid of the first word of a record."""
    return (word & 31) * 24 + (word >> 5 & 31)


def play(m, rng, research, orders=(), balls=False):
    """Research from the first tick on. `orders`: [tick, name, ...], given at the end of the tick before; cells by tile."""
    cells, clock = m.castles(rng), 1000 + rng.randint(0, 20000)
    last = m.duration(research) + 1                                # the order starts one tick after it is given
    todo, ticks, sample = sorted(orders), [], None
    m.u32(bp.CLOCK, clock)
    m.call(RESEARCH_ORDER, 0, research)
    for n in range(1, last + AROUND + 1):
        while todo and todo[0][0] == n:
            _, name, *args = todo.pop(0)
            if name == "build":
                assert m.call(bp.ORDER, 0, *args, 0) == 0, "order refused"
            elif name == "hit":
                at = rc.CELL + 12 * m.index(args[0]) + 4
                assert m.b(at) > args[1]
                m.w(at, [m.b(at) - args[1]])
            elif name == "repair":
                assert m.call(REPAIR, 0, m.index(args[0]), args[1]) == 0, "repair refused"
            elif name == "tear down":
                index = m.index(args[0])
                assert m.call(TEAR_DOWN, 0, m.word(rc.CELL + 12 * index) >> 10, index) == 0, "removal refused"
            elif name == "fall":
                m.call(REMOVE, 0, m.index(args[0]), 0)
            elif name == "fire":
                slot, heading, elevation, power = args
                m.w(mq.HEAD + 36 * slot, struct.pack("<H", elevation - 5 << 10 | heading))
                m.w(mq.WANT + 36 * slot, struct.pack("<H", elevation - 5 << 10 | heading))
                m.w(mq.POWER + 36 * slot, [power])
                m.w(mq.WORD + 36 * slot, struct.pack("<H", 0xC000))
                m.call(FIRE, 0, slot)
        m.u32(bp.CLOCK, clock + n)
        m.call(bp.PUMP)
        if n > last - AROUND:
            for slot, *_ in m.weapons():
                m.reload(0, slot)
            state = [m.cells(), m.weapons(), m.rest()]
            if balls:
                flying = [r for _, r in m.records() if r[0xC] == 6 and struct.unpack_from("<i", r)[0] <= clock + n]
                state.append([list(struct.unpack_from("<h", r, 0x14) + struct.unpack_from("<3h", r, 0x1A)) for r in flying])
                if flying and sample is None:
                    sample = [n - last, state[3][0][0]]
            ticks.append(iv.digest(state))
        m.log = []
    return {"id": research, "cells": cells, "clock": clock, "last": last, "orders": sorted(orders), "ticks": ticks,
            "end": [m.cells(), m.weapons(), m.rest()], "map": iv.digest(m.squares())} | ({"ball": sample} if balls else {})


def site_orders(m, rng):
    """Walls and towers begun around the end of Mauerausbau; repairs, damage and removals of old and new cells."""
    last, orders = m.duration(WALLS) + 1, []
    tiles = [(b, c) for b in (1, 30) for c in range(6, 18)]
    rng.shuffle(tiles)
    old = [24 * b + c for t, b, c in iv.LAYOUT if t <= 13]
    rng.shuffle(old)
    for b, c in tiles[:14]:
        orders.append([last - rng.randint(-10, 280), "build", rng.choice([0, 0, 1, 2, 3, 4, 5, 12, 12, 6]), b, c])
    for i in old[:6]:
        n = last - rng.randint(1, 60)
        orders += [[n, "hit", i, 5], [n + 1, "repair", i, rng.randint(1, 5)]]
    for i in old[6:10]:
        orders.append([last - rng.randint(-5, 5), "tear down", i])
    begun = [(n, 24 * b + c) for n, name, *rest in sorted(orders) if name == "build" for _, b, c in [rest]]
    for n, at in begun[:5]:
        orders.append([rng.randint(max(n + 60, last - 30), last + 8), "hit", at, rng.randint(1, 6)])
    n, at = begun[rng.randrange(5, 8)]
    orders.append([max(n + 2, last + rng.randint(-2, 4)), "fall", at])
    return orders


def generate(exe):
    m, rng = Machine(exe), random.Random(SEED)
    out = {"castles": iv.CASTLES, "layout": iv.LAYOUT, "weapons": WEAPONS, "ends": [], "sites": [], "genie": [], "shots": [], "hits": []}
    seeded = lambda: random.Random(rng.randrange(1 << 31))
    m.terrain(1)
    out["ends"] = [play(m, seeded(), i) for i in IDS]
    for _ in range(8):
        case = seeded()
        out["sites"].append(play(m, case, WALLS, site_orders(m, case)))
    genie = next(24 * b + c for t, b, c in iv.LAYOUT if t == GENIE)
    for research in (WALLS, 0x64):
        for k in range(-4, 3):
            order = [m.duration(research) + 1 + k, "tear down", genie]
            out["genie"].append({"at": k} | play(m, seeded(), research, [order]))
    for research, typ in UPGRADED.items():
        slot = next(i for i, w in enumerate(WEAPONS) if w[0] == typ)
        low, high = exe.read(0x535268 + 2 * typ, 2)
        for k in range(-2, 5):
            order = [m.duration(research) + 1 + k, "fire", slot, rng.randint(0, 719), rng.randint(low, high), rng.randint(40, 110)]
            out["shots"].append({"at": k} | play(m, seeded(), research, [order], True))
    m.upgrade_first = True
    for _ in range(4):
        seed = rng.randrange(1 << 31)
        out["hits"].append(iv.hits(m, random.Random(seed), 500))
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
    print(", ".join("%s %d" % (k, len(data[k])) for k in ("ends", "sites", "genie", "shots", "hits")))
    changed = {}
    for run in data["ends"]:
        was = {24 * b + c: t for t, b, c in iv.LAYOUT} | {-1 - i: t for i, (t, *_) in enumerate(WEAPONS)}
        now = {c[0]: c[1] for c in run["end"][0]} | {-1 - w[0]: w[1] for w in run["end"][1]}
        assert was.keys() == now.keys()
        changed[run["id"]] = sorted({(was[k], now[k]) for k in was if was[k] != now[k]})
        print("%#x: %s" % (run["id"], ", ".join("%#x -> %#x" % c for c in changed[run["id"]]) or "nothing that stands changes"))
    done = {run["at"]: bool(run["end"][2][4]) for run in data["genie"] if run["id"] == WALLS}
    print("Universalgenie torn down k ticks after the last: finished?", done)
    print("shots (order tick from the last, type of the first ball):", [[hex(r["id"]), r["at"], r["ball"]] for r in data["shots"]])
    steps = [s for h in data["hits"] for s in h["steps"]]
    better = sum(s[-2] >> 28 == 2 and iv.LAYOUT[s[-2] & 0xFFFF][0] in (0, 1, 2, 3, 4, 5, 12) for s in steps)
    print("%d ball steps, %d on a wall or tower that got better" % (len(steps), better))
    if "--write" in argv:
        with open(GOLDEN, "w") as f:
            f.write(mq.dump(data))
        print("wrote", os.path.relpath(GOLDEN))
    if "--selfcheck" in argv:
        with open(GOLDEN) as f:
            assert f.read() == mq.dump(data), "tools_src/golden/research.json differs from the original code"
        assert changed == {i: [] for i in IDS} | {WALLS: [(t, t + 6) for t in range(6)] + [(12, 13)]} | {
            i: [(t, {0x2E: 0x2F, 0x2B: 0x2C, 0x33: 0x30, 0x22: 0x24, 0x23: 0x25}[t])] for i, t in UPGRADED.items()}
        assert [len(data[k]) for k in ("ends", "sites", "genie", "shots", "hits")] == [20, 8, 14, 35, 4]
        print("selfcheck ok: the golden file equals the emulated original")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
