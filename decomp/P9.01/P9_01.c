/* P9.01 - C reconstruction, module 0x401000-0x4071c0 (40 functions). PRIVATE: game-derived, never commit.
 * Source of each body: Ghidra pseudocode (extracted_out/decomp/functions/<addr>.c) checked against the
 * explanation notes/P1.18b-explain-400000-41ffff.md.
 * Calling convention: thiscall functions take the object (ECX) as the first parameter `self`.
 * Library and import code is NOT part of this module: it is declared below as "lib_" (MFC/CRT) or
 * "bridge_" (Archiver.dll import, or a virtual call into MFC CFile). A bridge traps until it is wired to
 * the emulator, so every function that calls one is L1 at most until its vectors run.
 */
#include "arena.h"


/* ---- library code (MFC/CRT), outside this module ---- */
void lib_4d1fdc(uint32_t self);      /* CFile::CFile */
void lib_4d20d1(uint32_t self);      /* CFile::~CFile (tail target of 0x401070) */
void lib_4d2b68(uint32_t mem);       /* operator delete */
uint32_t lib_4b7e56(uint32_t path, int32_t mode); /* _access */
void lib_4b7e9c(uint32_t msg);       /* printf */
uint32_t lib_4ac54e(uint32_t self, uint32_t path, uint32_t flags); /* CFile::Open helper (0x4ac54e) */
void lib_4ac548(uint32_t self);      /* CFile::Close helper */
uint32_t lib_4ac55a(uint32_t self);  /* CFile::GetLength helper */

/* ---- Archiver.dll imports (cpr_*) and CFile virtual calls ---- */
uint32_t bridge_cpr_OpenFile(uint32_t path, uint32_t container);
void bridge_cpr_CloseFile(uint32_t handle);
int32_t bridge_cpr_ReadFromFile(uint32_t handle, uint32_t buf, uint32_t count);
int32_t bridge_cpr_SeekFile(uint32_t handle, int32_t off, uint32_t origin);
int32_t bridge_cpr_GetFileLength(uint32_t handle);
/* virtual call: vtable slot `slot` of the object at `obj` (its first dword is the vtable), with up to 3 args */
uint32_t bridge_vcall(uint32_t obj, uint32_t slot, uint32_t a1, uint32_t a2, uint32_t a3);
uint64_t bridge_vcall64(uint32_t obj, uint32_t slot); /* returns edx:eax (ULONGLONG) */

/* forward declarations of the module's functions (signatures with the object as `self` where thiscall) */
void f401070(uint32_t self);
void f401230(uint32_t self, int32_t off, uint32_t origin);
uint32_t f411ef0(void);
void f42bc60(uint32_t id, uint32_t text, uint32_t a, uint32_t b); /* announcement, other module */
void f44d0c0(uint32_t x, uint32_t height, uint32_t z, uint32_t layer); /* object record add, other module */
void f4077d0(uint32_t a, uint32_t b, uint32_t c, uint32_t d);  /* cancel queued actions, other module */
void f44c650(uint32_t owner, uint32_t slot);                   /* weapon removal support, other module */
void f413cd0(uint32_t owner, uint32_t slot);                   /* weapon/building callback, other module */
void f49c3c0(uint32_t owner, uint32_t slot);                   /* network order, other module */
uint32_t f41efb0(int32_t owner, uint32_t slot, uint32_t out); /* fills a value at out, other module */
void f4a0090(uint32_t shot, uint32_t tick);                   /* shot step, other module */
void f49b8d0(uint32_t owner, uint32_t type, uint32_t x, uint32_t y, uint32_t extra); /* network order, other module */
void f4136c0(uint32_t owner, uint32_t index);                 /* building ruin removal, other module */
void f403820(uint32_t id);
uint32_t f402970(void);
uint32_t f402b40(void);
uint32_t f4012a0(uint32_t self);
uint64_t f401280(uint32_t self);
int32_t f401080(uint32_t self, uint32_t buf, uint32_t count);
void f405c20(uint32_t owner, uint32_t cell, int32_t quiet);     /* castle building removal (0x405c20, this module) */
void f406220(int32_t owner, uint32_t slot);                     /* castle weapon removal (0x406220, this module) */
void f411ee0(uint32_t seed);                                    /* random seed, other module */
void f42c220(uint32_t a, uint32_t b, uint32_t c);              /* speech line (args: player, castle, value), other module */
void f4491d0(int32_t x, int32_t z, uint32_t kind);             /* fire start, other module */
void f483320(uint32_t id, uint32_t a, uint32_t b, uint32_t c); /* message, other module */
void f406560(uint32_t owner, uint32_t type, uint32_t index);   /* building effect record, this module (0x406560) */
uint32_t f41f420(uint32_t owner, uint32_t cell, uint32_t addr); /* table value at addr for the building, other module */
void f439350(uint32_t x, uint32_t z, uint32_t value);          /* effect/sound queue, other module */
uint64_t f418c20(uint32_t owner, uint32_t index, uint32_t mask); /* random building pick, other module */
void f4496a0(uint32_t owner, uint32_t cell);                   /* lightning/effect on a building, other module */
void f44a490(uint32_t owner, uint32_t cell);                   /* release the cell's models, other module */
void f413200(uint32_t owner, uint32_t cell);                   /* unlink the building record, other module */
void f42cff0(uint32_t owner, uint32_t x, uint32_t y, uint32_t mode); /* wall pieces, other module */
void f4857c0(void);                                            /* cursor refresh, other module */
void f485ba0(void);                                            /* cursor refresh, other module */
uint32_t f4135e0(uint32_t owner);                              /* ruin record index, other module */
void f413920(uint32_t owner, uint32_t index);                  /* ruin record, other module */

#define CPR_VTABLE 0x4ed9bc
#define OFF_PTR 0x04      /* embedded CFile */
#define OFF_POS 0x14      /* read position */
#define OFF_OK 0x18       /* success flag / file ok */
#define OFF_CONT 0x1c     /* Archiver container handle (0 = disk) */
#define OFF_HANDLE 0x20   /* handle returned by cpr_OpenFile */

/* ---- 0x401000 .. 0x4012d0: CprFile class (thiscall) ---- */

/* 0x401000  CprFile::CprFile(container)  ghidra FUN_00401000 */
void f401000(uint32_t self, uint32_t container) {
    lib_4d1fdc(self);
    M32(self) = CPR_VTABLE;
    M32(self + OFF_CONT) = container;
    M32(self + OFF_HANDLE) = 0;
    M32(self + OFF_OK) = 0;
}

/* 0x401030  CprFile::scalar deleting destructor(flags)  ghidra FUN_00401030 */
void f401030(uint32_t self, uint8_t flags) {
    f401070(self);
    if ((flags & 1) != 0) {
        lib_4d2b68(self);
    }
}

/* 0x401050  CprFile::CprFile() for plain disk files  ghidra FUN_00401050 */
void f401050(uint32_t self) {
    lib_4d1fdc(self);
    M32(self) = CPR_VTABLE;
    M32(self + OFF_CONT) = 0;
    M32(self + OFF_HANDLE) = 0;
    M32(self + OFF_OK) = 0;
}

/* 0x401070  CprFile::~CprFile  ghidra FUN_00401070
 * The file opened inside a container is not closed here (see the explanation). Kept as in the original. */
void f401070(uint32_t self) {
    M32(self) = CPR_VTABLE;
    lib_4d20d1(self); /* tail jump; ECX is still self */
}

/* 0x401080  CprFile::Read(buf, count)  ghidra FUN_00401080 */
int32_t f401080(uint32_t self, uint32_t buf, uint32_t count) {
    int32_t r;
    if (M32(self + OFF_CONT) == 0) {
        r = (int32_t)bridge_vcall(self + OFF_PTR, 0x34, buf, count, 0);
    } else {
        r = bridge_cpr_ReadFromFile(M32(self + OFF_HANDLE), buf, count);
    }
    M32(self + OFF_POS) = (uint32_t)((int32_t)M32(self + OFF_POS) + r);
    return r;
}

/* 0x4010f0  CprFile::Exists(path)  ghidra FUN_004010f0 */
uint32_t f4010f0(uint32_t self, uint32_t path) {
    uint32_t h;
    if (M32(self + OFF_CONT) == 0) {
        h = lib_4b7e56(path, 4);
        M32(self + OFF_POS) = 0;
        if (h == 0) {
            return 1;
        }
    } else {
        h = bridge_cpr_OpenFile(path, M32(self + OFF_CONT));
        if (h != 0) {
            bridge_cpr_CloseFile(h);
            M32(self + OFF_POS) = 0;
            return 1;
        }
        M32(self + OFF_POS) = 0;
    }
    return 0;
}

/* 0x401190  CprFile::Open(path, flags)  ghidra FUN_00401190 */
uint32_t f401190(uint32_t self, uint32_t path, uint32_t flags) {
    uint32_t r;
    if (M32(self + OFF_CONT) == 0) {
        r = bridge_vcall(self + OFF_PTR, 0x20, path, flags, 0);
        M32(self + OFF_OK) = r;
        M32(self + OFF_POS) = 0;
        return r;
    }
    M32(self + OFF_HANDLE) = bridge_cpr_OpenFile(path, M32(self + OFF_CONT));
    M32(self + OFF_OK) = (M32(self + OFF_HANDLE) != 0);
    M32(self + OFF_POS) = 0;
    return (M32(self + OFF_HANDLE) != 0);
}

/* 0x4011f0  CprFile::Close()  ghidra FUN_004011f0 */
void f4011f0(uint32_t self) {
    if (M32(self + OFF_CONT) == 0) {
        bridge_vcall(self + OFF_PTR, 0x4c, 0, 0, 0);
    } else {
        bridge_cpr_CloseFile(M32(self + OFF_HANDLE));
    }
    M32(self + OFF_HANDLE) = 0;
    M32(self + OFF_OK) = 0;
}

/* 0x401230  CprFile::Seek(offset, origin)  ghidra FUN_00401230 */
void f401230(uint32_t self, int32_t off, uint32_t origin) {
    if (M32(self + OFF_CONT) == 0) {
        M32(self + OFF_POS) = bridge_vcall(self + OFF_PTR, 0x28, (uint32_t)off, origin, 0);
    } else {
        M32(self + OFF_POS) = (uint32_t)bridge_cpr_SeekFile(M32(self + OFF_HANDLE), off, origin);
    }
}

/* 0x401280  CprFile::GetLength()  ghidra FUN_00401280
 * Disk: CFile::GetLength returns ULONGLONG in edx:eax; this function keeps edx (see IsAtEnd). */
uint64_t f401280(uint32_t self) {
    if (M32(self + OFF_CONT) == 0) {
        return bridge_vcall64(self + OFF_PTR, 0x30);
    }
    return (uint64_t)(uint32_t)bridge_cpr_GetFileLength(M32(self + OFF_HANDLE));
}

/* 0x4012a0  CprFile::GetPosition()  ghidra FUN_004012a0 (only eax is set; edx is left as it was) */
uint32_t f4012a0(uint32_t self) {
    return M32(self + OFF_POS);
}

/* 0x4012b0  CprFile::IsAtEnd()  ghidra FUN_004012b0
 * Ghidra: uVar1 = GetPosition() is a 64-bit value whose high dword is the edx left by GetLength.
 * So the result is (int)(edx of GetLength) <= (int)position. For a disk file edx is the high dword of
 * the length (0 for files under 4 GB), which makes the test true for every position >= 0. Flagged in
 * the notes as a suspected original bug; the emulator decides (P9.01 vectors). */
bool f4012b0(uint32_t self) {
    uint64_t len = f401280(self);
    uint32_t pos = f4012a0(self);
    uint32_t edx_left = (uint32_t)(len >> 32); /* edx left by GetLength */
    return (int32_t)edx_left <= (int32_t)pos;
}

/* 0x4012d0  CprFile::ReadLine(buf, size)  ghidra FUN_004012d0 */
uint32_t f4012d0(uint32_t self, uint32_t buf, int32_t size) {
    uint32_t pos = f4012a0(self);
    int32_t n = f401080(self, buf, (uint32_t)size);
    int32_t i = 0;
    char c;
    if (n < 1) {
        return 0;
    }
    if (0 < n) {
        for (;;) {
            c = (char)M8(buf + i);
            if (c == '\r' || c == '\n' || c == '\0') {
                break;
            }
            i++;
            if (n <= i) {
                f401230(self, (int32_t)pos + i, 0);
                return buf;
            }
        }
        M8(buf + i) = 0;
        for (;;) {
            i++;
            if (i >= n) {
                break;
            }
            c = (char)M8(buf + i);
            if (!(c == '\r' || c == '\n' || c == '\0')) {
                break;
            }
            M8(buf + i) = 0;
        }
    }
    f401230(self, (int32_t)pos + i, 0);
    return buf;
}

/* ---- 0x401360 .. 0x401540: scatter helpers and terrain height (cdecl) ---- */

/* 0x401360  scatter_build_running_sums(grid, sums) -> total of the 63x63 cells  ghidra FUN_00401360 */
int32_t f401360(uint32_t grid, uint32_t sums) {
    int32_t total = 0;
    uint32_t col, row;
    for (col = 0; col < 0x3f; col++) {
        for (row = 0; row < 0x3f; row++) {
            total += (int32_t)M8(grid + row * 64 + col);
            M32(sums + (row * 64 + col) * 4) = (uint32_t)total;
        }
    }
    return total;
}

/* 0x4013b0  random_below(mask, limit)  ghidra FUN_004013b0 (generator 0x411ef0 is declared in part d) */
uint32_t f4013b0(uint32_t mask, uint32_t limit) {
    uint32_t v;
    if (mask == 0) {
        return 0;
    }
    do {
        v = f411ef0();
        if (mask > 0x7fff) {
            v |= (f411ef0() << 15);
        }
    } while ((v & mask) >= limit);
    return v & mask;
}

/* 0x401540  terrain_height_at(x, z, heights)  ghidra FUN_00401540 (heights: int16 grid, 128 x 128 corners) */
int32_t f401540(uint32_t x, uint32_t z, uint32_t heights) {
    int32_t u = (int32_t)(x & 0x3ffu);
    int32_t v = (int32_t)(z & 0x3ffu);
    uint32_t t = ((z + 0x8000u) & 0xfffffc07u) | (uint32_t)(((int32_t)(x + 0x8000u)) >> 7);
    int32_t cell = ((int32_t)t >> 3) + 0x1020;
    int32_t h00 = (int16_t)M16(heights + cell * 2);
    int32_t h10, h01, h11;
    if (u - v < 1) {
        h10 = (int16_t)M16(heights + 0x100 + cell * 2);
        h11 = (int16_t)M16(heights + 0x102 + cell * 2);
        return (((h11 - h10) * u + (h10 - h00) * v) >> 10) + h00;
    }
    h01 = (int16_t)M16(heights + 2 + cell * 2);
    h11 = (int16_t)M16(heights + 0x102 + cell * 2);
    return (((h11 - h01) * v + (h01 - h00) * u) >> 10) + h00;
}

/* ---- queue and order functions (cdecl) ----
 * Other modules: slot allocator 0x407660, queue insert 0x407680, network senders 0x49bba0/0x49c5e0/0x49c6d0,
 * generator 0x411ef0. Declared here until their modules land. Event records: 0x23a4300 + slot * 0x40 (see notes). */
uint32_t f407660(void);
void f407680(uint32_t slot);
void f49bba0(uint32_t owner, uint32_t cell, uint32_t points);
void f49c5e0(uint32_t owner, uint32_t type, uint32_t index);
void f49c6d0(uint32_t owner, uint32_t target, uint32_t spell, uint32_t count);
uint32_t f411ef0(void);

#define EV_BASE 0x23a4300u
#define EV(slot) (EV_BASE + (uint32_t)(slot) * 0x40u)
#define GAME_NET M8(0x2378c7c)
#define TICK M32(0x2378c54)
#define EV_SEQ M32(0x2378c68)
#define PLAYER_STRIDE 0x160cu
#define MI16(a) (*(int16_t *)(arena + (a)))
#define CASTLE_BLOCK(i) (0x237f47cu + (uint32_t)(i) * 0x160cu)

/* 0x406720  noop  ghidra FUN_00406720 (body is a single ret) */
void f406720(void) {
}

/* 0x406540  shot_replay_stored_hit()  ghidra FUN_00406540 */
void f406540(void) {
    M32(0x23c1ea8) = 0x23b4334u;
    f403820(M32(0x23b4358));
}

/* 0x4070c0  order_demolish(owner, type, index)  ghidra FUN_004070c0 */
uint32_t f4070c0(uint32_t owner, uint32_t type, uint32_t index) {
    uint32_t p;
    uint8_t flag;
    uint32_t slot, base, tk;
    if (GAME_NET != 0) {
        f49c5e0(owner, type, index);
        return 0;
    }
    if (type < 0x22) {
        p = 0x237f4f3u + owner * PLAYER_STRIDE + index * 0xc;
        flag = M8(p);
    } else {
        p = 0x237ff1du + owner * PLAYER_STRIDE + index * 0x24;
        flag = M8(p) & 1;
    }
    if (flag != 0) {
        return 1;
    }
    M8(p) = 1;
    slot = f407660();
    base = EV(slot);
    M32(base + 0x08) = EV_SEQ;
    EV_SEQ = EV_SEQ + 1;
    M8(base + 0x0c) = 4;
    M8(base + 0x0e) = (uint8_t)owner | 0x48;
    M8(base + 0x0f) = (uint8_t)index;
    M16(base + 0x18) = (uint16_t)index;
    M16(base + 0x14) = (uint16_t)type;
    M16(base + 0x16) = (uint16_t)owner;
    tk = TICK + 1;
    M32(base + 0x00) = tk;
    M32(base + 0x04) = tk;
    f407680(slot);
    return 0;
}

/* 0x4071c0  order_spell(owner, target, spell, count)  ghidra FUN_004071c0 */
uint32_t f4071c0(uint32_t owner, uint32_t target, uint32_t spell, uint32_t count) {
    uint32_t slot, base, tk;
    uint32_t i;
    if (GAME_NET != 0) {
        f49c6d0(owner, target, spell, count);
        return 0;
    }
    slot = f407660();
    base = EV(slot);
    tk = TICK;
    M32(base + 0x00) = tk + 1;
    M32(base + 0x04) = tk + 2;
    M8(base + 0x0e) = (uint8_t)owner;
    M32(base + 0x08) = EV_SEQ;
    EV_SEQ = EV_SEQ + 1;
    M8(base + 0x0f) = (uint8_t)spell;
    M8(base + 0x0c) = 10;
    M8(base + 0x0d) = 1;
    M8(base + 0x14) = (uint8_t)target;
    M8(base + 0x15) = (uint8_t)count;
    M16(base + 0x16) = (uint16_t)f411ef0();
    for (i = 0; i < 0x18; i++) {
        M8(base + 0x18 + i) = (uint8_t)f411ef0();
    }
    M16(0x237f4a2u + owner * PLAYER_STRIDE) = 0;
    M8(0x237f4b2u + owner * PLAYER_STRIDE) = (uint8_t)spell;
    if (M8(0x237f498u + owner * PLAYER_STRIDE) == 0) {
        M32(0x237f428u + owner * PLAYER_STRIDE) =
            (uint32_t)((int32_t)M32(0x237f428u + owner * PLAYER_STRIDE)
                       - (int32_t)(int16_t)M16(0x534f88u + spell * 2) * (int32_t)count);
    }
    f407680(slot);
    return 0;
}

