#!/usr/bin/env python3
"""Conditional probes for gdb_trace.py. Used inside gdb when TRACE_PROBES names a JSON file under /out.

{"probes": [{"at": "0x4014a1", "name": "k0", "if": "$edi == -1", "max": 20,
             "log": {"t_minus_1": "*(unsigned int*)($ecx)", "table": "$esi"}}],
 "watches": [{"at": "0x237f49a", "size": 1, "mode": "w", "name": "alarm", "max": 50, "log": {}}],
 "polls":  [{"name": "gold", "every": 1.0, "changes": true, "log": {"g0": "*(int*)0x237f428"}}]}

at: code address. if: gdb expression, the hit is dropped unless it is 1. log: gdb integer expressions, or "hex:<addr expr>:<n>" for n bytes.
polls: read every N game seconds from the frame hook; with "changes" only when a value differs from the last one.
Events: "probe" / "poll" in trace.jsonl, "probe_totals" at the end. Reads only: nothing in the game is written.
`--selfcheck` checks the parser without gdb.
"""
import json
import sys

SIZES = {1: "unsigned char", 2: "unsigned short", 4: "unsigned int"}


def parse(text):
    conf = json.loads(text)
    unknown = set(conf) - {"probes", "watches", "polls"}
    if unknown:
        raise ValueError("unknown keys %s" % sorted(unknown))
    for p in conf.get("probes", []) + conf.get("watches", []):
        p["va"] = int(p["at"], 16)
        p.setdefault("name", p["at"])
        p.setdefault("max", 50)
        p.setdefault("log", {})
    for w in conf.get("watches", []):
        w.setdefault("size", 4)
        w.setdefault("mode", "w")
        if w["size"] not in SIZES or w["mode"] not in ("r", "w", "a") or w["va"] % w["size"]:
            raise ValueError("bad watch %r" % w)
    if len(conf.get("watches", [])) > 4:
        raise ValueError("x86 has 4 debug registers: at most 4 watches")
    for p in conf.get("polls", []):
        p.setdefault("every", 1.0)
        p.setdefault("changes", False)
    return conf


def install(path, log, inf, st):
    """Set the probes; returns (poll, totals): poll() is called once per frame, totals() at the end."""
    import gdb
    conf = parse(open(path).read())
    count = {}

    def value(expr):
        try:
            if expr.startswith("hex:"):
                _, addr, n = expr.split(":")
                return bytes(inf.read_memory(int(gdb.parse_and_eval("(unsigned int)(%s)" % addr)), int(n, 0))).hex()
            return int(gdb.parse_and_eval(expr))
        except gdb.error as e:
            return "error: " + str(e)[:80]

    def fire(p, kind):
        count[p["name"]] = count.get(p["name"], 0) + 1
        if count[p["name"]] > p["max"]:
            return
        log("probe", kind=kind, name=p["name"], n=count[p["name"]], eip=hex(value("(unsigned int)$eip")),
            **{k: value(v) for k, v in p["log"].items()})

    class Code(gdb.Breakpoint):
        def __init__(self, p):
            super().__init__("*%#x" % p["va"], internal=True)
            self.silent, self.p = True, p

        def stop(self):
            if self.p.get("if") and value(self.p["if"]) != 1:   # gdb ignores .condition on a class with stop()
                return False
            fire(self.p, "break")
            return False

    class Data(gdb.Breakpoint):
        def __init__(self, w):
            mode = {"r": gdb.WP_READ, "w": gdb.WP_WRITE, "a": gdb.WP_ACCESS}[w["mode"]]
            super().__init__("*(%s *)%#x" % (SIZES[w["size"]], w["va"]), gdb.BP_WATCHPOINT, mode, internal=True)
            self.silent, self.p = True, w

        def stop(self):
            fire(self.p, "watch")
            return False

    for p in conf.get("probes", []):
        Code(p)
    for w in conf.get("watches", []):
        Data(w)
    polls = conf.get("polls", [])

    def poll():
        for p in polls:
            if st["game_s"] < p.get("_next", 0):
                continue
            p["_next"] = st["game_s"] + p["every"]
            now = {k: value(v) for k, v in p["log"].items()}
            if p["changes"] and now == p.get("_last"):
                continue
            p["_last"] = now
            log("poll", name=p["name"], **now)

    return poll, lambda: log("probe_totals", hits=count,
                             zero=[p["name"] for p in conf.get("probes", []) + conf.get("watches", []) if p["name"] not in count])


def selfcheck():
    c = parse('{"probes":[{"at":"0x401000"}],"watches":[{"at":"0x237f49a","size":1}],"polls":[{"name":"a","log":{}}]}')
    assert c["probes"][0]["va"] == 0x401000 and c["probes"][0]["max"] == 50
    assert c["watches"][0]["mode"] == "w" and c["polls"][0]["every"] == 1.0
    for bad in ('{"x":1}', '{"watches":[{"at":"0x401001","size":4}]}', '{"watches":[' + ",".join(['{"at":"0x401000"}'] * 5) + ']}'):
        try:
            parse(bad)
        except ValueError:
            continue
        raise AssertionError(bad)
    print("selfcheck ok: gdb_probe parser")


if __name__ == "__main__":
    if "--selfcheck" not in sys.argv:
        sys.exit(__doc__)
    selfcheck()
