#!/usr/bin/env python3
"""Golden vectors for the port's removal cascade (P8.3lcb): the original functions run on made-up castles.

Usage: python3 -I tools_src/removal_port_vectors.py [--write | --selfcheck] [EXE]      (needs `pip install unicorn`)

Builds random castles (fixed seed, no game data), runs 0x405c20, 0x406220 and the two hit fragments
0x403c6a..0x403d3a (direct) and 0x4059dc..0x405bdb (area) of the user's own EXE in an emulator, and records the
resulting state. --write stores them in tools_src/golden/removal.json, which port/test/removal.test.ts replays.
--selfcheck runs them again and compares with that file. Uses the emulator set-up of tools_src/removal_callees.py.
"""
import hashlib
import importlib.util
import json
import os
import random
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location("removal_callees", os.path.join(HERE, "removal_callees.py"))
rc = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(rc)

GOLDEN = os.path.join(HERE, "golden", "removal.json")
SEED, VECTORS = 0x8317CB, 200
STRIDE, GROUPS = rc.STRIDE, 0x536520
COUNTERS, TRANSPORTER, TIMER = 0x237F4B6, 0x237F4A7, 0x2380A1A
STATUE_PLAYER, CLOCK = 0x2378C70, 0x2378C54
KINDS = {0x413200: "c", 0x413CD0: "w", 0x413920: "r"}      # unlink cell, unlink weapon, place ruin
OPS = ("cell", "weapon", "area", "half")


