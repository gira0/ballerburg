#!/usr/bin/env python3
"""Removal callees of the castle-cell removal FUN_00405c20 (P8.3lca): tables and emulated behaviour.

Usage: python3 -I tools_src/removal_callees.py [--selfcheck] [--tables-only] [EXE]

Static part (standard library only): reads the two switch tables of 0x42c220, the orientation jump table at
0x40620c and the size and extent tables from the user's own EXE.

Emulated part (needs `pip install unicorn`): runs the original functions 0x405c20, 0x406220, 0x42c220, 0x4077d0
and 0x44a490 on a hand-made castle, with renderer, sound and network calls stubbed, and reports what changed.
--selfcheck fails if unicorn is missing, unless --tables-only is given. Embeds no game bytes.
"""
import os
import struct
import sys

BASE = 0x400000
STRIDE = 0x160C          # per-player block
CELL, WEAPON, RUIN = 0x237F4EE, 0x237FF02, 0x237FE4E   # word +0 of the 12-, 36- and 6-byte records
GRID_CELL, GRID_WEAPON = 0x2380104, 0x2380404          # 32 x 24 byte maps
SIZE = 0x536480          # footprint edge per type
LIVE_B, LIVE_W = 0x237F48E, 0x237F495                  # finished-or-started buildings / weapons
QUEUE, QHEAD = 0x23A4300, 0x51849C                     # 64-byte action records, list head
MODELS, MODEL_STRIDE = 0x221EFD0, 0xE40
LOCAL, ACTOR, NETMODE = 0x2378C6C, 0x23B4300, 0x2378C7C

# type -> (clip id, clip number) as (enemy weapon destroyed by the local player, own weapon lost)
ENEMY = {0x22: (0x173, "D309"), 0x23: (0x16E, "D308"), 0x24: (0x173, "D309"), 0x25: (0x16E, "D308"),
         0x26: (0x15B, "D302"), 0x2B: (0x16B, "D307"), 0x2C: (0x16B, "D307"), 0x2D: (0x161, "D304"),
         0x2E: (0x177, "D310"), 0x2F: (0x177, "D310"), 0x30: (0x168, "D306"), 0x31: (0x158, "D301"),
         0x32: (0x15E, "D303"), 0x33: (0x168, "D306"), 0x34: (0x165, "D305")}
OWN = {0x22: (0xD9, "B207"), 0x23: (0xDD, "B208"), 0x24: (0xD9, "B207"), 0x25: (0xD7, "B206"),
       0x26: (0xCF, "B202"), 0x2B: (0xE5, "B210"), 0x2C: (0xE5, "B210"), 0x2D: (0xD3, "B204"),
       0x2E: (0xE1, "B209"), 0x2F: (0xE1, "B209"), 0x30: (0xE7, "B211"), 0x31: (0xCD, "B201"),
       0x32: (0xD1, "B203"), 0x33: (0xE7, "B211"), 0x34: (0xD5, "B205")}


class Exe:
    def __init__(self, path):
        self.data = open(path, "rb").read()
        pe = struct.unpack_from("<I", self.data, 0x3C)[0]
        count = struct.unpack_from("<H", self.data, pe + 6)[0]
        table = pe + 24 + struct.unpack_from("<H", self.data, pe + 20)[0]
        self.sections = [struct.unpack_from("<IIII", self.data, table + 40 * i + 8) for i in range(count)]

    def read(self, va, size):
        for vsize, vaddr, rawsize, rawptr in self.sections:
            off = va - BASE - vaddr
            if 0 <= off and off + size <= rawsize:
                return self.data[rawptr + off:rawptr + off + size]
        raise ValueError("no file bytes at %#x" % va)

    def u32(self, va):
        return struct.unpack("<I", self.read(va, 4))[0]

    def cstr(self, va):
        return self.read(va, 32).split(b"\0")[0].decode("latin-1")


def clip_case(exe, target):
    """Decode one switch case: push limit; push divisor; push name; push id; call 0x42bc60."""
    code = exe.read(target, 19)
    if code[0] != 0x6A:
        return None                         # default case: a jump or the epilogue
    assert code[2] == 0x6A and code[4] == 0x68 and code[9] == 0x68 and code[14] == 0xE8
    assert (target + 19 + struct.unpack_from("<i", code, 15)[0]) & 0xFFFFFFFF == 0x42BC60
    return struct.unpack_from("<I", code, 10)[0], exe.cstr(struct.unpack_from("<I", code, 5)[0])


def clip_table(exe, jump, index):
    out = {}
    for i, case in enumerate(exe.read(index, 0x13)):
        hit = clip_case(exe, exe.u32(jump + 4 * case))
        if hit:
            out[0x22 + i] = (hit[0], hit[1].split("/")[1])
    return out


