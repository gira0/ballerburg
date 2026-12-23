#!/usr/bin/env python3
"""Map the sound channel class bytes to the handle slots they really read (P5.6b).

FUN_004a7480 (sample play by index) does, in the decompile:
    bVar17 = DAT_00533cba[index];                 # channel class byte, 105 entries
    if (bVar17 == 3) { bVar17 = DAT_0222b58a + 3; DAT_0222b58a = 1 - DAT_0222b58a; }
    puVar16 = &DAT_0222b7c0 + bVar17;             # undefined4 pointer: stride 4
    handle = *puVar16;                            # no bound check on the class byte
This tool reads the class table from the EXE image (raw bytes, stdlib only) and reports, for
every class value, which 4-byte address the play path reads as its handle, and whether that
address is one of the 17 two-D slots (loops in FUN_004a3dc0 and FUN_004a8ae0 cover slots 0..16),
or lands in another table (the sound file-name table DAT_0222b808, or the 3D handle array
DAT_0222b9ac). Addresses are the Ghidra VAs in notes/P5.6a-sound-channels-flags.md.

Usage:
  python3 -I tools_src/sound_slot_alias.py extracted/exe/Ballerburg.exe
  python3 -I tools_src/sound_slot_alias.py extracted/exe/Ballerburg.exe --selfcheck

Prints counts and addresses only; it embeds no game bytes.
"""
import struct
import sys

CLASS_TABLE_VA = 0x533CBA   # DAT_00533cba, 105 bytes
SLOT0_VA = 0x222B7C0        # DAT_0222b7c0, first 2D handle
FILE_TABLE_VA = 0x222B808   # DAT_0222b808, sound file names, 105 entries (one per index)
TDD_VA = 0x222B9AC          # DAT_0222b9ac, 3D handle array (15 entries, loop end 0x222b9e8)
TDD_END_VA = 0x222B9E8
N_INDEX = 105
N_2D = 17                   # slots 0..16


class PE:
    def __init__(self, path):
        d = self.d = open(path, "rb").read()
        if d[:2] != b"MZ":
            raise ValueError("not an MZ file")
        pe = struct.unpack_from("<I", d, 0x3C)[0]
        if d[pe:pe + 4] != b"PE\0\0":
            raise ValueError("no PE signature")
        nsec, _ts, _p1, _p2, _p3, optsz = struct.unpack_from("<HIIIHH", d, pe + 4)
        opt = pe + 24
        self.base = struct.unpack_from("<I", d, opt + 28)[0]
        sec = opt + optsz
        self.secs = []
        for i in range(nsec):
            name, vsize, va, rsize, rptr, _a, _b, _c, _d, chars = struct.unpack_from("<8sIIIIIIHHI", d, sec + 40 * i)
            self.secs.append((va, vsize, rptr, rsize, chars))

    def read_va(self, va, n):
        """Raw bytes at an absolute VA, from the section that holds it."""
        rva = va - self.base
        for sva, vsize, rptr, rsize, _chars in self.secs:
            if sva <= rva and rva + n <= sva + min(vsize, rsize):
                o = rptr + (rva - sva)
                return self.d[o:o + n]
        raise ValueError("VA 0x%x not in a file-backed section" % va)


def classify(c):
    """Where the play path reads its handle for class byte c (c != 3)."""
    va = SLOT0_VA + 4 * c
    if c < N_2D:
        return "2D slot %d" % c, va
    if FILE_TABLE_VA <= va < FILE_TABLE_VA + 4 * N_INDEX:
        return "file-name table entry %d" % ((va - FILE_TABLE_VA) // 4), va
    if TDD_VA <= va < TDD_END_VA:
        return "3D handle %d" % ((va - TDD_VA) // 4), va
    return "outside known tables", va


def analyse(path):
    pe = PE(path)
    cls = pe.read_va(CLASS_TABLE_VA, N_INDEX)
    hist = {}
    for c in cls:
        hist[c] = hist.get(c, 0) + 1
    in_2d = sum(n for c, n in hist.items() if c < N_2D)
    ranges = {"2D (0..16)": 0, "file-name table": 0, "3D handle array": 0, "outside": 0}
    per_class = {}
    for c in sorted(hist):
        if c == 3:
            per_class[c] = ("round robin slots 3 and 4", None)
            ranges["2D (0..16)"] += hist[c]
            continue
        what, va = classify(c)
        per_class[c] = (what, va)
        if what.startswith("2D"):
            ranges["2D (0..16)"] += hist[c]
        elif what.startswith("file"):
            ranges["file-name table"] += hist[c]
        elif what.startswith("3D"):
            ranges["3D handle array"] += hist[c]
        else:
            ranges["outside"] += hist[c]
    return {"cls": cls, "hist": hist, "in_2d": in_2d, "ranges": ranges, "per_class": per_class}


def main(argv):
    if argv and argv[0] in ("-h", "--help"):
        print(__doc__)
        return 0
    path = argv[0] if argv and not argv[0].startswith("--") else "extracted/exe/Ballerburg.exe"
    res = analyse(path)
    if "--selfcheck" in argv:
        ok = True

        def check(name, got, want):
            nonlocal ok
            good = got == want
            ok &= good
            print("%s %s: got %s want %s" % ("ok " if good else "FAIL", name, got, want))

        h = res["hist"]
        check("class table entries", sum(h.values()), N_INDEX)
        check("count class 0x03", h.get(0x03, 0), 15)
        check("count class 0x08", h.get(0x08, 0), 13)
        check("count class 0x10", h.get(0x10, 0), 1)
        check("count class 0xff", h.get(0xFF, 0), 30)
        check("indices on a 2D slot (0..16)", res["in_2d"], 33)
        check("class 0x11 unused", h.get(0x11, 0), 0)
        check("class 0x12 and up", sum(n for c, n in h.items() if c >= 0x12), 72)
        check("class 0x1f reads file-name entry 13", res["per_class"][0x1F][0], "file-name table entry 13")
        check("class 0x24 reads file-name entry 18", res["per_class"][0x24][0], "file-name table entry 18")
        check("class 0xff address", hex(res["per_class"][0xFF][1]), "0x222bbbc")
        check("2D slots on slot array", res["ranges"]["2D (0..16)"], 33)
        check("aliased to file-name table", res["ranges"]["file-name table"] > 0, True)
        print("selfcheck", "PASS" if ok else "FAIL")
        return 0 if ok else 1
    print("indices:", N_INDEX)
    for k, v in res["ranges"].items():
        print("%-18s %3d" % (k, v))
    for c in sorted(res["hist"]):
        what = res["per_class"][c][0]
        print("class 0x%02x  n=%3d  -> %s" % (c, res["hist"][c], what))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
