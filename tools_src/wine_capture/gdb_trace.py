#!/usr/bin/env python3
"""gdb tracer for a running Ballerburg.exe (P7.1). Sourced by gdb inside the capture container.

Writes one JSON object per event to $TRACE_OUT: numbers and code addresses only, no game data blocks.
Optional: TRACE_SEED=<n> replaces the argument of the level-load srand call (marked in the log).
Optional: TRACE_WATCH=addr:len:r|w|a,...  hardware watchpoints (x86: at most 4 in all), event "watch".
Optional: TRACE_BREAK=addr,...           extra breakpoints, event "break" (registers + 8 stack dwords).
          addr@k:off:n[:p] (k = stack slot or register name, e.g. edi) adds a memory dump to that break (P2.4p): n bytes at stack[k]+off, or at the dword
          stored at stack[k]+off when p is given; event "dump" with the bytes in hex (local trace only, not committed).
          addr?reg:off:mask:v1|v2|... (P4.1w) logs and dumps a hit only when (dword at reg+off) & mask is one of the values,
          e.g. 0x431616?edi:8:0x7ff:46|47|109|122|123|76 (object walker, model index in [rec+8]).
TRACE_HITS=<n> (default 50) caps the logged hits per watch/break; later hits are only counted.
TRACE_BUCKET_S=<s> (default 0 = off) also counts every hit per (watch/break, eip, game-time bucket of s seconds);
the counts are logged once at the end as event "buckets" (rows: name, eip, bucket start s, hits).
`--selfcheck` (plain Python, no gdb) asserts that the trace points are the expected instructions.
"""
import collections
import json
import os
import struct
import sys

P_STRIDE, T_STRIDE = 0x160C, 0x24
# va: (name, first bytes of the instruction there)
POINTS = {
    0x411EE0: ("srand", "558bec8b4508"),
    0x437D22: ("scatter_done", None),          # return address of the scatter call at 0x437d1d
    0x4063C0: ("height_writer", "83ec1853"),   # P4.4f
    0x406730: ("order", "83ec0853"),           # P4.7: (p, weapon, x, y, mode)
    0x4204D5: ("endpoint", "c3"),              # P4.7c: ret of FUN_004202d0(p, axis, slot, cell)
    0x4013F0: ("scatter_enter", None),         # P4.2: FUN_004013f0(tre, work, count), entry (P7.3b)
    0x44D0C0: ("obj_store", None),             # P4.2d: FUN_0044d0c0(x, height, y, layer), one per scatter point (P7.3b)
    0x44E360: ("shot_start", "83ec088b4c240c"),
    0x44E850: ("frame", "51d9056cbe5300"),
    0x406E60: ("shot_in", "8b4424048b4c241c"),  # P4.3: (type, power, x, y, z, heading, elevation)
    0x4070B1: ("shot_out", "c3"),              # its ret: the predicted flight up to the first hit
    0x40A4C3: ("flight", "0fbf06"),            # after the live per-tick step FUN_004a0090(esi, tick)
    0x405C20: ("removal", "83ec18a0"),         # P4.5l: FUN_00405c20(owner, cell, mode); logs the cell word (type = word >> 10)
    0x403820: ("hit", "8b54240483ec40"),       # P4.4k: FUN_00403820(id): hit or damage; id = owner<<16 | cell (class 0x100000)
    0x403BD8: ("dhit_after", "8b44242825ff0000"),  # P7.5: after the direct durability store 0x403bd2 (mov [ebx+0x237f4f2], al)
    0x405A0E: ("area_after", "0f83c701000085db"),  # P7.5: after the area durability store 0x405a08 (mov [ebp+0x237f4f2], cl); ebp = owner*0x160c+cell*12
}
AREA_DMG_TABLE = 0x535190                      # P4.4b: timed area damage byte per cell type
DIRECT_DMG_TABLE = 0x5356F7                    # direct damage table, 10 bytes per t (P4.4b)
REMOVAL_WORD = 0x237F4EE                       # cell word of FUN_00405c20: [0x237f4ee + owner*0x160c + cell*12] (verified, P4.5l)
LEVEL_SRAND_RET = 0x40DE99                     # return address of the srand call at 0x40de94
HEIGHT_GRID_PTR = 0x2398518                    # P4.2b: dword pointer to the 128x128 height grid (2-byte cells, row stride 0x80)
GRID_BYTES = 0x8000
LIMIT_BYTE = 0x239997F                         # P4.5l sec. 6: time limit in minutes per side, byte at + side*0x144
PALACE_CELLS = 214                             # cell records of 12 bytes from REMOVAL_WORD up to the track records at 0x237ff00
LOSER_FLAG = 0x2380A1D                         # per side + side*0x160c (P4.5l)


