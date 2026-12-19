#!/usr/bin/env python3
"""Locate and inflate the Inno Setup 4.0.x header in a Setup.exe (P6.3f).

Usage: python3 -I tools_src/inno_header_dump.py <Setup.exe> <out.bin>
       python3 -I tools_src/inno_header_dump.py --selfcheck [Setup.exe]   (default extracted/Setup.exe)

Finds the 'Inno Setup Setup Data (4.0.3)' marker, then tries raw-deflate
(no zlib header) at the start of the first 512 bytes after it. Writes the
inflated header. Output is never committed (lives under extracted_out/).
"""
import sys
import zlib

MARK = b"Inno Setup Setup Data (4.0.3)"
EXPECT_MARK_OFFSET = 96689057   # in extracted/Setup.exe (96,807,982 bytes)
EXPECT_STREAM_OFFSET = 96689139
EXPECT_LEN = 203471


def find_header(data):
    base = data.find(MARK, 90000000)
    if base < 0:
        raise SystemExit("marker not found")
    for off in range(base, base + 512):
        try:
            out = zlib.decompressobj(-15).decompress(data[off:off + 400000])
        except zlib.error:
            continue
        if len(out) > 1000:
            return base, off, out
    raise SystemExit("no raw-deflate stream found")


def main(argv):
    if len(argv) in (2, 3) and argv[1] == "--selfcheck":
        path = argv[2] if len(argv) == 3 else "extracted/Setup.exe"
        data = open(path, "rb").read()
        base, off, out = find_header(data)
        assert base == EXPECT_MARK_OFFSET, base
        assert off == EXPECT_STREAM_OFFSET, off
        assert len(out) == EXPECT_LEN, len(out)
        assert out.count(b"Ballerburg") == 5, out.count(b"Ballerburg")
        print("selfcheck ok: marker", base, "stream", off, "inflated", len(out))
        return 0
    if len(argv) != 3:
        print(__doc__)
        return 2
    data = open(argv[1], "rb").read()
    base, off, out = find_header(data)
    open(argv[2], "wb").write(out)
    print("marker", base, "stream", off, "inflated", len(out))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
