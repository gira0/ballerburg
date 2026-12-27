/* P9.25: C reconstruction of 0x4a8c30-0x4aa760 (40 game functions).
   Partial: 20 bodies are written (sprite pools, record lists, object vtable helpers, byte swap, random
   record init). The other 20 keep TODO_BODY() and trap if run: they call other modules, the float10
   return path or the MSVC runtime in ways not yet settled (see notes/P9.25-c-reconstruction.md).
   Reference: extracted_out/decomp/functions/<address>.c (Ghidra), explanations notes/P1.18i-*.md.
   Memory is the flat arena (arena.h). Thiscall: the object (ECX) is the first C argument. */
#include <math.h>
#include "arena.h"
#include "protos.h"

/* Library procedures used by the written bodies (MSVC runtime / heap in the EXE). Declared here only. */
void lib_004d2b68(uint32_t p);  /* heap free, FUN_004d2b68 */
uint32_t lib_alloc(uint32_t n); /* heap alloc, FUN_004d2b3f */
void lib_free(uint32_t p);      /* heap free, FUN_004d2b68 (same entry as lib_004d2b68) */
/* other game modules: prototypes only (L1); the names are the f<address> of the procedure */
uint32_t f4a2160(uint32_t a, int32_t b, uint32_t c);
void f4a1fb0(uint32_t a);
uint32_t f4a2060(uint32_t a);
uint32_t f4a2500(uint32_t a);
uint32_t f4a22e0(uint32_t a);
/* 0x401000 group: the EXE's file reader class (not a game function of any P9 module) */
void lib_00401000(uint32_t self, uint32_t a);
int32_t lib_00401190(uint32_t self, uint32_t name, uint32_t mode);
int32_t lib_00401080(uint32_t self, uint32_t buf, uint32_t n);
int32_t lib_00401280(uint32_t self);
int32_t lib_004012b0(uint32_t self);
void lib_00401230(uint32_t self, int32_t a, int32_t b);
void lib_004011f0(uint32_t self);
void lib_00401070(uint32_t self);
int32_t lib_strncmp(uint32_t a, uint32_t b, uint32_t n);
/* __ftol (0x4b8c44): truncates the x87 value to 64 bits, the callers use the low 32 */
static inline int32_t ftol32(double x) { return (int32_t)(int64_t)x; }
/* colour scaled by a brightness: every byte times alpha, then >> 8 */
static inline uint32_t scale_rgba(uint32_t c, int32_t a) {
    uint32_t r = 0, i;
    for (i = 0; i < 4; i++)
        r |= ((uint32_t)(((int32_t)((c >> (8 * i)) & 0xff) * a) >> 8) & 0xff) << (8 * i);
    return r;
}
void f4a2660(uint32_t a, uint32_t b);
void f4a1b20(uint32_t a, int32_t b);
void f4ac0e0(uint32_t self);
void f4ac1e0(uint32_t self);
void f4ac1f0(uint32_t self);
void f4abb50(uint32_t a, uint32_t b, uint32_t c);
uint32_t f4abc00(uint32_t self, uint32_t param_1, uint32_t param_2, uint32_t param_3);
void f4a2030(uint32_t out);
uint32_t f401540(uint32_t x, uint32_t z, uint32_t table);
void f4a2fb0(uint32_t a, uint32_t b, uint32_t c, uint32_t d);
/* FUN_004a2030 and FUN_004a22e0 are used by the TODO bodies only */
#define SCR 0x2680000u                /* arena scratch for the stack floats that callees take by pointer */
int lib_rand(void);             /* CRT _rand */

/* 0x4a8c30  Ghidra FUN_004a8c30  sprite_pools_init: two pools of records and their two renderer objects */
void f4a8c30(void) {
    uint32_t i, d, obj;
    for (i = 0; i < 10000; i++) {
        d = i * 0x7c;
        M8(0x2249ea8 + d) = 8;
        if (i == 0) M32(0x2249eec) = 0;
        else        M32(0x2249eec + d) = 0x2249e2c + d;
        M32(0x2249eac + d) = 0x2249f24 + d;
        M8(0x2249ec7 + d) = 0xff;
        M8(0x2249ec6 + d) = 0xff;
        M8(0x2249ec5 + d) = 0xff;
        M8(0x2249ec4 + d) = 0xff;
        M32(0x2249ec8 + d) = 0;
        M32(0x2249ecc + d) = 0;
        M32(0x2249ed0 + d) = 0;
        M32(0x2249ed4 + d) = 0x3f800000;
        M32(0x2249ed8 + d) = 0;
        M32(0x2249edc + d) = 0x3f800000;
        M32(0x2249ee0 + d) = 0x3f800000;
        M32(0x2249ee4 + d) = 0;
        M32(0x2249ee8 + d) = 0x3f800000;
    }
    M32(0x23789f0) = 0;
    M32(0x2378a74) = 0;
    M32(0x2378a78) = 0x23789ec;
    obj = M32(0x2378a6c);
    M8(obj) = 0x65;
    M32(obj + 0xf0) = 0x49742400;
    M32(obj + 0x100) = 0x49742400;
    M32(obj + 0xd8) = M32(obj + 0xd8) | 4;
    M32(obj + 0x110) = 0x2378ab0;
    M32(obj + 0x120) = 0x4cbebc20;
    M32(obj + 0x140) = 0;

    for (i = 0; i < 1000; i++) {
        d = i * 0x7c;
        M8(0x222ba48 + d) = 8;
        if (i == 0) M32(0x222ba8c) = 0;
        else        M32(0x222ba8c + d) = 0x222b9cc + d;
        M32(0x222ba4c + d) = 0x222bac4 + d;
        M8(0x222ba67 + d) = 0xff;
        M8(0x222ba66 + d) = 0xff;
        M8(0x222ba65 + d) = 0xff;
        M8(0x222ba64 + d) = 0xff;
        M32(0x222ba68 + d) = 0;
        M32(0x222ba6c + d) = 0;
        M32(0x222ba70 + d) = 0;
        M32(0x222ba74 + d) = 0x3f800000;
        M32(0x222ba78 + d) = 0;
        M32(0x222ba7c + d) = 0x3f800000;
        M32(0x222ba80 + d) = 0x3f800000;
        M32(0x222ba84 + d) = 0;
        M32(0x222ba88 + d) = 0x3f800000;
    }
    M32(0x2249e30) = 0;
    M32(0x2378a7c) = 0;
    M32(0x2378a80) = 0x2249e2c;
    obj = M32(0x2378a70);
    M8(obj) = 0x65;
    M32(obj + 0xf0) = 0x49742400;
    M32(obj + 0x100) = 0x49742400;
    M32(obj + 0xd8) = M32(obj + 0xd8) | 4;
    M32(obj + 0x110) = 0x2378a84;
    M32(obj + 0x120) = 0x4cbebc20;
    M32(obj + 0x140) = 0;
}

