#!/usr/bin/env python3
"""Golden vectors for the two building limits of the buy lists (P8.5mb): Bauernhaeuser and one Superwaffe.

Usage: python3 -I tools_src/building_limit_vectors.py [--write | --selfcheck] [EXE]      (needs `pip install unicorn`)

Runs the original's list filler (0x483460, see build_window_vectors.py) in an emulator on made-up castles, with gold
enough that only the limits can lock a row:
  farms        buildings page, row 18 (Bauernhaus): the most Bauernhaeuser of the level (+0xfb, 0x239997b) from 0 to 6,
               finished 0..7 and under construction 0..1 (the original's count with buildings under construction, 0x4210e0)
  superweapon  weapons page, row 17 (Superwaffe): finished 0..1 and under construction 0..1, with a Schmiede and a
               Pulverfabrik standing so that the row is offered at all
  orders       the order itself (0x406730) for a Superwaffe and, to compare, a Trebuchet, with the weapons standing below,
               at and above the most of the castle (0x237f495, 0x237f497); 0 means the order is taken (P8.5mba)
The lock of a row is the byte the list writes at 0x23a3800 + row; 1 means locked here. Nothing from the game is embedded:
the castles are invented and only numbers are stored.

--write stores tools_src/golden/building_limits.json, which port/test/buildingLimits.test.ts replays.
--selfcheck runs the EXE again and compares it with the committed file.
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import ui_layout as ui  # noqa: E402
import build_window_vectors as bw  # noqa: E402
import build_progress_vectors as bp  # noqa: E402

GOLDEN = os.path.join(HERE, "golden", "building_limits.json")
FARM, SUPERWEAPON, MASON, POWDER_MILL, SMITH = 18, 17, 20, 21, 22
GOLD = 9000
TREBUCHET, CAP, LIVE_W, PENDING_W = 0x22, 0x237F497, 0x237F495, 0x237F496


def case(page, mostFarms, counts):
    """A castle with every right granted, so that only the limits decide the locks."""
    base = {str(t): [0, 0] for t in bw.COUNTED}
    base.update({str(MASON): [1, 0], str(SMITH): [1, 0], str(POWDER_MILL): [1, 0]})
    base.update(counts)
    return {"page": page, "gold": GOLD, "account": 0, "research": 0xFFFFFFFF, "known": 0, "queen": 0, "researching": 0,
            "learning": 0, "mayResearch": 0xFFFFFFFF, "mayArm": 0xFFFFFFFF, "mayBuild": 0xFFFFFFFF, "mostFarms": mostFarms,
            "wallMinutes": 240, "magicStart": 0, "clock": 16 * 5000, "zeppelins": 0, "counts": base}


def shown(lists, page, c):
    """Cost id -> locked for the rows the list shows. A row is an index into the page's texts, whose second item is the cost."""
    cost = {r: t[1] for r, t in enumerate(lists.texts(bw.PAGES[page]))}
    return {cost[r]: locked for r, locked in lists.run(c)}


def orders(path):
    """What 0x406730 answers to an order for a weapon-like piece, by the weapons that stand."""
    exe, out = bp.rc.Exe(path), []
    for typ in (0x11, TREBUCHET):
        for live in (0, 7, 8, 9):
            m = bp.Machine(exe)
            m.reset()
            m.u32(bp.CLOCK, bp.START_CLOCK)
            m.w(LIVE_W, [live])
            m.w(CAP, [8])
            refused = m.call(bp.ORDER, 0, typ, 10, 10, 0)
            out.append({"type": typ, "live": live, "cap": 8, "return": refused, "pending": m.uc.mem_read(PENDING_W, 1)[0]})
    return out


def collect(exe):
    lists = bw.Lists(exe)
    farms, weapons = [], []
    for limit in range(0, 7):
        for done in range(0, 8):
            for building in (0, 1):
                rows = shown(lists, "buildings", case("buildings", limit, {str(FARM): [done, building]}))
                farms.append({"limit": limit, "done": done, "building": building, "shown": FARM in rows,
                              "locked": bool(rows.get(FARM, False))})
    for done in (0, 1):
        for building in (0, 1):
            rows = shown(lists, "weapons", case("weapons", 5, {str(SUPERWEAPON): [done, building]}))
            weapons.append({"done": done, "building": building, "shown": SUPERWEAPON in rows,
                            "locked": bool(rows.get(SUPERWEAPON, False))})
    return {"farms": farms, "superweapon": weapons}


def summary(data):
    f, w = data["farms"], data["superweapon"]
    return {"farms": len(f), "farmsLocked": sum(r["locked"] for r in f), "superweapon": len(w),
            "superweaponLocked": sum(r["locked"] for r in w), "superweaponShown": sum(r["shown"] for r in w),
            "orders": len(data["orders"]), "ordersRefused": sum(r["return"] != 0 for r in data["orders"])}


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    exe = ui.Exe(args[0] if args else os.path.join(HERE, "..", "extracted", "exe", "Ballerburg.exe"))
    data = collect(exe)
    data["orders"] = orders(args[0] if args else os.path.join(HERE, "..", "extracted", "exe", "Ballerburg.exe"))
    n = summary(data)
    if "--write" in sys.argv:
        with open(GOLDEN, "w") as f:
            json.dump(data, f, separators=(",", ":"))
            f.write("\n")
    elif "--selfcheck" in sys.argv:
        with open(GOLDEN) as f:
            assert data == json.load(f), "the EXE gives other values than %s" % GOLDEN
        assert n["farms"] == 112 and n["superweapon"] == 4, n
        assert n["farmsLocked"] == 76 and n["superweaponShown"] == 4 and n["superweaponLocked"] == 3, n
        assert n["orders"] == 8 and n["ordersRefused"] == 2, n
        print("selfcheck ok: %s" % n)
        return
    print(n)


if __name__ == "__main__":
    main()
