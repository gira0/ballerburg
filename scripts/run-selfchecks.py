#!/usr/bin/env python3
"""Run the --selfcheck of every tool in tools_src/, after generating their inputs in dependency order.

    ./setup.sh                               # game media first
    python3 scripts/run-selfchecks.py        # prerequisites, then all selfchecks (about 25 min)
    python3 scripts/run-selfchecks.py --rea  # also export the REA procedure maps (starts the REA daemon)
    python3 scripts/run-selfchecks.py --only library_codes level_exceptions   # just these, no prerequisites

Logs go to extracted_out/selfchecks/<tool>.log. Exit 1 if a step or a selfcheck fails.
Needs the network once (tools_src/import_pops.py --fetch downloads Wine's API spec files).
"""
import argparse
import pathlib
import subprocess
import sys
import time

ROOT = pathlib.Path(__file__).resolve().parent.parent
TOOLS = ROOT / "tools_src"
LOGS = ROOT / "extracted_out" / "selfchecks"
EXE = "extracted/exe/Ballerburg.exe"

# (name, command, output that shows the step already ran or None to always run)
PREREQS = [
    ("cpr_extract-main", ["cpr_extract.py", "extracted/Data/Main.cpr", "--out", "extracted_out/cpr/Main"],
     "extracted_out/cpr/Main/manifest.json"),
    ("mfc_split", ["mfc_split.py", EXE, "--out", "extracted_out/mfc-split"], None),
    ("mfc_indirect", ["mfc_indirect.py", EXE, "--out", "extracted_out/mfc-indirect"], None),
    ("mfc_receivers", ["mfc_receivers.py"], None),
    ("import_pops-fetch", ["import_pops.py", "--fetch"], "extracted_out/wine-spec/user32.spec"),
]
REA_MAPS = [("Ballerburg.exe", "extracted_out/procs_ballerburg.map"), ("Spawn.exe", "extracted_out/procs_spawn.map")]
NEEDS_REA_MAP = ("pe_diff", "rea_procs_map")


def run(name, cmd):
    LOGS.mkdir(parents=True, exist_ok=True)
    start = time.time()
    with open(LOGS / f"{name}.log", "w") as log:
        rc = subprocess.call(cmd, cwd=ROOT, stdout=log, stderr=subprocess.STDOUT)
    print(f"{'ok  ' if rc == 0 else 'FAIL'} {int(time.time() - start):>4}s  {name}", flush=True)
    return rc == 0


def python(name, args):
    return run(name, [sys.executable, "-I", str(TOOLS / args[0]), *args[1:]])


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--rea", action="store_true", help="export the REA procedure maps if missing")
    ap.add_argument("--only", nargs="+", metavar="TOOL", help="run only these selfchecks")
    a = ap.parse_args()
    if not (ROOT / EXE).exists():
        sys.exit("no game media: run ./setup.sh first")
    failed, skipped = [], []
    if not a.only:
        for name, cmd, made in PREREQS:
            if made and (ROOT / made).exists():
                continue
            if not python(name, cmd):
                failed.append(name)
        missing = [(e, m) for e, m in REA_MAPS if not (ROOT / m).exists()]
        if a.rea and missing:
            if run("rea-start", [sys.executable, "scripts/rea-call.py", "start"]):
                for exe, out in missing:
                    if not python(f"rea_procs_map-{exe}", ["rea_procs_map.py", f"extracted/exe/{exe}", out]):
                        failed.append(f"rea_procs_map {exe}")
                run("rea-stop", [sys.executable, "scripts/rea-call.py", "stop"])
            else:
                failed.append("rea-start")
    have_maps = all((ROOT / m).exists() for _, m in REA_MAPS)
    tools = sorted(f for f in TOOLS.glob("*.py") if "--selfcheck" in f.read_text(encoding="utf-8"))
    if a.only:
        unknown = set(a.only) - {f.stem for f in tools}
        if unknown:
            sys.exit(f"no selfcheck in: {', '.join(sorted(unknown))}")
        tools = [f for f in tools if f.stem in a.only]
    for f in tools:
        if f.stem in NEEDS_REA_MAP and not have_maps:
            skipped.append(f.stem)
        elif not python(f.stem, [f.name, "--selfcheck"]):
            failed.append(f.stem)
    print(f"\n{len(tools) - len(skipped)} selfchecks run, {len(failed)} failed, {len(skipped)} skipped")
    if skipped:
        print("skipped (need the REA maps, use --rea):", ", ".join(skipped))
    if failed:
        print("failed:", ", ".join(failed), f"(logs in {LOGS.relative_to(ROOT)}/)")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
