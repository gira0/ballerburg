/* P9.20: C skeleton. Write the bodies; keep the signatures unless the explanation says otherwise.
   Reference: extracted_out/decomp/functions/<address>.c (Ghidra). Original bugs keep their
   code and carry an ORIGINAL BUG comment (docs/original-bugs.md). */
#include "arena.h"
#include "protos.h"
#include <string.h>

/* ---- other modules and library code (prototypes only; library names carry lib_ or are Ghidra names) ---- */
uint32_t f411ef0(void);
int32_t f465d00(void);
void f412630(void);
void f4b8b92(uint32_t dst, uint32_t fmt, ...);
void f47d630(uint32_t a, uint32_t b);
void f49b580(uint32_t slot, uint32_t rec, uint32_t size);
void f473140(uint32_t a, uint32_t b);
int32_t f4b9cf0(uint32_t a, uint32_t b);
void f42d790(uint32_t a, uint32_t b);
uint32_t f42d650(uint32_t i);
void f49a300(void);
void f42ee00(uint32_t n);
void f42ee80(uint32_t n);
void f4e2d63(uint32_t a);
void f4d2e72(uint32_t self, uint32_t str);  /* thiscall, one string argument */
void f4d2e04(uint32_t self);                /* thiscall, destructor */
void f4d2b68(uint32_t p);                   /* free */
uint32_t f4d2b3f(uint32_t n);               /* alloc */
void f4e3194(uint32_t self);                /* thiscall, through a thunk */
void f4e3492(uint32_t self);                /* thiscall */
void f4acf78(uint32_t a);
void f40ce40(uint32_t self);                /* thiscall */
void f40d060(uint32_t self);                /* thiscall */
void f40ce90(uint32_t self);                /* thiscall */
void f4a2130(uint32_t p);
void f4a2250(uint32_t p);
void f4a8f70(uint32_t p);
void f49faf0(uint32_t i);                   /* other P9 module */
uint32_t f4d0315(uint32_t obj, uint32_t fmt, ...);
uint32_t f4b9e20(uint32_t a, uint32_t b);
double f4b9dc0(uint32_t s);
uint64_t f4b8d22(uint32_t s);
int32_t lib_ftol(double v);
void lib_Sleep(uint32_t ms);
void lib_atexit(uint32_t fn);
uint32_t arc_CreateFile(uint32_t arc, uint32_t name);
void arc_ReleaseFile(uint32_t h);
uint32_t arc_FileLength(uint32_t h);
void arc_Read(uint32_t h, uint32_t buf, uint32_t n);

/* ---- helpers ---- */
/* Scratch cell standing for a stack object of the original (CString temporaries). Not a real address. */
#define SCRATCH(k) (0x2680000u + 0x100u * (k))
static void zero_dw(uint32_t a, uint32_t n) {
    uint32_t i;
    for (i = 0; i < n; i++) M32(a + 4 * i) = 0;
}
/* Sends record 'size' bytes at the global pointer 0x221d37c to the other slots (all, when 0x2378c7c == 1). */
static void bcast_rec(uint32_t size) {
    uint32_t i = 1, p = 0x2219bdc;
    if (M32(0x2378c7c) != 1) {
        f49b580(0, M32(0x221d37c), size);
        return;
    }
    do {
        if (M8(p) != 0xff && i != M32(0x221d384)) f49b580(i, M32(0x221d37c), size);
        p += 0x48;
        i++;
    } while (p < 0x2219cb4);
}


/* 0x49d9f0  Ghidra FUN_0049d9f0  reference: functions/0x49d9f0.c */
/* Per-round setup of the 4 player slots and the building table (called once a round starts). The
   random draws go to the other module (f411ef0). Table 0x536544 is byte-wide (byte of 4 two-bit cells). */
