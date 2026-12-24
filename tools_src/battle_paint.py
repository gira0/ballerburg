#!/usr/bin/env python3
"""Paint positions of the battle screen at every resolution (P5.1a).

Usage: python3 -I tools_src/battle_paint.py [--selfcheck] [--json FILE] [--svg FILE] [--calls] [EXE]
Needs `pip install unicorn` (shares the emulator of ui_layout.py).

The tool runs the original frame painter FUN_0043e8c0 of the user's own EXE in an emulator, once per screen id, display
width and made-up game state, and records the arguments of every renderer call. The game states are invented here (two
players, two buildings, two weapons); they only steer the code into its branches. Texts are placeholders, so no game
text, picture or byte is printed.

  (default)  the named elements (gauges, numbers, map, compass, windows) at the six sizes
  --calls    every recorded call of every screen at 800x600
  --json     all calls of all screens at all sizes (write it below extracted_out/, never commit it)
  --svg      wireframe of four screens (plain boxes)
"""
import collections
import json
import math
import os
import struct
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ui_layout as ui  # noqa: E402
from unicorn import UC_HOOK_CODE  # noqa: E402
from unicorn.x86_const import UC_X86_REG_EIP, UC_X86_REG_ESP  # noqa: E402

WIDTHS, HEIGHTS = ui.WIDTHS, ui.HEIGHTS
FRAME = 0x43E8C0                          # paints one frame of the battle screen, switch on the screen id
SCREEN, PLAYER_SIZE, LEVEL_SIZE = 0x239B377, 0x160C, 0x144
RECT, TEXT, FILL, STRETCH = 0x4A1E40, 0x4A1F00, 0x4A1F50, 0x4A25C0
POLY, POLY_COL = 0x4A1B10, 0x4A1B20       # sgl_2dPoly, sgl_2dPoly_COL
COLOR, FONT, TEXTMODE, STRLEN, GET_COLOR = 0x4A23B0, 0x4A2430, 0x4A2550, 0x4A25D0, 0x4A23C0
SPRINTF, WINDOW, BORDER, TEXTBOX = 0x4B8B92, 0x459CC0, 0x45A040, 0x458AE0
DRAW = {RECT: "bitmap", TEXT: "text", FILL: "fill", STRETCH: "stretch", POLY: "poly", POLY_COL: "poly"}
HELPERS = {WINDOW: "window", BORDER: "border", TEXTBOX: "textbox"}
RANGES = ((0x451310, 0x45BAC0), (0x462260, 0x462750))      # the painters of this task
FONTS = {0x21E7130: 0x70000001, 0x21E7134: 0x70000002, 0x21E7138: 0x70000003, 0x21E713C: 0x70000004}
ALIGN = {1: "left", 2: "right", 3: "centre"}      # d3d_Dll.dll 0x500f570: 2 subtracts the width, 3 half of it
# video decoder, message list, 3D previews and text lookup: they need loaded game data and are not part of the layout
STUBS = (0x465AB0, 0x4A84D0, 0x47D240, 0x482760, 0x44C710, 0x44C7F0, 0x44C970, 0x44CB60, 0x44CDD0, 0x44CE60,
         0x49EC50, 0x42EAA0, 0x4392F0, 0x4A7480, 0x4639F0)
RULES = 0x2BF0000                         # scratch address for the free game's rule record
PLACEHOLDER, NAME = b"aaa bbb@ncc@Gdd @@ee @Rf@Bg@Sh@Wi@Yj k", 0x2378CC0

BAR = (0x45F060, 0x4630E0, 0x462840)
SCREENS = {1: (0x45F060, 0x463330, 0x45F760, 0x462840), 2: BAR, 3: (0x45F840,), 4: (0x4630E0, 0x45F8A0, 0x462840),
           6: (0x4630E0, 0x460730, 0x462840), 7: (0x461090, 0x4630E0, 0x45F760, 0x462840),
           10: (0x4630E0, 0x460410, 0x45F760, 0x462840), 11: (0x45BAC0,), 16: (0x477D50,),
           17: (0x45F060, 0x4630E0, 0x45F760, 0x462840), 18: (0x4554A0,),
           21: (0x461A20, 0x4630E0, 0x45F760, 0x462840)}        # builders per screen id, from FUN_00498cc0


