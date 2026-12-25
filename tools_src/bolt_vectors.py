#!/usr/bin/env python3
"""Golden vectors for the lightning bolt of Blitz, Gewitter and a falling statue (P8.4na): the original, emulated.

Usage: python3 -I tools_src/bolt_vectors.py [--write | --selfcheck] [EXE [DLL]]   (needs `pip install unicorn`)

Runs these functions of the user's own Ballerburg.exe on made-up castles and cells (no game data):
  0x4496a0  the bolt: picks the entry of the model list, its node, the castle's side it is aimed from, length and angles
  0x49fba0  one tick of the model list: the bolt's rotation and scale, and its opacity byte, while its ticks last
  0x502f260 WORLD: the node's world matrix (rotation rows and the place)
The renderer's scene graph calls are answered by the copies of castle_model_vectors.py. The end height of the cell's
type (table 0x51d830) and its footprint (table 0x536480) are passed on in the golden file, so the port test needs no
media. The sound that the bolt starts (0x4a4da0) is not compared here.
--write stores the result in tools_src/golden/bolts.json, which port/test/bolts.test.ts replays.
--selfcheck runs everything again and compares with that file.
"""
import importlib.util
import json
import math
import random
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GOLDEN = ROOT / "tools_src/golden/bolts.json"
_spec = importlib.util.spec_from_file_location("castle_model_vectors", ROOT / "tools_src/castle_model_vectors.py")
cmv = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(cmv)

BOLT, BOLT_TICK, MODEL_LIST_HEAD, PARENT, MATERIAL = 0x4496A0, 0x49FBA0, 0x22229A0, 0x219200C, 0x7000
FREE_LIST_RESET = 0x49F870
ENTRY, ENTRY_SIZE = 0x22277E0, 0x58
END_HEIGHTS, SIZES = 0x51D830, 0x536480
SEEDS = (1, 2, 3)
CASES_PER_SEED = 8
TICKS = 12
FRAMES = (0, 1, 5, 11)


class Machine(cmv.Machine):
    def __init__(self, exe, dll):
        super().__init__(exe, dll)
        self.call(FREE_LIST_RESET)


def f32(bits):
    return struct.unpack("<f", struct.pack("<I", bits & 0xFFFFFFFF))[0]


def bits(value):
    return struct.unpack("<I", struct.pack("<f", value))[0]


def cases(seed):
    """Made-up castles and cells for one seed: castle type (4 is no side: the bolt then points at the castle's start), player, cell."""
    rng = random.Random(seed)
    out = []
    while len(out) < CASES_PER_SEED:
        castle = {
            "type": rng.randrange(5), "player": rng.randrange(4),
            "col": rng.randrange(-8, 9), "row": rng.randrange(-8, 9),
            "ground": rng.randrange(-2048, 1), "x": [rng.randrange(-600, 601), rng.randrange(-600, 601)],
            "z": [rng.randrange(-600, 601), rng.randrange(-600, 601)],
        }
        cell = {"type": rng.choice(cmv.BUILDINGS), "col": rng.randrange(32), "row": rng.randrange(32)}
        out.append({"castle": castle, "cell": cell})
    return out


def run(m, seed_case):
    castle, cell, p = seed_case["castle"], seed_case["cell"], seed_case["castle"]["player"]
    m.clean()
    m.player, m.count = p, {cmv.CELL: 0, cmv.WEAPON: 0, cmv.RUIN: 0}
    m.castle(castle["type"], player=p)
    own = cmv.CASTLE + cmv.STRIDE * p
    m.uc.mem_write(own, struct.pack("<bb", castle["col"], castle["row"]))
    m.uc.mem_write(own + 2, struct.pack("<h", castle["ground"]))
    m.uc.mem_write(own + 4, struct.pack("<hh", *castle["x"]))
    m.uc.mem_write(own + 8, struct.pack("<hh", *castle["z"]))
    i = m.cell(cell["type"], cell["col"], cell["row"], 0, finished=True)
    head = m.u32(MODEL_LIST_HEAD)
    root = m.u32(cmv.MODEL_ROOTS + 4 * p)
    m.i32(PARENT, root)
    m.call(BOLT, p, i)
    entry = m.read("22I", ENTRY + ENTRY_SIZE * head)
    node = entry[4]
    start = entry[2]
    assert entry[3] == TICKS and entry[7] == entry[5] and node, "no bolt was made"
    m.i32(node + 0x144, cmv.POOL + MATERIAL)
    frames = []
    for t in range(max(FRAMES) + 2):
        if t == TICKS:                    # after its ticks the bolt is not moved any more
            m.uc.mem_write(node + 0x50, struct.pack("<I", 0x12345678))
        m.i32(cmv.CLOCK, start + t)
        m.call(BOLT_TICK)
        if t in FRAMES:
            m.uc.reg_write(m.x86.UC_X86_REG_ESI, node)
            m.uc.reg_write(m.x86.UC_X86_REG_EDI, root)
            m.call(cmv.WORLD)
            world = m.read("12f", node + 0x80)
            place = m.read("3f", node + 0xB0)
            frames.append({"t": t, "alpha": m.uc.mem_read(cmv.POOL + MATERIAL, 1)[0],
                           "world": [v for r in range(3) for v in (*world[4 * r:4 * r + 3], place[r])]})
    sentinel_kept = m.u32(node + 0x50) == 0x12345678
    assert sentinel_kept, "the bolt moved after its ticks"
    e_scale, a, b = f32(entry[5]), f32(entry[20]), f32(entry[21])
    return {
        "seed": None, "castle": castle, "cell": cell,
        "endHeight": m.read("f", END_HEIGHTS + 4 * cell["type"])[0],
        "size": m.read("b", SIZES + cell["type"])[0],
        "scale": e_scale, "yaw": a, "pitch": b, "place": list(m.read("3f", node + 0xC0)),
        "ticks": TICKS, "alphaStep": -63, "frames": frames,
    }


def generate(exe, dll):
    m = Machine(exe, dll)
    out = {"ticks": TICKS, "cases": []}
    for seed in SEEDS:
        for c in cases(seed):
            row = run(m, c)
            row["seed"] = seed
            out["cases"].append(row)
    return out


def selfcheck(got):
    assert got == json.loads(GOLDEN.read_text()), "differs from the golden file"
    frames = sum(len(c["frames"]) for c in got["cases"])
    print(f"OK: {len(got['cases'])} bolts from {len(SEEDS)} seeds, {frames} frames checked")


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    exe = args[0] if args else ROOT / "extracted/exe/Ballerburg.exe"
    dll = args[1] if len(args) > 1 else ROOT / "extracted/installer/app/d3d_Dll.dll"
    got = json.loads(json.dumps(generate(exe, dll)))
    if "--write" in sys.argv:
        GOLDEN.write_text(json.dumps(got, separators=(",", ":")) + "\n")
    selfcheck(got)


if __name__ == "__main__":
    main()
