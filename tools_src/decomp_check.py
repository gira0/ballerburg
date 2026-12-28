#!/usr/bin/env python3
"""L2 check of a P9 module's C reconstruction against the emulated original. Shared by all P9 modules.

  python3 -I tools_src/decomp_check.py P9.01                  # build module P9.01, run its vectors, print the levels
  python3 -I tools_src/decomp_check.py P9.01 --verbose        # one line per function (addresses and counts only)
  python3 -I tools_src/decomp_check.py P9.01 --record         # write the l1 / l2 lists into tracker/decomp/P9.01.json
  python3 -I tools_src/decomp_check.py P9.01 --c-dir DIR      # use another folder of C (for tests)
  python3 -I tools_src/decomp_check.py --all                  # every module with vectors, one build, all levels
  python3 -I tools_src/decomp_check.py --all --record         # the same, and write l1/l2 of every module
  python3 -I tools_src/decomp_check.py --selfcheck            # built-in tests: a correct and a wrong isqrt

Levels (per function, docs/decompile-c.md):
  L1  the body is written (no TODO_BODY) and the module compiles with gcc.
  L2  L1, every function it calls is itself written and runnable (a function of any P9 module counts, once that
      module's C is written too; bridge_/lib_ calls and unwritten code do not), at least one vector exists, and no
      vector mismatches. A mismatch is a return value or any byte of the module's "ranges" (tracker/decomp/P9.NN.json)
      that differs after the call. All modules are built into one library, so cross-module calls run the C of the
      other module. The ranges compared and copied for a vector are those of its module and of every module it
      reaches through calls.
  Float parameters (C type float) are passed as float: the vector gives their 32-bit pattern. Functions that
  return float are not run (L1 only).

The C is game-derived and comes from a checkout of the private repo gira0/ballerburg-og (next to this repo, or
$BALLERBURG_OG); its manifest.json lists the files of each module. The original runs in the emulator
(tools_src/removal_callees.py Machine, made-up inputs from the vectors). Vectors of a module are
tools_src/decomp_vectors/P9_NN.py, with:
  STUBS = {address: argc}          optional: leaf calls the emulator stubs (their return value is not set).
                                   A value of None runs the real code at that address instead of the base stub.
  def cases(m): yield dicts, one per vector:
      {"name": "f401820", "args": [...], "ecx": None, "ret": "u32", "setup": [(addr, bytes), ...]}
      name: the C function (its address is the hex in the name). args: integers (thiscall: self first, and
      "ecx": self). ret: u32 | i32 | u16 | i16 | u8 | bool | u64 | void (16-bit returns compare only the low 16 bits of EAX). setup: memory written before the call (emulator).
Only the module's "ranges" are compared and copied to the C arena, so a read outside them is a mismatch by design.
Counts and addresses only; no game bytes are printed or stored.
"""
import atexit
import ctypes
import importlib.util
import json
import os
import random
import re
import shutil
import struct
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
# checkout of the private repo gira0/ballerburg-og, which holds the C (default: next to this repo)
OG = os.environ.get("BALLERBURG_OG") or os.path.join(os.path.dirname(ROOT), "ballerburg-og")
TRACKER = os.path.join(ROOT, "tracker", "decomp")
VECTORS = os.path.join(HERE, "decomp_vectors")
EXE = os.path.join(ROOT, "extracted", "exe", "Ballerburg.exe")
ARENA_H = """#ifndef ARENA_H
#define ARENA_H
#include <stdint.h>
#include <stdbool.h>
#define ARENA_SIZE 0x2700000
extern uint8_t arena[ARENA_SIZE];
#define M8(a)   (*(uint8_t  *)(arena + (a)))
#define M16(a)  (*(uint16_t *)(arena + (a)))
#define M32(a)  (*(uint32_t *)(arena + (a)))
#define MI32(a) (*(int32_t  *)(arena + (a)))
#define MF(a)   (*(float    *)(arena + (a)))
#define TODO_BODY() __builtin_trap()
#endif
"""
ARENA_C = '#include "arena.h"\nuint8_t arena[ARENA_SIZE];\n'
ARENA_SIZE = 0x2700000
CALLEE = re.compile(r"\b(lib_\w+|bridge_\w+|f[0-9a-f]{6})\s*\(")
DEF = re.compile(r"^[A-Za-z_][\w \*]*?\b(f[0-9a-f]{6})\s*\([^;]*?\)\s*\{", re.M)


