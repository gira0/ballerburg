/* P9.23: C reconstruction of Ballerburg.exe 0x4a2340-0x4a3b20 (40 procedures). PRIVATE until the PR:
 * game-derived; the module is committed under decomp/P9.23/ (decision by Simon, 2026-12-27).
 * Source of each body: the x87 instructions of the EXE (objdump -d -M intel), checked against the Ghidra
 * output (extracted_out/decomp/functions/<addr>.c) and notes/P1.18h-explain-4a0000-4a7fff.md.
 *
 * Conventions (docs/decompile-c.md):
 *   - Memory is the flat arena: the original address is the offset. MF/M32 read and write the globals.
 *   - The FPU runs at 53-bit precision (Windows default, control word 0x27f, checked by the CRT). Every
 *     intermediate is a double; only the values stored to memory as float are rounded to float.
 *   - Library procedures of the CRT (asin, acos below) are written here as static helpers with the exact
 *     formula of the CRT code; the MFC/CRT calls outside this module are declared lib_* (not compiled here).
 *   - Renderer calls are tail jumps through the function-pointer table at 0x222b2xx..0x222b35c; they go
 *     through bridge_jmp_slot(), which traps until the renderer (d3d_Dll.dll) is wired (P2.4h).
 *   - No original bug is in this module (docs/original-bugs.md has no row for 0x4a2340-0x4a3b20).
 */
#include <math.h>
#include <stdint.h>
#include <stdbool.h>
#include "arena.h"
#include "protos.h"

/* ---- other code, outside this module ---- */
/* Jump through the function pointer stored at `slot` (the renderer table). The arguments and the
 * return value are passed on unchanged (the thunk is a tail jump). Traps until it is wired. */
void bridge_jmp_slot(uint32_t slot);
/* 0x4d2e72: CString::operator= (thiscall: the object in ECX, the LPCSTR on the stack). */
void lib_4d2e72(uint32_t self, uint32_t psz);
/* 0x4b7f5b: atexit. */
void lib_4b7f5b(uint32_t fn);

/* ---- constants (EXE data, read from the image) ---- */
static float f32_from_bits(uint32_t b) { union { uint32_t u; float f; } v; v.u = b; return v.f; }
#define K_SCALE   f32_from_bits(0x3f7ffffeu)   /* 0x4ee198: 0.99999988f, keeps asin's argument inside [-1, 1] */
#define PI_F      ((double)f32_from_bits(0x40490fdbu))   /* 0x4edd00: pi as float (3.1415927) */
#define TWO_PI_F  ((double)f32_from_bits(0x40c90fdbu))   /* 0x4edad0: 2*pi as float (6.2831855) */
#define EPS       1e-7                          /* 0x4ee1a0 / 0x4ee1a8: near-zero limit of the angle code */

/* 0x4b9ea0: asin(x) as the CRT computes it: atan2(x, sqrt((1+x)(1-x))). */
static double crt_asin(double x) {
    return atan2(x, sqrt((1.0 + x) * (1.0 - x)));
}
/* 0x4b9560: acos(x) as the CRT computes it: atan2(sqrt((1+x)(1-x)), x). The out-of-range path
 * (|x| > 1, CRT error code) is not traced; the callers keep |x| <= 1. */
static double crt_acos(double x) {
    return atan2(sqrt((1.0 + x) * (1.0 - x)), x);
}

/* The scale of the rotation helpers: (float)(K / rr) when |rr| > 1e-7 (the code also takes NaN this way),
 * else 0. rr is the signed length (pair_b passes -r). */
static float rot_scale(double rr) {
    if (!(fabs(rr) <= EPS)) {
        return (float)((1.0 / rr) * (double)K_SCALE);
    }
    return 0.0f;
}

/* ---- renderer thunks: 30 procedures, one tail jump each (0x4a2340..0x4a2730) ---- */
/* 0x4a2340  sgl_SetClipRect: jump through 0x222b35c (renderer table entry, P2.4h). */
void f4a2340(void) {
    bridge_jmp_slot(0x222b35cu);
}

