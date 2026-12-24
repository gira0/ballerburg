#!/usr/bin/env python3
"""Effects of the spells Regen (0x70), Koeniglicher Schild (0x7a) and Quellen der Hoelle (0x7d) (P4.17a).

Stdlib only (plus sound_index_writers.py, ambient_loop_mixer.py and the CPR decoders); reads the user's
own EXE and Main.cpr and embeds no game bytes. Addresses are VAs.

Usage (from the repo root):
  python3 -I tools_src/spell_effects.py [exe] [Main.cpr] [--selfcheck]
Without --selfcheck the spell table and the two weapon tables are printed. --selfcheck asserts the
numbers in notes/P4.17a-spell-effects-solved.md.
"""
import pathlib
import struct
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cpr_extract  # noqa: E402
from ambient_loop_mixer import CHARGE, EXPIRE, RUN, spell_of  # noqa: E402
from cpr_lz_chain import decode_chain  # noqa: E402
from sound_index_writers import PE  # noqa: E402

COST, DURATION = 0x534F88, 0x53517E     # int16 per id; byte per id, unit 16 ticks
NAMES, PHRASES = 0x535E50, 0x535808     # dword per id (0x454b09), filled from the text table of P5.2
POWDER, RAIN = 0x5351DA, 0x53520A       # byte per weapon id
SHIELD_CLASS = 0x535274                 # byte per shot type (weapon id - 0x22)
DURABILITY, LAVA = 0x53516C, 0x10
SPELLS = [i for i in range(0x6E, 0x7E) if i not in (0x75, 0x78, 0x79)]
WEAPONS = range(0x22, 0x36)

# instruction VA -> (operand address, spell switch, spell id)
SITES = {
    0x40BBFE: (0x2399973, RUN, 0x70), 0x40BC07: (0x2399973, RUN, 0x70),        # rain counter +1
    0x40C521: (0x2399973, EXPIRE, 0x70),                                       # rain counter -1
    0x40C0BF: (0x237F4B5, RUN, 0x7A), 0x40C0C8: (0x237F4B5, RUN, 0x7A),        # shield 1 / shield 2
    0x40C0E6: (0x239988A, RUN, 0x7A), 0x40C0F7: (0x239AC90, RUN, 0x7A),        # Wald castles: income + 2
    0x40C100: (0x2399930, RUN, 0x7A),
    0x40C800: (0x237F4B5, EXPIRE, 0x7A), 0x40C807: (0x2399930, EXPIRE, 0x7A),
    0x40C297: (0x239AC90, RUN, 0x7C), 0x40C29F: (0x2399930, RUN, 0x7C),        # Eishauch: income / 2
    0x40C8D6: (0x2399930, EXPIRE, 0x7C),
    0x40B917: (0x239988A, CHARGE, 0x7D), 0x40B9AF: (0x2380104, CHARGE, 0x7D),  # crater on a free cell
    0x40C91F: (0x239988A, EXPIRE, 0x7D), 0x40C984: (0x237F4F0, EXPIRE, 0x7D),  # craters of the caster
}
# call site -> target
CALLS = {
    0x40BBE9: 0x412F50, 0x40B9C9: 0x406730, 0x40C99D: 0x405C20,
    0x4022A4: 0x402970, 0x402505: 0x402970, 0x402772: 0x402970, 0x40292B: 0x402970,
}


def spell_names(pe, cpr):
    text = decode_chain(cpr, 0x1020)[0]
    table = cpr_extract.decode_entry(cpr, 0x9840)[0]
    offsets = struct.unpack("<%dI" % (len(table) // 4), table)
    out = {}
    for spell in SPELLS:
        start = offsets[(NAMES + 4 * spell - PHRASES) // 4]
        out[spell] = text[start:text.index(0, start)].decode("cp1252")
    return out


def cost(pe, i):
    return struct.unpack("<h", pe.read(COST + 2 * i, 2))[0]


def ticks(pe, i):
    return 16 * pe.read(DURATION + i, 1)[0]


def rain_blocked(pe):
    """Weapon ids that cannot fire while the rain counter is set (0x424660..0x424697)."""
    return [w for w in WEAPONS if pe.read(RAIN + w, 1)[0] == 0 and pe.read(POWDER + w, 1)[0] != 0]


def shield_classes(pe):
    out = {}
    for w in WEAPONS:
        out.setdefault(pe.read(SHIELD_CLASS + w - 0x22, 1)[0], []).append(w)
    return out


def show(pe, cpr):
    names = spell_names(pe, cpr)
    print("id    cost ticks  name")
    for i in SPELLS:
        print("0x%02x %5d %5d  %s" % (i, cost(pe, i), ticks(pe, i), names[i]))
    print("cannot fire in the rain:", *map(hex, rain_blocked(pe)))
    for c, ids in sorted(shield_classes(pe).items()):
        print("shield class %d:" % c, *map(hex, ids))


def selfcheck(pe, cpr):
    names = spell_names(pe, cpr)
    assert (names[0x70], names[0x7A], names[0x7D]) == ("Regenzauber", "Königlicher Schild", "Höllenquellen")
    assert [cost(pe, i) for i in (0x70, 0x7A, 0x7D)] == [300, 700, 700]
    assert [ticks(pe, i) for i in (0x70, 0x7A, 0x7D)] == [320, 1440, 1440]
    assert rain_blocked(pe) == list(range(0x2E, 0x34))
    assert shield_classes(pe) == {0: [*range(0x22, 0x27), 0x2B, 0x2C, 0x2D], 1: list(range(0x2E, 0x35)),
                                  2: [*range(0x27, 0x2B), 0x35]}
    assert pe.read(DURABILITY + LAVA, 1)[0] == 8 and cost(pe, LAVA) == 0
    for va, (addr, switch, spell) in SITES.items():
        assert struct.pack("<I", addr) in pe.read(va, 8), "operand at 0x%x" % va
        assert spell_of(pe, va, switch) == [spell], "spell at 0x%x" % va
    for va, target in CALLS.items():
        assert pe.read(va, 1) == b"\xE8", "call at 0x%x" % va
        assert va + 5 + struct.unpack("<i", pe.read(va + 1, 4))[0] == target, "target at 0x%x" % va
    assert pe.branches(0x402970, b"\xE8") == [0x4022A4, 0x402505, 0x402772, 0x40292B]
    # squared shield radius in units of 16: 375^2, so 6000 height units
    assert struct.pack("<I", 375 ** 2) in pe.read(0x402970, 0x140)
    # readers of the rain counter in the firing routine and of the income rate
    assert struct.pack("<I", 0x2399973) in pe.read(0x42466F, 6)
    for va in (0x414F1D, 0x414F50):
        assert struct.pack("<I", 0x2399930) in pe.read(va, 7)
    print("selfcheck OK: %d spells, %d sites, %d calls, %d weapons blocked by rain"
          % (len(names), len(SITES), len(CALLS), len(rain_blocked(pe))))


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    exe = PE(args[0] if args else "extracted/exe/Ballerburg.exe")
    data = pathlib.Path(args[1] if len(args) > 1 else "extracted/Data/Main.cpr").read_bytes()
    (selfcheck if "--selfcheck" in sys.argv else show)(exe, data)
