import subprocess, glob, os, random
from PIL import Image
import numpy as np
random.seed(1)
files = sorted(glob.glob('/home/user/ballerburg/extracted_out/port/images/*.png'))
pick = random.sample(files, 24)[:8]
def psnr(a, b):
    m = (a[..., 3] > 0) | (b[..., 3] > 0)  # pixels that are visible in either
    d = (a[..., :3].astype(float) - b[..., :3].astype(float))[m]
    mse = np.mean(d**2) if d.size else 0
    return 99.0 if mse == 0 else 10*np.log10(255**2/mse)
for k, ext, args in [('webp-q90', 'webp', ['-c:v','libwebp','-quality','90','-compression_level','6']),
                     ('webp-lossless', 'webp', ['-c:v','libwebp','-lossless','1']),
                     ('avif-lossless', 'avif', ['-c:v','libaom-av1','-still-picture','1','-crf','0','-b:v','0','-cpu-used','6']),
                     ('jxl-d1', 'jxl', ['-c:v','libjxl','-distance','1','-effort','5'])]:
    scores = []
    for f in pick:
        ref = np.asarray(Image.open(f).convert('RGBA'))
        dst = f'/tmp/fmt/img/p.{k}.{ext}'
        subprocess.run(['ffmpeg','-v','error','-y','-i',f,*args,dst], check=True)
        subprocess.run(['ffmpeg','-v','error','-y','-i',dst,'-frames:v','1','/tmp/fmt/img/p.png'], check=True)
        got = np.asarray(Image.open('/tmp/fmt/img/p.png').convert('RGBA'))
        scores.append(psnr(ref, got) if got.shape == ref.shape else float('nan'))
    print(k, 'visible-pixel PSNR min/median:', round(min(scores),1), round(float(np.median(scores)),1), flush=True)
