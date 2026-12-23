#!/usr/bin/env python3
"""P8.4ae: the name table writer of both Archiver.dll builds, compared and run on the real archives.

Two builds are on the media: the root copy `extracted/Archiver.dll` (2002, UPX-packed) and the installer copy
`extracted/installer/app/archiver.dll` (2001, not packed). Each fills a 256-bucket name table from the units of an
ASCARON_ARCHIVE file and serves every open by name from it. This tool checks three things:

  1. Static: the vtable slots and calls that lead from the "append archive" step to the writer (both builds).
  2. Model: a Python model of the writer over Main.cpr and AutoData.cpr (inserted / skipped / replaced records).
  3. Emulation: the original writer and lookup code of each build runs in Unicorn on the same archives and on a small
     synthetic archive with the edge cases. Table contents must equal the model, and every name must look up its record.

Stubbed in the emulation: operator new (bump allocator), operator delete (no-op) and the GetFileSize wrapper.
Everything else is the DLL's own code. No Windows API is called.

Needs `upx` (root copy) and the Python package `unicorn` (step 3). Missing ones are reported as SKIPPED.
Prints names of builds, addresses and counts only. No game bytes are written.

Usage (run with -I; media in extracted/):
  python3 -I tools_src/archiver_table_writer.py [--selfcheck]
"""
import hashlib
import os
import shutil
import struct
import subprocess
import sys
import tempfile

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'extracted')
BASE = 0x10000000
FIRST_UNIT = 0x20
MAGIC = b'ASCARON_ARCHIVE V0.9'.ljust(FIRST_UNIT, b'\0')
NO_OFF = 0xFFFFFFFF

# buckets / count: offsets inside the table. vtable: single-archive class. calls: (call site, target).
BUILDS = {
    'installer': {
        'path': 'installer/app/archiver.dll', 'packed': False,
        'sha256': '06137e39f6f1317b29e41d8303ef878fdeedd42e292ade31ffebe0dd28e63d7b',
        'vtable': 0x1001945C, 'writer': 0x100039E0, 'lookup': 0x100058C0, 'buckets': 0x08, 'count': 0x04,
        'record': 0x10, 'new': 0x10013211, 'delete': 0x1001323A, 'filesize': 0x10005F10, 'list': None,
        'node_vtable': 0x10019508, 'node_slots': (0x10005740, 0x10005820, 0x10005850),
        'calls': ((0x100011E9, 0x10001110), (0x10003B37, 0x100059E0), (0x1000125E, 0x100058C0)),
    },
    'root': {
        'path': 'Archiver.dll', 'packed': True,
        'sha256': '2774d0f610295a9af5e497a58bb8575dfb202a6354a11d52491910a9cdc0e8d2',
        'vtable': 0x10019464, 'writer': 0x100039B0, 'lookup': 0x100050F0, 'buckets': 0x44, 'count': 0x40,
        'record': 0x10, 'new': 0x10012F11, 'delete': 0x10012F3A, 'filesize': 0x10005760, 'list': 0x20,
        'node_vtable': 0x1001948C, 'node_slots': (0x10003B70, 0x10004FA0, 0x10004FC0),
        'calls': ((0x10003B02, 0x10005230),),
    },
}
# Observed on the local media; see notes/P8.4ae-installer-table-writer.md.
EXPECT = {
    'Main.cpr': {'records': 2382, 'inserted': 2382, 'empty': 0, 'too_long': 0, 'replaced': 0, 'units': 26},
    'AutoData.cpr': {'records': 3, 'inserted': 3, 'empty': 0, 'too_long': 0, 'replaced': 0, 'units': 1},
}
SYNTHETIC = {'records': 7, 'inserted': 5, 'empty': 1, 'too_long': 1, 'replaced': 1, 'units': 2}


def fold_table():
    t = bytearray(range(255)) + b'\0'
    for c in range(0x41, 0x5B):
        t[c] = c + 0x20
    t[0xC4], t[0xD6], t[0xDC], t[0x2F] = 0xE4, 0xF6, 0xFC, 0x5C
    return bytes(t)


FOLD = fold_table()


def model(d):
    """The writer's rules in Python: (folded name -> record offset, counters)."""
    table = {}
    n = dict.fromkeys(('records', 'inserted', 'empty', 'too_long', 'replaced', 'units'), 0)
    unit = FIRST_UNIT
    while unit < len(d):
        if len(d) - unit < 0x10:
            break
        dirend, used, count, extent = struct.unpack_from('<4I', d, unit)
        if len(d) - unit < dirend or count == 0:    # a unit without records ends the whole walk
            break
        n['units'] += 1
        pos = 0x10
        while True:                                 # the count is not a stop, the used size is
            rec = unit + pos
            off, size = struct.unpack_from('<II', d, rec)
            end = d.index(b'\0', rec + 12)
            n['records'] += 1
            if off == NO_OFF:
                n['empty'] += 1
            elif (off + size) & 0xFFFFFFFF > len(d):
                n['too_long'] += 1
            else:
                key = d[rec + 12:end].translate(FOLD)
                n['replaced'] += key in table
                n['inserted'] += 1
                table[key] = rec
            pos = end + 1 - unit
            if pos >= used:
                break
        unit += dirend + extent
    return table, n


