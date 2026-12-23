# P2.2b: decoder for ASCARON_ARCHIVE V0.9 (.cpr) entry payloads.
#
# Codec (reverse-engineered from Archiver.dll, unpacked with UPX; the decoder is
# FUN_10007784 in the unpacked image, the encoder is FUN_10006f30/FUN_10007414/FUN_10007020):
#   entry at offset `off`:
#     u32 A      outer size (unpacked length)
#     u32 B      outer chunk length (B == size - 8 for 108 of 113 Main.cpr entries)
#     -- inner block, starts at off+8 --
#     u32 S      unpacked length again (== A in every checked entry)
#     u32 F      flags: bit31 clear = LZ method; bit31 set = stored (bit30 set = XOR 0x35)
#     u32 W      LZ only: 8 nibbles, class i bit width = cumulative sum of nibbles 0..i
#     ...        bit stream, LSB-first, read from 32-bit little-endian words
#   LZ bit stream symbols:
#     flag bit 0           -> literal: 8 bits follow
#     flag bit 1           -> match:  3 bits class k, then b_k bits offset,
#                             distance = base_k + offset + 1, base_k = sum_{j<k} 2^b_j
#                             length = 2 + sum of chunks; chunk i has i bits (starting at 2),
#                             continue while a chunk equals 2^i - 1
#   Verified: ml_phrasen entry (Main.cpr 0x9840) decodes to 684 monotonic u32 offsets <= 0x12442,
#   which matches the game's pointer table use (arc_Read 0xab0 bytes, then pointer fix-up loop).
#
# Usage (run with -I; keep game media out of git):
#   python3 -I tools_src/cpr_lz_decode.py <archive.cpr> --offset 0x9840 [--out FILE]
#   python3 -I tools_src/cpr_lz_decode.py <archive.cpr> --scan [--out-dir DIR]
#   python3 -I tools_src/cpr_lz_decode.py --selfcheck [Main.cpr]   (asserts the NOTES.md numbers)
import os, struct, sys

XOR_KEY = 0x35


def decode_lz(buf, S, widths):
    """Decode an LZ stream. buf = bytes starting at the first stream byte."""
    cum, masks, bases = [], [], []
    total = 0
    base = 0
    for i in range(8):
        n = (widths >> (4 * i)) & 0xF
        total += n
        cum.append(total)
        masks.append((1 << total) - 1)
        bases.append(base)
        base += 1 << total
    bitpos = 0
    nbits = len(buf) * 8

    def rbits(n):
        nonlocal bitpos
        if bitpos + n > nbits:
            raise ValueError('bit stream exhausted')
        v = 0
        for j in range(n):
            v |= ((buf[bitpos >> 3] >> (bitpos & 7)) & 1) << j
            bitpos += 1
        return v

    out = bytearray()
    while len(out) < S:
        if rbits(1) == 0:
            out.append(rbits(8))
            continue
        k = rbits(3)
        dist = bases[k] + rbits(cum[k]) + 1
        if dist > len(out):
            raise ValueError('distance before start of output')
        length = 2
        width = 2
        while True:
            v = rbits(width)
            length += v
            if v != (1 << width) - 1:
                break
            width += 1
        for _ in range(length):
            if len(out) >= S:
                break
            out.append(out[-dist])
    return bytes(out[:S]), bitpos, nbits


def decode_entry(data, off):
    """Return (payload bytes, info dict) for the entry whose outer header is at `off`."""
    A, B = struct.unpack_from('<II', data, off)
    S, F = struct.unpack_from('<II', data, off + 8)
    info = {'off': off, 'A': A, 'B': B, 'S': S, 'flags': F}
    if F & 0x80000000:
        raw = data[off + 20: off + 20 + S]
        if F & 0x40000000:
            raw = bytes(b ^ XOR_KEY for b in raw)
        info['method'] = 'stored-xor' if F & 0x40000000 else 'stored'
        return raw[:S], info
    W = struct.unpack_from('<I', data, off + 16)[0]
    stream = data[off + 20: off + 8 + B]
    out, used, total = decode_lz(stream, S, W)
    info.update(method='lz', widths=W, bits_used=used, bits_total=total)
    return out, info


HEADER_UNIT = 0x20  # the header table is the 16-byte-header unit at 0x20, its first record is at 0x30


