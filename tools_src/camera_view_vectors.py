#!/usr/bin/env python3
"""Golden vectors for the camera of the battle screens (P8.4i): the original camera code runs on made-up castles.

Usage: python3 -I tools_src/camera_view_vectors.py [--write | --selfcheck] [EXE]      (needs `pip install unicorn`)

Runs these parts of the user's own Ballerburg.exe in an emulator, on inputs from a fixed seed (no game data):
  0x439e90..0x43b79f  where the camera belongs on each screen
  0x4390c0, 0x4392f0, 0x4395a0  the target of the camera, the start of a glide and one step of it
  0x45e4e0, 0x45e7e0  right drag in the castle view and in the weapon view
  0x40f542..0x40f8dd  camera keys
  0x43638f..0x43647c, 0x498dd6..0x498ead  the first look at the own castle, and that of ghost mode
--write stores inputs and results in tools_src/golden/camera_views.json, which port/test/gameCamera.test.ts replays.
--selfcheck runs everything again and compares with that file, and checks the constants that the notes give.
"""
import json
import math
import random
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools_src"))
from camera_shake_vectors import CAMERA, MAP, RETURN, SCREEN, Machine, f32  # noqa: E402

GOLDEN = ROOT / "tools_src/golden/camera_views.json"
SEED = 0x841
STRIDE, SLOT = 0x160C, 0x24
PLAYER, WEAPON, BUILDING, WATCHED, LEVEL = 0x2378C6C, 0x23A3838, 0x23A3836, 0x2191EE0, 0x2378C77
COL, ROW, GROUND, BOX, TURN = 0x237F478, 0x237F479, 0x237F47A, 0x237F47C, 0x237F486
CELLS, GRID = 0x237F4EE, 0x2380104
TILE, AIM, WANT, HIT, FAR, HEADING = 0x237FF02, 0x237FF0E, 0x237FF12, 0x237FF18, 0x237FF1E, 0x237FF20
RIVALS, RIVAL = 0x2380A1E, 0x2380A21
PITCH, YAW, DISTANCE, PITCH_OLD, YAW_OLD, DISTANCE_OLD = 0x52BBBC, 0x221970C, 0x52BBC0, 0x52BBC4, 0x2219710, 0x52BBC8
TARGET, TARGET_TURN, SHOWN, SHOWN_TURN = 0x218FE20, 0x218FE14, 0x218FE08, 0x218FDFC
GLIDE, GLIDE_TIME, FRAME, TICK = 0x2191E68, 0x2191E6C, 0x53BE6C, 0x2378C54
IMPACT_VIEW, IMPACT_TIME, HELD = 0x2378CAA, 0x51A9BC, 0x561480
MODELS, MODEL = 0x221FD40, 0x3200800
DRAG_X, DRAG_Y, BUTTONS = 0x2219B18, 0x2219B1C, 0x2219B0C
KEYS, KEY_CODES = 0x53C408, (0x21E7242, 0x21E7243, 0x21E7244, 0x21E7245, 0x21E7247, 0x21E7246)
SPARE_CODES = tuple(k + 0x15 for k in KEY_CODES)
GROUND_AT, QUEUE = 0x401540, 0x407900
FARTHEST, TANGENTS = 0x536410, 0x239AD40
WEAPONS = [*range(0x22, 0x27), *range(0x2B, 0x34)]


