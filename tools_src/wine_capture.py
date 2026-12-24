#!/usr/bin/env python3
"""Run the original game under Wine in an isolated container and trace it with gdb (P7.1, P7.2).

  python3 -I tools_src/wine_capture.py up                      build the image, start the container, install the game
  python3 -I tools_src/wine_capture.py run ID [options]        one traced match -> ~/ballerburg-captures/runs/ID/
      --watch 0x221efc4:4:a  --break 0x4063c0  --input ID.sh  --hits 50  --early  --mode strategie   (watch/break events, see gdb_trace.py)
  python3 -I tools_src/wine_capture.py probes ID               watch/break hits grouped by eip (numbers only)
  python3 -I tools_src/wine_capture.py matrix                  S02, S03, S04 (CPU level 1, 5, 10), three repeats each
  python3 -I tools_src/wine_capture.py summary ID...           numbers only, safe to copy into notes
  python3 -I tools_src/wine_capture.py down                    remove the container
  python3 -I tools_src/wine_capture.py --selfcheck

The container has no network and sees extracted/ read-only. Screenshots and traces stay outside the repository.
"""
import argparse
import collections
import json
import os
import subprocess
import sys

REPO = os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
TOOL = os.path.join(REPO, "tools_src", "wine_capture")
OUT = os.path.expanduser("~/ballerburg-captures/runs")
NAME = os.environ.get("BALLERBURG_CAPTURE_NAME", "ballerburg-capture")      # override: a worktree's own container
IMAGE = os.environ.get("BALLERBURG_CAPTURE_IMAGE", "localhost/ballerburg-capture")
MEDIA = os.path.realpath(os.environ.get("BALLERBURG_MEDIA", os.path.join(REPO, "extracted")))  # read-only game copy
SCENARIOS = {"S02": 1, "S03": 5, "S04": 10}


def podman(*a, **kw):
    return subprocess.run(["podman", *a], check=True, **kw)


def up():
    os.makedirs(OUT, exist_ok=True)
    podman("build", "-q", "-t", IMAGE, TOOL)
    podman("run", "-d", "--init", "--name", NAME, "--network=none", "--cpus=16", "--memory=6g", "--pids-limit=2048",
           "--security-opt", "label=disable", "-v", MEDIA + ":/media:ro", "-v", TOOL + ":/tool:ro",
           "-v", OUT + ":/out", IMAGE, "sleep", "8h")
    podman("exec", NAME, "timeout", "400", "bash", "/tool/drive.sh", "install")


def command(run_id, display, level, seconds, seed, fire, watch="-", brk="-", script="-", hits=50, early=False, mode="action",
            nav="-", bucket=0, env=()):
    if not run_id.replace("_", "").isalnum():
        sys.exit("run id: letters, digits and _ only")
    envf = [x for kv in env for x in ("-e", kv)]   # TRACE_STATE_S / TRACE_GRID_S for gdb_trace.py (P4.4k, P4.5m)
    return ["podman", "exec", *envf, NAME, "timeout", str(int(seconds * 1.5) + 180), "bash", "/tool/drive.sh", "run", run_id,
            str(display), str(level), str(seconds), str(int(seconds * 1.4) + 30), str(seed), str(int(fire)),
            watch or "-", brk or "-", script or "-", str(hits), str(int(early)), mode, nav or "-", str(bucket)]


def lan_command(run_id, host_display, client_display, seconds, fire, wind, wind_change):
    """Two human players on loopback (S01, P7.1b): drive_lan.sh, host traced."""
    if not run_id.replace("_", "").isalnum():
        sys.exit("run id: letters, digits and _ only")
    return ["podman", "exec", NAME, "timeout", str(int(seconds * 1.5) + 300), "bash", "/tool/drive_lan.sh", run_id,
            str(host_display), str(client_display), str(seconds), str(int(seconds * 1.4) + 120), str(int(fire)),
            str(wind), str(wind_change)]


def matrix(seconds, seed):
    rc = 0
    for rep in (1, 2, 3):   # the three levels run side by side, the repeats one after another
        ps = [subprocess.Popen(command("%s_r%d" % (s, rep), 111 + i, lv, seconds, seed, False))
              for i, (s, lv) in enumerate(SCENARIOS.items())]
        rc |= max(p.wait() for p in ps)
    return rc


