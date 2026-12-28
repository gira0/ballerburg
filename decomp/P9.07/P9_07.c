/* P9.07: C reconstruction of Ballerburg.exe 0x430330-0x4390c0 (40 procedures, 39 bodies).
 *
 * Source of each body: Ghidra C in extracted_out/decomp/functions/<address>.c (not committed) and the
 * explanations in notes/P1.18c-explain-420000-43ffff.md. Written by hand; not yet run against the emulator.
 *
 * Conventions (docs/decompile-c.md):
 *  - Memory is the flat arena: M8/M16/M32/MI32/MF(address). Pointers are arena addresses.
 *  - String constants are their arena addresses (the strings are in the EXE image).
 *  - A C local whose address is passed to another procedure lives in the scratch area SCR (0x2600000),
 *    above all game data (ARENA_SIZE is 0x2700000). Each use is noted at the function.
 *  - Calls into other modules, renderer, CRT and imports go through the BRIDGES block (no prototypes;
 *    L1 only, not run in L2).
 *  - Original bugs keep their code and carry an ORIGINAL BUG comment (docs/original-bugs.md).
 */
#include <math.h>
#include <string.h>
#include "arena.h"
#include "protos.h"
#ifndef MI16
#define MI16(a) (*(int16_t *)(arena + (a)))
#endif

/* ---- bridges: other modules, renderer, CRT, imports (no prototypes; L1 only) ---- */
uint32_t f44cf90();
uint32_t f459cc0();
uint32_t f465ab0();
uint32_t f467350();
uint32_t f490d10();
uint32_t f492e90();
uint32_t f4934c0();
uint32_t f498cc0();
uint32_t f499bb0();
uint32_t f49eab0();
uint32_t f49ec50();
uint32_t f49f860();
uint32_t f49f920();
uint32_t f4a19d0();
uint32_t f4a19e0();
uint32_t f4a19f0();
uint32_t f4a1ab0();
uint32_t f4a1b90();
uint32_t f4a1d10();
uint32_t f4a1d50();
uint32_t f4a1e10();
uint32_t f4a1e40();
uint32_t f4a1f00();
uint32_t f4a1f50();
uint32_t f4a1f60();
uint32_t f4a1f80();
uint32_t f4a1fa0();
uint32_t f4013f0();
uint32_t f44cf40();
uint32_t f473160();
uint32_t f480a40();
uint32_t f49ea10();
uint32_t f49f870();
uint32_t f4a02d0();
uint32_t f4a1c10();
uint32_t f4a1c60();
uint32_t f4a1c90();
uint32_t f4a1d30();
uint32_t f4a1db0();
uint32_t f4a1dc0();
uint32_t f4a20f0();
uint32_t f4a2110();
uint32_t f4a2160();
uint32_t f4a2180();
uint32_t f4a21d0();
uint32_t f4a22a0();
uint32_t f4a22f0();
uint32_t f4a2440();
uint32_t f4a2450();
uint32_t f4a2540();
uint32_t f4a2560();
uint32_t f4a25c0();
uint32_t f4a2640();
uint32_t f4a2650();
uint32_t f4a2660();
uint32_t f4a8c30();
uint32_t f4ac566();
uint32_t f4ac56c();
uint32_t f4ac572();
uint32_t f4cff8f();
uint32_t f4d2b3f();
uint32_t f4d2b68();
uint32_t f4d2e72();
uint32_t f4d3380();
uint32_t f4a1fb0();
uint32_t f4a2060();
uint32_t f4a2100();
uint32_t f4a2130();
uint32_t f4a21e0();
uint32_t f4a21f0();
uint32_t f4a2250();
uint32_t f4a2260();
uint32_t f4a22e0();
uint32_t f4a23b0();
uint32_t f4a23d0();
uint32_t f4a2430();
uint32_t f4a2490();
uint32_t f4a24f0();
uint32_t f4a2500();
uint32_t f4a2510();
uint32_t f4a2550();
uint32_t f4a2570();
uint32_t f4a2580();
uint32_t f4a2620();
uint32_t f4a2720();
uint32_t f4a2730();
uint32_t f4a83b0();
uint32_t f4a9500();
uint32_t f4a9b30();
uint32_t f4aa700();
uint32_t f4aabd0();
uint32_t f4aae20();
uint32_t f4b7f5b();
uint32_t f4b8b92();
uint32_t f4d0315();
uint32_t f4d2e04();
uint32_t imp_SKDN_ShutDown();
uint32_t imp_SKDN_Init();
uint32_t imp_Sleep();

void f4390c0(uint32_t p1, uint32_t p2, uint32_t p3, float p4, float p5, float p6);

#define SCR          0x2600000u
#define SCR_PATH     (SCR + 0x000u)  /* char* local of the path builder 0x4d0315 */
#define SCR_HKEY     (SCR + 0x010u)  /* HKEY local */
#define SCR_DWORD    (SCR + 0x014u)  /* DWORD local (buffer size) */
#define SCR_BUF64    (SCR + 0x020u)  /* BYTE[64] local */
#define SCR_HANDLE   (SCR + 0x0a0u)  /* handle out value */
#define SCR_NAMES    (SCR + 0x100u)  /* char*[34]: video names, index = film index */
#define SCR_VERT     (SCR + 0x200u)  /* float buffer of 0x430810; the original's element -1 is at SCR_VERT-4 */

/* ---- 0x430330 .. 0x4303c0: constructors and atexit registrations (tail calls) ---- */
void f430330(void) { f4a9b30(); }                /* init_object_561210  -> 0x4a9b30 */
void f430340(void) { f4b7f5b(0x430350u); }       /* atexit_register_430350 */
void f430370(void) { f4aa700(); }                /* init_object_5611a8  -> 0x4aa700 */
void f430380(void) { f4b7f5b(0x430390u); }       /* atexit_register_430390 */
void f4303b0(void) { f4aabd0(); }                /* init_object_561118  -> 0x4aabd0 */
void f4303c0(void) { f4b7f5b(0x4303d0u); }       /* atexit_register_4303d0 */

/* ---- trail records: 1024 records of 0x90 bytes at 0x53c6b0 ----
 * +0 time (int), +4 prev (short), +6 next (short), +8 alpha (int), +0xc type (int),
 * +0x10 cell (int), +0x14 vertex count (int), +0x18 vertices, 0x18 bytes each:
 *   +0 x (float), +4 z (float), +8 xi (int), +0xc zi (int), +0x10 u (float), +0x14 v (float).
 * Lists 0..3: heads at 0x5606b8 + 2*l, tails at 0x5606b0 + 2*l (words, -1 = empty).
 * Free head: word 0x21e71b0. */
#define TR(r) (0x53c6b0u + (uint32_t)(r) * 0x90u)

/* 0x4305b0 trail_pool_reset */
void f4305b0(void) {
    int32_t i;
    for (i = 0; i < 1024; i++) {
        /* the original steps the pointer by 0x48 words (0x90 bytes); the last record links to -1 */
        M16(TR(i) + 4) = (uint16_t)(int16_t)(i - 1);
        M16(TR(i) + 6) = (uint16_t)(int16_t)(i + 1);
    }
    /* Ghidra loop ends when the pointer reaches 0x5606b6; the record count is taken from the
     * explanation (1024 records) and the record-6 write of the last record is at TR(1023). */
    M32(0x5606b0u) = 0xffffffffu;
    M32(0x5606b8u) = 0xffffffffu;
    M16(0x560626u) = 0xffffu;
    M16(0x21e71b0u) = 0;
    M32(0x5606b4u) = 0xffffffffu;
    M32(0x5606bcu) = 0xffffffffu;
}

/* Vertex k of record r is at TR(r) + 0x18 + 0x18*k; its fields: +0 float x, +4 float z,
 * +8 int xi, +0xc int zi, +0x10 float u, +0x14 float v. The global vertex index is k + 6*r. */
#define VA(vi)  (0x53c6c8u + (uint32_t)(vi) * 0x18u)   /* address of global vertex index vi */

/* 0x430600 trail_record_free(list, index) */
void f430600(int32_t list, int32_t index) {
    uint32_t rec = TR(index);
    if (M16(rec + 6) != 0xffffu) {
        M16(TR((int16_t)M16(rec + 6)) + 4) = M16(rec + 4);
    }
    if (M16(rec + 4) != 0xffffu) {
        M16(TR((int16_t)M16(rec + 4)) + 6) = M16(rec + 6);
    }
    if ((int16_t)M16(0x5606b8u + (uint32_t)list * 2) == index) {
        M16(0x5606b8u + (uint32_t)list * 2) = M16(rec + 6);
    }
    if ((int16_t)M16(0x5606b0u + (uint32_t)list * 2) == index) {
        M16(0x5606b0u + (uint32_t)list * 2) = M16(rec + 4);
    }
    M16(rec + 4) = 0xffffu;
    M16(rec + 6) = M16(0x21e71b0u);
    M16(0x21e71b0u) = (uint16_t)index;
}

/* steal the oldest list head: the list whose head record has the smallest time */
static void trail_steal_oldest(void) {
    int32_t bestList = -1;
    int32_t bestRec = -1;
    int32_t bestTime = 0x7fffffff;
    int32_t l;
    for (l = 0; l < 4; l++) {
        int32_t r = (int16_t)M16(0x5606b8u + (uint32_t)l * 2);
        if (r != -1 && MI32(TR(r)) < bestTime) {
            bestRec = r;
            bestTime = MI32(TR(r));
            bestList = l;
        }
    }
    f430600(bestList, bestRec);
}

/* 0x4306b0 trail_record_alloc: a free record, stealing the oldest one when none is free. */
int32_t f4306b0(void) {
    int16_t s = (int16_t)M16(0x21e71b0u);
    if (s == -1) {
        trail_steal_oldest();
        return f4306b0();
    }
    M16(0x21e71b0u) = M16(TR(s) + 6);
    if ((int16_t)M16(0x21e71b0u) != -1) {
        M16(TR((int16_t)M16(0x21e71b0u)) + 4) = 0xffffu;
    }
    return s;
}

/* 0x4306ee trail_record_alloc_steal: steal path of 0x4306b0 (then the retry); kept as its own procedure */
int32_t f4306ee(void) {
    trail_steal_oldest();
    return f4306b0();
}

/* 0x430740 trail_record_append(list, index): append the record at the tail of the list */
void f430740(int32_t list, int32_t index) {
    uint16_t oldTail = M16(0x5606b0u + (uint32_t)list * 2);
    if ((int16_t)oldTail != -1) {
        M16(TR((int16_t)oldTail) + 6) = (uint16_t)index;
    }
    M16(0x5606b0u + (uint32_t)list * 2) = (uint16_t)index;
    M16(TR(index) + 4) = oldTail;
    M16(TR(index) + 6) = 0xffffu;
    if ((int16_t)M16(0x5606b8u + (uint32_t)list * 2) == -1) {
        M16(0x5606b8u + (uint32_t)list * 2) = (uint16_t)index;
    }
}

/* 0x4307a0 trail_tick: from the head of each list, while the record time is below tick-960:
 * records older than tick-1215 are freed, the others lose 1 in dword +8. */
void f4307a0(void) {
    int32_t l;
    for (l = 0; l < 4; l++) {
        int32_t r = (int16_t)M16(0x5606b8u + (uint32_t)l * 2);
        while (r != -1) {
            int16_t next = (int16_t)M16(TR(r) + 6);
            if (!(MI32(TR(r)) < MI32(0x2378c54u) - 0x3c0)) {
                break;                              /* the first younger record ends the walk */
            }
            if (MI32(TR(r)) < MI32(0x2378c54u) - 0x4bf) {
                f430600(l, r);
            } else {
                M32(TR(r) + 8) = (uint32_t)(MI32(TR(r) + 8) - 1);
            }
            r = next;
        }
    }
}

/* 0x430810 craters_draw(castle, light): the crater squares of one castle. */
void f430810(int32_t castle, int32_t light) {
    int32_t r = (int16_t)M16(0x5606b8u + (uint32_t)castle * 2);
    uint8_t R = M8(0x51a454u);
    uint8_t G = M8(0x51a455u);
    uint8_t B = M8(0x51a456u);
    f4a1d10();
    f4a1b90(M32(0x2191ff8u));
    f4a2500(M32(0x21920b0u));
    f4a2570(1);
    f4a2580(0);
    f4a23b0(0xffffffffu);
    while (r != -1) {
        uint32_t rec = TR(r);
        int32_t count = MI32(rec + 0x14);
        int32_t cell = MI32(rec + 0x10);
        uint32_t alphaByte = ((uint32_t)(MI32(rec + 8) * light) >> 8) & 0xffu;
        uint32_t colour = (alphaByte << 24) | ((uint32_t)R << 16) | ((uint32_t)G << 8) | B;
        int32_t j;
        for (j = 0; j < count; j++) {
            int32_t idx = count - 1 - j;                 /* the original walks the vertices backwards */
            uint32_t vb = rec + 0x18u + (uint32_t)idx * 0x18u;
            int32_t xi = MI32(vb + 8);
            int32_t zi = MI32(vb + 0xc);
            int32_t h0 = (int16_t)M16(0x2398518u + (uint32_t)cell * 2);
            int32_t h1;
            int32_t h11;
            float height;
            uint32_t out = SCR_VERT - 4 + (uint32_t)j * 24u;
            if (MI32(rec + 0x0c) == 1) {
                h1 = (int16_t)M16(0x2398518u + 2 + (uint32_t)cell * 2);
                h11 = (int16_t)M16(0x2398518u + 0x102u + (uint32_t)cell * 2);
                height = (float)((((h1 - h0) * xi + (h11 - h1) * zi) >> 10) + h0) * 0.01953125f;
            } else {
                h1 = (int16_t)M16(0x2398518u + 0x100u + (uint32_t)cell * 2);
                h11 = (int16_t)M16(0x2398518u + 0x102u + (uint32_t)cell * 2);
                height = (float)((((h1 - h0) * zi + (h11 - h1) * xi) >> 10) + h0) * 0.01953125f;
            }
            MF(out + 0) = MF(vb + 0);            /* x */
            MF(out + 4) = height;
            MF(out + 8) = MF(vb + 4);            /* z */
            MF(out + 0xc) = (float)colour;       /* the original stores the packed colour as a float value */
            MF(out + 0x10) = MF(vb + 0x10);      /* u */
            MF(out + 0x14) = MF(vb + 0x14);      /* v */
        }
        f4a1ab0(SCR_VERT - 4, (uint32_t)count);
        r = (int16_t)M16(rec + 6);
    }
    f4a1f60();
    (void)light;
}

/* ---- scene walks and small loaders ---- */

/* 0x4319b0 scene_tree_update(object): recursive over the sibling list (+0x10 next, +0x18 child). */
void f4319b0(int32_t param_1) {
    uint32_t p = (uint32_t)param_1;
    for (; p != 0; p = M32(p + 0x10)) {
        if (M32(p + 0x18) != 0) {
            f4319b0(M32(p + 0x18));
        }
        if ((M32(p + 8) & 0xfffff000u) == 0xb1ec000u && p != M32(0x21e71a0u) &&
            (M32(p + 0xd8) & 0x800000u) != 0) {
            uint32_t idx;
            f4a1b90(p);
            idx = M32(p + 8) & 0x7ffu;
            if (M32(0x221eb50u + idx * 4) != 0 && (M8(p + 0xd8) & 0x10u) == 0) {
                f4a2490(M32(p + 0x10c));
                f4a19e0(M32(0x221eb50u + idx * 4), 0x53c520u, 100);
                f4a19d0(M32(0x221eb50u + idx * 4), 0x53c520u);
            }
        }
    }
}

/* 0x431a60 scene_list_update(object): one sibling list, table 0x221d3c0, index below 0x11f. */
void f431a60(int32_t param_1) {
    uint32_t p = (uint32_t)param_1;
    for (; p != 0; p = M32(p + 0x10)) {
        if ((M32(p + 8) & 0xfffff000u) == 0xb1ec000u && p != M32(0x21e71a0u)) {
            uint32_t idx;
            f4a1b90(p);
            idx = M32(p + 8) & 0x7ffu;
            if (idx < 0x11fu && M32(0x221d3c0u + idx * 4) != 0) {
                f4a19e0(M32(0x221d3c0u + idx * 4), 0x53c520u, 100);
                f4a19d0(M32(0x221d3c0u + idx * 4), 0x53c520u);
            }
        }
    }
}

/* 0x436310 loading_image_release */
void f436310(void) {
    if (M32(0x21920f0u) != 0) {
        f4a1fb0(M32(0x21920f0u));
        M32(0x21920f0u) = 0;
    }
}

/* 0x438b70 images_release_common: five picture handles, then three fonts and three pictures */
uint32_t f438b70(void) {
    uint32_t a;
    for (a = 0x21920e8u; a < 0x21920fcu; a += 4) {
        if (M32(a) != 0) {
            f4a1fb0(M32(a));
            M32(a) = 0;
        }
    }
    f4a1fa0(M32(0x21e7130u));  M32(0x21e7130u) = 0;
    f4a1fa0(M32(0x21e7134u));  M32(0x21e7134u) = 0;
    f4a1fa0(M32(0x21e7138u));  M32(0x21e7138u) = 0;
    f4a1fb0(M32(0x21e7120u));  M32(0x21e7120u) = 0;
    f4a1fb0(M32(0x21e7124u));  M32(0x21e7124u) = 0;
    f4a1fb0(M32(0x21e7128u));  M32(0x21e7128u) = 0;
    return 0;
}

/* 0x438f20 images_release_medal_screen */
uint32_t f438f20(void) {
    if (M32(0x21920e8u) != 0) {
        f4a1fb0(M32(0x21920e8u));
        M32(0x21920e8u) = 0;
    }
    if (M32(0x21920f0u) != 0) {
        f4a1fb0(M32(0x21920f0u));
        M32(0x21920f0u) = 0;
    }
    f4a1fa0(M32(0x21e7130u));  M32(0x21e7130u) = 0;
    f4a1fb0(M32(0x21e7120u));  M32(0x21e7120u) = 0;
    return 0;
}

/* 0x438f80 render_reset_2d: the usual state for drawing menu text and pictures */
void f438f80(void) {
    f4a23b0(0xffffffffu);
    f4a2570(1);
    f4a2580(0);
    f4a22e0(1);
    f4a24f0(0xffffffffu);
    if (M32(0x21e7130u) != 0) {
        f4a2430(M32(0x21e7130u));
    }
    f4a2550(1);
}

/* 0x438fd0 priorities_unpack_groups: byte +1 of the five 8-byte rows at 0x51a93e gets the 2-bit value */
void f438fd0(void) {
    uint32_t iVar1 = (uint32_t)M8(0x2378c6cu) * 0x583u;
    uint32_t p = 0x51a93eu;
    do {
        uint32_t next = p + 8;
        uint32_t word = M32(0x237f434u + ((M8(p - 1) >> 4) + iVar1) * 4);
        M8(p) = (uint8_t)((word >> ((M8(p - 1) & 0xfu) * 2)) & 3u);
        p = next;
    } while ((int32_t)p < 0x51a966);
}

/* 0x439030 priorities_pack_groups: writes the five group priorities back to the local player's types */
void f439030(void) {
    uint32_t iVar1 = (uint32_t)M8(0x2378c6cu);
    uint32_t iVar2 = iVar1 * 0x160cu;
    int32_t i;
    M32(0x237f434u + iVar2) = 0;
    M32(0x237f438u + iVar2) = 0;
    M32(0x237f43cu + iVar2) = 0;
    for (i = 0; i < 0x22; i++) {
        uint8_t row = M8(0x51a960u + (uint32_t)i);
        if (row != 0xff) {
            uint32_t addr = 0x237f434u + (iVar1 * 0x583u + (uint32_t)(i >> 4)) * 4u;
            M32(addr) = M32(addr) | ((uint32_t)M8(0x51a93eu + (uint32_t)row * 8u) << (((uint32_t)i & 0xfu) * 2u));
        }
    }
}

