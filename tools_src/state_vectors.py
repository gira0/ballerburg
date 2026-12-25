#!/usr/bin/env python3
"""Golden vectors for small state-only functions (P7.8b): the original code emulated.

Usage: python3 -I tools_src/state_vectors.py [--write | --selfcheck] [EXE]      (needs `pip install unicorn`)

Runs the original functions of the user's own EXE on made-up memory:
  tax      0x486cf0 and 0x486d30 from every byte value for each of the four players, and the only reader that sets the
           people growth, 0x4180a0, with and without a windmill (its counter as 0x4210e0 reads it)
  sums     0x401360 on random density grids, against the Python reference terrain_rng.py
  draws    0x4013b0 with limits below and above 15 bits, against terrain_rng.py (result and generator state)
  scatter  0x4013f0 with all it calls (0x401360, 0x4013b0, 0x411ef0, 0x401540, 0x44d0c0): every ground object of a
           level, including three hand-made grids that show the three bugs of the placement
  gifts    0x407400, then the queue pump 0x4079a0 (0x40a040 pays, 0x406730 queues the delivery); the refusing flag,
           the network branch (0x49c310 stubbed) and two gifts ordered on the same tick
--write stores tools_src/golden/state.json, which port/test/state.test.ts replays. --selfcheck compares.
The inputs are made up (a seeded generator that the test repeats). No game bytes are embedded.
"""
import hashlib
import importlib.util
import json
import os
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
ref = load("terrain_rng")
GOLDEN = os.path.join(HERE, "golden", "state.json")

STRIDE = rc.STRIDE
TAX_UP, TAX_DOWN, GROWTH, TAX, GROWTH_WORD = 0x486CF0, 0x486D30, 0x4180A0, 0x237F4B0, 0x237F4AA
CLASS, COUNTERS = 0x536520, 0x237F4B6
SUMS, DRAW, SCATTER, SEED_VA, HEIGHT_PTR = 0x401360, 0x4013B0, 0x4013F0, 0x53C3B8, 0x2398518
FIRST_OBJECT, COUNT, OBJECTS, OBJECT, CELL_PTRS, LIGHT = 0x2192060, 0x21D6118, 0x2192118, 0x44, 0x218AEEC, 0x2177B70
GIFT, SEND, GOLD, FLAG, NEXT_SEQ = 0x407400, 0x49C310, 0x237F420, 0x237F4A7, 0x2378C68
WINDMILL, HEAP_WORD = 0x19, 0x750064
GRID_AT, SUMS_AT, HEIGHTS_AT, OBJECT_AT = 0x2600000, 0x2610000, 0x2630000, 0x2660000     # scratch memory


class Machine(bp.Machine):
    STUBS = {**bp.Machine.STUBS, SEND: 3}
    MOST = 50000000                                              # a scatter of 5000 objects needs more than the default


def fill(seed, size, every, most):
    """Made-up bytes; port/test/state.test.ts repeats this."""
    rng = ref.Rand(seed)
    out = []
    for _ in range(size):
        hit = rng.rand() % every == 0
        value = rng.rand() % (most + 1)
        out.append(value if hit else 0)
    return out


def heights(seed):
    rng = ref.Rand(seed)
    return [rng.rand() % 2001 - 1000 for _ in range(128 * 128)]


def signed(value):
    return struct.unpack("<i", struct.pack("<I", value & 0xFFFFFFFF))[0]


# ---- tax ----

