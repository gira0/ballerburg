# P8.2c: probe of the face-related tags 0x80000005 and 0x80000006 of the 133 chunk-format models in Main.cpr.
#
# Question: is there an index (face) stream in these tags? Tested layouts: u16, u8 and u32 little-endian
# index runs below the vertex count (the SoA position count from tag 0x80000002). Nothing decodes as a
# clean index list (see notes/P8.2c-chunk-face-probe.md); the faces are linked records, see chunk_faces.py. The tool reports the counts and the best run
# lengths so the negative result can be checked; it embeds no game bytes.
#
# Usage (run with -I):
#   python3 -I tools_src/chunk_face_probe.py [cpr_out_dir]          print the probe summary (JSON)
#   python3 -I tools_src/chunk_face_probe.py --selfcheck [cpr_out_dir]   (default extracted_out/cpr/Main)
import importlib.util
import json
import os
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_OUT = 'extracted_out/cpr/Main'
TAG_POS = 0x80000002
TAG_T5 = 0x80000005
TAG_T6 = 0x80000006


def _load(name):
    spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, name + '.py'))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


cbs = _load('chunk_block_survey')
oml = cbs.oml


def chunk_payloads(out):
    """[(name, blocks)] for every .6do/.7do payload (any letter case) that walks as a chunk file."""
    d = os.path.join(out, 'entries')
    res = []
    for f in sorted(os.listdir(d)):
        if not f.lower().endswith(('.6do.bin', '.7do.bin')):
            continue
        data = open(os.path.join(d, f), 'rb').read()
        try:
            if oml.classify(data)[0] != 'chunk':
                continue
            res.append((f, cbs.blocks(data)))
        except Exception:
            continue
    return res


def best_run(buf, nv, width):
    """Longest run of consecutive little-endian integers of `width` bytes, all below nv (aligned at offset 0)."""
    best = cur = 0
    for i in range(0, len(buf) - width + 1, width):
        v = int.from_bytes(buf[i:i + width], 'little')
        if v < nv:
            cur += 1
            best = max(best, cur)
        else:
            cur = 0
    return best


def probe(out):
    rec = {'models': 0, 'with_t5': 0, 'with_t6': 0, 'neither': 0, 't5_bytes': 0, 't6_bytes': 0,
           'best_u16_run_t5': 0, 'best_u16_run_t6': 0, 'best_u32_run_t5': 0,
           't5_count_byte_8': 0, 'models_u16_run_ge_30': 0}
    for name, b in chunk_payloads(out):
        rec['models'] += 1
        nv = len(b[TAG_POS]) // 12
        t5 = b.get(TAG_T5, b'')
        t6 = b.get(TAG_T6, b'')
        if t5:
            rec['with_t5'] += 1
            rec['t5_bytes'] += len(t5)
            rec['t5_count_byte_8'] += (t5[0] == 8)
        if t6:
            rec['with_t6'] += 1
            rec['t6_bytes'] += len(t6)
        if not t5 and not t6:
            rec['neither'] += 1
        r5 = max(best_run(t5[1:], nv, 2), best_run(t5[2:], nv, 2)) if t5 else 0
        r6 = max(best_run(t6, nv, 2), best_run(t6[1:], nv, 2)) if t6 else 0
        rec['best_u16_run_t5'] = max(rec['best_u16_run_t5'], r5)
        rec['best_u16_run_t6'] = max(rec['best_u16_run_t6'], r6)
        rec['best_u32_run_t5'] = max(rec['best_u32_run_t5'], best_run(t5[1:], nv, 4) if t5 else 0)
        if max(r5, r6) >= 30:
            rec['models_u16_run_ge_30'] += 1
    return rec


def selfcheck(out):
    rec = probe(out)
    print(json.dumps(rec, sort_keys=True))
    # Numbers from the local Main.cpr (notes/P8.2c-chunk-face-probe.md).
    assert rec['models'] == 133, rec
    assert rec['with_t5'] == 130 and rec['with_t6'] == 3, rec
    assert rec['neither'] == 0, rec
    assert rec['with_t5'] + rec['with_t6'] == rec['models'], rec
    assert rec['t5_count_byte_8'] == 130, rec         # every tag 0x80000005 starts with count byte 8
    assert rec['models_u16_run_ge_30'] == 0, rec      # no index stream in any layout tested
    assert rec['best_u16_run_t6'] <= 30, rec
    # Layout self-test: the run finder counts only values below nv.
    syn = struct.pack('<6H', 0, 1, 2, 999, 3, 4)
    assert best_run(syn, 10, 2) == 3, 'run finder'
    print('selfcheck ok')


def main(argv):
    if argv and argv[0] == '--selfcheck':
        selfcheck(argv[1] if len(argv) > 1 else DEFAULT_OUT)
    else:
        out = argv[0] if argv else DEFAULT_OUT
        print(json.dumps(probe(out), sort_keys=True))


if __name__ == '__main__':
    main(sys.argv[1:])