/* 0x406af0  order_repair(owner, cell, points)  ghidra FUN_00406af0 */
uint32_t f406af0(uint32_t owner, uint32_t cell, uint32_t points) {
    uint32_t rec, flags_addr, slot, base;
    uint16_t type;
    if (GAME_NET != 0) {
        f49bba0(owner, cell, points);
        return 0;
    }
    rec = 0x237f4eeu + owner * PLAYER_STRIDE + cell * 0xc;
    flags_addr = rec + 2;
    if ((M16(flags_addr) & 0x4000) != 0) {
        return 1;
    }
    type = M16(rec);
    M16(flags_addr) = (uint16_t)(M16(flags_addr) | 0xc000);
    slot = f407660();
    base = EV(slot);
    M32(base + 0x08) = EV_SEQ;
    EV_SEQ = EV_SEQ + 1;
    M8(base + 0x0f) = (uint8_t)cell;
    M8(base + 0x0e) = (uint8_t)owner | 8;
    M8(base + 0x0c) = 3;
    M32(base + 0x00) = TICK + 1;
    if ((type >> 10) == 0x1d) {
        M32(base + 0x04) = TICK + 1 + points * 8;
    } else {
        M32(base + 0x04) = points * 0x10 + TICK + 1;
    }
    M16(base + 0x14) = (uint16_t)(type >> 10);
    M16(base + 0x16) = (uint16_t)owner;
    M16(base + 0x18) = (uint16_t)cell;
    M16(base + 0x1a) = (uint16_t)points;
    M16(base + 0x1c) = 0;
    f407680(slot);
    return 0;
}

/* ---- shot grid and object list (cdecl) ---- */

/* 0x401820  isqrt_u32(n)  ghidra FUN_00401820
 * Ghidra shows no return value; the root is left in the result register (taken from the explanation, unverified). */
uint32_t f401820(uint32_t n) {
    uint32_t rem = 0, root = 0, t;
    int i;
    for (i = 0; i < 16; i++) {
        rem = (rem << 2) | (n >> 30);
        n = n << 2;
        t = root * 4 + 1;
        root = root * 2;
        if (t <= rem) {
            rem -= t;
            root += 1;
        }
    }
    return root;
}

/* 0x401850  shot_grid_reset()  ghidra FUN_00401850 */
void f401850(void) {
    uint32_t p;
    int16_t seq;
    for (p = 0x23b43a2u; (int32_t)p < 0x23b83a2; p += 4) {
        M16(p - 2) = 0xffff;
        M16(p) = 0;
    }
    M32(0x23c1ea4) = 0;
    seq = 0;
    for (p = 0x23b83cau; (int32_t)p < 0x23c1e8a; p += 0x10) {
        M16(p) = 0;
        M16(p - 10) = (uint16_t)(seq + 1);
        M32(p + 2) = 0xffffffffu;
        seq++;
    }
    M16(0x23c1e70) = 0xffff;
    M8(0x53be4a) = 0;
}

/* 0x4018b0  cell_list_insert(cell)  ghidra FUN_004018b0 */
uint32_t f4018b0(uint32_t cell) {
    uint32_t node;
    uint16_t old_head;
    if (M32(0x23c1ea4) == 0xffffffffu) {
        M32(0x23c1ea4) = 0;
    }
    node = M32(0x23c1ea4);
    old_head = M16(0x23b43a0 + cell * 4);
    M32(0x23c1ea4) = (uint32_t)(int32_t)(int16_t)M16(0x23b83c0 + node * 16);
    M16(0x23b43a0 + cell * 4) = (uint16_t)node;
    M16(0x23b83c0 + node * 16) = old_head;
    return node;   /* the node index is returned in eax (ghidra FUN_004018b0; callers read it) */
}

/* 0x4018f0  cell_list_remove(cell, id)  ghidra FUN_004018f0 */
void f4018f0(uint32_t cell, uint32_t id) {
    int32_t head = (int16_t)M16(0x23b43a0 + cell * 4);
    int32_t prev = 0, cur = head, nxt;
    int16_t sv;
    if (head != -1) {
        sv = (int16_t)M16(0x23b83c0 + cur * 16);
        while (sv != -1 && M32(0x23b83cc + cur * 16) != id) {
            nxt = sv;
            sv = (int16_t)M16(0x23b83c0 + nxt * 16);
            prev = cur;
            cur = nxt;
        }
        if (M32(0x23b83cc + cur * 16) == id) {
            if (cur == head) {
                M16(0x23b43a0 + cell * 4) = M16(0x23b83c0 + cur * 16);
            } else {
                M16(0x23b83c0 + prev * 16) = M16(0x23b83c0 + cur * 16);
            }
            M16(0x23b83c0 + cur * 16) = (uint16_t)M32(0x23c1ea4);
            M32(0x23c1ea4) = (uint32_t)cur;
            M32(0x23b83cc + cur * 16) = 0xffffffffu;
            return;
        }
    }
    lib_4b7e9c(0x4fe168); /* "Error: Der Entry existiert nicht" */
}

/* ---- not reached in this session: each needs its own pass (see notes/P9.01-*.md) ---- */
/* 0x4013f0  scatter_ground_objects(grids, sums, count)  ghidra FUN_004013f0
 * Three layers; per layer count/3 objects (0x555 when count is above 0x1000). Each object: pick a cell by the
 * running sums (0x401360, 0x4013b0), a random point in it (0x411ef0), its height (0x401540), then 0x44d0c0.
 * The generator state 0x53c3b8 is saved on entry and restored at the end. */
void f4013f0(uint32_t grid, uint32_t sums, uint32_t count) {
    uint32_t seed = M32(0x53c3b8);
    uint32_t layer, total, mask, r, cell_x, cell_z, pick_x, pick_z, c;
    int32_t local_c;
    count = (count < 0x1001u) ? count / 3 : 0x555u;
    for (layer = 0; ; layer++) {
        total = (uint32_t)f401360(grid, sums);
        mask = 0;
        {
            uint32_t bit = 1;
            if (total != 0) {
                do {
                    mask |= bit;
                    bit *= 2;
                } while (mask < total);
            }
        }
        if (total != 0 && mask != 0 && count != 0) {
            local_c = (int32_t)count;
            do {
                uint32_t addr;
                int32_t i = 0, j = 0;
                r = f4013b0(mask, total);
                for (;;) {
                    if (r <= M32(sums + (uint32_t)i * 4)) {
                        break;
                    }
                    i++;
                    if (!(i < 0x3f)) {
                        break;
                    }
                }
                addr = sums + (uint32_t)(i - 1) * 4;
                for (;;) {
                    if (r <= M32(addr)) {
                        break;
                    }
                    j++;
                    addr += 0x100;
                    if (!(j < 0x3f)) {
                        break;
                    }
                }
                c = f411ef0();
                cell_x = (c & 0x3ffu) + (uint32_t)((i - 0x21) * 0x400);
                c = f411ef0();
                cell_z = (c & 0x3ffu) + (uint32_t)((j - 0x21) * 0x400);
                pick_x = cell_x;
                pick_z = cell_z;
                c = f401540(pick_x, pick_z, M32(0x2398518));
                f44d0c0(pick_x, c, pick_z, layer);
                local_c--;
            } while (local_c != 0);
        }
        grid += 0x1000;
        if (layer + 1 > 2) {
            break;
        }
    }
    M32(0x53c3b8) = seed;
}
/* 0x4019b0  Ghidra FUN_004019b0: move the shot record param_1 (position +0x18/+0x1a/+0x1c x h z, next
   +6/+8/+0xa) along one step over the terrain grid, triangle by triangle, to the first point under the
   ground; the hit point goes to +0x1e/+0x20/+0x22 and the kind of hit to +0x24 (0 none, 0x10000000 ground,
   0x80000000 water, 0x40000000 map edge).  Returns the kind, or -1 when 0x402970 refuses.  param_2 == 0
   asks 0x402970 first, 1 only computes.  The working state lives in globals.  The body keeps the variable
   names of the decompiler. */
