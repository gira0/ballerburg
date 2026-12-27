/* P9.09: C skeleton. Write the bodies; keep the signatures unless the explanation says otherwise.
   Reference: extracted_out/decomp/functions/<address>.c (Ghidra). Original bugs keep their
   code and carry an ORIGINAL BUG comment (docs/original-bugs.md). */
#include "arena.h"
#include "protos.h"
#include <math.h>

#define MI16(a) (*(int16_t *)(arena + (a)))


/* x87 status word as Ghidra shows it: C0 (less) bit 8, C2 (unordered) bit 10, C3 (equal) bit 14, packed to a
   16-bit value and returned as float (the function's return value is this last compare). */
static float fsw_cmp(float a, float b) {
    return (float)(uint16_t)(((a < b) ? 0x100u : 0u) | ((a == b) ? 0x4000u : 0u));
}
static float fsw_cmp_nan(float a, float b) {
    return (float)(uint16_t)(((a < b) ? 0x100u : 0u) | ((isnan(a) || isnan(b)) ? 0x400u : 0u) |
                             ((a == b) ? 0x4000u : 0u));
}

/* Procedures outside this module, declared for L1 (not game code of P9.09). */
void f4a5170(void);   /* FUN_004a5170, called by f44e360 */
void f438f80(void);   /* FUN_00438f80 */
void f40ceb0(void);   /* FUN_0040ceb0 */
void f481a00(int32_t);/* FUN_00481a00 */
void f4a1e40(int32_t, int32_t, int32_t, int32_t, int32_t, int32_t);  /* FUN_004a1e40, draw rect */
/* Library and bridge procedures (outside P9.09; arguments as in Ghidra). Host strings are C pointers,
   game strings are arena addresses. */
void f4a23b0(uint32_t);  /* FUN_004a23b0, set colour */
uint32_t f4a23c0(void);  /* FUN_004a23c0, current colour */
int32_t f4a25d0(uint32_t);  /* FUN_004a25d0, text width of a game string */
void f482760(int32_t, uint32_t);  /* FUN_00482760 */
void lib_sprintf_arena(uint32_t dst, uint32_t fmt, ...); /* FUN_004b8b92 writing into the arena */
void f459cc0(int32_t, int32_t, int32_t, int32_t);  /* FUN_00459cc0, window frame */
int8_t f4210e0(int32_t, uint32_t, int32_t);  /* FUN_004210e0 */
uint8_t f4185a0(int32_t);                     /* FUN_004185a0 */
uint32_t f42bc60(int32_t, uint32_t, uint32_t, uint32_t);  /* FUN_0042bc60 */
void f4a1b20(uint32_t verts, int32_t n);      /* FUN_004a1b20 */
void f4a1b10(uint32_t verts, int32_t n);      /* FUN_004a1b10, draw 2D polygon */
void lib_cstring_format(uint32_t dst, uint32_t fmt, int32_t a);  /* FUN_004d0315 */
uint32_t f401820(uint32_t);  /* FUN_00401820, integer square root */
void f45b880(void);
int32_t f4a02d0(int32_t, int32_t);  /* FUN_004a02d0, angle of a vector (4096 per turn) */
void f44c7f0(uint32_t);
void f44c710(uint32_t);
void f44c970(int32_t);
void f44cb60(int32_t);
void f44cdd0(uint32_t);
void f44ce60(void);
void f49ec50(uint32_t);  /* FUN_0049ec50, destroys a model node tree */
void f45a340(void);
void f456c40(void);
void f4a2510(int32_t, int32_t, int32_t, int32_t, uint32_t, uint32_t);  /* viewport */
void f4a2590(uint32_t, uint32_t, uint32_t);  /* float bits */
void f4a2490(uint32_t);
uint32_t f4a1e00(uint32_t);
void f4a1ee0(int32_t);
uint32_t f4a8e60(void);    /* FUN_004a8e60, takes a free effect record */
void f4a8e80(int32_t);      /* FUN_004a8e80, links it into the list */
void f4a4c30(uint32_t param_1, uint8_t param_2);
int32_t f411ef0(void);
void f4a1d10(void);
void f4a1b90(uint32_t);
void f4a2570(int32_t);
void f4a2580(int32_t);
void f4a2500(uint32_t);
void f4a1ab0(uint32_t verts, int32_t n);  /* FUN_004a1ab0, draw polygon */
void f4a1f60(void);
void f4a2430(uint32_t);  /* FUN_004a2430, set font */
void f4a2550(int32_t);   /* FUN_004a2550, set draw mode */
void f4a1f00(int32_t, int32_t, uint32_t);  /* FUN_004a1f00, text out, game string (arena address) */
void lib_text_out_host(int32_t, int32_t, const char *); /* FUN_004a1f00 with a host buffer (bridge) */
void lib_sprintf_1i(char *dst, uint32_t fmt, int32_t a); /* FUN_004b8b92 with one int (bridge) */
void f4517a0(void);      /* FUN_004517a0, module */
void f4a1f50(int32_t, int32_t, int32_t, int32_t);
void lib_sprintf_s(char *dst, uint32_t fmt, uint32_t str);             /* FUN_004b8b92, one string (bridge) */
void lib_sprintf_si(char *dst, uint32_t fmt, uint32_t str, int32_t a); /* FUN_004b8b92, string and int (bridge) */
void f458ae0(uint32_t, int32_t, int32_t, int32_t, uint32_t, int32_t, int32_t); /* module, written below */
void f45a040(int32_t, int32_t, int32_t, int32_t);  /* module */
void f499c20(void);     /* FUN_00499c20, terminal call in 0x45b8c0 (reason not established) */
uint32_t f4a2100(uint32_t, uint32_t);  /* FUN_004a2100 */
void f4d2e04(void);     /* FUN_004d2e04 */
void lib_fmt_path(uint32_t *out, uint32_t fmt, const char *s, int32_t n); /* FUN_004d0315, bridge */ /* FUN_004a1f50, filled rectangle */
void lib_sprintf_2i(char *dst, uint32_t fmt, int32_t a, int32_t b); /* FUN_004b8b92, two ints (bridge) */
void f4a7480(uint32_t);  /* FUN_004a7480, sound trigger */
uint32_t f499af0(void);  /* FUN_00499af0, allocates an event record */
void f499b40(uint32_t); /* FUN_00499b40 */
void f4a25c0(int32_t, int32_t, int32_t, int32_t, int32_t, int32_t, int32_t, int32_t); /* FUN_004a25c0 */

/* Table 0x51a644 (screen width per mode): 32-bit entries, index DAT_02191e70 (dword), stride 4.
   Settled from the disassembly: every reference is `cmp/mov dword ptr [reg*4 + 0x51a644]` (2026-12-27). */
static uint32_t screen_entry(void) { return M32(0x51a644u + 4u * M32(0x2191e70u)); }
static uint32_t sel_block(void) { return screen_entry() == 0x280 ? 0x51f700u : 0x5205b0u; }

/* 0x44d3a0  Ghidra FUN_0044d3a0  reference: functions/0x44d3a0.c */
float f44d3a0(int32_t param_1, int32_t param_2, int32_t param_3, int32_t param_4) {
    const int32_t p1 = param_1, p2 = param_2, p3 = param_3, p4 = param_4;
    const float k = 0.01953125f;
    float fVar2 = (float)p3 * k * (float)p3 * k;
    float fVar3 = (float)(int32_t)((uint32_t)(p1 - p3) & 0xfffffc00u) * k;
    float fVar4 = (float)(int32_t)((uint32_t)(p2 - p3) & 0xfffffc00u) * k;
    float fVar5 = (float)(int32_t)(((uint32_t)(p1 + p3) & 0xfffffc00u) + 0x400u) * k;
    float fVar6 = (float)(int32_t)(((uint32_t)(p2 + p3) & 0xfffffc00u) + 0x400u) * k;
    int32_t count = MI32(0x21d6118u);
    float fVar7 = (float)count;
    if (0 < count) {
        uint32_t pf = 0x2192128u;           /* pfVar8: 17-float records, field 4 is an int-like count */
        float fVar9 = (float)count;
        do {
            float x = MF(pf - 8u);
            fVar7 = fsw_cmp(x, fVar3);
            if (x >= fVar3 && !(x == fVar3)) {
                x = MF(pf - 8u);
                fVar7 = fsw_cmp_nan(x, fVar5);
                if (x < fVar5) {
                    float y = MF(pf);
                    fVar7 = fsw_cmp(y, fVar4);
                    if (y >= fVar4 && !(y == fVar4)) {
                        y = MF(pf);
                        fVar7 = fsw_cmp_nan(y, fVar6);
                        if (y < fVar6) {
                            float dx = MF(pf - 8u) - (float)p1 * k;
                            float dy = MF(pf) - (float)p2 * k;
                            float d2 = dx * dx + dy * dy;
                            fVar7 = fsw_cmp_nan(d2, fVar2);
                            if (d2 < fVar2) {
                                float v = MF(pf + 16u);
                                fVar7 = v;
                                if ((int32_t)v < p4 * 3) {
                                    fVar7 = (float)((int32_t)v / 3);
                                    MF(pf + 16u) = (float)(((int32_t)v % 3) | (p4 * 3));
                                }
                            }
                        }
                    }
                }
            }
            pf += 0x44u;
            fVar9 = (float)((int32_t)fVar9 - 1);
        } while (fVar9 != 0.0f);
    }
    return fVar7;
}

/* per-byte blend used by the sky/light ramps: b + (((a - b) * t) >> 8) for each of the 4 bytes */
static uint32_t lerp_rgba(uint32_t a, uint32_t b, int32_t t) {
    uint32_t out = 0;
    for (int k = 0; k < 32; k += 8) {
        int32_t x = (a >> k) & 0xff, y = (b >> k) & 0xff;
        out |= (uint32_t)((y + (((x - y) * t) >> 8)) & 0xff) << k;
    }
    return out;
}

/* byte blend with 5-bit weight used for the map and palette strips */
static uint32_t lerp5(uint8_t x, uint8_t y, int32_t w) {
    return (uint8_t)(x + (((y - x) * w) >> 5));
}

/* 0x44d500  Ghidra FUN_0044d500  reference: functions/0x44d500.c
   Day/night update: blends the two nearest map textures and palette strips, sets the light level of
   all object records, blends the 8 sky colour sets and adds the glow of burning castles to the map. */
uint32_t f44d500(void) {
    uint32_t mode = M8(0x02399975u + (int8_t)M8(0x02378c77u) * 0x144);
    int32_t time = MI32(0x02378c58u);
    uint32_t i0 = 0, i1 = 0;   /* uninitialised stack slots in the original when mode > 4 */
    int32_t w = (int32_t)mode;
    uint32_t i, k, a, b, d;
    switch (mode) {
    case 0: i0 = (time >> 5) & 0xff; i1 = ((time >> 5) + 1) & 0xff; w = time & 0x1f; break;
    case 1: i0 = 0xf0; i1 = 0xf1; w = 0; break;
    case 2: i0 = 0x40; i1 = 0x41; w = 0; break;
    case 3: i0 = 0xc0; i1 = 0xc1; w = 0; break;
    case 4: i0 = (time >> 2) & 0xff; i1 = ((time >> 2) + 1) & 0xff; w = (time & 3) << 3; break;
    }
    a = 0x00573a10u + i0 * 0xc000u;
    b = 0x00573a10u + i1 * 0xc000u;
    for (i = 0; i < 0x4000; i++, a += 3, b += 3) {
        M32(0x02173af0u + i * 4) = lerp5(M8(a), M8(b), w)
                                 | lerp5(M8(a + 1), M8(b + 1), w) << 8
                                 | lerp5(M8(a + 2), M8(b + 2), w) << 16
                                 | (uint32_t)M8(0x02183af0u + i) << 24;
    }
    if (M32(0x02191e7cu) == 1) {
        /* debug view: show the blocked cells of the 64x64 grid */
        uint32_t grid = M32(0x02399870u);
        for (i = 0; i < 0x4000; i++) M32(0x02173af0u + i * 4) = 0xff808080u;
        for (i = 0; i < 0x1f80; i += 0x80, grid += 0x40)
            for (k = 0; k < 0x3f; k++)
                if ((int8_t)M8(grid + k) < 0) M32(0x02177b70u + (i + k) * 4) = 0xff0000ffu;
    }
    a = 0x00572211u + i0 * 0x18u;
    b = 0x00572211u + i1 * 0x18u;
    for (i = 0; i < 8; i++, a += 3, b += 3) {
        /* channel order is swapped on the way out */
        M32(0x02173ad0u + i * 4) = lerp5(M8(a + 1), M8(b + 1), w)
                                 | lerp5(M8(a), M8(b), w) << 8
                                 | lerp5(M8(a - 1), M8(b - 1), w) << 16
                                 | 0xff000000u;
    }
    switch (mode) {
    case 0: case 4: w = (time = MI32(0x02378c58u), (time >> 5) & 0xff); break;
    case 1: case 2: w = 0; goto night;
    case 3: goto full;
    }
    if (w < 0x90 || w >= 0xf0) {
night:
        M32(M32(0x02192064u) + 0xd8) |= 0x10;
        w = 0;
    } else if (w < 0xa8) {
        M32(M32(0x02192064u) + 0xd8) &= 0xffffffefu;
        w = ((w - 0x90) * 0x100) / 0x18;
    } else if (w <= 0xd8) {
full:
        M32(M32(0x02192064u) + 0xd8) &= 0xffffffefu;
        w = 0xff;
    } else {
        M32(M32(0x02192064u) + 0xd8) &= 0xffffffefu;
        w = ((0xf0 - w) * 0x100) / 0x18;
    }
    for (i = 0; i < 0x400; i++)
        if (M8(0x0218aaf0u + i) != 0xff)
            M32(0x021d613cu + i * 0x44) = (uint32_t)w * 0x01010101u;
    for (i = 0; (int32_t)i < MI32(0x021d6118u); i++) {
        uint32_t src = M32(0x0218aef0u + i * 4);
        if (src != 0) M32(0x02192134u + i * 0x44) = M32(src);
    }

    /* step the 8-phase sky ramp */
    {
        uint32_t idx, next, cur, t;
        int32_t rem;
        uint32_t m2 = M8(0x02399975u + (int8_t)M8(0x02378c77u) * 0x144);
        time = MI32(0x02378c58u);
        switch (m2) {
        case 0: M32(0x0051a6c0u) += M32(0x02191ff0u) - (uint32_t)time; break;
        case 1: M32(0x02191ed8u) = 7; M32(0x0051a6c0u) = 0x200; break;
        case 2: M32(0x02191ed8u) = 1; M32(0x0051a6c0u) = 0x800; break;
        case 3: M32(0x02191ed8u) = 5; M32(0x0051a6c0u) = 0x300; break;
        case 4: M32(0x0051a6c0u) += M32(0x02191ff0u) * 8 - (uint32_t)time * 8; break;
        }
        idx = M32(0x02191ed8u);
        rem = MI32(0x0051a6c0u);
        if (rem < 0 && m2 != 1 && m2 != 2 && m2 != 3) {
            do {
                idx = (idx + 1) & 7;
                rem += MI32(0x0051a6c8u + idx * 0x28);
            } while (rem < 0);
            M32(0x0051a6c0u) = (uint32_t)rem;
            M32(0x02191ed8u) = idx;
        }
        next = (idx + 1) & 7;
        cur = idx * 0x28;
        next *= 0x28;
        t = (uint32_t)rem * 0xffu / M32(0x0051a6c8u + cur);
#define RAMP(off) lerp_rgba(M32((off) + cur), M32((off) + next), (int32_t)t)
        M32(0x0051a684u) = RAMP(0x0051a6ccu);
        M32(0x0051a690u) = RAMP(0x0051a6d4u) | 0xff000000u;
        M32(0x0051a688u) = RAMP(0x0051a6d8u);
        M32(0x0051a68cu) = RAMP(0x0051a6dcu);
        M32(0x0051a694u) = RAMP(0x0051a6ecu);
        M32(0x0051a698u) = RAMP(0x0051a6e0u);
        M32(0x0051a69cu) = RAMP(0x0051a6e4u);
        M32(0x0051a6a0u) = RAMP(0x0051a6e8u);
#undef RAMP
    }

    d = M32(0x02378c58u) & 0x1fff;
    if (d < 0x200) M8(0x0051a83du) = (uint8_t)(d >> 1);
    else if (d < 0xe00) M8(0x0051a83du) = 0xff;
    else if (d < 0x1000) M8(0x0051a83du) = (uint8_t)((0xfff - d) >> 1);
    else M8(0x0051a83du) = 0;

    /* tint the 19 base colours by the current light colour */
    d = M32(0x0051a694u);
    for (i = 0; i < 0x39; i += 3) {
        M8(0x0051a448u + i) = (uint8_t)((M8(0x0051a40cu + i) * ((d >> 16) & 0xff)) >> 8);
        M8(0x0051a449u + i) = (uint8_t)((M8(0x0051a40du + i) * ((d >> 8) & 0xff)) >> 8);
        M8(0x0051a44au + i) = (uint8_t)((M8(0x0051a40eu + i) * (d & 0xff)) >> 8);
    }

    /* glow around every player whose flag byte is set */
    for (uint32_t p = 0x0237f47cu; p < 0x02384cacu; p += 0x160c) {
        uint8_t flag = M8(p + 0x15a6);
        uint32_t px;
        if (flag == 0) continue;
        px = 0x02173af0u + 4u * (uint32_t)(
                 ((((int16_t)M16(p + 6) + (int16_t)M16(p + 4)) >> 11) + 0x3b) * 0x80
               + (((int16_t)M16(p + 2) + (int16_t)M16(p)) >> 11) + 0x3b);
        for (i = 0; i < 12; i++, px += 0x200) {
            for (k = 0; k < 12; k++) {
                uint32_t v = M32(px + k * 4);
                int32_t add = (int32_t)(M8(0x02173a40u + i * 12 + k) * ((flag - 1) & 3) * 0x28) >> 8;
                for (int c = 0; c < 24; c += 8) {
                    int32_t ch = (v >> c) & 0xff;
                    ch = ch + add < 0xff ? ch + add : 0xff;
                    v = (v & ~(0xffu << c)) | ((uint32_t)(ch & 0xff) << c);
                }
                M32(px + k * 4) = v;
            }
        }
    }
    return 0;
}

/* 0x44e300  Ghidra FUN_0044e300  reference: functions/0x44e300.c */
uint32_t f44e300(uint32_t param_1, int32_t param_2) {
    /* Per-channel add with clamp at 0xff (channels 0xff..0xfe kept, >= 0xff becomes 0xff). Alpha byte kept. */
    int32_t r = (int32_t)((param_1 >> 16) & 0xff) + param_2;
    int32_t g = (int32_t)((param_1 >> 8) & 0xff) + param_2;
    int32_t b = (int32_t)(param_1 & 0xff) + param_2;
    if (r > 0xfe) r = 0xff;
    if (g > 0xfe) g = 0xff;
    if (b > 0xfe) b = 0xff;
    return (((uint32_t)r << 8 | (uint32_t)g) << 8) | (param_1 & 0xff000000u) | (uint32_t)b;
}

/* 0x44e360  Ghidra FUN_0044e360  reference: functions/0x44e360.c */
void f44e360(int32_t param_1, int32_t param_2, uint32_t param_3) {
    /* Table of 20-byte entries at 0x561250 (one per param_1), inputs from the 0x160c-byte record at 0x237f478. */
    float fVar1, fVar2, fVar3, fVar5;
    uint32_t uVar4, uVar6;
    int32_t iVar5 = param_1 * 0x160c;
    uint32_t entry = 0x561250u + (uint32_t)param_1 * 20u;

    M32(entry + 4)  = 0x40c00000u;                                  /* 6.0f */
    fVar1 = (float)(int8_t)M8(0x237f478u + iVar5) * 20.0f;
    MF(entry + 8)   = fVar1;
    fVar2 = (float)(int8_t)M8(0x237f479u + iVar5) * -20.0f;
    MF(entry + 16)  = fVar2;
    M32(entry)      = param_3;
    uVar4 = (M16(0x237f4eeu + (uint32_t)param_2 * 12u + (uint32_t)iVar5) >> 5) & 0x1f;
    uVar6 = M16(0x237f4eeu + (uint32_t)param_2 * 12u + (uint32_t)iVar5) & 0x1f;
    fVar3 = (float)(M8(0x53649bu) << 7) * 0.01953125f;
    switch (M8(0x237f486u + iVar5)) {
    case 0:
        MF(entry + 8)  = (float)uVar6 * 5.0f + fVar1 + fVar3;
        fVar2 = fVar2 - ((float)uVar4 * 5.0f + fVar3);
        break;
    case 1:
        MF(entry + 8)  = fVar1 - ((float)uVar4 * 5.0f + fVar3);
        fVar2 = fVar2 - ((float)uVar6 * 5.0f + fVar3);
        break;
    case 2:
        MF(entry + 8)  = fVar1 - ((float)uVar6 * 5.0f + fVar3);
        fVar2 = (float)uVar4 * 5.0f + fVar2 + fVar3;
        break;
    case 3:
        MF(entry + 8)  = (float)uVar4 * 5.0f + fVar1 + fVar3;
        uVar4 = uVar6;
        fVar2 = (float)uVar4 * 5.0f + fVar2 + fVar3;
        break;
    default:
        /* No write of entry+16 here: the default path skips it (Ghidra switchD default). */
        fVar5 = (float)(int16_t)M16(0x237f47au + (uint32_t)param_1 * 0x160cu) * 0.01953125f;
        MF(entry + 12) = fVar5;
        f4a5170();
        return;
    }
    MF(entry + 16) = fVar2;
    fVar5 = (float)(int16_t)M16(0x237f47au + (uint32_t)param_1 * 0x160cu) * 0.01953125f;
    MF(entry + 12) = fVar5;
    f4a5170();
}

/* 0x44e530  Ghidra FUN_0044e530  reference: functions/0x44e530.c */
void f44e530(void) {
    uint32_t verts = 0x026ffc00u, p, r;
    float tab[68];
    int32_t i, j;
    f4a1d10();
    f4a1b90(M32(0x02191ff8u));
    f4a2570(0);
    f4a2580(1);
    f4a23b0(0xffffffffu);
    f4a2500(M32(0x0218ef08u));
    for (i = 0; i <= 32; i++) {
        double a = (double)i * (double)0.03125f * (double)6.2831854820251465f;
        tab[(i + 1) * 2] = (float)sin(a);
        tab[(i + 1) * 2 + 1] = (float)cos(a);
    }
    /* four ring effects of 20 bytes each at 0x561254: time left, x, y, z */
    for (p = 0x00561258u; p < 0x005612a8u; p += 20) {
        float t = (float)((double)MF(p - 4) - (double)MF(0x0053be6cu)), size;
        uint32_t alpha = 0x80, col;
        MF(p - 4) = t;
        if (t <= 0.0f) {
            MF(p - 4) = -1.0f;
            continue;
        }
        size = (float)((double)t * (double)0.1666666716337204f * 90.0 + 2.0);
        if (t < 2.0f) alpha = (uint8_t)(int32_t)(int64_t)((double)t * 0.5 * 128.0);
        col = alpha << 24 | 0x80c8c8u;
        /* the dome: 15 rings inwards (height factor -4) then rings 2..15 (factor -40) */
        for (r = 0; r < 2; r++) {
            int32_t k = r == 0 ? 15 : 2;
            for (;;) {
                float kk = (float)((double)k * (double)0.06666667014360428f);
                float rad = (float)((double)size * (double)k * (double)0.06666667014360428f);
                float h = (float)(2.0 - ((double)kk + (double)kk));
                float y = (float)((1.0 - (double)MF(p - 4) * (double)0.1666666716337204f) * (double)h * (double)h
                                  * (double)h * (r == 0 ? -4.0 : -40.0) + (double)MF(p + 4));
                for (j = 0; j < 32; j++) {
                    /* the first pass takes corner 0 from the next table step, the second from this one */
                    int32_t a0 = r == 0 ? 5 : 3, a1 = r == 0 ? 3 : 5, v;
                    float px[4], py[4], pz[4];
                    px[0] = (float)((double)rad * tab[j * 2 + a0] + MF(p));
                    pz[0] = (float)((double)rad * tab[j * 2 + a0 - 1] + MF(p + 8));
                    px[1] = (float)((double)rad * tab[j * 2 + a1] + MF(p));
                    pz[1] = (float)((double)rad * tab[j * 2 + a1 - 1] + MF(p + 8));
                    px[2] = px[1]; pz[2] = pz[1];
                    px[3] = px[0]; pz[3] = pz[0];
                    py[0] = py[1] = y;
                    py[2] = py[3] = MF(p + 4);
                    for (v = 0; v < 4; v++) {
                        uint32_t q = verts + (uint32_t)v * 24;
                        MF(q) = px[v];
                        MF(q + 4) = py[v];
                        MF(q + 8) = pz[v];
                        M32(q + 12) = col;
                        MF(q + 16) = (v == 1 || v == 2) ? 1.0f : 0.0f;
                        MF(q + 20) = (v >= 2) ? 1.0f : 0.0f;
                    }
                    f4a1ab0(verts, 4);
                }
                if (r == 0) { if (--k <= 1) break; }
                else { if (++k >= 16) break; }
            }
        }
    }
    f4a1f60();
}

/* 0x44e850  Ghidra FUN_0044e850  reference: functions/0x44e850.c: the per-frame animation of the models of all
   castles (cannon turning, damaged towers, flags, the weapons' headings) and of the camera arrow */
static uint32_t model_of(uint32_t table, uint32_t i) { return M32(table + i * 4); }
static void node_clear(uint32_t node) { M32(node + 0xd8) &= 0xffffffefu; }
static float turn(int32_t units) { return (float)((double)units * (double)0.000244140625f * (double)6.2831854820251465f); }
/* heading of a weapon: castle rotation (quarter turns) minus its own 10-bit angle (91/16 units per step) */
static int32_t heading(uint32_t pb, uint16_t w) {
    return (int32_t)M8(0x0237f486u + pb) * 0x400 - (int32_t)(((uint32_t)(w & 0x3ff) * 91) >> 4);
}

