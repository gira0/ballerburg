# P4.1da: block class tables of Ballerburg.exe (DAT_00534f18, DAT_0053516c) and the castle
# cell owner, decoded at run time from the local game file. No game bytes are embedded.
#
# Usage (run with -I):
#   python3 -I tools_src/block_classes.py [path/to/Ballerburg.exe] [--selfcheck]
# Without a path it reads extracted/exe/Ballerburg.exe.
import struct
import sys

IMAGE_BASE = 0x400000
TABLE_OFFSET_VA = 0x00534F18   # int16 per class 0..14: muzzle height offset (FUN_0041efb0, `* 2` index)
TABLE_CAP_VA = 0x0053516C     # byte per event state 0..14: value cap (FUN_00408620)
CLASS_COUNT = 15
STATE_COUNT = 15
PLAYER_BASE = 0x0237F42C      # player record 0 (FUN_00408620); records are 0x160c apart
STRIDE = 0x160C
GRID_VA = 0x02380104          # cell index map of player 0 (FUN_0042cff0); cell = x*0x18 + y


def read_va(data, sections, va, size):
    for vaddr, vsize, raw_off, raw_size in sections:
        if vaddr <= va and va + size <= vaddr + min(vsize, raw_size):
            off = raw_off + (va - vaddr)
            return data[off:off + size]
    raise ValueError('VA 0x%x not in a file-backed section' % va)


def pe_sections(data):
    assert data[:2] == b'MZ'
    pe = struct.unpack_from('<I', data, 0x3C)[0]
    assert data[pe:pe + 4] == b'PE\0\0'
    nsec = struct.unpack_from('<H', data, pe + 6)[0]
    opt = struct.unpack_from('<H', data, pe + 20)[0]
    base = struct.unpack_from('<I', data, pe + 24 + 28)[0]
    assert base == IMAGE_BASE, hex(base)
    secs = []
    for i in range(nsec):
        o = pe + 24 + opt + i * 40
        vsize, vaddr, rsize, roff = struct.unpack_from('<IIII', data, o + 8)
        secs.append((base + vaddr, vsize, roff, rsize))
    return secs


def decode(path):
    data = open(path, 'rb').read()
    secs = pe_sections(data)
    offset = struct.unpack('<%dh' % CLASS_COUNT, read_va(data, secs, TABLE_OFFSET_VA, 2 * CLASS_COUNT))
    cap = tuple(read_va(data, secs, TABLE_CAP_VA, STATE_COUNT))
    return offset, cap


def selfcheck(offset, cap):
    assert len(offset) == CLASS_COUNT and len(cap) == STATE_COUNT
    # Classes 0..5 share one value, 6..11 another, then 12, 13 and 14 each have their own.
    assert offset[0:6] == (0x2EF,) * 6, offset
    assert offset[6:12] == (0x3FF,) * 6, offset
    assert offset[12] == offset[14] == 0x3B1 and offset[13] == 0x4F2, offset
    # States 0..5 cap at 0x28, 6..11 at 0x3c; 12 at 0x48, 13 at 0x60, 14 at 0x80.
    assert cap[0:6] == (0x28,) * 6 and cap[6:12] == (0x3C,) * 6, cap
    assert cap[12:15] == (0x48, 0x60, 0x80), cap
    # Grid and record arithmetic (same as tools_src/cannon_subrecords.py).
    assert GRID_VA - PLAYER_BASE == 0xCD8
    assert 4 * STRIDE > 0xCD8 + 0x300
    print('selfcheck ok: 15 classes, offset %s, caps %s' % (
        [hex(v) for v in offset], ['0x%x' % c for c in cap]))


def main(argv):
    import os
    here = os.path.dirname(os.path.abspath(__file__))
    default = os.path.join(here, '..', 'extracted', 'exe', 'Ballerburg.exe')
    args = [a for a in argv[1:] if not a.startswith('--')]
    path = args[0] if args else default
    if not os.path.exists(path):
        if '--selfcheck' in argv:
            print('selfcheck skipped: no game file at %s' % path)
            return 0
        print(__doc__)
        return 1
    offset, cap = decode(path)
    if '--selfcheck' in argv:
        selfcheck(offset, cap)
        return 0
    for c in range(CLASS_COUNT):
        print('class %2d  muzzle offset %5d' % (c, offset[c]))
    for s in range(STATE_COUNT):
        print('state %2d  value cap 0x%02x' % (s, cap[s]))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
