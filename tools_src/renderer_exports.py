"""P1.17. What each function of the renderer DLL (d3d_Dll.dll) does that the game calls, and the order of one battle picture.

    python3 -I tools_src/renderer_exports.py               # table of the used exports (Markdown), then the unused ones
    python3 -I tools_src/renderer_exports.py --frame       # renderer calls of the battle painter 0x439a70 in address order
    python3 -I tools_src/renderer_exports.py --selfcheck   # assert the numbers in notes/P1.17-renderer-dll.md

The words in USED are our own reading of the code; the counts, addresses and callers are measured from the files each time.
The self check also runs parts of the DLL in an emulator (`pip install unicorn`): projection, rotation, fog table, sort
table and text. No game bytes are embedded.
"""
import math
import re
import struct
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import sgl_callers as calls  # noqa: E402

NOTE = calls.ROOT / 'notes' / 'P1.17-renderer-dll.md'
PAINTER = (0x439A70, 0x43D0A0)
BASE = 0x5000000

# group, name without sgl_, arguments, effect and the state it sets. "old" = returns the previous value.
USED = [row.split('|') for row in """
Start and end|InitHardware||looks up the graphics cards and their picture modes
Start and end|GetAdapterInfos|out*|gives the list of cards; each has a mode count at +0x1000 and its modes at +0x1004 (width, height, bits)
Start and end|InitScreen|window, full screen, 0, mode*|makes the screen: mode = width, height, bits, rate; 0 means 640 x 480 x 16 at 60
Start and end|DestroyActiveScreen||frees the screen and goes back to the start screen
Start and end|CheckWindowSize||**empty function**
Start and end|SetArchive|archive|archive that files are read from (0x5089da4), old
Start and end|GetState|struct*|fills a report by its size field (0x1c, 0x24, 0x38 or 0x40): version, card, memory
Start and end|GrabScreen|format, name|saves the picture as a file; name 0 numbers the files itself
Start and end|CleanUp||**empty function**
Start and end|ShotDown||frees everything
Picture|BeginScene||starts a picture (flag 0x508a094); 0 if one is open or the surfaces are lost
Picture|EndScene||sends the waiting commands and ends the picture
Picture|ClearBuffer|what, colour, z|empties the target: 1 colour, 2 depth, 3 both. The depth value is ignored, always 0.9999 (0x3f7ff972)
Picture|SwapBuffer|how|shows the picture. Bit 0: flip, or a copy in a window; bit 1: wait for the beam; bit 3: wait until done. Resets the counters
Picture|Wait||**empty function**
Picture|Begin3D||**empty function**
Picture|Finish3D||**empty function**
Picture|DrawScene|counters*|draws the object tree of the active world, see "Objects"; restores source, target, depth and fog modes. 0 if the world has no children
View|SetScreenDimensions|left, top, width, height, near, far|virtual size of the picture and depth range; left and top are ignored. Also sets the 2D depth to near and rebuilds the fog table
View|SetZoomFactor|x, y|focal lengths in virtual pixels
View|SetYAxis|down|1: y points down, 0: up
View|GetProjectionData|float[12]|scale and centre in virtual pixels, their reciprocals, then the same in real pixels
View|3dTrans_FromObject|object|object's world matrix becomes the one for 3dPoly and Odin meshes
View|3dTrans_LoadIdentityMatrix||resets that matrix
View|3dTrans_SetTranslation|x, y, z|moves it
View|3dTrans_SetPivotPoint|x, y, z|point that it turns about
View|3dTrans_SetLightMatrix|float[9]|turns the lights for Odin meshes (0x5077750)
State|EnableFog|on|fog for what follows, old
State|SetFogColor|argb|fog colour (0x5089d6c); blend mode 3 always uses black
State|SetFogLinear|start, end|fills the fog table: 255 (clear) up to start, 0 (only fog) from end on
State|SetZBufferMode|0..6|depth test: 0 not farther, 1 always, 2 nearer, 3 farther, 4 not nearer, 5 equal, 6 not equal; old
State|SetZWrite|on|writes the depth, old
State|EnableBackfaceCulling|on|for Odin meshes and triangle lists only (0x50685fc), old. 3dPoly and .6do faces always lose their backs
State|SetConstantColor|argb|colour of text, pictures, rectangles, lines and polygons without colours, old
State|GetConstantColor||that colour
State|SetConstantZVal|z|depth of all 2D drawing, kept a little inside near and far
State|SetBlendMode|0..5|blend mode of **untextured** drawing (texture 0), old. Textures carry their own in the top byte of their flags
State|InitSorttable|bits, bytes|2^bits buckets and the room for polygons; scale back to 1
State|SetSortScaleValue|scale|buckets per unit of depth
State|Set2dClippingMode|0..3|2D clipping: 0 off, 1 rectangle, 2 region, 3 both; old
State|SetClipRect|left, top, right, bottom|that rectangle
Light|AddDirectionalLight|x, y, z, argb, number|new light along (x, y, z); +8 bit 0 switches it off. The number is only stored
Light|RemoveLight|light|frees it
Light|SetLightColor|light, argb|its colour
Light|SetLightDirection|light, x, y, z|its direction, normalised
Light|SetLightColorAmbient|argb|light from everywhere (0x5077844); its alpha is that of the lit faces
Objects|CreateWorld||new root object
Objects|SetActiveWorld|world|root that DrawScene draws; also the viewer. Old
Objects|FreeWorld|world|frees it
Objects|AddNullObject|parent, x, y, z, list, radius|new empty object, **first** in list 0 or 1 of the parent
Objects|AddChildObject|object, parent, x, y, z, list, radius|hangs an object into the tree, also first in the list
Objects|RemoveChildObject|object|takes it out of the tree
Objects|LoadObject|name, id, distance (double)|loads a `.6do` or `.7do`; drawn up to that distance (the game: 10000.0)
Objects|CloneObject|object, share|copy with the same faces (flag 0x80000)
Objects|FreeObject|object|frees it with its children
Odin meshes|LoadOdinMesh|name|the bytes of an `.odn` model
Odin meshes|FreeOdinMesh|mesh|frees them
Odin meshes|GetLocalTextureList|mesh, out*, bytes|copies the texture ids of record 8, for the caller to change
Odin meshes|DrawOdinMesh|mesh, ids*|draws all blocks with the current matrix, lights, fog and depth state; ids 0 = own list
Odin meshes|IsBBoxVisible|float[6]|whether a box touches the picture
Odin meshes|SetIndexedVertexBuffer|vertices, count, uvs, count, index, count, box|up to 256 corners (x, y, z, colour) for the next call
Odin meshes|DrawIndexedTriangleListVB|index, triangles|draws up to 2048 triangles of them (the terrain)
Polygons|3dPoly|vertices, count|polygon in the current matrix, corners x, y, z
Polygons|3dPoly_COL|vertices, count|corners x, y, z, colour
Polygons|3dPoly_UV|vertices, count|corners x, y, z, u, v
Polygons|3dPoly_COLUV|vertices, count|corners x, y, z, colour, u, v
Polygons|2dPoly|vertices, count|the same in the picture: x and y in virtual pixels, z = depth
Polygons|2dPoly_COL|vertices, count|with colour
Polygons|2dPoly_UV|vertices, count|with u, v
Polygons|2dPoly_COLUV|vertices, count|with both
Polygons|2dPoly_COLUV_indexed_dw|vertices, index*, count|with both, corners picked by 32 bit numbers
Pictures and text|SetRenderSource|texture|texture for what follows, old. 0 none, -1 or -3 back picture, -2 screen
Pictures and text|SetRenderDest|texture|where to draw, old; -1 is the back picture
Pictures and text|DrawBitmapRect|sx, sy, x, y, width, height|part of the source to (x, y)
Pictures and text|StretchBitmapRect|sx, sy, x, y, sw, sh, width, height|the same, scaled
Pictures and text|FillSolidRect|x, y, width, height|rectangle in the constant colour
Pictures and text|DrawLine|x0, y0, x1, y1|line in the constant colour, both ends included
Pictures and text|SetFont|font|font for what follows
Pictures and text|SetTextMode|mode|2: x is the right edge, 3: the middle, others: the left edge
Pictures and text|DrawText|x, y, text|one line from the upper edge y
Pictures and text|StrLen|text|its width in pixels, with kerning
Pictures and text|MemoryFont_CreateFixed|letters, picture, cell w, cell h, width|font with one width
Pictures and text|MemoryFont_CreateProportional|letters, picture, cell w, cell h, gap, blank|widths measured from the picture
Pictures and text|MemoryFont_CreateKerning|letters, picture, cell w, cell h, gap, blank|also a distance for every pair of letters
Pictures and text|FreeFont|font|frees it
Pictures and text|GetCharInfo|struct*|width and distance of a letter pair
Pictures and text|SetCharInfo|struct*|changes them
Textures|LoadTexture|name, id, flags|picture file to card texture `id`
Textures|LoadTextureImage|name|all textures of a `.tex` file, under the ids in the file; returns how many
Textures|LoadMemoryTexture|name, flags|picture for the 2D screens
Textures|CreateTexture|width, height, flags, id|empty card texture
Textures|CreateMemoryTexture|width, height, flags|empty memory picture
Textures|GetTexture|id|the texture, 0 if there is none
Textures|GetTextureInfo|texture, out*|width and height
Textures|LockTexture|texture, rectangle*, mode|address of its pixels
Textures|UnlockTexture|texture|ends that
Textures|ChangeTextureFlags|texture, flags|new flags
Textures|SetMaxMipMapCount|texture, count|limits the smaller copies
Textures|SetTextureDetail|0..2|full, half or quarter size for textures loaded later (flag 0x400), old
Textures|FreeTexture|texture|frees it
Textures|FreeMemoryTexture|texture|frees it
""".strip().split('\n')]
EMPTY = ('Begin3D', 'Finish3D', 'CheckWindowSize', 'CleanUp', 'Wait')
OUTSIDE = ['CreateFont', 'DrawShadedRect', 'EnableMessageBoxes', 'GetFontInf', 'GetRenderDest', 'GetRenderSource', 'SaveFntDat']
Z_MODES = (4, 8, 2, 5, 7, 3, 6)                   # D3DCMP_* of the modes 0..6


