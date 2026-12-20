# P2.4n: survey of the raw chunk blocks 0x80000002 / 0x80000003 of the .6do payloads in Main.cpr.
#
# Loader facts (d3d_Dll.dll, REA decompile of FUN_0501d510, notes/P2.4n-chunk-blocks.md):
#   0x80000002: FUN_050182d0(obj, len-4) copies the payload as one raw heap block and stores the
#               pointer at object+0x12c. Only for objects whose type char is 'e', 'f' or 'd'.
#   0x80000003: the same, stored at object+0x134. No element format is applied by the loader.
# So the element layout is only in the consumer of +0x12c / +0x134, which is not found yet.
#
# This tool checks the container facts and records the layout hypotheses that failed, so a later
# worker does not repeat them. It embeds no game bytes.
#
# Usage (run with -I):
#   python3 -I tools_src/chunk_block_survey.py [cpr_out_dir]
#   python3 -I tools_src/chunk_block_survey.py --selfcheck [cpr_out_dir]   (default extracted_out/cpr/Main)
import collections
import importlib.util
import math
import os
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_OUT = 'extracted_out/cpr/Main'
TAG_POS = 0x80000002
TAG_IDX = 0x80000003


def _load_list_layer():
    spec = importlib.util.spec_from_file_location('object_mesh_list', os.path.join(HERE, 'object_mesh_list.py'))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


oml = _load_list_layer()


def blocks(d):
    """Return {tag: bytes} for the chunk payloads of one .6do payload."""
    out = {}
    for tag, off, length in oml.walk_chunks(d):
        out.setdefault(tag, d[off:off + length])
    return out


def unit_stride_scan(buf):
    """Best fraction of 3-float groups with unit length, over stride 12..64 and offsets (no layout found = low)."""
    best = (0.0, None)
    for stride in range(12, 65, 4):
        cnt = len(buf) // stride
        if cnt < 8:
            continue
        for off in range(0, stride - 11, 4):
            ok = 0
            for i in range(cnt):
                v = struct.unpack_from('<3f', buf, i * stride + off)
                if abs(math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) - 1.0) < 0.01:
                    ok += 1
            frac = ok / cnt
            if frac > best[0]:
                best = (frac, (stride, off))
    return best


def survey(items):
    res = {'files': 0, 'pos_present': 0, 'pos_mult12': 0, 'idx_nonempty': 0,
           'pos_sizes': collections.Counter(), 'pos_vertices': 0, 'idx_bytes': 0,
           'unit_best': (0.0, None)}
    for ext, name, d in items:
        if oml.classify(d)[0] != 'chunk':
            continue
        res['files'] += 1
        b = blocks(d)
        if TAG_POS in b:
            p = b[TAG_POS]
            res['pos_present'] += 1
            res['pos_sizes'][len(p)] += 1
            if len(p) % 12 == 0:
                res['pos_mult12'] += 1
            res['pos_vertices'] += len(p) // 12
        if b.get(TAG_IDX):
            res['idx_nonempty'] += 1
            res['idx_bytes'] += len(b[TAG_IDX])
        if name.lower().endswith('blitz.6do') and TAG_POS in b:
            res['unit_best'] = unit_stride_scan(b[TAG_POS])
    res['pos_sizes'] = dict(res['pos_sizes'])
    return res


def selfcheck(out_dir):
    items = oml.load(out_dir)
    s = survey(items)
    print({k: v for k, v in s.items()})
    assert s['files'] == 131, s['files']
    assert s['pos_present'] == 131 and s['pos_mult12'] == 131          # every .6do has 0x80000002, sizes multiple of 12
    assert s['pos_vertices'] == sum(k // 12 * v for k, v in s['pos_sizes'].items())
    assert s['idx_nonempty'] == 7, s['idx_nonempty']                    # 0x80000003 is non-empty in 7 files only
    assert s['pos_sizes'].get(1536) == 102 and s['pos_sizes'].get(3072) == 19, s['pos_sizes']
    # Failed hypothesis (recorded): no 12-byte stride or nearby layout gives unit-length normals in blitz.6do.
    assert s['unit_best'][0] < 0.05, s['unit_best']
    print('selfcheck ok')


def main(argv):
    if '--selfcheck' in argv:
        rest = [a for a in argv if a != '--selfcheck']
        return selfcheck(rest[0] if rest else DEFAULT_OUT)
    out_dir = argv[0] if argv else DEFAULT_OUT
    s = survey(oml.load(out_dir))
    print(s)
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]) or 0)