void f49d9f0(void) {
    uint32_t r, u, p, k, i, pp;
    int32_t t;
    uint8_t bVar2;
    int8_t cVar9;

    r = f411ef0();
    u = r & 0x80000007u;
    if ((int32_t)u < 0) u = ((u - 1) | 0xfffffff8u) + 1;
    M16(0x239996c) = (uint16_t)((int16_t)u + 0x21);

    r = f411ef0();
    M8(0x2398514) = (uint8_t)((int32_t)r % 0x18);

    k = 0;
    for (p = 0x2219b98; ; ) {
        if (M8(p - 1) == 0xff) M8(p) = 0xff;
        else M8(p) = (uint8_t)((M8(0x536544 + M8(0x2398514)) >> ((k * 2) & 0x1f)) & 3);
        p += 0x48;
        k++;
        if (p >= 0x2219cb8) break;
    }

    for (i = 0; i < 4; i++) {
        M8(0x239992c + i) = 0xff;
        M32(0x2399894 + 4 * i) = 0;
        M8(0x2399882 + i) = 0;
        M32(0x239995c + 4 * i) = 0;
        M32(0x239994c + 4 * i) = 0;
        M32(0x23999a4 + 4 * i) = 0;
        M32(0x23999b4 + 4 * i) = 0;
        M32(0x2399934 + 4 * i) = 0;
        M8(0x2399948 + i) = (uint8_t)i;
        M32(0x2398720 + 0x400 * i) = 0xffffffffu;
    }

    k = 0;
    for (p = 0x2219b99; ; ) {
        int32_t es = (int8_t)M8(p - 1);
        if (es != -1) {
            uint32_t pp2;
            M8(0x2399948 + es) = (uint8_t)(k + 0x0d);
            M8(0x2380a1c + (uint32_t)es * 0x160c) = M8(p);
            f4b8b92(0x237f3e0 + (uint32_t)es * 0x10, 0x519104, p - 0x41);
            cVar9 = (int8_t)M8(p - 2);
            M8(0x2399886 + es) = M8(p - 3);
            if ((uint8_t)cVar9 == 0xfe) M8(0x2399882 + es) = 0;
            else M8(0x2399882 + es) = (uint8_t)(cVar9 + 1);
            if (M8(p - 4) == 0) bVar2 = (uint8_t)(f411ef0() & 3);
            else bVar2 = (uint8_t)(M8(p - 4) - 1);
            M8(0x239988a + es) = bVar2;
            pp = M32(0x52dcb4);
            pp2 = pp;
            M32(0x2399894 + 4 * es) = M32(pp2 + 0x174);
            if (M8(pp2 + 0x14b) == 1) {
                M32(0x23999b4 + 4 * es) |= 0x137c3fffu;
                M32(0x239994c + 4 * es) |= 0x3f81fu;
            }
            if (M8(pp2 + 0x14e) == 1) {
                uint32_t tv;
                M32(0x239995c + 4 * es) = 0x37f;
                M32(0x23999b4 + 4 * es) |= 0x8000000u;
                switch (M8(0x239988a + es)) {
                case 0: tv = M32(0x239995c + 4 * es) | 0x1000; break;
                case 1: tv = M32(0x239995c + 4 * es) | 0x2000; break;
                case 2: tv = M32(0x239995c + 4 * es) | 0x4000; break;
                case 3: tv = M32(0x239995c + 4 * es) | 0x8000; break;
                default: goto dflt1;
                }
                M32(0x239995c + 4 * es) = tv;
            }
        dflt1:
            if (M8(pp2 + 0x151) == 1) {
                M32(0x2399934 + 4 * es) = 0xf166e;
                M32(0x23999b4 + 4 * es) |= 0x4000000u;
            }
            if (M8(pp2 + 0x153) == 1) {
                M32(0x2399934 + 4 * es) |= 0x101;
                M32(0x239994c + 4 * es) |= 0x40600;
            }
            if (M8(pp2 + 0x155) == 1) {
                uint32_t tv;
                switch (M8(0x239988a + es)) {
                case 0: tv = M32(0x2399934 + 4 * es) | 0x2000; break;
                case 1: tv = M32(0x2399934 + 4 * es) | 0x800; break;
                case 2: tv = M32(0x2399934 + 4 * es) | 0x4000; break;
                case 3: tv = M32(0x2399934 + 4 * es) | 0x8000; break;
                default: goto dflt2;
                }
                M32(0x2399934 + 4 * es) = tv;
            }
        dflt2:
            if (M8(pp2 + 0x157) == 1) {
                M32(0x2399934 + 4 * es) |= 0x10;
                M32(0x239994c + 4 * es) |= 0x80000u;
            }
            if (M8(pp2 + 0x14b) == 0) {
                M32(0x23999b4 + 4 * es) = 0;
                M32(0x239994c + 4 * es) = 0;
            }
            M8(0x2399979) = M8(pp2 + 0x16c);
            t = f465d00();
            if (t == 3) {
                r = f411ef0();
                cVar9 = (int8_t)(((int32_t)r % 5) - 0x1a);
            } else if (t == 2) {
                r = f411ef0();
                cVar9 = (int8_t)(((int32_t)r % 5) - 0x24);
            } else {
                if (t == 1) {
                    r = f411ef0();
                    M8(0x239992c + es) = (uint8_t)(((int32_t)r % 5) - 0x2e);
                    M32(0x23999a4 + 4 * es) = 0x70408;
                    M32(0x239994c + 4 * es) = (M32(0x239994c + 4 * es) & 0xfcffau) | 0x2004;
                    goto next1;
                }
                r = f411ef0();
                cVar9 = (int8_t)(((int32_t)r % 5) - 0x38);
            }
            M8(0x239992c + es) = (uint8_t)cVar9;
        }
    next1:
        k++;
        p += 0x48;
        if (p > 0x2219cb8) break;
    }

    /* tail: values from the setup block of the game state at 0x52dcb4 */
    pp = M32(0x52dcb4);
    if (M32(pp + 0xac) == 0) f412630();
    else M8(0x2399880) = M8(0x534efb + M32(pp + 0xac));
    M8(0x2399970) = M8(pp + 0x170);
    M8(0x2399971) = M8(pp + 0x17c);
    M8(0x2399975) = (M8(pp + 0x148) != 1) ? 2 : 0;
    M8(0x2399976) = (M8(pp + 0x14a) == 1);
    M8(0x2399977) = (M8(pp + 0x14c) != 1);
    M8(0x239997c) = M8(pp + 0x180);
    M8(0x239997d) = M8(pp + 0x180);
    M8(0x239997e) = M8(pp + 0x180);
    if (M8(pp + 0x14b) == 0) {
        M8(0x239997c) = 0;
        M8(0x239997d) = 0;
    }
    if (M8(pp + 0x149) == 0 && f465d00() != 0) M8(0x239997e) = 0;
    M8(0x2399984) = M8(pp + 0x178);
    M8(0x2399980) = (uint8_t)(M8(pp + 0x178) * 6);
    M8(0x2399981) = (uint8_t)(M8(pp + 0x178) * 6);
    M8(0x2399982) = (uint8_t)(M8(pp + 0x178) * 6);
    M8(0x2399983) = (uint8_t)(M8(pp + 0x178) * 6);
}

/* 0x49ded0  Ghidra FUN_0049ded0  reference: functions/0x49ded0.c */
void f49ded0(uint32_t param_1) {
    M8(M32(0x221d37c) + 8) = 7;
    M32(M32(0x221d37c) + 0xc) = param_1;
    bcast_rec(0x10);
}

/* 0x49df40  Ghidra FUN_0049df40  reference: functions/0x49df40.c */
/* Copies the string at param_1 (at most 0xff bytes incl. the 0 terminator) into the record at the
   global pointer 0x221d37c, sets its header, and sends the record to the other players' slots. */
void f49df40(uint32_t param_1) {
    uint32_t dst, src, n, c;
    f47d630(M32(0x221d384), param_1);
    M8(M32(0x221d37c) + 8) = 0x18;
    dst = M32(0x221d37c) + 0x10;
    src = param_1;
    n = 0;
    for (;;) {
        M8(dst) = M8(src);
        dst++;
        n++;
        if (n > 0xfe) {
            M8(dst) = 0;
            break;
        }
        c = M8(src);
        src++;
        if (c == 0) break;
    }
    M8(M32(0x221d37c) + 0xd) = (uint8_t)n;
    M8(M32(0x221d37c) + 0xc) = M8(0x221d384);
    if (M32(0x2378c7c) != 1) {
        f49b580(0, M32(0x221d37c), n + 0x10);
        return;
    }
    {
        uint32_t p = 0x2219bdc, i = 1;
        do {
            if (M8(p) != 0xff && i != M32(0x221d384))
                f49b580(i, M32(0x221d37c), n + 0x10);
            p += 0x48;
            i++;
        } while (p < 0x2219cb4);
    }
}

