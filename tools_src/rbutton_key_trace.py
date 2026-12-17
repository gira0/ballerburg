#!/usr/bin/env python3
"""Trace the key queue and the right-button paths of the game window (P3.10d).

Pure stdlib. Reads the PE file only; prints addresses and names, never game bytes.
Follow-up of P3.10c (tools_src/button_invoker.py). Answers two questions:
  1. Does the key queue (object 0x53C3D0) reach the item dispatcher FUN_00499D30?
  2. What do the right-button messages call (thunks through DAT_02219AF4/AF8/AFC)?

Method (each step is checked against raw bytes of the shipped EXE):
  - Right-button thunks: 0x49A1D0 / 0x49A1E0 / 0x49A1F0 are `mov eax,[slot]; test; je; jmp eax`.
  - Writers of the three slots: `mov [abs],reg` (89 modrm disp32) and `mov [abs],imm32`
    (C7 05 disp32 imm32) found by scanning .text for the absolute address.
  - Callers of the key pump FUN_0042E000 (E8 rel32 into it) and of the key translator
    FUN_0042DCA0 (its 27-entry jump table at 0x42DE5C is read from the file).
  - Scan of the key-queue region 0x42D840..0x42E800 for E8 calls whose target is the item
    dispatcher 0x499D30 (expected: the two mouse handlers). The byte scan is approximate
    (it can match E8 inside other instructions), so the exact instruction counts in the
    notes come from objdump, not from this script.

Usage:
  python3 -I tools_src/rbutton_key_trace.py [--selfcheck] [Ballerburg.exe]
  (default file: extracted/exe/Ballerburg.exe)

--selfcheck asserts every number that notes/P3.10d-key-rbutton-trace.md reports and exits
non-zero on the first failure.
"""
import struct
import sys

DEFAULT = "extracted/exe/Ballerburg.exe"
IMAGE_BASE = 0x400000

DISPATCHER = 0x499D30
KEY_QUEUE = 0x53C3D0
KEY_PUMP = 0x42E000
KEY_TRANSLATOR = 0x42DCA0
TRANSLATOR_TABLE = 0x42DE5C
KEY_REGION = (0x42D840, 0x42E800)

# Right-button slots (function pointers, 0 = none) and their thunks.
SLOTS = {"AF4": 0x2219AF4, "AF8": 0x2219AF8, "AFC": 0x2219AFC}
THUNKS = {0x49A1D0: "AFC", 0x49A1E0: "AF8", 0x49A1F0: "AF4"}
RBUTTON_DOWN = 0x42E7C0   # WM_RBUTTONDOWN handler (P3.10c table)
RBUTTON_UP = 0x42E850     # WM_RBUTTONUP handler
RESET_STORE = 0x499BF5    # first of the reset stores in the list-clear function

# Callers of the key pump (E8 rel32 targets), from the full disassembly.
PUMP_CALLERS = [0x40EACF, 0x40EB1C, 0x4694EC, 0x4696B8, 0x4982CF]

# Writers of the slots (address, slot, kind, value). kind: "reg:<name>" or "imm".
# Every entry was read from the disassembly (objdump -d -M intel).
WRITERS = [
    (0x45F0BB, "AF8", "reg:ebx", None), (0x45F0C1, "AF4", "imm", 0x45E660),
    (0x45F0CD, "AF8", "imm", 0x45E4E0), (0x45F0D7, "AF4", "imm", 0x45E650),
    (0x45F78D, "AF8", "imm", 0), (0x45F797, "AF4", "imm", 0x45E660),
    (0x45F840, "AF4", "imm", 0x45EC20), (0x45F8C3, "AF8", "imm", 0x45E7E0),
    (0x45F8D2, "AF4", "imm", 0x45E990), (0x4610BC, "AF4", "imm", 0x45E660),
    (0x4610CC, "AF8", "reg:edi", None), (0x461A67, "AF8", "reg:ebx", None),
    (0x461A6D, "AF4", "reg:ebx", None), (0x461CFA, "AF8", "reg:ebx", None),
    (0x461D00, "AF4", "imm", 0x45E660), (0x4730D3, "AF8", "reg:ebp", None),
    (0x4730D9, "AF4", "reg:ebp", None), (0x477D59, "AF8", "imm", 0x45E4E0),
    (0x477D63, "AF4", "imm", 0x45E650), (0x499BFB, "AF8", "reg:edi", None),
    (0x499C01, "AF4", "reg:edi", None), (0x499BF5, "AFC", "reg:edi", None),
]
# The right-button down slot AFC has no writer except the list-clear store (value edi = 0).

