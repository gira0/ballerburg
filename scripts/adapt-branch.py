#!/usr/bin/env python3
"""Move an in-flight worker branch from the old layout (NOTES.md sections, single tracker.json,
committed README/tracker.html) onto the per-task layout of main, by merging main once.

Run on the worker branch with a clean tree:
    git fetch origin && python3 scripts/adapt-branch.py [--base origin/main] [--task P2.6] [--slug av-inventory]

What it does
  1. Reads what the branch changed since its fork point: lines added to NOTES.md, task status/title
     changes and new tasks in tracker/tracker.json.
  2. Merges the base without committing. For NOTES.md and README.md it keeps the base's version,
     tracker/tracker.json and tracker/tracker.html are removed (generated or replaced on main).
  3. Writes the branch's NOTES.md additions to notes/<task>-<slug>.md (headings promoted one level)
     and its task changes to tracker/tasks/<id>.json.
It does not commit. Review with `git status` / `git diff --cached`, fix any other conflict, then
`git commit`, run `scripts/check-pr.sh` and push. The existing docs/pr chart can stay as it is.
"""
import argparse, pathlib, re, subprocess, sys

ROOT = pathlib.Path(subprocess.run(["git", "rev-parse", "--show-toplevel"], capture_output=True, text=True,
                                   check=True).stdout.strip())


def git(*a, check=True):
    r = subprocess.run(["git", "-C", str(ROOT), *a], capture_output=True, text=True)
    if check and r.returncode != 0:
        sys.exit(f"git {' '.join(a)} failed:\n{r.stderr}")
    return r


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="origin/main")
    ap.add_argument("--task", help="task id for the notes file name (default: first task the branch moved)")
    ap.add_argument("--slug", help="notes file slug (default: from the first added heading)")
    a = ap.parse_args()

    if git("status", "--porcelain", "--untracked-files=no").stdout.strip():
        sys.exit("working tree not clean: commit or stash first")
    if git("cat-file", "-e", f"{a.base}:tracker/phases.json", check=False).returncode != 0:
        sys.exit(f"{a.base} does not have the per-task layout yet (git fetch origin?)")
    if git("cat-file", "-e", "HEAD:tracker/phases.json", check=False).returncode == 0:
        sys.exit("this branch already has the per-task layout; just merge the base normally")
    fork = git("merge-base", "HEAD", a.base).stdout.strip()
    # tasks.py may not exist on this branch: load it from the base ref.
    src = git("show", f"{a.base}:tracker/tasks.py").stdout
    ns = {"__name__": "tasks_base", "__file__": str(ROOT / "tracker/tasks.py")}
    exec(compile(src, "tracker/tasks.py@base", "exec"), ns)
    load_ref, flat, write_task = ns["load_ref"], ns["flat"], ns["_write_task"]

    old, mine, base_now = flat(load_ref(fork, ROOT)), flat(load_ref("HEAD", ROOT)), flat(load_ref(a.base, ROOT))
    changes = {i: t for i, t in mine.items() if old.get(i) != t}
    conflicts = [i for i in changes if i in base_now and old.get(i) != base_now[i] and base_now[i] != mine[i]]

    diff = git("diff", "-U0", fork, "HEAD", "--", "NOTES.md").stdout.split("\n")
    added, removed, hunk = [], [], []
    for l in diff:
        if l.startswith("@@"):
            if hunk: added.append(hunk)
            hunk = []
        elif l.startswith("+") and not l.startswith("+++"):
            hunk.append(l[1:])
        elif l.startswith("-") and not l.startswith("---"):
            removed.append(l[1:])
    if hunk: added.append(hunk)

    moved = [i for i in changes if changes[i]["s"] in ("done", "blocked")] or list(changes)
    task = a.task or (moved[0] if moved else None)
    heading = next((l for h in added for l in h if l.startswith("#")), "")
    slug = a.slug or re.sub(r"[^a-z0-9]+", "-", re.sub(r"\(.*", "", heading.lstrip("# ")).lower()).strip("-")[:40] or "notes"

    print(f"fork point {fork[:7]}; branch moved/added tasks: {', '.join(changes) or 'none'}")
    r = git("merge", "--no-ff", "--no-commit", a.base, check=False)
    print("merge:", "clean" if r.returncode == 0 else "conflicts, resolving the generated/moved files")
    for f in ("NOTES.md", "README.md"):
        git("checkout", a.base, "--", f)
    for f in ("tracker/tracker.json", "tracker/tracker.html"):
        git("rm", "-q", "-f", "--ignore-unmatch", "--", f, check=False)

    out = []
    if added:
        if not task:
            sys.exit("NOTES.md additions found but no task moved; pass --task")
        body = []
        for h in added:
            while h and not h[0].strip(): h = h[1:]
            if body and h: body.append("")
            body += [l[1:] if re.match(r"^#{2,6} ", l) else l for l in h]
        p = ROOT / "notes" / f"{task}-{slug}.md"
        p.parent.mkdir(exist_ok=True)
        p.write_text("\n".join(body).rstrip("\n") + "\n")
        out.append(str(p.relative_to(ROOT)))
    for i, t in changes.items():
        out.append(str(write_task(i, t["t"], t["s"], ROOT).relative_to(ROOT)))
    if out:
        git("add", "--", *out)
    print("wrote:", " ".join(out) or "nothing")
    if removed:
        print(f"note: the branch also changed or removed {len(removed)} existing NOTES.md line(s); those edits are NOT "
              "carried over. Apply them by hand to the matching notes/ file:")
        for l in removed[:20]: print("   -", l[:110])
    if conflicts:
        print("check: main changed these tasks too, the branch's value was written:", ", ".join(conflicts))
    left = git("diff", "--name-only", "--diff-filter=U").stdout.split()
    print("unresolved conflicts:", " ".join(left) if left else "none")
    print("next: git status; git commit; scripts/check-pr.sh; git push")


if __name__ == "__main__":
    main()
