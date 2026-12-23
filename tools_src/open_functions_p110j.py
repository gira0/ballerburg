#!/usr/bin/env python3
"""Static references and LAN record layouts for the 28 open functions of P1.10c (P1.10j).

For each function: every direct call/jmp (E8/E9 rel32) that lands on it and every absolute dword that
holds its address. For the six LAN order writers: op byte, record size and packet length, compared with
the step the receiver FUN_0049CBD0 uses for the same op. Also checks the spell jump tables, the triangle
fan of the view footprint and the references to the settings object at 0x22198e8.

Reads the local EXE only and needs objdump. Prints addresses and sizes, no game bytes.

Usage:
  python3 -I tools_src/open_functions_p110j.py [extracted/exe/Ballerburg.exe]
  python3 -I tools_src/open_functions_p110j.py --selfcheck
"""
import argparse
import os
import re
import struct
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_EXE = os.path.join(ROOT, "extracted", "exe", "Ballerburg.exe")

# Function -> expected direct call/jmp sites and absolute references.
EXPECTED = {
    0x402F30: [0x4084C4, 0x408B09, 0x408E5D, 0x409812, 0x414748, 0x414A4B],
    0x4077D0: [0x40600B, 0x40629E],
    0x40CBA0: [0x40CD7E, 0x40CD93, 0x40CDA4],
    0x418D50: [0x40C59D],
    0x41F9D0: [0x4154B1],
    0x4204E0: [0x41FA60, 0x41FAF1],
    0x421380: [0x41577F],
    0x423F10: [0x414BA5],
    0x42F710: [0x42F03A, 0x42F0A0, 0x42F0F5, 0x42F11E, 0x42F1B0, 0x42F20B, 0x42F253, 0x42FDEC, 0x42FE46, 0x42FE9C],
    0x42FD90: [0x42FA64],
    0x430370: [0x430360],
    0x4303B0: [0x4303A0],
    0x43F020: [0x40A40E],
    0x449540: [0x40B7FA],
    0x472C10: [0x49D536],
    0x4861F0: [0x412B81, 0x412BE8, 0x45CEBA, 0x486AA5, 0x49905B, 0x4990BB],
    0x4863A0: [0x40F98A, 0x45C504, 0x45CE8A, 0x45E0D4, 0x486A05],
    0x4986D0: [0x49329B],
    0x499A40: [0x499A30],
    0x499AC0: [0x499A45],
    0x49C080: [0x4074C2],
    0x49C270: [0x407399],
    0x49C310: [0x407438],
    0x49C3C0: [0x406C5D],
    0x49C5E0: [0x4070DA],
    0x49C7E0: [0x4075B2],
    0x49ED50: [0x49EDB5],
    0x49EDB0: [0x49EDA0],
}
# Writer start -> (end, op, record size).
WRITERS = {
    0x49C080: (0x49C1A0, 0x2, 0x10),
    0x49C270: (0x49C310, 0xB, 0x10),
    0x49C310: (0x49C3C0, 0xC, 0x0C),
    0x49C3C0: (0x49C5E0, 0xA, 0x1C),
    0x49C5E0: (0x49C6D0, 0x4, 0x10),
    0x49C7E0: (0x49C890, 0x5, 0x0C),
}
PACKET_HEADER = 0x0C
LOADER_SWITCH, LOADER_END = 0x49D3EC, 0x49D3E8
SPELL_EFFECT, SPELL_END, SPELL_FIRST = 0x40BAB8, 0x40CA18, 0x6E
FAN = 0x5189AC
FOOTPRINT = 0x47F2D0
SETTINGS, SETTINGS_POINTER = 0x22198E8, 0x52DCB4


class Exe:
    def __init__(self, path):
        self.path = path
        with open(path, "rb") as fh:
            self.data = fh.read()
        pe = struct.unpack_from("<I", self.data, 0x3C)[0]
        count = struct.unpack_from("<H", self.data, pe + 6)[0]
        table = pe + 24 + struct.unpack_from("<H", self.data, pe + 20)[0]
        self.base = struct.unpack_from("<I", self.data, pe + 24 + 28)[0]
        self.sections = []
        for i in range(count):
            name = self.data[table + 40 * i:table + 40 * i + 8].rstrip(b"\0").decode()
            _, rva, raw_size, raw = struct.unpack_from("<IIII", self.data, table + 40 * i + 8)
            self.sections.append((name, self.base + rva, raw_size, raw))

    def dwords(self, va, count):
        for _, start, size, raw in self.sections:
            if start <= va < start + size:
                return struct.unpack_from("<%dI" % count, self.data, va - start + raw)
        raise ValueError("address 0x%x is not in the file" % va)

    def branches(self, targets):
        """Direct E8/E9 rel32 sites in .text that land on a target."""
        found = {t: [] for t in targets}
        for name, start, size, raw in self.sections:
            if name != ".text":
                continue
            for match in re.finditer(rb"[\xe8\xe9]", self.data[raw:raw + size - 4]):
                va = start + match.start()
                rel = struct.unpack_from("<i", self.data, raw + match.start() + 1)[0]
                target = (va + 5 + rel) & 0xFFFFFFFF
                if target in found:
                    found[target].append(va)
        return found

    def absolute(self, value):
        """Addresses of every dword (any alignment) equal to value."""
        hits, needle = [], struct.pack("<I", value)
        for _, start, size, raw in self.sections:
            block = self.data[raw:raw + size]
            pos = block.find(needle)
            while pos >= 0:
                hits.append(start + pos)
                pos = block.find(needle, pos + 1)
        return hits

    def disassemble(self, start, end):
        out = subprocess.run(
            ["objdump", "-d", "-M", "intel", "--no-show-raw-insn", f"--start-address={start:#x}",
             f"--stop-address={end:#x}", self.path], check=True, capture_output=True, text=True).stdout
        rows = re.findall(r"^ +([0-9a-f]+):\t(.*?)\s*$", out, re.M)
        return [(int(a, 16), re.sub(r"\s+", " ", ins)) for a, ins in rows]


