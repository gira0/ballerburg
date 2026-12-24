#!/usr/bin/env python3
"""Evidence check for the last 180 game functions without a line of their own in notes/ (P1.10).

EVIDENCE has one line per function: start, end of the searched range (the next function start), then the
items its body must contain: a data address, or "c" plus the address of a function it calls or jumps to.
THUNKS lists the functions that only forward to a renderer export; the export name comes from the
GetProcAddress table (sgl_table_survey.py). The tool also scans the PE for references to each function
and checks the CPU alarm level and the shake map described in notes/P1.10-open-functions.md.

Reads the local EXE only. Prints addresses, export names and counts, no game bytes.

Usage:
  python3 -I tools_src/open_functions_p110.py [extracted/exe/Ballerburg.exe]    references and thunk names
  python3 -I tools_src/open_functions_p110.py --selfcheck
"""
import argparse
import os
import re
import struct
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools_src"))
import sgl_table_survey  # noqa: E402

DEFAULT_EXE = os.path.join(ROOT, "extracted", "exe", "Ballerburg.exe")
NOTES = os.path.join(ROOT, "notes", "P1.10-open-functions.md")
EXPORT = os.path.join(ROOT, "extracted_out", "mfc-split")
BASE = 0x400000

EVIDENCE = """
401360 4013b0 -
4013b0 4013f0 c411ef0
402b40 402f30 23b83c8,23c1ea8,23b43a0
407660 407680 51849e,23a4310
407750 4077d0 51849c,51849e
413af0 413cd0 237f494,237ff00
412cd0 412d10 534e9d,2399b20
412dd0 412e50 534e9e,2378ca8
412f50 412fc0 c412d10,c4494f0
4494f0 449510 c4a8fc0
4305b0 430600 53c6b6,21e71b0
4307a0 430810 5606b8,c430600
430810 430a80 2398518,51a454,c4a1ab0
439400 4395a0 2191e58,218fe50
4390c0 4392f0 218fe20,218fe14,2191e68
43f790 4491d0 23a4314,2229004,c49f950,c49f980,c49fa50
44d0c0 44d3a0 21d6118,2192118
44f2a0 451310 221fd40,237ff02,c4a8e60,c4a8e80
47f470 47f4a0 c480870
480870 480a40 51a67c,52a9b8,c480370
4a02d0 4a0510 239ad40
4a30d0 4a3180 c4b9ea0
49ea10 49eab0 221f2f0,534e80
49f870 49f920 2228ff4,22277e4,22229a0
4a8e60 4a8e80 2378a78
4a8e80 4a8ec0 2378a74
4a8f10 4a8f30 2378a80
4a8f30 4a8f70 2378a7c
4a9b30 4a9bc0 4ee214,237b7e8,c4ac0e0,c4a9530
4aa480 4aa490 4ee228
4ac1e0 4ac1f0 4ee290
418130 4182f0 237f4b0,237f49a,534fac,535189
419af0 41a300 5354d6,53516c,534f88,c406af0
41eef0 41efb0 2380104,237f4ee
41fde0 4202d0 23800d7,534ea4,c422720,c4227a0,c4202d0
42ed20 42ed90 519fc8,519fe0
49a2a0 49a300 2219b74,221d3a8,c49b6c0
49ac70 49acf0 2219b58,2219b94,2219b9e
49aff0 49b060 52f07c,2378c7c,c49af70,c49b6c0
49b060 49b0c0 52f07c,2378c7c,c42ed90
49b710 49b750 2219c82,221d398
49b7e0 49b880 52f084,2219c84,221d398
49c1a0 49c270 221d3a0,534f88,237f428,c49b580
49c890 49c8f0 2219b97,221d37c,c49d9f0,c477f30
477f30 478030 536a50,2399894,2399930
49cb90 49cbd0 221d3b0,221d38c,c49d5b0,c49a300
49df40 49dff0 2219bdc,c47d630,c49b580
49e520 49e550 2380a10,c42d650
49e550 49e880 52f320,52f2ec,52f294,c42ec40
468880 4688b4 21e7154,2219b3c,c466430
4819d0 481a00 52afba,52aac0
454b50 4554a0 51f700,5299c0,53502c,560740
4598c0 459cc0 2399948,2380a1c,c4a1b10
45a340 45a890 5607d8,21e7160,21e7164
45dcc0 45f060 560800,239bd71,c481a00
477db0 477f30 535f70,2191ee0,c458d70
477940 477a10 2191e90,52dcb4,c467350,c4a1fc0
47acd0 47ada0 2191e94,52dcb4,c467350,c4a1fc0
47d140 47d240 218fcfc,218fd2c,2191e98
47db50 47db70 52a188,21e71e8
47db90 47dc20 21e71e8,c4a2720,c4a1e40
47ec10 47ec70 23a3aa2,23a3ac8,23a38a0
490d10 490e00 2219728,221972c,2219724,c467350
491fc0 4920e0 2219728,2219b3c,c468600,c468670
4927d0 492e00 22196ec,2219654,48b340,48b4e0
492e00 492e90 22196ec,51a640,518e34
498c20 498c30 c481a00
498c70 498c90 2219720,c481a00
499b40 499b60 2219b2c
499b60 499bb0 2219b2c,2219b30
4302b0 4302d0 218fd28,430300,c4b925e
47e9e0 47ea60 4ef5ec,4edf80,c4d7bab
471240 471250 53736c
471250 471260 -
473140 473160 -
401000 401030 4ed9bc,c4d1fdc
401050 401070 4ed9bc,c4d1fdc
401030 401050 c401070,c4d2b68
4012b0 4012d0 c401280,c4012a0
40ce40 40ce60 4ed9e8,c42d920,c40ceb0
40ceb0 40cf20 53c408,53be70,53c270
40e900 40e970 53c37c,53c378,53be6c
411660 411780 5190f8,5190ec,5190dc
411780 411860 5190f8,5190f0
411af0 411ce0 5191d8,519264,519200,c411660,c411780
411e90 411ee0 -
499270 499280 -
42d9b0 42da40 51a62c,53c374
42da40 42e000 519fbc,53c50c
473160 473730 52a0c4,51a6f4,51a718
49ede0 49ee60 c49ee60,c40ce40,c40d060
49ee60 49f4a0 52fccc,52fcc4,52fcbc,52fcb4,52f068
4a1990 4a19d0 222b574,222b2c8,222b570
4a8210 4a8220 222ba3c
4a9580 4a95a0 -
4b9fd8 4ba0e0 c4c0dc7,c4cf6b7
42d840 42d860 53c3d0,c42ef00
42ef00 42ef30 -
42ef30 42efc0 c4d2b68
42efc0 42f2c0 c42f710,c42f630,c4d2b3f
42f2c0 42f400 c4d2b68
47dc20 47dc40 -
47dc40 47dc80 c4d2b68
47dc80 47ddc0 4ededc,c47e5e0,c47e4c0
47ddc0 47de70 c47e6c0,c47e8a0
47de70 47df40 c47e8a0,c4cbb10
47df40 47e060 c4cbd3c,c47e4c0
47e060 47e1f0 c4cbd3c,c47e4c0
47e1f0 47e3f0 c4cbd3c,c47e890
47e3f0 47e4a0 -
47e4a0 47e4c0 -
47e4c0 47e5e0 c47e8a0,c4cbb10
47e5e0 47e6c0 c47e8a0
47e6c0 47e710 c4d2b68
47e710 47e7f0 c4cbd3c,c47e8a0
47e7f0 47e890 c47e6c0,c47e8a0
47e890 47e8a0 -
47e8a0 47e8f9 c4d2b3f
47e920 47e9e0 c4d2b68
"""
THUNKS = """
4a19f0 4a1a20 4a1a50 4a1a60 4a1a90 4a1b10 4a1be0 4a1c00 4a1c60 4a1d10 4a1d30 4a1d50 4a1d70 4a1db0
4a1dc0 4a1df0 4a1e10 4a1e40 4a1eb0 4a1f00 4a1f20 4a1f40 4a1f50 4a1fa0 4a1fb0 4a2000 4a2030 4a2060
4a2070 4a20b0 4a20d0 4a20e0 4a20f0 4a2100 4a2130 4a2180 4a21d0 4a21e0 4a2250 4a22d0 4a22e0 4a22f0
4a23b0 4a23c0 4a23e0 4a2410 4a2430 4a2440 4a2450 4a24f0 4a2500 4a2510 4a2550 4a2570 4a2580 4a2590
4a25c0 4a25d0 4a2640 4a2660 4a2720
"""
# Address -> the 32-bit float the shake code uses: units per step, and the divisor of screen state 4.
SHAKE_FLOATS = {0x4EDAAC: 10.0, 0x4EDAC8: 60.0, 0x4EDAB0: 1.0}
HANDICAP = (0x536A50, [2, 3, 4, 5])
REPAIR_PERCENT = (0x5354D6, 0x14, [50, 40, 60])


