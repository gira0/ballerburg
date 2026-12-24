# P4.13: what each Freies Spiel mode gives a castle at the start, read from the game's own data.
# Prints ids and counts only; no game bytes are embedded.
#
# Sources (Ballerburg.exe addresses; evidence in notes/P4.13-mode-start-sets.md):
#   level records  Data\Kampagne\Lv8_<mode+1>_1.odn: start gold, permission masks, time windows
#   plateau lists  Data\Plateaus\plateau.<200 + 10*mode + 0..4>: candidate slots (picked at 0x42a3aa..0x42a432)
#   FUN_00480e50   allowance per building/weapon id (stores decoded from the EXE) and the thinning of the slots
#   FUN_0042a080   human start gold and income factor times (enemies + 1) / 2
#
# Usage (run with -I):
#   python3 -I tools_src/free_play_modes.py [--root <repo root>] [--selfcheck]
import collections
import os
import re
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import cpr_extract as X  # noqa: E402
import cpr_lz_decode as L  # noqa: E402
import kampagne_records as K  # noqa: E402
import plateau_words as P  # noqa: E402

MODES = ('Action', 'Schnellspiel', 'Taktik', 'Strategie')
NAMES = {0x12: 'Bauernhaus', 0x13: 'Schaenke', 0x14: 'Steinmetz', 0x15: 'Munitionsfabrik', 0x16: 'Waffenschmiede',
         0x18: 'Schatzkammer', 0x19: 'Windmuehle', 0x1A: 'Universalgenie', 0x1B: 'Magierturm', 0x1C: 'Goetterstatue',
         0x1D: 'Palast', 0x22: 'Katapult', 0x24: 'Langer Fritz', 0x25: 'Heisse Gina', 0x26: 'Koeniginnenwaffe',
         0x2E: 'Kanone', 0x2F: 'Doppelkanone'}
WEAPONS = range(0x22, 0x36)
IMAGE = 0x400000

# record offsets (record base 0x2399880)
GOLD, POP, FACTOR = 0x14, 0x4C, 0xB0
RESEARCH_OK, WEAPON_OK, MAGIC_OK, RESEARCHED, BUILD_OK = 0xB4, 0xCC, 0xDC, 0x124, 0x134
WINDOWS = {'objects_max': 0xF8, 'farm_people': 0xF9, 'build_min': 0xFC, 'weapon_min': 0xFD, 'repair_min': 0xFE,
           'lose_min': 0xFF, 'no_shot_min': 0x104}
OWN_MUST_KEEP = 0x11A

# byte stores `mov byte [esp+disp8], imm8` per branch of FUN_00480e50; disp8 = 0x1d + 2 * id
BRANCH = {'quick': (0x481003, 0x481042), 'quick_cpu_2': (0x48104D, 0x481057), 'quick_cpu_3': (0x48105D, 0x481067),
          'taktik': (0x480F60, 0x480F81), 'frei_quick': (0x48114B, 0x481169)}


