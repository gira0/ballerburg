"""P5.3: header inventory of the Bink videos under Videos/ (intro and campaign clips).

Reads only the fixed 44-byte Bink 1 header of each .bik file: revision byte, file size,
frame count, largest frame size, width, height, frame rate numerator and denominator,
video flags, audio track count. Prints a manifest and derives the duration.

Usage:
  python3 -I tools_src/bink_inventory.py extracted extracted_out/bink     # manifest to stdout and JSON
  python3 -I tools_src/bink_inventory.py --selfcheck extracted            # assert the local media numbers

Nothing from the media is embedded in this script or in the output except header numbers and file names.
"""
import glob
import json
import os
import struct
import sys

EXPECT = {
    'count': 15,
    'total_bytes': 222496392,
    # Intro 2569 + Kampagne1..4 (270+370+390+750) + five 115-frame and five 150-frame weapon clips
    'frames_total': 2569 + (270 + 370 + 390 + 750) + 5 * 115 + 5 * 150,
}


def read_header(path):
    with open(path, 'rb') as f:
        head = f.read(44)
    if len(head) < 44 or head[:3] != b'BIK':
        raise ValueError('not a Bink file: ' + path)
    rev = head[3:4].decode('ascii')
    size, frames, largest, unk, w, h, fps_n, fps_d, flags, atracks = struct.unpack('<10I', head[4:44])
    return {
        'revision': rev,
        'declared_size': size + 8,
        'frames': frames,
        'largest_frame': largest,
        'width': w,
        'height': h,
        'fps': round(fps_n / fps_d, 3) if fps_d else None,
        'video_flags': flags,
        'audio_tracks': atracks,
    }


def inventory(root):
    rows = []
    for path in sorted(glob.glob(os.path.join(root, '**', '*.bik'), recursive=True)):
        info = read_header(path)
        actual = os.path.getsize(path)
        info['path'] = os.path.relpath(path, root)
        info['file_bytes'] = actual
        info['duration_s'] = round(info['frames'] / info['fps'], 2) if info['fps'] else None
        rows.append(info)
    return rows


def main(argv):
    if argv[:1] == ['--selfcheck']:
        root = argv[1] if len(argv) > 1 else 'extracted'
        rows = inventory(root)
        total = sum(r['file_bytes'] for r in rows)
        frames = sum(r['frames'] for r in rows)
        assert len(rows) == EXPECT['count'], len(rows)
        assert total == EXPECT['total_bytes'], total
        assert frames == EXPECT['frames_total'], frames
        for r in rows:
            assert r['declared_size'] == r['file_bytes'], r['path']
            assert r['revision'] == 'i', r['path']
            assert (r['width'], r['height']) == (640, 360), r['path']
            assert r['fps'] == 15.0, r['path']
            assert r['audio_tracks'] == 1, r['path']
            assert r['largest_frame'] <= r['file_bytes'], r['path']
        intro = [r for r in rows if r['path'].endswith('Intro.bik')]
        assert len(intro) == 1 and intro[0]['frames'] == 2569
        print('selfcheck ok: %d files, %d bytes, %d frames, all 640x360 @ 15 fps' % (len(rows), total, frames))
        return 0
    root = argv[0] if argv else 'extracted'
    out = argv[1] if len(argv) > 1 else None
    rows = inventory(root)
    text = json.dumps(rows, indent=1)
    if out:
        os.makedirs(out, exist_ok=True)
        with open(os.path.join(out, 'bink_manifest.json'), 'w') as f:
            f.write(text)
    print(text)
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
