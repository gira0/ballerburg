#!/usr/bin/env python3
"""Prove that the EXE's cpr_* readers have no caller, direct or indirect (P2.11da).

The two readers belong to a point-list class; both use a small file class that wraps the
cpr_* imports. This tool lists every reference from outside into that code ("islands"):

  * rel32 call/jmp/jcc and rel8 jumps at every byte offset of .text (no disassembler, so
    nothing can be missed by a wrong instruction boundary; false hits are possible),
  * every dword at every byte offset of the whole mapped image (tables, vtables, immediates).

An indirect call needs the target address from somewhere: with no such dword in the image
there is no table, vtable slot, callback argument or stored pointer that can hold it.

Usage:
  python3 -I tools_src/cpr_reader_callers.py extracted/exe/Ballerburg.exe
  python3 -I tools_src/cpr_reader_callers.py --selfcheck      # Ballerburg.exe and Spawn.exe

Pure stdlib. Prints addresses only, no game bytes.
"""
import os
import re
import struct
import sys

# Ballerburg.exe addresses. Spawn.exe has the same code; everything after 0x40e900 is 0x10 lower.
FILE_CLASS = (0x401000, 0x40135E)     # file class over the cpr_* imports, vtable 0x4ed9bc
POINT_CLASS = (0x4A95C0, 0x4A9B26)    # point-list class, vtable 0x4ee208
POINT_USERS = (0x4A9BF0, 0x4A9CC2)    # two methods that take a point list as argument
ENTRIES = {
    0x4A95C0: "point list: constructor",
    0x4A9640: "point list: random point",
    0x4A9680: "point list: read LWOB file (cpr reader 1)",
    0x4A98C0: "point list: read own format (cpr reader 2)",
    0x4A9990: "point list: write own format",
    0x4A9A60: "point list: get array and count",
    0x4A9BF0: "point list user 1",
    0x4A9C60: "point list user 2",
}
CPR_IMPORTS = (b"cpr_OpenFile", b"cpr_CloseFile", b"cpr_ReadFromFile", b"cpr_SeekFile",
               b"cpr_GetFileLength")


class Image:
    def __init__(self, path):
        raw = open(path, "rb").read()
        pe = struct.unpack_from("<I", raw, 0x3C)[0]
        if raw[pe:pe + 4] != b"PE\0\0":
            raise ValueError("not a PE file: " + path)
        nsec, opt_size = struct.unpack_from("<H12xH", raw, pe + 6)
        opt = pe + 24
        self.base, = struct.unpack_from("<I", raw, opt + 28)
        self.import_rva, = struct.unpack_from("<I", raw, opt + 104)
        size, = struct.unpack_from("<I", raw, opt + 56)
        mem = bytearray(size)
        for i in range(nsec):
            name, vsize, va, rsize, rptr = struct.unpack_from("<8s4I", raw, opt + opt_size + 40 * i)
            mem[va:va + rsize] = raw[rptr:rptr + rsize]
            if name.rstrip(b"\0") == b".text":
                self.text = (va, va + vsize)
        self.mem = bytes(mem[:size])

    def dword(self, va):
        return struct.unpack_from("<I", self.mem, va - self.base)[0]

    def cstr(self, rva):
        return self.mem[rva:self.mem.index(b"\0", rva)]

    def branches(self):
        """Yield (site, target) for every byte offset of .text that could start a direct branch."""
        m, base = self.mem, self.base
        for i in range(self.text[0], self.text[1]):
            b = m[i]
            if b in (0xE8, 0xE9):
                yield i + base, (i + 5 + struct.unpack_from("<i", m, i + 1)[0] + base) & 0xFFFFFFFF
            elif b == 0x0F and 0x80 <= m[i + 1] <= 0x8F:
                yield i + base, (i + 6 + struct.unpack_from("<i", m, i + 2)[0] + base) & 0xFFFFFFFF
            elif b == 0xEB or 0x70 <= b <= 0x7F or 0xE0 <= b <= 0xE3:
                yield i + base, i + 2 + struct.unpack_from("b", m, i + 1)[0] + base

    def dwords_in(self, lo, hi):
        """Yield (site, value) for every dword (any alignment) with lo <= value < hi."""
        if (hi - 1) >> 16 != lo >> 16:
            raise ValueError("range crosses a 64 KiB boundary")
        for hit in re.finditer(b"(?=" + re.escape(struct.pack("<H", lo >> 16)) + b")", self.mem):
            at = hit.start() - 2
            if at >= 0:
                value, = struct.unpack_from("<I", self.mem, at)
                if lo <= value < hi:
                    yield at + self.base, value

    def import_slots(self):
        out, d = {}, self.import_rva
        while struct.unpack_from("<I", self.mem, d + 12)[0]:
            names, slots = struct.unpack_from("<I12xI", self.mem, d)
            k = 0
            while True:
                ref, = struct.unpack_from("<I", self.mem, (names or slots) + 4 * k)
                if not ref:
                    break
                if not ref >> 31:
                    out[self.cstr(ref + 2)] = self.base + slots + 4 * k
                k += 1
            d += 20
        return out


