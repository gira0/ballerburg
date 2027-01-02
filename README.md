# ballerburg

Reverse engineering of the 2001 Ascaron PC game Ballerburg, aiming at a port to modern hardware and the web. No game media is included in this repository.

The C reconstructed from the game (and the work on rebuilding the original EXE from it) is game-derived and lives in the private repository `gira0/ballerburg-og`, not here.

<!-- TRACKER:START -->
## Progress

**Decompilation (P0 to P7): 393 / 399 tasks done (98%)** `██████████████████████████████`

**Game functions properly explained: 1034 of 1034 (100.0%), 19 of them checked by running them** `██████████████████████████████`

Game functions with at least a role line: 1034 of 1034 (100.0%). Counting any cited line with 3 or more words: 1034 of 1034 (100.0%). Measured 2026-12-24 at a1662dad.

| Phase | Progress | Done |
|---|---|---|
| P0 Setup & triage | `████████████████████` | 5/5 |
| P1 Static inventory | `███████████████████░` | 96/99 |
| P2 Data formats (extracted/Data, Sound, Videos) | `████████████████████` | 66/66 |
| P3 Program structure | `████████████████████` | 29/29 |
| P4 Game logic | `████████████████████` | 136/136 |
| P5 UI & content | `████████████████████` | 27/27 |
| P6 Networking & side programs | `██████████████████░░` | 20/22 |
| P7 Dynamic verification | `███████████████████░` | 14/15 |

**Port (P8): 212 / 231 tasks done (91%)** `████████████████████████████░░`

**C reconstruction (P9): 26 / 26 tasks done (100%)** `██████████████████████████████`

<details><summary><b>P0 Setup & triage</b></summary>

- ✅ `P0.1` setup.sh, REA MCP, Ghidra project
- ✅ `P0.2` PE overview of Ballerburg.exe / Spawn.exe
- ✅ `P0.3` Open Ballerburg.exe in REA and confirm tools work
- ✅ `P0.4` Read Handbuch + Readme.txt: rules, units, features checklist
- ✅ `P0.5` Project review follow-ups (issue 221): coverage figure, port start, task priority, system specs, superseded notes, selfcheck runner, CI

</details>

<details><summary><b>P1 Static inventory</b></summary>

- ✅ `P1.1` Strings: paths, UI text, file names, format hints
- ✅ `P1.2` Imports: DirectX/Winsock/audio/video APIs to replace
- ✅ `P1.3` PE resources: dialogs, menus, icons, string tables
- ✅ `P1.4` Separate MFC library code from game code (signature matching)
- ✅ `P1.4b` Create Ghidra functions at the 625 MFC seed addresses, then split MFC vs game code by owner
- 🟥 `P1.4c` Resolve indirect calls and vtable slots to finish the game vs other split
- 🟥 `P1.4d` Resolve 1554 register and vtable call sites to shrink the other group
- ✅ `P1.4e` Type the receiver of vtable and register calls across callers (interprocedural)
- ✅ `P1.4f` Track object pointers across blocks and from operator new to type more receivers
- ✅ `P1.4g` Follow operator new results through register copies and across blocks (no new receivers found; memory-slot tracking open)
- ✅ `P1.4h` Track allocation receivers through stack and field slots
- ✅ `P1.4i` Track interior pointers (object+offset) across hand-overs to sub-object constructors
- ✅ `P1.4j` Name the sub-object vtables (0x4efbfc and others) by class
- ✅ `P1.4k` Feed receiver classes into the call resolver and re-split (P1.4c, P1.4d)
- 🟥 `P1.4l` Track receivers loaded from object fields (mov reg,[obj+off]) with field-sensitive points-to
- ✅ `P1.4m` Track receivers live into a block from an earlier block (cross-block CFG dataflow)
- ✅ `P1.4n` Pass object values across calls (arguments, new and factory returns) to type field loads for P1.4l
- ✅ `P1.4o` Keep the stack frame across import and indirect calls to type object values for P1.4l
- ✅ `P1.4p` Pops of thunks through run-time data slots (sgl exports of d3d_Dll.dll, for P1.4o)
- ✅ `P1.4q` Feed the data-slot thunk pops into the P1.4o frame analysis (2458 direct calls)
- ✅ `P1.5` Name MFC classes: CWinApp, CWnd subclasses, message maps
- ✅ `P1.6` Identify the 50-byte overlay
- ✅ `P1.7` Diff Ballerburg.exe vs Spawn.exe (what differs)
- ✅ `P1.8` Coverage audit: map understood vs unexplained game code and add tasks for the gaps
- ✅ `P1.9` Cluster 0x4cbe70 (40 unexplained functions): explain or classify the region the receiver tracker cannot type
- ✅ `P1.9a` Identify the owning class of the vtable constructor at 0x4cbe0c (PTR_LAB_004f3ee8): MFC or game
- ✅ `P1.10` Triage the 51 clusters of 3-9 and the 480 singleton unexplained game functions: library or game, role by callers
- ✅ `P1.10a` Explain singleton game functions, slice 1 (rows 1-100)
- ✅ `P1.10b` Explain singleton functions, slice 2 (rows 101-200)
- ✅ `P1.10c` Explain unexplained functions 1-100 by address
- ✅ `P1.10d` Explain unexplained functions, rows 101-200 by address
- ✅ `P1.10e` Classify unexplained functions 201-300 by address: 67 MFC, 18 CRT, 15 open
- ✅ `P1.10f` Explain unexplained functions 301-400: library classed, 3 open
- ✅ `P1.10g` Teach mfc_split the CRT locale, EH, lowio and Ctl3d clusters
- ✅ `P1.10h` Identify the 3 open functions 0x4bc563 0x4bc5f2 0x4bc687
- ✅ `P1.10j` Explain the 28 open functions from P1.10c slice 3
- ✅ `P1.10k` Name the classes behind the vtables 0x4ee208 to 0x4efb40
- ✅ `P1.10l` Identify 15 open functions from P1.10e: 4b770d 4b7864 4b7961 4b83ad 4b8422 4b8576 4b8bfb 4b8e4e 4b8e61 4b8e75 4b8eeb 4b8f7d 4b9006 4bb19d 4bb55a
- ✅ `P1.10m` Identify the 4 open functions from P1.10l: 4b770d 4b7961 4b83ad 4b8bfb
- ✅ `P1.10n` Name owner of 0x4b770d and 0x4b7961 (lock 0xd, refcount)
- ✅ `P1.10na` Name CRT lock 13 and the owner vtable of the type library cache entry
- ✅ `P1.11a` Explain 105 unexplained game functions (rows 1-105 by address)
- ✅ `P1.11b` Explain unexplained functions 106-210 by address (role lines or library codes)
- ✅ `P1.11c` Explain unexplained functions 211-315 by address: 90 MFC, 8 game, 7 open
- ✅ `P1.11d` Explain unexplained functions 316-417 by address: 91 MFC, 2 CRT, 9 open
- ✅ `P1.11da` Identify the 9 open functions from P1.11d: empty bodies and vtable constructors
- ✅ `P1.11db` Name owners of 12 open P1.11a rows and 6 empty-stub pairs from P1.11d
- ✅ `P1.11g` Name the 6 open functions from P1.11b by tracing their callers
- ✅ `P1.11ga` Find runtime caller of packed-key ctor 0x4d07bd or confirm dead
- ✅ `P1.11gb` Trace runtime hits of packed-key ctor 0x4d07bd (local capture)
- ✅ `P1.11h` Identify the 7 open functions 0x4d91fa 0x4d9282 0x4ddaa0 0x4df959 0x4df974 0x4dff89 0x4e009c
- ✅ `P1.11ha` Name the owner of the release helper 0x4d91fa (39 callers, game and library)
- ✅ `P1.11hb` Name the 36 EH owner functions behind helper 0x4d91fa by class
- ✅ `P1.11hc` Decode 0x4f7c50 owner fragments (0x4ebf50 chain) to name one EH owner
- ✅ `P1.11i` Teach mfc_split the CDC, DDX/DDV, CDialogTemplate, CArchive and help-mode clusters
- ✅ `P1.11j` Explain the 16 open rows from P1.11a (owner unknown)
- ✅ `P1.11k` Verify the MSVC EH constants behind the CRT rows of P1.11a
- ✅ `P1.12` Count library rows named by notes as library in coverage (366 rows, 28 conflicts kept)
- ✅ `P1.12a` Repair the mfc_split selfcheck: count library rows on an MFC seed and rows that make a new function
- ✅ `P1.14a` Explain the two largest unexplained game functions 0x44d500 and 0x421380 and their callers
- ✅ `P1.14b` Explain large functions 0x4048f0 and 0x402f30: LOS test and shot bucket registration
- ✅ `P1.14c` Explain large unexplained functions (0x4204e0 and next three over 512 B)
- ✅ `P1.14d` Explain large unexplained functions, part 4 (rows 4-10 by size, over 512 B)
- ✅ `P1.14e` Explain 31 mid-sized unexplained functions (33-512 B): 20 game, 7 library, 4 open
- ✅ `P1.14f` Identify the 4 open functions from P1.14e by tracing their callers
- ✅ `P1.14fa` Find callers of FUN_004b770d, FUN_004d07bd and the callback FUN_004b83ad (P1.14f follow-up)
- ✅ `P1.14fb` Name the class of the per-thread state object (TLS slot DAT_00538a00, +0x68 virtual) used by FUN_004be5b0 and FUN_004b82f7
- ✅ `P1.14fc` Find the writer of the per-thread +0x68 object and its vtable
- ✅ `P1.14fca` Runtime watchpoint on the per-thread +0x68 code pointer (writer, local capture)
- ✅ `P1.14g` Explain 0x427e80 and 0x43f220 (per-cell sibling and object-record update)
- ✅ `P1.14ga` Name the DAT_02398720 flag readers and the 0x40aaf3 caller of 0x43f220
- ✅ `P1.14gb` Find the enclosing procedure of 0x40aaf3 (object spawn caller of 0x43f220)
- ✅ `P1.14gc` Name the readers 0x40dc31, 0x4290eb and 0x4934ce..0x493962 of DAT_02398720
- ✅ `P1.14gce` Tie the byte flag view (writer 0x427e80, reader 0x453fb7) to the dword plateau view (loader 0x40d413, panel 0x4934c0, scoring 0x4290b0)
- ✅ `P1.14gd` Decode slot kind 6 handler 0x40a450 branches (0x4019b0 result, spawn vs update)
- ✅ `P1.14h` Explain first half of mentioned-only game functions
- ✅ `P1.15a` Explain the last unexplained game functions
- ✅ `P1.15b` Explain remaining mentioned-only functions
- ✅ `P1.15c` Name the 6 open functions from P1.15a (vtable owners, lock slot, free list)
- ✅ `P1.15d` Classify the 24 open mentioned-only wrappers and string helpers
- ✅ `P1.15e` Name the owners of objects A, B, C (0x5611a8, 0x561118, 0x22228d8) and the +0x20 slot and pool object
- ✅ `P1.15ea` Find the class behind objects A (0x5611a8) and B (0x561118) and the callers of 0x4b770d
- ✅ `P1.16` New coverage count on main and explain the largest open game groups
- ✅ `P1.17` Renderer DLL: what each export that the game calls does
- ✅ `P1.18b` Explain the game functions 0x400000-0x41ffff properly (skill explain-game-code)
- ✅ `P1.18c` Explain the game functions 0x420000-0x43ffff properly (skill explain-game-code)
- ✅ `P1.18d` Explain the game functions 0x440000-0x46ffff properly (skill explain-game-code)
- ✅ `P1.18e` Explain the game functions 0x470000-0x47ffff (77 functions, rules in the explain-game-code skill)
- ✅ `P1.18f` Explain the game functions 0x480000-0x48ffff properly (skill explain-game-code)
- ✅ `P1.18g` Explain the game functions 0x490000-0x49ffff properly (skill explain-game-code)
- ✅ `P1.18h` Explain the game functions 0x4a0000-0x4a7fff properly (skill explain-game-code)
- ✅ `P1.18i` Explain the game functions 0x4a8000-0x4affff properly (skill explain-game-code)
- ✅ `P1.18j` Finish the two L1 explanations of P1.18c: battle frame 0x439a70 and impact effects 0x43f790
- ✅ `P1.18k` Finish the ten L1 explanations of P1.18d (large screen, weapon model and effect functions)
- ✅ `P1.18l` Explain the two setup screen builders 0x474560 and 0x4782e0 to L2 (read the disassembly)
- ✅ `P1.18m` Explain 0x480e50, 0x482760, 0x483460, 0x4889e0 and 0x48ec70 to L2 (read the disassembly)
- ✅ `P1.18n` Explain the L1 functions of 0x490000-0x49ffff: screen drawers 0x490e00 and 0x4934c0, 0x49ede0, others marked L1
- ✅ `P1.18o` Explain the L1 functions of 0x4a0000-0x4a7fff (0x4a7b50 and others)
- ✅ `P1.18p` Explain to L2 the three functions of 0x400000-0x41ffff that P1.18b left at L1: 0x40ce40 0x40ce70 0x40ce90 

