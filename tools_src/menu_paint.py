#!/usr/bin/env python3
"""What the front end paints for each menu page, in drawing order (P8.4h, P8.4ha).

Usage: python3 -I tools_src/menu_paint.py [--selfcheck] [--json FILE] [--golden FILE] [EXE [MAIN_CPR [D3D_DLL]]]
Needs `pip install unicorn` (shares the emulator of ui_layout.py and profile_screens.py).

Runs the original resource loader 0x435a60, page set-up 0x483460 and frame painter 0x43d1c0 of the user's own EXE with
the user's own text tables and made-up player profiles, and records every picture, fill and text with its picture name,
source rectangle, font, alignment and colour. The Extras screens (medals, records, best times) get made-up
records, and the values of the options page are set with the page's own buttons.

  (default)  one line per page
  --json     all calls with their texts (write it below extracted_out/, never commit it)
  --golden   the calls without texts: numbers and file names only (port/test/golden/menu_paint.json)
"""
import json
import os
import struct
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import profile_screens as ps  # noqa: E402
import ui_layout as ui  # noqa: E402
from cpr_lz_chain import decode_chain  # noqa: E402

ui.STDCALL.update(Sleep=4)                       # the painter waits after a change of the side picture
LINE, APPLY_VOLUMES = 0x4A1EB0, 0x4A8AE0         # the sliders of the sound panel apply their value while painting
MISSION_TIMES, MISSION_POINTS, MISSION_NAMES = 0x239A3EC, 0x239A46C, 0x239A4AC
STATS, STAT_NAMES, STAT_TEAMS = 0x239A6AC, 0x239A6D0, 0x239AB50
LEFT = 0x4CFE9F                                  # CString::Left, which shortens a holder's name to its column
MEDAL_PAGE, SCORE_PAGE, TIME_PAGE = 0x201, 0x202, 0x203          # sub-pages 1..3 of the Extras page 0x18
QUIT_PAGE, OPTIONS_PAGE = 0x0D, 0x19
EXTRAS_PAGES = (MEDAL_PAGE, SCORE_PAGE, TIME_PAGE)
DEFAULT_STATS = (10, 10, 10, 500, 500, 500, 500, 50, 35999)
LOAD_FRONT_END = 0x435A60
STRETCH, COLOR, SET_FONT, TEXTMODE = 0x4A25C0, 0x4A23B0, 0x4A2430, 0x4A2550
FONT_KERNING, FONT_PROPORTIONAL, STRLEN, GET_COLOR = 0x4A21E0, 0x4A21F0, 0x4A25D0, 0x4A23C0
DLL_BASE, DLL_NEW, DLL_FREE = 0x5000000, 0x5048F89, 0x5048FB2
MEASURE_PROPORTIONAL, MEASURE_KERNING, CHARSET = 0x500E5C0, 0x500E640, 0x522850
PICTURE_BITS = 0x518E30                          # 16 or 32: folder of the control pictures
MASKS, BEST, MEDALS = 0x2399E14, 0x2399E40, 0x239A3C0  # won missions, best times, medals (2 bits each)
SOUND = 0x4A7480
ENEMIES, LEVEL, MAP, QUEEN = 0x534E9A, 0x534E9B, 0x534E9C, 0x2378CA3
SHOWN_MAP, TYPED_NAME, NEW_NAME, TOOLTIP = 0x22196F4, 0x22196DC, 0x497890, 0x52DCA8
FONT_FILES = {"1024Font_12.tga": (0x27640, True, 20), "1024Font_14.tga": (0x23580, True, 20),
              "Font640.tga": (0x25A80, False, 18)}
OPEN_LIST, LIST_DOWN, PICK_ROW, HOVER_ROW, EMBLEM = 0x491FC0, 0x467470, 0x492650, 0x492740, 0x22196EC
HELPED = 2, 3, 4, 5, 8, 10, 23, 13, 1, 0, 6       # items of the scenario page, by the number of their help line
SCROLL_WAIT = 0x2219714                          # time since the last scroll step
ALL = 0xFFFFFFFF
NAME_PAGE, SCENARIO_PAGE = 0x113, 0x105              # screen 0x13 and sub-page 5; the others are states of screen 9
PAGES = (("main menu", 0), ("campaigns", 6), ("tutorials", 0x1A), ("multiplayer", 0x1B),
         ("levels of campaign 1", 7), ("levels of campaign 2", 0x11), ("levels of campaign 3", 0x12),
         ("levels of campaign 4", 0x16), ("extras", 0x18), ("delete, sure?", 0x20))


