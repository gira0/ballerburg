#!/usr/bin/env python3
"""Candidate names for weapon cost ids 34..53 (P4.6l).

Reads the economy cost table at 0x534f88 (int16 LE, index = cost id) from Ballerburg.exe with struct
only, and matches each id >= 34 (the weapon branch of FUN_0049b8d0) against the weapon prices printed
in the manual (notes/P0.4-manual-readme.md). A manual name is a candidate for an id only when the price
is equal. Prices alone cannot pick between equal-price ids, so the output is a candidate set, not a name.

Prints numbers and manual names only (no game bytes). Usage:
  python3 -I tools_src/weapon_cost_names.py [--selfcheck] [exe]
"""
import struct
import sys

IMAGE_BASE = 0x400000
COST_TABLE = 0x534F88
IDS = range(34, 54)            # 34..53: the ids on build pages 0x0b and 0x0c, plus 39..42 (page 0x1f group)
DEFAULT_EXE = 'extracted/exe/Ballerburg.exe'

# Weapon prices from the manual (P0.4). Only the base weapon names; variants with shot costs
# (Doppelkanone, Heisse Gina, Feuerballista, Raketenwerfer II, Langer Fritz) have no price in the manual.
MANUAL_WEAPONS = [
    ('Katapult', 600),
    ('Kanone', 750),
    ('Feuerkatapult', 750),
    ('Ballista', 400),
    ('Raketenwerfer', 800),
    ('Trebuchet', 850),
    ('Arcaballista', 850),
    ('Dicke Luise', 850),
    ('Hoellenorgel', 850),
    ('Zeppelin', 700),
]
SUPERWAFFE = ('Superwaffe', 5000)   # cost id 17, page 0x0b; not in the 34..53 range


def load(path):
    data = open(path, 'rb').read()
    pe = struct.unpack_from('<I', data, 0x3C)[0]
    nsec = struct.unpack_from('<H', data, pe + 6)[0]
    optsz = struct.unpack_from('<H', data, pe + 20)[0]
    secs = []
    for i in range(nsec):
        o = pe + 24 + optsz + 40 * i
        vsz, va, rsz, rp = struct.unpack_from('<IIII', data, o + 8)
        secs.append((va, vsz, rp, rsz))
    return data, secs


def read(data, secs, va, n):
    rva = va - IMAGE_BASE
    for v, vs, rp, rs in secs:
        if v <= rva < v + max(vs, rs):
            off = rp + (rva - v)
            return data[off:off + n]
    raise ValueError('address not mapped: %#x' % va)


def cost_table(path):
    data, secs = load(path)
    raw = read(data, secs, COST_TABLE, 2 * 64)
    return [struct.unpack_from('<h', raw, 2 * i)[0] for i in range(64)]


def candidates(costs):
    """Return {id: [manual names with the same price]} for the weapon ids."""
    out = {}
    for i in IDS:
        price = costs[i]
        out[i] = (price, [n for n, p in MANUAL_WEAPONS if p == price and price > 0])
    return out


def selfcheck(costs):
    c = candidates(costs)
    # Price table facts (P4.6b): every id 34..53 has a price, and the 850 group has four ids.
    assert len(c) == 20
    assert sum(1 for i in IDS if c[i][0] == 850) == 4          # four 850 ids, four 850 manual weapons
    assert sum(1 for i in IDS if c[i][0] == 750) == 4          # four 750 ids, two 750 manual weapons
    assert sum(1 for i in IDS if c[i][0] == 600) == 2          # two 600 ids, one 600 manual weapon
    assert sum(1 for i in IDS if c[i][0] == 800) == 2          # two 800 ids, one 800 manual weapon
    assert sum(1 for i in IDS if c[i][0] == 400) == 2          # two 400 ids, one 400 manual weapon
    assert c[52][0] == 700 and c[52][1] == ['Zeppelin']        # only 700 weapon in the manual
    assert costs[17] == SUPERWAFFE[1]                          # Superwaffe is cost id 17
    assert costs[53] == 0                                      # id 53 is free (price 0)
    assert sum(1 for i in IDS if c[i][0] == 1500) == 4         # ids 39..42: no 1500 weapon in the manual
    assert all(c[i][1] == [] for i in range(39, 43))
    print('selfcheck ok')


def main():
    args = [a for a in sys.argv[1:] if a != '--selfcheck']
    path = args[0] if args else DEFAULT_EXE
    costs = cost_table(path)
    if '--selfcheck' in sys.argv:
        selfcheck(costs)
        return
    for i, (price, names) in sorted(candidates(costs).items()):
        print('id %2d price %4d candidates: %s' % (i, price, ', '.join(names) or '(none)'))


if __name__ == '__main__':
    main()
