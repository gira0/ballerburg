#!/usr/bin/env python3
"""Golden vectors for the real-time match core (P8.3p): the original action queue run tick by tick.

Usage: python3 -I tools_src/match_queue_vectors.py [--write | --selfcheck] [EXE]      (needs `pip install unicorn`)

Runs the original functions of the user's own EXE in an emulator and records what they did:
  order    0x407680 with random start ticks: the order of the records in the list
  place    0x406730 for every weapon type, then the pump: heading, elevation and power of the new weapon
  shots    0x406c10 for every weapon type, then the pump 0x4079a0 once per tick (0x407a80, 0x40a2c0, 0x40a450,
           0x4a0090, 0x4252c0): every ball on every tick, and the reload word; of the collision test only the edge of the world is left
  aim      0x423f10 (turning) and 0x41433e..0x41441a (reload countdown) for random weapon states
  repair   0x406af0 and the pump, for every building type: durability on every tick
  remove   0x4070c0 and the pump: the tick on which cell and weapon are gone
--write stores tools_src/golden/match_queue.json, which port/test/simGolden.test.ts replays. --selfcheck compares.
Drawing, sound and speech calls are stubbed. No game bytes are embedded.
"""
import hashlib
import importlib.util
import json
import os
import random
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))


def load(name):
    spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, name + ".py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


rc = load("removal_callees")
bp = load("build_progress_vectors")
GOLDEN = os.path.join(HERE, "golden", "match_queue.json")
SEED, START = 831, 1000
WEAPONS = range(0x22, 0x34)
SMALL = {0x2B, 0x2C, 0x2E, 0x2F, 0x30, 0x33}                       # footprint 1: stands on a tower
WORD, HEAD, WANT, POWER = 0x237FF04, 0x237FF0E, 0x237FF12, 0x237FF0C
RANGE_POWER, GRAVITY, CAP, IS_CPU = 0x2399CFE, 0x239996C, 0x237F497, 0x237F498
SINE_PTR, SINE = 0x2385498, 0x2600000
VIEW_PTR, VIEW = 0x2191FF8, 0x2610000                              # camera, read for the sound distance
CASTLE = 0x237F478                                                 # col, row (signed bytes), height word
ROT, B, C, GROUND = 0x237F486, 10, 6, 777


class Machine(bp.Machine):
    STUBS = {**bp.Machine.STUBS, 0x44F2A0: 3, 0x439350: 3, 0x43F020: 1, 0x4A4090: 1, 0x43F220: 1, 0x4A4820: 2,
             0x44A8B0: 2, 0x4A4380: 4}

    def __init__(self, exe):
        super().__init__(exe)
        self.uc.mem_write(0x401A88, b"\xeb\x96")                   # collision: only the test for the edge of the world
        self.tangents()
        self.u32(VIEW_PTR, VIEW)

    def tangents(self):
        """Sine table as the game builds it (shotPhysics.ts), then the game's own loop for the tangent table."""
        import math
        table = [math.floor(4096 * math.sin(2 * math.pi * i / 4096) + 0.5) for i in range(4096)]
        self.w(SINE, struct.pack("<4096h", *table))
        self.u32(SINE_PTR, SINE)
        self.uc.reg_write(self.x86.UC_X86_REG_ESP, self.STOP + 0x10000)
        self.uc.emu_start(0x411F20, 0x411F72)

    def scene(self, rot, col=3, row=5):
        self.reset()
        self.w(0x2384C60, b"\0" * 0x800)                           # wind table
        self.w(0x2399868, b"\0" * 8)
        self.w(GRAVITY, struct.pack("<h", 34))
        self.w(CASTLE, struct.pack("<bbh", col, row, GROUND))
        self.w(ROT, [rot])
        self.w(CAP, [8])
        self.w(IS_CPU, [0])
        self.w(RANGE_POWER + 0x22, [99] * 20)
        for i in range(13):                                        # weapon free list 0 -> 1 -> ...
            self.w(rc.WEAPON - 2 + 36 * i, bytes([i + 1 if i < 12 else 255, 255]))
        self.w(0x237F494, b"\0")
        self.u32(bp.CLOCK, START)

    def tick(self, now):
        self.u32(bp.CLOCK, now)
        self.call(bp.PUMP)

    def records(self):
        i, out = struct.unpack("<h", self.uc.mem_read(rc.QHEAD, 2))[0], []
        while i != -1:
            raw = bytes(self.uc.mem_read(rc.QUEUE + 64 * i, 64))
            out.append((i, raw))
            i = struct.unpack_from("<h", raw, 0x12)[0]
        return out

    def place(self, typ):
        """A finished weapon through the game's own placement, one tick after START."""
        if typ in SMALL:
            assert self.call(bp.ORDER, 0, 12, B, C, 0) == 0
            for now in range(START + 1, START + 400):
                self.tick(now)
            self.u32(bp.CLOCK, START)
        assert self.call(bp.ORDER, 0, typ, B, C, 0) == 0
        self.tick(START + 1)
        head, power = self.word(HEAD), self.b(POWER)
        return [head & 0x3FF, (head >> 10) + 5, power]


