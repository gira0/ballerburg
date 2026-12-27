"""L2 vectors of module P9.04 (0x4182f0-0x426fa0). Made-up inputs (seeded); addresses only, no game bytes.

Only the functions whose callees are all written in the module's folder can reach L2 (decomp_check.py).
Vectors below cover the player block (one 128 KB window from 0x237f400, the ranges in tracker/decomp/P9.04.json)
and the three tables the functions read. Linked lists (0x237f48c / 0x237f493) are built as valid chains that end
in 0xff, so the original cannot loop forever in the emulator.
"""
import random

PLAYER = 0x237F400
REGION = 0x20000
PL = 0x160C
SEED = 0x904
STUBS = {0x422560: None}   # run the real 0x422560 (removal_callees stubs it unless None)


def region(rng):
    return bytearray(rng.randbytes(REGION))


def put(buf, addr, data):
    off = addr - PLAYER
    buf[off:off + len(data)] = data


def chain(rng, buf, p, n):
    """Valid list of n entries for player p in the 0x237f493 chain (type word in 0x22..0x35)."""
    base = p * PL
    order = rng.sample(range(24), n)
    put(buf, 0x237F493 + base, bytes([order[0] if n else 0xFF]))
    for i, k in enumerate(order):
        nxt = order[i + 1] if i + 1 < n else 0xFF
        put(buf, 0x237FF01 + k * 0x24 + base, bytes([nxt]))
        word = (rng.randrange(0x22, 0x36) << 10) | rng.randrange(1024)
        put(buf, 0x237FF02 + k * 0x24 + base, word.to_bytes(2, "little"))


def cases(m):
    yield from cases1(m)
    yield from cases2(m)
    yield from cases3(m)
    yield from cases4(m)
    # yield from cases5(m)   # 16-bit returns: the runner compares all of EAX (needs a u16 / i16 return type)


def cases1(m):
    rng = random.Random(SEED)
    # 0x4185a0: one byte of the player block selects a table entry
    for p in range(8):
        for v in (0, 1, 2, 127, 128, 255, rng.randrange(256)):
            buf = region(rng)
            put(buf, 0x237F4B2 + p * PL, bytes([v]))
            yield {"name": "f4185a0", "args": [p], "ecx": None, "ret": "u8",
                   "setup": [(PLAYER, bytes(buf))], "label": "p=%d v=%d" % (p, v)}
    # 0x4210e0: counter reader (class k, flag 0/1)
    for p in range(8):
        for k in (0, 1, 2, 3, 5, 0x1F, 0xFF, rng.randrange(256)):
            for flag in (0, 1):
                buf = region(rng)
                yield {"name": "f4210e0", "args": [p, k, flag], "ecx": None, "ret": "u8",
                       "setup": [(PLAYER, bytes(buf))], "label": "p=%d k=%d f=%d" % (p, k, flag)}
    # 0x4212d0: count of list entries of one type (chain valid, types 0x22..0x35)
    for p in range(8):
        for n in (0, 1, 5, 20):
            for t in (0x21, 0x22, 0x2A, 0x35, 0x36, rng.randrange(0x20, 0x38)):
                buf = region(rng)
                chain(rng, buf, p, n)
                yield {"name": "f4212d0", "args": [p, t], "ecx": None, "ret": "u8",
                       "setup": [(PLAYER, bytes(buf))], "label": "p=%d n=%d t=%d" % (p, n, t)}
    # 0x418c20: counter sum over bits of param_3, list walk; all bits set so the walk ends
    for p in range(8):
        for p2 in (0, 1, 3, 8):
            for zero in (False, True):
                buf = region(rng)
                if zero:
                    put(buf, 0x237F4B6 + p * PL, bytes(16))
                yield {"name": "f418c20", "args": [p, p2, 0xFFFFFFFF], "ecx": None, "ret": "u8",
                       "setup": [(PLAYER, bytes(buf))], "label": "p=%d p2=%d zero=%s" % (p, p2, zero)}
        yield {"name": "f418c20", "args": [p, 2, 0], "ecx": None, "ret": "u8",
               "setup": [(PLAYER, bytes(region(rng)))], "label": "p=%d no bits" % p}
    # 0x418d50: as 0x418c20 with the 0x22.. types through 0x4212d0
    for p in range(8):
        for p2 in (0, 1, 3, 8):
            for n in (0, 4, 20):
                buf = region(rng)
                chain(rng, buf, p, n)
                yield {"name": "f418d50", "args": [p, p2, 0xFFFFFFFF], "ecx": None, "ret": "u8",
                       "setup": [(PLAYER, bytes(buf))], "label": "p=%d p2=%d n=%d" % (p, p2, n)}