def load(path, name):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


rc = load(os.path.join(HERE, "removal_callees.py"), "removal_callees")


def body_of(src, start):
    """Text of the braces block that opens at the first '{' at or after start."""
    i = src.index("{", start)
    depth = 0
    for j in range(i, len(src)):
        if src[j] == "{":
            depth += 1
        elif src[j] == "}":
            depth -= 1
            if depth == 0:
                return src[i:j + 1]
    raise ValueError("unbalanced braces")


def scan(cdir):
    """Functions defined in the module's C: {name: (body, signature)}. TODO bodies are kept with their text."""
    funcs = {}
    for fn in sorted(os.listdir(cdir)):
        if not fn.endswith(".c"):
            continue
        src = open(os.path.join(cdir, fn), encoding="utf-8").read()
        for m in DEF.finditer(src):
            funcs[m.group(1)] = (body_of(src, m.end() - 1), src[m.start():m.end() - 1])
    return funcs


def returns_float(sig):
    return re.match(r"\s*(static\s+|inline\s+|extern\s+)*float\s", sig) is not None


def float_params(sig):
    """One flag per C parameter: True when it is a plain float (not a pointer)."""
    inner = sig[sig.index("(") + 1:sig.rindex(")")].strip()
    if inner in ("", "void"):
        return []
    return [re.fullmatch(r"\s*(const\s+)?float(\s+\w+)?\s*", p) is not None for p in inner.split(",")]


def ready_set(funcs):
    """Functions that are written, return no float, and call only ready functions (no bridge or lib code,
    no unwritten function of any module). funcs: {name: (body, signature)} over all modules."""
    ready = {n for n, (b, sig) in funcs.items() if "TODO_BODY" not in b and not returns_float(sig)}
    changed = True
    while changed:
        changed = False
        for n in list(ready):
            for callee in set(CALLEE.findall(funcs[n][0])):
                if callee != n and callee not in ready:
                    ready.discard(n)
                    changed = True
                    break
    return ready


def compile_module(cdir, out, tag):
    """Object files of one module's C (arena.c is not taken from the module: one arena is built for all)."""
    objs = []
    for f in sorted(os.listdir(cdir)):
        if not f.endswith(".c") or f == "arena.c":
            continue
        o = os.path.join(out, "%s_%s.o" % (tag, f[:-2]))
        subprocess.run(["gcc", "-c", "-O1", "-std=c99", "-fno-strict-aliasing", "-fwrapv", "-fPIC", "-w",
                        "-I", cdir, "-o", o, os.path.join(cdir, f)], check=True, capture_output=True)
        objs.append(o)
    return objs


def link(objs, out):
    """One shared library for every module; undefined symbols (bridge_, lib_, ...) become traps."""
    arena_c = os.path.join(out, "arena_all.c")
    with open(arena_c, "w") as f:
        f.write(ARENA_C)
    with open(os.path.join(out, "arena.h"), "w") as f:
        f.write(ARENA_H)
    arena_o = os.path.join(out, "arena_all.o")
    subprocess.run(["gcc", "-c", "-O1", "-std=c99", "-fPIC", "-w", "-I", out, "-o", arena_o, arena_c], check=True)
    objs = [arena_o] + objs
    undefined, defined = set(), set()
    for o in objs:
        for line in subprocess.run(["nm", o], capture_output=True, text=True, check=True).stdout.splitlines():
            parts = line.split()
            if len(parts) == 2 and parts[0] == "U":
                undefined.add(parts[1])
            elif len(parts) == 3 and parts[1] in "TDBRC":
                defined.add(parts[2])
    stubs = os.path.join(out, "stubs.c")
    with open(stubs, "w") as f:
        for name in sorted(undefined - defined):
            if name.startswith("_") or name in ("arena",):
                continue
            f.write("void %s(void) { __builtin_trap(); }\n" % name)
    so = os.path.join(out, "libmodule.so")
    subprocess.run(["gcc", "-shared", "-fPIC", "-w", "-o", so] + objs + [stubs], check=True)
    return ctypes.CDLL(so)


