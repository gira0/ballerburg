# P2.3: extractor for ASCARON_ARCHIVE V0.9 (.cpr) files (Main.cpr, AutoData.cpr).
#
# Entries (every byte range that holds a payload) come from cpr_locate.locate, which finds
# four kinds, each checked by decoding or by its own length field (see NOTES P2.2h, P2.3b):
#   lz     single LZ block, header A,B,A,1 (cpr_locate.scan_lz)
#   chain  block chain; LZ and stored blocks (cpr_locate.decode_any_chain)
#   jpeg   raw JPEG file, extent from its marker segments
#   wav    raw RIFF/WAVE file, extent from its RIFF size
# AutoData.cpr has no LZ entries; its three raw bodies (BMP, XML, Lua) come from scan_raw_autodata.
#
# Names come from the directory, which has two tables in Main.cpr:
#   header  the walk from 0x30 (cpr_lz_decode.read_directory), count in the header word 0x28
#   pages   4096-byte name pages (cpr_locate.name_pages). Page header: capacity, used bytes, record
#           count (+8), records start at +0x10 (parse_name_page_game).
#   Both use the game's record order: u32 offset | u32 size | u32 kind (1 or 2) | name\0 (Latin-1)
#   (pages since P8.7aa, header since P2.2k).
# A directory record is resolved against the located entries. Its status is:
#   entry        its offset is the start of a located entry (the entry is written, named after it)
#   empty        size 0: nothing to write
#   placeholder  its bytes are FF FF FF FF (written as the 4 raw bytes, not decoded)
#   inside       its offset falls inside a located entry but is not that entry's start
#   unlocated    neither; its bytes are written as a raw slice (data[off:off+size]), not decoded
#   entry        (3 records, P2.3c) the name ends its page and the off/size fields do not fit in it:
#                the page's used count ends right after the NUL, and the record's entry starts at the
#                page end (p + 0x1000, a located 16-aligned entry). Its size is the entry extent, see
#                size_rule. Shown as status entry with spill true.
#   unparsed     (only if a spilled name has no located entry at its page end; 0 records today)
#   raw-text / raw-table  (P2.3d) uncompressed attribute text or u32 plateau tables at their own
#                offset, not covered by any scan; matched by content (classify_uncovered). Only
#                sinelist.dat (a raw sine table) stays unlocated.
# Every record with a usable offset therefore leaves a file.
#
# Output (--out DIR, default extracted_out/cpr/<archive>): entries/<off>_<name>.bin (one file per
# located entry), raw/<off>_<name>.bin (unlocated record slices), manifest.json (entries, records,
# counts, errors). extracted_out/ is gitignored: payloads are game content, never commit them.
#
# Usage (run with -I; keep game media out of git):
#   python3 -I tools_src/cpr_extract.py <archive.cpr> [--out extracted_out/cpr/<name>]
#   python3 -I tools_src/cpr_extract.py --selfcheck [Main.cpr] [AutoData.cpr]
import bisect
import hashlib
import json
import os
import re
import struct
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cpr_lz_decode import decode_entry, find_entries, read_directory  # noqa: E402

MAGIC = b'ASCARON_ARCHIVE V0.9'
PLACEHOLDER = b'\xff\xff\xff\xff'
PAGE = 0x1000
MAX_UNUSED_BITS = 128
DEFAULT_ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'extracted')


def _cpr_locate():
    # Imported lazily: cpr_locate imports scan_lz from this module, so a top-level import
    # would be circular.
    import cpr_locate
    return cpr_locate


def scan_lz(data, claimed=None):
    """Single-block LZ entries (A,B,A,1 signature), validated by decoding to A bytes with fewer
    than MAX_UNUSED_BITS unused bits. cpr_locate imports this function under this name."""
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


def scan_raw_autodata(data):
    """AutoData bodies: BMP (size in its header), XML and Lua text (trailing NUL padding trimmed).

    Offsets are the ones NOTES.md (P2.2d, P2.2e) reports; each is checked by its magic, not
    trusted blindly. The three directory rows give the same offsets and sizes (P2.2k, selfcheck)."""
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


