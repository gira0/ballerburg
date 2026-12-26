# JPEG XL options for the game images (P8.7g, 2026-12-26)

Question (Simon, 2026-12-26): which JPEG XL settings should the port's images use, and do progressive display and
other options help? Images are the game's decoded sprites and textures (the `extracted_out/port/images` set made by
`npm run assets`). No game bytes are in this file or in the PR; the numbers are sizes and timings.

Recommendation first: **lossless JPEG XL, encoded with `cjxl -d 0 -e 9 --modular_palette_colors=0`.** It is 42% smaller
than the PNG set, every pixel matches the PNG in Chromium, and it decodes in about 8 ms per image. Do not use `-p`
(progressive/responsive), it makes files bigger and Chromium cannot decode some of them. Lossy JPEG XL is not
recommended for these sprites (partly transparent pixels change, see below). Progressive display was not seen in
Chromium at all.

## Setup

- Sample: 48 images picked with `random.seed(1)` from the 690 decoded PNGs (sorted names). PNG total 18.83 MB.
  The earlier round used 24 images and ffmpeg's libjxl; its figures are not reused here.
- Encoder: `cjxl` 0.7.0 (libjxl, from the `libjxl-tools` package). It has the options used below. ffmpeg's libjxl
  wrapper exposes only effort and distance, which is why it was not used this time.
- Browser: Chromium 159.0.8154.112 (headless, Playwright). Decode is `createImageBitmap` with no colour or alpha
  conversion, the same options for the PNG and the JPEG XL file. "exact" = every pixel (RGBA) equal to the PNG
  decoded by the same browser. The lossy PSNR is taken over the pixels that are visible (alpha > 0) in either image.
- Scripts: `port/scripts/format-tests/jxl_options.py` (encode, sets `core`, `prog`, `tune`) and
  `img_browser_bench.cjs` (browser decode and pixel check, from PR 674), and `jxl_progressive_check.cjs` (display
  while the file is still arriving).

## Lossless (48 images, Chromium 159)

| setting | total bytes | vs PNG | exact images | median decode per image | encode, 48 images |
|---|---|---|---|---|---|
| PNG (current) | 18,832,214 | 100% | reference | 0.8 ms | - |
| `-d 0 -e 7` (default) | 11,489,760 | 61% | 48/48 | 7.6 ms | 31 s |
| `-d 0 -e 9` | 11,139,134 | 59% | 48/48 | 8.6 ms | 312 s |
| `-d 0 -e 7 --modular_palette_colors=0` | 11,191,948 | 59% | 48/48 | 7.8 ms | 30 s |
| `-d 0 -e 7 --modular_palette_colors=0 -g 3` | 11,100,192 | 59% | 48/48 | 7.9 ms | 24 s |
| `-d 0 -e 9 --modular_palette_colors=0` | **10,935,067** | **58%** | **48/48** | 8.2 ms | 331 s |
| `-d 0 -e 7 -p` (progressive, responsive) | 18,132,528 | 96% | **42/48, 6 refused** | 7.6 ms (42 files) | 26 s |
| `-d 0 -m 1 -R 1` (responsive) | 18,132,528 | 96% | 42/48, 6 refused | 7.4 ms (42 files) | 26 s |

Notes:
- The palette makes the default lossless files about 2.6% bigger on this set; turning it off helps. `-g 3` costs 1.5%
  and encodes much faster than `-e 9`.
- `-p` on lossless input is the responsive modular mode. The output is 60% bigger than the default file and the
  files are byte-identical to `-m 1 -R 1`. Chromium 159 refuses 6 of the 48 files with "The source image could not be
  decoded" (`entries_01ad0fc0_s15`, `Hoellenorgel`, `Medaille_silber`, `gewonnen3`, `medaillen_bck`, the `Steinblende_Vulkan`
  texture). djxl (libjxl 0.7) decodes all 48, so this is a decoder difference, not a bad file. Not investigated further
  (the cause is not known; it is not a reason to use `-p`).

## Lossy (VarDCT or modular, Chromium 159)

| setting | total bytes | vs PNG | median PSNR dB | worst PSNR dB | median decode | encode, 48 |
|---|---|---|---|---|---|---|
| `-d 0.5 -e 7` | 3,283,089 | 17% | 35.1 | 7.0 | 2.6 ms | - |
| `-d 1 -e 7` | 2,101,694 | 11% | 32.2 | 6.6 | 2.8 ms | 5 s |
| `-d 1 -e 7 --keep_invisible=1` | 2,116,747 | 11% | 32.5 | 13.7 | 2.7 ms | 4 s |
| `-d 1 -e 3` | 2,195,104 | 12% | 33.3 | 6.6 | 2.0 ms | 3 s |
| `-d 1 -e 9` | 2,145,731 | 11% | 32.3 | 6.6 | 2.7 ms | 47 s |
| `-d 2 -e 7` | 1,322,490 | 7% | 30.2 | 7.3 | 2.9 ms | 4 s |
| `-d 1 -m 1` (modular lossy) | 2,524,518 | 13% | 31.9 | 6.6 | 3.9 ms | 8 s |