def load(path):
    ev = []
    with open(path) as f:
        for line in f:
            try:
                ev.append(json.loads(line))
            except ValueError:
                pass            # last line of a run that is still going
    return ev


def summary(run_id):
    ev = load(os.path.join(OUT, run_id, "trace.jsonl"))
    by = collections.defaultdict(list)
    for e in ev:
        by[e["ev"]].append(e)
    end = ev[-1]
    play = [e for e in by["order"] if e["game_s"] > 0]
    return {
        "run": run_id, "game_s": end["game_s"], "wall_s": end["wall_s"], "frames": end["frame"],
        "level_bytes": end.get("level_bytes"), "end": end.get("reason", "still running"),
        "level_seed": [(e["seed"], e.get("forced")) for e in by["srand"] if e["ret"] == "0x40de99"],
        "rand_after_scatter": [e["rand_state"] for e in by["scatter_done"]],
        "height_writer_hits": len(by["height_writer"]),
        "placements_at_start": len(by["order"]) - len(play),
        "placements_in_play": dict(collections.Counter("p%d" % e["p"] for e in play)),
        "track_entries": dict(collections.Counter("p%d" % e["p"] for e in by["endpoint"])),
        "shots_computed": dict(collections.Counter(e["ret"] for e in by["shot_in"])),
    }


def probes(run_id):
    """watch/break hits grouped by (point, eip): count, first value, first stack top (return-address candidates)"""
    ev = [e for e in load(os.path.join(OUT, run_id, "trace.jsonl")) if e["ev"] in ("watch", "break", "probe_counts", "buckets")]
    groups = collections.OrderedDict()
    total, buckets = {}, None
    for e in ev:
        if e["ev"] == "probe_counts":
            total = e["hits"]
            continue
        if e["ev"] == "buckets":   # --bucket runs: all hits per (point, eip, game-time bucket), not only the logged ones
            buckets = {"bucket_s": e["bucket_s"], "rows": e["rows"]}
            continue
        k = (e["ev"], e["at"], e["regs"]["eip"])
        g = groups.setdefault(k, {"ev": e["ev"], "at": e["at"], "eip": e["regs"]["eip"], "logged": 0,
                                  "first_game_s": e["game_s"], "value": e.get("value"), "stack": e["stack"]})
        g["logged"] += 1
    out = {"run": run_id, "total_hits": total, "groups": list(groups.values())}
    if buckets:
        out["buckets"] = buckets
    return out


def selfcheck():
    assert SCENARIOS == {"S02": 1, "S03": 5, "S04": 10}
    c = command("x_1", 111, 5, 240, 7, True)
    assert c[c.index("run"):] == ["run", "x_1", "111", "5", "240", "366", "7", "1", "-", "-", "-", "50", "0", "action", "-", "0"], c
    c = command("x_2", 112, 1, 60, "-", False, "0x221efc4:4:a", "0x4063c0", "x_2.sh", 10)
    assert c[-8:] == ["0x221efc4:4:a", "0x4063c0", "x_2.sh", "10", "0", "action", "-", "0"], c
    c = command("x_3", 113, 1, 60, "-", False, nav="camp.sh", bucket=10)
    assert c[-2:] == ["camp.sh", "10"] and c[c.index("run") + 1] == "x_3", c
    assert NAME == os.environ.get("BALLERBURG_CAPTURE_NAME", "ballerburg-capture"), NAME
    assert MEDIA == os.path.realpath(MEDIA), MEDIA   # the podman mount source is the real path
    driver = open(os.path.join(TOOL, "drive.sh")).read()
    assert "--network=none" in open(__file__).read() and "/media/exe/Ballerburg.exe" in driver
    subprocess.run(["bash", "-n", os.path.join(TOOL, "drive.sh")], check=True)
    subprocess.run(["bash", "-n", os.path.join(TOOL, "drive_lan.sh")], check=True)
    c = lan_command("x_3", 140, 141, 240, True, 2, 1)
    assert c[-9:] == ["/tool/drive_lan.sh", "x_3", "140", "141", "240", "456", "1", "2", "1"], c
    subprocess.run([sys.executable, "-I", os.path.join(TOOL, "gdb_trace.py"), "--selfcheck"], check=True)
    print("wine_capture selfcheck: ok")


