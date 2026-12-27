/* P9.13: C skeleton. Write the bodies; keep the signatures unless the explanation says otherwise.
   Reference: extracted_out/decomp/functions/<address>.c (Ghidra). Original bugs keep their
   code and carry an ORIGINAL BUG comment (docs/original-bugs.md). */
#include "arena.h"
#include "protos.h"
#include <math.h>
int32_t f4a1a60(uint32_t p);
uint32_t f4d2b3f(uint32_t n);
uint16_t f401540(int32_t a, int32_t b, uint32_t c);
int32_t f4a02d0(int32_t a, int32_t b);
int32_t f41eef0(int32_t a, int32_t b, int32_t c, int32_t d);
int32_t f4210e0(int32_t a, int32_t b, int32_t c);
int32_t f411ef0(void);

/* Module helpers (not game code). The arena is the flat memory of the original; a stack struct that the
 * original passes by pointer is copied to the scratch area of the arena (outside the game's data). */
#define MI16(a) (*(int16_t *)(arena + (a)))
#define MI8(a) (*(int8_t *)(arena + (a)))
#define SCRATCH 0x2600000u
static uint32_t scratch_write(const uint32_t *v, int n) {
    int i;
    for (i = 0; i < n; i++) M32(SCRATCH + 4u * (uint32_t)i) = v[i];
    return SCRATCH;
}

/* Callees outside this module (other P9 modules or library code): prototypes not checked here. */
void f406730();
void f4070c0();
void f4071c0();
void f4072d0();
void f407390();
void f407400();
uint8_t f4185a0(int32_t);
int8_t f4212d0(int32_t param_1, uint32_t param_2);
void f488360(int32_t param_1, uint32_t param_2);
void f484cb0(int8_t param_1);
void f42c960();
void f435ea0();
void f4392f0();
void f465ab0();
void f486580();
void f486630();
void f486750();
void f492e00();
void f498c70();
void f498cc0();
void f49aff0();
void f49b060();
void f49e060();
void f4a1a20();
void f4a1a50();
void f4a1aa0();
void f4a1ab0();
void f4a1b90();
void f4a1d10();
void f4a1f40();
void f4a1f60();
void f4a22e0();
void f4a24f0();
void f4a2500();
void f4a2570();
void f4a2580();
void f4a7480();
void f4a7f30();
void f4a8210();
void f4a83b0();
void f4a84d0();
void f4b7f5b();
void f4b9c10();
void f4d2b68();
void f4d2e72();

/* 0x47ec70  Ghidra FUN_0047ec70  reference: functions/0x47ec70.c */
void f47ec70(uint32_t param_1, uint32_t param_2) {
    uint32_t pc;
    int32_t n;
    int32_t iVar3;
    int16_t sVar4, sVar5, sVar7;
    uint32_t uVar6;

    n = 0;
    pc = param_1;
    if (M8(param_1) != 0) {
        do {
            pc = pc + 1;
            if (0xff < n) break;
            n = n + 1;
        } while (M8(pc) != 0);
        if (n != 0 && n < 0x100) {
            n = n + 1;
            if (0x200 - MI16(0x23a3ac8) < n) {
                MI16(0x23a3aa2 + 4 * MI16(0x23a3846)) =
                    (int16_t)(MI16(0x23a3aa2 + 4 * MI16(0x23a3846)) + (0x200 - MI16(0x23a3ac8)));
                MI16(0x23a3842) = (int16_t)(MI16(0x23a3842) + MI16(0x23a3ac8) - 0x200);
                sVar4 = 0;
            } else {
                sVar4 = MI16(0x23a3ac8);
            }
            if (MI16(0x23a3842) < n) {
                do {
                    iVar3 = MI16(0x23a3844);
                    MI16(0x23a3842) = (int16_t)(MI16(0x23a3842) + MI16(0x23a3aa2 + 4 * iVar3));
                    MI16(0x23a3844) = (int16_t)(MI16(0x23a3844) + 1);
                    MI16(0x23a3aa0 + 4 * iVar3) = (int16_t)0xffff;
                    MI16(0x23a3aa2 + 4 * iVar3) = 0;
                    if (9 < MI16(0x23a3844)) {
                        MI16(0x23a3844) = 0;
                    }
                } while (MI16(0x23a3842) < n);
            }
            MI16(0x23a3846) = (int16_t)(MI16(0x23a3846) + 1);
            if (9 < MI16(0x23a3846)) {
                MI16(0x23a3846) = 0;
            }
            sVar5 = MI16(0x23a3846);
            if (MI16(0x23a3846) == MI16(0x23a3844)) {
                iVar3 = MI16(0x23a3846);
                MI16(0x23a3842) = (int16_t)(MI16(0x23a3842) + MI16(0x23a3aa2 + 4 * iVar3));
                MI16(0x23a3844) = (int16_t)(MI16(0x23a3844) + 1);
                if (9 < MI16(0x23a3844)) {
                    MI16(0x23a3844) = 0;
                }
                MI16(0x23a3aa0 + 4 * iVar3) = (int16_t)0xffff;
                MI16(0x23a3aa2 + 4 * iVar3) = 0;
            }
            iVar3 = sVar5;
            sVar7 = (int16_t)n;
            MI16(0x23a3842) = (int16_t)(MI16(0x23a3842) - sVar7);
            sVar5 = (int16_t)(sVar4 + sVar7);
            MI16(0x23a3ac8) = sVar5;
            MI16(0x23a3aa0 + 4 * iVar3) = sVar4;
            MI16(0x23a3aa2 + 4 * iVar3) = sVar7;
            M32(0x23a3860 + 4 * iVar3) = param_2;
            if (sVar4 < sVar5) {
                uVar6 = (uint32_t)(uint16_t)(sVar5 - sVar4);
                uint32_t dst = 0x23a38a0 + (uint32_t)(int32_t)sVar4;
                do {
                    M8(dst) = M8(param_1);
                    param_1 = param_1 + 1;
                    uVar6 = uVar6 - 1;
                    dst = dst + 1;
                } while (uVar6 != 0);
            }
        }
    }
}

/* 0x47ee00  Ghidra FUN_0047ee00  reference: functions/0x47ee00.c */
void f47ee00(void) {
    f4d2e72(0x518f4c);   /* static string constructor: text 0x518f4c (the target string 0x21e72a0 is set by the callee; see notes) */
}

/* 0x47ee10  Ghidra FUN_0047ee10  reference: functions/0x47ee10.c */
void f47ee10(void) {
    f4b7f5b(0x47ee20);   /* atexit(0x47ee20): destructor of the string at 0x21e72a0 (Ghidra LAB_0047ee20) */
}

/* 0x47eef0  Ghidra FUN_0047eef0  reference: functions/0x47eef0.c */
void f47eef0(void) {
    uint32_t i;
    for (i = 0; i < 0x28; i++) {
        M32(0x21e7200 + 4 * i) = 0xffffffff;
    }
    M8(0x21e7201) = 0x1b;
    M8(0x21e7202) = 0x70;
    M8(0x21e7215) = 0x71;
    M8(0x21e7203) = 0x21;
    M8(0x21e7204) = 0x22;
    M8(0x21e7216) = 0x72;
    M8(0x21e7217) = 0x73;
    M8(0x21e7205) = 0x74;
    M8(0x21e7209) = 0x75;
    M8(0x21e7208) = 0x76;
    M8(0x21e7206) = 0x77;
    M8(0x21e7218) = 0x78;
    M8(0x21e7219) = 0x79;
    M8(0x21e720e) = 0x50;
    M8(0x21e720f) = 0x6f;
    M8(0x21e7210) = 0x6b;
    M8(0x21e7211) = 0x6d;
    M8(0x21e7212) = 0x52;
    M8(0x21e7213) = 0x20;
    M8(0x21e7214) = 0x49;
    M8(0x21e721a) = 0x53;
    M8(0x21e721b) = 0x0d;
    M8(0x21e721c) = 0x2b;
    M8(0x21e721d) = 0x54;
    M8(0x21e7231) = 0x47;
    M8(0x21e721e) = 0x41;
    M8(0x21e721f) = 0x59;
    M8(0x21e7220) = 0x44;
    M8(0x21e7221) = 0x43;
    M8(0x21e7222) = 100;
    M8(0x21e7223) = 0x66;
    M8(0x21e7224) = 0x68;
    M8(0x21e7225) = 0x62;
    M8(0x21e7226) = 0x4e;
    M8(0x21e7227) = 0x4d;
    M8(0x21e7228) = 0x4b;
    M8(0x21e7229) = 0x31;
    M8(0x21e722a) = 0x32;
    M8(0x21e722b) = 0x33;
    M8(0x21e722c) = 0x34;
    M8(0x21e722d) = 0x35;
    M8(0x21e722e) = 0x36;
    M8(0x21e722f) = 0x37;
    M8(0x21e7230) = 0x38;
    M8(0x21e7271) = 100;
    M8(0x21e7272) = 0x66;
    M8(0x21e7273) = 0x68;
    M8(0x21e7274) = 0x62;
    M8(0x21e7275) = 0x61;
    M8(0x21e7276) = 0x60;
    M8(0x21e7262) = 0x69;
    M8(0x21e7263) = 99;
    M8(0x21e7277) = 0x67;
    M8(0x21e7232) = 0x0d;
    M8(0x21e7233) = 8;
    M8(0x21e7234) = 0x25;
    M8(0x21e7235) = 0x27;
    M8(0x21e7236) = 0x26;
    M8(0x21e7237) = 0x28;
    M8(0x21e723c) = 0x20;
    M8(0x21e723d) = 0x25;
    M8(0x21e723e) = 0x27;
    M8(0x21e723f) = 0x26;
    M8(0x21e7240) = 0x28;
    M8(0x21e7241) = 0x11;
    M8(0x21e7242) = 0x62;
    M8(0x21e7243) = 0x68;
    M8(0x21e7244) = 100;
    M8(0x21e7245) = 0x66;
    M8(0x21e7246) = 0x67;
    M8(0x21e7247) = 0x61;
    M8(0x21e7256) = 0x20;
    M8(0x21e726d) = 0x20;
    M8(0x21e726e) = 0x20;
    M8(0x21e7290) = 0x20;
    M8(0x21e7250) = 0x0d;
    M8(0x21e7252) = 0x25;
    M8(0x21e7253) = 0x27;
    M8(0x21e7254) = 0x26;
    M8(0x21e7255) = 0x28;
    M8(0x21e7251) = 8;
    M8(0x21e7292) = 0x10;
    M8(0x21e7257) = 0x28;
    M8(0x21e7258) = 0x26;
    M8(0x21e7259) = 0x25;
    M8(0x21e725a) = 0x27;
    M8(0x21e725b) = 0x24;
    M8(0x21e725c) = 0x23;
    M8(0x21e7264) = 0x25;
    M8(0x21e7265) = 0x27;
    M8(0x21e7266) = 0x26;
    M8(0x21e7267) = 0x28;
    M8(0x21e726a) = 0x11;
    M8(0x21e726b) = 0x23;
    M8(0x21e726c) = 0x24;
    M8(0x21e726f) = 0x25;
    M8(0x21e7270) = 0x27;
    M8(0x21e7284) = 0x60;
    M8(0x21e7285) = 100;
    M8(0x21e7286) = 0x66;
    M8(0x21e7282) = 0x21;
    M8(0x21e7283) = 0x22;
    M8(0x21e7287) = 0x69;
    M8(0x21e7288) = 99;
    M8(0x21e728c) = 0x25;
    M8(0x21e728d) = 0x27;
    M8(0x21e728e) = 0x26;
    M8(0x21e728f) = 0x24;
    M8(0x21e7291) = 0x28;
    M8(0x21e728b) = 0x23;
    M8(0x21e7278) = 100;
    M8(0x21e7279) = 0x66;
    M8(0x21e727a) = 0x68;
    M8(0x21e727b) = 0x67;
    M8(0x21e727c) = 0x60;
    M8(0x21e727d) = 0x62;
    M8(0x21e727e) = 0x61;
    M8(0x21e7296) = 0x25;
}

/* 0x47f270  Ghidra FUN_0047f270  reference: functions/0x47f270.c */
void f47f270(void) {
    f4d2e72(0x518f4c);   /* static string constructor, text 0x518f4c (target 0x2218fb0 is set by the callee; see notes) */
}

/* 0x47f280  Ghidra FUN_0047f280  reference: functions/0x47f280.c */
void f47f280(void) {
    f4b7f5b(0x47f290);   /* atexit(0x47f290): destructor of the string at 0x2218fb0 */
}

/* 0x47f2a0  Ghidra FUN_0047f2a0  reference: functions/0x47f2a0.c */
void f47f2a0(void) {
    uint32_t row, col;
    for (row = 0; row < 16; row++) {
        for (col = 0; col < 16; col++) {
            M32(0x22172a8 + 0x1c0 * row + 28 * col) = 0;
        }
    }
}

/* 0x47f470  Ghidra FUN_0047f470  reference: functions/0x47f470.c */
void f47f470(uint32_t param_1) {
    f4a24f0(0xffffffff);
    f4a1b90(param_1);
    f4a2570(0);
    f4a2580(1);
    f4a1f40(1);
    f480870();
}

/* 0x47f4a0  Ghidra FUN_0047f4a0  reference: functions/0x47f4a0.c
 * Stack structs of the renderer calls are placed in the arena scratch area (SCRATCH, see header). */
void f47f4a0(uint32_t param_1) {
    int32_t k, iVar1;
    uint32_t uVar2, uVar3, p, col_a;
    uint32_t v[12];
    f4a2570(1);
    f4a2580(0);
    f4a22e0(1);
    f4a1d10();
    f4a24f0(0xffffffff);
    f4a1b90(param_1);
    for (k = 0; k < 8; k++) {
        if (k == 0) {
            col_a = M32(0x2173aec);
            uVar3 = M32(0x2173aec);
        } else {
            col_a = M32(0x2173aec - 4 * k);
            uVar3 = M32(0x2173af0 - 4 * k);
        }
        p = 0x571614 + k * 0x180;
        for (uVar2 = 1; ; uVar2++) {
            v[0] = M32(p - 0x184);
            v[1] = M32(p - 0x180);
            v[2] = M32(p - 0x17c);
            v[4] = M32(p - 4);
            v[5] = M32(p);
            v[6] = M32(p + 4);
            iVar1 = (int32_t)((uVar2 & 0x1f) + k * 0x20);
            v[8] = M32(0x571610 + 12 * iVar1);
            v[9] = M32(0x571614 + 12 * iVar1);
            v[10] = M32(0x571618 + 12 * iVar1);
            v[3] = uVar3;
            v[7] = col_a;
            v[11] = col_a;
            f4a1aa0(scratch_write(v, 12), 3);

            v[1] = M32(p - 0x180);
            v[0] = M32(p - 0x184);
            v[2] = M32(p - 0x17c);
            v[5] = M32(0x571614 + 12 * iVar1);
            v[4] = M32(0x571610 + 12 * iVar1);
            v[8] = M32(0x571490 + 12 * iVar1);
            v[6] = M32(0x571618 + 12 * iVar1);
            v[9] = M32(0x571494 + 12 * iVar1);
            v[7] = col_a;
            v[10] = M32(0x571498 + 12 * iVar1);
            v[3] = uVar3;
            v[11] = uVar3;
            f4a1aa0(scratch_write(v, 12), 3);

            p = p + 12;
            if (0x1f < (int32_t)uVar2) break;
        }
    }
    f4a1f60();
}

/* 0x47f650  Ghidra FUN_0047f650  reference: functions/0x47f650.c
 * Partly recovered: Ghidra shows the renderer calls (0x4a1ab0) without their arguments, so those calls are
 * kept without arguments here. The float vertex buffer is the scratch area (SCRATCH + 0x200). */
void f47f650(void) {
    int16_t sVar1, sVar2, sVar3, sVar4, sVar5;
    uint32_t psp, pfp, pfv;
    int32_t iVar9, iStack;
    uint32_t uStack;
    float fVar10, fVar11, fVar12, fVar13;
    int32_t n;
    bool bVar6;

    f4b9c10();
    f4a2570();
    f4a2580();
    f4a22e0();
    f4a1d10();
    f4a24f0();
    f4a1b90();
    psp = 0x237f47c;
    do {
        if (M8(psp + 0x39) != 0) {
            sVar1 = MI16(psp + 2);
            sVar2 = MI16(psp + 0);
            sVar3 = MI16(psp - 2);
            sVar4 = MI16(psp + 6);
            sVar5 = MI16(psp + 4);
            f4a2500();
            pfp = SCRATCH + 0x200;               /* float buffer: pfVar7 */
            pfv = pfp;
            for (iStack = -2; iStack < 9; iStack++) {
                uStack = 0;
                fVar10 = sinf((float)iStack * 0.19634955f);
                fVar11 = cosf((float)iStack * 0.19634955f);
                pfv = pfp;
                do {
                    fVar12 = (float)(int32_t)uStack;
                    uStack = uStack + 1;
                    pfp = pfv + 12;               /* pfVar7 = pfVar8 + 3 floats */
                    fVar13 = sinf(fVar12 * 0.19634955f);
                    MF(pfv - 4) = (float)(fVar13 * (float)(fVar11 * 117.2f) +
                                          (float)((int32_t)((int32_t)sVar1 + (int32_t)sVar2) >> 1) * 0.01953125f);
                    MF(pfv) = (float)(fVar10 * -117.2f + (float)((int32_t)sVar3) * 0.01953125f);
                    fVar12 = cosf(fVar12 * 0.19634955f);
                    MF(pfv + 4) = (float)(fVar12 * (float)(fVar11 * 117.2f) +
                                          (float)((int32_t)((int32_t)sVar4 + (int32_t)sVar5) >> 1) * 0.01953125f);
                    pfv = pfp;
                } while ((int32_t)uStack < 0x20);
            }
            uStack = M8(psp + 0x20);
            if (10 < M8(psp + 0x20)) {
                uStack = 10;
            }
            /* Ghidra calls the renderer twice per segment in four loops; see the notes */
            for (n = 0; n < (int32_t)uStack; n++) {
                for (iVar9 = 1; ; iVar9++) {
                    f4a1ab0();
                    f4a1ab0();
                    bVar6 = iVar9 < 0x20;
                    if (!bVar6) break;
                }
            }
            for (n = 0; n < (int32_t)uStack; n++) {
                for (iVar9 = 1; ; iVar9++) {
                    f4a1ab0();
                    f4a1ab0();
                    bVar6 = iVar9 < 0x20;
                    if (!bVar6) break;
                }
            }
            f4a2500();
            for (n = 0; n < (int32_t)uStack; n++) {
                for (iVar9 = 1; ; iVar9++) {
                    f4a1ab0();
                    f4a1ab0();
                    bVar6 = iVar9 < 0x20;
                    if (!bVar6) break;
                }
            }
            for (n = 0; n < (int32_t)uStack; n++) {
                for (iVar9 = 1; ; iVar9++) {
                    f4a1ab0();
                    f4a1ab0();
                    bVar6 = iVar9 < 0x20;
                    if (!bVar6) break;
                }
            }
        }
        psp = psp + 0x160c;                       /* 0xb06 shorts per player block */
    } while ((int32_t)psp < 0x2384cac);
    f4a1f60();
}