uint32_t f44e850(void) {
    uint32_t u, cam;
    int32_t p;
    double ang;
    MF(0x021e7144u) = (float)((double)MF(0x0053be6cu) + (double)MF(0x021e7144u));
    if (MF(0x021e7144u) > 256.0f) MF(0x021e7144u) = (float)((double)MF(0x021e7144u) - 256.0);
    u = (uint32_t)(MI32(0x02378c54u) >> 5) & 0xff;
    ang = atan2((double)(MI32(0x02384c64u + u * 8) + MI32(0x0239986cu)),
                (double)(MI32(0x02399868u) - MI32(0x02384c60u + u * 8))) + (double)3.1415927410125732f;
    for (p = 0; p < 4; p++) {
        uint32_t pb = (uint32_t)p * 0x160cu, base = (uint32_t)p * 0x390u, n;
        /* the player's flag/turbine building (slot at 0x237f48b) */
        n = M8(0x0237f48bu + pb);
        if (n != 0xff && (M16(0x0237f4f0u + pb + n * 0xc) & 0xc000) != 0x4000) {
            uint32_t m = model_of(0x0221efd0u, n + base), m2;
            if (M8(0x0237f4f2u + pb + n * 0xc) < (M8(0x00535185u) >> 1)) {
                if (m != 0) {
                    M32(M32(m + 0x18) + 0xd8) |= 0x10;
                    M32(M32(M32(m + 0x18) + 0x18) + 0xd8) |= 0x10;
                    m2 = model_of(0x0221f2f0u, n + base);
                    if (m2 != 0) M32(M32(m2 + 0x18) + 0xd8) |= 0x10;
                }
            } else if (m != 0) {
                double f = 1.5707963705062866 + ang + (double)3.1415927410125732f;
                uint32_t n2;
                node_clear(M32(m + 0x18));
                node_clear(M32(M32(m + 0x18) + 0x18));
                MF(M32(m + 0x18) + 0x30) = (float)(f - (double)MF(m + 0x30));
                n2 = M32(M32(m + 0x18) + 0x18);
                MF(n2 + 0x40) = (float)((double)MF(n2 + 0x40)
                    - ((double)M8(0x02399970u + (uint32_t)((int8_t)M8(0x02378c77u) * 0x144)) * (double)0.800000011920929f
                       + 0.5) * (double)MF(0x0053be6cu));
                m2 = model_of(0x0221f2f0u, n + base);
                if (m2 != 0) {
                    node_clear(M32(m2 + 0x18));
                    MF(m2 + 0x30) = (float)f;
                    M32(M32(m2 + 0x18) + 0x40) = M32(M32(M32(m + 0x18) + 0x18) + 0x40);
                }
            }
        }
        /* turbines (building type 0x1b) */
        n = M8(0x0237f48cu + pb);
        while (n != 0xff) {
            if ((M16(0x0237f4eeu + pb + n * 0xc) & 0xfc00) == 0x6c00) {
                uint32_t node = M32(model_of(0x0221efd0u, n + base) + 0x18);
                MF(node + 0x30) = (float)((double)MF(0x0053be6cu) * 0.5 + (double)MF(node + 0x30));
            }
            n = M8(0x0237f4edu + pb + n * 0xc);
        }
        /* weapons */
        n = M8(0x0237f493u + pb);
        while (n != 0xff) {
            uint32_t wr = pb + n * 0x24, m = model_of(0x0221fd40u, n + base), m2 = model_of(0x0221fd74u, n + base);
            uint32_t type = M16(0x0237ff02u + wr) >> 10, k;
            uint16_t w = M16(0x0237ff0eu + wr);
            float a;
            switch (type) {
            case 0x22: case 0x23: case 0x24: case 0x25: case 0x26: case 0x2d: case 0x31: case 0x32:
                a = turn(heading(pb, w));
                MF(m + 0x30) = a;
                MF(m2 + 0x30) = a;
                break;
            case 0x2e: case 0x2f: case 0x30: case 0x33:
                MF(m + 0x30) = turn(heading(pb, w));
                break;
            case 0x2b: case 0x2c:
                MF(m + 0x30) = turn(heading(pb, w));
                MF(M32(m + 0x18) + 0x20) = (float)((double)(-11 * (int32_t)(int8_t)((w >> 10) + 5))
                    * (double)0.000244140625f * -(double)6.2831854820251465f);
                break;
            case 0x34: case 0x35:
                /* flying weapons: position between the previous (+0x12) and current (+0x0c) cell */
                for (k = 0; k < 3; k++) {
                    int32_t now = (int16_t)M16(0x0237ff0cu + k * 2 + wr), was = (int16_t)M16(0x0237ff12u + k * 2 + wr);
                    float b = (float)((double)was * (double)0.01953125f);
                    MF(m + 0xc0 + k * 4) = (float)(((double)now * (double)0.01953125f - (double)was * (double)0.01953125f)
                                                   * (double)MF(0x0053be68u) + (double)b);
                }
                if (type == 0x34) {
                    MF(m + 0x30) = (float)((double)(((uint32_t)M16(0x0237ff06u + wr) - 0x400u) & 0xfff)
                        * (double)0.000244140625f * -(double)6.2831854820251465f);
                    if (M8(0x0237ff07u + wr) & 0x20) {
                        uint32_t node = M32(m + 0x18);
                        MF(node + 0x40) = (float)((double)MF(0x0053be6cu) * 16.0 + (double)MF(node + 0x40));
                        node = M32(M32(m + 0x18) + 0x10);
                        MF(node + 0x40) = (float)((double)MF(0x0053be6cu) * 16.0 + (double)MF(node + 0x40));
                    }
                }
                break;
            default: break;
            }
            n = M8(0x0237ff01u + wr);
        }
    }
    /* the arrow that shows the heading of the selected weapon or of the opponent */
    cam = M32(0x02192068u);
    {
        uint32_t pb = M32(0x02378c6cu) * 0x160cu, sel = M8(0x023a3838u);
        uint8_t mode = M8(0x0239b377u);
        if (mode == 4) {
            MF(cam + 0x40) = (float)((double)((int32_t)(((uint32_t)(M16(0x0237ff12u + sel * 0x24 + pb) & 0x3ff) * 91) >> 4)
                - (int32_t)M8(0x0237f486u + pb) * 0x400) * (double)0.000244140625f * (double)6.2831854820251465f
                + (double)3.1415927410125732f);
        } else if (mode == 6) {
            MF(cam + 0x40) = (float)((double)(M16(0x0237ff06u + sel * 0x24 + pb) & 0xfff) * (double)0.000244140625f
                * (double)6.2831854820251465f + (double)1.5707963705062866f);
        } else if (mode == 10) {
            uint32_t t = M8(0x02380a1eu + pb + M8(0x02380a21u + pb)), tb = t * 0x160c;
#define MID(b, o) (((int16_t)M16((o) + (b)) + (int16_t)M16((o) - 2 + (b))) >> 1)
            double a = atan2((double)(MID(pb, 0x0237f482u) - MID(tb, 0x0237f482u)),
                             (double)(MID(pb, 0x0237f47eu) - MID(tb, 0x0237f47eu)));
#undef MID
            MF(cam + 0x40) = (float)(a - (double)1.5707963705062866f);
            return 0;
        } else {
            MF(cam + 0x40) = (float)((double)MF(0x0221970cu) + (double)3.1415927410125732f);
        }
    }
    M32(cam + 0xd8) &= 0xffffffefu;
    return 0;
}

/* ---- the animation of the special weapons, per frame since the shot button (0x44f2a0) ---- */
static float fbits(uint32_t v) { union { uint32_t u; float f; } x; x.u = v; return x.f; }
/* child and next pointers of a model node */
static uint32_t kid(uint32_t n) { return M32(n + 0x18); }
static uint32_t sib(uint32_t n) { return M32(n + 0x10); }
static void show(uint32_t n) { M32(n + 0xd8) |= 0x10; }
static void hide(uint32_t n) { M32(n + 0xd8) &= 0xffffffefu; }
/* sine table of 4096 entries, `off` is a byte offset */
static double sine(uint32_t off) { return (int16_t)M16(M32(0x02385498u) + off); }

/* world position of a node in the particle system's frame */
static void to_particle_space(uint32_t n, float out[3]) {
    uint32_t cam = M32(0x02191ff8u);
    double dx = (double)MF(n + 0xb0) - MF(cam + 0xb0);
    double dy = (double)MF(n + 0xb4) - MF(cam + 0xb4);
    double dz = (double)MF(n + 0xb8) - MF(cam + 0xb8);
    int i;
    for (i = 0; i < 3; i++)
        out[i] = (float)(dx * MF(cam + 0x80 + 4 * i) + dy * MF(cam + 0x90 + 4 * i) + dz * MF(cam + 0xa0 + 4 * i));
}

static void spot_colour(uint32_t o, uint8_t alpha) {
    M8(o + 0x1f) = alpha;
    M8(o + 0x1e) = M8(0x0051a454u);
    M8(o + 0x1d) = M8(0x0051a455u);
    M8(o + 0x1c) = M8(0x0051a456u);
}

static void spot_place(uint32_t o, const float pos[3]) {
    MF(o + 8) = pos[0];
    MF(o + 0xc) = pos[1];
    MF(o + 0x10) = pos[2];
}

/* four jets fired along the barrel direction */
static void muzzle_jets(uint32_t obj, const float pos[3], uint32_t size, float speed, float rise,
                        uint32_t growth, int smoke) {
    float sn = (float)__builtin_sin((double)MF(obj + 0x30));
    float cs = (float)__builtin_cos((double)MF(obj + 0x30));
    int i;
    for (i = 0; i < 4; i++) {
        uint32_t o = f4a8e60();
        double vx, k = (double)i;
        float vy, vz;
        if (o == 0) continue;
        spot_place(o, pos);
        M32(o + 0x48) = M32(0x02378c54u) + 0x1e;
        M32(o + 0x20) = 1;
        M32(o + 0x14) = size;
        M32(o + 0x18) = size;
        vx = k * sn * speed;
        spot_colour(o, 0xdc);
        MF(o + 0x4c) = (float)vx;
        M32(o + 100) = growth;
        M32(o + 0x68) = growth;
        M8(o + 0x6f) = 0xf9;
        M8(o + 0x6e) = 0;
        M8(o + 0x6d) = 0;
        M8(o + 0x6c) = 0;
        M32(o + 0x70) = 0;
        if (smoke) M32(o + 0x78) = 2;
        vy = (float)(k * rise);
        MF(o + 0x50) = vy;
        vz = (float)(k * cs * speed);
        MF(o + 0x54) = vz;
        MF(o + 0x58) = (float)(vx * -0.03f);
        MF(o + 0x5c) = (float)((double)vy * -0.03f);
        MF(o + 0x60) = (float)((double)vz * -0.03f);
        f4a8e80((int32_t)o);
    }
}

/* one drifting puff: life in ticks, size, alpha, vertical speed, random-speed scale, growth */
static void puff(const float pos[3], uint32_t life, uint32_t size, uint8_t alpha, uint32_t fall,
                 float scale, uint32_t growth) {
    uint32_t o;
    int32_t r;
    f411ef0();
    o = f4a8e60();
    if (o == 0) return;
    M32(o + 0x48) = M32(0x02378c54u) + life;
    spot_place(o, pos);
    M32(o + 0x20) = 0;
    M32(o + 0x14) = size;
    M32(o + 0x18) = size;
    spot_colour(o, alpha);
    r = f411ef0();
    M32(o + 0x50) = fall;
    MF(o + 0x4c) = (float)((double)r * scale);
    r = f411ef0();
    MF(o + 0x54) = (float)((double)r * scale);
    M32(o + 0x58) = 0;
    M32(o + 0x5c) = 0;
    M32(o + 0x60) = 0;
    M32(o + 100) = growth;
    M32(o + 0x68) = growth;
    M8(o + 0x6f) = 0xff;
    M8(o + 0x6e) = 0;
    M8(o + 0x6d) = 0;
    M8(o + 0x6c) = 0;
    M32(o + 0x70) = 0;
    M32(o + 0x78) = 2;
    f4a8e80((int32_t)o);
}

/* the glowing node settles into a fixed state; its grey level fades with `param / 3` */
static void flash(uint32_t n, int32_t param, uint32_t speed, int scaled) {
    double third = (double)param * 0.33333334f;
    uint32_t a;
    hide(n);
    M32(n + 0x50) = speed;
    M32(n + 0x54) = 0;
    M32(n + 0x58) = 0;
    M32(n + 0x60) = 0;
    M32(n + 100) = speed;
    M32(n + 0x68) = 0;
    M32(n + 0x70) = 0;
    M32(n + 0x74) = 0;
    MF(n + 0x78) = scaled ? (float)(third * 0.6f) : (float)third;
    a = (uint8_t)(int32_t)(255.0f - third * 255.0f);
    M32(n + 0x10c) = a * 0x010101u;
}

static int puff_skips(int32_t magic, int32_t param) { return (magic % param) & 2; }

/* 0x44f2a0  Ghidra FUN_0044f2a0  reference: functions/0x44f2a0.c */
uint32_t f44f2a0(int32_t param_1, int32_t param_2, int32_t param_3) {
    int32_t p = param_3;
    uint32_t type = M16(0x0237ff02u + param_1 * 0x160c + param_2 * 0x24) >> 10;
    uint32_t idx = (uint32_t)(param_1 * 0x390 + param_2);
    uint32_t other = M32(0x0221fd74u + idx * 4);
    uint32_t obj = M32(0x0221fd40u + idx * 4);
    uint32_t n0, x, extra;
    int32_t full;
    double v;
    float pos[3];

    if (type < 0x22 || type > 0x33) return 0;
    full = (int32_t)(M8(0x00535192u + type) * 0x10u);

    switch (type) {
    case 0x22:
        if (p < 3) {
            x = sib(kid(obj));
            MF(x + 0x20) = (float)((double)MF(x + 0x20) - -0.5f);
            v = (1.0 - sine(0x800 + p * 0x2aa) * 0.000244140625f) * -1.7278761f;
        } else if (p < 0xb) {
            show(kid(kid(obj)));
            v = (1.0 - sine((p - 3) * 0x200) * 3.6905818e-05f) * -1.7278761f;
        } else if (p < 0x13) {
            v = (1.0 - sine((p - 0xb) * 0x200) * 1.9195331e-05f) * -1.7278761f;
        } else if (p < full - 0x2f) {
            v = -1.7278761f;
        } else if (p < full + 2) {
            f4a4c30((uint32_t)param_1, (uint8_t)param_2);
            x = sib(kid(obj));
            MF(x + 0x20) = (float)((double)MF(x + 0x20) + 0.15f);
            v = (1.0 - (double)(int32_t)(p - full - M8(0x005351b6u + type) + 0x32) * 0.02f) * -1.7278761f;
        } else {
            v = -0.0;
            hide(kid(kid(obj)));
        }
        goto swing;
    case 0x23:
    case 0x25:
        extra = M32(0x0221fda8u + idx * 4);
        if (p < 3) {
            x = sib(kid(obj));
            MF(x + 0x20) = (float)((double)MF(x + 0x20) - -0.5f);
            v = 1.0 - sine(0x800 + p * 0x2aa) * 0.000244140625f;
            if (extra != 0) M32(M32(0x0221fda8u + idx * 4) + 0x70) = 4;
        } else if (p < 0xb) {
            show(kid(kid(obj)));
            v = 1.0 - sine((p - 3) * 0x200) * 3.6905818e-05f;
        } else if (p < 0x13) {
            v = 1.0 - sine((p - 0xb) * 0x200) * 1.9195331e-05f;
        } else if (p < full - 0x2f) {
            v = 1.0;
        } else if (p < full + 2) {
            f4a4c30((uint32_t)param_1, (uint8_t)param_2);
            x = sib(kid(obj));
            MF(x + 0x20) = (float)((double)MF(x + 0x20) + 0.15f);
            v = 1.0 - (double)(int32_t)(p - full - M8(0x005351b6u + type) + 0x32) * 0.02f;
        } else {
            v = 0.0;
            hide(kid(kid(obj)));
            if (M32(0x0221fda8u + idx * 4) != 0) M32(M32(0x0221fda8u + idx * 4) + 0x70) = 3;
        }
        v = v * (type == 0x23 ? -1.7278761f : -1.2566371f);
        goto swing;
    case 0x24:
        n0 = kid(obj);
        if (p < 3) {
            x = sib(n0);
            MF(x + 0x20) = (float)((double)MF(x + 0x20) - -0.5f);
            v = 1.0 - sine(0x800 + p * 0x2aa) * 0.000244140625f;
        } else if (p < 0xb) {
            show(kid(n0));
            show(sib(kid(n0)));
            show(sib(sib(kid(n0))));
            v = 1.0 - sine((p - 3) * 0x200) * 3.6905818e-05f;
        } else if (p < 0x13) {
            v = 1.0 - sine((p - 0xb) * 0x200) * 1.9195331e-05f;
        } else if (p < full - 0x2f) {
            v = 1.0;
        } else if (p < full + 2) {
            f4a4c30((uint32_t)param_1, (uint8_t)param_2);
            x = sib(kid(obj));
            MF(x + 0x20) = (float)((double)MF(x + 0x20) + 0.15f);
            v = 1.0 - (double)(int32_t)(p - full - M8(0x005351b6u + type) + 0x32) * 0.02f;
        } else {
            v = 0.0;
            hide(kid(n0));
            hide(sib(kid(n0)));
            hide(sib(sib(kid(n0))));
        }
        MF(kid(obj) + 0x20) = (float)(v * -1.7278761f);
        M32(kid(other) + 0x20) = M32(kid(obj) + 0x20);
        M32(sib(kid(other)) + 0x20) = M32(sib(kid(obj)) + 0x20);
        return 0;
    case 0x26:
        n0 = kid(obj);
        if (p < 3) {
            x = sib(n0);
            MF(x + 0x20) = (float)((double)MF(x + 0x20) - -0.5f);
            v = 1.0 - sine(0x800 + p * 0x2aa) * 0.000244140625f;
        } else if (p < 0xb) {
            int i;
            for (x = sib(kid(n0)), i = 0; i < 5; i++, x = sib(x)) show(x);
            v = 1.0 - sine((p - 3) * 0x200) * 3.6905818e-05f;
        } else if (p < 0x13) {
            v = 1.0 - sine((p - 0xb) * 0x200) * 1.9195331e-05f;
        } else if (p < full - 0x2f) {
            v = 1.0;
        } else if (p < full + 2) {
            f4a4c30((uint32_t)param_1, (uint8_t)param_2);
            x = sib(kid(obj));
            MF(x + 0x20) = (float)((double)MF(x + 0x20) + 0.15f);
            v = 1.0 - (double)(int32_t)(p - full - M8(0x005351b6u + type) + 0x32) * 0.02f;
        } else {
            int i;
            v = 0.0;
            for (x = sib(kid(n0)), i = 0; i < 5; i++, x = sib(x)) hide(x);
        }
        MF(kid(obj) + 0x20) = (float)(v * -1.7278761f);
        MF(kid(kid(obj)) + 0x20) = -MF(kid(obj) + 0x20);
        M32(kid(other) + 0x20) = M32(kid(obj) + 0x20);
        M32(kid(kid(other)) + 0x20) = M32(kid(kid(obj)) + 0x20);
        M32(sib(kid(other)) + 0x20) = M32(sib(kid(obj)) + 0x20);
        return 0;
    case 0x2b:
    case 0x2c:
        if (p < 3) {
            v = 1.0 - sine(0x800 + p * 0x2aa) * 0.000244140625f;
        } else if (p < full - 0x2f) {
            v = 1.0;
            show(kid(kid(kid(obj))));
        } else if (p < full + 2) {
            x = sib(kid(kid(obj)));
            v = 1.0 - (double)(int32_t)(p - full - M8(0x005351b6u + type) + 0x32) * 0.02f;
            MF(x + 0x40) = (float)((double)MF(x + 0x40) + 0.5f);
        } else {
            v = 0.0;
            hide(kid(kid(kid(obj))));
        }
        MF(kid(kid(obj)) + 200) = (float)(v * 0.382f - 0.8f);
        MF(0x0221fddcu + idx * 4) = (float)v;
        return 0;
    case 0x2d:
        if (p < 3) {
            v = 1.0 - sine(0x800 + p * 0x2aa) * 0.000244140625f;
        } else if (p < full - 0x2f) {
            int i;
            v = 1.0;
            for (x = kid(kid(kid(obj))), i = 0; i < 4; i++, x = sib(x)) show(x);
        } else if (p < full + 2) {
            x = sib(kid(kid(obj)));
            v = 1.0 - (double)(int32_t)(p - full - M8(0x005351b6u + type) + 0x32) * 0.02f;
            MF(x + 0x40) = (float)((double)MF(x + 0x40) + 0.5f);
        } else {
            int i;
            v = 0.0;
            for (x = kid(kid(kid(obj))), i = 0; i < 4; i++, x = sib(x)) hide(x);
        }
        MF(kid(kid(obj)) + 200) = (float)(v * 1.5f - 0.5f);
        MF(0x0221fddcu + idx * 4) = (float)v;
        return 0;
    case 0x2e:
        x = kid(kid(obj));
        to_particle_space(x, pos);
        if (p == 1) {
            muzzle_jets(obj, pos, 0x3f19999au, 0.05f, -0.0176f, 0x3d4ccccdu, 0);
        } else if (p > 2) {
            show(x);
            if (!puff_skips(0x7cfd, p))
                puff(pos, 0x3c, 0x3d4ccccdu, 0x3e, 0xbccccccdu, 9.3e-08f, 0x3b51b717u);
            return 0;
        }
        flash(x, p, 0x3e99999au, 1);
        return 0;
    case 0x2f:
        x = kid(kid(obj));
        to_particle_space(x, pos);
        if (p == 1) {
            muzzle_jets(obj, pos, 0x3f19999au, 0.05f, -0.0176f, 0x3d4ccccdu, 0);
            flash(x, p, 0x3e99999au, 1);
        } else if (p < 3) {
            flash(x, p, 0x3e99999au, 1);
        } else {
            show(x);
            if (!puff_skips(0x7cfd, p))
                puff(pos, 0x3c, 0x3d4ccccdu, 0x3e, 0xbccccccdu, 9.3e-08f, 0x3b51b717u);
        }
        x = sib(kid(kid(obj)));
        to_particle_space(x, pos);
        if (p == 1) {
            muzzle_jets(obj, pos, 0x3f19999au, 0.05f, -0.0176f, 0x3d4ccccdu, 0);
            flash(x, p, 0x3e99999au, 1);
        } else if (p < 3) {
            flash(x, p, 0x3e99999au, 1);
        } else {
            show(x);
            if (!puff_skips(0x7d01, p))
                puff(pos, 0x3c, 0x3d4ccccdu, 0x3e, 0xbccccccdu, 9.3e-08f, 0x3b51b717u);
        }
        return 0;
    case 0x30:
    case 0x33:
        if (p == 1) {
            show(kid(kid(obj)));
            return 0;
        }
        if (full <= p) {
            hide(kid(kid(obj)));
            return 0;
        }
        x = sib(kid(kid(obj)));
        to_particle_space(x, pos);
        if (!puff_skips(0x7d01, p))
            puff(pos, 0x3c, 0x3e800000u, 0x3e, 0xbccccccdu, 1.93e-07f, 0x3bcb295fu);
        return 0;
    case 0x31:
        x = kid(kid(obj));
        to_particle_space(x, pos);
        if (p == 1) {
            muzzle_jets(obj, pos, 0x3fcccccdu, 0.17f, -0.05984f, 0x3e2e147bu, 0);
        } else if (p > 2) {
            show(x);
            if (!puff_skips(0x7cfd, p))
                puff(pos, 0x46, 0x3dcccccdu, 0x48, 0xbcf5c28fu, 1.23e-07f, 0x3bcb295fu);
            return 0;
        }
        flash(x, p, 0x3f800000u, 0);
        return 0;
    case 0x32: {
        uint32_t n, m, node;
        int32_t stage = 5, k, i;
        for (n = kid(obj), i = 0; i < 5; i++, n = sib(n)) show(kid(n));
        if (p < 0x2d) {
            stage = p / 9;
            k = p % 9;
            for (n = kid(obj), i = 0; i < stage; i++) n = sib(n);
            x = kid(n);
            to_particle_space(x, pos);
            if (k == 0) muzzle_jets(obj, pos, 0x3fcccccdu, 0.17f, -0.05984f, 0x3e2e147bu, 1);
            x = kid(n);
            MF(n + 200) = (float)((double)MF(0x0051a840u + k * 4) + 2.8f);
            if (k < 3) flash(x, k, 0x3e99999au, 1);
        }
        for (node = kid(obj), i = 0; i < stage; i++, node = sib(node)) {
            to_particle_space(kid(node), pos);
            if (!puff_skips(0x7cfd, p))
                puff(pos, 0x46, 0x3dcccccdu, 0x48, 0xbcf5c28fu, 1.23e-07f, 0x3bcb295fu);
        }
        if (p > 0x2c) return 0;
        n = kid(obj);
        m = kid(other);
        for (i = 0; i < 5; i++, n = sib(n), m = sib(m)) {
            float a = (float)((double)i * 1.2566371f - (double)p * 0.022222223f * 6.2831855f);
            MF(n + 0x40) = a;
            MF(m + 0x40) = a;
        }
        return 0;
    }
    }
    return 0;

swing:
    MF(kid(obj) + 0x20) = (float)v;
    M32(kid(other) + 0x20) = M32(kid(obj) + 0x20);
    M32(sib(kid(other)) + 0x20) = M32(sib(kid(obj)) + 0x20);
    return 0;
}

/* 0x451310  Ghidra FUN_00451310  reference: functions/0x451310.c */
void f451310(uint32_t param_1, uint32_t param_2) {
    char buf[16];
    uint32_t idx4 = M32(0x2191e74u) * 4u;
    f438f80();
    f4a23b0(0xffffffffu);
    f4a2500(M32(0x21e7140u));
    uint32_t w, h, sz;
    if (screen_entry() == 0x280) {
        h = M32(0x51d498u + idx4); w = M32(0x51d480u + idx4); sz = 0x32;
    } else {
        h = M32(0x51d498u + idx4); w = M32(0x51d480u + idx4); sz = 0x50;
    }
    f4a1e40(0, 0, (int32_t)w, (int32_t)h, (int32_t)sz, (int32_t)sz);
    f4a23b0(param_2);
    lib_sprintf_1i(buf, 0x5299a0u, (int32_t)param_1);   /* FUN_004b8b92(auStack_c, &DAT_005299a0, param_1) */
    f4a2430(M32(0x21e713cu));
    f4a2550(3);
    lib_text_out_host(MI32(0x51d4b0u + idx4), MI32(0x51d4c8u + idx4), buf);
}

/* 0x4513d0  Ghidra FUN_004513d0  reference: functions/0x4513d0.c */
void f4513d0(void) {
    uint32_t s = sel_block();
    char buf[512];
    int32_t iStack_204 = 0;
    f438f80();
    uint32_t idx4 = M32(0x2191e74u) * 4u;
    int32_t iVar5 = MI32(0x51bfc8u + idx4);
    f4a2500(M32(0x21920e8u + 4u * (uint32_t)MI32(s + 0x28)));
    f4a1e40(MI32(s + 4), MI32(s + 8), MI32(0x51bff8u + idx4) + iVar5, M32(0x51c010u + idx4),
            MI32(s + 0xc) - MI32(s + 4), MI32(s + 0x10) - MI32(s + 8));
    f4a1e40(MI32(s + 0x18), MI32(s + 0x1c), MI32(0x51c028u + idx4) + iVar5, M32(0x51c040u + idx4),
            MI32(s + 0x20) - MI32(s + 0x18), MI32(s + 0x24) - MI32(s + 0x1c));
    f4a1e40(MI32(s + 0x2c), MI32(s + 0x30), MI32(0x51c058u + idx4) + iVar5, M32(0x51c070u + idx4),
            MI32(s + 0x34) - MI32(s + 0x2c), MI32(s + 0x38) - MI32(s + 0x30));
    f4a2550(1);
    uint32_t c6c = M32(0x2378c6cu);
    uint32_t c77 = M8(0x2378c77u);
    uint32_t off = c6c * 0x160cu;
    uint32_t uVar1;
    int32_t iVar3;
    if (M8(0x2399882u + c6c + c77 * 0x144u) == 0) {
        uVar1 = M8(0x237f4b0u + off);
        iVar3 = MI32(0x237f428u + off) + MI32(0x237f420u + off);
    } else {
        uVar1 = M8(0x237f4b0u + off);
        iVar3 = MI32(0x237f424u + off) + MI32(0x237f420u + off);
    }
    lib_sprintf_2i(buf, 0x5299acu, iVar3, (int32_t)uVar1);
    lib_text_out_host(MI32(0x51c0a0u + idx4) + iVar5, MI32(0x51c088u + idx4), buf);
    if (MI16(0x237f4a8u + off) < (int32_t)M16(0x237f4acu + off)) {
        f4a23b0(0xffffffffu);
    } else {
        f4a23b0(0xfff03232u);
    }
    lib_sprintf_2i(buf, 0x5299a4u, MI16(0x237f4a8u + off), (int32_t)M16(0x237f4acu + off));
    lib_text_out_host(MI32(0x51c0b8u + idx4) + iVar5, MI32(0x51c088u + idx4), buf);
    if ((uint32_t)M8(0x237f496u + off) + (uint32_t)M8(0x237f495u + off) < (uint32_t)M8(0x237f497u + off)) {
        f4a23b0(0xffffffffu);
    } else {
        f4a23b0(0xfff03232u);
    }
    lib_sprintf_2i(buf, 0x5299a4u, (int32_t)(M8(0x237f496u + off) + M8(0x237f495u + off)),
                   (int32_t)M8(0x237f497u + off));
    lib_text_out_host(MI32(0x51c0d0u + idx4) + iVar5, MI32(0x51c088u + idx4), buf);
    if (M8(0x2378c75u) == 5 && M8(0x2378c76u) > 8) {
        int32_t iv = (int32_t)((uint32_t)(M16(0x2378fd4u) + 1u) * M8(0x536a55u)
                               - (M32(0x2378c54u) >> 4));
        if (iv < MI32(0x51a678u) && iv < 0xb) {
            f4a7480(0x34);
        }
        M32(0x51a678u) = (uint32_t)iv;
        f451310((uint32_t)iv, M32(0x51a488u + 20u * M8(0x2399948u + c77 * 0x144u + c6c)));
    }
    iVar5 = 0xff;
    for (int32_t iVar3b = 0; iVar3b < 4; iVar3b++) {
        int32_t iVar2 = MI32(0x23854a0u + 4u * (uint32_t)iVar3b);
        if (iVar2 < iVar5 && 0 < iVar2) {
            iVar5 = iVar2;
            iStack_204 = iVar3b;
        }
    }
    if (0 < iVar5 && iVar5 != 0xff) {
        f451310((uint32_t)iVar5, M32(0x51a488u + 20u * M8(0x2399948u + c77 * 0x144u + (uint32_t)iStack_204)));
    }
}

