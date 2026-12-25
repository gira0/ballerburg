#!/usr/bin/env python3
"""Golden vectors for the tutorials (P8.5o): the original step checker 0x421380 run in an emulator.

Usage: python3 -I tools_src/tutorial_vectors.py [--write | --selfcheck] [EXE]      (needs `pip install unicorn`)

Runs the original functions of the user's own EXE on made-up states:
  steps   one check for every tutorial and step 0..11: nothing done, each condition just missed and just met, random
          states, and no enemy palace left; 0x421380 with 0x4210e0, 0x4212d0, 0x418c20, 0x41f420, 0x41efb0, 0x4a02d0
  hints   whole runs tick by tick with made-up hint delays (written over 0x536560), plus the first hint of the main loop
          (0x40e1c3..0x40e200): every clip and every help card with its tick
The card (0x498cc0) and the speech (0x4658b0) are stubbed and recorded.
--write stores tools_src/golden/tutorial.json, which port/test/tutorial.test.ts replays. --selfcheck compares.
No game bytes are embedded.
"""
import importlib.util
import json
import os
import random
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location("match_queue_vectors", os.path.join(HERE, "match_queue_vectors.py"))
mq = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(mq)
rc = mq.rc

GOLDEN = os.path.join(HERE, "golden", "tutorial.json")
SEED = 421380
CHECK, FRAME, FRAME_END = 0x421380, 0x40E1C3, 0x40E203
CARD, SPEECH = 0x498CC0, 0x4658B0
STRIDE, DELAYS = 0x160C, 0x536560
MODE, TUTORIAL, STEP, CLOCK, SPOKEN = 0x2378C75, 0x2378C76, 0x2378C78, 0x2378C54, 0x2378C46
SINCE, REPEATS, CAMERA, VIEW, BUY, SLOT = 0x2378FC4, 0x2378FC9, 0x2378FC2, 0x239B377, 0x23A383F, 0x23A3838
RESEARCH, SPELLS = 0x237F42C, 0x237F430
DEEDS = {"helpRead": 0x2378FCB, "buildingClicked": 0x2378FC7, "mapClicked": 0x2378FC8, "castleByMap": 0x2378FC6,
         "weaponChosen": 0x2378FCA, "fired": 0x2378FCC, "cast": 0x2378FCD, "hitView": 0x2378CAA}
ENEMIES = {1: [2], 2: [3], 3: [1, 2, 3]}
PALACE, WINDMILL = 0x1D, 0x19
GROUP = 0x536520


class Machine(mq.Machine):
    STUBS = {**mq.Machine.STUBS, SPEECH: 1}

    def __init__(self, exe):
        super().__init__(exe)
        self.group = exe.read(GROUP, 0x30)

    def load(self, s):
        """A made-up state: the sides' castles and the bytes the checker reads."""
        self.reset()
        self.w(MODE, [6])
        self.w(TUTORIAL, [s["tutorial"]])
        self.w(STEP, [s["step"]])
        for side, castle in s["sides"].items():
            o = int(side) * STRIDE
            col, row, rot = castle["start"]
            self.w(0x237F478 + o, struct.pack("<bbh4h", col, row, 0, *box(col, row, rot)))
            self.w(0x237F486 + o, [rot])
            for typ, n in castle["finished"].items():
                self.w(0x237F4B6 + o + 2 * self.group[int(typ)], [n])
            cells = castle["cells"]
            self.w(0x237F48C + o, [0 if cells else 255])
            for i, (typ, b, c) in enumerate(cells):
                self.w(0x237F4ED + o + 12 * i, [i + 1 if i < len(cells) - 1 else 255])
                self.w(0x237F4EE + o + 12 * i, struct.pack("<H", typ << 10 | c << 5 | b))
            weapons = castle["weapons"]
            self.w(0x237F493 + o, [0 if weapons else 255])
            for i, (typ, b, c) in enumerate(weapons):
                self.w(0x237FF01 + o + 36 * i, [i + 1 if i < len(weapons) - 1 else 255])
                self.w(0x237FF02 + o + 36 * i, struct.pack("<H", typ << 10 | c << 5 | b))
        for name, addr in DEEDS.items():
            self.w(addr, [s["deeds"][name]])
        self.u32(RESEARCH, s["research"])
        self.u32(SPELLS, s["spells"])
        self.w(CAMERA, struct.pack("<h", s["camera"]))
        self.w(0x237FF12 + 36 * s["slot"], struct.pack("<H", s["want"]))
        self.w(SLOT, [s["slot"]])
        self.w(VIEW, [s["view"]])
        self.w(BUY, [s["buy"]])

    def said(self):
        """The cards and clips of the calls since the last look."""
        out = []
        for addr, *args in self.log:
            if addr == CARD and args[0] == 0x0B:                  # other views are no card (step 0 goes to view 2)
                out.append(["card"])
            elif addr == SPEECH:
                out.append(["clip", args[0]])
        self.log = []
        return out

    def check(self, s):
        self.load(s)
        self.w(SINCE, struct.pack("<h", 0))
        self.w(REPEATS, [3])                                        # no repeats in a single check
        self.u32(CLOCK, 160)
        self.log = []
        self.call(CHECK)
        return {"step": self.b(STEP), "deeds": {n: self.b(a) for n, a in DEEDS.items()}, "said": self.said()}

    def frame(self):
        """The part of the main loop that says the first hint, once per level."""
        self.uc.reg_write(self.x86.UC_X86_REG_ESP, self.STOP + 0x10000)
        self.uc.reg_write(self.x86.UC_X86_REG_EAX, self.u(CLOCK))
        self.uc.emu_start(FRAME, FRAME_END)

    def u(self, addr):
        return struct.unpack("<I", self.uc.mem_read(addr, 4))[0]


