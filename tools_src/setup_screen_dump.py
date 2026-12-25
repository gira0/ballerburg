#!/usr/bin/env python3
"""The controls and drop down boxes that the two match setup builders 0x474560 and 0x4782e0 create (P1.18l).

Usage: python3 -I tools_src/setup_screen_dump.py [--selfcheck] [EXE [MAIN_CPR]]
Needs `pip install unicorn` (uses the emulator of ui_layout.py).

Runs both builders of the user's own EXE, with an options block and the user's own text table, and prints every
control (id, type, state, rectangle, handlers, the options slot that keeps its pointer) and every drop down box
(state, selected entry, entry texts). The output holds game text: do not commit it.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import profile_screens as ps  # noqa: E402
import ui_layout as ui  # noqa: E402

FREE_GAME, HOTSEAT = 0x474560, 0x4782E0
OPTIONS, PHRASE_POINTERS, PHRASE_TEXT = 0x52DCB4, 0x535808, 0x1800000
ENEMIES, LEVEL, MAP, REALM, MODE = 0x534E9A, 0x534E9B, 0x534E9C, 0x2378CA3, 0x2378CA2
PROFILE, PROFILE_NAMES, PROFILE_USED, PLAYERS = 0x2399D40, 0x2399D41, 0x2399DFC, 0x2219B84


def run(exe, table, builder, pokes=()):
    e = ui.Emu(exe, 800)
    blob, offsets = table
    e.u.mem_write(PHRASE_TEXT, bytes(blob))
    for i, o in enumerate(offsets):
        e.w32(PHRASE_POINTERS + 4 * i, PHRASE_TEXT + o)
    for i in range(10):
        e.u.mem_write(PROFILE_NAMES + 16 * i, b"Profile%d\0" % i)
    block = e.alloc(0x400)
    e.w32(OPTIONS, block)
    for a, v in pokes:
        e.u.mem_write(a, v)
    e.call(builder, 0, 0, 0, 0)
    assert not e.errors, e.errors
    items = [dict(e.item(s, p), at=p, hint=e.s32(p + 0x30)) for s, p in e.items]
    slots = {e.r32(block + o): o for o in range(4, 0x1C0, 4) if e.r32(block + o) >= ui.HEAP}
    boxes = {}
    for o in range(0xE8, 0x148, 4):
        box = e.r32(block + o)
        if box < ui.HEAP or e.r32(box + 0x24) < ui.HEAP:
            continue
        data = e.r32(box + 0x24)
        array, n = e.r32(data + 4), e.r32(data + 0x10)
        rows = []
        for i in range(n):
            q = e.r32(array + 16 * i + 4)
            rows.append(e.cstr(q) if q else "")
        boxes[o] = {"id": e.s32(box + 4), "state": e.s32(box + 8), "rect": tuple(e.s32(box + 0xC + 4 * i)
                    for i in range(4)), "selected": e.s32(box + 0x20), "rows": rows}
    for d in items:
        d["slot"] = slots.get(d["at"])
    return e, block, items, boxes


def players(e):
    return [bytes(e.u.mem_read(PLAYERS + 72 * i, 0x1C)) for i in range(4)]


def selfcheck(exe, table):
    pokes = [(ENEMIES, b"\x02"), (LEVEL, b"\x04"), (MAP, b"\x05"), (REALM, b"\x01"), (MODE, b"\x02")]
    e, block, items, boxes = run(exe, table, FREE_GAME, pokes)
    assert (len(items), len(boxes)) == (196, 22), (len(items), len(boxes))
    assert [len(boxes[o]["rows"]) for o in (0xE8, 0xEC, 0xF0, 0x104, 0x110, 0x120, 0x134)] == [2, 29, 4, 11, 3, 5, 5]
    assert (boxes[0xEC]["selected"], boxes[0x120]["selected"], e.s32(block + 0x10)) == (6, 1, 2)
    assert [boxes[o]["selected"] for o in (0xF4, 0xF8, 0x104, 0x108, 0x10C)] == [1, 1, 4, 4, 0]
    assert [boxes[o]["state"] for o in (0xF4, 0xF8, 0xFC, 0x114, 0x118, 0x124, 0x128, 0x12C)] \
        == [2, 2, 0, 2, 2, 2, 2, 0]
    assert sorted(d["id"] for d in items if 1000 <= d["id"] < 1100) == list(range(1000, 1015))
    pokes = [(PROFILE_USED, b"\xff\x00\xff\x01" + b"\xff" * 6), (PROFILE, b"\x01")]
    e, block, items, boxes = run(exe, table, HOTSEAT, pokes)
    assert (len(items), len(boxes)) == (162, 22), (len(items), len(boxes))
    assert e.s32(block + 0x10) == 4 and bytes(e.u.mem_read(0x534E90, 2)) == b"\x01\x03"
    assert [boxes[o]["selected"] for o in (0x110, 0x114, 0x118, 0x11C)] == [0, 1, 2, 2]
    assert [boxes[o]["state"] for o in (0xF0, 0x104, 0x110, 0x118, 0x120, 0x128)] == [3, 3, 2, 3, 2, 3]
    assert [players(e)[i][0x18] for i in range(2)] == [1, 3]
    assert sorted(d["id"] for d in items if 1000 <= d["id"] < 1100) == [1000, 1001, 1002, 1003, 1004, 1005, 1006,
                                                                       1007, 1008, 1010, 1012]
    assert [d["id"] for d in items if d["slot"] in range(0x24, 0x38, 4)] == [1, 2, 3, 4]
    print("selfcheck ok: 196 controls and 22 boxes (0x474560), 162 and 22 (0x4782e0, two profiles)")


def main():
    paths = [a for a in sys.argv[1:] if not a.startswith("--")]
    exe = ui.Exe(paths[0] if paths else "extracted/exe/Ballerburg.exe")
    data = open(paths[1] if len(paths) > 1 else "extracted/Data/Main.cpr", "rb").read()
    table = ps.text_table(data, 0x1020, 0x9840)
    if "--selfcheck" in sys.argv:
        return selfcheck(exe, table)
    for builder in (FREE_GAME, HOTSEAT):
        _e, _block, items, boxes = run(exe, table, builder)
        print("%#x: %d controls" % (builder, len(items)))
        for d in items:
            print("  id %5d type %d state %d  %4d,%4d %3dx%3d  hint %3d  hover %#x press %#x release %#x slot %s" % (
                d["id"], d["kind"], d["state"], d["x"], d["y"], d["w"], d["h"], d["hint"], d["hover"], d["press"],
                d["click"], "-" if d["slot"] is None else "%#x" % d["slot"]))
        for o, b in boxes.items():
            print("  box %#x id %d state %d at %d,%d %dx%d selected %d rows %s" % (
                (o, b["id"], b["state"]) + b["rect"] + (b["selected"], b["rows"])))


if __name__ == "__main__":
    main()