/* 0x435d60 screen_images_release */
uint32_t f435d60(void) {
    uint32_t a;
    if (M8(0x239b377u) == 9 && M8(0x239bd74u) == 5) {
        f490d10();
    }
    f4a83b0();
    for (a = 0x21920e8u; a < 0x2192111u; a += 4) {
        if (M32(a) != 0) {
            f4a1fb0(M32(a));
            M32(a) = 0;
        }
    }
    f4a1fa0(M32(0x21e7130u));  M32(0x21e7130u) = 0;
    f4a1fa0(M32(0x21e7134u));  M32(0x21e7134u) = 0;
    f4a1fa0(M32(0x21e7138u));  M32(0x21e7138u) = 0;
    f4a1fb0(M32(0x21e7120u));  M32(0x21e7120u) = 0;
    f4a1fb0(M32(0x21e7124u));  M32(0x21e7124u) = 0;
    f4a1fb0(M32(0x21e7128u));  M32(0x21e7128u) = 0;
    return 0;
}

/* 0x4390c0 camera_set_target(x, y, z, a, b, c): camera targets; angles brought into 0..2*pi */
#define TWO_PI 6.2831855f
static float wrap_angle(float v) {
    if (0.0f <= v) {
        if (TWO_PI < v) {
            v = v - TWO_PI;
        }
        return v;
    }
    return v + TWO_PI;
}
void f4390c0(uint32_t p1, uint32_t p2, uint32_t p3, float p4, float p5, float p6) {
    if (M32(0x2378c54u) == 0) {
        M32(0x218fe38u) = p1;
        M32(0x218fe3cu) = p2;
        M32(0x218fe40u) = p3;
        MF(0x218fe2cu) = p4;
        MF(0x218fe30u) = p5;
        MF(0x218fe34u) = p6;
    }
    if (1.0f <= MF(0x2191e6cu)) {
        float g = MF(0x51a9bcu);
        if (!(g != g) && g <= 0.0f) {          /* not NaN and not above 0 */
            M8(0x2191e68u) = 0;
        }
    }
    M32(0x218fe20u) = p1;
    M32(0x218fe24u) = p2;
    MF(0x218fe14u) = p4;
    M32(0x218fe28u) = p3;
    MF(0x218fe18u) = p5;
    MF(0x218fe1cu) = p6;
    MF(0x218fe2cu) = wrap_angle(MF(0x218fe2cu));
    MF(0x218fe30u) = wrap_angle(MF(0x218fe30u));
    MF(0x218fe34u) = wrap_angle(MF(0x218fe34u));
    MF(0x218fe14u) = wrap_angle(p4);
    MF(0x218fe18u) = wrap_angle(p5);
    MF(0x218fe1cu) = wrap_angle(p6);
}

/* ---- resources: loaders and releases (texture and font handles are arena addresses) ---- */
static uint32_t img_flags(void) {                /* 0x01010003 at 32 bit, 0x01000003 else */
    return (M32(0x518e30u) == 0x20u) ? 0x01010003u : 0x01000003u;
}

/* 0x435730 game_release_all: frees textures, scene objects and libraries when the program ends */
uint32_t f435730(void) {
    uint32_t p;
    int32_t i;
    if (M32(0x2219728u) != 0) { f467350(M32(0x2219728u)); M32(0x2219728u) = 0; }
    if (M32(0x221972cu) != 0) { f467350(M32(0x221972cu)); M32(0x221972cu) = 0; }
    f49f860();
    f465ab0();
    imp_SKDN_ShutDown();
    f499bb0();
    f4aae20();
    f4a9500();
    p = 0x218efe0u;
    do { f4a2130(M32(p)); p += 4; } while (p < 0x218f004u);
    f4a1fb0(M32(0x2192074u));
    f4a1fb0(M32(0x2192078u));
    f4a1fb0(M32(0x219207cu));
    f4a1fb0(M32(0x2192080u));
    f4a1fb0(M32(0x2192084u));
    p = 0x218eef0u;
    do { f4a1fb0(M32(p)); p += 4; } while (p < 0x218efe0u);
    f4a1fb0(M32(0x2192088u));
    i = 0;
    do {
        if (M32(0x221eb50u + (uint32_t)i) != 0) { f4a19f0(M32(0x221eb50u + (uint32_t)i)); M32(0x221eb50u + (uint32_t)i) = 0; }
        if (M32(0x221e6d0u + (uint32_t)i) != 0) { f4a19f0(M32(0x221e6d0u + (uint32_t)i)); M32(0x221e6d0u + (uint32_t)i) = 0; }
        if (M32(0x221d950u + (uint32_t)i) != 0) { f4a2130(M32(0x221d950u + (uint32_t)i)); M32(0x221d950u + (uint32_t)i) = 0; }
        if (M32(0x221e250u + (uint32_t)i) != 0) { f4a19f0(M32(0x221e250u + (uint32_t)i)); M32(0x221e250u + (uint32_t)i) = 0; }
        M32(0x221ddd0u + (uint32_t)i) = 0;
        i += 4;
    } while (i < 0x47c);
    i = 0;
    do {
        if (M32(0x221d8c8u + (uint32_t)i) != 0) { f4a2130(M32(0x221d8c8u + (uint32_t)i)); M32(0x221d8c8u + (uint32_t)i) = 0; }
        if (M32(0x221d840u + (uint32_t)i) != 0) { f4a2130(M32(0x221d840u + (uint32_t)i)); M32(0x221d840u + (uint32_t)i) = 0; }
        i += 4;
    } while (i < 0x88);
    p = 0x221d3c0u;
    do {
        if (M32(p) != 0) { f4a19f0(M32(p)); M32(p) = 0; }
        p += 4;
    } while (p < 0x221d83cu);
    f4a2130(M32(0x2191ffcu));
    f4a2130(M32(0x2192000u));
    f4a2130(M32(0x2192004u));
    f4a2130(M32(0x219200cu));
    f4a2130(M32(0x2192010u));
    p = 0x219203cu;
    do {
        if (M32(p) != 0) {
            M32(M32(p) + 0x18) = 0;
            M32(M32(p) + 0x1c) = 0;
            f4a1e10(M32(p));
            M32(p) = 0;
        }
        p += 4;
    } while (p < 0x219204cu);
    if (M32(0x219205cu) != 0) {
        M32(M32(0x219205cu) + 0x18) = 0;
        M32(M32(0x219205cu) + 0x1c) = 0;
        f4a2130(M32(0x219205cu));
        M32(0x219205cu) = 0;
    }
    if (M32(0x2192060u) != 0) {
        M8(M32(0x2192060u)) = 0xfe;
        M32(M32(0x2192060u) + 0x110) = 0;
        f4a2130(M32(0x2192060u));
        M32(0x2192060u) = 0;
    }
    if (M32(0x2378a6cu) != 0) {
        M32(M32(0x2378a6cu) + 0x140) = 0;
        f4a2130(M32(0x2378a6cu));
        M32(0x2378a6cu) = 0;
    }
    if (M32(0x2378a70u) != 0) {
        M32(M32(0x2378a70u) + 0x140) = 0;
        f4a2130(M32(0x2378a70u));
        M32(0x2378a70u) = 0;
    }
    if (M32(0x219206cu) != 0) { f4a2130(M32(0x219206cu)); M32(0x219206cu) = 0; }
    if (M32(0x2192068u) != 0) { f4a2130(M32(0x2192068u)); M32(0x2192068u) = 0; }
    f4a1e10(M32(0x2191ff8u));
    f4a1e10(M32(0x2192008u));
    if (M32(M32(0x2192014u) + 0x18) != 0) {
        f49ec50(M32(M32(0x2192014u) + 0x18));
    }
    f4a1e10(M32(0x2192014u));
    f4a1d50();
    return 0;
}

/* 0x435a60 images_load_menu: the three fonts and the pictures of the main menu */
uint32_t f435a60(void) {
    M32(SCR_PATH) = M32(0x53736cu);
    M32(0x21e7120u) = f4a2100(0x528804u, 0x01000003u);
    M32(0x21e7130u) = f4a21e0(M32(0x51a8a4u), M32(0x21e7120u), 0x14, 0x14, 1, 7);
    M32(0x21e7124u) = f4a2100(0x5287e4u, 0x01000003u);
    M32(0x21e7134u) = f4a21e0(M32(0x51a8a4u), M32(0x21e7124u), 0x14, 0x14, 1, 7);
    M32(0x21e7128u) = f4a2100(0x5287c8u, 0x01000003u);
    M32(0x21e7138u) = f4a21f0(M32(0x51a8a4u), M32(0x21e7128u), 0x12, 0x14, 1, 7);
    f4d0315(SCR_PATH, 0x5287a4u);
    M32(0x21920e8u) = f4a2100(M32(SCR_PATH), 0x10);
    f4d0315(SCR_PATH, 0x528778u, M32(0x518e30u));
    M32(0x21920ecu) = f4a2100(M32(SCR_PATH), img_flags());
    f4d0315(SCR_PATH, 0x528750u, M32(0x518e30u));
    M32(0x21920f0u) = f4a2100(M32(SCR_PATH), img_flags());
    f4d0315(SCR_PATH, 0x528720u, M32(0x518e30u));
    M32(0x21920f4u) = f4a2100(M32(SCR_PATH), img_flags());
    f4d0315(SCR_PATH, 0x5286f0u, M32(0x518e30u));
    M32(0x21920f8u) = f4a2100(M32(SCR_PATH), img_flags());
    f4d0315(SCR_PATH, 0x5286c4u, M32(0x518e30u));
    M32(0x21920fcu) = f4a2100(M32(SCR_PATH), img_flags());
    f4d0315(SCR_PATH, 0x528698u, M32(0x518e30u));
    M32(0x2192100u) = f4a2100(M32(SCR_PATH), img_flags());
    f4d0315(SCR_PATH, 0x528668u, M32(0x518e30u));
    M32(0x2192104u) = f4a2100(M32(SCR_PATH), img_flags());
    f4d0315(SCR_PATH, 0x528640u);
    M32(0x2192108u) = f4a2100(M32(SCR_PATH), img_flags());
    M8(0x218fe4au) = 0xff;
    M8(0x218fe48u) = 0xff;
    f4d2e04();
    return 0;
}

/* 0x438540 images_load_tutorial: the tutorial picture (640 or 1024 set) and two button pictures */
uint32_t f438540(void) {
    uint32_t fmt;
    M32(SCR_PATH) = M32(0x53736cu);
    if (M32(0x51a644u + M32(0x2191e70u) * 4) == 0x280u) {
        fmt = 0x529458u;                              /* images/MenuItems/<depth>Bit/0640tutorial.tga */
    } else {
        fmt = 0x529430u;                              /* 1024tutorial.tga */
    }
    if (M32(0x2192108u) != 0) { f4a1fb0(M32(0x2192108u)); }
    if (M32(0x219210cu) != 0) { f4a1fb0(M32(0x219210cu)); }
    if (M32(0x2192110u) != 0) { f4a1fb0(M32(0x2192110u)); }
    f4d0315(SCR_PATH, fmt, M32(0x518e30u));
    M32(0x2192108u) = f4a2100(M32(SCR_PATH), img_flags());
    f4d0315(SCR_PATH, 0x528778u, M32(0x518e30u));
    M32(0x219210cu) = f4a2100(M32(SCR_PATH), img_flags());
    f4d0315(SCR_PATH, 0x529404u, M32(0x518e30u));
    M32(0x2192110u) = f4a2100(M32(SCR_PATH), img_flags());
    f4d2e04();
    return 0;
}

/* ---- battle and result screens ---- */

static uint32_t weapon_picture_name(uint8_t i) {    /* the table of 0x436100, empty name otherwise */
    switch (i) {
    case 20: return 0x528918u;   /* AtlantischeBallista */
    case 21: return 0x52890cu;   /* DickeLuise */
    case 22: return 0x5288fcu;   /* Doppelkanone */
    case 23: return 0x5288ecu;   /* Feuerballista */
    case 25: return 0x5288e0u;   /* HeisseGina */
    case 26: return 0x5288d0u;   /* Hoellenorgel */
    case 27: return 0x5288c4u;   /* LangerFritz */
    case 29: return 0x5288b4u;   /* Raketenwerfer2 */
    case 31: return 0x52889cu;   /* Trebuchet */
    case 32: return 0x528890u;   /* Zeppelin */
    default: return 0x21e71ecu;  /* the empty string */
    }
}

/* 0x436100 loading_weapon_image: Genie picture of the weapon chosen by byte 0x23a3839, then the byte is 0 */
void f436100(void) {
    if (M32(0x21920f0u) != 0) {
        f4a1fb0(M32(0x21920f0u));
    }
    M32(SCR_PATH) = M32(0x53736cu);
    f4d0315(SCR_PATH, 0x528964u, weapon_picture_name(M8(0x23a3839u)));
    M32(0x21920f0u) = f4a2100(M32(SCR_PATH), 0x1000000u);
    M8(0x23a3839u) = 0;
    f4d2e04();
}

/* 0x436230 loading_screen_draw(fade): the loading picture with a black layer of alpha 255 - fade; waits 5 ms */
void f436230(int8_t fade) {
    if (M32(0x51a62cu) != 0) {
        if (f4a2720() != 0) {
            f4a2510(0, 0, M32(0x51a634u), M32(0x51a638u), M32(0x51a830u), M32(0x51a82cu));
            f438f80();
            f4a2500(M32(0x21920ecu));
            f4a1e40(0, 0, 0, 0, 1, 1);
            f4a2580(1);
            f4a23d0(0x40000000u);
            f4a2500(M32(0x21920f0u));
            f4a1e40(0, 0, 0, 0, 800, 600);
            f4a23b0((uint32_t)(uint8_t)(-(int32_t)fade - 1) << 24);
            f4a1f50(0, 0, 800, 600);
            f4a2730();
            f4a2620();
            f4a1f80(1);
        }
    }
    imp_Sleep(5);
}

/* 0x438370 player_names_from_setup: the four in-game names from the setup records (0x48 apart) */
void f438370(void) {
    uint32_t p = 0x2219b97u;
    int32_t k = 0;
    int32_t iVar6 = 0;
    for (;;) {
        int32_t seat = (int8_t)M8(p + 1);
        int32_t preset = (int8_t)M8(p + 5);
        if (seat != -1) {
            int8_t cVar1 = (int8_t)M8(p);
            if (cVar1 == -1) {
                f4b8b92(0x237f3e0u + (uint32_t)seat * 16, 0x21e71f0u);
            } else if (cVar1 < 0) {
                uint32_t pcVar4 = 0;
                int ok = 1;
                if (preset < 0 || preset > 9) {
                    if (preset == -2) {
                        pcVar4 = p - 0x3f;
                    } else if (preset == 10) {
                        pcVar4 = 0x52f068u;          /* "Player" */
                    } else {
                        ok = 0;
                    }
                } else {
                    pcVar4 = 0x2399d41u + (uint32_t)preset * 16;
                }
                if (ok) {
                    f4b8b92(0x237f3e0u + (uint32_t)seat * 16, 0x519104u, pcVar4);
                }
            } else {
                f4b8b92(0x237f3e0u + (uint32_t)seat * 16, 0x5293fcu,
                        M32(0x53626cu + (uint32_t)((int32_t)(int8_t)M8(p - 1) + iVar6) * 4),
                        M32(0x530120u + (uint32_t)(int32_t)cVar1 * 4));
            }
        }
        p += 0x48u;
        iVar6 += 3;
        k++;
        if (k == 4) {
            return;
        }
    }
}

/* 0x437ed0 level_release_all: frees the scene objects, textures, fonts and lights of a level */
static void release_ids(int32_t lo, int32_t hi) {
    int32_t id = lo;
    do {
        uint32_t h = f4a2060((uint32_t)id);
        if (h != 0) {
            f4a1fb0(h);
        }
        id++;
    } while (id < hi);
}
uint32_t f437ed0(void) {
    uint32_t p;
    int32_t i;
    M32(0x2191ee4u) = 0;
    M32(0x2378c54u) = 0;
    M8(0x2378c44u) = 0;
    f49f920();
    f4a1fb0(M32(0x21e7198u));
    f4a2250(M32(0x2192020u)); f4a2130(M32(0x2192020u));
    f4a2250(M32(0x2192024u)); f4a2130(M32(0x2192024u));
    f4a2250(M32(0x2192028u)); f4a2130(M32(0x2192028u));
    f4a2250(M32(0x219201cu)); f4a2130(M32(0x219201cu));
    f49eab0();
    i = 0;
    do {
        if (M32(0x219202cu + (uint32_t)i) != 0) {
            M32(M32(0x219202cu + (uint32_t)i) + 0x18) = 0;
            M32(M32(0x219202cu + (uint32_t)i) + 0x1c) = 0;
            f4a2250(M32(0x219202cu + (uint32_t)i));
            f4a2130(M32(0x219202cu + (uint32_t)i));
            M32(0x219202cu + (uint32_t)i) = 0;
        }
        if (M32(0x219204cu + (uint32_t)i) != 0) {
            M32(M32(0x219204cu + (uint32_t)i) + 0x18) = 0;
            M32(M32(0x219204cu + (uint32_t)i) + 0x1c) = 0;
            f4a2250(M32(0x219204cu + (uint32_t)i));
            f4a2130(M32(0x219204cu + (uint32_t)i));
            M32(0x219204cu + (uint32_t)i) = 0;
        }
        i += 4;
    } while (i < 0x10);
    if (M32(0x2192064u) != 0) {
        M8(M32(0x2192064u)) = 0xfe;
        M32(M32(0x2192064u) + 0x110) = 0;
        M32(M32(0x2192064u) + 0x140) = 0;
        f4a2250(M32(0x2192064u));
        f4a2130(M32(0x2192064u));
        M32(0x2192064u) = 0;
    }
    f4a2250(M32(0x2192018u));
    f4a2130(M32(0x2192018u));
    for (p = 0x219208cu; p <= 0x21920c4u; p += 4) {
        f4a1fb0(M32(p));
    }
    i = 0;
    do {
        if (M32(0x21920c8u + (uint32_t)i) != 0) { f4a1fb0(M32(0x21920c8u + (uint32_t)i)); M32(0x21920c8u + (uint32_t)i) = 0; }
        if (M32(0x21920d8u + (uint32_t)i) != 0) { f4a1fb0(M32(0x21920d8u + (uint32_t)i)); M32(0x21920d8u + (uint32_t)i) = 0; }
        i += 4;
    } while (i < 0x10);
    release_ids(500, 600);
    release_ids(1000, 0x468);
    release_ids(0x4b0, 0x514);
    release_ids(0x5dc, 0x6a4);
    release_ids(0x6a4, 0x708);
    release_ids(0x708, 0x76c);
    release_ids(0x76c, 2000);
    for (p = 0x21920e8u; p < 0x2192118u; p += 4) {
        if (M32(p) != 0) { f4a1fb0(M32(p)); M32(p) = 0; }
    }
    if (M32(0x21e7140u) != 0) { f4a1fb0(M32(0x21e7140u)); M32(0x21e7140u) = 0; }
    if (M32(0x21e7120u) != 0) { f4a1fb0(M32(0x21e7120u)); M32(0x21e7120u) = 0; }
    if (M32(0x21e7124u) != 0) { f4a1fb0(M32(0x21e7124u)); M32(0x21e7124u) = 0; }
    if (M32(0x21e7128u) != 0) { f4a1fb0(M32(0x21e7128u)); M32(0x21e7128u) = 0; }
    if (M32(0x21e712cu) != 0) { f4a1fb0(M32(0x21e712cu)); M32(0x21e712cu) = 0; }
    if (M32(0x21e7130u) != 0) { f4a1fa0(M32(0x21e7130u)); M32(0x21e7130u) = 0; }
    if (M32(0x21e7134u) != 0) { f4a1fa0(M32(0x21e7134u)); M32(0x21e7134u) = 0; }
    if (M32(0x21e7138u) != 0) { f4a1fa0(M32(0x21e7138u)); M32(0x21e7138u) = 0; }
    if (M32(0x21e713cu) != 0) { f4a1fa0(M32(0x21e713cu)); M32(0x21e713cu) = 0; }
    f44cf90();
    f4a2260(M32(0x2191eb8u));
    f4a2260(M32(0x2191ebcu));
    f4a2260(M32(0x2191ec0u));
    f4a2260(M32(0x2191ec4u));
    f4a2260(M32(0x2191ec8u));
    f4a2260(M32(0x2191eccu));
    return 0;
}

