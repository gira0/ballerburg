#!/usr/bin/env python3
"""P7.8: which game code of Ballerburg.exe has run in the emulator, and which of it the port is compared with.

Runs every emulator tool of tools_src/ (every script that uses unicorn, directly or through an import) with
--selfcheck, in parallel, and records each basic block that runs. A block counts only if the emulated memory
holds the bytes of Ballerburg.exe there, so a stub written over a function and another binary mapped at the same
address do not count. Neither does an instruction that a code hook skips. Function bounds and the set of game
functions come from the Ghidra export of tools_src/mfc_split.py and the buckets of tools_src/coverage_audit.py.

Three measures, from weak to strong:
  run       the code ran in any emulator tool
  compared  it ran in a tool whose golden file a test in port/test/ replays (an upper bound: a tool also runs
            helpers whose results it does not look at)
  named     compared, and that tool names the function's address in its source (it is what the tool is about)

Usage: python3 tools_src/emulation_coverage.py [options]     (needs: ./setup.sh, pip install unicorn)
  --function 0x...  the basic blocks of one function that never ran
  --top N           how many unreached functions with a port counterpart to list (default 40)
  --all             one line for every game function
  --reuse           do not run the tools again, read the traces of the last run
  --jobs N          tools run at once (default: the number of processors)
  --selfcheck       run everything and assert the numbers (exit 1 on a mismatch)
Output (gitignored): extracted_out/emulation-coverage/ (traces, logs, functions.tsv).
It does not touch tracker/coverage.json.
"""
import concurrent.futures
import os
import re
import runpy
import struct
import subprocess
import sys
import tempfile
import time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
ME = os.path.splitext(os.path.basename(__file__))[0]
EXE = os.path.join(ROOT, 'extracted', 'exe', 'Ballerburg.exe')
OUT = os.path.join(ROOT, 'extracted_out', 'emulation-coverage')
EXPORT = os.path.join(ROOT, 'extracted_out', 'mfc-split')
BASE = 0x400000
PARTS = [  # first address of each part of the game code, by address (the linker kept the objects together)
    (0x401000, 'match rules, computer, tutorial, speech'),
    (0x42e000, 'screens, 3D scene, LAN, menus'),
    (0x4a3b40, 'sound'),
    (0x4a8b00, 'rest (application, files, settings)'),
]


# --- tracing ------------------------------------------------------------------------------------------------------

class Image:
    """The bytes of the EXE's code sections by virtual address."""

    def __init__(self, path):
        with open(path, 'rb') as fh:
            data = fh.read()
        pe = struct.unpack_from('<I', data, 0x3C)[0]
        count, opt = struct.unpack_from('<H', data, pe + 6)[0], struct.unpack_from('<H', data, pe + 20)[0]
        self.sections = []
        for i in range(count):
            head = pe + 24 + opt + 40 * i
            vsize, vaddr, rawsize, raw = struct.unpack_from('<4I', data, head + 8)
            if struct.unpack_from('<I', data, head + 36)[0] & 0x20000000:  # executable
                self.sections.append((BASE + vaddr, data[raw:raw + min(vsize, rawsize)]))

    def bytes_at(self, va, size):
        for start, data in self.sections:
            if start <= va and va + size <= start + len(data):
                return data[va - start:va - start + size]
        return None