/* 0x4517a0  Ghidra FUN_004517a0  reference: functions/0x4517a0.c */
void f4517a0(void) {
    uint32_t r, g = M32(0x02191e74u) * 4, n, pb;
    int32_t step, w, h0, top, left, x0, y0, i, k, c;
    f438f80();
    if (screen_entry() == 0x280) { r = 0x0051f700u; step = 3; }
    else { r = 0x005205b0u; step = 5; }
    f4a2500(M32(0x021920e8u));
    h0 = MI32(0x0051c0e8u + g);
    w = screen_entry() == 0x280 ? 800 : 0x800;
    f4a1e40((w - MI32(0x0051a634u)) >> 1, 0, 0, MI32(0x0051a638u) - h0, MI32(0x0051a634u), h0);
    top = MI32(0x0051a638u) - MI32(0x0051c0e8u + g);
    left = MI32(0x0051bfc8u + g);
#define PIC(rect) f4a1e40(MI32(r + (rect)), MI32(r + (rect) + 4), 
#define W(rect) (MI32(r + (rect) + 8) - MI32(r + (rect)))
#define H(rect) (MI32(r + (rect) + 12) - MI32(r + (rect) + 4))
    f4a2500(M32(0x021920e8u + M32(r + 0x3c) * 4));
    f4a1e40(MI32(r + 0x40), MI32(r + 0x44), MI32(0x0051c100u + g) + left, MI32(0x0051c130u + g) + top, W(0x40), H(0x40));
    f4a1e40(MI32(r + 0x40), MI32(r + 0x44), MI32(0x0051c118u + g) + left, MI32(0x0051c130u + g) + top, W(0x40), H(0x40));
    f4a2500(M32(0x021920e8u + M32(r + 0x50) * 4));
    f4a1e40(MI32(r + 0x54), MI32(r + 0x58), MI32(0x0051c190u + g) + left, MI32(0x0051c1d8u + g) + top, W(0x54), H(0x54));
    f4a1e40(MI32(r + 0x68), MI32(r + 0x6c), MI32(0x0051c1a8u + g) + left, MI32(0x0051c1d8u + g) + top, W(0x68), H(0x68));
#undef PIC
#undef W
#undef H
    /* the two radar squares */
    f4a23b0(0xff000000u);
    f4a1f50(MI32(0x0051c148u + g) + MI32(0x0051c100u + g) + left,
            MI32(0x0051c160u + g) + MI32(0x0051c130u + g) + top, MI32(0x0051c178u + g), MI32(0x0051c178u + g));
    f4a1f50(MI32(0x0051c148u + g) + MI32(0x0051c118u + g) + left,
            MI32(0x0051c160u + g) + MI32(0x0051c130u + g) + top, MI32(0x0051c178u + g), MI32(0x0051c178u + g));
    x0 = MI32(0x0051c148u + g) + MI32(0x0051c100u + g) + left;
    y0 = MI32(0x0051c160u + g) + MI32(0x0051c130u + g) + top + step * 4;
    /* grid lines: 33 vertical, 25 horizontal */
    f4a23b0(0xff404040u);
    for (i = 0; i < 0x21; i++) f4a1f50(x0 + i * step, y0, 1, step * 0x18 + 1);
    for (i = 0; i < 0x19; i++) f4a1f50(x0, y0 + i * step, step * 0x20 + 1, 1);
    x0++;
    y0++;
    /* own buildings, coloured by how intact they are (type 0x10 red) */
    c = MI32(0x02378c6cu);
    pb = (uint32_t)c * 0x160cu;
    n = M8(0x0237f48cu + pb);
    while (n != 0xff) {
        uint32_t cell = pb + n * 0xc, word = M16(0x0237f4eeu + cell), type = word >> 10, pct;
        int32_t size = (int8_t)M8(0x00536480u + type), sz;
        pct = (uint32_t)M8(0x0237f4f2u + cell) * 0xff / M8(0x0053516cu + type);
        if (pct == 0) pct = 1;
        f4a23b0(M32(0x00560918u + pct * 4));
        if (type == 0x10) f4a23b0(0xfff00000u);
        sz = size * step - 1;
        f4a1f50((int32_t)(word & 0x1f) * step + x0, (int32_t)(word >> 5 & 0x1f) * step + y0, sz, sz);
        pb = M32(0x02378c6cu) * 0x160cu;
        n = M8(0x0237f4edu + pb + n * 0xc);
    }
    /* own weapons (except types 0x34/0x35), coloured by the health of the building below */
    f4a23b0(0xff3c64ffu);
    pb = M32(0x02378c6cu) * 0x160cu;
    c = MI32(0x02378c6cu);
    n = M8(0x0237f493u + pb);
    while (n != 0xff) {
        uint32_t word = M16(0x0237ff02u + pb + n * 0x24), type = word >> 10;
        if (type != 0x34 && type != 0x35) {
            uint32_t z = word >> 5 & 0x1f, under, cell, den, pct;
            int32_t size = (int8_t)M8(0x00536480u + type), k2, sz;
            under = M8(0x02380104u + z + pb + (word & 0x1f) * 0x18);
            cell = pb + under * 0xc;
            den = M8(0x0053516cu + (M16(0x0237f4eeu + cell) >> 10));
            pct = den == 0 ? 1 : (uint32_t)M8(0x0237f4f2u + cell) * 0xff / den;
            k2 = (int32_t)pct * 2 - 0xff;
            if (k2 < 1) k2 = 1;
            f4a23b0(M32(0x00560d18u + (uint32_t)k2 * 4));
            sz = size * step - 1;
            f4a1f50((int32_t)(word & 0x1f) * step + x0, (int32_t)z * step + y0, sz, sz);
            c = MI32(0x02378c6cu);
        }
        pb = (uint32_t)c * 0x160cu;
        n = M8(0x0237ff01u + pb + n * 0x24);
    }
    /* the pulsing placement cursor */
    {
        int32_t cx = (int8_t)M8(0x0239b378u), cz = (int8_t)M8(0x0239b379u);
        int32_t wx = (int8_t)M8(0x023a383cu), wz = (int8_t)M8(0x023a383du);
        uint8_t mode = M8(0x0239b377u);
        if (M8(0x02380104u + (uint32_t)(cz + c * 0x160c + cx * 0x18)) < 0xfe && (mode == 2 || mode == 1 || mode == 4)) {
            uint32_t a = (uint32_t)(int64_t)((double)MF(0x021e7144u) * 4096.0 + 1024.0) & 0xfff;
            uint32_t v = (uint8_t)((M16(M32(0x02385498u) + a * 2) >> 6) - 0x41);
            f4a23b0(0xff000000u | v << 16 | v << 8 | v);
            f4a1f50(cx * step - 2 + x0, cz * step - 2 + y0, wx * step + 3, 2);
            f4a1f50(cx * step - 2 + x0, (wz + cz) * step - 1 + y0, wx * step + 3, 2);
            f4a1f50(cx * step - 2 + x0, cz * step - 2 + y0, 2, wz * step + 3);
            f4a1f50((wx + cx) * step - 1 + x0, cz * step - 2 + y0, 2, wz * step + 3);
        }
    }
    if (M8(0x02378c75u) == 6 && M8(0x0239b377u) != 0xb) f45b880();
    (void)k;
}

/* 0x451e70  Ghidra FUN_00451e70  reference: functions/0x451e70.c */
void f451e70(void) {
    uint32_t p = sel_block();
#define PB(o) MI32(p + (o))
    int32_t iVar2 = MI32(0x51a638u);
    int32_t local_c, local_4;
    if (screen_entry() == 0x280) { local_c = 0x14; local_4 = 7; }
    else { local_c = 0x16; local_4 = 10; }
    uint32_t idx4 = M32(0x2191e74u) * 4u;
    int32_t iVar1 = MI32(0x51bfc8u + idx4);
    int32_t ww = MI32(0x51a634u);
    int32_t iVar3, iVar5, iStack_8;
    f438f80();
    f4a2500(M32(0x21920e8u + 4u * (uint32_t)PB(500)));
    f4a1e40(PB(0x1f8), PB(0x1fc), MI32(0x51c610u + idx4) + iVar1, MI32(0x51c658u + idx4) + iVar2,
            PB(0x200) - PB(0x1f8), PB(0x204) - PB(0x1fc));
    iVar3 = PB(0x218) - PB(0x210);
    f4a25c0(PB(0x20c), PB(0x210), MI32(0x51c628u + idx4) + iVar1, MI32(0x51c658u + idx4) + iVar2,
            PB(0x214) - PB(0x20c), iVar3, MI32(0x51c640u + idx4) - MI32(0x51c628u + idx4), iVar3);
    f4a1e40(PB(0x220), PB(0x224), MI32(0x51c640u + idx4) + iVar1, MI32(0x51c658u + idx4) + iVar2,
            PB(0x228) - PB(0x220), PB(0x22c) - PB(0x224));
    f4a23b0(0xffffffffu);
    f4a2430(M32(0x21e7138u));
    iVar3 = 0xff - ((MI32(0x2378c54u) - MI32(0x23a3860u + 4u * M16(0x23a3846u))) >> 1);
    if (-1 < iVar3) {
        f4a2430(M32(0x21e7138u));
        f4a2550(1);
        f4a23b0((uint32_t)iVar3 * 0x1000000u | 0xffffffu);
        f4a1f00(MI32(0x51c610u + idx4) + iVar1 + local_c, MI32(0x51c658u + idx4) + 6 + iVar2,
                0x23a38a0u + (uint32_t)(int32_t)(int16_t)M16(0x23a3aa0u + 4u * M16(0x23a3846u)));
    }
    if (M8(0x2378c44u) == 1 || M8(0x2378c45u) == 1) {
        f4a23b0(0xff000000u);
        f4a1f50((ww >> 1) + 0xe + MI32(0x51c610u + idx4), MI32(0x51a638u) - MI32(0x51c658u + idx4),
                (-0xe - MI32(0x51c610u + idx4)) * 2, -(ww >> 2));
        f4a23b0(0xffffffffu);
        f4a2500(M32(0x21920e8u + 4u * (uint32_t)PB(500)));
        f4a1e40(PB(0x1f8), PB(0x1fc), (ww >> 1) + MI32(0x51c610u + idx4),
                (MI32(0x51c658u + idx4) - (iVar2 >> 2)) + iVar2,
                PB(0x200) - PB(0x1f8), ((PB(0x204) - PB(0x1fc)) >> 1) + 1);
        iVar3 = ((PB(0x218) - PB(0x210)) >> 1) - 1;
        f4a25c0(PB(0x20c), PB(0x210), MI32(0x51c628u + idx4) + iVar1,
                (MI32(0x51c658u + idx4) - (iVar2 >> 2)) + iVar2,
                PB(0x214) - PB(0x20c), iVar3, MI32(0x51c640u + idx4) - MI32(0x51c628u + idx4), iVar3);
        f4a1e40(PB(0x220), PB(0x224), (ww >> 1) + MI32(0x51c640u + idx4),
                (MI32(0x51c658u + idx4) - (iVar2 >> 2)) + iVar2,
                PB(0x228) - PB(0x220), (PB(0x22c) - PB(0x224)) >> 1);
        iVar3 = PB(0x200) - PB(0x1f8);
        f4a25c0(PB(0x1f8) + 2, ((PB(0x204) - PB(0x1fc)) >> 1) + 1 + PB(0x1fc),
                (ww >> 1) + MI32(0x51c610u + idx4),
                (((PB(0x218) - PB(0x210)) >> 1) + MI32(0x51c658u + idx4) - (iVar2 >> 2)) - 1 + iVar2,
                iVar3, 1, iVar3 - 2, iVar2 >> 2);
        iVar3 = (PB(0x228) - PB(0x220)) - 2;
        f4a25c0(PB(0x220), ((PB(0x22c) - PB(0x224)) >> 1) + PB(0x224),
                MI32(0x51c640u + idx4) + iVar1,
                (((PB(0x218) - PB(0x210)) >> 1) + MI32(0x51c658u + idx4) - (iVar2 >> 2)) - 1 + iVar2,
                iVar3, 1, iVar3, iVar2 >> 2);
        iVar3 = (PB(0x204) - PB(0x1fc)) >> 1;
        f4a1e40(PB(0x1f8), iVar3 + PB(0x1fc), MI32(0x51c610u + idx4) + iVar1,
                MI32(0x51c658u + idx4) + iVar3 + iVar2, PB(0x200) - PB(0x1f8), iVar3);
        iVar3 = (PB(0x22c) - PB(0x224)) >> 1;
        f4a1e40(PB(0x220), iVar3 + PB(0x224), MI32(0x51c640u + idx4) + iVar1,
                ((PB(0x204) - PB(0x1fc)) >> 1) + MI32(0x51c658u + idx4) + iVar2,
                PB(0x228) - PB(0x220), iVar3);
        iVar3 = (PB(0x218) - PB(0x210)) >> 1;
        f4a25c0(PB(0x20c), iVar3 + 1 + PB(0x210), MI32(0x51c628u + idx4) + iVar1,
                MI32(0x51c658u + idx4) + iVar3 + 1 + iVar2,
                PB(0x214) - PB(0x20c), iVar3 - 1,
                MI32(0x51c640u + idx4) - MI32(0x51c628u + idx4), iVar3);
        f4a23b0(0xc8ffffffu);
        f4a2430(M32(0x21e7138u));
        iVar3 = 0;
        iVar5 = (int32_t)M16(0x23a3846u);
        if (local_4 != 0) {
            iStack_8 = 0;
            do {
                f4a1f00(MI32(0x51c610u + idx4) + iVar1 + local_c,
                        (MI32(0x51c658u + idx4) - iStack_8) + 6 + iVar2,
                        0x23a38a0u + (uint32_t)(int32_t)(int16_t)M16(0x23a3aa0u + 4u * (uint32_t)iVar5));
                if (iVar5 == (int32_t)M16(0x23a3844u)) return;
                iVar5--;
                if (iVar5 < 0) iVar5 = 9;
                iVar3++;
                iStack_8 += 0x14;
            } while (iVar3 < local_4);
        }
    }
#undef PB
}


/* radar colour of a weapon by the health of the cell below (the second palette in campaign battles) */
static uint32_t radar_colour(uint32_t pct) {
    int slow = M8(0x02378ca2u) == 0 && (((int8_t)M8(0x02378c75u) == 5 && (int8_t)M8(0x02378c76u) > 8)
                                        || (int8_t)M8(0x02378c75u) == 7 || (int8_t)M8(0x02378c75u) == 8);
    return M32((slow ? 0x0056091cu : 0x0056051cu) + pct * 8);
}

/* 0x453f90  Ghidra FUN_00453f90  reference: functions/0x453f90.c. Draws the radar of player p (nothing if the
   viewer's flag at 0x2399974 is set); 0x453fb7 is the rest of the same function, entered by falling through. */
uint32_t f453f90(int32_t param_1) {
    if (M8(0x02399974u + (uint32_t)((int8_t)M8(0x02378c77u) * 0x144)) != 0) return 0;
    return f453fb7(param_1);
}

/* 0x453fb7  Ghidra FUN_00453fb7: the body; the player is the stack argument of 0x453f90 */
uint32_t f453fb7(int32_t p) {
    uint32_t g, pb = (uint32_t)p * 0x160cu, mb, rot, n, buf = 0x026ff700u, me, target;
    int32_t step, x, y, dz, dx, x0 = 0, y0 = 0, a = 0, b = 0, c = 0, d = 0, pp = 0, q = 0, i, gx, gy, vn, hn, len;
    f438f80();
    g = M32(0x02191e74u) * 4;
    step = (screen_entry() != 0x280) * 2 + 3;
    x = MI32(0x0051c148u + g) + MI32(0x0051c118u + g) + MI32(0x0051bfc8u + g);
    y = MI32(0x0051c160u + g) - MI32(0x0051c0e8u + g) + MI32(0x0051c130u + g) + MI32(0x0051a638u);
    f4a23b0(0xff404040u);
    mb = M32(0x02378c6cu) * 0x160cu;
#define MID(base, o) (((int16_t)M16((o) + (base)) + (int16_t)M16((o) - 2 + (base))) >> 1)
    dz = MID(pb, 0x0237f47eu) - MID(mb, 0x0237f47eu);
    dx = MID(pb, 0x0237f482u) - MID(mb, 0x0237f482u);
#undef MID
    rot = (M8(0x0237f486u + pb) - ((uint32_t)(f4a02d0(dz, dx) + 0x600) >> 10 & 3u)) & 3u;
    /* the grid: the long side is vertical for rotations 1 and 3 */
    gx = x; gy = y;
    if (rot == 0 || rot == 2) { gy = y + step * 4; vn = 0x21; hn = 0x19; }
    else { gx = x + step * 4; vn = 0x19; hn = 0x21; }
    len = vn == 0x21 ? step * 0x18 + 1 : step * 0x20 + 1;
    for (i = 0; i < vn; i++) f4a1f50(gx + i * step, gy, 1, len);
    len = vn == 0x21 ? step * 0x20 + 1 : step * 0x18 + 1;
    for (i = 0; i < hn; i++) f4a1f50(gx, gy + i * step, len, 1);
    switch (rot) {
    case 0: b = step; pp = step; x0 = gx + 1; y0 = gy + 1; break;
    case 1: a = -step; c = 1; q = step; x0 = step * 0x18 + 1 + gx; y0 = gy + 1; break;
    case 2: c = 1; d = 1; b = -step; pp = -step; x0 = gx + 1 + step * 0x20; y0 = step * 0x18 + 1 + gy; break;
    default: d = 1; a = step; q = -step; x0 = gx + 1; y0 = gy + 1 + step * 0x20; break;
    }
    /* buildings that have been seen */
    n = M8(0x0237f48cu + pb);
    while (n != 0xff) {
        if (M32(0x02398720u + n * 4) != 0) {
            uint32_t cell = pb + n * 0xc, word = M16(0x0237f4eeu + cell), type = word >> 10, z = word >> 5 & 0x1f;
            int32_t size = (int8_t)M8(0x00536480u + type), sz = size * step - 1;
            f4a23b0(M32(0x00560918u + (uint32_t)M8(0x0237f4f2u + cell) * 0xff / M8(0x0053516cu + type) * 4));
            if (type == 0x10) f4a23b0(0xfff00000u);
            f4a1f50((int32_t)(word & 0x1f) * pp + x0 + ((int32_t)z * a - size * c * step),
                    (int32_t)(word & 0x1f) * q + y0 + ((int32_t)z * b - size * d * step), sz, sz);
        }
        n = M8(0x0237f4edu + n * 0xc + pb);
    }
    /* weapons standing on seen buildings */
    n = M8(0x0237f493u + pb);
    while (n != 0xff) {
        uint32_t wr = pb + n * 0x24, w = M16(0x0237ff02u + wr) & 0x1f, z = M16(0x0237ff02u + wr) >> 5 & 0x1f;
        uint32_t under = M8(0x02380104u + z + pb + w * 0x18);
        if (under < 0xfe && M32(0x02398720u + under * 4) != 0) {
            uint32_t cell = pb + under * 0xc, type = M16(0x0237f4eeu + cell) >> 10, pct;
            int32_t size = (int8_t)M8(0x00536480u + type), sz = size * step - 1;
            pct = (uint32_t)M8(0x0237f4f2u + cell) * 0xff / M8(0x0053516cu + type);
            if (pct < 0x80) pct = 0x80;
            f4a23b0(radar_colour(pct));
            f4a1f50((int32_t)w * pp + x0 + ((int32_t)z * a - size * c * step),
                    (int32_t)w * q + y0 + ((int32_t)z * b - size * d * step), sz, sz);
        }
        n = M8(0x0237ff01u + wr);
    }
    /* caption: the opponent currently looked at */
    me = M32(0x02378c6cu);
    target = M8(0x0237f4b3u + me * 0x160c);
    if (M8(0x0239992cu + (uint32_t)((int8_t)M8(0x02378c77u) * 0x144) + target) != 0xff && target != me) {
        uint32_t tb = target * 0x160c, friendly, label;
        g = M32(0x02191e74u) * 4;
        f4a2430(M32(0x021e7138u));
        f4a2550(2);
        friendly = M8(0x02380a1cu + M32(0x02378c6cu) * 0x160c) == M8(0x02380a1cu + tb);
        label = friendly ? 0x00535fa0u : 0x00535f94u;
#define CX MI32(0x0051cec8u + g)
        f4a23b0(0xc4000000u);
        f4a1f00(CX + 1, MI32(0x0051cee0u + g) + 1, M32(label));
        f4a23b0(friendly ? 0xffc8ffc8u : 0xffffc8c8u);
        f4a1f00(CX, MI32(0x0051cee0u + g), M32(label));
        lib_sprintf_arena(buf, 0x00519104u, 0x0237f3e0u + target * 16);
        f4a23b0(0xc4000000u);
        f4a1f00(CX + 1, MI32(0x0051cef8u + g) + 1, buf);
        f4a23b0(M32(0x0051a48cu + (uint32_t)M8(0x02399948u + (uint32_t)((int8_t)M8(0x02378c77u) * 0x144)
                                             + target) * 20));
        f4a1f00(CX, MI32(0x0051cef8u + g), buf);
        f4a23b0(0xc4000000u);
        f4a1f00(CX + 1, MI32(0x0051cf10u + g) + 1, M32(0x005359bcu + (uint32_t)M8(0x0237f488u + tb) * 4));
        f4a23b0(0xffffffd4u);
        f4a1f00(CX, MI32(0x0051cf10u + g), M32(0x005359bcu + (uint32_t)M8(0x0237f488u + tb) * 4));
#undef CX
    }
    return rot;
}

/* 0x454880  Ghidra FUN_00454880  reference: functions/0x454880.c */
void f454880(void) {
    uint32_t s;
    int32_t local_4;
    uint32_t idx4 = M32(0x2191e74u) * 4u;
    uint32_t c6c = M32(0x2378c6cu);
    uint32_t off = c6c * 0x160cu;
    f4517a0();
    f438f80();
    if (screen_entry() == 0x280) { s = 0x51f700u; local_4 = 3; }
    else { s = 0x5205b0u; local_4 = -3; }
    uint32_t uVar2 = M8(0x2380a1eu + off + M8(0x2380a21u + off));
    int32_t iVar1 = MI32(0x51bfc8u + idx4);
    int32_t iVar3 = (int32_t)M32(0x51a638u) - MI32(0x51c0e8u + idx4);
    f4a2500(M32(0x2192100u));
    f4a1e40(MI32(s + 0xd24), MI32(s + 0xd28),
            MI32(0x51c1c0u + idx4) + iVar1, MI32(0x51c1f0u + idx4) + iVar3,
            MI32(s + 0xd2c) - MI32(s + 0xd24), MI32(s + 0xd30) - MI32(s + 0xd28));
    f4a2500(M32(0x21920f4u));
    f4a23b0(M32(0x51a48cu + 20u * M8(0x2399948u + M8(0x2378c77u) * 0x144u + uVar2)));
    iVar3 = MI32(s + 0xfc) - MI32(s + 0xf4);
    f4a1e40(MI32(s + 0xf4), MI32(s + 0xf8), iVar1 - (iVar3 >> 1),
            MI32(0x51ce68u + idx4) + (int32_t)M32(0x51a638u), iVar3,
            MI32(s + 0x100) - MI32(s + 0xf8));
    if (c6c != uVar2 && M8(0x2399987u + M8(0x2378c77u) * 0x144u) != 0) {
        f453f90(uVar2);
        iVar1 = MI32(0x51bfc8u + idx4);
        f4a2500(M32(0x21920e8u + 4u * (uint32_t)MI32(s + 0x820)));
        f4a23b0(0xffffffffu);
        f4a1e40(MI32(s + 0x824), MI32(s + 0x828),
                MI32(0x51c8b0u + idx4) + iVar1, MI32(0x51c8e0u + idx4) + (int32_t)M32(0x51a638u),
                MI32(s + 0x82c) - MI32(s + 0x824), MI32(s + 0x830) - MI32(s + 0x828));
        f4a2500(M32(0x21920e8u + 4u * (uint32_t)MI32(s + 0x1b8)));
        f4a23b0(0xffb4b4b4u);
        iVar3 = MI32(s + 0x1c8) - MI32(s + 0x1c0);
        f4a25c0(MI32(s + 0x1bc), MI32(s + 0x1c0),
                MI32(0x51c550u + idx4) + iVar1, MI32(0x51c580u + idx4) + (int32_t)M32(0x51a638u),
                MI32(s + 0x1c4) - MI32(s + 0x1bc), iVar3,
                MI32(0x51c598u + idx4), iVar3);
        f4a2550(3);
        f4a2430(M32(0x21e7138u));
        f4a23b0(0xff000000u);
        f4a1f00((MI32(0x51c598u + idx4) >> 1) + MI32(0x51c550u + idx4) + iVar1,
                (MI32(0x51c580u + idx4) - MI32(0x2191e78u)) + (int32_t)M32(0x51a638u) + local_4,
                M32(0x535e50u + 4u * M8(0x239bd73u)));
    }
}

