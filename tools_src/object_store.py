# P4.2c model of the terrain object store written by FUN_0044d0c0 (Ballerburg.exe).
# Everything here is derived from the Ghidra pseudocode of FUN_0044d0c0 (see
# notes/P4.2c-object-store.md). It embeds no game bytes and needs no media for --selfcheck.
#
# Usage (run with -I):
#   python3 -I tools_src/object_store.py --selfcheck
#
# The store is written by FUN_004013f0 through FUN_0044d0c0(x, height, y, layer).
# The height argument comes from FUN_00401540, which is not reproduced yet (P4.2b), so the
# demo inserts use a fixed placeholder height. Layout and bucket math do not depend on it.
import os
import struct
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import terrain_rng  # noqa: E402  (scatter placements, FUN_004013f0 model)

MASK32 = 0xFFFFFFFF

# Addresses from the FUN_0044d0c0 pseudocode (Ballerburg.exe, image base 0x400000)
REC_BASE = 0x02192118     # record 0 (DAT_02192118)
REC_STRIDE = 0x44         # 68 bytes per record (iVar1 = count * 0x44)
REC_CAP = 0x1000          # the call refuses when the count is above 0xfff
COUNT_ADDR = 0x021D6118   # DAT_021d6118, the record counter
HEAD_PTR = 0x02192060 + 0x140  # DAT_02192060 + 0x140 holds &record 0 (first insert)
BUCKET_TABLE = 0x0218AEEC      # DAT_0218aeec, one pointer per record (slot count+1)
BUCKET_BASE = 0x02177B70       # DAT_02177b70, bucket table the pointers index into
SCALE = 0.01953125             # 5/256, applied to x, y and the height terms

# Field offsets inside a record, from the stores in the pseudocode
F_NEXT = 0x04    # DAT_0219211c: set to 0 on insert, overwritten by the next insert
F_X = 0x08       # DAT_02192120: (float)x * SCALE
F_HGT = 0x0C     # DAT_02192124: (height - layer_off) * SCALE + 0.1
F_Y = 0x10       # DAT_02192128: (float)y * SCALE
F_A = 0x14       # DAT_0219212c: per-layer float constant (layer_off * 2.5 / 256)
F_B = 0x18       # DAT_02192130: per-layer float constant (layer_off * 5 / 256)
F_TAG = 0x1C     # DAT_02192134: always -1 (0xffffffff) in this function
F_LAYER = 0x20   # DAT_02192138: layer (param_4)

# Per layer: the height offset and the two float constants, as stored by the pseudocode
LAYER_OFF = {0: 256, 1: 300, 2: 200}
LAYER_A_BITS = {0: 0x40200000, 1: 0x403B8000, 2: 0x3FFA0000}
LAYER_B_BITS = {0: 0x40A00000, 1: 0x40BB8000, 2: 0x407A0000}


def f32(v):
    """Round a Python float to IEEE single, as the x87/SSE store does."""
    return struct.unpack('<f', struct.pack('<f', v))[0]


def bits(v):
    return struct.unpack('<I', struct.pack('<f', v))[0]


def bucket_index(x, y):
    """Bucket slot as FUN_0044d0c0 computes it:
    ((((y+0x8000) & 0xfffffc07) | ((x+0x8000) >> 7)) >> 3), a byte offset from BUCKET_BASE."""
    a = (((y + 0x8000) & 0xFFFFFC07) | ((x + 0x8000) >> 7)) & MASK32
    return a >> 3


class ObjectStore:
    """Model of the record array, the linked list and the bucket pointers."""

    def __init__(self):
        self.mem = {}        # address -> int (dword model of the fields written here)
        self.count = 0       # DAT_021d6118
        self.bucket = {}     # slot -> bucket byte offset
        self.flag_10 = 0xFFFFFFFF  # DAT_02192060+0xd8 bit 0x10, cleared on the first insert

    def insert(self, x, height, y, layer):
        """FUN_0044d0c0(x, height, y, layer). Returns 0, or -1 when the store is full."""
        n = self.count
        if n > 0xFFF:
            return -1
        rec = REC_BASE + n * REC_STRIDE
        if n == 0:
            self.flag_10 &= ~0x10 & MASK32
            self.mem[HEAD_PTR] = REC_BASE
        else:
            # the previous record's +4 field points at this record
            self.mem[REC_BASE + (n - 1) * REC_STRIDE + F_NEXT] = rec
        self.mem[rec + F_NEXT] = 0
        self.mem[rec + F_X] = bits(f32(f32(x) * SCALE))
        self.mem[rec + F_Y] = bits(f32(f32(y) * SCALE))
        off = LAYER_OFF[layer]
        self.mem[rec + F_HGT] = bits(f32(f32(f32(height - off) * SCALE) + 0.1))
        self.mem[rec + F_A] = LAYER_A_BITS[layer]
        self.mem[rec + F_B] = LAYER_B_BITS[layer]
        self.mem[rec + F_TAG] = 0xFFFFFFFF
        self.mem[rec + F_LAYER] = layer
        self.count = n + 1
        self.mem[COUNT_ADDR] = self.count
        self.bucket[n + 1] = bucket_index(x, y)
        self.mem[BUCKET_TABLE + (n + 1) * 4] = BUCKET_BASE + self.bucket[n + 1]
        return 0

    def walk(self):
        """Follow the list from the head, as a reader would. Returns the record addresses."""
        out = []
        p = self.mem.get(HEAD_PTR, 0)
        while p:
            out.append(p)
            p = self.mem.get(p + F_NEXT, 0)
        return out