class Machine(rc.Machine):
    # On top of the inherited stubs: object map, model calls, sound position, speech, loss message.
    STUBS = {k: v for k, v in rc.Machine.STUBS.items() if k != 0x413920}
    STUBS.update({0x403630: 6, 0x44A550: 2, 0x44A840: 2, 0x4496A0: 2, 0x449A90: 2, 0x439350: 3, 0x42C5A0: 3,
                  0x42CB80: 4})

    def __init__(self, exe):
        import unicorn
        super().__init__(exe)
        self.events = []
        for addr, kind in KINDS.items():
            self.uc.hook_add(unicorn.UC_HOOK_CODE, self._event, kind, begin=addr, end=addr)

    def _event(self, uc, addr, size, kind):
        owner, index = struct.unpack("<2i", uc.mem_read(uc.reg_read(self.x86.UC_X86_REG_ESP) + 4, 8))
        self.events.append("%s%d:%d" % (kind, owner, index))

    def chain(self, base, stride, order):
        """Link records (previous at +0, next at +1) and return the head index."""
        for prev, i, nxt in zip([255] + order, order, order[1:] + [255]):
            self.w(base + stride * i, bytes([prev, nxt]))
        return order[0] if order else 255

    def load(self, vec, size, groups):
        self.reset()
        self.events = []
        self.u32(STATUE_PLAYER, vec["statuePlayer"])
        self.u32(CLOCK, vec["clock"])
        for owner, castle in enumerate(vec["castles"]):
            o = owner * STRIDE
            for i, typ, b, c, flags, dur in castle["cells"]:
                self.w(rc.CELL + o + 12 * i, struct.pack("<HHB", typ << 10 | c << 5 | b, flags, dur))
                self.grid(rc.GRID_CELL, owner, b, c, size[typ], i)
            for i, typ, b, c in castle["weapons"]:
                self.w(rc.WEAPON + o + 36 * i, struct.pack("<H", typ << 10 | c << 5 | b))
                if typ < 0x34:
                    self.grid(rc.GRID_WEAPON, owner, b, c, size[typ], i)
            for i, typ, b, c, flags in castle["ruins"]:
                self.w(rc.RUIN + o + 6 * i, struct.pack("<HH", typ << 10 | c << 5 | b, flags))
                self.grid(rc.GRID_WEAPON, owner, b, c, size[typ], i + 13)
            ruins = [r[0] for r in castle["ruins"]]
            free = [i for i in range(30) if i not in ruins]
            for i, nxt in zip(free, free[1:] + [255]):
                self.w(rc.RUIN - 2 + o + 6 * i, bytes([nxt, 255]))
            self.w(0x237F490 + o, bytes([self.chain(rc.RUIN - 2 + o, 6, ruins), free[0] if free else 255, len(ruins)]))
            self.w(0x237F48C + o, bytes([self.chain(rc.CELL - 2 + o, 12, [r[0] for r in castle["cells"]])]))
            self.w(0x237F493 + o, bytes([self.chain(rc.WEAPON - 2 + o, 36, [r[0] for r in castle["weapons"]])]))
            self.w(rc.LIVE_B + o, bytes([castle["liveBuildings"]]))
            self.w(rc.LIVE_W + o, bytes([castle["liveWeapons"]]))
            self.w(TRANSPORTER + o, bytes([castle["transporter"]]))
            self.w(COUNTERS + o, bytes(self.counts(castle, groups)))
        n = len(vec["actions"])
        for i in range(64):
            state, key, index, typ, owner = vec["actions"][i] if i < n else (0,) * 5
            prev = (i - 1) if i < n else (i + 1 if i < 63 else -1)      # the free list runs through "previous"
            nxt = i + 1 if i < n - 1 else -1
            self.w(rc.QUEUE + 64 * i, struct.pack("<iiiBBBBhhhhhhh", 0, 99 + i, 0, state, 0, key, index, prev, nxt,
                                                  typ, 0, 0, 0, owner))
        self.w(rc.QHEAD, struct.pack("<hh", 0 if n else -1, n))

    @staticmethod
    def counts(castle, groups):
        out = [0] * 36
        for _, typ, _, _, flags, _ in castle["cells"]:
            out[2 * groups[typ] + (flags & 0xC000 == 0x4000)] += 1
        return out

    def walk(self, head, base, stride):
        i, out = self.b(head), []
        while i != 255:
            out.append(i)
            i = self.b(base + stride * i + 1)
            assert len(out) < 256, "list has a loop"
        return out

    def state(self, owner):
        o = owner * STRIDE
        grid = bytes(self.uc.mem_read(rc.GRID_CELL + o, 0x600))
        counters = bytes(self.uc.mem_read(COUNTERS + o, 36))
        ruins = []
        for i in self.walk(0x237F490 + o, rc.RUIN - 2 + o, 6):
            word, flags = struct.unpack("<HH", self.uc.mem_read(rc.RUIN + o + 6 * i, 4))
            ruins.append([i, word >> 10, word & 31, word >> 5 & 31, flags])
        assert self.b(0x237F492 + o) == len(ruins)
        return {"cells": [[i, self.b(rc.CELL + o + 12 * i + 4)]
                          for i in self.walk(0x237F48C + o, rc.CELL - 2 + o, 12)],
                "weapons": sorted(self.walk(0x237F493 + o, rc.WEAPON - 2 + o, 36)), "ruins": ruins,
                "liveBuildings": self.b(rc.LIVE_B + o), "liveWeapons": self.b(rc.LIVE_W + o),
                "transporter": self.b(TRANSPORTER + o), "timer": self.word(TIMER + o),
                "finished": list(counters[::2]), "building": list(counters[1::2]),
                "grids": hashlib.sha1(grid).hexdigest()[:16]}

    def actions(self):
        """Records left in the queue without the effect records (state 7) that the removal adds."""
        out, i = [], self.word(rc.QHEAD)
        while i != 0xFFFF:
            rec = struct.unpack("<iiiBBBBhhhhhhh", self.uc.mem_read(rc.QUEUE + 64 * i, 30))
            if rec[3] != 7:
                out.append(i)
            i = rec[8] & 0xFFFF
        return out

    def fragment(self, start, stop, regs, stack):
        esp = self.STOP + 0x10000
        self.w(esp, bytes(0x60))
        for off, v in stack.items():
            self.u32(esp + off, v)
        for name, v in dict(regs, ESP=esp).items():
            self.uc.reg_write(getattr(self.x86, "UC_X86_REG_" + name), v)
        self.uc.emu_start(start, stop, count=2000000)
        assert self.uc.reg_read(self.x86.UC_X86_REG_EIP) == stop, "fragment did not reach %#x" % stop

    def run(self, vec):
        op, owner, index, arg = vec["op"]
        off = owner * STRIDE
        if op == "cell":
            self.call(0x405C20, owner, index, arg)
        elif op == "weapon":
            self.call(0x406220, owner, index)
        elif op == "area":
            typ = self.word(rc.CELL + off + 12 * index) >> 10
            self.fragment(0x4059DC, 0x405BDB, {"EAX": arg, "EBX": typ, "ESI": off, "EDI": owner}, {0x24: index})
        else:                                                   # direct hit, durability already lowered
            self.fragment(0x403C6A, 0x403D3A, {"EBX": off + 12 * index, "ESI": owner, "EDI": 0},
                          {0x20: index, 0x2C: off})
        return {"events": self.events, "castles": [self.state(p) for p in range(len(vec["castles"]))],
                "actions": self.actions(), "effects": len([1 for c in self.log if c[0] == 0x439350])}


