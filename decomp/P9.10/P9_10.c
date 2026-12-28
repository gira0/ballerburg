/* P9.10: C skeleton. Write the bodies; keep the signatures unless the explanation says otherwise.
   Reference: extracted_out/decomp/functions/<address>.c (Ghidra). Original bugs keep their
   code and carry an ORIGINAL BUG comment (docs/original-bugs.md). */
#include "arena.h"
#include "protos.h"
#include <string.h>

/* externs-begin */
/* Other modules and library calls used by this module (prototypes only; see docs/decompile-c.md). */
uint32_t f499af0(void);
void f499b40(uint32_t p);
uint32_t f4a02d0(int32_t a, int32_t b);
void f486140(uint32_t v);
void f49ec50(uint32_t p);
void f4a2250(uint32_t p);
void f4a2130(uint32_t p);
uint32_t f4a8e60(void);
void f4a8e80(uint32_t p);
uint32_t f4a1d80(uint32_t model);
uint32_t f4a1c10(uint32_t node, uint32_t parent, uint32_t x, uint32_t y, uint32_t z, uint32_t a, uint32_t b);
#ifndef MI16
#define MI16(a) (*(int16_t *)(arena + (a)))
#endif
#include <math.h>
void SKDN_CloseVideo(uint32_t handle);
uint32_t SKDN_InitVideo(uint8_t *name, uint32_t a, uint32_t b);
int32_t SKDN_StartVideo(uint32_t handle, uint32_t a, uint32_t b);
int32_t SKDN_RenderVideoFrame(uint32_t handle, uint32_t buf);
void f4a84d0(void);
void f4a8440(void);
void f4a83e0(uint8_t *s); /* arena string passed as a host buffer here (see notes) */
uint32_t f4b8b92(uint8_t *obj, uint32_t fmt, ...); /* C sprintf-like formatter (host buffer) */
void f4a23b0(uint32_t c);
void f4a25c0(int32_t a, int32_t b, int32_t c, int32_t d, int32_t e, int32_t f, int32_t g, int32_t h);
void f4a2550(int32_t v);
void f4a2430(int32_t v);
void f4a1f00(int32_t x, int32_t y, uint32_t s);
void f4a1e40(int32_t a, int32_t b, int32_t c, int32_t d, int32_t e, int32_t f);
void f4a2500(uint32_t bmp);
int32_t f4a2640(uint32_t a, void *out, uint32_t n); /* out: host buffer of arena addresses (see notes) */
void f4a2650(uint32_t a);
uint32_t f4a1c90(uint32_t a, int32_t b, int32_t c, int32_t d, int32_t e, uint32_t f);
void f4d2e04(void);
void f4d2b68(uint32_t p);
uint32_t f4b903b(uint32_t p);
uint32_t f4b92e0(uint32_t a, uint32_t b, uint32_t c, uint32_t d);
uint32_t f411ef0(void);
void f49b0e0(void);
void f49e060(void);
void f49aff0(void);
void f49b060(void);
void f471af0(void);
void f499bb0(void);
void f481a00(int32_t v);
void f438f80(void);
void f44af70(uint32_t a, uint32_t b, uint32_t c, uint32_t d, uint32_t e);
void f44a2a0(uint32_t a, uint32_t b, uint32_t c, uint32_t d, uint32_t e);
void f4659c0(void);
void f465ab0(void);

/* Shared switch of the motion setup (0x4639f0 and 0x4640c0). Cases fall through as in the original.
   x is the signed x offset byte, y the signed y offset byte; f1 is the precomputed term. */
static void motion_core(uint32_t obj, uint32_t mode, int32_t x, int32_t y, float f1) {
    switch (mode) {
    case 0:
        MF(obj + 0xc0u) = (float)x * 5.0f + MF(obj + 0xc0u) + f1;
        /* falls through */
    case 1:
        MF(obj + 0xc0u) = MF(obj + 0xc0u) - ((float)y * 5.0f + f1);
        y = x;
        /* falls through */
    case 2:
        MF(obj + 0xc0u) = MF(obj + 0xc0u) - ((float)x * 5.0f + f1);
        /* falls through */
    case 3:
        MF(obj + 0xc0u) = (float)y * 5.0f + MF(obj + 0xc0u) + f1;
        y = x;
        f1 = (float)y * 5.0f + MF(obj + 0xc8u) + f1;
        /* falls through */
    default:
        break;
    }
    f1 = MF(obj + 0xc8u) - ((float)y * 5.0f + f1);
    MF(obj + 0xc8u) = f1;
}

/* Widget record of the 0x45f8a0 / 0x460410 / 0x460730 family: a record from the pool (f499af0), fields from the
   layout block pt at offset k (see notes). Up to three slot/handler pairs are written before f499b40. */
static uint32_t mkw(uint32_t kind, uint32_t id, int32_t x, int32_t y, uint32_t pt, uint32_t k,
                    uint32_t s1, uint32_t h1, uint32_t s2, uint32_t h2, uint32_t s3, uint32_t h3) {
    uint32_t rec = f499af0();
    M32(rec) = kind;
    if (id != 0) {
        M32(rec + 0x2cu) = id;
    }
    MI32(rec + 0x10u) = x;
    MI32(rec + 0x14u) = y;
    MI32(rec + 0x18u) = MI32(pt + k + 8u) - MI32(pt + k);
    MI32(rec + 0x1cu) = MI32(pt + k + 0xcu) - MI32(pt + k + 4u);
    M32(rec + 0x20u) = M32(0x021920e8u + 4u * M32(pt + k - 4u));
    M32(rec + 0x24u) = M32(pt + k);
    M32(rec + 0x28u) = M32(pt + k + 4u);
    if (s1 != 0) M32(rec + s1) = h1;
    if (s2 != 0) M32(rec + s2) = h2;
    if (s3 != 0) M32(rec + s3) = h3;
    f499b40(rec);
    return rec;
}

uint32_t lib_malloc(uint32_t n); /* C runtime malloc: returns an arena address here (module stub) */
void f459cc0(uint32_t a, uint32_t b, uint32_t c, uint32_t d);
void f4a1f50(uint32_t a, uint32_t b, uint32_t c, uint32_t d);
void f45a040(uint32_t a, uint32_t b, uint32_t c, uint32_t d);
void f45a340(void);
void f456c40(void);
void f4517a0(void);

void f438fd0(void);
/* externs-end */

/* 0x45f840  Ghidra FUN_0045f840  reference: functions/0x45f840.c */
void f45f840(void) {
    M32(0x02219af4u) = 0x0045ec20u;
    uint32_t p = f499af0();
    M32(p) = 1;
    M32(p + 0x10u) = 0;
    M32(p + 0x14u) = 0;
    M32(p + 0x18u) = M32(0x0051a634u);
    M32(p + 0x1cu) = M32(0x0051a638u);
    M32(p + 0x20u) = 0;
    M32(p + 0x24u) = 0;
    M32(p + 0x28u) = 0;
    M32(p + 0x40u) = 0x0045e680u;
    M32(p + 0x44u) = 0x0045e9a0u;
    M32(p + 0x48u) = 0x0045ea60u;
    f499b40(p);
}

/* 0x45f8a0  Ghidra FUN_0045f8a0  reference: functions/0x45f8a0.c */
void f45f8a0(void) {
    uint32_t iVar3 = MI32(0x0051a638u);
    uint32_t i74 = M32(0x02191e74u);
    int32_t iVar1 = MI32(0x0051bfc8u + 4u * i74);
    uint32_t pt;
    int32_t iVar6;
    M32(0x02219af8u) = 0x0045e7e0u;
    M32(0x02219af4u) = 0x0045e990u;
    if (M16(0x0051a644u + 2u * M32(0x02191e70u)) == 0x280) {
        pt = 0x0051f700u;
        iVar6 = 3;
    } else {
        pt = 0x005205b0u;
        iVar6 = 5;
    }
    uint32_t r = mkw(0, 0x3f2u, MI32(0x0051c298u + 4u * i74) + iVar1, MI32(0x0051c2b0u + 4u * i74) + iVar3,
                     pt, 0x108u, 0, 0, 0, 0, 0, 0);
    M32(0x00560730u) = r;
    if (M8(0x023a3838u) != 0xffu) {
        M32(r + 4u) = ((M16(0x0237ff04u + (uint32_t)M8(0x023a3838u) * 0x24u + M8(0x02378c6cu) * 0x160cu) & 0x3ffu) == 0) ? 0u : 3u;
    }
    r = mkw(3, 0x3f3u, MI32(0x0051c2c8u + 4u * i74) + iVar1, MI32(0x0051c2e0u + 4u * i74) + iVar3,
            pt, 0x11cu, 0x44u, 0x0045c860u, 0, 0, 0, 0);
    M32(0x0056072cu) = r;
    r = mkw(3, 0x3f4u, MI32(0x0051c2f8u + 4u * i74) + iVar1, MI32(0x0051c310u + 4u * i74) + iVar3,
            pt, 0x130u, 0x44u, 0x0045c8f0u, 0, 0, 0, 0);
    M32(0x00560728u) = r;
    r = mkw(3, 0x3f5u, MI32(0x0051c328u + 4u * i74) + iVar1, MI32(0x0051c340u + 4u * i74) + iVar3,
            pt, 0x144u, 0x44u, 0x0045cb60u, 0, 0, 0, 0);
    M32(0x00560724u) = r;
    r = mkw(3, 0x3f6u, MI32(0x0051c358u + 4u * i74) + iVar1, MI32(0x0051c370u + 4u * i74) + iVar3,
            pt, 0x158u, 0x44u, 0x0045cc20u, 0, 0, 0, 0);
    M32(0x00560720u) = r;
    r = mkw(0, 0x3f7u, MI32(0x0051c388u + 4u * i74) + iVar1, MI32(0x0051c3a0u + 4u * i74) + iVar3,
            pt, 0x16cu, 0x48u, 0x0045ce80u, 0, 0, 0, 0);
    M32(0x0056071cu) = r;
    r = mkw(0, 0x3f8u, MI32(0x0051c3b8u + 4u * i74) + iVar1, MI32(0x0051c3d0u + 4u * i74) + iVar3,
            pt, 0x180u, 0x48u, 0x0045ceb0u, 0, 0, 0, 0);
    M32(0x00560718u) = r;
    r = mkw(0, 0x3edu, MI32(0x0051c4f0u + 4u * i74) + iVar1, MI32(0x0051c508u + 4u * i74) + iVar3,
            pt, 0x1a8u, 0x3cu, 0x0045d200u, 0x48u, 0x0045d2b0u, 0, 0);
    M32(0x00560738u) = r;
    r = mkw(3, 0x3eeu, MI32(0x0051c520u + 4u * i74) + iVar1, MI32(0x0051c538u + 4u * i74) + iVar3,
            pt, 0x1a8u, 0x3cu, 0x0045d370u, 0x48u, 0x0045d450u, 0x44u, 0x0045d420u);
    M32(r + 4u) = 3;
    M32(0x00560734u) = r;
    /* two records without id (kind 2) with the same layout block */
    uint32_t p4 = f499af0();
    M32(p4) = 2;
    MI32(p4 + 0x10u) = MI32(0x0051c5c8u + 4u * i74) + iVar1;
    MI32(p4 + 0x14u) = MI32(0x0051c5f8u + 4u * i74) + iVar3;
    MI32(p4 + 0x18u) = MI32(pt + 0x1ecu) - MI32(pt + 0x1e4u);
    MI32(p4 + 0x1cu) = MI32(pt + 0x1f0u) - MI32(pt + 0x1e8u);
    M32(p4 + 0x20u) = M32(0x021920e8u + 4u * M32(pt + 0x1e0u));
    M32(p4 + 0x24u) = M32(pt + 0x1e4u);
    M32(p4 + 0x28u) = M32(pt + 0x1e8u);
    M32(p4 + 0x44u) = 0x0045c970u;
    M32(p4 + 0x48u) = 0x0045cab0u;
    f499b40(p4);
    p4 = f499af0();
    M32(p4) = 2;
    MI32(p4 + 0x10u) = MI32(0x0051c5e0u + 4u * i74) + iVar1;
    MI32(p4 + 0x14u) = MI32(0x0051c5f8u + 4u * i74) + iVar3;
    MI32(p4 + 0x18u) = MI32(pt + 0x1ecu) - MI32(pt + 0x1e4u);
    MI32(p4 + 0x1cu) = MI32(pt + 0x1f0u) - MI32(pt + 0x1e8u);
    M32(p4 + 0x20u) = M32(0x021920e8u + 4u * M32(pt + 0x1e0u));
    M32(p4 + 0x24u) = M32(pt + 0x1e4u);
    M32(p4 + 0x28u) = M32(pt + 0x1e8u);
    M32(p4 + 0x44u) = 0x0045ccd0u;
    M32(p4 + 0x48u) = 0x0045cdd0u;
    f499b40(p4);
    r = mkw(0, 0x3ebu, MI32(0x0051c490u + 4u * i74) + iVar1, MI32(0x0051c4a8u + 4u * i74) + iVar3,
            pt, 0x1a8u, 0x3cu, 0x0045d530u, 0x48u, 0x0045d5e0u, 0, 0);
    M32(0x00560740u) = r;
    r = mkw(0, 0x3ecu, MI32(0x0051c4c0u + 4u * i74) + iVar1, MI32(0x0051c4d8u + 4u * i74) + iVar3,
            pt, 0x1a8u, 0x3cu, 0x0045d740u, 0x48u, 0x0045d7f0u, 0, 0);
    M32(0x0056073cu) = r;
    M32(r + 4u) = 3;
    uint32_t p5 = f499af0();
    M32(p5) = 1;
    MI32(p5 + 0x10u) = MI32(0x0051c148u + 4u * i74) + MI32(0x0051c100u + 4u * i74) + MI32(0x0051bfc8u + 4u * i74);
    int32_t iV5 = MI32(0x0051a638u) + (MI32(0x0051c160u + 4u * i74) - MI32(0x0051c0e8u + 4u * i74))
                  + MI32(0x0051c130u + 4u * i74);
    M32(p5 + 0x20u) = 0;
    MI32(p5 + 0x14u) = iV5 + iVar6 * 4;
    MI32(p5 + 0x18u) = iVar6 << 5;
    MI32(p5 + 0x1cu) = iVar6 * 0x18;
    M32(p5 + 0x24u) = 0;
    M32(p5 + 0x28u) = 0;
    M32(p5 + 0x48u) = 0x0045c320u;
    f499b40(p5);
    uint32_t p6 = f499af0();
    M32(0x021e7194u) = p6;
    M32(p6) = 1;
    MI32(p6 + 0x10u) = MI32(0x0051c628u + 4u * i74) + iVar1;
    MI32(p6 + 0x14u) = MI32(0x0051c658u + 4u * i74) + iVar3;
    M32(p6 + 0x18u) = M32(0x0051d510u + 4u * i74);
    M32(p6 + 0x1cu) = M32(0x0051d528u + 4u * i74);
    M32(p6 + 0x20u) = 0;
    M32(p6 + 0x24u) = 0;
    M32(p6 + 0x28u) = 0;
    M32(p6 + 0x44u) = 0x0045ddf0u;
    M8(p6 + 0x39u) = 0x51;
    f499b40(p6);
}

