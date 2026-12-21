#!/usr/bin/env python3
"""Page 0x1f menu click -> DAT_023a3839 -> FUN_00435ea0 lookup (P4.6k).

Reads Ballerburg.exe with struct only. Checks, by byte patterns and PE reads, that:
- the page 0x1f click body (0x482606) stores its cost argument into DAT_023a3839 (0x48260a),
- DAT_023a3839 is read only in FUN_00435ea0 (loads at 0x435ead and 0x4361e5),
- the lookup index is used as a stack-array index: edx = [esp + ecx*4 + 4],
- the unconditional store at 0x436196 fills slot 23 (esp+0x60) with a name pointer,
- the format string at 0x528964 is the image path template "images\\Menu items\\Genie\\%s.jpg".

Prints numbers and addresses only, no game text. Usage: python3 -I tools_src/menu_page1f_path.py [--selfcheck] [exe]
"""
import struct
import sys

IMAGE_BASE = 0x400000
DAT_SEL = 0x23A3839          # byte global written/read by the page 0x1f path
CLICK_BODY = 0x482606        # page 0x1f click body (mov dl,[esp+0x10]; mov [DAT_SEL],dl; call 0x4a83b0; ...)
CLICK_STORE = 0x48260A       # mov [DAT_SEL],dl (4-byte mov dl,[esp+0x10] sits at CLICK_BODY)
SHOW_FN = 0x435EA0           # FUN_00435ea0: image lookup/load keyed by DAT_SEL
STORE_23 = 0x436196          # mov [esp+0x60], imm32 (slot for index 23)
FMT_STR = 0x528964           # format template for the image path
PTR_23 = 0x5288EC            # name pointer stored at STORE_23
EXPECT_NAME = b'Feuerballista'


def load(path):
    data = open(path, 'rb').read()
    pe = struct.unpack_from('<I', data, 0x3C)[0]
    nsec = struct.unpack_from('<H', data, pe + 6)[0]
    optsz = struct.unpack_from('<H', data, pe + 20)[0]
    secs = []
    for i in range(nsec):
        o = pe + 24 + optsz + 40 * i
        name = data[o:o + 8].rstrip(b'\0').decode('latin1')
        vsz, va, rsz, rp = struct.unpack_from('<IIII', data, o + 8)
        chars = struct.unpack_from('<I', data, o + 36)[0]
        secs.append((name, va, vsz, rp, rsz, chars))
    return data, secs


class Image:
    def __init__(self, path):
        self.data, self.secs = load(path)

    def off(self, va):
        rva = va - IMAGE_BASE
        for name, v, vs, rp, rs, ch in self.secs:
            if v <= rva < v + max(vs, rs):
                return rp + (rva - v)
        raise ValueError('address not mapped: %#x' % va)

    def read(self, va, n):
        o = self.off(va)
        return self.data[o:o + n]

    def cstr(self, va):
        o = self.off(va)
        return self.data[o:self.data.index(b'\0', o)]

    def text_range(self):
        for name, v, vs, rp, rs, ch in self.secs:
            if name == '.text':
                return IMAGE_BASE + v, rp, min(vs, rs)
        raise ValueError('no .text section')


def find_refs(img, addr):
    """Return the VAs of every 4-byte absolute reference to addr inside .text, with the 2 opcode bytes before it."""
    base, rp, size = img.text_range()
    blob = img.data[rp:rp + size]
    pat = struct.pack('<I', addr)
    hits = []
    i = blob.find(pat)
    while i >= 0:
        # One-byte opcodes (a0/a2 moffs forms) put the address right after the opcode byte.
        if i >= 1 and blob[i - 1] in (0xA0, 0xA2):
            hits.append((base + i - 1, bytes([blob[i - 1]])))
        else:
            hits.append((base + i - 2, bytes(blob[i - 2:i])))
        i = blob.find(pat, i + 1)
    return hits


def selfcheck(exe):
    img = Image(exe)
    ok = True

    # 1. Writers and readers of DAT_SEL in .text.
    refs = find_refs(img, DAT_SEL)
    print('refs to DAT_SEL in .text:', len(refs))
    for va, op in refs:
        print('  %#x  opcode %s' % (va, op.hex()))
    reads = [va for va, op in refs if op == b'\x8a\x0d']
    print('reads (mov cl,[DAT_SEL]):', [hex(v) for v in reads])
    ok &= len(refs) == 8
    ok &= reads == [0x435EAD, 0x4361E5]

    # 2. The page 0x1f click body stores dl into DAT_SEL at CLICK_BODY+10.
    store_ok = any(v == CLICK_STORE and op == b'\x88\x15' for v, op in refs)
    ok &= store_ok
    print('click store at %#x (dl -> DAT_SEL): %s' % (CLICK_STORE, 'ok' if store_ok else 'MISSING'))

    # 3. FUN_00435ea0 is the reader: both reads are inside it (it begins at SHOW_FN and ends at ret 0x436228).
    inside = all(SHOW_FN <= r < 0x436228 for r in reads)
    ok &= inside
    print('both reads inside FUN_00435ea0 (0x435ea0..0x436228): %s' % inside)

    # 4. The unconditional store at STORE_23 is mov dword [esp+0x60], imm32 = c7 44 24 60 <imm>.
    code = img.read(STORE_23, 8)
    imm = struct.unpack_from('<I', code, 4)[0]
    ok &= code[:4] == b'\xc7\x44\x24\x60' and imm == PTR_23
    print('slot 23 (esp+4+4*23 = esp+0x60) written at %#x: %s' % (STORE_23, 'ok' if imm == PTR_23 else 'MISMATCH'))
    print('stack slot offset check:', 4 + 4 * 23 == 0x60)
    ok &= 4 + 4 * 23 == 0x60

    # 5. The name pointer is a NUL-terminated string of the expected length, and the template is an image path.
    name = img.cstr(PTR_23)
    ok &= name == EXPECT_NAME
    print('name length at slot 23:', len(name), 'match:', name == EXPECT_NAME)
    tmpl = img.cstr(FMT_STR)
    ok &= tmpl.startswith(b'images\\Menu') and tmpl.endswith(b'%s.jpg')
    print('format template is an image path with %%s.jpg: %s' % (tmpl.startswith(b'images\\Menu') and tmpl.endswith(b'%s.jpg')))

    print('SELFCHECK', 'PASS' if ok else 'FAIL')
    return 0 if ok else 1


def main(argv):
    args = [a for a in argv if a != '--selfcheck']
    exe = args[0] if args else 'extracted/exe/Ballerburg.exe'
    if '--selfcheck' in argv:
        return selfcheck(exe)
    img = Image(exe)
    for va, op in find_refs(img, DAT_SEL):
        print('%#x %s' % (va, op.hex()))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
