#!/usr/bin/env python3
"""Golden vectors for the models of a castle in the 3D view (P8.4n): the original drawing code, emulated.

Usage: python3 -I tools_src/castle_model_vectors.py [--write | --selfcheck] [EXE [DLL]]   (needs `pip install unicorn`)

Runs these functions of the user's own Ballerburg.exe on made-up castles (no game data):
  0x431ae0  the loader, only for the file name behind each model, shadow, window and ground number
  0x449a90  a building begun and finished           0x44a2a0  its flag, mill head and sails, or gem
  0x44a8b0  a weapon begun and finished             0x44af70  its parts
  0x44a550  a ruin                                  0x42cff0  the shape of a wall, which redraws it
  0x464490  damage and building, once per picture   0x44e850  wind, sails, gem and aim, once per picture
The scene graph calls of the renderer are answered by a small copy of them (AddNullObject 0x5018db0, AddChildObject
0x5018e60); the place and turn in the world are worked out by the real code of d3d_Dll.dll (0x502f260). Heights of
walls and of buildings under construction are made up, so that the golden file holds no table of the game.
--write stores the result in tools_src/golden/castle_models.json, which port/test/castleModels.test.ts replays.
--selfcheck runs everything again, compares with that file and checks the counts of the notes.
"""
import importlib.util
import json
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GOLDEN = ROOT / "tools_src/golden/castle_models.json"
_spec = importlib.util.spec_from_file_location("shot_effect_vectors", ROOT / "tools_src/shot_effect_vectors.py")
sev = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(sev)
sev.ATTACH = 0          # its machine drops children; this one keeps the scene graph

DLL_BASE, DLL_SIZE, POOL, POOL_SIZE, NODE = 0x5000000, 0xB2000, 0x3400000, 0x800000, 0x200
HANDLE_POOL = POOL + 0x400000
STACK, RETURN = sev.STACK, sev.RETURN
# Wrappers of the renderer in the EXE.
ADD_NULL, ADD_CHILD, CLONE, REMOVE, FREE = 0x4A1C90, 0x4A1C10, 0x4A1D80, 0x4A2250, 0x4A2130
WORLD, MULTIPLY = 0x502F260, 0x506D080
# Loader: calls that load by name, and the bytes the callee takes off the stack for the others.
LOADER, LOADER_END, LOAD_PARTS, LOAD_MODEL = 0x431AE0, 0x435728, 0x4A2110, 0x4A1A00
CALLEE_POPS = {0x4AA7D0: 4, 0x4AACC0: 4, 0x4D2F8D: 4}
MODELS, SHADOWS, WINDOWS, ALIEN_WINDOWS, PLANES = 0x221EB50, 0x221D950, 0x221D8C8, 0x221D840, 0x221D3C0
COUNTS = {MODELS: 0x11F, SHADOWS: 0x11F, WINDOWS: 0x22, ALIEN_WINDOWS: 0x22, PLANES: 0x11F}
# Parents of the nodes, per player (the windows have one for all).
MODEL_ROOTS, SHADOW_ROOTS, PLANE_ROOTS, WINDOW_ROOT, COMPASS = 0x219202C, 0x219203C, 0x219204C, 0x2192010, 0x2192068
# Handles that the functions keep, per player (0x390 apart) and building, weapon or ruin.
KEPT = (0x221EFD0, 0x221F2F0, 0x221F610, 0x221F930, 0x221FC50, 0x221FCC8, 0x221FD40, 0x221FD74, 0x221FDA8, 0x221FDDC)
STRIDE, HANDLES = 0x160C, 0x390
CASTLE, CELL, WEAPON, RUIN, GRID, SLOTS = 0x237F478, 0x237F4EE, 0x237FF02, 0x237FE4E, 0x2380104, 0x2380404
FIRST_CELL, FIRST_WEAPON, MILL, EMPTY = 0x237F48C, 0x237F493, 0x237F48B, 0xFF
SIZES, FULL, BUILD_TICKS, STAGES, RISE, WALL_HEIGHTS = 0x536480, 0x53516C, 0x535090, 0x52F750, 0x51D7A8, 0x534F18
CLOCK, HOUR, LEVEL_INDEX, LEVELS, DAY_KIND = 0x2378C54, 0x2378C58, 0x2378C77, 0x2399880, 0x2399975
WIND, BASE_X, BASE_Z, STRENGTH, SECONDS, PART = 0x2384C60, 0x2399868, 0x239986C, 0x2399970, 0x53BE6C, 0x53BE68
NEW_PARTICLE, NEW_FIRE = 0x4A8E60, 0x4A8F10
BUILDINGS = [t for t in range(30) if t not in (14, 23)]
WEAPONS = [*range(0x22, 0x27), *range(0x2B, 0x35)]
FLOATING = (0x34, 0x35)
READY, BUILDING = 0, 1
HIDDEN = 0x10
START, HEIGHT = (-3, 5), -1536          # start cell of the castle, height of its ground in world units
NIGHT = 0x1800
FOLDERS = ("objects\\buildings\\", "objects\\objects\\", "objects\\groundplanes\\", "objects\\shadows\\",
           "objects\\lightobjects\\", "objects\\lightobjectsalien\\")


