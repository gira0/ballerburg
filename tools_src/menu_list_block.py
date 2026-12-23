#!/usr/bin/env python3
"""Callers and fields of the weapon-list menu block 0x4861f0-0x486ce5 (P3.15b).

Reads Ballerburg.exe with struct only (no disassembler needed). Prints addresses, key codes
and names we chose, never game bytes. It decodes:
  1. the default key table that FUN_0047eef0 writes to 0x21e7200 (virtual-key code per action slot);
  2. the hotkey sites in FUN_0040e970 that call the block (action slot, button lock, target);
  3. every code reference to the crosshair timer 0x21e7150;
  4. the tables that name the callers: key case per screen (0x41148c / 0x411468), target-screen
     spells (0x482280 / 0x482278) and building type per counter (0x486744 / 0x48672c).

Usage: python3 -I tools_src/menu_list_block.py [--selfcheck] [Ballerburg.exe]
--selfcheck asserts the numbers reported in notes/P3.15b-weapon-list-hotkeys.md.
"""
import struct
import sys

DEFAULT = "extracted/exe/Ballerburg.exe"
KEY_INIT, KEY_INIT_END = 0x47EEF0, 0x47F222
KEYS = 0x21E7200
TIMER = 0x21E7150

# (call site, target, action slots, lock address or None, role)
HOTKEYS = [
    (0x40EE00, 0x486970, (0x02,), 0x5608EC, "castle view (screen 2)"),
    (0x40EE6D, 0x486990, (0x15,), None, "weapon view / previous weapon"),
    (0x40EF07, 0x486990, (0x03, 0x62), None, "weapon view / previous weapon"),
    (0x40EF98, 0x486A30, (0x04, 0x63), None, "weapon view / next weapon"),
    (0x40EFE9, 0x486B50, (0x05,), 0x5608DC, "auto repair (screen 7)"),
    (0x40F043, 0x486BC0, (0x08,), 0x5608D4, "magic menu (page 0x0f)"),
    (0x40F09D, 0x486BA0, (0x09,), 0x5608D8, "research menu (page 0x10)"),
    (0x40F0F7, 0x486AD0, (0x16,), 0x5608E4, "build buildings (page 0x0c)"),
    (0x40F151, 0x486B30, (0x17,), 0x5608E0, "build weapons (page 0x0b)"),
    (0x40F1AB, 0x486C00, (0x18,), 0x5608CC, "support menu (page 0x14)"),
    (0x40F205, 0x486C20, (0x19,), 0x5608C8, "options menu (page 0x01)"),
    (0x40F25F, 0x486BE0, (0x06,), 0x5608D0, "mission text (screen 17)"),
    (0x410B70, 0x4867F0, (0x6F, 0x85), None, "previous opponent (screen 10)"),
    (0x410BEC, 0x486890, (0x70, 0x86), None, "next opponent (screen 10)"),
]
PAGES = {0x486AD0: 0x0C, 0x486B30: 0x0B, 0x486BA0: 0x10, 0x486BC0: 0x0F, 0x486C00: 0x14, 0x486C20: 0x01}
VK = {0x21: "PgUp", 0x22: "PgDn", 0x25: "Left", 0x27: "Right"}


def vk_name(code):
    if 0x60 <= code <= 0x69:
        return f"Num{code - 0x60}"
    if 0x70 <= code <= 0x7B:
        return f"F{code - 0x6F}"
    if 0x30 <= code <= 0x39:
        return chr(code)
    return VK.get(code, f"VK 0x{code:02x}")


class Exe:
    def __init__(self, path):
        with open(path, "rb") as f:
            self.data = f.read()
        pe = struct.unpack_from("<I", self.data, 0x3C)[0]
        count, optsize = struct.unpack_from("<H", self.data, pe + 6)[0], struct.unpack_from("<H", self.data, pe + 20)[0]
        self.base = struct.unpack_from("<I", self.data, pe + 24 + 28)[0]
        self.sections = []
        for i in range(count):
            name, _, va, size, off = struct.unpack_from("<8sIIII", self.data, pe + 24 + optsize + 40 * i)
            self.sections.append((name.rstrip(b"\0").decode(), self.base + va, size, off))

    def read(self, va, size):
        for _, start, length, off in self.sections:
            if start <= va and va + size <= start + length:
                return self.data[off + va - start:off + va - start + size]
        raise ValueError(f"0x{va:x} is not file-backed")

    def u32(self, va):
        return struct.unpack("<I", self.read(va, 4))[0]

    def call_target(self, va):
        code = self.read(va, 5)
        if code[0] != 0xE8:
            raise ValueError(f"no call at 0x{va:x}")
        return (va + 5 + struct.unpack("<i", code[1:])[0]) & 0xFFFFFFFF


def default_keys(exe):
    """Decode the byte stores of FUN_0047eef0 into {slot: virtual-key code}."""
    code, i, regs, keys = exe.read(KEY_INIT, KEY_INIT_END - KEY_INIT), 0, {}, {}
    while i < len(code):
        op = code[i]
        if op in (0x53, 0x57, 0x5F, 0x5B):               # push/pop ebx, edi
            i += 1
        elif op in (0xB9, 0xBF):                         # mov ecx/edi, imm32
            i += 5
        elif code[i:i + 3] == b"\x83\xc8\xff":           # or eax, -1
            i += 3
        elif code[i:i + 2] == b"\xf3\xab":               # rep stosd: table = 0xff
            i += 2
        elif 0xB0 <= op <= 0xB3:                         # mov al/cl/dl/bl, imm8
            regs[op - 0xB0] = code[i + 1]
            i += 2
        else:
            if code[i:i + 2] == b"\xc6\x05":             # mov byte [abs], imm8
                addr, value, size = code[i + 2:i + 6], code[i + 6], 7
            elif op == 0xA2:                             # mov [abs], al
                addr, value, size = code[i + 1:i + 5], regs[0], 5
            elif op == 0x88 and code[i + 1] & 0xC7 == 5:  # mov [abs], reg8
                addr, value, size = code[i + 2:i + 6], regs[code[i + 1] >> 3], 6
            else:
                raise ValueError(f"unexpected code at 0x{KEY_INIT + i:x}")
            keys[struct.unpack("<I", addr)[0] - KEYS] = value
            i += size
    return keys


