# P2.12c: sgl texture lock block and the decode target of .sks frames. Read-only, embeds no game bytes.
#
# Static part (pure stdlib): checks the instruction bytes and tables that the notes cite, in d3d_Dll.dll,
# Vto.dll and Ballerburg.exe.
# Dynamic part (--emulate; needs `pip install unicorn pillow`): runs the game's own code in the Unicorn
# CPU emulator, without Wine and without a window:
#   - aim.dll AIM_CONVERT_RAW, to get the byte order of the AIM pixel codes 3 and 4;
#   - ijl11.dll ijlInit/ijlRead/ijlFree with the property values Vto.dll sets (4 channels, DIBColor 5),
#     to get the byte order written to the locked texture, compared with Pillow's decode of the same JPEG.
#
# Usage:
#   python3 -I tools_src/sgl_lock_decode.py               # print the lock block and the static evidence
#   python3 -I tools_src/sgl_lock_decode.py --emulate     # run the emulation on frame 0 of all 112 clips
#   python3 -I tools_src/sgl_lock_decode.py --selfcheck   # static asserts; emulation too if unicorn+Pillow exist
import glob
import io
import os
import struct
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = os.path.join(ROOT, 'extracted/installer/app')
EXE = os.path.join(ROOT, 'extracted/exe/Ballerburg.exe')

LOCK_BLOCK = [  # filled by d3d_Dll.dll 0x05014d00
    (0x00, 'bits', 'texture+0x18, system-memory pixels, top row first'),
    (0x04, 'palette', 'texture+0x44, 256 dwords; only for palette textures (create flag 0x20), else 0'),
    (0x08, 'width', 'texture+0x20 (u16), pixels'),
    (0x0C, 'height', 'texture+0x22 (u16), pixels'),
    (0x10, 'pitch', 'texture+0x28, bytes per row = (width * bytes_per_pixel + 3) & ~3'),
]

# (file, VA, instruction bytes, meaning)
CODE = [
    ('d3d_Dll.dll', 0x0501F53B, 'ff5204', 'sgl_LockTexture calls texture vtable +4'),
    ('d3d_Dll.dll', 0x05014D2A, '8b4d28 33c0 668b4522 33d2 668b5520', 'lock: load pitch, height, width'),
    ('d3d_Dll.dll', 0x05014D39, '894b10 89430c 8b4518', 'lock: block+0x10 = pitch, +0x0c = height; load bits'),
    ('d3d_Dll.dll', 0x05014D44, '895308 8903', 'lock: block+0x08 = width, +0x00 = bits'),
    ('d3d_Dll.dll', 0x05014822, 'b004 884624 884625', 'create: 4 bytes per pixel, AIM code 4'),
    ('Vto.dll', 0x10001671, '8d442418 6a02 50 51', 'lock block at esp+0x18, lock flag 2 (write)'),
    ('Vto.dll', 0x100016CF, '8b442418', 'block+0x00 (bits)'),
    ('Vto.dll', 0x100016D7, '8b4c2420', 'block+0x08 (width)'),
    ('Vto.dll', 0x100016DF, '89442430', 'IJL DIBBytes = bits'),
    ('Vto.dll', 0x100016E3, '8b442428', 'block+0x10 (pitch)'),
    ('Vto.dll', 0x100016F7, 'c744244804000000 c744244c05000000', 'IJL DIBChannels = 4, DIBColor = 5'),
    ('Ballerburg.exe', 0x436579, '6843000001', 'create flags 0x1000043'),
    ('Ballerburg.exe', 0x465C42, '8a1c01 8818 83c004', 'copy byte 3 of each 4-byte pixel (alpha) from the mask'),
]
IJL_COLOR_USED = 5
AIM_CODE_USED = 4


