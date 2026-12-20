"""P1.4l, P1.4m. Field-sensitive receivers and cross-block dataflow for the indirect call sites of P1.4c.

Reads the export of tools_src/mfc_receivers.py (extracted_out/mfc-receivers/: flow.tsv, edges.tsv,
functions.tsv, imports.tsv, receivers.tsv, mfc_classes.json) and runs a forward dataflow over the
blocks of every function (block edges from the jump targets and fall-through in flow.tsv).

Abstract value of a register: a frozenset of integers, or None (unknown). The integers are
  - vtable addresses (an object pointer whose vptr at [0] is one of them), or
  - code addresses (a function pointer loaded from `mov reg,#imm`).
Transfer rules (conservative: any unknown input gives unknown output):
  - `mov reg,#imm`: {imm}. `mov reg,reg2`: copy. `mov reg,[base+off]`: union of FIELD[(vt, off)]
    over every vt of base, or unknown if any vt has no recorded field fact (P1.4l).
  - `mov [base+0],#VT` with VT a vtable of P1.4d: strong update, base = {VT} (object of that class).
  - `mov [base+off],reg`: a field fact FIELD[(vt,off)] gets the value of reg for each vt of base.
    The value is read at the end of the block (allocation `call new` then `mov [eax],VT` comes after
    the store), and only if reg was not rewritten after the store (P1.4l).
  - a CALL clears EAX, ECX, EDX; other writes clear the written register.
  - Entry: ECX of a function is {vt : function is a virtual slot of vt} (conditional context, as in
    P1.4e), the other registers are unknown. Values reach blocks in other blocks through the CFG,
    which is the cross-block part (P1.4m).

Resolution of a site (nothing is guessed from a class name or a slot number):
  - `call [R+k]` with R = {vt...}: slot k/4 of each vt, when every vt is a vtable of P1.4d.
  - `call R` with R = {addr...}: each addr, when every one is a function of functions.tsv.
  - one target: exact edge; several: bounded edges to each candidate; any unknown: unresolved.

Output: extracted_out/receiver-flow/ (summary.json, sites.tsv, vtable slots). Nothing from the game
is embedded in the repo.

Usage:
  python3 -I tools_src/receiver_flow.py [--export DIR] [--out DIR]
  python3 -I tools_src/receiver_flow.py --selfcheck   (needs the export of mfc_receivers.py)
"""
import argparse
import json
import sys
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(HERE))
import mfc_indirect as indirect  # noqa: E402
import mfc_split as split  # noqa: E402
import receiver_resolve as rr  # noqa: E402

EXPORT = ROOT / 'extracted_out' / 'mfc-receivers'
OUT = ROOT / 'extracted_out' / 'receiver-flow'

REGS = ('EAX', 'ECX', 'EDX', 'EBX', 'ESP', 'EBP', 'ESI', 'EDI')
CALLER_SAVED = ('EAX', 'ECX', 'EDX')
SUB = {}
for _b in 'ABCD':
    SUB[_b + 'L'] = SUB[_b + 'H'] = SUB[_b + 'X'] = 'E' + _b + 'X'
SUB.update({'SI': 'ESI', 'DI': 'EDI', 'BP': 'EBP', 'SP': 'ESP'})


def reg_of(name):
    if name in REGS:
        return name
    return SUB.get(name)


def parse_mem(operand):
    """'@ESI:20' -> ('ESI', 20). Absolute or odd forms -> (None, None)."""
    if operand.startswith('@') and ':' in operand:
        base, disp = operand[1:].split(':', 1)
        base = reg_of(base)
        if base and disp.lstrip('-').isdigit():
            return base, int(disp)
    if operand.startswith('@') and reg_of(operand[1:]):
        return reg_of(operand[1:]), 0
    return None, None


def imm_of(operand):
    if operand.startswith('#'):
        try:
            return int(operand[1:], 16)
        except ValueError:
            return None
    return None


def load_flow(path):
    """Returns {fn: [block, ...]}, block = [(pc, op, dst, src, written_regs)] in address order."""
    funcs = defaultdict(list)
    with open(path, encoding='utf-8') as fh:
        for line in fh:
            fn, pc, start, op, dst, src, writes = line.rstrip('\n').split('\t')
            if start == '1':
                funcs[int(fn, 16)].append([])
            regs = {reg_of(w) for w in writes.split(',') if reg_of(w)}
            funcs[int(fn, 16)][-1].append((int(pc, 16), op, dst, src, regs))
    return funcs