#define DAT_00534e8c M32(0x534e8c)
#define DAT_02398518 M32(0x2398518)
#define DAT_02399870 M32(0x2399870)
#define DAT_023b4360 M32(0x23b4360)
#define DAT_023b4364 M32(0x23b4364)
#define DAT_023b4368 M32(0x23b4368)
#define DAT_023b436c M32(0x23b436c)
#define DAT_023b438c M32(0x23b438c)
#define DAT_023b83a0 MI32(0x23b83a0)
#define DAT_023c1e88 M32(0x23c1e88)
#define DAT_023c1e8c MI32(0x23c1e8c)
#define DAT_023c1e90 M32(0x23c1e90)
#define DAT_023c1e94 M32(0x23c1e94)
#define DAT_023c1e98 M32(0x23c1e98)
#define DAT_023c1e9c M32(0x23c1e9c)
#define DAT_023c1ea0 MI32(0x23c1ea0)
#define DAT_023c1ea8 M32(0x23c1ea8)
#define DAT_023c1eac M32(0x23c1eac)
#define DAT_023c1eb0 M32(0x23c1eb0)
#define DAT_023c1eb4 M32(0x23c1eb4)
#define DAT_023c1eb8 M32(0x23c1eb8)
#define DAT_023c1ebc M32(0x23c1ebc)
#define DAT_023c1ec0 MI32(0x23c1ec0)
#define DAT_023c1ec4 M32(0x23c1ec4)
#define DAT_023c1ec8 M32(0x23c1ec8)
#define DAT_023c1ecc M32(0x23c1ecc)
int32_t f4019b0(uint32_t param_1, int32_t param_2)
{
  int16_t sVar1;
  uint32_t uVar2;
  uint32_t uVar3;
  uint32_t uVar4;
  int32_t iVar5;
  uint32_t uVar6;
  int32_t iVar7;
  int32_t iVar8;
  uint32_t uVar9;
  int32_t iVar10;
  uint32_t uVar11;
  int32_t iVar12;
  int32_t iVar13;
  uint32_t uVar14;
  int bVar15;
  
  DAT_023c1ea8 = param_1;
  DAT_023c1eb8 = (uint32_t)MI16(param_1 + 0x18);
  DAT_023c1ea0 = (int32_t)MI16(param_1 + 0x1a);
  DAT_023c1e9c = (uint32_t)MI16(param_1 + 0x1c);
  DAT_023c1e90 = (uint32_t)MI16(param_1 + 6);
  DAT_023c1e8c = (int32_t)MI16(param_1 + 8);
  DAT_023c1e88 = (uint32_t)MI16(param_1 + 10);
  M32(param_1 + 0x24) = 0;
  if ((0x7ffe < (uint32_t)(DAT_023c1e8c - DAT_023c1ea0)) &&
     ((uint32_t)(DAT_023c1e8c - DAT_023c1ea0) < 0xffff8001)) {
    return 0;
  }
  if ((((((int32_t)DAT_023c1e90 < 0x7c00) && ((int32_t)DAT_023c1e88 < 0x7c00)) &&
       ((int32_t)(DAT_023c1e90 - DAT_023c1eb8) < 0x8000)) &&
      ((-0x8001 < (int32_t)(DAT_023c1e90 - DAT_023c1eb8) &&
       ((int32_t)(DAT_023c1e88 - DAT_023c1e9c) < 0x8000)))) &&
     (-0x8001 < (int32_t)(DAT_023c1e88 - DAT_023c1e9c))) {
    DAT_023c1ebc = ((int32_t)(DAT_023c1e88 + 0x8000 & 0xfffffc07 | (int32_t)(DAT_023c1e90 + 0x8000) >> 7) >>
                   3) + 0x1020;
    DAT_023b436c = (uint32_t)((int32_t)(((DAT_023c1e90 & 0x3ff) - (DAT_023c1e88 & 0x3ff)) + 0x400) < 0x401);
    DAT_023c1e94 = DAT_023c1eb8 & 0x3ff;
    DAT_023c1e98 = DAT_023c1e9c & 0x3ff;
    DAT_023c1ecc = ((int32_t)(DAT_023c1e9c + 0x8000 & 0xfffffc07 | (int32_t)(DAT_023c1eb8 + 0x8000) >> 7) >>
                   3) + 0x1020;
    DAT_023b438c = (uint32_t)((int32_t)((DAT_023c1e94 - DAT_023c1e98) + 0x400) < 0x401);
    DAT_023c1ec8 = DAT_023c1e90 - (DAT_023c1eb8 & 0xfffffc00);
    DAT_023c1ec4 = DAT_023c1e88 - (DAT_023c1e9c & 0xfffffc00);
    if (DAT_023b438c == 0) {
      iVar10 = (int32_t)MI16(DAT_02398518 + 2 + DAT_023c1ecc * 2);
      iVar8 = (MI16(DAT_02398518 + 0x102 + DAT_023c1ecc * 2) - iVar10) * DAT_023c1e98;
      iVar10 = (iVar10 - MI16(DAT_02398518 + DAT_023c1ecc * 2)) * DAT_023c1e94;
    }
    else {
      iVar10 = (int32_t)MI16(DAT_02398518 + 0x100 + DAT_023c1ecc * 2);
      iVar8 = (MI16(DAT_02398518 + 0x102 + DAT_023c1ecc * 2) - iVar10) * DAT_023c1e94;
      iVar10 = (iVar10 - MI16(DAT_02398518 + DAT_023c1ecc * 2)) * DAT_023c1e98;
    }
    DAT_023c1ec0 = (iVar8 + iVar10 >> 10) + (int32_t)MI16(DAT_02398518 + DAT_023c1ecc * 2);
    if ((uint32_t)(DAT_023c1ea0 - DAT_023c1ec0) < DAT_00534e8c) {
      M16(DAT_023c1ea8 + 0x1e) = M16(DAT_023c1ea8 + 0x18);
      M16(DAT_023c1ea8 + 0x20) = M16(DAT_023c1ea8 + 0x1a);
      M16(DAT_023c1ea8 + 0x22) = M16(DAT_023c1ea8 + 0x1c);
      M32(DAT_023c1ea8 + 0x24) = 0x10000000;
      return 0x10000000;
    }
    do {
      uVar2 = DAT_023c1eb8;
      uVar14 = DAT_023c1e9c;
      DAT_023c1eac = DAT_023c1e98;
      DAT_023b83a0 = DAT_023c1ec0;
      DAT_023c1eb0 = DAT_023c1e94;
      sVar1 = (int16_t)DAT_023c1ea0;
      DAT_023b4360 = DAT_023c1ea0;
      DAT_023b4364 = DAT_023c1eb8;
      DAT_023b4368 = DAT_023c1e9c;
      DAT_023c1eb4 = DAT_023c1ecc;
      if ((DAT_023c1ecc == DAT_023c1ebc) && (DAT_023b438c == DAT_023b436c)) {
        iVar10 = 0;
        iVar8 = (int32_t)MI16(DAT_02398518 + 0x102 + DAT_023c1ebc * 2);
        iVar5 = (int32_t)MI16(DAT_02398518 + DAT_023c1ebc * 2);
        if (DAT_023b438c == 0) {
          iVar12 = (int32_t)MI16(DAT_02398518 + 2 + DAT_023c1ebc * 2);
          DAT_023c1ec0 = ((int32_t)((iVar8 - iVar12) * DAT_023c1ec4 + (iVar12 - iVar5) * DAT_023c1ec8)
                         >> 10) + (int32_t)MI16(DAT_02398518 + DAT_023c1ebc * 2);
          uVar14 = DAT_023c1e8c - DAT_023c1ec0;
          if (uVar14 < DAT_00534e8c) {
            iVar10 = (int32_t)MI16(DAT_02398518 + 2 + DAT_023c1ebc * 2);
            iVar8 = (MI16(DAT_02398518 + 0x102 + DAT_023c1ebc * 2) - iVar10) * DAT_023c1e98;
            iVar10 = (iVar10 - MI16(DAT_02398518 + DAT_023c1ebc * 2)) * DAT_023c1e94;
            goto LAB_004023f4;
          }
        }
        else {
          iVar12 = (int32_t)MI16(DAT_02398518 + 0x100 + DAT_023c1ebc * 2);
          DAT_023c1ec0 = ((int32_t)((iVar8 - iVar12) * DAT_023c1ec8 + (iVar12 - iVar5) * DAT_023c1ec4)
                         >> 10) + (int32_t)MI16(DAT_02398518 + DAT_023c1ebc * 2);
          uVar14 = DAT_023c1e8c - DAT_023c1ec0;
          if (uVar14 < DAT_00534e8c) {
            iVar10 = (int32_t)MI16(DAT_02398518 + 0x100 + DAT_023c1ebc * 2);
            iVar8 = (MI16(DAT_02398518 + 0x102 + DAT_023c1ebc * 2) - iVar10) * DAT_023c1e94;
            iVar10 = (iVar10 - MI16(DAT_02398518 + DAT_023c1ebc * 2)) * DAT_023c1e98;
LAB_004023f4:
            DAT_023b83a0 = (iVar8 + iVar10 >> 10) + (int32_t)MI16(DAT_02398518 + DAT_023c1ebc * 2)
            ;
            iVar8 = DAT_023c1ea0 - DAT_023b83a0;
            iVar10 = uVar14 - iVar8;
            MI16(DAT_023c1ea8 + 0x20) =
                 (int16_t)(((DAT_023c1ea0 - DAT_023c1e8c) * iVar8) / iVar10) + sVar1;
            MI16(DAT_023c1ea8 + 0x1e) =
                 (int16_t)((int32_t)((DAT_023c1eb8 - DAT_023c1e90) * iVar8) / iVar10) +
                 (int16_t)DAT_023c1eb8;
            MI16(DAT_023c1ea8 + 0x22) =
                 (int16_t)((int32_t)((DAT_023c1e9c - DAT_023c1e88) * iVar8) / iVar10) +
                 (int16_t)DAT_023c1e9c;
            iVar10 = (-(uint32_t)((M8(((int32_t)((int32_t)MI16(DAT_023c1ea8 + 0x22) + 0x8000U &
                                                0xfffffc0f |
                                               MI16(DAT_023c1ea8 + 0x1e) + 0x8000 >> 6) >> 4)
                                        + DAT_02399870) & 0x80) != 0) & 0x70000000) + 0x10000000;
          }
        }
        MI32(DAT_023c1ea8 + 0x24) = iVar10;
        DAT_023c1e9c = DAT_023c1e88;
        DAT_023c1e98 = DAT_023c1ec4;
        DAT_023c1eb8 = DAT_023c1e90;
        DAT_023c1ea0 = DAT_023c1e8c;
        DAT_023c1ecc = DAT_023c1ebc;
        DAT_023c1e94 = DAT_023c1ec8;
        if (param_2 == 0) {
          iVar8 = f402970();
          if (iVar8 == -1) {
            return -1;
          }
        }
        else if (param_2 == 1) break;
        f402b40();
        f403820(M32(DAT_023c1ea8 + 0x24));
        break;
      }
      uVar11 = DAT_023c1ec8 - DAT_023c1e94;
      uVar3 = DAT_023c1ec4 - DAT_023c1e98;
      if (DAT_023b438c == 0) {
        if (((uVar3 == 0) ||
            (iVar8 = DAT_023c1e94 - (int32_t)((DAT_023c1e98 + 1) * uVar11) / (int32_t)uVar3, iVar8 < -1)) ||
           (0x400 < iVar8)) {
LAB_00401d89:
          if (uVar11 == 0) {
LAB_00401e12:
            if (((uVar11 == uVar3) ||
                (iVar8 = (int32_t)(DAT_023c1ec8 * DAT_023c1e98 - DAT_023c1ec4 * DAT_023c1e94) /
                         (int32_t)(uVar11 - uVar3), iVar8 < -1)) || (0x400 < iVar8)) goto LAB_0040254b;
            if (uVar3 != 0) {
              uVar11 = iVar8 - DAT_023c1e98;
              if ((int32_t)uVar3 < 1) {
                bVar15 = -uVar11 < -uVar3;
              }
              else {
                bVar15 = uVar11 < uVar3;
              }
              if (!bVar15 && uVar11 != uVar3) goto LAB_0040254b;
              uVar6 = (DAT_023c1eb8 & 0xfffffc00) + iVar8;
              uVar4 = (DAT_023c1e9c & 0xfffffc00) + iVar8;
              goto LAB_00402041;
            }
            uVar3 = iVar8 - DAT_023c1e94;
            if ((int32_t)uVar11 < 1) {
              bVar15 = -uVar3 < -uVar11;
            }
            else {
              bVar15 = uVar3 < uVar11;
            }
            if (!bVar15 && uVar3 != uVar11) goto LAB_0040254b;
            uVar6 = (DAT_023c1eb8 & 0xfffffc00) + iVar8;
            uVar4 = (DAT_023c1e9c & 0xfffffc00) + iVar8;
          }
          else {
            uVar4 = 0x400 - DAT_023c1e94;
            iVar8 = (int32_t)(uVar4 * uVar3) / (int32_t)uVar11 + DAT_023c1e98;
            if ((iVar8 < -1) || (0x400 < iVar8)) goto LAB_00401e12;
            if ((int32_t)uVar11 < 1) {
              if (-uVar11 <= -uVar4 && uVar11 != uVar4) goto LAB_00401e12;
              uVar6 = (DAT_023c1eb8 & 0xfffffc00) + 0x400;
              uVar4 = (DAT_023c1e9c & 0xfffffc00) + iVar8;
            }
            else {
              if (uVar11 < uVar4) goto LAB_00401e12;
              uVar6 = (DAT_023c1eb8 & 0xfffffc00) + 0x400;
              uVar4 = (DAT_023c1e9c & 0xfffffc00) + iVar8;
            }
          }
LAB_00402084:
          iVar8 = (int32_t)((DAT_023c1e8c - DAT_023c1ea0) * (uVar6 - DAT_023c1eb8)) / (int32_t)uVar11;
        }
        else {
          uVar4 = -DAT_023c1e98 - 1;
          if ((int32_t)uVar3 < 1) {
            if (-uVar3 <= -uVar4 && uVar3 != uVar4) goto LAB_00401d89;
            uVar6 = (DAT_023c1eb8 & 0xfffffc00) + iVar8;
            uVar4 = (DAT_023c1e9c & 0xfffffc00) - 1;
            iVar8 = (int32_t)((DAT_023c1e8c - DAT_023c1ea0) * (uVar4 - DAT_023c1e9c)) / (int32_t)uVar3;
          }
          else {
            if (uVar3 < uVar4) goto LAB_00401d89;
            uVar6 = (DAT_023c1eb8 & 0xfffffc00) + iVar8;
            uVar4 = (DAT_023c1e9c & 0xfffffc00) - 1;
            iVar8 = (int32_t)((DAT_023c1e8c - DAT_023c1ea0) * (uVar4 - DAT_023c1e9c)) / (int32_t)uVar3;
          }
        }
      }
      else {
        if (uVar3 == 0) {
LAB_00401f5e:
          if (((uVar11 != 0) &&
              (iVar8 = DAT_023c1e98 - (int32_t)((DAT_023c1e94 + 1) * uVar3) / (int32_t)uVar11, -3 < iVar8))
             && (iVar8 < 0x401)) {
            uVar4 = -DAT_023c1e94 - 1;
            if ((int32_t)uVar11 < 1) {
              bVar15 = -uVar4 < -uVar11;
            }
            else {
              bVar15 = uVar4 < uVar11;
            }
            if (bVar15 || uVar4 == uVar11) {
              uVar6 = (DAT_023c1eb8 & 0xfffffc00) - 1;
              uVar4 = (DAT_023c1e9c & 0xfffffc00) + iVar8;
              goto LAB_00402084;
            }
          }
          if (((uVar11 == uVar3) ||
              (iVar8 = (int32_t)((DAT_023c1ec8 * DAT_023c1e98 - DAT_023c1ec4 * DAT_023c1e94) + uVar11) /
                       (int32_t)(uVar11 - uVar3), iVar8 < -1)) || (0x401 < iVar8)) {
LAB_0040254b:
            iVar5 = 0;
            iVar8 = (int32_t)MI16(DAT_02398518 + DAT_023c1ebc * 2);
            iVar10 = (int32_t)MI16(DAT_02398518 + 0x102 + DAT_023c1ebc * 2);
            if (DAT_023b438c == 0) {
              iVar12 = (int32_t)MI16(DAT_02398518 + 2 + DAT_023c1ebc * 2);
              iVar10 = iVar10 - iVar12;
              iVar12 = iVar12 - iVar8;
              iVar13 = ((int32_t)(iVar12 * DAT_023c1ec8 + iVar10 * DAT_023c1ec4 + DAT_023c1e8c * -0x400)
                       >> 10) + iVar8;
              if (iVar13 < 0) {
                iVar8 = ((int32_t)(iVar12 * DAT_023c1e94 + iVar10 * DAT_023c1e98 + DAT_023c1ea0 * -0x400
                              ) >> 10) + iVar8;
                iVar13 = iVar13 - iVar8;
                MI16(DAT_023c1ea8 + 0x20) =
                     (int16_t)(((DAT_023c1ea0 - DAT_023c1e8c) * iVar8) / iVar13) + sVar1;
                MI16(DAT_023c1ea8 + 0x1e) =
                     (int16_t)((int32_t)((DAT_023c1eb8 - DAT_023c1e90) * iVar8) / iVar13) +
                     (int16_t)DAT_023c1eb8;
                MI16(DAT_023c1ea8 + 0x22) =
                     (int16_t)((int32_t)((DAT_023c1e9c - DAT_023c1e88) * iVar8) / iVar13) +
                     (int16_t)DAT_023c1e9c;
                iVar5 = (-(uint32_t)((M8(((int32_t)((int32_t)MI16(DAT_023c1ea8 + 0x22) + 0x8000U &
                                                   0xfffffc0f |
                                                  MI16(DAT_023c1ea8 + 0x1e) + 0x8000 >> 6) >>
                                            4) + DAT_02399870) & 0x80) != 0) & 0x70000000) +
                        0x10000000;
              }
            }
            else {
              iVar12 = (int32_t)MI16(DAT_02398518 + 0x100 + DAT_023c1ebc * 2);
              iVar10 = iVar10 - iVar12;
              iVar12 = iVar12 - iVar8;
              iVar13 = ((int32_t)(iVar12 * DAT_023c1ec4 + iVar10 * DAT_023c1ec8 + DAT_023c1e8c * -0x400)
                       >> 10) + iVar8;
              if (iVar13 < 0) {
                iVar8 = ((int32_t)(iVar12 * DAT_023c1e98 + iVar10 * DAT_023c1e94 + DAT_023c1ea0 * -0x400
                              ) >> 10) + iVar8;
                iVar13 = iVar13 - iVar8;
                MI16(DAT_023c1ea8 + 0x20) =
                     (int16_t)(((DAT_023c1ea0 - DAT_023c1e8c) * iVar8) / iVar13) + sVar1;
                MI16(DAT_023c1ea8 + 0x1e) =
                     (int16_t)((int32_t)((DAT_023c1eb8 - DAT_023c1e90) * iVar8) / iVar13) +
                     (int16_t)DAT_023c1eb8;
                MI16(DAT_023c1ea8 + 0x22) =
                     (int16_t)((int32_t)((DAT_023c1e9c - DAT_023c1e88) * iVar8) / iVar13) +
                     (int16_t)DAT_023c1e9c;
                iVar5 = (-(uint32_t)((M8(((int32_t)((int32_t)MI16(DAT_023c1ea8 + 0x22) + 0x8000U &
                                                   0xfffffc0f |
                                                  MI16(DAT_023c1ea8 + 0x1e) + 0x8000 >> 6) >>
                                            4) + DAT_02399870) & 0x80) != 0) & 0x70000000) +
                        0x10000000;
              }
            }
            MI32(DAT_023c1ea8 + 0x24) = iVar5;
            if (param_2 == 0) {
              iVar8 = f402970();
              if (iVar8 == -1) {
                return -1;
              }
            }
            else if (param_2 == 1) {
              return iVar5;
            }
            f402b40();
            f403820(M32(DAT_023c1ea8 + 0x24));
            return iVar5;
          }
          if (uVar3 == 0) {
            uVar3 = iVar8 - DAT_023c1e94;
            if ((int32_t)uVar11 < 1) {
              bVar15 = -uVar3 < -uVar11;
            }
            else {
              bVar15 = uVar3 < uVar11;
            }
            if (!bVar15 && uVar3 != uVar11) goto LAB_0040254b;
            uVar6 = (DAT_023c1eb8 & 0xfffffc00) + iVar8;
            uVar4 = ((DAT_023c1e9c & 0xfffffc00) - 1) + iVar8;
            goto LAB_00402084;
          }
          uVar11 = (iVar8 - DAT_023c1e98) - 1;
          if ((int32_t)uVar3 < 1) {
            bVar15 = -uVar11 < -uVar3;
          }
          else {
            bVar15 = uVar11 < uVar3;
          }
          if (!bVar15 && uVar11 != uVar3) goto LAB_0040254b;
          uVar6 = (DAT_023c1eb8 & 0xfffffc00) + iVar8;
          uVar4 = ((DAT_023c1e9c & 0xfffffc00) - 1) + iVar8;
        }
        else {
          uVar4 = 0x400 - DAT_023c1e98;
          iVar8 = (int32_t)(uVar4 * uVar11) / (int32_t)uVar3 + DAT_023c1e94;
          if ((iVar8 < -1) || (0x401 < iVar8)) goto LAB_00401f5e;
          if ((int32_t)uVar3 < 1) {
            if (-uVar4 < -uVar3 || uVar3 == uVar4) {
              uVar4 = (DAT_023c1e9c & 0xfffffc00) + 0x400;
              uVar6 = (DAT_023c1eb8 & 0xfffffc00) + iVar8;
              iVar8 = (int32_t)((DAT_023c1e8c - DAT_023c1ea0) * (uVar4 - DAT_023c1e9c)) / (int32_t)uVar3;
              goto LAB_00402095;
            }
            goto LAB_00401f5e;
          }
          if (uVar3 < uVar4) goto LAB_00401f5e;
          uVar6 = (DAT_023c1eb8 & 0xfffffc00) + iVar8;
          uVar4 = (DAT_023c1e9c & 0xfffffc00) + 0x400;
        }
LAB_00402041:
        iVar8 = (int32_t)((DAT_023c1e8c - DAT_023c1ea0) * (uVar4 - DAT_023c1e9c)) / (int32_t)uVar3;
      }
LAB_00402095:
      iVar8 = DAT_023c1ea0 + iVar8;
      DAT_023c1ec8 = DAT_023c1e90 - (uVar6 & 0xfffffc00);
      uVar11 = uVar6 & 0x3ff;
      uVar9 = uVar4 & 0x3ff;
      DAT_023c1ec4 = DAT_023c1e88 - (uVar4 & 0xfffffc00);
      iVar10 = ((int32_t)(uVar4 + 0x8000 & 0xfffffc07 | (int32_t)(uVar6 + 0x8000) >> 7) >> 3) + 0x1020;
      uVar3 = (uint32_t)((int32_t)((uVar11 - uVar9) + 0x400) < 0x401);
      iVar12 = 0;
      iVar13 = (int32_t)MI16(DAT_02398518 + iVar10 * 2);
      iVar5 = (int32_t)MI16(DAT_02398518 + 0x102 + iVar10 * 2);
      if (uVar3 == 0) {
        iVar7 = (int32_t)MI16(DAT_02398518 + 2 + iVar10 * 2);
        iVar5 = (iVar5 - iVar7) * uVar9;
        iVar13 = (iVar7 - iVar13) * uVar11;
      }
      else {
        iVar7 = (int32_t)MI16(DAT_02398518 + 0x100 + iVar10 * 2);
        iVar5 = (iVar5 - iVar7) * uVar11;
        iVar13 = (iVar7 - iVar13) * uVar9;
      }
      DAT_023c1ec0 = (iVar5 + iVar13 >> 10) + (int32_t)MI16(DAT_02398518 + iVar10 * 2);
      if ((uint32_t)(iVar8 - DAT_023c1ec0) < DAT_00534e8c) {
        iVar5 = (int32_t)MI16(DAT_02398518 + DAT_023c1ecc * 2);
        if (DAT_023b438c == 0) {
          iVar13 = (int32_t)MI16(DAT_02398518 + 2 + DAT_023c1ecc * 2);
          iVar12 = (MI16(DAT_02398518 + 0x102 + DAT_023c1ecc * 2) - iVar13) * DAT_023c1e98;
          iVar13 = (iVar13 - iVar5) * DAT_023c1e94;
        }
        else {
          iVar13 = (int32_t)MI16(DAT_02398518 + 0x100 + DAT_023c1ecc * 2);
          iVar12 = (MI16(DAT_02398518 + 0x102 + DAT_023c1ecc * 2) - iVar13) * DAT_023c1e94;
          iVar13 = (iVar13 - iVar5) * DAT_023c1e98;
        }
        iVar12 = DAT_023c1ea0 - ((iVar12 + iVar13 >> 10) + iVar5);
        iVar5 = DAT_023c1ea0 - iVar8;
        iVar13 = (iVar8 - DAT_023c1ec0) - iVar12;
        DAT_023b438c = uVar3;
        DAT_023c1e94 = uVar11;
        DAT_023c1e98 = uVar9;
        DAT_023c1e9c = uVar4;
        DAT_023c1ea0 = iVar8;
        DAT_023c1eb8 = uVar6;
        DAT_023c1ecc = iVar10;
        MI16(DAT_023c1ea8 + 0x20) = (int16_t)((iVar5 * iVar12) / iVar13) + sVar1;
        MI16(DAT_023c1ea8 + 0x1e) =
             (int16_t)((int32_t)((uVar2 - DAT_023c1eb8) * iVar12) / iVar13) + (int16_t)uVar2;
        MI16(DAT_023c1ea8 + 0x22) =
             (int16_t)((int32_t)((uVar14 - DAT_023c1e9c) * iVar12) / iVar13) + (int16_t)uVar14;
        iVar12 = (-(uint32_t)((M8(((int32_t)((int32_t)MI16(DAT_023c1ea8 + 0x22) + 0x8000U &
                                            0xfffffc0f |
                                           MI16(DAT_023c1ea8 + 0x1e) + 0x8000 >> 6) >> 4) +
                                    DAT_02399870) & 0x80) != 0) & 0x70000000) + 0x10000000;
        uVar3 = DAT_023b438c;
        uVar11 = DAT_023c1e94;
        uVar9 = DAT_023c1e98;
        uVar4 = DAT_023c1e9c;
        iVar8 = DAT_023c1ea0;
        uVar6 = DAT_023c1eb8;
        iVar10 = DAT_023c1ecc;
      }
      DAT_023c1ecc = iVar10;
      DAT_023c1eb8 = uVar6;
      DAT_023c1ea0 = iVar8;
      DAT_023c1e9c = uVar4;
      DAT_023c1e98 = uVar9;
      DAT_023c1e94 = uVar11;
      DAT_023b438c = uVar3;
      MI32(DAT_023c1ea8 + 0x24) = iVar12;
      if (param_2 == 0) {
        iVar8 = f402970();
        if (iVar8 == -1) {
          return -1;
        }
LAB_004022b9:
        f402b40();
        f403820(M32(DAT_023c1ea8 + 0x24));
      }
      else if (param_2 != 1) goto LAB_004022b9;
    } while (MI32(DAT_023c1ea8 + 0x24) == 0);
    return MI32(DAT_023c1ea8 + 0x24);
  }
  if ((int32_t)(DAT_023c1e90 - DAT_023c1eb8) < 0x8000) {
    if ((int32_t)(DAT_023c1e90 - DAT_023c1eb8) < -0x8000) {
      DAT_023c1e90 = DAT_023c1e90 + 0x10000;
    }
  }
  else {
    DAT_023c1e90 = DAT_023c1e90 - 0x10000;
  }
  if ((int32_t)(DAT_023c1e88 - DAT_023c1e9c) < 0x8000) {
    if ((int32_t)(DAT_023c1e88 - DAT_023c1e9c) < -0x8000) {
      DAT_023c1e88 = DAT_023c1e88 + 0x10000;
    }
  }
  else {
    DAT_023c1e88 = DAT_023c1e88 - 0x10000;
  }
  if ((int32_t)DAT_023c1e90 < -0x8000) {
    if (DAT_023c1e90 != DAT_023c1eb8) {
      DAT_023c1e88 = DAT_023c1e9c -
                     (int32_t)((DAT_023c1e88 - DAT_023c1e9c) * (DAT_023c1eb8 + 0x8000)) /
                     (int32_t)(DAT_023c1e90 - DAT_023c1eb8);
    }
    DAT_023c1e90 = 0xffff8000;
  }
  else if (0x7bff < (int32_t)DAT_023c1e90) {
    if (DAT_023c1e90 != DAT_023c1eb8) {
      DAT_023c1e88 = (int32_t)((DAT_023c1e88 - DAT_023c1e9c) * (0x7bff - DAT_023c1eb8)) /
                     (int32_t)(DAT_023c1e90 - DAT_023c1eb8) + DAT_023c1e9c;
    }
    DAT_023c1e90 = 0x7bff;
  }
  uVar14 = DAT_023c1e88;
  if ((int32_t)DAT_023c1e88 < -0x8000) {
    bVar15 = DAT_023c1e88 != DAT_023c1e9c;
    DAT_023c1e88 = 0xffff8000;
    if (bVar15) {
      DAT_023c1e90 = DAT_023c1eb8 -
                     (int32_t)((DAT_023c1e90 - DAT_023c1eb8) * (DAT_023c1e9c + 0x8000)) /
                     (int32_t)(uVar14 - DAT_023c1e9c);
    }
  }
  else if ((0x7bff < (int32_t)DAT_023c1e88) &&
          (bVar15 = DAT_023c1e88 != DAT_023c1e9c, DAT_023c1e88 = 0x7bff, bVar15)) {
    DAT_023c1e90 = (int32_t)((DAT_023c1e90 - DAT_023c1eb8) * (0x7bff - DAT_023c1e9c)) /
                   (int32_t)(uVar14 - DAT_023c1e9c) + DAT_023c1eb8;
  }
  M32(DAT_023c1ea8 + 0x24) = 0x40000000;
  DAT_023b4360 = DAT_023c1ea0;
  DAT_023b4368 = DAT_023c1e9c;
  DAT_023b4364 = DAT_023c1eb8;
  DAT_023c1ea0 = DAT_023c1e8c;
  DAT_023c1eb4 = ((int32_t)(DAT_023c1e9c + 0x8000 & 0xfffffc07 | (int32_t)(DAT_023c1eb8 + 0x8000) >> 7) >> 3
                 ) + 0x1020;
  DAT_023c1eb8 = DAT_023c1e90;
  DAT_023c1e9c = DAT_023c1e88;
  DAT_023c1ecc = DAT_023c1eb4;
  if (param_2 == 0) {
    iVar8 = f402970();
    if (iVar8 == -1) {
      return -1;
    }
  }
  else if (param_2 == 1) goto LAB_0040295a;
  f402b40();
  f403820(M32(DAT_023c1ea8 + 0x24));
LAB_0040295a:
  return MI32(DAT_023c1ea8 + 0x24);
}
#undef DAT_00534e8c
#undef DAT_02398518
#undef DAT_02399870
#undef DAT_023b4360
#undef DAT_023b4364
#undef DAT_023b4368
#undef DAT_023b436c
#undef DAT_023b438c
#undef DAT_023b83a0
#undef DAT_023c1e88
#undef DAT_023c1e8c
#undef DAT_023c1e90
#undef DAT_023c1e94
#undef DAT_023c1e98
#undef DAT_023c1e9c
#undef DAT_023c1ea0
#undef DAT_023c1ea8
#undef DAT_023c1eac
#undef DAT_023c1eb0
#undef DAT_023c1eb4
#undef DAT_023c1eb8
#undef DAT_023c1ebc
#undef DAT_023c1ec0
#undef DAT_023c1ec4
#undef DAT_023c1ec8
#undef DAT_023c1ecc
/* 0x402970  shot_shield_test()  ghidra FUN_00402970
 * Stops the shot (returns -1) when it passes within reach of another player's shield. Writes the hit point to
 * the shot record (+0x1e, +0x20, +0x22) and the hit flag (+0x24) = -1, and announces 0x154 for the local player. */
