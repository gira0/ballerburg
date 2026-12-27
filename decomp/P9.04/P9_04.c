/* P9.04: C reconstruction, 40 functions 0x4182f0-0x426fa0. Game-derived: private, never committed.
   Reference: extracted_out/decomp/functions/<address>.c (Ghidra), explanations notes/P1.18*.md.
   Memory is the flat arena (arena.h): M8/M16/M32 at the original address. A player record is
   0x160c bytes; PL(p) is its offset. Original bugs keep their code and carry an ORIGINAL BUG comment. */
#include "arena.h"
#include "protos.h"

#define PL(p) ((uint32_t)(p) * 0x160cu)

/* Callees outside P9.04 (not in protos.h yet): declared here, from the Ghidra signatures. */
void f4072d0(int32_t param_1, int32_t param_2);
void f42cff0(int32_t param_1, uint32_t param_2, int32_t param_3, int32_t param_4);
void f42c5a0(int32_t param_1, int32_t param_2, uint32_t param_3);
void f42cb80(int32_t param_1, uint8_t param_2, uint32_t param_3, int32_t param_4);
void f4174b0(void);
void f4a4820(uint32_t param_1, uint32_t param_2);
void f483320(int32_t param_1, int32_t param_2, int32_t param_3, int32_t param_4);
uint32_t f42bc60(int32_t param_1, uint32_t param_2, uint32_t param_3, uint32_t param_4);
void f483460(int32_t param_1);
void f498cc0(uint32_t param_1);

/* 0x4182f0  Ghidra FUN_004182f0  reference: functions/0x4182f0.c */
void f4182f0(uint32_t param_1) {
    uint32_t P = PL(param_1);
    uint8_t cVar1 = M8(0x237f4a6 + P);
    int16_t sVar3 = (int16_t)M16(0x237f4a2 + P);
    int32_t iVar4 = (int32_t)f4185a0((int32_t)param_1);
    int32_t t;
    uint8_t cVar2;

    if (sVar3 < iVar4) {
        M16(0x237f4a2 + P) = (uint16_t)(sVar3 + 1);
        M8(0x237f4a6 + P) = 1;
    } else {
        M16(0x237f4a2 + P) = 0xff;
        M8(0x237f4a6 + P) = 0;
    }
    if ((int16_t)M16(0x237f4a0 + P) < 1 || (iVar4 = f4210e0((int32_t)param_1, 0x1b, 0), iVar4 < 1)) {
        M16(0x237f4a0 + P) = 0;
    } else {
        M16(0x237f4a0 + P) = (uint16_t)((int16_t)M16(0x237f4a0 + P) - 1);
        if ((int16_t)M16(0x237f4a0 + P) < 1 && M8(0x237f4b2 + P) != 0) {
            cVar2 = M8(0x237f4b2 + P);
            M32(0x237f430 + P) = M32(0x237f430 + P) | ((uint32_t)1 << (((uint32_t)cVar2 + 0x92u) & 0x1f));
            M8(0x237f4b2 + P) = 0;
            if (param_1 == M8(0x2399881 + (uint32_t)M8(0x2378c77) * 0x144)) {
                /* call site passes 4 arguments; Ghidra shows 3 at the callee (unverified) */
                f483320(0xb4, 0, cVar2, 0);
                f42bc60(0xd, 0x5192d0, 4, 2);
                if (M8(0x23a383f) == 0x0f) {
                    f483460(1);
                    f498cc0(2);
                    f498cc0(1);
                }
            }
        }
    }
    if ((int16_t)M16(0x237f4a2 + P) == 0xff && (int16_t)M16(0x237f4a0 + P) == 0) {
        M8(0x237f4b2 + P) = 0;
        M8(0x237f4a6 + P) = 0;
    }
    t = (int32_t)f4210e0((int32_t)param_1, 0x1b, 0);
    if (cVar1 == 1 && M8(0x237f4a6 + P) == 0 && param_1 == M8(0x2378c6c) && t != 0) {
        f483320(0xb3, 0, 0, 0);
        f42bc60(0x11, 0x5192c4, 3, 2);
    }
}

/* 0x4185a0  Ghidra FUN_004185a0  reference: functions/0x4185a0.c */
uint8_t f4185a0(int32_t param_1) {
    return M8(0x53515a + M8(0x237f4b2 + PL(param_1)));
}

