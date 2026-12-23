#!/usr/bin/env python3
"""Who chooses a sound index or a speech clip in Ballerburg.exe (P5.6c).

Stdlib only; reads the user's own EXE and embeds no game bytes. Addresses are VAs.

  * Control records: allocator FUN_00499af0 writes the hover sound (+0x38) and click sound
    (+0x39); the other stores to these two bytes are found by a byte scan for
    `mov byte [reg+0x38/0x39], imm8` (C6 /0, mod 01, no SIB).
  * FUN_004a7480(index): every call site, with the constant index it pushes.
  * Byte tables 0x533c88..0x533d22: five weapon tables of 20 entries (cost id 0x22..0x35) and
    the 2D channel class table (index 0x32..0x68).
  * FUN_0042bc60(id, name, variants, priority): every call site and its arguments.

Usage (from the repo root):
  python3 -I tools_src/sound_index_writers.py [exe] [--selfcheck | --speech | --tables]
--selfcheck asserts the counts in notes/P5.6c-sound-index-writers.md, and that each speech clip
named by a call exists in extracted/Sound/Speech.
"""
import os
import re
import struct
import sys
from collections import Counter

PLAY = 0x4A7480
SPEECH = 0x42BC60
ALLOC = 0x499AF0
N_KIND = 20
FIRST_KIND = 0x22
# name -> displacement used by the reading instruction, VA of that instruction
WEAPON_TABLES = {
    "launch": (0x533C66, 0x4A41DF),
    "flight": (0x533C7A, 0x4A7CB7),
    "impact_other": (0x533C8E, 0x4A46C0),
    "impact_2": (0x533CA2, 0x4A4653),
    "impact_8": (0x533CB6, 0x4A44BB),
}
CLASS_DISP, CLASS_READER = 0x533CBA, 0x4A7496
FIRST_CLASS_INDEX, LAST_CLASS_INDEX = 0x32, 0x68
LEVELS = 0x536A58
# name -> (first switch value, number of values, byte map VA or None, jump table VA, end VA)
SWITCHES = {
    "weapon, enemy (0x42c220)": (0x22, 19, 0x42C543, 0x42C517, 0x42C399),
    "weapon, own (0x42c220)": (0x22, 19, 0x42C586, 0x42C556, 0x42C513),
    "building, enemy (0x42c5a0)": (0x0F, 14, None, 0x42C8E5, 0x42C77C),
    "building, own (0x42c5a0)": (0x0F, 14, None, 0x42C91D, 0x42C8E1),
    "order, own (0x409310)": (0x26, 15, 0x4095B8, 0x4095A0, 0x4093D5),
    "order, enemy (0x409310)": (0x23, 18, 0x4095F0, 0x4095C8, 0x4094DA),
    "spell, first switch (0x40aed0)": (0x6E, 16, None, 0x40BA38, 0x40B034),
    "spell, second switch (0x40aed0)": (0x6E, 16, None, 0x40BA78, 0x40B440),
    "level start, 8*(campaign-1)+level-1 (0x4554a0)": (0, 32, None, 0x455980, 0x455974),
}
N_SPEECH_IDS = 499      # id + variant + 0x84 must stay below 0x277