class FontCode(ui.Emu):
    """Runs the renderer's own glyph measuring (d3d_Dll.dll 0x500ec10) on a font picture."""

    def __init__(self, dll):
        self.u = u = ui.Uc(ui.UC_ARCH_X86, ui.UC_MODE_32)
        u.mem_map(DLL_BASE, 0x200000)
        for _vsize, vaddr, rawsize, rawptr in dll.sections:
            u.mem_write(DLL_BASE + vaddr, dll.data[rawptr:rawptr + rawsize])
        u.mem_map(ui.HEAP, 0x4000000)
        u.mem_map(ui.STACK, 0x200000)
        u.mem_map(ui.RETURN, 0x1000)
        self.heap, self.errors, self.pixels = ui.HEAP, [], (0, 0, 0)
        for a in (DLL_NEW, DLL_FREE, ui.RETURN + 0x100, ui.RETURN + 0x200):
            u.hook_add(ui.UC_HOOK_CODE, self.stub, None, a, a)
        table = self.alloc(12)
        for i, a in enumerate((0, ui.RETURN + 0x100, ui.RETURN + 0x200)):
            self.w32(table + 4 * i, a)
        self.texture = self.alloc(0x40)
        self.w32(self.texture, table)

    def stub(self, u, addr, size, _):
        if addr == DLL_NEW:
            self.ret(self.alloc(self.arg(0)))
        elif addr == ui.RETURN + 0x100:          # lock: bits, ?, width, height, bytes per row
            bits, width, height = self.pixels
            for off, v in ((0, bits), (8, width), (12, height), (16, 4 * width)):
                self.w32(self.arg(0) + off, v)
            self.ret(1, 8)
        else:
            self.ret()

    def measure(self, tga, kerning, cell, height, spacing, blank, charset):
        """(glyph widths, advance table or None)"""
        width, rows = struct.unpack_from("<HH", tga, 12)
        assert tga[2] == 2 and tga[16] == 32
        body = tga[18 + tga[0]:][:4 * width * rows]
        if not tga[17] & 0x20:
            body = b"".join(body[4 * width * y:4 * width * (y + 1)] for y in reversed(range(rows)))
        bits = self.alloc(len(body))
        self.u.mem_write(bits, body)
        self.pixels = bits, width, rows
        text = self.alloc(len(charset) + 1)
        self.u.mem_write(text, charset + b"\0")
        font = self.alloc(0x128)
        self.call_this(MEASURE_KERNING if kerning else MEASURE_PROPORTIONAL, font,
                       text, self.texture, cell, height, spacing, blank)
        n = self.r32(font + 0x10)
        widths = list(self.u.mem_read(self.r32(font + 0x14), n))
        pairs = list(self.u.mem_read(self.r32(font + 0x18), n * n)) if kerning else None
        return widths, pairs

    def call_this(self, func, this, *args):
        esp = ui.STACK + 0x180000
        for x in reversed(args):
            esp -= 4
            self.w32(esp, x)
        self.w32(esp - 4, ui.RETURN)
        self.u.reg_write(ui.UC_X86_REG_ESP, esp - 4)
        self.u.reg_write(ui.UC_X86_REG_ECX, this)
        self.u.emu_start(func, ui.RETURN)


def advance(font, charset, text):
    """Width of a text as d3d_Dll.dll 0x500f610 adds it up."""
    widths, pairs = font
    at = [max(charset.find(c), 0) for c in text.encode("latin-1")] + [0]
    return sum(pairs[a * len(widths) + b] if pairs and b else widths[a] for a, b in zip(at, at[1:]))


