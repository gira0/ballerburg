#!/usr/bin/env python3
"""Trace plateau name records (incl. the second name table) and profile the plateau.99 body (P4.1h).

Usage:
  python3 -I tools_src/plateau99_names.py extracted/Data/Main.cpr [--body extracted_out/cpr/Main/entries/0001f520_plateau.99.bin]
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
    """Every `kind=2 | name | off | size` plateau record in Main.cpr, keyed by id."""
    recs = {}
    for m in NAME_RE.finditer(data):
        n = int(m.group(1))
        kind = struct.unpack_from('<I', data, m.start() - 4)[0] if m.start() >= 4 else None
        off, size = struct.unpack_from('<II', data, m.end())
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
    print('record kind words:', dict(kinds), '(two name tables, kind 1 and kind 2)')
    r99 = recs[99][0]
    print('plateau.99 record: off=%#x size=%d name_at=%#x' % (r99['off'], r99['size'], r99['name_at']))
    if not a.body:
        a.body = os.path.join(root, 'extracted_out', 'cpr', 'Main', 'entries', '0001f520_plateau.99.bin')
    if not os.path.exists(a.body):
        print('body not found (run cpr_extract.py first):', a.body)
        return 0 if not a.selfcheck else 1
    p = profile(open(a.body, 'rb').read())
    print('body:', p)
    if a.selfcheck:
        assert len(recs) == 256 and set(recs) == set(range(256)), 'ids 0..255 must all be named'
        assert all(len(v) == 1 for v in recs.values()), 'each id named once'
        assert set(kinds) == {1, 2} and kinds[1] == kinds[2] == 128, 'two name tables of 128 records'
        assert r99['off'] == 0x1f520 and r99['size'] == 6464, 'plateau.99 name record fields'
        assert p['size'] == 16364 and p['words'] == 4091, 'body size (A word of chain)'
        assert p['first_terminator'] == 2760 and p['terminators'] == 317, 'terminators'
        assert p['hi_ffff'] == 2053, 'words with high half 0xffff'
        print('selfcheck ok')
    return 0


if __name__ == '__main__':
    sys.exit(main())