def walk_header(data):
    """Header table in the order Archiver.dll reads it (P8.4ab, P2.2k): u32 off | u32 size | u32 kind | name\\0.
    Returns (records as dicts, end of the walk). The walk must stay inside the unit's capacity."""
    assert data[:20] == b'ASCARON_ARCHIVE V0.9', 'bad magic'
    capacity, _used, count, _extent = struct.unpack_from('<4I', data, HEADER_UNIT)
    pos, limit, recs = HEADER_UNIT + 0x10, HEADER_UNIT + capacity, []
    for _ in range(count):
        off, size, kind = struct.unpack_from('<III', data, pos)
        end = data.index(b'\x00', pos + 12, limit)
        recs.append({'name': data[pos + 12:end].decode('latin1'), 'off': off, 'size': size, 'kind': kind, 'at': pos})
        pos = end + 1
    return recs, pos


def read_directory(data):
    """(name, off, size) of every header record, in the game's order."""
    return [(r['name'], r['off'], r['size']) for r in walk_header(data)[0]]


def find_entries(data):
    """Locate LZ entries by their 16-byte-aligned header signature (A, B, A, 1).

    Does not use the directory."""
    hits = []
    for o in range(0x1000, len(data) - 16, 16):
        A, B, A2, F = struct.unpack_from('<IIII', data, o)
        if F == 1 and A2 == A and 0 < A <= 0x400000 and 8 < B and o + 8 + B <= len(data):
            hits.append(o)
    return hits


def selfcheck(path):
    """Assert the numbers reported in PR #11 on the local Main.cpr (no game bytes stored here)."""
    data = open(path, 'rb').read()
    ok = bad = 0
    for off in find_entries(data):
        try:
            payload, info = decode_entry(data, off)
            good = len(payload) == info['A'] and info['bits_total'] - info['bits_used'] < 128
        except Exception:  # noqa: BLE001
            good = False
        ok += good
        bad += not good
    assert (ok, bad) == (1054, 0), f'scan: ok={ok} bad={bad}, expected 1054/0'
    payload, info = decode_entry(data, 0x9840)
    assert len(payload) == 2736, len(payload)
    offs = struct.unpack('<684I', payload)
    assert all(a < b for a, b in zip(offs, offs[1:])), 'ml_phrasenpointer offsets not monotonic'
    assert offs[-1] <= 0x12442 < 0x1244F, hex(offs[-1])
    recs, end = walk_header(data)
    assert len(recs) == 113 and end == recs[0]['off'] == 0x1020, (len(recs), hex(end))
    names = {n: (o, s) for n, o, s in read_directory(data)}
    assert names['Data\\ml_phrasenpointer.dat'] == (0x9840, 1680), 'header directory order'
    print('selfcheck ok: 1054/1054 entries decode to declared size; ml_phrasenpointer 684 monotonic offsets; '
          'header walk 113 records, ends at the first body 0x1020')
    return 0


def main(argv):
    if '--selfcheck' in argv:
        rest = [a for a in argv[1:] if a != '--selfcheck']
        return selfcheck(rest[0] if rest else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'extracted', 'Data', 'Main.cpr'))
    if len(argv) < 2:
        print(__doc__)
        return 2
    path = argv[1]
    data = open(path, 'rb').read()
    if '--offset' in argv:
        off = int(argv[argv.index('--offset') + 1], 0)
        payload, info = decode_entry(data, off)
        print(info)
        if '--out' in argv:
            open(argv[argv.index('--out') + 1], 'wb').write(payload)
        else:
            print(payload[:64].hex(' '))
        return 0
    if '--scan' in argv:
        outdir = argv[argv.index('--out-dir') + 1] if '--out-dir' in argv else None
        ok = bad = 0
        for off in find_entries(data):
            try:
                payload, info = decode_entry(data, off)
                good = len(payload) == info['A'] and info['bits_total'] - info['bits_used'] < 128
            except Exception as e:  # noqa: BLE001 - report and continue
                print(f'FAIL off={off:#x}: {e}')
                good = False
            if good:
                ok += 1
            else:
                bad += 1
            if outdir and good:
                os.makedirs(outdir, exist_ok=True)
                open(os.path.join(outdir, f'entry_{off:08x}.bin'), 'wb').write(payload)
        print(f'LZ entries decoded ok={ok} bad={bad}')
        return 0
    print('nothing to do: give --offset or --scan')
    return 2


if __name__ == '__main__':
    sys.exit(main(sys.argv))
