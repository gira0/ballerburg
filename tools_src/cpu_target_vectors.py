#!/usr/bin/env python3
"""Golden vectors for the CPU's target choice (P8.3qb): the original functions run on made-up castles.

Usage: python3 -I tools_src/cpu_target_vectors.py [--write | --selfcheck] [EXE]      (needs `pip install unicorn`)

Runs these functions of the user's own Ballerburg.exe in an emulator, on castles from a fixed seed (no game data):
  0x41f780  choice of the opponent         0x41f9d0  walk over the opponent's cells (with 0x4204e0 and 0x4222c0)
  0x4204e0  score of one cell              0x41fde0  targets for the weapons (with 0x422720, 0x4227a0, 0x4202d0)
  0x422560  a cell is gone                 0x418fc0  split of the income, with the gates it reads itself
Nothing is replaced. --write stores inputs and results in tools_src/golden/cpu_targets.json, which
port/test/cpuTargets.test.ts replays. --selfcheck runs everything again, compares with that file, and compares the tables
of port/src/cpuTargetTables.ts with the EXE.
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

GOLDEN = os.path.join(HERE, "golden", "cpu_targets.json")
TABLES_TS = os.path.join(HERE, "..", "port", "src", "cpuTargetTables.ts")
SEED, CASTLES = 0x8320, pv.CASTLES                         # make_vector picks from pv.CASTLES castles
OPS = {"choose": (0x41F780, 80), "walk": (0x41F9D0, 140), "rate": (0x4204E0, 420), "assign": (0x41FDE0, 160),
       "gone": (0x422560, 40), "split": (0x418FC0, 100)}
STRIDE, RECORD = rc.STRIDE, pv.RECORD
LIST, CURSOR, ENTRIES = 0x23800D4, 0x237F499, 12            # target list of a castle: ref word, score, count
TEAM, DEFEAT, SAMPLES, SAMPLE = 0x2380A1C, 0x2380A1D, 0x23807C2, 0x2378C81
UNASSIGNED = 0x237F424
WEAPONS, SLOTS, EMPTY = 0x237FF00, 13, 0xFF
SMALL, BIG = (0x2B, 0x2C, 0x2E, 0x2F, 0x30, 0x33), (0x22, 0x23, 0x24, 0x25, 0x26, 0x2D, 0x31, 0x32)
POTS = ("weapons", "walls", "research", "economy")


class Machine(pv.Machine):
    def load(self, vec, castles, size, groups):
        super().load(vec, castles, size, groups)
        x = vec["extra"]
        for p, k in enumerate(vec["castles"]):
            o, used = p * STRIDE, {w[0] for w in castles[k]["weapons"]}
            for slot in range(SLOTS):
                va = WEAPONS + o + 36 * slot
                if slot not in used:
                    self.w(va, b"\xff\xff")                           # an unused slot ends every walk
                target, last = x["aims"][p][slot]
                self.w(va + 0x14, struct.pack("<HHhh", target, last, 0x7FFF, 0x7FFF))
            self.w(LIST + o, b"".join(struct.pack("<HBB", *e) for e in x["lists"][p]))
            self.w(CURSOR + o, bytes([x["cursors"][p]]))
            self.w(TEAM + o, bytes([x["teams"][p], x["defeated"][p]]))
            self.w(SAMPLES + o + 2 * self.b(SAMPLE), struct.pack("<H", x["samples"][p]))
            self.put(UNASSIGNED + o, "i", x["unassigned"][p])
        for p in range(len(vec["castles"]), 4):
            self.w(0x237F493 + p * STRIDE, b"\xff")                   # no weapons in a castle that does not play
        p = vec["p"]
        self.w(RECORD + 0x01, bytes([x["human"]]))
        self.w(RECORD + 0x44 + p, bytes([x["attack"]]))
        self.w(RECORD + 0x48 + p, bytes([x["enemies"]]))
        self.w(RECORD + 0x105, bytes([x["chooseMinutes"]]))
        self.w(RECORD + 0x11A, struct.pack("<4H", *x["goals"]))

    def run(self, vec, castles):
        op, p, x = vec["op"], vec["p"], vec["extra"]
        args = {"rate": (p, vec["q"], vec["cell"]), "gone": (vec["q"], vec["cell"])}.get(op, (p,))
        self.call(OPS[op][0], *args)
        o = p * STRIDE
        if op == "choose":
            return {"opponent": self.b(0x237F4B3 + o), "enemies": self.b(0x237F4B4 + o)}
        if op == "split":
            return {"unassigned": self.get(UNASSIGNED + o, "i"),
                    **{k: self.get(pv.STATE[k][0] + o, "i") for k in ("cash",) + POTS}}
        entries = [list(struct.unpack("<HBB", self.uc.mem_read(LIST + o + 4 * i, 4))) for i in range(ENTRIES)]
        while entries and entries[-1] == [EMPTY, 0, 0]:
            entries.pop()
        want = {"list": entries, "cursor": self.b(CURSOR + o)}
        if op == "assign":
            want["aims"] = []
            for slot, typ, *_ in castles[vec["castles"][p]]["weapons"]:
                ref, _, ax, az = struct.unpack("<HHhh", self.uc.mem_read(WEAPONS + o + 36 * slot + 0x14, 8))
                # An empty entry leaves a point outside every castle that nothing reads.
                want["aims"].append([slot, ref, ax, az] if ref & 0x100 else [slot, ref])
        return want


def put_weapons(rng, castle, size):
    """More weapons than the planner's castles have, several of one type, so that the lists fill up."""
    taken = {(b + i, c + j) for _, t, b, c, *_ in castle["cells"] + castle["weapons"] if t < 0x34
             for i in range(size[t]) for j in range(size[t])}
    taken |= {(b + i, c + j) for _, t, b, c in castle["ruins"] for i in range(size[t]) for j in range(size[t])}
    free = [s for s in range(SLOTS) if s not in {w[0] for w in castle["weapons"]}]
    rng.shuffle(free)
    kinds = rng.sample(BIG + SMALL, 3)
    spots = [(b, c) for b in range(30) for c in range(22)]
    rng.shuffle(spots)
    for b, c in spots:
        if len(free) <= 2:
            break
        typ = rng.choice(kinds) if rng.random() < 0.8 else rng.choice(BIG + SMALL)
        tiles = {(b + i, c + j) for i in range(size[typ]) for j in range(size[typ])}
        if tiles & taken:
            continue
        taken |= tiles
        castle["weapons"].append([free.pop(), typ, b, c])
    rng.shuffle(castle["weapons"])


