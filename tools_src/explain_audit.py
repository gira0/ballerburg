# P1.18a: checks and counts the function explanations (notes/P1.18*-explain-*.md). The rules are in
# .claude/skills/explain-game-code/SKILL.md.
#
# An explanation is one block per function: a "### 0x401000 name" heading and "- Key: value" lines. The
# lines in FACT_KEYS are mechanical facts taken from the exe (size, stack cleanup, globals, calls, callers).
# --scaffold writes them and --check compares them with the exe again, so they are never typed by hand.
# The other lines are written by a person or agent who read the function.
#
# Usage: python3 -I tools_src/explain_audit.py [--check | --counts | --bugs-write | --selfcheck]
#        python3 -I tools_src/explain_audit.py --scaffold 0x400000 0x41ffff     (needs the exe)
#        python3 -I tools_src/explain_audit.py --hints 0x401000                 (needs the exe; not for notes)
#   --check       format, level rules and bug list; with the exe and the mfc_split export also the facts.
#                 Exit 1 on any problem. Without the media (CI) the facts are skipped and it says so.
#   --counts      print the number of functions per level and file
#   --bugs-write  regenerate docs/original-bugs.md from the Bug lines
# Facts need `pip install capstone pefile`, extracted/exe/Ballerburg.exe (./setup.sh) and
# extracted_out/mfc-split (python3 -I tools_src/mfc_split.py extracted/exe/Ballerburg.exe --out extracted_out/mfc-split).
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
NOTES = ROOT / 'notes'
BUGS = ROOT / 'docs' / 'original-bugs.md'
EXE = ROOT / 'extracted' / 'exe' / 'Ballerburg.exe'
EXPORT = ROOT / 'extracted_out' / 'mfc-split'
FILES = 'P1.18*-explain-*.md'

FACT_KEYS = ('Size', 'Stack cleanup', 'Reads', 'Writes', 'Address of', 'Imports', 'Indirect calls', 'Calls',
             'Called by')
PROSE_KEYS = ('Level', 'Purpose', 'Convention', 'Parameters', 'Returns', 'Effects', 'How it works', 'Forwards to',
              'Evidence', 'Unknown', 'Bug', 'In short')
L2_KEYS = ('Purpose', 'Convention', 'Parameters', 'Returns', 'Effects', 'Evidence')
CONVENTIONS = ('cdecl', 'stdcall', 'thiscall', 'fastcall', 'custom')
HEDGE = re.compile(r'\b(unknown|unclear|presumably|likely|probably|possibly|perhaps|maybe|seems?|appears?|'
                   r'apparently|might|guess(?:ed)?|unverified|TODO)\b', re.I)
HEAD = re.compile(r'^### (0x4[0-9a-f]{5}) +([A-Za-z_][A-Za-z0-9_:]*)\s*$')
ITEM = re.compile(r'^- ([A-Z][A-Za-z ]+?): *(.*)$')
BUG = re.compile(r'^(proven|seen)\. +(\S.*)$')
SHORT = re.compile(r'^(\S.*?) Effect: +(\S.*)$')
SHORT_MAX = 180  # characters: an "In short:" line is for a reader who skims
EVIDENCE_PATH = re.compile(r'`((?:tools_src|port)/[^`]+)`')


def parse(text, fname):
    """(blocks, errors). A block: {'addr': int, 'name', 'file', 'line', 'items': {key: [values]}}."""
    blocks, errors, cur, key = [], [], None, None
    for n, line in enumerate(text.split('\n'), 1):
        where = '%s:%d' % (fname, n)
        if line.startswith('### '):
            m = HEAD.match(line)
            cur, key = None, None
            if m:
                cur = {'addr': int(m.group(1), 16), 'name': m.group(2), 'file': fname, 'line': n, 'items': {}}
                blocks.append(cur)
            elif line.startswith('### 0x'):
                errors.append('%s: heading must be "### 0x401000 name" (lower-case address)' % where)
            continue
        if line.startswith('## ') or line.startswith('# '):
            cur, key = None, None
        if cur is None:
            continue
        m = ITEM.match(line)
        if m:
            key = m.group(1)
            if key not in FACT_KEYS + PROSE_KEYS:
                errors.append('%s: unknown line "%s:"' % (where, key))
            if key not in ('Bug', 'In short') and key in cur['items']:
                errors.append('%s: "%s:" given twice' % (where, key))
            cur['items'].setdefault(key, []).append(m.group(2).strip())
        elif line.startswith('  ') and line.strip() and key:
            cur['items'][key][-1] = (cur['items'][key][-1] + ' ' + line.strip()).strip()
        elif line.strip():
            errors.append('%s: text inside a function block that is not a "- Key:" line or its '
                          'two-space continuation' % where)
    return blocks, errors


