#!/usr/bin/env python3
"""Layout of every menu, dialog and in-game control, per resolution (P5.1).

Usage: python3 tools_src/ui_layout.py [--selfcheck] [--json FILE] [--svg FILE] [--tables] [EXE]
Needs `pip install unicorn` and objdump (binutils).

Every clickable control of the game is a 0x4c-byte item that a builder function links into the item list with
0x499b40. The tool runs the original builders of the user's own EXE in an emulator, once per display width, and
records the rectangle of each item. For the full-screen menus it also runs the paint function and records the
drawing calls. Renderer, memory and Windows calls are stubbed. It prints numbers only, no game text or bytes.

  (default)  one line per screen, plus the items at each width
  --json     everything, including the drawing calls (write it below extracted_out/, never commit it)
  --svg      wireframe of four screens (plain boxes)
  --tables   the dword[6] position tables indexed by the display mode
"""
import collections
import json
import re
import struct
import subprocess
import sys

try:
    from unicorn import UC_ARCH_X86, UC_HOOK_CODE, UC_HOOK_MEM_UNMAPPED, UC_MODE_32, Uc, UcError
    from unicorn.x86_const import (UC_X86_REG_EAX, UC_X86_REG_ECX, UC_X86_REG_EIP, UC_X86_REG_ESP)
except ImportError:
    sys.exit("ui_layout.py needs unicorn: pip install unicorn")

BASE = 0x400000
WIDTHS = (640, 800, 1024, 1280, 1600, 2048)
HEIGHTS = (480, 600, 768, 1024, 1200, 1536)
MENU_WIDTH = 0x51A63C            # width used whenever the front end is shown; read twice, never written
SET_WIDTH, ADD_ITEM = 0x411CE0, 0x499B40
NEW, DELETE, FORMAT, CSTR_DTOR = 0x4D2B3F, 0x4D2B68, 0x4D0315, 0x4D2E04
LOAD_TEXTURE = 0x4A2100          # sgl_LoadMemoryTexture
SGL_LO, SGL_HI = 0x4A1D00, 0x4A2740
DRAW_RECT, DRAW_TEXT, FILL_RECT, SET_SOURCE = 0x4A1E40, 0x4A1F00, 0x4A1F50, 0x4A2500
TEXTURES = 0x21920E8             # table of loaded control textures, indexed by the art rectangles
CHAPTER, PAGE, PAGE_COUNT, NETMODE = 0x2378C75, 0x23A383F, 0x23A383A, 0x21E7154
HEAP, STACK, RETURN = 0x60000000, 0x50000000, 0x7F000000
FIELDS = (("kind", 0), ("state", 4), ("x", 0x10), ("y", 0x14), ("w", 0x18), ("h", 0x1C), ("texture", 0x20), ("u", 0x24),
          ("v", 0x28), ("id", 0x2C), ("draw", 0x3C), ("hover", 0x40), ("press", 0x44), ("click", 0x48))
# stack bytes popped by the stdcall imports that the builders reach
STDCALL = {"InterlockedIncrement": 4, "InterlockedDecrement": 4, "EnterCriticalSection": 4,
           "LeaveCriticalSection": 4}


def i32(v):
    return struct.pack("<i", v)