def centre(ox, oz, rot, b, c, size):
    """World x, z of a building's centre: castle origin in 1024 units, tiles of 256, half a tile is 128."""
    u, v = b * 256 + size * 128, c * 256 + size * 128
    dx, dz = [(u, -v), (-v, -u), (-u, v), (v, u)][rot]
    return ox * 1024 + dx, -oz * 1024 + dz


class Machine:
    """The EXE in an emulator with leaf calls stubbed. Only memory below the stack is game state."""
    STACK, STOP = 0x7F0000, 0x7000000
    MOST = 2000000                                                    # instructions of one call
    STUBS = {0x42BC60: 4, 0x49EC50: 1, 0x4A2250: 1, 0x4A2130: 1, 0x4A8F70: 1, 0x4A7480: 1, 0x4A5870: 3,
             0x483320: 4, 0x422560: 2, 0x49B880: 4, 0x4857C0: 0, 0x485BA0: 0, 0x4B7E9C: 1, 0x413920: 2}

    def __init__(self, exe):
        import unicorn
        from unicorn import x86_const as x86
        self.x86 = x86
        self.uc = uc = unicorn.Uc(unicorn.UC_ARCH_X86, unicorn.UC_MODE_32)
        uc.mem_map(BASE, 0x2400000)
        uc.mem_map(self.STOP, 0x20000)
        for vsize, vaddr, rawsize, rawptr in exe.sections:
            uc.mem_write(BASE + vaddr, exe.data[rawptr:rawptr + min(rawsize, vsize)])
        self.log = []
        for addr in self.STUBS:
            uc.mem_write(addr, b"\xc3")
        for addr in {*self.STUBS, 0x403630}:                          # one hook each: a hook on all code is slow
            uc.hook_add(unicorn.UC_HOOK_CODE, self._stub, begin=addr, end=addr)
        self.reset()

    def _stub(self, uc, addr, size, _):
        if addr in self.STUBS or addr == 0x403630:
            argc = 6 if addr == 0x403630 else self.STUBS[addr]
            esp = uc.reg_read(self.x86.UC_X86_REG_ESP)
            self.log.append((addr,) + struct.unpack("<%di" % argc, uc.mem_read(esp + 4, 4 * argc)))

    def calls(self, addr):
        return [c[1:] for c in self.log if c[0] == addr]

    def reset(self):
        """Empty castle blocks for four players, free lists, empty map and action queue."""
        self.w(0x237F400, b"\0" * (4 * STRIDE))
        for p in range(4):
            o = p * STRIDE
            self.w(GRID_CELL + o, b"\xff" * 0x600)
            for head in (0x48C, 0x48D, 0x490, 0x491, 0x493, 0x494):
                self.w(0x237F000 + head + o, b"\xff")
            self.w(0x237F490 + o, b"\x00")                            # ruin free list: 0 -> 1 -> ...
            for i in range(30):
                self.w(RUIN - 2 + o + 6 * i, bytes([i + 1 if i < 29 else 255, 255]))
        self.w(0x23B43A0, b"\xff\xff\0\0" * 4096)                      # 64 x 64 map: no objects
        for i in range(1024):
            self.w(0x23B83C0 + 16 * i, struct.pack("<hhiii", i + 1, 0, 0, 0, -1))
        self.u32(0x23C1EA4, 0)
        self.w(QHEAD, struct.pack("<hh", -1, 0))
        self.u32(LOCAL, 0)
        self.u32(NETMODE, 0)
        self.w(ACTOR, b"\0")
        self.log = []

    def w(self, va, data):
        self.uc.mem_write(va, bytes(data))

    def u32(self, va, v):
        self.w(va, struct.pack("<I", v & 0xFFFFFFFF))

    def b(self, va):
        return self.uc.mem_read(va, 1)[0]

    def word(self, va):
        return struct.unpack("<H", self.uc.mem_read(va, 2))[0]

    def call(self, addr, *args):
        esp = self.STOP + 0x10000
        self.w(esp, struct.pack("<%di" % (len(args) + 1), self.STOP, *args))
        self.uc.reg_write(self.x86.UC_X86_REG_ESP, esp)
        self.uc.emu_start(addr, self.STOP, count=self.MOST)
        assert self.uc.reg_read(self.x86.UC_X86_REG_EIP) == self.STOP, "did not return from %#x" % addr
        return self.uc.reg_read(self.x86.UC_X86_REG_EAX)

    # --- castle set-up -------------------------------------------------------------------------------------
    def objects(self):
        """Object ids registered in the 64 x 64 map."""
        found = set()
        for i in range(4096):
            j = struct.unpack("<h", self.uc.mem_read(0x23B43A0 + 4 * i, 2))[0]
            while j != -1:
                nxt, oid = struct.unpack("<h10xI", self.uc.mem_read(0x23B83C0 + 16 * j, 16))
                found.add(oid)
                j = nxt
        return found

    def grid(self, base, owner, b, c, size, value):
        for row in range(size):
            self.w(base + owner * STRIDE + (b + row) * 24 + c, bytes([value]) * size)

    def cell(self, owner, idx, typ, b, c, size, rot=0, ox=3, oz=5):
        o = owner * STRIDE
        self.w(CELL + o + 12 * idx - 2, struct.pack("<BBHHB", 255, 255, typ << 10 | c << 5 | b, 0x1234, 50))
        self.w(0x237F48C + o, bytes([idx, idx]))
        self.w(0x237F478 + o, struct.pack("<bbh", ox, oz, 777))
        self.w(0x237F486 + o, bytes([rot]))
        self.grid(GRID_CELL, owner, b, c, size, idx)
        x, z = centre(ox, oz, rot, b, c, size)
        self.call(0x402F30, x, 777, z, typ, 0, (owner | 0x10) << 16 | idx)
        self.log = []

    def weapon(self, owner, slot, typ, b, c, size):
        o = owner * STRIDE
        self.w(WEAPON + o + 36 * slot - 2, struct.pack("<BBH", 255, 255, typ << 10 | c << 5 | b))
        self.w(0x237F493 + o, bytes([slot, 255]))
        self.grid(GRID_WEAPON, owner, b, c, size, slot)

    def pending(self, state, key, idx, typ, owner):
        """One action record at the head of the queue."""
        self.w(QUEUE, struct.pack("<iiiBBBBhhhhhhh", 0, 99, 0, state, 0, key, idx, -1, -1, typ, 0, 0, 0, owner))
        self.w(QHEAD, struct.pack("<hh", 0, 1))

    def queue_empty(self):
        return self.word(QHEAD) == 0xFFFF


