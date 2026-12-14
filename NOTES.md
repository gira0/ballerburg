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