/* 0x4386c0 images_load_results: fonts and the result pictures (won or lost, by the local player's flag) */
uint32_t f4386c0(void) {
    MF(0x218f07cu) = 0.0f;
    M32(0x21e7120u) = f4a2100(0x528804u, 0x01000003u);
    M32(0x21e7130u) = f4a21e0(M32(0x51a8a4u), M32(0x21e7120u), 0x14, 0x14, 1, 7);
    M32(0x21e7124u) = f4a2100(0x5287e4u, 0x01000003u);
    M32(0x21e7134u) = f4a21e0(M32(0x51a8a4u), M32(0x21e7124u), 0x14, 0x14, 1, 7);
    M32(0x21e7128u) = f4a2100(0x5287c8u, 0x01000003u);
    M32(0x21e7138u) = f4a21f0(M32(0x51a8a4u), M32(0x21e7128u), 0x12, 0x14, 1, 7);
    M32(SCR_PATH) = M32(0x53736cu);
    f4d0315(SCR_PATH, 0x5294c0u);
    M32(0x21920e8u) = f4a2100(M32(SCR_PATH), 0x1000000u);
    f4d0315(SCR_PATH, 0x5286c4u, M32(0x518e30u));
    M32(0x21920f0u) = f4a2100(M32(SCR_PATH), img_flags());
    f4d0315(SCR_PATH, 0x528698u, M32(0x518e30u));
    M32(0x21920f4u) = f4a2100(M32(SCR_PATH), img_flags());
    f4d0315(SCR_PATH, 0x529404u, M32(0x518e30u));
    M32(0x21920f8u) = f4a2100(M32(SCR_PATH), img_flags());
    {
        uint32_t player = M8(0x2378c6cu);
        uint8_t style = M8(0x239988au + (uint32_t)M8(0x2378c77u) * 0x144u + player);
        uint32_t fmt = (M8(0x2380a1du + player * 0x160cu) == 1) ? 0x5294a0u : 0x529480u;
        f4d0315(SCR_PATH, fmt, style);
    }
    M32(0x21920ecu) = f4a2100(M32(SCR_PATH), 0x1000000u);
    f498cc0(9);
    f492e90();
    f4d2e04();
    return 0;
}

/* 0x438c10 images_load_medal_screen: a font, a medal picture and the map picture */
uint32_t f438c10(void) {
    uint8_t bVar1;
    MF(0x218f07cu) = 0.0f;
    M32(SCR_PATH) = M32(0x53736cu);
    f499bb0();
    M32(0x21e7120u) = f4a2100(0x5287e4u, 0x01000003u);
    M32(0x21e7130u) = f4a21e0(M32(0x51a8a4u), M32(0x21e7120u), 0x14, 0x14, 1, 7);
    bVar1 = M8(0x2399b08u) & 3;
    if (bVar1 == 1) {
        f4d0315(SCR_PATH, 0x529530u);
    } else if (bVar1 == 2) {
        f4d0315(SCR_PATH, 0x529508u);
    } else if (bVar1 == 3) {
        f4d0315(SCR_PATH, 0x5294e4u);
    }
    M32(0x21920e8u) = f4a2100(M32(SCR_PATH), 0x1000000u);
    f4d0315(SCR_PATH, 0x528750u, M32(0x518e30u));
    M32(0x21920f0u) = f4a2100(M32(SCR_PATH), img_flags());
    f4d2e04();
    return 0;
}

/* 0x4388f0 frame_draw_result_fade: one frame of the fade to the result picture with its captions.
 * The fade amount is taken from 0x218f07c (explanation of 0x4388f0; the float input of __ftol is not in
 * the Ghidra text read, so this part is from the explanation and is not checked). */
uint32_t f4388f0(void) {
    int32_t a;
    uint32_t uVar3, v;
    int8_t cVar1;
    if (M32(0x51a62cu) == 0) {
        imp_Sleep(5);
        return 1;
    }
    if (f4a2720() == 0) {
        imp_Sleep(5);
        return 1;
    }
    f4a2510(0, 0, M32(0x51a634u), M32(0x51a638u), M32(0x51a830u), M32(0x51a82cu));
    f438f80();
    f4a2580(1);
    f4a23d0(0x40000000u);
    f4a2500(M32(0x21920ecu));
    a = (int32_t)(MF(0x218f07cu) * 255.0f * 0.5f);
    if (a > 0xff) {
        a = 0xff;
    }
    uVar3 = (uint32_t)(uint8_t)(-(int8_t)a - 1);
    f4a23b0((((uVar3 | 0xffffff00u) << 8) | uVar3) << 8 | uVar3);
    f4a1f50(0, 0, 800, 600);
    f4a23b0(((uint32_t)a << 24) | 0xffffffu);
    f4a1e40(0, 0, 0, 0, M32(0x51a634u), M32(0x51a638u));
    f4a2430(M32(0x21e7138u));
    f4a23b0(0xc0f5f5ffu);
    f4a2550(2);
    f4a1f00(M32(0x51a634u) - 8, M32(0x51a638u) - 0x18, M32(0x5361f0u));
    v = (((uVar3 | 0xffffc000u) << 8) | uVar3) << 8 | uVar3;
    f4a23b0(v);
    f4a1f50(0x8c, 0x1f, 0x208, 0x3c);
    f4a2430(M32(0x21e7134u));
    f4a23b0(0xe0f5f5ffu);
    cVar1 = (int8_t)M8(0x2399881u);
    f4a2550(3);
    f4a1f00(M32(0x51a634u) / 2, 0x32, M32(0x535808u + (uint32_t)((cVar1 != 1) + 0x1d2) * 4));
    f4a2730();
    f4a2620();
    f4a1f80(1);
    return 0;
}

/* 0x438ae0 frame_draw_effects: one frame of the effects picture, then show it */
uint32_t f438ae0(void) {
    if (M32(0x51a62cu) == 0) {
        imp_Sleep(5);
        return 1;
    }
    if (f4a2720() == 0) {
        imp_Sleep(5);
        return 1;
    }
    f4a2510(0, 0, M32(0x51a634u), M32(0x51a638u), M32(0x51a830u), M32(0x51a82cu));
    f438f80();
    f4a2580(1);
    f4a23d0(0x40000000u);
    f4934c0();
    f4a2730();
    f4a2620();
    f4a1f80(1);
    return 0;
}

/* 0x438d00 frame_draw_new_medals: the medals newly won (grade above the old one) of the local player */
uint32_t f438d00(void) {
    uint8_t bVar6 = 0;
    uint8_t bVar7 = (uint8_t)(M8(0x2399b08u) >> 4);
    int8_t cVar3 = 0;
    int32_t local_50 = 0;
    int32_t n;
    uint32_t uStack_4c;
    int32_t iStack_48;
    int32_t iStack_44;
    int32_t iVar1;
    if (M32(0x51a62cu) == 0) {
        imp_Sleep(5);
        return 1;
    }
    if (f4a2720() == 0) {
        imp_Sleep(5);
        return 1;
    }
    iStack_48 = 0xf;
    do {
        uint32_t uVar2 = M32(0x239a3c0u + (uint32_t)bVar7 * 4) >> (bVar6 & 0x1f);
        if ((int32_t)((uVar2 & 3) - ((M32(0x239b140u) >> (bVar6 & 0x1f)) & 3)) > 0) {
            local_50 = local_50 + (int32_t)((uVar2 & 3) << (bVar6 & 0x1f));
            cVar3 = (int8_t)(cVar3 + 1);
        }
        bVar6 = (uint8_t)(bVar6 + 2);
        iStack_48--;
    } while (iStack_48 != 0);
    f4a2510(0, 0, M32(0x51a634u), M32(0x51a638u), M32(0x51a830u), M32(0x51a82cu));
    f438f80();
    f4a2580(1);
    f4a23d0(0x40000000u);
    f4a2500(M32(0x21920e8u));
    f4a23b0(0xffffffffu);
    f4a1e40(0, 0, 0, 0, M32(0x51a634u), M32(0x51a638u));
    f459cc0(0x8c, 0x28, 0x208, ((int32_t)cVar3 + 4) * 0x14);
    f4a2430(M32(0x21e7130u));
    f4a23b0(0xfff5f5ffu);
    f4a2550(3);
    f4a1f00(M32(0x51a634u) / 2, 0x3c, 0x2399d41u + (uint32_t)bVar7 * 16);
    iVar1 = 0x50;
    uStack_4c = 3;
    iStack_48 = 0xc;
    iStack_44 = 3;
    do {
        bVar7 = 0;
        uint32_t puVar5 = 0x535ef0u;
        n = 0xf;
        do {
            if (((local_50 >> (bVar7 & 0x1f)) & 3u) == uStack_4c) {
                f4b8b92(SCR_BUF64, 0x529558u, M32(puVar5), M32(0x5360d0u + (uint32_t)iStack_48));
                f4a1f00(M32(0x51a634u) / 2, iVar1, SCR_BUF64);
                iVar1 += 0x14;
            }
            bVar7 = (uint8_t)(bVar7 + 2);
            puVar5 += 4;
            n--;
        } while (n != 0);
        uStack_4c--;
        iStack_48 -= 4;
        iStack_44--;
    } while (iStack_44 != 0);
    f4a2730();
    f4a2620();
    f4a1f80(1);
    (void)n;
    return 0;
}

/* 0x430a80  Ghidra FUN_00430a80: lay a mark on the ground: the square of half side param_3 around
   (param_1, param_2) is cut along the 0x400 grid; each piece gets two trail records (type 0 and 1) with
   their vertices (x, z, xi, zi, u, v), appended to the list of the nearest player's castle.  param_2 is an
   integer (Ghidra shows a float).  tv is the stack slot the original reuses for the floats it carries on. */
void f430a80(int32_t param_1, int32_t param_2, uint32_t param_3) {
    uint32_t uVar1, uVar9, uVar10, uVar11, uVar12, uVar13, uVar14, uVar15, uVar16, uVar17, uVar18, uVar21,
        uVar24, uVar26, uVar27, uVar28, right = 0;
    int32_t iVar19, iVar20, iVar23, iVar25, iVar29, local_28, local_30, local_40 = 0;
    int bVar2, bVar7, bVar8, bVar30;
    float fVar3, fVar4, fVar5, fVar6, local_68 = 0, local_50 = 0, local_4c = 0, tv = 0;
    uint32_t local_64;

  iVar29 = param_2;
  uVar21 = param_2 - param_3;
  uVar26 = param_1 - param_3;
  uVar1 = param_1 + param_3;
  uVar11 = param_3 + param_2;
  if ((((-0x8001 < (int)uVar26) && (-0x8001 < (int)uVar21)) && ((int)uVar1 < 0x8000)) &&
     ((int)uVar11 < 0x8000)) {
    local_30 = 0;
    fVar3 = (float)(1.0 / (double)(int)(uVar1 - uVar26));
    {
        int32_t dx = (((int)MI16(0x237f47e) + (int)MI16(0x237f47c)) >> 1) - param_1;
        int32_t dy = (((int)MI16(0x237f482) + (int)MI16(0x237f480)) >> 1) - iVar29;
        uint32_t p;
        int32_t k = 1;
        float best = (float)((double)dx * dx + (double)dy * dy);
        for (p = 0x2380a88; p < 0x2384cac; p += 0x160c, k++) {
            double d;
            dx = ((MI16(p + 2) + MI16(p)) >> 1) - param_1;
            dy = ((MI16(p + 6) + MI16(p + 4)) >> 1) - iVar29;
            d = (double)dx * dx + (double)dy * dy;
            if (d < best) {
                local_30 = k;
                best = (float)d;
            }
        }
    }
    uVar9 = uVar21;
    while ((int)uVar9 < (int)uVar11) {
      uVar12 = uVar9 & 0xfffffc00;
      uVar13 = uVar12 + 0x400;
      uVar10 = uVar26;
      local_64 = uVar13;
      if ((int)uVar11 < (int)uVar13) {
        local_64 = uVar11;
      }
      while ((int)uVar10 < (int)uVar1) {
        uVar14 = uVar10 & 0xfffffc00;
        uVar15 = uVar14 + 0x400;
        right = uVar15;
        if ((int)uVar1 < (int)uVar15) {
          right = uVar1;
        }
        iVar29 = -1;
        uVar16 = (uVar10 ^ uVar9) & 0x3ff;
        iVar25 = -1;
        uVar17 = uVar16 ^ uVar9;
        if ((int)((uVar17 - local_64) + 0x400) < 0x401) {
          bVar8 = true;
          iVar29 = f4306b0();
          if (iVar29 == -1) {
            return;
          }
          iVar23 = iVar29 * 0x90;
          M32(0x53c6b0 + iVar23) = M32(0x2378c54);
          M32(0x53c6b8 + iVar23) = 0xff;
          M32(0x53c6bc + iVar23) = 0;
          MI32(0x53c6c0 + iVar23) =
               ((int)(uVar9 + 0x8000 & 0xfffffc07 | (int)(uVar10 + 0x8000) >> 7) >> 3) + 0x1020;
        }
        else {
          bVar8 = false;
        }
        uVar27 = uVar10 & 0x3ff;
        uVar18 = uVar9 & 0x3ff;
        iVar23 = right - uVar14;
        if ((int)((iVar23 - uVar18) + 0x400) < 0x401) {
          bVar7 = true;
        }
        else {
          bVar7 = false;
          iVar25 = f4306b0();
          if (iVar25 == -1) {
            return;
          }
          iVar19 = iVar25 * 0x90;
          M32(0x53c6b0 + iVar19) = M32(0x2378c54);
          M32(0x53c6b8 + iVar19) = 0xff;
          M32(0x53c6bc + iVar19) = 1;
          MI32(0x53c6c0 + iVar19) =
               ((int)(uVar9 + 0x8000 & 0xfffffc07 | (int)(uVar10 + 0x8000) >> 7) >> 3) + 0x1020;
        }
        iVar19 = uVar12 - uVar14;
        fVar4 = (float)(int)uVar10 * 0.01953125;
        bVar2 = (int)((iVar19 - local_64) + 0x400 + right) < 0x401;
        bVar30 = bVar8 != true;
        if (bVar30) {
          iVar20 = iVar25 * 0x90;
          MF(0x53c6c8 + iVar20) = fVar4;
          M32(0x53c6d0 + iVar20) = uVar27;
          local_50 = (float)(int)local_64 * 0.01953125;
          MF(0x53c6cc + iVar20) = local_50;
          local_68 = (float)(int)(uVar10 - uVar26) * fVar3;
          MF(0x53c6d8 + iVar20) = local_68;
          local_40 = local_64 - uVar12;
          MI32(0x53c6d4 + iVar20) = local_40;
          local_4c = (float)(int)(local_64 - uVar21) * fVar3;
          MF(0x53c6dc + iVar20) = local_4c;
        }
        else {
          iVar20 = iVar29 * 0x90;
          MF(0x53c6c8 + iVar20) = fVar4;
          M32(0x53c6d0 + iVar20) = uVar27;
          local_50 = (float)(int)local_64 * 0.01953125;
          MF(0x53c6cc + iVar20) = local_50;
          local_68 = (float)(int)(uVar10 - uVar26) * fVar3;
          MF(0x53c6d8 + iVar20) = local_68;
          local_40 = local_64 - uVar12;
          MI32(0x53c6d4 + iVar20) = local_40;
          local_4c = (float)(int)(local_64 - uVar21) * fVar3;
          MF(0x53c6dc + iVar20) = local_4c;
        }
        uVar28 = (uint32_t)bVar30;
        uVar24 = (uint32_t)!bVar30;
        bVar30 = !bVar30;
        if ((int)((uVar27 - uVar18) + 0x400) < 0x401) {
          iVar20 = (uVar24 + iVar29 * 6) * 0x18;
          MF(0x53c6c8 + iVar20) = fVar4;
          tv = (float)(int)uVar9 * 0.01953125;
          MF(0x53c6cc + iVar20) = tv;
          MF(0x53c6d8 + iVar20) = local_68;
          uVar24 = uVar24 + 1;
          M32(0x53c6d0 + iVar20) = uVar27;
          local_68 = (float)(int)(uVar9 - uVar21) * fVar3;
          MF(0x53c6dc + iVar20) = local_68;
          M32(0x53c6d4 + iVar20) = uVar18;
        }
        else {
          if (bVar30) {
            iVar20 = (iVar29 * 6 + 1) * 0x18;
            MF(0x53c6c8 + iVar20) = fVar4;
            MF(0x53c6d8 + iVar20) = local_68;
            MF(0x53c6cc + iVar20) = (float)(int)uVar17 * 0.01953125;
            M32(0x53c6d0 + iVar20) = uVar27;
            M32(0x53c6d4 + iVar20) = uVar27;
            fVar5 = (float)(int)(uVar17 - uVar21) * fVar3;
            MF(0x53c6dc + iVar20) = fVar5;
            if (uVar27 != 0) {
              uVar24 = 2;
            }
            iVar20 = iVar25 * 0x90;
            uVar28 = 1;
            MF(0x53c6c8 + iVar20) = fVar4;
            MF(0x53c6cc + iVar20) = (float)(int)uVar17 * 0.01953125;
            MF(0x53c6d8 + iVar20) = local_68;
            M32(0x53c6d0 + iVar20) = uVar27;
            MF(0x53c6dc + iVar20) = fVar5;
            M32(0x53c6d4 + iVar20) = uVar27;
            iVar20 = (iVar25 * 6 + 1) * 0x18;
            MF(0x53c6c8 + iVar20) = fVar4;
            tv = (float)(int)uVar9 * 0.01953125;
            MF(0x53c6cc + iVar20) = tv;
            MF(0x53c6d8 + iVar20) = local_68;
          }
          else {
            iVar20 = (uVar28 + iVar25 * 6) * 0x18;
            MF(0x53c6c8 + iVar20) = fVar4;
            tv = (float)(int)uVar9 * 0.01953125;
            MF(0x53c6cc + iVar20) = tv;
            MF(0x53c6d8 + iVar20) = local_68;
          }
          local_28 = uVar9 - uVar21;
          local_68 = (float)local_28 * fVar3;
          uVar28 = uVar28 + 1;
          MF(0x53c6dc + iVar20) = local_68;
          M32(0x53c6d0 + iVar20) = uVar27;
          M32(0x53c6d4 + iVar20) = uVar18;
          bVar30 = false;
        }
        if (bVar7) {
          fVar4 = (float)(int)right * 0.01953125;
          iVar20 = (uVar24 + iVar29 * 6) * 0x18;
          MF(0x53c6c8 + iVar20) = fVar4;
          MF(0x53c6cc + iVar20) = tv;
          M32(0x53c6d4 + iVar20) = uVar18;
          uVar24 = uVar24 + 1;
          tv = (float)(int)(right - uVar26) * fVar3;
          MF(0x53c6d8 + iVar20) = tv;
          MF(0x53c6dc + iVar20) = local_68;
          MI32(0x53c6d0 + iVar20) = iVar23;
          bVar7 = true;
        }
        else {
          if (bVar30) {
            uVar16 = uVar16 ^ uVar10;
            fVar4 = (float)(int)uVar16 * 0.01953125;
            iVar20 = (uVar24 + iVar29 * 6) * 0x18;
            MF(0x53c6c8 + iVar20) = fVar4;
            MF(0x53c6cc + iVar20) = tv;
            M32(0x53c6d0 + iVar20) = uVar18;
            MF(0x53c6dc + iVar20) = local_68;
            M32(0x53c6d4 + iVar20) = uVar18;
            fVar5 = (float)(int)(uVar16 - uVar26) * fVar3;
            MF(0x53c6d8 + iVar20) = fVar5;
            if (uVar18 != 0) {
              uVar24 = uVar24 + 1;
            }
            iVar20 = (iVar25 * 6 + uVar28) * 0x18;
            uVar28 = uVar28 + 1;
            MF(0x53c6c8 + iVar20) = fVar4;
            MF(0x53c6cc + iVar20) = tv;
            MF(0x53c6d8 + iVar20) = fVar5;
            M32(0x53c6d0 + iVar20) = uVar18;
            M32(0x53c6d4 + iVar20) = uVar18;
            MF(0x53c6dc + iVar20) = local_68;
            fVar4 = (float)(int)right * 0.01953125;
            iVar20 = (iVar25 * 6 + uVar28) * 0x18;
            MF(0x53c6c8 + iVar20) = fVar4;
            MF(0x53c6cc + iVar20) = tv;
            tv = (float)(int)(right - uVar26) * fVar3;
            MF(0x53c6d8 + iVar20) = tv;
            MF(0x53c6dc + iVar20) = local_68;
            MI32(0x53c6d0 + iVar20) = iVar23;
          }
          else {
            fVar4 = (float)(int)right * 0.01953125;
            iVar20 = (uVar28 + iVar25 * 6) * 0x18;
            MF(0x53c6c8 + iVar20) = fVar4;
            MF(0x53c6cc + iVar20) = tv;
            tv = (float)(int)(right - uVar26) * fVar3;
            MF(0x53c6d8 + iVar20) = tv;
            MF(0x53c6dc + iVar20) = local_68;
            MI32(0x53c6d0 + iVar20) = iVar23;
          }
          M32(0x53c6d4 + iVar20) = uVar18;
          uVar28 = uVar28 + 1;
          bVar7 = false;
        }
        if (bVar2) {
          if (bVar7) {
            iVar19 = uVar24 + iVar29 * 6;
            uVar24 = uVar24 + 1;
            goto LAB_0043146c;
          }
          iVar20 = (iVar29 * 6 + uVar24) * 0x18;
          MF(0x53c6c8 + iVar20) = fVar4;
          MF(0x53c6d8 + iVar20) = tv;
          fVar5 = (float)(int)(right + iVar19) * 0.01953125;
          MI32(0x53c6d0 + iVar20) = iVar23;
          MF(0x53c6cc + iVar20) = fVar5;
          MI32(0x53c6d4 + iVar20) = iVar23;
          fVar6 = (float)(int)((iVar19 - uVar21) + right) * fVar3;
          MF(0x53c6dc + iVar20) = fVar6;
          if (iVar23 != 0x400) {
            uVar24 = uVar24 + 1;
          }
          iVar19 = (uVar28 + iVar25 * 6) * 0x18;
          uVar28 = uVar28 + 1;
          MF(0x53c6c8 + iVar19) = fVar4;
          MF(0x53c6cc + iVar19) = fVar5;
          MF(0x53c6d8 + iVar19) = tv;
          MF(0x53c6dc + iVar19) = fVar6;
          MI32(0x53c6d0 + iVar19) = iVar23;
          MI32(0x53c6d4 + iVar19) = iVar23;
          iVar19 = (iVar29 * 6 + uVar24) * 0x18;
          uVar24 = uVar24 + 1;
          MF(0x53c6c8 + iVar19) = fVar4;
          MF(0x53c6cc + iVar19) = local_50;
          MF(0x53c6d8 + iVar19) = tv;
          MF(0x53c6dc + iVar19) = local_4c;
          MI32(0x53c6d0 + iVar19) = iVar23;
        }
        else {
          iVar19 = uVar28 + iVar25 * 6;
          uVar28 = uVar28 + 1;
LAB_0043146c:
          iVar19 = iVar19 * 0x18;
          MF(0x53c6c8 + iVar19) = fVar4;
          MF(0x53c6cc + iVar19) = local_50;
          MF(0x53c6d8 + iVar19) = tv;
          MF(0x53c6dc + iVar19) = local_4c;
          MI32(0x53c6d0 + iVar19) = iVar23;
        }
        MI32(0x53c6d4 + iVar19) = local_40;
        if (bVar8 != bVar2) {
          fVar4 = (float)(int)(local_64 + (uVar14 - uVar12)) * 0.01953125;
          iVar23 = (uVar24 + iVar29 * 6) * 0x18;
          MF(0x53c6c8 + iVar23) = fVar4;
          MF(0x53c6cc + iVar23) = local_50;
          fVar5 = (float)(int)(((uVar14 - uVar12) - uVar26) + local_64) * fVar3;
          MF(0x53c6d8 + iVar23) = fVar5;
          MF(0x53c6dc + iVar23) = local_4c;
          MI32(0x53c6d0 + iVar23) = local_40;
          MI32(0x53c6d4 + iVar23) = local_40;
          if ((MI32(0x53c6d0 + iVar23) != 0x400) || (local_40 != 0x400)) {
            uVar24 = uVar24 + 1;
          }
          iVar23 = (uVar28 + iVar25 * 6) * 0x18;
          MF(0x53c6c8 + iVar23) = fVar4;
          MF(0x53c6cc + iVar23) = local_50;
          MF(0x53c6d8 + iVar23) = fVar5;
          MF(0x53c6dc + iVar23) = local_4c;
          MI32(0x53c6d0 + iVar23) = local_40;
          MI32(0x53c6d4 + iVar23) = local_40;
          if ((MI32(0x53c6d0 + iVar23) != 0x400) || (local_40 != 0x400)) {
            uVar28 = uVar28 + 1;
          }
        }
        if (iVar29 != -1) {
          M32(0x53c6c4 + iVar29 * 0x90) = uVar24;
          f430740(local_30,iVar29);
        }
        uVar10 = uVar15;
        if (iVar25 != -1) {
          M32(0x53c6c4 + iVar25 * 0x90) = uVar28;
          f430740(local_30,iVar25);
        }
      }
      uVar9 = uVar13;
    }
  }
}

