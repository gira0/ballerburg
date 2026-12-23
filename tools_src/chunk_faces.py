"""P8.2d. Decodes the face lists in chunk tags 0x80000005 and 0x80000006 of the .6do/.7do models in Main.cpr.

Tag 0x80000005 (object type 'd'/'e'): records until the next pointer (+4) is 0, each stored as `u8 size, record`.
  'x' record (8 bytes):  +0 0x78, +2 index of the last vertex of the batch, +3 bit 0 = batch has normals, +4 next
                         Each 'x' record selects the next 128 vertices (0x600 bytes) of tag 0x80000002.
  face record (type 4):  +0 0x04, +1 flags (1 lit, 2 inline UV), +2 texture slot (tag 0x80000009), +3 bits 0..2 corner
                         count n, +4 next, +8 n * (u8 vertex in batch, u8 colour), pad to 4, then n * (f32 u, f32 v)
Tag 0x80000006 (object type 'f'): BSP tree in pre-order. Node = 0x2c bytes: +0 child on the negative side, +4 child on
  the positive side, +8 plane (a, b, c, d), +0x18 sphere centre, +0x24 radius, +0x28 face list; then the face list, the
  first child and the second child. Faces as above, but with n * u32 absolute vertex, n * u8 colour (pad to 4), then UV;
  bit 3 of +3 marks a face that looks to the other side of the plane.
Corners are in strip order: triangles (0,1,2), (1,3,2), (2,3,4), ... Evidence: notes/P8.2d-chunk-faces.md.

    python3 -I tools_src/chunk_faces.py [cpr_out_dir]               # manifest, one line per model
    python3 -I tools_src/chunk_faces.py --selfcheck [cpr_out_dir]   # assert the numbers in the note, and the DLL sites
"""
import importlib.util
import math
import struct
import sys
from collections import Counter, namedtuple
from pathlib import Path

HERE = Path(__file__).resolve().parent
DEFAULT_OUT = 'extracted_out/cpr/Main'
DLL = HERE.parent / 'extracted/installer/app/d3d_Dll.dll'
BASE = 0x5000000            # raw offset == RVA in this DLL
TAG_HEAD, TAG_POS, TAG_LIST, TAG_BSP, TAG_TEX = 0x80000001, 0x80000002, 0x80000005, 0x80000006, 0x80000009
BATCH = 128
NODE = 0x2c

Face = namedtuple('Face', 'corners colours uv texture lit back')     # texture is None for flat coloured faces
Node = namedtuple('Node', 'plane centre radius faces children')      # children = (negative side, positive side)


def _load(name):
    spec = importlib.util.spec_from_file_location(name, HERE / (name + '.py'))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def _face(rec, indexed32, base):
    """Decode one type-4 record; `base` is added to the 7-bit indices of the batch layout."""
    flags, slot, n = rec[1], rec[2], rec[3] & 7
    if indexed32:
        corners = struct.unpack_from('<%dI' % n, rec, 8)
        colours = tuple(rec[8 + 4 * n:8 + 5 * n])
        end = 8 + 4 * n + (n + 3 & ~3)
    else:
        corners = tuple(base + rec[8 + 2 * i] for i in range(n))
        colours = tuple(rec[9 + 2 * i] for i in range(n))
        end = 8 + (2 * n + 3 & ~3)
    uv = None
    if flags & 2:
        uv = tuple(struct.unpack_from('<2f', rec, end + 8 * i) for i in range(n))
        end += 8 * n
    if end != len(rec) or n < 3:
        raise ValueError('face record: %d corners, %d bytes, expected %d' % (n, len(rec), end))
    return Face(corners, colours, uv, slot if flags & 2 else None, bool(flags & 1), bool(rec[3] & 8))


def _records(buf, p):
    """Yield (record, end offset) of one linked list."""
    while True:
        size = buf[p]
        rec = buf[p + 1:p + 1 + size]
        if len(rec) != size or size < 8:
            raise ValueError('bad record size %d at %d' % (size, p))
        p += 1 + size
        yield rec, p
        if rec[4:8] == bytes(4):
            return