def player(p, a):
    return a + p * PLAYER_SIZE


def u8(*v):
    return bytes(x & 255 for x in v)


def i16(*v):
    return struct.pack("<%dh" % len(v), *v)


def u32(*v):
    return struct.pack("<%dI" % len(v), *(x & 0xFFFFFFFF for x in v))


def cell(kind, x, y):
    return struct.pack("<H", kind << 10 | y << 5 | x)


def common():
    """Two players with castles 10000 units apart. Player 0 owns building 0 (kind 0) and building 1 with weapon 0."""
    s = {0x2378C6C: u32(0), 0x2378C75: u8(1, 0, 0), 0x2378C54: u32(16 * 4000), 0x23854A0: u32(0, 0, 0, 0),
         0x23A3836: u8(0), 0x23A3838: u8(0), 0x239B378: u8(5, 6), 0x23A383C: u8(1, 1),
         0x2399948: u8(0, 1, 2, 3), 0x239992C: u8(1, 1, 1, 1), 0x2399970: u8(3), 0x2399974: u8(0), 0x2399987: u8(1),
         0x2399934: u32(0xFFFFFFF0, 0xFFFFFFF0), 0x2398720: u32(*[1] * 200), 0x239997D: u8(60, 60),
         0x239AB9A: u8(56, 56, 56), 0x2399E07: u8(2), 0x23A3860: u32(16 * 4000),
         0x21E7150: struct.pack("<f", -1)}
    for p in range(4):
        x = 10000 * (p & 1) + 3000 * (p >> 1)
        s.update({player(p, 0x237F420): u32(5000), player(p, 0x237F4A8): i16(3), player(p, 0x237F4AC): i16(10),
                  player(p, 0x237F4B0): u8(50, 0, 0, 1), player(p, 0x237F497): u8(4),
                  player(p, 0x237F4B6): u8(*[1] * 36), player(p, 0x237F47C): i16(x - 4096, x + 4096, -3000, 3000),
                  player(p, 0x237F486): u8(0), player(p, 0x237F48C): u8(0), player(p, 0x237F493): u8(0),
                  player(p, 0x2380104): u8(*[255] * 0x600), player(p, 0x2380A1C): u8(p)})
        for i, (nxt, kind, x, y, hp) in enumerate(((1, 14, 5, 6, 60), (255, 14, 12, 10, 100))):
            s[player(p, 0x237F4ED) + 12 * i] = u8(nxt) + cell(kind, x, y) + u8(0, 0, hp, 0)
        s[player(p, 0x2380104) + 12 * 24 + 10] = u8(1)
        s[player(p, 0x2380104) + 5 * 24 + 6] = u8(0)
        s[player(p, 0x237FF01)] = weapon(255, 0x23)
    return s


def weapon(nxt, kind, reload=5, mode=0, count=7, count2=9, aim=200, aim2=300):
    """36-byte weapon record from its second byte on; target at the enemy castle's centre."""
    r = bytearray(36)
    r[0] = nxt
    r[1:3] = cell(kind, 12, 10)
    r[3:5] = struct.pack("<H", reload)
    r[5:7] = struct.pack("<H", mode)
    r[0x0B:0x0D] = u8(count, count2)
    r[0x0F:0x13] = struct.pack("<HH", aim, aim2)
    r[0x17:0x1B] = i16(10000, 500)
    r[0x1B] = 1
    r[0x1D:0x21] = i16(300, 400)
    return bytes(r)


