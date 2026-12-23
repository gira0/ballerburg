#!/usr/bin/env python3
"""Screen id table: id -> switch case -> builder calls -> push sites -> button callbacks (P3.17).

Follow-up of P3.10b/P3.10c. Reads Ballerburg.exe with struct and the `objdump` binary
(binutils, `-M intel`). Prints addresses and names only, never game bytes.

For each screen id 0..22 of the screen switch FUN_00498cc0 (jump table at 0x499214):
  1. case: the case address from the jump table.
  2. builder: the `call` targets inside that case, up to its `ret` or unconditional `jmp`.
  3. pushes: every `push imm; call 0x498cc0` site in the EXE, with the id it pushes.
  4. callbacks: `mov dword ptr [reg+0x48], imm32` stores whose value is in .text, for the
     screen builders whose body bounds are known (PROC below, from REA
     resolve_containing_procedure). Other builders are marked untraced.

Status per id: "traced" (builder and a push site known), "pushed, builder open",
"no push site (untraced)" or "switch only". Untraced entries are kept on purpose: the
table is the inventory, not a claim that the screen is complete.

Usage:
  python3 -I tools_src/screen_table.py [--selfcheck] [--md] [Ballerburg.exe]
  (default file: extracted/exe/Ballerburg.exe; --md prints a markdown table)

--selfcheck asserts the numbers reported in notes/P3.17-screen-table.md.
"""
import os
import re
import struct
import subprocess
import sys

IMAGE_BASE = 0x400000
SWITCH = 0x498CC0           # screen switch FUN_00498cc0 (takes the screen id)
JUMP_TABLE = 0x499214       # screen id -> case address
N_IDS = 23

# Known procedure bodies (REA resolve_containing_procedure, Ghidra 12.2).
PROC = {
    "FUN_00474560": (0x474560, 0x47792B),  # screen 20 builder
    "FUN_004782E0": (0x4782E0, 0x47ACC5),  # screen 8 builder
    "FUN_0048EC70": (0x48EC70, 0x490C9D),  # scenario screen
    "FUN_00481A00": (0x481A00, 0x48271D),  # round/level dispatcher (pushes 8)
    "FUN_004871A0": (0x4871A0, 0x4871B8),  # pushes screen 20
    "FUN_004723B0": (0x4723B0, 0x4723F0),  # host, pushes 13
    "FUN_0049AEB0": (0x49AEB0, 0x49AF30),  # join path (case 12 calls it)
    "FUN_0043D1C0": (0x43D1C0, 0x43E046),  # menu action handler
}

# Known click-callback stores (notes/P3.10c-button-callback-invoker.md), per builder.
KNOWN_CALLBACKS = {
    "FUN_00474560": [(0x475D25, 0x4736E0)],   # writer A
    "FUN_004782E0": [(0x4795BE, 0x477FE0)],   # writer B
    "FUN_0048EC70": [(0x48F537, 0x487400), (0x48F141, 0x4871A0)],  # writer D, opens 20
}

ROW = re.compile(r"^\s*([0-9a-f]+):\s+[0-9a-f ]+?\s{2,}(\S+)\s*(.*)$")


def load(path):
    with open(path, "rb") as f:
        data = f.read()
    pe = struct.unpack_from("<I", data, 0x3C)[0]
    nsec = struct.unpack_from("<H", data, pe + 6)[0]
    optsz = struct.unpack_from("<H", data, pe + 20)[0]
    secs = []
    for i in range(nsec):
        o = pe + 24 + optsz + i * 40
        name = data[o:o + 8].rstrip(b"\0").decode("ascii", "replace")
        vs, va, rs, rp = struct.unpack_from("<IIII", data, o + 8)
        secs.append((name, va, vs, rp, rs))
    return data, secs


def va_to_off(secs, va):
    rva = va - IMAGE_BASE
    for name, sva, vs, rp, rs in secs:
        if sva <= rva < sva + max(vs, rs):
            return rp + (rva - sva)
    return None


def u32(data, secs, va):
    return struct.unpack_from("<I", data, va_to_off(secs, va))[0]


def disasm(path):
    out = subprocess.run(["objdump", "-d", "-M", "intel", path],
                         capture_output=True, text=True, check=True).stdout
    rows = []
    for line in out.split("\n"):
        m = ROW.match(line)
        if m:
            rows.append((int(m.group(1), 16), m.group(2), m.group(3).strip()))
    return rows


def proc_of(addr):
    for name, (lo, hi) in PROC.items():
        if lo <= addr < hi:
            return name
    return None


def push_imm(ops):
    m = re.match(r"^(0x[0-9a-f]+|\d+)$", ops.strip())
    return int(ops.strip(), 0) if m else None


def case_calls(rows, index, start):
    """Call targets from `start` up to the case's ret or unconditional jmp."""
    calls = []
    i = index.get(start)
    if i is None:
        return calls, None
    for j in range(i, min(i + 400, len(rows))):
        a, mn, ops = rows[j]
        if mn == "call":
            m = re.match(r"0x([0-9a-f]+)", ops)
            if m:
                calls.append(int(m.group(1), 16))
        if j > i and mn in ("ret", "jmp"):
            break
    return calls, rows[i][0]


def pushes(rows):
    """Map each `push imm; call SWITCH` site to the id it pushes."""
    res = []
    for i, (a, mn, ops) in enumerate(rows):
        if mn == "call" and ops.startswith("0x%x" % SWITCH):
            val = None
            for j in range(i - 1, max(0, i - 4), -1):
                _, mn2, ops2 = rows[j]
                if mn2 == "push":
                    val = push_imm(ops2)
                    break
            res.append((a, val))
    return res


