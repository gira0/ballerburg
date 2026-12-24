# P1.4b: create Ghidra functions at the MFC seed addresses, then split the code into
# MFC library, shared (MFC helpers also used by game code), game, and other.
# Steps: (1) mfc_signatures.py writes the seed list; (2) Ghidra headless runs
# tools_src/ghidra/CreateMfcFunctions.java (creates the missing functions, exports the function
# list and the direct call graph); (3) this file classifies the functions by call-graph evidence.
# Output goes to extracted_out/ (gitignored). Needs the Ghidra install from scripts/rea-mcp.sh.
# Usage: python3 -I tools_src/mfc_split.py [<Ballerburg.exe>] [--out DIR] [--reuse] [--selfcheck]
#   --reuse   skip the Ghidra run and classify the TSV already in --out
import json
import os
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
import library_codes  # noqa: E402  (rows named CRT/MFC/OLE in notes/ and docs/pr/*library-codes.tsv)
ENTRY = '0x4b9fd8'  # PE entry point (game start-up code, see notes/P1.1-strings.md)
GAME_ONLY_OWNERS = {'CNewTypeDlg'}  # kept for the plain split; really MFC, see notes/P1.11i-mfc-clusters.md
# P1.10g, P1.11i: library clusters that the call graph alone cannot place, because game code calls them (CRT) or
# they are reached through tables (EH, Ctl3d, MFC message maps and vtables). The linker keeps the objects of a library together, so each
# cluster is one address block: (first function, last function, anchors). An anchor is a function that
# must exist, with its Ghidra library name where it has one; a block with a missing anchor is not used.
# ENTRY lies in the CRT block (it is the CRT start-up code) but stays the root of the game closure.
LIB_CLUSTERS = {
    # locale, EH, lowio, stdio, heap, math, time, environment: _access to the setenv helpers
    'crt': (0x4b7e56, 0x4caf19, {
        '0x4b7e56': None, '0x4b7fcd': '__fclose_lk', '0x4b84a0': '__global_unwind2', '0x4b9124': '_malloc',
        '0x4beb80': '__CallSettingFrame@12', '0x4bf75a': '__fassign', '0x4ca68d': '__mbsnbicoll',
        '0x4caf19': None}),
    # MFC, first block: multimon helpers, control bars, OLE variants, dates and arrays, type library cache
    'mfc1': (0x4ac798, 0x4b7e51, {
        '0x4ac798': None, '0x4ac9c1': 'xMonitorFromWindow', '0x4b7a3b': 'CacheTypeInfo', '0x4b7e51': None}),
    # C++ standard library: throw helpers and exception classes of std::string
    'stl': (0x4cbb10, 0x4cbe5a, {'0x4cbb10': None, '0x4cbe0c': None, '0x4cbe5a': None}),
    # MFC, second block: WinMain wrapper, windows, dialogs, DDX, CDC, CArchive, documents, help mode, threads
    'mfc2': (0x4cf6b7, 0x4eb0b3, {
        '0x4cf6b7': None, '0x4cf7d6': 'operator=', '0x4eaed7': 'AfxPostQuitMessage', '0x4eaefa': '~CWinThread',
        '0x4eb0b3': None}),
    # static Ctl3d: window property helpers to the bitmap loader (class table at 0x4f3f10)
    'ctl3d': (0x4cbe70, 0x4cf520, {'0x4cbe70': None, '0x4cdb80': None, '0x4cf520': None}),
}
# The only functions in the game's address range that the blocks call: templates and inline functions whose one
# copy the linker kept in a game object (CString() and three std::string members).
CLUSTER_GAME_CALLEES = {'0x471240', '0x47e1f0', '0x47e6c0', '0x47e7f0'}
LIB_OWNERS = ['library-code']  # P1.12: a row that notes/ names CRT, MFC or OLE (library_codes.py)


def arg_value(argv, flag, default):
    return argv[argv.index(flag) + 1] if flag in argv else default


def ghidra_dir():
    return os.path.join(ROOT, 'tools', 'ghidra')


