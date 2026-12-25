#!/usr/bin/env python3
"""Tracker storage: one file per task, so parallel PRs never edit the same lines.

Layout
  tracker/phases.json        title, status_values, phases [{id, name}]   (rarely edited)
  tracker/tasks/<id>.json    {"t": "<title>", "s": "<status>"[, "where": "local"][, "p": 1-5]}   (one task per file)

"p" is the priority: 1 first, 5 parked; a task without "p" counts as 3.

"where": "local" marks a task that needs the owner's PC: the runtime capture (original under Wine in a
podman container without network, tools_src/wine_capture.py) or another desktop session. Cloud sessions
cannot do those; they use `next --cloud` / `list --cloud`. Tasks without "where" can be done anywhere.

A task belongs to the phase whose id is its prefix (P2.2b -> P2). Tasks are ordered by a
natural sort of their ids (P2.2 < P2.2b < P2.3 < P2.10).

Library use (build.py, progress.py, check-pr.sh):
  load()            -> {"title", "status_values", "phases": [{"id","name","tasks":[{"id","t","s"}]}]}
  load_ref(ref)     -> the same, read from a git ref (also reads the old single tracker.json)
  validate(data)    -> list of error strings

CLI (python3 tracker/tasks.py ...):
  list [PHASE] [--cloud|--local]   show tasks (optionally of one phase; local tasks are marked [local])
  next [--cloud]               the next free task: the "todo" with the best priority, first in phase order
                               (--cloud: skip local; "doing" tasks are claimed, see scripts/claims.py)
  priority ID 1-5              set a task's priority (3 = default, removes "p")
  where ID local|any           mark a task as needing the local PC (local) or not (any)
  set ID STATUS                change a task's status (todo/doing/done/blocked)
  add ID "TITLE" [STATUS]      add a follow-up task (default status todo)
  check                        validate; exit 1 on errors
"""
import json, pathlib, re, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
PHASES = "tracker/phases.json"
TASKDIR = "tracker/tasks"
LEGACY = "tracker/tracker.json"
WHERE = ("local",)
PRIORITIES = (1, 2, 3, 4, 5)
DEFAULT_PRIORITY = 3
PORT_PHASES = ("P8",)  # the port is counted apart from the decompilation; every other phase is decompilation
ID_RE = re.compile(r"^P\d+\.[0-9A-Za-z.]+$")


def natkey(s):
    return [int(x) if x.isdigit() else x for x in re.findall(r"\d+|[A-Za-z]+", s)]


def _assemble(meta, tasks):
    """meta: phases.json dict; tasks: {id: {"t","s"}} -> legacy-shaped dict."""
    phases = [{"id": p["id"], "name": p["name"], "tasks": []} for p in meta["phases"]]
    by_len = sorted(phases, key=lambda p: -len(p["id"]))
    orphans = []
    for tid in sorted(tasks, key=natkey):
        ph = next((p for p in by_len if tid.startswith(p["id"] + ".")), None)
        (ph["tasks"] if ph else orphans).append({"id": tid, **tasks[tid]})
    out = {"title": meta["title"], "status_values": meta["status_values"], "phases": phases}
    if orphans:
        out["orphans"] = orphans
    return out


def load(root=ROOT):
    root = pathlib.Path(root)
    meta = json.loads((root / PHASES).read_text())
    tasks = {}
    for f in sorted((root / TASKDIR).glob("*.json")):
        tasks[f.stem] = json.loads(f.read_text())
    return _assemble(meta, tasks)


def _git(*a, root=ROOT, input=None):
    return subprocess.run(["git", "-C", str(root), *a], capture_output=True, text=True, input=input)


