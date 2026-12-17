# P1.4e: type the receiver (`this`) of vtable and register calls across callers.
# P1.4d resolved 0 call sites, because the class of `this` is visible only in the callers.
# This pass adds the interprocedural step, in four rules (all checked per basic block, linear):
#   R1 constructor: a function that stores a vtable VT into [ECX+0] (ECX = its `this`) has
#      class VT. The last such store in the function is its vtable (MSVC order: base, then own).
#   R2 object: after `call C` with ECX = object O and C a constructor, O holds VT. A later
#      `mov X,[O]` and `call [X+4k]` (same block) calls slot k of VT.
#   R3 receiver set: for each function F, the vtables its `this` can hold is the union of the
#      VT of every direct call site `call F` whose ECX holds an object of known VT (R2); a site
#      that forwards the caller's own `this` adds the caller's set. A function whose set is not
#      complete (a call with ECX unknown, or an address-taken function that is not in a vtable)
#      is "open". For a virtual function (in some vtable) the bound "every vtable that contains
#      F" is added, because an object dispatching to F must have such a vtable.
#   R4 `mov X,[ECX]; call [X+4k]` in F (the entry `this`) calls slot k of every vtable in F's set,
#      if F is not open and every vtable in the set has slot k.
# Inputs: `objdump -d -M intel` of the exe, and the TSV files of tools_src/mfc_indirect.py
# (functions.tsv, edges.tsv). Output goes to extracted_out/ (gitignored). Rules are sound for the
# vtables the code references (a vtable only reached through data is missing, as in P1.4d).
# Usage: python3 -I tools_src/mfc_receiver.py [<Ballerburg.exe>] [--from DIR] [--out DIR] [--selfcheck]
#   --from DIR  output of tools_src/mfc_indirect.py (default extracted_out/mfc-indirect)
import bisect
import json
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)  # python -I does not put the script directory on sys.path
import mfc_split as ms  # noqa: E402
import mfc_indirect as mi  # noqa: E402

LINE = re.compile(r'^\s*([0-9a-f]+):\t[0-9a-f ]+\t(\S+)\s*(.*)$')
REG_ALIAS = {'eax': 'eax', 'ecx': 'ecx', 'edx': 'edx', 'ebx': 'ebx', 'esp': 'esp', 'ebp': 'ebp',
             'esi': 'esi', 'edi': 'edi', 'ax': 'eax', 'al': 'eax', 'ah': 'eax', 'cx': 'ecx',
             'cl': 'ecx', 'ch': 'ecx', 'dx': 'edx', 'dl': 'edx', 'dh': 'edx', 'bx': 'ebx',
             'bl': 'ebx', 'bh': 'ebx', 'sp': 'esp', 'bp': 'ebp', 'si': 'esi', 'sil': 'esi',
             'di': 'edi', 'dil': 'edi'}
VOLATILE = ('eax', 'ecx', 'edx')
NO_WRITE = ('cmp', 'test', 'push', 'jmp', 'call', 'ret', 'retn', 'nop')
CLOBBER_EAX_EDX = ('cdq', 'cdqe', 'mul', 'div', 'idiv')


def split_ops(text):
    """Intel operands split on commas outside brackets."""
    ops, depth, cur = [], 0, ''
    for ch in text:
        if ch == '[':
            depth += 1
        elif ch == ']':
            depth -= 1
        if ch == ',' and depth == 0:
            ops.append(cur.strip())
            cur = ''
        else:
            cur += ch
    if cur.strip():
        ops.append(cur.strip())
    return ops


def parse_disasm(text):
    """[(addr, mnemonic, [operands])] in address order, from `objdump -d -M intel` output."""
    out = []
    for line in text.splitlines():
        m = LINE.match(line)
        if m:
            out.append((int(m.group(1), 16), m.group(2), split_ops(m.group(3)) if m.group(3) else []))
    return out


def reg_of(op):
    return REG_ALIAS.get(op)


def mem_of(op):
    """(base register or None, displacement, indexed) for a memory operand, or None."""
    if 'PTR' in op:
        op = op.split('PTR', 1)[1].strip()
    if op.startswith('ds:'):
        op = op[3:]
    if not op.startswith('['):
        if re.fullmatch(r'0x[0-9a-f]+', op):
            return None, int(op, 16), False  # absolute address (import slot)
        return None
    inner = op[1:op.index(']')].replace(' ', '')
    base, disp, indexed = None, 0, '*' in inner
    for tok in re.split(r'(?=[+-])', inner):
        if not tok:
            continue
        sign = -1 if tok.startswith('-') else 1
        t = tok.lstrip('+-')
        if t in REG_ALIAS and sign == 1 and base is None and not indexed and t in ('eax', 'ecx', 'edx', 'ebx', 'esp', 'ebp', 'esi', 'edi'):
            base = t
        elif re.fullmatch(r'0x[0-9a-f]+', t):
            disp += sign * int(t, 16)
        else:
            indexed = True  # second register, scaled index or symbol: not a plain [base+disp]
    return base, disp, indexed


