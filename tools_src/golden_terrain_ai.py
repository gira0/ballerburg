#!/usr/bin/env python3
"""Golden vectors for terrain per seed and statistical AI checks (P7.3b). Numbers only, no game data.

  python3 -I tools_src/golden_terrain_ai.py --export [RUNS_DIR]   write tools_src/golden/terrain_seeds.json and ai_stats.json
  python3 -I tools_src/golden_terrain_ai.py --check [RUNS_DIR]    recompute from the captures, compare with the committed JSON
  python3 -I tools_src/golden_terrain_ai.py --selfcheck           no captures and no game media needed

RUNS_DIR defaults to ~/ballerburg-captures/runs (gdb traces, see tools_src/wine_capture.py).

Terrain: the srand call of the level load (ret 0x40de99) sets the CRT-style LCG state to the seed. The scatter
(FUN_004013f0, call 0x437d1d) saves and restores that state, so the state after it equals the state before it.
pre_draws = number of LCG steps from the seed to the state the scatter saw (FUN_00411f20 path, notes/P4.2c). The
placement check (only for runs with obj_store events, i.e. captured after P7.3b) reruns the scatter on the level
table that the loader reads as `tre` (the file cpr_extract names Level00.pln.bin, notes/P2.4e) and compares
(x, y, layer) for all points in order.

AI: shots that impacted, as logged by the 0x42587e prediction (notes/P4.7c, ai_shot_stats.py), for CPU castle
index 1 with level bytes [-2, v, -1, -1], level = v + 1. Human idle in these runs.
"""
import collections
import glob
import importlib.util
import json
import math
import os
import statistics
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.realpath(os.path.join(HERE, ".."))
GOLD = os.path.join(HERE, "golden")
RUNS = os.path.expanduser("~/ballerburg-captures/runs")
MUL, INC, MASK = 0x343FD, 0x269EC3, 0xFFFFFFFF
SCATTER_COUNT, POINTS_PER_LAYER, LAYERS = 2000, 666, 3
IMPACT_RET = "0x42587e"
SEED_RET = "0x40de99"
MAX_STEPS = 1 << 20
MIN_GAME_S = 60.0
MIN_IMPACTS = 10
NON_ACTION = ("schnell", "taktik", "strategie")


def lcg_step(s):
    return (s * MUL + INC) & MASK


def rand_seq(seed, n):
    out, s = [], seed & MASK
    for _ in range(n):
        s = lcg_step(s)
        out.append((s >> 16) & 0x7FFF)
    return out


def steps_between(seed, target):
    """Number of rand() calls that turn `seed` into `target`, or None if more than MAX_STEPS."""
    s = seed & MASK
    for n in range(MAX_STEPS):
        if s == target:
            return n
        s = lcg_step(s)
    return None


def load_scatter_module():
    spec = importlib.util.spec_from_file_location("terrain_rng", os.path.join(HERE, "terrain_rng.py"))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def read_trace(path):
    ev = []
    with open(path) as f:
        for line in f:
            try:
                ev.append(json.loads(line))
            except ValueError:
                pass
    return ev


def terrain_pair(run, ev):
    lv = [e for e in ev if e.get("ev") == "srand" and e.get("ret") == SEED_RET]
    sc = [e for e in ev if e.get("ev") == "scatter_done"]
    if not lv or not sc:
        return None
    e = lv[0]
    forced = "forced" in e
    seed = e["forced"] if forced else e["seed"]
    enter = [x for x in ev if x.get("ev") == "scatter_enter"]
    after = sc[0]["rand_state"]
    pre = steps_between(seed, after)
    row = {"run": run, "forced": forced, "seed": seed, "clock_seed": e["seed"],
           "rand_state_after_scatter": after, "pre_draws": pre,
           "rand_state_at_scatter_enter": enter[0]["rand_state"] if enter else None,
           "placements_logged": sum(1 for x in ev if x.get("ev") == "obj_store")}
    return row


def placement_check(mod, tre, seed, ev):
    """Compare the scatter with the logged obj_store events (x, y, layer) in order."""
    game = [(x["x"], x["y"], x["layer"]) for x in ev if x.get("ev") == "obj_store"]
    if not game:
        return None
    pts, _ = mod.scatter(tre, seed, SCATTER_COUNT, 0)
    return {"points": len(game), "equal": pts == game}


def level00_table():
    hits = sorted(glob.glob(os.path.join(REPO, "extracted_out", "cpr", "Main", "**", "*_Level00.pln.bin"), recursive=True))
    if not hits:
        return None
    with open(hits[0], "rb") as f:
        return f.read()


