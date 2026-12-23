#!/usr/bin/env python3
"""Check that Main.cpr record Data\\sinelist.dat (called Shading27.dat before P2.2k) is a 4096-entry sine table (P2.3d).

Reads the raw record (default offset 0xF240, size 8192, see
notes/P2.2k-cpr-header-order.md), decodes it as little-endian signed 16-bit values and compares
every entry with round(4096 * sin(2*pi*i/4096)). Prints a short summary. No game bytes are
written anywhere; the output is counts and a few sample values only.

Usage:
  python3 -I tools_src/shading27_sine.py extracted/Data/Main.cpr
  python3 -I tools_src/shading27_sine.py --selfcheck extracted/Data/Main.cpr
"""
import math
import struct
import sys

DEFAULT_PATH = "extracted/Data/Main.cpr"
OFFSET = 0xF240
SIZE = 8192
N = 4096
AMP = 4096


def expected(i):
    # round half up, two's complement stored as u16 in the file
    return int(math.floor(AMP * math.sin(2 * math.pi * i / N) + 0.5))


def load(path):
    with open(path, "rb") as f:
        f.seek(OFFSET)
        raw = f.read(SIZE)
    if len(raw) != SIZE:
        raise SystemExit(f"short read at 0x{OFFSET:X}: {len(raw)} bytes")
    return list(struct.unpack("<%dh" % N, raw))


def analyse(path):
    s = load(path)
    mism = [i for i in range(N) if s[i] != expected(i)]
    return s, mism


def main(argv):
    selfcheck = "--selfcheck" in argv
    args = [a for a in argv if a != "--selfcheck"]
    if len(args) > 1:
        print(__doc__)
        return 2
    path = args[0] if args else DEFAULT_PATH
    s, mism = analyse(path)
    print(f"entries {len(s)} (record {SIZE} bytes at 0x{OFFSET:X})")
    print(f"min {min(s)} max {max(s)}; s[0]={s[0]} s[1024]={s[1024]} s[2048]={s[2048]} s[3072]={s[3072]}")
    print(f"mismatches vs round({AMP}*sin(2*pi*i/{N})): {len(mism)}")
    if selfcheck:
        assert len(s) == N
        assert SIZE == 2 * N
        assert mism == [], mism[:10]
        assert s[0] == 0 and s[1024] == AMP and s[2048] == 0 and s[3072] == -AMP
        assert min(s) == -AMP and max(s) == AMP
        # sine is odd about 0: s[N-i] == -s[i] for 0 < i < N/2
        assert all(s[N - i] == -s[i] for i in range(1, N // 2))
        # cos is sin shifted by a quarter turn: cos(i) == sin(i + 1024)
        assert all(expected((i + 1024) % N) == math.floor(AMP * math.cos(2 * math.pi * i / N) + 0.5) for i in range(N))
        print("selfcheck ok")
    return 0 if not mism else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
