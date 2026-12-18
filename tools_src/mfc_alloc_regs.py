"""P1.4g. Follow the result of the operator new candidate through register copies.

Input: the P1.4e/P1.4f export extracted_out/mfc-receivers/flow.tsv (run
python3 -I tools_src/mfc_receivers.py first). Output: extracted_out/mfc-alloc-regs/.

For every direct call to the allocator (FUN_004d2b3f) the pointer in EAX is
followed through register-to-register copies, through callee-saved registers
across calls, and into [reg+0] stores. A store of an immediate vtable
(#4e...) at offset 0 of a tracked register types the object. Passing a tracked
register as ECX to a call is recorded as a receiver hand-over.

Limits (stated in the notes): the scan is linear in address order within one
function, it does not follow jumps, and it does not track values through
memory (stack or field slots). It stops at RET and unconditional JMP.

Run python3 -I tools_src/mfc_alloc_regs.py [--selfcheck] from the checkout.
"""
import argparse
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
FLOW = ROOT / 'extracted_out' / 'mfc-receivers' / 'flow.tsv'
OUT = ROOT / 'extracted_out' / 'mfc-alloc-regs'
ALLOC = '#004d2b3f'
WINDOW = 60
REGS = {'EAX', 'EBX', 'ECX', 'EDX', 'ESI', 'EDI', 'EBP', 'ESP'}
CALLEE_SAVED = {'EBX', 'ESI', 'EDI', 'EBP'}
NO_DST = {'CMP', 'TEST', 'PUSH', 'CALL', 'JMP', 'RET', 'NOP', 'JZ', 'JNZ', 'JE', 'JNE',
          'JA', 'JB', 'JL', 'JG', 'JLE', 'JGE', 'JC', 'JNC', 'JS', 'JNS', 'JAE', 'JBE'}
# Known P1.4f hits: allocation site -> vtable
P14F = {'0x4aeb93': '0x4efe74', '0x4d93e2': '0x4ee334', '0x4e2b97': '0x4eeaa0', '0x4e4529': '0x4efc64'}



def load(path):
    rows = {}
    for line in Path(path).read_text().splitlines():
        f = line.split('\t')
        if len(f) < 7:
            continue
        rows.setdefault(f[0], []).append(f)
    for lst in rows.values():
        lst.sort(key=lambda r: int(r[1], 16))
    return rows


def hx(s):
    return f'0x{int(s.lstrip("#@"), 16):x}'


def is_reg(x):
    return x in REGS


def scan(lst, i):
    """Follow EAX from the allocation call at lst[i]. Returns (vtable, vtable_row, ecx_calls)."""
    tracked = {'EAX'}
    ecx_calls = []
    for r in lst[i + 1:i + 1 + WINDOW]:
        op, dst, src = r[3], r[4], r[5]
        if op == 'CALL':
            if 'ECX' in tracked:
                ecx_calls.append(dst)
            tracked = {x for x in tracked if x in CALLEE_SAVED}
            continue
        if op in ('RET',) or (op == 'JMP'):
            break
        if op == 'MOV' and dst.startswith('@'):
            base, _, off = dst[1:].partition(':')
            if base in tracked and off == '0' and src.startswith('#4e'):
                return hx(src), hx(r[1]), ecx_calls
            continue
        if op == 'LEA' and is_reg(dst):
            base, _, off = src[1:].partition(':') if src.startswith('@') else ('', '', '')
            if base in tracked and off in ('0', ''):
                tracked.add(dst)
            else:
                tracked.discard(dst)
            continue
        if op == 'MOV' and is_reg(dst):
            if is_reg(src) and src in tracked:
                tracked.add(dst)
            else:
                tracked.discard(dst)
            continue
        if is_reg(dst) and op not in NO_DST:
            tracked.discard(dst)
    return None, None, ecx_calls


def ctor_set(rows):
    """Functions that store an immediate vtable at [ECX+0] (P1.4e rule R1, approximate)."""
    out = set()
    for func, lst in rows.items():
        for r in lst:
            if r[3] == 'MOV' and r[4] == '@ECX:0' and r[5].startswith('#4e'):
                out.add(hx(func))
    return out


def run():
    if not FLOW.is_file():
        sys.exit(f'missing {FLOW}: run tools_src/mfc_receivers.py first')
    rows = load(FLOW)
    sites = []
    for func, lst in rows.items():
        for i, r in enumerate(lst):
            if r[3] == 'CALL' and r[4] == ALLOC:
                vt, vt_row, ecx = scan(lst, i)
                sites.append({'site': hx(r[1]), 'func': hx(func), 'vtable': vt or '', 'store': vt_row or '',
                              'ecx_calls': len(ecx), 'ecx_calls_list': ecx})
    sites.sort(key=lambda s: s['site'])
    typed = [s for s in sites if s['vtable']]
    p14f_ok = all(
        any(s['site'] == k and s['vtable'] == v for s in sites) for k, v in P14F.items())
    ctor = ctor_set(rows)
    handed = [(s, c) for s in sites for c in s['ecx_calls_list']]
    stats = {
        'alloc_sites': len(sites),
        'typed': len(typed),
        'typed_new': sum(1 for s in typed if s['site'] not in P14F),
        'handover_sites': sum(1 for s in sites if s['ecx_calls']),
        'p14f_reproduced': p14f_ok,
        'handover_calls': len(handed),
        'handover_to_ctor': sum(1 for _, c in handed if c in ctor),
        'distinct_vtables': len({s['vtable'] for s in typed}),
    }
    for s_ in sites:
        s_.pop('ecx_calls_list', None)
    OUT.mkdir(parents=True, exist_ok=True)
    with (OUT / 'alloc_sites.tsv').open('w') as f:
        f.write('site\tfunc\tvtable\tstore\tecx_calls\n')
        for s in sites:
            f.write(f"{s['site']}\t{s['func']}\t{s['vtable']}\t{s['store']}\t{s['ecx_calls']}\n")
    (OUT / 'stats.json').write_text(json.dumps(stats, indent=2) + '\n')
    return stats, sites


def selfcheck():
    stats, sites = run()
    print(json.dumps(stats, indent=2))
    assert stats['alloc_sites'] == 125, stats
    assert stats['handover_calls'] >= stats['handover_sites']
    assert stats['handover_to_ctor'] <= stats['handover_calls']
    assert stats['p14f_reproduced'], 'P1.4f hits not reproduced'
    assert stats['typed'] >= len(P14F)
    assert stats['typed'] <= stats['alloc_sites']
    assert all(s['vtable'].startswith('0x4e') for s in sites if s['vtable'])
    print('selfcheck ok')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--selfcheck', action='store_true')
    a = ap.parse_args()
    if a.selfcheck:
        selfcheck()
    else:
        stats, _ = run()
        print(json.dumps(stats, indent=2))


if __name__ == '__main__':
    main()