/* 0x4a8e60  Ghidra FUN_004a8e60  sprite_a_take: pops the free head of pool A */
uint32_t f4a8e60(void) {
    uint32_t p;
    if (M32(0x2378a78) == 0) return 0;
    p = M32(0x2378a78);
    M32(0x2378a78) = M32(p + 0x44);
    M32(p + 0x78) = 0;
    return p;
}

/* 0x4a8e80  Ghidra FUN_004a8e80  sprite_a_link: appends a record to the used list of pool A */
void f4a8e80(int32_t param_1) {
    uint32_t p = (uint32_t)param_1;
    int bVar1 = (M32(0x2378a74) == 0);
    M32(p + 0x44) = 0;
    if (bVar1) {
        M32(p + 4) = 0;
        M32(0x2378a74) = p;
        return;
    }
    M32(p + 4) = M32(0x2378a74);
    M32(M32(0x2378a74) + 0x44) = p;
    M32(0x2378a74) = p;
}

/* 0x4a8ec0  Ghidra FUN_004a8ec0  sprite_a_free: unlinks a record of pool A and pushes it on the free chain */
void f4a8ec0(int32_t param_1) {
    uint32_t p = (uint32_t)param_1;
    if (M32(p + 0x44) == 0) M32(0x2378a74) = M32(p + 4);
    else                    M32(M32(p + 0x44) + 4) = M32(p + 4);
    if (M32(p + 4) == 0) {
        M32(p + 0x44) = M32(0x2378a78);
        M32(0x2378a78) = p;
        return;
    }
    M32(M32(p + 4) + 0x44) = M32(p + 0x44);
    M32(p + 0x44) = M32(0x2378a78);
    M32(0x2378a78) = p;
}

/* 0x4a8f10  Ghidra FUN_004a8f10  sprite_b_take: pops the free head of pool B */
void f4a8f10(void) {
    if (M32(0x2378a80) == 0) return;
    M32(0x2378a80) = M32(M32(0x2378a80) + 0x44);
}

/* 0x4a8f30  Ghidra FUN_004a8f30  sprite_b_link: appends a record to the used list of pool B */
void f4a8f30(int32_t param_1) {
    uint32_t p = (uint32_t)param_1;
    int bVar1 = (M32(0x2378a7c) == 0);
    M32(p + 0x44) = 0;
    if (bVar1) {
        M32(p + 4) = 0;
        M32(0x2378a7c) = p;
        return;
    }
    M32(p + 4) = M32(0x2378a7c);
    M32(M32(0x2378a7c) + 0x44) = p;
    M32(0x2378a7c) = p;
}

/* 0x4a8f70  Ghidra FUN_004a8f70  sprite_b_free: unlinks a record of pool B and pushes it on the free chain */
void f4a8f70(int32_t param_1) {
    uint32_t p = (uint32_t)param_1;
    if (M32(p + 0x44) == 0) M32(0x2378a7c) = M32(p + 4);
    else                    M32(M32(p + 0x44) + 4) = M32(p + 4);
    if (M32(p + 4) == 0) {
        M32(p + 0x44) = M32(0x2378a80);
        M32(0x2378a80) = p;
        return;
    }
    M32(M32(p + 4) + 0x44) = M32(p + 0x44);
    M32(p + 0x44) = M32(0x2378a80);
    M32(0x2378a80) = p;
}

/* 0x4a8fc0  Ghidra FUN_004a8fc0  frees the used records of pool B whose field +0x70 is in 0..15 and <= param_1 */
void f4a8fc0(int32_t param_1) {
    uint32_t cur, prev, obj;
    cur = M32(0x2378a7c);
    obj = M32(0x2378a70);
    if (cur == 0) {
        M32(obj + 0x140) = 0;
        return;
    }
    do {
        prev = cur;
        if ((MI32(cur + 0x70) <= param_1) && (0xf < MI32(cur + 0x70))) {
            f4a8f70((int32_t)cur);
        }
        cur = M32(prev + 4);
    } while (cur != 0);
    M32(obj + 0x140) = M32(0x2378a7c);
}