/* ---- not translated yet: trap when run (see the notes file for why each is open) ---- */

uint32_t f4a2480();
/* 0x431610  Ghidra FUN_00431610 : walks a node tree (sibling +0x10, child +0x18) and draws the textured
   model of every active node; the nodes of the local player also get the pulsing highlight. */
void f431610(int32_t param_1) {
    uint32_t node = (uint32_t)param_1;
    for (; node != 0; node = M32(node + 0x10u)) {
        if ((M32(node + 8u) & 0xfffff000u) == 0xb1ec000u && (M32(node + 0xd8u) & 0x800000u) == 0) {
            uint32_t idx, mesh, alt, k, tex;
            f4a1b90(node);
            idx = M32(node + 8u) & 0x7ffu;
            mesh = M32(0x221eb50u + idx * 4u);
            if (mesh != 0 && (M8(node + 0xd8u) & 0x10) == 0) {
                alt = M32(0x221e250u + idx * 4u);
                tex = 0;
                if (alt == 0) {
                    tex = mesh;
                } else {
                    double x = MF(node + 0xb0u), y = MF(node + 0xb4u), z = MF(node + 0xb8u);
                    if (sqrt(x * x + y * y + z * z) <= (double)MF(0x221ddd0u + idx * 4u)) tex = mesh;
                }
                if (tex != 0) {
                    f4a19e0(tex, 0x53c520u, 100);
                    k = M32(node + 8u) & 0x7ffu;
                    if (k > 0xf5 && k < 0x101) M32(0x53c524u) = M32(0x21e714cu) + 0x3cu;
                    f4a19d0(M32(0x221eb50u + idx * 4u), 0x53c520u);
                } else {
                    f4a19e0(alt, 0x53c520u, 100);
                    f4a19d0(M32(0x221e250u + idx * 4u), 0x53c520u);
                }
                if (M32(node + 0x114u) == M32(0x561484u) && M8(0x239b377u) != 4 && M8(0x239b377u) != 3
                    && M8(0x239b377u) != 6) {
                    int32_t a = (int32_t)((double)MF(0x21e7144u) * (double)4096.0f + (double)1024.0f);
                    uint16_t w = M16(M32(0x2385498u) + ((uint32_t)a & 0xfffu) * 2u);
                    uint32_t v = (uint32_t)(uint8_t)((uint8_t)(w >> 7) + 0x40);
                    f4a2480(M32(0x2191eb8u), 0);
                    f4a2490((((v * M32(0x51a818u) >> 8 & 0xffu) | 0xffffff00u) << 8 | (v * M32(0x51a81cu) >> 8 & 0xffu)) << 8
                            | (v * M32(0x51a820u) >> 8 & 0xffu));
                    f4a22e0(3);
                    for (k = 0; k < 9; k++) M32(0x53c520u + k * 4u) = 0;
                    if (M32(0x221e6d0u + idx * 4u) != 0) f4a19d0(M32(0x221e6d0u + idx * 4u), 0x53c520u);
                    f4a22e0(1);
                    f4a2480(M32(0x2191eb8u), M32(0x51a68cu) | 0xff000000u);
                    f4a2490(M32(0x51a690u) | 0xff000000u);
                }
                if (M32(node + 0x114u) == 0x40fffu && M8(0x239b377u) == 3) {
                    f4a2480(M32(0x2191eb8u), 0);
                    f4a2490(M8(0x23a383bu) == 2 ? M32(0x51a9c4u) : M32(0x51a9c8u));
                    f4a22e0(3);
                    for (k = 0; k < 9; k++) M32(0x53c520u + k * 4u) = 0;
                    if (M32(0x221e6d0u + idx * 4u) != 0) f4a19d0(M32(0x221e6d0u + idx * 4u), 0x53c520u);
                    f4a22e0(1);
                    f4a2480(M32(0x2191eb8u), M32(0x51a68cu) | 0xff000000u);
                    f4a2490(M32(0x51a690u) | 0xff000000u);
                }
            }
        }
        if (M32(node + 0x18u) != 0) f431610((int32_t)M32(node + 0x18u));
    }
}