def exports(dll):
    """{name: address} from the export directory."""
    d = dll.data
    pe = struct.unpack_from('<I', d, 0x3C)[0]
    at = calls.at_raw(dll, dll.base + struct.unpack_from('<I', d, pe + 24 + 96)[0])
    _, count, functions, names, ordinals = struct.unpack_from('<5I', d, at + 20)
    dword = lambda rva, k: struct.unpack_from('<I', d, calls.at_raw(dll, dll.base + rva) + 4 * k)[0]  # noqa: E731
    out = {}
    for k in range(count):
        text = calls.at_raw(dll, dll.base + dword(names, k))
        order = struct.unpack_from('<H', d, calls.at_raw(dll, dll.base + ordinals) + 2 * k)[0]
        out[d[text:d.index(b'\0', text)].decode('ascii')[4:]] = dll.base + dword(functions, order)
    return out


def survey(exe):
    """{name: (wrapper, [caller])} of all 193 names in the EXE's table. A wrapper either jumps or calls through the slot."""
    branches, out = exe.branches(), {}
    for name, wrapper, callers, other, pointers in calls.survey(exe):
        assert not pointers, name
        if wrapper is None or other:
            slot, holder = calls.slot_of(exe, name)
            for use in exe.find(slot):
                if use == holder or exe.data[calls.at_raw(exe, use) - 2:calls.at_raw(exe, use)] == b'\xff\x25':
                    continue
                start = calls.entry(exe, use)
                wrapper, callers = wrapper or start, callers + branches.get(start, [])
        out[name[4:]] = (wrapper, callers)
    return out


