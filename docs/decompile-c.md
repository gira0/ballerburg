# C reconstruction of Ballerburg.exe: how to work on it

Status: pilot (10 functions). The full reconstruction is not approved; this file says how a worker does one
function, and what the pilot showed. Plan and open choices: `/mnt/project-files/plans/decompile/plan-2026-12-26.md`.

## What is built and what is not

- **L1, compiles:** a C body for a game function, built by gcc against the flat memory model below.
- **L2, behaves like the original:** the C body and the original give the same return value and the same bytes
  of every memory range the function may touch, on the same made-up inputs, run in the emulator.
- **Not planned:** L3, byte-identical machine code with the VC6 build.
- Progress is reported as "L1 n/1034, L2 m/1034". The explanation count (1034/1034, `notes/P1.18*`) is a
  separate track and is not evidence that code exists.

## Choices taken (Simon has not answered the plan's section 6; these are the recommendations, except C)

| Plan choice | Taken | Why |
|---|---|---|
| 1. Scope | `Ballerburg.exe` only | `Spawn.exe` later; the two DLLs stay out |
| 2. Language | **C99, gcc**, one shared library per module | Simon asked for "c decomp". Also builds to WebAssembly later |
| 3. Relation to `port/` | separate track, nothing imported yet | `port/` is TypeScript; L2 results may feed its tests later |
| 4. Original bugs | kept, marked `/* ORIGINAL BUG */` with its row in `docs/original-bugs.md` | no fixes in the reconstruction |
| 5. Byte-exact | not planned | needs VC6 on Simon's PC; a different project |
| 6. Licence / publishing | **nothing published**; C and dumps stay in `extracted_out/` (gitignored) | the C is derived from the game's code; Simon decides |

## Files

| Path | In git | What |
|---|---|---|
| `tools_src/decompile_dump.py` | yes | exports Ghidra C of all 3989 procedures through REA into `extracted_out/decomp/` (`--run`), checks it (`-I`, `--selfcheck`) |
| `tools_src/decomp_pilot.py` | yes | builds the C under `extracted_out/pilot/c/` and runs the L2 vectors against the emulator (`-I`, `--selfcheck`) |
| `tools_src/state_vectors.py` | yes (existing) | emulator `Machine` and made-up inputs that the pilot reuses |
| `extracted_out/decomp/` | **no** | raw Ghidra C of the whole EXE |
| `extracted_out/pilot/c/*.c` | **no** | the reconstructed C (game-derived) |

## Steps for one function

1. **Get the Ghidra C.** Either the dump (`python3 tools_src/decompile_dump.py --run`, about 5 minutes, all
   procedures) or one function at a time through REA:
   `python3 scripts/rea-call.py --max 0 call procedure_pseudo_code '{"procedure":"0x00486cf0"}'`
   and take the `normalized_result` field. The pilot used the second form for 14 functions.
2. **Read the explanation** in `notes/P1.18*-explain-*.md` (heading `### 0x...`). It holds the parameters and the
   effects, and it is the spec. Where the explanation and the decompile disagree, stop and note it.
3. **Write the C** in `extracted_out/pilot/c/<module>.c` (one file per module). Rules:
   - Memory is one array, `arena[]`. Every global, struct field and pointer keeps its original address as an
     offset into it, via `M8/M16/M32/MF` macros. A C function reads and writes memory exactly where the original does.
   - Names are ours (`f4210e0`, or a better name in the explanation). Types come from the explanation, not from
     Ghidra's `undefined4`.
   - Calls go to the C of the callee. A callee that is not written yet is not stubbed silently: leave it out of
     the module and say so in the notes.
   - Keep `-fno-strict-aliasing -fwrapv` in the build; the original is unsigned/signed mixed and relies on wrap.
4. **Write the vectors** in `tools_src/decomp_pilot.py` (or a new `tools_src/<module>_vectors.py` that follows the
   same pattern): run the original in the emulator on made-up inputs, snapshot the memory ranges before and
   after, and compare with the C on the arena. Every range the function may read or write must be in the list;
   a read outside the snapshot shows up as a mismatch, which is the point.