def synthetic():
    """Own test archive: duplicate name, empty record, record past the end, wrong count, unit without records."""
    def unit(at, recs, count, body=0x20):
        raw = b''.join(struct.pack('<III', *r[:3]) + r[3] + b'\0' for r in recs)
        used = 0x10 + len(raw)
        dirend = (used + 0x1F) & ~0x1F
        return struct.pack('<4I', dirend, used, count, body) + raw.ljust(dirend - 0x10, b'\0') + bytes(body)
    total = 0x400
    out = MAGIC
    out += unit(len(out), [(0x40, 4, 1, b'dir\\One.txt'), (NO_OFF, 0, 1, b'gone'), (0x44, 4, 1, b'two'),
                           (0x50, total, 1, b'toolong'), (0x3F0, 0x10, 2, b'exact')], 1)
    out += unit(len(out), [(0x48, 8, 1, b'DIR/one.TXT'), (0x4C, 1, 1, b'\xc4pfel')], 2)
    out += unit(len(out), [], 0)
    out += unit(len(out), [(0x40, 1, 1, b'never')], 1)
    assert len(out) <= total
    return out.ljust(total, b'\0')


class Image:
    def __init__(self, raw):
        pe = struct.unpack_from('<I', raw, 0x3C)[0]
        nsec, opt = struct.unpack_from('<H', raw, pe + 6)[0], struct.unpack_from('<H', raw, pe + 20)[0]
        assert struct.unpack_from('<I', raw, pe + 24 + 28)[0] == BASE
        self.mem = bytearray(struct.unpack_from('<I', raw, pe + 24 + 56)[0])
        for i in range(nsec):
            va, rsize, rptr = struct.unpack_from('<III', raw, pe + 24 + opt + 40 * i + 12)
            self.mem[va:va + rsize] = raw[rptr:rptr + rsize]

    def u32(self, va):
        return struct.unpack_from('<I', self.mem, va - BASE)[0]

    def call_target(self, va):
        assert self.mem[va - BASE] == 0xE8, hex(va)
        return (va + 5 + self.u32(va + 1)) & 0xFFFFFFFF


def load(b):
    path = os.path.join(ROOT, b['path'])
    raw = open(path, 'rb').read()
    assert hashlib.sha256(raw).hexdigest() == b['sha256'], path
    if b['packed']:
        with tempfile.TemporaryDirectory() as tmp:
            out = os.path.join(tmp, 'unpacked.dll')
            subprocess.run(['upx', '-d', '-q', '-o', out, path], check=True, stdout=subprocess.DEVNULL)
            raw = open(out, 'rb').read()
    return Image(raw)


def static_check(img, b):
    assert img.u32(b['vtable'] + 0x14) == b['writer'], hex(img.u32(b['vtable'] + 0x14))
    assert tuple(img.u32(b['node_vtable'] + 4 * i) for i in range(3)) == b['node_slots']
    for site, target in b['calls']:
        assert img.call_target(site) == target, hex(site)


