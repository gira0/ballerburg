# P2.2h / P2.3b: locate every byte range of Main.cpr that holds an entry, and name the rest.
#
# Three entry kinds cover the file (all checked by decoding, none trusted by offset):
#   lz      single LZ block, header A,B,A,1 (cpr_extract.scan_lz, 1054 entries)
#   chain   block chain, block header A,B,S,F,W with S = 0x1A00 in every full block. A block
#           is either LZ (F = 1, stream = data[pos+20 : pos+4+B], decodes to S bytes) or
#           stored (F = 0xC0000000: payload = S bytes at pos+20, XOR 0x35). Blocks follow at
#           pos+4+B. The chain ends at the first block with S < 0x1A00. Sum of S must equal A.
#           The earlier scan (cpr_extract.scan_chain) accepted only all-LZ chains with at most
#           64 unused bits per block; both limits excluded real entries (NOTES, P2.3b).
#   jpeg    raw JPEG file stored as is (FF D8 FF ... FF D9), starting on a 16-byte boundary.
#           Its extent is found by walking the JPEG marker segments to EOI (not by searching
#           for FF D9, which also occurs inside entropy data and embedded thumbnails).
#   wav     raw RIFF/WAVE file, not XOR-coded, starting on a 16-byte boundary; extent = RIFF
#           size + 8 (the file's own length field, checked against the WAVE tag).
# Entries are placed in that order; an entry overlapping one already placed is dropped.
#
# Known stored-block detail (unverified, NOTES P2.3b): a stored block's payload is S bytes at
# pos+20, but the next block header starts at pos+4+B = pos+S+16, so the payload's last 4 bytes
# are the next header's A field. Choosing S (not B-16) gives the smallest sample-level jump at
# block joins (tested on the WAV chain at 0x8786520, offsets 16..24 and lengths S-8..S+4).
#
# Usage (run with -I; game media stays out of git):
#   python3 -I tools_src/cpr_locate.py <Main.cpr> [--gaps N]
#   python3 -I tools_src/cpr_locate.py --selfcheck [Main.cpr]
import os, re, struct, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cpr_lz_decode import decode_lz  # noqa: E402
from cpr_extract import scan_lz  # noqa: E402

FULL = 0x1A00
STORED = 0xC0000000
XOR = 0x35
MAX_UNUSED_BITS = 128
MAX_A = 0x1000000
ALIGN = 16
DEFAULT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'extracted', 'Data', 'Main.cpr')


def decode_any_chain(data, start):
    """Decode a chain with LZ and stored blocks. Returns (payload, blocks) or raises ValueError."""
    out = bytearray()
    blocks = []
    A = struct.unpack_from('<I', data, start)[0]
    pos = start
    while True:
        a, B, S, F, W = struct.unpack_from('<5I', data, pos)
        if pos + 20 > len(data) or pos + 4 + B > len(data):
            raise ValueError(f'block past end at {pos:#x}')
        if F == 1:
            if B < 16:
                raise ValueError(f'lz block length {B} at {pos:#x}')
            o, used, nbits = decode_lz(data[pos + 20: pos + 4 + B], S, W)
            if len(o) != S:
                raise ValueError('lz block short')
            blocks.append({'off': pos, 'B': B, 'S': S, 'kind': 'lz', 'unused': nbits - used})
        elif F == STORED:
            # stored blocks: B = S + 12 in every case seen (last block: S = 2, B = 14)
            if B != S + 12 or pos + 20 + S > len(data):
                raise ValueError('stored block past end')
            o = bytes(x ^ XOR for x in data[pos + 20: pos + 20 + S])
            blocks.append({'off': pos, 'B': B, 'S': S, 'kind': 'stored', 'unused': 0})
        else:
            raise ValueError(f'block at {pos:#x}: flag {F:#x}')
        out += o
        if S < FULL:
            break
        pos += 4 + B
    if len(out) != A:
        raise ValueError(f'decoded {len(out)} != A {A:#x}')
    return bytes(out), blocks


def scan_chains(data):
    out = []
    for off in range(0x1000, len(data) - 20, ALIGN):
        A, B, S, F, W = struct.unpack_from('<5I', data, off)
        if S != FULL or F not in (1, STORED) or not (FULL < A <= MAX_A):
            continue
        try:
            payload, blocks = decode_any_chain(data, off)
        except (ValueError, struct.error):
            continue
        if any(b['kind'] == 'lz' and b['unused'] >= MAX_UNUSED_BITS for b in blocks):
            continue
        end = blocks[-1]['off'] + 4 + blocks[-1]['B']
        out.append({'kind': 'chain', 'off': off, 'end': end, 'declared': A,
                    'blocks': len(blocks),
                    'stored': sum(1 for b in blocks if b['kind'] == 'stored')})
    return out