def load(notes=NOTES):
    blocks, errors = [], []
    for p in sorted(notes.glob(FILES)):
        b, e = parse(p.read_text(encoding='utf-8'), str(p.relative_to(notes.parent)))
        blocks += b
        errors += e
    seen = {}
    for b in blocks:
        if b['addr'] in seen:
            errors.append('%s:%d: 0x%x is already explained in %s' % (b['file'], b['line'], b['addr'], seen[b['addr']]))
        seen[b['addr']] = b['file']
    return blocks, errors


def one(block, key):
    return block['items'].get(key, [''])[0]


def level_of(block):
    m = re.match(r'^L([123])$', one(block, 'Level'))
    return int(m.group(1)) if m else 0


def rule_errors(blocks, root=ROOT):
    """The level rules of the skill, checked from the text alone."""
    errors = []
    by_addr = {b['addr']: b for b in blocks}
    for b in blocks:
        at = '%s:%d: 0x%x:' % (b['file'], b['line'], b['addr'])
        lv = level_of(b)
        if not lv:
            errors.append('%s "Level:" must be L1, L2 or L3' % at)
            continue
        for bug in b['items'].get('Bug', []):
            if not BUG.match(bug):
                errors.append('%s a "Bug:" line starts with "proven." or "seen." and then describes the bug' % at)
        shorts = b['items'].get('In short', [])
        if len(shorts) != len(b['items'].get('Bug', [])):
            errors.append('%s every "Bug:" line needs its own "In short:" line, in the same order' % at)
        for s in shorts:
            if not SHORT.match(s) or len(s) > SHORT_MAX:
                errors.append('%s "In short:" is "<what goes wrong>. Effect: <effect in the game>", at most %d '
                              'characters' % (at, SHORT_MAX))
        if lv == 1:
            if not one(b, 'Unknown'):
                errors.append('%s L1 needs an "Unknown:" line that says what is missing' % at)
            if not one(b, 'Purpose'):
                errors.append('%s L1 still needs "Purpose:" (say what is established)' % at)
            continue
        for k in L2_KEYS:
            if not one(b, k):
                errors.append('%s L%d needs "%s:" (write "none" when there is none)' % (at, lv, k))
        if re.match(r'^(FUN|sub)_', b['name']):
            errors.append('%s L%d needs a descriptive name, not %s' % (at, lv, b['name']))
        for k in ('Purpose', 'Parameters', 'Returns', 'Effects', 'How it works'):
            m = HEDGE.search(one(b, k))
            if m:
                errors.append('%s "%s:" says "%s". State what is established there and move the rest to '
                              '"Unknown:" (then the block is L1 if the purpose or interface depends on it)'
                              % (at, k, m.group(0)))
        conv = one(b, 'Convention').split(' ')[0].rstrip(',;.')
        if conv and conv not in CONVENTIONS:
            errors.append('%s "Convention:" must start with one of %s' % (at, ', '.join(CONVENTIONS)))
        fw = one(b, 'Forwards to')
        m = re.match(r'^(0x4[0-9a-f]{5})', fw)
        if m:
            target = by_addr.get(int(m.group(1), 16))
            if not target or level_of(target) < 2:
                errors.append('%s forwards to %s, which has no L2 block yet, so this one stays L1' % (at, m.group(1)))
        if lv == 3:
            paths = EVIDENCE_PATH.findall(one(b, 'Evidence'))
            cited = False
            for path in paths:
                f = root / path.split(':')[0]
                if not f.is_file():
                    errors.append('%s evidence file %s does not exist' % (at, path))
                elif re.search(r'(?i)(0x|FUN_00)%x(?![0-9a-f])' % b['addr'], f.read_text(errors='replace')):
                    cited = True
            if not cited:
                errors.append('%s L3 needs an "Evidence:" line naming, in backticks, an emulator tool or port '
                              'test that contains 0x%x' % (at, b['addr']))
    return errors


def counts(blocks=None):
    """{'L1': n, 'L2': n, 'L3': n}; L2 and L3 are "properly explained"."""
    blocks = load()[0] if blocks is None else blocks
    out = {'L1': 0, 'L2': 0, 'L3': 0}
    for b in blocks:
        if level_of(b):
            out['L%d' % level_of(b)] += 1
    return out