def parse_spec(watch, brk):
    """'0x221ec80:4:r,...' and '0x401000,...' -> ([(va, size, mode)], [va]); '-' or '' means none."""
    ws, bs = [], []
    for item in (watch or "-").split(","):
        if item.strip() in ("", "-"):
            continue
        va, size, mode = item.split(":")
        va, size = int(va, 16), int(size)
        if size not in (1, 2, 4) or mode not in ("r", "w", "a") or va % size:
            raise ValueError("bad watch %r (len 1/2/4, aligned, mode r/w/a)" % item)
        ws.append((va, size, mode))
    for item in (brk or "-").split(","):
        if item.strip() not in ("", "-"):
            bs.append(int(item.split("@")[0].split("?")[0], 16))
    if len(ws) > 4:
        raise ValueError("x86 has 4 debug registers: at most 4 watches")
    return ws, bs


REG_NAMES = ("eax", "ebx", "ecx", "edx", "esi", "edi", "ebp")


def parse_dumps(brk):
    """'0x5031e76@1:0:320,0x5031e76@1:0x12c:192:p,0x50339ea@edi:0xc:192:p' -> {va: [(k, off, n, p)]}.
    k is a stack slot (int), a register name (base = register value) or abs (P4.1v: off is the address)."""
    out = {}
    for item in (brk or "-").split(","):
        if "@" not in item:
            continue
        va, spec = item.split("@")
        f = spec.split(":")
        k = f[0] if f[0] in REG_NAMES or f[0] in ("abs", "esp") else int(f[0])
        off, n = int(f[1], 0), int(f[2], 0)
        if (not isinstance(k, str) and not 0 <= k < 8) or n <= 0 or n > 4096:
            raise ValueError("bad dump %r" % item)
        out.setdefault(int(va, 16), []).append((k, off, n, len(f) > 3 and f[3] == "p"))
    return out


def parse_filters(brk):
    """'0x431616?edi:8:0x7ff:46|47' -> {va: (reg, off, mask, {values})} (P4.1w record filter for a break point)."""
    out = {}
    for item in (brk or "-").split(","):
        if "?" not in item:
            continue
        va, flt = item.split("?", 1)
        reg, off, mask, vals = flt.split(":")
        if reg not in REG_NAMES:
            raise ValueError("bad filter register %r" % item)
        out[int(va, 16)] = (reg, int(off, 0), int(mask, 0), {int(v, 0) for v in vals.split("|")})
    return out


