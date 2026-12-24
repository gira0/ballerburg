#!/usr/bin/env python3
"""Golden vectors for wall shapes and for gold and people lost with a building (P8.3lcc).

Usage: python3 -I tools_src/removal_losses_vectors.py [--write | --selfcheck] [EXE]   (needs `pip install unicorn`
and extracted/Data/Main.cpr for the campaign records)

Builds random castles (fixed seed, no game data) with touching walls, towers, Schatzkammern and Bauernhaeuser, runs
0x405c20 (removal) and 0x42cff0 (wall shapes) of the user's own EXE in an emulator, and records what changed.
--write stores the vectors in tools_src/golden/removal_losses.json, which port/test/removalLosses.test.ts replays.
--selfcheck runs them again and compares with that file. Uses the set-up of tools_src/removal_port_vectors.py.
"""
import importlib.util
import json
import os
import random
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location("removal_port_vectors", os.path.join(HERE, "removal_port_vectors.py"))
rpv = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(rpv)
_spec = importlib.util.spec_from_file_location("kampagne_records", os.path.join(HERE, "kampagne_records.py"))
rc = rpv.rc

GOLDEN = os.path.join(HERE, "golden", "removal_losses.json")
SEED, VECTORS = 0x8317CC, 240
SHAPES, SHAPE_TABLE = 0x519274, "05000401040203020403020103030103040003010200010203000101 01000000"
RESHAPE, SPLIT_INCOME, PEOPLE_LEAVE = 0x42CFF0, 0x418FC0, 0x42CB80
FIGURES, LEVEL_WORD, SEED_VA = 0x2397920, 0x2399944, 0x53C3B8
# Economy fields of a player block: address, struct format. The order is the one in the vectors.
WEALTH = ((0x237F420, "<i"), (0x237F424, "<i"), (0x237F4E0, "<i"), (0x237F4DC, "<i"), (0x237F4E4, "<i"),
          (0x237F4E8, "<i"), (0x237F498, "<B"), (0x237F4A8, "<h"), (0x237F4AC, "<H"), (0x23809EE, "<H"))
FARM, TREASURY, STATUE = 0x12, 0x18, 0x1C


class Machine(rpv.Machine):
    # The people function runs for real, because it draws random numbers. The income split is only logged.
    STUBS = {k: v for k, v in rpv.Machine.STUBS.items() if k != PEOPLE_LEAVE}
    STUBS[SPLIT_INCOME] = 1

    def __init__(self, exe):
        import unicorn
        super().__init__(exe)
        self.uc.hook_add(unicorn.UC_HOOK_CODE, self._people, None, begin=PEOPLE_LEAVE, end=PEOPLE_LEAVE)

    def _people(self, uc, addr, size, _):
        owner, _, _, lost = struct.unpack("<4i", uc.mem_read(uc.reg_read(self.x86.UC_X86_REG_ESP) + 4, 16))
        if lost:
            self.events.append("p%d:%d" % (owner, lost))

    def load(self, vec, size, groups):
        super().load(vec, size, groups)
        for owner, castle in enumerate(vec["castles"]):
            o = owner * rc.STRIDE
            for (va, fmt), value in zip(WEALTH, castle["wealth"]):
                self.w(va + o, struct.pack(fmt, value))
            for i in castle["demolished"]:
                self.w(rc.CELL + o + 12 * i + 5, b"\1")
        for i in range(256):
            self.w(FIGURES + 12 * i, bytes(10) + bytes([2 if i < vec["figures"] else 0]))
        self.w(rc.ACTOR, bytes([vec["attacker"]]))
        self.w(LEVEL_WORD, struct.pack("<H", vec["levelWord"]))
        self.u32(SEED_VA, vec["clock"])

    def cells(self, owner):
        o, out = owner * rc.STRIDE, []
        for i in self.walk(0x237F48C + o, rc.CELL - 2 + o, 12):
            word, flags, dur = struct.unpack("<HHB", self.uc.mem_read(rc.CELL + o + 12 * i, 5))
            out.append([i, word >> 10, word & 31, word >> 5 & 31, flags, dur])
        return out

    def run(self, vec):
        op, owner, *args = vec["op"]
        self.call(0x405C20 if op == "cell" else RESHAPE, owner, *args)
        castles = []
        for p, castle in enumerate(vec["castles"]):
            now = self.cells(p)
            wealth = [struct.unpack(fmt, self.uc.mem_read(va + p * rc.STRIDE, struct.calcsize(fmt)))[0]
                      for va, fmt in WEALTH]
            castles.append({"left": len(now), "changed": [r for r in now if r not in castle["cells"]],
                            "wealth": wealth})
        used = sum(self.b(FIGURES + 12 * i + 10) & 7 != 0 for i in range(255))
        return {"events": [e for e in self.events if e[0] in "cp"], "castles": castles, "figures": used,
                "split": [c[1] for c in self.log if c[0] == SPLIT_INCOME]}


