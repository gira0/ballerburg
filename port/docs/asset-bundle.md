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

## Compression (deflate, added 2026-12-26)

An asset whose zlib (deflate) form is at most 90% of its size is stored compressed: `codec: "deflate"`, `len` = stored
bytes, `size` = content bytes. The reader decompresses it with `DecompressionStream("deflate")` when the file is handed to
the page, so the page gets the same bytes as from the folder. Round trip checked for every asset (`bundle-check.mjs`).

| | before | after |
|---|---|---|
| bundle file | 470.1 MB | 392.8 MB |
| headless Chromium pick to loaded (2 runs) | 1.1 s (folder pick 1.1 s) | 2.4 s |

Where the saving is: the 428 TGA records (73 MB, deflate to 26%), the Graphics textures (118 MB, about 75%), and the
other records. The 231 JPEG records (101 MB) do not compress further. Lossless WebP of the TGA pixels would be about 16%
of the TGA size (sample of 20), against 26% for deflate; not done, because the TGA bytes have to be rebuilt exactly.

Not done yet: a format change for the images (JPEG XL or WebP), which needs the page to decode them and rebuild the
original bytes. Deflate would save about 46 MB of the Main.cpr records (175 MB unique, 128 MB
deflated), but the page would then inflate each file when it is read, so it is a later codec (`codec` in the header).