/* 0x4185d0  Ghidra FUN_004185d0  reference: functions/0x4185d0.c */
void f4185d0(uint32_t param_1, int32_t param_2) {
    uint32_t P = PL(param_1);
    uint32_t Q = PL(param_2);   /* not a player: kept for clarity below, see slot */
    uint8_t bVar1 = M8(0x23b4300);
    uint8_t bVar2;
    uint32_t local_9;
    uint32_t k = bVar1 & 7;
    uint32_t slot = (uint32_t)param_2 * 0xc + P;   /* cell record of slot param_2 (0x237f4ee + slot) */
    int32_t iVar4, iVar5, iVar6;
    int16_t sVar3;
    (void)Q;

    local_9 = (uint32_t)(M16(0x237f4ee + slot) >> 10);
    if (local_9 == 0x11) {
        M32(0x23854a0 + param_1 * 4) = 0xffffffff;
    }
    if (local_9 == 0x1d) {
        f483320(0xba, bVar1 & 7, (int32_t)param_1, 0);
        if ((M8(0x2378c75) == 8 || M8(0x2378c75) == 7) && M8(0x2378ca2) == 0) {
            M8(0x2380a29 + k * 0x160c) = M8(0x2380a1d + k * 0x160c);
            M8(0x2380a1d + k * 0x160c) = 0xff;
            if (M8(0x2380a1d + k * 0x160c) != M8(0x2380a29 + k * 0x160c)) {
                M32(0x2380a08 + k * 0x160c) = (uint32_t)(MI32(0x2378c54) >> 4);
            }
            M8(0x2380a1d + P) = 1;
            M32(0x2380a08 + P) = (uint32_t)(MI32(0x2378c54) >> 4);
            f4174b0();
        } else if (M8(0x237f498 + P) != 0) {
            M8(0x237f498 + P) = 0;
            M8(0x2380a29 + P) = M8(0x2380a1d + P);
            M8(0x2380a1d + P) = 0xff;
            if (M8(0x2380a1d + P) != M8(0x2380a29 + P)) {
                M32(0x2380a08 + P) = (uint32_t)(MI32(0x2378c54) >> 4);
            }
        }
    }
    if (local_9 < 0xc) {
        f42cff0((int32_t)param_1, M16(0x237f4ee + slot) & 0x1f,
                (int8_t)((M16(0x237f4ee + slot) & 0x3e0) >> 5), 0);
    }
    if (M8(0x237f4f3 + slot) != 1) {
        if (local_9 != 0x18 && param_1 == M8(0x2378c6c) && local_9 != 0x10) {
            f483320(0xae, 0, (int32_t)local_9, 0);
        }
        f42c5a0((int32_t)k, (int32_t)param_1, local_9);
        if (((uint32_t)M16(0x237f4f0 + slot) >> 14) != 1) {
            if (local_9 == 0x18) {
                if (M8(0x237f498 + P) == 0) {
                    iVar6 = MI32(0x237f420 + P);
                    iVar5 = (int32_t)f4210e0((int32_t)param_1, 0x18, 0);
                    iVar6 = (iVar6 - 2000) / (iVar5 + 1);
                    local_9 = 0x18;
                    if (0 < iVar6) {
                        MI32(0x237f420 + P) = MI32(0x237f420 + P) - iVar6;
                    }
                    if (param_1 == M8(0x2378c6c)) {
                        f483320(0xaf, iVar6, 0x18, 0);
                    }
                } else {
                    iVar6 = MI32(0x237f420 + P);
                    iVar5 = MI32(0x237f424 + P);
                    iVar4 = (int32_t)f4210e0((int32_t)param_1, 0x18, 0);
                    iVar4 = (iVar6 + iVar5 - 2000) / (iVar4 + 1);
                    local_9 = 0x18;
                    if (0 < iVar4) {
                        MI32(0x237f424 + P) = (iVar6 + iVar5) - iVar4;
                        MI32(0x237f420 + P) = 0;
                        M32(0x237f4e4 + P) = 0;
                        M32(0x237f4e8 + P) = 0;
                        M32(0x237f4dc + P) = 0;
                        M32(0x237f4e0 + P) = 0;
                        f418fc0((int32_t)param_1);
                    }
                }
            }
            if (local_9 == 0x12) {
                sVar3 = (int16_t)M16(0x237f4a8 + P);
                iVar6 = (int32_t)f4210e0((int32_t)param_1, 0x12, 0);
                bVar2 = (uint8_t)((int32_t)sVar3 / (iVar6 + 1));
                M16(0x237f4a8 + P) = (uint16_t)(M16(0x237f4a8 + P) - (uint16_t)bVar2);
                M16(0x23809ee + P) = (uint16_t)(M16(0x23809ee + P) + (uint16_t)bVar2);
                sVar3 = (int16_t)f4210e0((int32_t)param_1, 0x12, 0);
                M16(0x237f4ac + P) = (uint16_t)(sVar3 * 10);
                f42cb80((int32_t)param_1, (uint8_t)param_2, 0xff, (int32_t)bVar2);
                if (((uint32_t)M16(0x2399944 + M8(0x2378c77) * 0x144) >> 14) == 1 &&
                    (M16(0x2399944 + M8(0x2378c77) * 0x144) & 0x3fff) == param_1) {
                    M16(0x237f4a8 + k * 0x160c) = (uint16_t)(M16(0x237f4a8 + k * 0x160c) - (uint16_t)bVar2);
                    M16(0x23809ee + k * 0x160c) = (uint16_t)(M16(0x23809ee + k * 0x160c) + (uint16_t)bVar2);
                    if ((int16_t)M16(0x237f4a8 + k * 0x160c) < 0) {
                        M16(0x237f4a8 + k * 0x160c) = 0;
                    }
                }
            }
        }
    }
}

/* 0x418c20  Ghidra FUN_00418c20  reference: functions/0x418c20.c */
uint8_t f418c20(int32_t param_1, int32_t param_2, uint32_t param_3) {
    uint32_t P = PL(param_1);
    uint8_t local_6 = 0;
    int32_t total = 0;
    uint8_t b0;
    uint8_t bVar1;
    uint8_t bVar2;

    for (b0 = 0; b0 < 0x1e; b0 = (uint8_t)(b0 + 1)) {
        if (param_3 & ((uint32_t)1 << (b0 & 0x1f))) {
            total += (int32_t)f4210e0(param_1, b0, 0);
        }
    }
    if (total == 0) {
        local_6 = 0xff;
    } else {
        bVar2 = M8(0x237f48c + P);
        for (;;) {
            bVar1 = bVar2;
            if (!(param_2 >= 0)) {
                break;
            }
            bVar2 = M8(0x237f4ed + (uint32_t)bVar1 * 0xc + P);
            if (bVar2 == 0xff) {
                bVar2 = M8(0x237f48c + P);
            }
            local_6 = bVar1;
            if (param_3 & ((uint32_t)1 << (((M16(0x237f4ee + (uint32_t)bVar1 * 0xc + P) >> 10)) & 0x1f))) {
                param_2 = param_2 - 1;
            }
        }
    }
    return local_6;
}

/* 0x418d50  Ghidra FUN_00418d50  reference: functions/0x418d50.c */
uint8_t f418d50(int32_t param_1, int32_t param_2, uint32_t param_3) {
    uint32_t P = PL(param_1);
    uint8_t local_6 = 0;
    int32_t total = 0;
    uint8_t b0;
    uint8_t bVar1;
    uint8_t bVar2;

    for (b0 = 0; b0 < 0x14; b0 = (uint8_t)(b0 + 1)) {
        if (param_3 & ((uint32_t)1 << (b0 & 0x1f))) {
            total += (int32_t)f4212d0(param_1, (int8_t)(b0 + 0x22));
        }
    }
    if (total == 0) {
        local_6 = 0xff;
    } else {
        bVar2 = M8(0x237f493 + P);
        for (;;) {
            bVar1 = bVar2;
            if (!(param_2 >= 0)) {
                break;
            }
            bVar2 = M8(0x237ff01 + (uint32_t)bVar1 * 0x24 + P);
            if (bVar2 == 0xff) {
                bVar2 = M8(0x237f493 + P);
            }
            local_6 = bVar1;
            if (param_3 & ((uint32_t)1 << ((((int8_t)(M16(0x237ff02 + (uint32_t)bVar1 * 0x24 + P) >> 10)) - 0x22u) & 0x1f))) {
                param_2 = param_2 - 1;
            }
        }
    }
    return local_6;
}

