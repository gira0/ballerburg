"""P1.4e. Track x86 receivers through direct calls, keeping each entry context separate.

Run python3 -I tools_src/mfc_receivers.py [--selfcheck] from the checkout.
Use --reuse to iterate over a previous export of the same executable.
"""
import argparse
import struct
import json
import os
import subprocess
import sys
import tempfile
from collections import defaultdict, deque
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
OUT = ROOT / 'extracted_out' / 'mfc-receivers'
EXE = ROOT / 'extracted' / 'exe' / 'Ballerburg.exe'
sys.path.insert(0, str(HERE))
import mfc_indirect as indirect
import mfc_signatures as signatures
import mfc_split as split
from pe_imports import PE


def export():
    """Use P1.4d's seed set, functions and table discovery in the same Ghidra project."""
    OUT.mkdir(parents=True, exist_ok=True)
    _, _, seeds, *_ = signatures.run(str(EXE), str(OUT))
    seed_file = OUT / 'seeds.txt'
    seed_file.write_text(''.join(f'{va:#x}\n' for va in seeds))
    headless = Path(split.ghidra_dir()) / 'support' / 'analyzeHeadless'
    env = os.environ.copy()
    if (ROOT / 'tools/jdk').is_dir():
        env['JAVA_HOME'] = str(ROOT / 'tools/jdk')
    log = OUT / 'ghidra.log'
    with tempfile.TemporaryDirectory(dir=OUT) as tmp, log.open('w') as stream:
        cmd = [headless, tmp, 'receivers', '-import', EXE, '-scriptPath', HERE / 'ghidra']
        files = ['functions.tsv', 'edges.tsv', 'flow.tsv']
        scripts = ['CreateMfcFunctions', 'ExportIndirectEdges', 'ExportReceiverFlow']
        for name, file in zip(scripts, files):
            cmd.extend(['-postScript', name + '.java'])
            if name == 'CreateMfcFunctions':
                cmd.append(seed_file)
            cmd.append(Path(tmp) / file)
        rc = subprocess.call(cmd + ['-deleteProject'], env=env, stdout=stream, stderr=subprocess.STDOUT)
        if rc or any(not (Path(tmp) / file).is_file() for file in files):
            sys.exit(f'Ghidra export failed, see {log}')
        for file in files:
            (Path(tmp) / file).replace(OUT / file)



def memory(operand):
    if operand.startswith('@') and ':' in operand:
        base, offset = operand[1:].split(':')
        return base, int(offset)
    return None, None


def load_blocks():
    blocks = defaultdict(list)
    with (OUT / 'flow.tsv').open() as stream:
        for line in stream:
            fn, pc, start, op, dst, src, writes = line.rstrip('\n').split('\t')
            if start == '1':
                block = []
                blocks[int(fn, 16)].append(block)
            block.append((int(pc, 16), op, dst, src, writes.split(',')))
    return blocks


def trace(block, channel, start=0):
    """Follow one receiver within a block, assuming stable vptrs across calls.

    A register value is an object pointer, a vptr loaded from that object, or
    a slot loaded from that vptr. Frame offsets are relative to the entry ESP.
    """
    regs = {channel: 'obj'} if channel != 'arg1' else {}
    frame = {'ESP': 0}
    stack = {4: 'obj'} if channel == 'arg1' else {}
    for pc, op, dst, src, writes in block[start:]:
        def read(arg):
            base, disp = memory(arg)
            if base in frame:
                return stack.get(frame[base] + disp)
            if regs.get(base) == 'obj' and disp == 0:
                return 'vptr'
            if regs.get(base) == 'vptr' and disp >= 0 and disp % 4 == 0:
                return disp // 4
            return regs.get(arg)

        if op == 'CALL':
            if dst.startswith('#'):
                target = int(dst[1:], 16)
                if regs.get('ECX') == 'obj':
                    yield pc, 'ECX', target
                if 'ESP' in frame and stack.get(frame['ESP']) == 'obj':
                    yield pc, 'arg1', target
            else:
                slot = read(dst)
                if isinstance(slot, int):
                    yield pc, 'mem' if dst.startswith('@') else 'reg', slot
            # Conditional on the callee preserving the object's type and lifetime.
            regs = {r: v for r, v in regs.items() if r in ('ESI', 'EDI', 'EBX', 'EBP')}
            stack.clear()
            frame = {'ESP': 0}
            continue

        if op == 'PUSH' and 'ESP' in frame:
            value = read(dst)
            frame['ESP'] -= 4
            stack[frame['ESP']] = value
            continue
        if op == 'POP' and 'ESP' in frame and dst != 'ESP':
            value = stack.pop(frame['ESP'], None)
            frame['ESP'] += 4
            frame.pop(dst, None)
            regs[dst] = value
            continue
        if op in ('SUB', 'ADD') and dst == 'ESP' and src.startswith('#') and 'ESP' in frame:
            frame['ESP'] += (1 if op == 'ADD' else -1) * int(src[1:], 16)
            continue

        base, disp = memory(dst)
        if dst.startswith('@') and op not in ('CMP', 'TEST', 'NOP'):
            if base in frame:
                address = frame[base] + disp
                # Width is unknown. A partial write anywhere in a pointer
                # invalidates it. Only a known full register can restore it.
                for slot in list(stack):
                    if abs(slot - address) < 4:
                        del stack[slot]
                if op == 'MOV' and src in regs:
                    stack[address] = regs[src]
            elif regs.get(base) != 'obj' or disp < 4:
                # A possible overwrite of the vptr invalidates all aliases.
                return
        value = read(src) if op == 'MOV' else None
        offset = frame.get(src) if op == 'MOV' else None
        if op == 'LEA':
            base, disp = memory(src)
            if base in frame:
                offset = frame[base] + disp
            if disp == 0:
                value = regs.get(base)
        for reg in writes:
            regs.pop(reg, None)
            frame.pop(reg, None)
        if dst in writes:
            if value is not None:
                regs[dst] = value
            if offset is not None:
                frame[dst] = offset