class PE:
    def __init__(self, path):
        with open(path, "rb") as f:
            d = self.d = f.read()
        pe = struct.unpack_from("<I", d, 0x3C)[0]
        if d[:2] != b"MZ" or d[pe:pe + 4] != b"PE\0\0":
            raise ValueError("not a PE file")
        nsec, optsz = struct.unpack_from("<H12xH", d, pe + 6)
        self.base = struct.unpack_from("<I", d, pe + 24 + 28)[0]
        self.secs = []
        for i in range(nsec):
            name, vsize, va, rsize, raw = struct.unpack_from("<8sIIII", d, pe + 24 + optsz + 40 * i)
            self.secs.append((name.rstrip(b"\0").decode(), self.base + va, min(vsize, rsize), raw))
        _n, self.text_va, size, raw = next(s for s in self.secs if s[0] == ".text")
        self.text = d[raw:raw + size]

    def read(self, va, n):
        for _name, sva, size, raw in self.secs:
            if sva <= va and va + n <= sva + size:
                return self.d[raw + va - sva:raw + va - sva + n]
        raise ValueError("VA 0x%x is not file-backed" % va)

    def cstr(self, va):
        out = b""
        while not out.endswith(b"\0"):
            out += self.read(va + len(out), 1)
        return out[:-1].decode("cp1252")

    def branches(self, target, opcodes):
        """VAs of rel8/rel32 branches with one of the opcodes that go to target."""
        out = []
        for m in re.finditer(b"[" + re.escape(bytes(opcodes)) + b"]", self.text):
            o = m.start()
            fmt, size = ("<b", 2) if self.text[o] == 0xEB else ("<i", 5)
            if o + size > len(self.text):
                continue
            rel = struct.unpack_from(fmt, self.text, o + 1)[0]
            if self.text_va + o + size + rel == target:
                out.append(self.text_va + o)
        return out


def byte_stores(pe):
    """{0x38: [(va, imm)], 0x39: [...]} for mov byte [reg+disp8], imm8."""
    out = {0x38: [], 0x39: []}
    for m in re.finditer(rb"\xC6[\x40-\x43\x45-\x47]([\x38\x39])(.)", pe.text, re.S):
        out[m[1][0]].append((pe.text_va + m.start(), m[2][0]))
    return out


def arg_sites(pe, func):
    """Call sites of func plus the `jmp` sites that share a call (args pushed before the jmp)."""
    calls = pe.branches(func, b"\xE8")
    return calls, sorted(calls + [j for c in calls for j in pe.branches(c, b"\xEB\xE9")])


def play_indices(pe):
    """[(va, constant index or None)] for each way into a FUN_004a7480 call."""
    calls, sites = arg_sites(pe, PLAY)
    # stores to globals that the compiler puts between the push and the call
    gap = rb"(?:[\x88\x89][\x05\x0D\x15\x1D\x25\x2D\x35\x3D\x80-\xBF].{4}|\xA2.{4}|\xC7\x05.{8}|\xC6\x05.{5})*"
    pat = re.compile(rb"\x6A(.)" + gap + rb"$", re.S)
    out = []
    for va in sites:
        m = pat.search(pe.read(va - 32, 32))
        out.append((va, m[1][0] if m else None))
    return calls, out


def speech_calls(pe):
    """[(id, name, variants, priority or register name, va)] for each way into FUN_0042bc60."""
    calls, sites = arg_sites(pe, SPEECH)
    # the compiler sometimes schedules `mov [reg+disp32], reg` or `sub reg, reg` between the pushes
    gap = rb"(?:\x89[\x80-\xBF].{4}|\x2B[\xC0-\xFF])*"
    reg_or_imm8 = rb"(?:\x6A(.)|([\x50-\x57]))"
    pat = re.compile(reg_or_imm8 + gap + reg_or_imm8 + gap + rb"\x68(.{4})" + gap
                     + rb"(?:\x6A(.)|\x68(.{4}))" + gap + rb"$", re.S)
    regs = "eax ecx edx ebx esp ebp esi edi".split()
    out = []
    for va in sites:
        m = pat.search(pe.read(va - 32, 32))
        if not m:
            raise ValueError("arguments of the speech call at 0x%x not constant" % va)
        prio = m[1][0] if m[1] else regs[m[2][0] - 0x50]
        count = m[3][0] if m[3] else regs[m[4][0] - 0x50]
        ident = m[6][0] if m[6] else struct.unpack("<I", m[7])[0]
        out.append((ident, pe.cstr(struct.unpack("<I", m[5])[0]), count, prio, va))
    return calls, sorted(out, key=lambda r: (r[0], r[4]))


def resolve(row):
    """Register arguments are always esi: 1 as a count, 3 as a priority (compared before the push)."""
    ident, name, count, prio, va = row
    return ident, name, 1 if count == "esi" else count, 3 if prio == "esi" else prio, va


