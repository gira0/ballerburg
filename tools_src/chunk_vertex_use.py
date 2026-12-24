"""P2.4n. Closes the open questions on chunk tags 0x80000002 (positions) and 0x80000003 (normals) of the .6do models.

Tag 0x80000001 holds `6do`, a u32 version and the 0x148-byte object struct, so the vertex count that the DLL reads at
obj+0x128 (positions) and obj+0x130 (normals) is in the file. Both blocks are padded with zeros: to 128 vertices per
batch in the list models, to a multiple of 4 in the tree models. Only the counted vertices are real, and in the
models with a normal block every one of them has a unit normal. Evidence: notes/P2.4n-chunk-draw-path.md.

    python3 -I tools_src/chunk_vertex_use.py [cpr_out_dir]               # one line per model
    python3 -I tools_src/chunk_vertex_use.py --selfcheck [cpr_out_dir]   # assert the numbers in the note, and the DLL sites
"""
import importlib.util
import math
import struct
import sys
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
DEFAULT_OUT = 'extracted_out/cpr/Main'
TAG_HEAD, TAG_POS, TAG_NORMAL, TAG_LIST = 0x80000001, 0x80000002, 0x80000003, 0x80000005
OBJECT, OBJECT_SIZE = 7, 0x148
BATCH = 128

# d3d_Dll.dll: the way of a normal from the block to the corner colour
SITES = [
    (0x50339f2, '8b4714', 'normals = [LOD entry + 0x14] = obj+0x134'),
    (0x50339f5, 'a3dcd40605', 'normal cursor 0x506d4dc'),
    (0x5033a36, 'a801', "'x' record: bit 0 of +3 = batch has normals"),
    (0x5033a5c, 'ff1590d00605', 'transform the normals of the batch'),
    (0x50315e7, '0f299c38000c0000', '0x5031520 writes x to scratch +0xc00'),
    (0x502cae7, 'a901000000', 'face handler: bit 0 of the flags = lit'),
    (0x502c865, '23c123d98d04400bc3c1e00289048f4181f980000000', 'fills 0x506cdd4: offset[i] = 4 * (3 * (i & ~3) | i & 3), i < 128'),
    (0x502cb0f, '8b1c9dd4cd0605', 'corner byte -> scratch offset, table 0x506cdd4'),
    (0x502cb6f, 'd9843b000c0000', 'lit corner reads normal x'),
    (0x502cb7b, 'd9843b100c0000', 'normal y'),
    (0x502cb91, 'd9843b200c0000', 'normal z'),
]


def _load(name):
    spec = importlib.util.spec_from_file_location(name, HERE / (name + '.py'))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


faces_mod, positions, probe = _load('chunk_faces'), _load('chunk_block_positions'), _load('chunk_face_probe')


def model(blocks):
    """Vertex bookkeeping of one chunk model."""
    head = blocks[TAG_HEAD]
    if head[:3] != b'6do' or len(head) != OBJECT + OBJECT_SIZE:
        raise ValueError('unexpected header')
    count, normal_count = (struct.unpack_from('<I', head, OBJECT + o)[0] for o in (0x128, 0x130))
    kind, faces, root = faces_mod.model_faces(blocks)
    pos = positions.decode_block(blocks[TAG_POS])
    nrm = positions.decode_block(blocks[TAG_NORMAL]) if blocks.get(TAG_NORMAL) else []
    if root is None:
        sizes = faces_mod.decode_list(blocks[TAG_LIST])[1]
        real = [BATCH * k + i for k, n in enumerate(sizes) for i in range(n)]
    else:
        real = list(range(count))
    return {'kind': kind, 'count': count, 'normal_count': normal_count, 'stored': len(pos), 'real': real,
            'pos': pos, 'nrm': nrm, 'faces': faces, 'used': {i for f in faces for i in f.corners}}


def survey(out):
    rows, t = [], Counter()
    for name, blocks in probe.chunk_payloads(out):
        m = model(blocks)
        real = set(m['real'])
        padding = [i for i in range(m['stored']) if i not in real]
        lit = sum(f.lit for f in m['faces'])
        t['models'] += 1
        t['count_matches'] += m['count'] == len(real)
        t['normal_count_%s' % ('matches' if m['normal_count'] == len(real) else m['normal_count'])] += 1
        t['stored'] += m['stored']
        t['real'] += len(real)
        t['used'] += len(m['used'])
        t['used_not_real'] += len(m['used'] - real)
        t['lit_faces'] += lit
        t['padding_not_zero'] += sum(m['pos'][i] != (0, 0, 0) for i in padding)
        if m['nrm']:
            t['normal_models'] += 1
            t['normals_real'] += len(real)
            t['normals_unit'] += sum(abs(math.hypot(*m['nrm'][i]) - 1) < 0.01 for i in real)
            t['normal_padding'] += len(padding)
            t['normal_padding_zero'] += sum(m['nrm'][i] == (0, 0, 0) for i in padding)
            t['flat_faces_with_normals'] += len(m['faces']) - lit
        else:
            t['lit_faces_without_normals'] += lit
        rows.append((name, m['kind'], m['stored'], len(real), len(m['used']), lit, len(m['faces']), len(m['nrm'])))
    return rows, t


EXPECTED = {
    'models': 133, 'count_matches': 133, 'normal_count_matches': 131, 'normal_count_0': 2,
    'stored': 23116, 'real': 12866, 'used': 12866, 'used_not_real': 0, 'padding_not_zero': 0,
    'normal_models': 7, 'normals_real': 3636, 'normals_unit': 3636, 'normal_padding': 256, 'normal_padding_zero': 256,
    'lit_faces': 4039, 'lit_faces_without_normals': 0, 'flat_faces_with_normals': 0,
}


def selfcheck(out):
    dll = faces_mod.DLL.read_bytes()                        # raw offset == RVA
    for va, want, what in SITES:
        got = dll[va - faces_mod.BASE:va - faces_mod.BASE + len(want) // 2].hex()
        assert got == want, (hex(va), what, got)
    t = survey(out)[1]
    print(dict(sorted(t.items())))
    for key, want in EXPECTED.items():
        assert t[key] == want, (key, t[key], want)
    print('selfcheck ok')


def main(argv):
    rest = [a for a in argv if a != '--selfcheck']
    out = rest[0] if rest else DEFAULT_OUT
    if '--selfcheck' in argv:
        return selfcheck(out)
    rows, t = survey(out)
    for row in rows:
        print('%-46s %s  stored %4d  real %4d  used %4d  lit faces %4d of %4d  normals %4d' % row)
    print(dict(sorted(t.items())))


if __name__ == '__main__':
    main(sys.argv[1:])
