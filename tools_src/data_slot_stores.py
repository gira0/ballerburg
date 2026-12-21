"""P1.4p. Pops of the thunks that jump through a run-time data slot (`jmp dword ptr [slot]` in .data).

P1.4o found 2992 direct calls whose callee has no RET pop in the EXE. Most of them go to thunks like 0x4a1a00
(`jmp dword ptr [0x222b560]`). The slot lies in .data (no file bytes) and is filled at run time: FUN_004a18f0
calls GetProcAddress on d3d_dll.dll for each of the 193 names of the `sgl_*` table and stores the result through
the slot pointer (notes/P2.4h-sgl-loader-pointers.md). So the function in a slot is a DLL export, not an EXE
function, and its pop comes from the DLL. This tool:

  1. Finds the thunks: every function whose only jump is `jmp [slot]` with slot in the EXE's .data (not the IAT).
  2. Looks for absolute stores to those slots in the EXE bytes (C7 05 / 89 /r mod=00 rm=101 / A3). Expected: none,
     because the writer goes through a pointer. The count is reported as evidence.
  3. Maps each slot to its `sgl_*` name (tools_src/sgl_table_survey.py, the slot is the 4 bytes before the name).
  4. Gets the DLL export for that name (d3d_dll.dll export table), and the stdcall pop of the export: the RET
     pops of the function reached from its start by a direct control-flow walk over `objdump -d` output of the
     DLL (jcc/jmp targets inside the function; a direct jump to another export or function start is a tail call
     and takes that function's pops, as in P1.4o). An indirect jump makes the pop unknown.
  5. A thunk gets a pop when its slot's export has exactly one pop. Then the direct calls to that thunk are the
     calls whose frame P1.4o would restore. Nothing is applied to receiver_values here.

Confidence: the pop is read from the DLL's own RET instructions (medium-high). It is not checked in a debugger.
The EXE side is checked by the caller's stack cleanup (see --selfcheck, call 0x4a2126).

Requires: extracted/exe/Ballerburg.exe, extracted/installer/app/d3d_Dll.dll (scripts/extract-installer.sh),
the mfc-receivers export (python3 -I tools_src/mfc_receivers.py), and objdump (binutils).
Output: extracted_out/data-slots/ (summary.json, thunks.tsv, slots.tsv). Nothing from the game is embedded.

Usage:
  python3 -I tools_src/data_slot_stores.py [--export DIR] [--out DIR]
  python3 -I tools_src/data_slot_stores.py --selfcheck
"""
import argparse
import bisect
import json
import re
import struct
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(HERE))
import receiver_flow as rf  # noqa: E402
import receiver_values as rv  # noqa: E402
import mfc_indirect as indirect  # noqa: E402
import mfc_split as split  # noqa: E402
import pe_imports  # noqa: E402
import sgl_table_survey as sgl  # noqa: E402

EXPORT = rf.EXPORT
EXE = ROOT / 'extracted' / 'exe' / 'Ballerburg.exe'
DLL = ROOT / 'extracted' / 'installer' / 'app' / 'd3d_Dll.dll'
OUT = ROOT / 'extracted_out' / 'data-slots'
REGS = ['EAX', 'ECX', 'EDX', 'EBX', 'ESP', 'EBP', 'ESI', 'EDI']
WINDOW = 12
INS_RE = re.compile(r'^\s*([0-9a-f]+):\t(\S+)\s*(.*)$')


def u32(b, o=0):
    return struct.unpack_from('<I', b, o)[0]


def load_context(export):
    """Blocks, vtable tables and function starts, as receiver_flow.main_analysis builds them."""
    blocks_by_fn = rf.load_flow(export / 'flow.tsv')
    seeds, fns, direct = split.load_tsv(export / 'functions.tsv')
    edges, icalls, sites, local, raw_tables = indirect.load_edges(export / 'edges.tsv')
    tables = {int(vt, 16) if isinstance(vt, str) else vt: [int(f, 16) if isinstance(f, str) else f for f in slots]
              for vt, slots in raw_tables.items()}
    tables = {vt: [int(x) for x in slots] for vt, slots in tables.items()}
    fn_ints = {int(k, 16) if isinstance(k, str) else k for k in fns}
    return blocks_by_fn, tables, fn_ints


