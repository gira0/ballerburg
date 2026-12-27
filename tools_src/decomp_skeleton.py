#!/usr/bin/env python3
"""Write C skeletons for one module (or all) from the Ghidra dump, so a worker writes only the bodies.

The dump is game-derived: it is read from extracted_out/decomp/functions/ and the skeletons are written
there too (gitignored, never committed). Only addresses and counts appear in git.

  python3 -I tools_src/decomp_skeleton.py P9.03                     # -> extracted_out/decomp/skeleton/
  python3 -I tools_src/decomp_skeleton.py P9.03 --out /mnt/project-files/decomp/P9.03
  python3 -I tools_src/decomp_skeleton.py --all                     # all 26 modules + protos.h
  python3 -I tools_src/decomp_skeleton.py --selfcheck

Written files (never overwritten unless --force, so a worker's C is safe):
  arena.h, arena.c   the flat memory model: one array, original address = offset (M8/M16/M32/MI32/MF)
  protos.h           prototypes of every written procedure, named f<hex address> (no 0x, no leading zeros)
  <module>.c         the module's functions: prototype from Ghidra, body = TODO_BODY() (traps when run)

Rules the skeleton already applies (see docs/decompile-c.md):
  - undefined4/undefined2/undefined1/undefined, byte, word, dword, uint, ushort, ulonglong: fixed-width types.
  - pointer parameters and return values are arena addresses: uint32_t, never a real C pointer.
  - parameters keep Ghidra's names (param_1 ...) so a worker can rename them from the explanation.
"""
import glob
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DECOMP = os.path.join(ROOT, "extracted_out", "decomp")
FUNCS = os.path.join(DECOMP, "functions")
DEFAULT_OUT = os.path.join(DECOMP, "skeleton")
TRACKER = os.path.join(ROOT, "tracker", "decomp")
ARENA_SIZE = 0x2700000

TYPES = {
    "undefined8": "uint64_t", "undefined4": "uint32_t", "undefined2": "uint16_t",
    "undefined1": "uint8_t", "undefined": "uint8_t", "byte": "uint8_t", "word": "uint16_t",
    "dword": "uint32_t", "qword": "uint64_t", "uint": "uint32_t", "ushort": "uint16_t",
    "ulong": "uint32_t", "ulonglong": "uint64_t", "uint8": "uint8_t", "uint16": "uint16_t",
    "uint32": "uint32_t", "int": "int32_t", "long": "int32_t", "short": "int16_t", "char": "int8_t",
    "longlong": "int64_t", "bool": "bool", "float": "float", "double": "double", "void": "void",
    "float10": "long double", "DWORD": "uint32_t", "WORD": "uint16_t", "BYTE": "uint8_t",
    "HMODULE": "uint32_t", "LPCSTR": "uint32_t", "BOOL": "int32_t", "HANDLE": "uint32_t",
}
SIG = re.compile(r"^(?P<ret>[A-Za-z_][\w \*]*?)\s+(?P<name>\w+)\((?P<params>[^()]*)\)\s*$")
PARAM = re.compile(r"^\s*(?P<type>[A-Za-z_][\w ]*?)\s*(?P<ptr>\**)\s*(?P<name>\w+)\s*$")


def c_type(ghidra, pointer):
    """Map a Ghidra type (and its pointer stars) to a C99 type. Any pointer is an arena address."""
    base = ghidra.strip()
    if pointer or "*" in base:
        return "uint32_t"
    return TYPES.get(base, base)


def parse_signature(text):
    """Return (ret, params list of (type, name)) of the first signature line in one Ghidra file."""
    for line in text.splitlines():
        if line.startswith("//") or not line.strip():
            continue
        m = SIG.match(line.strip())
        if not m:
            continue
        ret = m.group("ret").strip()
        ret_is_ptr = "*" in ret
        ret = c_type(ret.replace("*", "").strip(), ret_is_ptr)
        params = []
        raw = m.group("params").strip()
        if raw and raw != "void":
            for i, part in enumerate(raw.split(",")):
                pm = PARAM.match(part)
                if not pm:
                    raise ValueError("cannot parse parameter %r" % part)
                ptype = pm.group("type").strip()
                params.append((c_type(ptype, bool(pm.group("ptr"))), pm.group("name")))
        return ret, params, m.group("name")
    return None


def load_module(module):
    path = os.path.join(TRACKER, module + ".json")
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    return data["functions"]


def fname(addr):
    return "f" + addr[2:].lstrip("0").lower()


def read_function(addr):
    path = os.path.join(FUNCS, addr.lower() + ".c")
    if not os.path.isfile(path):
        return None
    with open(path, encoding="utf-8", errors="replace") as f:
        return f.read()


ARENA_H = """#ifndef ARENA_H
#define ARENA_H
/* Flat memory model of Ballerburg.exe: the original address is the offset into arena[]. Generated. */
#include <stdint.h>
#include <stdbool.h>
#define ARENA_SIZE 0x%x
extern uint8_t arena[ARENA_SIZE];
#define M8(a)   (*(uint8_t  *)(arena + (a)))
#define M16(a)  (*(uint16_t *)(arena + (a)))
#define M32(a)  (*(uint32_t *)(arena + (a)))
#define MI32(a) (*(int32_t  *)(arena + (a)))
#define MF(a)   (*(float    *)(arena + (a)))
/* A body that is not written yet traps when it runs, so it cannot pass a check silently. */
#define TODO_BODY() __builtin_trap()
#endif
""" % ARENA_SIZE

