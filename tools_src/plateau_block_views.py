# Proves that every direct reference to the 4 KB block at 0x2398720 is a dword access and that its three
# uses (plateau lists, exposure flags, round-end statistics) run one after the other (P1.14gce).
# Stdlib only, no REA. Reads the local EXEs, prints addresses only.
#
# Usage:
#   python3 -I tools_src/plateau_block_views.py [--root <repo root>]
#   python3 -I tools_src/plateau_block_views.py --selfcheck
import os
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from selector_index_range import read_va  # noqa: E402

BLOCK = 0x2398720
BLOCK_END = 0x2399720  # four 1 KB parts, one per player

# Instruction address in Ballerburg.exe: (opcode bytes before the address operand, meaning, use)
REFS = {
    0x40DC31: ('bf', 'mov edi, block (file read, 0x400 bytes per player)', 'lists'),
    0x428362: ('c70495', 'mov dword [edx*4+block], 0', 'flags'),
    0x428372: ('c70485', 'mov dword [eax*4+block], 1', 'flags'),
    0x42841B: ('c745fc', 'local pointer = block (statistics writer)', 'stats'),
    0x42845E: ('c78482', 'mov dword [edx+eax*4+block], 0 (clear 4 x 0x100)', 'stats'),
    0x4290EB: ('c745fc', 'local pointer = block (records and medals)', 'stats'),
    0x4543D6: ('8b0c85', 'mov ecx, dword [eax*4+block] (building)', 'flags'),
    0x454522: ('8b0c85', 'mov ecx, dword [eax*4+block] (weapon)', 'flags'),
    0x480CF8: ('b9', 'mov ecx, block (placement loop)', 'lists'),
    0x480EC9: ('8dba', 'lea edi, [edx+block] (list decoder)', 'lists'),
    0x4934CE: ('c745fc', 'local pointer = block (result screen)', 'stats'),
    0x49A4E7: ('bf', 'mov edi, block (LAN client: message to block)', 'lists'),
    0x49CA0E: ('be', 'mov esi, block (LAN host: block to message)', 'lists'),
    0x49DA5E: ('b9', 'mov ecx, block (empty lists)', 'lists'),
}
# Values in the block's range that are parts of other instructions: a jump offset plus the next opcode.
FALSE_HITS = {0x4848FF: 0x2398D0F, 0x4C6175: 0x2398F0F}
SPAWN_SHIFTS = (0xF, 0x10)  # Spawn.exe has the same code this much lower

# Direct calls: site -> target. Sites in FUN_0040d413 are in program order.
MAIN_CALLS = [
    (0x40DBE1, 0x49D9F0, 'empty the lists'),
    (0x40DCA0, 0x480E50, 'decode the lists'),
    (0x40DD0C, 0x49C9F0, 'LAN host sends the lists'),
    (0x40DD18, 0x49CAB0, 'LAN client waits for the lists'),
    (0x40DF72, 0x436330, 'level setup, places the lists'),
    (0x40DFEB, 0x414010, 'first game tick'),
    (0x40E252, 0x414010, 'game tick in the round loop'),
    (0x40E6C1, 0x4283B0, 'statistics overwrite the block'),
    (0x40E6C6, 0x4290B0, 'records and medals'),
    (0x40E712, 0x438AE0, 'result screen'),
]
OTHER_CALLS = [
    (0x437CA7, 0x480A40), (0x415041, 0x4275E0), (0x427D98, 0x427E80), (0x427DEE, 0x427E80),
    (0x453A5D, 0x453F90), (0x4549F1, 0x453F90), (0x458094, 0x453F90), (0x438B49, 0x4934C0),
]
# Functions of the lists and statistics uses with every direct call site they have.
ONLY_CALLERS = {
    0x480E50: [0x40DCA0], 0x480A40: [0x437CA7], 0x436330: [0x40DF72], 0x49C9F0: [0x40DD0C],
    0x414010: [0x40DFEB, 0x40E252], 0x4275E0: [0x415041], 0x427E80: [0x427D98, 0x427DEE],
    0x453F90: [0x453A5D, 0x4549F1, 0x458094], 0x4283B0: [0x40E6C1], 0x4290B0: [0x40E6C6],
    0x438AE0: [0x40E712], 0x4934C0: [0x438B49], 0x49D9F0: [0x40DBE1, 0x49C89D],
}