/* 0x4a9580  Ghidra FUN_004a9580  byte swap of a 32-bit value (big to little endian) */
uint32_t f4a9580(uint32_t param_1) {
    return (param_1 >> 24) | ((param_1 & 0xff0000) >> 8) | ((param_1 & 0xff00) << 8) | (param_1 << 24);
}

/* 0x4a9600  Ghidra FUN_004a9600  object with vtable 0x4ee208: sets the vtable, then the base reset */
void f4a9600(uint32_t self) {
    M32(self) = 0x4ee208;
    f4a9610(self);
}

/* 0x4a9610  Ghidra FUN_004a9610  object reset: clears two fields and frees the buffer at +0xc */
void f4a9610(uint32_t self) {
    M32(self + 4) = 0;
    M32(self + 8) = 0;
    lib_004d2b68(M32(self + 0xc));
    M32(self + 0xc) = 0;
}

/* 0x4a9640  Ghidra FUN_004a9640  copies a random 16-byte record of the table at +0xc into param_1 */
void f4a9640(uint32_t self, uint32_t param_1) {
    int32_t r = lib_rand();
    uint32_t p;
    int32_t t = ((int32_t)(r * MI32(self + 4))) >> 15;
    p = (uint32_t)(t * 0x10) + M32(self + 0xc);
    M32(param_1) = M32(p);
    M32(param_1 + 4) = M32(p + 4);
    M32(param_1 + 8) = M32(p + 8);
    M32(param_1 + 0xc) = M32(p + 0xc);
}

/* 0x4aa450  Ghidra FUN_004aa450  object with vtable 0x4ee228: sets the vtable only */
void f4aa450(uint32_t self) {
    M32(self) = 0x4ee228;
}

/* 0x4aa480  Ghidra FUN_004aa480  same as 0x4aa450 (vtable 0x4ee228) */
void f4aa480(uint32_t self) {
    M32(self) = 0x4ee228;
}

/* 0x4aa460  Ghidra FUN_004aa460  scalar deleting variant: base reset, then free the object when flag bit 0 is set */
void f4aa460(uint32_t self, uint8_t param_1) {
    f4aa480(self);
    if ((param_1 & 1) != 0) lib_004d2b68(self);
}

/* 0x4aa700  Ghidra FUN_004aa700  object with vtable 0x4ee238 and two zeroed fields */
void f4aa700(uint32_t self) {
    M32(self) = 0x4ee238;
    M32(self + 8) = 0;
    M32(self + 4) = 0;
}

/* 0x4aa740  Ghidra FUN_004aa740  vtable 0x4ee238 reset: frees the buffer at +8 */
void f4aa740(uint32_t self) {
    M32(self) = 0x4ee238;
    lib_004d2b68(M32(self + 8));
}

/* 0x4aa720  Ghidra FUN_004aa720  scalar deleting variant of 0x4aa740 */
void f4aa720(uint32_t self, uint8_t param_1) {
    f4aa740(self);
    if ((param_1 & 1) != 0) lib_004d2b68(self);
}

/* 0x4aa760  Ghidra FUN_004aa760  random initial values: two offsets (<<18) and eight floats in 0.1..0.3 */
void f4aa760(uint32_t self) {
    int32_t r;
    uint32_t k;
    r = lib_rand();
    M32(self + 0xc) = (uint32_t)r << 0x12;
    r = lib_rand();
    M32(self + 0x10) = (uint32_t)r << 0x12;
    for (k = 0; k < 8; k++) {
        r = lib_rand();
        /* constant width (float or double) to be settled against the disassembly; see notes */
        MF(self + 0x20 + 4 * k) = (float)r * 2.7466658e-05f + 0.1f;
    }
}


/* 0x4a94d0 FUN_004a94d0: calls the table function 0x4a2160 for each 8-short entry of 0x536c54 */
void f4a94d0(void) {
    uint32_t p = 0x536c54;
    do {
        uint32_t r = f4a2160(M32(p - 4), (int32_t)(int16_t)M16(p), M32(p + 4));
        M32(p + 8) = r;
        p += 0x10;
    } while ((int32_t)p < 0x536cd4);
}

/* 0x4a9500 FUN_004a9500: frees the non-zero entries of the table at 0x536c5c (16-byte stride) and clears them */
void f4a9500(void) {
    uint32_t p = 0x536c5c;
    do {
        if (M32(p) != 0) f4a1fb0(M32(p));
        M32(p) = 0;
        p += 0x10;
    } while ((int32_t)p < 0x536cdc);
}

/* 0x4a95e0 FUN_004a95e0 scalar deleting variant of 0x4a9600 */
void f4a95e0(uint32_t self, uint8_t param_1) {
    f4a9600(self);
    if ((param_1 & 1) != 0) lib_004d2b68(self);
}

/* 0x4a9a90 FUN_004a9a90 thiscall: appends a 16-byte record to a growable table (+4 count, +8 capacity, +0xc buffer) */
void f4a9a90(uint32_t self, uint32_t param_1) {
    int32_t count = MI32(self + 4);
    uint32_t buf, src, dst, n;
    int32_t inc;
    if (MI32(self + 8) == count) {
        inc = count / 2 + 10;
        if (inc > 100) inc = 100;
        M32(self + 8) = (uint32_t)(inc + count);
        buf = lib_alloc((uint32_t)(inc + count) * 0x10);
        if (M32(self + 0xc) != 0) {
            src = M32(self + 0xc);
            dst = buf;
            for (n = ((uint32_t)count & 0xfffffff) << 2; n != 0; n--) {
                M32(dst) = M32(src);
                src += 4;
                dst += 4;
            }
            lib_free(M32(self + 0xc));
        }
        M32(self + 0xc) = buf;
    }
    buf = M32(self + 0xc) + (uint32_t)MI32(self + 4) * 0x10;
    M32(buf) = M32(param_1);
    M32(buf + 4) = M32(param_1 + 4);
    M32(buf + 8) = M32(param_1 + 8);
    M32(buf + 0xc) = M32(param_1 + 0xc);
    M32(self + 4) = (uint32_t)(MI32(self + 4) + 1);
}

