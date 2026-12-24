#!/usr/bin/env bash
# P1.14fca: trace the game from process start. Runs inside the capture container:
#   podman exec -e START_BREAK=0x4d07bd NAME bash /tool/start_trace.sh RUN DISPLAY SECONDS
# gdb attaches as soon as the EXE is mapped, before its entry code has run far; intro videos are skipped with Escape.
set -u
export WINEDLLOVERRIDES='mscoree,mshtml=' LIBGL_ALWAYS_SOFTWARE=1 LP_NUM_THREADS=2 WINEDEBUG=-all
RUN=$1; export DISPLAY=:$2; SECS=$3; O=/out/$RUN; mkdir -p "$O"; export WINEPREFIX=/root/run_$RUN
rm -rf -- "/root/run_${RUN:?}"; cp -a --reflink=auto /root/base "$WINEPREFIX"
setsid Xvfb "$DISPLAY" -screen 0 800x600x24 +extension GLX >/dev/null 2>&1 & XP=$!
cleanup() { wineserver -k; wineserver -w; kill "$XP" 2>/dev/null; rm -rf -- "/root/run_${RUN:?}"; }
trap cleanup EXIT
sleep 2; wine wineboot >/dev/null 2>&1
cd "$WINEPREFIX/drive_c/Ballerburg" || exit 1
setsid wine Ballerburg.exe >/dev/null 2>&1 </dev/null &
mine() { tr '\0' '\n' < "/proc/$1/environ" 2>/dev/null | grep -qx "WINEPREFIX=$WINEPREFIX"; }
PID=
for _ in $(seq 2000); do
  for p in /proc/[0-9]*; do p=${p#/proc/}
    grep -qi 'Ballerburg\.exe' "/proc/$p/maps" 2>/dev/null && mine "$p" && { PID=$p; break 2; }
  done; sleep 0.01
done
[ -n "$PID" ] || { echo "no game process"; exit 1; }
export TRACE_OUT=$O/start.jsonl
timeout -s INT -k 10 "$SECS" gdb -q -nx -batch -ex "source /tool/gdb_start.py" -p "$PID" >"$O/gdb.log" 2>&1 & G=$!
while kill -0 $G 2>/dev/null; do
  sleep 1; w=$(xdotool search --onlyvisible --name 'Bink Video' 2>/dev/null | head -1)
  [ -n "$w" ] && { xdotool windowfocus "$w" 2>/dev/null; xdotool key Escape; }
done
import -window root "$O/end.png"; echo "[$RUN] $(wc -l < "$O/start.jsonl") events"
