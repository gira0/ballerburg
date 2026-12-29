# C reconstruction of Ballerburg.exe: how to work on it

Status (2026-12-27): approved by Simon. Work is split into 26 module tasks `P9.01`..`P9.26` (`tracker/tasks/`,
member lists in `tracker/decomp/P9.NN.json`). The pilot below (10 functions) is the first evidence; the rest of
this file is the working method for a module worker. Plan: `/mnt/project-files/plans/decompile/plan-2026-12-26.md`.

## Where the C lives (read first)

- **The reconstructed C is in the private repo `gira0/ballerburg-og`** (Simon, 2026-12-28). It is game-derived and is
  never committed here. It is grouped by subsystem, one file per function; `manifest.json` there maps each module
  P9.NN to its files. `tools_src/decomp_check.py` reads it from `../ballerburg-og` or `$BALLERBURG_OG`.
- Byte matching with Visual C++ 6 is being tried there too; see its `AGENTS.md`.
- The raw Ghidra dump and the skeletons stay in `extracted_out/decomp/` (gitignored) and are rebuilt from the media.
- Only addresses, counts and notes go into git here: `tracker/decomp/P9.NN.json`, `tools_src/decomp_vectors/P9_NN.py`
  (RANGES only, no code), `notes/P9.NN-*.md`.

## Module workers (P9.01..P9.26)

Up to five workers at a time. Each takes one `todo` module task (`python3 tracker/tasks.py next`), claims it as
described in AGENTS.md, and then:

1. **Dump** (once per container): `python3 tools_src/decompile_dump.py --run` (about 5 min). Check with
   `python3 -I tools_src/decompile_dump.py --selfcheck` (3989 procedures = 3404 bodies + 585 external).
2. **Skeleton**: `python3 -I tools_src/decomp_skeleton.py P9.NN --out extracted_out/decomp/skeleton/P9.NN`.
   It writes `arena.h`, `arena.c`, `protos.h` and `P9_NN.c`, one `f<address>` function per game function, with
   Ghidra's parameter names and fixed-width types. Every body is `TODO_BODY();`, which traps when run, so an
   unwritten body cannot pass a check. The tool never overwrites a file (`--force` to do that), so your C is safe.
   The functions are `f<hex address>` (no `0x`, no leading zeros): `f4013f0`.
3. **Bodies**: write each body from the Ghidra text in `extracted_out/decomp/functions/<address>.c` and the
   explanation `notes/P1.18*` (the spec). Keep the signature unless the explanation says otherwise. Rules:
   - Memory is the flat arena: `M8/M16/M32/MI32/MF(address)`. An address is never a real C pointer. Pointer
     parameters and return values are `uint32_t` arena addresses (the skeleton already does this).
   - A callee in another module is called by its `f` name; `protos.h` declares the game functions. Library
     procedures (MFC, CRT, imports) are not declared: declare them in the module file and say so in the notes.
   - Original bugs keep their code and carry an `/* ORIGINAL BUG */` comment with the row of
     `docs/original-bugs.md`. Do not fix them.
   - Build flags: `-std=c99 -fno-strict-aliasing -fwrapv`.
4. **Ranges**: `python3 -I tools_src/decomp_refs.py P9.NN` lists the data addresses the module's code touches.
   These are suggestions; widen each to the table size from the explanation (the pilot missed a read past 0x100
   bytes of a table). Put the final list in `tools_src/decomp_vectors/P9_NN.py`, `RANGES`. The vectors use only
   that list.
5. **Vectors and check**: run the original in the emulator on made-up inputs (`tools_src/state_vectors.py`
   `Machine`), run the C on the arena, compare the return value and every byte of `RANGES`. The shared runner for
   module vectors is not written yet: the first module worker that needs it adds `tools_src/decomp_check.py`
   (in its own PR, and says so). Until then, the pilot harness is the model. Target: L2 vectors with 0 mismatches.
   **Written (2026-12-27):** `tools_src/decomp_check.py P9.NN` is the shared runner. It reads the C from
   ballerburg-og, the vectors from `tools_src/decomp_vectors/P9_NN.py` (`cases(m)`, `STUBS`) and
   the ranges from `tracker/decomp/P9.NN.json`. `--record` writes the l1/l2 lists. `--selfcheck` checks a correct and a
   wrong isqrt against the emulator. Functions that call bridge_/lib_ code or other modules stay at L1.
6. **Notes and PR**: `notes/P9.NN-<slug>.md` with the level reached per function (L1 compiles, L2 matches),
   which functions are only run inside a caller's vectors, and every bug marked. Then:
   `python3 tracker/tasks.py set P9.NN done` (or `blocked` with the reason), `python3 tracker/pr_text.py` for the
   PR text, and the usual `scripts/check-pr.sh`. The PR is text only: no images, no C, no code excerpts.

