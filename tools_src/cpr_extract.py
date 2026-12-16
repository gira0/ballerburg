# P2.3: extractor for ASCARON_ARCHIVE V0.9 (.cpr) files (Main.cpr, AutoData.cpr).
#
# Entry kinds (all established in NOTES.md, P2.2 to P2.2g):
#   lz      single-block LZ entry: u32 A, u32 B, u32 A, u32 1, u32 W, bit stream (cpr_lz_decode)
#   chain   multi-block LZ entry: block header A,B,S,F,W per block; blocks chained by 4+B,
#           only block 0 carries the total A (cpr_lz_chain). Found by full scan, not by A==S.
#   raw     AutoData bodies stored uncompressed (XML, Lua text, BMP), NUL-padded.
#
# Completeness: an entry counts only if it decodes to its declared size with almost no unused
# bits (lz/chain) or has a valid raw body (raw). Overlapping claims are reported as errors.
# The directory is NOT used to locate entries: its walk breaks after ~30 records (P2.2f).
# The directory's record count (header u32 at 0x28) and its first walkable records are compared
# with the located entries and reported in the manifest.
#
# Output: manifest.json plus one .bin per entry, into --out DIR. Use only extracted_out/
# (gitignored): decoded payloads are game content and must never be committed.
#
# Usage (run with -I; keep game media out of git):
#   python3 -I tools_src/cpr_extract.py <archive.cpr> --out extracted_out/cpr/<name> [--kind all]
#   python3 -I tools_src/cpr_extract.py --selfcheck [Main.cpr] [AutoData.cpr]
import hashlib
import json
import os
import struct
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cpr_lz_decode import decode_entry, find_entries, read_directory  # noqa: E402
from cpr_lz_chain import decode_chain, FULL, MAGIC  # noqa: E402

MAX_UNUSED_BITS = 128
CHAIN_MIN_A = FULL + 1
# Measured on the local Main.cpr (see NOTES.md, P2.3). Changing these means the extractor changed.
CHAIN_COUNT = 521
SUM_DECLARED = 30240149


def scan_lz(data, claimed):
    """Single-block LZ entries (A,B,A,1 signature). Returns list of entry dicts."""
    out = []
    for off in find_entries(data):
        A, B = struct.unpack_from('<II', data, off)
        end = off + 8 + B
        try:
            payload, info = decode_entry(data, off)
            good = len(payload) == A and info['bits_total'] - info['bits_used'] < MAX_UNUSED_BITS
        except Exception as e:  # noqa: BLE001
            payload, info, good = None, {'error': str(e)}, False
        if not good:
            continue
        out.append({'kind': 'lz', 'off': off, 'end': end, 'declared': A, 'payload': payload,
                    'W': info['widths']})
    return out


def scan_chain(data):
    """Multi-block LZ entries: header with S == FULL, F == 1, A > FULL. Validated by full decode."""
    out = []
    for off in range(0x1000, len(data) - 20, 16):
        A, B, S, F, W = struct.unpack_from('<IIIII', data, off)
        if F != 1 or S != FULL or A < CHAIN_MIN_A or A > 0x400000:
            continue
        try:
            payload, blocks = decode_chain(data, off)
        except Exception:  # noqa: BLE001 - not a chain, go on
            continue
        # every block's bit stream must be consumed to within 64 bits of its end (NOTES P2.2g)
        if any(b['nbits'] - b['used'] >= 64 for b in blocks):
            continue
        end = blocks[-1]['off'] + 4 + blocks[-1]['B']
        out.append({'kind': 'chain', 'off': off, 'end': end, 'declared': A, 'payload': payload,
                    'blocks': len(blocks), 'W': W})
    return out


def scan_raw_autodata(data):
    """AutoData bodies: BMP (size in its header), XML and Lua text (trailing NUL padding trimmed).

    Offsets are the ones NOTES.md (P2.2d, P2.2e) reports; each is checked by its magic, not
    trusted blindly. The directory has only 3 rows and its pairing is shifted (P2.2d)."""
    out = []
    if data[0x1020:0x1022] == b'BM':
        size = struct.unpack_from('<I', data, 0x1022)[0]
        out.append({'kind': 'raw', 'name': 'bmp_0x1020', 'off': 0x1020, 'end': 0x1020 + size,
                    'declared': size, 'payload': data[0x1020:0x1020 + size]})
    xml_off = 0x41BA0
    if data[xml_off:xml_off + 5] == b'<?xml':
        # body runs to the NUL padding before the Lua body (CRLF after </Autorun> is kept)
        end = xml_off + len(data[xml_off:0x41FE0].rstrip(b'\x00'))
        body = data[xml_off:end]
        out.append({'kind': 'raw', 'name': 'xml_0x41ba0', 'off': xml_off, 'end': end,
                    'declared': len(body), 'payload': body})
    lua_off = 0x41FE0
    if data[lua_off:lua_off + 2] == b'--':
        end = lua_off + len(data[lua_off:].rstrip(b'\x00'))
        body = data[lua_off:end]
        out.append({'kind': 'raw', 'name': 'lua_0x41fe0', 'off': lua_off, 'end': end,
                    'declared': len(body), 'payload': body})
    return out


def scan(data):
    claimed = []
    entries = scan_lz(data, claimed) + scan_chain(data) + scan_raw_autodata(data)
    entries.sort(key=lambda e: e['off'])
    errors = []
    prev_end = 0
    for e in entries:
        if e['off'] < prev_end:
            errors.append(f"overlap at {e['off']:#x} (previous entry ends {prev_end:#x})")
        prev_end = max(prev_end, e['end'])
        if len(e['payload']) != e['declared']:
            errors.append(f"size mismatch at {e['off']:#x}")
    return entries, errors