uint32_t f402970(void) {
    uint32_t tick_owner = M8(0x23b4300);
    uint32_t owner;
    uint32_t p = 0x237f4b5u;
    for (owner = 0; ; owner++, p += 0x160c) {
        if ((M32(0x4fe164) == 0xffffffffu || ((M32(0x4fe164) >> 16) & 3) != owner) && M8(p) != 0) {
            int32_t kind = (int16_t)M16(M32(0x23c1ea8));
            uint8_t tab = M8(0x535274 + (uint32_t)kind);
            uint8_t bits = M8(p);
            if (tab == 0) {
                bits &= 1;
            } else if (tab == 1) {
                bits &= 2;
            } else {
                bits = 0;
            }
            if (bits != 0) {
                int32_t dy = ((int32_t)M32(0x23c1ea0) - (int16_t)M16(p - 0x3b)) >> 4;
                int32_t dx = (((int32_t)M32(0x23c1e9c)) - (((int16_t)M16(p - 0x35) + (int16_t)M16(p - 0x33)) >> 1)) >> 4;
                int32_t dz = (((int32_t)M32(0x23c1eb8)) - (((int16_t)M16(p - 0x39) + (int16_t)M16(p - 0x37)) >> 1)) >> 4;
                int32_t dist2 = dx * dx + dy * dy + dz * dz;
                if (dist2 < 0x22551) {
                    int32_t root = (int32_t)f401820((uint32_t)dist2);
                    uint32_t rec = M32(0x23c1ea8);
                    M16(rec + 0x24) = 0xffff;
                    M16(rec + 0x26) = 0xffff;
                    M16(rec + 0x1e) = (uint16_t)(((int16_t)M16(0x237f47e + owner * 0x160c) +
                                                 (int16_t)M16(0x237f47c + owner * 0x160c)) >> 1) +
                                      (uint16_t)((dz * 6000) / root);
                    M16(rec + 0x20) = (uint16_t)((dy * 6000) / root) + (uint16_t)M16(0x237f47a + owner * 0x160c);
                    M16(rec + 0x22) = (uint16_t)(((int16_t)M16(0x237f482 + owner * 0x160c) +
                                                 (int16_t)M16(0x237f480 + owner * 0x160c)) >> 1) +
                                      (uint16_t)((dx * 6000) / root);
                    if ((tick_owner & 7) == M32(0x2378c6c) && owner != M32(0x2378c6c)) {
                        f42bc60(0x154, 0x4fe1a4, 4, 1);
                    }
                    return 0xffffffffu;
                }
            }
        }
        if (0x2384ce4 < p + 0x160c) {
            return 0;
        }
    }
}
/* 0x402b40  shot_building_faces_test()  ghidra FUN_00402b40
 * Explanation: notes/P1.18b-explain-400000-41ffff.md. A leaf: no calls. The shot record is the pointer in 0x23c1ea8
 * (its hit flag at +0x24, hit point at +0x1e, +0x20, +0x22). The cell heads are signed words at a stride of 4. */
uint32_t f402b40(void) {
    int32_t d = (int32_t)(M32(0x23c1eb4) - 0x1020u);
    uint32_t cellIdx = (((uint32_t)(d >> 1)) & 0xfc0u) | ((uint32_t)d & 0x3fu);
    int32_t hgt = (int16_t)M16(0x23b43a2 + cellIdx * 4u);

    if (MI32(0x23b83a0) - hgt < MI32(0x23b4360) || MI32(0x23c1ec0) - hgt < MI32(0x23c1ea0)) {
        int32_t iVar9 = MI32(0x23c1eb8) - MI32(0x23b4364);
        int32_t iVar10 = MI32(0x23c1ea0) - MI32(0x23b4360);
        int32_t iVar11 = MI32(0x23c1e9c) - MI32(0x23b4368);
        int32_t iVar5;
        int16_t sVar2 = (int16_t)M16(0x23b43a0 + cellIdx * 4u);

        while ((iVar5 = (int32_t)sVar2) != -1) {
            uint32_t n16 = (uint32_t)iVar5 * 0x10u;
            uint8_t typ = M8(0x23b83c8 + n16);
            uint32_t id = M32(0x23b83cc + n16);

            if (typ < 0x22 && id != M32(0x4fe164)) {
                uint32_t castle = M8(0x23b83cc + n16 + 2) & 3u;
                uint32_t cellNo = id & 0xffffu;
                uint8_t dur = M8(0x237f4f2 + castle * 0x160cu + cellNo * 0xcu);
                uint8_t bVar1;
                uint32_t face;
                int32_t iVar21, iVar23, iVar24, iVar26, iVar7, iVar8;
                uint32_t rec;

                if (dur < M8(0x518214 + typ)) bVar1 = M8(0x5181d1 + typ * 2u);
                else bVar1 = M8(0x5181d0 + typ * 2u);

                if (bVar1 == 0xff) face = 0;
                else face = M32(0x517f30 + 4u * ((M8(0x23b83c9 + n16) & 3u) + (uint32_t)bVar1 * 4u));

                iVar21 = MI32(0x23b4360) - MI16(0x23b83c4 + n16);
                iVar23 = MI32(0x23b4368) - MI16(0x23b83c6 + n16);
                iVar24 = MI32(0x23c1eb8) - MI16(0x23b83c2 + n16);
                iVar26 = MI32(0x23b4364) - MI16(0x23b83c2 + n16);
                iVar7 = MI32(0x23c1ea0) - MI16(0x23b83c4 + n16);
                iVar8 = MI32(0x23c1e9c) - MI16(0x23b83c6 + n16);

                for (; face != 0; face = M32(face + 4)) {
                    int32_t nx = MI16(face + 8), ny = MI16(face + 0xa), nz = MI16(face + 0xc);
                    int32_t dc = MI32(face + 0x10);
                    int32_t a = nz * iVar23 + ny * iVar21 + dc + nx * iVar26;   /* uVar12 */
                    int32_t b = nz * iVar8 + ny * iVar7 + dc + nx * iVar24;     /* uVar6 */

                    if (((b ^ a) >> 14) < 0) {
                        int32_t iVar13 = a >> 14;
                        int32_t iVar22 = iVar13 - (b >> 14);
                        int32_t iVar25 = (iVar13 * iVar9) / iVar22 + iVar26;
                        int32_t iVar27 = (iVar13 * iVar10) / iVar22 + iVar21;
                        int hitOutside = 0;
                        iVar13 = (iVar13 * iVar11) / iVar22 + iVar23;

                        if (MI16(face) == 3) {
                            uint32_t pSh = face + 0x1a;
                            uint32_t pSum = face + 0x28;
                            int32_t k = 0;
                            do {
                                int32_t v = MI16(pSh + 6) * iVar13 + MI16(pSh - 6) * iVar25 +
                                            MI16(pSh) * iVar27 + MI32(pSum);
                                if (0 < v) { hitOutside = 1; break; }
                                pSh += 2; pSum += 4; k++;
                            } while (k < 3);
                        } else {
                            uint32_t pSh = face + 0x1c;
                            uint32_t pSum = face + 0x2c;
                            int32_t k = 0;
                            do {
                                int32_t v = MI16(pSh + 8) * iVar13 + MI16(pSh - 8) * iVar25 +
                                            MI16(pSh) * iVar27 + MI32(pSum);
                                if (0 < v) { hitOutside = 1; break; }
                                pSh += 2; pSum += 4; k++;
                            } while (k < 4);
                        }

                        if (!hitOutside) {
                            int32_t sx = MI16(0x23b83c2 + n16);
                            int32_t sy = MI16(0x23b83c4 + n16);
                            int32_t sz = MI16(0x23b83c6 + n16);
                            int32_t hx = (iVar25 + sx) - MI32(0x23b4364);
                            int32_t hy = (iVar27 + sy) - MI32(0x23b4360);
                            int32_t hz = (iVar13 + sz) - MI32(0x23b4368);
                            rec = M32(0x23c1ea8);
                            if (M32(rec + 0x24) == 0 ||
                                (hz * hz + hy * hy + hx * hx) <
                                ((MI16(rec + 0x22) - MI32(0x23b4368)) * (MI16(rec + 0x22) - MI32(0x23b4368)) +
                                 (MI16(rec + 0x20) - MI32(0x23b4360)) * (MI16(rec + 0x20) - MI32(0x23b4360)) +
                                 (MI16(rec + 0x1e) - MI32(0x23b4364)) * (MI16(rec + 0x1e) - MI32(0x23b4364)))) {
                                M32(rec + 0x24) = M32(0x23b83cc + n16) | 0x20000000u;
                                M16(rec + 0x1e) = (uint16_t)(iVar25 + sx);
                                M16(rec + 0x20) = (uint16_t)(iVar27 + sy);
                                M16(rec + 0x22) = (uint16_t)(iVar13 + sz);
                            }
                        }
                    }
                }
            }
            sVar2 = (int16_t)M16(0x23b83c0 + (uint32_t)iVar5 * 0x10u);
        }
    }
    return 0;
}
/* 0x402f30  grid_add_object(x, y, z, type, rotation, id)  ghidra FUN_00402f30
 * Explanation: notes/P1.18b-explain-400000-41ffff.md. Enters the object into the home cell and into the neighbour
 * cells its footprint reaches. Every target cell c gets a node and its height word at 0x23b43a2 + c * 4 (the
 * switch of ghidra only chooses the target cells). ORIGINAL BUG (kept, docs/original-bugs.md): only one neighbour per
 * axis is entered, so a large object can miss a hit at its edge. */
static void grid_enter(uint32_t cell, int32_t x, int32_t y, int32_t z, uint32_t type, uint32_t rot,
                       uint32_t id, int32_t h) {
    uint32_t n = f4018b0(cell);
    uint32_t b = 0x23b83c0u + n * 16u;
    M16(b + 2) = (uint16_t)x;
    M16(b + 4) = (uint16_t)y;
    M16(b + 6) = (uint16_t)z;
    M8(b + 8) = (uint8_t)type;
    M8(b + 9) = (uint8_t)rot;
    M32(b + 0xc) = id;
    if ((int32_t)(int16_t)M16(0x23b43a2 + cell * 4u) < h) {
        M16(0x23b43a2 + cell * 4u) = (uint16_t)h;
    }
}

void f402f30(int32_t x, int32_t y, int32_t z, uint32_t type, uint32_t rotation, uint32_t id) {
    int32_t h = (int16_t)M16(0x518238 + type * 0x12u);
    uint32_t t3 = (rotation & 3u) + type * 9u;
    int32_t hx = (int16_t)M16(0x51823a + t3 * 2u);
    int32_t hz = (int16_t)M16(0x518242 + t3 * 2u);
    int32_t A = (int32_t)(((uint32_t)z + 0x8000u) & 0xfffffc0fu);
    int32_t B = (x + 0x8000) >> 6;
    int32_t home = (A | B) >> 4;
    int32_t flags = 0;
    int32_t xl = x & 0x3ff, zl = z & 0x3ff;

    /* x axis: 1 = a left neighbour is used, 2 = a right one; z axis: 3 = the cell 64 before, 6 = the cell 64 after */
    if ((xl - hx) < 0) {
        if (-0x8001 < x - hx) flags = 1;
    } else if (0x3ff < hx + xl && hx + x < 0x7c00) {
        flags = 2;
    }
    if ((zl - hz) < 0) {
        if (-0x8001 < z - hz) flags += 3;
    } else if (0x3ff < hz + zl && hz + z < 0x7c00) {
        flags += 6;
    }

    grid_enter((uint32_t)home, x, y, z, type, rotation, id, h);
    switch (flags) {
    case 1:
        grid_enter((uint32_t)(home - 1), x, y, z, type, rotation, id, h);
        break;
    case 2:
        grid_enter((uint32_t)(home + 1), x, y, z, type, rotation, id, h);
        break;
    case 3:
        grid_enter((uint32_t)(home - 0x40), x, y, z, type, rotation, id, h);
        break;
    case 4:
        grid_enter((uint32_t)(home - 1), x, y, z, type, rotation, id, h);
        grid_enter((uint32_t)(home - 0x40), x, y, z, type, rotation, id, h);
        grid_enter((uint32_t)(home - 0x41), x, y, z, type, rotation, id, h);
        break;
    case 5:
        grid_enter((uint32_t)(home + 1), x, y, z, type, rotation, id, h);
        grid_enter((uint32_t)(home - 0x40), x, y, z, type, rotation, id, h);
        grid_enter((uint32_t)(home - 0x3f), x, y, z, type, rotation, id, h);
        break;
    case 6:
        grid_enter((uint32_t)(home + 0x40), x, y, z, type, rotation, id, h);
        break;
    case 7:
        grid_enter((uint32_t)(home - 1), x, y, z, type, rotation, id, h);
        grid_enter((uint32_t)(home + 0x40), x, y, z, type, rotation, id, h);
        grid_enter((uint32_t)(home + 0x3f), x, y, z, type, rotation, id, h);
        break;
    case 8:
        grid_enter((uint32_t)(home + 1), x, y, z, type, rotation, id, h);
        grid_enter((uint32_t)(home + 0x40), x, y, z, type, rotation, id, h);
        grid_enter((uint32_t)(home + 0x41), x, y, z, type, rotation, id, h);
        break;
    default:
        break;
    }
    (void)y;
}
/* 0x403630  grid_remove_object(x, y, z, type, rotation, id)  ghidra FUN_00403630
 * y is not used. Removes the object from its home cell and the neighbour cells its footprint touches. */
void f403630(uint32_t x, uint32_t y, uint32_t z, int32_t type, uint32_t rotation, uint32_t id) {
    int32_t idx = (int32_t)((rotation & 3) + type * 9);
    int32_t dx = (int16_t)M16(0x51823a + idx * 2);
    int32_t dz = (int16_t)M16(0x518242 + idx * 2);
    int32_t cell = ((int32_t)(((z + 0x8000u) & 0xfffffc0fu) | (uint32_t)((int32_t)(x + 0x8000u) >> 6))) >> 4;
    int32_t local = 0;
    (void)y;
    if ((int32_t)((x & 0x3ffu) - dx) < 0) {
        if (-0x8001 < (int32_t)(x - dx)) local = 1;
    } else if (0x3ff < (int32_t)((x & 0x3ffu) + dx) && (int32_t)(dx + x) < 0x7c00) {
        local = 2;
    }
    if ((int32_t)((z & 0x3ffu) - dz) < 0) {
        if (-0x8001 < (int32_t)(z - dz)) local += 3;
    } else if (0x3ff < (int32_t)(dz + (z & 0x3ffu)) && (int32_t)(dz + z) < 0x7c00) {
        local += 6;
    }
    f4018f0((uint32_t)cell, id);
    switch (local) {
    case 1: f4018f0((uint32_t)(cell - 1), id); break;
    case 2: f4018f0((uint32_t)(cell + 1), id); break;
    case 3: f4018f0((uint32_t)(cell - 0x40), id); break;
    case 4:
        f4018f0((uint32_t)(cell - 1), id);
        f4018f0((uint32_t)(cell - 0x40), id);
        f4018f0((uint32_t)(cell - 0x41), id);
        break;
    case 5:
        f4018f0((uint32_t)(cell + 1), id);
        f4018f0((uint32_t)(cell - 0x40), id);
        f4018f0((uint32_t)(cell - 0x3f), id);
        break;
    case 6: f4018f0((uint32_t)(cell + 0x40), id); break;
    case 7:
        f4018f0((uint32_t)(cell - 1), id);
        f4018f0((uint32_t)(cell + 0x40), id);
        f4018f0((uint32_t)(cell + 0x3f), id);
        break;
    case 8:
        f4018f0((uint32_t)(cell + 1), id);
        f4018f0((uint32_t)(cell + 0x40), id);
        f4018f0((uint32_t)(cell + 0x41), id);
        break;
    default: break;
    }
}
/* 0x403820  Ghidra FUN_00403820: the damage of a hit of kind param_1 (0x10000000 ground, 0x20000000 object;
   the low bits name the object): the object hit directly loses strength or is removed, the builders of the
   shot get money and points, campaign missions report their goal, then every object within the blast radius
   of the weapon (0x5356f0, cells of 0x23b43a0) is damaged.  The body keeps the variable names of the
   decompiler. */
