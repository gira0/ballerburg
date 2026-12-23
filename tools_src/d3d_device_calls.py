"""P8.2g. Names the Direct3D calls behind the command ring of d3d_Dll.dll and checks the triangle path.

Reads operands (IIDs, vtable displacements, pushed constants, table entries) at fixed addresses of the DLL and
compares them with the DirectX 6 interface layout (method order of d3d.h / ddraw.h, index * 4).

    python3 -I tools_src/d3d_device_calls.py              # table of device calls and the opcode map
    python3 -I tools_src/d3d_device_calls.py --selfcheck  # assert every value given in notes/P8.2g-device-vtable.md
"""
import argparse
import re
import struct
import sys
import uuid
from collections import Counter
from pathlib import Path

DLL = Path(__file__).resolve().parent.parent / 'extracted/installer/app/d3d_Dll.dll'
BASE = 0x5000000            # image base; every section has raw offset == RVA, so va - BASE is the file offset
TEXT = (0x5001000, 0x5056a86)
DEVICE = 0x5072448

DEVICE3 = ('QueryInterface AddRef Release GetCaps GetStats AddViewport DeleteViewport NextViewport EnumTextureFormats '
           'BeginScene EndScene GetDirect3D SetCurrentViewport GetCurrentViewport SetRenderTarget GetRenderTarget Begin '
           'BeginIndexed Vertex Index End GetRenderState SetRenderState GetLightState SetLightState SetTransform '
           'GetTransform MultiplyTransform DrawPrimitive DrawIndexedPrimitive SetClipStatus GetClipStatus '
           'DrawPrimitiveStrided DrawIndexedPrimitiveStrided DrawPrimitiveVB DrawIndexedPrimitiveVB '
           'ComputeSphereVisibility GetTexture SetTexture GetTextureStageState SetTextureStageState '
           'ValidateDevice').split()
IIDS = {0x505a31c: ('IID_IDirect3D3', 'bb223240-e72b-11d0-a9b4-00aa00c0993e'),
        0x505a2dc: ('IID_IDirect3DHALDevice', '84e63de0-46aa-11cf-816f-0000c020156e'),
        0x505a2ec: ('IID_IDirect3DRGBDevice', 'a4665c60-2673-11cf-a31a-00aa00b93356'),
        0x505a2fc: ('IID_IDirect3DRampDevice', 'f2086b20-259f-11cf-a31a-00aa00b93356')}
JUMP_TABLE = 0x50263d8
OPCODES = {1: 'bind texture', 2: 'bind texture', 3: 'DrawIndexedPrimitiveVB TRIANGLELIST', 4: 'bind texture',
           5: 'DrawIndexedPrimitiveVB LINELIST', 6: 'invalid (position is not advanced)',
           0x10: 'invalid (position is not advanced)',
           0xd: 'no operation', 0xe: 'no operation', 0xb: 'render state ZWRITEENABLE', 0xc: 'render state ZWRITEENABLE',
           7: 'render state FOGENABLE', 8: 'render state FOGENABLE', 9: 'render state ZFUNC', 0xa: 'render state ZFUNC', 0xf: 'render state ZFUNC',
           0x11: 'render state LASTPIXEL', 0x12: 'render state LASTPIXEL', 0x13: 'viewport Clear2'}
