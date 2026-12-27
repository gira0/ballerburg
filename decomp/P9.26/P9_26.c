/* P9.26: C reconstruction of 0x4aa7d0-0x4b9fd8 (34 procedures of Ballerburg.exe).
   Weather and effects of the match view: streaks (rain and snow lines), flakes (falling particles), lens flare
   quads, the frustum and a few class constructors, a key-alphabet string, and the image entry point.

   Conventions (docs/decompile-c.md): memory is the flat arena (M8/M16/M32/MI32/MF); a thiscall procedure takes
   `self` as its first C argument, and every thiscall call passes the object that the disassembly passes in ECX
   (self, when ECX is passed through). Library procedures are declared lib_<address>; other game procedures
   f<address>. Procedures whose argument list is taken from Ghidra without a prototype are declared unprototyped.
   Original bugs keep their code and carry an ORIGINAL BUG comment (docs/original-bugs.md). Build: -std=c99.

   Not reconstructed (TODO_BODY, see notes/P9.26-*.md): 0x4aafb0 (flake draw: stack objects passed as ECX and
   x87 operands hidden by Ghidra) and 0x4b9fd8 (image entry point, C runtime start-up). */
#include "arena.h"
#include "protos.h"
#include <math.h>

/* Scratch arena block for the stack buffers of the Ghidra text (gotcha: scratch 0x026fff00). */
#define SCR 0x026fff00u

/* x87 __ftol (lib 0x4b8c44): truncation toward zero; 0x80000000 when the value does not fit a signed dword. */
static int32_t ftol32(float x) {
    if (!((double)x > -2147483649.0 && (double)x < 2147483648.0)) return INT32_MIN;
    return (int32_t)x;
}

static inline void put_f(uint32_t addr, float v) { MF(addr) = v; }
static inline float get_f(uint32_t addr) { return MF(addr); }

#define F_ONE  0x3f800000u   /* 1.0f as bits */
#define F_HALF 0x3f000000u   /* 0.5f as bits */

/* Library procedures (CRT, MFC) and procedures of other modules, as the callers use them. */
uint32_t lib_4d2b3f(uint32_t size);            /* operator new */
void lib_4d2b68(uint32_t p);                   /* operator delete */
int32_t lib_4b9f78(void);                      /* CRT rand */
void lib_4b7f5b(uint32_t fn);                  /* atexit */
void lib_4d2e72(uint32_t self, uint32_t str);  /* thiscall: key alphabet string init */
void f4aa450(uint32_t self);                   /* weather base construct */
void f4aa480(uint32_t self);                   /* weather base destruct */
void f4aa490(uint32_t self, uint32_t owner);   /* frustum setup: ECX = self, owner is the stack argument */
void f4aa760(uint32_t self);                   /* streaks: new random offsets (other module) */
void f4a2fb0(uint32_t p1, uint32_t p2, uint32_t p3, uint32_t p4); /* transform 3 points by the matrix at p4 */
void f4a1b80(uint32_t self, uint32_t a, uint32_t b, uint32_t n);
void f4a1b40(uint32_t self, uint32_t a, uint32_t b, uint32_t c);
void f4a1ba0(uint32_t self);
void f4a1be0(uint32_t self, uint32_t a, uint32_t b, uint32_t c);
void f4a1bc0(uint32_t self, uint32_t a, uint32_t b, uint32_t c);
void f4a1aa0(uint32_t self, uint32_t a, uint32_t b);
uint32_t f4a1f40(uint32_t self, uint32_t a);
void f4a2030(uint32_t self, uint32_t a);
void f4a2840(uint32_t self, uint32_t a);
uint32_t f4a2060(uint32_t self, uint32_t a);
uint32_t f4a2500(uint32_t self, uint32_t a);
uint32_t f4a23b0(uint32_t self, uint32_t a);
uint8_t  f4a22e0(uint32_t self, uint32_t a);
void f4a2580(uint32_t self, uint32_t a);
void f4a2570(uint32_t self, uint32_t a);
uint32_t f4aa5f0(uint32_t self, float x, float y, float z, float r);

