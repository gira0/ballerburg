#!/usr/bin/env python3
"""Whose castle suffers when a Götterstatue falls (P4.19b, P4.19d): the original shot code run on made-up castles.

Usage: python3 -I tools_src/statue_wrath.py [--selfcheck] [--static-only] [EXE]

Static part (standard library only): lists every instruction operand in the code section that addresses the player index
0x2378c70 or the per-player timer 0x2380a1a, by absolute address and by offset from the player block.

Emulated part (needs `pip install unicorn`): puts one shot record in the action queue and lets the original dispatcher
0x4079a0 run it tick by tick until it hits a Statue. Nothing between the dispatcher and the removal is replaced:
0x40a450, 0x4a0090, 0x4019b0, 0x402b40, 0x403820, 0x405c20 and 0x406560 are the user's own EXE. Renderer, sound, speech
and network leaves are stubbed. --selfcheck fails if unicorn is missing, unless --static-only is given.
Embeds no game bytes. Uses the emulator set-up of tools_src/removal_callees.py.
"""
import importlib.util
import os
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location("removal_callees", os.path.join(HERE, "removal_callees.py"))
rc = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(rc)

STRIDE = rc.STRIDE
PLAYER, CLOCK, SERIAL, TIMER = 0x2378C70, 0x2378C54, 0x2378C68, 0x2380A1A
STATUE, POWDER = 0x1C, 0x15                    # cell types: Götterstatue, Munitionsfabrik
BYSTANDER = 0x18                               # Schatzkammer, a type that the Statue's lightning may pick
COUNTERS, GROUPS = 0x237F4B6, 0x536520         # finished buildings per group, group of a type
SHOT = 6                                       # action kind: shot in flight
HEIGHTS, FLAGS = 0x2700000, 0x2710000          # scratch memory for the two terrain tables
GROUND = 777                                   # height of the flat land and of the castles
FULL = 100                                     # durability of every bystander cell

# address -> role, for every operand that names the two variables (checked for completeness)
PLAYER_REFS = {0x40A4F3: "write"}
PLAYER_REFS.update({a: "read" for a in (0x405CE4, 0x405D22, 0x405D5E, 0x405D87, 0x405DCA, 0x405DE1, 0x405DF7, 0x405E10)})
TIMER_REFS = {0x405D13: "write 4 (Statue)", 0x40B5B2: "write 8 (spell)", 0x40B5DC: "write 8 (spell)",
              0x4140F2: "tick", 0x414106: "tick", 0x41411A: "tick", 0x4A0D09: "reset at match start",
              0x465673: "draw"}
BLOCK = 0x237F478                              # base in edi at 0x465673, loaded at 0x465210
OTHER_BLOCK = 0x480C35                         # same offset from another base (0x237f47c): opponent list, P3.15c


def references(exe, value):
    """Offsets in the code section where the 32-bit value occurs."""
    vsize, vaddr, rawsize, rawptr = exe.sections[0]
    code, pat, out = exe.data[rawptr:rawptr + rawsize], struct.pack("<I", value), []
    i = code.find(pat)
    while i >= 0:
        out.append(rc.BASE + vaddr + i)
        i = code.find(pat, i + 1)
    return out


def match(refs, known):
    """Every occurrence must lie inside one known instruction (operand 1 to 5 bytes after its start)."""
    owner = {r: next((a for a in known if 1 <= r - a <= 5), None) for r in refs}
    return all(owner.values()) and set(owner.values()) == set(known), owner


def check_static(exe):
    ok, owner = match(references(exe, PLAYER), PLAYER_REFS)
    print("0x2378c70:", ", ".join("%#x %s" % (a, PLAYER_REFS[a]) for a in sorted(filter(None, owner.values()))))
    assert ok, "unknown reference to 0x2378c70: %s" % {hex(k): v for k, v in owner.items()}
    assert exe.read(0x465210, 5) == b"\xbf" + struct.pack("<I", BLOCK), "0x465210 is not mov edi, block"
    refs = references(exe, TIMER) + references(exe, TIMER - BLOCK)
    ok, owner = match([r for r in refs if not 1 <= r - OTHER_BLOCK <= 5], TIMER_REFS)
    print("0x2380a1a:", ", ".join("%#x %s" % (a, TIMER_REFS[a]) for a in sorted(filter(None, owner.values()))))
    assert ok, "unknown reference to the timer: %s" % {hex(k): v for k, v in owner.items()}
    return 2


