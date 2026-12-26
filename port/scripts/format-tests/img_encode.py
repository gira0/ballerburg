# Encodes a seeded sample of decoded game images (extracted_out/port/images, made by npm run assets) into WebP, AVIF
# and JPEG XL with ffmpeg, and writes a manifest with the sizes and the encode times. Output goes to /tmp only.
# Usage: python3 -I scripts/format-tests/img_encode.py [count]   (default 24, seed 1)
import glob, json, os, random, shutil, subprocess, sys, time
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..')
SRC = os.path.join(ROOT, 'extracted_out', 'port', 'images')
OUT = '/tmp/fmt/img'
count = int(sys.argv[1]) if len(sys.argv) > 1 else 24
os.makedirs(OUT, exist_ok=True)
files = sorted(glob.glob(os.path.join(SRC, '*.png')))
random.seed(1)
pick = random.sample(files, count)
FORMATS = {
    'webp-lossless': ('webp', ['-c:v', 'libwebp', '-lossless', '1', '-compression_level', '6']),
    'webp-q90': ('webp', ['-c:v', 'libwebp', '-quality', '90', '-compression_level', '6']),
    'avif-lossless': ('avif', ['-c:v', 'libaom-av1', '-still-picture', '1', '-crf', '0', '-b:v', '0', '-cpu-used', '6']),
    # 4:4:4 with alpha (yuva444p) keeps the colour and alpha exact; the default 4:2:0 is not lossless
    'avif-lossless-444': ('avif', ['-c:v', 'libaom-av1', '-still-picture', '1', '-crf', '0', '-b:v', '0', '-cpu-used', '6', '-pix_fmt', 'yuva444p']),
    'jxl-lossless': ('jxl', ['-c:v', 'libjxl', '-distance', '0', '-effort', '5']),
    'jxl-d1': ('jxl', ['-c:v', 'libjxl', '-distance', '1', '-effort', '5']),
}
manifest = {'count': count, 'seed': 1, 'source': 'extracted_out/port/images (decoded PNG)', 'items': []}
for f in pick:
    name = os.path.basename(f)
    ref = os.path.join(OUT, name)
    shutil.copy(f, ref)
    item = {'name': name, 'png_bytes': os.path.getsize(f), 'png_file': ref, 'formats': {}}
    for key, (ext, args) in FORMATS.items():
        dst = f'{ref}.{key}.{ext}'
        t = time.perf_counter()
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f, *args, dst], check=True)
        item['formats'][key] = {'file': dst, 'bytes': os.path.getsize(dst), 'encode_s': round(time.perf_counter() - t, 3)}
    manifest['items'].append(item)
with open(os.path.join(OUT, 'manifest.json'), 'w') as fh:
    json.dump(manifest, fh, indent=1)
for key in FORMATS:
    print(key, sum(i['formats'][key]['bytes'] for i in manifest['items']), 'bytes')
print('png', sum(i['png_bytes'] for i in manifest['items']), 'bytes')