def text_section(exe):
    pe = struct.unpack_from('<I', exe, 0x3C)[0]
    count = struct.unpack_from('<H', exe, pe + 6)[0]
    table = pe + 24 + struct.unpack_from('<H', exe, pe + 20)[0]
    base = struct.unpack_from('<I', exe, pe + 24 + 28)[0]
    for i in range(count):
        name, vsize, rva, rsize, raw = struct.unpack_from('<8sIIII', exe, table + 40 * i)
        if name.rstrip(b'\0') == b'.text':
            return base + rva, exe[raw:raw + min(vsize, rsize)]
    raise ValueError('no .text section')


def operand_hits(exe):
    """Every VA in .text whose 4 bytes, at any alignment, are an address inside the block."""
    base, text = text_section(exe)
    # All values in the range have 0x39 as third byte and 0x02 as fourth.
    hits, at = {}, text.find(b'\x39\x02')
    while at != -1:
        if at >= 2:
            value = struct.unpack_from('<I', text, at - 2)[0]
            if BLOCK <= value < BLOCK_END:
                hits[base + at - 2] = value
        at = text.find(b'\x39\x02', at + 1)
    return hits


def call_sites(exe, targets):
    base, text = text_section(exe)
    found = {t: [] for t in targets}
    at = text.find(b'\xe8')
    while at != -1 and at + 5 <= len(text):
        target = base + at + 5 + struct.unpack_from('<i', text, at + 1)[0]
        if target in found:
            found[target].append(base + at)
        at = text.find(b'\xe8', at + 1)
    return found


def check_refs(exe, hits):
    expected = dict(FALSE_HITS)
    for va, (opcode, _text, _use) in REFS.items():
        code = bytes.fromhex(opcode)
        assert read_va(exe, va, len(code)) == code, 'opcode at %#x' % va
        expected[va + len(code)] = BLOCK
    assert hits == expected, 'references differ: %s' % sorted(map(hex, set(hits) ^ set(expected)))


def check_calls(exe):
    for site, target in [c[:2] for c in MAIN_CALLS] + OTHER_CALLS:
        code = read_va(exe, site, 5)
        assert code[0] == 0xE8 and site + 5 + struct.unpack('<i', code[1:])[0] == target, 'call at %#x' % site
    assert [c[0] for c in MAIN_CALLS] == sorted(c[0] for c in MAIN_CALLS)
    assert call_sites(exe, ONLY_CALLERS) == ONLY_CALLERS


def check_spawn(ball_hits, spawn_hits):
    """Same references in the same order, each with the same value, moved by a known shift."""
    ball, spawn = sorted(ball_hits.items()), sorted(spawn_hits.items())
    assert len(ball) == len(spawn)
    for (a, value), (b, other) in zip(ball, spawn):
        assert value == other and a - b in SPAWN_SHIFTS, 'Spawn.exe differs at %#x' % a


def main(argv):
    root = os.path.normpath(os.path.join(HERE, '..'))
    if '--root' in argv:
        root = argv[argv.index('--root') + 1]
    exes = {}
    for name in ('Ballerburg.exe', 'Spawn.exe'):
        with open(os.path.join(root, 'extracted', 'exe', name), 'rb') as fh:
            exes[name] = fh.read()
    ball = exes['Ballerburg.exe']
    hits = operand_hits(ball)
    check_refs(ball, hits)
    check_calls(ball)
    check_spawn(hits, operand_hits(exes['Spawn.exe']))

    for va, (_opcode, text, use) in sorted(REFS.items()):
        print('%#x  %-5s  %s' % (va, use, text))
    print('order in FUN_0040d413:')
    for site, target, text in MAIN_CALLS:
        print('  %#x -> %#x  %s' % (site, target, text))
    uses = [r[2] for r in REFS.values()]
    counts = {u: uses.count(u) for u in ('lists', 'flags', 'stats')}
    print('references: %d %s, other hits: %d' % (len(REFS), counts, len(FALSE_HITS)))
    if '--selfcheck' in argv:
        assert len(REFS) == 14 and counts == {'lists': 6, 'flags': 4, 'stats': 4}
        print('selfcheck ok')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
