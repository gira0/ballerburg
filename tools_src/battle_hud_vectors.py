#!/usr/bin/env python3
"""Golden vectors for the maps, gauges and compass of the battle screen (P8.4fi): the original painters run in an emulator.

Usage: python3 -I tools_src/battle_hud_vectors.py [--write | --selfcheck] [EXE]      (needs `pip install unicorn`)

Runs the painters of the user's own EXE at 1024x768 on made-up castles and records what they hand to the renderer:
  colours  0x431d40, the loop that turns Gradients.raw into two colour tables, on a made-up file
  maps     0x4517a0 (own castle) and 0x453f90 (other castle), after 0x427e80 found the buildings that others hide
  facing   0x4275e0, which picks the castle for the second map from the direction of the camera or of the weapon
  gauges   0x456bc0 (castle view) and 0x452a40 (weapon view)
  compass  0x458dd0, for turned cameras: castles, wind arrow and the four letters
  badge    0x451310
--write stores tools_src/golden/battle_hud.json, which port/test/battleHud.test.ts replays. --selfcheck compares.
The colour tables hold their own index in the maps and gauges, so that the vectors show which entry was used.
No game bytes, texts or pictures are embedded; the states are invented here.
"""
import json
import math
import os
import random
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import battle_paint as bp  # noqa: E402
import ui_layout as ui  # noqa: E402
from unicorn.x86_const import UC_X86_REG_ESP  # noqa: E402

GOLDEN = os.path.join(HERE, "golden", "battle_hud.json")
SEED = 48
BUILDING_TABLE, WEAPON_TABLE = 0x560918, 0x560D18
EXPAND, EXPAND_END = 0x431D40, 0x431DA6
HIDES, FACING = 0x427E80, 0x4275E0
FULL, FOOTPRINT = 0x53516C, 0x536480
VIEW_HEADING, MODE, CHAPTER = 0x2378C64, 0x2378CA2, 0x2378C75
CAMERA_YAW = 0x40                                             # offset in the camera object at 0x2192068
CELLS, WEAPONS, GRID, DIRECTIONS, OPPONENT = 0x237F4ED, 0x237FF00, 0x2380104, 0x237F484, 0x237F4B3
FIRST_CELL, FIRST_WEAPON = 0x237F48C, 0x237F493
CASTLE_VIEW, WEAPON_VIEW = 2, 4
ROWS, COLS = 32, 24
u8, i16, u32, player = bp.u8, bp.i16, bp.u32, bp.player


def box_of(kind, col, row):
    """World box of a castle's grid as at 0x480a93 (the port's castleBox)."""
    x, z = col * 0x400, -row * 0x400
    a, b = [(ROWS, -COLS), (-COLS, -ROWS), (-ROWS, COLS), (COLS, ROWS)][kind]
    x1, z1 = x + a * 0x100, z + b * 0x100
    return (min(x, x1), max(x, x1) - (kind != 0), min(z, z1), max(z, z1) - 1)


class Run:
    def __init__(self, exe):
        self.exe = exe
        self.full = exe_bytes(exe, FULL, 64)
        self.size = exe_bytes(exe, FOOTPRINT, 64)

    def paint(self, screen, state, yaw=0.0, before=()):
        e = bp.Paint(self.exe, 1024)
        tables = {BUILDING_TABLE: u32(*(0xFF000000 | i for i in range(256))),
                  WEAPON_TABLE: u32(*(0xFF010000 | i for i in range(256)))}
        for a, v in [*bp.common().items(), *tables.items(), *state.items(), (bp.SCREEN, u8(screen))]:
            e.u.mem_write(a, v)
        for b in bp.SCREENS[screen]:
            e.call(b)
        for call in before:
            e.call(*call)
        e.u.mem_write(e.r32(0x2192068) + CAMERA_YAW, struct.pack("<f", yaw))
        e.log = True
        e.call(bp.FRAME)
        if e.errors:
            raise RuntimeError("screen %d: %s" % (screen, e.errors))
        return e.calls