class Emulator:
    """Runs one build's own writer and lookup on an archive held in memory."""
    STACK, HEAP, TEB, DATA, STOP = 0x00100000, 0x20000000, 0x7FFD0000, 0x40000000, 0x00090000

    def __init__(self, img, b, archive):
        import unicorn
        from unicorn import x86_const as x
        self.x, self.b = x, b
        mu = self.mu = unicorn.Uc(unicorn.UC_ARCH_X86, unicorn.UC_MODE_32)
        for addr, size in ((BASE, len(img.mem)), (self.STACK, 0x100000), (self.HEAP, 0x1000000), (self.STOP, 0x1000),
                           (self.DATA, len(archive))):
            mu.mem_map(addr, (size + 0xFFF) & ~0xFFF)
        mu.mem_map(0, 0x1000)       # fs base is 0, so fs:[0] (the SEH chain head) is address 0
        mu.mem_write(BASE, bytes(img.mem))
        mu.mem_write(self.DATA, archive)
        # operator new: eax = bump; bump += (size + 15) & ~15. The bump pointer is at STOP + 0x800.
        bump = struct.pack('<I', self.STOP + 0x800)
        mu.mem_write(b['new'], b'\x8b\x4c\x24\x04\x83\xc1\x0f\x83\xe1\xf0\xa1' + bump + b'\x01\x0d' + bump + b'\xc3')
        mu.mem_write(b['delete'], b'\xc3')
        mu.mem_write(b['filesize'], b'\xb8' + struct.pack('<I', len(archive)) + b'\xc3')
        self.w32(self.STOP + 0x800, self.HEAP + 0x10000)
        # The archive object: +4 is the stream, whose +8 is the mapped view. The table starts empty.
        self.archive, self.table, self.scratch = self.HEAP + 0x100, self.HEAP + 0x1000, self.HEAP + 0x2000
        self.w32(self.archive + 4 + 8, self.DATA)
        if b['list'] is not None:   # the root build also keeps a linked list; empty = head points to itself
            head = self.table + b['list']
            self.w32(head + 0x14, head)
            self.w32(head + 0x18, head)

    def w32(self, a, v):
        self.mu.mem_write(a, struct.pack('<I', v))

    def r32(self, a):
        return struct.unpack('<I', self.mu.mem_read(a, 4))[0]

    def call(self, fn, this, *args):
        x, mu = self.x, self.mu
        sp = self.STACK + 0xF0000
        mu.mem_write(sp, struct.pack(f'<{len(args) + 1}I', self.STOP, *args))
        mu.reg_write(x.UC_X86_REG_ESP, sp)
        mu.reg_write(x.UC_X86_REG_ECX, this)
        mu.emu_start(fn, self.STOP)
        assert mu.reg_read(x.UC_X86_REG_EIP) == self.STOP
        assert mu.reg_read(x.UC_X86_REG_ESP) == sp + 4 + 4 * len(args), 'stack not balanced'
        return mu.reg_read(x.UC_X86_REG_EAX)

    def write_table(self):
        return self.call(self.b['writer'], self.archive, self.table)

    def nodes(self):
        """Bucket walk: list of (bucket, archive pointer, record offset in the file)."""
        out = []
        for i in range(256):
            node = self.r32(self.table + self.b['buckets'] + 4 * i)
            while node:
                out.append((i, self.r32(node + 8), self.r32(node + self.b['record']) - self.DATA))
                node = self.r32(node + 4)
        return out

    def lookup(self, name):
        """Record offset for a name, or None. The result object holds the record pointer at +4."""
        self.mu.mem_write(self.scratch, bytes(16) + name + b'\0')
        ok = self.call(self.b['lookup'], self.table, self.scratch, self.scratch + 4, self.scratch + 16)
        return self.r32(self.scratch + 8) - self.DATA if ok else None


def rec_name(d, rec):
    return d[rec + 12:d.index(b'\0', rec + 12)]


def emulate(img, b, d, table, n):
    emu = Emulator(img, b, d)
    assert emu.write_table() == n['inserted']
    nodes = emu.nodes()
    assert len(nodes) == emu.r32(emu.table + b['count']) == len(table)
    assert all(a == emu.archive for _, a, _ in nodes)
    got = {rec_name(d, rec).translate(FOLD): rec for _, _, rec in nodes}
    assert got == table
    assert all(sum(rec_name(d, rec).translate(FOLD)) & 0xFF == i for i, _, rec in nodes)
    for key, rec in table.items():
        name = rec_name(d, rec)
        assert emu.lookup(name) == rec, name
        assert emu.lookup(name.upper().replace(b'\\', b'/')) == rec, name
    assert emu.lookup(b'no such name') is None
    return nodes


def main():
    archives = {n: open(os.path.join(ROOT, p), 'rb').read()
                for n, p in (('Main.cpr', 'Data/Main.cpr'), ('AutoData.cpr', 'AutoData.cpr'))}
    archives['synthetic'] = synthetic()
    models = {}
    for name, d in archives.items():
        models[name] = table, n = model(d)
        assert n == EXPECT.get(name, SYNTHETIC), (name, n)
        assert len(table) == n['inserted'] - n['replaced']
        print(f'model {name}: ' + ', '.join(f'{k} {v}' for k, v in n.items()))
    try:
        import unicorn  # noqa: F401
        have_unicorn = True
    except ImportError:
        have_unicorn = False
        print('SKIPPED: emulation (python package unicorn is missing)')
    orders = {}
    for bname, b in BUILDS.items():
        if b['packed'] and not shutil.which('upx'):
            print(f'SKIPPED: {bname} copy (upx is missing)')
            continue
        img = load(b)
        static_check(img, b)
        print(f"{bname}: vtable {b['vtable']:#x} slot 5 = writer {b['writer']:#x}, calls ok")
        if have_unicorn:
            for name, d in archives.items():
                nodes = emulate(img, b, d, *models[name])
                orders.setdefault(name, []).append([(i, rec) for i, _, rec in nodes])
                print(f'  emulated on {name}: {len(nodes)} entries = model; {2 * len(nodes)} lookups ok')
    for name, o in orders.items():
        if len(o) == 2:
            assert o[0] == o[1], name
            print(f'{name}: both builds give the same buckets in the same chain order')
    print('selfcheck ok')
    return 0


if __name__ == '__main__':
    sys.exit(main())
