#!/usr/bin/env python3
"""Size view of the progress: game functions and task sizes, weighted by code bytes (P1.13).

Reads the output of tools_src/mfc_split.py (functions.tsv with the body size in column 5, added by
tools_src/ghidra/CreateMfcFunctions.java) and the bucket decision of tools_src/coverage_audit.py.
Writes DIR/size/summary.json and DIR/size/size.svg (a narrow, phone-readable chart).

Task size: no task in tracker/ has a size, so a task is measured by the game code its notes explain:
the functions (address cited with a role in notes/<task-id>-*.md) that the task's phase explains,
attributed to the first phase whose notes cite them. Open tasks have no notes yet, so they show a count only.

Usage: python3 -I tools_src/progress_size.py [--out DIR] [--svg PATH] [--selfcheck]
  --out DIR   mfc_split.py export (default extracted_out/mfc-split)
  --svg PATH  also write the chart here (default DIR/size/size.svg)
  --selfcheck recompute the byte totals from the TSV and assert they match the buckets (exit 1 on mismatch)
"""
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(ROOT, 'tracker'))
import coverage_audit  # noqa: E402
import mfc_split  # noqa: E402
import tasks as tracker_tasks  # noqa: E402

NOTES_DIR = os.path.join(ROOT, 'notes')
TASK_NOTE = re.compile(r'^(P\d+(?:\.\d+[a-z]*)?)-')
SIZE_BINS = [(0, 32, '1-32 B'), (33, 128, '33-128 B'), (129, 512, '129-512 B'), (513, 10**9, 'over 512 B')]
GREEN, AMBER, GREY, LIB = '#3dae6b', '#f5b942', '#b8c0cc', '#e4e8ee'


def arg_value(argv, flag, default):
    return argv[argv.index(flag) + 1] if flag in argv else default


def read_sizes(tsv):
    sizes = {}
    with open(tsv, encoding='utf-8') as fh:
        for line in fh:
            p = line.rstrip('\n').split('\t')
            if p[0] == 'fn':
                sizes[mfc_split.key(p[1])] = int(p[4]) if len(p) > 4 else 0
    return sizes


def phase_of_function(cited, addr):
    """Phase of the first notes file (sorted by name) that cites addr with a role."""
    best = None
    for fname in sorted(cited.get(addr, {}).get('files', ())):
        m = TASK_NOTE.match(fname)
        if m:
            best = best or m.group(1)
    return best.split('.')[0] if best else None


def build(out_dir):
    coverage_audit.ensure_export(out_dir)
    summary, buckets, _cluster, _sizes, _calls, names, cited, fns = coverage_audit.build(out_dir)
    sizes = read_sizes(os.path.join(out_dir, 'functions.tsv'))
    data = tracker_tasks.load()
    phases = {p['id']: {'name': p['name'], 'tasks': len(p['tasks']),
                        'done': sum(t['s'] == 'done' for t in p['tasks']),
                        'fn': 0, 'bytes': 0} for p in data['phases']}
    # per bucket totals
    kinds = {'game_explained': 'explained', 'game_mentioned_only': 'mentioned',
             'game_unexplained': 'unexplained'}
    tot = {v: {'fn': 0, 'bytes': 0} for v in kinds.values()}
    lib = {'fn': 0, 'bytes': 0}
    for a, b in buckets.items():
        if b.startswith('library'):
            lib['fn'] += 1
            lib['bytes'] += sizes.get(a, 0)
        elif b in kinds:
            k = kinds[b]
            tot[k]['fn'] += 1
            tot[k]['bytes'] += sizes.get(a, 0)
            if b == 'game_explained':
                ph = phase_of_function(cited, a)
                if ph in phases:
                    phases[ph]['fn'] += 1
                    phases[ph]['bytes'] += sizes.get(a, 0)
    game_fn = sum(v['fn'] for v in tot.values())
    game_bytes = sum(v['bytes'] for v in tot.values())
    unexp = [a for a, b in buckets.items() if b == 'game_unexplained']
    bins = []
    for lo, hi, label in SIZE_BINS:
        sel = [a for a in unexp if lo <= sizes.get(a, 0) <= hi]
        bins.append({'label': label, 'fn': len(sel), 'bytes': sum(sizes.get(a, 0) for a in sel)})
    big = sorted(unexp, key=lambda a: -sizes.get(a, 0))[:5]
    return {
        'game_functions': game_fn, 'game_bytes': game_bytes,
        'library_functions': lib['fn'], 'library_bytes': lib['bytes'],
        'by_kind': tot, 'unexplained_size_bins': bins,
        'largest_unexplained': [{'address': a, 'name': names[a], 'bytes': sizes.get(a, 0)} for a in big],
        'phases': phases,
        'tasks_open': sum(1 for p in data['phases'] for t in p['tasks'] if t['s'] != 'done'),
        'tasks_total': sum(len(p['tasks']) for p in data['phases']),
        'sizes': sizes, 'buckets': buckets,
    }