def main():
    if "--selfcheck" in sys.argv:
        return selfcheck()
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("up")
    sub.add_parser("down")
    r = sub.add_parser("run")
    r.add_argument("id")
    m = sub.add_parser("matrix")
    for p in (r, m):
        p.add_argument("--seconds", type=int, default=240, help="game time to trace")
        p.add_argument("--seed", default="-", help="replace the level seed through the debugger (default: the game's own)")
    r.add_argument("--level", type=int, default=1, choices=range(1, 11))
    r.add_argument("--display", type=int, default=120)
    r.add_argument("--fire", action="store_true", help="change the aim and fire every 5 s")
    r.add_argument("--watch", default="-", help="hardware watchpoints addr:len:r|w|a,... (at most 4)")
    r.add_argument("--break", dest="brk", default="-", help="extra breakpoints addr,... (event 'break')")
    r.add_argument("--input", default="-", help="xdotool script name under ~/ballerburg-captures/runs/, run after match start")
    r.add_argument("--hits", type=int, default=50, help="logged hits per watch/break")
    r.add_argument("--early", action="store_true", help="attach gdb in the main menu, before level setup")
    r.add_argument("--nav", default="-", help="menu script under ~/ballerburg-captures/runs/ that replaces the Freies Spiel menu steps; it must call start_match")
    r.add_argument("--bucket", type=float, default=0, help="count every watch/break hit per (point, eip, game-time bucket of this many seconds); 0 = off")
    r.add_argument("--probes", help="JSON file name under ~/ballerburg-captures/runs/ with conditional probes and polls (gdb_probe.py)")
    r.add_argument("--state-s", type=float, default=0, help="log time-limit and loser bytes ('state' event) every N game seconds; 0 = off")
    r.add_argument("--limit-min", type=int, default=0, help="P7.7: write the time limit (minutes, all sides) once the level is loaded; 0 = the game's own value")
    r.add_argument("--palace-dur", type=int, default=0, help="P7.7: write this durability to every palace cell once, at 5 game seconds; 0 = the game's own value")
    r.add_argument("--grid-s", type=float, default=0, help="snapshot the 128x128 height grid to <run>/grid/ every N game seconds and at each shot; 0 = off")
    r.add_argument("--mode", default="action", choices=("action", "schnell", "taktik", "strategie", "frei"),
                   help="game mode tab (Action has no building or research)")
    lp = sub.add_parser("lan")
    lp.add_argument("id")
    lp.add_argument("--seconds", type=int, default=240, help="game time to trace")
    lp.add_argument("--display", type=int, default=140, help="host display (client: +1)")
    lp.add_argument("--fire", action="store_true", help="both players fire every 5 s")
    lp.add_argument("--wind", type=int, default=0, help="clicks on the Windstaerke arrow before Start")
    lp.add_argument("--wind-change", type=int, default=0, help="clicks on the Windaenderung arrow before Start")
    s = sub.add_parser("summary")
    s.add_argument("ids", nargs="+")
    pr = sub.add_parser("probes")
    pr.add_argument("id")
    a = ap.parse_args()
    if a.cmd == "up":
        up()
    elif a.cmd == "down":
        podman("rm", "-f", "-t", "2", NAME)
    elif a.cmd == "run":
        env = ["TRACE_STATE_S=%g" % a.state_s, "TRACE_GRID_S=%g" % a.grid_s]
        if a.probes:
            if "/" in a.probes or not os.path.isfile(os.path.join(OUT, a.probes)):
                sys.exit("--probes: plain file name of a JSON file under " + OUT)
            env.append("TRACE_PROBES=/out/" + a.probes)
        if a.limit_min:
            env.append("TRACE_LIMIT_MIN=%d" % a.limit_min)
        if a.palace_dur:
            env.append("TRACE_PALACE_DUR=%d" % a.palace_dur)
        return subprocess.run(command(a.id, a.display, a.level, a.seconds, a.seed, a.fire,
                                      a.watch, a.brk, a.input, a.hits, a.early, a.mode, a.nav, a.bucket,
                                      env=env)).returncode
    elif a.cmd == "lan":
        return subprocess.run(lan_command(a.id, a.display, a.display + 1, a.seconds, a.fire, a.wind,
                                          a.wind_change)).returncode
    elif a.cmd == "matrix":
        return matrix(a.seconds, a.seed)
    elif a.cmd == "probes":
        print(json.dumps(probes(a.id), indent=1))
    else:
        for i in a.ids:
            print(json.dumps(summary(i)))


if __name__ == "__main__":
    sys.exit(main())
