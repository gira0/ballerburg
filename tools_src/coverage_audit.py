# P1.5-coverage: function-level coverage of Ballerburg.exe. Every Ghidra function is put in one
# bucket: (a) library (MFC/CRT), (b) game code that a notes/ file explains, (c) game code with no
# explanation. Buckets (b) are split into "explained with role" and "only mentioned".
# Also clusters the unexplained game functions by call-graph connectivity.
#
# Input: the Ghidra export of tools_src/mfc_split.py (functions.tsv + mfc/mfc_classes.json).
#   python3 -I tools_src/mfc_split.py extracted/exe/Ballerburg.exe --out extracted_out/mfc-split
# Strict rule (issue 221): "explained" in the buckets above only needs a citing line with 3+ words, so a
# passing mention counts. game_explained_strict additionally needs one line whose SUBJECT is the function:
# the line starts with the address or FUN_ name (after list, heading or table markup), or it is a table row
# with a cell that holds only addresses/names; the rest of the line has 3+ words and does not say
# unknown, unclear, unexplained, not identified or not understood. It is a lower bound too: a role written
# as "Reader: FUN_x ..." does not count.
#
# Usage: python3 -I tools_src/coverage_audit.py [--out DIR] [--record] [--selfcheck]
#   --record     also write tracker/coverage.json (numbers only; build.py and progress.py show it)
#   --out DIR    export directory of mfc_split.py (default extracted_out/mfc-split)
#   --selfcheck  recompute the numbers a second way and assert they agree (exits 1 on mismatch)
# Output (gitignored): DIR/coverage/summary.json, DIR/coverage/unexplained.tsv (one row per
# unexplained game function with its cluster id).
import datetime
import json
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
import mfc_split  # noqa: E402  (same directory; reuses the TSV loader and the MFC/game classifier)
import library_codes  # noqa: E402  (P1.12: rows that notes/ or a library-codes TSV name CRT, MFC or OLE)

NOTES_DIR = os.path.join(ROOT, 'notes')
SELF_NOTES = 'P1.8-coverage-audit.md'
# CRT names (MSVC static library names Ghidra gets from signatures, e.g. _malloc, __ftol, _memcpy)
# Names Ghidra took from FLIRT/MSVC library signatures: CRT (_malloc, __ftol), MFC/exception helpers
# (Unwind@, Catch@, FID_conflict:~CHotKeyCtrl, DDX_Text, scalar_deleting_destructor)
CRT_NAME = re.compile(r'^(__|_[a-z])|Unwind@|Catch@|FID_conflict|deleting_destructor|^DDX_|^DDV_|^AfxGet|^Afx')
HEX6 = re.compile(r'(?<![0-9a-zA-Z])(?:0x)?(4[0-9a-fA-F]{5})(?![0-9a-zA-Z])')
FUN_NAME = re.compile(r'FUN_([0-9a-fA-F]{8})')
WORD = re.compile(r'[A-Za-z]{3,}')
RECORD = os.path.join(ROOT, 'tracker', 'coverage.json')
NAME = r'(?:FUN_[0-9a-fA-F]{8}|(?:0x)?4[0-9a-fA-F]{5}(?![0-9a-zA-Z]))'
JOINT = r'(?:[\s`*_,/&()+]|\.\.|and\b|to\b|-)*'
SUBJECT = re.compile(r'^\s*(?:(?:[-*+>#]+|\d+\.)\s+)*[`*_(\[]*(' + NAME + r'(?:' + JOINT + NAME + r')*)')
ADDR_CELL = re.compile(r'^' + JOINT + NAME + r'(?:' + JOINT + NAME + r')*' + JOINT + r'$')
HEDGE = re.compile(r'\b(unknown|unclear|unexplained|not identified|not understood)\b', re.I)


def cited_addrs(text):
    return {'0x%x' % int(m.group(1), 16) for rx in (HEX6, FUN_NAME) for m in rx.finditer(text)}


def subject_addrs(line):
    """Addresses that a notes line is about (strict rule above); empty set if none."""
    line = line.rstrip('\n')
    if HEDGE.search(line) or library_codes.is_status(line):
        return set()
    if line.lstrip().startswith('|'):
        cells = [c.strip() for c in line.strip().strip('|').split('|')]
        own = [c for c in cells if ADDR_CELL.match(c)]
        subject, rest = ' '.join(own), ' '.join(c for c in cells if c not in own)
    else:
        m = SUBJECT.match(line)
        if not m:
            return set()
        subject, rest = m.group(1), line[m.end():]
    words = WORD.findall(HEX6.sub(' ', FUN_NAME.sub(' ', rest)))
    return cited_addrs(subject) if len(words) >= 3 else set()


