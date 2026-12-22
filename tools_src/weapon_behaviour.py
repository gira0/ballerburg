#!/usr/bin/env python3
"""P4.15: projectiles per human shot, from a local play-session trace (no game bytes).

usage: weapon_behaviour.py [--selfcheck] [trace.jsonl]

A projectile of a shot is a flight record whose class bytes equal those of the shot's prediction
record, that appears within 3 s after the launch (not already flying) and nearer than the enemy castle
(x and z within 18000 of the launch position).
"""
import collections, json, os, sys

RUNS = "~/ballerburg-captures/runs/%s/trace.jsonl"
# run name -> (weapon id, projectiles) expected for every human shot with that id
EXPECT = {
    "p415_user2": {34: 1, 35: 1, 36: 3, 37: 1, 43: 1, 46: 1, 47: 2, 48: 4, 51: 1},
    "p415a_user1": {35: 1, 36: 3, 37: 1, 38: 5, 43: 1, 44: 1, 46: 1, 47: 2, 48: 4},
    "p415a_eis1": {47: 2, 50: 5},
    "p415a_eis3": {49: 1},
    "p415a_wue1": {43: 1, 45: 4},
}
HUMAN_FIRE = "0x424ab5"
NAMES = {34: "Katapult", 35: "Feuerkatapult", 36: "Langer Fritz", 37: "Heisse Gina", 43: "Ballista",
         38: "Trebuchet", 44: "Feuerballista", 45: "Arcaballista", 49: "Dicke Luise", 50: "Hoellenorgel",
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
        flying = {(f["rec"], tuple(f["w"][:3])) for f in flight if 0 < e["game_s"] - f["game_s"] < 0.3}
        for f in flight:
            if e["game_s"] <= f["game_s"] < end and (f["rec"], tuple(f["w"][:3])) not in flying:
                v = tracks[(f["rec"], tuple(f["w"][:3]))]
                # a record slot is reused: stop at the first pause or jump
                if not v or (f["game_s"] - v[-1]["game_s"] < 0.3 and
                             max(abs(a - b) for a, b in zip(f["w"][3:6], v[-1]["w"][3:6])) < 12000):
                    v.append(f)
        own = [v for (_, c), v in tracks.items()
               if list(c) == cls and v[0]["game_s"] - e["game_s"] < 3 and abs(v[0]["w"][3] - e["x"]) < 18000 and abs(v[0]["w"][5] - e["z"]) < 18000]
        out.append({"t": e["game_s"], "type": e["type"], "head": e["head"], "elev": e["elev"], "power": e["power"],
                    "projectiles": len(own), "landing": [v[-1]["w"][3:6] for v in own],
                    "seconds": max((v[-1]["game_s"] - v[0]["game_s"] for v in own), default=0)})
    return out, [e for e in ev if e["ev"] == "order" and e["ret"] in ("0x45eaee", "0x48619a")]


def bomb(path):
    """Flight samples of the Zeppelin bomb (class bytes 23, 100, 80)."""
    ev = [json.loads(l) for l in open(os.path.expanduser(path)) if l.strip().endswith("}")]
    return [e["w"][3:6] for e in ev if e["ev"] == "flight" and e["w"][:3] == [23, 100, 80]]


def main():
    args = [a for a in sys.argv[1:] if a != "--selfcheck"]
    for path in args or [RUNS % r for r in ("p415_user2", "p415a_user1", "p415a_eis1", "p415a_eis3", "p415a_wue1")]:
        out, orders = shots(path)
        count = collections.Counter((s["type"], s["projectiles"]) for s in out)
        print(os.path.basename(os.path.dirname(os.path.abspath(os.path.expanduser(path)))),
              "orders", [o["weapon"] for o in orders])
        for (t, n), k in sorted(count.items()):
            print("   id %2d (0x%02x) %-17s %d projectile(s): %d shot(s)" % (t, t, NAMES.get(t, "?"), n, k))
        if "--selfcheck" in sys.argv:
            run = os.path.basename(os.path.dirname(os.path.abspath(os.path.expanduser(path))))
            assert dict(count.keys()) == EXPECT[run] and len(count) == len(EXPECT[run]), (run, dict(count))
    if "--selfcheck" in sys.argv:
        if not args:
            b = bomb(RUNS % "p415a_wue1")
            assert len(b) == 13 and len({(x, z) for x, _, z in b}) == 1 and b[0][1] < b[-1][1], b
        print("weapon_behaviour selfcheck: ok")


if __name__ == "__main__":
    main()
