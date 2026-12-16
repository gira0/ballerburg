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


def scan(out_dir):
    with open(os.path.join(out_dir, 'manifest.json'), encoding='utf-8') as f:
        man = json.load(f)
    ops = collections.Counter()
    entries = 0
    terminated = 0
    words_total = 0
    hi_nonzero = 0
    xy_max = [0, 0]
    over_opcode = 0
    for e in man['entries']:
        for n in e.get('names', []):
            if not n.startswith(PLATEAU_PREFIX):
                continue
            with open(os.path.join(out_dir, e['file']), 'rb') as f:
                data = f.read()
            words, term = decode_words(data)
            entries += 1
            terminated += term
            for w in words:
                fd = fields(w)
                words_total += 1
                ops[fd['op']] += 1
                hi_nonzero += fd['hi'] != 0
                if fd['op'] >= OPCODES:
                    over_opcode += 1
                xy_max = [max(xy_max[0], fd['x']), max(xy_max[1], fd['y'])]
    return {'entries': entries, 'terminated': terminated, 'words': words_total,
            'words_hi_bits_nonzero': hi_nonzero, 'words_opcode_ge_0x36': over_opcode,
            'x_max': xy_max[0], 'y_max': xy_max[1], 'opcodes': ops}


def selfcheck(out_dir):
    s = scan(out_dir)
    # Counts from the P2.3 manifest and the reader's 0x400 slot size.
    assert s['entries'] == 126, s
    # 125 entries end with 0xffffffff inside their first 0x400 bytes. The one exception is plateau.99
    # (16,364 bytes, no terminator in the slot): it is not decoded as an op list (see notes/P4.1-plateau-reader.md).
    assert s['terminated'] == 125, s
    assert s['words_hi_bits_nonzero'] == 252 and s['words_opcode_ge_0x36'] == 225, s  # all of them in plateau.99
    big = [n for n in man_names(out_dir) if n[1] > SLOT]
    assert [n for n, _ in big] == ['Data\\Plateaus\\plateau.99'], big
    assert s['x_max'] <= 0x1F and s['y_max'] <= 0x1F
    print('selfcheck ok', {k: v for k, v in s.items() if k != 'opcodes'})


def man_names(out_dir):
    with open(os.path.join(out_dir, 'manifest.json'), encoding='utf-8') as f:
        man = json.load(f)
    return [(n, e['declared']) for e in man['entries'] for n in e.get('names', [])
            if n.startswith(PLATEAU_PREFIX)]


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