def make_vector(rng, op, castles):
    vec = pv.make_vector(rng, "plan", castles)
    n, p = len(vec["castles"]), vec["p"]
    q = rng.choice([x for x in range(n) if x != p])
    rare = lambda chance: rng.random() < chance                        # noqa: E731
    cells = lambda i: castles[vec["castles"][i]]["cells"]              # noqa: E731
    vec.update(op=op, q=q, cell=rng.choice(cells(q))[0], chapter=rng.choice([1, 3, 4, 5, 7, 8, 8]))
    vec["fires"], vec["night"] = [], 0
    if rare(0.85):
        vec["input"][p]["opponent"] = q
    if op == "assign":
        vec["input"][p]["weaponCap"] = 13                            # a larger one overruns the array of the original
    vec["freeMode"] = rng.choice([0, 0, 1, 2])
    vec["rules"]["repairMinutes"] = rng.choice([1, 10, 240])
    level = [vec["state"][i]["cash"] for i in range(n)]
    lists, aims = [], []
    for i in range(n):
        other = vec["input"][i]["opponent"]
        picks = rng.sample(cells(other), min(len(cells(other)), rng.choice([0, 3, 9, 12, 12])))
        scores = sorted((rng.choice([1, 20, 60, 250, rng.randrange(1, 251)]) for _ in picks), reverse=True)
        rows = [[other << 14 | 0x100 | r[0], s, rng.choice([0, 0, 1, 2, 5])] for r, s in zip(picks, scores)]
        for row in rows:
            if rare(0.08):                                             # an old opponent's cell or one that is gone
                row[0] = rng.randrange(n) << 14 | 0x100 | rng.randrange(200)
        lists.append(rows + [[EMPTY, 0, 0]] * (ENTRIES - len(rows)))
        refs = [r[0] for r in rows] + [EMPTY, other << 14 | 0x100 | rng.randrange(200)]
        aims.append([[rng.choice(refs), rng.choice(refs)] for _ in range(SLOTS)])
    vec["extra"] = {
        "lists": lists, "aims": aims, "teams": rng.choice([list(range(n)), list(range(n)), [0, 1, 1, 2][:n], [0, 1, 0, 1][:n]]),
        "cursors": [rng.choice([EMPTY] + [rng.choice(cells(vec["input"][i]["opponent"]))[0]] * 3) for i in range(n)],
        "defeated": [EMPTY if rare(0.15) else 0 for _ in range(n)],
        "samples": [rng.choice([0, 100, rng.randrange(2000), rng.randrange(65000)]) for _ in range(n)],
        "unassigned": [rng.choice([0, 40, 333, 1500, rng.randrange(9000)]) for _ in level],
        "human": rng.randrange(n), "attack": rng.choice([0xF, 0xF, 0xF & ~(1 << p), rng.randrange(16)]),
        "enemies": rng.choice([0xF & ~(1 << p), rng.randrange(16)]), "chooseMinutes": rng.choice([0, 1, 1, 5]),
        "goals": [rng.choice([0, 0xFFF, rng.randrange(0x1000)]) for _ in range(4)]}
    if op == "walk" and rare(0.05):
        vec["tick"] = 9
    if op == "choose" and rare(0.4):
        vec["input"][p]["opponent"] = p                                # the state at the start of a match
    if op == "choose" and rare(0.5):
        vec["tick"] = vec["tick"] // 960 * 960 + rng.randrange(80)
    if op == "gone":
        vec["cell"] = lists[p][0][0] & 0xFF
        vec["q"] = lists[p][0][0] >> 14 if lists[p][0][0] != EMPTY else q
        if vec["q"] == p:
            vec["q"] = q
    if op == "split":
        for name in POTS:
            vec["state"][p][name] = rng.choice([0, rng.randint(-300, 3400)])
    return vec


