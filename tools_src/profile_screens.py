#!/usr/bin/env python3
"""Profile screens of the front end: rows, texts, side symbol and clicks (P4.21d).

Usage: python3 -I tools_src/profile_screens.py [--selfcheck] [EXE [MAIN_CPR]]
Needs `pip install unicorn`. Reuses the emulator of tools_src/ui_layout.py (P5.1).

Loads the user's own two text tables where the game puts them, writes made-up profiles into the profile
record, then runs the original functions: page set-up 0x483460, frame 0x43d1c0, menu action 0x481a00.
Prints the short menu labels only and writes no file.
"""
import os
import re
import struct
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cpr_extract
import menu_pages
import ui_layout as ui
from cpr_lz_chain import decode_chain

INIT_PAGES, SET_PAGE, FRAME, ACTION = 0x484CF0, 0x483460, 0x43D1C0, 0x481A00
SCREEN, STATE, FRONT_END, SUBPAGE = 0x239B377, 0x23A383F, 0x534E99, 0x239BD74
ROW, ROW_TO_ITEM, ROW_COUNT, DELETE_SLOT = 0x239BD71, 0x239BD80, 0x23A383A, 0x23A3837
SELECTED, NAMES, COLOURS = 0x2399D40, 0x2399D41, 0x2399DFC
ROW_TEXT = 0x2219078                                  # 0x40 bytes per row, written by the page builder
TIPS_TEXT, TIPS_PTR, PHRASES_TEXT, PHRASES_PTR = 0x239BE00, 0x239B380, 0x23854C0, 0x535808
SHOWN_SYMBOL = 0x218FE49                              # index of the symbol texture that is loaded now
ACTIVE, RENDERER_READY = 0x51A62C, 0x4A2720           # frame function returns early when either is 0
START, OPTIONS, PICK, LIST, DELETE, CONFIRM = 0, 0x19, 3, 9, 5, 0x20
LIST_SCREEN, NAME_SCREEN = 9, 0x13


