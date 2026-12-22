#!/usr/bin/env python3
"""P4.15: projectiles per human shot, from a local play-session trace (no game bytes).

usage: weapon_behaviour.py [--selfcheck] [trace.jsonl]

A projectile of a shot is a flight record whose class bytes equal those of the shot's prediction
record, first seen within 3 s of the launch and not at the enemy castle (z < 20000).
"""
import collections, json, os, sys

TRACE = "~/ballerburg-captures/runs/p415_user2/trace.jsonl"
HUMAN_FIRE = "0x424ab5"
NAMES = {34: "Katapult", 35: "Feuerkatapult", 36: "Langer Fritz", 37: "Heisse Gina", 43: "Ballista",
         46: "Kanone", 47: "Doppelkanone", 48: "Raketenwerfer II", 51: "Raketenwerfer", 52: "Zeppelin"}


def shots(path):
    ev = [json.loads(l) for l in open(os.path.expanduser(path)) if l.strip().endswith("}")]
    flight = [e for e in ev if e["ev"] == "flight"]
    out = []
    for i, e in enumerate(ev):
        if e["ev"] != "shot_in" or e["ret"] != HUMAN_FIRE:
            continue
        cls = next(x for x in ev[i:] if x["ev"] == "shot_out")["rec"][:3]
        later = [x["game_s"] for x in ev[i + 1:] if x["ev"] == "shot_in" and x["ret"] == HUMAN_FIRE]
        end = min(later + [e["game_s"] + 30])
        tracks = collections.defaultdict(list)
        for f in flight:
            if e["game_s"] <= f["game_s"] < end:
                v = tracks[(f["rec"], tuple(f["w"][:3]))]
                # a record slot is reused: stop at the first pause or jump
                if not v or (f["game_s"] - v[-1]["game_s"] < 0.3 and
                             max(abs(a - b) for a, b in zip(f["w"][3:6], v[-1]["w"][3:6])) < 12000):
                    v.append(f)
        own = [v for (_, c), v in tracks.items()
               if list(c) == cls and v[0]["game_s"] - e["game_s"] < 3 and v[0]["w"][5] < 20000]
        out.append({"t": e["game_s"], "type": e["type"], "head": e["head"], "elev": e["elev"], "power": e["power"],
                    "projectiles": len(own), "landing": [v[-1]["w"][3:6] for v in own],
                    "seconds": max((v[-1]["game_s"] - v[0]["game_s"] for v in own), default=0)})
    return out, [e for e in ev if e["ev"] == "order" and e["ret"] in ("0x45eaee", "0x48619a")]


def main():
    args = [a for a in sys.argv[1:] if a != "--selfcheck"]
    out, orders = shots(args[0] if args else TRACE)
    for s in out:
        print("%6.1fs id %2d (0x%02x) %-17s head %4d elev %4d power %3d: %d projectile(s), %.0f s, last %s" % (
            s["t"], s["type"], s["type"], NAMES.get(s["type"], "?"), s["head"], s["elev"], s["power"],
            s["projectiles"], s["seconds"], " ".join("(%d,%d,%d)" % tuple(p) for p in s["landing"])))
    if "--selfcheck" in sys.argv:
        got = [(s["type"], s["projectiles"]) for s in out]
        assert got == [(43, 1), (51, 1), (46, 1), (35, 1), (34, 1), (48, 4), (36, 3), (36, 3), (36, 3),
                       (36, 3), (47, 2), (37, 1)], got
        assert {48, 51, 52} <= {o["weapon"] for o in orders}
        print("weapon_behaviour selfcheck: ok (12 shots, %d orders)" % len(orders))


if __name__ == "__main__":
    main()
