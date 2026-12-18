#!/usr/bin/env python3
"""Map object type ids to building model names from the loader (P4.6f).

The loader FUN_00431ae0 (0x431ae0) pushes each `objects/Buildings/<Name>...7do`
string, calls the Odin mesh loader wrapper 0x4a1a00, and stores the returned
handle at 0x221eb50 + 4*index. The reader at 0x431a03 takes index = object type
((node+8) & 0x7ff), so index = object type. The store that follows a call holds
the result of the call that consumed the most recent push before it.

The cost table 0x534f88 (int16 LE, index = type, see P4.6b) is read from the
local executable, so the Schatzkammer cost is printed from the same source.

Usage (run from the repo root, needs objdump and the local media):
  python3 -I tools_src/object_type_names.py [--exe PATH] [--json]
  python3 -I tools_src/object_type_names.py --selfcheck

Embeds no game bytes: it only prints names and numbers read at run time.
"""
import json
import os
import re
import struct
import subprocess
import sys

DEFAULT_EXE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extracted", "exe", "Ballerburg.exe")
LOADER_START, LOADER_END = 0x430000, 0x437000
HANDLE_TABLE = 0x221EB50
COST_TABLE = 0x534F88


class PE:
    def __init__(self, path):
        with open(path, "rb") as f:
            self.data = f.read()
        d = self.data
        pe = struct.unpack_from("<I", d, 0x3C)[0]
        nsec = struct.unpack_from("<H", d, pe + 6)[0]
        optsz = struct.unpack_from("<H", d, pe + 20)[0]
        self.base = struct.unpack_from("<I", d, pe + 24 + 28)[0]
        self.secs = []
        for i in range(nsec):
            o = pe + 24 + optsz + i * 40
            vsz, va, rsz, rptr = struct.unpack_from("<IIII", d, o + 8)
            self.secs.append((va, vsz, rptr, rsz))

    def file_off(self, va):
        rva = va - self.base
        for sva, vsz, rptr, rsz in self.secs:
            if sva <= rva < sva + max(vsz, rsz):
                return rptr + (rva - sva)
        raise ValueError("VA outside sections: 0x%x" % va)

    def cstr(self, va):
        off = self.file_off(va)
        return self.data[off:off + 200].split(b"\0")[0].decode("latin1", "replace")

    def int16(self, va):
        return struct.unpack_from("<h", self.data, self.file_off(va))[0]


def disassemble(exe):
    out = subprocess.run(
        ["objdump", "-d", "-M", "intel", "--start-address=0x%x" % LOADER_START,
         "--stop-address=0x%x" % LOADER_END, exe],
        capture_output=True, text=True, check=True).stdout
    ins = []
    for line in out.splitlines():
        m = re.match(r"\s*([0-9a-f]+):\t[0-9a-f ]+\t(.*)$", line)
        if m:
            ins.append((int(m.group(1), 16), m.group(2)))
    return ins


def building_slots(pe, ins):
    """Return {index: name} for Buildings models stored into the handle table."""
    slots = {}
    last_push = None
    pending = None
    for addr, text in ins:
        m = re.match(r"push\s+0x([0-9a-f]+)$", text)
        if m:
            v = int(m.group(1), 16)
            try:
                s = pe.cstr(v)
            except ValueError:
                s = ""
            # Only the push right before a call counts: any other string clears it.
            last_push = s if s.startswith("objects/Buildings/") else None
            continue
        if re.match(r"call\s+0x4a1a00$", text):
            pending = last_push
            continue
        m = re.match(r"mov\s+ds:0x([0-9a-f]+),eax$", text)
        if m and pending is not None:
            slot = int(m.group(1), 16)
            if HANDLE_TABLE <= slot < HANDLE_TABLE + 0x200 and (slot - HANDLE_TABLE) % 4 == 0:
                idx = (slot - HANDLE_TABLE) // 4
                slots[idx] = pending[len("objects/Buildings/"):]
            pending = None
    return slots


def build(exe):
    pe = PE(exe)
    names = building_slots(pe, disassemble(exe))
    rows = []
    for idx in sorted(names):
        cost = pe.int16(COST_TABLE + 2 * idx)
        rows.append({"type": idx, "model": names[idx], "cost": cost})
    return rows


def selfcheck(exe):
    rows = build(exe)
    by_type = {r["type"]: r for r in rows}
    # Entries stored by the loader for index 0..29 (14 and 23 have no store in this range).
    assert len(rows) == 28, "expected 28 Buildings slots, got %d" % len(rows)
    assert sorted(set(range(30)) - set(by_type)) == [14, 23], sorted(set(range(30)) - set(by_type))
    assert by_type[24]["model"].startswith("Schatzkammer"), by_type[24]
    assert by_type[24]["cost"] == 300, by_type[24]
    assert by_type[18]["model"].startswith("Bauernhaus"), by_type[18]
    assert by_type[17]["model"].startswith("Superwaffe"), by_type[17]
    assert by_type[25]["cost"] == 300 and by_type[25]["model"].startswith("Windmuehle")
    assert by_type[27]["cost"] == 900 and by_type[27]["model"].startswith("Magierturm")
    assert by_type[28]["cost"] == 700 and by_type[28]["model"].startswith("Statue")
    assert by_type[29]["cost"] == 2000 and by_type[29]["model"].startswith("Palast")
    print("selfcheck ok: %d slots; Schatzkammer type 24, cost %d" % (len(rows), by_type[24]["cost"]))


def main(argv):
    exe = DEFAULT_EXE
    if "--exe" in argv:
        exe = argv[argv.index("--exe") + 1]
    if "--selfcheck" in argv:
        selfcheck(exe)
        return 0
    rows = build(exe)
    if "--json" in argv:
        print(json.dumps(rows, indent=1))
    else:
        for r in rows:
            print("%2d  %-22s cost %d" % (r["type"], r["model"], r["cost"]))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