uint32_t f406c10(uint32_t owner, uint32_t slot);
uint32_t f4048f0(void);
int8_t f4210e0(int32_t p, uint32_t type, int32_t m);
void f406220(int32_t owner, uint32_t slot);
void f405c20(uint32_t owner, uint32_t cell, int32_t quiet);
#define SHOT ((int16_t *)(arena + M32(0x23c1ea8)))
typedef unsigned char byte; typedef unsigned short ushort; typedef unsigned int uint; typedef uint32_t undefined4;
#define DAT_004fe160 (*(int32_t *)(arena + 0x4fe160))
#define DAT_005356f7 (*(uint8_t *)(arena + 0x5356f7))
#define DAT_0053be48 (*(signed char *)(arena + 0x53be48))
#define DAT_0053be4a (*(int16_t *)(arena + 0x53be4a))
#define DAT_02378c6c (*(int32_t *)(arena + 0x2378c6c))
#define DAT_02378c75 (*(signed char *)(arena + 0x2378c75))
#define DAT_02378c76 (*(signed char *)(arena + 0x2378c76))
#define DAT_02378c77 (*(signed char *)(arena + 0x2378c77))
#define DAT_02378c84 (*(signed char *)(arena + 0x2378c84))
#define DAT_0237f420 (*(int32_t *)(arena + 0x237f420))
#define DAT_0237f42c (*(uint8_t *)(arena + 0x237f42c))
#define DAT_0237f47c (*(int16_t *)(arena + 0x237f47c))
#define DAT_0237f47e (*(int16_t *)(arena + 0x237f47e))
#define DAT_0237f480 (*(int16_t *)(arena + 0x237f480))
#define DAT_0237f482 (*(int16_t *)(arena + 0x237f482))
#define DAT_0237f488 (*(signed char *)(arena + 0x237f488))
#define DAT_0237f498 (*(signed char *)(arena + 0x237f498))
#define DAT_0237f49a (*(signed char *)(arena + 0x237f49a))
#define DAT_0237f4f2 (*(uint8_t *)(arena + 0x237f4f2))
#define DAT_0237ff07 (*(uint8_t *)(arena + 0x237ff07))
#define DAT_0237ff1d (*(uint8_t *)(arena + 0x237ff1d))
#define DAT_02380404 (*(uint8_t *)(arena + 0x2380404))
#define DAT_023809ec (*(int16_t *)(arena + 0x23809ec))
#define DAT_023809f0 (*(int32_t *)(arena + 0x23809f0))
#define DAT_02380a88 (*(int16_t *)(arena + 0x2380a88))
#define DAT_02380a8a (*(int16_t *)(arena + 0x2380a8a))
#define DAT_02380a8c (*(int16_t *)(arena + 0x2380a8c))
#define DAT_02380a8e (*(int16_t *)(arena + 0x2380a8e))
#define DAT_02382094 (*(int16_t *)(arena + 0x2382094))
#define DAT_02382096 (*(int16_t *)(arena + 0x2382096))
#define DAT_02382098 (*(int16_t *)(arena + 0x2382098))
#define DAT_0238209a (*(int16_t *)(arena + 0x238209a))
#define DAT_023836a0 (*(int16_t *)(arena + 0x23836a0))
#define DAT_023836a2 (*(int16_t *)(arena + 0x23836a2))
#define DAT_023836a4 (*(int16_t *)(arena + 0x23836a4))
#define DAT_023836a6 (*(int16_t *)(arena + 0x23836a6))
#define DAT_023b4300 (*(uint8_t *)(arena + 0x23b4300))
#define DAT_023b4370 (*(int32_t *)(arena + 0x23b4370))
#define DAT_023b4374 (*(int32_t *)(arena + 0x23b4374))
#define DAT_023b4378 (*(int32_t *)(arena + 0x23b4378))
#define DAT_023b437c (*(int32_t *)(arena + 0x23b437c))
#define DAT_023b4380 (*(int32_t *)(arena + 0x23b4380))
#define DAT_023b4384 (*(int32_t *)(arena + 0x23b4384))
#define DAT_023b4388 (*(int32_t *)(arena + 0x23b4388))
#define DAT_023b43a0 (*(int16_t *)(arena + 0x23b43a0))
#define DAT_023b83a4 (*(int32_t *)(arena + 0x23b83a4))
#define DAT_023b83a8 (*(int32_t *)(arena + 0x23b83a8))
#define DAT_023b83ac (*(int32_t *)(arena + 0x23b83ac))
#define DAT_023b83b0 (*(int32_t *)(arena + 0x23b83b0))
#define DAT_023b83c0 (*(int16_t *)(arena + 0x23b83c0))
#define DAT_023b83c8 (*(uint8_t *)(arena + 0x23b83c8))
#define DAT_023b83ca (*(int16_t *)(arena + 0x23b83ca))
#define DAT_023b83cc (*(int32_t *)(arena + 0x23b83cc))
#define DAT_023c1ea8 (*(int32_t *)(arena + 0x23c1ea8))
void f403820(uint32_t param_1)
{
  byte bVar1;
  byte bVar2;
  short sVar3;
  ushort uVar4;
  ushort uVar5;
  int iVar6;
  byte bVar7;
  int iVar8;
  uint uVar9;
  int iVar10;
  int iVar11;
  int iVar12;
  uint uVar13;
  int iVar14;
  char cVar15;
  int iVar16;
  uint uVar17;
  uint uVar18;
  int iVar19;
  uint32_t pbVar20;
  uint uVar21;
  uint32_t puVar22;
  int iVar23;
  uint uVar24;
  uint uVar25;
  undefined4 uVar26;
  uint32_t pcVar27;
  byte local_40;
  uint32_t local_30;
  int local_2c;
  int local_28;
  uint local_24;
  int local_1c;
  int local_18;
  
  bVar7 = DAT_023b4300;
  if (param_1 == 0) {
    return;
  }
  if (DAT_0053be48 == '\x01') {
    return;
  }
  sVar3 = *SHOT;
  iVar8 = (int)sVar3;
  local_40 = DAT_023b4300 & 7;
  if ((param_1 & 0x20000000) == 0) goto LAB_00403d3a;
  uVar24 = (int)param_1 >> 0x10 & 3;
  uVar25 = param_1 & 0xffff;
  if ((param_1 & 0xf00000) == 0) {
    iVar19 = uVar25 * 0x24 + uVar24 * 0x160c;
    uVar4 = *(ushort *)(arena + 0x237ff02 + iVar19) >> 10;
    if ((uVar4 != 0x34) && (uVar4 != 0x35)) goto LAB_00403d3a;
    if (sVar3 == 9) {
      cVar15 = (&DAT_0237ff1d)[iVar19] + '\x04';
    }
    else {
      if (sVar3 != 10) goto LAB_00403fcf;
      cVar15 = (&DAT_0237ff1d)[iVar19] + '\f';
    }
    (&DAT_0237ff1d)[iVar19] = cVar15;
LAB_00403fcf:
    if ((byte)(&DAT_0237ff1d)[iVar19] < 0xc) {
      return;
    }
    if (((&DAT_0237ff07)[iVar19] & 0x10) != 0) {
      f406c10(uVar24,uVar25);
    }
    f42c220(bVar7 & 7,uVar24,uVar4);
    f406220(uVar24,uVar25);
    return;
  }
  if ((param_1 & 0xf00000) != 0x100000) goto LAB_00403d3a;
  iVar16 = uVar24 * 0x160c;
  iVar19 = iVar16 + uVar25 * 0xc;
  uVar4 = *(ushort *)(arena + 0x237f4ee + iVar19) >> 10;
  uVar21 = (uint)uVar4;
  bVar1 = (&DAT_005356f7)[iVar8 * 10];
  if ((DAT_023b4300 & 7) < 4) {
    uVar9 = DAT_023b4300 & 7;
    cVar15 = (&DAT_02378c84)[uVar24];
    (&DAT_023809ec)[uVar9 * 0xb06] = (&DAT_023809ec)[uVar9 * 0xb06] + 1;
    if ((cVar15 != '\0') && ((&DAT_0237f488)[uVar9 * 0x160c] == '\x01')) {
      iVar10 = (int)((int)*(short *)(arena + 0x534f88 + uVar21 * 2) * (uint)bVar1) /
               (int)(uint)*(byte *)(arena + 0x53516c + uVar21);
      (&DAT_0237f420)[uVar9 * 0x583] =
           (&DAT_0237f420)[uVar9 * 0x583] + ((int)(iVar10 + (iVar10 >> 0x1f & 3U)) >> 2);
    }
  }
  uVar9 = uVar24;
  if (DAT_02378c75 == '\x01') {
    if (DAT_02378c76 == '\x01') {
      if (((uVar21 == 0x1d) || (uVar4 < 0x10)) && (uVar24 != DAT_02378c6c)) {
        pcVar27 = 0x4fe270;
        uVar26 = 0x22;
        uVar9 = 1;
        goto LAB_00403b9e;
      }
    }
    else if (DAT_02378c76 == '\x02') {
      if (((uVar21 != 0x12) && (0x10 < uVar4)) && (uVar24 != DAT_02378c6c)) {
        pcVar27 = 0x4fe260;
        uVar26 = 0x26;
        uVar9 = 1;
        goto LAB_00403b9e;
      }
    }
    else if (DAT_02378c76 == '\x03') {
      if (((uVar21 == 0x1a) && (uVar24 == DAT_02378c6c)) &&
         (((uint)(byte)(&DAT_0237f4f2)[iVar19] * 100) / (uint)*(byte *)(arena + 0x53516c + uVar21)
          < 0x46)) {
        pcVar27 = 0x4fe250;
        uVar26 = 0x29;
        uVar9 = 1;
        goto LAB_00403b9e;
      }
    }
    else if (DAT_02378c76 == '\x04') {
      if ((uVar21 == 0x1d) && (uVar24 != DAT_02378c6c)) {
        pcVar27 = 0x4fe240;
        uVar26 = 0x2c;
        uVar9 = 1;
        goto LAB_00403b9e;
      }
    }
    else if (DAT_02378c76 == '\a') {
      if (((uVar4 < 0x36) && (uVar24 == 1)) && ((bVar7 & 7) == DAT_02378c6c)) {
        pcVar27 = 0x4fe230;
        uVar26 = 0x34;
        goto LAB_00403b9e;
      }
    }
    else if (((DAT_02378c76 == '\b') && (uVar4 < 0x36)) &&
            ((uVar24 == 1 && ((bVar7 & 7) == DAT_02378c6c)))) {
      pcVar27 = 0x4fe220;
      uVar26 = 0x38;
      goto LAB_00403b9e;
    }
  }
  else if (DAT_02378c75 == '\x02') {
    if (DAT_02378c76 == '\x05') {
      if ((uVar21 == 0x1d) && (iVar10 = f4210e0(3,0x1c,0), 0 < iVar10)) {
        pcVar27 = 0x4fe210;
        uVar26 = 0x4c;
        uVar9 = 1;
        goto LAB_00403b9e;
      }
    }
    else if ((((DAT_02378c76 == '\x06') && (uVar4 < 0x36)) && (uVar24 == 2)) &&
            ((bVar7 & 7) == DAT_02378c6c)) {
      pcVar27 = 0x4fe200;
      uVar26 = 0x53;
      uVar9 = 1;
LAB_00403b9e:
      f42bc60(uVar26,pcVar27,uVar9,3);
    }
  }
  else if (DAT_02378c75 == '\x03') {
    if (DAT_02378c76 == '\x01') {
      if (((uVar4 < 0x36) && (uVar24 == 1)) && ((bVar7 & 7) == DAT_02378c6c)) {
        pcVar27 = 0x4fe1f0;
        uVar26 = 0x5d;
        goto LAB_00403b9e;
      }
    }
    else if (((DAT_02378c76 == '\x02') && (uVar4 < 0x36)) &&
            ((uVar24 == 3 && (((bVar7 & 7) == DAT_02378c6c && (DAT_02378c77 == '\0')))))) {
      uVar9 = 1;
      pcVar27 = 0x4fe1e0;
      uVar26 = 0x5f;
      goto LAB_00403b9e;
    }
  }
  bVar2 = (&DAT_0237f4f2)[iVar19];
  *(int *)(arena + 0x237f4f4 + iVar19) = DAT_004fe160;
  uVar9 = bVar7 & 7;
  if (bVar1 < bVar2) {
    (&DAT_0237f4f2)[iVar19] = bVar2 - bVar1;
    iVar10 = (int)((((uint)bVar1 * 100) / (uint)*(byte *)(arena + 0x53516c + uVar21)) *
                  (int)*(short *)(arena + 0x534f88 + uVar21 * 2)) / 100;
    (&DAT_023809f0)[uVar9 * 0x583] = (&DAT_023809f0)[uVar9 * 0x583] + iVar10;
    if (iVar8 == 0x17) {
      *(int *)(arena + 0x23809f4 + uVar9 * 0x160c) = *(int *)(arena + 0x23809f4 + uVar9 * 0x160c) + iVar10;
    }
    if (((uVar9 == DAT_02378c6c) && (uVar24 != DAT_02378c6c)) && (0x10 < uVar4)) {
      f42bc60(0x143,0x4fe1cc,9,1);
    }
    uVar4 = *(ushort *)(arena + 0x237f4ee + iVar19);
    uVar5 = uVar4 >> 10;
    if (((byte)(&DAT_0237f4f2)[iVar19] < *(byte *)(arena + 0x53516c + (uint)uVar5) >> 1) &&
       (uVar5 < 0x22)) {
      iVar19 = (int)*(char *)(arena + 0x536480 + (uint)uVar5);
      if (0x1e < uVar5) {
        f405c20(uVar24,uVar25,0);
      }
      if (0 < iVar19) {
        puVar22 = 0x2380404 + (uVar4 >> 5 & 0x1f) + iVar16 + (uVar4 & 0x1f) * 0x18;
        local_28 = iVar19;
        do {
          iVar10 = 0;
          do {
            if ((byte)M8(puVar22 + iVar10) < 0xd) {
              f42c220(uVar9,uVar24,
                           *(ushort *)(arena + 0x237ff02 + (uint)(byte)M8(puVar22 + iVar10) * 0x24 + iVar16)
                           >> 10);
              f406220(uVar24,M8(puVar22 + iVar10));
            }
            iVar10 = iVar10 + 1;
          } while (iVar10 < iVar19);
          puVar22 = puVar22 + 0x18;
          local_28 = local_28 + -1;
        } while (local_28 != 0);
      }
    }
  }
  else {
    if (((uVar9 == DAT_02378c6c) && (uVar24 != DAT_02378c6c)) &&
       (bVar2 == *(byte *)(arena + 0x53516c + uVar21))) {
      f42bc60(0x14c,0x4fe1b8,8,1);
    }
    bVar1 = *(byte *)(arena + 0x53516c + uVar21);
    iVar10 = (int)*(short *)(arena + 0x534f88 + uVar21 * 2);
    (&DAT_023809f0)[uVar9 * 0x583] =
         (&DAT_023809f0)[uVar9 * 0x583] +
         (int)((((uint)(byte)(&DAT_0237f4f2)[iVar19] * 100) / (uint)bVar1) * iVar10) / 100;
    if (iVar8 == 0x17) {
      *(int *)(arena + 0x23809f4 + uVar9 * 0x160c) =
           *(int *)(arena + 0x23809f4 + uVar9 * 0x160c) +
           (int)((((uint)(byte)(&DAT_0237f4f2)[iVar19] * 100) / (uint)bVar1) * iVar10) / 100;
    }
    f405c20(uVar24,uVar25,0);
    uVar4 = *(ushort *)(arena + 0x237f4ee + iVar19);
    if (uVar4 >> 10 < 0x22) {
      iVar19 = (int)*(char *)(arena + 0x536480 + (uint)(uVar4 >> 10));
      if (0 < iVar19) {
        puVar22 = 0x2380404 + (uVar4 >> 5 & 0x1f) + iVar16 + (uVar4 & 0x1f) * 0x18;
        local_28 = iVar19;
        do {
          iVar10 = 0;
          do {
            if ((byte)M8(puVar22 + iVar10) < 0xd) {
              f42c220(uVar9,uVar24,
                           *(ushort *)(arena + 0x237ff02 + (uint)(byte)M8(puVar22 + iVar10) * 0x24 + iVar16)
                           >> 10);
              f406220(uVar24,M8(puVar22 + iVar10));
            }
            iVar10 = iVar10 + 1;
          } while (iVar10 < iVar19);
          puVar22 = puVar22 + 0x18;
          local_28 = local_28 + -1;
        } while (local_28 != 0);
      }
    }
  }
LAB_00403d3a:
  uVar4 = *(ushort *)(arena + 0x5356f0 + iVar8 * 10);
  if ((uVar4 != 0) && (((param_1 & 0x10000000) != 0 || ((param_1 & 0x20000000) != 0)))) {
    DAT_0053be4a = DAT_0053be4a + 1;
    iVar19 = (int)SHOT[0xf];
    if ((iVar19 < DAT_0237f47c + -2000) ||
       (((DAT_0237f47e + 2000 < iVar19 || ((int)SHOT[0x11] < DAT_0237f480 + -2000)) ||
        (DAT_0237f482 + 2000 < (int)SHOT[0x11])))) {
      if (((iVar19 < DAT_02380a88 + -2000) || (DAT_02380a8a + 2000 < iVar19)) ||
         (((int)SHOT[0x11] < DAT_02380a8c + -2000 ||
          (DAT_02380a8e + 2000 < (int)SHOT[0x11])))) {
        if (((iVar19 < DAT_02382094 + -2000) || (DAT_02382096 + 2000 < iVar19)) ||
           (((int)SHOT[0x11] < DAT_02382098 + -2000 ||
            (DAT_0238209a + 2000 < (int)SHOT[0x11])))) {
          if (iVar19 < DAT_023836a0 + -2000) {
            return;
          }
          if (DAT_023836a2 + 2000 < iVar19) {
            return;
          }
          if ((int)SHOT[0x11] < DAT_023836a4 + -2000) {
            return;
          }
          if (DAT_023836a6 + 2000 < (int)SHOT[0x11]) {
            return;
          }
          iVar16 = 3;
        }
        else {
          iVar16 = 2;
        }
      }
      else {
        iVar16 = 1;
      }
    }
    else {
      iVar16 = 0;
    }
    uVar24 = (uint)uVar4;
    DAT_023b83b0 = iVar19 - uVar24;
    if ((int)(iVar19 - uVar24) < (int)(&DAT_0237f47c)[iVar16 * 0xb06]) {
      DAT_023b83b0 = (int)(&DAT_0237f47c)[iVar16 * 0xb06];
    }
    DAT_023b83a8 = (int)SHOT[0xf] + uVar24;
    if ((int)(&DAT_0237f47e)[iVar16 * 0xb06] < (int)((int)SHOT[0xf] + uVar24)) {
      DAT_023b83a8 = (int)(&DAT_0237f47e)[iVar16 * 0xb06];
    }
    DAT_023b83ac = (int)SHOT[0x11] - uVar24;
    if ((int)((int)SHOT[0x11] - uVar24) < (int)(&DAT_0237f480)[iVar16 * 0xb06]) {
      DAT_023b83ac = (int)(&DAT_0237f480)[iVar16 * 0xb06];
    }
    DAT_023b83a4 = (int)SHOT[0x11] + uVar24;
    if ((int)(&DAT_0237f482)[iVar16 * 0xb06] < (int)((int)SHOT[0x11] + uVar24)) {
      DAT_023b83a4 = (int)(&DAT_0237f482)[iVar16 * 0xb06];
    }
    iVar16 = DAT_023b83a4 + 0x8000;
    iVar10 = DAT_023b83ac + 0x8000 >> 10;
    local_24 = DAT_023b83b0 + 0x8000 >> 10;
    iVar19 = (DAT_023b83a8 + 0x8000 >> 10) + 1;
    if ((int)local_24 < iVar19) {
      iVar6 = iVar10;
      uVar4 = DAT_0053be4a;
joined_r0x004041fa:
      for (; iVar6 < (iVar16 >> 10) + 1; iVar6 = iVar6 + 1) {
        sVar3 = (&DAT_023b43a0)[(iVar6 << 6 | local_24) * 2];
        while( true ) {
          uVar5 = uVar4;
          iVar14 = (int)sVar3;
          if (iVar14 == -1) break;
          iVar11 = iVar14 * 0x10;
          sVar3 = (&DAT_023b83c0)[iVar14 * 8];
          bVar1 = (&DAT_023b83c8)[iVar11];
          uVar25 = (uint)bVar1;
          uVar4 = DAT_0053be4a;
          if (((bVar1 < 0x22) &&
              (uVar21 = (&DAT_023b83cc)[iVar14 * 4], uVar21 != (param_1 & 0xfffffff))) &&
             ((ushort)(&DAT_023b83ca)[iVar14 * 8] < uVar5)) {
            bVar2 = *(byte *)(arena + 0x23b83cc + iVar11 + 2);
            (&DAT_023b83ca)[iVar14 * 8] = uVar5;
            uVar9 = bVar2 & 3;
            uVar18 = uVar21 & 0xffff;
            iVar23 = uVar9 * 0x160c;
            iVar14 = iVar23 + uVar18 * 0xc;
            uVar4 = DAT_0053be4a;
            if (*(int *)(arena + 0x237f4f4 + iVar14) != DAT_004fe160) {
              DAT_023b4378 = (int)SHOT[0xf];
              DAT_023b437c = (int)SHOT[0x10];
              DAT_023b4374 = (int)SHOT[0x11];
              DAT_023b4384 = (int)*(short *)(arena + 0x23b83c2 + iVar11);
              DAT_023b4380 = (int)*(short *)(arena + 0x23b83c6 + iVar11);
              DAT_023b4388 =
                   (int)*(short *)(arena + 0x23b83c4 + iVar11) -
                   ((int)*(short *)(arena + 0x518238 + uVar25 * 0x12) >> 1);
              iVar11 = f401820((DAT_023b4384 - DAT_023b4378) * (DAT_023b4384 - DAT_023b4378) +
                                    (DAT_023b4388 - DAT_023b437c) * (DAT_023b4388 - DAT_023b437c)
                                    + (DAT_023b4380 - DAT_023b4374) * (DAT_023b4380 - DAT_023b4374))
              ;
              uVar4 = DAT_0053be4a;
              if (iVar11 < (int)uVar24) {
                DAT_023b4370 = uVar21;
                iVar12 = f4048f0();
                uVar4 = DAT_0053be4a;
                if (iVar12 == 0) {
                  uVar21 = (uint)*(byte *)(arena + 0x5356f8 + iVar8 * 10);
                  local_2c = uVar21 - (int)(uVar21 * iVar11) / (int)uVar24;
                  if ((((&DAT_0237f49a)[iVar23] == '\x02') && (uVar25 == 0x1d)) &&
                     ((&DAT_0237f498)[iVar23] != '\0')) {
                    local_2c = local_2c * 2;
                  }
                  if (((&DAT_0237f42c)[iVar23] & 0x20) != 0) {
                    local_2c = local_2c >> 1;
                  }
                  if (((local_40 < 4) && ((&DAT_02378c84)[uVar9] != '\0')) &&
                     (uVar21 = bVar7 & 7, (&DAT_0237f488)[uVar21 * 0x160c] == '\x01')) {
                    iVar11 = (*(short *)(arena + 0x534f88 + uVar25 * 2) * local_2c) /
                             (int)(uint)*(byte *)(arena + 0x53516c + uVar25);
                    (&DAT_0237f420)[uVar21 * 0x583] =
                         (&DAT_0237f420)[uVar21 * 0x583] +
                         ((int)(iVar11 + (iVar11 >> 0x1f & 3U)) >> 2);
                  }
                  uVar13 = ((uint)(byte)(&DAT_0237f4f2)[iVar14] * 100) /
                           (uint)*(byte *)(arena + 0x53516c + uVar25);
                  uVar21 = uVar9;
                  if (DAT_02378c75 == '\x01') {
                    if (DAT_02378c76 == '\x03') {
                      if (((uVar25 == 0x1a) && (uVar9 == DAT_02378c6c)) && (uVar13 < 0x46)) {
                        pcVar27 = 0x4fe250;
                        uVar26 = 0x29;
                        uVar21 = 1;
                        goto LAB_004045a6;
                      }
                    }
                    else if (DAT_02378c76 == '\a') {
                      if (((bVar1 < 0x36) && (uVar9 == 1)) && ((bVar7 & 7) == DAT_02378c6c)) {
                        pcVar27 = 0x4fe230;
                        uVar26 = 0x34;
                        goto LAB_004045a6;
                      }
                    }
                    else if (((DAT_02378c76 == '\b') && (bVar1 < 0x36)) &&
                            ((uVar9 == 1 && ((bVar7 & 7) == DAT_02378c6c)))) {
                      pcVar27 = 0x4fe220;
                      uVar26 = 0x38;
LAB_004045a6:
                      f42bc60(uVar26,pcVar27,uVar21,3);
                    }
                  }
                  else if (DAT_02378c75 == '\x02') {
                    if ((((DAT_02378c76 == '\x06') && (bVar1 < 0x36)) && (uVar9 == 2)) &&
                       ((bVar7 & 7) == DAT_02378c6c)) {
                      pcVar27 = 0x4fe200;
                      uVar26 = 0x53;
                      uVar21 = 1;
                      goto LAB_004045a6;
                    }
                  }
                  else if (DAT_02378c75 == '\x03') {
                    if (DAT_02378c76 == '\x01') {
                      if (((bVar1 < 0x36) && (uVar9 == 1)) && ((bVar7 & 7) == DAT_02378c6c)) {
                        pcVar27 = 0x4fe1f0;
                        uVar26 = 0x5d;
                        goto LAB_004045a6;
                      }
                    }
                    else if (((DAT_02378c76 == '\x02') && (bVar1 < 0x36)) &&
                            ((uVar9 == 3 &&
                             (((bVar7 & 7) == DAT_02378c6c && (DAT_02378c77 == '\0')))))) {
                      uVar21 = 1;
                      pcVar27 = 0x4fe1e0;
                      uVar26 = 0x5f;
                      goto LAB_004045a6;
                    }
                  }
                  *(int *)(arena + 0x237f4f4 + iVar14) = DAT_004fe160;
                  if (local_2c < (int)(uint)(byte)(&DAT_0237f4f2)[iVar14]) {
                    (&DAT_0237f4f2)[iVar14] = (&DAT_0237f4f2)[iVar14] - (char)local_2c;
                    bVar2 = *(byte *)(arena + 0x53516c + uVar25);
                    uVar21 = bVar7 & 7;
                    iVar11 = (((local_2c * 100) / (int)(uint)bVar2) *
                             (int)*(short *)(arena + 0x534f88 + uVar25 * 2)) / 100;
                    (&DAT_023809f0)[uVar21 * 0x583] = (&DAT_023809f0)[uVar21 * 0x583] + iVar11;
                    if (iVar8 == 0x17) {
                      *(int *)(arena + 0x23809f4 + uVar21 * 0x160c) =
                           *(int *)(arena + 0x23809f4 + uVar21 * 0x160c) + iVar11;
                    }
                    uVar4 = DAT_0053be4a;
                    if (((byte)(&DAT_0237f4f2)[iVar14] < bVar2 >> 1) && (bVar1 < 0x22)) {
                      uVar13 = *(ushort *)(arena + 0x237f4ee + iVar14) >> 5 & 0x1f;
                      uVar17 = *(ushort *)(arena + 0x237f4ee + iVar14) & 0x1f;
                      iVar14 = (int)*(char *)(arena + 0x536480 + uVar25);
                      if (0x1e < bVar1) {
                        f405c20(uVar9,uVar18,0);
                      }
                      uVar4 = DAT_0053be4a;
                      if (0 < iVar14) {
                        local_30 = 0x2380404 + uVar13 + iVar23 + uVar17 * 0x18;
                        local_1c = iVar14;
                        do {
                          iVar11 = 0;
                          do {
                            if (M8(local_30 + iVar11) < 0xd) {
                              f42c220(uVar21,uVar9,
                                           *(ushort *)(arena + 0x237ff02 +
                                            (uint)(byte)(&DAT_02380404)
                                                        [uVar13 + iVar6 + iVar23 + (local_24 +
                                                                                   uVar17) * 0x18] *
                                            0x24 + iVar23) >> 10);
                              f406220(uVar9,M8(local_30 + iVar11));
                            }
                            iVar11 = iVar11 + 1;
                          } while (iVar11 < iVar14);
                          local_30 = local_30 + 0x18;
                          local_1c = local_1c + -1;
                          uVar4 = DAT_0053be4a;
                        } while (local_1c != 0);
                      }
                    }
                  }
                  else {
                    iVar11 = (int)((int)*(short *)(arena + 0x534f88 + uVar25 * 2) * uVar13) /
                             100;
                    uVar21 = bVar7 & 7;
                    (&DAT_023809f0)[uVar21 * 0x583] = (&DAT_023809f0)[uVar21 * 0x583] + iVar11;
                    if (iVar8 == 0x17) {
                      *(int *)(arena + 0x23809f4 + uVar21 * 0x160c) =
                           *(int *)(arena + 0x23809f4 + uVar21 * 0x160c) + iVar11;
                    }
                    f405c20(uVar9,uVar18,0);
                    uVar4 = DAT_0053be4a;
                    if (bVar1 < 0x22) {
                      uVar18 = *(ushort *)(arena + 0x237f4ee + iVar14) & 0x1f;
                      iVar11 = (int)*(char *)(arena + 0x536480 + uVar25);
                      uVar25 = *(ushort *)(arena + 0x237f4ee + iVar14) >> 5 & 0x1f;
                      if (0 < iVar11) {
                        local_30 = 0x2380404 + uVar25 + iVar23 + uVar18 * 0x18;
                        local_18 = iVar11;
                        do {
                          pbVar20 = local_30;
                          local_1c = iVar11;
                          do {
                            if (M8(pbVar20) < 0xd) {
                              f42c220(uVar21,uVar9,
                                           *(ushort *)(arena + 0x237ff02 +
                                            (uint)(byte)(&DAT_02380404)
                                                        [uVar25 + iVar6 + iVar23 + (local_24 +
                                                                                   uVar18) * 0x18] *
                                            0x24 + iVar23) >> 10);
                              f406220(uVar9,M8(pbVar20));
                            }
                            pbVar20 = pbVar20 + 1;
                            local_1c = local_1c + -1;
                          } while (local_1c != 0);
                          local_30 = local_30 + 0x18;
                          local_18 = local_18 + -1;
                          uVar4 = DAT_0053be4a;
                        } while (local_18 != 0);
                      }
                    }
                  }
                }
              }
            }
          }
        }
        uVar4 = uVar5;
      }
      local_24 = local_24 + 1;
      if ((int)local_24 < iVar19) {
        iVar6 = iVar10;
        goto joined_r0x004041fa;
      }
    }
  }
  return;
}
#undef DAT_004fe160
#undef DAT_005356f7
#undef DAT_0053be48
#undef DAT_0053be4a
#undef DAT_02378c6c
#undef DAT_02378c75
#undef DAT_02378c76
#undef DAT_02378c77
#undef DAT_02378c84
#undef DAT_0237f420
#undef DAT_0237f42c
#undef DAT_0237f47c
#undef DAT_0237f47e
#undef DAT_0237f480
#undef DAT_0237f482
#undef DAT_0237f488
#undef DAT_0237f498
#undef DAT_0237f49a
#undef DAT_0237f4f2
#undef DAT_0237ff07
#undef DAT_0237ff1d
#undef DAT_02380404
#undef DAT_023809ec
#undef DAT_023809f0
#undef DAT_02380a88
#undef DAT_02380a8a
#undef DAT_02380a8c
#undef DAT_02380a8e
#undef DAT_02382094
#undef DAT_02382096
#undef DAT_02382098
#undef DAT_0238209a
#undef DAT_023836a0
#undef DAT_023836a2
#undef DAT_023836a4
#undef DAT_023836a6
#undef DAT_023b4300
#undef DAT_023b4370
#undef DAT_023b4374
#undef DAT_023b4378
#undef DAT_023b437c
#undef DAT_023b4380
#undef DAT_023b4384
#undef DAT_023b4388
#undef DAT_023b43a0
#undef DAT_023b83a4
#undef DAT_023b83a8
#undef DAT_023b83ac
#undef DAT_023b83b0
#undef DAT_023b83c0
#undef DAT_023b83c8
#undef DAT_023b83ca
#undef DAT_023b83cc
#undef DAT_023c1ea8
#undef SHOT
/* 0x4048f0  wall_in_the_way()  ghidra FUN_004048f0
 * Explanation: notes/P1.18b-explain-400000-41ffff.md. Leaf function. The walk is a literal transcription of the
 * eight octant branches of ghidra (the early returns are kept as they are). It reads the cell grid at
 * 0x2380104 + castle*0x160c + row*0x18 + col. Reads outside the 32 x 24 grid are not bounded (ORIGINAL BUG, kept,
 * docs/original-bugs.md). */