class Machine(sev.Machine):
    def __init__(self, exe, dll):
        import unicorn
        self.nodes, self.clones = 0, {}
        super().__init__(exe)
        uc = self.uc
        uc.mem_map(POOL, POOL_SIZE)
        uc.mem_map(DLL_BASE, DLL_SIZE)
        data = Path(dll).read_bytes()
        pe = struct.unpack_from("<I", data, 0x3C)[0]
        count, opt = struct.unpack_from("<H", data, pe + 6)[0], struct.unpack_from("<H", data, pe + 20)[0]
        assert struct.unpack_from("<I", data, pe + 52)[0] == DLL_BASE
        for i in range(count):
            _, _, va, size, raw = struct.unpack_from("<8s4I", data, pe + 24 + opt + 40 * i)
            uc.mem_write(DLL_BASE + va, data[raw:raw + size])
        self.names = self.load_names()
        for at, answer in ((ADD_NULL, self.add_null), (ADD_CHILD, self.add_child), (REMOVE, self.remove), (FREE, lambda *_: 0),
                           (NEW_PARTICLE, lambda *_: 0), (NEW_FIRE, lambda *_: 0)):
            uc.hook_add(unicorn.UC_HOOK_CODE, self.answer(answer), begin=at, end=at)
        for t in range(0x22):
            uc.mem_write(RISE + 4 * t, struct.pack("<f", 4 + t / 2))
        for t in range(15):
            uc.mem_write(WALL_HEIGHTS + 2 * t, struct.pack("<h", 256 * (t + 2)))
        self.clean()

    # ---- file names ----

    def load_names(self):
        """Runs the loader with every call skipped and gives the file name for each slot of the five tables."""
        import unicorn
        names = {}

        def step(uc, at, size, _):
            code = bytes(uc.mem_read(at, size))
            if code[0] == 0xE8:
                target = (at + 5 + struct.unpack("<i", code[1:5])[0]) & 0xFFFFFFFF
            elif code[:2] == b"\xff\x15":
                target = "import"
            else:
                return
            esp, value = uc.reg_read(self.x86.UC_X86_REG_ESP), POOL + 0x1000
            if target in (LOAD_PARTS, LOAD_MODEL):
                value = HANDLE_POOL + 4 * len(names)
                names[value] = self.text(self.u32(esp))
            elif target == 0x4D2F8D:        # a string object made from its text
                self.i32(uc.reg_read(self.x86.UC_X86_REG_ECX), self.u32(esp))
            uc.reg_write(self.x86.UC_X86_REG_EAX, value)
            uc.reg_write(self.x86.UC_X86_REG_ESP, esp + CALLEE_POPS.get(target, 0))
            uc.reg_write(self.x86.UC_X86_REG_EIP, at + size)

        # Objects are made up; the loader writes through the pointer to their material.
        self.i32(POOL + 0x1110, POOL + 0x1800)
        self.uc.mem_write(HANDLE_POOL, struct.pack("<I", POOL + 0x1800) * 0x2000)
        hook = self.uc.hook_add(unicorn.UC_HOOK_CODE, step, begin=LOADER, end=LOADER_END)
        self.call(LOADER)
        self.uc.hook_del(hook)
        tables = {}
        for table, count in COUNTS.items():
            for i, handle in enumerate(self.read("%dI" % count, table)):
                if handle:
                    tables[table, i] = names[handle].lower().replace("/", "\\")
        return tables

    def text(self, at):
        raw = bytes(self.uc.mem_read(at, 128))
        return raw[:raw.index(0)].decode("latin-1")

    # ---- the renderer's scene graph ----

    def answer(self, function):
        def run(*_):
            esp = self.uc.reg_read(self.x86.UC_X86_REG_ESP)
            self.leave(function(*self.read("7I", esp + 4)))
        return run

    def node(self):
        at = POOL + 0x2000 + NODE * self.nodes
        self.nodes += 1
        self.uc.mem_write(at, bytes(NODE))
        for angle in (0x20, 0x30, 0x40):        # 0x50186c0: no angle worked out yet
            self.uc.mem_write(at + angle + 4, struct.pack("<3f", 1234, 0, 1))
        for i in (0x80, 0x94, 0xA8):
            self.uc.mem_write(at + i, struct.pack("<f", 1))
        return at

    def new_object(self, origin):               # CLONE, through the hook of the parent class
        if not self.nodes and not hasattr(self, "names"):
            return super().new_object(origin)
        at = self.node()
        self.clones[at] = origin
        return at

    def hang(self, node, parent, place):
        first = self.u32(parent + 0x18)
        self.i32(node + 0x10, first)
        if first:
            self.i32(first + 0x14, node)
        self.i32(parent + 0x18, node)
        self.i32(node + 0xC, parent)
        self.uc.mem_write(node + 0xC0, struct.pack("<3I", *place))
        return node

    def add_null(self, parent, x, y, z, kind, *_):
        assert kind == 0
        return self.hang(self.node(), parent, (x, y, z))

    def add_child(self, node, parent, x, y, z, *_):
        return self.hang(node, parent, (x, y, z))

    def remove(self, node, *_):
        after, before, parent = self.u32(node + 0x10), self.u32(node + 0x14), self.u32(node + 0xC)
        if after:
            self.i32(after + 0x14, before)
        if before:
            self.i32(before + 0x10, after)
        if self.u32(parent + 0x18) == node:
            self.i32(parent + 0x18, after)
        return 1

    # ---- castles ----

    def clean(self):
        """No castle on the map: four players without buildings, weapons and nodes."""
        self.nodes, self.clones = 0, {}
        self.uc.mem_write(CASTLE - 0x100, bytes(4 * STRIDE))
        for player in range(4):
            for field in (FIRST_CELL, FIRST_WEAPON, MILL):
                self.uc.mem_write(field + STRIDE * player, b"\xff")
            self.uc.mem_write(GRID + STRIDE * player, b"\xff" * 0x600)
            for root in (MODEL_ROOTS, SHADOW_ROOTS, PLANE_ROOTS):
                self.i32(root + 4 * player, self.node())
        for kept in KEPT:
            for player in range(4):
                self.uc.mem_write(kept + 4 * HANDLES * player, bytes(4 * 13 if kept >= 0x221FD40 else 4 * 30))
        for one in (WINDOW_ROOT, COMPASS, 0x2191FF8):
            self.i32(one, self.node())
        self.i32(CLOCK, 0)
        self.i32(HOUR, NIGHT)
        self.uc.mem_write(DAY_KIND, b"\0")
        self.uc.mem_write(LEVELS, b"\0")
        self.uc.mem_write(LEVEL_INDEX, b"\0")

    def castle(self, kind, player=1, wind=(300, 200)):
        self.clean()
        self.player, self.count = player, {CELL: 0, WEAPON: 0, RUIN: 0}
        at = CASTLE + STRIDE * player
        self.uc.mem_write(at, struct.pack("<bbh", *START, HEIGHT))
        self.uc.mem_write(at + 0xE, bytes([kind]))
        self.uc.mem_write(WIND, struct.pack("<2i", *wind))
        self.uc.mem_write(BASE_X, bytes(8))
        self.uc.mem_write(STRENGTH, b"\0")
        self.uc.mem_write(SECONDS, struct.pack("<f", 0.5))

    def size(self, kind):
        return self.read("b", SIZES + kind)[0]

    def draw_cell(self, i, state, value=0):
        at = CELL + STRIDE * self.player + 12 * i
        self.uc.mem_write(at + 2, struct.pack("<H", self.read("H", at + 2)[0] & 0x3000 | state << 14 | value))
        self.call(0x449A90, self.player, i)

    def cell(self, kind, x, y, turn, finished=True, durability=None):
        """A building as 0x408100 enters it: begun, and finished after that."""
        i, own = self.count[CELL], STRIDE * self.player
        self.count[CELL] += 1
        full = self.read("B", FULL + kind)[0]
        self.uc.mem_write(CELL - 1 + own + 12 * i, struct.pack(
            "<BHHB", self.read("B", FIRST_CELL + own)[0], kind << 10 | y << 5 | x, turn << 12, full if durability is None else durability))
        self.uc.mem_write(FIRST_CELL + own, bytes([i]))
        for a in range(self.size(kind)):
            for b in range(self.size(kind)):
                self.uc.mem_write(GRID + own + 24 * (x + a) + y + b, bytes([i]))
        self.draw_cell(i, BUILDING, 1)
        if finished:
            self.draw_cell(i, READY)
        return i

    def weapon(self, kind, x, y, aim=0, elevation=0, finished=True, flight=None):
        i, own = self.count[WEAPON], STRIDE * self.player
        self.count[WEAPON] += 1
        at = WEAPON + own + 36 * i
        self.uc.mem_write(at - 1, struct.pack("<BHHH", self.read("B", FIRST_WEAPON + own)[0], kind << 10 | y << 5 | x, BUILDING << 14,
                                              flight[3] if flight else 0))
        self.uc.mem_write(FIRST_WEAPON + own, bytes([i]))
        if flight:
            self.uc.mem_write(at + 0xA, struct.pack("<3h3h", *flight[:3], *flight[:3]))
        else:
            self.uc.mem_write(at + 0xC, struct.pack("<H", elevation << 10 | aim))
        self.call(0x44A8B0, self.player, i)
        if finished:
            self.uc.mem_write(at + 2, bytes(2))
            self.call(0x44A8B0, self.player, i)
        return i

    def ruin(self, kind, x, y, turn, clock=5):
        i = self.count[RUIN]
        self.count[RUIN] += 1
        self.i32(sev.RAND, clock)
        self.uc.mem_write(RUIN + STRIDE * self.player + 6 * i, struct.pack("<HH", kind << 10 | y << 5 | x, turn << 12))
        self.call(0x44A550, self.player, i)

    def picture(self):
        """What the game does for every picture: motion first, then damage and building."""
        self.call(0x44E850)
        self.call(0x464490)

    # ---- what is drawn ----

    def drawn(self):
        """Every visible model as [layer, file name, 3 x 4 matrix], in no special order."""
        out = []
        layers = (("solid", MODEL_ROOTS + 4 * self.player, MODELS), ("shadow", SHADOW_ROOTS + 4 * self.player, None),
                  ("ground", PLANE_ROOTS + 4 * self.player, PLANES), ("windows", WINDOW_ROOT, None))
        for layer, root, table in layers:
            root = self.u32(root)
            first = self.u32(root + 0x18)
            if not first:
                continue
            self.uc.reg_write(self.x86.UC_X86_REG_ESI, first)
            self.uc.reg_write(self.x86.UC_X86_REG_EDI, root)
            self.call(WORLD)
            self.collect(first, layer, table, out)
        return out

    def collect(self, node, layer, table, out):
        while node:
            tag, flags = self.u32(node + 8), self.u32(node + 0xD8)
            name = None
            if table is None:
                name = self.by_handle(self.clones[node])
            elif tag & 0xFFFFF000 == 0xB1EC000:
                name = self.names.get((table, tag & 0x7FF))
            if name and not flags & HIDDEN:
                m = self.read("12f", node + 0x80)
                place = self.read("3f", node + 0xB0)
                out.append([layer, name, [v for r in range(3) for v in (*m[4 * r:4 * r + 3], place[r])]])
            self.collect(self.u32(node + 0x18), layer, table, out)
            node = self.u32(node + 0x10)

    def by_handle(self, handle):
        if not hasattr(self, "handles"):
            self.handles = {self.u32(table + 4 * i): name for (table, i), name in self.names.items()}
        return self.handles[handle]