def propagate(blocks, tables, rtti, sites):
    """Find a witness per (source kind, table, function, entry channel)."""
    queue = deque()
    seen = set()
    hits = []
    stores = []
    for fn, body in blocks.items():
        for block in body:
            for i, (pc, op, dst, src, _) in enumerate(block):
                base, disp = memory(dst)
                if op == 'MOV' and disp == 0 and src.startswith('#'):
                    vt = int(src[1:], 16)
                    if vt in tables:
                        stores.append((fn, pc, vt))
                        queue.append(('store', vt, fn, base, [pc], block, i + 1))

    # These are conditional entry contexts, NOT evidence of an actual dispatch.
    for vt in sorted(rtti.keys() & tables.keys()):
        for fn in set(tables[vt]):
            queue.append(('slot', vt, fn, 'ECX', [], None, 0))

    while queue:
        root, vt, fn, channel, path, block, start = queue.popleft()
        if block is None:
            key = root, vt, fn, channel
            if key in seen or fn not in blocks:
                continue
            seen.add(key)
            block = blocks[fn][0]
            if block[0][0] != fn:
                continue
        for pc, kind, target in trace(block, channel, start):
            if kind in ('ECX', 'arg1'):
                queue.append((root, vt, target, kind, path + [pc], None, 0))
            elif target < len(tables[vt]) and sites.get(pc) == (fn, kind):
                hits.append((pc, kind, fn, vt, target, tables[vt][target], root, channel, path))
    return stores, seen, hits

def register_imports(blocks, sites):
    """Distinguish cached imports from virtual dispatch. Decode only MOV r32,[abs32]."""
    pe = PE(EXE.read_bytes())
    directory = pe.rva_to_off(pe.dirs[1][0])
    imports = {}
    for i, (dll, names) in enumerate(pe.imports()):
        ft, = struct.unpack_from('<I', pe.d, directory + i * 20 + 16)
        for j, name in enumerate(names):
            imports[pe.image_base + ft + 4 * j] = dll + '!' + name
    names = 'EAX ECX EDX EBX ESP EBP ESI EDI'.split()
    found = {}
    for fn, body in blocks.items():
        for block in body:
            cached = {}
            for pc, op, dst, src, writes in block:
                if op == 'CALL':
                    if dst in cached and sites.get(pc) == (fn, 'reg'):
                        found[pc] = cached[dst]
                    for r in ('EAX', 'ECX', 'EDX'):
                        cached.pop(r, None)
                for r in writes:
                    cached.pop(r, None)
                if op != 'MOV' or src != '@?' or dst not in names:
                    continue
                pos = pe.rva_to_off(pc - pe.image_base)
                if pe.d[pos] == 0xa1 and dst == 'EAX':
                    pos += 1
                elif pe.d[pos:pos+2] == bytes((0x8b, 5 + 8 * names.index(dst))):
                    pos += 2
                else:
                    continue
                addr, = struct.unpack_from('<I', pe.d, pos)
                if addr in imports:
                    cached[dst] = (pc, addr, imports[addr])
    return found

def partition(data, edges, hits):
    seeds, functions, direct = split.load_tsv(OUT / 'functions.tsv')
    valid = [(s['va'], s['owners']) for s in data['seeds']
             if seeds.get(s['va'], (None, None))[1] == s['va']]
    baseline = direct + [(a, b) for a, b, _ in edges]
    extra = sorted({(hex(h[2]), hex(h[5])) for h in hits} - set(baseline))
    before = split.classify(valid, functions, baseline)[0]
    after = split.classify(valid, functions, baseline + extra)[0]
    return len(extra), before, after