uint32_t f49f560(), f49e9a0(), f406720(), f4a1df0(), f4a2680(), f4a94d0(), f4aa7d0(), f4aacc0(), f4d2f8d(), f4a1a00(), f411ee0(), f411ef0();
uint32_t arc_CreateFile(uint32_t, uint32_t);
void arc_Read(uint32_t, uint32_t, uint32_t);
void arc_ReleaseFile(uint32_t);
#define ROWS 0x26ffd00u        /* the 0x600 bytes read from Gradients.raw (a stack buffer) */
#define NAMEOBJ 0x26ffcf0u     /* the local CString */
/* 0x431ae0: loads the gradient, sky and particle data and every model and shadow model of the battle view */
uint32_t f431ae0(void) {
    static const uint32_t ring[9] = { 0xbe8f5c29, 0, 0x3da3d70a, 0x3e4ccccd, 0x3eb851ec,
                                      0x3f0f5c29, 0x3f4ccccd, 0x3f6b851f, 0x3f800000 };
    uint32_t file, p, obj;
    int i, j;

    M32(NAMEOBJ) = M32(0x53736c);    /* a local CString, empty */
    M32(0x2378c54) = 0;
    memset(arena + 0x21920e8, 0, 0x30);
    f49f560();
    imp_SKDN_Init(M32(0x2191e64));
    f49e9a0();
    M32(0x218f218) = 0x3fb33333;
    M32(0x218f21c) = 0xbfaccccd;
    M32(0x218f220) = 0x40c7ae14;
    M32(0x218f224) = 0x3fb33333;
    M32(0x218f228) = 0xbfaccccd;
    M32(0x218f22c) = 0x40c7ae14;
    M32(0x218f230) = 0x3fcf5c29;
    M32(0x218f234) = 0xbff33333;
    M32(0x218f238) = 0x40dccccd;
    M32(0x218f23c) = 0x3fc3d70a;
    M32(0x218f240) = 0xbff1eb85;
    M32(0x218f244) = 0x40df5c29;
    M32(0x218f248) = 0x3fd70a3d;
    M32(0x218f24c) = 0xc0033333;
    M32(0x218f250) = 0x410d1eb8;
    M32(0x218f284) = 0;
    M32(0x218f288) = 0x3fc3d70a;
    M32(0x218f28c) = 0;
    M32(0x218f290) = 0;
    M32(0x218f294) = 0x3fc3d70a;
    M32(0x218f298) = 0;
    M32(0x218f29c) = 0x3f8b851f;
    M32(0x218f2a0) = 0xbff9999a;
    M32(0x218f2a4) = 0x41080000;
    M32(0x218f2a8) = 0x3ee147ae;
    M32(0x218f2ac) = 0xbf9d70a4;
    M32(0x218f2b0) = 0x40666666;
    M32(0x218f2b4) = 0x3f3ae148;
    M32(0x218f2b8) = 0xbfa147ae;
    M32(0x218f2bc) = 0x406c28f6;
    M32(0x218f2c0) = 0x3f147ae1;
    M32(0x218f2c4) = 0xbfa8f5c3;
    M32(0x218f2c8) = 0x40647ae1;
    M32(0x218f2cc) = 0x3fab851f;
    M32(0x218f2d0) = 0xc02b851f;
    M32(0x218f2d4) = 0x4107851f;
    M32(0x218f2d8) = 0x3fe6872b;
    M32(0x218f2dc) = 0xc037ae14;
    M32(0x218f2e0) = 0x40a80000;
    M32(0x218f2e4) = 0x3f451eb8;
    M32(0x218f2e8) = 0xbfd5c28f;
    M32(0x218f2ec) = 0x4079999a;

    file = arc_CreateFile(M32(0x2191e50), 0x52862c);    /* Data\sinelist.dat */
    if (file != 0) {
        arc_Read(file, 0x2188af0, 0x2000);
        arc_ReleaseFile(file);
    }
    M32(0x2385498) = 0x2188af0;
    f406720();

    file = arc_CreateFile(M32(0x2191e50), 0x52860c);    /* Images\Special\Gradients.raw */
    if (file != 0) {
        arc_Read(file, ROWS, 0x600);
        arc_ReleaseFile(file);
    }
    /* two palettes of 256 RGB triples; the top byte of every entry becomes 0xff */
    for (i = 0; i < 0x100; i++) {
        const uint8_t *c = arena + ROWS + i * 3;
        M32(0x560918 + i * 4) = 0xff000000u | (uint32_t)c[0] << 16 | (uint32_t)c[1] << 8 | c[2];
        M32(0x560d18 + i * 4) = 0xff000000u | (uint32_t)c[0x300] << 16 | (uint32_t)c[0x301] << 8 | c[0x302];
    }

    file = arc_CreateFile(M32(0x2191e50), 0x5285e8);    /* Images\Special\Plateauerhellung */
    if (file != 0) {
        arc_Read(file, 0x2173a40, 0x90);
        arc_ReleaseFile(file);
    }
    M32(0x2191ff8) = f4a1df0();
    M32(M32(0x2191ff8) + 0xd8) = 2;
    M32(0x2192008) = f4a1df0();
    M32(M32(0x2192008) + 0xd8) = 2;
    M32(0x2192014) = f4a1df0();
    M32(M32(0x2192014) + 0xd8) = 2;
    M32(0x218fc88) = 0x40;
    f4a2680(0x218fc88);
    M32(0x2191e5c) = M32(0x218fcc4);
    f4a2560(1);

    /* the sky dome: 9 rings of 32 points (x, y, z) */
    for (i = 0; i < 9; i++) {
        uint32_t out = 0x571494 + (uint32_t)i * 0x180;
        float v;
        double r, angle = MF(0x4edaa0);
        memcpy(&v, &ring[i], 4);
        r = sqrt((double)MF(0x4edab0) - (double)v * v) * (double)MF(0x4edcfc);
        if (i == 0 || i == 8)
            r = MF(0x4edaa0);
        for (j = 0; j < 32; j++, out += 12) {
            MF(out - 4) = (float)(sin(angle) * r);
            MF(out) = (float)((double)v * MF(0x4edcf8) + MF(0x4edcf4));
            MF(out + 4) = (float)(cos(angle) * r);
            angle += MF(0x4edad8);
        }
    }

    f4a94d0();
    f4aa7d0(0x5611a8, 100);
    f4aacc0(0x561118, 0x19);
    M32(0x2192074) = f4a2160(0x5285d0, 0x33, 0x1b);             /* moon */
    M32(0x2192078) = f4a2160(0x5285b4, 0x34, 0x3000018);        /* stars 1 to 4 */
    M32(0x219207c) = f4a2160(0x528598, 0x35, 0x3000018);
    M32(0x2192080) = f4a2160(0x52857c, 0x36, 0x3000018);
    M32(0x2192084) = f4a2160(0x528560, 0x37, 0x3000018);

    for (i = 0; i < 0x3c; i++) {
        f4d2f8d(NAMEOBJ, M32(0x51d5c8 + i * 4));
        if (strcmp((const char *)(arena + M32(NAMEOBJ)), (const char *)(arena + 0x21e71ec)) == 0)
            M32(0x218eef0 + i * 4) = 0;
        else if (M32(0x518e30) == 0x20)
            M32(0x218eef0 + i * 4) = f4a2160(M32(0x51d5c8 + i * 4), 100 + i, M32(0x51d6b8 + i * 4) | 0x10000);
        else
            M32(0x218eef0 + i * 4) = f4a2160(M32(0x51d5c8 + i * 4), 100 + i, M32(0x51d6b8 + i * 4));
        M32(0x2378ab0 + i * 4) = 100 + i;
    }
    for (i = 0; i < 9; i++)
        M32(0x218efe0 + i * 4) = f4a2110(M32(0x51d5a0 + i * 4), 0, 0, 0x40c38800);
    for (i = 0; i < 10; i++)
        M32(0x2378a84 + i * 4) = 0x96 + i;
    M32(0x2192088) = f4a2160(0x528540, 0x5a, 0x1000018);

    memset(arena + 0x221d950, 0, 0x47c);
    memset(arena + 0x221e6d0, 0, 0x47c);
    memset(arena + 0x221eb50, 0, 0x47c);
    M32(0x221ddc8) = f4a2110(0x52851c, 0x21e, 0, 0x40c38800);
    M32(0x221d950) = f4a2110(0x5284f8, 0x100, 0, 0x40c38800);
    M32(0x221d954) = f4a2110(0x5284d4, 0x101, 0, 0x40c38800);
    M32(0x221d958) = f4a2110(0x5284b0, 0x102, 0, 0x40c38800);
    M32(0x221d95c) = f4a2110(0x528488, 0x103, 0, 0x40c38800);
    M32(0x221d960) = f4a2110(0x5284b0, 0x104, 0, 0x40c38800);
    M32(0x221d964) = f4a2110(0x5284b0, 0x105, 0, 0x40c38800);
    M32(0x221d968) = f4a2110(0x528464, 0x106, 0, 0x40c38800);
    M32(0x221d96c) = f4a2110(0x528440, 0x107, 0, 0x40c38800);
    M32(0x221d970) = f4a2110(0x52841c, 0x108, 0, 0x40c38800);
    M32(0x221d974) = f4a2110(0x5283f4, 0x109, 0, 0x40c38800);
    M32(0x221d978) = f4a2110(0x52841c, 0x10a, 0, 0x40c38800);
    M32(0x221d97c) = f4a2110(0x52841c, 0x10b, 0, 0x40c38800);
    M32(0x221d980) = f4a2110(0x5283d0, 0x10c, 0, 0x40c38800);
    M32(0x221d984) = f4a2110(0x5283ac, 0x10d, 0, 0x40c38800);
    M32(0x221d998) = f4a2110(0x52851c, 0x112, 0, 0x40c38800);
    M32(0x221d99c) = f4a2110(0x52838c, 0x113, 0, 0x40c38800);
    M32(0x221d9a0) = f4a2110(0x528368, 0x114, 0, 0x40c38800);
    M32(0x221d9a4) = f4a2110(0x528344, 0x115, 0, 0x40c38800);
    M32(0x221d9a8) = f4a2110(0x528324, 0x116, 0, 0x40c38800);
    M32(0x221d9b0) = f4a2110(0x528300, 0x118, 0, 0x40c38800);
    M32(0x221d9b4) = f4a2110(0x5282dc, 0x119, 0, 0x40c38800);
    M32(0x221d9b8) = f4a2110(0x5282bc, 0x11a, 0, 0x40c38800);
    M32(0x221d9bc) = f4a2110(0x528298, 0x11b, 0, 0x40c38800);
    M32(0x221d9c0) = f4a2110(0x528278, 0x11c, 0, 0x40c38800);
    M32(0x221d9c4) = f4a2110(0x528258, 0x11d, 0, 0x40c38800);
    M32(0x221dd10) = f4a2110(0x528238, 0x19a, 0, 0x40c38800);
    M32(0x221dbbc) = f4a2110(0x528238, 0x19b, 0, 0x40c38800);
    M32(0x221dbc0) = f4a2110(0x528218, 0x19c, 0, 0x40c38800);
    M32(0x221dbc4) = f4a2110(0x5281f8, 0x19d, 0, 0x40c38800);
    M32(0x221dbc8) = f4a2110(0x5281d4, 0x19e, 0, 0x40c38800);
    M32(0x221dbcc) = f4a2110(0x5281b0, 0x19f, 0, 0x40c38800);
    M32(0x221dbd0) = f4a2110(0x52818c, 0x1a0, 0, 0x40c38800);
    M32(0x221dbd4) = f4a2110(0x528168, 0x1a1, 0, 0x40c38800);
    M32(0x221dbd8) = f4a2110(0x528144, 0x1a2, 0, 0x40c38800);
    M32(0x221dbdc) = f4a2110(0x528120, 0x1a3, 0, 0x40c38800);
    M32(0x221dbe0) = f4a2110(0x5280fc, 0x1a4, 0, 0x40c38800);
    M32(0x221dbe4) = f4a2110(0x5280d8, 0x1a5, 0, 0x40c38800);
    M32(0x221dbe8) = f4a2110(0x5280b4, 0x1a6, 0, 0x40c38800);
    M32(0x221dbec) = f4a2110(0x52808c, 0x1a7, 0, 0x40c38800);
    M32(0x221dbf0) = f4a2110(0x528064, 0x1a8, 0, 0x40c38800);
    M32(0x221dbf4) = f4a2110(0x52803c, 0x1a9, 0, 0x40c38800);
    M32(0x221dbf8) = f4a2110(0x5280fc, 0x1aa, 0, 0x40c38800);
    M32(0x221dbfc) = f4a2110(0x5280d8, 0x1ab, 0, 0x40c38800);
    M32(0x221dc00) = f4a2110(0x5280b4, 0x1ac, 0, 0x40c38800);
    M32(0x221dc04) = f4a2110(0x5280fc, 0x1ad, 0, 0x40c38800);
    M32(0x221dc08) = f4a2110(0x5280d8, 0x1ae, 0, 0x40c38800);
    M32(0x221dc0c) = f4a2110(0x5280b4, 0x1af, 0, 0x40c38800);
    M32(0x221dc10) = f4a2110(0x528018, 0x1b0, 0, 0x40c38800);
    M32(0x221dc14) = f4a2110(0x527ff4, 0x1b1, 0, 0x40c38800);
    M32(0x221dc18) = f4a2110(0x527fd0, 0x1b2, 0, 0x40c38800);
    M32(0x221dc1c) = f4a2110(0x527fac, 0x1b3, 0, 0x40c38800);
    M32(0x221dc20) = f4a2110(0x527f88, 0x1b4, 0, 0x40c38800);
    M32(0x221dc24) = f4a2110(0x527f64, 0x1b5, 0, 0x40c38800);
    M32(0x221dc28) = f4a2110(0x527f40, 0x1b6, 0, 0x40c38800);
    M32(0x221dc2c) = f4a2110(0x527f1c, 0x1b7, 0, 0x40c38800);
    M32(0x221dc30) = f4a2110(0x527ef8, 0x1b8, 0, 0x40c38800);
    M32(0x221dc34) = f4a2110(0x527ed0, 0x1b9, 0, 0x40c38800);
    M32(0x221dc38) = f4a2110(0x527ea8, 0x1ba, 0, 0x40c38800);
    M32(0x221dc3c) = f4a2110(0x527e80, 0x1bb, 0, 0x40c38800);
    M32(0x221dc40) = f4a2110(0x527f40, 0x1bc, 0, 0x40c38800);
    M32(0x221dc44) = f4a2110(0x527f1c, 0x1bd, 0, 0x40c38800);
    M32(0x221dc48) = f4a2110(0x527ef8, 0x1be, 0, 0x40c38800);
    M32(0x221dc4c) = f4a2110(0x527f40, 0x1bf, 0, 0x40c38800);
    M32(0x221dc50) = f4a2110(0x527f1c, 0x1c0, 0, 0x40c38800);
    M32(0x221dc54) = f4a2110(0x527ef8, 0x1c1, 0, 0x40c38800);
    M32(0x221dc58) = f4a2110(0x527e5c, 0x1c2, 0, 0x40c38800);
    M32(0x221dc5c) = f4a2110(0x527e38, 0x1c3, 0, 0x40c38800);
    M32(0x221dc60) = f4a2110(0x527e14, 0x1c4, 0, 0x40c38800);
    M32(0x221dc64) = f4a2110(0x527df0, 0x1c5, 0, 0x40c38800);
    M32(0x221dc68) = f4a2110(0x527dcc, 0x1c6, 0, 0x40c38800);
    M32(0x221dc6c) = f4a2110(0x527da8, 0x1c7, 0, 0x40c38800);
    M32(0x221d98c) = f4a2110(0x527d88, 0x10f, 0, 0x40c38800);
    M32(0x221dc7c) = f4a2110(0x527d88, 0x1cb, 0, 0x40c38800);
    M32(0x221dc80) = f4a2110(0x527d68, 0x1cc, 0, 0x40c38800);
    M32(0x221dc84) = f4a2110(0x527d48, 0x1cd, 0, 0x40c38800);
    M32(0x221dc88) = f4a2110(0x52851c, 0x1ce, 0, 0x40c38800);
    M32(0x221dc8c) = f4a2110(0x527d24, 0x1cf, 0, 0x40c38800);
    M32(0x221dc90) = f4a2110(0x527d00, 0x1d0, 0, 0x40c38800);
    M32(0x221dc94) = f4a2110(0x52838c, 0x1d1, 0, 0x40c38800);
    M32(0x221dc98) = f4a2110(0x527ce0, 0x1d2, 0, 0x40c38800);
    M32(0x221dc9c) = f4a2110(0x527cc0, 0x1d3, 0, 0x40c38800);
    M32(0x221dca0) = f4a2110(0x528368, 0x1d4, 0, 0x40c38800);
    M32(0x221dca4) = f4a2110(0x527c9c, 0x1d5, 0, 0x40c38800);
    M32(0x221dca8) = f4a2110(0x527c78, 0x1d6, 0, 0x40c38800);
    M32(0x221dcac) = f4a2110(0x528344, 0x1d7, 0, 0x40c38800);
    M32(0x221dcb0) = f4a2110(0x527c54, 0x1d8, 0, 0x40c38800);
    M32(0x221dcb4) = f4a2110(0x527c30, 0x1d9, 0, 0x40c38800);
    M32(0x221dcb8) = f4a2110(0x528324, 0x1da, 0, 0x40c38800);
    M32(0x221dcbc) = f4a2110(0x527c10, 0x1db, 0, 0x40c38800);
    M32(0x221dcc0) = f4a2110(0x527bf0, 0x1dc, 0, 0x40c38800);
    M32(0x221dcc4) = f4a2110(0x528300, 0x1dd, 0, 0x40c38800);
    M32(0x221dcc8) = f4a2110(0x527bcc, 0x1de, 0, 0x40c38800);
    M32(0x221dccc) = f4a2110(0x527ba8, 0x1df, 0, 0x40c38800);
    M32(0x221dcd0) = f4a2110(0x5282dc, 0x1e0, 0, 0x40c38800);
    M32(0x221dcd4) = f4a2110(0x527b84, 0x1e1, 0, 0x40c38800);
    M32(0x221dcd8) = f4a2110(0x527b60, 0x1e2, 0, 0x40c38800);
    M32(0x221dcdc) = f4a2110(0x5282bc, 0x1e3, 0, 0x40c38800);
    M32(0x221dce0) = f4a2110(0x527b40, 0x1e4, 0, 0x40c38800);
    M32(0x221dce4) = f4a2110(0x527b20, 0x1e5, 0, 0x40c38800);
    M32(0x221dce8) = f4a2110(0x528298, 0x1e6, 0, 0x40c38800);
    M32(0x221dcec) = f4a2110(0x527afc, 0x1e7, 0, 0x40c38800);
    M32(0x221dcf0) = f4a2110(0x527ad8, 0x1e8, 0, 0x40c38800);
    M32(0x221dcf4) = f4a2110(0x528278, 0x1e9, 0, 0x40c38800);
    M32(0x221dcf8) = f4a2110(0x527ab8, 0x1ea, 0, 0x40c38800);
    M32(0x221dcfc) = f4a2110(0x527a98, 0x1eb, 0, 0x40c38800);
    M32(0x221dd00) = f4a2110(0x528258, 0x1ec, 0, 0x40c38800);
    M32(0x221dd04) = f4a2110(0x528258, 0x1ed, 0, 0x40c38800);
    M32(0x221dd08) = f4a2110(0x527a78, 0x1ee, 0, 0x40c38800);
    M32(0x221dd0c) = f4a2110(0x527a58, 0x1ef, 0, 0x40c38800);
    M32(0x221d9d8) = f4a2110(0x527a30, 0x122, 0, 0x40c38800);
    M32(0x221d9dc) = f4a2110(0x527a08, 0x123, 0, 0x40c38800);
    M32(0x221d9e0) = f4a2110(0x5279e0, 0x124, 0, 0x40c38800);
    M32(0x221d9e4) = f4a2110(0x5279b8, 0x125, 0, 0x40c38800);
    M32(0x221d9e8) = f4a2110(0x527990, 0x126, 0, 0x40c38800);
    M32(0x221da04) = f4a2110(0x527958, 0x12d, 0, 0x40c38800);
    M32(0x221da14) = f4a2110(0x527930, 0x131, 0, 0x40c38800);
    M32(0x221da18) = f4a2110(0x527904, 0x132, 0, 0x40c38800);
    M32(0x221daec) = f4a2110(0x5278d4, 0x167, 0, 0x40c38800);
    M32(0x221dafc) = f4a2110(0x5278b0, 0x16b, 0, 0x40c38800);
    M32(0x221db00) = f4a2110(0x527888, 0x16c, 0, 0x40c38800);
    M32(0x221db14) = f4a2110(0x527864, 0x171, 0, 0x40c38800);
    M32(0x221db18) = f4a2110(0x52783c, 0x172, 0, 0x40c38800);
    M32(0x221db1c) = f4a2110(0x527814, 0x173, 0, 0x40c38800);
    M32(0x221db20) = f4a2110(0x5277ec, 0x174, 0, 0x40c38800);
    M32(0x221db28) = f4a2110(0x5277c0, 0x176, 0, 0x40c38800);
    M32(0x221db2c) = f4a2110(0x527798, 0x177, 0, 0x40c38800);
    M32(0x221db30) = f4a2110(0x527770, 0x178, 0, 0x40c38800);
    M32(0x221db34) = f4a2110(0x527748, 0x179, 0, 0x40c38800);
    M32(0x221db40) = f4a2110(0x527864, 0x17b, 0, 0x40c38800);
    M32(0x221db44) = f4a2110(0x52783c, 0x17d, 0, 0x40c38800);
    M32(0x221db48) = f4a2110(0x527814, 0x17e, 0, 0x40c38800);
    M32(0x221db4c) = f4a2110(0x52771c, 0x17e, 0, 0x40c38800);
    M32(0x221db50) = f4a2110(0x5276f4, 0x180, 0, 0x40c38800);
    M32(0x221db84) = f4a2110(0x5276cc, 0x18d, 0, 0x40c38800);
    M32(0x221db88) = f4a2110(0x5276a4, 0x18e, 0, 0x40c38800);
    M32(0x221db8c) = f4a2110(0x527680, 399, 0, 0x40c38800);
    M32(0x221efc8) = f4a1a00(0x52765c);
    M32(0x221eb50) = f4a1a00(0x527634);
    M32(0x221eb54) = f4a1a00(0x52760c);
    M32(0x221eb58) = f4a1a00(0x5275e4);
    M32(0x221eb5c) = f4a1a00(0x5275bc);
    M32(0x221eb60) = f4a1a00(0x527594);
    M32(0x221eb64) = f4a1a00(0x52756c);
    M32(0x221eb68) = f4a1a00(0x527544);
    M32(0x221eb6c) = f4a1a00(0x52751c);
    M32(0x221eb70) = f4a1a00(0x5274f4);
    M32(0x221eb74) = f4a1a00(0x5274cc);
    M32(0x221eb78) = f4a1a00(0x5274a4);
    M32(0x221eb7c) = f4a1a00(0x52747c);
    M32(0x221eb80) = f4a1a00(0x527458);
    M32(0x221eb84) = f4a1a00(0x527434);
    M32(0x221eb90) = f4a1a00(0x527410);
    M32(0x221eb94) = f4a1a00(0x5273ec);
    M32(0x221eb98) = f4a1a00(0x5273c8);
    M32(0x221eb9c) = f4a1a00(0x5273a8);
    M32(0x221eba0) = f4a1a00(0x527384);
    M32(0x221eba4) = f4a1a00(0x52735c);
    M32(0x221eba8) = f4a1a00(0x527338);
    M32(0x221ebb0) = f4a1a00(0x527310);
    M32(0x221ebb4) = f4a1a00(0x5272ec);
    M32(0x221ebb8) = f4a1a00(0x5272c8);
    M32(0x221ebbc) = f4a1a00(0x5272a4);
    M32(0x221ebc0) = f4a1a00(0x527284);
    M32(0x221ebc4) = f4a1a00(0x527264);
    M32(0x221ef10) = f4a1a00(0x527240);
    M32(0x221edbc) = f4a1a00(0x52721c);
    M32(0x221edc0) = f4a1a00(0x5271f8);
    M32(0x221edc4) = f4a1a00(0x5271d4);
    M32(0x221edc8) = f4a1a00(0x5271ac);
    M32(0x221edcc) = f4a1a00(0x527184);
    M32(0x221edd0) = f4a1a00(0x52715c);
    M32(0x221edd4) = f4a1a00(0x527134);
    M32(0x221edd8) = f4a1a00(0x52710c);
    M32(0x221eddc) = f4a1a00(0x5270e4);
    M32(0x221ede0) = f4a1a00(0x5270bc);
    M32(0x221ede4) = f4a1a00(0x527094);
    M32(0x221ede8) = f4a1a00(0x52706c);
    M32(0x221edec) = f4a1a00(0x527044);
    M32(0x221edf0) = f4a1a00(0x52701c);
    M32(0x221edf4) = f4a1a00(0x526ff4);
    M32(0x221edf8) = f4a1a00(0x526fcc);
    M32(0x221edfc) = f4a1a00(0x527094);
    M32(0x221ee00) = f4a1a00(0x52706c);
    M32(0x221ee04) = f4a1a00(0x526fa4);
    M32(0x221ee08) = f4a1a00(0x527094);
    M32(0x221ee0c) = f4a1a00(0x52706c);
    M32(0x221ee10) = f4a1a00(0x526f7c);
    M32(0x221ee14) = f4a1a00(0x526f54);
    M32(0x221ee18) = f4a1a00(0x526f2c);
    M32(0x221ee1c) = f4a1a00(0x526f04);
    M32(0x221ee20) = f4a1a00(0x526edc);
    M32(0x221ee24) = f4a1a00(0x526eb4);
    M32(0x221ee28) = f4a1a00(0x526e8c);
    M32(0x221ee2c) = f4a1a00(0x526e64);
    M32(0x221ee30) = f4a1a00(0x526e3c);
    M32(0x221ee34) = f4a1a00(0x526e14);
    M32(0x221ee38) = f4a1a00(0x526dec);
    M32(0x221ee3c) = f4a1a00(0x526dc4);
    M32(0x221ee40) = f4a1a00(0x526d9c);
    M32(0x221ee44) = f4a1a00(0x526e64);
    M32(0x221ee48) = f4a1a00(0x526e3c);
    M32(0x221ee4c) = f4a1a00(0x526d74);
    M32(0x221ee50) = f4a1a00(0x526e64);
    M32(0x221ee54) = f4a1a00(0x526e3c);
    M32(0x221ee58) = f4a1a00(0x526d50);
    M32(0x221ee5c) = f4a1a00(0x526d2c);
    M32(0x221ee60) = f4a1a00(0x526d08);
    M32(0x221ee64) = f4a1a00(0x526ce4);
    M32(0x221ee68) = f4a1a00(0x526cc0);
    M32(0x221ee6c) = f4a1a00(0x526c9c);
    M32(0x221eb8c) = f4a1a00(0x526c78);
    M32(0x221ee7c) = f4a1a00(0x526c54);
    M32(0x221ee80) = f4a1a00(0x526c30);
    M32(0x221ee84) = f4a1a00(0x526c0c);
    M32(0x221ee88) = f4a1a00(0x526be8);
    M32(0x221ee8c) = f4a1a00(0x526bc4);
    M32(0x221ee90) = f4a1a00(0x526ba0);
    M32(0x221ee94) = f4a1a00(0x526b80);
    M32(0x221ee98) = f4a1a00(0x526b60);
    M32(0x221ee9c) = f4a1a00(0x526b40);
    M32(0x221eea0) = f4a1a00(0x526b1c);
    M32(0x221eea4) = f4a1a00(0x526af8);
    M32(0x221eea8) = f4a1a00(0x526ad4);
    M32(0x221eeac) = f4a1a00(0x526aac);
    M32(0x221eeb0) = f4a1a00(0x526a84);
    M32(0x221eeb4) = f4a1a00(0x526a5c);
    M32(0x221eeb8) = f4a1a00(0x526a38);
    M32(0x221eebc) = f4a1a00(0x526a14);
    M32(0x221eec0) = f4a1a00(0x5269f0);
    M32(0x221eec4) = f4a1a00(0x5269c8);
    M32(0x221eec8) = f4a1a00(0x5269a0);
    M32(0x221eecc) = f4a1a00(0x526978);
    M32(0x221eed0) = f4a1a00(0x526954);
    M32(0x221eed4) = f4a1a00(0x526930);
    M32(0x221eed8) = f4a1a00(0x52690c);
    M32(0x221ef58) = f4a1a00(0x5268e0);
    M32(0x221ef5c) = f4a1a00(0x5268b4);
    M32(0x221ef60) = f4a1a00(0x526888);
    M32(0x221ef64) = f4a1a00(0x52685c);
    M32(0x221eedc) = f4a1a00(0x526838);
    M32(0x221eee0) = f4a1a00(0x526814);
    M32(0x221eee4) = f4a1a00(0x5267f0);
    M32(0x221eee8) = f4a1a00(0x5272a4);
    M32(0x221eeec) = f4a1a00(0x5267cc);
    M32(0x221eef0) = f4a1a00(0x5267a8);
    M32(0x221eef4) = f4a1a00(0x526788);
    M32(0x221eef8) = f4a1a00(0x526768);
    M32(0x221eefc) = f4a1a00(0x526748);
    M32(0x221ef00) = f4a1a00(0x526728);
    M32(0x221ef04) = f4a1a00(0x526708);
    M32(0x221ef08) = f4a1a00(0x5266e8);
    M32(0x221ef0c) = f4a1a00(0x5266c8);
    M32(0x221ef14) = f4a1a00(0x5266a0);
    M32(0x221ef18) = f4a1a00(0x526678);
    M32(0x221ef1c) = f4a1a00(0x526650);
    M32(0x221ef20) = f4a1a00(0x526628);
    M32(0x221ef24) = f4a1a00(0x526604);
    M32(0x221ef28) = f4a1a00(0x5265dc);
    M32(0x221ef2c) = f4a1a00(0x5265b4);
    M32(0x221ef30) = f4a1a00(0x52658c);
    M32(0x221ef34) = f4a1a00(0x526564);
    M32(0x221ef38) = f4a1a00(0x52653c);
    M32(0x221ef3c) = f4a1a00(0x526514);
    M32(0x221ef40) = f4a1a00(0x5264ec);
    M32(0x221ef44) = f4a1a00(0x5264c4);
    M32(0x221ef48) = f4a1a00(0x52649c);
    M32(0x221ef4c) = f4a1a00(0x526474);
    M32(0x221ef50) = f4a1a00(0x52644c);
    M32(0x221ef54) = f4a1a00(0x526428);
    M32(0x221ef68) = f4a1a00(0x526408);
    M32(0x221efa0) = f4a1a00(0x5263e0);
    M32(0x221efa4) = f4a1a00(0x5263b8);
    M32(0x221efa8) = f4a1a00(0x526394);
    M32(0x221ef6c) = f4a1a00(0x52636c);
    M32(0x221ef70) = f4a1a00(0x526348);
    M32(0x221efac) = f4a1a00(0x52631c);
    M32(0x221ef74) = f4a1a00(0x5262f0);
    M32(0x221efb0) = f4a1a00(0x5262c8);
    M32(0x221ef78) = f4a1a00(0x5262a4);
    M32(0x221efb4) = f4a1a00(0x526604);
    M32(0x221ef7c) = f4a1a00(0x52627c);
    M32(0x221ef80) = f4a1a00(0x526260);
    M32(0x221ef84) = f4a1a00(0x526244);
    M32(0x221ef88) = f4a1a00(0x526228);
    M32(0x221ef8c) = f4a1a00(0x52620c);
    M32(0x221ef90) = f4a1a00(0x5261e4);
    M32(0x221ef94) = f4a1a00(0x5261bc);
    M32(0x221ef98) = f4a1a00(0x526194);
    M32(0x221ef9c) = f4a1a00(0x526170);
    M32(0x221efb8) = f4a1a00(0x526150);
    M32(0x221efbc) = f4a1a00(0x52612c);
    M32(0x221efc0) = f4a1a00(0x52610c);
    M32(0x221efc4) = f4a1a00(0x5260e8);
    M32(0x221e250) = f4a1a00(0x5260bc);
    M32(0x221e4c8) = f4a1a00(0x526090);
    M32(0x221e4cc) = f4a1a00(0x526064);
    M32(0x221e4d0) = f4a1a00(0x526038);
    M32(0x221e254) = f4a1a00(0x52600c);
    M32(0x221e4d4) = f4a1a00(0x525fe0);
    M32(0x221e4d8) = f4a1a00(0x525fb4);
    M32(0x221e4dc) = f4a1a00(0x525f88);
    M32(0x221e258) = f4a1a00(0x525f5c);
    M32(0x221e4e0) = f4a1a00(0x525f30);
    M32(0x221e4e4) = f4a1a00(0x525f04);
    M32(0x221e4e8) = f4a1a00(0x525ed8);
    M32(0x221e25c) = f4a1a00(0x525eac);
    M32(0x221e4ec) = f4a1a00(0x525e80);
    M32(0x221e4f0) = f4a1a00(0x525e54);
    M32(0x221e4f4) = f4a1a00(0x525e28);
    M32(0x221e260) = f4a1a00(0x525dfc);
    M32(0x221e4f8) = f4a1a00(0x525dd0);
    M32(0x221e4fc) = f4a1a00(0x525f04);
    M32(0x221e500) = f4a1a00(0x525ed8);
    M32(0x221e264) = f4a1a00(0x525da4);
    M32(0x221e504) = f4a1a00(0x525d78);
    M32(0x221e508) = f4a1a00(0x525f04);
    M32(0x221e50c) = f4a1a00(0x525ed8);
    M32(0x221e268) = f4a1a00(0x525d4c);
    M32(0x221e510) = f4a1a00(0x525d20);
    M32(0x221e514) = f4a1a00(0x525cf4);
    M32(0x221e518) = f4a1a00(0x525cc8);
    M32(0x221e26c) = f4a1a00(0x525c9c);
    M32(0x221e51c) = f4a1a00(0x525c70);
    M32(0x221e520) = f4a1a00(0x525c44);
    M32(0x221e524) = f4a1a00(0x525c18);
    M32(0x221e270) = f4a1a00(0x525bec);
    M32(0x221e528) = f4a1a00(0x525bc0);
    M32(0x221e52c) = f4a1a00(0x525b94);
    M32(0x221e530) = f4a1a00(0x525b68);
    M32(0x221e274) = f4a1a00(0x525b3c);
    M32(0x221e534) = f4a1a00(0x525b10);
    M32(0x221e538) = f4a1a00(0x525ae4);
    M32(0x221e53c) = f4a1a00(0x525ab8);
    M32(0x221e278) = f4a1a00(0x525a8c);
    M32(0x221e540) = f4a1a00(0x525a60);
    M32(0x221e544) = f4a1a00(0x525b94);
    M32(0x221e548) = f4a1a00(0x525b68);
    M32(0x221e27c) = f4a1a00(0x525a34);
    M32(0x221e54c) = f4a1a00(0x525a08);
    M32(0x221e550) = f4a1a00(0x525b94);
    M32(0x221e554) = f4a1a00(0x525b68);
    M32(0x221e280) = f4a1a00(0x5259e0);
    M32(0x221e558) = f4a1a00(0x5259b8);
    M32(0x221e55c) = f4a1a00(0x525990);
    M32(0x221e560) = f4a1a00(0x525968);
    M32(0x221e284) = f4a1a00(0x525940);
    M32(0x221e564) = f4a1a00(0x525918);
    M32(0x221e568) = f4a1a00(0x5258f0);
    M32(0x221e56c) = f4a1a00(0x5258c8);
    M32(0x221e28c) = f4a1a00(0x5258a4);
    M32(0x221e57c) = f4a1a00(0x525880);
    M32(0x221e580) = f4a1a00(0x52585c);
    M32(0x221e584) = f4a1a00(0x525838);
    M32(0x221e614) = f4a1a00(0x5266a0);
    M32(0x221e618) = f4a1a00(0x526678);
    M32(0x221e61c) = f4a1a00(0x526650);
    M32(0x221e620) = f4a1a00(0x526628);
    M32(0x221ddd0) = 0x43fa0000;
    M32(0x221e048) = 0x43fa0000;
    M32(0x221e04c) = 0x43fa0000;
    M32(0x221e050) = 0x43fa0000;
    M32(0x221ddd4) = 0x43fa0000;
    M32(0x221e054) = 0x43fa0000;
    M32(0x221e058) = 0x43fa0000;
    M32(0x221e05c) = 0x43fa0000;
    M32(0x221ddd8) = 0x43fa0000;
    M32(0x221e060) = 0x43fa0000;
    M32(0x221e064) = 0x43fa0000;
    M32(0x221e068) = 0x43fa0000;
    M32(0x221dddc) = 0x43fa0000;
    M32(0x221e06c) = 0x43fa0000;
    M32(0x221e070) = 0x43fa0000;
    M32(0x221e074) = 0x43fa0000;
    M32(0x221dde0) = 0x43fa0000;
    M32(0x221e078) = 0x43fa0000;
    M32(0x221e07c) = 0x43fa0000;
    M32(0x221e080) = 0x43fa0000;
    M32(0x221dde4) = 0x43fa0000;
    M32(0x221e084) = 0x43fa0000;
    M32(0x221e088) = 0x43fa0000;
    M32(0x221e08c) = 0x43fa0000;
    M32(0x221dde8) = 0x43fa0000;
    M32(0x221e090) = 0x43fa0000;
    M32(0x221e094) = 0x43fa0000;
    M32(0x221e098) = 0x43fa0000;
    M32(0x221ddec) = 0x43fa0000;
    M32(0x221e09c) = 0x43fa0000;
    M32(0x221e0a0) = 0x43fa0000;
    M32(0x221e0a4) = 0x43fa0000;
    M32(0x221ddf0) = 0x43fa0000;
    M32(0x221e0a8) = 0x43fa0000;
    M32(0x221e0ac) = 0x43fa0000;
    M32(0x221e0b0) = 0x43fa0000;
    M32(0x221ddf4) = 0x43fa0000;
    M32(0x221e0b4) = 0x43fa0000;
    M32(0x221e0b8) = 0x43fa0000;
    M32(0x221e0bc) = 0x43fa0000;
    M32(0x221ddf8) = 0x43fa0000;
    M32(0x221e0c0) = 0x43fa0000;
    M32(0x221e0c4) = 0x43fa0000;
    M32(0x221e0c8) = 0x43fa0000;
    M32(0x221ddfc) = 0x43fa0000;
    M32(0x221e0cc) = 0x43fa0000;
    M32(0x221e0d0) = 0x43fa0000;
    M32(0x221e0d4) = 0x43fa0000;
    M32(0x221de00) = 0x43fa0000;
    M32(0x221e0d8) = 0x43fa0000;
    M32(0x221e0dc) = 0x43fa0000;
    M32(0x221e0e0) = 0x43fa0000;
    M32(0x221de04) = 0x43fa0000;
    M32(0x221e0e4) = 0x43fa0000;
    M32(0x221e0e8) = 0x43fa0000;
    M32(0x221e0ec) = 0x43fa0000;
    M32(0x221de0c) = 0x43fa0000;
    M32(0x221e0fc) = 0x43fa0000;
    M32(0x221e100) = 0x43fa0000;
    M32(0x221e104) = 0x43fa0000;
    M32(0x221e194) = 0x43fa0000;
    M32(0x221e198) = 0x43fa0000;
    M32(0x221e19c) = 0x43fa0000;
    M32(0x221e1a0) = 0x43fa0000;
    M32(0x221e6d0) = f4a1a00(0x525804);
    M32(0x221e6d4) = f4a1a00(0x5257d0);
    M32(0x221e6d8) = f4a1a00(0x52579c);
    M32(0x221e6dc) = f4a1a00(0x525768);
    M32(0x221e6e0) = f4a1a00(0x525734);
    M32(0x221e6e4) = f4a1a00(0x525700);
    M32(0x221e6e8) = f4a1a00(0x5256cc);
    M32(0x221e6ec) = f4a1a00(0x525698);
    M32(0x221e6f0) = f4a1a00(0x525664);
    M32(0x221e6f4) = f4a1a00(0x525630);
    M32(0x221e6f8) = f4a1a00(0x5255fc);
    M32(0x221e6fc) = f4a1a00(0x5255c8);
    M32(0x221e700) = f4a1a00(0x525598);
    M32(0x221e704) = f4a1a00(0x525568);
    M32(0x221e714) = f4a1a00(0x525538);
    M32(0x221e718) = f4a1a00(0x525508);
    M32(0x221e71c) = f4a1a00(0x5254dc);
    M32(0x221e720) = f4a1a00(0x5254ac);
    M32(0x221e724) = f4a1a00(0x525478);
    M32(0x221e728) = f4a1a00(0x525448);
    M32(0x221e730) = f4a1a00(0x525414);
    M32(0x221e734) = f4a1a00(0x5253e4);
    M32(0x221e738) = f4a1a00(0x5253b0);
    M32(0x221e73c) = f4a1a00(0x52537c);
    M32(0x221e740) = f4a1a00(0x525350);
    M32(0x221e744) = f4a1a00(0x525324);
    M32(0x221ea90) = f4a1a00(0x5252f4);
    M32(0x221e93c) = f4a1a00(0x5252c4);
    M32(0x221e940) = f4a1a00(0x525294);
    M32(0x221e944) = f4a1a00(0x525264);
    M32(0x221e948) = f4a1a00(0x525230);
    M32(0x221e94c) = f4a1a00(0x5251fc);
    M32(0x221e950) = f4a1a00(0x5251c8);
    M32(0x221e954) = f4a1a00(0x525194);
    M32(0x221e958) = f4a1a00(0x525160);
    M32(0x221e95c) = f4a1a00(0x52512c);
    M32(0x221e960) = f4a1a00(0x5250f8);
    M32(0x221e964) = f4a1a00(0x5250c4);
    M32(0x221e968) = f4a1a00(0x525090);
    M32(0x221e96c) = f4a1a00(0x52505c);
    M32(0x221e970) = f4a1a00(0x525028);
    M32(0x221e974) = f4a1a00(0x524ff4);
    M32(0x221e978) = f4a1a00(0x524fc0);
    M32(0x221e97c) = f4a1a00(0x5250c4);
    M32(0x221e980) = f4a1a00(0x525090);
    M32(0x221e984) = f4a1a00(0x524f8c);
    M32(0x221e988) = f4a1a00(0x5250c4);
    M32(0x221e98c) = f4a1a00(0x525090);
    M32(0x221e990) = f4a1a00(0x524f58);
    M32(0x221e994) = f4a1a00(0x524f24);
    M32(0x221e998) = f4a1a00(0x524ef0);
    M32(0x221e99c) = f4a1a00(0x524ebc);
    M32(0x221e9a0) = f4a1a00(0x524e88);
    M32(0x221e9a4) = f4a1a00(0x524e54);
    M32(0x221e9a8) = f4a1a00(0x524e20);
    M32(0x221e9ac) = f4a1a00(0x524dec);
    M32(0x221e9b0) = f4a1a00(0x524db8);
    M32(0x221e9b4) = f4a1a00(0x524d84);
    M32(0x221e9b8) = f4a1a00(0x524d50);
    M32(0x221e9bc) = f4a1a00(0x524d1c);
    M32(0x221e9c0) = f4a1a00(0x524ce8);
    M32(0x221e9c4) = f4a1a00(0x524dec);
    M32(0x221e9c8) = f4a1a00(0x524db8);
    M32(0x221e9cc) = f4a1a00(0x524cb4);
    M32(0x221e9d0) = f4a1a00(0x524dec);
    M32(0x221e9d4) = f4a1a00(0x524db8);
    M32(0x221e9d8) = f4a1a00(0x524c84);
    M32(0x221e9dc) = f4a1a00(0x524c54);
    M32(0x221e9e0) = f4a1a00(0x524c24);
    M32(0x221e9e4) = f4a1a00(0x524bf4);
    M32(0x221e9e8) = f4a1a00(0x524bc4);
    M32(0x221e9ec) = f4a1a00(0x524b94);
    M32(0x221e70c) = f4a1a00(0x524b64);
    M32(0x221e9fc) = f4a1a00(0x524b34);
    M32(0x221ea00) = f4a1a00(0x524b04);
    M32(0x221ea04) = f4a1a00(0x524ad4);
    M32(0x221ea08) = f4a1a00(0x524aa4);
    M32(0x221ea0c) = f4a1a00(0x524a74);
    M32(0x221ea10) = f4a1a00(0x524a44);
    M32(0x221ea14) = f4a1a00(0x524a18);
    M32(0x221ea18) = f4a1a00(0x5249ec);
    M32(0x221ea1c) = f4a1a00(0x5249c0);
    M32(0x221ea20) = f4a1a00(0x524990);
    M32(0x221ea24) = f4a1a00(0x524960);
    M32(0x221ea28) = f4a1a00(0x524930);
    M32(0x221ea2c) = f4a1a00(0x5248fc);
    M32(0x221ea30) = f4a1a00(0x5248c8);
    M32(0x221ea34) = f4a1a00(0x524894);
    M32(0x221ea38) = f4a1a00(0x524864);
    M32(0x221ea3c) = f4a1a00(0x524834);
    M32(0x221ea40) = f4a1a00(0x524804);
    M32(0x221ea44) = f4a1a00(0x5247d0);
    M32(0x221ea48) = f4a1a00(0x52479c);
    M32(0x221ea4c) = f4a1a00(0x524768);
    M32(0x221ea50) = f4a1a00(0x524738);
    M32(0x221ea54) = f4a1a00(0x524708);
    M32(0x221ea58) = f4a1a00(0x5246d8);
    M32(0x221ead8) = f4a1a00(0x5246a0);
    M32(0x221eadc) = f4a1a00(0x524668);
    M32(0x221eae0) = f4a1a00(0x524630);
    M32(0x221eae4) = f4a1a00(0x5245f8);
    M32(0x221ea5c) = f4a1a00(0x5245c4);
    M32(0x221ea60) = f4a1a00(0x524590);
    M32(0x221ea64) = f4a1a00(0x52455c);
    M32(0x221ea68) = f4a1a00(0x52537c);
    M32(0x221ea6c) = f4a1a00(0x524528);
    M32(0x221ea70) = f4a1a00(0x5244f4);
    M32(0x221ea74) = f4a1a00(0x5244c8);
    M32(0x221ea78) = f4a1a00(0x52449c);
    M32(0x221ea7c) = f4a1a00(0x524470);
    M32(0x221ea80) = f4a1a00(0x524444);
    M32(0x221ea84) = f4a1a00(0x524418);
    M32(0x221ea88) = f4a1a00(0x5243ec);
    M32(0x221ea8c) = f4a1a00(0x5243c0);
    M32(0x221eae8) = f4a1a00(0x524394);
    M32(0x221e758) = f4a1a00(0x524360);
    M32(0x221e75c) = f4a1a00(0x524328);
    M32(0x221e760) = f4a1a00(0x5242f4);
    M32(0x221e764) = f4a1a00(0x5242c0);
    M32(0x221e768) = f4a1a00(0x52428c);
    M32(0x221e77c) = f4a1a00(0x524258);
    M32(0x221e780) = f4a1a00(0x524220);
    M32(0x221e788) = f4a1a00(0x5241f0);
    M32(0x221e78c) = f4a1a00(0x5241b8);
    M32(0x221e794) = f4a1a00(0x524184);
    M32(0x221e798) = f4a1a00(0x52414c);
    M32(0x221e79c) = f4a1a00(0x524114);
    M32(0x221e92c) = f4a1a00(0x5240e4);
    M32(0x221e930) = f4a1a00(0x5240b0);
    M32(0x221e934) = f4a1a00(0x52407c);
    M32(0x221e87c) = f4a1a00(0x52404c);
    M32(0x221e880) = f4a1a00(0x524018);
    M32(0x221e884) = f4a1a00(0x523fe4);
    M32(0x221e888) = f4a1a00(0x523fb0);
    M32(0x221e88c) = f4a1a00(0x523f78);
    M32(0x221e890) = f4a1a00(0x523f40);
    M32(0x221e894) = f4a1a00(0x523f08);
    M32(0x221e898) = f4a1a00(0x523ed0);
    M32(0x221e89c) = f4a1a00(0x523e98);
    M32(0x221e8a0) = f4a1a00(0x523e64);
    M32(0x221e8a4) = f4a1a00(0x523e30);
    M32(0x221e8a8) = f4a1a00(0x523df8);
    M32(0x221e8ac) = f4a1a00(0x523dc4);
    M32(0x221e8b0) = f4a1a00(0x523d90);
    M32(0x221e8b4) = f4a1a00(0x523d5c);
    M32(0x221e8b8) = f4a1a00(0x523d30);
    M32(0x221e8bc) = f4a1a00(0x523cfc);
    M32(0x221e8c0) = f4a1a00(0x523ccc);
    M32(0x221e8c4) = f4a1a00(0x523c98);
    M32(0x221e8c8) = f4a1a00(0x523c64);
    M32(0x221e8cc) = f4a1a00(0x523c2c);
    M32(0x221e8d0) = f4a1a00(0x523bf8);
    M32(0x221e8d4) = f4a1a00(0x523bc0);
    M32(0x221e8d8) = f4a1a00(0x523b88);
    M32(0x221e904) = f4a1a00(0x523b54);
    M32(0x221e908) = f4a1a00(0x523b20);
    M32(0x221e90c) = f4a1a00(0x523af0);
    M32(0x221e784) = f4a1a00(0x523ab8);
    M32(0x221e860) = f4a1a00(0x523a88);
    M32(0x221e864) = f4a1a00(0x523a54);
    M32(0x221e868) = f4a1a00(0x523a20);
    M32(0x221e86c) = f4a1a00(0x5239f0);
    M32(0x221e870) = f4a1a00(0x5239c0);
    M32(0x221e874) = f4a1a00(0x523990);
    M32(0x221e878) = f4a1a00(0x523960);
    M32(0x221e790) = f4a1a00(0x523930);
    M32(0x221e8dc) = f4a1a00(0x523900);
    M32(0x221e8e0) = f4a1a00(0x5238d0);
    M32(0x221ebd8) = f4a1a00(0x5238a8);
    M32(0x221ebdc) = f4a1a00(0x52387c);
    M32(0x221ebe0) = f4a1a00(0x523854);
    M32(0x221ebe4) = f4a1a00(0x52382c);
    M32(0x221ebe8) = f4a1a00(0x523804);
    M32(0x221ebfc) = f4a1a00(0x5237dc);
    M32(0x221ec00) = f4a1a00(0x5237b0);
    M32(0x221ec04) = f4a1a00(0x523ab8);
    M32(0x221ec08) = f4a1a00(0x52378c);
    M32(0x221ec0c) = f4a1a00(0x523760);
    M32(0x221ec10) = f4a1a00(0x523930);
    M32(0x221ec14) = f4a1a00(0x523738);
    M32(0x221ec18) = f4a1a00(0x52370c);
    M32(0x221ec1c) = f4a1a00(0x5236e0);
    M32(0x221ec20) = f4a1a00(0x5236bc);
    M32(0x221ec24) = f4a1a00(0x52369c);
    M32(0x221ece0) = f4a1a00(0x523a88);
    M32(0x221ece4) = f4a1a00(0x523a54);
    M32(0x221ece8) = f4a1a00(0x523a20);
    M32(0x221ecec) = f4a1a00(0x5239f0);
    M32(0x221ecf0) = f4a1a00(0x5239c0);
    M32(0x221ecf4) = f4a1a00(0x523990);
    M32(0x221ecf8) = f4a1a00(0x523960);
    M32(0x221edac) = f4a1a00(0x523678);
    M32(0x221edb0) = f4a1a00(0x523650);
    M32(0x221edb4) = f4a1a00(0x523628);
    M32(0x221ecfc) = f4a1a00(0x523604);
    M32(0x221ed00) = f4a1a00(0x5235dc);
    M32(0x221ed04) = f4a1a00(0x5235b4);
    M32(0x221ed08) = f4a1a00(0x52358c);
    M32(0x221ed0c) = f4a1a00(0x523560);
    M32(0x221ed10) = f4a1a00(0x523534);
    M32(0x221ed14) = f4a1a00(0x523508);
    M32(0x221ed18) = f4a1a00(0x5234dc);
    M32(0x221ed1c) = f4a1a00(0x5234b0);
    M32(0x221ed20) = f4a1a00(0x523488);
    M32(0x221ed24) = f4a1a00(0x523460);
    M32(0x221ed28) = f4a1a00(0x523434);
    M32(0x221ed2c) = f4a1a00(0x52340c);
    M32(0x221ed30) = f4a1a00(0x5233e4);
    M32(0x221ed34) = f4a1a00(0x5233bc);
    M32(0x221ed38) = f4a1a00(0x52339c);
    M32(0x221ed3c) = f4a1a00(0x523374);
    M32(0x221ed40) = f4a1a00(0x523350);
    M32(0x221ed44) = f4a1a00(0x523328);
    M32(0x221ed48) = f4a1a00(0x523300);
    M32(0x221ed4c) = f4a1a00(0x5232d4);
    M32(0x221ed50) = f4a1a00(0x5232ac);
    M32(0x221ed54) = f4a1a00(0x523280);
    M32(0x221ed58) = f4a1a00(0x523254);
    M32(0x221ed5c) = f4a1a00(0x523900);
    M32(0x221ed60) = f4a1a00(0x5238d0);
    M32(0x221ed84) = f4a1a00(0x52322c);
    M32(0x221ed88) = f4a1a00(0x523204);
    M32(0x221ed8c) = f4a1a00(0x5231e0);
    M32(0x221ed90) = f4a1a00(0x5231b8);
    M32(0x221ed94) = f4a1a00(0x5231b8);
    M32(0x221ed98) = f4a1a00(0x52318c);
    M32(0x221ed9c) = f4a1a00(0x523160);
    M32(0x221eda0) = f4a1a00(0x523134);
    M32(0x221eda4) = f4a1a00(0x523108);
    M32(0x221eda8) = f4a1a00(0x5230e4);
    M32(0x221ec50) = f4a1a00(0x5230c8);
    M32(0x221ec54) = f4a1a00(0x5230a8);
    M32(0x221ec58) = f4a1a00(0x5230c8);
    M32(0x221ec5c) = f4a1a00(0x5230a8);
    M32(0x221ec60) = f4a1a00(0x5230c8);
    M32(0x221ec74) = f4a1a00(0x523080);
    M32(0x221ec78) = f4a1a00(0x523080);
    M32(0x221ec7c) = f4a1a00(0x52304c);
    M32(0x221ec80) = f4a1a00(0x523028);
    M32(0x221ec84) = f4a1a00(0x523028);
    M32(0x221ec88) = f4a1a00(0x523008);
    M32(0x221ec8c) = f4a1a00(0x523028);
    M32(0x221ec90) = f4a1a00(0x523028);
    M32(0x221ec94) = f4a1a00(0x522fec);
    M32(0x221ec98) = f4a1a00(0x523028);
    M32(0x221ecb0) = f4a1a00(0x523028);
    M32(0x221ecac) = f4a1a00(0x523028);
    M32(0x221d904) = f4a2110(0x522fbc, 0x3f7, 0, 0x40c38800);
    M32(0x221d910) = f4a2110(0x522f8c, 0x3fa, 0, 0x40c38800);
    M32(0x221d930) = f4a2110(0x522f5c, 0x402, 0, 0x40c38800);
    M32(0x221d914) = f4a2110(0x522f30, 0x3fb, 0, 0x40c38800);
    M32(0x221d934) = f4a2110(0x522f00, 0x403, 0, 0x40c38800);
    M32(0x221d93c) = f4a2110(0x522ed4, 0x405, 0, 0x40c38800);
    M32(0x221d91c) = f4a2110(0x522ea0, 0x3fd, 0, 0x40c38800);
    M32(0x221d920) = f4a2110(0x522e70, 0x3fe, 0, 0x40c38800);
    M32(0x221d918) = f4a2110(0x522e40, 0x3fc, 0, 0x40c38800);
    M32(0x221d87c) = f4a2110(0x522e0c, 0x3f7, 0, 0x40c38800);
    M32(0x221d888) = f4a2110(0x522dd4, 0x3fa, 0, 0x40c38800);
    M32(0x221d8a8) = f4a2110(0x522da0, 0x402, 0, 0x40c38800);
    M32(0x221d88c) = f4a2110(0x522d6c, 0x3fb, 0, 0x40c38800);
    M32(0x221d8ac) = f4a2110(0x522d34, 0x403, 0, 0x40c38800);
    M32(0x221d8b4) = f4a2110(0x522d00, 0x405, 0, 0x40c38800);
    M32(0x221d894) = f4a2110(0x522cc8, 0x3fd, 0, 0x40c38800);
    M32(0x221d898) = f4a2110(0x522c94, 0x3fe, 0, 0x40c38800);
    M32(0x221d890) = f4a2110(0x522c60, 0x3fc, 0, 0x40c38800);
    M32(0x221d408) = f4a1a00(0x522c30);
    M32(0x221d428) = f4a1a00(0x522c00);
    M32(0x221d40c) = f4a1a00(0x522bd4);
    M32(0x221d42c) = f4a1a00(0x522ba4);
    M32(0x221d434) = f4a1a00(0x522b78);
    M32(0x221d414) = f4a1a00(0x522b44);
    M32(0x221d420) = f4a1a00(0x522b10);
    M32(0x221d418) = f4a1a00(0x522ae0);
    M32(0x221d430) = f4a1a00(0x522ab4);
    M32(0x221d410) = f4a1a00(0x522a84);
    M32(0x221d424) = f4a1a00(0x522a54);
    M32(0x221d43c) = f4a1a00(0x522a20);
    M32(0x221d440) = f4a1a00(0x5229f0);
    M32(0x221d400) = f4a1a00(0x5229c0);
    M32(0x221d404) = f4a1a00(0x522990);
    M32(0x221d810) = f4a1a00(0x522964);
    M32(0x221d814) = f4a1a00(0x522964);
    M32(0x221d818) = f4a1a00(0x522964);
    M32(0x221d7dc) = f4a1a00(0x522938);
    M32(0x221d7e0) = f4a1a00(0x522938);
    M32(0x221d81c) = f4a1a00(0x522964);
    M32(0x221d7e4) = f4a1a00(0x522964);
    M32(0x221d820) = f4a1a00(0x522964);
    M32(0x221d7e8) = f4a1a00(0x52290c);
    M32(0x221d824) = f4a1a00(0x522964);
    M32(0x221d7ec) = f4a1a00(0x522938);
    M32(0x221d784) = f4a1a00(0x52290c);
    M32(0x221d788) = f4a1a00(0x52290c);
    M32(0x221d78c) = f4a1a00(0x522964);
    M32(0x221d790) = f4a1a00(0x522938);
    M32(0x221d794) = f4a1a00(0x522938);

    f411ee0(0);
    /* 1024 stars of 0x44 bytes, chained; star 0 is fixed, the others sit on a sphere of radius 3000 */
    for (i = 0; i < 0x400; i++) {
        p = 0x21d6120 + (uint32_t)i * 0x44;
        M8(p) = 8;
        if (i == 0x3ff)
            M32(p + 4) = 0;
        else
            M32(p + 4) = p + 0x44;
        if (i != 0) {
            double a = (double)(int32_t)f411ef0() * MF(0x4edab8), b;
            float ca = (float)cos(a), sa = (float)sin(a);
            int32_t r;
            b = (double)(int32_t)f411ef0();
            M32(p + 0x14) = 0x41a00000;
            M32(p + 0x18) = 0x41a00000;
            b *= MF(0x4edab8);
            MF(p + 8) = (float)((double)ca * MF(0x4edcf0));
            MF(p + 0xc) = (float)(sin(b) * sa * MF(0x4edcf0));
            MF(p + 0x10) = (float)(cos(b) * sa * MF(0x4edcf0));
            r = (int32_t)(f411ef0() & 0x80000003u);
            if (r < 0)
                r = ((r - 1) | (int32_t)0xfffffffc) + 1;
            M32(p + 0x20) = (uint32_t)(r + 2);
        } else {
            M32(p + 8) = 0x44bb8000;
            M32(p + 0xc) = 0;
            M32(p + 0x10) = 0xc47a0000;
            M32(p + 0x14) = 0x42c80000;
            M32(p + 0x18) = 0x42c80000;
            M32(p + 0x20) = 1;
        }
        M32(p + 0x1c) = 0xffffffff;
        M32(p + 0x24) = 0;
        M32(p + 0x38) = 0;
        M32(p + 0x3c) = 0;
        M32(p + 0x40) = 0;
        M32(p + 0x28) = 0x3f800000;
        M32(p + 0x2c) = 0x3f800000;
        M32(p + 0x30) = 0x3f800000;
        M32(p + 0x34) = 0x3f800000;
        if ((int32_t)M32(p + 0x20) < 2)
            M8(0x218aaf0 + i) = 0xff;
        else
            M8(0x218aaf0 + i) = (uint8_t)(f411ef0() & 7);
    }

    M32(0x2192004) = f4a1c90(M32(0x2191ff8), 0, 0, 0, 0, 0x461c4000);
    f4a2250(M32(0x2192004));
    M32(0x2192000) = f4a1c90(M32(0x2191ff8), 0, 0, 0, 0, 0x461c4000);
    f4a2250(M32(0x2192000));
    M32(0x2191ffc) = f4a1c90(M32(0x2191ff8), 0, 0, 0, 0, 0x461c4000);
    M32(0x219200c) = f4a1c90(M32(0x2192004), 0, 0, 0, 0, 0x461c4000);
    obj = f4a1c90(M32(0x2192004), 0, 0, 0, 0, 0x461c4000);
    M32(0x2192010) = obj;
    M32(obj + 0xe0) = 0x430500;
    M32(obj + 0xe4) = 0x430510;
    M32(obj + 0xec) = 0x461c4000;
    M32(obj + 0xf0) = 0x461c4000;
    M32(0x2378a6c) = f4a1c90(M32(0x2192004), 0, 0, 0, 0, 0x461c4000);
    M32(M32(0x2378a6c) + 0xd8) |= 0x60200;
    M32(0x2378a70) = f4a1c90(M32(0x2192004), 0, 0, 0, 0, 0x461c4000);
    M32(M32(0x2378a70) + 0xd8) |= 0x60200;
    obj = f4a1c90(M32(0x2192004), 0, 0, 0, 0, 0x461c4000);
    M32(0x2192060) = obj;
    M8(obj) = 0x65;
    M32(obj + 0xf0) = 0x49742400;
    M32(obj + 0x100) = 0x49742400;
    M32(obj + 0xd8) |= 0x60004;
    M32(obj + 0x110) = 0x51a864;
    M32(obj + 0x120) = 0x4cbebc20;
    M32(obj + 0x140) = 0;
    M32(0x219205c) = f4a1c90(M32(0x2192000), 0, 0, 0, 0, 0x461c4000);
    for (i = 0; i < 4; i++) {
        obj = f4a1df0();
        M32(0x219203c + i * 4) = obj;
        M32(obj + 0xd8) = 2;
    }
    M32(M32(0x2191ffc) + 0xec) = 0x461c4000;
    M32(M32(0x2192000) + 0xec) = 0x461c4000;
    M32(M32(0x2192004) + 0xec) = 0x461c4000;
    obj = f4a2110(0x5228f0, 0x1770, 0, 0x40c38800);
    M32(0x219206c) = obj;
    M32(obj + 0xd8) |= 0x10040;
    M32(obj + 0xfc) = 0;
    M32(obj + 0xf0) = 0x461c4000;
    M32(obj + 0xec) = 0x461c4000;
    obj = f4a2110(0x5228d4, 0x1770, 0, 0x40c38800);
    M32(0x2192068) = obj;
    f4a1c10(obj, M32(0x2192008), 0x42480000, 0xc1fccccd, 0x43070000, 0, 0x43fa0000);
    obj = M32(0x2192068);
    M32(obj + 0x20) = 0;
    M32(obj + 0x30) = 0x40490fdb;
    M32(M32(obj + 0x110)) = 0x5a;
    M32(obj + 0xd8) = (M32(obj + 0xd8) & 0xfffffe3f) | 0x242;
    f4d2e04(NAMEOBJ);
    return 0;
}

