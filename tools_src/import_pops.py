"""P1.4o. Stack pop of the imported Win32 calls, so the frame survives an import call.

An import call (`call [IAT]`) leaves ESP unknown in tools_src/receiver_values.py unless the callee's pop is
known: stdcall pops its arguments (N bytes), cdecl/varargs pops nothing. The system DLLs are not on the
media, so the argument lists come from Wine's API specs (dlls/<dll>/<dll>.spec in wine-mirror/wine, public,
LGPL; only the API names and argument types are used, no code). Each stdcall argument takes 4 bytes, except
int64, double and float64, which take 8 (their stack slots are 8 bytes wide on x86 stdcall).

    python3 -I tools_src/import_pops.py --fetch      # download the spec files into extracted_out/wine-spec/
    python3 -I tools_src/import_pops.py --selfcheck  # counts and the pops of known APIs

Output: extracted_out/import-pops/pops.tsv (site, dll, name, convention, pop), not committed.
"""
import argparse
import hashlib
import re
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EXPORT = ROOT / 'extracted_out' / 'mfc-receivers'
SPECS = ROOT / 'extracted_out' / 'wine-spec'
OUT = ROOT / 'extracted_out' / 'import-pops'
BASE = 'https://raw.githubusercontent.com/wine-mirror/wine/master/dlls/%s/%s.spec'
# import DLL name (as the EXE's import table spells it, lower-cased) -> (Wine directory, spec name)
DLLS = {
    'user32.dll': ('user32', 'user32'),
    'gdi32.dll': ('gdi32', 'gdi32'),
    'kernel32.dll': ('kernel32', 'kernel32'),
    'winmm.dll': ('winmm', 'winmm'),
    'advapi32.dll': ('advapi32', 'advapi32'),
    'ole32.dll': ('ole32', 'ole32'),
    'oleaut32.dll': ('oleaut32', 'oleaut32'),
    'shell32.dll': ('shell32', 'shell32'),
}
DECORATED = re.compile(r'^_?(\w+)@(\d+)$')
WIDE_TYPES = {'int64': 8, 'double': 8, 'float64': 8}
LINE = re.compile(r'^@\s+(?:-?\w+\s+)*?(stdcall|cdecl|varargs|thiscall|fastcall)\s+(?:-\w+(?:=\S+)?\s+)*(\w+)\(([^)]*)\)')


def fetch(dest=SPECS):
    dest.mkdir(parents=True, exist_ok=True)
    for dll, (d, spec) in DLLS.items():
        out = dest / (spec + '.spec')
        with urllib.request.urlopen(BASE % (d, spec), timeout=60) as r:
            out.write_bytes(r.read())
        print(spec, hashlib.sha256(out.read_bytes()).hexdigest()[:16], out.stat().st_size)


def parse_spec(path):
    """name -> (convention, pop). Unknown types count as 4 bytes; a stub or ordinal line is not listed."""
    table = {}
    for line in path.read_text(encoding='utf-8', errors='replace').splitlines():
        m = LINE.match(line)
        if not m:
            continue
        conv, name, args = m.group(1), m.group(2), m.group(3).strip()
        if conv in ('cdecl', 'varargs'):
            pop = 0
        else:
            types = [t for t in args.split() if t] if args else []
            pop = sum(WIDE_TYPES.get(t, 4) for t in types)
        table[name] = (conv, pop)
    return table


def load_specs(spec_dir=SPECS):
    return {dll: parse_spec(spec_dir / (spec + '.spec'))
            for dll, (_, spec) in DLLS.items() if (spec_dir / (spec + '.spec')).exists()}


def import_pops(imports_tsv=EXPORT / 'imports.tsv', spec_dir=SPECS):
    """site (int) -> (dll, name, convention, pop); pop None when the API is not in the specs."""
    specs = load_specs(spec_dir)
    res = {}
    for line in imports_tsv.read_text(encoding='utf-8').splitlines():
        cols = line.split('\t')
        site = int(cols[0], 16)
        dll, _, name = cols[3].partition('!')
        table = specs.get(dll.lower())
        hit = table.get(name) if table else None
        deco = DECORATED.match(name)
        if deco:                       # _Name@N: the stdcall decoration carries the pop (mss32.dll)
            hit = ('stdcall', int(deco.group(2)))
        res[site] = (dll, name, hit[0] if hit else None, hit[1] if hit else None)
    return res