/* 0x460410  Ghidra FUN_00460410  reference: functions/0x460410.c */
void f460410(void) {
    uint32_t yb = MI32(0x0051a638u);
    uint32_t i74 = M32(0x02191e74u);
    int32_t iVar1 = MI32(0x0051bfc8u + 4u * i74);
    uint32_t pt;
    int32_t iVar7;
    if (M16(0x0051a644u + 2u * M32(0x02191e70u)) == 0x280) {
        pt = 0x0051f700u;
        iVar7 = 3;
    } else {
        pt = 0x005205b0u;
        iVar7 = 5;
    }
    uint32_t r = mkw(0, 0x3fcu, MI32(0x0051cdf0u + 4u * i74) + iVar1, MI32(0x0051ce08u + 4u * i74) + (int32_t)yb,
                     pt, 0x108u, 0x48u, 0x0045d4c0u, 0, 0, 0, 0);
    M32(0x00560714u) = r;
    r = mkw(0, 0x3fdu, MI32(0x0051ce20u + 4u * i74) + iVar1, MI32(0x0051ce50u + 4u * i74) + (int32_t)yb,
            pt, 0xd38u, 0x48u, 0x0045d510u, 0, 0, 0, 0);
    M32(0x00560710u) = r;
    r = mkw(0, 0x3feu, MI32(0x0051ce38u + 4u * i74) + iVar1, MI32(0x0051ce50u + 4u * i74) + (int32_t)yb,
            pt, 0xd4cu, 0x48u, 0x0045d520u, 0, 0, 0, 0);
    M32(0x0056070cu) = r;
    uint32_t p5 = f499af0();
    M32(p5) = 1;
    MI32(p5 + 0x10u) = MI32(0x0051c148u + 4u * i74) + MI32(0x0051c100u + 4u * i74) + MI32(0x0051bfc8u + 4u * i74);
    MI32(p5 + 0x14u) = MI32(0x0051a638u) + (MI32(0x0051c160u + 4u * i74) - MI32(0x0051c0e8u + 4u * i74))
                       + MI32(0x0051c130u + 4u * i74) + iVar7 * 4;
    MI32(p5 + 0x18u) = iVar7 << 5;
    MI32(p5 + 0x1cu) = iVar7 * 0x18;
    M32(p5 + 0x20u) = 0;
    M32(p5 + 0x24u) = 0;
    M32(p5 + 0x28u) = 0;
    M32(p5 + 0x48u) = 0x0045c320u;
    f499b40(p5);
}

/* 0x460730  Ghidra FUN_00460730  reference: functions/0x460730.c */
void f460730(void) {
    uint32_t yb = MI32(0x0051a638u);
    uint32_t i74 = M32(0x02191e74u);
    int32_t iVar1 = MI32(0x0051bfc8u + 4u * i74);
    uint32_t pt;
    int32_t local_4;
    if (M16(0x0051a644u + 2u * M32(0x02191e70u)) == 0x280) {
        pt = 0x0051f700u;
        local_4 = 3;
    } else {
        pt = 0x005205b0u;
        local_4 = 5;
    }
    uint32_t iVar2 = M8(0x023a3838u) * 0x24u + M8(0x02378c6cu) * 0x160cu;
    M8(0x0237ff00u + iVar2 + 0x1cu) = 0;
    uint32_t r = mkw(0, 0x406u, MI32(0x0051c298u + 4u * i74) + iVar1, MI32(0x0051c2b0u + 4u * i74) + (int32_t)yb,
                     pt, 0x108u, 0x48u, 0x0045d480u, 0, 0, 0, 0);
    M32(0x00560730u) = r;
    r = mkw(3, 0x407u, MI32(0x0051c2c8u + 4u * i74) + iVar1, MI32(0x0051c2e0u + 4u * i74) + (int32_t)yb,
            pt, 0x11cu, 0x44u, 0x0045d030u, 0, 0, 0, 0);
    M32(0x0056072cu) = r;
    r = mkw(3, 0x408u, MI32(0x0051c2f8u + 4u * i74) + iVar1, MI32(0x0051c310u + 4u * i74) + (int32_t)yb,
            pt, 0x130u, 0x44u, 0x0045d0b0u, 0, 0, 0, 0);
    M32(0x00560728u) = r;
    r = mkw(3, 0x409u, MI32(0x0051c328u + 4u * i74) + iVar1, MI32(0x0051c340u + 4u * i74) + (int32_t)yb,
            pt, 0x144u, 0x44u, 0x0045cf90u, 0, 0, 0, 0);
    M32(0x00560724u) = r;
    r = mkw(3, 0x40au, MI32(0x0051c358u + 4u * i74) + iVar1, MI32(0x0051c370u + 4u * i74) + (int32_t)yb,
            pt, 0x158u, 0x44u, 0x0045cfe0u, 0, 0, 0, 0);
    M32(0x00560720u) = r;
    r = mkw(0, 0x3f7u, MI32(0x0051c388u + 4u * i74) + iVar1, MI32(0x0051c3a0u + 4u * i74) + (int32_t)yb,
            pt, 0x16cu, 0x48u, 0x0045ce80u, 0, 0, 0, 0);
    M32(0x0056071cu) = r;
    r = mkw(0, 0x3f8u, MI32(0x0051c3b8u + 4u * i74) + iVar1, MI32(0x0051c3d0u + 4u * i74) + (int32_t)yb,
            pt, 0x180u, 0x48u, 0x0045ceb0u, 0, 0, 0, 0);
    M32(0x00560718u) = r;
    r = mkw(0, 0x3edu, MI32(0x0051c4f0u + 4u * i74) + iVar1, MI32(0x0051c508u + 4u * i74) + (int32_t)yb,
            pt, 0x1a8u, 0x3cu, 0x0045cf00u, 0x48u, 0x0045cee0u, 0, 0);
    /* Ghidra sets [1] = 3 here before registering; this port sets it after f499b40 (same value, see notes) */
    if ((M8(0x0237ff07u + iVar2) & 0xf0u) != 0) {
        M32(r + 4u) = 3;
    }
    M32(0x00560738u) = r;
    r = mkw(3, 0x3eeu, MI32(0x0051c520u + 4u * i74) + iVar1, MI32(0x0051c538u + 4u * i74) + (int32_t)yb,
            pt, 0x1a8u, 0x3cu, 0x0045d130u, 0x48u, 0x0045d1f0u, 0, 0);
    M32(0x00560734u) = r;
    r = mkw(0, 0x3ebu, MI32(0x0051c490u + 4u * i74) + iVar1, MI32(0x0051c4a8u + 4u * i74) + (int32_t)yb,
            pt, 0x1a8u, 0x3cu, 0x0045d530u, 0x48u, 0x0045d5e0u, 0, 0);
    M32(0x00560740u) = r;
    uint32_t p8 = f499af0();
    M32(p8) = 1;
    MI32(p8 + 0x10u) = MI32(0x0051c148u + 4u * i74) + MI32(0x0051c100u + 4u * i74) + MI32(0x0051bfc8u + 4u * i74);
    M32(p8 + 0x20u) = 0;
    M32(p8 + 0x24u) = 0;
    M32(p8 + 0x28u) = 0;
    M32(p8 + 0x48u) = 0x0045c320u;
    MI32(p8 + 0x14u) = MI32(0x0051a638u) + (MI32(0x0051c160u + 4u * i74) - MI32(0x0051c0e8u + 4u * i74))
                       + MI32(0x0051c130u + 4u * i74) + local_4 * 4;
    MI32(p8 + 0x18u) = local_4 << 5;
    MI32(p8 + 0x1cu) = local_4 * 0x18;
    f499b40(p8);
    uint32_t p9 = f499af0();
    M32(0x021e7194u) = p9;
    M32(p9) = 1;
    MI32(p9 + 0x10u) = MI32(0x0051c628u + 4u * i74) + iVar1;
    MI32(p9 + 0x14u) = MI32(0x0051c658u + 4u * i74) + (int32_t)yb;
    M32(p9 + 0x18u) = M32(0x0051d510u + 4u * i74);
    M32(p9 + 0x1cu) = M32(0x0051d528u + 4u * i74);
    M32(p9 + 0x20u) = 0;
    M32(p9 + 0x24u) = 0;
    M32(p9 + 0x28u) = 0;
    M32(p9 + 0x44u) = 0x0045ddf0u;
    M8(p9 + 0x39u) = 0x51;
    f499b40(p9);
}

/* 0x461090  Ghidra FUN_00461090  reference: functions/0x461090.c */
void f461090(void) {
    uint32_t pt = 0x0051f700u;
    if (M16(0x0051a644u + 2u * M32(0x02191e70u)) != 0x280) {
        pt = 0x005205b0u;
    }
    f438fd0();
    M32(0x02219af4u) = 0x0045e660u;
    M32(0x00561480u) = 0;
    M32(0x02219af8u) = 0;
    uint32_t i74 = M32(0x02191e74u);
    uint32_t pl = M8(0x02378c6cu) * 0x160cu;
    int32_t iVar1 = MI32(0x0051bfc8u + 4u * i74);
    int32_t iVar2 = MI32(0x0051bfe0u + 4u * i74);
    uint32_t r = mkw(0, 0x3e9u, MI32(0x0051c208u + 4u * i74) + iVar1, MI32(0x0051c238u + 4u * i74) + MI32(0x0051a638u),
                     pt, 0xa4u, 0x48u, 0x0045c170u, 0, 0, 0, 0);
    M32(0x00560708u) = r;
    if (M8(0x0237f4b0u + pl) == 0) {
        M32(r + 4u) = 3;
    }
    r = mkw(0, 0x3eau, MI32(0x0051c220u + 4u * i74) + iVar1, MI32(0x0051c238u + 4u * i74) + MI32(0x0051a638u),
            pt, 0xb8u, 0x48u, 0x0045c180u, 0, 0, 0, 0);
    M32(0x00560704u) = r;
    if (M8(0x0237f4b0u + pl) > 0x4fu) {
        M32(r + 4u) = 3;
    }
    /* L4, L8, Lc are set on every path of the original except one (a634 outside the listed values, see notes); 0 here */
    int32_t L4 = 0, L8 = 0, Lc = 0;
    int32_t a634 = MI32(0x0051a634u);
    if (a634 > 0x500) {
        if (a634 == 0x640) {
            pt = 0x005205b0u; L4 = 5; L8 = 4; Lc = 0x24;
        } else if (a634 == 0x800) {
            pt = 0x005205b0u; L4 = 5; L8 = 4; Lc = 0x28;
        }
    }
    int32_t skip = 0;
    if (a634 != 0x500) {
        if (a634 == 0x280 || a634 == 800) {
            pt = 0x0051f700u; L4 = 5; L8 = 9; Lc = 0x18;
        }
        if (a634 != 0x400) {
            skip = 1;
        }
    }
    if (skip == 0) {
        pt = 0x005205b0u; L4 = 4; L8 = 0x18; Lc = 0x20;
    }
    r = mkw(0, 0x410u, MI32(0x0051c730u + 4u * i74) + iVar1, MI32(0x0051c778u + 4u * i74) + L4 + iVar2,
            pt, 0x2d4u, 0x48u, 0x0045ec40u, 0, 0, 0, 0);
    r = mkw(0, 0x411u, MI32(0x0051c760u + 4u * i74) + iVar1, MI32(0x0051c778u + 4u * i74) + L4 + iVar2,
            pt, 0x2fcu, 0x48u, 0x0045ec60u, 0, 0, 0, 0);
    r = mkw(0, 0x412u, MI32(0x0051c730u + 4u * i74) + iVar1, MI32(0x0051c778u + 4u * i74) + Lc + L4 + iVar2,
            pt, 0x2d4u, 0x48u, 0x0045ec80u, 0, 0, 0, 0);
    r = mkw(0, 0x413u, MI32(0x0051c760u + 4u * i74) + iVar1, MI32(0x0051c778u + 4u * i74) + Lc + L4 + iVar2,
            pt, 0x2fcu, 0x48u, 0x0045eca0u, 0, 0, 0, 0);
    r = mkw(0, 0x414u, MI32(0x0051c730u + 4u * i74) + iVar1, MI32(0x0051c778u + 4u * i74) + Lc * 2 + L4 + iVar2,
            pt, 0x2d4u, 0x48u, 0x0045ecc0u, 0, 0, 0, 0);
    r = mkw(0, 0x415u, MI32(0x0051c760u + 4u * i74) + iVar1, MI32(0x0051c778u + 4u * i74) + Lc * 2 + L4 + iVar2,
            pt, 0x2fcu, 0x48u, 0x0045ece0u, 0, 0, 0, 0);
    r = mkw(0, 0x416u, MI32(0x0051c730u + 4u * i74) + iVar1, MI32(0x0051c778u + 4u * i74) + Lc * 3 + L4 + iVar2,
            pt, 0x2d4u, 0x48u, 0x0045ed00u, 0, 0, 0, 0);
    r = mkw(0, 0x417u, MI32(0x0051c760u + 4u * i74) + iVar1, MI32(0x0051c778u + 4u * i74) + Lc * 3 + L4 + iVar2,
            pt, 0x2fcu, 0x48u, 0x0045ed20u, 0, 0, 0, 0);
    r = mkw(0, 0x418u, MI32(0x0051c730u + 4u * i74) + iVar1, MI32(0x0051c778u + 4u * i74) + Lc * 4 + L4 + iVar2,
            pt, 0x2d4u, 0x48u, 0x0045ed40u, 0, 0, 0, 0);
    r = mkw(0, 0x419u, MI32(0x0051c760u + 4u * i74) + iVar1, MI32(0x0051c778u + 4u * i74) + Lc * 4 + L4 + iVar2,
            pt, 0x2fcu, 0x48u, 0x0045ed60u, 0, 0, 0, 0);
    r = mkw(3, 0x41au, MI32(0x0051c7c0u + 4u * i74) + iVar1, MI32(0x0051c808u + 4u * i74) + L8 + iVar2,
            pt, 0x2d4u, 0x44u, 0x0045efc0u, 0, 0, 0, 0);
    r = mkw(3, 0x41bu, MI32(0x0051c7f0u + 4u * i74) + iVar1, MI32(0x0051c808u + 4u * i74) + L8 + iVar2,
            pt, 0x2fcu, 0x44u, 0x0045f000u, 0, 0, 0, 0);
    (void)r;
}

