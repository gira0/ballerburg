#!/usr/bin/env bash
# Pre-PR check for REA workers. Local, honor system, no CI needed. Run before every push:
#   git fetch origin && scripts/check-pr.sh [--base REF] [--pr N]
# Compares HEAD (plus the working tree) with the base (default origin/main). Exit 1 on any FAIL.
# --pr N additionally checks the PR description of PR N through `gh` (run it after opening the PR).
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

BASE=origin/main; PR=""
while [ $# -gt 0 ]; do
  case "$1" in
    --base) BASE="${2:?}"; shift 2 ;;
    --pr) PR="${2:?}"; shift 2 ;;
    *) echo "usage: $0 [--base REF] [--pr N]"; exit 2 ;;
  esac
done
git rev-parse --verify -q "$BASE" >/dev/null || { echo "FAIL: base $BASE not found (git fetch origin)"; exit 1; }

fails=0
fail() { echo "FAIL: $*"; fails=$((fails+1)); }
ok()   { echo "ok:   $*"; }
warn() { echo "warn: $*"; }

# Changed files: committed since the merge base, plus staged and unstaged work.
changed="$({ git diff --name-only "$BASE"...HEAD; git diff --name-only HEAD; git ls-files --others --exclude-standard; } | sort -u)"
added="$({ git diff --name-only --diff-filter=AM "$BASE"...HEAD; git diff --name-only --diff-filter=AM HEAD; git ls-files --others --exclude-standard; } | sort -u)"

# 0. Branch hygiene
br="$(git rev-parse --abbrev-ref HEAD)"
[ "$br" = main ] && fail "on main; work on a branch (rea/<task-id> or the session branch)" || ok "branch $br"
git merge-base --is-ancestor "$BASE" HEAD && ok "branch contains $BASE" \
  || fail "branch is behind $BASE: rebase or merge it, then re-render the progress chart"