def painter(table):
    low, high = PAINTER
    return sorted((at, name) for name, (_, callers) in table.items() for at in callers if low <= at < high)


class Dll:
    """The DLL in an emulator, with callbacks in place of the graphics card."""
    STACK, HEAP, HOOKS, STOP = 0x10000000, 0x20000000, 0x30000000, 0x30000F00

    def __init__(self, dll):
        import unicorn
        from unicorn import x86_const as x86
        self.x86, self.uc = x86, unicorn.Uc(unicorn.UC_ARCH_X86, unicorn.UC_MODE_32)
        uc = self.uc
        uc.mem_map(dll.base, 0x100000)
        for va, raw, size, _ in dll.sections:
            uc.mem_write(va, dll.data[raw:raw + size])
        for at in (self.STACK, self.HEAP, self.HOOKS):
            uc.mem_map(at, 0x20000)
        self.hooks, self.log = {}, []
        uc.hook_add(unicorn.UC_HOOK_CODE, self._hook, begin=self.HOOKS, end=self.HOOKS + 0xEFF)
        uc.mem_write(0x50239D0, b'\xc3')                              # sending the commands to the card

    def _hook(self, uc, at, size, _):
        action = self.hooks.get(at)
        if action:
            sp = uc.reg_read(self.x86.UC_X86_REG_ESP)
            action(struct.unpack('<12I', uc.mem_read(sp + 4, 48)))

    def hook(self, number, action, pop=0):
        at = self.HOOKS + 16 * number
        self.uc.mem_write(at, b'\xc2' + struct.pack('<H', pop))        # ret pop
        self.hooks[at] = action
        return at

    def u32(self, at, *values):
        self.uc.mem_write(at, struct.pack('<%dI' % len(values), *values))

    def f32(self, at, *values):
        self.uc.mem_write(at, struct.pack('<%df' % len(values), *values))

    def floats(self, at, count):
        return struct.unpack('<%df' % count, self.uc.mem_read(at, 4 * count))

    def call(self, at, *args, **registers):
        x86, uc, raw = self.x86, self.uc, b''
        for a in args:
            raw += struct.pack('<f', a) if isinstance(a, float) else struct.pack('<i', a)
        sp = self.STACK + 0x18000
        uc.mem_write(sp, struct.pack('<I', self.STOP) + raw)
        uc.reg_write(x86.UC_X86_REG_ESP, sp)
        uc.reg_write(x86.UC_X86_REG_FPCW, 0x27F)
        for name, value in registers.items():
            uc.reg_write(getattr(x86, 'UC_X86_REG_' + name.upper()), value)
        uc.emu_start(at, self.STOP, count=2000000)
        assert uc.reg_read(x86.UC_X86_REG_EIP) == self.STOP, hex(at)
        return uc.reg_read(x86.UC_X86_REG_EAX)


