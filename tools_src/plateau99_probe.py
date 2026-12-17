# P4.1e: what Data\Plateaus\plateau.99 is, and what the plateau op decoder does with it.
# Reader FUN_0040d413 (VA 0x40d413): arc_Read(handle, slot, 0x400) per entry, slots contiguous at 0x2398720 + k*0x400.
# Op decoder FUN_00480e50 (VA 0x480e50) walks each slot word by word until 0xffffffff, with no slot-end bound.
# No game bytes are embedded here; output is counts and offsets only.
#
# Usage (run with -I; input is game-derived output, never committed):
#   python3 -I tools_src/plateau99_probe.py extracted_out/cpr/Main [--selfcheck]
import collections
import json
import os
import struct
import sys

NAME = 'Data\\Plateaus\\plateau.99'
SLOT = 0x400            # bytes read per entry by FUN_0040d413
END = 0xFFFFFFFF
OP_MASK = 0x3F
OP_TABLE = 0x36         # weight table of FUN_00480e50 has 0x36 entries
ABSTACK_BYTES = 44      # abStack_8c[44] in FUN_00480e50: two bytes per opcode, so only opcodes < 22 fit


def find_entry(out_dir):
    with open(os.path.join(out_dir, 'manifest.json'), encoding='utf-8') as f:
        man = json.load(f)
    for e in man['entries']:
        if NAME in e.get('names', []):
            return os.path.join(out_dir, e['file']), e['declared']
    raise SystemExit('plateau.99 not in manifest')


def analyse(data):
    n = len(data) // 4
    w = struct.unpack_from('<%dI' % n, data, 0)
    first_end = next((i * 4 for i, x in enumerate(w) if x == END), None)
    ops = collections.Counter((x >> 16) & OP_MASK for x in w[:SLOT // 4])
    hi_ffff = sum((x >> 16) == 0xFFFF for x in w)
    # Words a decoder would walk from slot 0 (only the first SLOT bytes are read by the game).
    slot_words = w[:SLOT // 4]
    in_slot_end = sum(1 for x in slot_words if x == END)
    return {
        'size': len(data), 'words': n, 'first_end_offset': first_end,
        'end_words_in_slot': in_slot_end,
        'ops_in_slot': ops, 'ops_ge_table': sum(c for k, c in ops.items() if k >= OP_TABLE),
        'hi16_ffff_words': hi_ffff,
        'walk_words_from_slot0': (first_end // 4) if first_end is not None else None,
    }


def selfcheck(path, declared):
    data = open(path, 'rb').read()
    r = analyse(data)
    assert r['size'] == declared == 16364, r
    assert r['words'] == 4091, r
    assert r['end_words_in_slot'] == 0, r                  # no terminator inside the 0x400 read
    assert r['first_end_offset'] == 2760, r               # first 0xffffffff is past the slot
    assert r['walk_words_from_slot0'] == 690, r
    assert r['hi16_ffff_words'] == 2053, r
    assert sum(r['ops_in_slot'].values()) == SLOT // 4, r
    assert r['ops_in_slot'][63] == 221, r['ops_in_slot']   # opcode 63 is 221 of the 256 slot words
    assert r['ops_ge_table'] == 225, r                       # opcodes >= 0x36 among the 256 slot words
    assert 63 * 2 + 1 >= ABSTACK_BYTES, 'op 63 indexes past abStack_8c[44]'
    print('selfcheck ok', {k: v for k, v in r.items() if k != 'ops_in_slot'},
          'top ops in slot:', r['ops_in_slot'].most_common(3))


def main(argv):
    args = [a for a in argv[1:] if not a.startswith('--')]
    out_dir = args[0] if args else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'extracted_out', 'cpr', 'Main')
    path, declared = find_entry(out_dir)
    if '--selfcheck' in argv:
        selfcheck(path, declared)
    else:
        r = analyse(open(path, 'rb').read())
        print({k: v for k, v in r.items() if k != 'ops_in_slot'}, 'top ops:', r['ops_in_slot'].most_common(5))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