/* 0x4a9b30 FUN_004a9b30 thiscall constructor: base ctor, vtable 0x4ee214, defaults, then 0x4a9530 */
void f4a9b30(uint32_t self) {
    f4ac0e0(self);              /* base constructor, object in ECX (Ghidra prints no argument) */
    M32(self) = 0x4ee214;
    f4a9530();
    M32(self + 0x18) = 0x42c80000;
    M32(self + 0x1c) = 1;
    M32(self + 0x10) = 160000;
    M32(self + 0x14) = 0x28;
    M32(self + 0xc) = 0;
    M32(self + 8) = 0x3f800000;
    M32(0x237b7e8) = 0;
    M32(0x237b7f8) = 0;
    M32(0x237b808) = 0;
}

/* 0x4a9bc0 FUN_004a9bc0 scalar deleting variant of 0x4a9be0 */
void f4a9bc0(uint32_t self, uint8_t param_1) {
    f4a9be0(self);
    if ((param_1 & 1) != 0) lib_004d2b68(self);
}

/* 0x4a9be0 FUN_004a9be0 thiscall: vtable 0x4ee214, base reset 0x4ac1e0 */
void f4a9be0(uint32_t self) {
    M32(self) = 0x4ee214;
    f4ac1e0(self);
}

/* 0x4aa020 FUN_004aa020 thiscall: offsets by the origin of the object (+0xd0..+0xd8), projects, then 0x4aa0d0 */
void f4aa020(uint32_t self, float param_1, float param_2, float param_3, uint32_t param_4, uint32_t param_5) {
    uint32_t iv = M32(self + 4);
    param_1 = param_1 - MF(iv + 0xd0);
    param_2 = param_2 - MF(iv + 0xd4);
    param_3 = param_3 - MF(iv + 0xd8);
    MF(SCR) = param_1;
    MF(SCR + 4) = param_2;
    MF(SCR + 8) = param_3;
    f4abb50(SCR, SCR + 4, SCR + 8);   /* the three floats are written back through the arena scratch */
    param_1 = MF(SCR);
    param_2 = MF(SCR + 4);
    param_3 = MF(SCR + 8);
    f4aa0d0(self, param_1, param_2, param_3, param_4, param_5);
}

/* 0x4aa3b0 FUN_004aa3b0 thiscall: emits one sprite; FUN_004a2060 gives the handle, FUN_004a2660 the 12-byte scratch */
void f4aa3b0(uint32_t self, uint32_t param_1, int32_t param_2, int32_t param_3, uint32_t param_4, float param_5) {
    uint32_t h = f4a2060(param_1);
    if (h != 0) {
        f4a2500(h);
        f4a2660(h, SCR + 0x40);
        MF(self + 0x24) = (float)param_2;
        M32(self + 0x2c) = param_4;
        MF(self + 0x28) = (float)param_3;
        MF(self + 0x30) = param_5 * 0.5f;
        MF(self + 0x34) = param_5 * 0.5f;
        f4ac1f0(self);
        if ((M8(self + 0x1c) & 0x20) != 0) {
            M32(self + 0x3c) = (M32(self + 0x3c) >> 1) & 0x7f7f7f7f;
            MF(self + 0x30) = MF(self + 0x30) * 3.0f;
            MF(self + 0x34) = MF(self + 0x34) * 0.2f;
            f4ac1f0(self);
        }
    }
}

/* 0x4aa5d0 FUN_004aa5d0 plane value: p1[2]*p4 + p1[1]*p3 + p1[0]*p2 + p1[3], returned on the FPU stack (float10) */
long double f4aa5d0(uint32_t param_1, float param_2, float param_3, float param_4) {
    return (long double)param_4 * (long double)MF(param_1 + 8)
         + (long double)param_3 * (long double)MF(param_1 + 4)
         + (long double)param_2 * (long double)MF(param_1)
         + (long double)MF(param_1 + 12);
}

/* 0x4a9010 FUN_004a9010 particle and sprite update step. Read from objdump 0x4a9010..0x4a9498.
   Constants from .rdata: 0x4edd1c 0.005, 0x4edd0c 51.2, 0x4edce4 0.01953125, 0x4edf14 -0.2, 0x4eddb8 0.25,
   0x4ede64 -0.5, 0x4ee1e8 (double) 0.05. Particle records are those of pool A. */
