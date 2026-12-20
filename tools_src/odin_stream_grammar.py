# P2.4n follow-up: record grammar of the sgl_DrawOdinMesh command stream (object+0x12c), tested on the
# .7do payloads and on the 0x80000002 / 0x80000003 chunk blocks of the .6do payloads in Main.cpr.
#
# Grammar (REA decompile of d3d_Dll.dll sgl_DrawOdinMesh at 0x5006e30, notes/P2.4n-chunk-blocks.md):
#   buffer = [4-byte header][record]*[op = -1 (0xffffffff)]
#   record = int32 op, int32 size, payload of `size` bytes padded to 4; next record = payload + align4(size)
#   The draw loop starts at buffer+4 and stops when op == -1.
#
# Control: .7do payloads (FUN_0501db20 reads them into object+0x12c with FUN_05001060).
# Test: the 0x80000002 block (stored at object+0x12c by FUN_0501d510 case 0x80000002, raw, len-4 bytes).
# Result: the block does not parse as this grammar at offsets 0, 4, 8 or 12, so the raw block is not
# that stream. See the notes for what this rules out.
#
# Usage (run with -I):
#   python3 -I tools_src/odin_stream_grammar.py [cpr_out_dir]
#   python3 -I tools_src/odin_stream_grammar.py --selfcheck [cpr_out_dir]   (default extracted_out/cpr/Main)
import collections
import importlib.util
import os
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_OUT = 'extracted_out/cpr/Main'
END_OP = -1


def _load(name):
    spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, name + '.py'))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


cbs = _load('chunk_block_survey')


def parse(buf, start):
    """Walk the record grammar from `start`. Return ('end', records, bytes_used) or (reason, records)."""
    p = start
    n = 0
    while True:
        if p + 8 > len(buf):
            return ('overrun', n)
        op, size = struct.unpack_from('<iI', buf, p)
        if op == END_OP:
            return ('end', n, p + 8 - len(buf))  # 0 when the end record is the last 8 bytes, i.e. the file ends
        if size > len(buf) - p - 8:
            return ('badsize', n)
        n += 1
        p += 8 + ((size + 3) & ~3)
        if p > len(buf):
            return ('overrun-payload', n)


def survey(items):
    res = {'7do': collections.Counter(), '7do_records': 0, 'blocks': collections.Counter(), 'block_files': 0}
    for ext, name, d in items:
        if ext == '.7do':
            r = parse(d, 4)
            res['7do'][r[0]] += 1
            if r[0] == 'end':
                res['7do_records'] += r[1]
        if cbs.oml.classify(d)[0] != 'chunk':
            continue
        b = cbs.blocks(d)
        if cbs.TAG_POS in b:
            res['block_files'] += 1
            for start in (0, 4, 8, 12):
                res['blocks'][(start, parse(b[cbs.TAG_POS], start)[0])] += 1
    res['7do'] = dict(res['7do'])
    res['blocks'] = dict(res['blocks'])
    return res


def selfcheck(out_dir):
    items = cbs.oml.load(out_dir)
    s = survey(items)
    print(s)
    # Control: the grammar must hold for .7do payloads (end record reached in every parsed file).
    assert s['7do'] == {'end': 474, 'badsize': 3}, s['7do']       # 3 .7do files do not fit; the rest end on -1
    assert s['7do_records'] == 13731, s['7do_records']
    # Finding: 0x80000002 blocks do not parse at any tested start offset (131 files, all four offsets).
    assert s['block_files'] == 131, s['block_files']
    for start in (0, 4, 8, 12):
        assert s['blocks'].get((start, 'end'), 0) == 0, (start, s['blocks'])
    print('selfcheck ok')


def main(argv):
    if '--selfcheck' in argv:
        rest = [a for a in argv if a != '--selfcheck']
        return selfcheck(rest[0] if rest else DEFAULT_OUT)
    out_dir = argv[0] if argv else DEFAULT_OUT
    print(survey(cbs.oml.load(out_dir)))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]) or 0)