static int blk_ok(uint32_t B, uint32_t g) {
    return g < 0xfeu && (M16(0x237f4ee + g * 0xcu + B) >> 10) < 0xf;
}
static int hit_at(uint32_t B, int32_t off) {
    return blk_ok(B, M8(0x2380104 + (uint32_t)off));
}

uint32_t f4048f0(void) {
    int32_t c = M8(0x23b4372) & 3;
    int32_t iVar8, iVar2, iVar3, iVar5, iVar6, iVar7, iVar9, iVar11, iVar12;
    uint32_t uVar4 = 0, uVar10 = 0, local_8 = 0;
    int16_t sVar1;
    int32_t s478, s479;

    M32(0x23c1e84) = (uint32_t)c;
    iVar8 = c * 0x160c;
    if (MI32(0x23b4378) < MI16(0x237f47c + iVar8)) {
        if (MI32(0x23b4378) == MI32(0x23b4384)) {
            M32(0x23b4378) = (uint32_t)(int32_t)MI16(0x237f47c + iVar8);
        } else {
            int32_t d1 = MI16(0x237f47c + iVar8) - MI32(0x23b4378);
            int32_t d2 = MI32(0x23b4384) - MI32(0x23b4378);
            M32(0x23b4378) = (uint32_t)(int32_t)MI16(0x237f47c + iVar8);
            M32(0x23b4374) = (uint32_t)(MI32(0x23b4374) + (d1 * (MI32(0x23b4380) - MI32(0x23b4374))) / d2);
        }
    } else if (MI16(0x237f47e + iVar8) < MI32(0x23b4378)) {
        if (MI32(0x23b4378) != MI32(0x23b4384)) {
            M32(0x23b4374) = (uint32_t)(MI32(0x23b4374) +
                ((MI16(0x237f47e + iVar8) - MI32(0x23b4378)) * (MI32(0x23b4380) - MI32(0x23b4374))) /
                (MI32(0x23b4384) - MI32(0x23b4378)));
        }
        M32(0x23b4378) = (uint32_t)(int32_t)MI16(0x237f47e + iVar8);
    }
    if (MI32(0x23b4374) < MI16(0x237f480 + iVar8)) {
        if (MI32(0x23b4374) != MI32(0x23b4380)) {
            M32(0x23b4378) = (uint32_t)(MI32(0x23b4378) +
                ((MI16(0x237f480 + iVar8) - MI32(0x23b4374)) * (MI32(0x23b4384) - MI32(0x23b4378))) /
                (MI32(0x23b4380) - MI32(0x23b4374)));
        }
        sVar1 = MI16(0x237f480 + iVar8);
    } else {
        if (MI32(0x23b4374) <= MI16(0x237f482 + iVar8)) goto LAB_00404a67;
        if (MI32(0x23b4374) != MI32(0x23b4380)) {
            M32(0x23b4378) = (uint32_t)(MI32(0x23b4378) +
                ((MI16(0x237f482 + iVar8) - MI32(0x23b4374)) * (MI32(0x23b4384) - MI32(0x23b4378))) /
                (MI32(0x23b4380) - MI32(0x23b4374)));
        }
        sVar1 = MI16(0x237f482 + iVar8);
    }
    M32(0x23b4374) = (uint32_t)(int32_t)sVar1;
LAB_00404a67:
    iVar2 = 0;
    s478 = (int8_t)M8(0x237f478 + iVar8);
    s479 = (int8_t)M8(0x237f479 + iVar8);
    switch (M8(0x237f486 + iVar8)) {
    case 0:
        uVar4 = (uint32_t)(MI32(0x23b4378) + s478 * -0x400);
        iVar2 = MI32(0x23b4384) + s478 * -0x400;
        uVar10 = (uint32_t)-(MI32(0x23b4374) + s479 * 0x400);
        iVar5 = -(s479 * 0x400 + MI32(0x23b4380));
        break;
    case 1:
        uVar10 = (uint32_t)(s478 * 0x400 - MI32(0x23b4378));
        uVar4 = (uint32_t)-(MI32(0x23b4374) + s479 * 0x400);
        iVar2 = -(s479 * 0x400 + MI32(0x23b4380));
        iVar5 = s478 * 0x400 - MI32(0x23b4384);
        break;
    case 2:
        uVar4 = (uint32_t)(s478 * 0x400 - MI32(0x23b4378));
        uVar10 = (uint32_t)(MI32(0x23b4374) + s479 * 0x400);
        iVar2 = s478 * 0x400 - MI32(0x23b4384);
        iVar5 = s479 * 0x400 + MI32(0x23b4380);
        break;
    case 3:
        uVar4 = (uint32_t)(s479 * 0x400 + MI32(0x23b4374));
        uVar10 = (uint32_t)(MI32(0x23b4378) + s478 * -0x400);
        iVar2 = s479 * 0x400 + MI32(0x23b4380);
        iVar5 = MI32(0x23b4384) + s478 * -0x400;
        break;
    default:
        iVar5 = 0;
        break;
    }
    iVar3 = iVar2 - (int32_t)uVar4;
    iVar2 = iVar2 >> 8;
    iVar9 = iVar5 >> 8;
    iVar6 = (int32_t)uVar4 >> 8;
    iVar12 = (int32_t)uVar10 >> 8;
    iVar5 = iVar5 - (int32_t)uVar10;

    if (iVar3 < 0) {
        if (iVar5 < 0) {
            if (-iVar3 < -iVar5) {
                /* branch A */
                if (0x80 < (uVar10 & 0xff) && hit_at(iVar8, iVar12 + iVar8 + iVar6 * 0x18)) return 1;
                uVar4 = (uint32_t)(((0x100 - (int32_t)(uVar10 & 0xff)) * iVar3) / iVar5) + (uVar4 & 0xff);
                if (iVar9 <= iVar12) {
                    iVar7 = iVar8 + iVar6 * 0x18;
                    do {
                        if (iVar6 < iVar2) return 0;
                        uVar4 = uVar4 - (uint32_t)((iVar3 * 0x100) / iVar5);
                        iVar11 = iVar7;
                        if ((int32_t)uVar4 < 0) {
                            iVar6 = iVar6 - 1;
                            iVar11 = iVar7 - 0x18;
                            if (iVar6 == iVar2 && iVar12 == iVar9) return 0;
                            uVar10 = M8(0x23800ec + iVar7 + iVar12);
                            if (blk_ok(iVar8, uVar10)) return 1;
                            uVar4 = uVar4 & 0xff;
                        }
                        iVar12 = iVar12 - 1;
                        if (iVar6 == iVar2 && iVar12 == iVar9) return 0;
                        if (hit_at(iVar8, iVar12 + iVar11)) return 1;
                        iVar7 = iVar11;
                    } while (iVar9 <= iVar12);
                }
            } else {
                /* branch B */
                if (0x80 < (uVar4 & 0xff) && hit_at(iVar8, iVar12 + iVar8 + iVar6 * 0x18)) return 1;
                uVar4 = (uint32_t)(((0x100 - (int32_t)(uVar4 & 0xff)) * iVar5) / iVar3) + (uVar10 & 0xff);
                if (iVar2 <= iVar6) {
                    iVar7 = iVar8 + iVar6 * 0x18;
                    while (iVar9 <= iVar12) {
                        uVar4 = uVar4 - (uint32_t)((iVar5 * 0x100) / iVar3);
                        if ((int32_t)uVar4 < 0) {
                            iVar12 = iVar12 - 1;
                            if (iVar6 == iVar2 && iVar12 == iVar9) return 0;
                            if (hit_at(iVar8, iVar12 + iVar7)) return 1;
                            uVar4 = uVar4 & 0xff;
                        }
                        iVar6 = iVar6 - 1;
                        if (iVar6 == iVar2 && iVar12 == iVar9) return 0;
                        uVar10 = M8(0x23800ec + iVar7 + iVar12);
                        if (blk_ok(iVar8, uVar10)) return 1;
                        iVar7 = iVar7 - 0x18;
                        if (iVar6 < iVar2) return 0;
                    }
                }
            }
        } else if (-iVar3 < iVar5) {
            /* branch C */
            if ((uVar10 & 0xff) < 0x80 && hit_at(iVar8, iVar12 + iVar8 + iVar6 * 0x18)) return 1;
            if (iVar5 != 0) {
                local_8 = (uVar4 & 0xff) - (uint32_t)((int32_t)((uVar10 & 0xff) * iVar3) / iVar5);
                if (iVar12 <= iVar9) {
                    iVar7 = iVar8 + iVar6 * 0x18;
                    while (iVar2 <= iVar6) {
                        local_8 = local_8 + (uint32_t)((iVar3 * 0x100) / iVar5);
                        iVar11 = iVar7;
                        if ((int32_t)local_8 < 0) {
                            iVar6 = iVar6 - 1;
                            iVar11 = iVar7 - 0x18;
                            if (iVar6 == iVar2 && iVar12 == iVar9) return 0;
                            uVar4 = M8(0x23800ec + iVar7 + iVar12);
                            if (blk_ok(iVar8, uVar4)) return 1;
                            local_8 = local_8 & 0xff;
                        }
                        iVar12 = iVar12 + 1;
                        if (iVar6 == iVar2 && iVar12 == iVar9) return 0;
                        if (hit_at(iVar8, iVar12 + iVar11)) return 1;
                        iVar7 = iVar11;
                        if (iVar9 < iVar12) return 0;
                    }
                }
            }
        } else {
            /* branch D */
            if (0x80 < (uVar4 & 0xff) && hit_at(iVar8, iVar12 + iVar8 + iVar6 * 0x18)) return 1;
            uVar4 = (uint32_t)(((0x100 - (int32_t)(uVar4 & 0xff)) * iVar5) / iVar3) + (uVar10 & 0xff);
            if (iVar2 <= iVar6) {
                iVar7 = iVar8 + iVar6 * 0x18;
                while (iVar12 <= iVar9) {
                    uVar4 = uVar4 - (uint32_t)((iVar5 * 0x100) / iVar3);
                    if (0xff < (int32_t)uVar4) {
                        iVar12 = iVar12 + 1;
                        if (iVar6 == iVar2 && iVar12 == iVar9) return 0;
                        if (hit_at(iVar8, iVar12 + iVar7)) return 1;
                        uVar4 = uVar4 & 0xff;
                    }
                    iVar6 = iVar6 - 1;
                    if (iVar6 == iVar2 && iVar12 == iVar9) return 0;
                    uVar10 = M8(0x23800ec + iVar7 + iVar12);
                    if (blk_ok(iVar8, uVar10)) return 1;
                    iVar7 = iVar7 - 0x18;
                    if (iVar6 < iVar2) return 0;
                }
            }
        }
    } else if (iVar5 < 0) {
        if (iVar3 < -iVar5) {
            /* branch E */
            if (0x80 < (uVar10 & 0xff) && hit_at(iVar8, iVar12 + iVar8 + iVar6 * 0x18)) return 1;
            uVar4 = (uint32_t)(((0x100 - (int32_t)(uVar10 & 0xff)) * iVar3) / iVar5) + (uVar4 & 0xff);
            if (iVar9 <= iVar12) {
                iVar7 = iVar8 + iVar6 * 0x18;
                while (iVar6 <= iVar2) {
                    uVar4 = uVar4 - (uint32_t)((iVar3 * 0x100) / iVar5);
                    iVar11 = iVar7;
                    if (0xff < (int32_t)uVar4) {
                        iVar6 = iVar6 + 1;
                        iVar11 = iVar7 + 0x18;
                        if (iVar6 == iVar2 && iVar12 == iVar9) return 0;
                        if (hit_at(iVar8, iVar12 + iVar7 + 0x18)) return 1;
                        uVar4 = uVar4 & 0xff;
                    }
                    iVar12 = iVar12 - 1;
                    if (iVar6 == iVar2 && iVar12 == iVar9) return 0;
                    if (hit_at(iVar8, iVar12 + iVar11)) return 1;
                    iVar7 = iVar11;
                    if (iVar12 < iVar9) return 0;
                }
            }
        } else {
            /* branch F */
            if ((uVar4 & 0xff) < 0x80 && hit_at(iVar8, iVar12 + iVar8 + iVar6 * 0x18)) return 1;
            if (iVar3 != 0) {
                local_8 = (uVar10 & 0xff) - (uint32_t)((int32_t)((uVar4 & 0xff) * iVar5) / iVar3);
                if (iVar6 <= iVar2) {
                    iVar7 = iVar8 + iVar6 * 0x18;
                    while (iVar9 <= iVar12) {
                        local_8 = local_8 + (uint32_t)((iVar5 * 0x100) / iVar3);
                        if ((int32_t)local_8 < 0) {
                            iVar12 = iVar12 - 1;
                            if (iVar6 == iVar2 && iVar12 == iVar9) return 0;
                            if (hit_at(iVar8, iVar12 + iVar7)) return 1;
                            local_8 = local_8 & 0xff;
                        }
                        iVar6 = iVar6 + 1;
                        if (iVar6 == iVar2 && iVar12 == iVar9) return 0;
                        if (hit_at(iVar8, iVar12 + iVar7 + 0x18)) return 1;
                        iVar7 = iVar7 + 0x18;
                        if (iVar2 < iVar6) return 0;
                    }
                }
            }
        }
    } else if (iVar3 < iVar5) {
        /* branch G */
        if ((uVar10 & 0xff) < 0x80 && hit_at(iVar8, iVar12 + iVar8 + iVar6 * 0x18)) return 1;
        if (iVar5 != 0) {
            uVar4 = (uVar4 & 0xff) - (uint32_t)((int32_t)((uVar10 & 0xff) * iVar3) / iVar5);
            if (iVar12 <= iVar9) {
                iVar7 = iVar8 + iVar6 * 0x18;
                while (iVar6 <= iVar2) {
                    uVar4 = uVar4 + (uint32_t)((iVar3 * 0x100) / iVar5);
                    iVar11 = iVar7;
                    if (0xff < (int32_t)uVar4) {
                        iVar6 = iVar6 + 1;
                        iVar11 = iVar7 + 0x18;
                        if (iVar6 == iVar2 && iVar12 == iVar9) return 0;
                        if (hit_at(iVar8, iVar12 + iVar7 + 0x18)) return 1;
                        uVar4 = uVar4 & 0xff;
                    }
                    iVar12 = iVar12 + 1;
                    if (iVar6 == iVar2 && iVar12 == iVar9) return 0;
                    if (hit_at(iVar8, iVar12 + iVar11)) return 1;
                    iVar7 = iVar11;
                    if (iVar9 < iVar12) return 0;
                }
            }
        }
    } else {
        /* branch H */
        if ((uVar4 & 0xff) < 0x80 && hit_at(iVar8, iVar12 + iVar8 + iVar6 * 0x18)) return 1;
        if (iVar3 != 0) {
            local_8 = (uVar10 & 0xff) - (uint32_t)((int32_t)((uVar4 & 0xff) * iVar5) / iVar3);
            if (iVar6 <= iVar2) {
                iVar7 = iVar8 + iVar6 * 0x18;
                while (iVar12 <= iVar9) {
                    local_8 = local_8 + (uint32_t)((iVar5 * 0x100) / iVar3);
                    if (0xff < (int32_t)local_8) {
                        iVar12 = iVar12 + 1;
                        if (iVar6 == iVar2 && iVar12 == iVar9) return 0;
                        if (hit_at(iVar8, iVar12 + iVar7)) return 1;
                        local_8 = local_8 & 0xff;
                    }
                    iVar6 = iVar6 + 1;
                    if (iVar6 == iVar2 && iVar12 == iVar9) return 0;
                    if (hit_at(iVar8, iVar12 + iVar7 + 0x18)) return 1;
                    iVar7 = iVar7 + 0x18;
                    if (iVar2 < iVar6) return 0;
                }
            }
        }
    }
    return 0;
}
/* 0x405670  area_damage_fire(x, z, spread, kind)  ghidra FUN_00405670
 * Explanation: notes/P1.18b-explain-400000-41ffff.md. Only the first castle block whose rectangle (widened by 520)
 * holds the point is used. The walk counter 0x53be4a is a 16-bit word (inc WORD in the EXE, objdump 0x40567e).
 * ORIGINAL BUG (kept, docs/original-bugs.md): the weapon named by the speech line is read from the weapon grid at
 * the place plus the walk offset, not at the building. ORIGINAL BUG (kept): after 65536 walks the counter wraps
 * and buildings stamped higher are skipped. */
