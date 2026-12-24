#!/usr/bin/env python3
"""Golden vectors for the CPU's castle decisions (P8.3q): the original planner runs on made-up castles.

Usage: python3 -I tools_src/cpu_planner_vectors.py [--write | --selfcheck] [EXE]      (needs `pip install unicorn`)

Runs these functions of the user's own Ballerburg.exe in an emulator, on castles from a fixed seed (no game data):
  0x415880  whole planner turn             0x41a300  weapon purchase        0x41aaa0  item choice alone
  0x41c6a0  wall or tower                  0x41aff0  economy building       0x418e80  research
  0x419af0  repair                         0x418130  tax rate and alarm level
Only the three functions that carry out an order are replaced; their arguments are the recorded decision:
  0x406730  place a building or weapon     0x4072d0  start research         0x406af0  start a repair
The function that casts a spell, 0x4071c0, runs as it is, because it draws random numbers and restarts the charging.
--write stores inputs and results in tools_src/golden/cpu_planner.json, which port/test/cpuPlanner.test.ts replays.
--selfcheck runs everything again, compares with that file, and compares the tables of port/src/cpuPlannerTables.ts
with the EXE.
"""
import importlib.util
import json
import os
import random
import re
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location("removal_callees", os.path.join(HERE, "removal_callees.py"))
rc = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(rc)

GOLDEN = os.path.join(HERE, "golden", "cpu_planner.json")
TABLES_TS = os.path.join(HERE, "..", "port", "src", "cpuPlannerTables.ts")
SEED, CASTLES = 0x8310, 80
OPS = {"plan": (0x415880, 300), "weapon": (0x41A300, 200), "item": (0x41AAA0, 80), "wall": (0x41C6A0, 200),
       "economy": (0x41AFF0, 240), "research": (0x418E80, 60), "repair": (0x419AF0, 160), "upkeep": (0x418130, 80)}
PLACE, RESEARCH, REPAIR, SPELL = 0x406730, 0x4072D0, 0x406AF0, 0x4071C0
ORDERS = {PLACE: 5, RESEARCH: 2, REPAIR: 3, SPELL: 4}
STRIDE, GROUPS, FULL = rc.STRIDE, 0x536520, 0x53516C
RAND, TICK, NIGHT, SIDE, PLAYERS = 0x53C3B8, 0x2378C54, 0x2378C74, 0x2378C77, 0x534E80
CHAPTER, MISSION, FREE_MODE = 0x2378C75, 0x2378C76, 0x2378CA2
FIRES, FIRE_HEAD, RECORD, MARKS = 0x2399B20, 0x534E9E, 0x2399880, 0x2380704

# Player fields: name -> (address, format). The first group is written and read back, the second only written.
STATE = {"cash": (0x237F420, "i"), "weapons": (0x237F4E0, "i"), "economy": (0x237F4E8, "i"), "walls": (0x237F4DC, "i"),
         "research": (0x237F4E4, "i"), "learnTime": (0x237F4A0, "h"), "spell": (0x237F4B2, "B"),
         "economyStage": (0x237F441, "B"), "taxRate": (0x237F4B0, "B"), "alarm": (0x237F49A, "B"), "charge": (0x237F4A2, "h")}
INPUT = {"level": (0x237F498, "B"), "personality": (0x237F487, "B"), "researchKind": (0x237F488, "B"),
         "orderedBuildings": (0x237F48F, "B"), "orderedWeapons": (0x237F496, "B"), "weaponCap": (0x237F497, "B"),
         "population": (0x237F4A8, "h"), "researched": (0x237F42C, "I"), "researching": (0x237F4B1, "B"),
         "spells": (0x237F430, "I"), "spellsRunning": (0x237F443, "B"),
         "enemies": (0x237F4B4, "B"), "opponent": (0x237F4B3, "B"), "directions": (0x237F484, "H")}