def scenarios():
    """(name, screen id, state). Together they reach every drawing call of the painters."""
    w0, b0 = 0x237FF01, 0x237F4ED
    menu = {0x23A383A: u8(3), 0x23A3800: u8(1, 0, 1), 0x239BD80: u8(0, 1, 2), 0x239BDA0: i16(*[21] * 32), 0x51A9C0: u32(2)}
    out = [("castle view", 2, {}),
           ("castle view, weapon selected", 2, {0x2380404 + 5 * 24 + 6: u8(0)}),
           ("castle view, no selection", 2, {0x23A3836: u8(255)}),
           ("castle view, commentary video", 2, {0x51BFB8: u32(1000)}),
           ("castle view, message log open", 17, {0x2378C44: u8(1)}),
           ("chapter 6", 2, {0x2378C75: u8(6), 0x237F4EE: cell(16, 5, 6) + u8(0, 0, 6)}),
           ("chapter 5 game, turn clock", 2, {0x2378C75: u8(5, 9), 0x2378FD4: u32(0), 0x536A55: u8(200),
                                             0x2378C54: u32(16 * 190)}),
           ("other player's countdown", 2, {0x23854A0: u32(0, 7, 0, 0)}),
           ("allied neighbour", 2, {player(1, 0x2380A1C): u8(0)}),
           ("weapon view", 4, {}), ("weapon view, no weapon", 4, {0x23A3838: u8(255)}),
           ("weapon view, ready", 4, {w0: weapon(255, 0x23, reload=0), 0x21E7150: struct.pack("<f", 9)}),
           ("weapon view, target mark", 4, {w0: weapon(255, 0x2B)}),
           ("weapon view, target outside", 4, {w0 + 0x17: i16(30000, 9000)})]
    for turn in (1, 2, 3):
        out.append(("weapon view, enemy castle turned %d" % turn, 4, {player(1, 0x237F486): u8(turn)}))
    out += [("ghost or ram view, waiting", 6, {w0: weapon(255, 0x34)}),
            ("ghost or ram view, damaged", 6, {w0: weapon(255, 0x34), w0 + 0x1C: u8(4)}),
            ("ghost or ram view, moving", 6, {w0: weapon(255, 0x34, mode=0x1000), w0 + 0x1E: u8(0x10)}),
            ("weapon list with a moving unit", 2, {w0: weapon(255, 0x34, mode=0x2000)}),
            ("weapon list, unit ready", 2, {w0: weapon(255, 0x34)}),
            ("weapon list, ready", 2, {w0: weapon(255, 0x23, reload=0)}),
            ("support window", 7, {0x237F487: u8(0)}), ("opponent view", 10, {0x2380A1E: u8(1)}),
            ("placing a building", 3, {}), ("placing a building, ally", 3, {player(1, 0x2380A1C): u8(0)}),
            ("tutorial prompt", 11, {0x2378C75: u8(6)}), ("chapter goal", 17, {}),
            ("level briefing", 18, {}), ("round start, chapter 5", 18, {0x2378C75: u8(5, 9)}),
            ("goal window, chapter 5", 17, {0x2378C75: u8(5, 9)}),
            ("goal window, network game", 17, {0x2378C75: u8(7), 0x2378CA2: u8(1), 0x52DCB4: u32(RULES),
                                               RULES + 0x153: u8(1, 0, 1, 0, 1)}),
            ("goal window, free game", 17, {0x2378C75: u8(7), 0x2378CA2: u8(0)}),
            ("in-game options", 21, {}), ("enemy ruin view", 16, {})]
    for kind, extra in ((0x1B, {0x237F4A6: u8(1), 0x237F4A2: i16(1)}), (0x1B, {0x237F4A6: u8(0), 0x237F4B2: u8(0)}),
                        (0x1A, {0x237F4B1: u8(1), 0x237F49E: i16(3)})):
        out.append(("castle view, building kind %#x%s" % (kind, "" if kind == 0x1A or 0x237F4A2 in extra else ", idle"),
                    2, {b0: u8(1) + cell(kind, 5, 6), **extra}))
    for page in (11, 12, 15, 16, 20):
        for hover in (0, 1):
            out.append(("build menu page %d%s" % (page, ", entry under the mouse" if hover else ""), 1,
                        {**menu, 0x23A383F: u8(page), "hover": hover}))
    out.append(("build menu page 12, unavailable entry under the mouse", 1,
                {**menu, 0x23A383F: u8(12), 0x23A3800: u8(0, 1, 1), "hover": 1}))
    return out


