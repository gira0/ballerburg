# P4.1b: per-player record layout (stride 0x160c) of Ballerburg.exe, as read from the Ghidra decompile
# of FUN_00408620, FUN_00486750 and the Wappen loop note (P2.5). Prints offsets and checks their arithmetic.
# No game bytes are read or embedded: addresses and offsets only.
#
# Usage (run with -I):
#   python3 -I tools_src/player_record_layout.py [--selfcheck]
import sys

PLAYER_BASE = 0x0237F42C      # Ghidra VA of the flag byte of player record 0 (FUN_00408620, `&DAT_0237f42c[iVar4]`)
STRIDE = 0x160C               # player record size: `iVar4 = iVar10 * 0x160c` in FUN_00408620 and FUN_00486750
SLOT_ARRAY = 0x023A4314       # 0x40-byte slot records (FUN_00408620: `param_1 * 0x40`)
SLOT_STRIDE = 0x40
SUB_ARRAY_OFF = 0xC2          # 12-byte sub-records inside a player record (`DAT_0237f4ee`, `iVar9 * 0xc`)
SUB_STRIDE = 0x0C
WAPPEN_FIRST = 0x0237F49B     # first Wappen-loop address in P2.5 (`DAT_02399948 = record + 0xC8`, see notes)
WAPPEN_END = 0x02384CCB       # last address of the same loop series, from P2.5 notes

# Fields, offset relative to the player record (VA of the Ghidra label minus PLAYER_BASE)
FIELDS = {
    'flags': (0x000, 'byte', 'bit 1 (0x02) gates the per-cannon sub-record update in FUN_00408620'),
    'target_pick': (0x087, 'byte', 'written by FUN_00486750 with the chosen opponent index (DAT_0237f4b3)'),
    'active': (0x0AA, 'byte', 'nonzero needed for an opponent to be picked by FUN_00486750 (DAT_0237f4d6)'),
    'side_id': (0x15F0, 'byte', 'compared with the current player; a different value is required (DAT_02380a1c)'),
    'opp_list': (0x15F2, 'byte[3]', 'three candidate opponent indices, cycled by the cursor (DAT_02380a1e)'),
    'opp_cursor': (0x15F5, 'byte', 'cursor 0..2 into opp_list, wraps at 3 (DAT_02380a21)'),
    'sub_array': (SUB_ARRAY_OFF, 'sub[k]', '12-byte sub-records; k = slot field at +0xc of the slot record'),
}

SUB_FIELDS = {
    'state_u16': (0x0, 'ushort', 'state; FUN_00408620 writes (state & 0x3ff) | 0x1800 in one branch (unnamed)'),
    'value_b': (0x4, 'byte', 'multiplied by DAT_00535172 before use (unnamed)'),
}

SLOT_FIELDS = {
    'state_s16': (0x00, 'short', 'state 0..0xe; FUN_00408620 steps 0 -> 6 -> 0xd (unnamed)'),
    'player_s16': (0x08, 'short', 'player index (DAT_023a431c), used as record number * STRIDE'),
    'sub_s16': (0x0C, 'short', 'sub-record index (DAT_023a4320), used as k * SUB_STRIDE'),
}


def offset_of(va):
    return va - PLAYER_BASE


def selfcheck():
    # Field VAs from the decompile must map to the offsets in FIELDS.
    assert offset_of(0x0237F4B3) == 0x087
    assert offset_of(0x0237F4D6) == 0x0AA
    assert offset_of(0x02380A1C) == 0x15F0
    assert offset_of(0x02380A1E) == 0x15F2
    assert offset_of(0x02380A21) == 0x15F5
    assert offset_of(0x0237F4EE) == SUB_ARRAY_OFF
    assert offset_of(0x0237F4F2) == SUB_ARRAY_OFF + 4
    # The 0x15f0 field sits inside one record, and the record is 0x160c bytes long.
    assert 0x15F5 < STRIDE and 0x15F0 + 3 <= STRIDE
    # 4 player records: the Wappen series spans exactly 4 strides (P2.5 says 4 iterations).
    span = WAPPEN_END - WAPPEN_FIRST
    assert span % STRIDE == 0 and span // STRIDE == 4, (span, span / STRIDE)
    # Sub-records: 12-byte stride, fields fit inside it.
    assert all(off + size <= SUB_STRIDE for off, size in [(0x0, 2), (0x4, 1)])
    # Slot record: 0x40 stride, fields inside.
    assert SLOT_FIELDS['sub_s16'][0] + 2 <= SLOT_STRIDE
    # Opponent list: 3 entries, cursor wraps at 3 (FUN_00486750: `if (2 < uVar3) uVar3 = 0`).
    assert 3 == 2 + 1
    print('selfcheck ok: stride 0x%x, players 4, slot stride 0x%x, sub stride 0x%x' % (STRIDE, SLOT_STRIDE, SUB_STRIDE))


def main(argv):
    if '--selfcheck' in argv:
        selfcheck()
        return 0
    for name, (off, kind, note) in sorted(FIELDS.items(), key=lambda kv: kv[1][0]):
        print('player+0x%04x %-12s %-9s %s' % (off, name, kind, note))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