def data_section(pe):
    """(VA start, VA end) of .data in the image."""
    for name, va, size, rptr, rsize in pe.sections:
        if name == '.data':
            return pe.image_base + va, pe.image_base + va + size
    raise ValueError('no .data section')


def reg_value(block, i, reg):
    """Value of reg just before block[i] from an earlier `mov reg,#imm` in the same block, else None."""
    for k in range(i - 1, -1, -1):
        pc, op, dst, src, regs = block[k]
        if reg in regs:
            if op == 'MOV' and dst == reg and src.startswith('#'):
                return rf.imm_of(src)
            return None
    return None


def scan_stores(blocks_by_fn, fn_ints, exe_bytes, pe):
    """Absolute stores and reads of every flow instruction: {slot: [(kind, pc, fn, value)]}."""
    out = {}
    for fn, blocks in blocks_by_fn.items():
        for block in blocks:
            for i, (pc, op, dst, src, regs) in enumerate(block):
                try:
                    off = pe.rva_to_off(pc - pe.image_base)
                except ValueError:
                    continue
                raw = exe_bytes[off:off + WINDOW]
                if raw[:2] == b'\xc7\x05':
                    out.setdefault(u32(raw, 2), []).append(('store_imm', pc, fn, u32(raw, 6)))
                elif raw[:1] == b'\x89' and (raw[1] & 0xC7) == 0x05:
                    v = reg_value(block, i, REGS[(raw[1] >> 3) & 7])
                    out.setdefault(u32(raw, 2), []).append(('store_reg', pc, fn, v))
                elif raw[:1] == b'\xa3':
                    v = reg_value(block, i, 'EAX')
                    out.setdefault(u32(raw, 1), []).append(('store_reg', pc, fn, v))
                elif raw[:2] in (b'\xff\x25', b'\xff\x15'):
                    out.setdefault(u32(raw, 2), []).append(('read', pc, fn, raw[1]))
    return out


class DllPops:
    """RET pops of the DLL's functions, from a direct control-flow walk over objdump output."""

    def __init__(self, dll):
        self.ins = []              # (va, mnemonic, operands) in address order
        text = subprocess.run(['objdump', '-d', '-M', 'intel', '--no-show-raw-insn', str(dll)],
                              check=True, capture_output=True, text=True).stdout
        for line in text.splitlines():
            m = INS_RE.match(line)
            if m:
                self.ins.append((int(m.group(1), 16), m.group(2), m.group(3).strip()))
        self.index = {va: i for i, (va, _, _) in enumerate(self.ins)}
        self.memo = {}

    def pops(self, start):
        """(sorted pops, complete) for the function at VA start. complete False = indirect jump or unknown flow."""
        if start in self.memo:
            return self.memo[start]
        if start not in self.index:
            return (frozenset(), False)
        rets, complete = set(), True
        stack, seen = [start], set()
        while stack:
            va = stack.pop()
            if va in seen:
                continue
            seen.add(va)
            if va not in self.index:
                complete = False
                continue
            i = self.index[va]
            _, mn, args = self.ins[i]
            nxt = self.ins[i + 1][0] if i + 1 < len(self.ins) else None
            target = None
            if mn.startswith('j') and args:
                tok = args.split()[0]
                if re.fullmatch(r'[0-9a-f]+', tok):
                    target = int(tok, 16)
            if mn == 'ret':
                rets.add(int(args.split()[0], 16) if args else 0)
                continue
            if mn == 'jmp':
                if target is None:
                    complete = False          # jmp reg / jmp [mem]: not followed
                else:
                    stack.append(target)      # a tail call walks into the callee: its RETs are ours too
                continue
            if mn.startswith('j'):
                if target is not None:
                    stack.append(target)
                if nxt is not None:
                    stack.append(nxt)
                continue
            if mn in ('int3', 'hlt', 'ud2'):
                continue
            if nxt is not None:
                stack.append(nxt)
            else:
                complete = False
        res = (frozenset(rets), complete)
        self.memo[start] = res
        return res