class PE:
    def __init__(self, path):
        with open(path, 'rb') as f:
            self.d = d = f.read()
        pe = struct.unpack_from('<I', d, 0x3C)[0]
        assert d[pe:pe + 4] == b'PE\0\0', path
        nsec, optsz = struct.unpack_from('<H', d, pe + 6)[0], struct.unpack_from('<H', d, pe + 20)[0]
        self.base = struct.unpack_from('<I', d, pe + 24 + 28)[0]
        self.image_size = struct.unpack_from('<I', d, pe + 24 + 56)[0]
        self.dirs = [struct.unpack_from('<II', d, pe + 24 + 96 + 8 * i) for i in range(16)]
        self.sections = []
        for i in range(nsec):
            vsize, va, rsize, raw = struct.unpack_from('<4I', d, pe + 24 + optsz + 40 * i + 8)
            self.sections.append((va, vsize, raw, rsize))

    def at(self, va, n):
        rva = va - self.base
        for sva, _, raw, rsize in self.sections:
            if sva <= rva and rva + n <= sva + rsize:
                return self.d[raw + rva - sva:raw + rva - sva + n]
        raise ValueError('no file data at 0x%x' % va)

    def u32s(self, va, n):
        return struct.unpack('<%dI' % n, self.at(va, 4 * n))

    def cstr(self, va):
        return self.at(va, 64).split(b'\0')[0].decode('latin1')

    def exports(self):
        """Return ({name: VA}, {ordinal: VA})."""
        b = self.base
        t = self.u32s(b + self.dirs[0][0], 10)
        ord_base, nfun, nname, funs, names, ords = t[4:10]
        fv = self.u32s(b + funs, nfun)
        ov = struct.unpack('<%dH' % nname, self.at(b + ords, 2 * nname))
        by_name = {self.d_cstr(b + n): b + fv[o] for n, o in zip(self.u32s(b + names, nname), ov)}
        return by_name, {ord_base + i: b + v for i, v in enumerate(fv) if v}

    def d_cstr(self, va):
        out = b''
        while not out.endswith(b'\0'):
            out += self.at(va + len(out), 1)
        return out[:-1].decode('latin1')

    def imports(self):
        """Yield (IAT slot VA, function name or ord<N>)."""
        b, p = self.base, self.base + self.dirs[1][0]
        while True:
            oft, _, _, name, ft = self.u32s(p, 5)
            if not name:
                return
            i = 0
            while True:
                v = self.u32s(b + (oft or ft) + 4 * i, 1)[0]
                if not v:
                    break
                yield b + ft + 4 * i, 'ord%d' % (v & 0xFFFF) if v >> 31 else self.d_cstr(b + v + 2)
                i += 1
            p += 20


def load(name):
    return PE(EXE if name == 'Ballerburg.exe' else os.path.join(APP, name))


def static_check():
    files = {}
    for name, va, code, meaning in CODE:
        pe = files.setdefault(name, load(name))
        want = bytes.fromhex(code)
        assert pe.at(va, len(want)) == want, '%s 0x%x: %s' % (name, va, meaning)
    dll, exe = files['d3d_Dll.dll'], files['Ballerburg.exe']
    names, _ = dll.exports()
    assert names['sgl_LockTexture'] == 0x0501F520 and names['sgl_UnlockTexture'] == 0x0501F540
    assert names['sgl_CreateMemoryTexture'] == 0x0501F110
    # both texture classes share the same lock (vtable +4) and unlock (+8)
    tex, mem = dll.u32s(0x050578F0, 3), dll.u32s(0x050580E0, 3)
    assert tex[1:] == mem[1:] == (0x05014D00, 0x05014EA0), (tex, mem)
    # EXE wrappers jump through the slots of sgl_CreateMemoryTexture / LockTexture / UnlockTexture (P2.4h table)
    slots = {exe.cstr(0x530184 + 0x44 * k): exe.u32s(0x530184 + 0x44 * k - 4, 1)[0] for k in range(193)}
    for wrapper, name in ((0x4A1DB0, 'sgl_CreateMemoryTexture'), (0x4A2640, 'sgl_LockTexture'),
                          (0x4A2650, 'sgl_UnlockTexture')):
        assert exe.at(wrapper, 6) == b'\xff\x25' + struct.pack('<I', slots[name]), name
    assert exe.cstr(0x528B54) == 'images/MenuItems/0640TalkBlende.tga'
    assert exe.cstr(0x528B30) == 'images/MenuItems/1024TalkBlende.tga'
    print('static OK: %d code sites, shared lock/unlock of both texture classes, 3 EXE wrappers, 2 mask names'
          % len(CODE))


# stdcall argument counts of the Windows functions the two DLLs reach in these calls
STUB_ARGS = {
    'HeapAlloc': 3, 'HeapFree': 3, 'HeapReAlloc': 4, 'LocalAlloc': 2, 'LocalFree': 1, 'VirtualAlloc': 4,
    'VirtualFree': 3, 'InitializeCriticalSection': 1, 'EnterCriticalSection': 1, 'LeaveCriticalSection': 1,
    'DeleteCriticalSection': 1, 'GetVersion': 0, 'GetCurrentThreadId': 0, 'GetLastError': 0, 'GetModuleHandleA': 1,
    'GetModuleFileNameA': 3, 'GetFileVersionInfoSizeA': 2, 'RegOpenKeyExA': 5, 'RegCloseKey': 1,
}
STUB_ZERO = ('LocalFree', 'GetLastError', 'GetFileVersionInfoSizeA')
STUBS, STOP, HEAP, STACK_TOP = 0x7F000000, 0x7F000FF0, 0x01000000, 0x073F0000


