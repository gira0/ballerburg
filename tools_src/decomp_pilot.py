#!/usr/bin/env python3
"""Pilot check of a C reconstruction against the emulated original (C pilot, see docs/decompile-instructions.md).

Usage: python3 -I tools_src/decomp_pilot.py [--selfcheck] [EXE]     (needs `pip install unicorn`, gcc)

The C source is extracted_out/pilot/c/pilot.c (game-derived, gitignored, never committed). This script
builds it into a shared library and runs the same vectors twice:
  1. the original code in the emulator (tools_src/state_vectors.py Machine, made-up inputs);
  2. the C functions on a flat arena, loaded with the emulator's memory at the start of each vector.
Then it compares the return value and every byte of the listed memory ranges after the call.
Counts only; no game bytes are printed or stored. Inputs are made up (seeded), as in state_vectors.py.

Bug grids: the three hand-made grids of state_vectors.bug_cases run as scatter vectors too (their bug paths).
Ten functions: 0x486cf0, 0x486d30, 0x4210e0, 0x4180a0, 0x411ef0, 0x4013b0, 0x401360, 0x401540 (through
0x4013f0 only), 0x44d0c0 (through 0x4013f0 only), 0x4013f0.
"""
import ctypes
import importlib.util
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
PILOT = os.path.join(ROOT, "extracted_out", "pilot")
ARENA_SIZE = 0x2700000


def load(name):
    spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, name + ".py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


sv = load("state_vectors")
rc = sv.rc
ref = sv.ref
STRIDE = sv.STRIDE
TAX_BASE = sv.TAX

STATE_RANGES = [(0x2378C00, 0x400), (0x237F400, 4 * STRIDE), (0x536500, 0x200)]
RNG_RANGES = [(0x53C3B0, 0x10)]
SCATTER_RANGES = STATE_RANGES + [(0x53C3B0, 0x10), (0x2398500, 0x40), (0x2192060, 0x44200),
                                 (0x218AE00, 0x4100), (0x2600000, 0x4000), (0x2610000 - 4, 0x4010),
                                 (0x2630000, 0x8000), (0x2660000, 0x200)]
SUMS_RANGES = [(0x2600000, 0x4000), (0x2610000 - 4, 0x4010)]


def build():
    src = os.path.join(PILOT, "c", "pilot.c")
    lib = os.path.join(PILOT, "libpilot.so")
    if not os.path.isfile(src):
        sys.exit("missing " + src + ": the pilot C source is not in the repository")
    subprocess.run(["gcc", "-O1", "-fno-strict-aliasing", "-fwrapv", "-shared", "-fPIC", "-Wall",
                    "-o", lib, src], check=True)
    return ctypes.CDLL(lib)


class Arena:
    def __init__(self, lib):
        self.base = ctypes.addressof(ctypes.c_uint8.in_dll(lib, "arena"))

    def put(self, snap):
        for addr, data in snap.items():
            ctypes.memmove(self.base + addr, data, len(data))

    def get(self, addr, n):
        return ctypes.string_at(self.base + addr, n)


def snap(m, ranges):
    return {addr: bytes(m.uc.mem_read(addr, n)) for addr, n in ranges}


def compare(arena, ranges, after, name, label, result, expected, stats):
    stats[name]["vectors"] += 1
    ok = result == expected
    where = None if ok else "return %r != %r" % (result, expected)
    for addr, n in ranges:
        got = arena.get(addr, n)
        if got != after[addr]:
            ok = False
            i = next(i for i in range(n) if got[i] != after[addr][i])
            where = "byte 0x%x: C %d, original %d" % (addr + i, got[i], after[addr][i])
            break
    if not ok:
        stats[name]["mismatch"] += 1
        if stats[name]["first"] is None:
            stats[name]["first"] = (label, where)