class Front(ps.Menu):
    """ps.Menu with the front end's pictures loaded and a record of the drawing calls of one frame."""

    def __init__(self, tables, metrics, charset, exe, scene):
        self.scene, self.metrics, self.charset = scene, metrics, charset
        self.calls, self.log = [], False
        self.names, self.fonts = {}, {}
        self.color, self.font, self.align = 0xFFFFFFFF, 0, 1
        naming = scene["page"] == NAME_PAGE
        state = {NAME_PAGE: 8, SCENARIO_PAGE: 0}.get(scene["page"], scene["page"])
        if scene["page"] in EXTRAS_PAGES:
            state = 0x18
        super().__init__(exe, tables, range(len(scene["names"])), scene["active"], state,
                         screen=ps.NAME_SCREEN if naming else ps.LIST_SCREEN)
        self.w32(PICTURE_BITS, 32)
        self.u.mem_write(APPLY_VOLUMES, b"\xc3")
        self.u.hook_add(ui.UC_HOOK_CODE, self.left, None, LEFT, LEFT)
        self.run(LOAD_FRONT_END)
        if naming:
            self.items.clear()
            self.run(NEW_NAME)
            self.poke(EMBLEM, scene["emblem"])
            self.u.mem_write(TYPED_NAME, scene["typed"].encode("latin-1") + b"\0")
        elif scene["page"] == SCENARIO_PAGE:
            self.scenario(scene)
        elif scene["page"] in EXTRAS_PAGES:
            self.poke(ps.SUBPAGE, scene["page"] - MEDAL_PAGE + 1)
            self.items.clear()                   # the list page under it stays in this list, not in the game's
            self.run(ps.FRAME)                   # builds the page
            self.poke(ps.ROW, scene.get("tab", 0))
        else:
            self.poke(ps.ROW, scene["row"])
            for _ in range(scene["scroll"]):
                self.u.mem_write(SCROLL_WAIT, struct.pack("<f", 1e6))
                self.touch(3002, "press")
        if scene["page"] != SCENARIO_PAGE:
            self.run(ps.FRAME)
        for ident in scene.get("clicks", ()):
            self.touch(ident, "click")
            self.run(ps.FRAME)
        for k, state in (("hover", 1), ("pressed", 2)):
            for _site, p in self.items:
                if scene.get(k) is not None and self.r32(p + 0x2C) == scene[k] and self.r32(p) != 1:
                    self.w32(p + 4, state)

    def scenario(self, scene):
        self.poke(ps.SUBPAGE, 5)
        for a, v in ((ENEMIES, scene["enemies"]), (LEVEL, scene["level"]),
                     (QUEEN, scene["queen"]), (MAP, scene["map"] - 1 & 0xFF)):
            self.poke(a, v)
        self.w32(SHOWN_MAP, ALL)
        self.items.clear()
        self.run(ps.FRAME)                       # builds the page
        if scene["mode"]:
            self.touch(388 + scene["mode"], "press")
        if scene["open"]:
            which = scene["open"] == "map"
            lists = [p for _s, p in self.items if self.r32(p) == 0 and self.r32(p + 0x48) == OPEN_LIST]
            self.run(OPEN_LIST, lists[which])
            for _ in range(scene["scroll"]):
                self.run(LIST_DOWN, [p for _s, p in self.items if self.r32(p + 0x48) == LIST_DOWN][0])
            self.run(ps.FRAME)
            if scene["row"] is not None:
                rows = [p for _s, p in self.items if self.r32(p + 0x48) == PICK_ROW and self.r32(p + 4) != 3]
                p = rows[scene["row"] - scene["scroll"]]
                self.run(HOVER_ROW, p)
                self.w32(TOOLTIP, self.r32(p + 0x30))

    def touch(self, ident, field):
        p = next(p for _s, p in self.items if self.r32(p + 0x2C) == ident)
        self.run(self.r32(p + dict(ui.FIELDS)[field]), p)

    def run(self, func, *args):
        if func == ps.INIT_PAGES:
            self.u.mem_write(SOUND, b"\xc3")
            for i, name in enumerate(self.scene["names"]):
                self.u.mem_write(ps.NAMES + 16 * i, name.encode("latin-1") + b"\0")
                self.poke(ps.COLOURS + i, self.scene["emblems"][i])
                self.w32(MASKS + 4 * i, self.scene["mask"])
                self.w32(BEST + 0x80 * i, self.scene["best"])
                self.w32(MEDALS + 4 * i, self.scene["medals"])
            self.records(self.scene.get("records"))
        super().run(func, *args)

    def records(self, records):
        """Best times of the missions and the two record lists, as the game keeps them in Spieler.dat."""
        missions = records["missions"] if records else {}
        for m in range(32):
            r = missions.get(str(m), {"units": 35999, "points": 0, "name": "Ascaron"})
            self.w32(MISSION_TIMES + 4 * m, r["units"])
            self.u.mem_write(MISSION_POINTS + 2 * m, struct.pack("<H", r["points"]))
            self.u.mem_write(MISSION_NAMES + 16 * m, r["name"].encode("latin-1") + b"\0")
        for t in range(2):
            for f in range(9):
                e = records["lists"][t][f] if records else {"value": DEFAULT_STATS[f], "holders": []}
                self.u.mem_write(STATS + 4 * f + 2 * t, struct.pack("<H", e["value"]))
                for k in range(4):
                    h = e["holders"][k] if k < len(e["holders"]) else {"name": "", "team": 0}
                    self.u.mem_write(STAT_NAMES + 0x80 * f + 0x10 * t + 0x20 * k, h["name"].encode("latin-1") + b"\0")
                    self.poke(STAT_TEAMS + 8 * f + t + 2 * k, h["team"])

    def left(self, u, addr, size, _):
        out, n = self.arg(0), self.arg(1)
        text = self.cstr(self.r32(u.reg_read(ui.UC_X86_REG_ECX)))[:n].encode("latin-1")
        p = self.alloc(len(text) + 16)
        u.mem_write(p, struct.pack("<iii", 1000, len(text), len(text)) + text + b"\0")
        self.w32(out, p + 12)
        self.ret(out, 8)

    def signed(self, n):
        return [struct.unpack("<i", struct.pack("<I", self.arg(i)))[0] for i in range(n)]

    def note(self, kind, box, **more):
        if self.log:
            self.calls.append(dict(kind=kind, box=box, color="%08x" % self.color, **more))

    def sgl(self, u, addr, size, extra):
        if addr & 15 or addr == ps.RENDERER_READY:
            return super().sgl(u, addr, size, extra)
        if addr == ui.LOAD_TEXTURE:
            super().sgl(u, addr, size, extra)
            self.names[0x7E000000 + len(self.textures)] = self.textures[-1]
            return None
        if addr in (FONT_KERNING, FONT_PROPORTIONAL):
            handle = 0x70000001 + len(self.fonts)
            sheet = self.names[self.arg(1)].split("/")[-1]
            self.fonts[handle] = sheet, addr == FONT_KERNING, self.signed(6)[2:]
            return self.ret(handle)
        if addr == COLOR:
            self.color = self.arg(0)
        elif addr == SET_FONT:
            self.font = self.arg(0)
        elif addr == TEXTMODE:
            self.align = self.arg(0)
        elif addr == ui.DRAW_RECT:
            a = self.signed(6)
            self.note("picture", a[2:], src=a[:2], name=self.picture())
        elif addr == STRETCH:
            a = self.signed(8)
            self.note("stretch", a[2:4] + a[6:], src=a[:2] + a[4:6], name=self.picture())
        elif addr == ui.FILL_RECT:
            self.note("fill", self.signed(4))
        elif addr == LINE:                       # only upright edges of the tabs
            x, y, x2, y2 = (int(struct.unpack("<f", struct.pack("<I", self.arg(i)))[0]) for i in range(4))
            assert x == x2, "a line that is not upright"
            self.note("fill", [x, y, 1, y2 - y])
        elif addr == ui.DRAW_TEXT and self.cstr(self.arg(2)):
            font = self.fonts.get(self.font, ("?",))[0]
            self.note("text", self.signed(2), font=font, align=self.align, text=self.cstr(self.arg(2)))
        elif addr == STRLEN:
            return self.ret(self.length(self.cstr(self.arg(0))))
        elif addr == GET_COLOR:
            return self.ret(self.color)
        return super().sgl(u, addr, size, extra)

    def length(self, text):
        return advance(self.metrics[self.fonts[self.font][0]], self.charset, text) if self.font in self.fonts else 0

    def picture(self):
        if self.source in self.names:
            return self.names[self.source]
        i = self.source - 0x7D000000             # the item list still holds the table index
        return self.names.get(self.r32(ui.TEXTURES + 4 * i), "?") if 0 <= i < 24 else "?"

    def paint(self):
        self.calls, self.log = [], True
        self.run(ps.FRAME)
        self.log = False
        return self.calls


