#!/usr/bin/env bash
# P6.6a: real LAN game search between two instances. Runs inside a capture container that was started with
# --network=none plus --cap-add=NET_ADMIN,NET_RAW,SYS_ADMIN (rootless), from an image with iproute2 and tcpdump:
#   FROM localhost/ballerburg-capture
#   RUN apt-get update -qq && apt-get install -y -qq --no-install-recommends iproute2 tcpdump
# Usage: drive.sh install; lan_search.sh RUN [same]
# The host lives in the container's network namespace, the client in a second one; a veth pair joins them, so
# nothing leaves the container. With "same" both run in one namespace (two games on one PC).
# Output: /out/RUN/udp.pcap, host.png, client_list.png (screenshots stay local).
set -u
export WINEDLLOVERRIDES='mscoree,mshtml=' LIBGL_ALWAYS_SOFTWARE=1 LP_NUM_THREADS=2 WINEDEBUG=-all
RUN=$1; MODE=${2:-two}; O=/out/$RUN; mkdir -p "$O"
HP=/root/ls_${RUN}_h; CP=/root/ls_${RUN}_c; PIDS=
cleanup() {
  WINEPREFIX=$HP wineserver -k 2>/dev/null; WINEPREFIX=$CP wineserver -k 2>/dev/null
  sleep 1; for p in $PIDS; do kill "$p" 2>/dev/null; done; ip link del v0 2>/dev/null; rm -rf -- "${HP:?}" "${CP:?}"
}
trap cleanup EXIT

unshare --net sleep 1h & NS=$!; PIDS="$NS"; sleep 1
ip link add v0 type veth peer name v1
if [ "$MODE" = two ]; then
  ip link set v1 netns $NS
  nsenter -t $NS -n sh -c 'ip link set lo up; ip addr add 10.99.0.2/24 broadcast 10.99.0.255 dev v1; ip link set v1 up; ip route add 255.255.255.255 dev v1'
  CNS="nsenter -t $NS -n"
else
  ip link set v1 up; CNS=
fi
ip addr add 10.99.0.1/24 broadcast 10.99.0.255 dev v0; ip link set v0 up; ip route add 255.255.255.255 dev v0
tcpdump -Z root -i v0 -nn -U -w "$O/udp.pcap" udp 2>/dev/null & PIDS="$PIDS $!"

rm -rf -- "$HP" "$CP"; cp -a --reflink=auto /root/base "$HP"; cp -a --reflink=auto /root/base "$CP"
start() {  # prefix display namespace-command
  setsid Xvfb ":$2" -screen 0 800x600x24 +extension GLX >/dev/null 2>&1 & PIDS="$PIDS $!"; sleep 2
  (cd "$1/drive_c/Ballerburg" && WINEPREFIX=$1 DISPLAY=:$2 $3 setsid wine Ballerburg.exe >/dev/null 2>&1 </dev/null &)
  for _ in $(seq 60); do
    sleep 1; w=$(DISPLAY=:$2 xdotool search --onlyvisible --name 'Bink Video' 2>/dev/null | head -1)
    [ -n "$w" ] && { DISPLAY=:$2 xdotool windowfocus "$w" 2>/dev/null; DISPLAY=:$2 xdotool key Escape; }
  done
}
click() { DISPLAY=:$1 xdotool mousemove "$2" "$3"; sleep 0.15; DISPLAY=:$1 xdotool mousedown 1; sleep 0.1; DISPLAY=:$1 xdotool mouseup 1; sleep 2; }
menu() {  # display name: new player, main menu, Multiplayer
  click "$1" 400 300; DISPLAY=:$1 xdotool type --delay 120 "$2"; sleep 2; click "$1" 399 363; click "$1" 399 320
}
start "$HP" 150 ""; start "$CP" 151 "$CNS"
menu 150 Test; click 150 399 300                       # LAN eroeffnen
menu 151 Gast; click 151 399 380; sleep 15             # LAN beitreten (searches at once)
DISPLAY=:150 import -window root "$O/host.png"; DISPLAY=:151 import -window root "$O/client_list.png"
click 151 399 369; sleep 15                            # Suchen (second search)
click 151 320 257; click 151 320 369; sleep 15         # pick the game, OK (join)
DISPLAY=:151 import -window root "$O/client_joined.png"
echo "[$RUN] done"
