#!/usr/bin/env python3
"""Names of all building, weapon and shot ids, and every source an id can come from (P4.22b, P4.6g).

Usage: python3 -I tools_src/last_ids.py [--selfcheck] [EXE [MAIN.CPR]]      (standard library only)

Reads the user's own Ballerburg.exe and Main.cpr. Part 1 pairs each type with the game's name for it: the text
pointer the game reads for type t is 0x535828 + 4 t, that is string t + 8 of ml_phrasen.dat. Part 2 lists what each
caller of the placement function 0x406730 can pass: constants, menu rows, planner tables, the 145 castle lists, and
the ranges the research upgrades change. Part 3 lists the shot types above the last weapon and who writes them.
--selfcheck asserts all of it. Prints short names and counts only.
"""
import json
import os
import re
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import castle_grid_frame as frame  # noqa: E402
import cpr_lz_decode as lz  # noqa: E402
from cpr_lz_chain import decode_chain  # noqa: E402
from removal_callees import Exe  # noqa: E402

ROOT = os.path.join(HERE, "..")
EXE = os.path.join(ROOT, "extracted", "exe", "Ballerburg.exe")
CPR = os.path.join(ROOT, "extracted", "Data", "Main.cpr")
TEXT = (0x401000, 0x4EA000)
PLACE, UPGRADE, LAN_SEND, SET_BUY = 0x406730, 0x4074B0, 0x49B8D0, 0x4860C0
MENU, SLOTS, TEXT_POINTERS = 0x52AAC0, 0x52AFBA, 0x535808
PAGE_BASE = {0x0B: 94, 0x0C: 112}                      # FUN_00484cf0, notes/P4.6j-menu-to-placement.md
UNNAMED = (23, 39, 40, 41, 42)
OPEN = (14,) + UNNAMED + (54, 55, 56, 57)              # 53 has a source
# Callers of 0x406730: address of the call -> where its type argument comes from.
CALLERS = {0x4068E2: "itself, 0x1f or 0x20", 0x40A062: "gold transfer, 0x35", 0x40B9C9: "crater spell, 0x10",
           0x41AA89: "computer, weapon", 0x41C655: "computer, economy", 0x41EE8C: "computer, wall or tower",
           0x45EAE9: "buy byte 0x239bd72", 0x480E04: "castle list at the start", 0x486195: "buy byte 0x239bd72"}
UPGRADES = {(0, 5): 6, (12, 12): 1, (0x22, 0x22): 2, (0x23, 0x23): 2, (0x2B, 0x2B): 1, (0x2E, 0x2E): 1, (0x33, 0x33): -3}
# Placement end, wall of a researched kind, upgrade, weapon placement end, record cleared, wall shape, LAN copy of an equal word.
WRITERS = [0x40817F, 0x4086D4, 0x40870B, 0x408EC5, 0x409847, 0x4099CE, 0x4133BD, 0x42D505, 0x42D53D, 0x49A904, 0x49A991]
ROW_TABLES = (0x5353E0, 0x535480)                      # the planner's economy and weapon rows, three kinds each
SHOTS = {0x14: ("crater explodes", 0x405F43), 0x15: ("Eishauch", 0x40C38C), 0x16: ("Munitionsfabrik explodes", 0x405E98),
         0x17: ("Zeppelin bomb", 0x407D3F), 0x18: ("rocket splinter", 0x40A628)}


