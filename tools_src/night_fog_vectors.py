#!/usr/bin/env python3
"""Golden vectors for night and fog (P8.3qc): the original code run in an emulator on made-up inputs.

Usage: python3 -I tools_src/night_fog_vectors.py [--write | --selfcheck | --records DIR] [EXE]   (needs `pip install unicorn`)

  start     0x411f20: where the clock of the day (0x2378c58) starts for each setting +0xf5 of the level record
  step      0x40e2d2..0x40e2f4: whether that clock runs, for each setting
  night     0x4079a0: the night byte 0x2378c74 for clocks around dusk and dawn, all settings and both stages
  fire      0x4241f0: whether a loaded and aimed weapon fires by day and by night, with and without the ban +0xf6
  remember  0x4252c0: the wind that a weapon's track keeps when its ball leaves, with and without the fog byte 0x2378c82
  aim       0x422960: power, heading and correction in fog, with wind now and at the last shot, by day and by night
--write stores tools_src/golden/night_fog.json, which port/test/daytime.test.ts replays. --selfcheck compares.
--records DIR reads the user's own level records (`npm run assets`, extracted_out/port/cpr) and prints which playable
levels use the three bytes +0xf5..+0xf7. No game bytes are embedded.
"""
import importlib.util
import json
import os
import random
import re
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))


def tool(name):
    spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, name + ".py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


lg, ca = tool("level_gate_vectors"), tool("cpu_aim_vectors")
iv, mq, rc, bp = lg.iv, lg.mq, lg.rc, lg.bp

GOLDEN = os.path.join(HERE, "golden", "night_fog.json")
SEED, NIGHTS, FIRES, WINDS, AIMS = 8352, 300, 120, 60, 300
RECORD, RECORD_BYTES, STAGE = lg.RECORD, lg.RECORD_BYTES, lg.STAGE
DAY, NIGHT, FOG = 0x2378C58, 0x2378C74, 0x2378C82
SETTINGS = range(6)                                                # 5 is no setting of the game; the code still answers


def setting(m, stage, value):
    m.w(STAGE, [stage])
    m.w(RECORD + stage * RECORD_BYTES + 0xF5, [value])
    m.w(RECORD + (1 - stage) * RECORD_BYTES + 0xF5, [3 if value != 3 else 0])     # the other stage must not count


def start(m, value):
    setting(m, 0, value)
    m.w(RECORD + 0xEE, bytes(4))
    m.u32(DAY, 0x1234)
    m.call(iv.WIND, 0)
    return [value, m.u32r(DAY)]


def step(m, value):
    setting(m, 0, value)
    m.u32(DAY, 100)
    m.uc.emu_start(0x40E2D2, 0x40E2F4)
    return [value, m.u32r(DAY) - 100]


def night(m, rng):
    value, stage = rng.choice(SETTINGS), rng.randint(0, 1)
    clock = 0x2000 * rng.randint(0, 9) + rng.choice([0x1400, 0x1C00, 0, 0x2000, rng.randrange(0x2000)]) + rng.randint(-2, 2)
    clock = max(0, clock)
    m.reset()
    setting(m, stage, value)
    m.u32(DAY, clock)
    m.w(NIGHT, [7])
    m.call(bp.PUMP)
    return [value, stage, clock, m.b(NIGHT)]


def arm(m, clock):
    """A loaded and aimed weapon of a castle that may fire."""
    m.scene(0)
    m.place(lg.WEAPON)
    m.w(STAGE, b"\0")
    m.w(RECORD + 0x100, bytes(5))
    m.w(RECORD + 0xF3, b"\0")                                       # no rain
    m.w(RECORD + 0xF6, b"\0")
    m.w(NIGHT, b"\0")
    m.w(FOG, b"\0")
    m.w(mq.IS_CPU, [0])
    m.u32(lg.GOLD, 100000)
    m.w(0x2380A1D, b"\0")
    m.w(lg.TARGET_WORD, b"\0\0")
    m.w(lg.TARGET_LIFE + 2 * m.b(0x2378C81), b"\1\0")
    m.w(mq.WORD, struct.pack("<H", 0))
    m.w(mq.WANT, bytes(m.uc.mem_read(mq.HEAD, 2)))
    m.u32(bp.CLOCK, clock)


def fire(m, rng):
    cpu, dark, ban = (rng.randint(0, 1) for _ in range(3))
    arm(m, 5000)
    m.w(mq.IS_CPU, [5 * cpu])
    m.w(NIGHT, [dark])
    m.w(RECORD + 0xF6, [ban])
    m.call(lg.FIRE, 0, 0)
    return [cpu, dark, ban, int(m.word(mq.WORD) >> 14 == 3)]


def remember(m, rng):
    fog, clock = rng.randint(0, 1), rng.randrange(1000, 8000)
    table, storm, before = ([rng.randint(-220, 220) for _ in range(2)] for _ in range(3))
    arm(m, clock)
    m.w(0x2384C60, struct.pack("<2i", *table) * 256)
    m.w(0x2399868, struct.pack("<2i", *storm))
    m.w(lg.TARGET_WORD + 10, struct.pack("<2h", *before))           # track words +0x1e and +0x20
    m.w(FOG, [fog])
    m.call(lg.FIRE, 0, 0)
    for now in range(clock + 1, clock + 60):
        m.tick(now)
        if m.word(mq.WORD) >> 14 == 2:                              # the reload starts with the ball
            break
    else:
        raise AssertionError("no ball left")
    return [fog, table, storm, list(struct.unpack("<2h", m.uc.mem_read(lg.TARGET_WORD + 10, 4)))]


