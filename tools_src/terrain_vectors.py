#!/usr/bin/env python3
"""Golden vectors for the terrain mesh, its light, the sky and the trees of the 3D view (P8.4o): the original, emulated.

Usage: python3 -I tools_src/terrain_vectors.py [--write | --selfcheck] [EXE]        (needs `pip install unicorn`)
       python3 -I tools_src/terrain_vectors.py --levels CPR_ENTRIES OUT_DIR [EXE]    (also needs Pillow)

Runs these functions of the user's own Ballerburg.exe:
  0x480870  draws the ground in 16 x 16 chunks, with 0x480370 (one chunk) and 0x480190 (its box): corners, texture
            corners, triangles and texture of every cell, read from the calls to the renderer
  0x43725e  the loader's loop that fills the 256 light tiles from the decoded level picture (card with MODULATE2X)
  0x44d500  up to 0x44d7e8: the colours of all corners and the eight sky colours for the clock and the day setting
  0x4013f0  the trees, stored by 0x44d0c0
  0x44d3a0  what a hit does to the trees
Without --levels all input is made up, so the golden file holds no game data; port/test/terrainOriginal.test.ts replays
it. With --levels the input is the 28 levels of the user's archive (converted by tools_src/cpr_extract.py) and the
original's answers go to OUT_DIR, which port/scripts/terrain-original-check.mjs compares with the port. OUT_DIR holds
game data: never commit it.
"""
import argparse
import hashlib
import io
import json
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GOLDEN = ROOT / "tools_src/golden/terrain.json"
IMAGE_BASE = 0x400000
GRID, CELLS = 128, 127
# Globals of the EXE.
HEIGHTS, TEX_TABLE, FLAGS = 0x569490, 0x561490, 0x2187AF0
HEIGHT_PTR, TEX_PTR, FLAG_PTR = 0x2398518, 0x237F3D0, 0x2399870
TEXTURES, CHUNKS, CORNERS, ALPHA, LIGHT, SKY = 0x218F688, 0x22172A8, 0x2173AF0, 0x2183AF0, 0x573A10, 0x572210
SKY_OUT, CLOCK, LEVEL_INDEX, DAY_SETTING, MODULATE2X, MAP_VIEW = 0x2173AD0, 0x2378C58, 0x2378C77, 0x2399975, 0x2191E5C, 0x2191E7C
TURNS = 0x52A9C0
RNG, TREE_ROOT, TREE_COUNT, TREE_PTRS, TREES, TREE_SIZE = 0x53C3B8, 0x2192060, 0x21D6118, 0x218AEF0, 0x2192118, 0x44
# Functions and wrappers.
DRAW_GROUND, PAINT, PAINT_END, LOAD_LIGHT, LOAD_LIGHT_END = 0x480870, 0x44D500, 0x44D7E8, 0x43725E, 0x437375
SCATTER, BURN = 0x4013F0, 0x44D3A0
MALLOC, FREE, VISIBLE, SET_VERTICES, DRAW, SET_TEXTURE = 0x4D2B3F, 0x4D2B68, 0x4A1A60, 0x4A1A50, 0x4A1A20, 0x4A2500
PAGE_WIDTH, TILE_WIDTH = 0x51A67C, 0x51A680
TEXTURE_BASE = 1000
# A card that takes 1024 pixel textures: the loader packs seven 128 pixel ground tiles with their borders into a page.
PAGE, TILE = 1024, 128
STACK, RETURN, SCRATCH, SCRATCH_SIZE = 0x3000000, 0x3100000, 0x4000000, 0x2000000
LIGHT_EDGE = 2048


