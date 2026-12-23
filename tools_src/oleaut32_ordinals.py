"""P3.13a. Names of the 35 OLEAUT32 imports (all by ordinal), with a check of the names against the call sites.

The names come from Wine's dlls/oleaut32/oleaut32.spec (fetched by import_pops.py --fetch). An ordinal table alone
does not show that the EXE uses the function that way, so the tool also counts the arguments pushed at each
direct call site and compares them with the argument dwords of the named function.

    python3 -I tools_src/oleaut32_ordinals.py [exe]        # table: ordinal, name, IAT slot, argument dwords, sites
    python3 -I tools_src/oleaut32_ordinals.py --selfcheck  # asserts names, slots, sites and push counts

Needs objdump (binutils). With extracted_out/wine-spec/oleaut32.spec present, NAMES is compared with it too.
"""
import argparse
import re
import struct
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EXE = ROOT / 'extracted' / 'exe' / 'Ballerburg.exe'
SPAWN = ROOT / 'extracted' / 'exe' / 'Spawn.exe'
SPEC = ROOT / 'extracted_out' / 'wine-spec' / 'oleaut32.spec'
# ordinal -> (name, argument dwords on the x86 stack); only the ordinals the EXE imports
NAMES = {
    2: ('SysAllocString', 1), 4: ('SysAllocStringLen', 2), 5: ('SysReAllocStringLen', 3),
    6: ('SysFreeString', 1), 7: ('SysStringLen', 1), 9: ('VariantClear', 1), 10: ('VariantCopy', 2),
    12: ('VariantChangeType', 4), 15: ('SafeArrayCreate', 3), 16: ('SafeArrayDestroy', 1),
    17: ('SafeArrayGetDim', 1), 18: ('SafeArrayGetElemsize', 1), 19: ('SafeArrayGetUBound', 3),
    20: ('SafeArrayGetLBound', 3), 21: ('SafeArrayLock', 1), 22: ('SafeArrayUnlock', 1),
    23: ('SafeArrayAccessData', 2), 24: ('SafeArrayUnaccessData', 1), 25: ('SafeArrayGetElement', 3),
    26: ('SafeArrayPutElement', 3), 27: ('SafeArrayCopy', 2), 36: ('SafeArrayAllocDescriptor', 2),
    37: ('SafeArrayAllocData', 1), 38: ('SafeArrayDestroyDescriptor', 1), 39: ('SafeArrayDestroyData', 1),
    40: ('SafeArrayRedim', 2), 94: ('VarDateFromStr', 4), 104: ('VarCyFromStr', 4),
    113: ('VarBstrFromCy', 5), 114: ('VarBstrFromDate', 5), 148: ('SafeArrayPtrOfIndex', 3),
    149: ('SysStringByteLen', 1), 150: ('SysAllocStringByteLen', 2), 161: ('LoadTypeLib', 2),
    185: ('VariantTimeToSystemTime', 3),
}
TOTAL = 138  # direct call sites of all 35
WIDE = ('int64', 'double')
# instructions the compiler schedules between the argument pushes; they do not end a push run
BETWEEN = ('mov', 'lea', 'or', 'and', 'xor', 'fld', 'fstp')


def sections(data):
    pe = struct.unpack_from('<I', data, 0x3c)[0]
    nsec, optsize = struct.unpack_from('<H', data, pe + 6)[0], struct.unpack_from('<H', data, pe + 20)[0]
    base = struct.unpack_from('<I', data, pe + 24 + 28)[0]
    imports = struct.unpack_from('<I', data, pe + 24 + 104)[0]
    secs = [struct.unpack_from('<8sIIII', data, pe + 24 + optsize + 40 * i) for i in range(nsec)]
    return base, imports, secs


def imported_ordinals(data):
    """OLEAUT32 ordinal -> IAT slot VA; an import by name would raise."""
    base, imports, secs = sections(data)

    def off(rva):
        for _, vsize, va, rawsize, raw in secs:
            if va <= rva < va + max(vsize, rawsize):
                return raw + rva - va
        raise ValueError(hex(rva))

    p = off(imports)
    while True:
        lookup, _, _, name, iat = struct.unpack_from('<5I', data, p)
        if not name:
            raise ValueError('no OLEAUT32 import')
        dll = data[off(name):data.index(b'\0', off(name))]
        if dll.lower() == b'oleaut32.dll':
            break
        p += 20
    slots, i = {}, 0
    while (v := struct.unpack_from('<I', data, off(lookup or iat) + 4 * i)[0]):
        if not v >> 31:
            raise ValueError('import by name')
        slots[v & 0xffff] = base + iat + 4 * i
        i += 1
    return slots