# Level record: name -> (offset, format, per player stride or 0)
RULES = {"buildings": (0x134, "I", 4), "weapons": (0xCC, "I", 4), "research": (0xB4, "I", 4), "spells": (0xDC, "I", 4),
         "bigWeapon": (0x0A, "B", 1), "nightWork": (0xF7, "B", 0), "maxBuildings": (0xF8, "B", 0),
         "maxFarms": (0xFB, "B", 0), "wallMinutes": (0xFC, "B", 0), "buildMinutes": (0xFD, "B", 0),
         "repairMinutes": (0xFE, "B", 0), "spellStart": (0x100, "B", 1), "spellMinutes": (0x104, "B", 0)}


class Machine(rc.Machine):
    """The inherited machine without its per-instruction hook: only the three order functions are intercepted."""

    def __init__(self, exe):
        import unicorn
        from unicorn import x86_const as x86
        self.x86, self.orders = x86, []
        self.uc = uc = unicorn.Uc(unicorn.UC_ARCH_X86, unicorn.UC_MODE_32)
        uc.mem_map(rc.BASE, 0x2400000)
        uc.mem_map(self.STOP, 0x20000)
        for vsize, vaddr, rawsize, rawptr in exe.sections:
            uc.mem_write(rc.BASE + vaddr, exe.data[rawptr:rawptr + min(rawsize, vsize)])
        for addr, argc in ORDERS.items():
            if addr != SPELL:
                uc.mem_write(addr, b"\x31\xc0\xc3")                   # xor eax, eax; ret
            uc.hook_add(unicorn.UC_HOOK_CODE, self._order, argc, begin=addr, end=addr)

    def _order(self, uc, addr, size, argc):
        esp = uc.reg_read(self.x86.UC_X86_REG_ESP)
        args = struct.unpack("<%di" % argc, uc.mem_read(esp + 4, 4 * argc))
        self.orders.append([addr] + list(args[1:]))

    def call(self, addr, *args):
        esp = self.STOP + 0x10000
        self.w(esp - 0x4000, b"\xa5" * 0x4000)                        # nothing may depend on old stack contents
        self.w(esp, struct.pack("<%di" % (len(args) + 1), self.STOP, *args))
        self.uc.reg_write(self.x86.UC_X86_REG_ESP, esp)
        self.uc.emu_start(addr, self.STOP, count=60000000)
        assert self.uc.reg_read(self.x86.UC_X86_REG_EIP) == self.STOP, "did not return from %#x" % addr
        return self.uc.reg_read(self.x86.UC_X86_REG_EAX)

    def put(self, va, fmt, value):
        self.w(va, struct.pack("<" + fmt, value))

    def get(self, va, fmt):
        return struct.unpack("<" + fmt, self.uc.mem_read(va, struct.calcsize(fmt)))[0]

    def chain(self, base, stride, order):
        for prev, i, nxt in zip([255] + order, order, order[1:] + [255]):
            self.w(base + stride * i, bytes([prev, nxt]))
        return bytes([order[0] if order else 255])

    def castle(self, owner, castle, size, groups):
        o = owner * STRIDE
        counters = [0] * 36
        for tile in castle["reserved"]:
            self.w(rc.GRID_CELL + o + tile, b"\xfe")
        for i, typ, b, c, flags, dur in castle["cells"]:
            self.w(rc.CELL + o + 12 * i, struct.pack("<HHB", typ << 10 | c << 5 | b, flags, dur))
            self.grid(rc.GRID_CELL, owner, b, c, size[typ], i)
            counters[2 * groups[typ] + (flags & 0xC000 == 0x4000)] += 1
        for i, typ, b, c in castle["weapons"]:
            self.w(rc.WEAPON + o + 36 * i, struct.pack("<H", typ << 10 | c << 5 | b))
            if typ < 0x34:
                self.grid(rc.GRID_WEAPON, owner, b, c, size[typ], i)
        for i, typ, b, c in castle["ruins"]:
            self.w(rc.RUIN + o + 6 * i, struct.pack("<HH", typ << 10 | c << 5 | b, 0))
            self.grid(rc.GRID_WEAPON, owner, b, c, size[typ], i + 13)
        for tile, value in castle["marks"]:
            b, c = divmod(tile, 24)
            va = MARKS + o + (b >> 2) * 24 + c
            self.w(va, bytes([self.b(va) | value << 2 * (b & 3)]))
        self.w(0x237F48C + o, self.chain(rc.CELL - 2 + o, 12, [r[0] for r in castle["cells"]]))
        self.w(0x237F493 + o, self.chain(rc.WEAPON - 2 + o, 36, [r[0] for r in castle["weapons"]]))
        self.w(0x237F490 + o, self.chain(rc.RUIN - 2 + o, 6, [r[0] for r in castle["ruins"]]))
        self.w(rc.LIVE_B + o, bytes([live_buildings(castle)]))
        self.w(rc.LIVE_W + o, bytes([live_weapons(castle)]))
        self.w(0x237F4B6 + o, bytes(counters))
        self.w(0x237F442 + o, bytes([castle["cells"][castle["palace"]][0]]))
        self.w(0x237F478 + o, struct.pack("<bb", *castle["origin"]))
        self.w(0x237F47C + o, struct.pack("<4h", *castle["box"]))
        self.w(0x237F486 + o, bytes([castle["rotation"]]))

    def load(self, vec, castles, size, groups):
        self.w(0x237F400, b"\0" * (4 * STRIDE))
        for p in range(4):
            self.w(rc.GRID_CELL + p * STRIDE, b"\xff" * 0x600)
        self.w(RECORD, b"\0" * 0x144)
        self.w(rc.QUEUE, b"\xff" * 0x80)
        self.w(rc.QHEAD, struct.pack("<hh", -1, 0))
        self.orders = []
        for p, k in enumerate(vec["castles"]):
            self.castle(p, castles[k], size, groups)
            for fields, values in ((INPUT, vec["input"]), (STATE, vec["state"])):
                for name, (va, fmt) in fields.items():
                    self.put(va + p * STRIDE, fmt, values[p][name])
        for name, (off, fmt, per) in RULES.items():
            self.put(RECORD + off + per * vec["p"], fmt, vec["rules"][name])
        self.w(PLAYERS, struct.pack("<I", len(vec["castles"])))
        self.w(SIDE, b"\0")
        self.w(NIGHT, bytes([vec["night"]]))
        self.w(CHAPTER, bytes([vec["chapter"]]))
        self.w(MISSION, bytes([vec["mission"]]))
        self.w(FREE_MODE, bytes([vec["freeMode"]]))
        self.u32(TICK, vec["tick"])
        self.u32(RAND, vec["seed"])
        for i, (x, z) in enumerate(vec["fires"]):
            nxt = i + 1 if i + 1 < len(vec["fires"]) else 255
            self.w(FIRES + 10 * i, struct.pack("<BBhhhh", i - 1 & 255, nxt, 0, 0, x, z))
        self.w(FIRE_HEAD, b"\0" if vec["fires"] else b"\xff")

    def run(self, vec):
        ret = self.call(OPS[vec["op"]][0], vec["p"]) & 0xFFFFFFFF
        assert len(self.orders) <= 1
        o = vec["p"] * STRIDE
        after = {name: self.get(va + o, fmt) for name, (va, fmt) in STATE.items()}
        before = vec["state"][vec["p"]]
        want = {"order": self.orders[0] if self.orders else None, "seed": self.get(RAND, "I"),
                "state": {k: v for k, v in after.items() if v != before[k]}}
        if vec["op"] not in ("plan", "repair", "upkeep"):
            want["ret"] = ret & 0xFF
        return want