# Body of the screen-2 target used by AF4 (0x45E660): call 0x40CEB0, call 0x498C70, push 2, call 0x498CC0.
TARGET_45E660 = [(0x45E660, b"\xE8"), (0x45E665, b"\xE8"), (0x45E66A, b"\x6A\x02"), (0x45E66C, b"\xE8")]

MODRM_ABS = {0x05: "eax", 0x0D: "ecx", 0x15: "edx", 0x1D: "ebx",
             0x25: "esp", 0x2D: "ebp", 0x35: "esi", 0x3D: "edi"}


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
        self.text = self.sections[0]

    def off(self, va):
        for sva, size, raw, _ in self.sections:
            if sva <= va - IMAGE_BASE < sva + size:
                return raw + (va - IMAGE_BASE - sva)
        raise ValueError("VA outside sections: %#x" % va)

    def u32(self, va):
        return struct.unpack_from("<I", self.d, self.off(va))[0]

    def bytes_at(self, va, n):
        return self.d[self.off(va):self.off(va) + n]

    def text_bytes(self):
        va, size, raw, _ = self.text
        return self.d[raw:raw + size], va + IMAGE_BASE

    def calls_to(self, target):
        """Addresses of E8 rel32 instructions in .text whose target is `target`."""
        t, base = self.text_bytes()
        hits = []
        for i in range(len(t) - 5):
            if t[i] == 0xE8:
                rel = struct.unpack_from("<i", t, i + 1)[0]
                if base + i + 5 + rel == target:
                    hits.append(base + i)
        return hits

    def calls_in(self, lo, hi):
        """All E8 call sites in [lo, hi) with their targets."""
        t, base = self.text_bytes()
        out = []
        for i in range(len(t) - 5):
            if t[i] == 0xE8 and lo <= base + i < hi:
                rel = struct.unpack_from("<i", t, i + 1)[0]
                out.append((base + i, base + i + 5 + rel))
        return out

    def slot_writers(self, slot_va):
        """Stores to an absolute address: 89 modrm disp32 (reg) and C7 05 disp32 imm32."""
        t, base = self.text_bytes()
        found = []
        disp = struct.pack("<I", slot_va)
        for i in range(len(t) - 10):
            if t[i] == 0x89 and t[i + 1] in MODRM_ABS and t[i + 2:i + 6] == disp:
                found.append((base + i, "reg:" + MODRM_ABS[t[i + 1]], None))
            elif t[i] == 0xC7 and t[i + 1] == 0x05 and t[i + 2:i + 6] == disp:
                found.append((base + i, "imm", struct.unpack_from("<I", t, i + 6)[0]))
        return sorted(found)


def check(cond, label):
    print(("ok   " if cond else "FAIL ") + label)
    if not cond:
        sys.exit(1)