/* 0x480190  Ghidra FUN_00480190  reference: functions/0x480190.c
 * Bounding box of one 8 x 8 terrain tile from the 128 x 128 height map (words). Floats are 32-bit. */
void f480190(int32_t param_1, int32_t param_2, int32_t param_3) {
    int32_t iVar8 = 8, iVar4 = 8, iVar5;
    uint32_t psVar6, psVar7;
    float fVar1, fVar2, fVar3;
    float local_18 = 100000.0f, local_14 = 100000.0f, local_10 = 100000.0f;
    float local_c = -100000.0f, local_8 = -100000.0f, local_4 = -100000.0f;
    uint32_t rec;

    if (0x7f < param_2 + 9) {
        iVar8 = 0x7f - param_2;
    }
    if (0x7f < param_3 + 9) {
        iVar4 = 0x7f - param_3;
    }
    fVar1 = (float)param_3 * 20.0f - 1280.0f;
    psVar6 = M32(0x2398518) + (uint32_t)(param_3 * 0x80 + param_2) * 2u;
    if (param_3 <= iVar4 + param_3) {
        iVar4 = ((iVar4 + param_3) - param_3) + 1;
        do {
            if (param_2 <= iVar8 + param_2) {
                iVar5 = ((iVar8 + param_2) - param_2) + 1;
                psVar7 = psVar6;
                fVar2 = (float)param_2 * 20.0f - 1280.0f;
                do {
                    fVar3 = (float)MI16(psVar7) * 0.01953125f;
                    if (fVar2 < local_18) local_18 = fVar2;
                    if (local_c < fVar2) local_c = fVar2;
                    if (fVar3 < local_14) local_14 = fVar3;
                    if (local_8 < fVar3) local_8 = fVar3;
                    if (fVar1 < local_10) local_10 = fVar1;
                    if (local_4 < fVar1) local_4 = fVar1;
                    fVar2 = fVar2 + 20.0f;
                    psVar7 = psVar7 + 2;
                    iVar5 = iVar5 - 1;
                } while (iVar5 != 0);
            }
            fVar1 = fVar1 + 20.0f;
            iVar4 = iVar4 - 1;
            psVar6 = psVar6 + 0x100;
        } while (iVar4 != 0);
    }
    rec = 0x22172a8u + 28u * (uint32_t)param_1;
    MF(rec + 0x10) = local_c - local_18;
    MF(rec + 0x04) = local_18;
    MF(rec + 0x08) = local_14;
    MF(rec + 0x0c) = local_10;
    M32(rec + 0x00) = 1;
    MF(rec + 0x14) = local_8 - local_14;
    MF(rec + 0x18) = local_4 - local_10;
}

/* 0x480370  Ghidra FUN_00480370  reference: functions/0x480370.c
 * Draws one 8 x 8 terrain tile. Notes: the float vertex buffer (Ghidra local afStack_510, 324 floats) is at
 * SCRATCH + 0x2000 in the arena. The light base (Ghidra "&DAT_02173af0 + iVar17", untyped) is read as a float
 * array indexed by z * 128 + x (4 bytes per cell); the disassembly check is open (see notes). */
void f480370(int32_t param_1, uint32_t param_2, int32_t param_3, uint32_t param_4, int32_t param_5, int32_t param_6) {
    const uint32_t rec = 0x22172a8u + 28u * (uint32_t)param_1;
    const uint32_t SCR_TILE = SCRATCH + 0x2000u;
    int32_t local_534 = 8, local_538 = 8;
    int32_t iVar6, iVar16, iVar17, iVar21, iVar24, iVar3, iStack_53c;
    int32_t cVar11, cVar12, r, c, off, pcOff;
    uint32_t pcVar7, pfVar8, pfVar9, pfVar10, pfVar18, pfVar19, psVar13, psVar14, puVar20, puVar22, puVar23;
    uint16_t uVar2;
    uint32_t uVar15;
    int16_t sVar1;
    float fVar4, fVar5;

    if (M32(rec) == 0) {
        f480190(param_1, param_5, param_6);
    }
    iVar6 = f4a1a60(rec + 4);
    if (iVar6 != 0) {
        if (0x7f < param_5 + 9) {
            local_534 = 0x7f - param_5;
        }
        iVar6 = param_6 + 8;
        if (0x7f < param_6 + 9) {
            local_538 = 0x7f - param_6;
        }
        if (MI32(param_2 + 4) != local_538 || MI32(param_2) != local_534) {
            cVar11 = 0;
            pcOff = 0;
            if (0 < local_538) {
                for (r = 0; r < local_538; r++) {
                    if (0 < local_534) {
                        uint32_t base = param_2 + 9 + (uint32_t)pcOff;
                        pcVar7 = base;
                        pcOff = pcOff + local_534 * 6;
                        cVar12 = cVar11;
                        for (c = 0; c < local_534; c++) {
                            M8(pcVar7) = (uint8_t)(cVar12 + 1);
                            M8(pcVar7 - 1) = (uint8_t)(cVar12 + 3);
                            M8(pcVar7 + 1) = (uint8_t)cVar12;
                            M8(pcVar7 + 2) = (uint8_t)(cVar12 + 2);
                            M8(pcVar7 + 3) = (uint8_t)(cVar12 + 3);
                            M8(pcVar7 + 4) = (uint8_t)cVar12;
                            pcVar7 = pcVar7 + 6;
                            cVar12 = cVar12 + 4;
                        }
                    }
                    cVar11 = cVar11 + 0x20;
                }
            }
            M32(param_2 + 4) = (uint32_t)local_538;
            M32(param_2) = (uint32_t)local_534;
        }
        iVar17 = param_6 * 0x80 + param_5;
        pfVar10 = SCR_TILE;
        psVar13 = M32(0x2398518) + (uint32_t)iVar17 * 2u;
        pfVar18 = 0x2173af0u + 4u * (uint32_t)iVar17;
        fVar4 = (float)param_6 * 20.0f - 1280.0f;
        if (param_6 <= local_538 + param_6) {
            iStack_53c = ((local_538 + param_6) - param_6) + 1;
            param_6 = iStack_53c + param_6;
            do {
                pfVar9 = pfVar10;
                iVar16 = param_5;
                if (param_5 <= local_534 + param_5) {
                    iVar21 = ((local_534 + param_5) - param_5) + 1;
                    iVar16 = iVar21 + param_5;
                    pfVar8 = pfVar10;
                    psVar14 = psVar13;
                    pfVar19 = pfVar18;
                    fVar5 = (float)param_5 * 20.0f - 1280.0f;
                    do {
                        MF(pfVar8) = fVar5;
                        sVar1 = MI16(psVar14);
                        MF(pfVar8 + 12) = MF(pfVar19);
                        psVar14 = psVar14 + 2;
                        pfVar19 = pfVar19 + 4;
                        pfVar9 = pfVar8 + 16;
                        iVar21 = iVar21 - 1;
                        MF(pfVar8 + 4) = (float)sVar1 * 0.01953125f;
                        MF(pfVar8 + 8) = fVar4;
                        fVar5 = fVar5 + 20.0f;
                        pfVar8 = pfVar9;
                    } while (iVar21 != 0);
                }
                if (iVar16 <= param_5 + 8) {
                    pfVar8 = pfVar9 - 16;
                    for (uVar15 = (((uint32_t)((param_5 + 8) - iVar16)) * 4u + 4u) & 0x3ffffffcu; uVar15 != 0; uVar15--) {
                        MF(pfVar9) = MF(pfVar8);
                        pfVar8 = pfVar8 + 4;
                        pfVar9 = pfVar9 + 4;
                    }
                }
                psVar13 = psVar13 + 0x100;
                pfVar10 = pfVar10 + 0x90;
                pfVar18 = pfVar18 + 0x200;
                iStack_53c = iStack_53c - 1;
                fVar4 = fVar4 + 20.0f;
            } while (iStack_53c != 0);
        }
        if (param_6 <= iVar6) {
            iVar6 = (iVar6 - param_6) + 1;
            do {
                if (param_5 <= param_5 + 8) {
                    uVar15 = (uint32_t)((param_5 + 8) - param_5) + 1u;
                    pfVar18 = pfVar10 - 0x80;
                    pfVar9 = pfVar10;
                    for (iVar16 = (int32_t)((uVar15 & 0xfffffffu) << 2); iVar16 != 0; iVar16--) {
                        MF(pfVar9) = MF(pfVar18);
                        pfVar18 = pfVar18 + 4;
                        pfVar9 = pfVar9 + 4;
                    }
                    pfVar10 = pfVar10 + uVar15 * 16u;
                }
                iVar6 = iVar6 - 1;
            } while (iVar6 != 0);
        }
        puVar20 = 0x218eb0u;
        off = 0;
        puVar22 = 0x237f3d0u + (uint32_t)iVar17 * 2u;
        if (0 < local_538) {
            for (r = 0; r < local_538; r++) {
                if (0 < local_534) {
                    pcVar7 = param_3 + 2u + (uint32_t)off;
                    puVar23 = puVar22;
                    for (c = 0; c < local_534; c++) {
                        uVar2 = M16(puVar23);
                        puVar23 = puVar23 + 2;
                        M8(puVar20) = (uint8_t)uVar2;
                        puVar20 = puVar20 + 1;
                        iVar6 = (int32_t)(uVar2 >> 8) * 0x20;
                        cVar11 = (int8_t)(MI8(0x218f68c + 12u * (uVar2 & 0xffu)) * 2);
                        cVar12 = (int8_t)(MI8(0x218f690 + 12u * (uVar2 & 0xffu)) * 2);
                        M8(pcVar7 - 1) = (uint8_t)(M8(0x52a9c0 + (uint32_t)iVar6) + cVar11);
                        M8(pcVar7) = (uint8_t)(M8(0x52a9c4 + (uint32_t)iVar6) + cVar12);
                        M8(pcVar7 + 2) = (uint8_t)(M8(0x52a9c8 + (uint32_t)iVar6) + cVar11);
                        M8(pcVar7 + 3) = (uint8_t)(M8(0x52a9cc + (uint32_t)iVar6) + cVar12);
                        M8(pcVar7 + 5) = (uint8_t)(M8(0x52a9d8 + (uint32_t)iVar6) + cVar11);
                        M8(pcVar7 + 6) = (uint8_t)(M8(0x52a9dc + (uint32_t)iVar6) + cVar12);
                        M8(pcVar7 + 8) = (uint8_t)(M8(0x52a9d0 + (uint32_t)iVar6) + cVar11);
                        M8(pcVar7 + 9) = (uint8_t)(M8(0x52a9d4 + (uint32_t)iVar6) + cVar12);
                        pcVar7 = pcVar7 + 12;
                    }
                }
                puVar22 = puVar22 + 0x100;
                off = off + 0x60;
            }
        }
        f4a1a50(SCR_TILE, 0x51, param_4, M32(0x52a9b8) + 1u, param_3, 0x100, rec + 4);
        puVar20 = 0x218eb0u;
        iVar6 = MI32(0x218f688 + 12u * (uint32_t)(int32_t)MI8(puVar20));
        f4a2500(iVar6);
        iVar24 = 0;
        iVar17 = 0;
        iVar21 = (local_538 * local_534 * 2) / 2;
        iVar16 = 0;
        iStack_53c = 0;
        if (0 < iVar21) {
            off = 0;
            do {
                iVar3 = MI32(0x218f688 + 12u * (uint32_t)(int32_t)MI8(puVar20));
                puVar20 = puVar20 + 1;
                if (iVar3 != 0) {
                    if (iVar6 != iVar3) {
                        f4a1a20(param_2 + (uint32_t)iVar17 + 8u, iVar16);
                        f4a2500(iVar3);
                        iVar16 = 0;
                        iVar17 = off;
                        iVar6 = iVar3;
                        iStack_53c = iVar24;
                    }
                    iVar16 = iVar16 + 2;
                }
                iVar24 = iVar24 + 1;
                off = off + 6;
            } while (iVar24 < iVar21);
            if (iVar16 != 0) {
                f4a1a20(param_2 + (uint32_t)iStack_53c * 6u + 8u, iVar16);
            }
        }
    }
}

/* 0x480870  Ghidra FUN_00480870  reference: functions/0x480870.c
 * Draws the terrain as 16 x 16 tiles. Ghidra's stack arrays (local_488 char[768], local_188 dword[98]) are at
 * SCRATCH + 0x3000 and SCRATCH + 0x3400. The per-tile step table is built from DAT_0051a67c / DAT_0051a680. */
void f480870(void) {
    const uint32_t SC_IDX = SCRATCH + 0x3000u;
    const uint32_t SC_TBL = SCRATCH + 0x3400u;
    uint32_t puVar5;
    int32_t iVar4, iVar8, iVar9, local_494, local_490, local_48c, n;
    int8_t cVar6, cVar7;
    float fVar1, fVar2, fVar3;
    uint32_t k;

    iVar4 = 0;
    for (k = 0; k < 98; k++) {
        M32(SC_TBL + 4 * k) = 0;
    }
    cVar7 = 0;
    iVar8 = 8;
    do {
        iVar9 = 8;
        do {
            cVar6 = cVar7;
            M8(SC_IDX + (uint32_t)iVar4) = (uint8_t)cVar6;
            M8(SC_IDX + (uint32_t)iVar4 + 1) = 0;
            M8(SC_IDX + (uint32_t)iVar4 + 3) = (uint8_t)(cVar6 + 1);
            M8(SC_IDX + (uint32_t)iVar4 + 2) = 0;
            M8(SC_IDX + (uint32_t)iVar4 + 6) = (uint8_t)(cVar6 + 9);
            M8(SC_IDX + (uint32_t)iVar4 + 4) = 0;
            M8(SC_IDX + (uint32_t)iVar4 + 5) = 0;
            M8(SC_IDX + (uint32_t)iVar4 + 7) = 0;
            M8(SC_IDX + (uint32_t)iVar4 + 8) = 0;
            M8(SC_IDX + (uint32_t)iVar4 + 9) = (uint8_t)(cVar6 + 10);
            M8(SC_IDX + (uint32_t)iVar4 + 10) = 0;
            M8(SC_IDX + (uint32_t)iVar4 + 11) = 0;
            iVar4 = iVar4 + 12;
            iVar9 = iVar9 - 1;
            cVar7 = (int8_t)(cVar6 + 1);
        } while (iVar9 != 0);
        cVar7 = (int8_t)(cVar6 + 2);
        iVar8 = iVar8 - 1;
    } while (iVar8 != 0);

    if (MI32(0x51a67c) == MI32(0x51a680)) {
        M32(0x52a9b8) = 1;
        puVar5 = f4d2b3f(8);
        M32(puVar5) = 0;
        M32(puVar5 + 4) = 0x3f800000u;
    } else {
        n = MI32(0x51a67c) / (MI32(0x51a680) + 0x10);
        M32(0x52a9b8) = (uint32_t)n;
        puVar5 = f4d2b3f((uint32_t)n << 3);
        iVar4 = 0;
        fVar2 = 1.0f / ((float)MI32(0x51a67c) / (float)(MI32(0x51a680) + 0x10));
        fVar3 = (fVar2 / (float)MI32(0x51a680)) * 8.0f;
        fVar1 = 0.0f;
        if (0 < n) {
            do {
                iVar4 = iVar4 + 1;
                MF(puVar5 + (uint32_t)(iVar4 * 8 - 8)) = fVar3 + fVar1;
                fVar1 = fVar1 + fVar2;
                MF(puVar5 + (uint32_t)(iVar4 * 8 - 4)) = fVar1 - fVar3;
            } while (iVar4 < n);
        }
    }
    iVar4 = 0;
    local_494 = 0;
    local_48c = 0x10;
    do {
        iVar8 = 0;
        local_490 = 0x10;
        do {
            f480370(iVar4, SC_TBL, (int32_t)SC_IDX, puVar5, iVar8, local_494);
            iVar8 = iVar8 + 8;
            iVar4 = iVar4 + 1;
            local_490 = local_490 - 1;
        } while (local_490 != 0);
        local_494 = local_494 + 8;
        local_48c = local_48c - 1;
    } while (local_48c != 0);
    f4d2b68(puVar5);
}

/* 0x480a40  Ghidra FUN_00480a40  reference: functions/0x480a40.c
 * Literal transcription of the Ghidra output (its stack locals are at SCRATCH + 0x4000: local_18 = +0, local_14 = +4,
 * local_10 = +8, local_c = +12, local_8 = +16). The sort of step 2 reads the frame bytes past local_8 as Ghidra shows
 * them (uninitialised in the original: see the notes). */
/* Ghidra label LAB_00480dcb: the limit of a type (34..53) and its gold */
static void dcb_limit(uint32_t piVar18, uint32_t uVar15) {
    if (uVar15 < 0x36u) {
        M16(piVar18 - 64) = (uint16_t)((int16_t)M32(piVar18 - 64) + M8(0x2378c8au + uVar15));
        M32(piVar18 - 8) = (uint32_t)((int32_t)M32(piVar18 - 8) + MI16(0x534f88 + uVar15 * 2u));
    }
}