def decode_list(buf):
    """Tag 0x80000005 -> (faces, [vertex count of each batch]). Raises unless the whole payload is used."""
    faces, batches, p = [], [], 0
    for rec, p in _records(buf, 0):
        if rec[0] == 0x78 and len(rec) == 8:
            batches.append(rec[2] + 1)
        elif rec[0] == 4 and batches:
            face = _face(rec, False, BATCH * (len(batches) - 1))
            if max(face.corners) % BATCH >= batches[-1]:
                raise ValueError('corner outside its batch')
            faces.append(face)
        else:
            raise ValueError('unknown record type 0x%02x' % rec[0])
    if p != len(buf):
        raise ValueError('%d bytes after the list' % (len(buf) - p))
    return faces, batches


def decode_bsp(buf):
    """Tag 0x80000006 -> root Node. Raises unless the whole payload is used."""
    def node(p):
        head = struct.unpack_from('<2I8fI', buf, p)
        p += NODE
        faces = []
        if head[10]:
            for rec, p in _records(buf, p):
                if rec[0] != 4:
                    raise ValueError('unknown record type 0x%02x' % rec[0])
                faces.append(_face(rec, True, 0))
        kids = []
        for link in head[:2]:
            kid = None
            if link:
                kid, p = node(p)
            kids.append(kid)
        return Node(head[2:6], head[6:9], head[9], faces, tuple(kids)), p
    root, p = node(0)
    if p != len(buf):
        raise ValueError('%d bytes after the tree' % (len(buf) - p))
    return root


def nodes(root):
    """All nodes in pre-order."""
    yield root
    for kid in root.children:
        if kid:
            yield from nodes(kid)


def triangles(face):
    """Strip order of the emitter 0x5024c90; every second triangle is swapped to keep the winding."""
    c = face.corners
    return [(c[i], c[i + 1], c[i + 2]) if i % 2 == 0 else (c[i], c[i + 2], c[i + 1]) for i in range(len(c) - 2)]


def model_faces(blocks):
    """(kind, faces, root or None) for the tag dict of one chunk model."""
    kind = chr(blocks[TAG_HEAD][7])
    if blocks.get(TAG_BSP):
        root = decode_bsp(blocks[TAG_BSP])
        return kind, [f for n in nodes(root) for f in n.faces], root
    return kind, decode_list(blocks[TAG_LIST])[0], None


def _sub(a, b):
    return tuple(x - y for x, y in zip(a, b))


def _dot(a, b):
    return sum(x * y for x, y in zip(a, b))


def _normal(pos, tri):
    a, b, c = (pos[i] for i in tri)
    u, v = _sub(b, a), _sub(c, a)
    return u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]


def survey(out):
    """Return (manifest rows, totals)."""
    probe, positions = _load('chunk_face_probe'), _load('chunk_block_positions')
    rows, t = [], Counter()
    for name, b in probe.chunk_payloads(out):
        pos = positions.decode_block(b[TAG_POS])
        kind, faces, root = model_faces(b)
        tris = [x for f in faces for x in triangles(f)]
        assert max(max(f.corners) for f in faces) < len(pos), name
        slots = len(b[TAG_TEX]) // 4
        rows.append((name, kind, len(pos), len(faces), len(tris)))
        t['models'] += 1
        t['models_' + kind] += 1
        t['bytes'] += len(b.get(TAG_LIST, b'')) + len(b.get(TAG_BSP, b''))
        t['faces'] += len(faces)
        t['triangles'] += len(tris)
        for f in faces:
            t['corners_%d' % len(f.corners)] += 1
            t['textured' if f.uv else 'flat'] += 1
            t['slot_out_of_range'] += f.texture is not None and f.texture >= slots
            if len(f.corners) == 4:                      # both halves of a quad must face the same side
                q = f.corners
                for order, tri in (('strip', (q[1], q[3], q[2])), ('fan', (q[0], q[2], q[3]))):
                    t['quad_ok_' + order] += _dot(_normal(pos, q[:3]), _normal(pos, tri)) > 0
        if root is None:
            batches = decode_list(b[TAG_LIST])[1]
            t['batches'] += len(batches)
            t['batch_mismatch'] += len(batches) * BATCH != len(pos)
            continue
        for n in nodes(root):
            t['bsp_nodes'] += 1
            for f in n.faces:
                front = _dot(_normal(pos, triangles(f)[0]), n.plane[:3]) < 0
                t['bsp_winding_ok'] += front != f.back
                t['bsp_back'] += f.back
                t['bsp_off_plane'] += max(abs(_dot(n.plane, pos[i]) + n.plane[3]) for i in f.corners) > 0.1
                t['bsp_outside_sphere'] += any(math.dist(pos[i], n.centre) > n.radius * 1.001 + 1e-3 for i in f.corners)
    return rows, t