/* 0x454b50  Ghidra FUN_00454b50  reference: functions/0x454b50.c */
void f454b50(void) {
    uint32_t r, g = M32(0x02191e74u) * 4, sel, wr, buf = 0x026ff800u;
    int32_t dy, x0, me;
    f4517a0();
    f438f80();
    if (screen_entry() == 0x280) { r = 0x0051f700u; dy = 1; }
    else { r = 0x005205b0u; dy = -3; }
    x0 = MI32(0x0051bfc8u + g);
    sel = M8(0x023a3838u);
    if (sel == 0xff) return;
    me = MI32(0x02378c6cu);
    wr = sel * 0x24 + (uint32_t)me * 0x160c;
    if (M8(0x0237ff1fu + wr) & 0x10) {
        /* crosshair in the middle of the screen */
        int32_t cy = MI32(0x0051d000u + g), cx = MI32(0x0051a634u) >> 1, hw = MI32(0x0051a634u) >> 5,
                hh = MI32(0x0051a638u) >> 4, xl = cx - hw, xr = hw + cx, yt = cy - hh, yb = hh + cy;
        int32_t up = cy - yt, side = cx - xl;
        f4a23b0(0xb4ffffffu);
        f4a1f50(cx, yt, 1, yb - yt);
        f4a1f50(xl, cy, xr - xl, 1);
        f4a23b0(0x80000000u);
        f4a1f50(cx, yt - 1, 1, 1);
        f4a1f50(cx - 1, yt - 1, 1, up + 1);
        f4a1f50(cx + 1, yt - 1, 1, up);
        f4a1f50(cx, yb, 1, 1);
        f4a1f50(cx - 1, cy + 1, 1, up);
        f4a1f50(cx + 1, cy + 2, 1, up - 1);
        f4a1f50(xl - 1, cy, 1, 1);
        f4a1f50(xl - 1, cy - 1, side, 1);
        f4a1f50(xl - 1, cy + 1, side, 1);
        f4a1f50(xr, cy, 1, 1);
        f4a1f50(cx + 1, cy - 1, side, 1);
        f4a1f50(cx + 1, cy + 1, side, 1);
    }
#define TEX(o) f4a2500(M32(0x021920e8u + M32(r + (o)) * 4))
#define SRCW(o) (MI32(r + (o) + 8) - MI32(r + (o)))
#define SRCH(o) (MI32(r + (o) + 12) - MI32(r + (o) + 4))
/* f4a25c0(u, v, x, y, source w, source h, drawn w, drawn h) with the source rectangle at r+o */
#define STRETCH(o, x, y, dw) f4a25c0(MI32(r + (o)), MI32(r + (o) + 4), (x), (y), SRCW(o), SRCH(o), (dw), SRCH(o))
#define BARX (MI32(0x0051c568u + g) + x0)
#define BARY (MI32(0x0051c580u + g) + MI32(0x0051a638u))
    TEX(0x80c);
    f4a23b0(0xffffffffu);
    f4a1e40(MI32(r + 0x810), MI32(r + 0x814), MI32(0x0051c1c0u + g) + x0,
            MI32(0x0051c1f0u + g) - MI32(0x0051c0e8u + g) + MI32(0x0051a638u), SRCW(0x810), SRCH(0x810));
    TEX(0x834);
    f4a23b0(0xffffffffu);
    f4a1e40(MI32(r + 0x838), MI32(r + 0x83c), MI32(0x0051c8c8u + g) + x0,
            MI32(0x0051c8e0u + g) + MI32(0x0051a638u), SRCW(0x838), SRCH(0x838));
    /* health bar of the selected weapon */
    TEX(0x1b8);
    f4a23b0(0xffb4b4b4u);
    STRETCH(0x1bc, BARX, BARY, MI32(0x0051c598u + g));
    {
        int32_t health = (int32_t)(M8(0x0237ff00u + wr + 0x1d) >> 2) * -0x80 + 0xff, pct, bw;
        if (health < 1) health = 1;
        f4a23b0(M32(0x00560d18u + (uint32_t)health * 4));
        bw = (MI32(0x0051c598u + g) * (health + 1)) >> 8;
        STRETCH(0x1bc, BARX, BARY, bw);
        f4a23b0(0xff000000u);
        if (health < 0xff)
            f4a1f50((MI32(0x0051c598u + g) * health >> 8) + MI32(0x0051c568u + g) + x0, BARY, 2, SRCH(0x1bc));
        f4a23b0(0xff000000u);
        f4a2550(3);
        f4a2430(M32(0x021e7138u));
        pct = health * 100 / 0xff;
        if (pct < 1) pct = 1;
        lib_sprintf_arena(buf, 0x005299c0u,
                          M32(0x00535828u + (uint32_t)(M16(0x0237ff02u + sel * 0x24 + M32(0x02378c6cu) * 0x160c) >> 10) * 4),
                          pct);
        f4a1f00((MI32(0x0051c598u + g) >> 1) + MI32(0x0051c568u + g) + x0, BARY + dy, buf);
    }
    TEX(0x1b8);
    f4a23b0(0xffffffffu);
    STRETCH(0x1d0, BARX, MI32(0x0051c580u + g) + 2 + MI32(0x0051a638u), MI32(0x0051c598u + g));
    f4a23b0(0xff000000u);
    {
        uint16_t fl = M16(0x0237ff00u + wr + 6);
        if ((fl & 0xf000) == 0) {
            /* the cost of the next shot, red if the player cannot pay it */
            int32_t cost;
            f4a1f00(x0, MI32(0x0051c898u + g) + MI32(0x0051a638u), M32(0x00535c10u));
            TEX(0x820);
            f4a23b0(0xffffffffu);
            f4a1e40(MI32(r + 0x824), MI32(r + 0x828), MI32(0x0051c8b0u + g) + x0,
                    MI32(0x0051c8e0u + g) + MI32(0x0051a638u), SRCW(0x824), SRCH(0x824));
            TEX(0x1b8);
            f4a23b0(0xffb4b4b4u);
            STRETCH(0x1bc, MI32(0x0051c550u + g) + x0, BARY, MI32(0x0051c598u + g));
            f4a23b0(0xfff1bf2du);
            STRETCH(0x1bc, MI32(0x0051c550u + g) + x0, BARY, MI32(0x0051c598u + g));
            cost = (int16_t)M16(0x0053502cu);
            if (M8(0x0053520eu) != 0)
                cost += (int32_t)M8(0x0237ff0cu + sel * 0x24 + M32(0x02378c6cu) * 0x160c) * (int16_t)M16(0x0053508cu)
                        * M8(0x0053520eu) / 0x32;
            if (f4210e0(MI32(0x02378c6cu), 0x15, 0) == 0) cost = cost * 0xf / 10;
            f4a23b0(0xff000000u);
            if (MI32(0x0237f428u + M32(0x02378c6cu) * 0x160c) + MI32(0x0237f420u + M32(0x02378c6cu) * 0x160c) < cost)
                f4a23b0(0xff980000u);
            lib_sprintf_arena(buf, 0x005299b8u, cost, M32(0x00535a00u));
            f4a1f00((MI32(0x0051c598u + g) >> 1) + MI32(0x0051c550u + g) + x0,
                    MI32(0x0051c580u + g) - MI32(0x02191e78u) + MI32(0x0051a638u) + dy, buf);
        } else {
            f4a1f00(x0, MI32(0x0051c898u + g) + MI32(0x0051a638u), M32((fl & 0x1000) ? 0x00535c14u : 0x00535c18u));
        }
    }
#undef TEX
#undef SRCW
#undef SRCH
#undef STRETCH
#undef BARX
#undef BARY
    /* enable or grey out the weapon command buttons (records +4: 3 = greyed) */
    M32(0x021e7150u) = 0xbf800000u;
#define ENABLE(ptr) do { if (M32(M32(ptr) + 4) == 3) M32(M32(ptr) + 4) = 0; } while (0)
#define GREY(ptr) (M32(M32(ptr) + 4) = 3)
    {
        uint8_t st = M8(0x0237ff00u + wr + 7);
        uint16_t fl;
        uint32_t other;
        ENABLE(0x00560740u);
        if ((st & 0xf0) == 0) ENABLE(0x00560738u);
        else GREY(0x00560738u);
        if ((st & 0x20) == 0) { GREY(0x00560720u); other = 0x00560724u; }
        else { GREY(0x00560724u); other = 0x00560720u; }
        ENABLE(other);
        if ((st & 0x10) == 0) { GREY(0x00560730u); GREY(0x00560724u); }
        else ENABLE(0x00560730u);
        fl = M16(0x0237ff00u + wr + 6);
        if ((fl & 0xc000) == 0 && (fl & 0x3000) != 0x2000) {
            ENABLE(0x0056072cu);
            ENABLE(0x00560728u);
        } else {
            GREY(0x00560740u); GREY(0x00560738u); GREY(0x00560730u); GREY(0x00560724u);
            GREY(0x00560720u); GREY(0x0056072cu); GREY(0x00560728u);
        }
    }
#undef ENABLE
#undef GREY
}

/* 0x4554a0  Ghidra FUN_004554a0  reference: functions/0x4554a0.c */
void f4554a0(void) {
    uint32_t str = 0x026ff900u, pp;
    int8_t page = (int8_t)M8(0x02378c75u);
    /* campaign intro film of the level: video id and path by chapter (c75 1..4) and level (c76 1..8) */
    static const struct { uint8_t video; uint32_t path; } film[32] = {
        {0x21, 0x529bbc}, {0x24, 0x529bac}, {0x28, 0x529b9c}, {0x2b, 0x529b8c}, {0x2e, 0x529b7c},
        {0x30, 0x529b6c}, {0x33, 0x529b5c}, {0x37, 0x529b4c}, {0x3e, 0x529b3c}, {0x43, 0x529b2c},
        {0x46, 0x529b1c}, {0x48, 0x529b0c}, {0x4b, 0x529afc}, {0x4f, 0x529aec}, {0x55, 0x529adc},
        {0x57, 0x529acc}, {0x5c, 0x529abc}, {0x5e, 0x529aac}, {0x61, 0x529a9c}, {0x63, 0x529a8c},
        {0x65, 0x529a7c}, {0x67, 0x529a6c}, {0x6a, 0x529a5c}, {0x6c, 0x529a4c}, {0x71, 0x529a3c},
        {0x75, 0x529a2c}, {0x77, 0x529a1c}, {0x79, 0x529a0c}, {0x7b, 0x5299fc}, {0x7e, 0x5299ec},
        {0x80, 0x5299dc}, {0x82, 0x5299cc}};
    M32(str) = M32(0x0053736cu);
    lib_cstring_format(str, 0x00529404u, MI32(0x00518e30u));
    M32(0x02192110u) = f4a2100(M32(str), MI32(0x00518e30u) == 0x20 ? 0x01010003u : 0x01000003u);
    pp = f499af0();
    M32(pp) = 0;
    M32(pp + 0x2c) = 0x1b5;
    M32(pp + 0x10) = (uint32_t)((MI32(0x0051a640u) - MI32(0x00520e88u) - MI32(0x00520e90u)) / 2);
    M32(pp + 0x14) = M32(0x0051cfe8u + M32(0x02191e74u) * 4);
    M32(pp + 0x18) = M32(0x00520e90u) - M32(0x00520e88u);
    M32(pp + 0x1c) = M32(0x00520e94u) - M32(0x00520e8cu);
    M32(pp + 0x20) = M32(0x021920e8u + M32(0x00520e84u) * 4);
    M32(pp + 0x24) = M32(0x00520e88u);
    M32(pp + 0x28) = M32(0x00520e8cu);
    M32(pp + 0x3c) = 0x0045bdf0u;
    M32(pp + 0x48) = 0x0045bea0u;
    f499b40(pp);
    if (page > 0 && page < 5) {
        uint32_t n = (uint32_t)((int8_t)M8(0x02378c76u) - 9 + page * 8);
        if (n <= 0x1f) f42bc60(film[n].video, film[n].path, 1, 3);
    }
    f4d2e04();  /* releases the path string */
}

/* 0x455a00  Ghidra FUN_00455a00  reference: functions/0x455a00.c */
void f455a00(void) {
    char buf[512];
    int32_t local_204 = 0;     /* Ghidra leaves it unset when no size case matches (original: stack value) */
    uint32_t idx4 = M32(0x2191e74u) * 4u;
    uint32_t c6c = M32(0x2378c6cu), c77 = M8(0x2378c77u);
    M8(0x2378c44u) = 1;
    f438f80();
    int32_t ww = MI32(0x51a634u);
    if (ww < 0x501) {
        if (ww != 0x500) {
            if (ww == 0x280 || ww == 800) local_204 = 0xe;
            else if (ww == 0x400) local_204 = 0x10;
            goto L5f;
        }
    } else if (ww != 0x640 && ww != 0x800) {
        goto L5f;
    }
    local_204 = 0x10;
L5f:;
    int32_t iVar1 = MI32(0x51bfe0u + idx4);
    int32_t iVar2 = MI32(0x51bfc8u + idx4);
    f459cc0(MI32(0x51cf88u + idx4) + iVar2, MI32(0x51cfa0u + idx4) + iVar1,
            MI32(0x51cfb8u + idx4), MI32(0x51cfd0u + idx4));
    if (M8(0x2378c75u) == 5 && M8(0x2378c76u) > 8) {
        f4a2430(M32(0x21e7134u));
        f4a2550(3);
        lib_sprintf_si(buf, 0x529bd4u, M32(0x5360d0u), (int32_t)((M8(0x2378fd4u) & 1) + 1));
        lib_text_out_host(ww / 2, MI32(0x51cfa0u + idx4) + 0x3c + iVar1, buf);
        f4a23b0(M32(0x51a48cu + 20u * M8(0x2399948u + c77 * 0x144u + c6c)));
        lib_sprintf_s(buf, 0x519104u, 0x237f3e0u + c6c * 0x10u);
        lib_text_out_host(ww / 2, MI32(0x51cfa0u + idx4) + 0x6e + iVar1, buf);
        f4a23b0(0xffffffffu);
        lib_sprintf_1i(buf, 0x529bccu, MI32(0x5359bcu + 4u * M8(0x237f488u + c6c * 0x160cu)));
        lib_text_out_host(ww / 2, MI32(0x51cfa0u + idx4) + 0x8c + iVar1, buf);
        return;
    }
    f4a2430(M32(0x21e7138u));
    f458ae0(M32(0x53602cu + 4u * ((uint32_t)M8(0x2378c76u) + (uint32_t)M8(0x2378c75u) * 8u)),
            MI32(0x51cf88u + idx4) + 0x10 + iVar2, MI32(0x51cfa0u + idx4) + 0xc + iVar1,
            MI32(0x51cfb8u + idx4) - 0x20, MI32(0x51cfd0u + idx4) - 0x18, local_204, 5);
}

/* 0x455c70  Ghidra FUN_00455c70  reference: functions/0x455c70.c */
void f455c70(void) {
    uint32_t buf = 0x026ffa00u, g = M32(0x02191e74u) * 4;
    int32_t lh = 0, w, x, y, sec, m, h, c = MI32(0x02378c6cu);
    int8_t page = (int8_t)M8(0x02378c75u);
    f438f80();
    w = MI32(0x0051a634u);
    /* ORIGINAL BUG: for other widths the line height is an unset stack value (0 here) */
    if (w == 0x280 || w == 800) lh = 0xe;
    else if (w == 0x400 || w == 0x500 || w == 0x640 || w == 0x800) lh = 0x10;
    y = MI32(0x0051bfe0u + g);
    x = MI32(0x0051bfc8u + g);
    f459cc0(MI32(0x0051cf28u + g) + x, MI32(0x0051cf40u + g) + y, MI32(0x0051cf58u + g), MI32(0x0051cf70u + g));
#define TX (MI32(0x0051cf28u + g) + 0x10 + x)
#define TY (MI32(0x0051cf40u + g) + 0xc + y)
#define WRAP(str) f458ae0((str), TX, TY, MI32(0x0051cf58u + g) - 0x20, MI32(0x0051cf70u + g) - 0x18, lh, 5)
    if (page < 5) {
        f4a2430(M32(0x021e7138u));
        WRAP(M32(0x0053602cu + (uint32_t)(((int8_t)M8(0x02378c76u) + page * 8) * 4)));
    } else if (page == 5) {
        f4a2430(M32(0x021e7134u));
        f4a2550(3);
        f4a23b0(M32(0x0051a48cu + (uint32_t)M8(0x02399948u + (uint32_t)((int8_t)M8(0x02378c77u) * 0x144 + c)) * 20));
        lib_sprintf_arena(buf, 0x00519104u, 0x0237f3e0u + (uint32_t)c * 16);
        f4a1f00(MI32(0x0051a634u) / 2, MI32(0x0051cfa0u + g) + 0x6e + y, buf);
        f4a23b0(0xffffffffu);
        lib_sprintf_arena(buf, 0x00529bccu, M32(0x005359bcu + (uint32_t)M8(0x0237f488u + (uint32_t)c * 0x160c) * 4));
        f4a1f00(MI32(0x0051a634u) / 2, MI32(0x0051cfa0u + g) + 0x8c + y, buf);
    } else if (page == 7 || page == 8) {
        f4a2430(M32(0x021e7138u));
        if (M8(0x02378ca2u) == 0) {
            WRAP(M32(0x00536240u));
        } else {
            uint32_t opt;
            lib_sprintf_arena(buf, 0x00529c10u, M32(0x00535e44u),
                              M32(0x005359bcu + (uint32_t)M8(0x0237f488u + (uint32_t)c * 0x160c) * 4));
            f4a1f00(TX, TY, buf);
            lib_sprintf_arena(buf, 0x00529c04u, M32(M32(0x0052dcb4u) + 0x178), M32(0x00535ebcu));
            f4a1f00(TX, TY + lh * 2, buf);
            lib_sprintf_arena(buf, 0x00529bf4u, M32(0x0053623cu), M32(M32(0x0052dcb4u) + 0x180), M32(0x00535eacu));
            f4a1f00(TX, MI32(0x0051cf40u + g) + lh * 3 + 0xc + y, buf);
            /* option lines: label and the setting's value name */
#define OPT(label, off, row) \
            opt = M32(0x00536234u + (uint32_t)M8(M32(0x0052dcb4u) + (off)) * 4); \
            lib_sprintf_arena(buf, 0x00529c10u, M32(label), opt); \
            f4a1f00(TX, MI32(0x0051cf40u + g) + (row) + y, buf);
            OPT(0x00535e90u, 0x14b, lh * 5 + 0xc)
            OPT(0x00535ea0u, 0x149, (lh * 3 + 6) * 2)
            OPT(0x00535e8cu, 0x14a, lh * 8 + 0xc)
            OPT(0x00535e9cu, 0x14c, lh * 9 + 0xc)
            OPT(0x00535e84u, 0x14e, lh * 0xb + 0xc)
            OPT(0x00535e80u, 0x151, (lh * 3 + 3) * 4)
#undef OPT
            if (M8(M32(0x0052dcb4u) + 0x153) == 1) {
                lib_sprintf_arena(buf, 0x00529becu, M32(0x005358f8u));
                f4a1f00(TX, MI32(0x0051cf40u + g) + lh * 0xd + 0xc + y, buf);
            }
            if (M8(M32(0x0052dcb4u) + 0x155) == 1) {
                lib_sprintf_arena(buf, 0x00529becu, M32(0x00535e78u));
                f4a1f00(TX, MI32(0x0051cf40u + g) + lh * 0xe + 0xc + y, buf);
            }
            if (M8(M32(0x0052dcb4u) + 0x157) == 1) {
                lib_sprintf_arena(buf, 0x00529becu, M32(0x0053586cu));
                f4a1f00(TX, MI32(0x0051cf40u + g) + lh * 0xf + 0xc + y, buf);
            }
        }
    }
    f4a2430(M32(0x021e7138u));
    f4a2550(2);
    sec = MI32(0x02378c54u) / 16;
    m = (sec % 3600) / 60;
    h = sec / 3600;
    lib_sprintf_arena(buf, 0x00529bdcu, h, m, sec - (h * 60 + m) * 60);
    f4a23b0(0xffffffc8u);
    f4a1f00(MI32(0x0051cf58u + g) + MI32(0x0051cf28u + g) - 0x12 + x,
            MI32(0x0051cf70u + g) + MI32(0x0051cf40u + g) - 0x1d + y, buf);
#undef TX
#undef TY
#undef WRAP
}

/* 0x4563d0  Ghidra FUN_004563d0  reference: functions/0x4563d0.c */
void f4563d0(void) {
    uint32_t r, pb, n, g, buf = 0x026ff500u;
    int32_t w, x, y, off_head, off_thumb, off_icon, off_bar, off_total, rowh, off_name, i;
    f438f80();
    f4517a0();
    f45a340();
    f456c40();
    w = MI32(0x0051a634u);
    /* layout by screen width (other widths leave stack junk in the original) */
    if (w == 0x280 || w == 800) {
        r = 0x0051f700u; off_head = 7; off_thumb = 9; off_icon = 8; off_bar = 5; off_total = 6; rowh = 0x18; off_name = 4;
    } else if (w == 0x400 || w == 0x500) {
        r = 0x005205b0u; off_head = 0x14; off_thumb = 0x18; off_icon = 7; off_bar = 4; off_total = 0x1a; rowh = 0x20;
        off_name = 6;
    } else if (w == 0x640) {
        r = 0x005205b0u; off_head = 0; off_thumb = 4; off_icon = 7; off_bar = 5; off_total = 7; rowh = 0x24; off_name = 9;
    } else {
        r = 0x005205b0u; off_head = -3; off_thumb = 4; off_icon = 7; off_bar = 5; off_total = 7; rowh = 0x28; off_name = 7;
    }
    /* five groups (walls, houses, ... weapons): count and average health; the group is in table 0x51a960 */
    for (i = 0; i < 5; i++) {
        M32(0x0051a938u + (uint32_t)i * 8) = 0;
        M8(0x0051a93cu + (uint32_t)i * 8) = 0;
    }
    pb = M32(0x02378c6cu) * 0x160cu;
    n = M8(0x0237f48cu + pb);
    while (n != 0xff) {
        uint32_t cell = pb + n * 0xc, type = M16(0x0237f4eeu + cell) >> 10, grp;
        if (type != 0x1f && type != 0x20 && (grp = M8(0x0051a960u + type)) != 0xff) {
            M8(0x0051a93cu + grp * 8)++;
            M32(0x0051a938u + grp * 8) += (uint32_t)M8(0x0237f4f2u + cell) * 0xff / M8(0x0053516cu + type);
        }
        n = M8(0x0237f4edu + cell);
    }
    n = M8(0x0237f493u + pb);
    while (n != 0xff) {
        uint32_t wr = pb + n * 0x24, word = M16(0x0237ff02u + wr), type = word >> 10, val = 0;
        int add = 0;
        if (type == 0x34) {
            val = (uint32_t)((int32_t)((4 - M8(0x0237ff1du + wr)) * 0xff) / 4);
            add = 1;
        } else if (type != 0x35) {
            uint32_t cell = pb + (uint32_t)M8(0x02380104u + (word & 0x1f) * 0x18 + pb + (word >> 5 & 0x1f)) * 0xc;
            val = (uint32_t)M8(0x0237f4f2u + cell) * 0xff / M8(0x0053516cu + (M16(0x0237f4eeu + cell) >> 10));
            add = 1;
        }
        if (add) {
            M8(0x0051a95cu)++;
            M32(0x0051a958u) += val;
        }
        n = M8(0x0237ff01u + wr);
    }
    for (i = 0; i < 5; i++) {
        uint32_t e = 0x0051a938u + (uint32_t)i * 8;
        if (M8(e + 4) != 0) MI32(e) /= M8(e + 4);
    }
    g = M32(0x02191e74u) * 4;
    x = MI32(0x0051bfc8u + g);
    y = MI32(0x0051bfe0u + g);
    f459cc0(MI32(0x0051c670u + g) + x, MI32(0x0051c688u + g) + y, MI32(0x0051c6a0u + g), MI32(0x0051c6b8u + g));
    for (i = 0; i < 5; i++) {
        f4a23b0((i & 1) == 0 ? 0x50c8c8c8u : 0x50969696u);
        f4a1f50(MI32(0x0051c6d0u + g) + x, MI32(0x0051c778u + g) + i * rowh + y, MI32(0x0051c700u + g), rowh);
    }
    f45a040(MI32(0x0051c6d0u + g) + x, MI32(0x0051c6e8u + g) + y, MI32(0x0051c700u + g), MI32(0x0051c718u + g));
    f4a2500(M32(0x021920e8u + M32(r + 0x2e4) * 4));
    for (i = 0; i < 5; i++) {
        int32_t h = MI32(r + 0x2f4) - MI32(r + 0x2ec);
        f4a25c0(MI32(r + 0x2e8), MI32(r + 0x2ec), MI32(0x0051c748u + g) + x,
                MI32(0x0051c778u + g) + i * rowh + y + off_bar, 2, h, MI32(0x0051c760u + g) - MI32(0x0051c748u + g), h);
    }
    f4a2500(M32(0x021920e8u + M32(r + 0x438) * 4));
    for (i = 0; i < 6; i++) {
        uint32_t e = 0x0051a93eu + (uint32_t)i * 8;
        int32_t h;
        if (e >= 0x0051a966u) break;
        f4a23b0(M8(e) == 0 ? 0xffff0000u : 0xff00ff00u);
        h = MI32(r + 0x240) - MI32(r + 0x238);
        f4a1e40(MI32(r + 0x234), (int32_t)M8(e) * h + MI32(r + 0x238), MI32(0x0051c748u + g) + 1 + x,
                MI32(0x0051c778u + g) + i * rowh + y + off_icon, MI32(r + 0x23c) - MI32(r + 0x234), h);
    }
    f4a23b0(0x50c8c8c8u);
    f4a1f50(MI32(0x0051c6d0u + g) + x, MI32(0x0051c808u + g) + y + off_head, MI32(0x0051c700u + g), rowh);
    f4a2500(M32(0x021920e8u + M32(r + 0x2e4) * 4));
    f4a23b0(0xffffffffu);
    {
        int32_t h = MI32(r + 0x2f4) - MI32(r + 0x2ec);
        f4a25c0(MI32(r + 0x2e8), MI32(r + 0x2ec), MI32(0x0051c7d8u + g) + x, MI32(0x0051c808u + g) + y + off_thumb,
                2, h, MI32(0x0051c7f0u + g) - MI32(0x0051c7d8u + g), h);
    }
    f45a040(MI32(0x0051c6d0u + g) + x, MI32(0x0051c790u + g) + y, MI32(0x0051c700u + g), MI32(0x0051c7a8u + g));
    f4a2500(M32(0x021920e8u + M32(r + 0x438) * 4));
    for (i = 0; i < 5; i++) {
        uint32_t k, col;
        int32_t hh, ww;
        col = i == 4 ? M32(0x00560918u + M32(0x0051a958u) * 8) : M32(0x00560918u + M32(0x0051a938u + (uint32_t)i * 8) * 4);
        f4a23b0(col);
        k = M8(0x0051a93fu + (uint32_t)i * 8);
        hh = MI32(r + k * 0x14 + 0x10) - MI32(r + k * 0x14 + 8);
        ww = MI32(r + k * 0x14 + 0xc) - MI32(r + k * 0x14 + 4);
        f4a1e40(MI32(r + k * 0x14 + 4), MI32(r + k * 0x14 + 8), MI32(0x0051c850u + g) - (ww >> 1) + x,
                i * rowh + (rowh >> 1) + (MI32(0x0051c778u + g) - (hh >> 1)) + 1 + y, ww, hh);
    }
    f4a23b0(0xffffffffu);
    f4a2430(M32(0x021e7134u));
    f4a2550(3);
    f4a1f00(x, MI32(0x0051c820u + g) + y, M32(0x00535a34u));
    f4a2430(M32(0x021e7130u));
    f4a2550(1);
    for (i = 0; i < 5; i++)
        f4a1f00(MI32(0x0051c838u + g) + x, MI32(0x0051c778u + g) + i * rowh + y + off_name,
                M32(0x00535b88u + (uint32_t)i * 4));
    f4a1f00(MI32(0x0051c880u + g) + x, MI32(0x0051c808u + g) + y + off_total, M32(0x00535bbcu));
    f4a2550(3);
    for (i = 0; i < 5; i++) {
        lib_sprintf_arena(buf, 0x005299a0u, (int32_t)M8(0x0051a93cu + (uint32_t)i * 8));
        f4a1f00(MI32(0x0051c868u + g) + x, MI32(0x0051c778u + g) + i * rowh + y + off_name, buf);
    }
    lib_sprintf_arena(buf, 0x005299a0u, (int32_t)(int8_t)M8(0x0237f441u + M32(0x02378c6cu) * 0x160c) * 100);
    f4a1f00(((MI32(0x0051c7f0u + g) - MI32(0x0051c7d8u + g)) >> 1) + MI32(0x0051c7d8u + g) + x,
            MI32(0x0051c808u + g) + y + off_total, buf);
}

/* 0x456c40  Ghidra FUN_00456c40  reference: functions/0x456c40.c */
/* the two bars of the selected-building panel: draws the health bar at column `xt` (table of x
   offsets), colour from `colours`, level 1..255 */
static void bar_back(uint32_t r, uint32_t xt, uint32_t g, int32_t left) {
    int32_t h = MI32(r + 0x1c8) - MI32(r + 0x1c0);
    f4a25c0(MI32(r + 0x1bc), MI32(r + 0x1c0), MI32(xt + g) + left,
            MI32(0x0051c580u + g) + MI32(0x0051a638u),
            MI32(r + 0x1c4) - MI32(r + 0x1bc), h, MI32(0x0051c598u + g), h);
}

