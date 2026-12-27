#!/usr/bin/env python3
"""Export Ghidra decompiler output for every procedure of Ballerburg.exe, through REA, and check it.

The output is game-derived (decompiled original code). It goes to extracted_out/decomp/ (gitignored)
and is never committed. Only counts and addresses appear in git.

  python3 tools_src/decompile_dump.py --run     # start REA if needed, export or resume the dump (slow, ~5 min)
  python3 -I tools_src/decompile_dump.py        # check the dump and print the manifest
  python3 -I tools_src/decompile_dump.py --selfcheck

Expected numbers (Ballerburg.exe, REA 7.1.0 with Ghidra 12.2): 3989 procedures = 3404 bodies written
+ 585 external or thunk entries. Game functions are the 1034 headings of notes/P1.18*.md.
"""
import glob
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "extracted_out", "decomp")
JOURNAL = os.path.join(OUT, "decompile-journal.jsonl")
FUNCS = os.path.join(OUT, "functions")
EXE = os.path.join(ROOT, "extracted", "exe", "Ballerburg.exe")

EXPECT_PROCEDURES = 3989
EXPECT_WRITTEN = 3404
EXPECT_EXTERNAL = 585
EXPECT_GAME_FUNCTIONS = 1034


def game_addresses():
    addrs = set()
    for path in glob.glob(os.path.join(ROOT, "notes", "P1.18*.md")):
        with open(path, encoding="utf-8") as f:
            for m in re.finditer(r"^### (0x[0-9a-f]{6})\b", f.read(), re.M):
                addrs.add(m.group(1))
    return sorted(addrs)


def journal_counts():
    counts = {}
    with open(JOURNAL, encoding="utf-8") as f:
        for line in f:
            if not line.strip():
                continue
            status = json.loads(line).get("status")
            counts[status] = counts.get(status, 0) + 1
    return counts


def run_export():
    if not os.path.isfile(EXE):
        sys.exit("missing " + EXE + ": run ./setup.sh first")
    subprocess.run([sys.executable, os.path.join(ROOT, "scripts", "rea-call.py"), "start"], check=True)
    subprocess.run([sys.executable, os.path.join(ROOT, "scripts", "rea-call.py"), "--max", "0", "call",
                    "open_binary", json.dumps({"path": EXE})], check=True, stdout=subprocess.DEVNULL)
    args = {"output_directory": OUT, "resume": True}
    subprocess.run([sys.executable, os.path.join(ROOT, "scripts", "rea-call.py"), "--max", "0", "call",
                    "decompile_all", json.dumps(args)], check=True, stdout=subprocess.DEVNULL)


def check(verbose=True):
    counts = journal_counts()
    written = counts.get("written", 0)
    external = counts.get("external", 0)
    files = len([n for n in os.listdir(FUNCS) if n.endswith(".c")]) if os.path.isdir(FUNCS) else 0
    games = game_addresses()
    missing = [a for a in games if not os.path.isfile(os.path.join(FUNCS, a + ".c"))]
    lines = 0
    undefined = 0
    for a in games:
        p = os.path.join(FUNCS, a + ".c")
        if os.path.isfile(p):
            with open(p, encoding="utf-8", errors="replace") as f:
                text = f.read()
            lines += text.count("\n")
            undefined += text.count("undefined")
    manifest = {
        "procedures": written + external,
        "written": written,
        "external": external,
        "files": files,
        "game_functions": len(games),
        "game_functions_missing_file": len(missing),
        "game_function_lines": lines,
        "game_function_undefined_tokens": undefined,
    }
    if verbose:
        print(json.dumps(manifest, indent=2))
    return manifest


def selfcheck():
    if not os.path.isfile(JOURNAL):
        sys.exit("no dump at " + OUT + "; run: python3 tools_src/decompile_dump.py --run")
    m = check(verbose=False)
    assert m["written"] == EXPECT_WRITTEN, m
    assert m["external"] == EXPECT_EXTERNAL, m
    assert m["procedures"] == EXPECT_PROCEDURES, m
    assert m["files"] == EXPECT_WRITTEN, m
    assert m["game_functions"] == EXPECT_GAME_FUNCTIONS, m
    assert m["game_functions_missing_file"] == 0, m
    print("decompile_dump selfcheck OK:", json.dumps(m))


if __name__ == "__main__":
    if "--selfcheck" in sys.argv:
        selfcheck()
    elif "--run" in sys.argv:
        run_export()
        check()
    else:
        check()
