# P1.7: what differs between Ballerburg.exe (A) and Spawn.exe (B), by header, section, byte range and function.
# Pure-stdlib. Inputs: the two PE files and the procedure maps written by tools_src/rea_procs_map.py
# (REA list_procedures; "0xVA name" per line). Steps:
#   1. header, debug record and section comparison (same-offset byte counts);
#   2. function bounds from the maps (start to next start, alignment padding trimmed);
#   3. each A function is matched to B at the same VA (delta 0) or 16 bytes lower (delta 16,
#      the size of the block that Spawn does not have); bytes are compared with E8/E9 rel32
#      operands masked, so a call whose target moved is reported as a call-only difference;
#   4. classes: same, same-call (heuristic: only E8/E9 operands differ), moved, moved-call, changed,
#      no-start-in-B; plus B-only starts (functions in B with no A match).
# Usage: python3 -I pe_diff.py [<A.exe> <B.exe>] [--map-a <A.map> --map-b <B.map>] [--selfcheck]
#        defaults: extracted/exe/{Ballerburg,Spawn}.exe and extracted_out/procs_{ballerburg,spawn}.map
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pe_overlay import analyse  # noqa: E402

DEFAULTS = ['extracted/exe/Ballerburg.exe', 'extracted/exe/Spawn.exe']
PAD = (0xCC, 0x90)  # int3 / nop alignment padding, trimmed from the end of each function (0x00 kept: it can end a rel32)
DELTAS = (0, 16)           # A VA minus B VA: 0 before the removed block, 16 after it

# Expected results on the local media (NOTES.md, P1.7). Checked by --selfcheck.
EXPECT = dict(entry_a=0xb9fd8, entry_b=0xb9fc8, text_delta=-16, procs=3404,
              classes=dict(same=26, **{'same-call': 37}, moved=2428, **{'moved-call': 19},
                           **{'moved-abs16': 426}, changed=465, **{'no-start-in-B': 3}), b_only=17)


def load_map(path):
    starts = []
    for line in open(path, encoding='utf-8'):
        parts = line.split(None, 1)
        if len(parts) == 2 and parts[0].startswith('0x'):
            starts.append((int(parts[0], 16), parts[1].strip()))
    starts.sort()
    return starts


def bounds(starts, code_end):
    """(start, end, name) per procedure; end = next procedure start or end of code."""
    out = []
    for k, (s, name) in enumerate(starts):
        e = starts[k + 1][0] if k + 1 < len(starts) else code_end
        out.append((s, e, name))
    return out


def trim(b):
    e = len(b)
    while e > 0 and b[e - 1] in PAD:
        e -= 1
    return b[:e]


def masked(b):
    """Copy of b with the 4 operand bytes after each E8/E9 opcode zeroed (naive scan, same rule for both sides)."""
    m = bytearray(b)
    k = 0
    while k < len(m) - 4:
        if m[k] in (0xE8, 0xE9):
            m[k + 1:k + 5] = b'\0\0\0\0'
            k += 5
        else:
            k += 1
    return bytes(m)


def abs16_only(a, b):
    """True when every differing byte sits in a little-endian 32-bit field whose value differs by exactly 16,
    i.e. an absolute address that moved with the removed 16-byte block (heuristic, not per instruction)."""
    diff = [i for i in range(min(len(a), len(b))) if a[i] != b[i]]
    if not diff or len(a) != len(b):
        return False
    for i in diff:
        ok = False
        for st in range(max(0, i - 3), min(i, len(a) - 4) + 1):
            va = int.from_bytes(a[st:st + 4], 'little')
            vb = int.from_bytes(b[st:st + 4], 'little')
            if abs(va - vb) == 16:
                ok = True
                break
        if not ok:
            return False
    return True


def opt(argv, name):
    return argv[argv.index(name) + 1] if name in argv else None


DEFAULT_MAPS = ('extracted_out/procs_ballerburg.map', 'extracted_out/procs_spawn.map')


