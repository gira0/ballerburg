#!/usr/bin/env python3
"""Every slot of the key table that FUN_0047eef0 writes at 0x21e7200, and the code that reads it (P8.5m).

Prints slot numbers, key names and addresses, never game bytes.
Usage: python3 -I tools_src/key_table.py [--selfcheck] [Ballerburg.exe]
--selfcheck asserts the numbers of notes/P8.5m-original-keys.md.
"""
import importlib.util
import os
import struct
import sys

spec = importlib.util.spec_from_file_location("block", os.path.join(os.path.dirname(os.path.abspath(__file__)), "menu_list_block.py"))
block = importlib.util.module_from_spec(spec)
spec.loader.exec_module(block)

NAMES = {0x08: "Backspace", 0x0D: "Enter", 0x10: "Shift", 0x11: "Ctrl", 0x1B: "Esc", 0x20: "Space", 0x23: "End", 0x24: "Home",
         0x26: "Up", 0x28: "Down", 0x2B: "Execute", 0x6B: "Num+", 0x6D: "Num-", 0x6F: "Num/"}


def key_name(code):
    if code in NAMES:
        return NAMES[code]
    return chr(code) if 0x41 <= code <= 0x5A else block.vk_name(code)


def readers(exe):
    """{slot: addresses of the absolute references to it in .text, outside the writer}."""
    _, start, size, _ = next(s for s in exe.sections if s[0] == ".text")
    code, keys, out = exe.read(start, size), block.default_keys(exe), {}
    for slot in keys:
        needle, pos = struct.pack("<I", block.KEYS + slot), -1
        while (pos := code.find(needle, pos + 1)) >= 0:
            at = start + pos
            if not block.KEY_INIT <= at < block.KEY_INIT_END:
                out.setdefault(slot, []).append(at)
    # The weapon keys are read as [edi + 0x21e7229] with edi 0..7 (0x40f33f).
    for slot in range(0x2A, 0x31):
        out.setdefault(slot, list(out.get(0x29, [])))
    return out


def main():
    args = [a for a in sys.argv[1:] if a != "--selfcheck"]
    exe = block.Exe(args[0] if args else block.DEFAULT)
    keys, refs = block.default_keys(exe), readers(exe)
    if "--selfcheck" in sys.argv:
        unread = sorted(set(keys) - set(refs))
        assert len(keys) == 118, len(keys)
        assert len(unread) == 23, (len(unread), [hex(s) for s in unread])
        expect = {0x01: "Esc", 0x02: "F1", 0x0E: "P", 0x10: "Num+", 0x11: "Num-", 0x12: "R", 0x14: "I", 0x1A: "S", 0x1B: "Enter",
                  0x29: "1", 0x30: "8", 0x3C: "Space", 0x5B: "Home", 0x5C: "End", 0x92: "Shift"}
        got = {s: key_name(keys[s]) for s in expect}
        assert got == expect, got
        assert all(s in refs for s in expect)
        print(f"selfcheck OK: {len(keys)} slots, {len(keys) - len(unread)} read by code, {len(unread)} without a direct reference")
        return
    for slot, code in sorted(keys.items()):
        where = " ".join(f"0x{a:x}" for a in refs.get(slot, []))
        print(f"0x{slot:02x}  {key_name(code):10}  {where or '-'}")


if __name__ == "__main__":
    main()