def writer_layout(exe, start, end):
    """(ops written, packet lengths passed to the send wrapper, immediates) of one writer."""
    code = [ins for _, ins in exe.disassemble(start, end)]
    text = "\n".join(code)
    imm = {int(x, 16) for x in re.findall(r"(?:add|mov|push) (?:e.., ?)?0x([0-9a-f]+)$", text, re.M)}
    ops, low = set(), {}
    for ins in code:
        loaded = re.fullmatch(r"mov (e?[abcd])(?:x|l),0x([0-9a-f]+)", ins)
        stored = re.fullmatch(r"mov BYTE PTR \[e..(?:\+eiz\*1)?\+0x4\],(?:0x([0-9a-f]+)|([abcd])l)", ins)
        if loaded:
            low[loaded.group(1)[-1]] = int(loaded.group(2), 16) & 0xFF
        elif stored and stored.group(1):
            ops.add(int(stored.group(1), 16))
        elif stored:
            ops.add(low.get(stored.group(2)))
    lengths = {int(x, 16) for x in re.findall(r"DWORD PTR \[esp\+0xc\],0x([0-9a-f]+)$", text, re.M)}
    if not lengths:
        pushes = re.findall(r"push 0x([0-9a-f]+)\npush e..\npush 0x0\ncall 0x49b580", text)
        lengths = {int(x, 16) for x in pushes}
    return ops, lengths, imm


def loader_steps(exe):
    """op -> set of `add ebp, n` steps in the receiver's case body (op 10 has one per kind)."""
    targets = exe.dwords(LOADER_SWITCH, 13)
    code = exe.disassemble(0x49CBD0, LOADER_END)
    steps = {}
    for op, target in enumerate(targets):
        later = [int(m.group(1), 16) for va, ins in code if va >= target
                 for m in [re.fullmatch(r"add ebp,0x([0-9a-f]+)", ins)] if m]
        steps[op] = set(later[:2] if op == 10 else later[:1])
    return steps


def collect(exe):
    refs = exe.branches(list(EXPECTED) + [FOOTPRINT])
    refs = {t: sorted(sites + exe.absolute(t)) for t, sites in refs.items()}
    writers = {w: writer_layout(exe, w, end) for w, (end, _, _) in WRITERS.items()}
    return refs, writers, loader_steps(exe)


def selfcheck(exe):
    refs, writers, steps = collect(exe)
    assert len(EXPECTED) == 28
    for target, sites in EXPECTED.items():
        assert refs[target] == sorted(sites), (hex(target), [hex(s) for s in refs[target]])
    for start, (_, op, size) in WRITERS.items():
        ops, lengths, imm = writers[start]
        assert ops == {op}, (hex(start), ops)
        assert size in imm, (hex(start), sorted(imm))
        assert lengths == {PACKET_HEADER + size}, (hex(start), lengths)
        assert size in steps[op], (hex(start), steps[op])
    effect, end = exe.dwords(SPELL_EFFECT, 16), exe.dwords(SPELL_END, 16)
    assert end[0x72 - SPELL_FIRST] <= 0x40C59D < end[0x76 - SPELL_FIRST]
    assert effect[0x7C - SPELL_FIRST] <= 0x40B7FA < effect[0x7D - SPELL_FIRST]
    assert exe.dwords(FAN, 12) == (1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1, 0)
    assert refs[FOOTPRINT] == []
    # Six code sites plus the pointer 0x52dcb4 through which the menus reach the object.
    assert len(exe.absolute(SETTINGS)) == 7 and exe.dwords(SETTINGS_POINTER, 1) == (SETTINGS,)
    chat = dict(exe.disassemble(0x469506, 0x469524))
    assert chat[0x46950C] == "mov eax,DWORD PTR [ecx+0xdc]" and chat[0x46951C] == "call 0x49d710"
    print("selfcheck ok: 28 functions, 6 LAN writers match the receiver, view footprint 0x47f2d0 has no reference")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("exe", nargs="?", default=DEFAULT_EXE)
    ap.add_argument("--selfcheck", action="store_true")
    args = ap.parse_args()
    exe = Exe(args.exe)
    if args.selfcheck:
        selfcheck(exe)
        return 0
    refs, writers, steps = collect(exe)
    for target, sites in sorted(refs.items()):
        print(f"{target:#x} <- {' '.join(hex(s) for s in sites) or 'no reference'}")
    for start, (_, op, size) in WRITERS.items():
        print(f"writer {start:#x}: op {op:#x} record {size:#x} packet {sorted(map(hex, writers[start][1]))} "
              f"receiver step {sorted(map(hex, steps[op]))}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
