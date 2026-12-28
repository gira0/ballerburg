# Image <-> WebP helper for the asset bundle (node tools only; the page decodes with createImageBitmap).
#   python3 -I scripts/image-webp.py rgba <w> <h> <quality|exact>   raw RGBA on stdin  -> WebP on stdout
#   python3 -I scripts/image-webp.py bmp <quality>                  a BMP file on stdin -> u32 w, u32 h, WebP
#   python3 -I scripts/image-webp.py decode                         WebP on stdin -> u32 w, u32 h, raw RGBA
# "exact" is lossless and keeps the colour under alpha 0 (ffmpeg's libwebp does not); a number is lossy WebP.
import io
import struct
import sys
from PIL import Image

def encode(im, mode):
    out = io.BytesIO()
    if mode == 'exact':
        im.save(out, 'WEBP', lossless=True, exact=True, method=6)
    else:
        im.save(out, 'WEBP', quality=int(mode), method=4)
    return out.getvalue()

cmd = sys.argv[1]
if cmd == 'rgba':
    w, h = int(sys.argv[2]), int(sys.argv[3])
    raw = sys.stdin.buffer.read()
    if len(raw) != w * h * 4:
        sys.exit('raw RGBA size does not match width and height')
    sys.stdout.buffer.write(encode(Image.frombytes('RGBA', (w, h), raw), sys.argv[4]))
elif cmd == 'bmp':
    im = Image.open(io.BytesIO(sys.stdin.buffer.read())).convert('RGBA')
    sys.stdout.buffer.write(struct.pack('<II', *im.size) + encode(im, sys.argv[2]))
elif cmd == 'decode':
    im = Image.open(io.BytesIO(sys.stdin.buffer.read())).convert('RGBA')
    sys.stdout.buffer.write(struct.pack('<II', *im.size) + im.tobytes())
else:
    sys.exit('unknown command ' + cmd)
