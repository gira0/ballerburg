#!/usr/bin/env bash
# Two human players (S01, P7.1b). Runs inside the capture container, started by wine_capture.py lan.
# Host = the game started with /server, client = /ip:127.0.0.1, both Wine instances on loopback (no network device).
# gdb traces the host instance only (the same tracer as drive.sh). Output goes to /out/<run_id>, outside the repo.
#   drive_lan.sh <run_id> <host_display> <client_display> <game_seconds> <wall_cap_s> <fire 0|1> <wind_strength> <wind_change>
# The menu inputs are the normal ones: the Freies Spiel tab is preselected on the multiplayer screen, the wind
# arrows are clicked, Start is clicked. Nothing is written to game memory.
set -u
export WINEDLLOVERRIDES='mscoree,mshtml=' LIBGL_ALWAYS_SOFTWARE=1 LP_NUM_THREADS=2 WINEDEBUG=-all
RUN=$1; HD=$2; CD=$3; SECS=$4; CAP=$5; FIRE=$6; WS=$7; WC=$8
O=/out/$RUN; mkdir -p "$O"
HP=/root/lan_${RUN}_h; CP=/root/lan_${RUN}_c
XH=; XC=
cleanup() {
  WINEPREFIX=$HP wineserver -k 2>/dev/null; WINEPREFIX=$CP wineserver -k 2>/dev/null
  sleep 1; [ -n "$XH" ] && kill "$XH" 2>/dev/null; [ -n "$XC" ] && kill "$XC" 2>/dev/null
  rm -rf -- "${HP:?}" "${CP:?}"
}
trap cleanup EXIT
fail() { echo "[$RUN] FAIL: $1"; DISPLAY=:$HD import -window root "$O/fail.png" 2>/dev/null; exit 1; }
wait_x() { for _ in $(seq 100); do DISPLAY=:$1 xdpyinfo >/dev/null 2>&1 && return 0; sleep 0.1; done; fail "no X on :$1"; }
click() { DISPLAY=:$1 xdotool mousemove "$2" "$3"; sleep 0.15; DISPLAY=:$1 xdotool mousedown 1; sleep 0.1; DISPLAY=:$1 xdotool mouseup 1; sleep 0.4; }
mine() { tr '\0' '\n' < "/proc/$1/environ" 2>/dev/null | grep -qx "WINEPREFIX=$WINEPREFIX"; }
pid_of() { local p; for p in $(ps ax -o pid,args | awk -v n="$1" 'tolower($2)==n{print $1}'); do mine "$p" && { echo "$p"; return; }; done; }

rm -rf -- "$HP" "$CP"
cp -a --reflink=auto /root/base "$HP"; cp -a --reflink=auto /root/base "$CP"
setsid Xvfb ":$HD" -screen 0 800x600x24 +extension GLX >/dev/null 2>&1 & XH=$!
setsid Xvfb ":$CD" -screen 0 800x600x24 +extension GLX >/dev/null 2>&1 & XC=$!
wait_x "$HD"; wait_x "$CD"

# host first (it listens), then the client connects to loopback
(cd "$HP/drive_c/Ballerburg" && WINEPREFIX=$HP DISPLAY=:$HD setsid wine Ballerburg.exe /server >/dev/null 2>&1 </dev/null &)
sleep 40
(cd "$CP/drive_c/Ballerburg" && WINEPREFIX=$CP DISPLAY=:$CD setsid wine Ballerburg.exe '/ip:127.0.0.1' >/dev/null 2>&1 </dev/null &)
sleep 40
DISPLAY=:$HD import -window root "$O/host_setup.png"
DISPLAY=:$CD import -window root "$O/client_setup.png"

# wind settings of the Freies Spiel tab (Windstaerke plus arrow, Windaenderung plus arrow)
for _ in $(seq "$WS"); do click "$HD" 590 237; done
for _ in $(seq "$WC"); do click "$HD" 590 261; done
DISPLAY=:$HD import -window root "$O/host_wind.png"

WINEPREFIX=$HP; PID=$(pid_of ballerburg.exe); [ -n "$PID" ] || fail "no host game process"
export TRACE_OUT=$O/trace.jsonl TRACE_SECONDS=$SECS TRACE_SEED=- TRACE_WATCH=- TRACE_BREAK=- TRACE_HITS=50
timeout -s INT -k 10 "$CAP" gdb -q -nx -batch -ex "source /tool/gdb_trace.py" -p "$PID" >"$O/gdb.log" 2>&1 & G=$!
for _ in $(seq 300); do grep -q '"ev": "armed"' "$O/trace.jsonl" 2>/dev/null && break; kill -0 $G 2>/dev/null || fail "gdb ended early"; sleep 0.1; done

click "$HD" 582 537          # Start (host only)
n=0
while kill -0 $G 2>/dev/null; do
  sleep 1; n=$((n+1))
  if [ "$FIRE" = 1 ] && [ $((n % 5)) = 0 ]; then
    # both windows get the same keys; only the side whose turn it is acts on them
    k=$(echo Up Right Down Down Left Up Up Right | cut -d' ' -f$(( (n/5) % 8 + 1 )))
    for d in "$HD" "$CD"; do DISPLAY=:$d xdotool keydown "$k"; done; sleep 0.4
    for d in "$HD" "$CD"; do DISPLAY=:$d xdotool keyup "$k"; DISPLAY=:$d xdotool keydown space; done; sleep 0.1
    for d in "$HD" "$CD"; do DISPLAY=:$d xdotool keyup space; done
  fi
  [ $((n % 30)) = 5 ] && DISPLAY=:$HD import -window root "$O/t$(printf %04d $n).png"
done
DISPLAY=:$HD import -window root "$O/end_host.png"
DISPLAY=:$CD import -window root "$O/end_client.png"
echo "[$RUN] done, events=$(wc -l < "$O/trace.jsonl")"
