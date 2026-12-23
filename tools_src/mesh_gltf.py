# P8.2a: convert the record-format .6do/.7do mesh bodies (P2.4m) to glTF 2.0, one .gltf + .bin per model.
#
# Input: the Main.cpr extraction from tools_src/cpr_extract.py (default extracted_out/cpr/Main).
# Per model (layout from tools_src/mesh_body_layout.py, notes/P2.4m-mesh-body-layout.md):
#   POSITION  <- record id 2 (float32 x3, copied byte for byte)
#   NORMAL    <- record id 4 (float32 x3, copied byte for byte)
#   TEXCOORD_0<- record id 3 (float32 x2) when present
#   indices   <- record id 6 (byte corners) split by the id 7 runs (material, count); one glTF
#                primitive per material value, uint32 indices. The material is kept in
#                primitive.extras.material; the id 8 table it indexes is not decoded.
# Axes and units are the game's stored values (not verified against the renderer).
# Chunk-format payloads (tags 0x80000002/3, P2.4n) are not converted; they are listed in index.json.
#
# Output (gitignored, default extracted_out/models/):
#   <model>.gltf, <model>.bin for each record-format model, and index.json with counts per model.
#
# Usage (run with -I):
#   python3 -I tools_src/mesh_gltf.py [cpr_out_dir] [--out DIR]
#   python3 -I tools_src/mesh_gltf.py --selfcheck [cpr_out_dir]   (writes to a temp dir, asserts counts)
import array
import json
import os
import re
import struct
import sys
import tempfile
import importlib.util

HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_IN = 'extracted_out/cpr/Main'
DEFAULT_OUT = 'extracted_out/models'


def _load(name):
    spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, name + '.py'))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


oml = _load('object_mesh_list')
mbl = _load('mesh_body_layout')


def _u32_bytes(values):
    a = array.array('I', values)
    if sys.byteorder != 'little':
        a.byteswap()
    return a.tobytes()


def _safe_stem(name, used):
    stem = re.sub(r'[^A-Za-z0-9_.-]+', '_', name.replace('\\', '/').replace('/', '__'))
    stem = stem.rsplit('.', 1)[0] if '.' in stem else stem
    cand, k = stem, 2
    while cand in used:
        cand = '%s_%d' % (stem, k)
        k += 1
    used.add(cand)
    return cand


def convert_one(d, name, stem):
    """Return (gltf_dict, bin_bytes, info) for one record-format payload; raise ValueError otherwise."""
    kind, _ = oml.classify(d)
    if kind != 'record':
        raise ValueError('not a record-format payload: %s' % name)
    by = mbl.decode_body(d)
    if 2 not in by or 4 not in by or 6 not in by or 7 not in by:
        raise ValueError('missing record ids in %s' % name)
    off2, s2 = by[2]
    off4, s4 = by[4]
    off6, s6 = by[6]
    off7, s7 = by[7]
    n = s2 // 12
    if s4 != 12 * n:
        raise ValueError('normal count mismatch in %s' % name)
    pos_bytes = d[off2:off2 + s2]
    nrm_bytes = d[off4:off4 + s4]
    uv_bytes = None
    if 3 in by:
        off3, s3 = by[3]
        if s3 != 8 * n:
            raise ValueError('uv count mismatch in %s' % name)
        uv_bytes = d[off3:off3 + s3]

    # glTF position bounds (required on POSITION)
    vals = struct.unpack('<%df' % (3 * n), pos_bytes)
    mins = [min(vals[i::3]) for i in range(3)] if n else [0.0, 0.0, 0.0]
    maxs = [max(vals[i::3]) for i in range(3)] if n else [0.0, 0.0, 0.0]

    # runs -> index lists per material
    corners = d[off6:off6 + s6]
    runs = [(d[off7 + i], d[off7 + i + 1]) for i in range(0, s7 - 1, 2)]
    tri_total = sum(c for _, c in runs)
    if s6 != 3 * tri_total:
        raise ValueError('corner count mismatch in %s' % name)
    per_mat = {}
    pos = 0
    for mat, cnt in runs:
        seg = corners[pos:pos + 3 * cnt]
        pos += 3 * cnt
        per_mat.setdefault(mat, []).extend(seg)
    if corners and max(corners) >= n:
        raise ValueError('index out of range in %s' % name)

    # binary blob: positions, normals, uvs, then one index block per material
    blob = bytearray()
    views, accessors = [], []

    def add_view(data, target=None):
        while len(blob) % 4:
            blob.append(0)
        off = len(blob)
        blob.extend(data)
        v = {'buffer': 0, 'byteOffset': off, 'byteLength': len(data)}
        if target is not None:
            v['target'] = target
        views.append(v)
        return len(views) - 1

    def add_acc(view, count, ctype, atype, extra=None):
        a = {'bufferView': view, 'componentType': ctype, 'count': count, 'type': atype}
        if extra:
            a.update(extra)
        accessors.append(a)
        return len(accessors) - 1

    v_pos = add_view(pos_bytes, 34962)
    a_pos = add_acc(v_pos, n, 5126, 'VEC3', {'min': mins, 'max': maxs})
    v_nrm = add_view(nrm_bytes, 34962)
    a_nrm = add_acc(v_nrm, n, 5126, 'VEC3')
    attrs = {'POSITION': a_pos, 'NORMAL': a_nrm}
    if uv_bytes is not None:
        v_uv = add_view(uv_bytes, 34962)
        attrs['TEXCOORD_0'] = add_acc(v_uv, n, 5126, 'VEC2')

    prims = []
    total_idx = 0
    for mat in sorted(per_mat):
        seg = per_mat[mat]
        if not seg:
            continue
        idx = list(seg)
        v_idx = add_view(_u32_bytes(idx), 34963)
        a_idx = add_acc(v_idx, len(idx), 5125, 'SCALAR')
        prims.append({'attributes': dict(attrs), 'indices': a_idx, 'mode': 4,
                      'extras': {'material': mat}})
        total_idx += len(idx)

    gltf = {
        'asset': {'version': '2.0', 'generator': 'ballerburg-port tools_src/mesh_gltf.py'},
        'scene': 0,
        'scenes': [{'nodes': [0]}],
        'nodes': [{'mesh': 0, 'name': name}],
        'meshes': [{'name': name, 'primitives': prims}],
        'accessors': accessors,
        'bufferViews': views,
        'buffers': [{'uri': stem + '.bin', 'byteLength': len(blob)}],
        'extras': {'source': name, 'record_ids': sorted(by.keys()),
                   'axes': 'game coordinates as stored (unverified)'},
    }
    info = {'name': name, 'file': stem + '.gltf', 'vertices': n, 'triangles': tri_total,
            'runs': len(runs), 'materials': sorted(per_mat), 'uv': uv_bytes is not None,
            'primitives': len(prims)}
    return gltf, bytes(blob), info


