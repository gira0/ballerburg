#!/usr/bin/env python3
"""Generate the progress visuals (chart, tables, history) into site/ from the tracker, locally, for PR images (not published).
Outputs: progress.html, progress.svg, progress.json, history.html, history.svg, index.html.
History is rebuilt from the git log of tracker/ (needs full clone: fetch-depth 0).
Usage: python3 tracker/progress.py [outdir] [--base REF]
The chart shows THIS BRANCH'S OWN change: the baseline is the fork point, git merge-base HEAD origin/main
(fallback main). It does not depend on what else was merged to main meanwhile, so the image never has to be
re-rendered after merging main. --base REF compares with REF itself instead.
Baseline marker = dark tick at the baseline "done" position; text shows "was a/b, +n done, +m tasks".
If the baseline equals the current tracker, the chart says "no change vs <ref>"."""
import datetime, html, json, pathlib, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
_args = sys.argv[1:]
BASE_REF = None
if "--base" in _args:
    i = _args.index("--base"); BASE_REF = _args[i + 1]; del _args[i:i + 2]
OUT = pathlib.Path(_args[0]) if _args else ROOT / "site"
COL = {"done": "#3dae6b", "doing": "#f5b942", "blocked": "#d9534f", "todo": "#d0d5dd"}
sys.path.insert(0, str(ROOT / "tracker"))
import tasks as tracker_tasks
data = tracker_tasks.load()
for p in data["phases"]:
    for t in p["tasks"]:
        if t["s"] not in COL:
            sys.exit(f"{t['id']}: unknown status {t['s']!r}")

def counts(tasks):
    c = {k: 0 for k in COL}
    for t in tasks: c[t["s"]] += 1
    return c
def pct(a, b): return 100 * a / b if b else 0.0

phases = []
for p in data["phases"]:
    c = counts(p["tasks"]); phases.append({"id": p["id"], "name": p["name"], "total": len(p["tasks"]), **c})
tot = {k: sum(p[k] for p in phases) for k in COL}; N = sum(tot.values())
now = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

# ---- history from git ----
def git(*a):
    return subprocess.run(["git", "-C", str(ROOT), *a], capture_output=True, text=True).stdout

# ---- baseline (for change display) ----
def load_base():
    if BASE_REF:
        cands = [(BASE_REF, BASE_REF)]
    else:
        cands = []
        for ref in ("origin/main", "main"):
            mb = git("merge-base", "HEAD", ref).strip()
            if mb: cands.append((f"fork point {mb[:7]} ({ref})", mb))
    for label, ref in cands:
        try: return label, tracker_tasks.load_ref(ref)
        except Exception: pass
    return None, None
base_ref, base_data = load_base()
base_rows = {}
if base_data:
    for p in base_data["phases"]:
        c = counts(p["tasks"]); base_rows[p["id"]] = {"total": len(p["tasks"]), **c}
    base_tot = {k: sum(r[k] for r in base_rows.values()) for k in COL}; base_N = sum(base_tot.values())
def delta_text(cur_done, cur_n, b):
    if b is None: return "new"
    dd, dn = cur_done - b["done"], cur_n - b["total"]
    if dd == 0 and dn == 0: return f'no change (was {b["done"]}/{b["total"]})'
    parts = [f'{dd:+d} done'] + ([f'{dn:+d} tasks'] if dn else [])
    return f'was {b["done"]}/{b["total"]}, ' + ", ".join(parts)
hist = {}
for line in git("log", "--format=%H %cs", "--reverse", "--", "tracker/tracker.json", "tracker/phases.json", "tracker/tasks").splitlines():
    sha, day = line.split()
    try:
        d = tracker_tasks.load_ref(sha)
        ts = [t for p in d["phases"] for t in p["tasks"]]
        hist[day] = (sum(t["s"] == "done" for t in ts), len(ts))
    except Exception:
        pass
today = now[:10]
hist[today] = (tot["done"], N)
history = [{"date": k, "done": v[0], "total": v[1]} for k, v in sorted(hist.items())]

# ---- progress.svg: overall + per-phase stacked bars ----
def area_done(ps, source=None):
    """(done, total) of the phases of one area, from the current counts or from a baseline's rows."""
    if source is None:
        source = {p["id"]: p for p in phases}
    rows = [source[p["id"]] for p in ps if p["id"] in source]
    return sum(r["done"] for r in rows), sum(r["total"] for r in rows)

def explained_change(now_count):
    """", +n" against the baseline, from the explanation files at the fork point."""
    if not base_ref:
        return ""
    import explain_audit
    ref = BASE_REF or git("merge-base", "HEAD", "origin/main").strip() or "main"
    was = explain_audit.counts_at(ref)
    return f', {now_count - was["L2"] - was["L3"]:+d} on this branch'

