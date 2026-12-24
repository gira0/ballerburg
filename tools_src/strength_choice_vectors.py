#!/usr/bin/env python3
"""Golden vectors for whom a computer castle attacks among two to four castles (P8.3qf): the original samples and chooses.

Usage: python3 -I tools_src/strength_choice_vectors.py [--write | --selfcheck] [EXE]      (needs `pip install unicorn`)

Plays short matches of made-up castles (fixed seed, no game data) in an emulator with the user's own Ballerburg.exe:
  0x4156f6..0x415766  on every tick: when a sample of all castles is taken, with 0x417770 (strength of one castle) and
                      0x417e30 (at 50 samples every two become one, and samples come half as often)
  0x41f780            now and then: the choice of the opponent, which reads the newest sample
Between the ticks gold, people, damage, shots, hits, research, magic and palaces change. Nothing of the game is replaced.
--write stores inputs and choices in tools_src/golden/strength_choice.json, which port/test/strength.test.ts replays.
--selfcheck runs everything again and compares with that file.
"""
import importlib.util
import json
import os
import random
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location("cpu_planner_vectors", os.path.join(HERE, "cpu_planner_vectors.py"))
pv = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(pv)
rc = pv.rc

GOLDEN = os.path.join(HERE, "golden", "strength_choice.json")
SEED, CASTLES, MATCHES = 0x8360, 24, 30
TICKS, LONG = 900, 3300                    # past the first halving (tick 789), and past the third (tick 3141)
SAMPLING, SAMPLED, CHOOSE = 0x4156F6, 0x415766, 0x41F780
STRIDE, RECORD = rc.STRIDE, pv.RECORD
PACE, SAMPLE, NEWEST = 0x2378C80, 0x2378C81, 0x23807C2
OPPONENT, ENEMIES, TEAM, DEFEAT, PALACES = 0x237F4B3, 0x237F4B4, 0x2380A1C, 0x2380A1D, 0x237F4B6
FIELDS = {"gold": (0x237F420, "i"), "people": (0x237F4A8, "h"), "damage": (0x23809F0, "i"), "research": (0x23809FC, "i"),
          "magic": (0x2380A00, "i"), "shots": (0x23809EA, "H"), "hits": (0x23809EC, "H")}
PALACE = 0x1D


class Machine(pv.Machine):
    def sample(self, tick):
        """The part of the frame pass 0x414010 that takes the samples."""
        self.u32(pv.TICK, tick)
        frame = self.STOP + 0x10000
        self.uc.reg_write(self.x86.UC_X86_REG_EBP, frame)
        self.uc.reg_write(self.x86.UC_X86_REG_ESP, frame - 0x100)
        self.uc.emu_start(SAMPLING, SAMPLED, count=2000000)
        assert self.uc.reg_read(self.x86.UC_X86_REG_EIP) == SAMPLED

    def begin(self, m, castles, size, groups):
        self.w(0x237F400, b"\0" * (4 * STRIDE))
        for p in range(4):
            self.w(rc.GRID_CELL + p * STRIDE, b"\xff" * 0x600)
        self.w(RECORD, b"\0" * 0x144)
        for p, k in enumerate(m["castles"]):
            o = p * STRIDE
            self.castle(p, castles[k], size, groups)
            self.put(pv.INPUT["level"][0] + o, "B", m["levels"][p])
            self.w(TEAM + o, bytes([m["teams"][p], 0]))
            self.w(OPPONENT + o, bytes([p]))
            self.w(RECORD + 0x44 + p, bytes([m["attack"][p]]))
            self.w(RECORD + 0x48 + p, bytes([m["enemies"][p]]))
            for name, value in zip(FIELDS, m["start"][p]):
                self.put(FIELDS[name][0] + o, FIELDS[name][1], value)
            if m["levels"][p] == 0:
                self.w(pv.MARKS + o, b"\0" * 0xC0)                      # a person's castle has no marks (0x4082a2)
        for p, tile, value in m["corner"]:
            b, c = divmod(tile, 24)
            va = pv.MARKS + p * STRIDE + (b >> 2) * 24 + c
            self.w(va, bytes([self.b(va) | value << 2 * (b & 3)]))
        self.w(RECORD + 0x105, bytes([m["chooseMinutes"]]))
        self.w(pv.PLAYERS, struct.pack("<I", len(m["castles"])))
        for va, value in ((pv.SIDE, 0), (pv.CHAPTER, 8), (pv.FREE_MODE, 0 if m["action"] else 1), (PACE, 0), (SAMPLE, 0)):
            self.w(va, bytes([value]))

    def play(self, m, groups):
        """Applies the events in order. A choice is [tick, "choose", castle, opponent before]; its result is
        [opponent, enemies, strength of every castle as the choice reads it]."""
        events, want = iter(m["events"]), []
        event = next(events, None)
        for tick in range(m["ticks"]):
            while event is not None and event[0] == tick:
                _, what, p, value = event
                o = p * STRIDE
                if what == "choose":
                    self.w(OPPONENT + o, bytes([value]))
                    self.u32(pv.TICK, tick)
                    self.call(CHOOSE, p)
                    newest = NEWEST + 2 * self.b(SAMPLE)
                    want.append([self.b(OPPONENT + o), self.b(ENEMIES + o),
                                 [self.get(newest + q * STRIDE, "H") for q in range(len(m["castles"]))]])
                elif what == "fall":
                    self.w(PALACES + o + 2 * groups[PALACE], b"\0\0")
                    self.w(DEFEAT + o, b"\xff")
                else:
                    self.put(FIELDS[what][0] + o, FIELDS[what][1], value)
                event = next(events, None)
            self.sample(tick)
        assert event is None
        return want


