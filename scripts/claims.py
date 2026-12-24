#!/usr/bin/env python3
"""Who holds which task: open claim PRs and open blocker issues (see AGENTS.md, "Claiming tasks").

Usage:
  python3 scripts/claims.py                  # table of all claims and blockers
  python3 scripts/claims.py --task P8.3rd    # one task
  python3 scripts/claims.py --selfcheck      # offline parser checks, no network

Uses `gh api` (REST only, so it works in cloud sessions). A draft claim whose branch has had no
commit for --stale-hours (default 24) is shown as free.
"""
import argparse
import datetime
import json
import re
import subprocess
import sys

ID = r"P\d+(?:\.\d+[a-z]*)*"
PR_TITLE = re.compile(rf"^\s*(?:\[({ID})\]|({ID}):)")       # "[P8.3rd] Magic menu" or "P8.3r: ..."
ISSUE_TITLE = re.compile(rf"^\[(blocked|local)\]\s*({ID}):")  # "[blocked] P8.3rd: what's needed"
DEFAULT_REPO = "gira0/ballerburg"


def task_of_pr_title(title):
    m = PR_TITLE.match(title or "")
    return (m.group(1) or m.group(2)) if m else None


def task_of_issue_title(title):
    m = ISSUE_TITLE.match(title or "")
    return (m.group(1), m.group(2)) if m else None


def natural_key(task_id):
    # "P8.3rd" -> ["P", 8, ".", 3, "rd"]; text and number parts keep their positions.
    return [int(t) if t.isdigit() else t for t in re.split(r"(\d+)", task_id)]


def parse_time(stamp):
    return datetime.datetime.fromisoformat(stamp.replace("Z", "+00:00"))


def gh_api(path):
    out = subprocess.run(["gh", "api", path], check=True, capture_output=True, text=True).stdout
    return json.loads(out)


def all_pages(repo, path):
    items, page = [], 1
    while True:
        sep = "&" if "?" in path else "?"
        batch = gh_api(f"repos/{repo}/{path}{sep}per_page=100&page={page}")
        items += batch
        if len(batch) < 100:
            return items
        page += 1


def collect(repo, stale_hours, now):
    claims = {}
    for pr in all_pages(repo, "pulls?state=open"):
        task = task_of_pr_title(pr["title"])
        if not task:
            continue
        commits = gh_api(f"repos/{repo}/pulls/{pr['number']}/commits?per_page=100")
        last = parse_time(commits[-1]["commit"]["committer"]["date"]) if commits else parse_time(pr["created_at"])
        age_h = (now - last).total_seconds() / 3600
        if pr.get("draft") and age_h > stale_hours:
            state = "free (draft, no push for %dh)" % age_h
        else:
            state = "draft" if pr.get("draft") else "ready"
        claims.setdefault(task, []).append({
            "pr": pr["number"], "who": pr["user"]["login"], "state": state,
            "age": "%.0fh ago" % age_h, "title": pr["title"],
        })
    blockers = {}
    for issue in all_pages(repo, "issues?state=open"):
        if "pull_request" in issue:
            continue
        parsed = task_of_issue_title(issue["title"])
        if parsed:
            kind, task = parsed
            blockers.setdefault(task, []).append("#%d [%s]" % (issue["number"], kind))
    return claims, blockers


def render(claims, blockers, only):
    tasks = sorted(set(claims) | set(blockers), key=natural_key)
    if only:
        tasks = [t for t in tasks if t == only] or []
    if not tasks:
        return "No open claims or blockers" + (" for %s" % only if only else "") + "."
    lines = ["%-10s %-6s %-30s %-9s %s" % ("Task", "PR", "Holder / state", "Last push", "Blockers")]
    for task in tasks:
        rows = claims.get(task) or [None]
        for i, row in enumerate(rows):
            name = task if i == 0 else ""
            blk = ", ".join(blockers.get(task, [])) if i == 0 else ""
            if row:
                lines.append("%-10s %-6s %-30s %-9s %s" % (
                    name, "#%d" % row["pr"], "%s, %s" % (row["who"], row["state"]), row["age"], blk or "-"))
            else:
                lines.append("%-10s %-6s %-30s %-9s %s" % (name, "-", "no claim", "-", blk or "-"))
    return "\n".join(lines)


def selfcheck():
    assert task_of_pr_title("[P8.3rd] Magic menu") == "P8.3rd"
    assert task_of_pr_title("P8.3r: spells ported") == "P8.3r"
    assert task_of_pr_title("Fix tracker script") is None
    assert task_of_issue_title("[blocked] P8.3rd: need the capture") == ("blocked", "P8.3rd")
    assert task_of_issue_title("[local] P4.21f: runtime check") == ("local", "P4.21f")
    assert task_of_issue_title("[blocked] something else") is None
    ids = ["P10.1", "P8.3rd", "P8.3r", "P2.10", "P2.9a"]
    assert sorted(ids, key=natural_key) == ["P2.9a", "P2.10", "P8.3r", "P8.3rd", "P10.1"]
    print("claims.py selfcheck: ok")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--repo", default=DEFAULT_REPO)
    ap.add_argument("--task", help="show one task id")
    ap.add_argument("--stale-hours", type=float, default=24)
    ap.add_argument("--selfcheck", action="store_true")
    args = ap.parse_args()
    if args.selfcheck:
        selfcheck()
        return 0
    now = datetime.datetime.now(datetime.timezone.utc)
    claims, blockers = collect(args.repo, args.stale_hours, now)
    print(render(claims, blockers, args.task))
    return 0


if __name__ == "__main__":
    sys.exit(main())