def run_ghidra(exe, out_dir, seeds_txt, tsv):
    headless = os.path.join(ghidra_dir(), 'support', 'analyzeHeadless')
    proj = os.path.join(out_dir, 'ghidra-proj')
    shutil.rmtree(proj, ignore_errors=True)
    os.makedirs(proj)
    cmd = [headless, proj, 'split', '-import', exe,
           '-scriptPath', os.path.join(HERE, 'ghidra'),
           '-postScript', 'CreateMfcFunctions.java', seeds_txt, tsv,
           '-deleteProject', '-overwrite']
    log = os.path.join(out_dir, 'ghidra.log')
    env = dict(os.environ)
    jdk = os.path.join(ROOT, 'tools', 'jdk')  # JDK 25 installed by scripts/rea-mcp.sh
    if os.path.isdir(jdk):
        env['JAVA_HOME'] = jdk
    with open(log, 'w') as fh:
        rc = subprocess.call(cmd, stdout=fh, stderr=subprocess.STDOUT, env=env)
    if rc != 0 or not os.path.exists(tsv):
        sys.exit('ghidra headless failed (rc=%s), see %s' % (rc, log))


def seed_list(sig):
    """(va, owners) for every MFC seed of mfc_signatures.py, plus P1.12 library rows: rows that notes/ or
    a library-codes TSV name CRT, MFC or OLE (library_codes.py). Used by mfc_split and coverage_audit."""
    seed_info = [(s['va'], s['owners']) for s in sig['seeds']]
    have = {v for v, _ in seed_info}
    lib_rows = sorted(library_codes.library_codes(), key=lambda a: int(a, 16))
    return seed_info + [(a, LIB_OWNERS) for a in lib_rows if a not in have]


def library_row_effects(sig, seeds):
    """What the library rows (P1.12) add to the 625 MFC seeds: (rows on an MFC seed, rows that made a function).
    A row on a seed address is the same function named twice, so it adds no seed. A row whose function Ghidra did
    not find by itself adds one function to the export (seeds: the seed lines of load_tsv, MFC seeds run first)."""
    mfc_seeds = {s['va'] for s in sig['seeds']}
    rows = library_codes.library_codes()
    on_seed = sorted(a for a in rows if a in mfc_seeds)
    made = sorted(a for a in rows if a not in mfc_seeds
                  and seeds.get(key(a), ('', ''))[0] in ('created', 'disasm-created'))
    return on_seed, made


def follows_code_end(exe, va):
    """True when the bytes before va end a function: ret, ret imm16, int3/nop padding or a jmp. Ghidra makes a
    function at any address it is given, also in the middle of one, so a wrong notes row would pass without this.
    Image base 0x400000; .text has file offset == RVA in this exe."""
    with open(exe, 'rb') as fh:
        fh.seek(va - 0x400000 - 5)
        b = fh.read(5)
    return b[4] in (0xc3, 0xcc, 0x90) or b[2] == 0xc2 or b[0] == 0xe9 or b[3] == 0xeb


def key(a):
    """Ghidra prints addresses as 00401000; the JSON uses 0x401000. One form for both."""
    try:
        return '0x%x' % int(a.replace('0x', ''), 16) if a else ''
    except ValueError:  # EXTERNAL:xxxx (import thunk target), kept as is
        return a


def load_tsv(path):
    seeds, fns, calls = {}, {}, []
    with open(path, encoding='utf-8') as fh:
        for line in fh:
            p = line.rstrip('\n').split('\t')
            if p[0] == 'seed':
                seeds[key(p[1])] = (p[2], key(p[3]))  # va -> (status, entry or '')
            elif p[0] == 'fn':
                fns[key(p[1])] = (p[2], p[3] == '1')
            elif p[0] == 'call':
                calls.append((key(p[1]), key(p[2])))
    return seeds, fns, calls


def closure(start, succ):
    seen = set(start)
    stack = list(start)
    while stack:
        n = stack.pop()
        for m in succ.get(n, ()):
            if m not in seen:
                seen.add(m)
                stack.append(m)
    return seen


def cluster_functions(fns):
    """{cluster name: set of function addresses} for the LIB_CLUSTERS blocks whose anchors all match."""
    found = {}
    for name, (first, last, anchors) in LIB_CLUSTERS.items():
        if all(a in fns and (n is None or fns[a][0] == n) for a, n in anchors.items()):
            found[name] = {a for a in fns if a.startswith('0x') and first <= int(a, 16) <= last} - {ENTRY}
        else:
            found[name] = set()
    return found


