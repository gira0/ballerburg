# P1.11db: owners of the P1.11d stub pairs and constructors, and of the open P1.11a rows.
#
# Reads Ballerburg.exe only (no Ghidra needed). It prints
#   1. the three MFC state constructors' vtables with the class name from the RTTI type descriptor,
#   2. for each static-initialiser pair (empty constructor + atexit registration): the global object,
#      its destructor and, through every GetData call on that object, the class the object holds,
#   3. the reference counts and code shapes that identify the 12 open P1.11a rows.
#
# Usage: python3 -I tools_src/afx_static_owners.py [--selfcheck] [path to Ballerburg.exe]
import os
import re
import struct
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EXE = os.path.join(ROOT, 'extracted', 'exe', 'Ballerburg.exe')
PAIRS = (0x4e3336, 0x4e3eb8, 0x4e4102, 0x4e4391, 0x4e43b7, 0x4e53ec)
VTABLES = (0x4efb9c, 0x4efba4, 0x4efbac, 0x4efbb4)
ATEXIT = 0x4b7f5b
GETDATA = {0x4e3c61: 'thread-local', 0x4e3d23: 'process-local'}
DTORS = {0x4e3d05: 'thread-local', 0x4e3d7e: 'process-local'}
ROWS = (0x4b770d, 0x4b7961, 0x4b83ad, 0x4b8bfb, 0x4b8e4e, 0x4b8e61, 0x4b8e75, 0x4b8eeb, 0x4b8f7d,
        0x4b9006, 0x4c1bb6, 0x4c25d4)


class Image:
    def __init__(self, path):
        with open(path, 'rb') as fh:
            self.raw = fh.read()
        pe = struct.unpack_from('<I', self.raw, 0x3c)[0]
        count = struct.unpack_from('<H', self.raw, pe + 6)[0]
        table = pe + 24 + struct.unpack_from('<H', self.raw, pe + 20)[0]
        self.base = struct.unpack_from('<I', self.raw, pe + 52)[0]
        self.sections = []
        for i in range(count):
            _, rva, size, offset = struct.unpack_from('<4I', self.raw, table + 40 * i + 8)
            self.sections.append((self.base + rva, size, offset))
        self.text_va, self.text_size, self.text_offset = self.sections[0]

    def offset(self, va):
        for start, size, offset in self.sections:
            if start <= va < start + size:
                return va - start + offset
        return None

    def read(self, va, size):
        offset = self.offset(va)
        return b'' if offset is None else self.raw[offset:offset + size]

    def dword(self, va):
        data = self.read(va, 4)
        return struct.unpack('<I', data)[0] if len(data) == 4 else None

    def target(self, va):
        """Target of the rel32 call or jmp at va, else None."""
        if self.read(va, 1) not in (b'\xe8', b'\xe9'):
            return None
        return (va + 5 + struct.unpack('<i', self.read(va + 1, 4))[0]) & 0xffffffff

    def callers(self, target):
        text = self.raw[self.text_offset:self.text_offset + self.text_size]
        return [self.text_va + m.start() for m in re.finditer(rb'[\xe8\xe9]', text)
                if self.target(self.text_va + m.start()) == target]

    def pointers(self, value):
        """Addresses of every little-endian dword equal to value, in code or data."""
        needle = re.escape(struct.pack('<I', value))
        return [start + m.start() for start, size, offset in self.sections
                for m in re.finditer(needle, self.raw[offset:offset + size])]

    def class_name(self, vtable):
        """Class name through the RTTI complete object locator in front of the vtable."""
        locator = self.dword(vtable - 4)
        if locator is None or self.offset(locator) is None or self.dword(locator) != 0:
            return None
        descriptor = self.dword(locator + 12)
        if descriptor is None:
            return None
        m = re.match(rb'\.\?A[VU](\w+)@@\0', self.read(descriptor + 8, 80))
        return m.group(1).decode() if m else None


def factory_class(image, factory, depth=2):
    """Class whose vtable the factory (or the constructor it calls) stores last."""
    body = image.read(factory, 0x60)
    end = re.search(rb'\xc3|\xc2..', body[8:], re.S)
    body = body[:8 + end.end()] if end else body
    names = [image.class_name(struct.unpack('<I', m.group(1))[0])
             for m in re.finditer(rb'\xc7[\x00-\x07](.{4})', body, re.S)]
    names = [n for n in names if n]
    if names:
        return names[-1]
    if depth:
        for m in re.finditer(rb'\xe8', body):
            target = image.target(factory + m.start())
            if target and image.offset(target) is not None:
                name = factory_class(image, target, depth - 1)
                if name:
                    return name
    return None


def pair(image, wrapper):
    ctor, register = image.target(wrapper), image.target(wrapper + 5)
    thunk = image.dword(register + 1)
    result = {'wrapper': wrapper, 'ctor': ctor, 'ctor_is_ret': image.read(ctor, 1) == b'\xc3',
              'atexit': image.target(register + 5) == ATEXIT, 'slots': image.pointers(wrapper),
              'object': image.dword(thunk + 1), 'users': []}
    dtor = image.target(thunk + 5)
    while image.read(dtor, 1) == b'\xe9':
        dtor = image.target(dtor)
    result['dtor'] = dtor
    for getdata in GETDATA:
        for call in image.callers(getdata):
            window = image.read(call - 16, 16)
            if b'\xb9' + struct.pack('<I', result['object']) not in window:
                continue
            for m in re.finditer(rb'\x68(.{4})', window, re.S):
                factory = struct.unpack('<I', m.group(1))[0]
                if image.text_va <= factory < image.text_va + image.text_size:
                    result['users'].append((call, getdata, factory, factory_class(image, factory)))
    return result


