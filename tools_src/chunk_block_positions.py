# P2.4p / P2.4b: decoder for the raw 0x80000002 position blocks of the .6do payloads in Main.cpr.
#
# Layout (static, d3d_Dll.dll FUN_05031e76 branch 'f' at 0x503201b, decoded in notes/P2.4p-float-reader.md):
#   the consumer walks the block with an offset lane `eax`: 0x00, 0x04, 0x08, 0x0c, 0x30, 0x34, ... (after a
#   lane 0x0c it jumps to the next 0x30 group). Per vertex it loads x = [base+0], y = [base+0x10], z = [base+0x20].
#   So a group of 4 vertices is 48 bytes in structure-of-arrays order:
#       group g: x[0..3] at 48g+0, y[0..3] at 48g+16, z[0..3] at 48g+32
#   Vertex i = 4g + j has x = f[12g + j], y = f[12g + 4 + j], z = f[12g + 8 + j] (f = float32 array of the block).
#   Object-space positions; FUN_05031e76 transforms them with the object matrix (obj+0x80..0xb8) and divides
#   by a perspective factor. The vertex count is obj+0x128 (the loader does not compute it; the runtime dump does).
#
# The tool embeds no game bytes. Output (manifest, decoded vertices) goes to extracted_out/positions/, never to git.
#
# Usage (run with -I):
#   python3 -I tools_src/chunk_block_positions.py [cpr_out_dir]          decode all blocks, write manifest
#   python3 -I tools_src/chunk_block_positions.py --selfcheck [cpr_out_dir]   (default extracted_out/cpr/Main)
#   python3 -I tools_src/chunk_block_positions.py --match HEXFILE [cpr_out_dir]
#       HEXFILE holds the hex of a runtime dump (gdb_trace.py TRACE_BREAK=...@k:off:n:p, event "dump").
#       Prints which .6do block(s) contain those bytes, at which offset: the runtime check of the layout.
import glob
import importlib.util
import json
import math
import os
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_OUT = 'extracted_out/cpr/Main'
OUT_DIR = 'extracted_out/positions'
TAG_POS = 0x80000002
MAX_ABS = 1e5
GROUP_BYTES = 48          # 4 vertices x 3 components x 4 bytes
VERTEX_BYTES = 12


def _load(name):
    spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, name + '.py'))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


cbs = _load('chunk_block_survey')


def decode_block(buf):
    """SoA 4-vertex groups -> list of (x, y, z). Raises if the block is not whole groups."""
    if len(buf) % GROUP_BYTES:
        raise ValueError('block length %d is not a multiple of %d' % (len(buf), GROUP_BYTES))
    f = struct.unpack('<%df' % (len(buf) // 4), buf)
    out = []
    for g in range(len(buf) // GROUP_BYTES):
        for j in range(4):
            b = 12 * g + j
            out.append((f[b], f[b + 4], f[b + 8]))
    return out


def load_blocks(out):
    """[(name, block bytes)] for every .6do payload that carries a 0x80000002 chunk, plus the walk-failure count."""
    files = sorted(glob.glob(os.path.join(out, 'entries', '*.6do.bin')))
    assert len(files) == 132, 'expected 132 .6do payloads, got %d' % len(files)
    blocks, walk_fail = [], 0
    for f in files:
        d = open(f, 'rb').read()
        try:
            b = cbs.blocks(d)
        except Exception:
            walk_fail += 1
            continue
        if TAG_POS in b:
            blocks.append((os.path.basename(f), b[TAG_POS]))
    return blocks, walk_fail, len(files)


def manifest(out):
    blocks, walk_fail, nfiles = load_blocks(out)
    rec = {'files': nfiles, 'walk_fail': walk_fail, 'blocks_found': len(blocks), 'blocks_decoded': 0,
           'vertices': 0, 'bytes': 0, 'max_abs': 0.0, 'nonfinite_or_big': 0, 'partial_group': 0}
    decoded = {}
    for name, buf in blocks:
        rec['bytes'] += len(buf)
        try:
            verts = decode_block(buf)
        except ValueError:
            continue
        rec['blocks_decoded'] += 1
        rec['vertices'] += len(verts)
        if (len(buf) // VERTEX_BYTES) % 4:
            rec['partial_group'] += 1
        for v in verts:
            for c in v:
                if not math.isfinite(c) or abs(c) >= MAX_ABS:
                    rec['nonfinite_or_big'] += 1
                else:
                    rec['max_abs'] = max(rec['max_abs'], abs(c))
        decoded[name] = verts
    rec['max_abs'] = round(rec['max_abs'], 3)
    return rec, decoded


def write_out(out, decoded):
    os.makedirs(OUT_DIR, exist_ok=True)
    with open(os.path.join(OUT_DIR, 'vertices.json'), 'w') as fh:
        json.dump({k: [list(v) for v in vs] for k, vs in decoded.items()}, fh)


def match(hexstr, out):
    """Find the bytes of a runtime dump in the .6do blocks: (name, block length, byte offset)."""
    want = bytes.fromhex(hexstr.strip())
    hits = []
    blocks, _, _ = load_blocks(out)
    for name, buf in blocks:
        i = buf.find(want)
        if i >= 0:
            hits.append((name, len(buf), i))
    return hits


def selfcheck(out):
    rec, decoded = manifest(out)
    print(json.dumps(rec, sort_keys=True))
    # Numbers from the local Main.cpr (P2.4o, P2.4p): 132 payloads, 3 fail the chunk walk, 129 carry the block.
    assert rec['files'] == 132, rec
    assert rec['walk_fail'] == 3, rec
    assert rec['blocks_found'] == 129, rec
    assert rec['blocks_decoded'] == rec['blocks_found'], 'manifest: found %d, decoded %d' % (rec['blocks_found'], rec['blocks_decoded'])
    assert rec["bytes"] == 271248, rec          # total block bytes, 22604 vertices (P2.4o quoted 274,320; re-measured here)
    assert rec['vertices'] * VERTEX_BYTES == rec['bytes'], rec
    assert rec['partial_group'] == 0, rec       # every block is whole 4-vertex groups
    assert rec['nonfinite_or_big'] == 0, rec
    # Layout self-test on a synthetic block: lanes must come back in order.
    syn = struct.pack('<12f', *[float(i) for i in range(12)])
    assert decode_block(syn) == [(0.0, 4.0, 8.0), (1.0, 5.0, 9.0), (2.0, 6.0, 10.0), (3.0, 7.0, 11.0)]
    try:
        decode_block(b'\0' * 36)
    except ValueError:
        pass
    else:
        raise AssertionError('partial group accepted')
    print('selfcheck ok')


def main(argv):
    if argv and argv[0] == '--selfcheck':
        selfcheck(argv[1] if len(argv) > 1 else DEFAULT_OUT)
    elif argv and argv[0] == '--match':
        hexstr = open(argv[1]).read()
        out = argv[2] if len(argv) > 2 else DEFAULT_OUT
        hits = match(hexstr, out)
        for name, length, off in hits:
            print('match: %s block_len=%d offset=%d (vertices %d)' % (name, length, off, length // 12))
        print('matches: %d' % len(hits))
    else:
        out = argv[0] if argv else DEFAULT_OUT
        rec, decoded = manifest(out)
        write_out(out, decoded)
        print(json.dumps(rec, sort_keys=True))


if __name__ == '__main__':
    main(sys.argv[1:])