def box(col, row, rot):
    x, z = col * 1024, -row * 1024
    return [(x, x + 0x2000, z - 0x1800, z - 1), (x - 0x1800, x - 1, z - 0x2000, z - 1),
            (x - 0x2000, x - 1, z, z + 0x17FF), (x, x + 0x17FF, z, z + 0x1FFF)][rot]


def start(rng):
    return [rng.randint(-23, 23), rng.randint(-23, 23), rng.randrange(4)]


def fresh(rng, tutorial, step):
    """Nothing done yet: every palace stands, and the windmill and catapult of the first tutorial."""
    sides = {str(p): {"start": start(rng), "finished": {}, "cells": [], "weapons": []} for p in range(4)}
    for p in ENEMIES[tutorial]:
        sides[str(p)]["finished"][str(PALACE)] = 1
    if tutorial == 1:
        sides["2"]["finished"][str(WINDMILL)] = 1
        sides["2"]["cells"] = [[PALACE, 8, 8], [WINDMILL, rng.randrange(20), rng.randrange(28)]]
        sides["2"]["weapons"] = [[0x22, 2, 2]]
    sides["0"]["finished"].update({"18": 5, "0": 4})
    sides["0"]["weapons"] = [[0x2E, rng.randrange(20), rng.randrange(28)], [0x22, rng.randrange(20), rng.randrange(28)]]
    return {"tutorial": tutorial, "step": step, "sides": sides, "deeds": dict.fromkeys(DEEDS, 0), "research": 0,
            "spells": 1, "camera": rng.randrange(360), "want": rng.randrange(720), "slot": rng.randrange(2),
            "view": 2, "buy": 0}


def variants(tutorial, step):
    """(missed..., met) as lists of changes to a fresh state, in the order they are applied."""
    def put(key, value):
        return lambda s: s.__setitem__(key, value)

    def deed(**kw):
        return lambda s: s["deeds"].update(kw)

    def fin(side, typ, n):
        return lambda s: s["sides"][str(side)]["finished"].__setitem__(str(typ), n)

    def gun(side, *types):
        return lambda s: s["sides"][str(side)].__setitem__("weapons", [[t, 3 * i, 3] for i, t in enumerate(types)])

    table = {
        1: [([], deed(helpRead=1)), ([], None), ([deed(buildingClicked=1)], deed(mapClicked=1)),
            ([put("view", 2), put("view", 6)], put("view", 4)), ([], None),
            ([deed(hitView=1), deed(fired=3), deed(fired=4), deed(fired=2)], deed(fired=1)),
            ([fin(2, WINDMILL, 2)], fin(2, WINDMILL, 0)), ([], deed(weaponChosen=1)),
            ([deed(castleByMap=1), put("view", 4)], put("view", 2)),
            ([gun(2, 0x22, 0x22), gun(2, 0x22)], gun(2, 0x2E))],
        2: [([put("buy", 0x0B)], put("buy", 0x0C)), ([fin(3, 0x14, 1)], fin(0, 0x14, 1)),
            ([fin(0, 0x12, 5)], fin(0, 0x12, 6)), ([fin(0, 0x0C, 9), fin(0, 0, 4)], fin(0, 0, 5)),
            ([put("buy", 0x0C)], put("buy", 0x0B)), ([gun(0, 0x2E), gun(3, 0x22)], gun(0, 0x22)),
            ([fin(3, 0x16, 1)], fin(0, 0x16, 1)), ([gun(0, 0x22)], gun(0, 0x2E)),
            ([gun(0, 0x2E), fin(0, 0x15, 1)], gun(0, 0x34)), ([deed(fired=1), deed(fired=5)], deed(fired=2))],
        3: [([fin(1, 0x1A, 1)], fin(0, 0x1A, 1)), ([put("research", 0x12000)], put("research", 0x400)),
            ([deed(fired=4)], deed(fired=3)), ([put("research", 0x2400)], put("research", 0x10400)),
            ([put("research", 0x10400)], put("research", 0x2000)), ([deed(fired=3)], deed(fired=4)),
            ([fin(1, 0x1B, 1)], fin(0, 0x1B, 1)), ([deed(cast=0x73)], deed(cast=0x70)),
            ([put("spells", 4), put("spells", 0x40)], put("spells", 0x20)), ([deed(cast=0x70)], deed(cast=0x73))],
    }
    return table[tutorial][step] if step < 10 else ([deed(helpRead=1), deed(fired=2), put("view", 4)], None)