def arg_value(argv, flag, default):
    return argv[argv.index(flag) + 1] if flag in argv else default


def notes_index(fn_names):
    """Return {addr: {'files': set, 'role': bool}} for every function address cited in notes/.
    role=True if at least one citing line has 3+ alphabetic words (a bare table cell is not a role).
    P1.12: a bare citation (no words besides the address) does not count as cited at all; a library row
    (CRT, MFC, OLE cell) or a status row (open, blocked, unexplained, ? cell) does not count either."""
    name_to_addr = {v: k for k, v in fn_names.items()}
    cited = {}
    for fname in sorted(os.listdir(NOTES_DIR)):
        # this audit's own notes list cluster addresses as work to do; they are not explanations
        if not fname.endswith('.md') or fname == SELF_NOTES:
            continue
        with open(os.path.join(NOTES_DIR, fname), encoding='utf-8') as fh:
            for line in fh:
                addrs = set()
                for m in HEX6.finditer(line):
                    addrs.add('0x%x' % int(m.group(1), 16))
                for m in FUN_NAME.finditer(line):
                    addrs.add('0x%x' % int(m.group(1), 16))
                if not addrs or library_codes.is_status(line) or library_codes.ROW.match(line.rstrip('\n')):
                    continue
                words = len(WORD.findall(HEX6.sub(' ', FUN_NAME.sub(' ', line))))
                if words == 0:
                    continue
                for a in addrs:
                    e = cited.setdefault(a, {'files': set(), 'role': False, 'strict': False})
                    e['files'].add(fname)
                    if words >= 3:
                        e['role'] = True
                    if a in subject_addrs(line):
                        e['strict'] = True
    return cited


def load_seed_info(out_dir):
    with open(os.path.join(out_dir, 'mfc', 'mfc_classes.json'), encoding='utf-8') as fh:
        sig = json.load(fh)
    return mfc_split.seed_list(sig)  # same seeds as mfc_split.main (P1.12 library rows included)


def build(out_dir):
    tsv = os.path.join(out_dir, 'functions.tsv')
    seeds, fns, calls = mfc_split.load_tsv(tsv)
    seed_info = load_seed_info(out_dir)
    valid = [(va, o) for va, o in seed_info if seeds.get(mfc_split.key(va), ('', ''))[1] == mfc_split.key(va)]
    part, mfc, shared, game, other = mfc_split.classify(valid, fns, calls, use_clusters=True)
    names = {a: n for a, (n, _) in fns.items()}
    thunk = {a for a, (_, t) in fns.items() if t}
    cited = notes_index(names)
    lib_codes = library_codes.library_codes()

    library = set()
    buckets = {}
    for a in fns:
        n = names[a]
        if a in thunk:
            b = 'thunk'
        elif a in lib_codes:
            b = 'library_notes'  # P1.12: named CRT/MFC/OLE by a notes row or library-codes TSV
        elif a in mfc or a in shared:
            b = 'library_mfc'
        elif CRT_NAME.match(n):
            b = 'library_crt'
        elif a in cited and cited[a]['role']:
            b = 'game_explained'
        elif a in cited:
            b = 'game_mentioned_only'
        else:
            b = 'game_unexplained'
        buckets[a] = b
        if b.startswith('library'):
            library.add(a)

    # clusters: connected components of the undirected call graph restricted to unexplained game code
    unexp = {a for a, b in buckets.items() if b == 'game_unexplained'}
    adj = {a: set() for a in unexp}
    for x, y in calls:
        if x in unexp and y in unexp:
            adj[x].add(y)
            adj[y].add(x)
    cluster = {}
    cid = 0
    for a in sorted(unexp, key=lambda s: int(s, 16)):
        if a in cluster:
            continue
        cid += 1
        stack = [a]
        cluster[a] = cid
        while stack:
            n = stack.pop()
            for m in adj[n]:
                if m not in cluster:
                    cluster[m] = cid
                    stack.append(m)
    sizes = {}
    for a, c in cluster.items():
        sizes[c] = sizes.get(c, 0) + 1

    counts = {}
    for b in buckets.values():
        counts[b] = counts.get(b, 0) + 1
    summary = {
        'functions': len(fns),
        'thunks': counts.get('thunk', 0),
        'library_mfc': counts.get('library_mfc', 0),
        'library_crt': counts.get('library_crt', 0),
        'library_notes': counts.get('library_notes', 0),
        'library_total': counts.get('library_mfc', 0) + counts.get('library_crt', 0) + counts.get('library_notes', 0),
        'game_explained': counts.get('game_explained', 0),
        'game_explained_strict': sum(1 for a, b in buckets.items()
                                     if b == 'game_explained' and cited[a]['strict']),
        'game_mentioned_only': counts.get('game_mentioned_only', 0),
        'game_unexplained': counts.get('game_unexplained', 0),
        'unexplained_clusters': len(sizes),
        'cluster_sizes_top10': sorted(sizes.values(), reverse=True)[:10],
        'mfc_partition': part,
        'calls_edges': len(calls),
        'notes_cited_addresses': len(cited),
        'notes_cited_in_functions': sum(1 for a in cited if a in fns),
        'cited_not_function_start': sum(1 for a in cited if a not in fns),
    }
    return summary, buckets, cluster, sizes, calls, names, cited, fns