def load_ref(ref, root=ROOT):
    """Tracker data at a git ref; handles the new layout and the old single tracker.json."""
    meta = _git("show", f"{ref}:{PHASES}", root=root)
    if meta.returncode != 0:
        old = _git("show", f"{ref}:{LEGACY}", root=root)
        if old.returncode != 0:
            raise LookupError(f"no tracker at {ref}")
        return json.loads(old.stdout)
    ls = _git("ls-tree", "--name-only", f"{ref}:{TASKDIR}", root=root).stdout.split()
    names = [n for n in ls if n.endswith(".json")]
    tasks = {}
    if names:
        # one cat-file call for all task blobs
        q = "".join(f"{ref}:{TASKDIR}/{n}\n" for n in names)
        out = subprocess.run(["git", "-C", str(root), "cat-file", "--batch"], input=q.encode(),
                             capture_output=True).stdout
        i = 0
        for n in names:
            hdr_end = out.index(b"\n", i)
            size = int(out[i:hdr_end].split()[2])
            body = out[hdr_end + 1:hdr_end + 1 + size]
            tasks[n[:-5]] = json.loads(body)
            i = hdr_end + 1 + size + 1
    return _assemble(json.loads(meta.stdout), tasks)


def flat(data):
    return {t["id"]: t for p in data["phases"] for t in p["tasks"]}


def validate(data, root=ROOT):
    bad = []
    sv = data["status_values"]
    for t in data.get("orphans", []):
        bad.append(f"{t['id']}: no phase in phases.json matches its prefix")
    for p in data["phases"]:
        for t in p["tasks"]:
            if not ID_RE.match(t["id"]):
                bad.append(f"{t['id']}: id must look like P<phase>.<n>[suffix]")
            if not {"id", "t", "s"} <= set(t) <= {"id", "t", "s", "where", "p"}:
                bad.append(f"{t['id']}: keys must be t and s (optional where, p), got {sorted(set(t) - {'id'})}")
            if "p" in t and (type(t["p"]) is not int or t["p"] not in PRIORITIES):
                bad.append(f"{t['id']}: p {t['p']!r} not in {list(PRIORITIES)}")
            if "where" in t and t["where"] not in WHERE:
                bad.append(f"{t['id']}: where {t['where']!r} not in {list(WHERE)}")
            if t.get("s") not in sv:
                bad.append(f"{t['id']}: status {t.get('s')!r} not in {sv}")
            if not str(t.get("t", "")).strip():
                bad.append(f"{t['id']}: empty title")
    return bad


def areas(data):
    """[(name, [phases])]: the decompilation (every phase but the port) and the port, each counted on its own."""
    port = [p for p in data["phases"] if p["id"] in PORT_PHASES]
    decomp = [p for p in data["phases"] if p["id"] not in PORT_PHASES]
    ids = lambda ps: ps[0]["id"] if len(ps) == 1 else f'{ps[0]["id"]} to {ps[-1]["id"]}'
    return [(f"{name} ({ids(ps)})", ps) for name, ps in (("Decompilation", decomp), ("Port", port)) if ps]


def load_coverage(root=ROOT):
    """Numbers of tracker/coverage.json (written by tools_src/coverage_audit.py --record), or None."""
    p = pathlib.Path(root) / "tracker" / "coverage.json"
    return json.loads(p.read_text()) if p.exists() else None


def coverage_lines(c):
    """The function-coverage figure as two plain sentences, strict rule first."""
    n = c["game_functions"]
    one = lambda k: f"{c[k]} of {n} ({100 * c[k] / n if n else 0:.1f}%)"
    return (f"Game functions with at least a role line: {one('explained_strict')}",
            f"Counting any cited line with 3 or more words: {one('explained')}. "
            f"Measured {c['date']} at {c['commit']}.")


def explained_line(c, root=ROOT):
    """The figure that counts: functions with a full explanation (L2 or L3, .claude/skills/explain-game-code),
    as (number, sentence). Computed from the notes, so it needs no recorded file."""
    sys.path.insert(0, str(ROOT / "tools_src"))
    import explain_audit
    k = explain_audit.counts(explain_audit.load(pathlib.Path(root) / "notes")[0])
    n, done = c["game_functions"], k["L2"] + k["L3"]
    return done, (f"Game functions properly explained: {done} of {n} ({100 * done / n if n else 0:.1f}%), "
                  f"{k['L3']} of them checked by running them")


def pick_next(tasks):
    """tasks in phase order -> the best-priority "todo" (first in order), else None."""
    todo = [t for t in tasks if t["s"] == "todo"]
    return min(todo, key=lambda t: t.get("p", DEFAULT_PRIORITY)) if todo else None


