"""Read the AI item wish lists at the personality table 0x5354e0 (P4.20a).

FUN_0041aaa0 indexes PTR_DAT_005354e0 with personality*5 (4-byte pointers, 20-byte stride).
Each pointer leads to a 0x11-terminated byte string of candidate item ids.
Usage: python3 -I tools_src/ai_wishlist.py [path/to/Ballerburg.exe] | --selfcheck
"""
import os
import struct
import sys

TABLE_VA = 0x5354E0
STRIDE = 20
MAX_PERSONALITIES = 8
END = 0x11
EXPECTED_WISH = [38, 38, 38, 34, 46, 34, 46, 35, 43, 51, 34, 52, 34, 46, 35, 43]
DEFAULT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extracted", "exe", "Ballerburg.exe")


class PE:
    def __init__(self, path):
        self.b = open(path, "rb").read()
        e = struct.unpack_from("<I", self.b, 0x3C)[0]
        nsec = struct.unpack_from("<H", self.b, e + 6)[0]
        optsz = struct.unpack_from("<H", self.b, e + 20)[0]
        self.base = struct.unpack_from("<I", self.b, e + 24 + 28)[0]
        so = e + 24 + optsz
        self.secs = []
        for i in range(nsec):
            _n, vs, va, rs, rp = struct.unpack_from("<8sIIII", self.b, so + i * 40)[0:5]
            self.secs.append((va, vs, rp, rs))

    def off(self, va):
        rva = va - self.base
        for s_va, vs, rp, rs in self.secs:
            if s_va <= rva < s_va + max(vs, rs):
                return rp + (rva - s_va)
        return None

    def u32(self, va):
        o = self.off(va)
        return None if o is None else struct.unpack_from("<I", self.b, o)[0]

    def string(self, va, limit=64):
        o = self.off(va)
        if o is None:
            return None
        out = []
        for i in range(limit):
            c = self.b[o + i]
            out.append(c)
            if c == END:
                return out
        return None


def wish_lists(pe):
    """Return {personality: ids} for each valid pointer entry, stopping at the first invalid one."""
    result = {}
    for k in range(MAX_PERSONALITIES):
        p = pe.u32(TABLE_VA + k * STRIDE)
        s = pe.string(p) if p is not None else None
        if s is None:
            break
        result[k] = s
    return result


def selfcheck(path):
    pe = PE(path)
    lists = wish_lists(pe)
    assert sorted(lists) == [0, 1, 2], f"expected 3 personality entries, got {sorted(lists)}"
    for k, s in lists.items():
        assert s[-1] == END
        assert s[:-1] == EXPECTED_WISH, f"personality {k}: {s}"
        assert len(s) - 1 == 16
    # the entry after the table is not a pointer into the image
    assert wish_lists(pe).get(3) is None
    print("ai_wishlist selfcheck OK: 3 personality entries, 16 wishes + end marker each")


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "--selfcheck":
        selfcheck(DEFAULT)
    else:
        path = sys.argv[1] if len(sys.argv) > 1 else DEFAULT
        for k, s in wish_lists(PE(path)).items():
            print(k, " ".join(str(c) for c in s[:-1]))