uint32_t f480a40(uint32_t param_1) {
    const uint32_t FR = SCRATCH + 0x4000u;
    uint32_t R, src, pa, pb, puVar9, puVar16, puVar1, piVar18, param_u, uVar14, uVar15, uVar8;
    int32_t i, j, a, k, pass, iVar6, iVar7, iVar12, iVar13;
    int32_t cVar2, cVar3, cVar4, sVar11;
    uint32_t bVar17;
    uint16_t uVar10;

    /* Step 1: four players, one 0x160c block each, from the layout's three bytes. */
    src = 0x5362c1u + param_1 * 12u;
    for (i = 0; i < 4; i++) {
        R = 0x237f478u + 0x160cu * (uint32_t)i;
        cVar2 = MI8(src);
        cVar3 = MI8(src + 1);
        cVar4 = MI8(src - 1);
        M8(R + 1) = (uint8_t)cVar2;
        M8(R + 0xe) = (uint8_t)cVar3;
        M8(R) = (uint8_t)cVar4;
        uVar10 = f401540(cVar4 << 10, cVar2 * -0x400, M32(0x2398518));
        M16(R + 2) = uVar10;
        switch (MI8(R + 0xe)) {
        case 0:
            M16(R + 6) = (uint16_t)((MI8(R) + 8) * 0x400);
            M16(R + 4) = (uint16_t)(MI8(R) << 10);
            M16(R + 8) = (uint16_t)(MI8(R + 1) * -0x400 + -0x1800);
            sVar11 = MI8(R + 1) * -0x400 + -1;
            break;
        case 1:
            M16(R + 4) = (uint16_t)((MI8(R) - 6) * 0x400);
            M16(R + 6) = (uint16_t)(MI8(R) * 0x400 - 1);
            sVar11 = MI8(R + 1) * -0x400 - 1;
            M16(R + 8) = (uint16_t)(MI8(R + 1) * -0x400 - 0x2000);
            break;
        case 2:
            M16(R + 4) = (uint16_t)((MI8(R) - 8) * 0x400);
            M16(R + 6) = (uint16_t)(MI8(R) * 0x400 - 1);
            M16(R + 8) = (uint16_t)(MI8(R + 1) * -0x400);
            sVar11 = MI8(R + 1) * -0x400 + 0x17ff;
            break;
        case 3:
            M16(R + 6) = (uint16_t)(MI8(R) * 0x400 + 0x17ff);
            M16(R + 8) = (uint16_t)(MI8(R + 1) * -0x400);
            M16(R + 4) = (uint16_t)(MI8(R) << 10);
            sVar11 = MI8(R + 1) * -0x400 + 0x1fff;
            break;
        default:
            goto skip_sides;
        }
        M16(R + 10) = (uint16_t)sVar11;
    skip_sides:
        M8(R + 0x15a9) = 0;
        src = src + 3;
    }

    /* Step 2a: for each player, the distance to the others, sorted into two slots (indices at FR, FR+8). */
    for (a = 0; a < 4; a++) {
        pa = 0x237f47cu + 0x160cu * (uint32_t)a;
        piVar18 = FR + 4;
        for (j = 0; j < 4; j++) {
            pb = 0x237f47cu + 0x160cu * (uint32_t)j;
            if (j != a) {
                M32(piVar18 - 4) = (uint32_t)j;
                iVar12 = f4a02d0(((MI16(pa + 2) + MI16(pa + 0)) >> 1) - ((MI16(pb + 2) + MI16(pb + 0)) >> 1),
                                 ((MI16(pa + 6) + MI16(pa + 4)) >> 1) - ((MI16(pb + 6) + MI16(pb + 4)) >> 1));
                M32(piVar18) = (uint32_t)iVar12;
                piVar18 = piVar18 + 8;
            }
        }
        for (pass = 2; pass != 0; pass--) {
            for (k = 0; k < 2; k++) {
                iVar6 = MI32(FR + 8u * (uint32_t)k + 4u);
                iVar7 = MI32(FR + 8u + 8u * (uint32_t)k + 4u);
                if (iVar7 < iVar6) {
                    uVar8 = M32(FR + 8u * (uint32_t)k);
                    M32(FR + 8u * (uint32_t)k) = M32(FR + 8u + 8u * (uint32_t)k);
                    M32(FR + 8u * (uint32_t)k + 4u) = (uint32_t)iVar7;
                    M32(FR + 8u + 8u * (uint32_t)k) = uVar8;
                    M32(FR + 8u + 8u * (uint32_t)k + 4u) = (uint32_t)iVar6;
                }
            }
        }
        M8(pa + 0x15a2) = M8(FR);
        M8(pa + 0x15a3) = M8(FR + 8);
        M8(pa + 0x15a4) = M8(FR + 16);
    }

    /* Step 2b: a shift value per pair of players (word at +8 of each record). */
    for (a = 0; a < 4; a++) {
        pa = 0x237f47cu + 0x160cu * (uint32_t)a;
        bVar17 = 0;
        for (j = 0; j < 4; j++) {
            pb = 0x237f47cu + 0x160cu * (uint32_t)j;
            if (j != a) {
                iVar13 = f4a02d0((((MI16(pa + 2) - MI16(pb + 2)) - MI16(pb + 0)) + MI16(pa + 0)) >> 8,
                                 (((MI16(pa + 6) - MI16(pb + 6)) - MI16(pb + 4)) + MI16(pa + 4)) >> 8);
                M16(pa + 8) = (uint16_t)(M16(pa + 8) + (((((uint32_t)iVar13 + 0x500u) >> 9) & 7u) << (bVar17 & 0x1fu)));
            }
            bVar17 = (bVar17 + 4) & 0xff;
        }
    }

    /* Step 2c: the plans of the four players at 0x2398720 (0x400 bytes each): weapons (types 34..53) moved to the
     * end, then limits and gold, then each entry placed by FUN_00406730. */
    piVar18 = 0x237f4e8u;
    param_u = 0x2398720u;
    for (iVar12 = 0; ; iVar12++) {
        iVar13 = 0;
        uVar15 = M32(param_u);
        puVar16 = param_u;
        uVar14 = uVar15;
        while (uVar14 != 0xffffffffu) {
            uVar14 = M32(puVar16);
            puVar16 = puVar16 + 4;
            if (uVar14 != 0xfffffffeu) {
                uVar14 = ((uint32_t)(int32_t)uVar14 >> 16) & 0x3fu;
                if (uVar14 > 0x21u && uVar14 < 0x36u) {
                    iVar13 = iVar13 + 1;
                }
            }
            uVar14 = M32(puVar16);
        }
        puVar9 = param_u;
        while (uVar15 != 0xffffffffu) {
            uVar14 = M32(puVar9);
            if (uVar14 != 0xfffffffeu) {
                uVar15 = ((uint32_t)(int32_t)uVar14 >> 16) & 0x3fu;
                if (uVar15 > 0x21u && uVar15 < 0x36u) {
                    puVar1 = puVar16 - 4;
                    puVar16 = puVar16 - 4;
                    M32(puVar9) = M32(puVar1);
                    iVar13 = iVar13 - 1;
                    M32(puVar16) = uVar14;
                    if (iVar13 == 0) break;
                }
            }
            uVar15 = M32(puVar9 + 4);
            puVar9 = puVar9 + 4;
        }
        uVar14 = M32(param_u);
        puVar16 = param_u;
        while (uVar14 != 0xffffffffu) {
            uVar14 = M32(puVar16);
            puVar16 = puVar16 + 4;
            if (uVar14 != 0xfffffffeu) {
                uVar15 = ((uint32_t)(int32_t)uVar14 >> 16) & 0x3fu;
                if (M8(iVar12 + 0x2399882u + M8(0x2378c77u) * 0x144u) == 0) {
                    if (uVar15 > 0x21u) {
                        dcb_limit(piVar18, uVar15);
                    }
                } else if (uVar15 < 0xfu) {
                    M32(piVar18 - 12) = (uint32_t)((int32_t)M32(piVar18 - 12) + MI16(0x534f88 + uVar15 * 2u));
                    if (uVar15 > 0x21u) {
                        dcb_limit(piVar18, uVar15);
                    }
                } else if (uVar15 < 0x22u) {
                    M32(piVar18) = (uint32_t)((int32_t)M32(piVar18) + MI16(0x534f88 + uVar15 * 2u));
                } else {
                    dcb_limit(piVar18, uVar15);
                }
                f406730((uint32_t)iVar12, uVar15, ((uint32_t)(int32_t)uVar14 >> 10) & 0x1fu,
                        ((uint32_t)(int32_t)uVar14 >> 4) & 0x1fu, uVar14 & 3u);
            }
            uVar14 = M32(puVar16);
        }
        param_u = param_u + 0x400u;
        piVar18 = piVar18 + 0x583u * 4u;
        if (0x239971fu < param_u) {
            return 0;
        }
    }
}

uint32_t f465d00();
uint32_t f465d40();
/* 0x480e50  Ghidra FUN_00480e50 : at the change of year (game states 5, 7, 8) decides for every player
   which buildings stay. It counts each type in the player's list (32-bit entries at 0x2398720 + 0x400 * player,
   type in bits 16..21), sets how many of each may stay, then walks the list: an entry stays with chance
   100 / (count - allowed + 1) percent while allowed ones remain, else it becomes 0xfffffffe. Entries that
   stay add their value to the player's totals. The counters are one stack array of pairs
   c[2 * type] = count, c[2 * type + 1] = allowed; Ghidra shows parts of it as separate variables. */
static int stay_roll(uint8_t count, uint8_t allowed) {
    int32_t roll = (int32_t)f411ef0() % 100;
    int32_t diff = (int32_t)count - (int32_t)allowed;
    int32_t chance = diff < 0 ? 100 : (int32_t)(100 / (diff + 1));
    return roll < chance && allowed != 0;
}

uint32_t f480e50(void) {
    uint8_t c[0x80], xs[32], ys[32], px = 0xff, py = 0xff;
    int32_t p, n, i;
    if (M8(0x2378c75u) == 5) {
        if ((int8_t)M8(0x2378c76u) < 9) return 0;
    } else if (M8(0x2378c75u) != 8 && M8(0x2378c75u) != 7) {
        return 0;
    }
    for (i = 0; i < 0x80; i++) c[i] = 0;
    for (p = 0; p < 4; p++) {
        uint32_t list = 0x2398720u + (uint32_t)p * 0x400u, v, a;
        int load = 0;
        for (i = 0; i < 32; i++) xs[i] = ys[i] = 0xff;
        n = 0;
        for (a = list; (v = M32(a)) != 0xffffffffu; a += 4) {
            uint32_t t = (uint32_t)((int32_t)v >> 16) & 0x3f;
            c[t * 2]++;
            if (t == 0x1d) {
                px = (uint8_t)((int32_t)v >> 10) & 0x1f;
                py = (uint8_t)((int32_t)v >> 4) & 0x1f;
            }
        }
        if (M8(0x2378c75u) == 8) {
            if ((int8_t)M8(0x2378c76u) < 5) {
                uint8_t mode = M8(0x2378ca2u), level = M8(0x534e9au);
                if (mode == 0 || mode == 1) {
                    c[0x25] = 8; c[0x27] = 2; c[0x29] = 2; c[0x2b] = 1; c[0x2d] = 1; c[0x35] = 1; c[0x39] = 1;
                    c[0x5f] = 2; c[0x49] = 2; c[0x4b] = 1; c[0x4d] = 1;
                    if (M8(0x2399882u + (uint32_t)p) != 0) {
                        if (level == 2) { c[0x5f] = 1; c[0x49] = 1; }
                        else if (level == 3) { c[0x5f] = 0; c[0x49] = 1; }
                    }
                } else if (mode == 2) {
                    c[0x25] = 6; c[0x5d] = 1; c[0x31] = 1; c[0x29] = 1; c[0x2d] = 1;
                    if (M8(0x2399882u + (uint32_t)p) == 0 && M8(0x239992cu + (uint32_t)p) != 0xff) {
                        if (level == 2) c[0x45] += 1;
                        else if (level == 3) c[0x45] += 2;
                    }
                } else if (mode == 3) {
                    c[0x25] = 3; c[0x29] = 1; c[0x45] = 1;
                    if (M8(0x2399882u + (uint32_t)p) == 0 && M8(0x239992cu + (uint32_t)p) != 0xff
                        && (level == 2 || level == 3))
                        c[0x45] = level;
                }
            } else if (M8(0x2378c76u) == 5) {
                load = 1;
            }
        } else if (M8(0x2378c75u) == 5) {
            load = (int8_t)M8(0x2378c76u) > 8;
        } else if (M8(0x2378c75u) == 7) {
            load = 1;
        }
        if (load) {
            M8(0x2378ca2u) = (uint8_t)f465d00();
            c[0x25] = (uint8_t)f465d40(0x12);
            c[0x37] = (uint8_t)f465d40(0x1b);
            c[0x29] = (uint8_t)f465d40(0x14);
            c[0x2d] = (uint8_t)f465d40(0x16);
            c[0x31] = (uint8_t)f465d40(0x18);
            c[0x35] = (uint8_t)f465d40(0x1a);
            c[0x45] = (uint8_t)f465d40(0x22);
            c[0x5d] = (uint8_t)f465d40(0x2e);
            if ((int8_t)M8(0x2378ca2u) < 2) {
                c[0x45] = 0; c[0x5d] = 0; c[0x5f] = 2; c[0x49] = 2; c[0x4b] = 1; c[0x4d] = 1;
            }
        }
        M8(0x2378ca4u + (uint32_t)p) = (uint8_t)(c[0x45] + c[0x5d] + c[0x4d] + c[0x4b] + c[0x49] + c[0x5f]);
        for (a = list; (v = M32(a)) != 0xffffffffu; a += 4) {
            uint32_t t = (uint32_t)((int32_t)v >> 16) & 0x3f;
            uint8_t mode = M8(0x2378ca2u);
            int keep = 1, counted = 0;   /* counted: handled by a rule that decides keep or remove */
            if (mode == 0 || mode == 1) {
                counted = t == 0x12 || t == 0x14 || t == 0x15 || t == 0x1c;
            } else if (mode == 2) {
                counted = t == 0x12 || t == 0x14 || t == 0x1b || t == 0x2e || t == 0x22;
            } else if (mode == 3) {
                counted = t == 0x12 || t == 0x1b || t == 0x14 || t == 0x22;
            }
            if (counted) {
                uint32_t at = t * 2;
                keep = stay_roll(c[at], c[at + 1]);
                c[at]--;
                if (keep) c[at + 1]--;
            } else if (t == 0x16 && mode <= 3) {
                uint8_t allowed = (uint8_t)(c[0x35] + c[0x2d] + c[0x27] + (mode >= 2 ? c[0x31] : 0));
                keep = stay_roll(c[0x2c], allowed);
                c[0x2c]--;
                if (keep) {
                    if (c[0x27] != 0) { t = 0x13; c[0x27]--; }
                    else if (c[0x2d] != 0) c[0x2d]--;
                    else if (c[0x35] != 0) { t = 0x1a; c[0x35]--; }
                    else if (mode >= 2 && c[0x31] != 0) { t = 0x18; c[0x31]--; }
                }
            } else if ((mode == 0 || mode == 1) && t == 0x2f) {
                keep = stay_roll(c[0x5e], c[0x5f]);
                c[0x5e]--;
                if (keep) c[0x5f]--;
            } else if ((mode == 0 || mode == 1) && t == 0x24) {
                uint8_t allowed = (uint8_t)(c[0x4b] + c[0x49]);
                keep = stay_roll(c[0x48], allowed);
                c[0x48]--;
                if (keep) {
                    if ((int32_t)f411ef0() % (int32_t)allowed < (int32_t)c[0x49]) c[0x49]--;
                    else { t = 0x25; c[0x4b]--; }
                }
            } else if ((mode == 0 || mode == 1) && t == 0x26) {
                keep = stay_roll(c[0x4c], c[0x4d]);
                c[0x4c]--;
                if (keep) {
                    uint8_t kind = M8(0x239988au + (uint32_t)MI8(0x2378c77u) * 0x144u + (uint32_t)p);
                    c[0x4d]--;
                    if (kind == 1) t = 0x2d;
                    else if (kind == 2) t = 0x31;
                    else if (kind == 3) t = 0x32;
                }
            } else if (mode == 3 && t == 0x2e) {
                keep = stay_roll(c[0x5c], c[0x5d]);
                c[0x5c]--;
                if (keep) {
                    c[0x5d]--;
                    xs[n & 31] = (uint8_t)((int32_t)v >> 10) & 0x1f;
                    ys[n & 31] = (uint8_t)((int32_t)v >> 4) & 0x1f;
                    n++;
                }
            } else if (mode == 3 && t == 0xc) {
                uint32_t x = (uint32_t)((int32_t)v >> 10) & 0x1f, y = (uint32_t)((int32_t)v >> 4) & 0x1f;
                uint32_t bx = px, by = py;
                int hit = 0;
                for (i = 0; i < 5; i++)
                    if (xs[i] == x && ys[i] == y) hit = 1;
                keep = hit || ((x + 1 == bx || x - 4 == bx) && (y + 1 == by || y - 4 == by));
                c[0x18]--;
            } else if (mode >= 4 || t == 0xff) {
                keep = t != 0xff;
            }
            if (!keep) {
                M32(a) = 0xfffffffeu;
                continue;
            }
            {
                uint32_t flag = M8(0x2399882u + (uint32_t)p + (uint32_t)MI8(0x2378c77u) * 0x144u);
                uint32_t rec = (uint32_t)p * 0x160cu;
                int32_t value = (int16_t)M16(0x534f88u + t * 2u);
                if (flag != 0 && t < 0xf) M32(0x237f4dcu + rec) += (uint32_t)value;
                else if (flag != 0 && t < 0x22) M32(0x237f4e8u + rec) += (uint32_t)value;
                else if (t > 0x21 && t < 0x36) {
                    M16(0x237f4a8u + rec) = (uint16_t)(M16(0x237f4a8u + rec) + M8(0x2378c8au + t));
                    M32(0x237f4e0u + rec) += (uint32_t)value;
                }
                M32(a) = t << 16 | (v & 0xffc0ffffu);
            }
        }
    }
    return 0;
}