void f4a9010(void) {
    uint32_t idx = (uint32_t)(MI32(0x2378c54) >> 5) & 0xff;
    float wx = (float)((double)(int32_t)(M32(0x2384c60 + idx * 8) + M32(0x2399868)) * (double)0.005f);
    float wy = (float)((double)(int32_t)(M32(0x2384c64 + idx * 8) + M32(0x239986c)) * (double)0.005f);
    uint32_t p = M32(0x2378a74), n, i;
    while (p != 0) {
        if (MI32(p + 0x48) <= MI32(0x2378c54)) {
            f4a8ec0(p);
        } else {
            int32_t kind;
            double t;
            float s;
            uint32_t flags;
            MF(p + 0x4c) = (float)((double)MF(p + 0x58) + (double)MF(p + 0x4c));
            MF(p + 0x50) = (float)((double)MF(p + 0x5c) + (double)MF(p + 0x50));
            MF(p + 0x54) = (float)((double)MF(p + 0x60) + (double)MF(p + 0x54));
            kind = MI32(p + 0x70);
            if (kind == 0x20) {
                M32(p + 0x20) = M32(p + 0x20) + 1;
            } else if (kind == 0x28 || kind == 0x29) {
                int16_t ix, iy, iz;
                int32_t ground;
                M32(p + 0x48) = M32(p + 0x48) + 1;
                ix = (int16_t)ftol32((double)MF(p + 8) * (double)51.2f);
                iy = (int16_t)ftol32((double)MF(p + 0xc) * (double)51.2f);
                iz = (int16_t)ftol32((double)MF(p + 0x10) * (double)51.2f);
                ground = (int32_t)f401540(ix, iz, M32(0x2398518));
                if ((int32_t)iy > ground) {
                    M32(p + 0x48) = M32(p + 0x48) - 1;
                    if (MI32(p + 0x48) > MI32(0x2378c54) + 1) {
                        MF(p + 0xc) = (float)((double)ground * (double)0.01953125f);
                        if (kind == 0x29) {
                            MF(p + 0x50) = (float)((double)MF(p + 0x50) * (double)-0.2f);
                            MF(p + 0x54) = (float)((double)MF(p + 0x54) * (double)0.25f);
                        } else {
                            MF(p + 0x50) = (float)((double)MF(p + 0x50) * (double)-0.5f);
                        }
                    }
                }
                if (MI32(p + 0x48) > MI32(0x2378c54) + 1) {
                    for (i = 0; i < 4; i++) {
                        n = f4a8e60();
                        if (n == 0) continue;
                        M32(n + 0x48) = M32(0x2378c54) + 10;
                        MF(n + 8) = (float)((double)(int32_t)i * MF(p + 0x4c) * (double)0.25f + MF(p + 8));
                        MF(n + 0xc) = (float)((double)(int32_t)i * MF(p + 0x50) * (double)0.25f + MF(p + 0xc));
                        MF(n + 0x10) = (float)((double)(int32_t)i * MF(p + 0x54) * (double)0.25f + MF(p + 0x10));
                        M32(n + 0x20) = 0xf;
                        if (kind == 0x29) {
                            M32(n + 0x14) = 0x3ecccccd;
                            M32(n + 0x18) = 0x3ecccccd;
                            M8(n + 0x1f) = 0x28;
                            M8(n + 0x1e) = M8(0x51a448 + M32(p + 0x74) * 3);
                            M8(n + 0x1d) = M8(0x51a449 + M32(p + 0x74) * 3);
                            M8(n + 0x1c) = M8(0x51a44a + M32(p + 0x74) * 3);
                            M32(n + 0x4c) = 0; M32(n + 0x50) = 0; M32(n + 0x54) = 0;
                            M32(n + 0x64) = 0xbca3d70a; M32(n + 0x68) = 0xbca3d70a;
                            M8(n + 0x6f) = 0xfc;
                        } else {
                            M32(n + 0x14) = 0x3f666666;
                            M32(n + 0x18) = 0x3f666666;
                            M8(n + 0x1f) = 0xa0;
                            M8(n + 0x1e) = 0x3c;
                            M8(n + 0x1d) = 0x41;
                            M8(n + 0x1c) = 0x46;
                            M32(n + 0x4c) = 0; M32(n + 0x50) = 0; M32(n + 0x54) = 0;
                            M32(n + 0x64) = 0xbd4ccccd; M32(n + 0x68) = 0xbd4ccccd;
                            M8(n + 0x6f) = 0xf0;
                        }
                        M8(n + 0x6e) = 0; M8(n + 0x6d) = 0; M8(n + 0x6c) = 0;
                        M32(n + 0x70) = 0;
                        f4a8e80((int32_t)n);
                    }
                }
            }
            t = (double)MF(p + 0x4c) + (double)MF(p + 8);
            flags = M32(p + 0x78);
            MF(p + 8) = (float)t;
            MF(p + 0xc) = (float)((double)MF(p + 0xc) + (double)MF(p + 0x50));
            s = (float)((double)MF(p + 0x54) + (double)MF(p + 0x10));
            MF(p + 0x10) = s;
            if (flags & 1) {
                MF(p + 8) = (float)(t + (double)wx);
                MF(p + 0x10) = (float)((double)s + (double)wy);
            } else if (flags & 2) {
                MF(p + 8) = (float)(t + (double)wx * 0.05);
                MF(p + 0x10) = (float)((double)wy * 0.05 + (double)s);
            }
            M8(p + 0x1f) = (uint8_t)(M8(p + 0x1f) + M8(p + 0x6f));
            MF(p + 0x14) = (float)((double)MF(p + 0x64) + (double)MF(p + 0x14));
            M8(p + 0x1e) = (uint8_t)(M8(p + 0x1e) + M8(p + 0x6e));
            MF(p + 0x18) = (float)((double)MF(p + 0x68) + (double)MF(p + 0x18));
            M8(p + 0x1d) = (uint8_t)(M8(p + 0x1d) + M8(p + 0x6d));
            M8(p + 0x1c) = (uint8_t)(M8(p + 0x1c) + M8(p + 0x6c));
        }
        p = M32(p + 4);
    }
    M32(M32(0x2378a6c) + 0x140) = M32(0x2378a74);
    for (p = M32(0x2378a7c); p != 0; p = M32(p + 4)) {
        if (MI32(p + 0x48) <= MI32(0x2378c54)) f4a8f70((int32_t)p);
        else M32(p + 0x20) = (M32(p + 0x20) + 1) & 7;
    }
    M32(M32(0x2378a70) + 0x140) = M32(0x2378a7c);
}

