#!/usr/bin/env python3
"""Golden vectors for the option and support pages of the battle screen (P8.4fp): the original code runs in an emulator.

Usage: python3 -I tools_src/hud_pages_vectors.py [--write | --selfcheck] [EXE]      (needs `pip install unicorn`)

Runs the user's own EXE at 1024x768 on made-up matches and records what it decides or hands to the renderer:
  support  0x483460 for page 0x14 (which castles, on or off), painted by screen 1: text colours and places
  options  0x483460 for page 1 in every chapter
  lock     0x45a340, the support button of the right panel
  sound    screen 0x15 (built by 0x461a20, painted by 0x462260): bars and the state of its eight buttons
  held     0x45c190, what holding one of these buttons does to the four values
  message  0x483320, the sound that comes with a message (index handed to 0x4a7480)
  clock    0x4513d0, the turn clock of chapter 5: number, colour and beeps
  target   0x452480, the mark of a weapon's last target on the second map
  flying   0x454b50, the same place for a zeppelin: only a black square
--write stores tools_src/golden/hud_pages.json, which port/test/hudPages.test.ts replays. --selfcheck compares.
No game bytes, texts or pictures are embedded; the matches are invented here.
"""
import json
import os
import random
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import battle_hud_vectors as bh  # noqa: E402
import battle_paint as bp  # noqa: E402
import ui_layout as ui  # noqa: E402
from unicorn import UC_HOOK_CODE  # noqa: E402

GOLDEN = os.path.join(HERE, "golden", "hud_pages.json")
SEED = 84
u8, i16, u32, player = bp.u8, bp.i16, bp.u32, bp.player
ME, CHAPTER, CLOCK, SECOND = 0x2378C6C, 0x2378C75, 0x2378C54, 0x53C37C
PAGE_SIZES, BACK = 0x484CF0, 0x498C70                    # entries per page; back to the screen before
LIST, PAGE, COUNT, IDS, ON = 0x483460, 0x23A383F, 0x23A383A, 0x239BD80, 0x23A3800
GROUPS, GROUP = 0x237F4B6, 0x536520                   # two bytes per counted group and castle; group of a building type
PALACE, TREASURY = 0x1D, 0x18
TRANSPORTER, GOLD, PURSE = 0x237F4A7, 0x237F420, 0x237F428
SUPPORT_LOCK, OPTIONS_LOCK = 0x5608CC, 0x5608C8
VOLUMES, COMMENTS = 0x239AB9A, 0x2399E07              # music, effects, speech; then the comments
FIRST_BUTTON, HOLD = 0x21E7174, 0x45C190
PLAY_SOUND, SAY, TEXTS = 0x4A7480, 0x483320, 0x535808
LOG_ROOM = 0x23A3842                                   # free bytes of the message ring
TOP_BAR, TURN, LIMIT, LAST_CLOCK = 0x4513D0, 0x2378FD4, 0x536A55, 0x51A678
MARK_CODE = (0x453A90, 0x453F90)
LIST_TEXT = 0x45B839


class Run(bp.Paint):
    """The painter's emulator, which also notes the sounds and the numbers of the badge."""

    def __init__(self, exe, state=()):
        super().__init__(exe, 1024)
        self.sounds, self.numbers, self.left = [], [], False
        self.u.hook_add(UC_HOOK_CODE, self.back, None, BACK, BACK)
        self.call(PAGE_SIZES)
        for a, v in [*bp.common().items(), *dict(state).items()]:
            self.u.mem_write(a, v)

    def extra(self, u, addr, size, _):
        if addr == PLAY_SOUND:
            self.sounds.append(self.arg(0))
        elif addr == bp.SPRINTF and 0x451310 <= self.site() < 0x4513D0:
            self.numbers.append(struct.unpack("<i", struct.pack("<I", self.arg(2)))[0])
        super().extra(u, addr, size, _)

    def back(self, *_):
        """An empty page closes itself."""
        self.left = True
        self.ret()

    def frame(self, screen):
        self.u.mem_write(bp.SCREEN, u8(screen))
        for b in bp.SCREENS[screen]:
            self.call(b)
        self.log = True
        self.call(bp.FRAME)
        return self.done().calls

    def done(self):
        if self.errors:
            raise RuntimeError(self.errors)
        return self

    def byte(self, a):
        return self.u.mem_read(a, 1)[0]


def counted(exe, p, kind, n):
    """State of `n` standing buildings of a type."""
    return {player(p, GROUPS) + 2 * bh.exe_bytes(exe, GROUP + kind, 1)[0]: u8(n, n)}


def rows(e):
    n = e.byte(COUNT)
    return [[a, b] for a, b in zip(e.u.mem_read(IDS, n), e.u.mem_read(ON, n))]


