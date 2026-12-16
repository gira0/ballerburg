# P1.4c: resolve the indirect calls that P1.4b's direct call graph misses, then re-run the
# game / MFC / other split of tools_src/mfc_split.py with the extra edges.
# Extra edges (tools_src/ghidra/ExportIndirectEdges.java): code that refers to a data table
# whose dwords are function entries (vtables, function pointer tables) gets an edge to each
# slot. Computed call sites are counted: through an import slot (target known: an import),
# through a register or a vtable slot (target not known, reported, not guessed).
# Output goes to extracted_out/ (gitignored). Needs the Ghidra install from scripts/rea-mcp.sh.
# Usage: python3 -I tools_src/mfc_indirect.py [<Ballerburg.exe>] [--out DIR] [--reuse] [--selfcheck]
#   --reuse   skip the Ghidra run and classify the TSV files already in --out
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)  # python -I does not put the script directory on sys.path
import mfc_split as ms  # noqa: E402  (reuses the classifier and the TSV reader of P1.4b)


def run_ghidra(exe, out_dir, seeds_txt, tsv, edges):
    headless = os.path.join(ms.ghidra_dir(), 'support', 'analyzeHeadless')
    proj = os.path.join(out_dir, 'ghidra-proj')
    subprocess.call(['rm', '-rf', proj])
    os.makedirs(proj)
    scripts = os.path.join(HERE, 'ghidra')
    cmd = [headless, proj, 'indirect', '-import', exe, '-scriptPath', scripts,
           '-postScript', 'CreateMfcFunctions.java', seeds_txt, tsv,
           '-postScript', 'ExportIndirectEdges.java', edges,
           '-deleteProject', '-overwrite']
    log = os.path.join(out_dir, 'ghidra.log')
    env = dict(os.environ)
    jdk = os.path.join(ROOT, 'tools', 'jdk')
    if os.path.isdir(jdk):
        env['JAVA_HOME'] = jdk
    with open(log, 'w') as fh:
        rc = subprocess.call(cmd, stdout=fh, stderr=subprocess.STDOUT, env=env)
    if rc != 0 or not os.path.exists(edges):
        sys.exit('ghidra headless failed (rc=%s), see %s' % (rc, log))


def load_edges(path):
    """Returns (table/addr edges, icall counts by kind, icall sites (site, from, kind, disp),
    resolved local edges (from, to, kind, site), vtables {base: [slot targets]})."""
    edges, icalls, sites, local, vtables = [], {'import': 0, 'reg': 0, 'mem': 0}, [], [], {}
    with open(path, encoding='utf-8') as fh:
        for line in fh:
            p = line.rstrip('\n').split('\t')
            if p[0] == 'edge':
                edges.append((ms.key(p[1]), ms.key(p[2]), p[3]))
            elif p[0] == 'icall':
                kind = p[3].split(' ')[0]
                icalls[kind] += 1
                disp = p[4] if len(p) > 4 else '-'
                sites.append((ms.key(p[1]), ms.key(p[2]), kind, disp))
            elif p[0] == 'vcall':
                local.append((ms.key(p[2]), ms.key(p[5]), 'vcall', ms.key(p[1])))
            elif p[0] == 'fcall':
                local.append((ms.key(p[2]), ms.key(p[3]), 'fcall', ms.key(p[1])))
            elif p[0] == 'vtable':
                vtables[ms.key(p[1])] = [ms.key(a) for a in p[2].split(',') if a]
    return edges, icalls, sites, local, vtables


