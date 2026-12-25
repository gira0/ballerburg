#!/usr/bin/env python3
"""Golden vectors for the four buy lists of the battle screen (P8.4fq): rows, locks, texts and preview places of the original.

Usage: python3 -I tools_src/build_window_vectors.py [--write | --selfcheck] [EXE]      (needs `pip install unicorn`)

Reads from the user's own EXE and runs 0x483460, which fills a list, in an emulator on made-up castles:
  texts     number of the texts per row (0x52afba) and what the row costs (0x52aac2), pages 0x0b, 0x0c, 0x0f, 0x10
  cases     castles (gold, buildings, research, spells, level rules, clock) with the rows that stay and whether they are locked
  places    x, y, z and lean of the previews at 1024 wide: 0x51d8c0 buildings, 0x51e580 weapons, 0x51ed60 book, 0x51ef10 research,
            0x51f690 chest; kinds of the research previews (0x51eba0) and signs of the spells (0x51ec68)
--write stores tools_src/golden/build_window.json, which port/test/buildMenu.test.ts replays. --selfcheck compares.
No game bytes, texts or pictures are embedded; the castles are invented here.
"""
import json
import os
import random
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import ui_layout as ui  # noqa: E402
from unicorn import UC_HOOK_CODE  # noqa: E402

GOLDEN = os.path.join(HERE, "golden", "build_window.json")
SEED, CASES = 84, 60
PAGES = {"weapons": 0x0B, "buildings": 0x0C, "magic": 0x0F, "research": 0x10}
FILL, INDEX = 0x483460, 0x484CF0                              # fills the list of the page; finds where each page starts
COUNT, COUNT_WEAPONS = 0x4210E0, 0x4212D0                     # (player, type, with those being built), (player, type)
LEAVE, SELECT = 0x498C70, 0x488360                            # what follows: closes an empty list, moves the selection
PAGE, ROW_COUNT, ROWS, OPEN = 0x23A383F, 0x23A383A, 0x239BD80, 0x23A3800
START, TEXT, RECORD = 0x239BDA0, 0x52AFBA, 0x52AAC0
CLOCK, PLAYER, LEVEL = 0x2378C54, 0x2378C6C, 0x2378C77
GOLD, ACCOUNT, RESEARCH, KNOWN, QUEEN, RESEARCHING, LEARNING = (
    0x237F420, 0x237F428, 0x237F42C, 0x237F430, 0x237F488, 0x237F49E, 0x237F4A0)
MAY_RESEARCH, MAY_ARM, MAY_BUILD, MOST_FARMS, WALL_MINUTES, MAGIC_START = (
    0x2399934, 0x239994C, 0x23999B4, 0x239997B, 0x239997C, 0x2399980)
COUNTED = (0x11, 0x12, 0x14, 0x15, 0x16, 0x19)
SPELL_BITS = 0xF37F                                           # the thirteen spells that a match can have
WIDE = 2                                                      # number of the 1024 x 768 mode in the tables


class Lists:
    def __init__(self, exe):
        self.e = ui.Emu(exe, 1024)
        self.case = None
        for a in (COUNT, COUNT_WEAPONS):
            self.e.u.hook_add(UC_HOOK_CODE, self.count, None, a, a)
        for a in (LEAVE, SELECT):
            self.e.u.hook_add(UC_HOOK_CODE, lambda *_: self.e.ret(), None, a, a)
        self.e.call(INDEX)

    def count(self, u, addr, size, _):
        kind = self.e.arg(1)
        if addr == COUNT_WEAPONS:
            return self.e.ret(self.case["zeppelins"])
        done, building = self.case["counts"][str(kind)]
        self.e.ret(done + (building if self.e.arg(2) else 0))

    def read(self, form, a):
        return struct.unpack(form, self.e.u.mem_read(a, struct.calcsize(form)))

    def texts(self, page):
        n, first = self.read("<B", 0x2219008 + page)[0], self.read("<h", START + 2 * page)[0]
        ids = self.read("<%dh" % n, TEXT + 2 * first)
        return [[t, self.read("<B", RECORD + 2 + 4 * t)[0]] for t in ids]

    def run(self, case):
        self.case = case
        put = lambda form, a, v: self.e.u.mem_write(a, struct.pack(form, v))
        for a, k in ((GOLD, "gold"), (ACCOUNT, "account"), (RESEARCH, "research"), (KNOWN, "known"), (MAY_RESEARCH, "mayResearch"),
                     (MAY_ARM, "mayArm"), (MAY_BUILD, "mayBuild"), (CLOCK, "clock")):
            put("<I", a, case[k])
        for a, k in ((RESEARCHING, "researching"), (LEARNING, "learning")):
            put("<H", a, case[k])
        for a, k in ((QUEEN, "queen"), (MOST_FARMS, "mostFarms"), (WALL_MINUTES, "wallMinutes"), (MAGIC_START, "magicStart")):
            put("<B", a, case[k])
        put("<I", PLAYER, 0)
        put("<B", LEVEL, 0)
        put("<B", PAGE, PAGES[case["page"]])
        self.e.call(FILL, 1)
        if self.e.errors:
            raise RuntimeError("%s: %s" % (case, self.e.errors))
        rows = self.read("<%dB" % self.read("<B", ROW_COUNT)[0], ROWS)
        return [[r, self.read("<B", OPEN + r)[0] == 0] for r in rows]