def ways(m, s):
    """What the original makes of the two geometry conditions, found by trying every camera or wanted heading."""
    key, size = ("camera", 360) if s["step"] == 1 else ("want", 720)
    m.load(s)
    met = []
    for v in range(size):
        m.w(STEP, [s["step"]])
        if key == "camera":
            m.w(CAMERA, struct.pack("<h", v))
        else:
            m.w(0x237FF12 + 36 * s["slot"], struct.pack("<H", v))
        m.log = []
        m.call(CHECK)
        if m.b(STEP) != s["step"]:
            met.append(v)
    return key, met


def steps(m, rng):
    out = []

    def add(s):
        out.append([s, m.check(s)])

    for tutorial in (1, 2, 3):
        for step in range(12):
            add(fresh(rng, tutorial, step))
            if step < 11:
                missed, met = variants(tutorial, step)
                s = fresh(rng, tutorial, step)
                for change in missed + ([met] if met else []):
                    s = json.loads(json.dumps(s))
                    change(s)
                    add(s)
            for gone in range(1, len(ENEMIES[tutorial]) + 1):      # the enemies' palaces go one by one
                s = fresh(rng, tutorial, step)
                for p in ENEMIES[tutorial][:gone]:
                    s["sides"][str(p)]["finished"][str(PALACE)] = 0
                add(s)
    # Camera and aim: just outside and just inside both ends of the range the original takes, in random places.
    for step, size in ((1, 360), (4, 720)):
        for n in range(40):
            s = fresh(rng, 1, step)
            key, met = ways(m, s)
            if not met:
                continue
            inside = set(met)
            edges = [v for v in met if (v - 1) % size not in inside or (v + 1) % size not in inside]
            for v in sorted({(e + d) % size for e in edges for d in (-1, 0, 1)}):
                add(dict(json.loads(json.dumps(s)), **{key: v}))
    # Step 4 without a windmill goes to 7, also with one that is not finished. The aim is then made of what lies past the
    # list (all zero here), so it is left unmet.
    for n in range(4):
        s = fresh(rng, 1, 4)
        s["sides"]["2"]["finished"][str(WINDMILL)] = 0
        if n % 2:
            s["sides"]["2"]["cells"] = [[PALACE, 8, 8]]
        add(s)
    # Random states.
    for n in range(300):
        tutorial, step = rng.randint(1, 3), rng.randrange(12)
        s = fresh(rng, tutorial, step)
        for p in range(4):
            for typ in (PALACE, WINDMILL, 0, 0x12, 0x14, 0x16, 0x1A, 0x1B):
                if rng.random() < 0.5:
                    s["sides"][str(p)]["finished"][str(typ)] = rng.randrange(8)
            s["sides"][str(p)]["weapons"] = [[rng.choice([0x22, 0x24, 0x26, 0x2E, 0x34]), rng.randrange(20),
                                              rng.randrange(28)] for _ in range(rng.randint(1, 3))]
        s["slot"] = rng.randrange(len(s["sides"]["0"]["weapons"]))
        if step == 4 and s["sides"]["2"]["finished"].get(str(WINDMILL), 0) == 0:
            s["sides"]["2"]["finished"][str(WINDMILL)] = 1
        for name in DEEDS:
            s["deeds"][name] = rng.choice([0x70, 0x73, 0]) if name == "cast" else \
                rng.randrange(6) if name == "fired" else rng.randrange(2)
        s["research"] = rng.choice([0, 0x400, 0x2000, 0x10000]) | rng.choice([0, 0x400, 0x2000])
        s["spells"] = rng.choice([1, 0x21, 0x41])
        s["view"] = rng.choice([2, 4, 6])
        s["buy"] = rng.choice([0, 0x0B, 0x0C])
        add(s)
    return out