/* ---- 0x4aa7d0 streaks_init(self, count): random streak positions, default colours, then the offsets ---- */
void f4aa7d0(uint32_t self, int32_t param_1) {
    MI32(self + 4) = param_1;
    uint32_t buf = lib_4d2b3f((uint32_t)param_1 * 8u);
    M32(self + 8) = buf;
    for (int32_t i = 0; i < param_1; i++) {
        int32_t a = lib_4b9f78();   /* the two rand() calls keep their order: x first */
        int32_t b = lib_4b9f78();
        MI32(buf + (uint32_t)i * 8u) = (int32_t)((uint32_t)a << 18);
        MI32(buf + (uint32_t)i * 8u + 4u) = (int32_t)((uint32_t)b << 18);
    }
    M32(0x237b820) = 0;
    M32(0x237b824) = 0;
    M32(0x237b838) = F_ONE;
    M32(0x237b83c) = 0;
    M32(0x237b850) = F_ONE;
    M32(0x237b854) = F_ONE;
    M32(0x237b868) = 0;
    M32(0x237b86c) = F_ONE;
    M32(self + 0x1c) = 0;
    M32(self + 0x58) = 0;
    M32(self + 0x5c) = 0;
    M32(self + 0x60) = 0;
    f4aa8c0(self, 1.0f, 1.0f, 1.0f, 0x41c80000u, 0xff);  /* 25.0f, alpha 255 */
    f4aa940(self, 0, 0xff101e20u);
    f4aa760(self);
}

/* ---- 0x4aa8c0 streaks_set_motion(self, dx, dy, dz, size (float bits), alpha) ---- */
void f4aa8c0(uint32_t self, float param_1, float param_2, float param_3, uint32_t param_4, int32_t param_5) {
    int32_t iVar1 = MI32(self + 4);
    int32_t iVar3 = (int32_t)((uint32_t)iVar1 * (uint32_t)param_5) >> 8;   /* sar: arithmetic shift */
    MI32(self + 0x14) = iVar3;
    MI32(self + 0x18) = (int32_t)((uint32_t)param_5 << 8) >> 8;            /* sign extend 24 bits */
    float fVar2 = 1.0f / sqrtf(param_3 * param_3 + param_2 * param_2 + param_1 * param_1);
    put_f(self + 0x40, param_1 * fVar2);
    put_f(self + 0x44, param_2 * fVar2);
    put_f(self + 0x48, fVar2 * param_3);
    if (iVar1 < iVar3) {
        MI32(self + 0x14) = iVar1;
    }
    M32(self + 0x4c) = param_4;
}

/* ---- 0x4aa940 streaks_set_colours(self, c0, c1) ---- */
void f4aa940(uint32_t self, uint32_t param_1, uint32_t param_2) {
    M32(self + 0x50) = param_1;
    M32(self + 0x54) = param_2;
    M32(0x237b87c) = param_2;
    M32(0x237b88c) = M32(self + 0x54);
    M32(0x237b89c) = M32(self + 0x50);
    M32(0x237b8ac) = M32(self + 0x50);
}

/* ---- 0x4aa970 streaks_draw(self, view, t): moves the streaks, projects them, draws the lines ----
   The view object (param_1) holds the projection scale at +0xa0 and the transform at +0x7c, the lines' end
   points are three points per streak in the scratch block SCR (Ghidra's afStack_60). The x87 order of the
   expressions is taken from Ghidra; the vectors are not built, the procedure calls other modules. */