def counts_at(ref, root=ROOT):
    """counts() of the explanation files as they are at a git ref."""
    import subprocess
    git = lambda *a: subprocess.run(['git', '-C', str(root), *a], capture_output=True, text=True).stdout
    blocks = []
    for name in git('ls-tree', '--name-only', ref, 'notes/').split('\n'):
        if pathlib.PurePosixPath(name).match(FILES):
            blocks += parse(git('show', '%s:%s' % (ref, name)), name)[0]
    return counts(blocks)


def bugs_text(blocks):
    rows = []
    short_rows = []
    for b in sorted(blocks, key=lambda b: b['addr']):
        for n, bug in enumerate(b['items'].get('Bug', [])):
            m = BUG.match(bug)
            shorts = b['items'].get('In short', [])
            s = SHORT.match(shorts[n]) if n < len(shorts) else None
            if m and s:
                short_rows.append('| %s | %s | %s | 0x%x |' % (
                    s.group(1).replace('|', '\\|'), s.group(2).replace('|', '\\|'), m.group(1), b['addr']))
            if m:
                rows.append('| 0x%x | `%s` | %s | %s | [%s](../%s) |' % (
                    b['addr'], b['name'], m.group(1), m.group(2).replace('|', '\\|'),
                    pathlib.Path(b['file']).name.split('-')[0], b['file']))
    head = ('# Bugs found in the original game\n\n'
            'Generated by `python3 -I tools_src/explain_audit.py --bugs-write` from the "Bug:" lines of the '
            'function explanations; do not edit by hand.\n\n'
            'The original is documented as it is. These bugs are marked, not fixed.\n\n'
            '- **proven**: the original code was run (emulator or game) and showed it.\n'
            '- **seen**: it follows from the machine code as read; it has not been run.\n\n')
    if not rows:
        return head + 'None recorded yet.\n'
    short = ('## In short\n\n| What goes wrong | Effect in the game | Status | Address |\n|---|---|---|---|\n'
             + '\n'.join(short_rows) + '\n\n')
    return head + short + '## Details\n\n| Address | Function | Status | Bug | Explanation |\n|---|---|---|---|---|\n' + '\n'.join(rows) + '\n'


# --- facts from the exe ---------------------------------------------------------------------------------

