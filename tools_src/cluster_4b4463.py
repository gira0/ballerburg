# P6.4a: confirm the member list of call-graph cluster 0x4b4463 (number 297 of notes/P1.8) from a
# mfc_split.py export, and the owner of the setter 0x4b44bb.
#
# The cluster is a connected component of the call graph restricted to the functions that notes/ did not
# explain when P1.8 ran. Later notes explain all of them, so today's coverage_audit.py no longer lists it.
# This tool therefore runs the audit of commit P18_COMMIT (its tools_src/ and notes/) on the fresh export.
#
# Usage: python3 -I tools_src/cluster_4b4463.py [--out DIR] [--selfcheck]
#   --out DIR    export directory of mfc_split.py (default extracted_out/mfc-split; made if missing, 2 min)
#   --selfcheck  assert the numbers of notes/P6.4a-cluster-0x4b4463-list.md (exits 1 on mismatch)
# A shallow clone lacks P18_COMMIT: run `git fetch --unshallow origin` first. Without it the selfcheck
# still checks the call graph and the bytes, and says that the audit replay was skipped.
import io
import json
import os
import shutil
import struct
import subprocess
import sys
import tarfile
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
import coverage_audit  # noqa: E402  (ensure_export, arg_value)
import mfc_split  # noqa: E402  (load_tsv)

EXE = os.path.join(ROOT, 'extracted', 'exe', 'Ballerburg.exe')
IMAGE_BASE = 0x400000  # .text, .rdata and .data have file offset == RVA in this exe
P18_COMMIT = '0ec2cfb'  # last commit of the P1.8 audit: 1520 unexplained functions in 545 clusters
LOWEST = '0x4b4463'
MEMBERS = ('0x4b4463 0x4b4489 0x4b4e81 0x4b504b 0x4b52f8 0x4b5d6c 0x4b60d9 0x4b60fc 0x4b6123 0x4b6186 '
           '0x4b61d2 0x4b628b 0x4b62e4 0x4b636b 0x4b63c7 0x4b6429 0x4dc412 0x4dc48b 0x4dc57a 0x4dc5c8 '
           '0x4dc653 0x4dcb08 0x4dcb55 0x4dcc07').split()
# the setter 0x4b44bb and the code around it
SETTER, FUNCLET, ONCMDMSG, FRAME_SLOT = 0x4b44bb, 0x4ec444, 0x4e12a7, 0x4f07b0
GET_THREAD_STATE = 0x4e3ea8


def made_functions(out_dir, seeds):
    """Functions that later notes rows added to the export (P1.12a); the P1.8 export did not have them."""
    with open(os.path.join(out_dir, 'mfc', 'mfc_classes.json'), encoding='utf-8') as fh:
        return set(mfc_split.library_row_effects(json.load(fh), seeds)[1])


def replay_audit(out_dir, made):
    """Members of the cluster as the P1.8 audit computes them on this export without the functions in made;
    None without the commit."""
    r = subprocess.run(['git', '-C', ROOT, 'archive', P18_COMMIT, 'tools_src', 'notes'], capture_output=True)
    if r.returncode != 0:
        return None
    with tempfile.TemporaryDirectory(prefix='p64a-') as tmp:
        with tarfile.open(fileobj=io.BytesIO(r.stdout)) as tar:
            tar.extractall(tmp, filter='data')
        exp = os.path.join(tmp, 'export')
        shutil.copytree(os.path.join(out_dir, 'mfc'), os.path.join(exp, 'mfc'))
        with open(os.path.join(out_dir, 'functions.tsv'), encoding='utf-8') as src, \
                open(os.path.join(exp, 'functions.tsv'), 'w', encoding='utf-8') as dst:
            dst.writelines(line for line in src
                           if not made & {mfc_split.key(c) for c in line.rstrip('\n').split('\t')[1:3]})
        subprocess.run([sys.executable, '-I', os.path.join(tmp, 'tools_src', 'coverage_audit.py'), '--out', exp],
                       check=True, stdout=subprocess.DEVNULL)
        with open(os.path.join(exp, 'coverage', 'unexplained.tsv'), encoding='utf-8') as fh:
            rows = [line.rstrip('\n').split('\t') for line in fh][1:]
    cid = {r[2]: r[0] for r in rows}
    return {'unexplained': len(rows), 'clusters': len(set(cid.values())), 'id': cid.get(LOWEST),
            'members': [r[2] for r in rows if r[0] == cid.get(LOWEST)]}


