#!/usr/bin/env python3
"""Hint speech conditions, collision kinds and ambient sound sources in Ballerburg.exe (P5.6d).

Stdlib only; reads the user's own EXE and embeds no game bytes. Addresses are VAs.

  * FUN_0042a6a0: every speech call, the chapter and level it belongs to (from the four jump
    tables on DAT_02378c76) and the `cmp DAT_02378c54, imm` in front of it.
  * Shot record +0x24: the instructions that set each collision kind (high nibble).
  * Sound indices 0..0x68: which code can load each entry of the file table DAT_0222b808.
  * Level data (needs extracted_out/cpr/Main from tools_src/cpr_extract.py): terrain height of the
    cells whose flag bit 0x80 is set, which gives collision kind 8.

Usage (from the repo root):
  python3 -I tools_src/speech_conditions.py [exe] [--selfcheck] [--manifest PATH]
--selfcheck asserts the numbers in notes/P5.6d-speech-triggers-loops.md.
"""
import json
import os
import re
import struct
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sound_index_writers import (CLASS_DISP, FIRST_CLASS_INDEX, FIRST_KIND, N_KIND, PE,  # noqa: E402
                                 WEAPON_TABLES, byte_stores, play_indices, resolve, speech_calls)

FUNC, FUNC_END = 0x42A6A0, 0x42BBDA
TICK = 0x2378C54
CHAPTER_TABLES = {1: 0x42BBDA, 2: 0x42BBFA, 3: 0x42BC1A, 4: 0x42BC36}
CHAPTER_ENDS = {1: 0x42B066, 2: 0x42B37D, 3: 0x42B56A, 4: 0x42B843}
FILES, N_FILES = 0x222B808, 0x69
EMPTY = {0x04, 0x05, 0x0B, 0x20, 0x28, 0x4D, 0x52}      # no file, notes/P5.6
AIM_TABLES = {"turn": (0x5338CA, 0x4A4884), "load": (0x533C3E, 0x4A4CD7)}
VOLUME = 0x533D28
STAGES = 0x5364C0           # extra stages per campaign level, read at 0x41760a
STAGE_CLIPS = {"K2013", "K2042", "K2052", "K2065", "K3022", "K4012"}
WET_LEVELS, WET_AT_ZERO = 23, 19
# Indices chosen by arithmetic in the code (FUN_004a60c0, FUN_004a5b20, FUN_004a7130, FUN_004a5870,
# random impact replacement in FUN_004a4380); read by hand, see the notes file.
COMPUTED = {
    "nature": {0x53, 0x5B, 0x54, 0x5C, 0x47, 0x48, 0x31, 0x40, 0x5E, 0x2E, 0x5D},
    "spell mixer": {0x37, 0x57, 0x32, 0x3B},
    "building site / earthquake": {0x3E, 0x59},
    "demolition 3D": {0x3D, 0x26},
    "impact random": {0x24, 0x29, 0x2A, 0x2B, 0x21, 0x23, 0x1E},
}
# (va, instruction bytes, meaning) for the writers and readers of the collision kind
KIND_CODE = [
    (0x401C3F, "b800000010", "kind 1: start point already in the ground"),
    (0x40228C, "81c300000010", "kind 1, or 8 when the cell flag has bit 0x80"),
    (0x4028AE, "c7402400000040", "kind 4: left the world"),
    (0x402ED7, "81ca00000020", "kind 2: cell reference | 0x20000000"),
    (0x403858, "81e600000020", "damage routine tests kind 2"),
    (0x40AD16, "f7c2000000c0", "impact handler skips the ground hit for kinds 4 and 8"),
]


def imm_compares(pe, lo, hi):
    """{va: imm} of `cmp dword [DAT_02378c54], imm8/imm32` in the range."""
    code, out = pe.read(lo, hi - lo), {}
    for m in re.finditer(re.escape(b"\x81\x3D" + struct.pack("<I", TICK)) + b"(.{4})", code, re.S):
        out[lo + m.start()] = struct.unpack("<I", m[1])[0]
    for m in re.finditer(re.escape(b"\x83\x3D" + struct.pack("<I", TICK)) + b"(.)", code, re.S):
        out[lo + m.start()] = m[1][0]
    return out