class Machine(rc.Machine):
    """The emulator of removal_callees with the vector module's stubs. A value of None in the module's STUBS
    removes a base stub, so the real code at that address runs (the base class writes a ret only at stubs)."""

    def __init__(self, exe, extra_stubs):
        merged = {**rc.Machine.STUBS, **extra_stubs}
        self.STUBS = {a: n for a, n in merged.items() if n is not None}
        super().__init__(exe)

def invoke(m, addr, args, ecx=None):
    x86 = m.x86
    esp = m.STOP + 0x10000
    m.w(esp, struct.pack("<%dI" % (len(args) + 1), m.STOP, *[a & 0xFFFFFFFF for a in args]))
    m.uc.reg_write(x86.UC_X86_REG_ESP, esp)
    # the x87 state is not reset by Machine.reset(): a stale tag word or status word changes the results
    # of the next call (found by P9.23: 51 of 64 rotations differed by one float ulp). Start every call empty,
    # with the CRT's control word (53-bit precision, 0x27f, as the EXE sets it at start-up).
    m.uc.reg_write(x86.UC_X86_REG_FPCW, 0x27F)
    m.uc.reg_write(x86.UC_X86_REG_FPSW, 0)
    m.uc.reg_write(x86.UC_X86_REG_FPTAG, 0xFFFF)
    if ecx is not None:
        m.uc.reg_write(x86.UC_X86_REG_ECX, ecx & 0xFFFFFFFF)
    m.uc.emu_start(addr, m.STOP, count=m.MOST)
    if m.uc.reg_read(x86.UC_X86_REG_EIP) != m.STOP:
        raise RuntimeError("did not return from %#x" % addr)
    return m.uc.reg_read(x86.UC_X86_REG_EAX), m.uc.reg_read(x86.UC_X86_REG_EDX)


def normal(ret, eax, edx):
    if ret in ("u32", "i32"):
        return eax & 0xFFFFFFFF
    if ret in ("u16", "i16"):
        return eax & 0xFFFF
    if ret in ("u8", "bool"):
        return 1 if (eax & 0xFF) else 0 if ret == "bool" else eax & 0xFF
    if ret == "u64":
        return ((edx & 0xFFFFFFFF) << 32) | (eax & 0xFFFFFFFF)
    return None


CTYPES = {"u32": ctypes.c_uint32, "i32": ctypes.c_uint32, "u16": ctypes.c_uint16, "i16": ctypes.c_uint16,
          "u8": ctypes.c_uint8, "bool": ctypes.c_uint8,
          "u64": ctypes.c_uint64, "void": None}


def read_ranges(task):
    data = json.load(open(os.path.join(TRACKER, task + ".json")))
    out = []
    for item in data.get("ranges", []):
        start, length = item.split("+")
        out.append((int(start, 16), int(length, 16)))
    return out, data