class Exe:
    def __init__(self, path):
        with open(path, "rb") as fh:
            self.data = fh.read()
        pe = struct.unpack_from("<I", self.data, 0x3C)[0]
        count = struct.unpack_from("<H", self.data, pe + 6)[0]
        table = pe + 24 + struct.unpack_from("<H", self.data, pe + 20)[0]
        self.sections = []
        for i in range(count):
            name = self.data[table + 40 * i:table + 40 * i + 8].rstrip(b"\0").decode()
            _, rva, size, raw = struct.unpack_from("<IIII", self.data, table + 40 * i + 8)
            self.sections.append((name, BASE + rva, size, raw))
        _, self.text, size, raw = next(s for s in self.sections if s[0] == ".text")
        self.code = self.data[raw:raw + size]
        self.branches = {}
        for match in re.finditer(rb"(?=[\xe8\xe9])", self.code[:-4]):
            site = self.text + match.start()
            rel = struct.unpack_from("<i", self.code, match.start() + 1)[0]
            self.branches.setdefault((site + 5 + rel) & 0xFFFFFFFF, []).append(site)

    def read(self, va, size):
        for _, start, length, raw in self.sections:
            if start <= va and va + size <= start + length:
                return self.data[raw + va - start:raw + va - start + size]
        raise ValueError("0x%x is not in the file" % va)

    def pointers(self, value):
        """Addresses of every dword (any alignment) equal to value."""
        hits, needle = [], struct.pack("<I", value)
        for _, start, size, raw in self.sections:
            block = self.data[raw:raw + size]
            hits += [start + m.start() for m in re.finditer(re.escape(needle), block)]
        return hits


