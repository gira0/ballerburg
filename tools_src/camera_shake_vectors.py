#!/usr/bin/env python3
"""Golden vectors for the camera shake (P8.4e): the original functions run on made-up shocks.

Usage: python3 -I tools_src/camera_shake_vectors.py [--write | --selfcheck] [EXE]      (needs `pip install unicorn`)

Runs these functions of the user's own Ballerburg.exe in an emulator, on inputs from a fixed seed (no game data):
  0x439350  adds a shock to the shake map
  0x439400  one tick of the map
  0x4393d0  clears the map
  0x4395a0  camera update, up to 0x439906 (after the shake, before the floor test)
--write stores inputs and results in tools_src/golden/camera_shake.json, which port/test/cameraShake.test.ts replays.
--selfcheck runs everything again and compares with that file. It also runs the code around the calls of 0x439350 and
checks the strengths and positions that the game passes.
"""
import json
import random
import struct
import sys
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GOLDEN = ROOT / "tools_src/golden/camera_shake.json"
SEED = 0x84E
BASE, IMAGE_END, STACK, RETURN = 0x400000, 0x23D0000, 0x3000000, 0x3100000
MAP, INDEX = 0x218FE50, 0x2191E58
CAMERA, CAMERA_PTR, CAMERA_WANT, CAMERA_GLIDE = 0x3200000, 0x2191FF8, 0x218FE20, 0x2191E68
SCREEN, RAND = 0x239B377, 0x53C3B8
RECORD, CASTLE, CASTLE_STRIDE = 0x23A4314, 0x237F47C, 0x160C
FLIGHT_DIVISOR, IMPACT = 0x535210, 0x535290
SHOT_TYPES = range(0x14)
ADD = 0x439350
CALLS = {0x405EE7, 0x405FB6, 0x40A4E2, 0x40ABEF, 0x40BFAE, 0x40C3AD, 0x4A436C}


