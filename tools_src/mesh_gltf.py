# P8.2a: convert the record-format .6do/.7do mesh bodies (P2.4m) to glTF 2.0, one .gltf + .bin per model.
#
# Input: the Main.cpr extraction from tools_src/cpr_extract.py (default extracted_out/cpr/Main).
# Per model (layout from tools_src/mesh_body_layout.py, notes/P2.4m-mesh-body-layout.md):
#   POSITION  <- record id 2 (float32 x3, copied byte for byte)
#   NORMAL    <- record id 4 (float32 x3, copied byte for byte)
#   TEXCOORD_0<- record id 3 (float32 x2) when present
#   indices   <- record id 6 (byte corners) split by the id 7 runs (material, count); one glTF
#                primitive per material value, uint32 indices, each triangle reversed (see below). The material is kept in
#                primitive.extras.material; the id 8 table it indexes is not decoded.
# Axes and units are the game's stored values (not verified against the renderer).
# Chunk-format payloads (tags 0x80000001..0x8000000a) are converted as triangles (P8.2h; faces: chunk_faces.py, P8.2d):
#   POSITION  <- tag 0x80000002, SoA 4-vertex groups (decode_block in tools_src/chunk_block_positions.py)
#   NORMAL    <- tag 0x80000003 when present (same SoA layout, same length as the positions; P2.4s)
#   TEXCOORD_0<- inline UV of the face corners. UVs belong to corners, so a vertex is written once per distinct
#                (stored vertex, UV) pair; stored vertices that no face uses are left out.
#   indices   <- tag 0x80000005 (list) or 0x80000006 (BSP tree), corners in strip order. The stored winding is
#                clockwise seen from the visible side; glTF wants counter-clockwise, so each triangle is reversed.
#   One primitive per (texture slot, lit flag); extras: texture_slot, texture_id (tag 0x80000009), lit. Flat faces
#   have texture_slot null and no TEXCOORD_0. The colour table (tag 0x8000000a) is all white (checked) and not written.
# A payload that fails both walks (object_mesh_list.classify) is listed under `skipped` with the byte offset where the
# record walk breaks; the current extraction has none.
#
# Output (gitignored, default extracted_out/models/):
#   <model>.gltf, <model>.bin for each converted model, and index.json with counts per model.
#
# Usage (run with -I):
#   python3 -I tools_src/mesh_gltf.py [cpr_out_dir] [--out DIR]
#   python3 -I tools_src/mesh_gltf.py --selfcheck [cpr_out_dir]   (writes to a temp dir, asserts counts)
import array
import json
import math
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
cbp = _load('chunk_block_positions')
cbn = _load('chunk_block_normals')
cbs = _load('chunk_block_survey')
cfa = _load('chunk_faces')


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
        idx = [c for i in range(0, len(seg), 3) for c in (seg[i], seg[i + 2], seg[i + 1])]    # to counter-clockwise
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

def failing_record_offset(d):
    """Byte offset of the record header where oml.walk_records breaks (None if it walks)."""
    p = 4
    while True:
        if p + 8 > len(d):
            return p
        rid, size = struct.unpack_from('<II', d, p)
        if rid == oml.REC_END_ID:
            return None if (size == 0 and p + 8 == len(d)) else p
        padded = (size + 3) & ~3
        if p + 8 + padded > len(d):
            return p
        p += 8 + padded


def chunk_mesh(tags, name):
    """Return (corner vertices [(stored vertex, uv or None)], {(texture slot or None, lit): [index]}, source counts)."""
    pos_n = len(tags[0x80000002]) // 12
    if set(tags[0x8000000a]) != {0xff}:
        raise ValueError('colour table is not all white in %s' % name)
    _, faces, _ = cfa.model_faces(tags)
    verts, index_of, groups = [], {}, {}
    for f in faces:
        if max(f.corners) >= pos_n:
            raise ValueError('index out of range in %s' % name)
        new = {}
        for i, key in enumerate(zip(f.corners, f.uv or (None,) * len(f.corners))):
            if key not in index_of:
                index_of[key] = len(verts)
                verts.append(key)
            new[i] = index_of[key]
        group = groups.setdefault((f.texture, f.lit), [])
        for a, b, c in cfa.triangles(f._replace(corners=range(len(f.corners)))):
            group += new[a], new[c], new[b]         # reversed: stored front faces are clockwise
    return verts, groups, {'source_vertices': pos_n, 'faces': len(faces)}


