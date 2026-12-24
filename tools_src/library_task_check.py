# P3.12, P5.5: are the functions of these two task clusters library code under the current coverage?
# Reads the function rows of the two notes files and places each function in the address blocks of
# mfc_split.LIB_CLUSTERS. The blocks are fixed by anchors in the EXE, not by notes text, so a role
# written in the two notes files cannot make its own function count as library.
# Input: the Ghidra export of tools_src/mfc_split.py (made on demand, needs the local media).
# Usage: python3 -I tools_src/library_task_check.py [--out DIR] [--selfcheck]
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
import coverage_audit  # noqa: E402
import mfc_split  # noqa: E402

TASKS = {
    'P3.12': ('P3.12-startup-cluster.md', re.compile(r'^\| 0x([0-9a-f]{8}) \|', re.M)),
    'P5.5': ('P5.5-options-cluster.md', re.compile(r'^- \*\*0x([0-9a-f]{6}) ', re.M)),
}
EXPECTED = {
    'P3.12': {'crt': 73, 'mfc1': 26, 'mfc2': 6},
    'P5.5': {'crt': 45, 'mfc1': 9, 'mfc2': 6, 'game': 1},
}


def check(out_dir):
    """{task: {'blocks': {block: [address]}, 'outside': [(caller, callee)]}}; 'outside' holds the direct
    calls from the task's library functions to anything that is not in a block or an import thunk."""
    _, buckets, _, _, calls, _, _, fns = coverage_audit.build(out_dir)
    blocks = mfc_split.cluster_functions(fns)
    block_of = {a: name for name, members in blocks.items() for a in members}
    result = {}
    for task, (fname, row) in TASKS.items():
        with open(os.path.join(ROOT, 'notes', fname), encoding='utf-8') as fh:
            addrs = ['0x%x' % int(m, 16) for m in row.findall(fh.read())]
        assert len(addrs) == len(set(addrs)), 'duplicate rows in ' + fname
        placed = {}
        for a in addrs:
            assert a in fns, a + ' is not a function start'
            placed.setdefault(block_of.get(a, 'game'), []).append(a)
            assert buckets[a].startswith('library') == (a in block_of), (a, buckets[a])
        lib = {a for a in addrs if a in block_of}
        outside = [(x, y) for x, y in calls
                   if x in lib and y not in block_of and not (y in fns and fns[y][1])]
        result[task] = {'blocks': placed, 'outside': outside}
    return result


def main(argv):
    out_dir = os.path.abspath(coverage_audit.arg_value(
        argv, '--out', os.path.join(ROOT, 'extracted_out', 'mfc-split')))
    coverage_audit.ensure_export(out_dir)
    result = check(out_dir)
    for task, r in result.items():
        counts = {name: len(members) for name, members in r['blocks'].items()}
        print(task, sum(counts.values()), 'functions:', counts, 'not library:', r['blocks'].get('game', []),
              'calls leaving the library:', r['outside'])
        if '--selfcheck' in argv:
            assert counts == EXPECTED[task], (task, counts)
            assert not r['outside'], (task, r['outside'])
    if '--selfcheck' in argv:
        assert result['P5.5']['blocks']['game'] == ['0x4018f0']
        print('selfcheck ok')


if __name__ == '__main__':
    main(sys.argv)
