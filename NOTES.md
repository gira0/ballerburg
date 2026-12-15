# Findings

## Ballerburg.exe
- PE32 x86, image base 0x400000, entry 0xb9fd8 (in .text). Not packed (.text entropy 6.82).
- Sections: .text 6.82, .rdata 4.96, .data 4.89 (32 MB in memory, 253 KB on disk: big static buffer), .rsrc 4.35.
- MFC statically linked (olepro32/oledlg imports); 50-byte overlay after last section (unidentified).
- Ghidra inventory: 3989 procedures, 2728 strings (coverage unknown).
- Spawn.exe: another build, .text 16 bytes shorter, entry 0xb9fc8.

## Next
1. list_strings: paths, UI text, Data file names.
2. imports: DirectX / Winsock / audio libs to replace.
3. Locate game logic (cannons, physics, turns) vs MFC glue.
4. Data file formats in extracted/Data.

## Plan and tracking
Phased REA plan (P0 setup → P8 port) lives in `tracker/tracker.json`.
Update a task's `"s"` (todo/doing/done/blocked), then run `python3 tracker/build.py`
and open `tracker/tracker.html` for the visual overview.

## Environment (cloud session, 2026-12-14)
- `api.adoptium.net` is reachable in this session: `setup.sh` installed Temurin JDK 25.0.5.1 into `tools/jdk` (verified with `java -version`). The system JDK 21 fallback in setup.sh was not needed here.
- `gh release download` fails (GraphQL is refused: "GraphQL is not available from Claude Code sessions"). setup.sh then falls back to the REST API and fetched the ISO (663 MB) and extracted it with `7z` (apt `p7zip-full` was already present at `/usr/bin/7z`).
- `gh pr create` is also GraphQL-only here; open PRs with `gh api repos/gira0/ballerburg/pulls -f title=... -f head=... -f base=main -f body=...`.
- The `rea` MCP tools did NOT appear in this session's tool list (ToolSearch finds no `mcp__rea__*`), so they cannot be called as tools here. The server itself works: `scripts/rea-mcp.sh` started, `tools/list` returned 285 tools (server v7.1.0), and over stdio `open_binary` on `extracted/exe/Ballerburg.exe` returned format `pe`, arch `x86`, sha256 66f6c1ee…2405126b. A session restart with the server approved is still needed to use them as MCP tools.

