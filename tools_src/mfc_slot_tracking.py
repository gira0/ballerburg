"""P1.4h. Follow operator new results through stack and field slots.

P1.4g followed the allocator result only through registers. This pass adds
memory slots: a tracked register stored to [base+off] (stack or field) is
remembered as a slot, and a later load of that slot into a register makes the
register tracked again. A store of an immediate vtable (#4e...) at offset 0
of a tracked register or a reloaded slot types the object.

Input: extracted_out/mfc-receivers/flow.tsv (run python3 -I tools_src/mfc_receivers.py
first). Output: extracted_out/mfc-slot-tracking/ (stats.json, sites.tsv).

Rules, all linear within one function, 60 rows after each allocation call,
stopping at RET and unconditional JMP (same limits as P1.4g, no jump following):
- A slot key is (base register, offset). A store of a tracked register to a
  slot adds the key. Any other store to a slot removes it.
- A store with an unknown base (@?) removes slots at the same offset.
- A write to a register removes the slots based on that register.
- A call removes the slots based on caller-saved EAX, ECX, EDX. Slots based on
  EBP, ESP, EBX, ESI, EDI survive the call.
- Passing a tracked ECX to a call is recorded as a hand-over, as in P1.4g.

Run python3 -I tools_src/mfc_slot_tracking.py [--selfcheck] from the checkout.
It embeds no game bytes; its output stays in gitignored extracted_out/.
"""
import argparse
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
FLOW = ROOT / 'extracted_out' / 'mfc-receivers' / 'flow.tsv'
OUT = ROOT / 'extracted_out' / 'mfc-slot-tracking'
ALLOC = '#004d2b3f'
WINDOW = 60
REGS = {'EAX', 'EBX', 'ECX', 'EDX', 'ESI', 'EDI', 'EBP', 'ESP'}
CALLEE_SAVED = {'EBX', 'ESI', 'EDI', 'EBP'}
CALLER_SAVED = {'EAX', 'ECX', 'EDX'}
NO_DST = {'CMP', 'TEST', 'PUSH', 'CALL', 'JMP', 'RET', 'NOP', 'JZ', 'JNZ', 'JE', 'JNE',
          'JA', 'JB', 'JL', 'JG', 'JLE', 'JGE', 'JC', 'JNC', 'JS', 'JNS', 'JAE', 'JBE'}
# P1.4f hits, reproduced by P1.4g and by this pass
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


def mem(x):
    """'@BASE:OFF' -> (BASE, OFF) with OFF as int, else None. '@?' gives ('?', None)."""
    if not x.startswith('@'):
        return None
    base, _, off = x[1:].partition(':')
    if base == '?' or not off:
        return ('?', None)
    try:
        return (base, int(off))
    except ValueError:
        return ('?', None)


