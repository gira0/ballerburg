#!/usr/bin/env python3
"""Turn a traced economy match into golden vectors (P7.6, issue 265).

  python3 -I tools_src/economy_golden.py show RUN_ID       writers, purchases and an income check, numbers only
  python3 -I tools_src/economy_golden.py export RUN_ID     -> tools_src/golden/economy.json
  python3 -I tools_src/economy_golden.py --selfcheck       replay the committed vectors, no game needed

Input: trace.jsonl (gdb write watchpoints on the gold of all four castles) and snap.bin (econ_poll.py) of a run in
~/ballerburg-captures/runs. Only numbers are exported. Every row is one write to the gold dword 0x237f420 + p*0x160c.
"""
import argparse
import bisect
import collections
import json
import os
import statistics
import struct

HERE = os.path.dirname(os.path.abspath(__file__))
GOLDEN = os.path.join(HERE, "golden", "economy.json")
RUNS = os.path.expanduser("~/ballerburg-captures/runs")
STRIDE, GOLD = 0x160C, 0x237F420
REGION, REGION_LEN = 0x237E000, 0x1800 + 4 * STRIDE     # as in econ_poll.py
PEOPLE, TAX = 0x237F4A8, 0x237F4B0
# eip after the write -> (event, how the cost id is found). eip is the instruction after the store.
WRITERS = {
    0x4A0699: ("start", None),
    0x414FD5: ("income", None),                                                  # every 32 ticks
    0x4191E2: ("cpu_income", None), 0x41929B: ("cpu_income", None),
    0x419354: ("cpu_income", None), 0x41940D: ("cpu_income", None),
    0x4150CB: ("cap", None), 0x415186: ("cap", None),
    0x408277: ("purchase", lambda r: r["eax"]),                                  # mov eax,[esp+0x1c]; cost [eax*2+0x534f88]
    0x408943: ("purchase", lambda r: 0x34),                                      # fixed cost address 0x534ff0
    0x408FA1: ("purchase", lambda r: r["edx"]),                                  # movsx edx, word [edi+0x23a4314]
    0x409B71: ("purchase", lambda r: r["ecx"] & 0xFF),                           # queued order, FUN_00409a80
    0x40B056: ("purchase", lambda r: r["ecx"]),                                  # cost * count
    0x424FC0: ("shot", None), 0x424981: ("shot", None),                          # computer, human (told apart by the player)
    0x427595: ("repair", None), 0x4275CC: ("repair_refund", None),               # paid, then 0x406af0; refunded if it refuses
    0x41A1DC: ("repair", None), 0x41A2AC: ("repair_refund", None),               # the same for a computer castle
}


def load(run_id):
    d = os.path.join(RUNS, run_id)
    ev = []
    with open(d + "/trace.jsonl") as f:
        for line in f:
            try:
                e = json.loads(line)
            except ValueError:
                continue        # last line of a live trace
            if e.get("ev") == "watch" and (int(e["at"], 16) - GOLD) % STRIDE == 0:
                ev.append(e)
    snaps = []
    size = 8 + REGION_LEN
    with open(d + "/snap.bin", "rb") as f:
        while len(b := f.read(size)) == size:
            snaps.append((struct.unpack_from("<d", b)[0], b[8:]))
    changes, last, held = [], None, []
    with open(d + "/poll.jsonl") as f:
        for line in f:
            try:
                e = json.loads(line)
            except ValueError:
                continue
            held += [(e["t"], p, v) for p, v in enumerate(e["bank"]) if v]
            for p, v in enumerate(e["cash"]):
                if last and v != last[p]:
                    changes.append((e["t"], p, v))
            last = e["cash"]
    return ev, snaps, changes, held


