#!/usr/bin/env python3
"""Integer flight model of Ballerburg.exe (P4.3), re-implemented from FUN_00406e60 and FUN_004a0090.

  python3 -I tools_src/shot_physics.py --selfcheck            tables and code bytes in the local EXE
  python3 -I tools_src/shot_physics.py --compare trace.jsonl  compare with a capture of the running game
                                                              (tools_src/wine_capture.py), bit for bit
  python3 -I tools_src/shot_physics.py --export trace.jsonl...  write tools_src/golden/shots.json (measured numbers)

Contains no game bytes: the per-type tables are read from the user's own EXE.
"""
import json
import math
import os
import struct
import sys

EXE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extracted", "exe", "Ballerburg.exe")
GOLDEN = os.path.join(os.path.dirname(os.path.abspath(__file__)), "golden", "shots.json")
BASE = 0x400000
DRAG_NUM, DRAG_DEN, SPEED = 0x535610, 0x535644, 0x535678   # int16 tables indexed by shot type
SPIN_TYPES = (0x0E, 0x11)                                  # record types with the extra spiral motion


def s16(v):
    return ((v + 0x8000) & 0xFFFF) - 0x8000


def cdiv(a, b):
    """C integer division (truncates towards zero)."""
    q = abs(a) // abs(b)
    return q if (a < 0) == (b < 0) else -q


def step(pos, vel, num, den, wind, gravity):
    """One tick of FUN_004a0090 for types without spiral motion. Returns (pos, vel)."""
    vx, vy, vz = vel
    rx, rz = wind[0] - vx, wind[1] - vz
    speed = math.isqrt((rx * rx + vy * vy + rz * rz) & 0xFFFFFFFF)
    if speed:
        k = cdiv(num * speed, den)
        vx, vy, vz = (s16(vx + ((k * rx + 0x8000) >> 16)), s16(vy + ((0x8000 - vy * k) >> 16)),
                      s16(vz + ((k * rz + 0x8000) >> 16)))
    vy = s16(vy + gravity)
    return (s16(pos[0] + vx), s16(pos[1] + vy), s16(pos[2] + vz)), (vx, vy, vz)


def launch(speed, elev, head, sine):
    """Initial velocity of FUN_00406e60; angles are 1/4096 turns, `sine` is the game's 4096-entry table."""
    elev, head = elev & 0xFFF, head & 0xFFF
    flat = (sine[(elev + 0x400) & 0xFFF] * speed) >> 12
    return (s16((sine[head] * flat) >> 12), s16((-(sine[elev] * speed)) >> 12),
            s16((sine[(head + 0x400) & 0xFFF] * flat) >> 12))


def sine_table():
    """The game's table (pointer at 0x2385498), as a formula; compared with the captured table in compare()."""
    return [round(4096 * math.sin(2 * math.pi * i / 4096)) for i in range(4096)]


def exe():
    with open(EXE, "rb") as f:
        return f.read()


def tab(d, va, t):
    return struct.unpack_from("<h", d, va - BASE + 2 * t)[0]


def simulate(g, sine):
    """Replay one golden vector. Returns (velocity after the last tick, position before the last tick)."""
    vel = launch(g["speed"] * g["power"], g["elev"], g["head"], sine)
    pos = prev = tuple(g["start"])
    for _ in range(g["ticks"]):
        prev = pos
        pos, vel = step(pos, vel, g["drag_num"], g["drag_den"], g["wind"], g["gravity"])
    return vel, prev