def connected(members, calls):
    """True when the members form one component of the undirected call graph among themselves."""
    seen, stack = {members[0]}, [members[0]]
    while stack:
        n = stack.pop()
        for a, b in calls:
            for u, v in ((a, b), (b, a)):
                if u == n and v in members and v not in seen:
                    seen.add(v)
                    stack.append(v)
    return seen == set(members)


def rel_target(data, va):
    """Target of the 5-byte call or jmp at va."""
    return va + 5 + struct.unpack_from('<i', data, va - IMAGE_BASE + 1)[0]


def selfcheck(out_dir):
    seeds, fns, calls = mfc_split.load_tsv(os.path.join(out_dir, 'functions.tsv'))
    made = made_functions(out_dir, seeds)
    with open(EXE, 'rb') as fh:
        data = fh.read()
    dword = lambda va: struct.unpack_from('<I', data, va - IMAGE_BASE)[0]  # noqa: E731
    base_calls = [c for c in calls if not made & set(c)]
    assert len(fns) - len(made) == 3764 and len(base_calls) == 7324, (len(fns), len(base_calls), made)
    assert len(MEMBERS) == 24 and all(m in fns for m in MEMBERS)
    assert connected(MEMBERS, calls), 'the 24 members are not one component'
    replay = replay_audit(out_dir, made)
    if replay:
        assert (replay['unexplained'], replay['clusters'], replay['id']) == (1520, 545, '297'), replay
        assert replay['members'] == MEMBERS, replay['members']
    # 0x4b44bb: no member calls it, and its only caller is the unwind funclet of CFrameWnd::OnCmdMsg
    setter = '0x%x' % SETTER
    assert setter in fns and setter not in MEMBERS
    assert [a for a, b in calls if b == setter] == ['0x%x' % FUNCLET]
    assert not [b for a, b in calls if a == setter]
    assert rel_target(data, FUNCLET + 3) == SETTER              # lea ecx,[ebp-14h]; jmp 0x4b44bb
    funcinfo = dword(FUNCLET + 8 + 1)                           # mov eax,FuncInfo in the handler stub
    assert dword(funcinfo) == 0x19930520 and dword(dword(funcinfo + 8) + 4) == FUNCLET
    assert dword(ONCMDMSG + 1) == FUNCLET + 8                   # mov eax,handler at the function start
    assert rel_target(data, ONCMDMSG + 0x11) == GET_THREAD_STATE
    assert dword(FRAME_SLOT) == ONCMDMSG
    print('selfcheck ok: 24 members, one component; audit replay %s; 0x4b44bb has 1 caller, funclet 0x%x of 0x%x'
          % ('matches (cluster 297 of 545)' if replay else 'SKIPPED (commit %s not in this clone)' % P18_COMMIT,
             FUNCLET, ONCMDMSG))
    return 0


def main(argv):
    out_dir = os.path.abspath(coverage_audit.arg_value(argv, '--out', os.path.join(ROOT, 'extracted_out', 'mfc-split')))
    coverage_audit.ensure_export(out_dir)
    if '--selfcheck' in argv:
        return selfcheck(out_dir)
    seeds, fns, calls = mfc_split.load_tsv(os.path.join(out_dir, 'functions.tsv'))
    replay = replay_audit(out_dir, made_functions(out_dir, seeds))
    if not replay:
        sys.exit('commit %s is not in this clone: git fetch --unshallow origin' % P18_COMMIT)
    print('cluster %s of %d, %d members' % (replay['id'], replay['clusters'], len(replay['members'])))
    for m in replay['members']:
        inside = [b for a, b in calls if a == m and b in replay['members']]
        print('%s %-14s calls %s' % (m, fns[m][0], ' '.join(inside) or '-'))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
