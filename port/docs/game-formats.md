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

## Images (24 decoded game images, 8.76 MB as PNG; visible-pixel PSNR, 99 = exact)

| format | size vs PNG | visible PSNR (min / median) | decode, 24 files | browser support |
|---|---|---|---|---|
| PNG (current) | 1.00 | exact | - | universal |
| WebP lossless | 0.69 | exact (99 / 99) | 2.0 s | universal |
| AVIF lossless (4:4:4) | 0.65 | exact (99 / 99) | 2.8 s | Chrome, Edge, Firefox, Safari 16+ |
| JPEG XL lossless | 0.66 | exact, also in hidden pixels | 5.0 s | Chrome 155 decodes it by default (Oct 2026, [Chrome blog](https://developer.chrome.com/blog/jpeg-xl-in-chrome)); Safari yes; Firefox announced support (Firefox 157), check before relying on it |
| WebP q90 | 0.12 | 32.5 / 35.3 dB (minor loss) | 1.9 s | universal |
| JPEG XL distance 1 | 0.11 | 26.5 / 33.5 dB (visible loss) | 2.1 s | as above |

The page does not read images/ yet, so this changes nothing in the bundle today. If images are loaded later, lossless
AVIF or WebP (about 35% smaller) is the no-loss default; WebP q90 is a minor-loss option with 88% saving.

## Recommendation for the bundle

- Keep MP3 for sound and VP9 for video in the default bundle (no change in quality or support).
- Offer AV1 (CRF 40) as the video option after a support check in the page: about 60% smaller video.
- Images: lossless AVIF or WebP when the page starts reading them; no re-encode of the mp3 or the game's own formats.
- The Graphics .tex (118 MB) and the cpr records (204 MB) are the big parts; both need a loader change before any format change.