/* 0x481930  Ghidra FUN_00481930  reference: functions/0x481930.c
 * Resets the menu, selection and cursor variables to their starting values (stores only). */
void f481930(void) {
    M8(0x23a383c) = 1;
    M8(0x23a383d) = 1;
    M8(0x239b37d) = 1;
    M8(0x239b37c) = 1;
    M8(0x239b377) = 9;
    M8(0x239b376) = 0;
    M8(0x23a383f) = 0xff;
    M8(0x23a383a) = 0;
    M8(0x239bd71) = 0;
    M8(0x239bd74) = 0;
    M8(0x23a3839) = 0;
    M8(0x23a3816) = 0;
    M8(0x23a3817) = 0;
    M8(0x23a383b) = 0;
    M8(0x239b378) = 0;
    M8(0x239b379) = 0;
    M8(0x239b37a) = 0;
    M8(0x239bd72) = 0;
    M8(0x239b37b) = 0xff;
    M8(0x23a3838) = 0xff;
    M8(0x23a3836) = 0xff;
    M8(0x239bd73) = 0;
    M8(0x23a3837) = 0;
    M8(0x239bd70) = 0xff;
    M8(0x23a383e) = 0xff;
    M8(0x239bd7c) = 0;
}

/* 0x4819d0  Ghidra FUN_004819d0  reference: functions/0x4819d0.c
 * Returns the address of the 4-byte record of the highlighted menu entry (table at 0x52aac0). */
uint32_t f4819d0(void) {
    int32_t a = MI16(0x239bda0 + 2u * M8(0x23a383f));
    int32_t b = MI8(0x239bd80 + M8(0x239bd71));
    int16_t idx = MI16(0x52afba + 2u * (uint32_t)(a + b));
    return 0x52aac0u + 4u * (uint32_t)(int32_t)idx;
}

/* 0x481a00  Ghidra FUN_00481a00  reference: functions/0x481a00.c
 * Menu action (the argument is the action: 0 back, 1 forward, 2 select, 3 start). Two halves: the menu state
 * (byte 0x534e99 == 1, switch on the previous page cVar1) and the other state (switch on the page cVar2).
 * Literal transcription; the page 0x23a383f is a signed char, as Ghidra's comparisons show. Gotos kept. */
uint32_t f481a00(int8_t param_1) {
    int8_t cVar1, cVar2;
    int32_t iVar5, iVar6, iVar7, sVar4;
    uint8_t bVar8, uVar10, uVar3;
    uint32_t uVar9, base, pl;
    int32_t iVar5b;

    cVar2 = MI8(0x23a383f);
    if (M8(0x534e99) == 1) {
        if (param_1 == 0) {
            if (MI8(0x23a383f) == -1) {
                M8(0x23a383f) = 0;
                M8(0x23a3840) = M8(0x239b377);
                uVar10 = 9;
            } else {
                uVar10 = M8(0x23a3840);
            }
            f498cc0(uVar10);
            f483460(1);
            return 0;
        }
        if (param_1 == 1) {
            if (MI8(0x23a383f) == 0x19) {
                f492e00();
            }
            M8(0x23a383f) = M8(0x52afb8 + 2u * (uint32_t)(int32_t)MI16(0x239bda0 + 2u * (uint32_t)(int32_t)MI8(0x23a383f)));
            if (MI8(0x23a383f) == -1) {
                M8(0x23a383f) = 0;
            }
            f483460(1);
            return 0;
        }
        if (param_1 == 2) {
            if (MI8(0x23a383f) == 0x19) {
                f492e00();
            }
            cVar1 = MI8(0x23a383f);
            cVar2 = MI8(0x239bd80 + M8(0x239bd71));
            if (M8(0x23a3800 + (uint32_t)(int32_t)cVar2) != 1) {
                return 1;
            }
            iVar5 = MI8(0x23a383f);
            M8(0x2218fb8 + (uint32_t)iVar5) = (uint8_t)cVar2;
            sVar4 = MI16(0x52afba + 2u * (uint32_t)((int32_t)MI16(0x239bda0 + 2u * (uint32_t)iVar5) + (int32_t)cVar2));
            iVar6 = sVar4;
            iVar7 = iVar6 * 4;
            cVar2 = MI8(0x52aac0 + (uint32_t)iVar7);
            if (cVar2 == 1) {
                M8(0x23a383f) = M8(0x52aac1 + (uint32_t)iVar7);
                M8(0x23a3837) = M8(0x52aac2 + (uint32_t)iVar6);
                f483460(1);
                return 0;
            }
            if (cVar2 == 5) {
                M8(0x239bd74) = M8(0x52aac1 + (uint32_t)iVar7);
                return 0;
            }
            if (cVar2 == 2) {
                M8(0x23a383f) = M8(0x52afb8 + 2u * (uint32_t)(int32_t)MI16(0x239bda0 + 2u * (uint32_t)iVar5));
                uVar10 = M8(0x52aac2 + (uint32_t)iVar6);
                uVar3 = M8(0x52aac1 + (uint32_t)iVar7);
                if (MI8(0x23a383f) == -1) {
                    f498cc0(M8(0x23a3840));
                } else {
                    f483460(1);
                }
                switch (cVar1) {
                case 2:
                    break;
                case 3:
                case 9:
                    iVar6 = 0;
                    iVar5b = 9;
                    do {
                        if (MI32(0x2399dfc + 4u * (uint32_t)iVar5b) == -1) {
                            iVar6 = iVar6 + 1;
                        }
                        iVar5b = iVar5b - 1;
                    } while (-1 < iVar5b);
                    if ((99 < sVar4) && (sVar4 < 0x6e)) {
                        M8(0x2399d40) = uVar10;
                        return 0;
                    }
                    if (sVar4 == 0x62) {
                        if (iVar6 < 1) {
                            M8(0x23a383f) = (uint8_t)cVar1;
                            f483460(1);
                            return 0;
                        }
                        M8(0x23a383f) = M8(0x52ac49);
                        f498cc0(0x13);
                        return 0;
                    }
                    break;
                case 7:
                case 0x11:
                case 0x12:
                case 0x16:
                case 0x1a:
                case 0x1d:
                    M8(0x534e84) = 1;
                    M8(0x534e99) = 0;
                    M8(0x2378c75) = uVar3;
                    M8(0x2378c76) = uVar10;
                    f498c70();
                    return 0;
                case 0xd:
                    if (sVar4 == 0x10) {
                        M8(0x2378c47) = 1;
                        M8(0x23a383f) = 0xd;
                        f483460(1);
                        return 0;
                    }
                    if (sVar4 == 0x11) {
                        M8(0x23a383f) = 0xff;
                        f498cc0(M8(0x23a3840));
                        f483460(1);
                        return 0;
                    }
                    break;
                case 0x1b:
                    if (sVar4 == 0x17) {
                        f498cc0(8);
                        return 0;
                    }
                    if (sVar4 == 0x2c) {
                        M8(0x23a383f) = M8(0x52ab71);
                        f498cc0(0xc);
                        return 0;
                    }
                    if (sVar4 == 0x2d) {
                        M8(0x23a383f) = M8(0x52ab75);
                        f498cc0(0xe);
                    }
                    break;
                case 0x1f:
                    M8(0x23a3839) = uVar10;
                    f4a83b0();
                    f435ea0();
                    f4a7f30(0x1c);
                    f4a8210();
                    M8(0x23a383f) = 0x1f;
                    f483460(1);
                    return 0;
                case 0x20:
                    if (sVar4 == 0x10) {
                        f42c960(M8(0x23a3837));
                        f483460(1);
                        return 0;
                    }
                    break;
                default:
                    break;
                }
                return 0;
            }
        }
        return 3;
    }

    /* the other state: the page at entry is cVar2 */
    iVar5 = 0;
    if (param_1 == 0) {
        if (MI8(0x23a383f) == -1) {
            M8(0x23a3840) = M8(0x239b377);
            M8(0x23a383f) = 10;
            f483460(1);
            f498cc0(1);
            return 0;
        }
        M8(0x23a383f) = 0xff;
        f498cc0(M8(0x23a3840));
        return 0;
    }
    if (param_1 == 3) {
        M8(0x23a3840) = M8(0x239b377);
        M8(0x23a383f) = 4;
        f483460(1);
        f498cc0(1);
        return 0;
    }
    if (param_1 == 1) {
        M8(0x23a383f) = 0xff;
        f498cc0(M8(0x23a3840));
        return 0;
    }
    if (param_1 != 2) {
        return 3;
    }
    cVar1 = MI8(0x239bd80 + M8(0x239bd71));
    if (M8(0x23a3800 + (uint32_t)(int32_t)cVar1) != 1) {
        return 1;
    }
    iVar6 = MI8(0x23a383f);
    M8(0x2218fb8 + (uint32_t)iVar6) = (uint8_t)cVar1;
    sVar4 = MI16(0x52afba + 2u * (uint32_t)((int32_t)MI16(0x239bda0 + 2u * (uint32_t)iVar6) + (int32_t)cVar1));
    iVar6 = sVar4;
    iVar7 = iVar6 * 4;
    cVar1 = MI8(0x52aac0 + (uint32_t)iVar7);
    if (cVar1 == 1) {
        M8(0x23a383f) = M8(0x52aac1 + (uint32_t)iVar7);
        M8(0x23a3837) = M8(0x52aac2 + (uint32_t)iVar6);
        f483460(1);
        return 0;
    }
    if (cVar1 == 6) {
        uVar10 = M8(0x52aac1 + (uint32_t)iVar7);
        M8(0x23a383f) = 0xff;
        f498cc0(M8(0x23a3840));
        f498cc0(uVar10);
        return 0;
    }
    if (cVar1 != 2) {
        return 3;
    }
    uVar10 = M8(0x52aac2 + (uint32_t)iVar6);
    M8(0x23a383f) = 0xff;
    f498cc0(M8(0x239b376));
    switch (cVar2) {
    case 1:
        if (sVar4 == 0xc4) {
            if (((M8(0x2378c75) != 7) && (M8(0x2378c75) != 8)) || (M8(0x2378ca2) != 0)) {
                iVar5 = f4210e0((int32_t)M8(0x2378c6c), 0x1d, 0);
                if (iVar5 < 1) {
                    return 0;
                }
                f4070c0((int32_t)M8(0x2378c6c), 0x1d, M8(0x237f442 + M8(0x2378c6c) * 0x160cu));
                return 0;
            }
            base = M8(0x2378c6c) * 0x160cu;
            bVar8 = M8(0x237f493 + base);
            if (bVar8 == 0xff) {
                return 0;
            }
            do {
                uVar9 = bVar8;
                iVar5b = (int32_t)(base + uVar9 * 0x24u);
                bVar8 = M8(0x237ff01 + (uint32_t)iVar5b);
                f4070c0((int32_t)M8(0x2378c6c), (int32_t)(M16(0x237ff02 + (uint32_t)iVar5b) >> 10), (int32_t)uVar9);
            } while (bVar8 != 0xff);
            return 0;
        }
        if (sVar4 != 0xc6) {
            if (sVar4 != 9) {
                return 0;
            }
            if (MI8(0x23a383f) != -1) {
                f498c70();
            }
            f498cc0(0x15);
            return 0;
        }
        base = M8(0x2378c6c) * 0x160cu;
        if (((M8(0x2378c75) == 7) || (M8(0x2378c75) == 8)) && (M8(0x2378ca2) == 0)) {
            bVar8 = M8(0x237f493 + base);
            while (bVar8 != 0xff) {
                uVar9 = bVar8;
                iVar5b = (int32_t)(base + uVar9 * 0x24u);
                bVar8 = M8(0x237ff01 + (uint32_t)iVar5b);
                f4070c0((int32_t)M8(0x2378c6c), (int32_t)(M16(0x237ff02 + (uint32_t)iVar5b) >> 10), (int32_t)uVar9);
            }
        } else if (((M8(0x2378c75) == 7) || (M8(0x2378c75) == 8)) &&
                   (iVar5 = f4210e0((int32_t)M8(0x2378c6c), 0x1d, 0), iVar5 > 0)) {
            f4070c0((int32_t)M8(0x2378c6c), 0x1d, M8(0x237f442 + base));
        }
        if (M8(0x2378c75) == 6) {
            f465ab0();
            f4a84d0();
        }
        M8(0x534e99) = 1;
        M8(0x2378c76) = 0;
        M8(0x2378c77) = 0;
        M8(0x2378c78) = 0;
        M8(0x534e84) = 2;
        if (M8(0x2378c75) == 1) {
            M8(0x23a383f) = 7;
            f498c70();
        } else if (M8(0x2378c75) == 2) {
            M8(0x23a383f) = 0x11;
            f498c70();
        } else if (M8(0x2378c75) == 3) {
            M8(0x23a383f) = 0x12;
            f498c70();
        } else if (M8(0x2378c75) == 4) {
            M8(0x23a383f) = 0x16;
            f498c70();
        } else if (MI8(0x23a383f) != -1) {
            f498c70();
        }
        f498cc0(9);
        if (M8(0x2378c75) == 7) {
            f49e060();
            if (M8(0x2378c7c) == 1) {
                f49aff0();
                return 0;
            }
            f49b060();
            return 0;
        }
        break;
    case 2:
    case 0xa:
    case 0x13:
        break;
    case 0xb:
    case 0xc:
        f4860c0(uVar10, 0xff);
        return 0;
    case 0xf:
        if (sVar4 == 0xe) {
            base = M8(0x2378c6c) * 0x160cu;
            M8(0x237f4b2 + base) = 0;
            M16(0x237f4a0 + base) = 0;
            return 0;
        }
        if (sVar4 != 0xf) {
            switch (uVar10) {
            case 0x72:
            case 0x73:
            case 0x76:
            case 0x77:
            case 0x78:
                f486750();
                M8(0x239bd73) = uVar10;
                f486630(0x1b);
                f498cc0(10);
                return 0;
            default:
                f4071c0((int32_t)M8(0x2378c6c), 0, uVar10, 1);
                return 0;
            }
        }
        pl = M8(0x2378c6c);
        iVar6 = 0x20;
        bVar8 = 0;
        do {
            iVar5 = iVar5 + ((int32_t)((1u << (bVar8 & 0x1f)) & M32(0x237f430 + 4u * pl * 0x583u)) >> (bVar8 & 0x1f));
            bVar8 = bVar8 + 1;
            iVar6 = iVar6 - 1;
        } while (iVar6 != 0);
        if ((iVar5 < 4) &&
            ((M32(0x239995c + 4u * (pl + M8(0x2378c77) * 0x51u)) & 0xfffu) != M32(0x237f430 + 4u * pl * 0x583u))) {
            if ((MI8(0x2378c75) < 5) || (M8(0x2378c75) == 6)) {
                do {
                    do {
                        iVar5 = f411ef0();
                        iVar5 = iVar5 % 0xc;
                        uVar9 = 1u << ((uint8_t)iVar5 & 0x1f);
                    } while ((M32(0x239995c + 4u * (pl + M8(0x2378c77) * 0x51u)) & uVar9) == 0);
                } while ((M32(0x237f430 + 4u * pl * 0x583u) & uVar9) != 0);
            } else if (iVar5 == 1) {
                do {
                    do {
                        iVar5 = f411ef0();
                        iVar5 = iVar5 % 0xc;
                        uVar9 = 1u << ((uint8_t)iVar5 & 0x1f);
                    } while ((M32(0x239995c + 4u * (pl + M8(0x2378c77) * 0x51u)) & uVar9) == 0);
                } while (((M32(0x237f430 + 4u * pl * 0x583u) & uVar9) != 0) || (iVar5 == 4) ||
                         ((iVar5 == 5 || (6 < iVar5))));
            } else if (iVar5 == 2) {
                do {
                    do {
                        iVar5 = f411ef0();
                        iVar5 = iVar5 % 0xc;
                        uVar9 = 1u << ((uint8_t)iVar5 & 0x1f);
                    } while ((M32(0x239995c + 4u * (pl + M8(0x2378c77) * 0x51u)) & uVar9) == 0);
                } while (((M32(0x237f430 + 4u * pl * 0x583u) & uVar9) != 0) || (iVar5 < 4) || (iVar5 == 6));
            } else {
                do {
                    do {
                        iVar5 = f411ef0();
                        iVar5 = iVar5 % 0xc;
                        uVar9 = 1u << ((uint8_t)iVar5 & 0x1f);
                    } while ((M32(0x239995c + 4u * (pl + M8(0x2378c77) * 0x51u)) & uVar9) == 0);
                } while ((M32(0x237f430 + 4u * pl * 0x583u) & uVar9) != 0);
            }
        } else {
            iVar5 = M8(0x237f488 + M8(0x2378c6c) * 0x160cu) + 0xc;
        }
        base = M8(0x2378c6c) * 0x160cu;
        M16(0x237f4a0 + base) = 0x1e;
        M8(0x237f4b2 + base) = (uint8_t)((iVar5 + 0x6e));
        return 0;
    case 0x10:
        if (sVar4 == 0xd4) {
            f407390((int32_t)M8(0x2378c6c), 1);
            return 0;
        }
        f4072d0((int32_t)M8(0x2378c6c), uVar10);
        M8(0x23a3836) = 0xff;
        M8(0x23a3838) = 0xff;
        return 0;
    case 0x14:
        f407400((int32_t)M8(0x2378c6c), uVar10, 1000);
        return 0;
    case 0x15:
        if (sVar4 == 0x10) {
            M8(0x534e99) = 1;
            M8(0x2378c76) = 0;
            M8(0x2378c77) = 0;
            M8(0x534e84) = 1;
            f498cc0(9);
        }
        break;
    default:
        return 2;
    }
    return 0;
}

/* 0x482760  Ghidra FUN_00482760  reference: functions/0x482760.c
 * Builds the text of a menu entry or a build-list line at 0x2378cc0 from the "$" codes of the entry text (table
 * 0x239b380). Literal transcription; the Ghidra locals are kept (local_30 is an int[12] at SCRATCH + 0x3800).
 * Ghidra's gotos to LAB_00482987, LAB_0048329c and the end label are kept.
 * Open: the two signed compares of DAT_023a383f and the division by iVar5 when it is 0 (both as Ghidra shows). */
