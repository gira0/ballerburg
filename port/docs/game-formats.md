# Game-ready formats: measured (P8.7f, 2026-12-26)

Measured on this machine with ffmpeg 6.1 (libopus, libvorbis, flac, libsvtav1, libaom, libwebp, libjxl) on the game's
own files: 8 music and speech files from Sound/ (mp3), one converted video (DickeLuise.webm, 640x360, 15 fps, 150 frames),
24 random images from the converted archive (decoded PNGs). Scripts: `scripts/format-tests/`. No game bytes are in this file.

## Where the bytes are

| part | files | size | format now |
|---|---|---|---|
| Sound (music, speech) | 646 mp3 | 114.2 MB | MP3 (lossy source) |
| Graphics (3D textures) | 51 .tex | 118.4 MB | the game's own format; needs loader work to change |
| Main.cpr records (levels, text, sprite data) | 2385 | 203.9 MB | the game's own formats (images inside are decoded to PNG only in images/, which the page does not read yet) |
| Videos | 15 webm | 50.2 MB | VP9 + Opus (converted from the game's Bink files) |
| Speech films (Videos/*.sks) | 112 | 11.4 MB | the game's own format |

Decode times in the audio and video tables are ffmpeg process times (decoder plus start-up), not browser decode times.

## Audio (8 files, 3-7 s each, SNR against the current mp3 decode; higher is closer)

| format | size vs mp3 | SNR | decode | notes |
|---|---|---|---|---|
| MP3 (current) | 1.00 | reference | 0.06-0.09 s | universal, lossy source |
| Opus 96 kbit | 0.92 | 22-28 dB | 0.07-0.11 s | re-encoding a lossy source: small gain, audible generation loss |
| Opus 64 kbit | 0.63 | 19-24 dB | 0.08-0.10 s | clear loss in the waveform |
| Vorbis q4 | 0.64 | 17-25 dB | 0.08-0.11 s | clear loss |
| FLAC | 5-8x bigger | ~98-103 dB | 0.05-0.08 s | lossless of the mp3 decode; grows the bundle |

Decision: keep MP3. Every re-encode of the mp3 loses quality for a small or no saving; FLAC is far too big.

## Video (one 150-frame clip; PSNR and SSIM against the current VP9 webm)

| format | bytes | size vs current | PSNR dB | SSIM | decode |
|---|---|---|---|---|---|
| VP9 CRF 32 (current quality class) | 487 KB | 1.00 (current file 636 KB) | 28.6 | 0.868 | 0.20 s |
| VP9 CRF 40 | 249 KB | 0.51 | 28.6 | 0.868 | 0.17 s |
| AV1 (SVT) CRF 40 | 180 KB | 0.37 | 28.7 | 0.874 | 0.23 s |
| AV1 (SVT) CRF 50 | 93 KB | 0.19 | 28.8 | 0.873 | 0.20 s |

The PSNR is low for all because the source already carries the loss of the original Bink video; the comparison is what
matters. One clip only: a fuller test needs more clips. AV1 at CRF 40 gave the same quality as VP9 with about 37% of the
size. Decode is fine on desktop; phones need AV1 hardware decode (recent devices). Browser support: AV1 in webm is
supported by current Chrome, Edge, Firefox and Safari; older phones need VP9. A switch needs a canPlayType check in the
page and both files (or VP9 only). Not switched yet: a decision for Simon.

## Images (24 decoded game images, seed 1, 8.76 MB as PNG)

Measured in headless Chromium 159 (`scripts/format-tests/img_browser_bench.cjs`, files from `img_encode.py`). Each
decode is `createImageBitmap` with no colour or alpha conversion, the same options for the PNG reference and the encoded
file; the median of 7 decodes per image. "exact" compares every pixel that is visible (alpha > 0) in either image.

| format | size vs PNG | exact images (of 24) | visible PSNR min / median | median decode per image |
|---|---|---|---|---|
| PNG (current) | 1.00 | reference | - | 1.5 ms |
| WebP lossless | 0.69 (-31%) | 24 | exact | 1.8 ms |
| JPEG XL lossless | 0.66 (-34%) | 24 | exact | 11.4 ms |
| WebP q90 | 0.12 (-88%) | 1 | 25.3 / 34.5 dB (minor loss) | 2.3 ms |
| JPEG XL distance 1 | 0.11 (-89%) | 0 | 6.6 / 32.0 dB (visible loss, worst image much worse) | 3.7 ms |
| AVIF lossless (ffmpeg, libaom) | 0.98 (default) or 0.65 (4:4:4) | 8 or 0 | 2.7 / 6.6-9.3 dB | 7-8 ms |

- JPEG XL is decoded by Chromium 159 itself. Chrome 155 decodes it by default ([Chrome blog](https://developer.chrome.com/blog/jpeg-xl-in-chrome)); whether Chromium's decoder is the Rust `jxl-rs` library was not checked here. The encoder used is ffmpeg's libjxl. `jxl-rs` was not run natively.
- AVIF: our ffmpeg/libaom encode does not decode to the same pixels in Chromium (the alpha channel of the RGBA source is not kept as encoded). The earlier "AVIF lossless 0.65, exact" line came from ffmpeg's own decoder on a different setting and was wrong for the browser. AVIF is not recommended until a correct encode is tested.
- The lossy JPEG XL worst image (6.6 dB) is most likely at nearly transparent edges; not investigated.

## Recommendation for the bundle

Chosen by Simon (2026-12-26): VP9 for video and JPEG XL for images. Which JPEG XL setting (lossless or a lossy distance) and the progressive or lazy-loading options are being researched in a separate thread.


- Keep MP3 for sound and VP9 for video in the default bundle (no change in quality or support). Decided by Simon (2026-12-26): VP9 for now, since the AV1 comparison is one clip.
- Offer AV1 (CRF 40) as the video option after a support check in the page: about 60% smaller video.
- Images: lossless WebP or JPEG XL when the page starts reading them (both exact in Chromium; WebP decodes faster, JPEG XL is smaller); no re-encode of the mp3 or the game's own formats.
- The Graphics .tex (118 MB) and the cpr records (204 MB) are the big parts; both need a loader change before any format change.
