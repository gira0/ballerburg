#!/usr/bin/env python3
"""Golden vectors for the CPU's aim routine (P8.3md): the original functions run on made-up shots.

Usage: python3 -I tools_src/cpu_aim_vectors.py [--write | --selfcheck] [EXE]      (needs `pip install unicorn`)

Runs these functions of the user's own Ballerburg.exe in an emulator, on inputs from a fixed seed (no game data):
  0x412230  range tables per weapon type, for every match gravity 33..40
  0x4a02d0  direction of a vector
  0x422960  the CPU's aim routine (first shot, next shot on the same target, new target in the same castle)
  0x4256b0  the correction after an impact (its flight prediction 0x406e60 is replaced by a made-up impact)
--write stores inputs and results in tools_src/golden/cpu_aim.json, which port/test/cpuAim.test.ts replays.
--selfcheck runs everything again and compares with that file.
"""
import json
import math
import random
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GOLDEN = ROOT / "tools_src/golden/cpu_aim.json"
SEED = 0x83D
BASE, IMAGE_END, STACK, RETURN = 0x400000, 0x23D0000, 0x3000000, 0x3100000
SINE_PTR, SINE = 0x2385498, 0x2188AF0
CASTLE, CASTLE_STRIDE, TRACK_STRIDE = 0x237F420, 0x160C, 0x24
TRACK, TERRAIN, FLAGS_PTR = 0x237FF00, 0x2500000, 0x2399870
RAND, TICK, NIGHT, CALM, SLOT = 0x53C3B8, 0x2378C54, 0x2378C74, 0x2378C82, 0x2378C77
FOG, LEVELS, GRAVITY = 0x2399974, 0x2399882, 0x239996C
RANGE_POWER, WIND_DRIFT, WIND = 0x2399CFE, 0x238541C, 0x2384C60
PREDICTED, QUEUE = 0x23B4334, 0x23A4300
AXES = {0x4FE288: 0, 0x4FE284: 1, 0x4FE280: 2}
TYPES = range(0x22, 0x34)
PER_KIND = 150


def s16(v):
    return ((v + 0x8000) & 0xFFFF) - 0x8000


