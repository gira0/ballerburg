# P4.1g: castle state fields of Ballerburg.exe, as named by the debug overlay (FUN_0043e8c0) and the
# per-round economy (FUN_00418fc0). Prints the field table and checks its arithmetic.
# No game bytes are read or embedded: addresses, strides, offsets and the budget shares read from memory.
#
# Usage (run with -I):
#   python3 -I tools_src/castle_state_fields.py [--selfcheck]
import sys

PLAYER_STRIDE = 0x160C        # per-player record (P4.1b), indexed by DAT_02378c6c (current player)
CASTLE_STRIDE_U32 = 0x583     # per-castle u32 tables, indexed by player index
CASTLE_STRIDE_U16 = 0xB06     # per-castle u16 tables (shots / hits)
BUDGET_CAP = 3000             # FUN_00418fc0: Off, Def, F_E, Bau are clamped to 3000

# name: (global label, stride, width, what the code shows)
FIELDS = {
    'damage_gold':   (0x023809F0, CASTLE_STRIDE_U32, 4, 'overlay prints "Schaden %d Gold" (FUN_0043e8c0); also weighted in FUN_00417770'),
    'pool_total':    (0x0237F420, CASTLE_STRIDE_U32, 4, 'FUN_00418fc0 adds every budget share to it; net-stream payload +0x34 (P4.1c)'),
    'off_budget':    (0x0237F4E0, CASTLE_STRIDE_U32, 4, 'overlay "Off %d"; FUN_00418fc0 share index 1, capped at 3000'),
    'def_budget':    (0x0237F4DC, CASTLE_STRIDE_U32, 4, 'overlay "Def %d"; FUN_00418fc0 share index 0, capped at 3000'),
    'bau_budget':    (0x0237F4E8, CASTLE_STRIDE_U32, 4, 'overlay "Bau %d"; FUN_00418fc0 share index 3, capped at 3000'),
    'fe_budget':     (0x0237F4E4, PLAYER_STRIDE,     4, 'overlay "F_E %d" (research); FUN_00418fc0 share index 2, capped at 3000'),
    'shots':         (0x023809EA, CASTLE_STRIDE_U16, 2, 'FUN_004290b0: hit rate = hits*100/shots when shots > 9 (labels inferred from use)'),
    'hits':          (0x023809EC, CASTLE_STRIDE_U16, 2, 'see shots'),
}

# Budget split per castle type (FUN_00418fc0, row stride 0x14 via DAT_0237f487). Row 0 read from memory.
BUDGET_SHARES_ROW0 = {'def': 15, 'off': 30, 'fe': 30, 'bau': 25}


def selfcheck():
    # Strides as used in the decompile: u32 per-castle tables 0x583, u16 per-castle tables 0xb06, player 0x160c.
    assert CASTLE_STRIDE_U32 == 0x583 and CASTLE_STRIDE_U16 == 0xB06 and PLAYER_STRIDE == 0x160C
    # Four castles (player indices 0..3): the last player record ends before the next table, 4*stride.
    assert 4 * PLAYER_STRIDE == 0x5830, hex(4 * PLAYER_STRIDE)
    # Field addresses of one table must not overlap inside one stride, for the 4 castles.
    spans = []
    for name, (base, stride, width, _) in FIELDS.items():
        for i in range(4):
            a = base + i * stride
            spans.append((a, a + width, name))
    spans.sort()
    for (a0, a1, n0), (b0, b1, n1) in zip(spans, spans[1:]):
        assert a1 <= b0, (n0, n1, hex(a1), hex(b0))
    # Budget shares of row 0 sum to 100 percent (the economy splits the cash pool fully).
    assert sum(BUDGET_SHARES_ROW0.values()) == 100, BUDGET_SHARES_ROW0
    # Hit rate formula: hits*100/shots is a percentage and the threshold is shots > 9.
    shots, hits = 20, 15
    assert hits * 100 // shots == 75
    assert BUDGET_CAP == 3000


def main():
    if '--selfcheck' in sys.argv:
        selfcheck()
        print('selfcheck ok')
        return
    for name, (base, stride, width, note) in FIELDS.items():
        print(f'{name:12s} base=0x{base:08x} stride=0x{stride:x} width={width}  {note}')
    print('budget shares row0:', BUDGET_SHARES_ROW0)


if __name__ == '__main__':
    main()