def selfcheck(res):
    fails = []
    tot = res['by_kind']
    if sum(v['fn'] for v in tot.values()) != res['game_functions']:
        fails.append('kind counts do not sum to game functions')
    if sum(v['bytes'] for v in tot.values()) != res['game_bytes']:
        fails.append('kind bytes do not sum to game bytes')
    if sum(b['fn'] for b in res['unexplained_size_bins']) != tot['unexplained']['fn']:
        fails.append('size bins do not cover every unexplained function')
    if sum(b['bytes'] for b in res['unexplained_size_bins']) != tot['unexplained']['bytes']:
        fails.append('size bins bytes differ from unexplained bytes')
    if any(v == 0 for v in res['sizes'].values()):
        fails.append('a function has size 0: export lacks column 5 (rerun mfc_split.py)')
    if fails:
        print('SELFCHECK FAIL:\n  ' + '\n  '.join(fails))
        sys.exit(1)
    print('selfcheck ok: %d game functions, %d bytes (%d explained bytes)'
          % (res['game_functions'], res['game_bytes'], tot['explained']['bytes']))


def pct(a, b):
    return 100.0 * a / b if b else 0.0


def kb(n):
    return '%.1f KB' % (n / 1024.0) if n >= 1024 else '%d B' % n


def stacked(y, total, parts, x0=24, w=672, h=34):
    out, x = [], x0
    for val, col in parts:
        if total <= 0 or val <= 0:
            continue
        ww = w * val / total
        out.append('<rect x="%.1f" y="%d" width="%.1f" height="%d" fill="%s"/>' % (x, y, ww, h, col))
        x += ww
    return ''.join(out)