def generate(exe):
    size, full, groups = exe.read(rc.SIZE, 0x36), exe.read(pv.FULL, 0x22), exe.read(pv.GROUPS, 0x22)
    rng, machine = random.Random(SEED), Machine(exe)
    castles = [pv.make_castle(rng, size, full, ("open", "walled", "walled")[k % 3]) for k in range(CASTLES)]
    for castle in castles:
        put_weapons(rng, castle, size)
    vectors = []
    for op, (_, count) in OPS.items():
        for _ in range(count):
            vec = make_vector(rng, op, castles)
            machine.load(vec, castles, size, groups)
            vec["want"] = machine.run(vec, castles)
            vectors.append(vec)
    return {"castles": castles, "vectors": vectors}


INPUTS = ("level", "personality", "researchKind", "orderedWeapons", "weaponCap", "population", "researched", "researching",
          "opponent", "directions")
STATES = ("cash", "weapons", "economy", "walls", "research", "economyStage")
RULES = ("buildings", "weapons", "research", "bigWeapon", "repairMinutes")


def pack(data):
    """Only the fields these functions read, as plain rows."""
    out = []
    for v in data["vectors"]:
        x = v["extra"]
        row = {k: v[k] for k in ("op", "p", "q", "cell", "castles", "tick", "chapter", "freeMode", "want")}
        row["input"] = [[r[k] for k in INPUTS] for r in v["input"]]
        row["state"] = [[r[k] for k in STATES] for r in v["state"]]
        row["rules"] = [v["rules"][k] for k in RULES]
        row["extra"] = {k: x[k] for k in ("human", "attack", "enemies", "chooseMinutes", "goals")}
        row["extra"].update({k: x[k] for k in ("teams", "defeated", "samples", "unassigned")})
        row["list"] = [e for e in x["lists"][v["p"]] if e[0] != EMPTY]
        row["cursor"] = x["cursors"][v["p"]]
        if v["op"] == "assign":
            row["aims"] = x["aims"][v["p"]]
        out.append(row)
    return {"fields": {"input": INPUTS, "state": STATES, "rules": RULES}, "castles": data["castles"], "vectors": out}