/* 0x4a9530 FUN_004a9530 sine table at 0x2378fd8: fsin recurrence (float10 path not settled) */
/* Fills 5120 words once (flag byte 0x237b7d8). Angle c starts at 0.0 and grows by step = pi * 2^-11
   (0x4ee1f4 * 0x4ee200, both float constants); entry = (int16)(int64)(sin(c) * 32767.0). Operands read from
   objdump 0x4a9530..0x4a9574: the stack holds [c, step] and `fadd st,st(1)` adds the step after each store. */
void f4a9530(void) {
    if (M8(0x237b7d8) == 0) {
        /* constants of the EXE image: 0x4ee1f4 = pi as float, 0x4ee200 = 2^-11, 0x4edaa0 = 0.0 */
        double step = (double)3.1415927410125732f * (double)0.00048828125f;
        double c = 0.0;
        uint32_t p = 0x2378fd8u;
        do {
            M16(p) = (uint16_t)(int64_t)(sin(c) * 32767.0);
            p += 2;
            c = c + step;
        } while (p < 0x237b7d8u);
        M8(0x237b7d8) = 1;
    }
}
/* 0x4a95a0 FUN_004a95a0: returns its argument with the bytes swapped, as a float (bswap then fld) */
float f4a95a0(uint32_t v) {
    union { uint32_t u; float f; } x;
    x.u = (v >> 24) | ((v >> 8) & 0xff00) | ((v << 8) & 0xff0000) | (v << 24);
    return x.f;
}

/* 0x4a9680 FUN_004a9680 thiscall: reads a chunked big-endian file and adds its 12-byte points (tags at
   0x536dbc, 0x536db4, 0x536dac). The file object and the buffers are stack objects in the original; here they
   are arena scratch. The SEH frame is not reconstructed. */
uint32_t f4a9680(uint32_t self, uint32_t param_1, uint32_t param_2) {
    uint32_t file = SCR + 0x100, tag = SCR + 0x200, len = SCR + 0x204, v = SCR + 0x210, rec = SCR + 0x220;
    int32_t size, n, cnt;
    lib_00401000(file, param_2);
    if (lib_00401190(file, param_1, 0) == 0) {
        lib_00401070(file);
        return 0;
    }
    size = lib_00401280(file);
    if (size >= 0x20) {
        lib_00401080(file, tag, 4);
        if (lib_strncmp(tag, 0x536dbc, 4) == 0) {
            lib_00401080(file, len, 4);
            if ((int32_t)f4a9580(M32(len)) == size - 8 && lib_00401080(file, tag, 4) == 4
                    && lib_strncmp(tag, 0x536db4, 4) == 0) {
                while (lib_004012b0(file) == 0) {
                    lib_00401080(file, tag, 4);
                    lib_00401080(file, len, 4);
                    n = (int32_t)f4a9580(M32(len));
                    if (n < 1) break;
                    if (lib_strncmp(tag, 0x536dac, 4) == 0) {
                        cnt = n / 0xc;
                        if (cnt < 1) break;
                        n -= cnt * 0xc;
                        do {
                            lib_00401080(file, v, 0xc);
                            MF(rec) = f4a95a0(M32(v));
                            MF(rec + 4) = f4a95a0(M32(v + 4));
                            MF(rec + 8) = f4a95a0(M32(v + 8));
                            M32(rec + 0xc) = 0;
                            f4a9a90(self, rec);
                        } while (--cnt != 0);
                    }
                    if (n < 0) break;
                    if (n > 0) lib_00401230(file, n, 1);
                }
            }
        }
    }
    lib_004011f0(file);
    lib_00401070(file);
    return 1;
}

/* 0x4a98c0 FUN_004a98c0 thiscall: reads a count and that many 16-byte records from a file */
uint32_t f4a98c0(uint32_t self, uint32_t param_1, uint32_t param_2) {
    uint32_t file = SCR + 0x100, count = SCR + 0x200, rec = SCR + 0x220;
    lib_00401000(file, param_2);
    if (lib_00401190(file, param_1, 0) == 0) {
        lib_00401070(file);
        return 0;
    }
    M32(count) = param_2;              /* the original reads the count over its second argument */
    lib_00401080(file, count, 4);
    for (; MI32(count) > 0; M32(count) = M32(count) - 1) {
        lib_00401080(file, rec, 0x10);
        f4a9a90(self, rec);
    }
    lib_00401070(file);
    return 1;
}

/* 0x4a9cd0 FUN_004a9cd0 thiscall: draws a ring of 32 segments for a point, faded by distance. Constants:
   0x4edd08 0.5, 0x4ee220 2^-15, 0x4ee21c 500, 0x4edda8 200, 0x4edab4 255, 0x4ee218 1/300. */
