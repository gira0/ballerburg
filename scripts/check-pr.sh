#!/usr/bin/env bash
# Pre-PR check for REA workers. Local, honor system, no CI needed. Run before every push:
#   git fetch origin && scripts/check-pr.sh [--base REF] [--pr N]
# Compares HEAD (plus the working tree) with its fork point from the base (default origin/main).
# Exit 1 on any FAIL. The branch does not need to contain the latest base: it must only merge cleanly.
# --pr N additionally checks the PR description of PR N through `gh api` (run it after opening the PR).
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
FORK="$(git merge-base HEAD "$BASE")"
if git merge-base --is-ancestor "$BASE" HEAD; then ok "branch contains $BASE"
elif conflicts="$(git merge-tree --write-tree --name-only HEAD "$BASE" 2>/dev/null)"; then
  ok "branch merges cleanly into $BASE (no need to merge $BASE first; do not re-render the chart)"
else
  fail "branch conflicts with $BASE in: $(printf '%s\n' "$conflicts" | sed -n '2,/^$/p' | tr '\n' ' ')"$'\n'"      merge $BASE, keep $BASE's version of generated files, see AGENTS.md 'Parallel workers'"
fi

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

# 4. Tracker (tracker/phases.json + tracker/tasks/*.json): valid, progress chart new and showing a change
python3 tracker/tasks.py check >/dev/null || { python3 tracker/tasks.py check; fail "tracker invalid (see message above)"; }
python3 tracker/tasks.py check | sed 's/^ok:/ok:  /'
python3 tracker/build.py >/dev/null || fail "tracker/build.py failed"

# Generated or shared files: a task PR must not touch them (they made parallel PRs conflict)
gen="$(printf '%s\n' "$changed" | grep -xE 'README\.md|tracker/tracker\.html|tracker/tracker\.json' || true)"
if [ -n "$gen" ]; then
  python3 -I - "$FORK" <<'PY' || fail "README.md progress section / tracker.html / tracker.json changed: they are generated on main; restore them (git checkout $BASE -- <file>)"
import subprocess, sys, os
def sect(s):
    a, b = "<!-- TRACKER:START -->", "<!-- TRACKER:END -->"
    return s[s.index(a):s.index(b)] if a in s and b in s else ""
base = subprocess.run(["git", "show", f"{sys.argv[1]}:README.md"], capture_output=True, text=True).stdout
cur = open("README.md").read()
bad = sect(base) != sect(cur)
for f in ("tracker/tracker.html", "tracker/tracker.json"):
    tracked = subprocess.run(["git", "ls-files", "--error-unmatch", f], capture_output=True).returncode == 0
    bad |= tracked
sys.exit(1 if bad else 0)
PY
fi

# A task PR is one that moves or adds a task (semantic diff against the fork point, not file paths)
moved="$(python3 -I - "$FORK" <<'PY' || echo "?"
import sys; sys.path.insert(0, "tracker"); import tasks as T
b, c = T.flat(T.load_ref(sys.argv[1])), T.flat(T.load())
print(" ".join(i for i in c if b.get(i, {}).get("s") != c[i]["s"]))
PY
)"
tracker_changed=0; [ -n "$moved" ] && tracker_changed=1
if [ "$moved" = "?" ]; then fail "cannot compare the tracker with the fork point $FORK"; tracker_changed=0; fi
if [ "$tracker_changed" = 1 ]; then
  ok "task PR: tasks moved/added: $moved"
  shared="$(printf '%s\n' "$changed" | grep -xE 'NOTES\.md|CLAUDE\.md|CONTINUE\.md|README\.md|tracker/phases\.json|tracker/(build|progress|tasks)\.py|scripts/check-pr\.sh' || true)"
  [ -z "$shared" ] && ok "no shared files touched" \
    || fail "task PR edits shared files (put findings in notes/<task-id>-<slug>.md; tooling goes in its own PR):"$'\n'"$shared"
  newpngs="$({ git diff --name-only --diff-filter=A "$BASE"...HEAD; git diff --name-only --diff-filter=A HEAD; git ls-files --others --exclude-standard; } | sort -u | grep -E '^docs/pr/.*\.(png|svg)$' || true)"
  [ -n "$newpngs" ] && ok "new progress image: $(echo "$newpngs" | tr '\n' ' ')" \
    || fail "task PR without a NEW docs/pr/<task-id>-progress.png (render: python3 tracker/progress.py site, then convert; never overwrite another PR's image)"
  python3 -I - "$FORK" <<'PY'