/* 0x461a20  Ghidra FUN_00461a20  reference: functions/0x461a20.c */
void f461a20(void) {
    uint32_t pt;
    int32_t local_4, iVar5, iVar3;
    uint32_t i74 = M32(0x02191e74u);
    uint32_t pl = M8(0x02378c6cu) * 0x160cu;
    if (M16(0x0051a644u + 2u * M32(0x02191e70u)) == 0x280) {
        pt = 0x0051f700u;
        local_4 = 0x14;
        iVar5 = 3;
    } else {
        pt = 0x005205b0u;
        local_4 = 0x19;
        iVar5 = 5;
    }
    M32(0x00561480u) = 0;
    M32(0x02219af8u) = 0;
    M32(0x02219af4u) = 0;
    uint32_t r = mkw(0, 0x3e9u, MI32(0x0051c208u + 4u * i74) + MI32(0x0051bfc8u + 4u * i74),
                     MI32(0x0051c238u + 4u * i74) + MI32(0x0051a638u), pt, 0xa4u, 0x48u, 0x0045c170u, 0, 0, 0, 0);
    M32(0x00560708u) = r;
    if (M8(0x0237f4b0u + pl) == 0) {
        M32(r + 4u) = 3;
    }
    r = mkw(0, 0x3eau, MI32(0x0051c220u + 4u * i74) + MI32(0x0051bfc8u + 4u * i74),
            MI32(0x0051c238u + 4u * i74) + MI32(0x0051a638u), pt, 0xb8u, 0x48u, 0x0045c180u, 0, 0, 0, 0);
    M32(0x00560704u) = r;
    if (M8(0x0237f4b0u + pl) > 0x4fu) {
        M32(r + 4u) = 3;
    }
    uint32_t p3 = f499af0();
    M32(p3) = 1;
    MI32(p3 + 0x10u) = MI32(0x0051c148u + 4u * i74) + MI32(0x0051c100u + 4u * i74) + MI32(0x0051bfc8u + 4u * i74);
    iVar3 = MI32(0x0051a638u) + (MI32(0x0051c160u + 4u * i74) - MI32(0x0051c0e8u + 4u * i74))
            + MI32(0x0051c130u + 4u * i74);
    M32(p3 + 0x20u) = 0;
    M32(p3 + 0x24u) = 0;
    M32(p3 + 0x28u) = 0;
    MI32(p3 + 0x14u) = iVar3 + iVar5 * 4;
    MI32(p3 + 0x18u) = iVar5 << 5;
    MI32(p3 + 0x1cu) = iVar5 * 0x18;
    M32(p3 + 0x48u) = 0x0045c320u;
    f499b40(p3);
    M32(0x00561480u) = 0;
    M32(0x02219af8u) = 0;
    M32(0x02219af4u) = 0x0045e660u;
    iVar5 = MI32(0x0051bfc8u + 4u * i74);
    iVar3 = MI32(0x0051bfe0u + 4u * i74);
    /* the 0x2d4 family (kind 3) and the 0x2fc family use the same slot 0x44 handler */
    r = mkw(3, 0x300u, (MI32(0x0051d4e0u + 4u * i74) - MI32(pt + 0x2dcu)) + MI32(pt + 0x2d4u) + iVar5,
            MI32(0x0051d288u + 4u * i74) + iVar3 + local_4, pt, 0x2d4u, 0x44u, 0x0045c190u, 0, 0, 0, 0);
    M32(0x021e7174u) = r;
    r = mkw(3, 0x301u, MI32(0x0051d2e8u + 4u * i74) + iVar5, MI32(0x0051d288u + 4u * i74) + iVar3 + local_4,
            pt, 0x2fcu, 0x44u, 0x0045c190u, 0, 0, 0, 0);
    M32(0x021e7178u) = r;
    r = mkw(3, 0x302u, (MI32(0x0051d4e0u + 4u * i74) - MI32(pt + 0x2dcu)) + MI32(pt + 0x2d4u) + iVar5,
            MI32(0x0051d2a0u + 4u * i74) + iVar3 + local_4, pt, 0x2d4u, 0x44u, 0x0045c190u, 0, 0, 0, 0);
    M32(0x021e717cu) = r;
    r = mkw(3, 0x303u, MI32(0x0051d2e8u + 4u * i74) + iVar5, MI32(0x0051d2a0u + 4u * i74) + iVar3 + local_4,
            pt, 0x2fcu, 0x44u, 0x0045c190u, 0, 0, 0, 0);
    M32(0x021e7180u) = r;
    r = mkw(3, 0x304u, (MI32(0x0051d4e0u + 4u * i74) - MI32(pt + 0x2dcu)) + MI32(pt + 0x2d4u) + iVar5,
            MI32(0x0051d2b8u + 4u * i74) + iVar3 + local_4, pt, 0x2d4u, 0x44u, 0x0045c190u, 0, 0, 0, 0);
    M32(0x021e7184u) = r;
    r = mkw(3, 0x305u, MI32(0x0051d2e8u + 4u * i74) + iVar5, MI32(0x0051d2b8u + 4u * i74) + iVar3 + local_4,
            pt, 0x2fcu, 0x44u, 0x0045c190u, 0, 0, 0, 0);
    M32(0x021e7188u) = r;
    r = mkw(3, 0x306u, (MI32(0x0051d4e0u + 4u * i74) - MI32(pt + 0x2dcu)) + MI32(pt + 0x2d4u) + iVar5,
            MI32(0x0051d2d0u + 4u * i74) + iVar3 + local_4, pt, 0x2d4u, 0x44u, 0x0045c190u, 0, 0, 0, 0);
    M32(0x021e718cu) = r;
    r = mkw(3, 0x307u, MI32(0x0051d2e8u + 4u * i74) + iVar5, MI32(0x0051d2d0u + 4u * i74) + iVar3 + local_4,
            pt, 0x2fcu, 0x44u, 0x0045c190u, 0, 0, 0, 0);
    M32(0x021e7190u) = r;
    uint32_t p12 = f499af0();
    M32(0x021e7194u) = p12;
    M32(p12) = 1;
    MI32(p12 + 0x10u) = MI32(0x0051c628u + 4u * i74) + iVar5;
    MI32(p12 + 0x14u) = MI32(0x0051c658u + 4u * i74) + iVar3;
    M32(p12 + 0x18u) = M32(0x0051d510u + 4u * i74);
    M32(p12 + 0x44u) = 0x0045ddf0u;
    M32(p12 + 0x1cu) = M32(0x0051d528u + 4u * i74);
    M32(p12 + 0x20u) = 0;
    M32(p12 + 0x24u) = 0;
    M32(p12 + 0x28u) = 0;
    M8(p12 + 0x39u) = 0x51;
    f499b40(p12);
}

/* 0x462260  Ghidra FUN_00462260  reference: functions/0x462260.c */
void f462260(void) {
    f438f80();
    f4517a0();
    f45a340();
    f456c40();
    uint32_t puVar3;
    int32_t iVar4, local_4, local_8;
    uint32_t i74 = M32(0x02191e74u);
    if (M16(0x0051a644u + 2u * M32(0x02191e70u)) == 0x280) {
        puVar3 = 0x0051f700u;
        iVar4 = 0x14;
        local_4 = -2;
        local_8 = 0xc;
    } else {
        puVar3 = 0x005205b0u;
        iVar4 = 0x19;
        local_4 = 2;
        local_8 = 0x13;
    }
    f438f80();
    int32_t iVar1 = MI32(0x0051bfe0u + 4u * i74);
    int32_t iVar2 = MI32(0x0051bfc8u + 4u * i74);
    f459cc0((uint32_t)(MI32(0x0051d1b0u + 4u * i74) + iVar2), (uint32_t)(MI32(0x0051d1c8u + 4u * i74) + iVar1),
            M32(0x0051d1e0u + 4u * i74), M32(0x0051d1f8u + 4u * i74));
    f4a23b0(0x50c8c8c8u);
    f4a1f50((uint32_t)(MI32(0x0051d228u + 4u * i74) + iVar2), (uint32_t)(MI32(0x0051d240u + 4u * i74) + iVar1),
            M32(0x0051d258u + 4u * i74), M32(0x0051d270u + 4u * i74));
    f45a040((uint32_t)(MI32(0x0051d228u + 4u * i74) + iVar2), (uint32_t)(MI32(0x0051d240u + 4u * i74) + iVar1),
            M32(0x0051d258u + 4u * i74), M32(0x0051d270u + 4u * i74));
    f4a23b0(0xffffffffu);
    f4a2430(M32(0x021e7134u));
    f4a2550(3);
    f4a1f00(iVar2, MI32(0x0051d210u + 4u * i74) + iVar1, M32(0x00535a44u));
    f4a2430(M32(0x021e7130u));
    int32_t st = 0;
    uint32_t pc = 0x00535fe0u;
    do {
        f4a1f00(iVar2, MI32(0x0051d288u + 4u * (uint32_t)(st + (int32_t)i74)) + iVar1, M8(pc));
        f4a2500(M32(0x021920e8u + 4u * M32(puVar3 + 0x2e4u)));
        f4a25c0(M32(puVar3 + 0x2e8u), M32(puVar3 + 0x2ecu),
                MI32(0x0051d4e0u + 4u * i74) + iVar2,
                MI32(0x0051d288u + 4u * (uint32_t)(st + (int32_t)i74)) + iVar1 + iVar4, 2,
                MI32(puVar3 + 0x2f4u) - MI32(puVar3 + 0x2ecu),
                MI32(0x0051d2e8u + 4u * i74) - MI32(0x0051d4e0u + 4u * i74),
                MI32(puVar3 + 0x2f4u) - MI32(puVar3 + 0x2ecu));
        pc = pc + 1u;
        st = st + 6;
    } while (pc < 0x00535ff0u);
    f4a23b0(0xfff0d469u);
    f4a1f50((uint32_t)(MI32(0x0051d4e0u + 4u * i74) + 1 + iVar2),
            (uint32_t)(MI32(0x0051d288u + 4u * i74) + iVar1 + 3 + iVar4),
            (uint32_t)((int32_t)(((uint32_t)(MI32(0x0051d2e8u + 4u * i74) - MI32(0x0051d4e0u + 4u * i74) - 2)) * (uint32_t)M8(0x0239ab9bu)) / 0x70),
            (uint32_t)local_8);
    f4a1f50((uint32_t)(MI32(0x0051d4e0u + 4u * i74) + 1 + iVar2),
            (uint32_t)(MI32(0x0051d2a0u + 4u * i74) + iVar1 + 3 + iVar4),
            (uint32_t)((int32_t)(((uint32_t)(MI32(0x0051d2e8u + 4u * i74) - MI32(0x0051d4e0u + 4u * i74) - 2)) * (uint32_t)M8(0x0239ab9au)) / 0x70),
            (uint32_t)local_8);
    f4a1f50((uint32_t)(MI32(0x0051d4e0u + 4u * i74) + 1 + iVar2),
            (uint32_t)(MI32(0x0051d2b8u + 4u * i74) + iVar1 + 3 + iVar4),
            (uint32_t)((int32_t)(((uint32_t)(MI32(0x0051d2e8u + 4u * i74) - MI32(0x0051d4e0u + 4u * i74) - 2)) * (uint32_t)M8(0x0239ab9cu)) / 0x70),
            (uint32_t)local_8);
    f4a1f50((uint32_t)(MI32(0x0051d4e0u + 4u * i74) + 1 + iVar2),
            (uint32_t)(MI32(0x0051d2d0u + 4u * i74) + iVar1 + 3 + iVar4),
            (uint32_t)((MI32(0x0051d2e8u + 4u * i74) - MI32(0x0051d4e0u + 4u * i74) - 2) * (int32_t)M8(0x02399e07u) / 5),
            (uint32_t)local_8);
    f4a23b0(0xffffffffu);
    f4a1f00(iVar2, MI32(0x0051d2d0u + 4u * i74) + iVar1 + local_4 + iVar4, M32(0x00536254u + 4u * M8(0x02399e07u)));
    if (M8(0x0239ab9bu) == 0) {
        M32(M32(0x021e7174u) + 4u) = 3;
    } else if (MI32(M32(0x021e7174u) + 4u) == 3) {
        M32(M32(0x021e7174u) + 4u) = 0;
    }
    if (M8(0x0239ab9bu) == 0x70) {
        M32(M32(0x021e7178u) + 4u) = 3;
    } else if (MI32(M32(0x021e7178u) + 4u) == 3) {
        M32(M32(0x021e7178u) + 4u) = 0;
    }
    if (M8(0x0239ab9au) == 0) {
        M32(M32(0x021e717cu) + 4u) = 3;
    } else if (MI32(M32(0x021e717cu) + 4u) == 3) {
        M32(M32(0x021e717cu) + 4u) = 0;
    }
    if (M8(0x0239ab9au) == 0x70) {
        M32(M32(0x021e7180u) + 4u) = 3;
    } else if (MI32(M32(0x021e7180u) + 4u) == 3) {
        M32(M32(0x021e7180u) + 4u) = 0;
    }
    if (M8(0x0239ab9cu) == 0) {
        M32(M32(0x021e7184u) + 4u) = 3;
    } else if (MI32(M32(0x021e7184u) + 4u) == 3) {
        M32(M32(0x021e7184u) + 4u) = 0;
    }
    if (M8(0x0239ab9cu) == 0x70) {
        M32(M32(0x021e7188u) + 4u) = 3;
    } else if (MI32(M32(0x021e7188u) + 4u) == 3) {
        M32(M32(0x021e7188u) + 4u) = 0;
    }
    if (M8(0x02399e07u) == 0) {
        M32(M32(0x021e718cu) + 4u) = 3;
    } else if (MI32(M32(0x021e718cu) + 4u) == 3) {
        M32(M32(0x021e718cu) + 4u) = 0;
    }
    if (M8(0x02399e07u) == 5) {
        M32(M32(0x021e7190u) + 4u) = 3;
    }
    if (MI32(M32(0x021e7190u) + 4u) == 3) {
        M32(M32(0x021e7190u) + 4u) = 0;
    }
}

/* 0x462750  Ghidra FUN_00462750  reference: functions/0x462750.c */
void f462750(void) {
    /* The table at 0x51a644 is read as 2-byte entries; this stride is not confirmed (see notes). */
    uint32_t p1 = 0x0051f700u;
    if (M16(0x0051a644u + 2u * M32(0x02191e70u)) != 0x280u) {
        p1 = 0x005205b0u;
    }
    uint32_t n = f499af0();
    M32(0x005606f8u) = n;
    M32(n) = 0;
    M32(n + 0x2cu) = 0x42eu;
    M32(n + 0x10u) = M32(0x0051caa8u + 4u * M32(0x02191e74u));
    M32(n + 0x14u) = M32(0x0051cac0u + 4u * M32(0x02191e74u));
    M32(n + 0x18u) = M32(p1 + 0x868u) - M32(p1 + 0x860u);
    M32(n + 0x1cu) = M32(p1 + 0x86cu) - M32(p1 + 0x864u);
    M32(n + 0x20u) = M32(0x021920e8u + 4u * M32(p1 + 0x85cu));
    M32(n + 0x24u) = M32(p1 + 0x860u);
    M32(n + 0x28u) = M32(p1 + 0x864u);
    M32(n + 0x3cu) = 0x0045bc40u;
    M32(n + 0x48u) = 0x0045bdd0u;
    f499b40(n);
}

/* 0x462840  Ghidra FUN_00462840  reference: functions/0x462840.c */
void f462840(void) {
    uint32_t pt;
    int32_t local_4, iVar2, iVar3;
    if (M16(0x0051a644u + 2u * M32(0x02191e70u)) == 0x280) {
        pt = 0x0051f700u;
        local_4 = 0x88;
        iVar2 = 0x15;
        iVar3 = 0xf;
    } else {
        pt = 0x005205b0u;
        local_4 = 0xde;
        iVar2 = 0x21;
        iVar3 = 0x1a;
    }
    M32(0x021e7160u) = 0;
    M32(0x021e7164u) = 0;
    MI32(0x00560770u) = MI32(0x0051a634u) - iVar3;
    for (int32_t i = 0; i < 10; i++) {
        MI32(0x005608c8u + 4u * (uint32_t)i) = 1;
    }
    M32(0x005608c8u) = 0;
    for (int32_t i = 0; i < 10; i++) {
        MI32(0x005608f0u + 4u * (uint32_t)i) = MI32(0x00560770u);
    }
    MI32(0x00560764u) = iVar2 * 10;
    MI32(0x0056076cu) = (MI32(0x0051a638u) + iVar2 * -10) - local_4;
    MI32(0x00560768u) = iVar3;
    static const uint32_t ids[10] = {0x44c, 0x44d, 0x44e, 0x44f, 0x450, 0x451, 0x452, 0x453, 0x454, 0x455};
    static const uint32_t hs[10] = {0x0045dd00u, 0x0045dd10u, 0x0045dd20u, 0x0045dc20u, 0x0045db30u,
                                    0x0045da40u, 0x0045dc70u, 0x0045dc60u, 0x0045dc90u, 0x0045dc80u};
    for (int32_t i = 0; i < 10; i++) {
        int32_t yy = MI32(0x0051a638u) + iVar2 * (i - 10) - local_4;
        uint32_t r = mkw(0, ids[i], MI32(0x0051a634u) - iVar3, yy, pt, 0xccu, 0x48u, hs[i], 0, 0, 0, 0);
        M32(0x005607d8u + 4u * (uint32_t)i) = r;
        M32(r + 4u) = 3;
    }
}