/* 0x4a23b0  sgl_SetConstantColor: jump through 0x222b330 (renderer table entry, P2.4h). */
void f4a23b0(void) {
    bridge_jmp_slot(0x222b330u);
}

/* 0x4a23c0  sgl_GetConstantColor: jump through 0x222b32c (renderer table entry, P2.4h). */
void f4a23c0(void) {
    bridge_jmp_slot(0x222b32cu);
}

/* 0x4a23d0  sgl_SetConstantZVal: jump through 0x222b328 (renderer table entry, P2.4h). */
void f4a23d0(void) {
    bridge_jmp_slot(0x222b328u);
}

/* 0x4a23e0  sgl_SetFogColor: jump through 0x222b318 (renderer table entry, P2.4h). */
void f4a23e0(void) {
    bridge_jmp_slot(0x222b318u);
}

/* 0x4a2410  sgl_SetFogLinear: jump through 0x222b30c (renderer table entry, P2.4h). */
void f4a2410(void) {
    bridge_jmp_slot(0x222b30cu);
}

/* 0x4a2430  sgl_SetFont: jump through 0x222b324 (renderer table entry, P2.4h). */
void f4a2430(void) {
    bridge_jmp_slot(0x222b324u);
}

/* 0x4a2440  sgl_GetCharInfo: jump through 0x222b320 (renderer table entry, P2.4h). */
void f4a2440(void) {
    bridge_jmp_slot(0x222b320u);
}

/* 0x4a2450  sgl_SetCharInfo: jump through 0x222b31c (renderer table entry, P2.4h). */
void f4a2450(void) {
    bridge_jmp_slot(0x222b31cu);
}

/* 0x4a2480  sgl_SetLightColor: jump through 0x222b304 (renderer table entry, P2.4h). */
void f4a2480(void) {
    bridge_jmp_slot(0x222b304u);
}

/* 0x4a2490  sgl_SetLightColorAmbient: jump through 0x222b300 (renderer table entry, P2.4h). */
void f4a2490(void) {
    bridge_jmp_slot(0x222b300u);
}

/* 0x4a24a0  sgl_SetLightDirection: jump through 0x222b2fc (renderer table entry, P2.4h). */
void f4a24a0(void) {
    bridge_jmp_slot(0x222b2fcu);
}

/* 0x4a24f0  sgl_SetRenderDest: jump through 0x222b2f0 (renderer table entry, P2.4h). */
void f4a24f0(void) {
    bridge_jmp_slot(0x222b2f0u);
}

/* 0x4a2500  sgl_SetRenderSource: jump through 0x222b2ec (renderer table entry, P2.4h). */
void f4a2500(void) {
    bridge_jmp_slot(0x222b2ecu);
}

/* 0x4a2510  sgl_SetScreenDimensions: jump through 0x222b2e8 (renderer table entry, P2.4h). */
void f4a2510(void) {
    bridge_jmp_slot(0x222b2e8u);
}

/* 0x4a2540  sgl_SetSortScaleValue: jump through 0x222b2e0 (renderer table entry, P2.4h). */
void f4a2540(void) {
    bridge_jmp_slot(0x222b2e0u);
}

/* 0x4a2550  sgl_SetTextMode: jump through 0x222b2dc (renderer table entry, P2.4h). */
void f4a2550(void) {
    bridge_jmp_slot(0x222b2dcu);
}

/* 0x4a2560  sgl_SetYAxis: jump through 0x222b2d4 (renderer table entry, P2.4h). */
void f4a2560(void) {
    bridge_jmp_slot(0x222b2d4u);
}

/* 0x4a2570  sgl_SetZBufferMode: jump through 0x222b2d8 (renderer table entry, P2.4h). */
void f4a2570(void) {
    bridge_jmp_slot(0x222b2d8u);
}

/* 0x4a2580  sgl_SetZWrite: jump through 0x222b2d0 (renderer table entry, P2.4h). */
void f4a2580(void) {
    bridge_jmp_slot(0x222b2d0u);
}

/* 0x4a2590  sgl_SetZoomFactor: jump through 0x222b2cc (renderer table entry, P2.4h). */
void f4a2590(void) {
    bridge_jmp_slot(0x222b2ccu);
}

