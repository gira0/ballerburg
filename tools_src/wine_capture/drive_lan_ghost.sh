#!/usr/bin/env bash
# Runs inside the capture container: a LAN match of two humans and one computer in which one human gives up (P6.5c).
# Three sides keep the round running, so the loser's screen can be read. Both peers are traced:
# /out/<run_id>/host/trace.jsonl and /out/<run_id>/client/trace.jsonl.
#   drive_lan_ghost.sh <run_id> <host_display> <client_display> <host|client: who gives up>
# Menu steps are normal clicks and keys; no game memory is written.
set -u
export WINEDLLOVERRIDES='mscoree,mshtml=' LIBGL_ALWAYS_SOFTWARE=1 LP_NUM_THREADS=2 WINEDEBUG=-all
RUN=$1; HD=$2; CD=$3; WHO=$4; WALL=300; O=/out/$RUN; mkdir -p "$O/host" "$O/client"
HP=/root/lan_${RUN}_h; CP=/root/lan_${RUN}_c; XH=; XC=
cleanup() { WINEPREFIX=$HP wineserver -k 2>/dev/null; WINEPREFIX=$CP wineserver -k 2>/dev/null; sleep 1; [ -n "$XH" ] && kill "$XH" 2>/dev/null; [ -n "$XC" ] && kill "$XC" 2>/dev/null; rm -rf -- "${HP:?}" "${CP:?}"; }
trap cleanup EXIT
mine() { tr '\0' '\n' < "/proc/$1/environ" 2>/dev/null | grep -qx "WINEPREFIX=$WINEPREFIX"; }
pid_of() { local p; for p in $(ps ax -o pid,args | awk -v n="$1" 'tolower($2)==n{print $1}'); do mine "$p" && { echo "$p"; return; }; done; }
case $WHO in host) GD=$HD; G=host;; client) GD=$CD; G=client;; *) echo "who: host or client"; exit 1;; esac
click() { DISPLAY=:$1 xdotool mousemove "$2" "$3"; sleep 0.2; DISPLAY=:$1 xdotool mousedown 1; sleep 0.15; DISPLAY=:$1 xdotool mouseup 1; sleep 1.5; }
key() { DISPLAY=:$1 xdotool keydown "$2"; sleep 0.3; DISPLAY=:$1 xdotool keyup "$2"; sleep 1.5; }
shot() { DISPLAY=:$HD import -window root "$O/host_$1.png"; DISPLAY=:$CD import -window root "$O/client_$1.png"; }
cp -a --reflink=auto /root/base "$HP"; cp -a --reflink=auto /root/base "$CP"
setsid Xvfb ":$HD" -screen 0 800x600x24 +extension GLX >/dev/null 2>&1 & XH=$!
setsid Xvfb ":$CD" -screen 0 800x600x24 +extension GLX >/dev/null 2>&1 & XC=$!
sleep 2
(cd "$HP/drive_c/Ballerburg" && WINEPREFIX=$HP DISPLAY=:$HD setsid wine Ballerburg.exe /server >/dev/null 2>&1 </dev/null &)
sleep 30
(cd "$CP/drive_c/Ballerburg" && WINEPREFIX=$CP DISPLAY=:$CD setsid wine Ballerburg.exe '/ip:127.0.0.1' >/dev/null 2>&1 </dev/null &)
sleep 30
click "$HD" 312 142; click "$HD" 245 194         # third row: open the list, pick "CPU-Stufe 1"
T=abs:0x2378c54:4
B="0x417466@$T,0x417466@abs:0x239b377:1,0x41744c@abs:0x239b377:1,0x498cc0@$T,0x486f70@abs:0x2191ee0:4,0x486f30@abs:0x2191ee0:4,0x4174b0@$T"
export TRACE_SECONDS=100000 TRACE_SEED=- TRACE_WATCH=0x239b377:1:w,0x2191ee0:4:w TRACE_BREAK="$B" TRACE_HITS=300 TRACE_STATE_S=5
for w in host client; do
  [ $w = host ] && WINEPREFIX=$HP || WINEPREFIX=$CP; PID=$(pid_of ballerburg.exe); echo "$w pid $PID"
  TRACE_OUT=$O/$w/trace.jsonl timeout -s INT -k 10 "$WALL" gdb -q -nx -batch -ex "source /tool/gdb_trace.py" -p "$PID" >"$O/$w/gdb.log" 2>&1 &
done
for _ in $(seq 300); do [ "$(cat "$O"/*/trace.jsonl 2>/dev/null | grep -c '"ev": "armed"')" = 2 ] && break; sleep 0.1; done
click "$CD" 711 537; click "$HD" 711 537             # Bereit in both windows
shot setup
click "$HD" 582 537; sleep 25                        # Start
shot started
key "$GD" Escape; shot menu
click "$GD" 60 412; sleep 10; shot lost              # Aufgeben
click "$GD" 400 300; sleep 4; shot left1             # ghost mode: left click = next castle
click "$GD" 400 300; sleep 4; shot left2
key "$GD" Page_Down; sleep 3; shot pgdn
key "$GD" Page_Up; sleep 3; shot pgup
key "$GD" Escape; sleep 3; shot esc
sleep 20; shot later
wc -l "$O"/*/trace.jsonl