</details>

<details><summary><b>P2 Data formats (extracted/Data, Sound, Videos)</b></summary>

- ✅ `P2.1` Inventory all files: type, size, magic bytes
- ✅ `P2.2` Main.cpr / AutoData.cpr container format + Archiver.dll
- ✅ `P2.2b` Decode per-entry payload codec: LZ77 in Archiver.dll (FUN_10007784), tools_src/cpr_lz_decode.py
- ✅ `P2.2c` Test whether entry payloads are raw (flag 1 = stored?) via game-side readers FUN_00401190/FUN_004a9680
- ✅ `P2.2d` Map AutoData.cpr directory (names vs. bodies; 3rd row overlaps entry 2)
- ✅ `P2.2e` Identify the unlisted binary region in AutoData.cpr (0x1000-0x41B90, no directory row covers it)
- ✅ `P2.2f` Main.cpr directory: full 113-record walk (chained records, raw records) and name to entry map, tools_src/cpr_dir_map.py
- ✅ `P2.2g` Find the header of the 74,831-byte ml_phrasen text entry (arc_Read 0x1244F)
- ✅ `P2.2h` Map the second Main.cpr name table at 0x1415C (plateau.102 to plateau.199, not counted by header 0x28)
- ✅ `P2.2i` Name the Main.cpr records in the page at 0x8489xxx that the directory walk misses (30 WeaponFX names)
- ✅ `P2.2j` Name Main.cpr WeaponFX entries via the flat name page at 0x8489620 in the extractor
- ✅ `P2.2k` Read the CPR header directory in the game's order in read_directory, cpr_dir_map and cpr_extract; recheck Shading and plateau.-1 to 101 names in port assets
- ✅ `P2.2l` Main.cpr extractor misses name pages 0x1776400 and 0x2ab9ee0 (180 records, first record kind 1)
- ✅ `P2.2m` 26 selfchecks still expect the record names from before P8.7aa (126 plateau lists, 132 .6do files, Level names one off); update the numbers and the tools that read plateau.99 by the old order
- ✅ `P2.3` Extractor tool (Python) for .cpr archives. Done = every directory entry extracted, manifest of counts/sizes checked against the directory, --selfcheck asserts it
- ✅ `P2.3b` Locate the 142 MB of Main.cpr outside every LZ/chain entry (0x40F6608, 0x10B05A4, ...) and the 4 directory records that match no entry (Shading27.dat, Lv7_1_2.odn, plateau.-1, plateau.101)
- ✅ `P2.3c` Resolve the 3 name records that straddle a name page end
- ✅ `P2.3d` Classify Data\Shading27.dat (8192 bytes, u16 values), the last unlocated Main.cpr record
- ✅ `P2.4` Image formats (sprites, terrain, UI) to PNG
- ✅ `P2.4b` Decode the 0x01000080 .6do sprite family and the 7DO/ODN object formats to PNG
- ✅ `P2.4c` Decode the Level*.hmm grid (u32 count 16384, 128x128 cells) and check it against the P4.2b lookup
- ✅ `P2.4d` Decode the .6do and .7do 3D object headers (version, counts, vertex and face runs) to a list of meshes
- ✅ `P2.4e` Resolve the .tre and .pln size mismatch with the loader (16384 and 12288 vs 0x3000 and 0x8004) and the Level27.tre JPEG payload
- ✅ `P2.4f` Find the on-disk Level_n_2d.pln (loader 4+0x8000 bytes) or a golden vector, and compare it with the .hmm lo plane (P2.4c)
- ✅ `P2.4g` Locate the Level27 background JPEG and the Level27.jpg record (misassigned name, 65540-byte record at 138 MB)
- ✅ `P2.4h` Find the writer of the object loader pointer DAT_0222b3d0 and decode the .6do and .7do mesh runs
- ✅ `P2.4i` Obtain d3d_dll.dll (the sgl renderer that holds sgl_LoadObject and sgl_LoadOdinMesh) and decode the .6do and .7do mesh runs
- ✅ `P2.4j` Test whether the 65540-byte tail grid under Level27.jpg belongs to Level07 (smoothness and similarity)
- ✅ `P2.4k` Decode table B of Level*.hmm (second 0x8000 int16 table at bytes 32772..65539)
- ✅ `P2.4l` Find the missing DLLs (d3d_dll.dll, SchnellTransfer.dll) and check them against the EXE imports
- ✅ `P2.4m` Decode the vertex and face runs in the .6do chunks 0x80000002/3 and the .7do id-8 mesh body (sgl_DrawOdinMesh in d3d_Dll.dll)
- ✅ `P2.4n` Decode the .6do chunk blocks 0x80000002/3 and their draw path
- ✅ `P2.4o` Find the code that parses 0x80000002 block bytes (not the sgl_DrawOdinMesh stream)
- ✅ `P2.4p` Find the reader of the 0x80000002 float positions (stride 12)
- ✅ `P2.4q` Find indirect consumer of 0x80000002 float blocks
- ✅ `P2.4r` Find the record reader that loops over the 0x80000002 float block (stride 12) at 0x50339d0 cursor 0x506d4d8
- ✅ `P2.4s` Find the face or index data of the 0x80000002 position blocks (0x80000003, 'x' records at obj+0x140) and the EXE caller of sgl_RotatePointBuffer
- ✅ `P2.5` Level / map / scenario files
- ✅ `P2.6` Audio (Sound) to OGG/WAV; Videos to WebM
- ✅ `P2.7` ascaron.scripting.dll: is there a script language/data? (Lua 4.0.1, UPX-packed)
- ✅ `P2.8` cbs.ini, cdrombench.dat, config files
- ✅ `P2.9` Campaign: briefings, mission goals and unlock rule for the four campaigns (8 levels each)
- ✅ `P2.9a` Find the campaign win flag and locked-level check (unlock rule address)
- ✅ `P2.9b` Decode campaign status word DAT_0239995c writers (unlock bits)
- ✅ `P2.9c` Find where campaign mission completion is stored (block 1..31 of DAT_0239995c has no direct writer)
- ✅ `P2.9d` Find the disk writer of Data/Spieler.dat (campaign mask in 0x2399e14)
- ✅ `P2.10` ascaron.scripting.dll and menu_*.lua: which menus and game events call the Lua layer
- ✅ `P2.10a` Find the host that loads AutoData.cpr and runs menu_main.lua
- ✅ `P2.10b` Read the unnamed LoadLibrary sites in Ballerburg.exe and CBS.exe imports
- ✅ `P2.10c` Find the callers of FUN_004d2700 (Ballerburg.exe) and CBS.exe 0x40bdb0, and the Borland locale suffix
- ✅ `P2.10d` Find indirect callers of 0x4dcda7 (shortcut resolver) and the CBS message path to SafeLoadLibrary 0x40bdac
- ✅ `P2.10da` CBS/Ballerburg: find the table user of the stored 0x4dcda7 pointer (VA 0x4f1774, index base) to name the resolver caller
- ✅ `P2.11` Archiver.dll: which game calls use it and which files it reads or writes
- ✅ `P2.11a` Archiver.dll: game call sites and files it reads or writes
- ✅ `P2.11b` Archiver.dll: decode the archive format it reads
- ✅ `P2.11c` Archiver.dll: header unit table at 0x20, BAUM reader, write path
- ✅ `P2.11cb` Archiver.dll: BAUM reader (vtable slot +8) and write path (tmp_%s, arch_)
- ✅ `P2.11cc` Archiver.dll: trace arc_Reorg temp file (tmp_%s), commit caller, arch_ default
- ✅ `P2.11d` Archiver.dll: callers of the cpr readers, Level jpg path, ReleaseContainer call in FUN_0040d060
- ✅ `P2.11da` Archiver.dll: find the indirect caller of the cpr readers FUN_004a9680 and FUN_004a98c0 (no static reference; check dispatch tables)
- ✅ `P2.12` Vto.dll, aim.dll and Geometry.dll: exports used by the EXE and their role in the game
- ✅ `P2.12b` Vto.dll: .sks video container and what SKDN_RenderVideoFrame writes
- ✅ `P2.12c` sgl texture lock layout and Vto decode target for .sks frames (SKDN_RenderVideoFrame)
- ✅ `P2.13` Every byte of the level record: meaning, reader, port use
- ✅ `P2.13a` Port: pass the record's shared-loss word +0xc4 into the match (Lv2_7_1), rain and fog start counters too
- ✅ `P2.13b` Match scene: Lv2_7_1 attacker loses people when a Bauernhaus of player 3 falls

