# Findings

## Ballerburg.exe
- PE32 x86, image base 0x400000, entry 0xb9fd8 (in .text). Not packed (.text entropy 6.82).
- Sections: .text 6.82, .rdata 4.96, .data 4.89 (32 MB in memory, 253 KB on disk: big static buffer), .rsrc 4.35.
- MFC statically linked (olepro32/oledlg imports); the 50 bytes after the last section are a CodeView NB10 debug record (P1.6, see the end of this file).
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
- Status: P2.2 done (container, directory and entry header established). P2.3 (extractor) is unblocked: the payload codec is solved (P2.2b, see the end of this file).

## Payload codec search (P2.2b; solved, see "Payload codec: solved" at the end; the search steps below are kept as history)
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

## Payload codec: solved (P2.2b; `tools_src/cpr_lz_decode.py`, verified on Main.cpr)
- **Where it lives:** Archiver.dll is UPX-packed (`upx -d` gives a readable image; done in scratch, not committed). The game reads entries through `arc_CreateFile` / `arc_Read` (export ordinals 8 and 18, unpacked image base 0x10000000: `arc_Read` 0x10002650 → `FUN_100030a0` name check → `FUN_10006d30` read through a stream object). The decompression is in the stream chain, not in `cpr_ReadFromFile`. Verified by REA on the unpacked DLL.
- **Decoder:** `FUN_10007784` (LZ method branch). **Encoder:** `FUN_10006f30` (driver), `FUN_10007414` (symbol emit), `FUN_10007020` (profile select and width table), `FUN_10002c10` (buffers), `FUN_10006fe8` (stored method, XOR 0x35), `FUN_100076cc` (bit writer). Profile tables at 0x1001E5C8 (thresholds) and 0x1001E5E8 (8 profiles × 8 widths), length table at 0x1001E4E4.
- **Entry layout (Main.cpr):** `+0 u32 A` (unpacked size), `+4 u32 B` (chunk length, from +8 to the entry end), `+8 u32 S` (= A), `+12 u32 F` (1 = LZ; bit 31 set = stored, bit 30 set = XOR 0x35), `+16 u32 W`, `+20` bit stream.
- **W (widths):** 8 nibbles, low to high. Class i has width `b_i` = cumulative sum of nibbles 0..i. Class base `base_i` = sum of `2^b_j` for j < i. For ml_phrasen W = 0x11211121, which gives b = 1,3,4,5,6,8,9,10. That is profile 2 for size 2736 (size < 3500 and ≥ 1600): the same profile chosen by the encoder. This is why the payload starts with `21 11 21 11`: those bytes are W, not data.
- **Bit stream:** LSB-first, read from 32-bit little-endian words. Symbol: 1 flag bit. 0 = literal (8 bits). 1 = match: 3 bits class `k`, then `b_k` bits `off`; distance `= base_k + off + 1`. Length = 2 + chunks: read `n` bits with n = 2, 3, 4, …; keep adding while each chunk equals `2^n − 1`. Copy byte by byte (overlap allowed).
- **Checks (all passed):** ml_phrasen (Main.cpr 0x9840, A 2736) decodes to 684 monotonic u32 offsets, 0 … 0x12442, which fits the 0x1244F text buffer the game uses. ml_tooltips pointer table (0xC860, A 2544) is monotonic too. Shading00 (0xCFE0, A 1161) decodes to tab-separated decimal text (`255\t223\t175\t127…`), so the palette-style data is readable. A header-signature scan (A, B, A, 1 at 16-byte offsets from 0x1000) found 1054 entries; all 1054 decode to exactly A bytes with 0–127 unused bits. Output stays in `extracted_out/` (gitignored).
- **Caveats (unverified):** the stored method (F bit 31) is not seen in any entry; the XOR-0x35 reading comes from `FUN_10006fe8` only. About 60–100 bits are unused at the end of each stream (possibly encoder padding); the decoder does not need them. The directory names are aligned now (see P2.2f below); `find_entries` remains an independent cross-check.
- **Open:** the 74,831-byte text (arc_Read 0x1244F) is the chained entry of `Data\Plateaus\plateau.101` (P2.2g, P2.2f). Only the decoder and entry locator are needed for P2.3 extraction to start.

## Multi-block entry: the 74,831-byte text at 0x1020 (P2.2g; `tools_src/cpr_lz_chain.py`, `--selfcheck` passes on Main.cpr)
- **Header at Main.cpr 0x1020:** `u32 A=0x1244F` (74,831 = arc_Read size), `u32 B=0xC8C`, `u32 S=0x1A00`, `u32 F=1`, `u32 W=0x21121221`, bit stream from 0x1034. Byte match: `4f 24 01 00 8c 0c 00 00 00 1a 00 00 01 00 00 00 21 12 12 21`.
- **It is a chain of LZ blocks, not one block.** Block k starts at `s_k`, the bit stream is `data[s_k+20 : s_k+4+B]`, and the next block starts at `s_k + 4 + B`. Starts: 0x1020, 0x1CB0, 0x290C, 0x34EC, 0x4150, 0x4D3C, 0x59A8, 0x66B0, 0x723C, 0x7E08, 0x8A44, 0x9444.
- **Block sizes:** blocks 0 to 10 each decode to S = 0x1A00 (6,656) bytes; block 11 has S = 0x64F (1,615). Sum 11 × 0x1A00 + 0x64F = 0x1244F = A. Each block's `S`, `F` and `W` are valid (W is the same for every block), and each block's stream is consumed to within 54 bits of its end.
- **Later blocks have no reliable A.** The 4 bytes at a later block's start can be stream tail, not 0. So only block 0 carries A; the decoder checks the total against A.
- **Check:** `python3 -I tools_src/cpr_lz_chain.py --selfcheck extracted/Data/Main.cpr` prints `blocks=12 total=74831 (0x1244F) text-like=0.991`. The decoded output is German text (99.1% printable or latin-1 letters). It is written only to `extracted_out/` (gitignored), never committed.
- **Name:** the entry is identified by size and by the game's arc_Read request (0x1244F), not by directory name. The directory record for `Data\Plateaus\plateau.101` lists offset 0x1244F (see the P2.2 section), which matches this size. Unverified whether that record refers to this entry.
- **Consequence for P2.3:** the extractor needs two entry types: single-block entries (A, B, A, 1, W, stream) and chained entries (A, B, S, F, W, then blocks). Both use the same `decode_lz`. The block-chain rule was found by walking from 0x1020. A scan for `S=0x1A00, F=1` finds the same 12-block chain, and a full scan of Main.cpr for chained entries is still to do (part of P2.3).

## Main.cpr directory: full walk and name map (P2.2f; `tools_src/cpr_dir_map.py`, `--selfcheck` passes on the local extract, no REA needed)
- **Record layout:** `name\0` · `u32 off` · `u32 size` · `u32 kind`. The next record's name starts 12 bytes after the kind dword. `kind 2` = LZ entry with its header at `off`. `kind 1` = raw bytes at `off`, no LZ header.
- **The walk was never "shifted by one".** It stopped early because two records are special. The directory holds exactly 113 records (count field 0x28 = 0x71). The last one is `Data\Plateaus\plateau.101`, so the walk now stops after 113 records.
- **plateau.101 (record 113):** its chained body starts right after its name, at 0x1020. Its `off` field holds A = 0x1244F and its `size` field holds B = 0xC8C. The chain is 12 blocks and ends at 0x9828. Decoded length = 0x1244F (74,831), which is the arc_Read request.
- **ml_phrasenpointer (off 0x9EE0, size 10608 = 0x2970):** kind 2 in the directory, but its header is a multi-block chain (S = 0x1A00). It decodes in 5 blocks to A = 0x79EA (31,210). Its size is the chain extent rounded up to 16 bytes, which the tool checks.
- **Raw records (kind 1):** `Shading27.dat` (8,192 bytes at 0xF240, a u16 table), `plateau.-1` (72 bytes at 0x13D20, a u32 table) and `Lv7_1_2.odn` (4 bytes at 0x13D00, value `FF FF FF FF`, an empty slot). None is LZ, and none is decoded here.
- **Result:** 113 records = 108 single-block LZ (header `A,B,A,1,W`, B+8 == size, every stream decodes to A) + 2 chained (plateau.101 and ml_phrasenpointer) + 3 raw. The 108 single-block LZ headers and the chain headers agree with their directory offsets. The name ↔ entry pairing is exact.
- **Not covered:** a second name table sits at 0x1415C to 0x15135 (`plateau.102` to `plateau.199`, 38-byte stride, kinds 2 and 1). The header count does not include it, so it is not mapped here. Tracked as P2.2h.
- **Reproduce:** `python3 -I tools_src/cpr_dir_map.py --selfcheck extracted/Data/Main.cpr` (asserts 113 records, the class counts and the chain numbers). `python3 -I tools_src/cpr_dir_map.py extracted/Data/Main.cpr --csv extracted_out/main_dir.csv` writes the name ↔ offset map (output stays gitignored).

