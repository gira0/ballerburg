"""P1.4i. Track interior pointers (object + offset) across hand-overs.

P1.4h followed the allocator result (EAX of operator new, candidate FUN_004d2b3f)
through registers and stack/field slots. An LEA with a non-zero offset dropped
the register, so a sub-object constructor called as `LEA ECX, [obj+k]; CALL ctor`
was invisible. This pass keeps a register or slot as a pair (object site, offset):

- The allocator result is (site, 0). `LEA dst, [src+k]` with src tracked at o gives
  dst the value o+k. `MOV dst, src` copies the value. A slot stores the value too.
- A vtable store `MOV @B:k, #4e...` with B tracked at o types the receiver
  (site, o+k). The root (o+k == 0) is the P1.4f/P1.4h result. o+k > 0 is an interior
  receiver (a sub-object, or a secondary base vtable).
- A CALL with ECX tracked at o is a hand-over of the interior pointer (site, o) to the
  callee. The callee is scanned from its first row with ECX = (0) and its own
  copies (MOV reg, ECX); if it stores a vtable at offset 0 of that pointer, the
  receiver (site, o) is typed by the callee (hand-over typing).
- Limits as in P1.4g/P1.4h: linear scan, 60 rows, stop at RET and unconditional JMP,
  no jump following, no aliasing beyond the rules above. Callee scan: 60 rows
  from the callee's first row, one level deep (no recursion into its callees).

Input: extracted_out/mfc-receivers/flow.tsv (run python3 -I tools_src/mfc_receivers.py
first). Output: extracted_out/mfc-interior-tracking/ (stats.json, receivers.tsv).
Embeds no game bytes; the output stays in gitignored extracted_out/.
Run python3 -I tools_src/mfc_interior_tracking.py [--selfcheck].
"""
import argparse
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
FLOW = ROOT / 'extracted_out' / 'mfc-receivers' / 'flow.tsv'
OUT = ROOT / 'extracted_out' / 'mfc-interior-tracking'
ALLOC = '#004d2b3f'
WINDOW = 60
THIS_WINDOW = 80
REGS = {'EAX', 'EBX', 'ECX', 'EDX', 'ESI', 'EDI', 'EBP', 'ESP'}
CALLEE_SAVED = {'EBX', 'ESI', 'EDI', 'EBP'}
CALLER_SAVED = {'EAX', 'ECX', 'EDX'}
NO_DST = {'CMP', 'TEST', 'PUSH', 'CALL', 'JMP', 'RET', 'NOP', 'JZ', 'JNZ', 'JE', 'JNE',
          'JA', 'JB', 'JL', 'JG', 'JLE', 'JGE', 'JC', 'JNC', 'JS', 'JNS', 'JAE', 'JBE'}
# P1.4f hits: allocation site -> root vtable. Must still be reproduced.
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


def mem(x):
    """'@BASE:OFF' -> (BASE, OFF); '@?' -> ('?', None); else None."""
    if not x.startswith('@'):
        return None
    base, _, off = x[1:].partition(':')
    if base == '?' or not off:
        return ('?', None)
    try:
        return (base, int(off))
    except ValueError:
        return ('?', None)


_WRITES = {}


def callee_writes(rows_by_func, callee):
    """Registers a callee writes in its first THIS_WINDOW rows (shallow, cached). None if unknown."""
    if callee not in _WRITES:
        lst = rows_by_func.get(callee)
        if lst is None:
            _WRITES[callee] = None
        else:
            w = set()
            for r in lst[:THIS_WINDOW]:
                if r[4] in REGS and r[3] not in NO_DST:
                    w.add(r[4])
                if r[3] in ('RET', 'JMP'):
                    break
            _WRITES[callee] = w
    return _WRITES[callee]


