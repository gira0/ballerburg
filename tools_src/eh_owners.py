# P1.11hc, P1.11ha, P1.11hb: owner functions of the MSVC C++ exception tables (FuncInfo) in Ballerburg.exe.
#
# Reads the EXE only (no Ghidra needed). An MSVC x86 function with C++ exception handling starts with
#     mov eax, <handler stub>; call _EH_prolog      (or it pushes the stub address itself)
# and its handler stub is
#     mov eax, <FuncInfo>;     jmp  ___CxxFrameHandler
# so the one reference to a stub address lies in the first instructions of the owner. The slots between
# two stubs are unwind funclets; the unwind map of a FuncInfo names the ones that belong to it.
#
# Usage: python3 -I tools_src/eh_owners.py [--selfcheck] [--callee 0x4d91fa] [path to Ballerburg.exe]
#   Prints one FuncInfo in detail (0x4f7c50), then the owner behind every catch block that calls --callee.
import argparse
import bisect
import os
import re
import struct
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from afx_static_owners import EXE, Image  # noqa: E402

FRAME_HANDLER = 0x4b822e
EH_PROLOG = 0x4ba1d8
MAGIC = 0x19930520
HELPER = 0x4d91fa

# Owners behind HELPER that are in no RTTI vtable: name by code shape (evidence: notes/P1.11hb-eh-owner-names.md)
NAMED = {
    0x4adb6d: 'CCmdTarget::OnEvent',
    0x4adee0: 'CWnd::InitControlContainer',
    0x4ae14f: 'COleControlContainer::CreateControl',
    0x4b5424: 'COleCurrency::operator=(VARIANT)',
    0x4b64d9: 'COleDateTime::operator=(VARIANT)',
    0x4d3823: 'AfxCallWndProc',
    0x4d3ac6: '_AfxActivationWndProc',
    0x4d5f6c: 'CWnd::UpdateData',
    0x4d793a: 'CWnd::CreateDlgIndirect',
    0x4d853f: 'AfxTermThread',
    0x4d8c61: 'CRuntimeClass::CreateObject',
    0x4dcb55: 'CArchive::ReadString',
}
# Bytes inside those owners that carry the identification
SHAPES = {
    0x4adb6d: 'ff742410 8b4c2408 ff742410 ff742410 e8',  # at 0x4ad079, COccManager slot 1: forwards to it
    0x4ae14f: 'ff500c',                                  # COccManager slot 3 creates the site
    0x4b5424: '66833806',                                # cmp word [variant], VT_CY
    0x4b64d9: '66833807',                                # cmp word [variant], VT_DATE
    0x4d3823: 'ff9098000000',                            # call the window procedure, slot 0x98/4
    0x4d3ac6: 'bea0e64e00',                              # mov esi, "AfxOldWndProc423"
    0x4d5f6c: '6808f10000',                              # push AFX_IDP_INTERNAL_FAILURE
    0x4d793a: 'ff15dcd54e00',                            # CreateDialogIndirectParamA
    0x4d853f: '8b0d94ec3702',                            # the global thread slot data 0x237ec94
    0x4d8c61: 'ff510c',                                  # call [this+0xc], the create pointer
    0x4dcb55: '83790803',                                # cmp [exception+8], endOfFile
}


class EHImage(Image):
    def dwords(self, va, count):
        return struct.unpack(f'<{count}I', self.read(va, 4 * count))

    def rtti_name(self, vtable):
        """Decorated-free class name in front of a vtable, nested classes as Outer::Inner."""
        locator = self.dword(vtable - 4)
        if not locator or self.offset(locator) is None or self.dword(locator) != 0:
            return None
        descriptor = self.dword(locator + 12)
        return self.type_name(descriptor) if descriptor else None

    def type_name(self, descriptor):
        m = re.match(rb'\.(?:PA|\?A)[VU]([\w@]+?)@@\0', self.read(descriptor + 8, 120))
        return '::'.join(reversed(m.group(1).decode().split('@'))) if m else None