def support(exe, rng):
    out = []
    for n in range(30):
        me = n % 4
        palaces = [rng.random() < 0.75 for _ in range(4)]
        treasury = rng.randrange(5) > 0
        gold, purse = (rng.randrange(400, 1600), rng.choice([0, 0, 300]))
        crests = rng.sample(range(4), 4)
        state = {ME: u32(me), PAGE: u8(0x14), 0x2399948: u8(*crests), player(me, GOLD): u32(gold), player(me, PURSE): u32(purse)}
        for p in range(4):
            state.update(counted(exe, p, PALACE, palaces[p]))
        state.update(counted(exe, me, TREASURY, treasury))
        e = Run(exe, state)
        e.call(LIST, 1)
        found, texts = rows(e), []
        if not e.left:
            texts = [[*c["box"][:2], c["color"], c["font"]] for c in e.frame(1) if c["site"] == LIST_TEXT]
        out.append({"me": me, "palaces": palaces, "treasury": treasury, "gold": gold, "purse": purse, "crests": crests,
                    "left": e.left, "rows": found, "texts": texts})
        e.done()
    return out


def options(exe):
    out = []
    for chapter in range(1, 9):
        e = Run(exe, {PAGE: u8(1), CHAPTER: u8(chapter)})
        e.call(LIST, 1)
        out.append([chapter, rows(e.done())])
    return out


def lock(exe):
    out = []
    for treasury in (0, 1):
        for busy in (0, 1):
            for chapter in (1, 5, 6, 7):
                state = {player(0, TRANSPORTER): u8(busy), CHAPTER: u8(chapter), **counted(exe, 0, TREASURY, treasury)}
                e = Run(exe, state)
                e.frame(2)
                out.append([treasury, busy, chapter, e.r32(SUPPORT_LOCK), e.r32(OPTIONS_LOCK)])
    return out


def sound(exe, rng):
    out = []
    for n in range(12):
        values = [rng.randrange(8) << 4 for _ in range(3)] + [rng.randrange(6)]
        if n < 2:
            values = [[0, 0, 0, 0], [0x70, 0x70, 0x70, 5]][n]
        e = Run(exe, {VOLUMES: u8(*values[:3]), COMMENTS: u8(values[3])})
        calls = [c for c in e.frame(21) if 0x462260 <= c["site"] < 0x462750]
        out.append({"values": values, "bars": [c["box"] for c in calls if c["kind"] == "fill" and c["box"][3] == 19],
                    "off": [int(e.r32(e.r32(FIRST_BUTTON + 4 * i) + 4) == 3) for i in range(8)]})
    texts = [[*c["box"][:2], c["font"], c["align"]] for c in calls if c["kind"] == "text"]
    strips = [c["box"] for c in calls if c["kind"] == "stretch"]
    buttons = [[e.r32(e.r32(FIRST_BUTTON + 4 * i) + a) for a in (0x10, 0x14, 0x18, 0x1C)] for i in range(8)]
    return {"states": out, "texts": texts, "strips": strips, "buttons": buttons}


def held(exe, rng):
    out = []
    for button in range(8):
        for start in (0, 1, 2, 6, 7):
            values = [start << 4] * 3 + [min(5, start)]
            e = Run(exe, {VOLUMES: u8(*values[:3]), COMMENTS: u8(values[3])})
            e.frame(21)
            item, seen, clock = e.r32(FIRST_BUTTON + 4 * button), [], 10000
            e.w32(item + 0x34, clock)
            for _ in range(5):
                clock += rng.choice([90, 110, 200, 260])
                e.w32(SECOND, clock)
                e.call(HOLD, item)
                seen.append([clock - 10000, *e.u.mem_read(VOLUMES, 3), e.byte(COMMENTS)])
            out.append([button, values, seen])
            e.done()
    return out


def message(exe):
    out = []
    for clock in (0, 1, 500):
        e = Run(exe, {CLOCK: u32(clock), LOG_ROOM: i16(0x200)})
        text = e.alloc(16)
        e.u.mem_write(text, b"abc\0")
        e.w32(TEXTS, text)
        e.call(SAY, 0, 0, 0)
        out.append([clock, e.done().sounds])
    return out