/* 0x418e80  Ghidra FUN_00418e80  reference: functions/0x418e80.c */
uint32_t f418e80(int32_t param_1) {
    uint32_t P = PL(param_1);
    uint32_t str;
    uint32_t mask;
    uint32_t bit;
    uint8_t c = 0;
    int branchA;

    if (f4210e0(param_1, 0x1a, 0) == 0) {
        return 1;
    }
    if (M8(0x237f4b1 + P) != 0) {
        return 0;
    }
    str = M32(0x5354c0 + 4u * M8(0x237f488 + P));
    mask = M32(0x237f42c + P);
    do {
        c = M8(str);
        str = str + 1;
        if (c == 0x6e) {
            return 1;
        }
        /* Ghidra's local_19 is a 32-bit window; the loop tests the whole bit (bit) against mask */
        bit = (uint32_t)1 << ((c + 0xa6) & 0x1f);
        if ((M8(0x2399934 + M8(0x2378c77) * 0x51 + (uint32_t)param_1) & (bit & 0xff)) == 0) {
            branchA = 1;
        } else {
            branchA = 0;
        }
    } while (branchA || (mask & bit) != 0);
    if ((int32_t)M32(0x237f420 + P) < (int32_t)(int16_t)M16(0x534f88 + (uint32_t)c * 2)) {
        return 0;
    }
    f4072d0(param_1, c);
    return 0;
}

/* 0x418fc0  Ghidra FUN_00418fc0  reference: functions/0x418fc0.c */
void f418fc0(int32_t param_1) {
    TODO_BODY();
}

/* 0x419af0  Ghidra FUN_00419af0  reference: functions/0x419af0.c */
void f419af0(int32_t param_1) {
    TODO_BODY();
}

/* 0x41a300  Ghidra FUN_0041a300  reference: functions/0x41a300.c */
uint32_t f41a300(int32_t param_1) {
    TODO_BODY();
}

/* 0x41aaa0  Ghidra FUN_0041aaa0  reference: functions/0x41aaa0.c */
int8_t f41aaa0(int32_t param_1) {
    TODO_BODY();
}

/* 0x41aff0  Ghidra FUN_0041aff0  reference: functions/0x41aff0.c */
uint32_t f41aff0(uint32_t param_1) {
    TODO_BODY();
}

/* 0x41c6a0  Ghidra FUN_0041c6a0  reference: functions/0x41c6a0.c */
uint32_t f41c6a0(uint32_t param_1) {
    TODO_BODY();
}

/* 0x41eef0  Ghidra FUN_0041eef0  reference: functions/0x41eef0.c */
uint32_t f41eef0(int32_t param_1, int8_t param_2, int8_t param_3, int8_t param_4) {
    uint32_t P = PL(param_1);
    uint32_t uVar1;

    if (param_2 >= 0 && param_2 < 0x20 && param_3 >= 0 && param_3 < 0x18 &&
        M8(0x2380104 + (uint32_t)(int32_t)(param_3 + param_2 * 0x18) + P) < 0xff) {
        uVar1 = M16(0x237f4ee + (uint32_t)M8(0x2380104 + (uint32_t)(int32_t)(param_3 + param_2 * 0x18) + P) * 0xc + P) >> 10;
        if (param_4 == 0 && 0xb < uVar1 && uVar1 < 0xf) {
            return 6;
        }
        if (uVar1 < 0x10) {
            return 1;
        }
    }
    return 0;
}

/* 0x41efb0  Ghidra FUN_0041efb0  reference: functions/0x41efb0.c */
uint16_t f41efb0(int32_t param_1, uint32_t param_2, uint32_t param_3) {
    uint32_t P = PL(param_1);
    uint32_t S = param_2 & 0xff;
    uint16_t W = M16(0x237ff02 + S * 0x24 + P);
    uint16_t local_a = 0;
    uint16_t local_10 = 0;
    uint16_t local_e;
    int16_t sVar1;
    uint8_t ch = M8(param_3);
    uint32_t mode = M8(0x237f486 + P);

    local_e = M16(0x237f47a + P);
    sVar1 = (int16_t)((int32_t)(int8_t)M8(0x536480 + ((uint32_t)W >> 10)) * 0x80);
    if (ch == 'y' || ch == 'Y') {
        uint32_t cell;
        local_a = W & 0x1f;
        local_10 = (uint16_t)((W & 0x3e0) >> 5);
        cell = M8(0x2380104 + (uint32_t)(int32_t)((int16_t)local_10 + (int16_t)local_a * 0x18) + P);
        if (cell < 0xfe && ((M16(0x237f4ee + cell * 0xc + P) >> 10) < 0xf)) {
            local_e = (uint16_t)(local_e - (uint16_t)M16(0x534f18 + (uint32_t)(M16(0x237f4ee + cell * 0xc + P) >> 10) * 2));
        }
        local_e = (uint16_t)(local_e + (uint16_t)M16(0x534eb0 + ((uint32_t)W >> 10) * 4));
    }
    if (ch == 'x' || ch == 'X') {
        local_a = (uint16_t)((int32_t)(int8_t)M8(0x237f478 + P) * 0x400);
        switch (mode) {
        case 0: local_a = (uint16_t)(local_a + (W & 0x1f) * 0x100 + sVar1); break;
        case 1: local_a = (uint16_t)(local_a - (int16_t)(((W & 0x3e0) >> 5) * 0x100 + sVar1)); break;
        case 2: local_a = (uint16_t)(local_a - ((W & 0x1f) * 0x100 + sVar1)); break;
        case 3: local_a = (uint16_t)(local_a + (int16_t)(((W & 0x3e0) >> 5) * 0x100 + sVar1)); break;
        }
    } else if (ch == 'z' || ch == 'Z') {
        local_10 = (uint16_t)((int32_t)(int8_t)M8(0x237f479 + P) * -0x400);
        switch (mode) {
        case 0: local_10 = (uint16_t)(local_10 - (int16_t)(((W & 0x3e0) >> 5) * 0x100 + sVar1)); break;
        case 1: local_10 = (uint16_t)(local_10 - ((W & 0x1f) * 0x100 + sVar1)); break;
        case 2: local_10 = (uint16_t)(local_10 + (int16_t)(((W & 0x3e0) >> 5) * 0x100 + sVar1)); break;
        case 3: local_10 = (uint16_t)(local_10 + ((W & 0x1f) * 0x100 + sVar1)); break;
        }
    }
    if (ch != 'x' && ch != 'X') {
        if (ch == 'y' || ch == 'Y') {
            local_a = local_e;
        } else if (ch == 'z' || ch == 'Z') {
            local_a = local_10;
        } else {
            local_a = 0;
        }
    }
    return local_a;
}

