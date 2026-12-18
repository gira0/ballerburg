# P4.4c: static reference scan for the radial terrain height writer at 0x4063c0.
#
# Finds every way the PE file could name the routine's entry address:
#   * rel32 operands (call, jmp, jcc near) at any byte offset inside .text,
#   * rel8 operands (jmp short, jcc short, jecxz) inside .text,
#   * absolute 4-byte values anywhere in the file (immediates, vtables, function-pointer tables).
# Also checks that the bytes before the entry are a `ret` followed by padding (function boundary).
# A zero count is not proof of no runtime caller: computed targets are not visible here.
# It only shows that no direct or table-based reference exists in the file.
#
# Usage (run with -I; game media stays out of git):
#   python3 -I tools_src/height_writer_refs.py <Ballerburg.exe> [--target 0x4063c0]
#   python3 -I tools_src/height_writer_refs.py --selfcheck <Ballerburg.exe>
import os, struct, sys

TARGET = 0x4063C0
RET_VA = 0x4063B7          # the ret that ends the previous function
REL8_OPCODES = {0xEB, 0xE3, *range(0x70, 0x80)}


def sections(b):
    e_lfanew = struct.unpack_from('<I', b, 0x3C)[0]
    nsec = struct.unpack_from('<H', b, e_lfanew + 6)[0]
    optsz = struct.unpack_from('<H', b, e_lfanew + 20)[0]
    image_base = struct.unpack_from('<I', b, e_lfanew + 24 + 28)[0]
    out = {}
    for k in range(nsec):
        o = e_lfanew + 24 + optsz + 40 * k
        name = b[o:o + 8].rstrip(b'\0').decode('latin1')
        vsz, va, rsz, raw = struct.unpack_from('<IIII', b, o + 8)
        out[name] = (image_base, va, vsz, raw, rsz)
    return out


def scan(b, target=TARGET):
    base, va, vsz, raw, rsz = sections(b)['.text']
    n = min(vsz, rsz)
    rel32, rel8 = [], []
    for off in range(raw, raw + n - 4):
        v = struct.unpack_from('<i', b, off)[0]
        if base + va + (off - raw) + 4 + v == target:
            rel32.append(base + va + (off - raw))
    for off in range(raw, raw + n - 1):
        if b[off] in REL8_OPCODES:
            v = struct.unpack_from('<b', b, off + 1)[0]
            if base + va + (off - raw) + 2 + v == target:
                rel8.append(base + va + (off - raw))
    needle = struct.pack('<I', target)
    absolute, i = [], b.find(needle)
    while i != -1:
        absolute.append(i)
        i = b.find(needle, i + 1)
    return rel32, rel8, absolute, base, va, raw


def byte_at_va(b, base, va, raw, addr):
    return b[raw + (addr - base - va)]


def main(argv):
    selfcheck = '--selfcheck' in argv
    target = TARGET
    if '--target' in argv:
        target = int(argv[argv.index('--target') + 1], 16)
    args = [a for a in argv[1:] if not a.startswith('--') and not a.startswith('0x')]
    default = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'extracted', 'exe', 'Ballerburg.exe')
    path = args[0] if args else default
    b = open(path, 'rb').read()
    rel32, rel8, absolute, base, va, raw = scan(b, target)
    print('target', hex(target), 'rel32 refs', len(rel32), 'rel8 refs', len(rel8),
          'absolute refs', len(absolute))
    ret_ok = byte_at_va(b, base, va, raw, RET_VA) == 0xC3
    pad_ok = all(byte_at_va(b, base, va, raw, a) == 0x90 for a in range(RET_VA + 1, target))
    print('ret at', hex(RET_VA), 'before entry:', ret_ok, '; nop padding to entry:', pad_ok)
    if selfcheck:
        assert len(rel32) == 0 and len(rel8) == 0 and len(absolute) == 0, 'unexpected reference'
        assert ret_ok and pad_ok, 'entry is not at a function boundary'
        assert base == 0x400000 and va == 0x1000 and raw == 0x1000, 'unexpected .text layout'
        print('selfcheck ok: 0 references, entry at a function boundary')
        return 0
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