def text_table(data, text, pointers):
    blob, raw = decode_chain(data, text)[0], cpr_extract.decode_entry(data, pointers)[0]
    return blob, struct.unpack("<%dI" % (len(raw) // 4), raw)


class Menu(ui.Emu):
    def __init__(self, exe, tables, slots, selected, state, screen=LIST_SCREEN):
        self.strings = []
        super().__init__(exe, 800)
        for (blob, offsets), text, pointers in zip(tables, (TIPS_TEXT, PHRASES_TEXT), (TIPS_PTR, PHRASES_PTR)):
            self.u.mem_write(text, bytes(blob))
            self.u.mem_write(pointers, struct.pack("<%dI" % len(offsets), *(text + o for o in offsets)))
        for i in range(10):
            self.u.mem_write(COLOURS + i, bytes([i if i in slots else 0xFF]))
            self.u.mem_write(NAMES + 16 * i, b"Name%d\0" % i)
        self.poke(SELECTED, selected)
        self.poke(FRONT_END, 1)
        self.poke(SUBPAGE, 0)
        self.poke(SCREEN, screen)
        self.poke(STATE, state)
        self.w32(ACTIVE, 1)
        self.poke(SHOWN_SYMBOL, 0xFE)
        self.run(INIT_PAGES)
        if screen == LIST_SCREEN:
            self.run(SET_PAGE, 1)

    def headings(self):
        """Texts of the frame without the version line and the wrapped help box on the right."""
        return [t for t in self.frame()[0] if t[2] and not (440 <= t[0] < 600) and t[0] != 792]

    def poke(self, a, v):
        self.u.mem_write(a, bytes([v]))

    def peek(self, a):
        return self.u.mem_read(a, 1)[0]

    def run(self, func, *args):
        self.call(func, *args)
        if self.errors:
            raise RuntimeError("%#x: %s" % (func, self.errors))

    def sgl(self, u, addr, size, _):
        if addr == RENDERER_READY:
            return self.ret(1)
        if addr == ui.DRAW_TEXT:
            self.strings.append((self.s32(u.reg_read(ui.UC_X86_REG_ESP) + 4),
                                 self.s32(u.reg_read(ui.UC_X86_REG_ESP) + 8), self.cstr(self.arg(2))))
        super().sgl(u, addr, size, _)

    def rows(self):
        n = self.peek(ROW_COUNT)
        return [(self.peek(ROW_TO_ITEM + i), self.cstr(ROW_TEXT + 64 * i)) for i in range(n)]

    def frame(self, row=None):
        """Draw one frame; returns the texts and the name of the symbol for the highlighted row."""
        if row is not None:
            self.poke(ROW, row)
        self.strings, self.textures = [], []
        self.run(FRAME)
        symbols = [re.split(r"[/\\]", t)[-1] for t in self.textures if "symbole" in t]
        return self.strings, symbols[-1] if symbols else None

    def click(self, row):
        self.poke(ROW, row)
        self.run(ACTION, 2)
        return self.peek(STATE), self.peek(SCREEN)


def routes(img, target):
    """(state, item, entry) of every kind-1 menu entry that opens the state."""
    base, _count = menu_pages.page_bases(img)
    return [(s, j, k) for s in range(menu_pages.LAST_PAGE + 1)
            for j, k, kind, p, _c, _f in menu_pages.page_entries(img, base, s) if kind == 1 and p == target]


def main():
    paths = [a for a in sys.argv[1:] if not a.startswith("--")]
    exe_path = paths[0] if paths else "extracted/exe/Ballerburg.exe"
    exe, img = ui.Exe(exe_path), menu_pages.Image(exe_path)
    data = open(paths[1] if len(paths) > 1 else "extracted/Data/Main.cpr", "rb").read()
    tables = [text_table(data, 0x9EE0, 0xC860), text_table(data, 0x1020, 0x9840)]
    make = lambda *a, **k: Menu(exe, tables, *a, **k)

    seen = {}
    for title, slots, sel, state in (
            ("first start, no profile", (), 0, PICK), ("start, 3 profiles", (0, 1, 2), 1, PICK),
            ("list, 1 profile", (0,), 0, LIST), ("list, 3 profiles", (0, 1, 2), 1, LIST),
            ("list, 10 profiles", range(10), 1, LIST), ("delete, 3 profiles", (0, 1, 2), 1, DELETE),
            ("delete, 10 profiles", range(10), 1, DELETE), ("confirm", (0, 1, 2), 1, CONFIRM)):
        m = make(slots, sel, state)
        rows = m.rows()
        symbols = [make(slots, sel, state).frame(i)[1] for i in range(len(rows))]
        texts = m.headings()
        seen[title] = rows, symbols, texts
        print("%s (state %#x): texts at %s" % (title, state, texts))
        for i, (item, label) in enumerate(rows):
            print("  row %2d item %2d  %-18s symbol %s" % (i, item, label, symbols[i]))
    for s in (PICK, LIST, DELETE, CONFIRM):
        print("state %#x is opened by (state, item, entry): %s" % (s, [tuple(map(hex, r)) for r in routes(img, s)]))
    name = make((0,), 0, 8, screen=NAME_SCREEN)
    name.run(0x497890)
    name_texts = [t for t in name.frame()[0] if t[2]]
    print("screen 0x13 texts:", name_texts)
    name.run(0x4985E0)
    cancel = name.peek(STATE), name.peek(SCREEN), name.peek(SELECTED)
    ok = make((0,), 0, 8, screen=NAME_SCREEN)
    ok.run(0x497890)
    ok.u.mem_write(0x22196DC, b"New\0")
    ok.run(0x498540)
    done = ok.peek(STATE), ok.peek(SCREEN), ok.peek(SELECTED)
    print("name screen (state, screen, selected slot): cancel %s, OK %s" % (cancel, done))

    flow = make((0, 1, 2), 1, LIST)
    steps = [flow.click(4)]                           # "delete player"
    delete_rows = flow.rows()
    steps.append(flow.click(1))                       # second row: slot 2
    slot = flow.peek(DELETE_SLOT)
    steps.append(flow.click(0))                       # yes
    after = [flow.peek(COLOURS + i) for i in range(4)]
    print("list -> delete -> confirm -> yes: (state, screen) %s, slot %d, colours after %s" % (steps, slot, after))
    create = make((0,), 0, LIST).click(0)
    full = make(range(10), 0, LIST).click(0)
    print("new player: %s; with 10 profiles: %s" % (create, full))
    pick = make((0, 1, 2), 1, PICK)
    picked = pick.click(3), pick.peek(SELECTED)
    print("start page, row 3: (state, screen) %s, selected slot %d" % picked)
    if "--selfcheck" not in sys.argv:
        return

    labels = {t: [r[1] for r in v[0]] for t, v in seen.items()}
    heading = {t: next(x[2] for x in v[2] if x[:2] == (400, 66)) for t, v in seen.items()}
    back = {t: any(x[:2] == (400, 499) for x in v[2]) for t, v in seen.items()}
    names = lambda *n: ["Name%d" % i for i in n]
    new, remove = "Neuer Spieler", "Spieler l\xf6schen"
    assert labels == {"first start, no profile": [new], "start, 3 profiles": [new] + names(0, 1, 2),
                      "list, 1 profile": [new] + names(0), "list, 3 profiles": [new] + names(0, 1, 2) + [remove],
                      "list, 10 profiles": [new] + names(*range(10)) + [remove],
                      "delete, 3 profiles": names(0, 2), "delete, 10 profiles": names(0, *range(2, 10)),
                      "confirm": ["Ja", "Nein"]}, labels
    for t in seen:
        assert heading[t] == (remove if t.startswith(("delete", "confirm")) else "Spielerauswahl"), t
        assert back[t] != ("start" in t), t
    assert seen["list, 3 profiles"][0][-1][0] == 11 and seen["list, 3 profiles"][1][-1] == "LOESCHEN.tga"
    assert seen["list, 3 profiles"][1][0] == "NEUERSPIELER.tga"
    assert routes(img, DELETE) == [(LIST, 11, 0x63)] and routes(img, LIST) == [(OPTIONS, 0, 3)]
    assert routes(img, CONFIRM) == [(DELETE, k, 31 + k) for k in range(10)] and routes(img, PICK) == []
    assert steps == [(DELETE, 9), (CONFIRM, 9), (LIST, 9)] and slot == 2 and after == [0, 1, 0xFF, 0xFF]
    assert [r[0] for r in delete_rows] == [0, 2]
    assert create == (8, NAME_SCREEN) and full == (LIST, 9) and picked == ((START, 9), 2)
    assert cancel == (START, 9, 0) and done == (START, 9, 1), (cancel, done)
    assert img.read(FRONT_END, 1) == b"\1"
    # the program start opens state 3: mov byte [0x23a383f], 3
    assert img.read(0x40D589, 7) == b"\xc6\x05" + struct.pack("<I", STATE) + b"\3"
    print("selfcheck ok: 8 pages, 4 routes, 1 delete flow")


if __name__ == "__main__":
    main()
