# Findings

Findings live in [`notes/`](notes/), one file per task: `notes/<task-id>-<slug>.md`
(for example `notes/P1.2-imports.md`). File names sort by phase, so `ls notes/` is the index.
A PR that finishes or blocks a task adds its own notes file and does not edit this file.
This file only holds the short overview below, which rarely changes.

Read everything at once: `cat notes/*.md | less`, or search: `grep -rn 'FUN_0040d060' notes/`.

## Ballerburg.exe
- PE32 x86, image base 0x400000, entry 0xb9fd8 (in .text). Not packed (.text entropy 6.82).
- Sections: .text 6.82, .rdata 4.96, .data 4.89 (32 MB in memory, 253 KB on disk: big static buffer), .rsrc 4.35.
- MFC statically linked (olepro32/oledlg imports); the 50 bytes after the last section are a CodeView NB10 debug record (P1.6, see [notes/P1.6-overlay-spawn-diff.md](notes/P1.6-overlay-spawn-diff.md)).
- Ghidra inventory: 3989 procedures, 2728 strings (coverage unknown).
- Spawn.exe: another build, .text 16 bytes shorter, entry 0xb9fc8.

## Next
(The first session's starting list, kept as history; the current plan is the tracker.)
1. list_strings: paths, UI text, Data file names.
2. imports: DirectX / Winsock / audio libs to replace.
3. Locate game logic (cannons, physics, turns) vs MFC glue.
4. Data file formats in extracted/Data.

## Plan and tracking
Phased REA plan (P0 setup → P8 port) lives in `tracker/`: phase names in `tracker/phases.json`,
one file per task in `tracker/tasks/<id>.json` (`{"t": title, "s": status}`).
Change a status with `python3 tracker/tasks.py set P2.6 done`, add a follow-up with
`python3 tracker/tasks.py add P2.6b "title"`, see the next task with `python3 tracker/tasks.py next`.
`python3 tracker/build.py` validates and writes `tracker/tracker.html` (local view, not committed).
The README progress section is regenerated on main by the `tracker-readme` workflow.

## Repository layout for parallel PRs (decision, 2026-12-16)
Workers merge many PRs in parallel. PRs #21 to #28 each needed one or two "merge main" commits
(#22 also had to fix duplicated tracker lines, #23 had leftover conflict markers in NOTES.md).
The causes and fixes:
- Every PR appended a section at the end of NOTES.md, so any two PRs conflicted. Now: one notes file per task.
- Every PR committed the generated README.md section and tracker/tracker.html. Now: tracker.html is
  gitignored, the README section is generated on main only (`.github/workflows/tracker-readme.yml`).
- tracker.json held all tasks one per line. Git also reports a conflict when two branches change
  *adjacent* lines (verified with a two-line test repo), so P1.6 and P1.7 in different PRs collided, and
  follow-up tasks appended at the end of a phase always collided. Now: one file per task.
- The progress chart compared against the live origin/main, so every merge of main forced a re-render.
  Now it compares against the branch's fork point (`git merge-base HEAD origin/main`), which does not move.
- `scripts/check-pr.sh` required the branch to contain origin/main. Now it only requires a clean merge
  (`git merge-tree --write-tree`), so workers no longer merge main just to pass the check.
- Not used: a `.gitattributes` merge driver. GitHub's merge button ignores custom merge drivers, so it
  would only help local merges.