def make_castle(rng, size, full, walls, counts):
    """A patch of walls (often at the edge of the grid) and buildings with a free tile between them."""
    cells, free = [], rng.sample(range(200), 200)

    def add(typ, b, c, flags):
        cells.append([free.pop(), typ, b, c, flags, rng.randint(1, full[typ])])

    if walls:
        b0, c0 = rng.choice([0, 0, 4, 27]), rng.choice([0, 7, 19])
        for b in range(b0, b0 + 5):
            for c in range(c0, c0 + 5):
                if rng.random() < 0.7:
                    typ = rng.choice([rng.randrange(6), rng.randrange(6), rng.randrange(6, 12), rng.randrange(6, 12),
                                      12, 13, 0x10])
                    add(typ, b, c, rng.choice([0, 0, 0x4000, 0x8000]) | rng.randrange(0x4000))
    spots = [(b, c) for b in range(10, 26, 5) for c in range(0, 20, 5)]
    rng.shuffle(spots)
    for typ, n in counts.items():
        for _ in range(n):
            add(typ, *spots.pop(), rng.choice([0, 0, 0, 0, 0x4000, 0x8000]) | rng.randrange(0x4000))
    rng.shuffle(cells)
    pots = int(rng.random() < 0.5)
    wealth = [rng.choice([0, 1999, 2000, 2003, 5000, rng.randrange(20000)]), rng.randrange(6000) if pots else 0,
              *[rng.randrange(3000) if pots else 0 for _ in range(4)], pots,
              rng.choice([0, 1, 7, 30, 55, rng.randrange(120), 300, 700]), rng.randrange(100), rng.randrange(50)]
    return {"cells": cells, "weapons": [], "ruins": [], "transporter": 0, "liveWeapons": 0, "wealth": wealth,
            "liveBuildings": sum(1 for r in cells if r[1] != 0x10), "demolished": []}


def make_vector(rng, n, size, full):
    kind = ("wall", "treasury", "farm", "statue", "reshape", "wall")[n % 6]
    castles = []
    for _ in range(2):
        counts = {FARM: rng.randint(0, 4), TREASURY: rng.randint(0, 3), 0x13: rng.randint(0, 1)}
        if kind == "statue":
            counts[FARM] += 2
        castles.append(make_castle(rng, size, full, kind in ("wall", "reshape"), counts))
    owner = rng.randrange(2)
    castle, clock = castles[owner], rng.randrange(1 << 20)
    vec = {"attacker": rng.choice([0, 1, 1 - owner, 1 - owner, 7]), "clock": clock, "statuePlayer": rng.randrange(2),
           "levelWord": rng.choice([0, 0x4000 | owner, 0x4000 | owner, 0x4000 | 1 - owner, 0x8000 | owner]),
           "figures": rng.choice([0, 0, 0, 3, 250, 255]), "castles": castles, "actions": []}
    if kind == "statue":
        for r in castles[vec["statuePlayer"]]["cells"]:
            r[5] = rng.choice([5, 10, 10, 15])                  # so that buildings fall while the Statue draws
    if kind == "reshape":
        patch = [r for r in castle["cells"] if r[1] <= 13]
        spot = rng.choice(patch)[2:4] if rng.random() < 0.8 else [rng.randrange(32), rng.randrange(24)]
        vec["op"] = ["reshape", owner, *spot, rng.choice([0, 0, 1])]
        return vec
    want = {"wall": range(14), "treasury": [TREASURY], "farm": [FARM], "statue": [STATUE]}[kind]
    found = [r for r in castle["cells"] if r[1] in want]
    if not found:
        spot = (0, 0) if kind != "wall" else (31, 23)
        castle["cells"].append([next(i for i in range(200) if i not in [r[0] for r in castle["cells"]]),
                                want[0], *spot, 0, 20])
        castle["liveBuildings"] += 1
        found = castle["cells"][-1:]
    cell = rng.choice(found)
    if kind != "statue" and rng.random() < 0.15:
        castle["demolished"].append(cell[0])
    vec["op"] = ["cell", owner, cell[0], int(kind == "wall" and rng.random() < 0.3)]
    return vec


