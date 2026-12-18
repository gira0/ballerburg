#!/usr/bin/env python3
"""Read the building-type to ruin-model table at 0x52f860 (P4.5i).

The removal path FUN_00405c20 -> FUN_00413920 (footprint fill) ends with a call
to FUN_0044a550(owner, idx). That routine reads the registry word of the removed
building, takes T = word >> 10 (building type), and when table[T] != 0xffff it
writes node+8 = table[T] | 0xb1ec000, i.e. a ruin model index into the handle
array at 0x221eb50 (see notes/P4.4i-slot-table-writers.md, P4.5e-ruin-index).
Readers of the table: 0x44a592 (cmp 0xffff), 0x44a5c0 and 0x44a7a5 (movsx),
0x44a7d9 (movsx, base register not traced).

Usage (run from the repo root, needs the local media):
  python3 -I tools_src/ruin_table.py [--exe PATH]
  python3 -I tools_src/ruin_table.py --selfcheck

Embeds no game bytes: it reads the table at run time and prints numbers only.
"""
import os
import struct
import sys

DEFAULT_EXE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extracted", "exe", "Ballerburg.exe")
TABLE_VA = 0x52F860
SCAN = 34  # entries 0..33 are the building-type range seen in the readers

# Expected ruin handles by building type, from the loader map (P4.6f) and the
# handle array (P4.5e-ruin-index). Only types with a named ruin are asserted.
EXPECT = {27: 263, 29: 264, 24: 265, 28: 266, 25: 267, 18: 276, 26: 277, 19: 278, 21: 279, 22: 280}
RUIN_NAMES = {263: "Magierturm_Ruine", 264: "Palast_Ruine", 265: "Schatzkammer_Ruine",
              266: "Statue_Ruine", 267: "Windmuehle_Ruine", 276: "Bauernhaus_Ruine",
              277: "Erfinder_Ruine", 278: "Kneipe_Ruine", 279: "Pulverfabrik_Ruine",
              280: "Schmiede_Ruine", 281: "Waffen_Ruine"}


def va_to_off(data, va):
    pe = struct.unpack_from("<I", data, 0x3C)[0]
    nsec = struct.unpack_from("<H", data, pe + 6)[0]
    optsz = struct.unpack_from("<H", data, pe + 20)[0]
    base = struct.unpack_from("<I", data, pe + 24 + 28)[0]
    sec = pe + 24 + optsz
    for i in range(nsec):
        s = sec + 40 * i
        vsz, vva, rsz, rptr = struct.unpack_from("<IIII", data, s + 8)
        if vva <= va - base < vva + max(vsz, rsz):
            return rptr + (va - base - vva)
    raise SystemExit("VA not mapped: %#x" % va)


def read_table(exe):
    with open(exe, "rb") as f:
        data = f.read()
    off = va_to_off(data, TABLE_VA)
    return [struct.unpack_from("<h", data, off + 2 * i)[0] for i in range(SCAN)]


def main():
    exe = DEFAULT_EXE
    if "--exe" in sys.argv:
        exe = sys.argv[sys.argv.index("--exe") + 1]
    table = read_table(exe)
    if "--selfcheck" in sys.argv:
        for t, h in EXPECT.items():
            assert table[t] == h, (t, table[t], h)
        assert table[29] == 264 and RUIN_NAMES[table[29]] == "Palast_Ruine"
        assert len({table[t] for t in EXPECT}) == len(EXPECT)  # ruin per type is one-to-one
        print("selfcheck ok: %d types, palace type 29 -> %d (%s), %d asserted ruins"
              % (SCAN, table[29], RUIN_NAMES[table[29]], len(EXPECT)))
        return
    for t, v in enumerate(table):
        name = RUIN_NAMES.get(v, "")
        print("type %2d -> %5d %s" % (t, v, name))


if __name__ == "__main__":
    main()