def main(argv):
    if '--selfcheck' in argv:
        out_dir = os.path.join(ROOT, 'extracted_out', 'mfc-indirect-selfcheck')
    else:
        out_dir = ms.arg_value(argv, '--out', os.path.join(ROOT, 'extracted_out', 'mfc-indirect'))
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
    seed_info = [(s['va'], s['owners']) for s in sig['seeds']]
    seeds_txt = os.path.join(out_dir, 'seeds.txt')
    with open(seeds_txt, 'w') as fh:
        fh.write('\n'.join(va for va, _ in seed_info) + '\n')

    tsv = os.path.join(out_dir, 'functions.tsv')
    edges = os.path.join(out_dir, 'edges.tsv')
    if '--reuse' not in argv:
        run_ghidra(exe, out_dir, seeds_txt, tsv, edges)
    seeds, fns, calls = ms.load_tsv(tsv)
    edge_list, icalls, sites, local, vtables = load_edges(edges)
    kinds = {}
    for _, _, k in edge_list:
        kinds[k] = kinds.get(k, 0) + 1
    local_kinds = {}
    for _, _, k, _ in local:
        local_kinds[k] = local_kinds.get(k, 0) + 1
    resolved_sites = {site for _, _, _, site in local}
    # address-taken functions: the only functions an unknown (register or vtable) call can reach
    taken = {b for _, b, _ in edge_list}
    unresolved = [(fe, kind, disp) for site, fe, kind, disp in sites
                  if kind in ('reg', 'mem') and site not in resolved_sites]
    unknown_callers = sorted({fe for fe, _, _ in unresolved})
    all_taken = sorted(taken)
    conservative_edges = [(fe, t) for fe in unknown_callers for t in all_taken if t in fns]
    # slot candidates: a vtable call [X+4k] can only reach slot k of some vtable in the binary
    slot_edges = []
    for fe, kind, disp in unresolved:
        if kind == 'mem' and disp.lstrip('-').isdigit() and int(disp) % 4 == 0 and int(disp) >= 0:
            k = int(disp) // 4
            cands = {slots[k] for slots in vtables.values() if k < len(slots)}
            slot_edges.extend((fe, t) for t in sorted(cands) if t in fns)
        else:
            slot_edges.extend((fe, t) for t in all_taken if t in fns)

    valid = [(va, o) for va, o in seed_info if seeds.get(ms.key(va), ('', ''))[1] == ms.key(va)]
    base_part, _, _, _, _ = ms.classify(valid, fns, calls)
    # resolved: direct calls plus every edge the export could prove (tables, address operands)
    res_part, _, _, _, _ = ms.classify(valid, fns, calls + [(a, b) for a, b, _ in edge_list])
    proven = calls + [(a, b) for a, b, _ in edge_list] + [(a, b) for a, b, _, _ in local]
    # headline: proven edges plus the local vtable and register resolution of P1.4d
    part, mfc, shared, game, other = ms.classify(valid, fns, proven)
    # slot bound: unresolved vtable calls reach only the slot k of the vtables in the binary
    slot_part, _, _, _, _ = ms.classify(valid, fns, proven + slot_edges)
    # conservative: every unresolved call may reach every address-taken function
    cons_part, _, _, _, _ = ms.classify(valid, fns, proven + conservative_edges)

    summary = {
        'functions': len(fns),
        'direct_edges': len(calls),
        'extra_edges_by_kind': kinds,
        'local_resolved_by_kind': local_kinds,
        'vtables': len(vtables),
        'address_taken_functions': len(taken & set(fns)),
        'icall_sites': icalls,
        'unresolved_sites': {'reg': sum(1 for _, k, _ in unresolved if k == 'reg'),
                             'mem': sum(1 for _, k, _ in unresolved if k == 'mem')},
        'functions_with_unresolved_icall': len(unknown_callers),
        'slot_edges': len(slot_edges),
        'conservative_edges': len(conservative_edges),
        'baseline_partition': base_part,
        'resolved_partition': res_part,
        'partition': part,
        'slot_partition': slot_part,
        'conservative_partition': cons_part,
    }
    with open(os.path.join(out_dir, 'split-indirect.json'), 'w') as fh:
        json.dump(summary, fh, indent=2, sort_keys=True)
        fh.write('\n')
    print(json.dumps(summary, indent=2, sort_keys=True))
    return summary, fns, mfc, shared, game, other


def selfcheck():
    """Asserts the numbers of notes/P1.4d-resolve-vtable-calls.md (local exe, Ghidra 12.2)."""
    summary, fns, mfc, shared, game, other = main(
        [__file__] + [a for a in sys.argv[1:] if a != '--selfcheck'] + ['--selfcheck'])
    keys = ('partition', 'baseline_partition', 'resolved_partition', 'slot_partition',
            'conservative_partition')
    for k in keys:
        q = summary[k]
        assert q['functions'] == summary['functions']
        assert q['mfc'] + q['shared_mfc_callees'] + q['game'] + q['other'] == q['functions']
    # direct and table/addr edges as in P1.4c (notes/P1.4c-indirect-calls.md)
    assert summary['direct_edges'] == 7324, summary['direct_edges']
    assert summary['extra_edges_by_kind'] == {'addr': 7313, 'table': 2838}, summary['extra_edges_by_kind']
    assert summary['icall_sites'] == {'import': 2037, 'mem': 814, 'reg': 740}, summary['icall_sites']
    # P1.4d: the local resolver proves no call site in this binary (see the notes file)
    assert summary['local_resolved_by_kind'] == {}, summary['local_resolved_by_kind']
    assert summary['unresolved_sites'] == {'mem': 814, 'reg': 740}, summary['unresolved_sites']
    assert summary['vtables'] == 117, summary['vtables']
    assert summary['functions_with_unresolved_icall'] == 635
    assert summary['slot_edges'] == 2036504, summary['slot_edges']
    assert summary['conservative_edges'] == 1727200, summary['conservative_edges']
    r, p, c = summary['resolved_partition'], summary['partition'], summary['conservative_partition']
    s_ = summary['slot_partition']
    assert r == p, (r, p)
    assert r['mfc'] == 905 and r['shared_mfc_callees'] == 434 and r['game'] == 78 and r['other'] == 2347, r
    assert summary['baseline_partition']['game'] == 81 and summary['baseline_partition']['other'] == 2350
    assert c['mfc'] == 622 and c['game'] == 1 and c['other'] == 990 and c['shared_mfc_callees'] == 2151, c
    assert s_['mfc'] == 622 and s_['game'] == 1 and s_['other'] == 990 and s_['shared_mfc_callees'] == 2151, s_
    print('selfcheck ok')


if __name__ == '__main__':
    if '--selfcheck' in sys.argv:
        selfcheck()
    else:
        main(sys.argv)