def convert_chunk(d, name, stem):
    """Return (gltf_dict, bin_bytes, info) for one chunk-format payload (tags 0x80000001..0x8000000a)."""
    tags = cbs.blocks(d)
    if 0x80000002 not in tags:
        raise ValueError('no position block 0x80000002 in %s' % name)
    pos_buf = tags[0x80000002]
    pts = cbp.decode_block(pos_buf)             # raises unless whole 4-vertex groups
    if not all(math.isfinite(c) for p in pts for c in p):
        raise ValueError('non-finite position in %s' % name)
    nrm_buf = tags.get(0x80000003, b'')
    if nrm_buf and len(nrm_buf) != len(pos_buf):
        raise ValueError('normal block length %d != position %d in %s' % (len(nrm_buf), len(pos_buf), name))
    nrm = cbn.decode_soa(nrm_buf) if nrm_buf else None
    verts, groups, counts = chunk_mesh(tags, name)
    n = len(verts)

    blob = bytearray()
    views, accessors = [], []

    def add(data, target, ctype, atype, count, extra=None):
        off = len(blob)                         # every block is a multiple of 4 bytes long
        blob.extend(data)
        views.append({'buffer': 0, 'byteOffset': off, 'byteLength': len(data), 'target': target})
        accessors.append({'bufferView': len(views) - 1, 'componentType': ctype, 'count': count, 'type': atype,
                          **(extra or {})})
        return len(accessors) - 1

    def add_floats(rows, atype, extra=None):
        flat = [c for row in rows for c in row]
        return add(struct.pack('<%df' % len(flat), *flat), 34962, 5126, atype, len(rows), extra)

    out_pos = [pts[i] for i, _ in verts]
    axes = list(zip(*out_pos))
    attrs = {'POSITION': add_floats(out_pos, 'VEC3', {'min': [min(a) for a in axes], 'max': [max(a) for a in axes]})}
    if nrm is not None:
        attrs['NORMAL'] = add_floats([nrm[i] for i, _ in verts], 'VEC3')
    has_uv = any(uv is not None for _, uv in verts)
    a_uv = add_floats([uv or (0.0, 0.0) for _, uv in verts], 'VEC2') if has_uv else None

    tex_ids = struct.unpack('<%dI' % (len(tags[0x80000009]) // 4), tags[0x80000009])
    prims = []
    for slot, lit in sorted(groups, key=lambda k: (k[0] is None, k[0] or 0, k[1])):
        idx = groups[slot, lit]
        prim_attrs = dict(attrs) if slot is None else dict(attrs, TEXCOORD_0=a_uv)
        prims.append({'attributes': prim_attrs, 'mode': 4,
                      'indices': add(_u32_bytes(idx), 34963, 5125, 'SCALAR', len(idx)),
                      'extras': {'texture_slot': slot, 'texture_id': None if slot is None else tex_ids[slot],
                                 'lit': lit}})

    gltf = {
        'asset': {'version': '2.0', 'generator': 'ballerburg-port tools_src/mesh_gltf.py'},
        'scene': 0,
        'scenes': [{'nodes': [0]}],
        'nodes': [{'mesh': 0, 'name': name}],
        'meshes': [{'name': name, 'primitives': prims}],
        'accessors': accessors,
        'bufferViews': views,
        'buffers': [{'uri': stem + '.bin', 'byteLength': len(blob)}],
        'extras': {'source': name, 'tags': sorted('0x%08x' % t for t in tags),
                   'axes': 'game coordinates as stored (unverified)'},
    }
    info = {'kind': 'chunk', 'name': name, 'file': stem + '.gltf', 'vertices': n, **counts,
            'triangles': sum(len(g) for g in groups.values()) // 3, 'runs': 0, 'materials': [],
            'textures': [t for t in tex_ids if t != 0xffffffff], 'uv': has_uv, 'normals': nrm is not None,
            'primitives': len(prims)}
    return gltf, bytes(blob), info


def convert_all(in_dir, out_dir):
    items = oml.load(in_dir)
    os.makedirs(out_dir, exist_ok=True)
    used = set()
    models, skipped = [], []
    for ext, name, d in items:
        kind, detail = oml.classify(d)
        if kind not in ('record', 'chunk'):
            off = failing_record_offset(d)
            skipped.append({'name': name, 'kind': kind, 'length': len(d), 'fail_offset': off,
                            'detail': str(detail)})
            continue
        stem = _safe_stem(name, used)
        if kind == 'record':
            gltf, blob, info = convert_one(d, name, stem)
            info['kind'] = 'record'
        else:
            gltf, blob, info = convert_chunk(d, name, stem)
        with open(os.path.join(out_dir, stem + '.bin'), 'wb') as f:
            f.write(blob)
        with open(os.path.join(out_dir, stem + '.gltf'), 'w', encoding='utf-8') as f:
            json.dump(gltf, f, indent=1)
        models.append(info)
    summary = {
        'format': 'glTF 2.0 (.gltf + .bin per model; float32 attributes, uint32 indices, triangles)',
        'models': models,
        'skipped': skipped,
        'totals': {'models': len(models),
                   'record_models': sum(1 for m in models if m['kind'] == 'record'),
                   'chunk_models': sum(1 for m in models if m['kind'] == 'chunk'),
                   'vertices': sum(m['vertices'] for m in models),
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
        if 'NORMAL' in p['attributes']:
            assert acc[p['attributes']['NORMAL']]['count'] == info['vertices'], info['name']
    tri = 0
    for prim in mesh['primitives']:
        assert prim['mode'] == 4, info['name']
        a = acc[prim['indices']]
        tri += a['count'] // 3
        v = g['bufferViews'][a['bufferView']]
        raw = blob[v['byteOffset']:v['byteOffset'] + v['byteLength']]
        idx = struct.unpack('<%dI' % a['count'], raw)
        assert max(idx) < info['vertices'], info['name']
        if 'TEXCOORD_0' in prim['attributes']:
            assert acc[prim['attributes']['TEXCOORD_0']]['count'] == info['vertices'], info['name']
    assert tri == info['triangles'], (info['name'], tri, info['triangles'])
    return info['vertices'], tri


def _winding(out_dir, info):
    """Compare triangle winding with the stored normals: (same side, opposite side, degenerate or perpendicular)."""
    with open(os.path.join(out_dir, info['file']), encoding='utf-8') as f:
        g = json.load(f)
    with open(os.path.join(out_dir, info['file'][:-5] + '.bin'), 'rb') as f:
        blob = f.read()

    def read(i, code, width):
        a = g['accessors'][i]
        off = g['bufferViews'][a['bufferView']]['byteOffset']
        count = a['count'] * (1 if a['type'] == 'SCALAR' else width)
        v = struct.unpack_from('<%d%s' % (count, code), blob, off)
        return list(zip(*[iter(v)] * width))

    res = [0, 0, 0]
    for p in g['meshes'][0]['primitives']:
        if 'NORMAL' not in p['attributes']:
            continue
        pos, nrm = read(p['attributes']['POSITION'], 'f', 3), read(p['attributes']['NORMAL'], 'f', 3)
        for tri in read(p['indices'], 'I', 3):
            total = [sum(nrm[i][k] for i in tri) for k in range(3)]
            side = cfa._dot(cfa._normal(pos, tri), total)
            res[0 if side > 0 else 1 if side < 0 else 2] += 1
    return res


# counts of the current cpr_extract.py output (P8.2h)
EXPECTED = {
    'record': {'models': 482, 'vertices': 64787, 'triangles': 44542, 'uv': 464, 'normals': 482,
               'winding': [44407, 44, 91]},
    'chunk': {'models': 133, 'vertices': 15164, 'triangles': 16917, 'faces': 12741, 'source_vertices': 23116,
              'uv': 40, 'normals': 7, 'winding': [4159, 6, 0]},
}


def _check_synthetic():
    """Two quads that share an edge, one textured and one flat: corner split, strip order and reversal."""
    def face(flags, corners, uv=()):
        return (bytes([4, flags, 0, len(corners)]) + bytes(4) + b''.join(bytes([c, 0]) for c in corners)
                + struct.pack('<%df' % len(uv), *uv))
    recs = [b'\x78\0\x05\0' + b'\1\0\0\0', face(2, (0, 1, 2, 3), (0, 0, 1, 0, 0, 1, 1, 1)), face(0, (2, 3, 4, 5))]
    recs[1] = recs[1][:4] + b'\1\0\0\0' + recs[1][8:]
    tags = {0x80000001: bytes(7) + b'e', 0x80000002: bytes(96), 0x8000000a: b'\xff' * 1024,
            0x80000005: b''.join(bytes([len(r)]) + r for r in recs)}
    verts, groups, _ = chunk_mesh(tags, 'synthetic')
    assert [v for v, _ in verts] == [0, 1, 2, 3, 2, 3, 4, 5], verts      # 2 and 3 split: with and without UV
    assert groups == {(0, False): [0, 2, 1, 1, 2, 3], (None, False): [4, 6, 5, 5, 6, 7]}, groups


def selfcheck(in_dir):
    _check_synthetic()
    with tempfile.TemporaryDirectory(prefix='mesh_gltf_') as tmp:
        s = convert_all(in_dir, tmp)
        got = {}
        for info in s['models']:
            g = got.setdefault(info['kind'], {'winding': [0, 0, 0]})
            verts, tris = _read_gltf_check(tmp, info)
            row = {'models': 1, 'vertices': verts, 'triangles': tris, 'uv': info['uv'],
                   'normals': info.get('normals', True)}
            row.update({k: info[k] for k in ('faces', 'source_vertices') if k in info})
            for k, v in row.items():
                g[k] = g.get(k, 0) + int(v)
            g['winding'] = [a + b for a, b in zip(g['winding'], _winding(tmp, info))]
    print(json.dumps(got, indent=1))
    for kind, want in EXPECTED.items():
        for k, v in want.items():
            assert got[kind][k] == v, (kind, k, got[kind][k], v)
    assert s['totals']['skipped'] == 0, s['skipped']
    assert s['totals']['models'] == 615 and s['totals']['triangles'] == 61459, s['totals']
    print('selfcheck ok (%d models)' % s['totals']['models'])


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