def hints(m, rng):
    """Runs of one tutorial: the state is changed at given ticks, everything else is the game's."""
    out = []
    scripts = []
    for tutorial in (1, 2, 3):
        for step in range(11):                                       # every step's row of delays
            s = fresh(rng, tutorial, step)
            scripts.append((s, [], 40 * 16))
        # Nothing done for a while, then step 0 is done, then the battle is won.
        first = {1: [["deeds", "helpRead", 1]], 2: [["top", "buy", 0x0C]], 3: [["finished", "0", "26", 1]]}[tutorial]
        won = [["finished", str(p), str(PALACE), 0] for p in ENEMIES[tutorial]]
        scripts.append((fresh(rng, tutorial, 0), [[33 * 16 + 3, *c] for c in first] + [[70 * 16 + 5, *c] for c in won], 80 * 16))
        scripts.append((fresh(rng, tutorial, 0), [[5, *c] for c in first], 90))   # step 0 done before the first hint
        scripts.append((fresh(rng, tutorial, 0), [[5, *c] for c in won], 90))     # won before the first hint
    for script, changes, ticks in scripts:
        delays = []
        for _ in range(3 * 44):
            delays.append(rng.randint(1, 4))
        for i in range(0, len(delays), 4):                           # rising within a step
            delays[i:i + 3] = [delays[i], delays[i] + delays[i + 1], delays[i] + delays[i + 1] + delays[i + 2]]
        s = json.loads(json.dumps(script))
        m.load(s)
        m.w(DELAYS, struct.pack("<132h", *delays))
        m.w(SINCE, struct.pack("<h", 0))
        m.w(REPEATS, [0])
        m.w(SPOKEN, [0])
        m.w(0x2378C7C, b"\0\0\0\0")
        m.log = []
        heard = []
        for tick in range(ticks):
            for at, kind, *args in changes:
                if at != tick:
                    continue
                if kind == "deeds":
                    m.w(DEEDS[args[0]], [args[1]])
                elif kind == "top":
                    m.w(BUY, [args[1]])
                else:
                    m.w(0x237F4B6 + int(args[0]) * STRIDE + 2 * m.group[int(args[1])], [args[2]])
            m.u32(CLOCK, tick)
            if tick & 15 == 0:
                m.call(CHECK)
            m.u32(CLOCK, tick + 1)
            m.frame()
            heard += [[tick, *e] for e in m.said()]
        out.append({"state": script, "delays": delays, "changes": changes, "ticks": ticks, "heard": heard})
    return out


def generate(exe):
    m = Machine(exe)
    m.uc.mem_write(0x4A8210, b"\xc3")                              # sound call of the frame
    rng = random.Random(SEED)
    return {"seed": SEED, "steps": steps(m, rng), "hints": hints(m, rng)}


def dumps(data):
    row = lambda v: json.dumps(v, separators=(",", ":"))
    return '{"seed":%d,\n"steps":[\n%s\n],\n"hints":[\n%s\n]}\n' % (
        data["seed"], ",\n".join(map(row, data["steps"])), ",\n".join(map(row, data["hints"])))


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    exe = rc.Exe(args[0] if args else os.path.join(HERE, "..", "extracted", "exe", "Ballerburg.exe"))
    text = dumps(generate(exe))
    if "--write" in sys.argv:
        with open(GOLDEN, "w") as f:
            f.write(text)
    data = json.loads(text)
    if "--selfcheck" in sys.argv:
        with open(GOLDEN) as f:
            assert f.read() == text, "golden file differs from a fresh run"
    seen = {(s["tutorial"], s["step"]) for s, _ in data["steps"]}
    assert len(seen) == 36 and len(data["steps"]) > 600 and len(data["hints"]) == 42
    moved = {(s["tutorial"], s["step"]) for s, r in data["steps"] if r["step"] != s["step"]}
    missed = {(s["tutorial"], s["step"]) for s, r in data["steps"] if r["step"] == s["step"]}
    assert {(t, n) for t in (1, 2, 3) for n in range(10)} <= moved and len(missed) == 36
    print("%d single checks over %d of 36 steps, %d runs with %d clips and cards; %d bytes" % (
        len(data["steps"]), len(seen), len(data["hints"]), sum(len(h["heard"]) for h in data["hints"]), len(text)))


if __name__ == "__main__":
    main()
