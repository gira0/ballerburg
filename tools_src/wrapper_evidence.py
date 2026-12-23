# P1.15d: check the evidence that names the 24 small wrappers P1.15b left open as MFC or CRT code.
# Every row is checked against structures in the EXE, not against the decompiler:
#   msgmap    the address is the handler in an AFX_MSGMAP_ENTRY of CFrameWnd's message map
#   exc-ctor  a static-init thunk that builds an MFC exception object (class from the vtable's RTTI)
#   pool      a static-init thunk that builds a CFixedAlloc pool; the pool's class comes from the
#             RTTI of the vtable that the matching operator new user stores
#   vtable    the function stores this vtable, or sits in slot 0 of it; the class comes from its RTTI
#   catchable the address is the copy constructor in a CatchableType of this class
#   calls     the function calls these addresses or imports (relative CALL, CALL/MOV via the IAT)
#   caller    the function is called directly from this address
# Usage: python3 -I tools_src/wrapper_evidence.py [<Ballerburg.exe>] [--selfcheck]
#   Prints one line per row. --selfcheck asserts all 24 rows (exit 1 on a failure).
import os
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DEFAULT = os.path.join(ROOT, 'extracted', 'exe', 'Ballerburg.exe')
FRAME_MAP = 0x4f0320  # AFX_MSGMAP of CFrameWnd (base map pointer, entries pointer)
FRAME_CLASS = 0x4f02f8  # CRuntimeClass of CFrameWnd, directly in front of the map

# address: (end of body, code, name, [(check, arguments...)])
ROWS = {
    0x4cbe0c: (0x4cbe24, 'CRT', 'std::out_of_range copy constructor',
               [('vtable', 0x4f3ee8, '.?AVout_of_range@std@@'), ('catchable', '.?AVout_of_range@std@@')]),
    0x4cf74f: (0x4cf78c, 'CRT', 'exception::exception(const char *const &)',
               [('vtable', 0x4f3fe4, '.?AVexception@@'), ('calls', 0x4babd0, 0x4d2b3f, 0x4c4750)]),
    0x4cf78c: (0x4cf7d6, 'CRT', 'exception copy constructor',
               [('vtable', 0x4f3fe4, '.?AVexception@@'), ('catchable', '.?AVexception@@')]),
    0x4cfbb6: (0x4cfd1a, 'MFC', 'CString::Replace(LPCTSTR, LPCTSTR)',
               [('calls', 'lstrlenA', 0x4ba95c, 0x4d2dad, 0x4d2c71)]),
    0x4cff8f: (0x4cff9d, 'MFC', 'CString::Find(LPCTSTR)', [('calls', 0x4cff9d)]),
    0x4cff9d: (0x4cffc8, 'MFC', 'CString::Find(LPCTSTR, int)', [('calls', 0x4ba95c), ('caller', 0x4cff95)]),
    0x4e0897: (0x4e08ef, 'MFC', 'CFrameWnd::OnCommandHelp', [('msgmap', 0x365, 0)]),
    0x4e142f: (0x4e153a, 'MFC', 'CFrameWnd::OnActivate', [('msgmap', 0x006, 0)]),
    0x4e153a: (0x4e15cf, 'MFC', 'CFrameWnd::OnSysCommand', [('msgmap', 0x112, 0)]),
    0x4e199e: (0x4e19bc, 'MFC', 'CFrameWnd::OnInitMenu', [('msgmap', 0x116, 0)]),
    0x4e1b3d: (0x4e1c50, 'MFC', 'CFrameWnd::OnMenuSelect', [('msgmap', 0x11f, 0)]),
    0x4e1d90: (0x4e1dc1, 'MFC', 'CFrameWnd::OnEnterIdle', [('msgmap', 0x121, 0), ('calls', 0x4e1dd8)]),
    0x4e1dd8: (0x4e1def, 'MFC', 'CFrameWnd::SetMessageText(UINT)',
               [('calls', 'SendMessageA'), ('caller', 0x4e1db8)]),
    0x4e2054: (0x4e2083, 'MFC', 'CFrameWnd::OnUpdateContextHelp', [('msgmap', 0x111, 0xe145)]),
    0x4e25cc: (0x4e25eb, 'MFC', 'CFrameWnd::OnSize', [('msgmap', 0x005, 0)]),
    0x4e2b3e: (0x4e2b50, 'MFC', 'static init of the CUserException object',
               [('exc-ctor', 0x4accd9, 0x4eefac, '.?AVCUserException@@')]),
    0x4e2c9f: (0x4e2cae, 'MFC', 'static init of the CTempDC pool',
               [('pool', 0x237eb08, 0x4e2bd9, 0x4eef0c, '.?AVCTempDC@@')]),
    0x4e3559: (0x4e356b, 'MFC', 'static init of the CMemoryException object',
               [('exc-ctor', 0x4ad8ae, 0x4efb28, '.?AVCMemoryException@@')]),
    0x4e3591: (0x4e35a3, 'MFC', 'static init of the CNotSupportedException object',
               [('exc-ctor', 0x4ad8fb, 0x4efb40, '.?AVCNotSupportedException@@')]),
    0x4e3b12: (0x4e3b2d, 'MFC', 'CThreadData deleting destructor',
               [('slot0', 0x4efb94, '.?AUCThreadData@@'), ('calls', 0x4e3b2d, 0x4e380c)]),
    0x4e45bc: (0x4e45cb, 'MFC', 'static init of the CTempMenu pool',
               [('pool', 0x237ed58, 0x4e4547, 0x4efc7c, '.?AVCTempMenu@@')]),
    0x4e4716: (0x4e4751, 'MFC', 'CWinApp::SetRegistryKey(LPCTSTR)',
               [('calls', 0x4b903b, 0x4bb145), ('caller', 0x4e477a)]),
    0x4e4751: (0x4e4785, 'MFC', 'CWinApp::SetRegistryKey(UINT)', [('calls', 0x4d9796, 0x4e4716)]),
    0x4e4ea4: (0x4e4f25, 'MFC', 'DEVMODEA to DEVMODEW copy', [('calls', 0x4d3462, 0x4ba270)]),
}