class Analysis:
    def __init__(self, blocks_by_fn, tables, fns):
        self.blocks_by_fn = blocks_by_fn
        self.tables = tables            # vt -> [slot targets]
        self.fns = fns                  # set of function starts
        self.field = {}                 # (vt, off) -> set of values stored there
        self.entry = defaultdict(set)   # fn -> ECX candidates
        for vt, slots in tables.items():
            for f in slots:
                self.entry[f].add(('obj', vt))
        self.calls = {}                 # site -> (fn, kind, base-or-reg, disp, value)

    # ---- abstract values: sets of ('obj', vt) object pointers, ('vptr', vt) vtable pointers,
    # ('fn', addr) code pointers ----
    def value(self, state, src):
        if src in REGS:
            return state.get(src)
        imm = imm_of(src)
        if imm is not None:
            vals = {('fn', imm)}
            if imm in self.tables:
                vals.add(('vptr', imm))
            return frozenset(vals)
        if src.startswith('@'):
            base, off = parse_mem(src)
            bv = state.get(base) if base else None
            if not bv:
                return None
            acc = set()
            for kind, vt in bv:
                if kind != 'obj':
                    return None
                if off == 0:
                    acc.add(('vptr', vt))   # the vptr of the object
                    continue
                facts = self.field.get((vt, off))
                if not facts:
                    return None
                acc |= facts
            return frozenset(acc)
        return None

    # ---- one block ----
    def run_block(self, block, state, fn, record):
        pending = []  # (base_values, off, reg, index)
        for idx, (pc, op, dst, src, regs) in enumerate(block):
            if op == 'CALL':
                callee = imm_of(dst) if dst.startswith('#') else None
                if callee in self.fns and state.get('ECX'):
                    # interprocedural ECX channel: the callee's `this` candidates (P1.4e contexts)
                    self.entry[callee] |= state['ECX']
                if record and dst.startswith('@'):
                    base, disp = parse_mem(dst)
                    self.calls[pc] = (fn, 'mem', base, disp, state.get(base) if base else None)
                elif record and reg_of(dst):
                    self.calls[pc] = (fn, 'reg', reg_of(dst), 0, state.get(reg_of(dst)))
                for r in CALLER_SAVED:
                    self.set_reg(state, r, None, pending)
                continue
            if op == 'MOV' and reg_of(dst):
                self.set_reg(state, reg_of(dst), self.value(state, src), pending)
                continue
            if op == 'MOV' and dst.startswith('@'):
                base, off = parse_mem(dst)
                if base is None:
                    continue
                bv = state.get(base)
                imm = imm_of(src)
                if imm is not None:
                    if off == 0 and imm in self.tables:
                        state[base] = frozenset({('obj', imm)})   # strong update: vptr store
                    continue
                sreg = reg_of(src)
                if sreg and bv:
                    pending.append((bv, off, sreg, idx))
                continue
            for r in regs:
                self.set_reg(state, r, None, pending)
        # end of block: field facts from registers that still hold the stored object (P1.4l)
        for bv, off, sreg, idx in pending:
            sv = state.get(sreg)
            if sv:
                for kind, vt in bv:
                    if kind == 'obj' and off != 0:
                        self.field.setdefault((vt, off), set()).update(sv)
        return state

    def set_reg(self, state, reg, val, pending):
        state[reg] = val
        self.drop_pending(pending, reg)

    @staticmethod
    def drop_pending(pending, reg):
        # a rewritten register no longer holds the stored object: its fact is dropped
        pending[:] = [p for p in pending if p[2] != reg]

    # ---- one function ----
    def build_cfg(self, blocks):
        starts = {blk[0][0]: i for i, blk in enumerate(blocks)}
        succ = [[] for _ in blocks]
        for i, blk in enumerate(blocks):
            pc, op, dst, src, _ = blk[-1]
            if op == 'RET':
                continue
            if op == 'JMP' or (op.startswith('J') and op not in ('JMP',)):
                t = imm_of(dst)
                if t in starts:
                    succ[i].append(starts[t])
            if op != 'JMP' and i + 1 < len(blocks):
                succ[i].append(i + 1)
        preds = [[] for _ in blocks]
        for i, ss in enumerate(succ):
            for j in ss:
                preds[j].append(i)
        return succ, preds

    def analyse_fn(self, fn, blocks, record):
        succ, preds = self.build_cfg(blocks)
        n = len(blocks)
        entry = {r: None for r in REGS}
        if self.entry.get(fn):
            entry['ECX'] = frozenset(self.entry[fn])
        out = [None] * n
        for _ in range(60):
            changed = False
            for i in range(n):
                if i == 0:
                    inp = dict(entry)
                else:
                    outs = [out[p] for p in preds[i] if out[p] is not None]
                    if not outs:
                        continue
                    inp = self.merge(outs)
                res = self.run_block(blocks[i], dict(inp), fn, False)
                if out[i] is None or res != out[i]:
                    out[i] = res
                    changed = True
            if not changed:
                break
        if record:
            for i in range(n):
                if out[i] is None:
                    continue
                inp = dict(entry) if i == 0 else self.merge([out[p] for p in preds[i] if out[p] is not None])
                self.run_block(blocks[i], dict(inp), fn, True)
        return out

    @staticmethod
    def merge(states):
        res = {}
        for r in REGS:
            vals = [s.get(r) for s in states]
            if all(v is not None for v in vals):
                acc = set()
                for v in vals:
                    acc |= v
                res[r] = frozenset(acc)
            else:
                res[r] = None
        return res

    def size(self):
        return sum(len(v) for v in self.field.values()) + sum(len(v) for v in self.entry.values())

    def run(self, max_rounds=8):
        """Outer loop: field facts feed loads, loads feed stores; stop when no new fact appears."""
        for rnd in range(max_rounds):
            before = self.size()
            for fn, blocks in self.blocks_by_fn.items():
                self.analyse_fn(fn, blocks, False)
            after = self.size()
            print('round %d: facts %d' % (rnd, after), file=sys.stderr)
            if after == before:
                break
        for fn, blocks in self.blocks_by_fn.items():
            self.analyse_fn(fn, blocks, True)
        return rnd + 1


