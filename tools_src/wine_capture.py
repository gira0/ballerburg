#!/usr/bin/env python3
"""Run the original game under Wine in an isolated container and trace it with gdb (P7.1, P7.2).

  python3 -I tools_src/wine_capture.py up                      build the image, start the container, install the game
  python3 -I tools_src/wine_capture.py run ID [options]        one traced match -> ~/ballerburg-captures/runs/ID/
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
NAME, IMAGE = "ballerburg-capture", "localhost/ballerburg-capture"
SCENARIOS = {"S02": 1, "S03": 5, "S04": 10}


def podman(*a, **kw):
    return subprocess.run(["podman", *a], check=True, **kw)


def up():
    os.makedirs(OUT, exist_ok=True)
    podman("build", "-q", "-t", IMAGE, TOOL)
    podman("run", "-d", "--init", "--name", NAME, "--network=none", "--cpus=16", "--memory=6g", "--pids-limit=2048",
           "--security-opt", "label=disable", "-v", REPO + "/extracted:/media:ro", "-v", TOOL + ":/tool:ro",
           "-v", OUT + ":/out", IMAGE, "sleep", "8h")
    podman("exec", NAME, "timeout", "400", "bash", "/tool/drive.sh", "install")


def command(run_id, display, level, seconds, seed, fire):
    if not run_id.replace("_", "").isalnum():
        sys.exit("run id: letters, digits and _ only")
    return ["podman", "exec", NAME, "timeout", str(int(seconds * 1.5) + 180), "bash", "/tool/drive.sh", "run", run_id,
            str(display), str(level), str(seconds), str(int(seconds * 1.4) + 30), str(seed), str(int(fire))]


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


def selfcheck():
    assert SCENARIOS == {"S02": 1, "S03": 5, "S04": 10}
    c = command("x_1", 111, 5, 240, 7, True)
    assert c[c.index("run"):] == ["run", "x_1", "111", "5", "240", "366", "7", "1"], c
    driver = open(os.path.join(TOOL, "drive.sh")).read()
    assert "--network=none" in open(__file__).read() and "/media/exe/Ballerburg.exe" in driver
    subprocess.run(["bash", "-n", os.path.join(TOOL, "drive.sh")], check=True)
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
    s = sub.add_parser("summary")
    s.add_argument("ids", nargs="+")
    a = ap.parse_args()
    if a.cmd == "up":
        up()
    elif a.cmd == "down":
        podman("rm", "-f", "-t", "2", NAME)
    elif a.cmd == "run":
        return subprocess.run(command(a.id, a.display, a.level, a.seconds, a.seed, a.fire)).returncode
    elif a.cmd == "matrix":
        return matrix(a.seconds, a.seed)
    else:
        for i in a.ids:
            print(json.dumps(summary(i)))


if __name__ == "__main__":
    sys.exit(main())
