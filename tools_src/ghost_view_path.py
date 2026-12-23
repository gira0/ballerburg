#!/usr/bin/env python3
"""Ghost mode (defeated LAN player becomes a spectator): flag reader to view and input (P6.5b).

Reads Ballerburg.exe with struct only. Two parts:
  1. scan: every reference to the defeat flag 0x2380A1D (side 0) in .text whose loaded value is
     compared with -1 (`movsx r32, [r32+0x2380A1D]` then `cmp r32, -1`).
  2. path: the instructions and jump-table entries that lead from the one reader that opens a
     screen (0x41744C) to the spectator screen 0x10, its mouse handlers, keys and camera.

Prints addresses only, never game bytes.

Usage: python3 -I tools_src/ghost_view_path.py [--selfcheck] [Ballerburg.exe]
--selfcheck asserts the numbers reported in notes/P6.5b-ghost-view-reader.md.
"""
import struct
import sys

BASE = 0x400000
FLAG = 0x2380A1D
SCREEN = 0x239B377      # current screen id
WATCHED = 0x2191EE0     # castle shown in the ghost view
GHOST = 0x10            # screen id

# Readers that compare the flag with -1, and what they do (see the notes file).
MINUS_ONE = {
    0x414EE3: "AI tick: skip defeated sides",
    0x41549D: "AI target step: skip defeated sides",
    0x416668: "defeat check: resolve the round when the side is decided",
    0x41744C: "GHOST: local side defeated, open screen 0x10",
    0x41F7E0: "AI target choice: drop defeated sides from the mask",
    0x41F8C8: "AI target choice: pick a new target when the old one is defeated",
    0x42442F: "weapon update: no action for a defeated owner",
    0x4244F2: "weapon update: no action for a defeated owner",
    0x4248B6: "weapon update: no action for a defeated owner",
    0x4940A3: "result table: no symbol for a defeated side",
}


def u32(v):
    return struct.pack("<I", v)


class Exe:
    def __init__(self, path):
        with open(path, "rb") as f:
            self.d = f.read()
        pe = struct.unpack_from("<I", self.d, 0x3C)[0]
        count, opt = struct.unpack_from("<H", self.d, pe + 6)[0], struct.unpack_from("<H", self.d, pe + 20)[0]
        self.sections = []
        for i in range(count):
            name, vsize, va, size, off = struct.unpack_from("<8sIIII", self.d, pe + 24 + opt + 40 * i)
            self.sections.append((name.rstrip(b"\0").decode("latin1"), va + BASE, size, off))

    def at(self, va, n):
        for _, start, size, off in self.sections:
            if start <= va and va + n <= start + size:
                return self.d[off + va - start:off + va - start + n]
        raise ValueError("address %#x is not in the file" % va)

    def dword(self, va):
        return struct.unpack("<I", self.at(va, 4))[0]

    def text(self):
        _, start, size, off = next(s for s in self.sections if s[0] == ".text")
        return start, self.d[off:off + size]

    def target(self, va):
        """Target of a rel32 call/jmp (E8/E9) or a 0F 8x conditional jump."""
        op = self.at(va, 2)
        skip = 2 if op[0] == 0x0F and op[1] & 0xF0 == 0x80 else 1
        assert skip == 2 or op[0] in (0xE8, 0xE9), hex(va)
        rel = struct.unpack("<i", self.at(va + skip, 4))[0]
        return va + skip + 4 + rel


def scan(exe):
    """Return (all reference offsets, readers compared with -1)."""
    start, text = exe.text()
    refs, minus = [], []
    pos = text.find(u32(FLAG))
    while pos != -1:
        refs.append(start + pos)
        if text[pos - 3:pos - 1] == b"\x0f\xbe" and text[pos - 1] & 0xC0 == 0x80:
            reg = text[pos - 1] >> 3 & 7
            if text[pos + 4:pos + 7] == bytes((0x83, 0xF8 | reg, 0xFF)):
                minus.append(start + pos - 3)
        pos = text.find(u32(FLAG), pos + 1)
    return refs, minus


