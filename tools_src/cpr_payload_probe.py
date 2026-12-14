# P2.2c: probe whether ASCARON_ARCHIVE entry payloads are stored raw.
# Entry body = 16-byte header (u32 A, u32 B, u32 A again, u32 flags) + payload.
# Usage: python3 -I cpr_payload_probe.py <archive.cpr> [--dump DIR]
# Directory parser is the one from cpr_list.py (verified there).
import collections, math, os, struct, sys

path = sys.argv[1]
dump = sys.argv[sys.argv.index('--dump') + 1] if '--dump' in sys.argv else None
data = open(path, 'rb').read()
assert data[:20] == b'ASCARON_ARCHIVE V0.9', 'bad magic'

# directory (same walk as cpr_list.py)
pos, recs = 0x3c, []
while True:
    end = data.index(b'\x00', pos)
    name = data[pos:end].decode('latin1')
    off, size = struct.unpack_from('<II', data, end + 1)
    recs.append((name, off, size))
    nxt = end + 1 + 8 + 4
    if nxt >= len(data) or not data[nxt:nxt + 1].isalpha() or len(recs) >= 4096:
        break
    pos = nxt
    if off + size > len(data):
        break

def entropy(b):
    if not b:
        return 0.0
    c = collections.Counter(b)
    return -sum(v / len(b) * math.log2(v / len(b)) for v in c.values())

flags, rel, magics = collections.Counter(), collections.Counter(), collections.Counter()
rows = []
for name, off, size in recs:
    if off + 16 > len(data):
        continue
    A, B, A2, F = struct.unpack_from('<IIII', data, off)
    payload = data[off + 16: off + size]
    flags[F] += 1
    rel['A==A2' if A == A2 else 'A!=A2'] += 1
    rel['B+8==size' if B + 8 == size else 'B+8!=size'] += 1
    rel['payload==A' if len(payload) == A else ('payload==B' if len(payload) == B else 'payload other')] += 1
    rel['A==B' if A == B else 'A!=B'] += 1
    magics[payload[:4]] += 1
    rows.append((name, off, size, A, B, F, len(payload), entropy(payload[:4096])))
    if dump:
        os.makedirs(dump, exist_ok=True)
        safe = name.replace('\\', '__').replace('/', '__')
        with open(os.path.join(dump, safe), 'wb') as f:
            f.write(payload)

print('entries', len(recs))
print('header flags:', dict(flags))
print('relations:', dict(rel))
print('top payload first-4-bytes:', [(m.hex(' '), n) for m, n in magics.most_common(8)])
print('sample (name, size, A, B, flags, payload_len, entropy_first4k):')
for r in rows[:6] + rows[-3:]:
    print(f'  {r[0][:40]:40} size={r[2]:<7} A={r[3]:<7} B={r[4]:<7} F={r[5]} plen={r[6]:<7} H={r[7]:.2f}')
