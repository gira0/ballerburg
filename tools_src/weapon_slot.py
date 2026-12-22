#!/usr/bin/env python3
"""Decode the per-player weapon slot records and compare them with traced shots (P4.1v).

  python3 -I tools_src/weapon_slot.py --selfcheck
  python3 -I tools_src/weapon_slot.py ID...     ID = run folder under ~/ballerburg-captures/runs/

The runs must have been traced with a break on a fire call (0x424ab0 or 0x425879) that dumps the call's
ebp locals and the four slot blocks (abs:0x237ff00 + p*0x160c), see notes/P4.1v-weapon-slot-record.md.
Contains no game bytes.
"""
import json
import os
import struct
import sys

RUNS = os.path.expanduser("~/ballerburg-captures/runs")
BASE, PLAYER, SLOT, SLOTS = 0x237FF00, 0x160C, 36, 13
# break address -> (return address of the traced shot_in, indexes of owner and slot in the ebp dump)
CALLS = {"0x424ab0": ("0x424ab5", 0, 4), "0x425879": ("0x42587e", 8, 0)}
# run -> (shots, exact)
KNOWN = {"p41v2_4": (14, 14), "p41v2_3": (16, 16)}


def decode(rec):
    """rec: the 36 bytes starting at 0x237ff02 + owner*0x160c + slot*36 (record +0 = type word)."""
    word, reload_ = struct.unpack_from("<HH", rec, 0)
    aim, last_aim, target = struct.unpack_from("<HHH", rec, 0x0C)
    return {"type": word >> 10, "cell_y": (word >> 5) & 31, "cell_x": word & 31,
            "reload": reload_ & 0xFFF, "flags": reload_ >> 12,
            "power": rec[0x0A], "last_power": rec[0x0B],
            "aim": aim, "last_aim": last_aim, "target_aim": target,
            "hit_x": struct.unpack_from("<h", rec, 0x16)[0], "hit_z": struct.unpack_from("<h", rec, 0x18)[0],
            "damage": rec[0x1B]}


def elevation(aim):
    return ((aim >> 10) + 5) * 11


def heading(aim, castle_turn=0):
    """4096ths of a turn; the game divides toward zero before negating (0x42423d..)."""
    return (castle_turn * 0x400 - (aim & 0x3FF) * 0x5B // 16) & 0xFFF


def shots(run_id):
    """(decoded record, shot_in event) for every traced fire call."""
    ebp, blocks, at = None, {}, None
    with open(os.path.join(RUNS, run_id, "trace.jsonl")) as f:
        for line in f:
            try:
                e = json.loads(line)
            except ValueError:
                continue
            if e.get("ev") == "dump" and e.get("at") in CALLS and "hex" in e:
                if e["k"] == "ebp":
                    ebp, blocks, at = bytes.fromhex(e["hex"]), {}, e["at"]
                else:
                    blocks[(int(e["off"], 16) - BASE) // PLAYER] = bytes.fromhex(e["hex"])
            elif e.get("ev") == "shot_in" and ebp and e["ret"] == CALLS[at][0]:
                owner, slot = ebp[CALLS[at][1]], ebp[CALLS[at][2]]
                assert slot < SLOTS
                yield decode(blocks[owner][SLOT * slot + 2:SLOT * slot + 2 + SLOT]), e
                ebp = None


def check(run_id):
    total = exact = 0
    for r, e in shots(run_id):
        total += 1
        exact += (r["type"], r["power"], elevation(r["aim"]), heading(r["aim"])) == \
            (e["type"], e["power"], e["elev"], e["head"])
    return total, exact


def selfcheck():
    rec = bytes([0x30, 0xBA]) + bytes(8) + bytes([44, 48]) + struct.pack("<H", (17 << 10) | 3) + bytes(22)
    d = decode(rec)
    assert (d["type"], d["cell_y"], d["cell_x"], d["power"], d["last_power"]) == (0x2E, 17, 16, 44, 48)
    assert elevation(d["aim"]) == 242 and heading(d["aim"]) == 4096 - 17
    for run_id, want in KNOWN.items():
        assert check(run_id) == want, run_id
    print("weapon_slot selfcheck: ok (%d traced shots)" % sum(v[1] for v in KNOWN.values()))


if __name__ == "__main__":
    args = sys.argv[1:]
    if args == ["--selfcheck"]:
        selfcheck()
    elif args:
        for run_id in args:
            print(run_id, "shots %d exact %d" % check(run_id))
    else:
        sys.exit(__doc__)
