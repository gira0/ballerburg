"""P2.6: inventory of the audio and video files on the media, and the conversion path to OGG (Vorbis) and WebM (VP8 + Vorbis).

Usage:
  python3 -I tools_src/av_inventory.py extracted extracted_out/av            # manifest only
  python3 -I tools_src/av_inventory.py extracted extracted_out/av --convert  # also write .ogg / .webm
  python3 -I tools_src/av_inventory.py --selfcheck extracted                 # assert the local media counts

Outputs (under the out dir, gitignored): manifest.json (one row per file: path, kind, size, sha256,
ffprobe codec/rate/duration, and the planned output path) and, with --convert, converted files in
ogg/ and webm/ that mirror the source layout. Nothing from the media is embedded in this script.
"""
import hashlib, json, os, shutil, subprocess, sys, collections

AV_EXT = {'.mp3': 'audio', '.wav': 'audio', '.ogg': 'audio', '.bik': 'video', '.avi': 'video',
          '.mpg': 'video', '.mpeg': 'video', '.wmv': 'video', '.webm': 'video'}
# Directories that hold the media, relative to the media root.
AV_DIRS = ('Sound', 'Videos')
EXPECT = {'files': 661, 'mp3': 646, 'bik': 15, 'bytes': 336717566}


def find_av(root):
    rows = []
    for top in AV_DIRS:
        base = os.path.join(root, top)
        for d, _, fs in os.walk(base):
            for f in fs:
                ext = os.path.splitext(f)[1].lower()
                if ext in AV_EXT:
                    p = os.path.join(d, f)
                    rows.append((os.path.relpath(p, root).replace(os.sep, '/'), ext, AV_EXT[ext]))
    rows.sort()
    return rows


def ffprobe(path):
    out = subprocess.run(['ffprobe', '-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', path],
                         capture_output=True, text=True, check=True).stdout
    j = json.loads(out)
    streams = []
    for s in j.get('streams', []):
        streams.append({k: s.get(k) for k in ('codec_type', 'codec_name', 'sample_rate', 'channels', 'width', 'height')})
    fmt = j.get('format', {})
    return {'duration': float(fmt['duration']) if fmt.get('duration') else None,
            'bit_rate': int(fmt['bit_rate']) if fmt.get('bit_rate') else None,
            'streams': streams}


def sha256(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def out_paths(rel, kind):
    stem = os.path.splitext(rel)[0]
    if kind == 'audio':
        return os.path.join('ogg', stem + '.ogg')
    return os.path.join('webm', stem + '.webm')


def convert(src, dst, kind, limit_s=None):
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    cmd = ['ffmpeg', '-nostdin', '-v', 'error', '-y', '-i', src]
    if limit_s:
        cmd += ['-t', str(limit_s)]
    if kind == 'audio':
        cmd += ['-vn', '-c:a', 'libvorbis', '-q:a', '4']
    else:
        cmd += ['-c:v', 'libvpx', '-b:v', '1M', '-c:a', 'libvorbis', '-q:a', '4']
    cmd.append(dst)
    subprocess.run(cmd, check=True)
    return os.path.getsize(dst)


def build(root, out, do_convert):
    rows = []
    for rel, ext, kind in find_av(root):
        src = os.path.join(root, rel)
        info = ffprobe(src)
        rec = {'path': rel, 'ext': ext, 'kind': kind, 'size': os.path.getsize(src), 'sha256': sha256(src),
               **info, 'out': out_paths(rel, kind).replace(os.sep, '/')}
        if do_convert:
            rec['out_size'] = convert(src, os.path.join(out, out_paths(rel, kind)), kind)
        rows.append(rec)
    os.makedirs(out, exist_ok=True)
    with open(os.path.join(out, 'manifest.json'), 'w') as f:
        json.dump(rows, f, indent=1)
    return rows


def summary(rows):
    agg = collections.defaultdict(lambda: [0, 0, 0.0])
    for r in rows:
        a = agg[r['ext']]
        a[0] += 1
        a[1] += r['size']
        a[2] += r['duration'] or 0.0
    for ext, (n, b, d) in sorted(agg.items()):
        print(f"{ext:6} n={n:4} {b / 1e6:9.2f} MB {d / 3600:7.2f} h")
    print(f"total  n={len(rows):4} {sum(r['size'] for r in rows) / 1e6:9.2f} MB")


def selfcheck(root):
    rows_walk = find_av(root)
    counts = collections.Counter(ext for _, ext, _ in rows_walk)
    total_bytes = sum(os.path.getsize(os.path.join(root, rel)) for rel, _, _ in rows_walk)
    assert len(rows_walk) == EXPECT['files'], (len(rows_walk), EXPECT['files'])
    assert counts['.mp3'] == EXPECT['mp3'], counts
    assert counts['.bik'] == EXPECT['bik'], counts
    assert total_bytes == EXPECT['bytes'], (total_bytes, EXPECT['bytes'])
    # Each file must be probed, and the probe must agree with the extension.
    tmp = os.path.join('/tmp', 'av_selfcheck_%d' % os.getpid())
    rows = build(root, tmp, do_convert=False)
    assert len(rows) == len(rows_walk)
    for r in rows:
        if r['kind'] == 'audio':
            assert [s['codec_name'] for s in r['streams'] if s['codec_type'] == 'audio'] == ['mp3'], r['path']
        else:
            assert [s['codec_name'] for s in r['streams'] if s['codec_type'] == 'video'] == ['binkvideo'], r['path']
        assert r['duration'] and r['duration'] > 0, r['path']
    # Conversion path: convert the smallest file of each kind for 3 s and check the output container and codecs.
    for kind, ext in (('audio', '.mp3'), ('video', '.bik')):
        cands = sorted((r for r in rows if r['ext'] == ext), key=lambda r: r['size'])
        src = os.path.join(root, cands[0]['path'])
        dst = os.path.join(tmp, out_paths(cands[0]['path'], kind))
        convert(src, dst, kind, limit_s=3)
        p = ffprobe(dst)
        codecs = [s['codec_name'] for s in p['streams']]
        want = ['vorbis'] if kind == 'audio' else ['vp8', 'vorbis']
        assert sorted(c for c in codecs if c) == sorted(want), (dst, codecs)
        want_s = min(3.0, cands[0]['duration'])
        assert p['duration'] and abs(p['duration'] - want_s) < 0.3, (dst, p['duration'], want_s)
    shutil.rmtree(tmp, ignore_errors=True)
    print('selfcheck ok:', len(rows_walk), 'files', counts['.mp3'], 'mp3', counts['.bik'], 'bik',
          total_bytes, 'bytes; convert 3 s samples ok')


if __name__ == '__main__':
    args = sys.argv[1:]
    if args[:1] == ['--selfcheck']:
        selfcheck(args[1] if len(args) > 1 else 'extracted')
    else:
        root, out = args[0], args[1]
        rows = build(root, out, '--convert' in args)
        summary(rows)
