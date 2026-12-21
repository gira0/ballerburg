"""P1.4n. Object values across calls (arguments, return values, stack frame) for the field loads of P1.4l.

Extends tools_src/receiver_flow.py (P1.4m). P1.4m found no object stored into a field, because the value
of a stored register was unknown inside the function. This tool adds three conservative channels:

  - Stack frame. ESP is tracked as an offset from the function's entry ESP: values ('sp', k). Pushes,
    pops, `sub/add esp,imm`, `leave`, `lea reg,[sp+d]` and stores to `[sp+d]` (also through EBP after
    `mov ebp,esp`) update the frame slots (STK). A frame address that is stored, pushed, passed to a call
    or left in EAX/ECX/EDX at a call escapes: from its offset k upwards (an object starting at k) the frame
    reads are unknown from then on (ESC = lowest escaped k). A write through an unknown pointer voids the
    incoming arguments (TA). An import or indirect call leaves ESP unknown (its stdcall pop is not known).
  - Arguments. A direct `CALL #f` records the caller's pushed slots at esp+4i as argument i of f (callee
    address 4+4i). Reads of f's [sp+a], a >= 4, return the union of these values. A function whose address
    occurs in the image (vtable slot, data word or `mov reg,#f`) can be called by unknown code, so its
    arguments read as unknown. A stored value that is unknown is kept as unknown (None), never guessed.
  - Return values. EAX at each RET of f, union over f's returns. A direct `CALL #f` sets EAX to it.
    `RET #n` pops n bytes after the call (stdcall); calls to imports and indirect calls make ESP unknown.

Values: frozenset of ('obj', VT) / ('vptr', VT) / ('fn', addr) / ('sp', k), or None (unknown). A missing
argument or return entry is "no value yet" and reads as unknown until the outer loop fills it in.
The driver of P1.4m is reused (tools_src/receiver_flow.py main_analysis); only the analysis class changes.

Output: extracted_out/receiver-values/ (summary.json, sites.tsv). Nothing from the game is embedded.

Usage:
  python3 -I tools_src/receiver_values.py [--export DIR] [--out DIR]
  python3 -I tools_src/receiver_values.py --selfcheck   (needs the export of mfc_receivers.py and the EXE)
"""
import argparse
import json
import sys
from array import array
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(HERE))
import receiver_flow as rf  # noqa: E402

EXPORT = rf.EXPORT
OUT = ROOT / 'extracted_out' / 'receiver-values'
EXE = ROOT / 'extracted' / 'exe' / 'Ballerburg.exe'
SP = 'sp'
CALLER_SAVED = ('EAX', 'ECX', 'EDX')
STRING_OPS = ('STOSB', 'STOSW', 'STOSD', 'MOVSB', 'MOVSW', 'MOVSD', 'XCHG')

LAST = {}  # the analysis of the last run, for the summary


def sp_of(v):
    """Frame offset when v is exactly one stack address, else None."""
    if v and len(v) == 1:
        (kind, off), = v
        if kind == SP:
            return off
    return None


def has_sp(v):
    return bool(v) and any(kind == SP for kind, _ in v)


