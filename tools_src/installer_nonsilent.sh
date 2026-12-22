#!/usr/bin/env bash
# Runs extracted/Setup.exe NON-silently once in a throwaway container (no network, media read-only), presses
# through the wizard on a virtual screen and logs every new Windows process (P6.3k).
# Output (gitignored, never commit: the screenshots show original art): extracted_out/nonsilent/
# Usage: tools_src/installer_nonsilent.sh     needs podman, extracted/ and the image of installer_sandbox.sh
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=extracted_out/nonsilent
mkdir -p "$OUT"
podman build -q -t localhost/ballerburg-wine-gui - >/dev/null <<'C'
FROM localhost/ballerburg-wine
RUN apt-get update -qq && DEBIAN_FRONTEND=noninteractive apt-get install -y -qq --no-install-recommends xdotool x11-utils imagemagick procps >/dev/null
C
podman run --rm -i --init --network=none --security-opt label=disable \
  -v "$PWD/extracted:/media:ro" -v "$PWD/$OUT:/out" localhost/ballerburg-wine-gui bash -s <<'W'
set -u
export WINEPREFIX=/root/pfx WINEDEBUG=-all WINEDLLOVERRIDES='mscoree,mshtml=' DISPLAY=:99
Xvfb :99 -screen 0 1024x768x24 >/dev/null 2>&1 &
sleep 2; timeout 180 wineboot -i >/dev/null 2>&1 </dev/null; wineserver -w
( declare -A seen; while :; do for p in /proc/[0-9]*; do c=$(tr '\0' ' ' < $p/cmdline 2>/dev/null); case "$c" in *.[eE][xX][eE]*|*.tmp*)
  k="${p#/proc/}|$c"; [ -z "${seen[$k]:-}" ] && { seen[$k]=1; echo "$k"; };; esac; done; sleep 0.2; done ) > /out/procs.log 2>/dev/null &
cd /media; wine Setup.exe >/dev/null 2>&1 </dev/null &
# page NAME SECONDS: log the visible window titles, take a screenshot, press Return, wait
page() { echo "== $1: $(for w in $(xdotool search --onlyvisible --name . 2>/dev/null); do xdotool getwindowname $w; done | tr '\n' '|')"
  import -window root "/out/$1.png"; }
press() { xdotool key Return; sleep "$1"; }
sleep 45
page welcome;    press 4
page folder;     press 4
page startmenu;  press 4
page ready;      press 120
page preset;     xdotool mousemove 384 415 click 1; sleep 20   # "Standard" button of BallerburgSetup.exe
page finish;     press 15                                      # "Fertigstellen", Readme box left ticked
page afterwards; press 10                                      # OK on the Readme error
page end
echo "== processes"; grep -vE 'system32|wine Setup' /out/procs.log
echo "== shortcuts"; find "$WINEPREFIX/drive_c" -iname '*.lnk' | sed "s#$WINEPREFIX/drive_c/##" | sort
W