GLOBAL = 0x2378C00
HEAD = 0x534E80        # byte 0x534e9e is the head of the 10-byte entry list (0x2399b21 + 10*k)
SHEET = 0x2620000      # heap table that the pointer at 0x2385498 selects (f425160 / f425200)


def global_block(rng, c82):
    buf = bytearray(rng.randbytes(0x200))
    buf[0x2378C82 - GLOBAL] = c82
    return buf


def list_entries(rng, buf, base_next, base_fields, stride, count, head_addr, head_buf=None):
    """Valid list in the region: entries k, next byte at base_next + k*stride, ends in 0xff."""
    order = rng.sample(range(24), count)
    if head_buf is not None:
        head_buf[head_addr - HEAD] = order[0] if count else 0xFF
    for i, k in enumerate(order):
        nxt = order[i + 1] if i + 1 < count else 0xFF
        put(buf, base_next + k * stride, bytes([nxt]))
        for off, data in base_fields(rng, k):
            put(buf, off, data)


def cases2(m):
    rng = random.Random(SEED + 1)
    # 0x421ca0: 2-bit cell of the 0x2380704 grid
    for p in range(8):
        for p2 in (0, 1, 2, 3, 4, 0x7F, 0xFF):
            for p3 in (0, 1, 0x1F, 0xFF, rng.randrange(256)):
                buf = region(rng)
                yield {"name": "f421ca0", "args": [p, p2, p3], "ecx": None, "ret": "u32",
                       "setup": [(PLAYER, bytes(buf))], "label": "p=%d p2=%d p3=%d" % (p, p2, p3)}
    # 0x422720: index of a slot in the 12-entry table at 0x23800d4
    for p in range(8):
        for p2 in (0, 1, 2, 0xFF, rng.randrange(256)):
            for mode in ("none", "match", "miss"):
                buf = region(rng)
                if mode == "none":
                    put(buf, 0x237FF16 + (p2 & 0xFF) * 0x24 + p * PL, (0xFF).to_bytes(2, "little"))
                elif mode == "match":
                    j = rng.randrange(12)
                    v = bytes(buf[0x23800D4 + j * 4 + p * PL - PLAYER:0x23800D4 + j * 4 + p * PL - PLAYER + 2])
                    put(buf, 0x237FF16 + (p2 & 0xFF) * 0x24 + p * PL, v)
                yield {"name": "f422720", "args": [p, p2], "ecx": None, "ret": "i32",
                       "setup": [(PLAYER, bytes(buf))], "label": "p=%d p2=%d %s" % (p, p2, mode)}
    # 0x421ec0 / 0x421d00 / 0x4220b0: list walks with bounds, offsets and a mode switch.
    # The offsets B (0x237f478 / 0x237f479) and fields below 256 make the local coordinates -4*B (or 4*B), so the
    # equality tests hit for some entries and miss for others. Bounds are often wide enough to pass.
    for p in range(8):
        for variant in range(5):
            buf = region(rng)
            count = rng.randrange(0, 12)
            order = rng.sample(range(24), count)
            bb = rng.randrange(-2, 3)
            bb2 = rng.randrange(-2, 3)
            mode = rng.randrange(4)
            # local coordinates of every entry: a = -4*bb, c = -4*bb2, then the switch on mode
            a, c = -4 * bb, -4 * bb2
            if mode == 0:
                c = -c
            elif mode == 1:
                a = -c
            elif mode == 2:
                a = -a
            else:
                a = c
            if variant < 3:
                p2, p3 = a & 0xFF, c & 0xFF          # every entry matches
            else:
                p2, p3 = rng.randrange(256), rng.randrange(256)
            for i, k in enumerate(order):
                nxt = order[i + 1] if i + 1 < count else 0xFF
                put(buf, 0x237FE4D + k * 6 + p * PL, bytes([nxt]))
                put(buf, 0x237FE4E + k * 6 + p * PL, rng.randrange(1024).to_bytes(2, "little"))
                put(buf, 0x2399B21 + k * 10, bytes([nxt]))
                put(buf, 0x2399B26 + k * 10, rng.randrange(256).to_bytes(2, "little"))
                put(buf, 0x2399B28 + k * 10, rng.randrange(256).to_bytes(2, "little"))
            put(buf, 0x237F490 + p * PL, bytes([order[0] if count else 0xFF]))
            put(buf, 0x237F478 + p * PL, bytes([bb & 0xFF]))
            put(buf, 0x237F479 + p * PL, bytes([bb2 & 0xFF]))
            put(buf, 0x237F486 + p * PL, bytes([mode]))
            wide = rng.random() < 0.8
            lo, hi = (-100, 100) if wide else (rng.randrange(-30, 30), rng.randrange(-30, 30))
            for addr, v in ((0x237F47C, lo), (0x237F47E, hi), (0x237F480, lo), (0x237F482, hi)):
                put(buf, addr + p * PL, (v & 0xFFFF).to_bytes(2, "little"))
            head = bytes([order[0] if count else 0xFF])
            setup = [(PLAYER, bytes(buf)), (HEAD + 0x1E, head)]
            label = "p=%d p2=%d p3=%d n=%d wide=%s" % (p, p2, p3, count, wide)
            yield {"name": "f421ec0", "args": [p, p2, p3], "ecx": None, "ret": "i32", "setup": setup, "label": label}
            yield {"name": "f421d00", "args": [p, p2, p3], "ecx": None, "ret": "i32", "setup": setup, "label": label}
            yield {"name": "f4220b0", "args": [p], "ecx": None, "ret": "i32", "setup": setup, "label": label}
    # 0x425160 / 0x425200: sine table via the pointer at 0x2385498
    for c82 in (0, 1):
        for p in (0, 0x200, 0x600, 0x1000, 0x1FF, rng.randrange(0x1000)):
            for p2, p3 in ((0, 0), (5, -7), (-300, 200), (rng.randrange(-2048, 2048), rng.randrange(-2048, 2048))):
                buf = region(rng)
                put(buf, 0x2385498, SHEET.to_bytes(4, "little"))
                g = global_block(rng, c82)
                sheet = rng.randbytes(0x2000)
                yield {"name": "f425160", "args": [p, p2 & 0xFFFFFFFF, p3 & 0xFFFFFFFF], "ecx": None, "ret": "i32",
                       "setup": [(PLAYER, bytes(buf)), (GLOBAL, bytes(g)), (SHEET, sheet)],
                       "label": "c82=%d p=%d p2=%d p3=%d" % (c82, p, p2, p3)}
                yield {"name": "f425200", "args": [p, p2 & 0xFFFFFFFF, p3 & 0xFFFFFFFF], "ecx": None, "ret": "i32",
                       "setup": [(PLAYER, bytes(buf)), (GLOBAL, bytes(g)), (SHEET, sheet)],
                       "label": "c82=%d p=%d p2=%d p3=%d" % (c82, p, p2, p3)}
    # 0x421ca0 is above; the list walkers and sine tables are above


