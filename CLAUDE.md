# Ballerburg port project

Goal: reverse-engineer the 2001 Ascaron PC game Ballerburg (32-bit x86 MFC/C++ PE, not packed) and port it to modern hardware / web browser.

- Run `./setup.sh` once (installs REA, JDK 25, Ghidra 12.2 into ./tools, downloads the ISO from the private release `game-media`, extracts to ./extracted). Then restart so the generated `.mcp.json` loads the `rea` MCP server.
- Game media (`ballerburg/`, `extracted/`) is copyrighted: never commit or publish it.
- Main targets: `extracted/exe/Ballerburg.exe` (+ near-twin `Spawn.exe`), `extracted/CBS.exe`. Data files in `extracted/Data` (152 MB, format unknown).
- Findings so far: see NOTES.md.

# Session continuation
@CONTINUE.md