static void bar_fill(uint32_t r, uint32_t xt, uint32_t g, int32_t left, int32_t w) {
    f4a25c0(MI32(r + 0x1bc), MI32(r + 0x1c0), MI32(xt + g) + left,
            MI32(0x0051c580u + g) + MI32(0x0051a638u),
            MI32(r + 0x1c4) - MI32(r + 0x1bc), MI32(r + 0x1c8) - MI32(r + 0x1c0), w,
            MI32(r + 0x1c8) - MI32(r + 0x1c0));
}

static void bar_frame(uint32_t r, uint32_t pic, uint32_t xt, uint32_t g, int32_t left) {
    int32_t h = MI32(r + 0x1dc) - MI32(r + 0x1d4);
    f4a25c0(MI32(r + pic), MI32(r + 0x1d4), MI32(xt + g) + left,
            MI32(0x0051c580u + g) + 2 + MI32(0x0051a638u),
            MI32(r + 0x1d8) - MI32(r + 0x1d0), h, MI32(0x0051c598u + g), h);
}

static void bar_text(uint32_t xt, uint32_t g, int32_t left, int32_t dy, uint32_t text) {
    f4a1f00((MI32(0x0051c598u + g) >> 1) + MI32(xt + g) + left,
            (MI32(0x0051c580u + g) - MI32(0x02191e78u)) + MI32(0x0051a638u) + dy, text);
}

/* a 0x560740-style button record: [0] the pressed flag, [1] the state (3 = disabled),
   [0xf] and [0x12] the click handlers */
static void btn_off(uint32_t slot) { M32(M32(slot)) = 1; M32(M32(slot) + 4) = 3; }
static void btn_grey(uint32_t slot) { M32(M32(slot)) = 0; M32(M32(slot) + 4) = 3; }
static void btn_arm(uint32_t slot, uint32_t click, uint32_t release) {
    uint32_t b = M32(slot);
    M32(b) = 0;
    M32(b + 4) = 0;
    M32(b + 0x3c) = click;
    M32(b + 0x48) = release;
}

void f456c40(void) {
    uint32_t g, r, buf = 0x026ff500u, c, rec, type, u, sel, hp, bar, sel_off;
    int32_t left, top, dy, v;
    uint8_t max, weapon;
    f4517a0();
    f438f80();
    if (screen_entry() == 0x280) { r = 0x0051f700u; dy = 3; }
    else { r = 0x005205b0u; dy = -3; }
    g = M32(0x02191e74u) * 4;
    left = MI32(0x0051bfc8u + g);
    top = MI32(0x0051a638u) - MI32(0x0051c0e8u + g);
    f4a2500(M32(0x021920e8u + M32(r + 0x78) * 4));
    f4a1e40(MI32(r + 0x7c), MI32(r + 0x80), MI32(0x0051c1c0u + g) + left, MI32(0x0051c1f0u + g) + top,
            MI32(r + 0x84) - MI32(r + 0x7c), MI32(r + 0x88) - MI32(r + 0x80));
    f4a2430(M32(0x021e7130u));
    f4a2550(3);
    lib_sprintf_arena(buf, 0x00529c18u, (uint32_t)M8(0x0237f4b0u + M8(0x02378c6cu) * 0x160cu));
    f4a1f00(MI32(0x0051bfc8u + g), MI32(0x0051c250u + g) + MI32(0x0051a638u), buf);

    if (M8(0x023a3836u) != 0xff) {
        f4a2500(M32(0x021920e8u + M32(r + 0x820) * 4));
        f4a23b0(0xffffffffu);
        f4a1e40(MI32(r + 0x824), MI32(r + 0x828), MI32(0x0051c8b0u + g) + left,
                MI32(0x0051c8e0u + g) + MI32(0x0051a638u),
                MI32(r + 0x82c) - MI32(r + 0x824), MI32(r + 0x830) - MI32(r + 0x828));
        f4a2500(M32(0x021920e8u + M32(r + 0x1b8) * 4));
        f4a23b0(0xffb4b4b4u);
        bar_back(r, 0x0051c550u, g, left);
        c = M8(0x02378c6cu) * 0x160cu;
        sel_off = M8(0x023a3836u) * 0xcu;
        rec = M16(0x0237f4eeu + sel_off + c);
        weapon = M8(0x02380404u + (rec & 0x1f) * 0x18 + c + (rec >> 5 & 0x1f));
        type = rec >> 10;
        max = M8(0x0053516cu + type);
        if (max == 0) return;
        hp = (uint32_t)M8(0x0237f4f2u + c + sel_off) * 0xff / max;
        if (hp == 0) hp = 1;
        f4a23b0(M32(0x00560918u + hp * 4));
        bar_fill(r, 0x0051c550u, g, left, (int32_t)(M32(0x0051c598u + g) * (hp + 1)) >> 8);
        f4a23b0(0xff000000u);
        if (hp < 0xff) {
            f4a1f50(((int32_t)(M32(0x0051c598u + g) * hp) >> 8) + MI32(0x0051c550u + g) + left,
                    MI32(0x0051c580u + g) + MI32(0x0051a638u), 2, MI32(r + 0x1c8) - MI32(r + 0x1c0));
        }
        f4a23b0(0xff000000u);
        f4a2550(3);
        f4a2430(M32(0x021e7138u));
        /* `u` doubles as the name index of the upgrade bar below (the original reuses the slot) */
        u = M8(0x02378c6cu) * 0x160cu;
        v = (int32_t)((uint32_t)M8(0x0237f4f2u + u + sel_off) * 100 / max);
        if (v == 0) v = 1;
        lib_sprintf_arena(buf, 0x005299c0u,
                          M32(0x00535828u + (M16(0x0237f4eeu + sel_off + u) >> 10) * 4u), v);
        bar_text(0x0051c550u, g, left, dy, buf);
        f4a2500(M32(0x021920e8u + M32(r + 0x1b8) * 4));
        f4a23b0(0xffffffffu);
        bar_frame(r, 0x1d0, 0x0051c550u, g, left);

        if (weapon < 0xfe) {
            /* a weapon stands on the building: its own health bar on the right */
            f4a2500(M32(0x021920e8u + M32(r + 0x834) * 4));
            f4a23b0(0xffffffffu);
            f4a1e40(MI32(r + 0x838), MI32(r + 0x83c), MI32(0x0051c8c8u + g) + left,
                    MI32(0x0051c8e0u + g) + MI32(0x0051a638u),
                    MI32(r + 0x840) - MI32(r + 0x838), MI32(r + 0x844) - MI32(r + 0x83c));
            f4a2500(M32(0x021920e8u + M32(r + 0x1b8) * 4));
            f4a23b0(0xffb4b4b4u);
            bar_back(r, 0x0051c568u, g, left);
            /* bar level from the building's health: below half shows empty */
            v = (int32_t)((uint32_t)M8(0x0237f4f2u + sel_off + M8(0x02378c6cu) * 0x160cu) * 0xff / max) * 2 - 0xff;
            if (v < 1) v = 1;
            f4a23b0(M32(0x00560d18u + (uint32_t)v * 4));
            bar_fill(r, 0x0051c568u, g, left, MI32(0x0051c598u + g) * (v + 1) >> 8);
            f4a23b0(0xff000000u);
            if (v < 0xff) {
                f4a1f50((MI32(0x0051c598u + g) * v >> 8) + MI32(0x0051c568u + g) + left,
                        MI32(0x0051c580u + g) + MI32(0x0051a638u), 2, MI32(r + 0x1c8) - MI32(r + 0x1c0));
            }
            f4a23b0(0xff000000u);
            f4a2550(3);
            f4a2430(M32(0x021e7138u));
            v = (int32_t)((uint32_t)M8(0x0237f4f2u + sel_off + M8(0x02378c6cu) * 0x160cu) * 200 / max) - 100;
            if (v < 1) v = 1;
            lib_sprintf_arena(buf, 0x005299c0u,
                M32(0x00535828u + (M16(0x0237ff02u + weapon * 0x24u + M8(0x02378c6cu) * 0x160cu) >> 10) * 4u), v);
            bar_text(0x0051c568u, g, left, dy, buf);
            f4a2500(M32(0x021920e8u + M32(r + 0x1b8) * 4));
            f4a23b0(0xffffffffu);
            bar_frame(r, 0x1d0, 0x0051c568u, g, left);
        }

        if (M8(0x023a3836u) != 0xff) {
            type = M16(0x0237f4eeu + M8(0x02378c6cu) * 0x160cu + sel_off) >> 10;
            if (type == 0x1b || type == 0x1a) {
                /* mason's hut and the like: progress bar of the running upgrade */
                f4a2500(M32(0x021920e8u + M32(r + 0x834) * 4));
                f4a23b0(0xffffffffu);
                f4a1e40(MI32(r + 0x838), MI32(r + 0x83c), MI32(0x0051c8c8u + g) + left,
                        MI32(0x0051c8e0u + g) + MI32(0x0051a638u),
                        MI32(r + 0x840) - MI32(r + 0x838), MI32(r + 0x844) - MI32(r + 0x83c));
                f4a2500(M32(0x021920e8u + M32(r + 0x1b8) * 4));
                f4a23b0(0xffb4b4b4u);
                bar_back(r, 0x0051c568u, g, left);
                f4a2430(M32(0x021e7138u));
                f4a2500(M32(0x021920e8u + M32(r + 0x1b8) * 4));
                f4a23b0(0xffb4b4b4u);
                bar_back(r, 0x0051c568u, g, left);
                c = M8(0x02378c6cu) * 0x160cu;
                v = 100;
                if (type == 0x1b) {
                    if (M8(0x0237f4a6u + c) == 0) {
                        if (M8(0x0237f4b2u + c) != 0) {
                            u = 0x72;
                            v = MI16(0x0237f4a0u + c) * 100 / 0x1e;
                        }
                    } else {
                        v = (int32_t)f4185a0(M8(0x02378c6cu));
                        v = MI16(0x0237f4a2u + M8(0x02378c6cu) * 0x160cu) * 100 / v;
                        if (v > 100) v = 100;
                        u = 0x71;
                        v = 100 - v;
                    }
                } else {
                    uint8_t k = M8(0x0237f4b1u + c);
                    if (k != 0) {
                        v = MI16(0x0237f49eu + c) * 100 / (MI16(0x00535090u + k * 2u) << 4);
                        u = k + 100u;
                    }
                }
                bar = M32(0x0051c598u + g);
                if (v == 100) {
                    f4a23b0(0xfff1bf2du);
                    bar_fill(r, 0x0051c568u, g, left, (int32_t)bar);
                    f4a23b0(0xff000000u);
                    bar_text(0x0051c568u, g, left, dy, M32(0x00535bc0u));
                } else {
                    int32_t w = (int32_t)bar - (int32_t)(bar * (uint32_t)v) / 100;
                    f4a23b0(0xff2dbff1u);
                    if (w < 0) w = 0;
                    bar_fill(r, 0x0051c568u, g, left, w);
                    if (w < MI32(0x0051c598u + g)) {
                        f4a23b0(0xff000000u);
                        f4a1f50(MI32(0x0051c568u + g) + w + left, MI32(0x0051c580u + g) + MI32(0x0051a638u),
                                2, MI32(r + 0x1c8) - MI32(r + 0x1c0));
                    }
                    f4a23b0(0xff000000u);
                    bar_text(0x0051c568u, g, left, dy, M32(0x00535808u + u * 4));
                }
                f4a2500(M32(0x021920e8u + M32(r + 0x1cc) * 4));
                f4a23b0(0xffffffffu);
                bar_frame(r, 0x1d0, 0x0051c568u, g, left);
            }
        }
    }

    f4a2500(M32(0x021920d8u + M8(0x02378c6cu) * 4u));
    f4a23b0(0xffffffffu);
    f4a1e40(0, 0, MI32(0x0051bfc8u + g) - 0x20, MI32(0x0051cdd8u + g) + MI32(0x0051a638u), 0x40, 0x40);
    if (M8(0x0237f4b0u + M8(0x02378c6cu) * 0x160cu) == 0) M32(M32(0x00560708u) + 4) = 3;
    else if (M32(M32(0x00560708u) + 4) == 3) M32(M32(0x00560708u) + 4) = 0;
    if (M8(0x0237f4b0u + M8(0x02378c6cu) * 0x160cu) < 0x50) {
        if (M32(M32(0x00560704u) + 4) == 3) M32(M32(0x00560704u) + 4) = 0;
    } else {
        M32(M32(0x00560704u) + 4) = 3;
    }

    /* the four tool buttons: dismantle, repair, the building's own action, the fourth */
    {
        uint8_t screen = M8(0x0239b377u), busy_w = 0, busy_b = 0, mode, step;
        uint32_t p, c77;
        if (screen == 1 || screen == 7 || screen == 0x15 || screen == 0x11) goto tail;
        if (M8(0x023a3836u) == 0xff) {
            btn_off(0x00560740u);
            btn_off(0x0056073cu);
            btn_off(0x00560738u);
            btn_off(0x00560734u);
            goto tail;
        }
        if (M8(0x023a3838u) != 0xff)
            busy_w = M8(0x0237ff1du + M8(0x023a3838u) * 0x24u + M8(0x02378c6cu) * 0x160cu);
        if (M8(0x023a3836u) != 0xff)
            busy_b = M8(0x0237f4f3u + M8(0x023a3836u) * 0xcu + M8(0x02378c6cu) * 0x160cu);
        p = M8(0x02378c6cu) * 0x160cu + M8(0x023a3836u) * 0xcu;
        c77 = M8(0x02378c77u) * 0x144u;
        mode = M8(0x02378c75u);
        step = M8(0x02378c76u);
        if ((M16(0x0237f4f0u + p) & 0xc000) == 0x4000 || busy_b != 0 || busy_w != 0
            || (M16(0x0237f4eeu + p) & 0xfc00) == 0x7400
            || (M8(0x02378c74u) != 0 && M8(0x02399977u + c77) == 0)
            || (mode == 6 ? step != 2 : ((mode == 7 || mode == 8) && M8(0x02378ca2u) == 0))) {
            btn_grey(0x00560740u);
        } else if (M32(M32(0x00560740u) + 4) == 3) {
            M32(M32(0x00560740u)) = 0;
            M32(M32(0x00560740u) + 4) = 0;
        }

        p = M8(0x02378c6cu) * 0x160cu + M8(0x023a3836u) * 0xcu;
        u = M16(0x0237f4eeu + p);
        type = u >> 10;
        {
            int grey = M8(0x0053516cu + type) <= M8(0x0237f4f2u + p)
                       || (M8(0x0237f4f1u + p) & 0x40) != 0
                       || (M8(0x02378c74u) != 0 && M8(0x02399977u + M8(0x02378c77u) * 0x144u) == 0)
                       || f4210e0(M8(0x02378c6cu), 0x14, 0) == 0
                       || (int32_t)(M8(0x0239997eu + M8(0x02378c77u) * 0x144u) * 0x3cu) < MI32(0x02378c54u) >> 4;
            mode = M8(0x02378c75u);
            step = M8(0x02378c76u);
            if (!grey && M8(0x02378ca2u) == 0) {
                if (mode != 5) grey = mode == 7 || mode == 8;
                else grey = !((int8_t)step < 9);
            }
            if (grey) btn_grey(0x0056073cu);
            else if (M32(M32(0x0056073cu) + 4) == 3) {
                M32(M32(0x0056073cu)) = 0;
                M32(M32(0x0056073cu) + 4) = 0;
            }
        }

        if (type < 0xe || type == 0x1f || type == 0x20) {
            c = M8(0x02378c6cu) * 0x160cu;
            rec = M16(0x0237f4eeu + M8(0x023a3836u) * 0xcu + c);
            if (M8(0x02380404u + (rec & 0x1f) * 0x18 + c + (rec >> 5 & 0x1f)) < 0xd) {
                screen = M8(0x0239b377u);
                if (M32(M32(0x00560738u) + 4) == 3 && screen != 4 && screen != 6)
                    btn_arm(0x00560738u, 0x0045dd30u, 0x0045dde0u);
            } else {
                btn_off(0x00560738u);
            }
        } else if (type == 0x1d) {
            if (M32(M32(0x00560738u) + 4) == 3
                && (M16(0x0237f4f0u + M8(0x023a3836u) * 0xcu + M8(0x02378c6cu) * 0x160cu) & 0xc000) != 0x4000
                && M8(0x02378c75u) != 6)
                btn_arm(0x00560738u, 0x0045d800u, 0x0045dd20u);
        } else if (type == 0x14) {
            if (M32(M32(0x00560738u) + 4) == 3
                && (M16(0x0237f4f0u + M8(0x023a3836u) * 0xcu + M8(0x02378c6cu) * 0x160cu) & 0xc000) != 0x4000
                && MI32(0x02378c54u) >> 4 <= (int32_t)(M8(0x0239997eu + M8(0x02378c77u) * 0x144u) * 0x3cu)
                && M8(0x02378c75u) != 5 && (int8_t)M8(0x02378c76u) < 9
                && ((int8_t)M8(0x02378ca2u) > 0 || (M8(0x02378c75u) != 7 && M8(0x02378c75u) != 8)))
                btn_arm(0x00560738u, 0x0045d990u, 0x0045da40u);
        } else if (type == 0x1a) {
            if (M32(M32(0x00560738u) + 4) == 3) {
                c = M8(0x02378c6cu) * 0x160cu;
                if ((M16(0x0237f4f0u + M8(0x023a3836u) * 0xcu + c) & 0xc000) != 0x4000
                    && M8(0x0237f4b1u + c) == 0
                    && M32(0x02399934u + (M8(0x02378c6cu) + M8(0x02378c77u) * 0x51u) * 4u) != M32(0x0237f42cu + c))
                    btn_arm(0x00560738u, 0x0045da80u, 0x0045db30u);
            }
        } else if (type == 0x1b) {
            if (M32(M32(0x00560738u) + 4) == 3
                && (M16(0x0237f4f0u + M8(0x023a3836u) * 0xcu + M8(0x02378c6cu) * 0x160cu) & 0xc000) != 0x4000
                && (int16_t)f4185a0(M8(0x02378c6cu)) <= MI16(0x0237f4a2u + M8(0x02378c6cu) * 0x160cu))
                btn_arm(0x00560738u, 0x0045db70u, 0x0045dc20u);
        } else {
            btn_off(0x00560738u);
            btn_off(0x00560734u);
        }
    }
tail:
    c = M8(0x02378c6cu);
    if (c != M8(0x0237f4b3u + c * 0x160cu)) f453f90(M8(0x0237f4b3u + c * 0x160cu));
}

/* one glyph of the odometer-style readouts: source row `sy` of the digit strip, column table `xt` */
static void digit(uint32_t r, uint32_t xt, uint32_t g, int32_t left, int32_t sy) {
    f4a1e40(MI32(r + 0x194), sy, MI32(xt + g) + left, MI32(0x0051c478u + g) + MI32(0x0051a638u),
            MI32(r + 0x19c) - MI32(r + 0x194), MI32(0x0051c5b0u + g));
}

static int32_t strip_row(uint32_t r, int32_t n) {
    return (MI32(r + 0x1a0) - MI32(r + 0x198)) * n + MI32(r + 0x198);
}

static int32_t strip_anim(uint32_t r, uint32_t h) {
    return ((MI32(r + 0x1a0) - MI32(r + 0x198)) * (0x14 - (int32_t)((h & 0x3ff) % 0x14)) >> 1)
           + MI32(r + 0x198);
}

/* 0x452480  Ghidra FUN_00452480  reference: functions/0x452480.c
   Panel of the selected cannon: odometer readouts, reload and health bars, tool buttons, and the
   aim point drawn on the map (a marker when it is inside the viewed castle, else an arrow). */