def check_view(m, e):
    """Virtual 640 x 480 on a real 800 x 600 picture: x to the right, y down, z forward, and the turn is no mirror."""
    screen, image, table, out = m.HEAP, m.HEAP + 0x100, m.HEAP + 0x300, m.HEAP + 0x600
    view = image + 0x50
    m.u32(0x5089D78, screen)
    m.u32(screen + 0x6C, image)
    m.u32(image, table + 0x20)
    m.u32(table + 0x20 + 0xE0, m.hook(3, lambda a: None, pop=4))       # passes the fog colour to the card
    m.u32(view, table)
    m.u32(table + 4, 0x502C2B0)
    m.u32(view + 0x30, 800, 600)
    m.u32(0x5091C34, view)
    m.call(e['SetYAxis'], 1)
    m.call(e['SetZoomFactor'], 640.0, 640.0)
    m.call(e['SetScreenDimensions'], 77, 99, 640, 480, 1.0, 3500.0)
    m.call(e['GetProjectionData'], out)
    got = m.floats(out, 12)
    want = (640, 640, 1 / 640, 1 / 640, 320, 240, 800, 800, 1 / 800, 1 / 800, 400, 300)
    assert all(math.isclose(a, b, rel_tol=1e-5) for a, b in zip(got, want)), got
    obj = m.HEAP + 0x800                                               # rotation order 2, the one of the game's worlds
    for angles in ((0, 0, 0), (0.3, 1.1, 0), (-0.5, 2.5, 0.7)):
        for k, a in enumerate(angles):
            m.f32(obj + 0x28 + 16 * k, math.sin(a), math.cos(a))
        m.call(0x502FC98, esi=obj)
        a, b, c = (m.floats(obj + 0x50 + 16 * k, 3) for k in range(3))
        det = (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]))
        assert math.isclose(det, 1, abs_tol=1e-5), det
        if angles == (0, 0, 0):
            assert (a, b, c) == ((1, 0, 0), (0, 1, 0), (0, 0, 1))


