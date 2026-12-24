#!/usr/bin/env python3
"""Golden vectors for shots, impacts and particles in the 3D view (P8.4fg, P8.4fl): the original functions, emulated.

Usage: python3 -I tools_src/shot_effect_vectors.py [--write | --selfcheck | --print] [EXE]   (needs `pip install unicorn`)

Runs these functions of the user's own Ballerburg.exe on made-up inputs (no game data):
  0x43f790  what an impact shows: recorded effects (list 0x22229ac) and flash models (list 0x22229a4)
  0x43f220  the particles that a flying ball leaves behind each tick
  0x4a9010  one tick of every particle
  0x4491d0  the twenty flames of a new fire
The calls into the renderer are answered with made-up objects. --write stores inputs and results in
tools_src/golden/shot_effects.json, which port/test/shotEffects.test.ts replays. --selfcheck runs everything again,
compares with that file and checks the counts of the notes. --print shows the impact table.
"""
import json
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GOLDEN = ROOT / "tools_src/golden/shot_effects.json"
BASE, IMAGE_END, STACK, RETURN, OBJECTS = 0x400000, 0x23D0000, 0x3000000, 0x3100000, 0x3200000
CLOCK, RAND, STAGE_LEVEL = 0x2378C54, 0x53C3B8, 0x2399880
RECORD, RECORD_SIZE = 0x23A4308, 0x40
EFFECT_LIST, EFFECTS, EFFECT_SIZE, EFFECT_TABLE = 0x22229AC, 0x2228FF0, 0x2C, 0x222B254
MODEL_LIST, MODELS, MODEL_SIZE, MODEL_TABLE = 0x22229A4, 0x22277E0, 0x58, 0x218EFE0
PARTICLE_LIST, FIRE_LIST, PARTICLE_OBJECT, FIRE_OBJECT = 0x2378A74, 0x2378A7C, 0x2378A6C, 0x2378A70
SHOT_SLOTS, SHOT_STRIDE = 0x561308, 12
CREATE, ATTACH = 0x4A1D80, 0x4A1C10
GROUND_HEIGHT = 0x401540
WIND = 0x2384C60
EFFECT_COUNT = 11
TYPES = range(25)
# name: (hit flag, level). Levels 21 to 26 are the volcano's, where liquids are lava.
CASES = {"ground": (0x10000000, 0), "castle": (0x20100000, 0), "liquid": (0x80000000, 0), "lava": (0x80000000, 21)}
AT = (1000, -2000, 3000)
SEED = 77


