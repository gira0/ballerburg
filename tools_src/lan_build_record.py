#!/usr/bin/env python3
"""Check what the LAN build record carries at record +0x12, the later gate word of a build slot (P8.3ie).

Usage: python3 -I tools_src/lan_build_record.py [--selfcheck] [EXE]

Prints, per object type, the build time (int16 table 0x535090, unit 16 ticks), the word the sender writes
(build time << 4, 0x49bb5f..0x49bb6b) and the durability a cell reaches when that many build ticks have run
(per-tick handler 0x408570). --selfcheck decodes the instructions the claim rests on, checks that every
store to the turn-buffer cursor 0x221d3a0 is a known one, and runs the build of each type to its end.
Reads the local EXE only; no game bytes are embedded.
"""
import os
import struct
import sys

BASE = 0x400000
BUILD_TIME = 0x535090
FULL = 0x53516C
CELL_TYPES = 0x22  # sender: cmp edi,0x22 at 0x49b8e5; below it the record kind is 0 (castle cell)
ALL_TYPES = 0x36
CURSOR = 0x221D3A0

# Stores to the turn-buffer cursor: init (2), flush reset, append of a client's record, and the record writers.
BUFFER_ADMIN = {0x49B6A5, 0x49B6D5, 0x49D4C7, 0x49A670}
RECORD_WRITERS = {0x49B9B8, 0x49BBFB, 0x49C005, 0x49C0B5, 0x49C1D3, 0x49C295, 0x49C33D, 0x49C3F8, 0x49C612,
                  0x49C707, 0x49C80D}


class Image:
    def __init__(self, path):
        with open(path, "rb") as handle:
            self.data = handle.read()
        pe = struct.unpack_from("<I", self.data, 0x3C)[0]
        count = struct.unpack_from("<H", self.data, pe + 6)[0]
        table = pe + 24 + struct.unpack_from("<H", self.data, pe + 20)[0]
        self.sections = [struct.unpack_from("<IIII", self.data, table + 40 * i + 8) for i in range(count)]

    def offset(self, va):
        rva = va - BASE
        for vsize, vaddr, rawsize, rawptr in self.sections:
            if vaddr <= rva < vaddr + min(vsize or rawsize, rawsize):
                return rawptr + rva - vaddr
        raise ValueError("VA not in the file: %#x" % va)

    def read(self, fmt, va):
        return struct.unpack_from("<" + fmt, self.data, self.offset(va))[0]

    def raw(self, va, size):
        off = self.offset(va)
        return self.data[off:off + size]


def cursor_stores(image):
    """Addresses of all `mov [0x221d3a0], reg` (opcodes A3 and 89 /r with a disp32 operand) in the image."""
    needle = struct.pack("<I", CURSOR)
    found = set()
    for _, vaddr, rawsize, rawptr in image.sections:
        pos = image.data.find(needle, rawptr, rawptr + rawsize)
        while pos >= 0:
            va = BASE + vaddr + pos - rawptr
            if image.data[pos - 2] == 0x89 and image.data[pos - 1] & 0xC7 == 0x05:
                found.add(va - 2)
            elif image.data[pos - 1] == 0xA3:
                found.add(va - 1)
            pos = image.data.find(needle, pos + 1, rawptr + rawsize)
    return found


def finished_durability(ticks, full):
    """Durability after `ticks` runs of 0x408570 on a cell that 0x408100 created with gate word `ticks`."""
    if ticks == 0:
        return full
    reload = ticks // full - 1
    durability, countdown = 0, reload
    for _ in range(ticks):
        if countdown > 0:
            countdown -= 1
        else:
            countdown = reload
            durability += 1
    return durability


def selfcheck(image, rows):
    # Sender 0x49b8d0: cx = [edi*2 + table]; shl cx,4; mov [edx+0x12],cx
    assert image.raw(0x49BB5F, 4).hex() == "668b0c7d" and image.read("I", 0x49BB63) == BUILD_TIME
    assert image.raw(0x49BB67, 4).hex() == "66c1e104"
    assert image.raw(0x49BB6B, 4).hex() == "66894a12"
    # Record kind 0 for types below 0x22, else 1
    assert image.raw(0x49B8E5, 3).hex() == "83ff22"
    assert image.raw(0x49BA70, 4).hex() == "c6420400" and image.raw(0x49BAD6, 4).hex() == "c6420401"
    # Only caller: 0x40680e
    assert 0x40680E + 5 + image.read("i", 0x40680F) == 0x49B8D0
    # The local queue writer uses the same table (corrects P8.3ib)
    assert image.raw(0x406AA5, 4).hex() == "668b3475" and image.read("I", 0x406AA9) == BUILD_TIME
    # Loader: kinds 0 and 1 share the build branch; end stamp = start + movsx [esi+0xa]
    assert image.read("I", 0x49D3EC) == image.read("I", 0x49D3F0) == 0x49CC82
    assert image.raw(0x49CD9B, 4).hex() == image.raw(0x49CE16, 4).hex() == "0fbf560a"
    # Per-tick handler reloads its countdown from the same two tables
    assert image.read("I", 0x4085F5) == BUILD_TIME and image.read("I", 0x4085FB) == FULL
    assert cursor_stores(image) == BUFFER_ADMIN | RECORD_WRITERS
    assert len(rows) == ALL_TYPES
    cells = rows[:CELL_TYPES]
    assert [t for t, _, word, _, _ in cells if word == 0] == [0x0F, 0x10, 0x1E, 0x1F, 0x20, 0x21]
    assert [t for t, _, word, _, _ in rows[CELL_TYPES:] if word] == [0x35]
    assert max(word for _, _, word, _, _ in rows) == 1440
    assert all(done == full for _, _, _, full, done in cells)
    print("selfcheck OK: %d types, %d timed cell types, %d cursor stores" % (
        len(rows), sum(1 for row in cells if row[2]), len(BUFFER_ADMIN | RECORD_WRITERS)))


def main(argv):
    paths = [a for a in argv if a != "--selfcheck"]
    here = os.path.dirname(os.path.abspath(__file__))
    image = Image(paths[0] if paths else os.path.join(here, "..", "extracted", "exe", "Ballerburg.exe"))
    rows = []
    for t in range(ALL_TYPES):
        time = image.read("h", BUILD_TIME + 2 * t)
        if t < CELL_TYPES:
            full = image.read("B", FULL + t)
            rows.append((t, time, time << 4, full, finished_durability(time << 4, full)))
        else:
            rows.append((t, time, time << 4, None, None))
    for t, time, word, full, done in rows:
        cell = "" if full is None else " full=%3d finished=%3d" % (full, done)
        print("type=0x%02x time=%2d word=%4d%s" % (t, time, word, cell))
    if "--selfcheck" in argv:
        selfcheck(image, rows)


if __name__ == "__main__":
    main(sys.argv[1:])
