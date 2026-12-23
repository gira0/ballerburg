#!/usr/bin/env python3
"""Golden vectors for the build-up of cell durability (P8.3if): the original order queue run tick by tick.

Usage: python3 -I tools_src/build_progress_vectors.py [--write | --selfcheck] [EXE]      (needs `pip install unicorn`)

For every cell type 0x00..0x21, with and without the Mauerausbau research, places a build order with the original
0x406730 and calls the original queue pump 0x4079a0 once per tick (it runs 0x408100, 0x408570 and 0x408620) until the
order is gone. Each case runs once untouched and once with hits taken off the durability byte on fixed ticks (the
subtraction is done here, for hits the cell survives; the hit code itself is checked by removal_port_vectors.py).
--write stores the result in tools_src/golden/build_progress.json, which port/test/construction.test.ts replays.
--selfcheck runs everything again and compares. Drawing, sound and speech calls are stubbed. No game bytes are embedded.
"""
import hashlib
import importlib.util
import json
import os
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location("removal_callees", os.path.join(HERE, "removal_callees.py"))
rc = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(rc)

GOLDEN = os.path.join(HERE, "golden", "build_progress.json")
CLOCK, IN_PLAY, LEVEL, LIMIT, RESEARCH = 0x2378C54, 0x2378CA0, 0x2378C77, 0x2399978, 0x237F42C
BUILD_TIME, FULL = 0x535090, 0x53516C
ORDER, PUMP = 0x406730, 0x4079A0
START_CLOCK, TYPES, SLOTS = 1000, 0x22, 1024
MAUERAUSBAU = 2


class Machine(rc.Machine):
    # On top of the inherited stubs: wall shapes, redraw, object map entry, win check, UI refresh.
    STUBS = {**rc.Machine.STUBS, 0x42CFF0: 4, 0x449A90: 2, 0x402F30: 6, 0x4174B0: 0, 0x483460: 1, 0x498CC0: 1}

    def reset(self):
        super().reset()
        for i in range(200):                                     # cell free list 0 -> 1 -> ...
            self.w(rc.CELL - 2 + 12 * i, bytes([i + 1 if i < 199 else 255, 255]))
        self.w(0x237F48D, b"\0")
        for i in range(SLOTS):                                   # order free list
            self.w(rc.QUEUE + 64 * i, b"\0" * 64)
            self.w(rc.QUEUE + 64 * i + 0x10, struct.pack("<h", i + 1))
        self.w(LEVEL, b"\0")
        self.w(LIMIT, b"\xc8")
        self.w(IN_PLAY, b"\1")


def run(machine, typ, flags, hits):
    """States (durability, ticks left, countdown) after each pump from the start tick, and the final cell."""
    machine.reset()
    machine.w(RESEARCH, bytes([flags]))
    machine.u32(CLOCK, START_CLOCK)
    assert machine.call(ORDER, 0, typ, 10, 10, 0) == 0, "order refused"
    machine.call(PUMP)
    assert machine.b(0x237F48C) == 255, "the cell exists before the start tick"
    states, hits = [], dict(hits)
    for n in range(4096):
        machine.u32(CLOCK, START_CLOCK + 1 + n)
        machine.call(PUMP)
        word, flag, dur, count = struct.unpack("<HHBB", machine.uc.mem_read(rc.CELL, 6))
        states.append((dur, flag & 0xFFF, count))
        if machine.word(rc.QHEAD) == 0xFFFF:
            return states, [word >> 10, dur, flag]
        if n in hits:
            assert dur > hits[n], "type %d does not survive the hit on tick %d" % (typ, n)
            machine.w(rc.CELL + 4, bytes([dur - hits[n]]))
    raise AssertionError("order never ends")


def generate(exe):
    machine, out = Machine(exe), []
    for typ in range(TYPES):
        time = struct.unpack("<h", exe.read(BUILD_TIME + 2 * typ, 2))[0] << 4
        full = exe.read(FULL + typ, 1)[0]
        half = full // 2
        cases = [[]] + ([[[time // 2 + 1, half // 2], [time - 1, 1]]] if time else [])
        for flags in (0, MAUERAUSBAU):
            for hits in cases:
                states, final = run(machine, typ, flags, hits)
                assert len(states) == time + 1
                text = ";".join("%d,%d,%d" % s for s in states)
                out.append({"type": typ, "flags": flags, "ticks": time, "hits": hits,
                            "quarter": states[time // 4][0], "half": states[time // 2][0],
                            "sha256": hashlib.sha256(text.encode()).hexdigest(), "final": final})
    return out


def main(argv):
    paths = [a for a in argv if not a.startswith("--")]
    exe = rc.Exe(paths[0] if paths else os.path.join(HERE, "..", "extracted", "exe", "Ballerburg.exe"))
    try:
        import unicorn  # noqa: F401
    except ImportError:
        print("emulation NOT run: pip install unicorn")
        return 1
    vectors = generate(exe)
    full = exe.read(FULL, TYPES)
    timed = {v["type"] for v in vectors if v["ticks"]}
    upgraded = [v for v in vectors if v["final"][0] != v["type"]]
    for v in vectors:
        assert v["final"][2] & 0xCFFF == 0                       # no ticks left, construction bit gone
        if not v["hits"]:
            assert v["final"][1] == full[v["final"][0]]
        else:
            assert v["final"][1] < full[v["final"][0]]           # damage taken while building stays
    assert {(v["type"], v["final"][0]) for v in upgraded} == {(t, 6) for t in range(6)} | {(12, 13)}
    assert all(v["flags"] == MAUERAUSBAU for v in upgraded)
    print("%d runs, %d types (%d with a build time), %d ticks, %d runs with hits, %d upgraded at the end" % (
        len(vectors), TYPES, len(timed), sum(v["ticks"] + 1 for v in vectors),
        sum(bool(v["hits"]) for v in vectors), len(upgraded)))
    assert (len(vectors), len(timed), len(upgraded)) == (124, 28, 14)
    if "--write" in argv:
        with open(GOLDEN, "w") as f:
            f.write("[\n" + ",\n".join(json.dumps(v, separators=(",", ":")) for v in vectors) + "\n]\n")
        print("wrote", os.path.relpath(GOLDEN))
    if "--selfcheck" in argv:
        with open(GOLDEN) as f:
            assert json.load(f) == vectors, "tools_src/golden/build_progress.json differs from the original code"
        print("selfcheck ok: %d runs equal the emulated original" % len(vectors))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
