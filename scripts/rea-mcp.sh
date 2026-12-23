#!/usr/bin/env bash
# Starts the REA MCP server for this repo. Installs REA/JDK/Ghidra into ./tools first if they
# are missing or the JDK is too old (the MCP server must exist at session start; there is no restart after setup).
# All install output goes to stderr: stdout is the MCP channel.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REA="$ROOT/tools/rea/node_modules/.bin/rea"
if [ ! -x "$REA" ] || ! "$ROOT/scripts/jdk-ok.sh" "$ROOT/tools/jdk" || [ ! -d "$ROOT/tools/ghidra/Ghidra" ]; then
  # Auto-install only in the cloud (or when asked): locally the user has their own REA install.
  if [ -z "${CLAUDE_CODE_REMOTE:-}" ] && [ -z "${REA_AUTO_INSTALL:-}" ]; then
    echo "REA tools missing in $ROOT/tools (or JDK older than 25); run ./setup.sh --tools-only or set REA_AUTO_INSTALL=1" >&2
    exit 1
  fi
  mkdir -p "$ROOT/tools"
  exec 9>"$ROOT/tools/.setup.lock"
  flock 9   # the SessionStart hook may run setup.sh concurrently
  "$ROOT/setup.sh" --tools-only >&2
  exec 9>&-
fi
export GHIDRA_INSTALL_DIR="$ROOT/tools/ghidra"
export JAVA_HOME="$ROOT/tools/jdk"
exec node "$REA" mcp