def dispatch(pe, speech):
    """{switch name: {value: [speech rows reached from that case]}}"""
    out = {}
    for name, (first, count, bmap, jump, end) in SWITCHES.items():
        cases = list(pe.read(bmap, count)) if bmap else list(range(count))
        targets = struct.unpack("<%dI" % (max(cases) + 1), pe.read(jump, 4 * (max(cases) + 1)))
        bounds = sorted(set(targets) | {end})
        rows = out[name] = {}
        for i, c in enumerate(cases):
            start = targets[c]
            stop = next((b for b in bounds if b > start), start)
            rows[first + i] = [r for r in speech if start <= r[4] < stop]
    return out


def tables(pe):
    out = {n: pe.read(disp + FIRST_KIND, N_KIND) for n, (disp, _r) in WEAPON_TABLES.items()}
    n = LAST_CLASS_INDEX - FIRST_CLASS_INDEX + 1
    return out, pe.read(CLASS_DISP + FIRST_CLASS_INDEX, n)


def speech_files(exe):
    root = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(exe))), "Sound", "Speech")
    out = set()
    for cur, _dirs, names in os.walk(root):
        rel = os.path.relpath(cur, root).replace(os.sep, "/")
        if rel != ".":      # the files in the root are the tutorial/menu clips of FUN_004658b0
            out |= {(rel + "/" + n).lower() for n in names if n.lower().endswith(".mp3")}
    return out


def clips(rows):
    return {("%s%d.mp3" % (r[1], v + 1)).lower() for r in rows for v in range(r[2])}


def analyse(exe):
    pe = PE(exe)
    calls, play = play_indices(pe)
    scalls, speech = speech_calls(pe)
    weapon, classes = tables(pe)
    return {"pe": pe, "stores": byte_stores(pe), "play_calls": calls, "play": play,
            "speech_calls": scalls, "speech_raw": speech, "speech": [resolve(r) for r in speech],
            "weapon": weapon, "classes": classes, "files": speech_files(exe),
            "alloc": pe.branches(ALLOC, b"\xE8")}


def summary(a):
    print("allocator calls: %d" % len(a["alloc"]))
    for off, what in ((0x38, "hover"), (0x39, "click")):
        c = Counter(v for _va, v in a["stores"][off])
        print("+0x%x %s stores: %d  " % (off, what, len(a["stores"][off]))
              + " ".join("0x%02x:%d" % kv for kv in sorted(c.items())))
    print("play calls: %d, constant indices: %s, variable at %s" % (
        len(a["play_calls"]), " ".join("0x%02x" % i for i in sorted({i for _v, i in a["play"] if i is not None})),
        " ".join("0x%x" % v for v, i in a["play"] if i is None)))
    ids = {r[0] + v for r in a["speech"] for v in range(r[2])}
    want = clips(a["speech"])
    print("speech calls: %d, argument sets: %d, events: %d, ids covered: %d of %d" % (
        len(a["speech_calls"]), len(a["speech"]), len({r[0] for r in a["speech"]}), len(ids), N_SPEECH_IDS))
    print("clips named: %d, missing on disk: %d, on disk but never named: %d of %d" % (
        len(want), len(want - a["files"]), len(a["files"] - want), len(a["files"])))


def print_tables(a):
    print("cost id  " + "  ".join(a["weapon"]))
    for k in range(N_KIND):
        print("0x%02x     " % (FIRST_KIND + k) + "  ".join("0x%02x" % t[k] for t in a["weapon"].values()))
    print("channel class per index:")
    print(" ".join("%02x:%02x" % (FIRST_CLASS_INDEX + i, c) for i, c in enumerate(a["classes"])))


