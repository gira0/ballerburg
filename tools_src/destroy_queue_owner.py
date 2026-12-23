#!/usr/bin/env python3
"""Owner of a destroy-queue record and the name of menu event 0xc4 (P4.13b).

Reads extracted/exe/Ballerburg.exe and the tooltip table of extracted/Data/Main.cpr. Prints
addresses, numbers and menu labels; embeds no game bytes.
- Queue records are 0x40 bytes at 0x23a4300. The pump 0x4079a0 picks the handler by the tag byte
  +0x0c from three tables (start, running, end). The destroy producer 0x4070c0 writes tag 4.
- The side that destroys is byte +0x0e & 7; the start handler 0x40a1c0 copies it to 0x23b4300.
- Menu record r has its label in tooltip 2*r (0x482aaa: index ecx + 2*record).

Usage: python3 -I tools_src/destroy_queue_owner.py [exe [Main.cpr]] | --selfcheck [exe [Main.cpr]]
"""
import os
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import cpr_extract  # noqa: E402
import menu_pages as mp  # noqa: E402
from cpr_lz_chain import decode_chain  # noqa: E402

TABLES = {'start': 0x5184A0, 'running': 0x5184D8, 'end': 0x518510}
TAGS = 14
RECORD = 0x23A4300
ACTOR = 0x23B4300                 # side that causes the current removal, read by 0x4185d0
PRODUCER = (0x4070C0, 0x4071B7)
START = (0x40A1C0, 0x40A203)
BUILD_FINISHED = 0x408620         # holds the type 0x11 (Superwaffe) round-end branch
TIP_TEXT, TIP_PTR = 0x9EE0, 0xC860    # Main.cpr offsets, notes/P5.2-text-tables.md


def calls(img, start, end):
    """Targets of the E8 calls in [start, end) that land inside .text."""
    code = img.read(start, end - start)
    out = []
    for i in range(len(code) - 4):
        if code[i] == 0xE8:
            target = start + i + 5 + struct.unpack_from('<i', code, i + 1)[0]
            if 0x401000 <= target < 0x500000:
                out.append(target)
    return out


def record_fields(img, start, end):
    """Offsets of the record fields whose address occurs in [start, end)."""
    code = img.read(start, end - start)
    words = (struct.unpack_from('<I', code, i)[0] for i in range(len(code) - 3))
    return sorted({w - RECORD for w in words if RECORD <= w < RECORD + 0x40})


def labels(cpr):
    data = open(cpr, 'rb').read()
    text = decode_chain(data, TIP_TEXT)[0]
    ptr = cpr_extract.decode_entry(data, TIP_PTR)[0]
    offs = struct.unpack('<%dI' % (len(ptr) // 4), ptr)
    return [text[o:text.index(0, o)].decode('cp1252') for o in offs]


def analyse(exe, cpr):
    img = mp.Image(exe)
    base, count = mp.page_bases(img)
    tips = labels(cpr)
    pages = {s: [img.word(mp.MENU_WORDS + 2 * (base[s] + j)) for j in range(count[s + 1])]
             for s in (1, 14)}
    return dict(
        tables={n: struct.unpack('<%dI' % TAGS, img.read(a, 4 * TAGS)) for n, a in TABLES.items()},
        tag=img.read(0x407174, 1)[0],             # imm8 of the store to +0x0c at 0x40716e
        side_bits=img.read(0x40716D, 1)[0],       # imm8 of `or al` before the store to +0x0e
        produced=record_fields(img, *PRODUCER),
        consumed=record_fields(img, *START),
        start_calls=calls(img, *START),
        actor_store=img.read(0x40A1DC, 6) == b'\x88\x0d' + struct.pack('<I', ACTOR),
        actor_read=img.read(0x4185F8, 8) == b'\xa0' + struct.pack('<I', ACTOR) + b'\x83\xe0\x07',
        event=struct.unpack('<H', img.read(0x481BCC, 2))[0],
        pages=pages, tips=len(tips),
        names={r: tips[2 * r] for p in pages.values() for r in p},
    )


def main():
    args = [a for a in sys.argv[1:] if a != '--selfcheck']
    exe = args[0] if args else 'extracted/exe/Ballerburg.exe'
    cpr = args[1] if len(args) > 1 else 'extracted/Data/Main.cpr'
    r = analyse(exe, cpr)
    print('destroy record: tag', r['tag'], ' side byte = player |', hex(r['side_bits']))
    for name, table in r['tables'].items():
        print('  %-7s handler of tag %d: %#x' % (name, r['tag'], table[r['tag']]))
    print('fields written by 0x4070c0:', [hex(x) for x in r['produced']])
    print('fields read by 0x40a1c0:   ', [hex(x) for x in r['consumed']])
    print('calls of 0x40a1c0:', [hex(x) for x in r['start_calls']])
    print('menu event', hex(r['event']), '=', r['names'][r['event']])
    for page, recs in r['pages'].items():
        print('  page %d:' % page, [(x, r['names'][x]) for x in recs])
    if '--selfcheck' in sys.argv:
        t = r['tables']
        assert r['tag'] == 4 and r['side_bits'] == 0x48 and r['side_bits'] & 7 == 0
        assert (t['start'][4], t['running'][4], t['end'][4]) == (0x40A1C0, 0x40A210, 0x40A220)
        assert [(n, i) for n in t for i in range(TAGS) if t[n][i] == BUILD_FINISHED] == [('end', 0)]
        assert r['consumed'] == [0x0E, 0x14, 0x16, 0x18]
        assert set(r['consumed']) <= set(r['produced']) and 0x1C not in r['produced']
        assert r['start_calls'] == [0x405C20, 0x406220]
        assert r['actor_store'] and r['actor_read']
        assert r['event'] == 0xC4 and r['tips'] == 636
        assert r['pages'] == {1: [9, 198, 196], 14: [195, 197, 198]}
        assert r['names'][196] == 'Aufgeben' and r['names'][198] == 'Beenden'
        print('selfcheck ok')


if __name__ == '__main__':
    main()
