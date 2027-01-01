# Ballerburg port project

Agent instructions for any coding agent or contributor (vendor-agnostic). `AGENTS.md` is the single
source of truth; `CLAUDE.md` only imports it. Edit this file, never `CLAUDE.md`. Also read `CONTINUE.md`
at the start of every session (worker loop, task picking, PR delivery).

Goal: reverse-engineer the 2001 Ascaron PC game Ballerburg (32-bit x86 MFC/C++ PE, not packed) and port it to modern hardware / web browser.

- Setup is automatic: the committed `.mcp.json` starts the `rea` MCP server via `scripts/rea-mcp.sh` (installs REA, JDK 25, Ghidra 12.2 into ./tools on first start), and `./setup.sh` (idempotent) downloads the ISO from the private release `game-media` and extracts it to ./extracted. Locally approve the project `rea` server, or decline it if a user-level `rea` already exists.
- Game media (`ballerburg/`, `extracted/`) is copyrighted: never commit or publish it.
- Main targets: `extracted/exe/Ballerburg.exe` (+ near-twin `Spawn.exe`), `extracted/CBS.exe`. Data files in `extracted/Data` (152 MB).
- Game DLLs: `extracted/installer/app/` (renderer `d3d_Dll.dll`, network `Schnelltransfer.dll`, plus `Vto.dll`, `aim.dll`, `mss32.dll`, `Geometry.dll`). They are packed inside `Setup.exe`; `scripts/extract-installer.sh` unpacks them (`setup.sh` runs it). Older notes that call them "not on the media" are outdated.
- Findings: one file per task in `notes/` (`ls notes/` is the index); `NOTES.md` is the short overview.
- Plan: `tracker/phases.json` + one file per task in `tracker/tasks/`; use `python3 tracker/tasks.py --help`.
- C reconstruction (tasks P9.01-P9.26): the C is game-derived and lives only in the **private** repo
  `gira0/ballerburg-og` (Simon, 2026-12-28; it was in `decomp/` here before and was removed from history). Never
  commit decompiled C to this repo. Clone it next to this repo (or set `BALLERBURG_OG`). Method: `docs/decompile-c.md`.
  Its own `AGENTS.md` covers byte matching with Visual C++ 6 (toolchain, downloads, compare script).
- Function explanations: before writing or changing one, follow `.claude/skills/explain-game-code/SKILL.md`
  (format, levels, how bugs of the original are marked, checks). Bugs found so far: `docs/original-bugs.md`.
- System specs: `docs/spec/<system>.md` (the current truth, with links to the evidence). Port: `port/`.
- Progress figure: function coverage (`tracker/coverage.json`, written by
  `tools_src/coverage_audit.py --record` after a batch of analysis PRs), shown beside the task count.

