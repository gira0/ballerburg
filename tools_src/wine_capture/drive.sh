#!/usr/bin/env bash
# Runs inside the capture container (started by tools_src/wine_capture.py). Output goes to /out, outside the repo.
#   drive.sh install                     install the game from /media into /root/base
#   drive.sh run <run_id> <display> <level> <game_seconds> <wall_cap_s> <seed|-> <fire 0|1> [watch] [break] [input] [hits] [early] [mode] [nav] [bucket_s]
#   nav: plain file under /out with its own menu steps (replaces the Freies Spiel steps); it calls start_match before its start click
set -u
export WINEDLLOVERRIDES='mscoree,mshtml=' LIBGL_ALWAYS_SOFTWARE=1 LP_NUM_THREADS=2 WINEDEBUG=-all

wait_x() { for _ in $(seq 100); do xdpyinfo >/dev/null 2>&1 && return 0; sleep 0.1; done; echo "no X server"; exit 1; }

if [ "$1" = install ]; then
  export WINEPREFIX=/root/base DISPLAY=:90
  setsid Xvfb :90 -screen 0 800x600x24 >/dev/null 2>&1 & wait_x
  timeout 180 wineboot -i >/dev/null 2>&1 </dev/null; wineserver -w
  D=$WINEPREFIX/drive_c/Ballerburg; cd /media
  wine Setup.exe /VERYSILENT /SUPPRESSMSGBOXES /NORESTART '/DIR=C:\Ballerburg' >/dev/null 2>&1 </dev/null &
  last=-1; same=0
  for _ in $(seq 600); do   # the uninstall log is written last; Setup itself can stay open
    n=$(find "$D" -type f -printf '%s\n' 2>/dev/null | awk '{s+=$1} END {print NR":"s}')
    [ -f "$D/unins000.dat" ] && [ "$n" = "$last" ] && same=$((same+1)) || same=0
    last=$n; [ $same -ge 6 ] && break; sleep 0.5
  done
  wineserver -k; wineserver -w
  cmp "$D/Ballerburg.exe" /media/exe/Ballerburg.exe || { echo "installed EXE differs"; exit 1; }
  # The menu needs an 800x600x32 mode; the shipped 1600x1200 makes the game stop with "SetDisplayMode failed".
  sed -i -E 's/^(ResolutionX =\t)[0-9]+/\1800/; s/^(ResolutionY =\t)[0-9]+/\1600/' "$D/Settings.dat"
  echo "installed files=${last%%:*} $(wine --version)"; exit 0
fi

RUN=$2; export DISPLAY=:$3; LEVEL=$4; SECS=$5; CAP=$6; SEED=$7; FIRE=$8; WATCH=${9:--}; BREAK=${10:--}; INPUT=${11:--}; HITS=${12:-50}; EARLY=${13:-0}; MODE=${14:-action}; NAV=${15:--}; BUCKET=${16:-0}
O=/out/$RUN; mkdir -p "$O"; export WINEPREFIX=/root/run_$RUN
rm -rf -- "/root/run_${RUN:?}"; cp -a --reflink=auto /root/base "$WINEPREFIX"
setsid Xvfb $DISPLAY -screen 0 800x600x24 +extension GLX >/dev/null 2>&1 & XP=$!; wait_x
cleanup() { wineserver -k; wineserver -w; kill $XP 2>/dev/null; rm -rf -- "/root/run_${RUN:?}"; }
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

act() {  # one input, then wait until the screen changed and settled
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
attach() {  # start the gdb tracer on the game process and wait until it is armed
  PID=$(pid_of ballerburg.exe); [ -n "$PID" ] || fail "no game process"
  export TRACE_OUT=$O/trace.jsonl TRACE_SECONDS=$SECS TRACE_SEED=$SEED TRACE_WATCH=$WATCH TRACE_BREAK=$BREAK TRACE_HITS=$HITS TRACE_BUCKET_S=$BUCKET
  timeout -s INT -k 10 "$CAP" gdb -q -nx -batch -ex "source /tool/gdb_trace.py" -p "$PID" >"$O/gdb.log" 2>&1 & G=$!
  # -p is processed before -ex commands, so the tracer sees an attached process
  for _ in $(seq 300); do grep -q '"ev": "armed"' "$O/trace.jsonl" 2>/dev/null && break; kill -0 $G 2>/dev/null || fail "gdb ended early"; sleep 0.1; done
}
# --early: attach in the main menu, before the level is chosen and built, so level-setup code is traced too
[ "$EARLY" = 1 ] && attach
act c:400,300; act t:Test; act c:399,363          # new player (both paths)
# attach the tracer before the match starts; a nav script calls start_match right before its own start click
start_match() { STARTED=1; [ "$EARLY" = 1 ] || attach; }
if [ "$NAV" = - ]; then
act c:399,281; act c:582,490                      # Szenario -> Freies Spiel
act c:754,170; act c:694,207                      # plateau "Wald 1"
act c:617,88;  act c:572,125                      # queen of player 1: "Wald"
act c:617,115; act c:572,152                      # queen of player 2: "Wald"
act c:312,115                                     # CPU level list: frei, 1..10; five rows visible
k=$(( LEVEL < 6 ? LEVEL : 6 )); for _ in $(seq $k); do act c:312,198 opt; done
act c:245,$(( 137 + 15*(LEVEL-k) )) opt
case $MODE in                                     # game mode tab row (y 208); Action is preselected
  action) ;; schnell) act c:250,208;; taktik) act c:399,208;; strategie) act c:548,208;; frei) act c:697,208;;
  *) fail "unknown mode $MODE";;
esac
import -window root "$O/setup.png"

start_match
xdotool mousemove 712 537; sleep 0.15; xdotool mousedown 1; sleep 0.1; xdotool mouseup 1
else
# NAV: plain file under /out with the menu steps (act, import, start_match); it must end with the match started
case $NAV in */*|*..*) fail "nav script: plain file name under /out only";; esac
[ -f "/out/$NAV" ] || fail "nav script /out/$NAV missing"
STARTED=0; source "/out/$NAV"
[ "$STARTED" = 1 ] || fail "nav script did not call start_match"
fi
# optional input script (/out/<name>.sh, written outside the repo): xdotool lines run once the match started,
# in parallel with the trace; it sees DISPLAY and O. Its own screenshots stay under /out.
if [ "$INPUT" != - ]; then
  case $INPUT in */*|*..*) fail "input script: plain file name under /out only";; esac
  [ -f "/out/$INPUT" ] || fail "input script /out/$INPUT missing"
  bash "/out/$INPUT" >"$O/input.log" 2>&1 &
fi
n=0
while kill -0 $G 2>/dev/null; do
  sleep 1; n=$((n+1))
  if [ "$FIRE" = 1 ] && [ $((n % 5)) = 0 ]; then
    # vary the aim between shots: hold one arrow key for a moment, then fire
    k=$(echo Up Right Down Down Left Up Up Right | cut -d' ' -f$(( (n/5) % 8 + 1 )))
    xdotool keydown "$k"; sleep 0.4; xdotool keyup "$k"; xdotool keydown space; sleep 0.1; xdotool keyup space; fi
  [ $((n % 30)) = 5 ] && import -window root "$O/t$(printf %04d $n).png"
done
import -window root "$O/end.png"
[ -d "/proc/$PID" ] && alive=yes || alive=no
echo "[$RUN] done, events=$(wc -l < "$O/trace.jsonl"), game alive=$alive"
