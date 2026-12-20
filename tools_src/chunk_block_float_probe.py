# P2.4p: layout probe of the raw 0x80000002 blocks (stored at object+0x12c) of the .6do payloads in Main.cpr.
#
# Question: are the 0x80000002 bytes a list of 12-byte float positions (3 x float32)?
# Method: for every .6do payload that has a 0x80000002 chunk, check that the block length is a multiple of 12
# and that every float32 in it is finite and of sane magnitude. This does not prove the reader; it fixes the
# element size that a reader must use (see notes/P2.4p-float-reader.md).
# It embeds no game bytes: it prints only counts and the largest magnitude.
#
# Usage (run with -I):
#   python3 -I tools_src/chunk_block_float_probe.py [cpr_out_dir]
#   python3 -I tools_src/chunk_block_float_probe.py --selfcheck [cpr_out_dir]   (default extracted_out/cpr/Main)
import glob
import importlib.util
import math
import os
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_OUT = 'extracted_out/cpr/Main'
TAG_POS = 0x80000002
MAX_ABS = 1e5          # sanity bound for world coordinates in the game's units


def _load(name):
    spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, name + '.py'))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


cbs = _load('chunk_block_survey')


def probe(out):
    files = sorted(glob.glob(os.path.join(out, 'entries', '*.6do.bin')))
    assert len(files) == 132, 'expected 132 .6do payloads, got %d' % len(files)
    with_block = 0
    walk_fail = 0
    len_mod12_ok = 0
    finite_ok = 0
    max_abs = 0.0
    for f in files:
        data = open(f, 'rb').read()
        try:
            blk = cbs.blocks(data)
        except Exception:
            walk_fail += 1
            continue
        if TAG_POS not in blk:
            continue
        with_block += 1
        buf = blk[TAG_POS]
        if len(buf) and len(buf) % 12 == 0:
            len_mod12_ok += 1
            vals = struct.unpack_from('<%df' % (len(buf) // 4), buf, 0)
            if all(math.isfinite(v) and abs(v) < MAX_ABS for v in vals):
                finite_ok += 1
            max_abs = max(max_abs, max(abs(v) for v in vals))
    return {'files': len(files), 'walk_fail': walk_fail, 'with_block': with_block,
            'len_mod12_ok': len_mod12_ok, 'finite_ok': finite_ok, 'max_abs': round(max_abs, 3)}


def selfcheck(out):
    r = probe(out)
    print(r)
    # Counts from the local Main.cpr extraction: 132 .6do payloads, 3 fail the chunk walk in
    # object_mesh_list (3 payloads, see P2.4o), 129 carry a 0x80000002 block.
    assert r['files'] == 132
    assert r['walk_fail'] == 3, r
    assert r['with_block'] == 129, r
    assert r['len_mod12_ok'] == 129, r
    assert r['finite_ok'] == 129, r
    print('selfcheck ok')


def main(argv):
    if argv and argv[0] == '--selfcheck':
        selfcheck(argv[1] if len(argv) > 1 else DEFAULT_OUT)
    else:
        print(probe(argv[0] if argv else DEFAULT_OUT))


if __name__ == '__main__':
    main(sys.argv[1:])