def cases3(m):
    rng = random.Random(SEED + 2)
    # 0x4222c0: insert or find a slot in the 12-entry list (no external calls: L2 possible)
    for p in range(8):
        for p2 in (0, 1, 0xFF):
            for p3 in (0, 5, 0x1F, rng.randrange(65536)):
                for p4 in (0, 1, 3, rng.randrange(256)):
                    buf = region(rng)
                    yield {"name": "f4222c0", "args": [p, p2 & 0xFFFFFFFF, p3, p4], "ecx": None, "ret": "u32",
                           "setup": [(PLAYER, bytes(buf))], "label": "p=%d p2=%d p3=%d p4=%d" % (p, p2, p3, p4)}
    # 0x422560: the original side runs the real code (STUBS entry None)
    for n in (1, 2, 4, 8):
        for p in range(8):
            for p2 in (0, 3, 0xFF):
                buf = region(rng)
                for c in range(8):
                    put(buf, 0x237F498 + c * PL, bytes([rng.randrange(2)]))
                yield {"name": "f422560", "args": [p, p2], "ecx": None, "ret": "void",
                       "setup": [(PLAYER, bytes(buf)), (HEAD, n.to_bytes(4, "little", signed=True))],
                       "label": "n=%d p=%d p2=%d" % (n, p, p2)}
    # 0x41eef0: cell class test on the 0x2380104 grid
    for p in range(8):
        for p2 in (-1, 0, 5, 31, 32):
            for p3 in (-1, 0, 7, 23, 24):
                for p4 in (0, 1):
                    buf = region(rng)
                    yield {"name": "f41eef0", "args": [p, p2 & 0xFF, p3 & 0xFF, p4], "ecx": None, "ret": "u32",
                           "setup": [(PLAYER, bytes(buf))], "label": "p=%d p2=%d p3=%d p4=%d" % (p, p2, p3, p4)}