# (address, bytes, meaning)
SITES = [
    (0x501d8f4, struct.pack('<2I', 0x501d6c4, 0x501d766), 'load jump table: tags 0x80000005, 0x80000006'),
    (0x501d730, bytes.fromhex('898740010000'), 'tag 0x80000005: list head stored to object+0x140'),
    (0x501d7ac, bytes.fromhex('898740010000'), 'tag 0x80000006: root stored to object+0x140'),
    (0x5032dfb, bytes.fromhex('81c720010000'), 'edi = object+0x120 (LOD entry)'),
    (0x5032e16, bytes.fromhex('897d74'), '[ebp+0x74] = LOD entry'),
    (0x50339df, bytes.fromhex('8b7720'), 'list loop: esi = [LOD entry+0x20] = object+0x140'),
    (0x5033b2c, bytes.fromhex('ff909cc50605'), 'list loop: call [type+0x506c59c]'),
    (0x5034151, bytes.fromhex('8b7f20'), 'BSP walk: edi = [LOD entry+0x20]'),
    (0x50342bd, bytes.fromhex('ff90acc50605'), 'BSP walk: call [type+0x506c5ac]'),
    (0x506c5a0, struct.pack('<I', 0x502ca60), 'face handler of the list'),
    (0x506c5b0, struct.pack('<I', 0x502d628), 'face handler of the tree'),
    (0x502cf77, bytes.fromhex('ff1560c50605'), 'list handler: call the triangle emitter'),
    (0x502dd14, bytes.fromhex('ff1560c50605'), 'tree handler: call the triangle emitter'),
]
EXPECTED = {
    'models': 133, 'models_e': 130, 'models_f': 3, 'bytes': 431863, 'batches': 178, 'batch_mismatch': 0,
    'faces': 12741, 'triangles': 16917, 'textured': 8147, 'flat': 4594, 'slot_out_of_range': 0,
    'corners_3': 8760, 'corners_4': 3826, 'corners_5': 121, 'corners_6': 28, 'corners_7': 6,
    'quad_ok_strip': 3819, 'quad_ok_fan': 0,
    'bsp_nodes': 146, 'bsp_winding_ok': 184, 'bsp_back': 6, 'bsp_off_plane': 0, 'bsp_outside_sphere': 0,
}


def selfcheck(out):
    quad = bytes([4, 0, 0, 4]) + bytes(4) + bytes([1, 0, 2, 0, 0, 0, 3, 0])     # synthetic, one flat quad
    lst = bytes([8, 0x78, 0, 3, 0, 1, 0, 0, 0, len(quad)]) + quad
    faces, batches = decode_list(lst)
    assert batches == [4] and triangles(faces[0]) == [(1, 2, 0), (2, 3, 0)], faces
    for bad in (lst + b'\0', lst[:-1]):
        try:
            decode_list(bad)
        except ValueError:
            continue
        raise AssertionError('damaged list accepted')
    dll = DLL.read_bytes()
    for va, want, what in SITES:
        got = dll[va - BASE:va - BASE + len(want)]
        assert got == want, (hex(va), what, got.hex())
    t = survey(out)[1]
    print(dict(sorted(t.items())))
    for key, want in EXPECTED.items():
        assert t[key] == want, (key, t[key], want)
    print('selfcheck ok')


def main(argv):
    check = '--selfcheck' in argv
    rest = [a for a in argv if a != '--selfcheck']
    out = rest[0] if rest else DEFAULT_OUT
    if check:
        return selfcheck(out)
    rows, t = survey(out)
    for row in rows:
        print('%-48s %s  vertices %4d  faces %4d  triangles %4d' % row)
    print(dict(sorted(t.items())))


if __name__ == '__main__':
    main(sys.argv[1:])
