# P2.4o: evidence that the raw 0x80000002 chunk block has no parser in d3d_Dll.dll (blocked).
#
# Loader (REA decompile d3d_Dll.dll FUN_0501d510 case 0x80000002, FUN_050182d0):
#   body = len-4 bytes read raw (FUN_05001060) into a heap block; pointer stored at object+0x12c (300)
#   only when object+0x12c was already set and type is 'e','f' or 'd'. No element format is applied.
# Consumers of +0x12c: sgl_DrawOdinMesh (0x5006e30) reads it as an int op stream ([int header][op,size,payload]*
#   [-1]); FUN_0501c690 / FUN_0501c7b0 walk it as 'd' records: n = int at 0, stop at -2, step
#   ceil((n+3)/4)*64+16 bytes.
# Test here (every .6do block, 133 files): the block has no -1 or -2 word, its first word is a float
# (negative as int, so the 'd' walk never reaches -2), and no start offset fits the op grammar (see
# odin_stream_grammar.py). Sizes are multiples of 12 (float triples), so the payload is a float array.
# Embeds no game bytes.
#
# Usage (run with -I):
#   python3 -I tools_src/chunk_block_consumer.py --selfcheck [cpr_out_dir]   (default extracted_out/cpr/Main)
import collections
import os
import struct
import sys
import importlib.util

HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_OUT = 'extracted_out/cpr/Main'
TAG_POS = 0x80000002


def _load(name):
    spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, name + '.py'))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


oml = _load('object_mesh_list')


def walk_d(buf, max_steps=100000):
    """Mimic the 'd' walker of FUN_0501c690: returns ('end', steps) if it reaches -2 inside buf, else ('fail', steps)."""
    p = 0
    steps = 0
    while steps < max_steps:
        if p < 0 or p + 4 > len(buf):
            return ('fail', steps)
        n = struct.unpack_from('<i', buf, p)[0]
        if n == -2:
            return ('end', steps)
        t = n + 3
        adj = t + (3 if t < 0 else 0)
        step_dwords = (adj >> 2) * 16 + 4
        if step_dwords <= 0:
            return ('fail', steps)
        p += step_dwords * 4
        steps += 1
    return ('fail', steps)


def survey(items):
    res = collections.Counter()
    first_neg = 0
    walk_fail = 0
    for ext, name, d in items:
        if oml.classify(d)[0] != 'chunk':
            continue
        res['files'] += 1
        for tag, off, length in oml.walk_chunks(d):
            if tag != TAG_POS:
                continue
            res['pos_blocks'] += 1
            p = d[off:off + length]
            words = struct.unpack_from('<%dI' % (len(p) // 4), p, 0)
            if any(w in (0xFFFFFFFF, 0xFFFFFFFE) for w in words):
                res['sentinel_found'] += 1
            if len(p) % 12 == 0:
                res['mult12'] += 1
            if struct.unpack_from('<i', p, 0)[0] < 0:
                first_neg += 1
            if walk_d(p)[0] == 'fail':
                walk_fail += 1
            res['bytes'] += len(p)
    res['first_word_negative'] = first_neg
    res['walk_d_fail'] = walk_fail
    return res


def selfcheck(out_dir):
    s = survey(oml.load(out_dir))
    print(dict(s))
    assert s['files'] == 133 and s['pos_blocks'] == 133, s
    assert s['sentinel_found'] == 0, s                 # no -1 / -2 terminator in any raw block
    assert s['mult12'] == 133, s                       # float triples
    assert s['walk_d_fail'] == 133, s                  # 'd' walker never reaches -2
    assert s['first_word_negative'] == 54, s           # measured: 54 of 133 first words are negative as int32 (floats, not counts)
    print('selfcheck ok (no parser found: see notes/P2.4o-chunk-block-consumer.md)')


def main(argv):
    if '--selfcheck' in argv:
        rest = [a for a in argv if a != '--selfcheck']
        return selfcheck(rest[0] if rest else DEFAULT_OUT)
    print(dict(survey(oml.load(argv[0] if argv else DEFAULT_OUT))))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]) or 0)