/* 0x4630e0  Ghidra FUN_004630e0  reference: functions/0x4630e0.c */
void f4630e0(void) {
    int32_t iVar1, iVar4, local_4, local_8;
    uint32_t puVar5;
    if (M16(0x0051a644u + 2u * M32(0x02191e70u)) == 0x280) {
        iVar1 = 0x16;
        puVar5 = 0x0051f700u;
        iVar4 = -0x71;
        local_8 = 0x9a;
        local_4 = 0x16;
    } else {
        local_4 = 0x21;
        puVar5 = 0x005205b0u;
        iVar1 = 0x21;
        iVar4 = -0xb6;
        local_8 = 0xfe;
    }
    uint32_t pl = M8(0x02378c6cu) * 0x160cu;
    int32_t cnt = (int32_t)M8(0x0237f497u + pl);
    MI32(0x00560754u) = iVar1 * cnt;
    MI32(0x0056075cu) = ((MI32(0x0051a638u) - (cnt - 1) * iVar1) - local_8);
    MI32(0x00560758u) = iVar4 + 0xd0;
    M32(0x00560760u) = 0;
    M32(0x021e7168u) = 0;
    M32(0x021e716cu) = 0;
    int32_t y = 0;
    int32_t i6 = 0;
    do {
        uint32_t p = f499af0();
        M32(0x005607b0u + 4u * (uint32_t)i6) = p;
        M32(p) = 0;
        M32(p + 4u) = 3;
        MI32(p + 0x2cu) = i6 + 0x47e;
        MI32(p + 0x18u) = MI32(puVar5 + 0x534u) - MI32(puVar5 + 0x52cu);
        MI32(p + 0x1cu) = MI32(puVar5 + 0x538u) - MI32(puVar5 + 0x530u);
        MI32(p + 0x10u) = iVar4;
        MI32(p + 0x14u) = (MI32(0x0051a638u) - y) - local_8;
        M32(p + 0x20u) = M32(0x021920e8u + 4u * M32(puVar5 + 0x528u));
        M32(p + 0x24u) = M32(puVar5 + 0x52cu);
        M32(p + 0x28u) = M32(puVar5 + 0x530u);
        M32(p + 0x48u) = 0x0045dca0u;
        MI32(0x005608a0u + 4u * (uint32_t)i6) = iVar4;
        M32(0x00560878u + 4u * (uint32_t)i6) = 1;
        f499b40(p);
        i6 = i6 + 1;
        y = y + local_4;
    } while (i6 < 8);
    pl = M8(0x02378c6cu) * 0x160cu;
    uint32_t uVar3 = M8(0x0237f493u + pl);
    if (uVar3 != 0xff) {
        uint32_t iVar4b = M8(0x02378c6cu);
        uint32_t iOff = 0;
        do {
            uint32_t iVar7 = iOff;
            if (((M16(0x0237ff02u + pl + uVar3 * 0x24u) >> 10) < 0xfeu) &&
                ((M16(0x0237ff02u + pl + uVar3 * 0x24u) >> 10) != 0x35u)) {
                iVar7 = iOff + 4u;
                M32(M32(0x005607b0u + iOff) + 0x2cu) = uVar3;
                M32(M32(0x005607b0u + iOff) + 4u) = 0;
                iVar4b = M8(0x02378c6cu);
                M32(0x00560878u + iOff) = 0;
            }
            pl = iVar4b * 0x160cu;
            uVar3 = M8(0x0237ff01u + pl + uVar3 * 0x24u);
            iOff = iVar7;
        } while (uVar3 != 0xff);
    }
}

/* 0x463330  Ghidra FUN_00463330  reference: functions/0x463330.c */
void f463330(void) {
    uint32_t uVar3 = M8(0x023a383au);
    int32_t iVar1, iVar4, local_8, local_c;
    uint32_t puVar6;
    if (M16(0x0051a644u + 2u * M32(0x02191e70u)) == 0x280) {
        iVar1 = 0x16;
        puVar6 = 0x0051f700u;
        iVar4 = -0x71;
        local_c = 0x9a;
        local_8 = 0x16;
    } else {
        local_8 = 0x21;
        puVar6 = 0x005205b0u;
        iVar1 = 0x21;
        iVar4 = -0xb6;
        local_c = 0xfe;
    }
    MI32(0x00560744u) = iVar1 * (int32_t)uVar3;
    MI32(0x0056074cu) = (MI32(0x0051a638u) - ((int32_t)uVar3 - 1) * iVar1) - local_c;
    MI32(0x00560748u) = iVar4 + 0xd0;
    M32(0x00560750u) = 0;
    M32(0x0051a9c0u) = 0;
    M32(0x021e7170u) = 0;
    if (uVar3 != 0) {
        int32_t iVar5 = 0;
        int32_t y = 0;
        do {
            uint32_t p = f499af0();
            M32(0x00560774u + 4u * (uint32_t)iVar5) = p;
            M32(p) = 0;
            MI32(p + 0x2cu) = iVar5;
            MI32(p + 0x18u) = MI32(puVar6 + 0x55cu) - MI32(puVar6 + 0x554u);
            MI32(p + 0x1cu) = MI32(puVar6 + 0x560u) - MI32(puVar6 + 0x558u);
            MI32(p + 0x10u) = iVar4;
            MI32(p + 0x14u) = (MI32(0x0051a638u) - y) - local_c;
            M32(p + 0x20u) = M32(0x021920e8u + 4u * M32(puVar6 + 0x550u));
            M32(p + 0x24u) = M32(puVar6 + 0x554u);
            M32(p + 0x28u) = M32(puVar6 + 0x558u);
            M32(p + 0x48u) = 0x0045dcc0u;
            M32(p + 4u) = 0;
            M32(0x00560800u + 4u * (uint32_t)iVar5) = 0;
            MI32(0x0056083cu + 4u * (uint32_t)iVar5) = iVar4;
            f499b40(p);
            iVar5 = iVar5 + 1;
            y = y + local_8;
        } while (iVar5 < (int32_t)uVar3);
    }
}

uint32_t f4019b0();
/* 0x4634e0  Ghidra FUN_004634e0 : the point under a screen position. Builds the pick ray from the
   camera node (0x2191ff8) to 20000 units, clips it to the world box [-32768, 31743] in x and z, and
   tests it in 20 segments with 0x4019b0. Returns that function's result, or 0. */
int32_t f4634e0(uint32_t param_1, uint32_t param_2, uint32_t param_3) {
    const double lo = -32768.0, hi = 31743.0;
    float dir_x, dir_y, ox, oy, oz, ey, ez, dx, dy, dz;
    double inv, ex, w, h;
    uint32_t cam = M32(0x2191ff8u);
    int32_t i, hit;
    w = (double)MI32(0x51a634u);
    inv = (double)1.0f / (double)MF(0x51a824u);
    dir_x = (float)((((double)(int32_t)param_1 - w * (double)0.5f) * (double)640.0f / w) * (double)20000.0f * inv);
    h = (double)MI32(0x51a638u);
    dir_y = (float)((((double)(int32_t)param_2 - h * (double)0.5f) * (double)480.0f / h) * (double)20000.0f * inv);
    M8(0x53be48u) = 1;
    M32(0x4fe164u) = 0xffffffffu;
    ox = (float)((double)MF(cam + 0xc0u) * (double)51.2f);
    oy = (float)((double)MF(cam + 0xc4u) * (double)51.2f);
    oz = (float)((double)MF(cam + 0xc8u) * (double)51.2f);
#define AXIS(k) (int32_t)((double)dir_y * MF(cam + 0x90u + (k)) + (double)dir_x * MF(cam + 0x80u + (k)) \
                          + (double)MF(cam + 0xa0u + (k)) * (double)20000.0f)
    ex = (double)AXIS(0) + ox;
    ey = (float)((double)AXIS(4) + oy);
    ez = (float)((double)AXIS(8) + oz);
#undef AXIS
    /* move the near end into the box along x */
    if (!((double)ox >= lo) || !((double)ox <= hi)) {
        double limit = (double)ox >= lo ? hi : lo, k, d;
        if (limit == lo ? !(ex >= lo) : !(ex <= hi)) return 0;
        k = limit - ex;
        d = (double)ox - ex;
        ox = (float)limit;
        oy = (float)(((double)oy - ey) * k / d + ey);
        oz = (float)(((double)oz - ez) * k / d + ez);
    }
    /* the far end along x */
    if (!(ex >= lo) || !(ex <= hi)) {
        double limit = ex >= lo ? hi : lo, d;
        float k = (float)(limit - ox);
        d = ex - ox;
        ey = (float)(((double)ey - oy) * k / d + oy);
        ez = (float)(((double)ez - oz) * k / d + oz);
        ex = limit;
    }
    /* near end along z */
    if (!((double)oz >= lo) || !((double)oz <= hi)) {
        double limit = (double)oz >= lo ? hi : lo, k, d;
        if (limit == lo ? !((double)ez >= lo) : !((double)ez <= hi)) return 0;
        k = limit - ez;
        d = (double)oz - ez;
        oz = (float)limit;
        ox = (float)(((double)ox - ex) * k / d + ex);
        oy = (float)(((double)oy - ey) * k / d + ey);
    }
    /* far end along z */
    if (!((double)ez >= lo) || !((double)ez <= hi)) {
        double limit = (double)ez >= lo ? hi : lo, k, d;
        k = limit - oz;
        d = (double)ez - oz;
        ez = (float)limit;
        ex = (ex - ox) * k / d + ox;
        ey = (float)(((double)ey - oy) * k / d + oy);
    }
    dx = (float)(ex - ox);
    dy = (float)((double)ey - oy);
    dz = (float)((double)ez - oz);
    for (i = 0; i < 0x14; i++) {
        double t = (double)i * (double)0.05000000074505806f;
        M16(0x23b4334u) = 0;
        M16(0x23b434cu) = (uint16_t)(int32_t)((double)dx * t + ox);
        M16(0x23b434eu) = (uint16_t)(int32_t)((double)dy * t + oy);
        M16(0x23b4350u) = (uint16_t)(int32_t)(t * dz + oz);
        t = (double)(i + 1) * (double)0.05000000074505806f;
        M16(0x23b433au) = (uint16_t)(int32_t)((double)dx * t + ox);
        M16(0x23b433cu) = (uint16_t)(int32_t)((double)dy * t + oy);
        M16(0x23b433eu) = (uint16_t)(int32_t)(t * dz + oz);
        M16(0x23b4352u) = 0;
        M16(0x23b4354u) = 0;
        M16(0x23b4356u) = 0;
        M32(0x23b4358u) = 0;
        hit = (int32_t)f4019b0(0x23b4334u, param_3);
        if (hit != 0) {
            M8(0x53be48u) = 0;
            return hit;
        }
    }
    M8(0x53be48u) = 0;
    return 0;
}

/* 0x4639f0  Ghidra FUN_004639f0  reference: functions/0x4639f0.c */
void f4639f0(void) {
    uint32_t uVar2 = M8(0x0239bd72u);
    M32(0x021e71a8u) = 0;
    M32(0x021e71a4u) = 0;
    M8(0x005606c8u) = M8(0x02378c6cu);
    uint32_t pl = M8(0x005606c8u) * 0x160cu;
    int32_t x = (int32_t)(int8_t)M8(0x0239b378u);
    int32_t y = (int32_t)(int8_t)M8(0x0239b379u);
    if (0x21 < uVar2) {
        if (M32(0x0221eb50u + 4u * uVar2) == 0) {
            M32(0x021e71a4u) = 0;
            M32(0x021e71a8u) = 0;
        }
        M32(0x021e71a0u) = f4a1c90(M32(0x0219202cu + 4u * M8(0x02378c6cu)), 0, 0, 0, 0, 0x461c4000u);
        uint32_t obj = M32(0x021e71a0u);
        M32(obj + 8u) = uVar2 | 0xb1ec000u;
        M32(obj + 0x114u) = 0x40fffu;
        MF(obj + 0xc0u) = (float)(int8_t)M8(0x0237f478u + pl) * 20.0f;
        MF(obj + 0xc8u) = (float)(int8_t)M8(0x0237f479u + pl) * -20.0f;
        float f1 = (float)((int32_t)(int8_t)M8(0x00536480u + uVar2) << 7) * 0.01953125f;
        uint32_t mode = M8(0x0237f486u + pl);
        motion_core(obj, mode, x, y, f1);
        MF(obj + 0xc4u) = (float)(int16_t)M16(0x0237f47au + pl) * 0.01953125f;
        M32(obj + 0x20u) = 0;
        MF(obj + 0x30u) = (float)((int32_t)((mode + M8(0x0239b37au)) & 3u)) * 1.5707964f;
        M32(obj + 0x40u) = 0;
        M8(0x0051bfc0u) = 0xff;
        uint32_t uVar5 = M8(0x02380104u + (uint32_t)(x * 0x18 + (int32_t)pl + y));
        if (uVar5 < 0xfe && (uVar2 == 0x2b || uVar2 == 0x2c || uVar2 == 0x2e || uVar2 == 0x2f || uVar2 == 0x30 || uVar2 == 0x33) &&
            (M16(0x0237f4eeu + uVar5 * 0xcu + pl) >> 10) < 0xf) {
            MF(obj + 0xc4u) = MF(obj + 0xc4u) -
                (float)(int16_t)M16(0x00534f18u + 2u * (uint32_t)(M16(0x0237f4eeu + uVar5 * 0xcu + pl) >> 10)) * 0.0009765625f * 20.0f;
            M32(0x021e71acu) = M32(M32(0x0221efd0u + 4u * (M8(0x02378c6cu) * 0x390u + uVar5)) + 0x114u);
            M8(0x0051bfc0u) = uVar5;
            M32(M32(0x0221efd0u + 4u * (M8(0x02378c6cu) * 0x390u + uVar5)) + 0x114u) = 0x40fffu;
        }
        f44af70(uVar2, M8(0x02378c6cu), obj, 0, 0);
    }
    if (M32(0x0221eb50u + 4u * uVar2) == 0) {
        M32(0x021e71a4u) = 0;
        M32(0x021e71a8u) = 0;
    }
    M32(0x021e71a0u) = f4a1c90(M32(0x0219202cu + 4u * M8(0x02378c6cu)), 0, 0, 0, 0, 0x461c4000u);
    uint32_t obj2 = M32(0x021e71a0u);
    M32(obj2 + 8u) = uVar2 | 0xb1ec000u;
    M32(obj2 + 0x114u) = 0x40fffu;
    MF(obj2 + 0xc0u) = (float)(int8_t)M8(0x0237f478u + pl) * 20.0f;
    MF(obj2 + 0xc8u) = (float)(int8_t)M8(0x0237f479u + pl) * -20.0f;
    float f1b = (float)((int32_t)(int8_t)M8(0x00536480u + uVar2) << 7) * 0.01953125f;
    uint32_t modeb = M8(0x0237f486u + pl);
    motion_core(obj2, modeb, x, y, f1b);
    MF(obj2 + 0xc4u) = (float)(int16_t)M16(0x0237f47au + pl) * 0.01953125f;
    M32(obj2 + 0x20u) = 0;
    MF(obj2 + 0x30u) = (float)((int32_t)((modeb + M8(0x0239b37au)) & 3u)) * 1.5707964f;
    M32(obj2 + 0x40u) = 0;
    f44a2a0(uVar2, M8(0x02378c6cu), obj2, 0, 0);
}

/* 0x464030  Ghidra FUN_00464030  reference: functions/0x464030.c */
void f464030(void) {
    M32(0x00561484u) = 0xffffffffu;
    M32(0x021e71a4u) = 0;
    if (M32(0x021e71a0u) != 0) {
        if (M32(M32(0x021e71a0u) + 0x18u) != 0) {
            f49ec50(M32(M32(0x021e71a0u) + 0x18u));
        }
        f4a2250(M32(0x021e71a0u));
        f4a2130(M32(0x021e71a0u));
        M32(0x021e71a0u) = 0;
        if (M8(0x0051bfc0u) < 0xfe) {
            /* (&DAT_0221efd0)[DAT_02378c6c * 0x390 + DAT_0051bfc0] + 0x114 = DAT_021e71ac */
            uint32_t slot = M32(0x0221efd0u + 4u * ((uint32_t)M8(0x02378c6cu) * 0x390u + M8(0x0051bfc0u)));
            M32(slot + 0x114u) = M32(0x021e71acu);
            M8(0x0051bfc0u) = 0xff;
        }
    }
}

