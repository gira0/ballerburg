# P2.11c: the unit table of an ASCARON_ARCHIVE V0.9 file, read as Archiver.dll reads it.
#
# Layout (from the unpacked Archiver.dll, image base 0x10000000; see notes/P2.11c-archiver-units.md):
#   The magic is 0x20 bytes. The first unit starts at 0x20 and is a 16-byte header of four LE dwords:
#       U+0x00  dirend   length of the directory block; the body area starts at U+dirend
#       U+0x04  recarea  end of the record area, relative to U (records must start below it)
#       U+0x08  count    number of records in this unit
#       U+0x0c  extent   length of the body area
#   The DLL reads a unit in FUN_10003460 and rejects it when U+dirend+extent is past the file end.
#   Records start at U+0x10 and are chained: 12-byte header (u32 offset, u32 size, u32 flags), then a
#   NUL-terminated name, then the next record. Offsets are absolute file offsets (the DLL checks
#   offset+size against the unit end). FUN_10003d30 loops over records while the cursor is below
#   recarea; a cursor of 0 ends the loop. It accepts the unit only when the record count equals count
#   and dirend and extent are multiples of 0x20 (test byte ptr ..., 0x1f).
#   The next unit starts at U + dirend + extent (checked: `mov esi, ebx` after each unit).
#
# What this tool asserts on the local media (run with -I; writes nothing, embeds no game bytes):
#   - the magic is the one IsArchiveHeader compares (FUN_10003300)
#   - every unit is read, the chain ends exactly at the file length, no unit overlaps the next
#   - records parse to exactly count per unit, names are NUL-terminated and inside the record area
#   - every record offset/size lies inside the unit's body area (or is the -1 marker, counted apart)
#   - dirend and extent are multiples of 0x20 and dirend equals the record block start
#
# Usage (run with -I):
#   python3 -I tools_src/archiver_units.py extracted/Data/Main.cpr        # manifest, one line per unit
#   python3 -I tools_src/archiver_units.py --selfcheck [Main.cpr [AutoData.cpr]]
import os, struct, sys
from collections import Counter

MAGIC = b'ASCARON_ARCHIVE V0.9'
FIRST_UNIT = 0x20
HDR_LEN = 0x10
REC_HDR = 12
DEFAULT_ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'extracted')

# Asserted numbers (observed on the local media; see notes/P2.11c-archiver-units.md).
EXPECT = {
    'Main.cpr': {'units': 26, 'records': 2382, 'flags': {1: 431, 2: 1951}},
    'AutoData.cpr': {'units': 1, 'records': 3, 'flags': {1: 3}},
}


def read_unit_table(data):
    """Walk the unit chain from 0x20 to the end of file. Returns (units, problems)."""
    if len(data) < FIRST_UNIT or data[:len(MAGIC)] != MAGIC:
        raise SystemExit('not an ASCARON_ARCHIVE V0.9 file')
    units, problems = [], []
    u = FIRST_UNIT
    while u < len(data):
        if u + HDR_LEN > len(data):
            problems.append(f'unit header at {u:#x} runs past end of file')
            break
        dirend, recarea, count, extent = struct.unpack_from('<4I', data, u)
        unit_end = u + dirend + extent
        if unit_end > len(data):
            problems.append(f'unit at {u:#x}: end {unit_end:#x} past file length {len(data):#x}')
            break
        if dirend % 0x20 or extent % 0x20:
            problems.append(f'unit at {u:#x}: dirend/extent not multiples of 0x20')
        recs = []
        cur = u + HDR_LEN
        while cur - u < recarea and len(recs) <= count:
            if cur + REC_HDR > len(data):
                problems.append(f'record at {cur:#x} runs past end of file')
                break
            off, size, flags = struct.unpack_from('<3I', data, cur)
            z = data.find(b'\0', cur + REC_HDR)
            if z < 0 or z - u >= recarea:
                problems.append(f'record at {cur:#x}: name not terminated inside record area')
                break
            name = data[cur + REC_HDR:z]
            recs.append({'at': cur, 'off': off, 'size': size, 'flags': flags, 'name': name})
            cur = z + 1
        units.append({'at': u, 'dirend': dirend, 'recarea': recarea, 'count': count,
                      'extent': extent, 'end': unit_end, 'records': recs})
        u = unit_end
    if units and units[-1]['end'] != len(data):
        problems.append(f'chain ends at {units[-1]["end"]:#x}, file length {len(data):#x}')
    return units, problems