def imm_of(op):
    m = re.fullmatch(r'0x([0-9a-f]+)', op)
    return int(m.group(1), 16) if m else None


def direct_target(op):
    """Target of a direct call/jump operand ('0x4d1fdc' or '4d1fdc <name>'), or None."""
    if 'PTR' in op or op.startswith('['):
        return None
    m = re.match(r'^(?:0x)?([0-9a-f]+)(?:\s*<.*>)?$', op)
    if not m or reg_of(op):
        return None
    return int(m.group(1), 16)


class Receiver:
    def __init__(self, insns, fns, vtables, taken):
        self.fns = sorted(fns)
        self.fnset = set(fns)
        self.vtables = vtables            # {vt: [slot function entries]}
        self.taken = taken                # address-taken function entries (table or addr edges)
        self.targets = {a for a, m, ops in insns if m.startswith('j') and ops and direct_target(ops[0]) is not None}
        self.bodies = {}
        for a, m, ops in insns:
            i = bisect.bisect_right(self.fns, a) - 1
            if i >= 0:
                self.bodies.setdefault(self.fns[i], []).append((a, m, ops))
        self.ctor_vt = {}
        self.calls = []        # (caller, callee, kind, vt or None)
        self.local = []        # (site, caller, kind, target) kind: vcall or fcall
        self.thiscalls = []    # (site, caller, slot)
        self.unresolved = []   # (site, caller, kind) computed call sites not resolved here
        self.imports = 0

    def run(self):
        for f, body in self.bodies.items():
            self.walk(f, body, pass1=True)
        for f, body in self.bodies.items():
            self.walk(f, body, pass1=False)

    def walk(self, f, body, pass1):
        regs, objs, stores = {'ecx': ('this',)}, {}, []
        ended = False
        for a, m, ops in body:
            if a != f and (a in self.targets or ended):
                regs, objs = {}, {}
            ended = m in ('jmp', 'ret', 'retn')
            if m == 'mov' and len(ops) == 2:
                self.mov(ops, regs, objs, stores)
            elif m == 'lea' and len(ops) == 2 and reg_of(ops[0]):
                mm, d = mem_of(ops[1]), reg_of(ops[0])
                regs[d] = None
                if mm and mm[0] == 'esp' and not mm[2]:
                    regs[d] = ('id', ('stk', mm[1]))
                elif mm and mm[0] and mm[1] == 0 and not mm[2] and regs.get(mm[0]):
                    regs[d] = regs[mm[0]]
            elif m == 'call' and ops:
                if pass1:
                    continue
                self.call(f, a, ops[0], regs, objs)
            elif m.startswith('j') or m in NO_WRITE:
                pass
            elif m in CLOBBER_EAX_EDX:
                regs['eax'] = regs['edx'] = None
            elif ops and reg_of(ops[0]):
                regs[reg_of(ops[0])] = None
        if pass1 and stores:
            self.ctor_vt[f] = stores[-1]

    def mov(self, ops, regs, objs, stores):
        dst, src = ops
        d = reg_of(dst)
        if d:
            s = reg_of(src)
            if s:
                regs[d] = regs.get(s)
                return
            imm = imm_of(src)
            if imm is not None and imm in self.fnset:
                regs[d] = ('fn', imm)
                return
            sm = mem_of(src)
            if sm and sm[0] and sm[1] == 0 and not sm[2]:
                v = regs.get(sm[0])  # R2: vptr of an object, or of this
                if v and v[0] == 'id' and v[1] in objs:
                    regs[d] = ('vptr', v[1])
                    return
                if v == ('this',):
                    regs[d] = ('vptr', 'this')
                    return
            regs[d] = None
            return
        dm = mem_of(dst)
        if dm and dm[0] and dm[1] == 0 and not dm[2]:
            imm = imm_of(src)
            v = regs.get(dm[0])
            if imm is not None and imm in self.vtables:
                if v == ('this',):
                    stores.append(imm)          # R1
                elif v and v[0] == 'id':
                    objs[v[1]] = imm            # R2

    def call(self, f, a, tgt, regs, objs):
        t = direct_target(tgt)
        if t is not None and t in self.fnset:
            ecx = regs.get('ecx')
            if ecx == ('this',):
                kind, vt = 'this', None
            elif ecx and ecx[0] == 'id' and ecx[1] in objs:
                kind, vt = 'vt', objs[ecx[1]]
            elif ecx and ecx[0] == 'id' and t in self.ctor_vt:
                kind, vt = 'fresh', None   # constructing an object: its vptr is set by the ctor
            else:
                kind, vt = 'unknown', None
            self.calls.append((f, t, kind, vt))
            if t in self.ctor_vt and ecx and ecx[0] == 'id':
                objs[ecx[1]] = self.ctor_vt[t]  # R2
        else:
            mm = mem_of(tgt)
            if mm and mm[0] is None and not mm[2]:
                self.imports += 1
            elif mm and mm[0] and not mm[2]:
                v = regs.get(mm[0])
                k = mm[1] // 4 if mm[1] >= 0 and mm[1] % 4 == 0 else None
                if v and v[0] == 'vptr' and v[1] in objs and k is not None:
                    slots = self.vtables.get(objs[v[1]], [])
                    if k < len(slots):
                        self.local.append((a, f, 'vcall', slots[k]))
                    else:
                        self.unresolved.append((a, f, 'mem'))
                elif v == ('vptr', 'this') and k is not None:
                    self.thiscalls.append((a, f, k))
                else:
                    self.unresolved.append((a, f, 'mem'))
            else:
                r = reg_of(tgt)
                v = regs.get(r) if r else None
                if v and v[0] == 'fn':
                    self.local.append((a, f, 'fcall', v[1]))
                else:
                    self.unresolved.append((a, f, 'reg'))
        for r in VOLATILE:
            regs[r] = None

    def solve(self):
        """R3: receiver sets per function, fixed point over the direct call sites."""
        taken_in_table = {f for slots in self.vtables.values() for f in slots}
        S = {f: set() for f in self.fns}
        U = {f: False for f in self.fns}
        for vt, slots in self.vtables.items():
            for f in set(slots):
                if f in S:
                    S[f].add(vt)  # bound: every vtable that holds f
        for f in self.fns:
            if f in self.taken and f not in taken_in_table:
                U[f] = True      # callable from any unknown site
        changed = True
        while changed:
            changed = False
            for caller, callee, kind, vt in self.calls:
                if callee not in S:
                    continue
                before = (len(S[callee]), U[callee])
                if kind == 'vt':
                    S[callee].add(vt)
                elif kind == 'this':
                    S[callee] |= S.get(caller, set())
                    U[callee] = U[callee] or U.get(caller, True)
                elif kind == 'unknown':
                    U[callee] = True
                if (len(S[callee]), U[callee]) != before:
                    changed = True
        return S, U, taken_in_table

    def resolve_this(self, S, U):
        """R4: thiscalls resolved to the slot of every vtable in the receiver set."""
        resolved, targets, kinds = [], [], {'complete': 0, 'bound': 0}
        left = []
        for site, f, k in self.thiscalls:
            if U.get(f) or not S.get(f):
                left.append((site, f, 'this-open'))
                continue
            cands, ok = set(), True
            for vt in S[f]:
                slots = self.vtables[vt]
                if k < len(slots):
                    cands.add(slots[k])
                else:
                    ok = False
            if not ok or not cands:
                left.append((site, f, 'this-noslot'))
                continue
            resolved.append((site, f, k))
            for t in sorted(cands):
                targets.append((f, t, site))
        return resolved, targets, left


