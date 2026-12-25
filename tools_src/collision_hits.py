#!/usr/bin/env python3
"""P8.3bc: per-shot hit ticks of the collision test 0x4019b0, from a runtime trace to numbers-only golden vectors.

  python3 -I tools_src/collision_hits.py ~/ballerburg-captures/runs/<run>/trace.jsonl   (rewrites the golden file)
  python3 -I tools_src/collision_hits.py --selfcheck

The trace comes from `wine_capture.py run --probes` with probes "in" (entry 0x4019b0, live caller 0x40a4fe),
"out_<va>" (each ret) and "hit" (0x403820, argument != 0); see notes/P8.3bc-runtime-hit-ticks.md.
"""
import collections
import json
import os
import struct
import sys

GOLDEN = os.path.join(os.path.dirname(os.path.abspath(__file__)), "golden", "collision_hits.json")


def xyz(h):
    return list(struct.unpack("<hhh", bytes.fromhex(h[:12])))


def shots(events):
    """one dict per shot: record type word, one [tick, previous position, current position, return] row per call"""
    out, last, pend, handled = [], {}, None, collections.defaultdict(set)
    for e in events:
        if e.get("ev") != "probe":
            continue
        if e["name"] == "in":
            pend = e
        elif e["name"].startswith("out") and pend:
            row = [pend["tick"], xyz(pend["prev"]), xyz(pend["cur"]), e["eax"]]
            s = last.get(pend["rp"])
            if s is None or row[0] != s["rows"][-1][0] + 1 or row[1] != s["rows"][-1][2]:
                s = last[pend["rp"]] = {"type": pend["w0"], "rows": []}
                out.append(s)
            s["rows"].append(row)
            pend = None
        elif e["name"] == "hit":
            handled[e["tick"]].add(e["arg"])
    for s in out:
        hit = next((i for i, r in enumerate(s["rows"]) if r[3]), None)
        s["hit_index"] = hit
        s["handled"] = hit is not None and any(
            s["rows"][hit][3] in handled.get(s["rows"][hit][0] + d, ()) for d in (0, 1))
    return out


def counts(s):
    hit = [x for x in s if x["hit_index"] is not None]
    return {"shots": len(s), "calls": sum(len(x["rows"]) for x in s), "hit": len(hit),
            "hit_on_last_call": sum(x["hit_index"] == len(x["rows"]) - 1 for x in hit),
            "handled": sum(x["handled"] for x in s),
            "cell": sum(bool(x["rows"][x["hit_index"]][3] & 0x100000) for x in hit),
            "types": dict(sorted(collections.Counter(str(x["type"]) for x in s).items()))}


def selfcheck():
    with open(GOLDEN) as f:
        s = json.load(f)
    assert counts(s) == {"shots": 140, "calls": 5368, "hit": 140, "hit_on_last_call": 140, "handled": 140, "cell": 49,
                         "types": {"13": 48, "2": 45, "3": 7, "4": 40}}, counts(s)
    for x in s:
        r = x["rows"]
        assert all(b[0] == a[0] + 1 and b[1] == a[2] for a, b in zip(r, r[1:]))
    print("collision_hits selfcheck: ok")


if __name__ == "__main__":
    if "--selfcheck" in sys.argv:
        selfcheck()
    elif len(sys.argv) != 2:
        sys.exit(__doc__)
    else:
        ev = []
        with open(sys.argv[1]) as f:
            for line in f:
                try:
                    ev.append(json.loads(line))
                except ValueError:
                    pass
        s = shots(ev)
        with open(GOLDEN, "w") as f:
            f.write("[\n" + ",\n".join(json.dumps(x, separators=(",", ":")) for x in s) + "\n]\n")
        print(counts(s))