## Manual + Readme (P0.4; sources: extracted/Handbuch/Ballerburg.pdf, extracted/Readme.txt, German)
Game: 2D-physics artillery (3D rendered, DirectX 8, TCP/IP LAN via Winsock2) between castles on a plateau; up to 3 AI opponents (level 1-10) or humans (hotseat/LAN, 2-4 players).
- Modes: Tutorial; 4 campaigns (Wald/Wüste/Eis/Vulkan queen, 8 levels each, next unlocked on win); scenarios Action (no build/magic, 5 weapons each vs 1, 4 vs 2; win = destroy all enemy weapons), Schnellspiel (weapon factor 1.5 / 2.0 for 2 / 3 enemies; win = destroy palaces), Taktik, Strategie, Freies Spiel; multiplayer (hotseat, LAN). Queen choice gives a queen weapon + queen spell.
- Win/lose: palace (200 structure points) destroyed = player loses. Object cap 149 per plateau. Gold cap 2000 without Schatzkammer. Tax 40% = stable peasants, up to 10 per farm.
- Buildings (cost / build s / structure): Mauer 100 / 10,15 / 40,60; Turm 500 / 8,24 / 72,96; Steinmetz 700/15/24 (required for building and repair); Bauernhaus 500/9/12; Universalgenie 900/32/32 (research); Magierturm 900/32/64; Munitionsfabrik 600/18/24 (shots -1/3 cost, explodes); Waffenschmiede 700/24/24; Schatzkammer 300/15/48; Schänke 500/15/20; Windmühle 300/30/4; Götterstatue 700/15/24; Burgtor 96 (not buildable). Fire damage classes: none/gering/mittel/hoch.
- Weapons (cost / reload s / shot cost): Katapult 600/18/53 (Langer Fritz: 3 shots 113); Kanone 750/22/90 (on wall/tower; Doppelkanone 150); Feuerkatapult 750/24/150 (Heiße Gina 225); Ballista 400/15/23 (anti-zeppelin; Feuerballista 150); Raketenwerfer 800/30/150 (II: 450); Trebuchet 850/18/225; Arcaballista 850/18/300; Dicke Luise 850/22/225; Höllenorgel 850/22/330; Zeppelin 700/225; Superwaffe 5000. Later weapons need Pulverfabrik. Per-weapon attributes: structure, direct damage, radius, spread, fire damage, firing angle (flat/normal).
- Research (Universalgenie): weapon upgrades 400-800, queen weapon 4000, Mauerausbau 700, Zielgenauigkeit 500, Splitterschutz 600, Feuerschutz 600, Waffenausbau 600/900/1200/1500.
- Magic (Magierturm): Schutzschild 300, Schutzschild Metall 300, Regen 500, Nebel 300, Blitz 400, Gewitter 500, Sturm 400, Erdbeben 500, Pesthauch 500; queen spells 700: Königlicher Schild, Magischer Sand, Eishauch, Quellen der Hölle. Mage needs a recovery time after each spell.
- Controls (3D view): arrows/numpad 4,6 aim, 8,2 powder amount, Pos1/7 reset to last shot, Ende/1 impact view, Space/0 fire, Ctrl accelerator, F1 help.
- Stats: medals, records, best times; ghost mode in multiplayer; in-game comment verbosity levels (Infos .. Alle).
- Not yet derived: exact damage numbers, physics constants, wind, AI behavior; these must come from the binary (P7 golden vectors).

## Data containers: Main.cpr / AutoData.cpr (P2.2; verified by tools_src/cpr_list.py on this machine, no REA)
- Magic at 0x00: `ASCARON_ARCHIVE V0.9` (20 bytes, 0x00-0x13). Header u32s from 0x20: 0x20=0x1000, 0x24=0x1000 (Main) / 0x75 (AutoData), 0x28 = record count (Main 0x71 = 113, matches parser; AutoData 3, matches parser). Field semantics beyond this are unverified.
- Directory starts at 0x3C. Record = `u32 type (=2)` · `name\0` · `u32 offset` · `u32 size`; the next record's type dword sits right after the size, so the walk is name → +8 → +4 → next name. Names are Windows paths with `\`, e.g. `Data\ml_phrasen.dat`, `Data\Plateaus\plateau.10`, `AutoData\Ballerburg.bmp`.
- Main.cpr: 113 records, 154,989,536 bytes. Offsets are absolute file offsets, 16-byte aligned (e.g. ml_phrasen 0x9840 size 1680, ml_phrasenpointer 0x9EE0 size 10608). Parser sees one overlap in the directory walk (Plateau.101 at 0x1244F is not 16-aligned), so the walk needs a check. Not yet resolved.
- Each entry body starts with a 16-byte header: `u32 A` · `u32 B` · `u32 A again` · `u32 flags=1`, followed by a payload. B + 8 == record size for 108 of 113 Main entries (the other 5 unexplained). A is the unpacked length: ml_phrasen A=0xAB0 (2736), payload from +16 (`21 11 21 11`). The payload is NOT zlib (tested on all 113 entries at +8 and +16, 0 decode). Codec still unknown: tracked as P2.2b.
- AutoData.cpr: 3 records (Ballerburg.bmp, data.xml, menu_main.lua) at offsets 0x41BA0, 0x41FE0 and one still mis-parsed (off 0). Offsets there look different (0x41BA0 reads as `<?xml version`, 0x41FE0 as dashes), so the AutoData layout is not settled.
- Archiver.dll (64,512 bytes, PE, extracted/Archiver.dll): exports the MFC-side file API as strings `cpr_OpenArchive`, `cpr_OpenArchiveRO`, `cpr_ReadFromFile`, `cpr_SeekFile`, `cpr_GetFileLength`, `cpr_FindFirstFile`/`cpr_FindNextFile`, `cpr_AddFile`, `cpr_ReOrganize`, `cpr_DumpArchiveContents`, `cpr_SetVendor`, and `arc_ArchiveOpen`/`arc_Read`/`arc_Seek`/`arc_ValidateArchive`. It imports KERNEL32, USER32, GDI32, COMCTL32. No codec name appears in its strings (no "compress", "lzss", "huff"), so the decoder is probably code, not a string. Next: disassemble `cpr_ReadFromFile` (P2.2b).
- Tooling: `tools_src/cpr_list.py <archive.cpr>` prints the directory; run with `python3 -I`. Output must stay in `extracted_out/` (gitignored).
- Status: P2.2 done (container, directory and entry header established). P2.3 (extractor) still blocked on the payload codec (P2.2b).

