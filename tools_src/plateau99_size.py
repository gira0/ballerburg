# plateau.99 size field and level selection (P4.1h; tool: this file, --selfcheck asserts the numbers in notes/P4.1h-plateau99-size-and-selection.md)
#
# Checks three things on the local media (no game bytes are printed or stored):
#   1. For every plateau name record with a chain/LZ entry, the record's size field equals the packed
#      extent of its block chain plus 4 (sum of 4 + B over the chain's blocks, plus 4).
#   2. plateau.99 is one LZ block that unpacks to 228 bytes. The chain at 0x1f520 (16,364 bytes) that older notes give
#      to it is the next record, Images\Fonts\0640FontNumber.tga (notes/P2.2m-outdated-selfchecks.md).
#   3. No shipped level file (Data\Kampagne\Lv*.odn) has id 99 in its id bytes 0xAC..0xAF.
#
# Usage (run with -I; game media stays out of git):
#   python3 -I tools_src/plateau99_size.py [Main.cpr] [--out extracted_out/cpr/Main]
#   python3 -I tools_src/plateau99_size.py --selfcheck [Main.cpr]
#
# Without an argument it uses extracted/Data/Main.cpr and extracted_out/cpr/Main (runs cpr_extract.py if
# the manifest is missing).
import json
import os
import re
import struct
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
sys.path.insert(0, HERE)
from cpr_lz_chain import decode_chain  # noqa: E402

FULL = 0x1A00
PLATEAU_NAME = re.compile(rb'Data\\Plateaus\\plateau\.(-?\d+)\x00')
LV_ID_OFFSETS = range(0xAC, 0xB0)
EXPECTED_PLATEAU99_OFF = 0x1F460
EXPECTED_PLATEAU99_SIZE = 188
EXPECTED_PLATEAU99_BLOCKS = [228]
FONT_RECORD = ('Images\\Fonts\\0640FontNumber.tga', 0x1F520, 6464)  # the record after plateau.99


def chain_extent(d, off):
    """Packed extent of a chain starting at off, and its block list (off, B, S)."""
    blocks = []
    ext = 0
    pos = off
    while True:
        A, B, S, F, W = struct.unpack_from('<IIIII', d, pos)
        if F not in (1, 0xC0000000):
            raise ValueError(f'block at {pos:#x}: flag {F:#x}')
        blocks.append((pos, B, S))
        ext += 4 + B
        if S < FULL:
            return ext, blocks
        pos += 4 + B


def plateau_records(d):
    # A name page record is off | size | kind | name (notes/P8.4ab-name-page-walk.md).
    rows = []
    for m in PLATEAU_NAME.finditer(d):
        n = int(m.group(1))
        off, size = struct.unpack_from('<II', d, m.start() - 12)
        rows.append((n, off, size))
    return rows


def manifest_dir(cpr, out):
    man = os.path.join(out, 'manifest.json')
    if not os.path.exists(man):
        subprocess.run([sys.executable, '-I', os.path.join(HERE, 'cpr_extract.py'), cpr, '--out', out],
                       check=True, stdout=subprocess.DEVNULL)
    return man


def level_ids(man_path, out):
    man = json.load(open(man_path))
    counts = {}
    for r in man['records']:
        if 'Kampagne' not in r['name'] or not re.search(r'Lv\d', r['name']) or not r.get('file'):
            continue
        b = open(os.path.join(out, r['file']), 'rb').read()
        for i in LV_ID_OFFSETS:
            if i < len(b) and b[i] != 0xFF:
                counts.setdefault(b[i], 0)
                counts[b[i]] += 1
    return counts


def run(cpr, out, selfcheck):
    d = open(cpr, 'rb').read()

    # 1. size rule over all plateau records with a chain/LZ header
    rows = plateau_records(d)
    ids = sorted(set(n for n, _, _ in rows))
    assert len(ids) == len(rows) == 257, (len(ids), len(rows))  # 256 ids plus plateau.-1
    matched = placeholders = 0
    other = []
    for n, off, size in rows:
        if size == 4 and off and struct.unpack_from('<I', d, off)[0] == 0xFFFFFFFF:
            placeholders += 1
            continue
        try:
            ext, _ = chain_extent(d, off)
        except (ValueError, struct.error):
            other.append((n, hex(off), size))
            continue
        if ext + 4 == size:
            matched += 1
        else:
            other.append((n, hex(off), size, ext))
    print(f'size == chain extent + 4: {matched} records')
    print(f'placeholders: {placeholders}; other (stored raw): {len(other)}')

    # 2. plateau.99
    p99 = [r for r in rows if r[0] == 99][0]
    n, off, size = p99
    text, blocks = decode_chain(d, off)
    ext, chain_blocks = chain_extent(d, off)
    print(f'plateau.99: off={off:#x} size={size} extent={ext} unpacked={len(text)} '
          f'blocks={[b[2] for b in chain_blocks]}')

    # 3. no level selects id 99
    lv = level_ids(manifest_dir(cpr, out), out)
    print(f'level id values used: {len(lv)}, id 99 used: {lv.get(99, 0)}')

    if selfcheck:
        assert off == EXPECTED_PLATEAU99_OFF, f'plateau.99 offset {off:#x}'
        assert size == EXPECTED_PLATEAU99_SIZE, f'size {size}'
        assert ext + 4 == size, 'size rule broken for plateau.99'
        assert [b[2] for b in chain_blocks] == EXPECTED_PLATEAU99_BLOCKS, 'block sizes'
        assert len(text) == sum(EXPECTED_PLATEAU99_BLOCKS), f'unpacked {len(text)}'
        name, font_off, font_size = FONT_RECORD
        at = d.index(name.encode() + b'\0')
        assert struct.unpack_from('<II', d, at - 12) == (font_off, font_size), 'record after plateau.99'
        assert (matched, placeholders, len(other)) == (128, 112, 17), (matched, placeholders, len(other))
        assert lv.get(99, 0) == 0, 'id 99 is selected by a level'
        print('selfcheck ok')


def main(argv):
    selfcheck = '--selfcheck' in argv
    out = os.path.join(REPO, 'extracted_out', 'cpr', 'Main')
    rest = list(argv)
    if '--out' in rest:
        i = rest.index('--out')
        out = rest[i + 1]
        del rest[i:i + 2]
    positional = [a for a in rest if not a.startswith('--')]
    cpr = positional[0] if positional else os.path.join(REPO, 'extracted', 'Data', 'Main.cpr')
    run(cpr, out, selfcheck)
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