# name, builder, arguments, state bytes, painter (menus only)
MENUS = [
    ("list menu, 6 entries", 0x488360, (6, 0), {PAGE: b"\0"}, 0x4889E0),
    ("list menu, 15 entries", 0x488360, (15, 0), {PAGE: b"\0"}, 0x4889E0),
    ("options page 0x19, 5 entries", 0x488360, (5, 0), {PAGE: b"\x19"}, 0x4889E0),
    ("extras 1: medals", 0x48B8E0, (), {}, 0x48C1B0),
    ("extras 2: high scores", 0x48C910, (), {}, 0x48CC30),
    ("extras 3: records", 0x48DB40, (), {}, 0x48DFC0),
    ("extras 4: credits", 0x48B530, (), {}, 0x48B620),
    ("scenario setup (sub-page 5)", 0x48EC70, (), {}, 0x490E00),
    ("screen 0x08: match setup", 0x4782E0, (), {NETMODE: i32(0)}, 0x47ADA0),
    ("screen 0x14: match setup", 0x474560, (), {NETMODE: i32(0)}, 0x47ADA0),
    ("screen 0x0d: network lobby, mode 0", 0x46D9E0, (), {NETMODE: i32(0)}, None),
    ("screen 0x0d: network lobby, mode 1", 0x46D9E0, (), {NETMODE: i32(1)}, None),
    ("screen 0x0c: LAN game list, 3 games", 0x471260, (), {0x221D368: i32(3)}, None),
    ("screen 0x13: new profile", 0x497890, (), {}, 0x497CF0),
    ("round result, chapter 1", 0x492E90, (), {CHAPTER: b"\1"}, 0x4934C0),
    ("round result, chapter 6", 0x492E90, (), {CHAPTER: b"\6"}, 0x4934C0),
]
INGAME = [
    ("screens 1/2/0x11: bottom bar", 0x45F060, (), {}),
    ("screens 1/7/0x0a/0x11/0x15: extra bar button", 0x45F760, (), {}),
    ("screen 3: placing a building", 0x45F840, (), {}),
    ("screen 4: weapon view", 0x45F8A0, (), {}),
    ("screen 6: kind 0x34 view", 0x460730, (), {}),
    ("screen 7: support window", 0x461090, (), {}),
    ("screen 0x0a: opponent arrows", 0x460410, (), {}),
    ("screen 0x0b: tutorial prompt", 0x45BAC0, (), {}),
    ("screen 0x0f", 0x473090, (), {}),
    ("screen 0x10: ruin view", 0x477D50, (), {}),
    ("screen 0x12: level briefing", 0x4554A0, (), {}),
    ("screen 0x15", 0x461A20, (), {}),
    ("chapter 6 extra item", 0x462750, (), {}),
    ("right edge panel, 10 buttons (closed)", 0x462840, (), {}),
    ("left edge panel, weapon list (closed)", 0x4630E0, (), {}),
    ("left edge panel, menu page of 16 (closed)", 0x463330, (), {PAGE_COUNT: b"\x10"}),
]


class Exe:
    def __init__(self, path):
        self.path, self.data = path, open(path, "rb").read()
        pe = struct.unpack_from("<I", self.data, 0x3C)[0]
        count = struct.unpack_from("<H", self.data, pe + 6)[0]
        table = pe + 24 + struct.unpack_from("<H", self.data, pe + 20)[0]
        self.sections = [struct.unpack_from("<IIII", self.data, table + 40 * i + 8) for i in range(count)]

    def ints(self, va, n):
        for _vsize, vaddr, rawsize, rawptr in self.sections:
            off = va - BASE - vaddr
            if 0 <= off and off + 4 * n <= rawsize:
                return struct.unpack_from("<%di" % n, self.data, rawptr + off)
        return None

    def text(self):
        _vsize, vaddr, rawsize, rawptr = self.sections[0]
        return BASE + vaddr, self.data[rawptr:rawptr + rawsize]

    def calls_to(self, target):
        va, code = self.text()
        return {va + m.start() for m in re.finditer(rb"\xe8(?=(....))", code, re.S)
                if (va + m.start() + 5 + struct.unpack("<i", m[1])[0]) & 0xFFFFFFFF == target}