def install_tracer(image, out_path):
    """Patch unicorn.Uc so that every emulator made from now on (also in forked workers) writes its blocks."""
    import unicorn
    from unicorn.x86_const import UC_X86_REG_EIP
    fd = os.open(out_path, os.O_WRONLY | os.O_APPEND | os.O_CREAT | os.O_TRUNC, 0o644)
    seen = set()
    pending = {}  # emulator -> the block that was entered last; written once we know it was not skipped

    def commit(uc):
        block = pending.pop(id(uc), None)
        if block is None or block in seen:
            return
        va, size = block
        want = image.bytes_at(va, size)
        if want is None or bytes(uc.mem_read(va, size)) != want:
            return
        seen.add(block)
        os.write(fd, b'%x %d\n' % block)

    def on_block(uc, va, size, _):
        commit(uc)
        if 0 < size < 0x10000:
            pending[id(uc)] = (va, size)

    def skipped(uc, va):
        block = pending.get(id(uc))
        if block and block[0] <= va < block[0] + block[1]:
            if va == block[0]:
                del pending[id(uc)]
            else:
                pending[id(uc)] = (block[0], va - block[0])

    init, hook_add, emu_start = unicorn.Uc.__init__, unicorn.Uc.hook_add, unicorn.Uc.emu_start

    def new_init(uc, *a, **k):
        init(uc, *a, **k)
        hook_add(uc, unicorn.UC_HOOK_BLOCK, on_block)

    def new_hook_add(uc, htype, callback, user_data=None, begin=1, end=0, *aux):
        if htype == unicorn.UC_HOOK_CODE:
            inner = callback

            def callback(uc_, va, size, data):
                inner(uc_, va, size, data)
                if uc_.reg_read(UC_X86_REG_EIP) != va:  # the hook moved on: this instruction does not run
                    skipped(uc_, va)

        return hook_add(uc, htype, callback, user_data, begin, end, *aux)

    def new_emu_start(uc, *a, **k):
        try:
            return emu_start(uc, *a, **k)
        finally:
            commit(uc)

    unicorn.Uc.__init__, unicorn.Uc.hook_add, unicorn.Uc.emu_start = new_init, new_hook_add, new_emu_start


def trace_child(out_path, tool):
    install_tracer(Image(EXE), out_path)
    sys.argv = [os.path.join(HERE, tool + '.py'), '--selfcheck']
    sys.path.insert(0, HERE)
    runpy.run_path(sys.argv[0], run_name='__main__')


# --- the tools ----------------------------------------------------------------------------------------------------

def source(tool):
    with open(os.path.join(HERE, tool + '.py'), encoding='utf-8') as fh:
        return fh.read()


def emulator_tools():
    """Scripts that use unicorn, directly or through another script of tools_src/, and have a selfcheck."""
    names = sorted(f[:-3] for f in os.listdir(HERE) if f.endswith('.py') and f[:-3] != ME)
    text = {n: source(n) for n in names}
    uses = {n for n in names if re.search(r'^\s*(?:from|import) unicorn\b', text[n], re.M)}
    link = re.compile(r'^\s*(?:from|import) (\w+)|["\'](\w+)\.py["\']', re.M)
    grew = True
    while grew:
        more = {n for n in names if n not in uses and any((a or b) in uses for a, b in link.findall(text[n]))}
        uses |= more
        grew = bool(more)
    return sorted(n for n in uses if '--selfcheck' in text[n])


def comparing_tools(tools):
    """{tool: golden files of it that a port test replays}."""
    tests = ''
    for d, _, files in os.walk(os.path.join(ROOT, 'port', 'test')):
        for f in files:
            if f.endswith(('.ts', '.mjs', '.cjs', '.js')):
                with open(os.path.join(d, f), encoding='utf-8') as fh:
                    tests += fh.read()
    golden = os.listdir(os.path.join(HERE, 'golden'))
    out = {}
    for tool in tools:
        text = source(tool)
        hit = sorted(g for g in golden if re.search(r'["\'/]%s["\']' % re.escape(g), text) and g in tests)
        if hit:
            out[tool] = hit
    return out


def run_one(tool):
    out = os.path.join(OUT, 'trace', tool + '.txt')
    log = os.path.join(OUT, 'log', tool + '.log')
    start = time.time()
    with open(log, 'w') as fh:
        rc = subprocess.call([sys.executable, '-I', os.path.abspath(__file__), '--trace-child', out, tool],
                             cwd=ROOT, stdout=fh, stderr=subprocess.STDOUT)
    return tool, rc, time.time() - start