void f452480(void) {
    uint32_t g, r, c, sel, p, buf = 0x026ff500u, verts = 0x026ffc00u, type, reload, total, rot;
    int32_t top, left, s, dy, i, v, hp, bar;
    f4517a0();
    f438f80();
    if (screen_entry() == 0x280) { r = 0x0051f700u; s = 3; dy = 3; }
    else { r = 0x005205b0u; s = 5; dy = -3; }
    g = M32(0x02191e74u) * 4;
    left = MI32(0x0051bfc8u + g);
    f4a2500(M32(0x021920ecu));
    if (M8(0x023a3838u) == 0xff) {
        uint32_t h = M16(0x0237ff12u + 0xffu * 0x24u + M8(0x02378c6cu) * 0x160cu);
        digit(r, 0x0051c3e8u, g, left, MI32(r + 0x198));
        digit(r, 0x0051c400u, g, left, MI32(r + 0x198));
        digit(r, 0x0051c418u, g, left, strip_anim(r, h));
        digit(r, 0x0051c430u, g, left, MI32(r + 0x198));
        digit(r, 0x0051c448u, g, left, MI32(r + 0x198));
        digit(r, 0x0051c460u, g, left, MI32(r + 0x198));
        f4a23b0(0xffffffffu);
        f4a1e40(MI32(r + 0x90), MI32(r + 0x94), MI32(0x0051c1c0u + g) + left,
                (MI32(0x0051c1f0u + g) - MI32(0x0051c0e8u + g)) + MI32(0x0051a638u),
                MI32(r + 0x98) - MI32(r + 0x90), MI32(r + 0x9c) - MI32(r + 0x94));
        return;
    }
    c = M8(0x02378c6cu) * 0x160cu;
    sel = M8(0x023a3838u) * 0x24u;
    p = c + sel;
    {
        uint16_t cur = M16(0x0237ff12u + p);
        uint8_t set = M8(0x0237ff0cu + p), want = M8(0x0237ff0du + p);
        uint32_t tx = M16(0x0237ff10u + p) & 0x3ff, ty = M16(0x0237ff10u + p) >> 10;
        uint32_t curk = cur >> 10;
        int32_t a = -((int32_t)((cur & 0x3ff) + (2 - (uint32_t)M8(0x0237f486u + c)) * 0xb4) >> 1);
        uint32_t n;
        int hl;
        v = a + 0x168;
        if (v < 0) v = a + 0x2d0;
        else if (v > 0x167) v = a;
        if (v == 0x168) v = 0;
        if ((uint32_t)(cur & 0x3ff) == tx && (curk == ty || ty == 0)) f4a23b0(0xffc0c0c0u);
        digit(r, 0x0051c3e8u, g, left, strip_row(r, v / 100));
        digit(r, 0x0051c400u, g, left, strip_row(r, (v % 100) / 10));
        digit(r, 0x0051c418u, g, left, strip_anim(r, M16(0x0237ff12u + M8(0x023a3838u) * 0x24u + M8(0x02378c6cu) * 0x160cu)));
        f4a23b0(0xffffffffu);
        type = M16(0x0237ff02u + p) >> 10;
        if (type < 0x2b || type > 0x2c) {
            n = M8(0x0237ff0cu + p);
            hl = set == want;
        } else {
            n = (M16(0x0237ff12u + p) >> 10) + 5;
            hl = curk == ty || ty == 0;
        }
        if (hl) f4a23b0(0xffc0c0c0u);
        digit(r, 0x0051c430u, g, left, strip_row(r, (int32_t)(n / 100)));
        digit(r, 0x0051c448u, g, left, strip_row(r, (int32_t)((n % 100) / 10)));
        digit(r, 0x0051c460u, g, left, strip_row(r, (int32_t)((n % 100) % 10)));
        f4a23b0(0xffffffffu);
        top = MI32(0x0051a638u) - MI32(0x0051c0e8u + g);
        f4a1e40(MI32(r + 0x90), MI32(r + 0x94), MI32(0x0051c1c0u + g) + left, MI32(0x0051c1f0u + g) + top,
                MI32(r + 0x98) - MI32(r + 0x90), MI32(r + 0x9c) - MI32(r + 0x94));

        /* health of the building that carries the cannon */
        f4a2500(M32(0x021920e8u + M32(r + 0x834) * 4));
        f4a23b0(0xffffffffu);
        f4a1e40(MI32(r + 0x838), MI32(r + 0x83c), MI32(0x0051c8c8u + g) + left,
                MI32(0x0051c8e0u + g) + MI32(0x0051a638u),
                MI32(r + 0x840) - MI32(r + 0x838), MI32(r + 0x844) - MI32(r + 0x83c));
        f4a2500(M32(0x021920e8u + M32(r + 0x1b8) * 4));
        f4a23b0(0xffb4b4b4u);
        bar_back(r, 0x0051c568u, g, left);
        {
            uint32_t pc = M8(0x02378c6cu) * 0x160cu;
            uint32_t h = M16(0x0237ff02u + M8(0x023a3838u) * 0x24u + pc);
            uint32_t bld = M8(0x02380104u + (h & 0x1f) * 0x18 + pc + (h >> 5 & 0x1f)) * 0xcu;
            uint32_t bt = M16(0x0237f4eeu + bld + pc);
            uint8_t max = M8(0x0053516cu + (bt >> 10));
            hp = (int32_t)((uint32_t)M8(0x0237f4f2u + bld + pc) * 0xff / max) * 2 - 0xff;
            if (hp < 1) hp = 1;
            f4a23b0(M32(0x00560d18u + (uint32_t)hp * 4));
            bar_fill(r, 0x0051c568u, g, left, MI32(0x0051c598u + g) * (hp + 1) >> 8);
            f4a23b0(0xff000000u);
            if (hp < 0xff) {
                f4a1f50((MI32(0x0051c598u + g) * hp >> 8) + MI32(0x0051c568u + g) + left,
                        MI32(0x0051c580u + g) + MI32(0x0051a638u), 2, MI32(r + 0x1c8) - MI32(r + 0x1c0));
            }
            f4a23b0(0xff000000u);
            f4a2550(3);
            f4a2430(M32(0x021e7138u));
            hp = (int32_t)((uint32_t)M8(0x0237f4f2u + bld + M8(0x02378c6cu) * 0x160cu) * 200 / max) - 100;
            if (hp < 1) hp = 1;
        }
        lib_sprintf_arena(buf, 0x005299c0u,
            M32(0x00535828u + (M16(0x0237ff02u + M8(0x023a3838u) * 0x24u + M8(0x02378c6cu) * 0x160cu) >> 10) * 4u), hp);
        bar_text(0x0051c568u, g, left, dy, buf);
        f4a2500(M32(0x021920e8u + M32(r + 0x1b8) * 4));
        f4a23b0(0xffffffffu);
        bar_frame(r, 0x1d0, 0x0051c568u, g, left);

        /* reload bar, or the price of a shot once loaded */
        f4a2500(M32(0x021920e8u + M32(r + 0x820) * 4));
        f4a23b0(0xffffffffu);
        f4a1e40(MI32(r + 0x824), MI32(r + 0x828), MI32(0x0051c8b0u + g) + left,
                MI32(0x0051c8e0u + g) + MI32(0x0051a638u),
                MI32(r + 0x82c) - MI32(r + 0x824), MI32(r + 0x830) - MI32(r + 0x828));
        f4a2500(M32(0x021920e8u + M32(r + 0x1b8) * 4));
        f4a23b0(0xffb4b4b4u);
        bar_back(r, 0x0051c550u, g, left);
        {
            uint8_t mode = M8(0x02378c75u);
            int slow = 0;
            uint32_t pc = M8(0x02378c6cu) * 0x160cu, pp;
            if (M8(0x02378ca2u) == 0) {
                if (mode == 5) slow = !((int8_t)M8(0x02378c76u) < 9);
                else slow = mode == 7 || mode == 8;
                if (M8(0x0237f498u + pc) != 0) slow = 0;
            }
            pp = pc + M8(0x023a3838u) * 0x24u;
            reload = M16(0x0237ff04u + pp);
            type = M16(0x0237ff02u + pp) >> 10;
            total = slow ? (uint32_t)M8(0x00535192u + type) * (M8(0x0237f495u + pc) + 1u) * 0x10 / 7
                         : (uint32_t)M8(0x00535192u + type) << 4;
        }
        bar = MI32(0x0051c598u + g);
        if ((reload & 0x3ff) == 0) {
            int32_t price;
            f4a23b0(0xfff1bf2du);
            bar_fill(r, 0x0051c550u, g, left, bar);
            p = M8(0x02378c6cu) * 0x160cu + M8(0x023a3838u) * 0x24u;
            type = M16(0x0237ff02u + p) >> 10;
            price = MI16(0x00534fc4u + type * 2u);
            if (M8(0x005351dau + type) != 0)
                price += (int32_t)((uint32_t)M8(0x0237ff0cu + p) * M8(0x005351dau + type)
                                   * (uint32_t)(int32_t)MI16(0x0053508cu)) / 0x32;
            if (f4210e0(M8(0x02378c6cu), 0x15, 0) == 0) price = price * 0xf / 10;
            if ((M8(0x02378c75u) == 7 || M8(0x02378c75u) == 8) && M8(0x02378ca2u) == 0) price = 0;
            f4a23b0(0xff000000u);
            c = M8(0x02378c6cu) * 0x160cu;
            if (MI32(0x0237f428u + c) + MI32(0x0237f420u + c) < price) f4a23b0(0xff980000u);
            lib_sprintf_arena(buf, 0x005299b8u, price, M32(0x00535a00u));
            bar_text(0x0051c550u, g, left, dy, buf);
        } else {
            int32_t w;
            f4a23b0(0xffe0aa6fu);
            w = bar - (int32_t)((uint32_t)bar * (reload & 0x3ff)) / (int32_t)total;
            if (w < 0) w = 0;
            bar_fill(r, 0x0051c550u, g, left, w);
            if (w < MI32(0x0051c598u + g)) {
                f4a23b0(0xff000000u);
                f4a1f50(MI32(0x0051c550u + g) + w + left, MI32(0x0051c580u + g) + MI32(0x0051a638u),
                        2, MI32(r + 0x1c8) - MI32(r + 0x1c0));
            }
            f4a23b0(0xff000000u);
            bar_text(0x0051c550u, g, left, dy, M32(0x00535a40u));
        }
        f4a2500(M32(0x021920e8u + M32(r + 0x1b8) * 4));
        f4a23b0(0xffffffffu);
        bar_frame(r, 0x1d0, 0x0051c550u, g, left);

        /* short-lived cross hair in the middle of the screen */
        if (MF(0x021e7150u) <= 0.0f) {
            MF(0x021e7150u) = -1.0f;
        } else {
            int32_t mx = MI32(0x0051a634u) >> 1, x0 = mx - (MI32(0x0051a634u) >> 4),
                    x1 = (MI32(0x0051a634u) >> 4) + mx, my = MI32(0x0051a638u) >> 1,
                    y0 = my - (MI32(0x0051a638u) >> 3), y1 = (MI32(0x0051a638u) >> 3) + my;
            f4a23b0(0xb4ffffffu);
            f4a1f50(mx, y0, 1, y1 - y0);
            f4a1f50(x0, my, x1 - x0, 1);
            f4a23b0(0x80000000u);
            f4a1f50(mx, y0 - 1, 1, 1);
            f4a1f50(mx - 1, y0 - 1, 1, (my - y0) + 1);
            f4a1f50(mx + 1, y0 - 1, 1, my - y0);
            f4a1f50(mx, y1, 1, 1);
            f4a1f50(mx - 1, my + 1, 1, my - y0);
            f4a1f50(mx + 1, my + 2, 1, (my - y0) - 1);
            f4a1f50(x0 - 1, my, 1, 1);
            f4a1f50(x0 - 1, my - 1, mx - x0, 1);
            f4a1f50(x0 - 1, my + 1, mx - x0, 1);
            f4a1f50(x1, my, 1, 1);
            f4a1f50(mx + 1, my - 1, mx - x0, 1);
            f4a1f50(mx + 1, my + 1, mx - x0, 1);
            MF(0x021e7150u) = MF(0x021e7150u) - MF(0x0053be6cu);
        }

        /* the shot buttons */
        p = M8(0x02378c6cu) * 0x160cu + M8(0x023a3838u) * 0x24u;
        type = M16(0x0237ff02u + p) >> 10;
        if (type < 0x2b || type > 0x2c) {
            if (M8(0x0237ff0cu + p) == 1) M32(M32(0x00560720u) + 4) = 3;
            else if (M32(M32(0x00560720u) + 4) == 3) M32(M32(0x00560720u) + 4) = 0;
            if (M8(0x0237ff0cu + M8(0x023a3838u) * 0x24u + M8(0x02378c6cu) * 0x160cu) == 0xff)
                M32(M32(0x00560724u) + 4) = 3;
            else if (M32(M32(0x00560724u) + 4) == 3) M32(M32(0x00560724u) + 4) = 0;
        } else {
            if ((M8(0x0237ff13u + p) & 0xfc) == 0) M32(M32(0x00560720u) + 4) = 3;
            else if (M32(M32(0x00560720u) + 4) == 3) M32(M32(0x00560720u) + 4) = 0;
            if ((M16(0x0237ff12u + M8(0x023a3838u) * 0x24u + M8(0x02378c6cu) * 0x160cu) & 0xfc00) == 0xfc00)
                M32(M32(0x00560724u) + 4) = 3;
            else if (M32(M32(0x00560724u) + 4) == 3) M32(M32(0x00560724u) + 4) = 0;
        }

        /* dismantle and repair buttons for the selected building */
        if (M8(0x023a3836u) == 0xff) {
            M32(M32(0x0056073cu) + 4) = 3;
        } else {
            uint8_t busy_w = 0, busy_b = 0, mode = M8(0x02378c75u), step = M8(0x02378c76u);
            uint32_t q;
            if (M8(0x023a3838u) != 0xff)
                busy_w = M8(0x0237ff1du + M8(0x023a3838u) * 0x24u + M8(0x02378c6cu) * 0x160cu);
            busy_b = M8(0x0237f4f3u + M8(0x023a3836u) * 0xcu + M8(0x02378c6cu) * 0x160cu);
            q = M8(0x023a3836u) * 0xcu + M8(0x02378c6cu) * 0x160cu;
            if ((M16(0x0237f4f0u + q) & 0xc000) == 0x4000 || busy_b != 0 || busy_w != 0
                || (M8(0x02378c74u) != 0 && M8(0x02399977u + M8(0x02378c77u) * 0x144u) == 0)
                || (mode == 6 ? step != 2 : ((mode == 7 || mode == 8) && M8(0x02378ca2u) == 0))) {
                M32(M32(0x00560740u)) = 0;
                M32(M32(0x00560740u) + 4) = 3;
            } else if (M32(M32(0x00560740u) + 4) == 3) {
                M32(M32(0x00560740u)) = 0;
                M32(M32(0x00560740u) + 4) = 0;
            }
            q = M8(0x02378c6cu) * 0x160cu + M8(0x023a3836u) * 0xcu;
            {
                int grey = M8(0x0053516cu + (M16(0x0237f4eeu + q) >> 10)) <= M8(0x0237f4f2u + q)
                           || (M8(0x0237f4f1u + q) & 0x40) != 0
                           || (M8(0x02378c74u) != 0 && M8(0x02399977u + M8(0x02378c77u) * 0x144u) == 0)
                           || f4210e0(M8(0x02378c6cu), 0x14, 0) == 0
                           || (int32_t)(M8(0x0239997eu + M8(0x02378c77u) * 0x144u) * 0x3cu) < MI32(0x02378c54u) >> 4;
                mode = M8(0x02378c75u);
                if (!grey && M8(0x02378ca2u) == 0) {
                    if (mode != 5) grey = mode == 7 || mode == 8;
                    else grey = !((int8_t)M8(0x02378c76u) < 9);
                }
                if (grey) M32(M32(0x0056073cu) + 4) = 3;
                else if (M32(M32(0x0056073cu) + 4) == 3) M32(M32(0x0056073cu) + 4) = 0;
            }
        }

        if ((uint32_t)(cur & 0x3ff) == tx && (curk == ty || ty == 0) && set == want)
            M32(M32(0x00560738u) + 4) = 3;
        else if (M32(M32(0x00560738u) + 4) == 3)
            M32(M32(0x00560738u) + 4) = 0;
    }

    p = M8(0x02378c6cu) * 0x160cu + M8(0x023a3838u) * 0x24u;
    if (M8(0x02399987u + M8(0x02378c77u) * 0x144u) == 0 || MI16(0x0237ff18u + p) == 0x7fff
        || MI16(0x0237ff1au + p) == 0x7fff)
        M32(M32(0x00560734u) + 4) = 3;
    else if (M32(M32(0x00560734u) + 4) == 3)
        M32(M32(0x00560734u) + 4) = 0;

    {
        uint32_t view = M8(0x0237f4b3u + M8(0x02378c6cu) * 0x160cu), vp;
        int32_t x, z, minx, maxx, minz, maxz, cx, cy, a, b, dx, dz;
        if (M8(0x02378c6cu) == view) return;
        if (M8(0x02399987u + M8(0x02378c77u) * 0x144u) == 0) return;
        rot = f453f90((int32_t)view);
        p = M8(0x02378c6cu) * 0x160cu + M8(0x023a3838u) * 0x24u;
        if (MI16(0x0237ff18u + p) == 0x7fff && MI16(0x0237ff1au + p) == 0x7fff) return;
        if (M8(0x0237ff1cu + p) == 0) return;
        z = MI16(0x0237ff1au + p);
        x = MI16(0x0237ff18u + p);
        cx = MI32(0x0051c148u + g) + MI32(0x0051c118u + g) + s * 0x10 + 1 + left;
        cy = MI32(0x0051c160u + g) + MI32(0x0051c130u + g) + s * 0x10 + 1 + (MI32(0x0051a638u) - MI32(0x0051c0e8u + g));
        vp = view * 0x160cu;
        minx = MI16(0x0237f47cu + vp);
        maxx = MI16(0x0237f47eu + vp);
        minz = MI16(0x0237f480u + vp);
        maxz = MI16(0x0237f482u + vp);
        dz = (z - ((maxz + minz) >> 1)) * s >> 8;
        dx = (x - ((maxx + minx) >> 1)) * s >> 8;
        a = 0;
        b = 0;
        if (minx <= x && x <= maxx && minz <= z && z <= maxz) {
            uint32_t off;
            switch (M8(0x0237f486u + vp)) {
            case 0: a = -dz; b = dx; break;
            case 1: a = -dx; b = -dz; break;
            case 3: a = dx; b = dz; break;
            case 2: a = dz; b = -dx; break;
            }
            switch (rot) {
            case 0: cx += b; cy += a; break;
            case 1: cx -= a; cy += b; break;
            case 2: cx -= b; cy -= a; break;
            case 3: cx += a; cy -= b; break;
            }
            f4a23b0(0xa0ffffffu);
            off = ((uint32_t)(M16(0x0237ff02u + M8(0x023a3838u) * 0x24u + M8(0x02378c6cu) * 0x160cu) >> 10) * 5 - 0xaa) * 2;
            if (M8(0x005356f8u + off) == 0) {
                f4a1f50(cx - 1, cy - 1, 3, 3);
                return;
            }
            {
                /* splash radius drawn as a filled octagon */
                float radius = (float)(int32_t)(M16(0x005356f4u + off) * s >> 8);
                for (i = 0; i < 8; i++) {
                    long double ang = (long double)i * 0.25f * 3.1415927f;
                    MF(verts + 0x08) = 300.0f;
                    M32(verts + 0x0c) = 0xffffffu;
                    MF(verts + 0x18) = 300.0f;
                    M32(verts + 0x1c) = 0xffffffu;
                    MF(verts + 0x28) = 300.0f;
                    M32(verts + 0x2c) = 0xa0ffffffu;
                    MF(verts + 0x00) = (float)(__builtin_cosl(ang) * radius + (float)cx);
                    MF(verts + 0x04) = (float)((float)cy - __builtin_sinl(ang) * radius);
                    MF(verts + 0x10) = (float)(__builtin_cosl(ang + 0.7853982f) * radius + (float)cx);
                    MF(verts + 0x14) = (float)((float)cy - __builtin_sinl(ang + 0.7853982f) * radius);
                    MF(verts + 0x20) = (float)cx;
                    MF(verts + 0x24) = (float)cy;
                    f4a1b20(verts, 3);
                }
            }
        } else {
            uint32_t dir, pic, q;
            int32_t w, h;
            switch (M8(0x0237f486u + vp)) {
            case 0: b = -dz; a = dx; break;
            case 1: a = -dz; b = -dx; break;
            case 3: a = dz; b = dx; break;
            case 2: a = -dx; b = dz; break;
            }
            dir = (uint32_t)((0x500 - f4a02d0(a, b)) >> 9) & 7;
            switch (dir) {
            case 0: a = 0; b = s * -0xf; break;
            case 1: a = s * 0xf; b = s * -0xf; break;
            case 2: a = s * 0xf; b = 0; break;
            case 3: a = s * 0xf; b = a; break;
            case 4: a = 0; b = s * 0xf; break;
            case 5: a = s * -0xf; b = s * 0xf; break;
            case 6: a = s * -0xf; b = 0; break;
            case 7: a = s * -0xf; b = a; break;
            }
            switch (rot) {
            case 0: cx += a; cy += b; break;
            case 1: cx -= b; cy += a; break;
            case 2: cx -= a; cy -= b; break;
            case 3: cx += b; cy -= a; break;
            }
            pic = ((dir + rot * 2) & 7) + 0xb2;
            f4a23b0(0xa0ffffffu);
            f4a2500(M32(0x021920e8u + M32(r + 0x4d8) * 4));
            q = r + pic * 0x14;
            w = MI32(q + 0xc) - MI32(q + 4);
            h = MI32(q + 0x10) - MI32(q + 8);
            f4a1e40(MI32(q + 4), MI32(q + 8), cx - (w >> 1), cy - (h >> 1), w, h);
        }
    }
}

/* 0x4580b0  Ghidra FUN_004580b0  reference: functions/0x4580b0.c */
/* model preview of the hovered item: (re)load when the item changes (the loader differs per tab) */
static void preview_load(uint32_t item, void (*load)(uint32_t)) {
    if (M32(0x0051a80cu) != item) {
        if (M32(M32(0x02192014u) + 0x18) != 0) f49ec50(M32(M32(0x02192014u) + 0x18));
        load(item);
    }
}
static void load_c970(uint32_t i) { f44c970((int32_t)i); }
static void load_cb60(uint32_t i) { f44cb60((int32_t)i); }

void f4580b0(void) {
    uint32_t g, i = 0, count, rec, item = 0, buf = 0x026ff600u, c, node = 0;
    int32_t x, y, state;
    int8_t tab = (int8_t)M8(0x023a383fu);
    f438f80();
    g = M32(0x02191e74u) * 4;
    x = MI32(0x0051bfc8u + g);
    y = MI32(0x0051bfe0u + g);
    if (tab != 0xc && tab != 0xb && tab != 0xf && tab != 0x14 && tab != 0x10) return;
    count = M8(0x023a383au);
    if (count == 0) return;
    for (;;) {
        uint32_t st = M32(M32(0x00560774u + i * 4) + 4) & 0xff;
        if (st == 1 || st == 2) break;
        if (++i >= count) return;
    }
    rec = M32(0x00560774u + i * 4);
    f459cc0(MI32(0x0051c8f8u + g) + x, MI32(0x0051c910u + g) + y, MI32(0x0051c928u + g), MI32(0x0051c940u + g));
    f4a23b0(0x80000000u);
    f4a1f50(MI32(0x0051c958u + g) + x, MI32(0x0051c970u + g) + y, MI32(0x0051c988u + g), MI32(0x0051c9a0u + g));
    f45a040(MI32(0x0051c958u + g) + x, MI32(0x0051c970u + g) + y, MI32(0x0051c988u + g), MI32(0x0051c9a0u + g));
    f4a2430(M32(0x021e7134u));
    f4a2550(3);
    f482760((int8_t)M8(0x0239bd80u + i), 0);
    f4a1f00(x, MI32(0x0051c9b8u + g) + y, tab == 0x14 ? M32(0x00535a8cu) : 0x02378cc0u);
    state = tab;
    c = (uint32_t)((int8_t)M8(0x0239bd80u + M32(rec + 0x2c)) + (int16_t)M16(0x0239bda0u + (uint32_t)state * 2));
    item = M8(0x0052aac2u + (uint32_t)((int32_t)(int16_t)M16(0x0052afbau + c * 2) * 4));
#define TXT_AT(xx, yy) f4a1f00(MI32((xx) + g) + x, MI32((yy) + g) + y, buf)
#define COST_LINE(cost) do { f4a2430(M32(0x021e7130u)); f4a2550(1); \
        lib_sprintf_arena(buf, 0x00529c28u, M32(0x00535c4cu), (int32_t)(cost), M32(0x00535a00u)); \
        TXT_AT(0x0051c9d0u, 0x0051ca00u); } while (0)
#define COUNT_LINE(n) do { f4a2550(2); lib_sprintf_arena(buf, 0x00529c20u, M32(0x00535c50u), (int32_t)(n)); \
        TXT_AT(0x0051c9e8u, 0x0051ca00u); } while (0)
#define DESCRIPTION() do { f4a2430(M32(0x021e7138u)); \
        rec = M32(0x00560774u + i * 4); \
        M8(0x0239bd71u) = M8(rec + 0x2c); \
        f482760((int8_t)M8(0x0239bd80u + M32(rec + 0x2c)), 1); \
        f4a23b0(0xffffffffu); \
        f458ae0(0x02378cc0u, MI32(0x0051ca18u + g) + x, MI32(0x0051ca30u + g) + y, MI32(0x0051ca48u + g), \
                M32(0x0051ca60u + g), MI32(0x0051ca78u + g), MI32(0x0051ca90u + g)); } while (0)
    switch (state) {
    case 0xb: {
        uint32_t n, have = 0, pb;
        COST_LINE((int16_t)M16(0x00534f88u + item * 2));
        pb = M32(0x02378c6cu) * 0x160cu;
        n = M8(0x0237f493u + pb);
        while (n != 0xff) {
            uint32_t wr = pb + n * 0x24;
            if ((uint32_t)(M16(0x0237ff02u + wr) >> 10) == item) have++;
            n = M8(0x0237ff01u + wr);
        }
        COUNT_LINE(have);
        DESCRIPTION();
        preview_load(item, f44c7f0);
        node = M32(M32(0x02192014u) + 0x18);
        if (node != 0) MF(node + 0x30) = (float)((double)MF(0x0053be6cu) + (double)MF(node + 0x30));
        break;
    }
    case 0xc: {
        uint8_t have;
        COST_LINE((int16_t)M16(0x00534f88u + item * 2));
        have = M8(0x0237f4b6u + ((uint32_t)M8(0x00536520u + item) + M32(0x02378c6cu) * 0xb06u) * 2);
        COUNT_LINE(have);
        DESCRIPTION();
        preview_load(item, f44c710);
        node = M32(M32(0x02192014u) + 0x18);
        if (node != 0) {
            MF(node + 0x30) = (float)((double)MF(0x0053be6cu) + (double)MF(node + 0x30));
            if (item == 0x19) {
                uint32_t sub = M32(M32(node + 0x18) + 0x18);
                MF(sub + 0x40) = (float)((double)MF(sub + 0x40) - (double)MF(0x0053be6cu) * (double)1.86f);
            }
        }
        break;
    }
    case 0xf:
        if (item != 0) COST_LINE((int16_t)M16(0x00534f88u + item * 2));
        DESCRIPTION();
        preview_load(item, load_c970);
        node = M32(M32(0x02192014u) + 0x18);
        if (node != 0 && M32(0x0051a80cu) != 0) {
            uint32_t a = M32(node + 0x18), b = M32(a + 0x10), d = M32(b + 0x10);
            MF(a + 0x30) = (float)((double)MF(a + 0x30) - (double)MF(0x0053be6cu));
            MF(b + 0x30) = (float)((double)MF(b + 0x30) - (double)MF(0x0053be6cu) * (double)1.100000023841858f);
            MF(d + 0x30) = (float)((double)MF(d + 0x30) - (double)MF(0x0053be6cu) * (double)1.2000000476837158f);
        }
        break;
    case 0x10:
        COST_LINE((int16_t)M16(0x00534f88u + item * 2));
        DESCRIPTION();
        preview_load(item, load_cb60);
        node = M32(M32(0x02192014u) + 0x18);
        if (node != 0) MF(node + 0x30) = (float)((double)MF(0x0053be6cu) + (double)MF(node + 0x30));
        break;
    case 0x14:
        COST_LINE(1000);
        DESCRIPTION();
        preview_load(item, f44cdd0);
        node = M32(M32(0x02192014u) + 0x18);
        if (node != 0) MF(node + 0x30) = (float)((double)MF(0x0053be6cu) + (double)MF(node + 0x30));
        break;
    default:
        goto warning;
    }
    f44ce60();
warning:
#undef TXT_AT
#undef COST_LINE
#undef COUNT_LINE
#undef DESCRIPTION
    if (M32(0x00560800u + i * 4) == 1) {
        f4a2430(M32(0x021e7134u));
        f4a2550(3);
        f4a23b0(0xffff0000u);
        f4a1f00(MI32(0x0051ce80u + g), MI32(0x0051ce98u + g), M32(0x00535df8u));
        f4a1f00(MI32(0x0051ce80u + g), MI32(0x0051ceb0u + g), M32(0x00535f9cu));
    }
}

/* 0x458ae0  Ghidra FUN_00458ae0  reference: functions/0x458ae0.c
   Added by hand: the skeleton generator did not emit this function. Word-wrapped text with "@x" colour codes,
   read from objdump 0x458ae0..0x458d6f. param_5 is not used.
   ORIGINAL BUG: a space where a word starts (a leading or doubled space, or a word of only colour codes) is never
   passed, so the loop does not end. */
void f458ae0(uint32_t param_1, int32_t param_2, int32_t param_3, int32_t param_4, uint32_t param_5,
             int32_t param_6, int32_t param_7) {
    uint32_t text = param_1, word = 0x026ffe00u, colour = f4a23c0();
    int32_t x = param_2, y = param_3, n, w;
    (void)param_5;
    f4a2550(1);
    while (M8(text) != 0) {
        uint8_t c = M8(text);
        n = 0;
        if (c != ' ') {
            do {
                if (c == 0) break;
                if (c == '@') {
                    c = M8(text + 1);
                    text += 2;
                    switch (c) {
                    case '@': f4a23b0(colour); break;
                    case 'B': f4a23b0(0xff6eaafau); break;
                    case 'G': f4a23b0(0xff24e105u); break;
                    case 'R': f4a23b0(0xffec361eu); break;
                    case 'S': f4a23b0(0xff000000u); break;
                    case 'W': f4a23b0(0xfff5f5ffu); break;
                    case 'Y': f4a23b0(0xfff3e115u); break;
                    case 'V': {
                        uint32_t src = 0x02399d41u + (uint32_t)((int32_t)(int8_t)M8(0x02399d40u) * 16), i;
                        /* 16 bytes of the version string; the next byte read is the 'V' itself again */
                        for (i = 0; i < 16; i++) M8(word + i) = M8(src + i);
                        n = 16;
                        text--;
                        break;
                    }
                    case 'n':
                        if (n != 0) {
                            M8(word + n) = 0;
                            w = f4a25d0(word);
                            if (w + x > param_4 + param_2) { y += param_6; x = param_2; }
                            f4a1f00(x, y, word);
                            n = 0;
                        }
                        y += param_6;
                        x = param_2;
                        break;
                    default: break;
                    }
                } else {
                    M8(word + n) = c;
                    n++;
                    text++;
                }
                c = M8(text);
            } while (c != ' ');
            if (n != 0) {
                uint32_t old;
                M8(word + n) = 0;
                w = f4a25d0(word);
                if (w + x > param_4 + param_2) { y += param_6; x = param_2; }
                old = f4a23c0();
                f4a23b0(0xc4000000u);
                f4a1f00(x + 2, y + 2, word);
                f4a23b0(old);
                f4a1f00(x, y, word);
                x += f4a25d0(word);
                if (M8(text) == 0) return;
                text++;
                x += param_7;
            }
        }
    }
}

/* compass needle: two triangles from the direction `ang`, radii a (inner), b and c (tips) */
static void needle(float ang, long double first_cos, float a, float b, float c, int32_t cx, int32_t cy) {
    uint32_t v = 0x026ffc00u;
    long double co = first_cos, sn = __builtin_sinl((long double)ang);
    long double ax = a * co + cx, ay = cy - a * sn, bx = co * b + cx, by = cy - sn * b;
    int i;
    for (i = 8; i < 36; i += 12) MF(v + i) = 300.0f;
    MF(v + 0) = (float)ax; MF(v + 4) = (float)ay;
    MF(v + 12) = (float)bx; MF(v + 16) = (float)by;
    MF(v + 24) = (float)(__builtin_cosl((long double)ang + 0.15f) * c + cx);
    MF(v + 28) = (float)(cy - __builtin_sinl((long double)ang + 0.15f) * c);
    f4a1b10(v, 3);
    MF(v + 0) = (float)(__builtin_cosl((long double)ang - 0.15f) * c + cx);
    MF(v + 4) = (float)(cy - __builtin_sinl((long double)ang - 0.15f) * c);
    MF(v + 12) = (float)bx; MF(v + 16) = (float)by;
    MF(v + 24) = (float)ax; MF(v + 28) = (float)ay;
    f4a1b10(v, 3);
}

/* direction (radians, relative to the camera heading) of the point (-x, y) seen from the compass */
static float needle_angle(long double dy, long double dx, long double *extended) {
    long double a = (long double)3.1415927f - __builtin_atan2l(dy, dx)
                    - (long double)MF(M32(0x02192068u) + 0x40);
    *extended = a;
    return (float)a;
}

/* 0x458d70  Ghidra FUN_00458d70  reference: functions/0x458d70.c
   The compass: an arrow for each visible opponent, needles for the aim and the wind, the fuse count
   and the four direction letters. */