def convert_all(in_dir, out_dir):
    items = oml.load(in_dir)
    os.makedirs(out_dir, exist_ok=True)
    used = set()
    models, skipped = [], []
    for ext, name, d in items:
        kind, _ = oml.classify(d)
        if kind != 'record':
            skipped.append({'name': name, 'kind': kind})
            continue
        stem = _safe_stem(name, used)
        gltf, blob, info = convert_one(d, name, stem)
        with open(os.path.join(out_dir, stem + '.bin'), 'wb') as f:
            f.write(blob)
        with open(os.path.join(out_dir, stem + '.gltf'), 'w', encoding='utf-8') as f:
            json.dump(gltf, f, indent=1)
        models.append(info)
    summary = {
        'format': 'glTF 2.0 (.gltf + .bin per model; float32 attributes, uint32 indices)',
        'models': models,
        'skipped': skipped,
        'totals': {'models': len(models), 'vertices': sum(m['vertices'] for m in models),
                   'triangles': sum(m['triangles'] for m in models),
                   'skipped': len(skipped)},
    }
    with open(os.path.join(out_dir, 'index.json'), 'w', encoding='utf-8') as f:
        json.dump(summary, f, indent=1)
    return summary


def _read_gltf_check(out_dir, info):
    with open(os.path.join(out_dir, info['file']), encoding='utf-8') as f:
        g = json.load(f)
    with open(os.path.join(out_dir, info['file'][:-5] + '.bin'), 'rb') as f:
        blob = f.read()
    assert g['buffers'][0]['byteLength'] == len(blob), info['name']
    mesh = g['meshes'][0]
    acc = g['accessors']
    p = mesh['primitives'][0] if mesh['primitives'] else None
    if info['vertices'] and p is not None:
        assert acc[p['attributes']['POSITION']]['count'] == info['vertices'], info['name']
        assert acc[p['attributes']['NORMAL']]['count'] == info['vertices'], info['name']
    tri = 0
    for prim in mesh['primitives']:
        a = acc[prim['indices']]
        tri += a['count'] // 3
        v = g['bufferViews'][a['bufferView']]
        raw = blob[v['byteOffset']:v['byteOffset'] + v['byteLength']]
        idx = struct.unpack('<%dI' % a['count'], raw)
        assert max(idx) < info['vertices'], info['name']
    assert tri == info['triangles'], (info['name'], tri, info['triangles'])
    return info['vertices'], tri


def selfcheck(in_dir):
    items = oml.load(in_dir)
    kinds = {}
    for _, _, d in items:
        k, _ = oml.classify(d)
        kinds[k] = kinds.get(k, 0) + 1
    tmp = tempfile.mkdtemp(prefix='mesh_gltf_')
    s = convert_all(in_dir, tmp)
    t = s['totals']
    print(json.dumps({'totals': t, 'payload_kinds': kinds}, indent=1))
    assert t['models'] == 476, t['models']                  # record-format payloads (P2.4m)
    assert kinds.get('record', 0) == 476
    # two payloads (Objects\Buildings\erfinder_z2.7DO, Objects\Wolken\wolkenlayer01_03.6do) fail both
    # walks of P2.4i; they are reported as skipped, not converted (see notes/P8.2a-mesh-gltf.md)
    assert kinds.get('other', 0) == 2, kinds
    assert t['skipped'] == kinds.get('chunk', 0) + kinds.get('other', 0), (t['skipped'], kinds)
    assert t['vertices'] == 63882 and t['triangles'] == 43945, (t['vertices'], t['triangles'])
    v_sum = t_sum = 0
    for info in s['models']:
        v, tr = _read_gltf_check(tmp, info)
        v_sum += v
        t_sum += tr
    assert v_sum == 63882 and t_sum == 43945
    print('selfcheck ok (output in temp dir %s, %d models, %d chunk-format skipped)'
          % (tmp, t['models'], t['skipped']))


def main(argv):
    if '--selfcheck' in argv:
        rest = [a for a in argv if a != '--selfcheck']
        return selfcheck(rest[0] if rest else DEFAULT_IN) or 0
    out_dir = DEFAULT_OUT
    args = list(argv)
    if '--out' in args:
        i = args.index('--out')
        out_dir = args[i + 1]
        del args[i:i + 2]
    in_dir = args[0] if args else DEFAULT_IN
    s = convert_all(in_dir, out_dir)
    print(json.dumps(s['totals'], indent=1))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]) or 0)
