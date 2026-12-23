# P1.11k: check the MSVC C++ exception constants and table layouts that the CRT rows of P1.11a rest on.
#
# Reads the EXE only. The names and layouts are those of Wine's dlls/msvcrt/cppexcept.h and cxx.h
# (CXX_FRAME_MAGIC_VC6 0x19930520, CXX_EXCEPTION 0xe06d7363). The tool tests every table in the EXE
# against them, so a wrong constant or field order fails the selfcheck.
#
# Usage: python3 -I tools_src/eh_constants.py [--selfcheck] [path to Ballerburg.exe]
import argparse
import os
import struct
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from afx_static_owners import EXE  # noqa: E402
from eh_owners import MAGIC, EHImage, handler_stubs  # noqa: E402

CXX_EXCEPTION = 0xe06d7363
EXPECTED = {'tables': 275, 'unwind': 540, 'try': 64, 'catch': 66, 'catch_all': 13}
THROW, TEMPLATE, RAISE_IAT = 0x4ba86c, 0x4f1a20, 0x4ed338
# code functions that compare with a constant, by entry; the end is the next function
USERS = {'0x4b93be': (0x4b93be, 0x4b93d4), '0x4be362': (0x4be362, 0x4be3fd), '0x4be3fd': (0x4be3fd, 0x4be5b0),
         '0x4be6b7 (its filter)': (0x4be6b7, 0x4be76b), '0x4be8b3': (0x4be8b3, 0x4be92b), '0x4c43a0': (0x4c43a0, 0x4c43e6)}


def in_text(image, va):
    return image.text_va <= va < image.text_va + image.text_size


def users(image, value):
    result = {}
    for ref in image.pointers(value):
        if in_text(image, ref):
            result[ref] = next((n for n, (a, b) in USERS.items() if a <= ref < b), None)
    return result


def import_name(image, slot):
    return image.read(image.base + image.dword(slot) + 2, 40).split(b'\0')[0].decode()


def check_func_infos(image):
    """Every FuncInfo against cxx_function_descr, unwind_info, tryblock_info and catchblock_info."""
    count = {'tables': 0, 'unwind': 0, 'try': 0, 'catch': 0, 'catch_all': 0}
    for info in handler_stubs(image).values():
        magic, states, unwind, tries, blocks, ip_count, ip_map = image.dwords(info, 7)
        assert (magic, ip_count, ip_map) == (MAGIC, 0, 0), hex(info)
        count['tables'] += 1
        for i in range(states):
            prev, handler = struct.unpack('<iI', image.read(unwind + 8 * i, 8))
            assert -1 <= prev < i, (hex(info), i, prev)              # the previous level is a lower one
            assert handler == 0 or in_text(image, handler), hex(info)
            count['unwind'] += 1
        for i in range(tries):
            start, end, level, catches, handlers = image.dwords(blocks + 20 * i, 5)
            assert start <= end < level < states and catches > 0, hex(info)
            count['try'] += 1
            for j in range(catches):
                _, descriptor, _, handler = image.dwords(handlers + 16 * j, 4)
                assert in_text(image, handler), hex(info)
                assert descriptor == 0 or image.read(descriptor + 8, 1) == b'.', hex(info)
                count['catch'] += 1
                count['catch_all'] += descriptor == 0
    return count


def throw_infos(image):
    """{ThrowInfo: thrown types}, from `push <ThrowInfo>` in the 16 bytes before a _CxxThrowException call."""
    found = {}
    for call in image.callers(THROW):
        for back in range(5, 17):
            if image.read(call - back, 1) != b'\x68':
                continue
            info = image.dword(call - back + 1)
            if image.offset(info) is None or in_text(image, info):
                continue
            _, dtor, custom, table = image.dwords(info, 4)
            assert dtor == 0 or in_text(image, dtor), hex(info)
            assert custom == 0, hex(info)
            names = []
            for entry in image.dwords(table + 4, image.dword(table)):
                _, descriptor, this_offset, vbase, _, size, copy = image.dwords(entry, 7)
                assert vbase == 0xffffffff and this_offset == 0 and 0 < size < 0x100, hex(info)
                assert copy == 0 or in_text(image, copy), hex(info)
                name = image.read(descriptor + 8, 80).split(b'\0')[0].decode()
                assert name.startswith('.'), hex(info)
                names.append(name)
            found[info] = names
    return found


def report(image):
    result = {'magic': users(image, MAGIC), 'code': users(image, CXX_EXCEPTION),
              'template': image.dwords(TEMPLATE, 8), 'raise': import_name(image, RAISE_IAT),
              'tables': check_func_infos(image), 'throws': throw_infos(image)}
    return result


def main():
    ap = argparse.ArgumentParser(description='Check the MSVC EH constants and table layouts')
    ap.add_argument('exe', nargs='?', default=EXE)
    ap.add_argument('--selfcheck', action='store_true')
    a = ap.parse_args()
    image = EHImage(a.exe)
    r = report(image)
    for key, value in (('magic', MAGIC), ('code', CXX_EXCEPTION)):
        print(f'{value:#x} in code: ' + ', '.join(f'{ref:#x} in {name}' for ref, name in sorted(r[key].items())))
    print('exception record template 0x4f1a20:', [hex(x) for x in r['template']], 'raised with', r['raise'])
    print('tables that match the layout:', r['tables'])
    for info, names in sorted(r['throws'].items()):
        print(f'ThrowInfo {info:#x}:', ' '.join(names))
    if a.selfcheck:
        assert len(r['magic']) == 5 and len(r['code']) == 7
        assert None not in list(r['magic'].values()) + list(r['code'].values())
        # code, EXCEPTION_NONCONTINUABLE, no record, no address, 3 parameters, magic, object, ThrowInfo
        assert r['template'] == (CXX_EXCEPTION, 1, 0, 0, 3, MAGIC, 0, 0)
        assert r['raise'] == 'RaiseException'
        assert r['tables'] == EXPECTED, r['tables']
        assert len(r['throws']) == 11, len(r['throws'])
        for row, slot, name in ((0x4c695c, 0x4ed3b4, 'IsBadReadPtr'), (0x4c6978, 0x4ed384, 'IsBadWritePtr'),
                                (0x4c6994, 0x4ed3b8, 'IsBadCodePtr'),
                                (0x4c43e6, 0x4ed3a8, 'SetUnhandledExceptionFilter')):
            assert b'\xff\x15' + struct.pack('<I', slot) in image.read(row, 0x1c), hex(row)
            assert import_name(image, slot) == name, name
        print('selfcheck ok')

if __name__ == '__main__':
    main()