Why lossy is not used: 33 of the 48 images have partly transparent pixels (sprites with soft edges). The alpha channel is
coded lossy too, so alpha values move by up to 8 to 16 levels (checked with djxl on the worst images). The worst image
(a font sprite, 9% partly transparent) falls to 7.5 dB, and `--keep_invisible=1` lifts it to 38.4 dB by keeping the
colour under transparent pixels, but the alpha error stays. cjxl 0.7 has no option to code the alpha losslessly while
the colour is lossy (the library's extra-channel distance is not exposed here). The lossy files are about 5 times
smaller than the lossless ones, so this is worth revisiting if a bundle wants lossy colour for opaque images only.

## Progressive and partial display

Lossy progressive settings (`-p`, `--progressive_dc=1`, `--progressive_dc=2 --progressive_ac`, `--progressive_ac`,
`--qprogressive_ac`), one 800 x 600 image, Chromium 159:

| setting | bytes | vs `-d 1 -e 7` | bench: decodable, exact | progressive display seen? |
|---|---|---|---|---|
| `-d 1 -e 7` (no progressive) | 2,101,694 | 1.00 | 48/48 decodes | no |
| `--progressive_ac` | 2,101,694 | 1.00 (files identical to the one above, 48 of 48) | 48/48 | no |
| `--progressive_dc=1` | 2,102,150 | 1.00 | 48/48 | no |
| `--progressive_dc=2 --progressive_ac` | 2,258,229 | 1.07 | 48/48 | no |
| `--qprogressive_ac` | 2,101,694 | 1.00 | 48/48 | not run |

Test (`jxl_progressive_check.cjs`): the file is served in four chunks (15%, 40%, 70%, 100%) with 1.5 s pauses. Every
200 ms the `<img>` is drawn to a canvas and compared with the finished picture. Chromium 159 shows the size of the image
from the header after about 210 ms, but no pixels until the last chunk arrives (about 4.6 s). This was the same for
lossless, plain lossy and all the progressive lossy settings. So in Chromium's `<img>` path, progressive files give no
early preview. Firefox was not tested for progressive display (see below).

Other settings: the cjxl 0.7 options list has no decoder-speed option (`--faster_decoding` is not in this version), no
resampling option that changes the lossless output, and no separate alpha distance. Responsive lossless (`-p`) is the
only "progressive" option that changes the lossless file, and it is the one that breaks in Chromium.

## Browsers (what is verified and what is not)

- Chromium 159 (headless here): decodes all JPEG XL files from this test except the 6 responsive lossless files above.
  Verified by measurement.
- Firefox 162 on Android (Pixel 10 Pro XL, 2026-12-26, Simon's phone, `serve-bench.cjs` on his Wi-Fi): **decodes
  JPEG XL**. Both variants decode, and the pixels match the PNG exactly for 48 of 48 images:

  | variant | MB | decode per image | exact | not decodable |
  |---|---|---|---|---|
  | `jxl-ll-e9-nopal` | 10.97 | 11.0 ms | 48/48 | 0 |
  | `jxl-ll-e7-nopal-g3` | 11.13 | 10.0 ms | 48/48 | 0 |

  Not checked on the phone: progressive display (the Chromium test only), and the lossy and progressive files.
  Firefox desktop was not tested. Search results disagreed on when Firefox turned JPEG XL on (152 built but off, 158
  reported default-on); the phone result shows 162 has it on.
- iPhone (Safari, reported by Simon 2026-12-26): **progressive JPEG XL stays blank**, the picture never appears. The
  progressive files were not tested on Safari here (no WebKit in this container). Do not use progressive JPEG XL on
  iPhone. The non-progressive lossless set works on iPhone (reported by Simon 2026-12-26, 23:09).
- Firefox on PC (reported by Simon 2026-12-26, 23:06): the JPEG XL pages work, including the progressive files. Not
  measured here, only a report from Simon's own run.
- Chrome (desktop): full support, no issues (reported by Simon 2026-12-26, 23:21). Chromium 159 was measured here.
- Safari on desktop: not tested, no Safari desktop is available (Simon: skip).
- Chrome on iPhone: progressive JPEG XL stays blank (Simon, 2026-12-26, 23:36). iOS browsers all use WebKit.
- To test the phone: `port/scripts/format-tests/serve-bench.cjs <folder>` serves a folder on the local Wi-Fi with the
  bench page. The folder holds game-derived images, so it must be built and served on Simon's own network, not
  published. Suggested folder: `jxl-tune` (2 variants, 48 images).

## Decision

1. Images: lossless JPEG XL, `-d 0 -e 9 --modular_palette_colors=0` (58% of PNG, exact in Chromium). If the one-time
   encode time (about 80 minutes for all 690 images, estimated from 331 s per 48) is too long, use
   `-e 7 --modular_palette_colors=0 -g 3` (59%, 24 s per 48).
2. Do not use `-p` or `--progressive_*` for these images: bigger, and Chromium refuses some files.
3. Do not use lossy JPEG XL for sprites with alpha. Revisit only for opaque images, after a visual check.
4. Lazy loading is a page choice and works with any format (load each image when the screen needs it, or read from
   the bundle on demand). It is not a JPEG XL option. The bundle (PR 674) loads all files from one file, so this needs
   a loader change, not a format change.
5. Firefox 162 on Android decodes the lossless choice exactly (48/48), and the non-progressive lossless set works on
   iPhone (Simon's report), so the recommendation holds on both phones.

## Open

- Why Chromium 159 refuses 6 lossless responsive files that djxl decodes (not investigated).
- Chrome on Android (not tested). Progressive JPEG XL is blank in Chrome on iPhone too (Simon, 2026-12-26, 23:36):
  iOS browsers use WebKit, so this is expected.
- Alpha in lossy JPEG XL with cjxl 0.7: no setting found.
