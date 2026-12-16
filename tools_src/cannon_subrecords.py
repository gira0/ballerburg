# P4.1d: 12-byte sub-records at player record +0xc2 and the 32x24 cell grid at +0xcd8 of
# Ballerburg.exe, as read from the Ghidra decompile of FUN_00408620, FUN_0042cff0 and FUN_00449a90.
# Only addresses, offsets and arithmetic; no game bytes are read or embedded.
#
# Usage (run with -I):
#   python3 -I tools_src/cannon_subrecords.py [--selfcheck]
import sys

PLAYER_BASE = 0x0237F42C      # flag byte of player record 0 (FUN_00408620)
STRIDE = 0x160C               # player record size
SUB_OFF = 0xC2                # sub-record array start inside a player record
SUB_STRIDE = 0x0C
SUB_MAX = 200                 # cell bytes < 200 are valid sub-record indices (FUN_0042cff0: `< 200`)
CELL_EMPTY = 0xFE             # cell byte 0xfe = no sub-record (FUN_0042cff0: `< 0xfe`)
GRID_OFF = 0xCD8              # grid base: VA 0x02380104 minus PLAYER_BASE
GRID_COLS = 0x20              # x runs 0..0x1f (FUN_0042cff0: `param_2 < 0x1f` for x+1)
GRID_ROWS = 0x18              # y runs 0..0x17, row stride 0x18 (FUN_0042cff0: `param_3 < 0x17`)

SUB_FIELDS = {
    'state_u16': (0x0, 2, 'state; state >> 10 selects a class 0..0x3f (FUN_0042cff0, FUN_00449a90)'),
    'flags_u16': (0x2, 2, 'bits 14..15 checked in FUN_00449a90 (`>> 0xe == 0`); FUN_00408620 ands 0x3000'),
    'value_u8': (0x4, 1, 'clamped to DAT_0053516c[state] in FUN_00408620 (hit or damage value)'),
    'reset_u8': (0x5, 1, 'set to 0 in FUN_00408620 (unnamed)'),
}


def va_to_grid_offset(va):
    return va - PLAYER_BASE


def selfcheck():
    # Grid base: the cell byte of (x, y) is at VA 0x02380104 + y + x*0x18 (per player, + k*0x160c).
    assert va_to_grid_offset(0x02380104) == GRID_OFF
    # Neighbour reads in FUN_0042cff0: y-1 is 0x02380103, y+1 is 0x02380105 (same row stride).
    assert va_to_grid_offset(0x02380103) == GRID_OFF - 1
    assert va_to_grid_offset(0x02380105) == GRID_OFF + 1
    # Grid lies inside the player record and does not overlap the sub-record array.
    grid_end = GRID_OFF + GRID_COLS * GRID_ROWS
    assert grid_end <= STRIDE, (hex(grid_end), hex(STRIDE))
    sub_end = SUB_OFF + SUB_MAX * SUB_STRIDE
    assert sub_end <= GRID_OFF, (hex(sub_end), hex(GRID_OFF))
    # Sub-record fields fit in the 12-byte entry.
    for name, (off, size, _) in SUB_FIELDS.items():
        assert off + size <= SUB_STRIDE, name
    # The sub-record byte field at +4 is DAT_0237f4f2 in FUN_00408620 (sub 0 base is DAT_0237f4ee).
    assert va_to_grid_offset(0x0237F4EE) == SUB_OFF
    assert va_to_grid_offset(0x0237F4F2) == SUB_OFF + 4
    assert va_to_grid_offset(0x0237F4F0) == SUB_OFF + 2
    # Four players, record stride 0x160c; the grid of player 3 ends inside the 4 record span.
    assert 4 * STRIDE > GRID_OFF + GRID_COLS * GRID_ROWS
    print('selfcheck ok: grid %dx%d at +0x%x, sub-records 0..%d at +0x%x, stride 0x%x'
          % (GRID_COLS, GRID_ROWS, GRID_OFF, SUB_MAX - 1, SUB_OFF, STRIDE))


def main(argv):
    if '--selfcheck' in argv:
        selfcheck()
        return 0
    for name, (off, size, note) in SUB_FIELDS.items():
        print('sub+0x%x %-10s %d %s' % (off, name, size, note))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