def callbacks_in(rows, lo, hi):
    """`mov dword ptr [reg+0x48], imm` whose imm is an address in .text."""
    out = []
    for a, mn, ops in rows:
        if lo <= a < hi and mn == "mov" and "+0x48]" in ops:
            m = re.search(r",\s*0x([0-9a-f]+)$", ops)
            if m:
                out.append((a, int(m.group(1), 16)))
    return out


def name_of(addr):
    for pname, (lo, hi) in PROC.items():
        if lo <= addr < hi:
            return pname
    return "FUN_%08X" % addr


def build(path):
    data, secs = load(path)
    rows = disasm(path)
    index = {a: i for i, (a, _, _) in enumerate(rows)}
    push_sites = pushes(rows)
    cases = {}
    for sid in range(N_IDS):
        case = u32(data, secs, JUMP_TABLE + 4 * sid)
        calls, _ = case_calls(rows, index, case)
        cases[sid] = (case, [c for c in calls if c != SWITCH])
    # A call made from 3 or more cases is a shared helper (cleanup, state), not a screen builder.
    uses = {}
    for sid, (_, calls) in cases.items():
        for c in set(calls):
            uses[c] = uses.get(c, 0) + 1
    table = []
    for sid in range(N_IDS):
        case, calls = cases[sid]
        own = [c for c in dict.fromkeys(calls) if uses[c] <= 2]
        shared = [c for c in dict.fromkeys(calls) if uses[c] > 2]
        sites = [a for a, v in push_sites if v == sid]
        table.append({"id": sid, "case": case, "builders": [(c, name_of(c)) for c in own],
                      "shared": len(shared), "pushes": sites})
    return table, push_sites, rows


def status(row):
    if row["pushes"] and row["builders"]:
        return "push site + candidate builder"
    if row["pushes"]:
        return "push site, builder open"
    if row["builders"]:
        return "candidate builder, no push site"
    return "untraced"


def buttons(row):
    """Click-callback targets of the builder, when the builder's stores are known."""
    out = []
    for _, name in row["builders"]:
        for store, target in KNOWN_CALLBACKS.get(name, []):
            out.append("%#x->%#x" % (store, target))
    return ", ".join(out) or "not traced"


def main(argv):
    selfcheck = "--selfcheck" in argv
    md = "--md" in argv
    args = [a for a in argv if not a.startswith("--")]
    path = args[0] if args else os.path.join("extracted", "exe", "Ballerburg.exe")
    table, push_sites, rows = build(path)
    fails = 0

    def check(label, ok, detail=""):
        nonlocal fails
        if selfcheck:
            print(("ok   " if ok else "FAIL ") + label + ((" " + detail) if detail else ""))
        if not ok:
            fails += 1

    if md:
        print("| id | case | candidate builder | shared helpers | push sites | buttons (store->callback) | status |")
        print("|---|---|---|---|---|---|---|")
    for r in table:
        bl = ", ".join("%s" % n for _, n in r["builders"]) or "-"
        ps = "%d site(s), first %s" % (len(r["pushes"]), ", ".join("%#x" % a for a in r["pushes"][:3])) if r["pushes"] else "none"
        if md:
            print("| %d | %#x | %s | %d | %s | %s | %s |" % (r["id"], r["case"], bl, r["shared"], ps, buttons(r), status(r)))
        else:
            print("id %2d case %#x builder [%s] shared %d pushes: %s buttons: %s -> %s"
                  % (r["id"], r["case"], bl, r["shared"], ps, buttons(r), status(r)))

    # Callbacks of the builders with known bounds.
    for pname, stores in KNOWN_CALLBACKS.items():
        lo, hi = PROC[pname]
        found = callbacks_in(rows, lo, hi)
        for site, target in stores:
            ok = any(a == site and t == target for a, t in found)
            check("callback %#x -> %#x in %s" % (site, target, pname), ok)

    by = {r["id"]: r for r in table}
    check("23 switch cases", len(table) == N_IDS)
    check("id 8 builder is FUN_004782E0", any(b == 0x4782E0 for b, _ in by[8]["builders"]))
    check("id 20 builder is FUN_00474560", any(b == 0x474560 for b, _ in by[20]["builders"]))
    check("id 8 pushed at 0x4826bc", 0x4826BC in by[8]["pushes"])
    check("id 20 pushed at 0x4871aa", 0x4871AA in by[20]["pushes"])
    check("id 13 pushed at 0x4723e5", 0x4723E5 in by[13]["pushes"])
    check("id 12 case calls 0x49aeb0", any(b == 0x49AEB0 for b, _ in by[12]["builders"]))
    check("id 14 case calls 0x4723b0", any(b == 0x4723B0 for b, _ in by[14]["builders"]))
    check("id 8 has one unique builder", len(by[8]["builders"]) == 1)
    check("id 20 has one unique builder", len(by[20]["builders"]) == 1)
    check("id 8 button is writer B (0x477fe0)", "0x4795be->0x477fe0" in buttons(by[8]))
    check("id 20 button is writer A (0x4736e0)", "0x475d25->0x4736e0" in buttons(by[20]))
    check("ids with no candidate builder", sorted(i for i in range(N_IDS) if not by[i]["builders"]) == [2, 5, 9, 17, 22])
    check("id 5 and 22 have no case calls", not by[5]["builders"] and not by[22]["builders"])
    check("id 5 and 22 have no push site", not by[5]["pushes"] and not by[22]["pushes"])
    check("screen switch has 80+ callers", len(push_sites) >= 80, "n=%d" % len(push_sites))
    pushed_ids = {v for _, v in push_sites if v is not None}
    check("some push sites are not immediates", any(v is None for _, v in push_sites))
    check("every id 0..22 is a switch case", all(by[i]["case"] for i in range(N_IDS)))
    if selfcheck:
        print("done: %d failure(s)" % fails)
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