/* 0x4640c0  Ghidra FUN_004640c0  reference: functions/0x4640c0.c */
void f4640c0(void) {
    uint32_t obj = M32(0x021e71a0u);
    uint32_t uVar4 = M8(0x0239bd72u);
    uint32_t pl = M8(0x005606c8u) * 0x160cu;
    int32_t x = (int32_t)(int8_t)M8(0x0239b378u);
    int32_t y = (int32_t)(int8_t)M8(0x0239b379u);
    MF(obj + 0xc0u) = (float)(int8_t)M8(0x0237f478u + pl) * 20.0f;
    MF(obj + 0xc8u) = (float)(int8_t)M8(0x0237f479u + pl) * -20.0f;
    float f1 = (float)((int32_t)(int8_t)M8(0x00536480u + uVar4) << 7) * 0.01953125f;
    uint32_t mode = M8(0x0237f486u + pl);
    motion_core(obj, mode, x, y, f1);
    MF(obj + 0xc4u) = (float)(int16_t)M16(0x0237f47au + pl) * 0.01953125f;
    M32(obj + 0x20u) = 0;
    MF(obj + 0x30u) = (float)((int32_t)((mode + M8(0x0239b37au)) & 3u)) * 1.5707964f;
    if (0x21 < uVar4) {
        if ((int32_t)M8(0x0051bfc0u) < 0xfe) {
            M32(M32(0x0221efd0u + 4u * ((uint32_t)M8(0x02378c6cu) * 0x390u + M8(0x0051bfc0u))) + 0x114u) = M32(0x021e71acu);
            M8(0x0051bfc0u) = 0xff;
        }
        uint32_t uVar5 = M8(0x02380104u + (uint32_t)(x * 0x18 + (int32_t)pl + y));
        if (uVar5 < 0xfe && (uVar4 == 0x2b || uVar4 == 0x2c || uVar4 == 0x2e || uVar4 == 0x2f || uVar4 == 0x30 || uVar4 == 0x33) &&
            (M16(0x0237f4eeu + uVar5 * 0xcu + pl) >> 10) < 0xf) {
            MF(obj + 0xc4u) = MF(obj + 0xc4u) -
                (float)(int16_t)M16(0x00534f18u + 2u * (uint32_t)(M16(0x0237f4eeu + uVar5 * 0xcu + pl) >> 10)) * 0.0009765625f * 20.0f;
            M32(0x021e71acu) = M32(M32(0x0221efd0u + 4u * (M8(0x02378c6cu) * 0x390u + uVar5)) + 0x114u);
            M8(0x0051bfc0u) = uVar5;
            M32(M32(0x0221efd0u + 4u * (M8(0x02378c6cu) * 0x390u + uVar5)) + 0x114u) = 0x40fffu;
        }
    }
}

/* 0x464430  Ghidra FUN_00464430  reference: functions/0x464430.c */
void f464430(void) {
    if (M32(0x021e71a4u) == 1) {
        int32_t iVar1 = (int32_t)f4a02d0(MI32(0x02219b10u) - MI32(0x005606c4u),
                                         MI32(0x02219b14u) - MI32(0x005606c0u));
        uint32_t uVar2 = ((uint32_t)(0x600 - iVar1) >> 10) & 3u;
        if (M32(0x021e71a8u) != uVar2) {
            M32(0x021e71a8u) = uVar2;
            f486140(uVar2);
        }
    }
}

/* 0x464490  Ghidra FUN_00464490  reference: functions/0x464490.c
 * Per-frame update of the building models of all four players: picks the damage frame of each model from its hit
 * points (and swaps in the ruin model when it is destroyed), turns the watch figures towards the enemy, emits
 * dust, smoke and fire particles, and in the second part emits the clouds over a castle that is under a spell. */
static void part_base(uint32_t p, uint32_t vy, uint32_t s64, uint32_t s68, uint8_t a) {
    M32(p + 0x4c) = 0; M32(p + 0x50) = vy; M32(p + 0x54) = 0; M32(p + 0x58) = 0; M32(p + 0x5c) = 0; M32(p + 0x60) = 0;
    M32(p + 0x64) = s64; M32(p + 0x68) = s68;
    M8(p + 0x6f) = a; M8(p + 0x6e) = 0; M8(p + 0x6d) = 0; M8(p + 0x6c) = 0;
    M32(p + 0x70) = 0; M32(p + 0x74) = 0;
}

static void part_colour(uint32_t p, uint32_t table) {
    M8(p + 0x1e) = M8(table); M8(p + 0x1d) = M8(table + 1); M8(p + 0x1c) = M8(table + 2);
}

/* Puts a particle at the model, offset at random by up to half the type's spread. */
static void part_scatter(uint32_t p, uint32_t node, uint32_t type, float spread, float y) {
    int32_t r = (int32_t)f411ef0() - 0x4000;
    MF(p + 8) = (float)((double)r * (double)(int8_t)M8(0x536480 + type) * (double)spread + (double)MF(node + 0xc0));
    MF(p + 0xc) = y;
}

static void part_scatter_z(uint32_t p, uint32_t node, int32_t r, uint32_t type, float spread) {
    MF(p + 0x10) = (float)((double)r * (double)(int8_t)M8(0x536480 + type) * (double)spread + (double)MF(node + 0xc8));
}

/* Attaches a fresh copy of ruin model `model` in place of `old` (the extra figure above it when `extra`). */
static uint32_t ruin_node(uint32_t model, uint32_t parent, uint32_t player) {
    uint32_t n = f4a1c10(f4a1d80(model), parent, 0, 0, 0, 0, 0x461c4000);
    M32(n + 0xe0) = 0x4304e0;
    M32(n + 0xd8) |= 0x30080;
    M8(n + 0xff) = 0x78; M8(n + 0xfe) = 0; M8(n + 0xfd) = 0; M8(n + 0xfc) = 0;
    M32(n + 0x108) = 0x218f008 + player * 24;
    return n;
}

static void swap_model(uint32_t slot, uint32_t player, uint32_t frame, uint32_t old, int extra) {
    if (M32(0x221d950 + 4 * frame) == 0) {
        M32(0x221f2f0 + 4 * slot) = 0;
    } else {
        uint32_t n = ruin_node(M32(0x221d950 + 4 * frame), M32(0x219203c + 4 * player), player);
        M32(0x221f2f0 + 4 * slot) = n;
        M32(n + 0xc0) = M32(old + 0xc0); M32(n + 0xc4) = M32(old + 0xc4); M32(n + 0xc8) = M32(old + 0xc8);
        M32(n + 0x20) = M32(old + 0x20); M32(n + 0x30) = M32(old + 0x30); M32(n + 0x40) = M32(old + 0x40);
        if (extra) {
            uint32_t e = ruin_node(M32(0x221dd10), n, player);
            M32(e + 0xc0) = 0; M32(e + 0xc4) = 0xc144a7f0; M32(e + 0xc8) = 0xc08a76c9;
            M32(e + 0x20) = 0; M32(e + 0x30) = 0; M32(e + 0x40) = 0;
        }
    }
    if (M32(old + 0x18) != 0) f49ec50(M32(old + 0x18));
    f4a2250(old);
    f4a2130(old);
}

/* Turns the figure on top of a gun tower towards `angle` while it is healthy, hides it when badly damaged. */
static void tower_figure(uint32_t slot, int32_t health, int32_t limit, float angle) {
    uint32_t f = M32(M32(0x221efd0 + 4 * slot) + 0x18);
    if (f == 0) return;
    if (health < limit) {
        M32(f + 0xd8) |= 0x10;
        return;
    }
    M32(f + 0xd8) &= 0xffffffefu;
    uint32_t v = M32(M32(M32(0x221efd0 + 4 * slot) + 0x18) + 8), frame = v & 0x7ff;
    if (0xf5 < frame && frame < 0x101) {
        frame++;
        if (0x100 < frame) frame = 0xf6;
        M32(M32(M32(0x221efd0 + 4 * slot) + 0x18) + 8) = v & 0xfffff800;
        M32(M32(M32(0x221efd0 + 4 * slot) + 0x18) + 8) |= frame;
    }
    MF(M32(M32(0x221efd0 + 4 * slot) + 0x18) + 0x30) =
        (float)((double)angle - (double)MF(M32(0x221efd0 + 4 * slot) + 0x30));
}

/* Random position beside a castle, on the side it faces (rec[0xe]): `along` runs along the wall, `out` away. */
static void cloud_pos(uint32_t rec, int32_t along, int32_t out, float *x, float *z) {
    float fx = *x, fz = *z;
    switch (M8(rec + 0xe)) {
    case 0: fx = (float)((double)along + fx); fz = (float)((double)fz - out); break;
    case 1: fx = (float)((double)fx - out); fz = (float)((double)fz - along); break;
    case 2: fx = (float)((double)fx - along); fz = (float)((double)out + fz); break;
    case 3: fx = (float)((double)out + fx); fz = (float)((double)along + fz); break;
    }
    *x = fx; *z = fz;
}

static void cloud(uint32_t rec, uint32_t life, uint32_t kind, uint32_t sx, uint32_t sy, uint8_t alpha1f, float drop,
                  uint32_t colour, uint32_t s64, uint32_t s68, uint8_t alpha6f) {
    uint32_t p = f4a8e60();
    if (p == 0) return;
    float x = (float)((double)(int8_t)M8(rec) * 20.0);
    float z = (float)((double)(int8_t)M8(rec + 1) * -20.0);
    int32_t along = (int32_t)f411ef0() % 0xa0;
    int32_t out = (int32_t)f411ef0() % 0x78;
    cloud_pos(rec, along, out, &x, &z);
    int32_t h = MI16(rec + 2);
    M32(p + 0x48) = M32(0x2378c54) + life;
    MF(p + 0x10) = z;
    MF(p + 8) = x;
    M32(p + 0x20) = kind;
    M32(p + 0x14) = sx;
    M32(p + 0x18) = sy;
    M8(p + 0x1f) = alpha1f;
    MF(p + 0xc) = (float)((double)h * 0.01953125 - (double)drop);
    part_colour(p, colour);
    part_base(p, 0, s64, s68, alpha6f);
    f4a8e80(p);
}

void f464490(void) {
    int burning = 0;
    uint8_t weather = M8(0x2399975 + (uint32_t)((int8_t)M8(0x2378c77) * 0x144));
    if (weather != 2) {
        uint32_t t = M32(0x2378c58) & 0x1fff;
        if ((0x12c0 < t && t < 0x1d40) || weather == 3) burning = 1;
    }
    uint32_t wind = (uint32_t)(MI32(0x2378c54) >> 5) & 0xff;
    float angle = (float)(atan2((double)MI32(0x2384c64 + wind * 8) + (double)MI32(0x239986c),
                                (double)MI32(0x2399868) - (double)MI32(0x2384c60 + wind * 8)) + (double)3.1415927f);
    int32_t player;
    for (player = 0; player < 4; player++) {
        uint32_t rec = (uint32_t)player * 0x160c;
        uint32_t next = M8(0x237f48c + rec);
        float ground = (float)((double)MI16(0x237f47a + rec) * 0.01953125);
        while (next != 0xff) {
            int ruined = 0;
            uint32_t cell = rec + next * 12;
            uint32_t word = M16(0x237f4ee + cell);
            uint32_t type = word >> 10;
            uint32_t slot = next + (uint32_t)player * 0x390;
            if ((M16(0x237f4f0 + cell) & 0xc000) == 0x4000) {
                if (M32(0x221efd0 + 4 * slot) != 0) {
                    int32_t rise = (int32_t)((M16(0x237f4f0 + cell) & 0xfff) << 8) /
                                   ((int32_t)MI16(0x535090 + type * 2) << 4);
                    MF(M32(0x221efd0 + 4 * slot) + 0xc4) =
                        (float)((double)rise * (double)MF(0x51d7a8 + type * 4) * (double)0.00390625f + (double)ground);
                    uint32_t p = f4a8e60();
                    if (p != 0) {
                        M32(p + 0x48) = M32(0x2378c54) + 0x1e;
                        part_scatter(p, M32(0x221efd0 + 4 * slot), type, 0.000225f, (float)((double)ground - (double)0.3f));
                        int32_t r = (int32_t)f411ef0() - 0x4000;
                        M32(p + 0x20) = 0x10; M32(p + 0x14) = 0x3f000000; M32(p + 0x18) = 0x3f000000; M8(p + 0x1f) = 0xf0;
                        part_scatter_z(p, M32(0x221efd0 + 4 * slot), r, type, 0.000225f);
                        part_colour(p, 0x51a44b);
                        part_base(p, 0, 0x3e99999a, 0x3e99999a, 0xf8);
                        f4a8e80(p);
                    }
                    if (M32(0x221efd0 + 4 * slot) != 0) {
                        int32_t dur = M8(0x53516c + type);
                        int32_t hp = M8(0x237f4f2 + cell);
                        int32_t step = 0x100 / (MI32(0x52f754 + type * 8) + 1);
                        M32(M32(0x221efd0 + 4 * slot) + 8) &= 0xfffff800;
                        int32_t dmg = ((int32_t)((uint32_t)(hp - (((0x100 - rise) * dur) >> 8) + dur) * 0x100) / dur -
                                       (step >> 1)) / step;
                        if (dmg == MI32(0x52f754 + type * 8))
                            M32(M32(0x221efd0 + 4 * slot) + 8) |= type;
                        else
                            M32(M32(0x221efd0 + 4 * slot) + 8) |=
                                (uint32_t)(MI32(0x52f750 + type * 8) - dmg - 1 + MI32(0x52f754 + type * 8));
                    }
                }
            } else {
                int32_t health = (int32_t)(((uint32_t)M8(0x237f4f2 + cell) << 8) / M8(0x53516c + type));
                int32_t frames = MI32(0x52f754 + type * 8);
                if (M32(0x221efd0 + 4 * slot) != 0) {
                    uint32_t node = M32(0x221efd0 + 4 * slot);
                    uint32_t before = M32(node + 8);
                    M32(node + 8) = before & 0xfffff800;
                    int32_t dmg = health / (0x100 / (frames + 1));
                    if (dmg < MI32(0x52f754 + type * 8)) {
                        M32(M32(0x221efd0 + 4 * slot) + 8) |=
                            (uint32_t)(MI32(0x52f750 + type * 8) - dmg - 1 + MI32(0x52f754 + type * 8));
                        if (health < 0x80) {
                            health >>= 3;
                            int32_t every = health < 2 ? 2 : health;
                            uint32_t p;
                            if (MI32(0x2378c54) % every == 0 && (p = f4a8e60()) != 0) {
                                M32(p + 0x48) = M32(0x2378c54) + 0x1e;
                                part_scatter(p, M32(0x221efd0 + 4 * slot), type, 0.000125f,
                                             (float)((double)ground - (double)0.3f));
                                int32_t r = (int32_t)f411ef0() - 0x4000;
                                M32(p + 0x20) = 0x10; M32(p + 0x14) = 0x3f000000; M32(p + 0x18) = 0x3f000000;
                                M8(p + 0x1f) = 0xf0;
                                part_scatter_z(p, M32(0x221efd0 + 4 * slot), r, type, 0.000125f);
                                part_colour(p, 0x51a457);
                                part_base(p, 0xbecccccd, 0x3e4ccccd, 0x3e4ccccd, 0xf8);
                                f4a8e80(p);
                            }
                        }
                    } else {
                        ruined = 1;
                        M32(M32(0x221efd0 + 4 * slot) + 8) |= type;
                    }
                    if (M32(M32(0x221efd0 + 4 * slot) + 8) != before) {
                        uint32_t old = M32(0x221f2f0 + 4 * slot);
                        if (M32(M32(0x221efd0 + 4 * slot) + 8) == (type | 0xb1ec000)) {
                            if (old != 0) swap_model(slot, (uint32_t)player, type, old, type == 0x19);
                        } else if (old != 0) {
                            uint32_t frame = (uint32_t)(MI32(0x52f750 + type * 8) - dmg - 1 + MI32(0x52f754 + type * 8));
                            swap_model(slot, (uint32_t)player, frame, old, 0xdf < (int32_t)frame && (int32_t)frame < 0xe3);
                        }
                    }
                    switch (type) {
                    case 0xf:
                    case 0x18:
                        tower_figure(slot, health, 0x80, angle);
                        break;
                    case 0x10: {
                        uint32_t p;
                        if (MI32(0x2378c54) % 3 == 0 && (p = f4a8e60()) != 0) {
                            M32(p + 0x48) = M32(0x2378c54) + 0x2d;
                            part_scatter(p, M32(0x221efd0 + 4 * slot), type, 0.00012f,
                                         (float)((double)ground + (double)0.3f));
                            int32_t r = (int32_t)f411ef0() - 0x4000;
                            M32(p + 0x20) = 0x10; M32(p + 0x14) = 0x3f800000; M32(p + 0x18) = 0x3f800000;
                            M8(p + 0x1f) = 0xb5;
                            part_scatter_z(p, M32(0x221efd0 + 4 * slot), r, type, 0.00012f);
                            part_colour(p, 0x51a478);
                            part_base(p, 0xbe99999a, 0x3dcccccd, 0x3dcccccd, 0xfc);
                            f4a8e80(p);
                        }
                        break;
                    }
                    case 0x1d:
                        tower_figure(slot, health, 0x9a, angle);
                        break;
                    }
                }
            }
            uint32_t glow = M32(0x221f610 + 4 * slot);
            if (glow != 0) {
                M32(glow + 0xd8) = (burning && ruined) ? M32(glow + 0xd8) & 0xffffffefu : M32(glow + 0xd8) | 0x10;
            }
            next = M8(0x237f4ed + cell);
        }
        uint32_t man = M8(0x237f493 + rec);
        while (man != 0xff) {
            uint32_t slot = (uint32_t)player * 0x390 + man;
            uint32_t node = M32(0x221fd40 + 4 * slot);
            if (node != 0) {
                uint32_t type = M16(0x237ff02 + man * 0x24 + rec) >> 10;
                if (type == 0x23 || type == 0x25) {
                    uint32_t pos = M32(M32(node + 0x18) + 0x18);
                    uint32_t cam = M32(0x2191ff8);
                    double dx = (double)MF(pos + 0xb0) - (double)MF(cam + 0xb0);
                    double dy = (double)MF(pos + 0xb4) - (double)MF(cam + 0xb4);
                    double dz = (double)MF(pos + 0xb8) - (double)MF(cam + 0xb8);
                    float x = (float)((dx * MF(cam + 0x80) + dy * MF(cam + 0x90)) + dz * MF(cam + 0xa0));
                    float y = (float)((dy * MF(cam + 0x94) + dx * MF(cam + 0x84)) + dz * MF(cam + 0xa4));
                    double z = (dy * MF(cam + 0x98) + dx * MF(cam + 0x88)) + dz * MF(cam + 0xa8);
                    uint32_t p = M32(0x221fda8 + 4 * slot);
                    if (p != 0) {
                        MF(p + 8) = x;
                        M32(p + 0x48) = M32(0x2378c54) + 2;
                        MF(p + 0xc) = (float)((double)y - (double)0.35f);
                        MF(p + 0x10) = (float)z;
                        uint8_t c = 0;
                        if (M8(0x2399973 + (uint32_t)((int8_t)M8(0x2378c77) * 0x144)) == 0 && M32(p + 0x70) != 4) c = 0xff;
                        M8(p + 0x1e) = c; M8(p + 0x1d) = c; M8(p + 0x1c) = c;
                    }
                }
                uint8_t mode = M8(0x2378c75);
                int smoke = mode == 5 ? (int8_t)M8(0x2378c76) > 8 : (mode == 7 || mode == 8);
                if (smoke && M8(0x2378ca2) == 0 && player != MI32(0x2378c6c)) {
                    uint32_t p;
                    if ((f411ef0() & 3) == 0 && (p = f4a8e60()) != 0) {
                        M32(p + 0x48) = M32(0x2378c54) + 0x3c;
                        M32(p + 8) = M32(node + 0xc0);
                        MF(p + 0xc) = (float)((double)MF(node + 0xc4) - (double)MF(0x521b20 + type * 8));
                        M32(p + 0x10) = M32(node + 0xc8);
                        M32(p + 0x20) = 0x10; M32(p + 0x14) = 0x3f800000; M32(p + 0x18) = 0x3f800000;
                        M8(p + 0x1f) = 0x78; M8(p + 0x1e) = 0xf0; M8(p + 0x1d) = 0xf0; M8(p + 0x1c) = 0xf0;
                        part_base(p, 0xbf19999a, 0x3dcccccd, 0x3dcccccd, 0xfe);
                        f4a8e80(p);
                    }
                }
            }
            man = M8(0x237ff01 + man * 0x24 + rec);
        }
    }
    uint32_t rec;
    for (rec = 0x237f478; rec < 0x2384ca8; rec += 0x160c) {
        if (MI16(rec + 0x159c) != 0)
            cloud(rec, 0x1e, 0x10, 0x41900000, 0x40c00000, 0xf0, 3.0f, 0x51a44b, 0x3fc00000, 0x3f000000, 0xf8);
        if (MI16(rec + 0x15a0) != 0)
            cloud(rec, 0x78, 3, 0x41100000, 0x40c00000, 0x79, 10.0f, 0x51a47b, 0x3e99999a, 0x3e4ccccd, 0xff);
        if (MI16(rec + 0x159e) != 0)
            cloud(rec, 0x78, 3, 0x41100000, 0x40c00000, 0x79, 10.0f, 0x51a47e, 0x3e99999a, 0x3e4ccccd, 0xff);
        uint32_t p;
        if (MI16(rec + 0x15a2) != 0 && (p = f4a8e60()) != 0) {
            float x = (float)((double)(int8_t)M8(rec) * 20.0);
            float z = (float)((double)(int8_t)M8(rec + 1) * -20.0);
            int32_t along = (int32_t)f411ef0() % 0x50 + 0x28;
            int32_t out = (int32_t)f411ef0() % 0x28 + 0x28;
            cloud_pos(rec, along, out, &x, &z);
            float h = (float)((double)MI16(rec + 2) * 0.01953125);
            M32(p + 0x48) = M32(0x2378c54) + 0x78;
            MF(p + 0x10) = z;
            M32(p + 0x20) = 4;
            M8(p + 0x1f) = 0xf2;
            double a = (double)out - 60.0, b = (double)along - 80.0;
            double size = (80.0 - sqrt(a * a + b * b)) * (double)0.3f;
            MF(p + 8) = x;
            MF(p + 0xc) = (float)(((double)h - 100.0) - size * 0.5);
            MF(p + 0x14) = (float)(size * 1.5);
            MF(p + 0x18) = (float)size;
            part_colour(p, 0x51a454);
            part_base(p, 0, 0, 0, 0xfe);
            f4a8e80(p);
        }
    }
}