## Payload codec search (P2.2b; REA via scripts/rea-call.py, Ghidra 12.2; blocked, no codec found yet)
- **Archiver.dll is UPX-packed** (sections UPX0/UPX1/UPX2; `upx -d` unpacks it to a 155,648-byte image, sha256 0bb3e12a…). The packed file gives Ghidra no functions, so REA was run on an unpacked copy in `extracted_out/archiver/` (gitignored). Note: CLAUDE.md says the game binaries are unpacked; this DLL is not.
- Export ordinals (unpacked, image base 0x10000000): cpr_OpenFile 0x10002770 (ord 43), cpr_ReadFromFile 0x10002830 (ord 45), arc_CreateFile 0x10002530 (ord 8), arc_GetPos 0x10002620 (ord 17). Verified by the Ghidra comment on each procedure.
- `cpr_ReadFromFile` = `FUN_100030a0` (name check, critical-section list) then `FUN_10006d30` (copy `n` bytes at `this+4` from the inner stream). The inner stream's read (vtable slot +0x14 = 0x10001780) is a plain `memcpy` from a buffer at `this+0x18` with length `this+0x1c`. The open (0x10002240) loads the whole archive file into memory. **No decompression happens in Archiver.dll.**
- The directory lookup `FUN_100050f0` is a hash table; each entry holds offset at `+8` and size at `+0x10` (as used by the wrapper).
- Consumer side in Ballerburg.exe (not packed): the thunk `ARCHIVER.DLL::cpr_ReadFromFile` at 0x4ac542 is called only from 0x401098 in `FUN_00401080`, a stream read: if `this+0x1c == 0` it reads raw bytes through vtable +0x34, else through `cpr_ReadFromFile`. The chunk reader `FUN_004a9680` checks 4-byte tags (`DAT_00536dbc`, `DAT_00536db4`, `DAT_00536dac`), reads big-endian sizes (`FUN_004a9580` is a byte swap) and feeds 12-byte float triples to `FUN_004a9a90`. `FUN_004a98c0` reads 16-byte records. **None of these functions decompresses data.**
- Conclusion so far (inferred from the paths above, not yet tested on payload bytes): the 16-byte entry header and the payload may be consumed as raw data by the game. Flag `1` may mean "stored, not compressed", not a codec id. Remaining work: `FUN_00401190`/`FUN_004012b0` (open and seek paths), the caller of `FUN_004a9680` for ml_phrasen, and a byte-level test of the payload against the BE-tag chunk layout. Tracked as P2.2c.

