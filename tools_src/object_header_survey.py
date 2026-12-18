# P2.4d: header survey of the .6do and .7do 3D object entries in Main.cpr.
#
# Input: the output of tools_src/cpr_extract.py (manifest.json and entries/).
# Reports, per family, the header words that every payload shares and the distribution of the
# leading words. Nothing is decoded into meshes here: the vertex and face layout is not verified
# (see notes/P2.4d-object-headers.md). No game bytes are printed or written to git.
#
# Usage (run with -I):
#   python3 -I tools_src/object_header_survey.py <cpr_out_dir> [--json out.json]
#   python3 -I tools_src/object_header_survey.py --selfcheck [cpr_out_dir]   (default extracted_out/cpr/Main)
import collections
import json
import os
import struct
import sys

DEFAULT_OUT = 'extracted_out/cpr/Main'


def load_objects(out_dir):
    with open(os.path.join(out_dir, 'manifest.json'), 'rb') as f:
        records = json.loads(f.read().decode('utf-8'))['records']
    result = {'6do': [], '7do': []}
    for rec in records:
        name = rec.get('name', '')
        ext = os.path.splitext(name.split('\\')[-1].split('/')[-1])[1].lower().lstrip('.')
        if ext not in result or not rec.get('file'):
            continue
        path = os.path.join(out_dir, rec['file'])
        if not os.path.exists(path):
            continue
        with open(path, 'rb') as f:
            result[ext].append((name, f.read()))
    return result


def survey(objs):
    out = {}
    six = objs['6do']
    seven = objs['7do']
    # .6do: u32 magic 0x80000001 at 0, u32 count 339 at 4, ASCII tag '6do' at 8 (seen in the notes).
    out['6do'] = {
        'payloads': len(six),
        'size_hist': dict(collections.Counter(len(d) for _, d in six).most_common()),
        'magic_80000001': sum(1 for _, d in six if d[:4] == b'\x01\x00\x00\x80'),
        'word1_339': sum(1 for _, d in six if len(d) >= 8 and struct.unpack('<I', d[4:8])[0] == 339),
        'tag_6do_at_8': sum(1 for _, d in six if d[8:11] == b'6do'),
        'other_first_words': dict(collections.Counter(
            struct.unpack('<I', d[:4])[0] for _, d in six if d[:4] != b'\x01\x00\x00\x80').most_common()),
    }
    # .7do: u32 type word 0 (values 1..10 seen), u32 8 at offset 4 in every payload.
    out['7do'] = {
        'payloads': len(seven),
        'word1_is_8': sum(1 for _, d in seven if len(d) >= 8 and struct.unpack('<I', d[4:8])[0] == 8),
        'type_word_hist': dict(collections.Counter(
            struct.unpack('<I', d[:4])[0] for _, d in seven if len(d) >= 4).most_common()),
    }
    return out


def selfcheck(out_dir):
    objs = load_objects(out_dir)
    s = survey(objs)
    six, seven = s['6do'], s['7do']
    assert six['payloads'] == 132, six['payloads']
    assert sum(six['size_hist'].values()) == six['payloads']
    assert max(six['size_hist'].values()) < six['payloads']
    assert six['magic_80000001'] == 129, six['magic_80000001']
    assert six['word1_339'] == 129, six['word1_339']
    assert six['tag_6do_at_8'] == 129, six['tag_6do_at_8']
    assert sum(six['other_first_words'].values()) == 132 - 129
    assert seven['payloads'] == 477, seven['payloads']
    assert seven['word1_is_8'] == 474, seven['word1_is_8']  # 3 payloads differ (see notes)
    assert sum(seven['type_word_hist'].values()) == 477 and seven['type_word_hist'].get(2147483649) == 2
    print('selfcheck ok: 6do payloads %d (magic 0x80000001 x%d, count 339 x%d); 7do payloads %d (word1=8 x%d)'
          % (six['payloads'], six['magic_80000001'], six['word1_339'], seven['payloads'], seven['word1_is_8']))


def main(argv):
    if '--selfcheck' in argv:
        rest = [a for a in argv if a != '--selfcheck']
        selfcheck(rest[0] if rest else DEFAULT_OUT)
        return 0
    if not argv:
        print(__doc__)
        return 1
    out_dir = argv[0]
    s = survey(load_objects(out_dir))
    if '--json' in argv:
        with open(argv[argv.index('--json') + 1], 'w') as f:
            json.dump(s, f, indent=1)
    for k in s:
        s[k].pop('size_hist', None)
    print(json.dumps(s, indent=1)[:4000])
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
