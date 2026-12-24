#!/usr/bin/env python3
"""Golden vectors for castle-cell damage (P7.5, issue 264).

  python3 -I tools_src/damage_golden.py build RUN...   read local traces (~/ballerburg-captures/runs/RUN/trace.jsonl),
                                                       write tools_src/golden/damage.json (numbers only)
  python3 -I tools_src/damage_golden.py --selfcheck    replay damage.json with the damage tables of the local EXE

Events come from the gdb_trace points: "hit" (0x403820, entry: durability before),
"dhit_after" (0x403bd8, after the direct durability store) and "area_after" (0x405a0e, after the area store).
A direct hit without "dhit_after" took the removal branch (0x403de6); its durability after is 0 by the removal path.
Area: durability before is derived as after + damage byte [0x535190 + type], or read by the program itself when the
run has --break 0x405a08@ebp:0x237f4f2:1 (the byte just before the store 0x405a08); those events carry "measured": true.
"""
import json
import os
import struct
import sys

RUNS = os.path.expanduser("~/ballerburg-captures/runs")
REPO = os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
GOLDEN = os.path.join(REPO, "tools_src", "golden", "damage.json")
EXE = os.environ.get("BALLERBURG_EXE", os.path.join(REPO, "extracted", "exe", "Ballerburg.exe"))
DIRECT_TABLE = 0x5356F7     # 10 bytes per t
AREA_TABLE = 0x535190       # one byte per cell type
AREA_STORE, DURABILITY, STRIDE = 0x405A08, 0x237F4F2, 0x160C
MIN_EVENTS, MIN_TYPES = 50, 5


def load(path):
    out = []
    with open(path) as f:
        for line in f:
            try:
                out.append(json.loads(line))
            except ValueError:
                pass
    return out


def build(run_ids):
    events = []
    for rid in run_ids:
        pending = None
        before = None      # (offset of the cell, durability) read just before the area store, if traced
        ebp = None
        for e in load(os.path.join(RUNS, rid, "trace.jsonl")):
            if e["ev"] == "hit" and e.get("cls") == "0x100000":
                pending = e
            elif e["ev"] == "dhit_after" and pending is not None:
                word = int(pending["word"][0], 16)
                events.append({"path": "direct", "t": pending["t"], "cell_type": word >> 10, "flags": word & 0x3FF,
                               "durability_before": pending["dur"], "durability_after": e["dur_after"], "removed": False,
                               "owner": e["owner"]})
                pending = None
            elif e["ev"] == "removal" and pending is not None and (e["owner"], e["cell"]) == (
                    (int(pending["id"], 16) >> 16) & 3, int(pending["id"], 16) & 0xFFFF):
                events.append({"path": "direct", "t": pending["t"], "cell_type": e["type"], "flags": None,
                               "durability_before": pending["dur"], "durability_after": None, "removed": True,
                               "owner": e["owner"]})
                pending = None
            elif e["ev"] == "break" and int(e["at"], 16) == AREA_STORE:
                ebp = int(e["regs"]["ebp"], 16)
            elif e["ev"] == "dump" and int(e["at"], 16) == AREA_STORE and int(e["off"], 16) == DURABILITY and ebp is not None:
                before = (ebp, int(e["hex"], 16))
            elif e["ev"] == "area_after":
                typ = e["type"]
                if before is not None and before[0] == e["owner"] * STRIDE + e["cell"] * 12:
                    events.append({"path": "area", "t": typ, "cell_type": typ, "flags": None, "durability_before": before[1],
                                   "durability_after": e["dur_after"], "removed": False, "owner": e["owner"], "measured": True})
                    before = None
                    continue
                events.append({"path": "area", "t": typ, "cell_type": typ, "flags": None,
                               "durability_before": e["dur_after"] + e["dmg"], "durability_after": e["dur_after"],
                               "removed": False})
    return events


def read_tables():
    d = open(EXE, "rb").read()
    direct = [d[DIRECT_TABLE - 0x400000 + 10 * t] for t in range(34)]
    area = [d[AREA_TABLE - 0x400000 + t] for t in range(34)]
    return direct, area


def selfcheck():
    g = json.load(open(GOLDEN))
    ev = g["events"]
    assert len(ev) >= MIN_EVENTS, len(ev)
    types = {e["cell_type"] for e in ev}
    assert len(types) >= MIN_TYPES, sorted(types)
    direct, area = read_tables()
    for e in ev:
        if e["path"] == "direct":
            dmg = direct[e["t"]]
            if not e["removed"]:
                assert e["durability_after"] == e["durability_before"] - dmg, e
                assert e["durability_before"] > dmg, e
        else:
            dmg = area[e["cell_type"]]
            assert e["durability_before"] - dmg == e["durability_after"], e
    measured = [e for e in ev if e.get("measured")]
    owners = {p: sorted({e["owner"] for e in ev if e["path"] == p and "owner" in e}) for p in ("direct", "area")}
    assert len(measured) >= 40 and len(owners["direct"]) >= 3 and len(owners["area"]) >= 2, (len(measured), owners)
    print("damage golden selfcheck: ok (%d events, %d cell types, %d direct, %d area of which %d with both bytes read, owners %s)" % (
        len(ev), len(types), sum(e["path"] == "direct" for e in ev), sum(e["path"] == "area" for e in ev), len(measured), owners))


if __name__ == "__main__":
    if "--selfcheck" in sys.argv:
        selfcheck()
    elif sys.argv[1:2] == ["build"]:
        evs = build(sys.argv[2:])
        os.makedirs(os.path.dirname(GOLDEN), exist_ok=True)
        with open(GOLDEN, "w") as f:
            json.dump({"runs": sys.argv[2:], "events": evs}, f, indent=0)
        print("wrote %d events" % len(evs))
    else:
        sys.exit(__doc__)