uint32_t f4b88ac();
uint32_t RegOpenKeyExA();
uint32_t RegQueryValueExA();
uint32_t RegCloseKey();
uint32_t f4d310d();
uint32_t f4d2f3d();
uint32_t f4b858e();
uint32_t f4b953a();
uint32_t f411e90();
/* 0x435ea0  Ghidra FUN_00435ea0 : plays the intro video of the current campaign mission (Videos\*.bik,
   name by DAT_023a3839) with the external Bink player, from the working folder or from the folder in
   the registry value InstalledFrom. */
void f435ea0(void) {
    static const uint32_t names[] = {
        0x52895c, 0x52895c, 0x52895c, 0x52895c, 0x52895c, 0x52895c, 0x52895c, 0x52895c, 0x52895c, 0x52895c,
        0x528950, 0x528944, 0x528938, 0x52892c, 0x52895c, 0x52895c, 0x52895c, 0x52895c, 0x52895c, 0x52895c,
        0x528918, 0x52890c, 0x5288fc, 0x5288ec, 0x52895c, 0x5288e0, 0x5288d0, 0x5288c4, 0x52895c, 0x5288b4,
        0x5288a8, 0x52889c, 0x528890, 0x52895c};
    uint32_t path = SCR, hkey = SCR + 0x10u, size = SCR + 0x14u, str2 = SCR + 0x18u, buf = SCR + 0x20u;
    int32_t h;
    M32(path) = M32(0x53736cu);
    M32(size) = 0x40;
    f4d0315(path, 0x528880u, names[M8(0x23a3839u)]);
    h = f4b88ac(M32(path), 0x8000);
    if (h == -1) {
        if (RegOpenKeyExA(0x80000002u, 0x528834u, 0, 1, hkey) == 0) {
            if (RegQueryValueExA(M32(hkey), 0x528824u, 0, 0, buf, size) == 0) {
                f4d2f3d(f4d310d(str2, buf, path));
                f4d2e04();
                h = f4b88ac(M32(path), 0x8000);
                if (h != -1) {
                    f4b858e(h);
                    f4b953a(0, 0x528850u, 0x528850u, M32(path), 0x52885cu, 0x528864u, 0x528868u, 0x52886cu,
                            0x528870u, 0x528874u, 0x52887cu, 0);
                }
            }
            RegCloseKey(M32(hkey));
        }
    } else {
        f4b858e(h);
        f4b953a(0, 0x528850u, 0x528850u, M32(path), 0x52885cu, 0x528864u, 0x528868u, 0x52886cu, 0x528870u,
                0x528874u, 0x52887cu, 0);
    }
    f411e90();
    f4d2e04();
}

