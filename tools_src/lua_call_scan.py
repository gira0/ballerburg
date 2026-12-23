#!/usr/bin/env python3
"""Map which shipped files reference the Lua layer (P2.10).

Scans extracted/ (local media only, nothing is written) for:
  - the Lua runtime and its exports (ascaron.scripting.dll, lua_* names),
  - the menu script name (menu_main.lua) and the host functions the
    AutoData.cpr menu Lua calls (Action.*, Menu.*, Query.*, Registry.*),
and prints the function definitions and call names of the menu Lua body
at AutoData.cpr offset 0x41FE0 (5,363 bytes).

Usage:  python3 -I tools_src/lua_call_scan.py [extracted_dir] [--selfcheck]
"""
import os
import re
import sys

LUA_OFF = 0x41FE0          # AutoData.cpr menu Lua body (P2.2e, P2.7)
LUA_LEN = 5363
MARKERS = [b'ascaron.scripting', b'Ascaron.Scripting', b'lua_dostring',
           b'lua_dofile', b'menu_main.lua']
# Host names that only the menu Lua uses. PostQuitMessage, FileExists and
# DXVersion also occur in ordinary Win32 or DirectX code, so they are not
# evidence and are left out of the exclusivity check.
HOST_NAMES = [b'MessageBoxInfo', b'SpawnApplication', b'SetLanguage',
              b'SetOptionEnable', b'SetOptionState']


def scan(root):
    """Return {relpath: {marker: count}} for files that hit at least one marker."""
    hits = {}
    for dp, _, fns in os.walk(root):
        for fn in fns:
            p = os.path.join(dp, fn)
            try:
                with open(p, 'rb') as fh:
                    d = fh.read()
            except OSError:
                continue
            found = {m.decode(): d.count(m) for m in MARKERS + HOST_NAMES if m in d}
            if found:
                hits[os.path.relpath(p, root)] = found
    return hits


def menu_lua(root):
    with open(os.path.join(root, 'AutoData.cpr'), 'rb') as fh:
        fh.seek(LUA_OFF)
        return fh.read(LUA_LEN).decode('latin1')


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    root = args[0] if args else 'extracted'
    hits = scan(root)
    for rel in sorted(hits):
        print(rel, hits[rel])
    t = menu_lua(root)
    defs = re.findall(r'function\s+([A-Za-z_][\w.:]*)', t)
    calls = sorted(set(re.findall(r'([A-Za-z_][\w.]*)\s*\(', t)))
    print('menu Lua: %d bytes, %d lines, %d function defs' % (len(t), t.count('\n'), len(defs)))
    print('defs:', ' '.join(defs))
    print('calls:', ' '.join(calls))
    return hits, t, defs


def selfcheck():
    hits, t, defs = main()
    # Counts asserted from the local media (P2.10 evidence).
    assert len(t.encode('latin1')) == LUA_LEN
    assert t.count('\n') == 148, t.count('\n')
    assert len(defs) == 14, len(defs)
    assert 'OnPlay' in defs and 'OnLoad' in defs
    assert hits['ascaron.scripting.dll']['lua_dostring'] == 1, 'runtime export missing'
    # The Lua runtime is only in its own DLL and in no EXE.
    for exe in ('exe/Ballerburg.exe', 'exe/Spawn.exe', 'CBS.exe'):
        assert not any(k in hits.get(exe, {}) for k in ('ascaron.scripting', 'lua_dostring')), exe
    # Host functions called by the menu Lua occur only inside AutoData.cpr.
    for name in HOST_NAMES:
        keys = [k for k, v in hits.items() if name.decode() in v]
        assert keys == ['AutoData.cpr'], (name, keys)
    assert hits['AutoData.cpr']['menu_main.lua'] == 2, hits['AutoData.cpr']  # XML script= attribute and the Lua path, both in AutoData.cpr
    print('selfcheck OK')


if __name__ == '__main__':
    selfcheck() if '--selfcheck' in sys.argv else main()
