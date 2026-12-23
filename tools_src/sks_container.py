# P2.12b: .sks video container (Vto.dll). Pure stdlib, read-only, embeds no game bytes.
# Header and frame table as read by Vto.dll SKDN_InitVideo (0x10001310), checked against every file.
#
# Layout (little-endian u32 words), from the local media:
#   0x00  magic 'SK10' (0x30314b53, the constant compared in SKDN_InitVideo)
#   0x04  width in pixels    (equals the JPEG SOF width of every frame)
#   0x08  height in pixels   (equals the JPEG SOF height of every frame)
#   0x0c  frame rate (pch[3]); SKDN_InitVideo stores 1000/fps as ms per frame (pch[0x16])
#   0x10  frame count (pch[4]); SKDN_InitVideo reads pch[4]*8+8 bytes starting at 0x20
#   0x14..0x1f  three reserved words (zero in every file; not read by InitVideo)
#   0x20  frame table: frame_count entries of (offset u32, size u32), then an 8-byte tail:
#         u32 file length (0x98 in the 15-frame files; equals the file size) and u32 0x780c2f0a (constant, meaning unknown)
#   each frame: a complete baseline JPEG (SOI FF D8 ... EOI FF D9), frames back to back,
#   the last frame ends exactly at end of file.
#
# Usage:
#   python3 -I tools_src/sks_container.py [VIDEO_DIR]     # manifest per folder, one line per file
#   python3 -I tools_src/sks_container.py --selfcheck     # assert the P2.12b numbers
import os
import struct
import sys

DEFAULT_DIR = 'extracted/installer/app/Videos'
MAGIC = b'SK10'
HEADER_BYTES = 0x20
EXPECTED_FILES = 112
EXPECTED_DIRS = {'0640': 56, '1024': 56}
EXPECTED_FRAMES_PER_FILE = 15
EXPECTED_FPS = 15
TAIL_TAG = 0x780C2F0A  # second word of the 8-byte tail; constant in all 112 files
EXPECTED_SIZES = {'0640': (80, 80), '1024': (128, 128)}


def u32(d, off):
    return struct.unpack_from('<I', d, off)[0]


def jpeg_info(d, start, end):
    """Walk JPEG marker segments of one frame; return (width, height, components, has_jfif, has_sos)."""
    if d[start:start + 2] != b'\xff\xd8' or d[end - 2:end] != b'\xff\xd9':
        raise ValueError('frame is not SOI..EOI')
    p = start + 2
    width = height = comps = None
    jfif = False
    sos = False
    while p + 4 <= end:
        if d[p] != 0xFF:
            raise ValueError('marker expected at %d' % p)
        m = d[p + 1]
        if m == 0xFF:  # fill byte
            p += 1
            continue
        if m == 0xD9:
            break
        seg_len = struct.unpack_from('>H', d, p + 2)[0]
        if m == 0xE0 and d[p + 4:p + 9] == b'JFIF\0':
            jfif = True
        if m in (0xC0, 0xC1, 0xC2) and width is None:
            height, width = struct.unpack_from('>HH', d, p + 5)
            comps = d[p + 9]
        if m == 0xDA:
            sos = True
            break
        p += 2 + seg_len
    if width is None or not sos:
        raise ValueError('no SOF or SOS in frame')
    return width, height, comps, jfif, sos


def parse_file(path):
    d = open(path, 'rb').read()
    if d[:4] != MAGIC:
        raise ValueError('bad magic in ' + path)
    width, height = u32(d, 4), u32(d, 8)
    fps, nframes = u32(d, 0x0C), u32(d, 0x10)
    reserved = [u32(d, o) for o in (0x14, 0x18, 0x1C)]
    table = [(u32(d, HEADER_BYTES + 8 * i), u32(d, HEADER_BYTES + 8 * i + 4)) for i in range(nframes)]
    tail_len, tail_tag = struct.unpack_from('<II', d, HEADER_BYTES + 8 * nframes)
    frames = []
    contiguous = True
    expect = HEADER_BYTES + 8 * nframes + 8
    for off, size in table:
        if off != expect:
            contiguous = False
        frames.append(jpeg_info(d, off, off + size))
        expect = off + size
    dims_ok = all(f[0] == width and f[1] == height for f in frames)
    return {
        'len': len(d), 'width': width, 'height': height, 'fps': fps, 'nframes': nframes,
        'reserved_zero': all(r == 0 for r in reserved), 'tail_len': tail_len, 'tail_tag': tail_tag,
        'contiguous': contiguous, 'end_is_eof': expect == len(d), 'dims_ok': dims_ok,
        'components': sorted(set(f[2] for f in frames)), 'jfif': all(f[3] for f in frames),
        'sos': all(f[4] for f in frames), 'first_frame_off': table[0][0] if table else 0,
        'sizes': [s for _, s in table],
    }