def run_tools(tools, jobs):
    for d in ('trace', 'log'):
        os.makedirs(os.path.join(OUT, d), exist_ok=True)
    for f in os.listdir(os.path.join(OUT, 'trace')):
        os.remove(os.path.join(OUT, 'trace', f))
    # two inputs that some tools read, made once by the tools that own them
    if not os.path.exists(os.path.join(ROOT, 'extracted_out', 'cpr', 'Main', 'manifest.json')):
        subprocess.check_call([sys.executable, '-I', os.path.join(HERE, 'cpr_extract.py'), 'extracted/Data/Main.cpr',
                               '--out', 'extracted_out/cpr/Main'], cwd=ROOT, stdout=subprocess.DEVNULL)
    failed = []
    with concurrent.futures.ThreadPoolExecutor(jobs) as pool:
        for tool, rc, secs in pool.map(run_one, tools):
            print('%s %4ds  %s' % ('ok  ' if rc == 0 else 'FAIL', secs, tool), file=sys.stderr)
            if rc:
                failed.append(tool)
    with open(os.path.join(OUT, 'failed.txt'), 'w') as fh:
        fh.write(''.join(t + '\n' for t in failed))
    return failed


# --- the functions ------------------------------------------------------------------------------------------------

def game_functions():
    """{address: {'ranges': [(first, end)], 'size': bytes, 'role': str}} of the game functions."""
    sys.path.insert(0, HERE)
    import coverage_audit
    tsv = os.path.join(EXPORT, 'functions.tsv')
    ranges = {}

    def read():
        ranges.clear()
        if os.path.exists(tsv):
            with open(tsv, encoding='utf-8') as fh:
                for line in fh:
                    p = line.rstrip('\n').split('\t')
                    if p[0] == 'fn' and len(p) > 5:
                        ranges[int(p[1], 16)] = [(int(a, 16), int(b, 16) + 1)
                                                 for a, b in (r.split('-') for r in p[5].split(','))]

    read()
    if not ranges:  # no export yet, or one from before the range column
        subprocess.check_call([sys.executable, '-I', os.path.join(HERE, 'mfc_split.py'), EXE, '--out', EXPORT],
                              stdout=subprocess.DEVNULL)
        read()
    buckets = coverage_audit.build(EXPORT)[1]
    roles = {}
    for name in sorted(os.listdir(coverage_audit.NOTES_DIR)):
        if not name.endswith('.md') or name == coverage_audit.SELF_NOTES:
            continue
        with open(os.path.join(coverage_audit.NOTES_DIR, name), encoding='utf-8') as fh:
            for line in fh:
                for a in coverage_audit.subject_addrs(line):
                    roles.setdefault(int(a, 16), '%s: %s' % (name, line.strip(' |-*#\n')[:110]))
    out = {}
    for a, bucket in buckets.items():
        if bucket.startswith('game'):
            va = int(a, 16)
            out[va] = {'ranges': ranges[va], 'size': sum(e - s for s, e in ranges[va]), 'role': roles.get(va, '')}
    return out


def port_files():
    """{address: port source files that cite it}."""
    out = {}
    for d, _, files in os.walk(os.path.join(ROOT, 'port', 'src')):
        for f in files:
            if f.endswith('.ts'):
                path = os.path.join(d, f)
                with open(path, encoding='utf-8') as fh:
                    for a in addresses(fh.read()):
                        out.setdefault(a, set()).add(os.path.relpath(path, os.path.join(ROOT, 'port', 'src')))
    return out


def addresses(text):
    return {int(m, 16) for m in re.findall(r'(?<![0-9a-zA-Z])(?:0x|FUN_00)(4[0-9a-fA-F]{5})(?![0-9a-zA-Z])', text)}


