#!/usr/bin/env python3
"""Golden vectors for turn order and round end (P7.7, issue 266).

  python3 -I tools_src/turns_golden.py build RUN=LABEL...   read local traces (~/ballerburg-captures/runs/RUN/trace.jsonl),
                                                            write tools_src/golden/turns.json (numbers only)
  python3 -I tools_src/turns_golden.py --selfcheck          check turns.json against the rules read from the local EXE

LABEL is the game mode of the run (hotseat, schnell, action, ...). The runs need these trace options:
  --break 0x41583a@abs:0x2378c54:4,0x41583a@abs:0x2378fd4:4,0x416a30@abs:0x2378c54:4,0x41657e@abs:0x2378c54:4,0x416b4b@abs:0x2378c54:4,
          0x4386c0@abs:0x2380a1d:1,0x4386c0@abs:0x2382029:1,0x4386c0@abs:0x2383635:1,0x4386c0@abs:0x2384c41:1
  --watch 0x2380a1d:1:w,0x2382029:1:w,0x2383635:1:w,0x2384c41:1:w   --state-s 5
A turn is one hit of the player write 0x41583a. A round end is the first loser-flag change to 0xff after the start
on a side that was still in the match, in a run that then reached the results screen 0x4386c0.
"""
import json
import os
import struct
import sys

RUNS = os.path.expanduser("~/ballerburg-captures/runs")
REPO = os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
GOLDEN = os.path.join(REPO, "tools_src", "golden", "turns.json")
EXE = os.environ.get("BALLERBURG_EXE", os.path.join(REPO, "extracted", "exe", "Ballerburg.exe"))
FLAG, STRIDE = 0x2380A1D, 0x160C
TICK, COUNTER = 0x2378C54, 0x2378FD4
TURN_WRITE, RESULTS = 0x41583A, 0x4386C0
# flag write instruction -> (eip after it as the watch reports it, reason)
FLAG_WRITES = {0x416A30: (0x416A37, "goal check"), 0x41657E: (0x416585, "no weapons left")}
# "one side left" branch: 0x416b20..0x416b35 set all four flags to 0xff, 0x416b4b then writes 1 for the side that is left
LAST_SIDE_WRITE, LAST_SIDE_EIPS = 0x416B4B, (0x416B27, 0x416B2E, 0x416B35, 0x416B3C)
INACTIVE_EIP = 0x4179E3        # after 0x4179dc: slots without a player get 0xff at the first check
PALACE = 29


def load(run):
    out = []
    with open(os.path.join(RUNS, run, "trace.jsonl")) as f:
        for line in f:
            try:
                out.append(json.loads(line))
            except ValueError:
                pass
    return out


def dumps_after(ev, i):
    """The dump events that belong to the break event at index i: {address: value}."""
    out = {}
    for e in ev[i + 1:]:
        if e["ev"] != "dump":
            break
        if e.get("k") == "abs" and "hex" in e:
            out[int(e["off"], 16)] = int.from_bytes(bytes.fromhex(e["hex"]), "little")
    return out


