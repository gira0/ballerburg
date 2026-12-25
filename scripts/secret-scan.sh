#!/usr/bin/env bash
# Secret scan used by CI (.github/workflows/checks.yml) and usable locally.
# Three checks, the run fails if any of them finds something or cannot run:
#   1. token and private-key patterns in the tracked files (git grep)
#   2. betterleaks over the whole git history (every commit reachable from HEAD)
#   3. betterleaks over the tracked files at HEAD (git archive, so no local leftovers)
# betterleaks is not vendored: install the pinned version first, e.g.
#   python3 -m venv /tmp/bl && /tmp/bl/bin/pip install betterleaks-cli==2.0.3
#   export PATH=/tmp/bl/bin:$PATH
# Exit codes: 0 clean, 1 a check found secrets, 2 a check could not run.
set -u

BETTERLEAKS_VERSION=2.0.3
cd "$(git rev-parse --show-toplevel)" || exit 2

status=0
note() { printf '%s\n' "$*"; }

note "== 1. token and private-key patterns in tracked files"
hits="$(git grep -IlE '(gh[p]_|github_pa[t]_|gh[o]_|sk-an[t]-|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KE[Y])' -- . ':!scripts/check-pr.sh' ':!scripts/secret-scan.sh' || true)"
if [ -z "$hits" ]; then
  note "clean"
else
  note "possible secrets in:"
  note "$hits"
  status=1
fi

if ! command -v betterleaks >/dev/null 2>&1; then
  note "betterleaks not found: pip install betterleaks-cli==$BETTERLEAKS_VERSION and put its bin on PATH"
  exit 2
fi
note "== betterleaks $(betterleaks version 2>/dev/null | head -n1)"

# run_bl <label> <betterleaks args...>: exit 0 clean, 1 findings, anything else = could not run
run_bl() {
  local label="$1"; shift
  note "-- $label"
  betterleaks "$@" --redact --no-banner --log-level warn
  local rc=$?
  case "$rc" in
    0) note "clean" ;;
    1) note "betterleaks reported findings ($label)"; status=1 ;;
    *) note "betterleaks could not finish ($label), exit $rc"; [ "$status" -eq 1 ] || status=2 ;;
  esac
}

note "== 2. betterleaks, git history"
if [ "$(git rev-parse --is-shallow-repository)" = "true" ]; then
  note "note: shallow clone, only the fetched history is scanned (CI uses fetch-depth 0)"
fi
run_bl "git history" git .

note "== 3. betterleaks, tracked files at HEAD"
tmp="$(mktemp -d)" || exit 2
trap 'rm -rf "$tmp"' EXIT
if git archive HEAD | tar -x -C "$tmp"; then
  run_bl "tracked files" fs "$tmp"
else
  note "could not export HEAD"
  status=2
fi

if [ "$status" -eq 0 ]; then
  note "secret scan: clean"
else
  note "secret scan: FAILED (exit $status)"
fi
exit "$status"