def write_outputs(out_dir, summary, buckets, cluster, sizes, calls, names, cited):
    cdir = os.path.join(out_dir, 'coverage')
    os.makedirs(cdir, exist_ok=True)
    with open(os.path.join(cdir, 'summary.json'), 'w', encoding='utf-8') as fh:
        json.dump(summary, fh, indent=2, sort_keys=True)
        fh.write('\n')
    callers = {}
    for x, y in calls:
        callers.setdefault(y, set()).add(x)
    rows = []
    for a, b in buckets.items():
        if b == 'game_unexplained':
            rows.append((cluster[a], sizes[cluster[a]], a, names[a], len(callers.get(a, ()))))
    rows.sort(key=lambda r: (-r[1], r[0], int(r[2], 16)))
    with open(os.path.join(cdir, 'unexplained.tsv'), 'w', encoding='utf-8') as fh:
        fh.write('cluster\tcluster_size\taddress\tname\tdirect_callers\n')
        for r in rows:
            fh.write('%d\t%d\t%s\t%s\t%d\n' % r)
    # per cluster: lowest address, and the notes files of the explained functions it touches
    # (direct callers and callees), most frequent first; this names the area of each cluster
    members = {}
    for a, b in buckets.items():
        if b == 'game_unexplained':
            members.setdefault(cluster[a], []).append(a)
    neigh = {}
    for x, y in calls:
        for u, v in ((x, y), (y, x)):
            if u in cluster and buckets.get(v) in ('game_explained', 'game_mentioned_only'):
                for f in cited.get(v, {}).get('files', ()):
                    neigh.setdefault(cluster[u], {}).setdefault(f, set()).add(v)
    with open(os.path.join(cdir, 'clusters.tsv'), 'w', encoding='utf-8') as fh:
        fh.write('cluster\tsize\tlowest_address\tnotes_neighbours\n')
        for c in sorted(members, key=lambda c: (-len(members[c]), c)):
            ms = sorted(members[c], key=lambda s: int(s, 16))
            nb = sorted(neigh.get(c, {}).items(), key=lambda kv: (-len(kv[1]), kv[0]))[:4]
            fh.write('%d\t%d\t%s\t%s\n' % (c, len(ms), ms[0],
                     ' '.join('%s(%d)' % (f, len(v)) for f, v in nb)))
    return cdir


def record(summary):
    """Write tracker/coverage.json: the numbers shown beside the task count (no game data)."""
    game = summary['game_explained'] + summary['game_mentioned_only'] + summary['game_unexplained']
    commit = subprocess.run(['git', '-C', ROOT, 'rev-parse', '--short', 'HEAD'], capture_output=True,
                            text=True).stdout.strip()
    data = {'game_functions': game, 'explained': summary['game_explained'],
            'explained_strict': summary['game_explained_strict'], 'commit': commit,
            'date': datetime.date.today().isoformat()}
    with open(RECORD, 'w', encoding='utf-8') as fh:
        json.dump(data, fh, indent=1)
        fh.write('\n')
    print('written', RECORD)