def aims(exe, rng):
    m = ca.Machine(exe)
    m.uc.reg_write(m.x86.UC_X86_REG_ESP, ca.STACK + 0x10000)
    m.uc.emu_start(0x411F20, 0x411F72)
    plain, out = m.w, []
    ranges = {g: m.ranges(g) for g in (33, 40)}
    # The aim of cpu_aim_vectors.py clears the fog byte 0x2378c82; here it is set together with the counter.
    m.w = lambda addr, raw: plain(addr, [1] if addr == ca.CALM else raw)
    point = lambda: [rng.randint(-30000, 30000), rng.randint(-9000, 0), rng.randint(-30000, 30000)]
    wind = lambda: [rng.randint(-440, 440), rng.randint(-440, 440)]
    for i in range(AIMS):
        kind, gravity = ("first", "next", "retarget")[i % 3], rng.choice((33, 40))
        v = {"kind": kind, "type": rng.choice([t for t in ca.TYPES if t not in (0x2B, 0x2C)]), "level": rng.randint(1, 10),
             "night": rng.randint(0, 1), "fog": rng.randint(1, 2), "mode": rng.randint(0, 3), "seed": rng.getrandbits(31),
             "from": point(), "target": point(), "ground": [rng.randint(-9000, 0) for _ in range(2)], "wind": wind(),
             "lastWind": wind(), "corr": [rng.randint(-127, 127), rng.randint(-127, 127)], "power": rng.randint(20, 120),
             "step": rng.randint(0, 719)}
        if kind == "retarget":
            v["last"] = [ca.s16(c + rng.randint(-3000, 3000)) for c in v["target"]]
        v["range"] = [part[v["type"] - 0x22] for part in ranges[gravity]]
        v["want"] = m.aim(v, ranges[gravity])
        out.append(v)
    return out


def generate(path):
    rng, m = random.Random(SEED), iv.Machine(rc.Exe(path))
    m.terrain(1)
    m.w(0x483320, b"\xc3")                                          # no message on the screen
    m.u32r = lambda addr: struct.unpack("<I", m.uc.mem_read(addr, 4))[0]
    return {"start": [start(m, v) for v in SETTINGS], "step": [step(m, v) for v in SETTINGS],
            "night": [night(m, rng) for _ in range(NIGHTS)], "fire": [fire(m, rng) for _ in range(FIRES)],
            "remember": [remember(m, rng) for _ in range(WINDS)], "aim": aims(path, rng)}


def dump(data):
    line = lambda x: json.dumps(x, separators=(",", ":"))
    return "{" + ",\n".join('"%s":[\n%s\n]' % (k, ",\n".join(map(line, v))) for k, v in data.items()) + "}\n"


def records(folder):
    with open(os.path.join(folder, "manifest.json")) as f:
        entries = re.findall(r'"name": "([^"]*Lv(\d+)_(\d+)_(\d)\.odn)"[^}]*?"file": "([^"]+)"', f.read())
    found = {}
    for _, chapter, level, stage, path in entries:
        key = int(chapter), int(level)
        if key not in lg.MISSIONS + lg.FREE:
            continue
        with open(os.path.join(folder, path), "rb") as f:
            raw = f.read()
        if len(raw) == RECORD_BYTES:
            found[(*key, int(stage))] = raw
    rows = sorted(found.items())
    assert {k[:2] for k in found} == set(lg.MISSIONS + lg.FREE), "a level is missing"
    return {"records": len(rows), "setting +0xf5": {s: sum(r[0xF5] == s for _, r in rows) for s in range(5)},
            "always noon": [k for k, r in rows if r[0xF5] == 2], "always night": [k for k, r in rows if r[0xF5] == 3],
            "no shots at night": [k for k, r in rows if r[0xF6] == 1],
            "no building at night, though there is one": [k for k, r in rows if r[0xF7] == 0 and r[0xF5] in (0, 3, 4)]}


def main(argv):
    if "--records" in argv:
        for name, value in records(argv[argv.index("--records") + 1]).items():
            print(name + ":", value)
        return 0
    try:
        import unicorn  # noqa: F401
    except ImportError:
        print("emulation NOT run: pip install unicorn")
        return 1
    paths = [a for a in argv if not a.startswith("--")]
    data = generate(paths[0] if paths else os.path.join(HERE, "..", "extracted", "exe", "Ballerburg.exe"))
    counts = {k: len(v) for k, v in data.items()}
    assert counts == {"start": 6, "step": 6, "night": NIGHTS, "fire": FIRES, "remember": WINDS, "aim": AIMS}
    assert {v[3] for v in data["night"]} == {0, 1} and {v[3] for v in data["fire"]} == {0, 1}
    if "--write" in argv:
        with open(GOLDEN, "w") as f:
            f.write(dump(data))
        print("wrote", os.path.relpath(GOLDEN))
    if "--selfcheck" in argv:
        with open(GOLDEN) as f:
            assert f.read() == dump(data), "golden file differs"
    print("ok:", counts, "start", data["start"], "step", data["step"])
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