def salvo_list(shots):
    by = collections.defaultdict(list)
    for s in shots:
        g = by[(s["x"], s["z"])]
        if g and s["tick"] - g[-1][-1]["tick"] < 40:
            g[-1].append(s)
        else:
            g.append([s])
    return by


def ai_run(ev):
    """Impacts of the CPU castle in one run: list of shots with heading/elevation/power/type, landing, time."""
    shots, last = [], None
    for e in ev:
        if e.get("ev") == "shot_in":
            last = e if e.get("ret") == IMPACT_RET else None
        elif e.get("ev") == "shot_out" and last:
            r = e["rec"]
            shots.append(dict(last, land=(r[15], r[17]), t=last["game_s"]))
            last = None
    return shots


def quant(vals):
    if not vals:
        return None
    v = sorted(vals)
    def q(p):
        i = (len(v) - 1) * p
        lo, hi = math.floor(i), math.ceil(i)
        return round(v[lo] + (v[hi] - v[lo]) * (i - lo), 2)
    return {"n": len(v), "p10": q(0.1), "p50": q(0.5), "p90": q(0.9), "min": v[0], "max": v[-1]}


def ai_stats(runs_dir):
    per_level = collections.defaultdict(lambda: {"runs": [], "shots": [], "per_run": collections.defaultdict(list)})
    for path in sorted(glob.glob(os.path.join(runs_dir, "*", "trace.jsonl"))):
        run = os.path.basename(os.path.dirname(path))
        if any(w in run for w in NON_ACTION):   # the mode is not in the trace; the run id says it (wine_capture --mode)
            continue
        ev = read_trace(path)
        arm = [e.get("level_bytes") for e in ev if e.get("ev") == "armed"]
        end = [e for e in ev if e.get("ev") == "end"]
        if not arm or not end or len(arm[0]) != 4 or arm[0][0] != -2 or arm[0][2:] != [-1, -1] or not (0 <= arm[0][1] <= 9):
            continue
        g = end[0]["game_s"]
        if g < MIN_GAME_S:          # 12 s runs (lv*) have 0 to 16 impacts: too few for a band
            continue
        shots = ai_run(ev)
        if len(shots) < MIN_IMPACTS:   # a CPU that barely fired (1 to 9 impacts) gives no usable band
            continue
        lvl = arm[0][1] + 1
        by = salvo_list(shots)
        salvos = [grp for groups in by.values() for grp in groups]
        starts = sorted(grp[0]["t"] for grp in salvos)
        gaps = [b - a for a, b in zip(starts, starts[1:]) if b - a > 0]
        turn_all, move_all = [], []
        for groups in by.values():
            flat = [grp[0] for grp in groups]
            for a, b in zip(flat, flat[1:]):
                turn_all.append(abs((b["head"] - a["head"] + 2048) % 4096 - 2048))
                move_all.append(math.dist(a["land"], b["land"]))
        d = per_level[lvl]
        d["runs"].append(run)
        d["shots"] += shots
        d["per_run"]["salvos_per_min"].append(round(len(salvos) * 60 / g, 2) if g else None)
        d["per_run"]["impacts"].append(len(shots))
        d["per_run"]["median_power"].append(statistics.median(s["power"] for s in shots))
        d["per_run"]["median_elev"].append(statistics.median(s["elev"] for s in shots))
        d["per_run"]["median_salvo_gap_s"].append(statistics.median(gaps) if gaps else None)
        d["per_run"]["median_heading_change"].append(statistics.median(turn_all) if turn_all else None)
        d["per_run"]["median_landing_shift"].append(round(statistics.median(move_all)) if move_all else None)
    out = {}
    for lvl in sorted(per_level):
        d = per_level[lvl]
        shots = d["shots"]
        types = collections.Counter(str(s["type"]) for s in shots)
        out[str(lvl)] = {
            "runs": d["runs"], "impacts": len(shots),
            "power": quant([s["power"] for s in shots]),
            "elev": quant([s["elev"] for s in shots]),
            "weapon_type_share": {k: round(v / len(shots), 3) for k, v in sorted(types.items())},
            "per_run_median": {k: v for k, v in d["per_run"].items()},
            "per_run_band": {k: ([min(x for x in v if x is not None), max(x for x in v if x is not None)]
                                 if any(x is not None for x in v) else None)
                             for k, v in d["per_run"].items()},
        }
    return out