def check_model():
    # A constructor installs table 100 and passes the object twice, first
    # through ECX and then on the stack. A second table shares the helper.
    blocks = {
        1: [[(1, 'MOV', '@ESI:0', '#100', []), (2, 'MOV', 'ECX', 'ESI', ['ECX']),
             (3, 'CALL', '#10', '-', [])]],
        4: [[(4, 'MOV', '@ECX:0', '#200', []), (5, 'CALL', '#10', '-', [])]],
        16: [[(16, 'PUSH', 'ECX', '-', ['ESP']), (17, 'CALL', '#20', '-', [])]],
        32: [[(32, 'MOV', 'EAX', '@ESP:4', ['EAX']), (33, 'MOV', 'EDX', '@EAX:0', ['EDX']),
              (34, 'MOV', 'EBX', '@EDX:4', ['EBX']), (35, 'CALL', 'EBX', '-', [])]],
    }
    tables = {0x100: [48, 64], 0x200: [80, 96]}
    sites = {35: (32, 'reg'), 34: (32, 'mem')}
    _, _, hits = propagate(blocks, tables, {}, sites)
    assert {(h[3], h[5]) for h in hits} == {(0x100, 64), (0x200, 96)}
    block = blocks[32][0]
    partial = (31, 'MOV', '@ESP:5', '?', [])
    assert not list(trace([partial] + block, 'arg1'))
    block[2:] = [(34, 'CALL', '@EDX:0', '-', [])]
    assert list(trace(block, 'arg1')) == [(34, 'mem', 0)]
    for kill in [(36, 'XOR', 'EDX', 'EDX', ['EDX']), (36, 'CALL', '@?', '-', []),
                 (36, 'MOV', '@EAX:0', '#200', []), (36, 'MOV', 'EDX', '@?', ['EDX'])]:
        assert not list(trace(block[:2] + [kill] + block[2:], 'arg1'))

def analyse(args):
    data = json.loads((OUT / 'mfc_classes.json').read_text())
    rtti = {int(vt, 16): c['rtti'] for c in data['classes'] for vt in c['vtables']}
    edges, counts, calls, local, raw_tables = indirect.load_edges(OUT / 'edges.tsv')
    edges.extend((a, b, k) for a, b, k, _ in local)
    tables = {int(vt, 16): [int(f, 16) for f in slots] for vt, slots in raw_tables.items()}
    sites = {int(pc, 16): (int(fn, 16), kind) for pc, fn, kind, _ in calls if kind != 'import'}
    blocks = load_blocks()
    stores, seen, hits = propagate(blocks, tables, rtti, sites)
    regs = register_imports(blocks, sites)
    extra, before, after = partition(data, edges, hits)
    report = {
        'sites': len(sites), 'register_imports': len(regs),
        'conditional_sites': len({h[0] for h in hits}), 'contexts': len(hits),
        'extra_edges': extra, 'before': before, 'conditional': after,
    }
    with (OUT / 'receivers.tsv').open('w') as stream:
        print('site kind function table index target source input path class'.replace(' ', '\t'), file=stream)
        for pc, kind, fn, vt, k, target, root, channel, path in sorted(hits):
            print(hex(pc), kind, hex(fn), hex(vt), k, hex(target), root, channel,
                  ','.join(map(hex, path)) or '-', rtti.get(vt, '?'), sep='\t', file=stream)
    with (OUT / 'imports.tsv').open('w') as stream:
        for pc, (load, addr, name) in sorted(regs.items()):
            print(hex(pc), hex(load), hex(addr), name, sep='\t', file=stream)
    print(json.dumps(report, indent=2))
    if args.selfcheck:
        check_model()
        assert counts['reg'] == 740 and counts['mem'] == 814 and len(sites) == 1554
        assert len(tables) == 117 and len(stores) == 160
        assert len(regs) == 261 and regs[0x40e908] == (0x40e901, 0x4ed800, 'WINMM.dll!timeGetTime')
        assert len(hits) == 54 and report['conditional_sites'] == 20
        assert all(h[1] == 'mem' and h[6] == 'slot' for h in hits)
        assert rtti[0x4ef438] == 'CListBox' and 0x4e015c in tables[0x4ef438]
        assert (0x4d396a, 'mem', 0x4d394b, 0x4ef438, 40, 0x4d42a9,
                'slot', 'ECX', [0x4e015c]) in hits
        assert extra == 23 and before == after
        assert [before[k] for k in ('mfc', 'shared_mfc_callees', 'game', 'other')] == [905, 434, 78, 2347]
        print('selfcheck ok')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--reuse', action='store_true')
    parser.add_argument('--selfcheck', action='store_true')
    args = parser.parse_args()
    if not args.reuse:
        export()
    analyse(args)