def allowance_stores(exe, name):
    lo, hi = (a - IMAGE for a in BRANCH[name])
    out = {}
    for m in re.finditer(rb'\xc6\x44\x24(.)(.)', exe[lo:hi], re.S):
        disp = m[1][0] - 0x1D
        assert disp >= 0 and disp % 2 == 0, disp
        out[disp // 2] = m[2][0]
    return out


def allowance(exe, mode, enemies, cpu):
    """Allowed count per id, as FUN_00480e50 sets it for a solo match (chapter 8, level 1..4)."""
    if mode < 2:
        a = allowance_stores(exe, 'quick')
        if cpu and enemies > 1:
            a.update(allowance_stores(exe, 'quick_cpu_%d' % enemies))
        return a
    if mode == 2:
        a = allowance_stores(exe, 'taktik')
        a[0x22] = enemies - 1 if not cpu else 0       # inc 0x480f9d, add 2 at 0x480fae
        return a
    # Strategie: 0x480fc7 stores cl (= mode 3), 0x480fcd and 0x480fd2 store 1, 0x480ff3/0x480ffd store the enemy count
    a = {0x12: 3, 0x14: 1, 0x22: 1}
    if not cpu and enemies > 1:
        a[0x22] = enemies
    return a


class Rand:
    """FUN_00411ef0: the MSVC generator."""

    def __init__(self, seed):
        self.s = seed

    def __call__(self):
        self.s = (self.s * 214013 + 2531011) & 0xFFFFFFFF
        return (self.s >> 16) & 0x7FFF


QUEEN_WEAPON = (0x26, 0x2D, 0x31, 0x32)


def thin(words, mode, allow, rand, queen=0):
    """FUN_00480e50, second pass: keep, replace or drop each slot. Returns the ids left on the plateau."""
    slots = collections.Counter((w >> 16) & 0x3F for w in words)
    a = collections.Counter(allow)
    ax, ay = next((f['x'], f['y']) for f in map(P.fields, words) if f['op'] == 0x1D)
    pool16 = (0x13, 0x16, 0x1A) if mode < 2 else (0x13, 0x16, 0x1A, 0x18)
    plain = {0: (0x12, 0x14, 0x15, 0x1C, 0x2F), 2: (0x12, 0x14, 0x1B, 0x2E, 0x22), 3: (0x12, 0x1B, 0x14, 0x22, 0x2E)}
    plain = plain[0 if mode < 2 else mode]
    out, cannons = collections.Counter(), set()

    def draw(op, pool):
        d = slots[op] - pool
        slots[op] -= 1
        return rand() % 100 < (100 if d < 0 else 100 // (d + 1)) and pool > 0

    for w in words:
        f = P.fields(w)
        op = f['op']
        if op in plain:
            if not draw(op, a[op]):
                continue
            a[op] -= 1
            if op == 0x2E:
                cannons.add((f['x'], f['y']))
        elif op == 0x16:
            if not draw(op, sum(a[i] for i in pool16)):
                continue
            op = next(i for i in pool16 if a[i])
            a[op] -= 1
        elif op == 0x24 and mode < 2:
            pool = a[0x24] + a[0x25]
            if not draw(op, pool):
                continue
            op = 0x24 if rand() % pool < a[0x24] else 0x25
            a[op] -= 1
        elif op == 0x26 and mode < 2:
            if not draw(op, a[op]):
                continue
            a[op] -= 1
            op = QUEEN_WEAPON[queen]
        elif op == 0x0C and mode == 3:
            corner = f['x'] in (ax - 1, ax + 4) and f['y'] in (ay - 1, ay + 4)
            if not corner and (f['x'], f['y']) not in cannons:
                continue
        out[op] += 1
    return out


def load(root):
    with open(os.path.join(root, 'extracted', 'exe', 'Ballerburg.exe'), 'rb') as fh:
        exe = fh.read()
    records = {p['n'] - 1: p['payload'] for p in K.load(root) if p['c'] == 8 and p['k'] == 1}
    with open(os.path.join(root, 'extracted', 'Data', 'Main.cpr'), 'rb') as fh:
        cpr = fh.read()
    plateaus = {}
    for r in X.read_records(cpr):
        m = re.search(r'\\plateau\.(2[0-3][0-4])$', r['name'], re.I)
        if m:
            words, terminated = P.decode_words(L.decode_entry(cpr, r['off'])[0])
            assert terminated, r['name']
            plateaus[int(m[1])] = words
    return exe, records, plateaus


def record_fields(r):
    out = {'gold': struct.unpack_from('<4i', r, GOLD), 'people': tuple(r[POP:POP + 4]),
           'income_factor': tuple(r[FACTOR:FACTOR + 4]), 'own_must_keep': struct.unpack_from('<4H', r, OWN_MUST_KEEP)}
    for key, off in (('research_ok', RESEARCH_OK), ('weapon_ok', WEAPON_OK), ('magic_ok', MAGIC_OK),
                     ('researched', RESEARCHED), ('build_ok', BUILD_OK)):
        out[key] = struct.unpack_from('<4I', r, off)
    out.update((k, r[o]) for k, o in WINDOWS.items())
    return out


def start_sets(exe, plateaus, seeds=20):
    """(mode, enemies, cpu) -> the set of distinct results over all five plateaus, queens and seeds."""
    res = {}
    for mode in range(4):
        for enemies in (1, 2, 3):
            for cpu in (False, True):
                allow = allowance(exe, mode, enemies, cpu)
                seen = set()
                for i in range(5):
                    for seed in range(seeds):
                        c = thin(plateaus[200 + 10 * mode + i], mode, allow, Rand(seed), seed % 4)
                        for q in QUEEN_WEAPON[1:]:
                            c[0x26] += c.pop(q, 0)
                        seen.add(tuple(sorted((k, v) for k, v in c.items() if k >= 0x12 and v)))
                res[mode, enemies, cpu] = seen
    return res


def weapons(items):
    return sum(v for k, v in items if k in WEAPONS)


def report(root):
    exe, records, plateaus = load(root)
    for mode, r in sorted(records.items()):
        print('%d %s' % (mode, MODES[mode]))
        for k, v in record_fields(r).items():
            print('   %-14s %s' % (k, ' '.join(map(hex, v)) if k.endswith(('_ok', 'researched', '_keep')) else v))
    for (mode, enemies, cpu), seen in start_sets(exe, plateaus).items():
        for items in sorted(seen):
            print('%-12s %d enemies %-5s weapons %d: %s' % (MODES[mode], enemies, 'CPU' if cpu else 'human', weapons(items),
                                                            ', '.join('%d %s' % (v, NAMES[k]) for k, v in items)))


def selfcheck(root):
    exe, records, plateaus = load(root)
    assert sorted(records) == [0, 1, 2, 3]
    assert sorted(plateaus) == [200 + 10 * m + i for m in range(4) for i in range(5)]
    f = {m: record_fields(r) for m, r in records.items()}
    assert [f[m]['gold'][0] for m in range(4)] == [0, 1500, 1500, 500]
    assert [f[m]['people'][0] for m in range(4)] == [90, 0, 30, 30]
    assert [f[m]['income_factor'][0] for m in range(4)] == [24, 15, 12, 12]
    for m in range(4):   # these fields treat all four sides alike
        assert all(len(set(f[m][k])) == 1 for k in ('gold', 'people', 'income_factor', 'build_ok', 'own_must_keep'))
        assert f[m]['objects_max'] == 150 and f[m]['farm_people'] == 5 and f[m]['lose_min'] == 240
        closed = m == 0
        assert f[m]['own_must_keep'][0] == (0 if closed else 0x800)
        assert [f[m][k] for k in ('build_min', 'weapon_min', 'repair_min')] == ([0, 0, 240] if closed else [240] * 3)
        for k in ('build_ok', 'weapon_ok', 'magic_ok'):
            assert all((v == 0) == closed for v in f[m][k]), (m, k)
        # further goals read by FUN_004163f0: gold +0x10c, people +0x110, minutes +0x111, structures +0x112, hits +0x24
        assert records[m][0x109] == 0 and not any(records[m][0x10C:0x11A])
        assert all(v >= 0 for v in struct.unpack_from('<16h', records[m], 0x24))
    assert [f[m]['no_shot_min'] for m in range(4)] == [1, 2, 1, 1]
    for m in (1, 2, 3):
        assert [i for i in range(32) if f[m]['build_ok'][0] >> i & 1] == [0, 6, 12, 13] + [*range(18, 23)] + [*range(24, 29)]
        for q in range(4):   # exactly the queen's own weapon and spell
            assert [w for w in QUEEN_WEAPON if f[m]['weapon_ok'][q] >> (w - 0x22) & 1] == [QUEEN_WEAPON[q]]
            assert f[m]['magic_ok'][q] == 0x37F | 0x1000 << q
    assert f[2]['weapon_ok'] == f[3]['weapon_ok'] and f[2]['researched'] == f[3]['researched'] == (0,) * 4
    assert allowance_stores(exe, 'frei_quick') == {0x22: 0, 0x2E: 0, 0x2F: 2, 0x24: 2, 0x25: 1, 0x26: 1}

    sets = start_sets(exe, plateaus)
    assert all(len(s) == 1 for s in sets.values()), {k: len(s) for k, s in sets.items()}   # the draw never changes counts
    count = {k: weapons(next(iter(s))) for k, s in sets.items()}
    want = {0: ([6, 6, 6], [6, 4, 3]), 1: ([6, 6, 6], [6, 4, 3]), 2: ([1, 2, 3], [1, 1, 1]), 3: ([1, 2, 3], [1, 1, 1])}
    for m, (human, cpu) in want.items():
        assert [count[m, e, False] for e in (1, 2, 3)] == human, (m, count)
        assert [count[m, e, True] for e in (1, 2, 3)] == cpu, (m, count)
    farms = [dict(next(iter(sets[m, 1, False])))[0x12] for m in range(4)]
    assert farms == [8, 8, 6, 3], farms
    # preset choice of Frei: mode = [obj+0xb0] + 2 when [obj+0x10] == 4 (0x465d00..0x465d17)
    assert exe[0x65D00:0x65D18].hex() == '8b0db4dc52008b411083f80475098b81b000000083c002c3'
    print('selfcheck ok: 4 records, 20 plateaus, 24 start sets; weapons human/CPU', want, 'farms', farms)


def main(argv):
    root = argv[argv.index('--root') + 1] if '--root' in argv else os.path.normpath(os.path.join(HERE, '..'))
    (selfcheck if '--selfcheck' in argv else report)(root)
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