/* 0x49dff0  Ghidra FUN_0049dff0  reference: functions/0x49dff0.c */
void f49dff0(void) {
    if (M32(0x21e7154) == 1) {
        f473140(0x2399d41 + (uint32_t)(int32_t)(int8_t)M8(0x2399d40) * 0x10, 0x2219b58);
        f473140(M32(0x535e2c), 0x2219ba0);
        f473140(M32(0x535e2c), 0x2219be8);
        f473140(M32(0x535e2c), 0x2219c30);
    }
    M32(0x2219b84) = 1;
    M8(0x2219b97) = 0xfe;
}

/* 0x49e060  Ghidra FUN_0049e060  reference: functions/0x49e060.c */
void f49e060(void) {
    M8(M32(0x221d37c) + 8) = 6;
    bcast_rec(0xc);
}

/* 0x49e0d0  Ghidra FUN_0049e0d0  reference: functions/0x49e0d0.c */
void f49e0d0(void) {
    M8(M32(0x221d37c) + 8) = 0x19;
    bcast_rec(0xc);
}

/* 0x49e120  Ghidra FUN_0049e120  reference: functions/0x49e120.c */
/* Picks the player slot whose name equals "Player" (0x52f068) or, if none, copies that name into the
   slot at 0x2399de1 and sets the start values of the new player. */
void f49e120(void) {
    uint32_t i, p, k;
    i = 0;
    p = 0x2399d41;
    do {
        if (M8(0x2399dfc + i) != 0xff) {
            if (f4b9cf0(p, 0x52f068) == 0) {
                if (i != 0xffffffffu) {
                    M8(0x2399d40) = (uint8_t)i;
                    return;
                }
                break;
            }
        }
        p += 0x10;
        i++;
    } while (p < 0x2399de1);
    k = 0;
    do {
        uint32_t s = 0x52f068 + k;
        M8(0x2399de1 + k) = M8(s);
        k++;
    } while (M8(0x52f068 + k - 1) != 0);
    M8(0x2399d40) = 10;
    M32(0x2399e3c) = 0;
    M8(0x2399dfb) = (uint8_t)((f411ef0() & 3) << 4);
    M32(0x239a3e8) = 0;
    M8(0x2399e06) = (uint8_t)(f411ef0() & 0xf);
    for (k = 0; k < 0x20; k++) M32(0x239a340 + 4 * k) = 35999;
}

/* 0x49e1c0  Ghidra FUN_0049e1c0  reference: functions/0x49e1c0.c */
/* Builds the 0x48-byte status record of the local player at the global pointer 0x221d37c (fields from the
   per-player block, stride 0x160c), sends it to the slots and waits (Sleep 200 ms) until the game flag is set. */
void f49e1c0(void) {
    uint32_t base, rec, cur;
    M32(0x221d3b8) = 0;
    base = M32(0x221d37c);
    rec = base + 0xc;
    M8(base + 8) = 0x1c;
    f42d790(0x2219b58 + M32(0x221d384) * 0x48, rec);
    cur = M32(0x2378c6c);
    M32(base + 0x1c) = M32(0x23809f0 + cur * 0x160c);
    M32(base + 0x20) = M32(0x23809f8 + cur * 0x160c);
    M32(base + 0x24) = M32(0x23809fc + cur * 0x160c);
    M32(base + 0x28) = M32(0x2380a00 + cur * 0x160c);
    M32(base + 0x2c) = M32(0x2380a04 + cur * 0x160c);
    M32(base + 0x30) = M32(0x2380a08 + cur * 0x160c);
    M32(base + 0x34) = M32(0x237f420 + cur * 0x160c);
    M32(base + 0x38) = f42d650(M32(0x2378c6c));
    M32(base + 0x3c) = M32(0x2380a0c + cur * 0x160c);
    M16(base + 0x40) = M16(0x23809ea + cur * 0x160c);
    M16(base + 0x42) = M16(0x23809ec + cur * 0x160c);
    M16(base + 0x44) = M16(0x237f4a8 + cur * 0x160c);
    M16(base + 0x46) = M16(0x23809ee + cur * 0x160c);
    f49b580(0, M32(0x221d37c), 0x48);
    do {
        lib_Sleep(200);
        f49a300();
        if (M32(0x221d3b8) != 0) return;
    } while (M32(0x221d38c) == 0);
}

/* 0x49e3d0  Ghidra FUN_0049e3d0  reference: functions/0x49e3d0.c */
/* Waits until every active slot has its flag set (polls with Sleep), then snapshots the player's
   records at 0x23809f8 into the record at the global pointer 0x221d37c and sends it to the slots. */
void f49e3d0(void) {
    uint32_t p, i, ok, base, q, nx, cur, tv;
    do {
        lib_Sleep(10);
        f49a300();
        ok = 1;
        p = 0x2219bd8;
        i = 1;
        do {
            if ((int8_t)M8(p + 4) != -1 && i != M32(0x221d384) && M32(p) == 0) ok = 0;
            p += 0x48;
            i++;
        } while (p < 0x2219cb0);
    } while (!ok);
    cur = M32(0x2378c6c);
    tv = f42d650(cur);
    base = M32(0x221d37c);
    M32(0x2380a10 + cur * 0x160c) = tv;
    M8(base + 8) = 0x1d;
    q = base + 0x20;
    p = 0x23809f8;
    do {
        nx = p + 0x160c;
        M32(q - 4) = M32(p - 8);
        M32(q) = M32(p);
        M32(q + 4) = M32(p + 4);
        M32(q + 8) = M32(p + 8);
        M32(q + 0xc) = M32(p + 0xc);
        M32(q + 0x10) = M32(p + 0x10);
        M32(q + 0x14) = M32(p - 0x15d8);
        M32(q + 0x18) = M32(p + 0x18);
        M32(q + 0x1c) = M32(p + 0x14);
        M16(q + 0x20) = M16(p - 0xe);
        M16(q + 0x22) = M16(p - 0xc);
        M16(q + 0x24) = M16(p - 0x1550);
        M16(q + 0x26) = M16(p - 0xa);
        q += 0x3c;
        p = nx;
    } while (nx < 0x2386228);
    i = 1;
    p = 0x2219bdc;
    do {
        if (M8(p) != 0xff && i != M32(0x221d384))
            f49b580(i, base, 0xfc);
        p += 0x48;
        i++;
    } while (p < 0x2219cb4);
}

