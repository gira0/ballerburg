"""P2.4s. Which sgl_* renderer exports do the game EXEs really call? (question: who calls sgl_RotatePointBuffer?)

The EXE stores the address of each export in a slot (tools_src/sgl_table_survey.py) and calls it through a wrapper
`jmp dword [slot]` (ff 25). The scan is a raw byte search at every offset, not a disassembly, so it can report a caller
that is not real, but it cannot miss a direct one:
  - every place that contains the slot address,
  - every rel8/rel32 call, jmp or conditional jump in the code section that lands on the wrapper,
  - every place that contains the wrapper address (function pointer tables).
Not covered: an address computed at run time, and `loop`/`jecxz` (their one-byte opcodes only gave false hits). Vto.dll carries its own copy of the table and is scanned the same way.
Evidence: notes/P2.4n-chunk-draw-path.md.

    python3 -I tools_src/sgl_callers.py                # one line per export: wrapper address and number of callers
    python3 -I tools_src/sgl_callers.py --selfcheck    # assert the numbers in the note
"""
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EXES = ('extracted/exe/Ballerburg.exe', 'extracted/exe/Spawn.exe')
VTO = 'extracted/installer/app/Vto.dll'
DLL = 'extracted/installer/app/d3d_Dll.dll'
RECORD, COUNT = 0x44, 193
TARGET = 'sgl_RotatePointBuffer'


class Image:
    def __init__(self, path):
        self.data = d = (ROOT / path).read_bytes()
        pe = struct.unpack_from('<I', d, 0x3c)[0]
        count, opt = struct.unpack_from('<H', d, pe + 6)[0], struct.unpack_from('<H', d, pe + 20)[0]
        self.base = struct.unpack_from('<I', d, pe + 52)[0]
        self.sections = []                                   # (va, raw offset, raw size, executable)
        for i in range(count):
            s = pe + 24 + opt + 40 * i
            _, rva, size, raw = struct.unpack_from('<4I', d, s + 8)
            self.sections.append((self.base + rva, raw, size, bool(struct.unpack_from('<I', d, s + 36)[0] & 0x20000000)))

    def va(self, off):
        for va, raw, size, _ in self.sections:
            if raw <= off < raw + size:
                return va + off - raw
        return None

    def find(self, value):
        """Address of every place that holds this dword (any alignment)."""
        res, at, pat = [], -1, struct.pack('<I', value)
        while (at := self.data.find(pat, at + 1)) >= 0:
            res.append(self.va(at))
        return res

    def branches(self):
        """{target: [source]} for every byte pattern that could be a relative call or jump."""
        res, d = {}, self.data
        for va, raw, size, code in self.sections:
            if not code:
                continue
            for i in range(raw, min(raw + size, len(d)) - 6):
                op, at = d[i], va + i - raw
                if op in (0xe8, 0xe9):
                    to = at + 5 + struct.unpack_from('<i', d, i + 1)[0]
                elif op == 0x0f and d[i + 1] & 0xf0 == 0x80:
                    to = at + 6 + struct.unpack_from('<i', d, i + 2)[0]
                elif op == 0xeb or op & 0xf0 == 0x70:
                    to = at + 2 + struct.unpack_from('<b', d, i + 1)[0]
                else:
                    continue
                res.setdefault(to, []).append(at)
        return res


def slot_of(img, name):
    at = img.data.find(name.encode() + b'\0')
    return struct.unpack_from('<I', img.data, at - 4)[0], img.va(at - 4)


def entry(img, jump):
    """Start of the wrapper that ends in `jump`: some push float arguments first. Functions are 16-aligned, 0x90 before."""
    start = jump & ~15
    while img.data[at_raw(img, start) - 1] != 0x90:
        start -= 16
    return start


def survey(img):
    """[(name, wrapper or None, callers, slot uses besides table and wrapper, pointers to the wrapper)]"""
    first, branches, rows = img.data.find(b'sgl_DrawOdinMesh\0'), img.branches(), []
    for k in range(COUNT):
        at = first + RECORD * k
        name = img.data[at:at + 64].split(b'\0')[0].decode('ascii')
        uses = [u for u in img.find(struct.unpack_from('<I', img.data, at - 4)[0]) if u != img.va(at - 4)]
        wrappers = [u - 2 for u in uses if img.data[at_raw(img, u) - 2:at_raw(img, u)] == b'\xff\x25']
        wrapper = entry(img, wrappers[0]) if wrappers else None
        rows.append((name, wrapper, branches.get(wrapper, []), len(uses) - len(wrappers),
                     img.find(wrapper) if wrapper else []))
    return rows


def at_raw(img, va):
    return next(raw + va - start for start, raw, size, _ in img.sections if start <= va < start + size)


def selfcheck():
    for path, want in zip(EXES, (0x4a2290, 0x4a2280)):
        rows = {r[0]: r for r in survey(Image(path))}
        assert len(rows) == COUNT and all(n.startswith('sgl_') for n in rows)
        assert rows[TARGET][1:] == (want, [], 0, []), rows[TARGET]
        called = [r for r in rows.values() if r[1] and r[2]]
        unused = [r for r in rows.values() if r[1] and not r[2] and not r[3] and not r[4]]
        assert (len(called), len(unused)) == (99, 90), (len(called), len(unused))        # the scan does find callers
        assert len(rows['sgl_LoadOdinMesh'][2]) == 499                 # same number as notes/P2.4h-sgl-loader-pointers.md
        print('%s: %d exports called through their wrapper, %d wrappers without a caller, %s at 0x%x: 0 callers'
              % (path, len(called), len(unused), TARGET, want))
    vto = Image(VTO)
    slot, holder = slot_of(vto, TARGET)
    assert slot == 0x1001bad4 and vto.find(slot) == [holder], hex(slot)                    # table entry only
    dll = Image(DLL)
    jumps = dll.branches()
    assert jumps.get(0x5031e76) == [0x501b945] and not dll.find(0x5031e76)                 # the export itself
    assert not jumps.get(0x501b940) and not dll.find(0x501b940)
    print('selfcheck ok')


def main(argv):
    if '--selfcheck' in argv:
        return selfcheck()
    for path in EXES:
        print(path)
        for name, wrapper, callers, other, pointers in survey(Image(path)):
            print('  %-36s %-9s callers %3d  other slot uses %d  pointers %d'
                  % (name, hex(wrapper) if wrapper else '-', len(callers), other, len(pointers)))


if __name__ == '__main__':
    main(sys.argv[1:])
