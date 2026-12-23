#!/usr/bin/env python3
"""Asset pipeline (P8.2): game copy -> runtime-loadable assets, all in a gitignored output tree.

Stages (each one reuses the tool that owns it, nothing is re-implemented here):
  1. cpr    tools_src/cpr_extract.py   Main.cpr and AutoData.cpr -> <out>/cpr/<Archive>/
            (entries/ and raw/ payloads, manifest.json with every directory record)
  2. images tools_src/image_formats.py  Main's entries and raw slices -> <out>/images/Main/
            (TGA, JPEG and BMP decoded to PNG; wave and ATTRIBUTES text only counted)
  3. index  this file                   <out>/assets.json: one row per converted or copied asset
            (kind, source archive and name, output path, size, sha256). The index is what a
            runtime loader reads; no game bytes are written anywhere else.

Output default: extracted_out/assets/ (gitignored). Payloads are game content: never commit them.

Usage (run with -I; keep the media out of git):
  python3 -I tools_src/asset_pipeline.py [--root extracted] [--out extracted_out/assets]
  python3 -I tools_src/asset_pipeline.py --selfcheck [--root extracted]

--selfcheck runs every stage into a temporary directory (deleted afterwards) and asserts the
counts measured on the local media (P8.2 note). It needs the media under --root (default
extracted/, produced by setup.sh); it prints nothing from the game.
"""
import argparse
import hashlib
import json
import os
import shutil
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import cpr_extract  # noqa: E402
import image_formats  # noqa: E402

# Measured on the local media (P2.3 and P2.4 counts). A change here means the media or a tool changed.
EXPECT = {
    'cpr_entries': 2195,                 # Main.cpr 2195 entries (lz 1054, chain 897, jpeg 231, wav 13)
    'autodata_entries': 3,               # AutoData.cpr raw bodies (BMP, XML, Lua)
    'image_items': 2195 + 187,           # every entry and raw slice of Main.cpr, as image_formats sees it (P8.7aa: 187 raw)
    'image_ok': {'tga': 428, 'jpeg': 231, 'bmp': 31},
    'image_failed': 0,
}


def _sha256(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for block in iter(lambda: f.read(1 << 20), b''):
            h.update(block)
    return h.hexdigest()


def stage_cpr(root, out):
    """Stage 1: extract both archives. Returns the two summaries."""
    main_p = os.path.join(root, 'Data', 'Main.cpr')
    auto_p = os.path.join(root, 'AutoData.cpr')
    main_out = os.path.join(out, 'cpr', 'Main')
    auto_out = os.path.join(out, 'cpr', 'AutoData')
    main_sum = cpr_extract.extract_main(main_p, main_out)
    auto_sum = cpr_extract.extract_autodata(auto_p, auto_out)
    return main_out, auto_out, main_sum, auto_sum


def stage_images(main_out, out):
    """Stage 2: convert Main's payloads to PNG. Returns (rows, summary)."""
    return image_formats.run(main_out, os.path.join(out, 'images', 'Main'), verbose=False)


def stage_index(out, main_out, auto_out, image_rows):
    """Stage 3: one row per asset, with the source and a checksum of the file written."""
    rows = []
    for name, base in (('Main', main_out), ('AutoData', auto_out)):
        man = json.load(open(os.path.join(base, 'manifest.json')))
        for e in man['entries']:
            path = os.path.join(base, e['file'])
            names = e['names'] if 'names' in e else [e['name']]
            rows.append({'archive': name, 'kind': 'entry', 'names': names, 'off': e['off'],
                         'file': os.path.relpath(path, out), 'bytes': os.path.getsize(path),
                         'sha256': _sha256(path)})
    for r in image_rows:
        if r['status'] != 'ok':
            continue
        path = os.path.join(out, 'images', 'Main', r['out'])
        rows.append({'archive': 'Main', 'kind': 'image-' + r['kind'], 'name': r['src'],
                     'file': os.path.relpath(path, out), 'w': r['w'], 'h': r['h'],
                     'bytes': os.path.getsize(path), 'sha256': _sha256(path)})
    index = {'stages': ['cpr', 'images', 'index'], 'assets': rows,
             'counts': _counts(rows)}
    with open(os.path.join(out, 'assets.json'), 'w') as f:
        json.dump(index, f, indent=1)
    return index


def _counts(rows):
    c = {}
    for r in rows:
        key = r['archive'] + '/' + r['kind']
        c[key] = c.get(key, 0) + 1
    return dict(sorted(c.items()))


def run(root, out):
    os.makedirs(out, exist_ok=True)
    main_out, auto_out, main_sum, auto_sum = stage_cpr(root, out)
    rows, img_sum = stage_images(main_out, out)
    index = stage_index(out, main_out, auto_out, rows)
    return {'cpr_main_entries': main_sum['entries'], 'cpr_autodata_entries': auto_sum['entries'],
            'images': img_sum['by_kind_status'], 'counts': index['counts']}


def selfcheck(root):
    tmp = tempfile.mkdtemp(prefix='asset-pipeline-')
    try:
        main_out, auto_out, main_sum, auto_sum = stage_cpr(root, tmp)
        assert main_sum['entries'] == EXPECT['cpr_entries'], main_sum['entries']
        assert auto_sum['entries'] == EXPECT['autodata_entries'], auto_sum['entries']
        rows, img_sum = stage_images(main_out, tmp)
        bk = img_sum['by_kind_status']
        assert img_sum['items'] == EXPECT['image_items'], img_sum['items']
        for kind, n in EXPECT['image_ok'].items():
            assert bk.get(kind + '/ok', 0) == n, (kind, bk)
        failed = sum(v for k, v in bk.items() if k.endswith('/error'))
        assert failed == EXPECT['image_failed'] and not img_sum['failed'], bk
        index = stage_index(tmp, main_out, auto_out, rows)
        # the index covers every located entry and every converted image, nothing else
        n_index = len(index['assets'])
        assert n_index == EXPECT['cpr_entries'] + EXPECT['autodata_entries'] + sum(EXPECT['image_ok'].values()), n_index
        # every indexed file exists and its size matches the index row
        for a in index['assets']:
            p = os.path.join(tmp, a['file'])
            assert os.path.getsize(p) == a['bytes'], a['file']
        # the output tree is confined to the temp dir (no file of the index points outside it)
        assert all(not os.path.isabs(a['file']) and '..' not in a['file'].split('/') for a in index['assets'])
        print('selfcheck ok: cpr Main %d + AutoData %d entries; images %s; index %d assets %s' % (
            main_sum['entries'], auto_sum['entries'],
            json.dumps(EXPECT['image_ok'], sort_keys=True), n_index, json.dumps(index['counts'], sort_keys=True)))
        return 0
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def main(argv):
    ap = argparse.ArgumentParser()
    ap.add_argument('--root', default=os.path.join(HERE, '..', 'extracted'))
    ap.add_argument('--out', default=os.path.join('extracted_out', 'assets'))
    ap.add_argument('--selfcheck', action='store_true')
    a = ap.parse_args(argv)
    if a.selfcheck:
        return selfcheck(a.root)
    res = run(a.root, a.out)
    print(json.dumps(res, indent=1, sort_keys=True))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