void f4aa970(uint32_t self, uint32_t param_1, float param_2) {
    if (MI32(self + 0x14) < 0) return;
    f4a2500(self, 0);
    f4a23b0(self, 0xffffffffu);
    f4a22e0(self, 3);
    f4a2580(self, 0);
    f4a2570(self, 1);
    uint32_t uVar7 = f4a1f40(self, 0);
    int32_t iVar8 = ftol32(get_f(self + 0x1c));
    put_f(self + 0x1c, param_2 * get_f(self + 0x4c) + get_f(self + 0x1c));
    int32_t iVar9 = ftol32(get_f(self + 0x1c));
    if (iVar8 != iVar9) {
        f4aa760(self);
    }
    float fVar2 = get_f(self + 0x40);
    float fVar3 = get_f(self + 0x44);
    float fVar4 = get_f(self + 0x48);
    float fVar5 = 1.0f / get_f(param_1 + 0xa0);
    float fVar1 = get_f(param_1 + 0xa4);
    uint32_t pfVar12 = SCR + 4u;           /* afStack_60 + 1 */
    uint32_t pfVar11 = self + 0x20;        /* eight depth factors */
    for (int32_t it = 8; it != 0; it--) {
        float fVar6 = fVar5 * 2000.0f * get_f(pfVar11);
        put_f(pfVar12 - 4u, fVar2 * fVar6);
        put_f(pfVar12, fVar3 * fVar6);
        put_f(pfVar12 + 4u, fVar6 * fVar4);
        f4a2fb0(pfVar12 - 4u, pfVar12, pfVar12 + 4u, param_1 + 0x7c);
        pfVar11 += 4u;
        pfVar12 += 12u;
    }
    uint32_t uVar13 = 0;
    if (MI32(self + 0x14) > 0) {
        do {
            uint32_t uVar10 = uVar13 & 3u;
            uint32_t sp = (uint32_t)MI32(self + 0x8) + uVar13 * 8u;
            put_f(0x237b870, (float)(MI32(self + 0xc) + MI32(sp)) * fVar5 * -1.4901161e-06f);
            put_f(0x237b874, (float)(MI32(sp + 4u) + MI32(self + 0x10)) * (-1.1175871e-07f / fVar1) * 10.0f);
            put_f(0x237b880, get_f(0x237b870) + get_f(SCR + uVar10 * 12u));
            put_f(0x237b884, get_f(0x237b874) + get_f(SCR + uVar10 * 12u + 4u));
            put_f(0x237b888, get_f(SCR + uVar10 * 12u + 8u) + 10.0f);
            put_f(0x237b870, get_f(0x237b870) - get_f(SCR + uVar10 * 12u));
            put_f(0x237b874, get_f(0x237b874) - get_f(SCR + uVar10 * 12u + 4u));
            put_f(0x237b878, 10.0f - get_f(SCR + uVar10 * 12u + 8u));
            put_f(0x237b890, get_f(0x237b870) + fVar5 * 20.0f);
            put_f(0x237b894, get_f(0x237b874));
            put_f(0x237b898, get_f(0x237b878));
            f4a1aa0(self, 0x237b870u, 3);
            uVar13++;
        } while ((int32_t)uVar13 < MI32(self + 0x14));
    }
    f4a1f40(self, uVar7);
}

/* ---- 0x4aaba0 key_alphabet_string_init: the 32-character alphabet of the key object 0x237cd08 ---- */
void f4aaba0(void) {
    lib_4d2e72(0x237cd08u, 0x518f4cu);   /* ECX = 0x237cd08, one string argument */
}

/* ---- 0x4aabb0 key_alphabet_register_destructor: atexit(0x4aabc0); 0x4aabc0 is a stub, not a procedure ---- */
void f4aabb0(void) {
    lib_4b7f5b(0x4aabc0u);
}

/* ---- 0x4aabd0 weather_base_ctor(self) ---- */
void f4aabd0(uint32_t self) {
    f4aa450(self + 0x1c);
    M32(self) = 0x4ee250u;
    M32(self + 8) = 0;
    M32(self + 4) = 0;
}

/* ---- 0x4aabf0 weather_base_scalar_delete(self, flags) ---- */
void f4aabf0(uint32_t self, uint8_t param_1) {
    f4aac10(self);
    if ((param_1 & 1) != 0) {
        lib_4d2b68(self);
    }
}

/* ---- 0x4aac10 weather_base_dtor(self) ---- */
void f4aac10(uint32_t self) {
    M32(self) = 0x4ee250u;
    f4aae20(self);
    f4aa480(self + 0x1c);
}

/* ---- 0x4aacb0 flake_random_value(): rand() << 17 ---- */
int32_t f4aacb0(void) {
    int32_t iVar1 = lib_4b9f78();
    return (int32_t)((uint32_t)iVar1 << 17);
}

