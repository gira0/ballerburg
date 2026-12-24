#!/usr/bin/env python3
"""Golden vectors for what the game keeps after a round (P8.5fh): 0x4290b0 runs in an emulator.

Usage: python3 -I tools_src/records_vectors.py [--write | --selfcheck] [EXE]      (needs `pip install unicorn`)

Made-up rounds of every mode go through the original code of the user's own EXE (with 0x429f40, the holders of a
record): best time and score of a mission, the nine records of both lists and the 15 medals of the player.
--write stores tools_src/golden/records.json, which port/test/records.test.ts replays. --selfcheck compares.
No game bytes are embedded.
"""
import importlib.util
import os
import random
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location("score_vectors", os.path.join(HERE, "score_vectors.py"))
sv = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(sv)
rc, mq = sv.rc, sv.mq
GOLDEN = os.path.join(HERE, "golden", "records.json")
SEED, CASES, KEEP, STRIDE = 857, 500, 0x4290B0, sv.rc.STRIDE
CHAPTER, LEVEL, ME, MODE, ENEMIES, CPU = 0x2378C75, 0x2378C76, 0x2378C6C, 0x2378CA2, 0x534E9A, 0x534E9B
SLOT, PROFILE_NAME, MASK, BEST, MEDALS = 0x2399D40, 0x2399D41, 0x2399E14, 0x2399E40, 0x239A3C0
UNITS, UNIT_POINTS, UNIT_NAME, STATS = 0x239A3EC, 0x239A46C, 0x239A4AC, 0x239A6AC
HOLDER, HOLDER_TEAM, POINTS, NAME, LEVEL_OF, SIDE, ROUND = 0x239A6D0, 0x239AB50, 0x23987F0, 0x237F3E0, 0x237F498, 0x239992C, 0x2399B08
# Per castle: key, address, struct code.
SIDE_VALUES = [("shots", 0x23809EA, "H"), ("hits", 0x23809EC, "H"), ("peopleLost", 0x23809EE, "H"), ("damage", 0x23809F0, "i"),
               ("airDamage", 0x23809F4, "i"), ("ammunition", 0x23809F8, "i"), ("magic", 0x2380A00, "i"), ("income", 0x2380A04, "i"),
               ("time", 0x2380A08, "i")]
TEAM, WON = sv.TEAM, sv.WON
CHAPTER_TIMES = [(2400, 3600), (5400, 7200), (8400, 10800), (6000, 7800)]


def near(rng, *edges, top=70000):
    """A value at or beside a threshold, or any."""
    if edges and rng.random() < 0.7:
        return max(0, rng.choice(edges) + rng.choice([-1, 0, 0, 1]))
    return rng.choice([0, rng.randrange(20), rng.randrange(top)])