class Machine:
    def __init__(self, exe):
        import unicorn
        from unicorn import x86_const
        self.x86, data = x86_const, Path(exe).read_bytes()
        self.uc = uc = unicorn.Uc(unicorn.UC_ARCH_X86, unicorn.UC_MODE_32)
        for start, size in ((BASE, IMAGE_END - BASE), (TERRAIN, 0x20000), (STACK, 0x20000), (RETURN, 0x1000)):
            uc.mem_map(start, size)
        pe = struct.unpack_from("<I", data, 0x3C)[0]
        count, opt = struct.unpack_from("<H", data, pe + 6)[0], struct.unpack_from("<H", data, pe + 20)[0]
        for i in range(count):
            _, va, size, raw = struct.unpack_from("<4I", data, pe + 24 + opt + 40 * i + 8)
            uc.mem_write(BASE + va, data[raw:raw + size])
        # The game loads this table from a file; the formula is the one verified in notes/P7.2-shot-physics.md.
        self.w(SINE, struct.pack("<4096h", *(round(4096 * math.sin(2 * math.pi * i / 4096)) for i in range(4096))))
        self.i32(SINE_PTR, SINE)
        self.i32(FLAGS_PTR, TERRAIN + 0x10000)          # all zero, as at level load
        self.points, self.impact = {}, None
        for addr, hook in ((0x41EFB0, self._point), (0x406E60, self._predict)):
            uc.hook_add(unicorn.UC_HOOK_CODE, hook, begin=addr, end=addr)

    def w(self, addr, raw):
        self.uc.mem_write(addr, bytes(raw))

    def i32(self, addr, v):
        self.w(addr, struct.pack("<i", v))

    def i16(self, addr, v):
        self.w(addr, struct.pack("<h", s16(v)))

    def r16(self, addr):
        return struct.unpack("<h", self.uc.mem_read(addr, 2))[0]

    def r8(self, addr):
        return self.uc.mem_read(addr, 1)[0]

    def _return(self, uc, value):
        esp = uc.reg_read(self.x86.UC_X86_REG_ESP)
        uc.reg_write(self.x86.UC_X86_REG_EAX, value & 0xFFFFFFFF)
        uc.reg_write(self.x86.UC_X86_REG_EIP, struct.unpack("<I", uc.mem_read(esp, 4))[0])
        uc.reg_write(self.x86.UC_X86_REG_ESP, esp + 4)

    def _point(self, uc, addr, size, _):
        """0x41efb0(castle, weapon, axis letter): position of a weapon, taken from the vector."""
        castle, weapon, axis = struct.unpack("<3I", uc.mem_read(uc.reg_read(self.x86.UC_X86_REG_ESP) + 4, 12))
        self._return(uc, self.points[castle, weapon & 0xFF][AXES[axis]])

    def _predict(self, uc, addr, size, _):
        if self.impact is None:         # the range tables fly for real
            return
        prev, hit, flag = self.impact
        self.w(PREDICTED + 0x18, struct.pack("<6hI", *prev, *hit, flag))
        self._return(uc, 0)

    def call(self, addr, *args):
        esp = STACK + 0x10000
        self.w(esp, struct.pack("<%dI" % (len(args) + 1), RETURN, *(a & 0xFFFFFFFF for a in args)))
        self.uc.reg_write(self.x86.UC_X86_REG_ESP, esp)
        self.uc.emu_start(addr, RETURN)
        return self.uc.reg_read(self.x86.UC_X86_REG_EAX)

    def ranges(self, gravity):
        self.impact = None
        self.i16(GRAVITY, gravity)
        self.call(0x412230, TERRAIN)
        return [[self.r8(RANGE_POWER + t) for t in TYPES], [self.r16(WIND_DRIFT + 2 * t) for t in TYPES]]

    def scene(self, v):
        """Castle 0 owns weapon 0. Targets are cells 1 (now) and 2 (before) of castle 1."""
        self.points = {(0, 0): v["from"], (1, 1): v["target"], (1, 2): v.get("last", v["target"])}
        for castle, y in enumerate(v["ground"]):
            self.i16(CASTLE + 0x5A + castle * CASTLE_STRIDE, y)
        self.w(CASTLE + 0x66, [v["mode"]])

    def aim(self, v, tables):
        self.scene(v)
        self.i32(RAND, v["seed"])
        self.w(SLOT, [0])
        self.w(CASTLE + 0x78, [v["level"]])
        self.w(NIGHT, [v["night"]])
        self.w(FOG, [v["fog"]])
        self.w(CALM, [0])
        self.i32(TICK, 0)
        self.w(WIND, struct.pack("<2i", *v["wind"]))
        self.w(RANGE_POWER + v["type"], [tables[0][v["type"] - 0x22]])
        self.i16(WIND_DRIFT + 2 * v["type"], tables[1][v["type"] - 0x22])
        same = 1 << 14 | (1 if v["kind"] == "next" else 2)
        self.w(TRACK, bytes(TRACK_STRIDE))
        self.i16(TRACK + 2, v["type"] << 10)
        self.w(TRACK + 6, [v["corr"][1] & 0xFF, v["corr"][0] & 0xFF])
        self.w(TRACK + 0xD, [v["power"]])
        self.i16(TRACK + 0x10, v["step"])
        self.i16(TRACK + 0x14, 1 << 14 | 1)
        self.i16(TRACK + 0x16, 0xFF if v["kind"] == "first" else same)
        self.w(TRACK + 0x18, struct.pack("<2h", v["target"][0], v["target"][2]))
        self.w(TRACK + 0x1E, struct.pack("<2h", *v["lastWind"]))
        self.call(0x422960, 0, 0)
        word = self.r16(TRACK + 6) & 0xFFFF
        return [self.r8(TRACK + 0xC), self.r16(TRACK + 0x12) & 0x3FF, s16(word) >> 8, (word & 0xFF ^ 0x80) - 0x80]

    def correct(self, v):
        self.scene(v)
        self.w(SLOT, [0])
        self.w(LEVELS, [1])
        self.w(QUEUE + 0xE, [0, 0])
        self.i16(TRACK + 2, 0x24 << 10)
        self.i16(TRACK + 6, 0)
        self.i16(TRACK + 0x14, 1 << 14 | 1)
        self.w(TRACK + 0x18, struct.pack("<2h", v["target"][0], v["target"][2]))
        self.impact = v["prev"], v["hit"], 0x40000000 if v["left"] else 0x10000000
        self.call(0x4256B0, 0)
        word = self.r16(TRACK + 6) & 0xFFFF
        return [s16(word) >> 8, (word & 0xFF ^ 0x80) - 0x80]