def evidence():
    """[(start, end, data addresses, callees)]"""
    rows = []
    for line in EVIDENCE.split("\n"):
        if not line:
            continue
        start, end, items = line.split()
        items = [] if items == "-" else items.split(",")
        rows.append((int(start, 16), int(end, 16), [int(i, 16) for i in items if i[0] != "c"],
                     [int(i[1:], 16) for i in items if i[0] == "c"]))
    return rows


def thunk_names(exe, path):
    """thunk address -> renderer export: the one table slot that its first call or jmp [slot] uses."""
    slots = {r["slot"]: r["name"] for r in sgl_table_survey.load_table(path)}
    names = {}
    for start in (int(a, 16) for a in THUNKS.split()):
        body = exe.read(start, 0x50)
        for match in re.finditer(rb"\xff[\x15\x25](....)", body, re.S):
            slot = struct.unpack("<I", match.group(1))[0]
            if slot in slots:
                names[start] = slots[slot]
                break
    return names


def references(exe, start):
    """(number of direct calls and jumps, number of stored pointers)"""
    return len(exe.branches.get(start, [])), len(exe.pointers(start))


def check_bodies(exe):
    missing = []
    for start, end, data, callees in evidence():
        body = exe.read(start, end - start)
        for value in data:
            if struct.pack("<I", value) not in body:
                missing.append("0x%x does not use 0x%x" % (start, value))
        for callee in callees:
            if not any(start <= site < end for site in exe.branches.get(callee, [])):
                missing.append("0x%x does not call 0x%x" % (start, callee))
    return missing


