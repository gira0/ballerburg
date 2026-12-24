#!/usr/bin/env python3
"""List the import-by-ordinal slots of one DLL in a PE file and every
`call dword ptr [slot]` (FF 15 imm32) that uses them.

Usage:
  python3 -I tools_src/pe_ordinal_calls.py <Ballerburg.exe> <dll> <ord> [<ord> ...]
  python3 -I tools_src/pe_ordinal_calls.py --selfcheck [<Ballerburg.exe>]   (default: extracted/exe/Ballerburg.exe)

Output: one line per slot (ordinal, IAT VA) and one line per call site (call VA).
No game bytes are written anywhere; the script only prints addresses and counts.
"""
import struct
import sys


def load_pe(path):
    with open(path, "rb") as f:
        data = f.read()
    if data[:2] != b"MZ":
        raise SystemExit("not a PE file")
    e_lfanew = struct.unpack_from("<I", data, 0x3C)[0]
    if data[e_lfanew:e_lfanew + 4] != b"PE\0\0":
        raise SystemExit("bad PE signature")
    nsec = struct.unpack_from("<H", data, e_lfanew + 6)[0]
    opt_size = struct.unpack_from("<H", data, e_lfanew + 20)[0]
    opt = e_lfanew + 24
    image_base = struct.unpack_from("<I", data, opt + 28)[0]
    dd = opt + 96  # data directories for PE32
    import_rva = struct.unpack_from("<I", data, dd + 8)[0]
    sec_off = opt + opt_size
    sections = []
    for i in range(nsec):
        o = sec_off + i * 40
        vsize, vaddr, rawsize, rawptr = struct.unpack_from("<IIII", data, o + 8)
        sections.append((vaddr, max(vsize, rawsize), rawptr, rawsize))
    return data, image_base, sections, import_rva


def rva_to_off(rva, sections):
    for vaddr, size, rawptr, rawsize in sections:
        if vaddr <= rva < vaddr + size:
            return rva - vaddr + rawptr
    raise SystemExit(f"rva {rva:#x} not in any section")


def cstr(data, off):
    end = data.index(b"\0", off)
    return data[off:end].decode("latin-1")


def ordinal_slots(data, image_base, sections, import_rva, dll):
    """Return {ordinal: iat_va} for the named DLL (case-insensitive)."""
    out = {}
    off = rva_to_off(import_rva, sections)
    while True:
        oft, _ts, _fc, name_rva, ft = struct.unpack_from("<IIIII", data, off)
        if oft == 0 and name_rva == 0 and ft == 0:
            break
        name = cstr(data, rva_to_off(name_rva, sections))
        if name.lower() == dll.lower():
            lookup = rva_to_off(oft or ft, sections)
            i = 0
            while True:
                (thunk,) = struct.unpack_from("<I", data, lookup + 4 * i)
                if thunk == 0:
                    break
                if thunk & 0x80000000:
                    out[thunk & 0xFFFF] = image_base + ft + 4 * i
                i += 1
        off += 20
    return out


def call_sites(data, image_base, sections, slot_va):
    """Virtual addresses of `call [slot_va]` (FF 15) inside code sections."""
    pat = b"\xff\x15" + struct.pack("<I", slot_va)
    hits = []
    start = 0
    while True:
        i = data.find(pat, start)
        if i < 0:
            break
        hits.append(i)
        start = i + 1
    res = []
    for off in hits:
        for vaddr, size, rawptr, rawsize in sections:
            if rawptr <= off < rawptr + rawsize:
                res.append(image_base + vaddr + (off - rawptr))
                break
    return res


def main(argv):
    if argv and argv[0] == "--selfcheck":
        import os
        root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        path = argv[1] if len(argv) >= 2 else os.path.join(root, "extracted", "exe", "Ballerburg.exe")
        data, base, secs, imp = load_pe(path)
        slots = ordinal_slots(data, base, secs, imp, "OLEAUT32.dll")
        assert len(slots) == 35, f"OLEAUT32 ordinal count {len(slots)} != 35"
        for o in (9, 104, 113, 150):
            assert o in slots, f"ordinal {o} missing"
        print("selfcheck ok: OLEAUT32 ordinals", len(slots))
        return 0
    if len(argv) < 3:
        print(__doc__)
        return 2
    path, dll = argv[0], argv[1]
    wanted = [int(x) for x in argv[2:]]
    data, base, secs, imp = load_pe(path)
    slots = ordinal_slots(data, base, secs, imp, dll)
    for o in wanted:
        if o not in slots:
            print(f"ordinal {o}: not imported from {dll}")
            continue
        va = slots[o]
        print(f"ordinal {o}: IAT slot {va:#x}")
        for c in call_sites(data, base, secs, va):
            print(f"  call site {c:#x}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