def make_castle(rng, size, full, focus):
    """Buildings in a 5-tile raster (so no two touch) with weapons on them; ruins in the gaps between."""
    blocks = [(5 * r, 5 * k) for r in range(6) for k in range(4)]
    rng.shuffle(blocks)
    cells, weapons, slots = [], [], rng.sample(range(13), 13)
    for n, i in enumerate(rng.sample(range(200), rng.randint(3, 9))):
        b, c = blocks.pop()
        typ = focus if n == 0 and focus is not None else rng.choice([rng.randrange(0x22), 0x1F, 0x20, 0x0D, 0x18])
        flags = rng.choice([0, 0, 0x4000, 0x8000]) | rng.randrange(0x4000)
        cells.append([i, typ, b, c, flags, max(1, rng.choice([full[typ], full[typ] // 2, rng.randint(1, 15)]))])
        if not slots or rng.random() < 0.25:
            continue
        if size[typ] >= 3 and rng.random() < 0.8:
            weapons.append([slots.pop(), rng.choice([0x22, 0x23, 0x24, 0x25, 0x26, 0x2D, 0x31, 0x32]), b, c])
        else:
            for row, col in rng.sample([(y, x) for y in range(size[typ]) for x in range(size[typ])],
                                       rng.randint(1, size[typ])):
                if slots:
                    weapons.append([slots.pop(), rng.choice([0x2B, 0x2C, 0x2E, 0x2F, 0x30, 0x33]), b + row, c + col])
    for typ in (0x34, 0x35):
        if slots and rng.random() < 0.3:
            weapons.append([slots.pop(), typ, 0, 0])
    rng.shuffle(cells)
    gaps = [(r, k) for r in (4, 9, 14, 19) for k in range(24)]
    ruins = [[i, rng.randrange(14), *gap, rng.randrange(0x10000)]
             for i, gap in zip(rng.sample(range(30), rng.choice([0, 3, 29, 30])), rng.sample(gaps, 30))]
    return {"cells": cells, "weapons": weapons, "ruins": ruins,
            "liveBuildings": sum(1 for r in cells if r[1] <= 0x1D and r[1] not in (0x10, 0x11)),
            "liveWeapons": sum(1 for r in weapons if r[1] != 0x35) + sum(1 for r in cells if r[1] == 0x11),
            "transporter": int(any(r[1] == 0x35 for r in weapons))}


def make_vector(rng, n, size, full):
    op = OPS[(0, 0, 1, 2, 3)[n % 5]]
    focus = n // 5 % 0x22 if op != "weapon" else None
    if op == "cell" and n % 10 == 0:
        focus = 0x1C                                            # the Statue, with one or two castles
    castles = [make_castle(rng, size, full, None) for _ in range(rng.choice([1, 1, 2]))]
    owner = rng.randrange(len(castles))
    castles[owner] = make_castle(rng, size, full, focus)
    while op == "weapon" and not castles[owner]["weapons"]:
        castles[owner] = make_castle(rng, size, full, None)
    castle, arg = castles[owner], 0
    if op == "weapon":
        target = rng.choice(castle["weapons"])[0]
    else:
        cell = next(r for r in castle["cells"] if r[1] == focus)
        target = cell[0]
        if op == "cell":
            arg = int(rng.random() < 0.2)
        elif op == "area":
            arg = rng.choice([1, 3, max(1, cell[5] - 1), cell[5]])
        else:
            half = full[focus] // 2
            cell[5] = rng.choice([half, max(1, half - 1), max(1, half - 1), max(1, half // 2)])
    actions = []
    for _ in range(rng.randint(0, 6)):
        state = rng.choice([0, 1, 1, 4, 10])
        index = target if rng.random() < 0.6 else rng.randrange(13)
        typ = rng.randrange(0x22) if state == 0 else rng.choice([0x22, 0x2B, 0x35])
        actions.append([state, owner | rng.choice([0, 8, 8, 0x48]), index, typ, owner])
    return {"op": [op, owner, target, arg], "statuePlayer": rng.choice([*range(len(castles))] * 3 + [-1, 4])
            if focus == 0x1C else owner, "clock": rng.randrange(1 << 20), "castles": castles, "actions": actions}


def generate(exe):
    size, full, groups = exe.read(rc.SIZE, 0x36), exe.read(0x53516C, 0x22), exe.read(GROUPS, 0x22)
    rng, machine, out = random.Random(SEED), Machine(exe), []
    for n in range(VECTORS):
        vec = make_vector(rng, n, size, full)
        machine.load(vec, size, groups)
        vec["want"] = machine.run(vec)
        out.append(vec)
    return out


def summary(vectors):
    """What the vectors exercise; the selfcheck and the notes quote these numbers."""
    s = dict.fromkeys(OPS, 0)
    s.update(cells=0, weapons=0, ruins=0, chains=0, platforms=0, recycled=0, cancelled=0, statue=0, collapsed=0,
             below_half_weapons=0, below_half_platforms=0)
    for v in vectors:
        s[v["op"][0]] += 1
        ev = v["want"]["events"]
        for key, kind in (("cells", "c"), ("weapons", "w"), ("ruins", "r")):
            s[key] += sum(e[0] == kind for e in ev)
        s["chains"] += len([e for e in ev if e[0] != "r"]) > 1
        s["platforms"] += v["op"][0] == "weapon" and any(e[0] == "c" for e in ev)
        s["recycled"] += any(len(c["ruins"]) == 30 and any(e.startswith("r%d:" % p) for e in ev)
                             for p, c in enumerate(v["castles"]))
        s["cancelled"] += len(v["actions"]) - len(v["want"]["actions"])
        if v["op"][0] == "half" and ev:
            s["below_half_platforms" if any(e[0] == "c" for e in ev) else "below_half_weapons"] += 1
        s["collapsed"] += any(c["timer"] == 4 for c in v["want"]["castles"]) and sum(e[0] == "c" for e in ev) > 1
        s["statue"] += any(c["timer"] == 4 for c in v["want"]["castles"])
    return s


def main(argv):
    paths = [a for a in argv if not a.startswith("--")]
    exe = rc.Exe(paths[0] if paths else os.path.join(HERE, "..", "extracted", "exe", "Ballerburg.exe"))
    try:
        import unicorn  # noqa: F401
    except ImportError:
        print("emulation NOT run: pip install unicorn")
        return 1
    vectors = generate(exe)
    s = summary(vectors)
    print(", ".join("%s %d" % kv for kv in s.items()))
    assert all(s.values()), "a case is not covered"
    if "--write" in argv:
        with open(GOLDEN, "w") as f:
            f.write("[\n" + ",\n".join(json.dumps(v, separators=(",", ":")) for v in vectors) + "\n]\n")
        print("wrote", os.path.relpath(GOLDEN))
    if "--selfcheck" in argv:
        with open(GOLDEN) as f:
            assert json.load(f) == vectors, "tools_src/golden/removal.json differs from the original code"
        print("selfcheck ok: %d vectors equal the emulated original" % len(vectors))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
