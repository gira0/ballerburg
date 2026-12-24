#!/usr/bin/env python3
"""P8.3ha: the k == 0 reads of the level scatter, measured in the running game against terrain_rng.py.

--selfcheck   needs extracted_out/cpr/Main.cpr (or Main) from cpr_extract.py; asserts the captured numbers.
--run ID LVL  compares every captured placement (obj_store) of a local trace with the model.
"""
import glob
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import terrain_rng as t  # noqa: E402

# level, seed, draw index, r, x, y, layer as captured at 0x4014ad and 0x44d0c0 (T[-1] was 0x750064 every time)
CAPTURED = [(0, 28533, 912, 0, -33708, -33224, 1), (2, 214, 1829, 1, -33534, -33745, 2),
            (2, 232, 1581, 2, -33131, -33327, 2), (3, 214, 1680, 1, -33534, -33745, 2)]


def tre(level):
    hits = glob.glob(os.path.join(HERE, "..", "extracted_out", "cpr", "Main*", "entries", "*_Level%02d.tre.bin" % level))
    if not hits:
        sys.exit("no Level%02d.tre: run tools_src/cpr_extract.py on Main.cpr first" % level)
    return open(hits[0], "rb").read()


def selfcheck():
    assert t.HEAP_WORD == 0x750064
    for level, seed, i, _, x, y, layer in CAPTURED:
        assert t.scatter(tre(level), seed, 2000)[0][i] == (x, y, layer), (level, seed)
    corners = [max(tre(n)[k * 0x1000] for k in range(3)) for n in range(28)]
    assert [n for n, v in enumerate(corners) if v] == [2, 3] and corners[2:4] == [2, 1], corners
    for seed, n in ((28533, 1), (41880, 1), (47173, 0), (30000, 0)):   # events counted in the running game, Level00
        t.ZERO_READS[0] = 0
        t.scatter(tre(0), seed, 2000)
        assert t.ZERO_READS[0] == n, (seed, t.ZERO_READS[0])
    print("selfcheck ok: %d captured k == 0 placements, 4 event counts, T[0,0] > 0 only in Level02 and Level03" % len(CAPTURED))


def run(run_id, level):
    ev = [json.loads(x) for x in open(os.path.expanduser("~/ballerburg-captures/runs/%s/trace.jsonl" % run_id))]
    seed = next(e["arg"] if "arg" in e else e["seed"] for e in ev if e["ev"] == "srand") if len(sys.argv) < 5 else int(sys.argv[4])
    got = [(e["x"], e["y"], e["layer"]) for e in ev if e["ev"] == "obj_store"]
    want = t.scatter(tre(level), seed, 2000)[0]
    print(run_id, "seed", seed, "placements", len(got), "equal", sum(a == b for a, b in zip(got, want)))


if __name__ == "__main__":
    if "--selfcheck" in sys.argv:
        selfcheck()
    elif sys.argv[1:2] == ["--run"]:
        run(sys.argv[2], int(sys.argv[3]))
    else:
        sys.exit(__doc__)