def level_of(pe):
    """[(start, end, chapter, level)] for the cases of the four level switches."""
    out = []
    vas = sorted(CHAPTER_TABLES.values()) + [None]
    for ch, table in CHAPTER_TABLES.items():
        nxt = vas[vas.index(table) + 1]
        n = (nxt - table) // 4 if nxt else 8
        targets = struct.unpack("<%dI" % n, pe.read(table, 4 * n))
        first = 8 - n + 1       # chapter 3 starts at level 2
        starts = sorted(set(targets) | {CHAPTER_ENDS[ch]})
        for i, t in enumerate(targets):
            if t < CHAPTER_ENDS[ch]:
                out.append((t, starts[starts.index(t) + 1], ch, first + i))
    return out


def hints(pe):
    """[(call va, clip, id, chapter or None, level or None, tick threshold or None)]"""
    calls = sorted(resolve(r) for r in speech_calls(pe)[1])
    calls = sorted((r for r in calls if FUNC <= r[4] < FUNC_END), key=lambda r: r[4])
    cmps, cases = imm_compares(pe, FUNC, FUNC_END), level_of(pe)
    out, prev = [], FUNC
    for ident, name, _count, _prio, va in calls:
        case = next((c for c in cases if c[0] <= va < c[1]), None)
        lo = max(prev, case[0]) if case else prev
        near = [v for a, v in sorted(cmps.items()) if lo <= a < va]
        out.append((va, name, ident, case and case[2], case and case[3], near[-1] if near else None))
        prev = va
    return out