void f458d70(void) {
    uint32_t g, r, buf = 0x026ff500u, pl, old, t;
    float ra, rb, rc, rarrow, rletter;
    int32_t cx, cy, i, small;
    f438f80();
    if (screen_entry() == 0x280) {
        r = 0x0051f700u; ra = 29.0f; rb = 39.0f; rc = 44.0f; rarrow = 60.0f; rletter = 60.0f;
    } else {
        r = 0x005205b0u; ra = 48.0f; rb = 63.0f; rc = 70.0f; rarrow = 90.0f; rletter = 96.0f;
    }
    g = M32(0x02191e74u) * 4;
    cx = MI32(0x0051c268u + g);
    cy = MI32(0x0051c280u + g);
    f4a2500(M32(0x021920e8u + M32(r + 0xdc) * 4));
    f4a23b0(0xffffffffu);
    {
        int32_t h = MI32(r + 0xec) - MI32(r + 0xe4), w = MI32(r + 0xe8) - MI32(r + 0xe0);
        f4a1e40(MI32(r + 0xe0), MI32(r + 0xe4), cx - (w >> 1), cy - (h >> 1), w, h);
    }
    f4a2500(M32(0x021920f4u));

    for (i = 0, pl = 0x0237f47eu; pl < 0x02384caeu; pl += 0x160c, i++) {
        int32_t skip = M8(0x0239b377u) == 0x10 ? MI32(0x02191ee0u) : (int32_t)M8(0x02378c6cu);
        int32_t mx = (MI16(pl - 2) + MI16(pl)) >> 1, mz = (MI16(pl + 4) + MI16(pl + 2)) >> 1;
        int32_t dx, dz, x, y, w, h;
        uint32_t own, rect;
        float ang;
        uint8_t screen, mode;
        if (i == skip || f4210e0(i, 0x1d, 0) == 0) continue;
        mode = M8(0x02378c75u);
        if (!((mode != 7 && mode != 8) || M8(0x02378ca2u) != 0 || M8(pl + 0x17) != 0)) continue;
        screen = M8(0x0239b377u);
        if (screen == 6) {
            uint32_t q = M8(0x023a3838u) * 0x24u + M8(0x02378c6cu) * 0x160cu;
            dx = MI16(0x0237ff00u + q + 0xc) - mx;
            dz = MI16(0x0237ff00u + q + 0x10) - mz;
        } else if (screen == 4) {
            uint32_t c = M8(0x02378c6cu) * 0x160cu;
            int32_t wx = (int8_t)M8(0x0237f478u + c) * 0x400, wz = (int8_t)M8(0x0237f479u + c) * -0x400;
            uint32_t hh = M16(0x0237ff02u + M8(0x023a3838u) * 0x24u + c);
            int32_t u = hh & 0x1f, v = hh >> 5 & 0x1f;
            switch (M8(0x0237f486u + c)) {
            case 0: wx += u * 0x100; wz += v * -0x100; break;
            case 1: wx += v * -0x100; wz += u * -0x100; break;
            case 2: wx += u * -0x100; wz += v * 0x100; break;
            case 3: wx += v * 0x100; wz += u * 0x100; break;
            }
            dx = wx - mx;
            dz = wz - mz;
        } else {
            uint32_t c = (screen == 0x10 ? M32(0x02191ee0u) : M8(0x02378c6cu)) * 0x160cu;
            dx = ((MI16(0x0237f47eu + c) + MI16(0x0237f47cu + c)) >> 1) - mx;
            dz = ((MI16(0x0237f482u + c) + MI16(0x0237f480u + c)) >> 1) - mz;
        }
        ang = (float)(__builtin_atan2l((long double)dz, (long double)dx)
                      - (long double)MF(M32(0x02192068u) + 0x40));
        f4a23b0(M32(0x0051a48cu + (uint32_t)M8(0x02399948u + (uint32_t)((int8_t)M8(0x02378c77u) * 0x144 + i)) * 20));
        own = M8(0x02380a1cu + M8(0x02378c6cu) * 0x160cu);
        rect = r + (M8(pl + 0x159e) == own ? 0xd74u : 0xf4u);
        w = MI32(rect + 8) - MI32(rect);
        h = MI32(rect + 12) - MI32(rect + 4);
        y = cy - (int32_t)(__builtin_sinl((long double)ang) * rarrow) - (h >> 1);
        x = (int32_t)(__builtin_cosl((long double)ang) * rarrow) - (w >> 1) + cx;
        f4a1e40(MI32(rect), MI32(rect + 4), x, y, w, h);
    }

    if (MI32(0x0051bfb8u) < 0 && M8(0x02399970u + (uint32_t)((int8_t)M8(0x02378c77u) * 0x144)) != 0) {
        long double ext;
        float ang;
        uint32_t q = M8(0x02378c6cu) * 0x160cu + M8(0x023a3838u) * 0x24u;
        if (M8(0x0239b377u) == 4 && (MI16(0x0237ff18u + q) != 0x7fff || MI16(0x0237ff1au + q) != 0x7fff)) {
            f4a23b0(0xc83db5f2u);
            q = M8(0x02378c6cu) * 0x160cu + M8(0x023a3838u) * 0x24u;
            ang = needle_angle((long double)MI16(0x0237ff20u + q), (long double)-MI16(0x0237ff1eu + q), &ext);
            needle(ang, __builtin_cosl(ext), ra, rb, rc, cx, cy);
        }
        f4a23b0(0xc8e73d3du);
        t = (uint32_t)(MI32(0x02378c54u) >> 5) & 0xff;
        ang = needle_angle((long double)MI32(0x02384c64u + t * 8) + (long double)MI32(0x0239986cu),
                           (long double)MI32(0x02399868u) - (long double)MI32(0x02384c60u + t * 8), &ext);
        needle(ang, __builtin_cosl(ext), ra, rb, rc, cx, cy);
    }

    f4a2510(0, 0, 0x280, 0x1e0, M32(0x0051a830u), M32(0x0051a82cu));
    f4a2590(0x45800000u, 0x45800000u, 0x3f800000u);
    {
        long double f = (long double)(float)MI32(0x0051a634u);
        uint32_t cam = M32(0x02192068u);
        f = (float)(MI32(0x0051a634u)) < 1024.0f ? f * 1.3f : f * 0.8f;
        MF(cam + 0xc0) = (float)(f * 248.125f * (1.0f / 4096.0f));
        MF(cam + 0xc4) = (float)(f * -170.625f * (1.0f / 4096.0f));
        MF(cam + 200) = (float)f;
    }
    M32(M32(0x02191eb8u) + 8) |= 1;
    M32(M32(0x02191ec8u) + 8) &= 0xfffffffeu;
    M32(M32(0x02191eccu) + 8) &= 0xfffffffeu;
    f4a2490(0xff464646u);
    old = f4a1e00(M32(0x02192008u));
    f4a1d10();
    if (MI32(0x0051bfb8u) < 0) f4a1ee0(0);
    f4a1f60();
    f4a1e00(old);
    f4a2590(M32(0x0051a824u), M32(0x0051a824u), 0x3f800000u);
    M32(M32(0x02191ec8u) + 8) |= 1;
    f4a2510(0, 0, MI32(0x0051a634u), MI32(0x0051a638u), M32(0x0051a830u), M32(0x0051a82cu));

    small = screen_entry() == 0x280;
    f4a2500(M32(0x021920e8u + M32(r + 0x564) * 4));
    f4a23b0(0xffffffffu);
    if (MI32(0x0051bfb8u) < 0) {
        int32_t h = MI32(r + 0x574) - MI32(r + 0x56c), w = MI32(r + 0x570) - MI32(r + 0x568);
        f4a1e40(MI32(r + 0x568), MI32(r + 0x56c), cx - (w >> 1), cy - (h >> 1), w, h);
        lib_sprintf_arena(buf, 0x005299a0u,
                          (uint32_t)M8(0x02399970u + (uint32_t)((int8_t)M8(0x02378c77u) * 0x144)));
        f4a2550(3);
        f4a1f00(small + cx, cy - 0xb, buf);
    }
    f4a23b0(0xffffffffu);
    {
        float ang = -MF(M32(0x02192068u) + 0x40);
        static const struct { uint32_t text; float turn; } dir[4] = {
            { 0x00535c40u, 0.0f }, { 0x00535c3cu, 1.5707964f },
            { 0x00535c48u, 3.1415927f }, { 0x00535c44u, 4.712389f } };
        f4a2550(3);
        for (i = 0; i < 4; i++) {
            long double a = (long double)ang + dir[i].turn;
            uint32_t text = M32(dir[i].text);
            int32_t y = (int32_t)((float)cy - __builtin_sinl(a) * rletter - 11.0f);
            int32_t x = (int32_t)(__builtin_cosl(a) * rletter + (float)cx);
            f4a1f00(x, y, text);
        }
    }
}

/* 0x4598c0  Ghidra FUN_004598c0  reference: functions/0x4598c0.c */
void f4598c0(void) {
    uint32_t r, verts = 0x026ffc00u;
    double a, b, c, d, e;
    float cx, cy;
    int32_t i, p;
    f438f80();
    if (screen_entry() == 0x280) {
        r = 0x0051f700u;
        a = 48.0; b = 26.0; c = 19.0; d = 60.0; e = 0.4000000059604645f;
    } else {
        r = 0x005205b0u;
        a = 70.0; b = 30.0; c = 20.0; d = 90.0; e = 0.550000011920929f;
    }
    cx = (float)MI32(0x0051c268u + M32(0x02191e74u) * 4);
    cy = (float)MI32(0x0051c280u + M32(0x02191e74u) * 4);
    f4a23b0(0xffffffffu);
    f4a2500(M32(0x021920f4u));
    /* an arrow for every other player who has the item 0x1d: pointing from my castle towards theirs */
    for (p = 0; p < 4; p++) {
        uint32_t pb, mb, col;
        int32_t dy, dx, x, y, w, h, c_u, c_v;
        float ang, x0, y0, x1, y1;
        double cs, sn;
        if (p == MI32(0x02378c6cu) || f4210e0(p, 0x1d, 0) == 0) continue;
        pb = (uint32_t)p * 0x160cu;
        mb = M32(0x02378c6cu) * 0x160cu;
        dy = (((int16_t)M16(0x0237f482u + mb) + (int16_t)M16(0x0237f480u + mb)) >> 1)
             - (((int16_t)M16(0x0237f482u + pb) + (int16_t)M16(0x0237f480u + pb)) >> 1);
        dx = (((int16_t)M16(0x0237f47eu + mb) + (int16_t)M16(0x0237f47cu + mb)) >> 1)
             - (((int16_t)M16(0x0237f47eu + pb) + (int16_t)M16(0x0237f47cu + pb)) >> 1);
        col = M32(0x0051a48cu + (uint32_t)M8(0x02399948u + (uint32_t)((int8_t)M8(0x02378c77u) * 0x144 + p)) * 20);
        ang = (float)(atan2((double)dy, (double)dx) + (double)3.1415927410125732f
                      + (double)M8(0x0237f486u + mb) * (double)1.5707963705062866f);
        f4a23b0((col & 0xffffffu) | 0x80000000u);
        cs = cos((double)ang);
        sn = sin((double)ang);
        x0 = (float)(a * cs + cx);
        y0 = (float)(cy - a * sn);
        x1 = (float)(cs * b + cx);
        y1 = (float)(cy - sn * b);
        MF(verts) = x0; MF(verts + 4) = y0; MF(verts + 8) = 300.0f;
        MF(verts + 12) = x1; MF(verts + 16) = y1; MF(verts + 20) = 300.0f;
        MF(verts + 24) = (float)(cos((double)ang + e) * c + cx);
        MF(verts + 28) = (float)(cy - sin((double)ang + e) * c);
        MF(verts + 32) = 300.0f;
        f4a1b10(verts, 3);
        MF(verts) = (float)(cos((double)ang - e) * c + cx);
        MF(verts + 4) = (float)(cy - sin((double)ang - e) * c);
        MF(verts + 8) = 300.0f;
        MF(verts + 12) = x1; MF(verts + 16) = y1; MF(verts + 20) = 300.0f;
        MF(verts + 24) = x0; MF(verts + 28) = y0; MF(verts + 32) = 300.0f;
        f4a1b10(verts, 3);
        f4a23b0(M32(0x0051a48cu + (uint32_t)M8(0x02399948u + (uint32_t)((int8_t)M8(0x02378c77u) * 0x144 + p)) * 20));
        /* team icon: the picture at +0xd74 for a team-mate, +0xf4 for an enemy */
        c_u = M8(0x02380a1cu + pb) != M8(0x02380a1cu + M32(0x02378c6cu) * 0x160cu) ? 0xf4 : 0xd74;
        w = MI32(r + c_u + 8) - MI32(r + c_u);       /* rect: left, top, right, bottom */
        h = MI32(r + c_u + 12) - MI32(r + c_u + 4);
        y = (int32_t)MI32(0x0051c280u + M32(0x02191e74u) * 4) - (int32_t)(int64_t)(sn * d) - (h >> 1);
        x = (int32_t)(int64_t)(cs * d) - (w >> 1) + (int32_t)cx;
        f4a1e40(MI32(r + c_u), MI32(r + c_u + 4), x, y, w, h);
    }
}

/* 0x459cc0  Ghidra FUN_00459cc0  reference: functions/0x459cc0.c */
void f459cc0(int32_t param_1, int32_t param_2, int32_t param_3, int32_t param_4) {
    uint32_t p = sel_block();
#define PB(o) MI32(p + (o))
    int32_t iVar1 = param_2;
    int32_t iVar2, iVar3, iVar4, iVar5;
    f438f80();
    f4a2500(M32(0x21920e8u + 4u * (uint32_t)PB(0x30c)));
    int32_t iStack_4 = 6;
    if (6 < param_4 - 6) {
        do {
            iVar3 = (param_4 - 6) - iStack_4;
            param_2 = PB(0x31c) - PB(0x314);
            if (iVar3 < PB(0x31c) - PB(0x314)) param_2 = iVar3;
            iVar3 = 6;
            if (6 < param_3 - 6) {
                iVar5 = PB(0x310);
                iVar2 = PB(0x318) - iVar5;
                do {
                    iVar4 = (param_3 - 6) - iVar3;
                    if (iVar4 < iVar2) iVar2 = iVar4;
                    f4a1e40(iVar5, PB(0x314), iVar3 + param_1, iStack_4 + iVar1, iVar2, param_2);
                    iVar5 = PB(0x310);
                    iVar2 = PB(0x318) - iVar5;
                    iVar3 += iVar2;
                } while (iVar3 < param_3 - 6);
            }
            iStack_4 += PB(0x31c) - PB(0x314);
        } while (iStack_4 < param_4 - 6);
    }
    iVar5 = (PB(0x338) - PB(0x340)) + param_3;
    iVar3 = (PB(0x350) - PB(0x358)) + param_4;
    iVar2 = PB(0x32c) - PB(0x324);
    if (iVar2 < iVar5) {
        iVar4 = PB(0x374);
        param_2 = PB(0x37c) - iVar4;
        do {
            if (iVar5 - iVar2 < param_2) param_2 = iVar5 - iVar2;
            f4a1e40(iVar4, PB(0x378), iVar2 + param_1, iVar1, param_2, PB(0x380) - PB(0x378));
            iVar4 = PB(0x38c);
            f4a1e40(PB(0x388), iVar4, iVar2 + param_1, (iVar4 - PB(0x394)) + iVar1 + param_4,
                    param_2, PB(0x394) - iVar4);
            iVar4 = PB(0x374);
            param_2 = PB(0x37c) - iVar4;
            iVar2 += param_2;
        } while (iVar2 < iVar5);
    }
    iVar5 = PB(0x330) - PB(0x328);
    if (iVar5 < iVar3) {
        iVar2 = PB(0x3a0);
        param_2 = PB(0x3a8) - iVar2;
        do {
            if (iVar3 - iVar5 < param_2) param_2 = iVar3 - iVar5;
            f4a1e40(PB(0x39c), iVar2, param_1, iVar5 + iVar1, PB(0x3a4) - PB(0x39c), param_2);
            iVar2 = PB(0x3b0);
            f4a1e40(iVar2, PB(0x3b4), (iVar2 - PB(0x3b8)) + param_1 + param_3, iVar5 + iVar1,
                    PB(0x3b8) - iVar2, param_2);
            iVar2 = PB(0x3a0);
            param_2 = PB(0x3a8) - iVar2;
            iVar5 += param_2;
        } while (iVar5 < iVar3);
    }
    f4a1e40(PB(0x324), PB(0x328), param_1, iVar1, PB(0x32c) - PB(0x324), PB(0x330) - PB(0x328));
    iVar3 = PB(0x338);
    f4a1e40(iVar3, PB(0x33c), (iVar3 - PB(0x340)) + param_1 + param_3, iVar1,
            PB(0x340) - iVar3, PB(0x344) - PB(0x33c));
    iVar3 = PB(0x350);
    f4a1e40(PB(0x34c), iVar3, param_1, (iVar3 - PB(0x358)) + iVar1 + param_4,
            PB(0x354) - PB(0x34c), PB(0x358) - iVar3);
    iVar3 = PB(0x364);
    iVar5 = PB(0x360);
    f4a1e40(iVar5, iVar3, (iVar5 - PB(0x368)) + param_1 + param_3,
            (iVar3 - PB(0x36c)) + iVar1 + param_4, PB(0x368) - iVar5, PB(0x36c) - iVar3);
#undef PB
}

/* 0x45a040  Ghidra FUN_0045a040  reference: functions/0x45a040.c */
void f45a040(int32_t param_1, int32_t param_2, int32_t param_3, int32_t param_4) {
    uint32_t s = sel_block();
    f438f80();
    f4a2500(M32(0x21920e8u + 4u * (uint32_t)MI32(s + 0x3c0)));
    f4a1e40(MI32(s + 0x3c4), MI32(s + 0x3c8), param_1, param_2,
            MI32(s + 0x3cc) - MI32(s + 0x3c4), MI32(s + 0x3d0) - MI32(s + 0x3c8));
    int32_t iVar1 = MI32(s + 0x3d8);
    f4a1e40(iVar1, MI32(s + 0x3dc), (iVar1 - MI32(s + 0x3e0)) + param_1 + param_3, param_2,
            MI32(s + 0x3e0) - iVar1, MI32(s + 0x3e4) - MI32(s + 0x3dc));
    iVar1 = MI32(s + 0x3f0);
    f4a1e40(MI32(s + 0x3ec), iVar1, param_1, (iVar1 - MI32(s + 0x3f8)) + param_2 + param_4,
            MI32(s + 0x3f4) - MI32(s + 0x3ec), MI32(s + 0x3f8) - iVar1);
    iVar1 = MI32(s + 0x404);
    f4a1e40(MI32(s + 0x400), iVar1,
            (MI32(s + 0x400) - MI32(s + 0x408)) + param_1 + param_3,
            (iVar1 - MI32(s + 0x40c)) + param_2 + param_4,
            MI32(s + 0x408) - MI32(s + 0x400), MI32(s + 0x40c) - iVar1);
    f4a25c0(MI32(s + 0x414), MI32(s + 0x418),
            (MI32(s + 0x3cc) - MI32(s + 0x3c4)) + param_1, param_2,
            MI32(s + 0x41c) - MI32(s + 0x414), MI32(s + 0x420) - MI32(s + 0x418),
            ((MI32(s + 0x3c4) - MI32(s + 0x3cc)) - MI32(s + 0x3e0)) + MI32(s + 0x3d8) + param_3,
            MI32(s + 0x420) - MI32(s + 0x418));
    f4a25c0(MI32(s + 0x414), MI32(s + 0x418),
            (MI32(s + 0x3cc) - MI32(s + 0x3c4)) + param_1,
            (MI32(s + 0x418) - MI32(s + 0x420)) + param_2 + param_4,
            MI32(s + 0x41c) - MI32(s + 0x414), MI32(s + 0x420) - MI32(s + 0x418),
            ((MI32(s + 0x3c4) - MI32(s + 0x3cc)) - MI32(s + 0x3e0)) + MI32(s + 0x3d8) + param_3,
            MI32(s + 0x420) - MI32(s + 0x418));
    f4a25c0(MI32(s + 0x428), MI32(s + 0x42c), param_1,
            (MI32(s + 0x3d0) - MI32(s + 0x3c8)) + param_2,
            MI32(s + 0x430) - MI32(s + 0x428), MI32(s + 0x434) - MI32(s + 0x42c),
            MI32(s + 0x430) - MI32(s + 0x428),
            ((MI32(s + 0x3c8) - MI32(s + 0x3f8)) - MI32(s + 0x3d0)) + param_4 + MI32(s + 0x3f0));
    iVar1 = MI32(s + 0x430) - MI32(s + 0x428);
    f4a25c0(MI32(s + 0x428), MI32(s + 0x42c),
            (MI32(s + 0x3d8) - MI32(s + 0x3e0)) + param_1 + param_3,
            (MI32(s + 0x3d0) - MI32(s + 0x3c8)) + param_2, iVar1,
            MI32(s + 0x434) - MI32(s + 0x42c), iVar1,
            ((MI32(s + 0x3c8) - MI32(s + 0x3f8)) - MI32(s + 0x3d0)) + param_4 + MI32(s + 0x3f0));
}

/* 0x45a330  Ghidra FUN_0045a330  reference: functions/0x45a330.c */
void f45a330(void) {
    return; /* Ghidra: empty procedure */
}

/* 0x45a340  Ghidra FUN_0045a340  reference: functions/0x45a340.c */
void f45a340(void) {
    int32_t wide, narrow, amp, ms, me = MI32(0x02378c6cu), mb = me * 0x160c, i, state, time_s;
    int8_t page = (int8_t)M8(0x02378c75u), sel = (int8_t)M8(0x02378c76u), p77 = (int8_t)M8(0x02378c77u);
    int8_t mode = (int8_t)M8(0x02378ca2u);
    uint32_t prow = (uint32_t)(p77 * 0x144), flag[10];
    if (screen_entry() == 0x280) { wide = 0x81; narrow = 0xf; amp = 0x7a; }
    else { wide = 0xd0; narrow = 0x1a; amp = 0xb6; }
    ms = (int32_t)(int64_t)((double)MF(0x0053be6cu) * (double)1000.0f);
    /* ten buttons; a flag of 1 greys the button out */
    flag[0] = 0;
    flag[1] = !(M8(0x0237f4cau + mb) != 0 && M8(0x0237f4a7u + mb) == 0) || page == 6;
    flag[2] = page == 6;
    flag[3] = M8(0x0237f4d0u + mb) == 0
              || (int16_t)M16(0x0237f4a2u + mb) < (int16_t)f4185a0(me);
    flag[4] = M8(0x0237f4ceu + mb) == 0 || M8(0x0237f4b1u + mb) != 0
              || M32(0x02399934u + prow + (uint32_t)me * 4) == M32(0x0237f42cu + mb);
    time_s = MI32(0x02378c54u) >> 4;
    flag[5] = M8(0x0237f4c4u + mb) == 0 || (int32_t)M8(0x0239997eu + prow) * 60 < time_s || page == 5 || sel > 8
              || (mode < 1 && (page == 7 || page == 8));
    flag[6] = !((M8(0x02378c74u) == 0 || M8(0x02399977u + prow) != 0)
                && M32(0x0239994cu + prow + (uint32_t)me * 4) != 0
                && (uint32_t)M8(0x0237f496u + mb) + (uint32_t)M8(0x0237f495u + mb) < (uint32_t)M8(0x0237f497u + mb)
                && time_s <= (int32_t)M8(0x0239997du + prow) * 60);
    flag[7] = (M8(0x02378c74u) != 0 && M8(0x02399977u + prow) == 0)
              || M32(0x023999b4u + prow + (uint32_t)me * 4) == 0 || (int32_t)M8(0x0239997du + prow) * 60 < time_s;
    flag[8] = M8(0x0239b377u) == 4 || M8(0x0239b377u) == 6 || M8(0x0237f495u + mb) == 0;
    if (M8(0x0239b377u) == 2) flag[9] = 1;
    else if (mode == 0 && ((page == 5 && sel > 8) || page == 7 || page == 8)) flag[9] = 1;
    else flag[9] = 0;
    MI32(0x005608c8u) = 0;
    for (i = 1; i < 10; i++) M32(0x005608c8u + (uint32_t)i * 4) = flag[i];
    for (i = 0; i < 10; i++) {
        uint32_t rec = M32(0x005607d8u + (uint32_t)i * 4);
        if (M32(0x005608c8u + (uint32_t)i * 4) == 0) {
            if (M32(rec + 4) == 3) M32(rec + 4) = 0;
        } else {
            M32(rec + 4) = 3;
        }
    }
    state = MI32(0x021e7160u);
    if ((state == 0 || state == 2) && (M8(0x02219b0cu) & 1) == 0) {
        if (MI32(0x02219b10u) < MI32(0x00560770u) || MI32(0x00560768u) + MI32(0x00560770u) < MI32(0x02219b10u)
            || MI32(0x02219b14u) < MI32(0x0056076cu)
            || MI32(0x00560764u) + MI32(0x0056076cu) < MI32(0x02219b14u)) {
            if (state == 2) {
                MI32(0x021e7160u) = 3;
                MI32(0x021e7164u) = 0;
            }
        } else if (state == 0) {
            MI32(0x021e7160u) = 1;
            MI32(0x021e7164u) = 0;
        }
    }
    state = MI32(0x021e7160u);
    if (state == 1 || state == 3) {
        int32_t open = state == 1, rest = open ? wide : narrow, from = open ? narrow : wide;
        MI32(0x021e7164u) += ms;
        if (MI32(0x021e7164u) > 399) {
            MI32(0x00560768u) = rest;
            MI32(0x00560770u) = MI32(0x0051a634u) - rest;
            MI32(0x021e7160u) = open ? 2 : 0;
            for (i = 0; i < 10; i++)
                MI32(M32(0x005607d8u + (uint32_t)i * 4) + 0x10) = MI32(0x0051a634u) - rest;
            return;
        }
        for (i = 0; i < 10; i++) {
            int32_t t = MI32(0x021e7164u), start = i * 0x10, v;
            if (t < start || start + 0x100 <= t) {
                v = MI32(0x0051a634u) - (t < start ? from : rest);
            } else {
                uint32_t q = open ? M32(0x02385498u) + (uint32_t)((t - start) * 8)
                                  : M32(0x02385498u) + 0x800 + (uint32_t)((start - t) * 8);
                v = (MI32(0x0051a634u) - ((int16_t)M16(q) * amp >> 12)) - narrow;
            }
            MI32(M32(0x005607d8u + (uint32_t)i * 4) + 0x10) = v;
        }
    }
}

/* 0x45a890  Ghidra FUN_0045a890  reference: functions/0x45a890.c */
void f45a890(void) {
    int32_t yoff, xoff, i;
    f438f80();
    if (screen_entry() == 0x280) { yoff = 7; xoff = 0; }
    else { yoff = 4; xoff = 6; }
    f4a23b0(0xff000000u);
    f4a2550(3);
    f4a2430(M32(0x021e7138u));
    for (i = 0; i < 10; i++) {
        uint32_t rec = M32(0x005607d8u + (uint32_t)i * 4), kind = M32(rec + 4) & 0x7fffffffu;
        int32_t p = (int8_t)M8(0x02378c77u), c = MI32(0x02378c6cu), y;
        uint32_t block = (uint32_t)(p * 0x144 + c * 4);
        /* jump table 0x45aad8: kind 0 and 2 black, 1 yellow, 3 by the index below, others keep the colour */
        if (kind == 1) f4a23b0(0xffffeb9bu);
        else if (kind == 0 || kind == 2) f4a23b0(0xff000000u);
        else if (kind == 3) {
            int32_t dim = 0;
            f4a23b0(0xff000000u);
            if (i == 3) {
                dim = !(M32(0x023999b4u + block) & 0x8000000u);
            } else if (i == 4) {
                dim = 1;
                if (M32(0x023999b4u + block) & 0x4000000u)
                    dim = M32(0x02399934u + block) != M32(0x0237f42cu + (uint32_t)c * 0x160cu) ? 0 : 1;
            } else if (i == 5) {
                dim = 1;
                if (M32(0x023999b4u + block) & 0x100000u)
                    dim = (MI32(0x02378c54u) >> 4) > (int32_t)M8(0x0239997eu + (uint32_t)(p * 0x144)) * 60;
            } else if (i == 6) {
                dim = (MI32(0x02378c54u) >> 4) > (int32_t)M8(0x0239997du + (uint32_t)(p * 0x144)) * 60
                      || M32(0x0239994cu + block) == 0;
            } else if (i == 7) {
                dim = (MI32(0x02378c54u) >> 4) > (int32_t)M8(0x0239997du + (uint32_t)(p * 0x144)) * 60
                      || M32(0x023999b4u + block) == 0;
            }
            if (dim) f4a23b0(0);
        }
        y = MI32(rec + 0x14) - (int32_t)(int64_t)((double)MI32(0x02191e78u) * (double)1.5f) + yoff;
        f4a1f00((MI32(rec + 0x18) >> 1) + MI32(rec + 0x10) + xoff, y, M32(0x00535a88u + (uint32_t)i * 4));
    }
}