def svg_progress():
    W, lab, bw, rh = 1160, 250, 480, 30
    cov = tracker_tasks.load_coverage()
    dec = tracker_tasks.decomp_summary() if tracker_tasks.load_decomp() else None  # C reconstruction: L1, L2
    by_id = {p["id"]: p for p in phases}
    groups = tracker_tasks.areas(data)
    H = 90 + rh * (len(phases) + len(groups) - sum(len(ps) == 1 for _, ps in groups)) + 10 * len(groups) + (2 * rh if cov else 0) + (4 * rh if dec else 0)
    s = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" font-family="system-ui,sans-serif" font-size="14">',
         f'<rect width="{W}" height="{H}" fill="#fff"/>',
         f'<text x="20" y="32" font-size="20" font-weight="600" fill="#1d2939">Ballerburg: {", ".join(f"{name.split(" (")[0].lower()} {int(pct(*area_done(ps)))}%" for name, ps in groups)} of tasks done</text>']
    if base_data:
        bt = {"done": base_tot["done"], "total": base_N}
        s.append(f'<text x="{W-20}" y="50" text-anchor="end" font-size="13" fill="#667085">vs {html.escape(base_ref)}: {delta_text(tot["done"], N, bt)}</text>')
    rows = []  # (label, total, counts, baseline, is area heading)
    for name, ps in groups:
        ids = [p["id"] for p in ps]
        c = {k: sum(by_id[i][k] for i in ids) for k in COL}
        b = dict(zip(("done", "total"), area_done(ps, base_rows))) if base_data else None
        rows.append((name, sum(c.values()), c, b, True))
        if len(ids) > 1:  # a one-phase area is its own heading row
            rows += [(f'{i} {by_id[i]["name"].split(" (")[0]}', by_id[i]["total"], by_id[i], base_rows.get(i) if base_data else None, False) for i in ids]
    gap = 0
    for i, (name, n, c, b, head) in enumerate(rows):
        gap += 10 if head and i else 0
        y = 55 + i * rh + gap
        s.append(f'<text x="20" y="{y+14}" fill="#1d2939"{" font-weight=\"600\"" if head else ""}>{html.escape(name)}</text>')
        x = lab
        for k in ("done", "doing", "blocked", "todo"):
            w = bw * c[k] / n if n else 0
            if w: s.append(f'<rect x="{x:.1f}" y="{y}" width="{w:.1f}" height="18" fill="{COL[k]}"/>'); x += w
        s.append(f'<text x="{lab+bw+12}" y="{y+14}" fill="#667085">{c["done"]}/{n} · {int(pct(c["done"], n))}%</text>')
        if b is not None:
            bx = lab + bw * b["done"] / b["total"] if b["total"] else lab
            s.append(f'<rect x="{bx-1:.1f}" y="{y-3}" width="2" height="24" fill="#1d2939"/>')
        if base_data:
            d = delta_text(c["done"], n, b); changed = not d.startswith("no change")
            s.append(f'<text x="{lab+bw+135}" y="{y+14}" font-size="13" fill="{("#b42318" if c["done"] < b["done"] else "#067647") if changed and b else "#98a2b3"}"{" font-weight=\"600\"" if changed else ""}>{html.escape(d)}</text>')
    if cov:
        first, second = tracker_tasks.coverage_lines(cov)
        y = 55 + len(rows) * rh + gap + 10
        explained, _ = tracker_tasks.explained_line(cov)
        w = bw * explained / cov["game_functions"] if cov["game_functions"] else 0
        s.append(f'<text x="20" y="{y+14}" fill="#1d2939" font-weight="600">Properly explained</text>')
        s.append(f'<rect x="{lab}" y="{y}" width="{bw}" height="18" fill="{COL["todo"]}"/><rect x="{lab}" y="{y}" width="{w:.1f}" height="18" fill="{COL["done"]}"/>')
        s.append(f'<text x="{lab+bw+12}" y="{y+14}" fill="#667085">{explained}/{cov["game_functions"]} functions{explained_change(explained)}</text>')
        s.append(f'<text x="20" y="{y+40}" font-size="13" fill="#667085">{html.escape(second)}</text>')
    if dec:
        n_fn, l1, l2 = dec
        y = 55 + len(rows) * rh + gap + 10 + (2 * rh if cov else 0) + 10
        for k, (label, got) in enumerate((("C: compiles (L1)", l1), ("C: matches emulator (L2)", l2))):
            yy = y + k * rh
            w = bw * got / n_fn if n_fn else 0
            s.append(f'<text x="20" y="{yy+14}" fill="#1d2939">{html.escape(label)}</text>')
            s.append(f'<rect x="{lab}" y="{yy}" width="{bw}" height="18" fill="{COL["todo"]}"/><rect x="{lab}" y="{yy}" width="{w:.1f}" height="18" fill="{COL["done"]}"/>')
            s.append(f'<text x="{lab+bw+12}" y="{yy+14}" fill="#667085">{got}/{n_fn} functions · {int(pct(got, n_fn))}%</text>')
    ly = H - 14; x = 20
    if base_data:
        s.append(f'<rect x="{W-330}" y="{ly-11}" width="2" height="14" fill="#1d2939"/><text x="{W-322}" y="{ly}" fill="#667085">tick = done on {html.escape(base_ref)}</text>')
    for k in COL:
        s.append(f'<rect x="{x}" y="{ly-10}" width="12" height="12" fill="{COL[k]}"/><text x="{x+18}" y="{ly}" fill="#667085">{k} {tot[k]}</text>'); x += 110
    return "\n".join(s) + "</svg>"

