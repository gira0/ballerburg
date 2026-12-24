#!/usr/bin/env python3
"""P8.3pe: gold, reload and repair ticks measured in a solo match against the port's rules (port/src/sim).

--selfcheck checks the captured rows below against the rules. --run ID reads a local trace made with the probes in
notes/P8.3pe-solo-match-ticks.md and checks every row of it.
"""
import json
import os
import re
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
# people, tax, base -> gold of one income step (probe 0x414f7e), and the ticks of paid shot, ball and reload end (person, weapon 0x22)
INCOME = [(15, 30, 12, 12), (18, 30, 12, 14), (20, 30, 12, 15), (22, 30, 12, 15), (25, 30, 12, 17), (27, 30, 12, 18)]
SHOTS = [(159, 164), (517, 522), (879, 884), (1240, 1245), (1598, 1603), (1959, 1964), (2320, 2325)]


def income(people, tax, base):
    return (base >> 1) + people * base * tax // 800


def table(name):
    text = open(os.path.join(ROOT, "port", "src", "sim", "tables.ts")).read()
    return [int(x) for x in re.search(r"export const %s = \[([^\]]*)\]" % name, text).group(1).split(",")]


def selfcheck():
    assert all(income(p, t, b) == g for p, t, b, g in INCOME)
    assert table("RELOAD")[0] * 16 == 288 and table("SHOT_COST")[0] * 15 // 10 == 52
    assert {b - a for a, b in SHOTS} == {table("BALL_DELAY")[0] + 2}
    print("selfcheck ok: %d income rows, reload 288, shot price 52, ball %d ticks after the order" % (len(INCOME), 5))


def run(run_id):
    ev = [json.loads(x) for x in open(os.path.expanduser("~/ballerburg-captures/runs/%s/trace.jsonl" % run_id))]
    rows = [e for e in ev if e.get("name") == "income"]
    good = sum(income(e["people"], e["tax"], e["base"]) == e["amount"] and e["tick"] % 32 == 0 for e in rows)
    words = {(e["type"], e["word"] & 0xFFF) for e in ev if e.get("name") == "reload"}
    print(run_id, "income rows", len(rows), "equal", good, "reload (type, ticks)", sorted(words))


if __name__ == "__main__":
    if "--selfcheck" in sys.argv:
        selfcheck()
    elif sys.argv[1:2] == ["--run"]:
        run(sys.argv[2])
    else:
        sys.exit(__doc__)