def main(argv):
    out_dir = ms.arg_value(argv, '--out', os.path.join(ROOT, 'extracted_out', 'mfc-receiver'))
    src = ms.arg_value(argv, '--from', os.path.join(ROOT, 'extracted_out', 'mfc-indirect'))
    if '--selfcheck' in argv:
        out_dir = os.path.join(ROOT, 'extracted_out', 'mfc-receiver-selfcheck')
    out_dir, src = os.path.abspath(out_dir), os.path.abspath(src)
    os.makedirs(out_dir, exist_ok=True)
    exe = next((a for a in argv[1:] if a.lower().endswith('.exe')),
               os.path.join(ROOT, 'extracted', 'exe', 'Ballerburg.exe'))
    exe = os.path.abspath(exe)

    seeds, fn_map, direct = ms.load_tsv(os.path.join(src, 'functions.tsv'))
    edge_list, icalls, _, _, vt_raw = mi.load_edges(os.path.join(src, 'edges.tsv'))
    fns = {int(k, 16) for k in fn_map if k.startswith('0x')}
    vtables = {int(v, 16): [int(s, 16) for s in slots if s.startswith('0x') and int(s, 16) in fns]
               for v, slots in vt_raw.items() if v.startswith('0x')}
    vtables = {v: s for v, s in vtables.items() if s}
    taken = {int(b, 16) for _, b, _ in edge_list if b.startswith('0x') and int(b, 16) in fns}

    text = subprocess.check_output(['objdump', '-d', '-M', 'intel', exe]).decode('utf-8', 'replace')
    rc = Receiver(parse_disasm(text), fns, vtables, taken)
    rc.run()
    S, U, in_table = rc.solve()
    resolved, targets, left = rc.resolve_this(S, U)

    local_v = [s for s in rc.local if s[2] == 'vcall']
    local_f = [s for s in rc.local if s[2] == 'fcall']
    kinds = {}
    for _, _, kind, _ in rc.calls:
        kinds[kind] = kinds.get(kind, 0) + 1
    open_f = sum(1 for f in fns if U[f])
    summary = {
        'functions': len(fns),
        'vtables_used': len(vtables),
        'ctor_functions': len(rc.ctor_vt),
        'direct_call_sites': len(rc.calls),
        'direct_call_kinds': kinds,
        'local_vcall': len(local_v),
        'local_fcall': len(local_f),
        'this_vcall_sites': len(rc.thiscalls),
        'this_vcall_resolved': len(resolved),
        'this_vcall_left': {k: sum(1 for x in left if x[2] == k) for k in ('this-open', 'this-noslot')},
        'receiver_open_functions': open_f,
        'receiver_known_functions': sum(1 for f in fns if S[f] and not U[f]),
        'computed_sites_left': {k: sum(1 for x in rc.unresolved if x[2] == k) for k in ('reg', 'mem')},
        'imports_called': rc.imports,
        'new_edges': len({(a, b) for a, b, _ in targets}) + len({(a, b) for a, b, _, _ in rc.local}),
    }
    with open(os.path.join(out_dir, 'edges-receiver.tsv'), 'w', encoding='utf-8') as fh:
        for f, t, site in targets:
            fh.write('rvcall\t%#x\t%#x\t%#x\n' % (site, f, t))
        for site, f, kind, t in rc.local:
            fh.write('%s\t%#x\t%#x\t%#x\n' % (kind, site, f, t))
    # split with the proven edges of P1.4c/P1.4d plus the receiver edges of this pass
    with open(os.path.join(src, 'mfc', 'mfc_classes.json'), encoding='utf-8') as fh:
        sig = json.load(fh)
    valid = [(s_['va'], s_['owners']) for s_ in sig['seeds']
             if seeds.get(ms.key(s_['va']), ('', ''))[1] == ms.key(s_['va'])]
    fn_keys = {ms.key(hex(f)) for f in fns}
    proven = direct + [(a, b) for a, b, _ in edge_list]
    proven += [(ms.key(hex(f)), ms.key(hex(t))) for f, t, _ in targets]
    proven += [(ms.key(hex(f)), ms.key(hex(t))) for _, f, _, t in rc.local]
    base_part = ms.classify(valid, fn_map, direct + [(a, b) for a, b, _ in edge_list])[0]
    part = ms.classify(valid, fn_map, proven)[0]
    summary['partition_before_receiver'] = base_part
    summary['partition_with_receiver'] = part
    with open(os.path.join(out_dir, 'receiver-summary.json'), 'w', encoding='utf-8') as fh:
        json.dump(summary, fh, indent=2, sort_keys=True)
        fh.write('\n')
    print(json.dumps(summary, indent=2, sort_keys=True))
    return summary, rc, resolved, targets, left, S, U


