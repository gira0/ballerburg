# P2.2c: AutoData.cpr entries appear stored RAW (no 16-byte header, zero-padded).
# Extract the three (offset, size) pairs from the AutoData directory and check their text type.
# Usage: python3 -I autodata_raw_extract.py <AutoData.cpr> <out_dir>
import os, sys
src, out = sys.argv[1], sys.argv[2]
d = open(src, 'rb').read()
os.makedirs(out, exist_ok=True)
entries = [
    ('entry1_xml', 0x41ba0, 1072),
    ('entry2_lua', 0x41fe0, 5363),
    ('entry3_lua', 0x424c0, 0x1020),
]
for name, off, size in entries:
    size = min(size, len(d) - off)
    body = d[off:off + size]
    body_trim = body.rstrip(b'\x00')
    ok_text = all(b in (9, 10, 13) or 32 <= b < 127 or b >= 128 for b in body_trim)
    with open(os.path.join(out, name + '.bin'), 'wb') as f:
        f.write(body_trim)
    print(f'{name}: off={off:#x} size={size} trimmed={len(body_trim)} ascii_text={ok_text}')
    print('   head:', body_trim[:50])
    print('   tail:', body_trim[-40:])