/* 0x4a25c0  sgl_StretchBitmapRect: jump through 0x222b2c4 (renderer table entry, P2.4h). */
void f4a25c0(void) {
    bridge_jmp_slot(0x222b2c4u);
}

/* 0x4a25d0  sgl_StrLen: jump through 0x222b2c0 (renderer table entry, P2.4h). */
void f4a25d0(void) {
    bridge_jmp_slot(0x222b2c0u);
}

/* 0x4a2620  sgl_Wait: jump through 0x222b2ac (renderer table entry, P2.4h). */
void f4a2620(void) {
    bridge_jmp_slot(0x222b2acu);
}

/* 0x4a2640  sgl_LockTexture: jump through 0x222b2a0 (renderer table entry, P2.4h). */
void f4a2640(void) {
    bridge_jmp_slot(0x222b2a0u);
}

/* 0x4a2650  sgl_UnlockTexture: jump through 0x222b2a8 (renderer table entry, P2.4h). */
void f4a2650(void) {
    bridge_jmp_slot(0x222b2a8u);
}

/* 0x4a2660  sgl_GetTextureInfo: jump through 0x222b29c (renderer table entry, P2.4h). */
void f4a2660(void) {
    bridge_jmp_slot(0x222b29cu);
}

/* 0x4a2680  sgl_GetState: jump through 0x222b294 (renderer table entry, P2.4h). */
void f4a2680(void) {
    bridge_jmp_slot(0x222b294u);
}

/* 0x4a2720  sgl_BeginScene: jump through 0x222b26c (renderer table entry, P2.4h). */
void f4a2720(void) {
    bridge_jmp_slot(0x222b26cu);
}

/* 0x4a2730  sgl_EndScene: jump through 0x222b268 (renderer table entry, P2.4h). */
void f4a2730(void) {
    bridge_jmp_slot(0x222b268u);
}

/* ---- matrix and vector helpers ---- */

/* 0x4a27c0 vector_by_object_matrix: (x, y, z) := M^T (x, y, z), M = the 3x3 matrix at object +0x80..+0xa8
 * (rows 16 bytes apart). Each sum is z-term, y-term, x-term, in double, then stored as float. */
void f4a27c0(int32_t param_1, uint32_t param_2, uint32_t param_3, uint32_t param_4) {
    uint32_t obj = (uint32_t)param_1;
    double x = (double)MF(param_2), y = (double)MF(param_3), z = (double)MF(param_4);
    double m80 = (double)MF(obj + 0x80u), m84 = (double)MF(obj + 0x84u), m88 = (double)MF(obj + 0x88u);
    double m90 = (double)MF(obj + 0x90u), m94 = (double)MF(obj + 0x94u), m98 = (double)MF(obj + 0x98u);
    double ma0 = (double)MF(obj + 0xa0u), ma4 = (double)MF(obj + 0xa4u), ma8 = (double)MF(obj + 0xa8u);
    double nx = (z * ma0 + y * m90) + x * m80;
    double ny = (z * ma4 + y * m94) + x * m84;
    double nz = (z * ma8 + y * m98) + x * m88;
    MF(param_2) = (float)nx;
    MF(param_3) = (float)ny;
    MF(param_4) = (float)nz;
}

/* 0x4a2840 object_matrix_read: copies the 9 dwords of the object's matrix (+0x80, +0x84, +0x88, +0x90, ...,
 * +0xa8) to dst[0..8]. */
void f4a2840(uint32_t param_1, int32_t param_2) {
    uint32_t dst = param_1;
    uint32_t obj = (uint32_t)param_2;
    static const uint32_t src[9] = {0x80, 0x84, 0x88, 0x90, 0x94, 0x98, 0xa0, 0xa4, 0xa8};
    for (uint32_t i = 0; i < 9; i++) {
        M32(dst + 4u * i) = M32(obj + src[i]);
    }
}

/* 0x4a2fb0 vector_by_matrix: (x, y, z) := (z-term, y-term, x-term) rows of the 3x3 matrix m (row-major,
 * 9 floats at param_4). Row r: (z*m[3r+2] + y*m[3r+1]) + x*m[3r]. */