def decode_entries(data):
    """Locate every entry and decode its payload. Returns entries sorted by offset."""
    cl = _cpr_locate()
    located, gaps, stats = cl.locate(data)
    entries = []
    for e in located:
        k = e['kind']
        if k == 'lz':
            payload, _info = decode_entry(data, e['off'])
            extra = {}
        elif k == 'chain':
            payload, blocks = cl.decode_any_chain(data, e['off'])
            extra = {'blocks': len(blocks), 'stored_blocks': sum(1 for b in blocks if b['kind'] == 'stored')}
        else:  # jpeg, wav: raw bytes as stored
            payload = data[e['off']:e['end']]
            extra = {}
        entries.append({'off': e['off'], 'end': e['end'], 'kind': k, 'declared': e['declared'],
                        'payload': payload, 'names': [], **extra})
    entries.sort(key=lambda x: x['off'])
    return entries, stats


def parse_name_page(data, p):
    """Records of one name page at offset p. Raises ValueError if the page does not parse.

    A last record whose off/size would lie past the page end is returned with status 'unparsed'
    and boundary p + PAGE. Three pages end this way (0x497d20, 0x3ac7e60, 0x3ea3480). For them the
    page's used count ends right after the name NUL, so the off/size fields are not in the page;
    the entry that starts at p + PAGE is the record's entry (resolve(); notes P2.3c)."""
    cap, used, cnt = struct.unpack_from('<III', data, p)
    if cap != PAGE or cnt == 0:
        raise ValueError(f'page {p:#x}: capacity {cap:#x}, count {cnt}')
    out, q = [], p + 0x18
    for i in range(cnt):
        kind = struct.unpack_from('<I', data, q)[0]
        e = data.index(b'\x00', q + 4)
        name = data[q + 4:e].decode('latin1')
        if kind not in (1, 2) or not name:
            raise ValueError(f'page {p:#x}: bad record at {q:#x} (kind {kind})')
        if e + 9 > p + PAGE:
            if i != cnt - 1:
                raise ValueError(f'page {p:#x}: record {i} runs past the page end')
            if used != e + 1 - p:
                raise ValueError(f'page {p:#x}: used {used:#x} != name end {e + 1 - p:#x}')
            out.append({'src': f'page@{p:#x}', 'name': name, 'off': None, 'size': None,
                        'status': 'unparsed', 'boundary': p + PAGE})
            return out
        off, size = struct.unpack_from('<II', data, e + 1)
        out.append({'src': f'page@{p:#x}', 'name': name, 'off': off, 'size': size})
        q = e + 9
    return out


def parse_name_page_game(data, p):
    """Records of one name page at p in the order Archiver.dll's open routine walks them (P8.4ab).

    Record layout: u32 off | u32 size | u32 kind | name\\0, the next record right after the NUL, records
    from p+0x10. So a name takes the (off, size) written BEFORE it. parse_name_page reads the same bytes
    as kind | name | off | size and pairs each name with the (off, size) after it: its name k holds the
    game's record k+1. Use this one for manifest names (P8.7aa). The walk must end exactly at used."""
    cap, used, cnt = struct.unpack_from('<III', data, p)
    if cap != PAGE or cnt == 0:
        raise ValueError(f'page {p:#x}: capacity {cap:#x}, count {cnt}')
    out, r = [], p + 0x10
    for i in range(cnt):
        if r + 12 > p + PAGE:
            raise ValueError(f'page {p:#x}: record {i} starts past the page end')
        off, size, kind = struct.unpack_from('<III', data, r)
        e = data.find(b'\x00', r + 12, p + PAGE)
        if e < 0:
            raise ValueError(f'page {p:#x}: record {i} has no name end')
        name = data[r + 12:e].decode('latin1')
        if kind not in (1, 2) or not name:
            raise ValueError(f'page {p:#x}: bad record at {r:#x} (kind {kind})')
        out.append({'src': f'page@{p:#x}', 'name': name, 'off': off, 'size': size, 'kind': kind})
        r = e + 1
    if r - p != used:
        raise ValueError(f'page {p:#x}: used {used:#x} != walk end {r - p:#x}')
    return out