class Machine:
    def __init__(self, exe):
        import unicorn
        from unicorn import x86_const
        self.x86, self.data = x86_const, Path(exe).read_bytes()
        self.uc = uc = unicorn.Uc(unicorn.UC_ARCH_X86, unicorn.UC_MODE_32)
        for start, size in ((BASE, IMAGE_END - BASE), (STACK, 0x20000), (RETURN, 0x1000), (CAMERA, 0x1000)):
            uc.mem_map(start, size)
        pe = struct.unpack_from("<I", self.data, 0x3C)[0]
        count, opt = struct.unpack_from("<H", self.data, pe + 6)[0], struct.unpack_from("<H", self.data, pe + 20)[0]
        for i in range(count):
            name, _, va, size, raw = struct.unpack_from("<8s4I", self.data, pe + 24 + opt + 40 * i)
            uc.mem_write(BASE + va, self.data[raw:raw + size])
            if name.startswith(b".text"):
                self.text = va, self.data[raw:raw + size]
        uc.reg_write(x86_const.UC_X86_REG_FPCW, 0x27F)      # the MSVC runtime's precision, 53 bits
        self.i32(CAMERA_PTR, CAMERA)

    def w(self, addr, raw):
        self.uc.mem_write(addr, bytes(raw))

    def i32(self, addr, v):
        self.w(addr, struct.pack("<I", v & 0xFFFFFFFF))

    def r8(self, addr):
        return self.uc.mem_read(addr, 1)[0]

    def reg(self, name, value):
        self.uc.reg_write(getattr(self.x86, "UC_X86_REG_" + name), value)

    def call(self, addr, *args, until=RETURN):
        esp = STACK + 0x10000
        self.w(esp, struct.pack("<%dI" % (len(args) + 1), RETURN, *(a & 0xFFFFFFFF for a in args)))
        self.reg("ESP", esp)
        self.uc.emu_start(addr, until)

    def digest(self):
        """[CRC-32 of the readable buffer followed by the other one, highest readable cell]."""
        both, index = self.uc.mem_read(MAP, 0x2000), self.r8(INDEX)
        now = bytes(both[index::2])
        return [zlib.crc32(now + bytes(both[1 - index::2])), max(now)]

    def overflows(self):
        """Columns of three cells whose sum does not fit in a byte."""
        now = self.uc.mem_read(MAP, 0x2000)[self.r8(INDEX)::2]
        return sum(now[(i - 64) % 4096] + now[i] + now[(i + 64) % 4096] > 255 for i in range(4096))

    def camera(self, at, screen, seed):
        self.w(CAMERA_WANT, struct.pack("<3f", *at))
        self.i32(CAMERA_GLIDE, 0)
        self.w(SCREEN, [screen])
        self.i32(RAND, seed)
        self.call(0x4395A0, until=0x439906)
        after = struct.unpack("<I", self.uc.mem_read(RAND, 4))[0]
        return [*struct.unpack("<3f", self.uc.mem_read(CAMERA + 0xC0, 12)), after]

    def shocks(self, start, end, **regs):
        """Runs start..end and returns the arguments of every call of 0x439350 on the way."""
        import unicorn
        seen = []

        def hook(uc, addr, size, _):
            esp = uc.reg_read(self.x86.UC_X86_REG_ESP)
            back, x, z, strength = struct.unpack("<I3i", uc.mem_read(esp, 16))
            seen.append(((x + 0x8000 & 0xFFFF) - 0x8000, (z + 0x8000 & 0xFFFF) - 0x8000, strength & 0xFF))
            uc.reg_write(self.x86.UC_X86_REG_ESP, esp + 4)
            uc.reg_write(self.x86.UC_X86_REG_EIP, back)
        handle = self.uc.hook_add(unicorn.UC_HOOK_CODE, hook, begin=ADD, end=ADD)
        self.reg("ESP", STACK + 0x10000)
        for name, value in regs.items():
            self.reg(name, value)
        self.uc.emu_start(start, end)
        self.uc.hook_del(handle)
        return seen


def f32(v):
    return struct.unpack("<f", struct.pack("<f", v))[0]


def generate(exe):
    m, rng = Machine(exe), random.Random(SEED)
    anywhere = lambda: rng.randint(-32768, 32767)
    corner = lambda: rng.choice((-32768, -31745, 31744, 32767))
    # name: (ticks, shocks of a tick)
    plans = {
        "one shock": (150, lambda t: [[300, -700, 255]] if t == 0 else []),
        "edges and corners": (80, lambda t: [[corner(), corner(), 200], [corner(), anywhere(), 90]] if t % 9 == 0 else []),
        "single shocks": (120, lambda t: [[anywhere(), anywhere(), rng.randint(1, 255)] for _ in range(rng.randint(0, 2))]),
        "shot in flight": (90, lambda t: [[-20000 + 400 * t, 9000 - 150 * t, 6]] if t < 80 else [[12000, -3000, 65]] if t == 80 else []),
        "saturated": (60, lambda t: [[rng.randint(-6000, 6000), rng.randint(-6000, 6000), rng.randint(150, 600)] for _ in range(30)]),
    }
    out, overflows = {"runs": []}, 0
    for name, (ticks, shocks) in plans.items():
        m.call(0x4393D0)
        run = {"name": name, "shocks": [], "want": [], "camera": []}
        last = [0, 0]
        for t in range(ticks):
            for x, z, strength in shocks(t):
                m.call(ADD, x, z, strength)
                run["shocks"].append([t, x, z, strength])
                last = [x, z]
            overflows += m.overflows()
            m.call(0x439400)
            run["want"].append(m.digest())
            if t % 3 < 2:
                spread = rng.choice((0, 2000, 9000))
                at = [f32((last[0] + rng.randint(-spread, spread)) / 51.2), f32(-rng.uniform(0, 300)),
                      f32((last[1] + rng.randint(-spread, spread)) / 51.2)]
                screen, seed = rng.choice((0, 1, 3, 4, 4, 6)), rng.getrandbits(31)
                run["camera"].append([t, at, screen, seed, m.camera(at, screen, seed)])
        out["runs"].append(run)
    assert overflows > 100, "no byte overflow covered"
    return out, overflows