def export(paths):
    d, out = exe(), {}
    for path in paths:
        wind = shot = None
        with open(path) as f:
            for line in f:
                e = json.loads(line)
                if e["ev"] == "wind_table":
                    wind = e["w"]
                elif e["ev"] == "shot_in":
                    shot = e
                elif e["ev"] == "shot_out" and shot:
                    s, shot = shot, None
                    t = s["type"]
                    if t in (0x30, 0x33) or t - 0x22 in SPIN_TYPES:
                        continue
                    ws = {(wind[2 * q] + s["base_wind"][0], wind[2 * q + 1] + s["base_wind"][1])
                          for q in (((s["tick"] + i) >> 5) & 0xFF for i in range(1, e["steps"] + 1))}
                    if len(ws) != 1:
                        continue        # only constant wind, so that a vector is self-contained
                    g = {"type": t, "in_match": s["game_s"] > 0, "speed": tab(d, SPEED, t), "power": s["power"],
                         "drag_num": tab(d, DRAG_NUM, t), "drag_den": tab(d, DRAG_DEN, t), "gravity": s["gravity"],
                         "wind": list(ws.pop()), "start": [s["x"], s["y"], s["z"]], "head": s["head"], "elev": s["elev"],
                         "ticks": e["steps"], "end_velocity": e["rec"][6:9], "last_position": e["rec"][12:15]}
                    out.setdefault((t, g["in_match"], any(g["wind"])), {})[json.dumps(g)] = g
    # at most 4 different shots per type and situation, spread over the captured range
    pick = []
    for key in sorted(out):
        v = [out[key][k] for k in sorted(out[key])]
        pick += [v[i * (len(v) - 1) // 3] for i in range(4)] if len(v) > 4 else v
    with open(GOLDEN, "w") as f:
        f.write("[\n" + ",\n".join(json.dumps(g) for g in pick) + "\n]\n")
    print("wrote %d vectors, types %s" % (len(pick), sorted({g["type"] for g in pick})))


def selfcheck():
    sine = sine_table()
    with open(GOLDEN) as f:
        gold = json.load(f)
    for g in gold:
        assert simulate(g, sine) == (tuple(g["end_velocity"]), tuple(g["last_position"])), g
    print("golden vectors replayed: %d" % len(gold))
    if not os.path.exists(EXE):
        print("shot_physics selfcheck: ok (no EXE here, tables not checked)")
        return
    d = exe()
    for g in gold:
        assert (g["speed"], g["drag_num"], g["drag_den"]) == tuple(tab(d, a, g["type"]) for a in (SPEED, DRAG_NUM, DRAG_DEN))
    for va, want in ((0x406E60, "8b4424048b4c241c"), (0x4A0090, "8b4424085355568b742410"), (0x401820, "568b742408")):
        o = va - BASE
        assert d[o:o + len(want) // 2].hex() == want, hex(va)
    assert (tab(d, DRAG_NUM, 0x22), tab(d, DRAG_DEN, 0x22), tab(d, SPEED, 0x22)) == (94, 48, 60)
    assert (cdiv(-7, 2), s16(0x8000), s16(-0x8001)) == (-3, -0x8000, 0x7FFF)
    # free fall without drag: v grows by gravity per tick
    p, v = (0, 0, 0), (0, 0, 0)
    for _ in range(3):
        p, v = step(p, v, 0, 1, (0, 0), -10)
    assert (p, v) == ((0, -60, 0), (0, -30, 0))
    print("shot_physics selfcheck: ok")


def compare(path):
    d = exe()
    sine = wind = shot = env = None
    n = same = steps = skipped = 0
    groups = {}
    live, last = [0, 0, 0], {}     # ticks checked, identical, flights
    bad = []
    with open(path) as f:
        for line in f:
            e = json.loads(line)
            if e["ev"] == "sine_table":
                sine = e["w"]
                assert sine == sine_table(), "sine table formula"
            elif e["ev"] == "wind_table":
                wind = e["w"]
            elif e["ev"] == "shot_in":
                shot = env = e
            elif e["ev"] == "flight" and env and env["game_s"] > 0:
                # live check: advance the previous sample of the same record by one tick. It starts at the first
                # prediction made during play: the wind logged before that is the test wind of the range tables.
                w, a = e["w"], last.get(e["rec"])
                if a and e["tick"] == a[0] + 1 and w[:3] == a[1][:3] and w[12:15] == a[1][3:6]:
                    if w[0] not in SPIN_TYPES:
                        q = (e["tick"] >> 5) & 0xFF
                        wd = (wind[2 * q] + env["base_wind"][0], wind[2 * q + 1] + env["base_wind"][1])
                        pos, vel = step(tuple(a[1][3:6]), tuple(a[1][6:9]), w[2], w[1], wd, env["gravity"])
                        live[0] += 1
                        live[1] += (pos, vel) == (tuple(w[3:6]), tuple(w[6:9]))
                else:
                    live[2] += 1
                last[e["rec"]] = (e["tick"], w)
            elif e["ev"] == "shot_out" and shot:
                t = shot["type"]
                if t in (0x30, 0x33) or t - 0x22 in SPIN_TYPES:
                    shot = None
                    skipped += 1
                    continue
                vel = launch(tab(d, SPEED, t) * shot["power"], shot["elev"], shot["head"], sine)
                pos, prev = (shot["x"], shot["y"], shot["z"]), None
                for i in range(1, e["steps"] + 1):
                    q = ((shot["tick"] + i) >> 5) & 0xFF
                    w = (wind[2 * q] + shot["base_wind"][0], wind[2 * q + 1] + shot["base_wind"][1])
                    prev = pos
                    pos, vel = step(pos, vel, tab(d, DRAG_NUM, t), tab(d, DRAG_DEN, t), w, shot["gravity"])
                r = e["rec"]
                n += 1
                steps += e["steps"]
                # +0xc velocity, +0x18 position before the last step; +6 is checked by the caller's landing point
                got = (tuple(r[6:9]), tuple(r[12:15]))
                g = groups.setdefault((shot["ret"], "wind" if any(wind) or any(shot["base_wind"]) else "calm"), [0, 0])
                g[0] += 1
                g[1] += got == (vel, prev)
                if got == (vel, prev):
                    same += 1
                else:
                    bad.append((shot, e["steps"], got, (vel, prev)))
                shot = None
    print("shots compared: %d, identical: %d, ticks simulated: %d" % (n, same, steps))
    print("skipped (special or spiral types): %d" % skipped)
    for (ret, w), (a, b) in sorted(groups.items()):
        print("  return address %s, %s: %d shots, %d identical" % (ret, w, a, b))
    for s, k, got, sim in bad[:4]:
        print("  differs:", {a: s[a] for a in ("ret", "type", "power", "elev", "head", "gravity")}, "steps", k, "game", got, "model", sim)
    print("live flights: %d, ticks checked: %d, identical: %d" % (live[2], live[0], live[1]))
    return 0 if n and n == same and live[0] == live[1] else 1


if __name__ == "__main__":
    if "--selfcheck" in sys.argv:
        selfcheck()
    elif len(sys.argv) > 2 and sys.argv[1] == "--export":
        export(sys.argv[2:])
    elif len(sys.argv) == 3 and sys.argv[1] == "--compare":
        sys.exit(compare(sys.argv[2]))
    else:
        sys.exit(__doc__)