class Machine(rc.Machine):
    # On top of the inherited stubs: sound, smoke, camera, model and aim-correction leaves (all cdecl).
    STUBS = dict(rc.Machine.STUBS)
    STUBS.update({0x439350: 4, 0x43F220: 1, 0x43F730: 1, 0x43F790: 1, 0x4A4710: 0, 0x4A4380: 1, 0x449510: 1,
                  0x4256B0: 1, 0x4496A0: 2, 0x449A90: 2, 0x44D3A0: 4, 0x4491D0: 3, 0x430A80: 4, 0x42C5A0: 3,
                  0x44A550: 2, 0x44A840: 2, 0x42CB80: 4, 0x44D260: 3})

    def __init__(self, exe):
        import unicorn
        super().__init__(exe)
        self.size = exe.read(rc.SIZE, 0x36)
        self.falls = []
        self.uc.hook_add(unicorn.UC_HOOK_CODE, self._fall, begin=0x405C20, end=0x405C20)

    def _fall(self, uc, addr, size, _):
        esp = uc.reg_read(self.x86.UC_X86_REG_ESP)
        ret, owner, cell, mode = struct.unpack("<I3i", uc.mem_read(esp, 16))
        self.falls.append({"from": ret - 5, "owner": owner, "cell": cell, "mode": mode,
                           "player": self.i32(PLAYER), "tick": self.i32(CLOCK)})

    def i32(self, va):
        return struct.unpack("<i", self.uc.mem_read(va, 4))[0]

    def world(self, powder=None):
        """Four castles on flat land: cell 0 is a Statue with 1 point left, cells 1 to 6 are bystanders.
        powder: owner of an extra Munitionsfabrik (cell 7, 1 point left) 1024 units in front of the Statue:
        too far for the splash of the shot, near enough for the explosion that follows."""
        self.reset()
        self.falls = []
        self.u32(0x2398518, HEIGHTS)
        self.u32(0x2399870, FLAGS)
        self.w(HEIGHTS, struct.pack("<h", GROUND) * 0x8000)      # flat land; y grows downwards
        self.w(FLAGS, bytes(0x1000))
        self.u32(PLAYER, 0)
        self.u32(CLOCK, 1000)
        self.u32(SERIAL, 5000)
        self.w(rc.QUEUE, bytes(64 * 64))
        for i in range(64):
            self.w(rc.QUEUE + 64 * i + 16, struct.pack("<hh", i + 1 if i < 63 else -1, -1))
        self.w(rc.QHEAD, struct.pack("<hh", -1, 0))
        for p in range(4):
            o = p * STRIDE
            layout = [(STATUE, 4, 4)] + [(BYSTANDER, 12 + 6 * (k // 3), 1 + 6 * (k % 3)) for k in range(6)]
            if p == powder:
                layout.append((POWDER, 4, 8))
            last = len(layout) - 1
            x0, z0 = (-24 + 12 * p) * 1024, -5 * 1024
            self.w(0x237F47C + o, struct.pack("<4h", x0, x0 + 32 * 256, z0 - 24 * 256, z0))     # castle bounds
            self.w(TIMER + o, bytes(2))
            for idx, (typ, b, c) in enumerate(layout):
                self.cell(p, idx, typ, b, c, self.size[typ], ox=-24 + 12 * p, oz=5)
                self.w(rc.CELL + o + 12 * idx + 4, bytes([FULL if typ == BYSTANDER else 1]))
                self.w(rc.CELL - 2 + o + 12 * idx, bytes([idx - 1 if idx else 255, idx + 1 if idx < last else 255]))
                group = COUNTERS + o + 2 * self.b(GROUPS + typ)      # finished buildings of this group
                self.w(group, bytes([self.b(group) + 1]))
            self.w(0x237F48C + o, bytes([0]))
            self.w(rc.LIVE_B + o, bytes([last + 1]))

    def centre(self, owner, idx):
        word = self.word(rc.CELL + owner * STRIDE + 12 * idx)
        return rc.centre(-24 + 12 * owner, 5, 0, word & 31, word >> 5 & 31, self.size[word >> 10])

    def action(self, kind, player, start, end, payload):
        slot = self.call(0x407660) & 0xFFFF
        serial = self.i32(SERIAL)
        self.u32(SERIAL, serial + 1)
        self.w(rc.QUEUE + 64 * slot, struct.pack("<iiiBBBB", start, end, serial, kind, 0, player, 0xFF))
        self.w(rc.QUEUE + 64 * slot + 0x14, payload)
        self.call(0x407680, slot)
        return slot

    def shot(self, player, x, y, z, vel, typ=2, start=None):
        """A shot in flight; the byte at +0x0e is what the weapon's fire action (0x407c5d, 0x407eef) writes."""
        now = self.i32(CLOCK) if start is None else start
        rec = struct.pack("<15h", typ, 1000, 0, x, y, z, *vel, 0, 0, 0, x, y, z)
        return self.action(SHOT, player | 0x40, now - 1, now + 400, rec)

    def ticks(self, n, until=None):
        for _ in range(n):
            self.call(0x4079A0)
            if until and until():
                return True
            self.u32(CLOCK, self.i32(CLOCK) + 1)
        return False

    def damage(self):
        """Points lost by the six bystander cells of each castle, and the timers."""
        return ([sum(FULL - self.b(rc.CELL + p * STRIDE + 12 * i + 4) for i in range(1, 7)) for p in range(4)],
                [self.word(TIMER + p * STRIDE) for p in range(4)])


def fell(m, owner):
    return next((f for f in m.falls if f["owner"] == owner and f["cell"] == 0), None)


def direct(m, shooter, owner):
    m.world()
    x, z = m.centre(owner, 0)
    m.shot(shooter, x, 600, z - 1500, (0, 0, 200))
    m.ticks(12, lambda: fell(m, owner))


def explosion(m, shooter, owner, other=None):
    """The shot destroys the Munitionsfabrik; its explosion, one tick later, destroys the Statue."""
    m.world(powder=owner)
    x, z = m.centre(owner, 7)
    m.shot(shooter, x, 600, z - 1500, (0, 0, 200))
    if other is not None:
        m.shot(other, 20000, -5000, 20000, (0, 0, 10))          # still in the air, far from every castle
    m.ticks(16, lambda: fell(m, owner))


def fire(m, last, owner):
    """The burn step (0x412f27 calls 0x405670 every 64 ticks) finishes the Statue after a shot of `last`."""
    m.world()
    m.shot(last, 20000, -5000, 20000, (0, 0, 10))
    m.ticks(2)
    x, z = m.centre(owner, 0)
    m.call(0x405670, x, z, 0, 0)


def check_emulated(exe):
    m, count = Machine(exe), 0

    def expect(label, owner, victim, site):
        nonlocal count
        f, (lost, timers) = fell(m, owner), m.damage()
        assert f and f["mode"] == 0 and f["from"] == site, "%s: %s" % (label, m.falls)
        want = [int(p == victim) for p in range(4)]
        assert lost == [50 * w for w in want] and timers == [4 * w for w in want], "%s: %s %s" % (label, lost, timers)
        count += 1

    for owner in range(4):
        for shooter in range(4):
            direct(m, shooter, owner)
            expect("direct %d on %d" % (shooter, owner), owner, shooter, 0x403EBF)
            assert fell(m, owner)["player"] == shooter and len(m.falls) == 1
    print("direct hit, 16 pairs of shooter and Statue owner: the shooter's castle loses 5 x 10 points, no other")
    for owner in range(4):
        for shooter in range(4):
            explosion(m, shooter, owner)
            expect("explosion %d on %d" % (shooter, owner), owner, shooter, 0x4047B5)
            assert fell(m, owner)["tick"] == m.falls[0]["tick"] + 1
            for other in range(4):
                explosion(m, shooter, owner, other)
                expect("explosion %d on %d, %d in the air" % (shooter, owner, other), owner, other, 0x4047B5)
    print("explosion one tick after the shot, 16 pairs: the shooter pays; with another shot in the air (64 cases)"
          " its player pays instead")
    for owner in range(4):
        for last in range(4):
            fire(m, last, owner)
            expect("fire on %d after %d" % (owner, last), owner, last, 0x405B01)
    print("fire, 16 cases: the player of the last shot processed pays")
    direct(m, 4, 1)
    assert fell(m, 1)["player"] == 4 and m.damage() == ([0] * 4, [0] * 4)
    print("player field 4 (nobody): the Statue falls without effect")
    return count + 1


def main(argv):
    flags = {a for a in argv if a.startswith("--")}
    paths = [a for a in argv if not a.startswith("--")]
    exe = rc.Exe(paths[0] if paths else os.path.join(HERE, "..", "extracted", "exe", "Ballerburg.exe"))
    checks = check_static(exe)
    if "--static-only" in flags:
        print("static ok: %d checks (emulation not requested)" % checks)
        return 0
    try:
        import unicorn  # noqa: F401
    except ImportError:
        print("unicorn is missing (pip install unicorn): emulated part not run")
        return 1
    cases = check_emulated(exe)
    print("ok: %d static checks, %d emulated cases" % (checks, cases))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
