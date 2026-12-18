# P2.2i: name page at 0x8489620 in Main.cpr (the page the directory walk of P2.2f does not reach).
#
# The walk in cpr_dir_map.py starts at 0x3C and stops after the header count (113 records). The
# name pages of cpr_locate.name_pages only accept a page whose first record word (at +0x18) is 2.
# This page has 1 at +0x18, so it is not found; that is the whole gap. Layout, verified on this page:
#   +0x00 u32 capacity (0x1000) | +0x04 u32 used | +0x08 u32 record count (85) | +0x0C..+0x18 header
#   +0x18 u32 1 (leading word, not part of a record)
#   records from +0x1C, each: name\0 | u32 off | u32 size | u32 kind  (the layout of P2.2f, 12-byte tail)
#   Names are Latin-1 and may contain spaces and umlauts (e.g. "Größer ..."), so they are read as bytes
#   up to the NUL, not with the ASCII-only name regex of the walk.
# Each record's off is checked against the entry it points to, without the manifest:
#   wav    RIFF at off, RIFF size + 8 == record size
#   chain  cpr_locate.decode_any_chain from off (LZ and stored blocks); the last block's end
#          (last off + 4 + B), minus off, plus 4 == record size (measured on 80 of the page's records;
#          the 4 Particles\*.pda records, size 120, do not decode as chains and are not mapped here)
#   empty  off 0 and size 0 (the empty slot of katapult_horizontal.wav)
# The 30 Sound\WeaponFX\ keys of Ballerburg.exe (tools_src/weaponfx_keys.py) get their entry here.
# Note: the header's used count (0xFDA) ends 4 bytes before the last record's tail (0x848A606); the
# walk therefore checks the page end against capacity, not against used.
#
# Output holds names and offsets only, no game bytes. Run with -I:
#   python3 -I tools_src/cpr_name_page.py [Main.cpr] [--csv FILE]
#   python3 -I tools_src/cpr_name_page.py --selfcheck [Main.cpr] [Ballerburg.exe]
import csv
import os
import re
import struct
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cpr_locate import decode_any_chain  # noqa: E402
from weaponfx_keys import exe_keys  # noqa: E402

PAGE = 0x8489620
CAP = 0x1000
REC0 = PAGE + 0x1C
NAME_RE = re.compile(rb'[\x20-\xff]{1,200}?\x00')
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'extracted')


def parse_page(data, page=PAGE):
    cap, used, count = struct.unpack_from('<III', data, page)
    assert cap == CAP, f'capacity {cap:#x}'
    recs, pos = [], page + 0x1C
    while len(recs) < count:
        m = NAME_RE.match(data, pos)
        assert m, f'no name at {pos:#x} (record {len(recs)})'
        off, size, kind = struct.unpack_from('<III', data, m.end())
        recs.append({'name': m.group()[:-1].decode('latin1'), 'off': off, 'size': size,
                     'kind': kind, 'at': pos})
        pos = m.end() + 12
    assert pos <= page + cap, f'records run past the page: {pos:#x}'
    return recs, pos


def check_entry(data, rec):
    """Return 'empty', 'wav', 'chain' or 'unlocated' for the entry a record points to."""
    off, size = rec['off'], rec['size']
    if off == 0 and size == 0:
        return 'empty'
    if data[off:off + 4] == b'RIFF' and struct.unpack_from('<I', data, off + 4)[0] + 8 == size:
        return 'wav'
    try:
        _, blocks = decode_any_chain(data, off)
    except (ValueError, struct.error, AssertionError):
        return 'unlocated'
    end = blocks[-1]['off'] + 4 + blocks[-1]['B']
    if end - off + 4 == size:
        return 'chain'
    return 'unlocated'


def weaponfx_rows(data, recs, keys):
    key_stems = {k.lower() for _, k in keys}
    rows = []
    for r in recs:
        if not r['name'].startswith('Sound\\WeaponFX\\'):
            continue
        stem = r['name'].rsplit('\\', 1)[1].rsplit('.', 1)[0].lower()
        rows.append(dict(r, stem=stem, is_key=stem in key_stems, status=check_entry(data, r)))
    return rows


def main(argv):
    if '--selfcheck' in argv:
        rest = [a for a in argv[1:] if a != '--selfcheck']
        cpr_p = rest[0] if rest else os.path.join(ROOT, 'Data', 'Main.cpr')
        exe_p = rest[1] if len(rest) > 1 else os.path.join(ROOT, 'exe', 'Ballerburg.exe')
        data = open(cpr_p, 'rb').read()
        recs, end = parse_page(data)
        keys = exe_keys(open(exe_p, 'rb').read())
        assert len(recs) == 85, len(recs)
        assert len(keys) == 44, len(keys)
        rows = weaponfx_rows(data, recs, keys)
        assert len(rows) == 31, len(rows)
        mapped = [r for r in rows if r['is_key']]
        assert len(mapped) == 30, len(mapped)
        assert sum(1 for r in mapped if r['status'] == 'empty') == 1
        assert all(r['status'] in ('chain', 'wav') for r in mapped if r['status'] != 'empty'), \
            [(r['name'], r['status']) for r in mapped]
        assert sum(1 for r in mapped if r['status'] in ('chain', 'wav')) == 29
        non = [r for r in rows if not r['is_key']]
        assert [r['stem'] for r in non] == ['aufschlag_fels_gewaltig'] and non[0]['status'] == 'chain'
        b = next(r for r in rows if r['stem'] == 'aufschlag_bombe')
        assert b['off'] == 142900416 and b['size'] == 282296 and b['status'] == 'chain'
        print(f'page {PAGE:#x}: records {len(recs)} (count 85), ends {end:#x}')
        print(f'WeaponFX records {len(rows)}; exe keys {len(keys)}; keys on page {len(mapped)}')
        print('key records: 29 entries (chain or wav), 1 empty (katapult_horizontal); 1 extra non-key record')
        print('selfcheck ok')
        return 0
    args = argv[1:]
    csv_path = args[args.index('--csv') + 1] if '--csv' in args else None
    pos_args = [a for a in args if not a.startswith('--') and a != csv_path]
    cpr_p = pos_args[0] if pos_args else os.path.join(ROOT, 'Data', 'Main.cpr')
    exe_p = os.path.join(ROOT, 'exe', 'Ballerburg.exe')
    data = open(cpr_p, 'rb').read()
    recs, end = parse_page(data)
    keys = exe_keys(open(exe_p, 'rb').read())
    rows = weaponfx_rows(data, recs, keys)
    if '--csv' in argv:
        with open(argv[argv.index('--csv') + 1], 'w', newline='') as f:
            w = csv.writer(f)
            w.writerow(['name', 'off', 'size', 'kind', 'status', 'key'])
            for r in rows:
                w.writerow([r['name'], f"{r['off']:#x}", r['size'], r['kind'], r['status'], r['is_key']])
    for r in rows:
        print(r['name'], f"{r['off']:#x}", r['size'], r['status'], 'key' if r['is_key'] else '')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
