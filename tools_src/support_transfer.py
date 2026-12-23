#!/usr/bin/env python3
"""Follow the 1000 gold of "Unterstützen" from the click to the recipient's cash (P4.18e).

  python3 -I tools_src/support_transfer.py [EXE]              print the table and field facts
  python3 -I tools_src/support_transfer.py --selfcheck [EXE]  assert them, and run the EXE code if unicorn is installed
  python3 -I tools_src/support_transfer.py --emulate [EXE]    run the EXE code (needs: pip install unicorn)

The static part checks which address or constant each named instruction range refers to. The emulation runs the
original routines on a made-up player state: debit handler 0x40a040, queue helper 0x406730, spawn handler 0x4088c0
and the op 0x35 block of the tick routine FUN_00414010 (0x41487e..0x414bad). Drawing, terrain height, messages, slot
allocation and slot removal are stubbed. No game bytes are embedded; everything is read from the local EXE.
"""
import math
import os
import struct
import sys

BASE = 0x400000
STRIDE = 0x160C
CASH, CASH_ALT, SPEC = 0x237F420, 0x237F424, 0x237F498
SLOT, REC, REL = 0x237FF00, 0x23A4300, 0x23998A4
FLAG, TREASURY = 0x237F4A7, 0x237F4CA
STOP = 0x10000000
STACK = 0x20000000
STUBS = {  # address: return value
    0x407660: 0, 0x407680: 0, 0x413AF0: 0, 0x401540: 0xE00, 0x402F30: 0, 0x403630: 0,
    0x413EE0: 0, 0x44A8B0: 0, 0x483320: 0, 0x406220: 0,
}
# (first, end, 32-bit value the range must contain, what it shows)
REFS = [
    (0x4821D2, 0x4821ED, 1000, "click passes 1000"),
    (0x45A3C7, 0x45A3CD, TREASURY, "menu button needs a finished Schatzkammer (built count, group 10)"),
    (0x45A3D6, 0x45A3DC, FLAG, "menu button needs no transporter on the way"),
    (0x408BA0, 0x408BA6, 24 << 10, "start: Schatzkammer (type 24) of the sender"),
    (0x408CD1, 0x408CD7, 29 << 10, "target: Palast (type 29) of the recipient"),
    (0x414A70, 0x414A76, 0x3FFF, "amount = +0x06 & 0x3fff"),
    (0x414B29, 0x414B2F, CASH, "recipient cash read"),
    (0x414B3B, 0x414B41, CASH, "recipient cash written"),
    (0x414B80, 0x414B86, CASH_ALT, "written instead when 0x237f498 is set"),
    (0x413EB3, 0x413EBA, FLAG, "sender flag cleared on slot removal"),
]


class Exe:
    def __init__(self, path):
        self.data = d = open(path, "rb").read()
        pe = struct.unpack_from("<I", d, 0x3C)[0]
        count = struct.unpack_from("<H", d, pe + 6)[0]
        table = pe + 24 + struct.unpack_from("<H", d, pe + 20)[0]
        self.sections = [struct.unpack_from("<IIII", d, table + 40 * i + 8) for i in range(count)]

    def read(self, va, size):
        for _vsize, rva, rawsize, raw in self.sections:
            if rva <= va - BASE and va - BASE + size <= rva + rawsize:
                off = raw + va - BASE - rva
                return self.data[off:off + size]
        raise ValueError("no file bytes at %#x" % va)


def static_facts(exe):
    for first, end, value, text in REFS:
        ok = struct.pack("<I", value) in exe.read(first, end - first)
        yield first, value, text, ok
    call = exe.read(0x414B93, 5)
    target = 0x414B98 + struct.unpack("<i", call[1:])[0]
    yield 0x414B93, 0x406220, "slot removed right after the credit", call[0] == 0xE8 and target == 0x406220
    groups = exe.read(0x536520, 0x36)
    only = [i for i, g in enumerate(groups) if g == groups[24]]
    yield 0x536520, 24, "counter group of the menu button holds type 24 only", (
        only == [24] and 0x237F4B6 + 2 * groups[24] == TREASURY)


class Machine:
    def __init__(self, exe):
        from unicorn import UC_ARCH_X86, UC_HOOK_CODE, UC_MODE_32, Uc
        from unicorn import x86_const as x86
        self.x86 = x86
        self.uc = Uc(UC_ARCH_X86, UC_MODE_32)
        self.uc.mem_map(BASE, 0x2000000)
        for _vsize, rva, rawsize, raw in exe.sections:
            self.uc.mem_write(BASE + rva, exe.data[raw:raw + rawsize])
        self.uc.mem_map(STOP, 0x10000)
        self.uc.mem_map(STACK, 0x20000)
        self.calls = []
        for va in STUBS:
            self.uc.hook_add(UC_HOOK_CODE, self._stub, begin=va, end=va)
        # sine table (pointer 0x2385498) and tangent table of the angle routine 0x4a02d0; both are filled at run time
        self.put("I", 0x2385498, STOP + 0x1000)
        for i in range(4096):
            self.put("h", STOP + 0x1000 + 2 * i, round(4096 * math.sin(2 * math.pi * i / 4096)))
        for i in range(512):
            self.put("h", 0x239AD40 + 2 * i, round(4096 * math.tan(2 * math.pi * i / 4096)))

    def _stub(self, uc, address, _size, _user):
        esp = uc.reg_read(self.x86.UC_X86_REG_ESP)
        ret, *args = struct.unpack("<5I", uc.mem_read(esp, 20))
        self.calls.append((address, args))
        uc.reg_write(self.x86.UC_X86_REG_EAX, STUBS[address])
        uc.reg_write(self.x86.UC_X86_REG_ESP, esp + 4)
        uc.reg_write(self.x86.UC_X86_REG_EIP, ret)

    def put(self, fmt, va, value):
        self.uc.mem_write(va, struct.pack("<" + fmt, value))

    def get(self, fmt, va):
        return struct.unpack("<" + fmt, self.uc.mem_read(va, struct.calcsize(fmt)))[0]

    def call(self, va, *args):
        esp = STACK + 0x10000
        self.uc.mem_write(esp, struct.pack("<%dI" % (len(args) + 1), STOP, *args))
        self.uc.reg_write(self.x86.UC_X86_REG_ESP, esp)
        self.uc.emu_start(va, STOP, count=100000)

    def tick(self, player, slot):
        """One pass of the op 0x35 block of FUN_00414010, with its two loop variables set."""
        ebp = STACK + 0x18000
        self.put("I", ebp - 0x24, player)
        self.put("B", ebp - 0x25, slot)
        self.uc.reg_write(self.x86.UC_X86_REG_EBP, ebp)
        self.uc.reg_write(self.x86.UC_X86_REG_ESP, ebp - 0x100)
        self.uc.emu_start(0x41487E, 0x414BAD, count=100000)