def summary(data):
    s = {}

    def count(key, hit=True):
        s[key] = s.get(key, 0) + bool(hit)

    for v in data["vectors"]:
        op, want, before = v["op"], v["want"], v["extra"]["lists"][v["p"]]
        if op == "choose":
            count("choose: new opponent", want["opponent"] != v["input"][v["p"]]["opponent"])
            count("choose: opponent kept", want["opponent"] == v["input"][v["p"]]["opponent"])
        elif op == "split":
            count("split: castles")
        else:
            changed = want["list"] != [e for e in before if e[0] != EMPTY]
            count("%s: list changed" % op, changed)
            if op != "assign":
                count("%s: list as before" % op, not changed)
        if op == "rate":
            ref = v["q"] << 14 | 0x100 | v["cell"]
            count("rate: cell in the list", ref in [e[0] for e in want["list"]])
        if op == "assign":
            for slot, ref, *_ in want["aims"]:
                count("assign: weapon with a target", ref & 0xFF != EMPTY)
                count("assign: weapon without", ref & 0xFF == EMPTY)
                count("assign: Ballista at a zeppelin", ref & 0x1FF != EMPTY and not ref & 0x100)
    return s


def check_tables(exe):
    with open(TABLES_TS) as f:
        text = f.read()
    u8 = lambda va, n: list(exe.read(va, n))                                   # noqa: E731
    kinds = [b & 0xF for b in (exe.read(0x5354D8 + 20 * k, 1)[0] for k in range(3))]
    assert kinds == [0, 1, 2]                                         # the column is the personality itself
    want = {"TARGET_WEIGHT": [u8(0x5352E8 + 3 * t, 3) for t in range(0x36)], "WEAPONS_PER_TARGET": u8(0x5353CF, 3), "WEAPON_VALUE_DIVISOR": u8(0x5353BA, 3),
            "ASSIGN_ORDER": u8(0x534EA4, 14), "BURN": u8(0x535190, 0x23)}
    for name, values in want.items():
        assert pv.ts_numbers(text, name) == values, name
    fire = [t for t in range(0x22, 0x36) if exe.read(0x535236 + t, 1)[0] >= 0x32]
    assert pv.ts_numbers(text, "FIRE_WEAPONS") == fire
    # The remaining parameters are the same in all three columns, so they are plain numbers in the port.
    same = {0x5353A8: 100, 0x5353AB: 10, 0x5353AE: 30, 0x5353B1: 2, 0x5353B4: 5, 0x5353B7: 2, 0x5353C0: 150, 0x5353C3: 20,
            0x5353C6: 35, 0x5353C9: 20, 0x5353CC: 50, 0x5353D2: 1}
    for va, value in same.items():
        assert u8(va, 3) == [value] * 3, hex(va)
    return len(want) + 1 + len(same)


def main(argv):
    paths = [a for a in argv if not a.startswith("--")]
    exe = rc.Exe(paths[0] if paths else os.path.join(HERE, "..", "extracted", "exe", "Ballerburg.exe"))
    print("tables equal the EXE: %d" % check_tables(exe))
    try:
        import unicorn  # noqa: F401
    except ImportError:
        print("emulation NOT run: pip install unicorn")
        return 1
    data = generate(exe)
    s = summary(data)
    for key in sorted(s):
        print("  %-32s %d" % (key, s[key]))
    assert all(s.values()), "a case is not covered"
    packed = json.loads(json.dumps(pack(data)))
    if "--write" in argv:
        with open(GOLDEN, "w") as f:
            lines = lambda rows: ",\n".join(json.dumps(r, separators=(",", ":")) for r in rows)  # noqa: E731
            f.write('{"fields":%s,\n"castles":[\n%s\n],\n"vectors":[\n%s\n]}\n'
                    % (json.dumps(packed["fields"]), lines(packed["castles"]), lines(packed["vectors"])))
        print("wrote", os.path.relpath(GOLDEN))
    if "--selfcheck" in argv:
        with open(GOLDEN) as f:
            assert json.load(f) == packed, "tools_src/golden/cpu_targets.json differs from the original code"
        print("selfcheck ok: %d vectors equal the emulated original" % len(data["vectors"]))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