static int32_t outside_castle_rect(uint32_t blk, int32_t x, int32_t z) {
    return x < MI16(blk) - 0x208 || MI16(blk + 2) + 0x208 < x ||
           z < MI16(blk + 4) - 0x208 || MI16(blk + 6) + 0x208 < z;
}

/* the damaged cells of a building walk: the cells of the building (bytes at 0x2380404) that are below 0xd are
 * handed to the speech line and to 0x406220. */
static void area_fire_cells(int32_t castle, uint32_t base, uint32_t px, uint32_t pz,
                            int32_t row, int32_t col, int32_t cnt) {
    uint32_t p = 0x2380404u + px + base + pz * 0x18u;
    uint32_t cellIdx = (uint32_t)row + base + ((uint32_t)col + pz) * 0x18u + px;
    int32_t kk, jj;
    for (kk = 0; kk < cnt; kk++) {
        for (jj = 0; jj < cnt; jj++) {
            uint32_t cell = p + (uint32_t)kk * 0x18u + (uint32_t)jj;
            if (M8(cell) < 0xd) {
                f42c220(M32(0x2378c6c), (uint32_t)castle,
                        (uint32_t)(M16(0x237ff02 + (uint32_t)M8(0x2380404 + cellIdx) * 0x24u + base) >> 10));
                f406220(castle, M8(cell));
            }
        }
    }
}

void f405670(int32_t x, int32_t z, int32_t spread, uint32_t kind) {
    int32_t castle, base, row, col, rowFirst, rowLast, colFirst, colEnd;
    int32_t x0, x1, z0, z1, wx0, wx1, wz0, wz1;
    uint32_t blk;

    M16(0x53be4a) = (uint16_t)(M16(0x53be4a) + 1);
    if (!outside_castle_rect(CASTLE_BLOCK(0), x, z)) castle = 0;
    else if (!outside_castle_rect(CASTLE_BLOCK(1), x, z)) castle = 1;
    else if (!outside_castle_rect(CASTLE_BLOCK(2), x, z)) castle = 2;
    else if (!outside_castle_rect(CASTLE_BLOCK(3), x, z)) castle = 3;
    else return;

    base = castle * 0x160c;
    blk = CASTLE_BLOCK(castle);
    x0 = MI16(blk);
    x1 = MI16(blk + 2);
    z0 = MI16(blk + 4);
    z1 = MI16(blk + 6);
    wx0 = x - 0x208; if (wx0 < x0) wx0 = x0;
    wx1 = x + 0x208; if (x1 < wx1) wx1 = x1;
    wz0 = z - 0x208; if (wz0 < z0) wz0 = z0;
    wz1 = z + 0x208; if (z1 < wz1) wz1 = z1;
    colFirst = (wx0 + 0x8000) >> 10;
    colEnd = ((wx1 + 0x8000) >> 10) + 1;
    rowFirst = (wz0 + 0x8000) >> 10;
    rowLast = ((wz1 + 0x8000) >> 10) + 1;

    for (col = colFirst; col < colEnd; col++) {
        for (row = rowFirst; row < rowLast; row++) {
            int32_t node = MI16(0x23b43a0 + ((((uint32_t)row << 6) | (uint32_t)col) * 2u));
            while (node != -1) {
                uint32_t r = (uint32_t)node * 0x10u;
                int32_t next = MI16(0x23b83c0 + r);
                uint8_t type = M8(0x23b83c8 + r);
                if (type < 0x22 && M16(0x23b83ca + r) < M16(0x53be4a) &&
                    (M32(0x23b83cc + r) & 0xf00000u) == 0x100000u) {
                    int32_t dx = x - MI16(0x23b83c2 + r);
                    int32_t dz = z - MI16(0x23b83c6 + r);
                    int32_t d2 = dx * dx + dz * dz;
                    if (d2 < 0x42040) {
                        uint32_t bid = M32(0x23b83cc + r) & 0xffffu;
                        uint32_t damage;
                        uint32_t rec;
                        M16(0x23b83ca + r) = M16(0x53be4a);
                        damage = M8(0x535190 + type);
                        if (damage > 1 && (M8(0x237f42c + base) & 0x40) != 0) damage--;
                        if (damage != 0) {
                            if (spread == 1) {
                                f411ee0((((uint32_t)dz * 0x80u) | (uint32_t)dx) ^ TICK);
                                if ((f411ef0() & 3) == 0 && (dx != 0 || dz != 0)) {
                                    f4491d0(MI16(0x23b83c2 + r), MI16(0x23b83c6 + r), kind);
                                    if (castle == (int32_t)M32(0x2378c6c)) f483320(0xad, 0, type, 0);
                                }
                            }
                            if (d2 < 0x33a90) {
                                rec = base + bid * 0xcu;
                                if (damage < M8(0x237f4f2 + rec)) {
                                    uint8_t left = (uint8_t)(M8(0x237f4f2 + rec) - damage);
                                    uint8_t half = (uint8_t)(M8(0x53516c + type) >> 1);
                                    M8(0x237f4f2 + rec) = left;
                                    if (left < half && type < 0x22) {
                                        uint32_t px = (M16(0x237f4ee + rec) >> 5) & 0x1f;
                                        uint32_t pz = M16(0x237f4ee + rec) & 0x1f;
                                        int32_t cnt = (int8_t)M8(0x536480 + type);
                                        if (type > 0x1e) f405c20((uint32_t)castle, bid, 0);
                                        if (cnt > 0) area_fire_cells(castle, base, px, pz, row, col, cnt);
                                    }
                                } else {
                                    uint32_t px, pz;
                                    int32_t cnt;
                                    f405c20((uint32_t)castle, bid, 0);
                                    if (type < 0x22) {
                                        px = (M16(0x237f4ee + rec) >> 5) & 0x1f;
                                        pz = M16(0x237f4ee + rec) & 0x1f;
                                        cnt = (int8_t)M8(0x536480 + type);
                                        if (cnt > 0) area_fire_cells(castle, base, px, pz, row, col, cnt);
                                    }
                                }
                            }
                        }
                    }
                }
                node = next;
            }
        }
    }
}
/* 0x405c20  castle_remove_building(owner, cell, quiet)  ghidra FUN_00405c20
 * Explanation: notes/P1.18b-explain-400000-41ffff.md. quiet 0: destroyed (type effects, ruin); not 0: removed.
 * ORIGINAL BUG (kept, docs/original-bugs.md): a building destroyed while under construction is subtracted twice
 * from the live count 0x237f48e (here by 0x4077d0 and by 0x413200). ORIGINAL BUG (kept): the cancel key
 * (owner | 8) and the cell also match a queued weapon order in slot = cell (0x4077d0). */

/* the event record of 0x405c20's effect branches (0x10 and 0x15): kind word at +0x14, values from 0x41f420 */
static void castle_effect_record(uint32_t owner, uint32_t cell, uint32_t kindWord, uint32_t sndValue) {
    uint32_t slot = f407660();
    uint32_t e = EV(slot);
    uint32_t tick = TICK;
    uint32_t vz;
    M32(e) = tick + 1;
    M32(e + 4) = tick + 2;
    M32(e + 8) = EV_SEQ;
    M32(0x2378c68) = EV_SEQ + 1;
    M8(e + 0x0e) = 0x14;
    M8(e + 0x0f) = 0xff;
    M8(e + 0x0c) = 7;
    M8(e + 0x0d) = 0;
    M16(e + 0x14) = (uint16_t)kindWord;
    M32(e + 0x18) = (owner | 0x1000u) << 16;
    M16(e + 0x1c) = (uint16_t)f41f420(owner, cell, 0x4fe288);
    M16(e + 0x1e) = (uint16_t)f41f420(owner, cell, 0x4fe284);
    vz = f41f420(owner, cell, 0x4fe280);
    M16(e + 0x20) = (uint16_t)vz;
    /* ghidra: FUN_00439350(CONCAT22(extraout_var, word at +0x1c), uVar9, value); the high half of the first argument is undefined */
    f439350((uint32_t)M16(e + 0x1c), vz, sndValue);
    f407680(slot);
}

void f405c20(uint32_t owner, uint32_t cell, int32_t quiet) {
    uint32_t base = owner * 0x160cu;
    uint32_t rec = base + cell * 0xcu;
    uint32_t type = M16(0x237f4ee + rec) >> 10;
    uint32_t xc, yc, ax, az, sh;
    uint32_t saved;
    int32_t cnt;
    uint8_t dirByte = M8(0x23b4300);

    /* step 1: the per-type counter of class 0x536520[type] (word 0x237f4b7 or 0x237f4b6 per class) */
    if ((M16(0x237f4f0 + rec) & 0xc000) == 0x4000) {
        M8(0x237f4b7 + ((uint32_t)M8(0x536520 + type) + owner * 0xb06u) * 2u) -= 1;
    } else {
        M8(0x237f4b6 + ((uint32_t)M8(0x536520 + type) + owner * 0xb06u) * 2u) -= 1;
    }
    saved = M32(0x23c1ea8);

    /* step 2: effects of a destruction (quiet 0) */
    if (quiet == 0) {
        if (type == 0x10) {
            castle_effect_record(owner, cell, 0x14, 100);
            M32(0x23c1ea8) = saved;
        } else if (type == 0x15) {
            castle_effect_record(owner, cell, 0x16, 0xd4);
            M32(0x23c1ea8) = saved;
        } else if (type == 0x1c && (int32_t)M32(0x2378c70) >= 0 && (int32_t)M32(0x2378c70) < 4) {
            int32_t a = (int32_t)M32(0x2378c70);
            int32_t n;
            M16(0x2380a1a + (uint32_t)a * 0x160cu) = 4;
            f411ee0(TICK);
            for (n = 5; n != 0; n--) {
                uint8_t live = M8(0x237f48e + (uint32_t)a * 0x160cu);
                int32_t t = 0;
                if (live != 0) {
                    int32_t rnd = (int32_t)f411ef0();
                    uint64_t pick64 = f418c20((uint32_t)a, (uint32_t)(rnd % (int32_t)live), 0xf7c0000u);
                    uint32_t pick = (uint32_t)pick64 & 0xff;
                    if (pick != 0xff) {
                        uint32_t rec2 = pick * 0xcu + (uint32_t)a * 0x160cu;
                        t = (int32_t)M8(0x237f4f2 + rec2) - 10;
                        f406560((uint32_t)a, M16(0x237f4ee + rec2) >> 10, pick);
                        f4496a0((uint32_t)a, pick);
                        if (t > 0) {
                            M8(0x237f4f2 + (uint32_t)a * 0x160cu + pick * 0xcu) = (uint8_t)t;
                            continue;
                        }
                        f405c20((uint32_t)a, pick, 0);
                    }
                }
            }
        }
    }

    /* the common tail (ghidra LAB_00405fd2): cancel orders, object map, footprint, weapons, records */
    cnt = (int8_t)M8(0x536480 + type);
    xc = M16(0x237f4ee + rec) & 0x1f;
    yc = (M16(0x237f4ee + rec) >> 5) & 0x1f;
    f4077d0(owner | 8, 0x3f, cell, 0xff);
    f44a490(owner, cell);

    ax = (uint32_t)((int32_t)(int8_t)M8(0x237f478 + base) * 0x400);
    az = (uint32_t)((int32_t)(int8_t)M8(0x237f479 + base) * -0x400);
    sh = (uint32_t)cnt * 0x80u;
    switch (M8(0x237f486 + base)) {
    case 0:
        ax = ax + xc * 0x100u + sh;
        az = az - (yc * 0x100u + sh);
        break;
    case 1:
        ax = ax - (yc * 0x100u + sh);
        az = az - (xc * 0x100u + sh);
        break;
    case 2:
        ax = ax - (xc * 0x100u + sh);
        az = az + yc * 0x100u + sh;
        break;
    case 3:
        ax = ax + (yc * 0x100u + sh);
        az = az + xc * 0x100u + sh;
        break;
    default:
        break;
    }
    f403630(ax, (uint32_t)(int32_t)(int16_t)M16(0x237f47a + owner * 0x160cu), az, type, 0,
            ((owner | 0x10u) << 16) | cell);

    if (cnt > 0) {
        uint32_t p = 0x2380404u + yc + base + xc * 0x18u;
        int32_t rows = cnt;
        do {
            int32_t i = 0;
            do {
                M8(p + (uint32_t)i - 0x300) = 0xff;
                if (M8(p + (uint32_t)i) < 0xd) {
                    f42c220(dirByte & 7, owner,
                            (uint32_t)(M16(0x237ff02 + (uint32_t)M8(p + (uint32_t)i) * 0x24u + base) >> 10));
                    f406220(owner, M8(p + (uint32_t)i));
                }
                i++;
            } while (i < cnt);
            p += 0x18;
            rows--;
        } while (rows != 0);
    }

    f413200(owner, cell);
    if (type < 0xf) {
        f42cff0(owner, xc, yc, 0);
        if (owner == M32(0x2378c6c) && xc == (uint32_t)(int8_t)M8(0x239b378) && yc == (uint32_t)(int8_t)M8(0x239b379)) {
            if (M8(0x239b377) == 3) f4857c0();
            else f485ba0();
        }
    }

    if (quiet == 0 && type != 0x10) {
        uint32_t idx = f4135e0(owner);
        uint32_t t7 = base + idx * 6u;
        M16(0x237fe4e + t7) = (uint16_t)((((type << 5) | yc) << 5) | xc);
        M16(0x237fe50 + t7) = M16(0x237f4f0 + rec);
        f413920(owner, idx);
    }
    if (type == 0x19) {
        M8(0x237f48b + base) = 0xff;
    }
}
/* 0x406220  castle_remove_weapon(owner, slot)  ghidra FUN_00406220 */
void f406220(int32_t owner, uint32_t slot) {
    uint32_t base = (uint32_t)owner * 0x160cu;
    uint32_t rec = base + slot * 0x24u;
    uint16_t w = M16(0x237ff02 + rec);
    uint32_t type = w >> 10;
    uint32_t field = (w >> 5) & 0x1f;
    int32_t count = (int8_t)M8(0x536480 + type);
    int32_t k;
    uint32_t idx;
    if (M32(0x2378c6c) == (uint32_t)owner && M8(0x23a3838) == slot) {
        M8(0x23a3838) = 0xff;
    }
    f4077d0(owner, 0x3f, slot, 0xff);
    f44c650(owner, slot);
    if (type == 0x34 || type == 0x35) {
        uint32_t t = (type == 0x34) ? 0x21u : 0x1eu;
        f403630((int16_t)M16(0x237ff0c + rec), (int16_t)M16(0x237ff0e + rec), (int16_t)M16(0x237ff10 + rec), (int32_t)t,
                (uint32_t)((M16(0x237ff06 + rec) & 0xc00) >> 10), ((uint32_t)owner << 16) | slot);
        f413cd0(owner, slot);
    } else {
        uint32_t dst = 0x2380404u + field + base + (uint32_t)(w & 0x1f) * 0x18u;
        for (k = count; k > 0; k--) {
            uint32_t p = dst;
            uint32_t n;
            for (n = (uint32_t)count >> 2; n != 0; n--) {
                M32(p) = 0xffffffffu;
                p += 4;
            }
            for (n = (uint32_t)count & 3; n != 0; n--) {
                M8(p) = 0xff;
                p += 1;
            }
            dst += 6 * 4;
        }
        f413cd0(owner, slot);
        idx = field + base + (uint32_t)(w & 0x1f) * 0x18u;
        if ((int8_t)M8(0x536480 + type) == 3 && M8(0x2380104 + idx) < 0xfe) {
            f405c20(owner, M8(0x2380104 + idx), 1);
        }
    }
}
/* 0x406560  queue_effect_on_item(owner, type, index)  ghidra FUN_00406560
 * Queues a short effect (action kind 7, number 0x53) at a building (type below 0x22) or a weapon of a castle. */
