#!/usr/bin/env python3
"""Trace the game from process start (P1.14fca, P1.11gb). Sourced by gdb, see start_trace.sh.

Breaks where the C runtime has a new per-thread block (0x4bebf4 main thread, 0x4bec7f other threads) or looks it up (0x4bec69, esi = block) and puts a hardware
write watch on block + 0x68; counts hits of extra code addresses ($START_BREAK, comma separated). One JSON object per line in $TRACE_OUT.
"""
import json
import os
import struct
import sys
import time

NEW_BLOCK = (0x4BEBF4, 0x4BEC7F, 0x4BEC69)   # new main block, new thread block, block of the running thread (getptd)
READERS = (0x4B8376, 0x4BE5BC)     # the call through +0x68, and the test before it


def trace():
    import gdb
    out = open(os.environ["TRACE_OUT"], "w", buffering=1)
    t0, blocks, hits = time.time(), {}, {}
    inf = gdb.selected_inferior()

    def reg(n):
        return int(gdb.parse_and_eval("(unsigned int)$" + n))

    def dword(a):
        return struct.unpack("<I", bytes(inf.read_memory(a, 4)))[0]

    def log(ev, **kw):
        out.write(json.dumps(dict(ev=ev, t=round(time.time() - t0, 2), **kw)) + "\n")

    class Watch(gdb.Breakpoint):
        def __init__(self, block):
            super().__init__("*(unsigned int *)%#x" % (block + 0x68), gdb.BP_WATCHPOINT, gdb.WP_WRITE, internal=True)
            self.silent, self.block = True, block

        def stop(self):
            log("write", block=hex(self.block), value=hex(dword(self.block + 0x68)), eip=hex(reg("eip")),
                stack=[hex(dword(reg("esp") + 4 * i)) for i in range(8)])
            return False

    class Code(gdb.Breakpoint):
        def __init__(self, va):
            super().__init__("*%#x" % va, internal=True)
            self.silent, self.va = True, va

        def stop(self):
            hits[hex(self.va)] = n = hits.get(hex(self.va), 0) + 1
            if self.va in NEW_BLOCK:
                b = reg("esi")
                if b in blocks or not b:
                    return False
                log("block", at=hex(self.va), block=hex(b), value=hex(dword(b + 0x68)) if b else None, thread=gdb.selected_thread().ptid[1])
                if b and b not in blocks and len(blocks) < 4:
                    blocks[b] = None
                    pending.append(b)
                    return True       # a watch cannot be set inside stop()
            elif n <= 20:
                block = reg("eax")
                log("hit", at=hex(self.va), ret=hex(dword(reg("esp"))), eax=hex(block),
                    value=hex(dword(block + 0x68)) if self.va in READERS else None)
            return False

    pending = []
    for va in NEW_BLOCK + READERS + tuple(int(x, 16) for x in os.environ.get("START_BREAK", "").split(",") if x):
        Code(va)
    log("armed", image=bytes(inf.read_memory(0x400000, 2)).decode("latin1"))
    while True:
        try:
            gdb.execute("continue", to_string=True)
        except (KeyboardInterrupt, gdb.error) as e:
            log("stopped", why=str(e)[:80])
            break
        if not pending:
            break
        while pending:
            Watch(pending.pop())
    try:
        log("end", hits=hits, blocks={hex(b): hex(dword(b + 0x68)) for b in blocks})
        for b in gdb.breakpoints() or ():
            b.delete()
        gdb.execute("detach", to_string=True)
    except gdb.error as e:
        log("end", hits=hits, why=str(e)[:80])


if "--selfcheck" in sys.argv:
    exe = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "extracted", "exe", "Ballerburg.exe")
    d = open(exe, "rb").read()
    # the runtime reads the TLS index at both places: push dword ptr [0x538a00]
    for va in NEW_BLOCK[:2]:
        assert d[va - 0x400000:va - 0x400000 + 6] == bytes.fromhex("ff35008a5300"), hex(va)
    assert d[0x4BEC69 - 0x400000:][:2] == bytes.fromhex("85f6")
    assert d[0x4B8376 - 0x400000:][:3] == bytes.fromhex("ff5068") and d[0x4BE5BC - 0x400000:][:4] == bytes.fromhex("83786800")
    print("selfcheck ok: gdb_start break points")
elif "TRACE_OUT" in os.environ:
    trace()
else:
    sys.exit(__doc__)