def run_case(m, lib, case, ranges, ready, sigs, stats, arena_ptr, unicorn):
    name = case["name"]
    if name not in ready:
        return                                    # not written, or calls code that cannot run here: no L2
    s = stats.setdefault(name, {"vectors": 0, "bad": 0, "first": None})
    ret = case.get("ret", "u32")
    addr = int(name[1:], 16)
    m.reset()
    for a, data in case.get("setup", []):
        m.w(a, data)
    # a list, not a dict: two ranges may start at the same address (a dict kept only one of them)
    before = [bytes(m.uc.mem_read(a, n)) for a, n in ranges]
    try:
        eax, edx = invoke(m, addr, case["args"], case.get("ecx"))
    except (RuntimeError, unicorn.UcError) as exc:
        s["first"] = s["first"] or ("emulator: %s" % exc)
        return
    after = [bytes(m.uc.mem_read(a, n)) for a, n in ranges]
    want = normal(ret, eax, edx)
    for (a, _), data in zip(ranges, before):
        ctypes.memmove(arena_ptr + a, data, len(data))
    fn = getattr(lib, name)
    fn.restype = CTYPES[ret]
    # thiscall: the object goes in ECX (emulator) and is the first C parameter; args never include it
    cargs = ([case["ecx"]] if case.get("ecx") is not None else []) + list(case["args"])
    flags = float_params(sigs[name]) + [False] * len(cargs)
    # a float parameter gets the value of its 32-bit pattern (ctypes would pass the bits as an integer)
    cvals, types = [], []
    for x, is_float in zip(cargs, flags):
        bits = x & 0xFFFFFFFF
        if is_float:
            cvals.append(struct.unpack("<f", struct.pack("<I", bits))[0])
            types.append(ctypes.c_float)
        else:
            cvals.append(bits)
            types.append(ctypes.c_uint32)
    fn.argtypes = types
    got = fn(*cvals)
    s["vectors"] += 1
    where = None
    if ret != "void" and normal(ret, got, 0) != want:
        where = "return %r != %r" % (got, want)
    for k, (a, n) in enumerate(ranges):
        c = ctypes.string_at(arena_ptr + a, n)
        if c != after[k]:
            i = next(i for i in range(n) if c[i] != after[k][i])
            where = where or "byte 0x%x: C %d, original %d" % (a + i, c[i], after[k][i])
            break
    if where:
        s["bad"] += 1
        s["first"] = s["first"] or (case.get("label", "vector %d" % s["vectors"]), where)


def report(task, levels, failures, stats, listed, verbose):
    l1 = [a for a in listed if levels[a] in ("L1", "L2")]
    l2 = [a for a in listed if levels[a] == "L2"]
    vecs = sum(s["vectors"] for s in stats.values())
    print("%s: L1 %d of %d, L2 %d of %d (vectors %d)" % (task or "module", len(l1), len(listed), len(l2),
                                                        len(listed), vecs))
    if verbose:
        for a in listed:
            s = stats.get("f%x" % a, {"vectors": 0})
            print("  0x%06x %s vectors %d" % (a, levels[a] or "-", s["vectors"]))
    for line in failures:
        print("  FAIL " + line)
    return l1, l2


def load_vectors(task):
    path = os.path.join(VECTORS, task.replace(".", "_") + ".py")
    return load(path, "vectors_" + task.replace(".", "_")) if os.path.isfile(path) else None