void f406560(uint32_t owner, uint32_t type, uint32_t index) {
    uint32_t base = owner * 0x160cu;
    int32_t lift = 0;
    uint16_t w;
    uint32_t uVar14, uVar15, slot, tk, ev, orient;
    int32_t px, sY, sZ, cVar1, cVar2;
    M8(0x2380a22 + base) = 0x0c;
    if (type < 0x22) {
        w = M16(0x237f4ee + index * 0xc + base);
    } else {
        w = M16(0x237ff02 + index * 0x24 + base);
    }
    uVar14 = w & 0x1f;
    uVar15 = (w >> 5) & 0x1f;
    if (type >= 0x22 && M8(0x2380104 + uVar15 + base + uVar14 * 0x18) < 0xe) {
        lift = -(int16_t)M16(0x534f18 + (uint32_t)M8(0x2380104 + uVar15 + base + uVar14 * 0x18) * 2);
    }
    slot = f407660();
    tk = M32(0x2378c54);
    ev = EV(slot);
    M32(ev + 0x00) = tk + 1;
    M32(ev + 0x04) = tk + 2;
    M32(ev + 0x08) = EV_SEQ;
    EV_SEQ = EV_SEQ + 1;
    M8(ev + 0x0e) = 0x24;
    M8(ev + 0x0c) = 7;
    M8(ev + 0x0d) = 0;
    M8(ev + 0x0f) = 0xff;
    M16(ev + 0x14) = 0x53;
    M32(ev + 0x18) = 0xfffffffeu;
    cVar1 = (int8_t)M8(0x237f479 + base);
    cVar2 = (int8_t)M8(0x536480 + type);
    px = (int16_t)((int8_t)M8(0x237f478 + base) * 0x400);
    orient = M8(0x237f486 + base);
    sY = (int16_t)(cVar1 * -0x400);
    sZ = (int16_t)(cVar2 * 0x80);
    switch (orient) {
    case 0:
        px = px + (int16_t)uVar14 * 0x100 + sZ;
        sY = sY - ((int16_t)uVar15 * 0x100 + sZ);
        break;
    case 1:
        px = px - ((int16_t)uVar15 * 0x100 + sZ);
        sY = sY - ((int16_t)uVar14 * 0x100 + sZ);
        break;
    case 2:
        px = px - ((int16_t)uVar14 * 0x100 + sZ);
        sY = sY + (int16_t)uVar15 * 0x100 + sZ;
        break;
    case 3:
        px = px + (int16_t)uVar15 * 0x100 + sZ;
        sY = sY + (int16_t)uVar14 * 0x100 + sZ;
        break;
    default:
        break;
    }
    M16(ev + 0x20) = (uint16_t)sY;
    M16(ev + 0x1c) = (uint16_t)px;
    M16(ev + 0x1e) = (uint16_t)((int16_t)M16(0x237f47a + base) + lift);
    f407680(slot);
}

/* 0x406c10  order_fire(owner, slot)  ghidra FUN_00406c10
 * Queues the shot of one weapon with its start point and direction (in a network game only 0x49c3c0 is called). */
uint32_t f406c10(uint32_t owner, uint32_t slot) {
    uint32_t rec = owner * 0x160cu + slot * 0x24u;
    uint32_t type = M16(0x237ff02 + rec) >> 10;
    uint8_t bVar1, bVar2;
    uint32_t slot9, ev, tk, uVar12, uVar3;
    int32_t iVar13, sVar6, sVar8, sVar4, sSin, lift_word;
    uint16_t uVar7;
    if (M8(0x2378c7c) != 0 && type != 0x58) {
        f49c3c0(owner, slot);
        return 0;
    }
    bVar1 = M8(0x5351b6 + type);
    slot9 = f407660();
    bVar2 = M8(0x535192 + type);
    ev = EV(slot9);
    tk = M32(0x2378c54) + 1;
    M32(ev + 0x00) = tk;
    M8(ev + 0x0f) = (uint8_t)slot;
    M32(ev + 0x08) = EV_SEQ;
    EV_SEQ = EV_SEQ + 1;
    M32(ev + 0x04) = (uint32_t)bVar2 * 0x10 + tk + (uint32_t)bVar1;
    M8(ev + 0x0e) = (uint8_t)owner;
    M8(ev + 0x0c) = 10;
    M8(ev + 0x0d) = 0;
    if (type == 0x34 || type == 0x35) {
        f407680(slot9);
        return 0;
    }
    bVar1 = M8(0x237ff0c + rec);
    sVar6 = (int16_t)f41efb0((int8_t)owner, slot, 0x4fe288);
    uVar7 = (uint16_t)f41efb0((int8_t)owner, slot, 0x4fe284);
    sVar8 = (int16_t)f41efb0((int8_t)owner, slot, 0x4fe280);
    M8(0x2399984 + (uint32_t)((int8_t)M8(0x2378c77)) * 0x144) = 0;
    uVar3 = M16(0x237ff0e + rec);
    iVar13 = (int32_t)type - 0x22;
    uVar12 = (uint32_t)((M8(0x237f486 + owner * 0x160cu) * 0x400 - (((int32_t)((uVar3 & 0x3ff) * 0x5b)) >> 4)) & 0xfff);
    lift_word = (int16_t)(sVar6 + (int16_t)(((int32_t)(int16_t)M16(M32(0x2385498) + uVar12 * 2) *
                                           (int32_t)(int16_t)M16(0x534f3a + (uint32_t)iVar13 * 4)) >> 12));
    sVar6 = (int16_t)M16(M32(0x2385498) + ((uVar12 + 0x400) & 0xfff) * 2);
    sVar4 = (int16_t)M16(0x534f3a + (uint32_t)iVar13 * 4);
    M16(ev + 0x1e) = (uint16_t)uVar12;
    M16(ev + 0x16) = (uint16_t)lift_word;
    M16(ev + 0x18) = uVar7;
    M16(ev + 0x1c) = bVar1;
    M16(ev + 0x14) = (uint16_t)iVar13;
    sSin = sVar6 * sVar4;
    M16(ev + 0x1a) = (uint16_t)(sVar8 + (int16_t)(sSin >> 12));
    M16(ev + 0x20) = (uint16_t)((((uVar3 >> 10) + 5) * 0xb));
    M32(ev + 0x24) = M32(0x23b4324);
    f407680(slot9);
    return 0;
}
/* 0x406730  order_build(owner, type, x, y, extra)  ghidra FUN_00406730
 * Places the order for a building or weapon on a castle place after the limit test. A building with a
 * footprint (type below 0x22) also queues its companion (0x1f or 0x20) by recursion. */
uint32_t f406730(int32_t owner, int32_t type, uint32_t x, uint32_t y, uint32_t extra) {
    uint32_t base = (uint32_t)owner * 0x160cu;
    int32_t iVar6, rows, cols;
    uint32_t slot, ev, dst, tk_unused = 0;
    uint8_t bVar1;
    int16_t sVar2;
    uint32_t uVar11;
    int32_t tk;
    int8_t cVar3;
    (void)tk_unused;
    if (type < 0x1e && type != 0x10 && type != 0x11) {
        if ((int32_t)M8(0x2399978 + (uint32_t)((int8_t)M8(0x2378c77)) * 0x144u) - 2 <=
            (int32_t)M8(0x237f48f + base) + (int32_t)M8(0x237f48e + base)) {
            return 1;
        }
    } else if (type > 0x21 && type != 0x35 &&
               (int32_t)M8(0x237f497 + base) <= (int32_t)M8(0x237f496 + base) + (int32_t)M8(0x237f495 + base)) {
        return 1;
    }
    if (M8(0x2378c7c) != 0 && type != 0x10 && type != 0x35 && M8(0x2378ca0) != 0) {
        f49b8d0((uint32_t)owner, (uint32_t)type, x, y, extra);
        return 0;
    }
    if (type < 0x22) {
        if (type < 0x1e) {
            if (type == 0x11) {
                goto count_weapon;
            }
            if (type != 0x10) {
                M8(0x237f48f + base) = (uint8_t)(M8(0x237f48f + base) + 1);
            }
        }
    } else {
        if (type == 0x35) {
            M8(0x237f4a7 + base) = 1;
            goto queue_order;
        }
        goto count_weapon;
    }
    goto after_count;
count_weapon:
    M8(0x237f496 + base) = (uint8_t)(M8(0x237f496 + base) + 1);
after_count:
    if (type == 0x31 || type == 0x2d || type == 0x32 || type == 0x26) {
        uVar11 = 0x20;
    } else if (type == 0x22 || type == 0x23 || type == 0x24 || type == 0x25) {
        uVar11 = 0x1f;
    } else {
        goto queue_order;
    }
    f406730(owner, (int32_t)uVar11, x, y, extra);
queue_order:
    slot = f407660();
    ev = EV(slot);
    M32(ev + 0x08) = EV_SEQ;
    EV_SEQ = EV_SEQ + 1;
    M8(ev + 0x0e) = (uint8_t)owner | 8;
    M8(ev + 0x0f) = 0xff;
    if (M8(0x2378ca0) != 0 && M8(0x237f498 + base) == 0) {
        M32(0x237f428 + base) = (uint32_t)((int32_t)M32(0x237f428 + base) - (int16_t)M16(0x534f88 + (uint32_t)type * 2));
    }
    iVar6 = (int8_t)M8(0x536480 + (uint32_t)type);
    if (type < 0x22) {
        M8(ev + 0x0c) = 0;
        if (iVar6 > 0) {
            dst = 0x2380404u + base + y + x * 0x18u;
            rows = iVar6;
            do {
                cols = 0;
                do {
                    bVar1 = M8(dst + (uint32_t)cols);
                    if (bVar1 < 0xfe && 0xc < bVar1) {
                        f4136c0((uint32_t)owner, (uint32_t)(bVar1 - 0xd));
                    }
                    M8(dst + (uint32_t)cols - 0x300) = 0xfe;
                    cols++;
                } while (cols < iVar6);
                dst += 0x18;
                rows--;
            } while (rows != 0);
        }
    } else {
        M8(ev + 0x0c) = 1;
        if (type != 0x34 && type != 0x35 && iVar6 > 0) {
            dst = 0x2380404u + base + y + x * 0x18u;
            rows = iVar6;
            do {
                cols = 0;
                do {
                    bVar1 = M8(dst + (uint32_t)cols);
                    if (bVar1 < 0xfe && 0xc < bVar1) {
                        f4136c0((uint32_t)owner, (uint32_t)(bVar1 - 0xd));
                    }
                    M8(dst + (uint32_t)cols) = 0xfe;
                    cols++;
                } while (cols < iVar6);
                dst += 0x18;
                rows--;
            } while (rows != 0);
        }
    }
    M16(ev + 0x1a) = (uint16_t)extra;
    cVar3 = (int8_t)M8(0x2378ca0);
    M16(ev + 0x14) = (uint16_t)type;
    M16(ev + 0x16) = (uint16_t)x;
    M16(ev + 0x18) = (uint16_t)y;
    M16(ev + 0x1c) = (uint16_t)owner;
    tk = (int32_t)M32(0x2378c54);
    if (cVar3 == 0) {
        tk = 0;
        M16(ev + 0x1e) = 0;
        M32(ev + 0x04) = 0;
    } else {
        sVar2 = (int16_t)M16(0x535090 + (uint32_t)type * 2);
        M16(ev + 0x1e) = (uint16_t)(sVar2 * 16);
        tk = tk + 1;
        M32(ev + 0x04) = (uint32_t)(sVar2 * 0x10 + tk);
    }
    M32(ev + 0x00) = (uint32_t)tk;
    f407680(slot);
    return 0;
}

/* 0x406e60  shot_predict(type, power, x, y, z, heading, elevation)  ghidra FUN_00406e60
 * Flies a shot without drawing it until it hits something (record at 0x23b4334), for the aim and the time of flight. */
uint32_t f406e60(int32_t type, int32_t power, int32_t x, int32_t y, int32_t z, uint32_t heading, uint32_t elevation) {
    int16_t sVar1 = (int16_t)power;
    int16_t sVar2;
    int32_t param2 = power;
    uint32_t uVar4, uVar6;
    int32_t iVar5, iVar3;
    uint32_t sin = M32(0x2385498);
    M16(0x23b4334) = (uint16_t)((int16_t)type - 0x22);
    M16(0x23b433a) = (uint16_t)x;
    M16(0x23b433c) = (uint16_t)y;
    M8(0x53be48) = 1;
    M16(0x23b433e) = (uint16_t)z;
    if (type == 0x30) {
        M16(0x23b4338) = M16(0x535670);
        M16(0x23b4336) = (uint16_t)((int16_t)M16(0x5356a4) + sVar1 * 2);
        sVar2 = (int16_t)M16(0x5356d8);
    } else {
        if (type != 0x33) {
            M16(0x23b4338) = M16(0x535610 + (uint32_t)type * 2);
            M16(0x23b4336) = M16(0x535644 + (uint32_t)type * 2);
            param2 = (int16_t)M16(0x535678 + (uint32_t)type * 2) * (int16_t)power;
            goto after_speed;
        }
        M16(0x23b4338) = M16(0x535676);
        M16(0x23b4336) = (uint16_t)(sVar1 * 2 + (int16_t)M16(0x5356aa));
        sVar2 = (int16_t)M16(0x5356de);
    }
    param2 = sVar2;
    M16(0x23b4348) = (uint16_t)(heading & 0xfff);
    M16(0x23b434a) = (uint16_t)(elevation & 0xfff);
    M16(0x23b4346) = (uint16_t)sVar1;
after_speed:
    uVar4 = (elevation & 0xfffu) + 0x400u;
    uVar6 = (heading & 0xfffu) + 0x400u;
    iVar5 = ((int32_t)(int16_t)M16(sin + (uVar4 & 0xfff) * 2) * param2) >> 12;
    M16(0x23b4344) = (uint16_t)((((int32_t)(int16_t)M16(sin + (uVar6 & 0xfff) * 2)) * iVar5) >> 12);
    M16(0x23b4340) = (uint16_t)((((int32_t)(int16_t)M16(sin - 0x800 + uVar6 * 2)) * iVar5) >> 12);
    M16(0x23b4342) = (uint16_t)((-((int32_t)(int16_t)M16(sin - 0x800 + uVar4 * 2) * param2)) >> 12);
    M32(0x23b4358) = 0;
    iVar5 = 0;
    do {
        f4a0090(0x23b4334, M32(0x2378c54) + 1 + (uint32_t)iVar5);
        iVar3 = f4019b0(0x23b4334, 1);
        if (((int16_t)M16(0x23b4334) == 0x11 || (int16_t)M16(0x23b4334) == 0xe) &&
            (int16_t)M16(0x23b4346) == -1) {
            M16(0x23b4340) = (uint16_t)((int16_t)M16(0x23b4340) << 1);
            M16(0x23b4342) = (uint16_t)((int16_t)M16(0x23b4342) << 1);
            M16(0x23b4344) = (uint16_t)((int16_t)M16(0x23b4344) << 1);
            M16(0x23b4334) = 0x18;
            M16(0x23b4338) = M16(0x535684);
            M16(0x23b4336) = M16(0x5356b8);
            M16(0x23b4346) = 0xfffe;
        }
        iVar5++;
    } while (iVar3 == 0);
    M32(0x23b4324) = (uint32_t)iVar5;
    M16(0x23b4352) = (uint16_t)(((int16_t)M16(0x23b434c) + (int16_t)M16(0x23b433a)) / 2);
    M32(0x23b4358) = (uint32_t)iVar3;
    M8(0x53be48) = 0;
    M16(0x23b4354) = (uint16_t)(((int16_t)M16(0x23b434e) + (int16_t)M16(0x23b433c)) / 2);
    M16(0x23b4356) = (uint16_t)(((int16_t)M16(0x23b4350) + (int16_t)M16(0x23b433e)) / 2);
    return 0;
}