def tax(m, exe):
    out = {"up": [], "down": [], "growth": []}
    for player in range(4):
        for name, addr in (("up", TAX_UP), ("down", TAX_DOWN)):
            results = []
            for value in range(256):
                m.reset()
                m.u32(rc.LOCAL, player)
                m.w(TAX + player * STRIDE, [value])
                before = bytes(m.uc.mem_read(0x237F400, 4 * STRIDE))
                m.call(addr)
                after = bytes(m.uc.mem_read(0x237F400, 4 * STRIDE))
                changed = {i for i in range(len(before)) if before[i] != after[i]}
                assert changed <= {TAX + player * STRIDE - 0x237F400}, "writes something else"
                results.append(m.b(TAX + player * STRIDE))
            assert player == 0 or results == out[name], "the players differ"
            out[name] = results
    mills = exe.read(CLASS + WINDMILL, 1)[0]                              # 0x4210e0 reads a counter per class
    assert mills > 2, "the windmill has a counter of its own"
    for windmill in (0, 1):
        for value in range(256):
            m.reset()
            m.w(COUNTERS + 2 * mills, [windmill])
            m.w(TAX, [value])
            m.call(GROWTH, 0)
            out["growth"].append([windmill, value, struct.unpack("<h", m.uc.mem_read(GROWTH_WORD, 2))[0]])
    return out


# ---- running sums and draws ----

SUM_CASES = [(11, 1, 255), (12, 7, 255), (13, 300, 9), (14, 1, 0)]          # (seed, one cell in, largest value)


def sums(m):
    out = []
    for seed, every, most in SUM_CASES:
        grid = fill(seed, 4096, every, most)
        m.w(GRID_AT, bytes(grid))
        m.w(SUMS_AT, b"\0" * 0x4000)
        total = m.call(SUMS, GRID_AT, SUMS_AT)
        table = list(struct.unpack("<4096I", m.uc.mem_read(SUMS_AT, 0x4000)))
        assert (table, total) == ref.prefix_table(grid), "differs from terrain_rng.py"
        out.append({"seed": seed, "every": every, "most": most, "total": total,
                    "table": hashlib.sha256(",".join(map(str, table)).encode()).hexdigest()})
    return out


LIMITS = [1, 2, 3, 5, 1000, 0x7FFF, 0x8000, 0x8001, 70000, 1000000]


def draws(m):
    """Mask as 0x4013f0 builds it: the smallest 2^n - 1 that is not below the limit."""
    count = 0
    for limit in LIMITS:
        mask = 1
        while mask < limit:
            mask = mask * 2 + 1
        for seed in range(200):
            m.u32(SEED_VA, seed)
            got = m.call(DRAW, mask, limit)
            rng = ref.Rand(seed)
            assert got == ref.pick_masked(rng, mask, limit), "differs from terrain_rng.py"
            assert struct.unpack("<I", m.uc.mem_read(SEED_VA, 4))[0] == rng.state
            count += 1
    for seed in (0, 7):                                                        # mask 0: no draw
        m.u32(SEED_VA, seed)
        assert m.call(DRAW, 0, 5) == 0 and struct.unpack("<I", m.uc.mem_read(SEED_VA, 4))[0] == seed
    return count


# ---- ground objects ----

def put_grids(m, grids, height_seed):
    m.w(GRID_AT, bytes(sum(grids, [])))
    m.w(HEIGHTS_AT - 0x10000, b"\0" * 0x10000)
    m.w(HEIGHTS_AT, struct.pack("<16384h", *heights(height_seed)))
    m.u32(HEIGHT_PTR, HEIGHTS_AT)