def rows(run_id):
    ev, snaps, changes, held = load(run_id)
    # trace wall_s -> poll clock: the same (player, value) seen by both; the median offset is robust to repeats
    first = {}
    for e in ev:
        first.setdefault(((int(e["at"], 16) - GOLD) // STRIDE, e["value"]), e["wall_s"])
    seen, offs = set(), []
    for t, p, v in changes:
        if (p, v) in first and (p, v) not in seen:
            seen.add((p, v))
            offs.append(t - first[(p, v)])
    off = statistics.median(offs)
    times = [t for t, _ in snaps]
    prev, out = {}, []
    for e in ev:
        p = (int(e["at"], 16) - GOLD) // STRIDE
        regs = {k: int(v, 16) for k, v in e["regs"].items()}
        kind, idf = WRITERS.get(regs["eip"], ("other", None))
        gold = struct.unpack("<i", struct.pack("<I", e["value"]))[0]
        i = max(0, bisect.bisect_right(times, e["wall_s"] + off) - 1)   # last snapshot before the write
        rec, nxt = snaps[i][1], snaps[min(i + 1, len(snaps) - 1)][1]
        out.append({"frame": e["frame"], "s": round(e["game_s"], 2), "player": p, "event": kind, "eip": hex(regs["eip"]),
                    "amount": gold - prev.get(p, 0), "gold": gold, "id": idf(regs) if idf else None,
                    "people": struct.unpack_from("<h", rec, PEOPLE + p * STRIDE - REGION)[0],
                    "people_after": struct.unpack_from("<h", nxt, PEOPLE + p * STRIDE - REGION)[0],
                    "tax": rec[TAX + p * STRIDE - REGION], "tax_after": nxt[TAX + p * STRIDE - REGION]})
        prev[p] = gold
    lead = statistics.median(e["wall_s"] - e["game_s"] for e in ev)          # wall clock to game seconds
    return out, [{"s": round(t - off - lead, 2), "player": p, "held": v} for t, p, v in held]


def income(base, people, tax):
    """0x414f0b..0x414f79: base/2 + people*base*tax/800, both divisions truncate."""
    return base // 2 + people * base * tax // 800


def income_fits(x, base):
    """The snapshots are 1 s apart, so people and tax at the write are bracketed by the one before and the one after."""
    return any(income(base, n, t) == x["amount"] for n in range(min(x["people"], x["people_after"]), max(x["people"], x["people_after"]) + 1)
               for t in range(min(x["tax"], x["tax_after"]), max(x["tax"], x["tax_after"]) + 1, 5))


def check(g):
    """Assertions on a golden object; returns the numbers reported in the notes."""
    gold, cost, inc = {}, {}, []
    for x in g["rows"]:
        p = x["player"]
        assert x["gold"] == gold.get(p, 0) + x["amount"], x        # no write was missed
        gold[p] = x["gold"]
        if x["event"] == "purchase":
            assert cost.setdefault(x["id"], x["amount"]) == x["amount"] < 0, x
        if x["event"] == "income":
            inc.append(x)
            assert income_fits(x, g["income_base"]), x
    gaps = [b["s"] - a["s"] for a, b in zip(inc, inc[1:])]
    c = collections.Counter(x["event"] for x in g["rows"])
    assert dict(c) == g["counts"], c
    return c, cost, statistics.median(gaps)


def export(run_id):
    r, held = rows(run_id)
    human = next(x["player"] for x in r if x["event"] == "income")
    inc = [x for x in r if x["event"] == "income"]
    base = [b for b in range(1, 101) if all(income_fits(x, b) for x in inc[1:])]
    assert len(base) == 1, base
    dropped = 0 if income_fits(inc[0], base[0]) else 1             # first tick can precede the first snapshot
    if dropped:
        inc[0].update(people_after=max(inc[0]["people"], inc[0]["people_after"], inc[1]["people"]), tax_after=inc[1]["tax"])
    g = {"source": "runtime capture, Strategie, CPU level 1, run " + run_id, "human": human, "income_base": base[0],
         "counts": dict(collections.Counter(x["event"] for x in r)), "held": held, "rows": r}
    check(g)
    with open(GOLDEN, "w") as f:
        f.write(json.dumps({k: v for k, v in g.items() if k != "rows"}, indent=1)[:-2] + ',\n "rows": [\n  ')
        f.write(",\n  ".join(json.dumps(x) for x in r) + "\n ]\n}\n")
    print(check(g), "first income row bracketed by the next snapshot:", dropped)


def selfcheck():
    with open(GOLDEN) as f:
        g = json.load(f)
    c, cost, gap = check(g)
    assert c["other"] == 0 and c["income"] > 50 and len(cost) >= 3, (c, cost)
    assert 1.9 < gap < 2.1, gap
    buys = [(x["s"], -x["amount"]) for x in g["rows"] if x["event"] == "purchase" and x["player"] == g["human"]]
    assert len(buys) == 6, buys                                    # each order of the human is held first, then paid
    assert all(any(h["held"] == -a and -0.2 < t - h["s"] < 1 for h in g["held"]) for t, a in buys), (buys, g["held"])
    assert {30, 50} <= {x["tax"] for x in g["rows"] if x["event"] == "income"}
    assert {x["amount"] for x in g["rows"] if x["event"] == "shot"} == {-52}
    print("economy_golden selfcheck ok:", dict(c), "costs", cost, "income period %.2f s" % gap)


def show(run_id):
    r, held = rows(run_id)
    print("gold held for orders (0x237f428):", [(h["s"], h["player"], h["held"]) for h in held])
    c = collections.Counter((x["player"], x["event"], x["eip"]) for x in r)
    for k, n in sorted(c.items()):
        print(*k, n)
    for x in r:
        if x["event"] in ("purchase", "other", "cap"):
            print("%7.2f s p%d %-8s %s id=%s amount=%d gold=%d" % (x["s"], x["player"], x["event"], x["eip"], x["id"], x["amount"], x["gold"]))
    inc = [x for x in r if x["event"] == "income"]
    for base in range(1, 41):
        ok = sum(income(base, x["people"], x["tax"]) == x["amount"] for x in inc)
        if inc and ok > len(inc) * 0.8:
            print("income base", base, "fits", ok, "of", len(inc))
    print("income tuples (people, tax, amount):", dict(collections.Counter((x["people"], x["tax"], x["amount"]) for x in inc)))


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("cmd", nargs="?", choices=("show", "export"))
    ap.add_argument("run_id", nargs="?")
    ap.add_argument("--selfcheck", action="store_true")
    a = ap.parse_args()
    if a.selfcheck:
        selfcheck()
    elif a.cmd and a.run_id:
        {"show": show, "export": export}[a.cmd](a.run_id)
    else:
        ap.error("show|export RUN_ID or --selfcheck")