def side(rng, me):
    shots = rng.choice([0, 9, 10, 20, 100, rng.randrange(400)])
    hits = rng.choice([rng.randint(0, shots), (shots * rng.choice([35, 55, 75]) + 99) // 100, shots * 35 // 100])
    return {
        "name": "p%d" % rng.randrange(100), "level": 0 if rng.random() < (0.9 if me else 0.3) else rng.randint(1, 10),
        "won": rng.random() < (0.85 if me else 0.4), "team": rng.randrange(4), "shots": shots, "hits": hits,
        "peopleLost": near(rng, 50, top=900), "damage": near(rng, 500, top=90000), "airDamage": near(rng, 1000, 2000, 3500),
        "ammunition": near(rng, 500, top=90000), "magic": near(rng, 900, 2000, 3500, 500), "income": near(rng, 500, top=90000),
        "time": near(rng, 35999, 300, 450, top=40000), "points": near(rng, 300, 600, 1000, top=3000),
    }


def make(rng):
    chapter = rng.choice([1, 2, 3, 4, 5, 6, 7, 8, 8, 8, 8])
    count = rng.choice([2, 2, 3, 4])
    me = rng.choice([0, 0, rng.randrange(count)])
    sides = [side(rng, i == me) if i < count else None for i in range(4)]
    level = rng.randint(1, 8) if chapter < 5 else rng.randint(1, 4)
    best = [rng.choice([35999, rng.randrange(100, 2000)]) for _ in range(32)]
    mask = rng.getrandbits(32)
    if chapter < 5:
        # The sum of the chapter near the gold or silver limit, this mission included.
        total = rng.choice(CHAPTER_TIMES[chapter - 1]) + rng.choice([-1, 0, 1, 500, -500])
        first = (chapter - 1) * 8
        for m in range(first, first + 8):
            best[m] = total // 8
        best[first] += total % 8
        m = first + level - 1
        if rng.random() < 0.5:
            sides[me]["time"] = best[m]
        if rng.random() < 0.15:
            best[rng.randrange(first, first + 8)] = 35999
        if rng.random() < 0.6:
            mask |= 0xFF << first
    medals = 0
    for c in range(15):
        medals |= rng.choice([0, 0, 0, 1, 2, 3]) << (2 * c)
    stats = []
    for field in range(9):
        for _ in range(2):
            stats.append(rng.choice([[10, 10, 10, 500, 500, 500, 500, 50, 35999][field], near(rng, 100, 1000, top=65535)]) & 0xFFFF)
    m = (chapter - 1) * 8 + level - 1 if chapter < 5 else 0
    return {
        "chapter": chapter, "level": level, "mode": rng.randrange(4), "enemies": rng.randint(1, 3), "cpuLevel": rng.randint(1, 10),
        "me": me, "sides": sides, "slot": rng.randrange(10), "profile": "Me%d" % rng.randrange(10), "mask": mask, "best": best,
        "medals": medals, "mission": [rng.choice([35999, near(rng, sides[me]["time"], top=36000)]), rng.randrange(3000), "old"],
        "stats": stats, "m": m,
    }


def cstr(m, addr):
    return bytes(m.uc.mem_read(addr, 16)).split(b"\0")[0].decode()


def name16(text):
    return text.encode().ljust(16, b"\0")


def run(m, case):
    c75, me, slot, k = case["chapter"], case["me"], case["slot"], case["m"]
    for addr, v in ((CHAPTER, c75), (LEVEL, case["level"]), (MODE, case["mode"]), (ENEMIES, case["enemies"]), (CPU, case["cpuLevel"]),
                    (SLOT, slot)):
        m.w(addr, [v])
    m.u32(ME, me)
    for i in range(4):
        s = case["sides"][i]
        o = i * STRIDE
        m.w(SIDE + i, [i if s else 255])
        m.w(NAME + 16 * i, name16(s["name"] if s else ""))
        m.w(LEVEL_OF + o, [s["level"] if s else 0])
        m.w(TEAM + o, [s["team"] if s else 0])
        m.w(WON + o, [1 if s and s["won"] else 255])
        for key, addr, code in SIDE_VALUES:
            m.w(addr + o, struct.pack("<" + code, s[key] if s else 0))
        m.w(POINTS + 4 * i, struct.pack("<i", s["points"] if s else 0))
    m.w(PROFILE_NAME + 16 * slot, name16(case["profile"]))
    m.u32(MASK + 4 * slot, case["mask"])
    m.w(BEST + 0x80 * slot, struct.pack("<32i", *case["best"]))
    m.u32(MEDALS + 4 * slot, case["medals"])
    m.w(UNITS, struct.pack("<32i", *([35999] * 32)))
    m.w(UNITS + 4 * k, struct.pack("<i", case["mission"][0]))
    m.w(UNIT_POINTS + 2 * k, struct.pack("<H", case["mission"][1]))
    m.w(UNIT_NAME + 16 * k, name16(case["mission"][2]))
    m.w(STATS, struct.pack("<18H", *case["stats"]))
    for field in range(9):
        for k8 in range(8):
            m.w(HOLDER + 0x80 * field + 16 * k8, name16("o%d" % (k8 // 2)))
        m.w(HOLDER_TEAM + 8 * field, [9] * 8)
    m.w(ROUND, [0])
    m.call(KEEP)
    stats = list(struct.unpack("<18H", m.uc.mem_read(STATS, 36)))
    lists = [[[stats[2 * f + tab], [[cstr(m, HOLDER + 0x80 * f + 16 * tab + 0x20 * p), m.b(HOLDER_TEAM + 8 * f + tab + 2 * p)]
                                    for p in range(4)]] for f in range(9)] for tab in range(2)]
    case["out"] = {
        "mask": struct.unpack("<I", m.uc.mem_read(MASK + 4 * slot, 4))[0],
        "best": list(struct.unpack("<32i", m.uc.mem_read(BEST + 0x80 * slot, 128))),
        "medals": struct.unpack("<I", m.uc.mem_read(MEDALS + 4 * slot, 4))[0],
        "mission": [struct.unpack("<i", m.uc.mem_read(UNITS + 4 * k, 4))[0],
                    struct.unpack("<H", m.uc.mem_read(UNIT_POINTS + 2 * k, 2))[0], cstr(m, UNIT_NAME + 16 * k)],
        "lists": lists, "band": m.b(ROUND) & 15,
    }
    return case


def main(argv):
    paths = [a for a in argv if not a.startswith("--")]
    exe = rc.Exe(paths[0] if paths else os.path.join(HERE, "..", "extracted", "exe", "Ballerburg.exe"))
    try:
        import unicorn  # noqa: F401
    except ImportError:
        print("emulation NOT run: pip install unicorn")
        return 1
    m, rng = sv.Machine(exe), random.Random(SEED)
    cases = [run(m, make(rng)) for _ in range(CASES)]
    gained = [(c, b) for x in cases for c in range(15) for b in [(x["out"]["medals"] >> 2 * c) & 3]
              if b > (x["medals"] >> 2 * c) & 3]
    # A new record shows by a holder that is not one of the old ones.
    records = [(tab, f) for x in cases for tab in range(2) for f in range(9) if x["out"]["lists"][tab][f][1][0][1] != 9]
    counts = (len(cases), len(gained), len(set(gained)), len(records), len(set(records)),
              sum(x["out"]["mission"][2] != "old" and x["chapter"] < 5 for x in cases))
    print("%d rounds, %d medals gained (%d of 45 category and band pairs), %d records set (%d of 18), %d mission records" % counts)
    data = {"rounds": cases}
    if "--write" in argv:
        with open(GOLDEN, "w") as f:
            f.write(mq.dump(data))
        print("wrote", os.path.relpath(GOLDEN))
    if "--selfcheck" in argv:
        with open(GOLDEN) as f:
            assert f.read() == mq.dump(data), "tools_src/golden/records.json differs from the original code"
        assert counts == COUNTS, "other counts than in the notes"
        print("selfcheck ok: the golden file equals the emulated original")
    return 0


COUNTS = (500, 832, 45, 1501, 18, 91)

if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
