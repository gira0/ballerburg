/* P9.08: C reconstruction of 0x4392f0..0x44d0c0 (40 game functions).
   Source of every body: Ghidra C in extracted_out/decomp/functions/<address>.c, checked against
   procedure_assembly (REA) where Ghidra hides an operand. Explanations: notes/P1.18*.
   Memory is the flat arena (arena.h). Stores whose width Ghidra does not show are written with the
   width of the value stored (see the notes). Bodies still TODO_BODY() are listed in the notes.
   Original bugs keep their code and carry an ORIGINAL BUG comment (docs/original-bugs.md). */
#include <math.h>
#include <string.h>
#include "arena.h"
#include "protos.h"

/* Callees outside this module (other P9 modules and the original's helpers): their prototypes.
   Floats passed to the original's helpers are passed as their 32-bit pattern (uint32_t). */
uint32_t f4a1c90(uint32_t a, uint32_t b, uint32_t c, uint32_t d, uint32_t e, uint32_t f);
uint32_t MI16();
uint32_t f438f80();
uint32_t f45a330();
uint32_t f46baa0();
uint32_t f471af0();
uint32_t f471c20();
uint32_t f472cf0();
uint32_t f473bf0();
uint32_t f47ada0();
uint32_t f4889e0();
uint32_t f48b530();
uint32_t f48b620();
uint32_t f48b8e0();
uint32_t f48c1b0();
uint32_t f48c910();
uint32_t f48cc30();
uint32_t f48db40();
uint32_t f48dfc0();
uint32_t f48ec70();
uint32_t f490e00();
uint32_t f497cf0();
uint32_t f49a300();
uint32_t f49aff0();
uint32_t f49b060();
uint32_t f49b2e0();
uint32_t f49d4d0();
uint32_t f49d530();
uint32_t f49e880();
uint32_t f49e8f0();
uint32_t f4a1f50();
uint32_t f4a2100();
uint32_t f4a23d0();
uint32_t f4a2720();
void host_Sleep(uint32_t ms);
void f4d0315(uint32_t *obj, uint32_t text, ...);
void f4a2730(void);
void f4a2620(void);
void f4a1f80(uint32_t a);
void f4a1fb0(uint32_t a);
void f4d2e04(uint32_t a);
void f498cc0(uint32_t a);
uint32_t f4a1d80(uint32_t a);
uint32_t f4a1c10(uint32_t a, uint32_t b, uint32_t c, uint32_t d, uint32_t e, uint32_t f, uint32_t g);
void f4a1d70(uint32_t a, uint32_t b, uint32_t c);
uint32_t f4a1e00(uint32_t a);
void f4a2510(uint32_t a, uint32_t b, uint32_t c, uint32_t d, uint32_t e, uint32_t f);
void f4a1d10(void);
void f4a1ee0(uint32_t a);
void f4a1f60(void);
void f4a2580(uint32_t a);
void f4a2590(uint32_t a, uint32_t b, uint32_t c);
void f4a2570(uint32_t a);
void f4a23b0(uint32_t a);
void f4a22e0(uint32_t a);
void f4a24f0(uint32_t a);
void f431610(uint32_t a);
void f4a2250(uint32_t a);
void f4a2130(uint32_t a);
void f49ec50(uint32_t a);
void f4a8f70(uint32_t a);
uint32_t f4a2060(int32_t a);
void f4a2500(uint32_t a);
void f4a1e40(uint32_t a, uint32_t b, uint32_t c, uint32_t d, uint32_t e, uint32_t f);
uint32_t f4a8f10(void);
void f4a8f30(uint32_t a);
uint32_t f4a8e60(void);
uint32_t f4a8e80(uint32_t a);
void f4a8fc0(uint32_t a);
uint32_t f411ef0(void);
uint32_t f412cd0(void);
void f412dd0(int32_t a);
int32_t f401540(int32_t a, int32_t b, uint32_t c);
int32_t f49fa50(void);
void f49fa90(int32_t a);

/* IEEE bit pattern of a float (the original passes floats to its helpers as 32-bit words). */
static uint32_t fbits(float f) {
    uint32_t u;
    memcpy(&u, &f, 4);
    return u;
}

/* Sorted-list nodes of the handle table at 0x561300 (12-byte records, index 0..31; 0xff = none). */
#define NA(n) M32(0x561300u + 12u * (uint32_t)(n))  /* link a */
#define NB(n) M32(0x561304u + 12u * (uint32_t)(n))  /* link b */
#define NH(n) M32(0x561308u + 12u * (uint32_t)(n))  /* handle */

/* 0x4392f0  Ghidra FUN_004392f0  reference: functions/0x4392f0.c */
void f4392f0(void) {
    M32(0x218fe38) = M32(0x218fe08);
    M32(0x218fe3c) = M32(0x218fe0c);
    M32(0x218fe40) = M32(0x218fe10);
    M32(0x218fe2c) = M32(0x218fdfc);
    M32(0x218fe30) = M32(0x218fe00);
    M32(0x218fe34) = M32(0x218fe04);
    M8(0x2191e68) = 1;
    M32(0x2191e6c) = 0;
}

/* 0x439350  Ghidra FUN_00439350  reference: functions/0x439350.c */
void f439350(uint16_t param_1, uint16_t param_2, uint8_t param_3) {
    uint32_t xi = (uint8_t)((int8_t)((int16_t)param_1 >> 10) + 0x20);
    uint32_t yi = (uint8_t)((int8_t)((int16_t)param_2 >> 10) + 0x20);
    uint32_t cell = (xi * 0x40 + yi) * 2 + M8(0x2191e58);
    uint32_t addr = 0x218fe50 + cell;
    if ((uint32_t)M8(addr) + param_3 < 0x100) {
        M8(addr) = (uint8_t)(M8(addr) + param_3);
        return;
    }
    M8(addr) = 0xff;
}

/* 0x4393d0  Ghidra FUN_004393d0  reference: functions/0x4393d0.c */
void f4393d0(void) {
    /* clear the 64x64 cell pair of planes: 4096 cells of two bytes from 0x218fe50 (every second byte) */
    for (uint32_t k = 0; k < 4096; k++) {
        M8(0x218fe50 + 2 * k) = 0;
        M8(0x218fe51 + 2 * k) = 0;
    }
}

/* 0x439400  Ghidra FUN_00439400  reference: functions/0x439400.c
   Terrain smoothing pass over the 64x64 plane pair: 3-row, 3-column box sum of the column sums,
   then halving of the border cells of the output plane, then the plane parity flips. */
void f439400(void) {
    uint32_t off = M8(0x2191e58);
    uint32_t in0 = 0x218fe50 + off;      /* input plane (this parity) */
    uint32_t out0 = 0x218fe51 - off;     /* output plane (other parity) */
    uint8_t colsum[64];
    for (uint32_t t = 0; t < 64; t++) {
        uint32_t rowp = (t - 1) & 63;     /* row above (wraps) */
        uint32_t rown = (t + 1) & 63;     /* row below (wraps) */
        for (uint32_t j = 0; j < 64; j++) {
            colsum[j] = (uint8_t)(M8(in0 + rowp * 0x80 + 2 * j)
                                  + M8(in0 + t * 0x80 + 2 * j)
                                  + M8(in0 + rown * 0x80 + 2 * j));
        }
        for (uint32_t j = 0; j < 64; j++) {
            int32_t sum = (int32_t)colsum[(j + 63) & 63] + (int32_t)colsum[j] + (int32_t)colsum[(j + 1) & 63];
            int32_t cur = (int32_t)M8(in0 + t * 0x80 + 2 * j);
            int32_t v = (int32_t)sum - cur;
            int32_t r = 0;
            uint32_t oa = out0 + t * 0x80 + 2 * j;
            if (v != 0) {
                r = (v >> 2) - (int32_t)M8(oa);
                r = r - (r >> 7);
                if (r < 0) {
                    r = 0;
                } else if (r > 0xff) {
                    r = 0xff;
                }
            }
            M8(oa) = (uint8_t)r;
        }
    }
    /* halve the border cells of the output plane */
    for (uint32_t r = 0; r < 64; r++) {
        M8(out0 + 0x80 * r) >>= 1;
        M8(out0 + 0x7e + 0x80 * r) >>= 1;
    }
    for (uint32_t k = 0; k < 62; k++) {
        M8(out0 + 2 + 2 * k) >>= 1;
        M8(out0 + 0x80 * 63 + 2 + 2 * k) >>= 1;
    }
    M8(0x2191e58) = (uint8_t)(1 - M8(0x2191e58));
}

/* 0x4395a0  Ghidra FUN_004395a0  reference: functions/0x4395a0.c
   Per-frame camera step: when DAT_02191e68 == 1 the progress T (0x2191e6c, clamped to 1.0) moves the
   view from the old to the new camera (three angles wrapped to [-pi, pi]); otherwise the new values are
   copied. Then the view is written into the camera object at [DAT_02191ff8]. Unless the cell at the view
   centre is 0 in the table 0x218fe50 (a per-cell tile value), the height is pushed up and each of the three
   coordinates gets a random jitter (idiv of the random value by 2*tile). Last: the height is raised to the
   ground (f401540) when it is below the centre, and the orientation angle is wrapped to [0, 2*pi).
   Checked against procedure_assembly: the __ftol operands are c0*51.2 and c8*51.2 (0x4edd0c = 51.2), and
   the table index is the sum of the two byte indexes; constants 0x4edac8 (60), 0x4edaac (10), 0x4edab0 (1),
   0x4edad0 (2*pi), 0x4edd00 (pi), 0x4edd10 (-pi), 0x4edaa0 (0), 0x4edce4 (1/51.2). Float ops are done in
   float; the original runs x87 extended (a last-bit difference is possible, not checked by vectors).
   L1 only: calls f411ef0 and f401540 (other modules). */
static float wrap_pi_395(float a) {
    if (a <= 3.1415927f) {
        if (a < -3.1415927f) a = a + 6.2831855f;
    } else {
        a = a - 6.2831855f;
    }
    return a;
}

static int32_t ftol_395(float v) { return (int32_t)v; }   /* __ftol: truncation toward zero */

void f4395a0(void) {
    if (M32(0x2191e68u) == 1) {
        float t = MF(0x53be6cu) + MF(0x2191e6cu);
        if (1.0f < t) t = 1.0f;
        MF(0x2191e6cu) = t;
        float x0 = wrap_pi_395(MF(0x218fe14u) - MF(0x218fe2cu));
        float y0 = wrap_pi_395(MF(0x218fe18u) - MF(0x218fe30u));
        float z0 = wrap_pi_395(MF(0x218fe1cu) - MF(0x218fe34u));
        float F = MF(0x218fe20u) - MF(0x218fe38u);
        float G = MF(0x218fe24u) - MF(0x218fe3cu);
        float H = MF(0x218fe28u) - MF(0x218fe40u);
        float e = 1.0f - t;
        e = e * e * e;
        e = 1.0f - e * e;
        MF(0x218fe08u) = e * F + MF(0x218fe38u);
        MF(0x218fe0cu) = G * e + MF(0x218fe3cu);
        MF(0x218fe10u) = H * e + MF(0x218fe40u);
        MF(0x218fdfcu) = e * x0 + MF(0x218fe2cu);
        MF(0x218fe00u) = e * y0 + MF(0x218fe30u);
        MF(0x218fe04u) = e * z0 + MF(0x218fe34u);
    } else {
        M32(0x218fe08u) = M32(0x218fe20u);
        M32(0x218fe0cu) = M32(0x218fe24u);
        M32(0x218fe10u) = M32(0x218fe28u);
        M32(0x218fdfcu) = M32(0x218fe14u);
        M32(0x218fe00u) = M32(0x218fe18u);
        M32(0x218fe04u) = M32(0x218fe1cu);
    }
    uint32_t P = M32(0x2191ff8u);
    MF(P + 0xc0u) = MF(0x218fe08u);
    MF(P + 0xc4u) = MF(0x218fe0cu);
    MF(P + 0xc8u) = MF(0x218fe10u);
    MF(P + 0x20u) = MF(0x218fdfcu);
    MF(P + 0x30u) = MF(0x218fe00u);
    MF(P + 0x40u) = MF(0x218fe04u);

    if (M8(0x239b377u) != 3) {
        int32_t a = ftol_395(MF(P + 0xc0u) * 51.2f);
        int32_t b = ftol_395(MF(P + 0xc8u) * 51.2f);
        uint32_t idx = (uint32_t)(((uint8_t)((a >> 10) - 0x20) & 0x3f) * 0x40
                                  + ((uint8_t)((b >> 10) - 0x20) & 0x3f));
        uint8_t tv = M8(0x218fe50u + (M32(0x2191e58u) & 0xffu) + idx * 2u);
        if (tv != 0) {
            float inv = 1.0f / (M8(0x239b377u) == 4 ? 60.0f : 10.0f);
            int32_t m = (int32_t)tv * 2;
            uint32_t c;
            for (c = 0xc0u; c <= 0xc8u; c += 4u) {
                int32_t r = ((int32_t)f411ef0() % m) - (int32_t)tv;
                MF(P + c) = (float)r * inv + MF(P + c);
            }
        }
    }

    {
        uint8_t cv = M8(0x239b377u);
        int32_t x = ftol_395(MF(P + 0xc0u) * 51.2f);
        int32_t y = ftol_395(MF(P + 0xc4u) * 51.2f);
        int32_t z = ftol_395(MF(P + 0xc8u) * 51.2f);
        int32_t base = (cv != 0 ? -100 : 0) + 0x96;
        int32_t h = f401540(x, z, M32(0x2398518u));
        if (h < base + y) {
            int32_t h2 = f401540(x, z, M32(0x2398518u));
            MF(P + 0xc4u) = (float)(h2 - base) * 0.01953125f;
        }
    }
    {
        float a30 = MF(P + 0x30u);
        if (a30 <= 6.2831855f) {
            if (!(0.0f <= a30)) a30 = a30 + 6.2831855f;
        } else {
            a30 = a30 - 6.2831855f;
        }
        MF(P + 0x30u) = a30;
    }
    M32(P + 0xccu) = M32(P + 0xc0u);
    M32(P + 0xd0u) = M32(P + 0xc4u);
    M32(P + 0xd4u) = M32(P + 0xc8u);
}

/* 0x439a10  Ghidra FUN_00439a10  reference: functions/0x439a10.c */
void f439a10(void) {
    f4a23b0(0);
    f4a2570(1);
    f4a2580(0);
    f4a22e0(1);
    f4a24f0(0xffffffff);
    for (uint32_t k = 0; k < 2000; k++) {
        uint32_t h = f4a2060((int32_t)k);
        if (h != 0) {
            f4a2500(h);
            f4a1e40(0, 0, 0, 0, 1, 1);
        }
    }
}

/* 0x439a70  Ghidra FUN_00439a70  reference: functions/0x439a70.c, written from procedure_assembly.
 * Draws one frame of the 3D battle view: fog and light colour from the weather and the time of day, the camera
 * for the current view mode, the castles and the objects, the other players' markers, clouds or smoke, the
 * overlays, and shows the frame. `fade` 0xff draws no fade. Returns 1 when nothing was drawn (game not active
 * or no scene), else 0. */
#define SB_OBJ 0x26f0000u     /* the stack object handed to 0x4ab900/0x4ab980/0x4ab940 */
#define SB_MTX 0x26f0200u     /* 9 floats of the camera matrix, for 0x4a1c00 */
#define SB_QUAD 0x26f0240u    /* 4 points of 3 floats, for 0x4a1a90 */
extern void host_Sleep(uint32_t ms);
void f45b5f0(void);
void f4a1f00(int32_t x, int32_t y, uint32_t text);
void f4a2430(uint32_t a);
void f4a2550(uint32_t a);
uint32_t f407900(), f41efb0(), f430810(), f4319b0(), f431a60(), f4390c0(), f44d500(), f44e300(), f44e530(), f477db0(), f47b750(), f47f470(), f47f4a0(), f47f650(), f49fba0(), f49fe10(), f4a0010(), f4a1a90(), f4a1b90(), f4a1c00(), f4a1f20(), f4a2030(), f4a23e0(), f4a2410(), f4a2480(), f4a2490(), f4a24a0(), f4a9cd0(), f4aa020(), f4aa8c0(), f4aa940(), f4aa970(), f4aae40(), f4aafb0(), f4ab900(), f4ab940(), f4ab980();
static uint32_t sb_u(float f) { uint32_t u; memcpy(&u, &f, 4); return u; }
static int32_t sb_ftol(double v) { return (v > -9.2e18 && v < 9.2e18) ? (int32_t)(int64_t)v : 0; }
static double sb_s16(uint32_t a) { return (double)(int16_t)M16(a); }
static double sb_s8(uint32_t a) { return (double)(int8_t)M8(a); }
#define SB_C ((double)0.01953125f)
#define SB_2PI 6.2831854820251465
#define SB_SCREEN() f4a2510(0u, 0u, M32(0x51a634), M32(0x51a638), M32(0x51a830), M32(0x51a82c))
#define SB_OR(obj, off, v) (M32(M32(obj) + (off)) |= (uint32_t)(v))
#define SB_AND(obj, off, v) (M32(M32(obj) + (off)) &= (uint32_t)(v))
/* The light tint of the second player palette. Modes 2 and 3 map the values 1..3 differently. */
static void sb_tint(uint32_t r, uint32_t g, uint32_t b) { M32(0x51a818) = r; M32(0x51a81c) = g; M32(0x51a820) = b; }
/* The player's eye point: x (A), height (H), z (B), from the player record. */
static void sb_eye(uint32_t rec, double *a, double *h, double *b) {
    *a = sb_s8(rec + 0x237f478) * 20.0;
    *h = sb_s16(rec + 0x237f47a) * SB_C;
    *b = sb_s8(rec + 0x237f479) * -20.0;
}
static void sb_side(uint32_t rec, double *a, double *b) {
    switch (M8(rec + 0x237f486)) {
    case 0: *a += 80; *b -= 60; break;
    case 1: *a -= 60; *b -= 80; break;
    case 2: *a -= 80; *b += 60; break;
    case 3: *a += 60; *b += 80; break;
    }
}
/* The free camera behind the player (modes 2, 0x12, 0x10): only when the angles or the distance changed. */
static void sb_camera(uint32_t rec) {
    double A, H, B;
    float T, x, y, z;
    sb_eye(rec, &A, &H, &B);
    sb_side(rec, &A, &B);
    if (!(MF(0x52bbbc) != MF(0x52bbc4) || MF(0x221970c) != MF(0x2219710) || MF(0x52bbc0) != MF(0x52bbc8)))
        return;
    T = (float)(cos((double)MF(0x52bbbc)) * (double)MF(0x52bbc0));
    z = (float)(B - cos((double)MF(0x221970c)) * (double)T);
    y = (float)(-(sin((double)MF(0x52bbbc)) * (double)MF(0x52bbc0)) + H);
    x = (float)(sin((double)MF(0x221970c)) * (double)T + A);
    f4390c0(sb_u(x), sb_u(y), sb_u(z), M32(0x52bbbc), M32(0x221970c), 0u, 0u);
    {
        int32_t v = sb_ftol((double)MF(0x221970c) * (double)57.29578f);
        int16_t d = (int16_t)(0xb4 - v);
        M16(0x2378fc2) = (uint16_t)(((int32_t)d + 0x168) % 0x168);
    }
}
/* View from the selected cannon (mode 4), and the shot-follow camera after firing. */
static void sb_cannon_view(void) {
    uint32_t rec, off, idx, type, slot;
    uint32_t w;
    double A, H, B, C, e, f;
    float phi, x, y, z;
    int32_t ang, X, Y;
    double phid;
    rec = M32(0x2378c6c) * 0x160c;
    slot = M8(0x23a3838);
    off = rec + slot * 0x24;
    w = M16(off + 0x237ff02);
    e = (float)(w & 0x1f);
    f = (float)((w >> 5) & 0x1f);
    type = w >> 10;
    sb_eye(rec, &A, &H, &B);
    C = (float)((double)(int32_t)((uint32_t)(int32_t)(int8_t)M8(0x536480 + type) << 7) * SB_C);
    switch (M8(rec + 0x237f486)) {
    case 0: A += e * 5.0 + C; B -= f * 5.0 + C; break;
    case 1: A -= f * 5.0 + C; B -= e * 5.0 + C; break;
    case 2: A -= e * 5.0 + C; B += f * 5.0 + C; break;
    case 3: A += f * 5.0 + C; B += e * 5.0 + C; break;
    }
    X = sb_ftol(e);
    Y = sb_ftol(f);
    idx = M8(rec + Y + X * 24 + 0x2380104);
    if (M8(0x536480 + type) == 1) {
        if (idx < 0xfe)
            H -= sb_s16(0x534f18 + 2 * (M16(rec + idx * 12 + 0x237f4ee) >> 10)) * SB_C;
    } else if (type == 0x34 || type == 0x35) {
        H -= 70.0;
    }
    ang = (int32_t)((M16(off + 0x237ff12) & 0x3ff) * 91) / 16 - M8(rec + 0x237f486) * 1024;
    phid = (double)ang * (double)(1.0f / 4096) * SB_2PI;
    phi = (float)phid;
    switch (type) {
    case 0x22: case 0x23: case 0x24: case 0x25: case 0x26:
    case 0x2d: case 0x2e: case 0x2f: case 0x31: case 0x32: case 0x33: {
        uint32_t p = 0x218f218 + 12 * (type <= 0x26 ? type - 0x22 : type <= 0x2f ? type - 0x2d + 11 : type - 0x31 + 15);
        float s = (float)sin(phid), c = (float)cos((double)phi);
        double px = MF(p), py = MF(p + 4), pz = MF(p + 8);
        z = (float)((double)s * px + B - pz * (double)c);
        y = (float)(H + py);
        x = (float)((pz * (double)s + px * (double)c) + A);
        f4390c0(sb_u(x), sb_u(y), sb_u(z), 0u, sb_u(phi), 0u, 0u);
        break;
    }
    case 0x2b: case 0x2c: {
        uint32_t t = ((M16(off + 0x237ff0e) >> 10) + 5) * 11;
        double p = (double)(int32_t)t * (double)(1.0f / 4096) * -SB_2PI;
        float s1 = (float)sin(p);
        double c1d = cos(p);
        float c1 = (float)c1d;
        float v1 = (float)(c1d * 3.0 + (double)s1 * (double)-0.6f);
        float s2 = (float)sin(phid);
        int8_t cl = (int8_t)((M16(off + 0x237ff12) >> 10) + 5);
        float c2 = (float)cos(phid);
        float k = (float)((double)(-11 * cl) * (double)(1.0f / 4096) * SB_2PI);
        z = (float)(((double)s2 * 0.0 + B) - (double)v1 * (double)c2);
        y = (float)((((double)c1 * (double)-0.6f - (double)1.53f) - (double)s1 * 3.0) + H);
        x = (float)(((double)v1 * (double)s2 + (double)c2 * 0.0) + A);
        f4390c0(sb_u(x), sb_u(y), sb_u(z), sb_u(k), sb_u(phi), 0u, 0u);
        break;
    }
    case 0x30: {
        float s = (float)sin(phid), c = (float)cos((double)phi);
        z = (float)(((double)s * (double)0.68f + B) - (double)c * (double)3.57f);
        y = (float)(H - (double)2.02f);
        x = (float)(((double)c * (double)0.68f + (double)s * (double)3.57f) + A);
        f4390c0(sb_u(x), sb_u(y), sb_u(z), 0u, sb_u(phi), 0u, 0u);
        break;
    }
    }
    if (M8(0x2378caa) == 1 && MF(0x51a9bc) > 0 &&
        M8(0x2399974 + (int8_t)M8(0x2378c77) * 0x144) == 0 && M8(0x2378c84 + M32(0x2378c6c)) == 0) {
        MF(0x51a9bc) = (float)((double)MF(0x51a9bc) - (double)MF(0x53be6c));
        M32(0x21e7150) = 0x40a00000;
        if (M16(off + 0x237ff18) != 0x7fff || M16(off + 0x237ff1a) != 0x7fff) {
            float a, b, px, pz, ry, dzf, len, cr, sr, m;
            double dx, dz, q, an, S, Cs;
            int16_t h1, h3;
            f407900(M32(0x2378c6c), 6u);
            h1 = (int16_t)f41efb0((int32_t)(int8_t)M8(0x2378c6c), (uint32_t)M8(0x23a3838), 0x4fe288u);
            a = (float)((double)h1 * SB_C);
            f41efb0((int32_t)(int8_t)M8(0x2378c6c), (uint32_t)M8(0x23a3838), 0x4fe284u);
            h3 = (int16_t)f41efb0((int32_t)(int8_t)M8(0x2378c6c), (uint32_t)M8(0x23a3838), 0x4fe280u);
            b = (float)((double)h3 * SB_C);
            off = M32(0x2378c6c) * 0x160c + M8(0x23a3838) * 0x24;
            px = (float)(sb_s16(off + 0x237ff18) * SB_C);
            {
                int32_t r = (int32_t)f401540((int32_t)(int16_t)M16(off + 0x237ff18),
                                             (int32_t)(int16_t)M16(off + 0x237ff1a), M32(0x2398518));
                ry = (float)((double)r * SB_C);
            }
            off = M32(0x2378c6c) * 0x160c + M8(0x23a3838) * 0x24;
            pz = (float)(sb_s16(off + 0x237ff1a) * SB_C);
            dx = (double)px - (double)a;
            dz = (double)pz - (double)b;
            dzf = (float)dz;
            len = (float)sqrt(dz * (double)dzf + dx * dx);
            q = (double)dzf / (double)len * 0.99999;
            an = dx < 0 ? SB_2PI - acos(q) : acos(q);
            S = sin(0.3499999940395355);
            Cs = cos(0.3499999940395355);
            m = (float)(S * 0.0 - Cs * 170.0);
            cr = (float)cos(an);
            sr = (float)sin(an);
            z = (float)(((double)m * (double)cr + (double)sr * 0.0) + (double)pz);
            y = (float)((Cs * 0.0 - S * 170.0) + (double)ry);
            x = (float)(((double)m * (double)sr + (double)cr * 0.0) + (double)px);
            f4390c0(sb_u(x), sb_u(y), sb_u(z), 0x3eb33333u, sb_u((float)-an), 0u, 1u);
        }
    }
}
static void sb_crosshair_view(void) {          /* mode 6 */
    uint32_t slot = M8(0x23a3838), off, p, a4;
    double px, y0, z0, phid, s, c, k, h;
    float x, y, z, phi;
    off = M32(0x2378c6c) * 0x160c + slot * 0x24;
    if (M8(off + 0x237ff1c) != 0)
        return;
    p = M32(0x221fd40 + 4 * (M32(0x2378c6c) * 0x390 + slot));
    px = MF(p + 0xc0); y0 = MF(p + 0xc4); z0 = MF(p + 0xc8);
    phid = (double)((M16(off + 0x237ff20) - 0x400) & 0xfff) * (double)(1.0f / 4096) * SB_2PI;
    phi = (float)phid;
    s = sin(phid);
    c = cos((double)phi);
    if ((M8(off + 0x237ff1f) & 0x10) == 0) { a4 = 0x3ecccccd; k = 21.0; h = 11.0; }
    else { a4 = 0x3f2147ae; k = 121.0; h = 45.0; }
    z = (float)((s * 0.0 + z0) - c * k);
    y = (float)(y0 - h);
    x = (float)((c * 0.0 + s * k) + px);
    f4390c0(sb_u(x), sb_u(y), sb_u(z), a4, sb_u(phi), 0u, 0u);
}
static void sb_target_view(void) {             /* mode 10 */
    uint32_t dl = M8(0x23a3836), rec, w, r2, idx2;
    float e, f, A, B, H, C, dzf, len, angf, x, y, z;
    double dx, dz, q, an, s, c;
    if (dl == 0xff)
        return;
    rec = M32(0x2378c6c) * 0x160c;
    w = M16(rec + dl * 12 + 0x237f4ee);
    e = (float)(w & 0x1f);
    f = (float)((w >> 5) & 0x1f);
    if ((w >> 10) != 0x1b)
        return;
    A = (float)(sb_s8(rec + 0x237f478) * 20.0);
    H = (float)(sb_s16(rec + 0x237f47a) * SB_C);
    B = (float)(sb_s8(rec + 0x237f479) * -20.0);
    C = (float)((double)(int32_t)((uint32_t)(int32_t)(int8_t)M8(0x53649b) << 7) * SB_C);
    switch (M8(rec + 0x237f486)) {
    case 0: A = (float)((double)e * 5.0 + C + A); B = (float)((double)B - ((double)f * 5.0 + C)); break;
    case 1: A = (float)((double)A - ((double)f * 5.0 + C)); B = (float)((double)B - ((double)e * 5.0 + C)); break;
    case 2: A = (float)((double)A - ((double)e * 5.0 + C)); B = (float)((double)f * 5.0 + C + B); break;
    case 3: A = (float)((double)f * 5.0 + C + A); B = (float)((double)e * 5.0 + C + B); break;
    }
    idx2 = M8(rec + 0x2380a1e + M8(rec + 0x2380a21));
    r2 = idx2 * 0x160c;
    dx = (double)(((int32_t)(int16_t)M16(r2 + 0x237f47c) + (int16_t)M16(r2 + 0x237f47e)) >> 1) * SB_C - (double)A;
    dz = (double)(((int32_t)(int16_t)M16(r2 + 0x237f480) + (int16_t)M16(r2 + 0x237f482)) >> 1) * SB_C - (double)B;
    dzf = (float)dz;
    len = (float)sqrt(dz * (double)dzf + dx * dx);
    q = (double)dzf / (double)len * (double)0.99999f;
    an = (dx < 0 || dx == 0) ? acos(q) : SB_2PI - acos(q);
    angf = (float)an;
    s = sin((double)angf);
    c = cos((double)angf);
    z = (float)((s * 0.0 + (double)B) - c * (double)-2.0f);
    y = (float)((double)H - (double)16.5f);
    x = (float)((c * 0.0 - (s + s)) + (double)A);
    f4390c0(sb_u(x), sb_u(y), sb_u(z), 0u, sb_u(angf), 0u, 0u);
}
static void sb_light_matrix(void) {
    int i;
    for (i = 0; i < 3; i++) {
        uint32_t cam = M32(0x2191ff8);
        M32(SB_MTX + 12 * i) = M32(cam + 0x80 + 16 * i);
        M32(SB_MTX + 12 * i + 4) = M32(cam + 0x84 + 16 * i);
        M32(SB_MTX + 12 * i + 8) = M32(cam + 0x88 + 16 * i);
    }
    f4a1c00(SB_MTX);
}
static void sb_point(int i, float x, float y, float z) {
    MF(SB_QUAD + 12 * i) = x; MF(SB_QUAD + 12 * i + 4) = y; MF(SB_QUAD + 12 * i + 8) = z;
}
/* A solid colour box over the whole screen, then a line of text: the pause and the "waiting" notice. */
static void sb_notice(uint32_t text) {
    f4a23b0(0x80000000u);
    f4a1f50(0u, 0u, M32(0x51a634), M32(0x51a638));
    f4a23b0(0xffffffffu);
    f4a2430(M32(0x21e7130));
    f4a2550(3u);
    if (text)
        f4a1f00((int32_t)M32(0x51a634) >> 1, (int32_t)M32(0x51a638) >> 1, M32(text));
}

