#!/usr/bin/env python3
"""Golden vectors for cancelling a research (P8.3rg, P8.3qg): the original functions run in an emulator.

Usage: python3 -I tools_src/cancel_research_vectors.py [--write | --selfcheck] [EXE]      (needs `pip install unicorn`)

Universalgenie: orders a research with 0x4072d0, runs the queue pump 0x4079a0 once per tick, and gives the menu's cancel order
0x407390(player, 1) on a chosen tick, for every research id, for a person and a computer castle.
Magician: random scripts of casting, learning and cancelling. Casting and learning write the fields that the game writes;
the cancel is the menu's own code 0x481ed4..0x481f07, and 0x4182f0 runs once per second.
--write stores the result in tools_src/golden/cancel_research.json, which port/test/cancel.test.ts replays.
--selfcheck runs everything again and compares. Speech and menu calls are stubbed. No game bytes are embedded.
"""
import importlib.util
import json
import os
import random
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location("build_progress_vectors", os.path.join(HERE, "build_progress_vectors.py"))
bp = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(bp)
rc = bp.rc

GOLDEN = os.path.join(HERE, "golden", "cancel_research.json")
SEED, START, GOLD, OWNER = 0x83, 1000, 10000, 1
IDS = [i for i in range(0x5A, 0x6E) if i != 0x61]                    # 0x61 is in no menu
TIME, GROUP = 0x535090, 0x536520
CASH, UNASSIGNED, ACCOUNT, POT = 0x237F420, 0x237F424, 0x237F428, 0x237F4E4
IS_CPU, RUNNING, LEFT, DONE = 0x237F498, 0x237F4B1, 0x237F49E, 0x237F42C
COUNTERS, ORDER_RESEARCH, ORDER_CANCEL = 0x237F4B6, 0x4072D0, 0x407390
MAGE_LEFT, MAGE_REST, MAGE_SPELL, KNOWN = 0x237F4A0, 0x237F4A2, 0x237F4B2, 0x237F430
MENU_CANCEL, MENU_CANCEL_END, SECOND = 0x481ED4, 0x481F02, 0x4182F0
SPELLS = [0x6E, 0x6F, 0x70, 0x71, 0x72, 0x73, 0x74, 0x76, 0x77, 0x7A]


class Machine(bp.Machine):
    # On top of the inherited stubs: the upgrade order that follows a finished research.
    STUBS = {**bp.Machine.STUBS, 0x4074B0: 5}

    def field(self, va):
        return va + OWNER * rc.STRIDE

    def dword(self, va):
        return struct.unpack("<i", self.uc.mem_read(self.field(va), 4))[0]

    def tower(self, exe, typ):
        self.w(self.field(COUNTERS) + 2 * exe.read(GROUP + typ, 1)[0], b"\1")


def research(m, exe, ident, cpu, at):
    """Gold of the castle, running id and finished bits after a cancel order `at` ticks after the research order."""
    m.reset()
    m.tower(exe, 0x1A)
    m.u32(m.field(CASH), GOLD)
    m.u32(m.field(POT), GOLD)
    m.w(m.field(IS_CPU), [cpu])
    ticks = struct.unpack("<h", exe.read(TIME + 2 * ident, 2))[0] << 4
    m.u32(bp.CLOCK, START)
    m.call(ORDER_RESEARCH, OWNER, ident)
    gone = None
    for n in range(at + 3):
        m.u32(bp.CLOCK, START + n)
        m.call(bp.PUMP)
        if n == at:
            m.call(ORDER_CANCEL, OWNER, 1)
        if gone is None and n > 0 and m.b(m.field(RUNNING)) == 0:
            gone = n
    assert m.queue_empty() or gone is None
    return {"id": ident, "cpu": cpu, "at": at, "ticks": ticks, "stopped": gone,
            "spent": GOLD - m.dword(CASH) - m.dword(ACCOUNT) - m.dword(UNASSIGNED), "done": m.dword(DONE) & 0xFFFFFFFF}