class Emu:
    """The EXE image with a bump allocator; every unresolved import or renderer call returns 0."""

    def __init__(self, exe, width):
        self.u = u = Uc(UC_ARCH_X86, UC_MODE_32)
        u.mem_map(0, BASE)                      # address 0: fs:[0]; import thunks still hold name RVAs below BASE
        u.mem_write(0x1000, b"\x90" * (BASE - 0x1000))
        u.mem_map(BASE, 0x2800000)
        for _vsize, vaddr, rawsize, rawptr in exe.sections:
            u.mem_write(BASE + vaddr, exe.data[rawptr:rawptr + rawsize])
        u.mem_map(HEAP, 0x4000000)
        u.mem_map(STACK, 0x200000)
        u.mem_map(RETURN, 0x1000)
        self.heap, self.items, self.drawing, self.textures, self.errors = HEAP, [], [], [], []
        self.painting, self.imports, self.source = False, collections.Counter(), 0
        for a in (NEW, DELETE, FORMAT, CSTR_DTOR, ADD_ITEM):
            u.hook_add(UC_HOOK_CODE, self.known, None, a, a)
        u.hook_add(UC_HOOK_CODE, self.imported, None, 0, BASE - 1)
        u.hook_add(UC_HOOK_CODE, self.sgl, None, SGL_LO, SGL_HI)
        u.hook_add(UC_HOOK_MEM_UNMAPPED, self.unmapped)
        self.call(SET_WIDTH, width)
        for i in range(24):
            self.w32(TEXTURES + 4 * i, 0x7D000000 + i)      # symbolic handles
        u.mem_write(0x237F493, b"\xff")                      # empty weapon list of player 0

    def r32(self, a):
        return struct.unpack("<I", self.u.mem_read(a, 4))[0]

    def s32(self, a):
        return struct.unpack("<i", self.u.mem_read(a, 4))[0]

    def w32(self, a, v):
        self.u.mem_write(a, struct.pack("<I", v & 0xFFFFFFFF))

    def cstr(self, a):
        return bytes(self.u.mem_read(a, 200)).split(b"\0")[0].decode("latin-1")

    def arg(self, i):
        return self.r32(self.u.reg_read(UC_X86_REG_ESP) + 4 + 4 * i)

    def ret(self, value=0, pop=0):
        esp = self.u.reg_read(UC_X86_REG_ESP)
        self.u.reg_write(UC_X86_REG_EIP, self.r32(esp))
        self.u.reg_write(UC_X86_REG_EAX, value & 0xFFFFFFFF)
        self.u.reg_write(UC_X86_REG_ESP, esp + 4 + pop)

    def alloc(self, n):
        p = self.heap
        self.heap += (n + 31) & ~15
        return p

    def unmapped(self, u, access, addr, size, value, _):
        self.errors.append("unmapped %#x at %#x" % (addr, u.reg_read(UC_X86_REG_EIP)))
        return False

    def imported(self, u, addr, size, _):
        name = self.cstr(BASE + addr + 2) if addr >= 0x1000 else "null pointer"
        if name == "HeapAlloc":
            return self.ret(self.alloc(self.arg(2)), 12)
        if name == "lstrlenA":
            return self.ret(len(self.cstr(self.arg(0))), 4)
        self.imports[name] += 1
        self.ret(0, STDCALL.get(name, 0))

    def sgl(self, u, addr, size, _):
        if addr & 15:
            return
        if addr == LOAD_TEXTURE:
            self.textures.append(self.cstr(self.arg(0)))
            return self.ret(0x7E000000 + len(self.textures))
        a = [struct.unpack("<i", struct.pack("<I", self.arg(i)))[0] for i in range(6)]
        if addr == SET_SOURCE:
            self.source = a[0] & 0xFFFFFFFF
        elif self.painting and addr == DRAW_RECT:
            self.drawing.append(("bitmap", a[2], a[3], a[4], a[5], self.source, a[0], a[1]))
        elif self.painting and addr == FILL_RECT:
            self.drawing.append(("fill", a[0], a[1], a[2], a[3]))
        elif self.painting and addr == DRAW_TEXT:
            self.drawing.append(("text", a[0], a[1]))
        self.ret()

    def known(self, u, addr, size, _):
        if addr == NEW:
            self.ret(self.alloc(self.arg(0)))
        elif addr == ADD_ITEM:
            self.items.append((self.r32(u.reg_read(UC_X86_REG_ESP)) - 5, self.arg(0)))
        elif addr == FORMAT:
            self.format()
        else:
            self.ret()

    def format(self):
        """CString::Format(this, format, ...)"""
        n = [2]

        def conv(m):
            if m[1] == "%":
                return "%"
            v = self.arg(n[0])
            n[0] += 1
            if m[1] == "s":
                return self.cstr(v)
            if m[1] in "fg":
                n[0] += 1
                return "0.0"
            v -= (v >> 31) << 32
            return m[0].replace("l", "").replace("i", "d").replace("u", "d") % v

        text = re.sub(r"%[-0-9.l]*([a-zA-Z%])", conv, self.cstr(self.arg(1))).encode("latin-1")
        p = self.alloc(len(text) + 16)
        self.u.mem_write(p, struct.pack("<iii", 1000, len(text), len(text)) + text + b"\0")
        self.w32(self.arg(0), p + 12)
        self.ret()

    def call(self, func, *args):
        esp = STACK + 0x180000
        for x in reversed(args):
            esp -= 4
            self.w32(esp, x)
        esp -= 4
        self.w32(esp, RETURN)
        self.u.reg_write(UC_X86_REG_ESP, esp)
        self.u.reg_write(UC_X86_REG_ECX, HEAP + 0x3F00000)
        try:
            self.u.emu_start(func, RETURN, count=5000000)
        except UcError as e:
            self.errors.append("%s at %#x" % (e, self.u.reg_read(UC_X86_REG_EIP)))
        if self.u.reg_read(UC_X86_REG_EIP) != RETURN and not self.errors:
            self.errors.append("no return from %#x" % func)

    def item(self, site, p):
        d = {k: self.s32(p + o) for k, o in FIELDS}
        for k in ("texture", "draw", "hover", "press", "click"):
            d[k] &= 0xFFFFFFFF
        d["site"] = site
        return d