def terrain_vectors(runs_dir):
    mod = load_scatter_module()
    tre = level00_table()
    rows = []
    for path in sorted(glob.glob(os.path.join(runs_dir, "*", "trace.jsonl"))):
        run = os.path.basename(os.path.dirname(path))
        ev = read_trace(path)
        row = terrain_pair(run, ev)
        if row is None:
            continue
        if tre is not None and row["placements_logged"]:
            row["placement_check"] = placement_check(mod, tre, row["seed"], ev)
        rows.append(row)
    return rows


def pairs_summary(rows):
    pre = collections.Counter(str(r["pre_draws"]) for r in rows)
    return {"pairs": len(rows), "forced": sum(r["forced"] for r in rows),
            "clock": sum(not r["forced"] for r in rows),
            "pre_draws_histogram": dict(sorted(pre.items())),
            "placement_checks": sum(1 for r in rows if r.get("placement_check")),
            "placement_checks_equal": sum(1 for r in rows if r.get("placement_check", {}) and r["placement_check"]["equal"])}


def build(runs_dir):
    rows = terrain_vectors(runs_dir)
    terrain = {
        "lcg": {"multiplier": hex(MUL), "increment": hex(INC), "modulus": "2^32", "rand": "(state >> 16) & 0x7fff",
                "srand_argument": "timeGetTime() & 0xffff at each level load (notes/P4.2c)"},
        "scatter": {"count": SCATTER_COUNT, "points_per_layer": POINTS_PER_LAYER, "layers": LAYERS,
                    "placement_table": "Level00.pln.bin (loader's tre read, notes/P2.4e)"},
        "summary": pairs_summary(rows),
        "pairs": rows,
    }
    return terrain, ai_stats(runs_dir)


def write(runs_dir):
    terrain, ai = build(runs_dir)
    os.makedirs(GOLD, exist_ok=True)
    for name, obj in (("terrain_seeds.json", terrain), ("ai_stats.json", ai)):
        with open(os.path.join(GOLD, name), "w") as f:
            json.dump(obj, f, indent=1, sort_keys=True)
            f.write("\n")
    print("terrain pairs %d, ai levels %s" % (len(terrain["pairs"]), sorted(ai)))


def check(runs_dir):
    terrain, ai = build(runs_dir)
    old_t = json.load(open(os.path.join(GOLD, "terrain_seeds.json")))
    old_a = json.load(open(os.path.join(GOLD, "ai_stats.json")))
    assert terrain == old_t, "terrain_seeds.json differs from the captures"
    assert ai == old_a, "ai_stats.json differs from the captures"
    print("check ok: %d terrain pairs, %d AI levels" % (len(terrain["pairs"]), len(ai)))


def selfcheck():
    assert lcg_step(0) == INC
    assert rand_seq(1, 5) == [41, 18467, 6334, 26500, 19169], rand_seq(1, 5)
    assert steps_between(1, lcg_seq_state(1, 4)) == 4
    assert steps_between(60204, 60204) == 0
    assert quant([1, 2, 3, 4])["p50"] == 2.5
    if os.path.exists(os.path.join(GOLD, "terrain_seeds.json")):
        t = json.load(open(os.path.join(GOLD, "terrain_seeds.json")))
        for r in t["pairs"]:
            assert r["pre_draws"] is None or steps_between(r["seed"], r["rand_state_after_scatter"]) == r["pre_draws"]
        s = t["summary"]
        assert s["pairs"] == len(t["pairs"]) and s["forced"] + s["clock"] == s["pairs"]
        a = json.load(open(os.path.join(GOLD, "ai_stats.json")))
        for lvl, d in a.items():
            assert d["impacts"] == d["power"]["n"] == d["elev"]["n"], lvl
    tre = level00_table()
    if tre is not None:   # needs the media (cpr_extract output); the first three game placements for seed 12345
        mod = load_scatter_module()
        pts, state = mod.scatter(tre, 12345, SCATTER_COUNT, 0)
        assert len(pts) == POINTS_PER_LAYER * LAYERS and state == 12345
        assert pts[:3] == [(21699, -17811, 0), (28501, 10533, 0), (26223, -21040, 0)], pts[:3]
        print("placement check seed 12345 ok (%d points)" % len(pts))
    else:
        print("placement check skipped: no extracted_out/cpr/Main Level00.pln.bin")
    print("golden_terrain_ai selfcheck: ok")


def lcg_seq_state(seed, n):
    s = seed
    for _ in range(n):
        s = lcg_step(s)
    return s


def main(argv):
    if "--selfcheck" in argv:
        return selfcheck()
    runs = next((a for a in argv[1:] if not a.startswith("--")), RUNS)
    if "--export" in argv:
        return write(runs)
    if "--check" in argv:
        return check(runs)
    sys.exit(__doc__)


if __name__ == "__main__":
    sys.exit(main(sys.argv))