# 1. Game media and derivatives must not be in the change
bad="$(printf '%s\n' "$added" | grep -E '^(ballerburg|extracted|extracted_out|tools|site)/' || true)"
[ -z "$bad" ] && ok "no files under ballerburg/ extracted/ extracted_out/ tools/ site/" || fail "forbidden paths in change:"$'\n'"$bad"
tracked_bad="$(git ls-files | grep -E '^(ballerburg|extracted|extracted_out|tools|site)/' || true)"
[ -z "$tracked_bad" ] || fail "forbidden paths are tracked in git:"$'\n'"$tracked_bad"
big="$(printf '%s\n' "$added" | while read -r f; do [ -f "$f" ] && [ "$(stat -c %s "$f")" -gt 1048576 ] && echo "$f"; done || true)"
[ -z "$big" ] && ok "no added file over 1 MiB" || fail "added files over 1 MiB (game data?):"$'\n'"$big"
binary="$(printf '%s\n' "$added" | while read -r f; do
  [ -f "$f" ] || continue
  case "$f" in docs/pr/*.png|docs/pr/*.svg) continue ;; esac
  if [ -s "$f" ] && ! grep -Iq . "$f"; then echo "$f"; fi
done || true)"
[ -z "$binary" ] && ok "no binary files outside docs/pr/" || fail "binary files outside docs/pr/ (only PNG/SVG allowed there):"$'\n'"$binary"

# 2. Secrets and identities
secret_hits="$(printf '%s\n' "$added" | grep -v '^scripts/check-pr.sh$' | while read -r f; do [ -f "$f" ] && grep -IlE '(ghp_|github_pat_|gho_|sk-ant-|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY)' "$f" || true; done)"
[ -z "$secret_hits" ] && ok "no token/key patterns in added files" || fail "possible secrets in:"$'\n'"$secret_hits"
case "$(git log --format='%ae %ce' "$BASE"..HEAD | tr '\n' ' ')" in
  *dhl0*|*gitlab*) fail "GitLab identity in commits (this repo is GitHub/gira0)" ;;
  *) ok "commit identities" ;;
esac

# 3. Images: metadata
imgs="$(printf '%s\n' "$added" | grep -E '\.(png|jpe?g|gif|webp)$' || true)"
if [ -n "$imgs" ]; then
  if command -v exiftool >/dev/null; then
    meta=""
    while read -r f; do
      [ -f "$f" ] || continue
      m="$(exiftool -s -G1 -a -GPS:all -EXIF:all -XMP:all -Comment "$f" 2>/dev/null || true)"
      [ -n "$m" ] && meta+="$f"$'\n'"$m"$'\n'
    done <<<"$imgs"
    [ -z "$meta" ] && ok "image metadata clean" || fail "image metadata found (strip with exiftool -all= and tell the user):"$'\n'"$meta"
  else
    fail "exiftool missing, cannot check image metadata (apt-get install -y libimage-exiftool-perl)"
  fi
fi

# 4. Tracker: valid, generated files fresh, progress chart present and changed
python3 -I - <<'PY' || fail "tracker.json invalid (see message above)"
import json, sys
d = json.load(open("tracker/tracker.json"))
ids, doing, bad = set(), [], []
for p in d["phases"]:
    for t in p["tasks"]:
        if t["id"] in ids: bad.append(f"duplicate id {t['id']}")
        ids.add(t["id"])
        if t["s"] not in d["status_values"]: bad.append(f"{t['id']}: status {t['s']!r}")
        if t["s"] == "doing": doing.append(t["id"])
        if not t["id"].startswith(p["id"] + "."): bad.append(f"{t['id']} not in phase {p['id']}")
if len(doing) > 1: bad.append(f"more than one task doing: {doing}")
if bad: print("\n".join(bad)); sys.exit(1)
print("ok:   tracker.json valid,", len(ids), "tasks")
PY
before="$(cat tracker/tracker.html README.md | sha256sum)"
python3 tracker/build.py >/dev/null
after="$(cat tracker/tracker.html README.md | sha256sum)"
if [ "$before" = "$after" ]; then ok "tracker.html and README up to date"
else fail "tracker.html/README were stale; build.py regenerated them, commit the result"; fi

tracker_changed=0; printf '%s\n' "$changed" | grep -qx 'tracker/tracker.json' && tracker_changed=1
if [ "$tracker_changed" = 1 ]; then
  pngs="$(printf '%s\n' "$added" | grep -E '^docs/pr/.*\.(png|svg)$' || true)"
  [ -n "$pngs" ] && ok "progress image in change: $(echo "$pngs" | tr '\n' ' ')" \
    || fail "tracker changed but no new docs/pr/*.png (render: python3 tracker/progress.py site, then magick)"
  # chart must show the change: recompute deltas the way progress.py does
  python3 -I - "$BASE" <<'PY' || fail "tracker delta vs base is zero or unreadable; the progress chart cannot show a change"
import json, subprocess, sys
base = json.loads(subprocess.run(["git", "show", f"{sys.argv[1]}:tracker/tracker.json"], capture_output=True, text=True, check=True).stdout)
cur = json.load(open("tracker/tracker.json"))
def c(d):
    ts = [t for p in d["phases"] for t in p["tasks"]]
    return sum(t["s"] == "done" for t in ts), len(ts)
(b, bn), (a, an) = c(base), c(cur)
st = {t["id"]: t["s"] for p in base["phases"] for t in p["tasks"]}
moved = [t["id"] for p in cur["phases"] for t in p["tasks"] if st.get(t["id"]) != t["s"]]
print(f"ok:   main {b}/{bn} done -> this branch {a}/{an} done; tasks moved/added: {', '.join(moved) or 'none'}")
sys.exit(0 if moved else 1)
PY
else
  warn "tracker.json unchanged: every task PR must move a task (CONTINUE.md 2.3)"
fi

# 5. Evidence: every task newly done needs an entry in NOTES.md
python3 -I - "$BASE" <<'PY' || fail "task(s) newly done without NOTES.md evidence (add address/offset + how verified)"
import json, re, subprocess, sys
base = json.loads(subprocess.run(["git", "show", f"{sys.argv[1]}:tracker/tracker.json"], capture_output=True, text=True, check=True).stdout)
cur = json.load(open("tracker/tracker.json"))
st = {t["id"]: t["s"] for p in base["phases"] for t in p["tasks"]}
notes = open("NOTES.md").read()
miss = [t["id"] for p in cur["phases"] for t in p["tasks"]
        if t["s"] == "done" and st.get(t["id"]) != "done" and t["id"] not in notes]
if miss: print("missing in NOTES.md:", ", ".join(miss)); sys.exit(1)
print("ok:   NOTES.md mentions every newly done task")
PY

# 6. Tools: each changed tools_src/*.py needs a --selfcheck mode that asserts its claims
for f in $(printf '%s\n' "$added" | grep -E '^tools_src/.*\.py$' || true); do
  [ -f "$f" ] || continue
  if ! grep -q -- '--selfcheck' "$f"; then
    fail "$f has no --selfcheck mode (assert the invariants you report in the PR; no game bytes committed)"
  elif [ -f extracted/exe/Ballerburg.exe ]; then
    if python3 -I "$f" --selfcheck >/dev/null 2>&1; then ok "$f --selfcheck passes"; else fail "$f --selfcheck fails (run it to see why)"; fi
  else
    warn "$f --selfcheck not run (no extracted/ media here)"
  fi
done

# 7. PR description (optional, after opening the PR)
if [ -n "$PR" ]; then
  body="$(gh pr view "$PR" --json body -q .body 2>/dev/null || true)"
  [ -n "$body" ] || fail "cannot read PR $PR body"
  echo "$body" | grep -qE 'docs/pr/[^ )]+\.(png|svg)' && ok "PR body links a docs/pr image" || fail "PR body has no docs/pr image"
  echo "$body" | grep -qE 'main: *[0-9]+/[0-9]+ done *(->|→) *this PR: *[0-9]+/[0-9]+ done' \
    && ok "PR body has the 'main: X/Y done -> this PR: X'/Y' done' line" || fail "PR body lacks the 'main: X/Y done -> this PR: X'/Y' done' line"
  echo "$body" | grep -q 'Generated with \[Claude Code\]\|Generated by \[Claude Code\]' && ok "attribution line" || fail "PR body lacks the attribution line"
  echo "$body" | grep -qE 'NOTES\.md' && ok "PR body points to NOTES.md" || warn "PR body does not mention NOTES.md"
fi

echo
if [ "$fails" -gt 0 ]; then echo "$fails check(s) FAILED"; exit 1; fi
echo "all checks passed"
