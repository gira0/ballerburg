#!/usr/bin/env python3
"""Locate the script-table path that plays video index 30 (P5.3d).

Reads only extracted/exe/Ballerburg.exe (no game bytes are embedded here).
FUN_00481a00 (case 0x1f) writes DAT_023a3839 = byte(0x52aac2 + sel) and then
calls FUN_00435ea0, which loads Videos\\%s.bik from the name table. sel is a
u16 from the short table at 0x52afba. Records are 4 bytes at 0x52aac0.

Usage: python3 -I tools_src/video30_opcode_path.py [path-to-exe] | --selfcheck
"""
import struct
import sys

IMAGE_BASE = 0x400000
TARGET_VIDEO = 30


def load(path):
    b = open(path, 'rb').read()
    pe = struct.unpack_from('<I', b, 0x3c)[0]
    nsec = struct.unpack_from('<H', b, pe + 6)[0]
    opt = struct.unpack_from('<H', b, pe + 20)[0]
    secs = []
    for i in range(nsec):
        vs, va, rs, ro = struct.unpack_from('<IIII', b, pe + 24 + opt + i * 40 + 8)
        secs.append((va, max(vs, rs), ro))
    return b, secs


def off(secs, va):
    rva = va - IMAGE_BASE
    for sva, size, ro in secs:
        if sva <= rva < sva + size:
            return ro + (rva - sva)
    raise ValueError(hex(va))


def analyse(path):
    b, secs = load(path)
    rec = off(secs, 0x52aac0)          # 4-byte records: type, arg, +2, +3
    vid = off(secs, 0x52aac2)          # stride-1 video byte per record index
    short = off(secs, 0x52afba)        # u16 selector table
    nxt = off(secs, 0x52afb8)          # next-state bytes, stride 2
    hits = [i for i in range(1200) if b[vid + i] == TARGET_VIDEO]
    t2 = [i for i in hits if b[rec + 4 * i] == 2]
    sel = [k for k in range(600) if struct.unpack_from('<H', b, short + 2 * k)[0] == t2[0]]
    enter31 = [x for x in range(300) if b[nxt + 2 * x] == 31]
    return dict(hits=hits, type2=t2, type2_arg=b[rec + 4 * t2[0] + 1],
                sel=sel, enter31=enter31)


def main():
    if len(sys.argv) > 1 and sys.argv[1] == '--selfcheck':
        r = analyse('extracted/exe/Ballerburg.exe')
        assert r['hits'] == [179, 445], r['hits']
        assert r['type2'] == [179], r['type2']
        assert r['sel'] == [115], r['sel']
        assert r['enter31'] == [47, 218], r['enter31']
        print('selfcheck ok', r)
        return
    path = sys.argv[1] if len(sys.argv) > 1 else 'extracted/exe/Ballerburg.exe'
    print(analyse(path))


if __name__ == '__main__':
    main()