/* 0x41f420  Ghidra FUN_0041f420  reference: functions/0x41f420.c */
int16_t f41f420(int32_t param_1, uint32_t param_2, uint32_t param_3) {
    uint32_t P = PL(param_1);
    uint32_t S = param_2 & 0xff;
    uint16_t C = M16(0x237f4ee + S * 0xc + P);
    int16_t local_8 = (int16_t)((int32_t)(int8_t)M8(0x237f478 + P) * 0x400);
    int16_t sVar1 = (int16_t)M16(0x237f47a + P);
    int16_t local_e = (int16_t)((int32_t)(int8_t)M8(0x237f479 + P) * -0x400);
    int16_t sVar2 = (int16_t)((int32_t)(int8_t)M8(0x536480 + (uint32_t)(int32_t)(int16_t)(C >> 10)) * 0x80);
    uint8_t ch = M8(param_3);
    uint32_t mode = M8(0x237f486 + P);

    if (ch == 'x' || ch == 'X') {
        switch (mode) {
        case 0: local_8 = (int16_t)(local_8 + (C & 0x1f) * 0x100 + sVar2); break;
        case 1: local_8 = (int16_t)(local_8 - (int16_t)(((C & 0x3e0) >> 5) * 0x100 + sVar2)); break;
        case 2: local_8 = (int16_t)(local_8 - ((C & 0x1f) * 0x100 + sVar2)); break;
        case 3: local_8 = (int16_t)(local_8 + (int16_t)(((C & 0x3e0) >> 5) * 0x100 + sVar2)); break;
        }
    } else if (ch == 'z' || ch == 'Z') {
        switch (mode) {
        case 0: local_e = (int16_t)(local_e - (int16_t)(((C & 0x3e0) >> 5) * 0x100 + sVar2)); break;
        case 1: local_e = (int16_t)(local_e - ((C & 0x1f) * 0x100 + sVar2)); break;
        case 2: local_e = (int16_t)(local_e + (int16_t)(((C & 0x3e0) >> 5) * 0x100 + sVar2)); break;
        case 3: local_e = (int16_t)(local_e + ((C & 0x1f) * 0x100 + sVar2)); break;
        }
    }
    if (ch == 'x' || ch == 'X') {
        sVar1 = local_8;
    } else if (ch != 'y' && ch != 'Y') {
        if (ch == 'z' || ch == 'Z') {
            sVar1 = local_e;
        } else {
            sVar1 = 0;
        }
    }
    return sVar1;
}

/* 0x41f780  Ghidra FUN_0041f780  reference: functions/0x41f780.c */
void f41f780(uint32_t param_1) {
    uint32_t P = PL(param_1);
    uint16_t uStack_a = 0;
    uint32_t bStack_b;
    uint16_t uVar1;
    uint32_t count;

    M8(0x237f4b4 + P) = M8(0x23998c8 + param_1 + M8(0x2378c77) * 0x144);
    count = (uint32_t)MI32(0x534e80);
    for (bStack_b = 0; (int32_t)bStack_b < MI32(0x534e80); bStack_b = (uint8_t)(bStack_b + 1)) {
        if (M8(0x2380a1d + bStack_b * 0x160c) == 0xff) {
            M8(0x237f4b4 + P) = (uint8_t)(M8(0x237f4b4 + P) & (0xfu - (uint32_t)(int32_t)(int8_t)(1u << (bStack_b & 0x1f))));
        }
    }
    uVar1 = (uint16_t)(M8(0x2399985 + M8(0x2378c77) * 0x144) * 0x3c);
    if (uVar1 == 0) {
        uVar1 = 0x3840;
    }
    if (M8(0x237f498 + P) < 6 || M8(0x237f4b3 + P) == param_1 ||
        (int64_t)((int32_t)((int64_t)(MI32(0x2378c54) >> 4) % (int64_t)(int32_t)(uint32_t)uVar1)) < 4 ||
        M8(0x2380a1d + (uint32_t)M8(0x237f4b3 + P) * 0x160c) == 0xff) {
        for (bStack_b = 0; (int32_t)bStack_b < MI32(0x534e80); bStack_b = (uint8_t)(bStack_b + 1)) {
            uVar1 = (uint16_t)((int16_t)M16(0x23807c2 + (uint32_t)M8(0x2378c81) * 2 + bStack_b * 0x160c)
                               + (uint16_t)(M8(0x237f498 + bStack_b * 0x160c) * 10));
            if (uStack_a <= uVar1 &&
                M8(0x2380a1c + bStack_b * 0x160c) != M8(0x2380a1c + P) &&
                (M8(0x23998c4 + param_1 + M8(0x2378c77) * 0x144) & (1u << (bStack_b & 0x1f))) != 0) {
                M8(0x237f4b3 + P) = (uint8_t)bStack_b;
                uStack_a = uVar1;
            }
        }
    }
    (void)count;
}

/* 0x41f9d0  Ghidra FUN_0041f9d0  reference: functions/0x41f9d0.c */
void f41f9d0(uint32_t param_1) {
    uint32_t P = PL(param_1);
    uint8_t bVar1 = M8(0x237f4b3 + P);
    uint32_t B = PL(bVar1);
    uint8_t bVar2;
    uint8_t local_7;
    uint8_t bStack_6;

    if (MI32(0x2378c54) > 9 && bVar1 != param_1) {
        if (M8(0x237f499 + P) == 0xff) {
            for (local_7 = M8(0x237f48c + B); local_7 != 0xff; local_7 = M8(0x237f4ed + (uint32_t)local_7 * 0xc + B)) {
                f4204e0((int32_t)param_1, bVar1, local_7);
            }
            M8(0x237f499 + P) = M8(0x237f48c + B);
        } else {
            bVar2 = M8(0x237f499 + P);
            if (bVar2 == 0xff) {
                M8(0x237f499 + P) = M8(0x237f48c + B);
            } else {
                f4204e0((int32_t)param_1, bVar1, bVar2);
                M8(0x237f499 + P) = M8(0x237f4ed + (uint32_t)bVar2 * 0xc + B);
            }
        }
        if (((uint32_t)M16(0x23800d4 + P) >> 14) != bVar1) {
            for (bStack_6 = 1; bStack_6 < 0xc; bStack_6 = (uint8_t)(bStack_6 + 1)) {
                M8(0x23800d2 + (uint32_t)bStack_6 * 4 + P) = M8(0x23800d6 + (uint32_t)bStack_6 * 4 + P);
                M16(0x23800d0 + (uint32_t)bStack_6 * 4 + P) = M16(0x23800d4 + (uint32_t)bStack_6 * 4 + P);
                M8(0x23800d3 + (uint32_t)bStack_6 * 4 + P) = M8(0x23800d7 + (uint32_t)bStack_6 * 4 + P);
            }
            M8(0x2380102 + P) = 0;
            M16(0x2380100 + P) = 0xff;
            M8(0x2380103 + P) = 0;
        }
        for (bStack_6 = M8(0x237f48c + B); bStack_6 != 0xff; bStack_6 = M8(0x237f4ed + (uint32_t)bStack_6 * 0xc + B)) {
            if ((uint16_t)bStack_6 == (M16(0x23800d4 + P) & 0xff)) {
                return;
            }
        }
        for (bStack_6 = 1; bStack_6 < 0xc; bStack_6 = (uint8_t)(bStack_6 + 1)) {
            M8(0x23800d2 + (uint32_t)bStack_6 * 4 + P) = M8(0x23800d6 + (uint32_t)bStack_6 * 4 + P);
            M16(0x23800d0 + (uint32_t)bStack_6 * 4 + P) = M16(0x23800d4 + (uint32_t)bStack_6 * 4 + P);
            M8(0x23800d3 + (uint32_t)bStack_6 * 4 + P) = M8(0x23800d7 + (uint32_t)bStack_6 * 4 + P);
        }
        M8(0x2380102 + P) = 0;
        M16(0x2380100 + P) = 0xff;
        M8(0x2380103 + P) = 0;
    }
}

