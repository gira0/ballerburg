#!/usr/bin/env python3
"""Sample the economy state of a running original from outside the process (P7.6, issue 265).

  python3 -I tools_src/econ_poll.py RUN_ID [--hz 20]     poll until ~/ballerburg-captures/runs/RUN_ID/ready disappears
  python3 -I tools_src/econ_poll.py --selfcheck

Reads /proc/<pid>/mem of the Ballerburg.exe whose WINEPREFIX is /root/run_RUN_ID, so the game is not stopped.
Writes poll.jsonl (bank changes of all four players) and snap.bin (one full record snapshot per second:
float64 wall time, then REGION_LEN bytes). Both stay local; they are target data and are never committed.
"""
import argparse
import json
import os
import struct
import sys
import time

STRIDE = 0x160C
BANK, CASH = 0x237F428, 0x237F420
REGION, REGION_LEN = 0x237E000, 0x1800 + 4 * STRIDE
RUNS = os.path.expanduser("~/ballerburg-captures/runs")


def bank_addr(p):
    return BANK + p * STRIDE


def find_pid(run_id):
    want = ("WINEPREFIX=/root/run_%s" % run_id).encode()
    for d in filter(str.isdigit, os.listdir("/proc")):
        try:
            with open("/proc/%s/cmdline" % d, "rb") as f:
                if not f.read().split(b"\0")[0].lower().endswith(b"ballerburg.exe"):
                    continue
            with open("/proc/%s/environ" % d, "rb") as f:
                if want in f.read().split(b"\0"):
                    return int(d)
        except OSError:
            continue
    return None


def poll(run_id, hz):
    out = os.path.join(RUNS, run_id)
    pid = find_pid(run_id)
    if pid is None:
        sys.exit("no game process for run " + run_id)
    last, next_snap = None, 0.0
    with open("/proc/%d/mem" % pid, "rb", 0) as mem, open(out + "/poll.jsonl", "a", buffering=1) as log, \
            open(out + "/snap.bin", "ab") as snap:
        while os.path.exists(out + "/ready"):
            try:
                mem.seek(REGION)
                b = mem.read(REGION_LEN)
            except OSError:
                break
            now = time.time()
            cur = [struct.unpack_from("<i", b, a + p * STRIDE - REGION)[0] for a in (BANK, CASH) for p in range(4)]
            if cur != last:
                log.write(json.dumps({"t": round(now, 3), "bank": cur[:4], "cash": cur[4:]}) + "\n")
                last = cur
            if now >= next_snap:
                snap.write(struct.pack("<d", now) + b)
                snap.flush()
                next_snap = now + 1
            time.sleep(1 / hz)


def selfcheck():
    assert [hex(bank_addr(p)) for p in range(4)] == ["0x237f428", "0x2380a34", "0x2382040", "0x238364c"]
    assert REGION <= CASH and bank_addr(3) + 4 <= REGION + REGION_LEN
    print("econ_poll selfcheck ok")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("run_id", nargs="?")
    ap.add_argument("--hz", type=float, default=20)
    ap.add_argument("--selfcheck", action="store_true")
    a = ap.parse_args()
    if a.selfcheck:
        selfcheck()
    elif a.run_id:
        poll(a.run_id, a.hz)
    else:
        ap.error("RUN_ID or --selfcheck")