class Emulator:
    """Loads one 32-bit DLL at its image base and calls functions in it; Windows calls go to small stubs."""

    def __init__(self, name):
        import unicorn
        from unicorn import x86_const as x
        self.x = x
        pe = load(name)
        self.u = u = unicorn.Uc(unicorn.UC_ARCH_X86, unicorn.UC_MODE_32)
        u.mem_map(pe.base, (pe.image_size + 0xFFF) & ~0xFFF)
        for va, _, raw, rsize in pe.sections:
            u.mem_write(pe.base + va, pe.d[raw:raw + rsize])
        u.mem_map(0, 0x1000)  # fs base is 0, so the exception chain head fs:[0] lives here
        u.mem_map(HEAP, 0x4000000)
        u.mem_map(STACK_TOP & ~0x3FFFFF, 0x400000)
        u.mem_map(STUBS, 0x1000)
        self.heap, self.stubs = HEAP, {}
        for i, (slot, fn) in enumerate(pe.imports()):
            self.stubs[STUBS + 4 * i] = fn
            u.mem_write(slot, struct.pack('<I', STUBS + 4 * i))
        assert STUBS + 4 * len(self.stubs) < STOP
        self.names, self.ordinals = pe.exports()
        self.error = None
        u.hook_add(unicorn.UC_HOOK_CODE, self._stub, begin=STUBS, end=STUBS + 0xFFF)

    def alloc(self, n):
        p = self.heap
        self.heap += (n + 0x1F) & ~0xF
        return p

    def _stub(self, u, addr, _size, _data):
        x = self.x
        fn = self.stubs.get(addr)
        if fn not in STUB_ARGS:
            self.error = 'no stub for %s' % fn
            u.emu_stop()
            return
        esp = u.reg_read(x.UC_X86_REG_ESP)
        ret, *a = struct.unpack('<5I', u.mem_read(esp, 20))
        r = 1
        if fn == 'HeapAlloc':
            r = self.alloc(a[2])
        elif fn == 'HeapReAlloc':
            r = self.alloc(a[3])
            u.mem_write(r, bytes(u.mem_read(a[2], a[3])))
        elif fn == 'LocalAlloc':
            r = self.alloc(a[1])
        elif fn == 'VirtualAlloc':
            r = a[0] or (self.alloc(a[1] + 0xFFF) + 0xFFF) & ~0xFFF
        elif fn == 'RegOpenKeyExA':
            r = 2  # file not found: no registry settings
        elif fn in STUB_ZERO:
            r = 0
        u.reg_write(x.UC_X86_REG_EAX, r)
        u.reg_write(x.UC_X86_REG_ESP, esp + 4 + 4 * STUB_ARGS[fn])
        u.reg_write(x.UC_X86_REG_EIP, ret)

    def call(self, va, *args):
        self.u.mem_write(STACK_TOP, struct.pack('<%dI' % (1 + len(args)), STOP, *args))
        self.u.reg_write(self.x.UC_X86_REG_ESP, STACK_TOP)
        self.u.emu_start(va, STOP)
        assert self.error is None, self.error
        return struct.unpack('<i', struct.pack('<I', self.u.reg_read(self.x.UC_X86_REG_EAX)))[0]


def aim_order(code):
    """Byte order of a 4-byte AIM code, found by converting it to RGB565 (code 7)."""
    e = Emulator('aim.dll')
    im, src, dst = e.alloc(0x100), e.alloc(16), e.alloc(16)
    e.call(e.names['?AIM_INIT@@YAXPAUAIM_IMAGE@@@Z'], im)
    e.u.mem_write(src, bytes([255, 0, 0, 0, 0, 255, 0, 0, 0, 0, 255, 0, 0, 0, 0, 0]))
    # AIM_IMAGE: source {bits, palette, width, height, bytes per pixel, code, pitch}, the same for the target at +0x2c
    e.u.mem_write(im, struct.pack('<7I', src, 0, 4, 1, 4, code, 16))
    e.u.mem_write(im + 0x2C, struct.pack('<7I', dst, 0, 4, 1, 2, 7, 8))
    assert e.call(e.names['?AIM_CONVERT_RAW@@YAHPAUAIM_IMAGE@@@Z'], im) == 1
    px = struct.unpack('<4H', e.u.mem_read(dst, 8))
    return ''.join({0xF800: 'R', 0x07E0: 'G', 0x001F: 'B', 0: 'A'}[v] for v in px)