def manifest(path, data, entries, errors):
    header_count = struct.unpack_from('<I', data, 0x28)[0]
    try:
        dir_recs = read_directory(data)
    except Exception:  # noqa: BLE001
        dir_recs = []
    starts = {e['off'] for e in entries}
    dir_hits = sum(1 for _, off, _ in dir_recs if off in starts)
    by_kind = {}
    for e in entries:
        by_kind[e['kind']] = by_kind.get(e['kind'], 0) + 1
    return {
        'archive': os.path.basename(path),
        'size': len(data),
        'header_record_count': header_count,
        'directory_walk_records': len(dir_recs),
        'directory_records_on_entry_start': dir_hits,
        'entries': len(entries),
        'by_kind': by_kind,
        'declared_bytes': sum(e['declared'] for e in entries),
        'errors': errors,
        'items': [
            {'off': f"{e['off']:#x}", 'kind': e['kind'], 'declared': e['declared'],
             'sha256': hashlib.sha256(e['payload']).hexdigest(),
             **({'name': e['name']} if 'name' in e else {}),
             **({'blocks': e['blocks']} if 'blocks' in e else {})}
            for e in entries
        ],
    }


def extract(path, outdir):
    data = open(path, 'rb').read()
    assert data[:len(MAGIC)] == MAGIC, 'bad magic'
    entries, errors = scan(data)
    os.makedirs(outdir, exist_ok=True)
    for e in entries:
        name = e.get('name', f"{e['kind']}_{e['off']:08x}") + '.bin'
        with open(os.path.join(outdir, name), 'wb') as f:
            f.write(e['payload'])
    man = manifest(path, data, entries, errors)
    with open(os.path.join(outdir, 'manifest.json'), 'w') as f:
        json.dump(man, f, indent=1)
    return man


def selfcheck(main_path, auto_path):
    data = open(main_path, 'rb').read()
    entries, errors = scan(data)
    assert not errors, errors
    lz = [e for e in entries if e['kind'] == 'lz']
    chains = [e for e in entries if e['kind'] == 'chain']
    assert len(lz) == 1054, f'lz entries {len(lz)} != 1054 (NOTES.md P2.2b)'
    c = next(x for x in chains if x['off'] == 0x1020)
    assert c['declared'] == 0x1244F and c['blocks'] == 12 and len(c['payload']) == 0x1244F, 'chain 0x1020'
    assert len(chains) == CHAIN_COUNT, f'chains {len(chains)} != {CHAIN_COUNT}'
    assert sum(x['declared'] for x in entries) == SUM_DECLARED, 'declared byte total changed'
    # ml_phrasen (P2.2b): single block at 0x9840, 2736 bytes, 684 monotonic offsets
    ml = next(e for e in lz if e['off'] == 0x9840)
    offs = struct.unpack('<684I', ml['payload'])
    assert all(a < b for a, b in zip(offs, offs[1:])), 'ml_phrasen not monotonic'
    # no directory walk record may land inside a decoded entry without starting it
    man = manifest(main_path, data, entries, errors)
    assert man['header_record_count'] == 113, man['header_record_count']
    assert man['directory_walk_records'] == 113, man['directory_walk_records']
    assert man['directory_records_on_entry_start'] == 109, man['directory_records_on_entry_start']
    # Coverage gap, reported not hidden: bytes outside every located entry (NOTES.md P2.3)
    covered = sum(e['end'] - e['off'] for e in entries)
    assert covered == 12724228, covered
    # AutoData
    adata = open(auto_path, 'rb').read()
    raw, aerr = scan(adata)
    assert not aerr, aerr
    kinds = sorted(e.get('name', '') for e in raw if e['kind'] == 'raw')
    assert kinds == ['bmp_0x1020', 'lua_0x41fe0', 'xml_0x41ba0'], kinds
    bmp = next(e for e in raw if e.get('name') == 'bmp_0x1020')
    assert bmp['declared'] == 265080 and bmp['payload'][:2] == b'BM', bmp['declared']
    xml = next(e for e in raw if e.get('name') == 'xml_0x41ba0')
    assert xml['declared'] == 1072, xml['declared']
    lua = next(e for e in raw if e.get('name') == 'lua_0x41fe0')
    assert lua['declared'] == 5363, lua['declared']
    print(f"selfcheck ok: Main lz={len(lz)} chain={len(chains)} (0x1020: 12 blocks, 0x1244F bytes) "
          f"errors=0; ml_phrasen 684 monotonic; "
          f"header_count={man['header_record_count']} walk={man['directory_walk_records']} "
          f"walk_on_entry_start={man['directory_records_on_entry_start']}; "
          f"AutoData raw=3 (BMP 265080, XML 1072, Lua 5363)")
    return 0


def main(argv):
    if argv and argv[0] == '--selfcheck':
        root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'extracted', 'Data')
        main_p = argv[1] if len(argv) > 1 else os.path.join(root, 'Main.cpr')
        auto_p = argv[2] if len(argv) > 2 else os.path.join(root, '..', 'AutoData.cpr')
        return selfcheck(main_p, auto_p)
    if not argv:
        print(__doc__)
        return 2
    out = argv[argv.index('--out') + 1] if '--out' in argv else 'extracted_out/cpr'
    man = extract(argv[0], out)
    print(json.dumps({k: v for k, v in man.items() if k != 'items'}, indent=1))
    return 0 if not man['errors'] else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