SLOTS = 0x23A4300      # per-player block of 0x40 bytes (0x23a430e / 0x23a430f in 0x4252c0)


def cases4(m):
    rng = random.Random(SEED + 3)
    # 0x41f780: choice of the AI target for player p (current player byte 0x2378c77 kept small)
    for p in range(8):
        for n in (1, 3, 8):
            for variant in range(2):
                buf = region(rng)
                # the target byte is a player index (0..7); random values would index outside the 128 KB window
                put(buf, 0x237F4B3 + p * PL, bytes([rng.randrange(8)]))
                g = bytearray(rng.randbytes(0x200))
                g[0x2378C77 - GLOBAL] = rng.randrange(8)
                g[0x2378C81 - GLOBAL] = rng.randrange(8)
                g[0x2378C54 - GLOBAL:0x2378C54 - GLOBAL + 4] = rng.randrange(0, 5000).to_bytes(4, "little")
                yield {"name": "f41f780", "args": [p], "ecx": None, "ret": "void",
                       "setup": [(PLAYER, bytes(buf)), (GLOBAL, bytes(g)), (HEAD, n.to_bytes(4, "little", signed=True))],
                       "label": "p=%d n=%d v=%d" % (p, n, variant)}
    # 0x4252c0: fold one of the 12-entry lists into the slot of player b5 (state at 0x23a4300 + 0x40 * p)
    for p in range(8):
        for variant in range(4):
            buf = region(rng)
            slots = bytearray(rng.randbytes(0x400))
            g = bytearray(rng.randbytes(0x200))
            g[0x2378C75 - GLOBAL] = rng.choice((5, 6, 7, 8))
            g[0x2378C76 - GLOBAL] = rng.randrange(12)
            g[0x2378CA2 - GLOBAL] = rng.choice((0, 1))
            g[0x2378C82 - GLOBAL] = rng.choice((0, 1))
            g[0x2378C54 - GLOBAL:0x2378C54 - GLOBAL + 4] = rng.randrange(0, 5000).to_bytes(4, "little")
            yield {"name": "f4252c0", "args": [p], "ecx": None, "ret": "void",
                   "setup": [(PLAYER, bytes(buf)), (GLOBAL, bytes(g)), (SLOTS, bytes(slots))],
                   "label": "p=%d v=%d" % (p, variant)}


CHAR = SHEET + 0x100   # one character of the axis name ('x', 'y', 'z' and upper case) read through the pointer


def cases5(m):
    rng = random.Random(SEED + 4)
    for p in range(8):
        for s in (0, 1, 5, 23, 255):
            for ch in ("x", "X", "y", "Y", "z", "Z", "q"):
                buf = region(rng)
                yield {"name": "f41efb0", "args": [p, s, CHAR], "ecx": None, "ret": "u32",
                       "setup": [(PLAYER, bytes(buf)), (CHAR, ch.encode())],
                       "label": "p=%d s=%d ch=%s" % (p, s, ch)}
                yield {"name": "f41f420", "args": [p, s, CHAR], "ecx": None, "ret": "i32",
                       "setup": [(PLAYER, bytes(buf)), (CHAR, ch.encode())],
                       "label": "p=%d s=%d ch=%s" % (p, s, ch)}
