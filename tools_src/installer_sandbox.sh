#!/usr/bin/env bash
# Runs extracted/Setup.exe once in a throwaway container (no network, media read-only) and writes the
# resulting registry files, file hashes and process list to extracted_out/installer_run/ (P6.3g).
# Usage: tools_src/installer_sandbox.sh        needs podman or docker, downloads Debian packages once
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=extracted_out/installer_run
mkdir -p "$OUT"
ENGINE="$(command -v podman || command -v docker)"
"$ENGINE" build -q -t localhost/ballerburg-wine - >/dev/null <<'C'
FROM docker.io/library/debian:trixie
RUN dpkg --add-architecture i386 && apt-get update -qq && DEBIAN_FRONTEND=noninteractive apt-get install -y -qq --no-install-recommends wine wine32:i386 wine64 xvfb xauth innoextract binutils >/dev/null
C
"$ENGINE" run --rm -i --network=none --security-opt label=disable \
  -v "$PWD/extracted:/media:ro" -v "$PWD/$OUT:/out" localhost/ballerburg-wine bash -s <<'W'
set -u
export WINEPREFIX=/root/pfx WINEDEBUG=-all WINEDLLOVERRIDES='mscoree,mshtml='
D="$WINEPREFIX/drive_c/Ballerburg"
wine --version
Xvfb :99 -screen 0 1024x768x24 >/dev/null 2>&1 &
export DISPLAY=:99
timeout 180 wineboot -i >/dev/null 2>&1 </dev/null; echo "wineboot rc=$?"
wineserver -w
cd /media
wine Setup.exe /VERYSILENT /SUPPRESSMSGBOXES /NORESTART '/DIR=C:\Ballerburg' >/dev/null 2>&1 </dev/null &
P=$!
# Done when Setup exits, or when its uninstall log exists and the file count is stable for 20 s
# (Setup can stay open after installing). Hard limit 10 minutes.
state=timeout; last=-1; same=0
for _ in $(seq 300); do
  if ! kill -0 "$P" 2>/dev/null; then wait "$P"; state="exited rc=$?"; break; fi
  n=$(find "$D" -type f 2>/dev/null | wc -l)
  if [ -f "$D/unins000.dat" ] && [ "$n" = "$last" ]; then same=$((same+1)); else same=0; fi
  last=$n
  if [ "$same" -ge 10 ]; then state="still open after installing"; break; fi
  sleep 2
done
echo "setup: $state"
for p in /proc/[0-9]*; do tr '\0' ' ' < "$p/cmdline" 2>/dev/null; echo; done | grep -iE '\.(exe|tmp)' | grep -viE 'services|winedevice|explorer|plugplay|svchost|rpcss' | tee /out/processes.txt
wineserver -k; wineserver -w 2>/dev/null
cp "$WINEPREFIX/system.reg" "$WINEPREFIX/user.reg" /out/
# Shortcuts (Start Menu, desktop, startup) live outside C:\Ballerburg: copy every .lnk in the prefix with its path
# and list the UTF-16 strings of each (target, arguments, working dir).
mkdir -p /out/lnk
: > /out/lnk.txt
find "$WINEPREFIX/drive_c" -iname '*.lnk' -print0 | sort -z | while IFS= read -r -d '' f; do
  rel=${f#$WINEPREFIX/drive_c/}
  mkdir -p "/out/lnk/$(dirname "$rel")"; cp "$f" "/out/lnk/$rel"
  echo "== C:/$rel" >> /out/lnk.txt
  strings -el "$f" | grep -v '^\s*$' >> /out/lnk.txt
done
echo "lnk files: $(grep -c '^== ' /out/lnk.txt)"
(cd "$D" && find . -type f -print0 | sort -z | xargs -0 sha256sum) > /out/installed.sha256
echo "installed files: $(wc -l < /out/installed.sha256)"
W
echo "== registry"
grep -a -i -A4 'ascaron' "$OUT/system.reg" "$OUT/user.reg" | sed "s#$OUT/##"
echo "== Run keys"
grep -a -i -A6 'CurrentVersion\\\\Run' "$OUT/system.reg" "$OUT/user.reg" | sed "s#$OUT/##" || true
