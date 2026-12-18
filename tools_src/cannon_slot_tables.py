# P4.1n: static part of the object-slot lookup used by the selection routine FUN_004580b0.
#
# Verified by REA (Ghidra 12.2) on Ballerburg.exe:
#   slot = aac2[ afba[ bda0[type] + bd80[obj] ] ]
#   aac2  = byte table at VA 0x0052AAC2   (PTR_DAT_0052aac2)
#   afba  = int16 table at VA 0x0052AFBA  (DAT_0052afba)
#   bda0  = int16 per-type base (VA 0x0239BDA0, bss: filled at run time, not in the file)
#   bd80  = int8 per-object class (VA 0x0239BD80, bss: filled at run time, not in the file)
# This script reads only the two static tables from the local PE and inverts them:
# for each afba index I it gives the slot aac2[afba[I]]. Only I = bda0[type] + bd80[obj]
# is run-time data, so the output lists candidate indices, not final slots.
#
# Usage (run with -I; game media stays out of git):
#   python3 -I tools_src/cannon_slot_tables.py <Ballerburg.exe> [--targets 2e,2f,6d,7a]
#   python3 -I tools_src/cannon_slot_tables.py --selfcheck <Ballerburg.exe>
import struct
import sys

IMAGE_BASE = 0x400000
AAC2_VA = 0x0052AAC2
AFBA_VA = 0x0052AFBA
AFBA_COUNT = 0x400  # int16 entries scanned (indices up to 0x3ff)
AAC2_COUNT = 0x800  # bytes of the slot table scanned


def load_sections(data):
    pe = struct.unpack_from("<I", data, 0x3C)[0]
    nsec = struct.unpack_from("<H", data, pe + 6)[0]
    optsz = struct.unpack_from("<H", data, pe + 20)[0]
    secoff = pe + 24 + optsz
    secs = []
    for i in range(nsec):
        o = secoff + i * 40
        name = data[o:o + 8].rstrip(b"\0").decode("latin1")
        vsz, va, rawsz, rawptr = struct.unpack_from("<IIII", data, o + 8)
        secs.append((name, va, vsz, rawptr, rawsz))
    return secs


def read_va(data, secs, va, n):
    rva = va - IMAGE_BASE
    for name, sva, vsz, rp, rs in secs:
        if sva <= rva < sva + max(vsz, rs):
            if rva - sva + n > rs:
                raise ValueError("range %#x+%d not initialised in file" % (va, n))
            off = rp + (rva - sva)
            return data[off:off + n]
    raise ValueError("VA %#x not in any section" % va)


def tables(data):
    secs = load_sections(data)
    aac2 = read_va(data, secs, AAC2_VA, AAC2_COUNT)
    afba = struct.unpack("<%dh" % AFBA_COUNT, read_va(data, secs, AFBA_VA, 2 * AFBA_COUNT))
    return aac2, afba


def slots_by_index(aac2, afba):
    out = {}
    for i, v in enumerate(afba):
        if 0 <= v < len(aac2):
            out.setdefault(aac2[v], []).append((i, v))
    return out


def main(argv):
    if not argv:
        print(__doc__)
        return 2
    selfcheck = "--selfcheck" in argv
    args = [a for a in argv if not a.startswith("--")]
    targets = [0x2E, 0x2F, 0x4C, 0x6D, 0x7A]
    if "--targets" in argv:
        targets = [int(x, 16) for x in argv[argv.index("--targets") + 1].split(",")]
        args = [a for a in args if a != argv[argv.index("--targets") + 1]]
    import os
    default = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extracted", "exe", "Ballerburg.exe")
    path = args[0] if args else default
    if not os.path.exists(path):
        print("media not found: %s" % path)
        return 2
    with open(path, "rb") as f:
        data = f.read()
    aac2, afba = tables(data)
    by_slot = slots_by_index(aac2, afba)
    for t in targets:
        hits = by_slot.get(t, [])
        print("slot 0x%02x: %s" % (t, ", ".join("afba[%d]=%d" % h for h in hits) or "no static index"))
    if selfcheck:
        # Values reported in notes/P4.1n-cannon-slot-caller.md, checked against the local media.
        assert len(aac2) == AAC2_COUNT and len(afba) == AFBA_COUNT
        assert afba[33] == 245 and aac2[245] == 0x2E, "slot 0x2e at afba[33]"
        assert afba[151] == 249 and aac2[249] == 0x2F, "slot 0x2f at afba[151]"
        assert afba[204] == 225 and aac2[225] == 0x4C, "slot 0x4c at afba[204]"
        assert 0x6D not in by_slot and 0x7A not in by_slot, "0x6d/0x7a not reached in scanned range"
        print("selfcheck ok")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
