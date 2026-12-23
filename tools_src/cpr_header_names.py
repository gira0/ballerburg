#!/usr/bin/env python3
# Header directory of Main.cpr in the game's record order (P8.3ch). Stdlib only, no REA.
#
# Archiver.dll stores a record as `u32 off | u32 size | u32 kind | name\0`, starting at unit+0x10
# (writer FUN_100039b0 and open routine FUN_10003d30, notes/P8.4ad-name-table-writer.md and
# notes/P8.4ab-name-page-walk.md). The header unit is at 0x20, so its first record is at 0x30.
# cpr_dir_map.walk and cpr_lz_decode.read_directory start at the first NAME (0x3C) and take the
# (off, size, kind) that FOLLOWS it, so they give name k the data of name k+1.
# Prints names, offsets and counts only, never payload bytes.
#
# Usage:
#   python3 -I tools_src/cpr_header_names.py [Main.cpr]
#   python3 -I tools_src/cpr_header_names.py --selfcheck [Main.cpr]
import math
import os
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import cpr_dir_map as M  # noqa: E402

DEFAULT = os.path.join(HERE, '..', 'extracted', 'Data', 'Main.cpr')
UNIT = 0x20
MAGIC = b'ASCARON_ARCHIVE V0.9'


def walk(d):
    """Return (records, end): records of the header unit in the game's order."""
    assert d[:len(MAGIC)] == MAGIC, 'bad magic'
    capacity, _used, count, _extent = struct.unpack_from('<4I', d, UNIT)
    pos, recs = UNIT + 0x10, []
    for _ in range(count):
        off, size, kind = struct.unpack_from('<3I', d, pos)
        end = d.index(b'\x00', pos + 12)
        recs.append({'name': d[pos + 12:end].decode('latin1'), 'off': off, 'size': size, 'kind': kind})
        pos = end + 1
    assert pos <= UNIT + capacity
    return recs, pos


def sine_error(d, rec):
    """Largest distance of a 4096-entry u16 table from 4096 * sin(2 pi i / 4096), signed."""
    vals = struct.unpack_from('<4096h', d, rec['off'])
    return max(abs(v - 4096 * math.sin(2 * math.pi * i / 4096)) for i, v in enumerate(vals))


def selfcheck(path):
    d = open(path, 'rb').read()
    recs, end = walk(d)
    by = {r['name'].split('\\')[-1]: r for r in recs}
    print('records %d, walk ends at %#x, first %s at %#x' % (len(recs), end, recs[0]['name'], recs[0]['off']))
    assert len(recs) == 113 and len(by) == 113
    # the directory ends exactly where the first record's body starts
    assert end == recs[0]['off'] == 0x1020 and recs[0]['name'] == 'Data\\ml_phrasen.dat'
    # every record stays inside the file: no "special" last record is needed
    assert all(r['off'] + r['size'] <= len(d) for r in recs)
    old, _ = M.walk(d)
    shifted = sum(1 for k in range(112) if old[k]['name'] == recs[k]['name'] and old[k]['off'] == recs[k + 1]['off'])
    print('old walk: %d of 112 names carry the next record\'s offset' % shifted)
    assert shifted == 112
    # name independent of the loader: sinelist.dat must be a sine table, Shading27.dat an LZ entry
    s = by['sinelist.dat']
    err = sine_error(d, s)
    print('sinelist.dat: off %#x, size %d, largest distance from 4096*sin %.2f' % (s['off'], s['size'], err))
    assert s['size'] == 8192 and err <= 1.0
    assert by['Shading27.dat']['kind'] == 2 and by['Shading26.dat']['kind'] == 2
    # the FF FF FF FF stub is plateau.-1 ("no plateau"), not a campaign level
    p = by['plateau.-1']
    assert p['size'] == 4 and d[p['off']:p['off'] + 4] == b'\xff' * 4
    print('selfcheck ok')
    return 0


def main(argv):
    args = [a for a in argv if not a.startswith('--')]
    path = args[0] if args else DEFAULT
    if '--selfcheck' in argv:
        return selfcheck(path)
    for r in walk(open(path, 'rb').read())[0]:
        print('%-40s off %#9x size %6d kind %d' % (r['name'], r['off'], r['size'], r['kind']))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