def call_sites(exe, slots):
    """ordinal -> [(site VA, pushes)] for `call [slot]`. pushes = PUSHes in the run before the call. The run
    ends at any instruction not in BETWEEN; it can be longer than the argument list (saved registers)."""
    text = subprocess.run(['objdump', '-d', '-M', 'intel', '--no-show-raw-insn', str(exe)],
                          check=True, capture_output=True, text=True).stdout
    by_slot = {va: o for o, va in slots.items()}
    sites, run = {o: [] for o in slots}, 0
    for line in text.splitlines():
        m = re.match(r'\s*([0-9a-f]+):\s+(\S+)\s*(.*)', line)
        if not m:
            continue
        op = m.group(2)
        if op == 'push':
            run += 1
        elif op not in BETWEEN:
            c = re.match(r'DWORD PTR ds:0x([0-9a-f]+)', m.group(3)) if op == 'call' else None
            if c and int(c.group(1), 16) in by_slot:
                sites[by_slot[int(c.group(1), 16)]].append((int(m.group(1), 16), run))
            run = 0
    return sites


def spec_names(path):
    out = {}
    for line in path.read_text(encoding='utf-8').splitlines():
        m = re.match(r'(\d+)\s+stdcall\s+(?:-\S+\s+)*(\w+)\s*\(([^)]*)\)', line)
        if m:
            out[int(m.group(1))] = (m.group(2), sum(2 if t in WIDE else 1 for t in m.group(3).split()))
    return out


def selfcheck():
    slots = imported_ordinals(EXE.read_bytes())
    assert len(slots) == 35 and set(slots) == set(NAMES)
    assert {o: slots[o] for o in (9, 104, 113, 150)} == {9: 0x4ed4ac, 104: 0x4ed46c, 113: 0x4ed468, 150: 0x4ed474}
    sites = call_sites(EXE, slots)
    assert sites[104] == [(0x4b5bf8, 4)] and sites[113] == [(0x4b5ce5, 5)], (sites[104], sites[113])
    assert sites[150] == [(a, 2) for a in (0x4b48c1, 0x4b4943, 0x4b50fe, 0x4e4e49)], sites[150]
    clear = sites[9]
    assert len(clear) == 42, len(clear)
    total = sum(map(len, sites.values()))
    short = [(o, hex(a), n) for o in sites for a, n in sites[o] if n < NAMES[o][1]]
    assert total == TOTAL and not short, (total, short)
    assert set(imported_ordinals(SPAWN.read_bytes())) == set(slots)
    if SPEC.exists():
        spec = spec_names(SPEC)
        diff = {o: (NAMES[o], spec.get(o)) for o in NAMES if NAMES[o] != spec.get(o)}
        assert not diff, diff
        print('names and argument sizes equal to the Wine spec: %d of %d' % (len(NAMES), len(NAMES)))
    else:
        print('Wine spec not fetched, name comparison skipped (import_pops.py --fetch)')
    print('selfcheck ok: 35 ordinals, %d direct call sites, none with fewer pushes than arguments; '
          'sites of 9: 42, 104: 1, 113: 1, 150: 4' % total)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('exe', nargs='?', default=EXE)
    ap.add_argument('--selfcheck', action='store_true')
    a = ap.parse_args()
    if a.selfcheck:
        return selfcheck()
    slots = imported_ordinals(Path(a.exe).read_bytes())
    sites = call_sites(a.exe, slots)
    for o in sorted(slots):
        name, args = NAMES.get(o, ('?', 0))
        short = sum(n < args for _, n in sites[o])
        print('%4d %-27s slot 0x%x args %d direct calls %d fewer pushes %d  %s' % (
            o, name, slots[o], args, len(sites[o]), short, ' '.join('0x%x/%d' % s for s in sites[o])))


if __name__ == '__main__':
    main()
