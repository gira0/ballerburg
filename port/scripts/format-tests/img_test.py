import subprocess, glob, os, time, json, random
from PIL import Image
import numpy as np
random.seed(1)
files = sorted(glob.glob('/home/user/ballerburg/extracted_out/port/images/*.png'))
pick = random.sample(files, 24)
specs = {
 'png (current)': None,
 'webp-lossless': ['-c:v', 'libwebp', '-lossless', '1', '-compression_level', '6'],
 'webp-q90': ['-c:v', 'libwebp', '-quality', '90', '-compression_level', '6'],
 'avif-lossless': ['-c:v', 'libaom-av1', '-still-picture', '1', '-crf', '0', '-b:v', '0', '-cpu-used', '6', '-pix_fmt', 'yuv444p'],
 'jxl-lossless': ['-c:v', 'libjxl', '-distance', '0', '-effort', '5'],
 'jxl-d1': ['-c:v', 'libjxl', '-distance', '1', '-effort', '5'],
}
rows = {k: {'bytes': 0, 'enc_s': 0, 'dec_s': 0, 'exact': 0, 'maxdiff': 0} for k in specs}
raw = 0
for f in pick:
    ref = np.asarray(Image.open(f).convert('RGBA'))
    raw += os.path.getsize(f)
    for k, args in specs.items():
        if args is None:
            dst = f; t = 0; dt = 0
        else:
            ext = {'webp': 'webp', 'avif': 'avif', 'jxl': 'jxl'}[k.split('-')[0]]
            dst = f'/tmp/fmt/img/{os.path.basename(f)}.{k}.{ext}'
            t0 = time.perf_counter(); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f, *args, dst], check=True); t = time.perf_counter() - t0
            t1 = time.perf_counter(); subprocess.run(['ffmpeg', '-v', 'error', '-i', dst, '-f', 'null', '-'], check=True); dt = time.perf_counter() - t1
        rows[k]['bytes'] += os.path.getsize(dst); rows[k]['enc_s'] += t; rows[k]['dec_s'] += dt
        if args is not None:
            out = '/tmp/fmt/img/dec.png'
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', dst, '-frames:v', '1', out], check=True)
            got = np.asarray(Image.open(out).convert('RGBA'))
            if got.shape == ref.shape:
                d = np.abs(got.astype(int) - ref.astype(int)).max()
                rows[k]['maxdiff'] = max(rows[k]['maxdiff'], int(d)); rows[k]['exact'] += int(d == 0)
            else: rows[k]['maxdiff'] = 'shape'
print('files', len(pick), 'png bytes', raw)
for k, r in rows.items(): print(k, json.dumps(r))