## Cloudflare
- Agent setup (from https://developers.cloudflare.com/agent-setup/prompt.md), once per machine:
  `claude plugin marketplace add cloudflare/skills && claude plugin install cloudflare@cloudflare`, then `/reload-plugins`.
  Use its skills and MCP servers, and check current docs, before answering from memory.
- The private test site is a Cloudflare **Worker** with static assets, deployed with Wrangler (`port/README.md`;
  Pages before). It holds game files: keep `run_worker_first` in `port/site/wrangler.jsonc` (without it the files are
  served without the password), and keep the Worker's name and address out of this public repo.

## Getting the game media (cloud sessions)
`gh release download` and `gh release view` use GraphQL, which is refused in cloud agent sessions
(403). `./setup.sh` falls back to REST on its own; to fetch by hand use REST only:
```bash
gh api repos/gira0/ballerburg/releases/tags/game-media --jq '.assets[] | "\(.id) \(.name) \(.size)"'
mkdir -p ballerburg && gh api -H "Accept: application/octet-stream" \
  repos/gira0/ballerburg/releases/assets/<id> > ballerburg/<name>.ISO
7z x -y -oextracted -- ballerburg/<name>.ISO      # apt-get install -y p7zip-full if 7z is missing
```
The same holds for PRs: `gh pr create`/`gh pr view` fail; use `gh api repos/gira0/ballerburg/pulls ...`.

## Parallel workers: rules that keep PRs conflict-free
Many workers open PRs at the same time and they are merged with merge commits in any order. Every
file therefore has one owner. A task PR only adds or edits files it owns:

| Path | Owner | Rule |
|---|---|---|
| `notes/<task-id>-<slug>.md` | the PR of that task | New file per task (or per PR, named after its first task id). Findings, addresses, reproduce command. |
| `tracker/tasks/<id>.json` | the PR that moves that task | Change with `tracker/tasks.py set`; new follow-up tasks with `tracker/tasks.py add` (new file). |
| `tracker/decomp/P9.<nn>.json` | the PR of that C module task | Functions of one C module and its `l1`/`l2` lists (addresses only, no code). Each game function is in exactly one module; `tasks.py check` enforces it. |
| `tools_src/<tool>.py` | the PR that adds it | New tools get new files; editing another tool is fine but say so in the PR. |
| `NOTES.md`, `AGENTS.md`, `CLAUDE.md`, `CONTINUE.md`, `tracker/phases.json`, `tracker/coverage.json`, `tracker/*.py`, `scripts/`, `.github/` | shared | Only in tooling/process PRs, never in a task PR. |
| `README.md` progress section | generated on main | Never edit or commit it. The `tracker-readme` workflow rewrites it after each merge. |
| `tracker/tracker.html`, `site/` | generated locally | Gitignored. `python3 tracker/build.py` and `tracker/progress.py` write them. |

- **Never hand-merge generated files.** If a merge of `main` conflicts in `README.md` or anything
  generated, take main's version (`git checkout origin/main -- README.md`) and move on.
- **Do not merge `main` just to be current.** `scripts/check-pr.sh` only fails when the branch
  would actually conflict (`git merge-tree`). The progress chart compares with the branch's fork
  point, so it stays valid after `main` moves; render it once.
- **Commit signing is opportunistic:** sign only if a key is configured and works without prompting; otherwise commit unsigned. Never block on it, never `git push -f`.
- **Correcting an earlier finding:** small fixes to another task's notes file are fine, but prefer
  writing the correction into your own notes file ("corrects notes/P2.3-extractor.md: ...") when an
  open PR might touch the same file.
- **Old branches** (made before this layout, with sections appended to NOTES.md and edits to
  `tracker/tracker.json`): run `git fetch origin && python3 scripts/adapt-branch.py` once, review,
  commit, push. It merges main and moves the branch's notes and task changes into the new files.

## Claiming tasks (who is doing what)
Cloud sessions cannot always choose their branch name, so the claim is a **draft PR**, not a branch.
Run `python3 scripts/claims.py` to see every claim and blocker (`--task <id>` for one task).

1. **Check first.** Before starting a task, run `python3 scripts/claims.py --task <id>`. If a
   draft or ready PR already holds the id, or the id is still claimed and not stale, take another task.
2. **Claim.** On your branch, run `git commit --allow-empty -m "claim <id>"`, set the task to
   `doing` (`tracker/tasks.py set <id> doing`), push, and open a **draft** PR titled
   `[<id>] <what you are doing>`. Open the PR with `gh api repos/gira0/ballerburg/pulls -f draft=true ...`.
   One open PR per branch: if your branch already has a PR for another task, finish or retitle it first.
3. **Discuss in the PR.** Other workers and maintainers comment on the draft. Keep pushing commits while
   you work, since a claim with no push for **24 hours is free** and `claims.py` shows it as such.
4. **Blocked.** Open an issue titled `[blocked] <id>: <what is needed>`, or `[local] <id>: <need>` when it
   needs the owner's PC (see "When to ask" in CONTINUE.md). Set the task to `blocked` in your PR. The issue
   is listed by `claims.py`; no @mentions.
5. **Finish.** Retitle the PR to `<id>: <what was found/built>` (the 4b rules), and
   mark it ready: `gh api -X POST repos/gira0/ballerburg/pulls/<n>/ccr/ready_for_review`. The same PR
   carries the task; do not open a second one.

Claims are advisory: they only stop two workers starting the same task. A stale claim (no push for 24 hours)
may be taken over; say so in the new PR.

## Before opening a PR
Always run CI's checks too, on the committed state, before every push that opens or updates a PR:
`scripts/check-pr.sh` covers only some of them. `.github/workflows/checks.yml` is the authority; if it gains a step, add
it here. `shellcheck` and `actionlint` come from the system (`brew install shellcheck actionlint`).
```bash
(
  set -euo pipefail
  [ -x tools/betterleaks/bin/betterleaks ] || { python3 -m venv tools/betterleaks && tools/betterleaks/bin/pip install -q betterleaks-cli==2.0.3; }
  PATH="$PWD/tools/betterleaks/bin:$PATH" scripts/secret-scan.sh   # token grep + betterleaks
  shellcheck -S warning scripts/*.sh
  actionlint
  python3 -I tools_src/explain_audit.py --check
  # Port tests on a clean export of HEAD: a file that is ignored or not committed must not count.
  d="$(mktemp -d)"
  git archive HEAD | tar -x -C "${d:?}"
  (cd "${d:?}/port" && npm ci --silent && npm test)
  rm -rf -- "${d:?}"
)
```
A secret finding in any commit of any local branch fails the scan, and a new commit does not remove it.

1. `git fetch origin && scripts/check-pr.sh` and fix every FAIL (game media, secrets, image metadata,
   tracker validity, generated/shared files untouched, notes evidence for every
   task newly `done`/`blocked`, `--selfcheck` of changed tools).
2. Open the PR with `gh api repos/gira0/ballerburg/pulls -f title=... -f head=<branch> -f base=main -f body=...`.
   Requesting the PR author as reviewer is refused (422); skip it. Use the exact pushed branch name in blob links (`git branch --show-current`).
3. `scripts/check-pr.sh --pr <number>` checks the description (REST, works in cloud sessions).

PR body requirements (task PRs):
- Title `<task-id>: <what was found/built>`.
- In project threads, start with the two attribution lines the session gives you
  (`<!-- claude-projects-attribution: ... -->` and `_Requested by ..._`).
- Tasks moved, a short findings summary that links the `notes/<task-id>-<slug>.md` file.
- The line `base: X/Y done -> this PR: X'/Y' done` (check-pr prints it) and the P-phase line.
- No images in the PR: the repo keeps none (see CONTINUE.md 4b). The PR text states the numbers.
- End with the attribution line from the session's system reminder.