def render(res):
    tot = res['by_kind']
    W, rows = 720, []
    T = lambda x, y, s, size=20, weight=400, fill='#1f2933': (
        '<text x="%d" y="%d" font-family="sans-serif" font-size="%d" font-weight="%d" fill="%s">%s</text>'
        % (x, y, size, weight, fill, s.replace('&', '&amp;').replace('<', '&lt;')))
    ex, mn, un = tot['explained'], tot['mentioned'], tot['unexplained']
    gf, gb = res['game_functions'], res['game_bytes']
    y = 40
    rows.append(T(24, y, 'Ballerburg: game code explained', 30, 700)); y += 34
    rows.append(T(24, y, 'Target 100%. Game code = not MFC/CRT library.', 18, 400, '#52606d')); y += 40
    rows.append(T(24, y, 'By function count', 22, 600)); y += 10
    rows.append(stacked(y, gf, [(ex['fn'], GREEN), (mn['fn'], AMBER), (un['fn'], GREY)])); y += 64
    rows.append(T(24, y, 'Explained %d of %d (%.1f%%)' % (ex['fn'], gf, pct(ex['fn'], gf)), 20, 600)); y += 28
    rows.append(T(24, y, 'Only mentioned %d, unexplained %d' % (mn['fn'], un['fn']), 18, 400, '#52606d')); y += 44
    rows.append(T(24, y, 'By code size (bytes)', 22, 600)); y += 10
    rows.append(stacked(y, gb, [(ex['bytes'], GREEN), (mn['bytes'], AMBER), (un['bytes'], GREY)])); y += 64
    rows.append(T(24, y, 'Explained %.1f%% of game bytes (%s of %s)'
                  % (pct(ex['bytes'], gb), kb(ex['bytes']), kb(gb)), 20, 600)); y += 28
    rows.append(T(24, y, 'Unexplained %s. Library (MFC/CRT) excluded: %s.'
                  % (kb(un['bytes']), kb(res['library_bytes'])), 18, 400, '#52606d')); y += 44
    rows.append(T(24, y, 'Unexplained functions by size', 22, 600)); y += 12
    bmax = max([b['bytes'] for b in res['unexplained_size_bins']] + [1])
    for b in res['unexplained_size_bins']:
        bw = 300 * b['bytes'] / bmax
        rows.append(T(24, y + 22, '%s: %d fn' % (b['label'], b['fn']), 18))
        rows.append('<rect x="250" y="%d" width="%.1f" height="22" fill="%s"/>' % (y + 4, bw, GREY))
        rows.append(T(250 + bw + 8, y + 22, kb(b['bytes']), 16, 400, '#1f2933'))
        y += 34
    big = [b for b in res['unexplained_size_bins'] if b['label'] == 'over 512 B']
    if big:
        rows.append(T(24, y + 18, 'The %d largest hold %s of the %s unexplained.'
                      % (big[0]['fn'], kb(big[0]['bytes']), kb(un['bytes'])), 18, 400, '#52606d')); y += 30
    y += 18
    rows.append(T(24, y, 'By phase: tasks, and game code they explain', 22, 600)); y += 30
    pmax = max([p['bytes'] for p in res['phases'].values()] + [1])
    for pid, p in res['phases'].items():
        rows.append(T(24, y + 18, '%s  %d/%d tasks' % (pid, p['done'], p['tasks']), 17))
        rows.append('<rect x="250" y="%d" width="%.1f" height="20" fill="%s"/>' % (y + 2, 300 * p['bytes'] / pmax, GREEN))
        rows.append(T(250, y + 40, '%d fn, %s' % (p['fn'], kb(p['bytes'])), 15, 400, '#52606d'))
        y += 50
    y += 10
    rows.append(T(24, y, 'Open tasks: %d of %d (no notes yet, so no size).' % (res['tasks_open'], res['tasks_total']), 18, 400, '#52606d')); y += 28
    rows.append(T(24, y, 'Green = explained with a role, amber = only mentioned, grey = unexplained.', 16, 400, '#52606d')); y += 26
    rows.append(T(24, y, 'Function size = body size from Ghidra (bytes).', 16, 400, '#52606d')); y += 20
    return ('<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %d %d">'
            '<rect width="100%%" height="100%%" fill="#ffffff"/>%s</svg>' % (W, y + 20, W, y + 20, ''.join(rows)))


def main(argv):
    out_dir = os.path.abspath(arg_value(argv, '--out', os.path.join(ROOT, 'extracted_out', 'mfc-split')))
    res = build(out_dir)
    if '--selfcheck' in argv:
        selfcheck(res)
        return
    selfcheck(res)
    sdir = os.path.join(out_dir, 'size')
    os.makedirs(sdir, exist_ok=True)
    public = {k: v for k, v in res.items() if k not in ('sizes', 'buckets')}
    with open(os.path.join(sdir, 'summary.json'), 'w', encoding='utf-8') as fh:
        json.dump(public, fh, indent=2, sort_keys=True)
    svg = arg_value(argv, '--svg', os.path.join(sdir, 'size.svg'))
    with open(svg, 'w', encoding='utf-8') as fh:
        fh.write(render(res))
    print('written', svg)


if __name__ == '__main__':
    main(sys.argv[1:])