def resolve(an, tables, fns, imports):
    """Targets per indirect site from the converged states: {site: (mode, basis, targets, fn)}."""
    res = {}
    for site, (fn, kind, base, disp, val) in an.calls.items():
        if site in imports or not val:
            continue
        if kind == 'mem':
            # a dispatch is `mov reg,[obj+0]` then `call [reg+4*slot]`: every value must be a vptr
            if base is None or disp is None or disp % 4 or any(k != 'vptr' for k, _ in val):
                continue
            slot = disp // 4
            targets = set()
            for _, vt in val:
                if vt not in tables or slot >= len(tables[vt]):
                    targets = None
                    break
                targets.add(tables[vt][slot])
            if not targets:
                continue
            basis = 'vtable-slot'
        else:
            if any(k != 'fn' for k, _ in val):
                continue
            targets = {a for _, a in val}
            if not targets or not all(t in fns for t in targets):
                continue
            basis = 'reg-value'
        mode = 'exact' if len(targets) == 1 else 'bounded'
        res[site] = (mode, basis, sorted(targets), fn)
    return res


def main_analysis(export, out):
    blocks_by_fn = load_flow(export / 'flow.tsv')
    seeds, fns, direct = split.load_tsv(export / 'functions.tsv')
    data = json.loads((export / 'mfc_classes.json').read_text())
    edges, icalls, sites, local, raw_tables = indirect.load_edges(export / 'edges.tsv')
    tables = {int(vt, 16) if isinstance(vt, str) else vt: [int(f, 16) if isinstance(f, str) else f for f in slots]
              for vt, slots in raw_tables.items()}
    tables = {vt: [int(x) for x in slots] for vt, slots in tables.items()}
    fn_ints = {int(k, 16) if isinstance(k, str) else k for k in fns}
    indirect_sites = {int(site, 16) for site, _, kind, _ in sites if kind in ('reg', 'mem')}
    imports = rr.read_imports(export / 'imports.tsv')
    receivers = rr.read_receivers(export / 'receivers.tsv')

    an = Analysis(blocks_by_fn, tables, fn_ints)
    rounds = an.run()
    res = resolve(an, tables, fn_ints, imports)

    # cross-check against the receiver rows of P1.4e (exact sites: one target over all contexts)
    rows_target = {}
    for r in receivers:
        rows_target.setdefault(r['site'], set()).add(int(r['target'], 16))
    agree = disagree = 0
    for s, ts in rows_target.items():
        if s in res:
            if set(res[s][2]) & ts:
                agree += 1
            else:
                disagree += 1

    # P1.4m: register calls whose value reaches the call across blocks (P1.4c `reg:live-in`)
    live_in = {s for s, (fn, kind, base, disp, val) in an.calls.items() if kind == 'reg' and val}

    new_exact, new_bounded = [], []
    for site, (mode, basis, ts, fn) in res.items():
        for t in ts:
            (new_exact if mode == 'exact' else new_bounded).append(('0x%x' % fn, '0x%x' % t))

    known = indirect_sites - imports
    newly = [s for s in res if s not in rows_target and s in known]
    report = {
        'functions': len(blocks_by_fn),
        'rounds': rounds,
        'field_facts': sum(len(v) for v in an.field.values()),
        'indirect_sites': len(indirect_sites),
        'import_resolved': len(imports & indirect_sites),
        'receiver_rows_sites': len(rows_target),
        'resolved_now': len(res),
        'resolved_exact': sum(1 for v in res.values() if v[0] == 'exact'),
        'resolved_bounded': sum(1 for v in res.values() if v[0] == 'bounded'),
        'resolved_by_basis': {b: sum(1 for v in res.values() if v[1] == b) for b in ('vtable-slot', 'reg-value')},
        'newly_resolved_non_receiver': len(newly),
        'receiver_cross_check_agree': agree,
        'receiver_cross_check_disagree': disagree,
        'reg_call_sites_with_value': len(live_in),
        'resolved_total_incl_imports': len(res) + len(imports & indirect_sites),
        'unresolved_non_import': len(known - set(res)),
        'edges_exact': len(new_exact),
        'edges_bounded': len(new_bounded),
    }
    # partition with the proven edges of P1.4k plus the new ones (same rule as receiver_resolve)
    seeds_list = [(s['va'], s['owners']) for s in data['seeds'] if seeds.get(s['va'], (None, None))[1] == s['va']]
    proven = direct + [(a, b) for a, b, _ in edges] + [(a, b) for a, b, _, _ in local]
    base_part = split.classify(seeds_list, fns, direct + [(a, b) for a, b, _ in edges])[0]
    new_part = split.classify(seeds_list, fns, proven + new_exact)[0]
    bounded_part = split.classify(seeds_list, fns, proven + new_exact + new_bounded)[0]
    report['baseline_partition'] = base_part
    report['exact_partition'] = new_part
    report['bounded_partition'] = bounded_part

    out.mkdir(parents=True, exist_ok=True)
    (out / 'summary.json').write_text(json.dumps(report, indent=2, sort_keys=True, default=str) + '\n')
    with open(out / 'sites.tsv', 'w', encoding='utf-8') as fh:
        print('site\tfunction\tmode\tbasis\ttargets', file=fh)
        for site in sorted(res):
            mode, basis, ts, fn = res[site]
            print('0x%x' % site, '0x%x' % fn, mode, basis, ','.join('0x%x' % t for t in ts),
                  sep='\t', file=fh)
    return report, res, rows_target


