"""P1.4c, P1.4d. Why the receiver tracker (P1.4e to P1.4k) leaves most indirect call sites open.

Reads the export of tools_src/mfc_receivers.py (extracted_out/mfc-receivers/: flow.tsv, receivers.tsv,
imports.tsv) and classifies every indirect call site that is still unresolved: a `call [reg+disp]`
or `call reg` that is neither a receiver row (resolved, P1.4k) nor a cached import (P1.4e).

For each site it looks at the block of the call and finds the instruction that last wrote the
called register (the producer), then reports one class per site:

  field-load   the register came from a memory operand, e.g. mov eax,[ecx+52] (object held in a field)
  ret-of-call  the register is EAX written by a CALL in the same block (return value)
  live-in      no writer in the same block: the value comes from an earlier block (cross-block)
  other        any other op (lea, mov from register, pop, shl, ...)

Nothing from the game is written to the repo; output goes to extracted_out/receiver-gaps/ (gitignored).

Usage:
  python3 -I tools_src/receiver_gaps.py [--out DIR]
  python3 -I tools_src/receiver_gaps.py --selfcheck   (needs the export of mfc_receivers.py)
"""
import argparse
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(HERE))
import mfc_receivers as R  # noqa: E402

EXPORT = ROOT / 'extracted_out' / 'mfc-receivers'
OUT = ROOT / 'extracted_out' / 'receiver-gaps'


def keys(path, header):
    with open(path, encoding='utf-8') as fh:
        if header:
            next(fh)
        return {int(line.split('\t')[0], 16) for line in fh if line.strip()}


def is_abs_import_call(pc):
    """call dword ptr [abs32] (ff 15) is a call through an IAT slot: an import, not a receiver."""
    from pe_imports import PE
    pe = PE(R.EXE.read_bytes())
    off = pe.rva_to_off(pc - pe.image_base)
    return pe.d[off:off + 2] == b'\xff\x15'


def producer(block, i, base):
    """The instruction before index i that last wrote `base` in this block."""
    for pc, op, dst, src, writes in reversed(block[:i]):
        if base in writes or (op == 'POP' and dst == base):
            if op == 'CALL':
                return 'ret-of-call' if base == 'EAX' else 'other'
            if op == 'MOV' and src.startswith('@'):
                return 'field-load'
            return 'other'
    return 'live-in'


def analyse(export, out):
    blocks = defaultdict(list)
    with open(export / 'flow.tsv', encoding='utf-8') as fh:
        cur = None
        for line in fh:
            fn, pc, start, op, dst, src, writes = line.rstrip('\n').split('\t')
            if start == '1':
                cur = []
                blocks[int(fn, 16)].append(cur)
            cur.append((int(pc, 16), op, dst, src, writes.split(',')))
    receivers = keys(export / 'receivers.tsv', header=True)
    imports = keys(export / 'imports.tsv', header=False)
    sites = Counter()
    where = {}
    for fn, body in blocks.items():
        for block in body:
            for i, (pc, op, dst, src, writes) in enumerate(block):
                if op != 'CALL' or dst.startswith('#') or pc in receivers or pc in imports:
                    continue
                if dst == '@?':
                    if is_abs_import_call(pc):
                        key = 'import-ff15'
                    else:
                        key = 'mem:unparsed'
                elif dst.startswith('@'):
                    key = 'mem:' + producer(block, i, dst[1:].split(':')[0])
                else:
                    key = 'reg:' + producer(block, i, dst)
                sites[key] += 1
                where.setdefault(key, (hex(fn), hex(pc)))
    report = {
        'unresolved_non_import': sum(v for k, v in sites.items() if k != 'import-ff15'),
        'import_ff15_skipped': sites.get('import-ff15', 0),
        'by_kind': {k: v for k, v in sites.most_common() if k != 'import-ff15'},
        'first_example': {k: where[k] for k in sites if k != 'import-ff15'},
    }
    out.mkdir(parents=True, exist_ok=True)
    (out / 'gaps.json').write_text(json.dumps(report, indent=2, sort_keys=True) + '\n')
    return report


def selfcheck():
    if not (EXPORT / 'receivers.tsv').exists():
        sys.exit('run tools_src/mfc_receivers.py first (writes %s)' % EXPORT)
    r = analyse(EXPORT, OUT)
    print(json.dumps(r, indent=2, sort_keys=True))
    # 1554 indirect sites = 2037 import sites excluded here, 261 cached imports, 16+4 receiver sites
    assert r['unresolved_non_import'] == 1273, r['unresolved_non_import']
    k = r['by_kind']
    assert k['mem:field-load'] == 753, k
    assert k['reg:live-in'] == 477, k
    assert k['mem:live-in'] == 38, k
    assert sum(k.values()) == 1273
    assert r['import_ff15_skipped'] == 2037, r['import_ff15_skipped']
    print('selfcheck ok')


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--out', default=str(OUT))
    ap.add_argument('--selfcheck', action='store_true')
    a = ap.parse_args()
    if a.selfcheck:
        selfcheck()
    else:
        print(json.dumps(analyse(EXPORT, Path(a.out)), indent=2, sort_keys=True))


if __name__ == '__main__':
    main()