def analyse(img, delta):
    """delta: shift of the code after 0x40e900 (0 in Ballerburg.exe, -0x10 in Spawn.exe)."""
    islands = [FILE_CLASS] + [(a + delta, b + delta) for a, b in (POINT_CLASS, POINT_USERS)]
    inside = lambda va: any(a <= va < b for a, b in islands)
    entries = {a + delta: n for a, n in ENTRIES.items()}
    branches = list(img.branches())
    result = {"entries": {a: [s for s, t in branches if t == a] for a in entries}, "names": entries}
    for a in entries:
        result["entries"][a] += [s for s, _ in img.dwords_in(a, a + 1)]
    result["outside"] = sorted(
        [(s, t, "branch") for s, t in branches if inside(t) and not inside(s)]
        + [(s, v, "dword") for a, b in islands for s, v in img.dwords_in(a, b) if not inside(s)])
    slots = img.import_slots()
    result["cpr"] = {}
    for name in CPR_IMPORTS:
        used = [s - 2 for s, _ in img.dwords_in(slots[name], slots[name] + 1)]
        # each slot is used by one `jmp [slot]` stub; the callers are the calls to that stub
        calls = [s for s, t in branches if t in used and img.mem[s - img.base] == 0xE8]
        result["cpr"][name.decode()] = (used, calls)
    return result


def report(result):
    print("references to the entries (branch or dword, whole image):")
    for a, sites in result["entries"].items():
        print("  0x%x %-45s %s" % (a, result["names"][a], " ".join(map(hex, sites)) or "none"))
    print("references into the islands from outside:")
    for s, t, kind in result["outside"]:
        print("  0x%x -> 0x%x %s" % (s, t, kind))
    print("cpr_* imports: stub, callers of the stub:")
    for name, (stubs, callers) in result["cpr"].items():
        print("  %-18s %s  %s" % (name, " ".join(map(hex, stubs)), " ".join(map(hex, callers))))


def selfcheck():
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extracted", "exe")
    for name, delta in (("Ballerburg.exe", 0), ("Spawn.exe", -0x10)):
        img = Image(os.path.join(root, name))
        r = analyse(img, delta)
        uncalled = {a for a, sites in r["entries"].items() if not sites}
        getter = 0x4A9A60 + delta
        assert uncalled == set(r["entries"]) - {getter}, name
        assert r["entries"][getter] == [0x4A9C03 + delta, 0x4A9C73 + delta], name
        for stubs, callers in r["cpr"].values():
            assert len(stubs) == 1 and callers, name
            assert all(FILE_CLASS[0] <= c < FILE_CLASS[1] for c in callers), name
        assert sum(len(c) for _, c in r["cpr"].values()) == 7, name
        # the scanner does find references where they exist (control: a function with callers)
        assert 0x4A985A + delta in [s for s, t in img.branches() if t == 0x4A9A90 + delta], name
        outside = {(s, t) for s, t, _ in r["outside"]}
        if delta == 0:
            assert outside == {
                (0x439487, 0x401024), (0x4DF69D, 0x4A96E8), (0x53BAA5, 0x4012F4),  # accidental
                (0x4A9BE3, 0x4A9C33),                         # accidental (inside an immediate)
                (0x4EB453, 0x401070), (0x4EB473, 0x401070),   # unwind thunks of the two readers
                (0x4ED9BC, 0x401030), (0x4EE208, 0x4A95E0),   # the two vtables, slot 0
            }, sorted(map(lambda p: tuple(map(hex, p)), outside))
        print("%s: 7 of 8 entries without any reference, %d outside references, 7 cpr_* call sites" %
              (name, len(outside)))
    print("selfcheck ok")


if __name__ == "__main__":
    if "--selfcheck" in sys.argv:
        selfcheck()
    elif len(sys.argv) == 2:
        report(analyse(Image(sys.argv[1]), -0x10 if "spawn" in sys.argv[1].lower() else 0))
    else:
        sys.exit(__doc__)
