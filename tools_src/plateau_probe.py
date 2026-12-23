# P4.1 / P4.2 probe: size and layout statistics for Data\Plateaus\plateau.N and Data\Kampagne\Lv*.odn
# entries, read from the manifest that tools_src/cpr_extract.py writes (extracted_out/, gitignored).
# No game bytes are embedded in this script. It prints counts, size histograms and simple word-level
# statistics so a reader can compare hypotheses; it does not decode any format.
#
# Usage (run with -I; the input is game-derived output, never committed):
#   python3 -I tools_src/plateau_probe.py extracted_out/cpr/Main [--selfcheck]
import collections
import json
import os
import struct
import sys

PLATEAU_PREFIX = 'Data\\Plateaus\\plateau.'
LEVEL_PREFIX = 'Data\\Kampagne\\Lv'
LEVEL_SIZE = 0x144  # Lv*.odn size used by the game (P3.1 notes)


def load_entries(out_dir):
    with open(os.path.join(out_dir, 'manifest.json'), encoding='utf-8') as f:
        man = json.load(f)
    return man['entries'], os.path.join(out_dir, 'entries')


def classify(entries):
    plateau, level = [], []
    for e in entries:
        for n in e.get('names', []):
            if n.startswith(PLATEAU_PREFIX):
                plateau.append((n, e))
            elif n.startswith(LEVEL_PREFIX):
                level.append((n, e))
    return plateau, level


def word_stats(data):
    """u32 view: how many words are zero, and how many have a high 16 bits that is zero."""
    n = len(data) // 4
    words = struct.unpack_from('<%dI' % n, data, 0) if n else ()
    zero = sum(1 for w in words if w == 0)
    small_hi = sum(1 for w in words if (w >> 16) == 0)
    return {'u32_words': n, 'u32_zero': zero, 'u32_high16_zero': small_hi, 'tail_bytes': len(data) % 4}


def report(out_dir, verbose=True):
    entries, edir = load_entries(out_dir)
    plateau, level = classify(entries)
    sizes = collections.Counter(e['declared'] for _, e in plateau)
    lv_sizes = collections.Counter(e['declared'] for _, e in level)
    stats = {
        'plateau_entries': len(plateau),
        'plateau_unique_names': len({n for n, _ in plateau}),
        'plateau_min_declared': min(sizes) if sizes else 0,
        'plateau_max_declared': max(sizes) if sizes else 0,
        'level_entries': len(level),
        'level_at_0x144': lv_sizes.get(LEVEL_SIZE, 0),
    }
    if verbose:
        for k, v in stats.items():
            print('%-24s %s' % (k, v))
        print('most common plateau sizes:', sizes.most_common(6))
        # Word statistics of the first plateau entry, as an example for the next step.
        if plateau:
            n, e = plateau[0]
            with open(os.path.join(out_dir, e['file']), 'rb') as f:
                data = f.read()
            print('example', n, e['declared'], word_stats(data))
    return stats, plateau, level


def selfcheck(out_dir):
    stats, plateau, level = report(out_dir, verbose=False)
    # Counts from the local Main.cpr extraction (P2.3 manifest): 128 plateau entries with unique
    # names, 74 Lv entries of which 71 are 0x144 bytes, and every plateau entry has a declared size.
    assert stats['plateau_entries'] == 128, stats
    assert stats['plateau_unique_names'] == stats['plateau_entries'], stats
    assert stats['level_entries'] == 74, stats
    assert stats['level_at_0x144'] == 71, stats
    assert 0 < stats['plateau_min_declared'] <= stats['plateau_max_declared'], stats
    # Each counted file exists on disk with its declared size.
    for n, e in plateau + level:
        p = os.path.join(out_dir, e['file'])
        assert os.path.getsize(p) == e['declared'], (n, e['declared'])
    print('selfcheck ok', stats)


DEFAULT_OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'extracted_out', 'cpr', 'Main')


def main(argv):
    args = [a for a in argv[1:] if not a.startswith('--')]
    out_dir = args[0] if args else DEFAULT_OUT
    if '--selfcheck' in argv:
        if not os.path.exists(os.path.join(out_dir, 'manifest.json')):
            # Needs the Main.cpr extraction (run cpr_extract.py first); without media there is nothing to check.
            print('selfcheck skipped: no manifest at', out_dir)
            return 0
        selfcheck(out_dir)
    else:
        report(out_dir)
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