## Data inventory (P2.1; tool: `tools_src/inventory.py`, output `extracted_out/inventory.json`, verified by running it on 763 files)
- `extracted/` by type: 646 MP3 in `Sound/` (114 MB: 635 `Speech/`, 5 `Atmos/`, 6 music/fanfare), 15 Bink `.bik` in `Videos/` (222 MB, magic `BIK`), 1 manual PDF (`Handbuch`, 15 MB), 66 loose JPG in `Data/{640x480,800x600,1024x768}` and `Data/ampel*.jpg` (UI skins for 3 resolutions), `files/` = 6 CAB + redistributables (DirectX etc.), `directx/`, `WS2/` (Winsock2 redistributables), `exe/` (Ballerburg.exe, Spawn.exe).
- Unknown/custom formats (only these hold game data): `Data/Main.cpr` (155 MB), `AutoData.cpr` (276 KB), `Data/cdrombench.dat` (3,000,000 bytes, magic `fda48392…`, likely CD speed-test filler, unverified), `Data/cbs.ini` (plain INI for CBS.exe launcher UI: button pictures and positions).
- **Both `.cpr` files start with the 16-byte magic `ASCARON_ARCHIVE ` followed by `V0.9` (zero padded to 16)**. Then (observed, not yet decoded): `00 10 00 00` (0x1000, probably block/alignment), a count (AutoData `0x75`=117 and Main `0x1000`,`0x71`=113 fields differ, unclear), and records that contain NUL-terminated relative paths such as `AutoData\Ballerburg.bmp` and `Data\ml_phrasen.dat` with what look like u32 offset/size pairs. Layout decoding is P2.2.
- Game data is therefore mostly inside Main.cpr; the loose JPGs are only for the CBS launcher.

## Raw-payload test (P2.2c; `tools_src/cpr_payload_probe.py`, `tools_src/autodata_raw_extract.py`; no REA needed)
- **Main.cpr payloads are NOT stored raw.** Tested on all 113 entries (`python3 -I tools_src/cpr_payload_probe.py extracted/Data/Main.cpr`): 109 have header flag `1`, and for the 108 with `A==A2` and `B+8==size` the stored payload length is `size-16 = B-8`, which never equals the header's first field `A` (0 of 108). First 4 KB of payloads have Shannon entropy about 6.3 to 7.9 bits/byte (plain text would be about 4 to 5), and the first bytes are not a known magic. Conclusion: the payload is compressed or encoded; flag `1` is not "stored". Verified by byte count and entropy; the codec itself is still unknown (P2.2b stays blocked).
- Five Main entries break the 16-byte header pattern (`A!=A2`, flags such as `0x04000000`, e.g. `Data\Plateaus\plateau.101`). Their header parse is unverified. Plausibly a different entry layout.
- **AutoData.cpr payloads look stored raw.** The body at 0x41BA0 (1072 bytes) has no 16-byte header and is plain ASCII XML (`<?xml ...>` … `</Autorun>`, CRLF line ends). The body at 0x41FE0 (5363 bytes) is plain ASCII Lua-style text (`--` comments) that ends cleanly at `end`. Both are followed by zero padding to 16-byte alignment. Verified by `tools_src/autodata_raw_extract.py` (output in `extracted_out/autodata_raw/`, gitignored, not committed).
- The directory row at 0x2C-based table (offset 0x424C0, size 0x1020) points into the middle of the second body (0x41FE0 to 0x424C0 is inside it), so it is not a separate payload. Its real meaning is open; tracked as P2.2d.
- Consequence for P2.3: AutoData can be extracted with the directory alone (raw slices). Main.cpr still needs the codec (P2.2b).
- Did not identify file types beyond text: the AutoData bodies are XML and script text. Directory names do not clearly match bodies (the 0x41BA0 XML is listed as `Ballerburg.bmp`), so the name-to-body mapping is unverified.

