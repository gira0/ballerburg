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
void f4a2500(uint32_t a);
void f4a2660(uint32_t a, uint32_t b);
void f4a1b20(uint32_t a, int32_t b);
void f4ac0e0(uint32_t self);
void f4ac1e0(uint32_t self);
void f4ac1f0(uint32_t self);
void f4abb50(uint32_t a, uint32_t b, uint32_t c);
void f4abc00(uint32_t a, uint32_t b, uint32_t c);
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
void f4a8e60(void) {
    uint32_t p;
    if (M32(0x2378a78) == 0) return;
    p = M32(0x2378a78);
    M32(0x2378a78) = M32(p + 0x44);
    M32(p + 0x78) = 0;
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

/* ---- bodies not written yet (trap when run) ---- */

/* 0x4a9010 FUN_004a9010 particle and sprite update step: float math, __ftol, calls FUN_00401540 and FUN_004a8e60/80 */
void f4a9010(void) { TODO_BODY(); }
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
/* 0x4a95a0 FUN_004a95a0 returns its input in EAX (register passthrough, no C form yet) */
uint32_t f4a95a0(void) { TODO_BODY(); return 0; }
/* 0x4a9680 FUN_004a9680 loads a resource file, parses chunks via FUN_00401xxx and FUN_004a9a90 */
uint32_t f4a9680(uint32_t param_1, uint32_t param_2) { TODO_BODY(); return 0; }
/* 0x4a98c0 FUN_004a98c0 loads a list of 16-byte records via FUN_004a9a90 */
uint32_t f4a98c0(uint32_t param_1, int32_t param_2) { TODO_BODY(); return 0; }
/* 0x4a9cd0 FUN_004a9cd0 particle emit: FUN_004abc00, FUN_004a2500, FUN_004a22e0, FUN_004a1b20, float10 */
void f4a9cd0(uint32_t self, float param_1, float param_2, float param_3, uint32_t param_4) { TODO_BODY(); }
/* 0x4aa0d0 FUN_004aa0d0 projected emit: FUN_004a2030, FUN_004aa200, FUN_004aa3b0 */
void f4aa0d0(uint32_t self, float param_1, float param_2, float param_3, uint32_t param_4, uint32_t param_5) { TODO_BODY(); }
/* 0x4aa200 FUN_004aa200 brightness of a point from the object's mode bits (uses __ftol) */
uint32_t f4aa200(uint32_t self) { TODO_BODY(); return 0; }
/* 0x4aa2d0 FUN_004aa2d0 loop over the table at 0x536dc8 calling FUN_004aa3b0 */
void f4aa2d0(uint32_t self) { TODO_BODY(); }
/* 0x4aa490 FUN_004aa490 frame setup from a 3x3 basis (FUN_004a2030, SQRT) */
void f4aa490(uint32_t self, int32_t param_1) { TODO_BODY(); }
/* 0x4aa5f0 FUN_004aa5f0 point-in-frustum test: FUN_004a2fb0 and FUN_004aa5d0 */
uint32_t f4aa5f0(uint32_t self, float param_1, float param_2, float param_3, float param_4) { TODO_BODY(); return 0; }