def handler_stubs(image):
    """{stub address: FuncInfo address}"""
    text = image.read(image.text_va, image.text_size)
    stubs = {}
    for m in re.finditer(rb'(?=\xb8(.{4})\xe9)', text, re.S):
        stub, info = image.text_va + m.start(), struct.unpack('<I', m.group(1))[0]
        if image.target(stub + 5) == FRAME_HANDLER and image.dword(info) == MAGIC:
            stubs[stub] = info
    return stubs


def func_info(image, info):
    """(unwind funclets, [(catch funclet, caught type or '...')])"""
    states, unwind_map, tries, try_map = image.dwords(info + 4, 4)
    unwind = [image.dword(unwind_map + 8 * i + 4) for i in range(states)]
    catches = []
    for i in range(tries):
        count, handlers = image.dwords(try_map + 20 * i + 12, 2)
        for j in range(count):
            _, descriptor, _, funclet = image.dwords(handlers + 16 * j, 4)
            catches.append((funclet, image.type_name(descriptor) if descriptor else '...'))
    return [u for u in unwind if u], catches


def owner(image, stub):
    """Entry of the function that installs the stub through _EH_prolog, else None."""
    refs = image.pointers(stub)
    if len(refs) != 1:
        return None
    entry = refs[0] - 1
    if image.read(entry, 1) == b'\xb8' and image.target(entry + 5) == EH_PROLOG:
        return entry
    return None


def vtables(image):
    """{vtable address: class} for every vtable with RTTI in .rdata"""
    start, size, _ = image.sections[1]
    found = {}
    for vtable in range(start + 4, start + size - 3, 4):
        name = image.rtti_name(vtable)
        if name:
            found[vtable] = name
    return found