def jpeg_end(data, s):
    """Walk JPEG marker segments from s; return the offset after EOI, or None."""
    if data[s:s + 2] != b'\xff\xd8':
        return None
    p = s + 2
    n = len(data)
    while p + 4 <= n:
        if data[p] != 0xFF:
            return None
        m = data[p + 1]
        if m in (0x00, 0xFF) or 0xD0 <= m <= 0xD7 or m == 0x01:
            p += 1 if m == 0xFF else 2
            continue
        if m == 0xD9:
            return p + 2
        L = struct.unpack_from('>H', data, p + 2)[0]
        p += 2 + L
        if m == 0xDA:                                   # SOS: entropy data up to a real marker
            while True:
                q = data.find(b'\xff', p)
                if q < 0 or q + 1 >= n:
                    return None
                k = data[q + 1]
                if k == 0x00 or 0xD0 <= k <= 0xD7 or k == 0xFF:
                    p = q + 2 if k not in (0xFF,) else q + 1
                    continue
                p = q
                break
    return None


def scan_jpegs(data, placed):
    out = []
    pat = re.compile(rb'\xff\xd8\xff')
    for m in pat.finditer(data):
        s = m.start()
        if s % ALIGN or s < 0x1000 or any(a <= s < b for a, b in placed):
            continue
        e = jpeg_end(data, s)
        if e is None or e - s < 512:
            continue
        out.append({'kind': 'jpeg', 'off': s, 'end': e, 'declared': e - s})
    return out


def scan_wavs(data, placed):
    out = []
    for m in re.finditer(rb'RIFF', data):
        s = m.start()
        if s % ALIGN or s < 0x1000 or data[s + 8:s + 12] != b'WAVE':
            continue
        if any(a <= s < b for a, b in placed):
            continue
        size = struct.unpack_from('<I', data, s + 4)[0] + 8
        if size < 44 or s + size > len(data):
            continue
        out.append({'kind': 'wav', 'off': s, 'end': s + size, 'declared': size})
    return out


def place(cands):
    """Greedy placement by offset, dropping overlaps. Returns (kept, dropped)."""
    kept, dropped = [], 0
    last_end = 0
    for c in sorted(cands, key=lambda c: (c['off'], -(c['end'] - c['off']))):
        if c['off'] < last_end:
            dropped += 1
            continue
        kept.append(c)
        last_end = c['end']
    return kept, dropped


def locate(data):
    lz = [{'kind': 'lz', 'off': e['off'], 'end': e['end'], 'declared': e['declared']}
          for e in scan_lz(data, [])]
    chains = scan_chains(data)
    ents, dropped = place(lz + chains)
    placed = [(e['off'], e['end']) for e in ents]
    jp = scan_jpegs(data, placed)
    placed = placed + [(e['off'], e['end']) for e in jp]
    wv = scan_wavs(data, placed)
    ents2, dropped2 = place(ents + jp + wv)
    gaps = []
    prev = 0
    for e in ents2:
        if e['off'] > prev:
            gaps.append((prev, e['off']))
        prev = max(prev, e['end'])
    if prev < len(data):
        gaps.append((prev, len(data)))
    return ents2, gaps, {'lz_scan': len(lz), 'chain_scan': len(chains),
                         'dropped_overlap': dropped + dropped2, 'jpeg_scan': len(jp),
                         'wav_scan': len(wv)}


def manifest(ents, gaps, stats, size):
    by = {}
    cov = {}
    for e in ents:
        by[e['kind']] = by.get(e['kind'], 0) + 1
        cov[e['kind']] = cov.get(e['kind'], 0) + (e['end'] - e['off'])
    gap_total = sum(b - a for a, b in gaps)
    covered = sum(cov.values())
    return {'counts': by, 'covered_bytes': cov, 'covered_total': covered,
            'gap_bytes': gap_total, 'gap_count': len(gaps), 'file_size': size,
            'stats': stats}


def directory_units(data):
    """Offsets of all directory units, walked as Archiver.dll does (P8.4ae): the first unit is the
    header table at 0x20, the next one is at unit + capacity (+0x00) + extent (+0x0C). The walk ends
    at the end of the file or at a unit with record count 0 (+0x08)."""
    out, p = [], 0x20
    while p + 16 <= len(data):
        cap, used, count, extent = struct.unpack_from('<4I', data, p)
        if count == 0 or cap < 16 or used > cap or p + cap + extent > len(data):
            break
        out.append(p)
        p += cap + extent
    return out


