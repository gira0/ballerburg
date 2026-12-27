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

/* 0x480e50  Ghidra FUN_00480e50  reference: functions/0x480e50.c */
uint32_t f480e50(void) {
    TODO_BODY();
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

/* 0x481a00  Ghidra FUN_00481a00  reference: functions/0x481a00.c */
uint32_t f481a00(int8_t param_1) {
    TODO_BODY();
}

/* 0x482760  Ghidra FUN_00482760  reference: functions/0x482760.c */
void f482760(int32_t param_1, uint32_t param_2) {
    TODO_BODY();
}

/* 0x483320  Ghidra FUN_00483320  reference: functions/0x483320.c */
void f483320(int32_t param_1, int32_t param_2, int32_t param_3) {
    TODO_BODY();
}

/* 0x483460  Ghidra FUN_00483460  reference: functions/0x483460.c */
void f483460(int32_t param_1) {
    TODO_BODY();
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

/* 0x4857c0  Ghidra FUN_004857c0  reference: functions/0x4857c0.c */
void f4857c0(void) {
    TODO_BODY();
}

/* 0x485ba0  Ghidra FUN_00485ba0  reference: functions/0x485ba0.c */
void f485ba0(void) {
    TODO_BODY();
}

/* 0x4860c0  Ghidra FUN_004860c0  reference: functions/0x4860c0.c */
void f4860c0(int32_t param_1, uint8_t param_2) {
    TODO_BODY();
}

/* 0x486140  Ghidra FUN_00486140  reference: functions/0x486140.c */
void f486140(uint8_t param_1) {
    TODO_BODY();
}

/* 0x486150  Ghidra FUN_00486150  reference: functions/0x486150.c */
void f486150(void) {
    TODO_BODY();
}

/* 0x4861f0  Ghidra FUN_004861f0  reference: functions/0x4861f0.c */
void f4861f0(void) {
    TODO_BODY();
}

/* 0x4863a0  Ghidra FUN_004863a0  reference: functions/0x4863a0.c */
void f4863a0(void) {
    TODO_BODY();
}
