---
name: explain-game-code
description: Write or review explanations of the original Ballerburg.exe functions (notes/P1.18*-explain-*.md), mark bugs found in the original, and run the checks before the PR. Use for any P1.18 task or when a function explanation is added or corrected.
---

# Explaining the original game code

## Goal
Every game function of `Ballerburg.exe` (the list of `tools_src/coverage_audit.py`, 1,034 functions) has an
explanation a person can rely on when changing the port. A wrong statement is worse than a missing one, because
people will build on it and get bugs. So: **slow and correct, never fast and plausible.** Write only what you
established. Put everything else under `Unknown:`.

## Never do
- Never guess a purpose from a name, a neighbour, an earlier note or a string alone. Those are leads; check them.
- Never copy an earlier note's claim without reading the code. Old notes have been wrong (flight model, P4.3).
- Never change the port, or "fix" a bug of the original, in an explanation task.
- Never commit game bytes, decompiler dumps or disassembly listings. Explanations are in your own words.
- Never edit the fact lines by hand. They come from the exe.

## Format
One file per task: `notes/<task-id>-explain-<first>-<last>.md`. Its first line is
`# Explanations 0x400000-0x41ffff (P1.18b; tool: tools_src/explain_audit.py, how verified)`.
Then, sorted by address, one block per function (`##` headings may group blocks by subject):

```
### 0x401540 terrain_height_at
- Level: L2
- Purpose: Returns the terrain height under a world position.
- Convention: cdecl
- Parameters: x (int, map units), z (int, map units)
- Returns: height in world units (int)
- Effects: Reads the height grid at DAT_....; writes nothing.
- How it works: (needed for anything with a branch, loop or formula worth knowing)
- Evidence: read; emulated `tools_src/<tool>.py`
- Unknown: (only if something is open)
- Bug: seen. <what goes wrong, with which input, and what the player would notice>
- In short: <what goes wrong, in plain words>. Effect: <what the player notices>.
- Size: ...            (this line and the ones below are generated, see "Facts")
```

The example shows the shape only; do not take its content as a finding. A line that runs on is indented by two
spaces. No other text inside a block.

| Line | Rule |
|---|---|
| `Purpose` | Verb first, says what it is for, not how. No hedge words. |
| `Convention` | `cdecl`, `stdcall`, `thiscall`, `fastcall` or `custom` (register arguments: say which). Check against `Stack cleanup`. |
| `Parameters` | Each one with type, unit and valid range where established, including `this` and its class. `none` if none. |
| `Returns` | Value and meaning, or `none`. Check that callers use it before calling it a return value. |
| `Effects` | Every global written, by address and meaning; the important ones read; fields of `this` or of pointer parameters by offset; files, sound, network, drawing. `none` if none. |
| `How it works` | Steps, formulas with rounding and signedness, constants with their values, special cases, loop bounds. |
| `Forwards to` | For a pure forwarder: the target address or import. It counts as explained only when a game target is L2. |
| `Evidence` | How you know. `read` alone means decompile and disassembly were read. |
| `Unknown` | Exactly what is not established and what would settle it. |

## Levels
- **L1**: partial. Purpose says only what is established; `Unknown:` says what is missing.
- **L2**: explained. Descriptive name; Purpose, Convention, Parameters, Returns, Effects, Evidence all filled.
- **L3**: explained and checked by running it: L2 plus, in `Evidence:`, a backticked path of an emulator tool or
  port test that contains this function's address and compares its output.

L2 and L3 count as "properly explained". An honest L1 is fine. An L2 with a guess in it is a defect.

## How to read one function
1. `python3 scripts/rea-call.py --max 0 call procedure_pseudo_code '{"procedure":"0x401540"}'`
2. `python3 scripts/rea-call.py --max 0 call procedure_assembly '{"procedure":"0x401540"}'`. **Check the
   decompiler against it** for: argument count and register arguments, signed or unsigned compares and divides,
   shifts used as division (rounding of negative numbers), FPU code, structure offsets, loop bounds, switch tables.