def fog_table(start, end, far):
    """Our model of the 4096 entries: clearness of the picture at depth k * far / 4096."""
    out = []
    for k in range(4096):
        z = k * far / 4096
        thick = 0 if z < start else (z - start) * 255 / (end - start)
        out.append(255 - int(min(thick, 255)))
    return out


def check_fog(m, e):
    for start, end in ((0.0, 1600.0), (375.0, 1625.0), (1000.0, 30000.0), (20000.0, 30000.0)):
        m.call(e['SetFogLinear'], start, end)
        got, want = m.uc.mem_read(0x5076538, 4096), fog_table(start, end, 3500.0)
        assert max(abs(a - b) for a, b in zip(got, want)) <= 1, (start, end)
        off = struct.unpack('<I', m.uc.mem_read(0x50682E4, 4))[0]
        assert bool(off) == (start > 3500), (start, off)               # starts behind the far edge: no fog at all


def check_sort(m):
    """Buckets come out from the highest (farthest) to the lowest, each list from its head."""
    drawn = []
    fan = m.hook(0, lambda a: drawn.append(('fan', a[0])), pop=8)
    strip = m.hook(1, lambda a: drawn.append(('strip', a[0])), pop=8)
    m.u32(0x506C560, strip)
    m.u32(0x506C564, fan)
    m.uc.mem_write(0x5025C90, b'\xc2\x04\x00')                                 # choosing the texture
    buckets, item = m.HEAP + 0x1000, m.HEAP + 0x2000
    m.u32(0x5089D94, buckets)
    m.u32(0x5089D9C, 3)
    m.uc.mem_write(buckets, bytes(32))
    for k, (bucket, tag, corners, after) in enumerate(((1, 0x96, 3, 0), (6, 0x97, 4, 2), (6, 0x96, 5, 0), (4, 0x96, 6, 0))):
        at = item + 0x40 * k
        m.u32(at, tag, item + 0x40 * after if after else 0, corners, 0)
        if k != 2:
            m.u32(buckets + 4 * bucket, at)
    m.call(0x502EC88)
    assert drawn == [('strip', 4), ('fan', 5), ('fan', 6), ('fan', 3)], drawn