/* 0x49e520  Ghidra FUN_0049e520  reference: functions/0x49e520.c */
void f49e520(void) {
    uint32_t i = 0, p = 0x2380a10;
    do {
        M32(p) = f42d650(i);
        p += 0x160c;
        i++;
    } while (p < 0x2386240);
}

/* std::string of the MSVC build (MFC): object s with data pointer at +4, length at +8, capacity at +0xc; the
   helpers are the P9.12 functions 0x47e6c0 (tidy), 0x47e4c0 (grow), 0x47e4a0 (set length). */
static void text_append(uint32_t s, uint32_t src) {
    extern uint32_t f47e4c0(uint32_t self, uint32_t n, int8_t flag);
    extern void f47e4a0(uint32_t self, uint32_t n), f4cbb10(void);
    uint32_t n = (uint32_t)strlen((const char *)arena + src), len = M32(s + 8);
    if (0xffffffffu - len <= n) f4cbb10();
    if (n != 0 && f47e4c0(s, len + n, 0) != 0) {
        memcpy(arena + M32(s + 4) + len, arena + src, n);
        f47e4a0(s, len + n);
    }
}

/* 0x49e550  Ghidra FUN_0049e550: build the description of the current game settings (one line per player, the
   map name, the Schnelltransfer line) in a std::string and hand its text to 0x42ec40.  The string object and the
   256 byte format buffer are on the stack in the original; here they are the scratch addresses STR and BUF. */
void f49e550(void) {
    extern uint32_t f47e4c0(uint32_t self, uint32_t n, int8_t flag);
    extern void f47e6c0(uint32_t self, int8_t flag), f42ec40(uint32_t text);
    const uint32_t STR = 0x26ff800, BUF = 0x26ff900;
    uint32_t i, p, n, d;

    f47e6c0(STR, 0);
    n = (uint32_t)strlen((const char *)arena + 0x52f320);
    if (f47e4c0(STR, n, 1) != 0) {
        memcpy(arena + M32(STR + 4), arena + 0x52f320, n);
        M32(STR + 8) = n;
        M8(M32(STR + 4) + n) = 0;
    }
    for (i = 1, p = 0x2219b97; i - 1 < 4; i++, p += 0x48) {
        uint8_t c = M8(p);
        if (c == 0xfe)
            f4b8b92(BUF, 0x52f2c0, i, p - 0x3f);
        else if ((int8_t)c >= 0)
            f4b8b92(BUF, 0x52f2ec, i, (int32_t)(int8_t)c + 1);
        else if (c == 0xff && M8(p - 1) == 0xff)
            f4b8b92(BUF, 0x52f2c0, i, M32(0x535ee8));
        else
            f4b8b92(BUF, 0x52f2c0, i, M32(0x535e2c));
        text_append(STR, BUF);
    }
    f4b8b92(BUF, 0x52f294, M32(0x535e18 + M32(M32(0x52dcb4) + 0x10) * 4));
    text_append(STR, BUF);
    f4b8b92(BUF, M32(0x221d394) == 1 ? 0x52f26c : 0x52f23c);
    text_append(STR, BUF);

    d = M32(STR + 4);
    f42ec40(d != 0 ? d : 0x4ededc);
    d = M32(STR + 4);
    if (d != 0) {
        uint8_t c = M8(d - 1);
        if (c == 0 || c == 0xff) f4d2b68(d - 1);
        else M8(d - 1) = (uint8_t)(c - 1);
    }
}


/* 0x49e880  Ghidra FUN_0049e880  reference: functions/0x49e880.c */
/* Counts the 4 slots: the first count is 4 minus the slots whose last two flags are both 0xff. */
void f49e880(void) {
    uint32_t p, active = 0, n = 4;
    p = 0x2219b97;
    do {
        if (M8(p) == 0xff) {
            if (M8(p - 1) == 0xff) n--;
        } else {
            active++;
        }
        p += 0x48;
    } while (p < 0x2219cb7);
    f42ee00(n);
    f42ee80(active);
}

/* 0x49e8c0  Ghidra FUN_0049e8c0  reference: functions/0x49e8c0.c */
void f49e8c0(void) {
    uint32_t p, n = 0;
    p = 0x2219b97;
    do {
        if (M8(p) != 0xff) n++;
        p += 0x48;
    } while (p < 0x2219cb7);
    f42ee00(n);
    f42ee80(n);
}

/* 0x49e8f0  Ghidra FUN_0049e8f0  reference: functions/0x49e8f0.c */
/* True when at most twice as many active slots (dword flag 1 at +0x48 steps) as open-brace markers are counted. */
bool f49e8f0(void) {
    uint32_t p;
    int32_t n = 1, m = 1;
    p = 0x2219be5;
    do {
        if (MI32(p - 0x19) == 1) {
            n++;
            if (M8(p) == 0x7b) m++;
        }
        p += 0x48;
    } while (p < 0x2219cbd);
    return n <= m * 2;
}

/* 0x49e970  Ghidra FUN_0049e970  reference: functions/0x49e970.c */
/* Thiscall: the object 0x22228d0 is the first argument. */
void f49e970(void) {
    f4d2e72(0x22228d0, 0x518f4c);
}

/* 0x49e980  Ghidra FUN_0049e980  reference: functions/0x49e980.c */
/* Registers the destructor stub 0x49e990 with atexit. */
void f49e980(void) {
    lib_atexit(0x49e990);
}

/* 0x49e9a0  Ghidra FUN_0049e9a0  reference: functions/0x49e9a0.c */
/* Clears the working tables of the round: five blocks of 0x11f dwords, two of 0x22 dwords and one of 0x11f. */
void f49e9a0(void) {
    zero_dw(0x221d950, 0x11f);
    zero_dw(0x221ddd0, 0x11f);
    zero_dw(0x221e250, 0x11f);
    zero_dw(0x221e6d0, 0x11f);
    zero_dw(0x221eb50, 0x11f);
    zero_dw(0x221d840, 0x22);
    zero_dw(0x221d8c8, 0x22);
    zero_dw(0x221d3c0, 0x11f);
}

