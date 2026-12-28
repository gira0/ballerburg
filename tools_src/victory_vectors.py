#!/usr/bin/env python3
"""Golden vectors for the win and loss test of a level (P8.3sc): the original's 0x4163f0 against the port's `judge`.

Usage: python3 -I tools_src/victory_vectors.py [--write | --selfcheck] [EXE]      (needs `pip install unicorn`)

Runs the check of a single computer's match (0x2378c7c = 0, not Action) in an emulator on made-up level records and
match states, and notes what it writes for the person: 1 won, 255 lost, 0 open. 0x4210e0 (a building stands) is
answered from the made-up castles and 0x4174b0 is not run. Nothing from the game is embedded.

--write stores tools_src/golden/victory.json, which port/test/victory.test.ts replays.
--selfcheck runs the EXE again and compares it with the committed file.
"""
import base64
import json
import os
import random
import struct
import sys
import zlib

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import removal_callees as rc  # noqa: E402

GOLDEN = os.path.join(HERE, "golden", "victory.json")
CASES, SIZE, RECORD = 2500, 0x144, 0x2399880
PLAYER, STRIDE = 0x237F420, 0x160C
PALACE = 0x1D


def made_up(r):
    """A record with only the fields the check reads, and the state of the match."""
    rec = bytearray(SIZE)
    human = r.randrange(4)
    rec[0x01] = human
    teams = r.choice([[0, 1, 2, 3], [0, 0, 1, 1], [r.randrange(4) for _ in range(4)]])
    rec[0xC7] = sum(t << (2 * i) for i, t in enumerate(teams))
    easy = r.random() < 0.5   # half of the records ask little, so that wins and open matches come up too
    for q in range(4):
        rec[0xAC + q] = 0xFF if q != human and r.random() < 0.2 else q
        for j in range(4):
            struct.pack_into("<h", rec, 0x24 + 8 * q + 2 * j, r.choice([0] * 12 + [5, -1]))
        for off in (0x112, 0x11A):
            few = [0, 0, 1, 0x800]
            struct.pack_into("<H", rec, off + 2 * q, r.choice(few if easy else few + [3, r.getrandbits(3), r.getrandbits(12)]))
    rec[0xFF] = 240 if easy else r.choice([1, 20, 100, 240])
    rec[0x109] = 0 if easy else r.choice([0, 0, 0, 1 << human, r.randrange(16)])
    struct.pack_into("<i", rec, 0x10C, r.choice([0, 500, -5]))
    rec[0x110], rec[0x111] = r.choice([0, 10, 200]), r.choice([0, 10, 240])
    often = r.choice([0.1, 0.5, 0.9, 1.0])
    sides = []
    for q in range(4):
        there = rec[0xAC + q] != 0xFF
        sides.append([t for t in range(0x12, 0x1E) if there and r.random() < often])
    state = {"chapter": r.choice([1, 1, 2, 3, 4, 5, 5, 8]), "level": r.choice([1, 2, 2, 8, 9]),
             "units": r.choice([0, 100, 600, 3000, 20000]), "sides": sides, "gold": r.choice([0, 400, 600, 9000]),
             "people": r.choice([0, 5, 50, 300]), "research": r.choice([0, 0x400, 0xFFFFFFFF])}
    return bytes(rec), state


class Check:
    def __init__(self, path):
        exe = rc.Exe(path)
        self.m = rc.Machine(exe)
        self.m.MOST = 10**8
        import unicorn
        from unicorn import x86_const as x
        self.x, self.sides = x, []
        for address in (0x4210E0, 0x4174B0):
            self.m.uc.hook_add(unicorn.UC_HOOK_CODE, self.hook, begin=address, end=address)

    def hook(self, uc, address, _size, _data):
        esp = uc.reg_read(self.x.UC_X86_REG_ESP)
        back, side, type_ = struct.unpack("<3I", uc.mem_read(esp, 12))
        if address == 0x4210E0:
            uc.reg_write(self.x.UC_X86_REG_EAX, int((type_ & 0xFF) in self.sides[side & 0xFF]))
        uc.reg_write(self.x.UC_X86_REG_EIP, back)
        uc.reg_write(self.x.UC_X86_REG_ESP, esp + 4)

    def run(self, rec, state):
        m, uc = self.m, self.m.uc
        m.reset()
        for low, size in ((0x2378000, 0x1000), (0x237F000, 0x6000), (0x2399000, 0x3000)):
            uc.mem_write(low, bytes(size))
        uc.mem_write(0x534E84, b"\0")
        uc.mem_write(RECORD, rec)
        self.sides = state["sides"]
        human = rec[1]
        uc.mem_write(0x2378C75, bytes([state["chapter"], state["level"], 0]))
        uc.mem_write(0x2378CA2, b"\2")
        uc.mem_write(0x2378C54, struct.pack("<I", state["units"] << 4))
        for q in range(4):
            at = q * STRIDE
            uc.mem_write(0x2380A1C + at, bytes([rec[0xC7] >> (2 * q) & 3]))
        at = human * STRIDE
        uc.mem_write(PLAYER + at, struct.pack("<i", state["gold"]))
        uc.mem_write(0x237F4A8 + at, struct.pack("<h", state["people"]))
        uc.mem_write(0x237F42C + at, struct.pack("<I", state["research"]))
        m.call(0x4163F0)
        return uc.mem_read(0x2380A1D + at, 1)[0]


def collect(path):
    check, records, cases = Check(path), bytearray(), []
    for n in range(CASES):
        rec, state = made_up(random.Random(n))
        records += rec
        cases.append(dict(state, want=check.run(rec, state)))
    return {"records": base64.b64encode(zlib.compress(bytes(records), 9)).decode(), "cases": cases}


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    data = collect(args[0] if args else os.path.join(HERE, "..", "extracted", "exe", "Ballerburg.exe"))
    n = {w: sum(c["want"] == w for c in data["cases"]) for w in (0, 1, 255)}
    if "--write" in sys.argv:
        with open(GOLDEN, "w") as f:
            json.dump(data, f, separators=(",", ":"))
            f.write("\n")
    elif "--selfcheck" in sys.argv:
        with open(GOLDEN) as f:
            assert data == json.load(f), "the EXE gives other values than %s" % GOLDEN
        assert sum(n.values()) == CASES and min(n.values()) > 50, n
        print("selfcheck ok: %d cases, %s" % (CASES, n))
        return
    print(n)


if __name__ == "__main__":
    main()