/* 0x45aaf0  Ghidra FUN_0045aaf0  reference: functions/0x45aaf0.c */
void f45aaf0(void) {
    int32_t c = MI32(0x02378c6cu), pb = c * 0x160c, n, show, x_in, x_out, i, ms, state;
    uint32_t u;
    n = M8(0x0237f497u + (uint32_t)pb);
    if (screen_entry() == 0x280) { show = 0x8c; x_out = -0x71; x_in = 0x52; }
    else { show = 0xd0; x_out = -0xb5; x_in = 0xb6; }
    ms = (int32_t)(int64_t)((double)MF(0x0053be6cu) * (double)1000.0f);
    /* collect the usable weapons of the player into the n button slots */
    i = 0;
    u = M8(0x0237f493u + (uint32_t)pb);
    while (u != 0xff) {
        uint32_t type;
        if (n <= i) break;
        type = M16(0x0237ff02u + (uint32_t)pb + u * 0x24) >> 10;
        if (type < 0xfe && type != 0x35) {
            uint32_t rec = M32(0x005607b0u + (uint32_t)i * 4);
            M32(rec + 0x2c) = u;
            if (M32(M32(0x005607b0u + (uint32_t)i * 4) + 4) == 3) {
                M32(M32(0x005607b0u + (uint32_t)i * 4) + 4) = 0;
                M32(0x00560878u + (uint32_t)i * 4) = 0;
            }
            i++;
            c = MI32(0x02378c6cu);
        }
        pb = c * 0x160c;
        u = M8(0x0237ff01u + (uint32_t)pb + u * 0x24);
    }
    if (u == 0xff)
        while (i < n) {
            M32(M32(0x005607b0u + (uint32_t)i * 4) + 4) = 3;
            i++;
            M32(0x00560874u + (uint32_t)i * 4) = 1;
        }
    for (; i < 8; i++) {
        M32(M32(0x005607b0u + (uint32_t)i * 4)) = 1;
        M32(M32(0x005607b0u + (uint32_t)i * 4) + 4) = 3;
        M32(0x00560878u + (uint32_t)i * 4) = 1;
    }
    /* slide the panel in or out when the pointer enters or leaves it */
    state = MI32(0x021e7168u);
    if ((state == 0 || state == 2) && (M8(0x02219b0cu) & 1) == 0) {
        if (MI32(0x02219b10u) < MI32(0x00560760u) || MI32(0x00560758u) + MI32(0x00560760u) < MI32(0x02219b10u)
            || MI32(0x02219b14u) < MI32(0x0056075cu)
            || MI32(0x00560754u) + MI32(0x0056075cu) < MI32(0x02219b14u)) {
            if (state == 2) {
                MI32(0x021e7168u) = 3;
                MI32(0x021e716cu) = 0;
            }
        } else if (state == 0) {
            MI32(0x021e7168u) = 1;
            MI32(0x021e716cu) = 0;
        }
    }
    state = MI32(0x021e7168u);
    if (state == 1) {
        MI32(0x021e716cu) += ms;
        if (MI32(0x021e716cu) < 400) {
            for (i = 0; i < n; i++) {
                int32_t t = MI32(0x021e716cu), start = i * 0x10, v;
                if (t < start) v = x_out;
                else if (t < start + 0x100)
                    v = ((int16_t)M16(M32(0x02385498u) + (uint32_t)((t - start) * 8)) * x_in >> 12) + x_out;
                else v = 0;
                MI32(M32(0x005607b0u + (uint32_t)i * 4) + 0x10) = v;
            }
        } else {
            MI32(0x021e7168u) = 2;
            MI32(0x00560760u) = 0;
            MI32(0x00560758u) = show;
            for (i = 0; i < n; i++) MI32(M32(0x005607b0u + (uint32_t)i * 4) + 0x10) = 0;
        }
    } else if (state == 3) {
        MI32(0x021e716cu) += ms;
        if (MI32(0x021e716cu) > 399) {
            MI32(0x00560758u) = show - x_in;
            MI32(0x021e7168u) = 0;
            MI32(0x00560760u) = 0;
            for (i = 0; i < n; i++) MI32(M32(0x005607b0u + (uint32_t)i * 4) + 0x10) = x_out;
        } else {
            for (i = 0; i < n; i++) {
                int32_t t = MI32(0x021e716cu), start = i * 0x10, v;
                if (t < start) v = 0;
                else if (t < start + 0x100)
                    v = ((int16_t)M16(M32(0x02385498u) + 0x800 + (uint32_t)((start - t) * 8)) * x_in >> 12) + x_out;
                else v = x_out;
                MI32(M32(0x005607b0u + (uint32_t)i * 4) + 0x10) = v;
            }
        }
    }
}

/* 0x45ae70  Ghidra FUN_0045ae70  reference: functions/0x45ae70.c */
/* text colour of a button by its state (jump tables 0x45b430 and 0x45b440: 1 yellow, others black) */
static void btn_colour(uint32_t state) {
    if ((state & 0x7fffffffu) > 3) return;
    f4a23b0(state == 1 ? 0xffffeb9bu : 0xff000000u);
}

/* 0x45ae70  Ghidra FUN_0045ae70  reference: functions/0x45ae70.c: the weapon buttons with their reload or
   charge bars */
void f45ae70(void) {
    uint32_t r, g = M32(0x02191e74u) * 4, n, pb, slot = 0x005607b0u;
    int32_t xoff, nx, ny, xpad, yoff, barh, ix, iy;
    f438f80();
    if (screen_entry() == 0x280) {
        r = 0x0051f700u; xoff = 5; ny = 7; yoff = 4; barh = 0xc; ix = 5; iy = 7; nx = 0x19; xpad = 5;
    } else {
        r = 0x005205b0u; xoff = 6; ny = 4; yoff = 7; barh = 0x12; ix = 8; iy = 0xc; nx = 0x10; xpad = 6;
    }
    f4a23b0(0xff000000u);
    f4a2550(1);
    f4a2430(M32(0x021e7138u));
    pb = M32(0x02378c6cu) * 0x160cu;
    n = M8(0x0237f493u + pb);
    while (n != 0xff) {
        uint32_t wr = n * 0x24 + pb, type = M16(0x0237ff02u + wr) >> 10;
        if (type < 0xfe && type != 0x35) {
            uint32_t rec;
            int special = type == 0x34;
            int32_t barw = MI32(0x0051c598u + g);
            if (special) {
                uint16_t fl = M16(0x0237ff06u + wr);
                if ((fl & 0xf000) != 0 && (fl & 0x1000) == 0) {
                    /* bar of the distance to the target */
                    int32_t dz = ((int16_t)M16(0x0237ff10u + wr) - (int16_t)M16(0x0237ff1au + wr)) >> 3;
                    int32_t dx = ((int16_t)M16(0x0237ff0cu + wr) - (int16_t)M16(0x0237ff18u + wr)) >> 3;
                    int32_t dist = (int32_t)f401820((uint32_t)(dz * dz + dx * dx));
                    int32_t len = barw - (int32_t)((uint32_t)(dist * 8) * (uint32_t)barw) / 64000;
                    if (len < 0) len = 0;
                    rec = M32(slot);
                    f4a23b0(0x80e0aa6fu);
                    f4a1f50(MI32(rec + 0x10) + xoff, MI32(rec + 0x14) + yoff, len, barh);
                    f4a23b0(0xff000000u);
                    f4a1f50(MI32(rec + 0x10) + len + xoff, MI32(rec + 0x14) + yoff, 2, barh);
                    goto label;
                }
                rec = M32(slot);
                f4a23b0(0x80f1bf2du);
                f4a1f50(MI32(rec + 0x10) + xoff, MI32(rec + 0x14) + yoff, barw, barh);
            } else {
                uint16_t cnt = M16(0x0237ff04u + wr);
                int32_t total, len = barw;
                uint8_t mode = M8(0x02378ca2u);
                int8_t page = (int8_t)M8(0x02378c75u);
                int slow = mode == 0 && ((page == 5 && (int8_t)M8(0x02378c76u) >= 9) || page == 7 || page == 8)
                           && M8(0x0237f498u + pb) == 0;
                if (slow) total = (int32_t)((uint32_t)M8(0x00535192u + type) * (M8(0x0237f495u + pb) + 1u) * 16) / 7;
                else total = (int32_t)((uint32_t)M8(0x00535192u + type) << 4);
                rec = M32(slot);
                if ((cnt & 0x3ff) == 0) {
                    f4a23b0(0x80f1bf2du);
                    f4a1f50(MI32(rec + 0x10) + xpad, MI32(rec + 0x14) + yoff, barw, barh);
                } else {
                    f4a23b0(0x80e0aa6fu);
                    len = barw - (int32_t)(barw * (cnt & 0x3ff)) / total;
                    if (len < 0) len = 0;
                    f4a1f50(MI32(rec + 0x10) + xpad, MI32(rec + 0x14) + yoff, len, barh);
                    if (len < MI32(0x0051c598u + g)) {
                        f4a23b0(0xff000000u);
                        f4a1f50(MI32(rec + 0x10) + len + xpad, MI32(rec + 0x14) + yoff, 2, barh);
                    }
                    goto label;
                }
            }
            /* a full bar: the "ready" picture to the right of it */
            f4a2500(M32(0x021920e8u + M32(r + 0x53c) * 4));
            f4a23b0(0xffffffffu);
            rec = M32(slot);
            {
                int32_t h = MI32(r + 0x54c) - MI32(r + 0x544), w = MI32(r + 0x548) - MI32(r + 0x540);
                f4a25c0(MI32(r + 0x540), MI32(r + 0x544), barw + MI32(rec + 0x10) + ix + xpad,
                        MI32(rec + 0x14) + iy, w, h, w, h);
            }
label:
            rec = M32(slot);
            btn_colour(M32(rec + 4));
            rec = M32(slot);
            f4a1f00(MI32(rec + 0x10) + nx, MI32(rec + 0x14) - MI32(0x02191e78u) + ny,
                    M32(0x00535828u + type * 4));
            xoff = xpad;
            slot += 4;
        }
        pb = M32(0x02378c6cu) * 0x160cu;
        n = M8(0x0237ff01u + pb + n * 0x24);
    }
    f4a23b0(0xff000000u);
}

/* 0x45b450  Ghidra FUN_0045b450  reference: functions/0x45b450.c */
void f45b450(void) {
    uint32_t uVar2 = M8(0x23a383au);
    int32_t iVar6, local_8, local_4;
    uint32_t uVar5;
    int32_t iVar3, iVar4;
    if (screen_entry() == 0x280) {
        iVar6 = -0x71; uVar5 = 0x8c; local_8 = -0x71; local_4 = 0x78;
    } else {
        local_8 = -0xb5; uVar5 = 0xd0; iVar6 = -0xb5; local_4 = 0xb6;
    }
    iVar3 = (int32_t)MF(0x53be6cu);      /* __ftol of the float frame time (fld at 0x45b4a5, call 0x4b8c44) */
    iVar4 = 0;
    if (uVar2 != 0) {
        do {
            if (M8(0x23a3800u + (uint32_t)(int8_t)M8(0x239bd80u + (uint32_t)iVar4)) == 0) {
                M32(0x560800u + 4u * (uint32_t)iVar4) = 1;
            } else {
                M32(0x560800u + 4u * (uint32_t)iVar4) = 0;
            }
            if (MI32(M32(0x560774u + 4u * (uint32_t)iVar4) + 4) == 3) {
                M32(M32(0x560774u + 4u * (uint32_t)iVar4) + 4) = 0;
            }
            iVar4++;
        } while ((uint32_t)iVar4 < uVar2);
        iVar6 = local_8;
    }
    iVar4 = 0;
    if (((M32(0x51a9c0u) == 0) || (M32(0x51a9c0u) == 2)) && ((M8(0x2219b0cu) & 1) == 0) &&
        (M32(0x51a9c0u) == 0)) {
        M32(0x51a9c0u) = 1;
        M32(0x21e7170u) = 0;
    } else if (M32(0x51a9c0u) != 1) {
        return;
    }
    M32(0x21e7170u) = (uint32_t)((int32_t)M32(0x21e7170u) + iVar3);
    iVar3 = 0;
    if ((int32_t)M32(0x21e7170u) < 400) {
        if (uVar2 != 0) {
            do {
                uint32_t rec = M32(0x560774u + 4u * (uint32_t)iVar3);
                if ((int32_t)M32(0x21e7170u) < iVar4) {
                    M32(rec + 0x10) = (uint32_t)iVar6;
                } else if ((int32_t)M32(0x21e7170u) < iVar4 + 0x100) {
                    int32_t t = (int32_t)MI16(M32(0x2385498u) + ((uint32_t)((int32_t)M32(0x21e7170u) - iVar4)) * 8u);
                    M32(rec + 0x10) = (uint32_t)(((t * local_4) >> 12) + iVar6);
                } else {
                    M32(rec + 0x10) = 0;
                }
                iVar4 += 0x10;
                iVar3++;
            } while ((uint32_t)iVar3 < uVar2);
            return;
        }
    } else {
        M32(0x51a9c0u) = 2;
        M32(0x560750u) = 0;
        M32(0x560748u) = uVar5;
        if (uVar2 != 0) {
            do {
                uint32_t rec = M32(0x560774u + 4u * (uint32_t)iVar3);
                iVar3++;
                M32(rec + 0x10) = 0;
            } while ((uint32_t)iVar3 < uVar2);
        }
    }
}

/* 0x45b5f0  Ghidra FUN_0045b5f0  reference: functions/0x45b5f0.c */
void f45b5f0(void) {
    int32_t yoff, xoff, maxw, i, count;
    f438f80();
    count = M8(0x023a383au);
    if (screen_entry() == 0x280) { yoff = 5; xoff = 0x3e; maxw = 0x66; }
    else { yoff = 4; xoff = 0x62; maxw = 0xa2; }
    f4a23b0(0xff000000u);
    f4a2550(3);
    f4a2430(M32(0x021e7138u));
    for (i = 0; i < count; i++) {
        uint32_t rec = M32(0x00560774u + (uint32_t)i * 4), kind = M32(rec + 4) & 0x7fffffffu;
        int32_t idx = (int8_t)M8(0x0239bd80u + (uint32_t)i);
        /* jump table 0x45b860 */
        if (kind == 1) f4a23b0(0xffffeb9bu);
        else if (kind <= 3) f4a23b0(0xff000000u);
        if (M32(0x00560800u + (uint32_t)i * 4) == 1) {
            f4a2500(M32(rec + 0x20));
            f4a23b0(0xff808080u);
            rec = M32(0x00560774u + (uint32_t)i * 4);
            kind = M32(rec + 4) & 0x7fffffffu;
            /* jump table 0x45b870: the rectangle's top moves down by kind rows of height rec[0x1c] */
            if (kind <= 3)
                f4a1e40(MI32(rec + 0x24), MI32(rec + 0x28) + (int32_t)kind * MI32(rec + 0x1c), MI32(rec + 0x10),
                        MI32(rec + 0x14), MI32(rec + 0x18), MI32(rec + 0x1c));
            f4a23b0(0xffff0000u);
        }
        idx = (int8_t)M8(0x0239bd80u + (uint32_t)i);
        f482760(idx, 0);
        if (M8(0x023a383fu) == 0x14) {
            uint32_t len = 0;
            int32_t p = (int8_t)M8(0x02378c77u);
            idx = (int8_t)M8(0x0239bd80u + (uint32_t)i);
            lib_sprintf_arena(0x02378cc0u, 0x005293fcu, 0x02378cc0u, 0x0237f3e0u + (uint32_t)(idx * 16));
            while (M8(0x02378cc0u + len) != 0) len++;
            if (f4a25d0(0x02378cc0u) > maxw) {
                do {
                    len--;
                    M8(0x02378cc0u + len) = 0;
                } while (f4a25d0(0x02378cc0u) > maxw);
            }
            f4a23b0(M32(0x0051a488u + (uint32_t)M8(0x02399948u + (uint32_t)(p * 0x144 + idx)) * 0x14));
        }
        rec = M32(0x00560774u + (uint32_t)i * 4);
        f4a1f00(MI32(rec + 0x10) + xoff, MI32(rec + 0x14) + yoff, 0x02378cc0u);
    }
    f4a23b0(0xff000000u);
}

/* 0x45b880  Ghidra FUN_0045b880  reference: functions/0x45b880.c */
void f45b880(void) {
    uint32_t i = M32(0x2191e74u) * 4u;   /* DAT_02191e74 * 4 */
    int32_t x0 = MI32(0x51cad8u + i), y0 = MI32(0x51caf0u + i);
    f459cc0(x0, y0, MI32(0x51cb08u + i) - x0, MI32(0x51cb20u + i) - y0);
}

/* 0x45b8c0  Ghidra FUN_0045b8c0  reference: functions/0x45b8c0.c */
void f45b8c0(void) {
    uint32_t p, idx4 = M32(0x2191e74u) * 4u;
    uint32_t uVar1;
    f438f80();
    if (screen_entry() == 0x280) { p = 0x51f700u; uVar1 = 0xe; }
    else { p = 0x5205b0u; uVar1 = 0x11; }
    f4a23b0(0x60000000u);
    f4a1f50(0, 0, MI32(0x51a634u), MI32(0x51a638u));
    f459cc0(MI32(0x51cbc8u + idx4), MI32(0x51cbe0u + idx4),
            MI32(0x51cbf8u + idx4) - MI32(0x51cbc8u + idx4),
            MI32(0x51cc10u + idx4) - MI32(0x51cbe0u + idx4));
    f4a23b0(0xff000000u);
    f4a1f50(MI32(0x51cca0u + idx4), MI32(0x51ccb8u + idx4),
            MI32(0x51ccd0u + idx4) - MI32(0x51cca0u + idx4), MI32(0x51cce8u + idx4) - MI32(0x51ccb8u + idx4));
    f45a040(MI32(0x51cca0u + idx4), MI32(0x51ccb8u + idx4),
            MI32(0x51ccd0u + idx4) - MI32(0x51cca0u + idx4), MI32(0x51cce8u + idx4) - MI32(0x51ccb8u + idx4));
    f4a23b0(0xffffffffu);
    f4a2500(M32(0x219210cu));
    f4a1e40(MI32(p + 0x8c4), MI32(p + 0x8c8),
            (MI32(0x51cbf8u + idx4) + MI32(0x51cbc8u + idx4)) / 2 + MI32(0x51cc28u + idx4),
            MI32(0x51cc40u + idx4) + MI32(0x51cbe0u + idx4),
            MI32(p + 0x8cc) - MI32(p + 0x8c4), MI32(p + 0x8d0) - MI32(p + 0x8c8));
    f4a2500(M32(0x2192114u));
    f4a1e40(0, 0, MI32(0x51cd00u + idx4), MI32(0x51cd18u + idx4), MI32(0x51cd30u + idx4), MI32(0x51cd48u + idx4));
    f4a2430(M32(0x21e7138u));
    f458ae0(M32(0x535c0cu + ((uint32_t)M8(0x2378c78u) + (uint32_t)M8(0x2378c76u) * 0xcu) * 8u),
            MI32(0x51cd60u + idx4), MI32(0x51cd78u + idx4),
            MI32(0x51cd90u + idx4) - MI32(0x51cd60u + idx4), MI32(0x51cda8u + idx4) - MI32(0x51cd78u + idx4),
            (int32_t)uVar1, 5);
    f499c20();
}

/* 0x45bac0  Ghidra FUN_0045bac0  reference: functions/0x45bac0.c */
uint32_t f45bac0(void) {
    char local_8[4];
    uint32_t local_4 = M32(0x53736cu);
    uint32_t idx4 = M32(0x2191e74u) * 4u;
    local_8[0] = (char)(M8(0x2378c76u) + '`');
    if (M8(0x2378c78u) + 1 < 10) {
        local_8[1] = 0x30;
        local_8[2] = 0;
    } else {
        local_8[1] = 0;
    }
    lib_fmt_path(&local_4, 0x529c34u, local_8, (int32_t)M8(0x2378c78u) + 1);
    M32(0x2192114u) = f4a2100(local_4, 0x1000000u);
    uint32_t pp = f499af0();
    M32(pp) = 0;
    M32(pp + 44) = 0x115;
    M32(pp + 16) = M32(0x51cc58u + idx4);
    M32(pp + 20) = M32(0x51cc70u + idx4);
    M32(pp + 24) = M32(0x520e90u) - M32(0x520e88u);
    M32(pp + 28) = M32(0x520e94u) - M32(0x520e8cu);
    M32(pp + 32) = M32(0x21920e8u + 4u * M32(0x520e84u));
    M32(pp + 36) = M32(0x520e88u);
    M32(pp + 40) = M32(0x520e8cu);
    M32(pp + 60) = 0x45bdf0u;
    M32(pp + 72) = 0x45bea0u;
    f499b40(pp);
    pp = f499af0();
    M32(pp) = 0;
    M32(pp + 44) = 0x116;
    M32(pp + 16) = M32(0x51cc88u + idx4);
    M32(pp + 20) = M32(0x51cc70u + idx4);
    M32(pp + 24) = M32(0x520e90u) - M32(0x520e88u);
    M32(pp + 28) = M32(0x520e94u) - M32(0x520e8cu);
    M32(pp + 32) = M32(0x21920e8u + 4u * M32(0x520e84u));
    M32(pp + 36) = M32(0x520e88u);
    M32(pp + 40) = M32(0x520e8cu);
    M32(pp + 60) = 0x45bdf0u;
    M32(pp + 72) = 0x45bff0u;
    f499b40(pp);
    f4d2e04();
    return 0;
}

/* 0x45dcc0  Ghidra FUN_0045dcc0  reference: functions/0x45dcc0.c */
uint32_t f45dcc0(int32_t param_1) {
    /* Returns 0 when the flag of control param_1 is already 1, else calls f40ceb0, stores the byte at
       param_1+0x2c in DAT_0239bd71 and calls f481a00(2). */
    if (M32(0x560800u + 4u * M32((uint32_t)param_1 + 0x2c)) == 1) return 0;   /* 0x560800 is a dword table (checked in disassembly) */
    f40ceb0();
    M8(0x239bd71u) = M8((uint32_t)param_1 + 0x2c);
    f481a00(2);
    return 1;
}

/* one button record: position, size, picture, picture origin and the two callbacks */
static uint32_t rec_new(uint32_t type, uint32_t id) {
    uint32_t p = f499af0();
    M32(p) = type;
    M32(p + 0x2c) = id;
    return p;
}
static void rec_pic(uint32_t p, uint32_t r, uint32_t off) {
    M32(p + 0x18) = M32(r + off + 0xc) - M32(r + off + 4);
    M32(p + 0x1c) = M32(r + off + 0x10) - M32(r + off + 8);
    M32(p + 0x20) = M32(0x021920e8u + M32(r + off) * 4);
    M32(p + 0x24) = M32(r + off + 4);
    M32(p + 0x28) = M32(r + off + 8);
}

/* 0x45f060  Ghidra FUN_0045f060  reference: functions/0x45f060.c */
void f45f060(void) {
    uint32_t r, g = M32(0x02191e74u) * 4, p;
    int32_t ay = MI32(0x0051a638u), x0 = MI32(0x0051bfc8u + g), step, k;
    uint32_t me;
    if (screen_entry() == 0x280) { r = 0x0051f700u; step = 3; }
    else { r = 0x005205b0u; step = 5; }
    M32(0x00561480u) = 0;
    if (M8(0x0239b377u) == 1) {
        M32(0x02219af8u) = 0;
        M32(0x02219af4u) = 0x0045e660u;
    } else {
        M32(0x02219af8u) = 0x0045e4e0u;
        M32(0x02219af4u) = 0x0045e650u;
    }
    p = f499af0();
    M32(p) = 1;
    M32(p + 0x10) = 0; M32(p + 0x14) = 0;
    M32(p + 0x18) = M32(0x0051a634u); M32(p + 0x1c) = M32(0x0051a638u);
    M32(p + 0x20) = 0; M32(p + 0x24) = 0; M32(p + 0x28) = 0;
    M32(p + 0x48) = 0x0045dec0u;
    f499b40(p);

    p = rec_new(0, 0x3e9);
    M32(0x00560708u) = p;
    M32(p + 0x10) = M32(0x0051c208u + g) + M32(0x0051bfc8u + g);
    M32(p + 0x14) = M32(0x0051c238u + g) + M32(0x0051a638u);
    rec_pic(p, r, 0xa0);
    M32(p + 0x48) = 0x0045c170u;
    f499b40(p);
    me = M32(0x02378c6cu) * 0x160cu;
    if (M8(0x0237f4b0u + me) == 0) M32(M32(0x00560708u) + 4) = 3;

    p = rec_new(0, 0x3ea);
    M32(0x00560704u) = p;
    M32(p + 0x10) = M32(0x0051c220u + g) + M32(0x0051bfc8u + g);
    M32(p + 0x14) = M32(0x0051c238u + g) + M32(0x0051a638u);
    rec_pic(p, r, 0xb4);
    M32(p + 0x48) = 0x0045c180u;
    f499b40(p);
    if (M8(0x0237f4b0u + me) > 0x4f) M32(M32(0x00560704u) + 4) = 3;

    p = f499af0();
    M32(p) = 1;
    M32(p + 0x10) = M32(0x0051c148u + g) + M32(0x0051c100u + g) + M32(0x0051bfc8u + g);
    M32(p + 0x20) = 0; M32(p + 0x24) = 0; M32(p + 0x28) = 0;
    M32(p + 0x48) = 0x0045c320u;
    M32(p + 0x14) = M32(0x0051a638u) + M32(0x0051c160u + g) - M32(0x0051c0e8u + g) + M32(0x0051c130u + g)
                    + (uint32_t)(step * 4);
    M32(p + 0x18) = (uint32_t)(step << 5);
    M32(p + 0x1c) = (uint32_t)(step * 0x18);
    f499b40(p);

    if (M8(0x0239b377u) != 1 && M8(0x0239b377u) != 0x11) {
        /* four tool buttons; the first two have callbacks, the last two have type 1 */
        static const struct { uint32_t slot, type, id, gx, gy, down, up; } t[4] = {
            {0x00560740, 0, 0x3eb, 0x0051c490, 0x0051c4a8, 0x0045d530, 0x0045d5e0},
            {0x0056073c, 0, 0x3ec, 0x0051c4c0, 0x0051c4d8, 0x0045d740, 0x0045d7f0},
            {0x00560738, 1, 0x3ed, 0x0051c4f0, 0x0051c508, 0, 0},
            {0x00560734, 1, 0x3ee, 0x0051c520, 0x0051c538, 0, 0}};
        for (k = 0; k < 4; k++) {
            p = rec_new(t[k].type, t[k].id);
            M32(t[k].slot) = p;
            M32(p + 0x10) = M32(t[k].gx + g) + (uint32_t)x0;
            M32(p + 0x14) = M32(t[k].gy + g) + (uint32_t)ay;
            rec_pic(p, r, 0x1a4);
            if (t[k].down != 0) {
                M32(p + 0x3c) = t[k].down;
                M32(p + 0x48) = t[k].up;
            }
            f499b40(p);
            M32(M32(t[k].slot) + 4) = 3;
        }
    }
    p = f499af0();
    M32(0x021e7194u) = p;
    M32(p) = 1;
    M32(p + 0x10) = M32(0x0051c628u + g) + (uint32_t)x0;
    M32(p + 0x14) = M32(0x0051c658u + g) + (uint32_t)ay;
    M32(p + 0x18) = M32(0x0051d510u + g);
    M32(p + 0x1c) = M32(0x0051d528u + g);
    M32(p + 0x20) = 0; M32(p + 0x24) = 0; M32(p + 0x28) = 0;
    M32(p + 0x44) = 0x0045ddf0u;
    M8(p + 0x39) = 0x51;
    f499b40(p);
}

/* 0x45f760  Ghidra FUN_0045f760  reference: functions/0x45f760.c */
void f45f760(void) {
    uint32_t s = sel_block();
    int32_t iVar2 = MI32(0x51a638u);
    M32(0x2219af8u) = 0;
    M32(0x2219af4u) = 0x45e660u;          /* &LAB_0045e660 (code address stored as data) */
    uint32_t idx = M32(0x2191e74u) * 4u;
    int32_t iVar1 = MI32(0x51bfc8u + idx);
    uint32_t p = f499af0();
    M32(p) = 0;
    M32(p + 44) = 0x3ef;
    M32(p + 16) = (uint32_t)(MI32(0x51c490u + idx) + iVar1);
    M32(p + 20) = (uint32_t)(MI32(0x51c4a8u + idx) + iVar2);
    M32(p + 24) = (uint32_t)(MI32(s + 0x1b0) - MI32(s + 0x1a8));
    M32(p + 28) = (uint32_t)(MI32(s + 0x1b4) - MI32(s + 0x1ac));
    M32(p + 32) = M32(0x21920e8u + 4u * (uint32_t)MI32(s + 0x1a4));
    M32(p + 36) = M32(s + 0x1a8);
    M32(p + 40) = M32(s + 0x1ac);
    M32(p + 60) = 0x45d670u;              /* &LAB_0045d670 */
    M32(p + 72) = 0x45d720u;              /* &LAB_0045d720 */
    f499b40(p);
}