def classify(seed_info, fns, calls, use_clusters=False):
    """seed_info: list of (va, owners). Returns (partition dict, per-seed status list).
    use_clusters: also count the LIB_CLUSTERS blocks as library (mfc_split and coverage_audit). The
    indirect-call tools compare plain call-graph splits with each other and leave it off."""
    succ, pred = {}, {}
    for a, b in calls:
        succ.setdefault(a, set()).add(b)
        pred.setdefault(b, set()).add(a)

    mfc_seed_entries, game_seed_entries, lib_entries = set(), set(), set()
    for va, owners in seed_info:
        if va not in fns:
            continue
        if list(owners) == LIB_OWNERS:
            lib_entries.add(va)  # named CRT/MFC/OLE by a notes row: library, but not a seed for the closure
        elif set(owners) <= GAME_ONLY_OWNERS:
            game_seed_entries.add(va)
        else:
            mfc_seed_entries.add(va)

    # fixed point: a function is MFC library if it is an MFC seed, or it has direct callers and
    # all of them are MFC library (so game code never calls it directly)
    mfc = set(mfc_seed_entries)
    changed = True
    while changed:
        changed = False
        for f in fns:
            if f in mfc or f in game_seed_entries or f not in pred:
                continue
            if pred[f] <= mfc:
                mfc.add(f)
                changed = True

    in_image = set(fns)  # external import thunks are not counted
    # the closure starts from the MFC seeds only, so library rows and clusters add their own functions and nothing more
    reach_mfc = closure(mfc, succ) & in_image
    clusters = cluster_functions(fns) if use_clusters else {}
    mfc = mfc | (lib_entries & in_image) | set().union(*clusters.values())
    shared = reach_mfc - mfc
    game_roots = {ENTRY} | game_seed_entries
    reach_game = closure([r for r in game_roots if r in fns], succ) & in_image
    game = reach_game - mfc - shared
    other = set(fns) - mfc - shared - game
    part = {
        'functions': len(fns),
        'mfc_seed_functions': len(mfc_seed_entries),
        'game_seed_functions': len(game_seed_entries),
        'library_row_functions': len(lib_entries & in_image),
        'cluster_functions': {name: len(members) for name, members in clusters.items()},
        'mfc': len(mfc),
        'shared_mfc_callees': len(shared),
        'game': len(game),
        'other': len(other),
    }
    assert part['mfc'] + part['shared_mfc_callees'] + part['game'] + part['other'] == part['functions']
    return part, mfc, shared, game, other


def main(argv):
    if '--selfcheck' in argv:
        out_dir = os.path.join(ROOT, 'extracted_out', 'mfc-split-selfcheck')
    else:
        out_dir = arg_value(argv, '--out', os.path.join(ROOT, 'extracted_out', 'mfc-split'))
    out_dir = os.path.abspath(out_dir)
    os.makedirs(out_dir, exist_ok=True)
    exe = next((a for a in argv[1:] if a.lower().endswith('.exe')),
               os.path.join(ROOT, 'extracted', 'exe', 'Ballerburg.exe'))
    exe = os.path.abspath(exe)

    sig_dir = os.path.join(out_dir, 'mfc')
    subprocess.check_call([sys.executable, '-I', os.path.join(HERE, 'mfc_signatures.py'), exe,
                           '--out', sig_dir], stdout=subprocess.DEVNULL)
    with open(os.path.join(sig_dir, 'mfc_classes.json')) as fh:
        sig = json.load(fh)
    seed_info = seed_list(sig)
    seeds_txt = os.path.join(out_dir, 'seeds.txt')
    with open(seeds_txt, 'w') as fh:
        fh.write('\n'.join(va for va, _ in seed_info) + '\n')

    tsv = os.path.join(out_dir, 'functions.tsv')
    if '--reuse' not in argv:
        run_ghidra(exe, out_dir, seeds_txt, tsv)
    seeds, fns, calls = load_tsv(tsv)

    status_count = {}
    for va, _ in seed_info:
        st = seeds.get(key(va), ('missing', ''))[0]
        status_count[st] = status_count.get(st, 0) + 1
    created = sum(v for k, v in status_count.items() if k in ('created', 'disasm-created'))

    # the seed function must be a function start after Ghidra ran
    valid = [(va, o) for va, o in seed_info if seeds.get(key(va), ('', ''))[1] == key(va)]
    part, mfc, shared, game, other = classify(valid, fns, calls, use_clusters=True)

    on_seed, made = library_row_effects(sig, seeds)
    summary = {
        'seeds': len(seed_info),
        'library_rows_on_mfc_seeds': on_seed,
        'library_rows_created': made,
        'seed_status': status_count,
        'seeds_created': created,
        'seed_function_starts': len(valid),
        'partition': part,
    }
    with open(os.path.join(out_dir, 'split.json'), 'w') as fh:
        json.dump(summary, fh, indent=2, sort_keys=True)
        fh.write('\n')
    print(json.dumps(summary, indent=2, sort_keys=True))
    return summary, seeds, fns, mfc, shared, game, other


