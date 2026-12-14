#!/usr/bin/env bash
# Sets up REA + Ghidra + JDK 25 under ./tools and fetches the game files.
# Usage: ./setup.sh [--tools-only] [path-to-ISO]   (default ISO: download from the private release)
# Idempotent: does nothing for parts that already exist. The MCP server is started by
# scripts/rea-mcp.sh from the committed .mcp.json, so no restart-time generation is needed.
set -euo pipefail
cd "$(dirname "$0")"
TOOLS_ONLY=0
if [ "${1:-}" = "--tools-only" ]; then TOOLS_ONLY=1; shift; fi
mkdir -p tools

# 1. REA (needs Node >= 20)
if [ ! -x tools/rea/node_modules/.bin/rea ]; then
  mkdir -p tools/rea
  (cd tools/rea && npm init -y >/dev/null && npm install rea-agents@7.1.0)
fi

# 2. JDK 25 (Temurin, linux x64)
if [ ! -x tools/jdk/bin/java ]; then
  mkdir -p tools/jdk
  curl -fL "https://api.adoptium.net/v3/binary/latest/25/ga/linux/x64/jdk/hotspot/normal/eclipse" \
    | tar -xz -C tools/jdk --strip-components=1
fi

# 3. Ghidra 12.2
if [ ! -d tools/ghidra/Ghidra ]; then
  curl -fL -o tools/ghidra.zip \
    "https://github.com/NationalSecurityAgency/ghidra/releases/download/Ghidra_12.2_build/ghidra_12.2_PUBLIC_20261016.zip"
  unzip -q tools/ghidra.zip -d tools
  mv tools/ghidra_12.2_PUBLIC tools/ghidra
  rm -f tools/ghidra.zip
fi

[ "$TOOLS_ONLY" = 1 ] && { echo "tools OK"; exit 0; }

# 4. Game files (not in git): ISO from private release, then extract
ISO="${1:-ballerburg/ASCARON_BALLERBURG_2001_1.00.ISO}"
if [ ! -f "$ISO" ]; then
  mkdir -p ballerburg
  gh release download game-media -R gira0/ballerburg -D ballerburg --pattern '*.ISO'
fi
if [ ! -d extracted/exe ]; then
  command -v 7z >/dev/null || { echo "7z missing (apt-get install -y p7zip-full)" >&2; exit 1; }
  mkdir -p extracted
  7z x -y -oextracted -- "$ISO" >/dev/null
fi

echo "OK. REA is started from .mcp.json via scripts/rea-mcp.sh."
