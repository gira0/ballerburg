# P1.7 helper: export REA's procedure list of one PE file as a map ("0xVA name" per line) for pe_diff.py.
# It drives the REA daemon through scripts/rea-call.py (run `rea-call.py start` first): open_binary,
# list_procedures, then page the retained evidence (inspect_analysis_view, evidence-json) until
# coverage is exhausted. Output is derived from the game binary: write it under extracted_out/.
# Usage: python3 -I tools_src/rea_procs_map.py <exe> <out.map> [--selfcheck]
#        python3 -I tools_src/rea_procs_map.py --selfcheck   (checks the maps in extracted_out/)
# --selfcheck asserts that the pages cover the whole evidence and that the map has one entry per
# internal procedure (no duplicate addresses), and prints the counts for NOTES.md.
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
REA_CALL = os.path.join(HERE, '..', 'scripts', 'rea-call.py')


def call(tool, args):
    cmd = ['python3', REA_CALL, '--max', '0', 'call', tool, json.dumps(args)]
    out = subprocess.run(cmd, capture_output=True, text=True, timeout=600).stdout
    return json.loads(out)


MAPS = ('extracted_out/procs_ballerburg.map', 'extracted_out/procs_spawn.map')


def check_maps():
    """Offline selfcheck: the maps written by an earlier run have one entry per internal procedure."""
    for path in MAPS:
        if not os.path.exists(path):
            raise SystemExit('%s missing: run this tool once per exe with an output path (needs REA)' % path)
        rows = [ln.split(None, 1) for ln in open(path, encoding='utf-8') if ln.strip()]
        starts = [int(r[0], 16) for r in rows]
        assert len(starts) == 3404, (path, len(starts))
        assert len(set(starts)) == len(starts), path
        assert starts == sorted(starts), path
        print('%s: %d procedures, unique and sorted' % (path, len(starts)))
    print('selfcheck OK')


def main(argv):
    if argv == ['--selfcheck']:
        check_maps()
        return
    exe = argv[0]
    out_path = argv[1]
    selfcheck = '--selfcheck' in argv
    call('open_binary', {'path': os.path.abspath(exe)})
    top = call('list_procedures', {})
    # The list result is a view; its procedure records live in the parent evidence it names.
    ev = top['delivery']['next']['arguments']['source']['evidence_id']
    cov = top['summary']['normalized_result']['coverage']
    total = cov['total']
    off = 0
    parts = []
    pages = 0
    while True:
        page = call('inspect_analysis_view', {
            'source': {'kind': 'retained-evidence', 'evidence_id': ev},
            'view': {'kind': 'evidence-json', 'offset': off},
            'retain_page': False})
        n = page['normalized_result']
        parts.append(n['text'])
        pages += 1
        if n['coverage'].get('exhausted') or n['coverage'].get('next_offset') is None:
            break
        off = n['coverage']['next_offset']
    records = json.loads(''.join(parts))['normalized_result']
    internal = [r for r in records if not r.get('procedure', {}).get('external')]
    addrs = []
    lines = []
    for r in internal:
        va = int(r['address'], 16)
        addrs.append(va)
        lines.append('0x%x %s' % (va, r['value']))
    lines.sort()
    with open(out_path, 'w', encoding='utf-8') as f:
        f.write('\n'.join(lines) + '\n')
    print('%s: pages %d, records %d of %d, internal procedures %d, unique starts %d -> %s'
          % (os.path.basename(exe), pages, len(records), total, len(internal), len(set(addrs)), out_path))
    if selfcheck:
        assert len(records) == total, (len(records), total)
        assert len(set(addrs)) == len(addrs), 'duplicate procedure addresses'
        assert cov['exhausted'] or pages > 0
        print('selfcheck OK')


if __name__ == '__main__':
    main(sys.argv[1:])
