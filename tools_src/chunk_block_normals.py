# P2.4s: the 0x80000003 block of the .6do payloads in Main.cpr is a per-vertex normal stream, not an index list.
#
# Static facts (d3d_Dll.dll, objdump, notes/P2.4s-normals-and-dispatch.md):
#   - FUN_05031e76 and the 'x' record path (0x50339d0 dispatch, 0x506d08c..0x506d0a0) read the 0x80000002 block
#     with the same SoA 4-vertex layout as tools_src/chunk_block_positions.py.
#   - The 0x80000003 cursor (obj+0x134, saved to 0x506d4dc) is passed in ebx to FUN_05031520 (0x506d090 slot),
#     an SSE loop with the same 48-byte group step, which multiplies by the 3x3 part of the object matrix
#     (obj+0x80..0xa8) and does NOT add the translation column. That is the transform used for normals.
# Check here: decode the block in the same SoA layout and test that the vectors have unit length.
#
# The tool embeds no game bytes. Output stays local.
#
# Usage (run with -I):
#   python3 -I tools_src/chunk_block_normals.py [cpr_out_dir]          manifest of the 0x80000003 blocks
#   python3 -I tools_src/chunk_block_normals.py --selfcheck [cpr_out_dir]   (default extracted_out/cpr/Main)
import importlib.util
import json
import math
import os
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_OUT = 'extracted_out/cpr/Main'
TAG_POS = 0x80000002
TAG_NRM = 0x80000003
GROUP_BYTES = 48
UNIT_TOL = 0.01


def _load(name):
    spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, name + '.py'))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


cbp = _load('chunk_block_positions')
cbs = cbp.cbs


def decode_soa(buf):
    """Same SoA 4-vertex group layout as the position blocks (x at +0, y at +0x10, z at +0x20 per group)."""
    return cbp.decode_block(buf)


def manifest(out):
    files = sorted(os.path.join(out, 'entries', f) for f in os.listdir(os.path.join(out, 'entries'))
                   if f.endswith('.6do.bin'))
    rec = {'files': len(files), 'pos_blocks': 0, 'nrm_blocks': 0, 'nrm_vertices': 0, 'nrm_pos_match': 0,
           'unit_ok': 0, 'nrm_files': [], 'unit_frac_min': 1.0}
    for f in files:
        d = open(f, 'rb').read()
        try:
            b = cbs.blocks(d)
        except Exception:
            continue
        if TAG_POS in b:
            rec['pos_blocks'] += 1
        if TAG_NRM not in b or not b[TAG_NRM]:
            continue
        buf = b[TAG_NRM]
        pos = b.get(TAG_POS, b'')
        rec['nrm_blocks'] += 1
        rec['nrm_pos_match'] += int(len(buf) == len(pos))
        verts = decode_soa(buf)
        ok = sum(1 for x, y, z in verts if abs(math.sqrt(x * x + y * y + z * z) - 1.0) < UNIT_TOL)
        rec['nrm_vertices'] += len(verts)
        rec['unit_ok'] += ok
        frac = ok / len(verts)
        rec['unit_frac_min'] = min(rec['unit_frac_min'], frac)
        rec['nrm_files'].append([os.path.basename(f), len(verts), round(frac, 3)])
    rec['unit_frac'] = round(rec['unit_ok'] / rec['nrm_vertices'], 3) if rec['nrm_vertices'] else 0.0
    rec['unit_frac_min'] = round(rec['unit_frac_min'], 3)
    return rec


def selfcheck(out):
    rec = manifest(out)
    print(json.dumps({k: v for k, v in rec.items() if k != 'nrm_files'}, sort_keys=True))
    for row in rec['nrm_files']:
        print('  %-28s vertices %5d unit fraction %.3f' % (row[0], row[1], row[2]))
    # Numbers from the local Main.cpr (P2.4s, verified by this run): 129 blocks carry 0x80000002, 7 carry 0x80000003.
    assert rec['pos_blocks'] == 129, rec
    assert rec['nrm_blocks'] == 7, rec
    assert rec['nrm_pos_match'] == 7, rec                  # every normal block has the same length as its position block
    assert rec['nrm_vertices'] == 256 + 256 + 256 + 52 + 1024 * 3, rec['nrm_vertices']
    assert rec['unit_frac'] >= 0.9, rec                    # unit length for >= 90% of the vectors, all blocks
    # Layout self-test: the same SoA order as the positions (x lanes 0..3, y at +16 bytes, z at +32 bytes).
    syn = struct.pack('<12f', *[float(i) for i in range(12)])
    assert decode_soa(syn) == [(0.0, 4.0, 8.0), (1.0, 5.0, 9.0), (2.0, 6.0, 10.0), (3.0, 7.0, 11.0)]
    print('selfcheck ok')


def main(argv):
    if argv and argv[0] == '--selfcheck':
        selfcheck(argv[1] if len(argv) > 1 else DEFAULT_OUT)
    else:
        out = argv[0] if argv else DEFAULT_OUT
        rec = manifest(out)
        print(json.dumps({k: v for k, v in rec.items() if k != 'nrm_files'}, sort_keys=True))


if __name__ == '__main__':
    main(sys.argv[1:])