def load_trace(tool):
    path = os.path.join(OUT, 'trace', tool + '.txt')
    blocks = set()
    if os.path.exists(path):
        with open(path) as fh:
            for line in fh:
                va, size = line.split()
                blocks.add((int(va, 16), int(size)))
    return blocks


def byte_set(blocks):
    out = set()
    for va, size in blocks:
        out.update(range(va, va + size))
    return out


def measure(functions, tools, comparing):
    ran, compared = set(), set()
    by, named = {}, set()
    body = {va: {x for s, e in f['ranges'] for x in range(s, e)} for va, f in functions.items()}
    owner = {x: va for va, xs in body.items() for x in xs}
    for tool in tools:
        hit = byte_set(load_trace(tool))
        ran |= hit
        reached = {owner[x] for x in hit if x in owner}
        for va in reached:
            by.setdefault(va, []).append(tool)
        if tool in comparing:
            compared |= hit
            named |= reached & addresses(source(tool))
    ported = port_files()
    for va, f in functions.items():
        f['run'] = len(body[va] & ran)
        f['compared'] = len(body[va] & compared)
        f['named'] = va in named
        f['tools'] = by.get(va, [])
        f['port'] = sorted(ported.get(va, ()))
    return functions


def part_of(va):
    return [name for first, name in PARTS if va >= first][-1]


def totals(functions):
    rows = []
    for name in [n for _, n in PARTS] + ['all']:
        fs = [f for va, f in functions.items() if name in ('all', part_of(va))]
        size = sum(f['size'] for f in fs)
        rows.append({'part': name, 'functions': len(fs), 'bytes': size,
                     'run': sum(1 for f in fs if f['run']), 'compared': sum(1 for f in fs if f['compared']),
                     'named': sum(1 for f in fs if f['named']),
                     'run_bytes': sum(f['run'] for f in fs), 'compared_bytes': sum(f['compared'] for f in fs),
                     'named_bytes': sum(f['run'] for f in fs if f['named'])})
    return rows


def pct(a, b):
    return 100 * a // b if b else 0


def function_line(va, f):
    return '0x%06x %6d %3d%% %3d%% %s %s [%s]' % (va, f['size'], pct(f['run'], f['size']),
                                                  pct(f['compared'], f['size']), 'n' if f['named'] else ' ',
                                                  f['role'][:100] or '?', ','.join(f['tools'])[:80])


def unreached_with_port(functions, n):
    found = [(va, f) for va, f in functions.items() if not f['run'] and f['port']]
    return sorted(found, key=lambda x: (-x[1]['size'], x[0]))[:n], len(found)


def report(functions, top, every):
    print('%-42s %9s %8s %15s %15s %15s' % ('part', 'functions', 'bytes', 'run fn/bytes', 'compared', 'named'))
    for r in totals(functions):
        print('%-42s %9d %8d %6d %4d%%     %6d %4d%%     %6d %4d%%' % (
            r['part'], r['functions'], r['bytes'], r['run'], pct(r['run_bytes'], r['bytes']),
            r['compared'], pct(r['compared_bytes'], r['bytes']), r['named'], pct(r['named_bytes'], r['bytes'])))
    rows, count = unreached_with_port(functions, top)
    print('\nnever run, but cited in port/src (%d functions, the %d largest):' % (count, len(rows)))
    for va, f in rows:
        print('0x%06x %6d  %-40s %s' % (va, f['size'], ','.join(f['port'])[:40], f['role'][:100] or '?'))
    if every:
        print('\naddress   size  run compared named role [tools]')
        for va in sorted(functions):
            print(function_line(va, functions[va]))


def write_table(functions):
    path = os.path.join(OUT, 'functions.tsv')
    with open(path, 'w', encoding='utf-8') as fh:
        fh.write('address\tsize\trun_bytes\tcompared_bytes\tnamed\ttools\tport\trole\n')
        for va in sorted(functions):
            f = functions[va]
            fh.write('0x%x\t%d\t%d\t%d\t%d\t%s\t%s\t%s\n' % (va, f['size'], f['run'], f['compared'], f['named'],
                     ','.join(f['tools']), ','.join(f['port']), f['role'].replace('\t', ' ')))
    print('\nwritten', os.path.relpath(path, ROOT))


