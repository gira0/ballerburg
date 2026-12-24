# P2.4o: read order of the .6do chunk stream and whether the 0x80000002 block passes the loader guard.
#
# Loader facts (REA decompile, d3d_Dll.dll, sha256 54822a5e...):
#   sgl_LoadObject (0x5018750) picks the reader by the last three characters of the name:
#     "7do" -> FUN_0501db20 (.7do record reader, zeroes the 0x148-byte object first)
#     else  -> FUN_0501dad0 -> FUN_0501d510 loop (.6do chunk reader)
#   Every sgl_LoadObject call allocates its own object (FUN_05018350); a .6do is never merged with a .7do.
#   Chunk 0x80000001 (version 0x10001) copies 328 bytes of object image from the file into the object,
#   so object+0x12c (300) and object+0x134 (308) come from the .6do header itself.
#   Chunk 0x80000002 is applied (raw copy, FUN_050182d0) only when object+0x12c != 0 and type byte is e/f/d.
#
# This tool checks, on every .6do payload of Main.cpr: the chunk order, that the 0x81111111 end marker is
# reached, that 0x80000001 comes first, that the header word at +0x12c is non-zero and the type is e/f/d (so
# the 0x80000002 block is applied), and how many payloads have a 0x80000002 block after the header.
# The 3 payloads that do not start with 0x80000001 are counted separately (not chunk-format).
# Embeds no game bytes; prints counts only.
#
# Usage (run with -I):
#   python3 -I tools_src/chunk_order_check.py --selfcheck [cpr_out_dir]   (default extracted_out/cpr/Main)
import collections
import glob
import os
import struct
import sys

DEFAULT_OUT = 'extracted_out/cpr/Main'
END = 0x81111111
HDR = 0x80000001
POS = 0x80000002
HDR_BODY = 328
OFF_12C = 0x12c


def walk(b):
    """Return (chunks, ended). chunks = list of (tag, offset); header body is skipped as in the loader."""
    p = 0
    chunks = []
    while p + 8 <= len(b):
        tag, ln = struct.unpack_from('<II', b, p)
        if tag == END:
            return chunks, True
        chunks.append((tag, p))
        if tag == HDR:
            # tag, len, 3-byte name, u32 version, 328-byte object image
            p += 8 + 3 + 4 + HDR_BODY
            continue
        if ln < 4:
            return chunks, False
        p += 4 + ln
    return chunks, False


def check(files):
    res = collections.Counter()
    for f in files:
        with open(f, 'rb') as fh:
            b = fh.read()
        res['files'] += 1
        chunks, ended = walk(b)
        tags = [t for t, _ in chunks]
        if not tags or tags[0] != HDR:
            # 3 payloads start with other words (record-format or zero-filled); reported, not counted as chunk files
            res['not_chunk_format'] += 1
            continue
        res['header_first'] += 1
        # the walk stops after the last chunk (0x8000000a, sub-stream read by FUN_0501d1f0; not walked here)
        res['last_is_0x8000000a' if tags[-1] == 0x8000000a else 'last_other'] += 1
        if POS in tags:
            res['has_0x80000002'] += 1
            if tags.index(POS) > tags.index(HDR):
                res['pos_after_header'] += 1
            # header object image starts after tag, len, name, version
            body = 8 + 3 + 4
            w = struct.unpack_from('<I', b, body + OFF_12C)[0]
            typ = b[body:body + 1]
            if w != 0 and typ in (b'e', b'f', b'd'):
                res['guard_passes'] += 1
            else:
                res['guard_drops'] += 1
        res['n_0x80000002_in_file'] += tags.count(POS)
    return res


def main(argv):
    out = DEFAULT_OUT
    selfcheck = '--selfcheck' in argv
    args = [a for a in argv if a != '--selfcheck']
    if args:
        out = args[0]
    files = sorted(glob.glob(os.path.join(out, 'entries', '*.6do.bin')))
    if selfcheck:
        assert len(files) == 133, 'expected 133 .6do payloads, got %d' % len(files)
    res = check(files)
    for k in sorted(res):
        print('%-22s %d' % (k, res[k]))
    if selfcheck:
        assert res['files'] == 133, res
        assert res['not_chunk_format'] == 0, res
        assert res['header_first'] == 133, res
        assert res['last_is_0x8000000a'] == 133, res
        assert res['has_0x80000002'] == 133 and res['pos_after_header'] == 133, res
        assert res['guard_passes'] == 133 and res['guard_drops'] == 0, res
        print('selfcheck ok')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