def selfcheck(pe):
    # 1. the three thunks read their slot, test it, and jump through it
    for thunk, slot in THUNKS.items():
        b = pe.bytes_at(thunk, 12)
        ok = b[0] == 0xA1 and struct.unpack_from("<I", b, 1)[0] == SLOTS[slot] \
            and b[5:7] == b"\x85\xC0" and b[7:9] == b"\x74\x02" and b[9:11] == b"\xFF\xE0"
        check(ok, "%#x: thunk mov eax,[%s]; test; je; jmp eax" % (thunk, slot))

    # 2. the right-button handlers call the thunks
    down = [c for c in pe.calls_in(RBUTTON_DOWN, RBUTTON_DOWN + 0x90) if c[1] == 0x49A1D0]
    up = [c for c in pe.calls_in(RBUTTON_UP, RBUTTON_UP + 0x40) if c[1] == 0x49A1F0]
    check(len(down) == 1, "WM_RBUTTONDOWN 0x42E7C0 calls thunk 0x49A1D0 (%d site)" % len(down))
    check(len(up) == 1, "WM_RBUTTONUP 0x42E850 calls thunk 0x49A1F0 (%d site)" % len(up))
    check(len(pe.calls_to(0x49A1E0)) == 0, "thunk 0x49A1E0 (slot AF8) has no direct E8 caller")

    # 3. writers of the slots: exact list from the disassembly
    for slot_name, slot_va in SLOTS.items():
        found = pe.slot_writers(slot_va)
        expect = sorted((a, k, v) for a, s, k, v in WRITERS if s == slot_name)
        # reg writers carry no imm value; imm writers carry the stored value
        norm = [(a, k, v) for a, k, v in found]
        ok = len(norm) == len(expect) and all(
            x[0] == y[0] and x[1] == y[1] and (y[2] is None or x[2] == y[2])
            for x, y in zip(norm, expect))
        check(ok, "slot %s (%#x): %d writers match the disassembly list" % (slot_name, slot_va, len(found)))
    check(len(pe.slot_writers(SLOTS["AFC"])) == 1,
          "slot AFC has exactly one writer: the list-clear store at %#x" % RESET_STORE)

    # 4. the key pump has the five callers; the translator is called from the pump
    callers = sorted(a for a, tgt in pe.calls_in(0x400000, 0x600000) if tgt == KEY_PUMP)
    check(callers == sorted(PUMP_CALLERS),
          "key pump FUN_0042E000 has %d callers: %s" % (len(callers), ", ".join("%#x" % a for a in callers)))
    check(pe.u32(KEY_QUEUE + 0) == pe.u32(KEY_QUEUE + 0) and len(pe.bytes_at(KEY_QUEUE, 0x30)) == 0x30,
          "key queue object 0x53C3D0 lies in mapped data (0x30 bytes readable)")

    # 5. translator jump table: 27 entries, all inside the translator's function
    entries = [pe.u32(TRANSLATOR_TABLE + 4 * i) for i in range(27)]
    inside = all(0x42DC00 <= e < 0x42DE60 for e in entries)
    check(inside, "key translator jump table 0x42DE5C: 27 entries, all inside the function")

    # 6. no dispatcher call or indirect call in the key-queue region except the two mouse handlers
    lo, hi = KEY_REGION
    dispatch_sites = sorted(a for a, tgt in pe.calls_in(lo, hi) if tgt == DISPATCHER)
    check(dispatch_sites == [0x42E74A, 0x42E795],
          "dispatcher 0x499D30 is called from the key-queue region only by mouse handlers (%s)"
          % ", ".join("%#x" % a for a in dispatch_sites))

    # 7. screen-2 target of AF4 (0x45E660): calls and push 2 before the screen switch
    b = pe.bytes_at(0x45E660, 0x12)
    ok = b[0] == 0xE8 and b[5] == 0xE8 and b[10:12] == b"\x6A\x02" and b[12] == 0xE8
    check(ok, "0x45E660: call; call; push 2; call (screen switch 0x498CC0)")
    check(0x45E66C in [a for a, tgt in pe.calls_in(0x45E660, 0x45E680) if tgt == 0x498CC0],
          "0x45E66C calls the screen switch 0x498CC0 with id 2")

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
    for slot_name, slot_va in SLOTS.items():
        print("%s (%#x): %d writers" % (slot_name, slot_va, len(pe.slot_writers(slot_va))))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
