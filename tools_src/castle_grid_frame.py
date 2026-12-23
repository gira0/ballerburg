#!/usr/bin/env python3
"""Castle layout offset per level: palace grid cell to world position, and the level of each Lv record (P8.5ee).

Frame (FUN_00480a40, FUN_00449a90, FUN_0044a8b0 and FUN_0041efb0 agree): a castle's plateau list is a 32 x 24
grid of cells of 0x100 world units. Its corner is the start cell of the start table (VA 0x5362c1), and the
castle type turns it:
  corner = (col * 0x400, -row * 0x400)
  type 0: (cx + x, cz - y)   type 1: (cx - y, cz - x)   type 2: (cx - x, cz + y)   type 3: (cx + y, cz + x)
with x, y in units of 0x100. A building's centre lies at x + n/2, y + n/2, n = its size byte at VA 0x536480.

Level: byte 0 of the Lv record is passed as it is to FUN_00436330(level) and FUN_00480a40(level), so it is the
start-table level. The Lv and plateau names must be read in the order of Archiver.dll (name after its off/size,
notes/P8.4ab-name-page-walk.md); the older tools castle_level_map.py and kampagne_records.py use the extractor's
order, which is one record off.

Output is game-derived numbers only: stdout, or --out under extracted_out/ (gitignored).

Usage (repository root, media in extracted/; no extraction step needed):
  python3 -I tools_src/castle_grid_frame.py                      # table of levels, corners and record levels
  python3 -I tools_src/castle_grid_frame.py --out extracted_out/port/castle_frames.json
  python3 -I tools_src/castle_grid_frame.py --terrain            # flat ground under the buildings, per turn
  python3 -I tools_src/castle_grid_frame.py --selfcheck
"""
import collections
import json
import math
import os
import re
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import archiver_name_walk as walk  # noqa: E402
import castle_anchors as anchors  # noqa: E402
import castle_start_cells as start  # noqa: E402
import cpr_lz_chain as chain  # noqa: E402
import cpr_lz_decode as lz  # noqa: E402
import plateau_words as pw  # noqa: E402

ROOT = os.path.join(HERE, '..')
GRID_W, GRID_H = 32, 24
UNIT = 0x100           # world units per grid cell
SIZE_VA = 0x536480     # signed byte per building type: footprint edge in grid cells
TYPES = 0x36
FIRST_WEAPON = 0x22    # types from here on stand on a building cell
PALACE = 0x1D
FLAG_VA = 0x5364B7     # chapter * 8 + n: the k = 2 record is requested (notes/P8.3cg)
SLOT_BYTES = 0x400
ID_OFF = 0xAC
NO_PLATEAU = 255
PLATEAU_RE = re.compile(r'Data\\Plateaus\\plateau\.(\d+)', re.I)
RECORD_RE = re.compile(r'Data\\Kampagne\\Lv(\d+)_(\d+)_(\d)\.odn', re.I)


def to_world(col, row, typ, x, y):
    """World (x, z) of the grid point (x, y) (in cells, fractions allowed) of a castle at start cell (col, row)."""
    cx, cz = col * start.CELL, -row * start.CELL
    dx, dz = {0: (x, -y), 1: (-y, -x), 2: (-x, y), 3: (y, x)}[typ]
    return cx + dx * UNIT, cz + dz * UNIT


def load_exe(path):
    with open(path, 'rb') as f:
        b = f.read()
    size_off, flag_off = start.va_to_off(b, SIZE_VA), start.va_to_off(b, FLAG_VA)
    return b, [start.signed(v) for v in b[size_off:size_off + TYPES]], b[flag_off:flag_off + 0x40]


def load_archive(path):
    """Plateau id -> decoded word fields (None when the list has no end in its slot), (c, n, k) -> record bytes."""
    with open(path, 'rb') as f:
        d = f.read()
    plateaus, records = {}, {}
    count = int.from_bytes(d[walk.HEADER_UNIT + 8:walk.HEADER_UNIT + 12], 'little')
    units = [walk.walk_unit(d, walk.HEADER_UNIT, count, len(d))[0]] + [p['recs'] for p in walk.dll_pairs(d)]
    for rec in (r for unit in units for r in unit):
        plateau, record = PLATEAU_RE.fullmatch(rec['name']), RECORD_RE.fullmatch(rec['name'])
        if (not plateau and not record) or rec['off'] in (0, walk.NO_OFF):
            continue
        if rec['kind'] == 2:
            data, _ = lz.decode_entry(d, rec['off'])
        else:
            data = d[rec['off']:rec['off'] + rec['size']]
        if record:
            records[tuple(map(int, record.groups()))] = data
        else:
            words, ended = pw.decode_words(data[:SLOT_BYTES])
            plateaus[int(plateau[1])] = [pw.fields(w) for w in words] if ended else None
    return plateaus, records