def selfcheck():
    """Asserts the numbers in notes/P1.4b-mfc-functions-split.md (MFC seeds) and notes/P1.12-library-codes.md
    (library rows from notes/ and docs/pr, local exe, Ghidra 12.2), notes/P1.10g-library-clusters.md and notes/P1.11i-mfc-clusters.md (clusters)."""
    summary, seeds, fns, mfc, shared, game, other = main(
        [__file__] + [a for a in sys.argv[1:] if a != '--selfcheck'] + ['--selfcheck'])
    p = summary['partition']
    # The library rows grow with the notes, so their number is read from library_codes, not hard-coded.
    rows = len(library_codes.library_codes())
    # Two effects of new rows are counted too (notes/P1.12a-selfcheck-counts.md): a row on an MFC seed address adds no seed, and a
    # row whose function Ghidra did not find adds one function. The fixed numbers are those of the 625 MFC seeds alone.
    on_seed, made = summary['library_rows_on_mfc_seeds'], summary['library_rows_created']
    n = summary['seeds']
    assert n == 625 + rows - len(on_seed), (n, rows, on_seed)  # 625 MFC seeds + library rows (P1.12)
    assert summary['seed_status'].get('failed', 0) == 0, summary['seed_status']
    assert sum(summary['seed_status'].values()) == n, summary['seed_status']
    assert summary['seed_function_starts'] == n
    assert p['mfc_seed_functions'] == 622 and p['game_seed_functions'] == 3, p
    assert p['library_row_functions'] == rows - len(on_seed), p['library_row_functions']
    assert p['functions'] == 3764 + len(made), (p['functions'], made)
    exe = os.path.join(ROOT, 'extracted', 'exe', 'Ballerburg.exe')
    inside = [a for a in made if not follows_code_end(exe, int(a, 16))]
    assert not inside, 'library rows in notes/ that are not a function start: %s' % inside
    assert p['mfc'] + p['shared_mfc_callees'] + p['game'] + p['other'] == p['functions']
    # P1.10g, P1.11i: block sizes, and the evidence that the blocks are library: they call nothing outside the
    # blocks except import thunks and the four CLUSTER_GAME_CALLEES.
    sizes = {'crt': 450, 'ctl3d': 45, 'mfc1': 509, 'stl': 15, 'mfc2': 1257}
    for name, (first, last, _) in LIB_CLUSTERS.items():
        sizes[name] += sum(first <= int(a, 16) <= last for a in made)
    assert p['cluster_functions'] == sizes, (p['cluster_functions'], made)
    blocks = set().union(*cluster_functions(fns).values())
    calls = load_tsv(os.path.join(ROOT, 'extracted_out', 'mfc-split-selfcheck', 'functions.tsv'))[2]
    out = {b for a, b in calls if a in blocks and b not in blocks and b in fns and not fns[b][1]}
    assert out == CLUSTER_GAME_CALLEES, sorted(out)
    assert blocks <= mfc and ENTRY in game, 'cluster functions are library, the entry point is not'
    # three accessor stubs that had no procedure before P1.4b (notes/P1.5-mfc-classes.md)
    for va in ('0x49ed40', '0x4e28ca', '0x4e3330'):
        assert va in fns and fns[va][0] != '', va
    print('selfcheck ok')


if __name__ == '__main__':
    if '--selfcheck' in sys.argv:
        selfcheck()
    else:
        main(sys.argv)
