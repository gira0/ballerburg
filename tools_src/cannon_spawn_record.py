# P4.1q: spawn record read by FUN_0044cb60 (slot argument, e.g. 0x6d for type 0x10 rank 16).
#
# Verified by REA (Ghidra 12.2 decompile) on Ballerburg.exe:
#   FUN_0044cb60(slot): DAT_0051a80c = slot;
#     kind = dword at VA 0x0051EBA4 + slot*8;   obj = dword at VA 0x0051EBA0 + slot*8
#     kind 0 / 1: spawn only if (byte)(&DAT_0221eb50)[obj] != 0 (FUN_0044a2a0 / FUN_0044af70 set up the object)
#     kind 2:     spawn unconditionally, no setup call
#     spawn = FUN_004a1c90(DAT_02192014, 0,0,0,0, 0x461c4000); spawn+0x08 = obj | 0xb1ec000; spawn+0xd8 = (spawn+0xd8 & ~4) | 3
#     offsets: record = VA 0x0051EF10 + ((slot - 0x5a) + side*20) * 16, side = DAT_02191e74 (byte);
#       spawn+0xc0 = f0, spawn+0xc4 = f1, spawn+0xc8 = f2, spawn+0x20 = f3   (4 float/dword fields)
#   Only caller: FUN_004580b0 at 0x4588d7 (xref list of FUN_0044cb60, REA).
#   DAT_0051ef10 is referenced only at 0x44cbd9, 0x44cca3, 0x44cd6a (all inside FUN_0044cb60); DAT_0051eba0 only at 0x44cb74.
#   Both tables are initialised static data in .data (raw bytes present in the EXE).
#   The field meanings (f0..f3) and the name of object id 0x11d are NOT verified here.
#
# Usage (run with -I; no game bytes are written out):
#   python3 -I tools_src/cannon_spawn_record.py <Ballerburg.exe>
#   python3 -I tools_src/cannon_spawn_record.py --selfcheck <Ballerburg.exe>
import struct
import sys

IMAGE_BASE = 0x400000
TABLE_KIND_OBJ = 0x0051EBA0   # dword pairs: [obj, kind] per slot (obj at +0, kind at +4)
REC_BASE = 0x0051EF10         # 16-byte records, index (slot-0x5a) + side*20
SLOT_FIRST = 0x5A
SLOT_LAST = 0x6D              # 20 slots per side
SIDE_STRIDE = 20


def load_sections(data):
    pe = struct.unpack_from("<I", data, 0x3C)[0]
    nsec = struct.unpack_from("<H", data, pe + 6)[0]
    optsz = struct.unpack_from("<H", data, pe + 20)[0]
    sec = pe + 24 + optsz
    out = []
    for i in range(nsec):
        o = sec + i * 40
        vsz, va, rsz, rp = struct.unpack_from("<IIII", data, o + 8)
        out.append((va, max(vsz, rsz), rp, rsz))
    return out


def read_va(data, secs, va, n):
    rva = va - IMAGE_BASE
    for v, span, rp, rsz in secs:
        if v <= rva and rva + n <= v + rsz:
            off = rp + rva - v
            return data[off:off + n]
    raise ValueError("VA 0x%x not in raw data" % va)


def slot_entry(data, secs, slot):
    obj, kind = struct.unpack("<II", read_va(data, secs, TABLE_KIND_OBJ + slot * 8, 8))
    return obj, kind


def record(data, secs, slot, side):
    idx = (slot - SLOT_FIRST) + side * SIDE_STRIDE
    return struct.unpack("<4f", read_va(data, secs, REC_BASE + idx * 16, 16))


def main(argv):
    selfcheck = "--selfcheck" in argv
    paths = [a for a in argv if not a.startswith("--")]
    path = paths[0] if paths else "extracted/exe/Ballerburg.exe"
    data = open(path, "rb").read()
    secs = load_sections(data)

    if selfcheck:
        obj, kind = slot_entry(data, secs, 0x6D)
        assert (obj, kind) == (0x11D, 2), (obj, kind)
        f = record(data, secs, 0x6D, 0)
        assert abs(f[0] - (-6.0)) < 1e-6 and abs(f[1] - (-0.45)) < 1e-3, f
        assert abs(f[2] - 60.0) < 1e-6 and abs(f[3] - 0.3) < 1e-3, f
        # slots 0x6A..0x6D share the same object and record in side 0
        for s in range(0x6A, 0x6E):
            assert slot_entry(data, secs, s) == (0x11D, 2), s
        # side 1 reads the next 20-record block (index 39); it must be readable from the raw .data
        record(data, secs, 0x6D, 1)
        # every slot of the type 0x10 block has a kind in {0,1,2}
        kinds = [slot_entry(data, secs, s)[1] for s in range(SLOT_FIRST, SLOT_LAST + 1)]
        assert all(k in (0, 1, 2) for k in kinds), kinds
        assert len(kinds) == 20
        print("cannon_spawn_record selfcheck ok: slot 0x6d -> obj 0x11d kind 2, record %r" % (f,))
        return 0

    print("slot  kind  obj     f0       f1       f2       f3   (side 0)")
    for s in range(SLOT_FIRST, SLOT_LAST + 1):
        obj, kind = slot_entry(data, secs, s)
        f = record(data, secs, s, 0)
        print("0x%02x  %d     0x%03x  %8.3f %8.3f %8.3f %6.3f" % (s, kind, obj, *f))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
