/* P9.09: C skeleton. Write the bodies; keep the signatures unless the explanation says otherwise.
   Reference: extracted_out/decomp/functions/<address>.c (Ghidra). Original bugs keep their
   code and carry an ORIGINAL BUG comment (docs/original-bugs.md). */
#include "arena.h"
#include "protos.h"

/* Procedures outside this module, declared for L1 (not game code of P9.09). */
void f4a5170(void);   /* FUN_004a5170, called by f44e360 */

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
    TODO_BODY();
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
    TODO_BODY();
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
    TODO_BODY();
}

/* 0x45f060  Ghidra FUN_0045f060  reference: functions/0x45f060.c */
void f45f060(void) {
    TODO_BODY();
}

/* 0x45f760  Ghidra FUN_0045f760  reference: functions/0x45f760.c */
void f45f760(void) {
    TODO_BODY();
}