class Paint(ui.Emu):
    """ui_layout's emulator plus a record of every drawing call with its call site."""

    def __init__(self, exe, width):
        super().__init__(exe, width)
        self.calls, self.color, self.font, self.align, self.log = [], 0xFFFFFFFF, 0, 1, False
        self.exe = exe
        for a in STUBS + (SPRINTF,) + tuple(HELPERS):
            self.u.hook_add(UC_HOOK_CODE, self.extra, None, a, a)
        for a in (POLY, POLY_COL):
            self.u.hook_add(UC_HOOK_CODE, self.poly, None, a, a)
        self.text = self.alloc(len(PLACEHOLDER) + 1)
        self.u.mem_write(self.text, PLACEHOLDER + b"\0")
        self.u.mem_write(NAME, b"name\0")
        for slot, handle in FONTS.items():
            self.w32(slot, handle)
        self.w32(0x21E7140, 0x7D000040)
        for i in range(4):
            self.w32(0x21920D8 + 4 * i, 0x7D000050 + i)
        sine = [int(4096 * math.sin(i * math.pi / 2048)) for i in range(5120)]
        table = self.alloc(2 * len(sine))
        self.u.mem_write(table, i16(*sine))
        self.w32(0x2385498, table)
        self.u.mem_write(0x239AD40, i16(*(min(32767, sine[i] * 4096 // sine[i + 1024]) for i in range(512))))
        for slot in (0x2192068, 0x2191EB8, 0x2191EC8, 0x2191ECC, 0x2192008, 0x2192014):
            self.w32(slot, self.alloc(0x100))           # camera and scene objects: all zero, camera looks north

    def site(self):
        return self.r32(self.u.reg_read(UC_X86_REG_ESP)) - 5

    def note(self, kind, box, **more):
        if self.log:
            self.calls.append(dict(kind=kind, site=self.site(), box=tuple(box), color=self.color, **more))

    def signed(self, first, n):
        return [struct.unpack("<i", struct.pack("<I", self.arg(first + i)))[0] for i in range(n)]

    def sgl(self, u, addr, size, _):
        if addr == ui.LOAD_TEXTURE or addr & 15:
            return super().sgl(u, addr, size, _)
        if addr == COLOR:
            self.color = self.arg(0)
        elif addr == FONT:
            self.font = self.arg(0)
        elif addr == TEXTMODE:
            self.align = self.arg(0)
        elif addr == ui.SET_SOURCE:
            self.source = self.arg(0)
        elif addr == RECT:
            a = self.signed(0, 6)
            self.note("bitmap", a[2:], src=(a[0], a[1], a[4], a[5]), texture=self.source)
        elif addr == STRETCH:
            a = self.signed(0, 8)
            self.note("stretch", a[2:4] + a[6:], src=(a[0], a[1], a[4], a[5]), texture=self.source)
        elif addr == FILL:
            self.note("fill", self.signed(0, 4))
        elif addr == TEXT:
            self.note("text", self.signed(0, 2), align=ALIGN.get(self.align, "?"), font=self.font & 15)
        elif addr == STRLEN:
            return self.ret(6 * len(self.cstr(self.arg(0))))
        elif addr == GET_COLOR:
            return self.ret(self.color)
        self.ret()

    def poly(self, u, addr, size, _):
        n = 4 if addr == POLY_COL else 3            # floats per corner: x, y, 300.0 and for _COL a colour
        pts = struct.unpack("<%df" % (3 * n), u.mem_read(self.arg(0), 12 * n))
        self.note("poly", [round(v, 1) for i in range(3) for v in pts[n * i:n * i + 2]])
        self.ret()

    def extra(self, u, addr, size, _):
        if addr in HELPERS:
            if addr == TEXTBOX:
                u.mem_write(u.reg_read(UC_X86_REG_ESP) + 4, struct.pack("<I", self.text))
                a = self.signed(1, 6)
                self.note("textbox", a[:4], line=a[4], space=a[5])
            else:
                self.note(HELPERS[addr], self.signed(0, 4))
            return
        if addr == SPRINTF:
            u.mem_write(self.arg(0), b"12\0")
        self.ret()


def paint(exe, width, screen, state):
    e = Paint(exe, width)
    state = dict(state)
    hover = state.pop("hover", 0)
    for a, v in list(common().items()) + list(state.items()) + [(SCREEN, u8(screen))]:
        e.u.mem_write(a, v)
    for b in SCREENS[screen]:
        e.call(b)
    if hover:
        e.w32(e.r32(0x560774) + 4, 1)
    e.log = True
    e.call(FRAME)
    if e.errors:
        raise RuntimeError("screen %d, width %d: %s" % (screen, width, e.errors))
    return e.calls


def draw_sites(exe):
    return {s: k for t, k in DRAW.items() for s in exe.calls_to(t) if any(a <= s < b for a, b in RANGES)}


# name, scenario, call site; {} counts the n-th call of that site. Names describe what the code reads, not game terms.
ELEMENTS = [
    ("top bar, icon 1 (money)", "castle view", 0x451445),
    ("top bar, icon 2 (0x237f4a8 of 0x237f4ac)", "castle view", 0x451476),
    ("top bar, icon 3 (weapons of maximum)", "castle view", 0x4514A7),
    ("top bar, text 1", "castle view", 0x45155D),
    ("top bar, text 2", "castle view", 0x4515FB),
    ("top bar, text 3", "castle view", 0x4516AD),
    ("countdown badge, bitmap", "other player's countdown", 0x451374),
    ("countdown badge, number", "other player's countdown", 0x4513C6),
    ("compass, disc", "castle view", 0x458E49),
    ("compass, castle marker at 9 o'clock", "castle view", 0x4591ED),
    ("compass, wind box", "castle view", 0x45972F),
    ("compass, wind number", "castle view", 0x45976D),
    ("compass, letter right (0x535c40)", "castle view", 0x4597D8),
    ("compass, letter top (0x535c3c)", "castle view", 0x459816),
    ("compass, letter left (0x535c48)", "castle view", 0x459854),
    ("compass, letter bottom (0x535c44)", "castle view", 0x459891),
    ("commentary video, in the compass", "castle view, commentary video", 0x465CD7),
    ("placing: castle marker at 3 o'clock", "placing a building", 0x459C88),
    ("bottom panel, background", "castle view", 0x451836),
    ("bottom panel, left map frame", "castle view", 0x45189E),
    ("bottom panel, right map frame", "castle view", 0x4518D7),
    ("bottom panel, left button field", "castle view", 0x451920),
    ("bottom panel, right button field", "castle view", 0x451956),
    ("own castle map, black square", "castle view", 0x451999),
    ("enemy castle map, black square", "castle view", 0x4519D2),
    ("enemy map caption, line 1", "castle view", 0x454756),
    ("enemy map caption, line 2 (name)", "castle view", 0x4547E4),
    ("enemy map caption, line 3", "castle view", 0x45484E),
    ("centre piece, castle view", "castle view", 0x456CE4),
    ("centre number (percent 0x237f4b0)", "castle view", 0x456D4D),
    ("player emblem", "castle view", 0x45795D),
    ("centre piece, weapon view", "weapon view", 0x452B87),
    ("direction, digit 1", "weapon view", 0x452882),
    ("direction, digit 2", "weapon view", 0x4528E3),
    ("direction, digit 3 (drum)", "weapon view", 0x452976),
    ("powder or angle, digit 1", "weapon view", 0x452A76),
    ("powder or angle, digit 2", "weapon view", 0x452AD7),
    ("powder or angle, digit 3", "weapon view", 0x452B2C),
    ("left gauge, frame", "weapon view", 0x452F67),
    ("left gauge, track (building or reload)", "weapon view", 0x452FD2),
    ("left gauge, text", "weapon view", 0x4533A1),
    ("right gauge, frame", "weapon view", 0x452BE6),
    ("right gauge, track (weapon condition)", "weapon view", 0x452C54),
    ("right gauge, text", "weapon view", 0x452E9B),
    ("centre piece, ghost or ram view", "ghost or ram view, moving", 0x454DCA),
    ("centre text, ghost or ram view", "ghost or ram view, moving", 0x45537F),
    ("centre piece, opponent view", "opponent view", 0x454950),
    ("centre marker, opponent view", "opponent view", 0x4549BF),
    ("info line, left end", "castle view", 0x451F1C),
    ("info line, middle", "castle view", 0x451F6C),
    ("info line, right end", "castle view", 0x451FAB),
    ("info line, text", "castle view", 0x452047),
    ("message log, background (grows upwards)", "castle view, message log open", 0x4520A8),
    ("message log, newest line", "castle view, message log open", 0x452448),
    ("weapon list, reload bar 1 (closed)", "weapon list, ready", 0x45B01C),
    ("weapon list, text 1 (closed)", "castle view", 0x45B1CC),
    ("build menu, text 1 (sliding, closed)", "build menu page 12", 0x45B839),
    ("build window", "build menu page 12, entry under the mouse", 0x458153),
    ("build window, inner field", "build menu page 12, entry under the mouse", 0x45818B),
    ("build window, title", "build menu page 12, entry under the mouse", 0x45820A),
    ("build window, price", "build menu page 12, entry under the mouse", 0x4582B8),
    ("build window, number owned", "build menu page 12, entry under the mouse", 0x45832E),
    ("build window, description box", "build menu page 12, entry under the mouse", 0x4583A9),
    ("not available, line 1", "build menu page 12, unavailable entry under the mouse", 0x458A78),
    ("not available, line 2", "build menu page 12, unavailable entry under the mouse", 0x458A99),
    ("support window", "support window", 0x4566FA),
    ("support window, table", "support window", 0x456792),
    ("support window, title", "support window", 0x456ACB),
    ("support window, bottom row", "support window", 0x456925),
    ("in-game options window", "in-game options", 0x4622FF),
    ("in-game options, inner field", "in-game options", 0x462337),
    ("in-game options, title", "in-game options", 0x46239E),
    ("in-game options, bar 1", "in-game options", 0x46244A),
    ("goal window", "chapter goal", 0x455D00),
    ("goal window, game time", "chapter goal", 0x4563BD),
    ("level briefing window", "level briefing", 0x455A96),
    ("tutorial window", "tutorial prompt", 0x45B93B),
    ("tutorial window, inner field", "tutorial prompt", 0x45B973),
    ("tutorial window, header picture", "tutorial prompt", 0x45BA12),
    ("tutorial window, picture", "tutorial prompt", 0x45BA4B),
    ("tutorial window, text box", "tutorial prompt", 0x45BAA6),
    ("aiming cross, vertical", "weapon view, ready", 0x453480),
    ("aiming cross, horizontal", "weapon view, ready", 0x453494),
]


def collect(exe):
    """{scenario: {width: calls}}"""
    return {n: {w: paint(exe, w, s, st) for w in WIDTHS} for n, s, st in scenarios()}


def element(data, scenario, site, width):
    for d in data[scenario][width]:
        if d["site"] == site:
            return d
    raise KeyError("%s: no call at %#x" % (scenario, site))


def svg(path, data):
    """Plain boxes: weapon view and three windows."""
    scenes = [("Weapon view, 800x600", "weapon view", 800), ("Weapon view, 1600x1200", "weapon view", 1600),
              ("Build window, 800x600", "build menu page 12, entry under the mouse", 800),
              ("Support window, 1024x768", "support window", 1024)]
    colours = {"bitmap": "#2a6fb0", "stretch": "#2f8f5b", "fill": "#b06a1e", "poly": "#a03070", "window": "#222222",
               "border": "#666666", "textbox": "#7a4fb0", "text": "#c02020"}
    out = ['<svg xmlns="http://www.w3.org/2000/svg" width="1240" height="1010" font-family="sans-serif">',
           '<rect width="1240" height="1010" fill="#ffffff"/>']
    for i, (title, name, w) in enumerate(scenes):
        h = HEIGHTS[WIDTHS.index(w)]
        ox, oy, k = 20 + 610 * (i % 2), 40 + 490 * (i // 2), 590 / w
        out.append('<text x="%d" y="%d" font-size="16" fill="#222">%s</text>' % (ox, oy - 10, title))
        out.append('<svg x="%d" y="%d" width="590" height="%.1f"><rect width="590" height="%.1f" fill="#f3f5f7"/>'
                   % (ox, oy, h * k, h * k))
        for d in data[name][w]:
            b, c = d["box"], colours[d["kind"]]
            if d["kind"] == "text":
                x0 = {"left": 0, "right": -36, "centre": -18}[d["align"]]
                out.append('<rect x="%.1f" y="%.1f" width="36" height="5" fill="%s" fill-opacity="0.6"/>'
                           % (b[0] * k + x0, b[1] * k + 2, c))
            elif d["kind"] == "poly":
                out.append('<polygon points="%s" fill="%s"/>' % (" ".join("%.1f" % (v * k) for v in b), c))
            else:
                y, bh = (b[1], b[3]) if b[3] >= 0 else (b[1] + b[3], -b[3])
                out.append('<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" fill="%s" fill-opacity="0.10" '
                           'stroke="%s" stroke-width="0.7"/>' % (b[0] * k, y * k, max(b[2], 0) * k, bh * k, c, c))
        out.append("</svg>")
    out.append('<text x="20" y="995" font-size="14" fill="#222">Bitmaps blue, stretched bitmaps green, fills orange, '
               'triangles magenta, windows black, texts red (length not to scale).</text></svg>')
    open(path, "w").write("\n".join(out))


def selfcheck(exe, data):
    sites = draw_sites(exe)
    kinds = collections.Counter(sites.values())
    assert kinds == {"text": 74, "fill": 72, "bitmap": 65, "stretch": 38, "poly": 7}, kinds
    for w in WIDTHS:
        seen = {d["site"] for m in data.values() for d in m[w]}
        assert set(sites) <= seen, (w, [hex(s) for s in sorted(set(sites) - seen)])

    get = lambda name, w: next(element(data, s, a, w)["box"] for n, s, a in ELEMENTS if n.startswith(name))
    tab = lambda t, m: exe.ints(t, 6)[m]
    for m, (w, h) in enumerate(zip(WIDTHS, HEIGHTS)):
        # the same positions, added up by hand from the position tables as the decompiled code does it
        assert (tab(0x51BFC8, m), tab(0x51BFE0, m)) == (w // 2, 480 // 2 if m == 0 else h // 2)
        assert get("top bar, icon 1", w)[:2] == (w // 2 + tab(0x51BFF8, m), tab(0x51C010, m))
        assert get("own castle map", w) == (w // 2 + tab(0x51C100, m) + tab(0x51C148, m), h - tab(0x51C0E8, m)
                                           + tab(0x51C130, m) + tab(0x51C160, m)) + (tab(0x51C178, m),) * 2
        assert get("left gauge, track", w)[:3] == (w // 2 + tab(0x51C550, m), h + tab(0x51C580, m), tab(0x51C598, m))
        assert get("bottom panel, background", w) == (0, h - tab(0x51C0E8, m), w, tab(0x51C0E8, m))
        disc = get("compass, disc", w)
        assert (disc[0] + disc[2] // 2, disc[1] + disc[3] // 2) == (tab(0x51C268, m), tab(0x51C280, m))
        assert get("support window", w) == (w // 2 + tab(0x51C670, m), h // 2 + tab(0x51C688, m), tab(0x51C6A0, m),
                                            tab(0x51C6B8, m))
        # only the slide-in panels leave the screen; the art of the bottom panel hangs over the edge by up to 8 pixels
        for name, modes in data.items():
            for d in modes[w]:
                b = d["box"]
                if d["site"] == 0x4520A8 or d["kind"] in ("poly", "text"):
                    continue
                fits = 0 <= b[0] and b[0] + b[2] <= w + 2 and 0 <= b[1] and b[1] + b[3] <= h + 8
                assert fits or b[0] < 0 or d["site"] == 0x499CF4, (name, w, hex(d["site"]), b)

    # one size for 640/800 and one for the rest; from 1024 up the bars keep their offset from the screen centre
    for name, scenario, site in ELEMENTS:
        if name.startswith(("top bar", "bottom panel, l", "bottom panel, r", "own", "enemy castle", "centre", "player",
                            "direction", "powder", "left gauge", "right gauge", "info line")):
            boxes = [element(data, scenario, site, w)["box"] for w in WIDTHS]
            top = name.startswith("top bar")
            offs = {(b[0] - w // 2, b[1] - (0 if top else h)) + b[2:]
                    for b, w, h in list(zip(boxes, WIDTHS, HEIGHTS))[2:]}
            assert len(offs) == 1, (name, offs)

    # map cells: 3 or 5 pixels, own map not turned, enemy map turned by the relative castle direction
    for w, step in ((640, 3), (800, 3), (1024, 5), (2048, 5)):
        x, y = get("own castle map", w)[:2]
        cells = [d["box"] for d in data["castle view"][w] if d["site"] == 0x451B48]
        assert cells == [(x + 1 + step * cx, y + 1 + step * (4 + cy), 2 * step - 1, 2 * step - 1)
                         for cx, cy in ((5, 6), (12, 10))], (w, cells)
    print("drawing calls reached: 256 of 256 at each of 6 sizes, %d scenarios, %d calls recorded"
          % (len(data), sum(len(c) for m in data.values() for c in m.values())))
    print("%d named elements; positions agree with the tables; selfcheck ok" % len(ELEMENTS))


def main():
    argv, files = sys.argv[1:], {}
    for opt in ("--json", "--svg"):
        if opt in argv:
            i = argv.index(opt)
            files[opt] = argv[i + 1]
            del argv[i:i + 2]
    paths = [a for a in argv if not a.startswith("--")]
    exe = ui.Exe(paths[0] if paths else "extracted/exe/Ballerburg.exe")
    data = collect(exe)
    if "--json" in files:
        json.dump(data, open(files["--json"], "w"), indent=1)
    if "--svg" in files:
        svg(files["--svg"], data)
    if "--selfcheck" in argv:
        return selfcheck(exe, data)
    if "--calls" in argv:
        for name, modes in data.items():
            print(name)
            for d in modes[800]:
                print("  %#x %-7s %s %s" % (d["site"], d["kind"], d["box"], d.get("align", "")))
        return
    print("x,y,w,h (texts: x,y of the anchor) at " + ", ".join("%dx%d" % s for s in zip(WIDTHS, HEIGHTS)))
    for name, scenario, site in ELEMENTS:
        boxes = [element(data, scenario, site, w) for w in WIDTHS]
        print("%-42s %#x %-7s %s" % (name, site, boxes[0].get("align", boxes[0]["kind"]),
                                     " | ".join(",".join(map(str, b["box"])) for b in boxes)))


if __name__ == "__main__":
    main()