def show(image):
    for vtable in VTABLES:
        print('vtable 0x%x  %s' % (vtable, image.class_name(vtable)))
    for wrapper in PAIRS:
        p = pair(image, wrapper)
        print('pair 0x%x ctor 0x%x ret=%s atexit=%s slot %s object 0x%x dtor 0x%x (%s)' % (
            wrapper, p['ctor'], p['ctor_is_ret'], p['atexit'], ','.join(map(hex, p['slots'])),
            p['object'], p['dtor'], DTORS.get(p['dtor'])))
        for call, getdata, factory, name in p['users']:
            print('   GetData 0x%x (%s) from 0x%x factory 0x%x -> %s' % (
                getdata, GETDATA[getdata], call, factory, name))
    for row in ROWS:
        print('row 0x%x calls %s pointers %s' % (
            row, list(map(hex, image.callers(row))), list(map(hex, image.pointers(row)))))


def selfcheck(image):
    """Assert every number and name that notes/P1.11db-static-and-crt-owners.md reports."""
    names = [image.class_name(v) for v in VTABLES]
    assert names == ['_AFX_THREAD_STATE', 'AFX_MODULE_STATE', 'AFX_MODULE_THREAD_STATE',
                     '_AFX_BASE_MODULE_STATE'], names
    # wrapper: table slot, object, storage kind, held class, number of GetData calls
    expected = {
        0x4e3336: (0x4fe02c, 0x237eb30, 'process-local', '_AFX_WIN_STATE', 2),
        0x4e3eb8: (0x4fe020, 0x237ecd0, 'thread-local', '_AFX_THREAD_STATE', 18),
        0x4e4102: (0x4fe024, 0x237eccc, 'process-local', '_AFX_BASE_MODULE_STATE', 2),
        0x4e4391: (0x4fe030, 0x237ecd4, 'thread-local', '_AFX_CTL3D_THREAD', 1),
        0x4e43b7: (0x4fe034, 0x237ecd8, 'process-local', '_AFX_CTL3D_STATE', 9),
        0x4e53ec: (0x4fe038, 0x237efe0, 'process-local', '_AFX_OLE_STATE', 3),
    }
    for wrapper, (slot, obj, kind, name, uses) in expected.items():
        p = pair(image, wrapper)
        assert p['ctor_is_ret'] and p['atexit'] and p['slots'] == [slot] and p['object'] == obj, p
        assert DTORS[p['dtor']] == kind and len(p['users']) == uses, p
        assert {(GETDATA[u[1]], u[3]) for u in p['users']} == {(kind, name)}, p
    # _cinit passes 0x4fe000..0x4fe128 to _initterm (push end, push start, call)
    assert image.read(0x4bb18a, 10) == bytes.fromhex('6828e14f006800e04f00')
    assert image.target(0x4bb194) == 0x4bb294
    # x87 instructions in the flag-translator callers: fstsw, fnstsw + fnclex, fstcw, fldcw
    assert image.read(0x4b8e52, 4) == bytes.fromhex('9bdd7dfc')
    assert image.read(0x4b8e65, 5) == bytes.fromhex('dd7dfcdbe2')
    assert image.read(0x4b8e7a, 4) == bytes.fromhex('9bd97dfc')
    assert image.read(0x4b8ea2, 3) == bytes.fromhex('d96d0c')
    # the hook slots: _FPinit, _FPmtinit, _FPmtterm
    assert [image.dword(0x5383e4 + 4 * i) for i in range(3)] == [0x4b8be4, 0x4b8bfb, 0x4b8bfb]
    assert image.read(0x4b8bfb, 1) == b'\xc3'
    # GetTypeLibCache default (vtable slot +0x20 of CWnd and CWinApp): xor eax,eax; ret
    for vtable, name in ((0x4ee7a8, 'CWnd'), (0x4ef84c, 'CWinApp')):
        assert image.class_name(vtable) == name and image.dword(vtable + 0x20) == 0x4d7362
    assert image.read(0x4d7362, 3) == bytes.fromhex('33c0c3')
    # rows without any rel32 caller or absolute pointer; rows with exactly one kind of reference
    for row in (0x4b770d, 0x4b8e4e, 0x4b8e61, 0x4c1bb6, 0x4c25d4):
        assert not image.callers(row) and not image.pointers(row), hex(row)
    assert image.pointers(0x4b83ad) == [0x4b8307] and not image.callers(0x4b83ad)
    print('selfcheck OK: 4 vtables, %d pairs, %d rows' % (len(expected), len(ROWS)))


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    image = Image(args[0] if args else EXE)
    if '--selfcheck' in sys.argv:
        selfcheck(image)
    else:
        show(image)


if __name__ == '__main__':
    main()