def slots(image, tables, entry):
    """[(class, slot, vtable)] where the function is a virtual method, through the nearest vtable before it."""
    starts = sorted(tables)
    start, size, _ = image.sections[1]
    result = []
    for ref in image.pointers(entry):
        i = bisect.bisect_right(starts, ref) - 1
        if not start <= ref < start + size or i < 0:
            continue
        # every slot from the vtable start up to the reference must hold a code pointer
        table = starts[i]
        if all(image.text_va <= image.dword(a) < image.text_va + image.text_size for a in range(table, ref + 4, 4)):
            result.append((tables[table], (ref - table) // 4, table))
    return result


def callee_owners(image, callee):
    """([(call, funclet, FuncInfo, owner, type)], [calls outside catch blocks])"""
    funclets = {}
    for stub, info in handler_stubs(image).items():
        for funclet, caught in func_info(image, info)[1]:
            funclets[funclet] = (info, owner(image, stub), caught)
    starts, inside, outside = sorted(funclets), [], []
    for call in image.callers(callee):
        i = bisect.bisect_right(starts, call) - 1
        # a catch block ends with `mov eax, <continuation>; ret`; the call must come before that
        body = image.read(starts[i], call - starts[i]) if i >= 0 else b''
        if i < 0 or len(body) > 0x100 or re.search(rb'\xb8.{4}\xc3', body, re.S):
            outside.append(call)
        else:
            inside.append((call, starts[i], *funclets[starts[i]]))
    return inside, outside


def detail(image, info):
    stub = next(s for s, i in handler_stubs(image).items() if i == info)
    unwind, catches = func_info(image, info)
    entry = owner(image, stub)
    return {'stub': stub, 'unwind': unwind, 'catches': catches, 'owner': entry, 'callers': image.callers(entry)}


def show(image, callee):
    for info in (0x4f7c50, 0x4f7ca8):
        d = detail(image, info)
        print(f"FuncInfo {info:#x}: stub {d['stub']:#x}, owner {d['owner']:#x}, "
              f"unwind {[hex(u) for u in d['unwind']]}, catch {[(hex(f), t) for f, t in d['catches']]}, "
              f"called from {[hex(c) for c in d['callers']]}")
    tables = vtables(image)
    inside, outside = callee_owners(image, callee)
    print(f'\ncalls to {callee:#x}: {len(inside)} in catch blocks, outside: {[hex(c) for c in outside]}')
    print('call\tfunclet\tFuncInfo\towner\tcaught\tname, or class of the virtual method')
    for call, funclet, info, entry, caught in inside:
        names = ', '.join(f'{c} slot {s}' for c, s, _ in slots(image, tables, entry)) or NAMED.get(entry, '-')
        print(f'{call:#x}\t{funclet:#x}\t{info:#x}\t{entry:#x}\t{caught}\t{names}')


def selfcheck(image):
    stubs = handler_stubs(image)
    assert len(stubs) == len(set(stubs.values())) == 275
    assert all(len(image.pointers(s)) == 1 for s in stubs)
    assert sum(owner(image, s) is not None for s in stubs) == 249
    d = detail(image, 0x4f7c50)
    assert d == {'stub': 0x4ebf44, 'unwind': [], 'catches': [(0x4adf18, 'CException')], 'owner': 0x4adee0,
                 'callers': [0x4ad761, 0x4adea7]}, d
    # the fragment at 0x4ebf50 is the unwind funclet of the NEXT FuncInfo
    d = detail(image, 0x4f7ca8)
    assert (d['stub'], d['unwind'], d['catches'], d['owner']) == (0x4ebf58, [0x4ebf50], [], 0x4adf95), d
    # code facts that identify the owner as CWnd::InitControlContainer
    body = image.read(0x4adee0, 0xa9)
    assert body.count(bytes.fromhex('837f3400')) == 2           # cmp [edi+0x34], 0
    assert bytes.fromhex('8b8838100000578b01ff5008') in body    # ecx=[eax+0x1038]; push edi; call vtbl[2]
    assert bytes.fromhex('bb00010000855e24') in body            # ebx=0x100; test [esi+0x24], ebx
    assert bytes.fromhex('a900000040') in body                  # test eax, WS_CHILD
    assert image.rtti_name(0x4ef9e8) == 'COccManager' and image.dword(0x4ef9e8 + 8) == 0x4ad091
    assert image.target(0x4ad0b5) == 0x4adf95 and image.dword(0x4adfe2) == 0x4efd74
    assert image.rtti_name(0x4efd74) == 'COleControlContainer'
    inside, outside = callee_owners(image, HELPER)
    assert len(inside) == 39 and outside == [0x4d92d2], (len(inside), outside)
    assert len({r[2] for r in inside}) == len({r[3] for r in inside}) == 36 and None not in {r[3] for r in inside}
    tables = vtables(image)
    named = {r[3] for r in inside if slots(image, tables, r[3])}
    assert len(named) == 24, len(named)
    assert {r[3] for r in inside} - named == set(NAMED), 'every owner has an RTTI class or a name'
    for entry, shape in SHAPES.items():
        start = 0x4ad079 if entry == 0x4adb6d else entry
        assert bytes.fromhex(shape) in image.read(start, 0x1b0), hex(entry)
    assert image.target(0x4ad089) == 0x4adb6d and image.dword(0x4ef9e8 + 4) == 0x4ad079
    assert image.read(0x4ee6a0, 17) == b'AfxOldWndProc423\0'
    # the helper is CException::Delete: both CException constructors set the flag at +4 that it tests
    assert image.read(HELPER, 18) == bytes.fromhex('837904007e0b85c974078b016a01ff5004c3')
    assert image.read(0x4d91e4, 10) == bytes.fromhex('8bc1c7400401000000c3')
    print('selfcheck ok: 275 stubs, 249 owners through _EH_prolog; 0x4f7c50 -> 0x4adee0; '
          f'36 owners behind 0x4d91fa, {len(named)} virtual methods of an RTTI class, {len(NAMED)} named by shape')


def main():
    ap = argparse.ArgumentParser(description='Owner functions of MSVC exception tables')
    ap.add_argument('exe', nargs='?', default=EXE)
    ap.add_argument('--callee', type=lambda s: int(s, 0), default=HELPER)
    ap.add_argument('--selfcheck', action='store_true')
    a = ap.parse_args()
    image = EHImage(a.exe)
    selfcheck(image) if a.selfcheck else show(image, a.callee)


if __name__ == '__main__':
    main()