/* 0x41fde0  Ghidra FUN_0041fde0  reference: functions/0x41fde0.c */
void f41fde0(int32_t param_1) {
    TODO_BODY();
}

/* 0x4202d0  Ghidra FUN_004202d0  reference: functions/0x4202d0.c */
void f4202d0(int32_t param_1, int8_t param_2, int32_t param_3, int32_t param_4) {
    uint32_t P = PL(param_1);
    uint16_t local_8;
    uint16_t local_e;
    uint32_t v;

    if (param_4 != 0xff) {
        v = M16(0x23800d4 + (uint32_t)param_4 * 4 + P);
        if (((int32_t)(v & 0x100)) >> 8 == 0) {
            local_8 = f41efb0((int32_t)param_2, v & 0xff, 0x4FE288);
            local_e = f41efb0((int32_t)param_2, v & 0xff, 0x4FE280);
        } else {
            local_8 = (uint16_t)f41f420((int32_t)param_2, v & 0xff, 0x4FE288);
            local_e = (uint16_t)f41f420((int32_t)param_2, v & 0xff, 0x4FE280);
        }
        M16(0x237ff18 + (uint32_t)param_3 * 0x24 + P) = local_8;
        M16(0x237ff1a + (uint32_t)param_3 * 0x24 + P) = local_e;
        M8(0x23800d7 + (uint32_t)param_4 * 4 + P) = (uint8_t)(M8(0x23800d7 + (uint32_t)param_4 * 4 + P) + 1);
        if (((uint32_t)M16(0x237ff02 + (uint32_t)param_3 * 0x24 + P) >> 10) == 0x34) {
            uint32_t iVar1 = (uint32_t)param_3 * 0x24 + P;
            M16(0x237ff00 + iVar1 + 0x18) = local_8;
            M16(0x237ff00 + iVar1 + 0x1a) = local_e;
        } else {
            M16(0x237ff14 + (uint32_t)param_3 * 0x24 + P) = M16(0x23800d4 + (uint32_t)param_4 * 4 + P);
        }
    }
}

/* 0x4204e0  Ghidra FUN_004204e0  reference: functions/0x4204e0.c */
void f4204e0(int32_t param_1, uint32_t param_2, uint32_t param_3) {
    TODO_BODY();
}

/* 0x4210e0  Ghidra FUN_004210e0  reference: functions/0x4210e0.c */
int8_t f4210e0(int32_t param_1, uint32_t param_2, int32_t param_3) {
    uint32_t P = PL(param_1);
    uint8_t bVar1 = M8(0x536520 + (param_2 & 0xff));
    int8_t c;

    if (bVar1 == 0 || bVar1 == 1) {
        c = (int8_t)(M8(0x237f4b6 + P) + M8(0x237f4b8 + P));
    } else if (bVar1 == 2) {
        c = (int8_t)(M8(0x237f4ba + P) + M8(0x237f4bc + P) + M8(0x237f4be + P));
    } else {
        c = (int8_t)M8(0x237f4b6 + (uint32_t)bVar1 * 2 + P);
    }
    if (param_3 == 1) {
        if (bVar1 == 0 || bVar1 == 1) {
            c = (int8_t)(c + M8(0x237f4b7 + P) + M8(0x237f4b9 + P));
        } else if (bVar1 == 2) {
            c = (int8_t)(c + M8(0x237f4bb + P) + M8(0x237f4bd + P) + M8(0x237f4bf + P));
        } else {
            c = (int8_t)(c + M8(0x237f4b7 + (uint32_t)bVar1 * 2 + P));
        }
    }
    return c;
}

/* 0x4212d0  Ghidra FUN_004212d0  reference: functions/0x4212d0.c */
int8_t f4212d0(int32_t param_1, int8_t param_2) {
    uint32_t P = PL(param_1);
    int8_t local_7 = 0;
    uint8_t bStack_6;

    for (bStack_6 = M8(0x237f493 + P); bStack_6 != 0xff;
         bStack_6 = M8(0x237ff01 + (uint32_t)bStack_6 * 0x24 + P)) {
        int8_t cVar1 = (int8_t)(M16(0x237ff02 + (uint32_t)bStack_6 * 0x24 + P) >> 10);
        if (cVar1 == param_2) {
            local_7 = (int8_t)(local_7 + 1);
        }
    }
    return local_7;
}

/* 0x421380  Ghidra FUN_00421380  reference: functions/0x421380.c */
void f421380(void) {
    TODO_BODY();
}

/* 0x421ca0  Ghidra FUN_00421ca0  reference: functions/0x421ca0.c */
uint32_t f421ca0(int32_t param_1, uint8_t param_2, uint32_t param_3) {
    uint32_t P = PL(param_1);
    uint32_t cell = M8(0x2380704 + (param_3 & 0xff) + ((uint32_t)param_2 >> 2) * 0x18 + P);
    return (cell >> ((param_2 & 3) << 1)) & 3;
}