def scene(name, page, row=None, **more):
    names = more.pop("names", ("Anna", "Bert", "Cora"))
    out = dict(name=name, page=page, row=row if page == SCENARIO_PAGE else row or 0, scroll=0, names=names, active=int(len(names) > 1),
               emblems=list(range(len(names))), mask=0, best=0, medals=0, hover=None, pressed=None)
    if page in EXTRAS_PAGES:
        out.update(tab=0)
    if page == SCENARIO_PAGE:
        out.update(mode=0, enemies=1, level=1, map=0, queen=0, open=None, tooltip=None)
    if page == NAME_PAGE:
        out.update(typed="", emblem=0)
    out.update(more)
    return out


def scenes():
    """Every page of the port's menus with every row, and the states of the buttons."""
    ten = ["Name %d" % i for i in range(9)] + ["MMMMMMMMMMMMMMM"]
    counts = {"main menu": 6, "campaigns": 4, "tutorials": 3, "multiplayer": 3, "extras": 5, "delete, sure?": 2}
    for title, page in PAGES:
        for row in range(counts.get(title, 0)):
            yield scene("%s, row %d" % (title, row), page, row)
    yield scene("start without players", 3, names=())
    for row in range(4):
        yield scene("start, row %d" % row, 3, row)
    for row in range(5):
        yield scene("players, row %d" % row, 9, row, mask=0x80FF07)
        # categories 0, 3 and 14 gold, 1 silver, 2 and 7 bronze
        yield scene("players with medals, row %d" % row, 9, row, mask=0x80FF07, medals=0x300040DB)
    for row in range(6, 12):
        yield scene("ten players, row %d" % row, 9, row, names=ten, scroll=row - 5, emblems=list(range(6, 16)))
    for row in range(2):
        yield scene("delete a player, row %d" % row, 5, row)
    for i, (title, page) in enumerate(PAGES[4:8]):
        yield scene(title + ", new player", page)
        for row in range(8):
            yield scene("%s, row %d" % (title, row), page, row, mask=ALL, scroll=max(0, row - 5), best=3725 + row)
    yield scene("options, players", 0x19)
    for row in range(15):
        yield scene("movies, row %d" % row, 0x1F, row, mask=ALL, scroll=max(0, row - 5))
    for ident in (0, 3, 3000):
        yield scene("main menu, over %d" % ident, 0, 1, hover=ident)
        yield scene("main menu, pressing %d" % ident, 0, 1, pressed=ident)
    for ident in (3001, 3002):
        yield scene("movies, over %d" % ident, 0x1F, 2, mask=ALL, scroll=2, hover=ident)
        yield scene("movies, pressing %d" % ident, 0x1F, 2, mask=ALL, scroll=2, pressed=ident)
    yield scene("new player", NAME_PAGE)
    yield scene("new player, typed", NAME_PAGE, typed="Abc", emblem=15)
    for ident in (5000, 5001, 278, 382):
        yield scene("new player, over %d" % ident, NAME_PAGE, typed="Abc", hover=ident)
        yield scene("new player, pressing %d" % ident, NAME_PAGE, typed="Abc", pressed=ident)
    for mode in range(4):
        yield scene("free play, mode %d" % mode, SCENARIO_PAGE, mode=mode, enemies=1 + mode % 3, level=1 + 3 * mode)
    for ident in (239, 392, 388, 389, 437):
        yield scene("free play, pressing %d" % ident, SCENARIO_PAGE, pressed=ident)
    for tip in range(len(HELPED)):
        yield scene("free play, over the item with help %d" % tip, SCENARIO_PAGE, tooltip=tip, enemies=2, level=5)
    for land in range(1, 29):
        yield scene("free play, landscape %d" % land, SCENARIO_PAGE, map=land, queen=1 + land % 4)
    for row in range(5):
        yield scene("queens open, row %d" % row, SCENARIO_PAGE, row, open="queen", queen=2)
    for row in range(29):
        yield scene("landscapes open, row %d" % row, SCENARIO_PAGE, row, open="map", map=3, scroll=min(row, 18))
    for row in range(2):
        yield scene("quit the game, row %d" % row, QUIT_PAGE, row)
    # Values of the options page: the game's own + buttons, n times each.
    for row, clicks in ((1, ()), (1, (1041,) * 5), (2, ()), (2, (1041,)), (2, (1041,) * 2), (3, ()), (3, (1041, 1043)),
                        (4, ()), (4, (1041,) + (1043,) * 2 + (1045,) * 3), (4, (1041,) * 7 + (1043,) * 7 + (1045,) * 7),
                        (0, ())):
        yield scene("options, row %d after %d clicks" % (row, len(clicks)), OPTIONS_PAGE, row, clicks=list(clicks))
    yield scene("medals, none", MEDAL_PAGE, medals=0)
    # points of the medals: one word for each rank of the player
    for n, medals in enumerate((0x5, 0x2A, 0x3FF, 0xFFF, 0xFFFF, 0xFFFFF, 0x3FFFFFF, 0x3FFFFFFF, 0x300040DB)):
        yield scene("medals, set %d" % n, MEDAL_PAGE, medals=medals)
    for cell in range(15):
        yield scene("medals, over cell %d" % cell, MEDAL_PAGE, medals=0x300040DB, cell=cell)
    for ident, page in ((239, MEDAL_PAGE), (239, SCORE_PAGE), (239, TIME_PAGE), (2001, TIME_PAGE), (2002, SCORE_PAGE)):
        yield scene("sub-page %d, over %d" % (page, ident), page, hover=ident, records=made_up_records())
        yield scene("sub-page %d, pressing %d" % (page, ident), page, pressed=ident, records=made_up_records())
    for kind, page, tabs in (("records", SCORE_PAGE, 2), ("best times", TIME_PAGE, 4)):
        for tab in range(tabs):
            yield scene("%s, tab %d, nothing kept" % (kind, tab), page, tab=tab)
            yield scene("%s, tab %d" % (kind, tab), page, tab=tab, records=made_up_records())


