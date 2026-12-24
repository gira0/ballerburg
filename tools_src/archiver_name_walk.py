#!/usr/bin/env python3
"""P8.4ab: the name-page walk as Archiver.dll's open routine runs it, and the pairing it implies.

The open routine (Archiver.dll FUN_10003d30, unpacked copy of extracted/Archiver.dll, image base
0x10000000) walks every 0x10-byte-header unit (FUN_10003460). For each of the unit's records it reads:
  +0x00 u32 off   (0xffffffff = empty)
  +0x04 u32 size
  +0x08 u32 kind
  +0x0c name\\0   the next record starts right after the NUL
and checks that the record count reached equals the count word at unit+0x08, and that off+size lies
inside the file. Records start at unit+0x10. The header table is the unit at 0x20 (count 0x71,
first record at 0x30); its walk ends exactly at 0x1020, the first body offset (word at 0x30).

So in the DLL's order a record's name comes AFTER its own off/size/kind. The extractor
(cpr_extract.parse_name_page) reads the same bytes as kind | name\\0 | off | size, so it pairs each
name with the off/size that FOLLOWS it. The two readings differ by one record: the DLL gives
name k the off/size written before it, which the extractor lists under name k-1.

This tool walks the pages in the DLL order and checks:
  - the unit chain gives 25 name pages with 2269 records (P2.2l),
  - every unit's walk count equals its count word (the DLL's own rule),
  - the header table walk ends at 0x1020,
  - for each Level record, the loader's read size for its name equals the declared size A of the
    data at the DLL-order off: 140 of 140. In this order the four exceptions of cpr_name_pairing.py
    disappear: Level08.him has data (2096 bytes, A 0x1800), Level07.pln has data (A 0x10004),
    Level27.tre is an LZ block (A 0x3000) and the JPEG is Level27.jpg (FF D8 FF).

Prints names, offsets and counts only. No game bytes are written.

Usage (run with -I; media in extracted/):
  python3 -I tools_src/archiver_name_walk.py [Main.cpr]
  python3 -I tools_src/archiver_name_walk.py --selfcheck [Main.cpr]
"""
import os
import re
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import cpr_extract as c  # noqa: E402
import cpr_name_pairing as np_  # noqa: E402

DEFAULT = os.path.join(HERE, '..', 'extracted', 'Data', 'Main.cpr')
HEADER_UNIT = 0x20
HEADER_FIRST_BODY = 0x1020
NO_OFF = 0xFFFFFFFF
LEVEL_RE = re.compile(r'Level\\Level(\d\d)\.(alp|him|hmm|pln|tre|jpg)')


def walk_unit(d, unit, count, limit):
    """Records of one unit in the DLL's order. Returns (records, end_offset, ok)."""
    recs, r = [], unit + 0x10 if count else unit
    for _ in range(count):
        if r + 12 > limit:
            return recs, r, False
        off, size, kind = struct.unpack_from('<III', d, r)
        e = d.find(b'\x00', r + 12, limit)
        if e < 0:
            return recs, r, False
        name = d[r + 12:e].decode('latin1')
        recs.append({'name': name, 'off': off, 'size': size, 'kind': kind, 'at': r})
        r = e + 1
    return recs, r, True


def dll_pairs(d):
    """Per name page, the DLL-order records and a per-page verdict."""
    pages = [p['off'] for p in c._cpr_locate().name_pages(d)]
    out = []
    for p in pages:
        cap, used, cnt = struct.unpack_from('<III', d, p)
        recs, end, ok = walk_unit(d, p, cnt, p + cap)
        out.append({'page': p, 'count': cnt, 'walked': len(recs), 'ok': ok and len(recs) == cnt,
                    'end': end, 'recs': recs})
    return out


def level_links(pages, d):
    """Level records of the DLL walk whose off is set: (name, suffix, DLL-order off, declared A)."""
    links = []
    for pg in pages:
        for r in pg['recs']:
            m = LEVEL_RE.fullmatch(r['name'])
            if not m or r['off'] in (0, NO_OFF):
                continue
            sfx = m.group(2)
            if sfx not in np_.LOADER_SIZE:
                continue
            links.append((r['name'], sfx, r['off'], np_.declared(d, r['off'])))
    return links


def main(argv):
    selfcheck = '--selfcheck' in argv
    rest = [a for a in argv[1:] if a != '--selfcheck']
    path = rest[0] if rest else DEFAULT
    d = open(path, 'rb').read()

    hcnt = struct.unpack_from('<I', d, HEADER_UNIT + 8)[0]
    hrecs, hend, hok = walk_unit(d, HEADER_UNIT, hcnt, len(d))
    pages = dll_pairs(d)
    good = sum(1 for p in pages if p['ok'])
    links = level_links(pages, d)
    match = [x for x in links if np_.LOADER_SIZE[x[1]] == x[3]]
    print(f'header table: walked {len(hrecs)} of {hcnt}, ends at {hend:#x}; ok={hok}')
    print(f'name units ({len(pages)} pages): walk count == count word on {good} of {len(pages)}')
    print(f'Level records with DLL-order off: {len(links)}; loader size = declared A: {len(match)}')
    if selfcheck:
        assert len(hrecs) == 113 and hok and hend == HEADER_FIRST_BODY, (len(hrecs), hex(hend))
        assert struct.unpack_from('<I', d, 0x30)[0] == HEADER_FIRST_BODY
        assert hrecs[0]['name'] == 'Data\\ml_phrasen.dat' and hrecs[0]['off'] == 4128
        assert len(pages) == 25, len(pages)   # P2.2l: 22 + 0x8489620 + 0x1776400 + 0x2ab9ee0
        assert sum(p['walked'] for p in pages) == 2269
        assert good == len(pages), [hex(p['page']) for p in pages if not p['ok']]
        flat = next(p for p in pages if p['page'] == c.FLAT_PAGE)
        assert flat['walked'] == c.FLAT_RECS and flat['ok']
        assert flat['recs'][0]['name'] == 'Particles\\0011\\0046.pda' and flat['recs'][0]['off'] == 0x848A620
        assert len(links) == 140, len(links)
        assert len(match) == 140, [x for x in links if x not in match][:5]
        by = {x[0]: x for x in links}
        assert by['Level\\Level08.him'][3] == 0x1800 and by['Level\\Level08.him'][2] == 0x40613A0
        assert by['Level\\Level07.pln'][3] == 0x10004 and by['Level\\Level07.pln'][2] == 0x843B780
        assert by['Level\\Level27.tre'][3] == 0x3000
        jpg = next(r for pg in pages for r in pg['recs'] if r['name'] == 'Level\\Level27.jpg')
        assert d[jpg['off']:jpg['off'] + 3] == b'\xff\xd8\xff', hex(jpg['off'])
        print('selfcheck ok: header 113 ends at 0x1020; 25 of 25 units walk to their count; 140 of 140 Level links; '
              'Level08.him, Level07.pln, Level27.tre and Level27.jpg resolve')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