def exe_bytes(exe, a, n):
    return bytes(ui.Emu(exe, 1024).u.mem_read(a, n))


def castle(run, rng, p, kind, col, row):
    """A made-up castle: its state and the description for the port."""
    state = {player(p, 0x237F47C): i16(*box_of(kind, col, row)), player(p, 0x237F486): u8(kind)}
    grid, cells, weapons = bytearray(b"\xff" * (ROWS * COLS)), [], []
    types = [t for t in range(0x1E) if run.full[t] and run.size[t]]
    for _ in range(60):
        t = rng.choice(types)
        n = run.size[t]
        # Close together, so that some hide others.
        b, c = rng.randrange(4, 26 - n), rng.randrange(3, 21 - n)
        tiles = [(b + i) * COLS + c + j for i in range(n) for j in range(n)]
        if any(grid[k] != 0xFF for k in tiles):
            continue
        for k in tiles:
            grid[k] = len(cells)
        cells.append([t, b, c, rng.choice([run.full[t], rng.randint(0, run.full[t])])])
    for i, (t, b, c, hp) in enumerate(cells):
        if t in (0x0D, 0x0E, 0x0C) and len(weapons) < 6:
            weapons.append([0x22 + rng.randrange(16), b, c])
        state[player(p, CELLS) + 12 * i] = u8(i + 1 if i + 1 < len(cells) else 255) + bp.cell(t, b, c) + u8(0, 0, hp, 0)
    for i, (t, b, c) in enumerate(weapons):
        r = bytearray(bp.weapon(i + 1 if i + 1 < len(weapons) else 255, 0x23))
        r[1:3] = bp.cell(t, b, c)
        state[player(p, WEAPONS) + 0x24 * i + 1] = bytes(r)
    state[player(p, FIRST_CELL)] = u8(0)
    state[player(p, FIRST_WEAPON)] = u8(0 if weapons else 255)
    state[player(p, GRID)] = bytes(grid)
    return state, {"start": {"type": kind, "col": col, "row": row}, "cells": cells, "weapons": weapons}


def squares(calls, lo, hi, x, y):
    """Filled squares of a painter, relative to the map, with the table entry as [table, index] or the colour."""
    out = []
    for c in calls:
        if lo <= c["site"] < hi and c["kind"] == "fill" and c["box"][2] == c["box"][3] < 161:
            out.append([c["box"][0] - x, c["box"][1] - y, c["box"][2], c["color"] & 0xFFFFFF])
    return out


def maps(run, rng):
    out = []
    for n in range(24):
        spots = [(rng.randrange(-23, -8), rng.randrange(-23, 23)), (rng.randrange(8, 23), rng.randrange(-23, 23))]
        rng.shuffle(spots)
        state, me = castle(run, rng, 0, rng.randrange(4), *spots[0])
        more, other = castle(run, rng, 1, (n >> 1) & 3, *spots[1])
        state.update(more)
        way = rng.randrange(8)
        chapter = (0, 0) if n % 6 else (7, 0)
        state.update({player(0, DIRECTIONS): struct.pack("<H", way << 4), player(0, OPPONENT): u8(1), 0x23A3836: u8(255),
                      CHAPTER: u8(*chapter), MODE: u8(0)})
        before = [(HIDES, 0, 1, i) for i in range(len(other["cells"]))]
        calls = run.paint(CASTLE_VIEW, state, before=before)
        out.append({"me": me, "other": other, "way": way, "weaponTable": chapter[0] == 7,
                    "own": squares(calls, 0x4517A0, 0x451E70, 23, 585), "enemy": squares(calls, 0x453F90, 0x454860, 838, 585)})
    return out