# (address of an operand, size, expected, meaning)
FACTS = [
    (0x5003746, 4, 0x505a31c, 'QueryInterface riid = IID_IDirect3D3'),
    (0x5003741, 4, 0x5072444, 'QueryInterface result slot'),
    (0x5026eb2, 4, 0x505a2dc, 'CreateDevice rclsid, first try'),
    (0x5026ee2, 4, 0x505a2ec, 'CreateDevice rclsid, second try'),
    (0x5026f12, 4, 0x505a2fc, 'CreateDevice rclsid, third try'),
    (0x5026eac, 4, DEVICE, 'CreateDevice result slot'),
    (0x5026ec3, 1, 0x20, 'IDirect3D3::CreateDevice slot'),
    (0x50261b0, 1, 0x1c, 'opcode 3 dwFlags'), (0x50261ce, 1, 4, 'opcode 3 D3DPT_TRIANGLELIST'),
    (0x50261d2, 4, 0x8c, 'opcode 3 device slot'),
    (0x50261f8, 1, 0x1c, 'opcode 5 dwFlags'), (0x5026208, 1, 2, 'opcode 5 D3DPT_LINELIST'),
    (0x502620c, 4, 0x8c, 'opcode 5 device slot'),
    (0x50274b8, 1, 0x64, '0x5027460: IDirectDrawSurface4::Lock'),
    (0x502756b, 4, 0x80, '0x5027460: IDirectDrawSurface4::Unlock'),
    (0x502a798, 4, 0x502a735, 'ZFUNC mode 0'), (0x502a73b, 4, 4, 'ZFUNC mode 0 = LESSEQUAL'),
    (0x502a79c, 4, 0x502a725, 'ZFUNC mode 1'), (0x502a72b, 4, 8, 'ZFUNC mode 1 = ALWAYS'),
    (0x506c5a0, 4, 0x502ca60, 'record type 4 handler (table 0x506c59c + 4)'),
    (0x506c5a4, 4, 0x502dd30, 'record type 8 handler (table 0x506c59c + 8)'),
    (0x506c5b0, 4, 0x502d628, 'record type 4 handler, second table 0x506c5ac + 4'),
    (0x502cf79, 4, 0x506c560, 'model handler calls the emitter pointer'),
    (0x502d0f7, 4, 0x506c564, 'clipped triangles call the fan emitter pointer'),
    (0x500fef3, 4, 0x506c560, 'emitter pointer slot'), (0x500fef7, 4, 0x5024c90, 'emitter: strip order'),
    (0x500ff01, 4, 0x50251f0, 'emitter: fan order'),
    (0x5024d2c, 1, 3, 'strip emitter writes opcode 3'), (0x502527c, 1, 3, 'fan emitter writes opcode 3'),
    (0x502584d, 1, 5, 'line emitter writes opcode 5'), (0x5025a8d, 1, 5, 'line emitter writes opcode 5'),
    (0x50581c8 + 0xc4, 4, 0x502a1a0, 'screen vtable +0xc4 = SetTexture wrapper'),
    (0x502a1b6, 4, 0x98, 'SetTexture slot in the wrapper'),
    (0x502a66f, 1, 14, 'screen vtable +0xe8: ZWRITEENABLE'), (0x502a69f, 1, 23, 'screen vtable +0xec: ZFUNC'),
    (0x502a6cf, 1, 28, 'screen vtable +0xf0: FOGENABLE'), (0x502a6ff, 1, 16, 'screen vtable +0xf4: LASTPIXEL'),
]


class Dll:
    def __init__(self, path=DLL):
        self.d = Path(path).read_bytes()

    def num(self, va, size=4):
        return int.from_bytes(self.d[va - BASE:va - BASE + size], 'little')

    def guid(self, va):
        return str(uuid.UUID(bytes_le=self.d[va - BASE:va - BASE + 16]))

    def opcode_table(self):
        return {i + 1: self.num(JUMP_TABLE + 4 * i) for i in range(0x13)}

    def device_calls(self):
        """Every load of [0x5072448] followed by the next `call [reg+disp]`: {method: number of call sites}."""
        lo, hi = TEXT[0] - BASE, TEXT[1] - BASE
        code = self.d[lo:hi]
        slot = re.escape(struct.pack('<I', DEVICE))
        load = re.compile(rb'(?:\xa1|\x8b[\x05\x0d\x15\x1d\x2d\x35\x3d])' + slot)
        call = re.compile(rb'\xff(?:[\x50-\x53\x55-\x57](.)|[\x90-\x93\x95-\x97](.{4}))', re.S)
        sites = {}
        for m in load.finditer(code):
            c = call.search(code, m.end(), m.end() + 80)
            if c:
                disp = c.group(1)[0] if c.group(1) else struct.unpack('<I', c.group(2))[0]
                sites[c.start() + TEXT[0]] = disp
        return sites


def method(disp):
    return DEVICE3[disp // 4] if disp % 4 == 0 and disp // 4 < len(DEVICE3) else hex(disp)


def selfcheck(dll):
    assert len(DEVICE3) == 42 and DEVICE3[0x8c // 4] == 'DrawIndexedPrimitiveVB' and DEVICE3[0x98 // 4] == 'SetTexture'
    for va, (name, text) in IIDS.items():
        assert dll.guid(va) == text, name
    for va, size, want, what in FACTS:
        assert dll.num(va, size) == want, '%#x %s: %#x' % (va, what, dll.num(va, size))
    t = dll.opcode_table()
    assert t[1] == t[2] == t[4] == 0x502621e and t[3] == 0x50261a9 and t[5] == 0x50261e4 and t[0x13] == 0x502628e
    draws = {a for a, disp in dll.device_calls().items() if method(disp).startswith('Draw')}
    assert draws == {0x50261d0, 0x502620a}, sorted(map(hex, draws))
    print('selfcheck ok: %d IIDs, %d operands, %d opcodes, draw calls only at 0x50261d0 and 0x502620a'
          % (len(IIDS), len(FACTS), len(t)))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--selfcheck', action='store_true')
    args = ap.parse_args()
    if not DLL.exists():
        sys.exit('missing %s (run ./setup.sh)' % DLL)
    dll = Dll()
    if args.selfcheck:
        return selfcheck(dll)
    print('device calls through [%#x]:' % DEVICE)
    for disp, n in sorted(Counter(dll.device_calls().values()).items()):
        print('  +%#04x %-24s %d sites' % (disp, method(disp), n))
    print('ring opcodes:')
    for op, handler in dll.opcode_table().items():
        print('  %#04x %#x %s' % (op, handler, OPCODES[op]))


if __name__ == '__main__':
    main()