class Pe:
    def __init__(self, path):
        with open(path, 'rb') as fh:
            self.d = fh.read()
        pe = struct.unpack_from('<I', self.d, 0x3c)[0]
        count, opt = struct.unpack_from('<H', self.d, pe + 6)[0], struct.unpack_from('<H', self.d, pe + 20)[0]
        self.base = struct.unpack_from('<I', self.d, pe + 24 + 28)[0]
        self.sections = [struct.unpack_from('<IIII', self.d, pe + 24 + opt + 40 * i + 8) for i in range(count)]
        self.imports = self._imports(struct.unpack_from('<I', self.d, pe + 24 + 104)[0])

    def off(self, va):
        for _, rva, size, raw in self.sections:
            if 0 <= va - self.base - rva < size:
                return va - self.base - rva + raw
        return None

    def dword(self, va):
        o = self.off(va)
        return None if o is None else struct.unpack_from('<I', self.d, o)[0]

    def text(self, va):
        o = self.off(va)
        return None if o is None else self.d[o:self.d.index(b'\0', o)].decode('latin-1')

    def _imports(self, rva):
        found, desc = {}, self.base + rva
        while self.dword(desc + 12):
            names, iat = self.dword(desc) or self.dword(desc + 16), self.dword(desc + 16)
            i = 0
            while self.dword(self.base + names + 4 * i):
                hint = self.dword(self.base + names + 4 * i)
                if not hint >> 31:
                    found[self.base + iat + 4 * i] = self.text(self.base + hint + 2)
                i += 1
            desc += 20
        return found

    def body(self, start, end):
        return self.d[self.off(start):self.off(end)]

    def rtti(self, vtable):
        col = self.dword(vtable - 4)
        td = self.dword(col + 12) if col and self.off(col) is not None else None
        return self.text(td + 8) if td and self.off(td) is not None else None

    def call_target(self, va):
        o = self.off(va)
        return va + 5 + struct.unpack_from('<i', self.d, o + 1)[0] if self.d[o] == 0xe8 else None


def targets(pe, start, end):
    """Addresses of relative calls and names of the imports that the body refers to."""
    found = {pe.call_target(va) for va in range(start, end - 4)}
    raw = pe.body(start, end)
    return found | {name for slot, name in pe.imports.items() if struct.pack('<I', slot) in raw}


def frame_map(pe):
    """{(message, first id): handler} of CFrameWnd's message map."""
    assert pe.text(pe.dword(FRAME_CLASS)) == 'CFrameWnd'
    entry, found = pe.dword(FRAME_MAP + 4), {}
    while pe.dword(entry + 20):
        message, _, first, _, _, handler = (pe.dword(entry + 4 * k) for k in range(6))
        found[(message, first)] = handler
        entry += 24
    return found


def catchable(pe, func, name):
    """True if a CatchableType (type at +4, copy constructor at +0x18) links func to the class."""
    needle, pos = struct.pack('<I', func), -1
    while (pos := pe.d.find(needle, pos + 1)) >= 0:
        td = struct.unpack_from('<I', pe.d, pos - 20)[0]
        if pe.off(td + 8) is not None and pe.text(td + 8) == name:
            return True
    return False


def check(pe, func, end, item):
    kind, args = item[0], item[1:]
    imm = lambda value: struct.pack('<I', value)  # noqa: E731
    raw = pe.body(func, end)
    if kind == 'msgmap':
        return frame_map(pe).get(args) == func
    if kind == 'catchable':
        return catchable(pe, func, args[0])
    if kind == 'calls':
        return set(args) <= targets(pe, func, end)
    if kind == 'caller':
        return pe.call_target(args[0]) == func
    if kind == 'vtable':
        return imm(args[0]) in raw and pe.rtti(args[0]) == args[1]
    if kind == 'slot0':
        return pe.dword(args[0]) == func and pe.rtti(args[0]) == args[1]
    if kind == 'exc-ctor':
        ctor, vtable, name = args
        return ctor in targets(pe, func, end) and imm(vtable) in pe.body(ctor, ctor + 0x2a) and pe.rtti(vtable) == name
    if kind == 'pool':
        pool, user, vtable, name = args
        code = pe.body(user, user + 0x26)
        return (0x4ad948 in targets(pe, func, end) and imm(pool) in raw and imm(pool) in code
                and imm(vtable) in code and pe.rtti(vtable) == name)
    raise ValueError(kind)


def main():
    argv = [a for a in sys.argv[1:] if not a.startswith('--')]
    pe = Pe(argv[0] if argv else DEFAULT)
    bad = 0
    for func, (end, code, name, items) in ROWS.items():
        failed = [i[0] for i in items if not check(pe, func, end, i)]
        bad += bool(failed)
        print('0x%x %s %-50s %s' % (func, code, name, 'FAIL ' + ','.join(failed) if failed else
                                    'ok ' + ','.join(i[0] for i in items)))
    codes = [r[1] for r in ROWS.values()]
    print('%d rows: %d MFC, %d CRT, %d failed' % (len(codes), codes.count('MFC'), codes.count('CRT'), bad))
    if '--selfcheck' in sys.argv:
        ok = not bad and (len(codes), codes.count('MFC'), codes.count('CRT')) == (24, 21, 3)
        print('selfcheck ' + ('OK' if ok else 'FAILED'))
        sys.exit(0 if ok else 1)


if __name__ == '__main__':
    main()