def short(v):
    v = round(v, 4)
    return int(v) if v == int(v) else v


class Recorder:
    """Turns models into numbers: [number of the file name, matrix], with each name and turn stored once."""

    def __init__(self):
        self.names, self.turns = [], []

    def number(self, table, value):
        if value not in table:
            table.append(value)
        return table.index(value)

    def rows(self, drawn):
        out = []
        for layer, name, m in drawn:
            assert name.startswith(FOLDERS), name
            turn = [short(v) for i, v in enumerate(m) if i % 4 < 3]
            out.append([self.number(self.names, name), self.number(self.turns, turn), *(short(m[i]) for i in (3, 7, 11))])
        return sorted(out)


def generate(exe, dll):
    m, r = Machine(exe, dll), Recorder()
    x, y = 6, 9
    out = {"start": START, "height": HEIGHT, "at": [x, y], "wind": [300, 200], "seconds": 0.5}
    kinds = range(0x36)
    out["sizes"] = [m.size(k) for k in kinds]
    out["stages"] = [m.u32(STAGES + 8 * k + 4) for k in range(0x22)]
    out["rise"] = [m.read("f", RISE + 4 * k)[0] for k in range(0x22)]
    out["wallHeights"] = [m.read("h", WALL_HEIGHTS + 2 * k)[0] for k in range(15)]

    # Whole buildings in every quarter turn and castle type, at night, by turns on a normal and an alien level.
    out["buildings"] = []
    for kind in BUILDINGS:
        for castle in range(4):
            for turn in range(4):
                alien = (castle + turn) & 1
                m.castle(castle)
                m.uc.mem_write(LEVELS, bytes([6 if alien else 3]))
                m.cell(kind, x, y, turn)
                m.picture()
                out["buildings"].append([kind, castle, turn, alien, r.rows(m.drawn())])

    # Damage: durability from full to 0 and back in one castle; only what differs from the value before.
    out["damage"] = []
    for kind in BUILDINGS:
        m.castle(1)
        i, full = m.cell(kind, x, y, 1), m.read("B", FULL + kind)[0]
        steps = []
        for durability in [*range(full, -1, -1), *range(1, full + 1)]:
            m.uc.mem_write(CELL + STRIDE + 12 * i + 4, bytes([durability]))
            for _ in range(11):                 # a full round of the flag's pictures
                m.picture()
            seen = [[row[0], *row[2:]] for row in r.rows(m.drawn())]
            if not steps or steps[-1][1] != seen:
                steps.append([durability, seen])
        out["damage"].append([kind, full, steps])

    # Under construction: ticks left against the whole time, and durability above, at and below what is built.
    out["construction"] = []
    for kind in BUILDINGS:
        whole, full = m.read("h", BUILD_TICKS + 2 * kind)[0] * 16, m.read("B", FULL + kind)[0]
        if not whole:                           # stands at once
            continue
        for part in (16, 13, 11, 8, 5, 3, 1):
            left = max(1, min(whole, whole * part // 16) - part % 3)
            built = ((256 - left * 256 // whole) * full) >> 8
            for durability in sorted({built, built * 3 // 5, built // 4, 0}):
                castle, turn = part & 3, (part >> 2) & 3
                m.castle(castle)
                i = m.cell(kind, x, y, turn, False, durability)
                m.uc.mem_write(CELL + STRIDE + 12 * i + 2, struct.pack("<H", turn << 12 | BUILDING << 14 | left))
                m.picture()
                out["construction"].append([kind, castle, turn, left, whole, durability, r.rows(m.drawn())])

    # Ruins of every type. Types outside 15 to 31 draw a random quarter turn.
    out["ruins"] = []
    for kind in range(0x22):
        for turn in range(4):
            m.castle(3 - turn)
            m.ruin(kind, x, y, turn, 5 + 11 * turn)
            out["ruins"].append([kind, 3 - turn, turn, r.rows(m.drawn())])

    # Weapons: on the ground (large ones on their platform) and small ones on each kind of wall and tower, turned and
    # raised; then the same weapon while it is built.
    out["weapons"] = []
    for n, kind in enumerate(k for k in WEAPONS if k not in FLOATING):
        base = {**dict.fromkeys(range(0x22, 0x26), 0x1F), **dict.fromkeys((0x26, 0x2D, 0x31, 0x32), 0x20)}.get(kind)
        for case in range(8):
            castle, aim, elevation = case & 3, (0, 90, 180, 271, 359, 450, 533, 719)[case], (case * 7 + n) % 32
            wall = None if base else (None if case % 3 == 0 else (n * 3 + case) % 14)
            finished = case != 5
            m.castle(castle)
            under = base or wall
            if under is not None:
                m.cell(under, x, y, 0, finished or under != base)
            m.weapon(kind, x, y, aim, elevation, finished)
            m.picture()
            rows = [row for row in r.rows(m.drawn()) if wall is None or "mauer" not in r.names[row[0]] and "turm" not in r.names[row[0]]]
            out["weapons"].append([kind, castle, aim, elevation, -1 if wall is None else wall, int(finished), rows])

    # Zeppelin and treasure chest in the air.
    out["flights"] = []
    for kind in FLOATING:
        for flight in ((1024, -4000, -2048, 0), (-300, -2500, 777, 1000), (5000, -3000, 9000, 3333)):
            m.castle(2)
            m.weapon(kind, x, y, finished=False, flight=flight)
            m.picture()
            out["flights"].append([kind, *flight, r.rows(m.drawn())])

    # Walls: both sizes with every pattern of neighbours, which are walls of the same size or towers.
    out["walls"] = []
    for wall in (0, 6):
        for mask in range(16):
            castle, tower = mask & 3, 12 + (mask >> 2 & 1) if mask & 1 else wall
            m.castle(castle)
            around = [(x, y - 1), (x + 1, y), (x, y + 1), (x - 1, y)]
            i = m.cell(wall, x, y, 0)
            for bit, (a, b) in enumerate(around):
                if mask >> bit & 1:
                    m.cell(tower if bit % 2 == 0 and m.size(tower) == 1 else wall, a, b, 0)
            m.call(0x42CFF0, 1, x, y, 0)
            m.picture()
            word, flags = m.read("HH", CELL + STRIDE + 12 * i)
            cells = [[k >> 10, k & 31, k >> 5 & 31, f >> 12 & 3] for k, f in
                     (m.read("HH", CELL + STRIDE + 12 * j) for j in range(m.count[CELL]))]
            out["walls"].append([wall, mask, castle, [word >> 10, flags >> 12 & 3], cells, r.rows(m.drawn())])
    out["names"], out["turns"] = r.names, r.turns
    return out


def selfcheck(got):
    assert got == json.loads(GOLDEN.read_text()), "differs from the golden file"
    counts = {key: len(got[key]) for key in ("buildings", "construction", "ruins", "weapons", "flights", "walls")}
    models = sum(len(case[-1]) for key in counts for case in got[key])
    steps = sum(len(steps) for _, _, steps in got["damage"])
    print("OK: " + ", ".join(f"{n} {key}" for key, n in counts.items()) + f", {len(got['damage'])} types damaged in {steps} steps; "
          f"{models} placed models, {len(got['names'])} files")


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    exe = args[0] if args else ROOT / "extracted/exe/Ballerburg.exe"
    dll = args[1] if len(args) > 1 else ROOT / "extracted/installer/app/d3d_Dll.dll"
    got = json.loads(json.dumps(generate(exe, dll)))
    if "--write" in sys.argv:
        GOLDEN.write_text(json.dumps(got, separators=(",", ":")) + "\n")
    selfcheck(got)


if __name__ == "__main__":
    main()