/* 0x49ea10  Ghidra FUN_0049ea10  reference: functions/0x49ea10.c */
/* Clears the per-slot tables of each of the DAT_00534e80 blocks (stride 0x390 dwords). */
void f49ea10(void) {
    int32_t n = MI32(0x534e80);
    uint32_t p, q, r;
    if (n <= 0) return;
    p = 0x221f2f0;
    do {
        zero_dw(p - 800, 200);
        zero_dw(p, 200);
        zero_dw(p + 800, 200);
        zero_dw(p + 1600, 200);
        zero_dw(p + 0x9d8, 0x1e);
        zero_dw(p + 2400, 0x1e);
        q = p + 0xab8;
        for (r = 0; r < 13; r++) {
            M32(q - 0x68) = 0;
            M32(q) = 0;
            M32(q + 0x34) = 0;
            q += 4;
        }
        zero_dw(p + 0xa84, 13);
        p += 0xe40;
        n--;
    } while (n != 0);
}

/* 0x49eab0  Ghidra FUN_0049eab0  reference: functions/0x49eab0.c */
/* Tears down the records of every slot block (see f49ec50 for the chained lists). */
void f49eab0(void) {
    uint32_t b, p, q, n, k, x, y, z, w, i1;
    uint32_t blk = 0;
    if (MI32(0x534e80) <= 0) return;
    b = 0x221fc50;
    do {
        p = b - 600 * 4;
        k = 200;
        do {
            x = M32(p - 800);
            if (x != 0) {
                i1 = M32(x + 0x18);
                if (i1 != 0) f49ec50(i1);
                f4a2130(x);
            }
            y = M32(p);
            if (y != 0) {
                i1 = M32(y + 0x18);
                if (i1 != 0) f49ec50(i1);
                f4a2250(y);
                f4a2130(y);
                M32(p) = 0;
            }
            z = M32(p + 1600);
            if (z != 0) {
                f4a2250(z);
                f4a2130(z);
                M32(p + 1600) = 0;
            }
            w = M32(p + 800);
            if (w != 0) f4a2130(w);
            p += 4;
            k--;
        } while (k != 0);
        k = 0x1e;
        q = b;
        do {
            if (M32(q + 0x78) != 0) {
                f4a2250(M32(q + 0x78));
                f4a2130(M32(q + 0x78));
                M32(q + 0x78) = 0;
            }
            if (M32(q) != 0) {
                f4a2250(M32(q));
                f4a2130(M32(q));
                M32(q) = 0;
            }
            q += 4;
            k--;
        } while (k != 0);
        q = b + 0xf0;
        k = 13;
        do {
            if (M32(q) != 0) {
                i1 = M32(M32(q) + 0x18);
                if (i1 != 0) f49ec50(i1);
                f4a2250(M32(q));
                f4a2130(M32(q));
                if (M32(q + 0x68) != 0) {
                    f4a8f70(M32(q + 0x68));
                    M32(q + 0x68) = 0;
                }
            }
            if (M32(q + 0x34) != 0) {
                i1 = M32(M32(q + 0x34) + 0x18);
                if (i1 != 0) f49ec50(i1);
                f4a2250(M32(q + 0x34));
                f4a2130(M32(q + 0x34));
            }
            q += 4;
            k--;
        } while (k != 0);
        blk++;
        b += 0xe40;
    } while (blk < (uint32_t)MI32(0x534e80));
}

/* 0x49ec50  Ghidra FUN_0049ec50  reference: functions/0x49ec50.c */
/* Frees a record and its chain (the link at +0x10); the child list at +0x18 is freed first. */
void f49ec50(uint32_t param_1) {
    uint32_t nxt;
    do {
        if (M32(param_1 + 0x18) != 0) f49ec50(M32(param_1 + 0x18));
        nxt = M32(param_1 + 0x10);
        f4a2250(param_1);
        f4a2130(param_1);
        param_1 = nxt;
    } while (nxt != 0);
}

/* 0x49ed10  Ghidra FUN_0049ed10  reference: functions/0x49ed10.c */
/* Thiscall: the object 0x2222998 is the first argument. */
void f49ed10(void) {
    f4d2e72(0x2222998, 0x518f4c);
}

/* 0x49ed20  Ghidra FUN_0049ed20  reference: functions/0x49ed20.c */
/* Registers the destructor stub 0x49ed30 with atexit. */
void f49ed20(void) {
    lib_atexit(0x49ed30);
}

/* 0x49ed50  Ghidra FUN_0049ed50  reference: functions/0x49ed50.c */
/* Thiscall: sets the vtable pointer of the object (self, passed in ECX) to 0x4ee0e8 and returns it. Ghidra
   showed void with an implicit ECX; the asm returns the object in EAX (mov eax,esi). */
uint32_t f49ed50(uint32_t self) {
    f4e2d63(0);
    M32(self) = 0x4ee0e8;
    return self;
}

/* 0x49ed70  Ghidra FUN_0049ed70  reference: functions/0x49ed70.c */
/* Thiscall with one stack argument (ret 4): the object is in ECX, the byte flag on the stack.
   Ghidra showed the flag only; the asm (mov esi,ecx ... ret 0x4) settles the convention. */
uint32_t f49ed70(uint32_t self, uint8_t param_1) {
    f4e3194(self);
    if ((param_1 & 1) != 0) f4d2b68(self);
    return self;
}

/* 0x49edb0  Ghidra FUN_0049edb0  reference: functions/0x49edb0.c */
/* Tail jump: the object at 0x22228d8 is set up by f49ed50. */
void f49edb0(void) {
    f49ed50(0x22228d8);
}

/* 0x49edc0  Ghidra FUN_0049edc0  reference: functions/0x49edc0.c */
/* Registers the destructor stub 0x49edd0 with atexit. */
void f49edc0(void) {
    lib_atexit(0x49edd0);
}

/* 0x49ede0  Ghidra FUN_0049ede0  reference: functions/0x49ede0.c */
/* Thiscall (object in ECX, kept in ESI). Wraps f49ee60 in an exception frame. The original stores the address of
   its 72-byte stack buffer into the object (+0x1c) and clears it through f40ce40/f40d060/f40ce90. The stack
   address cannot be reproduced in the arena model: the buffer is a scratch cell here, so this body is L1 only.
   The SEH frame itself (fs:[0] chain) is compiler plumbing and is not modelled. */