def _write_task(tid, t, s, root=ROOT, where=None, prio=None):
    p = pathlib.Path(root) / TASKDIR / f"{tid}.json"
    p.parent.mkdir(parents=True, exist_ok=True)
    d = {"t": t, "s": s}
    if where:
        d["where"] = where
    if prio is not None and prio != DEFAULT_PRIORITY:
        d["p"] = prio
    p.write_text(json.dumps(d, ensure_ascii=False) + "\n")
    return p


def main(argv):
    if not argv or argv[0] in ("-h", "--help"):
        print(__doc__); return 0
    cmd, args = argv[0], argv[1:]
    flags = {a for a in args if a.startswith("--")}
    args = [a for a in args if not a.startswith("--")]
    if flags - {"--cloud", "--local"} or flags == {"--cloud", "--local"}:
        sys.exit("flags: --cloud or --local")

    def shown(t):
        loc = t.get("where") == "local"
        return not ("--cloud" in flags and loc) and not ("--local" in flags and not loc)
    data = load()
    tasks = flat(data)
    if cmd == "list":
        for p in data["phases"]:
            if args and p["id"] != args[0]:
                continue
            print(f"{p['id']} {p['name']}")
            for t in p["tasks"]:
                if shown(t):
                    mark = " [local]" if t.get("where") == "local" else ""
                    mark += f" [p{t['p']}]" if "p" in t else ""
                    print(f"  {t['id']:<8} {t['s']:<8} {t['t']}{mark}")
        return 0
    if cmd == "next":
        allt = [t for p in data["phases"] for t in p["tasks"] if shown(t)]
        t = pick_next(allt)
        print(f"{t['id']}\t{t['s']}\t{t['t']}" if t else "nothing to do")
        return 0
    if cmd == "set":
        tid, s = args
        if tid not in tasks: sys.exit(f"unknown task {tid} (add it with: add {tid} \"TITLE\")")
        if s not in data["status_values"]: sys.exit(f"status must be one of {data['status_values']}")
        print("wrote", _write_task(tid, tasks[tid]["t"], s, where=tasks[tid].get("where"),
                                     prio=tasks[tid].get("p")).relative_to(ROOT)); return 0
    if cmd == "where":
        if len(args) != 2 or args[1] not in WHERE + ("any",): sys.exit("usage: where ID local|any")
        tid = args[0]
        if tid not in tasks: sys.exit(f"unknown task {tid}")
        w = None if args[1] == "any" else args[1]
        print("wrote", _write_task(tid, tasks[tid]["t"], tasks[tid]["s"], where=w,
                                     prio=tasks[tid].get("p")).relative_to(ROOT)); return 0
    if cmd == "priority":
        if len(args) != 2 or args[1] not in [str(n) for n in PRIORITIES]: sys.exit("usage: priority ID 1-5")
        tid = args[0]
        if tid not in tasks: sys.exit(f"unknown task {tid}")
        t = tasks[tid]
        print("wrote", _write_task(tid, t["t"], t["s"], where=t.get("where"), prio=int(args[1])).relative_to(ROOT))
        return 0
    if cmd == "add":
        if len(args) not in (2, 3): sys.exit('usage: add ID "TITLE" [STATUS]')
        tid, title = args[0], args[1]; s = args[2] if len(args) == 3 else "todo"
        if tid in tasks: sys.exit(f"{tid} exists; use set")
        if not ID_RE.match(tid): sys.exit("id must look like P<phase>.<n>[suffix], e.g. P2.3c")
        if s not in data["status_values"]: sys.exit(f"status must be one of {data['status_values']}")
        p = _write_task(tid, title, s)
        bad = validate(load())
        if bad:
            p.unlink(); sys.exit("\n".join(bad))
        print("wrote", p.relative_to(ROOT)); return 0
    if cmd == "check":
        bad = validate(data)
        if bad:
            print("\n".join(bad)); return 1
        print(f"ok: {len(tasks)} tasks in {len(data['phases'])} phases"); return 0
    sys.exit(f"unknown command {cmd!r}; see --help")


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