def check_tables(exe):
    size = exe.read(SIZE, 0x36)
    enemy, own = clip_table(exe, 0x42C517, 0x42C543), clip_table(exe, 0x42C556, 0x42C586)
    print("type size  enemy weapon destroyed  own weapon lost")
    for t in range(0x22, 0x35):
        cols = ["%#05x %s" % tab[t] if t in tab else "-" for tab in (enemy, own)]
        print("%#04x  %d     %-22s  %s" % (t, size[t], *cols))
    assert enemy == ENEMY and own == OWN
    jumps = [exe.u32(0x40620C + 4 * i) for i in range(4)]
    print("orientation jump table 0x40620c:", " ".join("%#x" % j for j in jumps))
    assert jumps == [0x406059, 0x406071, 0x406089, 0x40609A]
    extents = [struct.unpack("<9h", exe.read(0x518238 + 18 * t, 18)) for t in range(0x22)]
    assert all(len(set(e[1:])) == 1 for e in extents), "extent depends on the axis or orientation"
    assert extents[0x21][1] == 520 and extents[0x1E][1] == 520
    assert size[0x1F] == size[0x20] == 3
    assert [t for t in range(0x22, 0x36) if size[t] == 3] == [*range(0x22, 0x2B), 0x2D, 0x31, 0x32]
    return 5