def facing(run, rng):
    out = []
    for n in range(60):
        state, starts = {}, []
        for p in range(4):
            start = (rng.randrange(4), (-1 if p & 1 else 1) * rng.randrange(8, 23), (-1 if p & 2 else 1) * rng.randrange(8, 23))
            starts.append(start)
            state.update({player(p, 0x237F47C): i16(*box_of(*start)), player(p, 0x237F486): u8(start[0]),
                          player(p, 0x237F478): u8(start[1], start[2]), player(p, FIRST_CELL): u8(255),
                          player(p, 0x237F499): u8(255)})
        # Mostly near the direction of one of the others, since the view catches a castle in a narrow cone only.
        boxes = [box_of(*start) for start in starts]
        middle = [((x0 + x1) >> 1, (z0 + z1) >> 1) for x0, x1, z0, z1 in boxes]
        aim = middle[rng.randrange(1, 4)]
        near = round(math.atan2(aim[0] - middle[0][0], aim[1] - middle[0][1]) * 2048 / math.pi) + rng.randrange(-200, 200)
        heading = near & 4095
        state[VIEW_HEADING] = u32(heading)
        case = {"starts": starts, "heading": heading}
        screen = CASTLE_VIEW
        if n % 2:
            screen = WEAPON_VIEW
            step = ((starts[0][0] * 1024 - near) * 16 // 91) % 720
            b, c = rng.randrange(28), rng.randrange(20)
            target = [0x7FFF, 0x7FFF] if n % 4 == 1 else [rng.randrange(-20000, 20000), rng.randrange(-20000, 20000)]
            state.update({player(0, GRID): u8(*[0] * (ROWS * COLS)), player(0, CELLS): u8(255) + bp.cell(0x0C, b, c) + u8(0, 0, 9, 0),
                          0x23A3838: u8(0), WEAPONS + 2: bp.cell(0x23, b, c), WEAPONS + 0x12: struct.pack("<H", step),
                          WEAPONS + 0x18: i16(*target)})
            case = {"starts": starts, "step": step, "at": [b, c], "size": run.size[0x0C], **({} if n % 4 == 1 else {"target": target})}
        e = bp.Paint(run.exe, 1024)
        for a, v in [*bp.common().items(), *state.items(), (bp.SCREEN, u8(screen))]:
            e.u.mem_write(a, v)
        e.call(FACING, 0)
        if e.errors:
            raise RuntimeError(e.errors)
        out.append({**case, "faces": e.u.mem_read(OPPONENT, 1)[0]})
    return out


def bar(calls, x):
    """The drawing calls of a gauge whose bar starts at x: [kind, offset, width, colour]."""
    return [[c["kind"], c["box"][0] - x, c["box"][2], c["color"]] for c in calls
            if c["kind"] in ("stretch", "fill") and c["box"][1] in (627, 629) and x <= c["box"][0] <= x + 172]


def gauges(run, rng):
    building, ready, reload = [], [], []
    for _ in range(20):
        t = rng.choice([12, 13, 14, 18, 20, 29])
        hp = rng.randint(0, run.full[t])
        state = {CELLS: u8(1) + bp.cell(t, 5, 6) + u8(0, 0, hp, 0), 0x23A3836: u8(0)}
        building.append([t, hp, bar(run.paint(CASTLE_VIEW, state), 243)])
        hp = rng.randint(0, run.full[14])
        state = {CELLS + 12: u8(255) + bp.cell(14, 12, 10) + u8(0, 0, hp, 0)}
        ready.append([14, hp, bar(run.paint(WEAPON_VIEW, state), 608)])
    table = exe_bytes(run.exe, 0x535192, 64)
    for t in (0x22, 0x23, 0x2B, 0x2C):
        for _ in range(4):
            left = rng.randint(1, 16 * table[t])
            r = bytearray(bp.weapon(255, t, reload=left))
            reload.append([left, 16 * table[t], bar(run.paint(WEAPON_VIEW, {WEAPONS + 1: bytes(r)}), 243)])
    return {"building": building, "weapon": ready, "reload": reload}


def compass(run, rng):
    out = []
    for n in range(24):
        yaw = 0.0 if n < 4 else round(rng.uniform(-3, 3), 3)
        state = {0x2378C54: u32(16 * 4000)}
        for p in range(4):
            x, z = (0, 0) if p == 0 else (rng.randrange(-20000, 20000), rng.randrange(-20000, 20000))
            state[player(p, 0x237F47C)] = i16(x - 4096, x + 4096, z - 3000, z + 3000)
        wind = [rng.randrange(-60, 60), rng.randrange(-60, 60)]
        # The base wind stays 0: the arrow and the ball treat its x differently in the original (see the notes).
        state.update({0x2399868: u32(0, 0), 0x2384C60: struct.pack("<512i", *wind * 256)})
        at = [[(a + b) >> 1 for a, b in ((v[0], v[1]), (v[2], v[3]))]
              for v in (struct.unpack("<4h", state[player(p, 0x237F47C)]) for p in range(4))]
        calls = [c for c in run.paint(CASTLE_VIEW, state, yaw) if 0x458DD0 <= c["site"] < 0x4598C0]
        out.append({
            "yaw": yaw, "castles": at, "wind": wind,
            "markers": [[*c["box"][:2], c["color"]] for c in calls if c["site"] == 0x4591ED],
            "arrow": [c["box"] for c in calls if c["kind"] == "poly"],
            "letters": [c["box"][:2] for c in calls if c["kind"] == "text" and c["site"] >= 0x459770]})
    return out


def colours(run):
    raw = bytes((i * 89 + 17) & 255 for i in range(1536))
    e = ui.Emu(run.exe, 1024)
    esp = 0x600000 + ui.BASE
    e.u.mem_write(esp + 0x48, raw)
    e.u.reg_write(UC_X86_REG_ESP, esp)
    e.u.emu_start(EXPAND, EXPAND_END)
    return {"raw": [89, 17], "building": list(struct.unpack("<256I", e.u.mem_read(BUILDING_TABLE, 1024))),
            "weapon": list(struct.unpack("<256I", e.u.mem_read(WEAPON_TABLE, 1024)))}


def badge(run):
    out = []
    for count in ((0, 7, 0, 0), (30, 7, 0, 9), (255, 0, 0, 12), (0, 0, 0, 0), (3, 3, 0, 0)):
        calls = [c for c in run.paint(CASTLE_VIEW, {0x23854A0: u32(*count)}) if 0x451310 <= c["site"] < 0x4513F0]
        text = [c for c in calls if c["kind"] == "text"]
        out.append([list(count), text[0]["color"] if text else None])
    return out


def collect(exe):
    run, rng = Run(exe), random.Random(SEED)
    return json.loads(json.dumps({"colours": colours(run), "maps": maps(run, rng), "facing": facing(run, rng),
                                  "gauges": gauges(run, rng), "compass": compass(run, rng), "badge": badge(run)}))


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    exe = ui.Exe(args[0] if args else os.path.join(HERE, "..", "extracted", "exe", "Ballerburg.exe"))
    data = collect(exe)
    n = {k: len(v) for k, v in data.items()}
    hidden = sum(len(m["other"]["cells"]) + len(m["other"]["weapons"]) - len(m["enemy"]) for m in data["maps"])
    if "--write" in sys.argv:
        with open(GOLDEN, "w") as f:
            json.dump(data, f, separators=(",", ":"))
            f.write("\n")
    elif "--selfcheck" in sys.argv:
        with open(GOLDEN) as f:
            assert data == json.load(f), "the painters give other values than %s" % GOLDEN
        assert (n["maps"], n["facing"], n["compass"], n["badge"]) == (24, 60, 24, 5), n
        assert {f["faces"] for f in data["facing"]} == {0, 1, 2, 3}
        assert hidden == 39, hidden
        print("selfcheck ok: %s; %d hidden pieces on the maps" % (n, hidden))
        return
    print(n, "hidden:", hidden)


if __name__ == "__main__":
    main()