void f4a2fb0(uint32_t param_1, uint32_t param_2, uint32_t param_3, uint32_t param_4) {
    double x = (double)MF(param_1), y = (double)MF(param_2), z = (double)MF(param_3);
    double m[9];
    for (uint32_t i = 0; i < 9; i++) {
        m[i] = (double)MF(param_4 + 4u * i);
    }
    double nx = (z * m[2] + y * m[1]) + x * m[0];
    double ny = (z * m[5] + y * m[4]) + x * m[3];
    double nz = (z * m[8] + y * m[7]) + x * m[6];
    MF(param_1) = (float)nx;
    MF(param_2) = (float)ny;
    MF(param_3) = (float)nz;
}

/* ---- rotations of a 2D pair (x, y) by an angle from its own asin ---- */

/* 0x4a30d0 rotate_pair_a: (x, y) = (param_2, param_3). angle = asin(K * y / r), with pi - angle when
 * x < 0; then (x, y) := (c*x - s*y, x*s + y*c) with c = cos(-angle), s = sin(-angle). */
void f4a30d0(uint32_t param_1, uint32_t param_2, uint32_t param_3) {
    (void)param_1;
    double x = (double)MF(param_2), y = (double)MF(param_3);
    double r = sqrt(y * y + x * x);
    double arg = (double)rot_scale(r) * y;
    double a = crt_asin(arg);
    if (x < 0.0) {
        a = PI_F - a;
    }
    double c = cos(-a), s = sin(-a);
    MF(param_2) = (float)(c * x - s * y);
    MF(param_3) = (float)(x * s + y * c);
}

/* 0x4a3180 rotate_pair_b: (x, y) = (*param_1, *param_3); the scale uses -r and the argument is s*x,
 * the angle is -asin(s*x), with pi - angle when y < 0. Then x := c*x + s*y, y := c*y - s*x. */
void f4a3180(uint32_t param_1, uint32_t param_2, uint32_t param_3) {
    (void)param_2;
    double x = (double)MF(param_1), y = (double)MF(param_3);
    double r = sqrt(y * y + x * x);
    double arg = (double)rot_scale(-r) * x;
    double a = -crt_asin(arg);
    if (y < 0.0) {
        a = PI_F - a;
    }
    double c = cos(-a), s = sin(-a);
    MF(param_1) = (float)(c * x + s * y);
    MF(param_3) = (float)(c * y - s * x);
}

/* 0x4a3230 rotate_pair_c: (x, y) = (*param_1, *param_2); arg = K*x/r, angle = -asin(arg) with pi - angle when
 * y < 0. Then x := c*x - s*y, y := s*x + c*y. */
void f4a3230(uint32_t param_1, uint32_t param_2) {
    double x = (double)MF(param_1), y = (double)MF(param_2);
    double r = sqrt(y * y + x * x);
    double arg = (double)rot_scale(r) * x;
    double a = -crt_asin(arg);
    if (y < 0.0) {
        a = PI_F - a;
    }
    double c = cos(-a), s = sin(-a);
    MF(param_1) = (float)(c * x - s * y);
    MF(param_2) = (float)(s * x + c * y);
}

/* ---- three angles of a matrix ---- */

/* 0x4a3500 and 0x4a3800 (same text, the jump targets differ by 0x300).
 * The matrix is copied to 9 doubles M[k] = P[map[k]] (the stack copy of the EXE, row-major of the transpose):
 * M = {P0, P3, P6, P1, P4, P7, P2, P5, P8}. Three angles are taken one at a time, each as the acos of a
 * cosine with a sign rule, and the matrix is rotated back by it:
 *   angle 1 (param_4): cos = M0/r, r = |(M0, M1)|, 2*pi - angle when M1 < 0; rotate pairs (0,1),(3,4),(6,7).
 *   angle 2 (param_3): if |M6| or |M8| > 1e-7: cos = M8/r, r = |(M6, M8)|, 2*pi - angle when M6 < 0;
 *                      else cos = M0/r, r = |(M0, M2)|, 2*pi - angle when M2 > 0.
 *                      rotate pairs (0,2),(3,5),(6,8) with c*b - s*a forms (see the loop).
 *   angle 3 (param_2): if |M7| or |M8| > 1e-7: cos = M8/r, r = |(M7, M8)|, 2*pi - angle when M7 > 0;
 *                      else cos = M4/r, r = |(M4, M5)|, 2*pi - angle when M5 < 0;
 *                      rotate pairs (1,2),(4,5),(7,8).
 * Each angle is stored as float and the rotation uses the float value (cos and sin of minus the angle). */