def scan(lst, i, use_slots=True):
    """Follow EAX from the allocation call at lst[i].

    Returns (vtable, vtable_row, ecx_calls, slot_hits). slot_hits counts the
    register loads that came from a tracked slot.
    """
    tracked = {'EAX'}
    slots = set()  # (base, off)
    ecx_calls = []
    slot_hits = 0
    for r in lst[i + 1:i + 1 + WINDOW]:
        op, dst, src = r[3], r[4], r[5]
        if op == 'CALL':
            if 'ECX' in tracked:
                ecx_calls.append(dst)
            tracked = {x for x in tracked if x in CALLEE_SAVED}
            slots = {s for s in slots if s[0] not in CALLER_SAVED}
            continue
        if op in ('RET', 'JMP'):
            break
        m_dst = mem(dst) if dst.startswith('@') else None
        if op == 'MOV' and m_dst is not None:
            base, off = m_dst
            if base == '?':
                slots = {s for s in slots if s[1] != off}
                continue
            if base in tracked and off == 0 and src.startswith('#4e'):
                return hx(src), hx(r[1]), ecx_calls, slot_hits
            key = (base, off)
            if is_reg(src) and src in tracked:
                slots.add(key)
            else:
                slots.discard(key)
            continue
        if op == 'LEA' and is_reg(dst):
            m_src = mem(src) if src.startswith('@') else None
            if m_src and m_src[0] in tracked and m_src[1] in (0, None):
                tracked.add(dst)
            else:
                tracked.discard(dst)
            slots = {s for s in slots if s[0] != dst}
            continue
        if op == 'MOV' and is_reg(dst):
            m_src = mem(src) if src.startswith('@') else None
            if is_reg(src) and src in tracked:
                tracked.add(dst)
            elif use_slots and m_src is not None and m_src[0] != '?' and (m_src[0], m_src[1]) in slots:
                tracked.add(dst)
                slot_hits += 1
            else:
                tracked.discard(dst)
            slots = {s for s in slots if s[0] != dst}
            continue
        if is_reg(dst) and op not in NO_DST:
            tracked.discard(dst)
            slots = {s for s in slots if s[0] != dst}
    return None, None, ecx_calls, slot_hits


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
    reg_only, both = {}, []
    for func, lst in rows.items():
        for i, r in enumerate(lst):
            if r[3] == 'CALL' and r[4] == ALLOC:
                vt0, _, _, _ = scan(lst, i, use_slots=False)
                vt, vt_row, ecx, hits = scan(lst, i, use_slots=True)
                reg_only[hx(r[1])] = vt0 or ''
                both.append({'site': hx(r[1]), 'func': hx(func), 'vtable': vt or '',
                             'store': vt_row or '', 'ecx_calls': ecx, 'slot_hits': hits})
    both.sort(key=lambda s: s['site'])
    typed = [s for s in both if s['vtable']]
    newly = [s for s in typed if not reg_only.get(s['site'])]
    lost = [s for s in both if reg_only.get(s['site']) and not s['vtable']]
    p14f_ok = all(any(s['site'] == k and s['vtable'] == v for s in both) for k, v in P14F.items())
    ctor = ctor_set(rows)
    handed = [(s, c) for s in both for c in s['ecx_calls']]
    stats = {
        'alloc_sites': len(both),
        'typed_reg_only': sum(1 for v in reg_only.values() if v),
        'typed_with_slots': len(typed),
        'typed_new_via_slots': len(newly),
        'typed_lost': len(lost),
        'sites_with_slot_loads': sum(1 for s in both if s['slot_hits']),
        'p14f_reproduced': p14f_ok,
        'handover_sites': sum(1 for s in both if s['ecx_calls']),
        'handover_calls': len(handed),
        'handover_to_ctor': sum(1 for _, c in handed if c in ctor),
        'distinct_vtables': len({s['vtable'] for s in typed}),
    }
    OUT.mkdir(parents=True, exist_ok=True)
    with (OUT / 'sites.tsv').open('w') as f:
        f.write('site\tfunc\tvtable\tstore\tecx_calls\tslot_hits\n')
        for s in both:
            f.write(f"{s['site']}\t{s['func']}\t{s['vtable']}\t{s['store']}\t"
                    f"{len(s['ecx_calls'])}\t{s['slot_hits']}\n")
    (OUT / 'stats.json').write_text(json.dumps(stats, indent=2) + '\n')
    return stats, both


def selfcheck():
    stats, sites = run()
    print(json.dumps(stats, indent=2))
    assert stats['alloc_sites'] == 125, stats
    assert stats['p14f_reproduced'], 'P1.4f hits not reproduced'
    assert stats['typed_reg_only'] <= stats['typed_with_slots'] + stats['typed_lost']
    assert stats['typed_with_slots'] == stats['typed_reg_only'] + stats['typed_new_via_slots'] - stats['typed_lost']
    assert stats['typed_with_slots'] <= stats['alloc_sites']
    assert stats['handover_calls'] >= stats['handover_sites']
    assert stats['handover_to_ctor'] <= stats['handover_calls']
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