def castle(rng, page, n):
    some = lambda bits: rng.choice([0xFFFFFFFF, rng.getrandbits(32) | rng.getrandbits(32), rng.getrandbits(32)]) & bits
    researching = rng.choice([0, 0, 0, 40]) if page == "research" else 0
    known = 0
    for bit in rng.sample([b for b in range(16) if SPELL_BITS >> b & 1], rng.randrange(6)):
        known |= 1 << bit
    research = some(0xFFFFFFFF)
    for bit in (17, 18, 19):                                  # Waffenausbau I to IV can only be known in this order
        if not research >> bit - 1 & 1:
            research &= ~(1 << bit)
    return {
        "page": page, "gold": rng.choice([0, 260, 499, 700, 1300, 9000]), "account": rng.choice([0, 0, 200]),
        "research": research, "known": known, "queen": rng.randrange(4), "researching": researching,
        "learning": rng.choice([0, 0, 25]), "mayResearch": some(0xFFFFFFFF), "mayArm": some(0xFFFFFFFF), "mayBuild": some(0xFFFFFFFF),
        "mostFarms": rng.randrange(1, 6), "wallMinutes": rng.choice([1, 5, 240]), "magicStart": rng.choice([0, 0, 6]),
        "clock": rng.choice([16 * 30, 16 * 60, 16 * 61, 16 * 300, 16 * 301, 16 * 5000]), "zeppelins": rng.choice([0, 0, 1]),
        "counts": {str(t): [rng.choice([0, 1, 1, 2]) if n % 3 else 1, rng.choice([0, 0, 1])] for t in COUNTED},
    }


def places(lists):
    spot = lambda a: [round(v, 4) for v in lists.read("<4f", a)]
    e = lists.read
    return {
        "buildings": {str(t): spot(0x51D8C0 + 16 * (t + 34 * WIDE)) for t in [*range(16), *range(18, 23), *range(24, 29)]},
        "weapons": {str(t): spot(0x51E580 + 16 * (t - 0x22 + 21 * WIDE)) for t in [*range(0x22, 0x27), *range(0x2B, 0x35)]},
        "bookAlone": spot(0x51ED60 + 32 * WIDE), "book": spot(0x51ED70 + 32 * WIDE), "chest": spot(0x51F690 + 16 * WIDE),
        "research": {str(i): [*e("<2i", 0x51EBA0 + 8 * i), spot(0x51EF10 + 16 * (i - 0x5A + 20 * WIDE))]
                     for i in range(0x5A, 0x6E) if i != 0x61},
        "signs": list(e("<16i", 0x51EC68 + 4 * 0x6E)),
    }


def collect(exe):
    lists, rng = Lists(exe), random.Random(SEED)
    cases = []
    for page in PAGES:
        for n in range(CASES):
            case = castle(rng, page, n)
            cases.append({**case, "rows": lists.run(case)})
    data = {"texts": {p: lists.texts(n) for p, n in PAGES.items()}, "cases": cases, "places": places(lists)}
    return json.loads(json.dumps(data))


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    data = collect(ui.Exe(args[0] if args else os.path.join(HERE, "..", "extracted", "exe", "Ballerburg.exe")))
    rows = [r for c in data["cases"] for r in c["rows"]]
    n = {"cases": len(data["cases"]), "rows": len(rows), "locked": sum(r[1] for r in rows),
         "texts": {p: len(t) for p, t in data["texts"].items()}}
    if "--write" in sys.argv:
        with open(GOLDEN, "w") as f:
            json.dump(data, f, separators=(",", ":"))
            f.write("\n")
    elif "--selfcheck" in sys.argv:
        with open(GOLDEN) as f:
            assert data == json.load(f), "the EXE gives other values than %s" % GOLDEN
        assert n["cases"] == 4 * CASES and n["texts"] == {"weapons": 16, "buildings": 15, "magic": 18, "research": 20}, n
        print("selfcheck ok: %s" % n)
        return
    print(n)


if __name__ == "__main__":
    main()
