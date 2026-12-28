#!/usr/bin/env python3
"""Golden vectors for tearing down an unfinished building (P8.3va): the original 0x4070c0 and its menu handler.

Usage: python3 -I tools_src/teardown_vectors.py [--write | --selfcheck] [EXE]      (needs `pip install unicorn`)

0x4070c0 (player, type, slot) refuses a building (type < 0x22) while its count byte (cell +5, the build ticks left
to the next durability point) is not 0, and returns 1 without writing anything. With 0 it sets the count byte to 1,
queues the removal and returns 0. The menu handler 0x45d5e0 (the Abriss button of the building under the cursor)
calls it and returns 0 whatever it got back.

For every building type with a build time, the original build order (0x406730) and queue pump (0x4079a0) run tick by
tick, and three cases are recorded: the first tick on which the count byte is 0, the first tick on which it is not 0,
and the finished building. Each case calls 0x4070c0 (or the menu handler) and records the answer, the cell's bytes and
the queue, then runs on until the cell is gone or the build is over. --write stores tools_src/golden/teardown.json,
which port/test/teardown.test.ts replays. Drawing, sound and speech calls are stubbed. No game bytes are embedded.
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
GOLDEN = os.path.join(HERE, "golden", "teardown.json")
TEARDOWN, HANDLER = 0x4070C0, 0x45D5E0
HOVER, PLAYER = 0x23A3838, 0x2378C6C           # index of the cell under the cursor, current player
START_CLOCK, TYPES = bp.START_CLOCK, bp.TYPES
BUILDING_LIMIT = 0x22                           # types below this are buildings; the test reads cell +5 for them
QUEUE_BYTES = 64 * 1024                         # the action queue: 1024 records of 64 bytes


def cell_state(m):
    """Durability, flag word and count byte (cell +5) of cell 0; the type word is left out (see the note)."""
    _, flag, dur, count = struct.unpack("<HHBB", m.uc.mem_read(rc.CELL, 6))
    return {"dur": dur, "flag": flag, "count": count}


FINISHED = 0x237F4B6                          # a finished and a started count for each group of building types, 36 bytes
HEAD = 0x237F48C                               # first cell of the castle's list
GOLD = 0x237F420


def standing(m):
    """What is left of the building at tile (10, 10): in the list, on the tile, counted; and the gold."""
    return {"listed": m.uc.mem_read(HEAD, 1)[0] != 255, "tile": m.uc.mem_read(rc.GRID_CELL + 24 * 10 + 10, 1)[0],
            "counted": sum(m.uc.mem_read(FINISHED, 36)), "live": m.uc.mem_read(rc.LIVE_B, 1)[0],
            "gold": struct.unpack("<i", m.uc.mem_read(GOLD, 4))[0]}


def fresh(exe, typ):
    m = bp.Machine(exe)
    m.reset()
    m.w(bp.RESEARCH, b"\0")                     # no Mauerausbau: the cell is finished as ordered
    m.u32(bp.CLOCK, START_CLOCK)
    assert m.call(bp.ORDER, 0, typ, 10, 10, 0) == 0, "order refused"
    m.call(bp.PUMP)
    return m


def step(m, n):
    m.u32(bp.CLOCK, START_CLOCK + 1 + n)
    m.call(bp.PUMP)


def run_out(m, n, limit=4096):
    """Pumps on from tick n until the queue is empty. Returns the tick on which it is."""
    for k in range(n + 1, limit):
        step(m, k)
        if m.word(rc.QHEAD) == 0xFFFF:
            return k
    raise AssertionError("queue never empties")


def seek(m, want, limit=4096):
    """Pumps until the count byte is 0 (want 'zero') or not 0 (want 'nonzero'); returns the tick."""
    for n in range(0, limit):                    # n = 0 is the first pump after the order (clock 1001), as in build_progress
        step(m, n)
        if (cell_state(m)["count"] == 0) == (want == "zero"):
            return n
    raise AssertionError("no tick with count %s" % want)


def case(exe, typ, want):
    """want: 'zero' (first tick with count 0), 'nonzero' (first tick with count not 0), or 'finished'."""
    m = fresh(exe, typ)
    if want == "finished":
        n = run_out(m, 0)
        assert cell_state(m)["dur"] > 0
    else:
        n = seek(m, want)
    before, queue_before = cell_state(m), m.uc.mem_read(rc.QUEUE, QUEUE_BYTES)
    there = standing(m)
    ret = m.call(TEARDOWN, 0, typ, 0)            # type word passed as the ordered type (the same branch below 0x22)
    after, queue_after = cell_state(m), m.uc.mem_read(rc.QUEUE, QUEUE_BYTES)
    rec = {"ordered": typ, "case": want, "tick": n, "before": before, "return": ret, "after": after,
           "queued": queue_after != queue_before}
    if ret != 0:
        # A refusal writes nothing: the cell and the queue are as before.
        assert not rec["queued"] and after == before, "a refusal changed the cell or the queue"
    elif want == "zero":                         # the removal comes on the next tick (0x40a1c0, 0x405c20 with mode 1)
        step(m, n + 1)
        rec["there"], rec["gone"] = there, standing(m)
    return rec


def handler(exe, typ, want):
    """The menu handler 0x45d5e0 with the cell under the cursor (cell 0), with count 0 and with count not 0."""
    m = fresh(exe, typ)
    n = seek(m, want)
    m.w(HOVER, b"\x00")
    m.u32(PLAYER, 0)
    queue_before = m.uc.mem_read(rc.QUEUE, QUEUE_BYTES)
    ret = m.call(HANDLER)
    queued = m.uc.mem_read(rc.QUEUE, QUEUE_BYTES) != queue_before
    return {"ordered": typ, "case": want, "tick": n, "return": ret, "queued": queued}


def generate(exe):
    out = {"cases": [], "handler": []}
    for typ in range(BUILDING_LIMIT):
        time = struct.unpack("<h", exe.read(bp.BUILD_TIME + 2 * typ, 2))[0]
        if time == 0:
            continue
        for want in ("zero", "nonzero", "finished"):
            out["cases"].append(case(exe, typ, want))
        for want in ("zero", "nonzero"):
            out["handler"].append(handler(exe, typ, want))
    return out


def main(argv):
    paths = [a for a in argv if not a.startswith("--")]
    exe = rc.Exe(paths[0] if paths else os.path.join(HERE, "..", "extracted", "exe", "Ballerburg.exe"))
    try:
        import unicorn  # noqa: F401
    except ImportError:
        print("emulation NOT run: pip install unicorn")
        return 1
    result = generate(exe)
    cases, handlers = result["cases"], result["handler"]
    for c in cases:
        if c["case"] == "zero":
            assert c["return"] == 0 and c["queued"] and c["after"]["count"] == 1, c
        elif c["case"] == "nonzero":
            assert c["return"] == 1 and not c["queued"] and c["after"] == c["before"], c
            assert c["after"] == c["before"], c
        else:
            assert c["return"] == 0 and c["queued"] and c["before"]["count"] == 0, c
    assert all(h["return"] == 0 for h in handlers), handlers
    assert all(h["queued"] == (h["case"] == "zero") for h in handlers), handlers
    for c in cases:
        if c["case"] == "zero":
            there, gone = c["there"], c["gone"]
            assert there["listed"] and there["counted"] == 1 and there["tile"] != 255, c
            assert not gone["listed"] and gone["counted"] == 0 and gone["tile"] == 255, c
            assert gone["gold"] == there["gold"], c
    zero = sum(c["case"] == "zero" for c in cases)
    nonzero = sum(c["case"] == "nonzero" for c in cases)
    print("%d building types with a build time; count not 0: %d refused; count 0: %d torn down; finished: %d torn down" % (
        len({c["ordered"] for c in cases}), nonzero, zero, sum(c["case"] == "finished" for c in cases)))
    print("menu handler returns 0 in %d of %d runs" % (sum(h["return"] == 0 for h in handlers), len(handlers)))
    text = json.dumps(result, sort_keys=True, separators=(",", ":"))
    digest = hashlib.sha256(text.encode()).hexdigest()
    print("sha256", digest)
    if "--write" in argv:
        with open(GOLDEN, "w") as f:
            f.write("[\n" + ",\n".join(json.dumps(c, sort_keys=True, separators=(",", ":")) for c in cases) + "\n]\n")
        print("wrote", os.path.relpath(GOLDEN))
    if "--selfcheck" in argv:
        with open(GOLDEN) as f:
            assert json.load(f) == cases, "tools_src/golden/teardown.json differs from the original code"
        print("selfcheck ok")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
