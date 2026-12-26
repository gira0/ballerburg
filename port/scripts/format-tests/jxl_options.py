# Encodes a seeded sample of decoded game images (extracted_out/port/images, made by npm run assets) with cjxl
# (libjxl 0.7.0) under several option sets, and writes a manifest in the layout img_browser_bench.cjs reads.
# The browser test decodes the files; cjxl/djxl are only used to make them. Output goes to /tmp/fmt/jxl only.
# Usage: python3 -I scripts/format-tests/jxl_options.py [count] [seed]   (default 48 images, seed 1)
import glob, json, os, random, shutil, subprocess, sys, time
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..')
SRC = os.path.join(ROOT, 'extracted_out', 'port', 'images')
count = int(sys.argv[1]) if len(sys.argv) > 1 else 48
seed = int(sys.argv[2]) if len(sys.argv) > 2 else 1
SET = sys.argv[3] if len(sys.argv) > 3 else 'core'   # core | prog (lossy progressive variants) | tune (lossless tuning)
OUT = '/tmp/fmt/jxl' if SET == 'core' else '/tmp/fmt/jxl-' + SET
os.makedirs(OUT, exist_ok=True)
files = sorted(glob.glob(os.path.join(SRC, '*.png')))
random.seed(seed)
pick = random.sample(files, count)
# key -> cjxl arguments. Keys start with "jxl" so the browser script picks the image/jxl type.
OPTIONS_PROG = {
    'jxl-d1-e7': ['-d', '1', '-e', '7'],
    'jxl-d1-pac': ['-d', '1', '-e', '7', '--progressive_ac'],
    'jxl-d1-pdc1': ['-d', '1', '-e', '7', '--progressive_dc=1'],
    'jxl-d1-pdc2-pac': ['-d', '1', '-e', '7', '--progressive_dc=2', '--progressive_ac'],
    'jxl-d1-e9': ['-d', '1', '-e', '9'],
    'jxl-d1-e3': ['-d', '1', '-e', '3'],
    'jxl-d1-qac': ['-d', '1', '-e', '7', '--qprogressive_ac'],
}
OPTIONS_TUNE = {
    'jxl-ll-e9-nopal': ['-d', '0', '-e', '9', '--modular_palette_colors=0'],
    'jxl-ll-e7-nopal-g3': ['-d', '0', '-e', '7', '--modular_palette_colors=0', '-g', '3'],
}
OPTIONS = OPTIONS_PROG if SET == 'prog' else OPTIONS_TUNE if SET == 'tune' else {
    'jxl-ll-e7': ['-d', '0', '-e', '7'],
    'jxl-ll-e9': ['-d', '0', '-e', '9'],
    'jxl-ll-e7-prog': ['-d', '0', '-e', '7', '-p'],
    'jxl-ll-e7-progdc': ['-d', '0', '-e', '7', '-p', '--progressive_dc=1'],
    'jxl-ll-mod-resp': ['-d', '0', '-m', '1', '-R', '1'],
    'jxl-ll-nopal': ['-d', '0', '-e', '7', '--modular_palette_colors=0'],
    'jxl-d0.5': ['-d', '0.5', '-e', '7'],
    'jxl-d1': ['-d', '1', '-e', '7'],
    'jxl-d1-keepinv': ['-d', '1', '-e', '7', '--keep_invisible=1'],
    'jxl-d1-prog': ['-d', '1', '-e', '7', '-p', '--progressive_dc=1'],
    'jxl-d2': ['-d', '2', '-e', '7'],
    'jxl-d1-mod': ['-d', '1', '-m', '1', '-e', '7'],
}
manifest = {'count': count, 'seed': seed, 'source': 'extracted_out/port/images (decoded PNG)', 'tool': 'cjxl 0.7.0', 'items': []}
times = {k: 0.0 for k in OPTIONS}
for f in pick:
    name = os.path.basename(f)
    ref = os.path.join(OUT, name)
    shutil.copy(f, ref)
    item = {'name': name, 'png_bytes': os.path.getsize(f), 'png_file': ref, 'formats': {}}
    for key, args in OPTIONS.items():
        dst = f'{ref}.{key}.jxl'
        t = time.perf_counter()
        subprocess.run(['cjxl', '--quiet', *args, f, dst], check=True, capture_output=True)
        dt = time.perf_counter() - t
        times[key] += dt
        item['formats'][key] = {'file': dst, 'bytes': os.path.getsize(dst), 'encode_s': round(dt, 3)}
    manifest['items'].append(item)
with open(os.path.join(OUT, 'manifest.json'), 'w') as fh:
    json.dump(manifest, fh, indent=1)
print('png', sum(i['png_bytes'] for i in manifest['items']), 'bytes')
for key in OPTIONS:
    print(key, sum(i['formats'][key]['bytes'] for i in manifest['items']), 'bytes', round(times[key], 1), 's encode')