def dll_exports(dll):
    """{name: RVA} of the DLL's named exports."""
    b = dll.read_bytes()
    pe = pe_imports.PE(b)
    ex_rva, _ = pe.dirs[0]
    off = pe.rva_to_off(ex_rva)
    names = {}
    aof = struct.unpack_from('<I', b, off + 28)[0]
    aon = struct.unpack_from('<I', b, off + 32)[0]
    aoo = struct.unpack_from('<I', b, off + 36)[0]
    fn_count = struct.unpack_from('<I', b, off + 20)[0]
    name_count = struct.unpack_from('<I', b, off + 24)[0]
    funcs = [struct.unpack_from('<I', b, pe.rva_to_off(aof) + 4 * i)[0] for i in range(fn_count)]
    for i in range(name_count):
        nrva = struct.unpack_from('<I', b, pe.rva_to_off(aon) + 4 * i)[0]
        ordi = struct.unpack_from('<H', b, pe.rva_to_off(aoo) + 2 * i)[0]
        if funcs[ordi]:
            names[pe.cstr(nrva)] = funcs[ordi]
    return names


def main_slots(export, out, exe, dll):
    blocks_by_fn, tables, fn_ints = load_context(export)
    exe_bytes = exe.read_bytes()
    pe = pe_imports.PE(exe_bytes)
    an = rv.ValueAnalysis(blocks_by_fn, tables, fn_ints)     # P1.4o: retpop, thunk_slot, slot_import_pop
    dlo, dhi = data_section(pe)
    # 1. thunks through a .data slot (the IAT is not .data)
    thunk_slot = {fn: s for fn, s in an.thunk_slot.items() if dlo <= s < dhi}
    # 2. evidence: absolute stores to those slots in the EXE
    stores = scan_stores(blocks_by_fn, fn_ints, exe_bytes, pe)
    # 3. slot -> sgl name (the 4 bytes before each name in the EXE's table)
    recs = sgl.load_table(str(exe))
    slot_name = {r['slot']: r['name'] for r in recs}
    # 4. DLL export and its pops
    names = dll_exports(dll)
    dp = DllPops(dll)
    dll_base = 0x5000000
    # direct call sites of each thunk (P1.4o cause 'direct_retpop_unknown')
    calls = {}
    for fn, blocks in blocks_by_fn.items():
        for block in blocks:
            for pc, op, dst, src, regs in block:
                if op == 'CALL' and dst.startswith('#'):
                    t = rf.imm_of(dst)
                    if t in thunk_slot:
                        calls.setdefault(t, []).append(pc)
    thunk_rows, slot_rows = [], {}
    for fn in sorted(thunk_slot):
        slot = thunk_slot[fn]
        name = slot_name.get(slot)
        rva = names.get(name) if name else None
        pops, complete = (None, False)
        if rva is not None:
            p, ok = dp.pops(dll_base + rva)
            pops, complete = sorted(p), ok
        pop = pops[0] if pops and len(pops) == 1 and complete else None
        slot_rows.setdefault(slot, (name, rva, pops, complete, pop))
        thunk_rows.append((fn, slot, name, rva, pops, complete, pop, len(calls.get(fn, []))))
    restored = [r for r in thunk_rows if r[6] is not None]
    report = {
        'thunks_via_data_slot': len(thunk_slot),
        'data_slots': len(slot_rows),
        'slots_named_in_sgl_table': sum(1 for s in slot_rows if slot_rows[s][0]),
        'slots_with_dll_export': sum(1 for s in slot_rows if slot_rows[s][1] is not None),
        'slots_pop_complete': sum(1 for s in slot_rows if slot_rows[s][3]),
        'slots_with_pop': sum(1 for s in slot_rows if slot_rows[s][4] is not None),
        'thunks_with_pop': len(restored),
        'direct_calls_to_data_thunks': sum(r[7] for r in thunk_rows),
        'direct_calls_restored': sum(r[7] for r in restored),
        'absolute_stores_to_slots': sum(len([e for e in stores.get(s, []) if e[0] != 'read']) for s in slot_rows),
        'dll_exports': len(names),
    }
    out.mkdir(parents=True, exist_ok=True)
    (out / 'summary.json').write_text(json.dumps(report, indent=2, sort_keys=True) + '\n')
    with open(out / 'thunks.tsv', 'w', encoding='utf-8') as fh:
        fh.write('thunk\tslot\tname\tdll_rva\tdll_pops\tcomplete\tpop\tdirect_calls\n')
        for fn, slot, name, rva, pops, complete, pop, ncalls in thunk_rows:
            fh.write('%08x\t%08x\t%s\t%s\t%s\t%d\t%s\t%d\n' % (
                fn, slot, name or '-', '-' if rva is None else '%x' % rva,
                ','.join(map(str, pops)) if pops else '-', int(complete), '-' if pop is None else pop, ncalls))
    with open(out / 'slots.tsv', 'w', encoding='utf-8') as fh:
        fh.write('slot\tname\tabsolute_stores\treads\n')
        for s in sorted(slot_rows):
            ev = stores.get(s, [])
            fh.write('%08x\t%s\t%d\t%d\n' % (s, slot_rows[s][0] or '-',
                                             len([e for e in ev if e[0] != 'read']),
                                             len([e for e in ev if e[0] == 'read'])))
    return report, thunk_rows, slot_rows, dp, names