def build(exe, width, builder, args=(), state=None, painter=None):
    e = Emu(exe, width)
    for a, v in (state or {}).items():
        e.u.mem_write(a, v)
    e.call(builder, *(args or (0, 0, 0, 0)))
    items = [e.item(s, p) for s, p in e.items]
    if painter:
        e.painting = True
        e.call(painter)
    if e.errors:
        raise RuntimeError("%#x at width %d: %s" % (builder, width, e.errors))
    return items, e.drawing, e.textures


def mode_tables(path):
    """dword[6] tables read as [reg*4+table] with reg = display mode 0x2191e74 (linear register tracking)."""
    exe, live, tables = Exe(path), {}, collections.defaultdict(list)
    out = subprocess.run(["objdump", "-d", "-M", "intel", "--no-show-raw-insn", path], check=True,
                         capture_output=True, text=True).stdout
    for line in out.splitlines():
        m = re.match(r" +([0-9a-f]+):\t(.*)", line)
        if not m:
            continue
        addr, ins = int(m[1], 16), re.sub(" +", " ", m[2].strip())
        for reg, table in re.findall(r"\[(e..)\*4\+0x(5[12][0-9a-f]{4})\]", ins):
            if live.get(reg):
                tables[int(table, 16)].append(addr)
        m = re.match(r"\w+ (e..),", ins)
        if m and not ins.startswith(("cmp", "test", "push")):
            live[m[1]] = False
        m = re.match(r"mov (e..),(?:DWORD PTR )?ds:0x2191e74$", ins)
        if m:
            live[m[1]] = True
        if ins.startswith("call"):
            live.update(eax=False, ecx=False, edx=False)
        elif ins.startswith("ret"):
            live = {}
    return {t: (exe.ints(t, 6), sites) for t, sites in sorted(tables.items())}


def inside(d, width, height):
    return d["w"] > 0 and d["h"] > 0 and d["x"] >= 0 and d["y"] >= 0 and d["x"] + d["w"] <= width \
        and d["y"] + d["h"] <= height


def hit(items, x, y):
    """Id of the first control under the point in list order (last item added first), like 0x499d30. Whole-screen
    catch items are skipped: a callback that returns 0 passes the click on to the next item (P3.10c). State 3 is
    disabled, for example the rows of a closed drop-down list."""
    for d in reversed(items):
        if d["state"] != 3 and d["x"] <= x < d["x"] + d["w"] and d["w"] < 800 and d["y"] <= y < d["y"] + d["h"]:
            return d["id"]
    return None


def list_menu(count, shifted):
    """Closed form of the list-menu builder 0x488360 at 800x600: x, y, w, h of the visible entries."""
    n = min(count, 6)
    pitch = 240 // n
    x, y = (800 - 265) // 2 - (112 if shifted else 0), (600 - 38 - (n - 1) * pitch) // 2
    return [(x, y + i * pitch, 265, 38) for i in range(n)]