</details>

<details><summary><b>P3 Program structure</b></summary>

- ✅ `P3.1` Entry, InitInstance, startup sequence
- ✅ `P3.2` Main loop and timing (fixed step? frame-based?)
- ✅ `P3.3` Game state machine (menu, setup, play, end)
- ✅ `P3.4` Rendering path (GDI/DirectDraw), resolutions 640/800/1024
- ✅ `P3.5` Input handling (mouse, keyboard)
- ✅ `P3.6` Audio/video playback path
- ✅ `P3.7` The 32 MB .data buffer: what lives there
- ✅ `P3.8` Menu screens: UI handlers that set DAT_0221d364, DAT_02378c75, DAT_0053c374 (outside game_main_loop)
- ✅ `P3.9` Writers of DAT_00518de0 (tick ms) and DAT_0052f080 (timeout); FUN_0040e970 (not decompiled, REA budget)
- ✅ `P3.10` Classify writers of DAT_02378C75 (chapter, ~150 xrefs) and map each to its menu screen
- ✅ `P3.10b` Name the menu handler or flow that reaches each chapter writer (P3.10 open sites)
- ✅ `P3.10c` Find the button-callback invoker for screens 8, 20 and the scenario screen (call [reg+0x48] sites)
- ✅ `P3.10d` Trace key queue 0x53C3D0 and right-button paths (0x49A1F0) to the item dispatcher
- ✅ `P3.10e` Trace key pump helpers and right-button screen targets (AF4/AF8) for item or menu reach
- ✅ `P3.11` Decode the state dispatcher 0x486150: states, jump-table handlers and what each state calls
- ✅ `P3.11b` Split the 37 references to state byte 0x23A383B into writers and readers, and name each state value by its writer
- ✅ `P3.12` Cluster 0x4b5efe (105 unexplained functions) next to the startup loop and options: name roles
- ✅ `P3.13` Cluster 0x4b5b93 (36 unexplained functions, no notes neighbour): library or game, name roles
- ✅ `P3.13a` Verify oleaut32 ordinals 9, 104, 113, 150 used by COleVariant and COleCurrency helpers
- ✅ `P3.14` Cluster 0x4b8196 (32 unexplained functions, no notes neighbour): library or game, name roles
- ✅ `P3.14a` Account for the 2 cluster 0x4b8196 members not in REA name search
- ✅ `P3.15` Cluster 0x487490 (23 unexplained functions) in the menu and state dispatch path: name roles
- ✅ `P3.15a` Name roles of menu-path functions 0x4861f0, 0x486580, 0x486950-0x486b30 (weak role lines)
- ✅ `P3.15b` Name the callers and fields of menu list block 0x4861f0-0x486be0 (0x21e7150 float, kinds 0x34-0x37, slot grid 0x2380104)
- ✅ `P3.15c` Find the writer of the opponent list opp_list 0x2380a1e (3 bytes per player, read by the screen 10 opponent arrows)
- ✅ `P3.16` Tutorial: the three tutorial screens, what each step teaches and which level files they load
- ✅ `P3.16a` Tutorial: confirm step prompts and ladder conditions with a runtime trace (local)
- ✅ `P3.17` Menu and screen inventory: every screen id, its handler and its buttons (only some traced)
- ✅ `P3.17a` Confirm builders and button stores for screen ids without a unique builder

</details>

<details><summary><b>P4 Game logic</b></summary>