uint32_t f49ede0(uint32_t self) {
    uint32_t buf = SCRATCH(1);
    f4acf78(0);
    f4e3492(self);
    f49ee60();
    f40ce40(buf);
    M32(self + 0x1c) = buf;
    f40d060(buf);
    f40ce90(buf);
    return 0;
}

/* 0x49ee60  Ghidra FUN_0049ee60: read the command line 0x2222948 word by word.
     word 0x52fccc (8 bytes compared)  -> 0x221d364 = 1
     word 0x52fcc4 + address a.b.c.d   -> 0x221d364 = 2, address in 0x52e0bc (0 in 0x221d364 when a part is bad)
     word 0x52fcbc + number            -> port 0x52e0ba
     word 0x52fcb4 + name + quote      -> player name 0x52f068 (15 characters; the name may hold spaces)
     word 0x52fca8 + text + quote      -> 0x221d36c
   rest and word are the two CString locals (4 byte MFC strings, data pointer; length at data-8). The MFC
   calls: 0x4d2f8d assign a C string, 0x4d2f3d assign, 0x4cfe9f Left, 0x4cfe23 Right, 0x4d3325 Find,
   0x4d3207 / 0x4d321c append a character / a string, 0x4d3234 GetBuffer, 0x4d3283 ReleaseBuffer,
   0x4d2e04 destructor. */
extern void f4d2f8d(uint32_t s, uint32_t text), f4d2f3d(uint32_t s, uint32_t from), f4d3207(uint32_t s, uint32_t c),
    f4d321c(uint32_t s, uint32_t from), f4d3283(uint32_t s, int32_t n);
extern uint32_t f4cfe9f(uint32_t s, uint32_t out, int32_t n), f4cfe23(uint32_t s, uint32_t out, int32_t n);
#define CS_REST 0x26ffa00u              /* the two CString locals and the temporary (stack in the original) */
#define CS_WORD 0x26ffa04u
#define CS_TMP 0x26ffa08u
#define CS_LEN(obj) MI32(M32(obj) - 8)

/* s = s.Right(n) / to = from.Left(n), with the temporary of the original */
static void cs_right(uint32_t to, uint32_t from, int32_t n) {
    f4d2f3d(to, f4cfe23(from, CS_TMP, n));
    f4d2e04(CS_TMP);
}
static int cs_starts(uint32_t word, int32_t n, uint32_t with) {
    int same = memcmp(arena + M32(f4cfe9f(word, CS_TMP, n)), arena + with, (size_t)n + 1) == 0;
    f4d2e04(CS_TMP);
    return same;
}
/* copy at most 15 of the first count characters of the word to dst and terminate it */
static void cs_store(uint32_t word, int32_t count, uint32_t dst) {
    extern uint32_t f4d3234(uint32_t s, int32_t n);
    uint32_t src = f4d3234(word, 0xf);
    int32_t done = 0;
    while (count > 0) {
        count--;
        if (++done > 0xf) break;
        M8(dst++) = M8(src++);
    }
    M8(dst) = 0;
    f4d3283(word, -1);
}

void f49ee60(void) {
    extern int32_t f4d3325(uint32_t s, uint32_t c);
    const uint32_t word = CS_WORD, rest = CS_REST, tmp = CS_TMP;
    uint32_t ip = 0;
    int32_t i, k, v;

    M32(rest) = M32(0x53736c);
    M32(word) = M32(0x53736c);
    M32(0x221d364) = 0;
    M16(0x52e0b8) = 0x1311;
    M16(0x52e0ba) = 0x1310;
    M32(0x52e0bc) = 0xffffffff;
    f4d2f8d(rest, M32(0x2222948));
    while (CS_LEN(rest) != 0) {
        i = f4d3325(rest, 0x20);
        if (i != -1) {
            f4d2f3d(word, f4cfe9f(rest, tmp, i));
            f4d2e04(tmp);
            cs_right(rest, rest, CS_LEN(rest) - i - 1);
        } else {
            f4d2f3d(word, f4cfe9f(rest, tmp, CS_LEN(rest)));
            f4d2e04(tmp);
            cs_right(rest, rest, 0);
        }
        if (cs_starts(word, 7, 0x52fccc)) {
            M32(0x221d364) = 1;
        } else if (cs_starts(word, 4, 0x52fcc4)) {
            cs_right(word, word, CS_LEN(word) - 4);
            M32(0x221d364) = 2;
            for (k = 0; k < 4; k++) {
                i = k == 3 ? CS_LEN(word) : f4d3325(word, 0x2e);
                if (i == -1) {
                    M32(0x221d364) = 0;
                    continue;
                }
                v = (int32_t)f4b8d22(M32(f4cfe9f(word, tmp, i)));
                f4d2e04(tmp);
                cs_right(word, word, CS_LEN(word) - i - 1);
                if (v < 0 || v > 0xff)
                    M32(0x221d364) = 0;
                else
                    ip |= (uint32_t)v << ((k * 8) & 0x1f);
            }
            M32(0x52e0bc) = ip;
        } else if (cs_starts(word, 6, 0x52fcbc)) {
            cs_right(word, word, CS_LEN(word) - 6);
            v = (int32_t)f4b8d22(M32(f4cfe9f(word, tmp, CS_LEN(word))));
            f4d2e04(tmp);
            if (v < 0 || v > 0xffff)
                M32(0x221d364) = 0;
            else
                M16(0x52e0ba) = (uint16_t)v;
        } else if (cs_starts(word, 7, 0x52fcb4)) {
            cs_right(word, word, CS_LEN(word) - 7);
            if (f4d3325(word, 0x22) != -1) {
                cs_store(word, CS_LEN(word) - 1, 0x52f068);
            } else if ((i = f4d3325(rest, 0x22)) == -1) {
                M8(0x52f068) = 0;
            } else {
                f4d3207(word, 0x20);
                f4d321c(word, f4cfe9f(rest, tmp, i));
                f4d2e04(tmp);
                cs_right(rest, rest, CS_LEN(rest) - i - 1);
                f4d3325(word, 0x22);
                cs_store(word, CS_LEN(word) + 1, 0x52f068);
            }
        } else if (cs_starts(word, 0xb, 0x52fca8)) {
            cs_right(word, word, CS_LEN(word) - 0xb);
            if (f4d3325(word, 0x22) == -1)
                M8(0x52f068) = 0;   /* ORIGINAL BUG: a missing quote here clears the player name */
            else
                cs_store(word, CS_LEN(word) - 1, 0x221d36c);
        }
    }
    f4d2e04(word);
    f4d2e04(rest);
}
#undef CS_LEN
#undef CS_REST
#undef CS_WORD
#undef CS_TMP