def check_emulated(exe):
    size = exe.read(SIZE, 0x36)
    m = Machine(exe)
    done = []

    def ok(name, cond, detail=""):
        print("%-4s %s %s" % ("ok" if cond else "FAIL", name, detail))
        done.append(cond)

    # 0x42c220 for every type and both sides
    for actor, owner, table in ((0, 1, ENEMY), (0, 0, OWN), (1, 0, OWN), (1, 2, {})):
        got = {}
        for t in range(0x40):
            m.reset()
            m.w(LIVE_W + owner * STRIDE, b"\1")
            m.call(0x42C220, actor, owner, t)
            hits = m.calls(0x42BC60)
            if hits:
                assert len(hits) == 1
                got[t] = hits[0][0]
        ok("0x42c220 actor %d owner %d: %d types speak" % (actor, owner, len(got)),
           got == {t: v[0] for t, v in table.items()})
    for owner, clip in ((1, 0x1A1), (0, 0xC6)):
        m.reset()
        m.call(0x42C220, 0, owner, 0x35)
        ok("live weapons 0, owner %d: clip %#x" % (owner, clip), [c[0] for c in m.calls(0x42BC60)] == [clip])

    # tail position for the four orientations, against the formula
    for rot in range(4):
        m.reset()
        m.cell(1, 5, 0x19, 4, 6, 4, rot)
        m.call(0x405C20, 1, 5, 0)
        x, z = centre(3, 5, rot, 4, 6, 4)
        ok("tail orientation %d: x=%d z=%d" % (rot, x, z),
           m.calls(0x403630) == [(x, 777, z, 0x19, 0, 0x110005)] and not m.objects() and not m.calls(0x4B7E9C))

    def siege():
        m.reset()
        m.cell(1, 5, 0x1F, 4, 6, 3)
        m.weapon(1, 2, 0x22, 4, 6, 3)
        m.w(LIVE_W + STRIDE, b"\2")

    def clean():
        grids = m.uc.mem_read(GRID_CELL + STRIDE, 0x600)
        return set(grids) == {0xFF} and m.b(0x237F48C + STRIDE) == 0xFF and m.b(0x237F493 + STRIDE) == 0xFF

    siege()
    m.call(0x405C20, 1, 5, 0)
    ok("platform removed (mode 0): weapon goes too, one ruin, one clip D309",
       clean() and m.b(LIVE_W + STRIDE) == 1 and len(m.calls(0x413920)) == 1 and not m.objects()
       and [c[0] for c in m.calls(0x42BC60)] == [0x173] and m.word(RUIN + STRIDE) == 0x1F << 10 | 6 << 5 | 4)
    siege()
    m.call(0x406220, 1, 2)
    ok("weapon of size 3 removed: its platform goes too, no ruin, no clip",
       clean() and m.b(LIVE_W + STRIDE) == 1 and not m.calls(0x413920) and not m.objects()
       and not m.calls(0x42BC60))
    m.reset()
    m.cell(1, 5, 0x12, 4, 6, 2)
    m.weapon(1, 2, 0x2B, 4, 6, 1)
    m.call(0x406220, 1, 2)
    ok("weapon of size 1 removed: the building below stays", m.b(GRID_CELL + STRIDE + 4 * 24 + 6) == 5)

    # 0x4077d0: action records that match (owner | 8, cell)
    def building(record):
        m.reset()
        m.cell(1, 5, 0x12, 4, 6, size[0x12])
        m.w(LIVE_B + STRIDE, b"\7")
        m.w(LIVE_W + STRIDE, b"\7")
        if record:
            m.pending(*record)
        m.call(0x405C20, 1, 5, 0)
        return m.b(LIVE_B + STRIDE), m.b(LIVE_W + STRIDE), m.queue_empty()

    ok("finished building removed: live count 7 -> 6", building(None) == (6, 7, True))
    ok("building removed while under construction: live count 7 -> 5", building((0, 9, 5, 0x12, 1)) == (5, 7, True))
    ok("record of another cell stays", building((0, 9, 6, 0x12, 1)) == (6, 7, False))
    ok("record with bit 0x40 stays", building((4, 0x49, 5, 0x12, 1)) == (6, 7, False))
    ok("weapon build record with slot 5 is cancelled by cell 5", building((1, 9, 5, 0x22, 1)) == (6, 6, True))
    siege()
    m.pending(1, 9, 2, 0x22, 1)
    m.call(0x406220, 1, 2)
    ok("0x406220 leaves the weapon's own build record (key owner | 8) in the queue", not m.queue_empty())
    siege()
    m.pending(10, 1, 2, 0x22, 1)
    m.call(0x406220, 1, 2)
    ok("0x406220 cancels a shot record (key owner)", m.queue_empty())

    # 0x44a490: four node pointers of one cell
    m.reset()
    slots = [MODELS + MODEL_STRIDE + 0x320 * k + 4 * 5 for k in range(4)]
    for k, va in enumerate(slots):
        m.u32(va, 0x2300000 + 0x200 * k)
        m.u32(0x2300000 + 0x200 * k + 0x18, 0x2310000 + k)
    m.call(0x44A490, 1, 5)
    ok("0x44a490 frees 4 nodes, children only for the first two arrays",
       all(m.uc.mem_read(va, 4) == b"\0" * 4 for va in slots)
       and [c[0] for c in m.calls(0x49EC50)] == [0x2310000, 0x2310001]
       and len(m.calls(0x4A2130)) == 4 and len(m.calls(0x4A2250)) == 4)
    assert all(done), "emulated behaviour differs"
    return len(done)


def main(argv):
    flags = {a for a in argv if a.startswith("--")}
    paths = [a for a in argv if not a.startswith("--")]
    here = os.path.dirname(os.path.abspath(__file__))
    exe = Exe(paths[0] if paths else os.path.join(here, "..", "extracted", "exe", "Ballerburg.exe"))
    tables = check_tables(exe)
    if "--tables-only" in flags:
        print("tables ok: %d checks (emulation not requested)" % tables)
        return 0
    try:
        import unicorn  # noqa: F401
    except ImportError:
        print("emulation NOT run: pip install unicorn, or pass --tables-only")
        return 1
    print("selfcheck ok: %d table checks, %d emulated checks" % (tables, check_emulated(exe)))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