def name_pages(data):
    """Directory pages: every unit after the header table, 4096 bytes each (P2.2l). The earlier
    search for a page whose first record has kind 2 missed the three pages that start with kind 1."""
    return [{'kind': 'names', 'off': p, 'end': p + 0x1000, 'declared': 0x1000}
            for p in directory_units(data)[1:]]


def residual(data, ents, pages):
    """Gaps after entries, name pages, the header (0..0x1020) and the raw sinelist.dat record."""
    cov = sorted([(e['off'], e['end']) for e in ents] +
                 [(e['off'], e['end']) for e in pages] +
                 [(0, 0x1020), (0xF240, 0xF240 + 8192)])
    merged = []
    for a, b in cov:
        if merged and a < merged[-1][1]:
            merged[-1][1] = max(merged[-1][1], b)
        else:
            merged.append([a, b])
    gaps, prev = [], 0
    for a, b in merged:
        if a > prev:
            gaps.append((prev, a))
        prev = max(prev, b)
    if prev < len(data):
        gaps.append((prev, len(data)))
    return gaps


def selfcheck(path):
    data = open(path, 'rb').read()
    # stored chain: 29 stored blocks of S=0x1A00, then the LZ tail; payload = RIFF WAVE, A bytes
    payload, blocks = decode_any_chain(data, 0x8786520)
    assert payload[:4] == b'RIFF' and len(payload) == 0x2FDF2, len(payload)
    assert blocks[-1]['kind'] == 'lz' and blocks[-1]['S'] == 0xBF2
    assert [b['kind'] for b in blocks[:-1]].count('stored') == 23, blocks
    # LZ-only chain at 0x10B05C0: 40 blocks, 0x4002C bytes
    payload2, blocks2 = decode_any_chain(data, 0x10B05C0)
    assert len(payload2) == 0x4002C and len(blocks2) == 40
    # stored tail block at 0x87862E8: S = 2, B = 14
    tail = next(b for b in decode_any_chain(data, 0x875E620)[1] if b['off'] == 0x87862E8)
    assert tail['kind'] == 'stored' and tail['S'] == 2 and tail['B'] == 14
    ents, gaps, stats = locate(data)
    m = manifest(ents, gaps, stats, len(data))
    print('manifest:', m)
    assert m['counts'] == {'lz': 1054, 'chain': 897, 'jpeg': 231, 'wav': 13}, m['counts']
    assert m['covered_total'] + m['gap_bytes'] == len(data)
    assert all(ents[i]['end'] <= ents[i + 1]['off'] for i in range(len(ents) - 1)), 'overlap'
    assert m['covered_total'] / len(data) > 0.998
    pages = name_pages(data)
    assert len(pages) == 25, len(pages)                 # P2.2l: with the three pages that start with kind 1
    cap, _used, _count, extent = struct.unpack_from('<4I', data, pages[-1]['off'])
    assert pages[-1]['off'] + cap + extent == len(data)  # the unit chain ends at the end of the file
    res = residual(data, ents, pages)
    rb = sum(b - a for a, b in res)
    print(f'name pages: {len(pages)}; residual after pages, header and sinelist: {len(res)} gaps, {rb} bytes')
    # sinelist.dat (raw record at 0xF240, size 8192): 4096 u16 values, starts 0, 6, 13, 19 (a sine table,
    # P2.3d; 1943 steps go down)
    vals = struct.unpack_from('<4096H', data, 0xF240)
    assert vals[:4] == (0, 6, 13, 19) and sum(1 for i in range(4095) if vals[i + 1] < vals[i]) == 1943
    print('selfcheck ok')
    return m


def main(argv):
    if '--selfcheck' in argv:
        rest = [a for a in argv[1:] if a != '--selfcheck']
        selfcheck(rest[0] if rest else DEFAULT)
        return 0
    path = argv[1]
    data = open(path, 'rb').read()
    ents, gaps, stats = locate(data)
    m = manifest(ents, gaps, stats, len(data))
    for k, v in sorted(m.items()):
        print(k, v)
    n = int(argv[argv.index('--gaps') + 1]) if '--gaps' in argv else 10
    for a, b in sorted(gaps, key=lambda g: -(g[1] - g[0]))[:n]:
        print(f'gap {a:#010x} {b:#010x} {b - a}')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