def check_notes(exe, names):
    """Every function has one table row in the notes, with the right reference counts and export name."""
    with open(NOTES, encoding="utf-8") as fh:
        found = re.findall(r"^\| 0x([0-9a-f]{6}) \| (.+?) \| (\d+) calls?, (\d+) pointers? \|$", fh.read(), re.M)
    rows = {int(a, 16): (role, (int(c), int(p))) for a, role, c, p in found}
    wanted = {row[0] for row in evidence()} | set(names)
    problems = ["row set differs: %s" % ", ".join(hex(a) for a in sorted(wanted ^ set(rows)))] if wanted != set(rows) else []
    if len(found) != len(rows):
        problems.append("a function has two rows")
    for start, (role, refs) in rows.items():
        if refs != references(exe, start):
            problems.append("0x%x: references are %s" % (start, references(exe, start)))
        if start in names and names[start] not in role:
            problems.append("0x%x forwards to %s" % (start, names[start]))
    return problems


def check_findings(exe):
    """Alarm level in the damage routine, repair budget, handicap factors and shake constants."""
    def uses(start, end, value):
        return struct.pack("<I", value) in exe.read(start, end - start)
    problems = []
    for start, end, value, what in (
            (0x404379, 0x4043A4, 0x237F49A, "damage routine reads the alarm level"),
            (0x404379, 0x4043A4, 0x237F498, "damage routine reads the CPU level"),
            (0x415970, 0x415990, 0x237F49A, "planner reads the alarm level"),
            (0x439800, 0x439906, 0x218FE50, "camera code reads the shake map"),
            (0x439350, 0x4393CC, 0x218FE50, "0x439350 adds to the shake map")):
        if not uses(start, end, value):
            problems.append("not found: " + what)
    # cmp al,2 / cmp ebx,0x1d / add edx,edx between the two reads: level 2, palace, double
    if [m.start() for m in re.finditer(rb"\x3c\x02.{4}.*?\x83\xfb\x1d.*?\x03\xd2", exe.read(0x404385, 0x1F), re.S)] == []:
        problems.append("double damage test not found at 0x404387")
    for va, value in SHAKE_FLOATS.items():
        if struct.unpack("<f", exe.read(va, 4))[0] != value:
            problems.append("0x%x is not %s" % (va, value))
    if list(exe.read(HANDICAP[0], 4)) != HANDICAP[1]:
        problems.append("handicap table differs")
    base, stride, percent = REPAIR_PERCENT
    if [exe.read(base + stride * k, 1)[0] for k in range(3)] != percent:
        problems.append("repair percentages differ")
    return problems


def check_coverage():
    """With a local Ghidra export: no game function is left without a line of its own."""
    if not os.path.exists(os.path.join(EXPORT, "functions.tsv")):
        return "coverage not checked (no export in extracted_out/mfc-split)", []
    import coverage_audit
    summary = coverage_audit.build(EXPORT)[0]
    total = summary["game_explained"] + summary["game_mentioned_only"] + summary["game_unexplained"]
    text = "strict coverage %d of %d" % (summary["game_explained_strict"], total)
    return text, [] if summary["game_explained_strict"] == total else [text]


def selfcheck(path):
    exe = Exe(path)
    rows, names = evidence(), thunk_names(exe, path)
    problems = check_bodies(exe) + check_notes(exe, names) + check_findings(exe)
    if len(rows) != 119 or len(names) != 61 or len(THUNKS.split()) != 61:
        problems.append("expected 119 functions and 61 thunks, got %d and %d" % (len(rows), len(names)))
    text, uncovered = check_coverage()
    problems += uncovered
    if problems:
        print("SELFCHECK FAIL:\n  " + "\n  ".join(problems))
        return 1
    items = sum(len(d) + len(c) for _, _, d, c in rows)
    print("selfcheck ok: %d functions, %d body items, %d renderer thunks; %s" % (len(rows), items, len(names), text))
    return 0


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("exe", nargs="?", default=DEFAULT_EXE)
    parser.add_argument("--selfcheck", action="store_true")
    args = parser.parse_args()
    if args.selfcheck:
        return selfcheck(args.exe)
    exe = Exe(args.exe)
    names = thunk_names(exe, args.exe)
    for start in sorted([row[0] for row in evidence()] + list(names)):
        calls, pointers = references(exe, start)
        print("0x%x\t%d calls\t%d pointers\t%s" % (start, calls, pointers, names.get(start, "")))
    return 0


if __name__ == "__main__":
    sys.exit(main())