ARENA_C = '#include "arena.h"\n\nuint8_t arena[ARENA_SIZE];\n'


def collect(modules):
    """Return a list of (module, addr, ret, params, ghidra_name) for every written function of the modules."""
    out = []
    for module in modules:
        for addr in load_module(module):
            text = read_function(addr)
            if text is None:
                raise SystemExit("missing dump file for %s (%s)" % (addr, module))
            sig = parse_signature(text)
            if sig is None:
                out.append((module, addr, None, None, None))
                continue
            ret, params, gname = sig
            out.append((module, addr, ret, params, gname))
    return out


def prototype(addr, ret, params):
    args = ", ".join("%s %s" % (t, n) for t, n in params) or "void"
    return "%s %s(%s)" % (ret, fname(addr), args)


def all_modules():
    return sorted(os.path.basename(p)[:-5] for p in glob.glob(os.path.join(TRACKER, "P9.*.json")))


def write_common(out, rows):
    os.makedirs(out, exist_ok=True)
    write_once(os.path.join(out, "arena.h"), ARENA_H)
    write_once(os.path.join(out, "arena.c"), ARENA_C)
    protos = ["/* prototypes of the game functions of the P9 modules, generated */", "#include <stdint.h>",
              "#include <stdbool.h>"]
    for module, addr, ret, params, gname in rows:
        if ret is not None:
            protos.append(prototype(addr, ret, params) + ";")
    write_once(os.path.join(out, "protos.h"), "\n".join(protos) + "\n")


def write_once(path, text, force=False):
    if os.path.exists(path) and not force:
        raise SystemExit("refusing to overwrite %s (use --force)" % path)
    with open(path, "w", encoding="utf-8") as f:
        f.write(text)


def module_text(module, rows):
    lines = ["/* %s: C skeleton. Write the bodies; keep the signatures unless the explanation says otherwise." % module,
             "   Reference: extracted_out/decomp/functions/<address>.c (Ghidra). Original bugs keep their",
             "   code and carry an ORIGINAL BUG comment (docs/original-bugs.md). */",
             '#include "arena.h"', '#include "protos.h"', ""]
    for mod, addr, ret, params, gname in rows:
        if mod != module:
            continue
        if ret is None:
            lines.append("/* %s: no body in the dump (external or thunk); not written here. */" % addr)
            lines.append("")
            continue
        lines.append("/* %s  Ghidra %s  reference: functions/%s.c */" % (addr, gname, addr.lower()))
        lines.append(prototype(addr, ret, params) + " {")
        lines.append("    TODO_BODY();")
        lines.append("}")
        lines.append("")
    return "\n".join(lines) + "\n"


def generate(modules, out, force=False):
    rows = collect(modules)
    write_common(out, rows)
    counts = {}
    for module in modules:
        text = module_text(module, rows)
        write_once(os.path.join(out, module.replace(".", "_") + ".c"), text, force)
        counts[module] = sum(1 for r in rows if r[0] == module and r[2] is not None)
    return rows, counts


def selfcheck():
    modules = all_modules()
    assert len(modules) == 26, modules
    total = 0
    for module in modules:
        total += len(load_module(module))
    assert total == 1034, total
    import tempfile
    out = tempfile.mkdtemp(prefix="skel-")
    rows, counts = generate(modules, out)
    bodies = sum(counts.values())
    external = sum(1 for r in rows if r[2] is None)
    assert bodies + external == total, (bodies, external, total)
    proto_lines = open(os.path.join(out, "protos.h"), encoding="utf-8").read().count(";")
    assert proto_lines == bodies, (proto_lines, bodies)
    for module in modules:
        path = os.path.join(out, module.replace(".", "_") + ".c")
        subprocess.run(["gcc", "-std=c99", "-fsyntax-only", "-Wno-unused-parameter", "-I", out, path], check=True)
    print("decomp_skeleton selfcheck OK: modules %d, functions %d, bodies %d, no body %d"
          % (len(modules), total, bodies, external) + ", all modules compile (-fsyntax-only)")


def main(argv):
    if "--selfcheck" in argv:
        selfcheck()
        return
    force = "--force" in argv
    out = DEFAULT_OUT
    if "--out" in argv:
        out = argv[argv.index("--out") + 1]
    if "--all" in argv:
        modules = all_modules()
    else:
        mods = [a for a in argv if re.match(r"^P9\.\d\d$", a)]
        if len(mods) != 1:
            raise SystemExit(__doc__)
        modules = mods
    rows, counts = generate(modules, out, force)
    for module in modules:
        print("%s: %d bodies -> %s" % (module, counts[module], os.path.join(out, module.replace(".", "_") + ".c")))


if __name__ == "__main__":
    main(sys.argv[1:])
