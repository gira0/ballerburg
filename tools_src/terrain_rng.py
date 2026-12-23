# P4.2 reimplementation of the game's RNG and the level scatter routine FUN_004013f0 (Ballerburg.exe).
# Everything here is derived from the Ghidra pseudocode of the functions named below (see
# notes/P4.2-terrain-rng.md). It embeds no game bytes. The level input is read from a file the
# user extracted, and only when run with a path. --selfcheck needs no media at all.
#
# Usage (run with -I):
#   python3 -I tools_src/terrain_rng.py --selfcheck
#   python3 -I tools_src/terrain_rng.py <Level.2d.tre file> <seed16> [--count 2000]
#
# Verified against the decompile:
#   FUN_00411ef0  rand:    state = state * 0x343fd + 0x269ec3 (mod 2^32); return (state >> 16) & 0x7fff
#   FUN_00411ee0  srand:   state = seed (seed = timeGetTime() & 0xffff at startup, FUN_0040d060/FUN_0040d413)
#   FUN_00401360  prefix:  running sum over 0x3f x 0x3f bytes, order: outer i (column), inner j (row),
#                          index i + 64*j; returns the total.
#   FUN_004013b0  pick:    mask-and-reject draw in [0, total) (two rand calls when mask > 0x7fff)
#   FUN_004013f0  scatter: 3 layers, count = n/3 when n < 0x1001; state saved on entry, restored on exit.
#
# NOT reproduced here: the height lookup FUN_00401540 (bilinear read of the 2d.pln table) and the
# object store FUN_0044d0c0. The placements returned are the (x, y, layer) before height.
import sys

MASK32 = 0xFFFFFFFF
GRID = 0x40  # row stride; the scan uses 0x3f (63) rows and columns


class Rand:
    def __init__(self, seed):
        self.state = seed & MASK32

    def rand(self):  # FUN_00411ef0
        self.state = (self.state * 0x343FD + 0x269EC3) & MASK32
        return (self.state >> 16) & 0x7FFF


def prefix_table(grid):
    """FUN_00401360. grid: bytes-like, byte at (i, j) = grid[i + GRID*j]. Returns (table, total)."""
    table = [0] * (GRID * GRID)
    run = 0
    for i in range(63):
        for j in range(63):
            run += grid[i + GRID * j]
            table[i + GRID * j] = run
    return table, run


def pick_masked(rng, mask, total):
    """FUN_004013b0: draw r with r & mask < total, rejecting others."""
    while True:
        r = rng.rand()
        if mask > 0x7FFF:
            r |= rng.rand() << 15
        if total > (r & mask):
            return r & mask


ZERO_READS = [0]  # k == 0 events (T[-1] modelled as 0), see scatter_layer


def scatter_layer(rng, table, total, count, layer):
    """One layer of FUN_004013f0 (the part before FUN_00401540). Returns list of (x, y, layer)."""
    out = []
    if total == 0:
        return out
    mask = 1
    while mask < total:  # FUN_004013f0 builds 1, 3, 7, ... until >= total
        mask = mask * 2 + 1
    for _ in range(count):
        r = pick_masked(rng, mask, total)
        # column search: first i with r <= T[i, 0]; capped at 63 as the loop is
        k = 0
        while k < 63 and not (r <= table[k]):
            k += 1
        if k == 0:
            # Original: T[-1] is the word before the malloc'd table (FUN_004d2b3f(40000)), and for j >= 1
            # the never-written column 63 of the heap block. Neither is determined by the seed, so this
            # models them as 0 (the zero-filled table; Python's negative index hits zeros too).
            # About half the golden seeds reach this 1-4 times; five game-checked seeds with such reads match the game
            # (notes/P8.3hb-terrain-k0-correction.md).
            ZERO_READS[0] += 1
        # row search in column k-1: first j with r <= T[k-1, j]; capped at 63
        j = 0
        while j < 63 and not (r <= table[(k - 1) + GRID * j]):
            j += 1
        x = (rng.rand() & 0x3FF) + (k - 0x21) * 0x400
        y = (rng.rand() & 0x3FF) + (j - 0x21) * 0x400
        out.append((x, y, layer))
    return out


def level_seed(clock_ms):
    """The value FUN_0040d413 stores in DAT_0221d390 and passes to FUN_00411ee0 before each level load
    (line 386-389): timeGetTime() & 0xffff. Used as the RNG state; 16 bits, so only 65536 start states."""
    return clock_ms & 0xFFFF