## Clean-room boundary and licence (P8.0; decision, no analysis)
- Port code, tools and notes are MIT (`LICENSE`). The licence does not cover Ballerburg or its assets (Ascaron).
- The port loads assets at run time from the user's own copy of the game through our extractor. No original text, art, sound, video or extracted data is committed, shipped or shown in PR images.
- Ported logic is written from our own notes and golden vectors (P7.3), not by pasting decompiler output. Decompiled dumps stay local (`tools/`, `extracted_out/`).

## CBS launcher config and CD benchmark (P2.8; tool: `tools_src/cbs_config_check.py`, `--selfcheck` passes on the local extract, no REA needed)
- **Data/cbs.ini** (1,445 bytes, Latin-1 INI, key=value lines): 7 sections (`Beenden`, `Hilfe`, `CD-Ausgabe`, `CBS-Logo`, `Willkommen`, `0`, `1`). Keys used: `Layer`, `Usage`, `StartPage`, `ButtonOffPic`, `ButtonOnPic`, `ButtonActivePic`, `FramePic`, `ButtonPosX`, `ButtonPosY`. The last two sections (`0`, `1`) also hold a system-check block (`name`, `cpu`, `ram`, `hd`, `cdrom`, `os`, `sound`, `directx`, `xpkompmodus`) and three hot-spot groups (`hotpic1..3`, `hotposx/y1..3`, `hottarget1..3`). Verified by `configparser` (tool selfcheck: 7 sections, 25 picture/frame references, all 25 resolve to files under `Data/640x480`, `800x600`, `1024x768` or `Data/`).
- **CBS.exe reads it**: the string `data\cbs.ini` is at file offset 0x60009 and the key names (`Layer`, `Usage`, `ButtonOffPic`, `ButtonPosX`, `FramePic`, ...) follow it. `data\cdrombench.dat` is at 0x5FFA1, and the folders `640x480\`, `800x600\`, `1024x768\` lie between the two (640x480 at 0x5FFC8, 1024x768 at 0x5FFF0). Verified by ASCII string dump of CBS.exe, not by tracing the reader. Config purpose: button pictures, positions and hot spots for the CBS launcher UI (unverified beyond the strings).
- **Data/cdrombench.dat** (3,000,000 bytes, exact): 256 distinct byte values, Shannon entropy 7.9991 bits/byte, no zero blocks beyond 2-byte runs. This is incompressible filler. Its name is `data\cdrombench.dat` in CBS.exe (same string block as cbs.ini). CBS.exe also holds the three verdict pictures `ampelrot.jpg`, `ampelgelb.jpg`, `ampelgruen.jpg` with the German texts "Leider nicht spielbar", "Mit Einschränkungen spielbar", "Ohne Einschränkungen spielbar" and "Um das Computer-Problem zu lösen ... im Heft lesen". So the file is most likely a CD-read speed test whose result selects a traffic-light verdict. **Unverified:** the file's content is not read by the test in a traced way; only its name and size are checked here. Do not treat it as game data.
- Other small config-like text in the tree (names and sizes only): `Readme.txt` (9,849 B), `directx/runme.dat` (53,248 B, DirectX redistributable), DirectX license texts under `files/directx/License/`. None is game data.
- Status: P2.8 done for cbs.ini, cdrombench.dat and the config inventory. Not covered: a traced reader for cdrombench.dat (would need REA, optional).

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

## Extractor (P2.3; tool: `tools_src/cpr_extract.py`, `--selfcheck` passes on the local media, no REA needed)
- **Status: blocked.** The P2.3 criterion (every directory entry extracted) is not met: see the coverage gap below. Follow-up P2.3b.
- **Entry kinds located in Main.cpr:** `lz` = single block with header `A,B,A,1` (1054 entries, all decode to A bytes, under 128 unused bits); `chain` = multi-block with block 0 header `A,B,S=0x1A00,F=1` (521 entries, each block stream consumed to within 64 bits, decoded total equals A). The chain at 0x1020 is one of the 521 (12 blocks, 0x1244F bytes). Chains with 2 to 68 blocks exist (most have 2 or 20). Overlaps between entries: 0.
- **AutoData.cpr:** 3 raw bodies, located by magic: BMP at 0x1020 (265,080 bytes from its header), XML at 0x41BA0 (1,072 bytes, ends before the 0x41FE0 padding) and Lua text at 0x41FE0 (5,363 bytes). Total 271,515 bytes.
- **Directory:** the header count (0x28) is 113. The directory walk (`cpr_lz_decode.read_directory`) now parses all 113 records, not the ~30 that P2.2f reported. 109 of the 113 record offsets are entry starts. Unmatched: `Data\Shading27.dat` (0xF240, size 8192, no entry header), `Data\Kampagne\Lv7_1_2.odn` (0x13D00, size 4, bytes `ff ff ff ff`), `Data\Plateaus\plateau.-1` (0x13D20, size 72) and `Data\Plateaus\plateau.101` (0x1244F, which is the end of the 0x1020 chain, not a start). The name-to-offset pairing is still unverified (P2.2f).
- **Coverage gap (the reason for blocked):** located entries cover 12,724,228 of 154,989,536 bytes (8.2%) of Main.cpr. Declared sizes total 30,240,149 bytes. Two large unlocated regions remain: 0x40F6608 to 0x8430600 (about 70.5 MB) and 0x10B05A4 to about 0x27E7B4C (about 23 MB). A scan of those regions for the stored method (F bit 31) found no real entry headers; its hits are repeated `03`/`FF` patterns in pixel-like data. So the next step is to find the header of the other entry kind (P2.3b), not to add a stored-method decoder.
- **Output:** `python3 -I tools_src/cpr_extract.py <archive.cpr> --out extracted_out/cpr/<name>` writes one `.bin` per entry plus `manifest.json` (offset, kind, declared size, sha256, block count). Output stays in `extracted_out/` (gitignored); payloads are game content and are not committed.
- **Reproduce:** `python3 -I tools_src/cpr_extract.py --selfcheck extracted/Data/Main.cpr extracted/AutoData.cpr` (asserts 1054 lz, 521 chain, the 0x1020 chain, 109/113 directory hits, 12,724,228 covered bytes, and the AutoData sizes). Takes about 40 s.

## Imports (P1.2; tool: `tools_src/pe_imports.py`, `--selfcheck` passes on the local exe, REA `inspect_pe_imports` agrees on 18 DLLs / 598 imports)
- Command: `python3 -I tools_src/pe_imports.py extracted/exe/Ballerburg.exe --selfcheck`. Pure stdlib parser. Cross-checked with `objdump -p` (same DLL list and names).
- Static import directory (IAT, not delay-loaded, `delay_imports=0`): 18 DLLs, 598 functions. Counts: `WINMM.dll` 2, `AIM.dll` 1, `Archiver.dll` 12, `mss32.dll` 57, `SchnellTransfer.dll` 17, `VTO.dll` 6, `KERNEL32` 150, `USER32` 175, `GDI32` 85, `ADVAPI32` 12, `SHELL32` 5, `comdlg32` 3, `WINSPOOL.DRV` 3, `ole32` 32, `OLEAUT32` 35 (ordinal only), `COMCTL32` 1 (ordinal 17), `oledlg` 1 (ordinal 8), `OLEPRO32` 1 (ordinal 253).
- **No DirectX and no Winsock in the import table.** No `ddraw`, `dsound`, `dinput`, `d3d*`, `ws2_32`, `wsock32` import; no such name in the binary's strings either (ASCII or UTF-16).
- Replace-list by area (what the port must stand in for):
  - **Audio**: `mss32.dll` (Miles Sound System, 57 functions: `_AIL_startup`, `_AIL_init_sample`, `_AIL_open_stream`/`_AIL_start_stream`, `_AIL_set_3D_*`, `_AIL_open_3D_provider`, `_AIL_decompress_ADPCM`/`_ASI`, `_AIL_WAV_info`, `_AIL_waveOutOpen`). Plus `AIM.dll` (`?AIM_INIT_LIBRARY@@YAHXZ`, one import) and `WINMM.dll` `timeGetTime`/`timeBeginPeriod` (used as the game clock, see `FUN_0040d060`).
  - **Video**: `VTO.dll` (6 functions: `SKDN_Init`, `SKDN_InitVideo`, `SKDN_StartVideo`, `SKDN_RenderVideoFrame`, `SKDN_CloseVideo`, `SKDN_ShutDown`). Its own import table is not in the media (see below).
  - **Network (LAN)**: `SchnellTransfer.dll` (17 functions, `?Network_*@@`: `Initialize`, `InitConnect`, `SearchForLanGames`, `JoinServer`, `StartGame`, `SendMessage`, `ReceiveMessage`, `GetIPAddress`, ...). The game imports no socket API itself, so the sockets are inside this DLL. Its imports are not checked (not in the media).
  - **Archive/file**: `Archiver.dll` (12 functions, `arc_*` and `cpr_*`, the same API as P2.2).
  - **Dialogs, GDI, shell, registry, printing**: USER32, GDI32, COMCTL32/ordinals, comdlg32, WINSPOOL, ADVAPI32 (`RegOpenKeyExA` etc.), SHELL32, ole32/OLEAUT32 (clipboard and COM). These are Win32 and MFC code paths, no porting action beyond the usual.
- **Dynamic renderer (not in the IAT)**: `GetProcAddress`/`LoadLibraryA` are imported (KERNEL32). `FUN_0040d060` (startup) calls `FUN_004a18b0("d3d_dll.dll")` (string at file offset 0x119040, VA 0x519040). `FUN_004a18f0` then resolves **193 functions** by name, from the table at VA 0x530184 (record = 4-byte slot + 0x40-byte name, stride 0x44, count 0xC1). All 193 names are `sgl_*`, for example `sgl_DrawOdinMesh`, `sgl_GetLocalTextureList`, `sgl_FreeOdinMesh`, `sgl_BeginScene`, `sgl_EndScene`. This is the real 3D rendering interface and the main porting target for graphics. If any export is missing, the game shows `Missing Dll Entry` and returns 0 (startup fails).
- **Not verified (media gap)**: `d3d_dll.dll`, `VTO.dll`, `SchnellTransfer.dll`, `AIM.dll` and `mss32.dll` are **not** in `extracted/` (only `Archiver.dll` and `ascaron.scripting.dll` are at the top level). So we cannot yet say whether `d3d_dll.dll` uses DirectDraw/Direct3D, nor which Winsock calls `SchnellTransfer.dll` makes. Next step: check `extracted/WS2/WS2_32.DLL` (Microsoft Winsock 2, 5 imports, shipped beside the game) and find where the game's installer puts the others; if still missing, record it as a blocker for the renderer and network replacements.
- `extracted/WS2/` contains `WS2_32.DLL`, `WS2HELP.DLL`, `WS2THK.DLL`. These are Microsoft Winsock 2 binaries shipped with the game (the shipping reason is not verified). They are not imported by `Ballerburg.exe`. `WS2_32.DLL` imports ADVAPI32, KERNEL32, MSVCRT, USER32 and WS2HELP (90 functions in total), so it is a Winsock stub layer, not a DirectX one.
- `extracted/directx/` holds only setup files (`dxsetup.exe`, `dsetup.dll`, `setupapi.dll`, ...). They are an installer, not a runtime.
- Minor: the `Spawn.exe` string list matches `Ballerburg.exe` (same DLL names). Its import table is not compared here (P1.7).

## Audio and video inventory and conversion (P2.6; tool: `tools_src/av_inventory.py`)
- **Status: done.** All 661 audio and video files under `Sound/` and `Videos/` are inventoried and converted. Files: 646 `.mp3` (under `Sound/`, incl. `Atmos/` and `Speech/`) and 15 `.bik` (under `Videos/`). Nothing else in the media has an audio or video extension (checked by extension and by the `BIK` magic in `inventory.py`).
- **Source facts (ffprobe, verified):** every `.mp3` has one `mp3` audio stream (the sampled `Sound/Menue.mp3` is 44.1 kHz stereo; the other files were only probed for codec and duration). Every `.bik` has one `binkvideo` stream (640x360 in the sampled file `Zeppelin.bik`, 7.67 s) and one `binkaudio_rdft` stream. Totals: mp3 114,221,174 bytes, about 1.98 h; bik 222,496,392 bytes, about 0.11 h. Sum 336,717,566 bytes.
- **Duplicates:** 656 distinct SHA-256 values across 661 files. Five files are byte-identical copies (e.g. `Sound/Level0107.mp3` and `Sound/Level1521.mp3` share a size). Left as is; the port should key by content hash, not name.
- **Conversion path (the ffmpeg installed in this container, with `libvorbis`, `libvpx`, and the `binkvideo`/`binkaudio_rdft` decoders):**
  - audio: `ffmpeg -i X.mp3 -vn -c:a libvorbis -q:a 4 X.ogg`
  - video: `ffmpeg -i X.bik -c:v libvpx -b:v 1M -c:a libvorbis -q:a 4 X.webm` (VP8 + Vorbis, so one codec pair for every browser)
  - Output mirrors the source layout under `extracted_out/av/ogg/` and `extracted_out/av/webm/`. Never committed.
- **Result of the full run (`--convert`):** 661 of 661 written. OGG 646 files, 85,383,243 bytes (from 114,221,174). WebM 15 files, 50,859,230 bytes (from 222,496,392 bytes of Bink). Wall time about 4 min.
- **Output manifest:** `extracted_out/av/manifest.json` (per file: path, kind, size, sha256, ffprobe streams, duration, planned output, output size).
- **Reproduce:**
  - `python3 -I tools_src/av_inventory.py --selfcheck extracted`: asserts 661 files, 646 mp3, 15 bik, 336,717,566 bytes, probes every file (mp3 streams `mp3`, bik streams `binkvideo`), and converts the smallest mp3 and the smallest bik for 3 s each, then checks the container codecs (`vorbis`; `vp8` + `vorbis`) and the duration. About 30 s.
  - `python3 -I tools_src/av_inventory.py extracted extracted_out/av --convert`: full run, about 4 min.
- **Not done here:** no bitrate or quality target for the web build yet (the `-q:a 4` and `-b:v 1M` values are a starting point). Loops, cue points and the `.bik` frame count are not in this task.
## Overlay and Spawn.exe diff (P1.6, P1.7; tools: `tools_src/pe_overlay.py`, `tools_src/rea_procs_map.py`, `tools_src/pe_diff.py`; all `--selfcheck` pass on the local media)

**P1.6: the 50-byte overlay is a CodeView NB10 record, not appended data.** `pe_overlay.py` (pure stdlib).
- Both files are 1,310,770 bytes. The last section (.rsrc) ends at file offset 0x140000; bytes 0x140000..0x140031 are the overlay.
- The debug directory (data directory 6, one entry, type 2 = CODEVIEW) points at exactly that range: PointerToRawData 0x140000, SizeOfData 50.
- Layout: `NB10` signature, 4 zero bytes (offset field), TimeDateStamp, Age (4 bytes each), then the PDB path `D:\Projects\Odin\Release\Odin.pdb` with a NUL (34 bytes). 16 + 34 = 50.
- Ballerburg.exe: TimeDateStamp 0x3BFA5340 (2001-11-20 12:57:36 UTC), Age 2. Spawn.exe: 0x3BFA5521 (13:05:37 UTC), Age 1. Same PDB path. Both builds are from the same project; the PDB itself is not on the media.
- No certificate table (data directory 4 is 0,0) and no checksum. So nothing protects or hides data there; it is debug metadata. (The name "Odin" is the internal project name of the build.)
- Command: `python3 -I tools_src/pe_overlay.py --selfcheck`.

**P1.7: what differs between Ballerburg.exe (A) and Spawn.exe (B).**
- Headers: entry point A 0xB9FD8, B 0xB9FC8. Section names, VAs and sizes are equal except .text: VirtualSize A 966,230, B 966,214, so B's code is **16 bytes shorter** (net). Raw .text size is the same (966,656 on disk).
- Section bytes (same file offset): .rsrc identical; .rdata 2,770 bytes differ; .data 29,544 bytes differ (raw size equal); .text differs everywhere after the first call displacement, so it needs the function-level view below.
- Function list: REA `list_procedures` on both files gives 3,989 procedures, 3,404 internal starts each (`rea_procs_map.py`, maps written to `extracted_out/`, gitignored). Each A function is compared with B at the same VA (delta 0) or 16 bytes lower (delta 16), with E8/E9 rel32 operands masked for one class.

| class (A function vs B at delta) | count | meaning |
|---|---|---|
| same (delta 0) | 26 | identical bytes, same VA |
| same-call (delta 0) | 37 | identical except E8/E9 operands |
| moved (delta 16) | 2,428 | identical bytes, 16 lower in B |
| moved-call (delta 16) | 19 | identical except E8/E9 operands |
| moved-abs16 | 426 | differs only in 32-bit fields that differ by exactly 16 (absolute code addresses that moved with the 16 bytes) |
| changed | 465 | other byte differences (1 to 186 bytes per function) |
| no start in B | 3 | A-only: `Catch@0040d5e9` (1,969 bytes), `Catch@0040dd9a` (2,131), `Catch@0040e5ed` (787) |
| B-only starts | 17 | B starts with no A match: `Catch@0040d556` (2,101), `Catch@0040dd8b`, `Catch@0040e5de`, `Unwind@...` stubs, 8- and 16-byte `FUN_` entries |

- Address map: functions from 0x401000 to 0x40D403 match at delta 0 (except the changed ones). Functions from 0x40E900 to the end of .text match at delta 16 (the first "moved" function is at 0x40E900, the last at 0x4ECE44). So the net 16 bytes are removed inside **0x40D413..0x40E8FF**, the exception-handler (`Catch@`) funclet region. The changed/A-only/B-only entries cluster there: FUN_0040D413 (A 470 bytes, B 147 bytes shorter), Catch@0040D5E9 vs Catch@0040D556 (B starts 147 bytes earlier), Catch@0040DD9A vs 0040DD8B (15 earlier, same size), Catch@0040E5ED (787 bytes) vs 0040E5DE (786 bytes, 15 earlier).
- Not one 16-byte block: the sizes inside that region add up to the net -16, but individually they differ (-147, +132, -15, -1 and others), and 465 functions have small absolute-operand differences of 8 or other sizes, not only 16. So the two builds differ in more places than a single insertion; the net 16 bytes is certain (section size), the individual edits are not yet explained.
- Verified: section sizes and entry point (both builds), NB10 fields, the function classes above (`--selfcheck` asserts the counts). Not verified: the instruction-level content of the changed functions, whether Spawn is a debug/demo build or a different feature set, and whether the 17 B-only starts are real functions or REA splitting artefacts.
- Reproduce (needs the REA daemon: `python3 scripts/rea-call.py start`):
  `python3 -I tools_src/rea_procs_map.py extracted/exe/Ballerburg.exe extracted_out/procs_ballerburg.map --selfcheck`,
  the same for `Spawn.exe` into `extracted_out/procs_spawn.map`, then
  `python3 -I tools_src/pe_diff.py extracted/exe/Ballerburg.exe extracted/exe/Spawn.exe --map-a extracted_out/procs_ballerburg.map --map-b extracted_out/procs_spawn.map --selfcheck`.
- Follow-up (new tracker work): instruction-level diff of the 0x40D413..0x40E8FF region of both files (REA `procedure_assembly` on the Catch funclets), and the 465 "changed" functions grouped by the absolute value they change.
## Scripting DLL and Autorun/level data (P2.7; P2.5 partial; tools: `tools_src/scripting_dll_probe.py`, `tools_src/autodata_levels.py`, both `--selfcheck`, no REA needed for the check)
- **ascaron.scripting.dll is a Lua 4.0.1 runtime (P2.7, done).** 52,736-byte PE32 packed with UPX (sections UPX0/UPX1/UPX2, `UPX!` marker at file offset 0x3E0). Unpacked with `upx -d` (UPX 4.2.2 from `upx-ucl`, copy in `extracted_out/scripting/`, 106,496 bytes) it shows `Lua 4.0.1 Copyright (C) 1994-2000 TeCGraf, PUC-Rio` and the PDB path `d:\Engine\AppFramework\Scripting\Release\Scripting.pdb`.
- Export directory name `Ascaron.Scripting.dll`, **66 exports, all `lua_*`** (`lua_dostring`, `lua_dofile`, `lua_dobuffer`, `lua_open`, `lua_close`, `lua_pushcclosure`, ... `lua_unref`). The packed copy imports only KERNEL32 (`LoadLibraryA`, `GetProcAddress`). The unpacked copy has 64 KERNEL32 imports and nothing else. The export table is identical in both copies.
- **No loader found.** No other `.exe` or `.dll` under `extracted/` (Ballerburg.exe, Spawn.exe, CBS.exe, Setup.exe, Archiver.dll, WS2/, directx/) contains the string `ascaron.scripting` (ASCII or UTF-16). `AUTORUN.INF` opens `cbs.exe`. So the DLL's caller is not identified. Unverified: it may be loaded by a name built at run time, or be unused on the shipped CD.
- **Scripts are plain text Lua source.** `AutoData.cpr` holds the Autorun menu script (see below). Its text starts with `--` comments and ends with `end`, so Lua 4.0.1 compiles it at run time. It is not bytecode.
- **AutoData.cpr bodies (P2.5 partial; `scan_raw_autodata`, offsets from P2.2d/P2.2e):** BMP at 0x1020 (265,080 bytes, background art, not shown in any PR), XML at 0x41BA0 (1,072 bytes), Lua at 0x41FE0 (5,363 bytes, 149 lines, 13 `function` definitions).
- **Autorun XML (verified by ElementTree in the tool):** root `Autorun`, one `Menu name="main" script="menu_main.lua"` with `onload="OnLoad()"` and `onsetoptions="OnSetOptions()"`. It has 6 `On` actions (play with alternative `OnInstall`, uninstall, dxinstall, readme, homepage, exit). One `Language name="GERMAN" background="Ballerburg.bmp"` with 9 `Option` elements, 6 of them with an id, and every `On` id has an Option. All 9 handler names the XML uses are defined in the Lua body. So the Lua at 0x41FE0 is the menu script the XML names. The BMP and XML labels follow the P2.2e reading, which is still unverified.
- **Level files are in Main.cpr, not AutoData.** `Data\Kampagne\Lv<c>_<a>_<b>.odn`: 74 directory records. 73 are LZ entries and 1 is a raw stub, `Data\Kampagne\Lv7_1_2.odn` (4 bytes, `ff ff ff ff`, at 0x13D00). Chapters `c` run over 0..8 (9 values). Per chapter: Lv0 1, Lv1 9, Lv2 14, Lv3 12, Lv4 11, Lv5 14, Lv6 4, Lv7 5, Lv8 4.
- **Decoded .odn payloads:** 70 entries decode to 324 bytes and 3 to 292 bytes. Every decoded length equals the outer `A`, and at most 96 of the stream's bits are unused (the tool asserts under 128). Of the 81 u32 words in a 324-byte payload, 27 are identical across all 70 (word indices 9, 11-16, 20-26, 31-42, 67) and 54 vary. The meaning of the fields is **not decoded** (P2.5 stays open). Words 0-8 vary and hold values such as 512, 770, 500, 5000, which may be sizes or coordinates. This is a guess.
- **Loader evidence (REA, Ghidra 12.2, not reproduced by the tool):** the format string `Data/Kampagne/Lv%d_%d_%d.odn` is at VA 0x518FA4, with 3 references at 0x40DAAA, 0x40DAD5 and 0x40DB5C, all inside `FUN_0040D413` (the containing procedure from `resolve_containing_procedure`). The format string `Data/Plateaus/Plateau.%d` is at VA 0x518F88. Next step for P2.5: decompile the level reader from the `FUN_0040D413` call sites and match the 324-byte record fields to it.
- Reproduce: `python3 -I tools_src/scripting_dll_probe.py --selfcheck` and `python3 -I tools_src/autodata_levels.py --selfcheck` (about 0.3 s, both read the local media only). The unpacked checks in the first tool need `upx -d -o extracted_out/scripting/unpacked.dll extracted/ascaron.scripting.dll`.
- Also in Main.cpr: 6 `Data\Plateaus\` records are reached by the directory walk (`plateau.-1`, `.0`, `.1`, `.10`, `.100`, `.101`). The other plateau names come from the second name table (P2.2h), still open.
## MFC classes and message maps (P1.4 + P1.5; tool: `tools_src/mfc_signatures.py`, `--selfcheck` passes on the local exe, pure stdlib, no REA needed for the numbers)
- Command: `python3 -I tools_src/mfc_signatures.py --selfcheck` (writes `extracted_out/mfc-selfcheck/mfc_classes.json`, gitignored). Full run: `python3 -I tools_src/mfc_signatures.py extracted/exe/Ballerburg.exe --out extracted_out/mfc`.
- Method (no MSVC lib available, so no byte-level FLIRT match): (1) MSVC RTTI type names `.?AV…@@` (98 in the image; 3 `std@`, `exception`, `type_info` dropped → 93); (2) Complete Object Locator (COL, sig 0 or 1) pointing at each TypeDescriptor, and the vtable that follows the COL pointer; (3) `CRuntimeClass` records (name ptr, objsize, create fn, base, validated by base chain); (4) `AFX_MSGMAP` tables `{pBase, lpEntries}` with 24-byte entries ending at nSig 0; (5) accessor stubs `B8 imm32 C3` returning a message map or a CRuntimeClass.
- Counts (selfcheck asserts these): RTTI names 98, MFC-like 93, of which 92 are in the MFC allowlist and **1 is game code: `CNewTypeDlg`** (RTTI present, so one game unit was built with RTTI; no other game class has RTTI). 86 of 93 have a COL and a vtable. The 7 without a COL: CObject, CCmdTarget, CException, CSimpleException, CNoTrackObject, CCommonDialog, COleDialog (base classes; gap, not yet explained).
- CRuntimeClass: 47 records, all MFC. Hierarchy checked by the base pointers: CObject ← CCmdTarget ← CWnd ← {CFrameWnd, CDialog, CStatic, CButton, CEdit, CListBox, CComboBox, CScrollBar}; CCmdTarget ← CWinThread ← CWinApp; CWnd `CRuntimeClass` at VA 0x4ee3d8 (create fn 0x4e2898), CFrameWnd 0x4f02f8 (create 0x4e4b09), CDialog 0x4eefc0, CWinApp 0x4ef780, CWinThread 0x4ef938, CCmdTarget 0x4ee988, CObject 0x4efa10. CFileDialog 0x4f1890 is a CDialog subclass.
- Accessor stubs: 47 `GetRuntimeClass` (`B8 imm32 C3` returning a CRuntimeClass VA, e.g. CWnd at 0x4e28ca, CWinApp at 0x4e3330, CDialog at 0x4e2d15) and 4 `GetMessageMap` stubs.
- **Message maps (P1.5): 4 maps, 13 entries** (`message_maps` in the JSON):

| map VA | base map | entries | owner |
|---|---|---|---|
| 0x4eefe0 | 0x4ee3f8 | 8 | CDialog (vtable slot GetMessageMap at 0x4d767f returns it) |
| 0x4f1628 | 0x4eefe0 | 1 | CNewTypeDlg (vtable slot at 0x4dece2 returns it) |
| 0x4edf78 | 0x4eefe0 | 3 | game dialog, no RTTI; accessor 0x47eb10 is in no MFC vtable |
| 0x4ee0e0 | 0x4ef7a0 | 1 | game class, no RTTI; accessor 0x49ed40 (base map 0x4ef7a0 is the CWinApp map, not yet verified) |

- Game classes with message maps have no RTTI and no CRuntimeClass, so their names are not in the binary. Name them by role only (for example "CWinApp-derived app class", "CDialog-derived dialog"), never by an invented name.
- **Shared vtable slots.** Entries that appear in the vtables of several MFC classes are inherited MFC implementations. An entry whose only owner is a game class (`CNewTypeDlg` at 0x4dece8, 0x4dedf6, 0x4df7a4) is a game override.
- Seeds: 625 unique function VAs (vtable entries, CreateObject fns, accessor stubs, message-map handlers). All lie in `.text` (0x401000–0x4ec000). The seed list (`seeds` in the JSON, with owners) is the MFC-side evidence for P1.4. It is not yet a split of the code: seeds are spread over 0x40ce60–0x4ea5e8 mixed with game code.
- **Ghidra gap (checked with REA `resolve_containing_procedure`).** Of 24 seeds sampled evenly, 4 are Ghidra function starts, 1 lies inside another function, 19 are in no procedure. The accessor stubs 0x49ed40, 0x4e28ca and 0x4e3330 are in no procedure either. These MFC functions are reached only through vtables or the CRuntimeClass, so Ghidra's auto-analysis did not create them. The 3989-procedure inventory is therefore not a complete MFC inventory. Entry point 0x4b9fd8 (`entry`) is a function, as expected.
- Status: P1.5 done for the MFC classes (names, hierarchy, CWnd subclasses) and for 4 message maps, 2 with a named owner. P1.4 blocked: the seed list exists, but a true separation needs Ghidra functions at the seeds, see follow-up P1.4b.
## Startup, main loop and state machine (P3.1 to P3.3; REA decompile, no tool added)
Reproduce (REA through `scripts/rea-call.py`; `--max 0` must come before `call`):
`python3 scripts/rea-call.py --max 0 call procedure_pseudo_code '{"procedure":"FUN_0040d060"}'`, same for FUN_0040d413, FUN_0049ede0, FUN_0040e900, FUN_0042d9b0, FUN_0040ceb0 and FUN_0049aeb0. Call sites: `procedure_callers` / `procedure_callees`. Names in brackets are set in the Ghidra project (`set_address_name`), not in git. Everything marked "unverified" is a guess from the code shape or the strings.
Limit: `procedure_pseudo_code` of FUN_0040e970 exceeds REA's 32 KB result budget, so it is not decompiled here.

### P3.1 Entry, InitInstance, startup (verified by decompile and call graph)
- PE entry `entry` (VA 0x4b9fd8, 253 bytes): MSVC/MFC CRT start. Its callees (0x4ba105 to 0x4cf6b7) are CRT and MFC code, not traced. The exact WinMain/AfxWinMain chain is unverified.
- `app_init_instance` [FUN_0049ede0, VA 0x49ede0]: MFC-style method (`this` in ECX). Calls FUN_004acf78, FUN_004e3492, FUN_0049ee60, FUN_0040ce40, then `game_startup` (0x40d060), and returns 0. Hypothesis (MFC semantics, not checked in AfxWinMain): the whole game runs inside InitInstance, and the MFC message loop is never used for game frames. Game frames pump messages themselves (P3.2).
- `game_startup` [FUN_0040d060, VA 0x40d060], in call order:
  1. `timeBeginPeriod(0)`. MSDN gives 1 ms as the minimum; the effect of 0 is unverified.
  2. FUN_0040cb10 = `noop_hook` (empty function).
  3. `load_renderer_dll("d3d_dll.dll")` [FUN_004a18b0, VA 0x4a18b0; string at 0x519040]: LoadLibraryA, then FUN_004a18f0 resolves the 193 `sgl_*` exports (P1.2). On failure it returns 0 and the startup goes to the cleanup path.
  4. Archive: `arc_CreateContainerEx(&DAT_00519038, 1)` and `arc_AppendArchive(c, "Data/Main.cpr")` (string 0x519028). This is the only archive, and all later `arc_CreateFile` calls read through it.
  5. `renderer_call_slot_22d0` [FUN_004a22d0] and `renderer_call_slot_21a0` [FUN_004a21a0] are thunks that call through function pointers (`_DAT_0222b368`, `_DAT_0222b3b0`, which the loader fills from the d3d_dll exports). Which `sgl_*` export each one is: unverified.
  6. FUN_004a3b40, FUN_004a1600 and FUN_00411af0: not traced.
  7. `load_player_dat` [FUN_0040cfd0, VA 0x40cfd0]: reads `Data/Spieler.dat` (string 0x518f70) into 0x2399d40, 0xE60 bytes (FUN_004b88ac open, FUN_004b866e read, FUN_004b858e close).
  8. `timeGetTime() & 0xffff` goes to DAT_02378c40, and `FUN_00411ee0` stores it in DAT_0053c3b8. Use (RNG seed or time base): unverified.
  9. FUN_0047eef0: not traced.
  10. Text tables, read into a fixed buffer and then rebased in place (pointer = base + offset):
      - `Data/ml_phrasen.dat` (0x519014): 0x1244F bytes to 0x23854c0. Same size as the 74,831-byte text chain at Main.cpr 0x1020 (P2.2g), so it is probably that entry. The name pairing is not proven here.
      - `Data/ml_phrasenpointer.dat` (0x518FF8): 0xAB0 bytes to 0x535808, rebased up to 0x5362BC.
      - `Data/ml_tooltips.dat` (0x518FE0): 0x79EA bytes to 0x239BE00. `Data/ml_tooltipspointer.dat` (0x518FC4): 0x9F0 bytes to 0x239B380.
  11. Display table: FUN_004a20b0, then FUN_004a2000 fills 12 flags at 0x218FDCC (16-bit depth at stride 2 from 0x218FDCC, 32-bit depth from 0x218FDD0). It reads 0x14-byte records (count at +0x1000, list at +0x1004) and matches them against the tables at 0x51A644 and 0x51A65C. Hypothesis: the renderer's mode list. Unverified.
  12. Mode setup: `FUN_00411ce0(DAT_0051a640)`, `FUN_00411ce0(800)`, `FUN_0042da40(DAT_0051a634, DAT_0051a638)` (width and height, unverified), then `FUN_004a20d0(hwnd, DAT_00518e28, 0, &mode)`. Then FUN_0047db50, FUN_0047db90 and `FUN_00411ce0(0x280)` (0x280 = 640, probably the width of the first screen).
  13. `return game_main_loop()` [FUN_0040d413]. game_startup returns that value, and InitInstance ignores it.
  Failure path: FUN_0049a2a0, FUN_004a8510, FUN_00435730, FUN_004a1990 (renderer shutdown), arc_ReleaseContainer, FUN_004d2b68 on the 0x8000 and 0x1000 buffers from FUN_004d2b3f, then return 0.

### P3.2 Timing and main loop (verified by decompile, constants from the PE file)
- `frame_pace_and_dt` [FUN_0040e900, VA 0x40e900], clock `timeGetTime`:
  - Called with 0 (normal frame): sleeps until at least 15 ms have passed since the previous call (DAT_0053c37c). It then sets DAT_0053c378 = elapsed ms and DAT_0053be6c = elapsed seconds (float). So the frame cap is 15 ms minimum, about 66 frames/s, not a vsync rate.
  - Called with 1 (reset): sets DAT_0053c378 = 0x42 (66 ms), the nominal first step.
- `pump_messages` [FUN_0042d9b0, VA 0x42d9b0]: PeekMessageA/DispatchMessageA loop. WM_QUIT (0x12) sets DAT_0053c374 = 1 and returns 0. WM_ACTIVATEAPP (0x1C) stores wParam in DAT_0051a62c (app active). When the queue is empty it calls FUN_004b8eaa(0x300, 0x300) and returns 1.
- `reset_keyboard_state` [FUN_0040ceb0, VA 0x40ceb0]: clears the key tables DAT_0053c408, DAT_0053be70, DAT_0053c270, reads GetKeyboardState, zeroes every key except VK_NUMLOCK (0x90) and VK_SCROLL (0x91), then SetKeyboardState. So held keys do not carry across phases.
- Fixed step in `game_main_loop` [FUN_0040d413, VA 0x40d413], per outer pass:
  - DAT_0053c384 += DAT_0053c378 (elapsed ms). Ticks this pass = DAT_0053c384 / DAT_00518DE0, remainder kept in DAT_0053c384.
  - DAT_00518DE0 is the tick length in ms. Its initial value in the file is 62 (0x3E at VA 0x518DE0). The decompile of game_main_loop only reads it. Three more refs (0x410E4A, 0x410E70, 0x410E96) are in FUN_0040e970, not decompiled, so writers are unverified.
  - Interpolation factor: DAT_0053be68 = remainder / tick length (float).
  - Each tick calls the simulation: FUN_004a9010, FUN_004307a0, FUN_00439400, FUN_004079a0, FUN_00414010, FUN_00464490 (names not resolved). When DAT_02378C7C != 0, FUN_0049b7e0 runs too. Every 32 ticks (mask 0x1F) FUN_0049c8f0 (mode 1) or FUN_0049c980 (other). Every 16 ticks (mask 0xF) FUN_0049d8a0 (mode 1) or FUN_0049d7c0 (other).
  - DAT_02378C54 is the tick counter. When it passes 0x13F (319), DAT_0052F080 changes from 60000 to 20000 (a timeout in ms, meaning unverified).
- Each pass after the ticks: FUN_004a3dc0, FUN_0044e850, FUN_0040cb10, FUN_00412a10, FUN_00439a70(0xFF), FUN_004115a0, FUN_0040e970 (not decompiled), then `frame_pace_and_dt(0)` and `pump_messages`.
- Network mode (DAT_02378C7C == 2) limits the tick count against DAT_0221D388. That value is set from DAT_0052F078 = 8 in the file, which looks like a lockstep window. Unverified.
- Intro, fade and wait loops use `Sleep(10)` and a float accumulator (_DAT_0053c388), for example the 1.0 and 5.0 phases.
- Exit: after the outer loop ends, FUN_0040e869 runs the cleanup and `Sleep(2000)`, then return 1. Startup failure returns 0.

### P3.3 Game state machine (variables and transitions in game_main_loop)
Variables. Names in brackets are suggestions:
- DAT_0053C374 [quit]: 1 ends the outer loop. Set by WM_QUIT in pump_messages and by other writers (not traced).
- DAT_00534E99 [play flag]: 1 runs the play block (ticks, round setup). It is set to 1 by the round-end code (below).
- DAT_00534E84 [round phase]: 0 = playing (inner tick loop runs); 1 = round over, restart; 3 = result phase (set after the first 7-second wait, followed by FUN_004283b0 and FUN_004290b0). Value 2 is tested in the outer loop but not written in game_main_loop.
- DAT_02378C7C [game mode]: 0, 1, 2. Mode 2 = network game, set by FUN_0049aeb0 after Network_Initialize and Network_InitializeCom succeed (0x49aeb0). Mode 0 and mode 1 are both local. Their difference is not resolved: mode 1 uses FUN_0049c890 and FUN_0049e3d0, mode 0 uses FUN_0049e520, which builds a per-player table at 0x2380A10 (stride 0x583).
- DAT_0221D364 [network request]: 1 = join (FUN_0049ad40; default name "Netzwerkspiel" at 0x52E890), 2 = host (FUN_0049aeb0). Consumed by game_main_loop. On a successful join it is cleared to 0 (LAB_0040d661).
- DAT_0221D38C [restart request]: 1 runs FUN_0049aff0 (mode 1), or, for mode 2, sets DAT_0051A834 = 300, DAT_0051A838 = 100, DAT_021E7148 = DAT_00535FF4 and calls FUN_00498cc0(0xF) and FUN_0049B060.
- DAT_02378C75 [chapter, 0 to 8] and DAT_02378C76 [level]: the level file is `Data/Kampagne/Lv%d_%d_%d.odn` (0x144 bytes), named from (chapter, level, 1 or 2). Chapters 1 to 5 use the campaign files. Chapter 6 calls FUN_004658B0. The rest are special-cased (unverified meaning).
- DAT_02378C77 [side]: 0 or 1. Indexes the per-side structs (stride 0x51 at 0x2399880 and stride 0x144 at 0x23999C4).
- DAT_0053C3AC and DAT_02399870: per-round buffers (0x8000 and 0x1000 bytes, FUN_004d2b3f).

Transitions, in the order the code takes them:
1. Start: game_startup sets DAT_02378C7C = 0 and `_DAT_0051a674 = 1`, then runs the outer loop.
2. Network request (DAT_0221D364 = 2 host or 1 join). Host: FUN_0049aeb0, then FUN_0049b110(0). If that returns 1, the game drops to mode 0 (DAT_02378C7C = 0, DAT_021E7148 = DAT_005362A4, then FUN_00498CC0(0xF)). Otherwise FUN_0042ED20 runs (not traced).
3. Level load, when DAT_00534E99 == 1 and the mode is not 2: the level file (0x144 bytes) and four Plateau.%d files (0x400 bytes each, names from the table at 0x239992C) are read into the per-side buffers.
4. Round setup: FUN_0049B710, then FUN_0049C9F0 (mode 1) or FUN_0049CAB0 (mode 2 waits on Sleep(200) until DAT_0221D38C is set).
5. Play: the inner loop runs while DAT_0053C374 == 0 and DAT_00534E84 == 0.
6. Result phase: DAT_00534E84 = 3. A 7-second wait (_DAT_0218F07c), then a loop while the countdown _DAT_0052BBCC is above zero. The exit test is `!NAN && (x < 0.0) != (x == 0.0)`, which is true when x <= 0. An extra 10-second phase runs when DAT_02399B08 & 3 != 0.
7. Round end: when the countdown is <= 0, DAT_00534E99 = 1, DAT_02378C76 = 0, DAT_02378C77 = 0, DAT_00534E84 = 1. The outer loop runs again with the next level state.
8. Exit: FUN_0049B060 (mode 2) or FUN_0049AFF0 (mode 1), then the shutdown in P3.1 (step 13 path).

Not covered by this section (follow-up P3.8, P3.9): the menu screens. The code that sets DAT_0221D364, DAT_02378C75 and DAT_0053C374 from the UI is outside game_main_loop and was not traced. Also not traced: FUN_0040E970, the writers of DAT_00518DE0 and DAT_0052F080, and the meaning of DAT_0052BBCC.

Renamed in the Ghidra project (names only, no bytes changed): game_startup (0x40d060), game_main_loop (0x40d413), app_init_instance (0x49ede0), frame_pace_and_dt (0x40e900), pump_messages (0x42d9b0), reset_keyboard_state (0x40ceb0), load_renderer_dll (0x4a18b0), renderer_call_slot_22d0 (0x4a22d0), renderer_call_slot_21a0 (0x4a21a0), load_player_dat (0x40cfd0), setup_round_tables (0x411f20; sine and random tables, unverified), noop_hook (0x40cb10).
## Map rendering, input, media, data buffer (P3.4 to P3.7; tool: `tools_src/data_section_map.py`, `--selfcheck` passes on the local exe, REA xrefs as cross-check)
Reproduce: `python3 -I tools_src/data_section_map.py extracted/exe/Ballerburg.exe --selfcheck` (about 0.3 s). Add `--iat <name> ...` to list the code sites of an import.
Media note: the ISO (fetched by REST, see project memory) holds no `d3d_dll.dll`, `VTO.dll`, `mss32.dll`, `SchnellTransfer.dll` or `AIM.dll` (checked with `7z l`). So the call targets of those DLLs are seen only from the exe side (IAT slots and call sites), never from their code.

### Section layout (P3.7)
- `.text` VA 0x401000 size 0xEBE56; `.rdata` VA 0x4ED000; `.data` VA 0x4FE000, VirtualSize 0x1EC6268 (32,268,904 bytes), file-backed 0x3E000 (253,952 bytes), zero-filled 32,014,952 bytes; `.rsrc` VA 0x23C5000 (0x3B70 bytes).
- So the "32 MB .data buffer" is the static `.data` section, not one allocated block. Only its first 248 KB come from the file; the other 98% is zeroed at load.
- Byte scan of `.text` for dwords in the `.data` range: 63,829 hits, 19,338 distinct targets. 11,374 point into the file-backed head (0x4FE000 to 0x53C000), 52,455 into the zero-fill. Hits are per 1 MB bucket: most in +0 MB (13,354) and at the top end +28 to +30 MB (4,284 / 6,307 / 11,146). The scan is not an instruction decode, so small constants can count too (e.g. 0x6A006A, 0xFFE181 are probably not globals).
- Named globals found in the `.data` range (REA xrefs or pseudo code):
  - `DAT_0222B570`: LoadLibrary handle for `d3d_dll.dll`. Stored by `FUN_004A18B0`.
  - `_DAT_0222B414`, `_DAT_0222B3E4`, `_DAT_0222B3B0`: function-pointer slots. The thunks `FUN_004A2000`, `FUN_004A20B0`, `FUN_004A21A0` are only `jmp [slot]`. These slots are the renderer and driver dispatch, filled after `d3d_dll` loads (the 193 `sgl_*` names of P1.2 are resolved into the same region).
  - `DAT_0051A640`: screen width as set from settings (read by `FUN_00411860`, see Resolution).
  - `DAT_0239AB9A/9B/9C`: music, effect and speech volumes (written by `FUN_00411860`).
  - `DAT_02399D40..DAT_02399DD1` and the 10 x 0x20 table at `DAT_02399E40`, initialised to 35999 by `FUN_004A1600`. Unverified meaning (probably per-slot timing or sound state).
- Not identified: what the big zero-fill ranges (+1 MB to +27 MB) hold. The most referenced addresses (0x2191E74, 0x52DCB4, 0x2378C6C) are not yet named. Open follow-up, not a P3.7 blocker.

### Rendering path (P3.4)
- The import table has no DirectDraw, Direct3D or DirectInput import (see P1.2). The 3D path is `d3d_dll.dll`, loaded by `FUN_004A18B0` (`LoadLibraryA`, string at VA 0x519040, the xref REA gives is code 0x40D0A9 in the startup `FUN_0040D060`, and the scan finds the operand there).
- `FUN_004A18B0` returns 0 if `LoadLibraryA` fails or if `FUN_004A18F0` cannot resolve every `sgl_*` export. It then calls `FUN_004A1990` (cleanup). Whether `FUN_0040D060` then picks a GDI path is **not verified** (its pseudo code is too long for REA's output limit, so only callee lists were read).
- GDI path: 40 IAT-slot references from code, all in GDI32: `BitBlt` (2 sites, at 0x4CE4D4 and 0x4CF850), plus `CreateDIBitmap`, `CreateCompatibleDC`, `PatBlt`, `SetStretchBltMode`, `SelectPalette`, `GetDeviceCaps`. The callers of these sites are not traced. An MFC `CDC` wrapper is a guess, not verified.
- Output path summary: 3D through `sgl_*` (if `d3d_dll` loads), otherwise GDI through MFC `CDC`. There is no other display API.

### Resolution (P3.4)
- `FUN_00411860` writes `settings.dat` (format strings `ResolutionX = %d` at VA 0x51919C, `ResolutionY = %d` at 0x519188, plus `ScreenDepth`, `TextureDetail`, `TextureDepth`, `EffectVolume`, `SpeechVolume`, `MusicVolume`; the header is "Diese Datei wird automatisch erstellt"). Its switch maps the width in `DAT_0051A640` to a height:
  - 640 to 480 (0x280 to 0x1E0), 800 to 600 (0x320 to 0x258), 1024 to 768 (0x400 to 0x300), 1280 to 1024 (0x500 to 0x400), 1600 to 1200 (0x640 to 0x4B0), 2048 to 1536 (0x800 to 0x600). Any other width uses a default pointer (not decoded).
- Shipped data folders match the three modes in the media: `Data/640x480`, `Data/800x600`, `Data/1024x768`, 21 entries each (the 1280, 1600 and 2048 modes have no data folder).
- Art is also chosen by resolution prefix: the names `images/Fonts/Font640.tga`, `0640Karte.tga` and `1024Font_14.tga`, `1024Kompass.tga` (`0640` and `1024` are seen; no `0800` name is verified), and by colour depth `%dBit` in the path. The format that builds `640x480` from the width and height is **not** found as a string (no `%dx%d` in the strings), so the folder choice is unverified.

### Input (P3.5)
- Win32 input only (no DirectInput): `GetKeyState` (8+ code sites, e.g. 0x4B41C9, 0x4D4351, 0x4E2040), `GetKeyboardState`, `SetKeyboardState`, `PeekMessageA`, `GetMessageA`, `GetMessageTime`, `GetMessagePos`, `WindowFromPoint` (USER32 has 85 IAT-slot references in code in total).
- Mouse and keyboard injection: `SetCapture` (4 sites: 0x42EA38, 0x4CB354, 0x4DE26E, 0x4DE39B), `mouse_event` (0x42E9EF, 0x4CB34E), `keybd_event` (0x42DC07, 0x4CB31E). The cluster 0x42DC00 to 0x42EA40 may be a self-input or demo path. Unverified.
- `SetWindowsHookExA` (5 sites: 0x4CB414, 0x4CC0AA, 0x4CC60C, 0x4D3ECB, 0x4D8505) is probably MFC's window-creation hook (MFC `AfxHookWindowCreate`). Unverified. The window procedure's message table was not traced (open).

### Audio (P3.6: Miles, mss32)
- `mss32.dll`: 57 functions, 377 IAT-slot references in code. Startup `_AIL_startup` at 0x4A3B65 and 0x4AC5E0; `_AIL_waveOutOpen` at 0x4A3B86; `_AIL_init_sample` at 0x4A3C97 and 0x4AC5B6. Streams: `_AIL_open_stream` at 0x4A805B, 0x4A81B0, 0x4A8414, 0x4AC6D2. Codec check: `_AIL_file_type` at 0x4A8A33 and `_AIL_decompress_ASI` at 0x4A8A67 (the ASI decoder for mp3, consistent with the media). 
- Media: `Sound/*.mp3` (music `Menue.mp3`, `Level*.mp3`, `MedaillenFanfare.mp3`), `Sound/Speech/%s%.1d.mp3` (format at VA 0x529C78), `Sound/atmos/*.mp3` (VA 0x533F10 and later). These are streamed by Miles; the decoder is not checked beyond the import names.
- Timing: `timeGetTime` 11 call sites (first at 0x40D10F, in the startup range), `timeBeginPeriod` once.

### Video (P3.6: SKDN / VTO.dll)
- `VTO.dll` (6 exports, see P1.2). Call sites: `SKDN_Init` 0x431B1F, `SKDN_InitVideo` 0x465A5C, `SKDN_StartVideo` 0x465A7A, `SKDN_RenderVideoFrame` 0x465B50, `SKDN_CloseVideo` 0x4659DB and 0x465ABC. The cluster 0x4659DB to 0x465B50 is the video player. Calls are made through IAT slots from one block at 0x4AC774 to 0x4AC792, which is the init sequence.
- Media: `Videos/*.bik` (15 files: Intro, Kampagne1 to 4, the weapon clips, Zeppelin, ...). The format `Videos\%s.bik` (VA 0x528880) is used at 0x435F9B. Frame dump: `VideoStream/Picture_%.4d` (VA 0x519094) at 0x411620, the `.bmp` variant (VA 0x5190B0) is in the same table; `Videos/%.4d/%s_%.4d.sks` (VA 0x529C90) at 0x465A43. Whether `VTO.dll` decodes Bink is **unverified**: the DLL is not on the media.

### Open follow-ups (not tracked as tasks; this PR touches only P3.4 to P3.7)
- Trace the caller that chooses the GDI or d3d path after `FUN_004A18B0` returns 0 (needs a shorter pseudo-code window around 0x40D0A9).
- Trace the window procedure message table (WM_KEYDOWN, WM_LBUTTONDOWN) and the `SetCapture` cluster at 0x42DC00 to 0x42EA40.
- Name the top-referenced `.data` globals (0x2191E74, 0x52DCB4, 0x2378C6C, 0x2378C54) and check whether any region is used as a heap.

## PE resources (P1.3; tool: `tools_src/pe_resources.py`, `--selfcheck` passes on the local exe, no REA needed)
- Reproduce: `python3 -I tools_src/pe_resources.py --selfcheck extracted/exe/Ballerburg.exe` (summary: drop `--selfcheck`; with an output dir as second argument it writes `manifest.json`, which holds game text and stays in `extracted_out/`).
- `.rsrc` is at RVA 0x1FC5000 (VA 0x23C5000), directory size 0x3B70, raw size 0x4000. Resource tree: 24 leaves, 13,762 bytes of data, all inside the file and the section. Parser consumes each dialog and string block to its declared end (padding under 4 bytes).
- **Types present:** DIALOG 2 (ids 103 and 30721), STRING 11 blocks = 72 strings (ids 61440 to 61888, i.e. 0xF000 to 0xF1C0, 16 per block), GROUP_ICON 1 (id 128, two entries 16x16 and 32x32, 8 bpp, icon ids 1 and 2), ICON 2, GROUP_CURSOR 1 (id 30977, two cursors 32x64 and 16x32, 1 bpp), CURSOR 2 (ids 3 and 4), BITMAP 4 (id 26567 at 70x39 4 bpp; ids 30994 to 30996 at 12x10, 39x13 and 33x11 4 bpp), VERSION 1 (file and product version 1.0.0.1).
- **Types absent:** MENU, ACCELERATOR, RCDATA, MANIFEST, FONT. No menu resource means the menu bar is built in code (inference from the absence; not yet traced to a `CreateMenu` call).
- **Dialogs:** 103 has 4 controls (button 1000, edit 1001, static 1002 and 1003), font 8 pt, caption and popup styles. 30721 has 5 controls (static 65535, listbox 100, buttons 1, 2 and 57670), font 8 pt. Dialog captions and control texts are in `extracted_out/resources/Ballerburg/manifest.json`, not copied here.
- **Spawn.exe:** its `.rsrc` is byte-identical to Ballerburg.exe's (16,384 bytes, 0 differing), and the parser gives the same counts. The two files differ only outside the resource section (903,361 differing bytes in total, which is code and data). So resources do not separate the two binaries.
- Open (not done here): the dialog-to-code mapping (which `DoModal` or `CreateDialog` call uses 103 and 30721), and the string-table IDs as referenced from code. Both need REA xrefs.

## Capture protocol (P7.0; doc: `docs/capture-protocol.md`)
- Status: done as a protocol only. Nothing has been run on the original yet; P7.1 needs one desktop session of the user (see the doc, section 6).
- Covers: setup and hash check of the user's own `Ballerburg.exe` (and `Spawn.exe`), fixed settings (windowed, sound off, comment level "Alle"), four free-play scenarios S01 to S04, three repeats per scenario, per-shot screenshots (before, impact, result), and one CSV record sheet per run. Captures stay outside the repo; only the CSV and exe hashes are handed back.
- Unverified: whether the terrain seed is shown in the game, whether Wine matches native Windows for these scenarios, and whether timing (`timeGetTime`, `FUN_0040d060`) changes shot results. The three repeats test the last one only.
- Frida tracing (P7.2) is not part of the protocol yet; it needs its own hook script.

## Main.cpr: locating all entries (P2.2h, P2.3b; tool: `tools_src/cpr_locate.py`, `--selfcheck` passes on the local media)
- Reproduce: `python3 -I tools_src/cpr_locate.py --selfcheck extracted/Data/Main.cpr` (about 1 min). Asserts the counts below, the decodes at 0x8786520, 0x10B05C0 and 0x875E620, and the residual size.
- **Coverage now:** 154,826,450 of 154,989,536 bytes (99.89%) belong to a decoded entry or a name page. Entries: `lz` 1054 (887,160 bytes), `chain` 897 (49,744,938), `jpeg` 231 (101,018,564), `wav` 13 (3,175,788). Overlaps between accepted entries: 0. The earlier tool (cpr_extract, 1575 entries, 12.7 MB) missed most of the 142 MB for two reasons (below).
- **Why the earlier scan missed data (P2.3b):**
  1. Chains were only accepted when every block was LZ and had at most 64 unused bits. Block 0x40AE4 has exactly 64 unused bits and decodes to S bytes, so it is valid; the limit is now 128 (as for lz).
  2. Chains can contain **stored blocks**: block flag `F = 0xC0000000` (bit31 set, bit30 set). Such a block's payload is S bytes at pos+20, XOR 0x35. Example: chain at 0x8786520 is a WAV (`RIFF`, A = 0x2FDF2 = 196,082 bytes): 23 stored blocks of S = 0x1A00, then one LZ block of S = 0xBF2. Sum of S = A. Stored blocks have B = S + 12 (tail block at 0x87862E8: S = 2, B = 14).
  - Chain header scan is 16-byte aligned, S = 0x1A00, F in {1, 0xC0000000}, A in (0x1A00, 0x1000000]. Chains decode block by block; the chain ends at the first block with S < 0x1A00 and its S-sum must equal A.
- **Open detail (unverified):** the stored payload length is taken as S bytes, not B - 16 (= S - 4). Sample-level join test on the WAV chain at 0x8786520: payload S at pos+20 gives median join 166 vs interior 100 (best of 2 offsets x 9 lengths; B - 16 gives 259, B + 4 offset gives 11417). The next block header starts at pos + 4 + B, so the payload's last 4 bytes overlap the next block's A word. This is the only layout choice that makes the decoded length equal A.
- **JPEG entries** (not in the directory): raw JPEG files, start on a 16-byte boundary, extent from walking marker segments to EOI (`jpeg_end`). Found 231 top-level files (the other ~16 candidates overlap a larger entry or are embedded thumbnails). Many are back to back with zero padding.
- **WAV entries:** 13 raw RIFF/WAVE files (not XOR), 16-byte aligned, size = RIFF size + 8.
- **Name pages (P2.2h, second name table):** the table at 0x14140 is a 4096-byte page, not a standalone table. Header (u32 words, verified by hex dump): `0x1000` capacity, `0xFE9` used bytes, `0x6B` record count (107), `0x2140` (meaning not verified), `0x15140` (page end = start + 0x1000), `0xA0` (not verified). Records start at +0x18 and have the layout `u32 kind=2 | name\0 | u32 off | u32 size` (38 bytes for `Data\Plateaus\plateau.102`: off 0x151E0, size 0x9C). Names run plateau.102 to plateau.199 on this page.
  - Across the file: 22 such pages (`name_pages`), 1939 records matched by the pattern (kind 2 + name + off + size). 1878 record offsets are starts of located entries. Names in these pages include `Objects\`, `Images\`, `Particles\`, `Data\`, `Level\`, `Sound\`, so the whole archive is named by these pages, not only the 113 records of the first directory at 0x3C.
  - Size field: for chains the size is the chain extent rounded up to 16 (e.g. `ml_phrasenpointer.dat`: extent 10,604, size 10,608). For lz it is B + 8.
  - The 61 unmatched records: `Data\Shading27.dat` (0xF240, size 8192; 4096 u16 values starting 0, 6, 13, 19, not monotone, content unidentified); `Data\Kampagne\Lv7_1_2.odn` (0x13D00, size 4 = FFFFFFFF); many `plateau.*` records with off pointing to a 4-byte `FFFFFFFF` (placeholder), e.g. plateau.103 at 0x15280; `plateau.101` (0x1244F, end of a chain, not an entry start). The rest are not yet classified.
- **Residual:** 60,654 bytes in 2073 gaps after entries, name pages, the header (0..0x1020) and the Shading27 record. Mostly small padding; a few hundred bytes of text-like data (for example `ATTR`/`IBUT` tags near 0x8489318, 5,512 bytes) are not classified yet.
- **P2.3b status:** the 142 MB region is located (99.9% covered). The four named records are only partly explained (see above). Follow-up: classify the 61 unmatched name records and the 5.5 KB `ATTR` block.