def check(entries, run):
    """Build every entry's C into one library, run the vectors of the tasks in run, and sort the functions
    into levels. entries: dicts with task, cdir, ranges, listed, vec (vector module or None).
    Returns {task: (levels, failures, stats)} for the tasks in run."""
    import unicorn
    out = tempfile.mkdtemp(prefix="decomp-check-")
    results = {}
    try:
        objs, good, funcs = [], [], {}
        for e in entries:
            try:
                objs += compile_module(e["cdir"], out, "m%d" % len(good))
            except subprocess.CalledProcessError as exc:
                print("%s: C does not compile (%s); its functions are L1 at most" % (
                    e["task"], " ".join(exc.cmd[-1:])))
                continue
            good.append(e)
            funcs[e["task"]] = scan(e["cdir"])
        lib = link(objs, out)
        arena_ptr = ctypes.addressof(ctypes.c_uint8.in_dll(lib, "arena"))
        allf, mod_of, sigs = {}, {}, {}
        for t, fs in funcs.items():
            for n, (body, sig) in fs.items():
                allf[n] = (body, sig)
                mod_of[n] = t
                sigs[n] = sig
        ready = ready_set(allf)
        by_task = {e["task"]: e for e in good}
        for e in good:
            if e["task"] not in run:
                continue
            # the modules this one reaches through calls: their ranges are copied and compared too
            reach, todo = {e["task"]}, [e["task"]]
            while todo:
                t = todo.pop()
                for n in funcs[t]:
                    for callee in CALLEE.findall(allf[n][0]):
                        u = mod_of.get(callee)
                        if u and u not in reach:
                            reach.add(u)
                            todo.append(u)
            ranges = []
            for t in sorted(reach):
                for r in by_task[t]["ranges"]:
                    if r not in ranges:
                        ranges.append(r)
            m = Machine(rc.Exe(EXE), e["vec"] and getattr(e["vec"], "STUBS", {}) or {})
            stats = {}
            if e["vec"] is not None:
                for case in e["vec"].cases(m):
                    run_case(m, lib, case, ranges, ready, sigs, stats, arena_ptr, unicorn)
            levels = {}
            for a in e["listed"]:
                n = "f%x" % a
                if n not in funcs[e["task"]] or "TODO_BODY" in funcs[e["task"]][n][0]:
                    levels[a] = ""
                    continue
                s = stats.get(n)
                levels[a] = "L2" if (s and s["vectors"] > 0 and s["bad"] == 0 and s["first"] is None) else "L1"
            failures = []
            for n, s in sorted(stats.items()):
                if s["bad"] or s["first"]:
                    failures.append("%s: %d of %d vectors differ; first: %s" % (n, s["bad"], s["vectors"],
                                                                              s["first"]))
            results[e["task"]] = (levels, failures, stats)
    finally:
        shutil.rmtree(out, ignore_errors=True)
    return results


def run_module(label, cdir, ranges, listed, vec_mod):
    """One module on its own (used by the selfcheck)."""
    entry = {"task": label, "cdir": cdir, "ranges": ranges, "listed": listed, "vec": vec_mod}
    return check([entry], {label})[label]


def module_dir(name, files, tmp):
    """The C of one module in a folder of its own, gathered from ballerburg-og's per-subsystem layout."""
    d = os.path.join(tmp, name)
    shutil.copytree(os.path.join(OG, "include"), d)
    for rel in files:
        shutil.copy(os.path.join(OG, rel), d)
    return d


def entries_all(override=None):
    """Every P9 module with a tracker record: its C folder, ranges, functions and vectors."""
    out = []
    manifest_path = os.path.join(OG, "manifest.json")
    if not os.path.isfile(manifest_path):
        sys.exit("missing " + manifest_path + ": clone gira0/ballerburg-og there or set BALLERBURG_OG")
    with open(manifest_path) as f:
        manifest = json.load(f)
    tmp = tempfile.mkdtemp(prefix="decomp-og-")
    atexit.register(shutil.rmtree, tmp, ignore_errors=True)
    for name in sorted(manifest):
        if not os.path.isfile(os.path.join(TRACKER, name + ".json")):
            continue
        ranges, data = read_ranges(name)
        cdir = module_dir(name, manifest[name], tmp)
        if override and override[0] == name:
            cdir = override[1]
        out.append({"task": name, "cdir": cdir, "ranges": ranges, "listed": [int(a, 16) for a in data["functions"]],
                    "vec": load_vectors(name), "data": data})
    return out


