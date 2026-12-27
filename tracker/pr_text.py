#!/usr/bin/env python3
"""Print the progress block for a PR description (text only, no images; GitHub renders the emoji bars and the diff block).
Usage: python3 tracker/pr_text.py [--base REF]
The base is the fork point (git merge-base HEAD origin/main), as in progress.py, so the numbers show this branch's own change.
Output: the 'base: X/Y done -> this PR: X'/Y' done' line, one emoji bar per phase that changed, and a diff block that lists the
tasks moved (green + for added or done, red - for those that left done or were removed)."""
import pathlib, subprocess, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tracker"))
import tasks as T

args = sys.argv[1:]
if "--base" in args:
    base = args[args.index("--base") + 1]
else:
    base = subprocess.run(["git", "-C", str(ROOT), "merge-base", "HEAD", "origin/main"], capture_output=True, text=True).stdout.strip()
b, c = T.load_ref(base), T.load()
bf, cf = T.flat(b), T.flat(c)
done = lambda d: sum(t["s"] == "done" for t in d.values())
SQ = {"done": "🟩", "doing": "🟨", "blocked": "🟥", "todo": "⬜"}

def bar(tasks):
    n = len(tasks)
    cells = []
    for k in ("done", "doing", "blocked", "todo"):
        cells += [SQ[k]] * round(10 * sum(t["s"] == k for t in tasks) / n) if n else []
    cells = (cells + ["⬜"] * 10)[:10]
    return "".join(cells)

print(f"base: {done(bf)}/{len(bf)} done -> this PR: {done(cf)}/{len(cf)} done")
print()
print("| Phase | Done | Progress | Change |")
print("|---|---|---|---|")
for p in c["phases"]:
    now = p["tasks"]
    was = next((q["tasks"] for q in b["phases"] if q["id"] == p["id"]), [])
    if now == was:
        continue
    d = sum(t["s"] == "done" for t in now) - sum(t["s"] == "done" for t in was)
    print(f"| {p['id']} {p['name'].split(' (')[0]} | {sum(t['s'] == 'done' for t in now)}/{len(now)} | {bar(now)} | {d:+d} done, {len(now) - len(was):+d} tasks |")
moved, added = [], {}
for tid in sorted(set(bf) | set(cf), key=T.natkey):
    old, new = bf.get(tid), cf.get(tid)
    if old is None:
        added[tid.split(".")[0]] = added.get(tid.split(".")[0], 0) + 1  # new tasks: one line per phase
    elif new is None:
        moved.append(f"- {tid} removed")
    elif old["s"] != new["s"]:
        moved.append(f"+ {tid} {old['s']} -> {new['s']}" if new["s"] == "done" else f"- {tid} {old['s']} -> {new['s']}")
for ph, n in added.items():
    moved.append(f"+ {n} new tasks in {ph} (todo)")
if moved:
    print()
    print("```diff")
    print("\n".join(moved))
    print("```")