void f482760(int32_t param_1, uint32_t param_2) {
    const uint32_t L30 = SCRATCH + 0x3800u;
    uint32_t pc, pcVar9, pcVar10, p2, base, pl, uVar11, uVar4, uVar3, puVar13;
    int32_t iVar5, iVar6, iVar7, i, iVar5x;
    int16_t sVar2;
    int8_t cVar1;
    uint8_t bVar8;
    int32_t iVar5b;

    M32(L30 + 0) = 0;
    M32(L30 + 4) = 0;
    M32(L30 + 4 * 1) = 1;
    M32(L30 + 4 * 2) = 3;
    M32(L30 + 4 * 3) = 5;
    M32(L30 + 4 * 4) = 0;
    M32(L30 + 4 * 5) = 5;
    M32(L30 + 4 * 6) = 10;
    M32(L30 + 4 * 7) = 20;
    M32(L30 + 4 * 8) = 30;
    M32(L30 + 4 * 9) = 45;
    M32(L30 + 4 * 10) = 60;
    M32(L30 + 4 * 11) = 75;
    /* local_30[k] is M32(L30 + 4k): the reads below use MI32(L30 + ...). */

    if (param_2 == 1u) {
        param_1 = MI8(0x239bd80 + M8(0x239bd71));
    }
    sVar2 = MI16(0x52afba + 2u * (uint32_t)(int32_t)(MI16(0x239bda0 + 2u * M8(0x23a383f)) + param_1));
    pc = 0x2378cc0u;
    if (MI8(0x23a383f) != -1) {
        pcVar9 = M32(0x239b380 + 4u * (uint32_t)((int32_t)param_2 + 2 * (int32_t)sVar2));
        iVar5x = (int32_t)param_2;
        (void)iVar5x;
        do {
            uVar11 = M32(0x534e88);
            if (M8(pcVar9) == '$') {
                uVar4 = (uint32_t)((int32_t)MI8(pcVar9 + 1) - 0x30);
                pcVar10 = pcVar9 + 2;
                if (((int32_t)uVar4 < 0) || (9 < (int32_t)uVar4)) {
                    pcVar10 = pcVar9 + 1;
                    uVar4 = M8(0x52aac2u + (uint32_t)(int32_t)sVar2);
                }
                p2 = pcVar10 + 1;
                switch (MI8(pcVar10)) {
                case 'O':
                    pl = M8(0x2378c6c);
                    base = pl * 0x160cu;
                    uVar11 = M16(0x237f4ee + M8(0x23a3836) * 0xcu + base) >> 10;
                    if (MI16(0x534f88 + uVar11 * 2u) == 0 && M8(0x23a3838) < 0xfe &&
                        M8(0x536480 + (M16(0x237ff02 + M8(0x23a3838) * 0x24u + base) >> 10)) == 3) {
                        uVar11 = M16(0x237ff02 + M8(0x23a3838) * 0x24u + base) >> 10;
                    }
                    iVar6 = f484d60(pc, M32(0x535828 + 4u * uVar11));
                    pc = pc + (uint32_t)iVar6;
                    break;
                case 'R':
                    pl = M8(0x2378c6c);
                    base = pl * 0x160cu;
                    iVar6 = (int32_t)(base + M8(0x23a3836) * 0xcu);
                    uVar11 = M16(0x237f4ee + (uint32_t)iVar6) >> 10;
                    iVar5 = (MI16(0x534f88 + uVar11 * 2u) * 0x4b) / 100;
                    if (iVar5 == 0) {
                        if (M8(0x23a3838) < 0xfe) {
                            if (M8(0x536480 + (M16(0x237ff02 + M8(0x23a3838) * 0x24u + base) >> 10)) == 3) {
                                iVar5 = (MI16(0x534f88 + 2u * (M16(0x237ff02 + M8(0x23a3838) * 0x24u + base) >> 10)) * 0x4b) / 100;
                            }
                            goto L_f89;
                        }
                    } else {
                    L_f89:
                        if (M8(0x23a3838) < 0xfe) {
                            iVar6 = (((int32_t)M8(0x237f4f2 + (uint32_t)iVar6) * 200) / (int32_t)M8(0x53516c + uVar11) - 100) +
                                    (MI32(0x237f420 + 4u * pl * 0x583u) * 200) / iVar5;
                            if (100 < iVar6) {
                                iVar6 = 100;
                            }
                            iVar6 = f484d80(pc, iVar6);
                            pc = pc + (uint32_t)iVar6;
                            break;
                        }
                    }
                    iVar6 = (((int32_t)M8(0x237f4f2 + (uint32_t)iVar6) * 100) / (int32_t)M8(0x53516c + uVar11)) +
                            (MI32(0x237f420 + 4u * pl * 0x583u) * 100) / iVar5;
                    if (100 < iVar6) {
                        iVar6 = 100;
                    }
                    iVar6 = f484d80(pc, iVar6);
                    pc = pc + (uint32_t)iVar6;
                    break;
                case 'V':
                    iVar6 = f484d60(pc, 0x2399d41u + M8(0x2399d40) * 0x10u);
                    pc = pc + (uint32_t)iVar6;
                    break;
                case 'b':
                    iVar6 = f484d80(pc, MI16(0x535090 + uVar4 * 2u));
                    pc = pc + (uint32_t)iVar6;
                    break;
                case 'g':
                    if ((M8(0x2399df1 + uVar4) & 0x80) == 0x80) {
                        iVar6 = f484d60(pc, M32(0x535808));
                    } else {
                        iVar6 = f484d60(pc, M32(0x53580c));
                    }
                    pc = pc + (uint32_t)iVar6;
                    break;
                case 'i':
                    if (M32(0x534e88) == 0xffffffffu) {
                        iVar6 = f484d60(pc, 0x52b3a0);
                        pc = pc + (uint32_t)iVar6;
                    } else {
                        iVar6 = f484d80(pc, (int32_t)(M32(0x534e88) & 0xffu));
                        pc = pc + (uint32_t)iVar6;
                        iVar6 = f484d60(pc, 0x52b39c);
                        pc = pc + (uint32_t)iVar6;
                        iVar6 = f484d80(pc, (int32_t)((uVar11 >> 8) & 0xffu));
                        pc = pc + (uint32_t)iVar6;
                        iVar6 = f484d60(pc, 0x52b39c);
                        pc = pc + (uint32_t)iVar6;
                        iVar6 = f484d80(pc, (int32_t)((uVar11 >> 16) & 0xffu));
                        pc = pc + (uint32_t)iVar6;
                        iVar6 = f484d60(pc, 0x52b39c);
                        iVar7 = f484d80(pc + (uint32_t)iVar6, (int32_t)(uVar11 >> 24));
                        pc = pc + (uint32_t)iVar6 + (uint32_t)iVar7;
                    }
                    break;
                case 'l':
                    cVar1 = MI8(p2);
                    p2 = pcVar10 + 2;
                    uVar11 = M32(0x2399e14 + uVar4 * 4u) >> ((((int32_t)cVar1 - 0x30) * 8) & 0x1f);
                    iVar5 = 0;
                    iVar6 = 8;
                    do {
                        iVar5 = iVar5 + (int32_t)(uVar11 & 1u);
                        uVar11 = (uint32_t)((int32_t)uVar11 >> 1);
                        iVar6 = iVar6 - 1;
                    } while (iVar6 != 0);
                    if (iVar5 == 0) {
                        iVar6 = f484d60(pc, 0x52b398);
                        pc = pc + (uint32_t)iVar6;
                    } else if (iVar5 == 8) {
                        iVar6 = f484d60(pc, M32(0x536250));
                        pc = pc + (uint32_t)iVar6;
                    } else {
                        iVar6 = f484d60(pc, M32(0x53624c));
                        pc = pc + (uint32_t)iVar6;
                        iVar6 = f484d60(pc, 0x52a034);
                        iVar7 = f484d80(pc + (uint32_t)iVar6, iVar5);
                        pc = pc + (uint32_t)iVar6 + (uint32_t)iVar7;
                    }
                    break;
                case 'm':
                    iVar5 = 0;
                    cVar1 = MI8(p2);
                    p2 = pcVar10 + 2;
                    uVar11 = M32(0x239a3c0 + M8(0x52aac2u + (uint32_t)(int32_t)MI16(0x52afba + 2u * (uint32_t)(int32_t)(MI16(0x239bda0 + 2u * M8(0x23a383f)) + (int32_t)MI8(0x239bd80 + M8(0x239bd71))))) * 4u);
                    iVar6 = 0xf;
                    do {
                        if ((uVar11 & 3u) == (uint32_t)((int32_t)cVar1 - 0x30)) {
                            iVar5 = iVar5 + 1;
                        }
                        uVar11 = (uint32_t)((int32_t)uVar11 >> 2);
                        iVar6 = iVar6 - 1;
                    } while (iVar6 != 0);
                    iVar6 = f484d80(pc, iVar5);
                    pc = pc + (uint32_t)iVar6;
                    break;
                case 'o':
                    pl = M8(0x2378c6c);
                    base = pl * 0x160cu;
                    uVar3 = M16(0x237f4ee + M8(0x23a3836) * 0xcu + base);
                    if (M8(0x23a3838) != 0xff) {
                        uVar3 = M16(0x237ff02 + M8(0x23a3838) * 0x24u + base);
                    }
                    iVar6 = f484d60(pc, M32(0x535828 + 4u * (uVar3 >> 10)));
                    pc = pc + (uint32_t)iVar6;
                    break;
                case 'p':
                    iVar6 = f484d80(pc, MI16(0x534f88 + uVar4 * 2u));
                    pc = pc + (uint32_t)iVar6;
                    break;
                case 'r':
                    pl = M8(0x2378c6c);
                    base = pl * 0x160cu;
                    iVar6 = (int32_t)(base + M8(0x23a3836) * 0xcu);
                    iVar5 = (MI16(0x534f88 + 2u * (M16(0x237f4ee + (uint32_t)iVar6) >> 10)) * 0x4b) / 100;
                    if (iVar5 == 0 && M8(0x23a3838) < 0xfe &&
                        M8(0x536480 + (M16(0x237ff02 + M8(0x23a3838) * 0x24u + base) >> 10)) == 3) {
                        iVar5 = (MI16(0x534f88 + 2u * (M16(0x237ff02 + M8(0x23a3838) * 0x24u + base) >> 10)) * 0x4b) / 100;
                    }
                    uVar11 = M8(0x53516c + (M16(0x237f4ee + (uint32_t)iVar6) >> 10));
                    iVar6 = (int32_t)(((uVar11 - M8(0x237f4f2 + (uint32_t)iVar6)) * (uint32_t)iVar5)) / (int32_t)uVar11;
                    if (MI32(0x237f420 + 4u * pl * 0x583u) < iVar6) {
                        iVar6 = MI32(0x237f420 + 4u * pl * 0x583u);
                    }
                    iVar6 = f484d80(pc, iVar6);
                    pc = pc + (uint32_t)iVar6;
                    break;
                case 's':
                    iVar6 = f484d80(pc, M8(0x2399df1 + uVar4) & 0xfu);
                    pc = pc + (uint32_t)iVar6;
                    break;
                case 't':
                    iVar7 = 0;
                    iVar6 = 0;
                    do {
                        bVar8 = (uint8_t)iVar6;
                        iVar6 = iVar6 + 2;
                        iVar7 = iVar7 + MI32(L30 + 4u * (uint32_t)(((int32_t)M32(0x239a3c0 + uVar4 * 4u) >> (bVar8 & 0x1f)) & 3));
                    } while (iVar6 < 0x1e);
                    iVar6 = 0;
                    do {
                        if (MI32(L30 + 4u * (uint32_t)(iVar6 + 4)) <= iVar7) {
                            iVar5 = iVar6;
                        }
                        iVar6 = iVar6 + 1;
                    } while (iVar6 < 8);
                    iVar6 = f484d60(pc, M32(0x535f2c + 4u * (uint32_t)iVar5));
                    pc = pc + (uint32_t)iVar6;
                    break;
                case 'v':
                    iVar6 = f484d60(pc, 0x2399d41u + uVar4 * 0x10u);
                    pc = pc + (uint32_t)iVar6;
                    break;
                case 'x':
                    pl = M8(0x2378c6c);
                    base = pl * 0x160cu;
                    if (M8(0x23a3838) == 0xff) {
                        iVar6 = (int32_t)(base + M8(0x23a3836) * 0xcu);
                        iVar6 = f484d80(pc, (MI16(0x534f88 + 2u * (M16(0x237f4ee + (uint32_t)iVar6) >> 10)) * (int32_t)M8(0x237f4f2 + (uint32_t)iVar6)) /
                                              (int32_t)(M8(0x53516c + (M16(0x237f4ee + (uint32_t)iVar6) >> 10)) * 2));
                        pc = pc + (uint32_t)iVar6;
                    } else {
                        iVar6 = MI16(0x534f88 + 2u * (M16(0x237ff02 + M8(0x23a3838) * 0x24u + base) >> 10));
                        if (M8(0x536480 + (M16(0x237ff02 + M8(0x23a3838) * 0x24u + base) >> 10)) == 3) {
                            iVar7 = (int32_t)(base + M8(0x23a3836) * 0xcu);
                            iVar6 = f484d80(pc, (iVar6 * (int32_t)M8(0x237f4f2 + (uint32_t)iVar7)) /
                                                  (int32_t)(M8(0x53516c + (M16(0x237f4ee + (uint32_t)iVar7) >> 10)) * 2));
                            pc = pc + (uint32_t)iVar6;
                        } else {
                            iVar6 = f484d80(pc, iVar6 >> 1);
                            pc = pc + (uint32_t)iVar6;
                        }
                    }
                    break;
                case 'z':
                    cVar1 = MI8(p2);
                    p2 = pcVar10 + 3;
                    iVar6 = MI32(0x2399e40 + 4u * (uint32_t)(M8(0x2399d40) * 0x20 + ((int32_t)cVar1 - 0x30) * 10 - 0x30 + (int32_t)MI8(pcVar10 + 2)));
                    iVar5b = (iVar6 % 0xe10) / 0x3c;
                    iVar7 = f484d80(pc, iVar6 / 0xe10);
                    pc = pc + (uint32_t)iVar7;
                    iVar7 = f484d60(pc, 0x52b394);
                    pc = pc + (uint32_t)iVar7;
                    iVar7 = f484d80(pc, iVar5b);
                    pc = pc + (uint32_t)iVar7;
                    iVar7 = f484d60(pc, 0x52b390);
                    pc = pc + (uint32_t)iVar7;
                    iVar6 = f484d80(pc, iVar6 + ((iVar6 / 0xe10) * 0x3c + iVar5b) * -0x3c);
                    iVar7 = f484d60(pc + (uint32_t)iVar6, 0x52b38c);
                    pc = pc + (uint32_t)iVar6 + (uint32_t)iVar7;
                    break;
                default:
                    break;
                }
            } else {
                M8(pc) = M8(pcVar9);
                pc = pc + 1;
                p2 = pcVar9 + 1;
            }
            if (M8(p2 - 1) == 0) {
                goto L29c;
            }
            pcVar9 = p2;
        } while (1);
    }
    /* the page-less branch */
    pl = M8(0x2378c6c);
    base = pl * 0x160cu;
    iVar5 = (int32_t)(base + M8(0x23a3836) * 0xcu);
    uVar3 = M16(0x237f4f0 + (uint32_t)iVar5);
    uVar11 = M16(0x237f4ee + (uint32_t)iVar5) >> 10;
    if (M8(0x23a3836) > 0xfd || (M16(0x237f4ee + (uint32_t)iVar5) >> 10) > 0x1d) {
        goto L987;
    }
    if (M8(0x23a3838) > 0xfd) {
        uVar4 = ((uint32_t)M8(0x237f4f2 + (uint32_t)iVar5) * 100u) / (uint32_t)M8(0x53516c + uVar11);
        iVar5 = f484d60(0x2378cc0u, M32(0x535828 + 4u * uVar11));
        puVar13 = 0x2378cc0u + (uint32_t)iVar5;
        iVar5 = f484d60(puVar13, 0x52b3b4);
        puVar13 = puVar13 + (uint32_t)iVar5;
        if (uVar4 == 0) {
            uVar4 = 1;
        }
        iVar5 = f484d80(puVar13, (int32_t)uVar4);
        iVar6 = f484d60(puVar13 + (uint32_t)iVar5, 0x52b3b0);
        pc = puVar13 + (uint32_t)iVar5 + (uint32_t)iVar6;
        if ((uVar3 >> 14) != 1u) {
            if (uVar11 == 0x18) {
                if (MI32(0x237f420 + 4u * pl * 0x583u) < 0x7d1) {
                    iVar5 = f484d60(pc, M32(0x5359a0));
                } else {
                    iVar5 = f4210e0((int32_t)pl, 0x18, 0);
                    iVar5 = (MI32(0x237f420 + 4u * pl * 0x583u) - 2000) / iVar5;
                    if (iVar5 < 1) {
                        iVar5 = f484d60(pc, M32(0x5359a0));
                    } else {
                        iVar5 = f484d80(pc, iVar5);
                        pc = pc + (uint32_t)iVar5;
                        iVar5 = f484d60(pc, M32(0x53599c));
                    }
                }
                pc = pc + (uint32_t)iVar5;
            } else if (uVar11 == 0x1b) {
                f4185a0((int32_t)pl);
            }
        }
    L987:
        if (M8(0x23a3838) > 0xfd) {
            goto L29c;
        }
    }
    uVar4 = M16(0x237ff02 + M8(0x23a3838) * 0x24u + base) >> 10;
    iVar5 = (int32_t)(((uint32_t)M8(0x237f4f2 + M8(0x23a3836) * 0xcu + base) * 200u) / (uint32_t)M8(0x53516c + uVar11)) - 100;
    if (M8(0x536480 + uVar4) == 1) {
        iVar6 = f484d60(pc, M32(0x535828 + 4u * uVar11));
        pc = pc + (uint32_t)iVar6;
        iVar6 = f484d60(pc, 0x52a034);
        pc = pc + (uint32_t)iVar6;
        iVar6 = f484d60(pc, M32(0x535990));
        pc = pc + (uint32_t)iVar6;
        iVar6 = f484d60(pc, 0x52a034);
        iVar7 = f484d60(pc + (uint32_t)iVar6, M32(0x535828 + 4u * uVar4));
        pc = pc + (uint32_t)iVar6 + (uint32_t)iVar7;
        iVar6 = f484d60(pc, 0x52b3b4);
    } else {
        if (M8(0x536480 + uVar4) != 3) {
        L29c:
            M8(pc) = 0;
            return;
        }
        iVar6 = f484d60(pc, M32(0x535828 + 4u * uVar4));
        pc = pc + (uint32_t)iVar6;
        iVar6 = f484d60(pc, 0x52b3b4);
    }
    pc = pc + (uint32_t)iVar6;
    if (iVar5 == 0) {
        iVar5 = 1;
    }
    iVar5 = f484d80(pc, iVar5);
    iVar6 = f484d60(pc + (uint32_t)iVar5, 0x52b3b0);
    M8(pc + (uint32_t)iVar5 + (uint32_t)iVar6) = 0;
    (void)i;
}

