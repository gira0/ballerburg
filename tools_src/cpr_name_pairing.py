#!/usr/bin/env python3
"""P8.4aa: why the CPR level names are one step off the loader.

Finding: in the name pages of Main.cpr, each record is `kind | name\0 | off | size`
(cpr_extract.parse_name_page). The data that a level record's (off, size) points to
has a LZ header whose declared size A is the size the loader reads under the
PREVIOUS record's name in the page. I.e. the loader's name for the data at record k
is the name of record k+1 (the same as NEXT in level_size_rotation.py).

Check: for every Level record that has an in-page predecessor, the loader's read
size for its name equals the declared decoded size of the predecessor's data.
Records on other pages (Level07.pln sits after Level27.jpg on page 0x4061be0) are
checked the same way with their own page neighbours.

Prints names, offsets and sizes only. No game bytes are written.

Usage:
  python3 -I tools_src/cpr_name_pairing.py [Main.cpr]
  python3 -I tools_src/cpr_name_pairing.py --selfcheck [Main.cpr]
"""
import os
import re
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import cpr_extract as c  # noqa: E402

LOADER_SIZE = {'pln': 4 + 0x8000 + 0x8000, 'tre': 0x3000, 'hmm': 0x1000, 'him': 0x1800, 'alp': 0x4000}
LEVEL_RE = re.compile(r'Level\\Level(\d\d)\.(alp|him|hmm|pln|tre|jpg)')
DEFAULT = os.path.join(HERE, '..', 'extracted', 'Data', 'Main.cpr')


def declared(d, off):
    """Declared decoded size A of the data at off (LZ or chain first-block header)."""
    return struct.unpack_from('<I', d, off)[0]


def analyse(path):
    d = open(path, 'rb').read()
    pages = [p['off'] for p in c._cpr_locate().name_pages(d)]
    pairs, odd, levels = [], [], {}
    for p in pages:
        rs = c.parse_name_page(d, p)
        for k, r in enumerate(rs):
            m = LEVEL_RE.fullmatch(r['name'])
            if not m or r['off'] in (None, 0):
                if m and r['off'] == 0:
                    odd.append((r['name'], 'empty record (off 0)'))
                continue
            lv, sfx = int(m.group(1)), m.group(2)
            levels.setdefault(lv, {})[sfx] = (r['off'], r['size'], p)
            if k == 0 or rs[k - 1]['off'] in (None, 0) or sfx not in LOADER_SIZE:
                continue
            prev = rs[k - 1]
            pairs.append((r['name'], sfx, prev['name'], declared(d, prev['off'])))
    return d, pairs, odd, levels


def matches(pairs):
    return [(n, s, pn, a) for (n, s, pn, a) in pairs if LOADER_SIZE[s] == a]


def main(argv):
    selfcheck = '--selfcheck' in argv
    rest = [a for a in argv[1:] if a != '--selfcheck']
    path = rest[0] if rest else DEFAULT
    d, pairs, odd, levels = analyse(path)
    ok = matches(pairs)
    print(f'in-page links checked: {len(pairs)}; loader size = previous record data: {len(ok)}')
    print('empty records:', odd)
    lv7 = levels.get(7, {})
    if selfcheck:
        assert len(pairs) == 138, len(pairs)               # 140 level slots - 1 empty (Level08.him) - 1 first record
        assert len(ok) == 138, [p for p in pairs if p not in ok][:5]
        assert [n for n, _ in odd] == ['Level\\Level08.him'], odd
        # Level07 pln sits on the page after Level27.jpg and its predecessor is 65540 bytes (the loader's pln)
        off7, size7, p7 = lv7['pln']
        assert size7 == 106, size7
        rs = c.parse_name_page(d, p7)
        k = next(i for i, r in enumerate(rs) if r['name'] == 'Level\\Level07.pln')
        assert rs[k - 1]['name'] == 'Level\\Level27.jpg', rs[k - 1]['name']
        assert declared(d, rs[k - 1]['off']) == LOADER_SIZE['pln'], declared(d, rs[k - 1]['off'])
        print('selfcheck ok: 138 of 138 links; Level08.him empty; Level07.pln follows Level27.jpg (65540 bytes)')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
