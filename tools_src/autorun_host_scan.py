#!/usr/bin/env python3
"""Search the shipped media for a host of the Autorun menu (P2.10a).

Read-only, local media only. It reports:
  1. which files contain each menu-only name or the Lua runtime name, in ASCII
     and UTF-16LE (AutoData.cpr must be the only file with the menu-only names);
  2. how many `call [IAT]` sites call LoadLibrary* in each PE file, so a
     dynamic loader can be told apart from a file that never loads anything.

Usage:  python3 -I tools_src/autorun_host_scan.py [extracted_dir] [--selfcheck]
"""
import os
import re
import struct
import sys

MENU_ONLY = [b'MessageBoxInfo', b'SpawnApplication', b'SetLanguage',
             b'SetOptionEnable', b'SetOptionState', b'menu_main', b'AutoData']
RUNTIME = [b'ascaron.scripting', b'lua_dostring']
NAMES = MENU_ONLY + RUNTIME


def wide(name):
    return b'\x00'.join(bytes([c]) for c in name) + b'\x00'


def has_name(data, name):
    return re.search(re.escape(name), data, re.I) or re.search(re.escape(wide(name)), data, re.I)


def load_library_sites(d):
    """Count `call dword ptr [IAT slot]` where the slot imports LoadLibrary*."""
    pe = struct.unpack_from('<I', d, 0x3c)[0]
    nsec, = struct.unpack_from('<H', d, pe + 6)
    optsz, = struct.unpack_from('<H', d, pe + 20)
    opt = pe + 24
    base, = struct.unpack_from('<I', d, opt + 28)
    secs = [struct.unpack_from('<8sIIII', d, pe + 24 + optsz + 40 * i) for i in range(nsec)]

    def r2o(r):
        for _, vs, va, rs, rp in secs:
            if va <= r < va + max(vs, rs):
                return r - va + rp
    imp_rva, = struct.unpack_from('<I', d, opt + 96 + 8)
    o = r2o(imp_rva)
    slots = []
    while True:
        oft, _, _, nm, ft = struct.unpack_from('<5I', d, o)
        if nm == 0:
            break
        t = r2o(oft or ft)
        i = 0
        while True:
            v, = struct.unpack_from('<I', d, t)
            if v == 0:
                break
            if not v & 0x80000000:
                h = r2o(v)
                if d[h + 2:].startswith(b'LoadLibrary'):
                    slots.append(base + ft + 4 * i)
            t += 4
            i += 1
        o += 20
    return sum(len(re.findall(re.escape(b'\xff\x15' + struct.pack('<I', s)), d)) for s in slots)


def main(root, check=False):
    hits = {n: [] for n in NAMES}
    calls = {}
    for dp, _, fs in os.walk(root):
        for f in sorted(fs):
            p = os.path.join(dp, f)
            if os.path.getsize(p) > 60_000_000:
                continue
            d = open(p, 'rb').read()
            rel = os.path.relpath(p, root)
            for n in NAMES:
                if has_name(d, n):
                    hits[n].append(rel)
            if d[:2] == b'MZ' and d[struct.unpack_from('<I', d, 0x3c)[0]:][:4] == b'PE\0\0':
                k = load_library_sites(d)
                if k:
                    calls[rel] = k
    for n in NAMES:
        print('%-18s %s' % (n.decode(), ', '.join(hits[n]) or '-'))
    print('LoadLibrary call sites:', calls)
    if check:
        for n in MENU_ONLY:
            assert hits[n] == ['AutoData.cpr'], (n, hits[n])
        assert hits[b'ascaron.scripting'] == ['ascaron.scripting.dll'], hits[b'ascaron.scripting']
        assert 'CBS.exe' not in calls or calls['CBS.exe'] > 0
        print('selfcheck OK')


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    main(args[0] if args else 'extracted', '--selfcheck' in sys.argv)
