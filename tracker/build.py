#!/usr/bin/env python3
"""Render the tracker (tracker/phases.json + tracker/tasks/*.json) into tracker/tracker.html.
Usage: python3 tracker/build.py            validate + write tracker/tracker.html (gitignored, local view)
       python3 tracker/build.py --readme   also rewrite the README progress section
--readme is for main only (the tracker-readme workflow runs it after each merge). Workers never
commit README.md or tracker.html: both are generated, and committing them made parallel PRs conflict."""
import html, pathlib, sys
d = pathlib.Path(__file__).parent
sys.path.insert(0, str(d))
import tasks as tracker_tasks
data = tracker_tasks.load()
_bad = tracker_tasks.validate(data)
if _bad:
    raise SystemExit("tracker invalid:\n" + "\n".join(_bad))
COL = {"todo": "#d0d5dd", "doing": "#f5b942", "done": "#3dae6b", "blocked": "#d9534f"}
if set(COL) != set(data["status_values"]):
    raise SystemExit(f"COL keys {sorted(COL)} differ from status_values {data['status_values']}")
for p in data["phases"]:
    for t in p["tasks"]:
        if t["s"] not in COL:
            raise SystemExit(f"{t['id']}: unknown status {t['s']!r}, expected one of {sorted(COL)}")
def pct(a, b):
    # Integer percentage, 0 when there is nothing to count (avoids ZeroDivisionError).
    return 100 * a // b if b else 0
tot = {k: 0 for k in COL}
rows = []
for p in data["phases"]:
    c = {k: 0 for k in COL}
    for t in p["tasks"]:
        c[t["s"]] += 1; tot[t["s"]] += 1
    n = len(p["tasks"])
    bar = "".join(f'<i style="flex:{c[k]};background:{COL[k]}"></i>' for k in COL if c[k])
    items = "".join(
        f'<li><span class="dot" style="background:{COL[t["s"]]}"></span>'
        f'<code>{t["id"]}</code> {html.escape(t["t"])}<em>{t["s"]}</em></li>' for t in p["tasks"])
    rows.append(f'<section><h2>{p["id"]} {html.escape(p["name"])}'
                f'<small>{c["done"]}/{n}</small></h2><div class="bar">{bar}</div><ul>{items}</ul></section>')
N = sum(tot.values())
def done_of(phases):
    ts = [t for p in phases for t in p["tasks"]]
    return sum(t["s"] == "done" for t in ts), len(ts)
areas = [(name, ps, *done_of(ps)) for name, ps in tracker_tasks.areas(data)]
area_html = "".join(f"<p>{html.escape(name)}: {dn} of {n} tasks done ({pct(dn, n)}%)</p>" for name, _, dn, n in areas)
cov = tracker_tasks.load_coverage()
cov_html = "".join(f"<p>{html.escape(s)}</p>" for s in (tracker_tasks.explained_line(cov)[1], *tracker_tasks.coverage_lines(cov))) if cov else ""
legend = "".join(f'<span><span class="dot" style="background:{COL[k]}"></span>{k} {tot[k]}</span>' for k in COL)
out = f"""<!DOCTYPE html><html lang="en"><meta charset="utf-8"><title>{html.escape(data["title"])}</title>
<style>
body{{font:15px system-ui;max-width:860px;margin:2rem auto;padding:0 1rem;color:#1d2939}}
h1{{margin-bottom:.2rem}} .legend span{{margin-right:1rem}}
.dot{{display:inline-block;width:.7em;height:.7em;border-radius:50%;margin-right:.4em}}
.bar{{display:flex;height:10px;border-radius:5px;overflow:hidden;background:#eef0f3}}
.bar i{{display:block}} section{{margin:1.6rem 0}} h2{{font-size:1.05rem;margin:0 0 .4rem}}
h2 small{{color:#667085;font-weight:400;margin-left:.6rem}}
ul{{list-style:none;padding:0;margin:.5rem 0}} li{{padding:.2rem 0;border-bottom:1px solid #f2f4f7}}
li em{{float:right;color:#667085;font-style:normal;font-size:.85em}} code{{color:#667085;margin-right:.4em}}
</style><h1>{html.escape(data["title"])}</h1>
{area_html}{cov_html}
<div class="bar" style="height:16px">{"".join(f'<i style="flex:{tot[k]};background:{COL[k]}"></i>' for k in COL if tot[k])}</div>
<p class="legend">{legend}</p>{"".join(rows)}</html>"""
(d / "tracker.html").write_text(out)
print("wrote", d / "tracker.html", f"{tot['done']}/{N} done")

# --- README section for GitHub (no CSS there, so use Markdown + unicode bars) ---
ICON = {"todo": "⬜", "doing": "🟨", "done": "✅", "blocked": "🟥"}
def bar(done, n, w=20):
    f = round(w * done / n) if n else 0
    return "█" * f + "░" * (w - f)
md = ["## Progress\n"]
for i, (name, ps, dn, n) in enumerate(areas):
    md.append(f"**{name}: {dn} / {n} tasks done ({pct(dn, n)}%)** `{bar(dn, n, 30)}`\n")
    if i == 0 and cov:  # the function figure is about the original game, so it belongs to the decompilation
        explained, line = tracker_tasks.explained_line(cov)
        md.append(f"**{line}** `{bar(explained, cov['game_functions'], 30)}`\n\n"
                  f"{'. '.join(tracker_tasks.coverage_lines(cov))}\n")
    if len(ps) == 1:  # the headline already is the phase
        continue
    md += ["| Phase | Progress | Done |", "|---|---|---|"]
    for p in ps:
        dp, np_ = done_of([p])
        md.append(f"| {p['id']} {p['name']} | `{bar(dp, np_)}` | {dp}/{np_} |")
    md.append("")
for p in data["phases"]:
    md.append(f"<details><summary><b>{p['id']} {p['name']}</b></summary>\n")
    md += [f"- {ICON[t['s']]} `{t['id']}` {t['t']}" for t in p["tasks"]]
    md.append("\n</details>\n")
md.append("⬜ todo · 🟨 doing · ✅ done · 🟥 blocked. Source: [`tracker/tasks/`](tracker/tasks) (one file per task), "
          "rendered on main by `tracker/build.py --readme` (workflow `tracker-readme`); do not edit this section in a PR.")
if "--readme" not in sys.argv[1:]:
    raise SystemExit(0)
rd = d.parent / "README.md"
s = rd.read_text()
a, b = "<!-- TRACKER:START -->", "<!-- TRACKER:END -->"
i, j = s.index(a) + len(a), s.index(b)
rd.write_text(s[:i] + "\n" + "\n".join(md) + "\n" + s[j:])
print("updated", rd)
