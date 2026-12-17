# P4.1c: castle table layout (4 records, stride 0x48) of Ballerburg.exe, as read from the Ghidra decompile
# of FUN_0049d9f0 (per-side setup), FUN_0049a300 (network state update, case 0x1c) and FUN_00436330
# (castle images, Wappen loop). Prints field offsets and checks their arithmetic.
# No game bytes are read or embedded: addresses and offsets only.
#
# Usage (run with -I):
#   python3 -I tools_src/castle_record_layout.py [--selfcheck]
import sys

TABLE_PTR = 0x02219B99        # `puVar10` loop pointer in FUN_0049d9f0 (&DAT_02219b99 + k*0x48)
OWNER_BASE = 0x02219B98       # `&DAT_02219b98` used as the owner byte in FUN_0049a300 (`(&DAT_02219b98)[iVar20]`)
STRIDE = 0x48                 # `k * 0x48` in FUN_0049a300, FUN_0049d9f0 and FUN_0049bca0
COUNT = 4                     # FUN_0049d9f0 loop `do {...} while ((int)puVar10 < 0x2219cb8)`: 4 records
RECORD_BASE = 0x02219B58      # first record start: NAME pointer = puVar10 - 0x41 with puVar10 = TABLE_PTR
END = 0x02219CB8              # loop end bound, `0x2219cb8`

# Fields, offset from the record start (RECORD_BASE + k*STRIDE). Offsets are derived from the code:
# the loop variable is puVar10 = RECORD_BASE + 0x41 + k*STRIDE, so puVar10[-n] is record offset 0x41-n.
FIELDS = {
    'name':        (0x00, 'char[61]', 'NUL-terminated name; FUN_0049d9f0 passes puVar10-0x41 to FUN_004b8b92 (CString copy into DAT_0237f3e0 + i*0x10)'),
    'selector':    (0x3D, 'byte',     'puVar10[-4]; 0 = random 0..3, else value-1 -> DAT_0239988a[i] (switch 0..3 picks item bit)'),
    'raw_a':       (0x3E, 'byte',     'puVar10[-3]; copied to DAT_02399884[i+2]'),
    'raw_b':       (0x3F, 'byte',     'puVar10[-2]; copied to DAT_02399880[i+2] as raw+1, or 0 when raw == 0xfe; first loop tests 0xff here'),
    'owner':       (0x40, 'byte',     'puVar10[-1]; player slot 0..3, 0xff = empty; FUN_0049a300 reads it as a castle index'),
    'side_id':     (0x41, 'byte',     'puVar10[0]; copied to player record DAT_02380a1c[i*0x160c] (P4.1b side_id, +0x15f0 from its base)'),
    'net_a':       (0x45, 'byte',     'written from network message byte +0x10 (case 0x1b, FUN_0049a300) via (&DAT_02219b9d)[k*0x48]'),
    'net_b':       (0x46, 'byte',     'written from network message byte +0x11 (case 0x1b) via (&DAT_02219b9e)[k*0x48]'),
}

# Network state block (FUN_0049a300 case 0x1c): payload offset -> (global base, stride per castle index, width).
# The castle index is `(char)owner` (0..3). Names are Ghidra labels. Semantics not verified.
NET_STATE_FIELDS = {
    0x1C: ('DAT_023809f0', 0x583, 4),
    0x20: ('DAT_023809f8', 0x583, 4),
    0x24: ('DAT_023809fc', 0x583, 4),
    0x28: ('DAT_02380a00', 0x583, 4),
    0x2C: ('DAT_02380a04', 0x583, 4),
    0x30: ('DAT_02380a08', 0x583, 4),
    0x34: ('DAT_0237f420', 0x583, 4),
    0x38: ('DAT_02380a10', 0x583, 4),
    0x3C: ('DAT_02380a0c', 0x583, 4),
    0x40: ('DAT_023809ea', 0xB06, 2),
    0x42: ('DAT_023809ec', 0xB06, 2),
    0x44: ('DAT_0237f4a8', 0xB06, 2),
    0x46: ('DAT_023809ee', 0xB06, 2),
}


def selfcheck():
    # Loop pointer relations (FUN_0049d9f0): the name pointer is puVar10 - 0x41 and owner is puVar10[-1].
    assert TABLE_PTR - 0x41 == RECORD_BASE
    assert TABLE_PTR - 1 == OWNER_BASE == RECORD_BASE + 0x40
    assert TABLE_PTR - 4 == RECORD_BASE + 0x3D    # selector
    assert TABLE_PTR - 3 == RECORD_BASE + 0x3E    # raw_a
    assert TABLE_PTR - 2 == RECORD_BASE + 0x3F    # raw_b
    assert TABLE_PTR == RECORD_BASE + 0x41        # side_id
    # Loop count: the pointer runs from TABLE_PTR in steps of STRIDE and leaves the loop past END (exclusive bound + 1).
    assert TABLE_PTR + COUNT * STRIDE == END + 1, hex(TABLE_PTR + COUNT * STRIDE)
    # FUN_0049a300 indexes the same table as OWNER_BASE + k*STRIDE; the same record count applies there.
    assert OWNER_BASE + COUNT * STRIDE == END
    # Field spans sit inside one record and do not overlap.
    spans = sorted((off, off + size) for off, size in [(0x00, 61), (0x3D, 1), (0x3E, 1), (0x3F, 1), (0x40, 1), (0x41, 1), (0x45, 1), (0x46, 1)])
    for (a0, a1), (b0, b1) in zip(spans, spans[1:]):
        assert a1 <= b0, (a0, a1, b0, b1)
    assert spans[-1][1] <= STRIDE
    # Network state block (case 0x1c): 9 four-byte fields at 0x1c..0x3c, 4 two-byte fields at 0x40..0x46.
    wide = sorted(o for o, v in NET_STATE_FIELDS.items() if v[2] == 4)
    narrow = sorted(o for o, v in NET_STATE_FIELDS.items() if v[2] == 2)
    assert wide == list(range(0x1C, 0x40, 4)) and len(wide) == 9, wide
    assert narrow == [0x40, 0x42, 0x44, 0x46], narrow
    assert all(v[1] in (0x583, 0xB06) for v in NET_STATE_FIELDS.values())
    print('selfcheck ok: %d castle records, stride 0x%x, record base 0x%08x, owner at +0x40, '
          '%d network fields' % (COUNT, STRIDE, RECORD_BASE, len(NET_STATE_FIELDS)))


def main(argv):
    if '--selfcheck' in argv:
        selfcheck()
        return 0
    for k in range(COUNT):
        base = RECORD_BASE + k * STRIDE
        print('castle %d record at 0x%08x' % (k, base))
    for name, (off, kind, note) in sorted(FIELDS.items(), key=lambda kv: kv[1][0]):
        print('record+0x%02x %-9s %-9s %s' % (off, name, kind, note))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