def draw(rng, name):
    return {"gold": lambda: rng.choice([0, 2000, 100000, rng.randrange(4000)]), "people": lambda: rng.randrange(150),
            "damage": lambda: rng.randrange(40000), "research": lambda: rng.randrange(0, 20000, 50),
            "magic": lambda: rng.randrange(0, 9000, 50), "shots": lambda: rng.choice([0, 1, rng.randrange(400)]),
            "hits": lambda: rng.randrange(200)}[name]()


def make_match(rng, i):
    n = (3, 4, 4, 3, 2)[i % 5]
    ticks = LONG if i % 10 == 1 else TICKS
    m = {"castles": [rng.randrange(CASTLES) for _ in range(n)], "ticks": ticks, "action": i % 4 == 3,
         "levels": [0] + [rng.randint(1, 10) for _ in range(n - 1)],
         "teams": rng.choice([[0, 1, 2, 3], [0, 1, 2, 3], [0, 1, 1, 2], [0, 1, 0, 1]])[:n],
         "attack": [rng.choice([0xF, 0xF & ~(1 << p), rng.randrange(16)]) for p in range(n)],
         "enemies": [0xF & ~(1 << p) for p in range(n)], "chooseMinutes": rng.choice([0, 1, 1]),
         "start": [[draw(rng, f) if rng.random() < 0.7 else 0 for f in FIELDS] for _ in range(n)],
         "corner": [[p, b * 24 + c, rng.choice([1, 2])] for p in range(1, n) for b in range(28, 32) for c in (22, 23)
                    if rng.random() < 0.15]}
    events = []
    for tick in sorted(rng.sample(range(6, ticks), ticks // 12)):
        events.append([tick, rng.choice(list(FIELDS)), rng.randrange(n), 0])
        events[-1][3] = draw(rng, events[-1][1])
    if n > 2 and rng.random() < 0.6:
        events.append([rng.randrange(200, ticks - 100), "fall", rng.randrange(n), 0])
    first = [t for t in range(5)] + [21, 22]
    halved = [t for t in (789, 790, 805, 806, 821, 822, 1590, 1621, 1622) if t < ticks]
    for tick in first + halved + rng.sample(range(6, ticks), 25):
        p = rng.randrange(1, n)
        events.append([tick, "choose", p, p if rng.random() < 0.75 else rng.randrange(n)])
    m["events"] = sorted(events, key=lambda e: e[0])
    return m


def generate(exe):
    size, full, groups = exe.read(rc.SIZE, 0x36), exe.read(pv.FULL, 0x22), exe.read(pv.GROUPS, 0x22)
    rng, machine = random.Random(SEED), Machine(exe)
    castles = [pv.make_castle(rng, size, full, ("open", "walled", "walled")[k % 3]) for k in range(CASTLES)]
    matches = []
    for i in range(MATCHES):
        m = make_match(rng, i)
        machine.begin(m, castles, size, groups)
        m["want"] = machine.play(m, groups)
        m["pace"], m["samples"] = machine.b(PACE), machine.b(SAMPLE)
        matches.append(m)
    keep = ("cells", "weapons", "marks")
    return {"fields": list(FIELDS), "castles": [{k: c[k] for k in keep} for c in castles], "matches": matches}


def summary(data):
    s = dict.fromkeys(["choices of 2 castles", "choices of 3 castles", "choices of 4 castles", "choices in Action",
                       "choices before the first sample", "  there a corner of walls counts", "choices after a halving",
                       "opponent changed", "strongest castle not chosen (level, team, mask)", "a castle has fallen"], 0)
    for m in data["matches"]:
        asked = [e for e in m["events"] if e[1] == "choose"]
        for (tick, _, p, before), (opponent, _, strengths) in zip(asked, m["want"]):
            s["choices of %d castles" % len(m["castles"])] += 1
            s["choices in Action"] += m["action"]
            s["choices before the first sample"] += tick <= 5
            s["  there a corner of walls counts"] += tick <= 5 and any(strengths)
            s["choices after a halving"] += tick > 789
            s["opponent changed"] += opponent != before
            s["strongest castle not chosen (level, team, mask)"] += strengths[opponent] < max(strengths)
            s["a castle has fallen"] += any(e[1] == "fall" and e[0] <= tick for e in m["events"])
    return s


def main(argv):
    paths = [a for a in argv if not a.startswith("--")]
    exe = rc.Exe(paths[0] if paths else os.path.join(HERE, "..", "extracted", "exe", "Ballerburg.exe"))
    try:
        import unicorn  # noqa: F401
    except ImportError:
        print("emulation NOT run: pip install unicorn")
        return 1
    data = json.loads(json.dumps(generate(exe)))
    s = summary(data)
    for key, count in s.items():
        print("  %-50s %d" % (key, count))
    assert all(s.values()), "a case is not covered"
    total = sum(len(m["want"]) for m in data["matches"])
    if "--write" in argv:
        with open(GOLDEN, "w") as f:
            lines = lambda rows: ",\n".join(json.dumps(r, separators=(",", ":")) for r in rows)  # noqa: E731
            f.write('{"fields":%s,\n"castles":[\n%s\n],\n"matches":[\n%s\n]}\n'
                    % (json.dumps(data["fields"]), lines(data["castles"]), lines(data["matches"])))
        print("wrote", os.path.relpath(GOLDEN))
    if "--selfcheck" in argv:
        with open(GOLDEN) as f:
            assert json.load(f) == data, "tools_src/golden/strength_choice.json differs from the original code"
        print("selfcheck ok: %d choices in %d matches equal the emulated original" % (total, len(data["matches"])))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