/* 0x483320  Ghidra FUN_00483320  reference: functions/0x483320.c
 * Formats an event message into 0x2378ec0 ("$" codes: b, e, k, o, s, v) and adds it to the message log
 * (FUN_0047ec70). Strings are arena addresses; the message is written before the log call. */
void f483320(int32_t param_1, int32_t param_2, int32_t param_3) {
    uint32_t pcVar1, pcVar3, pcVar4;
    int32_t iVar2;

    if (M32(0x2378c54) != 0) {
        pcVar4 = M32(0x535808 + 4u * (uint32_t)param_1);
        pcVar3 = 0x2378ec0u;
        do {
            if (M8(pcVar4) == '$') {
                pcVar1 = pcVar4 + 1;
                pcVar4 = pcVar4 + 2;
                switch (M8(pcVar1)) {
                case 'b':
                    iVar2 = f484d60(pcVar3, M32(0x535828 + 4u * (uint32_t)param_3));
                    pcVar3 = pcVar3 + (uint32_t)iVar2;
                    break;
                case 'e':
                    iVar2 = f484d60(pcVar3, M32(0x535998 + 4u * (uint32_t)param_3));
                    pcVar3 = pcVar3 + (uint32_t)iVar2;
                    break;
                case 'k':
                    iVar2 = f484d80(pcVar3, param_3);
                    pcVar3 = pcVar3 + (uint32_t)iVar2;
                    break;
                case 'o':
                    iVar2 = f484d60(pcVar3, 0x237f3e0u + 0x10u * (uint32_t)param_3);
                    pcVar3 = pcVar3 + (uint32_t)iVar2;
                    break;
                case 's':
                    iVar2 = f484d60(pcVar3, 0x237f3e0u + 0x10u * (uint32_t)param_2);
                    pcVar3 = pcVar3 + (uint32_t)iVar2;
                    break;
                case 'v':
                    iVar2 = f484d80(pcVar3, param_2);
                    pcVar3 = pcVar3 + (uint32_t)iVar2;
                    break;
                default:
                    break;
                }
            } else {
                M8(pcVar3) = M8(pcVar4);
                pcVar3 = pcVar3 + 1;
                pcVar4 = pcVar4 + 1;
            }
        } while (M8(pcVar4 - 1) != 0);
        M8(pcVar3) = 0;
        f47ec70(0x2378ec0u, M32(0x2378c54));
        f4a7480(0x39);
    }
}

/* 0x483460  Ghidra FUN_00483460  reference: functions/0x483460.c */
void f483460(int32_t param_1) {
    uint8_t cVar1, cVar2, cVar3, count;
    int32_t player, iVar16, i;
    uint32_t P, uVar9, uVar13, G;
    int32_t iVar14;   /* gold + the second amount of the player record */

    cVar1 = (uint8_t)f4210e0(MI32(0x2378c6c), 0x15, 0);
    cVar2 = (uint8_t)f4210e0(MI32(0x2378c6c), 0x16, 0);
    cVar3 = (uint8_t)f4210e0(MI32(0x2378c6c), 0x14, 0);
    f4210e0(MI32(0x2378c6c), 0x12, 0);
    for (i = 0; i < 0x16; i++) M8(0x239b360 + i) = M8(0x23a3800 + i);
    player = MI32(0x2378c6c);
    M8(0x239bd7c) = M8(0x239bd80 + M8(0x239bd71));
    for (i = 0; i < 0x16; i++) M8(0x23a3820 + i) = M8(0x239bd80 + i);
    M8(0x23a383e) = M8(0x23a383a);
    iVar16 = MI8(0x23a383f);
    count = M8(0x2219008 + iVar16);
    M8(0x23a383a) = count;
    P = (uint32_t)player * 0x160c;
    iVar14 = (int32_t)(M32(0x237f428 + P) + M32(0x237f420 + P));
    uVar9 = M32(0x237f42c + P);
    for (i = 0; i < (int32_t)count; ) {
        M8(0x239bd80 + i) = (uint8_t)i;
        M8(0x23a3800 + i) = 1;
        i = (int8_t)(i + 1);
    }

    /* the word of the unlocked items of this player in the current game */
#define TBL(a) M32((a) + (uint32_t)(MI32(0x2378c6c) + MI8(0x2378c77) * 0x51) * 4u)
#define CB ((uint32_t)(MI8(0x2378c77) * 0x144))
#define LOCKED (M8(0x2378c74) == 1 && M8(0x2399977 + CB) == 0)
#define TIME (MI32(0x2378c54) >> 4)
#define CALL(n) f484cb0((int8_t)(n))
#define NEED(cost, k) if (iVar14 < MI16(cost)) M8(0x23a3800 + (k)) = 0
    switch (iVar16) {
    case 1:
        if (M8(0x2378c75) != 7) CALL(2);
        break;
    case 3: {
        int32_t n = 0, c;
        for (c = 9; c >= 0; c--) {
            if (M8(0x2399dfc + c) == 0xff) { n++; CALL(c + 1); }
        }
        if (n == 0) CALL(0);
        break;
    }
    case 4: {
        uint8_t type_a = 0, busy_a = 0, type_b = 0, busy_b = 0, hurt = 0;
        uint8_t owned = M8(0x23a3838), sel;
        uint32_t state;
        if (owned != 0xff) {
            type_a = (uint8_t)(M16(0x237ff02 + (uint32_t)owned * 0x24u + P) >> 10);
            busy_a = M8(0x237ff1d + (uint32_t)owned * 0x24u + P);
        }
        sel = M8(0x23a3836);
        if (sel != 0xff) {
            uint32_t r = P + (uint32_t)sel * 0xc;
            type_b = (uint8_t)(M16(0x237f4ee + r) >> 10);
            hurt = M8(0x237f4f2 + r) < M8(0x53516c + type_b);
            busy_b = M8(0x237f4f3 + r);
        }
        state = M16(0x237f4f0 + (uint32_t)sel * 0xc + P) >> 14;
        if (owned == 0xff || LOCKED || state == 1 || busy_b != 0 || busy_a != 0 || type_b == 0x1d) CALL(0xc);
        if ((int32_t)M8(0x239997d + CB) * 0x3c < TIME) CALL(0xb);
        if ((cVar2 == 0 && cVar3 == 0) || LOCKED) CALL(10);
        uVar13 = TBL(0x2399934);
        sel = M8(0x23a3836);
        state = M16(0x237f4f0 + (uint32_t)sel * 0xc + (uint32_t)MI32(0x2378c6c) * 0x160c) >> 14;
        /* the chain of the original: a type that fits its entry skips the removals before the next one */
        if (type_b == 0x19 && state != 1) goto L77f;
        CALL(9);
        if (type_b == 0x14 && state != 1) goto L796;
    L77f:
        CALL(8);
        if (type_b == 0x1d && state != 1) goto L7ad;
    L796:
        CALL(7);
        if (type_b == 0x13 && state != 1) goto L7d0;
    L7ad:
        CALL(6);
        if (type_b == 0x1a && (uVar13 & uVar9) != uVar13 && state != 1) goto L7e7;
    L7d0:
        CALL(5);
        if (type_b == 0x1b && state != 1) goto L7f1;
    L7e7:
        CALL(4);
    L7f1:
        if (!hurt || cVar3 == 0 ||
            (M8(0x237f4f1 + (uint32_t)M8(0x23a3836) * 0xc + (uint32_t)MI32(0x2378c6c) * 0x160c) & 0xc0) != 0 ||
            LOCKED || (int32_t)M8(0x239997e + CB) * 0x3c < TIME) CALL(3);
        if (type_a != 0x38) CALL(2);
        if (owned == 0xff) CALL(1);
        if (TIME > (int32_t)M8(0x239997d + CB) * 0x3c || LOCKED) CALL(0);
        break;
    }
    case 5: {
        int32_t c;
        for (c = 9; c >= 0; c--)
            if (M8(0x2399dfc + c) == 0xff || (int8_t)c == MI8(0x2399d40)) CALL(c);
        break;
    }
    case 7: case 0x11: case 0x12: case 0x16: {
        int32_t base = iVar16 == 7 ? 0 : iVar16 == 0x11 ? 8 : iVar16 == 0x12 ? 16 : 24;
        int32_t c;
        G = M32(0x2399e14 + (uint32_t)MI8(0x2399d40) * 4u);
        for (c = 6; c >= 0; c--)
            if ((G & (1u << (base + c))) == 0) CALL(c + 1);
        break;
    }
    case 9: {
        int32_t n = 0, c;
        for (c = 9; c >= 0; c--) {
            if (M8(0x2399dfc + c) == 0xff) { n++; CALL(c + 1); }
        }
        if (n >= 9) CALL(0xb - n);
        break;
    }
    case 10:
        if (!(TIME <= (int32_t)M8(0x239997d + CB) * 0x3c && (cVar2 != 0 || cVar3 != 0))) CALL(0);
        break;
    case 0xb:
        uVar13 = TBL(0x239994c);
        if (!(uVar13 & 0x80000) || !(uVar9 & 0x10)) CALL(0xf);
        if (!(uVar13 & 0x10) || !(uVar9 & 0x2000)) CALL(0xe);
        if (!(uVar13 & 0x10000) || !(uVar9 & 0x8000)) CALL(0xd);
        if (!(uVar13 & 0x8000) || !(uVar9 & 0x4000)) CALL(0xc);
        if (!(uVar13 & 0x800) || !(uVar9 & 0x800)) CALL(0xb);
        if (!(uVar13 & 0x400) || !(uVar9 & 0x100)) CALL(10);
        if (!(uVar13 & 0x200)) CALL(9);
        if (!(uVar13 & 0x4000) || !(uVar9 & 0x200)) CALL(8);
        if (!(uVar13 & 0x20000)) CALL(7);
        if (!(uVar13 & 0x40000) || !(uVar9 & 1)) CALL(6);
        if (!(uVar13 & 0x2000) || !(uVar9 & 8)) CALL(5);
        if (!(uVar13 & 0x1000)) CALL(4);
        if (!(uVar13 & 8) || !(uVar9 & 0x1000)) CALL(3);
        if (!(uVar13 & 2)) CALL(2);
        if (!(uVar13 & 4) || !(uVar9 & 0x400)) CALL(1);
        if (!(uVar13 & 1)) CALL(0);
        break;
    case 0xc:
        uVar13 = TBL(0x23999b4);
        if (cVar3 == 0) {
            int32_t c;
            for (c = 0xe; c > 2; c--) CALL(c);
            CALL(1);
            if (!(uVar13 & 0x40000)) CALL(0);
            if (!(uVar13 & 0x100000)) CALL(2);
        } else {
            if ((int32_t)M8(0x239997c + CB) * 0x3c < TIME) {
                CALL(0xe);
                CALL(0xd);
                CALL(0xc);
                CALL(0xb);
            } else {
                if (!(uVar13 & 0x2000) || !(uVar9 & 2)) CALL(0xe);
                if (!(uVar13 & 0x1000) || (uVar9 & 2)) CALL(0xd);
                if (!(uVar13 & 0x40) || !(uVar9 & 2)) CALL(0xc);
                if (!(uVar13 & 1) || (uVar9 & 2)) CALL(0xb);
            }
            if (!(uVar13 & 0x10000000)) CALL(10);
            CALL(9);
            if (!(uVar13 & 0x8000000)) CALL(8);
            if (!(uVar13 & 0x4000000)) CALL(7);
            if (!(uVar13 & 0x2000000)) CALL(6);
            if (!(uVar13 & 0x1000000)) CALL(5);
            if (!(uVar13 & 0x200000)) CALL(4);
            if (!(uVar13 & 0x400000)) CALL(3);
            if (!(uVar13 & 0x100000)) CALL(2);
            if (!(uVar13 & 0x80000)) CALL(1);
            if (!(uVar13 & 0x40000)) CALL(0);
        }
        break;
    case 0xf: {
        int32_t n = 0, c;
        uVar13 = M32(0x237f430 + (uint32_t)player * 0x160c);
        /* arithmetic shift as in the original: bit 31 counts as -1 */
        for (c = 0; c < 0x20; c++) n = (int8_t)(n + ((int32_t)((1u << c) & uVar13) >> c));
        if (uVar13 & 0xf000) n = 5;
        if (M16(0x237f4a0 + P) == 0) CALL(0x11);
        if (M16(0x237f4a0 + (uint32_t)MI32(0x2378c6c) * 0x160c) != 0 || n > 4) CALL(0x10);
        for (c = 0xf; c >= 1; c--)
            if (!(uVar13 & (1u << c))) CALL(c);
        if (!(uVar13 & 1)) CALL(0);
        break;
    }
    case 0x10: {
        static const uint32_t mask[19] = {
            0x20, 0x40, 4, 0x400, 0x2000, 0x1000, 8, 0x8000, 0x4000, 0x100,
            0x800, 1, 0x200, 0x10000, 0x20000, 0x40000, 0x80000, 2, 0x10
        };
        uint8_t f[19], level;
        int32_t c, any;
        if (M16(0x237f49e + P) == 0) CALL(0x13);
        uVar13 = TBL(0x2399934);
        for (c = 0; c < 19; c++) f[c] = !(uVar9 & mask[c]) && (uVar13 & mask[c]);
        any = (uVar9 & (0x800 | 0x2000 | 0x4000 | 0x8000)) != 0;
        if (!((uVar9 & 0x1000) && (uVar9 & 0x400) && (uVar9 & 8) && (uVar9 & 0x100) && (uVar9 & 0x200) && any))
            f[18] = 0;
        level = M8(0x237f488 + P);
        if (!(uVar9 & 0x400) || level != 0) f[4] = 0;
        if (!(uVar9 & 0x400) || level != 1) f[10] = 0;
        if (!(uVar9 & 8) || level != 2) f[8] = 0;
        if (!(uVar9 & 8) || level != 3) f[7] = 0;
        if (!(uVar9 & 0x40000)) {
            f[16] = 0;
            if (!(uVar9 & 0x20000)) {
                f[15] = 0;
                if (!(uVar9 & 0x10000)) f[14] = 0;
            }
        }
        for (c = 18; c >= 0; c--)
            if (!f[c]) CALL(c);
        break;
    }
    case 0x14: {
        int32_t c;
        for (c = 3; c >= 0; c--)
            if (c == MI32(0x2378c6c) || (uint8_t)f4210e0(c, 0x1d, 0) == 0) CALL(c);
        break;
    }
    case 0x1f:
        G = M32(0x2399e14 + (uint32_t)MI8(0x2399d40) * 4u);
        if (!(G & 0x400)) CALL(0xe);
        if (!(G & 0x20)) CALL(0xd);
        if (!(G & 0x2000000)) CALL(0xc);
        if (!(G & 2)) CALL(0xb);
        if (!(G & 0x1000000)) CALL(10);
        if (!(G & 0x1000)) CALL(9);
        if (!(G & 0x200)) CALL(8);
        if (!(G & 0x10000)) CALL(7);
        if (!(G & 0x20000)) CALL(6);
        if (!(G & 0x100)) CALL(5);
        if (!(G & 0x80000000u)) CALL(4);
        if (!(G & 0x800000)) CALL(3);
        if (!(G & 0x8000)) CALL(2);
        if (!(G & 0x80)) CALL(1);
        break;
    default:
        break;
    }

    switch (MI8(0x23a383f)) {
    case 4: {
        uint32_t q = (uint32_t)MI32(0x2378c6c) * 0x160c;
        if (MI16(0x237f4a2 + q) < (int16_t)f4185a0(MI32(0x2378c6c))) M8(0x23a3804) = 0;
        if (M8(0x23a3836) < 0xfe) {
            int32_t type = (int8_t)(M16(0x237f4ee + (uint32_t)M8(0x23a3836) * 0xc + q) >> 10);
            if (iVar14 < MI16(0x534f88 + type * 2) / (int32_t)M8(0x53516c + type)) M8(0x23a3803) = 0;
        }
        if ((int32_t)M8(0x2399978 + CB) - 2 <= (int32_t)M8(0x237f48f + q) + (int32_t)M8(0x237f48e + q))
            M8(0x23a3800) = 0;
        if ((int32_t)M8(0x237f497 + q) <= (int32_t)M8(0x237f496 + q) + (int32_t)M8(0x237f495 + q)) {
            M8(0x23a380a) = 0;
            M8(0x23a380b) = 0;
        }
        break;
    }
    case 0xb:
        if (cVar2 == 0)
            for (i = 2; i < 16; i++) M8(0x23a3800 + i) = 0;
        if ((uint8_t)f4210e0(MI32(0x2378c6c), 0x15, 0) == 0)
            for (i = 0xb; i < 16; i++) M8(0x23a3800 + i) = 0;
        NEED(0x534fcc, 0); NEED(0x534fd0, 1); NEED(0x534fce, 2); NEED(0x534fd2, 3);
        NEED(0x534fe4, 4); NEED(0x534fe6, 5);
        if (iVar14 < MI16(0x534ff0) || (uint8_t)f4212d0(MI32(0x2378c6c), 0x34) > 0 || cVar1 == 0) M8(0x23a3806) = 0;
        NEED(0x534fee, 7); NEED(0x534fe8, 8); NEED(0x534fde, 9); NEED(0x534fe0, 10);
        NEED(0x534fe2, 11); NEED(0x534fea, 12); NEED(0x534fec, 13); NEED(0x534fd4, 14);
        if (iVar14 < MI16(0x534faa) || (uint8_t)f4210e0(MI32(0x2378c6c), 0x11, 1) > 0) M8(0x23a380f) = 0;
        break;
    case 0xc:
        if (iVar14 < MI16(0x534fac) ||
            (int32_t)M8(0x239997b + CB) <= (int32_t)(uint8_t)f4210e0(MI32(0x2378c6c), 0x12, 1))
            M8(0x23a3800) = 0;
        NEED(0x534fae, 1); NEED(0x534fb0, 2); NEED(0x534fb4, 3); NEED(0x534fb2, 4); NEED(0x534fb8, 5);
        if (iVar14 < MI16(0x534fba) || (uint8_t)f4210e0(MI32(0x2378c6c), 0x19, 1) > 0) M8(0x23a3806) = 0;
        NEED(0x534fbc, 7); NEED(0x534fbe, 8); NEED(0x534fc0, 10); NEED(0x534f88, 11);
        NEED(0x534f94, 12); NEED(0x534fa0, 13); NEED(0x534fa2, 14);
        break;
    case 0xf:
        if (MI16(0x237f4a0 + (uint32_t)MI32(0x2378c6c) * 0x160c) > 0)
            for (i = 0; i < 16; i++) M8(0x23a3800 + i) = 0;
        if (TIME <= (int32_t)M8(0x2399980 + CB + (uint32_t)MI32(0x2378c6c)) * 10)
            for (i = 0; i < 16; i++) M8(0x23a3800 + i) = 0;
        for (i = 0; i < 16; i++) NEED(0x535064 + 2 * i, i);
        break;
    case 0x10: {
        static const struct { uint32_t bit, cost; } t[19] = {
            {0x20, 0x535046}, {0x40, 0x535048}, {4, 0x535040}, {0x400, 0x535050}, {0x2000, 0x535056},
            {0x1000, 0x535054}, {8, 0x535042}, {0x8000, 0x53505a}, {0x4000, 0x535058}, {0x100, 0x53504c},
            {0x800, 0x535052}, {1, 0x53503c}, {0x200, 0x53504e}, {0x10000, 0x53505c}, {0x20000, 0x53505e},
            {0x40000, 0x535060}, {0x80000, 0x535062}, {2, 0x53503e}, {0x10, 0x535044}
        };
        for (i = 0; i < 19; i++)
            if ((uVar9 & t[i].bit) || iVar14 < MI16(t[i].cost)) M8(0x23a3800 + i) = 0;
        if (MI16(0x237f49e + (uint32_t)MI32(0x2378c6c) * 0x160c) > 0)
            for (i = 0; i < 19; i++) M8(0x23a3800 + i) = 0;
        break;
    }
    case 0x14:
        if (iVar14 < 1000 || (uint8_t)f4210e0(MI32(0x2378c6c), 0x18, 0) == 0)
            for (i = 0; i < 4; i++) M8(0x23a3800 + i) = 0;
        break;
    default:
        break;
    }

    {
        int8_t page = MI8(0x23a383f);
        uint8_t old = M8(0x239bd70), n, same = 0;
        for (i = 0; i < 0x16; i++)
            if (M8(0x23a3820 + i) == M8(0x239bd80 + i) && M8(0x239b360 + i) == M8(0x23a3800 + i)) same++;
        if (same == 0x16 && M8(0x23a383e) == M8(0x23a383a) && old == (uint8_t)page && param_1 != 1) return;
        M8(0x239bd71) = 0;
        if (old == (uint8_t)page) M8(0x2218fb8 + page) = M8(0x239bd7c);
        n = M8(0x23a383a);
        for (i = 0; i < (int32_t)n; i++)
            if (M8(0x239bd80 + (int8_t)i) == M8(0x2218fb8 + page)) M8(0x239bd71) = (uint8_t)i;
        if (n == 0) {
            f498c70();
            return;
        }
        if (M8(0x239b377) == 9) {
            f488360(n, 0);
            page = MI8(0x23a383f);
        }
        M8(0x239bd70) = (uint8_t)page;
    }
#undef NEED
#undef TBL
#undef CB
#undef LOCKED
#undef TIME
#undef CALL
}