def orders(m, rng):
    m.reset()
    starts = [rng.randint(0, 60) for _ in range(300)]
    for i, start in enumerate(starts):
        assert m.call(0x407660) == i
        m.u32(rc.QUEUE + 64 * i, start)
        m.call(0x407680, i)
    return {"starts": starts, "list": [i for i, _ in m.records()]}


def shot(m, rng, typ, research):
    rot, power = rng.randint(0, 3), rng.randint(1, 60)
    m.scene(rot)
    m.w(bp.RESEARCH, [research])
    fresh = m.place(typ)
    low, high = m.uc.mem_read(0x535268 + 2 * typ, 2)
    heading, elevation = rng.randint(0, 719), rng.randint(low, high)
    now = START + 1000 + rng.randint(0, 5000)
    m.w(HEAD, struct.pack("<H", elevation - 5 << 10 | heading))
    m.w(POWER, [power])
    m.w(WORD, struct.pack("<H", 0xC000))
    m.u32(bp.CLOCK, now)
    m.call(0x406C10, 0, 0)
    lines, words, balls, sample = [], [], 0, None
    for n in range(1, 111):
        m.tick(now + n)
        flying = [r for _, r in m.records() if r[0xC] == 6 and struct.unpack_from("<i", r)[0] <= now + n]
        balls = max(balls, len(flying))
        for r in flying:
            kind, den, num, x, y, z, vx, vy, vz = struct.unpack_from("<9h", r, 0x14)
            line = [n, kind + 0x22, x, y, z, vx, vy, vz, num, den]
            if sample is None:
                sample = line
            lines.append(",".join(map(str, line)))
        words.append(m.word(WORD))
    return {"type": typ, "rot": rot, "research": research, "power": power, "heading": heading, "elevation": elevation,
            "clock": now, "fresh": fresh, "first": sample, "lines": len(lines), "balls": balls,
            "sha256": hashlib.sha256(";".join(lines).encode()).hexdigest(),
            "words": [[n + 1, w] for n, w in enumerate(words) if n == 0 or words[n - 1] != w]}


def frame_pass(m, rng):
    """Heading, elevation and countdown of one weapon over some ticks, as FUN_00414010 changes them."""
    m.scene(0)
    typ = 0x2B                                                     # the widest elevation range
    m.place(typ)
    a, b = rng.randint(0, 719), rng.randint(0, 719)
    e, f, count = rng.randint(5, 65), rng.randint(5, 65), rng.randint(0, 30)
    m.w(HEAD, struct.pack("<H", e - 5 << 10 | a))
    m.w(WANT, struct.pack("<H", f - 5 << 10 | b))
    m.w(WORD, struct.pack("<H", 0x8000 | count))
    states = []
    ebp = m.STOP + 0x10000
    for _ in range(40):
        m.w(ebp - 0x25, struct.pack("<Bi", 0, 0))
        m.uc.reg_write(m.x86.UC_X86_REG_EBP, ebp)
        m.uc.reg_write(m.x86.UC_X86_REG_ESP, ebp - 0x200)
        m.uc.emu_start(0x41433E, 0x41441A)
        m.call(0x423F10, 0, 0)
        head, word = m.word(HEAD), m.word(WORD)
        states.append([head & 0x3FF, (head >> 10) + 5, word >> 14, word & 0xFFF])
    return {"from": [a, e, count], "want": [b, f], "states": states}