def main(argv):
    if "--selfcheck" in argv:
        return selfcheck()
    args = [a for a in argv if not a.startswith("--")]
    if not os.path.isfile(EXE):
        sys.exit("missing " + EXE + ": run ./setup.sh first")
    override = None
    if "--c-dir" in argv:
        if not args:
            sys.exit(__doc__)
        override = (args[0], argv[argv.index("--c-dir") + 1])
    if "--all" not in argv and not args:
        sys.exit(__doc__)
    entries = entries_all(override)
    names = {e["task"] for e in entries}
    run = names if "--all" in argv else {args[0]}
    if not run <= names:
        sys.exit("unknown module %s" % sorted(run - names))
    for e in entries:
        if e["task"] in run and e["vec"] is None:
            print("%s: no vector file tools_src/decomp_vectors/%s.py yet; L2 is 0" % (
                e["task"], e["task"].replace(".", "_")))
    results = check(entries, run)
    status = 0
    for e in entries:
        if e["task"] not in results:
            continue
        levels, failures, stats = results[e["task"]]
        l1, l2 = report(e["task"], levels, failures, stats, e["listed"], "--verbose" in argv)
        status = status or (1 if failures else 0)
        if "--record" in argv:
            data = e["data"]
            data["l1"] = ["0x%06x" % a for a in l1]
            data["l2"] = ["0x%06x" % a for a in l2]
            with open(os.path.join(TRACKER, e["task"] + ".json"), "w") as f:
                f.write(json.dumps(data, indent=1) + "\n")
            print("recorded l1 %d, l2 %d in tracker/decomp/%s.json" % (len(l1), len(l2), e["task"]))
    return status




GOOD_ISQRT = """uint32_t f401820(uint32_t n) {
    uint32_t rem = 0, root = 0, t; int i;
    for (i = 0; i < 16; i++) { rem = (rem << 2) | (n >> 30); n <<= 2; t = root * 4 + 1; root <<= 1;
        if (t <= rem) { rem -= t; root += 1; } }
    return root;
}
void f402970(void) { TODO_BODY(); }
"""


def selfcheck():
    """A correct isqrt must match the original on every vector and be L2; a wrong one must be caught.
    The TODO function must stay out of the levels."""
    import types
    if not os.path.isfile(EXE):
        print("selfcheck skipped: no " + EXE)
        return 0
    vec = types.ModuleType("selfcheck_vectors")
    vec.STUBS = {}

    def cases(m):
        for n in (0, 1, 2, 3, 4, 5, 15, 16, 17, 0xFFFF, 0x10000, 0x7FFFFFFF, 0x80000000, 0xFFFFFFFF):
            yield {"name": "f401820", "args": [n], "ret": "u32"}
        rnd = random.Random(7)
        for _ in range(200):
            yield {"name": "f401820", "args": [rnd.getrandbits(32)], "ret": "u32"}
    vec.cases = cases
    # an unstubbed address keeps the real code (not the ret the base class writes at stubs)
    unstub = Machine(rc.Exe(EXE), {0x4B7E9C: None})
    image = rc.Exe(EXE).read(0x4B7E9C, 1)
    if unstub.uc.mem_read(0x4B7E9C, 1) != image or 0x4B7E9C in unstub.STUBS:
        print("selfcheck FAILED: an unstubbed address does not keep its real code")
        return 1
    ok_all = True
    wrong = GOOD_ISQRT.replace("root += 1; }", "root += 2; }")
    for label, body, expect_bad in (("correct", GOOD_ISQRT, False), ("wrong", wrong, True)):
        d = tempfile.mkdtemp(prefix="decomp-selftest-")
        try:
            open(os.path.join(d, "arena.h"), "w").write(ARENA_H)
            open(os.path.join(d, "arena.c"), "w").write(ARENA_C)
            open(os.path.join(d, "selftest.c"), "w").write('#include "arena.h"\n' + body)
            levels, failures, stats = run_module("selftest", d, [], [0x401820, 0x402970], vec)
        finally:
            shutil.rmtree(d, ignore_errors=True)
        bad = sum(s["bad"] for s in stats.values())
        vectors = sum(s["vectors"] for s in stats.values())
        ok = (bad > 0) == expect_bad and levels[0x402970] == "" and \
            levels[0x401820] == ("L1" if expect_bad else "L2")
        print("selftest %s isqrt: %d of %d vectors differ; level %s %s" % (
            label, bad, vectors, levels[0x401820], "ok" if ok else "FAILED"))
        ok_all = ok_all and ok
    return 0 if ok_all else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