# P2.2i: one name page of Main.cpr at 0x8489620 is missed by name_pages (its word at +0x18 is 1,
# not 2). Layout, verified on the media (notes/P2.2i-name-page-0x8489620.md): u32 capacity 0x1000,
# u32 used, u32 record count (85), a leading u32 1 at +0x18 (not a record), then records from +0x1C:
# name\0 (Latin-1, may hold spaces and umlauts) | u32 off | u32 size | u32 kind.
FLAT_PAGE = 0x8489620
FLAT_RECS = 85


def parse_flat_page(data, p):
    """Records of the flat name page at p (P2.2i). Raises ValueError if it does not parse."""
    cap, used, cnt = struct.unpack_from('<III', data, p)
    if cap != PAGE or cnt != FLAT_RECS or struct.unpack_from('<I', data, p + 0x18)[0] != 1:
        raise ValueError(f'flat page {p:#x}: capacity {cap:#x}, count {cnt}')
    out, q = [], p + 0x1C
    for _ in range(cnt):
        e = data.index(b'\x00', q)
        name = data[q:e].decode('latin1')
        if not name or e + 13 > p + PAGE:
            raise ValueError(f'flat page {p:#x}: bad record at {q:#x}')
        off, size, kind = struct.unpack_from('<III', data, e + 1)
        out.append({'src': f'page@{p:#x}', 'name': name, 'off': off, 'size': size,
                    'kind': kind})
        q = e + 13
    if q > p + PAGE:
        raise ValueError(f'flat page {p:#x}: records run past the page end')
    return out


def read_records(data):
    """All directory records: the header table, the name pages, and the flat page at FLAT_PAGE."""
    recs = [{'src': 'header@0x30', 'name': n, 'off': o, 'size': s}
            for n, o, s in read_directory(data)]
    # P8.7aa: the game's record order (off | size | kind | name), not the old kind | name | off | size
    # reading that shifted every name by one record. Flat page: same layout (P8.4ab).
    for p in _cpr_locate().name_pages(data):
        recs += parse_name_page_game(data, p['off'])
    recs += parse_name_page_game(data, FLAT_PAGE)
    return recs


def safe_name(name):
    base = name.replace('\\', '/').rsplit('/', 1)[-1] or 'unnamed'
    return re.sub(r'[^A-Za-z0-9._-]', '_', base)[:80]


def size_rule(e):
    """Record size of an entry: its extent, plus 4 for chains. Holds for all 1913 normal entry
    records (selfcheck): lz 1017 and 1 with declared size, jpeg, wav, chain 770 with extent + 4."""
    return e['end'] - e['off'] + (4 if e['kind'] == 'chain' else 0)


def resolve(data, entries, recs):
    """Attach each record to its entry (or classify it). Fills entry['names']."""
    starts = {e['off']: e for e in entries}
    for r in recs:
        if r.get('status') == 'unparsed':
            # spilled name (P2.3c): its entry starts at the page end; size from the entry
            if r['boundary'] not in starts:
                continue
            r['off'] = r['boundary']
            r['size'] = size_rule(starts[r['boundary']])
            r['spill'] = True
        o, s = r['off'], r['size']
        if o in starts:
            r['status'] = 'entry'
            r['entry'] = o
            starts[o]['names'].append(r['name'])
        elif s == 0:
            r['status'] = 'empty'
        elif data[o:o + 4] == PLACEHOLDER and s == 4:
            r['status'] = 'placeholder'
        elif any(e['off'] < o < e['end'] for e in entries):
            r['status'] = 'inside'
        else:
            r['status'] = classify_uncovered(data, r) or 'unlocated'
    return recs


