# Parse ASCARON_ARCHIVE V0.9 (.cpr) directory. Record layout (verified on Main.cpr, AutoData.cpr):
#   u32 type(=2) | name\0 | u32 offset | u32 size   (repeated; type of next record precedes its name)
# Usage: python3 -I cpr_list.py <archive.cpr>   -> prints name, offset, size, and tiling check.
import struct, sys
data = open(sys.argv[1], 'rb').read()
assert data[:20] == b'ASCARON_ARCHIVE V0.9', 'bad magic'
count = struct.unpack_from('<I', data, 0x28)[0] if data[0x24:0x28] != b'\x75\x00\x00\x00' else None
pos = 0x3c
recs = []
while True:
    end = data.index(b'\x00', pos)
    name = data[pos:end].decode('latin1')
    off, size = struct.unpack_from('<II', data, end + 1)
    recs.append((name, off, size))
    nxt = end + 1 + 8 + 4          # skip offset, size and the next record's type
    if nxt >= len(data) or not data[nxt:nxt+1].isalpha() or len(recs) >= 4096:
        break
    pos = nxt
    if off + size > len(data) or (len(recs) > 1 and off < recs[-2][1]):
        break
print('records', len(recs), 'header count field candidates 0x24/0x28:',
      struct.unpack_from('<I', data, 0x24)[0], struct.unpack_from('<I', data, 0x28)[0])
gaps = 0
for i, (n, o, s) in enumerate(recs):
    if i < 5 or i >= len(recs) - 3:
        print(f'{n:45} off={o:#010x} size={s}')
    if i + 1 < len(recs) and o + s > recs[i+1][1]:
        gaps += 1
print('overlaps:', gaps, 'last end:', recs[-1][1] + recs[-1][2], 'file size:', len(data))