void f4a9cd0(uint32_t self, float param_1, float param_2, float param_3, uint32_t param_4) {
    uint32_t handle, saved, flags, cam, i, color;
    int32_t alpha = 0xff, k;
    float scale, dx, dy;
    double z, s;
    MF(SCR + 0x300) = param_1;
    MF(SCR + 0x304) = param_2;
    MF(SCR + 0x308) = param_3;
    if (f4abc00(M32(self + 4), SCR + 0x300, SCR + 0x304, SCR + 0x308) == 0) return;
    param_1 = MF(SCR + 0x300);
    param_2 = MF(SCR + 0x304);
    param_3 = MF(SCR + 0x308);
    handle = f4a2500(0);
    saved = f4a22e0(3) & 0xff;
    flags = M32(self + 0x1c);
    s = MF(self + 0x18);
    if (flags & 0x10) s = s * (double)MF(M32(self + 4) + 0xe8);
    scale = (float)(s * (double)0.5f * (double)3.0517578125e-05f);
    z = (double)param_3 + (double)MF(self + 0xc);
    if (z < 1.0) z = 1.0;
    cam = M32(self + 4);
    dx = (float)((double)param_1 - (double)MF(cam + 0xb0));
    dy = (float)((double)param_2 - (double)MF(cam + 0xb4));
    if (flags & 4) {
        int32_t a, b;
        float dist;
        a = ftol32((double)dx + MF(cam + 0xb0)) - ((ftol32(MF(cam + 0xb0)) * 2) >> 1);
        b = ftol32((double)dy + MF(cam + 0xb4)) - ((ftol32(MF(cam + 0xb4)) * 2) >> 1);
        dist = (float)sqrt((double)b * b + (double)a * a);
        if (dist > 500.0f) alpha = 0;
        else if (dist > 200.0f)
            alpha = 0xff - ftol32(((double)dist - 200.0f) * (double)255.0f * (double)0.0033333334f);
    } else if (flags & 8) {
        int32_t m = MI32(self + 0x10);
        int32_t v = (int32_t)((uint32_t)m - (uint32_t)ftol32((double)dy * dy + (double)dx * dx));
        if (v < 0) v = 0;
        alpha = (int32_t)(((uint32_t)v << 8) - (uint32_t)v) / m;
    }
    MF(0x237b7e4) = (float)z;
    MF(0x237b7f4) = (float)z;
    MF(0x237b804) = (float)z;
    color = scale_rgba(param_4, alpha);
    M32(0x237b7e8) = color;
    MF(0x237b7dc) = param_1;
    MF(0x237b7e0) = param_2;
    MF(0x237b7fc) = (float)((double)(int16_t)M16(M32(0x536da4)) * scale + param_1);
    MF(0x237b800) = (float)((double)(int16_t)M16(M32(0x536da8)) * scale + param_2);
    i = 0;
    for (k = 0x20; k != 0; k--) {
        M32(0x237b7ec) = M32(0x237b7fc);
        M32(0x237b7f0) = M32(0x237b800);
        i = (i + 0x80) & 0xfff;
        MF(0x237b7fc) = (float)((double)(int16_t)M16(M32(0x536da4) + i * 2) * scale + param_1);
        MF(0x237b800) = (float)((double)(int16_t)M16(M32(0x536da8) + i * 2) * scale + param_2);
        f4a1b20(0x237b7dc, 3);
    }
    if (M8(self + 0x1c) & 2) {
        uint32_t a2 = f4aa200(self, dx, dy);
        f4aa2d0(self, ftol32(param_1), ftol32(param_2), dx, dy, (int32_t)a2);
    }
    f4a2500(handle);
    f4a22e0(saved);
}

/* 0x4aa0d0 FUN_004aa0d0 thiscall: projects a world point with the matrix of FUN_004a2030 and draws the sprite
   and/or the flare row (flags 1 and 2 of self+0x1c) */
void f4aa0d0(uint32_t self, float param_1, float param_2, float param_3, uint32_t param_4, uint32_t param_5) {
    uint32_t m = SCR + 0x400, alpha;
    float x, y;
    double k;
    int32_t sx, sy;
    if (param_3 < 0.1f || param_3 == 0.1f) return;
    f4a2030(m);
    k = (double)1.0f / (double)param_3;
    x = (float)((double)MF(m) * k * (double)param_1);
    y = (float)((double)MF(m + 4) * k * (double)param_2);
    sx = ftol32((double)MF(m + 0x10) + (double)x);
    sy = ftol32((double)MF(m + 0x14) + (double)y);
    alpha = f4aa200(self, x, y);
    if (M8(self + 0x1c) & 1) {
        float z = (float)((double)param_3 + (double)MF(self + 0xc));
        union { float f; uint32_t u; } zz;
        M32(self + 0x3c) = scale_rgba(param_5, (int32_t)alpha);
        zz.f = z;
        f4aa3b0(self, param_4, sx, sy, zz.u, MF(self + 0x18));
    }
    if (M8(self + 0x1c) & 2) f4aa2d0(self, sx, sy, x, y, (int32_t)alpha);
}

/* 0x4aa200 FUN_004aa200 thiscall: brightness (0..0x100) of a point by the mode bits 4 (screen edge) and
   8 (distance) of self+0x1c */