def made_up_records():
    names = ("Anna", "Bert", "", "Maximilian")
    missions = {str(m): {"units": 61 * m + 3599 * (m % 3), "points": 137 * m, "name": names[m % 2]} for m in range(0, 32, 3)}
    lists = [[{"value": (7 + 1234 * f + 99 * t) % 101 if f == 2 else 7 + 1234 * f + 99 * t,
               "holders": [{"name": names[(f + k) % 4] if k else names[f % 2], "team": (f + k + t) % 4} for k in range(4)]}
              for f in range(9)] for t in range(2)]
    lists[0][3]["holders"] = [{"name": "MMMMMMMMMMMMMMM", "team": 1}, {"name": "", "team": 0},
                              {"name": "WWWWWWWWWWWWWWW", "team": 2}, {"name": "iiiiiiiiiiiiiii", "team": 3}]
    return {"missions": missions, "lists": lists}


def measured(dll_path, data, charset):
    code = FontCode(ui.Exe(dll_path))
    return {name: code.measure(decode_chain(data, at)[0], kerning, cell, 20, 1, 7, charset)
            for name, (at, kerning, cell) in FONT_FILES.items()}


def collect(exe, tables, metrics, charset):
    out = []
    for sc in scenes():
        m = Front(tables, metrics, charset, exe, sc)
        if sc.get("tooltip") is not None:
            p = m.items[HELPED[sc["tooltip"]]][1]
            assert m.r32(p + 0x30) == sc["tooltip"]
            m.w32(TOOLTIP, sc["tooltip"])
            m.w32(p + 4, 1)
        if sc.get("cell") is not None:          # the pointer on a medal: its help line, as the game's input sets it
            p = [p for _s, p in m.items if m.r32(p + 0x18) == 108][sc["cell"]]
            m.w32(TOOLTIP, m.r32(p + 0x30))
            m.w32(p + 4, 1)
        calls = m.paint()
        # not shown: the 1x1 warm-up copy and the black sheet of the screen fade
        calls = [c for c in calls if c["box"] != [0, 0, 1, 1] and (c["kind"], c["box"]) != ("fill", [0, 0, 800, 600])
                 or c["color"] == "82000000"]
        items = [m.item(s, p) for s, p in m.items]
        out.append(dict(sc, hits=[[d[k] for k in ("id", "x", "y", "w", "h")] + [d["state"] == 3] for d in items
                                  if d["w"] < 800], calls=calls))
    return out


