# P2.4m: layout of the .7do mesh body (record format of P2.4i), checked on every payload.
#
# Record ids of a .7do payload (loader FUN_05006cf0 / FUN_05006d40, state block read by
# sgl_DrawOdinMesh and FUN_05007a30 in d3d_Dll.dll; see notes/P2.4m-mesh-body-layout.md):
#   id 2   positions, 12 bytes per vertex (3 float32). Count n = size / 12.
#   id 4   normals, 12 bytes per vertex (3 float32), same count n. Every entry is unit length.
#   id 3   texture coordinates, 8 bytes per vertex (2 float32), count n when present.
#   id 6   triangle corner list: one byte per corner, 3 bytes per triangle, byte indices < n.
#          The record size equals 3 * (sum of the id 7 triangle counts).
#   id 7   run list: byte pairs (material, triangle count). Runs cover id 6 in order.
#   id 15  one u32 (0xffffffff in every file).
#   id 8   u32 table, size / 4 entries, indexed by the run material (id 7 byte). Its values are not decoded.
#   id 9   six float32 bounds.
#   id 10  empty marker (size 0).
#   id 16, 22, 23 are not decoded here.
#
# Usage (run with -I; needs the Main.cpr extraction from tools_src/cpr_extract.py):
#   python3 -I tools_src/mesh_body_layout.py [cpr_out_dir] [--json out.json]
#   python3 -I tools_src/mesh_body_layout.py --selfcheck [cpr_out_dir]   (default extracted_out/cpr/Main)
# Covers the 476 record-format payloads (474 .7do, 2 .6do); chunk-format payloads are P2.4n.
import collections
import importlib.util
import json
import math
import os
import struct
import sys

DEFAULT_OUT = 'extracted_out/cpr/Main'
HERE = os.path.dirname(os.path.abspath(__file__))


def _load_list_layer():
    # reuse the P2.4i walker so the record stream is read exactly as there
    spec = importlib.util.spec_from_file_location('object_mesh_list', os.path.join(HERE, 'object_mesh_list.py'))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


oml = _load_list_layer()


def decode_body(d):
    """Return {id: (off, size)} for a record-format payload, plus the decoded per-file layout dict."""
    kind, det = oml.classify(d)
    if kind != 'record':
        raise ValueError('not a record-format payload')
    _, recs = det
    by = {}
    for rid, off, size in recs:
        by.setdefault(rid, (off, size))
    return by


def layout(d):
    by = decode_body(d)
    out = {'ok': True, 'errors': []}
    if 2 not in by:
        out['ok'] = False
        out['errors'].append('no positions (id 2)')
        return out
    off2, s2 = by[2]
    n = s2 // 12
    out['vertices'] = n
    out['pos_ok'] = s2 % 12 == 0 and n > 0
    if 4 in by:
        off4, s4 = by[4]
        vals = struct.unpack_from('<%df' % (s4 // 4), d, off4)
        lens = [math.sqrt(vals[i] ** 2 + vals[i + 1] ** 2 + vals[i + 2] ** 2) for i in range(0, len(vals), 3)]
        out['normals_ok'] = s4 == 12 * n and all(abs(x - 1.0) < 0.01 for x in lens)
    if 3 in by:
        out['uv_ok'] = by[3][1] == 8 * n
    if 6 in by or 7 in by:
        if not (6 in by and 7 in by):
            out['errors'].append('id 6 and id 7 must come together')
        else:
            off6, s6 = by[6]
            off7, s7 = by[7]
            pairs = [(d[off7 + i], d[off7 + i + 1]) for i in range(0, s7 - 1, 2)]
            tris = sum(c for _, c in pairs)
            out['runs'] = len(pairs)
            out['triangles'] = tris
            out['runs_ok'] = s7 % 2 == 0 and s6 == 3 * tris
            idx = d[off6:off6 + s6]
            out['index_ok'] = (not idx) or max(idx) < n
            out['materials'] = sorted(set(m for m, _ in pairs))
            if 8 in by:
                out['material_ok'] = max(out['materials'] or [0]) < by[8][1] // 4
    if 15 in by:
        out['id15_ok'] = by[15][1] == 4 and struct.unpack_from('<I', d, by[15][0])[0] == 0xffffffff
    if 9 in by:
        out['bounds_ok'] = by[9][1] == 24
    for k, v in list(out.items()):
        if k.endswith('_ok') and v is False:
            out['errors'].append(k)
    out['ok'] = not out['errors']
    return out


def survey(items):
    stats = collections.Counter()
    failures = []
    mats = collections.Counter()
    tri_total = 0
    vert_total = 0
    for ext, name, d in items:
        kind, _ = oml.classify(d)
        if kind != 'record':
            stats['not a record payload'] += 1
            continue
        L = layout(d)
        stats['files'] += 1
        for k in ('pos_ok', 'normals_ok', 'uv_ok', 'runs_ok', 'index_ok', 'material_ok', 'id15_ok', 'bounds_ok'):
            if k in L:
                stats[k + ' true' if L[k] else k + ' false'] += 1
        if L['ok']:
            stats['ok'] += 1
        else:
            failures.append((name, L['errors']))
        if 'materials' in L:
            mats.update(L['materials'])
        tri_total += L.get('triangles', 0)
        vert_total += L.get('vertices', 0)
    return {'stats': dict(stats), 'failures': failures, 'materials': sorted(mats.items()),
            'triangles': tri_total, 'vertices': vert_total}


def selfcheck(out_dir):
    items = oml.load(out_dir)
    s = survey(items)
    st = s['stats']
    n_files = st.get('files', 0)
    print(json.dumps({k: v for k, v in s.items() if k != 'failures'}, indent=1))
    print('failures:', s['failures'][:5], 'total', len(s['failures']))
    assert n_files == 476, n_files                       # record-format .6do and .7do payloads (474 + 2)
    assert st.get('pos_ok true') == n_files
    assert st.get('normals_ok true') == n_files
    assert st.get('runs_ok true') == n_files
    assert st.get('index_ok true') == n_files
    assert st.get('id15_ok true') == n_files
    assert st.get('material_ok true') == n_files                     # every run material is an index into the id 8 table
    assert st.get('bounds_ok true') == n_files, st.get('bounds_ok true')
    assert st.get('uv_ok true') == 458, st.get('uv_ok true')          # 458 payloads have an id 3 body of 8 bytes per vertex
    assert st.get('uv_ok false', 0) == 0
    assert s['vertices'] == 63882 and s['triangles'] == 43945, (s['vertices'], s['triangles'])
    print('selfcheck ok')


def main(argv):
    if '--selfcheck' in argv:
        rest = [a for a in argv if a != '--selfcheck']
        return selfcheck(rest[0] if rest else DEFAULT_OUT)
    out_dir = DEFAULT_OUT
    json_path = None
    args = list(argv)
    if '--json' in args:
        i = args.index('--json')
        json_path = args[i + 1]
        del args[i:i + 2]
    if args:
        out_dir = args[0]
    s = survey(oml.load(out_dir))
    text = json.dumps({k: v for k, v in s.items() if k != 'failures'}, indent=1)
    print(text)
    if json_path:
        with open(json_path, 'w') as f:
            f.write(text)
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]) or 0)
