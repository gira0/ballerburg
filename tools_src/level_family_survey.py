# P2.4b: survey of the Level*.{alp,him,hmm,pln,tre} and object (.6do, .7do, .odn) families in Main.cpr.
#
# Input: the output of tools_src/cpr_extract.py (extracted_out/cpr/Main/manifest.json and entries/).
# Nothing is decoded to images here. The tool reports, per family: entry count, decoded length
# distribution, and the header facts that the notes state. Every number is derived from the
# manifest and the entry files, so the self-check asserts the counts and the length identities.
# Output is written as JSON; no game bytes are printed or stored in git.
#
# Usage (run with -I):
#   python3 -I tools_src/level_family_survey.py <cpr_out_dir> [--json out.json]
#   python3 -I tools_src/level_family_survey.py --selfcheck [cpr_out_dir]   (default extracted_out/cpr/Main)
import collections
import json
import os
import struct
import sys

LEVEL_FAMILIES = ('alp', 'him', 'hmm', 'pln', 'tre')
OBJECT_FAMILIES = ('6do', '7do', 'odn')


def load_records(out_dir):
    with open(os.path.join(out_dir, 'manifest.json'), 'rb') as f:
        manifest = json.loads(f.read().decode('utf-8'))
    return manifest['records']


def family_of(name):
    base = name.split('\\')[-1].split('/')[-1]
    ext = os.path.splitext(base)[1].lower().lstrip('.')
    return ext


def entry_bytes(out_dir, rec):
    rel = rec.get('file')
    if not rel:
        return None
    path = os.path.join(out_dir, rel)
    if not os.path.exists(path):
        return None
    with open(path, 'rb') as f:
        return f.read()


def level_facts(family, data):
    """Header facts stated in the notes. Returns a dict of checkable values."""
    facts = {'len': len(data)}
    if family == 'hmm':
        count = struct.unpack('<I', data[:4])[0]
        facts['u32_count'] = count
        # The body is count entries of 4 bytes after the count word (16384 * 4 + 4 = 65540).
        facts['body_is_count_x4'] = len(data) == 4 + 4 * count
    if family == 'tre':
        facts['len_is_16384'] = len(data) == 16384
    if family == 'pln':
        facts['len_is_12288'] = len(data) == 12288
    if family == 'him':
        facts['len_is_4096'] = len(data) == 4096
    if family == 'alp':
        facts['len_is_6144'] = len(data) == 6144
    facts['jpeg_magic'] = data[:3] == b'\xff\xd8\xff'
    return facts


def survey(out_dir):
    records = load_records(out_dir)
    result = {'families': {}, 'objects': {}, 'anomalies': []}
    for fam in LEVEL_FAMILIES + OBJECT_FAMILIES:
        recs = [r for r in records if family_of(r['name']) == fam]
        lengths = collections.Counter()
        magic = collections.Counter()
        statuses = collections.Counter(r['status'] for r in recs)
        facts_all = []
        for rec in recs:
            data = entry_bytes(out_dir, rec)
            if data is None:
                continue
            lengths[len(data)] += 1
            magic[data[:4].hex()] += 1
            if fam in LEVEL_FAMILIES:
                f = level_facts(fam, data)
                facts_all.append(f)
                if f.get('jpeg_magic'):
                    result['anomalies'].append({'family': fam, 'name': rec['name'], 'issue': 'jpeg payload in a level slot'})
        block = {
            'records': len(recs),
            'with_payload': sum(lengths.values()),
            'statuses': dict(statuses),
            'lengths': dict(sorted(lengths.items())),
            'top_magic': magic.most_common(4),
        }
        if fam == 'hmm':
            block['body_is_count_x4'] = sum(1 for f in facts_all if f.get('body_is_count_x4'))
        if fam in LEVEL_FAMILIES:
            result['families'][fam] = block
        else:
            result['objects'][fam] = block
    return result


ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
DEFAULT_OUT = os.path.join(ROOT, 'extracted_out', 'cpr', 'Main')


def ensure_manifest(out_dir):
    # Run the P2.3 extractor on the local Main.cpr when its manifest is missing (check-pr calls
    # --selfcheck with no arguments, so this path is the one it takes).
    if os.path.exists(os.path.join(out_dir, 'manifest.json')):
        return True
    cpr = os.path.join(ROOT, 'extracted', 'Data', 'Main.cpr')
    if not os.path.exists(cpr):
        return False
    import subprocess
    tool = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cpr_extract.py')
    subprocess.run([sys.executable, '-I', tool, cpr, '--out', out_dir], check=True,
                   stdout=subprocess.DEVNULL)
    return os.path.exists(os.path.join(out_dir, 'manifest.json'))


def selfcheck(out_dir=None):
    out_dir = out_dir or DEFAULT_OUT
    if not ensure_manifest(out_dir):
        print('no Main.cpr under extracted/Data: cannot run the selfcheck')
        return 1
    res = survey(out_dir)
    fam = res['families']
    obj = res['objects']
    checks = []

    def check(name, ok):
        checks.append((name, bool(ok)))

    # Level families: counts from the manifest (27 of 28 levels carry .him, Level08.him is empty).
    check('alp: 28 records, all 6144 bytes', fam['alp']['with_payload'] == 28 and list(fam['alp']['lengths']) == [6144])
    check('him: 27 payloads of 4096 bytes', fam['him']['with_payload'] == 27 and list(fam['him']['lengths']) == [4096])
    check('pln: 27 payloads of 12288 bytes and 1 raw 106-byte stub', fam['pln']['lengths'].get(12288) == 27 and fam['pln']['lengths'].get(106) == 1)
    check('tre: 27 payloads of 16384 bytes', fam['tre']['lengths'].get(16384) == 27)
    check('tre: the one other payload is the JPEG anomaly', fam['tre']['with_payload'] == 28
          and any(a['family'] == 'tre' for a in res['anomalies']))
    check('hmm: 27 payloads of 65540 bytes, all count x 4 + 4', fam['hmm']['lengths'].get(65540) == 27
          and fam['hmm']['body_is_count_x4'] == 27)
    check('hmm: 1 payload of 12288 bytes (not the 65540 layout)', fam['hmm']['lengths'].get(12288) == 1)
    # Object families: record counts from the manifest, no decode.
    check('6do: 133 records', obj['6do']['records'] == 133)
    check('7do: 482 records', obj['7do']['records'] == 482)
    check('odn: 74 records', obj['odn']['records'] == 74)
    failed = [n for n, ok in checks if not ok]
    for n, ok in checks:
        print(('ok   ' if ok else 'FAIL ') + n)
    if failed:
        print('selfcheck FAILED: %d' % len(failed))
        return 1
    print('selfcheck passed: %d checks' % len(checks))
    return 0


def main(argv):
    if not argv:
        print(__doc__)
        return 2
    if argv[0] == '--selfcheck':
        return selfcheck(argv[1] if len(argv) > 1 else None)
    out_dir = argv[0]
    out_json = None
    if '--json' in argv:
        out_json = argv[argv.index('--json') + 1]
    res = survey(out_dir)
    text = json.dumps(res, indent=1, sort_keys=True)
    if out_json:
        with open(out_json, 'w') as f:
            f.write(text)
    print(text)
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
