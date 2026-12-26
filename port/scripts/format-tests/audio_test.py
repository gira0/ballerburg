import subprocess, os, glob, time, json, sys
import numpy as np
SRC = sorted(glob.glob('/home/user/ballerburg/extracted/Sound/**/*.mp3', recursive=True))
pick = [SRC[i] for i in range(0, len(SRC), max(1, len(SRC)//8))][:8]
OUT = '/tmp/fmt/audio'
CODECS = {
  'mp3-orig': None,
  'opus-96k': ['-c:a', 'libopus', '-b:a', '96k', '-f', 'webm'],
  'opus-64k': ['-c:a', 'libopus', '-b:a', '64k', '-f', 'webm'],
  'vorbis-q4': ['-c:a', 'libvorbis', '-q:a', '4', '-f', 'ogg'],
  'flac': ['-c:a', 'flac', '-f', 'flac'],
}
def pcm(path):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '2', '-ar', '44100', '-f', 's16le', '-'], capture_output=True, check=True)
    return np.frombuffer(r.stdout, dtype='<i2').astype(np.float64)
def decode_time(path):
    t = time.perf_counter()
    subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'null', '-'], check=True)
    return time.perf_counter() - t
rows = []
for src in pick:
    name = os.path.basename(src)[:-4]
    ref = pcm(src)
    row = {'file': name, 'mp3_bytes': os.path.getsize(src), 'seconds': round(len(ref)/2/44100, 1)}
    for codec, args in CODECS.items():
        if args is None:
            dst = src
            ext = 'mp3'
        else:
            ext = {'opus-96k': 'webm', 'opus-64k': 'webm', 'vorbis-q4': 'ogg', 'flac': 'flac'}[codec]
            dst = f'{OUT}/{name}.{codec}.{ext}'
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-vn', *args, dst], check=True)
        got = pcm(dst)
        n = min(len(ref), len(got)); a = ref[:n]; b = got[:n]
        # the encoders add delay: align by the best lag in +-2048 samples (stereo values)
        best = None
        for lag in range(-2048, 2049, 2):
            if lag >= 0: x, y = a[lag:], b[:len(b)-lag if lag else None]
            else: x, y = a[:lag], b[-lag:]
            m = min(len(x), len(y))
            if m < 10000: continue
            e = np.sum((x[:m]-y[:m])**2)
            if best is None or e < best[0]: best = (e, lag, m, x[:m], y[:m])
        e, lag, m, x, y = best
        snr = 10*np.log10(np.sum(x**2)/max(e, 1e-9))
        row[codec] = {'bytes': os.path.getsize(dst), 'snr_db': round(float(snr), 1), 'decode_s': round(decode_time(dst), 3)}
    rows.append(row)
    print(json.dumps(row), flush=True)
json.dump(rows, open('/tmp/fmt/audio.json', 'w'), indent=1)