def selfcheck(argv):
    """Asserts the numbers of notes/P1.4e-receiver-types.md (local exe, objdump + mfc-indirect run)."""
    summary = main(argv)[0]
    assert summary['functions'] == 3764, summary['functions']
    assert summary['vtables_used'] == 117, summary['vtables_used']
    assert summary['ctor_functions'] == 146, summary['ctor_functions']
    assert summary['direct_call_sites'] == 15198, summary['direct_call_sites']
    assert summary['this_vcall_sites'] == 39, summary['this_vcall_sites']
    assert summary['this_vcall_resolved'] == 19, summary['this_vcall_resolved']
    assert summary['this_vcall_left'] == {'this-noslot': 0, 'this-open': 20}, summary['this_vcall_left']
    assert summary['local_vcall'] == 0 and summary['local_fcall'] == 0, summary
    assert summary['new_edges'] == 22, summary['new_edges']
    assert summary['computed_sites_left'] == {'mem': 827, 'reg': 834}, summary['computed_sites_left']
    assert summary['imports_called'] == 2224, summary['imports_called']
    before, after = summary['partition_before_receiver'], summary['partition_with_receiver']
    assert before == after, (before, after)
    assert after['game'] == 78 and after['other'] == 2347 and after['mfc'] == 905, after
    print('selfcheck ok')


if __name__ == '__main__':
    if '--selfcheck' in sys.argv:
        selfcheck(sys.argv)
    else:
        main(sys.argv)