def svg_history():
    W, H, m = 860, 300, 50
    xs = lambda i: m + (W - 2 * m) * (i / max(len(history) - 1, 1))
    ys = lambda v: H - m - (H - 2 * m) * v
    s = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" font-family="system-ui,sans-serif" font-size="12"><rect width="{W}" height="{H}" fill="#fff"/>']
    for g in (0, .25, .5, .75, 1):
        s.append(f'<line x1="{m}" x2="{W-m}" y1="{ys(g)}" y2="{ys(g)}" stroke="#eef0f3"/><text x="8" y="{ys(g)+4}" fill="#667085">{int(g*100)}%</text>')
    pts = [(xs(i), ys(h["done"] / h["total"] if h["total"] else 0)) for i, h in enumerate(history)]
    if len(pts) > 1:
        s.append(f'<polyline fill="none" stroke="{COL["done"]}" stroke-width="2.5" points="{" ".join(f"{x:.1f},{y:.1f}" for x, y in pts)}"/>')
    for (x, y), h in zip(pts, history):
        s.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="4" fill="{COL["done"]}"><title>{h["date"]}: {h["done"]}/{h["total"]}</title></circle>')
    for i in {0, len(history) - 1}:
        s.append(f'<text x="{xs(i):.1f}" y="{H-22}" text-anchor="middle" fill="#667085">{history[i]["date"]}</text>')
    return "\n".join(s) + "</svg>"

# ---- html ----
CSS = ("body{font:15px system-ui;max-width:900px;margin:2rem auto;padding:0 1rem;color:#1d2939}"
       "table{border-collapse:collapse;width:100%;margin:1rem 0}td,th{padding:.35rem .6rem;border-bottom:1px solid #eef0f3;text-align:left}"
       "td.n,th.n{text-align:right}img{max-width:100%}code{color:#667085}.d{color:#3dae6b}.k{color:#667085}")
def page(title, body): return f'<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{title}</title><style>{CSS}</style>{body}</html>'
rows = "".join(f'<tr><td>{p["id"]}</td><td>{html.escape(p["name"])}</td><td class="n">{p["done"]}</td><td class="n">{p["doing"]}</td><td class="n">{p["total"]}</td><td class="n">{pct(p["done"], p["total"]):.0f}%</td></tr>' for p in phases)
tasks = ""
for p in data["phases"]:
    tasks += f'<h3>{p["id"]} {html.escape(p["name"])}</h3><table><tr><th>Task</th><th></th><th>Status</th></tr>' + "".join(
        f'<tr><td><code>{t["id"]}</code></td><td>{html.escape(t["t"])}</td><td style="color:{COL[t["s"]] if t["s"] != "todo" else "#667085"}">{t["s"]}</td></tr>' for t in p["tasks"]) + "</table>"
body = (f'<h1>Progress</h1><p>Reverse engineering of Ballerburg (2001), generated by <code>tracker/progress.py</code> after pushes to <code>main</code>, daily, and on manual runs. '
        f'Raw data: <a href="progress.json">progress.json</a>. Generated {now}.</p><img src="progress.svg" alt="progress chart">'
        f'<h2>Phases</h2><table><tr><th>ID</th><th>Phase</th><th class="n">Done</th><th class="n">Doing</th><th class="n">Total</th><th class="n">%</th></tr>{rows}'
        f'<tr><th></th><th>All</th><th class="n">{tot["done"]}</th><th class="n">{tot["doing"]}</th><th class="n">{N}</th><th class="n">{pct(tot["done"], N):.2f}%</th></tr></table>'
        f'<h2>Tasks</h2>{tasks}<p><a href="history.html">History</a> (one point per day a task status changed)</p>'
        f'<h2>Method</h2><p>A task counts as done only when its findings are in notes/ with evidence. Total grows when new work is discovered, so the percentage can drop. Plan: <code>tracker/tasks/</code>.</p>')
OUT.mkdir(parents=True, exist_ok=True)
(OUT / "progress.html").write_text(page("Ballerburg progress", body))
(OUT / "index.html").write_text('<!DOCTYPE html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=progress.html"><a href="progress.html">progress</a>')
(OUT / "progress.svg").write_text(svg_progress())
(OUT / "history.svg").write_text(svg_history())
(OUT / "history.html").write_text(page("Ballerburg history", f'<h1>History</h1><p><a href="progress.html">Back to progress</a></p><img src="history.svg" alt="history">'
    '<table><tr><th>Date</th><th class="n">Done</th><th class="n">Total</th></tr>' + "".join(f'<tr><td>{h["date"]}</td><td class="n">{h["done"]}</td><td class="n">{h["total"]}</td></tr>' for h in reversed(history)) + "</table>"))
(OUT / "progress.json").write_text(json.dumps({"generated": now, "totals": {**tot, "total": N, "percent": round(pct(tot["done"], N), 2)}, "phases": phases, "history": history,
                                              "coverage": tracker_tasks.load_coverage()}, indent=1))
print(f"wrote {OUT} ({tot['done']}/{N} done, {len(history)} history points)")