/* ---- 0x4aacc0 flakes_init(self, count): random x, y, z per flake, the sine tables, then 0x4aae40 ---- */
void f4aacc0(uint32_t self, int32_t param_1) {
    MI32(self + 8) = param_1;
    uint32_t buf = lib_4d2b3f((uint32_t)param_1 << 4);
    M32(self + 4) = buf;
    int32_t iVar6 = 0;
    M32(self + 0x10) = 0;
    M32(self + 0x14) = 0;
    M32(self + 0xc) = 0;
    if (MI32(self + 8) > 0) {
        int32_t iVar7 = 0;
        do {
            M32(buf + (uint32_t)iVar7) = (uint32_t)f4aacb0();
            M32(buf + (uint32_t)iVar7 + 4u) = (uint32_t)f4aacb0();
            iVar6++;
            M32(buf + (uint32_t)iVar7 + 8u) = (uint32_t)f4aacb0();
            M32(buf + (uint32_t)iVar7 + 0xcu) = 0;
            iVar7 += 0x10;
        } while (iVar6 < MI32(self + 8));
    }
    /* four random factors in 0.5 .. 1.5 at 0x237ccf0 */
    uint32_t p = 0x237ccf0u;
    do {
        int32_t r = lib_4b9f78();
        put_f(p, (float)r * 1.5259255e-05f + 0.5f);
        p += 4u;
    } while (p < 0x237cd00u);
    /* sine tables from 0x237b8f0: 0x100 values each, harmonic (local_28) and weight (local_14) per table */
    int32_t local_28[5] = {1, 2, 3, 4, 1};
    float local_14[5] = {0.9f, 0.7f, 0.4f, 0.2f, 0.2f};
    uint32_t pfVar3 = 0x237b8f0u;
    int32_t iVar6b = 0;
    do {
        float fVar8 = 0.0f;
        int32_t iVar7 = local_28[iVar6b / 4];
        int32_t iVar5 = 0x100;
        float fVar1 = local_14[iVar6b / 4];
        uint32_t pfVar4 = pfVar3;
        do {
            float fVar9 = sinf(fVar8);
            pfVar3 = pfVar4 + 4u;
            iVar5--;
            put_f(pfVar4, fVar9 * fVar1 * 0.5f);
            fVar8 = (float)iVar7 * 6.2831855f * 0.00390625f + fVar8;
            pfVar4 = pfVar3;
        } while (iVar5 != 0);
        iVar6b += 4;
    } while (pfVar3 < 0x237ccf0u);
    f4aae40(self, 1.0f, 1.0f, 1.0f, 5.0f, 10);
}

/* ---- 0x4aae20 flakes_free(self): frees the buffer at +4 ---- */
void f4aae20(uint32_t self) {
    lib_4d2b68(M32(self + 4));
    M32(self + 4) = 0;
}

/* ---- 0x4aae40 flakes_set_wind(self, dx, dy, dz, speed, count): direction normalised, count clamped ---- */
void f4aae40(uint32_t self, float param_1, float param_2, float param_3, float param_4, int32_t param_5) {
    param_4 = (1.0f / sqrtf(param_3 * param_3 + param_2 * param_2 + param_1 * param_1)) * param_4;
    put_f(0x5372a8, param_1 * param_4);
    put_f(0x5372ac, param_2 * param_4);
    put_f(0x5372b0, param_4 * param_3);
    int32_t iVar1 = MI32(self + 8);
    int32_t iVar2 = (int32_t)((uint32_t)iVar1 * (uint32_t)param_5) >> 8;
    MI32(self + 0x18) = iVar2;
    if (iVar1 < iVar2) {
        MI32(self + 0x18) = iVar1;
    }
}

/* ---- 0x4aaeb0 flakes_move(self, dt): four wind offsets per axis (0x237b8e0.., 0x237b8b0..), then the flakes ----
   The x87 operand order of the stored values is read from the disassembly (the sine table scale 256/12, the
   factor 65536 and the four random factors at 0x237ccf0). The fourth table (0x237b8b0) is an unverified reading. */