class Machine:
    def __init__(self, exe):
        import unicorn
        from unicorn import x86_const
        self.x86, data = x86_const, Path(exe).read_bytes()
        self.uc = uc = unicorn.Uc(unicorn.UC_ARCH_X86, unicorn.UC_MODE_32)
        for start, size in ((BASE, IMAGE_END - BASE), (STACK, 0x20000), (RETURN, 0x1000), (OBJECTS, 0x100000)):
            uc.mem_map(start, size)
        pe = struct.unpack_from("<I", data, 0x3C)[0]
        count, opt = struct.unpack_from("<H", data, pe + 6)[0], struct.unpack_from("<H", data, pe + 20)[0]
        for i in range(count):
            _, _, va, size, raw = struct.unpack_from("<8s4I", data, pe + 24 + opt + 40 * i)
            uc.mem_write(BASE + va, data[raw:raw + size])
        uc.reg_write(x86_const.UC_X86_REG_FPCW, 0x27F)      # the MSVC runtime's precision, 53 bits
        self.objects, self.origin = 0, {}
        uc.hook_add(unicorn.UC_HOOK_CODE, self.create, begin=CREATE, end=CREATE)
        uc.hook_add(unicorn.UC_HOOK_CODE, lambda *_: self.leave(0), begin=ATTACH, end=ATTACH)
        self.i32(EFFECT_TABLE, 0)
        for i in range(9):
            self.i32(MODEL_TABLE + 4 * i, i)
        for pointer in (PARTICLE_OBJECT, FIRE_OBJECT):
            self.i32(pointer, self.new_object(None))
        self.call(0x49F870)
        self.call(0x4A8C30)

    def new_object(self, origin):
        self.objects += 1
        at = OBJECTS + 0x200 * (self.objects % 0x700)
        self.uc.mem_write(at, bytes(0x200))
        self.origin[at] = origin
        return at

    def create(self, *_):
        self.leave(self.new_object(self.u32(self.uc.reg_read(self.x86.UC_X86_REG_ESP) + 4)))

    def leave(self, value):
        esp = self.uc.reg_read(self.x86.UC_X86_REG_ESP)
        self.uc.reg_write(self.x86.UC_X86_REG_EAX, value)
        self.uc.reg_write(self.x86.UC_X86_REG_ESP, esp + 4)
        self.uc.reg_write(self.x86.UC_X86_REG_EIP, self.u32(esp))

    def u32(self, at):
        return struct.unpack("<I", self.uc.mem_read(at, 4))[0]

    def read(self, fmt, at):
        return struct.unpack("<" + fmt, self.uc.mem_read(at, struct.calcsize("<" + fmt)))

    def i32(self, at, v):
        self.uc.mem_write(at, struct.pack("<I", v & 0xFFFFFFFF))

    def call(self, addr, *args):
        esp = STACK + 0x10000
        self.uc.mem_write(esp, struct.pack("<%dI" % (len(args) + 1), RETURN, *(a & 0xFFFFFFFF for a in args)))
        self.uc.reg_write(self.x86.UC_X86_REG_ESP, esp)
        self.uc.emu_start(addr, RETURN)

    # ---- what the functions leave behind ----

    def effects(self):
        """Recorded effects: number of the effect, first texture, size, colour, turn; oldest first. Empties the list."""
        out, i = [], self.u32(EFFECT_LIST)
        while i != 0xFFFFFFFF:
            at = EFFECTS + EFFECT_SIZE * i
            _, older, start, table, kind, x, y, z, size, turn = self.read("4I i 5f", at)
            r, g, b = self.uc.mem_read(at + 0x28, 3)
            assert start == self.u32(CLOCK) and (x, y, z) == tuple(v / 51.2 for v in AT), (x, y, z)
            out.append({"effect": table // 8 + 1, "kind": kind, "size": size, "colour": [r, g, b], "turn": turn})
            i = older
        self.call(0x49F870)
        return out[::-1]

    def models(self):
        """Flash models: model, ticks, size and its growth, opacity and its change. Read before effects()."""
        out, i = [], self.u32(MODEL_LIST)
        while i != 0xFFFFFFFF:
            at = MODELS + MODEL_SIZE * i
            _, older, _, ticks, obj, *sizes = self.read("5I6f", at)
            opacity, change, flags = self.read("2iI", at + 0x2C)
            assert len(set(sizes[::2])) == 1 and len(set(sizes[1::2])) == 1
            out.append({"model": self.origin[obj], "ticks": ticks, "size": sizes[0], "growth": round(sizes[1], 6),
                        "opacity": opacity, "fade": change, "flags": flags & 3})
            i = older
        return out[::-1]

    def particles(self, head=PARTICLE_LIST):
        """Position, half sizes, colour r g b a, texture, ticks left, speed, growth, change of the colour, drift; oldest first."""
        out, at = [], self.u32(head)
        while at:
            x, y, z, w, h = self.read("5f", at + 8)
            b, g, r, a = self.uc.mem_read(at + 0x1C, 4)
            kind, end = self.u32(at + 0x20), self.u32(at + 0x48)
            db, dg, dr, da = self.read("4b", at + 0x6C)
            out.append({"at": [x, y, z], "half": [w, h], "colour": [r, g, b, a], "kind": kind,
                        "left": end - self.u32(CLOCK), "speed": list(self.read("3f", at + 0x4C)),
                        "push": list(self.read("3f", at + 0x58)), "grow": list(self.read("2f", at + 0x64)),
                        "fade": [dr, dg, db, da], "drift": self.u32(at + 0x78)})
            at = self.u32(at + 4)
        return out[::-1]

    # ---- runs ----

    def impact(self, kind, flag, level):
        self.i32(CLOCK, 1000)
        self.i32(RAND, SEED)
        self.uc.mem_write(STAGE_LEVEL, bytes([level]))
        self.uc.mem_write(RECORD + 0xC, struct.pack("<hhI3h", kind, 0, flag, *AT))
        self.call(0x43F790, 0)
        models = self.models()
        return {"effects": self.effects(), "models": models}

    def trail(self, kind):
        self.call(0x4A8C30)
        self.i32(CLOCK, 1000)
        self.i32(RAND, SEED)
        self.uc.mem_write(SHOT_SLOTS, bytes(4))
        before, now, speed = (-200, -3000, 900), (312, -3200, 1412), (512, -200, 512)
        self.uc.mem_write(RECORD + 0xC, struct.pack("<h", kind) + bytes(4) + struct.pack("<3h3h", *now, *speed))
        self.uc.mem_write(RECORD + 0x24, struct.pack("<3h", *before))
        self.uc.mem_write(RECORD + 0x34, b"\0")
        self.call(0x43F220, 0)
        return {"before": before, "now": now, "particles": self.particles()}

    def ticks(self, wind, count):
        """Moves the particles that are there, with a steady wind."""
        for i in range(256):
            self.uc.mem_write(WIND + 8 * i, struct.pack("<2i", *wind))
        for _ in range(count):
            self.i32(CLOCK, self.u32(CLOCK) + 1)
            self.call(0x4A9010)
        return self.particles()

    def fire(self, kind):
        self.call(0x4A8C30)
        self.i32(CLOCK, 1000)
        self.i32(RAND, SEED)
        import unicorn
        hook = self.uc.hook_add(unicorn.UC_HOOK_CODE, lambda *_: self.leave(-512 & 0xFFFFFFFF), begin=GROUND_HEIGHT, end=GROUND_HEIGHT)
        self.call(0x4491D0, 700, -900, kind)
        self.uc.hook_del(hook)
        return self.particles(FIRE_LIST)


def f(value):
    """Floats as short as they are exact in 32 bits."""
    if isinstance(value, float):
        for digits in range(1, 10):
            short = float(f"%.{digits}g" % value)
            if struct.pack("<f", short) == struct.pack("<f", value):
                return short
        return value
    if isinstance(value, dict):
        return {k: f(v) for k, v in value.items()}
    return [f(v) for v in value] if isinstance(value, (list, tuple)) else value


def generate(exe):
    m = Machine(exe)
    impacts = {}
    for name, (flag, level) in CASES.items():
        impacts[name] = [m.impact(kind, flag, level) for kind in TYPES]
        for row in impacts[name]:
            for effect in row["effects"]:
                del effect["turn"]          # random
    trails = []
    for kind in TYPES:
        run = m.trail(kind)
        run["wind"] = [30, -50]
        run["after3"] = m.ticks(run["wind"], 3)
        run["after12"] = m.ticks(run["wind"], 9)
        trails.append(run)
    drift = []
    for flag in (0, 1, 2):
        m.trail(0)
        at = m.u32(PARTICLE_LIST)
        m.i32(at + 0x78, flag)
        drift.append({"flag": flag, "wind": [30, -50], "before": m.particles()[-1], "after": m.ticks([30, -50], 5)[-1]})
    return f({"seed": SEED, "impacts": impacts, "trails": trails, "drift": drift, "fires": [m.fire(0), m.fire(1)]})


def selfcheck(got):
    assert got == json.loads(GOLDEN.read_text()), "differs from the golden file"
    effects = [e for rows in got["impacts"].values() for row in rows for e in row["effects"]]
    assert all(1 <= e["effect"] <= EFFECT_COUNT for e in effects)
    models = [x for rows in got["impacts"].values() for row in rows for x in row["models"]]
    counts = {name: sum(bool(row["effects"]) for row in rows) for name, rows in got["impacts"].items()}
    assert [len(x) for x in got["fires"]] == [20, 20]
    print(f"OK: {len(effects)} recorded effects ({', '.join(f'{k} {n} types' for k, n in counts.items())}), {len(models)} flash models, "
          f"{sum(len(t['particles']) for t in got['trails'])} trail particles of {len(got['trails'])} types, 40 flames")


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    exe = args[0] if args else ROOT / "extracted/exe/Ballerburg.exe"
    got = json.loads(json.dumps(generate(exe)))
    if "--write" in sys.argv:
        GOLDEN.write_text(json.dumps(got, separators=(",", ":")) + "\n")
    if "--print" in sys.argv:
        for name, rows in got["impacts"].items():
            for kind, row in enumerate(rows):
                if row["effects"] or row["models"]:
                    print(name, hex(kind), [(e["effect"], e["kind"], e["size"], *e["colour"]) for e in row["effects"]], row["models"])
    if "--selfcheck" in sys.argv or "--write" in sys.argv:
        selfcheck(got)


if __name__ == "__main__":
    main()