class Machine:
    def __init__(self, exe):
        import unicorn
        import unicorn.x86_const as x86
        self.x86 = x86
        data = Path(exe).read_bytes()
        pe = struct.unpack_from("<I", data, 0x3C)[0]
        count, opt = struct.unpack_from("<H", data, pe + 6)[0], struct.unpack_from("<H", data, pe + 20)[0]
        self.uc = uc = unicorn.Uc(unicorn.UC_ARCH_X86, unicorn.UC_MODE_32)
        size = struct.unpack_from("<I", data, pe + 24 + 56)[0]
        uc.mem_map(IMAGE_BASE, (size + 0xFFFF) & ~0xFFFF)
        for i in range(count):
            _, _, va, raw_size, raw = struct.unpack_from("<8s4I", data, pe + 24 + opt + 40 * i)
            uc.mem_write(IMAGE_BASE + va, data[raw:raw + raw_size])
        for at, length in ((STACK, 0x10000), (RETURN, 0x1000), (SCRATCH, SCRATCH_SIZE)):
            uc.mem_map(at, length)
        self.heap, self.draws, self.vertices, self.uv_table, self.current, self.uvs = SCRATCH, [], None, None, 0, None
        for at, handler in ((MALLOC, self.malloc), (FREE, lambda a: 0), (VISIBLE, lambda a: 1),
                            (SET_VERTICES, self.set_vertices), (SET_TEXTURE, self.set_texture), (DRAW, self.draw)):
            uc.hook_add(unicorn.UC_HOOK_CODE, self.stub, handler, begin=at, end=at)

    # ---- plumbing ----

    def stub(self, uc, at, size, handler):
        esp = uc.reg_read(self.x86.UC_X86_REG_ESP)
        args = struct.unpack("<8I", uc.mem_read(esp + 4, 32))
        uc.reg_write(self.x86.UC_X86_REG_EAX, handler(args) or 0)
        uc.reg_write(self.x86.UC_X86_REG_EIP, self.u32(esp))
        uc.reg_write(self.x86.UC_X86_REG_ESP, esp + 4)

    def u32(self, at):
        return struct.unpack("<I", self.uc.mem_read(at, 4))[0]

    def w32(self, at, *values):
        self.uc.mem_write(at, struct.pack("<%dI" % len(values), *(v & 0xFFFFFFFF for v in values)))

    def call(self, function, *args):
        esp = STACK + 0x8000
        self.w32(esp, RETURN, *args)
        self.uc.reg_write(self.x86.UC_X86_REG_ESP, esp)
        self.uc.emu_start(function, RETURN)

    def malloc(self, args):
        at, self.heap = self.heap, self.heap + ((args[0] + 0x1F) & ~0xF)
        self.uc.mem_write(at - 4, struct.pack("<I", 0x750064))   # the heap header the scatter reads (P8.3ha)
        return at

    def free(self):
        self.heap = SCRATCH + 0x10

    # ---- the ground ----

    def set_vertices(self, args):
        vertices, count, uv_table, uv_count, uvs, uv_entries = args[:6]
        assert count == 81 and uv_entries == 256
        self.vertices = bytes(self.uc.mem_read(vertices, 16 * count))
        self.uv_table = struct.unpack("<%df" % uv_count, self.uc.mem_read(uv_table, 4 * uv_count))
        self.uvs = bytes(self.uc.mem_read(uvs, 3 * uv_entries))

    def set_texture(self, args):
        self.current = args[0]

    def draw(self, args):
        indices, triangles = args[0], args[1]
        for t in range(triangles):
            corners = []
            for i in self.uc.mem_read(indices + 3 * t, 3):
                vertex, u, v = self.uvs[3 * i:3 * i + 3]
                x, y, z, colour = struct.unpack_from("<3fI", self.vertices, 16 * vertex)
                # Where in its own tile the corner samples, 0..1: the page holds tiles of 144 pixels with 8 of border.
                corners.append((x, y, z, colour, *((self.uv_table[i] * PAGE - 8) % (TILE + 16) / TILE for i in (u, v))))
            self.draws.append((self.current, corners))

    def ground(self, pln):
        """Draws the ground of a level. Gives the bytes of canonical_mesh() in the port's terms."""
        assert len(pln) == 4 + 4 * GRID * GRID
        self.free()
        heights = struct.unpack_from("<%dh" % (GRID * GRID), pln, 4)
        self.uc.mem_write(HEIGHTS, struct.pack("<%dH" % (GRID * GRID), *((-h) & 0xFFFF for h in heights)))
        self.uc.mem_write(TEX_TABLE, pln[4 + 2 * GRID * GRID:])
        self.w32(HEIGHT_PTR, HEIGHTS)
        self.w32(TEX_PTR, TEX_TABLE)
        for i in range(256):                      # handle, atlas column, atlas row
            self.w32(TEXTURES + 12 * i, TEXTURE_BASE + i, 0, 0)
        self.w32(PAGE_WIDTH, PAGE)
        self.w32(TILE_WIDTH, TILE)
        # The colour of a corner is its own number here, so that the calls tell which corner a vertex came from.
        self.uc.mem_write(CORNERS, struct.pack("<%dI" % (GRID * GRID), *range(GRID * GRID)))
        self.uc.mem_write(CHUNKS, bytes(28 * 256))
        self.draws = []
        self.call(DRAW_GROUND)
        cells = {}
        for texture, corners in self.draws:
            first = min(c[3] for c in corners)
            cells.setdefault(first, []).append((texture, corners))
        out = io.BytesIO()
        assert len(cells) == CELLS * CELLS and len(self.draws) == 2 * CELLS * CELLS
        for row in range(CELLS):
            for col in range(CELLS):
                for texture, corners in cells[row * GRID + col]:
                    out.write(struct.pack("<H", texture))
                    for x, y, z, colour, u, v in corners:
                        out.write(struct.pack("<3fH2f", x, y, z, colour, u, v))
        return out.getvalue()

    # ---- light and sky ----

    def load_light(self, pixels):
        """The loader's loop over the decoded picture, 32 bits a pixel, top row first."""
        assert len(pixels) == 4 * LIGHT_EDGE * LIGHT_EDGE
        self.uc.mem_write(SCRATCH + 0x1000000, pixels)
        self.w32(MODULATE2X, 1)
        esp = STACK + 0x8000
        self.w32(esp + 0x54, SCRATCH + 0x1000000)
        self.uc.reg_write(self.x86.UC_X86_REG_ESP, esp)
        self.uc.emu_start(LOAD_LIGHT, LOAD_LIGHT_END)

    def paint(self, alpha, sky, setting, clock):
        """(colours of the 16384 corners, the eight sky colours), 4 bytes each, red first."""
        self.uc.mem_write(ALPHA, alpha)
        self.uc.mem_write(SKY, sky)
        self.uc.mem_write(LEVEL_INDEX, b"\0")
        self.uc.mem_write(DAY_SETTING, bytes([setting]))
        self.w32(CLOCK, clock)
        self.w32(MAP_VIEW, 0)
        esp = STACK + 0x8000
        self.uc.reg_write(self.x86.UC_X86_REG_ESP, esp)
        self.uc.emu_start(PAINT, PAINT_END)
        # The renderer's colours are ARGB words: blue is the first byte.
        out = []
        for at, count in ((CORNERS, GRID * GRID), (SKY_OUT, 8)):
            colours = bytearray(self.uc.mem_read(at, 4 * count))
            colours[0::4], colours[2::4] = colours[2::4], colours[0::4]
            out.append(bytes(colours))
        return out

    # ---- trees ----

    def plant(self, density, pln, seed):
        self.free()
        assert len(density) == 0x3000
        heights = struct.unpack_from("<%dh" % (GRID * GRID), pln, 4)
        self.uc.mem_write(HEIGHTS, struct.pack("<%dH" % (GRID * GRID), *((-h) & 0xFFFF for h in heights)))
        self.w32(HEIGHT_PTR, HEIGHTS)
        grids, sums = self.malloc((0x3000,)), self.malloc((40000,))
        self.uc.mem_write(grids, density)
        root = self.malloc((0x200,))
        self.w32(TREE_ROOT, root)
        self.w32(TREE_COUNT, 0)
        self.w32(RNG, seed)
        self.call(SCATTER, grids, sums, 2000)
        return self.trees()

    def trees(self):
        out = []
        for i in range(self.u32(TREE_COUNT)):
            record = bytes(self.uc.mem_read(TREES + TREE_SIZE * i, TREE_SIZE))
            x, y, z, half_w, half_h = struct.unpack_from("<5f", record, 8)
            picture = struct.unpack_from("<I", record, 0x20)[0]
            out.append([x, y, z, half_w, half_h, picture, (self.u32(TREE_PTRS + 4 * i) - CORNERS) // 4])
        return out

    def burn(self, x, z, radius, state):
        self.call(BURN, x, z, radius, state)
        return [t[5] for t in self.trees()]


def canonical_trees(trees):
    return b"".join(struct.pack("<5fBH", *t) for t in trees)


def digest(data):
    return hashlib.sha256(data).hexdigest()


# ---- made-up input; port/test/terrainOriginal.test.ts makes the same ----

def noise(seed, length):
    """Bytes of the 32 bit generator x = x * 1664525 + 1013904223: the top byte of each step."""
    out, x = bytearray(length), seed
    for i in range(length):
        x = (x * 1664525 + 1013904223) & 0xFFFFFFFF
        out[i] = x >> 24
    return bytes(out)


def made_level(seed):
    """A .pln record: heights -2000..2000, 93 textures, all eight turns."""
    raw = noise(seed, 4 * GRID * GRID)
    heights = [(struct.unpack_from("<H", raw, 2 * i)[0] % 4001) - 2000 for i in range(GRID * GRID)]
    table = bytearray()
    for i in range(GRID * GRID):
        table += bytes([raw[2 * GRID * GRID + 2 * i] % 93, raw[2 * GRID * GRID + 2 * i + 1] % 8])
    return struct.pack("<I", GRID * GRID) + struct.pack("<%dh" % len(heights), *heights) + bytes(table)


def made_picture(seed):
    """Decoded pixels, red first: a tile of noise repeated with a step so that every tile and row differs."""
    base = noise(seed, 4 * 4099)
    return (base * (LIGHT_EDGE * LIGHT_EDGE // 4099 + 1))[:4 * LIGHT_EDGE * LIGHT_EDGE]


def renderer_pixels(rgba):
    """The same pixels as the locked surface has them, blue first."""
    out = bytearray(rgba)
    out[0::4], out[2::4] = rgba[2::4], rgba[0::4]
    return bytes(out)


CLOCKS = {0: (0, 1, 0x1F, 0x20, 0x800, 0x8FD, 0x1317, 0x1FFF, 0x2001, 0x5A3C), 1: (0, 0x1234), 2: (0x800, 0x999),
          3: (0x1800,), 4: (0, 1, 2, 3, 0x401, 0x7FF)}
SEEDS = (0, 1, 17, 28533, 40000, 65535)


def made_burns(trees, seed):
    """Hits on and near trees, some exactly on a box edge of 1024 world units."""
    raw = noise(seed, 1600)
    out = []
    for n in range(40):
        a, b, c, d = struct.unpack_from("<4H", raw, 8 * n)
        tree = trees[a % len(trees)]
        x, z = int(tree[0] * 51.2) + (b % 4097) - 2048, int(tree[2] * 51.2) + (c % 4097) - 2048
        radius = (0, 100, 1024, 1500, 3000)[d % 5]
        if n % 7 == 0:
            x &= ~0x3FF
        out.append((x, z, radius, 1 + (d >> 3) % 2))
    return out


def generate(exe):
    m = Machine(exe)
    out = {"ground": [], "light": [], "trees": []}
    # Made-up texture turns in place of the game's eight records of eight words.
    m.uc.mem_write(TURNS, struct.pack("<64I", *(v & 1 for v in noise(9, 64))))
    for seed in (1, 2):
        out["ground"].append({"seed": seed, "sha256": digest(m.ground(made_level(seed)))})
    m.load_light(renderer_pixels(made_picture(3)))
    alpha, sky = noise(4, GRID * GRID), noise(5, 256 * 24)
    for setting, clocks in CLOCKS.items():
        for clock in clocks:
            corners, domes = m.paint(alpha, sky, setting, clock)
            out["light"].append({"setting": setting, "clock": clock, "corners": digest(corners), "sky": domes.hex()})
    pln = made_level(6)
    density = bytes(v & 0x3F for v in noise(7, 0x3000))
    for seed in SEEDS:
        trees = m.plant(density, pln, seed)
        case = {"seed": seed, "count": len(trees), "sha256": digest(canonical_trees(trees)), "burns": []}
        for hit in made_burns(trees, seed + 100):
            pictures = m.burn(*hit)
            case["burns"].append({"hit": hit, "pictures": digest(bytes(pictures)),
                                  "burnt": sum(p > 2 for p in pictures)})
        out["trees"].append(case)
    return out


def levels(exe, entries, out_dir, seeds_per_level=5):
    """The original's answers for the 28 levels of the user's archive."""
    from PIL import Image
    m = Machine(exe)
    out_dir.mkdir(parents=True, exist_ok=True)
    records = {p.name.split("_", 1)[1].lower(): p for p in entries.iterdir() if "_" in p.name}

    def read(level, suffix):
        return records["level%02d.%s.bin" % (level, suffix)].read_bytes()

    for level in range(28):
        picture = Image.open(io.BytesIO(read(level, "jpg"))).convert("RGBA")
        assert picture.size == (LIGHT_EDGE, LIGHT_EDGE)
        rgba = picture.tobytes()
        (out_dir / f"level{level:02d}.rgba").write_bytes(rgba)
        pln, density = read(level, "pln"), read(level, "tre")
        (out_dir / f"level{level:02d}.ground").write_bytes(m.ground(pln))
        m.load_light(renderer_pixels(rgba))
        light = []
        for setting, clocks in CLOCKS.items():
            for clock in clocks:
                corners, sky = m.paint(read(level, "alp"), read(level, "him")[:256 * 24], setting, clock)
                (out_dir / f"level{level:02d}.light-{setting}-{clock}").write_bytes(corners)
                light.append({"setting": setting, "clock": clock, "sky": sky.hex()})
        trees = []
        for n in range(seeds_per_level):
            seed = (level * 977 + n * 13007 + 5) & 0xFFFF
            planted = m.plant(density, pln, seed)
            trees.append({"seed": seed, "trees": planted})
        (out_dir / f"level{level:02d}.json").write_text(json.dumps({"light": light, "trees": trees}))
        print(f"level {level:2d}: {CELLS * CELLS} cells, {len(light)} hours, "
              f"trees {[len(t['trees']) for t in trees]}", flush=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("exe", nargs="?", default=str(ROOT / "extracted/exe/Ballerburg.exe"))
    parser.add_argument("--write", action="store_true")
    parser.add_argument("--selfcheck", action="store_true")
    parser.add_argument("--levels", nargs=2, metavar=("CPR_ENTRIES", "OUT_DIR"))
    args = parser.parse_args()
    if args.levels:
        levels(args.exe, Path(args.levels[0]), Path(args.levels[1]))
        return
    got = json.loads(json.dumps(generate(args.exe)))
    if args.write:
        GOLDEN.write_text(json.dumps(got, separators=(",", ":")) + "\n")
    assert got == json.loads(GOLDEN.read_text()), "differs from the golden file"
    print(f"OK: {len(got['ground'])} grounds, {len(got['light'])} hours of light and sky, "
          f"{len(got['trees'])} seeds of trees with {sum(len(c['burns']) for c in got['trees'])} hits")


if __name__ == "__main__":
    main()