/* 0x421d00  Ghidra FUN_00421d00  reference: functions/0x421d00.c */
int32_t f421d00(int32_t param_1, uint32_t param_2, uint32_t param_3) {
    uint32_t P = PL(param_1);
    uint32_t c;
    uint8_t bVar1;
    int16_t sVar2, sVar3, local_8, local_a;
    int16_t local_6 = 0;

    for (bVar1 = M8(0x534e9e); (c = bVar1) != 0xff; bVar1 = M8(0x2399b21 + c * 10)) {
        sVar2 = (int16_t)M16(0x2399b26 + c * 10);
        sVar3 = (int16_t)M16(0x2399b28 + c * 10);
        if ((int16_t)M16(0x237f47c + P) <= sVar2 && sVar2 <= (int16_t)M16(0x237f47e + P) &&
            (int16_t)M16(0x237f480 + P) <= sVar3 && sVar3 <= (int16_t)M16(0x237f482 + P)) {
            local_8 = (int16_t)((uint32_t)((int32_t)sVar2 + (int8_t)M8(0x237f478 + P) * -0x400) >> 8);
            local_a = (int16_t)((uint32_t)((int32_t)sVar3 + (int8_t)M8(0x237f479 + P) * 0x400) >> 8);
            switch (M8(0x237f486 + P)) {
            case 0: local_a = (int16_t)-local_a; break;
            case 1: local_8 = (int16_t)-local_a; break;
            case 2: local_8 = (int16_t)-local_8; break;
            case 3: local_8 = local_a; break;
            }
            if (local_8 == (int32_t)(param_2 & 0xff) && local_a == (int32_t)(param_3 & 0xff)) {
                local_6 = (int16_t)(local_6 + 1);
            }
        }
    }
    return (int32_t)local_6;
}

/* 0x421ec0  Ghidra FUN_00421ec0  reference: functions/0x421ec0.c */
int32_t f421ec0(int32_t param_1, uint32_t param_2, uint32_t param_3) {
    uint32_t P = PL(param_1);
    uint32_t c;
    uint8_t bVar1;
    uint16_t uVar2, uVar3;
    int16_t local_c, local_a;
    int16_t local_6 = 0;

    for (bVar1 = M8(0x237f490 + P); (c = bVar1) != 0xff; bVar1 = M8(0x237fe4d + c * 6 + P)) {
        uVar2 = M16(0x237fe4e + c * 6 + P) & 0x1f;
        uVar3 = (uint16_t)((M16(0x237fe4e + c * 6 + P) >> 5) & 0x1f);
        if ((int16_t)M16(0x237f47c + P) <= (int16_t)uVar2 && (int16_t)uVar2 <= (int16_t)M16(0x237f47e + P) &&
            (int16_t)M16(0x237f480 + P) <= (int16_t)uVar3 && (int16_t)uVar3 <= (int16_t)M16(0x237f482 + P)) {
            local_a = (int16_t)((uint32_t)((int32_t)(int16_t)uVar2 + (int8_t)M8(0x237f478 + P) * -0x400) >> 8);
            local_c = (int16_t)((uint32_t)((int32_t)(int16_t)uVar3 + (int8_t)M8(0x237f479 + P) * 0x400) >> 8);
            switch (M8(0x237f486 + P)) {
            case 0: local_c = (int16_t)-local_c; break;
            case 1: local_a = (int16_t)-local_c; break;
            case 2: local_a = (int16_t)-local_a; break;
            case 3: local_a = local_c; break;
            }
            if (local_a == (int32_t)(param_2 & 0xff) && local_c == (int32_t)(param_3 & 0xff)) {
                local_6 = (int16_t)(local_6 + 1);
            }
        }
    }
    return (int32_t)local_6;
}

/* 0x4220b0  Ghidra FUN_004220b0  reference: functions/0x4220b0.c */
int32_t f4220b0(int32_t param_1) {
    uint32_t P = PL(param_1);
    uint32_t c;
    uint8_t bVar1;
    int16_t sVar2, sVar3, local_6;
    int16_t local_e = 0;

    for (bVar1 = M8(0x534e9e); (c = bVar1) != 0xff; bVar1 = M8(0x2399b21 + c * 10)) {
        sVar3 = (int16_t)M16(0x2399b26 + c * 10);
        sVar2 = (int16_t)M16(0x2399b28 + c * 10);
        if ((int16_t)M16(0x237f47c + P) <= sVar3 && sVar3 <= (int16_t)M16(0x237f47e + P) &&
            (int16_t)M16(0x237f480 + P) <= sVar2 && sVar2 <= (int16_t)M16(0x237f482 + P)) {
            local_6 = (int16_t)((uint32_t)((int32_t)sVar3 + (int8_t)M8(0x237f478 + P) * -0x400) >> 8);
            sVar3 = (int16_t)((uint32_t)((int32_t)sVar2 + (int8_t)M8(0x237f479 + P) * 0x400) >> 8);
            switch (M8(0x237f486 + P)) {
            case 0: sVar3 = (int16_t)-sVar3; break;
            case 1: local_6 = (int16_t)-sVar3; break;
            case 2: local_6 = (int16_t)-local_6; break;
            case 3: local_6 = sVar3; break;
            }
            {
                uint32_t cellAddr = 0x2380104u + (uint32_t)(int32_t)sVar3 + (uint32_t)(int32_t)local_6 * 0x18 + P;
                uint8_t cell = M8(cellAddr);
                if (cell < 0xfe) {
                    uint16_t w = M16(0x237f4ee + (uint32_t)cell * 0xc + P);
                    local_e = (int16_t)(local_e + (int16_t)M16(0x534f88 + (uint32_t)(w >> 10) * 2));
                }
            }
        }
    }
    return (int32_t)local_e;
}