def selfcheck(report, dp, names, thunk_rows, blocks_by_fn):
    # Pops read from the DLL: sgl_LoadOdinMesh (behind thunk 0x4a1a00, 499 call sites in P1.4o) and sgl_BeginScene
    # ret 0. sgl_LoadObject has an indirect jump (no complete walk): it is not claimed.
    assert dp.pops(0x5000000 + names['sgl_LoadOdinMesh']) == (frozenset({0}), True)
    assert dp.pops(0x5000000 + names['sgl_BeginScene']) == (frozenset({0}), True)
    row = {r[0]: r for r in thunk_rows}
    assert row[0x4a1a00][2] == 'sgl_LoadOdinMesh' and row[0x4a1a00][6] == 0, row.get(0x4a1a00)
    # EXE side: the call to sgl_LoadObject through its slot at 0x4a2124 is cdecl (four pushes, caller pops 16):
    # `ADD ESP,#10` right after the call. This is the caller side of the cdecl convention the DLL data suggests.
    ops = {pc: (op, dst, src) for blocks in blocks_by_fn.values() for blk in blocks for pc, op, dst, src, _ in blk}
    assert ops[0x4a2124][0] == 'CALL' and ops[0x4a212a] == ('ADD', 'ESP', '#10'), (ops.get(0x4a2124), ops.get(0x4a212a))
    assert report['data_slots'] == 82 and report['slots_with_pop'] == 66, report
    assert report['absolute_stores_to_slots'] == 0, report
    assert report['direct_calls_restored'] == 2458, report
    print('selfcheck: ok')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--export', type=Path, default=EXPORT)
    ap.add_argument('--out', type=Path, default=OUT)
    ap.add_argument('--exe', type=Path, default=EXE)
    ap.add_argument('--dll', type=Path, default=DLL)
    ap.add_argument('--selfcheck', action='store_true')
    a = ap.parse_args()
    report, thunk_rows, _, dp, names = main_slots(a.export, a.out, a.exe, a.dll)
    print(json.dumps(report, indent=2, sort_keys=True))
    if a.selfcheck:
        selfcheck(report, dp, names, thunk_rows, load_context(a.export)[0])


if __name__ == '__main__':
    main()
