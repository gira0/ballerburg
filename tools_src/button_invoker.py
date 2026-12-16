#!/usr/bin/env python3
"""Find which input invokes the button click callbacks (+0x48) of the menu screens (P3.10c).

Pure stdlib. Reads the PE file only, prints addresses and names, never game bytes.
Follow-up of P3.10b (tools_src/chapter_writer_menus.py). Writes nothing unless --out is given.

Method (every step is checked against raw bytes of the shipped EXE):
  1. Message map of the game window class: MFC AFX_MSGMAP_ENTRY records
     (nMessage, nCode, nID, nLastID, nSig, pfn), 24 bytes each, found from the
     WM_SYSKEYDOWN entry up to the terminator. Maps mouse/key messages to handlers.
  2. Button items are linked into a global list (head DAT_02219B2C). The dispatcher
     FUN_00499D30 is called with no arguments by the mouse handlers; it hit-tests the
     items against the mouse position (DAT_02219B10 / DAT_02219B14) and reads the
     left-button bit (bit 0 of DAT_02219B0C).
  3. Click callbacks: the dispatcher calls `[item+0x48]` with the item as argument, in
     the release path (left button up). Three `mov eax,[reg+0x48]; call eax` pairs in
     FUN_00499D30 are checked here. Other `call [reg+0x48]` sites are listed as
     "not this dispatcher" (vtable-style slots or another owner).
  4. Writers of the +0x48 callback in the three screens (A, B, D, and the FUN_004871A0
     button of the scenario screen) are checked as `mov dword [reg+0x48], imm32`.
  5. Callers of the dispatcher and writers of the runtime gate DAT_0051A630.

Usage:
  python3 -I tools_src/button_invoker.py [--selfcheck] [Ballerburg.exe]
  (default file: extracted/exe/Ballerburg.exe)

--selfcheck asserts every number that notes/P3.10c-button-callback-invoker.md reports and
exits non-zero on the first failure.
"""
import struct
import sys

DEFAULT = "extracted/exe/Ballerburg.exe"

# Names of the Windows messages used in the message map (WinUser.h).
MSG_NAMES = {
    0x0005: "WM_SIZE", 0x0014: "WM_ERASEBKGND", 0x0200: "WM_MOUSEMOVE",
    0x0201: "WM_LBUTTONDOWN", 0x0202: "WM_LBUTTONUP",
    0x0204: "WM_RBUTTONDOWN", 0x0205: "WM_RBUTTONUP",
    0x0104: "WM_SYSKEYDOWN", 0x0105: "WM_SYSKEYUP",
}

# Message map of the game window class: first entry (WM_SYSKEYDOWN) and terminator.
MSGMAP_FIRST = 0x4EDB30
MSGMAP_END = 0x4EDC08           # terminator entry (all zero)

# Expected handlers (from the map entries; checked below).
EXPECT_MAP = [
    (0x0104, 0x42DC80),  # WM_SYSKEYDOWN: sets key-state bits in table 0x53C408
    (0x0105, 0x42DC40),  # WM_SYSKEYUP
    (0x0202, 0x42E770),  # WM_LBUTTONUP: clears bit 0 of 0x2219B0C, calls dispatcher
    (0x0201, 0x42E710),  # WM_LBUTTONDOWN: sets bit 0, calls dispatcher
    (0x0205, 0x42E850),  # WM_RBUTTONUP: clears bit 1, calls 0x49A1F0 (not traced)
    (0x0204, 0x42E7C0),  # WM_RBUTTONDOWN: sets bit 1 (mode 3 path), calls 0x49A1D0
    (0x0200, 0x42E8F0),  # WM_MOUSEMOVE: stores x/y, calls dispatcher
]

DISPATCHER = 0x499D30           # item hit-test and click dispatch (FUN_00499D30)
DISPATCH_CALLERS = [0x40D750, 0x40E334, 0x40E720, 0x42E74A, 0x42E795, 0x42E90F, 0x42E96E]

# Click-callback invoke sites inside FUN_00499D30: (load address, call address, reg, path).
CLICK_SITES = [
    (0x499DCC, 0x499DDD, "ecx", "mode==2 path: current item, armed or not"),
    (0x499E00, 0x499E11, "ecx", "mode!=2 path: current item must be armed (state 0x80000002)"),
    (0x49A09F, 0x49A0A7, "esi", "release over hit item already armed; first-hit path"),
]
# Same pattern elsewhere (not the item dispatcher): owner object at 0x560738.
OTHER_SITES = [(0x40FA05, 0x40FA0D)]

# Store of a click callback in the screens: (store address, imm32 callback).
STORES = [
    (0x475D25, 0x4736E0, "screen 20 (FUN_00474560): button A, chapter 8 level 5"),
    (0x4795BE, 0x477FE0, "screen 8 (FUN_004782E0): button B, chapter 5 level 9"),
    (0x48F537, 0x487400, "scenario screen (FUN_0048EC70): button D"),
    (0x48F141, 0x4871A0, "scenario screen (FUN_0048EC70): opens screen 20"),
]

