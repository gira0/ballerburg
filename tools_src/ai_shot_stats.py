#!/usr/bin/env python3
"""CPU shots per level from captures of the running game (P4.7c). Prints numbers only.

  python3 -I tools_src/ai_shot_stats.py trace.jsonl...
  python3 -I tools_src/ai_shot_stats.py --selfcheck

FUN_004256b0 (0x4256b0) runs once per impact and predicts the shot again (return address 0x42587e), so every
such prediction stands for one landed shot of the weapon at that start position. Several balls of one salvo
land at different ticks; predictions of one weapon less than SALVO ticks apart count as one salvo.
"""
import collections
import json
import math
import statistics
import sys

IMPACT_RET, SALVO = "0x42587e", 40


def load(path):
    out = []
    with open(path) as f:
        for line in f:
            try:
                out.append(json.loads(line))
            except ValueError:
                pass
    return out


def salvos(shots):
    """Group impacts by weapon position, then by time. Returns {start: [[shot, ...], ...]}."""
    by = collections.defaultdict(list)
    for s in shots:
        g = by[(s["x"], s["z"])]
        if g and s["tick"] - g[-1][-1]["tick"] < SALVO:
            g[-1].append(s)
        else:
            g.append([s])
    return by


def stats(ev):
    shots, last = [], None
    for e in ev:
        if e["ev"] == "shot_in":
            last = e if e["ret"] == IMPACT_RET else None
        elif e["ev"] == "shot_out" and last:
            r = e["rec"]
            shots.append(dict(last, land=(r[15], r[17])))     # +0x1e / +0x22: landing x, z
            last = None
    by = salvos(shots)
    n = sum(len(g) for g in by.values())
    turn, move = [], []
    for g in by.values():
        for a, b in zip(g, g[1:]):
            turn.append(abs((b[0]["head"] - a[0]["head"] + 2048) % 4096 - 2048))
            move.append(math.dist(a[0]["land"], b[0]["land"]))
    end = ev[-1]
    return {"level": (end.get("level_bytes") or [0, -99])[1] + 1, "game_s": end["game_s"], "impacts": len(shots),
            "weapons": len(by), "salvos": n, "salvos_per_min": round(n * 60 / end["game_s"], 2) if end["game_s"] else 0,
            "aim_changed": sum(t > 0 for t in turn), "aim_pairs": len(turn),
            "median_turn": statistics.median(turn) if turn else None,
            "median_landing_shift": round(statistics.median(move)) if move else None}


def selfcheck():
    def s(x, tick):
        return {"x": x, "z": 0, "tick": tick}
    g = salvos([s(1, 10), s(1, 12), s(2, 12), s(1, 100)])
    assert [len(v) for v in g[(1, 0)]] == [2, 1] and len(g[(2, 0)]) == 1
    print("ai_shot_stats selfcheck: ok")


if __name__ == "__main__":
    if "--selfcheck" in sys.argv:
        selfcheck()
    elif len(sys.argv) > 1:
        for p in sys.argv[1:]:
            print(p.split("/")[-2] if "/" in p else p, json.dumps(stats(load(p))))
    else:
        sys.exit(__doc__)
