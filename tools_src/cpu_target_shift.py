#!/usr/bin/env python3
"""P8.3mf: landing shift between two salvos of one CPU weapon, split by what happened to the target cell.

Reads local traces made with `wine_capture.py run --probes` and the probes `aim` (0x4155e4: tick, c, w, trk = the 36-byte weapon track)
and `impact` (0x4256b0: tick, rec = the 64-byte record). --runs ID... prints the table; --selfcheck checks the grouping on made-up events.
"""
import collections
import json
import math
import os
import statistics
import struct
import sys

IMPACT_RET = "0x42587e"     # shot_in from the impact handler: the flight of the ball that just landed


def shots(events):
    aims, out, impact, pending = collections.defaultdict(list), [], None, None
    for e in events:
        if e.get("name") == "aim":
            aims[(e["c"], e["w"])].append((e["tick"], struct.unpack_from("<H", bytes.fromhex(e["trk"]), 0x14)[0]))
        elif e.get("name") == "impact":
            impact = e
        elif e["ev"] == "shot_in":
            pending = e if e["ret"] == IMPACT_RET else None
        elif e["ev"] == "shot_out" and pending and impact:
            rec = bytes.fromhex(impact["rec"])
            key, start = (rec[14] & 7, rec[15]), struct.unpack_from("<i", rec, 0)[0]
            before = [t for t in aims[key] if t[0] <= start]
            if before:
                out.append(dict(key=key, tick=impact["tick"], target=before[-1][1], head=pending["head"], power=pending["power"],
                                land=(e["rec"][15], e["rec"][17])))
            impact = pending = None
    return out


def split(events):
    by, res = collections.defaultdict(list), collections.defaultdict(list)
    for s in shots(events):
        by[s["key"]].append(s)
    for g in by.values():
        for a, b in zip(g, g[1:]):
            if b["tick"] - a["tick"] < 20:       # balls of one salvo
                continue
            kind = "same" if a["target"] == b["target"] else "cell" if a["target"] >> 14 == b["target"] >> 14 else "castle"
            res[kind].append((math.dist(a["land"], b["land"]), abs((b["head"] - a["head"] + 2048) % 4096 - 2048), abs(b["power"] - a["power"])))
    return {k: (len(v),) + tuple(round(statistics.median(x[i] for x in v), 1) for i in range(3)) for k, v in res.items()}


def selfcheck():
    def shot(tick, target, land):
        trk = bytearray(36)
        struct.pack_into("<H", trk, 0x14, target)
        rec = bytearray(64)
        struct.pack_into("<i", rec, 0, tick + 5)
        rec[14], rec[15] = 1, 12
        r = [0] * 18
        r[15], r[17] = land
        return [dict(ev="probe", name="aim", tick=tick, c=1, w=12, trk=trk.hex()), dict(ev="probe", name="impact", tick=tick + 50, rec=rec.hex()),
                dict(ev="shot_in", ret=IMPACT_RET, head=tick % 7, power=30), dict(ev="shot_out", rec=r)]
    ev = shot(0, 0x4005, (0, 0)) + shot(400, 0x4005, (300, 400)) + shot(800, 0x4006, (300, 1400)) + shot(1200, 0x8006, (300, 400))
    got = split(ev)
    assert {k: v[:2] for k, v in got.items()} == {"same": (1, 500.0), "cell": (1, 1000.0), "castle": (1, 1000.0)}, got
    print("selfcheck ok: salvo pairs split by target")


if __name__ == "__main__":
    if "--selfcheck" in sys.argv:
        selfcheck()
    elif sys.argv[1:2] == ["--runs"]:
        for run in sys.argv[2:]:
            lines = open(os.path.expanduser("~/ballerburg-captures/runs/%s/trace.jsonl" % run)).read().splitlines()
            print(run, "kind: (pairs, landing shift, heading change, power change)", split([json.loads(x) for x in lines if x.endswith("}")]))
    else:
        sys.exit(__doc__)