void f4aaeb0(uint32_t self, float param_1) {
    int32_t iVar3 = 0;
    float c = 256.0f / 12.0f;
    do {
        float r = get_f(0x237ccf0u + (uint32_t)iVar3);
        M32(0x237b8e0u + (uint32_t)iVar3) = (uint32_t)(ftol32(get_f(0x5372a8) * r * c * param_1 * 65536.0f) << 8);
        M32(0x237b8d0u + (uint32_t)iVar3) = (uint32_t)(ftol32(get_f(0x5372ac) * r * c * param_1 * 65536.0f) << 8);
        M32(0x237b8c0u + (uint32_t)iVar3) = (uint32_t)(ftol32(get_f(0x5372b0) * r * c * param_1 * 65536.0f) << 8);
        put_f(0x237b8b0u + (uint32_t)iVar3, r * c * param_1);
        iVar3 += 4;
    } while (iVar3 < 0x10);
    uint32_t uVar4 = 0;
    if (MI32(self + 8) > 0) {
        int32_t iVar3b = 0;
        do {
            uint32_t uVar2 = uVar4 & 3u;
            uint32_t p = (uint32_t)MI32(self + 4) + (uint32_t)iVar3b;
            MI32(p) = MI32(p) - MI32(0x237b8e0u + uVar2 * 4u);
            MI32(p + 4u) = MI32(p + 4u) - MI32(0x237b8d0u + uVar2 * 4u);
            uVar4++;
            MI32(p + 8u) = MI32(p + 8u) - MI32(0x237b8c0u + uVar2 * 4u);
            iVar3b += 0x10;
        } while ((int32_t)uVar4 < MI32(self + 8));
    }
}

/* ---- 0x4aafb0 flakes_draw(self, view, t): projects the flakes of 7x7x7 cells around the camera and draws
   the visible ones. Read from objdump 0x4aafb0..0x4ab40d. Cells are 12 units; 0x237b8f0/0x237bcf0 are the sway
   tables, 0x51a454..6 the colour. The flare object of the original is on its stack; here it is at SCR+0x40
   (vtable +0, screen x +4, screen y +8, depth +0xc, size +0x18). Not run by the checker: it calls renderer
   thunks. ---- */
void f4aafb0(uint32_t self, uint32_t param_1, uint32_t param_2) {
    uint32_t obj = SCR + 0x40, v = SCR + 0x80, cam = param_1;
    uint32_t c, color, r1, old, e, j, rec;
    uint8_t a1;
    int32_t maxx, maxy, ix, iy, iz, o, m, i;
    float k, radius;
    union { uint32_t u; float f; } t;
    if (MI32(self + 0x18) <= 0) return;
    f4abca0(obj);
    t.u = param_2;
    f4aaeb0(self, t.f);
    r1 = f4a2500(self, f4a2060(self, 0xce));
    a1 = f4a22e0(self, 1);
    c = M32(0x51a454);
    color = 0xff000000u | ((c & 0xff) << 16) | (c & 0xff00) | ((c >> 16) & 0xff);
    old = f4a23b0(self, color);
    f4a2580(self, 0);
    f4a2570(self, 0);
    k = (float)((double)8.0f / ((double)MF(0x237cd04) * 6.0f));
    maxx = ftol32(MF(cam + 0xb0)) * 2 + 8;
    maxy = ftol32(MF(cam + 0xb4)) * 2 + 8;
    f4aa490(self + 0x1c, cam);
    c = M32(0x51a454);
    f4a23b0(self, 0xff000000u | ((c & 0xff) << 16) | (c & 0xff00) | ((c >> 16) & 0xff));
    ix = ftol32(MF(cam + 0xd0)) / 12;
    iy = ftol32(MF(cam + 0xd4)) / 12;
    iz = ftol32(MF(cam + 0xd8)) / 12;
    radius = (float)sqrt((double)MF(0x237cd04) * MF(0x237cd04) * 3.0f);
    for (o = -3; o <= 3; o++) {
        float zbase = (float)((double)(o + iz) * 12.0f);
        for (m = -3; m <= 3; m++) {
            float ybase = (float)((double)(m + iy) * 12.0f);
            for (i = -3; i <= 3; i++) {
                float xbase = (float)((double)(i + ix) * 12.0f);
                float scale;
                if (f4aa5f0(self + 0x1c, xbase, ybase, zbase, radius) == 0) continue;
                scale = (float)((double)12.0f * (double)2.3283064365386963e-10f);
                for (j = 0; (int32_t)j < MI32(self + 0x18); j++) {
                    int32_t r0, rr, r2;
                    float x, y, z, depth, size, inv;
                    double invx;
                    rec = M32(self + 4) + j * 16;
                    r0 = MI32(rec);
                    rr = MI32(rec + 4);
                    r2 = MI32(rec + 8);
                    e = ((j & 3) << 8) + ((uint32_t)rr >> 24);
                    y = (float)((double)rr * scale + ybase);
                    x = (float)((double)r0 * scale + xbase + MF(0x237b8f0 + e * 4));
                    z = (float)((double)r2 * scale + zbase + MF(0x237bcf0 + e * 4));
                    t.f = y;
                    if ((int32_t)t.u > 0) continue;
                    MF(v) = (float)((double)x - MF(cam + 0xd0));
                    MF(v + 4) = (float)((double)y - MF(cam + 0xd4));
                    MF(v + 8) = (float)((double)z - MF(cam + 0xd8));
                    f4a2fb0(v, v + 4, v + 8, cam + 0x7c);
                    depth = MF(v + 8);
                    if ((double)depth < 0.1) continue;
                    size = (float)((double)8.0f - (double)depth * k);
                    t.f = size;
                    if ((int32_t)t.u <= 0) continue;
                    size = (float)((double)size + 1.0f);
                    invx = (double)1.0f / depth;
                    inv = (float)invx;
                    MF(obj + 4) = (float)(invx * MF(cam + 0xa0) * MF(v) + MF(cam + 0xb0));
                    {
                        int32_t sx = (int32_t)lrintf(MF(obj + 4));
                        if (sx > maxx || sx < -8) continue;
                    }
                    MF(obj + 8) = (float)((double)inv * MF(cam + 0xa4) * MF(v + 4) + MF(cam + 0xb4));
                    {
                        int32_t sy = (int32_t)lrintf(MF(obj + 8));
                        if (sy > maxy || sy < -8) continue;
                    }
                    MF(obj + 0xc) = depth;
                    MF(obj + 0x18) = size;
                    f4abf20(obj);
                }
            }
        }
    }
    f4a2500(self, r1);
    f4a22e0(self, a1);
    f4a23b0(self, old);
    f4abd50(obj);
}