def main(argv):
    skip = {opt(argv, '--map-a'), opt(argv, '--map-b')}
    paths = [a for a in argv if not a.startswith('--') and a not in skip] or DEFAULTS
    map_a = opt(argv, '--map-a') or DEFAULT_MAPS[0]
    map_b = opt(argv, '--map-b') or DEFAULT_MAPS[1]
    pa_, pb_ = paths[0], paths[1]
    ia, ib = analyse(pa_), analyse(pb_)
    fa = open(pa_, 'rb').read()
    fb = open(pb_, 'rb').read()

    print('A = %s, B = %s' % (pa_, pb_))
    print('entry point: A %#x, B %#x' % (ia['entry'], ib['entry']))
    for ea, eb in zip(ia['dbg'], ib['dbg']):
        if ea.get('type') == 2:
            print('debug NB10: A ts %#x age %d; B ts %#x age %d; pdb path equal: %s'
                  % (ea['nb10_ts'], ea['age'], eb['nb10_ts'], eb['age'], ea['pdb'] == eb['pdb']))
    same_names = all(x['name'] == y['name'] and x['va'] == y['va'] for x, y in zip(ia['sections'], ib['sections']))
    print('section names and VAs identical: %s' % same_names)
    for x, y in zip(ia['sections'], ib['sections']):
        if x['vsize'] != y['vsize'] or x['rsize'] != y['rsize']:
            print('  %s size differs: VirtualSize %d vs %d, raw %d vs %d'
                  % (x['name'], x['vsize'], y['vsize'], x['rsize'], y['rsize']))
    for sa, sb in zip(ia['sections'], ib['sections']):
        ra = fa[sa['rptr']:sa['rptr'] + sa['rsize']]
        rb = fb[sb['rptr']:sb['rptr'] + sb['rsize']]
        nd = sum(1 for x, y in zip(ra, rb) if x != y) + abs(len(ra) - len(rb))
        print('  %-6s identical=%s, same-offset differing bytes=%d' % (sa['name'], ra == rb, nd))

    ta, tb = ia['sections'][0], ib['sections'][0]
    code_a = fa[ta['rptr']:ta['rptr'] + ta['vsize']]
    code_b = fb[tb['rptr']:tb['rptr'] + tb['vsize']]
    # Absolute VA = image base + RVA; code_x[k] is the byte at absolute VA base_x + k.
    base_a = ia['image_base'] + ta['va']
    base_b = ib['image_base'] + tb['va']
    procs_a = bounds(load_map(map_a), base_a + len(code_a))
    procs_b = bounds(load_map(map_b), base_b + len(code_b))
    starts_b = {s: (e, n) for s, e, n in procs_b}
    matched_b = set()

    counts = {}
    span = {}
    report = []
    for s, e, name in procs_a:
        a = trim(code_a[s - base_a:e - base_a])
        best = None
        for d in DELTAS:
            sb = s - d
            if sb not in starts_b:
                continue
            b = trim(code_b[sb - base_b:starts_b[sb][0] - base_b])
            if b == a:
                best = ('same' if d == 0 else 'moved', d, sb, 0)
                break
            if masked(b) == masked(a):
                best = ('same-call' if d == 0 else 'moved-call', d, sb, 0)
                break
            if abs16_only(masked(a), masked(b)):
                best = ('moved-abs16', d, sb, 0)
                break
        if best is None:
            cands = [d for d in DELTAS if (s - d) in starts_b]
            if cands:
                d = cands[0]
                sb = s - d
                b = trim(code_b[sb - base_b:starts_b[sb][0] - base_b])
                diffs = sum(1 for x, y in zip(a, b) if x != y) + abs(len(a) - len(b))
                best = ('changed', d, sb, diffs)
            else:
                best = ('no-start-in-B', None, None, 0)
        cls = best[0]
        counts[cls] = counts.get(cls, 0) + 1
        span.setdefault(cls, [s, s])
        span[cls][0] = min(span[cls][0], s)
        span[cls][1] = max(span[cls][1], s)
        if best[2] is not None:
            matched_b.add(best[2])
        if cls in ('changed', 'no-start-in-B'):
            report.append((s, e - s, name, cls, best))

    b_only = [(s, e - s, n) for s, e, n in procs_b if s not in matched_b]
    print('functions: A %d, B %d' % (len(procs_a), len(procs_b)))
    for k in ('same', 'same-call', 'moved', 'moved-call', 'moved-abs16', 'changed', 'no-start-in-B'):
        print('  %-14s %d' % (k, counts.get(k, 0)))
    print('  B-only starts  %d' % len(b_only))
    for k in ('same', 'moved', 'moved-abs16', 'changed'):
        if k in span:
            print('  first/last VA of %s: %#x / %#x' % (k, span[k][0], span[k][1]))
    print('changed / unmatched A functions (VA, A size, name, class, B size delta, differing bytes):')
    for s, size, name, cls, best in report:
        bsize = starts_b[best[2]][0] - best[2] if best[2] is not None else 0
        print('  %#x %5d %-22s %s B-size-delta %+d, differing %d' % (
            s, size, name, cls, bsize - size, best[3]))
    for s, size, n in b_only:
        print('  B-only %#x %5d %s' % (s, size, n))

    if '--selfcheck' in argv:
        assert ia['entry'] == EXPECT['entry_a'] and ib['entry'] == EXPECT['entry_b']
        assert len(code_b) - len(code_a) == EXPECT['text_delta'], (len(code_a), len(code_b))
        assert len(procs_a) == EXPECT['procs'] and len(procs_b) == EXPECT['procs']
        assert sum(counts.values()) == len(procs_a)
        for k, v in EXPECT['classes'].items():
            assert counts.get(k, 0) == v, (k, counts.get(k, 0), v)
        assert len(b_only) == EXPECT['b_only'], len(b_only)
        assert all(s - base_a >= 0 and s - base_a < len(code_a) for s, _, _ in procs_a)
        print('selfcheck OK: %d A functions classified as expected, %d B-only starts' % (sum(counts.values()), len(b_only)))


if __name__ == '__main__':
    main(sys.argv[1:])