# --- one function -------------------------------------------------------------------------------------------------

def basic_blocks(ranges):
    """[(first, end, first instruction)] of the function, cut at jumps, calls, returns and jump targets."""
    insns = []
    for start, end in ranges:
        text = subprocess.run(['objdump', '-d', '-Mintel', '--no-show-raw-insn', '--start-address=%#x' % start,
                               '--stop-address=%#x' % end, EXE], capture_output=True, text=True, check=True).stdout
        for m in re.finditer(r'^\s*([0-9a-f]+):\t(.*)$', text, re.M):
            insns.append((int(m[1], 16), ' '.join(m[2].split()), end))
    leaders = {s for s, _ in ranges}
    for i, (va, op, end) in enumerate(insns):
        m = re.match(r'(j\w+|call|ret|loop\w*)\b\s*(?:0x([0-9a-f]+))?', op)
        if m:
            if i + 1 < len(insns):
                leaders.add(insns[i + 1][0])
            if m[2] and m[1] != 'call':
                leaders.add(int(m[2], 16))
    out = []
    for va, op, end in insns:
        if va in leaders or not out or out[-1][3] != end:
            if out:
                out[-1][1] = min(va, out[-1][3])
            out.append([va, end, op, end])
    return [(a, b, op) for a, b, op, _ in out]


def show_function(va, functions, tools):
    if va not in functions:
        sys.exit('0x%x is not the start of a game function' % va)
    f = functions[va]
    ran = set()
    for tool in tools:
        ran |= byte_set(load_trace(tool))
    print(function_line(va, f))
    print('cited by port/src: %s' % (', '.join(f['port']) or 'no'))
    merged = []  # runs of unreached blocks that follow each other
    for a, b, op in basic_blocks(f['ranges']):
        if a in ran:
            continue
        if merged and merged[-1][1] == a:
            merged[-1][1], merged[-1][2] = b, merged[-1][2] + 1
        else:
            merged.append([a, b, 1, op])
    print('%d stretches never ran, %d bytes:' % (len(merged), sum(b - a for a, b, _, _ in merged)))
    for a, b, n, op in merged:
        print('  0x%06x..0x%06x %5d bytes %3d blocks, first: %s' % (a, b, b - a, n, op))


# --- selfcheck ----------------------------------------------------------------------------------------------------

def check_tracer():
    """A synthetic program: a skipped call target, a patched function and a skipped instruction must not count."""
    import unicorn
    from unicorn.x86_const import UC_X86_REG_EIP, UC_X86_REG_ESP
    code = bytearray(b'\x90' * 0x100)
    code[0:2] = b'\xeb\x3e'            # 0x00: jmp 0x40
    code[0x40:0x42] = b'\xeb\x3e'      # 0x40 (a hook skips it to 0x80): jmp 0x80
    code[0x80:0x82] = b'\xeb\x3e'      # 0x80 (patched in memory): jmp 0xc0
    code[0xc0] = 0xf4                  # 0xc0: hlt
    image = Image.__new__(Image)
    image.sections = [(BASE, bytes(code))]
    saved = unicorn.Uc.__init__, unicorn.Uc.hook_add, unicorn.Uc.emu_start
    with tempfile.TemporaryDirectory() as tmp:
        path = os.path.join(tmp, 't')
        install_tracer(image, path)
        try:
            uc = unicorn.Uc(unicorn.UC_ARCH_X86, unicorn.UC_MODE_32)
            uc.mem_map(BASE, 0x1000)
            uc.mem_write(BASE, bytes(code))
            uc.mem_write(BASE + 0x80, b'\xe9\x3b\0\0\0')  # also to 0xc0, but not the file's bytes
            uc.reg_write(UC_X86_REG_ESP, BASE + 0x800)
            uc.hook_add(unicorn.UC_HOOK_CODE, lambda u, *_: u.reg_write(UC_X86_REG_EIP, BASE + 0x80),
                        begin=BASE + 0x40, end=BASE + 0x40)
            uc.emu_start(BASE, BASE + 0xc1, count=20)
        finally:
            unicorn.Uc.__init__, unicorn.Uc.hook_add, unicorn.Uc.emu_start = saved
        with open(path) as fh:
            got = sorted({int(line.split()[0], 16) - BASE for line in fh})
    assert got == [0, 0xc0], 'tracer recorded %s' % got


