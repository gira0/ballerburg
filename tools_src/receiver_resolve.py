"""P1.4k. Feed the receiver classes of P1.4e to P1.4i into the call resolver (P1.4d) and re-split.

Input: the export of tools_src/mfc_receivers.py (extracted_out/mfc-receivers/: receivers.tsv,
imports.tsv, edges.tsv, functions.tsv), which P1.4e to P1.4i produced from the local exe.
Each receivers.tsv row says: the indirect call at `site` (in `function`) dispatches through
vtable `table` at slot `index` to `target`, for one receiver class (`class`, from MSVC RTTI).

Resolution rules (conservative, a site is never guessed):
- register sites that call a cached import (imports.tsv) are resolved to that import (P1.4e).
- a receiver site whose contexts all give one target is RESOLVED: edge function -> target.
- a receiver site whose contexts give several targets is BOUNDED: edges to each candidate only.
- every other indirect site stays UNRESOLVED.

Output: extracted_out/receiver-resolve/split.json and vtables.tsv (vtable VA -> RTTI class
for every vtable that a receiver row names). Nothing from the game is embedded in the repo.

Usage:
  python3 -I tools_src/receiver_resolve.py [--export DIR] [--out DIR]
  python3 -I tools_src/receiver_resolve.py --selfcheck   (needs the export of mfc_receivers.py)
"""
import argparse
import json
import os
import sys
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(HERE))
import mfc_indirect as indirect  # noqa: E402
import mfc_split as split  # noqa: E402

EXPORT = ROOT / 'extracted_out' / 'mfc-receivers'
OUT = ROOT / 'extracted_out' / 'receiver-resolve'


def read_receivers(path):
    rows = []
    with open(path, encoding='utf-8') as fh:
        next(fh)  # header
        for line in fh:
            p = line.rstrip('\n').split('\t')
            # graph edges use the '0x%x' string keys of mfc_split.key, sites are ints
            rows.append({'site': int(p[0], 16), 'fn': '0x%x' % int(p[2], 16),
                         'table': int(p[3], 16), 'index': int(p[4]),
                         'target': '0x%x' % int(p[5], 16), 'class': p[9]})
    return rows


def read_imports(path):
    out = set()
    with open(path, encoding='utf-8') as fh:
        for line in fh:
            out.add(int(line.split('\t')[0], 16))
    return out


def analyse(export, out):
    seeds, fns, direct = split.load_tsv(export / 'functions.tsv')
    data = json.loads((export / 'mfc_classes.json').read_text())
    edges, icalls, sites, local, vtables = indirect.load_edges(export / 'edges.tsv')
    valid = [(s['va'], s['owners']) for s in data['seeds']
             if seeds.get(s['va'], (None, None))[1] == s['va']]

    indirect_sites = {int(site, 16) for site, _, kind, _ in sites if kind in ('reg', 'mem')}
    import_sites = read_imports(export / 'imports.tsv')
    rows = read_receivers(export / 'receivers.tsv')

    targets = defaultdict(set)  # site -> candidate targets over all receiver contexts
    fn_of = {}
    classes = defaultdict(set)  # site -> classes seen
    for r in rows:
        targets[r['site']].add(r['target'])
        fn_of[r['site']] = r['fn']
        classes[r['site']].add(r['class'])

    exact = {s: (fn_of[s], next(iter(t))) for s, t in targets.items() if len(t) == 1}
    bounded = {s: (fn_of[s], sorted(t)) for s, t in targets.items() if len(t) > 1}
    # vtable_class_names: the class of a table is the same in every row
    # a site is "receiver-typed" only if it is an indirect call of the export and not an import
    typed = {s for s in targets if s in indirect_sites and s not in import_sites}
    exact = {s: v for s, v in exact.items() if s in typed}
    bounded = {s: v for s, v in bounded.items() if s in typed}
    # the call-site function of each site comes from the receiver row
    still = indirect_sites - import_sites - set(targets)

    exact_edges = [(fn, t) for fn, t in exact.values()]
    bounded_edges = [(fn, t) for fn, ts in bounded.values() for t in ts]
    proven = direct + [(a, b) for a, b, _ in edges] + [(a, b) for a, b, _, _ in local]

    base = split.classify(valid, fns, direct + [(a, b) for a, b, _ in edges])[0]
    part, *_ = split.classify(valid, fns, proven + exact_edges)
    bound_part, *_ = split.classify(valid, fns, proven + exact_edges + bounded_edges)

    vt_names = {}
    for r in rows:
        vt_names[r['table']] = r['class']  # table is an int here

    res = {
        'indirect_sites': len(indirect_sites),
        'import_resolved': len(import_sites & indirect_sites),
        'receiver_exact': len(exact),
        'receiver_bounded': len(bounded),
        'bounded_candidate_edges': len(bounded_edges),
        'unresolved': len(indirect_sites - import_sites - set(exact) - set(bounded)),
        'typed_sites_with_classes': {hex(s): sorted(c) for s, c in classes.items() if s in typed},
        'vtable_classes': {hex(v): c for v, c in sorted(vt_names.items())},
        'baseline_partition': base,
        'exact_partition': part,
        'bounded_partition': bound_part,
    }
    out.mkdir(parents=True, exist_ok=True)
    (out / 'split.json').write_text(json.dumps(res, indent=2, sort_keys=True, default=str) + '\n')
    with open(out / 'vtables.tsv', 'w', encoding='utf-8') as fh:
        print('vtable\tclass', file=fh)
        for v, c in sorted(vt_names.items()):
            print(hex(v), c, sep='\t', file=fh)
    return res


def selfcheck():
    if not (EXPORT / 'receivers.tsv').exists():
        sys.exit('run tools_src/mfc_receivers.py first (writes %s)' % EXPORT)
    res = analyse(EXPORT, OUT)
    print(json.dumps({k: v for k, v in res.items() if k != 'typed_sites_with_classes'},
                     indent=2, sort_keys=True, default=str))
    assert res['indirect_sites'] == 1554, res['indirect_sites']
    assert res['import_resolved'] == 261, res['import_resolved']
    assert res['receiver_exact'] == 16 and res['receiver_bounded'] == 4, res
    assert res['bounded_candidate_edges'] == 11, res['bounded_candidate_edges']
    assert res['unresolved'] == 1273, res['unresolved']
    assert res['indirect_sites'] - res['import_resolved'] - res['receiver_exact'] \
        - res['receiver_bounded'] == res['unresolved']
    p = res['exact_partition']
    assert p['functions'] == 3764
    assert p['mfc'] + p['shared_mfc_callees'] + p['game'] + p['other'] == p['functions']
    assert res['vtable_classes']['0x4efd74'] == 'COleControlContainer'
    assert res['vtable_classes']['0x4ef438'] == 'CListBox'
    print('selfcheck ok')


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--export', default=str(EXPORT))
    ap.add_argument('--out', default=str(OUT))
    ap.add_argument('--selfcheck', action='store_true')
    a = ap.parse_args()
    if a.selfcheck:
        selfcheck()
    else:
        res = analyse(Path(a.export), Path(a.out))
        print(json.dumps({k: v for k, v in res.items() if k != 'typed_sites_with_classes'},
                         indent=2, sort_keys=True, default=str))


if __name__ == '__main__':
    main()