/* 0x436330  Ghidra FUN_00436330  reference: functions/0x436330.c
 * Sets up a match on level `level`: fonts, menu pictures, the stage and cloud models, the node tree, the height
 * and texture data of the level, the ground texture atlas, trees, player coats of arms, special textures, the
 * tile set of the level's landscape and the lights. */
#define RS_NAME 0x26ffc00u     /* the CString the file names are formatted into */
#define RS_DESC 0x26ffc20u     /* texture description filled by the renderer */
#define RS_GLYPH 0x26ffc40u    /* glyph description: height, character pair */
#define RS_JPG 0x26ffc50u      /* pointer to the decoded level picture */
#define NAME M32(RS_NAME)
#define WIDE640 (M32(0x51a644 + M32(0x2191e70) * 4) == 0x280)

static void rs_name(uint32_t fmt, uint32_t a) { f4d0315(RS_NAME, fmt, a); }

/* Index of the picture set and tile set by level number; levels 6, 13 and 20 fall to the default. */
static int rs_set(int32_t level) {
    if (level < 6) return 0;
    if (level >= 7 && level <= 0xc) return 1;
    if (level >= 0xe && level <= 0x13) return 2;
    if (level >= 0x15 && level <= 0x1a) return 3;
    return 4;
}

static uint32_t rs_picture(uint32_t fmt) {
    rs_name(fmt, M32(0x518e30));
    return f4a2100(NAME, M32(0x518e30) == 0x20 ? 0x1010003 : 0x1000003);
}

/* Loads a backdrop model, hangs it under the root and switches its flag 0x20000 on. */
static uint32_t rs_model(uint32_t id, uint32_t slot, uint32_t height) {
    M32(slot) = f4a2110(NAME, id, 0, 0x40c38800);
    f4a1c10(M32(slot), M32(0x2192000), 0, height, 0, 0, 0x461c4000);
    M32(M32(slot) + 0xf0) = 0x461c4000;
    M32(M32(slot) + 0xd8) |= 0x20000;
    return M32(slot);
}

static uint32_t rs_node(uint32_t parent) { return f4a1c90(parent, 0, 0, 0, 0, 0x461c4000); }

/* Copies one glyph table of font `from` into font `to`. */
static void rs_glyphs(uint32_t from, uint32_t to_addr) {
    int32_t hi, lo;
    M32(RS_GLYPH) = 8;
    for (hi = 1; hi < 0x100; hi++) {
        for (lo = 1; lo < 0x100; lo++) {
            M8(RS_GLYPH + 4) = (uint8_t)hi;
            M8(RS_GLYPH + 5) = (uint8_t)lo;
            f4a2430(from);
            f4a2440(RS_GLYPH);
            f4a2430(M32(to_addr));
            f4a2450(RS_GLYPH);
        }
    }
}