def check_text(m, e):
    """Three letters of the widths 5, 7 and 9 in cells of 10 x 12, without and with kerning."""
    placed = []
    image = m.HEAP + 0x300
    m.u32(image + 0x3C, m.hook(2, lambda a: placed.append(a[:8]), pop=32))
    m.u32(m.HEAP + 0x380, image)
    m.u32(0x5089D4C, m.HEAP + 0x380)
    font, widths, pairs = m.HEAP + 0x3000, m.HEAP + 0x3200, m.HEAP + 0x3300
    m.uc.mem_write(e['SetRenderSource'], b'\xc3')
    m.uc.mem_write(font, bytes(0x130))
    m.u32(font + 4, 10, 12)
    m.u32(font + 0x10, 4, widths, 0, 0)
    m.uc.mem_write(font + 0x20 + ord('a'), bytes((1, 2, 3)))
    m.uc.mem_write(widths, bytes((0, 5, 7, 9)))
    m.uc.mem_write(pairs, bytes(range(20, 36)))
    text = m.HEAP + 0x3400
    m.uc.mem_write(text, b'abc\0')
    m.call(e['SetFont'], font)
    for kerning, steps, width in ((0, (0, 5, 12), 21), (pairs, (0, 26, 57), 66)):
        m.u32(font + 0x18, kerning)
        assert m.call(e['StrLen'], text) == width
        for mode, left in ((1, 300), (2, 300 - width), (3, 300 - width // 2)):
            placed.clear()
            m.call(e['SetTextMode'], mode)
            m.call(0x500F1E0, 300, 40, text, width)
            assert placed == [(10 * (k + 1), 0, left + x, 40, w, 12, w, 12) for k, (x, w) in enumerate(zip(steps, (5, 7, 9)))]


def selfcheck():
    exe, dll = calls.Image(calls.EXES[0]), calls.Image(calls.DLL)
    e, table = exports(dll), survey(exe)
    assert dll.base == BASE and len(e) == 200 and len(table) == 193 and set(table) <= set(e)
    assert sorted(set(e) - set(table)) == OUTSIDE
    used = {name for name, (_, callers) in table.items() if callers}
    named = [row[1] for row in USED]
    assert len(named) == len(set(named)) and set(named) == used, set(named) ^ used
    assert len(used) == 101 and len(set(table) - used) == 92
    assert not table['LoadZObject'][1]                                 # has a wrapper of its own, but nobody calls it
    spawn = {name for name, (_, callers) in survey(calls.Image(calls.EXES[1])).items() if callers}
    assert spawn == used, spawn ^ used
    code = lambda va, n: dll.data[calls.at_raw(dll, va):calls.at_raw(dll, va) + n]  # noqa: E731
    assert {name for name in used if code(e[name], 1) == b'\xc3'} == set(EMPTY)
    for mode, want in enumerate(Z_MODES):                              # each case: load the vtable, then mov [esp+4], D3DCMP
        case = struct.unpack('<I', code(0x502A798 + 4 * mode, 4))[0]
        assert code(case + 2, 8) == b'\xc7\x44\x24\x04' + struct.pack('<I', want), mode
    push = lambda va: exe.data[calls.at_raw(exe, va):calls.at_raw(exe, va) + 5]  # noqa: E731
    (sort,), (scale,) = table['InitSorttable'][1], table['SetSortScaleValue'][1]
    assert push(sort - 7) == b'\x68\x00\x00\x10\x00' and push(sort - 2)[:2] == b'\x6a\x0f'          # 0x100000 bytes, 15 bits
    assert push(scale - 5) == b'\x68' + struct.pack('<f', 25.0)
    frame = painter(table)
    order = [name for _, name in frame]
    assert order[-3:] == ['EndScene', 'Wait', 'SwapBuffer'] and order.count('DrawScene') == 6, order.count('DrawScene')
    assert order.index('BeginScene') < order.index('ClearBuffer') < order.index('SetIndexedVertexBuffer') \
        if 'SetIndexedVertexBuffer' in order else order.index('BeginScene') < order.index('ClearBuffer')
    m = Dll(dll)
    check_view(m, e)
    check_fog(m, e)
    check_sort(m)
    check_text(m, e)
    note = NOTE.read_text(encoding='utf-8')
    missing = [name for name in e if not re.search(r'\b%s\b' % re.escape(name), note)]
    assert not missing, missing
    assert markdown(e, table) in note, 'table in the note is out of date'
    print('200 exports, 193 in the table of the EXE, 101 called, 92 not, 7 never looked up; %d renderer calls in the painter'
          % len(frame))
    print('emulated: projection, rotation, fog table, sort table, text')
    print('selfcheck ok')


def markdown(e, table):
    lines, group = [], None
    for part, name, args, effect in USED:
        if part != group:
            lines += ['', '**%s**' % part, '', '| Function | DLL | Wrapper | Calls | Arguments | What it does, state it sets |',
                      '|---|---|---|---|---|---|']
            group = part
        wrapper, callers = table[name]
        lines.append('| %s | 0x%x | 0x%x | %d | %s | %s |' % (name, e[name], wrapper, len(callers), args or '-', effect))
    return '\n'.join(lines[1:])


def main(argv):
    if '--selfcheck' in argv:
        return selfcheck()
    exe, e = calls.Image(calls.EXES[0]), exports(calls.Image(calls.DLL))
    table = survey(exe)
    if '--frame' in argv:
        for at, name in painter(table):
            print('0x%x %s' % (at, name))
        return
    print(markdown(e, table))
    print('\nIn the EXE\'s table, never called: ' + ', '.join(sorted(n for n, (_, c) in table.items() if not c)))
    print('\nNot in that table: ' + ', '.join(sorted(set(e) - set(table))))


if __name__ == '__main__':
    main(sys.argv[1:])
