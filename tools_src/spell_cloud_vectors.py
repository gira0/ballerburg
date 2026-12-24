#!/usr/bin/env python3
"""Golden vectors for the clouds of spells over a whole castle (P8.4fn): the original code, emulated.

Usage: python3 -I tools_src/spell_cloud_vectors.py [--write | --selfcheck | --print] [EXE]   (needs `pip install unicorn`)

Runs these parts of the user's own Ballerburg.exe on made-up castles (no game data):
  0x40aed0            start of a spell: which castle gets which cloud timer (0x2380a14, +2, +4, +6)
  0x41401d..0x41415b  the countdown of the timers, once per tick
  0x465210..0x465842  one particle per tick, castle and running timer
  0x4a9010            one tick of every particle
--write stores the results in tools_src/golden/spell_clouds.json, which port/test/spellClouds.test.ts replays.
--selfcheck runs everything again, compares with that file and checks the numbers of the notes.
"""
import json
import struct
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from shot_effect_vectors import CLOCK, PARTICLE_LIST, RAND, RETURN, ROOT, SEED, STACK, Machine, f  # noqa: E402

GOLDEN = ROOT / "tools_src/golden/spell_clouds.json"
BLOCK, BLOCK_SIZE = 0x237F478, 0x160C            # player blocks as the drawing code addresses them
# Field in the block -> cloud, in the order of drawing.
FIELDS = {"dust": 0x159C, "plague": 0x15A0, "sand": 0x159E, "grey": 0x15A2}
TEAM = 0x15A4
QUEENS, IN_PLAY, VIEWER, STAGE = 0x239988A, 0x239992C, 0x2399881, 0x2378C77
# Storm (0x74) and ice breath (0x7c) read tables that the game fills at run time; their code writes none of the timers.
SPELLS = [s for s in range(0x6E, 0x7E) if s not in (0x74, 0x7C)]
# Start cell and ground of the made-up castles; castle i has facing i.
CASTLES = [(-10, 7, -900), (12, -20, 300), (-3, -4, 0), (25, 30, -2500)]
PER_CLOUD, LATER = 12, 20


class Clouds(Machine):
    def reset(self, seed=SEED):
        self.call(0x4A8C30)
        self.i32(CLOCK, 1000)
        self.i32(RAND, seed)
        for i, (col, row, ground) in enumerate(CASTLES):
            at = BLOCK + BLOCK_SIZE * i
            self.uc.mem_write(at, bytes(BLOCK_SIZE))
            self.uc.mem_write(at, struct.pack("<2bh", col, row, ground))
            self.uc.mem_write(at + 0xE, bytes([i]))

    def timers(self):
        return {name: [self.read("H", BLOCK + BLOCK_SIZE * i + at)[0] for i in range(4)] for name, at in FIELDS.items()}

    def piece(self, start, end, **registers):
        """Runs a part of a function, on a stack with room for its locals."""
        for name, value in {"ESP": STACK + 0x10000, "EBP": STACK + 0x10800, "EBX": 0, **registers}.items():
            self.uc.reg_write(getattr(self.x86, "UC_X86_REG_" + name), value)
        self.uc.emu_start(start, end)

    def draw(self):
        self.piece(0x465210, 0x46583B)

    def count_down(self):
        self.piece(0x41401D, 0x41415B)

    def start(self, spell, teams, queens, caster=0, target=1):
        self.reset()
        self.uc.mem_write(STAGE, b"\0")
        self.uc.mem_write(VIEWER, b"\7")          # nobody: no message and no sound
        self.uc.mem_write(QUEENS, bytes(queens))
        self.uc.mem_write(IN_PLAY, bytes(4))
        for i, team in enumerate(teams):
            self.uc.mem_write(BLOCK + BLOCK_SIZE * i + TEAM, bytes([team]))
        self.uc.mem_write(0x23A4314, bytes(0x40))
        self.uc.mem_write(0x23A4314, struct.pack("<4h", caster, target, spell, 0))
        self.call(0x40AED0, 0)
        return {k: v for k, v in self.timers().items() if any(v)}



def generate(exe):
    m = Clouds(exe)
    out = {"seed": SEED, "castles": CASTLES, "clouds": {}, "starts": []}
    for name, at in FIELDS.items():
        rows = []
        for facing in range(4):
            m.reset()
            m.uc.mem_write(BLOCK + BLOCK_SIZE * facing + at, struct.pack("<H", 1))
            for _ in range(PER_CLOUD):
                m.draw()
            first = m.particles()
            rows.append({"particles": first, "later": m.ticks([30, -50], LATER)})
        out["clouds"][name] = rows
    # Castle 0 casts at castle 1. Castle 3 is on its team; castle 2 serves the desert's queen.
    for teams in ([0, 1, 2, 0], [0, 0, 1, 1]):
        for spell in SPELLS:
            timers = m.start(spell, teams, [1, 0, 1, 0])
            ticks = {k: [0] * 4 for k in timers}
            for _ in range(2000):
                m.count_down()
                now = m.timers()
                for k in timers:
                    ticks[k] = [n + (v > 0) for n, v in zip(ticks[k], now[k])]
            out["starts"].append({"spell": spell, "teams": teams, "timers": timers, "drawn": ticks})
    # All four at once, over all castles: the order of the random numbers.
    m.reset()
    for i in range(4):
        for at in FIELDS.values():
            m.uc.mem_write(BLOCK + BLOCK_SIZE * i + at, struct.pack("<H", 1))
    m.draw()
    out["all"] = m.particles()
    return f(out)


def selfcheck(got):
    assert got == json.loads(GOLDEN.read_text()), "differs from the golden file"
    assert [p["kind"] for p in got["all"]] == [16, 3, 3, 4] * 4
    drawn = {r["spell"]: {k: max(v) for k, v in r["drawn"].items()} for r in got["starts"] if r["teams"][1] == 1}
    assert {s: d for s, d in drawn.items() if d} == {
        0x72: {"grey": 7}, 0x73: {"grey": 7}, 0x76: {"dust": 63}, 0x77: {"plague": 95}, 0x7B: {"sand": 1439}}, drawn
    count = sum(len(r["particles"]) for rows in got["clouds"].values() for r in rows)
    print(f"OK: {count} particles of 4 clouds at 4 facings, {len(got['starts'])} spell starts, "
          "drawn for 7 (grey), 63 (dust), 95 (plague), 1439 (sand) ticks")


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    exe = args[0] if args else ROOT / "extracted/exe/Ballerburg.exe"
    got = json.loads(json.dumps(generate(exe)))
    if "--write" in sys.argv:
        GOLDEN.write_text(json.dumps(got, separators=(",", ":")) + "\n")
    if "--print" in sys.argv:
        for name, rows in got["clouds"].items():
            print(name, *rows[0]["particles"][:3], sep="\n  ")
        for row in got["starts"]:
            if row["timers"]:
                print(hex(row["spell"]), row["teams"], row["timers"], row["drawn"])
    if "--selfcheck" in sys.argv or "--write" in sys.argv:
        selfcheck(got)


if __name__ == "__main__":
    main()