## Choices taken

| Plan choice | Taken | Why |
|---|---|---|
| 1. Scope | `Ballerburg.exe` only | `Spawn.exe` later; the two DLLs stay out |
| 2. Language | **C99, gcc**, one module file per task | Simon approved the C decompile. Also builds to WebAssembly later |
| 3. Relation to `port/` | separate track, nothing imported yet | `port/` is TypeScript; L2 results may feed its tests later |
| 4. Original bugs | kept, marked `/* ORIGINAL BUG */` with its row in `docs/original-bugs.md` | no fixes in the reconstruction |
| 5. Byte-exact | being explored (2026-12-29) | first six functions match with VC6 under Wine; see `AGENTS.md` in `gira0/ballerburg-og` |
| 6. Licence / publishing | private: the C is only in `gira0/ballerburg-og` | Simon, 2026-12-28 (replaces the publication of 2026-12-27) |

## Files

| Path | In git | What |
|---|---|---|
| `tools_src/decompile_dump.py` | yes | exports Ghidra C of all 3989 procedures through REA into `extracted_out/decomp/` (`--run`), checks it |
| `tools_src/decomp_skeleton.py` | yes | writes the C skeletons of a module (or `--all`) from the dump; `--selfcheck` also compiles them with gcc |
| `tools_src/decomp_refs.py` | yes | suggests the snapshot ranges of a module; `--write` creates its vector file |
| `tools_src/decomp_vectors/P9_NN.py` | yes | the RANGES of one module (addresses only) |
| `tools_src/decomp_pilot.py` | yes | pilot vectors (10 functions, plus three bug grids of the scatter) against the emulator |
| `tools_src/state_vectors.py` | yes (existing) | emulator `Machine`, made-up inputs, the bug grids and their asserts |
| `extracted_out/decomp/` | **no** | raw Ghidra C and skeletons of the whole EXE |
| `gira0/ballerburg-og` (private) | **not here** | the reconstructed C, grouped by subsystem |

## Ghidra output: what to check first

The pilot found three kinds of mistake in Ghidra's C. Check them in every module:

1. **Float constants.** Ghidra writes `+ 0.1`. The original does the arithmetic in 32-bit float:
   `(float)x * 0.01953125f + 0.1f`. Computing in double gave a last-bit difference (found by the emulator).
2. **Pointer element size.** `&DAT_02177b70 + n` where the pointer is `undefined4 *` moves by 4 bytes per step,
   not 1 (found by the emulator in `0x44d0c0`). Check the declared type of the pointer, not only the arithmetic.
3. **Table bounds of a read.** A class byte that indexes a table beyond the first 0x100 bytes was missed by a
   too-small snapshot range. Snapshot ranges must cover the largest index the code can compute.

Ghidra also writes Windows typedefs (`DWORD`, `HMODULE`, ...) and `float10`; the skeleton maps them. About 9100
`undefined` tokens are left in the dump; the skeleton fixes them in signatures only, bodies are written by hand.

## Pilot result (2026-12-27): the C of the pilot is not kept

Command: `python3 -I tools_src/decomp_pilot.py --selfcheck`. It needs `extracted_out/pilot/c/pilot.c`, which was
written in a container that is gone, so **the pilot cannot run again until its C is rebuilt**. The table is the
result that was recorded at the time; it is not re-checked here.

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

Added on 2026-12-27 (not yet run against C): the three hand-made bug grids of `state_vectors.bug_cases` as
scatter vectors (middle, row 0, corner, 3 seeds each). The original side of these grids is checked by
`python3 -I tools_src/state_vectors.py --selfcheck`: its asserts show the one-cell-off y axis (10,19), the row-0
wrap to column 9 row 62, and the corner leaving the map (-1,-1). So the bug paths are reached by the original;
the C side is proven only when the pilot runs again.

Gaps still open:
- The original's bug paths in `0x4013f0` are proven on the original side only (see above).
- 0x401540 and 0x44d0c0 have no vectors of their own.

## Cost and what was done before scaling

- Wall time of the pilot: setup a few minutes, one `decompile_all` export of the whole EXE (about 4 min, 3989
  procedures), the pilot run about 12 s. Writing and fixing the C by hand took three debugging rounds per
  function group; token cost was not metered.
- Done on 2026-12-27 (PR 677): skeleton generator (item 2 above), ranges per module in one file each (item 4),
  the bug grids added to the scatter vectors. Still open: the module runner, and the pilot C (lost).
- Decision still with Simon (plan section 6): publishing any reconstruction. Until then the C stays private.