/* ---- 0x4ab4f0 scalar_delete(self, flags) of the flake base ---- */
void f4ab4f0(uint32_t self, uint8_t param_1) {
    f4ab510(self);
    if ((param_1 & 1) != 0) {
        lib_4d2b68(self);
    }
}

/* ---- 0x4ab510 vtable setter 0x4ee274 ---- */
void f4ab510(uint32_t self) {
    M32(self) = 0x4ee274u;
}

/* ---- 0x4ab900 weather_derived_ctor(self): base construct at +4, vtable 0x4ee27c ---- */
void f4ab900(uint32_t self) {
    f4aa450(self + 4);
    M32(self) = 0x4ee27cu;
}

/* ---- 0x4ab920 weather_derived_scalar_delete(self, flags) ---- */
void f4ab920(uint32_t self, uint8_t param_1) {
    f4ab940(self);
    if ((param_1 & 1) != 0) {
        lib_4d2b68(self);
    }
}

/* ---- 0x4ab940 weather_derived_dtor(self): vtable 0x4ee27c, base destruct at +4 (tail call) ---- */
void f4ab940(uint32_t self) {
    M32(self) = 0x4ee27cu;
    f4aa480(self + 4);
}

/* ---- 0x4ab950 view_reset(self): three renderer state calls ---- */
void f4ab950(uint32_t self) {
    f4a1ba0(self);
    f4a1be0(self, 0, 0, 0);
    f4a1bc0(self, 0, 0, 0);
}

/* ---- 0x4ab980 weather_attach(self, owner): copies the view values from the owner, then sets up ---- */
void f4ab980(uint32_t self, uint32_t param_1) {
    M32(self + 0xd0) = M32(param_1 + 0xc0);
    M32(self + 0xd4) = M32(param_1 + 0xc4);
    M32(self + 0xd8) = M32(param_1 + 200);
    M32(self + 0xdc) = M32(param_1 + 0xcc);
    M32(self + 0xe0) = M32(param_1 + 0xd0);
    M32(self + 0xe4) = M32(param_1 + 0xd4);
    M32(self + 0x78) = param_1;
    f4a2030(M32(param_1 + 0xd0), self + 0xa0);   /* ECX is the owner's +0xd0 (asm: mov ecx,[edi+0xd0]) */
    f4a2840(self + 0x7c, param_1);
    f4ab950(self);
    f4aa490(self + 4, self);                      /* ECX = self+4, owner pushed */
}