/* 0x4658b0  Ghidra FUN_004658b0  reference: functions/0x4658b0.c */
void f4658b0(int32_t param_1) {
    uint8_t local_28[40];
    if (param_1 > 0x276) {
        return;
    }
    if (MI32(0x0051bfb8u) >= 0) {
        f465ab0();
        f4a84d0();
    }
    MI32(0x0051bfb8u) = (int32_t)(int16_t)M16(0x0051a9d0u + (uint32_t)param_1 * 8u);
    MI32(0x0051bfbcu) = param_1;
    f4659c0();
    f4b8b92(local_28, 0x00529c64u,
            M32(0x0051bda8u + 4u * (uint32_t)(int16_t)M16(0x0051a9d6u + (uint32_t)param_1 * 2u)));
    f4a83e0(local_28);
    f4a8440();
}

/* 0x465930  Ghidra FUN_00465930  reference: functions/0x465930.c */
void f465930(int32_t param_1, int32_t param_2, uint32_t param_3) {
    uint8_t local_28[40];
    int32_t iVar1 = param_1 + 0x84 + param_2;
    if (iVar1 < 0x277) {
        if (MI32(0x0051bfb8u) >= 0) {
            f465ab0();
            f4a84d0();
        }
        MI32(0x0051bfb8u) = (int32_t)(int16_t)M16(0x0051a9d0u + (uint32_t)iVar1 * 8u);
        MI32(0x0051bfbcu) = iVar1;
        f4659c0();
        f4b8b92(local_28, 0x00529c78u, param_3, (uint32_t)(param_2 + 1));
        f4a83e0(local_28);
        f4a8440();
        M32(0x0239aba0u) = M32(0x02378c54u) + (uint32_t)MI32(0x0051bfb8u);
    }
}

/* 0x4659c0  Ghidra FUN_004659c0  reference: functions/0x4659c0.c */
void f4659c0(void) {
    uint8_t local_100[256];
    int32_t iVar1;
    if (M32(0x021e719cu) != 0) {
        SKDN_CloseVideo(M32(0x021e719cu));
        M32(0x021e719cu) = 0;
    }
    if ((int16_t)M16(0x51a9d4u + (uint32_t)MI32(0x0051bfbcu) * 8u) == 0) {
        iVar1 = (int32_t)(f411ef0() % 3u) + 1;
    } else {
        uint32_t uVar2 = f411ef0();
        iVar1 = (int32_t)(uVar2 & 1u) + 6;
    }
    f4b8b92(local_100, 0x00529c90u,
            M16(0x0051a644u + 2u * M32(0x02191e70u)),
            M32(0x0051bd88u + 4u * (uint32_t)(int16_t)M16(0x51a9d2u + (uint32_t)MI32(0x0051bfbcu) * 8u)),
            (uint32_t)iVar1);
    M32(0x021e719cu) = SKDN_InitVideo(local_100, 0u, 0x41au);
    M8(0x02378ca1u) = 1;
    if (M32(0x021e719cu) != 0) {
        if (SKDN_StartVideo(M32(0x021e719cu), 6u, 0u) == 0) {
            f4d2e04();
            return;
        }
    }
    f465ab0();
    M8(0x02378ca1u) = 0;
    f4d2e04();
}

/* 0x465ab0  Ghidra FUN_00465ab0  reference: functions/0x465ab0.c */
void f465ab0(void) {
    if (M32(0x021e719cu) != 0) {
        SKDN_CloseVideo(M32(0x021e719cu));
        M32(0x021e719cu) = 0;
    }
    M32(0x0051bfb8u) = 0xffffffffu;
}

/* 0x465ae0  Ghidra FUN_00465ae0  reference: functions/0x465ae0.c */
void f465ae0(void) {
    int32_t iVar1, iVar3;
    int32_t local_34, local_2c, iStack_30;
    int32_t iStack_18 = 0, iStack_4 = 0; /* not assigned in the original body; see notes */
    uint32_t puVar2, puVar4;
    uint32_t aiStack_28[4], aiStack_14[4];
    uint32_t i74 = M32(0x02191e74u);
    if (M16(0x0051a644u + 2u * M32(0x02191e70u)) == 0x280) {
        puVar4 = 0x0051f700u;
        local_34 = 0x50;
        local_2c = 3;
    } else {
        puVar4 = 0x005205b0u;
        local_34 = 0x80;
        local_2c = 4;
    }
    if (MI32(0x0051bfb8u) < 0) {
        f465ab0();
        f4a84d0();
        M8(0x02378ca1u) = 0;
        return;
    }
    MI32(0x0051bfb8u) = MI32(0x0051bfb8u) - MI32(0x0053c380u);
    iVar1 = SKDN_RenderVideoFrame(M32(0x021e719cu), M32(0x021e7198u));
    if (iVar1 == 100) {
        f4659c0();
    }
    uint32_t b = M8(0x0239b377u);
    if (!(b == 1 || b == 2 || b == 4 || b == 6 || b == 0x0a || b == 0x11 || b == 0x12 || b == 7)) {
        return;
    }
    f438f80();
    f4a2500(M32(0x021920e8u + 4u * MI32(puVar4 + 0xdcu)));
    f4a23b0(0xffffffffu);
    iVar1 = MI32(puVar4 + 0xecu) - MI32(puVar4 + 0xe4u);
    iVar3 = MI32(puVar4 + 0xe8u) - MI32(puVar4 + 0xe0u);
    f4a1e40(MI32(puVar4 + 0xe0u), MI32(puVar4 + 0xe4u),
            MI32(0x0051c268u + 4u * i74) - (iVar3 >> 1),
            MI32(0x0051c280u + 4u * i74) - (iVar1 >> 1), iVar3, iVar1);
    iVar1 = f4a2640(M32(0x021e7198u), aiStack_14, 3);
    if (iVar1 == 1) {
        iVar1 = f4a2640(M32(0x021920c4u), aiStack_28, 1);
        if (iVar1 == 1) {
            if (local_34 != 0) {
                iStack_30 = local_34;
                do {
                    puVar2 = aiStack_14[0] + 3u;
                    iVar1 = local_34;
                    do {
                        M8(puVar2) = M8(puVar2 + aiStack_28[0] - aiStack_14[0]);
                        puVar2 = puVar2 + 4u;
                        iVar1 = iVar1 - 1;
                    } while (iVar1 != 0);
                    aiStack_28[0] = aiStack_28[0] + (uint32_t)iStack_18;
                    aiStack_14[0] = aiStack_14[0] + (uint32_t)iStack_4;
                    iStack_30 = iStack_30 - 1;
                } while (iStack_30 != 0);
            }
            f4a2650(M32(0x021920c4u));
        }
        f4a2650(M32(0x021e7198u));
    }
    f4a2500(M32(0x021e7198u));
    f4a1e40(0, 0,
            (MI32(0x0051c268u + 4u * i74) - ((MI32(puVar4 + 0xe8u) - MI32(puVar4 + 0xe0u)) >> 1)) + local_2c,
            (MI32(0x0051c280u + 4u * i74) - ((MI32(puVar4 + 0xecu) - MI32(puVar4 + 0xe4u)) >> 1)) + 3,
            local_34, local_34);
}

/* 0x465d00  Ghidra FUN_00465d00  reference: functions/0x465d00.c */
int32_t f465d00(void) {
    int32_t iVar1 = MI32(M32(0x0052dcb4u) + 0x10u);
    if (iVar1 == 4) {
        iVar1 = MI32(M32(0x0052dcb4u) + 0xb0u) + 2;
    }
    return iVar1;
}

/* 0x465d40  Ghidra FUN_00465d40  reference: functions/0x465d40.c */
uint32_t f465d40(uint32_t param_1) {
    uint32_t base = M32(0x0052dcb4u);
    switch (param_1) {
    case 0x12:
        return M32(base + 0x168u);
    case 0x14:
        return M8(base + 0x150u);
    case 0x16:
        return M8(base + 0x152u);
    case 0x18:
        return M8(base + 0x14du);
    case 0x1a:
        return M8(base + 0x154u);
    case 0x1b:
        return M8(base + 0x156u);
    case 0x22:
        return M32(base + 0x160u);
    case 0x2e:
        return M32(base + 0x164u);
    default:
        return param_1;
    }
}

/* 0x465e20  Ghidra FUN_00465e20  reference: functions/0x465e20.c */
void f465e20(int32_t param_1, int32_t param_2, int32_t param_3, int32_t param_4) {
    f4a2500(M32(0x021920e8u + 4u * M32(0x005200c4u)));
    f4a1e40(MI32(0x005200c8u), MI32(0x005200ccu), param_1, param_2,
            MI32(0x005200d0u) - MI32(0x005200c8u), MI32(0x005200d4u) - MI32(0x005200ccu));
    f4a1e40(MI32(0x005200dcu), MI32(0x005200e0u), param_1,
            (MI32(0x005200ccu) - MI32(0x005200d4u)) + param_2 + param_4,
            MI32(0x005200d0u) - MI32(0x005200c8u), MI32(0x005200d4u) - MI32(0x005200ccu));
    int32_t lim = (MI32(0x005200ccu) - MI32(0x005200d4u)) + param_2 + param_4;
    int32_t iVar1 = (MI32(0x005200d4u) - MI32(0x005200ccu)) + param_2;
    if (iVar1 <= lim) {
        do {
            f4a1e40(MI32(0x005200f0u), MI32(0x005200f4u), param_1, iVar1,
                    MI32(0x005200f8u) - MI32(0x005200f0u), MI32(0x005200fcu) - MI32(0x005200f4u));
            iVar1 = iVar1 + (MI32(0x005200fcu) - MI32(0x005200f4u));
        } while (iVar1 <= lim);
    }
    lim = (MI32(0x005200c8u) - MI32(0x005200d0u)) + param_1 + param_3;
    iVar1 = (MI32(0x005200d0u) - MI32(0x005200c8u)) + param_1;
    if (iVar1 <= lim) {
        do {
            f4a1e40(MI32(0x00520104u), MI32(0x00520108u), iVar1, param_2,
                    MI32(0x0052010cu) - MI32(0x00520104u), MI32(0x00520110u) - MI32(0x00520108u));
            iVar1 = iVar1 + (MI32(0x0052010cu) - MI32(0x00520104u));
        } while (iVar1 <= lim);
    }
    lim = (MI32(0x005200c8u) - MI32(0x005200d0u)) + param_1 + param_3;
    iVar1 = (MI32(0x005200d0u) - MI32(0x005200c8u)) + param_1;
    if (iVar1 <= lim) {
        do {
            f4a1e40(MI32(0x00520118u), MI32(0x0052011cu), iVar1,
                    (MI32(0x005200ccu) - MI32(0x005200d4u)) + param_2 + param_4,
                    MI32(0x00520120u) - MI32(0x00520118u), MI32(0x00520124u) - MI32(0x0052011cu));
            iVar1 = iVar1 + (MI32(0x0052010cu) - MI32(0x00520104u));
        } while (iVar1 <= lim);
    }
    f4a25c0(MI32(0x0052012cu), MI32(0x00520130u),
            (MI32(0x005200d0u) - MI32(0x005200c8u)) + param_1,
            (MI32(0x005200d4u) - MI32(0x005200ccu)) + param_2,
            MI32(0x00520134u) - MI32(0x0052012cu), MI32(0x00520138u) - MI32(0x00520130u),
            param_3 + (MI32(0x005200c8u) - MI32(0x005200d0u)) * 2,
            param_4 + (MI32(0x005200c8u) - MI32(0x005200d0u)) * 2);
}