static void matrix_to_angles(uint32_t P, uint32_t pa2, uint32_t pa3, uint32_t pa4) {
    static const uint32_t map[9] = {0, 3, 6, 1, 4, 7, 2, 5, 8};
    double M[9];
    for (uint32_t k = 0; k < 9; k++) {
        M[k] = (double)MF(P + 4u * map[k]);
    }
    double c, s, th;
    int i;

    /* angle 1 */
    double r = 1.0 / sqrt(M[0] * M[0] + M[1] * M[1]);
    th = crt_acos(r * M[0]);
    if (r * M[1] < 0.0) {
        th = TWO_PI_F - th;
    }
    MF(pa4) = (float)th;
    c = cos(-(double)MF(pa4));
    s = sin(-(double)MF(pa4));
    for (i = 0; i < 3; i++) {
        double a = M[3 * i], b = M[3 * i + 1];
        M[3 * i] = c * a - s * b;
        M[3 * i + 1] = c * b + s * a;
    }

    /* angle 2 */
    if (fabs(M[6]) > EPS || fabs(M[8]) > EPS) {
        double r2 = 1.0 / sqrt(M[6] * M[6] + M[8] * M[8]);
        th = crt_acos(r2 * M[8]);
        if (r2 * M[6] < 0.0) {
            th = TWO_PI_F - th;
        }
    } else {
        double r3 = 1.0 / sqrt(M[0] * M[0] + M[2] * M[2]);
        th = crt_acos(r3 * M[0]);
        if (r3 * M[2] > 0.0) {
            th = TWO_PI_F - th;
        }
    }
    MF(pa3) = (float)th;
    c = cos(-(double)MF(pa3));
    s = sin(-(double)MF(pa3));
    for (i = 0; i < 3; i++) {
        double a = M[3 * i], b = M[3 * i + 2];
        M[3 * i] = c * a + s * b;
        M[3 * i + 2] = c * b - s * a;
    }

    /* angle 3 */
    if (fabs(M[7]) > EPS || fabs(M[8]) > EPS) {
        double r4 = 1.0 / sqrt(M[7] * M[7] + M[8] * M[8]);
        th = crt_acos(r4 * M[8]);
        if (r4 * M[7] > 0.0) {
            th = TWO_PI_F - th;
        }
    } else {
        double r5 = 1.0 / sqrt(M[4] * M[4] + M[5] * M[5]);
        th = crt_acos(r5 * M[4]);
        if (r5 * M[5] < 0.0) {
            th = TWO_PI_F - th;
        }
    }
    MF(pa2) = (float)th;
    c = cos(-(double)MF(pa2));
    s = sin(-(double)MF(pa2));
    for (i = 0; i < 3; i++) {
        double a = M[3 * i + 1], b = M[3 * i + 2];
        M[3 * i + 1] = c * a - s * b;
        M[3 * i + 2] = c * b + s * a;
    }
}

void f4a3500(uint32_t param_1, uint32_t param_2, uint32_t param_3, uint32_t param_4) {
    matrix_to_angles(param_1, param_2, param_3, param_4);
}

void f4a3800(uint32_t param_1, uint32_t param_2, uint32_t param_3, uint32_t param_4) {
    matrix_to_angles(param_1, param_2, param_3, param_4);
}

/* ---- start-up helpers (MFC CString and atexit, library code outside this module) ---- */

/* 0x4a3b10: fills the static CString at 0x222ba38 with the 32-character key alphabet at 0x518f4c. */
void f4a3b10(void) {
    lib_4d2e72(0x0222ba38u, 0x00518f4cu);
}

/* 0x4a3b20: registers the destructor 0x4a3b30 with atexit. */
void f4a3b20(void) {
    lib_4b7f5b(0x004a3b30u);
}