# P2.3d: the 69 records that no LZ/chain/jpeg/wav scan covers are uncompressed payloads stored at
# their own offset (16-aligned, no LZ header, no magic). Two families, both checked by content:
#   raw-text   ASCII attribute scripts `ATTRIBUTES\n ... \n` (Particles\*.pda, Level\Level07.pln):
#              the record size is exactly the text length, ending on the final '\n' (51 records).
#   raw-table  u32 lists of Data\Plateaus\* records, ended by a FF FF FF FF sentinel (17 records).
# Data\sinelist.dat (8192 bytes, a sine table) matches neither and stays `unlocated` (P2.2h, P2.3d).
RAW_TEXT_MAGIC = b'ATTRIBUTES\n'


def classify_uncovered(data, r):
    o, s = r['off'], r['size']
    b = data[o:o + s]
    if o % 16 == 0 and b.startswith(RAW_TEXT_MAGIC) and b.endswith(b'\n'):
        return 'raw-text'
    if (r['name'].startswith('Data\\Plateaus\\') and s >= 8 and s % 4 == 0
            and b[-4:] == PLACEHOLDER and b[:-4].count(PLACEHOLDER) == 0):
        return 'raw-table'
    return None


def is_raw(r):
    return r['status'] in ('unlocated', 'inside', 'placeholder', 'raw-text', 'raw-table') \
        and r['size'] > 0


def write_outputs(outdir, data, entries, recs):
    for sub in ('entries', 'raw'):
        os.makedirs(os.path.join(outdir, sub), exist_ok=True)
    for e in entries:
        n = e['names'][0] if e['names'] else f"{e['kind']}"
        e['file'] = f"entries/{e['off']:08x}_{safe_name(n)}.bin"
        with open(os.path.join(outdir, e['file']), 'wb') as f:
            f.write(e['payload'])
    by_off = {e['off']: e for e in entries}
    for r in recs:
        if r['status'] == 'entry':
            r['file'] = by_off[r['off']]['file']
    for r in recs:
        if is_raw(r):
            r['file'] = f"raw/{r['off']:08x}_{safe_name(r['name'])}.bin"
            with open(os.path.join(outdir, r['file']), 'wb') as f:
                f.write(data[r['off']:r['off'] + r['size']])


def summarize(data, entries, recs, stats, errors):
    by_kind = {}
    for e in entries:
        by_kind[e['kind']] = by_kind.get(e['kind'], 0) + 1
    by_status = {}
    for r in recs:
        by_status[r['status']] = by_status.get(r['status'], 0) + 1
    # records whose size field matches the entry: lz/chain/jpeg/wav sizes are the on-disk extent
    # rounded as in cpr_locate, so this is reported, not asserted
    by_off = {e['off']: e for e in entries}
    size_match = sum(1 for r in recs if r['status'] == 'entry'
                     and r['size'] in (by_off[r['off']]['end'] - r['off'], by_off[r['off']]['declared']))
    names = {}
    for r in recs:
        if r['status'] == 'entry':
            names.setdefault(r['name'], set()).add(r['entry'])
    conflicts = sorted(n for n, offs in names.items() if len(offs) > 1)
    return {
        'size': len(data),
        'entries': len(entries),
        'entries_by_kind': by_kind,
        'entry_declared_bytes': sum(e['declared'] for e in entries),
        'entry_payload_bytes': sum(len(e['payload']) for e in entries),
        'records': len(recs),
        'records_by_source': {s: sum(1 for r in recs if r['src'] == s)
                              for s in sorted({r['src'] for r in recs})},
        'records_by_status': by_status,
        'record_size_matches_entry': size_match,
        'distinct_names_on_entries': len(names),
        'names_with_conflicting_offsets': conflicts,
        'spilled_records': sum(1 for r in recs if r.get('spill')),
        'raw_files': sum(1 for r in recs if is_raw(r)),
        'raw_slice_bytes': sum(r['size'] for r in recs if is_raw(r)),
        'locate_stats': stats,
        'errors': errors,
    }


def check(entries, recs):
    errors = []
    for e in entries:
        if len(e['payload']) != e['declared']:
            errors.append(f"size mismatch at {e['off']:#x}: {len(e['payload'])} != {e['declared']}")
    for a, b in zip(entries, entries[1:]):
        if b['off'] < a['end']:
            errors.append(f"overlap at {b['off']:#x}")
    return errors


