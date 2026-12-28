# One-file asset bundle (P8.7e)

`npm run bundle` writes `extracted_out/port/ballerburg.bbas`, one file with everything the page reads from the game
folders: the converted Main.cpr (`port/cpr`), the converted videos (`port/videos`), `Ballerburg.exe`, the Graphics
folder (`Graphics/*.tex`), the Sound folder (`Sound/**/*.mp3`) and the Videos speech files (`Videos/**/*.sks`).
The menu page takes it with one pick ("Choose asset bundle"). Nothing is uploaded; the file stays on the user's computer.

## Build

```bash
npm run assets             # cpr and videos, needs the media (./setup.sh)
npm run bundle             # writes extracted_out/port/ballerburg.bbas
npm run bundle -- --override <folder> --out <file>
                           # a higher layer: files of <folder> under their page paths, e.g. Graphics/x.tex
node scripts/bundle-check.mjs    # reads every asset back and compares its SHA-256
node scripts/bundle-page-check.cjs <bbas> <game folder>   # headless: the menu page gets the same files
```

## Format BBAS, version 1

| bytes | content |
|---|---|
| 0-3 | `BBAS` |
| 4-7 | header length N, uint32 little endian |
| 8 .. 8+N | header: UTF-8 JSON `{format, version, layer, assets}` |
| 8+N .. | payload: each distinct content once; an asset's `off` counts from the start of the payload |

An asset is `{id, path, off, size, sha256}`. `path` is where the page reads the file (relative to the game folder, `/`
separated, no `..`). `id` is the stable name: `cpr:<record name, lower case>` for a Main.cpr record, otherwise the path.
Equal contents are stored once and share `off`.

## Layers and overrides

A bundle has a `layer` (0 is the base). `resolveBundles()` applies bundles by layer (then by order). An asset of a
higher layer replaces the asset with the same `id` or the same `path`. So a better texture is shipped as a small
override bundle with `layer` 1 that names the file by its path (`Graphics/...`); the base bundle is not rebuilt.
The page never assumes the size of a file: it reads whatever the bundle holds.

## Reading

`openBundle()` reads the 8 bytes and the header only. Each asset is a slice of the picked file (`File.slice`), read
when used. The page turns the assets into File objects with `webkitRelativePath = "bundle/<path>"`, so the same code as
the game-folder pick handles them (`src/gameFolder.ts`).

## Measured (this machine, 2026-12-26)

| | folder pick (game folder) | one bundle |
|---|---|---|
| files the user picks | 1 folder, 3210 files | 1 file |
| bytes | 499.5 MB (equal contents counted twice) | 470.1 MB (equal contents stored once, 30 MB less) |
| Chromium, headless, pick to "Game files loaded" with all inputs set (3 runs, 2 per way) | 1.22 s, 1.53 s | 1.06 s, 1.06 s |
| `bundle-check.mjs` (Node): open the header | - | 7 ms (median) |

## Compression (added 2026-12-26, extended 2026-12-28)

Three codecs, chosen per asset by the builder (`port/src/bundleCli.ts`). `codec` in the header says which:

- `deflate`: an asset whose zlib form is at most 90% of its size. The reader decompresses it with
  `DecompressionStream("deflate")`; the page gets the same bytes as from the folder.
- `tga-webp`: an uncompressed TGA picture as lossless WebP of its pixels. The builder keeps the TGA header and footer in
  the header (`tga`), rebuilds the file byte for byte on load (`port/src/tga.ts`), and only uses WebP when that rebuild
  matches the file exactly. The WebP is written with PIL's exact mode (`port/scripts/image-webp.py`), because ffmpeg's
  libwebp changes the colour under alpha 0.
- `tex-webp`: a texture set (`Graphics/*.tex`). Its 24-bit BMP pictures are lossy WebP at quality 90 (chosen by the
  project owner, 2026-12-28). On load, each picture is decoded and written back as a 24-bit BMP, so the page reads the
  same record layout (`port/src/tex.ts`). Not byte-equal to the media; the node check compares the record ids and kinds.

Round trip: deflate assets and TGA files are checked byte for byte (`bundle-check.mjs`); the texture sets are checked by
record (ids and kinds equal to the media). Headless Chromium checks both ways (`bundle-page-check.cjs`).

| | before | after |
|---|---|---|
| bundle file | 470.1 MB (no codec) | 321.0 MB (deflate 392.8 MB, then TGA WebP and q90 textures) |
| TGA records | 73.8 MB raw, 26.9 MB deflate | 18.7 MB WebP (exact) |
| texture sets | 118.4 MB raw, about 84 MB deflate | 13.3 MB (pictures as q90 WebP, other records deflate) |
| headless Chromium pick to loaded (2 runs) | folder pick 1.4-1.6 s | bundle 3.8-4.0 s, remembered after reload |

Not done: JPEG records (101 MB, already compressed, would need JPEG XL lossless recompression and a JXL decoder in the
browser), MP3 (114 MB), videos (VP9, 50 MB). Other compressors (brotli, zstd, xz) were measured on samples: brotli
is the best of them, a few percent under deflate, but the browser has no native decoder for it, so deflate stays.