def import_slot_pops(imports_tsv=EXPORT / 'imports.tsv', spec_dir=SPECS):
    """IAT slot VA (int) -> pop, from the imports table (column 3 is the slot the call reads)."""
    slots = {}
    specs = import_pops(imports_tsv, spec_dir)
    for line in imports_tsv.read_text(encoding='utf-8').splitlines():
        cols = line.split('\t')
        slot = int(cols[2], 16)
        site = int(cols[0], 16)
        slots[slot] = specs[site][3]
    return slots


def thunk_slots(exe, vas):
    """VA -> IAT slot for thunks `jmp dword ptr [slot]` (FF 25 imm32) at the given VAs, read from the PE file."""
    data = Path(exe).read_bytes()
    e_lfanew = int.from_bytes(data[0x3c:0x40], 'little')
    nsec = int.from_bytes(data[e_lfanew + 6:e_lfanew + 8], 'little')
    opt = int.from_bytes(data[e_lfanew + 20:e_lfanew + 22], 'little')
    image_base = int.from_bytes(data[e_lfanew + 24 + 28:e_lfanew + 24 + 32], 'little')
    secs = []
    for i in range(nsec):
        o = e_lfanew + 24 + opt + 40 * i
        vsize = int.from_bytes(data[o + 8:o + 12], 'little')
        vaddr = int.from_bytes(data[o + 12:o + 16], 'little')
        raw = int.from_bytes(data[o + 20:o + 24], 'little')
        secs.append((vaddr, vsize, raw))
    out = {}
    for va in vas:
        rva = va - image_base
        for vaddr, vsize, raw in secs:
            if vaddr <= rva < vaddr + vsize:
                off = raw + rva - vaddr
                if data[off:off + 2] == b'\xff\x25':
                    out[va] = int.from_bytes(data[off + 2:off + 6], 'little')
                break
    return out


def selfcheck():
    if not (SPECS / 'user32.spec').exists():
        sys.exit('run with --fetch first (writes %s)' % SPECS)
    pops = import_pops()
    known = {s: v for s, v in pops.items() if v[3] is not None}
    print('imports', len(pops), 'with a spec pop', len(known))
    by_name = {(d, n): (c, p) for d, n, c, p in pops.values() if c is not None}
    # facts from the Win32 contract, checked against the spec text
    assert by_name[('USER32.dll', 'GetSystemMetrics')] == ('stdcall', 4)
    assert by_name[('USER32.dll', 'PeekMessageA')] == ('stdcall', 20)
    assert by_name[('KERNEL32.dll', 'GetProcAddress')] == ('stdcall', 8)
    assert by_name[('mss32.dll', '_AIL_set_3D_position@16')] == ('stdcall', 16)
    assert by_name[('WINMM.dll', 'timeGetTime')] == ('stdcall', 0)
    assert all(p % 4 == 0 for _, p in by_name.values()), 'stdcall pops are 4-byte multiples'
    n_std = sum(1 for c, _ in by_name.values() if c == 'stdcall')
    n_unknown = len(pops) - len(known)
    print('stdcall', n_std, 'unknown', n_unknown)
    # counts asserted from the run on the local media (Wine spec sha256 prefixes in the notes)
    assert len(pops) == 261, len(pops)
    # 12 imports are OLEAUT32 ordinals (no name in the spec text); 16 mss32 are decorated, 233 by name
    assert n_unknown == 12 and all(d == 'OLEAUT32.dll' for d, n, c, p in pops.values() if p is None)
    assert len(known) == 249, len(known)
    OUT.mkdir(parents=True, exist_ok=True)
    with open(OUT / 'pops.tsv', 'w', encoding='utf-8') as fh:
        for site, (dll, name, conv, pop) in sorted(pops.items()):
            fh.write('0x%x\t%s\t%s\t%s\t%s\n' % (site, dll, name, conv or '-', '-' if pop is None else pop))
    print('selfcheck ok')


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--fetch', action='store_true')
    ap.add_argument('--selfcheck', action='store_true')
    a = ap.parse_args()
    if a.fetch:
        fetch()
    if a.selfcheck:
        selfcheck()


if __name__ == '__main__':
    main()