def selfcheck():
    exe = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "extracted", "exe", "Ballerburg.exe")
    d = open(exe, "rb").read()
    for va, (name, want) in POINTS.items():
        if want:
            got = d[va - 0x400000:][: len(want) // 2].hex()
            assert got == want, (hex(va), name, got)
    for at, target in ((0x437D1D, 0x4013F0), (0x40DE94, 0x411EE0)):
        o = at - 0x400000
        assert d[o] == 0xE8 and at + 5 + struct.unpack_from("<i", d, o + 1)[0] == target, hex(at)
    assert parse_spec("0x221ec80:4:r,0x221efc4:2:a", "0x4063c0") == ([(0x221EC80, 4, "r"), (0x221EFC4, 2, "a")], [0x4063C0])
    # the cell-word displacement inside FUN_00405c20 (mov di, [eax+0x237f4ee]; the second word is +2)
    assert d[0x405C61 - 0x400000:][:7].hex() == "668bb8eef43702", "FUN_00405c20 cell word"
    assert d[0x405C68 - 0x400000:][:7].hex() == "668b80f0f43702", "FUN_00405c20 cell word 2"
    assert parse_spec("-", "") == ([], [])
    assert parse_spec("-", "0x5031e76@1:0:320,0x5031e76") == ([], [0x5031E76, 0x5031E76])
    assert parse_dumps("0x5031e76@1:0x12c:192:p,0x501b940") == {0x5031E76: [(1, 0x12c, 192, True)]}
    assert parse_dumps("0x4241f0@abs:0x237ff00:64") == {0x4241F0: [("abs", 0x237FF00, 64, False)]}
    assert parse_dumps("0x50339ea@edi:0xc:192:p") == {0x50339EA: [("edi", 0xC, 192, True)]}
    assert parse_dumps("0x5031e76@abs:0x2398518:4:p") == {0x5031E76: [("abs", 0x2398518, 4, True)]}
    assert parse_filters("0x431616?edi:8:0x7ff:46|47|0x6d|122|123|76,0x431616@edi:0:256") == {
        0x431616: ("edi", 8, 0x7FF, {46, 47, 0x6D, 122, 123, 76})}
    assert parse_spec("-", "0x431616?edi:8:0x7ff:46") == ([], [0x431616])
    # P4.1w: the object walker of FUN_00431610 starts with "mov edi,[esp+0xc]" (431612); edi is valid after it (431616: xor esi,esi)
    assert d[0x431616 - 0x400000:][:2].hex() == "33f6", "object walker filter point"
    assert d[0x431612 - 0x400000:][:4].hex() == "8b7c240c", "object walker argument load"
    for bad in ("0x221ec81:4:r", "0x10:3:r", "0x10:4:x", ",".join(["0x10:4:r"] * 5)):
        try:
            parse_spec(bad, "-")
        except ValueError:
            continue
        raise AssertionError(bad)
    print("gdb_trace selfcheck: ok (%d trace points, watch/break spec parser)" % len(POINTS))


def trace():
    import time
    import gdb
    out = open(os.environ["TRACE_OUT"], "w", buffering=1)
    limit = float(os.environ["TRACE_SECONDS"])
    seed = os.environ.get("TRACE_SEED", "-")
    inf = gdb.selected_inferior()
    cap = int(os.environ.get("TRACE_HITS", "50"))
    st = {"frames": 0, "game_s": 0.0, "t0": time.time(), "loaded": False}

    probe_poll = probe_totals = None

    def mem(a, f):
        v = struct.unpack("<" + f, bytes(inf.read_memory(a, struct.calcsize("<" + f))))
        return v[0] if len(v) == 1 else list(v)

    def log(ev, **kw):
        kw.update(ev=ev, frame=st["frames"], game_s=round(st["game_s"], 3), wall_s=round(time.time() - st["t0"], 3))
        out.write(json.dumps(kw) + "\n")

    def levels():
        return [mem(0x2219B97 + 0x48 * i, "b") for i in range(4)]

    state_s = float(os.environ.get("TRACE_STATE_S", "0") or 0)   # P4.5m: time-limit and loser state every N game s
    grid_s = float(os.environ.get("TRACE_GRID_S", "0") or 0)     # P4.4k: height-grid snapshots every N game s and per shot
    # P7.7: optional time limit in minutes, written to all four side bytes once the level is loaded (debugger poke,
    # same kind as TRACE_SEED). Unset = the game's own value. Used to reach the time-limit round end in a short run.
    limit_min = int(os.environ["TRACE_LIMIT_MIN"]) if os.environ.get("TRACE_LIMIT_MIN", "") else None
    # P7.7: optional palace durability, written once at 5 game seconds to every palace cell (type 29) of every side
    # (debugger poke like TRACE_LIMIT_MIN, logged as "palace_dur_set"), so that one hit removes a palace.
    palace_dur = int(os.environ["TRACE_PALACE_DUR"]) if os.environ.get("TRACE_PALACE_DUR", "") else None
    grid_dir = os.path.join(os.path.dirname(os.environ["TRACE_OUT"]), "grid")
    def log_state():
        log("state", limit_min=[mem(LIMIT_BYTE + 0x144 * s, "B") for s in range(4)],
            loser=[mem(LOSER_FLAG + 0x160C * s, "B") for s in range(4)],
            player=mem(0x2378C77, "B"), chapter=mem(0x2378C75, "B"), level=mem(0x2378C76, "B"),
            side_goal=[mem(0x2399989 + 0x144 * s, "B") for s in range(4)])
    def snap_grid(tag):
        if not os.path.isdir(grid_dir):
            os.makedirs(grid_dir)
        ptr = mem(HEIGHT_GRID_PTR, "I")
        try:
            data = bytes(inf.read_memory(ptr, GRID_BYTES))
        except gdb.error as e:
            log("grid", error=str(e)[:120], ptr=hex(ptr))
            return
        name = "%s_%06d_%09.3f.bin" % (tag, st["frames"], st["game_s"])
        with open(os.path.join(grid_dir, name), "wb") as f:
            f.write(data)
        log("grid", file=name, ptr=hex(ptr), n=len(data), tag=tag)
    hits = collections.Counter()

    def regs():
        return {r: int(gdb.parse_and_eval("(unsigned int)$" + r)) for r in
                ("eip", "eax", "ebx", "ecx", "edx", "esi", "edi", "ebp", "esp")}

    bucket_s = float(os.environ.get("TRACE_BUCKET_S", "0") or 0)
    buckets = collections.Counter()

    def probe(kind, name, **kw):
        hits[name] += 1
        r = regs()
        if bucket_s:
            buckets[(name, hex(r["eip"]), int(st["game_s"] // bucket_s) * bucket_s)] += 1
        if hits[name] > cap:
            return
        try:
            stack = mem(r["esp"], "8I")
        except gdb.error:
            stack = None
        log(kind, at=name, n=hits[name], regs={k: hex(v) for k, v in r.items()},
            stack=[hex(x) for x in stack] if stack else None, **kw)

    class Watch(gdb.Breakpoint):
        def __init__(self, va, size, mode):
            kinds = {"r": gdb.WP_READ, "w": gdb.WP_WRITE, "a": gdb.WP_ACCESS}
            ty = {1: "char", 2: "short", 4: "int"}[size]
            super().__init__("*(unsigned %s *)%#x" % (ty, va), gdb.BP_WATCHPOINT, kinds[mode], internal=True)
            self.silent, self.va, self.size, self.f = True, va, size, {1: "B", 2: "H", 4: "I"}[size]

        def stop(self):
            # eip is the instruction after the access (x86 data breakpoints trap after it)
            probe("watch", hex(self.va), value=mem(self.va, self.f))
            return False

    class Extra(gdb.Breakpoint):
        def __init__(self, va):
            super().__init__("*%#x" % va, internal=True)
            self.silent, self.va = True, va

        def stop(self):
            if self.va in flt:
                reg, off, mask, vals = flt[self.va]
                try:
                    v = mem(regs()[reg] + off, "I")
                except gdb.error:
                    return False
                if (v & mask) not in vals:
                    return False
            if self.va in flt:
                # P4.1w: a filtered break logs each record pointer once (first sight, with dumps) and keeps first/last game time
                key = (self.va, regs()["edi"])
                if key in seen_rec:
                    seen_rec[key][1] = round(st["game_s"], 3)
                    seen_rec[key][2] += 1
                    return False
                seen_rec[key] = [round(st["game_s"], 3), round(st["game_s"], 3), 1]
            probe("break", hex(self.va))
            if hits[hex(self.va)] <= cap:
                for k, off, n, ptr in dumps.get(self.va, ()):
                    dump(self.va, k, off, n, ptr)
            return False

    class Point(gdb.Breakpoint):
        def __init__(self, va, name):
            super().__init__("*%#x" % va)
            self.silent, self.name_ = True, name

        def stop(self):
            esp = int(gdb.parse_and_eval("(unsigned int)$esp"))
            n = self.name_
            if n == "frame":
                if st["loaded"]:
                    st["frames"] += 1
                    st["game_s"] += mem(0x53BE6C, "f")
                    if palace_dur is not None and st["game_s"] >= 5 and "palace_set" not in st:
                        st["palace_set"] = 1
                        for s in range(4):
                            for cell in range(PALACE_CELLS):
                                va = REMOVAL_WORD + s * P_STRIDE + cell * 12
                                if mem(va, "H") >> 10 == 29:
                                    log("palace_dur_set", side=s, cell=cell, before=mem(va + 4, "B"), value=palace_dur)
                                    inf.write_memory(va + 4, bytes([palace_dur & 0xFF]))
                    if state_s and st["game_s"] >= st.get("next_state", 0):
                        st["next_state"] = st["game_s"] + state_s
                        log_state()
                    if probe_poll:
                        probe_poll()
                    if grid_s and st["game_s"] >= st.get("next_grid", 0):
                        st["next_grid"] = st["game_s"] + grid_s
                        snap_grid("t")
                    return st["game_s"] >= limit
                return False
            if n == "hit":
                fid = mem(esp + 4, "I")
                if not fid:
                    return False
                owner, cell = (fid >> 16) & 3, fid & 0xFFFF
                va = REMOVAL_WORD + owner * P_STRIDE + cell * 12
                rec = mem(0x23C1EA8, "I")                      # hit record (P4.4d): its first word is t
                try:
                    t = mem(rec, "h") if 0 <= rec < 0x80000000 else -1
                except gdb.error:
                    t = -1
                dmg = mem(0x5356F7 + 10 * t, "B") if 0 <= t <= 0x21 else None   # damage byte of the cell path (P4.4b)
                dur_before = mem(va + 4, "B")
                st["pend"] = {"id": fid, "dur_before": dur_before, "t": t, "dmg": dmg}   # P7.5: the store is read at dhit_after
                log(n, id=hex(fid), cls=hex(fid & 0xF00000), owner=owner, cell=cell, cell_va=hex(va),
                    word=[hex(x) for x in mem(va, "2H")], dur=dur_before, t=t, dmg=dmg,
                    tick=mem(0x2378C54, "i"), game_s=round(st["game_s"], 3))
                return False
            if n == "dhit_after":   # P7.5: durability after a direct hit (not reached when the hit removes the cell)
                pend = st.get("pend")
                if pend is None or (pend["id"] & 0xF00000) != 0x100000:
                    return False
                st["pend"] = None
                fid = pend["id"]
                owner, cell = (fid >> 16) & 3, fid & 0xFFFF
                va = REMOVAL_WORD + owner * P_STRIDE + cell * 12
                log(n, id=hex(fid), owner=owner, cell=cell, cell_va=hex(va), word=[hex(x) for x in mem(va, "2H")],
                    dur_before=pend["dur_before"], dur_after=mem(va + 4, "B"), t=pend["t"], dmg=pend["dmg"],
                    game_s=round(st["game_s"], 3))
                return False
            if n == "area_after":   # P7.5: area durability after the store; ebp = owner*0x160c + cell*12 (P4.4b)
                off = int(gdb.parse_and_eval("(unsigned int)$ebp")) & 0xFFFFFFFF
                if off >= 2 * P_STRIDE:   # two players, stride 0x160c
                    return False
                va = REMOVAL_WORD + off
                word = mem(va, "H")
                typ = word >> 10
                log(n, owner=off // P_STRIDE, cell=(off % P_STRIDE) // 12, cell_va=hex(va), word=hex(word), type=typ,
                    dur_after=mem(va + 4, "B"), dmg=mem(AREA_DMG_TABLE + typ, "B") if typ <= 0x21 else None,
                    game_s=round(st["game_s"], 3))
                return False
            if n == "flight":
                r = int(gdb.parse_and_eval("(unsigned int)$esi"))
                log(n, rec=r - 0x23A4314, tick=mem(0x2378C54, "i"), w=mem(r, "15h"))
                return False
            ret, a = mem(esp, "I"), mem(esp + 4, "7i")
            if n == "srand":
                kw = {"ret": hex(ret), "seed": a[0] & 0xFFFFFFFF}
                if ret == LEVEL_SRAND_RET and seed != "-":
                    inf.write_memory(esp + 4, struct.pack("<I", int(seed) & 0xFFFFFFFF))
                    kw["forced"] = int(seed)
                log(n, **kw)
            elif n == "scatter_done":
                st["loaded"] = True
                log(n, rand_state=mem(0x53C3B8, "I"))
                if limit_min is not None:
                    before = [mem(LIMIT_BYTE + 0x144 * s, "B") for s in range(4)]
                    for s in range(4):
                        inf.write_memory(LIMIT_BYTE + 0x144 * s, bytes([limit_min & 0xFF]))
                    log("limit_set", before=before, value=limit_min)
            elif n == "order":
                log(n, ret=hex(ret), p=a[0], weapon=a[1], x=a[2], y=a[3], mode=a[4])
            elif n == "scatter_enter":
                log(n, ret=hex(ret), count=a[2], rand_state=mem(0x53C3B8, "I"))
            elif n == "obj_store":
                log(n, ret=hex(ret), x=a[0], height=a[1], y=a[2], layer=a[3])
            elif n == "shot_in":
                if grid_s:
                    snap_grid("s")
                pl = mem(0x2378C77, "b")
                log(n, ret=hex(ret), type=a[0], power=a[1], x=a[2], y=a[3], z=a[4], head=a[5], elev=a[6],
                    tick=mem(0x2378C54, "i"), player=pl, base_wind=mem(0x2399868, "2i"),
                    gravity=mem(0x239996C + pl * 0x144, "h"))
                w = mem(0x2384C60, "512i")
                if w != st.get("wind"):
                    st["wind"] = w
                    log("wind_table", w=w)
                if "sine" not in st:
                    st["sine"] = 1
                    log("sine_table", w=mem(mem(0x2385498, "I"), "4096h"))
            elif n == "shot_out":
                log(n, steps=mem(0x23B4324, "i"), rec=mem(0x23B4334, "18h"))
            elif n == "endpoint":
                p, _axis, slot, cell = a[:4]
                r = 0x237FF00 + p * P_STRIDE + slot * T_STRIDE
                log(n, ret=hex(ret), p=p, axis=a[1], slot=slot, cell=cell, op=mem(r + 2, "H") >> 10,
                    track=mem(r, "18H"), x=mem(r + 0x18, "h"), z=mem(r + 0x1A, "h"),
                    entry=mem(0x23800D4 + p * P_STRIDE + cell * 4, "I"))
            elif n == "removal":
                owner, cell = a[0], a[1]
                va = REMOVAL_WORD + owner * P_STRIDE + cell * 12
                w = mem(va, "2H")
                st["removals"] = st.get("removals", 0) + 1
                if st["removals"] > cap:
                    return False
                log(n, ret=hex(ret), owner=owner, cell=cell, mode=a[2], cell_va=hex(va), word=[hex(x) for x in w],
                    type=w[0] >> 10, flags=hex(w[1] & 0xC000), tick=mem(0x2378C54, "i"), player=mem(0x2378C77, "b"),
                    chapter=mem(0x2378C75, "b"), level=mem(0x2378C76, "b"))
            elif n == "shot_start":
                q = 0x237F478 + a[0] * P_STRIDE
                log(n, ret=hex(ret), p=a[0], slot=a[1], arg=a[2], aim=mem(q, "3b"),
                    record=mem(0x237F4EE + a[0] * P_STRIDE + a[1] * 12, "6H"), wind=mem(0x53649B, "b"))
            else:
                log(n, ret=hex(ret), args=a[:5])
            return False

    for c in ("set pagination off", "set confirm off", "set print thread-events off",
              "handle all nostop noprint pass", "handle SIGINT stop print nopass"):
        gdb.execute(c, to_string=True)
    for va, (name, want) in POINTS.items():
        if want:
            got = bytes(inf.read_memory(va, len(want) // 2)).hex()
            if got != want:
                raise gdb.GdbError("unexpected code at %#x: %s" % (va, got))
        Point(va, name)
    def dump(va, k, off, n, ptr):
        try:
            r = regs()
            base = (0 if k == "abs" else r[k] if isinstance(k, str) else mem(r["esp"] + 4 * k, "I")) + off
            addr = mem(base, "I") if ptr else base
            data = bytes(inf.read_memory(addr, n)).hex()
            log("dump", at=hex(va), k=k, off=hex(off), ptr=ptr, addr=hex(addr), n=n, hex=data)
        except gdb.error as e:
            log("dump", at=hex(va), k=k, off=hex(off), ptr=ptr, error=str(e)[:120])

    watches, breaks = parse_spec(os.environ.get("TRACE_WATCH", "-"), os.environ.get("TRACE_BREAK", "-"))
    dumps = parse_dumps(os.environ.get("TRACE_BREAK", "-"))
    flt = parse_filters(os.environ.get("TRACE_BREAK", "-"))
    seen_rec = {}
    for va, size, mode in watches:
        Watch(va, size, mode)
    for va in breaks:
        Extra(va)
    if os.environ.get("TRACE_PROBES"):                      # conditional probes and polls, see gdb_probe.py
        sys.path.insert(0, "/tool")
        import gdb_probe
        probe_poll, probe_totals = gdb_probe.install(os.environ["TRACE_PROBES"], log, inf, st)
    log("armed", level_bytes=levels(), seed_option=seed, watch=[[hex(v), z, m] for v, z, m in watches],
        extra=[hex(v) for v in breaks])
    gdb.execute("continue", to_string=True)
    try:
        # P4.7c: byte v = [0x2399882 + side*0x144] with its neighbours, for side 0..3, and the current player index
        log("probe_counts", hits=dict(hits))
        if probe_totals:
            probe_totals()
        log("records", rows=[[hex(va), hex(ptr), a, b, n] for (va, ptr), (a, b, n) in sorted(seen_rec.items(), key=lambda kv: kv[1][0])])
        if bucket_s:
            log("buckets", bucket_s=bucket_s, rows=[[n, e, b, c] for (n, e, b), c in sorted(buckets.items())])
        log("end", side_bytes=[mem(0x2399880 + 0x144 * i, "12B") for i in range(4)], player=mem(0x2378C77, "b"),
            level_bytes=levels(), reason="limit" if st["game_s"] >= limit else "interrupted or exited")
    except gdb.error:
        log("end", reason="process gone")
    for b in gdb.breakpoints() or ():
        b.delete()
    try:
        gdb.execute("detach", to_string=True)
    except gdb.error:
        pass


if "--selfcheck" in sys.argv:
    selfcheck()
elif "TRACE_OUT" in os.environ:
    trace()
else:
    sys.exit(__doc__)