uint32_t f4aa200(uint32_t self, float a, float b) {
    uint32_t cam = M32(self + 4), flags;
    int32_t i1, i2, i3, i4;
    i1 = ftol32((double)a + MF(cam + 0xb0));
    i2 = ftol32((double)b + MF(cam + 0xb4));
    i3 = (int32_t)((uint32_t)ftol32(MF(cam + 0xb0)) * 2u);
    i4 = (int32_t)((uint32_t)ftol32(MF(cam + 0xb4)) * 2u);
    flags = M32(self + 0x1c);
    if (flags & 4) {
        int32_t low = (i2 < i1) ? i2 : i1;
        int32_t d;
        if (i3 - i1 < low) low = i3 - i1;
        if (i4 - i2 < low) low = i4 - i2;
        if (low < 0) low = 0;
        d = MI32(self + 0x14);
        if (low < d) return (uint32_t)((int32_t)((uint32_t)low << 8) / d) & 0xff;
    } else if (flags & 8) {
        int32_t m = MI32(self + 0x10);
        int32_t v = (int32_t)((uint32_t)m - (uint32_t)ftol32((double)a * a + (double)b * b));
        if (v < 0) v = 0;
        return (uint32_t)((int32_t)(((uint32_t)v << 8) - (uint32_t)v) / m);
    }
    return 0x100;
}

/* 0x4aa2d0 FUN_004aa2d0 thiscall: 14 flare sprites on the line through the screen centre; rows of 16 bytes
   at 0x536dc8 (factor, size, image, colour bytes). 0x4edd5c is -2.0. */
void f4aa2d0(uint32_t self, int32_t x, int32_t y, float dx, float dy, int32_t alpha) {
    float cx = (float)((double)dx * (double)-2.0f), cy = (float)((double)dy * (double)-2.0f);
    float fx = (float)x, fy = (float)y;
    uint32_t row;
    for (row = 0x536dc8; (int32_t)row < 0x536ea8; row += 0x10) {
        int32_t px = ftol32((double)cx * MF(row) + fx);
        int32_t py = ftol32((double)cy * MF(row) + fy);
        uint32_t color = (uint32_t)(((M8(row + 0xc) * alpha) >> 8) & 0xff) << 24
                       | (uint32_t)(((M8(row + 0xd) * alpha) >> 8) & 0xff) << 16
                       | (uint32_t)(((M8(row + 0xe) * alpha) >> 8) & 0xff) << 8
                       | (uint32_t)(((M8(row + 0xf) * alpha) >> 8) & 0xff);
        M32(self + 0x3c) = color;
        f4aa3b0(self, M32(row + 8), px, py, M32(self + 8), (float)MI32(row + 4));
    }
}

/* 0x4aa490 FUN_004aa490 thiscall: builds the four side planes of the view from the projection of
   FUN_004a2030 and copies the camera matrix and position from `param_1` */
void f4aa490(uint32_t self, int32_t param_1) {
    uint32_t m = SCR + 0x500, i;
    float b0, b4, b10, v, inv4;
    double inv, t1;
    f4a2030(m);
    b0 = MF(m); b4 = MF(m + 4); b10 = MF(m + 0x10);
    M32(self + 8) = 0; M32(self + 0x10) = 0; M32(self + 0x18) = 0; M32(self + 0x20) = 0;
    M32(self + 0x24) = 0; M32(self + 0x30) = 0; M32(self + 0x34) = 0;
    t1 = (double)(float)((double)b10 * b10);
    inv = (double)1.0f / sqrt((double)b0 * b0 + t1);
    MF(self + 4) = (float)((double)b0 * inv);
    MF(self + 0xc) = (float)(inv * (double)b10);
    v = (float)(((double)b10 + b10) - (double)b10);
    inv = (double)1.0f / sqrt((double)-b0 * -b0 + (double)v * v);
    MF(self + 0x14) = (float)((double)-b0 * inv);
    MF(self + 0x1c) = (float)(inv * (double)v);
    inv = (double)1.0f / sqrt((double)b4 * b4 + t1);
    MF(self + 0x28) = (float)((double)b4 * inv);
    MF(self + 0x2c) = (float)(inv * (double)b10);
    inv4 = (float)((double)1.0f / sqrt((double)v * v + (double)b4 * b4));
    MF(self + 0x38) = (float)((double)inv4 * (double)-b4);
    MF(self + 0x3c) = (float)((double)inv4 * (double)v);
    M32(self + 0x40) = 0;
    for (i = 0; i < 9; i++) M32(self + 0x50 + i * 4) = M32((uint32_t)param_1 + 0x7c + i * 4);
    M32(self + 0x44) = M32((uint32_t)param_1 + 0xd0);
    M32(self + 0x48) = M32((uint32_t)param_1 + 0xd4);
    M32(self + 0x4c) = M32((uint32_t)param_1 + 0xd8);
}

/* 0x4aa5f0 FUN_004aa5f0 thiscall: is the sphere (p1,p2,p3, radius p4) inside the near plane and the four
   side planes? */
uint32_t f4aa5f0(uint32_t self, float param_1, float param_2, float param_3, float param_4) {
    uint32_t v = SCR + 0x600, plane;
    MF(v) = (float)((double)param_1 - MF(self + 0x44));
    MF(v + 4) = (float)((double)param_2 - MF(self + 0x48));
    MF(v + 8) = (float)((double)param_3 - MF(self + 0x4c));
    f4a2fb0(v, v + 4, v + 8, self + 0x50);
    if ((double)MF(v + 8) + param_4 < 0.0) return 0;
    for (plane = self + 4; plane <= self + 0x34; plane += 0x10)
        if (f4aa5d0(plane, MF(v), MF(v + 4), MF(v + 8)) + (long double)param_4 < 0.0L) return 0;
    return 1;
}
