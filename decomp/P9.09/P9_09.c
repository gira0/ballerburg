/* P9.09: C skeleton. Write the bodies; keep the signatures unless the explanation says otherwise.
   Reference: extracted_out/decomp/functions/<address>.c (Ghidra). Original bugs keep their
   code and carry an ORIGINAL BUG comment (docs/original-bugs.md). */
#include "arena.h"
#include "protos.h"

/* Procedures outside this module, declared for L1 (not game code of P9.09). */
void f4a5170(void);   /* FUN_004a5170, called by f44e360 */
void f438f80(void);   /* FUN_00438f80 */
void f40ceb0(void);   /* FUN_0040ceb0 */
void f481a00(int32_t);/* FUN_00481a00 */
void f4a1e40(int32_t, int32_t, int32_t, int32_t, int32_t, int32_t);  /* FUN_004a1e40, draw rect */
void f4a2500(uint32_t);  /* FUN_004a2500 */
uint32_t f499af0(void);  /* FUN_00499af0, allocates an event record */
void f499b40(uint32_t); /* FUN_00499b40 */
void f4a25c0(int32_t, int32_t, int32_t, int32_t, int32_t, int32_t, int32_t, int32_t); /* FUN_004a25c0 */

/* Element width of table 0x51a644 (screen width per mode) is not settled (16 or 32 bits, see the explanation
   notes). Read as 16 bits here; a flag for the vectors. */
static uint32_t screen_entry(void) { return M16(0x51a644u + 2u * M32(0x2191e70u)); }
/* Block of the local screen layout: 0x51f700 when the entry is 640, else 0x5205b0 (Ghidra puVar). */
static uint32_t sel_block(void) { return screen_entry() == 0x280 ? 0x51f700u : 0x5205b0u; }

/* 0x44d3a0  Ghidra FUN_0044d3a0  reference: functions/0x44d3a0.c */
float f44d3a0(int32_t param_1, int32_t param_2, int32_t param_3, int32_t param_4) {
    TODO_BODY();
}

/* 0x44d500  Ghidra FUN_0044d500  reference: functions/0x44d500.c */
uint32_t f44d500(void) {
    TODO_BODY();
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
    TODO_BODY();
}

/* 0x44e850  Ghidra FUN_0044e850  reference: functions/0x44e850.c */
uint32_t f44e850(void) {
    TODO_BODY();
}

/* 0x44f2a0  Ghidra FUN_0044f2a0  reference: functions/0x44f2a0.c */
uint32_t f44f2a0(int32_t param_1, int32_t param_2, int32_t param_3) {
    TODO_BODY();
}

/* 0x451310  Ghidra FUN_00451310  reference: functions/0x451310.c */
void f451310(uint32_t param_1, uint32_t param_2) {
    TODO_BODY();
}

/* 0x4513d0  Ghidra FUN_004513d0  reference: functions/0x4513d0.c */
void f4513d0(void) {
    TODO_BODY();
}

/* 0x4517a0  Ghidra FUN_004517a0  reference: functions/0x4517a0.c */
void f4517a0(void) {
    TODO_BODY();
}

/* 0x451e70  Ghidra FUN_00451e70  reference: functions/0x451e70.c */
void f451e70(void) {
    TODO_BODY();
}

/* 0x452480  Ghidra FUN_00452480  reference: functions/0x452480.c */
void f452480(void) {
    TODO_BODY();
}

/* 0x453f90  Ghidra FUN_00453f90  reference: functions/0x453f90.c */
uint32_t f453f90(int32_t param_1) {
    TODO_BODY();
}

/* 0x453fb7  Ghidra FUN_00453fb7  reference: functions/0x453fb7.c */
uint32_t f453fb7(void) {
    TODO_BODY();
}

/* 0x454880  Ghidra FUN_00454880  reference: functions/0x454880.c */
void f454880(void) {
    TODO_BODY();
}

/* 0x454b50  Ghidra FUN_00454b50  reference: functions/0x454b50.c */
void f454b50(void) {
    TODO_BODY();
}

/* 0x4554a0  Ghidra FUN_004554a0  reference: functions/0x4554a0.c */
void f4554a0(void) {
    TODO_BODY();
}