def magician(m, exe, rng):
    """[action, spell] before each second and [spell, rest, seconds left, known] after it."""
    m.reset()
    m.tower(exe, 0x1B)
    m.w(m.field(MAGE_REST), struct.pack("<h", 0xFF))
    m.u32(m.field(KNOWN), 4)
    steps = []
    for _ in range(400):
        action, spell = "", 0
        left, rest = m.word(m.field(MAGE_LEFT)), m.word(m.field(MAGE_REST))
        roll = rng.random()
        if left == 0 and rest == 0xFF and roll < 0.3:
            action, spell = "cast", rng.choice(SPELLS)
            m.w(m.field(MAGE_SPELL), [spell])
            m.w(m.field(MAGE_REST), b"\0\0")
        elif left == 0 and roll < 0.1:
            action, spell = "learn", rng.choice(SPELLS)
            m.w(m.field(MAGE_SPELL), [spell])
            m.w(m.field(MAGE_LEFT), struct.pack("<h", 30))
        elif left > 0 and roll < 0.03:
            action = "cancel"
            m.u32(rc.LOCAL, OWNER)
            m.uc.reg_write(m.x86.UC_X86_REG_ESI, 0x0E)                # the row's item code
            m.uc.reg_write(m.x86.UC_X86_REG_EDI, 0)
            m.uc.emu_start(MENU_CANCEL, MENU_CANCEL_END)
            m.u32(rc.LOCAL, 0)
        m.call(SECOND, OWNER)
        steps.append([action, spell, m.b(m.field(MAGE_SPELL)), m.word(m.field(MAGE_REST)), m.word(m.field(MAGE_LEFT)), m.dword(KNOWN)])
    return steps


def generate(exe):
    m, rng, runs = Machine(exe), random.Random(SEED), []
    for ident in IDS:
        ticks = struct.unpack("<h", exe.read(TIME + 2 * ident, 2))[0] << 4
        for cpu in (0, 1):
            # with the order, on the next tick, somewhere, and around the end
            for at in (0, 1, rng.randint(2, ticks - 1), ticks - 1, ticks):
                runs.append(research(m, exe, ident, cpu, at))
    return {"research": runs, "magician": [magician(m, exe, rng) for _ in range(12)]}


def dump(data):
    rows = lambda key: ",\n".join(json.dumps(x, separators=(",", ":")) for x in data[key])
    return "{" + ",\n".join('"%s":[\n%s\n]' % (key, rows(key)) for key in data) + "}\n"


def main(argv):
    paths = [a for a in argv if not a.startswith("--")]
    exe = rc.Exe(paths[0] if paths else os.path.join(HERE, "..", "extracted", "exe", "Ballerburg.exe"))
    try:
        import unicorn  # noqa: F401
    except ImportError:
        print("emulation NOT run: pip install unicorn")
        return 1
    data = generate(exe)
    runs = data["research"]
    late = [r for r in runs if r["done"]]
    cancels = sum(step[0] == "cancel" for steps in data["magician"] for step in steps)
    for r in runs:
        price = struct.unpack("<h", exe.read(0x534F88 + 2 * r["id"], 2))[0]
        assert r["spent"] == (price if r["done"] else price - price // 2), r
        assert (r["done"] != 0) == (r["at"] == r["ticks"]), r
    print("%d research runs, %d of them cancelled too late; %d magician seconds with %d cancels" % (
        len(runs), len(late), sum(map(len, data["magician"])), cancels))
    assert (len(runs), len(late)) == (190, 38) and cancels > 20
    if "--write" in argv:
        with open(GOLDEN, "w") as f:
            f.write(dump(data))
        print("wrote", os.path.relpath(GOLDEN))
    if "--selfcheck" in argv:
        with open(GOLDEN) as f:
            assert f.read() == dump(data), "tools_src/golden/cancel_research.json differs from the original code"
        print("selfcheck ok: the golden file equals the emulated original")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