def check_hotkey(exe, site, target, slots, lock):
    """The call goes to target, and the slot (and lock) is read shortly before it."""
    before = exe.read(site - 0x90, 0x90)
    if exe.call_target(site) != target:
        return False
    if any(struct.pack("<I", KEYS + s) not in before for s in slots):
        return False
    # mov eax,[lock]; test eax,eax; jne (skip the call)
    return lock is None or before[-9:] == b"\xa1" + struct.pack("<I", lock) + b"\x85\xc0\x75" + before[-1:]


def timer_refs(exe):
    """Classify each absolute reference to the timer in .text by its opcode bytes."""
    _, start, size, _ = next(s for s in exe.sections if s[0] == ".text")
    code, needle, refs, pos = exe.read(start, size), struct.pack("<I", TIMER), [], -1
    while (pos := code.find(needle, pos + 1)) >= 0:
        op = code[pos - 2:pos]
        if op == b"\xc7\x05":
            kind = "set %.1f" % struct.unpack_from("<f", code, pos + 4)[0]
        else:
            kind = {b"\xd9\x05": "read", b"\xd9\x1d": "count down"}.get(op, "other")
        refs.append((start + pos - 2, kind))
    return refs


def spell_target_ids(exe):
    return [0x72 + i for i in range(7) if exe.u32(0x482278 + 4 * exe.read(0x482280 + i, 1)[0]) == 0x482149]


def building_counters(exe):
    """Type -> counter index (0x237f4b6 + 2*index) used by the building picker FUN_00486630."""
    out = {}
    for i, case in enumerate(exe.read(0x486744, 11)):
        code = exe.read(exe.u32(0x48672C + 4 * case), 5)
        if code[0] == 0xBA:                              # mov edx, imm32
            out[0x13 + i] = struct.unpack("<I", code[1:])[0]
    return out


def screen_key_case(exe, screen):
    return exe.u32(0x411468 + 4 * exe.read(0x41148C + screen, 1)[0])


def main():
    args = [a for a in sys.argv[1:] if a != "--selfcheck"]
    exe = Exe(args[0] if args else DEFAULT)
    keys, refs = default_keys(exe), timer_refs(exe)
    counts = {}
    for _, kind in refs:
        counts[kind] = counts.get(kind, 0) + 1

    if "--selfcheck" in sys.argv:
        bad = [hex(h[0]) for h in HOTKEYS if not check_hotkey(exe, *h[:4])]
        assert not bad, f"hotkey sites changed: {bad}"
        assert len(keys) == 118, len(keys)
        names = [[vk_name(keys[s]) for s in h[2]] for h in HOTKEYS]
        assert names == [["F1"], ["F2"], ["PgUp", "Num9"], ["PgDn", "Num3"], ["F5"], ["F7"], ["F6"], ["F3"], ["F4"],
                         ["F9"], ["F10"], ["F8"], ["Left", "Num4"], ["Right", "Num6"]], names
        assert [keys[0x29 + i] for i in range(8)] == list(b"12345678")
        for func, page in PAGES.items():
            store = b"\xc6\x05" + struct.pack("<IB", 0x23A383F, page)
            assert store in exe.read(func, 0x50), hex(func)
        assert counts == {"set 5.0": 22, "set -1.0": 3, "set 0.0": 1, "read": 2, "count down": 1}, counts
        assert list(exe.read(0x536480 + 0x34, 2)) == [4, 4]
        assert [screen_key_case(exe, s) for s in (2, 4, 6, 10)] == [0x40F542, 0x40FAD4, 0x410562, 0x410A5C]
        assert spell_target_ids(exe) == [0x72, 0x73, 0x76, 0x77, 0x78]
        assert building_counters(exe) == {0x13: 6, 0x14: 7, 0x1A: 0xC, 0x1B: 0xD, 0x1D: 0x10}
        print(f"selfcheck OK: {len(HOTKEYS)} hotkey sites, {len(keys)} key slots, {len(refs)} timer references")
        return

    print("site      target    default keys  lock      role")
    for site, target, slots, lock, role in HOTKEYS:
        state = "" if check_hotkey(exe, site, target, slots, lock) else "  MISMATCH"
        print(f"0x{site:x}  0x{target:x}  {'/'.join(vk_name(keys[s]) for s in slots):12}  "
              f"{f'0x{lock:x}' if lock else '-':8}  {role}{state}")
    print("\ntimer 0x21e7150:", ", ".join(f"{n}x {k}" for k, n in sorted(counts.items())))
    for addr, kind in refs:
        print(f"  0x{addr:x} {kind}")
    print("\nkey case per screen:", {s: hex(screen_key_case(exe, s)) for s in (2, 4, 6, 10)})
    print("spell ids that open the target screen 10:", [hex(i) for i in spell_target_ids(exe)])
    print("building type -> counter index:", {hex(t): i for t, i in building_counters(exe).items()})


if __name__ == "__main__":
    main()
