# P2.4f: link the loader's height table (FUN_00436330, 4 + 0x8000 + 0x8000 bytes) to the Main.cpr entry
# named Level<nn>.hmm (65540 bytes). Shows that the 16384 shorts after the 4-byte header are the height grid
# (contiguous, row-major 128 x 128), and that the P2.4c "lo/hi cell" reading is a misreading of the same bytes.
# Input: the directory written by tools_src/cpr_extract.py (extracted_out/cpr/Main/entries/*_Level<nn>.hmm.bin).
# Usage (run with -I):
#   python3 -I tools_src/terrain_table_link.py [entries dir]
#   python3 -I tools_src/terrain_table_link.py --selfcheck [entries dir]
# No game bytes are embedded; output is counts and roughness numbers only.
import glob
import os
import struct
import sys

SIDE = 128
CELLS = SIDE * SIDE
HDR = 4
TABLE = 0x8000
GOOD_LEN = HDR + 2 * TABLE  # 65540, loader's .pln read: 4 + 0x8000 + 0x8000
DEFAULT = os.path.join('extracted_out', 'cpr', 'Main', 'entries')


def entries_of(entries_dir):
    out = {}
    for path in glob.glob(os.path.join(entries_dir, '*_Level*.hmm.bin')):
        name = os.path.basename(path)
        n = int(name.split('_Level')[1][:2])
        out[n] = path
    return out


def roughness(t):
    """Mean absolute difference between 4-neighbours on a 128 x 128 grid."""
    s = 0
    k = 0
    for r in range(SIDE):
        base = r * SIDE
        for c in range(SIDE - 1):
            s += abs(t[base + c] - t[base + c + 1])
            k += 1
    for r in range(SIDE - 1):
        for c in range(SIDE):
            s += abs(t[r * SIDE + c] - t[(r + 1) * SIDE + c])
            k += 1
    return s / k


def layouts(payload):
    """Return the table A (loader's contiguous read), and the two interleaved u16 planes of the same bytes."""
    a = list(struct.unpack_from('<%dh' % CELLS, payload, HDR))
    words = struct.unpack_from('<%dH' % (2 * CELLS), payload, HDR)
    lo = list(words[0::2])
    hi = list(words[1::2])
    return a, lo, hi


def selfcheck(entries_dir):
    found = entries_of(entries_dir)
    assert len(found) == 28, 'expected 28 .hmm entries, found %d' % len(found)
    good = 0
    for n in sorted(found):
        with open(found[n], 'rb') as fh:
            data = fh.read()
        if len(data) != GOOD_LEN:
            assert n == 7, 'level %d: %d bytes, only Level07 is anomalous' % (n, len(data))
            continue
        good += 1
        count = struct.unpack_from('<I', data, 0)[0]
        assert count == CELLS, 'level %d count %d' % (n, count)
        a, lo, hi = layouts(data)
        # Table A is 16384 signed shorts; sign varies per level (Level03 has negatives), so no sign check here.
        ra, rl, rh = roughness(a), roughness(lo), roughness(hi)
        assert ra < rl and ra < rh, 'level %d: table A not the smoothest layout (%.1f, %.1f, %.1f)' % (n, ra, rl, rh)
    assert good == 27, 'expected 27 levels of 65540 bytes, got %d' % good
    # Level00 numbers quoted in notes/P2.4f-terrain-table-link.md
    with open(found[0], 'rb') as fh:
        a, lo, hi = layouts(fh.read())
    assert (min(a), max(a)) == (1007, 6818), 'Level00 table A range %r' % ((min(a), max(a)),)
    assert round(roughness(a), 2) == 87.89, 'Level00 table A roughness %.2f' % roughness(a)
    print('terrain_table_link selfcheck: 27 levels of 65540 bytes; table A is the smoothest layout in all 27;'
          ' Level00 A range 1007..6818, roughness A %.2f vs lo %.2f, hi %.2f' % (roughness(a), roughness(lo), roughness(hi)))


def main(argv):
    if argv[1:2] == ['--selfcheck']:
        selfcheck(argv[2] if len(argv) > 2 else DEFAULT)
        return 0
    entries_dir = argv[1] if len(argv) > 1 else DEFAULT
    found = entries_of(entries_dir)
    for n in sorted(found):
        with open(found[n], 'rb') as fh:
            data = fh.read()
        if len(data) != GOOD_LEN:
            print('Level%02d: %d bytes, skipped' % (n, len(data)))
            continue
        a, lo, hi = layouts(data)
        print('Level%02d: A %d..%d  roughness A %.2f lo %.2f hi %.2f' % (
            n, min(a), max(a), roughness(a), roughness(lo), roughness(hi)))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