def manifest_entries(entries):
    return [{'off': f"{e['off']:#x}", 'kind': e['kind'], 'declared': e['declared'],
             'file': e['file'], 'names': e['names'],
             'sha256': hashlib.sha256(e['payload']).hexdigest(),
             **{k: e[k] for k in ('blocks', 'stored_blocks') if k in e}} for e in entries]


def extract_main(path, outdir):
    data = open(path, 'rb').read()
    assert data[:len(MAGIC)] == MAGIC, 'bad magic'
    entries, stats = decode_entries(data)
    recs = resolve(data, entries, read_records(data))
    errors = check(entries, recs)
    os.makedirs(outdir, exist_ok=True)
    write_outputs(outdir, data, entries, recs)
    errors += [f"record without file: {r['name']} ({r['status']})" for r in recs
               if (r['status'] == 'entry' or is_raw(r)) and not r.get('file')]
    summary = summarize(data, entries, recs, stats, errors)
    man = {'archive': os.path.basename(path), 'summary': summary,
           'entries': manifest_entries(entries),
           'records': [{k: r[k] for k in ('src', 'name', 'off', 'size', 'status', 'file', 'spill',
                                          'boundary')
                        if k in r}
                       for r in recs]}
    with open(os.path.join(outdir, 'manifest.json'), 'w') as f:
        json.dump(man, f, indent=1)
    return summary


def extract_autodata(path, outdir):
    data = open(path, 'rb').read()
    assert data[:len(MAGIC)] == MAGIC, 'bad magic'
    raw = scan_raw_autodata(data)
    os.makedirs(os.path.join(outdir, 'entries'), exist_ok=True)
    for e in raw:
        e['file'] = f"entries/{e['off']:08x}_{e['name']}.bin"
        with open(os.path.join(outdir, e['file']), 'wb') as f:
            f.write(e['payload'])
    man = {'archive': os.path.basename(path),
           'entries': [{'off': f"{e['off']:#x}", 'kind': 'raw', 'name': e['name'],
                        'declared': e['declared'], 'file': e['file'],
                        'sha256': hashlib.sha256(e['payload']).hexdigest()} for e in raw]}
    with open(os.path.join(outdir, 'manifest.json'), 'w') as f:
        json.dump(man, f, indent=1)
    return {'entries': len(raw), 'declared_bytes': sum(e['declared'] for e in raw)}


# Measured on the local media (NOTES P2.3). A change here means the extractor or the media changed.
EXPECT = {
    'entries_by_kind': {'lz': 1054, 'chain': 897, 'jpeg': 231, 'wav': 13},
    'records': 113 + 2089,
    # P8.7aa: game record order (parse_name_page_game). The old reading had 20 empty and 55 raw-text
    # records and 3 spilled names; in the game's order they are entries, raw-text and in-page records.
    'records_by_status': {'entry': 2016, 'placeholder': 112,
                          'raw-text': 56, 'raw-table': 17, 'unlocated': 1},
    'spilled_records': 0,
    'raw_files': 186,  # P2.2k: 1 unlocated + 112 placeholder + 56 raw-text + 17 raw-table
    'records_by_source': {'header@0x30': 113, 'page_total': 2089},
}


