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
uint32_t f4012a0(uint32_t self);
uint64_t f401280(uint32_t self);
int32_t f401080(uint32_t self, uint32_t buf, uint32_t count);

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
void f4018b0(uint32_t cell) {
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
/* 0x4019b0 */ int32_t f4019b0(uint32_t shot, int32_t mode) { (void)shot; (void)mode; TODO_BODY(); return 0; }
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
/* 0x402b40 */ uint32_t f402b40(void) { TODO_BODY(); return 0; }
/* 0x402f30 */ void f402f30(int32_t x, int32_t y, int32_t z, uint32_t type, uint32_t rotation, uint32_t id) { (void)x; (void)y; (void)z; (void)type; (void)rotation; (void)id; TODO_BODY(); }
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
/* 0x403820 */ void f403820(uint32_t id) { (void)id; TODO_BODY(); }
/* 0x4048f0 */ uint32_t f4048f0(void) { TODO_BODY(); return 0; }
/* 0x405670 */ void f405670(int32_t x, int32_t z, int32_t spread, uint32_t kind) { (void)x; (void)z; (void)spread; (void)kind; TODO_BODY(); }
/* 0x405c20 */ void f405c20(uint32_t owner, uint32_t cell, int32_t quiet) { (void)owner; (void)cell; (void)quiet; TODO_BODY(); }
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