/* 0x484cb0  Ghidra FUN_00484cb0  reference: functions/0x484cb0.c
 * Removes one entry from the byte list at 0x239bd80 (count at 0x23a383a). */
void f484cb0(int8_t param_1) {
    int32_t iVar1;
    uint32_t iVar2, puVar3, puVar4;
    M8(0x23a383a) = (uint8_t)(M8(0x23a383a) - 1);
    if (M8(0x23a383a) != 0) {
        iVar1 = param_1;
        if (iVar1 <= (int32_t)(uint32_t)M8(0x23a383a)) {
            puVar3 = 0x239bd81u + (uint32_t)iVar1;
            puVar4 = 0x239bd80u + (uint32_t)iVar1;
            for (iVar2 = ((uint32_t)M8(0x23a383a) - (uint32_t)iVar1) + 1u; iVar2 != 0; iVar2--) {
                M8(puVar4) = M8(puVar3);
                puVar3 = puVar3 + 1;
                puVar4 = puVar4 + 1;
            }
        }
    }
}

/* 0x484cf0  Ghidra FUN_00484cf0  reference: functions/0x484cf0.c
 * Counts the entries of each menu page and where each page starts (word table at 0x52afb8, -2 ends a page). */
void f484cf0(void) {
    int16_t sVar1, sVar2;
    int8_t cVar3;
    int32_t iVar4;

    sVar2 = 1;
    M16(0x239bda0) = 0;
    iVar4 = 1;
    do {
        cVar3 = 0;
        sVar1 = MI16(0x52afb8 + 2u * (uint32_t)(int32_t)sVar2);
        while (sVar1 != -2) {
            cVar3 = (int8_t)(cVar3 + 1);
            sVar2 = (int16_t)(sVar2 + 1);
            sVar1 = MI16(0x52afb8 + 2u * (uint32_t)(int32_t)sVar2);
        }
        sVar2 = (int16_t)(sVar2 + 2);
        M8(iVar4 + 0x2219007u) = (uint8_t)cVar3;
        if (iVar4 < 0x26) {
            M16(0x239bda0 + 2u * (uint32_t)iVar4) = (uint16_t)(MI16(0x239bd9e + 2u * (uint32_t)iVar4) + (int16_t)cVar3 + 2);
        }
        iVar4 = iVar4 + 1;
    } while (iVar4 < 0x27);
}

/* 0x484d60  Ghidra FUN_00484d60  reference: functions/0x484d60.c
 * Copies a string without its terminator; returns the number of characters copied. */
int32_t f484d60(uint32_t param_1, uint32_t param_2) {
    int32_t iVar1 = 0;
    int8_t cVar2 = MI8(param_2);
    if (cVar2 != 0) {
        do {
            M8(param_1) = (uint8_t)cVar2;
            cVar2 = MI8(param_2 + 1);
            param_1 = param_1 + 1;
            param_2 = param_2 + 1;
            iVar1 = iVar1 + 1;
        } while (cVar2 != 0);
    }
    return iVar1;
}

/* 0x484d80  Ghidra FUN_00484d80  reference: functions/0x484d80.c
 * Writes a decimal number (no terminator); returns its length, or writes "0" and returns 1 for zero. */
int32_t f484d80(uint32_t param_1, int32_t param_2) {
    int32_t iVar1, iVar2 = 1000000, iVar3 = 0;
    do {
        iVar1 = param_2 / iVar2;
        if ((0 < iVar1) || ((iVar1 == 0 && (0 < iVar3)))) {
            M8(param_1) = (uint8_t)((int8_t)iVar1 + '0');
            param_1 = param_1 + 1;
            iVar3 = iVar3 + 1;
        }
        param_2 = param_2 - iVar1 * iVar2;
        iVar2 = iVar2 / 10;
    } while (0 < iVar2);
    if (iVar3 == 0) {
        M8(param_1) = '0';
        return 1;
    }
    return iVar3;
}

/* 0x484de0  Ghidra FUN_00484de0  reference: functions/0x484de0.c
 * Cursor one row down; skips the rows whose cell equals the one under the cursor (tables 0x2380104 / 0x2380404). */
/* Grid index of the cursor cell: player block base (0x160c per player) + column + row * 24 (see 0x484de0). */
static uint32_t grid_index(void) {
    return (uint32_t)M8(0x2378c6c) * 0x160cu + (uint32_t)(int32_t)MI8(0x239b379) + (uint32_t)(int32_t)MI8(0x239b378) * 0x18u;
}

void f484de0(void) {
    M8(0x239b378) = (uint8_t)(MI8(0x239b378) + 1);
    if (MI8(0x239b378) > 0x1f) {
        M8(0x239b378) = 0;
    }
    if ((int32_t)M8(0x239bd78) < 0xfe) {
        if (M8(0x2380104 + grid_index()) == M8(0x239bd78)) {
            do {
                M8(0x239b378) = (uint8_t)(MI8(0x239b378) + 1);
                if (MI8(0x239b378) > 0x1f) {
                    M8(0x239b378) = 0;
                }
            } while (M8(0x2380104 + grid_index()) == M8(0x239bd78));
            return;
        }
    } else if ((int32_t)M8(0x239bdec) < 0xd) {
        if (M8(0x2380404 + grid_index()) == M8(0x239bdec)) {
            do {
                M8(0x239b378) = (uint8_t)(MI8(0x239b378) + 1);
                if (MI8(0x239b378) > 0x1f) {
                    M8(0x239b378) = 0;
                }
            } while (M8(0x2380404 + grid_index()) == M8(0x239bdec));
        }
    }
}

/* 0x484ee0  Ghidra FUN_00484ee0  reference: functions/0x484ee0.c
 * Cursor one row up; the same skip as 0x484de0, wrapping from row 0 to row 31. */
void f484ee0(void) {
    M8(0x239b378) = (uint8_t)(MI8(0x239b378) - 1);
    if (MI8(0x239b378) < 0) {
        M8(0x239b378) = 0x1f;
    }
    if ((int32_t)M8(0x239bd78) < 0xfe) {
        if (M8(0x2380104 + grid_index()) == M8(0x239bd78)) {
            do {
                M8(0x239b378) = (uint8_t)(MI8(0x239b378) - 1);
                if (MI8(0x239b378) < 0) {
                    M8(0x239b378) = 0x1f;
                }
            } while (M8(0x2380104 + grid_index()) == M8(0x239bd78));
            return;
        }
    } else if ((int32_t)M8(0x239bdec) < 0xd) {
        if (M8(0x2380404 + grid_index()) == M8(0x239bdec)) {
            do {
                M8(0x239b378) = (uint8_t)(MI8(0x239b378) - 1);
                if (MI8(0x239b378) < 0) {
                    M8(0x239b378) = 0x1f;
                }
            } while (M8(0x2380404 + grid_index()) == M8(0x239bdec));
        }
    }
}

/* 0x484fd0  Ghidra FUN_00484fd0  reference: functions/0x484fd0.c
 * Cursor one column right (wraps after column 23), with the same skip along the row. */
void f484fd0(void) {
    uint32_t iVar1;
    M8(0x239b379) = (uint8_t)(MI8(0x239b379) + 1);
    if (MI8(0x239b379) > 0x17) {
        M8(0x239b379) = 0;
    }
    if ((int32_t)M8(0x239bd78) < 0xfe) {
        iVar1 = M8(0x2378c6c) * 0x160cu + (uint32_t)(int32_t)MI8(0x239b378) * 0x18u;
        if (M8(0x2380104 + iVar1 + (uint32_t)(int32_t)MI8(0x239b379)) == M8(0x239bd78)) {
            do {
                M8(0x239b379) = (uint8_t)(MI8(0x239b379) + 1);
                if (MI8(0x239b379) > 0x17) {
                    M8(0x239b379) = 0;
                }
            } while (M8(0x2380104 + iVar1 + (uint32_t)(int32_t)MI8(0x239b379)) == M8(0x239bd78));
            return;
        }
    } else if (((int32_t)M8(0x239bdec) < 0xd) &&
               (iVar1 = M8(0x2378c6c) * 0x160cu + (uint32_t)(int32_t)MI8(0x239b378) * 0x18u,
                M8(0x2380404 + iVar1 + (uint32_t)(int32_t)MI8(0x239b379)) == M8(0x239bdec))) {
        do {
            M8(0x239b379) = (uint8_t)(MI8(0x239b379) + 1);
            if (MI8(0x239b379) > 0x17) {
                M8(0x239b379) = 0;
            }
        } while (M8(0x2380404 + iVar1 + (uint32_t)(int32_t)MI8(0x239b379)) == M8(0x239bdec));
    }
}

/* 0x4850c0  Ghidra FUN_004850c0  reference: functions/0x4850c0.c
 * Cursor one column left (wraps from column 0 to 23), with the same skip along the row. */
void f4850c0(void) {
    uint32_t iVar1;
    M8(0x239b379) = (uint8_t)(MI8(0x239b379) - 1);
    if (MI8(0x239b379) < 0) {
        M8(0x239b379) = 0x17;
    }
    if ((int32_t)M8(0x239bd78) < 0xfe) {
        iVar1 = M8(0x2378c6c) * 0x160cu + (uint32_t)(int32_t)MI8(0x239b378) * 0x18u;
        if (M8(0x2380104 + iVar1 + (uint32_t)(int32_t)MI8(0x239b379)) == M8(0x239bd78)) {
            do {
                M8(0x239b379) = (uint8_t)(MI8(0x239b379) - 1);
                if (MI8(0x239b379) < 0) {
                    M8(0x239b379) = 0x17;
                }
            } while (M8(0x2380104 + iVar1 + (uint32_t)(int32_t)MI8(0x239b379)) == M8(0x239bd78));
            return;
        }
    } else if (((int32_t)M8(0x239bdec) < 0xd) &&
               (iVar1 = M8(0x2378c6c) * 0x160cu + (uint32_t)(int32_t)MI8(0x239b378) * 0x18u,
                M8(0x2380404 + iVar1 + (uint32_t)(int32_t)MI8(0x239b379)) == M8(0x239bdec))) {
        do {
            M8(0x239b379) = (uint8_t)(MI8(0x239b379) - 1);
            if (MI8(0x239b379) < 0) {
                M8(0x239b379) = 0x17;
            }
        } while (M8(0x2380404 + iVar1 + (uint32_t)(int32_t)MI8(0x239b379)) == M8(0x239bdec));
    }
}

/* 0x4856e0  Ghidra FUN_004856e0  reference: functions/0x4856e0.c
 * Cursor one row down inside the menu window (limit 0x20 - 0x239b37d). */
void f4856e0(void) {
    M8(0x239b378) = (uint8_t)(MI8(0x239b378) + 1);
    if ((int32_t)(0x20 - MI8(0x239b37d)) < MI8(0x239b378)) {
        M8(0x239b378) = 0;
    }
}

/* 0x485710  Ghidra FUN_00485710  reference: functions/0x485710.c
 * Cursor one row up inside the menu window; from row 0 it wraps to the last row of the window. */
void f485710(void) {
    M8(0x239b378) = (uint8_t)(MI8(0x239b378) - 1);
    if (MI8(0x239b378) < 0) {
        M8(0x239b378) = 0x1f;
        if (0x20 - MI8(0x239b37d) < 0x1f) {
            M8(0x239b378) = (uint8_t)(0x20 - MI8(0x239b37d));
        }
    }
}

/* 0x485750  Ghidra FUN_00485750  reference: functions/0x485750.c
 * Cursor one column right inside the window (limit 0x18 - 0x239b37c). */
void f485750(void) {
    M8(0x239b379) = (uint8_t)(MI8(0x239b379) + 1);
    if ((int32_t)(0x18 - MI8(0x239b37c)) < MI8(0x239b379)) {
        M8(0x239b379) = 0;
    }
}

/* 0x485780  Ghidra FUN_00485780  reference: functions/0x485780.c
 * Cursor one column left inside the window; from column 0 it wraps to the last column of the window. */
void f485780(void) {
    M8(0x239b379) = (uint8_t)(MI8(0x239b379) - 1);
    if (MI8(0x239b379) < 0) {
        M8(0x239b379) = 0x17;
        if (0x18 - MI8(0x239b37c) < 0x17) {
            M8(0x239b379) = (uint8_t)(0x18 - MI8(0x239b37c));
        }
    }
}

/* 0x4857c0  Ghidra FUN_004857c0  reference: functions/0x4857c0.c
 * Checks whether the cursor cell can take the building being placed. Sets the state byte 0x23a383b (2, or 3
 * when the check fails) and copies the cursor and the window size to 0x23a3816, 0x23a3817, 0x23a383c, 0x23a383d.
 * Literal transcription: the Ghidra goto labels are kept. */