def selfcheck():
    if not (EXPORT / 'receivers.tsv').exists():
        sys.exit('run tools_src/mfc_receivers.py first (writes %s)' % EXPORT)
    report, res, rows = main_analysis(EXPORT, OUT)
    print(json.dumps(report, indent=2, sort_keys=True, default=str))
    assert report['indirect_sites'] == 1554, report['indirect_sites']
    assert report['import_resolved'] == 261, report['import_resolved']
    # the 20 receiver sites of P1.4e must agree with this analysis wherever both resolve
    assert report['receiver_cross_check_disagree'] == 0, report
    assert report['receiver_cross_check_agree'] == 20, report
    # P1.4k resolved 281 (261 imports + 20 receiver sites); this analysis resolves more
    assert report['resolved_total_incl_imports'] == 353, report['resolved_total_incl_imports']
    assert report['resolved_exact'] == 75 and report['resolved_bounded'] == 17, report
    assert report['newly_resolved_non_receiver'] == 72, report['newly_resolved_non_receiver']
    # the field channel finds no object stored into a field in the same function (limit, see notes)
    assert report['field_facts'] == 0 and report['reg_call_sites_with_value'] == 0, report
    # the game / MFC split does not move with the exact edges (P1.4k result, repeated)
    p = report['exact_partition']
    assert (p['game'], p['mfc'], p['shared_mfc_callees'], p['other']) == (78, 905, 434, 2347), p
    b = report['bounded_partition']
    assert (b['game'], b['mfc'], b['shared_mfc_callees'], b['other']) == (78, 905, 436, 2345), b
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
        report, _, _ = main_analysis(Path(a.export), Path(a.out))
        print(json.dumps(report, indent=2, sort_keys=True, default=str))


if __name__ == '__main__':
    main()
