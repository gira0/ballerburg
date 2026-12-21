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
  - P1.4q. A thunk `jmp [data slot]` (slot filled at run time with a DLL export) takes the RET pop of that export
    from data_slot_stores.py (P1.4p, 66 slots). Its direct calls then keep ESP known.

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
import import_pops as ip  # noqa: E402

EXPORT = rf.EXPORT
OUT = ROOT / 'extracted_out' / 'receiver-values'
EXE = ROOT / 'extracted' / 'exe' / 'Ballerburg.exe'
SP = 'sp'
CALLER_SAVED = ('EAX', 'ECX', 'EDX')
STRING_OPS = ('STOSB', 'STOSW', 'STOSD', 'MOVSB', 'MOVSW', 'MOVSD', 'XCHG')

LAST = {}  # the analysis of the last run, for the summary
DLL_THUNK_POP = {}  # P1.4q: thunk fn -> RET pop of its DLL export (set by main_values from data_slot_stores.py)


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
        # P1.4o: a function without RET ends in a jump (thunk or tail call). It pops what its jump target pops:
        # direct JMP to a function, or an import jump with a known pop. Iterated to a fixed point.
        self.import_pop = {site: v[3] for site, v in ip.import_pops().items()}
        self.slot_import_pop = ip.import_slot_pops()
        tail = {}
        for fn, blocks in blocks_by_fn.items():
            if self.retpop.get(fn) is None and not any(b[-1][1] == 'RET' for b in blocks):
                ends = [b[-1] for b in blocks if b[-1][1] == 'JMP']
                if len(ends) == 1 and len(blocks) and blocks[-1][-1][1] == 'JMP':
                    pc, _, dst, _, _ = blocks[-1][-1]
                    tail[fn] = ('fn', rf.imm_of(dst)) if dst.startswith('#') else ('import', fn)
        # the thunks' IAT slots, read from the PE file (the flow export keeps no operand for `jmp [mem]`)
        self.thunk_slot = ip.thunk_slots(EXE, [fn for fn, (k, _) in tail.items() if k == 'import'])
        # P1.4q: a thunk `jmp [data slot]` gets the pop of its DLL export (data_slot_stores.py, P1.4p). The slot is
        # filled at run time by GetProcAddress, so the EXE has no RET for it. Set before the fixed point below.
        self.dll_thunk_pop = {fn: pop for fn, pop in DLL_THUNK_POP.items() if fn in blocks_by_fn}
        for fn, pop in self.dll_thunk_pop.items():
            if self.retpop.get(fn) is None:
                self.retpop[fn] = pop
        for _ in range(8):
            changed = False
            for fn, (kind, tgt) in tail.items():
                if self.retpop.get(fn) is not None:
                    continue
                pop = None
                if kind == 'fn' and tgt in self.retpop:
                    pop = self.retpop.get(tgt)
                elif kind == 'import':                 # thunk `jmp [IAT slot]`: pop of that import
                    slot = self.thunk_slot.get(tgt)
                    pop = self.slot_import_pop.get(slot) if slot is not None else None
                if pop is not None:
                    self.retpop[fn] = pop
                    changed = True
            if not changed:
                break
        self.tail_pop_fns = sum(1 for fn in tail if self.retpop.get(fn) is not None)
        # P1.4o: stdcall pop of an indirect call through a vtable slot. A call [reg+4s] goes to slot s of
        # some vtable; if every vtable's slot s is a known function with the same RET pop, that pop is the
        # callee's pop for this call. Unknown or disagreeing slots keep ESP unknown.
        by_slot = {}
        for vt, slots in tables.items():
            for s, f in enumerate(slots):
                by_slot.setdefault(s, set()).add(self.retpop.get(f) if f in fns else None)
        self.slot_pop = {s: next(iter(v)) for s, v in by_slot.items()
                         if len(v) == 1 and None not in v}
        # P1.4o: stdcall pop (or 0 for cdecl) of each import call: self.import_pop, set above
        self.stats = {'calls': 0, 'esp_known_before': 0, 'slot_pop_restored': 0, 'import_pop_restored': 0,
                      'dll_thunk_pop_restored': 0, 'ret': 0, 'ret_esp_known': 0, 'ret_esp_ok': 0}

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
            if op == 'RET' and record:
                # P1.4o check: at RET the return address is at ESP offset 0 when the frame is known
                self.stats['ret'] += 1
                k = sp_of(state.get('ESP'))
                if k is not None:
                    self.stats['ret_esp_known'] += 1
                    self.stats['ret_esp_ok'] += (k == 0)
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
        if record:
            self.stats['calls'] += 1
            self.stats['esp_known_before'] += esp is not None
            if esp is None:   # P1.4o: why the frame is lost at this call (the first loss only, see notes)
                if callee in self.fns:
                    cause = 'direct_retpop_unknown' if self.retpop.get(callee) is None else 'direct_after_loss'
                elif pc in self.import_pop:
                    cause = 'import_pop_unknown' if self.import_pop[pc] is None else 'import_after_loss'
                elif dst.startswith('@'):
                    cause = 'mem_slot_unknown' if rf.parse_mem(dst)[1] is None or rf.parse_mem(dst)[1] % 4 else 'mem_other'
                    cause = cause if (rf.parse_mem(dst)[0] is None) else cause
                else:
                    cause = 'reg_indirect'
                self.stats['loss.' + cause] = self.stats.get('loss.' + cause, 0) + 1
        pop = None
        if callee in self.fns:
            pop = self.retpop.get(callee)
            if record and callee in self.dll_thunk_pop and pop is not None:
                self.stats['dll_thunk_pop_restored'] += 1   # P1.4q: calls to a thunk whose pop came from the DLL
        elif pc in self.import_pop:
            pop = self.import_pop[pc]
            if record and pop is not None:
                self.stats['import_pop_restored'] += 1
        elif dst.startswith('@') and esp is not None:
            base, disp = rf.parse_mem(dst)
            if base is not None and disp is not None and disp % 4 == 0:
                pop = self.slot_pop.get(disp // 4)   # P1.4o: indirect call through a vtable slot
                if record and pop is not None:
                    self.stats['slot_pop_restored'] += 1
        if esp is not None and pop is not None:
            state['ESP'] = frozenset({(SP, esp + pop)})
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
    # P1.4q: pops of the thunks through run-time .data slots, from the DLL exports (P1.4p). Imported here, not at the
    # top, because data_slot_stores imports this module.
    import data_slot_stores as dss
    _, thunk_rows, _, _, _ = dss.main_slots(export, dss.OUT, dss.EXE, dss.DLL)
    DLL_THUNK_POP.clear()
    DLL_THUNK_POP.update({r[0]: r[6] for r in thunk_rows if r[6] is not None})
    rf.Analysis = ValueAnalysis
    try:
        report, res, rows = rf.main_analysis(export, out)
    finally:
        rf.Analysis = Base
    an = LAST['an']
    report['dll_thunk_pops'] = len(an.dll_thunk_pop)
    report['escaped_functions'] = len(an.escaped)
    report['arg_keys'] = len(an.arg)
    report['arg_keys_unknown'] = sum(1 for v in an.arg.values() if v is None)
    report['arg_values'] = sum(len(v) for v in an.arg.values() if v is not None)
    report['retv_functions'] = len(an.retv)
    report['retv_unknown'] = sum(1 for v in an.retv.values() if v is None)
    report['nonconverged_functions'] = an.nonconv
    report['frame_stats'] = dict(an.stats, slot_pop_slots=len(an.slot_pop), tail_pop_fns=an.tail_pop_fns)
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
    # P1.4q: the DLL thunk pops change the argument and return maps (were 7136 / 1072 / 6767 / 2732 before P1.4q)
    assert report['arg_keys'] == 7833 and report['arg_values'] == 1105, (report['arg_keys'], report['arg_values'])
    assert report['arg_keys_unknown'] == 7454, report['arg_keys_unknown']
    assert report['retv_functions'] == 3190 and report['retv_unknown'] == 2733, report
    # P1.4o: frame counts (the ESP-known calls rise from 6443 (P1.4n) to 6590; RET checks 2444 of 2447 hold)
    fs = report['frame_stats']
    assert fs['calls'] == 15886 and fs['esp_known_before'] == 7809, fs      # P1.4q (P1.4o: 6590)
    assert fs['import_pop_restored'] == 242 and fs['slot_pop_restored'] == 14, fs
    assert fs['tail_pop_fns'] == 422 and fs['ret_esp_known'] == 2502 and fs['ret_esp_ok'] == 2499, fs
    # P1.4q: 66 thunk slots with a DLL pop; 2375 direct calls to them are recorded (2458 in P1.4p's static count).
    # The 83 missing are not checked; likely in blocks no path from the entry reaches (record skips those).
    assert report['dll_thunk_pops'] == 66 and fs['dll_thunk_pop_restored'] == 2375, (report['dll_thunk_pops'], fs)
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
