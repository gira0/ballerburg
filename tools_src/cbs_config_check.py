#!/usr/bin/env python3
"""P2.8: check the CBS launcher config (Data/cbs.ini), the CD benchmark filler
(Data/cdrombench.dat) and other small config-like files in an extracted game tree.

Usage:
  python3 -I tools_src/cbs_config_check.py <extracted-dir>        # print manifest
  python3 -I tools_src/cbs_config_check.py --selfcheck <extracted-dir>

Prints only names, counts, sizes and entropies. Embeds no game bytes.
"""
import collections
import configparser
import math
import os
import sys

PIC_KEYS = ("buttonoffpic", "buttononpic", "buttonactivepic", "framepic",
            "hotpic1", "hotpic2", "hotpic3")
EXPECT = {
    "sections": 7,
    "cdrombench_size": 3000000,
    "cdrombench_distinct": 256,
    "pic_refs": 25,
    "pic_unresolved": 0,
}


def entropy(b):
    n = len(b)
    c = collections.Counter(b)
    return -sum(v / n * math.log2(v / n) for v in c.values())


def index_files(root):
    idx = {}
    for dp, _, fs in os.walk(root):
        for f in fs:
            idx.setdefault(f.lower(), []).append(os.path.join(dp, f))
    return idx


def main(argv):
    selfcheck = "--selfcheck" in argv
    args = [a for a in argv if a != "--selfcheck"]
    root = args[0] if args else "extracted"
    data = os.path.join(root, "Data")

    cp = configparser.ConfigParser(strict=False, interpolation=None)
    with open(os.path.join(data, "cbs.ini"), encoding="latin-1") as fh:
        cp.read_file(fh)
    idx = index_files(root)

    refs, unresolved = 0, []
    for sec in cp.sections():
        for k, v in cp[sec].items():
            if k in PIC_KEYS:
                refs += 1
                if v.lower() not in idx:
                    unresolved.append((sec, k, v))
    print(f"cbs.ini sections: {len(cp.sections())}")
    print(f"picture/frame refs: {refs}, resolved under {root}: {refs - len(unresolved)}")

    bench = open(os.path.join(data, "cdrombench.dat"), "rb").read()
    distinct = len(set(bench))
    print(f"cdrombench.dat: {len(bench)} bytes, {distinct} distinct byte values, "
          f"entropy {entropy(bench):.4f} bits/byte")

    # other small config-like files (names and sizes only)
    small = []
    for dp, _, fs in os.walk(root):
        for f in fs:
            p = os.path.join(dp, f)
            ext = os.path.splitext(f)[1].lower()
            if ext in (".ini", ".cfg", ".txt", ".dat", ".xml", ".lua") and os.path.getsize(p) < 1 << 20:
                small.append((os.path.relpath(p, root), os.path.getsize(p)))
    print("config-like files:", ", ".join(f"{n} ({s} B)" for n, s in sorted(small)))

    if selfcheck:
        assert len(cp.sections()) == EXPECT["sections"], "section count"
        assert len(bench) == EXPECT["cdrombench_size"], "benchmark size"
        assert distinct == EXPECT["cdrombench_distinct"], "benchmark distinct bytes"
        assert refs == EXPECT["pic_refs"], f"picture refs {refs}"
        assert len(unresolved) == EXPECT["pic_unresolved"], f"unresolved {unresolved}"
        assert entropy(bench) > 7.99, "benchmark entropy"
        print("selfcheck OK")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
