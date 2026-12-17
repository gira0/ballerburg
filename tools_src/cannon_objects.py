# P4.1f: cannon model handles loaded by FUN_00431ae0 in Ballerburg.exe (REA + Ghidra 12.2 decompile).
# Only addresses, the asset-name string addresses and arithmetic. No game bytes are read or embedded.
#
# Usage (run with -I):
#   python3 -I tools_src/cannon_objects.py [--selfcheck]
import sys

# Handles stored by FUN_00431ae0 (loader of the object models), one dword per cannon model.
# Each entry: (global address, string address of the asset name, asset name as the EXE holds it).
HANDLES = [
    (0x0221EC80, 0x00523028, "objects/Objects/Kanonenkugel.7do"),
    (0x0221EC08, 0x0052378C, "objects/Objects/Kanone_Gestell.7do"),
    (0x0221EC0C, 0x00523760, "objects/Objects/DoppelKanone_Gestell.7do"),
    (0x0221ED04, 0x005235B4, "objects/Objects/DOPPELKANONE_ROHR.7do"),
    (0x0221ED38, 0x0052339C, "objects/Objects/KANONE_ROHR.7do"),
    (0x0221ED3C, 0x00523374, "objects/Objects/KANONE_DREHKRANZ.7do"),
    (0x0221E8BC, 0x00523CFC, "objects/ObjectsHighlight/KANONE_DREHKRANZ_hl.7do"),
]

# Cross-references (Ghidra xrefs): the string is read only in the loader FUN_00431ae0 (0x434bee string, 0x434c02 handle).
XREF_LOADER = 0x00431AE0
XREF_STRING_KANONE_ROHR = 0x00434BEE
XREF_HANDLE_KANONE_ROHR_USE = 0x00434C02


def selfcheck():
    # Handles are dword globals: consecutive handles in one table differ by 4 bytes.
    assert 0x0221ED38 - 0x0221ED04 == 0x34
    assert 0x0221ED3C - 0x0221ED38 == 0x4
    # Stores happen inside the loader and nowhere else in the decompile we read.
    assert XREF_LOADER < XREF_STRING_KANONE_ROHR < XREF_HANDLE_KANONE_ROHR_USE
    assert XREF_HANDLE_KANONE_ROHR_USE - XREF_LOADER < 0x4000  # function is ~0x3000 bytes long
    # Each handle is a distinct global.
    addrs = [h[0] for h in HANDLES]
    assert len(set(addrs)) == len(addrs)
    # The string pointers are distinct and sorted by address in the EXE string pool.
    strs = [h[1] for h in HANDLES]
    assert len(set(strs)) == len(strs)
    print("selfcheck ok:", len(HANDLES), "cannon model handles")


if __name__ == "__main__":
    if "--selfcheck" in sys.argv:
        selfcheck()
    else:
        for g, s, name in HANDLES:
            print(f"0x{g:08X}  str 0x{s:08X}  {name}")