def golden(result):
    """Without texts, help words and window tiles, for the port's tests."""
    keep = ("main menu, row 0", "start, row 1", "players, row 4", "ten players, row 11", "levels of campaign 2, row 7",
            "movies, over 3001", "movies, pressing 3002", "new player", "new player, pressing 278", "free play, mode 2",
            "free play, over the item with help 0", "free play, landscape 7", "queens open, row 3", "landscapes open, row 20",
            "quit the game, row 1", "options, row 2 after 1 clicks", "options, row 4 after 6 clicks", "medals, set 8",
            "records, tab 1", "best times, tab 3")
    out = []
    for sc in result:
        if sc["name"] not in keep:
            continue
        calls = [[c["kind"], c.get("name", c.get("font", "")).lower()] + c.get("src", []) + c["box"]
                 + [c["color"]] + ([c["align"]] if "align" in c else [])
                 for c in sc["calls"] if "0640karte" not in c.get("name", "").lower() and c["color"] != "c4000000"
                 and not (c.get("align") == 1 and c["box"] != [10, 10] and c["font"] == "1024Font_12.tga")]
        # an open list of landscapes repeats the parts of an open list of queens
        if sc["page"] in EXTRAS_PAGES or sc["page"] == OPTIONS_PAGE:     # their texts follow the values
            calls = []
        out.append(dict({k: v for k, v in sc.items() if k != "calls"}, calls=[] if sc.get("open") == "map" else calls))
    assert len(out) == len(keep)
    return out


