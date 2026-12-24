#!/usr/bin/env python3
"""Golden vectors for what a level record decides during a match (P8.3pi, P8.5fg): the original code run in an emulator.

Usage: python3 -I tools_src/level_gate_vectors.py [--write | --selfcheck | --records DIR] [EXE]   (needs `pip install unicorn`)

  fire     0x4241f0 for a loaded and aimed weapon of a person or a computer castle: does it fire, and what is left of the
           minutes byte +0x104, for random record bytes +0x100 and +0x104, both stages and clocks around the two limits
  wind     0x411f20 with a start angle (+0xee) other than 0
--write stores tools_src/golden/level_gates.json, which port/test/truce.test.ts replays. --selfcheck compares.
--records DIR reads the user's own level records (`npm run assets`, extracted_out/port/cpr) and prints which playable
levels have wind, a peace or side delays. No game bytes are embedded; the record bytes of the vectors are made up.
"""
import importlib.util
import json
import os
import random
import re
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location("impact_vectors", os.path.join(HERE, "impact_vectors.py"))
iv = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(iv)
mq, rc, bp = iv.mq, iv.rc, iv.bp

GOLDEN = os.path.join(HERE, "golden", "level_gates.json")
SEED, CASES, ANGLES = 8351, 400, 24
RECORD, RECORD_BYTES, STAGE = 0x2399880, 0x144, 0x2378C77
FIRE, WEAPON = 0x4241F0, 0x2F
GOLD, TARGET_WORD, TARGET_LIFE = 0x237F420, 0x237FF14, 0x23807C2
MISSIONS = [(c, n) for c in range(1, 5) for n in range(1, 9)]
FREE = [(8, n) for n in range(1, 5)]


def fire(m, rng):
    stage, cpu = rng.randint(0, 1), rng.randint(0, 1)
    delays = [rng.choice([0, 0, 1, 2, 24, 48, 255]) for _ in range(4)]
    minutes = rng.choice([0, 0, 1, 2, 3])
    limit = rng.choice([delays[0] * 10, minutes * 60]) * 16
    clock = max(0, limit + rng.choice([-17, -16, -1, 0, 1, 15, 16, 400]))
    m.scene(0)
    m.place(WEAPON)
    m.w(STAGE, [stage])
    for s in (0, 1):                                                # the other stage has other bytes, which must not count
        here = s == stage
        m.w(RECORD + s * RECORD_BYTES + 0x100, bytes([*(delays if here else [255 - d for d in delays]), minutes if here else 9]))
    m.w(0x2399976 + stage * RECORD_BYTES, b"\0")                    # shooting at night is allowed
    m.w(0x2399973 + stage * RECORD_BYTES, b"\0")                    # no rain
    m.w(mq.IS_CPU, [5 * cpu])
    m.u32(GOLD, 100000)
    m.w(0x2380A1D, b"\0")
    m.w(TARGET_WORD, b"\0\0")
    m.w(TARGET_LIFE + 2 * m.b(0x2378C81), b"\1\0")
    m.w(mq.WORD, struct.pack("<H", 0))
    m.w(mq.WANT, bytes(m.uc.mem_read(mq.HEAD, 2)))
    m.u32(bp.CLOCK, clock)
    m.call(FIRE, 0, 0)
    fired = m.word(mq.WORD) >> 14 == 3
    assert fired == any(r[0xC] == 10 for _, r in m.records())
    return [stage, cpu, delays, minutes, clock, int(fired), m.b(RECORD + stage * RECORD_BYTES + 0x104)]


def wind(m, rng):
    seed, angle, strength, change = rng.randrange(1 << 31), rng.randrange(1, 4096), rng.randint(1, 8), rng.randint(0, 5)
    m.w(STAGE, b"\0")
    m.w(RECORD + 0xEE, struct.pack("<hBB", angle, strength, change))
    m.w(RECORD + 0xF5, b"\0")
    m.u32(0x53C3B8, seed)
    m.call(iv.WIND, 0)
    table = list(struct.unpack("<512i", m.uc.mem_read(iv.WIND_TABLE, 0x800)))
    return [seed, angle, strength, change, *table[:2], *table[-2:], iv.digest(table)]


def generate(exe):
    rng = random.Random(SEED)
    guns, air = mq.Machine(exe), iv.Machine(exe)
    return {"fire": [fire(guns, rng) for _ in range(CASES)], "wind": [wind(air, rng) for _ in range(ANGLES)]}


def records(folder):
    with open(os.path.join(folder, "manifest.json")) as f:
        entries = re.findall(r'"name": "([^"]*Lv(\d+)_(\d+)_(\d)\.odn)"[^}]*?"file": "([^"]+)"', f.read())
    found = {}
    for _, chapter, level, stage, path in entries:
        with open(os.path.join(folder, path), "rb") as f:
            raw = f.read()
        if len(raw) == RECORD_BYTES:
            found[int(chapter), int(level), int(stage)] = raw
    playable = {k: r for k, r in sorted(found.items()) if k[:2] in MISSIONS or k[:2] in FREE}
    sides = lambda r: [i for i in range(4) if r[0xAC + i] != 0xFF]
    out = {
        "records": len(playable), "levels": len({k[:2] for k in playable}),
        "windy": [[*k, r[0xF0], r[0xF1]] for k, r in playable.items() if r[0xF0]],
        "delayed": sum(any(r[0x100 + i] for i in sides(r)) for r in playable.values()),
        "longest delay": max(10 * r[0x100 + i] for r in playable.values() for i in sides(r)),
        "peace": sum(r[0x104] > 0 for r in playable.values()),
        "without Regen": sum(any(not r[0xDC + 4 * i] & 4 for i in sides(r)) for r in playable.values()),
    }
    assert all(k[:2] in {q[:2] for q in playable} for k in MISSIONS + FREE), "a level is missing"
    return out


def main(argv):
    if "--records" in argv:
        print(json.dumps(records(argv[argv.index("--records") + 1]), indent=1))
        return 0
    paths = [a for a in argv if not a.startswith("--")]
    try:
        import unicorn  # noqa: F401
    except ImportError:
        print("emulation NOT run: pip install unicorn")
        return 1
    exe = rc.Exe(paths[0] if paths else os.path.join(HERE, "..", "extracted", "exe", "Ballerburg.exe"))
    data = generate(exe)
    shots = data["fire"]
    print(f"{len(shots)} calls of the fire function: {sum(c[5] for c in shots)} shots; {len(data['wind'])} wind tables")
    if "--write" in argv:
        with open(GOLDEN, "w") as f:
            f.write(mq.dump(data))
    if "--selfcheck" in argv:
        with open(GOLDEN) as f:
            assert f.read() == mq.dump(data), "tools_src/golden/level_gates.json differs from the original code"
        assert (len(shots), len(data["wind"])) == (CASES, ANGLES)
        for _, cpu, delays, minutes, clock, fired, left in shots:
            late = clock >> 4 >= delays[0] * 10 and (not cpu or clock >> 4 >= minutes * 60)
            assert (fired, left) == ((1, 0) if late else (0, minutes))
        print("selfcheck ok: the golden file equals the emulated original")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