def selfcheck(functions, tools, comparing, failed):
    assert not failed, 'tools failed (see extracted_out/emulation-coverage/log/): %s' % ', '.join(failed)
    rows = totals(functions)
    everything, parts = rows[-1], rows[:-1]
    for key in everything:
        if key != 'part':
            assert sum(r[key] for r in parts) == everything[key], 'parts do not add up: ' + key
    assert [r['functions'] for r in rows] == [194, 726, 38, 76, 1034], [r['functions'] for r in rows]
    for r in rows:
        assert r['named'] <= r['compared'] <= r['run'] <= r['functions']
        assert r['compared_bytes'] <= r['run_bytes'] <= r['bytes']
    # the numbers of notes/P7.8-emulation-coverage.md; later tools can only add
    assert len(tools) >= 35 and len(comparing) >= 24, (len(tools), len(comparing))
    assert everything['run'] >= 297 and everything['compared'] >= 176 and everything['named'] >= 87, everything
    for tool in tools:
        assert load_trace(tool) or tool in NOTHING_TO_RUN, '%s ran no code of the EXE' % tool
    assert functions[0x4019b0]['run'] > 2000 and functions[0x4019b0]['named'], 'collision walk'
    blocks = basic_blocks(functions[0x401820]['ranges'])
    assert blocks[0][0] == 0x401820 and sum(b - a for a, b, _ in blocks) == functions[0x401820]['size']
    print('selfcheck ok: %d emulator tools (%d compared with the port), %d of %d game functions run, %d compared'
          % (len(tools), len(comparing), everything['run'], everything['functions'], everything['compared']))


NOTHING_TO_RUN = {'archiver_table_writer', 'sgl_lock_decode',  # they emulate Archiver.dll and d3d_Dll.dll only
                  'last_ids',  # it reads the EXE and Main.cpr; it imports removal_callees, which imports unicorn
                  'renderer_exports'}  # it emulates the renderer DLL (d3d_Dll.dll) only


def main(argv):
    if argv[:1] == ['--trace-child']:
        return trace_child(argv[1], argv[2])
    if not os.path.exists(EXE):
        sys.exit('no game media: run ./setup.sh first')

    def value(flag, default):
        return argv[argv.index(flag) + 1] if flag in argv else default

    tools = emulator_tools()
    functions = game_functions()
    check = '--selfcheck' in argv
    reuse = '--reuse' in argv or ('--function' in argv and os.path.isdir(os.path.join(OUT, 'trace')))
    if reuse and not check:
        with open(os.path.join(OUT, 'failed.txt')) as fh:
            failed = fh.read().split()
    else:
        check_tracer()
        failed = run_tools(tools, int(value('--jobs', os.cpu_count() or 1)))
    comparing = comparing_tools(tools)
    measure(functions, tools, comparing)
    if failed:
        print('WARNING: these tools failed, their code is only partly counted: %s' % ', '.join(failed),
              file=sys.stderr)
    if '--function' in argv:
        show_function(int(value('--function', ''), 16), functions, tools)
    else:
        report(functions, int(value('--top', 40)), '--all' in argv)
        write_table(functions)
    if check:
        selfcheck(functions, tools, comparing, failed)
    return 1 if failed else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