/* 0x4222c0  Ghidra FUN_004222c0  reference: functions/0x4222c0.c */
uint32_t f4222c0(int32_t param_1, int8_t param_2, uint16_t param_3, uint8_t param_4) {
    uint32_t P = PL(param_1);
    int32_t c;
    int32_t l;

    for (c = 0; c < 0xc; c = c + 1) {
        if ((param_3 & 0xff) == (M16(0x23800d4 + (uint32_t)c * 4 + P) & 0xff)) {
            if (M8(0x23800d6 + (uint32_t)c * 4 + P) == param_4) {
                return 1;
            }
            if (c < 0xb) {
                for (l = c; l < 0xb; l = l + 1) {
                    M8(0x23800d6 + (uint32_t)l * 4 + P) = M8(0x23800da + (uint32_t)l * 4 + P);
                    M16(0x23800d4 + (uint32_t)l * 4 + P) = M16(0x23800d8 + (uint32_t)l * 4 + P);
                    M8(0x23800d7 + (uint32_t)l * 4 + P) = M8(0x23800db + (uint32_t)l * 4 + P);
                }
            }
            M8(0x2380102 + P) = 0;
            M16(0x2380100 + P) = 0xff;
            M8(0x2380103 + P) = 0;
        }
    }
    c = 0;
    for (;;) {
        if (c > 0xb) {
            return 1;
        }
        if (M8(0x23800d6 + (uint32_t)c * 4 + P) < param_4) {
            break;
        }
        c = c + 1;
    }
    if (c < 0xb) {
        for (l = 0xb; c < l; l = l - 1) {
            M8(0x23800d6 + (uint32_t)l * 4 + P) = M8(0x23800d2 + (uint32_t)l * 4 + P);
            M16(0x23800d4 + (uint32_t)l * 4 + P) = M16(0x23800d0 + (uint32_t)l * 4 + P);
            M8(0x23800d7 + (uint32_t)l * 4 + P) = M8(0x23800d3 + (uint32_t)l * 4 + P);
        }
    }
    M8(0x23800d6 + (uint32_t)c * 4 + P) = param_4;
    M16(0x23800d4 + (uint32_t)c * 4 + P) = (uint16_t)(((int32_t)param_2 << 14) | 0x100 | (param_3 & 0xff));
    M8(0x23800d7 + (uint32_t)c * 4 + P) = 0;
    return 0;
}

/* 0x422560  Ghidra FUN_00422560  reference: functions/0x422560.c */
void f422560(int32_t param_1, uint8_t param_2) {
    int32_t c;
    int32_t l;
    int32_t k;

    for (c = 0; c < MI32(0x534e80); c = c + 1) {
        uint32_t cP = PL(c);
        if (M8(0x237f498 + cP) != 0 && c != param_1) {
            for (l = 0; l < 0xc; l = l + 1) {
                if ((((uint32_t)param_1 << 14) | 0x100u | (uint32_t)param_2) == M16(0x23800d4 + (uint32_t)l * 4 + cP)) {
                    if (l < 0xb) {
                        for (k = l; k < 0xb; k = k + 1) {
                            M8(0x23800d6 + (uint32_t)k * 4 + cP) = M8(0x23800da + (uint32_t)k * 4 + cP);
                            M16(0x23800d4 + (uint32_t)k * 4 + cP) = M16(0x23800d8 + (uint32_t)k * 4 + cP);
                            M8(0x23800d7 + (uint32_t)k * 4 + cP) = M8(0x23800db + (uint32_t)k * 4 + cP);
                        }
                    }
                    M8(0x2380102 + cP) = 0;
                    M16(0x2380100 + cP) = 0xff;
                    M8(0x2380103 + cP) = 0;
                }
            }
            if (M8(0x237f499 + cP) == param_2) {
                M8(0x237f499 + cP) = M8(0x237f48c + PL(param_1));
            }
        }
    }
}

/* 0x422720  Ghidra FUN_00422720  reference: functions/0x422720.c */
int32_t f422720(int32_t param_1, uint32_t param_2) {
    uint32_t P = PL(param_1);
    int32_t c;

    if ((int16_t)M16(0x237ff16 + (param_2 & 0xff) * 0x24 + P) != 0xff) {
        for (c = 0; c < 0xc; c = c + 1) {
            if (M16(0x237ff16 + (param_2 & 0xff) * 0x24 + P) == M16(0x23800d4 + (uint32_t)c * 4 + P)) {
                return c;
            }
        }
    }
    return -1;
}

/* 0x4227a0  target_list_pick(owner, weapon)  ghidra FUN_004227a0
 * Explanation: notes/P1.18c-explain-420000-43ffff.md. Returns the first of the 12 target entries whose count is below
 * the limit for its place in the list; for a weapon whose byte 0x535236 + type is 50 or more, the entry must also be
 * a building with fire damage (byte 0x535190 + type). Returns the index 0..11, or 0xffffffff. */
uint32_t f4227a0(int32_t param_1, uint32_t param_2) {
    uint32_t B = PL(param_1);
    uint32_t p = M8(0x5354d8u + (uint32_t)((int32_t)(int8_t)M8(0x237f487u + B) * 0x14)) & 0xfu;
    int32_t limit = (int32_t)M8(0x5353cfu + p) * 0x10000 + 0x8000;
    int32_t step = (((int32_t)M8(0x5353cfu + p) - (int32_t)M8(0x5353d2u + p)) * 0x10000) / 11;
    int32_t idx;

    if (M8(0x535236u + (param_2 & 0xffu)) < 0x32) {
        for (idx = 0; idx < 12; idx++) {
            if ((int32_t)M8(0x23800d7u + B + (uint32_t)idx * 4u) < (limit >> 16)) return (uint32_t)idx;
            limit -= step;
        }
    } else {
        for (idx = 0; idx < 12; idx++) {
            uint16_t w = M16(0x23800d4u + B + (uint32_t)idx * 4u);
            uint32_t typ = M16(0x237f4eeu + (uint32_t)(w & 0xffu) * 0xcu +
                               (uint32_t)(((int32_t)(w & 0xc000u)) >> 14) * 0x160cu) >> 10;
            if (M8(0x535190u + typ) != 0 && (int32_t)M8(0x23800d7u + B + (uint32_t)idx * 4u) < (limit >> 16))
                return (uint32_t)idx;
            limit -= step;
        }
    }
    return 0xffffffffu;
}

/* 0x422960  Ghidra FUN_00422960  reference: functions/0x422960.c */
void f422960(int32_t param_1, uint8_t param_2) {
    TODO_BODY();
}

