#!/usr/bin/env python3
"""Trace the plateau name records in Main.cpr and profile the plateau.99 list (P4.1h, corrected in P2.2m).

A name page record is `u32 off | u32 size | u32 kind | name\\0` (notes/P8.4ab-name-page-walk.md).

Usage:
  python3 -I tools_src/plateau99_names.py extracted/Data/Main.cpr [--body extracted_out/cpr/Main/entries/0001f460_plateau.99.bin]
  python3 -I tools_src/plateau99_names.py extracted/Data/Main.cpr --selfcheck

Prints only counts and offsets, never game bytes.
"""
import argparse
import collections
import os
import re
import struct
import sys

NAME_RE = re.compile(rb'Data\\Plateaus\\plateau\.(\d+)\x00')


def name_records(data):
    """Every `off | size | kind | name` plateau record in Main.cpr, keyed by id."""
    recs = {}
    for m in NAME_RE.finditer(data):
        n = int(m.group(1))
        off, size, kind = struct.unpack_from('<III', data, m.start() - 12)
        recs.setdefault(n, []).append({'name_at': m.start(), 'kind': kind, 'off': off, 'size': size})
    return recs


def profile(body):
    n = len(body) // 4
    u = struct.unpack('<%dI' % n, body[:n * 4])
    term = [i * 4 for i, x in enumerate(u) if x == 0xffffffff]
    hi_ffff = sum(1 for x in u if x >> 16 == 0xffff)
    low = collections.Counter(x & 0xffff for x in u if x >> 16 == 0xffff)
    return {
        'size': len(body),
        'words': n,
        'terminators': len(term),
        'first_terminator': term[0] if term else None,
        'hi_ffff': hi_ffff,
        'low_top': low.most_common(4),
        'header_u32': [hex(x) for x in u[:5]],
    }


def main():
    ap = argparse.ArgumentParser()
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    ap.add_argument('cpr', nargs='?', default=os.path.join(root, 'extracted', 'Data', 'Main.cpr'))
    ap.add_argument('--body')
    ap.add_argument('--selfcheck', action='store_true')
    a = ap.parse_args()
    if not os.path.exists(a.cpr):
        print('no game media at', a.cpr)
        return 1 if a.selfcheck else 0
    data = open(a.cpr, 'rb').read()
    recs = name_records(data)
    print('plateau ids named:', len(recs), 'range', min(recs), max(recs))
    print('ids with >1 record:', sum(1 for v in recs.values() if len(v) > 1))
    kinds = collections.Counter(v[0]['kind'] for v in recs.values())
    print('record kind words:', dict(kinds))
    r99 = recs[99][0]
    print('plateau.99 record: off=%#x size=%d name_at=%#x' % (r99['off'], r99['size'], r99['name_at']))
    if not a.body:
        a.body = os.path.join(root, 'extracted_out', 'cpr', 'Main', 'entries', '0001f460_plateau.99.bin')
    if not os.path.exists(a.body):
        print('body not found (run cpr_extract.py first):', a.body)
        return 0 if not a.selfcheck else 1
    p = profile(open(a.body, 'rb').read())
    print('body:', p)
    if a.selfcheck:
        assert len(recs) == 256 and set(recs) == set(range(256)), 'ids 0..255 must all be named'
        assert all(len(v) == 1 for v in recs.values()), 'each id named once'
        assert set(kinds) == {1, 2} and kinds[1] == kinds[2] == 128, '128 records of each kind'
        assert r99['off'] == 0x1f460 and r99['size'] == 188, 'plateau.99 name record fields'
        assert p['size'] == 228 and p['words'] == 57, 'body size (A word of the block)'
        assert p['first_terminator'] == 224 and p['terminators'] == 1, 'one terminator, the last word'
        assert p['hi_ffff'] == 1, 'no word but the terminator has high half 0xffff'
        print('selfcheck ok')
    return 0


if __name__ == '__main__':
    sys.exit(main())