def escaped_functions(blocks_by_fn, tables, fns, exe=EXE):
    """Functions that unknown code can reach: vtable slots, immediates and words stored in the image."""
    esc = set()
    for slots in tables.values():
        esc.update(slots)
    for blocks in blocks_by_fn.values():
        for blk in blocks:
            for pc, op, dst, src, _ in blk:
                if op == 'MOV' and src.startswith('#'):
                    imm = rf.imm_of(src)
                    if imm in fns:
                        esc.add(imm)
    if exe.exists():
        data = exe.read_bytes()
        words = array('I')
        words.frombytes(data[:len(data) // 4 * 4])
        esc |= set(words) & fns
    return esc


Base = rf.Analysis  # the P1.4m class, kept before main_values swaps the name


class ValueAnalysis(Base):
    def __init__(self, blocks_by_fn, tables, fns):
        super().__init__(blocks_by_fn, tables, fns)
        self.escaped = escaped_functions(blocks_by_fn, tables, fns)
        self.arg = {}      # (callee, addr) -> frozenset, or None (unknown); absent = no value yet
        self.retv = {}     # fn -> frozenset, or None (unknown); absent = no value yet
        self.retpop = {}   # fn -> bytes popped by its RET (stdcall), None if RETs disagree
        self.nonconv = 0
        for fn, blocks in blocks_by_fn.items():
            pops = set()
            for blk in blocks:
                pc, op, dst, src, _ = blk[-1]
                if op == 'RET':
                    pops.add((rf.imm_of(dst) if dst.startswith('#') else 0) or 0)
            self.retpop[fn] = pops.pop() if len(pops) == 1 else None

    # ---- stores into the value maps: absent = no value yet, None = unknown ----
    @staticmethod
    def _add(store, key, val):
        if store.get(key, frozenset()) is None:
            return
        if val is None or has_sp(val):
            store[key] = None
            return
        store[key] = store.get(key, frozenset()) | val

    def add_arg(self, key, val):
        self._add(self.arg, key, val)

    def add_ret(self, fn, val):
        self._add(self.retv, fn, val)

    # ---- abstract values ----
    def stack_read(self, state, fn, addr):
        esc = state.get('ESC')
        if esc is not None and addr >= esc:
            return None
        stk = state.get('STK') or {}
        if addr in stk:
            return stk[addr]
        if addr >= 4 and not state.get('TA') and fn not in self.escaped:
            return self.arg.get((fn, addr))
        return None

    def value(self, state, src, fn):
        if src in rf.REGS:
            return state.get(src)
        if rf.imm_of(src) is not None:
            return Base.value(self, state, src)
        if src.startswith('@'):
            base, disp = rf.parse_mem(src)
            if base is None:
                return None
            k = sp_of(state.get(base))
            if k is not None:
                return self.stack_read(state, fn, k + disp)
            return Base.value(self, state, src)
        return None

    @staticmethod
    def escape(state, addr=None):
        # a frame address left the function: a callee or memory may write at addr and above (an object
        # starting at addr extends upwards). addr None: unknown frame address, the whole frame escapes.
        k = -10 ** 9 if addr is None else addr
        esc = state.get('ESC')
        state['ESC'] = k if esc is None else min(esc, k)
        state['TA'] = True

    def escape_values(self, state, v):
        for kind, off in v:
            if kind == SP:
                self.escape(state, off)

    # ---- one block ----
    def run_block(self, block, state, fn, record):
        pending = []
        for idx, (pc, op, dst, src, regs) in enumerate(block):
            if op == 'CALL':
                self.do_call(state, fn, pc, dst, record)
                continue
            if op == 'PUSH':
                v = self.value(state, dst, fn)
                if has_sp(v):
                    self.escape_values(state, v)
                    v = None
                k = sp_of(state.get('ESP'))
                if k is None:
                    self.escape(state)                 # a write at an unknown frame address
                    state['ESP'] = None
                    continue
                stk = dict(state.get('STK') or {})
                stk[k - 4] = v
                state['STK'] = stk
                state['ESP'] = frozenset({(SP, k - 4)})
                continue
            if op == 'POP' and rf.reg_of(dst):
                k = sp_of(state.get('ESP'))
                if k is None:
                    self.set_reg(state, rf.reg_of(dst), None, pending)
                    continue
                v = self.stack_read(state, fn, k)
                state['ESP'] = frozenset({(SP, k + 4)})
                self.set_reg(state, rf.reg_of(dst), v, pending)
                continue
            if op == 'LEAVE':
                k = sp_of(state.get('EBP'))
                if k is None:
                    state['ESP'] = None
                    self.set_reg(state, 'EBP', None, pending)
                else:
                    v = self.stack_read(state, fn, k)
                    state['ESP'] = frozenset({(SP, k + 4)})
                    self.set_reg(state, 'EBP', v, pending)
                continue
            if op in ('ADD', 'SUB') and dst == 'ESP':
                k = sp_of(state.get('ESP'))
                imm = rf.imm_of(src)
                if k is not None and imm is not None:
                    state['ESP'] = frozenset({(SP, k + imm if op == 'ADD' else k - imm)})
                else:
                    state['ESP'] = None
                continue
            if op == 'LEA' and rf.reg_of(dst):
                base, disp = rf.parse_mem(src)
                k = sp_of(state.get(base)) if base else None
                self.set_reg(state, rf.reg_of(dst),
                             frozenset({(SP, k + disp)}) if k is not None else None, pending)
                continue
            if op in STRING_OPS or 'REP' in op:
                # implicit memory writes through ESI/EDI: unknown address
                self.escape(state)
            if op == 'MOV' and rf.reg_of(dst):
                self.set_reg(state, rf.reg_of(dst), self.value(state, src, fn), pending)
                continue
            if op == 'MOV' and dst.startswith('@'):
                v = self.value(state, src, fn)
                if has_sp(v):
                    self.escape_values(state, v)
                    v = None
                base, off = rf.parse_mem(dst)
                if base is None:
                    state['TA'] = True          # unknown address form
                    continue
                k = sp_of(state.get(base))
                if k is not None:
                    stk = dict(state.get('STK') or {})
                    stk[k + off] = v
                    state['STK'] = stk
                    continue
                bv = state.get(base)
                if not (bv and all(kind == 'obj' for kind, _ in bv)):
                    state['TA'] = True           # may be an incoming argument slot
                imm = rf.imm_of(src)
                if imm is not None:
                    if off == 0 and imm in self.tables:
                        state[base] = frozenset({('obj', imm)})   # strong update: vptr store
                    continue
                sreg = rf.reg_of(src)
                if sreg and bv:
                    pending.append((bv, off, sreg, idx))
                continue
            if dst.startswith('@') and op not in ('CMP', 'TEST', 'LEA'):
                # any other write to memory (ADD [m],r; FSTP [m]; INC [m] ...)
                base, off = rf.parse_mem(dst)
                k = sp_of(state.get(base)) if base else None
                if k is not None:
                    stk = dict(state.get('STK') or {})
                    stk[k + off] = None
                    state['STK'] = stk
                else:
                    state['TA'] = True
            for r in regs:
                self.set_reg(state, r, None, pending)
        # end of block: field facts from registers that still hold the stored object (P1.4l)
        for bv, off, sreg, idx in pending:
            # object values only: an immediate that is not a function start is not a pointer
            sv = {(k, v) for k, v in (state.get(sreg) or ()) if k in ('obj', 'vptr') or (k == 'fn' and v in self.fns)}
            if sv:
                for kind, vt in bv:
                    if kind == 'obj' and off != 0:
                        self.field.setdefault((vt, off), set()).update(sv)
        return state

    def do_call(self, state, fn, pc, dst, record):
        callee = rf.imm_of(dst) if dst.startswith('#') else None
        if record and dst.startswith('@'):
            base, disp = rf.parse_mem(dst)
            self.calls[pc] = (fn, 'mem', base, disp, state.get(base) if base else None)
        elif record and rf.reg_of(dst):
            self.calls[pc] = (fn, 'reg', rf.reg_of(dst), 0, state.get(rf.reg_of(dst)))
        if callee in self.fns and state.get('ECX'):
            self.entry[callee] |= state['ECX']        # P1.4e/P1.4m `this` channel, unchanged
        esp = sp_of(state.get('ESP'))
        stk = state.get('STK') or {}
        argv = []
        if esp is not None:
            i = 0
            while (esp + 4 * i) in stk and i < 32:    # arg i of the callee is at caller esp + 4i
                argv.append(stk[esp + 4 * i])
                i += 1
        if callee in self.fns:
            for i, v in enumerate(argv):
                self.add_arg((callee, 4 + 4 * i), v)
        for v in [state.get(r) for r in CALLER_SAVED] + argv:
            if has_sp(v):
                self.escape_values(state, v)
        # the callee may write its own argument slots, which are our pushed frame slots
        if esp is not None:
            state['STK'] = {a: (None if a >= esp else v) for a, v in stk.items()}
        if callee in self.fns and esp is not None and self.retpop.get(callee) is not None:
            state['ESP'] = frozenset({(SP, esp + self.retpop[callee])})
        else:
            state['ESP'] = None
        for r in CALLER_SAVED:
            state[r] = None
        if callee in self.fns:
            state['EAX'] = self.retv.get(callee, frozenset())

    # ---- one function ----
    def analyse_fn(self, fn, blocks, record):
        succ, preds = self.build_cfg(blocks)
        n = len(blocks)
        entry = {r: None for r in rf.REGS}
        entry['ESP'] = frozenset({(SP, 0)})
        entry['STK'] = {}
        entry['TA'] = False
        entry['ESC'] = None
        if self.entry.get(fn):
            entry['ECX'] = frozenset(self.entry[fn])
        out = [None] * n
        converged = False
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
                converged = True
                break
        if not converged:
            self.nonconv += 1
        if record:
            for i in range(n):
                if out[i] is None:
                    continue
                inp = dict(entry) if i == 0 else self.merge([out[p] for p in preds[i] if out[p] is not None])
                self.run_block(blocks[i], dict(inp), fn, True)
        return out

    @staticmethod
    def merge(states):
        res = Base.merge(states)
        res['TA'] = any(s.get('TA') for s in states)
        escs = [s.get('ESC') for s in states if s.get('ESC') is not None]
        res['ESC'] = min(escs) if escs else None
        stks = [s.get('STK') or {} for s in states]
        res['STK'] = {}
        for k in set().union(*[set(d) for d in stks]):
            vals = [d.get(k) for d in stks]
            if all(k in d for d in stks) and all(v is not None for v in vals):
                acc = set()
                for v in vals:
                    acc |= v
                res['STK'][k] = frozenset(acc)
            else:
                res['STK'][k] = None
        return res

    def signature(self):
        return (self.size(),
                len(self.arg), sum(len(v) for v in self.arg.values() if v is not None),
                sum(1 for v in self.arg.values() if v is None),
                len(self.retv), sum(len(v) for v in self.retv.values() if v is not None),
                sum(1 for v in self.retv.values() if v is None))

    def run(self, max_rounds=12):
        rnd = 0
        for rnd in range(max_rounds):
            before = self.signature()
            for fn, blocks in self.blocks_by_fn.items():
                out = self.analyse_fn(fn, blocks, False)
                for i, blk in enumerate(blocks):
                    if blk[-1][1] == 'RET' and out[i] is not None:
                        self.add_ret(fn, out[i].get('EAX'))
            after = self.signature()
            print('round %d: %s' % (rnd, after), file=sys.stderr)
            if after == before:
                break
        for fn, blocks in self.blocks_by_fn.items():
            self.analyse_fn(fn, blocks, True)
        LAST['an'] = self
        return rnd + 1


def main_values(export, out):
    """P1.4m's driver with the value-carrying analysis class (rf.main_analysis uses rf.Analysis)."""
    rf.Analysis = ValueAnalysis
    try:
        report, res, rows = rf.main_analysis(export, out)
    finally:
        rf.Analysis = Base
    an = LAST['an']
    report['escaped_functions'] = len(an.escaped)
    report['arg_keys'] = len(an.arg)
    report['arg_keys_unknown'] = sum(1 for v in an.arg.values() if v is None)
    report['arg_values'] = sum(len(v) for v in an.arg.values() if v is not None)
    report['retv_functions'] = len(an.retv)
    report['retv_unknown'] = sum(1 for v in an.retv.values() if v is None)
    report['nonconverged_functions'] = an.nonconv
    (out / 'summary.json').write_text(json.dumps(report, indent=2, sort_keys=True, default=str) + '\n')
    return report, res, rows


def selfcheck():
    if not (EXPORT / 'receivers.tsv').exists():
        sys.exit('run tools_src/mfc_receivers.py first (writes %s)' % EXPORT)
    report, res, rows = main_values(EXPORT, OUT)
    print(json.dumps(report, indent=2, sort_keys=True, default=str))
    assert report['indirect_sites'] == 1554, report['indirect_sites']
    assert report['import_resolved'] == 261, report['import_resolved']
    assert report['receiver_cross_check_disagree'] == 0, report
    assert report['receiver_cross_check_agree'] == 20, report
    # P1.4m result kept: the value channels do not add resolved sites (353), nor object field facts (0)
    assert report['resolved_total_incl_imports'] == 353, report['resolved_total_incl_imports']
    assert report['resolved_exact'] == 75 and report['resolved_bounded'] == 17, report
    assert report['field_facts'] == 0 and report['reg_call_sites_with_value'] == 0, report
    assert report['nonconverged_functions'] == 0, report['nonconverged_functions']
    # new channels: arguments from direct calls and return values (counts asserted from the run)
    assert report['arg_keys'] == 7043 and report['arg_values'] == 1058, (report['arg_keys'], report['arg_values'])
    assert report['arg_keys_unknown'] == 6674, report['arg_keys_unknown']
    assert report['retv_functions'] == 3190 and report['retv_unknown'] == 2733, report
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
        report, _, _ = main_values(Path(a.export), Path(a.out))
        print(json.dumps(report, indent=2, sort_keys=True, default=str))


if __name__ == '__main__':
    main()