uint32_t f439a70(int32_t param_1) {
    uint32_t menu, colour, rgb, fade_colour, near_i, rec, obj, i, ebp;
    int32_t idx[4], a255, a100, t, ph;
    float dist[4], inv, nearv, light, wx, wz;
    if (M32(0x51a62c) == 0 || (uint32_t)f4a2720() == 0) {
        host_Sleep(5);
        M32(0x2191ff0) = M32(0x2378c58);
        return 1;
    }
    menu = M32(0x51a644 + M32(0x2191e70) * 4) == 0x280 ? 0x51f700u : 0x5205b0u;
    f44d500();
    f49fba0();
    f49fe10();
    f4a1e00(M32(0x2191ff8));
    f4a2510(0u, 0u, 0x280u, 0x1e0u, M32(0x51a830), M32(0x51a828));
    f438f80();
    f4a2500(M32(0x21920ec));
    f4a1e40(0u, 0u, 0u, 0u, 1u, 1u);

    /* weather: fog range and light colour from the four weather amounts */
    M32(0x218f068) = 0;
    if (M32(0x2378c90) == 0 && M32(0x2378c94) == 0 && M32(0x2378c98) == 0 && M32(0x2378c9c) == 0) {
        M32(0x2191ed0) = 0x469c4000;
        M32(0x51a6a8) = 0x46ea6000;
        rgb = 0xffffffffu;
    } else {
        double sum = MF(0x4edaa0), k;
        uint32_t R = 0, G = 0, Bl = 0;
        int32_t maxn = 0;
        M32(0x2191ed0) = 0;
        M32(0x51a6a8) = 0x46ea6000;
        for (i = 0; i < 4; i++) {
            int32_t n = MI32(0x2378c90 + 4 * i);
            double d, a, r;
            float nf, q;
            if (n == 0)
                continue;
            d = (double)MF(0x51a5ec + 4 * i) - (double)MF(0x51a5dc + 4 * i);
            nf = (float)n;
            a = -(double)MF(0x51a5dc + 4 * i) / d * (double)nf * (double)MF(0x4eddc8);
            {
                double top = 100.0 * a;
                double u = (100.0 - (double)MF(0x51a5dc + 4 * i)) / d * (double)nf * (double)MF(0x4eddc8);
                q = (float)-(top / (u - a));
            }
            r = (1.0 - a) / (1.0 / d * (double)nf * (double)MF(0x4eddc8));
            if ((double)q < (double)MF(0x2191ed0))
                MF(0x2191ed0) = q;
            if (r < (double)MF(0x51a6a8))
                MF(0x51a6a8) = (float)r;
            sum += (double)nf;
            R += MI32(0x51a5fc + 12 * i) * (uint32_t)n;
            G += MI32(0x51a600 + 12 * i) * (uint32_t)n;
            Bl += MI32(0x51a604 + 12 * i) * (uint32_t)n;
            if (maxn < n)
                maxn = n;
        }
        k = 1.0 / sum;
        M32(0x218f068) = maxn;
        rgb = 0xff000000u | ((sb_ftol((double)(int32_t)R * k) & 0xff) << 16) |
              ((sb_ftol((double)(int32_t)G * k) & 0xff) << 8) | (sb_ftol((double)(int32_t)Bl * k) & 0xff);
    }
    M32(0x51a6a4) = rgb;

    /* time of day darkens the light colour */
    t = MI32(0x2378c58);
    ph = (t >> 5) & 0xff;
    {
        uint32_t cr, cg, cb;
        if (ph < 0x80) {
            cr = cg = cb = 0xff;
        } else if (ph >= 0xa0 && ph < 0xe0) {
            cr = 0x14; cg = 0x1c; cb = 0x1e;
        } else {
            int32_t x = ph < 0xa0 ? 0x1400 - (t & 0x1fff) : (t & 0x1fff) - 0x1c00;
            cr = (uint8_t)(((x * 235) >> 10) + 0x14);
            cg = (uint8_t)(((x * 227) >> 10) + 0x1c);
            cb = (uint8_t)(((x * 225) >> 10) + 0x1e);
        }
        colour = 0xff000000u | (((((rgb >> 16) & 0xff) * cr >> 8) & 0xff) << 16) |
                 (((((rgb >> 8) & 0xff) * cg >> 8) & 0xff) << 8) | (((rgb & 0xff) * cb >> 8) & 0xff);
    }
    M32(0x51a6a4) = colour;
    f4a23e0(colour);
    f4a2410(M32(0x2191ed0), M32(0x51a6a8));
    f4a1f20(1u);
    f4a1d10();
    M32(M32(0x2191ff8) + 0x18) = 0;
    f4a1ee0(0u);
    f4a1f60();

    /* the camera of the current view */
    switch (M8(0x239b377)) {
    case 2:
        sb_camera(M32(0x2378c6c) * 0x160c);
        switch ((int8_t)M8(0x23a383b)) {
        case 0: case 1: sb_tint(0xff, 0xff, 0xff); break;
        case 2: sb_tint(0, 0xff, 0); break;
        case 3: sb_tint(0xff, 0, 0); break;
        }
        break;
    case 0x12:
        sb_camera(M32(0x2378c6c) * 0x160c);
        MF(0x221970c) = (float)((double)MF(0x53be6c) * 0.5 + (double)MF(0x221970c));
        break;
    case 0x10:
        sb_camera(M32(0x2191ee0) * 0x160c);
        break;
    case 3: {
        double A, H, B, T;
        float phi, Tf, x, y, z;
        rec = M32(0x2378c6c) * 0x160c;
        sb_eye(rec, &A, &H, &B);
        sb_side(rec, &A, &B);
        phi = (float)((double)M8(rec + 0x237f486) * -SB_2PI * 0.25 + SB_2PI);
        Tf = (float)(cos(1.5707963705062866) * 200.0);
        T = Tf;
        z = (float)(B - cos((double)phi) * T);
        y = (float)(sin(1.5707963705062866) * -200.0 + H);
        x = (float)(sin((double)phi) * T + A);
        f4390c0(sb_u(x), sb_u(y), sb_u(z), 0x3fc90fdbu, sb_u(phi), 0u, 0u);
        switch ((int8_t)M8(0x23a383b)) {
        case 0: sb_tint(0xff, 0xff, 0xff); break;
        case 1: sb_tint(0, 0, 0xff); break;
        case 2: sb_tint(0, 0xff, 0); break;
        case 3: sb_tint(0xff, 0, 0); break;
        }
        break;
    }
    case 4:
        if (M32(0x561480) == 0)
            sb_cannon_view();
        break;
    case 6:
        sb_crosshair_view();
        break;
    case 10:
        sb_target_view();
        break;
    }

    f4395a0();
    M32(0x2378c64) = sb_ftol(-(double)MF(0x221970c) * (double)MF(0x4edd54)) & 0xfff;
    f4a24f0(0xffffffffu);
    f4a1d70(3u, 0xff000000u, 0u);
    f4a2590(M32(0x51a824), M32(0x51a824), 0x3f800000u);
    f4a2030(0x2173a10u);
    f4a1d10();
    M32(M32(0x2191ff8) + 0x18) = M32(0x2192000);
    SB_OR(0x2192064, 0xd8, 0x10);
    SB_OR(0x219201c, 0xd8, 0x10);
    SB_OR(0x2192020, 0xd8, 0x10);
    SB_OR(0x2192024, 0xd8, 0x10);
    SB_OR(0x2192028, 0xd8, 0x10);
    MF(M32(0x2192020) + 0x30) = (float)((double)MF(0x53be6c) * (double)MF(0x4edd50) + (double)MF(M32(0x2192020) + 0x30));
    MF(M32(0x2192024) + 0x30) = (float)((double)MF(0x53be6c) * (double)MF(0x4edd4c) + (double)MF(M32(0x2192024) + 0x30));
    MF(M32(0x2192028) + 0x30) = (float)((double)MF(0x53be6c) * (double)MF(0x4edd48) + (double)MF(M32(0x2192028) + 0x30));
    f4a1ee0(0u);
    f4a1f60();

    /* two lights, placed relative to the camera */
    light = 0;
    {
        int k;
        for (k = 0; k < 2; k++) {
            uint32_t cam = M32(0x2192064);
            double up = k ? 300.0 : (double)MF(0x4edaa0);
            double v[3], o[3];
            float out[3];
            int j;
            for (j = 0; j < 3; j++) {
                uint32_t row = cam + 0x80 + 16 * j;
                double s = k ? (double)MF(row + 8) * up + (double)MF(row + 4) * (double)MF(0x4edaa0)
                             : ((double)MF(row + 8) + (double)MF(row + 4)) * (double)MF(0x4edaa0);
                v[j] = s - (double)MF(row) * 1500.0 + (double)MF(cam + 0xb0 + 4 * j);
            }
            cam = M32(0x2191ff8);
            for (j = 0; j < 3; j++)
                o[j] = ((v[2] * (double)MF(cam + 0xa0 + 4 * j) + v[1] * (double)MF(cam + 0x90 + 4 * j)) +
                        v[0] * (double)MF(cam + 0x80 + 4 * j)) + (double)MF(cam + 0xc0 + 4 * j);
            out[0] = (float)-o[0];
            out[1] = k ? -(float)o[1] : (float)-o[1];
            out[2] = (float)-o[2];
            if (k)
                light = (float)o[1];
            f4a24a0(M32(k ? 0x2191ebc : 0x2191eb8), sb_u(out[0]), sb_u(out[1]), sb_u(out[2]));
        }
    }
    f47f4a0(M32(0x2191ff8), 0x2173a10u);

    /* the sky object's turn, by the kind of the current level */
    switch (M8(0x2399975 + (int8_t)M8(0x2378c77) * 0x144)) {
    case 0: MF(M32(0x2192064) + 0x40) = (float)((double)(int32_t)(M32(0x2378c58) & 0x1fff) * (double)MF(0x4edd3c)); break;
    case 1: M32(M32(0x2192064) + 0x40) = 0x40bc7edd; break;
    case 2: M32(M32(0x2192064) + 0x40) = 0x3fc90fdb; break;
    case 3: M32(M32(0x2192064) + 0x40) = 0x4096cbe4; break;
    case 4: MF(M32(0x2192064) + 0x40) = (float)((double)(int32_t)((M32(0x2378c58) & 0x1fff) << 3) * (double)MF(0x4edd3c)); break;
    }
    f4a1d10();
    M32(M32(0x2191ff8) + 0x18) = M32(0x2192000);
    SB_AND(0x2192064, 0xd8, 0xffffffef);
    SB_AND(0x219201c, 0xd8, 0xffffffef);
    SB_AND(0x219201c, 0xd8, 0xfffffe3f);
    SB_OR(0x219201c, 0xd8, 0x40);
    SB_OR(0x219201c, 0xd8, 0x200);
    M32(M32(M32(0x219201c) + 0x144)) = M32(0x2173af0) | 0xff000000u;
    for (i = 0; i < 3; i++) {
        uint32_t o = 0x2192020 + 4 * i;
        SB_AND(o, 0xd8, 0xffffffef);
        SB_AND(o, 0xd8, 0xfffffe3f);
        SB_OR(o, 0xd8, 0x40);
        SB_OR(o, 0xd8, 0x200);
    }
    f4a1ee0(0u);
    f4a1f60();
    f4a1f20(0u);
    f4ab900(SB_OBJ);
    f4ab980(SB_OBJ, M32(0x2192064));
    fade_colour = M32(0x51a684);
    M32(0x56122c) = 0x10;
    if (!(light <= (double)MF(0x4edaa0))) {
        if (!(light <= (double)MF(0x4edab4))) {
            fade_colour = 0;
        } else {
            uint32_t a = 0xff - (uint32_t)sb_ftol(light), e = fade_colour >> 8, d, m;
            d = (e & 0xff0000) * a;
            m = (e & 0xff00) * a;
            e = (e & 0xff) * a;
            d = ((d & 0xff00ffffu) | m) & 0xffff00ffu;
            d = (d | e) & 0xffffff00u;
            fade_colour = d | (((fade_colour & 0xff) * a) >> 8);
        }
    }
    f4a24f0(0xffffffffu);
    f4a2580(0u);
    f4a2570(1u);
    M32(0x561220) = 0x27100;
    M32(0x561224) = 0x64;
    M32(0x561214) = SB_OBJ;
    M32(0x561228) = 0x4a559f80;
    M32(0x56121c) = 0;
    f4a2580(0u);
    f4a2570(0u);
    M32(0x561228) = 0x42700000;
    M32(0x56122c) = 0x11;
    f4aa020(0x561210u, 0xc4bb8000u, 0u, 0u, 0xd5u, M32(0x51a688));
    f4a1f20(1u);
    f4a2510(0u, 0u, 0x280u, 0x1e0u, M32(0x51a830), M32(0x51a82c));
    f47f470(M32(0x2191ff8), 0x2173a10u);

    /* the four players, nearest first */
    for (i = 0; i < 4; i++) {
        uint32_t cam = M32(0x2191ff8), r = i * 0x160c;
        double x = (double)(((int32_t)(int16_t)M16(r + 0x237f47c) + (int16_t)M16(r + 0x237f47e)) >> 1) * SB_C - (double)MF(cam + 0xc0);
        double y = sb_s16(r + 0x237f47a) * SB_C - (double)MF(cam + 0xc4);
        double z = (double)(((int32_t)(int16_t)M16(r + 0x237f480) + (int16_t)M16(r + 0x237f482)) >> 1) * SB_C - (double)MF(cam + 0xc8);
        idx[i] = i;
        dist[i] = (float)sqrt((z * z + y * y) + x * x);
    }
    {
        int p, j;
        for (p = 0; p < 2; p++)
            for (j = 2; j >= p; j--)
                if (dist[j] > dist[j + 1]) {
                    float d = dist[j];
                    int32_t n = idx[j];
                    dist[j] = dist[j + 1]; dist[j + 1] = d;
                    idx[j] = idx[j + 1]; idx[j + 1] = n;
                }
    }
    for (i = 0; i < 4; i++)
        if ((int32_t)M32(0x2378c54) > (int32_t)(M32(0x2378c6c) * 300 + 0x3fd) && M32(0x2191fec) != 0)
            M32(0x237f420 + M32(0x2378c6c) * 0x160c) = 0x8f;
    {
        float s = (float)((double)dist[1] + (double)dist[0]);
        double nr = 310.0, fr = 510.0;
        if ((double)dist[1] + (double)dist[0] < 1020.0) {
            double mu = (double)s * (double)MF(0x4edd2c);
            float mr = (float)mu;
            nr = mu * 310.0;
            fr = (double)mr * 510.0;
        }
        inv = (float)(1.0 / (fr - nr));
        nearv = (float)(nr - (double)dist[0]);
    }
    a255 = sb_ftol((double)inv * 255.0 * (double)nearv + 255.0);
    if (a255 < 0) a255 = 0; else if (a255 > 0xff) a255 = 0xff;
    f4a1d10();
    f4a2580(0u);
    f4a2570(1u);
    f4a23b0(0xffffffffu);
    f4a22e0(1u);
    sb_light_matrix();
    f4a2480(M32(0x2191eb8), M32(0x51a68c) & 0xffffff);
    f4a2490((M32(0x51a690) & 0xffffff) | ((uint32_t)a255 << 24));
    near_i = idx[0];
    rec = near_i * 0x160c;
    if (M8(rec + 0x2380a22) != 0) {
        uint32_t k = ((M8(rec + 0x2380a22) - 1) & 3) * 20;
        uint32_t c = f44e300(M32(0x51a690), k);
        f4a2490((c & 0xffffff) | ((uint32_t)a255 << 24));
    }
    SB_AND(0x2191eb8, 8, 0xfffffffe);
    SB_OR(0x2191ebc, 8, 1);
    SB_OR(0x2191ec0, 8, 1);
    SB_OR(0x2191ec4, 8, 1);
    SB_OR(0x2191ec8, 8, 1);
    SB_OR(0x2191ecc, 8, 1);
    if (M32(M32(0x219204c + near_i * 4) + 0x18) != 0)
        f431a60(M32(M32(0x219204c + near_i * 4) + 0x18));
    f4a1f60();
    f430810(near_i, (uint32_t)a255);
    SB_OR(0x2191eb8, 8, 1);
    SB_AND(0x2191ecc, 8, 0xfffffffe);
    M32(M32(0x219206c) + 0x108) = 0x218f008 + near_i * 24;
    MF(M32(0x219206c) + 0xc0) = (float)((double)(((int32_t)(int16_t)M16(rec + 0x237f47c) + (int16_t)M16(rec + 0x237f47e)) >> 1) * SB_C);
    MF(M32(0x219206c) + 0xc4) = (float)(sb_s16(rec + 0x237f47a) * SB_C);
    MF(M32(0x219206c) + 0xc8) = (float)((double)(((int32_t)(int16_t)M16(rec + 0x237f480) + (int16_t)M16(rec + 0x237f482)) >> 1) * SB_C);
    MF(M32(0x219206c) + 0x30) = (float)((double)M8(rec + 0x237f486) * (double)1.5707964f);
    M32(M32(0x2191ff8) + 0x18) = M32(0x219206c);
    f4a1d10();
    f4a1ee0(0u);
    f4a1f60();
    SB_OR(0x2191ecc, 8, 1);
    SB_AND(0x2191ebc, 8, 0xfffffffe);
    a100 = sb_ftol((double)inv * 100.0 * (double)nearv + 100.0);
    if (a100 < 0) a100 = 0; else if (a100 > 100) a100 = 100;
    {
        uint32_t v = (uint32_t)((int32_t)(M8(0x51a83d) * (uint32_t)a100) >> 8);
        v = (uint32_t)((int32_t)(v * (0x100 - M32(0x218f068))) >> 8);
        f4a23e0(0u);
        M8(0x51a83c) = (uint8_t)v;
    }
    {
        static const uint32_t off[9] = { 0xc0, 0xc4, 0xc8, 0xcc, 0xd0, 0xd4, 0x20, 0x30, 0x40 };
        int k;
        for (k = 0; k < 9; k++)
            M32(M32(0x219203c + near_i * 4) + off[k]) = M32(M32(0x2191ff8) + off[k]);
    }
    obj = f4a1e00(M32(0x219203c + near_i * 4));
    f4a1d10();
    f4a1ee0(0u);
    f4a1f60();
    f4a1e00(obj);
    f4a2480(M32(0x2191eb8), M32(0x51a68c) | 0xff000000u);
    f4a2490(M32(0x51a690) | 0xff000000u);
    f4a23e0(M32(0x51a6a4));
    SB_OR(0x2191ebc, 8, 1);
    ebp = 1;
    SB_AND(0x2191eb8, 8, 0xfffffffe);

    /* the frame around the selected building */
    if (M32(0x21e71a0) != 0) {
        f4a1d10();
        f4a1b90(M32(0x2191ff8));
        f4a2570(1u);
        f4a2580(1u);
        f4a22e0(3u);
        f4a23b0(M8(0x23a383b) == 2 ? M32(0x51a9c4) : M32(0x51a9c8));
        {
            uint8_t w = M8(0x239bd72);
            if (!(M8(0x23a383b) == 2 && (w == 0x2b || w == 0x2c || w == 0x2e || w == 0x2f || w == 0x30 || w == 0x33))) {
                uint32_t m = M32(0x21e71a0);
                double r = (double)(int8_t)M8(0x536480 + w) * (double)2.5f;
                float x0 = (float)((double)MF(m + 0xc0) - r), x1 = (float)(r + (double)MF(m + 0xc0));
                float z0 = (float)((double)MF(m + 0xc8) - r), z1 = (float)(r + (double)MF(m + 0xc8));
                float yy = MF(m + 0xc4);
                sb_point(0, x0, yy, z0);
                sb_point(1, x0, yy, z1);
                sb_point(2, x1, yy, z1);
                sb_point(3, x1, yy, z0);
                f4a1a90(SB_QUAD, 4u);
            }
        }
    }
    f4a1d10();
    f4a1b90(M32(0x2191ff8));
    f4a2570(1u);
    f4a2580(1u);
    f4a23b0(0u);
    {
        float x0 = (float)(sb_s16(rec + 0x237f47c) * SB_C - 20.0);
        float yy = (float)(sb_s16(rec + 0x237f47a) * SB_C);
        float z0 = (float)(sb_s16(rec + 0x237f480) * SB_C - 20.0);
        float z1 = (float)(sb_s16(rec + 0x237f482) * SB_C + 20.0);
        float x1 = (float)(sb_s16(rec + 0x237f47e) * SB_C + 20.0);
        sb_point(0, x0, yy, z0);
        sb_point(1, x0, yy, z1);
        sb_point(2, x1, yy, z1);
        sb_point(3, x1, yy, z0);
        f4a1a90(SB_QUAD, 4u);
        x0 = (float)(sb_s16(rec + 0x237f47c) * SB_C - 20.0);
        yy = (float)(sb_s16(rec + 0x237f47a) * SB_C);
        z0 = (float)(sb_s16(rec + 0x237f480) * SB_C - 20.0);
        x1 = (float)(sb_s16(rec + 0x237f47e) * SB_C + 20.0);
        z1 = (float)(sb_s16(rec + 0x237f482) * SB_C + 20.0);
        sb_point(0, x0, yy, z0);
        sb_point(1, x1, yy, z0);
        sb_point(2, x1, yy, z1);
        sb_point(3, x0, yy, z1);
        f4a1a90(SB_QUAD, 4u);
    }
    f4a1f60();
    f4a1d10();
    f4a2580(1u);
    f4a2570(0u);
    f4a23b0(0xffffffffu);
    f4a22e0(1u);
    f4a24f0(0xffffffffu);
    sb_light_matrix();

    for (i = 0; i < 4; i++) {
        uint32_t st = 0x2380a22 + i * 0x160c, o;
        if (M8(st) != 0) {
            uint32_t c = f44e300(M32(0x51a690), ((M8(st) - 1) & 3) * 20);
            f4a2490(c | 0xff000000u);
        }
        o = M32(0x219202c + i * 4);
        if (M32(o + 0x18) != 0) {
            M32(0x21e714c) = i;
            f431610(M32(o + 0x18));
        }
        f47b750(i);
        f4a2490(M32(0x51a690) | 0xff000000u);
    }
    if (M32(M32(0x219205c) + 0x18) != 0)
        f431610(M32(M32(0x219205c) + 0x18));
    f44e530();

    /* the small window that looks through another camera */
    if (M32(0x21e71a0) != 0 && M32(0x21e71a4) == ebp) {
        int32_t sel, x, y, w, h;
        uint32_t box;
        SB_SCREEN();
        f4a2570(1u);
        f4a2580(0u);
        f4a22e0(1u);
        f4a23b0(0xffff0000u);
        f4a2500(M32(0x21920e8 + M32(menu + 0x488) * 4));
        sel = (int8_t)M8(0x239b37a);
        y = M32(0x5606c4);
        x = M32(0x5606c0);
        switch ((uint32_t)sel) {
        case 0: x -= 0x28; break;
        case 1: y += 0x28; break;
        case 2: x += 0x28; break;
        case 3: y -= 0x28; break;
        }
        box = menu + (uint32_t)(sel * 5 + 0x122) * 4;
        w = M32(box + 0xc) - M32(box + 4);
        h = M32(box + 0x10) - M32(box + 8);
        f4a1e40(M32(box + 4), M32(box + 8), (uint32_t)(y - (w >> 1)), (uint32_t)(x - (h >> 1)), (uint32_t)w, (uint32_t)h);
        f4a2510(0u, 0u, 0x280u, 0x1e0u, M32(0x51a830), M32(0x51a82c));
        ebp = 1;
    }
    f4a1f60();
    if (M8(0x239b377) == 3) {
        SB_OR(0x2378a6c, 0xd8, 0x10);
    } else {
        SB_AND(0x2378a6c, 0xd8, 0xffffffef);
        SB_AND(0x2378a70, 0xd8, 0xffffffef);
    }
    f4a1d10();
    M32(M32(0x2191ff8) + 0x18) = M32(0x2192004);
    f4a1ee0(0u);
    f4a1f60();
    f4a1f20(0u);
    f4a2580(1u);
    f4a22e0(1u);
    f4a1d10();
    f4a2580(0u);
    f4a2570(0u);
    f4a23b0(0xffffffffu);
    f4a22e0(1u);
    f4a24f0(0xffffffffu);
    sb_light_matrix();
    for (i = 0x219202c; i < 0x219203c; i += 4)
        if (M32(M32(i) + 0x18) != 0)
            f4319b0(M32(M32(i) + 0x18));
    f4a2490(M32(0x51a690) | 0xff000000u);
    f4a1f60();
    f47f650(M32(0x2191ff8), 0x2173a10u);
    f4a1d10();

    /* clouds or smoke, carried by the wind */
    f4ab980(SB_OBJ, M32(0x2192064));
    M32(0x56122c) = !(light <= (double)MF(0x4edaa0)) ? 0x15 : 0x17;
    f4a24f0(0xffffffffu);
    f4a2580(0u);
    f4a2570(1u);
    M32(0x561220) = 0x27100;
    M32(0x561224) = 0x64;
    M32(0x561214) = SB_OBJ;
    M32(0x561228) = 0x49742400;
    M32(0x56121c) = 0;
    f4a9cd0(0x561210u, 0xc4bb8000u, 0u, 0u, fade_colour);
    {
        double fd = MF(0x4edaa0);
        int32_t q, snow;
        uint32_t e8;
        uint8_t lv;
        if (M8(near_i + 0x2378c88) != 0) {
            fd = 35520.0 / ((double)dist[0] + 16.0);
            if (fd > 255.0)
                fd = 255.0;
        }
        q = (int32_t)((uint32_t)sb_ftol(fd * fd) * M32(0x2378c60)) / 65535 - 10;
        snow = q < 0 ? 0 : q;
        lv = M8(0x2399880 + (int8_t)M8(0x2378c77) * 0x144);
        if (lv > 0xd && lv < 0x14 && snow < 0x3c)
            snow = 0x3c;
        e8 = (uint32_t)(MI32(0x2378c54) >> 5) & 0xff;
        wx = -(float)(int32_t)(M32(0x2384c60 + e8 * 8) + M32(0x2399868));
        wz = -(float)(int32_t)(M32(0x2384c64 + e8 * 8) + M32(0x239986c));
        f4aa8c0(0x5611a8u, sb_u((float)((double)wx * (double)MF(0x4edd1c))), 0xbf800000u,
                sb_u((float)((double)wz * (double)MF(0x4edd1c))), 0x41c80000u, M32(0x2378c5c));
        f4aa940(0x5611a8u, 0u, 0x46282d32u);
        f4ab980(SB_OBJ, M32(0x2191ff8));
        f4aa970(0x5611a8u, SB_OBJ, M32(0x53be6c));
        f4aae40(0x561118u, sb_u((float)((double)wx * (double)MF(0x4edd14))), 0xbf800000u,
                sb_u((float)((double)wz * (double)MF(0x4edd14))),
                sb_u((float)(sqrt((double)wz * (double)wz + (double)wx * (double)wx) * (double)MF(0x4edd18) + 2.5)),
                (uint32_t)snow);
    }
    f4ab980(SB_OBJ, M32(0x2191ff8));
    f4aafb0(0x561118u, SB_OBJ, M32(0x53be6c));
    f4a1f60();

    /* overlays */
    SB_OR(0x2191ec8, 8, 1);
    f4a24f0(0xffffffffu);
    f4a2580(1u);
    f4a2570(1u);
    f4a23d0(0x40000000u);
    SB_SCREEN();
    f4a1f20(0u);
    f43e8c0();
    f4a2490(0xff3c3c3cu);
    if (M8(0x534e99) != 1 && M8(0x239b377) == 1)
        f45b5f0();
    f4a2490(M32(0x51a690) | 0xff000000u);
    SB_AND(0x2191eb8, 8, 0xfffffffe);
    f45a330();
    f4a1f60();
    f4a23b0(0xffffffffu);
    f4a2570(1u);
    f4a2580(0u);
    f4a24f0(0xffffffffu);
    f4a0010();
    if (M32(0x2378c54) == 0)
        sb_notice(M32(0x2378c7c) == 1 ? 0x535f68u : M32(0x2378c7c) == 2 ? 0x535f6cu : 0u);
    if (M8(0x239b377) == 0x10)
        f477db0();
    if (M8(0x2378c44) != 0 && M8(0x239b377) != 0x12 && M8(0x239b377) != 0 && M8(0x239b377) != 0xb)
        sb_notice(0x536228u);
    SB_SCREEN();
    f438f80();
    f4a2580(1u);
    f4a23d0(0x40000000u);
    if (param_1 != 0xff) {
        f4a23b0((((0xff - (uint32_t)param_1) & 0xff) << 24) | 0xffffff);
        f4a1f50(0u, 0u, M32(0x51a634), M32(0x51a638));
    }
    f4a2730();
    f4a2620();
    f4a1f80(1u);
    host_Sleep(0);
    M32(0x2191ff0) = M32(0x2378c58);
    f4ab940(SB_OBJ);
    return 0;
}

/* 0x43d1c0  Ghidra FUN_0043d1c0  reference: functions/0x43d1c0.c
 * Draws one frame of the menu screens: the background, the screen's own page (battle lobby, key setup, high
 * scores, ...), the symbol and fade, and shows it. `level` 0xff draws no fade. */
#define FB_NAMES 0x26ffb00u     /* 49 picture names of 14 characters, built on the stack by the original */
#define FB_NAME 0x26ffae0u      /* the CString for the file name */
#define ICON M8(0x218fe48)
#define SHOWN_ICON M8(0x218fe49)
#define PAGE M8(0x218fe4a)

/* the pop-up entry the pointer M32(0x52dcb4) leads to */
static uint32_t fb_state(uint32_t off) { return M32(M32(0x52dcb4) + off) + 4; }

static void fb_names(void) {
    static const uint32_t from[49] = {
        0x529758, 0x529750, 0x529740, 0x529734, 0x529728, 0x52971c, 0x529710, 0x529708, 0x5296fc, 0x5296f4,
        0x5296ec, 0x5296e8, 0x5296e0, 0x5296d8, 0x5296cc, 0x5296bc, 0x5296b0, 0x5296a4, 0x529694, 0x529688,
        0x529680, 0x52967c, 0x529670, 0x529668, 0x52965c, 0x529654, 0x52964c, 0x529644, 0x52963c, 0x529634,
        0x529628, 0x529620, 0x529618, 0x529610, 0x529608, 0x529600, 0x5295f8, 0x5295f0, 0x5295e4, 0x5295dc,
        0x5295d4, 0x5295cc, 0x5295c4, 0x5295b8, 0x5295ac, 0x5295a0, 0x529598, 0x52958c, 0x529580};
    int i, k;
    for (i = 0; i < 49; i++) {
        uint32_t to = FB_NAMES + i * 14, s = from[i];
        for (k = 0; k < 14; k++) M8(to + k) = 0;
        for (k = 0; k < 13 && M8(s + k) != 0; k++) M8(to + k) = M8(s + k);
    }
}