def strings(data, text, pointers):
    blob, table = decode_chain(data, text)[0], lz.decode_entry(data, pointers)[0]
    return [blob[o:blob.index(0, o)].decode("cp1252") for o in struct.unpack("<%dI" % (len(table) // 4), table)]


def callers(code, target):
    """Every direct call or jump to `target`, tried at each byte of the code section."""
    at = (m.start() for m in re.finditer(rb"[\xe8\xe9]", code[:-4]))
    return [TEXT[0] + i for i in at if TEXT[0] + i + 5 + struct.unpack_from("<i", code, i + 1)[0] == target]


def constants(exe, start, end, pattern):
    """Last byte group of each match of a store with an immediate value between two addresses."""
    return {int.from_bytes(m.group(1), "little") for m in re.finditer(pattern, exe.read(start, end - start), re.S)}


def menu_ids(exe):
    ids = {}
    for page, base in PAGE_BASE.items():
        slots = struct.unpack("<%dH" % 40, exe.read(SLOTS + 2 * base, 80))
        rows = [exe.read(MENU + 4 * k, 4) for k in slots[:next(i for i, k in enumerate(slots) if k >= 512)]]
        ids[page] = [r[2] for r in rows if r[0] == 2]
    return ids


def sources(exe, cpr):
    out = {"constants": {0x10, 0x1F, 0x20, 0x35}}
    menu = menu_ids(exe)
    out["menu"] = {i for ids in menu.values() for i in ids}
    rows = exe.read(ROW_TABLES[0], ROW_TABLES[1] - ROW_TABLES[0])
    out["computer, tables"] = set(rows) - {0}
    # mov byte [ebp-0xa], imm in 0x41aaa0; mov byte [ebp-0x316], imm in 0x41c6a0 (0xff = nothing chosen)
    out["computer, constants"] = (constants(exe, 0x41AAA0, 0x41AFBF, rb"\xc6\x45\xf6(.)")
                                  | constants(exe, 0x41C6A0, 0x41EE9D, rb"\xc6\x85\xea\xfc\xff\xff(.)")) - {0xFF}
    lists, records = frame.load_archive(cpr)
    lists = {i: words for i, words in lists.items() if words}
    out["castle lists"] = {w["op"] for words in lists.values() for w in words}
    # mov esi, imm32 in the rewrite of the start list for free play, 0x480e50
    out["free play start"] = constants(exe, 0x481174, 0x48192F, rb"\xbe(.\x00\x00\x00)")
    placed = set().union(*out.values())
    # 0x42d53d gives a wall the shape for its neighbours: a byte of 16 pairs, plus 6 for a large one.
    shapes = set(exe.read(0x519274, 32)[::2])
    out["wall shapes"] = shapes | {t + 6 for t in shapes}
    out["upgrades"] = {t + step for (low, high), step in UPGRADES.items() for t in placed if low <= t <= high}
    return out, menu, lists, records


def record_writers(code):
    """Stores of a register into the type word of a building (0x237f4ee) or weapon (0x237ff02) record."""
    words = b"|".join(re.escape(struct.pack("<I", a)) for a in (0x237F4EE, 0x237FF02))
    store = rb"\x66\x89(?:[\x80-\xbf]|[\x80-\xbf].)(?:" + words + rb")"
    return sorted(TEXT[0] + m.start() for m in re.finditer(store, code, re.S))


def upgrade_calls(exe):
    """(from, to) pushed before each of the calls of 0x4074b0 that end a research, or set up level 8-x."""
    code = exe.read(0x409CF0, 0x409E13 - 0x409CF0) + exe.read(0x4A13EA, 13)
    pairs = {(m[2][0], m[1][0]) for m in re.findall(rb"(\x6a(.)\x6a(.))", code, re.S)}
    return {p for p in pairs if p[0] in {low for low, _ in UPGRADES}}


def main(argv):
    check = "--selfcheck" in argv
    paths = [a for a in argv if not a.startswith("--")]
    exe_path, cpr = (paths + [EXE, CPR][len(paths):])[:2]
    exe = Exe(exe_path)
    with open(cpr, "rb") as f:
        data = f.read()
    phrases, tips = strings(data, 0x1020, 0x9840), strings(data, 0x9EE0, 0xC860)
    names = {t: phrases[t + 8] for t in range(58)}
    code = exe.read(TEXT[0], TEXT[1] - TEXT[0])
    src, menu, lists, records = sources(exe, cpr)
    produced = set().union(*src.values())
    cost = struct.unpack("<58h", exe.read(0x534F88, 116))
    print("id  cost  name                sources")
    for t, name in names.items():
        print("%2d  %4d  %-18s  %s" % (t, cost[t], name, ", ".join(k for k, ids in src.items() if t in ids) or "none"))
    print("no source:", sorted(set(range(54)) - produced))
    entries = [(k, *exe.read(MENU + 4 * k, 4)) for k in range(512)]
    slots = struct.unpack("<%dH" % 280, exe.read(SLOTS, 560))
    leftovers = {e[3]: (hex(e[0]), tips[2 * e[0]], e[0] in slots) for e in entries if e[1] == 2 and e[3] in (53, 55, 56, 57)}
    print("menu entries that sell nothing:", leftovers)
    full = [r for r in records.values() if len(r) >= 0x144]
    # Permission masks per castle: buildings at +0x134 (bit = type), weapons at +0xcc (bit = type - 0x22).
    def allowed(t):
        at, bit = (0x134, t) if t < 0x22 else (0xCC, t - 0x22)
        return sum(struct.unpack_from("<I", r, at + 4 * p)[0] >> bit & 1 for r in full for p in range(4))
    allow = {t: allowed(t) for t in (14,) + UNNAMED}
    print("castles that a level record lets have them, of %d:" % (4 * len(full)), allow)
    for t, (what, at) in SHOTS.items():
        print("shot type %#x (id %d): %s, %#x" % (t, t + 0x22, what, at))
    goals = sum(struct.unpack_from("<8H", r, 0x112)[i] >> 5 & 1 for r in full for i in range(8))
    print("level goals that name type 23:", goals)
    if not check:
        return 0

    assert callers(code, PLACE) == sorted(CALLERS), callers(code, PLACE)
    assert (len(callers(code, UPGRADE)), callers(code, LAN_SEND), callers(code, SET_BUY)) == (5, [0x40680E], [0x481EA8, 0x481EC6])
    whole = exe.data
    assert all(struct.pack("<I", f) not in whole for f in (PLACE, UPGRADE, LAN_SEND, SET_BUY)), "a pointer to a source"
    # The type argument of the three callers with a constant, and the two of the platforms below a weapon.
    assert (exe.read(0x40A05F, 2), exe.read(0x40B9C4, 2)) == (b"\x6a\x35", b"\x6a\x10")
    assert (exe.read(0x406885, 2), exe.read(0x4068DF, 2)) == (b"\x6a\x1f", b"\x6a\x20")
    # Writers of the buy byte: mov [0x239bd72], bl in 0x4860c0 and the reset; no other store with its address.
    buy = struct.pack("<I", 0x239BD72)
    stores = [TEXT[0] + m.start() for op in (rb"\xa2", rb"[\x88\xc6][\x05\x0d\x15\x1d\x25\x2d\x35\x3d]")
              for m in re.finditer(op + re.escape(buy), code)]
    assert sorted(stores) == [0x481995, 0x4860CC], [hex(a) for a in stores]
    # 0x457029 and 0x45737b read the name of a building and of a weapon by its type.
    pointer = struct.pack("<I", TEXT_POINTERS + 4 * 8)
    assert exe.read(0x457029, 7)[3:] == pointer and exe.read(0x45737B, 7)[3:] == pointer
    assert (names[14], names[30], names[53]) == ("Riesiger Turm", "Trampolin", "Geldballon")
    assert [t for t, n in names.items() if n == "-"] == [16, 23, 39, 40, 41, 42, 54, 55, 56, 57]
    assert (len(menu[0x0B]), len(menu[0x0C])) == (16, 15), menu
    assert len(lists) == 145
    # Seven castles have the mask 0xffffff, "every weapon"; still no menu row, table or list has 39 to 42.
    assert goals == 0
    assert allow == {14: 0, 23: 0, 39: 7, 40: 7, 41: 7, 42: 7}, allow
    assert not produced & set(OPEN), produced & set(OPEN)
    assert sorted(set(range(54)) - produced) == [14, 23, 30, 33, 39, 40, 41, 42], sorted(set(range(54)) - produced)
    assert record_writers(code) == WRITERS, [hex(a) for a in record_writers(code)]
    want = {(low, low + step) if low != 0 else (0, 6) for (low, _), step in UPGRADES.items()}
    got = upgrade_calls(exe)
    assert got - {(12, 13)} == want - {(12, 13)}, (got, want)
    assert leftovers == {55: ("0xbd", "Windfahne", False), 56: ("0xbe", "Fernrohr", False),
                         57: ("0xbf", "Alarmsirene", False), 53: ("0xc0", "Trampolin", True)}, leftovers
    word = {0x14: exe.read(0x405F43, 5) == b"\xb8\x14\0\0\0" and exe.read(0x405F63, 3) == b"\x66\x89\x86"}
    for t, (_, at) in SHOTS.items():                    # mov word [reg + 0x23a4314], imm16
        if t not in word:
            word[t] = exe.read(at, 9)[3:] == struct.pack("<IH", 0x23A4314, t)
    assert all(word.values()), word
    with open(os.path.join(HERE, "golden", "cpu_planner.json"), encoding="utf-8") as f:
        ordered = {v["want"]["order"][1] for v in json.load(f)["vectors"] if (v["want"].get("order") or [0])[0] == PLACE}
    assert ordered <= src["computer, tables"] | src["computer, constants"], ordered    # the emulated planner agrees
    print("selfcheck ok: 9 callers of 0x406730, %d castle lists; ids 14, 23 and 39 to 42 have no source" % len(lists))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