5. **Run** `python3 -I tools_src/decomp_pilot.py --selfcheck`. It must print `mismatches 0` for every function.
   Count the vectors and say which functions only run inside a caller's vectors.
6. **Mark the bugs.** A function whose original code has a bug listed in `docs/original-bugs.md` keeps it, with
   `/* ORIGINAL BUG */` at the line (text from its row in `docs/original-bugs.md`), and the vectors must hit it (a bug that no vector reaches is `seen`, not `proven`).

## Ghidra output: what to check first

The pilot found three kinds of mistake in Ghidra's C. Check them in every module:

1. **Float constants.** Ghidra writes `+ 0.1`. The original does the arithmetic in 32-bit float:
   `(float)x * 0.01953125f + 0.1f`. Computing in double gave a last-bit difference (found by the emulator).
2. **Pointer element size.** `&DAT_02177b70 + n` where the pointer is `undefined4 *` moves by 4 bytes per step,
   not 1 (found by the emulator in `0x44d0c0`). Check the declared type of the pointer, not only the arithmetic.
3. **Table bounds of a read.** A class byte that indexes a table beyond the first 0x100 bytes was missed by a
   too-small snapshot range. Snapshot ranges must cover the largest index the code can compute.

## Pilot result (2026-12-27)

Command: `python3 -I tools_src/decomp_pilot.py --selfcheck` (about 12 s on the local media).

| Function | Role | Vectors | Mismatches |
|---|---|---|---|
| 0x486cf0 | tax up, local player | 1024 | 0 |
| 0x486d30 | tax down, local player | 1024 | 0 |
| 0x4210e0 | counter reader (class, flag) | 2048 | 0 |
| 0x4180a0 | people growth, with windmill counter 0 and 1 | 2048 | 0 |
| 0x411ef0 | generator step | 200 | 0 |
| 0x4013b0 | masked draw with rejection | 2000 | 0 |
| 0x401360 | running sums of a 64x64 grid | 4 | 0 |
| 0x4013f0 | scatter of ground objects (18 levels) | 18 | 0 |
| 0x401540 | height lookup | only inside 0x4013f0 | 0 |
| 0x44d0c0 | object record add | only inside 0x4013f0 | 0 |

Not done: 0x40a040, 0x407400 and 0x4079a0 (their callee 0x406730 is 139 lines and needs its own module).

Gaps the pilot does not close:
- The original's bug paths in `0x4013f0` (the `sums[-1]` read when column 0, and the row-0 overflow) are reached only
  if a vector hits them. The scatter vectors use the standard grids, so they are not proven by this pilot.
- 0x401540 and 0x44d0c0 have no vectors of their own.

## Cost and what should change before scaling

- Wall time: setup (media, unicorn, REA) a few minutes; 14 pseudo-code dumps through REA, each one call; the pilot
  run is about 12 s. The slow part was writing and fixing the C by hand, which took three debugging rounds, each
  one a single emulator mismatch. Token cost was not metered in this session; measure it per worker before scaling.
- What worked: the emulator comparison caught all three Ghidra mistakes above within one run each. The flat arena
  makes the C and the emulator see the same bytes, so a test failure is a real difference.
- What should change before scaling to 1034 functions:
  1. Generate the C skeletons with a script from the dump (types, arena macros, function signatures), so a worker
     only fixes the body and the types. Do not let workers write the macros by hand.
  2. Give each module its own vector file, and put the snapshot ranges in one place per module, derived from the
     callees' static addresses (a script can list them), so no range is missed.
  3. Decide Simon's open choices (plan section 6) before the first module batch. The C in `extracted_out/` is local
     only until then, so the pilot cannot be reviewed as a PR.
  4. Add the scatter bug grids (state_vectors' `bugs` cases) to the L2 vectors so the bug paths are proven.