/* 0x466090  Ghidra FUN_00466090  reference: functions/0x466090.c */
void f466090(uint32_t param_1, int32_t param_2, int32_t param_3, int8_t param_4) {
    uint32_t iVar1;
    if (param_4 == 0) {
        /* Ghidra has an empty 'if (DAT_02219b3c == 0) {}' here: the field read below then uses address 0x24 (see notes) */
        iVar1 = M32(M32(0x02219b3cu) + 0x24u);
    } else {
        iVar1 = M32(0x02219b38u);
    }
    if (iVar1 != 0) {
        f4a2500(M32(0x021920e8u + 4u * M32(0x00520150u)));
        f4a1e40(MI32(0x00520140u),
                (int32_t)((M32(M32(iVar1 + 0x28u) + 4u) & 0xfffffffu) * (uint32_t)(MI32(0x0052014cu) - MI32(0x00520144u))
                          + (uint32_t)MI32(0x00520144u)),
                param_1, param_2,
                MI32(0x00520148u) - MI32(0x00520140u), MI32(0x0052014cu) - MI32(0x00520144u));
        f4a1e40(MI32(0x00520154u),
                (int32_t)((M32(M32(iVar1 + 0x24u) + 4u) & 0xfffffffu) * (uint32_t)(MI32(0x00520160u) - MI32(0x00520158u))
                          + (uint32_t)MI32(0x00520158u)),
                param_1, (MI32(0x00520158u) - MI32(0x00520160u)) + param_2 + 1 + param_3,
                MI32(0x0052015cu) - MI32(0x00520154u), MI32(0x00520160u) - MI32(0x00520158u));
        int32_t lim = (MI32(0x00520158u) - MI32(0x00520160u)) + param_2 + 1 + param_3;
        int32_t iV = (MI32(0x0052014cu) - MI32(0x00520144u)) + param_2;
        if (iV <= lim) {
            do {
                f4a1e40(MI32(0x00520168u), MI32(0x0052016cu), param_1, iV,
                        MI32(0x00520170u) - MI32(0x00520168u), MI32(0x00520174u) - MI32(0x0052016cu));
                iV = iV + (MI32(0x00520174u) - MI32(0x0052016cu));
            } while (iV <= lim);
        }
    }
}

/* 0x4663a0: no body in the dump (external or thunk); not written here. */

/* 0x466430  Ghidra FUN_00466430  reference: functions/0x466430.c */
uint32_t f466430(void) {
    if (M8(0x02378c7cu) == 1) {
        if (M8(0x02191e80u) == 2) {
            M32(0x0053c374u) = 1;
            M32(0x0221d38cu) = 1;
        }
        f49b0e0();
        f49e060();
        f49aff0();
    } else {
        if (M8(0x02191e80u) == 2) {
            M32(0x0053c374u) = 1;
            M32(0x0221d38cu) = 1;
        }
        f49e060();
        f49b060();
    }
    f471af0();
    f499bb0();
    M8(0x0239b377u) = 9;
    M8(0x023a383fu) = 0x1e;
    M8(0x00534e99u) = 1;
    f481a00(1);
    return 0; /* Ghidra shows no return value; EAX is not set here, 0 is the stand-in */
}

/* 0x466560  Ghidra FUN_00466560  reference: functions/0x466560.c */
void f466560(void) {
    uint32_t base = M32(0x0052dcb4u);
    if (base != 0 && (M32(0x021e7154u) == 1 || M32(0x02191e94u) == 1 || M32(0x02191e90u) == 1)) {
        int32_t iVar1 = 0x184;
        do {
            if (M32(0x02191e94u) == 0 ||
                (iVar1 != 0x1a8 && iVar1 != 0x1b0 && iVar1 != 0x1b8 && iVar1 != 0x1bc)) {
                M32(M32(base + (uint32_t)iVar1)) = 0;
                M32(M32(base + (uint32_t)iVar1) + 4u) = 0;
            }
            iVar1 = iVar1 + 4;
        } while (iVar1 < 0x1c0);
        iVar1 = 0x1c4;
        do {
            if (M32(0x02191e94u) == 0 || (iVar1 != 0x1d8 && iVar1 != 0x1dc)) {
                M32(M32(base + (uint32_t)iVar1 + 0x24u)) = 3;
                M32(M32(base + (uint32_t)iVar1 + 0x24u) + 4u) = 0;
                M32(M32(base + (uint32_t)iVar1)) = 3;
                M32(M32(base + (uint32_t)iVar1) + 4u) = 0;
            }
            iVar1 = iVar1 + 4;
        } while (iVar1 < 0x1e8);
    }
}

/* 0x466640  Ghidra FUN_00466640  reference: functions/0x466640.c */
void f466640(void) {
    uint32_t base = M32(0x0052dcb4u);
    if (base != 0 && (M32(0x021e7154u) == 1 || M32(0x02191e94u) == 1 || M32(0x02191e90u) == 1)) {
        int32_t iVar1 = 0x184;
        do {
            if (M32(0x02191e94u) == 0 ||
                (iVar1 != 0x1a8 && iVar1 != 0x1b0 && iVar1 != 0x1b8 && iVar1 != 0x1bc)) {
                M32(M32(base + (uint32_t)iVar1)) = 1;
                M32(M32(base + (uint32_t)iVar1) + 4u) = 3;
            }
            iVar1 = iVar1 + 4;
        } while (iVar1 < 0x1c0);
        iVar1 = 0x1c4;
        do {
            if (M32(0x02191e94u) == 0 || (iVar1 != 0x1d8 && iVar1 != 0x1dc)) {
                M32(M32(base + (uint32_t)iVar1 + 0x24u)) = 1;
                M32(M32(base + (uint32_t)iVar1 + 0x24u) + 4u) = 3;
                M32(M32(base + (uint32_t)iVar1)) = 1;
                M32(M32(base + (uint32_t)iVar1) + 4u) = 3;
            }
            iVar1 = iVar1 + 4;
        } while (iVar1 < 0x1e8);
    }
}

/* 0x466720  Ghidra FUN_00466720  reference: functions/0x466720.c */
void f466720(int8_t param_1) {
    uint32_t b = M32(0x0052dcb4u);
    if (b != 0) {
        static const uint8_t flags[16] = {0,0,0,0,0,0,0,1,1,0,1,0,0,1,0,0};
        for (uint32_t i = 0; i < 16; i++) M8(b + 0x148u + i) = flags[i];
        int32_t iVar1 = (int32_t)(param_1 == 0 ? 2 : 0) + 1;
        MI32(b + 0x160u) = iVar1;
        MI32(b + 0x164u) = iVar1;
        M32(b + 0x168u) = 9;
        M32(b + 0x16cu) = 10;
        M32(b + 0x170u) = 0;
        M32(b + 0x174u) = 0;
        M32(b + 0x178u) = 0;
        M32(b + 0x17cu) = 0;
        M32(b + 0x180u) = 0x14u;
        if (M32(0x02191e94u) == 1) {
            M32(b + 0x180u) = 0x28u;
        }
        M8(b + 1u) = 1;
    }
}

/* 0x4668a0  Ghidra FUN_004668a0  reference: functions/0x4668a0.c */
void f4668a0(int8_t param_1) {
    uint32_t b = M32(0x0052dcb4u);
    if (b != 0) {
        static const uint8_t flags[16] = {1,1,0,1,0,1,1,0,1,1,1,1,1,1,1,0};
        for (uint32_t i = 0; i < 16; i++) M8(b + 0x148u + i) = flags[i];
        int32_t iVar1 = (int32_t)(param_1 == 0 ? 2 : 0) + 1;
        MI32(b + 0x160u) = iVar1;
        MI32(b + 0x164u) = iVar1;
        M32(b + 0x168u) = 9;
        M32(b + 0x16cu) = 10;
        M32(b + 0x170u) = 0;
        M32(b + 0x174u) = 2000;
        M32(b + 0x178u) = 0;
        M32(b + 0x17cu) = 0;
        M32(b + 0x180u) = 0xf0u;
        if (M32(0x02191e94u) == 1) {
            M32(b + 0x180u) = 0xf0u;
        }
        M8(b + 1u) = 1;
    }
}

/* 0x466a20  Ghidra FUN_00466a20  reference: functions/0x466a20.c */
void f466a20(void) {
    uint32_t b = M32(0x0052dcb4u);
    if (b != 0) {
        static const uint8_t flags[16] = {1,1,0,1,0,1,1,0,1,1,1,1,0,1,0,1};
        for (uint32_t i = 0; i < 16; i++) M8(b + 0x148u + i) = flags[i];
        M32(b + 0x160u) = 0;
        M32(b + 0x164u) = 1;
        M32(b + 0x168u) = 6;
        M32(b + 0x16cu) = 5;
        M32(b + 0x170u) = 0;
        M32(b + 0x174u) = 0x5dcu;
        M32(b + 0x178u) = 0;
        M32(b + 0x17cu) = 0;
        M32(b + 0x180u) = 0xf0u;
        if (M32(0x02191e94u) == 1) {
            M8(b + 0x153u) = 0;
            M8(b + 0x157u) = 0;
            M32(b + 0x180u) = 0xf0u;
        }
        M8(b + 1u) = 1;
    }
}

/* 0x466bb0  Ghidra FUN_00466bb0  reference: functions/0x466bb0.c */
void f466bb0(void) {
    uint32_t b = M32(0x0052dcb4u);
    if (b != 0) {
        static const uint8_t flags[16] = {1,1,0,1,0,0,1,0,1,1,0,1,0,1,0,1};
        for (uint32_t i = 0; i < 16; i++) M8(b + 0x148u + i) = flags[i];
        M32(b + 0x160u) = 1;
        M32(b + 0x164u) = 0;
        M32(b + 0x168u) = 3;
        M32(b + 0x16cu) = 5;
        M32(b + 0x170u) = 0;
        M32(b + 0x174u) = 500;
        M32(b + 0x178u) = 0;
        M32(b + 0x17cu) = 0;
        M32(b + 0x180u) = 0xf0u;
        if (M32(0x02191e94u) == 1) {
            M8(b + 0x153u) = 0;
            M8(b + 0x157u) = 0;
            M32(b + 0x180u) = 0xf0u;
        }
        M8(b + 1u) = 1;
    }
}

/* 0x466d40  Ghidra FUN_00466d40  reference: functions/0x466d40.c */
void f466d40(void) {
    uint32_t b = M32(0x0052dcb4u);
    if (b != 0) {
        static const uint8_t flags[16] = {1,1,0,1,0,1,1,0,1,1,1,1,0,1,0,1};
        for (uint32_t i = 0; i < 16; i++) M8(b + 0x148u + i) = flags[i];
        M32(b + 0x160u) = 0;
        M32(b + 0x164u) = 1;
        M32(b + 0x168u) = 6;
        M32(b + 0x16cu) = 5;
        M32(b + 0x170u) = 0;
        M32(b + 0x174u) = 0x5dcu;
        M32(b + 0x178u) = 0;
        M32(b + 0x17cu) = 0;
        M32(b + 0x180u) = 0xf0u;
        if (M32(0x02191e94u) == 1) {
            M8(b + 0x153u) = 0;
            M8(b + 0x157u) = 0;
            M32(b + 0x180u) = 0xf0u;
        }
        M8(b + 3u) = 0;
        M32(b + 0x10u) = 4;
        M8(b + 0x14u) = 0;
        M32(b + 0xacu) = 0;
        M32(b + 0xb0u) = 0;
        M8(b + 1u) = 1;
    }
}

/* 0x467350  Ghidra FUN_00467350  reference: functions/0x467350.c */
void f467350(int32_t param_1) {
    uint32_t p24 = M32(param_1 + 0x24u);
    if (M32(p24 + 0x10u) != 0 && M32(p24 + 4u) != 0) {
        uint32_t iVar1 = M32(p24 + 4u);
        f4b92e0(iVar1, 0x10u, M32(iVar1 - 4u), 0x0047dc40u);
        f4d2b68(iVar1 - 4u);
    }
    f4b903b(M32(param_1 + 0x24u));
    if (MI32(param_1 + 0x2cu) != 0) {
        f4b903b(M32(param_1 + 0x2cu));
    }
    f4b903b((uint32_t)param_1);
}

/* 0x4674b0  Ghidra FUN_004674b0  reference: functions/0x4674b0.c */
void f4674b0(uint32_t param_1, uint32_t param_2) {
    uint32_t p24 = M32(param_1 + 0x24u);
    MI32(p24 + 0x18u) = ((MI32(param_1 + 0x1cu) - MI32(0x00520160u)) - MI32(0x0052014cu)) + MI32(0x00520158u) - 8
                        + MI32(0x00520144u);
    M32(p24 + 0x14u) = 0;
    MI32(param_1 + 0x18u) = MI32(0x00520340u) - MI32(0x00520338u);
    M32(p24 + 0x0cu) = 0;
    MI32(p24 + 0x1cu) = (MI32(param_1 + 0x1cu) - 4) / 0xf;
    if (MI32(p24 + 0x10u) < MI32(p24 + 0x1cu)) {
        MI32(p24 + 0x1cu) = MI32(p24 + 0x10u);
        MI32(param_1 + 0x1cu) = MI32(p24 + 0x1cu) * 0xf + 6;
    }
    M32(param_1 + 0x2cu) = lib_malloc((uint32_t)MI32(p24 + 0x1cu) << 2);
    if (MI32(p24 + 0x1cu) < MI32(p24 + 0x10u)) {
        M8(param_1) = 1;
        uint32_t p5 = f499af0();
        M32(p5) = 1;
        M32(p5 + 0x2cu) = M32(param_1 + 4u);
        M32(p5 + 4u) = 3;
        MI32(p5 + 0x10u) = (MI32(param_1 + 0x14u) - MI32(0x00520148u)) + MI32(param_1 + 0x0cu) + 3 + MI32(0x00520140u);
        int32_t iVar1 = (MI32(param_1 + 0x10u) - MI32(0x00520144u)) + MI32(param_1 + 0x18u) - 2 + MI32(0x0052014cu);
        MI32(p5 + 0x14u) = iVar1;
        MI32(M32(param_1 + 0x24u) + 0x30u) = iVar1;
        MI32(p5 + 0x18u) = MI32(0x00520080u) - MI32(0x00520078u);
        MI32(p5 + 0x1cu) = MI32(0x00520084u) - MI32(0x0052007cu);
        M32(p5 + 0x20u) = M32(0x021920e8u + 4u * M32(0x00520074u));
        M32(p5 + 0x24u) = M32(0x00520078u);
        M32(p5 + 0x28u) = M32(0x0052007cu);
        M32(p5 + 0x44u) = 0x00468460u;
        M32(p5 + 0x48u) = 0x00468540u;
        M32(p5 + 0x40u) = 0;
        M32(p5 + 0x30u) = param_2;
        M32(M32(param_1 + 0x24u) + 0x20u) = p5;
        M32(M32(M32(param_1 + 0x24u) + 0x20u) + 4u) = 3;
        f499b40(p5);
        p5 = f499af0();
        M32(p5) = 1;
        M32(p5 + 0x2cu) = M32(param_1 + 4u);
        MI32(p5 + 0x10u) = (MI32(param_1 + 0x14u) - MI32(0x00520148u)) + MI32(param_1 + 0x0cu) + MI32(0x00520140u);
        MI32(p5 + 0x14u) = MI32(param_1 + 0x10u) + MI32(param_1 + 0x18u);
        MI32(p5 + 0x18u) = MI32(0x00520148u) - MI32(0x00520140u);
        MI32(p5 + 0x1cu) = MI32(0x0052014cu) - MI32(0x00520144u);
        M32(p5 + 0x20u) = 0;
        M32(p5 + 0x24u) = 0;
        M32(p5 + 0x28u) = 0;
        M32(p5 + 0x44u) = 0;
        M32(p5 + 0x48u) = 0x00467430u;
        M32(p5 + 0x40u) = 0;
        M32(p5 + 0x30u) = param_2;
        f499b40(p5);
        M32(M32(param_1 + 0x24u) + 0x28u) = p5;
        M32(p5 + 4u) = 3;
        p5 = f499af0();
        M32(p5) = 1;
        M32(p5 + 0x2cu) = M32(param_1 + 4u);
        MI32(p5 + 0x10u) = (MI32(param_1 + 0x14u) - MI32(0x00520148u)) + MI32(param_1 + 0x0cu) + MI32(0x00520140u);
        MI32(p5 + 0x14u) = (MI32(param_1 + 0x1cu) - MI32(0x0052014cu)) + MI32(param_1 + 0x10u) + MI32(param_1 + 0x18u)
                           + MI32(0x00520144u);
        MI32(p5 + 0x18u) = MI32(0x00520148u) - MI32(0x00520140u);
        MI32(p5 + 0x1cu) = MI32(0x0052014cu) - MI32(0x00520144u);
        M32(p5 + 0x20u) = 0;
        M32(p5 + 0x24u) = 0;
        M32(p5 + 0x28u) = 0;
        M32(p5 + 0x44u) = 0;
        M32(p5 + 0x48u) = 0x00467470u;
        M32(p5 + 0x40u) = 0;
        M32(p5 + 0x30u) = param_2;
        f499b40(p5);
        M32(M32(param_1 + 0x24u) + 0x24u) = p5;
        M32(p5 + 4u) = 3;
    }
    M8(param_1) = 0;
}

