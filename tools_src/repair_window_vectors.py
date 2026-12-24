#!/usr/bin/env python3
"""Golden vectors of the automatic repair window, screen 7 (P8.3t).

Usage: python3 -I tools_src/repair_window_vectors.py [--write | --selfcheck] [EXE]
Needs `pip install unicorn` (shares the emulator of battle_paint.py).

Runs the original window code of the user's own EXE on made-up castles: the unpacking of the priority words when the
window opens (0x438fd0), its buttons (0x45ec40..0x45ed60, gold 0x45efc0/0x45f000), the lock of the panel button
(set by 0x45a340) and the counts and conditions of its five rows (painter 0x4563d0). The result holds numbers only.

  --write      write tools_src/golden/repair_window.json
  --selfcheck  compare a fresh run with that file and assert the facts the port relies on
"""
import json
import os
import random
import struct
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import battle_paint as bp  # noqa: E402
from battle_paint import u8, u32, cell, i16  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GOLDEN = os.path.join(ROOT, "tools_src", "golden", "repair_window.json")
OPEN, GOLD_DOWN, GOLD_UP, SCREEN_REPAIR = 0x438FD0, 0x45EFC0, 0x45F000, 7
PRESS = [0x45EC40 + 0x20 * i for i in range(10)]           # row 0 down, row 0 up, row 1 down, ...
WORDS, THRESHOLD, KEEP, TABLE, LOCK, ROWS = 0x237F434, 0x237F440, 0x237F441, 0x51A93E, 0x5608DC, 0x51A938
FULL, CATEGORY = 0x53516C, 0x51A960
PANEL = 0x45A340
START = (0x55555555, 0x44551554, 1)


class Run:
    def __init__(self, exe, state):
        self.e = e = bp.Paint(exe, 800)
        for a, v in list(bp.common().items()) + list(state.items()) + [(bp.SCREEN, u8(SCREEN_REPAIR))]:
            e.u.mem_write(a, v)

    def read(self, a, n):
        return bytes(self.e.u.mem_read(a, n))

    def call(self, f):
        self.e.call(f)
        if self.e.errors:
            raise RuntimeError("%#x: %s" % (f, self.e.errors))

    def table(self):
        return [self.read(TABLE + 8 * i, 1)[0] for i in range(5)]

    def words(self):
        return list(struct.unpack("<3I", self.read(WORDS, 12)))


def opened(exe, rng):
    out = []
    for words in [START, (0, 0, 0)] + [tuple(rng.getrandbits(32) for _ in range(3)) for _ in range(6)]:
        r = Run(exe, {WORDS: u32(*words)})
        r.call(OPEN)
        out.append({"words": list(words), "table": r.table()})
    return out


