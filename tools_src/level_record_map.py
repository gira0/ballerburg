"""Every byte of the 0x144-byte level record: which game code reads it (P2.13; notes/P2.13-level-record-bytes.md).

The record of the running stage sits at 0x2399880 + stage * 0x144. The tool finds every 4-byte value in the
sections of the user's own EXE that falls into the two records (a full operand scan: no disassembler can miss one)
and assigns each to a field. Stdlib only; no game bytes are embedded or printed.

Usage: python3 -I tools_src/level_record_map.py [--selfcheck] [EXE]
"""
import os
import struct
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
BASE, SIZE = 0x2399880, 0x144
# (offset, length, name, address of one instruction that reads it; None: no reader)
FIELDS = [
    (0x00, 1, "map", 0x40dd2c),
    (0x01, 1, "human_side", 0x41644f),
    (0x02, 4, "computer_level", 0x41507c),
    (0x06, 4, "character", 0x4a127e),
    (0x0a, 4, "queen", 0x40b73c),
    (0x0e, 4, "name", 0x4a1302),
    (0x12, 2, "unused", None),
    (0x14, 16, "start_gold", 0x4a068c),
    (0x24, 32, "gold_owed", 0x416d1c),
    (0x44, 4, "attack_mask", 0x4201c7),
    (0x48, 4, "enemy_mask", 0x41f7a5),
    (0x4c, 4, "start_people", 0x4a0744),
    (0x50, 92, "unused", None),
    (0xac, 4, "start_castle", 0x40dc48),
    (0xb0, 4, "income_factor", 0x414f1d),
    (0xb4, 16, "research_allowed", 0x418f3c),
    (0xc4, 2, "shared_loss", 0x418b41),
    (0xc6, 1, "wind_max_turn", 0x411fc4),
    (0xc7, 1, "teams", 0x417668),
    (0xc8, 4, "crest", 0x4378f9),
    (0xcc, 16, "weapons_allowed", 0x409d01),
    (0xdc, 16, "spells_allowed", 0x415f1c),
    (0xec, 2, "gravity", 0x4a0156),
    (0xee, 2, "wind_direction", 0x411f93),
    (0xf0, 1, "wind_strength", 0x411fac),
    (0xf1, 1, "wind_change", 0x411fe7),
    (0xf2, 1, "unused", None),
    (0xf3, 1, "rain_counter", 0x42466f),
    (0xf4, 1, "fog_counter", 0x422a75),
    (0xf5, 1, "time_of_day", 0x4079d4),
    (0xf6, 1, "peace_at_night", 0x42423f),
    (0xf7, 1, "night_work", 0x40ec8c),
    (0xf8, 1, "building_limit", 0x406781),
    (0xf9, 1, "people_per_farm", 0x4087fa),
    (0xfa, 1, "unused", None),
    (0xfb, 1, "max_farms", 0x412ac2),
    (0xfc, 1, "wall_minutes", 0x41c7f6),
    (0xfd, 1, "build_minutes", 0x40f942),
    (0xfe, 1, "repair_minutes", 0x40ecbc),
    (0xff, 1, "lose_minutes", 0x4169a4),
    (0x100, 4, "attack_start", 0x424373),
    (0x104, 1, "truce_minutes", 0x41590e),
    (0x105, 1, "choose_minutes", 0x41f84c),
    (0x106, 1, "unused", None),
    (0x107, 1, "enemy_view", 0x4539b5),
    (0x108, 1, "unused", None),
    (0x109, 1, "keep_palaces", 0x4168c3),
    (0x10a, 2, "unused", None),
    (0x10c, 4, "win_gold", 0x416d5b),
    (0x110, 1, "win_people", 0x416d86),
    (0x111, 1, "win_minutes", 0x416d9f),
    (0x112, 8, "need_buildings", 0x4166d3),
    (0x11a, 8, "keep_buildings", 0x4168e0),
    (0x122, 2, "unused", None),
    (0x124, 16, "research_known", 0x4a13a4),
    (0x134, 16, "buildings_allowed", 0x409df8),
]
REFERENCES = 483


def scan(path):
    """(address of the operand, offset in the two records) for every reference."""
    with open(path, "rb") as f:
        data = f.read()
    pe = struct.unpack_from("<I", data, 0x3C)[0]
    count, opt = struct.unpack_from("<H", data, pe + 6)[0], struct.unpack_from("<H", data, pe + 20)[0]
    image = struct.unpack_from("<I", data, pe + 24 + 28)[0]
    out = []
    for i in range(count):
        va, raw, start = struct.unpack_from("<III", data, pe + 24 + opt + 40 * i + 12)
        section = data[start:start + raw]
        for j in range(len(section) - 3):
            value = struct.unpack_from("<I", section, j)[0]
            if BASE <= value < BASE + 2 * SIZE:
                out.append((image + va + j, value - BASE))
    return out


def check(refs):
    at = 0
    for off, length, name, _ in FIELDS:
        assert off == at, name
        at += length
    assert at == SIZE, at
    assert len(refs) == REFERENCES, len(refs)
    for addr, offset in refs:
        offset %= SIZE
        field = next(f for f in FIELDS if f[0] <= offset < f[0] + f[1])
        assert field[3] is not None, ("reference to a byte without reader", hex(addr), hex(offset))
    for off, length, name, reader in FIELDS:
        if reader is not None:
            assert any(0 < a - reader <= 8 and o % SIZE == off for a, o in refs), (name, hex(reader))


def main(argv):
    paths = [a for a in argv if not a.startswith("--")]
    refs = scan(paths[0] if paths else os.path.join(ROOT, "extracted", "exe", "Ballerburg.exe"))
    check(refs)
    for off, length, name, reader in FIELDS:
        n = sum(1 for _, o in refs if off <= o % SIZE < off + length)
        print("+0x%03x %3d %-18s %3d refs%s" % (off, length, name, n, "" if reader else "  (no reader)"))
    print("%d references, %d bytes without reader" % (len(refs), sum(f[1] for f in FIELDS if f[3] is None)))
    if "--selfcheck" in argv:
        print("selfcheck ok")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