def scan_rows(rows, tracked, slots=None, interior=True, by_func=None):
    """Walk rows with tracked = {reg: interior offset}.

    Returns (typed, ecx_handovers, slot_hits). typed is a list of
    (total_offset, vtable, row_address). ecx_handovers is a list of
    (callee_key, offset_of_ECX_at_call).
    """
    tracked = dict(tracked)
    slots = dict(slots or {})  # (base, off) -> interior offset of the stored pointer
    typed, handovers = [], []
    slot_hits = 0
    for r in rows:
        op, dst, src = r[3], r[4], r[5]
        if op == 'CALL':
            callee = dst.lstrip('#').lower()
            if 'ECX' in tracked:
                handovers.append((callee, tracked['ECX'], r[1]))
            keep = set(CALLEE_SAVED)
            if by_func is not None:
                w = callee_writes(by_func, callee)
                if w is not None:
                    keep |= CALLER_SAVED - w  # a callee that never writes a register leaves it intact
            tracked = {x: v for x, v in tracked.items() if x in keep}
            slots = {s: v for s, v in slots.items() if s[0] not in CALLER_SAVED or s[0] in keep}
            continue
        if op in ('RET', 'JMP'):
            break
        m_dst = mem(dst) if dst.startswith('@') else None
        if op == 'MOV' and m_dst is not None:
            base, off = m_dst
            if base == '?':
                slots = {s: v for s, v in slots.items() if s[1] != off}
                continue
            if base in tracked and src.startswith('#4e'):
                total = tracked[base] + off
                typed.append((total, hx(src), hx(r[1])))
            key = (base, off)
            if src in REGS and src in tracked:
                slots[key] = tracked[src]
            else:
                slots.pop(key, None)
            continue
        if op == 'LEA' and dst in REGS:
            m_src = mem(src) if src.startswith('@') else None
            if m_src and m_src[0] in tracked and m_src[1] is not None and (interior or m_src[1] == 0):
                tracked[dst] = tracked[m_src[0]] + m_src[1]
            else:
                tracked.pop(dst, None)
            slots = {s: v for s, v in slots.items() if s[0] != dst}
            continue
        if op == 'MOV' and dst in REGS:
            m_src = mem(src) if src.startswith('@') else None
            if src in REGS and src in tracked:
                tracked[dst] = tracked[src]
            elif m_src is not None and m_src[0] != '?' and (m_src[0], m_src[1]) in slots:
                tracked[dst] = slots[(m_src[0], m_src[1])]
                slot_hits += 1
            else:
                tracked.pop(dst, None)
            slots = {s: v for s, v in slots.items() if s[0] != dst}
            continue
        if dst in REGS and op not in NO_DST:
            tracked.pop(dst, None)
            slots = {s: v for s, v in slots.items() if s[0] != dst}
    return typed, handovers, slot_hits


def callee_types_this(rows_by_func, callee, keep=False):
    """Does the callee store a vtable at offset 0 of its ECX (this) argument?

    One level, 60 rows from the callee's first row, aliasing through register copies.
    Returns (vtable, row) or None.
    """
    lst = rows_by_func.get(callee)
    if not lst:
        return None
    typed, _, _ = scan_rows(lst[:WINDOW], {'ECX': 0}, by_func=rows_by_func if keep else None)
    for total, vt, row in typed:
        if total == 0:
            return vt, row
    return None


def pass_alloc(rows, interior, keep=False):
    """Pass A: from each operator-new call, follow the result (P1.4h scope, plus interior)."""
    out = {'sites': 0, 'root': {}, 'sub': {}, 'handover_ptrs': 0, 'handover_scanned': 0}
    for func, lst in rows.items():
        for i, r in enumerate(lst):
            if not (r[3] == 'CALL' and r[4] == ALLOC):
                continue
            site = hx(r[1])
            out['sites'] += 1
            typed, handovers, _ = scan_rows(lst[i + 1:i + 1 + WINDOW], {'EAX': 0}, interior=interior,
                                            by_func=rows if keep else None)
            for total, vt, row in typed:
                if total == 0:
                    out['root'].setdefault(site, (vt, row))
                    break
            for total, vt, row in typed:
                if total != 0:
                    out['sub'].setdefault((site, total), (vt, 'store', row))
            for callee, off, row in handovers:
                if off == 0 or not interior:
                    continue
                out['handover_ptrs'] += 1
                if callee not in rows:
                    continue
                out['handover_scanned'] += 1
                hit = callee_types_this(rows, callee, keep)
                if hit:
                    out['sub'].setdefault((site, off), (hit[0], 'handover:' + callee, row))
    return out


