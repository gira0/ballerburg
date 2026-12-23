#!/usr/bin/env python3
"""Walk the CRT initialiser and terminator tables of Ballerburg.exe (P4.10b).

__cinit (0x4bb170) and doexit (0x4bb1dd) run four function-pointer tables with _initterm (0x4bb294). The
bounds are not hard-coded: they are read from the PUSH operands before the _initterm calls. For every entry
the tool follows the stub (call ctor / jmp register, plain jmp, or the once-guard shape) to its atexit call
and prints the constructor, the object it loads in ECX and the registered destructor. It then checks that
every atexit call in .text is reached from the table, and groups game entries whose stubs are adjacent.

Pure stdlib, reads the PE bytes only. Embeds no game content: output is addresses.

Usage:
  python3 -I tools_src/crt_init_table.py [--exe extracted/exe/Ballerburg.exe]
  python3 -I tools_src/crt_init_table.py --selfcheck
"""
import argparse
import os
import struct

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EXE = os.path.join(ROOT, 'extracted', 'exe', 'Ballerburg.exe')
CINIT, DOEXIT, INITTERM, ATEXIT = 0x4BB170, 0x4BB1DD, 0x4BB294, 0x4B7F5B
GAME_END = 0x4AC5F0          # first library address above the game objects in the table (Miles thunk)
EMPTY_DTOR = 0x411ED0        # a lone RET shared by all once-guarded stubs
KEY_STRING = 0x518F4C        # literal passed to the CString constructor
GUARD_FLAG = 0x23A3ACA


class Image:
    def __init__(self, path):
        with open(path, 'rb') as fh:
            self.d = fh.read()
        pe = struct.unpack_from('<I', self.d, 60)[0]
        count, optsize = struct.unpack_from('<H', self.d, pe + 6)[0], struct.unpack_from('<H', self.d, pe + 20)[0]
        self.base = struct.unpack_from('<I', self.d, pe + 24 + 28)[0]
        self.sections = []
        for i in range(count):
            o = pe + 24 + optsize + 40 * i
            name = self.d[o:o + 8].rstrip(b'\0').decode()
            _, va, rawsize, raw = struct.unpack_from('<4I', self.d, o + 8)
            self.sections.append((name, self.base + va, rawsize, raw))

    def off(self, va):
        for _, start, size, raw in self.sections:
            if start <= va < start + size:
                return va - start + raw
        raise ValueError('0x%x has no file bytes' % va)

    def u32(self, va):
        return struct.unpack_from('<I', self.d, self.off(va))[0]

    def bytes(self, va, n):
        o = self.off(va)
        return self.d[o:o + n]

    def rel(self, va):
        """Target of the 5-byte CALL/JMP rel32 at va."""
        return (va + 5 + struct.unpack('<i', self.bytes(va + 1, 4))[0]) & 0xFFFFFFFF

    def text(self):
        _, start, size, raw = next(s for s in self.sections if s[0] == '.text')
        return start, self.d[raw:raw + size]


def table_bounds(img, func, length):
    """(begin, end) of each `push end; push begin; call _initterm` in the function."""
    out = []
    for va in range(func, func + length):
        b = img.bytes(va, 15)
        if b[0] == 0x68 and b[5] == 0x68 and b[10] == 0xE8 and img.rel(va + 10) == INITTERM:
            out.append((struct.unpack_from('<I', b, 6)[0], struct.unpack_from('<I', b, 1)[0]))
    return out


def entries(img, bounds):
    return [(va, img.u32(va)) for va in range(bounds[0], bounds[1], 4) if img.u32(va)]


def atexit_calls(img):
    """{address of PUSH target: target} for every `push imm32; call atexit` in .text, plus the raw call count."""
    start, text = img.text()
    found, calls = {}, 0
    i = text.find(b'\xe8')
    while i >= 0:
        va = start + i
        if i + 5 <= len(text) and (va + 5 + struct.unpack_from('<i', text, i + 1)[0]) & 0xFFFFFFFF == ATEXIT:
            calls += 1
            if text[i - 5] == 0x68:
                found[va - 5] = struct.unpack_from('<I', text, i - 4)[0]
        i = text.find(b'\xe8', i + 1)
    return found, calls


def ctor_object(img, ctor):
    """Object loaded with MOV ECX,imm32 in the constructor thunk (None when there is none), and key-string use."""
    if ctor is None:
        return None, False
    b = img.bytes(ctor, 24)
    end = min([i for i in (b.find(b'\xc3'), b.find(b'\xe9')) if i >= 0] or [24])
    i = b.find(b'\xb9', 0, end)
    obj = struct.unpack_from('<I', b, i + 1)[0] if i >= 0 else None
    return obj, b[0] == 0x68 and struct.unpack_from('<I', b, 1)[0] == KEY_STRING


