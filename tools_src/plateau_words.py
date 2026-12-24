# P4.1: word-level decoder for Data\Plateaus\Plateau.N, following FUN_00480e50 (Ballerburg.exe).
# Reader FUN_0040d413 reads each entry with arc_Read(handle, slot, 0x400), slots of 0x400 bytes.
# Each u32 word: opcode = bits 16..21 (w >> 16 & 0x3f); x = bits 10..14; y = bits 4..8 (used by ops 0x1d, 0x2e, 0x0c);
# 0xffffffff ends the list. No game bytes are embedded here; output is counts only.
#
# Usage (run with -I; input is game-derived output, never committed):
#   python3 -I tools_src/plateau_words.py extracted_out/cpr/Main [--selfcheck]
import collections
import json
import os
import struct
import sys

PLATEAU_PREFIX = 'Data\\Plateaus\\plateau.'
SLOT = 0x400           # bytes read per entry by FUN_0040d413
END = 0xFFFFFFFF
OPCODES = 0x36         # FUN_00480e50 indexes its weight table below 0x36 (opcodes >= 0x36 are not used there)


def decode_words(data):
    """Return (words, terminated) for the first SLOT bytes, stopping at the 0xffffffff terminator."""
    data = data[:SLOT]
    n = len(data) // 4
    words = list(struct.unpack_from('<%dI' % n, data, 0))
    out = []
    for w in words:
        if w == END:
            return out, True
        out.append(w)
    return out, False


def fields(w):
    return {'op': (w >> 16) & 0x3F, 'x': (w >> 10) & 0x1F, 'y': (w >> 4) & 0x1F, 'hi': w >> 22, 'lo': w & 0xF}


def lists(out_dir):
    """(name, status, stored bytes) of every plateau list: packed ('entry') or stored as it is ('raw-table')."""
    with open(os.path.join(out_dir, 'manifest.json'), encoding='utf-8') as f:
        man = json.load(f)
    out = []
    for r in man['records']:
        if r['name'].startswith(PLATEAU_PREFIX) and r['status'] in ('entry', 'raw-table'):
            with open(os.path.join(out_dir, r['file']), 'rb') as f:
                out.append((r['name'], r['status'], f.read()))
    return out


def scan(out_dir):
    ops = collections.Counter()
    status = collections.Counter()
    size_max = 0
    terminated = 0
    words_total = 0
    hi_nonzero = 0
    xy_max = [0, 0]
    over_opcode = 0
    for _, st, data in lists(out_dir):
        words, term = decode_words(data)
        status[st] += 1
        size_max = max(size_max, len(data))
        terminated += term
        for w in words:
            fd = fields(w)
            words_total += 1
            ops[fd['op']] += 1
            hi_nonzero += fd['hi'] != 0
            if fd['op'] >= OPCODES:
                over_opcode += 1
            xy_max = [max(xy_max[0], fd['x']), max(xy_max[1], fd['y'])]
    return {'entries': sum(status.values()), 'packed': status['entry'], 'raw': status['raw-table'],
            'size_max': size_max, 'terminated': terminated, 'words': words_total,
            'words_hi_bits_nonzero': hi_nonzero, 'words_opcode_ge_0x36': over_opcode,
            'x_max': xy_max[0], 'y_max': xy_max[1], 'opcodes': ops}


def selfcheck(out_dir):
    s = scan(out_dir)
    assert (s['entries'], s['packed'], s['raw']) == (145, 128, 17), s
    # Every list, plateau.99 included, fits the reader's slot and ends with 0xffffffff inside it. The 16,364-byte
    # body that older notes call plateau.99 is Images\\Fonts\\0640FontNumber.tga (notes/P2.2m-outdated-selfchecks.md).
    assert s['size_max'] == 580 <= SLOT and s['terminated'] == 145, s
    assert s['words'] == 9153 and s['words_hi_bits_nonzero'] == 0 and s['words_opcode_ge_0x36'] == 0, s
    assert (s['x_max'], s['y_max']) == (31, 23), s         # the 32 x 24 cell grid
    print('selfcheck ok', {k: v for k, v in s.items() if k != 'opcodes'})


DEFAULT_OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'extracted_out', 'cpr', 'Main')


def main(argv):
    args = [a for a in argv[1:] if not a.startswith('--')]
    out_dir = args[0] if args else DEFAULT_OUT
    if '--selfcheck' in argv:
        if not os.path.exists(os.path.join(out_dir, 'manifest.json')):
            print('selfcheck skipped: no manifest at', out_dir)
            return 0
        selfcheck(out_dir)
    else:
        s = scan(out_dir)
        print({k: v for k, v in s.items() if k != 'opcodes'})
        print('top opcodes:', s['opcodes'].most_common(12))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