static void rs_font_outlined(uint32_t file, uint32_t size, uint32_t a, uint32_t to_addr) {
    uint32_t tex = f4a2100(file, 0x1000003);
    uint32_t font = f4a21e0(M32(0x51a8a4), tex, size, size, 0, a);
    rs_glyphs(font, to_addr);
    if (tex != 0) f4a1fb0(tex);
    if (font != 0) f4a1fa0(font);
}

/* Reads a level file into dst; does nothing when the archive has no such file. */
static void rs_load(uint32_t fmt, int32_t level, uint32_t dst, uint32_t size) {
    rs_name(fmt, (uint32_t)level);
    uint32_t f = f4ac572(M32(0x2191e50), NAME);
    if (f != 0) {
        f4ac56c(f, dst, size);
        f4ac566(f);
    }
}

uint32_t f436330(int32_t param_1) {
    int32_t i, k;
    NAME = M32(0x53736c);
    M32(0x2378c5c) = 0; M32(0x2378c60) = 0; M32(0x2378c90) = 0; M32(0x2378c94) = 0; M32(0x2378c98) = 0;
    M32(0x2378c9c) = 0; M32(0x2191ff0) = 0; M32(0x2191ed8) = 0; M32(0x51a6c0) = 0x200; M32(0x2191edc) = 0;
    M32(0x56148c) = 0xffffffffu; M32(0x561488) = 0xff; M32(0x561484) = 0xffffffffu; M32(0x221971c) = 0;
    M32(0x52bbcc) = 0x41200000; M32(0x52bbbc) = 0x3f000000; M32(0x221970c) = 0; M32(0x52bbc0) = 0x43160000;
    M32(0x52bbc4) = 0x3f4ccccd; M32(0x2219710) = 0; M32(0x52bbc8) = 0x44160000;
    uint32_t rec = M32(0x2378c6c) * 0x160c;
    int32_t heading = (int32_t)f4a02d0((uint32_t)((MI16(0x237f47e + rec) + MI16(0x237f47c + rec)) >> 1),
                                       (uint32_t)-((MI16(0x237f482 + rec) + MI16(0x237f480 + rec)) >> 1));
    M32(0x2191ee4) = 0; M8(0x2191ee8) = 0; M32(0x2191fe8) = 0; M8(0x2378c44) = 0;
    M8(0x23a3838) = 0xff; M8(0x23a3836) = 0xff; M32(0x51a80c) = 0xffffffffu;
    for (i = 0; i < 4; i++) M32(0x561254 + i * 0x14) = 0xbf800000;
    float ang = (float)((double)heading * (double)MF(0x4edd04) * (double)MF(0x4edad0) + (double)MF(0x4edd00));
    MF(0x221970c) = ang;
    MF(0x2219710) = ang;
    f49ea10();
    f4305b0();
    f49f870();
    f473160((uint32_t)param_1);
    if (M32(0x2191e5c) == 0) {
        /* two rows of eight colours are brightened to twice their value */
        uint32_t p;
        for (p = 0x51a6cc; p < 0x51a6f0; p += 4) {
            if (p != 0x51a6d4 && p != 0x51a6dc) continue;
            for (k = 0; k < 8; k++) {
                uint32_t a = p + k * 0x28, c = M32(a);
                uint32_t r = (c & 0xff) * 2, g = (c >> 8 & 0xff) * 2, b = (c >> 16 & 0xff) * 2;
                if (r > 0xff) r = 0xff;
                if (g > 0xff) g = 0xff;
                if (b > 0xff) b = 0xff;
                M32(a) = (b << 8 | g) << 8 | (c & 0xff000000u) | r;
            }
        }
    }
    f4a2560(1);
    M32(0x51bfb8) = 0xffffffffu;
    {
        uint32_t sz = WIDE640 ? 0x50 : 0x80;
        M32(0x21e7198) = f4a1db0(sz, sz, 0x1000043);
    }
    if (WIDE640) {
        M32(0x21e7120) = f4a2100(0x5293cc, 0x1000003);
        M32(0x21e7130) = f4a21f0(M32(0x51a8a4), M32(0x21e7120), 0x12, 0x14, 0, 5);
        M32(0x21e7124) = f4a2100(0x5293a0, 0x1000003);
        M32(0x21e7134) = f4a21f0(M32(0x51a8a4), M32(0x21e7124), 0x12, 0x14, 0, 5);
        M32(0x21e7128) = f4a2100(0x529378, 0x1000003);
        M32(0x21e7138) = f4a21e0(M32(0x51a8a8), M32(0x21e7128), 0xc, 0xc, 1, 3);
        M32(0x21e712c) = f4a2100(0x529358, 0x1000003);
        M32(0x21e713c) = f4a21d0(M32(0x51a8a0), M32(0x21e712c), 0x11, 0x18, 0x11);
    } else {
        M32(0x21e7120) = f4a2100(0x529330, 0x1000003);
        M32(0x21e7130) = f4a21e0(M32(0x51a8a4), M32(0x21e7120), 0x14, 0x14, 0, 7);
        rs_font_outlined(0x529330, 0x14, 7, 0x21e7130);
        M32(0x21e7124) = f4a2100(0x529308, 0x1000003);
        M32(0x21e7134) = f4a21e0(M32(0x51a8a4), M32(0x21e7124), 0x19, 0x19, 1, 8);
        rs_font_outlined(0x529308, 0x19, 8, 0x21e7134);
        M32(0x21e7128) = f4a2100(0x528804, 0x1000003);
        M32(0x21e7138) = f4a21e0(M32(0x51a8a4), M32(0x21e7128), 0x14, 0x14, 1, 7);
        M32(0x21e712c) = f4a2100(0x5292e8, 0x1000003);
        M32(0x21e713c) = f4a21d0(M32(0x51a8a0), M32(0x21e712c), 0x1c, 0x28, 0x1c);
    }
    {
        static const uint32_t narrow[5] = {0x5292b4, 0x529280, 0x52924c, 0x529218, 0x5291e4};
        static const uint32_t wide[5] = {0x5290b4, 0x529080, 0x52904c, 0x529018, 0x528fe4};
        static const uint32_t narrow_items[7] = {0x5291b8, 0x528750, 0x528750, 0x529190, 0x529168, 0x52913c, 0x52910c};
        static const uint32_t wide_items[7] = {0x528fb8, 0x528f90, 0x528f68, 0x528f40, 0x528f18, 0x528eec, 0x528ebc};
        int small = WIDE640;
        M32(0x21920e8) = rs_picture((small ? narrow : wide)[rs_set(param_1)]);
        for (i = 0; i < 7; i++) M32(0x21920ec + i * 4) = rs_picture((small ? narrow_items : wide_items)[i]);
        M32(0x21e7140) = f4a2100(small ? 0x5290e8 : 0x528e98, 0x1000003);
    }
    rs_name(0x528e80, M32(0x51a8c8 + (uint32_t)param_1 * 4));
    rs_model(5000, 0x219201c, 0);
    rs_name(0x528e58, (uint32_t)(int32_t)(int8_t)M8(0x51a8ac + param_1));
    rs_model(0x1389, 0x2192020, 0xc2c80000);
    rs_name(0x528e30, (uint32_t)(int32_t)(int8_t)M8(0x51a8ac + param_1));
    rs_model(0x138a, 0x2192024, 0xc2c80000);
    rs_name(0x528e08, (uint32_t)(int32_t)(int8_t)M8(0x51a8ac + param_1));
    rs_model(0x1389, 0x2192028, 0xc2c80000);
    M32(M32(0x2192028) + 0xe0) = 0x4303e0;
    M32(M32(0x219201c) + 0xe0) = 0x430470;
    M32(0x2192018) = rs_node(M32(0x2192000));
    M32(M32(0x2192018) + 0x20) = 0x3f15dcc6;
    M32(0x2192064) = rs_node(M32(0x2192018));
    M8(M32(0x2192064)) = 0x65;
    M32(M32(0x2192064) + 0xf0) = 0x49742400;
    M32(M32(0x2192064) + 0x100) = 0x49742400;
    M32(M32(0x2192064) + 0xd8) |= 4;
    M32(M32(0x2192064) + 0xd8) |= 0x200;
    M32(M32(0x2192064) + 0xd8) &= 0xfffffe3fu;
    M32(M32(0x2192064) + 0xd8) |= 0x40;
    M32(M32(0x2192064) + 0xd8) |= 0x20000;
    M32(M32(0x2192064) + 0x110) = 0x51a888;
    M32(M32(0x2192064) + 0x120) = 0x4cbebc20;
    M32(M32(0x2192064) + 0x140) = 0x21d6120;
    for (i = 0; i < 4; i++) M32(0x219202c + i * 4) = rs_node(M32(0x2192000));
    for (i = 0; i < 4; i++) M32(0x219204c + i * 4) = rs_node(M32(0x2192000));

    rs_name(0x528df4, (uint32_t)param_1);
    uint32_t f = f4ac572(M32(0x2191e50), NAME);
    if (f != 0) {
        f4ac56c(f, RS_DESC, 4);
        f4ac56c(f, 0x569490, 0x8000);
        f4ac56c(f, 0x561490, 0x8000);
        f4ac566(f);
    }
    M32(0x237f3d0) = 0x561490;
    M32(0x2398518) = 0x569490;
    for (i = 0; i < 0x8000; i += 2) M16(M32(0x2398518) + i) = (uint16_t)-M16(M32(0x2398518) + i);
    rs_load(0x528de0, param_1, 0x2183af0, 0x4000);

    /* the level picture, 2048 x 2048, stored bottom up as 128 x 128 tiles */
    rs_name(0x528dcc, (uint32_t)param_1);
    uint32_t jpg = f4a2100(NAME, 0x1000000);
    if (f4a2640(jpg, RS_JPG, 1) == 1) {
        uint32_t src = M32(RS_JPG);
        int bright = M32(0x2191e5c) != 1;
        int32_t y, x;
        for (y = 0x7ff; y >= 0; y--) {
            for (x = 0; x < 0x800; x++) {
                uint32_t c = M32(src);
                src += 4;
                uint32_t at = 0x573a10 + 3u * (uint32_t)((((x >> 7) + (y >> 7) * 0x10) * 0x80 + (y & 0x7f)) * 0x80 +
                                                          (x & 0x7f));
                for (k = 0; k < 3; k++) {
                    uint32_t v = c >> (8 * k);
                    if (bright) {
                        v = (v & 0xff) * 2;
                        if (v > 0xff) v = 0xff;
                    }
                    M8(at + k) = (uint8_t)v;
                }
            }
        }
        f4a2650(jpg);
    }
    f4a1fb0(jpg);
    rs_load(0x528db8, param_1, 0x572210, 0x1800);
    f4a2510(0, 0, 0x280, 0x1e0, M32(0x51a830), M32(0x51a82c));
    rs_name(0x528da8, M32(0x51a8c8 + (uint32_t)param_1 * 4));
    f4a2180(NAME);
    rs_name(0x528d94, 0);
    f4a2180(NAME);

    /* the ground textures: packed into square pages when the renderer's maximum size allows it */
    rs_name(0x528d7c, (uint32_t)param_1);
    int32_t count = (int32_t)f4a2180(NAME);
    f4a2660(f4a2060(1000), RS_DESC);
    if (MI32(0x218fcb8) > 0x400) M32(0x218fcb8) = 0x400;
    f4d2e72(RS_NAME, M32(0x218fc90));
    f4d3380(RS_NAME);
    M32(0x51a67c) = M32(0x218fcb8);
    M32(0x51a680) = M32(RS_DESC);
    int32_t side = MI32(0x218fcb8) / (MI32(RS_DESC) + 0x10);
    if (side == 1 || (int32_t)f4cff8f(RS_NAME, 0x528d74) != -1) {
        M32(0x51a67c) = M32(0x51a680);
        for (i = 0; i < count; i++) {
            M32(0x218f688 + i * 12) = f4a2060((uint32_t)i + 1000);
            M32(0x218f68c + i * 12) = 0;
            M32(0x218f690 + i * 12) = 0;
        }
    } else {
        f4a22a0(0);
        int32_t used = 0, page, w;
        M32(0x2191eb4) = (uint32_t)((count - 1) / (side * side) + 1);
        for (page = 0; page < MI32(0x2191eb4); page++) {
            uint32_t tex = f4a1dc0(M32(0x51a67c), M32(0x51a67c), 0x4000018, (uint32_t)page + 0x4b0);
            f4a22f0(tex, 3);
            f4a24f0(tex);
            w = MI32(RS_DESC);
            int32_t row, col, x, y = 8;
            for (row = 0; row < side; row++) {
                for (col = 0, x = 8; col < side; col++, x += w + 0x10) {
                    uint32_t h = f4a2060((uint32_t)used + 1000);
                    f4a2660(h, RS_DESC);    /* the size read before the loop is kept */
                    f4a2500(h);
                    f4a1e40(0, 0, x, y, w, w);
                    /* a border of eight pixels around every texture */
                    f4a25c0(0, 0, x, y - 8, w, 1, w, 8);
                    f4a25c0(0, w - 1, x, y + w, w, 1, w, 8);
                    f4a25c0(0, 0, x - 8, y, 1, w, 8, w);
                    f4a25c0(w - 1, 0, w + x, y, 1, w, 8, w);
                    f4a25c0(0, 0, x - 8, y - 8, 1, 1, 8, 8);
                    f4a25c0(w - 1, 0, w + x, y - 8, 1, 1, 8, 8);
                    f4a25c0(0, w - 1, x - 8, y + w, 1, 1, 8, 8);
                    f4a25c0(w - 1, w - 1, w + x, y + w, 1, 1, 8, 8);
                    f4a1fb0(h);
                    M32(0x218f68c + used * 12) = (uint32_t)col;
                    M32(0x218f690 + used * 12) = (uint32_t)row;
                    M32(0x218f688 + used * 12) = tex;
                    used++;
                    if (used == count) goto packed;
                }
                y += w + 0x10;
            }
            f4a22f0(tex, 3);
        }
    packed:;
    }

    {
        static const uint32_t trees[9] = {0x528d54, 0x528d34, 0x528d14, 0x528cf4, 0x528cd4, 0x528cb4, 0x528c94,
                                          0x528c74, 0x528c54};
        for (i = 0; i < 9; i++) {
            rs_name(trees[i], (uint32_t)param_1);
            M32(0x219208c + i * 4) = f4a2160(NAME, 0x28 + i, 0x400001b);
        }
    }
    uint32_t flag = f4a2100(0x528c30, 1);
    for (i = 0; i < 4; i++) {
        rs_name(0x528c10, (M8(0x237f49b + i * 0x160c) & 0xf) + 1);
        uint32_t arms = f4a2100(NAME, 0x1000003);
        uint32_t colour = M8(0x2399948 + (uint32_t)((int8_t)M8(0x2378c77) * 0x144) + i);
        f4a23b0(M32(0x51a488 + colour * 0x14));
        f4a2500(flag);
        f4a22e0(1);
        M32(0x21920c8 + i * 4) = f4a1dc0(0x80, 0x40, 0x4000018, (uint32_t)i + 0x3c);
        f4a24f0(M32(0x21920c8 + i * 4));
        f4a1e40(0, 0, 0, 0, 0x80, 0x40);
        f4a23b0(0xffffffffu);
        f4a2500(arms);
        f4a25c0(0, 0, 0x22, 8, 0x40, 0x40, 0x30, 0x30);
        f4a22f0(M32(0x21920c8 + i * 4), 3);
        f4a1fb0(arms);
    }
    f4a1fb0(flag);
    for (i = 0; i < 4; i++) {
        rs_name(0x528c10, (M8(0x237f49b + i * 0x160c) & 0xf) + 1);
        M32(0x21920d8 + i * 4) = f4a2100(NAME, 0x1000003);
    }
    rs_name(0x528be8, 0);
    M32(0x21920b0) = f4a2160(NAME, 0x40, M32(0x518e30) == 0x20 ? 0x1019b : 0x19b);
    {
        static const uint32_t shields[4] = {0x528bcc, 0x528bb0, 0x528b94, 0x528b78};
        for (i = 0; i < 4; i++) {
            rs_name(shields[i], 0);
            M32(0x21920b4 + i * 4) = f4a2160(NAME, 0x41 + i, M32(0x518e30) == 0x20 ? 0x1001b : 0x1b);
        }
    }
    M32(0x21920c4) = f4a2100(WIDE640 ? 0x528b54 : 0x528b30, 0x1b);
    {
        static const uint32_t set[5][2] = {{0x528b10, 0x528af4}, {0x528ad4, 0x528ab4}, {0x528a94, 0x528a74},
                                           {0x528a54, 0x528a34}, {0x528a14, 0x5289f8}};
        f4a2180(set[rs_set(param_1)][0]);
        f4a2180(set[rs_set(param_1)][1]);
    }
    f4a2160(0x5289d8, 0x63f, 0x3000010);
    f4a2180(0x5289c4);
    f4a2180(0x5289ac);
    {
        uint32_t h = f4a2060(0x208);
        uint32_t v = f4a1d30(h, 0);
        f4a1d30(h, v | 0x8000);
    }
    f4a20f0(0xf, 0x100000);
    f4a2540(0x41c80000);
    M32(0x21d6118) = 0;
    M32(M32(0x2192060) + 0xd8) |= 0x10;
    M32(M32(0x2192060) + 0x140) = 0;
    for (i = 0; i < 0x1000; i++) M32(0x218aef0 + i * 4) = 0;
    {
        uint32_t q;
        for (q = 0x219213c; q < 0x21d613c; q += 0x44) {
            M8(q - 0x24) = 8;
            M32(q) = 0; M32(q + 4) = 0; M32(q + 8) = 0x3f800000; M32(q + 0xc) = 0; M32(q + 0x10) = 0x3f800000;
            M32(q + 0x14) = 0x3f800000; M32(q + 0x18) = 0; M32(q + 0x1c) = 0x3f800000;
        }
    }
    f480a40((uint32_t)param_1);
    f4a8c30();
    f44cf40();
    uint32_t raw = f4d2b3f(0x3000);
    uint32_t tmp = f4d2b3f(40000);
    rs_load(0x528998, param_1, raw, 0x3000);
    f4013f0(raw, tmp, 2000);
    f4d2b68(raw);
    f4d2b68(tmp);
    rs_load(0x528984, param_1, 0x2187af0, 0x1000);
    M32(0x2399870) = 0x2187af0;
    for (i = 0; i < 4; i++) {
        uint32_t q = 0x218f00c + i * 0x18;
        M32(q - 4) = 0; M32(q) = 0xbf800000; M32(q + 4) = 0; M32(q + 8) = 0; M32(q + 0x10) = 0;
        MF(q + 0xc) = (float)((double)MI16(0x237f47a + i * 0x160c) * 0.01953125);
    }
    f4a2490(0xff3c3c3cu);
    M32(0x2191eb8) = f4a1c60(0x3f800000, 0x3f800000, 0x3f800000, 0xffa0a0a0u, 0x44fa0000);
    M32(0x2191ebc) = f4a1c60(0x3f800000, 0x3f800000, 0x3f800000, 0xffa0a0a0u, 0x452f0000);
    M32(0x2191ec0) = f4a1c60(0, 0x3f800000, 0, 0xffffffffu, 0x44fa0000);
    M32(M32(0x2191ec0) + 8) |= 1;
    M32(0x2191ec4) = f4a1c60(0, 0xbf800000, 0, 0xffffffffu, 0x44fa0000);
    M32(M32(0x2191ec4) + 8) |= 1;
    M32(0x2191ec8) = f4a1c60(0x3f800000, 0x3f800000, 0x3f800000, 0xffffffffu, 0x40800000);
    M32(M32(0x2191ec8) + 8) |= 1;
    M32(0x2191ecc) = f4a1c60(0, 0x3f800000, 0, 0xffffffffu, 0x45354000);
    M32(M32(0x2191ecc) + 8) |= 1;
    if (M8(0x2378c75) == 6) f438540();
    f4d2e04(RS_DESC);
    f4d2e04(RS_NAME);
    return 0;
}
#undef RS_NAME
#undef RS_DESC
#undef RS_GLYPH
#undef RS_JPG
#undef NAME
#undef WIDE640