def print_speech(a):
    print("id | name | variants | priority | level | call sites")
    rows = {}
    for r in a["speech"]:
        rows.setdefault(r[:4], []).append("0x%x" % r[4])
    for (i, name, n, prio), vas in sorted(rows.items()):
        print("%d | %s | %d | %d | %d | %s" % (i, name, n, prio, a["pe"].read(LEVELS + i, 1)[0], " ".join(vas)))
    print("on disk, never named: " + " ".join(sorted(a["files"] - clips(a["speech"]))))


def print_dispatch(a):
    for name, rows in dispatch(a["pe"], a["speech"]).items():
        print("%s: %s" % (name, " ".join("0x%02x:%s" % (v, "/".join(r[1].split("/")[1] for r in rs) or "-")
                                          for v, rs in rows.items())))


def selfcheck(a):
    pe, stores = a["pe"], a["stores"]
    assert len(a["alloc"]) == 281
    # the allocator's defaults: hover 0x42 / click 0x44, or 0x45 / 0x46 when DAT_0239b377 == 9
    assert [v for va, v in stores[0x38] if ALLOC <= va < ALLOC + 0x50] == [0x45, 0x42]
    assert [v for va, v in stores[0x39] if ALLOC <= va < ALLOC + 0x50] == [0x46, 0x44]
    assert Counter(v for _va, v in stores[0x38]) == {0x42: 15, 0x45: 1}
    assert Counter(v for _va, v in stores[0x39]) == {0: 10, 0x44: 15, 0x46: 1, 0x4A: 5, 0x4B: 2, 0x4F: 5, 0x51: 4}

    for disp, va in list(WEAPON_TABLES.values()) + [(CLASS_DISP, CLASS_READER)]:
        assert struct.unpack("<I", pe.read(va + 2, 4))[0] == disp, hex(va)
    starts = [disp + FIRST_KIND for disp, _r in WEAPON_TABLES.values()] + [CLASS_DISP + FIRST_CLASS_INDEX]
    assert [y - x for x, y in zip(starts, starts[1:])] == [N_KIND] * 5      # no gap, no overlap

    assert len(a["play_calls"]) == 27
    assert [va for va, i in a["play"] if i is None] == [0x499E54, 0x49A19B]
    played = {i for _va, i in a["play"] if i is not None}
    played |= {v for off in stores for _va, v in stores[off]} - {0}     # index 0 returns at once
    assert sorted(played) == [0x34, 0x35, 0x39, 0x3D, 0x3F, 0x41, 0x42, 0x43, 0x44, 0x45, 0x46, 0x4A, 0x4B,
                              0x4E, 0x4F, 0x51] + list(range(0x5F, 0x69))
    assert {a["classes"][i - FIRST_CLASS_INDEX] for i in played} == {3, 6, 8}

    sp = a["speech"]
    assert (len(a["speech_calls"]), len(sp), len({r[0] for r in sp})) == (175, 226, 218)
    assert len({r[:4] for r in sp}) == 218      # one name, count and priority per event id
    ids = [r[0] + v for r in {r[:4] for r in sp} for v in range(r[2])]
    assert len(ids) == len(set(ids)) == 488 and max(ids) < N_SPEECH_IDS     # events do not overlap
    want = clips(sp)
    assert len(want) == 488 and len(a["files"]) == 503 and want <= a["files"]
    d = dispatch(pe, sp)
    levels = d["level start, 8*(campaign-1)+level-1 (0x4554a0)"]
    assert all([r[1] for r in rows] == ["Kampagne/K%d0%d0" % (i // 8 + 1, i % 8 + 1)] for i, rows in levels.items())
    print("selfcheck OK")


def main(argv):
    flags = {x for x in argv if x.startswith("--")}
    if flags - {"--selfcheck", "--speech", "--tables"}:
        print(__doc__)
        return 2
    exe = next((x for x in argv if not x.startswith("--")), "extracted/exe/Ballerburg.exe")
    a = analyse(exe)
    summary(a)
    if "--tables" in flags:
        print_tables(a)
    if "--speech" in flags:
        print_speech(a)
        print_dispatch(a)
    if "--selfcheck" in flags:
        selfcheck(a)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