def main():
    argv, files = sys.argv[1:], {}
    for opt in ("--json", "--golden"):
        if opt in argv:
            i = argv.index(opt)
            files[opt] = argv[i + 1]
            del argv[i:i + 2]
    paths = [a for a in argv if not a.startswith("--")]
    exe = ui.Exe(paths[0] if paths else "extracted/exe/Ballerburg.exe")
    data = open(paths[1] if len(paths) > 1 else "extracted/Data/Main.cpr", "rb").read()
    dll = paths[2] if len(paths) > 2 else "extracted/installer/app/d3d_Dll.dll"
    tables = [ps.text_table(data, 0x9EE0, 0xC860), ps.text_table(data, 0x1020, 0x9840)]
    charset = struct.pack("<40i", *exe.ints(CHARSET, 40)).split(b"\0")[0]
    metrics = measured(dll, data, charset)
    result = collect(exe, tables, metrics, charset)
    print("%d scenes, %d drawing calls, %d hit areas" % (len(result), sum(len(s["calls"]) for s in result),
                                                        sum(len(s["hits"]) for s in result)))
    if "--json" in files:
        json.dump(result, open(files["--json"], "w"))
    if "--golden" in files:
        with open(files["--golden"], "w") as f:
            f.write("[\n" + ",\n".join(json.dumps(s) for s in golden(result)) + "\n]\n")
    if "--selfcheck" in sys.argv:
        selfcheck(result, metrics, charset)


def selfcheck(result, metrics, charset):
    by = {s["name"]: s for s in result}
    assert len(charset) == len(metrics["1024Font_12.tga"][0]) and all(len(m[0]) == len(charset) for m in metrics.values())
    shifted = {5, 6, 7, 9, 0x11, 0x12, 0x16, 0x19, 0x1A, 0x1F}
    assert [h[0] for h in by["best times, tab 0"]["hits"]] == [239, 2000, 2001, 2002, 2003]
    assert "rekorde_level2.jpg" in [c.get("name", "").split("/")[-1] for c in by["best times, tab 3"]["calls"]]
    for s in result:
        assert s["calls"], s["name"]
        if s["page"] < 0x100 and s["page"] != QUIT_PAGE:                    # the hit areas of ui_layout.py
            got = [tuple(h[1:5]) for h in s["hits"] if h[0] < 1000]
            assert got in [ui.list_menu(n, s["page"] in shifted) for n in range(1, 7)], s["name"]
    pictures = lambda n: [c["name"].split("/")[-1].lower() for c in by[n]["calls"] if "name" in c]
    assert pictures("main menu, row 0").count("mainbuttons01.tga") == 7
    assert "movie_32.jpg" in pictures("movies, row 14") and "v22.jpg" in pictures("levels of campaign 4, row 7")
    assert "a04.jpg" in pictures("free play, landscape 28")
    colours = {c["color"] for s in result for c in s["calls"] if c["kind"] == "text"}
    assert {"ff000000", "ffffeb9b", "ffffff69", "fff5f5ff", "80f5f5ff"} <= colours
    print("selfcheck ok: %d scenes" % len(result))


if __name__ == "__main__":
    main()