def scatter(m, grids, count, seed, height_seed):
    """Every object as [x, z, kind, record floats x y z w h, light corner]."""
    put_grids(m, grids, height_seed)
    m.w(SUMS_AT - 4, struct.pack("<I", HEAP_WORD) + b"\0" * 0x4000)          # the heap word in front of the table
    m.u32(COUNT, 0)
    m.w(OBJECT_AT, b"\0" * 0x200)
    m.u32(FIRST_OBJECT, OBJECT_AT)
    m.u32(SEED_VA, seed)
    m.call(SCATTER, GRID_AT, SUMS_AT, count)
    assert struct.unpack("<I", m.uc.mem_read(SEED_VA, 4))[0] == seed, "the generator state is not restored"
    made = struct.unpack("<i", m.uc.mem_read(COUNT, 4))[0]
    out = []
    for i in range(made):
        raw = bytes(m.uc.mem_read(OBJECTS + OBJECT * i, OBJECT))
        x, y, z, w, h = struct.unpack_from("<5f", raw, 8)
        kind = struct.unpack_from("<i", raw, 0x20)[0]
        pointer = struct.unpack("<I", m.uc.mem_read(CELL_PTRS + 4 * (i + 1), 4))[0]
        # x and z in world units: the record holds them times 1/51.2 as floats, exact to under 0.01
        out.append([round(x * 51.2), round(z * 51.2), kind, y, w, h, (pointer - LIGHT) // 4])
    return out


def placements(objects):
    return ";".join("%d,%d,%d" % tuple(o[:3]) for o in objects)


SCATTER_CASES = [("dense", (21, 1, 255), 2000), ("sparse", (22, 40, 200), 2000), ("few", (23, 900, 3), 2000),
                 ("cap", (24, 5, 100), 5000), ("small", (25, 3, 50), 100), ("none", (26, 1, 0), 2000)]
SCATTER_SEEDS = [1, 4242, 65535]


def one_cell(col, row, value=255):
    grid = [0] * 4096
    grid[col + 64 * row] = value
    return grid


def bug_cases(m):
    """Hand-made grids: which cells the objects of one marked cell end up in (column, row) as the game maps them."""
    cells = lambda objects: sorted({((o[0] >> 10) + 32, (o[1] >> 10) + 32) for o in objects})
    empty = [0] * 4096
    out = {}
    # one marked cell far from the edges, then the same cell in row 0, then a single cell at column 0 row 0
    for name, grid in (("middle", one_cell(10, 20)), ("row 0", one_cell(10, 0)), ("corner", one_cell(0, 0))):
        out[name] = cells(scatter(m, [grid, empty, empty], 300, 9, 30))
    assert out["middle"] == [(10, 19)], "the y axis is not one cell off"
    assert out["row 0"] == [(9, 62)], "a cell in row 0 does not move to the column before, last scanned row"
    assert out["corner"] == [(-1, -1)], "the draw at column 0 does not leave the map"
    return out


def scatters(m):
    out = []
    for name, (grid_seed, every, most), count in SCATTER_CASES:
        grids = [fill(grid_seed + 100 * layer, 4096, every, most) for layer in range(3)]
        for seed in SCATTER_SEEDS:
            objects = scatter(m, grids, count, seed, 31)
            out.append({"name": name, "grid": [grid_seed, every, most], "count": count, "seed": seed, "heights": 31,
                        "made": len(objects), "sha256": hashlib.sha256(placements(objects).encode()).hexdigest(),
                        "sample": objects[::97]})
    return out


# ---- gifts of gold ----

GOLDS = [-200, 0, 1, 500, 999, 1000, 1001, 2000, 70000]


def gift_setup(m, sender, gold, flag, clock=1000):
    m.reset()
    m.u32(bp.CLOCK, clock)
    m.u32(NEXT_SEQ, 0)
    m.u32(GOLD + sender * STRIDE, gold)
    m.w(FLAG + sender * STRIDE, [flag])


def queue(m):
    """Records of the queue: kind, key, start, end, word 0x14, bytes 0x16 and 0x17."""
    i, out = struct.unpack("<h", m.uc.mem_read(rc.QHEAD, 2))[0], []
    while i != -1:
        raw = bytes(m.uc.mem_read(rc.QUEUE + 64 * i, 64))
        start, end = struct.unpack_from("<ii", raw)
        out.append([raw[0xC], raw[0xE], start, end, struct.unpack_from("<h", raw, 0x14)[0], raw[0x16], raw[0x17]])
        i = struct.unpack_from("<h", raw, 0x12)[0]
    return out


def gold_of(m, player):
    return struct.unpack("<i", m.uc.mem_read(GOLD + player * STRIDE, 4))[0]


def gifts(m):
    out = []
    for sender, to in ((0, 1), (2, 3)):
        for gold in GOLDS:
            gift_setup(m, sender, gold, 0)
            m.call(GIFT, sender, to, 1000)
            ordered = queue(m)
            assert ordered == [[0xC, sender | 0x20, 1001, 1001, 1000, sender, to]], ordered
            assert gold_of(m, sender) == gold and m.b(FLAG + sender * STRIDE) == 0, "paid before the start tick"
            m.u32(bp.CLOCK, 1001)
            m.call(bp.PUMP)
            delivery = queue(m)
            assert len(delivery) == 1 and m.b(FLAG + sender * STRIDE) == 1
            record = bytes(m.uc.mem_read(rc.QUEUE + 64 * struct.unpack("<h", m.uc.mem_read(rc.QHEAD, 2))[0], 64))
            # a weapon order (kind 1) of type 0x35; x is the receiver, and it carries 1000 however little was paid
            assert (record[0xC], struct.unpack_from("<3H", record, 0x14)[0],
                    struct.unpack_from("<H", record, 0x18)[0]) == (1, 0x35, 1000) and record[0x16] == to, record.hex()
            out.append({"from": sender, "to": to, "gold": gold, "left": gold_of(m, sender),
                        "delivery": [record[0xC], record[0xE], record.hex()[0x28:0x40]]})
    # refused while the flag is 1; any other value lets it through
    for flag in (1, 2, 255):
        gift_setup(m, 0, 5000, flag)
        m.call(GIFT, 0, 1, 1000)
        assert len(queue(m)) == (0 if flag == 1 else 1)
    # network game: no record, the arguments go to 0x49c310
    gift_setup(m, 0, 5000, 0)
    m.u32(rc.NETMODE, 1)
    m.call(GIFT, 0, 1, 1000)
    assert queue(m) == [] and m.calls(SEND) == [(0, 1, 1000)]
    # two gifts on the same tick: the flag is only set on the start tick
    gift_setup(m, 0, 2500, 0)
    m.call(GIFT, 0, 1, 1000)
    m.call(GIFT, 0, 2, 1000)
    both = len(queue(m))
    m.u32(bp.CLOCK, 1001)
    m.call(bp.PUMP)
    two = {"ordered": both, "deliveries": len(queue(m)), "left": gold_of(m, 0)}
    assert two == {"ordered": 2, "deliveries": 2, "left": 500}, two
    return {"single": out, "twice": two}


def generate(exe):
    m = Machine(exe)
    data = {"tax": tax(m, exe), "sums": sums(m)}
    data["draws"] = draws(m)
    data["scatter"] = scatters(m)
    data["bugs"] = bug_cases(m)
    data["gifts"] = gifts(m)
    return data


def dump(data):
    return json.dumps(data, separators=(",", ":"), sort_keys=True) + "\n"


def main(argv):
    paths = [a for a in argv if not a.startswith("--")]
    exe = rc.Exe(paths[0] if paths else os.path.join(HERE, "..", "extracted", "exe", "Ballerburg.exe"))
    try:
        import unicorn  # noqa: F401
    except ImportError:
        print("emulation NOT run: pip install unicorn")
        return 1
    data = json.loads(dump(generate(exe)))                                     # tuples become lists, as in the file
    t = data["tax"]
    print("tax: 256 values x 4 players per button, %d growth words" % len(t["growth"]))
    print("sums %d, draws %d, scatter %d levels with %d objects, gifts %d" % (
        len(data["sums"]), data["draws"], len(data["scatter"]), sum(s["made"] for s in data["scatter"]),
        len(data["gifts"]["single"])))
    print("bug grids (column, row of the objects):", data["bugs"])
    if "--write" in argv:
        with open(GOLDEN, "w") as f:
            f.write(dump(data))
        print("wrote", os.path.relpath(GOLDEN))
    if "--selfcheck" in argv:
        with open(GOLDEN) as f:
            assert json.load(f) == data, "tools_src/golden/state.json differs from the original code"
        assert t["up"][30] == 35 and t["up"][80] == 80 and t["down"][5] == 0 and t["down"][30] == 25
        assert [len(data["sums"]), data["draws"], len(data["scatter"]), len(data["gifts"]["single"])] == [4, 2000, 18, 18]
        print("selfcheck ok: the golden file equals the emulated original")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