# Writers of DAT_0051A630 (input gate, 1 = item callbacks allowed): (address, value).
GATE_WRITES = [(0x40D836, 1), (0x40E471, 1), (0x40E36E, 0)]
GATE = 0x51A630


class PE:
    def __init__(self, data):
        self.d = data
        pe = struct.unpack_from("<I", data, 0x3C)[0]
        nsec = struct.unpack_from("<H", data, pe + 6)[0]
        opt = struct.unpack_from("<H", data, pe + 20)[0]
        self.sections = []
        base = pe + 24 + opt
        for i in range(nsec):
            name, vsize, va, rawsize, rawptr = struct.unpack_from("<8sIIII", data, base + 40 * i)
            self.sections.append((va, max(vsize, rawsize), rawptr, name.rstrip(b"\0").decode()))

    def off(self, va):
        for sva, size, raw, _ in self.sections:
            if sva <= va - 0x400000 < sva + size:
                return raw + (va - 0x400000 - sva)
        raise ValueError("VA outside sections: %#x" % va)

    def u32(self, va):
        return struct.unpack_from("<I", self.d, self.off(va))[0]

    def bytes_at(self, va, n):
        return self.d[self.off(va):self.off(va) + n]


def check(cond, label):
    print(("ok   " if cond else "FAIL ") + label)
    if not cond:
        sys.exit(1)


def selfcheck(pe):
    # 1. message map
    entries = []
    va = MSGMAP_FIRST
    while va < MSGMAP_END:
        entries.append(struct.unpack_from("<6I", pe.d, pe.off(va)))
        va += 24
    check(len(entries) == 9, "message map: 9 entries before terminator (found %d)" % len(entries))
    check(pe.bytes_at(MSGMAP_END, 24) == b"\0" * 24, "message map terminator is all zero")
    got = [(e[0], e[5]) for e in entries]
    for msg, handler in EXPECT_MAP:
        check((msg, handler) in got, "map %s -> %#x" % (MSG_NAMES.get(msg, hex(msg)), handler))
    check(all(e[1] == 0 and e[2] == 0 and e[3] == 0 for e in entries[:7]),
          "map entries carry no command ids (code, id, lastid = 0)")

    # 2. dispatcher callers
    # scan .text raw bytes for E8 rel32 whose target is the dispatcher
    text_raw, text_size = pe.sections[0][2], pe.sections[0][1]
    t = pe.d[text_raw:text_raw + text_size]
    target_hits = []
    for i in range(len(t) - 5):
        if t[i] == 0xE8:
            rel = struct.unpack_from("<i", t, i + 1)[0]
            tgt = 0x401000 + i + 5 + rel
            if tgt == DISPATCHER:
                target_hits.append(0x401000 + i)
    check(sorted(target_hits) == sorted(DISPATCH_CALLERS),
          "dispatcher FUN_00499D30 has %d direct callers (expected 7): %s"
          % (len(target_hits), ", ".join("%#x" % a for a in target_hits)))

    # 3. click callback invoke sites
    for ld, call, reg, label in CLICK_SITES:
        regcode = {"ecx": 0x41, "esi": 0x46}[reg]
        check(pe.bytes_at(ld, 3) == bytes([0x8B, regcode, 0x48]),
              "%#x: mov eax,[%s+0x48]" % (ld, reg))
        check(pe.bytes_at(call, 2) == b"\xff\xd0", "%#x: call eax (click callback) — %s" % (call, label))
    for ld, call in OTHER_SITES:
        check(pe.bytes_at(ld, 3) == bytes([0x8B, 0x41, 0x48]) and pe.bytes_at(call, 2) == b"\xff\xd0",
              "%#x: same pattern in another owner (not traced)" % ld)

    # 4. callback stores (imm32 into [reg+0x48])
    for addr, imm, label in STORES:
        b = pe.bytes_at(addr, 7)
        ok = b[0] == 0xC7 and b[2] == 0x48 and struct.unpack_from("<I", b, 3)[0] == imm
        check(ok, "%#x: mov [reg+0x48], %#x — %s" % (addr, imm, label))

    # 5. gate writers
    for addr, val in GATE_WRITES:
        b = pe.bytes_at(addr, 10)
        ok = b[:2] == b"\xC7\x05" and struct.unpack_from("<I", b, 2)[0] == GATE \
            and struct.unpack_from("<I", b, 6)[0] == val
        check(ok, "%#x: DAT_0051A630 = %d" % (addr, val))

    print("all checks passed")


def main(argv):
    args = [a for a in argv if not a.startswith("--")]
    path = args[0] if args else DEFAULT
    with open(path, "rb") as f:
        data = f.read()
    pe = PE(data)
    if "--selfcheck" in argv:
        selfcheck(pe)
        return 0
    print("message map (window class):")
    va = MSGMAP_FIRST
    while va < MSGMAP_END:
        msg, _, _, _, _, pfn = struct.unpack_from("<6I", data, pe.off(va))
        print("  %s -> %#x" % (MSG_NAMES.get(msg, hex(msg)), pfn))
        va += 24
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