class Exe:
    def __init__(self, exe=EXE, export=EXPORT):
        import capstone
        import pefile
        sys.path.insert(0, str(ROOT / 'tools_src'))
        import coverage_audit
        _, buckets, _, _, calls, names, _, _ = coverage_audit.build(str(export))
        self.game = sorted(int(a, 16) for a, b in buckets.items() if b.startswith('game'))
        self.names = {int(a, 16): n for a, n in names.items() if a.startswith('0x')}
        self.callees, self.callers = {}, {}
        for x, y in calls:
            if x.startswith('0x') and y.startswith('0x'):
                self.callees.setdefault(int(x, 16), set()).add(int(y, 16))
                self.callers.setdefault(int(y, 16), set()).add(int(x, 16))
        self.ranges = {}
        for line in (pathlib.Path(export) / 'functions.tsv').read_text().split('\n'):
            p = line.split('\t')
            if p[0] == 'fn':
                self.ranges[int(p[1], 16)] = [tuple(int(v, 16) for v in r.split('-')) for r in p[5].split(',')]
        pe = pefile.PE(str(exe))
        self.base = pe.OPTIONAL_HEADER.ImageBase
        self.image = pe.get_memory_mapped_image()
        self.data = [(self.base + s.VirtualAddress, self.base + s.VirtualAddress + max(s.Misc_VirtualSize, s.SizeOfRawData))
                     for s in pe.sections if not s.Characteristics & 0x20000000 and s.Name.rstrip(b'\0') != b'.rsrc']
        self.code = [(self.base + s.VirtualAddress, self.base + s.VirtualAddress + s.Misc_VirtualSize)
                     for s in pe.sections if s.Characteristics & 0x20000000]
        self.rodata = [(self.base + s.VirtualAddress, self.base + s.VirtualAddress + s.Misc_VirtualSize)
                       for s in pe.sections if s.Name.rstrip(b'\0') == b'.rdata']
        self.iat = {}
        for d in pe.DIRECTORY_ENTRY_IMPORT:
            for i in d.imports:
                name = i.name.decode() if i.name else 'ordinal %d' % i.ordinal
                self.iat[i.address] = '%s!%s' % (d.dll.decode(), name)
        self.cs = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)
        self.cs.detail = True

    def insns(self, addr):
        for first, last in self.ranges[addr]:
            yield from self.cs.disasm(bytes(self.image[first - self.base:last + 1 - self.base]), first)

    def is_code(self, v):
        return any(a <= v < b for a, b in self.code)

    def constant(self, v):
        return any(a <= v < b for a, b in self.rodata)

    def is_data(self, v):
        return any(a <= v < b for a, b in self.data)

    def facts(self, addr):
        import capstone
        from capstone import x86
        reads, writes, taken, imports, indirect, rets = set(), set(), set(), set(), set(), set()
        jumps_out = False
        inside = lambda v: any(a <= v <= b for a, b in self.ranges[addr])
        for i in self.insns(addr):
            branch = i.group(capstone.CS_GRP_CALL) or i.group(capstone.CS_GRP_JUMP)
            if i.mnemonic == 'ret':
                rets.add(i.operands[0].imm if i.operands else 0)
            if branch and i.operands and i.operands[0].type == x86.X86_OP_IMM:
                if i.mnemonic == 'jmp' and not inside(i.operands[0].imm):
                    jumps_out = True
                continue
            for k, op in enumerate(i.operands):
                if op.type == x86.X86_OP_IMM:
                    v = op.imm & 0xffffffff
                    if self.is_data(v):
                        taken.add(v)
                elif op.type == x86.X86_OP_MEM:
                    v = op.mem.disp & 0xffffffff
                    if branch:
                        if v in self.iat:
                            imports.add(self.iat[v])
                        elif i.mnemonic == 'jmp' and op.mem.index and self.is_code(v):
                            pass  # the jump table of a switch
                        elif not op.mem.base and not op.mem.index:
                            indirect.add('[0x%x]' % v)
                        elif self.is_data(v):
                            indirect.add('table 0x%x' % v)
                        else:
                            indirect.add('[reg+0x%x]' % v)
                        continue
                    if not self.is_data(v):
                        continue
                    if v in self.iat:
                        imports.add(self.iat[v])
                    elif i.mnemonic == 'lea':
                        taken.add(v)
                    else:
                        if op.access & capstone.CS_AC_WRITE:
                            writes.add(v)
                        if op.access & capstone.CS_AC_READ or not op.access:
                            reads.add(v)
            if branch and i.operands and i.operands[0].type == x86.X86_OP_REG:
                indirect.add('register')
        hexes = lambda s: ', '.join('0x%x' % v for v in sorted(s)) or 'none'
        words = lambda s: ', '.join(sorted(s)) or 'none'
        if rets:
            cleanup = ' or '.join('ret %d' % r if r else 'ret' for r in sorted(rets))
        else:
            cleanup = 'jumps to another function' if jumps_out else 'no return'
        return {
            'Size': '%d bytes' % sum(b - a + 1 for a, b in self.ranges[addr]),
            'Stack cleanup': cleanup,
            'Reads': hexes(reads), 'Writes': hexes(writes), 'Address of': hexes(taken),
            'Imports': words(imports), 'Indirect calls': words(indirect),
            'Calls': hexes(self.callees.get(addr, ())),
            'Called by': hexes(self.callers.get(addr, ())),
        }

    def strings(self, addr):
        """Printable strings the function refers to: reading help only, not written into notes."""
        import struct
        from capstone import CS_OP_IMM, CS_OP_MEM
        out = []
        for i in self.insns(addr):
            for op in i.operands:
                v = (op.imm if op.type == CS_OP_IMM else op.mem.disp if op.type == CS_OP_MEM else 0) & 0xffffffff
                if self.base < v and self.constant(v):  # value of a constant in a read-only section
                    b = bytes(self.image[v - self.base:v - self.base + 8])
                    out.append('0x%x constant: u32 %d, f32 %g, f64 %g' % (
                        v, struct.unpack('<I', b[:4])[0], struct.unpack('<f', b[:4])[0], struct.unpack('<d', b)[0]))
                if v and self.is_data(v):
                    raw = bytes(self.image[v - self.base:v - self.base + 80]).split(b'\0')[0]
                    if len(raw) >= 3 and all(32 <= c < 127 or c > 160 for c in raw):
                        out.append('0x%x %r' % (v, raw.decode('cp1252', 'replace')))
        return out


def fact_errors(blocks, exe):
    errors = []
    game = set(exe.game)
    for b in blocks:
        at = '%s:%d: 0x%x:' % (b['file'], b['line'], b['addr'])
        if b['addr'] not in game:
            errors.append('%s not a game function' % at)
            continue
        for k, v in exe.facts(b['addr']).items():
            if one(b, k) != v:
                errors.append('%s "%s:" does not match the exe, which gives "%s"' % (at, k, v))
    return errors