def repair(m, exe, typ, damage):
    size = exe.read(rc.SIZE + typ, 1)[0]
    full = exe.read(bp.FULL + typ, 1)[0]
    m.scene(0)
    m.cell(0, 0, typ, B, C, size)
    m.w(rc.CELL + 4, [full - damage])
    m.w(rc.CELL + 2, struct.pack("<H", 0x2000))
    m.u32(bp.CLOCK, START)
    assert m.call(0x406AF0, 0, 0, damage) == 0
    assert m.call(0x406AF0, 0, 0, damage) == 1                     # refused while it runs
    gains, last = [], full - damage
    for n in range(1, 16 * damage + 40):
        m.tick(START + n)
        dur = m.b(rc.CELL + 4)
        if dur != last:
            gains.append(n)
            last = dur
        if m.word(rc.QHEAD) == 0xFFFF:
            break
    assert last == full and m.word(rc.CELL + 2) == 0x2000
    return {"type": typ, "damage": damage, "gains": gains, "end": n}


def remove(m, exe, typ, weapon):
    size = exe.read(rc.SIZE + typ, 1)[0]
    m.scene(0)
    m.cell(0, 0, typ, B, C, size)
    if weapon:
        m.weapon(0, 0, weapon, B, C, exe.read(rc.SIZE + weapon, 1)[0])
    kind = weapon if weapon and typ == 0x20 else typ
    m.u32(bp.CLOCK, START)
    assert m.call(0x4070C0, 0, kind, 0) == 0 and m.call(0x4070C0, 0, kind, 0) == 1
    m.tick(START)
    assert m.b(0x237F48C) == 0
    m.tick(START + 1)
    ruins = 0 if m.b(0x237F491) == 255 else 1
    return {"type": typ, "weapon": weapon, "torn": kind, "cell": m.b(0x237F48C) != 255, "weaponLeft": m.b(0x237F493) != 255,
            "ruins": len(m.calls(0x413920)), "queue": m.word(rc.QHEAD) != 0xFFFF} | ({} if ruins == 0 else {"ruinList": 1})


def generate(exe):
    m, rng = Machine(exe), random.Random(SEED)
    out = {"order": [orders(m, rng) for _ in range(5)], "place": [], "shots": [], "aim": [], "repair": [], "remove": []}
    for typ in WEAPONS:
        for rot in range(4):
            col, row = rng.randint(-20, 20), rng.randint(-20, 20)
            m.scene(rot, col, row)
            out["place"].append({"type": typ, "rot": rot, "col": col, "row": row, "want": m.place(typ)})
        for research in (0, 4, 0, 4):
            out["shots"].append(shot(m, rng, typ, research))
    out["aim"] = [frame_pass(m, rng) for _ in range(60)]
    for typ in [t for t in range(0x21) if t not in (0x0E, 0x10, 0x17, 0x1E)]:
        full = exe.read(bp.FULL + typ, 1)[0]
        for damage in {1, full // 3, full - 1}:
            out["repair"].append(repair(m, exe, typ, damage))
    for typ, weapon in ((0x12, 0), (0x0C, 0), (0x0C, 0x2E), (0x20, 0x26), (0x1C, 0), (0x18, 0)):
        out["remove"].append(remove(m, exe, typ, weapon))
    return out


def dump(data):
    line = lambda x: json.dumps(x, separators=(",", ":"))
    return "{" + ",\n".join('"%s":[\n%s\n]' % (k, ",\n".join(map(line, v))) for k, v in data.items()) + "}\n"


def main(argv):
    paths = [a for a in argv if not a.startswith("--")]
    exe = rc.Exe(paths[0] if paths else os.path.join(HERE, "..", "extracted", "exe", "Ballerburg.exe"))
    try:
        import unicorn  # noqa: F401
    except ImportError:
        print("emulation NOT run: pip install unicorn")
        return 1
    data = generate(exe)
    print(", ".join("%s %d" % (k, len(v)) for k, v in data.items()))
    print("%d ball ticks, most balls at once %d" % (
        sum(s["lines"] for s in data["shots"]), max(s["balls"] for s in data["shots"])))
    if "--write" in argv:
        with open(GOLDEN, "w") as f:
            f.write(dump(data))
        print("wrote", os.path.relpath(GOLDEN))
    if "--selfcheck" in argv:
        with open(GOLDEN) as f:
            assert f.read() == dump(data), "tools_src/golden/match_queue.json differs from the original code"
        assert [len(v) for v in data.values()] == [5, 72, 72, 60, len(data["repair"]), 6]
        print("selfcheck ok: the golden file equals the emulated original")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