def selfcheck(main_path, auto_path):
    data = open(main_path, 'rb').read()
    entries, stats = decode_entries(data)
    recs = resolve(data, entries, read_records(data))
    errors = check(entries, recs)
    assert not errors, errors
    s = summarize(data, entries, recs, stats, errors)
    assert s['entries_by_kind'] == EXPECT['entries_by_kind'], s['entries_by_kind']
    assert s['entries'] == sum(EXPECT['entries_by_kind'].values())
    # every entry's payload length equals its declared size (checked in check())
    assert s['entry_payload_bytes'] == s['entry_declared_bytes']
    # chain at 0x1020 (P2.2b): 12 blocks, 0x1244F bytes
    c = next(e for e in entries if e['off'] == 0x1020)
    assert c['kind'] == 'chain' and c['blocks'] == 12 and c['declared'] == 0x1244F, c
    # ml_phrasen (P2.2b): single block at 0x9840, 684 monotonic u32 offsets
    ml = next(e for e in entries if e['off'] == 0x9840)
    offs = struct.unpack('<684I', ml['payload'])
    assert all(a < b for a, b in zip(offs, offs[1:])), 'ml_phrasen not monotonic'
    # directory: header count 113 (word 0x28) and 22 name pages
    assert struct.unpack_from('<I', data, 0x28)[0] == 113
    assert s['records'] == EXPECT['records'], s['records']
    assert s['records_by_source']['header@0x30'] == 113
    assert sum(v for k, v in s['records_by_source'].items() if k != 'header@0x30') == 2089
    st = s['records_by_status']
    assert sum(st.values()) == s['records'], st
    assert st == EXPECT['records_by_status'], st
    assert s['raw_files'] == EXPECT['raw_files'], s['raw_files']
    assert st.get('entry', 0) >= 1900, st
    # P2.3c: the three spilled names resolve to the entries at their page ends (p + 0x1000),
    # and every entry record's size follows size_rule (chain: extent + 4, others: extent)
    by_off = {e['off']: e for e in entries}
    # P8.7aa: in the game's order those three names are records inside their page (no spill); each
    # still points at the entry at the page end (P2.3c), now with its own off/size.
    spilled = sorted((r['name'], r['off']) for r in recs if r.get('spill'))
    assert spilled == [], spilled
    for o in (0x498d20, 0x3ac8e60, 0x3ea4480):
        assert o in by_off and by_off[o]['kind'] in ('chain', 'lz'), hex(o)
    assert s['spilled_records'] == EXPECT['spilled_records'], s['spilled_records']
    bad = [r for r in recs if r['status'] == 'entry' and r['size'] != size_rule(by_off[r['off']])]
    assert not bad, [(r['name'], r['size']) for r in bad[:3]]
    chain_recs = sum(1 for r in recs if r['status'] == 'entry' and by_off[r['off']]['kind'] == 'chain')
    # P8.7aa, game record order: 778 chain records on the 22 name pages + 71 on the flat page (P2.2i)
    # + 2 in the header table (P2.2k: ml_phrasen.dat and ml_tooltips.dat).
    assert chain_recs == 778 + 71 + 2, chain_recs
    # P2.2i: the flat page names the Sound\WeaponFX\ entries (31 keys). P8.7aa: in game record order
    # all 31 point at entries; the old reading gave 29 keys and an empty katapult_horizontal.
    wfx = {r['name']: r for r in recs if r['src'] == f'page@{FLAT_PAGE:#x}'
           and r['name'].startswith('Sound\\WeaponFX\\')}
    assert len(wfx) == 31, len(wfx)
    # P8.7aa, game record order: all 31 names are entries; katapult_horizontal is no empty slot
    # (the old reading shifted it onto the record before it).
    assert sum(1 for r in wfx.values() if r['status'] == 'entry') == 31
    assert wfx['Sound\\WeaponFX\\katapult_horizontal.wav']['off'] == 0x8c538c0
    assert by_off[wfx['Sound\\WeaponFX\\aufschlag_bombe.wav']['off']]['kind'] == 'chain'
    # P8.7aa: game order gives aufschlag_bombe its own off/size (the old reading had the next record's)
    assert wfx['Sound\\WeaponFX\\aufschlag_bombe.wav']['off'] == 0x87d3400
    assert wfx['Sound\\WeaponFX\\aufschlag_bombe.wav']['size'] == 477356
    assert wfx['Sound\\WeaponFX\\katapult_abschuss_schwer.wav']['status'] == 'entry'
    # P2.3d: the uncovered records other than sinelist.dat match their content family, each one
    # is raw data at its own offset (no entry start or entry extent inside it), and the content
    # checks hold: text ends at its size, tables end with the sentinel
    starts = sorted(by_off)
    uncovered = [r for r in recs if r['status'] in ('raw-text', 'raw-table', 'unlocated')]
    assert len(uncovered) == 74, len(uncovered)
    for r in uncovered:
        assert r['off'] % 16 == 0 or r['status'] == 'unlocated', r
        i = bisect.bisect_right(starts, r['off'])
        assert i == len(starts) or starts[i] >= r['off'] + r['size'], (r['name'], hex(r['off']))
        b = data[r['off']:r['off'] + r['size']]
        if r['status'] == 'raw-text':
            assert b.startswith(RAW_TEXT_MAGIC) and b.endswith(b'\n'), r['name']
        elif r['status'] == 'raw-table':
            assert struct.unpack_from('<I', b, len(b) - 4)[0] == 0xFFFFFFFF, r['name']
    assert sum(1 for r in recs if r['status'] == 'raw-text') == 56
    assert sum(1 for r in recs if r['status'] == 'raw-table') == 17
    assert [r['name'] for r in uncovered if r['status'] == 'unlocated'] == ['Data\\sinelist.dat']
    # P2.2k: header records under the game's names (kind of entry or record status)
    hdr = {r['name'].split('\\')[-1]: r for r in recs if r['src'] == 'header@0x30'}
    assert hdr['ml_phrasen.dat']['off'] == 0x1020 and hdr['ml_phrasenpointer.dat']['off'] == 0x9840
    assert all(by_off[hdr[f'Shading{i:02d}.dat']['off']]['declared'] == 1161 for i in range(28))
    assert hdr['plateau.-1']['status'] == 'placeholder' and hdr['plateau.0']['status'] == 'raw-table'
    assert all(hdr[f'plateau.{i}']['status'] == 'entry' for i in (1, 10, 100, 101))
    assert not [r['name'] for r in recs if r['status'] == 'inside']
    # every located entry is named by at least one record, or is unnamed (reported)
    unnamed = sum(1 for e in entries if not e['names'])
    print('unnamed entries:', unnamed)
    # AutoData: 3 raw bodies, BMP 265080, XML 1072, Lua 5363 (P2.2d, P2.2e)
    raw = scan_raw_autodata(open(auto_path, 'rb').read())
    assert sorted(e['name'] for e in raw) == ['bmp_0x1020', 'lua_0x41fe0', 'xml_0x41ba0']
    sizes = {e['name']: e['declared'] for e in raw}
    listed = read_directory(open(auto_path, 'rb').read())   # P2.2k: the directory agrees with the magic scan
    assert [(o, s) for _, o, s in listed] == [(e['off'], e['declared']) for e in raw], listed
    assert sizes == {'bmp_0x1020': 265080, 'xml_0x41ba0': 1072, 'lua_0x41fe0': 5363}, sizes
    print(f"selfcheck ok: entries {s['entries_by_kind']} ({s['entries']}), "
          f"declared {s['entry_declared_bytes']} bytes; records {s['records']} = "
          f"header 113 + pages 2089; status {st}; "
          f"names on entries {s['distinct_names_on_entries']}, "
          f"conflicts {len(s['names_with_conflicting_offsets'])}; "
          f"raw slices {s['raw_slice_bytes']} bytes; AutoData raw 3 (BMP, XML, Lua)")
    return 0


def main(argv):
    if argv and argv[0] == '--selfcheck':
        rest = argv[1:]
        main_p = rest[0] if rest else os.path.join(DEFAULT_ROOT, 'Data', 'Main.cpr')
        auto_p = rest[1] if len(rest) > 1 else os.path.join(DEFAULT_ROOT, 'AutoData.cpr')
        return selfcheck(main_p, auto_p)
    if not argv or argv[0].startswith('-'):
        print(__doc__)
        return 2
    path = argv[0]
    name = os.path.basename(path)
    out = argv[argv.index('--out') + 1] if '--out' in argv else os.path.join('extracted_out', 'cpr', name)
    if name.lower() == 'autodata.cpr':
        res = extract_autodata(path, out)
    else:
        res = extract_main(path, out)
    print(json.dumps(res, indent=1))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