/* ---- 0x4abb50 frustum_transform3(self, x, y, z): the transform at +0x7c ---- */
void f4abb50(uint32_t self, uint32_t param_1, uint32_t param_2, uint32_t param_3) {
    f4a2fb0(param_1, param_2, param_3, self + 0x7c);
}

/* ---- 0x4abc00 project_point(self, p1, p2, p3): offset, transform, perspective; 1 when in front ---- */
uint32_t f4abc00(uint32_t self, uint32_t param_1, uint32_t param_2, uint32_t param_3) {
    put_f(param_1, get_f(param_1) - get_f(self + 0xd0));
    put_f(param_2, get_f(param_2) - get_f(self + 0xd4));
    put_f(param_3, get_f(param_3) - get_f(self + 0xd8));
    f4a2fb0(param_1, param_2, param_3, self + 0x7c);
    if (get_f(param_3) < 1.0f) {
        return 0;
    }
    float fVar4 = 1.0f / get_f(param_3);
    put_f(self + 0xe8, fVar4);
    float fVar1 = get_f(self + 0xa4);
    float fVar2 = get_f(param_2);
    float fVar3 = get_f(self + 0xb4);
    put_f(param_1, get_f(self + 0xa0) * get_f(param_1) * fVar4 + get_f(self + 0xb0));
    put_f(param_2, fVar1 * fVar2 * fVar4 + fVar3);
    return 1;
}

/* ---- 0x4abca0 flare_table_init(self): vtable 0x4ee288; fills the copies of the flare table once (flag 0x237cec0) ----
   The six-dword local table (0, 1, 1, 1, 0.5, 0) is copied in pairs into 0x237ce88/0x237ce8c (stride 0x18) and
   0x237ce44/0x237ce48 (stride 0x14), three times. */
void f4abca0(uint32_t self) {
    M32(self) = 0x4ee288u;
    M32(self + 0x20) = 0;
    if (M8(0x237cec0) == 0) {
        uint32_t loc[6] = {0, F_ONE, F_ONE, F_ONE, F_HALF, 0};
        uint32_t esi = 0x237ce8cu;
        uint32_t edi = 0x237ce48u;
        for (int32_t k = 0; k < 3; k++) {
            M32(esi - 4u) = loc[2 * k];
            M32(esi) = loc[2 * k + 1];
            M32(edi - 4u) = loc[2 * k];
            M32(edi) = loc[2 * k + 1];
            esi += 0x18u;
            edi += 0x14u;
        }
        M8(0x237cec0) = 1;
    }
}

/* ---- 0x4abd30 scalar_delete(self, flags) ---- */
void f4abd30(uint32_t self, uint8_t param_1) {
    f4abd50(self);
    if ((param_1 & 1) != 0) {
        lib_4d2b68(self);
    }
}

/* ---- 0x4abd50 vtable setter 0x4ee288 ---- */
void f4abd50(uint32_t self) {
    M32(self) = 0x4ee288u;
}

/* ---- 0x4abf20 flare_set_box(self): corners of the flare box from the centre (+4, +8) and the half size (+0x18) ---- */
void f4abf20(uint32_t self) {
    put_f(0x237ce4c, get_f(self + 4) + get_f(self + 0x18));
    put_f(0x237ce3c, get_f(self + 8) + get_f(self + 0x18));
    put_f(0x237ce64, get_f(self + 8) - get_f(self + 0x18));
    M32(0x237ce40) = M32(self + 0xc);
    put_f(0x237ce38, get_f(self + 4) - get_f(self + 0x18));
    M32(0x237ce60) = M32(self + 4);
    M32(0x237ce50) = M32(0x237ce3c);
    M32(0x237ce54) = M32(0x237ce40);
    M32(0x237ce68) = M32(0x237ce40);
    f4a1b40(M32(self + 0xc), 0x237ce38u, 3, M32(0x237ce40));   /* ECX = [self+0xc] (asm: mov ecx,eax) */
}