def dump(data):
    line = lambda x: json.dumps(x, separators=(",", ":"))
    return '{"runs":[\n' + ",\n".join(map(line, data["runs"])) + "\n]}\n"


def check_sources(exe):
    """The game's own code around each call of 0x439350: what it adds and where."""
    m = Machine(exe)
    va, text = m.text
    found = {BASE + va + i for i in range(len(text) - 4)
             if text[i] == 0xE8 and BASE + va + i + 5 + struct.unpack_from("<i", text, i + 1)[0] == ADD}
    assert found == CALLS, sorted(map(hex, found))
    for shot in SHOT_TYPES:
        # Shot record: type, position after the step at +6 and +0xa, hit at +0x1e and +0x22, hit target at +0x24.
        for target in (0x10000000, 0x20000000, 0x40000000, 0x80000000):
            m.w(RECORD, struct.pack("<h4xhhh18xhhhI", shot, 1111, 5, -2222, 3333, 5, -4444, target))
            flight = m.shocks(0x40A4C3, 0x40A4E7, ESI=RECORD)
            assert flight == [(1111, -2222, 13 // (1 + m.r8(FLIGHT_DIVISOR + shot)))], (shot, flight)
            silent = shot == 0x12 or target == 0x40000000
            m.w(RETURN, [0xC3])
            m.w(STACK + 0x10000, struct.pack("<2I", RETURN, 0))
            impact = m.shocks(0x40ABB0, 0x40AC1B if shot == 0x12 else 0x40ABFD if silent else 0x40ABF4)
            assert impact == ([] if silent else [(3333, -4444, m.r8(IMPACT + shot))]), (shot, target, impact)
    for i in range(4):
        m.w(CASTLE + i * CASTLE_STRIDE, struct.pack("<4h", -9000 + i, -5000, 100 * i, 4000))
    for target in range(4):
        quake = m.shocks(0x40BF7F, 0x40BFC5, ESI=target)
        assert quake == [(-14000 + i >> 1, 100 * i + 4000 >> 1, 0x60 if i == target else 0x30) for i in range(4)], quake
    # Constant pushes: type 0x15 removed, type 0x10 removed, launch with sound; Eishauch reads the table at type 0x15.
    for at, raw in ((0x405ED9, "68d4000000"), (0x405FAB, "6a64"), (0x4A434A, "6a06"), (0x40C386, "8a15a5525300")):
        assert m.uc.mem_read(at, len(raw) // 2).hex() == raw, hex(at)
    assert m.r8(IMPACT + 0x15) == 0


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    exe = args[0] if args else ROOT / "extracted/exe/Ballerburg.exe"
    data, overflows = generate(exe)
    if "--write" in sys.argv:
        GOLDEN.write_text(dump(data))
        print("wrote", GOLDEN.relative_to(ROOT))
        return
    ticks, probes = (sum(len(r[k]) for r in data["runs"]) for k in ("want", "camera"))
    moved = sum(c[3] != c[4][3] for r in data["runs"] for c in r["camera"])
    print(f"{len(data['runs'])} runs, {ticks} ticks, {probes} camera updates ({moved} shaken), {overflows} column sums over 255")
    if "--selfcheck" in sys.argv:
        assert GOLDEN.read_text() == dump(data), "golden file differs"
        assert (len(data["runs"]), ticks, probes) == (5, 500, 334)
        check_sources(exe)
        print("selfcheck ok: the golden file matches, and the 7 calls of 0x439350 pass the strengths in the notes")


if __name__ == "__main__":
    main()
