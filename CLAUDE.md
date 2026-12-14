# Ballerburg port project

Goal: reverse-engineer the 2001 Ascaron PC game Ballerburg (32-bit x86 MFC/C++ PE, not packed) and port it to modern hardware / web browser.

- Setup is automatic: the committed `.mcp.json` starts the `rea` MCP server via `scripts/rea-mcp.sh` (installs REA, JDK 25, Ghidra 12.2 into ./tools on first start), and `./setup.sh` (idempotent) downloads the ISO from the private release `game-media` and extracts it to ./extracted. Locally approve the project `rea` server, or decline it if a user-level `rea` already exists.
- Game media (`ballerburg/`, `extracted/`) is copyrighted: never commit or publish it.
- Main targets: `extracted/exe/Ballerburg.exe` (+ near-twin `Spawn.exe`), `extracted/CBS.exe`. Data files in `extracted/Data` (152 MB, format unknown).
- Findings so far: see NOTES.md.

# Session continuation
@CONTINUE.md
