#!/usr/bin/env bash
# Paste into the cloud environment's "Setup script" (Environment settings), or run it once by hand.
# Pre-installs REA, JDK and Ghidra into ./tools (and p7zip for the ISO) so sessions start fast.
# The environment cache only keeps setup scripts that finish in ~5 minutes; if this one is too
# slow, nothing breaks: scripts/rea-call.py start (or the MCP server) installs on demand.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
command -v 7z >/dev/null || { apt-get install -y p7zip-full >/dev/null 2>&1 || true; }
./setup.sh --tools-only
