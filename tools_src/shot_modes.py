#!/usr/bin/env python3
"""Tabulate captured matches by mode, shot type, gravity and wind, and check each shot against the P7.2 model (P7.1b).

  python3 -I tools_src/shot_modes.py --selfcheck
  python3 -I tools_src/shot_modes.py ID[:MODE] ...      ID = run folder under ~/ballerburg-captures/runs/
                                                         MODE = label from the notes (action, schnell, taktik,
                                                         strategie, frei, or unknown)

Prints per run: shots, shots per game minute, gravity, base wind, non-test wind words.
Prints per shot type: shots, model matches / total (shot_physics.step and launch, same loop as --compare),
power range. Needs extracted/exe/Ballerburg.exe (its per-type tables). Contains no game bytes; the
output holds numbers only.
"""
import collections
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import shot_physics as sp  # noqa: E402  (same directory; the model and the EXE tables)

RUNS = os.path.expanduser("~/ballerburg-captures/runs")
TEST_WIND = 512   # the range tables run one launch with this wind (return address 0x4123b0/0x4125d0), not a match wind


def trace_path(run_id):
    """shots_A and shots_B keep a corrected copy (fixed.jsonl) next to the first trace; that copy is the one used."""
    fixed = os.path.join(RUNS, run_id, "fixed.jsonl")
    return fixed if os.path.exists(fixed) else os.path.join(RUNS, run_id, "trace.jsonl")


def load(run_id):
    with open(trace_path(run_id)) as f:
        for line in f:
            try:
                yield json.loads(line)
            except ValueError:
                pass            # last line of a run still going


def check_run(run_id, d, sine_in, per_type, per_run):
    """Replay the shots of one trace like shot_physics.compare, but tally per shot type."""
    wind, shot, env, sine = None, None, None, sine_in
    info = per_run.setdefault(run_id, {"shots": 0, "game_s": 0.0, "gravity": set(), "base_wind": set(),
                                       "wind_words": set(), "types": set()})
    for e in load(run_id):
        ev = e.get("ev")
        if ev == "sine_table":
            sine = e["w"]
        elif ev == "wind_table":
            wind = e["w"]
            info["wind_words"] |= {v for v in wind if v not in (0, TEST_WIND)}
        elif ev == "shot_in":
            shot = env = e
            info["gravity"].add(e["gravity"])
            info["base_wind"].add(tuple(e["base_wind"]))
            info["types"].add(e["type"])
            info["game_s"] = max(info["game_s"], e.get("game_s", 0.0))
        elif ev == "shot_out" and shot and sine is not None and wind is not None:
            t = shot["type"]
            if t in (0x30, 0x33) or t - 0x22 in sp.SPIN_TYPES:
                shot = None
                continue
            vel = sp.launch(d["speed"](t) * shot["power"], shot["elev"], shot["head"], sine)
            pos, prev = (shot["x"], shot["y"], shot["z"]), None
            for i in range(1, e["steps"] + 1):
                q = ((shot["tick"] + i) >> 5) & 0xFF
                w = (wind[2 * q] + shot["base_wind"][0], wind[2 * q + 1] + shot["base_wind"][1])
                prev = pos
                pos, vel = sp.step(pos, vel, d["num"](t), d["den"](t), w, shot["gravity"])
            r = e["rec"]
            ok = (tuple(r[6:9]), tuple(r[12:15])) == (vel, prev)
            tally = per_type.setdefault(t, [0, 0, []])
            tally[0] += 1
            tally[1] += ok
            tally[2].append(shot["power"])
            info["shots"] += 1
            shot = None
    return info


def main(argv):
    if "--selfcheck" in argv:
        return selfcheck()
    if not argv:
        sys.exit(__doc__)
    exe = sp.exe()
    d = {"speed": lambda t: sp.tab(exe, sp.SPEED, t), "num": lambda t: sp.tab(exe, sp.DRAG_NUM, t),
         "den": lambda t: sp.tab(exe, sp.DRAG_DEN, t)}
    per_type, per_run, modes = {}, {}, collections.defaultdict(list)
    for arg in argv:
        run_id, _, mode = arg.partition(":")
        modes[run_id] = mode or "unknown"
        check_run(run_id, d, None, per_type, per_run)
    print("run\tmode\tshots\tshots/min\tgravity\tbase_wind\twind_words")
    for run_id, i in per_run.items():
        mins = i["game_s"] / 60 or 1
        print("%s\t%s\t%d\t%.1f\t%s\t%s\t%d" % (run_id, modes[run_id], i["shots"], i["shots"] / mins,
                                               sorted(i["gravity"]), sorted(i["base_wind"]), len(i["wind_words"])))
    tot = [0, 0]
    print("type\tshots\tmodel_match\tpower_min..max")
    for t in sorted(per_type):
        n, ok, pw = per_type[t]
        tot[0] += n
        tot[1] += ok
        print("0x%02x(%d)\t%d\t%d/%d\t%d..%d" % (t, t, n, ok, n, min(pw), max(pw)))
    print("total\t%d\t%d/%d" % (tot[0], tot[1], tot[0]))
    return 0 if tot[0] == tot[1] else 1


def selfcheck():
    """Numbers of S02_r1 as in notes/P7.1b-*.md (the same replay as shot_physics --compare: 266 of 266)."""
    if not os.path.exists(trace_path("S02_r1")):
        print("shot_modes selfcheck: skipped (no S02_r1 capture here)")
        return 0
    exe = sp.exe()
    d = {"speed": lambda t: sp.tab(exe, sp.SPEED, t), "num": lambda t: sp.tab(exe, sp.DRAG_NUM, t),
         "den": lambda t: sp.tab(exe, sp.DRAG_DEN, t)}
    per_type, per_run = {}, {}
    check_run("S02_r1", d, None, per_type, per_run)
    n = sum(v[0] for v in per_type.values())
    ok = sum(v[1] for v in per_type.values())
    assert per_run["S02_r1"]["base_wind"] == {(0, 0)}, "base wind should be zero in S02_r1"
    assert (n, ok) == (266, 266), (n, ok)
    print("shot_modes selfcheck: ok (S02_r1: %d of %d shots match)" % (ok, n))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