def generate(exe):
    size, full, groups = exe.read(rc.SIZE, 0x36), exe.read(0x53516C, 0x22), exe.read(rpv.GROUPS, 0x22)
    rng, machine, out = random.Random(SEED), Machine(exe), []
    for n in range(VECTORS):
        vec = make_vector(rng, n, size, full)
        machine.load(vec, size, groups)
        vec["want"] = machine.run(vec)
        out.append(vec)
    return out


def shared_loss_levels():
    """Campaign records (chapter, level, k, player) whose word +0xc4 has 1 in the top two bits."""
    records = importlib.util.module_from_spec(_spec)
    _spec.loader.exec_module(records)
    out = []
    for r in records.load(os.path.join(HERE, "..")):
        word = struct.unpack_from("<H", r["payload"], LEVEL_WORD - 0x2399880)[0]
        if word >> 14 == 1:
            out.append((r["c"], r["n"], r["k"], word & 0x3FFF))
    return out


def summary(vectors):
    """What the vectors exercise; the selfcheck and the notes quote these numbers."""
    s = dict.fromkeys(("removals", "reshapes", "cells_removed", "walls_changed", "gold_lost", "gold_split_again",
                       "people_lost", "shared_people", "byte_wrap", "table_full", "demolished", "statue_with_people",
                       ), 0)
    for v in vectors:
        want = v["want"]
        s["removals" if v["op"][0] == "cell" else "reshapes"] += 1
        s["cells_removed"] += sum(e[0] == "c" for e in want["events"])
        s["demolished"] += any(c["demolished"] for c in v["castles"])
        people = [e for e in want["events"] if e[0] == "p"]
        s["people_lost"] += bool(people)
        lost = sum(int(e.split(":")[1]) for e in people)
        s["table_full"] += want["figures"] - v["figures"] < lost
        s["statue_with_people"] += bool(people) and len(want["events"]) > 2
        s["gold_split_again"] += bool(want["split"])
        for p, (old, new) in enumerate(zip(v["castles"], want["castles"])):
            types = {r[0]: r[1] for r in old["cells"]}
            s["walls_changed"] += sum(types[r[0]] != r[1] for r in new["changed"])
            s["gold_lost"] += sum(new["wealth"][:2]) < sum(old["wealth"][:2])
            s["shared_people"] += new["wealth"][9] != old["wealth"][9] and not any(
                e.startswith("p%d:" % p) for e in people)
            s["byte_wrap"] += old["wealth"][7] >= 256 and new["wealth"][9] != old["wealth"][9]
    return s


def main(argv):
    paths = [a for a in argv if not a.startswith("--")]
    exe = rc.Exe(paths[0] if paths else os.path.join(HERE, "..", "extracted", "exe", "Ballerburg.exe"))
    table = exe.read(SHAPES, 32)
    print("wall shapes per mask 0..15 (shape/turn):", " ".join("%d/%d" % tuple(table[i:i + 2])
                                                               for i in range(0, 32, 2)))
    assert table == bytes.fromhex(SHAPE_TABLE), "wall shape table differs"
    levels = shared_loss_levels()
    print("levels where the attacker shares lost people (chapter, level, k, player):", levels)
    assert levels == [(2, 7, 1, 3)]
    try:
        import unicorn  # noqa: F401
    except ImportError:
        print("emulation NOT run: pip install unicorn")
        return 1
    vectors = generate(exe)
    s = summary(vectors)
    print(", ".join("%s %d" % kv for kv in s.items()))
    if "--write" in argv:
        with open(GOLDEN, "w") as f:
            f.write("[\n" + ",\n".join(json.dumps(v, separators=(",", ":")) for v in vectors) + "\n]\n")
        print("wrote", os.path.relpath(GOLDEN))
    assert all(s.values()), "a case is not covered"
    if "--selfcheck" in argv:
        with open(GOLDEN) as f:
            assert json.load(f) == vectors, "tools_src/golden/removal_losses.json differs from the original code"
        print("selfcheck ok: %d vectors equal the emulated original" % len(vectors))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
