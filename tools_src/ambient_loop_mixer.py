#!/usr/bin/env python3
"""Spell ambience loops of Ballerburg.exe: which game value starts which looped sound (P4.17d, P4.17c).

Stdlib only (plus tools_src/sound_index_writers.py); reads the user's own EXE and embeds no game
bytes. Addresses are VAs.

FUN_004a5b20 runs once per frame. It keeps the two highest requests of four and plays them as loops
on 2D sample handles 0 and 1. The sound index comes from a table the function builds on its stack,
so it never passes through FUN_004a7480 or a UI control record.

Usage (from the repo root):
  python3 -I tools_src/ambient_loop_mixer.py [exe] [--selfcheck]
Without --selfcheck the table is printed. --selfcheck asserts the numbers in
notes/P4.17d-rain-loop-mixer.md.
"""
import pathlib
import re
import struct
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from sound_index_writers import PE, byte_stores, play_indices  # noqa: E402

MIXER, MIXER_END = 0x4A5B20, 0x4A60BC
LOADER = 0x4A8550
FILES, LOOPS, VOLUMES = 0x222B808, 0x533918, 0x533D28
# request -> (gate address, VA of the instruction that loads the gate, spell id)
GATES = {
    3: (0x2378C83, 0x4A5B49, 0x74),
    2: (0x2378C5C, 0x4A5BB6, 0x70),
    1: (0x2378C88, 0x4A5B3E, 0x7C),
    0: (0x2378C98, 0x4A5C32, 0x71),
}
# spell switch: jump table VA, first id, entries, default target, end of the switch code
RUN = (0x40C430, 0x6E, 16, 0x40C3F6, 0x40C3F6)        # FUN_0040bb10, every tick of a running spell
CHARGE = (0x40BAB8, 0x6E, 16, 0x40BA2F, 0x40BA2F)        # FUN_0040aed0, cast
EXPIRE = (0x40CA18, 0x6E, 16, 0x40CA0E, 0x40CA0E)     # 0x40c4dd, end of a spell
# instruction that writes a gate or its source byte -> (operand address, switch, spell id)
WRITES = {
    0x40BC4A: (0x2380A23, RUN, 0x70), 0x40BC78: (0x2380A23, RUN, 0x70), 0x40BC90: (0x2380A23, RUN, 0x70),
    0x40BCC6: (0x2380A27, RUN, 0x71), 0x40BCFD: (0x2380A27, RUN, 0x71), 0x40BD15: (0x2380A27, RUN, 0x71),
    0x40B594: (0x2378C83, CHARGE, 0x74), 0x40BE3A: (0x2378C83, RUN, 0x74),
    0x40B77E: (0x2378C88, CHARGE, 0x7C), 0x40C8CA: (0x2378C88, EXPIRE, 0x7C),
}


def u32(pe, va):
    return struct.unpack("<I", pe.read(va, 4))[0]


def f32(pe, va):
    return struct.unpack("<f", pe.read(va, 4))[0]


def request_table(pe):
    """{request: sound index} from the four `mov dword [esp+0x28+4*i], imm32` at the function start."""
    code = pe.read(MIXER, 0x60)
    return {(m[1][0] - 0x28) // 4: struct.unpack("<I", m[2])[0]
            for m in re.finditer(rb"\xC7\x44\x24([\x28\x2C\x30\x34])(.{4})", code, re.S)}


def sound_names(pe):
    """{index: file name} from the loader FUN_004a8550, which stores the names on its stack at
    esp + 4 + 4*index."""
    out = {}
    for m in re.finditer(rb"\xC7(?:\x44\x24(.)|\x84\x24(.{4}))(.{4})", pe.read(LOADER, 0x700), re.S):
        disp = m[1][0] if m[1] else struct.unpack("<I", m[2])[0]
        out[(disp - 4) // 4] = pe.cstr(struct.unpack("<I", m[3])[0])
    return out


def spell_of(pe, va, switch):
    """Ids of the switch case whose code contains va."""
    table, first, n, default, end = switch
    targets = struct.unpack("<%dI" % n, pe.read(table, 4 * n))
    start = max(t for t in targets if t <= va)
    if not va < end:
        return []
    return [first + i for i, t in enumerate(targets) if t == start and t != default]


def loops(pe):
    names = request_table(pe)
    label = sound_names(pe)
    out = []
    for req in sorted(names, reverse=True):
        i = names[req]
        out.append((req, i, label[i], *GATES[req], f32(pe, VOLUMES + 4 * i),
                    struct.unpack("<ii", pe.read(LOOPS + 8 * i, 8))))
    return out


def show(pe):
    print("prio index file                          gate       spell volume loop block")
    for req, i, name, gate, _va, spell, vol, (a, b) in loops(pe):
        print("%4d 0x%02x  %-29s 0x%07x 0x%02x  %.2f   %d..%d" % (req, i, name, gate, spell, vol, a, b))


def selfcheck(pe):
    assert request_table(pe) == {0: 0x37, 1: 0x57, 2: 0x32, 3: 0x3B}
    assert [x[2] for x in loops(pe)] == ["zauberfx\\sturm", "zauberfx\\platzregen2-loopbar",
                                         "zauberfx\\eiszauber k\xe4lte", "zauberfx\\nebel"]
    # one caller: the frame driver FUN_004a3dc0
    assert pe.branches(MIXER, b"\xE8\xE9") == [0x4A3ECC]
    for req, (gate, va, _spell) in GATES.items():
        assert struct.pack("<I", gate) in pe.read(va, 6), "gate of request %d" % req
    # the index selects file, loop block and volume in the same function
    code = pe.read(MIXER, MIXER_END - MIXER)
    for table in (FILES, LOOPS, LOOPS + 4, VOLUMES):
        assert struct.pack("<I", table) in code, "table 0x%x" % table
    # AIL_set_sample_loop_count(handle, 0): `push 0; push reg; call [0x4ed8d4]`, in both start branches
    assert len(re.findall(rb"\x6A\x00[\x50-\x57]\xFF\x15" + re.escape(struct.pack("<I", 0x4ED8D4)), code)) == 2
    assert [round(x[6], 3) for x in loops(pe)] == [1.0, 0.5, 0.6, 0.6]
    for va, (addr, switch, spell) in WRITES.items():
        assert struct.pack("<I", addr) in pe.read(va, 7), "operand at 0x%x" % va
        assert spell_of(pe, va, switch) == [spell], "spell at 0x%x" % va
    # no UI record store and no FUN_004a7480 call uses one of the four loop indices
    stores = byte_stores(pe)
    assert (len(stores[0x38]), len(stores[0x39])) == (16, 42)
    values = {v for lst in stores.values() for _va, v in lst}
    assert values == {0, 0x42, 0x44, 0x45, 0x46, 0x4A, 0x4B, 0x4F, 0x51}
    calls, plays = play_indices(pe)
    assert len(calls) == 27
    loop_ids = set(request_table(pe).values())
    assert not loop_ids & values and not loop_ids & {i for _va, i in plays}
    print("selfcheck OK: 4 loops, %d gate writes, %d record stores, %d play calls"
          % (len(WRITES), 16 + 42, len(calls)))


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    exe = PE(args[0] if args else "extracted/exe/Ballerburg.exe")
    (selfcheck if "--selfcheck" in sys.argv else show)(exe)