/* 0x49f4a0  Ghidra FUN_0049f4a0  reference: functions/0x49f4a0.c */
/* Thiscall: the object 0x222b250 is the first argument. */
void f49f4a0(void) {
    f4d2e72(0x222b250, 0x518f4c);
}

/* 0x49f4b0  Ghidra FUN_0049f4b0  reference: functions/0x49f4b0.c */
/* Registers the destructor stub 0x49f4c0 with atexit. */
void f49f4b0(void) {
    lib_atexit(0x49f4c0);
}

/* 0x49f4d0  Ghidra FUN_0049f4d0  reference: functions/0x49f4d0.c */
/* Line reader on the text at 0x22277d8: sets 0x22277d4 to the start of the line and writes 0 over the
   line break (CR or LF) and any further break characters, advancing 0x22277d8 past them. */
void f49f4d0(void) {
    uint32_t q;
    uint8_t c;
    M32(0x22277d4) = M32(0x22277d8);
    q = M32(0x22277d8);
    c = M8(q);
    while (c != 0) {
        if (c == 0x0a) goto skip;
        if (c == 0x0d) break;
        q++;
        M32(0x22277d8) = q;
        c = M8(q);
    }
    for (;;) {
        q = M32(0x22277d8);
        c = M8(q);
        if (c != 0x0a && c != 0x0d) return;
    skip:
        q = M32(0x22277d8);
        M8(q) = 0;
        M32(0x22277d8) = M32(0x22277d8) + 1;
    }
}

/* 0x49f520  Ghidra FUN_0049f520  reference: functions/0x49f520.c */
/* Token splitter on the text at 0x22277d4: the token starts at 0x22277d0; each space run becomes one 0 byte. */
void f49f520(void) {
    uint32_t q;
    uint8_t c;
    M32(0x22277d0) = M32(0x22277d4);
    q = M32(0x22277d4);
    c = M8(q);
    while (c != 0) {
        if (c == 0x20) goto sp;
        q++;
        M32(0x22277d4) = q;
        c = M8(q);
    }
    if (M8(q) != 0x20) return;
    for (;;) {
    sp:
        q = M32(0x22277d4);
        M8(q) = 0;
        M32(0x22277d4) = q + 1;
        if (M8(q + 1) != 0x20) return;
    }
}

/* 0x49f560  Ghidra FUN_0049f560  reference: functions/0x49f560.c */
/* Loads the particle definitions: for each file group (name pattern 0x530108, then the numbered files of
   0x5300f0) it counts the entries, allocates the table at 0x222b254 and reads every entry's 6-float
   records (24 bytes each). CString temporaries of the original are modelled as scratch cells; the
   archive calls are other modules. The count after each entry is read from EDX of the previous call in the
   original (Ghidra extraout_EDX): kept as the high dword of f4b8d22, unverified (see notes). */
void f49f560(void) {
    uint32_t obj = SCRATCH(0), name;
    uint32_t iVar6 = 0, iVar2, iVar3, iVar5, iVar4;
    uint32_t tbl, pf, buf, ppiv, uVar4, cnt, edxv;
    uint32_t iStack_8, iStack_4, piStack_c;
    uint32_t piVar8;
    uint8_t uVar1;
    double fVar9;

    name = M32(0x53736c);
    tbl = f4d2b3f(0xc0000);
    M32(0x222b254) = tbl;
    M32(0x222b258) = 0;
    M32(0x222b25c) = tbl;
    for (;;) {
        name = f4d0315(obj, 0x530108, M32(0x222b258) + 1);
        iVar2 = arc_CreateFile(M32(0x2191e50), name);
        if (iVar2 == 0) break;
        M32(0x222b258) = M32(0x222b258) + 1;
        arc_ReleaseFile(iVar2);
        M32(tbl - 4 + M32(0x222b258) * 8) = 1;
        for (;;) {
            name = f4d0315(obj, 0x5300f0, M32(0x222b258), M32(tbl - 4 + M32(0x222b258) * 8) + 1);
            iVar2 = arc_CreateFile(M32(0x2191e50), name);
            if (iVar2 == 0) break;
            piVar8 = tbl - 4 + M32(0x222b258) * 8;
            M32(piVar8) = M32(piVar8) + 1;
            arc_ReleaseFile(iVar2);
        }
        iVar6 += M32(tbl - 4 + M32(0x222b258) * 8);
    }
    piVar8 = tbl + M32(0x222b258) * 8;
    pf = piVar8 + iVar6 * 8;
    piStack_c = piVar8;
    buf = f4d2b3f(0x10000);
    iStack_8 = 0;
    if ((int32_t)M32(0x222b258) > 0) {
        do {
            M32(tbl + iStack_8 * 8) = piVar8;
            iVar6 = 0;
            iVar2 = iStack_8;
            if ((int32_t)M32(tbl + 4 + iStack_8 * 8) > 0) {
                do {
                    iVar6++;
                    M32(0x22277d8) = buf;
                    iStack_4 = iVar6;
                    f4d0315(obj, 0x5300f0, iVar2 + 1, iVar6);
                    iVar3 = arc_CreateFile(M32(0x2191e50), name);
                    if (iVar3 != 0) {
                        uVar4 = arc_FileLength(iVar3);
                        arc_Read(iVar3, buf, uVar4);
                        M32(0x22277d8) = buf;
                        do {
                            f49f4d0();
                            iVar5 = f4b9e20(M32(0x22277d4), 0x5300d8);
                        } while (iVar5 != M32(0x22277d4));
                        f49f520();
                        f49f520();
                        edxv = (uint32_t)(f4b8d22(M32(0x22277d0)) >> 32);
                        f49f4d0();
                        M32(piStack_c) = pf;
                        M32(piStack_c + 4) = edxv;
                        piStack_c += 8;
                        if ((int32_t)edxv > 0) {
                            iVar4 = edxv;
                            do {
                                f49f4d0();
                                f49f520();
                                fVar9 = f4b9dc0(M32(0x22277d0));
                                MF(pf) = (float)fVar9;
                                f49f520();
                                fVar9 = f4b9dc0(M32(0x22277d0));
                                MF(pf + 4) = (float)fVar9;
                                f49f520();
                                fVar9 = f4b9dc0(M32(0x22277d0));
                                MF(pf + 8) = (float)fVar9;
                                f49f520();
                                fVar9 = f4b9dc0(M32(0x22277d0));
                                MF(pf + 0xc) = (float)fVar9;
                                f49f520();
                                fVar9 = f4b9dc0(M32(0x22277d0));
                                MF(pf + 0x10) = (float)fVar9;
                                f49f520();
                                uVar1 = (uint8_t)lib_ftol(f4b9dc0(M32(0x22277d0)));
                                M8(pf + 0x14) = uVar1;
                                f49f520();
                                uVar1 = (uint8_t)lib_ftol(f4b9dc0(M32(0x22277d0)));
                                M8(pf + 0x15) = uVar1;
                                pf += 0x18;
                                iVar4--;
                            } while (iVar4 != 0);
                            iVar6 = iStack_4;
                            iVar2 = iStack_8;
                        }
                        arc_ReleaseFile(iVar3);
                    }
                } while ((int32_t)iVar6 < (int32_t)M32(tbl + 4 + iVar2 * 8));
                piVar8 = piStack_c;
            }
            iStack_8 = iVar2 + 1;
        } while ((int32_t)iStack_8 < (int32_t)M32(0x222b258));
    }
    f4d2b68(buf);
    f4d2e04(obj);
}