/* ---- 0x4ac0e0 lens_flare_ctor(self): vtable 0x4ee290, default quad table once (flag 0x237cfa0) ---- */
void f4ac0e0(uint32_t self) {
    M32(self) = 0x4ee290u;
    if (M8(0x237cfa0) == 0) {
        M32(0x237ced8) = 0;
        M32(0x237cedc) = 0;
        M32(0x237cef0) = F_ONE;
        M32(0x237cef4) = 0;
        M32(0x237cf08) = 0;
        M32(0x237cf0c) = 0;
        M32(0x237cf20) = 0;
        M32(0x237cf24) = F_ONE;
        M32(0x237cf38) = F_ONE;
        M32(0x237cf3c) = F_ONE;
        M32(0x237cf50) = 0;
        M32(0x237cf54) = F_ONE;
        M32(0x237cf68) = 0;
        M32(0x237cf6c) = 0;
        M32(0x237cf80) = F_ONE;
        M32(0x237cf84) = 0;
        M32(0x237cf98) = 0;
        M32(0x237cf9c) = 0;
        M8(0x237cfa0) = 1;
    }
}

/* ---- 0x4ac1c0 lens_flare_scalar_delete(self, flags) ---- */
void f4ac1c0(uint32_t self, uint8_t param_1) {
    f4ac1e0(self);
    if ((param_1 & 1) != 0) {
        lib_4d2b68(self);
    }
}

/* ---- 0x4ac1e0 vtable setter 0x4ee290 ---- */
void f4ac1e0(uint32_t self) {
    M32(self) = 0x4ee290u;
}

/* ---- 0x4ac1f0 lens_flare_quad(self): fills the quad table at 0x237cec8.. and draws four sides ---- */
void f4ac1f0(uint32_t self) {
    put_f(0x237cec8, get_f(self + 4) - get_f(self + 0x10));
    M32(0x237cee0) = M32(self + 4);
    put_f(0x237cef8, get_f(self + 0x10) + get_f(self + 4));
    M32(0x237cf14) = M32(self + 8);
    M32(0x237ced0) = M32(self + 0xc);
    M32(0x237ced4) = M32(self + 0x1c);
    put_f(0x237cecc, get_f(self + 8) + get_f(self + 0x14));
    put_f(0x237cf5c, get_f(self + 8) - get_f(self + 0x14));
    M32(0x237ceec) = M32(self + 0x1c);
    M32(0x237cf04) = M32(self + 0x1c);
    M32(0x237cf1c) = M32(self + 0x1c);
    M32(0x237cf34) = M32(self + 0x1c);
    M32(0x237cf4c) = M32(self + 0x1c);
    M32(0x237cf64) = M32(self + 0x1c);
    M32(0x237cf7c) = M32(self + 0x1c);
    M32(0x237cf94) = M32(self + 0x1c);
    M32(0x237cee4) = M32(0x237cecc);
    M32(0x237cee8) = M32(0x237ced0);
    M32(0x237cefc) = M32(0x237cecc);
    M32(0x237cf00) = M32(0x237ced0);
    M32(0x237cf10) = M32(0x237cec8);
    M32(0x237cf18) = M32(0x237ced0);
    M32(0x237cf28) = M32(0x237cee0);
    M32(0x237cf2c) = M32(0x237cf14);
    M32(0x237cf30) = M32(0x237ced0);
    M32(0x237cf40) = M32(0x237cef8);
    M32(0x237cf44) = M32(0x237cf14);
    M32(0x237cf48) = M32(0x237ced0);
    M32(0x237cf58) = M32(0x237cec8);
    M32(0x237cf60) = M32(0x237ced0);
    M32(0x237cf70) = M32(0x237cee0);
    M32(0x237cf74) = M32(0x237cf5c);
    M32(0x237cf78) = M32(0x237ced0);
    M32(0x237cf88) = M32(0x237cef8);
    M32(0x237cf8c) = M32(0x237cf5c);
    M32(0x237cf90) = M32(0x237ced0);
    f4a1b80(self, 0x237cec8u, 0x5372b8u, 4);
    f4a1b80(self, 0x237cec8u, 0x5372c8u, 4);
    f4a1b80(self, 0x237cec8u, 0x5372d8u, 4);
    f4a1b80(self, 0x237cec8u, 0x5372e8u, 4);
}

/* ---- 0x4ac5f0 register_atexit_stub(): atexit(0x4ac600), returns 0 ---- */
uint32_t f4ac5f0(void) {
    lib_4b7f5b(0x4ac600u);
    return 0;
}

/* ---- 0x4b9fd8 entry: C runtime start-up (version, command line, startup info, WinMain). NOT RECONSTRUCTED. ---- */
void f4b9fd8(void) {
    TODO_BODY();
}
