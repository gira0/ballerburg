#!/usr/bin/env python3
"""Rebuild the in-match wind table (FUN_00411f20, 0x411f20) and compare it with traced runs (P7.1d).

  python3 -I tools_src/wind_table.py --selfcheck
  python3 -I tools_src/wind_table.py --shots ID... shots that match the model with the logged table, and with
                                                   that table frozen at its first entry

ID = run folder under ~/ballerburg-captures/runs/. Needs extracted/exe/Ballerburg.exe. Contains no game
bytes; the constants below are menu settings and the counts printed by --shots.
"""
import json
import math
import os
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import shot_physics as sp  # noqa: E402

RUNS = os.path.expanduser("~/ballerburg-captures/runs")
MUL, INC, MASK = 0x343FD, 0x269EC3, 0x7FFFFFFF   # FUN_00411ef0; bit 31 never reaches the output
SEG_BASE, STRENGTH = 0x534EC0, 0x534ED8          # int32[6] by Windaenderung, int32[9] by Windstaerke
SPREAD = (0x3C << 12) // 360                     # 60 degrees in 4096ths, fixed at 0x411f7f
RANGE_RETS = ("0x4123b0", "0x4125d0")    # range-table launches at level load, not match shots

# run -> (Windstaerke, Windaenderung, (match shots, exact with the table, exact with the table frozen))
KNOWN = {
    "p71d_hs1": (8, 5, (3, 3, 1)),
    "p71d_frei_w8c5": (8, 5, (12, 12, 2)),
    "p71d_hs_w8c0": (8, 0, (4, 4, 4)),
    "p71d_hs_w0c5": (0, 5, (4, 4, 4)),
    "p71d_frei_w8c1": (8, 1, (10, 10, 4)),
}


def ints(va, n):
    d = sp.exe()
    pe = struct.unpack_from("<I", d, 0x3C)[0]
    count = struct.unpack_from("<H", d, pe + 6)[0]
    first = pe + 24 + struct.unpack_from("<H", d, pe + 20)[0]
    for i in range(count):
        size, rva, raw_size, raw = struct.unpack_from("<IIII", d, first + 40 * i + 8)
        if rva <= va - 0x400000 < rva + raw_size:
            return struct.unpack_from("<%di" % n, d, raw + va - 0x400000 - rva)
    raise ValueError(hex(va))


def events(run_id):
    with open(os.path.join(RUNS, run_id, "trace.jsonl")) as f:
        for line in f:
            try:
                yield json.loads(line)
            except ValueError:
                pass


def logged(run_id):
    """The sine table and the last wind table of a run."""
    sine = wind = None
    for e in events(run_id):
        if e.get("ev") == "sine_table":
            sine = e["w"]
        elif e.get("ev") == "wind_table":
            wind = e["w"]
    return sine or sp.sine_table(), wind


def segments(wind):
    """Runs of equal entries: [(x, z), length]."""
    out = []
    for i in range(0, 512, 2):
        p = (wind[i], wind[i + 1])
        if out and out[-1][0] == p:
            out[-1][1] += 1
        else:
            out.append([p, 1])
    return out


def vector(angle, amp, sine):
    return (amp * sine[(angle + 0x400) & 0xFFF] >> 12, amp * sine[angle] >> 12)


def generate(state, start, change, amp, base, sine):
    """The 512 words the function writes, for Windaenderung != 0."""
    def rand():
        nonlocal state
        state = (state * MUL + INC) & MASK
        return (state >> 16) & 0x7FFF

    out, i, angle = [], 0, start
    while i < 256:
        end = (rand() & 31) + base[change] + i
        if end > 0xF6:
            end = 256
        angle = (angle + rand() % (2 * SPREAD + 1) - SPREAD) & 0xFFF
        out += list(vector(angle, amp, sine)) * (end - i)
        i = end
    return out


def seed_of(run_id):
    """The level seed: srand at 0x40de99, right before FUN_00411f20."""
    return next(e["seed"] for e in events(run_id) if e.get("ev") == "srand" and e["ret"] == "0x40de99")


def predict(run_id, strength, change):
    """Table from the logged seed; start angle 0, as measured in every run so far."""
    sine = logged(run_id)[0]
    amp = ints(STRENGTH, 9)[strength]
    if change == 0:
        return list(vector(0, amp, sine)) * 256
    return generate(seed_of(run_id), 0, change, amp, ints(SEG_BASE, 6), sine)


def replay(run_id, freeze):
    """(match shots, bit-exact matches). freeze: use the first table entry for the whole flight."""
    sine, wind = logged(run_id)
    d, total, ok, shot = sp.exe(), 0, 0, None
    for e in events(run_id):
        if e.get("ev") == "shot_in":
            shot = e
        elif e.get("ev") == "shot_out" and shot:
            t = shot["type"]
            if shot["ret"] not in RANGE_RETS and t not in (0x30, 0x33) and t - 0x22 not in sp.SPIN_TYPES:
                pos, prev = (shot["x"], shot["y"], shot["z"]), None
                vel = sp.launch(sp.tab(d, sp.SPEED, t) * shot["power"], shot["elev"], shot["head"], sine)
                for i in range(1, e["steps"] + 1):
                    q = 0 if freeze else ((shot["tick"] + i) >> 5) & 0xFF
                    w = (wind[2 * q] + shot["base_wind"][0], wind[2 * q + 1] + shot["base_wind"][1])
                    prev = pos
                    pos, vel = sp.step(pos, vel, sp.tab(d, sp.DRAG_NUM, t), sp.tab(d, sp.DRAG_DEN, t), w,
                                       shot["gravity"])
                total += 1
                ok += (tuple(e["rec"][6:9]), tuple(e["rec"][12:15])) == (vel, prev)
            shot = None
    return total, ok


def selfcheck():
    assert ints(SEG_BASE, 6) == (64, 32, 16, 8, 4, 1) and SPREAD == 682
    for run_id, (strength, change, shots) in KNOWN.items():
        assert predict(run_id, strength, change) == logged(run_id)[1], run_id
        assert replay(run_id, False) + replay(run_id, True)[1:] == shots, run_id
    assert KNOWN, "no runs recorded"
    print("wind_table selfcheck: ok (%d runs, 512 words each)" % len(KNOWN))


if __name__ == "__main__":
    args = sys.argv[1:]
    if args == ["--selfcheck"]:
        selfcheck()
    elif len(args) > 1 and args[0] == "--shots":
        for run_id in args[1:]:
            print(run_id, "segments", len(segments(logged(run_id)[1])),
                  "shots/match %d/%d" % replay(run_id, False), "frozen %d/%d" % replay(run_id, True))
    else:
        sys.exit(__doc__)