import sys; sys.path.insert(0, "tracker"); import tasks as T
b, c = T.flat(T.load_ref(sys.argv[1])), T.flat(T.load())
done = lambda d: sum(t["s"] == "done" for t in d.values())
print(f"ok:   PR body line: base: {done(b)}/{len(b)} done -> this PR: {done(c)}/{len(c)} done")
PY
else
  warn "no task moved: every task PR must move a task (tooling/process PRs are exempt)"
fi
modpngs="$(git diff --name-only --diff-filter=M "$BASE"...HEAD | grep -E '^docs/pr/' || true)"
[ -z "$modpngs" ] || fail "modifies existing images of other PRs: $modpngs"

# 5. Evidence: every task newly done or blocked needs a notes/ file of this branch naming it
python3 -I - "$FORK" "$changed" <<'PY' || fail "task(s) newly done/blocked without evidence in a notes/*.md file changed by this branch"
import sys, os; sys.path.insert(0, "tracker"); import tasks as T
b, c = T.flat(T.load_ref(sys.argv[1])), T.flat(T.load())
files = [f for f in sys.argv[2].split("\n") if f.startswith("notes/") and f.endswith(".md") and os.path.exists(f)]
text = "".join(open(f).read() for f in files)
need = [i for i in c if c[i]["s"] in ("done", "blocked") and b.get(i, {}).get("s") != c[i]["s"]]
miss = [i for i in need if i not in text]
if miss: print("missing in this branch's notes/ files:", ", ".join(miss)); sys.exit(1)
if need: print("ok:   notes/ evidence for", ", ".join(need), "in", " ".join(files))
PY
# notes files: named by task id; editing another task's existing notes file is allowed but can conflict
for f in $(printf '%s\n' "$changed" | grep -E '^notes/' || true); do
  case "$(basename "$f")" in P[0-9]*.md|README.md) ;; *) fail "$f: notes files are named notes/<task-id>-<slug>.md" ;; esac
done
modnotes="$(git diff --name-only --diff-filter=M "$BASE"...HEAD -- notes/ || true)"
[ -z "$modnotes" ] || warn "edits existing notes of earlier PRs (fine for corrections, may conflict with open PRs): $(echo "$modnotes" | tr '\n' ' ')"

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

# 7. PR description (optional, after opening the PR). REST only: gh pr view needs GraphQL, refused in cloud sessions.
if [ -n "$PR" ]; then
  repo="$(git remote get-url origin | sed -E 's#^.*github\.com[:/]##; s#\.git$##; s#^.*/git/##')"
  body="$(gh api "repos/$repo/pulls/$PR" --jq .body 2>/dev/null || true)"
  [ -n "$body" ] || fail "cannot read PR $PR body (gh api repos/$repo/pulls/$PR)"
  if [ "$tracker_changed" = 1 ]; then
    echo "$body" | grep -qE 'docs/pr/[^ )]+\.(png|svg)' && ok "PR body links a docs/pr image" || fail "PR body has no docs/pr image"
    echo "$body" | grep -qE '(main|base): *[0-9]+/[0-9]+ done *(->|→) *this PR: *[0-9]+/[0-9]+ done' \
      && ok "PR body has the 'base: X/Y done -> this PR: X'/Y' done' line" || fail "PR body lacks the 'base: X/Y done -> this PR: X'/Y' done' line"
    echo "$body" | grep -qE 'notes/P[0-9]' && ok "PR body points to its notes/ file" || warn "PR body does not link its notes/<task-id>-*.md file"
  fi
  echo "$body" | grep -qE 'https?://raw\.githubusercontent\.com' \
    && fail "PR body links raw.githubusercontent.com (404 on this private repo); use https://github.com/gira0/ballerburg/blob/<branch>/docs/pr/<file>.png?raw=true" \
    || ok "no raw.githubusercontent.com image links"
  echo "$body" | grep -q 'claude-projects-attribution\|Requested by' && ok "requester attribution" || warn "PR body lacks the requester attribution lines (project threads)"
  echo "$body" | grep -q 'Generated with \[Claude Code\]\|Generated by \[Claude Code\]' && ok "attribution line" || fail "PR body lacks the attribution line"
fi

echo
if [ "$fails" -gt 0 ]; then echo "$fails check(s) FAILED"; exit 1; fi
echo "all checks passed"