class Camera(Machine):
    def __init__(self, exe):
        import unicorn
        super().__init__(exe)
        self.ground = lambda x, z: 30000

        def ground(uc, addr, size, _):
            esp = uc.reg_read(self.x86.UC_X86_REG_ESP)
            back, x, z = struct.unpack("<I2i", uc.mem_read(esp, 12))
            uc.reg_write(self.x86.UC_X86_REG_EAX, self.ground(x, z) & 0xFFFFFFFF)
            uc.reg_write(self.x86.UC_X86_REG_ESP, esp + 4)
            uc.reg_write(self.x86.UC_X86_REG_EIP, back)

        def skip(uc, addr, size, _):
            esp = uc.reg_read(self.x86.UC_X86_REG_ESP)
            uc.reg_write(self.x86.UC_X86_REG_EIP, struct.unpack("<I", uc.mem_read(esp, 4))[0])
            uc.reg_write(self.x86.UC_X86_REG_ESP, esp + 4)
        self.uc.hook_add(unicorn.UC_HOOK_CODE, ground, begin=GROUND_AT, end=GROUND_AT)
        self.uc.hook_add(unicorn.UC_HOOK_CODE, skip, begin=QUEUE, end=QUEUE)
        self.span(0x431B34, 0x431CD8)      # the places of the camera at each weapon
        self.w(TICK, struct.pack("<I", 100))
        # The game fills its table of tangents at the start.
        sine = [round(4096 * math.sin(i * math.pi / 2048)) for i in range(1536)]
        self.w(TANGENTS, struct.pack("<512h", *(min(32767, sine[i] * 4096 // sine[i + 1024]) for i in range(512))))

    def floats(self, addr, *values):
        self.w(addr, struct.pack("<%df" % len(values), *values))

    def read(self, addr, count):
        return list(struct.unpack("<%df" % count, self.uc.mem_read(addr, 4 * count)))

    def span(self, start, end):
        self.reg("ESP", 0x3010000)
        self.uc.emu_start(start, end)

    def orbit(self, pitch, yaw, distance):
        self.floats(PITCH, pitch)
        self.floats(YAW, yaw)
        self.floats(DISTANCE, distance)
        self.floats(PITCH_OLD, 9.0)

    def castle(self, side, col, row, ground, turn):
        at = side * STRIDE
        self.w(COL + at, struct.pack("<bbh", col, row, ground))
        self.w(TURN + at, [turn])

    def view(self, screen):
        """Position x, y, z and the angles pitch, yaw and roll that the screen asks for."""
        self.w(SCREEN, [screen])
        self.floats(TARGET, *[math.nan] * 3)
        self.span(0x439E90, 0x43B79F)
        out = self.read(TARGET, 3) + self.read(TARGET_TURN, 3)
        return None if math.isnan(out[0]) else out


def generate(exe):
    m, rng = Camera(exe), random.Random(SEED)
    out = {k: [] for k in ("castle", "placing", "weapon", "impact", "zeppelin", "tower", "glide", "drag", "aimDrag", "keys", "first")}

    def castle(side=0, turn=None):
        c = [rng.randint(-23, 23), rng.randint(-23, 23), rng.randint(-6000, 2000), rng.randrange(4) if turn is None else turn]
        m.castle(side, *c)
        return c

    angle = lambda: f32(rng.uniform(0, 2 * math.pi))
    for i in range(48):
        side, turn = rng.randrange(4), i % 4
        orbit = [f32(rng.uniform(0.2, 1.57)), angle(), f32(rng.uniform(60, 220))]
        c = castle(side, turn)
        m.orbit(*orbit)
        ghost = i % 3 == 0
        m.i32(PLAYER, side ^ 1 if ghost else side)
        m.i32(WATCHED, side if ghost else side ^ 1)
        out["castle"].append([c, orbit, m.view(16 if ghost else 2)])
        if i < 8:
            m.i32(PLAYER, side)
            out["placing"].append([c, m.view(3)])

    m.i32(PLAYER, 0)
    m.i32(HELD, 0)
    m.w(BUILDING, [0xFF])
    for i in range(len(WEAPONS) * 12):
        # A castle has 14 slots: record 14 would lie on the grid at 0x2380104.
        kind, slot = WEAPONS[i % len(WEAPONS)], rng.randrange(14)
        c = castle(0, i // len(WEAPONS) % 4)
        b, k = rng.randrange(28), rng.randrange(20)
        below = rng.choice((None, *range(15))) if m.r8(0x536480 + kind) == 1 else None
        heading, elevation, now = rng.randrange(720), rng.randrange(12), rng.randrange(12)
        m.w(WEAPON, [slot])
        m.w(GRID + b * 24 + k, [0xFF if below is None else 7])
        if below is not None:
            m.w(CELLS + 7 * 12, struct.pack("<H", below << 10))
        at = slot * SLOT
        m.w(TILE + at, struct.pack("<H", b | k << 5 | kind << 10))
        m.w(AIM + at, struct.pack("<H", rng.randrange(720) | now << 10))
        m.w(WANT + at, struct.pack("<H", heading | elevation << 10))
        m.w(IMPACT_VIEW, [0])
        out["weapon"].append([c, [kind, b, k, -1 if below is None else below], [heading, elevation, now], m.view(4)])
        if i % 3 == 0:
            hit = [rng.randint(-30000, 30000), rng.randint(-30000, 30000)]
            height = rng.randint(-6000, 2000)
            m.ground = lambda x, z, h=height: h
            m.w(HIT + at, struct.pack("<2h", *hit))
            m.w(IMPACT_VIEW, [1])
            m.floats(IMPACT_TIME, 5.0)
            out["impact"].append([c, [kind, b, k], [hit[0], height, hit[1]], m.view(4)])
            m.w(IMPACT_VIEW, [0])

    m.i32(MODELS + 4 * 3, MODEL)
    m.w(WEAPON, [3])
    for i in range(16):
        pos = [f32(rng.uniform(-600, 600)) for _ in range(3)]
        heading, far = rng.randrange(4096), i % 2
        m.floats(MODEL + 0xC0, *pos)
        m.w(HEADING + 3 * SLOT, struct.pack("<H", heading))
        m.w(FAR + 3 * SLOT, struct.pack("<H", 0x1000 * far))
        out["zeppelin"].append([pos, heading, far, m.view(6)])

    for i in range(16):
        c = castle(0, i % 4)
        b, k = rng.randrange(28), rng.randrange(20)
        box = [rng.randint(-30000, 30000) for _ in range(4)]
        m.w(BUILDING, [5])
        m.w(CELLS + 5 * 12, struct.pack("<H", b | k << 5 | 0x1B << 10))
        m.w(RIVALS, [1, 2, 3])
        m.w(RIVAL, [1])
        m.w(BOX + 2 * STRIDE, struct.pack("<4h", *box))
        out["tower"].append([c, [b, k], box, m.view(10)])

    # Glides: the target changes on the way, and the ground lifts the camera.
    m.w(MAP, bytes(0x2000))
    for i in range(6):
        run = {"ground": rng.randint(-3000, 0), "steps": []}
        m.ground = lambda x, z, h=run["ground"]: h
        m.w(SCREEN, [2])
        m.i32(GLIDE, 0)
        m.floats(IMPACT_TIME, -1.0)
        for step in range(40):
            start = step in (3, 21) or (i % 2 == 1 and step == 9)
            if step == 0 or start or (step in (12, 30)):
                target = [f32(rng.uniform(-900, 900)), f32(rng.uniform(-90, 5)), f32(rng.uniform(-900, 900)), f32(rng.uniform(0, 1.57)), angle()]
            seconds = f32(rng.choice((0.016, 0.033, 0.05, 0.1)))
            if start:
                m.call(0x4392F0)
            m.floats(FRAME, seconds)
            m.call(0x4390C0, *struct.unpack("<7I", struct.pack("<7f", *target, 0, 0)))
            m.call(0x4395A0)
            run["steps"].append([start, target, seconds, m.read(CAMERA + 0xC0, 3) + m.read(CAMERA + 0x20, 1) + m.read(CAMERA + 0x30, 1)])
        out["glide"].append(run)

    farthest = 180
    m.w(LEVEL, [0])
    m.w(0x2399880, [2])
    m.w(FARTHEST + 2 * 4, [farthest])
    orbit = [0.5, 1.0, 150.0]
    for i in range(80):
        m.orbit(*orbit)
        dx, dy, zoom = rng.randint(-150, 150), rng.randint(-120, 120), i % 4 == 3
        m.i32(DRAG_X, dx)
        m.i32(DRAG_Y, dy)
        m.i32(BUTTONS, 3 if zoom else 2)
        m.call(0x45E4E0)
        orbit = m.read(PITCH, 1) + m.read(YAW, 1) + m.read(DISTANCE, 1)
        out["drag"].append([dx, dy, int(zoom), orbit])

    turn = [0.0, 1.0]
    for i in range(80):
        kind = rng.choice((0x22, 0x32, 0x2B, 0x33))
        dx, dy = rng.randint(-150, 150), rng.randint(-90, 90)
        m.w(TILE, struct.pack("<H", kind << 10))
        m.w(WEAPON, [0])
        m.floats(CAMERA + 0x20, turn[0])
        m.floats(CAMERA + 0x30, turn[1])
        m.i32(DRAG_X, dx)
        m.i32(DRAG_Y, dy)
        m.call(0x45E7E0)
        turn = m.read(CAMERA + 0x20, 1) + m.read(CAMERA + 0x30, 1)
        out["aimDrag"].append([kind, dx, dy, turn])

    orbit = [0.5, 1.0, 150.0]
    for i, (key, spare) in enumerate(zip(KEY_CODES, SPARE_CODES)):
        m.w(key, [0x10 + i])
        m.w(spare, [0x20 + i])
    for i in range(120):
        down = [int(rng.random() < 0.3 or i // 20 == k) for k in range(6)]
        for k, held in enumerate(down):
            m.w(KEYS + 0x10 + k, [0x81 * held])
            m.w(KEYS + 0x20 + k, [0])
        seconds = f32(rng.choice((0.016, 0.05, 0.1)))
        m.floats(FRAME, seconds)
        m.orbit(*orbit)
        m.reg("ECX", 0)
        m.span(0x40F542, 0x40F8DD)
        orbit = m.read(PITCH, 1) + m.read(YAW, 1) + m.read(DISTANCE, 1)
        out["keys"].append([down, seconds, orbit])

    for i in range(24):
        box = [rng.randint(-30000, 30000) for _ in range(4)]
        m.w(BOX, struct.pack("<4h", *box))
        m.i32(PLAYER, 0)
        ghost = i % 2
        if ghost:
            m.reg("EBP", 0x3018000)
            m.span(0x498DD6, 0x498EAD)
        else:
            m.reg("EAX", 0)
            m.reg("ESI", 0)
            m.span(0x43638F, 0x43647C + 6)
        out["first"].append([box, ghost, m.read(PITCH, 1) + m.read(YAW, 1) + m.read(DISTANCE, 1)])
    return out


def dump(data):
    line = lambda x: json.dumps(x, separators=(",", ":"))
    return "{\n" + ",\n".join(f'"{k}":[\n' + ",\n".join(map(line, v)) + "\n]" for k, v in data.items()) + "\n}\n"


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    exe = args[0] if args else ROOT / "extracted/exe/Ballerburg.exe"
    data = generate(exe)
    print(", ".join(f"{len(v)} {k}" for k, v in data.items()))
    if "--write" in sys.argv:
        GOLDEN.write_text(dump(data))
        print("wrote", GOLDEN.relative_to(ROOT))
    if "--selfcheck" in sys.argv:
        assert GOLDEN.read_text() == dump(data), "golden file differs"
        assert all(v[-1] is not None for k, rows in data.items() if k != "glide" for v in rows), "a view without a camera"
        fresh = Machine(exe)
        far = list(fresh.uc.mem_read(FARTHEST, 28 * 4))
        assert {v: far.count(v) for v in sorted(set(far))} == {125: 3, 155: 3, 160: 1, 180: 1, 220: 104}, far
        assert struct.unpack("<3f", fresh.uc.mem_read(PITCH, 4) + fresh.uc.mem_read(DISTANCE, 4) + fresh.uc.mem_read(0x51A824, 4)) == (0.5, 150, 640)
        print("selfcheck ok: the golden file matches, and the distances and the zoom factor are those in the notes")


if __name__ == "__main__":
    main()
