#!/usr/bin/env bash
# Runs inside the capture container: a two-human LAN match on loopback that ends by "Aufgeben", without a person (P4.13c).
# Both peers are traced: /out/<run_id>/host/trace.jsonl and /out/<run_id>/client/trace.jsonl.
#   drive_lan_giveup.sh <run_id> <host_display> <client_display> <host|client: who gives up> <action|schnell|taktik|strategie|frei>
# Host = the game started with /server, client = /ip:127.0.0.1. Menu steps are normal clicks; no game memory is written.
set -u
export WINEDLLOVERRIDES='mscoree,mshtml=' LIBGL_ALWAYS_SOFTWARE=1 LP_NUM_THREADS=2 WINEDEBUG=-all
RUN=$1; HD=$2; CD=$3; WHO=$4; MODE=$5; WALL=240; O=/out/$RUN; mkdir -p "$O/host" "$O/client"
HP=/root/lan_${RUN}_h; CP=/root/lan_${RUN}_c; XH=; XC=
cleanup() { WINEPREFIX=$HP wineserver -k 2>/dev/null; WINEPREFIX=$CP wineserver -k 2>/dev/null; sleep 1; [ -n "$XH" ] && kill "$XH" 2>/dev/null; [ -n "$XC" ] && kill "$XC" 2>/dev/null; rm -rf -- "${HP:?}" "${CP:?}"; }
trap cleanup EXIT
mine() { tr '\0' '\n' < "/proc/$1/environ" 2>/dev/null | grep -qx "WINEPREFIX=$WINEPREFIX"; }
pid_of() { local p; for p in $(ps ax -o pid,args | awk -v n="$1" 'tolower($2)==n{print $1}'); do mine "$p" && { echo "$p"; return; }; done; }
case $MODE in action) TAB=101;; schnell) TAB=250;; taktik) TAB=399;; strategie) TAB=548;; frei) TAB=697;; *) echo "unknown mode"; exit 1;; esac
case $WHO in host) GD=$HD;; client) GD=$CD;; *) echo "who: host or client"; exit 1;; esac
click() { DISPLAY=:$1 xdotool mousemove "$2" "$3"; sleep 0.2; DISPLAY=:$1 xdotool mousedown 1; sleep 0.15; DISPLAY=:$1 xdotool mouseup 1; sleep 1.5; }
shot() { DISPLAY=:$HD import -window root "$O/host_$1.png"; DISPLAY=:$CD import -window root "$O/client_$1.png"; }
cp -a --reflink=auto /root/base "$HP"; cp -a --reflink=auto /root/base "$CP"
setsid Xvfb ":$HD" -screen 0 800x600x24 +extension GLX >/dev/null 2>&1 & XH=$!
setsid Xvfb ":$CD" -screen 0 800x600x24 +extension GLX >/dev/null 2>&1 & XC=$!
sleep 2
(cd "$HP/drive_c/Ballerburg" && WINEPREFIX=$HP DISPLAY=:$HD setsid wine Ballerburg.exe /server >/dev/null 2>&1 </dev/null &)
sleep 25
(cd "$CP/drive_c/Ballerburg" && WINEPREFIX=$CP DISPLAY=:$CD setsid wine Ballerburg.exe '/ip:127.0.0.1' >/dev/null 2>&1 </dev/null &)
sleep 25
T=abs:0x2378c54:4
B="0x4386c0@$T"
for f in 0x2380a1c 0x2382028 0x2383634 0x2384c40; do B="$B,0x4386c0@abs:$f:2,0x481a00@abs:$f:2,0x408620@abs:$f:2"; done
B="$B,0x481a00@$T,0x481a00@abs:0x2378c6c:16,0x408620@$T,0x4070c0@$T"
for a in 0x41657e 0x416a30 0x416b4b 0x416ef3 0x4170c5 0x417255 0x417566 0x41757e 0x416dfb 0x417082 0x417347 0x41741d 0x4186af 0x41870b 0x418780 0x408868 0x42a457; do B="$B,$a@$T"; done
export TRACE_SECONDS=100000 TRACE_SEED=- TRACE_WATCH=0x2380a1d:1:w,0x2382029:1:w,0x2383635:1:w,0x2384c41:1:w TRACE_BREAK="$B" TRACE_HITS=3000 TRACE_STATE_S=5
for w in host client; do
  [ $w = host ] && WINEPREFIX=$HP || WINEPREFIX=$CP; PID=$(pid_of ballerburg.exe); echo "$w pid $PID"
  TRACE_OUT=$O/$w/trace.jsonl timeout -s INT -k 10 "$WALL" gdb -q -nx -batch -ex "source /tool/gdb_trace.py" -p "$PID" >"$O/$w/gdb.log" 2>&1 &
done
for _ in $(seq 300); do [ "$(cat "$O"/*/trace.jsonl 2>/dev/null | grep -c '"ev": "armed"')" = 2 ] && break; sleep 0.1; done
click "$HD" "$TAB" 208; click "$HD" "$TAB" 208       # mode tab (the first click after the start can get lost)
click "$CD" 711 537; click "$HD" 711 537             # Bereit in both windows
shot setup
click "$HD" 582 537; sleep 20                        # Start
DISPLAY=:$GD xdotool key Escape; sleep 1.5; shot menu
click "$GD" 60 412; sleep 6; shot end                # Aufgeben
wc -l "$O"/*/trace.jsonl