def selfcheck():
    # 1. Layout: capacity 0x1000 records end exactly where the counter DAT_021d6118 sits.
    assert REC_BASE + REC_CAP * REC_STRIDE == COUNT_ADDR, hex(REC_BASE + REC_CAP * REC_STRIDE)
    assert REC_STRIDE == 0x44

    # 2. Field offsets match the decompile (base + offset of each DAT_ symbol).
    assert 0x0219211C - REC_BASE == F_NEXT
    assert 0x02192120 - REC_BASE == F_X
    assert 0x02192124 - REC_BASE == F_HGT
    assert 0x02192128 - REC_BASE == F_Y
    assert 0x0219212C - REC_BASE == F_A
    assert 0x02192130 - REC_BASE == F_B
    assert 0x02192134 - REC_BASE == F_TAG
    assert 0x02192138 - REC_BASE == F_LAYER

    # 3. Per-layer float constants: A = off * 2.5/256, B = 2*A, and the bit patterns of the stores.
    for layer, off in LAYER_OFF.items():
        a = f32(off * 2.5 / 256)
        assert bits(a) == LAYER_A_BITS[layer], (layer, hex(bits(a)))
        assert bits(f32(2 * a)) == LAYER_B_BITS[layer], (layer, hex(bits(f32(2 * a))))
    assert struct.unpack('<f', struct.pack('<I', 0x40200000))[0] == 2.5
    assert struct.unpack('<f', struct.pack('<I', 0x40A00000))[0] == 5.0

    # 4. Bucket index equals 128*((y+0x8000)>>10) + ((x+0x8000)>>10) over the whole scatter range.
    for x in range(-0x8000, 0x8000, 97):
        for y in range(-0x8000, 0x8000, 101):
            want = 128 * ((y + 0x8000) >> 10) + ((x + 0x8000) >> 10)
            assert bucket_index(x, y) == want, (x, y, bucket_index(x, y), want)

    # 5. Scatter placements (cell k, j in 1..63 and jitter 0..0x3ff) land in bucket (k-1, j-1).
    tre = bytes((i * 7 + 3) & 0x0F for i in range(0x3000))
    pts, _ = terrain_rng.scatter(tre, 0x1234, 2000)
    assert len(pts) == 3 * (2000 // 3)
    store = ObjectStore()
    for x, y, layer in pts:
        k1 = (x + 0x8000) >> 10
        j1 = (y + 0x8000) >> 10
        assert 0 <= k1 <= 62 and 0 <= j1 <= 62, (x, y)
        assert bucket_index(x, y) == 128 * j1 + k1
        assert store.insert(x, 0x180, y, layer) == 0

    # 6. Linked list: walking from the head visits every record once, in insert order.
    walked = store.walk()
    assert len(walked) == len(pts), (len(walked), len(pts))
    assert walked == [REC_BASE + n * REC_STRIDE for n in range(len(pts))]
    assert store.count == len(pts) and store.mem[COUNT_ADDR] == len(pts)
    assert store.mem[HEAD_PTR] == REC_BASE
    assert store.flag_10 & 0x10 == 0

    # 7. Record contents for the first placement match the stores, and the layer fields are right.
    x0, y0, l0 = pts[0]
    r0 = REC_BASE
    assert store.mem[r0 + F_X] == bits(f32(f32(x0) * SCALE))
    assert store.mem[r0 + F_Y] == bits(f32(f32(y0) * SCALE))
    assert store.mem[r0 + F_LAYER] == l0
    assert store.mem[r0 + F_TAG] == 0xFFFFFFFF
    for n, (x, y, layer) in enumerate(pts):
        rec = REC_BASE + n * REC_STRIDE
        assert store.mem[rec + F_LAYER] == layer
        assert store.mem[rec + F_TAG] == 0xFFFFFFFF
        assert store.mem[rec + F_NEXT] == (REC_BASE + (n + 1) * REC_STRIDE if n + 1 < len(pts) else 0)
        assert store.mem[BUCKET_TABLE + (n + 1) * 4] == BUCKET_BASE + bucket_index(x, y)

    # 8. Capacity: 0x1000 inserts succeed, the next one is refused and changes nothing.
    full = ObjectStore()
    for n in range(REC_CAP):
        assert full.insert(0, 0x180, 0, n % 3) == 0
    assert full.count == REC_CAP
    assert full.insert(0, 0x180, 0, 0) == -1
    assert full.count == REC_CAP
    assert len(full.walk()) == REC_CAP

    print('selfcheck ok: layout (0x1000 x 0x44 ends at counter), field offsets, layer constants, '
          'bucket math, %d scatter placements linked, capacity refusal' % len(pts))


def main(argv):
    if '--selfcheck' in argv:
        selfcheck()
        return 0
    print(__doc__)
    return 2


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