def collect(exe):
    menus = {n: build(exe, 800, b, a, s, p) for n, b, a, s, p in MENUS}
    ingame = {n: {w: build(exe, w, b, a, s)[0] for w in WIDTHS} for n, b, a, s in INGAME}
    return menus, ingame


def svg(path, menus, ingame):
    """Plain boxes: two menus at 800x600, the battle screen at two widths."""
    hud = ["screen 4: weapon view", "right edge panel, 10 buttons (closed)",
           "left edge panel, weapon list (closed)"]
    scenes = [("List menu, 6 entries (always 800x600)", 800, 600, menus["list menu, 6 entries"][0]),
              ("Match setup, screen 0x14 (always 800x600)", 800, 600, menus["screen 0x14: match setup"][0]),
              ("Weapon view at 640x480", 640, 480, sum((ingame[n][640] for n in hud), [])),
              ("Weapon view at 1600x1200", 1600, 1200, sum((ingame[n][1600] for n in hud), []))]
    out = ['<svg xmlns="http://www.w3.org/2000/svg" width="1240" height="1010" font-family="sans-serif">',
           '<rect width="1240" height="1010" fill="#ffffff"/>']
    for i, (title, w, h, items) in enumerate(scenes):
        ox, oy, k = 20 + 610 * (i % 2), 40 + 490 * (i // 2), 590 / w
        out.append('<text x="%d" y="%d" font-size="16" fill="#222">%s</text>' % (ox, oy - 10, title))
        out.append('<svg x="%d" y="%d" width="590" height="%.1f"><rect width="590" height="%.1f" fill="#f3f5f7"/>'
                   % (ox, oy, h * k, h * k))
        for d in items:
            if d["w"] >= w * 0.9 or (d["state"] == 3 and d["kind"] == 1):
                continue                    # whole-screen catch item, or a row of a closed drop-down list
            colour = {0: "#2a6fb0", 1: "#8a8f98", 2: "#b06a1e", 3: "#2f8f5b"}[d["kind"]]
            out.append('<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" fill="%s" fill-opacity="0.18" '
                       'stroke="%s"/>' % (d["x"] * k, d["y"] * k, d["w"] * k, d["h"] * k, colour, colour))
        out.append("</svg>")
    out.append('<text x="20" y="995" font-size="14" fill="#222">Hit areas only. Item kinds: 0 blue, 1 grey, '
               '2 orange (drag), 3 green (acts on press).</text></svg>')
    open(path, "w").write("\n".join(out))


def selfcheck(exe, menus, ingame):
    sites = exe.calls_to(ADD_ITEM)
    seen = {d["site"] for m in menus.values() for d in m[0]}
    seen |= {d["site"] for s in ingame.values() for items in s.values() for d in items}
    assert len(sites) == 281 and seen == sites, "item sites reached: %d of %d" % (len(seen), len(sites))

    # the front end always runs at 800x600
    va, code = exe.text()
    refs = [m.start() for m in re.finditer(re.escape(struct.pack("<I", MENU_WIDTH)), code)]
    assert exe.ints(MENU_WIDTH, 1) == (800,) and [va + r - 1 for r in refs] == [0x40D4A0, 0x40E4E0]
    assert all(code[r - 1] == 0xA1 for r in refs), "0x51a63c is not only read"
    assert exe.ints(0x51A644, 12) == WIDTHS + HEIGHTS

    for name, (items, drawing, _t) in menus.items():
        assert items and all(inside(d, 800, 600) for d in items), name
    for name, b, a, s, p in MENUS:
        if p:
            assert any(c[0] == "bitmap" and c[1:5] == (0, 0, 800, 600) for c in menus[name][1]), name
    for name, modes in ingame.items():
        for w, h in zip(WIDTHS, HEIGHTS):
            closed = "closed" in name
            for d in modes[w]:
                if closed and "left" in name:
                    assert d["x"] < 0 < d["x"] + d["w"], (name, w)
                elif closed:
                    assert d["x"] < w < d["x"] + d["w"], (name, w)
                else:
                    assert inside(d, w, h), (name, w, d)
        assert len({len(v) for v in modes.values()}) == 1, name

    # clicks recorded earlier in the running original at 800x600 (P4.6o, P4.6h)
    page = lambda s, n: build(exe, 800, 0x488360, (n, 0), {PAGE: bytes([s])})[0]
    assert hit(page(0, 6), 399, 360) == 4 and hit(page(24, 5), 399, 396) == 4 and hit(page(31, 1), 287, 300) == 0
    # the panels as the per-frame functions 0x45a340 and 0x45aaf0 leave them when open and all entries are allowed
    right = [dict(d, x=800 - 129, state=0) for d in ingame["right edge panel, 10 buttons (closed)"][800]]
    assert [hit(right, 790, y) for y in (262, 347, 410)] == [1100, 1104, 1107]
    left = [dict(d, x=0) for d in ingame["left edge panel, menu page of 16 (closed)"][800]]
    assert (hit(left, 60, 345), hit(left, 60, 301)) == (5, 7)
    tabs = menus["screen 0x14: match setup"][0]
    assert [hit(tabs, x, 207) for x in (100, 250, 400, 548, 698)] == [0, 1, 2, 3, 4]

    shifted = {i for i, b in enumerate(struct.pack("<10i", *exe.ints(0x52B364, 10))[:38]) if b}
    assert shifted == {5, 6, 7, 9, 17, 18, 22, 25, 26, 31}
    for s in (0, 31):
        for n in (1, 2, 3, 4, 5, 6, 9):
            got = [(d["x"], d["y"], d["w"], d["h"]) for d in page(s, n) if d["id"] < 3000]
            assert got == list_menu(n, s in shifted), (s, n, got)

    # the bottom controls keep their offset from the bottom centre; one size for 640/800, one for the rest
    for name in ("screens 1/2/0x11: bottom bar", "screen 4: weapon view", "screen 6: kind 0x34 view"):
        for modes in ((0, 1), (2, 3, 4, 5)):
            offs = {tuple((d["x"] - WIDTHS[m] // 2, d["y"] - HEIGHTS[m], d["w"], d["h"])
                          for d in ingame[name][WIDTHS[m]] if 1000 < d["id"]) for m in modes}
            assert len(offs) == 1, (name, modes)

    tables = mode_tables(exe.path)
    only = [t for t, (v, _s) in tables.items() if v and v[1] and not any(v[:1] + v[2:])]
    game = [t for t in tables if t < 0x51D570]
    assert (len(tables), len(only), len(game)) == (394, 181, 206), (len(tables), len(only), len(game))
    print("item sites 281/281, %d menu variants, %d in-game sets x 6 widths, 394 mode tables (181 only for 800x600)"
          % (len(menus), len(ingame)))
    print("selfcheck ok")


def main():
    argv, files = sys.argv[1:], {}
    for opt in ("--json", "--svg"):
        if opt in argv:
            i = argv.index(opt)
            files[opt] = argv[i + 1]
            del argv[i:i + 2]
    paths = [a for a in argv if not a.startswith("--")]
    exe = Exe(paths[0] if paths else "extracted/exe/Ballerburg.exe")
    if "--tables" in argv:
        for t, (v, s) in mode_tables(exe.path).items():
            print("%#x %s %d reads, first %#x" % (t, v, len(s), s[0]))
        return
    menus, ingame = collect(exe)
    if "--json" in files:
        json.dump({"menus_800x600": {n: {"items": i, "drawing": d, "textures": t} for n, (i, d, t) in menus.items()},
                   "ingame": ingame}, open(files["--json"], "w"), indent=1)
    if "--svg" in files:
        svg(files["--svg"], menus, ingame)
    if "--selfcheck" in argv:
        return selfcheck(exe, menus, ingame)
    row = lambda d: "  id %5d kind %d  %5d %5d %5d %5d  click %#x press %#x" % (
        d["id"], d["kind"], d["x"], d["y"], d["w"], d["h"], d["click"], d["press"])
    for name, (items, drawing, _t) in menus.items():
        print("%s: %d items, %d drawing calls at 800x600" % (name, len(items), len(drawing)))
        for d in items:
            print(row(d))
    for name, modes in ingame.items():
        for w, h in zip(WIDTHS, HEIGHTS):
            print("%s: %dx%d, %d items" % (name, w, h, len(modes[w])))
            for d in modes[w]:
                print(row(d))


if __name__ == "__main__":
    main()
