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

uint32_t f431ae0(void) {
    TODO_BODY();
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

uint32_t f436330(int32_t param_1) {
    TODO_BODY();
}