def transfer(exe, cash_from, cash_to, spec=0, sender=0, to=2, amount=1000):
    """Debit, queue, spawn, walk and arrive. Castles are 20 map cells apart on x and have no buildings."""
    m = Machine(exe)
    for p in range(4):
        m.put("B", p * STRIDE + 0x237F48C, 0xFF)  # empty cell list
    m.put("b", to * STRIDE + 0x237F478, 20)
    m.put("b", 0x2378CA0, 1)
    m.put("i", sender * STRIDE + CASH, cash_from)
    m.put("i", to * STRIDE + CASH, cash_to)
    m.put("B", to * STRIDE + SPEC, spec)
    # The kind 0x0c record goes to index 1, the op 0x35 record to index 0 (stubbed allocator).
    click = REC + 0x40
    m.put("h", click + 0x14, amount)
    m.put("B", click + 0x16, sender)
    m.put("B", click + 0x17, to)
    m.call(0x40A040, 1)
    m.call(0x4088C0, 0)
    ticks = 0
    while not any(a == 0x406220 for a, _ in m.calls):
        m.tick(sender, 0)
        ticks += 1
        assert ticks < 5000, "transporter never arrives"
    return {
        "from": m.get("i", sender * STRIDE + CASH),
        "to": m.get("i", to * STRIDE + CASH),
        "to_alt": m.get("i", to * STRIDE + CASH_ALT),
        "slot06": m.get("H", sender * STRIDE + SLOT + 6),
        "flag": m.get("B", sender * STRIDE + FLAG),
        "rel_from_to": m.get("h", REL + 8 * sender + 2 * to),
        "rel_to_from": m.get("h", REL + 8 * to + 2 * sender),
        "build_ticks": m.get("H", REC + 0x1E),
        "ticks": ticks,
        "removed": [args[:2] for a, args in m.calls if a == 0x406220],
    }


CASES = [
    ("rich sender", dict(cash_from=5000, cash_to=100), dict(to=1100, to_alt=0, **{"from": 4000})),
    ("sender has 300", dict(cash_from=300, cash_to=100), dict(to=1100, to_alt=0, **{"from": 0})),
    ("recipient flag 0x237f498", dict(cash_from=5000, cash_to=100, spec=1), dict(to=100, to_alt=1000, **{"from": 4000})),
]


def emulate(exe, check):
    for name, args, want in CASES:
        got = transfer(exe, **args)
        print("%-26s sender %d -> %d, recipient cash %d -> %d, 0x237f424 %d, walk %d ticks, relation %+d/%+d" % (
            name, args["cash_from"], got["from"], args["cash_to"], got["to"], got["to_alt"], got["ticks"],
            got["rel_from_to"], got["rel_to_from"]))
        if check:
            for key, value in want.items():
                assert got[key] == value, (name, key, got[key], value)
            assert got["slot06"] == 1000 | 2 << 14
            assert (got["rel_from_to"], got["rel_to_from"]) == (10, -10)
            assert got["flag"] == 1  # the stubbed slot removal clears it in the game
            assert got["build_ticks"] == 160
            assert got["removed"] == [[0, 0]]


def main(argv):
    flags = {a for a in argv if a.startswith("--")}
    paths = [a for a in argv if not a.startswith("--")]
    if flags - {"--selfcheck", "--emulate"}:
        print(__doc__)
        return 2
    here = os.path.dirname(os.path.abspath(__file__))
    exe = Exe(paths[0] if paths else os.path.join(here, "..", "extracted", "exe", "Ballerburg.exe"))
    check = "--selfcheck" in flags
    facts = list(static_facts(exe))
    for va, value, text, ok in facts:
        print("%s %#x -> %#x  %s" % ("ok  " if ok else "FAIL", va, value, text))
    if check:
        assert len(facts) == 12 and all(f[3] for f in facts)
    if flags:
        try:
            import unicorn  # noqa: F401
        except ImportError:
            if "--emulate" in flags:
                raise
            print("emulation SKIPPED: unicorn is not installed; only the static facts were checked")
            return 0
        emulate(exe, check)
    if check:
        print("selfcheck ok: 12 static facts, %d emulated transfers" % len(CASES))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