/* The page of the screen that is up, when no network set-up is running. */
static int fb_page(void) {
    static const struct { uint8_t screen, id; } pages[5] = {{1, 'd'}, {4, 'h'}, {2, 'e'}, {3, 'f'}, {5, 'g'}};
    uint8_t mode = M8(0x239b377);
    if (mode == 0x14) {
        uint32_t p;
        int busy = 0;
        for (p = 0x2219bdf; p < 0x2219cb7; p += 0x48)
            if (M8(p) != 0xff) { busy = 1; break; }
        if (!busy) M32(fb_state(0x1c)) = 3;
        else if (M32(fb_state(0x1c)) == 3) {
            M32(fb_state(0x1c)) = 0;
            f473bf0();
            return 1;
        }
        f473bf0();
    } else if (mode == 8) {
        if (M8(0x534e90) == M8(0x534e91)) M32(fb_state(0x1c)) = 3;
        else if (M32(fb_state(0x1c)) == 3) {
            M32(fb_state(0x1c)) = 0;
            f47ada0();
            return 1;
        }
        f47ada0();
    } else if (mode == 0xf) {
        f472cf0();
    } else {
        uint8_t screen = M8(0x239bd74);
        int k;
        for (k = 0; k < 5; k++) {
            if (screen != pages[k].screen) continue;
            if (PAGE != pages[k].id) {
                switch (screen) {
                case 1: f48b8e0(); break;
                case 4: f48b530(); break;
                case 2: f48c910(); break;
                case 3: f48db40(); break;
                default: f48ec70(); break;
                }
                PAGE = pages[k].id;
            }
            switch (screen) {
            case 1: f48c1b0(); break;
            case 4: f48b620(); break;
            case 2: f48cc30(); break;
            case 3: f48dfc0(); break;
            default: f490e00(); break;
            }
            return 0;
        }
        /* the player's coat of arms */
        uint8_t arms = M8(0x2399dfc + (uint32_t)(int32_t)(int8_t)M8(0x2399d40));
        if (PAGE != arms) {
            M32(FB_NAME) = M32(0x53736c);
            if (M32(0x219210c) != 0) f4a1fb0(M32(0x219210c));
            PAGE = M8(0x2399dfc + (uint32_t)(int32_t)(int8_t)M8(0x2399d40));
            f4d0315((uint32_t *)(arena + FB_NAME), 0x528c10, M8(0x2399dfc + (uint32_t)(int32_t)(int8_t)M8(0x2399d40)) + 1);
            M32(0x219210c) = f4a2100(M32(FB_NAME), 0x1000003);
            f4d2e04(FB_NAME);
        }
        int32_t at = MI16(0x239bda0 + (int32_t)(int8_t)M8(0x23a383f) * 2) + (int8_t)M8(0x239bd80 + M8(0x239bd71));
        int32_t what = MI16(0x52afba + at * 2);
        uint8_t icon = M8(0x52b238 + what);
        ICON = icon;
        if (icon == '!') {
            icon = (uint8_t)(M8(0x2399dfc + M8(0x52aac2 + what * 4)) + '!');
            ICON = icon;
        }
        uint32_t sel = M32(0x2219b30);
        if (sel != 0 && M32(sel + 0x2c) == 3000) {
            icon = (uint8_t)((M8(0x23a383f) == 0) + 0x1f);
            ICON = icon;
        }
        if (icon != SHOWN_ICON) {
            M32(FB_NAME) = M32(0x53736c);
            fb_names();
            if (M32(0x2192108) != 0) f4a1fb0(M32(0x2192108));
            f4d0315((uint32_t *)(arena + FB_NAME), 0x529560, FB_NAMES + (uint32_t)ICON * 14);
            M32(0x2192108) = f4a2100(M32(FB_NAME), M32(0x518e30) == 0x20 ? 0x1010003 : 0x1000003);
            SHOWN_ICON = ICON;
            f4d2e04(FB_NAME);
        }
        f4889e0();
    }
    return 0;
}

/* The network set-up pages. */
static void fb_network(void) {
    if (M32(0x21e7154) == 1) {
        double t = (double)MF(0x53be6c) + (double)MF(0x21e7158);
        MF(0x21e7158) = (float)t;
        if (t > 0.5) {
            MF(0x21e7158) = 0;
            if (M32(0x52f07c) == 10) f49b2e0();
        }
    }
    if (M32(0x2378c7c) != 0) f49a300();
    if (M8(M32(0x52dcb4) + 1) == 1) {
        if (M32(0x2378c7c) != 0) {
            if (M32(0x21e7154) == 1) {
                f49d4d0();
                f49e880();
            } else {
                f49d530();
            }
        }
        M8(M32(0x52dcb4) + 1) = 0;
    }
    if (M32(0x21e7154) == 1 && M32(0x2219b8c + M32(0x221d384) * 0x48) == 1) {
        /* the host's start button is enabled when every joined player is ready */
        int32_t joined = 0;
        int ready = 1;
        uint32_t p;
        for (p = 0x2219bd0; p < 0x2219ca8; p += 0x48) {
            if (M8(p + 0xc) == 0xff) continue;
            joined++;
            if (M32(p) != 3) { ready = 0; break; }
        }
        if (ready && f49e8f0() == 1 && joined > 0) {
            if (M32(fb_state(0x18)) == 3) M32(fb_state(0x18)) = 0;
        } else {
            M32(fb_state(0x18)) = 3;
        }
    }
    if (M32(0x221d38c) == 0) {
        f46baa0();
    } else {
        M32(0x51a834) = 300;
        M32(0x51a838) = 100;
        M32(0x21e7148) = M32(0x535ff4);
        if (M32(0x2191e8c) == 1) {
            M32(0x2191e8c) = 0;
            f471af0();
        }
        f498cc0(0xf);
        if (M32(0x2378c7c) == 1) f49aff0();
        else if (M32(0x2378c7c) == 2) f49b060();
        M32(0x221d38c) = 0;
    }
}

uint32_t f43d1c0(int32_t level) {
    if (M32(0x51a62c) == 0 || f4a2720() == 0) {
        host_Sleep(5);
        return 1;
    }
    f4a2510(0, 0, M32(0x51a634), M32(0x51a638), M32(0x51a830), M32(0x51a82c));
    f438f80();
    f4a2500(M32(0x21920ec));
    f4a1e40(0, 0, 0, 0, 1, 1);
    f4a2580(1);
    f4a23d0(0x40000000);
    if (M8(0x239b377) != 9 || M8(0x239bd74) != 0) SHOWN_ICON = 0xff;
    if (M32(0x2191e88) == 0) {
        if (M8(0x239b377) == 0x13) {
            f497cf0();
            PAGE = 0xff;
        } else if (M32(0x2191e8c) == 0) {
            fb_page();
        } else {
            fb_network();
        }
    } else {
        f471c20();
    }
    f45a330();
    if (level != 0xff) {
        f4a23b0((uint32_t)(uint8_t)(0xff - (uint8_t)level) << 0x18);
        f4a1f50(0, 0, 800, 600);
    }
    f4a2730();
    f4a2620();
    f4a1f80(1);
    host_Sleep(0);
    return 0;
}
#undef FB_NAMES
#undef FB_NAME
#undef ICON
#undef SHOWN_ICON
#undef PAGE

/* 0x43e050  Ghidra FUN_0043e050: the loading screen.  A table of 31 names (7 bytes each) is copied from the
   .data block 0x5297e4..0x52988c onto the stack (here the scratch address TAB), the level byte picks one for
   the preview picture, five pictures and two fonts are loaded, the screen is drawn twice and all is freed.
   name is the CString local of the original. */
uint32_t f43e050(void) {
    extern void f4d0315(uint32_t *obj, uint32_t text, ...), f4a2500(uint32_t), f4a2660(uint32_t, uint32_t),
        f4a25c0(int32_t, int32_t, int32_t, int32_t, int32_t, int32_t, int32_t, int32_t),
        f459cc0(int32_t, int32_t, int32_t, int32_t), f4a1e40(uint32_t, uint32_t, uint32_t, uint32_t, uint32_t, uint32_t),
        f4a1f00(int32_t, int32_t, uint32_t), f4b8b92(uint32_t, uint32_t, ...), f4a2430(uint32_t), f4a2550(uint32_t),
        f4a2730(void), f4a2620(void), f4a1f80(uint32_t), f4a1fb0(uint32_t), f4a1fa0(uint32_t), f4d2e04(uint32_t);
    extern uint32_t f4a2100(uint32_t, uint32_t), f4a2720(void),
        f4a21e0(uint32_t, uint32_t, uint32_t, uint32_t, uint32_t, uint32_t),
        f4a21f0(uint32_t, uint32_t, uint32_t, uint32_t, uint32_t, uint32_t);
    static const struct { uint8_t at; uint32_t from; uint8_t len; } part[] = {{0, 0x529888, 5}, {7, 0x529880, 5}, {14, 0x529878, 5}, {21, 0x529870, 5}, {28, 0x529868, 5}, {35, 0x529860, 5}, {42, 0x52985c, 4}, {49, 0x529854, 5}, {56, 0x52984c, 5}, {63, 0x529844, 5}, {70, 0x52983c, 5}, {77, 0x529834, 5}, {84, 0x52982c, 5}, {91, 0x529828, 4}, {98, 0x529824, 4}, {105, 0x529820, 4}, {112, 0x52981c, 4}, {119, 0x529818, 4}, {126, 0x529814, 4}, {133, 0x529810, 4}, {140, 0x52980c, 4}, {147, 0x529808, 4}, {154, 0x529804, 4}, {161, 0x529800, 4}, {168, 0x5297fc, 4}, {175, 0x5297f8, 4}, {182, 0x5297f4, 4}, {189, 0x5297f0, 4}, {196, 0x5297ec, 4}, {203, 0x5297e8, 4}, {210, 0x5297e4, 4}};
    const uint32_t TAB = 0x26ffd00, SIZE = 0x26ffc00, TEXT = 0x26ffc80;
    uint32_t name, level, p;
    int32_t n;
    unsigned i;
#define W ((int32_t)M32(0x51a634))
#define H ((int32_t)M32(0x51a638))
#define SCALED(v) f4a2100(name, M32(0x518e30) == 0x20 ? (v) | 0x10000 : (v))

    name = M32(0x53736c);
    memset(arena + TAB, 0, 0xd9);
    for (i = 0; i < sizeof part / sizeof part[0]; i++)
        memcpy(arena + TAB + part[i].at, arena + part[i].from, part[i].len);
    if (M8(0x2378c75) != 6)
        level = M8(0x2399880 + (int8_t)M8(0x2378c77) * 0x144);
    else
        level = (uint8_t)(M8(0x2378c76) + 0x1b);

    M32(0x21e7124) = f4a2100(0x529330, 0x1000003);
    M32(0x21e7134) = f4a21e0(M32(0x51a8a4), M32(0x21e7124), 0x14, 0x14, 0, 7);
    M32(0x21e7128) = f4a2100(0x5287c8, 0x1000003);
    M32(0x21e7138) = f4a21f0(M32(0x51a8a4), M32(0x21e7128), 0x12, 0x14, 1, 7);
    f4d0315(&name, 0x5287a4);
    M32(0x21920e8) = f4a2100(name, 0x10);
    f4d0315(&name, 0x528778, M32(0x518e30));
    M32(0x21920ec) = SCALED(0x1000003);
    f4d0315(&name, 0x5297bc, M32(0x518e30));
    M32(0x21920f4) = SCALED(0x1000003);
    f4d0315(&name, 0x529794, M32(0x518e30));
    M32(0x21920f0) = SCALED(0x1000003);
    f4d0315(&name, 0x529768, TAB + level * 7);
    M32(0x21920f8) = f4a2100(name, 0x10);
    f4a2510(0, 0, M32(0x51a634), M32(0x51a638), M32(0x51a830), M32(0x51a82c));

    for (n = 0; n < 2 && M32(0x51a62c) != 0 && f4a2720() != 0; n++) {
        f4a23b0(0xffffffff);
        f4a2660(M32(0x21920e8), SIZE);
        f4a2500(M32(0x21920e8));
        f4a25c0(1, 1, 1, 1, 0x31f, 0x257, W - 1, H - 1);
        f4a25c0(1, 1, 1, 1, 0x31f, 0x257, W, H);
        f4a25c0(1, 1, 0, 0, 0x31f, 0x257, W - 1, H - 1);
        f4a25c0(0, 0, 1, 1, 0x320, 600, W - 1, H - 1);
        f4a25c0(0, 0, 0, 0, 0x320, 600, W, H);
        f459cc0((W - 0x320) / 2 - 0xb, (H - 600) / 2 - 0xc, 0x336, 0x270);
        f4a2500(M32(0x21920f8));
        f4a1e40(0, 0, (W - 0x320) / 2, (H - 600) / 2, 0x320, 600);
        f4a2430(M32(0x21e7138));
        f4a23b0(0x80f5f5ff);
        f4a2550(2);
        f4a1f00(W - 8, H - 0x18, M32(0x5361f0));
        f4a23b0(0xffffffff);
        f4a2500(M32(0x21920f4));
        f4a1e40(0, 0, (W - 0x127) / 2, (H - 0x84) / 2, 0x127, 0x84);
        f4a2500(M32(0x21920ec));
        {
            int32_t x0 = MI32(0x51fd58), y0 = MI32(0x51fd5c), x1 = MI32(0x51fd60), y1 = MI32(0x51fd64);
            f4a1e40(x0, y0, (x0 - x1 + W) / 2, (y0 - y1 + H) / 2, x1 - x0, y1 - y0);
        }
        f4a2430(M32(0x21e7134));
        f4a23b0(0xfff5f5ff);
        f4b8b92(TEXT, 0x52975c);
        f4a2550(3);
        f4a1f00(W / 2, H / 2 - 0xa, TEXT);
        f4a2730();
        f4a2620();
        f4a1f80(1);
    }

    for (p = 0x21920e8; p < 0x21920fc; p += 4)
        if (M32(p) != 0) {
            f4a1fb0(M32(p));
            M32(p) = 0;
        }
    f4a1fa0(M32(0x21e7134));
    p = M32(0x21e7124);
    M32(0x21e7134) = 0;
    f4a1fb0(p);
    p = M32(0x21e7138);
    M32(0x21e7124) = 0;
    f4a1fa0(p);
    p = M32(0x21e7128);
    M32(0x21e7138) = 0;
    f4a1fb0(p);
    M32(0x21e7128) = 0;
    f4d2e04(name);
    return 0;
#undef W
#undef H
#undef SCALED
}

/* 0x43e8c0  Ghidra FUN_0043e8c0: draw the battle screen of this frame (and the debug texts while the
   screen number 0x239b377 is 0).  The original formats into a 96 byte stack buffer; here the buffer is the
   scratch address TEXT. */
uint32_t f43e8c0(void) {
    extern void f4513d0(void), f477c90(void), f4a2430(uint32_t), f4a2550(uint32_t), f499c20(void),
        f45a340(void), f456c40(void), f458d70(void), f45b450(void), f40ceb0(void), f498cc0(uint32_t),
        f45a890(void), f45b5f0(void), f4580b0(void), f45aaf0(void), f4598c0(void), f454880(void),
        f452480(void), f454b50(void), f4563d0(void), f45b8c0(void), f45ae70(void), f451e70(void),
        f455c70(void), f455a00(void), f462260(void), f465ae0(void), f477a10(void),
        f4a1f00(int32_t, int32_t, uint32_t), f4b8b92(uint32_t, uint32_t, ...);
    const uint32_t TEXT = 0x26ffe00;
    uint8_t screen = M8(0x239b377);
#define SCREEN() f4a2510(0, 0, M32(0x51a634), M32(0x51a638), M32(0x51a830), M32(0x51a82c))
#define P(o) M32((o) + M32(0x2378c6c) * 0x160c)

    if (screen != 9 && screen != 0x10 && screen != 0) f4513d0();
    screen = M8(0x239b377);
    if (screen == 2 || screen == 4 || screen == 0x10 || screen == 6) f477c90();
    f4a2430(M32(0x21e7130));
    f4a2550(1);
    f4a23b0(0x80ffffff);
    if (M8(0x239b377) == 0) {
        uint8_t shown = 0, known = 0;
        int32_t i, y;
        uint8_t q;
        f4a23b0(0xffff0000);
        f4b8b92(TEXT, 0x529994);                                   /* "DEBUG MODE" */
        f4a1f00(0, 0, TEXT);
        if (M8(M32(0x2378c6c) + 0x2399882 + (int8_t)M8(0x2378c77) * 0x144) != 0) {
            uint32_t order, mask, avail, have;
            f4a23b0(0x80ffffff);
            f4b8b92(TEXT, 0x52998c, P(0x237f4e0));  f4a1f00(10, 0x96, TEXT);
            f4b8b92(TEXT, 0x529984, P(0x237f4dc));  f4a1f00(10, 0xaa, TEXT);
            f4b8b92(TEXT, 0x52997c, P(0x237f4e4));  f4a1f00(10, 0xbe, TEXT);
            f4b8b92(TEXT, 0x529974, P(0x237f4e8));  f4a1f00(10, 0xd2, TEXT);
            {
                uint32_t P1 = M32(0x2378c6c) * 0x160c;
                int32_t pos = (int8_t)M8(0x237f441 + P1);
                uint32_t list = M32(0x5354dc + (int8_t)M8(0x237f487 + P1) * 0x14);
                f4b8b92(TEXT, 0x529964, pos, M32(0x535828 + M8(list + pos) * 4));
                f4a1f00(10, 0xe6, TEXT);
            }
            avail = M32(0x2399934 + (M32(0x2378c6c) + (int8_t)M8(0x2378c77) * 0x51) * 4);
            have = M32(0x237f42c + M32(0x2378c6c) * 0x160c);
            order = M32(0x5354c0 + M8(0x237f488 + M32(0x2378c6c) * 0x160c) * 4);
            do {
                mask = 1u << ((M8(order) - 0x5a) & 31);
                order++;
                if (avail & mask) {
                    shown++;
                    if (have & mask) known++;
                }
                /* ORIGINAL BUG: the end of the list ('n') is looked for in the bit mask, which is never 0x6e */
            } while (mask != 0x6e && shown < 4);
            if (known < 4)
                f4b8b92(TEXT, 0x529958, known);
            else
                f4b8b92(TEXT, 0x529938);
            f4a1f00(10, 0xfa, TEXT);
        }
        f4a23b0(0xffffbe50);
        f4b8b92(TEXT, 0x529924, (int32_t)(int8_t)M8(0x2378c77),
                M8(0x5364b7 + (int8_t)M8(0x2378c75) * 8 + (int8_t)M8(0x2378c76)));
        f4a1f00(10, 0x1e, TEXT);
        f4b8b92(TEXT, 0x529918, M8(0x239ab9a));  f4a1f00(10, 0x50, TEXT);
        f4b8b92(TEXT, 0x52990c, M8(0x239ab9b));  f4a1f00(10, 100, TEXT);
        f4b8b92(TEXT, 0x529900, M8(0x239ab9c));  f4a1f00(10, 0x78, TEXT);
        f4b8b92(TEXT, 0x5298ec, P(0x23809f0));   f4a1f00(10, 400, TEXT);
        for (i = 0, y = 300; i < 4; i++, y += 0x14) {
            f4b8b92(TEXT, 0x5298d8, P(0x237f428));
            f4a1f00(10, y, TEXT);
        }
        SCREEN();
        q = (uint8_t)((int32_t)(M32(0x2378c54) - M32(0x237f3cc)) / 0xa0);
        if (q >= 8)
            f4b8b92(TEXT, 0x5298c0, M32(0x239b354));
        else if (q >= 4)
            f4b8b92(TEXT, 0x5298a8, M32(0x239b354));
        else if (q >= 1)
            f4b8b92(TEXT, 0x529890, M32(0x239b354));
        f4a2430(M32(0x21e7138));                /* below 1: the text of the line before is drawn again */
        f4a1f00(10, 10, TEXT);
    }
    SCREEN();

    switch (M8(0x239b377)) {
    case 0: case 5:
        f499c20();
        break;
    case 1: {
        uint32_t state;
        f45a340(); f456c40(); f458d70(); f45b450();
        state = M8(0x23a383f);
        if ((state == 0xf && M8(0x237f4d0 + M32(0x2378c6c) * 0x160c) == 0) ||
            (state == 0x10 && M8(0x237f4ce + M32(0x2378c6c) * 0x160c) == 0)) {
            f40ceb0();
            f498cc0(M8(0x239b376));
        }
        f499c20(); f45a890(); f45b5f0(); f4580b0(); f451e70();
        break;
    }
    case 2:
        f45a340(); f456c40(); f458d70(); f45aaf0(); f499c20(); f45a890(); f45ae70(); f451e70();
        break;
    case 3:
        f499c20(); f4598c0();
        break;
    case 4: case 6:
        f45a340(); f458d70(); f45aaf0();
        SCREEN();
        if (M8(0x239b377) == 4)
            f452480();
        else
            f454b50();
        f499c20(); f45a890(); f45ae70(); f451e70();
        break;
    case 7:
        f45aaf0();
        if (M8(0x237f4c4 + M32(0x2378c6c) * 0x160c) == 0) {
            f40ceb0();
            f498cc0(M8(0x239b376));
        } else {
            f4563d0();
        }
        f499c20(); f45a890(); f45ae70(); f451e70();
        break;
    case 10:
        f45a340(); f454880(); f458d70(); f45aaf0(); f499c20(); f45a890(); f45ae70(); f451e70();
        break;
    case 0xb:
        f45b8c0();
        break;
    case 0x11:
        f45a340(); f456c40(); f458d70(); f45aaf0(); f499c20(); f45a890(); f45ae70(); f451e70(); f455c70();
        break;
    case 0x12:
        f455a00(); f499c20(); f458d70();
        break;
    case 0x15:
        f45aaf0(); f462260(); f499c20(); f45a890(); f45ae70(); f451e70();
        break;
    }
    f465ae0();
    if (M32(0x2191ee4) == 1) f477a10();
    return 0;
#undef SCREEN
#undef P
}

/* 0x43f020  Ghidra FUN_0043f020  reference: functions/0x43f020.c */
uint32_t f43f020(int32_t param_1) {
    param_1 = param_1 * 0x40;
    f44cfc0();                            /* pops the free list; the new head is left in M32(0x51a810) */
    int32_t iv4 = (int32_t)M32(0x51a810);
    M8(0x23a433c + param_1) = (uint8_t)iv4;
    if (iv4 == 0xff) {
        return 0xffffffff;
    }
    f44cfe0(iv4);
    int16_t sA = (int16_t)M16(0x23a4314 + param_1);
    uint32_t iv5 = f4a1c90(M32(0x219205c), 0, 0, 0, 0, 0x461c4000);
    M32(0x561308 + 12 * (uint32_t)iv4) = iv5;
    M32(iv5 + 0xd8) |= 0x20000;
    iv4 = (int32_t)NH(iv4);
    M32(iv4 + 8) = ((uint32_t)sA + 0x40u) | 0xb1ec000;
    M16(0x23a432c + param_1) = M16(0x23a431a + param_1);
    M16(0x23a432e + param_1) = M16(0x23a431c + param_1);
    M16(0x23a4330 + param_1) = M16(0x23a431e + param_1);
    MF(iv4 + 0xc0) = (float)(int16_t)M16(0x23a431a + param_1) * 0.01953125f;
    MF(iv4 + 0xc4) = (float)(int16_t)M16(0x23a431c + param_1) * 0.01953125f;
    int16_t sC = (int16_t)M16(0x23a431e + param_1);
    M32(iv4 + 0xd8) &= 0xfffffff8;
    MF(iv4 + 200) = (float)sC * 0.01953125f;
    MF(iv4 + 0xc0) = ((float)((int16_t)M16(0x23a431a + param_1) - (int16_t)M16(0x23a432c + param_1))
                      * MF(0x53be68) + (float)(int16_t)M16(0x23a432c + param_1)) * 0.01953125f;
    MF(iv4 + 0xc4) = ((float)((int16_t)M16(0x23a431c + param_1) - (int16_t)M16(0x23a432e + param_1))
                      * MF(0x53be68) + (float)(int16_t)M16(0x23a432e + param_1)) * 0.01953125f;
    MF(iv4 + 200) = ((float)((int16_t)M16(0x23a431e + param_1) - (int16_t)M16(0x23a4330 + param_1))
                     * MF(0x53be68) + (float)(int16_t)M16(0x23a4330 + param_1)) * 0.01953125f;
    switch (M16(0x23a4314 + param_1)) {
    case 9:
    case 10:
    case 0xb:
    case 0xe:
    case 0x11: {
        int16_t sX = (int16_t)M16(0x23a4320 + param_1);
        int16_t sY = (int16_t)M16(0x23a4324 + param_1);
        int16_t sZ = (int16_t)M16(0x23a4322 + param_1);
        long double a = atan2l((long double)sX, (long double)sY);
        M32(iv4 + 0x40) = 0;
        long double c = cosl(-a);
        long double s = sinl(-a);
        long double b = atan2l(c * (long double)sY - (long double)sX * s, (long double)sZ);
        MF(iv4 + 0x20) = (float)(b - 1.5707964L);
        MF(iv4 + 0x30) = (float)a;
        break;
    }
    default:
        break;
    }
    return 0;
}

/* 0x43f220  Ghidra FUN_0043f220  reference: functions/0x43f220.c */
uint32_t f43f220(int32_t param_1) {
    uint32_t base = (uint32_t)param_1 * 0x40;
    if (M8(0x23a433c + base) == 0xff) {
        return 0xffffffff;
    }
    uint32_t iv7 = NH(M8(0x23a433c + base));
    if (iv7 != 0) {
        MF(iv7 + 0xc0) = ((float)((int16_t)M16(0x23a431a + base) - (int16_t)M16(0x23a432c + base))
                          * MF(0x53be68) + (float)(int16_t)M16(0x23a432c + base)) * 0.01953125f;
        MF(iv7 + 0xc4) = ((float)((int16_t)M16(0x23a431c + base) - (int16_t)M16(0x23a432e + base))
                          * MF(0x53be68) + (float)(int16_t)M16(0x23a432e + base)) * 0.01953125f;
        MF(iv7 + 200) = ((float)((int16_t)M16(0x23a431e + base) - (int16_t)M16(0x23a4330 + base))
                         * MF(0x53be68) + (float)(int16_t)M16(0x23a4330 + base)) * 0.01953125f;
        switch (M16(0x23a4314 + base)) {
        case 9:
        case 10:
        case 0xb:
        case 0xe:
        case 0x11: {
            int16_t sX = (int16_t)M16(0x23a4320 + base);
            int16_t sY = (int16_t)M16(0x23a4324 + base);
            int16_t sZ = (int16_t)M16(0x23a4322 + base);
            long double a = atan2l((long double)sX, (long double)sY);
            M32(iv7 + 0x40) = 0;
            long double c = cosl(-a);
            long double s = sinl(-a);
            long double b = atan2l(c * (long double)sY - (long double)sX * s, (long double)sZ);
            MF(iv7 + 0x20) = (float)(b - 1.5707964L);
            MF(iv7 + 0x30) = (float)a;
            break;
        }
        default:
            break;
        }
    }
    float local_c = 0.1f;
    float local_10 = 9.3e-05f;
    uint8_t uVar6 = M8(0x51a469);
    uint8_t local_14 = M8(0x51a46a);
    uint8_t local_13 = M8(0x51a46b);
    uint8_t local_12 = 0, local_11 = 0;
    int kind = (int)M16(0x23a4314 + base);
    int jump_to_loop = 0;     /* 1: the switch went to LAB_0043f543 (skip its own settings) */
    switch (kind) {
    case 0:
    case 2:
    case 4:
        local_12 = 0x3f;
        local_11 = 0xfe;
        local_14 = M8(0x51a45e);
        local_13 = M8(0x51a45f);
        local_c = 0.3f;
        local_10 = 3.3e-05f;
        uVar6 = M8(0x51a45d);
        jump_to_loop = 1;
        break;
    case 1:
    case 3:
    case 10:
        for (int k = 0; k < 8; k++) {
            uint32_t p = f4a8e60();
            if (p != 0) {
                f411ef0();
                M32(p + 0x48) = M32(0x2378c54) + 4;
                MF(p + 8) = (float)((((int)((int16_t)M16(0x23a431a + base) - (int16_t)M16(0x23a432c + base))) * k >> 3)
                                    + (int16_t)M16(0x23a432c + base)) * 0.01953125f;
                MF(p + 0xc) = (float)((((int)((int16_t)M16(0x23a431c + base) - (int16_t)M16(0x23a432e + base))) * k >> 3)
                                      + (int16_t)M16(0x23a432e + base)) * 0.01953125f;
                int16_t sB = (int16_t)M16(0x23a4330 + base);
                int16_t sE = (int16_t)M16(0x23a431e + base);
                M32(p + 0x20) = 0;
                MF(p + 0x10) = (float)((((int)sE - (int)sB) * k >> 3) + (int)sB) * 0.01953125f;
                uint8_t cc = (uint8_t)(k * 5 + 'y');
                M8(p + 0x1f) = cc;
                M8(p + 0x1d) = cc;
                M32(p + 0x14) = 0x40000000;
                M32(p + 0x18) = 0x40000000;
                M8(p + 0x1e) = (uint8_t)(k - 9);
                M8(p + 0x1c) = 0;
                M32(p + 0x4c) = 0;
                M32(p + 0x50) = 0;
                M32(p + 0x54) = 0;
                M32(p + 0x58) = 0;
                M32(p + 0x5c) = 0;
                M32(p + 0x60) = 0;
                M32(p + 100) = 0x3d75c28f;
                M32(p + 0x68) = 0x3d75c28f;
                M8(p + 0x6f) = 0xd8;
                M8(p + 0x6e) = 0xf8;
                M8(p + 0x6d) = 0xd8;
                M8(p + 0x6c) = 0;
                M32(p + 0x70) = 0;
                f4a8e80(p);
            }
        }
        local_12 = 0x5f;
        local_11 = 0xfd;
        local_c = 0.1f;
        local_10 = 9.3e-05f;
        uVar6 = M8(0x51a460);
        local_14 = M8(0x51a461);
        local_13 = M8(0x51a462);
        break;
    case 9:
    case 0xb:
        local_12 = 0x3f;
        local_11 = 0xfe;
        local_c = 0.2f;
        local_10 = 1.3e-05f;
        uVar6 = M8(0x51a463);
        local_14 = M8(0x51a464);
        local_13 = M8(0x51a465);
        break;
    case 0xc:
    case 0xd:
    case 0x10:
        local_12 = 0x3f;
        local_11 = 0xfe;
        local_c = 0.3f;
        local_10 = 3.3e-05f;
        uVar6 = M8(0x51a454);
        local_14 = M8(0x51a455);
        local_13 = M8(0x51a456);
        break;
    case 0xe:
    case 0x11:
        local_12 = 0x3f;
        local_11 = 0xfe;
        local_c = 0.5f;
        local_10 = 9.3e-05f;
        break;
    case 0xf:
    case 0x17:
        uVar6 = M8(0x51a466);
        local_14 = M8(0x51a467);
        local_13 = M8(0x51a468);
        local_12 = 0x3f;
        local_11 = 0xfe;
        local_c = 0.3f;
        local_10 = 3.3e-05f;
        break;
    case 0x18:
        local_12 = 0x3f;
        local_11 = 0xfe;
        local_c = 0.3f;
        local_10 = 3.3e-05f;
        break;
    default:
        uVar6 = M8(0x51a454);
        local_14 = M8(0x51a455);
        local_13 = M8(0x51a456);
        break;
    }
    (void)jump_to_loop;
    for (int k = 8; k != 0; k--) {
        uint32_t p = f4a8e60();
        if (p != 0) {
            uint32_t u8 = f411ef0() & 0xff;
            int32_t r9 = (int32_t)f411ef0();
            M32(p + 0x48) = M32(0x2378c54) + 0x1e;
            float fV4 = (float)r9 * local_10 + local_c;
            MF(p + 8) = (float)((((int)((int16_t)M16(0x23a431a + base) - (int16_t)M16(0x23a432c + base)) * (int)u8) >> 8)
                                + (int16_t)M16(0x23a432c + base)) * 0.01953125f;
            MF(p + 0xc) = (float)((((int)((int16_t)M16(0x23a431c + base) - (int16_t)M16(0x23a432e + base)) * (int)u8) >> 8)
                                  + (int16_t)M16(0x23a432e + base)) * 0.01953125f;
            int16_t sB = (int16_t)M16(0x23a4330 + base);
            int16_t sE = (int16_t)M16(0x23a431e + base);
            M8(p + 0x1f) = local_12;
            M8(p + 0x1e) = uVar6;
            M32(p + 0x20) = 0;
            M32(p + 100) = 0x3d75c28f;
            M32(p + 0x68) = 0x3d75c28f;
            M8(p + 0x1d) = local_14;
            M8(p + 0x1c) = local_13;
            M32(p + 0x4c) = 0;
            MF(p + 0x10) = (float)((((int)(sE - sB) * (int)u8) >> 8) + sB) * 0.01953125f;
            M32(p + 0x50) = 0;
            M32(p + 0x54) = 0;
            MF(p + 0x14) = fV4;
            MF(p + 0x18) = fV4;
            M32(p + 0x58) = 0;
            M32(p + 0x5c) = 0;
            M32(p + 0x60) = 0;
            M8(p + 0x6f) = local_11;
            M8(p + 0x6e) = 0;
            M8(p + 0x6d) = 0;
            M8(p + 0x6c) = 0;
            M32(p + 0x70) = 0;
            f4a8e80(p);
        }
    }
    return 0;
}

