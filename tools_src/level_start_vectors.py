#!/usr/bin/env python3
"""Golden digests for the start of every level (P8.3x): the original start code run in an emulator on the user's files.

Usage: python3 -I tools_src/level_start_vectors.py [--write | --selfcheck | --state CASE [PART]] [EXE [CPR_FOLDER]]
       (needs `pip install unicorn` and the converted files of `npm run assets`, extracted_out/port/cpr)

Runs what the main loop runs when a level begins, in its order:
  0x40da82..0x40dcde  the level records (both stages), 0x42d600, the choices of a free match (0x42a080) or of own rules
                      (0x49d9f0, 0x477f30), the start castles (0x480e50) and the weapon limit (0x42a490)
  0x40de93..0x40df4f  the second seed, the wind (0x411f20), the start values (0x4a0510), the teams of own rules
  0x480a40            the castles' places and one order (0x406730) per piece
  0x4079a0            the queue pump of tick 0, which finishes all of them
Cases: 32 missions, 3 tutorials, 4 modes with 1 to 3 enemies at several seeds, 20 sets of own rules. `lists` holds made-up
start castles for 0x480e50 alone. port/test/levelStart.test.ts starts the same levels in the port and compares.
--write stores tools_src/golden/level_starts.json; it holds digests only, no byte of the level files. --state prints one case.
File access is answered from the converted files; drawing and sound are stubbed. The height map is made up, so the height of a
castle is not compared, and the range table (0x412230) has one value for all weapons.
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

GOLDEN = os.path.join(HERE, "golden", "level_starts.json")
RECORD, RECORD_BYTES, LISTS, END = 0x2399880, 0x144, 0x2398720, 0xFFFFFFFF
CHAPTER, LEVEL, STAGE, MODE, IN_PLAY = 0x2378C75, 0x2378C76, 0x2378C77, 0x2378CA2, 0x2378CA0
QUEEN, ENEMIES, CPU_LEVEL, CPU_MAP = 0x2378CA3, 0x534E9A, 0x534E9B, 0x534E9C
RAND, NEW_POWER = 0x53C3B8, 99
OPTIONS_PTR, OPTIONS, PLAYER, PLAYER_BYTES = 0x52DCB4, 0x2650000, 0x2219B50, 0x48
SPRINTF, FORMAT, OPEN, READ, CLOSE, DTOR = 0x4B8B92, 0x4D0315, 0x4AC572, 0x4AC56C, 0x4AC566, 0x4D2E04
TEXT = 0x2660000
THIN = 0x480E50
SECOND = frozenset((c, n) for c, n in ((2, 1), (2, 4), (2, 5), (2, 6), (3, 2), (3, 5), (4, 1), (4, 5), (4, 6)))
SWITCHES = {"repair": 0x149, "build": 0x14B, "magic": 0x14E, "research": 0x151, "zeppelin": 0x153, "queenWeapon": 0x155,
            "superweapon": 0x157, "day": 0x148, "peaceAtNight": 0x14A, "restAtNight": 0x14C, "treasury": 0x14D, "mason": 0x150,
            "smithy": 0x152, "genius": 0x154, "tower": 0x156}
AMOUNTS = {"catapults": 0x160, "cannons": 0x164, "farms": 0x168, "farmPeople": 0x16C, "windStrength": 0x170, "gold": 0x174,
           "peace": 0x178, "windChange": 0x17C, "suddenDeath": 0x180}


class Machine(iv.Machine):
    STUBS = {**iv.Machine.STUBS, SPRINTF: 3, FORMAT: 3, OPEN: 2, READ: 3, CLOSE: 1, DTOR: 0, 0x4D2B68: 1, 0x438370: 0,
             0x4275E0: 0, 0x44C650: 2, 0x42A6A0: 0}

    def __init__(self, exe, files):
        import unicorn
        super().__init__(exe)
        self.files, self.opened, self.reads = files, None, []
        for addr, run in ((SPRINTF, self._sprintf), (FORMAT, self._format), (OPEN, self._open), (READ, self._read)):
            self.uc.hook_add(unicorn.UC_HOOK_CODE, lambda uc, a, s, f: f(), run, begin=addr, end=addr)

    # ---- files ----
    def args(self, n):
        return struct.unpack("<%dI" % n, self.uc.mem_read(self.uc.reg_read(self.x86.UC_X86_REG_ESP) + 4, 4 * n))

    def text(self, va):
        return bytes(self.uc.mem_read(va, 96)).split(b"\0")[0].decode("latin-1")

    def _sprintf(self):
        to, fmt, *values = self.args(5)
        fmt = self.text(fmt)
        if fmt.count("%d") == 3:                                   # else a player's name, which nothing here reads
            self.w(to, (fmt % tuple(values[:3])).encode() + b"\0")

    def _format(self):
        to, fmt, value = self.args(3)
        self.w(TEXT, (self.text(fmt) % value).encode() + b"\0")
        self.u32(to, TEXT)

    def _open(self):
        self.opened = self.files.get(self.text(self.args(2)[1]).replace("/", "\\").lower())
        self.uc.reg_write(self.x86.UC_X86_REG_EAX, 1 if self.opened is not None else 0)

    def _read(self):
        _, to, size = self.args(3)
        self.reads.append(len(self.opened))
        self.w(to, self.opened[:size])

    # ---- the start ----
    def run(self, start, stop):
        """A stretch of the main function, with a stack frame of its own."""
        ebp = self.STOP + 0x18000
        self.w(ebp - 0x100, b"\0" * 0x100)
        for reg, v in (("EBP", ebp), ("ESP", ebp - 0x1000), ("EBX", 0), ("ESI", 0), ("EDI", 1)):
            self.uc.reg_write(getattr(self.x86, "UC_X86_REG_" + reg), v)
        self.uc.emu_start(start, stop, count=5000000)
        assert self.uc.reg_read(self.x86.UC_X86_REG_EIP) == stop, "stopped at %#x" % self.uc.reg_read(self.x86.UC_X86_REG_EIP)

    def begin(self, case):
        self.reset()
        self.w(LISTS, b"\xff" * 0x1000)
        self.w(RECORD, b"\0" * 2 * RECORD_BYTES)
        self.terrain(1)
        self.u32(bp.CLOCK, 0)
        self.w(IN_PLAY, b"\0")
        self.w(0x2378CA4, b"\0" * 4)
        self.w(iv.FIRE_HEAD, b"\xff")
        for i in range(bp.SLOTS):
            self.w(rc.QUEUE + 64 * i, b"\0" * 64)
            self.w(rc.QUEUE + 64 * i + 0x10, struct.pack("<h", i + 1))
        self.w(mq.RANGE_POWER + 0x22, [NEW_POWER] * 20)
        self.w(CHAPTER, [case["chapter"], case["level"], 0])
        self.w(MODE, [case.get("mode", 0), case.get("queen", -1) + 1])
        self.w(ENEMIES, struct.pack("<BBb", case.get("enemies", 0), case.get("cpuLevel", 0), case.get("map", -1)))
        self.u32(OPTIONS_PTR, OPTIONS)
        self.w(OPTIONS, b"\0" * 0x200)
        self.w(PLAYER, b"\xff" * 4 * PLAYER_BYTES)
        if "own" in case:
            self.options(case)
        self.u32(RAND, case["seed"])

    def options(self, case):
        own = case["own"]
        self.u32(OPTIONS + 0x10, 4)
        self.u32(OPTIONS + 0xAC, case.get("map", -1) + 1)
        self.u32(OPTIONS + 0xB0, own["preset"])
        for name, at in SWITCHES.items():
            self.w(OPTIONS + at, [int(own[name])])
        for name, at in AMOUNTS.items():
            self.u32(OPTIONS + at, own[name])
        for i, p in enumerate(own["players"]):
            # +0x45 queen, +0x46 character, +0x47 level (-2 for a person), +0x48 side, +0x49 team, +0x4b money, +0x4c profile
            level = p["level"] - 1 if p["level"] else -2
            self.w(PLAYER + 0x45 + i * PLAYER_BYTES, struct.pack("<BBbbBBBb", p.get("queen", -1) + 1, 0, level, 0, p["team"], 0,
                                                                 [2, 3, 4, 5, 6].index(p["money"]), -1))

    def start(self, case):
        self.begin(case)
        self.run(0x40DA82, 0x40DCDE)
        assert set(self.reads) <= {RECORD_BYTES} | {n for n in self.reads if n <= 0x400}, self.reads
        self.reads = []
        # The time since Windows started is the seed of the match itself (0x40de7c); here the seed of the case again.
        self.u32(0x221D390, case["seed"])
        self.u32(rc.NETMODE, 0)
        self.run(0x40DE8E, 0x40DF4F)
        self.after_seed = self.long(RAND)
        self.call(0x480A40, self.b(RECORD))
        assert len(self.records()) > 10
        self.call(bp.PUMP)
        # What is left: kind of the record, start tick, castle, type, last cell or weapon it goes up to, new type - old type.
        self.waiting = [[r[0xC], *struct.unpack_from("<i", r), r[0xE] & 7, r[0x14], r[0x17], r[0x18]] for _, r in self.records()]
        assert all(w[0] == 2 for w in self.waiting), "every piece stands after tick 0"

    def long(self, va):
        return struct.unpack("<i", self.uc.mem_read(va, 4))[0]

    # ---- what came of it ----
    def chain(self, head, base, size):
        i, out = self.b(head), []
        while i != 255:
            raw = bytes(self.uc.mem_read(base - 2 + size * i, size))
            out.append((i, raw[2:]))
            i = raw[1]
        return out

    def castle(self, p):
        o = p * rc.STRIDE
        cells, guns = [], []
        for i, raw in self.chain(0x237F48C + o, rc.CELL + o, 12):
            word, flags, dur = struct.unpack_from("<HHB", raw)
            cells.append([i, word >> 10, word & 31, word >> 5 & 31, flags, dur])
        for i, raw in self.chain(0x237F493 + o, rc.WEAPON + o, 36):
            place, word = struct.unpack_from("<HH", raw)
            power, _, head = struct.unpack_from("<BBH", raw, 10)
            guns.append([i, place >> 10, place & 31, place >> 5 & 31, word >> 14, word & 0xFFF, head & 0x3FF, (head >> 10) + 5, power])
        groups = self.uc.mem_read(iv.FINISHED + o, 36)
        small = lambda va: self.b(va + o)
        col, row = struct.unpack("<bb", self.uc.mem_read(mq.CASTLE + o, 2))
        return {
            "place": [col, row, small(mq.ROT)], "cells": cells, "weapons": guns,
            "counters": [*groups[::2], *groups[1::2], small(rc.LIVE_B), small(rc.LIVE_W), small(0x237F48F), small(0x237F496)],
            # Gold of a person, the pots of a computer castle, gold set aside, people, room, tax, growth
            "money": [self.long(0x237F420 + o), self.long(0x237F424 + o), self.long(0x237F428 + o),
                      *struct.unpack("<hhhB", self.uc.mem_read(0x237F4A8 + o, 2) + self.uc.mem_read(0x237F4AC + o, 2)
                                     + self.uc.mem_read(0x237F4AA + o, 2) + self.uc.mem_read(0x237F4B0 + o, 1))],
            # Level, queen, research, weapon limit, team
            "side": [small(mq.IS_CPU), small(0x237F488), self.long(bp.RESEARCH + o), small(mq.CAP), small(0x2380A1C)],
            "kind": small(0x237F487),
            "repair": [*(v & 0xFFFFFFFF for v in struct.unpack("<3i", self.uc.mem_read(0x237F434 + o, 12))), small(0x237F440), small(0x237F441)],
        }

    def result(self, case):
        self.start(case)
        stages = 2 if (case["chapter"], case["level"]) in SECOND else 1
        out = {"records": [fields(bytes(self.uc.mem_read(RECORD + k * RECORD_BYTES, RECORD_BYTES))) for k in range(stages)]}
        there = [p != 0xFF for p in out["records"][0]["plateau"]]
        out["castles"] = [self.castle(p) for p in range(4) if there[p]]
        if case["chapter"] == 8:
            # Teams come from the running match: own rules do not write them into the record. What the record says about a
            # side that does not play has no reader and is left out.
            out["records"][0]["team"] = [self.b(0x2380A1C + p * rc.STRIDE) for p in range(4)]
            for name in PER_SIDE:
                out["records"][0][name] = [v if there[p] else 0 for p, v in enumerate(out["records"][0][name])]
        out["waiting"] = self.waiting
        # The match's own counters at tick 0 (P2.13a): the shared-loss player (word 0x2399944 = +0xc4 of stage 0, read by the
        # removal rule; -1 when the top two bits are not 1) and the rain and fog counters of stage 0 (0x2399973, 0x2399974).
        word = struct.unpack("<H", self.uc.mem_read(0x2399944, 2))[0]
        out["match"] = {"sharedLoss": word & 0x3FFF if word >> 14 == 1 else -1, "rain": self.b(0x2399973), "fog": self.b(0x2399974)}
        out["wind"] = list(struct.unpack("<512i", self.uc.mem_read(iv.WIND_TABLE, 0x800)))
        return out

    def thin(self, rng, exe):
        """0x480e50 on a made-up list for a random mode, side and queen."""
        mode, enemies, side = rng.randrange(4), rng.randint(1, 3), rng.randrange(4)
        cpu, queen, seed = rng.randrange(2), rng.randrange(4), rng.randrange(1 << 31)
        kinds = [0x12] * 12 + [0x14, 0x16, 0x16, 0x16, 0x16, 0x1B, 0x15, 0x1C, 0x22, 0x22, 0x2E, 0x2E, 0x24, 0x26, 0x2F, 0x0C, 0x0C]
        ops = [0x1D, *(rng.choice(kinds) for _ in range(rng.randint(10, 60)))]
        rng.shuffle(ops)
        spots = rng.sample([(b, c) for b in range(30) for c in range(22)], len(ops))
        words = [op << 16 | b << 10 | c << 4 | rng.randrange(4) for op, (b, c) in zip(ops, spots)]
        self.begin({"chapter": 8, "level": mode + 1, "mode": mode, "enemies": enemies, "seed": seed})
        self.w(RECORD + 0x02 + side, [cpu])
        self.w(RECORD + 0x0A + side, [queen])
        self.w(RECORD + 0xAC, b"\xff" * 4)
        self.w(RECORD + 0xAC + side, b"\0")
        self.w(LISTS + 0x400 * side, struct.pack("<%dI" % (len(words) + 1), *words, END))
        self.call(THIN)
        left = struct.unpack("<%dI" % len(words), self.uc.mem_read(LISTS + 0x400 * side, 4 * len(words)))
        return {"mode": mode, "enemies": enemies, "cpu": cpu, "queen": queen, "seed": seed, "words": words,
                "left": list(left), "random": self.long(RAND) & END}


PER_SIDE = ("cpuLevel", "team", "need", "keep", "research", "queen", "crest", "attack", "enemies", "attackStart", "startGold",
            "startPeople", "incomeFactor", "buildAllowed", "weaponsAllowed", "spellsAllowed", "researchAllowed")


def fields(raw):
    """The fields that port/src/campaign/levelRecord.ts reads, under its names."""
    u8 = lambda at: list(raw[at:at + 4])
    u16 = lambda at: list(struct.unpack_from("<4H", raw, at))
    u32 = lambda at: list(struct.unpack_from("<4I", raw, at))
    owed = struct.unpack_from("<16h", raw, 0x24)
    return {
        "map": raw[0], "human": raw[1], "cpuLevel": u8(2), "plateau": u8(0xAC), "team": [raw[0xC7] >> 2 * i & 3 for i in range(4)],
        "keepPalaces": raw[0x109], "need": u16(0x112), "keep": u16(0x11A), "owed": [list(owed[4 * i:4 * i + 4]) for i in range(4)],
        "loseMinutes": raw[0xFF], "winGold": struct.unpack_from("<i", raw, 0x10C)[0], "winPeople": raw[0x110], "winMinutes": raw[0x111],
        "gravity": struct.unpack_from("<H", raw, 0xEC)[0], "buildingLimit": raw[0xF8], "farmPeople": raw[0xF9], "research": u32(0x124),
        "queen": u8(0x0A), "crest": u8(0xC8), "attack": u8(0x44), "enemies": u8(0x48), "peaceAtNight": raw[0xF6] == 1,
        "nightWork": raw[0xF7] != 0, "maxFarms": raw[0xFB], "wallMinutes": raw[0xFC], "buildMinutes": raw[0xFD],
        "repairMinutes": raw[0xFE], "wind": [struct.unpack_from("<h", raw, 0xEE)[0], raw[0xF0], raw[0xF1]], "dayTime": raw[0xF5],
        "attackStart": u8(0x100), "truceMinutes": raw[0x104], "chooseMinutes": raw[0x105],
        "startGold": list(struct.unpack_from("<4i", raw, 0x14)), "startPeople": u8(0x4C), "incomeFactor": u8(0xB0),
        "buildAllowed": u32(0x134), "weaponsAllowed": u32(0xCC), "spellsAllowed": u32(0xDC), "researchAllowed": u32(0xB4)}


def own_rules(rng):
    """Options that the page can make (port/src/campaign/ownRules.ts, sound)."""
    r = {name: rng.random() < 0.6 for name in SWITCHES}
    r["preset"] = rng.randrange(2)
    r["catapults"] = rng.randint(0, 5)
    r["cannons"] = rng.randint(0, min(5, 8 - r["catapults"]))
    r.update(farms=rng.randint(0, 12), farmPeople=rng.randint(0, 10), gold=500 * rng.randint(0, 40), windStrength=rng.randint(0, 8),
             windChange=rng.randint(0, 5), peace=rng.randint(0, 5), suddenDeath=rng.choice([5, 10, 15, 20, 30, 45, 60, 240]))
    if r["gold"] > 2000:
        r["treasury"] = True
    if r["superweapon"]:
        r["queenWeapon"] = True
    if not r["research"]:
        r["genius"] = r["zeppelin"] = r["queenWeapon"] = r["superweapon"] = False
    if not r["magic"]:
        r["tower"] = False
    if not r["day"]:
        r["peaceAtNight"] = r["restAtNight"] = False
    if r["peaceAtNight"]:
        r["restAtNight"] = False
    if not r["build"]:
        r["mason"], r["tower"], r["genius"] = r["mason"] or r["repair"], r["magic"], r["research"]
    count = rng.randint(2, 4)
    teams = [rng.randrange(4) for _ in range(count)]
    if len(set(teams)) == 1:
        teams[-1] = (teams[0] + 1) % 4
    r["players"] = [{"level": rng.randint(1, 10) if i else 0, "team": t, "money": rng.randint(2, 6)} for i, t in enumerate(teams)]
    for p in r["players"]:
        if rng.random() < 0.5:
            p["queen"] = rng.randrange(4)
    return r


def cases():
    rng = random.Random(8324)
    out = {}
    for c in range(1, 5):
        for n in range(1, 9):
            out["mission %d.%d" % (c, n)] = {"chapter": c, "level": n, "seed": rng.randrange(1 << 15)}
    for n in range(1, 4):
        out["tutorial %d" % n] = {"chapter": 6, "level": n, "seed": rng.randrange(1 << 15)}
    for mode in range(4):
        for enemies in range(1, 4):
            for k in range(4):
                case = {"chapter": 8, "level": mode + 1, "mode": mode, "enemies": enemies, "cpuLevel": rng.randint(1, 10),
                        "seed": rng.randrange(1 << 15)}
                if k & 1:
                    case.update(map=rng.randrange(28), queen=rng.randrange(4))
                out["mode %d against %d, %d" % (mode, enemies, k)] = case
    for k in range(20):
        case = {"chapter": 8, "level": 5, "own": own_rules(rng), "seed": rng.randrange(1 << 15)}
        if k & 1:
            case["map"] = rng.randrange(28)
        out["own rules %d" % k] = case
    return out


def read_files(folder):
    """Level records and start castles of the converted folder, by lower-case name."""
    with open(os.path.join(folder, "manifest.json")) as f:
        manifest = json.load(f)
    out = {}
    for r in manifest["records"]:
        for name in r["names"] if "names" in r else [r["name"]]:
            if name and ("\\Kampagne\\" in name or "\\Plateaus\\" in name) and r["status"] in ("entry", "raw-table"):
                with open(os.path.join(folder, r["file"]), "rb") as f:
                    out[name.lower()] = f.read()
    return out


def digests(result):
    """One digest per part, so that a difference has a name."""
    castles = result["castles"]
    out = {"records": iv.digest(result["records"]), "wind": iv.digest(result["wind"]), "waiting": result["waiting"],
           "match": iv.digest(result["match"])}
    for part in ("place", "cells", "weapons", "counters", "money", "side", "kind", "repair"):
        out[part] = iv.digest([c[part] for c in castles])
    return out


_machine = None


def run_case(job):
    global _machine
    path, folder, name, case = job
    if _machine is None:
        _machine = Machine(rc.Exe(path), read_files(folder))
    return name, _machine.result(case)


def generate(path, folder):
    jobs = [(path, folder, name, case) for name, case in cases().items()]
    with multiprocessing.get_context("fork").Pool(min(4, os.cpu_count() or 1)) as pool:
        results = pool.map(run_case, jobs, chunksize=4)
    exe = rc.Exe(path)
    m, rng = Machine(exe, {}), random.Random(8325)
    table = cases()
    return ({"starts": [{"name": name, **table[name], **{"want": digests(r)}} for name, r in results],
             "lists": [m.thin(rng, exe) for _ in range(120)]}, dict(results))


def main(argv):
    wanted = argv[argv.index("--state") + 1:][:1] if "--state" in argv else []
    paths = [a for a in argv if not a.startswith("--") and a not in wanted]
    path = paths[0] if paths else os.path.join(HERE, "..", "extracted", "exe", "Ballerburg.exe")
    folder = paths[1] if len(paths) > 1 else os.path.join(HERE, "..", "extracted_out", "port", "cpr")
    try:
        import unicorn  # noqa: F401
    except ImportError:
        print("emulation NOT run: pip install unicorn")
        return 1
    if not os.path.exists(os.path.join(folder, "manifest.json")):
        print("emulation NOT run: no converted files in %s (cd port && npm run assets)" % folder)
        return 1
    if wanted:
        print(json.dumps(run_case((path, folder, wanted[0], cases()[wanted[0]]))[1]))
        return 0
    data, results = generate(path, folder)
    print("%d starts, %d castles, %d made-up lists" % (len(results), sum(len(r["castles"]) for r in results.values()), len(data["lists"])))
    if "--write" in argv:
        with open(GOLDEN, "w") as f:
            f.write(mq.dump(data))
        print("wrote", os.path.relpath(GOLDEN))
    if "--selfcheck" in argv:
        with open(GOLDEN) as f:
            assert f.read() == mq.dump(data), "tools_src/golden/level_starts.json differs from the original code"
        assert len(data["starts"]) == 32 + 3 + 48 + 20
        print("selfcheck ok: the golden file equals the emulated original")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
