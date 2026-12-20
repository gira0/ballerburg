#!/usr/bin/env python3
"""Map the load-time model-handle array of Ballerburg.exe (P4.5g).

The array starts at 0x221eb50 (stride 4). At load time each slot is written by
    push <imm32 = address of a .7do/.6do name string>
    call 0x4a1a00            ; loader, returns the handle in eax
    mov  ds:<slot>, eax
The name stored in a slot is the push that precedes the call which produced eax,
i.e. the most recent push before the most recent call before the store.
Index i = (slot - 0x221eb50) / 4.

Usage: python3 -I tools_src/handle_table.py [path/to/Ballerburg.exe] [--selfcheck]
Needs objdump (binutils). Prints "index slot name store_address" lines (game strings
are asset names only; nothing from the binary is written to disk).
"""
import re
import struct
import subprocess
import sys

BASE = 0x221EB50
LOADER = 0x4A1A00
DEFAULT = "extracted/exe/Ballerburg.exe"


def disassemble(path):
    return subprocess.run(
        ["objdump", "-d", "-M", "intel", "--no-show-raw-insn", path],
        check=True, capture_output=True, text=True).stdout


def pe_sections(data):
    pe = struct.unpack_from("<I", data, 0x3C)[0]
    nsec = struct.unpack_from("<H", data, pe + 6)[0]
    optsz = struct.unpack_from("<H", data, pe + 20)[0]
    secs = []
    for i in range(nsec):
        o = pe + 24 + optsz + i * 40
        vs, va, rs, rp = struct.unpack_from("<IIII", data, o + 8)
        secs.append((va, vs, rp, rs))
    return secs


def cstring(data, secs, va):
    for v, sz, rp, rs in secs:
        if v <= va - 0x400000 < v + max(sz, rs):
            o = rp + (va - 0x400000 - v)
            return data[o:data.index(b"\0", o)].decode("latin1")
    return None


def slots(path):
    data = open(path, "rb").read()
    secs = pe_sections(data)
    last_push = None
    last_call_arg = None
    out = {}
    for ln in disassemble(path).split("\n"):
        m = re.match(r"\s*([0-9a-f]+):\s+(?:[0-9a-f]{2} )*\s*(.*)$", ln)
        if not m:
            continue
        addr, ins = int(m.group(1), 16), m.group(2).strip()
        p = re.match(r"push\s+0x([0-9a-f]+)$", ins)
        if p:
            last_push = int(p.group(1), 16)
            continue
        if ins.startswith("call") and ("0x%x" % LOADER) in ins:
            last_call_arg = last_push
            continue
        st = re.match(r"mov\s+ds:0x(221[0-9a-f]{4}),eax$", ins)
        if st:
            slot = int(st.group(1), 16)
            if BASE <= slot < 0x221F000:
                name = cstring(data, secs, last_call_arg) if last_call_arg else None
                out[slot] = (name, addr)
    return out


def main(argv):
    selfcheck = "--selfcheck" in argv
    args = [a for a in argv if not a.startswith("--")]
    path = args[0] if args else DEFAULT
    table = slots(path)
    if selfcheck:
        # Numbers reported in notes/P4.5g-handle-table-index.md.
        # 236 slots are written by the loader call; indices 14, 23, 30..33 etc. have no such store.
        assert len(table) == 236, len(table)
        assert all((s - BASE) % 4 == 0 for s in table)
        idx = sorted((s - BASE) // 4 for s in table)
        assert idx[0] == 0 and idx[-1] == 286, (idx[0], idx[-1])
        assert 14 not in idx and 23 not in idx and 264 in idx
        assert table[0x221EF00][0] == "objects/Buildings/Palast_z1.7do", table[0x221EF00]
        assert table[0x221EF70][0] == "objects/Buildings/Palast_Ruine.7do"
        assert (0x221EF00 - BASE) // 4 == 236
        assert table[0x221EFAC][0] == "objects/Buildings/Pulverfabrik_Ruine.7do"
        print("selfcheck ok: 236 stored slots (indices 0..286), index 236 = Palast_z1, 264 = Palast_Ruine")
        return 0
    for slot in sorted(table):
        name, addr = table[slot]
        print("%d 0x%x %s 0x%x" % ((slot - BASE) // 4, slot, name, addr))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
