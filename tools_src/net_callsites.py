#!/usr/bin/env python3
"""List the call sites of the LAN network imports (SchnellTransfer.dll) in a PE file.

P6.1: the game imports its networking from SchnellTransfer.dll (not in the media). The
exe calls it through the IAT, so every call site is `call dword ptr [IAT slot]` (FF 15 imm32)
or a `jmp dword ptr [IAT slot]` thunk (FF 25 imm32). This tool reads only the PE headers and
the import directory, then scans the executable sections for those encodings.

Usage:
  python3 -I tools_src/net_callsites.py extracted/exe/Ballerburg.exe
  python3 -I tools_src/net_callsites.py extracted/exe/Ballerburg.exe --selfcheck

Pure stdlib. Prints no game bytes, only addresses and names.
"""
import struct
import sys

NET_DLL = "schnelltransfer.dll"


def rva_to_off(sections, rva):
    for va, vsz, raw, rawsz in sections:
        size = max(vsz, rawsz)
        if va <= rva < va + size:
            return rva - va + raw
    raise ValueError("RVA not in any section: 0x%x" % rva)


def parse(path):
    data = open(path, "rb").read()
    if data[:2] != b"MZ":
        raise ValueError("not a PE file")
    e_lfanew = struct.unpack_from("<I", data, 0x3C)[0]
    if data[e_lfanew:e_lfanew + 4] != b"PE\0\0":
        raise ValueError("bad PE signature")
    coff = e_lfanew + 4
    nsec = struct.unpack_from("<H", data, coff + 2)[0]
    opt_size = struct.unpack_from("<H", data, coff + 16)[0]
    opt = coff + 20
    magic = struct.unpack_from("<H", data, opt)[0]
    if magic != 0x10B:
        raise ValueError("expected PE32 (x86) optional header, magic 0x%x" % magic)
    image_base = struct.unpack_from("<I", data, opt + 28)[0]
    imp_rva, imp_size = struct.unpack_from("<II", data, opt + 96 + 8)
    sec_tab = opt + opt_size
    sections = []
    text_ranges = []
    for i in range(nsec):
        s = sec_tab + 40 * i
        vsz, va, rawsz, raw = struct.unpack_from("<IIII", data, s + 8)
        chars = struct.unpack_from("<I", data, s + 36)[0]
        sections.append((va, vsz, raw, rawsz))
        if chars & 0x20000000:  # IMAGE_SCN_MEM_EXECUTE
            text_ranges.append((va, raw, min(vsz or rawsz, rawsz)))
    return data, image_base, imp_rva, sections, text_ranges


def cstr(data, off):
    end = data.index(b"\0", off)
    return data[off:end].decode("latin-1")


def net_slots(data, image_base, imp_rva, sections):
    """Return {slot_va: function_name} for every import from the network DLL."""
    out = {}
    d = rva_to_off(sections, imp_rva)
    while True:
        oft, _ts, _fc, name_rva, ft = struct.unpack_from("<IIIII", data, d)
        if not (oft or ft or name_rva):
            break
        dll = cstr(data, rva_to_off(sections, name_rva)).lower()
        if dll == NET_DLL:
            thunks = oft or ft
            t = rva_to_off(sections, thunks)
            i = 0
            while True:
                v = struct.unpack_from("<I", data, t + 4 * i)[0]
                if v == 0:
                    break
                if v & 0x80000000:
                    name = "ordinal_%d" % (v & 0xFFFF)
                else:
                    name = cstr(data, rva_to_off(sections, v) + 2)
                out[image_base + ft + 4 * i] = name
                i += 1
        d += 20
    return out


def call_sites(data, image_base, sections, text_ranges, slots):
    """Find FF 15 / FF 25 with an absolute IAT address. Yield (va, kind, slot_va, name)."""
    res = []
    for va, raw, size in text_ranges:
        blob = data[raw:raw + size]
        for opc, kind in ((b"\xff\x15", "call"), (b"\xff\x25", "jmp")):
            i = blob.find(opc)
            while i != -1:
                if i + 6 <= len(blob):
                    target = struct.unpack_from("<I", blob, i + 2)[0]
                    if target in slots:
                        res.append((image_base + va + i, kind, target, slots[target]))
                i = blob.find(opc, i + 1)
    res.sort()
    return res


def main(argv):
    selfcheck = "--selfcheck" in argv
    paths = [a for a in argv if not a.startswith("--")]
    # Default to the local media so `--selfcheck` alone works (scripts/check-pr.sh runs it that way).
    path = paths[0] if paths else "extracted/exe/Ballerburg.exe"
    if path and "--help" in argv:
        print(__doc__)
        return 0
    data, image_base, imp_rva, sections, text_ranges = parse(path)
    slots = net_slots(data, image_base, imp_rva, sections)
    sites = call_sites(data, image_base, sections, text_ranges, slots)
    names = sorted(set(slots.values()))
    print("network imports from %s: %d slots" % (NET_DLL, len(slots)))
    for n in names:
        print("  " + n)
    print("call/jmp sites through those slots: %d" % len(sites))
    per_name = {}
    for va, kind, slot, name in sites:
        per_name.setdefault(name, []).append(va)
        print("0x%08x %-4s %s" % (va, kind, name))
    print("per function:")
    for n in names:
        print("  %-28s %d" % (n, len(per_name.get(n, []))))
    if selfcheck:
        assert len(slots) == 17, "expected 17 SchnellTransfer imports, got %d" % len(slots)
        assert len(set(slots.values())) == 17, "duplicate import names"
        assert all(n.startswith("?Network_") for n in names), "non-Network import in SchnellTransfer"
        assert any(n.startswith("?Network_SendMessage") for n in names), "SendMessage import missing"
        assert any(n.startswith("?Network_ReceiveMessage") for n in names), "ReceiveMessage import missing"
        assert len(sites) >= 1, "no call sites found"
        assert all(va < image_base + 0x10000000 for va, _, _, _ in sites), "bad VA"
        assert sites == sorted(sites), "sites not sorted"
        print("selfcheck: ok (17 imports, %d sites)" % len(sites))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