/* 0x43f730  Ghidra FUN_0043f730  reference: functions/0x43f730.c */
uint32_t f43f730(int32_t param_1) {
    uint32_t idx = M8(0x23a433c + (uint32_t)param_1 * 0x40);
    if (idx == 0xff) {
        return 0xffffffff;
    }
    uint32_t h = NH(idx);
    if (h != 0) {
        f4a2250(h);
        f4a2130(h);
        NH(M8(0x23a433c + (uint32_t)param_1 * 0x40)) = 0;
    }
    f44d030((int32_t)M8(0x23a433c + (uint32_t)param_1 * 0x40));
    return 0;
}

/* 0x43f790: spawns the particles, flying parts and flashes of the effect record with index param_1
   (64-byte records at 0x23a4314): debris of a hit, fires, smoke, sparks */
/* helpers of 0x43f790 */
uint32_t f49f950();
uint32_t f49f980();
static uint32_t p43_bits(float f) { uint32_t u; memcpy(&u, &f, 4); return u; }
/* the CRT acos ends in FPATAN, whose result has extended precision; the next operation rounds it */
static long double crt_acos(double x) { return atan2l(sqrt((1.0 + x) * (1.0 - x)), x); }
#ifndef MI16
#define MI16(a) (*(int16_t *)(arena + (a)))
#endif
typedef unsigned char byte; typedef uint8_t undefined1; typedef uint32_t undefined4; typedef uint32_t uint; typedef uint16_t ushort;
#define DAT_0051a454 (*(uint8_t *)(arena + 0x51a454))
#define DAT_0051a455 (*(uint8_t *)(arena + 0x51a455))
#define DAT_0051a456 (*(uint8_t *)(arena + 0x51a456))
#define DAT_0051a463 (*(uint8_t *)(arena + 0x51a463))
#define DAT_0051a464 (*(uint8_t *)(arena + 0x51a464))
#define DAT_0051a465 (*(uint8_t *)(arena + 0x51a465))
#define DAT_0051a46c (*(uint8_t *)(arena + 0x51a46c))
#define DAT_0051a46d (*(uint8_t *)(arena + 0x51a46d))
#define DAT_0051a46e (*(uint8_t *)(arena + 0x51a46e))
#define DAT_0051a46f (*(uint8_t *)(arena + 0x51a46f))
#define DAT_0051a470 (*(uint8_t *)(arena + 0x51a470))
#define DAT_0051a471 (*(uint8_t *)(arena + 0x51a471))
#define DAT_0051a472 (*(uint8_t *)(arena + 0x51a472))
#define DAT_0051a473 (*(uint8_t *)(arena + 0x51a473))
#define DAT_0051a474 (*(uint8_t *)(arena + 0x51a474))
#define DAT_0051a475 (*(uint8_t *)(arena + 0x51a475))
#define DAT_0051a476 (*(uint8_t *)(arena + 0x51a476))
#define DAT_0051a477 (*(uint8_t *)(arena + 0x51a477))
#define DAT_00535274 (*(signed char *)(arena + 0x535274))
#define DAT_0218efe4 (*(int32_t *)(arena + 0x218efe4))
#define DAT_0218effc (*(int32_t *)(arena + 0x218effc))
#define DAT_0218f000 (*(int32_t *)(arena + 0x218f000))
#define DAT_0219200c (*(int32_t *)(arena + 0x219200c))
#define DAT_02229018 (*(uint8_t *)(arena + 0x2229018))
#define DAT_02229019 (*(uint8_t *)(arena + 0x2229019))
#define DAT_0222901a (*(uint8_t *)(arena + 0x222901a))
#define DAT_0222b254 (*(int32_t *)(arena + 0x222b254))
#define DAT_02378c54 (*(int32_t *)(arena + 0x2378c54))
#define DAT_02378c77 (*(signed char *)(arena + 0x2378c77))
uint32_t f43f790(int32_t param_1) {
  short sVar1;
  short sVar2;
  short sVar3;
  short sVar4;
  uint uVar5;
  float fVar6;
  undefined1 uVar7;
  short *psVar8;
  undefined4 uVar9;
  undefined1 uVar10;
  int iVar11;
  undefined1 uVar12;
  int iVar13;
  int iVar14;
  short *psVar15;
  int iVar16;
  double fVar17;
  float fVar18;
  double fVar19;    /* the random numbers are not rounded to float before scaling */
  
  param_1 = param_1 * 0x40;
  psVar15 = (short *)(arena + 0x23a4314 + param_1);
  uVar5 = *(uint *)(arena + 0x23a4318 + param_1);
  if (uVar5 == 0xffffffff) {
    sVar1 = *(short *)(arena + 0x23a431e + param_1);
    sVar2 = *(short *)(arena + 0x23a4320 + param_1);
    iVar14 = 0;
    psVar8 = (short *)(arena + 0x237f47c);
    while (iVar11 = (int)*(short *)(arena + 0x23a431c + param_1) - ((int)psVar8[1] + (int)*psVar8 >> 1),
          iVar13 = (int)sVar1 - (int)psVar8[-1],
          iVar16 = (int)sVar2 - ((int)psVar8[3] + (int)psVar8[2] >> 1),
          0x237c78f < iVar16 * iVar16 + iVar13 * iVar13 + iVar11 * iVar11) {
      psVar8 = psVar8 + 0xb06;
      iVar14 = iVar14 + 1;
      if (0x2384cab < (int)((uint8_t *)psVar8 - arena)) {
        return 0;
      }
    }
    if (iVar14 == -1) {
      return 0;
    }
    {
      /* the angles of the shot: its direction as seen from the middle of the castle that was hit */
      const uint32_t c = 0x237f47a + (uint32_t)iVar14 * 0x160c;
      float x = (float)((double)MI16(0x23a431c + param_1) * 0.01953125);
      float y = (float)((double)sVar1 * 0.01953125);
      float z = (float)((double)sVar2 * 0.01953125);
      float mx = (float)((double)((MI16(c + 4) + MI16(c + 2)) >> 1) * 0.01953125);
      float dx = (float)((double)x - mx);
      double dy = (double)y - (double)MI16(c) * 0.01953125;
      double dzw = (double)z - (double)((MI16(c + 8) + MI16(c + 6)) >> 1) * 0.01953125;
      float dz = (float)dzw, dz2 = (float)(dzw * dz), dx2 = (float)((double)dx * dx);
      float dist = (float)sqrt(dy * dy + dx2 + dz2);
      iVar14 = f49fa50();
    if (iVar14 == -1) {
      return 0;
    }
    uVar9 = DAT_0218effc;
    if (((&DAT_00535274)[*psVar15] != '\0') && ((&DAT_00535274)[*psVar15] == '\x01')) {
      uVar9 = DAT_0218f000;
    }
    iVar11 = f4a1d80(uVar9);
    uVar9 = DAT_0219200c;
    iVar13 = iVar14 * 0x58;
    *(int *)(arena + 0x22277f0 + iVar13) = iVar11;
    *(undefined4 *)(arena + 0x2227814 + iVar13) = 2;
    *(undefined4 *)(arena + 0x2227818 + iVar13) = 0;
    *(undefined4 *)(arena + 0x222781c + iVar13) = 0;
    *(undefined4 *)(arena + 0x2227820 + iVar13) = 0;
    f4a1c10(iVar11,uVar9,*(undefined4 *)(arena + 0x2227818 + iVar13),
                 *(undefined4 *)(arena + 0x222781c + iVar13),0,0,0x461c4000);
    *(uint *)(arena + iVar11 + 0xd8) = *(uint *)(arena + iVar11 + 0xd8) | 0x20200;
    *(undefined4 *)(arena + 0x22277e8 + iVar13) = DAT_02378c54;
    *(undefined4 *)(arena + 0x22277ec + iVar13) = 0x18;
    *(undefined4 *)(arena + 0x22277f4 + iVar13) = 0x40800000;
    *(undefined4 *)(arena + 0x22277f8 + iVar13) = 0x3fc00000;
    *(undefined4 *)(arena + 0x22277fc + iVar13) = 0x40800000;
    *(undefined4 *)(arena + 0x2227800 + iVar13) = 0x3fc00000;
    *(undefined4 *)(arena + 0x2227804 + iVar13) = 0x40800000;
    *(undefined4 *)(arena + 0x2227808 + iVar13) = 0x3fc00000;
    *(undefined4 *)(arena + 0x222780c + iVar13) = 0xf5;
    *(undefined4 *)(arena + 0x2227810 + iVar13) = 0xfffffff6;
    f49fa90(iVar14);
    *(float *)(arena + iVar11 + 0xc0) = x;
    *(float *)(arena + iVar11 + 0xc4) = y;
    *(float *)(arena + iVar11 + 200) = z;
    {
      double r = sqrt((double)dx2 + dz2), k = MF(0x4edd60);
      *(float *)(arena + 0x2227830 + iVar13) =
          (float)(double)((long double)MF(0x4edad4) - crt_acos(r / dist * k));
      if (dx >= 0.0f)
        *(float *)(arena + 0x2227834 + iVar13) =
            (float)(double)(crt_acos((double)dz / (float)r * k) + MF(0x4edd00));
      else
        *(float *)(arena + 0x2227834 + iVar13) =
            (float)((double)((long double)MF(0x4edad0) - crt_acos((double)dz / (float)r * k)) + MF(0x4edd00));
    }
    return 0;
    }
  }
  if (uVar5 == 0xfffffffe) {
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 == -1) {
      return 0;
    }
    iVar13 = iVar14 * 0x2c;
    *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254;
    *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
    *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
    *(float *)(arena + 0x2229004 + iVar13) =
         (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
    *(float *)(arena + 0x2229008 + iVar13) =
         (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
    *(float *)(arena + 0x222900c + iVar13) =
         (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
    *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40000000;
    iVar11 = f411ef0();
    fVar19 = (double)iVar11;
    uVar10 = DAT_0051a463;
    uVar12 = DAT_0051a464;
    uVar7 = DAT_0051a465;
    goto LAB_004435df;
  }
  if ((uVar5 & 0x10000000) != 0) {
    switch(*psVar15) {
    case 0:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x20;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40000000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a471;
        uVar12 = DAT_0051a470;
        uVar10 = DAT_0051a46f;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 == -1) {
        return 0;
      }
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x48;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x14;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      goto LAB_0044000f;
    case 1:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x10;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40800000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a474;
        uVar12 = DAT_0051a473;
        uVar10 = DAT_0051a472;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x20;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40000000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a46e;
        uVar12 = DAT_0051a46d;
        uVar10 = DAT_0051a46c;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x28;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x21;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x3f800000;
        iVar11 = f411ef0();
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = 0xff;
        (&DAT_02229019)[iVar13] = 0xff;
        (&DAT_0222901a)[iVar13] = 0xff;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x28;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x21;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x3f400000;
        iVar11 = f411ef0();
        fVar19 = (double)iVar11;
LAB_0043fcfd:
        *(float *)(arena + 0x2229014 + iVar13) = fVar19 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = 0xff;
        (&DAT_02229019)[iVar13] = 0xff;
        (&DAT_0222901a)[iVar13] = 0xff;
        f49f980(iVar14);
        return 0;
      }
      break;
    case 2:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x20;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40800000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a471;
        uVar12 = DAT_0051a470;
        uVar10 = DAT_0051a46f;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 == -1) {
        return 0;
      }
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x48;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x14;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
LAB_0044000f:
      fVar19 = (double)iVar11;
      uVar10 = DAT_0051a454;
      uVar12 = DAT_0051a455;
      uVar7 = DAT_0051a456;
      goto LAB_004435df;
    case 3:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x10;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40800000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a474;
        uVar12 = DAT_0051a473;
        uVar10 = DAT_0051a472;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x20;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40200000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a477;
        uVar12 = DAT_0051a476;
        uVar10 = DAT_0051a475;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x28;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x21;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40000000;
        iVar11 = f411ef0();
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = 0xff;
        (&DAT_02229019)[iVar13] = 0xff;
        (&DAT_0222901a)[iVar13] = 0xff;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x28;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x21;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40200000;
        iVar11 = f411ef0();
        fVar19 = (double)iVar11;
        goto LAB_0043fcfd;
      }
      break;
    case 4:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40800000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a471;
        uVar12 = DAT_0051a470;
        uVar10 = DAT_0051a46f;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x20;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a471;
        uVar12 = DAT_0051a470;
        uVar10 = DAT_0051a46f;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x48;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x14;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40800000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a456;
        uVar12 = DAT_0051a455;
        uVar10 = DAT_0051a454;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 8;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x14;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
        iVar11 = f411ef0();
        fVar19 = (double)iVar11;
LAB_00440339:
        uVar7 = DAT_0051a456;
        uVar12 = DAT_0051a455;
        uVar10 = DAT_0051a454;
        *(float *)(arena + 0x2229014 + iVar13) = fVar19 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
        return 0;
      }
      break;
    case 9:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 == -1) {
        return 0;
      }
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      fVar19 = (double)iVar11;
      goto LAB_00441412;
    case 10:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x20;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40200000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a46e;
        uVar12 = DAT_0051a46d;
        uVar10 = DAT_0051a46c;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x28;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x21;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40000000;
        iVar11 = f411ef0();
        fVar19 = (double)iVar11;
        goto LAB_0043fcfd;
      }
      break;
    case 0xb:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 == -1) {
        return 0;
      }
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40a00000;
      iVar11 = f411ef0();
      fVar19 = (double)iVar11;
      goto LAB_00441412;
    case 0xc:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a471;
        uVar12 = DAT_0051a470;
        uVar10 = DAT_0051a46f;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 8;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x14;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a456;
        uVar12 = DAT_0051a455;
        uVar10 = DAT_0051a454;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 8;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x14;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
        iVar11 = f411ef0();
        fVar19 = (double)iVar11;
        goto LAB_00440339;
      }
      break;
    case 0xd:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a471;
        uVar12 = DAT_0051a470;
        uVar10 = DAT_0051a46f;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 8;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x14;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a456;
        uVar12 = DAT_0051a455;
        uVar10 = DAT_0051a454;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 8;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x14;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
        iVar11 = f411ef0();
        fVar19 = (double)iVar11;
        goto LAB_00440339;
      }
      break;
    case 0xe:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 == -1) {
        return 0;
      }
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      fVar19 = (double)iVar11;
      goto LAB_00441412;
    case 0xf:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x28;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x21;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
        iVar11 = f411ef0();
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = 0xff;
        (&DAT_02229019)[iVar13] = 0xff;
        (&DAT_0222901a)[iVar13] = 0xff;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40800000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a471;
        uVar12 = DAT_0051a470;
        uVar10 = DAT_0051a46f;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 8;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x14;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a456;
        uVar12 = DAT_0051a455;
        uVar10 = DAT_0051a454;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x18;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40800000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a456;
        uVar12 = DAT_0051a455;
        uVar10 = DAT_0051a454;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49fa50();
      if (iVar14 == -1) {
        return 0;
      }
      uVar9 = f4a1d80(DAT_0218efe4);
      iVar11 = iVar14 * 0x58;
      *(undefined4 *)(arena + 0x22277f0 + iVar11) = uVar9;
      fVar19 = (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      fVar18 = (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      fVar6 = (float)(int)*(short *)(arena + 0x23a431c + param_1);
      goto LAB_00442539;
    case 0x10:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a471;
        uVar12 = DAT_0051a470;
        uVar10 = DAT_0051a46f;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 8;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x14;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a456;
        uVar12 = DAT_0051a455;
        uVar10 = DAT_0051a454;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 8;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x14;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
        iVar11 = f411ef0();
        fVar19 = (double)iVar11;
        goto LAB_00440339;
      }
      break;
    case 0x11:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 == -1) {
        return 0;
      }
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      fVar19 = (double)iVar11;
LAB_00441412:
      uVar10 = DAT_0051a46f;
      uVar12 = DAT_0051a470;
      uVar7 = DAT_0051a471;
LAB_00441423:
      *(float *)(arena + 0x2229014 + iVar13) = fVar19 * MF(0x4eddcc);
      (&DAT_02229018)[iVar13] = uVar10;
      (&DAT_02229019)[iVar13] = uVar12;
      (&DAT_0222901a)[iVar13] = uVar7;
      f49f980(iVar14);
      return 0;
    case 0x14:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x28;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x21;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40c00000;
        iVar11 = f411ef0();
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = 0xff;
        (&DAT_02229019)[iVar13] = 0xff;
        (&DAT_0222901a)[iVar13] = 0xff;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40a00000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a471;
        uVar12 = DAT_0051a470;
        uVar10 = DAT_0051a46f;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 8;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x14;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40a00000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a456;
        uVar12 = DAT_0051a455;
        uVar10 = DAT_0051a454;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x18;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40a00000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a456;
        uVar12 = DAT_0051a455;
        uVar10 = DAT_0051a454;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49fa50();
      if (iVar14 == -1) {
        return 0;
      }
      uVar9 = f4a1d80(DAT_0218efe4);
      iVar11 = iVar14 * 0x58;
      *(undefined4 *)(arena + 0x22277f0 + iVar11) = uVar9;
      fVar19 = (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      fVar18 = (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      fVar6 = (float)(int)*(short *)(arena + 0x23a431c + param_1);
      goto LAB_00442539;
    case 0x15:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x20;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40000000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a456;
        uVar12 = DAT_0051a455;
        uVar10 = DAT_0051a454;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 == -1) {
        return 0;
      }
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      fVar19 = (double)iVar11;
      uVar10 = DAT_0051a454;
      uVar12 = DAT_0051a455;
      uVar7 = DAT_0051a456;
      goto LAB_00441423;
    case 0x16:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x28;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x21;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40c00000;
        iVar11 = f411ef0();
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = 0xff;
        (&DAT_02229019)[iVar13] = 0xff;
        (&DAT_0222901a)[iVar13] = 0xff;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40a00000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a471;
        uVar12 = DAT_0051a470;
        uVar10 = DAT_0051a46f;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 8;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x14;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40a00000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a456;
        uVar12 = DAT_0051a455;
        uVar10 = DAT_0051a454;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x18;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40a00000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a456;
        uVar12 = DAT_0051a455;
        uVar10 = DAT_0051a454;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49fa50();
      if (iVar14 == -1) {
        return 0;
      }
      uVar9 = f4a1d80(DAT_0218efe4);
      iVar11 = iVar14 * 0x58;
      *(undefined4 *)(arena + 0x22277f0 + iVar11) = uVar9;
      fVar19 = (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      fVar18 = (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      fVar6 = (float)(int)*(short *)(arena + 0x23a431c + param_1);
      goto LAB_00442539;
    case 0x17:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x28;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x21;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40c00000;
        iVar11 = f411ef0();
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = 0xff;
        (&DAT_02229019)[iVar13] = 0xff;
        (&DAT_0222901a)[iVar13] = 0xff;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40a00000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a471;
        uVar12 = DAT_0051a470;
        uVar10 = DAT_0051a46f;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 8;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x14;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40a00000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a456;
        uVar12 = DAT_0051a455;
        uVar10 = DAT_0051a454;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x18;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40a00000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a456;
        uVar12 = DAT_0051a455;
        uVar10 = DAT_0051a454;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49fa50();
      if (iVar14 == -1) {
        return 0;
      }
      uVar9 = f4a1d80(DAT_0218efe4);
      iVar11 = iVar14 * 0x58;
      *(undefined4 *)(arena + 0x22277f0 + iVar11) = uVar9;
      fVar19 = (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      fVar18 = (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      fVar6 = (float)(int)*(short *)(arena + 0x23a431c + param_1);
LAB_00442539:
      f4a1c10(uVar9,DAT_0219200c,p43_bits((float)(fVar6 * 0.01953125)),p43_bits((float)(fVar18)),p43_bits((float)(fVar19)),0,0x461c4000);
      *(undefined4 *)(arena + 0x22277e8 + iVar11) = DAT_02378c54;
LAB_0044255a:
      *(undefined4 *)(arena + 0x22277ec + iVar11) = 10;
      *(undefined4 *)(arena + 0x22277f4 + iVar11) = 0x40600000;
      *(undefined4 *)(arena + 0x22277f8 + iVar11) = 0x3f333333;
      *(undefined4 *)(arena + 0x22277fc + iVar11) = 0x40600000;
      *(undefined4 *)(arena + 0x2227800 + iVar11) = 0x3f333333;
      *(undefined4 *)(arena + 0x2227804 + iVar11) = 0x40600000;
      *(undefined4 *)(arena + 0x2227808 + iVar11) = 0x3f333333;
      *(undefined4 *)(arena + 0x222780c + iVar11) = 0xff;
LAB_00442599:
      *(undefined4 *)(arena + 0x2227810 + iVar11) = 0xffffffce;
      f49fa90(iVar14);
      return 0;
    case 0x18:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40800000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a471;
        uVar12 = DAT_0051a470;
        uVar10 = DAT_0051a46f;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 8;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x14;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40800000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a456;
        uVar12 = DAT_0051a455;
        uVar10 = DAT_0051a454;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x18;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40800000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a456;
        uVar12 = DAT_0051a455;
        uVar10 = DAT_0051a454;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49fa50();
      if (iVar14 == -1) {
        return 0;
      }
      uVar9 = f4a1d80(DAT_0218efe4);
      iVar11 = iVar14 * 0x58;
      *(undefined4 *)(arena + 0x22277f0 + iVar11) = uVar9;
      f4a1c10(uVar9,DAT_0219200c,p43_bits((float)((float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125)),p43_bits((float)((float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125)),p43_bits((float)((float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125)),0,0x461c4000);
      *(undefined4 *)(arena + 0x22277e8 + iVar11) = DAT_02378c54;
      goto LAB_0044799a;
    }
switchD_0043fb81_caseD_5:
    return 0;
  }
  if (-1 < (int)uVar5) {
    if ((uVar5 & 0x40000000) != 0) {
      return 0;
    }
    switch(*psVar15) {
    case 0:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x50;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2e;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x3f800000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a465;
        uVar12 = DAT_0051a464;
        uVar10 = DAT_0051a463;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x50;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2e;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x3fc00000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a465;
        uVar12 = DAT_0051a464;
        uVar10 = DAT_0051a463;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 == -1) {
        return 0;
      }
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40000000;
      iVar11 = f411ef0();
      fVar19 = (double)iVar11;
      break;
    case 1:
      iVar14 = f49fa50();
      if (iVar14 == -1) {
        return 0;
      }
      uVar9 = f4a1d80(DAT_0218efe4);
      iVar11 = iVar14 * 0x58;
      *(undefined4 *)(arena + 0x22277f0 + iVar11) = uVar9;
      fVar19 = (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      fVar18 = (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      fVar6 = (float)(int)*(short *)(arena + 0x23a431c + param_1);
      goto LAB_00447978;
    case 2:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x50;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2e;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x3f800000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a465;
        uVar12 = DAT_0051a464;
        uVar10 = DAT_0051a463;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x50;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2e;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x3fc00000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a465;
        uVar12 = DAT_0051a464;
        uVar10 = DAT_0051a463;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 == -1) {
        return 0;
      }
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40000000;
      iVar11 = f411ef0();
      fVar19 = (double)iVar11;
      break;
    case 3:
      iVar14 = f49fa50();
      if (iVar14 == -1) {
        return 0;
      }
      uVar9 = f4a1d80(DAT_0218efe4);
      iVar11 = iVar14 * 0x58;
      *(undefined4 *)(arena + 0x22277f0 + iVar11) = uVar9;
      fVar19 = (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      fVar18 = (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      fVar6 = (float)(int)*(short *)(arena + 0x23a431c + param_1);
      goto LAB_00447978;
    case 4:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x50;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2e;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x3f800000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a465;
        uVar12 = DAT_0051a464;
        uVar10 = DAT_0051a463;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x50;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2e;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x3fc00000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a465;
        uVar12 = DAT_0051a464;
        uVar10 = DAT_0051a463;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 == -1) {
        return 0;
      }
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40000000;
      iVar11 = f411ef0();
      fVar19 = (double)iVar11;
      break;
    default:
      goto switchD_0043fb81_caseD_5;
    case 9:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x50;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2e;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x3fa00000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a465;
        uVar12 = DAT_0051a464;
        uVar10 = DAT_0051a463;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 == -1) {
        return 0;
      }
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x3f800000;
      iVar11 = f411ef0();
      fVar19 = (double)iVar11;
      break;
    case 10:
      iVar14 = f49fa50();
      if (iVar14 == -1) {
        return 0;
      }
      uVar9 = f4a1d80(DAT_0218efe4);
      iVar11 = iVar14 * 0x58;
      *(undefined4 *)(arena + 0x22277f0 + iVar11) = uVar9;
      fVar19 = (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      fVar18 = (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      fVar6 = (float)(int)*(short *)(arena + 0x23a431c + param_1);
LAB_00447978:
      f4a1c10(uVar9,DAT_0219200c,p43_bits((float)(fVar6 * 0.01953125)),p43_bits((float)(fVar18)),p43_bits((float)(fVar19)),0,0x461c4000);
      *(undefined4 *)(arena + 0x22277e8 + iVar11) = DAT_02378c54;
LAB_0044799a:
      *(undefined4 *)(arena + 0x22277ec + iVar11) = 10;
      *(undefined4 *)(arena + 0x22277f4 + iVar11) = 0x40600000;
      *(undefined4 *)(arena + 0x22277f8 + iVar11) = 0x3f333333;
      *(undefined4 *)(arena + 0x22277fc + iVar11) = 0x40600000;
      *(undefined4 *)(arena + 0x2227800 + iVar11) = 0x3f333333;
      *(undefined4 *)(arena + 0x2227804 + iVar11) = 0x40600000;
      *(undefined4 *)(arena + 0x2227808 + iVar11) = 0x3f333333;
      *(undefined4 *)(arena + 0x222780c + iVar11) = 0xff;
      goto LAB_00442599;
    case 0xb:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x50;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2e;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x3fa00000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a465;
        uVar12 = DAT_0051a464;
        uVar10 = DAT_0051a463;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x50;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2e;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x3fe00000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a465;
        uVar12 = DAT_0051a464;
        uVar10 = DAT_0051a463;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 == -1) {
        return 0;
      }
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x3fa00000;
      iVar11 = f411ef0();
      fVar19 = (double)iVar11;
      break;
    case 0xc:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x50;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2e;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x3f800000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a465;
        uVar12 = DAT_0051a464;
        uVar10 = DAT_0051a463;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x50;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2e;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x3fc00000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a465;
        uVar12 = DAT_0051a464;
        uVar10 = DAT_0051a463;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 == -1) {
        return 0;
      }
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40000000;
      iVar11 = f411ef0();
      fVar19 = (double)iVar11;
      break;
    case 0xd:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x50;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2e;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x3f800000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a465;
        uVar12 = DAT_0051a464;
        uVar10 = DAT_0051a463;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x50;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2e;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x3fc00000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a465;
        uVar12 = DAT_0051a464;
        uVar10 = DAT_0051a463;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 == -1) {
        return 0;
      }
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40000000;
      iVar11 = f411ef0();
      fVar19 = (double)iVar11;
      break;
    case 0xf:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x28;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x21;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x3fc00000;
        iVar11 = f411ef0();
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = 0xff;
        (&DAT_02229019)[iVar13] = 0xff;
        (&DAT_0222901a)[iVar13] = 0xff;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x50;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2e;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x3fc00000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a465;
        uVar12 = DAT_0051a464;
        uVar10 = DAT_0051a463;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x50;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2e;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x3f800000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a465;
        uVar12 = DAT_0051a464;
        uVar10 = DAT_0051a463;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 == -1) {
        return 0;
      }
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40000000;
      iVar11 = f411ef0();
      fVar19 = (double)iVar11;
      break;
    case 0x10:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x50;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2e;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x3f800000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a465;
        uVar12 = DAT_0051a464;
        uVar10 = DAT_0051a463;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x50;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2e;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x3fc00000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a465;
        uVar12 = DAT_0051a464;
        uVar10 = DAT_0051a463;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 == -1) {
        return 0;
      }
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40000000;
      iVar11 = f411ef0();
      fVar19 = (double)iVar11;
      break;
    case 0x14:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x50;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2e;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40000000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a465;
        uVar12 = DAT_0051a464;
        uVar10 = DAT_0051a463;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x50;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2e;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x3fc00000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a465;
        uVar12 = DAT_0051a464;
        uVar10 = DAT_0051a463;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 == -1) {
        return 0;
      }
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      fVar19 = (double)iVar11;
      break;
    case 0x17:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x50;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2e;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40000000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a465;
        uVar12 = DAT_0051a464;
        uVar10 = DAT_0051a463;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x50;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2e;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x3fc00000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a465;
        uVar12 = DAT_0051a464;
        uVar10 = DAT_0051a463;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a465;
        uVar12 = DAT_0051a464;
        uVar10 = DAT_0051a463;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x28;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x21;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40c00000;
        iVar11 = f411ef0();
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = 0xff;
        (&DAT_02229019)[iVar13] = 0xff;
        (&DAT_0222901a)[iVar13] = 0xff;
        f49f980(iVar14);
      }
      iVar14 = f49fa50();
      if (iVar14 == -1) {
        return 0;
      }
      uVar9 = f4a1d80(DAT_0218efe4);
      iVar11 = iVar14 * 0x58;
      *(undefined4 *)(arena + 0x22277f0 + iVar11) = uVar9;
      f4a1c10(uVar9,DAT_0219200c,p43_bits((float)((float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125)),p43_bits((float)((float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125)),p43_bits((float)((float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125)),0,0x461c4000);
      *(undefined4 *)(arena + 0x22277e8 + iVar11) = DAT_02378c54;
      goto LAB_0044255a;
    case 0x18:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x50;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2e;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x3f800000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a465;
        uVar12 = DAT_0051a464;
        uVar10 = DAT_0051a463;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x50;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2e;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x3f800000;
        iVar11 = f411ef0();
        uVar7 = DAT_0051a465;
        uVar12 = DAT_0051a464;
        uVar10 = DAT_0051a463;
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 == -1) {
        return 0;
      }
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40000000;
      iVar11 = f411ef0();
      fVar19 = (double)iVar11;
    }
    uVar10 = DAT_0051a463;
    uVar12 = DAT_0051a464;
    uVar7 = DAT_0051a465;
    goto LAB_00449013;
  }
  if ((0x14 < *(byte *)(arena + 0x2399880 + DAT_02378c77 * 0x144)) &&
     (*(byte *)(arena + 0x2399880 + DAT_02378c77 * 0x144) < 0x1b)) {
    switch(*psVar15) {
    case 0:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x30;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
        iVar11 = f411ef0();
        uVar7 = M8(0x51a480 + 3);
        uVar12 = M8(0x51a480 + 2);
        uVar10 = M8(0x51a480 + 1);
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x40;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
        iVar11 = f411ef0();
        uVar7 = M8(0x51a480 + 3);
        uVar12 = M8(0x51a480 + 2);
        uVar10 = M8(0x51a480 + 1);
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 == -1) {
        return 0;
      }
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x38;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2d;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      fVar19 = (double)iVar11;
      goto LAB_00442fca;
    case 1:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x40;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
        iVar11 = f411ef0();
        uVar7 = M8(0x51a480 + 3);
        uVar12 = M8(0x51a480 + 2);
        uVar10 = M8(0x51a480 + 1);
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 == -1) {
        return 0;
      }
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x10;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40800000;
      iVar11 = f411ef0();
      goto LAB_0044314c;
    case 2:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x30;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
        iVar11 = f411ef0();
        uVar7 = M8(0x51a480 + 3);
        uVar12 = M8(0x51a480 + 2);
        uVar10 = M8(0x51a480 + 1);
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x40;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
        iVar11 = f411ef0();
        uVar7 = M8(0x51a480 + 3);
        uVar12 = M8(0x51a480 + 2);
        uVar10 = M8(0x51a480 + 1);
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 == -1) {
        return 0;
      }
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x38;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2d;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      fVar19 = (double)iVar11;
      goto LAB_00442fca;
    case 3:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x30;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
        iVar11 = f411ef0();
        uVar7 = M8(0x51a480 + 3);
        uVar12 = M8(0x51a480 + 2);
        uVar10 = M8(0x51a480 + 1);
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x40;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
        iVar11 = f411ef0();
        uVar7 = M8(0x51a480 + 3);
        uVar12 = M8(0x51a480 + 2);
        uVar10 = M8(0x51a480 + 1);
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x38;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2d;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
        iVar11 = f411ef0();
        uVar7 = M8(0x51a480 + 3);
        uVar12 = M8(0x51a480 + 2);
        uVar10 = M8(0x51a480 + 1);
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 == -1) {
        return 0;
      }
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x10;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40800000;
      iVar11 = f411ef0();
      fVar19 = (double)iVar11;
      goto LAB_004435ce;
    case 4:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x30;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
        iVar11 = f411ef0();
        uVar7 = M8(0x51a480 + 3);
        uVar12 = M8(0x51a480 + 2);
        uVar10 = M8(0x51a480 + 1);
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x40;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
        iVar11 = f411ef0();
        uVar7 = M8(0x51a480 + 3);
        uVar12 = M8(0x51a480 + 2);
        uVar10 = M8(0x51a480 + 1);
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 == -1) {
        return 0;
      }
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x38;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2d;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      fVar19 = (double)iVar11;
LAB_00442fca:
      uVar10 = M8(0x51a480 + 1);
      uVar12 = M8(0x51a480 + 2);
      uVar7 = M8(0x51a480 + 3);
      goto LAB_004470ef;
    default:
      goto switchD_0043fb81_caseD_5;
    case 9:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 == -1) {
        return 0;
      }
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x40;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      fVar19 = (double)iVar11;
      goto LAB_00443f0e;
    case 10:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x40;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
        iVar11 = f411ef0();
        uVar7 = M8(0x51a480 + 3);
        uVar12 = M8(0x51a480 + 2);
        uVar10 = M8(0x51a480 + 1);
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 == -1) {
        return 0;
      }
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x10;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40800000;
      iVar11 = f411ef0();