def requested(key, flags):
    """Whether FUN_0040d413 asks for this record: k = 1 except chapter 5 with n > 8, k = 2 behind the flag."""
    c, n, k = key
    if k == 1:
        return not (c == 5 and n > 8)
    return 1 <= c <= 5 and flags[c * 8 + n] != 0


def palace_centre(castle, words, sizes):
    p = next(w for w in words if w['op'] == PALACE)
    half = sizes[PALACE] / 2
    return tuple(int(v) for v in to_world(*castle, p['x'] + half, p['y'] + half))


def frames(exe, sizes, plateaus, records, flags):
    levels = []
    for level in range(anchors.LEVELS):
        castles = []
        for player, (col, row, typ) in enumerate(start.castle_triples(exe, level)):
            castles.append({'player': player, 'col': col, 'row': row, 'type': typ,
                            'corner': list(to_world(col, row, typ, 0, 0)),
                            'xStep': [b - a for a, b in zip(to_world(col, row, typ, 0, 0), to_world(col, row, typ, 1, 0))],
                            'yStep': [b - a for a, b in zip(to_world(col, row, typ, 0, 0), to_world(col, row, typ, 0, 1))]})
        levels.append({'level': level, 'castles': castles})
    missions = []
    for key, data in sorted(records.items()):
        castles = []
        for player, pid in enumerate(data[ID_OFF:ID_OFF + 4]):
            words = plateaus.get(pid)
            if pid == NO_PLATEAU or not words:
                continue
            c = levels[data[0]]['castles'][player]
            palace = palace_centre((c['col'], c['row'], c['type']), words, sizes)
            centre = start.centre(start.footprint(c['col'], c['row'], c['type']))
            castles.append({'player': player, 'plateau': pid, 'palace': list(palace),
                            'palaceFromCentre': [palace[0] - centre[0], palace[1] - centre[1]]})
        missions.append({'record': 'Lv%d_%d_%d' % key, 'requested': requested(key, flags), 'level': data[0],
                         'castles': castles})
    return {'unit': UNIT, 'grid': [GRID_W, GRID_H], 'sizes': sizes, 'levels': levels, 'missions': missions}


def overlaps(words, sizes):
    """Grid cells of one list that two buildings share, and buildings that leave the grid."""
    used, outside = collections.Counter(), 0
    for w in words:
        n = sizes[w['op']]
        if w['op'] >= FIRST_WEAPON:
            continue
        outside += w['x'] + n > GRID_W or w['y'] + n > GRID_H
        used.update((w['x'] + i, w['y'] + j) for i in range(n) for j in range(n))
    return sum(v > 1 for v in used.values()), outside


def height_grids(path):
    """Level -> 128 x 128 int16 heights, node (col, row) at index (row + 64) * 128 + col + 64 (port collision.ts)."""
    with open(path, 'rb') as f:
        d = f.read()
    grids = {}
    for rec in (r for p in walk.dll_pairs(d) for r in p['recs']):
        m = walk.LEVEL_RE.fullmatch(rec['name'])
        if m and m[2] == 'pln':
            grids[int(m[1])] = struct.unpack_from('<16384h', chain.decode_chain(d, rec['off'])[0], 4)
    return grids


def terrain_flatness(exe, sizes, plateaus, records, flags, grids, turn):
    """(buildings on level ground, buildings) over the requested records, with the castle types turned by `turn`."""
    flat = total = 0
    placed = {(r[0], p, r[ID_OFF + p]) for k, r in records.items() if requested(k, flags) for p in range(4)}
    for level, player, pid in placed:
        col, row, typ = start.castle_triples(exe, level)[player]
        for w in plateaus.get(pid) or ():
            if w['op'] >= FIRST_WEAPON:
                continue
            n = sizes[w['op']]
            a = to_world(col, row, (typ + turn) % 4, w['x'], w['y'])
            b = to_world(col, row, (typ + turn) % 4, w['x'] + n, w['y'] + n)
            cols, rows = ([math.floor(min(v) / start.CELL) + 64, math.ceil(max(v) / start.CELL) + 64] for v in zip(a, b))
            nodes = {grids[level][r * 128 + c] for r in range(rows[0], rows[1] + 1) for c in range(cols[0], cols[1] + 1)
                     if 0 <= r < 128 and 0 <= c < 128}
            total += 1
            flat += len(nodes) == 1
    return flat, total