/* std::string of the MSVC build (data +4, length +8, capacity +0xc), helpers of P9.12.  The assignment the
   original inlines twice: share the block when its count is below 0xfe, else copy.  setlen selects whether the
   copy ends in a call of 0x47e4a0 (first use) or in the inlined stores (second use). */
static void item_text(uint32_t s, uint32_t item, int setlen) {
    extern uint32_t f47e4c0(uint32_t self, uint32_t n, int8_t flag);
    extern void f47e4a0(uint32_t self, uint32_t n), f47e6c0(uint32_t self, int8_t flag);
    uint32_t len = M32(item + 8), d = M32(item + 4);
    if (d == 0) d = 0x4ededc;
    if (len != 0 && M8(d - 1) < 0xfe) {
        f47e6c0(s, 1);
        d = M32(item + 4);
        if (d == 0) d = 0x4ededc;
        M32(s + 4) = d;
        M32(s + 8) = M32(item + 8);
        M32(s + 0xc) = M32(item + 0xc);
        M8(d - 1) = (uint8_t)(M8(d - 1) + 1);
    } else if (f47e4c0(s, len, 1) != 0) {
        d = M32(item + 4);
        if (d == 0) d = 0x4ededc;
        memcpy(arena + M32(s + 4), arena + d, len);
        if (setlen) {
            f47e4a0(s, len);
        } else {
            M32(s + 8) = len;
            M8(M32(s + 4) + len) = 0;
        }
    }
}

/* the destructor the original inlines */
static void text_free(uint32_t s) {
    uint32_t d = M32(s + 4);
    if (d != 0) {
        uint8_t c = M8(d - 1);
        if (c == 0 || c == 0xff) f4d2b68(d - 1);
        else M8(d - 1) = (uint8_t)(c - 1);
    }
    M32(s + 4) = 0;
    M32(s + 8) = 0;
    M32(s + 0xc) = 0;
}

/* draw the string s at (x, y), cut with 0x47e060 when its pixel width is above the limit */
static void draw_cut(uint32_t s, int32_t x, int32_t y, int32_t width, int32_t limit) {
    extern uint32_t f47e060(uint32_t self, uint32_t out, uint32_t first, uint32_t count);
    const uint32_t OUT = 0x26ffb40;
    uint32_t d;
    if (width > limit) {
        uint32_t len = M32(s + 8);
        int32_t over = width - limit;
        int32_t n = (int32_t)(int64_t)((double)over / ((double)width / (double)(int32_t)len));
        d = M32(f47e060(s, OUT, 0, len - (uint32_t)n - 2) + 4);
        f4a1f00(x, y, d != 0 ? d : 0x4ededc);
        text_free(OUT);
    } else {
        d = M32(s + 4);
        f4a1f00(x, y, d != 0 ? d : 0x4ededc);
    }
}

/* 0x467760  Ghidra FUN_00467760: draw one menu widget.  self: +0 frame flag (byte), +8 kind (0..3), +0xc x,
   +0x10 y, +0x14 width, +0x18 list height above, +0x1c list height, +0x20 selected item, +0x24 list object,
   +0x28 scroll object.  The skin rectangles are the words 0x520320..0x520368; param_2 != 0 opens the list
   (kind 1).  The two string locals are the scratch addresses TXT and SEL. */
void f467760(uint32_t self, int32_t param_2) {
    extern int32_t f4a25d0(uint32_t text);
    extern void f466090(uint32_t a, int32_t b, int32_t c, int8_t d);
    const uint32_t TXT = 0x26ffb00, SEL = 0x26ffb20;
    int32_t x, y, ix, i;
#define D(a) MI32(0x520000 + (a))
#define W MI32(self + 0x14)
#define X MI32(self + 0xc)
#define Y MI32(self + 0x10)
/* the left cap, the middle tiled up to the right cap's place */
#define CAP_LEFT(sx, sy) f4a1e40(D(0x334), D(sy), X, Y, D(0x33c) - D(0x334), D(0x340) - D(0x338))
#define TILE(sy, stop_a, stop_b)                                                                        \
    for (ix = X - D(0x334) + D(0x33c); ix < X - D(stop_a) + W + D(stop_b); ix += D(0x350) - D(0x348))     \
    f4a1e40(D(0x348), D(sy), ix, Y, D(0x350) - D(0x348), D(0x354) - D(0x34c))

    f4a23b0(0xffffffff);
    f4a2500(M32(0x21920e8 + M32(0x52031c) * 4));

    switch (M32(self + 8)) {
    case 0:
    case 3:
        CAP_LEFT(0x340, 0x340);
        TILE(0x354, 0x364, 0x35c);
        f4a1e40(D(0x35c), D(0x368), W - D(0x364) + D(0x35c) + X, Y, D(0x364) - D(0x35c), D(0x368) - D(0x360));
        if (M32(self + 8) == 0) return;
        break;
    case 1: {
        int32_t y2, list_y, half, i2;
        double bottom;
        uint32_t obj;
        if ((int8_t)param_2 == 0) return;
        y2 = MI32(self + 0x1c) - ((D(0x368) - D(0x360)) >> 1) + Y + MI32(self + 0x18);
        list_y = y2;
        f4a25c0(D(0x348), D(0x34c) + 4, D(0x33c) - D(0x334) + X, Y - D(0x338) + D(0x340),
                D(0x350) - D(0x348), D(0x354) - D(0x34c) - 8, W + 2 + (D(0x334) - D(0x33c)) * 2,
                MI32(self + 0x1c) - ((D(0x340) - D(0x338)) >> 1));
#define BOTTOM ((double)MI32(self + 0x18) * 0.5 + (double)Y)
        bottom = (double)(float)y2;
        if (BOTTOM < bottom) {
            i2 = y2;
            do {
                f4a1e40(D(0x334), (int32_t)((double)(D(0x340) - D(0x338)) * 0.5 + (double)D(0x338) - 2.0), X, i2,
                        D(0x33c) - D(0x334), 3);
                i2 -= 3;
            } while (BOTTOM < (double)i2);
        }
        if (BOTTOM < bottom) {
            i2 = y2;
            do {
                f4a1e40(D(0x35c), (int32_t)((double)(D(0x368) - D(0x360)) * 0.5 + (double)D(0x360) - 2.0),
                        W - D(0x364) + D(0x35c) + X, i2, D(0x364) - D(0x35c), 3);
                i2 -= 3;
            } while (BOTTOM < (double)i2);
        }
        half = (int32_t)((double)(D(0x340) - D(0x338)) * 0.5);
        f4a1e40(D(0x334), (int32_t)((double)(D(0x340) - D(0x338)) * 0.5 + (double)D(0x338)), X, y2,
                D(0x33c) - D(0x334), half);
        for (ix = X - D(0x334) + D(0x33c); ix < X - D(0x364) + W + D(0x35c); ix += D(0x350) - D(0x348)) {
            half = (int32_t)((double)(D(0x354) - D(0x34c)) * 0.5);
            f4a1e40(D(0x348), (int32_t)((double)(D(0x354) - D(0x34c)) * 0.5 + (double)D(0x34c)), ix, y2,
                    D(0x350) - D(0x348), half);
        }
        half = (int32_t)((double)(D(0x368) - D(0x360)) * 0.5);
        f4a1e40(D(0x35c), (int32_t)((double)(D(0x368) - D(0x360)) * 0.5 + (double)D(0x360)),
                W - D(0x364) + D(0x35c) + X, y2, D(0x364) - D(0x35c), half);
        if (M8(self) != 0) {
            uint32_t pic, flags, from;
            f466090(W - D(0x148) + D(0x140) + X, Y - 2 + MI32(self + 0x18), MI32(self + 0x1c) + 1, 0);
            pic = M32(M32(self + 0x24) + 0x20);
            flags = M32(pic + 4);
            if ((int32_t)flags < 0)
                from = M32(pic + 0x28) + M32(pic + 0x1c);
            else
                from = (flags & 0xfffffff) * M32(pic + 0x1c) + M32(pic + 0x28);
            f4a1e40(MI32(pic + 0x24), (int32_t)from, MI32(pic + 0x10), MI32(pic + 0x14), MI32(pic + 0x18),
                    MI32(pic + 0x1c));
        }
        CAP_LEFT(0x338, 0x338);
        TILE(0x34c, 0x328, 0x320);
        f4a1e40(D(0x320), (int32_t)((M32(M32(self + 0x28) + 4) & 0xfffffff) * (uint32_t)(D(0x32c) - D(0x324)))
                              + D(0x324),
                W - D(0x328) + D(0x320) + X, Y, D(0x328) - D(0x320), D(0x32c) - D(0x324));
        f4a2550(3);
        x = ((W - D(0x328) + D(0x320)) >> 1) + 3 + X;
        y = Y + MI32(self + 0x18) - 3;
        f4a2430(MI32(0x21e7130));
        M8(TXT) = (uint8_t)list_y;          /* the allocator byte: the original takes the low byte of the slot */
        M32(TXT + 4) = 0;
        M32(TXT + 8) = 0;
        M32(TXT + 0xc) = 0;
        obj = M32(self + 0x24);
        if (MI32(obj + 0x1c) > 0) {
            for (i = 0; i < MI32(M32(self + 0x24) + 0x1c); i++, y += 0xf) {
                uint32_t d;
                int32_t width;
                obj = M32(self + 0x24);
                item_text(TXT, (M32(obj + 0x14) + (uint32_t)i) * 0x10 + M32(obj + 4), 1);
                d = M32(TXT + 4);
                width = f4a25d0(d != 0 ? d : 0x4ededc);
                obj = M32(self + 0x24);
                if (i == MI32(obj + 0x2c) - MI32(obj + 0x14)) f4a23b0(0xffffff69);
                draw_cut(TXT, x, y, width, W - D(0x364) + D(0x35c));
                f4a23b0(0xffffffff);
            }
            text_free(TXT);
        }
        break;
    }
    case 2:
        CAP_LEFT(0x338, 0x338);
        TILE(0x34c, 0x328, 0x320);
        break;
    default:
        break;
    }

    f4a2430(MI32(0x21e7130));
    f4a2550(3);
    f4a23b0(0xffffffff);
    M8(SEL) = (uint8_t)param_2;
    M32(SEL + 4) = 0;
    M32(SEL + 8) = 0;
    M32(SEL + 0xc) = 0;
    if (M32(self + 0x20) == 0xffffffff) return;
    item_text(SEL, M32(self + 0x20) * 0x10 + M32(M32(self + 0x24) + 4), 0);
    {
        uint32_t d = M32(SEL + 4);
        int32_t width;
        f4a25d0(d != 0 ? d : 0x4ededc);
        d = M32(SEL + 4);
        width = f4a25d0(d != 0 ? d : 0x4ededc);
        draw_cut(SEL, ((W - D(0x328) + D(0x320)) >> 1) + 3 + X, Y + 1, width, W - D(0x364) - 10 + D(0x35c));
    }
    text_free(SEL);
#undef D
#undef W
#undef X
#undef Y
#undef CAP_LEFT
#undef TILE
#undef BOTTOM
}

/* 0x4663a0  Ghidra FUN_004663a0  reference: functions/0x4663a0.c
   Not in the skeleton (tracker list has it): written by hand. Fills a 0x20-by-0x18 frame in the 0x520370..0x5203a4 box. */
void f4663a0(int32_t param_1, int32_t param_2, int32_t param_3, uint32_t param_4, uint32_t param_5, int32_t param_6) {
    uint32_t uVar1 = (param_6 == 1) ? 0xffffffffu : 0xff8c8c8cu;
    f4a23b0(uVar1);
    f4a25c0(MI32(0x00520398u), MI32(0x0052039cu), (MI32(0x00520378u) - MI32(0x00520370u)) + param_1, param_2,
            MI32(0x005203a0u) - MI32(0x00520398u), MI32(0x005203a4u) - MI32(0x0052039cu),
            param_3 + (MI32(0x00520370u) - MI32(0x00520378u)) * 2, MI32(0x005203a4u) - MI32(0x0052039cu));
    f4a2550(3);
    f4a2430((int32_t)param_5);
    f4a1f00((param_3 >> 1) + param_1, param_2 + 1, param_4);
}

/* 0x468600  Ghidra FUN_00468600  reference: functions/0x468600.c */
void f468600(uint32_t param_1) {
    int32_t iVar1 = 0;
    uint32_t p24 = M32(param_1 + 0x24u);
    if (M8(param_1) != 0) {
        if (M32(M32(p24 + 0x20u) + 4u) == 3) {
            M32(M32(p24 + 0x20u) + 4u) = 0;
        }
        M32(M32(p24 + 0x20u)) = 2;
        if (M32(M32(p24 + 0x24u) + 4u) == 3) {
            M32(M32(p24 + 0x24u) + 4u) = 0;
        }
        if (M32(M32(p24 + 0x28u) + 4u) == 3) {
            M32(M32(p24 + 0x28u) + 4u) = 0;
        }
    }
    if (MI32(p24 + 0x1cu) > 0) {
        do {
            iVar1 = iVar1 + 1;
            M32(M32(M32(param_1 + 0x2cu) - 4u + 4u * (uint32_t)iVar1) + 4u) = 1;
        } while (iVar1 < MI32(p24 + 0x1cu));
    }
}

/* 0x468670  Ghidra FUN_00468670  reference: functions/0x468670.c */
void f468670(uint32_t param_1) {
    if (param_1 != 0) {
        uint32_t p24 = M32(param_1 + 0x24u);
        M32(p24 + 0x2cu) = M32(param_1 + 0x20u);
        if (M8(param_1) != 0) {
            M32(M32(p24 + 0x20u)) = 1;
            M32(M32(p24 + 0x20u) + 4u) = 3;
            M32(M32(p24 + 0x24u) + 4u) = 3;
            M32(M32(p24 + 0x28u) + 4u) = 3;
        }
        int32_t iVar1 = 0;
        if (MI32(p24 + 0x1cu) > 0) {
            do {
                iVar1 = iVar1 + 1;
                M32(M32(M32(param_1 + 0x2cu) - 4u + 4u * (uint32_t)iVar1) + 4u) = 3;
            } while (iVar1 < MI32(p24 + 0x1cu));
        }
    }
}

