#!/usr/bin/env python3
"""Check the DLLs unpacked from Setup.exe against what the game EXEs need (P2.4l).

Usage: python3 -I tools_src/installer_dlls.py [--selfcheck] [--exports DLL]
Reads extracted/exe and extracted/installer/app (unpack: innoextract -s -d extracted/installer extracted/Setup.exe).
"""
import hashlib
import re
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
APP = ROOT / "extracted/installer/app"
EXE = ROOT / "extracted/exe"
# name: (size, sha256 prefix, named exports)
EXPECT = {
    "aim.dll": (139264, "6ff9de371244c661", 35),
    "archiver.dll": (155648, "06137e39f6f1317b", 48),
    "d3d_dll.dll": (581678, "54822a5ea6c54fe2", 200),
    "geometry.dll": (266240, "7b64ce48821dc803", 62),
    "mss32.dll": (351744, "fe62f1eb6ba407df", 341),
    "schnelltransfer.dll": (118784, "1e0ade2174fdc2a6", 18),
    "vto.dll": (126976, "bab9e9b19481360a", 7),
}
NEEDS = {"aim.dll": 1, "archiver.dll": 12, "mss32.dll": 57, "schnelltransfer.dll": 17, "vto.dll": 6}


class PE:
    def __init__(self, path):
        self.d = d = Path(path).read_bytes()
        nt = struct.unpack_from("<I", d, 0x3C)[0]
        assert d[nt:nt + 4] == b"PE\0\0", path
        count, opt_size = struct.unpack_from("<H", d, nt + 6)[0], struct.unpack_from("<H", d, nt + 20)[0]
        self.opt = nt + 24
        self.base = struct.unpack_from("<I", d, self.opt + 28)[0]
        self.sections = [struct.unpack_from("<4I", d, self.opt + opt_size + 40 * i + 8) for i in range(count)]

    def u32(self, off):
        return struct.unpack_from("<I", self.d, off)[0]

    def off(self, rva):
        for vsize, va, rsize, raw in self.sections:
            if va <= rva < va + max(vsize, rsize):
                return rva - va + raw
        raise ValueError(hex(rva))

    def text(self, rva):
        o = self.off(rva)
        return self.d[o:self.d.index(b"\0", o)].decode("latin1")

    def exports(self):
        """Named exports: {name: virtual address}."""
        rva = self.u32(self.opt + 96)
        if not rva:
            return {}
        e = self.off(rva)
        funcs, names, ords = (self.off(self.u32(e + k)) for k in (28, 32, 36))
        out = {}
        for i in range(self.u32(e + 24)):
            idx = struct.unpack_from("<H", self.d, ords + 2 * i)[0]
            out[self.text(self.u32(names + 4 * i))] = self.base + self.u32(funcs + 4 * idx)
        return out

    def imports(self):
        out, q = {}, self.off(self.u32(self.opt + 104))
        while self.u32(q + 12):
            names = out.setdefault(self.text(self.u32(q + 12)).lower(), set())
            t = self.off(self.u32(q) or self.u32(q + 16))
            while v := self.u32(t):
                names.add(f"#{v & 0xFFFF}" if v >> 31 else self.text(v + 2))
                t += 4
            q += 20
        return out


def main():
    if not APP.is_dir():
        sys.exit(f"{APP} missing: innoextract -s -d extracted/installer extracted/Setup.exe")
    dlls = {p.name.lower(): PE(p) for p in APP.glob("*.dll")}
    if "--exports" in sys.argv:
        for name, va in sorted(dlls[sys.argv[-1].lower()].exports().items(), key=lambda x: x[1]):
            print(f"0x{va:08x} {name}")
        return
    for name, (size, sha, count) in EXPECT.items():
        got = (len(dlls[name].d), hashlib.sha256(dlls[name].d).hexdigest()[:16], len(dlls[name].exports()))
        print(f"{name}: size={got[0]} sha256={got[1]} exports={got[2]} base=0x{dlls[name].base:08x}")
        assert got == (size, sha, count), name
    for game in ("Ballerburg.exe", "Spawn.exe"):
        pe = PE(EXE / game)
        imports = pe.imports()
        for name, count in NEEDS.items():
            missing = imports[name] - set(dlls[name].exports())
            print(f"{game} -> {name}: needs {len(imports[name])}, missing {len(missing)}")
            assert len(imports[name]) == count and not missing, (game, name, missing)
        sgl = {m.decode() for m in re.findall(rb"sgl_\w+", pe.d)}
        missing = sgl - set(dlls["d3d_dll.dll"].exports())
        print(f"{game} -> d3d_dll.dll: {len(sgl)} sgl_* names, missing {len(missing)}")
        assert len(sgl) == 193 and not missing, (game, missing)
    print("selfcheck OK" if "--selfcheck" in sys.argv else "OK")


if __name__ == "__main__":
    main()