def ijl_decode(jpeg, pad):
    """Decode like SKDN_RenderVideoFrame (0x10001580); return (width, height, rows without padding, padding bytes)."""
    e = Emulator('ijl11.dll')
    e.call(0x6001A1D0, 0x60000000, 1, 0)  # the DLL's own process-attach code (fills its function tables)
    init, free, read = (e.ordinals[n] for n in (2, 3, 4))
    pr, buf = e.alloc(0x4E40), e.alloc(len(jpeg))
    e.u.mem_write(buf, jpeg)
    assert e.call(init, pr) == 0
    e.u.mem_write(pr + 0x24, struct.pack('<2I', buf, len(jpeg)))  # JPGBytes, JPGSizeBytes
    assert e.call(read, pr, 1) == 0  # header from a buffer
    w, h = struct.unpack('<2I', e.u.mem_read(pr + 0x2C, 8))
    pitch = 4 * w + pad
    out = e.alloc(pitch * h)
    e.u.mem_write(out, b'\xCC' * (pitch * h))
    e.u.mem_write(pr + 4, struct.pack('<6I', out, w, h, pad, 4, IJL_COLOR_USED))
    assert e.call(read, pr, 3) == 0  # whole image from a buffer
    assert e.call(free, pr) == 0
    raw = bytes(e.u.mem_read(out, pitch * h))
    rows = [raw[y * pitch:(y + 1) * pitch] for y in range(h)]
    return w, h, b''.join(r[:4 * w] for r in rows), b''.join(r[4 * w:] for r in rows)


def mean_error(a, b):
    return sum(abs(p - q) for p, q in zip(a, b)) / len(a)


def emulate():
    from PIL import Image
    order3, order4 = aim_order(3), aim_order(AIM_CODE_USED)
    print('aim.dll: code 3 = %s, code 4 = %s (byte order in memory)' % (order3, order4))
    assert (order3, order4) == ('RGBA', 'BGRA')
    clips = sorted(glob.glob(os.path.join(APP, 'Videos/*/*.sks')))
    worst, closest = 0.0, 1e9
    for path in clips:
        with open(path, 'rb') as f:
            d = f.read()
        off, size = struct.unpack_from('<2I', d, 0x20)
        w, h, px, padding = ijl_decode(d[off:off + size], 16)
        with Image.open(io.BytesIO(d[off:off + size])) as im:
            assert im.size == (w, h)
            ref = im.convert('RGB').tobytes()
        ch = [px[i::4] for i in range(4)]
        rc = [ref[i::3] for i in range(3)]
        as_rgba = sum(mean_error(ch[i], rc[i]) for i in range(3)) / 3
        as_bgra = sum(mean_error(ch[2 - i], rc[i]) for i in range(3)) / 3
        assert set(ch[3]) == {255} and set(padding) == {0xCC}, path
        assert as_rgba < as_bgra, path
        worst, closest = max(worst, as_rgba), min(closest, as_bgra)
    print('ijl11.dll: %d clips, frame 0: bytes R,G,B,255; padding untouched; mean error against Pillow '
          'at most %.2f as RGBA, at least %.2f as BGRA' % (len(clips), worst, closest))
    return len(clips), worst, closest


def selfcheck():
    static_check()
    try:
        import PIL  # noqa: F401
        import unicorn  # noqa: F401
    except ImportError as err:
        print('emulation SKIPPED (%s); pip install unicorn pillow' % err)
    else:
        n, worst, closest = emulate()
        assert n == 112 and worst < 6 < closest, (n, worst, closest)
    print('selfcheck OK')


def main(argv):
    if argv == ['--selfcheck']:
        selfcheck()
    elif argv == ['--emulate']:
        emulate()
    elif not argv:
        for off, name, meaning in LOCK_BLOCK:
            print('+0x%02x %-8s %s' % (off, name, meaning))
        static_check()
    else:
        sys.exit('usage: sgl_lock_decode.py [--emulate | --selfcheck]')


if __name__ == '__main__':
    main(sys.argv[1:])