def scatter(tre, seed, count=2000, pre_draws=0):
    """FUN_004013f0(tre, ., count). tre: 3 * 0x1000 bytes. Saves and restores the RNG state.

    pre_draws: number of FUN_00411ef0 calls made after the reseed and before the scatter call.
    In FUN_0040d413 the only such draws are in FUN_00411f20 (line 392), and only when the level
    record byte 0xF1 is non-zero; its count depends on the table data, so the caller must supply it.
    """
    if len(tre) < 0x3000:
        raise ValueError('tre needs 0x3000 bytes')
    rng = Rand(seed)
    for _ in range(pre_draws):
        rng.rand()
    saved = rng.state
    per_layer = count // 3 if count < 0x1001 else 0x555
    out = []
    for layer in range(3):
        grid = tre[layer * 0x1000:(layer + 1) * 0x1000]
        table, total = prefix_table(grid)
        out += scatter_layer(rng, table, total, per_layer, layer)
    rng.state = saved  # FUN_004013f0 stores uVar1 back on exit
    return out, rng.state


def selfcheck():
    # 1. rand: MSVC rand() with seed 1 gives 41, 18467, 6334, 26500, 19169 (public reference
    #    sequence for this LCG; the game's FUN_00411ef0 uses the same constants).
    r = Rand(1)
    got = [r.rand() for _ in range(5)]
    assert got == [41, 18467, 6334, 26500, 19169], got
    # 2. srand/rand state restore: scatter leaves the state unchanged
    tre = bytes((i * 7 + 3) & 0x0F for i in range(0x3000))
    pts, state_after = scatter(tre, 0x1234, 2000)
    assert state_after == 0x1234, hex(state_after)
    # 3. prefix total equals the sum of the 63 x 63 scanned bytes per layer
    grid = tre[:0x1000]
    table, total = prefix_table(grid)
    assert total == sum(grid[i + GRID * j] for i in range(63) for j in range(63))
    assert table[62 + GRID * 62] == total
    # 4. count: 2000 -> 666 per layer (2000 // 3) and placements stay on the scan grid
    assert len(pts) == 3 * (2000 // 3), len(pts)
    for x, y, layer in pts:
        # k, j in 1..63 (k == 0 is rejected), jitter in 0..0x3ff
        assert -32 * 0x400 <= x <= 30 * 0x400 + 0x3FF and -32 * 0x400 <= y <= 30 * 0x400 + 0x3FF
        assert layer in (0, 1, 2)
    # 5. deterministic: same seed and input give the same points
    pts2, _ = scatter(tre, 0x1234, 2000)
    assert pts == pts2
    # 6. the level seed is the low 16 bits of the clock (DAT_0221d390 = timeGetTime() & 0xffff)
    assert level_seed(0x1ABCD) == 0xABCD and level_seed(0x12345678) == 0x5678
    # 7. pre-scatter draws (FUN_00411f20 path): k draws advance the state exactly as k rand calls.
    #    With seed 1 the 4th draw is 26500, so 3 pre-draws must hand the scatter a state whose
    #    next draw is 26500, and scatter(pre_draws=3) must equal scatter from that advanced state.
    adv = Rand(1)
    for _ in range(3):
        adv.rand()
    assert adv.rand() == 26500
    adv = Rand(1)
    for _ in range(3):
        adv.rand()
    pts_pre, st_pre = scatter(tre, 1, 2000, pre_draws=3)
    pts_adv, _ = scatter(tre, adv.state, 2000)
    assert pts_pre == pts_adv
    assert st_pre == adv.state  # saved on entry (after the pre-draws), restored on exit
    # 8. the pre-draws change the placements (so the count matters for a golden vector)
    pts_0, _ = scatter(tre, 1, 2000, pre_draws=0)
    assert pts_pre != pts_0
    print('selfcheck ok: rand seq, state restore, prefix total, 666/layer, determinism, '
          'level seed mask, pre-draw wiring')


def main(argv):
    if '--selfcheck' in argv:
        selfcheck()
        return 0
    if len(argv) < 2:
        print(__doc__)
        return 2
    path, seed = argv[0], int(argv[1], 0)
    count = 2000
    if '--count' in argv:
        count = int(argv[argv.index('--count') + 1], 0)
    with open(path, 'rb') as f:
        tre = f.read()
    pts, _ = scatter(tre, seed, count)
    print('placements', len(pts))
    for p in pts[:10]:
        print(p)
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