def extract(run, mode):
    ev = load(run)
    turns, end, winner = [], None, None
    limit_forced = any(e["ev"] == "limit_set" for e in ev)
    limit = next(e["limit_min"][0] for e in ev if e["ev"] == "state")   # record of side 0 = [0x2378c77] in these runs
    if limit_forced:
        limit = next(e["value"] for e in ev if e["ev"] == "limit_set")
    palace, forced_dur = None, any(e["ev"] == "palace_dur_set" for e in ev)
    inactive = set()       # sides without a player: 0xff from the first check on
    for i, e in enumerate(ev):
        if e["ev"] == "break" and int(e["at"], 16) == TURN_WRITE:
            d = dumps_after(ev, i)
            t = {"tick": d[TICK], "turn_counter": d[COUNTER] & 0xFFFF, "player": int(e["regs"]["eax"], 16)}
            if t not in turns:     # a break given twice logs twice
                turns.append(t)
        elif e["ev"] == "removal" and e["type"] == PALACE:
            palace = {"side": e["owner"], "tick": e["tick"]}
        elif e["ev"] == "watch" and e["value"] == 0xFF and (
                e["game_s"] <= 10 or int(e["regs"]["eip"], 16) == INACTIVE_EIP):
            inactive.add((int(e["at"], 16) - FLAG) // STRIDE)
        elif e["ev"] == "watch" and e["value"] == 0xFF and end is None:
            side = (int(e["at"], 16) - FLAG) // STRIDE
            eip = int(e["regs"]["eip"], 16)
            if eip in LAST_SIDE_EIPS:
                va = LAST_SIDE_WRITE
                win = next(x for x in ev[i:] if x["ev"] == "watch" and x["value"] == 1 and int(x["regs"]["eip"], 16) == LAST_SIDE_WRITE + 7)
                winner = (int(win["at"], 16) - FLAG) // STRIDE
                side = (set(range(4)) - inactive - {winner}).pop()
            else:
                va = next(v for v, (after, _) in FLAG_WRITES.items() if after == eip)
            tick = None
            near = list(range(i - 1, max(i - 40, 0), -1)) + list(range(i + 1, min(i + 40, len(ev))))
            for j in near:   # the break at the write itself, same game time
                if ev[j]["ev"] == "break" and int(ev[j]["at"], 16) == va and ev[j]["game_s"] == e["game_s"]:
                    tick = dumps_after(ev, j).get(TICK)
                    break
            end = {"run": run, "mode": mode, "tick": tick, "loser_side": side, "writer_eip": hex(va), "limit_byte": limit,
                   "limit_forced": limit_forced, "active_player": turns[-1]["player"] if turns else None,
                   "palace_removed": palace["side"] if palace else None, "palace_tick": palace["tick"] if palace else None,
                   "palace_durability_forced": forced_dur}
    res = next((i for i, e in enumerate(ev) if e["ev"] == "break" and int(e["at"], 16) == RESULTS), None)
    if end is not None:
        if res is None:
            sys.exit("%s: loser flag without the results screen" % run)
        d = dumps_after(ev, res)
        end["flags_at_results"] = [d[FLAG + s * STRIDE] for s in range(4)]
        end["winner_side"] = winner       # empty slots can carry 1 as well (same team byte), so not read from the flags
        end["empty_slots"] = sorted(inactive)
    return turns, end


def build(args):
    g = {"turns": {}, "round_ends": []}
    for a in args:
        run, mode = a.split("=")
        turns, end = extract(run, mode)
        if turns:
            g["turns"][run] = turns
        if end:
            g["round_ends"].append(end)
        print(run, mode, "turns", len(turns), "end", end)
    with open(GOLDEN, "w") as f:
        f.write('{"turns": {\n' + ",\n".join(' "%s": [\n%s]' % (r, ",\n".join("  " + json.dumps(t) for t in ts))
                                             for r, ts in g["turns"].items()))
        f.write('},\n"round_ends": [\n' + ",\n".join(" " + json.dumps(e) for e in g["round_ends"]) + "]}\n")


def selfcheck():
    g = json.load(open(GOLDEN))
    d = open(EXE, "rb").read()
    at = lambda va, n: d[va - 0x400000:][:n]
    assert at(TURN_WRITE, 5) == b"\xa3" + struct.pack("<I", 0x2378C6C), "turn write"
    assert at(0x416A30, 7) == b"\xc6\x82" + struct.pack("<I", FLAG) + b"\xff", "flag write, goal check"
    assert at(0x41657E, 7) == b"\xc6\x81" + struct.pack("<I", FLAG) + b"\xff", "flag write, no weapons"
    assert at(LAST_SIDE_WRITE, 7) == b"\xc6\x81" + struct.pack("<I", FLAG) + b"\x01", "flag write, last side"
    turn_len = at(0x536A55, 1)[0]
    assert turn_len == 30, turn_len
    n = 0
    for run, ts in g["turns"].items():
        for i, t in enumerate(ts):
            assert t["turn_counter"] == i + 1 and t["tick"] == (i + 1) * turn_len * 16, (run, t)
            assert i < 1 or t["player"] != ts[i - 1]["player"], (run, t)
            assert i < 2 or t["player"] == ts[i - 2]["player"], (run, t)
            n += 1
    kinds = {"time": 0, "palace": 0, "weapons": 0}
    for e in g["round_ends"]:
        flags, other = e["flags_at_results"], (set(range(4)) - set(e["empty_slots"]) - {e["loser_side"]}).pop()
        assert len(e["empty_slots"]) == 2 and flags[e["loser_side"]] == 0xFF, e
        assert flags[other] == (0 if e["winner_side"] is None else 1) and e["winner_side"] in (None, other), e
        assert (e["winner_side"] is not None) == (e["writer_eip"] == hex(LAST_SIDE_WRITE)), e
        assert e["tick"] is None or e["tick"] % 32 == 0, e
        if e["writer_eip"] == "0x41657e":
            assert e["mode"] == "action", e
            kinds["weapons"] += 1
        elif e["palace_removed"] is not None:
            assert e["loser_side"] == e["palace_removed"] and 0 < e["tick"] - e["palace_tick"] <= 32, e
            if e["active_player"] is not None:     # HotSeat: the side on turn is checked, it loses or it is the last one left
                assert (e["winner_side"] is None) == (e["active_player"] == e["loser_side"]), e
            kinds["palace"] += 1
        else:      # first check (every 32 ticks) with tick >> 4 above limit * 60; the side on turn loses
            assert e["tick"] == e["limit_byte"] * 960 + 32 and e["loser_side"] == e["active_player"], e
            kinds["time"] += 1
    assert kinds["time"] >= 3 and kinds["palace"] >= 2, kinds
    print("turns_golden selfcheck: ok (%d turns in %d runs, round ends %s)" % (n, len(g["turns"]), kinds))


if __name__ == "__main__":
    if sys.argv[1:] == ["--selfcheck"]:
        selfcheck()
    elif sys.argv[1:2] == ["build"] and len(sys.argv) > 2:
        build(sys.argv[2:])
    else:
        sys.exit(__doc__)