def decode(img, func, registrations):
    """(kind, ctor, [push addresses of the atexit calls reached])"""
    b = img.bytes(func, 10)
    if b[0] == 0xE8 and b[5] == 0xE9:                         # call ctor; jmp register
        reg = img.rel(func + 5)
        return 'object', img.rel(func), [reg] if reg in registrations else []
    if b[0] == 0xE9:                                          # jmp body (no constructor call)
        body = img.rel(func)
        return 'plain', body, [p for p in registrations if body <= p < body + 24]
    if struct.pack('<I', GUARD_FLAG) in img.bytes(func, 16):  # once-guard
        regs = [p for p in registrations if func < p < func + 0x42]
        return 'guard', None, sorted(regs)
    return 'direct', func, []


def walk(img):
    xi, xc = table_bounds(img, CINIT, 0x2D)
    xp, xt = table_bounds(img, DOEXIT, 0xA0)
    regs, calls = atexit_calls(img)
    rows = []
    for slot, func in entries(img, xc):
        kind, ctor, pushes = decode(img, func, regs)
        obj, key = ctor_object(img, ctor if kind != 'guard' else None)
        # a guard stub must not claim the registration of a following object stub
        if kind == 'guard':
            pushes = [p for p in pushes if regs[p] == EMPTY_DTOR or func == 0x4CBE24]
        rows.append({'slot': slot, 'func': func, 'kind': kind, 'ctor': ctor, 'obj': obj, 'key': key,
                     'regs': [(p, regs[p]) for p in pushes]})
    return {'tables': {'xi': xi, 'xc': xc, 'xp': xp, 'xt': xt}, 'rows': rows, 'atexit': regs, 'calls': calls}


def groups(rows):
    """Runs of game entries whose stubs are adjacent (next entry within 0x100 bytes, a heuristic)."""
    out = []
    for r in rows:
        if not 0x401000 <= r['func'] < GAME_END:
            continue
        if out and 0 < r['func'] - out[-1][-1]['func'] <= 0x100:
            out[-1].append(r)
        else:
            out.append([r])
    return out


def hx(v):
    return '-' if v is None else '0x%x' % v


def report(res, img):
    for name, (b, e) in res['tables'].items():
        fns = entries(img, (b, e))
        print('table %s 0x%x..0x%x: %d functions' % (name, b, e, len(fns)))
        if name != 'xc':
            print('   ' + ' '.join(hx(f) for _, f in fns))
    print('slot\tstub\tkind\tctor\tobject\tkeystring\tregister>destructor')
    for r in res['rows']:
        print('\t'.join([hx(r['slot']), hx(r['func']), r['kind'], hx(r['ctor']), hx(r['obj']),
                         'yes' if r['key'] else '-', ' '.join('%s>%s' % (hx(p), hx(t)) for p, t in r['regs']) or '-']))
    reached = {p for r in res['rows'] for p, _ in r['regs']}
    print('atexit calls %d, reached from the table %d, others: %s' % (
        res['calls'], len(reached), ' '.join(hx(p) for p in sorted(set(res['atexit']) - reached))))
    g = groups(res['rows'])
    print('game stub groups: %d' % len(g))
    for run in g:
        print('   ' + ' '.join(hx(r['func']) for r in run))


def selfcheck():
    img = Image(EXE)
    res = walk(img)
    rows, regs = res['rows'], res['atexit']
    assert res['tables'] == {'xi': (0x4FE12C, 0x4FE140), 'xc': (0x4FE000, 0x4FE128),
                             'xp': (0x4FE144, 0x4FE14C), 'xt': (0x4FE150, 0x4FE158)}, res['tables']
    assert [len(entries(img, res['tables'][t])) for t in ('xi', 'xc', 'xp', 'xt')] == [4, 73, 1, 1]
    kinds = {k: sum(r['kind'] == k for r in rows) for k in ('object', 'plain', 'guard', 'direct')}
    assert kinds == {'object': 48, 'plain': 9, 'guard': 16, 'direct': 0}, kinds
    assert res['calls'] == len(regs) == 68, (res['calls'], len(regs))
    reached = [p for r in rows for p, _ in r['regs']]
    assert len(reached) == len(set(reached)) == 67, len(reached)
    assert set(regs) - set(reached) == {0x4AC5F0}
    assert all(len(r['regs']) == 1 for r in rows if r['kind'] == 'object')
    assert sum(r['key'] for r in rows) == 15
    assert sum(t == EMPTY_DTOR for t in regs.values()) == 16
    assert img.bytes(EMPTY_DTOR, 1) == img.bytes(0x4CBE66, 1) == b'\xc3'
    # inside every run the guard and the key string each occur at most once
    g = groups(rows)
    assert all(sum(r['key'] for r in run) <= 1 and sum(r['kind'] == 'guard' for r in run) <= 1 for run in g)
    assert len(g) == 21, len(g)
    print('selfcheck OK: 73 initialisers (48 object, 16 guard, 9 plain), 68 atexit calls, 67 from the table, '
          '%d game stub groups' % len(g))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--exe', default=EXE)
    ap.add_argument('--selfcheck', action='store_true')
    a = ap.parse_args()
    if a.selfcheck:
        selfcheck()
        return
    img = Image(a.exe)
    report(walk(img), img)


if __name__ == '__main__':
    main()
