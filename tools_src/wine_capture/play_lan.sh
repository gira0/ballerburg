#!/usr/bin/env bash
# Runs inside the capture container: a two-human LAN match on loopback that one person plays over VNC (issue 334).
# Host = the game started with /server (traced, 0xc4 and round-end breakpoints), client = /ip:127.0.0.1.
#   play_lan.sh <run_id> <host_display> <client_display> <wall_s>
# Each display is served on its own unix socket: /out/<run_id>/vnc_host.sock and vnc_client.sock.
# The person clicks Start on the host window. Stop with: touch /out/<run_id>/stop
set -u
export WINEDLLOVERRIDES='mscoree,mshtml=' LIBGL_ALWAYS_SOFTWARE=1 LP_NUM_THREADS=2 WINEDEBUG=-all
RUN=$1; HD=$2; CD=$3; WALL=$4
O=/out/$RUN; mkdir -p "$O"
HP=/root/lan_${RUN}_h; CP=/root/lan_${RUN}_c
XH=; XC=
cleanup() {
  WINEPREFIX=$HP wineserver -k 2>/dev/null; WINEPREFIX=$CP wineserver -k 2>/dev/null
  sleep 1; x11vnc -display ":$HD" -R quit >/dev/null 2>&1; x11vnc -display ":$CD" -R quit >/dev/null 2>&1
  [ -n "$XH" ] && kill "$XH" 2>/dev/null; [ -n "$XC" ] && kill "$XC" 2>/dev/null
  rm -rf -- "${HP:?}" "${CP:?}"
}
trap cleanup EXIT
fail() { echo "[$RUN] FAIL: $1"; exit 1; }
wait_x() { for _ in $(seq 100); do DISPLAY=:$1 xdpyinfo >/dev/null 2>&1 && return 0; sleep 0.1; done; fail "no X on :$1"; }
mine() { tr '\0' '\n' < "/proc/$1/environ" 2>/dev/null | grep -qx "WINEPREFIX=$WINEPREFIX"; }
pid_of() { local p; for p in $(ps ax -o pid,args | awk -v n="$1" 'tolower($2)==n{print $1}'); do mine "$p" && { echo "$p"; return; }; done; }

rm -rf -- "$HP" "$CP"
cp -a --reflink=auto /root/base "$HP"; cp -a --reflink=auto /root/base "$CP"
setsid Xvfb ":$HD" -screen 0 800x600x24 +extension GLX >/dev/null 2>&1 & XH=$!
setsid Xvfb ":$CD" -screen 0 800x600x24 +extension GLX >/dev/null 2>&1 & XC=$!
wait_x "$HD"; wait_x "$CD"
x11vnc -display ":$HD" -unixsock "$O/vnc_host.sock" -nopw -forever -shared -noxdamage -q -bg -o "$O/x11vnc_host.log"
x11vnc -display ":$CD" -unixsock "$O/vnc_client.sock" -nopw -forever -shared -noxdamage -q -bg -o "$O/x11vnc_client.log"

# host first (it listens), then the client connects to loopback
(cd "$HP/drive_c/Ballerburg" && WINEPREFIX=$HP DISPLAY=:$HD setsid wine Ballerburg.exe /server >/dev/null 2>&1 </dev/null &)
sleep 40
(cd "$CP/drive_c/Ballerburg" && WINEPREFIX=$CP DISPLAY=:$CD setsid wine Ballerburg.exe '/ip:127.0.0.1' >/dev/null 2>&1 </dev/null &)
sleep 40
DISPLAY=:$HD import -window root "$O/host_setup.png"
DISPLAY=:$CD import -window root "$O/client_setup.png"

WINEPREFIX=$HP; PID=$(pid_of ballerburg.exe); [ -n "$PID" ] || fail "no host game process"
export TRACE_OUT=$O/trace.jsonl TRACE_SECONDS=100000 TRACE_SEED=- TRACE_WATCH=- TRACE_BREAK=0x481a00,0x408620 TRACE_HITS=400 TRACE_BUCKET_S=0
timeout -s INT -k 10 "$WALL" gdb -q -nx -batch -ex "source /tool/gdb_trace.py" -p "$PID" >"$O/gdb.log" 2>&1 & G=$!
for _ in $(seq 300); do grep -q '"ev": "armed"' "$O/trace.jsonl" 2>/dev/null && break; kill -0 $G 2>/dev/null || fail "gdb ended early"; sleep 0.1; done
touch "$O/ready"
for _ in $(seq "$WALL"); do [ -e "$O/stop" ] && break; kill -0 $G 2>/dev/null || break; sleep 1; done
rm -f "$O/ready"
DISPLAY=:$HD import -window root "$O/end_host.png" 2>/dev/null
DISPLAY=:$CD import -window root "$O/end_client.png" 2>/dev/null
echo "[$RUN] done, events=$(wc -l < "$O/trace.jsonl")"