def pressed(exe, rng):
    out = []
    for n in range(6):
        words = START if n == 0 else tuple(rng.getrandbits(32) for _ in range(3))
        r = Run(exe, {WORDS: u32(*words)})
        r.call(OPEN)
        steps = []
        for _ in range(16):
            button = rng.randrange(10)
            r.call(PRESS[button])
            steps.append({"row": button // 2, "by": 1 if button & 1 else -1, "table": r.table(), "words": r.words()})
        out.append({"words": list(words), "steps": steps})
    return out


def gold(exe):
    out = []
    for keep in (0, 1, 5, 98, 99):
        for by, f in ((-1, GOLD_DOWN), (1, GOLD_UP)):
            r = Run(exe, {KEEP: u8(keep)})
            r.call(f)
            out.append({"keep": keep, "by": by, "after": r.read(KEEP, 1)[0]})
    return out


def lock(exe):
    """The panel button is off (1) without a Steinmetz, after the repair minutes, in HotSeat and in Action."""
    cases = [dict(chapter=c, level=1, mode=m, masons=s, seconds=t, minutes=2)
             for c, m in ((1, 0), (5, 1), (7, 0), (7, 1), (8, 0), (8, 3))
             for s in (0, 1) for t in (0, 120, 121)]
    cases += [dict(chapter=c, level=level, mode=1, masons=1, seconds=0, minutes=2) for c in (1, 5) for level in (8, 9)]
    for case in cases:
        r = Run(exe, {0x2378C75: u8(case["chapter"], case["level"], 0), 0x2378CA2: u8(case["mode"]),
                      0x237F4C4: u8(case["masons"]), 0x2378C54: u32(16 * case["seconds"]),
                      0x239997E: u8(case["minutes"])})
        r.call(PANEL)                                      # the frame leaves screen 7 without a Steinmetz
        case["locked"] = r.e.r32(LOCK)
    return cases


def rows(exe, rng):
    full = Run(exe, {}).read(FULL, 34)
    out = []
    for n in range(8):
        cells, weapons, state = [], [], {}
        for i in range(rng.randrange(1, 40) if n else 0):
            kind = rng.choice([0, 3, 12, 15, 16, 17, 18, 19, 20, 21, 22, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33])
            b, c = i % 8 * 3, i // 8 * 3
            cells.append({"type": kind, "b": b, "c": c, "durability": rng.randrange(full[kind] + 1)})
        for i in range(rng.randrange(0, 6) if cells else 0):
            under = cells[rng.randrange(len(cells))]
            kind = rng.choice([0x22, 0x2B, 0x2E, 0x34])
            weapons.append({"type": kind, "b": under["b"], "c": under["c"], "damage": rng.randrange(5)})
        for i, it in enumerate(cells):
            nxt = i + 1 if i + 1 < len(cells) else 255
            state[0x237F4ED + 12 * i] = u8(nxt) + cell(it["type"], it["c"], it["b"]) + u8(0, 0, it["durability"], 0)
            state[0x2380104 + it["b"] + 24 * it["c"]] = u8(i)
        for i, w in enumerate(weapons):
            record = bytearray(36)
            record[0] = i + 1 if i + 1 < len(weapons) else 255
            record[1:3] = cell(w["type"], w["c"], w["b"])
            record[0x1C] = w["damage"]
            state[0x237FF01 + 36 * i] = bytes(record)
        state[0x237F48C] = u8(0 if cells else 255)
        state[0x237F493] = u8(0 if weapons else 255)
        r = Run(exe, state)
        r.call(bp.FRAME)
        got = [struct.unpack("<IB", r.read(ROWS + 8 * i, 5)) for i in range(5)]
        out.append({"cells": cells, "weapons": weapons, "counts": [g[1] for g in got],
                    "health": [g[0] if g[1] else None for g in got]})
    return out


def run(path):
    exe = bp.ui.Exe(path)
    rng = random.Random(8320)
    r = Run(exe, {})
    return {"category": list(r.read(CATEGORY, 34)), "rowType": [r.read(TABLE - 1 + 8 * i, 1)[0] for i in range(5)],
            "open": opened(exe, rng), "press": pressed(exe, rng), "gold": gold(exe), "lock": lock(exe),
            "rows": rows(exe, rng)}


def selfcheck(data):
    with open(GOLDEN) as f:
        assert data == json.load(f), "the golden file differs: run with --write"
    assert data["rowType"] == [29, 0, 20, 24, 31]
    category = data["category"]
    rowed = [[t for t, c in enumerate(category) if c == row] for row in range(5)]
    assert rowed == [[29], list(range(16)), [18, 20], [19, 21, 22, 24, 25, 26, 27], [31, 32]], rowed
    # A button clears every type without a row: of those, the settings a match starts with hold only type 17.
    assert [t for t in range(34) if category[t] == 255 and (START[t >> 4] >> (2 * (t & 15))) & 3] == [17]
    assert [c["after"] for c in data["gold"][:2]] == [0, 1] and data["gold"][-1]["after"] == 99
    assert {c["locked"] for c in data["lock"]} == {0, 1}
    counts = (len(data["open"]), sum(len(p["steps"]) for p in data["press"]), len(data["gold"]), len(data["lock"]),
              len(data["rows"]))
    assert counts == (8, 96, 10, 40, 8), counts
    print("selfcheck ok: %d openings, %d button presses, %d gold steps, %d lock cases, %d castles" % counts)


def main():
    paths = [a for a in sys.argv[1:] if not a.startswith("--")]
    data = run(paths[0] if paths else os.path.join(ROOT, "extracted", "exe", "Ballerburg.exe"))
    if "--write" in sys.argv:
        with open(GOLDEN, "w") as f:
            json.dump(data, f, separators=(",", ":"))
            f.write("\n")
        print("wrote", os.path.relpath(GOLDEN, ROOT))
    else:
        selfcheck(data)


if __name__ == "__main__":
    main()
