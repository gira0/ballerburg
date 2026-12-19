#!/usr/bin/env bash
# Unpacks the Inno Setup payload of extracted/Setup.exe into extracted/installer/app (gitignored).
# It holds the DLLs that are not loose files on the ISO: d3d_Dll.dll, Schnelltransfer.dll, Vto.dll,
# aim.dll, mss32.dll, Geometry.dll. Setup.exe is only read, never run. Idempotent.
# Uses innoextract; if missing: apt-get (as root), else a network-less podman/docker container.
set -euo pipefail
cd "$(dirname "$0")/.."
SRC=extracted/Setup.exe
DST=extracted/installer
if [ -f "$DST/app/d3d_Dll.dll" ] && [ -f "$DST/app/Schnelltransfer.dll" ]; then
  echo "installer payload OK"; exit 0
fi
[ -f "$SRC" ] || { echo "$SRC missing, run ./setup.sh first" >&2; exit 1; }
mkdir -p "$DST"
if ! command -v innoextract >/dev/null && [ "$(id -u)" = 0 ] && command -v apt-get >/dev/null; then
  { apt-get update -qq && apt-get install -y -qq innoextract; } >/dev/null || true
fi
if command -v innoextract >/dev/null; then
  innoextract -s -d "$DST" "$SRC"
else
  ENGINE="$(command -v podman || command -v docker || true)"
  [ -n "$ENGINE" ] || { echo "need innoextract, podman or docker" >&2; exit 1; }
  printf '%s\n' 'FROM docker.io/library/debian:trixie' \
    'RUN apt-get update -qq && apt-get install -y -qq --no-install-recommends innoextract >/dev/null' \
    | "$ENGINE" build -q -t localhost/ballerburg-innoextract - >/dev/null
  "$ENGINE" run --rm --network=none --security-opt label=disable \
    -v "$PWD/extracted:/media:ro" -v "$PWD/$DST:/dst" \
    localhost/ballerburg-innoextract innoextract -s -d /dst /media/Setup.exe
fi
[ -f "$DST/app/d3d_Dll.dll" ] && [ -f "$DST/app/Schnelltransfer.dll" ] || { echo "payload incomplete" >&2; exit 1; }
echo "installer payload OK"