def direct_loads(pe):
    """{index: [va]} for mov reg, [DAT_0222b808 + 4*index] with a constant address."""
    out = {}
    for m in re.finditer(rb"(?:\xA1|\x8B[\x05\x0D\x15\x1D\x25\x2D\x35\x3D])(.{4})", pe.text, re.S):
        off = struct.unpack("<I", m[1])[0] - FILES
        if 0 <= off < 4 * N_FILES and off % 4 == 0:
            out.setdefault(off // 4, []).append(pe.text_va + m.start())
    return out


def sources(pe):
    """{source: set of sound indices}"""
    out = {"2D play (FUN_004a7480)": {i for _v, i in play_indices(pe)[1] if i is not None}
           | {v for s in byte_stores(pe).values() for _va, v in s} - {0}}
    tabs = {n: d for n, (d, _r) in WEAPON_TABLES.items()}
    tabs.update({n: d for n, (d, _r) in AIM_TABLES.items()})
    for n, d in tabs.items():
        out["weapon table " + n] = set(pe.read(d + FIRST_KIND, N_KIND)) - {0xFF}
    out["direct load"] = set(direct_loads(pe))
    out.update(COMPUTED)
    return out


def water(manifest):
    """Per level: (level, number of flagged cells, their heights, heights of the other cells).
    Height of a cell = lowest of its 4 corners; up is positive, as in the file."""
    base = os.path.dirname(manifest)
    with open(manifest) as f:
        recs = json.load(f)["records"]
    files = {}
    for r in recs:
        m = re.fullmatch(r"Level\\Level(\d\d)\.(hmm|pln)", r["name"])
        if m and r.get("file"):
            files[int(m[1]), m[2]] = os.path.join(base, r["file"])
    out = []
    for lv in range(28):
        try:
            flags, raw = (open(files[lv, s], "rb").read() for s in ("hmm", "pln"))
        except KeyError:
            continue
        if len(flags) != 0x1000 or len(raw) != 0x10004:
            continue
        h = struct.unpack_from("<16384h", raw, 4)
        wet, dry = [], []
        for i, f in enumerate(flags):
            # flag cell (row, col) of 64 x 64 lies at height corner (row + 32, col + 32), notes/P8.3ba
            row, col = divmod(i, 64)
            c = (row + 32) * 128 + col + 32
            (wet if f & 0x80 else dry).append(min(h[c], h[c + 1], h[c + 128], h[c + 129]))
        wet.sort()
        dry.sort()
        out.append((lv, len(wet), wet, dry))
    return out


def analyse(exe):
    pe = PE(exe)
    return {"pe": pe, "hints": hints(pe), "sources": sources(pe), "direct": direct_loads(pe)}


def report(a):
    print("speech calls in FUN_0042a6a0: %d, with a level: %d" % (
        len(a["hints"]), sum(h[3] is not None for h in a["hints"])))
    for va, name, ident, ch, lv, t in a["hints"]:
        print("0x%x | %3d | %-22s | %s | %s" % (va, ident, name, "%d/%d" % (ch, lv) if ch else "-",
              "" if t is None else "tick 0x%x = %g s" % (t, t / 16)))
    pe = a["pe"]
    print("sound index | volume factor | source")
    for i in range(N_FILES):
        src = [n for n, s in a["sources"].items() if i in s]
        vol = struct.unpack("<f", pe.read(VOLUME + 4 * i, 4))[0]
        print("0x%02x | %.2f | %s" % (i, vol, ", ".join(src) or ("empty slot" if i in EMPTY else "NO SOURCE")))


def report_water(rows):
    print("level | cells with bit 0x80 | their min corner: lowest, median, highest | median of other cells")
    for lv, n, wet, dry in rows:
        print("%02d | %d | %s | %d" % (lv, n, "%d, %d, %d" % (wet[0], wet[n // 2], wet[-1]) if n else "-",
                                       dry[len(dry) // 2] if dry else 0))


def selfcheck(a, rows):
    pe, hs = a["pe"], a["hints"]
    assert len(pe.branches(FUNC, b"\xE8")) == 1 and len(hs) == 72
    lvl = [h for h in hs if h[3]]
    # every campaign clip K<chapter><level>x sits in its own chapter and level case, except K1072,
    # which level 8 of chapter 1 uses a second time
    odd = [h for h in lvl if h[1][:12] != "Kampagne/K%d%d" % (h[3], h[4]) + h[1][11] and
           not h[1].startswith("Kampagne/K%d0%d" % (h[3], h[4]))]
    assert [(h[0], h[1]) for h in odd] == [(0x42B030, "Kampagne/K1072")], odd
    for va, code, _what in KIND_CODE:
        assert pe.read(va, len(code) // 2).hex() == code, hex(va)
    for _d, (disp, va) in AIM_TABLES.items():
        assert struct.unpack("<I", pe.read(va + 2, 4))[0] == disp
    # a clip that needs the second stage (K2013, K2042, ...) belongs to a level that has one
    staged = {(i // 8 + 1, i % 8 + 1) for i, n in enumerate(pe.read(STAGES, 32)) if n}
    assert staged == {(2, 1), (2, 4), (2, 5), (2, 6), (3, 2), (3, 5), (4, 1), (4, 5), (4, 6)}
    assert {(h[3], h[4]) for h in lvl if h[1][-5:] in STAGE_CLIPS} == {(2, 1), (2, 4), (2, 5), (2, 6), (3, 2), (4, 1)}
    # 12 reads of the file table by register plus 11 constant ones: every reader is in a source set
    assert len(re.findall(rb"\x8B[\x04\x0C\x14\x1C\x24\x2C\x34\x3C][\x85\x8D\x95\x9D\xAD\xB5\xBD]"
                          + re.escape(struct.pack("<I", FILES)), pe.text)) == 12
    assert sorted(a["direct"]) == [0x0C, 0x16, 0x36, 0x38, 0x3A, 0x3C, 0x49, 0x55, 0x56, 0x58, 0x5A]
    played = set().union(*a["sources"].values())
    assert [i for i in range(N_FILES) if i not in played | EMPTY] == [0x0A, 0x33, 0x4C, 0x50]
    # class 0xff (index 0x32 and up) is never played through FUN_004a7480
    classes = pe.read(CLASS_DISP + FIRST_CLASS_INDEX, N_FILES - FIRST_CLASS_INDEX)
    silent = {FIRST_CLASS_INDEX + i for i, c in enumerate(classes) if c == 0xFF}
    assert len(silent) == 22 and not silent & a["sources"]["2D play (FUN_004a7480)"]
    if rows is None:
        print("level data not extracted: water check skipped")
        return
    assert len(rows) == 28
    wet = [r for r in rows if r[1]]
    level_zero = [r for r in wet if r[2][len(r[2]) // 2] == 0]
    print("water: %d levels with flagged cells, %d of them with median height 0" % (len(wet), len(level_zero)))
    assert (len(wet), len(level_zero)) == (WET_LEVELS, WET_AT_ZERO)


def main(argv):
    manifest = "extracted_out/cpr/Main/manifest.json"
    if "--manifest" in argv:
        i = argv.index("--manifest")
        manifest = argv[i + 1]
        argv = argv[:i] + argv[i + 2:]
    exe = next((x for x in argv if not x.startswith("--")), "extracted/exe/Ballerburg.exe")
    a = analyse(exe)
    report(a)
    rows = water(manifest) if os.path.exists(manifest) else None
    if rows is not None:
        report_water(rows)
    if "--selfcheck" in argv:
        selfcheck(a, rows)
        print("selfcheck OK")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
