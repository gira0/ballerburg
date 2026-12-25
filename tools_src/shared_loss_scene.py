#!/usr/bin/env python3
"""Who loses people when a Bauernhaus of player 3 falls in mission 2.7 (P2.13b), run in an emulator.

Usage: python3 -I tools_src/shared_loss_scene.py [--selfcheck] [EXE [CPR_FOLDER]]
       (needs `pip install unicorn` and the converted files of `npm run assets`, extracted_out/port/cpr)

Starts mission 2.7 with the original start code (tools_src/level_start_vectors.py), then makes one Bauernhaus of player 3
fall in three ways and prints how many people each side lost:
  steer  player 0 runs a flight-steering order (start handler 0x40a230), then the house is removed (0x405c20)
  stale  player 3 ran the last such order, then area damage of a fire (0x405670) burns the house down
  fire0  player 0 ran the last such order, then the same fire
0x405c20 and 0x405670 are called directly; no shot is flown and no fire is lit by the game. Prints numbers only.
"""
import importlib.util
import os
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location("level_start_vectors", os.path.join(HERE, "level_start_vectors.py"))
ls = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(ls)
rc, iv = ls.rc, ls.iv

ACTOR, PEOPLE, LOST, CASTLE_X = 0x23B4300, 0x237F4A8, 0x23809EE, 0x237F478
REMOVE, FIRE_DAMAGE, STEER_START = 0x405C20, 0x405670, 0x40A230
FARM, OWNER, RECORD = 0x12, 3, 900
DAMAGE_TABLE = 0x535190
WANT = {"steer": (11, 11), "stale": (0, 22), "fire0": (11, 11)}  # people lost by player 0 and by player 3


def short(m, at):
    return struct.unpack("<h", m.uc.mem_read(at, 2))[0]


def farms(m):
    return [c for c in m.castle(OWNER)["cells"] if c[1] == FARM]


def position(m, cell):
    """World x, z of a building's middle, as 0x41f420 computes it."""
    _, kind, bx, by, _, _ = cell
    o = OWNER * rc.STRIDE
    x0 = struct.unpack("<b", m.uc.mem_read(CASTLE_X + o, 1))[0] * 0x400
    z0 = -struct.unpack("<b", m.uc.mem_read(CASTLE_X + 1 + o, 1))[0] * 0x400
    half = m.b(0x536480 + kind) * 0x80
    u, v = bx * 0x100 + half, by * 0x100 + half
    rot = m.b(0x237F486 + o)
    x, z = [(x0 + u, z0 - v), (x0 - v, z0 - u), (x0 - u, z0 + v), (x0 + v, z0 + u)][rot]
    return struct.unpack("<hh", struct.pack("<HH", x & 0xFFFF, z & 0xFFFF))  # 16-bit sums, as the original


def run(m, case, how):
    m.start(case)
    by = OWNER if how == "stale" else 0
    record = rc.QUEUE + 64 * RECORD
    m.w(record, bytes(64))
    m.w(record + 0xE, bytes([by]))
    m.call(STEER_START, RECORD)
    assert m.b(ACTOR) == by
    farm = farms(m)[0]
    before = [(short(m, PEOPLE + p * rc.STRIDE), short(m, LOST + p * rc.STRIDE)) for p in (0, OWNER)]
    count = len(farms(m))
    if how == "steer":
        m.call(REMOVE, OWNER, farm[0], 0)
    else:
        # Durability down to what one round of fire damage takes away, then one round.
        m.w(rc.CELL + OWNER * rc.STRIDE + 12 * farm[0] + 4, bytes([1]))
        assert m.b(DAMAGE_TABLE + FARM) > 0
        x, z = position(m, farm)
        m.call(FIRE_DAMAGE, x, z, 0, 0)
    after = [(short(m, PEOPLE + p * rc.STRIDE), short(m, LOST + p * rc.STRIDE)) for p in (0, OWNER)]
    assert m.b(ACTOR) == by, "the removal or the fire changed the actor byte"
    return {"farms": (count, len(farms(m))), "people": [(b[0], a[0]) for b, a in zip(before, after)],
            "lost": tuple(a[1] - b[1] for b, a in zip(before, after))}


def main(argv):
    paths = [a for a in argv if not a.startswith("--")]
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
    m = ls.Machine(rc.Exe(path), ls.read_files(folder))
    case = ls.cases()["mission 2.7"]
    got = {}
    for how in WANT:
        r = run(m, case, how)
        got[how] = r["lost"]
        print("%-5s farms of player 3: %d -> %d, people player 0 %d -> %d, player 3 %d -> %d" %
              ((how, *r["farms"]) + r["people"][0] + r["people"][1]))
    if "--selfcheck" in argv:
        assert got == WANT, got
        print("selfcheck ok: the three cases lose %s" % WANT)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
