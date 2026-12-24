#!/usr/bin/env bash
# Runs inside the capture container: one traced match that a person plays over VNC (issue 334).
#   play.sh <run_id> <display> <cpu_level 1-10> <mode action|schnell|taktik|strategie|frei> <wall_s> [break_addr,...]
# The game screen is served on the unix socket /out/<run_id>/vnc.sock (x11vnc); the host connects with socat.
# PLAY_WATCH (addr:len:w,... at most 4) and PLAY_HITS in the environment set watchpoints and the hit cap (P7.6).
# Traces go to /out/<run_id>/trace.jsonl. Stop early with: touch /out/<run_id>/stop
set -u
export WINEDLLOVERRIDES='mscoree,mshtml=' LIBGL_ALWAYS_SOFTWARE=1 LP_NUM_THREADS=2 WINEDEBUG=-all

RUN=$1; export DISPLAY=:$2; LEVEL=$3; MODE=$4; WALL=$5; BREAK=${6:-0x481a00,0x408620}
O=/out/$RUN; mkdir -p "$O"; export WINEPREFIX=/root/run_$RUN
rm -rf -- "/root/run_${RUN:?}"; cp -a --reflink=auto /root/base "$WINEPREFIX"
wait_x() { for _ in $(seq 100); do xdpyinfo >/dev/null 2>&1 && return 0; sleep 0.1; done; echo "no X server"; exit 1; }
setsid Xvfb $DISPLAY -screen 0 800x600x24 +extension GLX >/dev/null 2>&1 & XP=$!; wait_x
cleanup() { wineserver -k; wineserver -w; x11vnc -display "$DISPLAY" -R quit >/dev/null 2>&1; kill $XP 2>/dev/null; rm -rf -- "/root/run_${RUN:?}"; }
trap cleanup EXIT
cd "$WINEPREFIX/drive_c/Ballerburg"; setsid wine Ballerburg.exe >/dev/null 2>&1 </dev/null &

mine() { tr '\0' '\n' < "/proc/$1/environ" 2>/dev/null | grep -qx "WINEPREFIX=$WINEPREFIX"; }
pid_of() { local p; for p in $(ps ax -o pid,args | awk -v n="$1" 'tolower($2)==n{print $1}'); do mine "$p" && { echo "$p"; return; }; done; }
colours() { import -window root png:- | identify -format '%k' -; }
frame() { import -window root rgb:- | md5sum; }
fail() { echo "[$RUN] FAIL: $1"; import -window root "$O/fail.png"; exit 1; }

video=0; ok=0
for _ in $(seq 200); do
  xdotool search --onlyvisible --name '^SGL$' >/dev/null 2>&1 && fail "game error dialog"
  if [ -n "$(pid_of binkplay)" ]; then
    video=1; ok=0; w=$(xdotool search --onlyvisible --name 'Bink Video' 2>/dev/null | head -1)
    [ -n "$w" ] && { xdotool windowfocus "$w" 2>/dev/null; xdotool key Escape; }
  elif [ $video = 1 ]; then [ "$(colours)" -gt 20000 ] && ok=$((ok+1)) || ok=0; [ $ok -ge 3 ] && break; fi
  sleep 0.3
done
[ $ok -ge 3 ] || fail "menu not reached"

act() {  # one input, then wait until the screen changed and settled (same as drive.sh)
  local b n p= s=0 c=0 v=${1#*:}; b=$(frame)
  case $1 in
    c:*) xdotool mousemove "${v%,*}" "${v#*,}"; sleep 0.15; xdotool mousedown 1; sleep 0.1; xdotool mouseup 1;;
    t:*) xdotool type --delay 120 "$v";;
  esac
  for _ in $(seq 60); do
    n=$(frame); [ "$n" != "$b" ] && c=1; [ "$n" = "$p" ] && s=$((s+1)) || s=0; p=$n
    [ $c = 1 ] && [ $s -ge 3 ] && return 0; sleep 0.1
  done
  [ "${2:-}" = opt ] || fail "no reaction to $1"
}

act c:400,300; act t:Test; act c:399,363          # new player (both paths)
act c:399,281; act c:582,490                      # Szenario -> Freies Spiel
act c:754,170; act c:694,207                      # plateau "Wald 1"
act c:617,88;  act c:572,125                      # queen of player 1: "Wald"
act c:617,115; act c:572,152                      # queen of player 2: "Wald"
act c:312,115                                     # CPU level list: frei, 1..10; five rows visible
k=$(( LEVEL < 6 ? LEVEL : 6 )); for _ in $(seq $k); do act c:312,198 opt; done
act c:245,$(( 137 + 15*(LEVEL-k) )) opt
case $MODE in                                     # game mode tab row (y 208)
  action) ;; schnell) act c:250,208;; taktik) act c:399,208;; strategie) act c:548,208;; frei) act c:697,208;;
  *) fail "unknown mode $MODE";;
esac
import -window root "$O/setup.png"

# the tracer is armed before the match starts, then the human takes over the mouse
PID=$(pid_of ballerburg.exe); [ -n "$PID" ] || fail "no game process"
export TRACE_OUT=$O/trace.jsonl TRACE_SECONDS=100000 TRACE_SEED=- TRACE_WATCH=${PLAY_WATCH:--} TRACE_BREAK=$BREAK TRACE_HITS=${PLAY_HITS:-400} TRACE_BUCKET_S=0
timeout -s INT -k 10 "$WALL" gdb -q -nx -batch -ex "source /tool/gdb_trace.py" -p "$PID" >"$O/gdb.log" 2>&1 & G=$!
for _ in $(seq 300); do grep -q '"ev": "armed"' "$O/trace.jsonl" 2>/dev/null && break; kill -0 $G 2>/dev/null || fail "gdb ended early"; sleep 0.1; done

xdotool mousemove 712 537; sleep 0.15; xdotool mousedown 1; sleep 0.1; xdotool mouseup 1   # Start
import -window root "$O/started.png"

# VNC for the person: started after the match start so the tracer is armed first
x11vnc -display "$DISPLAY" -unixsock "$O/vnc.sock" -nopw -forever -shared -noxdamage -q -bg -o "$O/x11vnc.log"
touch "$O/ready"
for _ in $(seq "$WALL"); do [ -e "$O/stop" ] && break; kill -0 $G 2>/dev/null || break; sleep 1; done
rm -f "$O/ready"
