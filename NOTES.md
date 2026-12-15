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
- **Caveats (unverified):** the stored method (F bit 31) is not seen in any entry; the XOR-0x35 reading comes from `FUN_10006fe8` only. About 60–100 bits are unused at the end of each stream (possibly encoder padding); the decoder does not need them. The directory names are still misaligned, so the signature scan (`find_entries`) is the reliable entry locator (see P2.2f).
- **Open (P2.2f only):** the directory walk breaks after about 30 records and its name ↔ entry pairing is shifted. The 74,831-byte text entry that was open here is solved in the P2.2g section below.

## Multi-block entry: the 74,831-byte text at 0x1020 (P2.2g; `tools_src/cpr_lz_chain.py`, `--selfcheck` passes on Main.cpr)
- **Header at Main.cpr 0x1020:** `u32 A=0x1244F` (74,831 = arc_Read size), `u32 B=0xC8C`, `u32 S=0x1A00`, `u32 F=1`, `u32 W=0x21121221`, bit stream from 0x1034. Byte match: `4f 24 01 00 8c 0c 00 00 00 1a 00 00 01 00 00 00 21 12 12 21`.
- **It is a chain of LZ blocks, not one block.** Block k starts at `s_k`, the bit stream is `data[s_k+20 : s_k+4+B]`, and the next block starts at `s_k + 4 + B`. Starts: 0x1020, 0x1CB0, 0x290C, 0x34EC, 0x4150, 0x4D3C, 0x59A8, 0x66B0, 0x723C, 0x7E08, 0x8A44, 0x9444.
- **Block sizes:** blocks 0 to 10 each decode to S = 0x1A00 (6,656) bytes; block 11 has S = 0x64F (1,615). Sum 11 × 0x1A00 + 0x64F = 0x1244F = A. Each block's `S`, `F` and `W` are valid (W is the same for every block), and each block's stream is consumed to within 54 bits of its end.
- **Later blocks have no reliable A.** The 4 bytes at a later block's start can be stream tail, not 0. So only block 0 carries A; the decoder checks the total against A.
- **Check:** `python3 -I tools_src/cpr_lz_chain.py --selfcheck extracted/Data/Main.cpr` prints `blocks=12 total=74831 (0x1244F) text-like=0.991`. The decoded output is German text (99.1% printable or latin-1 letters). It is written only to `extracted_out/` (gitignored), never committed.
- **Name:** the entry is identified by size and by the game's arc_Read request (0x1244F), not by directory name. The directory record for `Data\Plateaus\plateau.101` lists offset 0x1244F (see the P2.2 section), which matches this size. Unverified whether that record refers to this entry.
- **Consequence for P2.3:** the extractor needs two entry types: single-block entries (A, B, A, 1, W, stream) and chained entries (A, B, S, F, W, then blocks). Both use the same `decode_lz`. The block-chain rule was found by walking from 0x1020. A scan for `S=0x1A00, F=1` finds the same 12-block chain, and a full scan of Main.cpr for chained entries is still to do (part of P2.3).

## Clean-room boundary and licence (P8.0; decision, no analysis)
- Port code, tools and notes are MIT (`LICENSE`). The licence does not cover Ballerburg or its assets (Ascaron).
- The port loads assets at run time from the user's own copy of the game through our extractor. No original text, art, sound, video or extracted data is committed, shipped or shown in PR images.
- Ported logic is written from our own notes and golden vectors (P7.3), not by pasting decompiler output. Decompiled dumps stay local (`tools/`, `extracted_out/`).