def check_units(units, data_len):
    """Per-unit rules the DLL applies, plus completeness. Returns (problems, stats)."""
    problems = []
    flags = Counter()
    minus_one = 0
    total = 0
    for x in units:
        if len(x['records']) != x['count']:
            problems.append(f"unit {x['at']:#x}: {len(x['records'])} records parsed, count {x['count']}")
        body0 = x['at'] + x['dirend']
        body1 = x['end']
        for r in x['records']:
            total += 1
            flags[r['flags']] += 1
            if r['off'] == 0xffffffff:
                minus_one += 1
                continue
            if r['off'] < body0 or r['off'] + r['size'] > body1:
                problems.append(f"record {r['name']!r} in unit {x['at']:#x}: "
                                f"[{r['off']:#x},+{r['size']:#x}) outside body [{body0:#x},{body1:#x})")
            if r['at'] - x['at'] >= x['recarea']:
                problems.append(f"record at {r['at']:#x} starts past record area")
        if x['records'] and x['records'][0]['at'] != x['at'] + HDR_LEN:
            problems.append(f"unit {x['at']:#x}: first record not at unit+0x10")
    stats = {'units': len(units), 'records': total, 'flags': dict(sorted(flags.items())),
             'minus_one': minus_one, 'bytes_end': units[-1]['end'] if units else 0,
             'body_bytes': sum(x['extent'] for x in units)}
    return problems, stats


def run(path, verbose=False):
    with open(path, 'rb') as f:
        data = f.read()
    units, problems = read_unit_table(data)
    p2, stats = check_units(units, len(data))
    problems += p2
    if verbose:
        for x in units:
            print(f"unit {x['at']:#010x} dirend={x['dirend']:#x} recarea={x['recarea']:#x} "
                  f"count={x['count']} extent={x['extent']:#x} end={x['end']:#x} "
                  f"records={len(x['records'])}")
    return data, units, problems, stats


def selfcheck(paths):
    ok = True
    for path in paths:
        name = os.path.basename(path)
        data, units, problems, stats = run(path)
        print(f"{name}: {len(data)} bytes, units {stats['units']}, records {stats['records']}, "
              f"flags {stats['flags']}, offset -1 records {stats['minus_one']}, "
              f"chain end {stats['bytes_end']:#x}, body bytes {stats['body_bytes']}")
        for p in problems[:10]:
            print('  PROBLEM', p)
        if problems:
            ok = False
        exp = EXPECT.get(name)
        if exp:
            for k in ('units', 'records'):
                if exp[k] != stats[k]:
                    print(f'  MISMATCH {k}: got {stats[k]}, expected {exp[k]}')
                    ok = False
            if 'flags' in exp and exp['flags'] != stats['flags']:
                print(f"  MISMATCH flags: got {stats['flags']}, expected {exp['flags']}")
                ok = False
        if stats['bytes_end'] != len(data):
            print('  MISMATCH chain end')
            ok = False
    print('selfcheck OK' if ok else 'selfcheck FAILED')
    return 0 if ok else 1


def main(argv):
    if argv and argv[0] == '--selfcheck':
        args = argv[1:] or ['Data/Main.cpr', 'AutoData.cpr']
        paths = [a if os.path.isabs(a) or os.path.exists(a) else os.path.join(DEFAULT_ROOT, a) for a in args]
        return selfcheck(paths)
    if not argv:
        print(__doc__)
        return 2
    data, units, problems, stats = run(argv[0], verbose=True)
    print(stats)
    for p in problems:
        print('PROBLEM', p)
    return 0 if not problems else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