LAB_0044314c:
      fVar19 = (double)iVar11;
      uVar10 = M8(0x51a480 + 1);
      uVar12 = M8(0x51a480 + 2);
      uVar7 = M8(0x51a480 + 3);
      goto LAB_00446531;
    case 0xb:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 == -1) {
        return 0;
      }
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x40;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      fVar19 = (double)iVar11;
      goto LAB_00443f0e;
    case 0xc:
      f49f950();
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 == -1) {
        return 0;
      }
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x38;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      fVar19 = (double)iVar11;
      goto LAB_004435ce;
    case 0xd:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x30;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
        iVar11 = f411ef0();
        uVar7 = M8(0x51a480 + 3);
        uVar12 = M8(0x51a480 + 2);
        uVar10 = M8(0x51a480 + 1);
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x40;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
        iVar11 = f411ef0();
        uVar7 = M8(0x51a480 + 3);
        uVar12 = M8(0x51a480 + 2);
        uVar10 = M8(0x51a480 + 1);
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 == -1) {
        return 0;
      }
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x38;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2d;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      fVar19 = (double)iVar11;
      break;
    case 0xe:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x40;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
        iVar11 = f411ef0();
        uVar7 = M8(0x51a480 + 3);
        uVar12 = M8(0x51a480 + 2);
        uVar10 = M8(0x51a480 + 1);
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 == -1) {
        return 0;
      }
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x10;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40800000;
      iVar11 = f411ef0();
      fVar19 = (double)iVar11;
      goto LAB_00443f0e;
    case 0xf:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x30;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
        iVar11 = f411ef0();
        uVar7 = M8(0x51a480 + 3);
        uVar12 = M8(0x51a480 + 2);
        uVar10 = M8(0x51a480 + 1);
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x40;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
        iVar11 = f411ef0();
        uVar7 = M8(0x51a480 + 3);
        uVar12 = M8(0x51a480 + 2);
        uVar10 = M8(0x51a480 + 1);
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 == -1) {
        return 0;
      }
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x38;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2d;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      fVar19 = (double)iVar11;
      break;
    case 0x10:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x30;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
        iVar11 = f411ef0();
        uVar7 = M8(0x51a480 + 3);
        uVar12 = M8(0x51a480 + 2);
        uVar10 = M8(0x51a480 + 1);
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x40;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
        iVar11 = f411ef0();
        uVar7 = M8(0x51a480 + 3);
        uVar12 = M8(0x51a480 + 2);
        uVar10 = M8(0x51a480 + 1);
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 == -1) {
        return 0;
      }
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x38;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2d;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      fVar19 = (double)iVar11;
      break;
    case 0x11:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x40;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
        iVar11 = f411ef0();
        uVar7 = M8(0x51a480 + 3);
        uVar12 = M8(0x51a480 + 2);
        uVar10 = M8(0x51a480 + 1);
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 == -1) {
        return 0;
      }
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x10;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40800000;
      iVar11 = f411ef0();
      fVar19 = (double)iVar11;
LAB_00443f0e:
      uVar10 = M8(0x51a480 + 1);
      uVar12 = M8(0x51a480 + 2);
      uVar7 = M8(0x51a480 + 3);