def selfcheck(exe, sizes, plateaus, records, flags, doc):
    # 1. The turned grid fills the start-table rectangle exactly: 768 distinct cells, none outside.
    for lv in doc['levels']:
        for c in lv['castles']:
            castle = (c['col'], c['row'], c['type'])
            x0, x1, y0, y1 = start.footprint(*castle)
            cells = {tuple(int(v) for v in to_world(*castle, x + .5, y + .5))
                     for x in range(GRID_W) for y in range(GRID_H)}
            assert len(cells) == GRID_W * GRID_H, (lv['level'], c)
            assert all(x0 <= x <= x1 and y0 <= z <= y1 for x, z in cells), (lv['level'], c)
    # 2. The size table fits every list: no two buildings share a cell and none leaves the grid.
    lists = {i: w for i, w in plateaus.items() if w}
    assert len(plateaus) == 256 and len(lists) == 145, (len(plateaus), len(lists))
    assert all(sum(w['op'] == PALACE for w in v) == 1 for v in lists.values())
    assert sizes[PALACE] == 4
    assert all(overlaps(w, sizes) == (0, 0) for w in lists.values())
    # 3. Records in the archive reader's order.
    assert len(records) == 74 and all(r[0] < anchors.LEVELS for r in records.values())
    asked = {k: r for k, r in records.items() if requested(k, flags)}
    short = sorted(k for k, r in records.items() if len(r) < 0x144)
    assert short == [(1, 4, 2), (2, 3, 2), (2, 8, 2)] and not any(k in asked for k in short), short
    missing = {k for k, r in records.items() for i in r[ID_OFF:ID_OFF + 4] if i != NO_PLATEAU and i not in lists}
    assert missing == {(3, 3, 2), (5, 13, 1)} and not missing & set(asked), missing
    assert len(asked) == 63, len(asked)
    ids = [i for n in range(1, 9) for i in sorted(records[1, n, 1][ID_OFF:ID_OFF + 4]) if i != NO_PLATEAU]
    assert ids == list(range(19)), ids   # chapter 1 uses the plateaus 0..18 in mission order
    unused = sorted(set(range(anchors.LEVELS)) - {r[0] for r in asked.values()})
    assert unused == [6, 7, 11, 13, 20, 27], unused
    first = next(m for m in doc['missions'] if m['record'] == 'Lv1_1_1')
    assert first['level'] == 0 and [c['player'] for c in first['castles']] == [0, 3]
    # 4. The terrain agrees with the turn of the castle type, and with none of the other three.
    grids = height_grids(os.path.join(ROOT, 'extracted', 'Data', 'Main.cpr'))
    flat = [terrain_flatness(exe, sizes, plateaus, records, flags, grids, turn) for turn in range(4)]
    assert len(grids) == 28 and flat == [(6662, 6685), (1815, 6685), (1363, 6685), (2065, 6685)], flat
    print('castle_grid_frame selfcheck ok: 112 castles x 768 cells fill their rectangles; 145 lists without overlap; '
          '74 records, 63 requested; 6662 of 6685 buildings on level ground; levels without a requested record: %s' % unused)


def main(argv):
    exe, sizes, flags = load_exe(os.path.join(ROOT, start.DEFAULT_EXE))
    plateaus, records = load_archive(os.path.join(ROOT, 'extracted', 'Data', 'Main.cpr'))
    doc = frames(exe, sizes, plateaus, records, flags)
    if '--selfcheck' in argv:
        selfcheck(exe, sizes, plateaus, records, flags, doc)
    elif '--terrain' in argv:
        grids = height_grids(os.path.join(ROOT, 'extracted', 'Data', 'Main.cpr'))
        for turn in range(4):
            flat, total = terrain_flatness(exe, sizes, plateaus, records, flags, grids, turn)
            print('type + %d: %d of %d buildings on level ground' % (turn, flat, total))
    elif '--out' in argv:
        out = argv[argv.index('--out') + 1]
        os.makedirs(os.path.dirname(out) or '.', exist_ok=True)
        with open(out, 'w', encoding='utf-8') as f:
            json.dump(doc, f, separators=(',', ':'))
        print('%s: %d levels, %d records' % (out, len(doc['levels']), len(doc['missions'])))
    else:
        for lv in doc['levels']:
            print('Level%02d' % lv['level'], *('p%d type %d corner (%d, %d)' % (c['player'], c['type'], *c['corner'])
                                               for c in lv['castles']), sep='  ')
        for m in doc['missions']:
            print(m['record'], 'level', m['level'], '' if m['requested'] else '(never requested)',
                  *('p%d plateau %d palace-centre (%d, %d)' % (c['player'], c['plateau'], *c['palaceFromCentre'])
                    for c in m['castles']), sep='  ')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
