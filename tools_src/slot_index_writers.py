# P4.1o: run-time writers of the slot index tables and the reachable slot set.
#
# Verified by REA (Ghidra 12.2) and disassembly (objdump -d -M intel) on Ballerburg.exe:
#   bda0[t]  (int16 at VA 0x0239BDA0) is written only by FUN_00484cf0 (0x484cfd, 0x484d49). It is a prefix
#            sum over the static stream at VA 0x0052AFB8: bda0[t] = bda0[t-1] + cnt[t] + 2, bda0[0] = 0.
#   cnt[t]   (int8 at VA 0x02219008) is written by FUN_00484cf0 too (group size per type, same stream).
#   bd80[k]  (int8 at VA 0x0239BD80) is written by FUN_00483460 (bd80[k] = k for k < cnt[type], 0x483566 store
#            and the loop at line 71 of the pseudocode) and shifted by FUN_00484cb0 when an entry is removed.
#   The lookup used by FUN_004580b0 / FUN_0043d1c0 / FUN_00482760 is
#            I = bda0[type] + bd80[obj],  slot = aac2[afba[I]],  afba[I] = afb8[I + 1].
# A type's valid ranks are k in [0, cnt[type]), so valid I lie in [bda0[t], bda0[t] + cnt[t]).
# Slots 0x6d and 0x7a occur in aac2 (byte table at VA 0x0052AAC2) but no afba entry points to them, and
# no valid I of any type reaches them. This script reproduces that from the local PE only (no game bytes
# are written out); it prints the per-type slot lists and asserts the numbers used in the notes.
#
# Usage (run with -I; game media stays out of git):
#   python3 -I tools_src/slot_index_writers.py <Ballerburg.exe>
#   python3 -I tools_src/slot_index_writers.py --selfcheck <Ballerburg.exe>
import importlib.util
import os
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location("cst", os.path.join(HERE, "cannon_slot_tables.py"))
cst = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(cst)

AFB8_VA = 0x0052AFB8
AAC2_VA = 0x0052AAC2
TYPES_CANNON_SWITCH = (0x0B, 0x0C, 0x0F, 0x10, 0x14)  # cases of FUN_004580b0 that call the spawn/select path
TARGET_SLOTS = (0x2E, 0x2F, 0x4C, 0x6D, 0x7A)


def build(data):
    secs = cst.load_sections(data)
    afb8 = struct.unpack("<%dh" % 0x800, cst.read_va(data, secs, AFB8_VA, 0x1000))
    afba = [afb8[i + 1] for i in range(0x7FF)]  # afba = &DAT_0052afba, one int16 after afb8
    aac2 = cst.read_va(data, secs, AAC2_VA, 0x800)
    bda0 = [0] * 0x27
    cnt = [0] * 0x27
    s2 = 1
    for t in range(1, 0x27):  # FUN_00484cf0
        c = 0
        while afb8[s2] != -2:
            c += 1
            s2 += 1
        s2 += 2
        cnt[t] = c
        bda0[t] = bda0[t - 1] + c + 2
    return secs, afba, aac2, bda0, cnt


def valid_slots(afba, aac2, bda0, cnt):
    """slot reached by each valid (type, rank) pair."""
    out = {}
    for t in range(1, 0x27):
        for k in range(cnt[t]):
            I = bda0[t] + k
            v = afba[I]
            if 0 <= v < len(aac2):
                out.setdefault(aac2[v], set()).add((t, k, I))
    return out


def main(argv):
    if not argv:
        print(__doc__)
        return 2
    selfcheck = "--selfcheck" in argv
    args = [a for a in argv if not a.startswith("--")]
    default = os.path.join(HERE, "..", "extracted", "exe", "Ballerburg.exe")
    path = args[0] if args else default
    if not os.path.exists(path):
        print("media not found: %s" % path)
        return 2
    with open(path, "rb") as f:
        data = f.read()
    secs, afba, aac2, bda0, cnt = build(data)
    vs = valid_slots(afba, aac2, bda0, cnt)
    for t in TYPES_CANNON_SWITCH:
        slots = [aac2[afba[bda0[t] + k]] for k in range(cnt[t])]
        print("type 0x%02x base %d count %d slots %s" % (t, bda0[t], cnt[t], " ".join("%02x" % s for s in slots)))
    for s in TARGET_SLOTS:
        print("slot 0x%02x: valid (type, rank, I) %s" % (s, sorted(vs.get(s, []))[:4] or "none"))
    refs = [v for v in range(len(aac2)) if aac2[v] in (0x6D, 0x7A)]
    print("aac2 offsets holding 0x6d/0x7a: %s" % ", ".join("0x%x:%02x" % (v, aac2[v]) for v in refs))
    if selfcheck:
        assert bda0[0x0C] == 112 and cnt[0x0C] == 16, "type 0x0c group"
        assert bda0[0x14] == 204 and cnt[0x14] == 2, "type 0x14 group"
        assert afba[204] == 225 and aac2[225] == 0x4C, "slot 0x4c at I=204"
        # P4.1n counted 0x2f at I=151 (type 0x0f, rank 13), but type 0x0f has only 3 ranks: not valid.
        assert 0x2E in vs and 0x4C in vs, "0x2e and 0x4c reachable with valid ranks"
        assert 0x2F not in vs, "0x2f not reachable with valid ranks (corrects P4.1n)"
        assert 0x6D not in vs and 0x7A not in vs, "0x6d/0x7a not reachable with valid ranks"
        assert aac2[864] == 0x7A and aac2[1056] == 0x6D and aac2[1330] == 0x6D and aac2[1444] == 0x6D
        assert not any(afba[I] in (864, 1056, 1330, 1444) for I in range(0x7FF)), "no afba entry points there"
        print("selfcheck ok")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