def run_all(exe):
    lib = build()
    lib.f486cf0.restype = None
    lib.f486d30.restype = None
    lib.f4210e0.restype = ctypes.c_uint8
    lib.f4180a0.restype = None
    lib.f411ef0.restype = ctypes.c_uint32
    lib.f4013b0.restype = ctypes.c_uint32
    lib.f401360.restype = ctypes.c_int32
    lib.f401540.restype = ctypes.c_int32
    lib.f44d0c0.restype = ctypes.c_int32
    lib.f4013f0.restype = None
    arena = Arena(lib)
    m = sv.Machine(exe)
    names = ["f486cf0", "f486d30", "f4210e0", "f4180a0", "f411ef0", "f4013b0", "f401360", "f4013f0"]
    stats = {n: {"vectors": 0, "mismatch": 0, "first": None} for n in names}
    stats["f401540/f44d0c0 (inside f4013f0)"] = stats["f4013f0"]

    # tax buttons and growth (tax, counters)
    for player in range(4):
        for name, addr in (("f486cf0", sv.TAX_UP), ("f486d30", sv.TAX_DOWN)):
            for value in range(256):
                m.reset()
                m.u32(rc.LOCAL, player)
                m.w(TAX_BASE + player * STRIDE, [value])
                before = snap(m, STATE_RANGES)
                m.call(addr)
                after = snap(m, STATE_RANGES)
                arena.put(before)
                getattr(lib, name)()
                compare(arena, STATE_RANGES, after, name, (player, value), None, None, stats)

    # counter reader: every class byte and both flags, with made-up counters
    for player in range(4):
        for cls in range(256):
            for flag in (0, 1):
                m.w(0x237F4B6 + player * STRIDE, bytes(ref.Rand(player * 997 + cls).rand() & 0xFF for _ in range(10)))
                before = snap(m, STATE_RANGES)
                result = m.call(0x4210E0, player, cls, flag) & 0xFF
                after = snap(m, STATE_RANGES)
                arena.put(before)
                got = lib.f4210e0(player, cls, flag)
                compare(arena, STATE_RANGES, after, "f4210e0", (player, cls, flag), got, result, stats)

    # growth: tax byte in 0..255 for each player, with the windmill counter 0 and 1 (the class of the EXE)
    mills = exe.read(sv.CLASS + sv.WINDMILL, 1)[0]
    for windmill in (0, 1):
        for player in range(4):
            for value in range(256):
                m.reset()
                m.w(TAX_BASE + player * STRIDE, [value])
                m.w(sv.COUNTERS + 2 * mills, [windmill])
                before = snap(m, STATE_RANGES)
                m.call(0x4180A0, player)
                after = snap(m, STATE_RANGES)
                arena.put(before)
                lib.f4180a0(player)
                compare(arena, STATE_RANGES, after, "f4180a0", (player, value, windmill), None, None, stats)

    # generator step and the draw, same seeds as state_vectors
    for seed in range(200):
        m.u32(sv.SEED_VA, seed)
        before = snap(m, RNG_RANGES)
        result = m.call(0x411EF0)
        after = snap(m, RNG_RANGES)
        arena.put(before)
        compare(arena, RNG_RANGES, after, "f411ef0", seed, lib.f411ef0(), result, stats)
    for limit in sv.LIMITS:
        mask = 1
        while mask < limit:
            mask = mask * 2 + 1
        for seed in range(200):
            m.u32(sv.SEED_VA, seed)
            before = snap(m, RNG_RANGES)
            result = m.call(0x4013B0, mask, limit)
            after = snap(m, RNG_RANGES)
            arena.put(before)
            compare(arena, RNG_RANGES, after, "f4013b0", (limit, seed), lib.f4013b0(mask, limit), result, stats)

    # running sums
    for seed, every, most in sv.SUM_CASES:
        grid = sv.fill(seed, 4096, every, most)
        m.w(sv.GRID_AT, bytes(grid))
        m.w(sv.SUMS_AT, b"\0" * 0x4000)
        before = snap(m, SUMS_RANGES)
        result = m.call(0x401360, sv.GRID_AT, sv.SUMS_AT)
        after = snap(m, SUMS_RANGES)
        arena.put(before)
        compare(arena, SUMS_RANGES, after, "f401360", seed, lib.f401360(sv.GRID_AT, sv.SUMS_AT), result, stats)

    # scatter over the cases of state_vectors (this also runs 0x401540 and 0x44d0c0)
    for name, (grid_seed, every, most), count in sv.SCATTER_CASES:
        grids = [sv.fill(grid_seed + 100 * layer, 4096, every, most) for layer in range(3)]
        for seed in sv.SCATTER_SEEDS:
            sv.put_grids(m, grids, 31)
            m.w(sv.SUMS_AT - 4, sv.struct.pack("<I", sv.HEAP_WORD) + b"\0" * 0x4000)
            m.u32(sv.COUNT, 0)
            m.w(sv.OBJECT_AT, b"\0" * 0x200)
            m.u32(sv.FIRST_OBJECT, sv.OBJECT_AT)
            m.u32(sv.SEED_VA, seed)
            before = snap(m, SCATTER_RANGES)
            m.call(0x4013F0, sv.GRID_AT, sv.SUMS_AT, count)
            after = snap(m, SCATTER_RANGES)
            arena.put(before)
            lib.f4013f0(sv.GRID_AT, sv.SUMS_AT, count)
            compare(arena, SCATTER_RANGES, after, "f4013f0", (name, seed), None, None, stats)

    # the three hand-made bug grids of state_vectors.bug_cases (middle, row 0, corner): the bug paths of 0x4013f0.
    # The emulator run of them is checked by state_vectors.py --selfcheck (its asserts show the bugs).
    empty = [0] * 4096
    for name, grid in (("middle", sv.one_cell(10, 20)), ("row 0", sv.one_cell(10, 0)), ("corner", sv.one_cell(0, 0))):
        for seed in sv.SCATTER_SEEDS:
            sv.put_grids(m, [grid, empty, empty], 31)
            m.w(sv.SUMS_AT - 4, sv.struct.pack("<I", sv.HEAP_WORD) + b"\0" * 0x4000)
            m.u32(sv.COUNT, 0)
            m.w(sv.OBJECT_AT, b"\0" * 0x200)
            m.u32(sv.FIRST_OBJECT, sv.OBJECT_AT)
            m.u32(sv.SEED_VA, seed)
            before = snap(m, SCATTER_RANGES)
            m.call(0x4013F0, sv.GRID_AT, sv.SUMS_AT, 300)
            after = snap(m, SCATTER_RANGES)
            arena.put(before)
            lib.f4013f0(sv.GRID_AT, sv.SUMS_AT, 300)
            compare(arena, SCATTER_RANGES, after, "f4013f0", ("bug grid " + name, seed), None, None, stats)
    return stats


def main(argv):
    paths = [a for a in argv if not a.startswith("--")]
    exe = rc.Exe(paths[0] if paths else os.path.join(ROOT, "extracted", "exe", "Ballerburg.exe"))
    stats = run_all(exe)
    total_bad = 0
    for name, s in stats.items():
        if name.startswith("f401540"):
            continue
        print("%-10s vectors %5d  mismatches %d  first: %s" % (name, s["vectors"], s["mismatch"], s["first"]))
        total_bad += s["mismatch"]
    print("inside f4013f0 also run: 0x401540 (height), 0x44d0c0 (object record)")
    if "--selfcheck" in argv:
        assert total_bad == 0, "the C reconstruction differs from the original"
        assert stats["f4013f0"]["vectors"] == 18 + 9 and stats["f486cf0"]["vectors"] == 1024
        print("selfcheck ok: the pilot C equals the emulated original on every vector")
    return 1 if total_bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