/* 0x49f860  Ghidra FUN_0049f860  reference: functions/0x49f860.c */
void f49f860(void) {
    f4d2b68(M32(0x222b25c));
}

/* 0x49f870  Ghidra FUN_0049f870  reference: functions/0x49f870.c */
/* Builds the two free lists: 200 entries of 0x2c bytes (link at +0, next at +4), and 70 entries of 0x58 bytes
   (link at +0, next at +4). Entry 0 of each list is the list head; the spare index is the free list. */
void f49f870(void) {
    uint32_t i, n;
    i = 0;
    do {
        if (i == 0) M32(0x2228ff0) = 0;
        else M32(0x2228ff0 + i * 0x2c) = i - 1;
        n = i + 1;
        M32(0x2228ff4 + i * 0x2c) = n;
        i = n;
    } while (n < 200);
    M32(0x22229a8) = 199;
    M32(0x222b228) = 0xffffffffu;
    M32(0x22229ac) = 0xffffffffu;
    i = 0;
    do {
        if (i == 0) M32(0x22277e0) = 0;
        else M32(0x22277e0 + i * 0x58) = i - 1;
        n = i + 1;
        M32(0x22277e4 + i * 0x58) = n;
        i = n;
    } while (n < 0x46);
    M32(0x2228f9c) = 0xffffffffu;
    M32(0x22229a4) = 0xffffffffu;
    M32(0x22229a0) = 0x45;
}

/* 0x49f920  Ghidra FUN_0049f920  reference: functions/0x49f920.c */
/* Walks the list at 0x22229a4 and releases each entry through f49faf0. */
void f49f920(void) {
    int32_t i = MI32(0x22229a4), nx;
    while (i != -1) {
        nx = MI32(0x22277e4 + (uint32_t)i * 0x58);
        f49faf0((uint32_t)i);
        i = nx;
    }
}

/* 0x49f950  Ghidra FUN_0049f950  reference: functions/0x49f950.c */
/* Pops the head of the free list at 0x22229a8 (returns -1 when empty). */
int32_t f49f950(void) {
    int32_t i = MI32(0x22229a8);
    if (i == 0) return -1;
    M32(0x22229a8) = M32(0x2228ff0 + (uint32_t)i * 0x2c);
    return i;
}

/* 0x49f980  Ghidra FUN_0049f980  reference: functions/0x49f980.c */
/* Appends entry param_1 to the list whose tail is at 0x22229ac. */
void f49f980(int32_t param_1) {
    int32_t tail = MI32(0x22229ac);
    uint32_t e = (uint32_t)param_1;
    if (tail == -1) {
        M32(0x22229ac) = e;
        M32(0x2228ff0 + e * 0x2c) = 0xffffffffu;
        M32(0x2228ff4 + e * 0x2c) = 0xffffffffu;
        return;
    }
    M32(0x22229ac) = e;
    M32(0x2228ff0 + e * 0x2c) = 0xffffffffu;
    M32(0x2228ff4 + e * 0x2c) = (uint32_t)tail;
    M32(0x2228ff0 + (uint32_t)tail * 0x2c) = e;
}

/* 0x49f9e0  Ghidra FUN_0049f9e0  reference: functions/0x49f9e0.c */
/* Unlinks entry param_1 from its list and pushes it onto the free list at 0x22229a8. */
void f49f9e0(int32_t param_1) {
    uint32_t e = (uint32_t)param_1, iVar2 = e * 0x2c, uVar1;
    if (MI32(0x2228ff0 + iVar2) == -1) {
        M32(0x22229ac) = M32(0x2228ff4 + e * 0x2c);
    } else {
        M32(0x2228ff4 + M32(0x2228ff0 + iVar2) * 0x2c) = M32(0x2228ff4 + e * 0x2c);
    }
    if (M32(0x2228ff4 + e * 0x2c) != 0xffffffffu) {
        M32(0x2228ff0 + M32(0x2228ff4 + e * 0x2c) * 0x2c) = M32(0x2228ff0 + iVar2);
    }
    uVar1 = M32(0x22229a8);
    M32(0x22229a8) = e;
    M32(0x2228ff0 + iVar2) = uVar1;
}

/* 0x49fa50  Ghidra FUN_0049fa50  reference: functions/0x49fa50.c */
/* Pops the head of the free list at 0x22229a0 (returns -1 when empty) and clears three words of its entry. */
int32_t f49fa50(void) {
    int32_t i = MI32(0x22229a0);
    uint32_t iVar2;
    if (i == 0) return -1;
    iVar2 = (uint32_t)i * 0x58;
    M32(0x22229a0) = M32(0x22277e0 + iVar2);
    M32(0x2227824 + iVar2) = 0;
    M32(0x2227828 + iVar2) = 0;
    M32(0x222782c + iVar2) = 0;
    return i;
}