- ✅ `P4.1` Core data structures (players, castles, cannons, terrain)
- ✅ `P4.1b` Per-side player, castle and cannon record fields (0x160c stride, 0x583 counters, Lv side records)
- ✅ `P4.1c` Castle record layout (4 x 0x48 table, fields, state block)
- ✅ `P4.1d` Cannon sub-record fields (12-byte entries at player +0xc2, slot records 0x40)
- ✅ `P4.1da` Name block classes 0..14 (DAT_00534f18, DAT_0053516c) and the castle cell owner
- ✅ `P4.1db` Name the block classes from the castle grid runtime (P7 capture)
- ✅ `P4.1e` Explain plateau.99 (16,364 bytes, no terminator)
- ✅ `P4.1f` Locate cannon records (not in the P4.1d grid)
- ✅ `P4.1g` Identify castle position and state fields (0x23809f0 / 0xb06 tables)
- ✅ `P4.1h` Trace the second plateau name table and decode plateau.99 body
- ✅ `P4.1i` Locate castle position (x, y) on the plateau
- ✅ `P4.1j` Find the cannon record consumer of the model globals (P4.1f)
- ✅ `P4.1k` Enumerate readers of the cannon model bank 0x0221eb50 (object-tree walker and spawn path)
- ✅ `P4.1l` Locate plateau cell anchor (op 0x1d) and relate it to castle position
- ✅ `P4.1m` Reconcile plateau cell anchor (op 0x1d) with the start-cell castle centre (PR 79)
- ✅ `P4.1n` Trace callers of FUN_0044c710 (cannon slots) to the selection routine
- ✅ `P4.1o` Find run-time writers of slot index tables 0x0239bda0 and 0x0239bd80 to resolve slots 0x6d and 0x7a
- ✅ `P4.1p` Find the reader of byte-table offsets holding slots 0x7a and 0x6d
- ✅ `P4.1q` Trace FUN_0044cb60 (type 0x10 rank 16, slot 0x6d) to the cannon record
- ✅ `P4.1r` Name object ids 0x11a-0x11d and the spawn fields of record 0x51ef10
- ✅ `P4.1s` Decode spawn fields f0-f3 (+0xc0, +0xc4, +0xc8, +0x20) of upgrade spawns
- ✅ `P4.1t` Find the renderer reader of spawn field f3 (+0x20) of upgrade nodes
- ✅ `P4.1u` Capture a cannon in play (build one via input script) and watch the cannon model slots
- ✅ `P4.1v` Per-cannon game state (owner, aim, power, damage): find the record behind the carriage/barrel scene nodes; candidates node +0xe8/+0xec
- ✅ `P4.1w` Weapon slot record: where the reload countdown is loaded and the unread fields (static; runtime damage is local issue #306)
- ✅ `P4.1x` Weapon reload: name the event array producer, the table-load caller and the start of the countdown after a shot
- ✅ `P4.1xa` Weapon reload: count the countdown adds per cannon shot (one state-6 event, count 1) and find the state-1 producer at 0x4069de
- ✅ `P4.1xb` Reload: read cannon countdown after one shot at runtime (expect 352)
- ✅ `P4.2` Terrain generation + RNG (seed, algorithm)
- ✅ `P4.2b` Terrain height lookup (FUN_00401540) and object store (FUN_0044d0c0): reproduce and trace the renderer
- ✅ `P4.2c` RNG state before level load: which draws precede FUN_00436330's scatter call
- ✅ `P4.2d` Terrain object store (FUN_0044d0c0): record layout, buckets, capacity
- ✅ `P4.3` Projectile physics (gravity, wind, drag, collision)
- ✅ `P4.3b` Map callers of the 25.0, 6.0 and frame-dt users; gravity candidate FUN_0044e850
- ✅ `P4.3c` Horizontal motion: track-endpoint interpolation, no dt integrator, wind and drag absent from per-frame flight
- ✅ `P4.4` Damage, destruction, terrain deformation
- ✅ `P4.4b` Find the projectile-to-structure damage path (castle, cannon, object hit)
- ✅ `P4.4c` Decide whether terrain changes at runtime: find stores into the height table or prove there are none
- ✅ `P4.4d` Trace non-cell hit branch (0x5356f0 table) to cannon or object records
- ✅ `P4.4e` Trace the owner box gate and the 0x2380404 object list after the non-cell hit (0x403f1f..0x403fb0, 0x406220)
- ✅ `P4.4f` Exec breakpoint on 0x4063c0 during one full match: confirm the radial height writer never runs (P4.4c follow-up)
- ✅ `P4.4g` Tie the 10-byte non-cell table at 0x5356f0 to a cannon or object record (type word, damage byte +7)
- ✅ `P4.4h` Trace the source of the non-cell index t (0x5356f0) and the 13-slot writers (0x2380404)
- ✅ `P4.4i` Trace writers of the 13-slot table at 0x2380404
- ✅ `P4.4j` Name the routine that writes 0x4091de (dl into 0x2380404) and its value source
- ✅ `P4.5` Turn order, win/lose conditions
- ✅ `P4.5b` Find the palace-destroyed trigger (state 0x11) and the turn advance DAT_0221d384
- ✅ `P4.5c` Trace the source of action state 0x11 (palace destroyed) to its writer
- ✅ `P4.5d` Find the palace-destroyed check (structure 0 of palace), not the 0x11 item
- ✅ `P4.5e` Verify cell type 0x1c is the palace (loader Palast_Ruine push)
- ✅ `P4.5f` Find the write of object type (+8) when a castle cell is placed
- ✅ `P4.5g` Find the caller of FUN_0040a450 and the index formula of table 0x221ef00
- ✅ `P4.5h` Writer of palace cell type 29 (plateau op 0x1d) and selector of model 264
- ✅ `P4.5i` Find what sets a destroyed palace to ruin model 264 (Palast_Ruine)
- ✅ `P4.5j` Decode plateau op order per player (palace queued first?) and trace cell index writer
- ✅ `P4.5k` Find the solo-match turn advance: per-turn writer of the player index (DAT_02378c6c source), with a runtime break
- ✅ `P4.5l` Capture a match that ends with a palace destroyed and break on the type 0x1d removal path (P4.5d)
- ✅ `P4.6` Economy / purchases / upgrades (if present)
- ✅ `P4.6b` Map economy cost-table ids to buildings and upgrades (0x534f88)
- ✅ `P4.6c` Find the id-to-building name table (FUN_00431ae0 loader) for the cost table ids
- ✅ `P4.6d` Trace build-menu callbacks to the constant ids passed to the build queue
- ✅ `P4.6e` Verify object type to cost id link for build hotspots (placement code, +8 field)
- ✅ `P4.6f` Name each object type from the loader and resolve Schatzkammer cost
- ✅ `P4.6g` Name object types 14 and 23 (cost 1200)
- ✅ `P4.6h` Find the research purchase path that reads cost ids 14 and 23 (upgrade slots 0x221efc4)
- ✅ `P4.6i` Find the consumer of the menu queue record (FUN_004071c0, rec +0x0f/+0x14) and check it reaches the placement id
- ✅ `P4.6j` Find which menu entry places a building: buy handler 0x45ea6f, who sets DAT_0239bd72
- ✅ `P4.6k` Page 0x1f menu path: where DAT_023a3839 goes (cost 23, FUN_004a83b0)
- ✅ `P4.6l` Name cost ids 34-53 on build pages 0x0b/0x0c (no model for type 30+)
- ✅ `P4.6m` Trace the 0x1f screen buy path: state 2 needs a fresh DAT_0239bd72 (P4.6k follow-up)
- ✅ `P4.6n` Trace whether page 0x1f can reach the buy state (DAT_023a383b=2) with the stale cost id
- ✅ `P4.6o` Runtime check: click page 0x1f buy and read DAT_023a383b, DAT_0239bd72, DAT_0239b377
- ✅ `P4.7` Computer opponent AI
- ✅ `P4.7b` Derive AI shot angle and power from the chosen target cell (flight code, P4.3)
- ✅ `P4.7c` Capture AI shot parameters and map CPU level to side byte v at runtime (P7.0)
- ✅ `P4.7d` Find the writer of the AI aim grid DAT_02380104 (cell to weapon record)
- ✅ `P4.7e` Find what clears the AI cell-weapon grid at 0x2380704, its overlap, and the player byte 0x237f498
- ✅ `P4.8` Save/load game format
- ✅ `P4.9` Cluster 0x402970 (290 unexplained functions): unit and weapon slot handlers, e.g. FUN_00409310 (Kugelschlepper)
- ✅ `P4.9a` Explain cluster 0x402970 rows 1-100: unit and page slot handlers
- ✅ `P4.9b` Explain slot handlers, slice 2 (cluster 0x402970 rows 101-200)
- ✅ `P4.9c` Explain slot handlers, slice 3 (cluster 9 rows 201-290)
- ✅ `P4.10` Cluster 0x40ce20 (55 unexplained functions) next to damage and terrain deformation: name roles
- ✅ `P4.10b` Walk CRT init and atexit table to name owners of the P4.10 thunks
- ✅ `P4.11` Cluster 0x49f4d0 (47 unexplained functions) next to projectile flight and damage: name roles
- ✅ `P4.12` Four 13-function unexplained clusters (0x4a30d0, 0x4acbf5, 0x4bb6be, 0x4d3916): name roles
- ✅ `P4.12b` Classify MSVC CRT and MFC library functions in the 13-function clusters (46 functions) as library in mfc_split
- ✅ `P4.12c` Name 0x4dfa02 (region building with CombineRgn and PatBlt, 8 KB pseudo-code)
- ✅ `P4.12d` Find the runtime owner of region frame 0x4dfa02 (no static xref, call or data pointer)
- ✅ `P4.13` Freie Spiel modes Action, Schnellspiel, Taktik, Strategie, Frei: weapon sets, build and magic rules, win conditions
- ✅ `P4.13a` Freie Spiel modes: win conditions per mode, Frei index, allowance meaning
- ✅ `P4.13b` Freie Spiel: name the destroy-queue owner (0x23a431c) and the 0xc4 event; confirm winner side
- ✅ `P4.13c` Freie Spiel: runtime check of 0xc4 winner side and the state-0x11 writer
- ✅ `P4.14` Research effects: what each Universalgenie research (weapon, Mauerausbau, Zielgenauigkeit, Splitterschutz, Feuerschutz) changes
- ✅ `P4.14a` Research follow-ups: Mauerausbau wall upgrade table, weapon-count counters, aim function name
- ✅ `P4.14b` Trace Mauerausbau existing-wall handling and WEAPON_REMOVED start value at runtime
- ✅ `P4.14c` Runtime: WEAPON_REMOVED (0x237f495) after a placement and a removal in a real match
- ✅ `P4.15` Weapon types 0x30 and 0x33 (outside the P7.2 model) and per-weapon special behaviour (split, anti-zeppelin Ballista, Superwaffe)
- ✅ `P4.15a` Runtime: impact effects, Zeppelin damage write, weapon ids 39-42/53 [local]
- ✅ `P4.16` Units and workers: the top-bar 30 (30) counter and what it counts
- ✅ `P4.16a` Top-bar population counter: name DAT_02378c8a weights and the 30 (30) row label
- ✅ `P4.16b` Find the run-time fill of the population weight table DAT_02378c8a
- ✅ `P4.16c` Population weights DAT_02378c8a: capture values with one object per type
- ✅ `P4.17` Magic: spell ids 0x6e..0x7d (9 normal, 4 queen, not 18), cost, effect code and targets
- ✅ `P4.17a` Spell effects open: Regen 0x70, queen spells 0x7a and 0x7d, sound links
- ✅ `P4.17b` Find readers: spell 0x70 Regen state and sound 0x32, spell 0x7a shield state
- ✅ `P4.17c` Find the loop starter of rain sound 0x32 (variable sound index) and the 0x35 caller
- ✅ `P4.17d` Find the writer of hit-record sound byte +0x38/+0x39 (rain 0x32)
- ✅ `P4.17e` Trace the hover record +0x39 writer at runtime when rain is cast (local watchpoint)
- ✅ `P4.18` Unterstützen: find the action behind the label and what it does
- ✅ `P4.18a` Unterstützen: menu entry, page state and list draw
- ✅ `P4.18b` Unterstützen: gold transfer click handler and fields
- ✅ `P4.18c` Unterstützen: runtime check of gold transfer amount and credit side
- ✅ `P4.18d` Unterstützen: credit side of the 1000 gold transfer (record of op 0x35 at 0x406730)
- ✅ `P4.18e` Unterstützen: find the recipient credit of the op 0x35 spawn entry (0x237ff00)
- ✅ `P4.19` Götterstatue (cell type 0x1c): effect on its owner and on the round end
- ✅ `P4.19a` Götterstatue: effect on the owner is located; round end not found
- ✅ `P4.19b` Götterstatue: find the round-end reader and the owner of DAT_02378c70
- ✅ `P4.19c` Statue owner: callers of FUN_0040a450 and DAT_02378c70 at destruction
- ✅ `P4.19d` Statue hit: which player DAT_02378c70 is at destruction (state-6 slot vs hit record 0x23c1ea8)
- ✅ `P4.19e` Statue owner check: is DAT_02378c70 the struck Statue's owner at destruction (runtime capture)
- ✅ `P4.20` Computer opponent decision logic beyond statistics: planner, target and weapon choice, purchases
- ✅ `P4.20a` Decode AI build step FUN_0041c6a0 and the candidate order in FUN_0041aaa0
- ✅ `P4.20b` Name the build-step window score and the AI counters 0x14..0x16 (FUN_0041c6a0, FUN_0041aaa0)
- ✅ `P4.20c` Check build placement threshold (-2) and grid penalty at runtime
- ✅ `P4.20d` Runtime check of the CPU alarm level 0x237f49a and the doubled blast damage to the palace (local capture)
- ✅ `P4.21` Spielerverwaltung: create, select and delete player profiles and which record fields they set
- ✅ `P4.21b` Spielerverwaltung: find the Spieler.dat save path and the delete-confirm trigger (screen 0x20)
- ✅ `P4.21c` Spielerverwaltung: find the button code and screen that select table group 9 (state 0x20 delete trigger)
- ✅ `P4.21d` Name the profile screens: screen ids and labels for states 5 and 9, the delete button 0x63
- ✅ `P4.21e` Profile list: screen id for state 5 (delete list) and label key of row 11 (0x63)
- ✅ `P4.21f` Runtime check: delete list drawn on screen 9 and row 11 shows LOESCHEN
- ✅ `P4.22` Manual rules still open: damage numbers, wind, object cap 149, gold cap 2000, tax 40 percent
- ✅ `P4.22a` Map damage hit types, gold cap field and tax constant to manual rules
- ✅ `P4.22b` Name weapon ids 39-42, 53-57 and the field +0x174 behind the 2000 clamp
- ✅ `P4.22c` Buy-check weapon ids 39-42 and 53-57 at runtime (queue id)

</details>

<details><summary><b>P5 UI & content</b></summary>

- ✅ `P5.1` Menus, dialogs, layout per resolution
- ✅ `P5.1a` Battle screen paint positions: gauges, numbers and minimap drawn by the functions at 0x451310 to 0x45b8c0, per resolution
- ✅ `P5.2` Text/localisation tables
- ✅ `P5.3` Animations and effects, intro videos
- ✅ `P5.3b` Find the writer of the video index DAT_023a3839 (campaign, scene or event that picks the intro or campaign clip)
- ✅ `P5.3c` Map the weaponfx sound and effect keys (0x534388..0x5349d8) to Sound/ or CPR entries
- ✅ `P5.3d` Trace the byte table for script opcode 0x1f (FUN_00481a00) to find who plays video index 30 (Superwaffe)
- ✅ `P5.4` Options / settings
- ✅ `P5.5` Cluster 0x4018f0 (61 unexplained functions) next to options, save and render code: name roles
- ✅ `P5.6` Sound and music triggers: which game events call which sound or music routine (mss32)
- ✅ `P5.6a` Sound triggers follow-up: variable indices, channel classes, pause and volume flags
- ✅ `P5.6b` Sound follow-up: writers of index bytes, channel slots 0x10 and above, speech volume stream
- ✅ `P5.6c` Sound follow-up: +0x39/+0x38 index writers, classes 0x1f+ played?, speech dispatch tables
- ✅ `P5.6d` Sound follow-up: conditions of the 0x42a6a0 speech calls, collision kinds 2/8, 3D/loop sounds of class 0xff
- ✅ `P5.7` Options screen: every setting, its storage in settings.dat and its effect in code
- ✅ `P5.7a` Trace WriteSettings callers and the 0x2399e07 byte meaning
- ✅ `P5.7b` Trace WriteSettings callers and the 0x2399e07 byte meaning
- ✅ `P5.7c` Trace what 0x465930 gates and the 0x536a58 threshold table for byte 0x2399e07
- ✅ `P5.7d` Find the probability rule in the comment gate 0x42bc60 and the Videos .sks name
- ✅ `P5.7e` Map the rest of the Videos name table, the sub ids of sound records, and DAT_02191e70 writers
- ✅ `P5.7f` Trace the speech base index (callers of FUN_004658b0) and the clip sub name families
- ✅ `P5.8` Videos: which game events play which video index (intro, campaign, Superwaffe clips)
- ✅ `P5.8a` Trace the events that enter video state 31 (Superwaffe), the E1 start flag and the chapter-end player flag
- ✅ `P5.8b` Find writers of E1 start flag (frame -0x28), chapter-end byte 0x2380a1d, and which menu state holds k=236 (record 56, video state 31)
- ✅ `P5.9` Extras menu: high scores, medals, records and best times: storage and screens
- ✅ `P5.9a` Extras records follow-up: medal category meanings, high score field labels and name index order, sub-modes 7 and 8
- ✅ `P5.9b` Extras labels: capture medal, high score and tab words at runtime

</details>

<details><summary><b>P6 Networking & side programs</b></summary>

- ✅ `P6.1` Multiplayer protocol (Winsock/WS2)
- ✅ `P6.1b` Decode the LAN wire format and handshake in Schnelltransfer.dll
- ✅ `P6.2` CBS.exe: purpose and relation to game
- ✅ `P6.3` Setup.exe / installer, copy protection / CD check
- ✅ `P6.3b` Decode Setup.exe Inno script: registry, run and shortcut entries
- ✅ `P6.3c` Check where Ballerburg.exe and Spawn.exe sit in the installer
- ✅ `P6.3d` Decode second GetVolumeInformationA call at 0x4ed1f4
- ✅ `P6.3e` Analyse CBS.exe CD-ROM check (GetDriveTypeA)
- 🟥 `P6.3f` Decode Inno Setup 5 header (LZMA) to read [Registry] and [Run]
- ✅ `P6.3g` Run Setup.exe in a sandbox and record the registry value names it writes
- ✅ `P6.3h` Trace the path sources of the six callers of the volume helper (FUN_004d2816)
- 🟥 `P6.3i` Trace upstream callers of the path-taking open helpers (FUN_004d2031, FUN_004dcd42) to game file names
- ✅ `P6.3j` Record Start Menu shortcuts and Run keys from the Setup.exe sandbox run
- ✅ `P6.3k` Observe [Run] entries that need a non-silent install (skipifsilent)
- ✅ `P6.4` Cluster 0x4b4463 (24 unexplained functions) with the file open helpers: name roles
- ✅ `P6.4a` Confirm the 24-member list of cluster 0x4b4463 (0x4b44bb owner) from a fresh mfc_split export
- ✅ `P6.5` LAN game messages: meaning of each message type, ghost mode and turn sync
- ✅ `P6.5a` Find the writer of the ghost-mode (defeated spectator) flag and its wire type
- ✅ `P6.5b` Find the spectator reader of the defeat flag 0x2380A1D == 0xFF (ghost view, LMB castle switch)
- ✅ `P6.5c` Runtime check of ghost mode: LAN game with 3 sides, one castle destroyed, log screen 0x239b377 and watched castle 0x2191ee0
- ✅ `P6.6` Schnelltransfer.dll: functions beyond the handshake (send, receive, session)
- ✅ `P6.6a` Confirm LAN search datagrams on a real game run

</details>

<details><summary><b>P7 Dynamic verification</b></summary>

- ✅ `P7.0` Write a capture protocol for the user: exact steps and what to record, so one desktop session of the user is enough (Wine/VM, screenshots, traces)
- ✅ `P7.1` Run original under Wine/VM following the P7.0 protocol (needs the user); capture reference screenshots
- ✅ `P7.1b` Capture what the first Wine session missed: two-human match (S01), in-match wind, other modes and weapons
- ✅ `P7.1c` Capture load-time writers: attach gdb before level setup so the bda0/bd80 builds are seen
- ✅ `P7.1d` In-match wind: find whether the menu Windstaerke/Windaenderung settings change the flight (base wind logged 0 so far)
- ✅ `P7.2` Frida/trace: record physics inputs and outputs
- ✅ `P7.3` Golden test vectors (terrain per seed, shot trajectories, AI moves)
- ✅ `P7.3b` Golden vectors for terrain per seed and statistical AI checks (shot vectors exist in tools_src/golden)
- ✅ `P7.5` Golden vectors for damage: hit id, cell type and durability before and after at 0x403820 and 0x405670
- ✅ `P7.6` Golden vectors for economy: gold, cost id and amounts for purchases and income over a timed match
- ✅ `P7.7` Golden vectors for turn order and round end: player index writes at 0x41583a and the loser flags
- ✅ `P7.8` Tool: which game code has run in the emulator, and which has been compared with the port
- ✅ `P7.8a` Follow-up of P7.8: give the unreached functions with a port counterpart emulator cases
- ✅ `P7.8b` Give the 0x486cf0/0x486d30 counters, terrain prefix sums and RNG, and event enqueue 0x407400 emulator cases (state-only functions from P7.8a)
- ⬜ `P7.8c` Rebuild the pilot C of decomp_pilot so its selfcheck runs again

</details>

<details><summary><b>P8 Port</b></summary>

- ✅ `P8.0` Clean-room boundary and licence: port code is MIT, assets load from the user's own copy, no ported text/art/sound committed
- ✅ `P8.1` Choose stack (TypeScript + Canvas/WebGL, or Godot web export)
- ✅ `P8.2` Asset pipeline: converted assets from own extractor (never committed)
- ✅ `P8.2a` .6do/.7do model conversion
- ✅ `P8.2b` .6do/.7do chunk-format models (131) and 2 unparsed payloads to glTF
- ✅ `P8.2c` Decode the chunk face stream (tags 0x80000005/6) of the 131 chunk models
- ✅ `P8.2d` Find the consumer of chunk tags 0x80000005/6 in d3d_Dll.dll (draw call or point-only path)
- ✅ `P8.2e` Trace obj+0x140 transform buffer 0x506d4d8 to a triangle draw call
- ✅ `P8.2f` Decode flush of the triangle command ring or runtime handler for model records
- ✅ `P8.2g` Identify the device vtable at 0x5072448 and which opcode path draws triangles (opcodes 3, 5, 0x5027460)
- ✅ `P8.2h` Write chunk models as triangles in mesh_gltf.py (faces from chunk_faces.py) and refresh the selfcheck counts of the four chunk/mesh tools for the current extraction
- ⬜ `P8.3` Game logic port; accept only when a headless test script passes: exact match for shot trajectories (tools_src/golden/shots.json) and terrain placement per seed (terrain_seeds.json), computer opponent inside the P7.3b statistical bands (ai_stats.json, no shot-by-shot AI check)
- ✅ `P8.3a` Port: reimplement the shot collision test 0x4019b0 so the port can decide where a shot lands (docs/spec/flight.md)
- ✅ `P8.3ab` Port: check the collision walk (0x4019b0) hit ticks and table load against a local runtime capture
- ✅ `P8.3b` Decode the collision walk gates 0x401a2a-0x40296b (static; hit ticks not needed)
- ✅ `P8.3ba` Map level source of the collision height table DAT_02398518 and flag byte DAT_02399870 (writers FUN_00412230, FUN_00436330, FUN_0040d413)
- ✅ `P8.3bb` Confirm level table source at run time: heights and flags for one level, and Level 08 (local capture)
- ✅ `P8.3bc` Runtime: hit ticks of the collision test 0x4019b0 in live shots
- ✅ `P8.3c` Port: economy cost table from verified building types, with a unit test
- ✅ `P8.3ca` Economy: name types 14 and 23 and trace income and repair (0x486db0)
- ✅ `P8.3cb` Find writer of cell type 14/23 and the income mode table (P8.3ca follow-up)
- ✅ `P8.3cc` Name the letter-mask loop and build-order string of the income routine
- ✅ `P8.3cd` Find the writers of the letter-string selector DAT_0237f488 (income routine)
- ✅ `P8.3ce` Trace DAT_02378ca3 readers 0x477830/0x477840 and rows of levels other than 0 (P8.3cd)
- ✅ `P8.3cf` Check selector rows for sub-level index 2 and above (DAT_005364c0 counts)
- ✅ `P8.3cg` Explain 5 k=2 records whose level flag DAT_005364b7 is 0
- ✅ `P8.3ch` Check short k=1 records and unused Lv6_1_2 reader
- ✅ `P8.3d` Port: cell durability by hit type (direct, area, id decode) with unit tests
- ✅ `P8.3e` Port turn order and round end (port/src/turns.ts, headless test)
- ✅ `P8.3g` Port: terrain placement per seed (scatter FUN_004013f0) in TypeScript, checked against the golden seeds
- ✅ `P8.3h` Find the value of T[-1] at the k==0 scatter read (malloc'd table, FUN_00401360) to settle seeds 28533 and 41880
- ✅ `P8.3ha` Runtime check: read the 4 bytes before the terrain table and column 63 of the table at the k==0 scatter read (seeds 28533, 41880)
- ✅ `P8.3hb` Correct the k == 0 terrain claim: game-checked seeds fit T[-1] = 0
- ✅ `P8.3i` Read the full area damage table (0x535190) and the starting durability per cell type; check the >1 area rule and the 0x1e half-durability branch
- ✅ `P8.3ia` Trace the writer that sets a new cell's durability byte (+4) and check it equals FULL_DURABILITY[type]; check the 0x1e branch
- ✅ `P8.3ib` Trace what sets slot word +0x1e nonzero (new cell durability 0 branch, EXE 0x408100)
- ✅ `P8.3ic` Trace the other writers of slot word +0x1e (0x40a5xx load path, 0x406ddc, 0x407d31, 0x40c39f)
- ✅ `P8.3id` Trace which build paths reach the cell durability reader with a copied slot
- ✅ `P8.3ie` Find what the LAN packet writes in record +0x12 (gate word) for copied build records
- ✅ `P8.3if` Port the build-up of cell durability over the build time (0x408570, 0x408620)
- ✅ `P8.3ig` Port the repair over time (order kind 3: 0x406af0, 0x40a0f0, 0x40a180) in place of the instant repair in match.ts
- ✅ `P8.3j` Check 3-4 side turn order and time-limit unit at runtime (P8.3e open points)
- ✅ `P8.3ja` Runtime check: time-limit unit (tick >> 4) and three-side turn order
- ✅ `P8.3k` Port: match loop tying turns, economy, income, repair, damage and collision (port/src/match.ts, headless test)
- ✅ `P8.3ka` Runtime check: per-turn income payment and time-limit tick in one local match (P8.3k glue)
- ✅ `P8.3l` Port area damage walk (0x405670) and direct hits per weapon in port/src/damage.ts
- ✅ `P8.3la` Trace the 0x405670 caller walk: which cells get area hits, in what order, and the 0x405bdb loop
- ✅ `P8.3lb` Decode the area-hit removal (0x405c20, 0x405af9) and below-half branch (0x405a14..0x405af4)
- ✅ `P8.3lc` Decode removal 0x405c20 type bodies (0x10, 0x15, 0x1c) and tail 0x405fd2; footprint callees 0x42c220, 0x406220
- ✅ `P8.3lca` Decode removal callees 0x42c220 (type switch, assert 0x42bc60), 0x406220 (footprint hit), tail 0x4077d0/0x44a490 and jump table 0x40620c
- ✅ `P8.3lcb` Port the removal cascade (weapons on a cell, platform under a size-3 weapon, ruin, live counts) to port/src from notes/P8.3lca-removal-callees.md
- ✅ `P8.3lcc` Port what else a removal changes: gold lost with a Schatzkammer and people lost with a Bauernhaus (0x4185d0), new wall shapes (0x42cff0, table 0x519274)
- ✅ `P8.3lcd` Use port/src/removal.ts in match.ts: castle cells with footprints, weapons standing on cells, ruins
- ✅ `P8.3m` Computer opponent picks aim and weapon with port aim code; band test
- ✅ `P8.3ma` Check port computer opponent bands on real level terrain (local-only needs game media)
- ✅ `P8.3mb` Start and target from castle cells for the band check; refit only if bands fail
- ✅ `P8.3mc` Port shot inputs from the measured shots: power limit above 60, start height per weapon type, gravity per player, elevation 242 for type 47
- ✅ `P8.3md` Port the CPU aim routine FUN_00422960 (power from distance, error by level, correction from the last impact) in place of the fitted noise and the vertical lob
- ✅ `P8.3me` Port the spread of each ball at launch (0x407dbd: base spread 0x5352b2, halved by Zielgenauigkeit) and the balls per salvo (0x5351ee) for both sides
- ✅ `P8.3mf` Capture CPU target cells and aim corrections per salvo to explain why the port's landing shift is below the game's band
- ✅ `P8.3n` Port: Freie Spiel mode gates (Action, Schnellspiel, Taktik, Strategie) in match.ts, with a test per gate
- ✅ `P8.3na` Runtime check: Action win rule, Schnell weapon factor on Taktik/Strategie, allowance 0x25/0x29 meaning
- ✅ `P8.3nb` Port: Freies Spiel start castles, Action weapon win rule, gold and income factor, score par time (notes/P4.13-mode-start-sets.md)
- ✅ `P8.3o` Port the CPU castle upkeep: alarm level with double blast damage to the palace, tax rate and scored repair (P1.10)
- ✅ `P8.3p` Real-time match core: build, buy, repair, reload, fire and removal from one tick queue, with a state hash
- ✅ `P8.3pa` Splash damage of a shot in the match core (0x403820, 0x405670; port/src/damage.ts applyAreaHit) and hits on the own castle
- ✅ `P8.3pb` People growth, tax and the start values of each level and mode in the match core (0x414010 tick 1 of 32, level record)
- ✅ `P8.3pc` Wind in the match core: wind table and base wind for every ball and for the aim of the computer castles
- ✅ `P8.3pd` Page controls: choose the place of a purchase, repair and tear down single buildings (orders exist in port/src/sim/orders.ts)
- ✅ `P8.3pe` Capture one solo match to compare gold, reload and repair ticks with the match core
- ✅ `P8.3pf` Research in a match enters the walls again with their new type (0x409610, 0x4097de, 0x409812): faces and heights after Mauerausbau
- ✅ `P8.3pg` Hits on flying weapons in the match (class 0 of 0x403820, 0x403f74; faces of types 0x1e and 0x21)
- ⬜ `P8.3ph` Compare impacts, fires and explosions of the port with one captured match of the running game
- ✅ `P8.3pi` Take wind strength and change of a campaign level from its level record (0x2399970, 0x2399971) instead of the page
- ✅ `P8.3pj` Port: follow the 2026-12-24 runtime captures (round check of the side on turn, economy, alarm level, damage) and replay their golden vectors
- ✅ `P8.3pk` Port: people of the start farms (finish handler adds farmPeople per farm on top of +0x4c in solo modes and missions)
- ✅ `P8.3q` Port the computer opponent's castle decisions: purchase, walls and towers, economy buildings, research, spells, repair, tax and alarm
- ✅ `P8.3qa` Port: carry out the CPU's castle decisions in the match (action queue 0x406730, 0x4072d0, 0x406af0, 0x4071c0, payment, building time, blastDamage)
- ✅ `P8.3qb` Port the CPU's target choice: opponent 0x41f780, cell scores 0x41f9d0 and 0x4204e0, weapon to target 0x41fde0 and 0x4202d0
- ✅ `P8.3qc` Port: wind, night and fog in the computer's aim and target choice once the match has them (cpuAim.ts, sim/cpu.ts CpuWorld)
- ✅ `P8.3qd` Port: the zeppelin flies in a match, and the ballistas 0x2b and 0x2c shoot at it (target word without bit 8, 0x41fde0)
- ✅ `P8.3qe` Port: a computer castle at alarm level 2 does double blast damage to a palace (0x404385), after the splash damage P8.3pa
- ✅ `P8.3qf` Port: castle strength with the terms for research, damage and past hits (0x417770, 0x417e30) for matches of three and four castles
- ✅ `P8.3qg` Port: research on the match page, and cancelling it with half the price back (0x409f60)
- ✅ `P8.3qh` Emulator vectors for the end of a research and the upgrade of standing walls and weapons (0x409bf0, 0x409610)
- ✅ `P8.3r` Port the 13 spells: cost, rest, targets, start, tick and end (port/src/spells.ts)
- ⬜ `P8.3ra` See rain, fog, storm and craters on screen in the original (the numbers and clouds are checked by emulation: P8.3v, P8.4fn)
- ✅ `P8.3rb` Wire spells into the browser match: magic menu, shields in the flight loop, rain lock, Eishauch area hits, sand gold
- ✅ `P8.3rc` Research order of spells (0x415f90) and the menu's gold test for casting
- ✅ `P8.3rd` Magic menu in the page: learn and cast through giveOrder, show magician state, shields, weather and craters
- ✅ `P8.3re` Line of sight of splash damage (0x4048f0), for Eishauch impacts and shot splash (with P8.3pa)
- ✅ `P8.3rf` Computer castles research and cast in a match (carry out the planner's magic decisions, with P8.3qa)
- ✅ `P8.3rg` Cancel a research (magic menu row 17, 0x48209x)
- ✅ `P8.3rh` Allowed spells and magic delay of each level record (0x239995c, 0x2399980) passed into the match
- ✅ `P8.3s` Whole-tick comparison: the port's match against the emulated original, tick by tick (two human sides)
- ✅ `P8.3sa` Whole-tick comparison with computer castles: planner, pots and payment at the start tick (follow-up of P8.3s; after PRs 568 and 570)
- ✅ `P8.3sb` Whole-tick comparison with computer castles: spells and gifts of computers, round end (follow-up of P8.3sa)
- ✅ `P8.3sc` Whole-tick comparison of a round end: a scene with a level record
- ✅ `P8.3t` Automatic repair window: threshold, gold reserve and priorities, set by order (F5, panel button, form for touch)
- ✅ `P8.3u` Port: Magischer Sand also pays for damage by explosions
- ✅ `P8.3v` All 13 spells against the emulated original, from cast to end (2 to 4 castles)
- ✅ `P8.3va` Tearing down an unfinished building: 0x4070c0 refuses unless the count to the next durability point is 0; what does the menu do?
- ✅ `P8.3vb` Unfinished building torn down: its removal in the emulator (harness leaves the cell), and the menu's silent refusal in the port UI
- ✅ `P8.3x` Start state of every mission and mode equals the emulated original (cells, weapons, gold, people, masks, wind at tick 0)
- ✅ `P8.3xa` Port: scripted player wins 4_2 and 4_7 against the true start castles; quarter turns in LAN matches and demo castles; trees after the level load (0x436330) compared
- ⬜ `P8.3xb` Test tool: scripted player wins missions 4_2 and 4_7 against the true start castles
- ⬜ `P8.4` Rendering, UI, audio
- ✅ `P8.4a` Port: level loader for .hmm, .pln and .alp files, checked against local media counts
- ✅ `P8.4aa` Trace the one-step CPR name shift in the directory walk and confirm the loader's names from the EXE read path
- ✅ `P8.4ab` Trace the game's CPR name-page parser (Archiver.dll or Ballerburg.exe): does record k's name take offset k-1
- ✅ `P8.4ac` Trace the archive name-lookup compare (cpr_OpenFile by name) to confirm the record order it uses
- ✅ `P8.4ad` Find the writer of the Archiver name table at archive+0x28 (buckets +0x44): which record's off/size each name gets
- ✅ `P8.4ae` Check installer archiver.dll table writer and record order against root copy
- ✅ `P8.4b` Port: play the game's sound effects and music in the browser match, from the user's own files
- ✅ `P8.4c` Port: play the speech clips in the browser match (destruction and hit lines of P5.6c section 4)
- ✅ `P8.4d` Port: once-a-second speech lines in the browser match (comparisons C1xx, chatter C203 and F2xx, hints H2xx; P5.6d section 1)
- ✅ `P8.4da` Port: campaign hints K*, Genie U101, Magier M101/M107 and the campaign lines of the damage function in the browser match
- ✅ `P8.4db` Port: D501/B101 weapon-counter lines and C103/C107 research-spending comparisons in the browser match
- ✅ `P8.4dc` Port: the remaining 87 speech lines (mission starts, buttons and refusals, finished buildings and research, shields, U102-U104, M102-M106)
- ✅ `P8.4dd` The Genie's Superwaffe line only after its research (#670)
- ✅ `P8.4de` Browser checks in line with the current pages
- ✅ `P8.4e` Port the camera shake: 64 x 64 shake map with its wave step (0x439350, 0x439400, P1.10)
- ✅ `P8.4ea` Connect the camera shake (port/src/cameraShake.ts) to the match and the 3D view
- ✅ `P8.4f` 3D battle view in the port: terrain, sky, backdrop and castles in WebGL from the user's own files, with a camera, on all 28 levels
- ✅ `P8.4fa` Show the 3D battle view in the match page: castles, weapons and shots from the match state (port/web/index.html)
- ✅ `P8.4fb` 3D view: trees (images/Trees/Level%.2d_a_b.tga, ids 0x28 to 0x30) and scatter objects on the terrain
- ✅ `P8.4fc` 3D view: shadows (table 0x221d950, Schatten.tex) and lit windows at night (0x221d8c8, 0x221d840)
- ✅ `P8.4fd` 3D view: damaged and collapsing buildings (_z1 to _z3 models, ruins, rubble ground planes)
- ✅ `P8.4fe` 3D view: moving parts (weapon aim and recoil, windmill, flags, drifting clouds)
- ⬜ `P8.4ff` Compare the 3D view with frames of the running game: mirror direction of shiny parts, backdrop and cloud order, picture handedness
- ✅ `P8.4fg` 3D match: the game's own shots and impacts (ball, arrow and rocket models, smoke, fire, explosions) in place of plain marks
- ✅ `P8.4fh` 3D match: the game's battle screen (panels and buttons of docs/spec/ui.md) in place of the plain HTML panel
- ✅ `P8.4fi` 3D match battle screen: the game's bitmap fonts, window frames, map and gauge colours, compass, countdown badge and message log
- ⬜ `P8.4fj` Compare the port's battle screen with the running game: right counter, dials, compass and wind arrow sense, map colours
- ✅ `P8.4fl` 3D view: smoke, dust and fire-pot particles (FUN_00464490, FUN_0044f2a0), craters (FUN_00430a80), stars at night (0x21d613c)
- ✅ `P8.4fm` 3D match: flags, sails, clouds, burnt trees, ruins and night from the match state (motion.ts, burnTrees, CastleItem.destroyed)
- ✅ `P8.4fn` 3D view: clouds of spells over a whole castle (plague, rain and grey cloud, castle fields +0x159c..+0x15a2)
- ✅ `P8.4fo` One clock for the time of day: the 3D view reads the match's (after PR 570 and 571)
- ✅ `P8.4fp` Battle screen rest: message sound, turn clock badge, original contents of the support and options windows, zeppelin target on the second map
- ✅ `P8.4fq` Build window: buildings, weapons, magic and research with turning 3D model, texts and hover texts
- ✅ `P8.4fr` Battle screen: connect the turn clock (HotSeat) and Aufgeben (network page)
- ✅ `P8.4fs` Battle screen: headless check of the HotSeat turn clock and network Aufgeben (needs game media)
- ✅ `P8.4g` Play the intro, campaign and weapon videos in the port
- ✅ `P8.4ga` Movie list of the Extras menu in the port (clips already converted by P8.4g)
- ✅ `P8.4h` Show the port's menus in the original look: main menu, campaign, free play and profiles
- ✅ `P8.4ha` Original menus in the port: HotSeat, medals, records, best times, credits, own rules, option values and the question before leaving
- ✅ `P8.4hb` Original menus in the port: the HotSeat entry, once PR 587 (P8.5h) is merged
- ✅ `P8.4hba` Trace the original's HotSeat row (multiplayer page, entry 0x17) and compare its next screen with the port's
- ✅ `P8.4i` 3D match: the original's camera for castle, weapon, zeppelin, opponent, placing and impact views, checked against the emulated camera code
- ⬜ `P8.4ia` Compare the camera views with the running game; ghost view, impact view timer
- ✅ `P8.4j` Talking heads in the compass while an advisor speaks
- ✅ `P8.4n` Compare drawing of castle buildings, weapons, attached parts, ruins and building stages with the emulated original
- ✅ `P8.4na` Draw the lightning bolt of Blitz, Gewitter and a falling statue (0x4496a0)
- ✅ `P8.4nb` Place the lightning bolts in the match: spell and statue events, drawn in the 3D view
- ✅ `P8.4o` Terrain mesh, light and trees of the port against the original in the emulator
- ✅ `P8.4q` Draw the spell fog, the cloud order and the nearest castle's ground pictures and shadows as the original
- ✅ `P8.4r` Port: the game's own result screen (won/lost picture, statistics table, history graphs, medals)
- ✅ `P8.4s` Show only the game when the match page is started from the menu (#663)
- ✅ `P8.4t` Turn the player's weapon as soon as the aim changes (part of #665)
- ✅ `P8.4u` Port: grey weapon-view numbers for the last shot's aim (issue 665)
- ⬜ `P8.5` Single-player playable end to end; accept only with golden vectors green plus a headless smoke test that plays a full match
- ✅ `P8.5a` Port: draw one level in the browser from the user's own converted .hmm data
- ✅ `P8.5b` Port page: mouse or key input on the drawn level, no game art (follow-up to P8.5a)
- ✅ `P8.5c` Port page: terrain hit test for the aim-and-fire shot (follow-up to P8.5b; needs terrain and 0x4019b0)
- ✅ `P8.5d` Check the browser shot's terrain hit against the original game at run time (local)
- ✅ `P8.5e` Browser match playable: turns, weapon fire, buy menu, round end and restart (placeholder art)
- ✅ `P8.5ea` Place castles from the level's own layout (castle positions and cell origins from the EXE)
- ✅ `P8.5ec` Decode the castle cell layout around each anchor, and the 10 castles not on flat ground
- ✅ `P8.5ed` Map start-table castle level to its Lv record and plateau ids, then test the layout frame on the non-flat castles
- ✅ `P8.5ee` Find the castle layout offset per level: palace grid to castle centre, with the Lv record mapping still open
- ✅ `P8.5ef` Place the real castle layouts (plateau lists, 0x100 grid) in the browser match instead of the placeholder pattern
- ✅ `P8.5eg` Port the building collision faces (FUN_00402b40) so shots strike buildings at their real height
- ✅ `P8.5eh` Fire from the weapons of the castle layout (plateau types 0x22 and up) instead of the palace cell
- ✅ `P8.5f` Port: menus for the 32 campaign missions and free-play modes, unlocks and profiles, mission goals from the level records
- ✅ `P8.5fa` Port: start the chosen mission or mode on the battle page: judge it, record the win, use the P8.5f free-play rules in match.ts (finishes P8.3nb)
- ✅ `P8.5fb` Port: Freies Spiel options page (Frei: own settings) and the options it changes
- ⬜ `P8.5fc` Runtime check of the mission goals: stage change (elapsed time, what is rebuilt), Vulkan 5 timing, Eis 6 people count, gold owed unit
- ✅ `P8.5fd` Port: keep the picked game files between the menu and the battle page (one choice per visit)
- ✅ `P8.5fe` Port: gold transporter can be hit on its way (12 damage points, notes/P4.18e)
- ✅ `P8.5ff` Port: score and par time at the end of a free-play match
- ✅ `P8.5fg` Port: per-side attack delay of the level record (+0x100, 0x41593a) for computer castles
- ✅ `P8.5fh` Port: keep the score next to the best time of a mission, and medals from it (0x4290b0, notes/P5.9a, notes/P8.5fe-score-and-transporter.md)
- ✅ `P8.5fha` Records and medals from the HotSeat page, and player names in network records
- ✅ `P8.5fhb` Port: player names in network records (name exchange in the LAN handshake, protocol bump; records.ts roundOf)
- ✅ `P8.5g` Port: tutorials 1 to 3 playable (step ladder, prompts and hint speech from the player's own files)
- ✅ `P8.5ga` Port: tutorial 2 to its end card with the zeppelin on the page (after PR 540: run port/scripts/tutorial-check.cjs)
- ✅ `P8.5gb` Port: tutorial question mark, task text and help card on the battle screen, drawn as in the original
- ✅ `P8.5h` Port: HotSeat, two people on one device (turn-change box, view, orders and speech of the side on turn)
- ✅ `P8.5ha` Port: the game's options page (own rules) for HotSeat, after P8.5fb
- ✅ `P8.5haa` Port: browser check of the HotSeat options box and its Own rules start (menu page)
- ✅ `P8.5i` Port: options page (effects, music and speech volume in 8 steps, picture detail, key choice, kept in the browser)
- ✅ `P8.5ia` Port: films follow the effect volume of the options page
- ✅ `P8.5ib` Port: find which volume the original uses for films (effect, speech or music)
- ✅ `P8.5j` Port: scripted player finishes every mission and free-play mode (headless, fixed seeds, equal hashes)
- ✅ `P8.5ja` Port: scripted player flies the zeppelin (wins mission 4_1, after P8.3pg) and wins 4_2 and 4_8 without extra gold
- 🟥 `P8.5jb` Port: scripted player wins mission 4_8 without extra gold (three computer castles that cast spells)
- ✅ `P8.5m` Port: the original's keys and right mouse button
- ✅ `P8.5ma` Port: rest of the original's input (placing ends without Shift, last-shot aim, weapon list order)
- ✅ `P8.5mb` Port: the person's limit of Bauernhäuser (level record +0xfb) and of one Superwaffe (0x485aa6, 0x484636)
- ✅ `P8.5mba` Port: a Superwaffe refused at the order level, not only in the list (0x484636, 0x485b2e branch)
- ✅ `P8.5n` Fix the random failure of the mission start check: Start during a level load
- ✅ `P8.5o` Prove the tutorial steps and hints against the original in the emulator
- ⬜ `P8.6` Multiplayer (WebSocket/WebRTC) if protocol understood
- ✅ `P8.6a` Multiplayer base: WebSocket relay and lockstep clients with a test simulation
- ✅ `P8.6aa` Multiplayer: connect the real-time match core (P8.3p) through LockstepSim
- ✅ `P8.6ab` Multiplayer: lobby and match in the browser page
- ✅ `P8.6ac` Multiplayer: rejoin after a drop (state snapshot)
- ⬜ `P8.6ad` Multiplayer: test a match between two machines on a real network
- ✅ `P8.6ae` Multiplayer: mode, time limit and start values of a network match, computer players
- ✅ `P8.6af` Multiplayer: 3D view and sound in the network match
- ✅ `P8.6ag` Multiplayer: chat in lobby and match, and a room survives a relay restart
- ✅ `P8.6ah` Multiplayer: a seat survives a closed tab or a restarted browser
- ✅ `P8.6ai` Multiplayer: the network page with everything the solo page can do (orders, lobby, battle screen)
- ✅ `P8.6aj` Ghost mode of the network page: a beaten player watches the other castles (notes/P6.5b-ghost-view-reader.md, For the port)
- ✅ `P8.6ak` Multiplayer: run the relay on the hosted site as a Durable Object
- ✅ `P8.6al` Multiplayer: invite links, and the network page loads the game from the hosted site
- 🟨 `P8.6am` network: orders, aiming and firing react sooner (shorter turn packets)
- 🟨 `P8.6an` network page and match extras in the game's own look
- 🟨 `P8.6ao` the network page laid out as the original's lobby and game list
- ⬜ `P8.7` Web build, input for touch, packaging
- ✅ `P8.7a` Web build loads the user's own converted assets from a chosen folder
- ✅ `P8.7aa` Level picker uses the loader's names (one-step shift, P2.4e) in the web page
- ✅ `P8.7ab` Rename port levelFiles.ts record names to the game's order (media test path too)
- ✅ `P8.7ac` Name the web page's grid and flags fields by game record (pln, hmm), not hmm and him
- ✅ `P8.7ad` Headless check of the web level picker with the renamed grid and flags fields
- ✅ `P8.7b` Touch controls for aiming, firing and buying on the web page
- ✅ `P8.7c` Port: offline install (web app manifest and service worker) and a zip of the page and relay without game data
- ⬜ `P8.7ca` Try the offline install on real devices: install on desktop and phone, Firefox and Safari (PNG icon for iOS), start.cmd on Windows
- ✅ `P8.7d` Speed measurements and limits of the port
- ⬜ `P8.7da` Frame rates and load times on real hardware (desktop and phone); decide whether castle triangles need reducing
- ✅ `P8.7f` Port: hosted build loads game files on demand (lazy loading), so the first visit does not download the whole bundle; reported by a tester on a metered connection

</details>

<details><summary><b>P9 C reconstruction (approved 2026-12-27; modules P9.01-P9.26)</b></summary>

- ✅ `P9.01` C reconstruction 0x401000-0x4071c0 (40 functions): L1 compiles, L2 matches emulator
- ✅ `P9.02` C reconstruction 0x4071e8-0x411860 (40 functions): L1 compiles, L2 matches emulator
- ✅ `P9.03` C reconstruction 0x411af0-0x418130 (40 functions): L1 compiles, L2 matches emulator
- ✅ `P9.04` C reconstruction 0x4182f0-0x426fa0 (40 functions): L1 compiles, L2 matches emulator
- ✅ `P9.05` C reconstruction 0x4275e0-0x42ea50 (40 functions): L1 compiles, L2 matches emulator
- ✅ `P9.06` C reconstruction 0x42ea90-0x4302d0 (40 functions): L1 compiles, L2 matches emulator
- ✅ `P9.07` C reconstruction 0x430330-0x4390c0 (40 functions): L1 compiles, L2 matches emulator
- ✅ `P9.08` C reconstruction 0x4392f0-0x44d0c0 (40 functions): L1 compiles, L2 matches emulator
- ✅ `P9.09` C reconstruction 0x44d3a0-0x45f760 (40 functions): L1 compiles, L2 matches emulator
- ✅ `P9.10` C reconstruction 0x45f840-0x468670 (40 functions): L1 compiles, L2 matches emulator
- ✅ `P9.11` C reconstruction 0x468880-0x477db0 (40 functions): L1 compiles, L2 matches emulator
- ✅ `P9.12` C reconstruction 0x477f30-0x47ec10 (40 functions): L1 compiles, L2 matches emulator
- ✅ `P9.13` C reconstruction 0x47ec70-0x4863a0 (40 functions): L1 compiles, L2 matches emulator
- ✅ `P9.14` C reconstruction 0x486580-0x4873a0 (40 functions): L1 compiles, L2 matches emulator
- ✅ `P9.15` C reconstruction 0x4873d0-0x4880f0 (40 functions): L1 compiles, L2 matches emulator
- ✅ `P9.16` C reconstruction 0x488150-0x492400 (40 functions): L1 compiles, L2 matches emulator
- ✅ `P9.17` C reconstruction 0x492470-0x499270 (40 functions): L1 compiles, L2 matches emulator
- ✅ `P9.18` C reconstruction 0x499280-0x49b600 (40 functions): L1 compiles, L2 matches emulator
- ✅ `P9.19` C reconstruction 0x49b690-0x49d9a0 (40 functions): L1 compiles, L2 matches emulator
- ✅ `P9.20` C reconstruction 0x49d9f0-0x49fa50 (40 functions): L1 compiles, L2 matches emulator
- ✅ `P9.21` C reconstruction 0x49fa90-0x4a1d80 (40 functions): L1 compiles, L2 matches emulator
- ✅ `P9.22` C reconstruction 0x4a1db0-0x4a22f0 (40 functions): L1 compiles, L2 matches emulator
- ✅ `P9.23` C reconstruction 0x4a2340-0x4a3b20 (40 functions): L1 compiles, L2 matches emulator
- ✅ `P9.24` C reconstruction 0x4a3b40-0x4a8c10 (40 functions): L1 compiles, L2 matches emulator
- ✅ `P9.25` C reconstruction 0x4a8c30-0x4aa760 (40 functions): L1 compiles, L2 matches emulator
- ✅ `P9.26` C reconstruction 0x4aa7d0-0x4b9fd8 (34 functions): L1 compiles, L2 matches emulator

</details>

⬜ todo · 🟨 doing · ✅ done · 🟥 blocked. Source: [`tracker/tasks/`](tracker/tasks) (one file per task), rendered on main by `tracker/build.py --readme` (workflow `tracker-readme`); do not edit this section in a PR.
<!-- TRACKER:END -->