def scan(root):
    out = {}
    for sub in sorted(os.listdir(root)):
        dpath = os.path.join(root, sub)
        if not os.path.isdir(dpath):
            continue
        out[sub] = {}
        for name in sorted(os.listdir(dpath)):
            if name.lower().endswith('.sks'):
                out[sub][name] = parse_file(os.path.join(dpath, name))
    return out


def report(root):
    tree = scan(root)
    total = 0
    for sub, files in tree.items():
        dims = sorted(set((f['width'], f['height']) for f in files.values()))
        print('%s: %d files, dims %s' % (sub, len(files), dims))
        for name, f in files.items():
            total += f['nframes']
            print('  %-14s %6d B  %dx%d  fps %d  frames %d  table_ok %s' % (
                name, f['len'], f['width'], f['height'], f['fps'], f['nframes'],
                f['contiguous'] and f['end_is_eof'] and f['dims_ok']))
    print('total files %d, frames %d' % (sum(len(v) for v in tree.values()), total))
    return tree


def selfcheck():
    if not os.path.isdir(DEFAULT_DIR):
        print('selfcheck: media missing (%s); run ./setup.sh' % DEFAULT_DIR)
        sys.exit(1)
    tree = scan(DEFAULT_DIR)
    assert sorted(tree) == sorted(EXPECTED_DIRS), sorted(tree)
    n_files = 0
    n_frames = 0
    for sub, files in tree.items():
        assert len(files) == EXPECTED_DIRS[sub], (sub, len(files))
        w, h = EXPECTED_SIZES[sub]
        for name, f in files.items():
            n_files += 1
            n_frames += f['nframes']
            assert f['nframes'] == EXPECTED_FRAMES_PER_FILE, (name, f['nframes'])
            assert f['fps'] == EXPECTED_FPS, (name, f['fps'])
            assert (f['width'], f['height']) == (w, h), (name, f['width'], f['height'])
            assert f['reserved_zero'], name
            assert f['tail_len'] == f['len'], (name, f['tail_len'], f['len'])
            assert f['tail_tag'] == TAIL_TAG, (name, hex(f['tail_tag']))
            assert f['contiguous'] and f['end_is_eof'], name
            assert f['dims_ok'] and f['sos'] and f['jfif'], name
            assert f['components'] == [3], (name, f['components'])
            assert f['first_frame_off'] == 0xA0, (name, f['first_frame_off'])
            assert all(s > 0 for s in f['sizes']), name
            assert f['len'] == 0xA0 + sum(f['sizes']), name
    assert n_files == EXPECTED_FILES, n_files
    assert n_frames == EXPECTED_FILES * EXPECTED_FRAMES_PER_FILE, n_frames
    # ms per frame as SKDN_InitVideo computes it: 1000 // fps
    assert 1000 // EXPECTED_FPS == 66
    print('selfcheck ok: %d files, %d frames, dirs %s, sizes %s, fps %d, 0x20 table + 8-byte tail'
          % (n_files, n_frames, sorted(EXPECTED_DIRS), EXPECTED_SIZES, EXPECTED_FPS))


def main(argv):
    if argv and argv[0] == '--selfcheck':
        selfcheck()
        return
    root = argv[0] if argv else DEFAULT_DIR
    if not os.path.isdir(root):
        print('no such folder: ' + root)
        sys.exit(1)
    report(root)


if __name__ == '__main__':
    main(sys.argv[1:])