def pass_this(rows, interior, keep=False):
    """Pass B: every function, with ECX at entry as `this` (thiscall). Sub-objects
    typed by a store or by a callee's this-store, keyed by (function, offset)."""
    out = {'funcs': 0, 'sub': {}, 'handover_ptrs': 0, 'handover_scanned': 0}
    for func, lst in rows.items():
        out['funcs'] += 1
        typed, handovers, _ = scan_rows(lst[:THIS_WINDOW], {'ECX': 0}, interior=interior,
                                        by_func=rows if keep else None)
        for total, vt, row in typed:
            if total != 0:
                out['sub'].setdefault((func, total), (vt, 'store', row))
        for callee, off, row in handovers:
            if off == 0 or not interior:
                continue
            out['handover_ptrs'] += 1
            if callee not in rows:
                continue
            out['handover_scanned'] += 1
            hit = callee_types_this(rows, callee, keep)
            if hit:
                out['sub'].setdefault((func, off), (hit[0], 'handover:' + callee, row))
    return out


def run():
    if not FLOW.is_file():
        sys.exit(f'missing {FLOW}: run tools_src/mfc_receivers.py first')
    rows = load(FLOW)
    # Variants: interior pointers on/off, and callee-preserved registers on/off.
    # The "base" variant is the P1.4h rule set (interior dropped, every call kills ECX/EAX/EDX).
    a_base = pass_alloc(rows, interior=False, keep=False)
    a_int = pass_alloc(rows, interior=True, keep=False)
    a_full = pass_alloc(rows, interior=True, keep=True)
    b_base = pass_this(rows, interior=False, keep=False)
    b_int = pass_this(rows, interior=True, keep=False)
    b_full = pass_this(rows, interior=True, keep=True)
    base_keys = set(b_base['sub'])
    stats = {
        'alloc_sites': a_full['sites'],
        'alloc_root_typed': len(a_full['root']),
        'alloc_root_typed_p14h': len(a_base['root']),
        'alloc_sub_typed_p14h': len(a_base['sub']),
        'alloc_sub_typed_interior': len(a_int['sub']),
        'alloc_sub_typed_full': len(a_full['sub']),
        'alloc_handover_ptrs_full': a_full['handover_ptrs'],
        'alloc_handover_scanned_full': a_full['handover_scanned'],
        'this_funcs': b_full['funcs'],
        'this_sub_typed_p14h': len(b_base['sub']),
        'this_sub_typed_interior': len(b_int['sub']),
        'this_sub_typed_full': len(b_full['sub']),
        'this_handover_ptrs_full': b_full['handover_ptrs'],
        'this_handover_scanned_full': b_full['handover_scanned'],
        'this_sub_new_by_store': sum(1 for k, v in b_full['sub'].items() if v[1] == 'store' and k not in base_keys),
        'this_sub_new_by_handover': sum(1 for k, v in b_full['sub'].items() if v[1].startswith('handover') and k not in base_keys),
        'p14f_reproduced': all(a_full['root'].get(k, ('',))[0] == v for k, v in P14F.items()),
    }
    stats['this_sub_newly_resolved'] = stats['this_sub_new_by_store'] + stats['this_sub_new_by_handover']

    OUT.mkdir(parents=True, exist_ok=True)
    with (OUT / 'receivers.tsv').open('w') as f:
        f.write('pass\tfunc_or_site\toffset\tvtable\tsource\tnew_vs_p14h\n')
        for name, res, base in (('alloc', a_full['sub'], set(a_base['sub'])),
                                ('this', b_full['sub'], base_keys)):
            for (k, off), (vt, src, row) in sorted(res.items()):
                f.write(f"{name}\t{k}\t{off:#x}\t{vt}\t{src}\t{int((k, off) not in base)}\n")
    (OUT / 'stats.json').write_text(json.dumps(stats, indent=2) + '\n')
    return stats, a_full, b_full


def selfcheck():
    stats, a_on, b_on = run()
    print(json.dumps(stats, indent=2))
    assert stats['alloc_sites'] == 125, stats
    assert stats['p14f_reproduced'], 'P1.4f roots not reproduced'
    assert stats['alloc_root_typed'] == 4, stats
    assert stats['alloc_root_typed_p14h'] == 4, stats
    assert stats['alloc_handover_scanned_full'] <= stats['alloc_handover_ptrs_full']
    assert stats['this_handover_scanned_full'] <= stats['this_handover_ptrs_full']
    assert stats['this_sub_newly_resolved'] <= stats['this_sub_typed_full']
    assert stats['this_sub_typed_p14h'] <= stats['this_sub_typed_full']
    assert all(v[0].startswith('0x4e') for v in list(a_on['sub'].values()) + list(b_on['sub'].values()))
    print('selfcheck ok')


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--selfcheck', action='store_true')
    a = ap.parse_args()
    if a.selfcheck:
        selfcheck()
    else:
        print(json.dumps(run()[0], indent=2))