/* 0x455a00  Ghidra FUN_00455a00  reference: functions/0x455a00.c */
void f455a00(void) {
    TODO_BODY();
}

/* 0x455c70  Ghidra FUN_00455c70  reference: functions/0x455c70.c */
void f455c70(void) {
    TODO_BODY();
}

/* 0x4563d0  Ghidra FUN_004563d0  reference: functions/0x4563d0.c */
void f4563d0(void) {
    TODO_BODY();
}

/* 0x456c40  Ghidra FUN_00456c40  reference: functions/0x456c40.c */
void f456c40(void) {
    TODO_BODY();
}

/* 0x4580b0  Ghidra FUN_004580b0  reference: functions/0x4580b0.c */
void f4580b0(void) {
    TODO_BODY();
}

/* 0x458ae0: no body in the dump (external or thunk); not written here. */

/* 0x458ae0  Ghidra FUN_00458ae0  reference: functions/0x458ae0.c
   Added by hand: the skeleton generator did not emit this function (123 lines, text drawing). */
void f458ae0(uint32_t param_1, int32_t param_2, int32_t param_3, int32_t param_4, uint32_t param_5,
             int32_t param_6, int32_t param_7) {
    TODO_BODY();
}

/* 0x458d70  Ghidra FUN_00458d70  reference: functions/0x458d70.c */
void f458d70(void) {
    TODO_BODY();
}

/* 0x4598c0  Ghidra FUN_004598c0  reference: functions/0x4598c0.c */
void f4598c0(void) {
    TODO_BODY();
}

/* 0x459cc0  Ghidra FUN_00459cc0  reference: functions/0x459cc0.c */
void f459cc0(int32_t param_1, int32_t param_2, int32_t param_3, int32_t param_4) {
    TODO_BODY();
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
    TODO_BODY();
}

/* 0x45a890  Ghidra FUN_0045a890  reference: functions/0x45a890.c */
void f45a890(void) {
    TODO_BODY();
}

/* 0x45aaf0  Ghidra FUN_0045aaf0  reference: functions/0x45aaf0.c */
void f45aaf0(void) {
    TODO_BODY();
}

/* 0x45ae70  Ghidra FUN_0045ae70  reference: functions/0x45ae70.c */
void f45ae70(void) {
    TODO_BODY();
}

/* 0x45b450  Ghidra FUN_0045b450  reference: functions/0x45b450.c */
void f45b450(void) {
    TODO_BODY();
}

/* 0x45b5f0  Ghidra FUN_0045b5f0  reference: functions/0x45b5f0.c */
void f45b5f0(void) {
    TODO_BODY();
}

/* 0x45b880  Ghidra FUN_0045b880  reference: functions/0x45b880.c */
void f45b880(void) {
    uint32_t i = M32(0x2191e74u) * 4u;   /* DAT_02191e74 * 4 */
    int32_t x0 = MI32(0x51cad8u + i), y0 = MI32(0x51caf0u + i);
    f459cc0(x0, y0, MI32(0x51cb08u + i) - x0, MI32(0x51cb20u + i) - y0);
}

/* 0x45b8c0  Ghidra FUN_0045b8c0  reference: functions/0x45b8c0.c */
void f45b8c0(void) {
    TODO_BODY();
}

/* 0x45bac0  Ghidra FUN_0045bac0  reference: functions/0x45bac0.c */
uint32_t f45bac0(void) {
    TODO_BODY();
}

/* 0x45dcc0  Ghidra FUN_0045dcc0  reference: functions/0x45dcc0.c */
uint32_t f45dcc0(int32_t param_1) {
    /* Returns 0 when the flag of control param_1 is already 1, else calls f40ceb0, stores the byte at
       param_1+0x2c in DAT_0239bd71 and calls f481a00(2). */
    if (M8(0x560800u + (uint32_t)M32((uint32_t)param_1 + 0x2c)) == 1) return 0;
    f40ceb0();
    M8(0x239bd71u) = M8((uint32_t)param_1 + 0x2c);
    f481a00(2);
    return 1;
}

/* 0x45f060  Ghidra FUN_0045f060  reference: functions/0x45f060.c */
void f45f060(void) {
    TODO_BODY();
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