3. `python3 -I tools_src/explain_audit.py --hints 0x401540` for strings and constant values.
4. Read at least one caller when parameters, return or purpose are not evident from the body; read callees that
   decide what the function does.
5. Search `notes/`, `docs/spec/` and `port/src` for the address. Use it as a second opinion. If it disagrees with
   the code, the code wins: write `Corrects notes/<file>` in the block, and fix `docs/spec/` if it says the wrong thing.
6. Name the function by what it does (`snake_case`; `Class__method` for methods of a known class).

## Bugs in the original
The original is documented exactly as it behaves, bugs included, and the port keeps that behaviour. Mark each one
with a `Bug:` line in the function's block, one per bug:
- `Bug: proven. ...` the original code was run and showed it (name the tool in `Evidence:`).
- `Bug: seen. ...` it follows from the machine code; not run.
Only report behaviour the code really has. State the trigger and the effect. If only the intent is in doubt
(it may be deliberate), say what the code does and why it looks wrong. Typical ones: off-by-one bounds, reads
outside a table, uninitialised values, wrong signedness, a copy-paste field, unchecked null, leaks that matter.
Every `Bug:` line has its own `In short:` line, in the same order, for a reader who does not know the code:
`- In short: Destroying a building also cancels a weapon order. Effect: the weapon being built is lost.`
- Plain words: no addresses, variable names, types or byte sizes. At most 180 characters.
- `Effect:` is what happens in the game. Claim no more than the `Bug:` line supports: write `none, the game
  never runs this code` or `not known whether it can happen` when that is the state.

`--bugs-write` collects all of them into `docs/original-bugs.md` (the short list first, the details after it);
never edit that file by hand.

## Facts
`Size`, `Stack cleanup`, `Reads`, `Writes`, `Address of`, `Imports`, `Indirect calls`, `Calls`, `Called by` are
generated. `Called by` and `Calls` are direct code references only: an empty list does not mean unused (vtables,
tables, callbacks), so do not write "unused" without showing it. `Reads` and `Writes` list absolute addresses in
the instructions, not accesses through pointers.

## Setup (once per session)
```
./setup.sh
pip install capstone pefile unicorn
python3 -I tools_src/mfc_split.py extracted/exe/Ballerburg.exe --out extracted_out/mfc-split
python3 scripts/rea-call.py start
python3 scripts/rea-call.py call open_binary "{\"path\":\"$PWD/extracted/exe/Ballerburg.exe\"}"
```
Blank blocks for a range (they start at L1 and hold the facts; append them to your file and fill them in):
`python3 -I tools_src/explain_audit.py --scaffold 0x400000 0x41ffff`. Commit only blocks you have filled in.

## Work order and PRs
- Claim the task first (AGENTS.md "Claiming tasks"). One address range per task, one PR per task.
- Work in small batches: read, write, run `--check`, commit, push. Do not write blocks from memory later.
- Before the PR, **review your own batch against the assembly a second time**: for a random tenth (at least 10
  blocks) and for every `Bug:` and `In short:` line, re-read the code and try to prove the text wrong. Say in the PR how many you
  re-checked and how many you had to correct.
- A range is done when every game function in it has a block, `--counts` is stated in the PR, and each L1 names
  what would settle it.

## Checks before every PR (the codebase has to keep working)
```
python3 -I tools_src/explain_audit.py --bugs-write
python3 -I tools_src/explain_audit.py --check      # must say the facts were checked against the exe
python3 -I tools_src/explain_audit.py --selfcheck
git diff --stat origin/main -- port/               # must be empty for an explanation task
git fetch origin && scripts/check-pr.sh            # fix every FAIL; after opening: check-pr.sh --pr <n>
```
If anything under `port/` or another tool changed after all, also run `cd port && npm ci && npm test` and that
tool's `--selfcheck`. CI runs `--check` without the game media (format, rules and bug list only), so the fact
check against the exe happens only here: never skip it.