LAB_00449013:
      *(float *)(arena + 0x2229014 + iVar13) = fVar19 * MF(0x4eddcc);
      (&DAT_02229018)[iVar13] = uVar10;
      (&DAT_02229019)[iVar13] = uVar12;
      (&DAT_0222901a)[iVar13] = uVar7;
      f49f980(iVar14);
      return 0;
    case 0x14:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x30;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
        iVar11 = f411ef0();
        uVar7 = M8(0x51a480 + 3);
        uVar12 = M8(0x51a480 + 2);
        uVar10 = M8(0x51a480 + 1);
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x40;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
        iVar11 = f411ef0();
        uVar7 = M8(0x51a480 + 3);
        uVar12 = M8(0x51a480 + 2);
        uVar10 = M8(0x51a480 + 1);
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 == -1) {
        return 0;
      }
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x38;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2d;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      fVar19 = (double)iVar11;
      break;
    case 0x15:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x30;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
        iVar11 = f411ef0();
        uVar7 = M8(0x51a480 + 3);
        uVar12 = M8(0x51a480 + 2);
        uVar10 = M8(0x51a480 + 1);
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x40;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
        iVar11 = f411ef0();
        uVar7 = M8(0x51a480 + 3);
        uVar12 = M8(0x51a480 + 2);
        uVar10 = M8(0x51a480 + 1);
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 == -1) {
        return 0;
      }
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x38;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2d;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      fVar19 = (double)iVar11;
      break;
    case 0x16:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x30;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
        iVar11 = f411ef0();
        uVar7 = M8(0x51a480 + 3);
        uVar12 = M8(0x51a480 + 2);
        uVar10 = M8(0x51a480 + 1);
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x40;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
        iVar11 = f411ef0();
        uVar7 = M8(0x51a480 + 3);
        uVar12 = M8(0x51a480 + 2);
        uVar10 = M8(0x51a480 + 1);
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 == -1) {
        return 0;
      }
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x38;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2d;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      fVar19 = (double)iVar11;
      break;
    case 0x17:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x30;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
        iVar11 = f411ef0();
        uVar7 = M8(0x51a480 + 3);
        uVar12 = M8(0x51a480 + 2);
        uVar10 = M8(0x51a480 + 1);
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 != -1) {
        iVar13 = iVar14 * 0x2c;
        *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x40;
        *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
        *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
        *(float *)(arena + 0x2229004 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
        *(float *)(arena + 0x2229008 + iVar13) =
             (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
        *(float *)(arena + 0x222900c + iVar13) =
             (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
        *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
        iVar11 = f411ef0();
        uVar7 = M8(0x51a480 + 3);
        uVar12 = M8(0x51a480 + 2);
        uVar10 = M8(0x51a480 + 1);
        *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
        (&DAT_02229018)[iVar13] = uVar10;
        (&DAT_02229019)[iVar13] = uVar12;
        (&DAT_0222901a)[iVar13] = uVar7;
        f49f980(iVar14);
      }
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 == -1) {
        return 0;
      }
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x38;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2d;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      fVar19 = (double)iVar11;
      break;
    case 0x18:
      iVar14 = f49f950();
      uVar9 = DAT_02378c54;
      if (iVar14 == -1) {
        return 0;
      }
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x38;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40800000;
      iVar11 = f411ef0();
      fVar19 = (double)iVar11;
LAB_004435ce:
      uVar10 = M8(0x51a480 + 1);
      uVar12 = M8(0x51a480 + 2);
      uVar7 = M8(0x51a480 + 3);
LAB_004435df:
      *(float *)(arena + 0x2229014 + iVar13) = fVar19 * MF(0x4eddcc);
      (&DAT_02229018)[iVar13] = uVar10;
      (&DAT_02229019)[iVar13] = uVar12;
      (&DAT_0222901a)[iVar13] = uVar7;
      f49f980(iVar14);
      return 0;
    }
    uVar10 = M8(0x51a480 + 1);
    uVar12 = M8(0x51a480 + 2);
    uVar7 = M8(0x51a480 + 3);
LAB_0044386a:
    *(float *)(arena + 0x2229014 + iVar13) = fVar19 * MF(0x4eddcc);
    (&DAT_02229018)[iVar13] = uVar10;
    (&DAT_02229019)[iVar13] = uVar12;
    (&DAT_0222901a)[iVar13] = uVar7;
    f49f980(iVar14);
    return 0;
  }
  switch(*psVar15) {
  case 0:
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 != -1) {
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x30;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      uVar7 = DAT_0051a456;
      uVar12 = DAT_0051a455;
      uVar10 = DAT_0051a454;
      *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
      (&DAT_02229018)[iVar13] = uVar10;
      (&DAT_02229019)[iVar13] = uVar12;
      (&DAT_0222901a)[iVar13] = uVar7;
      f49f980(iVar14);
    }
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 != -1) {
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x40;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      uVar7 = DAT_0051a456;
      uVar12 = DAT_0051a455;
      uVar10 = DAT_0051a454;
      *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
      (&DAT_02229018)[iVar13] = uVar10;
      (&DAT_02229019)[iVar13] = uVar12;
      (&DAT_0222901a)[iVar13] = uVar7;
      f49f980(iVar14);
    }
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 == -1) {
      return 0;
    }
    iVar13 = iVar14 * 0x2c;
    *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x38;
    *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2d;
    *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
    *(float *)(arena + 0x2229004 + iVar13) =
         (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
    *(float *)(arena + 0x2229008 + iVar13) =
         (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
    *(float *)(arena + 0x222900c + iVar13) =
         (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
    *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
    iVar11 = f411ef0();
    fVar19 = (double)iVar11;
    goto LAB_00445319;
  case 1:
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 != -1) {
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x40;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      uVar7 = DAT_0051a456;
      uVar12 = DAT_0051a455;
      uVar10 = DAT_0051a454;
      *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
      (&DAT_02229018)[iVar13] = uVar10;
      (&DAT_02229019)[iVar13] = uVar12;
      (&DAT_0222901a)[iVar13] = uVar7;
      f49f980(iVar14);
    }
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 == -1) {
      return 0;
    }
    iVar13 = iVar14 * 0x2c;
    *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x10;
    *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
    *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
    *(float *)(arena + 0x2229004 + iVar13) =
         (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
    *(float *)(arena + 0x2229008 + iVar13) =
         (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
    *(float *)(arena + 0x222900c + iVar13) =
         (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
    *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40800000;
    iVar11 = f411ef0();
    goto LAB_0044549d;
  case 2:
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 != -1) {
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x30;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      uVar7 = DAT_0051a456;
      uVar12 = DAT_0051a455;
      uVar10 = DAT_0051a454;
      *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
      (&DAT_02229018)[iVar13] = uVar10;
      (&DAT_02229019)[iVar13] = uVar12;
      (&DAT_0222901a)[iVar13] = uVar7;
      f49f980(iVar14);
    }
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 != -1) {
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x40;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      uVar7 = DAT_0051a456;
      uVar12 = DAT_0051a455;
      uVar10 = DAT_0051a454;
      *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
      (&DAT_02229018)[iVar13] = uVar10;
      (&DAT_02229019)[iVar13] = uVar12;
      (&DAT_0222901a)[iVar13] = uVar7;
      f49f980(iVar14);
    }
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 == -1) {
      return 0;
    }
    iVar13 = iVar14 * 0x2c;
    *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x38;
    *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2d;
    *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
    *(float *)(arena + 0x2229004 + iVar13) =
         (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
    *(float *)(arena + 0x2229008 + iVar13) =
         (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
    *(float *)(arena + 0x222900c + iVar13) =
         (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
    *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
    iVar11 = f411ef0();
    fVar19 = (double)iVar11;
    goto LAB_00445319;
  case 3:
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 != -1) {
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x30;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      uVar7 = DAT_0051a456;
      uVar12 = DAT_0051a455;
      uVar10 = DAT_0051a454;
      *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
      (&DAT_02229018)[iVar13] = uVar10;
      (&DAT_02229019)[iVar13] = uVar12;
      (&DAT_0222901a)[iVar13] = uVar7;
      f49f980(iVar14);
    }
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 != -1) {
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x40;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      uVar7 = DAT_0051a456;
      uVar12 = DAT_0051a455;
      uVar10 = DAT_0051a454;
      *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
      (&DAT_02229018)[iVar13] = uVar10;
      (&DAT_02229019)[iVar13] = uVar12;
      (&DAT_0222901a)[iVar13] = uVar7;
      f49f980(iVar14);
    }
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 != -1) {
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x38;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2d;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      uVar7 = DAT_0051a456;
      uVar12 = DAT_0051a455;
      uVar10 = DAT_0051a454;
      *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
      (&DAT_02229018)[iVar13] = uVar10;
      (&DAT_02229019)[iVar13] = uVar12;
      (&DAT_0222901a)[iVar13] = uVar7;
      f49f980(iVar14);
    }
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 == -1) {
      return 0;
    }
    iVar13 = iVar14 * 0x2c;
    *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x10;
    *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
    *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
    *(float *)(arena + 0x2229004 + iVar13) =
         (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
    *(float *)(arena + 0x2229008 + iVar13) =
         (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
    *(float *)(arena + 0x222900c + iVar13) =
         (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
    *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40800000;
    iVar11 = f411ef0();
    fVar19 = (double)iVar11;
    goto LAB_00446520;
  case 4:
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 != -1) {
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x30;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      uVar7 = DAT_0051a456;
      uVar12 = DAT_0051a455;
      uVar10 = DAT_0051a454;
      *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
      (&DAT_02229018)[iVar13] = uVar10;
      (&DAT_02229019)[iVar13] = uVar12;
      (&DAT_0222901a)[iVar13] = uVar7;
      f49f980(iVar14);
    }
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 != -1) {
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x40;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      uVar7 = DAT_0051a456;
      uVar12 = DAT_0051a455;
      uVar10 = DAT_0051a454;
      *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
      (&DAT_02229018)[iVar13] = uVar10;
      (&DAT_02229019)[iVar13] = uVar12;
      (&DAT_0222901a)[iVar13] = uVar7;
      f49f980(iVar14);
    }
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 == -1) {
      return 0;
    }
    iVar13 = iVar14 * 0x2c;
    *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x38;
    *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2d;
    *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
    *(float *)(arena + 0x2229004 + iVar13) =
         (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
    *(float *)(arena + 0x2229008 + iVar13) =
         (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
    *(float *)(arena + 0x222900c + iVar13) =
         (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
    *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
    iVar11 = f411ef0();
    fVar19 = (double)iVar11;
LAB_00445319:
    uVar10 = DAT_0051a454;
    uVar12 = DAT_0051a455;
    uVar7 = DAT_0051a456;
    goto LAB_0044386a;
  default:
    goto switchD_0043fb81_caseD_5;
  case 9:
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 == -1) {
      return 0;
    }
    iVar13 = iVar14 * 0x2c;
    *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x40;
    *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
    *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
    *(float *)(arena + 0x2229004 + iVar13) =
         (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
    *(float *)(arena + 0x2229008 + iVar13) =
         (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
    *(float *)(arena + 0x222900c + iVar13) =
         (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
    *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
    iVar11 = f411ef0();
    fVar19 = (double)iVar11;
    goto LAB_00446520;
  case 10:
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 != -1) {
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x40;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      uVar7 = DAT_0051a456;
      uVar12 = DAT_0051a455;
      uVar10 = DAT_0051a454;
      *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
      (&DAT_02229018)[iVar13] = uVar10;
      (&DAT_02229019)[iVar13] = uVar12;
      (&DAT_0222901a)[iVar13] = uVar7;
      f49f980(iVar14);
    }
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 == -1) {
      return 0;
    }
    iVar13 = iVar14 * 0x2c;
    *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x10;
    *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
    *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
    *(float *)(arena + 0x2229004 + iVar13) =
         (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
    *(float *)(arena + 0x2229008 + iVar13) =
         (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
    *(float *)(arena + 0x222900c + iVar13) =
         (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
    *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40800000;
    iVar11 = f411ef0();
LAB_0044549d:
    fVar19 = (double)iVar11;
    uVar10 = DAT_0051a454;
    uVar12 = DAT_0051a455;
    uVar7 = DAT_0051a456;
    goto LAB_00449013;
  case 0xb:
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 == -1) {
      return 0;
    }
    iVar13 = iVar14 * 0x2c;
    *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x40;
    *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
    *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
    *(float *)(arena + 0x2229004 + iVar13) =
         (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
    *(float *)(arena + 0x2229008 + iVar13) =
         (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
    *(float *)(arena + 0x222900c + iVar13) =
         (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
    *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
    iVar11 = f411ef0();
    fVar19 = (double)iVar11;
    goto LAB_00446520;
  case 0xc:
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 != -1) {
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x30;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2b;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      uVar7 = DAT_0051a456;
      uVar12 = DAT_0051a455;
      uVar10 = DAT_0051a454;
      *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
      (&DAT_02229018)[iVar13] = uVar10;
      (&DAT_02229019)[iVar13] = uVar12;
      (&DAT_0222901a)[iVar13] = uVar7;
      f49f980(iVar14);
    }
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 != -1) {
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x40;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2b;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      uVar7 = DAT_0051a456;
      uVar12 = DAT_0051a455;
      uVar10 = DAT_0051a454;
      *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
      (&DAT_02229018)[iVar13] = uVar10;
      (&DAT_02229019)[iVar13] = uVar12;
      (&DAT_0222901a)[iVar13] = uVar7;
      f49f980(iVar14);
    }
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 == -1) {
      return 0;
    }
    iVar13 = iVar14 * 0x2c;
    *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x38;
    *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
    *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
    *(float *)(arena + 0x2229004 + iVar13) =
         (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
    *(float *)(arena + 0x2229008 + iVar13) =
         (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
    *(float *)(arena + 0x222900c + iVar13) =
         (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
    *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
    iVar11 = f411ef0();
    fVar19 = (double)iVar11;
    break;
  case 0xd:
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 != -1) {
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x30;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      uVar7 = DAT_0051a456;
      uVar12 = DAT_0051a455;
      uVar10 = DAT_0051a454;
      *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
      (&DAT_02229018)[iVar13] = uVar10;
      (&DAT_02229019)[iVar13] = uVar12;
      (&DAT_0222901a)[iVar13] = uVar7;
      f49f980(iVar14);
    }
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 != -1) {
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x40;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      uVar7 = DAT_0051a456;
      uVar12 = DAT_0051a455;
      uVar10 = DAT_0051a454;
      *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
      (&DAT_02229018)[iVar13] = uVar10;
      (&DAT_02229019)[iVar13] = uVar12;
      (&DAT_0222901a)[iVar13] = uVar7;
      f49f980(iVar14);
    }
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 == -1) {
      return 0;
    }
    iVar13 = iVar14 * 0x2c;
    *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x38;
    *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2d;
    *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
    *(float *)(arena + 0x2229004 + iVar13) =
         (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
    *(float *)(arena + 0x2229008 + iVar13) =
         (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
    *(float *)(arena + 0x222900c + iVar13) =
         (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
    *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
    iVar11 = f411ef0();
    fVar19 = (double)iVar11;
    break;
  case 0xe:
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 != -1) {
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x40;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      uVar7 = DAT_0051a456;
      uVar12 = DAT_0051a455;
      uVar10 = DAT_0051a454;
      *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
      (&DAT_02229018)[iVar13] = uVar10;
      (&DAT_02229019)[iVar13] = uVar12;
      (&DAT_0222901a)[iVar13] = uVar7;
      f49f980(iVar14);
    }
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 == -1) {
      return 0;
    }
    iVar13 = iVar14 * 0x2c;
    *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x10;
    *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
    *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
    *(float *)(arena + 0x2229004 + iVar13) =
         (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
    *(float *)(arena + 0x2229008 + iVar13) =
         (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
    *(float *)(arena + 0x222900c + iVar13) =
         (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
    *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40800000;
    iVar11 = f411ef0();
    fVar19 = (double)iVar11;
    goto LAB_00446520;
  case 0xf:
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 != -1) {
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x30;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      uVar7 = DAT_0051a456;
      uVar12 = DAT_0051a455;
      uVar10 = DAT_0051a454;
      *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
      (&DAT_02229018)[iVar13] = uVar10;
      (&DAT_02229019)[iVar13] = uVar12;
      (&DAT_0222901a)[iVar13] = uVar7;
      f49f980(iVar14);
    }
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 != -1) {
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x40;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      uVar7 = DAT_0051a456;
      uVar12 = DAT_0051a455;
      uVar10 = DAT_0051a454;
      *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
      (&DAT_02229018)[iVar13] = uVar10;
      (&DAT_02229019)[iVar13] = uVar12;
      (&DAT_0222901a)[iVar13] = uVar7;
      f49f980(iVar14);
    }
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 == -1) {
      return 0;
    }
    iVar13 = iVar14 * 0x2c;
    *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x38;
    *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2d;
    *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
    *(float *)(arena + 0x2229004 + iVar13) =
         (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
    *(float *)(arena + 0x2229008 + iVar13) =
         (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
    *(float *)(arena + 0x222900c + iVar13) =
         (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
    *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
    iVar11 = f411ef0();
    fVar19 = (double)iVar11;
    break;
  case 0x10:
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 != -1) {
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x30;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      uVar7 = DAT_0051a456;
      uVar12 = DAT_0051a455;
      uVar10 = DAT_0051a454;
      *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
      (&DAT_02229018)[iVar13] = uVar10;
      (&DAT_02229019)[iVar13] = uVar12;
      (&DAT_0222901a)[iVar13] = uVar7;
      f49f980(iVar14);
    }
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 != -1) {
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x40;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      uVar7 = DAT_0051a456;
      uVar12 = DAT_0051a455;
      uVar10 = DAT_0051a454;
      *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
      (&DAT_02229018)[iVar13] = uVar10;
      (&DAT_02229019)[iVar13] = uVar12;
      (&DAT_0222901a)[iVar13] = uVar7;
      f49f980(iVar14);
    }
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 == -1) {
      return 0;
    }
    iVar13 = iVar14 * 0x2c;
    *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x38;
    *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2d;
    *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
    *(float *)(arena + 0x2229004 + iVar13) =
         (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
    *(float *)(arena + 0x2229008 + iVar13) =
         (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
    *(float *)(arena + 0x222900c + iVar13) =
         (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
    *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
    iVar11 = f411ef0();
    fVar19 = (double)iVar11;
    break;
  case 0x11:
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 != -1) {
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x40;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      uVar7 = DAT_0051a456;
      uVar12 = DAT_0051a455;
      uVar10 = DAT_0051a454;
      *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
      (&DAT_02229018)[iVar13] = uVar10;
      (&DAT_02229019)[iVar13] = uVar12;
      (&DAT_0222901a)[iVar13] = uVar7;
      f49f980(iVar14);
    }
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 == -1) {
      return 0;
    }
    iVar13 = iVar14 * 0x2c;
    *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x10;
    *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x18;
    *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
    *(float *)(arena + 0x2229004 + iVar13) =
         (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
    *(float *)(arena + 0x2229008 + iVar13) =
         (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
    *(float *)(arena + 0x222900c + iVar13) =
         (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
    *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40800000;
    iVar11 = f411ef0();
    fVar19 = (double)iVar11;
    goto LAB_00446520;
  case 0x14:
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 != -1) {
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x30;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      uVar7 = DAT_0051a456;
      uVar12 = DAT_0051a455;
      uVar10 = DAT_0051a454;
      *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
      (&DAT_02229018)[iVar13] = uVar10;
      (&DAT_02229019)[iVar13] = uVar12;
      (&DAT_0222901a)[iVar13] = uVar7;
      f49f980(iVar14);
    }
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 != -1) {
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x40;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      uVar7 = DAT_0051a456;
      uVar12 = DAT_0051a455;
      uVar10 = DAT_0051a454;
      *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
      (&DAT_02229018)[iVar13] = uVar10;
      (&DAT_02229019)[iVar13] = uVar12;
      (&DAT_0222901a)[iVar13] = uVar7;
      f49f980(iVar14);
    }
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 == -1) {
      return 0;
    }
    iVar13 = iVar14 * 0x2c;
    *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x38;
    *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2d;
    *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
    *(float *)(arena + 0x2229004 + iVar13) =
         (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
    *(float *)(arena + 0x2229008 + iVar13) =
         (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
    *(float *)(arena + 0x222900c + iVar13) =
         (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
    *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
    iVar11 = f411ef0();
    fVar19 = (double)iVar11;
    break;
  case 0x15:
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 != -1) {
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x30;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      uVar7 = DAT_0051a456;
      uVar12 = DAT_0051a455;
      uVar10 = DAT_0051a454;
      *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
      (&DAT_02229018)[iVar13] = uVar10;
      (&DAT_02229019)[iVar13] = uVar12;
      (&DAT_0222901a)[iVar13] = uVar7;
      f49f980(iVar14);
    }
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 != -1) {
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x40;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      uVar7 = DAT_0051a456;
      uVar12 = DAT_0051a455;
      uVar10 = DAT_0051a454;
      *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
      (&DAT_02229018)[iVar13] = uVar10;
      (&DAT_02229019)[iVar13] = uVar12;
      (&DAT_0222901a)[iVar13] = uVar7;
      f49f980(iVar14);
    }
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 == -1) {
      return 0;
    }
    iVar13 = iVar14 * 0x2c;
    *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x38;
    *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2d;
    *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
    *(float *)(arena + 0x2229004 + iVar13) =
         (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
    *(float *)(arena + 0x2229008 + iVar13) =
         (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
    *(float *)(arena + 0x222900c + iVar13) =
         (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
    *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
    iVar11 = f411ef0();
    fVar19 = (double)iVar11;
    break;
  case 0x16:
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 != -1) {
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x30;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      uVar7 = DAT_0051a456;
      uVar12 = DAT_0051a455;
      uVar10 = DAT_0051a454;
      *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
      (&DAT_02229018)[iVar13] = uVar10;
      (&DAT_02229019)[iVar13] = uVar12;
      (&DAT_0222901a)[iVar13] = uVar7;
      f49f980(iVar14);
    }
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 != -1) {
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x40;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      uVar7 = DAT_0051a456;
      uVar12 = DAT_0051a455;
      uVar10 = DAT_0051a454;
      *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
      (&DAT_02229018)[iVar13] = uVar10;
      (&DAT_02229019)[iVar13] = uVar12;
      (&DAT_0222901a)[iVar13] = uVar7;
      f49f980(iVar14);
    }
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 == -1) {
      return 0;
    }
    iVar13 = iVar14 * 0x2c;
    *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x38;
    *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2d;
    *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
    *(float *)(arena + 0x2229004 + iVar13) =
         (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
    *(float *)(arena + 0x2229008 + iVar13) =
         (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
    *(float *)(arena + 0x222900c + iVar13) =
         (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
    *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
    iVar11 = f411ef0();
    fVar19 = (double)iVar11;
    break;
  case 0x17:
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 != -1) {
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x30;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      uVar7 = DAT_0051a456;
      uVar12 = DAT_0051a455;
      uVar10 = DAT_0051a454;
      *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
      (&DAT_02229018)[iVar13] = uVar10;
      (&DAT_02229019)[iVar13] = uVar12;
      (&DAT_0222901a)[iVar13] = uVar7;
      f49f980(iVar14);
    }
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 != -1) {
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x40;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
      iVar11 = f411ef0();
      uVar7 = DAT_0051a456;
      uVar12 = DAT_0051a455;
      uVar10 = DAT_0051a454;
      *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
      (&DAT_02229018)[iVar13] = uVar10;
      (&DAT_02229019)[iVar13] = uVar12;
      (&DAT_0222901a)[iVar13] = uVar7;
      f49f980(iVar14);
    }
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 == -1) {
      return 0;
    }
    iVar13 = iVar14 * 0x2c;
    *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x38;
    *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2d;
    *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
    *(float *)(arena + 0x2229004 + iVar13) =
         (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
    *(float *)(arena + 0x2229008 + iVar13) =
         (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
    *(float *)(arena + 0x222900c + iVar13) =
         (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
    *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40400000;
    iVar11 = f411ef0();
    fVar19 = (double)iVar11;
    break;
  case 0x18:
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 != -1) {
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x30;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2b;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40800000;
      iVar11 = f411ef0();
      uVar7 = DAT_0051a456;
      uVar12 = DAT_0051a455;
      uVar10 = DAT_0051a454;
      *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
      (&DAT_02229018)[iVar13] = uVar10;
      (&DAT_02229019)[iVar13] = uVar12;
      (&DAT_0222901a)[iVar13] = uVar7;
      f49f980(iVar14);
    }
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 != -1) {
      iVar13 = iVar14 * 0x2c;
      *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x40;
      *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2b;
      *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
      *(float *)(arena + 0x2229004 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
      *(float *)(arena + 0x2229008 + iVar13) =
           (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
      *(float *)(arena + 0x222900c + iVar13) =
           (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
      *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40800000;
      iVar11 = f411ef0();
      uVar7 = DAT_0051a456;
      uVar12 = DAT_0051a455;
      uVar10 = DAT_0051a454;
      *(float *)(arena + 0x2229014 + iVar13) = (double)iVar11 * MF(0x4eddcc);
      (&DAT_02229018)[iVar13] = uVar10;
      (&DAT_02229019)[iVar13] = uVar12;
      (&DAT_0222901a)[iVar13] = uVar7;
      f49f980(iVar14);
    }
    iVar14 = f49f950();
    uVar9 = DAT_02378c54;
    if (iVar14 == -1) {
      return 0;
    }
    iVar13 = iVar14 * 0x2c;
    *(int *)(arena + 0x2228ffc + iVar13) = DAT_0222b254 + 0x38;
    *(undefined4 *)(arena + 0x2229000 + iVar13) = 0x2c;
    *(undefined4 *)(arena + 0x2228ff8 + iVar13) = uVar9;
    *(float *)(arena + 0x2229004 + iVar13) =
         (float)(int)*(short *)(arena + 0x23a431c + param_1) * 0.01953125;
    *(float *)(arena + 0x2229008 + iVar13) =
         (float)(int)*(short *)(arena + 0x23a431e + param_1) * 0.01953125;
    *(float *)(arena + 0x222900c + iVar13) =
         (float)(int)*(short *)(arena + 0x23a4320 + param_1) * 0.01953125;
    *(undefined4 *)(arena + 0x2229010 + iVar13) = 0x40800000;
    iVar11 = f411ef0();
    fVar19 = (double)iVar11;
LAB_00446520:
    uVar10 = DAT_0051a454;
    uVar12 = DAT_0051a455;
    uVar7 = DAT_0051a456;
LAB_00446531:
    *(float *)(arena + 0x2229014 + iVar13) = fVar19 * MF(0x4eddcc);
    (&DAT_02229018)[iVar13] = uVar10;
    (&DAT_02229019)[iVar13] = uVar12;
    (&DAT_0222901a)[iVar13] = uVar7;
    f49f980(iVar14);
    return 0;
  }
  uVar10 = DAT_0051a454;
  uVar12 = DAT_0051a455;
  uVar7 = DAT_0051a456;
LAB_004470ef:
  *(float *)(arena + 0x2229014 + iVar13) = fVar19 * MF(0x4eddcc);
  (&DAT_02229018)[iVar13] = uVar10;
  (&DAT_02229019)[iVar13] = uVar12;
  (&DAT_0222901a)[iVar13] = uVar7;
  f49f980(iVar14);
  return 0;
}
#undef DAT_0051a454
#undef DAT_0051a455
#undef DAT_0051a456
#undef DAT_0051a463
#undef DAT_0051a464
#undef DAT_0051a465
#undef DAT_0051a46c
#undef DAT_0051a46d
#undef DAT_0051a46e
#undef DAT_0051a46f
#undef DAT_0051a470
#undef DAT_0051a471
#undef DAT_0051a472
#undef DAT_0051a473
#undef DAT_0051a474
#undef DAT_0051a475
#undef DAT_0051a476
#undef DAT_0051a477
#undef DAT_00535274
#undef DAT_0218efe4
#undef DAT_0218effc
#undef DAT_0218f000
#undef DAT_0219200c
#undef DAT_02229018
#undef DAT_02229019
#undef DAT_0222901a
#undef DAT_0222b254
#undef DAT_02378c54
#undef DAT_02378c77

/* 0x4491d0  Ghidra FUN_004491d0  reference: functions/0x4491d0.c
   Spawns 20 objects around the centre (param_1, param_2): each random point is (rand&0x1ff)-0xff offset
   from the centre; its distance d0 = sqrt(dx*dx+dy*dy)*0.27624309f sets the time (truncated d0) and the
   height. Then the group record of f412cd0 (0xff = none) gets the centre and a time (0x258 or 0x4b0).
   Checked against procedure_assembly: the __ftol() operand is d0 ([ESP+0x24] before the scale by 0.01),
   and the 4th float written at +0x0c uses the scaled d (0.01f). Float ops are done in float (the original
   runs x87 extended; a last-bit difference is possible, not yet checked by vectors).
   L1 only: calls f401540, f411ef0, f4a8f10, f4a8f30, f412cd0, f412dd0 in other modules/helpers. */
uint32_t f4491d0(int32_t param_1, int32_t param_2, int32_t param_3) {
    int32_t n = 20;
    do {
        int32_t x = (int32_t)(f411ef0() & 0x1ffu) - 0xff + param_1;
        int32_t y = (int32_t)(f411ef0() & 0x1ffu) - 0xff + param_2;
        int32_t h = f401540(x, y, M32(0x2398518u));
        uint32_t r = f4a8f10();
        if (r != 0) {
            int32_t dx = x - param_1;
            int32_t dy = y - param_2;
            int32_t dist2 = dy * dy + dx * dx;
            float d0 = (float)(sqrt((double)dist2) * (double)0.27624309f);
            int32_t t = (int32_t)d0;                       /* __ftol: truncation */
            float d;
            uint32_t rnd;
            if (param_3 == 0) {
                MI32(r + 0x48u) = (int32_t)M32(0x2378c54u) - t + 0x258;
            } else {
                MI32(r + 0x48u) = (int32_t)M32(0x2378c54u) - t + 0x4b0;
            }
            MF(r + 0x08u) = (float)x * 0.01953125f;
            d = d0 * 0.01f;
            MF(r + 0x0cu) = ((float)h * 0.01953125f - 3.0f) + d;
            MF(r + 0x10u) = (float)y * 0.01953125f;
            rnd = f411ef0();
            M32(r + 0x14u) = 0x3fc00000u;                   /* 1.5f */
            M32(r + 0x20u) = rnd & 7u;
            M8(r + 0x1fu) = 0xff;
            MF(r + 0x18u) = 3.0f - d;
            M8(r + 0x1eu) = 0xff;
            M8(r + 0x1du) = 0xff;
            M8(r + 0x1cu) = 0xff;
            M32(r + 0x70u) = (param_3 == 0) ? 0x10u : 0x11u;
            f4a8f30(r);
        }
        n = n - 1;
    } while (n != 0);
    {
        uint32_t idx = f412cd0();
        if (idx != 0xffu) {
            uint32_t o = idx * 10u;
            M16(0x2399b22u + o) = (uint16_t)param_3;
            M16(0x2399b26u + o) = (uint16_t)param_1;
            M16(0x2399b28u + o) = (uint16_t)param_2;
            if (param_3 == 0) {
                M16(0x2399b24u + o) = 0x258;
            } else {
                M16(0x2399b24u + o) = 0x4b0;
            }
            f412dd0((int32_t)idx);
        }
    }
    return 0;
}

/* 0x449390  Ghidra FUN_00449390  reference: functions/0x449390.c */
uint32_t f449390(int32_t param_1) {
    uint32_t uVar4 = f411ef0();
    uint32_t uVar5 = uVar4;
    if ((uVar4 & 1) == 0) {
        uint32_t lim = M16(0x2399b24 + (uint32_t)param_1 * 10);
        int cond;
        if (lim > 0x95) {
            cond = 1;
        } else {
            uVar5 = uVar4 / 0x96;
            cond = ((int)(uVar4 % 0x96) <= (int)lim);
        }
        if (cond) {
            uint32_t r = f411ef0();
            int32_t iVar1 = (int32_t)((r & 0x1ff) - 0xff) + (int16_t)M16(0x2399b26 + (uint32_t)param_1 * 10);
            r = f411ef0();
            int32_t iVar2 = (int32_t)((r & 0x1ff) - 0xff) + (int16_t)M16(0x2399b28 + (uint32_t)param_1 * 10);
            int32_t iVar6 = f401540(iVar1, iVar2, M32(0x2398518));
            uint32_t iVar7 = f4a8e60();
            int32_t iVar3 = (int32_t)M32(0x2378c54);
            uVar5 = 0;
            if (iVar7 != 0) {
                M32(iVar7 + 0x20) = 1;
                M8(iVar7 + 0x1f) = 0x78;
                M32(iVar7 + 0x48) = (uint32_t)(iVar3 + 0x78);
                M32(iVar7 + 0x14) = 0x40400000;
                M32(iVar7 + 0x18) = 0x40400000;
                MF(iVar7 + 8) = (float)iVar1 * 0.01953125f;
                MF(iVar7 + 0xc) = (float)iVar6 * 0.01953125f - 1.0f;
                MF(iVar7 + 0x10) = (float)iVar2 * 0.01953125f;
                M8(iVar7 + 0x1e) = M8(0x51a457);
                M8(iVar7 + 0x1d) = M8(0x51a458);
                M8(iVar7 + 0x1c) = M8(0x51a459);
                M32(iVar7 + 0x4c) = 0;
                M32(iVar7 + 0x50) = 0xbf99999a;
                M32(iVar7 + 0x54) = 0;
                M32(iVar7 + 0x58) = 0;
                M32(iVar7 + 0x5c) = 0;
                M32(iVar7 + 0x60) = 0;
                M32(iVar7 + 100) = 0x3e99999a;
                M32(iVar7 + 0x68) = 0x3e99999a;
                M8(iVar7 + 0x6f) = 0xff;
                M8(iVar7 + 0x6e) = 0;
                M8(iVar7 + 0x6d) = 0;
                M8(iVar7 + 0x6c) = 0;
                M32(iVar7 + 0x70) = 0;
                M32(iVar7 + 0x78) = 1;
                uVar5 = f4a8e80(iVar7);
                return uVar5;
            }
        }
    }
    return uVar5;
}

/* 0x4494f0  Ghidra FUN_004494f0  reference: functions/0x4494f0.c */
uint32_t f4494f0(int32_t param_1) {
    f4a8fc0((uint32_t)param_1 + 0x10);
    return 0;
}

/* 0x449510  Ghidra FUN_00449510  reference: functions/0x449510.c */
uint32_t f449510(void) {
    return 0;
}


/* 0x449540  Ghidra FUN_00449540  reference: functions/0x449540.c */
void f449540(int32_t param_1, int32_t param_2, int32_t param_3) {
    int32_t iVar3 = f49fa50();
    if (iVar3 != -1) {
        int32_t iVar4 = (int32_t)f411ef0() % 3;
        iVar4 = (int32_t)f4a1d80(M32(0x218efe8 + (uint32_t)iVar4 * 4));
        uint32_t iVar5 = (uint32_t)iVar3 * 0x58;
        MF(0x2227818 + iVar5) = (float)param_2 * 0.01953125f;
        M32(0x22277f0 + iVar5) = (uint32_t)iVar4;
        M32(0x2227814 + iVar5) = 1;
        M32(0x2227824 + iVar5) = 0;
        int16_t sVal = (int16_t)M16(0x237f47a + (uint32_t)param_1 * 0x160c);
        M32(0x2227828 + iVar5) = 0xbdcccccd;
        M32(0x222782c + iVar5) = 0;
        float fVar2 = (float)(int)sVal * 0.01953125f + 8.0f;
        MF(0x222781c + iVar5) = fVar2;
        MF(0x2227820 + iVar5) = (float)param_3 * 0.01953125f;
        f4a1c10((uint32_t)iVar4, M32(0x219200c), fbits((float)param_2 * 0.01953125f), fbits(fVar2),
                fbits((float)param_3 * 0.01953125f), 0, 0x461c4000);
        M32(iVar4 + 0xd8) |= 0x20000;
        M32(0x22277e8 + iVar5) = M32(0x2378c54);
        M32(0x22277ec + iVar5) = 0x50;
        M32(0x2227828 + iVar5) = 0xbdcccccd;
        M32(0x22277f4 + iVar5) = 0x40000000;
        M32(0x22277f8 + iVar5) = 0;
        M32(0x22277fc + iVar5) = 0x40000000;
        M32(0x2227800 + iVar5) = 0;
        M32(0x2227804 + iVar5) = 0x40000000;
        M32(0x2227808 + iVar5) = 0;
        M32(0x222780c + iVar5) = 0xff;
        M32(0x2227810 + iVar5) = 0;
        f49fa90(iVar3);
    }
}

uint32_t f4a4da0();
/* 0x4496a0  Ghidra FUN_004496a0 : sets up the flight of a shot from the weapon slot param_2 of player
   param_1 to the castle cell it aims at: start and aim point, distance and the two angles. */
void f4496a0(int32_t param_1, int32_t param_2) {
    uint32_t rec = (uint32_t)param_1 * 0x160cu, w = 0x237f4eeu + (uint32_t)param_2 * 0xcu + rec;
    uint32_t kind, packed, node, ofs;
    int32_t slot;
    float cx, floor_y, cz, px, pz, cy, lift, dx, dy, dz, len;
    const double k = (double)0.01953125f;
    double x, z, ddz;
    cx = (float)((double)(((int32_t)(int16_t)M16(0x237f47eu + rec) + (int16_t)M16(0x237f47cu + rec)) >> 1) * k);
    {
        double v = (double)(int16_t)M16(0x237f47au + rec) * k;
        floor_y = (float)(v - (double)100.0f);
        kind = (uint32_t)(M16(w) >> 10);
        cz = (float)((double)(((int32_t)(int16_t)M16(0x237f482u + rec) + (int16_t)M16(0x237f480u + rec)) >> 1) * k);
        px = (float)((double)(int8_t)M8(0x237f478u + rec) * (double)20.0f);
        cy = (float)(v - (double)MF(0x51d830u + kind * 4u));
    }
    x = (double)(int8_t)M8(0x237f479u + rec) * (double)-20.0f;
    pz = (float)x;
    f4a4da0((uint32_t)(int32_t)(((double)px + cx) * (double)0.5f),
            (uint32_t)(int32_t)(((double)cy + floor_y) * (double)0.5f),
            (uint32_t)(int32_t)((x + cz) * (double)0.5f));
    packed = M16(w);
    lift = (float)((double)((int32_t)(int8_t)M8(0x536480u + kind) << 7) * k);
    {
        double a = (double)(packed & 0x1fu) * (double)5.0f + lift, b = (double)(packed >> 5 & 0x1fu) * (double)5.0f + lift;
        x = px;
        z = pz;
        switch (M8(0x237f486u + rec)) {
        case 0: x = a + px; z = (double)pz - b; break;
        case 1: x = (double)px - b; z = (double)pz - a; break;
        case 2: x = (double)px - a; z = b + pz; break;
        case 3: x = b + px; z = a + pz; break;
        default: break;
        }
    }
    dx = (float)(x - cx);
    dy = (float)((double)cy - floor_y);
    ddz = z - cz;
    dz = (float)ddz;
    {
        float dz2 = (float)(ddz * dz), dx2 = (float)((double)dx * dx);
        len = (float)sqrt((double)dy * dy + dx2 + dz2);
        lift = (float)((double)len * (double)0.01f);
        slot = f49fa50();
        if (slot == -1) return;
        node = f4a1d80(M32(0x218eff8u));
        ofs = (uint32_t)slot * 0x58u;
        M32(0x22277f0u + ofs) = node;
        M32(0x2227814u + ofs) = 2;
        f4a1c10(node, M32(0x219200cu), M32(0x2227818u + ofs), M32(0x222781cu + ofs), M32(0x2227820u + ofs), 0,
                0x461c4000u);
        M32(node + 0xd8u) |= 0x20000u;
        M32(0x22277e8u + ofs) = M32(0x2378c54u);
        M32(0x22277ecu + ofs) = 0xc;
        MF(0x22277f4u + ofs) = lift;
        M32(0x22277f8u + ofs) = 0;
        MF(0x22277fcu + ofs) = lift;
        M32(0x2227800u + ofs) = 0;
        MF(0x2227804u + ofs) = lift;
        M32(0x2227808u + ofs) = 0;
        M32(0x222780cu + ofs) = 0xff;
        M32(0x2227810u + ofs) = 0xffffffc1u;
        f49fa90(slot);
        MF(node + 0xc0u) = cx;
        MF(node + 0xc4u) = floor_y;
        MF(node + 0xc8u) = cz;
        {
            double h = sqrt((double)dx2 + dz2);
            float fh = (float)h;
            MF(0x2227830u + ofs) = (float)(acos(h / len * (double)0.9999899864196777f) + (double)1.5707964f);
            if (!((double)dx < 0.0))
                MF(0x2227834u + ofs) = (float)(acos((double)dz / fh * (double)0.9999899864196777f) + (double)3.1415927f);
            else
                MF(0x2227834u + ofs) = (float)(((double)6.2831855f - acos((double)dz / fh * (double)0.9999899864196777f))
                                               + (double)3.1415927f);
        }
    }
}

/* 0x449a90  Ghidra FUN_00449a90  reference: functions/0x449a90.c
   Emitter setup for one 0xc-byte record (kind 0: a first and a second emitter; kind 1: one emitter). */
static uint32_t uVar10_of(uint32_t p1, uint32_t p2) {
    return (p1 | 0x10) << 16 | p2;
}

uint32_t f449a90(uint32_t param_1, uint32_t param_2) {
    uint32_t iVar15 = param_1 * 0x160c;
    uint32_t iVar7 = iVar15 + param_2 * 0xc;
    if ((M16(0x237f4f0 + iVar7) >> 14) == 0) {
        uint32_t uVar16 = M16(0x237f4ee + iVar7) >> 10;
        uint32_t iVar13 = param_1 * 0x390 + param_2;
        uint32_t iVar8 = M32(0x221efd0 + 4 * iVar13);
        uint32_t uVar9;
        if (iVar8 == 0) {
            /* ORIGINAL BUG (candidate, not verified): uVar9 is the index param_2 here, not an object;
               the second emitter below then reads and writes arena memory at small addresses. */
            uVar9 = param_2;
        } else {
            uVar9 = f4a1c90(M32(0x219202c + 4 * param_1), 0, 0, 0, 0, 0x461c4000);
            M32(uVar9 + 0xd8) |= 0x20000;
            M32(uVar9 + 8) = uVar16 | 0xb1ec000;
            uint32_t uVar10 = (param_1 | 0x10) << 16 | param_2;
            M32(uVar9 + 0x114) = uVar10;
            M32(0x221efd0 + 4 * iVar13) = uVar9;
            M32(uVar9 + 0xc0) = M32(iVar8 + 0xc0);
            MF(uVar9 + 0xc4) = (float)(int16_t)M16(0x237f47a + iVar15) * 0.01953125f;
            uint32_t uVar5 = M32(iVar8 + 200);
            M32(uVar9 + 0x20) = 0;
            M32(uVar9 + 200) = uVar5;
            uint8_t bVar3 = M8(0x237f486 + iVar15);
            uint32_t uVar12 = M16(0x237f4f0 + iVar7);
            M32(uVar9 + 0x40) = 0;
            MF(uVar9 + 0x30) = (float)((((uint32_t)bVar3 + (uVar12 >> 12)) & 3)) * 1.5707964f;
            uint32_t iVar6 = M32(0x221f2f0 + 4 * iVar13);
            if (M32(0x221d950 + 4 * uVar16) == 0) {
                M32(0x221f2f0 + 4 * iVar13) = 0;
            } else {
                uint32_t iVar11 = f4a1d80(M32(0x221d950 + 4 * uVar16));
                f4a1c10(iVar11, M32(0x219203c + 4 * param_1), 0, 0, 0, 0, 0x461c4000);
                M32(0x221f2f0 + 4 * iVar13) = iVar11;
                M32(iVar11 + 0xe0) = 0x4304e0;
                M8(iVar11 + 0xff) = 0x78;
                M32(iVar11 + 0xd8) |= 0x30080;
                M32(iVar11 + 0x108) = 0x218f008 + param_1 * 6;
                M8(iVar11 + 0xfe) = 0;
                M8(iVar11 + 0xfd) = 0;
                M8(iVar11 + 0xfc) = 0;
                M32(iVar11 + 0xc0) = M32(uVar9 + 0xc0);
                M32(iVar11 + 0xc4) = M32(uVar9 + 0xc4);
                M32(iVar11 + 200) = M32(uVar9 + 200);
                M32(iVar11 + 0x20) = M32(uVar9 + 0x20);
                M32(iVar11 + 0x30) = M32(uVar9 + 0x30);
                M32(iVar11 + 0x40) = M32(uVar9 + 0x40);
            }
            if (M32(iVar8 + 0x18) != 0) {
                f49ec50(M32(iVar8 + 0x18));
            }
            f44a2a0(uVar16, (int32_t)param_1, uVar9, M32(0x221f2f0 + 4 * iVar13), 1);
            if (uVar16 < 0x11f && M32(0x221d3c0 + 4 * uVar16) != 0) {
                uint32_t iVar11 = f4a1c90(M32(0x219204c + 4 * param_1), 0, 0, 0, 0, 0x461c4000);
                M32(iVar11 + 8) = uVar16 | 0xb1ec000;
                M32(iVar11 + 0x114) = uVar10_of(param_1, param_2);
                M32(iVar11 + 0xc0) = M32(uVar9 + 0xc0);
                M32(iVar11 + 0xc4) = M32(uVar9 + 0xc4);
                M32(iVar11 + 200) = M32(uVar9 + 200);
                M32(iVar11 + 0x30) = M32(uVar9 + 0x30);
                M32(0x221f930 + 4 * iVar13) = iVar11;
            }
            f4a2250(iVar8);
            f4a2130(iVar8);
            if (iVar6 != 0) {
                f4a2250(iVar6);
                f4a2130(iVar6);
            }
        }
        iVar8 = M32(0x221d8c8 + 4 * uVar16);
        if (iVar8 != 0) {
            if ((uint32_t)M8(0x2399880 + (uint32_t)(int8_t)M8(0x2378c77) * 0x144) % 7 == 6) {
                iVar8 = M32(0x221d840 + 4 * uVar16);
            }
            uint32_t iVar7b = f4a1d80(iVar8);
            f4a1c10(iVar7b, M32(0x2192010), 0, 0, 0, 1, 0x461c4000);
            M32(0x221f610 + 4 * iVar13) = iVar7b;
            M32(iVar7b + 0xd8) = 0x20200;
            M32(iVar7b + 0xc0) = M32(uVar9 + 0xc0);
            M32(iVar7b + 0xc4) = M32(uVar9 + 0xc4);
            M32(iVar7b + 200) = M32(uVar9 + 200);
            M32(iVar7b + 0x20) = M32(uVar9 + 0x20);
            M32(iVar7b + 0x30) = M32(uVar9 + 0x30);
            M32(iVar7b + 0x40) = M32(uVar9 + 0x40);
            return 0;
        }
        M32(0x221f610 + 4 * iVar13) = 0;
        if (uVar16 != 0x1f && uVar16 != 0x20) {
            return 0;
        }
        if (M32(0x221d3c0 + 4 * uVar16) == 0) {
            return 0;
        }
        iVar8 = f4a1c90(M32(0x219204c + 4 * param_1), 0, 0, 0, 0, 0x461c4000);
        M32(iVar8 + 8) = uVar16 | 0xb1ec000;
        M32(iVar8 + 0x114) = uVar10_of(param_1, param_2);
        MF(iVar8 + 0xc0) = (float)(int8_t)M8(0x237f478 + iVar15) * 20.0f;
        MF(iVar8 + 200) = (float)(int8_t)M8(0x237f479 + iVar15) * -20.0f;
        uint32_t uVar12 = (M16(0x237f4ee + iVar7) >> 5) & 0x1f;
        uint32_t uVar14 = M16(0x237f4ee + iVar7) & 0x1f;
        float fVar1 = (float)((int)(int8_t)M8(0x536480 + uVar16) << 7) * 0.01953125f;
        switch (M8(0x237f486 + iVar15)) {
        case 0:
            MF(iVar8 + 0xc0) = (float)uVar14 * 5.0f + fVar1 + MF(iVar8 + 0xc0);
            fVar1 = MF(iVar8 + 200) - ((float)uVar12 * 5.0f + fVar1);
            MF(iVar8 + 200) = fVar1;
            break;
        case 1:
            MF(iVar8 + 0xc0) = MF(iVar8 + 0xc0) - ((float)uVar12 * 5.0f + fVar1);
            uVar12 = uVar14;
            fVar1 = MF(iVar8 + 200) - ((float)uVar12 * 5.0f + fVar1);
            MF(iVar8 + 200) = fVar1;
            break;
        case 2:
            MF(iVar8 + 0xc0) = MF(iVar8 + 0xc0) - ((float)uVar14 * 5.0f + fVar1);
            fVar1 = (float)uVar12 * 5.0f + fVar1 + MF(iVar8 + 200);
            MF(iVar8 + 200) = fVar1;
            break;
        case 3:
            MF(iVar8 + 0xc0) = (float)uVar12 * 5.0f + fVar1 + MF(iVar8 + 0xc0);
            uVar12 = uVar14;
            fVar1 = (float)uVar12 * 5.0f + fVar1 + MF(iVar8 + 200);
            MF(iVar8 + 200) = fVar1;
            break;
        default:
            break;
        }
        MF(iVar8 + 0xc4) = (float)(int16_t)M16(0x237f47a + iVar15) * 0.01953125f;
        MF(iVar8 + 0x30) = (float)((((M16(0x237f4f0 + iVar7) >> 12) + (uint32_t)M8(0x237f486 + iVar15)) & 3)) * 1.5707964f;
        M32(0x221f930 + 4 * iVar13) = iVar8;
        return 0;
    }
    if ((M16(0x237f4f0 + iVar7) >> 14) != 1) {
        return 0;
    }
    uint32_t uVar16 = M16(0x237f4ee + iVar7) >> 10;
    if (M32(0x221eb50 + 4 * uVar16) == 0 && uVar16 != 0x10) {
        uint32_t iVar7b = param_1 * 0x390 + param_2;
        M32(0x221efd0 + 4 * iVar7b) = 0;
        M32(0x221f2f0 + 4 * iVar7b) = 0;
        return 0;
    }
    uint32_t iVar8 = f4a1c90(M32(0x219202c + 4 * param_1), 0, 0, 0, 0, 0x461c4000);
    M32(iVar8 + 8) = uVar16 | 0xb1ec000;
    M32(iVar8 + 0x114) = uVar10_of(param_1, param_2);
    uint32_t iVar13 = param_1 * 0x390 + param_2;
    int8_t cVar2 = (int8_t)M8(0x237f478 + iVar15);
    M32(0x221efd0 + 4 * iVar13) = iVar8;
    MF(iVar8 + 0xc0) = (float)(int)cVar2 * 20.0f;
    MF(iVar8 + 200) = (float)(int)(int8_t)M8(0x237f479 + iVar15) * -20.0f;
    uint32_t uVar12 = (M16(0x237f4ee + iVar7) >> 5) & 0x1f;
    uint32_t uVar14 = M16(0x237f4ee + iVar7) & 0x1f;
    float fVar1 = (float)((int)(int8_t)M8(0x536480 + uVar16) << 7) * 0.01953125f;
    switch (M8(0x237f486 + iVar15)) {
    case 0:
        MF(iVar8 + 0xc0) = (float)uVar14 * 5.0f + fVar1 + MF(iVar8 + 0xc0);
        fVar1 = MF(iVar8 + 200) - ((float)uVar12 * 5.0f + fVar1);
        MF(iVar8 + 200) = fVar1;
        break;
    case 1:
        MF(iVar8 + 0xc0) = MF(iVar8 + 0xc0) - ((float)uVar12 * 5.0f + fVar1);
        uVar12 = uVar14;
        fVar1 = MF(iVar8 + 200) - ((float)uVar12 * 5.0f + fVar1);
        MF(iVar8 + 200) = fVar1;
        break;
    case 2:
        MF(iVar8 + 0xc0) = MF(iVar8 + 0xc0) - ((float)uVar14 * 5.0f + fVar1);
        fVar1 = (float)uVar12 * 5.0f + fVar1 + MF(iVar8 + 200);
        MF(iVar8 + 200) = fVar1;
        break;
    case 3:
        MF(iVar8 + 0xc0) = (float)uVar12 * 5.0f + fVar1 + MF(iVar8 + 0xc0);
        uVar12 = uVar14;
        fVar1 = (float)uVar12 * 5.0f + fVar1 + MF(iVar8 + 200);
        MF(iVar8 + 200) = fVar1;
        break;
    default:
        break;
    }
    int16_t sVar4 = (int16_t)M16(0x237f47a + iVar15);
    MF(iVar8 + 0xc4) = (float)(int)sVar4 * 0.01953125f;
    fVar1 = MF(0x51d7a8 + uVar16 * 4);
    M32(iVar8 + 0x20) = 0;
    MF(iVar8 + 0xc4) = (float)(int)sVar4 * 0.01953125f + fVar1;
    uint32_t uVar12b = M16(0x237f4f0 + iVar7);
    uint8_t bVar3 = M8(0x237f486 + iVar15);
    M32(iVar8 + 0x40) = 0;
    MF(iVar8 + 0x30) = (float)((((uVar12b >> 12) + (uint32_t)bVar3) & 3)) * 1.5707964f;
    M32(0x221f2f0 + 4 * iVar13) = 0;
    f44a2a0(uVar16, (int32_t)param_1, iVar8, 0, 0);
    if (uVar16 == 0x19) {
        M8(0x237f48b + iVar15) = (uint8_t)param_2;
    }
    return 0;
}

/* 0x44a2a0  Ghidra FUN_0044a2a0  reference: functions/0x44a2a0.c */
void f44a2a0(uint32_t param_1, int32_t param_2, int32_t param_3, uint32_t param_4, int32_t param_5) {
    uint32_t iv, u2, u3, u4;
    uint32_t p3 = (uint32_t)param_3;
    switch (param_1) {
    case 0xf:
        iv = f4a1c90(p3, 0, 0xc1d00000, 0, 0, 0x461c4000);
        M32(iv + 8) = 0xb1ec0f6;
        M32(iv + 0x114) = M32(p3 + 0x114);
        return;
    case 0x18:
        u4 = 0; u3 = 0xc03f5c29; u2 = 0;
        break;
    case 0x19:
        iv = f4a1c90(p3, 0, 0, 0, 0, 0x461c4000);
        M32(iv + 8) = 0xb1ec102;
        M32(iv + 0x114) = M32(p3 + 0x114);
        iv = f4a1c90(iv, 0, 0xc144a7f0, 0xc08a76c9, 0, 0x461c4000);
        M32(iv + 8) = 0xb1ec0f0;
        M32(iv + 0x114) = M32(p3 + 0x114);
        if (param_5 == 1) {
            uint32_t q = f4a1d80(M32(0x221dd10));
            f4a1c10(q, param_4, 0, 0, 0, 0, 0x461c4000);
            M32(q + 0xe0) = 0x4304e0;
            M32(q + 0xd8) |= 0x30080;
            M8(q + 0xff) = 0x78;
            M8(q + 0xfe) = 0;
            M8(q + 0xfd) = 0;
            M8(q + 0xfc) = 0;
            M32(q + 0xc0) = 0;
            M32(q + 0xc4) = 0xc144a7f0;
            M32(q + 0x108) = 0x218f008 + (uint32_t)param_2 * 24;
            M32(q + 0xc8) = 0xc08a76c9;
            M32(q + 0x20) = 0;
            M32(q + 0x30) = 0;
            M32(q + 0x40) = 0;
        }
        return;
    case 0x1b:
        iv = f4a1c90(p3, 0, 0, 0, 0, 0x461c4000);
        M32(iv + 8) = 0xb1ec106;
        M32(iv + 0x114) = M32(p3 + 0x114);
        return;
    case 0x1d:
        u4 = 0x40a51eb8; u3 = 0xc1c6cccd; u2 = 0xc06ccccd;
        break;
    default:
        return;
    }
    iv = f4a1c90(p3, u2, u3, u4, 0, 0x461c4000);
    M32(iv + 8) = 0xb1ec0f6;
    M32(iv + 0x114) = M32(p3 + 0x114);
}

/* 0x44a490  Ghidra FUN_0044a490  reference: functions/0x44a490.c */
uint32_t f44a490(int32_t param_1, int32_t param_2) {
    uint32_t b = (uint32_t)param_1 * 0x390 + (uint32_t)param_2;
    uint32_t h = M32(0x221efd0 + 4 * b);
    if (h != 0) {
        if (M32(h + 0x18) != 0) {
            f49ec50(M32(h + 0x18));
        }
        f4a2250(h);
        f4a2130(h);
        M32(0x221efd0 + 4 * b) = 0;
    }
    h = M32(0x221f2f0 + 4 * b);
    if (h != 0) {
        if (M32(h + 0x18) != 0) {
            f49ec50(M32(h + 0x18));
        }
        f4a2250(h);
        f4a2130(h);
        M32(0x221f2f0 + 4 * b) = 0;
    }
    h = M32(0x221f930 + 4 * b);
    if (h != 0) {
        f4a2250(h);
        f4a2130(h);
        M32(0x221f930 + 4 * b) = 0;
    }
    h = M32(0x221f610 + 4 * b);
    if (h != 0) {
        f4a2250(h);
        f4a2130(h);
        M32(0x221f610 + 4 * b) = 0;
    }
    return 0;
}

/* 0x44a550  Ghidra FUN_0044a550  reference: functions/0x44a550.c */
uint32_t f44a550(uint32_t param_1, uint32_t param_2) {
    uint32_t iVar5 = param_1 * 0x160c;
    uint32_t iVar7 = iVar5 + param_2 * 6;
    uint32_t uVar9 = M16(0x237fe4e + iVar7) >> 10;
    int16_t kind = (int16_t)M16(0x52f860 + uVar9 * 2);
    if (kind == -1) {
        return 0;
    }
    uint32_t iVar6 = f4a1c90(M32(0x219202c + 4 * param_1), 0, 0, 0, 0, 0x461c4000);
    M32(iVar6 + 8) = (uint32_t)(int32_t)kind | 0xb1ec000;
    uint32_t uVar10 = (param_1 | 0x20) << 16 | param_2;
    M32(iVar6 + 0x114) = uVar10;
    uint32_t iVar11 = param_1 * 0x390 + param_2;
    int8_t cVar1 = (int8_t)M8(0x237f478 + iVar5);
    M32(0x221fcc8 + 4 * iVar11) = iVar6;
    MF(iVar6 + 0xc0) = (float)(int)cVar1 * 20.0f;
    MF(iVar6 + 200) = (float)(int)(int8_t)M8(0x237f479 + iVar5) * -20.0f;
    uint32_t uVar8 = M16(0x237fe4e + iVar7) & 0x1f;
    uint32_t uVar4 = (M16(0x237fe4e + iVar7) >> 5) & 0x1f;
    float fVar3 = (float)((int)(int8_t)M8(0x536480 + uVar9) << 7) * 0.01953125f;
    switch (M8(0x237f486 + iVar5)) {
    case 0:
        MF(iVar6 + 0xc0) = (float)uVar8 * 5.0f + MF(iVar6 + 0xc0) + fVar3;
        fVar3 = MF(iVar6 + 200) - ((float)uVar4 * 5.0f + fVar3);
        MF(iVar6 + 200) = fVar3;
        break;
    case 1:
        MF(iVar6 + 0xc0) = MF(iVar6 + 0xc0) - ((float)uVar4 * 5.0f + fVar3);
        uVar4 = uVar8;
        fVar3 = MF(iVar6 + 200) - ((float)uVar4 * 5.0f + fVar3);
        MF(iVar6 + 200) = fVar3;
        break;
    case 2:
        MF(iVar6 + 0xc0) = MF(iVar6 + 0xc0) - ((float)uVar8 * 5.0f + fVar3);
        fVar3 = (float)uVar4 * 5.0f + MF(iVar6 + 200) + fVar3;
        MF(iVar6 + 200) = fVar3;
        break;
    case 3:
        MF(iVar6 + 0xc0) = (float)uVar4 * 5.0f + MF(iVar6 + 0xc0) + fVar3;
        uVar4 = uVar8;
        fVar3 = (float)uVar4 * 5.0f + MF(iVar6 + 200) + fVar3;
        MF(iVar6 + 200) = fVar3;
        break;
    default:
        break;
    }
    int16_t sVal = (int16_t)M16(0x237f47a + iVar5);
    M32(iVar6 + 0x20) = 0;
    MF(iVar6 + 0xc4) = (float)(int)sVal * 0.01953125f;
    if (uVar9 < 0xf || uVar9 > 0x1f) {
        uVar4 = f411ef0() & 0xffff;
    } else {
        uVar4 = (uint16_t)((M16(0x237fe50 + iVar7) >> 12) + (uint16_t)M8(0x237f486 + iVar5));
    }
    M32(iVar6 + 0x40) = 0;
    MF(iVar6 + 0x30) = (float)(uVar4 & 3) * 1.5707964f;
    int16_t kindIdx = (int16_t)M16(0x52f860 + uVar9 * 2);
    if (M32(0x221d3c0 + 4 * (uint32_t)(int32_t)kindIdx) != 0) {
        uint32_t iVar7b = f4a1c90(M32(0x219204c + 4 * param_1), 0, 0, 0, 0, 0x461c4000);
        M32(iVar7b + 0x114) = uVar10;
        M32(iVar7b + 8) = (uint32_t)(int32_t)kindIdx | 0xb1ec000;
        M32(iVar7b + 0xc0) = M32(iVar6 + 0xc0);
        M32(iVar7b + 0xc4) = M32(iVar6 + 0xc4);
        M32(iVar7b + 200) = M32(iVar6 + 200);
        M32(iVar7b + 0x30) = M32(iVar6 + 0x30);
        M32(0x221fc50 + 4 * iVar11) = iVar7b;
    }
    return 0;
}

/* 0x44a840  Ghidra FUN_0044a840  reference: functions/0x44a840.c */
uint32_t f44a840(int32_t param_1, int32_t param_2) {
    uint32_t b = (uint32_t)param_1 * 0x390 + (uint32_t)param_2;
    uint32_t h = M32(0x221fcc8 + 4 * b);
    if (h != 0) {
        f4a2250(h);
        f4a2130(h);
        M32(0x221fcc8 + 4 * b) = 0;
    }
    h = M32(0x221fc50 + 4 * b);
    if (h != 0) {
        f4a2250(h);
        f4a2130(h);
        M32(0x221fc50 + 4 * b) = 0;
    }
    return 0;
}

/* 0x44a8b0  Ghidra FUN_0044a8b0  reference: functions/0x44a8b0.c
   Emitter setup for one 0x24-byte record: kind 0 (object, with its second emitter) or kind 1 (effect). */
uint32_t f44a8b0(uint32_t param_1, int32_t param_2) {
    uint32_t iVar12 = param_1 * 0x160c;
    uint32_t iVar7 = iVar12 + (uint32_t)param_2 * 0x24;
    uint32_t uVar4 = M16(0x237ff02 + iVar7);
    uint32_t uVar8init = M8(0x2380104 + (uVar4 & 0x1f) * 0x18 + iVar12 + ((uVar4 >> 5) & 0x1f));
    uint32_t uVar11 = ((param_1 | 0x10) << 16) | uVar8init;
    uint32_t uVar8 = uVar8init;
    if ((M16(0x237ff04 + iVar7) >> 14) == 0) {
        uVar8 = uVar4 >> 10;
        uint32_t slot = param_1 * 0x390 + (uint32_t)param_2;
        uint32_t iVar6 = M32(0x221fd40 + 4 * slot);
        uint32_t iVar9 = f4a1c90(M32(0x219202c + 4 * param_1), 0, 0, 0, 0, 0x461c4000);
        M32(iVar9 + 0x114) = uVar11;
        M32(iVar9 + 8) = uVar8 | 0xb1ec000;
        M32(0x221fd40 + 4 * slot) = iVar9;
        M32(iVar9 + 0xc0) = M32(iVar6 + 0xc0);
        M32(iVar9 + 0xc4) = M32(iVar6 + 0xc4);
        M32(iVar9 + 200) = M32(iVar6 + 200);
        M32(iVar9 + 0x20) = 0;
        uVar4 = M16(0x237ff0e + iVar7);
        uint8_t bVar1 = M8(0x237f486 + iVar12);
        M32(iVar9 + 0x40) = 0;
        MF(iVar9 + 0x30) = (float)(int)((uint32_t)bVar1 * 0x400 - (int)(((uVar4 & 0x3ff) * 0x5b) >> 4))
                           * 0.00024414062 * 6.2831855;
        if (M32(iVar6 + 0x18) != 0) {
            f49ec50(M32(iVar6 + 0x18));
        }
        uint32_t iVar7b = M32(0x221fd74 + 4 * slot);
        if (M32(0x221d950 + 4 * uVar8) != 0) {
            uint32_t iVar12b = f4a1d80(M32(0x221d950 + 4 * uVar8));
            f4a1c10(iVar12b, M32(0x219203c + 4 * param_1), 0, 0, 0, 0, 0x461c4000);
            M32(0x221fd74 + 4 * slot) = iVar12b;
            M32(iVar12b + 0xd8) |= 0x30080;
            M32(iVar12b + 0xe0) = 0x4304e0;
            M32(iVar12b + 0x108) = 0x218f008 + param_1 * 6;
            M8(iVar12b + 0xff) = 0x78;
            M8(iVar12b + 0xfe) = 0;
            M8(iVar12b + 0xfd) = 0;
            M8(iVar12b + 0xfc) = 0;
            M32(iVar12b + 0xc0) = M32(iVar9 + 0xc0);
            M32(iVar12b + 0xc4) = M32(iVar9 + 0xc4);
            M32(iVar12b + 200) = M32(iVar9 + 200);
            M32(iVar12b + 0x20) = M32(iVar9 + 0x20);
            M32(iVar12b + 0x30) = M32(iVar9 + 0x30);
            M32(iVar12b + 0x40) = M32(iVar9 + 0x40);
        }
        if (iVar7b != 0) {
            if (M32(iVar7b + 0x18) != 0) {
                f49ec50(M32(iVar7b + 0x18));
            }
            f4a2250(iVar7b);
            f4a2130(iVar7b);
        }
        f44af70(uVar8, (int32_t)param_1, (int32_t)iVar9, (int32_t)M32(0x221fd74 + 4 * slot), 1);
        f4a2250(iVar6);
        f4a2130(iVar6);
        if (uVar8 == 0x23 || uVar8 == 0x25) {
            uint32_t iVar12c = f4a8f10();
            M32(0x221fda8 + 4 * slot) = iVar12c;
            uint32_t iVar7c = M32(0x2378c54);
            if (iVar12c != 0) {
                M32(iVar12c + 8) = 0;
                M32(iVar12c + 0xc) = 0;
                M32(iVar12c + 0x48) = iVar7c + 2;
                M32(iVar12c + 0x10) = 0;
                M32(iVar12c + 0x20) = f411ef0() & 7;
                M32(iVar12c + 0x14) = 0x3e3851ec;
                M32(iVar12c + 0x18) = 0x3e800000;
                M8(iVar12c + 0x1f) = 0xff;
                M8(iVar12c + 0x1e) = 0xff;
                M8(iVar12c + 0x1d) = 0xff;
                M8(iVar12c + 0x1c) = 0xff;
                M32(iVar12c + 0x70) = 3;
                f4a8f30(iVar12c);
            }
        }
        return 0;
    }
    if ((M16(0x237ff04 + iVar7) >> 14) != 1) {
        return 0;
    }
    uint32_t uVar5 = uVar4 >> 10;
    uint32_t iVar6 = f4a1c90(M32(0x219202c + 4 * param_1), 0, 0, 0, 0, 0x461c4000);
    M32(iVar6 + 0x114) = uVar11;
    M32(iVar6 + 0xd8) |= 0x20000;
    M32(iVar6 + 8) = uVar5 | 0xb1ec000;
    uint32_t slot = param_1 * 0x390 + (uint32_t)param_2;
    M32(0x221fd40 + 4 * slot) = iVar6;
    M32(0x221fddc + 4 * slot) = 0;
    if (uVar5 == 0x34 || uVar5 == 0x35) {
        MF(iVar6 + 0xc0) = (float)(int16_t)M16(0x237ff0c + iVar7) * 0.01953125f;
        MF(iVar6 + 0xc4) = (float)(int16_t)M16(0x237ff0e + iVar7) * 0.01953125f;
        int16_t sVal = (int16_t)M16(0x237ff10 + iVar7);
        M32(iVar6 + 0x20) = 0;
        MF(iVar6 + 200) = (float)(int)sVal * 0.01953125f;
        uVar4 = M16(0x237ff06 + iVar7);
        M32(iVar6 + 0x40) = 0;
        MF(iVar6 + 0x30) = (float)(uVar4 & 0xfff) * 0.00024414062 * 6.2831855;
    } else {
        MF(iVar6 + 0xc0) = (float)(int8_t)M8(0x237f478 + iVar12) * 20.0f;
        MF(iVar6 + 200) = (float)(int8_t)M8(0x237f479 + iVar12) * -20.0f;
        uVar4 = (M16(0x237ff02 + iVar7) >> 5) & 0x1f;
        uint32_t uVar10 = M16(0x237ff02 + iVar7) & 0x1f;
        float fVar3 = (float)((int)(int8_t)M8(0x536480 + uVar5) << 7) * 0.01953125f;
        switch (M8(0x237f486 + iVar12)) {
        case 0:
            MF(iVar6 + 0xc0) = (float)uVar10 * 5.0f + MF(iVar6 + 0xc0) + fVar3;
            fVar3 = MF(iVar6 + 200) - ((float)uVar4 * 5.0f + fVar3);
            MF(iVar6 + 200) = fVar3;
            break;
        case 1:
            MF(iVar6 + 0xc0) = MF(iVar6 + 0xc0) - ((float)uVar4 * 5.0f + fVar3);
            uVar4 = uVar10;
            fVar3 = MF(iVar6 + 200) - ((float)uVar4 * 5.0f + fVar3);
            MF(iVar6 + 200) = fVar3;
            break;
        case 2:
            MF(iVar6 + 0xc0) = MF(iVar6 + 0xc0) - ((float)uVar10 * 5.0f + fVar3);
            fVar3 = (float)uVar4 * 5.0f + MF(iVar6 + 200) + fVar3;
            MF(iVar6 + 200) = fVar3;
            break;
        case 3:
            MF(iVar6 + 0xc0) = (float)uVar4 * 5.0f + MF(iVar6 + 0xc0) + fVar3;
            uVar4 = uVar10;
            fVar3 = (float)uVar4 * 5.0f + MF(iVar6 + 200) + fVar3;
            MF(iVar6 + 200) = fVar3;
            break;
        default:
            break;
        }
        int16_t sVal = (int16_t)M16(0x237f47a + iVar12);
        MF(iVar6 + 0xc4) = (float)(int)sVal * 0.01953125f;
        if (uVar8init < 0xfe && (M16(0x237f4ee + uVar8init * 0xc + iVar12) >> 10) < 0xf) {
            MF(iVar6 + 0xc4) = (float)(int)sVal * 0.01953125f
                               - (float)(int16_t)M16(0x534f18 + (M16(0x237f4ee + uVar8init * 0xc + iVar12) >> 10) * 2)
                                 * 0.01953125f;
        }
        M32(iVar6 + 0x20) = 0;
        uint8_t bVar1 = M8(0x237f486 + iVar12);
        M32(iVar6 + 0x40) = 0;
        MF(iVar6 + 0x30) = (float)(bVar1 & 3) * 1.5707964f;
        if (M32(0x221d950 + 4 * uVar5) != 0) {
            uint32_t iVar7b = f4a1d80(M32(0x221d950 + 4 * uVar5));
            f4a1c10(iVar7b, M32(0x219203c + 4 * param_1), 0, 0, 0, 0, 0x461c4000);
            M32(0x221fd74 + 4 * slot) = iVar7b;
            M32(iVar7b + 0xd8) |= 0x30080;
            M32(iVar7b + 0xe0) = 0x4304e0;
            M8(iVar7b + 0xff) = 0x78;
            M32(iVar7b + 0x108) = 0x218f008 + param_1 * 6;
            M8(iVar7b + 0xfe) = 0;
            M8(iVar7b + 0xfd) = 0;
            M8(iVar7b + 0xfc) = 0;
            M32(iVar7b + 0xc0) = M32(iVar6 + 0xc0);
            M32(iVar7b + 0xc4) = M32(iVar6 + 0xc4);
            M32(iVar7b + 200) = M32(iVar6 + 200);
            M32(iVar7b + 0x20) = M32(iVar6 + 0x20);
            M32(iVar7b + 0x30) = M32(iVar6 + 0x30);
            M32(iVar7b + 0x40) = M32(iVar6 + 0x40);
        }
    }
    f44af70(uVar5, (int32_t)param_1, (int32_t)iVar6, (int32_t)M32(0x221fd74 + 4 * slot), 0);
    return 0;
}

/* 0x44af70  Ghidra FUN_0044af70  reference: functions/0x44af70.c
 * Builds the moving parts of a building model: param_1 is the building type, param_3 the parent node, param_4
 * the parent of the second (shadow) set, built when param_5 asks for it. param_2 selects the player's colour
 * record. Offsets and angles are float bit patterns. */
void f44af70(uint32_t param_1, int32_t param_2, int32_t param_3, int32_t param_4, int32_t param_5) {
    uint32_t uVar1 = 0, uVar5 = 0, uVar9 = 0, uVar10 = 0, uVar11 = 0, puVar8 = 0;
    uint32_t iVar2, iVar3, iVar4, iVar6, iVar7 = 0;

    switch(param_1) {
  case 0x22:
    iVar7 = f4a1c90(param_3,0,0xbf88f5c3,0x3ead0e56,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec07e;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    iVar7 = f4a1c90(param_3,0,0xbe8bc6a8,0xbfbe147b,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec07d;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    iVar7 = f4a1c90(param_3,0,0xbf88f5c3,0x3eac0831,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec07c;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    iVar7 = f4a1c90(iVar7,0,0x3ecccccd,0xc019999a,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec040;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    if (param_5 != 1) {
      return;
    }
    iVar7 = f4a1c10(f4a1d80(M32(0x0221db48)),param_4,0,0xbf88f5c3,0x3ead0e56,0,0x461c4000);
    M32(iVar7 + 0xd8) = M32(iVar7 + 0xd8) | 0x30080;
    M32(iVar7 + 0xe0) = 0x4304e0;
    M8(iVar7 + 0xff) = 0x78;
    puVar8 = 0x218f008 + param_2 * 24;
    M8(iVar7 + 0xfe) = 0;
    M32(iVar7 + 0x108) = puVar8;
    M8(iVar7 + 0xfd) = 0;
    M8(iVar7 + 0xfc) = 0;
    iVar7 = f4a1c10(f4a1d80(M32(0x0221db44)),param_4,0,0xbe8bc6a8,0xbfbe147b,0,0x461c4000);
    M32(iVar7 + 0xe0) = 0x4304e0;
    uVar11 = 0x3eac0831;
    M32(iVar7 + 0xd8) = M32(iVar7 + 0xd8) | 0x30080;
    M32(iVar7 + 0x108) = puVar8;
    M8(iVar7 + 0xff) = 0x78;
    M8(iVar7 + 0xfe) = 0;
    M8(iVar7 + 0xfd) = 0;
    M8(iVar7 + 0xfc) = 0;
    uVar10 = 0xbf88f5c3;
    uVar9 = 0;
    uVar5 = M32(0x0221db40);
    goto LAB_0044b38e;
  case 0x23:
    iVar7 = f4a1c90(param_3,0,0xbf88f5c3,0x3ead0e56,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec073;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    iVar7 = f4a1c90(param_3,0,0xbe8bc6a8,0xbfbe147b,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec072;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    iVar7 = f4a1c90(param_3,0,0xbf88f5c3,0x3eac0831,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec071;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    iVar7 = f4a1c90(iVar7,0,0x3ecccccd,0xc019999a,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec041;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    if (param_5 != 1) {
      return;
    }
    iVar7 = f4a1c10(f4a1d80(M32(0x0221db1c)),param_4,0,0xbf88f5c3,0x3ead0e56,0,0x461c4000);
    puVar8 = 0x218f008 + param_2 * 24;
    M32(iVar7 + 0xd8) = M32(iVar7 + 0xd8) | 0x30080;
    M32(iVar7 + 0xe0) = 0x4304e0;
    M32(iVar7 + 0x108) = puVar8;
    M8(iVar7 + 0xff) = 0x78;
    M8(iVar7 + 0xfe) = 0;
    M8(iVar7 + 0xfd) = 0;
    M8(iVar7 + 0xfc) = 0;
    iVar7 = f4a1c10(f4a1d80(M32(0x0221db18)),param_4,0,0xbe8bc6a8,0xbfbe147b,0,0x461c4000);
    M32(iVar7 + 0xe0) = 0x4304e0;
    M32(iVar7 + 0xd8) = M32(iVar7 + 0xd8) | 0x30080;
    M32(iVar7 + 0x108) = puVar8;
    M8(iVar7 + 0xff) = 0x78;
    M8(iVar7 + 0xfe) = 0;
    M8(iVar7 + 0xfd) = 0;
    M8(iVar7 + 0xfc) = 0;
    uVar11 = 0x3eac0831;
    uVar10 = 0xbf88f5c3;
    uVar5 = M32(0x0221db14);
    goto LAB_0044b38b;
  case 0x24:
    iVar7 = f4a1c90(param_3,0,0xbfee76c9,0xbcf5c28f,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec07f;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    iVar7 = f4a1c90(param_3,0x3cb43958,0xc039999a,0x400072b0,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec080;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    iVar6 = f4a1c90(iVar7,0,0x3f000000,0xc0733333,0,0x461c4000);
    M32(iVar6 + 8) = 0xb1ec042;
    M32(iVar6 + 0x114) = M32(param_3 + 0x114);
    iVar6 = f4a1c90(iVar7,0,0x3f4ccccd,0xc091999a,0,0x461c4000);
    M32(iVar6 + 8) = 0xb1ec042;
    M32(iVar6 + 0x114) = M32(param_3 + 0x114);
    iVar7 = f4a1c90(iVar7,0,0x3f99999a,0xc0a9999a,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec042;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    if (param_5 != 1) {
      return;
    }
    iVar7 = f4a1c10(f4a1d80(M32(0x0221db4c)),param_4,0,0xbfee76c9,0xbcf5c28f,0,0x461c4000);
    M32(iVar7 + 0xd8) = M32(iVar7 + 0xd8) | 0x30080;
    puVar8 = 0x218f008 + param_2 * 24;
    uVar11 = 0x400072b0;
    M32(iVar7 + 0xe0) = 0x4304e0;
    M32(iVar7 + 0x108) = puVar8;
    M8(iVar7 + 0xff) = 0x78;
    M8(iVar7 + 0xfe) = 0;
    M8(iVar7 + 0xfd) = 0;
    M8(iVar7 + 0xfc) = 0;
    uVar10 = 0xc039999a;
    uVar9 = 0x3cb43958;
    uVar5 = M32(0x0221db50);
    goto LAB_0044b38e;
  case 0x25:
    iVar7 = f4a1c90(param_3,0,0xbf851eb8,0xbefa5e35,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec076;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    iVar7 = f4a1c90(param_3,0,0x3d872b02,0x402c3958,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec077;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    iVar7 = f4a1c90(iVar7,0,0xbf733333,0xc0b7ae14,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec043;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    if (param_5 != 1) {
      return;
    }
    iVar7 = f4a1c10(f4a1d80(M32(0x0221db28)),param_4,0,0xbf851eb8,0xbefa5e35,0,0x461c4000);
    M32(iVar7 + 0xd8) = M32(iVar7 + 0xd8) | 0x30080;
    puVar8 = 0x218f008 + param_2 * 24;
    M32(iVar7 + 0xe0) = 0x4304e0;
    M32(iVar7 + 0x108) = puVar8;
    M8(iVar7 + 0xff) = 0x78;
    M8(iVar7 + 0xfe) = 0;
    M8(iVar7 + 0xfd) = 0;
    M8(iVar7 + 0xfc) = 0;
    uVar11 = 0x402c3958;
    uVar10 = 0x3d872b02;
    uVar5 = M32(0x0221db2c);
    goto LAB_0044b38b;
  case 0x26:
    iVar7 = f4a1c90(param_3,0,0xbfb7ced9,0x3fe147ae,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec08e;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    iVar7 = f4a1c90(param_3,0,0xc0b8ed91,0x3fe147ae,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec08d;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    iVar6 = f4a1c90(iVar7,0x3e0f5c29,0x4068f5c3,0xc0cb3333,0,0x461c4000);
    M32(iVar6 + 8) = 0xb1ec044;
    M32(iVar6 + 0x114) = M32(param_3 + 0x114);
    iVar6 = f4a1c90(iVar7,0xbe8a3d71,0x405a3d71,0xc0c147ae,0,0x461c4000);
    M32(iVar6 + 8) = 0xb1ec044;
    M32(iVar6 + 0x114) = M32(param_3 + 0x114);
    iVar6 = f4a1c90(iVar7,0x3df5c28f,0x4059999a,0xc0bf0a3d,0,0x461c4000);
    M32(iVar6 + 8) = 0xb1ec044;
    M32(iVar6 + 0x114) = M32(param_3 + 0x114);
    iVar6 = f4a1c90(iVar7,0xbe570a3d,0x405e147b,0xc0cf5c29,0,0x461c4000);
    M32(iVar6 + 8) = 0xb1ec044;
    M32(iVar6 + 0x114) = M32(param_3 + 0x114);
    iVar6 = f4a1c90(iVar7,0xbd4ccccd,0x4043d70a,0xc0c9eb85,0,0x461c4000);
    M32(iVar6 + 8) = 0xb1ec044;
    M32(iVar6 + 0x114) = M32(param_3 + 0x114);
    iVar7 = f4a1c90(iVar7,0,0xbfa66666,0x40028f5c,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec08f;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    if (param_5 != 1) {
      return;
    }
    iVar7 = f4a1c10(f4a1d80(M32(0x0221db88)),param_4,0,0xbfb7ced9,0x3fe147ae,0,0x461c4000);
    M32(iVar7 + 0xd8) = M32(iVar7 + 0xd8) | 0x30080;
    puVar8 = 0x218f008 + param_2 * 24;
    M32(iVar7 + 0xe0) = 0x4304e0;
    M32(iVar7 + 0x108) = puVar8;
    M8(iVar7 + 0xff) = 0x78;
    M8(iVar7 + 0xfe) = 0;
    M8(iVar7 + 0xfd) = 0;
    M8(iVar7 + 0xfc) = 0;
    iVar7 = f4a1c10(f4a1d80(M32(0x0221db84)),param_4,0,0xc0b8ed91,0x3fe147ae,0,0x461c4000);
    M32(iVar7 + 0xe0) = 0x4304e0;
    M32(iVar7 + 0xd8) = M32(iVar7 + 0xd8) | 0x30080;
    M32(iVar7 + 0x108) = puVar8;
    M8(iVar7 + 0xff) = 0x78;
    M8(iVar7 + 0xfe) = 0;
    M8(iVar7 + 0xfd) = 0;
    M8(iVar7 + 0xfc) = 0;
    iVar7 = f4a1c10(f4a1d80(M32(0x0221db8c)),iVar7,0,0xbfa66666,0x40028f5c,0,0x461c4000);
    uVar1 = M32(iVar7 + 0xd8);
    goto LAB_0044c47f;
  case 0x2b:
    iVar7 = f4a1c90(param_3,0,0xbfca3d71,0,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec098;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    iVar6 = f4a1c90(iVar7,0,0,0xbfc28f5c,0,0x461c4000);
    M32(iVar6 + 8) = 0xb1ec099;
    M32(iVar6 + 0x114) = M32(param_3 + 0x114);
    iVar7 = f4a1c90(iVar7,0,0xbdcccccd,0xbf4ccccd,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec097;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    iVar7 = f4a1c90(iVar7,0,0,0x3fab851f,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec049;
    goto LAB_0044c5e6;
  case 0x2c:
    iVar7 = f4a1c90(param_3,0,0xbfca3d71,0,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec06f;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    iVar6 = f4a1c90(iVar7,0,0,0xbfc28f5c,0,0x461c4000);
    M32(iVar6 + 8) = 0xb1ec070;
    M32(iVar6 + 0x114) = M32(param_3 + 0x114);
    iVar7 = f4a1c90(iVar7,0,0xbdcccccd,0xbf4ccccd,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec06e;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    iVar7 = f4a1c90(iVar7,0,0,0x3fab851f,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec04a;
    goto LAB_0044c5e6;
  case 0x2d:
    iVar7 = f4a1c90(param_3,0xbf208312,0xbf2e147b,0xc025f3b6,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec067;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    iVar7 = f4a1c90(param_3,0x3f208312,0xbf2e147b,0xc025f3b6,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec068;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    iVar7 = f4a1c90(param_3,0x3f208312,0xbf2e147b,0x40081062,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec069;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    iVar7 = f4a1c90(param_3,0xbf208312,0xbf2e147b,0x40081062,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec06a;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    iVar7 = f4a1c90(param_3,0,0xbfaa3d71,0xc0033333,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec064;
    M32(iVar7 + 0x20) = 0x3e051eb8;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    iVar6 = f4a1c90(iVar7,0,0xbe19999a,0x3edc28f6,0,0x461c4000);
    M32(iVar6 + 8) = 0xb1ec066;
    M32(iVar6 + 0x114) = M32(param_3 + 0x114);
    iVar7 = f4a1c90(iVar7,0,0xbe051eb8,0xbf000000,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec065;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    iVar6 = f4a1c90(iVar7,0xbe8f5c29,0xbe8f5c29,0x40428f5c,0,0x461c4000);
    M32(iVar6 + 8) = 0xb1ec04b;
    M32(iVar6 + 0x114) = M32(param_3 + 0x114);
    M32(iVar6 + 0x40) = 0;
    iVar6 = f4a1c90(iVar7,0xbdcccccd,0xbe8f5c29,0x40428f5c,0,0x461c4000);
    M32(iVar6 + 8) = 0xb1ec04b;
    uVar5 = M32(param_3 + 0x114);
    M32(iVar6 + 0x40) = 0x40800000;
    M32(iVar6 + 0x114) = uVar5;
    iVar6 = f4a1c90(iVar7,0x3dcccccd,0xbe8f5c29,0x40428f5c,0,0x461c4000);
    M32(iVar6 + 8) = 0xb1ec04b;
    M32(iVar6 + 0x114) = M32(param_3 + 0x114);
    M32(iVar6 + 0x40) = 0x40000000;
    iVar7 = f4a1c90(iVar7,0x3e8f5c29,0xbe8f5c29,0x40428f5c,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec04b;
    uVar5 = M32(param_3 + 0x114);
    M32(iVar7 + 0x40) = 0x3f4ccccd;
    M32(iVar7 + 0x114) = uVar5;
    return;
  case 0x2e:
    iVar7 = f4a1c90(param_3,0,0xbf7ef9db,0x3d2c0831,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec07b;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    iVar7 = f4a1c90(param_3,0,0xbf7e76c9,0x3d2c0831,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec07a;
    M32(iVar7 + 0x20) = 0x3eb851ec;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    if (param_5 != 0) {
      iVar7 = f4a1c90(iVar7,0,0,0x3fc28f5c,0,0x461c4000);
      M32(iVar7 + 8) = 0xb1ec101;
      M32(iVar7 + 0xd8) = M32(iVar7 + 0xd8) | 0x808010;
      M32(iVar7 + 0x114) = M32(param_3 + 0x114);
      return;
    }
    break;
  case 0x2f:
    iVar7 = f4a1c90(param_3,0,0xbf666666,0,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec06d;
    M32(iVar7 + 0x20) = 0x3eb851ec;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    if (param_5 == 1) {
      iVar6 = f4a1c90(iVar7,0x3e800000,0,0x3fc00000,0,0x461c4000);
      M32(iVar6 + 8) = 0xb1ec101;
      M32(iVar6 + 0xd8) = M32(iVar6 + 0xd8) | 0x808010;
      M32(iVar6 + 0x114) = M32(param_3 + 0x114);
      iVar7 = f4a1c90(iVar7,0xbe800000,0,0x3fc00000,0,0x461c4000);
      M32(iVar7 + 8) = 0xb1ec101;
      M32(iVar7 + 0xd8) = M32(iVar7 + 0xd8) | 0x808010;
      M32(iVar7 + 0x114) = M32(param_3 + 0x114);
      return;
    }
    break;
  case 0x30:
    iVar7 = f4a1c90(param_3,0,0xbfbe978d,0xbca3d70a,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec083;
    M32(iVar7 + 0x20) = 0x3f8ccccd;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    iVar6 = f4a1c90(iVar7,0,0,0x3f2b851f,0,0x461c4000);
    M32(iVar6 + 0x114) = M32(param_3 + 0x114);
    iVar7 = f4a1c90(iVar7,0,0,0x3e99999a,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec04e;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    return;
  case 0x31:
    iVar7 = f4a1c90(param_3,0x3fc00000,0xbfe8f5c3,0x3d75c28f,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec06c;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    iVar7 = f4a1c90(param_3,0,0xbfe8f5c3,0x3d75c28f,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec06b;
    M32(iVar7 + 0x20) = 0x3f0f5c29;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    if (param_5 != 1) {
      return;
    }
    iVar7 = f4a1c90(iVar7,0,0,0x400b851f,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec101;
    M32(iVar7 + 0xd8) = M32(iVar7 + 0xd8) | 0x808010;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    iVar7 = f4a1c10(f4a1d80(M32(0x0221db00)),param_4,0x3fc00000,0xbfe8f5c3,0x3d75c28f,0,0x461c4000);
    M32(iVar7 + 0xd8) = M32(iVar7 + 0xd8) | 0x30080;
    puVar8 = 0x218f008 + param_2 * 24;
    M32(iVar7 + 0xe0) = 0x4304e0;
    M32(iVar7 + 0x108) = puVar8;
    M8(iVar7 + 0xff) = 0x78;
    M8(iVar7 + 0xfe) = 0;
    M8(iVar7 + 0xfd) = 0;
    M8(iVar7 + 0xfc) = 0;
    uVar11 = 0x3d75c28f;
    uVar10 = 0xbfe8f5c3;
    uVar5 = M32(0x0221dafc);
LAB_0044b38b:
    uVar9 = 0;
LAB_0044b38e:
    iVar7 = f4a1c10(f4a1d80(uVar5),param_4,uVar9,uVar10,uVar11,0,0x461c4000);
    uVar1 = M32(iVar7 + 0xd8);
LAB_0044c47f:
    M32(iVar7 + 0xd8) = uVar1 | 0x30080;
    M32(iVar7 + 0xe0) = 0x4304e0;
    M32(iVar7 + 0x108) = puVar8;
    M8(iVar7 + 0xff) = 0x78;
    M8(iVar7 + 0xfe) = 0;
    M8(iVar7 + 0xfd) = 0;
    M8(iVar7 + 0xfc) = 0;
    return;
  case 0x32:
    M32(param_3 + 0x20) = 0x3e99999a;
    iVar7 = f4a1c90(param_3,0,0xbfa28f5c,0xbe8f5c29,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec078;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    iVar7 = f4a1c90(param_3,0,0xc00e0419,0x40333333,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec079;
    M32(iVar7 + 0x40) = 0;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    iVar6 = f4a1c90(param_3,0,0xc00e0419,0x40333333,0,0x461c4000);
    M32(iVar6 + 8) = 0xb1ec079;
    M32(iVar6 + 0x40) = 0x3fa0d97c;
    M32(iVar6 + 0x114) = M32(param_3 + 0x114);
    iVar2 = f4a1c90(param_3,0,0xc00e0419,0x40333333,0,0x461c4000);
    M32(iVar2 + 8) = 0xb1ec079;
    M32(iVar2 + 0x40) = 0x4020d97c;
    M32(iVar2 + 0x114) = M32(param_3 + 0x114);
    iVar3 = f4a1c90(param_3,0,0xc00e0419,0x40333333,0,0x461c4000);
    M32(iVar3 + 8) = 0xb1ec079;
    M32(iVar3 + 0x40) = 0x4071463a;
    M32(iVar3 + 0x114) = M32(param_3 + 0x114);
    iVar4 = f4a1c90(param_3,0,0xc00e0419,0x40333333,0,0x461c4000);
    M32(iVar4 + 8) = 0xb1ec079;
    M32(iVar4 + 0x40) = 0x40a0d97c;
    M32(iVar4 + 0x114) = M32(param_3 + 0x114);
    if (param_5 == 1) {
      iVar7 = f4a1c90(iVar7,0,0xbf11eb85,0x3e9eb852,0,0x461c4000);
      M32(iVar7 + 8) = 0xb1ec101;
      M32(iVar7 + 0xd8) = M32(iVar7 + 0xd8) | 0x808010;
      M32(iVar7 + 0x114) = M32(param_3 + 0x114);
      iVar7 = f4a1c90(iVar6,0,0xbf11eb85,0x3e9eb852,0,0x461c4000);
      M32(iVar7 + 8) = 0xb1ec101;
      M32(iVar7 + 0xd8) = M32(iVar7 + 0xd8) | 0x808010;
      M32(iVar7 + 0x114) = M32(param_3 + 0x114);
      iVar7 = f4a1c90(iVar2,0,0xbf11eb85,0x3e9eb852,0,0x461c4000);
      M32(iVar7 + 8) = 0xb1ec101;
      M32(iVar7 + 0xd8) = M32(iVar7 + 0xd8) | 0x808010;
      M32(iVar7 + 0x114) = M32(param_3 + 0x114);
      iVar7 = f4a1c90(iVar3,0,0xbf11eb85,0x3e9eb852,0,0x461c4000);
      M32(iVar7 + 8) = 0xb1ec101;
      M32(iVar7 + 0xd8) = M32(iVar7 + 0xd8) | 0x808010;
      M32(iVar7 + 0x114) = M32(param_3 + 0x114);
      iVar7 = f4a1c90(iVar4,0,0xbf11eb85,0x3e9eb852,0,0x461c4000);
      M32(iVar7 + 8) = 0xb1ec101;
      M32(iVar7 + 0xd8) = M32(iVar7 + 0xd8) | 0x808010;
      M32(iVar7 + 0x114) = M32(param_3 + 0x114);
      M32(param_4 + 0x20) = 0x3e99999a;
      iVar7 = f4a1c10(f4a1d80(M32(0x0221db30)),param_4,0,0xbfa28f5c,0xbe8f5c29,0,0x461c4000);
      puVar8 = 0x218f008 + param_2 * 24;
      M32(iVar7 + 0xd8) = M32(iVar7 + 0xd8) | 0x30080;
      M32(iVar7 + 0xe0) = 0x4304e0;
      M32(iVar7 + 0x108) = puVar8;
      M8(iVar7 + 0xff) = 0x78;
      M8(iVar7 + 0xfe) = 0;
      M8(iVar7 + 0xfd) = 0;
      M8(iVar7 + 0xfc) = 0;
      iVar7 = f4a1c10(f4a1d80(M32(0x0221db34)),param_4,0,0xc00e0419,0x40333333,0,0x461c4000);
      M32(iVar7 + 0xe0) = 0x4304e0;
      M32(iVar7 + 0xd8) = M32(iVar7 + 0xd8) | 0x30080;
      M32(iVar7 + 0x108) = puVar8;
      M8(iVar7 + 0xff) = 0x78;
      M8(iVar7 + 0xfe) = 0;
      M8(iVar7 + 0xfd) = 0;
      M8(iVar7 + 0xfc) = 0;
      M32(iVar7 + 0x40) = 0;
      iVar7 = f4a1c10(f4a1d80(M32(0x0221db34)),param_4,0,0xc00e0419,0x40333333,0,0x461c4000);
      M32(iVar7 + 0xe0) = 0x4304e0;
      M32(iVar7 + 0xd8) = M32(iVar7 + 0xd8) | 0x30080;
      M32(iVar7 + 0x108) = puVar8;
      M8(iVar7 + 0xff) = 0x78;
      M8(iVar7 + 0xfe) = 0;
      M8(iVar7 + 0xfd) = 0;
      M8(iVar7 + 0xfc) = 0;
      M32(iVar7 + 0x40) = 0x3fa0d97c;
      iVar7 = f4a1c10(f4a1d80(M32(0x0221db34)),param_4,0,0xc00e0419,0x40333333,0,0x461c4000);
      M32(iVar7 + 0xd8) = M32(iVar7 + 0xd8) | 0x30080;
      M32(iVar7 + 0xe0) = 0x4304e0;
      M32(iVar7 + 0x108) = puVar8;
      M8(iVar7 + 0xff) = 0x78;
      M8(iVar7 + 0xfe) = 0;
      M8(iVar7 + 0xfd) = 0;
      M8(iVar7 + 0xfc) = 0;
      M32(iVar7 + 0x40) = 0x4020d97c;
      iVar7 = f4a1c10(f4a1d80(M32(0x0221db34)),param_4,0,0xc00e0419,0x40333333,0,0x461c4000);
      M32(iVar7 + 0xe0) = 0x4304e0;
      M32(iVar7 + 0xd8) = M32(iVar7 + 0xd8) | 0x30080;
      M32(iVar7 + 0x108) = puVar8;
      M8(iVar7 + 0xff) = 0x78;
      M8(iVar7 + 0xfe) = 0;
      M8(iVar7 + 0xfd) = 0;
      M8(iVar7 + 0xfc) = 0;
      M32(iVar7 + 0x40) = 0x4071463a;
      iVar7 = f4a1c10(f4a1d80(M32(0x0221db34)),param_4,0,0xc00e0419,0x40333333,0,0x461c4000);
      M32(iVar7 + 0x108) = puVar8;
      M32(iVar7 + 0xe0) = 0x4304e0;
      M8(iVar7 + 0xfe) = 0;
      M8(iVar7 + 0xfd) = 0;
      M8(iVar7 + 0xfc) = 0;
      M32(iVar7 + 0xd8) = M32(iVar7 + 0xd8) | 0x30080;
      M8(iVar7 + 0xff) = 0x78;
      M32(iVar7 + 0x40) = 0x40a0d97c;
      return;
    }
    break;
  case 0x33:
    iVar7 = f4a1c90(param_3,0,0xbf9f3b64,0,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec081;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    iVar7 = f4a1c90(param_3,0,0xbf9f3b64,0,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec082;
    M32(iVar7 + 0x20) = 0x3f8ccccd;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    iVar6 = f4a1c90(iVar7,0,0,0x3f8ccccd,0,0x461c4000);
    M32(iVar6 + 0x114) = M32(param_3 + 0x114);
    iVar7 = f4a1c90(iVar7,0,0,0x3e99999a,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec051;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    return;
  case 0x34:
    iVar7 = f4a1c90(param_3,0x3fc00000,0xc08e8f5c,0xc0e4a3d7,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec092;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    iVar7 = f4a1c90(param_3,0xbfc00000,0xc08e8f5c,0xc0e4a3d7,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec093;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    iVar7 = f4a1c90(param_3,0,0xc03be282,0xc0e44189,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec094;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    iVar7 = f4a1c90(param_3,0,0xc0c66666,0xc0e4dd2f,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec095;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    iVar7 = f4a1c90(param_3,0,0xc08b851f,0xbf9f5c29,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec096;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    iVar7 = f4a1c90(param_3,0x3fb9999a,0xbee3d70a,0xbf47ae14,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec090;
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
    iVar7 = f4a1c90(param_3,0xbfb9999a,0xbee3d70a,0xbf47ae14,0,0x461c4000);
    M32(iVar7 + 8) = 0xb1ec091;
LAB_0044c5e6:
    M32(iVar7 + 0x114) = M32(param_3 + 0x114);
  }
  return;
}

/* 0x44c650  Ghidra FUN_0044c650  reference: functions/0x44c650.c */
uint32_t f44c650(int32_t param_1, int32_t param_2) {
    uint32_t b = (uint32_t)param_1 * 0x390 + (uint32_t)param_2;
    uint32_t iv = M32(0x221fd40 + 4 * b);
    if (iv == 0) {
        return 1;
    }
    if (M32(iv + 0x18) != 0) {
        f49ec50(M32(iv + 0x18));
    }
    f4a2250(iv);
    f4a2130(iv);
    M32(0x221fd40 + 4 * b) = 0;
    if (M32(0x221fda8 + 4 * b) != 0) {
        f4a8f70(M32(0x221fda8 + 4 * b));
        M32(0x221fda8 + 4 * b) = 0;
    }
    iv = M32(0x221fd74 + 4 * b);
    if (iv != 0) {
        if (M32(iv + 0x18) != 0) {
            f49ec50(M32(iv + 0x18));
        }
        f4a2250(iv);
        f4a2130(iv);
        M32(0x221fd74 + 4 * b) = 0;
    }
    return 0;
}

/* 0x44c710  Ghidra FUN_0044c710  reference: functions/0x44c710.c */
void f44c710(uint32_t param_1) {
    if (M32(0x221eb50 + 4 * param_1) != 0) {
        M32(0x51a80c) = param_1;
        uint32_t iv = f4a1c90(M32(0x2192014), 0, 0, 0, 0, 0x461c4000);
        M32(iv + 8) = param_1 | 0xb1ec000;
        M32(iv + 0xd8) = (M32(iv + 0xd8) & 0xfffffffb) | 3;
        f44a2a0(param_1, (int32_t)M32(0x2378c6c), (int32_t)iv, 0, 0);
        uint32_t idx = param_1 + (uint32_t)M8(0x2191e74) * 0x22;
        M32(iv + 0xc0) = M32(0x51d8c0 + idx * 0x10);
        M32(iv + 0xc4) = M32(0x51d8c4 + idx * 0x10);
        M32(iv + 200) = M32(0x51d8c8 + idx * 0x10);
        M32(iv + 0x20) = M32(0x51d8cc + idx * 0x10);
    }
}

/* 0x44c7f0  Ghidra FUN_0044c7f0  reference: functions/0x44c7f0.c */
void f44c7f0(uint32_t param_1) {
    if (M32(0x221eb50 + 4 * param_1) != 0) {
        M32(0x51a80c) = param_1;
        uint32_t iv = f4a1c90(M32(0x2192014), 0, 0, 0, 0, 0x461c4000);
        M32(iv + 8) = param_1 | 0xb1ec000;
        M32(iv + 0xd8) = (M32(iv + 0xd8) & 0xfffffffb) | 3;
        f44af70(param_1, (int32_t)M32(0x2378c6c), (int32_t)iv, 0, 0);
        if (param_1 != 0x11) {
            int32_t idx = (int32_t)M8(0x2191e74) * 0x15 - 0x22 + (int32_t)param_1;
            M32(iv + 0xc0) = M32((uint32_t)(0x51e580 + idx * 0x10));
            M32(iv + 0xc4) = M32((uint32_t)(0x51e584 + idx * 0x10));
            M32(iv + 200) = M32((uint32_t)(0x51e588 + idx * 0x10));
            M32(iv + 0x20) = M32((uint32_t)(0x51e58c + idx * 0x10));
            return;
        }
        uint32_t idx = (uint32_t)M8(0x2191e74) * 0x150;
        M32(iv + 0xc0) = M32(0x51e6c0 + idx);
        M32(iv + 0xc4) = M32(0x51e6c4 + idx);
        M32(iv + 200) = M32(0x51e6c8 + idx);
        M32(iv + 0x20) = M32(0x51e6cc + idx);
    }
}

/* 0x44c970  Ghidra FUN_0044c970  reference: functions/0x44c970.c */
void f44c970(int32_t param_1) {
    M32(0x51a80c) = (uint32_t)param_1;
    if (param_1 == 0) {
        uint32_t iv3 = f4a1c90(M32(0x2192014), 0, 0, 0, 0, 0x461c4000);
        M32(iv3 + 8) = 0xb1ec10f;
        M32(iv3 + 0xd8) = (M32(iv3 + 0xd8) & 0xfffffffb) | 3;
        uint32_t idx = (uint32_t)M8(0x2191e74) * 0x20;
        M32(iv3 + 0xc0) = M32(0x51ed60 + idx);
        M32(iv3 + 0xc4) = M32(0x51ed64 + idx);
        M32(iv3 + 200) = M32(0x51ed68 + idx);
        M32(iv3 + 0x20) = M32(0x51ed6c + idx);
        return;
    }
    uint32_t iv1 = f4a1c90(M32(0x2192014), 0, 0, 0, 0, 0x461c4000);
    M32(iv1 + 8) = 0xb1ec10f;
    M32(iv1 + 0xd8) = (M32(iv1 + 0xd8) & 0xfffffffb) | 3;
    uint32_t idx = (uint32_t)M8(0x2191e74) * 0x20;
    M32(iv1 + 0xc0) = M32(0x51ed70 + idx);
    M32(iv1 + 0xc4) = M32(0x51ed74 + idx);
    M32(iv1 + 200) = M32(0x51ed78 + idx);
    M32(iv1 + 0x20) = M32(0x51ed7c + idx);
    uint32_t iv3 = M32(0x51ec68 + (uint32_t)param_1 * 4);
    uint32_t iv2 = f4a1c90(iv1, 0, 0, 0, 0, 0x461c4000);
    M32(iv2 + 8) = (iv3 + 0x110u) | 0xb1ec000;
    M32(iv2 + 0xd8) = (M32(iv2 + 0xd8) & 0xfffffffb) | 3;
    iv3 = f4a1c90(iv1, 0, 0, 0, 0, 0x461c4000);
    M32(iv3 + 8) = 0xb1ec10c;
    M32(iv3 + 0xd8) = (M32(iv3 + 0xd8) & 0xfffffffb) | 3;
    iv3 = f4a1c90(iv1, 0, 0, 0, 0, 0x461c4000);
    M32(iv3 + 8) = 0xb1ec10d;
    M32(iv3 + 0xd8) = (M32(iv3 + 0xd8) & 0xfffffffb) | 3;
    iv3 = f4a1c90(iv1, 0, 0, 0, 0, 0x461c4000);
    M32(iv3 + 8) = 0xb1ec10e;
    M32(iv3 + 0xd8) = (M32(iv3 + 0xd8) & 0xfffffffb) | 3;
}

/* 0x44cb60  Ghidra FUN_0044cb60  reference: functions/0x44cb60.c */
void f44cb60(int32_t param_1) {
    M32(0x51a80c) = (uint32_t)param_1;
    uint32_t mode = M32((uint32_t)(0x51eba4 + param_1 * 8));
    uint32_t uVar1 = M32((uint32_t)(0x51eba0 + param_1 * 8));
    uint32_t idx = (uint32_t)(param_1 - 0x5a) + (uint32_t)M8(0x2191e74) * 0x14;
    if (mode == 0) {
        if (M32(0x221eb50 + 4 * uVar1) != 0) {
            uint32_t iv2 = f4a1c90(M32(0x2192014), 0, 0, 0, 0, 0x461c4000);
            M32(iv2 + 8) = uVar1 | 0xb1ec000;
            M32(iv2 + 0xd8) = (M32(iv2 + 0xd8) & 0xfffffffb) | 3;
            f44a2a0(uVar1, (int32_t)M32(0x2378c6c), (int32_t)iv2, 0, 0);
            M32(iv2 + 0xc0) = M32(0x51ef10 + idx * 0x10);
            M32(iv2 + 0xc4) = M32(0x51ef14 + idx * 0x10);
            M32(iv2 + 200) = M32(0x51ef18 + idx * 0x10);
            M32(iv2 + 0x20) = M32(0x51ef1c + idx * 0x10);
        }
    } else if (mode == 1) {
        if (M32(0x221eb50 + 4 * uVar1) != 0) {
            uint32_t iv2 = f4a1c90(M32(0x2192014), 0, 0, 0, 0, 0x461c4000);
            M32(iv2 + 8) = uVar1 | 0xb1ec000;
            M32(iv2 + 0xd8) = (M32(iv2 + 0xd8) & 0xfffffffb) | 3;
            f44af70(uVar1, (int32_t)M32(0x2378c6c), (int32_t)iv2, 0, 0);
            M32(iv2 + 0xc0) = M32(0x51ef10 + idx * 0x10);
            M32(iv2 + 0xc4) = M32(0x51ef14 + idx * 0x10);
            M32(iv2 + 200) = M32(0x51ef18 + idx * 0x10);
            M32(iv2 + 0x20) = M32(0x51ef1c + idx * 0x10);
        }
    } else if (mode == 2) {
        uint32_t iv2 = f4a1c90(M32(0x2192014), 0, 0, 0, 0, 0x461c4000);
        M32(iv2 + 8) = uVar1 | 0xb1ec000;
        M32(iv2 + 0xd8) = (M32(iv2 + 0xd8) & 0xfffffffb) | 3;
        M32(iv2 + 0xc0) = M32(0x51ef10 + idx * 0x10);
        M32(iv2 + 0xc4) = M32(0x51ef14 + idx * 0x10);
        M32(iv2 + 200) = M32(0x51ef18 + idx * 0x10);
        M32(iv2 + 0x20) = M32(0x51ef1c + idx * 0x10);
    }
}

/* 0x44cdd0  Ghidra FUN_0044cdd0  reference: functions/0x44cdd0.c */
void f44cdd0(uint32_t param_1) {
    M32(0x51a80c) = param_1;
    uint32_t iv = f4a1c90(M32(0x2192014), 0, 0, 0, 0, 0x461c4000);
    M32(iv + 8) = 0xb1ec035;
    M32(iv + 0xd8) = (M32(iv + 0xd8) & 0xfffffffb) | 3;
    uint32_t idx = (uint32_t)M8(0x2191e74) * 0x10;
    M32(iv + 0xc0) = M32(0x51f690 + idx);
    M32(iv + 0xc4) = M32(0x51f694 + idx);
    M32(iv + 200) = M32(0x51f698 + idx);
    M32(iv + 0x20) = M32(0x51f69c + idx);
}

/* 0x44ce60  Ghidra FUN_0044ce60  reference: functions/0x44ce60.c */
void f44ce60(void) {
    f4a1d70(2, 0xff000000, 0);
    f4a1e00(M32(0x2192014));
    f4a2510(0, 0, 0x280, 0x1e0, M32(0x51a830), M32(0x51a82c));
    f4a1d10();
    f4a1ee0(0);
    f4a1f60();
    f4a2580(1);
    f4a2590(M32(0x51a824), M32(0x51a824), 0x3f800000);
    f4a2570(0);
    f4a23b0(0xffffffff);
    f4a22e0(1);
    f4a24f0(0xffffffff);
    M32(0x21e714c) = M32(0x2378c6c);
    f431610(M32(M32(0x2192014) + 0x18));
    f4a2590(M32(0x51a824), M32(0x51a824), 0x3f800000);
    f4a2510(0, 0, M32(0x51a634), M32(0x51a638), M32(0x51a830), M32(0x51a82c));
}

/* 0x44cf40  Ghidra FUN_0044cf40  reference: functions/0x44cf40.c
   Builds the 32-node list (node n: a = n-1, b = n+1, handle 0), head 31, sentinels 0xff. */
void f44cf40(void) {
    for (int32_t i = 1; i <= 32; i++) {
        NB(i - 1) = (uint32_t)i;
        NA(i - 1) = (uint32_t)(i - 2);
        NH(i - 1) = 0;
    }
    M32(0x51a810) = 0x1f;
    NA(0) = 0xff;
    NB(31) = 0xff;   /* _DAT_00561478 is field b of node 31 */
    M32(0x51a814) = 0xff;
}

/* 0x44cf90  Ghidra FUN_0044cf90  reference: functions/0x44cf90.c */
void f44cf90(void) {
    for (uint32_t n = 0; n < 32; n++) {
        if (NH(n) != 0) {
            f4a2130(NH(n));
            NH(n) = 0;
        }
    }
}

/* 0x44cfc0  Ghidra FUN_0044cfc0  reference: functions/0x44cfc0.c
   The Ghidra prototype is void; the caller reads the new list head left in M32(0x51a810). */
void f44cfc0(void) {
    if (M32(0x51a810) == 0xff) {
        return;
    }
    M32(0x51a810) = NA(M32(0x51a810));
}

/* 0x44cfe0  Ghidra FUN_0044cfe0  reference: functions/0x44cfe0.c */
void f44cfe0(int32_t param_1) {
    uint32_t iVar1 = M32(0x51a814);
    int bVar2 = (iVar1 == 0xff);
    M32(0x51a814) = (uint32_t)param_1;
    if (bVar2) {
        NB(param_1) = 0xff;
        NA(param_1) = 0xff;
        return;
    }
    NA(iVar1) = (uint32_t)param_1;
    NB(param_1) = iVar1;
    NA(param_1) = 0xff;
}

/* 0x44d030  Ghidra FUN_0044d030  reference: functions/0x44d030.c */
void f44d030(int32_t param_1) {
    if (NA(param_1) == 0xff) {
        M32(0x51a814) = NB(param_1);
    } else {
        NB(NA(param_1)) = NB(param_1);
    }
    if (NB(param_1) != 0xff) {
        NA(NB(param_1)) = NA(param_1);
    }
    uint32_t old = M32(0x51a810);
    M32(0x51a810) = (uint32_t)param_1;
    NA(param_1) = old;
}

/* 0x44d0c0  Ghidra FUN_0044d0c0  reference: functions/0x44d0c0.c */
uint32_t f44d0c0(int32_t param_1, int32_t param_2, int32_t param_3, int32_t param_4) {
    if (M32(0x21d6118) > 0xfff) {
        return 0xffffffff;
    }
    uint32_t n = M32(0x21d6118);
    if (n == 0) {
        M32(M32(0x2192060) + 0xd8) &= 0xffffffef;
        M32(M32(0x2192060) + 0x140) = 0x2192118;
    } else {
        M32(0x21920d8 + 0x44 * n) = 0x2192118 + 0x44 * n;
    }
    uint32_t iv = 0x44 * n;
    M32(0x219211c + iv) = 0;
    MF(0x2192120 + 0x44 * n) = (float)param_1 * 0.01953125f;
    MF(0x2192128 + 0x44 * n) = (float)param_3 * 0.01953125f;
    if (param_4 == 0) {
        MF(0x2192124 + iv) = (float)(param_2 - 0x100) * 0.01953125f + 0.1f;
        M32(0x219212c + iv) = 0x40200000;
        M32(0x2192130 + iv) = 0x40a00000;
    } else if (param_4 == 1) {
        MF(0x2192124 + iv) = (float)(param_2 - 300) * 0.01953125f + 0.1f;
        M32(0x219212c + iv) = 0x403b8000;
        M32(0x2192130 + iv) = 0x40bb8000;
    } else if (param_4 == 2) {
        MF(0x2192124 + iv) = (float)(param_2 - 200) * 0.01953125f + 0.1f;
        M32(0x219212c + iv) = 0x3ffa0000;
        M32(0x2192130 + iv) = 0x407a0000;
    }
    M32(0x2192134 + 0x44 * n) = 0xffffffff;
    M32(0x2192138 + 0x44 * n) = (uint32_t)param_4;
    M32(0x21d6118) = n + 1;
    /* a pointer into the 0x2177b70 table, element size 4 (see notes) */
    int32_t key = (int32_t)((((uint32_t)param_3 + 0x8000u) & 0xfffffc07u) | (uint32_t)((param_1 + 0x8000) >> 7));
    M32(0x218aeec + 4 * (n + 1)) = (uint32_t)(0x2177b70 + 4 * (key >> 3));
    return 0;
}