def scaffold(exe, first, last, done):
    out = []
    for a in exe.game:
        if first <= a <= last and a not in done:
            f = exe.facts(a)
            name = exe.names.get(a, 'FUN_%08x' % a)
            out.append('### 0x%x %s\n- Level: L1\n- Purpose: \n%s\n' % (
                a, name, '\n'.join('- %s: %s' % (k, f[k]) for k in FACT_KEYS)))
    return '\n'.join(out)


def have_media():
    return EXE.is_file() and (EXPORT / 'functions.tsv').is_file()


def check():
    blocks, errors = load()
    errors += rule_errors(blocks)
    if (BUGS.read_text(encoding='utf-8') if BUGS.is_file() else '') != bugs_text(blocks):
        errors.append('docs/original-bugs.md is out of date: run explain_audit.py --bugs-write')
    if have_media():
        errors += fact_errors(blocks, Exe())
        how = 'format, rules, bug list and facts against the exe'
    else:
        how = 'format, rules and bug list only (no media or mfc_split export: facts NOT checked)'
    for e in errors:
        print('FAIL:', e)
    c = counts(blocks)
    print('%s: %d blocks (L1 %d, L2 %d, L3 %d); checked %s' % (
        'FAILED' if errors else 'ok', len(blocks), c['L1'], c['L2'], c['L3'], how))
    return 1 if errors else 0


def selfcheck():
    sample = ('# t\n\n### 0x401000 add_two\n- Level: L2\n- Purpose: Adds two numbers\n  and returns the sum.\n'
              '- Convention: cdecl\n- Parameters: a, b\n- Returns: a+b\n- Effects: none\n- Evidence: read\n'
              '- Bug: seen. Overflows.\n- In short: Big numbers wrap. Effect: wrong sum.\n\n### 0x401030 FUN_00401030\n- Level: L2\n- Purpose: Probably adds.\n')
    blocks, errors = parse(sample, 'notes/x.md')
    assert not errors and len(blocks) == 2, errors
    assert one(blocks[0], 'Purpose') == 'Adds two numbers and returns the sum.'
    errs = rule_errors(blocks)
    assert not [e for e in errs if '0x401000' in e], errs
    assert any('Probably' in e for e in errs) and any('descriptive name' in e for e in errs), errs
    assert any('needs "Effects:"' in e for e in errs), errs
    assert '| Big numbers wrap. | wrong sum. | seen | 0x401000 |' in bugs_text(blocks)
    none = [dict(blocks[0], items={k: v for k, v in blocks[0]['items'].items() if k != 'In short'})]
    assert any('own "In short:"' in e for e in rule_errors(none))
    assert counts(blocks) == {'L1': 0, 'L2': 2, 'L3': 0}
    assert '| 0x401000 | `add_two` | seen | Overflows. |' in bugs_text(blocks)
    bad = [dict(blocks[0], items=dict(blocks[0]['items'], Level=['L3']))]
    assert any('L3 needs' in e for e in rule_errors(bad))
    if have_media():
        exe = Exe()
        assert len(exe.game) == 1034, len(exe.game)
        f = exe.facts(0x401000)
        assert f['Size'] == '38 bytes', f
        text = scaffold(exe, 0x401000, 0x401000, set())
        b, e = parse(text, 'notes/x.md')
        assert not e and not fact_errors(b, exe), e
        b[0]['items']['Size'] = ['39 bytes']
        assert fact_errors(b, exe)
        print('selfcheck ok (with media: 1034 game functions, facts round trip)')
    else:
        print('selfcheck ok (parser and rules; no media, facts not tested)')
    return 0


def main(argv):
    if '--selfcheck' in argv:
        return selfcheck()
    if '--scaffold' in argv:
        i = argv.index('--scaffold')
        done = {b['addr'] for b in load()[0]}
        print(scaffold(Exe(), int(argv[i + 1], 16), int(argv[i + 2], 16), done))
        return 0
    if '--hints' in argv:
        exe = Exe()
        a = int(argv[argv.index('--hints') + 1], 16)
        print('\n'.join(dict.fromkeys(exe.strings(a))) or 'no strings or constants')
        return 0
    if '--bugs-write' in argv:
        BUGS.parent.mkdir(exist_ok=True)
        BUGS.write_text(bugs_text(load()[0]), encoding='utf-8')
        print('written', BUGS)
        return 0
    if '--counts' in argv:
        blocks = load()[0]
        for f in sorted({b['file'] for b in blocks}):
            print(f, counts([b for b in blocks if b['file'] == f]))
        print('all', counts(blocks))
        return 0
    return check()


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