def path_checks(exe):
    """(description, ok) for every step of the path."""
    at, target = exe.at, exe.target
    keys_next = exe.at(0x41148C, 0x17)      # screen id -> key-group case
    camera = exe.at(0x43D0BC, 0x11)         # screen id - 2 -> camera case
    esc = exe.at(0x411450, 0x16)            # screen id - 1 -> ESC case
    keys = {0x21E7282: (0x47F1A9, 0x21), 0x21E7287: (0x47F1B7, 0x69),
            0x21E7283: (0x47F1B0, 0x22), 0x21E7288: (0x47F1BE, 0x63)}
    out = [
        ("0x414EAE: FUN_004163f0 runs only when tick & 0x1f == 0",
         at(0x414EAE, 3) == b"\x83\xe0\x1f" and target(0x415012) == 0x4163F0),
        ("0x416433: network role 0 stays in the solo branch, else 0x416e11",
         at(0x416433, 7) == b"\x83\x3d" + u32(0x2378C7C) + b"\0" and target(0x41643A) == 0x416E11),
        ("0x41743A: side = local side byte 0x2399881 of the level record",
         at(0x41743A, 6) == b"\x8a\x82" + u32(0x2399881)),
        ("0x41744C: flag[side] == -1", at(0x41744C, 12) == b"\x0f\xbe\x91" + u32(FLAG) + b"\x83\xfa\xff\x75\x16"),
        ("0x41745A: only when the screen is not 0x10 yet",
         at(0x41745A, 10) == b"\xa0" + u32(SCREEN) + b"\x83\xf8\x10\x74\x0a"),
        ("0x417464: open screen 0x10", at(0x417464, 2) == b"\x6a\x10" and target(0x417466) == 0x498CC0),
        ("screen 0x10 case is 0x49912f: watched castle = own index, builder 0x477d50",
         exe.dword(0x499214 + 4 * GHOST) == 0x49912F and at(0x499134, 5) == b"\xa3" + u32(WATCHED)
         and target(0x499139) == 0x477D50),
        ("builder: right-drag handler 0x45e4e0", at(0x477D59, 10) == b"\xc7\x05" + u32(0x2219AF8) + u32(0x45E4E0)),
        ("builder: right-release handler 0x45e650", at(0x477D63, 10) == b"\xc7\x05" + u32(0x2219AF4) + u32(0x45E650)),
        ("builder: left click callback 0x45e4d0 -> next castle 0x486f70",
         at(0x477D9A, 7) == b"\xc7\x40\x48" + u32(0x45E4D0) and target(0x45E4D0) == 0x486F70),
        ("next/previous castle write only the watched index",
         at(0x486F9C, 6) == b"\xa3" + u32(WATCHED) + b"\xc3" and at(0x486F5C, 6) == b"\xa3" + u32(WATCHED) + b"\xc3"),
        ("next/previous castle skip only empty slots (0xff at 0x239992c)",
         at(0x486F8C, 8) == b"\x80\xbc\x90" + u32(0x239992C) + b"\xff"
         and at(0x486F4C, 8) == b"\x80\xbc\x90" + u32(0x239992C) + b"\xff"),
        ("keys: screen 0x10 uses the case at 0x40f458", exe.dword(0x411468 + 4 * keys_next[GHOST]) == 0x40F458),
        ("keys: no other screen uses that case", list(keys_next).count(keys_next[GHOST]) == 1),
        ("keys: previous 0x486f30, next 0x486f70",
         target(0x40F4B4) == 0x486F30 and target(0x40F529) == 0x486F70),
        ("keys: Page Up / numpad 9 and Page Down / numpad 3 are the defaults",
         all(at(va, 7) == b"\xc6\x05" + u32(slot) + bytes((vk,)) for slot, (va, vk) in keys.items())),
        ("keys: the block of command keys is skipped (0x40edbb)",
         at(0x40EDBB, 7) == b"\x80\x3d" + u32(SCREEN) + b"\x10" and target(0x40EDC2) == 0x40F328),
        ("keys: nothing after the camera keys (0x40f8dd)",
         at(0x40F8DD, 7) == b"\x80\x3d" + u32(SCREEN) + b"\x10" and target(0x40F8E4) == 0x411428),
        ("keys: ESC does not leave the screen (case 0x40ed87)", exe.dword(0x411430 + 4 * esc[GHOST - 1]) == 0x40ED87),
        ("camera: screen 0x10 uses the case at 0x43b60a, which reads the watched index",
         exe.dword(0x43D09C + 4 * camera[GHOST - 2]) == 0x43B60A and at(0x43B60A, 5) == b"\xa1" + u32(WATCHED)),
        ("compass: screen 0x10 leaves out the watched castle (0x458e81)", at(0x458E81, 6) == b"\x3b\x3d" + u32(WATCHED)),
    ]
    return out


def main(argv):
    args = [a for a in argv if not a.startswith("--")]
    exe = Exe(args[0] if args else "extracted/exe/Ballerburg.exe")
    refs, minus = scan(exe)
    print("references to %#x in .text: %d; compared with -1: %d" % (FLAG, len(refs), len(minus)))
    for va in minus:
        print("  %#x  %s" % (va, MINUS_ONE.get(va, "?")))
    checks = path_checks(exe)
    for text, ok in checks:
        print("%-4s %s" % ("ok" if ok else "FAIL", text))
    if "--selfcheck" in argv:
        assert len(refs) == 75, len(refs)
        assert minus == sorted(MINUS_ONE), [hex(v) for v in minus]
        assert len(checks) == 21 and all(ok for _, ok in checks)
        print("selfcheck ok")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
