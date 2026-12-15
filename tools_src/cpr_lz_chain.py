# P2.2g: multi-block LZ entries in Main.cpr (the 74,831-byte ml_phrasen text at 0x1020).
#
# An entry is a chain of LZ blocks. Block k starts at `start`:
#   u32 A   total unpacked length in block 0; not checked in later blocks (not 0 there)
#   u32 B   block chunk length
#   u32 S   unpacked bytes of this block (0x1A00 for all full blocks, last block smaller)
#   u32 F   flags, must be 1 (LZ)
#   u32 W   LZ class widths (see cpr_lz_decode.py)
#   bits    LZ stream = data[start+20 : start+4+B]
# Next block starts at start + 4 + B. Verified by decoding: every block decodes to exactly
# its S bytes and the text is readable. Stream decoding is cpr_lz_decode.decode_lz.
#
# Usage (run with -I; game media stays out of git):
#   python3 -I tools_src/cpr_lz_chain.py <Main.cpr> --start 0x1020 [--out FILE]
#   python3 -I tools_src/cpr_lz_chain.py --selfcheck [Main.cpr]
import os, struct, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cpr_lz_decode import decode_lz  # noqa: E402

FULL = 0x1A00
TOTAL = 0x1244F
MAGIC = b'ASCARON_ARCHIVE V0.9'


def decode_chain(data, start):
    """Decode a chain of LZ blocks. Returns (bytes, blocks) where blocks is a list of dicts."""
    out = bytearray()
    blocks = []
    total_expected = struct.unpack_from('<I', data, start)[0]
    pos = start
    while True:
        A, B, S, F, W = struct.unpack_from('<IIIII', data, pos)
        if F != 1:
            raise ValueError(f'block at {pos:#x}: flag {F:#x} is not LZ')
        nxt = pos + 4 + B
        o, used, nbits = decode_lz(data[pos + 20: nxt], S, W)
        if len(o) != S:
            raise ValueError(f'block at {pos:#x}: decoded {len(o)} != {S}')
        blocks.append({'off': pos, 'B': B, 'S': S, 'W': W, 'used': used, 'nbits': nbits})
        out += o
        if S < FULL:
            break
        pos = nxt
    if len(out) != total_expected:
        raise ValueError(f'decoded {len(out)} bytes, header says {total_expected}')
    return bytes(out), blocks


def selfcheck(path):
    with open(path, 'rb') as f:
        data = f.read()
    assert data[:len(MAGIC)] == MAGIC, 'bad magic'
    text, blocks = decode_chain(data, 0x1020)
    assert blocks[0]['off'] == 0x1020 and len(blocks) == 12, f'blocks: {len(blocks)} != 12'
    assert all(b['S'] == FULL for b in blocks[:-1]), 'full blocks must be 0x1A00'
    assert blocks[-1]['S'] == 0x64F, f"last block {blocks[-1]['S']:#x} != 0x64F"
    assert sum(b['S'] for b in blocks) == TOTAL == len(text), 'size sum mismatch'
    assert all(0 <= b['nbits'] - b['used'] < 64 for b in blocks), 'stream not consumed to end'
    # text check: printable ASCII, whitespace, or latin-1 letters (German text)
    ok = sum(1 for c in text if c in (9, 10, 13) or 32 <= c < 127 or c >= 0xC0)
    assert ok / len(text) > 0.97, f'not text-like: {ok / len(text):.3f}'
    print(f'selfcheck ok: blocks={len(blocks)} total={len(text)} (0x{len(text):X}) '
          f'text-like={ok / len(text):.3f} last_block_S=0x{blocks[-1]["S"]:X} '
          f'max_unused_bits={max(b["nbits"] - b["used"] for b in blocks)}')


def main(argv):
    if argv and argv[0] == '--selfcheck':
        selfcheck(argv[1] if len(argv) > 1 else 'extracted/Data/Main.cpr')
        return 0
    path = argv[0]
    start = int(argv[argv.index('--start') + 1], 0)
    with open(path, 'rb') as f:
        data = f.read()
    text, blocks = decode_chain(data, start)
    print(f'blocks={len(blocks)} bytes={len(text)}')
    if '--out' in argv:
        with open(argv[argv.index('--out') + 1], 'wb') as f:
            f.write(text)
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