## AutoData.cpr directory mapping (P2.2d; byte scan of extracted/AutoData.cpr, no REA)
- File size 0x434E0. Header table at 0x2C: first row is `off=0x424C0, size=0x1020`, and `0x424C0+0x1020 = 0x434E0` is exactly EOF. Then `0x40B78` and `type=1`, then the first named row `AutoData\Ballerburg.bmp` (off 0x41BA0, size 0x430).
- Text bodies found by a scan for printable runs of 64+ bytes: **0x41BA0–0x41FD0 (1072 bytes)**, XML (`<?xml ...<Autorun>`, ends `</Autorun>`), and **0x41FE0–0x434D3 (5363 bytes)**, script text (`--` comments, ends `end`), zero-padded to EOF. Both match the first two named rows. The name `Ballerburg.bmp` labels the XML body, which is a name/body mismatch (unverified cause).
- Row `off=0x424C0, size=0x1020` lies inside the Lua body (0x41FE0–0x434D3), and both end at the same tail. It is an alias window, not a separate payload. Named row 3 (`menu_main.lua`) could not be resolved; the byte parse of its row gives off 0.
- **Not covered by any directory row:** 0x1000–0x41B90 (about 260 KB). Most of it is NUL blocks. From about 0x27417 to 0x32477 and from 0x30F05 onward there are dense non-text bytes (the 0x2D-0x7E range dominates, no text). No Main-style 16-byte header (`A==A2`, flag 1) appears anywhere in AutoData. Layout of this region is open: tracked as P2.2e.
- Status: P2.2d done for the text bodies. Extraction from AutoData is raw slices for the two text bodies only.
## AutoData.cpr unlisted region is a BMP (P2.2e; header check only, no image content recorded)
- At **0x1020** there is a Windows BMP: `BM`, file size **265080 (0x40B78)**, pixel offset 1078, BITMAPINFOHEADER (40 bytes), **600 x 440, 8 bpp, uncompressed**, 256-colour palette. Verified by parsing the header. Its end `0x1020 + 0x40B78 = 0x41B98` lies **8 bytes before the XML body at 0x41BA0**.
- The 0x40B78 value is the same number as the second field in the directory's pre-name row (`0x2C` table: `0x424C0`, `0x1020`, `0x40B78`). So the directory row values `(0x1020, 0x40B78)` describe this BMP. The name `Ballerburg.bmp` belongs to it.
- The two directory rows that follow the names point at the XML (0x41BA0) and the script (0x41FE0). That implies the name-to-pair pairing is shifted by one row. The most likely reading is `Ballerburg.bmp` = BMP, `data.xml` = XML, `menu_main.lua` = script, but this is **unverified** (it depends on the directory's record order, not confirmed by a tool).
- The earlier "dense non-text" bytes in 0x1000–0x41B90 are the BMP's pixel data (palette indices), not a separate format. The JPEG-like byte hits there are coincidences in pixel data. No zlib stream was found at the BMP's start. Nothing in AutoData is a PNG or RIFF.
- Note: this BMP is game art, so it must not be committed or shown in a PR image. Keep it in `extracted_out/` only.
- Status: P2.2e done for the BMP location and size. Tracker follow-up: confirm the name mapping in P2.2d by reading the directory parser (`cpr_list.py` row order), if needed.

## Clean-room boundary and licence (P8.0; decision, no analysis)
- Port code, tools and notes are MIT (`LICENSE`). The licence does not cover Ballerburg or its assets (Ascaron).
- The port loads assets at run time from the user's own copy of the game through our extractor. No original text, art, sound, video or extracted data is committed, shipped or shown in PR images.
- Ported logic is written from our own notes and golden vectors (P7.3), not by pasting decompiler output. Decompiled dumps stay local (`tools/`, `extracted_out/`).

## Strings inventory (P1.1; tools_src/pe_strings.py, REA list_strings + xrefs + procedure_pseudo_code)
Reproduce: `python3 -I tools_src/pe_strings.py --selfcheck extracted/exe/Ballerburg.exe` (asserts the section table and manifest), then `python3 -I tools_src/pe_strings.py extracted/exe/Ballerburg.exe extracted_out/strings/Ballerburg`. Output is in `extracted_out/` (not committed).
- Counts (asserted by --selfcheck): REA/Ghidra list_strings = 2728 rows (`discovery_coverage: unknown`, so it is not a complete inventory). The raw scan (ASCII >= 4 and UTF-16LE) gives 7121 rows: .text 3774, .rdata 1044, .data 2198, .rsrc 105. Most .text rows are code-byte noise, so the two counts are not comparable.
- Section table: .text 0x401000, .rdata 0x4ed000, .data 0x4fe000, .rsrc 0x23c5000 (virtual addresses are image base 0x400000 + RVA).
- **Startup (verified: REA xref + pseudo-code)**: the only xref to `Data/Main.cpr` (0x519028) is in `FUN_0040d060` (renamed `game_init_load_main_cpr`). It calls `timeBeginPeriod(0)`, passes `d3d_dll.dll` (0x519040) to `FUN_004a18b0` (probably LoadLibrary, unverified), then `arc_CreateContainerEx(&DAT_00519038,1)` and `arc_AppendArchive(..., "Data/Main.cpr")`. So the game's own renderer is a DLL, and `Main.cpr` is loaded at start.
- **Plateau format**: `Data/Plateaus/Plateau.%d` (0x518f88) has one xref, in `FUN_0040d413`. Not yet read further (unverified what the file holds).
- **Data/asset paths (in .data, 0x518f70 onward)**: `Data/Spieler.dat`, `Data/Plateaus/Plateau.%d`, `Data/Kampagne/Lv%d_%d_%d.odn` (campaign level), `Data/ml_tooltips(pointer).dat`, `Data/ml_phrasen(pointer).dat` (phrase/tooltip tables), `Data/sinelist.dat`, `Data/Main.cpr`, `settings.dat`, `Screenshots/Picture_%.3d(.bmp)`, `VideoStream/Picture_%.4d(.bmp)`.
- **Other asset families**: `images/` (182 rows: `.tga` and `.bmp` for fonts, menu items with `%dBit` / `1024` / `0640` variants, trees `Level%.2d_N_M.tga`, flags `Wappen%.2d.tga`, particle textures, explosions `EXP.000N.bmp`); `Sound/` (13 rows, MP3: `Sound/atmos/*atmo.mp3` (per campaign: wald, wueste, eis, vulkan, alien), `Sound/Speech/%s%.1d.mp3`, `Sound/Level*.mp3`, `Sound/Menue.mp3`, `Sound/MedaillenFanfare.mp3`); `Videos\%s.bik` and `Videos/%.4d/%s_%.4d.sks` (Bink video plus a `.sks` index, unverified).
- **Unexplained path family**: `Kugelschlepper/<letter><3 digits>` (116 rows, e.g. `B401`, `E601`, `A610`), `Kampagne/K<n><nn>` (92), `GENIE/U10x` (4), `MAGIER/M10x` (6). Probably level or unit IDs, the same codes as in `Lv%d_%d_%d.odn`. Unverified.
- **Audio/video APIs (strings, not yet imports; see P1.2)**: `mss32.dll` with `_AIL_*` exports (Miles Sound System; sample, stream and 3D-sample calls), `AIM.dll` (`AIM_INIT_LIBRARY`), `WINMM.dll`, `VTO.dll` and `SKDN_*` (video, `SKDN_InitVideo` / `StartVideo` / `RenderVideoFrame`), `SchnellTransfer.dll` and `Network_*` (LAN game layer, `Network_InitConnect`, `Network_SearchForLanGames`, `Network_SendMessage`, `Network_ReceiveMessage`), `Archiver.dll` (see P2.2), `CTL3D32.DLL`, `Odin.exe` and `CDAPFN0506_SetResolution` (resolution setup; unverified purpose).
- **Format hints**: 147 printf-style rows (`%d`, `%s`, `%.3d`, `%2`), including `%02d` and `Lv%d_%d_%d.odn`. The `Afx:%x:%x` strings are MFC internals.
- **German UI text** is present in `.rdata`/`.data` but was not classed by category yet; the game text is German (confirmed by P0.4).
- Settings and config: `settings.dat`, `.INI` (0x4efb80, the MFC/CTL3D default, unverified as a game file).

Next: P1.2 (imports) will check which of these DLLs are real IAT imports and which are loaded dynamically (`LoadLibrary` via `FUN_004a18b0`).