def live_buildings(castle):
    return sum(1 for r in castle["cells"] if r[1] <= 0x1D and r[1] not in (0x10, 0x11))


def live_weapons(castle):
    return sum(1 for r in castle["weapons"] if r[1] != 0x35)


# ---- made-up castles ----

class Plot:
    def __init__(self, rng, size):
        self.rng, self.size, self.used = rng, size, set()

    def fits(self, typ, b, c, gap):
        n = self.size[typ]
        if not (0 <= b <= 32 - n and 0 <= c <= 24 - n):
            return False
        return all((x, y) not in self.used for x in range(b - gap, b + n + gap) for y in range(c - gap, c + n + gap))

    def take(self, typ, b, c):
        self.used |= {(b + x, c + y) for x in range(self.size[typ]) for y in range(self.size[typ])}

    def find(self, typ, gap):
        for _ in range(200):
            b, c = self.rng.randrange(32), self.rng.randrange(24)
            if self.fits(typ, b, c, gap):
                self.take(typ, b, c)
                return b, c
        return None


def make_castle(rng, size, full, style):
    """Palace, economy buildings, wall lines with towers, weapons on platforms and on walls, ruins, marks."""
    plot, cells, weapons = Plot(rng, size), [], []
    ids, slots = rng.sample(range(200), 200), rng.sample(range(13), 13)

    def add(typ, b, c, finished=False):
        flags = 0 if finished else rng.choice([0] * 12 + [0x4000, 0x8000, 0xC000])
        dur = rng.choice([full[typ]] * 3 + [full[typ] // 2, rng.randint(1, full[typ])])
        cells.append([ids.pop(), typ, b, c, flags | rng.randrange(0x4000), dur])

    add(0x1D, *plot.find(0x1D, 0), finished=True)
    palace = cells[0][0]
    kinds, scarce = [], rng.random() < 0.3
    if style != "bare":
        kinds += [0x14] + [0x12] * rng.randint(0, 2 if scarce else 7)
        kinds += [t for t in (0x13, 0x15, 0x16, 0x18, 0x19, 0x1A, 0x1B, 0x1C, 0x0F) if rng.random() < 0.55]
        kinds += rng.choices((0x13, 0x14, 0x18, 0x1C, 0x10, 0x11), k=rng.choice([0, 0, 1, 3]))
    for typ in kinds:
        spot = plot.find(typ, rng.choice([0, 1]))
        if spot:
            add(typ, *spot, finished=rng.random() < 0.8)
    big = rng.random() < 0.5
    for _ in range({"bare": 0, "open": 1, "walled": 5}[style]):
        b, c = rng.randrange(32), rng.randrange(24)
        db, dc = rng.choice([(1, 0), (0, 1)])
        for n in range(rng.randint(2, 11)):
            if rng.random() < 0.12:
                db, dc = dc, db
            if plot.fits(0, b, c, 0):
                plot.take(0, b, c)
                add(rng.choice([12, 13, 14]) if rng.random() < 0.1 else rng.randrange(6) + 6 * big, b, c)
            b, c = b + db, c + dc
    for _ in range(rng.choice([0, 1, 2, 3])):                          # platform with its weapon
        spot = plot.find(0x1F, 0)
        if spot:
            typ = rng.choice([0x22, 0x23, 0x24, 0x25, 0x26, 0x2D, 0x31, 0x32])
            add(0x1F if typ < 0x26 else 0x20, *spot, finished=True)
            weapons.append([slots.pop(), typ, *spot])
    walls = [r for r in cells if r[1] < 15]
    for r in rng.sample(walls, min(len(walls), rng.choice([0, 1, 3, 5]))):
        weapons.append([slots.pop(), rng.choice([0x2B, 0x2C, 0x2E, 0x2F, 0x30, 0x33]), r[2], r[3]])
    if rng.random() < 0.15:
        weapons.append([slots.pop(), 0x34, 0, 0])
    order = cells[:]
    rng.shuffle(order)
    ruins = []
    for i in rng.sample(range(30), rng.choice([0, 0, 2, 5])):
        typ = rng.choice([0, 1, 7, 12, 0x12, 0x13])
        spot = plot.find(typ, 0)
        if spot:
            ruins.append([i, typ, *spot])
    free = [(b, c) for b in range(32) for c in range(24) if (b, c) not in plot.used]
    reserved = [b * 24 + c for b, c in rng.sample(free, rng.choice([0, 0, 0, 2]))]
    marks = {b * 24 + c: 1 + (typ > 11) for _, typ, b, c, _, _ in walls}
    for b, c in rng.sample(free, min(len(free), rng.choice([0, 0, 4, 12]))):
        marks[b * 24 + c] = rng.choice([1, 1, 2])
    rotation, ox, oz = rng.randrange(4), rng.randrange(-24, 17), rng.randrange(-16, 25)
    if rng.random() < 0.2:
        ox = oz = 0                                                    # here the ruin test can find something
    corners = [rc.centre(ox, oz, rotation, b, c, 0) for b in (0, 32) for c in (0, 24)]
    box = [f(p[k] for p in corners) for k in (0, 1) for f in (min, max)]
    return {"cells": order, "palace": next(i for i, r in enumerate(order) if r[0] == palace), "weapons": weapons,
            "ruins": ruins, "reserved": reserved, "marks": sorted(map(list, marks.items())), "rotation": rotation,
            "origin": [ox, oz], "box": box}


def make_vector(rng, op, castles):
    count = rng.choice([2, 2, 3, 4])
    if op in ("item", "weapon", "research", "repair", "upkeep"):
        count = 2
    p = rng.randrange(count)
    styles = [k for k in range(CASTLES) if op not in ("wall", "repair") or k % 8]
    picks = [rng.choice(styles) for _ in range(count)]
    rare = lambda chance: rng.random() < chance                        # noqa: E731
    mask = lambda n, chance: sum((rng.random() < chance) << i for i in range(n))  # noqa: E731
    inputs, states = [], []
    for q in range(count):
        rich = rng.choice([0, 300, 499, 500, 900, 1500, 2500, 6000, rng.randrange(9000)])
        pots = [rng.choice([rng.randint(-900, 3000), 0]) for _ in range(4)]
        # One pot is the fullest, so that every order of the steps occurs; sometimes there is a tie.
        pots[rng.randrange(4)] = 3000
        inputs.append({
            "level": rng.randint(1, 10), "personality": rng.randrange(3), "researchKind": rng.randrange(4),
            "orderedBuildings": rng.choice([0, 0, 1, 2]), "orderedWeapons": rng.choice([0, 0, 0, 1]),
            "weaponCap": rng.choice([2, 4, 8, 13, 13, 13]), "population": rng.choice([0, 9, 29, 30, 35, 61, 100, 120]),
            "researched": mask(20, rng.choice([0, 0.3, 0.7])), "researching": rng.choice([0, 0, 0, 0x5F]),
            "spells": 0, "spellsRunning": int(rare(0.1)),
            "enemies": rng.choice([0xF, 0xF, 0xF, rng.randrange(16)]),
            "opponent": rng.choice([x for x in range(count) if x != q]),
            "directions": sum(rng.randrange(8) << 4 * i for i in range(4))})
        inputs[-1]["spells"] = rng.choice([0, 1 << rng.randrange(10), mask(10, 0.4), mask(16, 0.4)])
        states.append(dict(zip(("cash", "weapons", "economy", "walls", "research"), [rich] + pots),
                           learnTime=5 if rare(0.05) else 0, spell=0 if rare(0.7) else rng.randint(0x6E, 0x7D),
                           economyStage=rng.choice([0, 0, 0xFF, rng.randint(1, 26)]), taxRate=rng.choice([20, 30, 40]),
                           alarm=rng.choice([0, 0, 0, 0, 1, 2]),
                           charge=rng.choice([0, 49, 50, 60, 100, 255, 255, 255])))
    minutes = rng.choice([1, 3, 10, 20])
    limit = lambda: 0 if rare(0.03) else rng.choice([10, 20, 30, 60, 255])  # noqa: E731
    rules = {"buildings": 0 if rare(0.02) else rng.choice([0x3FFFFFFF, 0x3FFFFFFF, 0x3FFFDFFF, 0x3FFF2FC0, mask(30, 0.7)]),
             "weapons": rng.choice([0xFFFFF, 0xFFFFF, mask(20, 0.7)]),
             "research": rng.choice([0xFFFFF, mask(20, 0.6)]),
             "bigWeapon": rng.randrange(4), "nightWork": int(rare(0.4)), "maxBuildings": rng.choice([10, 40, 60, 200, 200, 200]),
             "maxFarms": rng.choice([2, 5, 8, 20]), "wallMinutes": limit(), "buildMinutes": limit(),
             "repairMinutes": limit(), "spellStart": rng.choice([0, 0, 12, 200]), "spellMinutes": rng.choice([0, 0, 2, 30])}
    known = inputs[p]["spells"]
    # Without a spell left to learn the original would draw random numbers forever.
    rules["spells"] = rng.choice([0xFFFF, mask(16, 0.6), known]) | known & 0xFFF
    fires = []
    for _ in range(rng.choice([0, 0, 1, 6, 20])):
        own = castles[picks[p]]
        if rare(0.6):
            r = rng.choice(own["cells"])
            b, c = r[2], r[3]
        else:
            b, c = rng.randrange(32), rng.randrange(24)
        x, z = rc.centre(*own["origin"], own["rotation"], b, c, 1)
        fires.append([x + rng.randint(-90, 90), z + rng.randint(-90, 90)])
    tick = 5 if rare(0.02) else minutes * 960 + rng.randrange(960)
    night = int(rare(0.12))
    if op != "upkeep" and rare(0.8):                                   # open the gates, so that the choice itself runs
        night, me, state = 0, inputs[p], states[p]
        state["cash"] = max(state["cash"], rng.choice([500, 900, 3000, 8000]))
        me.update(orderedBuildings=0, orderedWeapons=0, weaponCap=20, population=120)
        me["researched"] |= mask(20, 0.6)
        rules.update(maxBuildings=250, wallMinutes=60, buildMinutes=60, repairMinutes=60)
        if rare(0.5):                                                  # few allowed types reach the end of the lists
            rules["weapons"] = mask(20, 0.3)
            rules["buildings"] = mask(30, 0.4)
    if op == "weapon" and rare(0.1):                                   # only the zeppelin is allowed
        rules["weapons"] = 1 << 0x34 - 0x22
        inputs[p]["researched"] |= 1
    if op == "upkeep" and rare(0.5):
        states[p]["cash"] = rng.randrange(600)
    if op == "upkeep":
        tick = rng.randrange(4000)
    chapter = rng.choice([1, 5, 5, 7, 8])
    return {"op": op, "p": p, "castles": picks, "seed": rng.randrange(1 << 32), "tick": tick, "night": night,
            "chapter": chapter, "mission": rng.choice([3, 9]), "freeMode": rng.choice([0, 0, 2]),
            "rules": rules, "fires": fires, "input": inputs, "state": states}


def generate(exe):
    size, full, groups = exe.read(rc.SIZE, 0x36), exe.read(FULL, 0x22), exe.read(GROUPS, 0x22)
    rng, machine = random.Random(SEED), Machine(exe)
    castles = [make_castle(rng, size, full, ("bare", "open", "walled", "walled")[k // 2 % 4 if k % 8 else 0])
               for k in range(CASTLES)]
    vectors = []
    for op, (_, count) in OPS.items():
        for _ in range(count):
            vec = make_vector(rng, op, castles)
            machine.load(vec, castles, size, groups)
            vec["want"] = machine.run(vec)
            vectors.append(vec)
    return {"castles": castles, "vectors": vectors}


def pack(data):
    """The field names of the per-castle records once, then plain rows: a fifth of the size."""
    fields = {"input": list(INPUT), "state": list(STATE), "rules": list(RULES)}
    out = []
    for v in data["vectors"]:
        row = dict(v, rules=[v["rules"][k] for k in fields["rules"]])
        for key in ("input", "state"):                                # the others matter to the spells only
            row[key] = [[r[k] for k in fields[key]] if v["op"] == "plan" or q == v["p"] else None
                        for q, r in enumerate(v[key])]
        out.append(row)
    return {"fields": fields, "castles": data["castles"], "vectors": out}


def summary(vectors):
    """What the vectors exercise; the selfcheck and the notes quote these numbers."""
    s = {}

    def count(key, hit=True):
        s[key] = s.get(key, 0) + bool(hit)

    for v in vectors:
        op, order, state = v["op"], v["want"]["order"], v["want"]["state"]
        if op != "item" and op != "upkeep":
            count("%s: %s" % (op, "order" if order else "no order"))
        if order and order[0] == PLACE:
            typ = order[1]
            kind = ("wall" if typ < 12 else "tower" if typ < 15 else "Statue" if typ == 0x1C else "economy" if typ < 0x22
                    else "zeppelin" if typ == 0x34 else "small weapon" if typ in (0x2B, 0x2C, 0x2E, 0x2F, 0x30, 0x33)
                    else "big weapon")
            count("placed: " + kind)
        if op == "plan":
            count("spell cast", order and order[0] == SPELL)
            count("spell learnt", state.get("learnTime") == 30)
        if op == "upkeep":
            count("alarm %d" % state.get("alarm", v["state"][v["p"]]["alarm"]))
    return s


# ---- tables of the port ----

def ts_numbers(text, name):
    body = re.search(r"export const %s[^=]*= (\[.*?\]);" % name, text, re.S).group(1)
    return json.loads(re.sub(r",\s*\]", "]", re.sub(r"//[^\n]*", "", body)))


def check_tables(exe):
    """Compare every table of cpuPlannerTables.ts with the EXE."""
    with open(TABLES_TS) as f:
        text = f.read()
    i16 = lambda va, n: list(struct.unpack("<%dh" % n, exe.read(va, 2 * n)))  # noqa: E731
    u8 = lambda va, n: list(exe.read(va, n))                                   # noqa: E731

    def string(va, end):
        raw = u8(va, 64)
        return raw[:raw.index(end) + 1]

    want = {"ITEM_COST": i16(0x534F88, 0x36), "RESEARCH_COST": i16(0x534F88 + 2 * 0x5A, 20), "SPELL_COST": i16(0x535064, 16),
            "SPELL_CHARGE": u8(0x53515A + 0x6E, 16), "CELL_TOP": i16(0x534F18, 0x22), "WEAPON_THREAT": u8(0x535232, 20),
            "WEAPON_CLASS": u8(0x535296, 20), "WALL_POPULATION": u8(0x5353D5, 8)}
    for name, values in want.items():
        assert ts_numbers(text, name) == values, name
    assert "SPELL_CHARGE_NONE = %d;" % exe.read(0x53515A, 1)[0] in text
    periods = [u8(0x519292 + 2 * v, 2) for v in range(11)]
    assert ts_numbers(text, "PERIODS") == periods
    lists = ts_numbers(text.replace("RESEARCH_LIST_END]", "110]"), "RESEARCH_LISTS")
    assert lists == [string(exe.u32(0x5354C0 + 4 * k), 0x6E) for k in range(4)]
    flat = text.replace("LIST_END,", "17,").replace("LIST_END]", "17]")
    weapons = json.loads(re.search(r"const WEAPON_LIST[^=]*= (\[.*?\]);", flat, re.S).group(1))
    economy = [json.loads(re.sub(r",\s*\]", "]", m)) for m in re.findall(r"economy: (\[.*?\]),\n  \}", flat, re.S)]
    rows = re.findall(r"repairPercent: (\d+), wallClass: (\d+)", text)
    assert len(economy) == len(rows) == 3
    for k in range(3):
        row = 0x5354D2 + 20 * k
        assert [int(x) for x in rows[k]] == [exe.read(row + 4, 1)[0], exe.read(row + 6, 1)[0]]
        assert economy[k] == string(exe.u32(row + 10), 0x11) and weapons == string(exe.u32(row + 14), 0x11)
    return len(want) + 5


def main(argv):
    paths = [a for a in argv if not a.startswith("--")]
    exe = rc.Exe(paths[0] if paths else os.path.join(HERE, "..", "extracted", "exe", "Ballerburg.exe"))
    print("tables equal the EXE: %d" % check_tables(exe))
    try:
        import unicorn  # noqa: F401
    except ImportError:
        print("emulation NOT run: pip install unicorn")
        return 1
    data = generate(exe)
    s = summary(data["vectors"])
    for key in sorted(s):
        print("  %-24s %d" % (key, s[key]))
    assert all(s.values()), "a case is not covered"
    packed = pack(data)
    if "--write" in argv:
        with open(GOLDEN, "w") as f:
            lines = lambda rows: ",\n".join(json.dumps(r, separators=(",", ":")) for r in rows)  # noqa: E731
            f.write('{"fields":%s,\n"castles":[\n%s\n],\n"vectors":[\n%s\n]}\n'
                    % (json.dumps(packed["fields"]), lines(packed["castles"]), lines(packed["vectors"])))
        print("wrote", os.path.relpath(GOLDEN))
    if "--selfcheck" in argv:
        with open(GOLDEN) as f:
            assert json.load(f) == packed, "tools_src/golden/cpu_planner.json differs from the original code"
        print("selfcheck ok: %d vectors equal the emulated original" % len(data["vectors"]))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