void f4857c0(void) {
    uint32_t pl, base, c77, idx;
    int32_t row, col, i1, i2, i3, i4, iVar1, cA, lhs, rhs;
    uint32_t bd72;

    M8(0x23a383b) = 2;
    pl = M8(0x2378c6c);
    base = pl * 0x160cu;
    c77 = M8(0x2378c77);
    row = MI8(0x239b378);
    col = MI8(0x239b379);
    bd72 = M8(0x239bd72);

    if (bd72 < 0x22 || MI8(0x536480 + bd72) > 1) {
        if (bd72 < 0xc) {
            i4 = f41eef0((int32_t)pl, row, col - 1, 1);
            i1 = f41eef0((int32_t)pl, row - 1, col, 1);
            i2 = f41eef0((int32_t)pl, row + 1, col, 1);
            i3 = f41eef0((int32_t)pl, row, col + 1, 1);
            if (i3 + i4 + i1 + i2 == 0) {
                goto L44;
            }
        }
        i4 = 0;
        if (0 < MI8(0x239b37d)) {
            do {
                i1 = 0;
                if (0 < MI8(0x239b37c)) {
                    do {
                        if (MI8(0x2380104 + (uint32_t)(i1 + col + (int32_t)base + (row + i4) * 0x18)) != -1) {
                            goto L44;
                        }
                        i1 = i1 + 1;
                    } while (i1 < MI8(0x239b37c));
                }
                i4 = i4 + 1;
            } while (i4 < MI8(0x239b37d));
        }
        if (bd72 < 0x22 && bd72 != 0x11) {
            lhs = (int32_t)(M8(0x237f48f + base) + M8(0x237f48e + base));
            rhs = (int32_t)M8(0x2399978 + c77 * 0x144u) - 2;
            cA = lhs < rhs;
        } else {
            lhs = (int32_t)(M8(0x237f496 + base) + M8(0x237f495 + base));
            rhs = (int32_t)M8(0x237f497 + base);
            cA = lhs < rhs;
        }
        if (cA) {
            goto L4b;
        }
    } else {
        if (M8(0x237f496 + base) + M8(0x237f495 + base) < M8(0x237f497 + base)) {
            iVar1 = (int32_t)base + col + row * 0x18;
            idx = (uint32_t)iVar1;
            if (M8(0x2380104 + idx) < 0xfe) {
                uint32_t off = base + M8(0x2380104 + idx) * 0xcu;
                if ((M16(0x237f4ee + off) & 0xfc00u) < 0x3401u &&
                    (M16(0x237f4f0 + off) & 0xc000u) != 0x4000u &&
                    0xc < M8(0x2380404 + idx)) {
                    goto L4b;
                }
            }
        }
    }

L44:
    M8(0x23a383b) = 3;

L4b:
    if ((int32_t)MI16(0x534f88 + bd72 * 2u) <= (int32_t)M32(0x237f428 + base) + (int32_t)M32(0x237f420 + 4u * pl * 0x583u) &&
        (bd72 != 0x19 || f4210e0((int32_t)pl, 0x19, 1) == 0) &&
        (bd72 != 0x12 || f4210e0((int32_t)pl, 0x12, 1) < (int32_t)M8(0x239997b + c77 * 0x144u))) {
        if (bd72 < 0x22 && bd72 != 0x11) {
            if ((int32_t)(M8(0x237f48f + base) + M8(0x237f48e + base)) < (int32_t)M8(0x2399978 + c77 * 0x144u) - 1) {
                M8(0x23a3816) = (uint8_t)row;
                M8(0x23a3817) = (uint8_t)col;
                M8(0x23a383c) = M8(0x239b37d);
                M8(0x23a383d) = M8(0x239b37c);
                return;
            }
        } else {
            if (M8(0x237f496 + base) + M8(0x237f495 + base) <= M8(0x237f497 + base)) {
                M8(0x23a3816) = (uint8_t)row;
                M8(0x23a3817) = (uint8_t)col;
                M8(0x23a383c) = M8(0x239b37d);
                M8(0x23a383d) = M8(0x239b37c);
                return;
            }
        }
    }
    M8(0x23a383b) = 3;
    M8(0x23a3816) = (uint8_t)row;
    M8(0x23a3817) = (uint8_t)col;
    M8(0x23a383c) = M8(0x239b37d);
    M8(0x23a383d) = M8(0x239b37c);
}

/* 0x485ba0  Ghidra FUN_00485ba0  reference: functions/0x485ba0.c
 * State 2 (cursor on a built cell): finds the first cell of the object under the cursor and sets the state byte
 * 0x23a383b (1 when a cell is found, 0 when a free cell, 1 otherwise). State 3 (a placement check) mirrors
 * 0x4857c0. Literal transcription with the Ghidra goto label kept. */
void f485ba0(void) {
    uint32_t base, idx, bVar1, uVar6, uVar8, bd72, pl, off;
    int32_t row, col, i1, i2, i3, i4, cVar7;

    if (M8(0x239b377) == 2) {
        M8(0x23a3838) = 0xff;
        M8(0x23a3836) = 0xff;
        M8(0x23a3816) = M8(0x239b378);
        M8(0x23a3817) = M8(0x239b379);
        base = M8(0x2378c6c) * 0x160cu;
        row = MI8(0x239b378);
        col = MI8(0x239b379);
        idx = base + (uint32_t)col + (uint32_t)row * 0x18u;
        bVar1 = M8(0x2380104 + idx);
        uVar6 = bVar1;
        if (uVar6 < 0xfe) {
            M8(0x23a383b) = 1;
            M8(0x23a383c) = M8(0x536480 + (M16(0x237f4ee + uVar6 * 0xcu + base) >> 10));
            cVar7 = row;
            if (0 < row) {
                do {
                    M8(0x23a3816) = (uint8_t)(cVar7 - 1);
                    if (M8(0x2380104 + base + (uint32_t)col + (uint32_t)(int32_t)MI8(0x23a3816) * 0x18u) != uVar6) {
                        M8(0x23a3816) = (uint8_t)cVar7;
                        break;
                    }
                    cVar7 = MI8(0x23a3816);
                } while (0 < MI8(0x23a3816));
            }
            M8(0x23a3836) = (uint8_t)bVar1;
            M8(0x23a383d) = M8(0x23a383c);
            if (0 < col) {
                cVar7 = col;
                do {
                    M8(0x23a3817) = (uint8_t)(cVar7 - 1);
                    if (M8(0x2380104 + base + (uint32_t)(int32_t)MI8(0x23a3816) * 0x18u + (uint32_t)(int32_t)MI8(0x23a3817)) != uVar6) {
                        M8(0x23a3817) = (uint8_t)cVar7;
                        break;
                    }
                    cVar7 = MI8(0x23a3817);
                } while (0 < MI8(0x23a3817));
            }
        }
        bVar1 = M8(0x2380404 + idx);
        uVar8 = bVar1;
        if (bVar1 < 0xd) {
            M8(0x23a383b) = 1;
            M8(0x23a383c) = M8(0x536480 + (M16(0x237ff02 + uVar8 * 0x24u + base) >> 10));
            if (0 < MI8(0x23a3816)) {
                cVar7 = MI8(0x23a3816);
                do {
                    M8(0x23a3816) = (uint8_t)(cVar7 - 1);
                    if (M8(0x2380404 + base + (uint32_t)(int32_t)MI8(0x23a3817) + (uint32_t)(int32_t)MI8(0x23a3816) * 0x18u) != uVar8) {
                        M8(0x23a3816) = (uint8_t)cVar7;
                        break;
                    }
                    cVar7 = MI8(0x23a3816);
                } while (0 < MI8(0x23a3816));
            }
            M8(0x23a3838) = (uint8_t)bVar1;
            M8(0x23a383d) = M8(0x23a383c);
            if (0 < MI8(0x23a3817)) {
                do {
                    cVar7 = MI8(0x23a3817) - 1;
                    if (M8(0x2380404 + base + (uint32_t)(int32_t)cVar7 + (uint32_t)(int32_t)MI8(0x23a3816) * 0x18u) != uVar8) {
                        break;
                    }
                    M8(0x23a3817) = (uint8_t)cVar7;
                } while (0 < cVar7);
            }
        }
        if (uVar8 < 0xfe || uVar6 < 0xfe) {
            return;
        }
        M8(0x23a383d) = 1;
        M8(0x23a383b) = 0;
        M8(0x23a383c) = 1;
        return;
    }
    if (M8(0x239b377) != 3) {
        return;
    }
    M8(0x23a383b) = 2;
    bd72 = M8(0x239bd72);
    pl = M8(0x2378c6c);
    base = pl * 0x160cu;
    row = MI8(0x239b378);
    col = MI8(0x239b379);
    if (bd72 < 0x22 || MI8(0x536480 + bd72) > 1) {
        if (bd72 < 0xc) {
            i3 = f41eef0((int32_t)pl, row, col - 1, 1);
            i2 = f41eef0((int32_t)pl, row - 1, col, 1);
            i4 = f41eef0((int32_t)pl, row + 1, col, 1);
            i1 = f41eef0((int32_t)pl, row, col + 1, 1);
            if (i1 + i3 + i2 + i4 == 0) {
                M8(0x23a383b) = 3;
                goto L_f2a;
            }
        }
        i3 = 0;
        if (0 < MI8(0x239b37d)) {
            do {
                i2 = 0;
                if (0 < MI8(0x239b37c)) {
                    do {
                        if (MI8(0x2380104 + (uint32_t)(i2 + col + (int32_t)base + (row + i3) * 0x18)) != -1) {
                            M8(0x23a383b) = 3;
                            goto L_f2a;
                        }
                        i2 = i2 + 1;
                    } while (i2 < MI8(0x239b37c));
                }
                i3 = i3 + 1;
            } while (i3 < MI8(0x239b37d));
        }
    } else {
        idx = base + (uint32_t)col + (uint32_t)row * 0x18u;
        if (M8(0x2380104 + idx) < 0xfe) {
            off = base + M8(0x2380104 + idx) * 0xcu;
            if ((M16(0x237f4ee + off) & 0xfc00u) < 0x3401u) {
                if ((M16(0x237f4f0 + off) & 0xc000u) == 0x4000u) {
                    M8(0x23a383b) = 3;
                } else if (M8(0x2380404 + idx) < 0xe) {
                    M8(0x23a383b) = 3;
                }
            } else {
                M8(0x23a383b) = 3;
            }
        } else {
            M8(0x23a383b) = 3;
        }
    }
L_f2a:
    if ((int32_t)M32(0x237f428 + base) + (int32_t)M32(0x237f420 + 4u * pl * 0x583u) < (int32_t)MI16(0x534f88 + bd72 * 2u)) {
        M8(0x23a383b) = 3;
    }
    M8(0x23a3816) = M8(0x239b378);
    M8(0x23a3817) = M8(0x239b379);
    M8(0x23a383c) = M8(0x239b37d);
    M8(0x23a383d) = M8(0x239b37c);
}

/* 0x4860c0  Ghidra FUN_004860c0  reference: functions/0x4860c0.c
 * Selects a building or weapon type for placement: sets the type (0x239bd72), the footprint (0x239b37c), clamps
 * the cursor into the footprint and checks the cell (0x4857c0). */
void f4860c0(int32_t param_1, uint8_t param_2) {
    M8(0x239bd72) = (uint8_t)param_1;
    M8(0x239b37b) = param_2;
    f498cc0(3);
    M8(0x239b37c) = M8(0x536480 + (uint32_t)param_1);
    M8(0x239b37a) = 0;
    if (0x20 - MI8(0x239b37c) < MI8(0x239b378)) {
        M8(0x239b378) = (uint8_t)(0x20 - MI8(0x239b37c));
    }
    if (0x18 - MI8(0x239b37c) < MI8(0x239b379)) {
        M8(0x239b379) = (uint8_t)(0x18 - MI8(0x239b37c));
    }
    M8(0x239b37d) = M8(0x239b37c);
    f4857c0();
}

/* 0x486140  Ghidra FUN_00486140  reference: functions/0x486140.c
 * Sets the rotation (low two bits of the argument, byte 0x239b37a) and checks the cell again. */
void f486140(uint8_t param_1) {
    M8(0x239b37a) = param_1 & 3;
    f4857c0();
}

/* 0x486150  Ghidra FUN_00486150  reference: functions/0x486150.c
 * Acts on the placement state 0x23a383b: 0 or 1 opens the menu entry (FUN_00481a00); 2 places the object
 * (FUN_00406730) and plays sound 0x44; 3 only plays sound 0x35. */
void f486150(void) {
    switch (M8(0x23a383b)) {
    case 0:
    case 1:
        f481a00(3);
        return;
    case 2:
        f406730(M8(0x2378c6c), M8(0x239bd72), MI8(0x23a3816), MI8(0x23a3817), M8(0x239b37a));
        f4a7480(0x44);
        f498cc0(2);
        f4857c0();
        M8(0x23a383b) = 0;
        return;
    case 3:
        f498cc0(2);
        f4857c0();
        M8(0x23a383b) = 0;
        f4a7480(0x35);
        return;
    default:
        return;
    }
}

/* 0x4861f0  Ghidra FUN_004861f0  reference: functions/0x4861f0.c
 * Selects the next entry of the current build list (chain at 0x237f493 / 0x237ff01, entries of 0x24 bytes at
 * 0x237ff02). Literal transcription: Ghidra's gotos to LAB_00486321, LAB_0048630d and LAB_0048637f are kept. */
void f4861f0(void) {
    uint32_t iVar6, bVar2, uVar4, uVar5, uVar3, iVar1, uVar8, base;
    int32_t iVar7, local_c;

    iVar7 = 0;
    M8(0x2378fca) = (uint8_t)(M8(0x2378fca) + 1);
    local_c = 0;
    base = M8(0x2378c6c) * 0x160cu;
    iVar6 = base;
    bVar2 = M8(0x237f493 + iVar6);
    uVar4 = bVar2;
    if (uVar4 != 0xff) {
        do {
            iVar1 = iVar6 + uVar4 * 0x24u;
            if ((M16(0x237ff02 + iVar1) >> 10) < 0x37u && (M16(0x237ff02 + iVar1) >> 10) != 0x35u) {
                iVar7 = iVar7 + 1;
            }
            uVar4 = M8(0x237ff01 + iVar1);
        } while (uVar4 != 0xff);
        local_c = iVar7;
    }
    uVar5 = M8(0x23a3838);
    uVar4 = uVar5;
    do {
        if (local_c == 0) {
            M8(0x23a3838) = 0xff;
            M8(0x23a3836) = 0xff;
            return;
        }
        if (M8(0x23a3838) == 0xff) {
            M8(0x23a3838) = (uint8_t)bVar2;
        } else {
            M8(0x23a3838) = M8(0x237ff01 + uVar4 * 0x24u + iVar6);
        }
        if (M8(0x23a3838) == 0xff) {
            M8(0x23a3838) = (uint8_t)bVar2;
            if (bVar2 == 0xff) {
                M8(0x23a3836) = 0xff;
                M8(0x23a3838) = 0xff;
                return;
            }
        }
        uVar4 = M8(0x23a3838);
        uVar3 = M16(0x237ff02 + uVar4 * 0x24u + iVar6) >> 10;
    } while (uVar3 > 0x36u || uVar3 == 0x35u);

    if (M8(0x23a3838) == 0xff) {
        goto L321;
    }
    if (uVar3 != 0x34u) {
        if (M8(0x239b377) != 4) {
            uVar8 = 4;
            goto L30d;
        }
        goto L321;
    }
    if (M8(0x239b377) != 6) {
        uVar8 = 6;
    L30d:
        f498cc0(uVar8);
        goto L321;
    }
    M8(0x23a3836) = 0xff;
    goto L37f;

L321:
    if (M8(0x239b377) != 6) {
        f486580(M8(0x2380104 +
                   ((M16(0x237ff02 + M8(0x23a3838) * 0x24u + base) & 0x1fu) * 0x18u + base +
                    ((M16(0x237ff02 + M8(0x23a3838) * 0x24u + base) >> 5) & 0x1fu))));
        goto L37f;
    }
    M8(0x23a3836) = 0xff;

L37f:
    if (M8(0x23a3838) == uVar5) {
        return;
    }
    f4392f0();
}

/* 0x4863a0  Ghidra FUN_004863a0  reference: functions/0x4863a0.c
 * The backwards step of 0x4861f0: the previous entry of the build list (the chain is walked to its end when the
 * current entry is the first). Literal transcription, Ghidra's gotos kept. */
void f4863a0(void) {
    uint32_t iVar6, bVar2, uVar5, uVar7, uVar3, iVar1, uVar9, bVar4, base;
    int32_t iVar8, local_c;

    iVar8 = 0;
    M8(0x2378fca) = (uint8_t)(M8(0x2378fca) + 1);
    local_c = 0;
    base = M8(0x2378c6c) * 0x160cu;
    iVar6 = base;
    bVar2 = M8(0x237f493 + iVar6);
    uVar5 = bVar2;
    if (uVar5 != 0xff) {
        do {
            iVar1 = iVar6 + uVar5 * 0x24u;
            if ((M16(0x237ff02 + iVar1) >> 10) < 0x37u && (M16(0x237ff02 + iVar1) >> 10) != 0x35u) {
                iVar8 = iVar8 + 1;
            }
            uVar5 = M8(0x237ff01 + iVar1);
        } while (uVar5 != 0xff);
        local_c = iVar8;
    }
    uVar7 = M8(0x23a3838);
    uVar5 = uVar7;
    do {
        if (local_c == 0) {
            M8(0x23a3838) = 0xff;
            M8(0x23a3836) = 0xff;
            return;
        }
        if (M8(0x23a3838) == 0xff) {
            M8(0x23a3838) = (uint8_t)bVar2;
        } else {
            M8(0x23a3838) = M8(0x237ff00 + uVar5 * 0x24u + iVar6);
        }
        if (M8(0x23a3838) == 0xff) {
            if (bVar2 == 0xff) {
                M8(0x23a3836) = 0xff;
                M8(0x23a3838) = (uint8_t)bVar2;
                return;
            }
            M8(0x23a3838) = (uint8_t)bVar2;
            for (bVar4 = M8(0x237ff01 + bVar2 * 0x24u + iVar6); bVar4 != 0xff;
                 bVar4 = M8(0x237ff01 + bVar4 * 0x24u + iVar6)) {
                M8(0x23a3838) = (uint8_t)bVar4;
            }
        }
        uVar5 = M8(0x23a3838);
        uVar3 = M16(0x237ff02 + uVar5 * 0x24u + iVar6) >> 10;
    } while (uVar3 > 0x36u || uVar3 == 0x35u);

    if (M8(0x23a3838) == 0xff) {
        goto L500;
    }
    if (uVar3 != 0x34u) {
        if (M8(0x239b377) != 4) {
            uVar9 = 4;
            goto L4ed;
        }
        goto L500;
    }
    if (M8(0x239b377) != 6) {
        uVar9 = 6;
    L4ed:
        f498cc0(uVar9);
        goto L500;
    }
    M8(0x23a3836) = 0xff;
    goto L55f;

L500:
    if (M8(0x239b377) != 6) {
        f486580(M8(0x2380104 +
                   ((M16(0x237ff02 + M8(0x23a3838) * 0x24u + base) & 0x1fu) * 0x18u + base +
                    ((M16(0x237ff02 + M8(0x23a3838) * 0x24u + base) >> 5) & 0x1fu))));
        goto L55f;
    }
    M8(0x23a3836) = 0xff;

L55f:
    if (M8(0x23a3838) == uVar7) {
        return;
    }
    f4392f0();
}