def clock(exe):
    out = []
    for level, turn, limit, seconds, superweapons in (
            (9, 0, 30, (0, 10, 18, 19, 20, 20, 21, 29, 30), (0, 0, 0, 0)), (9, 2, 60, (165, 169, 171, 175), (0, 0, 0, 0)),
            (8, 0, 30, (25, 26), (0, 0, 0, 0)), (12, 1, 30, (50, 52), (0, 7, 0, 0))):
        e = Run(exe, {CHAPTER: u8(5, level), LIMIT: u8(limit), TURN: u32(turn), LAST_CLOCK: u32(limit), 0x2399948: u8(2, 0, 1, 3),
                      0x23854A0: u32(*superweapons)})
        seen = []
        e.log = True
        for s in seconds:
            e.w32(CLOCK, 16 * s + 5)
            e.sounds, e.numbers, e.calls = [], [], []
            e.call(TOP_BAR)
            colours = [c["color"] for c in e.calls if c["kind"] == "text" and 0x451310 <= c["site"] < 0x4513D0]
            seen.append([s, list(zip(e.numbers, colours)), e.sounds])
        e.done()
        out.append({"level": level, "turn": turn, "limit": limit, "superweapons": superweapons, "seen": seen})
    return out


def marks(e):
    """What the weapon view draws on top of the second map: a disc (middle, radius), a point or an arrow (place, picture)."""
    calls = [c for c in e.frame(4) if MARK_CODE[0] <= c["site"] < MARK_CODE[1] and c["color"] in (0xA0FFFFFF, 0xFFFFFFFF)]
    out = [["point", *c["box"]] for c in calls if c["kind"] == "fill"]
    out += [["arrow", *c["box"], *c["src"][:2]] for c in calls if c["kind"] == "bitmap"]
    fan = [c["box"] for c in calls if c["kind"] == "poly"]
    if fan:
        assert len(fan) == 8 and len({tuple(t[4:]) for t in fan}) == 1, fan
        out.append(["disc", *fan[0][4:], fan[0][0] - fan[0][4]])
    return out


HOME = (0, -4, -3)                                    # the own castle: type, column, row


def target(exe, rng):
    out = []
    for n in range(48):
        theirs = n // 4 % 4
        start = [theirs, rng.randrange(6, 20), rng.randrange(-20, 20)]
        x0, x1, z0, z1 = box = bh.box_of(*start)
        x, z = rng.randrange(x0, x1 + 1), rng.randrange(z0, z1 + 1)
        if n % 3 == 2:                                          # outside the castle: an arrow at the edge
            x, z = x + rng.choice([-1, 0, 1]) * 9000, z + rng.choice([-1, 1]) * 9000
        kind = 0x22 + rng.choice([0, 1, 9, 10, 12, 16, 22])
        w = bytearray(bp.weapon(255, kind))
        w[0x17:0x1C] = i16(x, z) + u8(n % 12 != 11)              # last byte: the shot came down
        state = {0x237FF01: bytes(w), player(0, 0x237F47C): i16(*bh.box_of(*HOME)), player(1, 0x237F47C): i16(*box),
                 player(1, 0x237F486): u8(theirs)}
        e = Run(exe, state)
        out.append({"start": start, "weapon": kind, "at": [x, z], "down": n % 12 != 11, "marks": marks(e)})
    return out


def flying(exe):
    """Calls on the second map's place in the zeppelin's view."""
    calls = Run(exe, {0x237FF01: bp.weapon(255, 0x34)}).frame(6)
    return [[c["kind"], c["box"], c["color"]] for c in calls if c["kind"] != "poly" and c["box"][0] >= 836 and c["box"][1] >= 583]


def collect(exe):
    rng = random.Random(SEED)
    return json.loads(json.dumps({
        "support": support(exe, rng), "options": options(exe), "lock": lock(exe), "sound": sound(exe, rng),
        "held": held(exe, rng), "message": message(exe), "clock": clock(exe), "home": HOME, "target": target(exe, rng), "flying": flying(exe)}))


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    data = collect(ui.Exe(args[0] if args else os.path.join(HERE, "..", "extracted", "exe", "Ballerburg.exe")))
    n = {k: len(v) for k, v in data.items()}
    if "--write" in sys.argv:
        with open(GOLDEN, "w") as f:
            json.dump(data, f, separators=(",", ":"))
            f.write("\n")
    elif "--selfcheck" in sys.argv:
        with open(GOLDEN) as f:
            assert data == json.load(f), "the original gives other values than %s" % GOLDEN
        assert [n[k] for k in ("support", "options", "lock", "held", "clock", "target")] == [30, 8, 16, 40, 4, 48], n
        assert data["message"] == [[0, []], [1, [0x39]], [500, [0x39]]], data["message"]
        assert data["flying"] == [["fill", [838, 585, 161, 161], 0xFF000000]], data["flying"]
        kinds = {k[0] for t in data["target"] for k in t["marks"]}
        assert kinds == {"disc", "point", "arrow"}, kinds
        print("selfcheck ok: %s" % n)
        return
    print(n)


if __name__ == "__main__":
    main()