def generate(exe):
    m, rng = Machine(exe), random.Random(SEED)
    # Tangent table: the first loop of 0x411f20, up to its exit at 0x411f72.
    m.uc.reg_write(m.x86.UC_X86_REG_ESP, STACK + 0x10000)
    m.uc.emu_start(0x411F20, 0x411F72)
    ranges = {str(g): m.ranges(g) for g in range(33, 41)}
    out = {"types": list(TYPES), "ranges": ranges, "direction": [], "aim": [], "correction": []}
    for i in range(400):
        span = rng.choice((2, 40, 300))
        dx, dz = (rng.randint(-span, span) for _ in range(2))
        out["direction"].append([dx, dz, m.call(0x4A02D0, dx, dz)])

    def point():
        return [rng.randint(-30000, 30000), rng.randint(-9000, 0), rng.randint(-30000, 30000)]

    for i in range(3 * PER_KIND):
        kind = ("first", "next", "retarget")[i % 3]
        calm = i % 2 == 0
        wind = lambda: [0, 0] if calm else [rng.randint(-220, 220), rng.randint(-220, 220)]
        v = {"kind": kind, "type": rng.choice([t for t in TYPES if t not in (0x2B, 0x2C)]), "gravity": rng.randint(33, 40),
             "level": rng.randint(1, 10), "night": rng.randint(0, 1), "fog": rng.randint(0, 2), "mode": rng.randint(0, 3),
             "seed": rng.getrandbits(31), "from": point(), "target": point(),
             "ground": [rng.randint(-9000, 0) for _ in range(2)], "wind": wind(), "lastWind": wind(),
             "corr": [rng.randint(-127, 127), rng.randint(-127, 127)], "power": rng.randint(20, 120),
             "step": rng.randint(0, 719)}
        if kind == "retarget":
            v["last"] = [s16(c + rng.randint(-3000, 3000)) for c in v["target"]]
        v["want"] = m.aim(v, ranges[str(v["gravity"])])
        out["aim"].append(v)
    for i in range(2 * PER_KIND):
        spread = rng.choice((600, 6000, 20000))
        v = {"from": point(), "target": point(), "ground": [0, rng.randint(-9000, 0)], "mode": 0, "left": i % 2}
        v["hit"] = [max(-32000, min(32000, c + rng.randint(-spread, spread))) for c in v["target"]]
        v["prev"] = [max(-32000, min(32000, c + rng.randint(-900, 900))) for c in v["hit"]]
        v["want"] = m.correct(v)
        out["correction"].append(v)
    return out


def dump(data):
    line = lambda x: json.dumps(x, separators=(",", ":"))
    parts = ['"types":' + line(data["types"]), '"ranges":' + line(data["ranges"])]
    parts += ['"%s":[\n%s\n]' % (k, ",\n".join(map(line, data[k]))) for k in ("direction", "aim", "correction")]
    return "{" + ",\n".join(parts) + "}\n"


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    data = generate(args[0] if args else ROOT / "extracted/exe/Ballerburg.exe")
    if "--write" in sys.argv:
        GOLDEN.write_text(dump(data))
        print("wrote", GOLDEN.relative_to(ROOT))
        return
    print("power for 40960 units, types %#x..%#x, by gravity:" % (TYPES[0], TYPES[-1]))
    for g, (power, _) in data["ranges"].items():
        print(g, power)
    if "--selfcheck" in sys.argv:
        assert GOLDEN.read_text() == dump(data), "golden file differs"
        assert [len(data[k]) for k in ("ranges", "direction", "aim", "correction")] == [8, 400, 450, 300]
        print("selfcheck ok: 8 range tables, 400 directions, 450 aims, 300 corrections match the golden file")


if __name__ == "__main__":
    main()
