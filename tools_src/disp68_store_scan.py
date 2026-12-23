#!/usr/bin/env python3
"""Scan the PE .text section for x86 instructions that write or address [reg+0x68].

Used by P1.14fc (writer of the per-thread +0x68 slot). Reports store encodings (mov/add/or/...
with mod=01 disp8 0x68 or mod=10 disp32 0x68), lea/add-immediate forms of 0x68, and the
addresses of each. Byte scan, so it can hit misaligned bytes: resolve each address with
REA resolve_containing_procedure and read the instructions before relying on a hit.

Usage:
  python3 -I tools_src/disp68_store_scan.py extracted/exe/Ballerburg.exe [--list]
  python3 -I tools_src/disp68_store_scan.py --selfcheck [path]
"""
import struct
import sys

STORE_OPS = {0x89, 0x88, 0xC7, 0xC6, 0x01, 0x29, 0x09, 0x21, 0x31, 0x11, 0x19, 0x87, 0x86, 0x8F, 0x84, 0x85}


def text_section(data):
    e = struct.unpack_from('<I', data, 0x3C)[0]
    nsec = struct.unpack_from('<H', data, e + 6)[0]
    optsz = struct.unpack_from('<H', data, e + 20)[0]
    base = struct.unpack_from('<I', data, e + 52)[0]
    sec0 = e + 24 + optsz
    for i in range(nsec):
        o = sec0 + i * 40
        vsz, va, rsz, rp = struct.unpack_from('<IIII', data, o + 8)
        chars = struct.unpack_from('<I', data, o + 36)[0]
        if chars & 0x20:  # IMAGE_SCN_CNT_CODE
            return base + va, data[rp:rp + min(vsz, rsz)]
    raise SystemExit('no code section')


def scan(data):
    va, code = text_section(data)
    stores, leas = [], []
    for i in range(len(code) - 4):
        op = code[i]
        m = code[i + 1]
        mod, rm = m >> 6, m & 7
        if op in STORE_OPS and mod == 1 and rm != 4 and code[i + 2] == 0x68:
            stores.append((va + i, 'disp8'))
        elif op in STORE_OPS and mod == 1 and rm == 4 and code[i + 3] == 0x68:
            stores.append((va + i, 'sib-disp8'))
        elif op in STORE_OPS and mod == 2 and rm != 4 and code[i + 2:i + 6] == b'\x68\x00\x00\x00':
            stores.append((va + i, 'disp32'))
        elif op == 0x8D and mod == 1 and rm != 4 and code[i + 2] == 0x68:
            leas.append((va + i, 'lea'))
        elif op == 0x8D and mod == 1 and rm == 4 and code[i + 3] == 0x68:
            leas.append((va + i, 'lea-sib'))
        elif op == 0x83 and mod == 3 and code[i + 2] == 0x68 and ((m >> 3) & 7) in (0, 5):
            leas.append((va + i, 'add/sub-imm8'))
        elif op == 0x05 and code[i + 1:i + 5] == b'\x68\x00\x00\x00':
            leas.append((va + i, 'add-eax-imm32'))
    return va, stores, leas


def selfcheck(path):
    data = open(path, 'rb').read()
    va, stores, leas = scan(data)
    assert va == 0x401000, hex(va)
    # Store-form hits (the 2 CMP reads at 0x4be5bc and 0x4d9b5c are grp1 and excluded here).
    assert len(stores) == 93, len(stores)
    assert len(leas) == 25, len(leas)
    # The one confirmed read of +0x68 on the TLS block path: CMP dword ptr [EAX+0x68],0 at 0x4be5bc.
    text_va, code = text_section(data)
    idx = 0x4BE5BC - text_va
    assert code[idx:idx + 4] == bytes([0x83, 0x78, 0x68, 0x00]), code[idx:idx + 4].hex()
    print('selfcheck ok: stores', len(stores), 'lea/add', len(leas))


if __name__ == '__main__':
    args = sys.argv[1:]
    if args and args[0] == '--selfcheck':
        selfcheck(args[1] if len(args) > 1 else 'extracted/exe/Ballerburg.exe')
        sys.exit(0)
    path = args[0]
    va, stores, leas = scan(open(path, 'rb').read())
    print('stores', len(stores), 'lea/add', len(leas))
    if '--list' in args:
        for a, k in stores:
            print('store', hex(a), k)
        for a, k in leas:
            print('lea', hex(a), k)