/* 0x423f10  Ghidra FUN_00423f10  reference: functions/0x423f10.c */
void f423f10(int32_t param_1, uint8_t param_2) {
    uint32_t P = PL(param_1);
    uint32_t base = (uint32_t)param_2 * 0x24 + P;
    uint32_t uVar2 = M16(0x237ff12 + base) >> 10;
    uint16_t uVar1 = (uint16_t)(M16(0x237ff12 + base) & 0x3ff);
    uint32_t uVar3 = M16(0x237ff0e + base) >> 10;
    uint16_t local_a = (uint16_t)(M16(0x237ff0e + base) & 0x3ff);

    if (uVar3 < uVar2) {
        uVar2 = (uint32_t)param_2 * 0x24;
        uVar3 = P;
        M16(0x237ff0e + base) = (uint16_t)(M16(0x237ff0e + base) + 0x400);
    } else if (uVar2 < uVar3) {
        uVar2 = (uint32_t)M16(0x237ff0e + base) - 0x400u;
        uVar3 = (uint32_t)param_2 * 0x24;
        M16(0x237ff0e + P + (uint32_t)param_2 * 0x24) = (uint16_t)uVar2;
    }
    if (M32(0x2378c54) > 0x10) {
        /* Ghidra: the low byte of each argument is the parameter; the rest is left over from uVar2 / uVar3 */
        f4a4820(((uVar3 & ~0xffu) | ((uint32_t)param_1 & 0xff)), ((uVar2 & ~0xffu) | param_2));
    }
    if (local_a < uVar1) {
        if ((int32_t)(int16_t)uVar1 - (int32_t)(int16_t)local_a < 0x169) {
            local_a = (uint16_t)(local_a + 1);
        } else {
            local_a = (uint16_t)(local_a - 1);
        }
    } else if (uVar1 < local_a) {
        if ((int32_t)(int16_t)local_a - (int32_t)(int16_t)uVar1 < 0x169) {
            local_a = (uint16_t)(local_a - 1);
        } else {
            local_a = (uint16_t)(local_a + 1);
        }
    }
    if ((int16_t)local_a < 0) {
        local_a = (uint16_t)(local_a + 0x2d0);
    }
    if ((int16_t)local_a > 0x2cf) {
        local_a = (uint16_t)(local_a - 0x2d0);
    }
    M16(0x237ff0e + base) = M16(0x237ff0e + base) & 0xfc00;
    M16(0x237ff0e + base) = (uint16_t)((int16_t)M16(0x237ff0e + base) + (int16_t)local_a);
}

/* 0x4241f0  Ghidra FUN_004241f0  reference: functions/0x4241f0.c */
void f4241f0(int32_t param_1, uint8_t param_2) {
    TODO_BODY();
}

/* 0x425160  Ghidra FUN_00425160  reference: functions/0x425160.c */
int32_t f425160(int32_t param_1, int16_t param_2, int16_t param_3) {
    int32_t iVar1;
    uint32_t uVar2;

    if (M8(0x2378c82) == 1) {
        iVar1 = 0;
    } else {
        uVar2 = (0xe00u - ((uint32_t)param_1 - 0x200u)) & 0xfff;
        iVar1 = ((-(int32_t)param_2 * (int32_t)(int16_t)M16(M32(0x2385498) + ((uVar2 + 0x400) & 0xfff) * 2)) >> 12)
              - (((int32_t)param_3 * (int32_t)(int16_t)M16(M32(0x2385498) + uVar2 * 2)) >> 12);
        iVar1 = (iVar1 * iVar1) >> 9;
    }
    return iVar1;
}

/* 0x425200  Ghidra FUN_00425200  reference: functions/0x425200.c */
int32_t f425200(int32_t param_1, int16_t param_2, int16_t param_3) {
    int32_t iVar1;
    uint32_t uVar2;
    int32_t local_8;

    if (M8(0x2378c82) == 1) {
        local_8 = 0;
    } else {
        uVar2 = (0xe00u - ((uint32_t)param_1 - 0x200u)) & 0xfff;
        iVar1 = ((-(int32_t)param_2 * (int32_t)(int16_t)M16(M32(0x2385498) + uVar2 * 2)) >> 12)
              + (((int32_t)param_3 * (int32_t)(int16_t)M16(M32(0x2385498) + ((uVar2 + 0x400) & 0xfff) * 2)) >> 12);
        if (iVar1 < 1) {
            local_8 = -((iVar1 * iVar1) >> 9);
        } else {
            local_8 = (iVar1 * iVar1) >> 11;
        }
        local_8 = -local_8;
    }
    return local_8;
}

/* 0x4252c0  Ghidra FUN_004252c0  reference: functions/0x4252c0.c */
void f4252c0(int32_t param_1) {
    uint32_t Q;
    uint8_t b1 = M8(0x23a430e + (uint32_t)param_1 * 0x40);
    uint8_t b5 = b1 & 3;
    uint8_t b2 = M8(0x23a430f + (uint32_t)param_1 * 0x40);
    uint8_t uVar4;
    uint32_t K;

    Q = (uint32_t)b5 * 0x160c;
    K = (uint32_t)b2 * 0x24 + Q;
    uVar4 = (uint8_t)(M16(0x237ff02 + K) >> 10);
    M16(0x237ff04 + K) = (uint16_t)(M16(0x237ff04 + K) & 0x3000);
    if (M8(0x2378ca2) == 0 &&
        ((M8(0x2378c75) == 5 && M8(0x2378c76) > 8) || M8(0x2378c75) == 7 || M8(0x2378c75) == 8) &&
        M8(0x237f498 + Q) == 0) {
        M16(0x237ff04 + K) = (uint16_t)(M16(0x237ff04 + K) +
            (int16_t)(((uint32_t)M8(0x535192 + uVar4) * 0x10u * ((uint32_t)M8(0x237f495 + Q) + 1u)) / 7u));
    } else {
        M16(0x237ff04 + K) = (uint16_t)(M16(0x237ff04 + K) + (uint16_t)(M8(0x535192 + uVar4) * 0x10));
    }
    M16(0x237ff04 + K) = (uint16_t)(M16(0x237ff04 + K) + 0x8000u);
    M16(0x237ff10 + K) = M16(0x237ff0e + K);
    M8(0x237ff0d + K) = M8(0x237ff0c + K);
    M16(0x237ff16 + K) = M16(0x237ff14 + K);
    if (M8(0x2378c82) == 0) {
        uint32_t uVar3 = ((uint32_t)MI32(0x2378c54) >> 5) & 0xff;
        M16(0x237ff1e + K) = (uint16_t)((uint16_t)M32(0x2384c60 + uVar3 * 8) + M16(0x2399868));
        M16(0x237ff20 + K) = (uint16_t)((uint16_t)M32(0x2384c64 + uVar3 * 8) + M16(0x239986c));
    } else {
        M16(0x237ff1e + K) = 0;
        M16(0x237ff20 + K) = 0;
    }
}

/* 0x4256b0  Ghidra FUN_004256b0  reference: functions/0x4256b0.c */
void f4256b0(int32_t param_1) {
    TODO_BODY();
}

/* 0x426630  Ghidra FUN_00426630  reference: functions/0x426630.c */
void f426630(int32_t param_1, uint8_t param_2) {
    TODO_BODY();
}

/* 0x426fa0  Ghidra FUN_00426fa0  reference: functions/0x426fa0.c */
void f426fa0(int32_t param_1) {
    TODO_BODY();
}