def selfcheck(out_dir):
    summary, buckets, cluster, sizes, calls, names, cited, fns = build(out_dir)
    fails = []

    def check(cond, msg):
        if not cond:
            fails.append(msg)

    s = summary
    check(sum(1 for _ in fns) == s['functions'], 'function count')
    total = s['thunks'] + s['library_total'] + s['game_explained'] + s['game_mentioned_only'] + s['game_unexplained']
    check(total == s['functions'], 'buckets sum to functions (%d != %d)' % (total, s['functions']))
    # second, independent count straight from the buckets dict
    again = {}
    for b in buckets.values():
        again[b] = again.get(b, 0) + 1
    check(again.get('game_unexplained', 0) == s['game_unexplained'], 'unexplained count (second count)')
    check(sum(sizes.values()) == s['game_unexplained'], 'cluster sizes sum to unexplained count')
    check(s['mfc_partition']['mfc'] + s['mfc_partition']['shared_mfc_callees'] + s['mfc_partition']['game']
          + s['mfc_partition']['other'] == s['functions'], 'mfc partition sums to functions')
    check(0 < s['game_explained_strict'] <= s['game_explained'], 'strict count is a subset of explained')
    check(subject_addrs('- `FUN_00401540` (0x401540): terrain height lookup') == {'0x401540'}, 'strict: subject')
    check(subject_addrs('| 0x4241f0 | fire builds the arguments |') == {'0x4241f0'}, 'strict: table row')
    check(not subject_addrs('- the caller of this is 0x4241f0 in the loop'), 'strict: passing mention')
    check(not subject_addrs('- 0x4241f0: purpose unknown, called once'), 'strict: hedged line')
    # spot checks against addresses the notes state in prose
    check(buckets.get('0x44e850') in ('game_explained', 'game_mentioned_only'), '0x44e850 (P4.3d gravity) is explained')
    # P4.4c: Ghidra has no function at 0x4063c0 (the radial height writer), so it must not be a function here
    check('0x4063c0' not in fns, '0x4063c0 is not a function start (notes/P4.4c-height-writer.md)')
    check(s['notes_cited_addresses'] - s['notes_cited_in_functions'] == s['cited_not_function_start'],
          'cited addresses that are not function starts')
    check(buckets.get('0x4b9fd8') in ('game_explained', 'game_mentioned_only', 'game_unexplained'),
          'entry point exists as a function')
    check(all(names[a] for a in fns), 'every function has a name')
    if fails:
        print('SELFCHECK FAIL:\n  ' + '\n  '.join(fails))
        return 1
    print('selfcheck ok: %d functions, %d library, %d game explained, %d mentioned only, %d unexplained in %d clusters'
          % (s['functions'], s['library_total'], s['game_explained'], s['game_mentioned_only'],
             s['game_unexplained'], s['unexplained_clusters']))
    return 0


def ensure_export(out_dir):
    """If the mfc_split.py export is missing, run it (Ghidra headless, about 5 minutes) on the local exe."""
    if os.path.exists(os.path.join(out_dir, 'functions.tsv')) and os.path.exists(
            os.path.join(out_dir, 'mfc', 'mfc_classes.json')):
        return
    exe = os.path.join(ROOT, 'extracted', 'exe', 'Ballerburg.exe')
    if not os.path.exists(exe):
        sys.exit('no export in %s and no media at %s' % (out_dir, exe))
    subprocess.check_call([sys.executable, '-I', os.path.join(HERE, 'mfc_split.py'), exe, '--out', out_dir],
                          stdout=subprocess.DEVNULL)


def main(argv):
    if '--selfcheck' in argv:
        default = os.path.join(ROOT, 'extracted_out', 'mfc-split-selfcheck')
        if '/.' in ROOT:  # Ghidra refuses project paths with a dot directory (git worktrees under .claude/)
            default = '/var/tmp/ballerburg-coverage-selfcheck'
        out_dir = os.path.abspath(arg_value(argv, '--out', default))
        ensure_export(out_dir)
        return selfcheck(out_dir)
    out_dir = os.path.abspath(arg_value(argv, '--out', os.path.join(ROOT, 'extracted_out', 'mfc-split')))
    summary, buckets, cluster, sizes, calls, names, cited, fns = build(out_dir)
    cdir = write_outputs(out_dir, summary, buckets, cluster, sizes, calls, names, cited)
    print(json.dumps({k: v for k, v in summary.items() if k != 'mfc_partition'}, indent=2, sort_keys=True))
    if '--record' in argv:
        record(summary)
    print('written to', cdir)
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
