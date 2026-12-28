/* P9.04: C reconstruction, 40 functions 0x4182f0-0x426fa0. Game-derived: private, never committed.
   Reference: extracted_out/decomp/functions/<address>.c (Ghidra), explanations notes/P1.18*.md.
   Memory is the flat arena (arena.h): M8/M16/M32 at the original address. A player record is
   0x160c bytes; PL(p) is its offset. Original bugs keep their code and carry an ORIGINAL BUG comment. */
#include <stdlib.h>
#include <string.h>
#include "arena.h"
#include "protos.h"

#ifndef MI16
#define MI16(a) (*(int16_t *)(arena + (a)))
#endif
#ifndef MI8
#define MI8(a) (*(int8_t *)(arena + (a)))
#endif
#define PL(p) ((uint32_t)(p) * 0x160cu)
static int32_t turn_towards(int32_t a, int32_t b);
/* callees defined later or in other modules */
uint32_t f41eef0(int32_t param_1, int8_t param_2, int8_t param_3, int8_t param_4);
int32_t f401540(uint32_t x, uint32_t z, uint32_t heights);
uint16_t f41efb0(int32_t param_1, uint32_t param_2, uint32_t param_3);
int16_t f41f420(int32_t param_1, uint32_t param_2, uint32_t param_3);
uint32_t f406e60(int32_t type, int32_t power, int32_t x, int32_t y, int32_t z, uint32_t heading, uint32_t elevation);
uint32_t f401820(uint32_t n);
uint32_t f4a02d0(int32_t x, int32_t z);
void f422960(int32_t param_1, uint8_t param_2);
uint32_t f406c10(uint32_t owner, uint32_t slot);
uint32_t f42bc60(int32_t param_1, uint32_t param_2, uint32_t param_3, uint32_t param_4);
void f4a7480(uint32_t a);
uint8_t f418c20(int32_t param_1, int32_t param_2, uint32_t param_3);
int8_t f4212d0(int32_t param_1, int8_t param_2);
void f498cc0(uint32_t a);
void f4658b0(int32_t param_1);
uint32_t f406730(int32_t owner, int32_t type, uint32_t x, uint32_t y, uint32_t extra);
uint32_t f411ef0(void);
int8_t f41aaa0(int32_t param_1);
uint32_t f421ca0(int32_t param_1, uint8_t param_2, uint32_t param_3);
int32_t f421d00(int32_t param_1, uint32_t param_2, uint32_t param_3);
int32_t f421ec0(int32_t param_1, uint32_t param_2, uint32_t param_3);
int8_t f4210e0(int32_t param_1, uint32_t param_2, int32_t param_3);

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
/* 0x418fc0  Ghidra FUN_00418fc0  reference: functions/0x418fc0.c
   ai_share_gold: divides a computer player's unassigned gold over its four spending pots. */
static int32_t pct_of(int32_t base, uint32_t share) {
    return (int32_t)((uint32_t)base * share) / 100;
}

void f418fc0(int32_t param_1) {
    uint32_t P = PL(param_1);
    uint32_t gi = M8(0x2378c77u) * 0x51u + (uint32_t)param_1;   /* dword index of the level rows */
    uint32_t levelDw = M32(0x2399934u + gi * 4u);
    uint32_t levelDw2 = M32(0x23999b4u + gi * 4u);
    uint32_t researched = M32(0x237f42cu + P);
    int32_t idx = (int8_t)M8(0x237f487u + P);
    uint32_t rowoff = (uint32_t)(idx * 0x14);
    uint32_t rowp = M32(0x5354dcu + rowoff);
    int32_t cVar1 = (int8_t)M8(0x237f441u + P);
    uint32_t ptr = M32(0x5354c0u + (uint32_t)M8(0x237f488u + P) * 4u);
    uint32_t lo = 0, cnt = 0;
    uint32_t s_dc, s_e0, s_e4, s_e8, unas0, u;
    int32_t local_c = 0, iVar8, iVar9;
    uint8_t c;

    /* research wish list: count codes allowed by the level and already researched */
    do {
        c = M8(ptr);
        ptr++;
        uint32_t bit = 1u << ((c + 0xa6u) & 0x1fu);
        if ((levelDw & bit) != 0) {
            lo++;
            if ((researched & bit) != 0) {
                cnt++;
            }
        }
    } while (c != 0x6e && (lo & 0xff) < 4);

    s_dc = M8(0x5354d2u + rowoff);
    s_e0 = M8(0x5354d3u + rowoff);
    s_e4 = M8(0x5354d4u + rowoff);
    s_e8 = M8(0x5354d5u + rowoff);
    if (cnt > 3) {
        u = s_e4 / 6u;
        s_e0 += u;
        s_dc += u;
        s_e8 += u;
        s_e4 -= 3u * u;
    }

    /* split the unassigned gold; every share is computed from the same starting value */
    unas0 = (uint32_t)MI32(0x237f424u + P);
    iVar8 = pct_of((int32_t)unas0, s_e0);
    MI32(0x237f4e0u + P) += iVar8;
    MI32(0x237f420u + P) += iVar8;
    if (MI32(0x237f4e0u + P) > 3000) {
        local_c = MI32(0x237f4e0u + P) - 3000;
        MI32(0x237f4e0u + P) = 3000;
    }
    MI32(0x237f424u + P) -= iVar8;

    iVar8 = pct_of((int32_t)unas0, s_dc);
    MI32(0x237f4dcu + P) += iVar8;
    MI32(0x237f420u + P) += iVar8;
    if (MI32(0x237f4dcu + P) > 3000) {
        local_c = local_c - 3000 + MI32(0x237f4dcu + P);
        MI32(0x237f4dcu + P) = 3000;
    }
    MI32(0x237f424u + P) -= iVar8;

    iVar8 = pct_of((int32_t)unas0, s_e4);
    MI32(0x237f4e4u + P) += iVar8;
    MI32(0x237f420u + P) += iVar8;
    if (MI32(0x237f4e4u + P) > 3000) {
        local_c = local_c - 3000 + MI32(0x237f4e4u + P);
        MI32(0x237f4e4u + P) = 3000;
    }
    MI32(0x237f424u + P) -= iVar8;

    iVar9 = pct_of((int32_t)unas0, s_e8);
    MI32(0x237f4e8u + P) += iVar9;
    MI32(0x237f420u + P) += iVar9;
    if (MI32(0x237f4e8u + P) > 3000) {
        local_c = local_c - 3000 + MI32(0x237f4e8u + P);
        MI32(0x237f4e8u + P) = 3000;
    }
    MI32(0x237f424u + P) -= iVar9;

    iVar9 = MI32(0x237f4e0u + P) + MI32(0x237f4dcu + P) + MI32(0x237f4e4u + P) + MI32(0x237f4e8u + P);
    if (0 < local_c) {
        iVar8 = (local_c + ((local_c >> 31) & 3)) >> 2;
        MI32(0x237f4e0u + P) += iVar8;
        MI32(0x237f4dcu + P) += iVar8;
        MI32(0x237f4e4u + P) += iVar8;
        MI32(0x237f4e8u + P) += iVar8;
        MI32(0x237f420u + P) -= local_c + iVar8 * -4;
        MI32(0x237f424u + P) = local_c + iVar8 * -4 + MI32(0x237f424u + P);
    }

    /* building-dependent moves */
    iVar8 = f4210e0(param_1, 0x1a, 1);
    if (iVar8 == 0 || (levelDw & researched) == levelDw) {
        iVar8 = MI32(0x237f4e4u + P) / 3;
        MI32(0x237f4e0u + P) += iVar8;
        MI32(0x237f4dcu + P) += iVar8;
        MI32(0x237f4e8u + P) += iVar8;
        MI32(0x237f4e4u + P) += iVar8 * -3;
    }

    iVar8 = f4210e0(param_1, 0x18, 1);
    if (iVar8 == 0 && 0x76c < iVar9 + MI32(0x237f424u + P)) {
        iVar8 = f41aaa0(param_1);
        if (iVar8 == 0x11) {
            MI32(0x237f4e8u + P) += MI32(0x237f4e4u + P);
            MI32(0x237f4e8u + P) = ((MI32(0x237f4dcu + P) + ((MI32(0x237f4dcu + P) >> 31) & 3)) >> 2)
                                   + MI32(0x237f4e8u + P);
            MI32(0x237f4e8u + P) = MI32(0x237f4e0u + P) / 5 + MI32(0x237f4e8u + P);
            MI32(0x237f4dcu + P) = MI32(0x237f4dcu + P)
                                   - ((MI32(0x237f4dcu + P) + ((MI32(0x237f4dcu + P) >> 31) & 3)) >> 2);
            MI32(0x237f4e0u + P) = MI32(0x237f4e0u + P) - MI32(0x237f4e0u + P) / 5;
            MI32(0x237f4e4u + P) = 0;
        }
    }

    iVar8 = f4210e0(param_1, 0x12, 1);
    if ((iVar8 < 3 || (int16_t)M16(0x237f4a8u + P) < 10) && (levelDw2 & 0x40000u) != 0) {
        MI32(0x237f4e8u + P) = iVar9;
        MI32(0x237f4e0u + P) = 0;
        MI32(0x237f4dcu + P) = 0;
        MI32(0x237f4e4u + P) = 0;
    }

    iVar9 = f4210e0(param_1, 0x14, 1);
    if (iVar9 == 0) {
        MI32(0x237f4e8u + P) += MI32(0x237f4e0u + P) / 3;
        MI32(0x237f4e0u + P) -= MI32(0x237f4e0u + P) / 3;
    } else if ((uint8_t)M8((uint32_t)(rowp + cVar1)) == 0x11) {
        iVar9 = MI32(0x237f4e8u + P) / 3;
        MI32(0x237f4e0u + P) += iVar9;
        MI32(0x237f4dcu + P) += iVar9;
        MI32(0x237f4e4u + P) += iVar9;
        MI32(0x237f4e8u + P) += iVar9 * -3;
    }

    iVar9 = f41aaa0(param_1);
    if (iVar9 == 0x11
        || (uint32_t)M8(0x237f497u + P) <= (uint32_t)M8(0x237f495u + P) + (uint32_t)M8(0x237f496u + P)) {
        MI32(0x237f4e8u + P) += MI32(0x237f4e0u + P) / 10;
        MI32(0x237f4e0u + P) -= MI32(0x237f4e0u + P) / 10;
    }

    if ((int16_t)M16(0x237f4a8u + P) < (int16_t)M8(0x5353d5u + (uint32_t)M8(0x5354d8u + rowoff))) {
        iVar9 = MI32(0x237f4dcu + P) / 10;
        MI32(0x237f4e0u + P) += iVar9;
        MI32(0x237f4e8u + P) += iVar9;
        MI32(0x237f4dcu + P) += iVar9 * -2;
    }
}

/* 0x419af0  Ghidra FUN_00419af0  reference: functions/0x419af0.c */
/* 0x419af0  Ghidra FUN_00419af0  reference: functions/0x419af0.c
   ai_repair: lets a computer player order the repair of its most important damaged building.
   The argument order of 0x421ca0 is (owner, W & 0x1f, (W & 0x3e0) >> 5) as the call site pushes it (objdump 0x419df3). */
uint32_t f421ca0(int32_t param_1, uint8_t param_2, uint32_t param_3);
uint32_t f406af0(uint32_t owner, uint32_t cell, uint32_t points);
static int16_t grid_cost(uint32_t P, uint32_t a, uint32_t b);

void f419af0(int32_t param_1) {
    uint32_t P = PL(param_1);
    uint32_t G = M8(0x2378c77u);
    uint32_t rowoff = (uint32_t)((int32_t)(int8_t)M8(0x237f487u + P) * 0x14);
    uint8_t bVar10 = (uint8_t)M8(0x5354d6u + rowoff);
    int32_t iVar11 = (int32_t)((uint32_t)MI32(0x237f420u + P) * (uint32_t)bVar10) / 100;
    int32_t iVar12;
    uint8_t bVar1;
    uint8_t bStack_1f = 0x7f;   /* type of the record handled last; see the quirk below */
    uint8_t bStack_1d = 0xff;
    uint8_t bStack_29 = 0;
    int16_t sStack_28 = 0;

    if (iVar11 != 0 && (iVar12 = f4210e0(param_1, 0x14, 0)) != 0
        && (int32_t)(M32(0x2378c54u) >> 4) <= (int32_t)M8(0x239997eu + G * 0x144u) * 0x3c
        && ((int8_t)M8(0x2378c74u) != 1 || M8(0x2399977u + G * 0x144u) != 0)) {

        for (bVar1 = (uint8_t)M8(0x237f48cu + P); bVar1 != 0xff;
             bVar1 = (uint8_t)M8(0x237f4edu + P + (uint32_t)bVar1 * 0xcu)) {
            uint32_t rec = P + (uint32_t)bVar1 * 0xcu;
            uint32_t W = M16(0x237f4eeu + rec);
            uint32_t b = W & 0x1fu;
            uint32_t a = (W & 0x3e0u) >> 5;
            int8_t cVar14;
            uint8_t bVar7;

            /* ORIGINAL QUIRK (kept): the test uses the type of the record before this one (bStack_1f is set
               below), so after a type 0x10 record every later record is skipped (asm 419bea..419bf2). */
            if (bStack_1f != 0x10) {
                bStack_1f = (uint8_t)(W >> 10);
                cVar14 = (int8_t)(100 - (int8_t)((M8(0x237f4f2u + rec) * 100u) / M8(0x53516cu + bStack_1f)));
                bVar7 = bStack_1f < 0xf;
                if ((M16(0x237f4f0u + rec) >> 14) == 0 && cVar14 != 0 && bStack_1f < 0x23) {
                    int16_t local_34;
                    uint8_t bStack_a;
                    uint32_t g = M8(0x2380404u + P + a + b * 0x18u);
                    int32_t iVar;

                    if (bStack_1f < 0x1e) {
                        local_34 = (int16_t)(((int32_t)(int16_t)M16(0x534f88u + (uint32_t)bStack_1f * 2u) * 0x4b
                                              * (int32_t)(uint8_t)cVar14) / 10000);
                    } else {
                        local_34 = (int16_t)(((int32_t)grid_cost(P, a, b) * 0x4b * (int32_t)(uint8_t)cVar14) / 10000);
                    }
                    bStack_a = (local_34 >> 5) < 0xf1 ? (uint8_t)(local_34 >> 5) : 0xf0;
                    iVar = (int32_t)f421ca0(param_1, (uint8_t)b, (uint32_t)a);
                    if (iVar > 0) {
                        bStack_a = (uint8_t)(bStack_a + 5);
                    }
                    if (g < 0xd) {
                        bStack_a = (uint8_t)(bStack_a + 10);
                    }
                    if (M8(0x2378ca2u) == 0
                        && (((int8_t)M8(0x2378c75u) == 5 && (int8_t)M8(0x2378c76u) > 8)
                            || (int8_t)M8(0x2378c75u) == 7 || (int8_t)M8(0x2378c75u) == 8)
                        && g > 0xc) {
                        bStack_a = 0;
                    }
                    if (bStack_1f == 0x1d) {
                        bStack_a = (uint8_t)(bStack_a << 1);
                    }
                    if (bStack_1f == 0x12) {
                        bStack_a = (uint8_t)(bStack_a * 3);
                    }
                    if (bStack_1f == 0x14) {
                        bStack_a = (uint8_t)(bStack_a * 5);
                    }
                    iVar = (int32_t)f4210e0(param_1, bStack_1f, 1);
                    if ((iVar > 1 || bVar7) && bStack_1f != 0x12) {
                        bStack_a = (uint8_t)(((int32_t)bStack_a << 1) / 3);
                    }
                    if (bStack_29 < bStack_a) {
                        bStack_29 = bStack_a;
                        sStack_28 = local_34;
                        bStack_1d = bVar1;
                    }
                }
            }
        }

        if (bStack_1d != 0xff) {
            uint32_t rec = P + (uint32_t)bStack_1d * 0xcu;
            uint32_t W = M16(0x237f4eeu + rec);
            uint32_t b = W & 0x1fu;
            uint32_t a = (W & 0x3e0u) >> 5;
            uint8_t bt;
            int8_t cStack_1e;
            int8_t cStack_8;

            if (iVar11 < sStack_28) {
                sStack_28 = (int16_t)iVar11;
            }
            bt = (uint8_t)(W >> 10);
            if (bt < 0x1e) {
                cStack_1e = (int8_t)(((int32_t)sStack_28 * (int32_t)M8(0x53516cu + bt) * 100)
                                     / ((int32_t)(int16_t)M16(0x534f88u + (uint32_t)bt * 2u) * 0x4b));
            } else {
                cStack_1e = (int8_t)(((int32_t)sStack_28 * (int32_t)M8(0x53516cu + bt) * 100)
                                     / ((int32_t)grid_cost(P, a, b) * 0x4b));
            }
            iVar11 = (int32_t)M8(0x53516cu + bt) - (int32_t)M8(0x237f4f2u + rec);
            cStack_8 = (int8_t)iVar11;
            if (iVar11 <= (int32_t)(uint8_t)cStack_1e + 1) {
                cStack_1e = cStack_8;
            }
            if (cStack_1e != 0) {
                uint32_t uVar2 = M32(0x237f420u + P);
                uint32_t uVar3 = M32(0x237f4dcu + P);
                uint32_t uVar4 = M32(0x237f4e8u + P);
                uint32_t uVar5 = M32(0x237f4e0u + P);
                uint32_t uVar6 = M32(0x237f4e4u + P);
                int32_t share = (int32_t)sStack_28 / 7;

                MI32(0x237f420u + P) -= (int32_t)sStack_28;
                MI32(0x237f4dcu + P) += share * -2;
                MI32(0x237f4e8u + P) += share * -2;
                MI32(0x237f4e4u + P) += share * -2;
                MI32(0x237f4e0u + P) -= (int32_t)sStack_28 + share * -6;
                iVar11 = (int32_t)f406af0((uint32_t)param_1, bStack_1d, (uint32_t)(int32_t)cStack_1e);
                if (iVar11 != 0) {
                    MI32(0x237f420u + P) = (int32_t)uVar2;
                    MI32(0x237f4dcu + P) = (int32_t)uVar3;
                    MI32(0x237f4e8u + P) = (int32_t)uVar4;
                    MI32(0x237f4e0u + P) = (int32_t)uVar5;
                    MI32(0x237f4e4u + P) = (int32_t)uVar6;
                }
            }
        }
    }
}

/* 0x41a300  Ghidra FUN_0041a300  reference: functions/0x41a300.c */
uint32_t f41a300(int32_t param_1) {
    uint32_t P = PL(param_1);
    uint8_t best = 0, found = 0, bx = 0, by = 0, t, kind;

    if ((uint8_t)f4210e0(param_1, 0x16, 0) == 0 && (uint8_t)f4210e0(param_1, 0x14, 0) == 0)
        return 1;
    if (M8(0x237f495 + P) + M8(0x237f496 + P) >= M8(0x237f497 + P))
        return 1;
    if ((MI32(0x2378c54) >> 4) > (int32_t)M8(0x239997d + (int8_t)M8(0x2378c77) * 0x144) * 0x3c)
        return 1;
    if (M8(0x2378c74) == 1 && M8(0x2399977 + (int8_t)M8(0x2378c77) * 0x144) == 0)
        return 1;
    t = (uint8_t)f41aaa0(param_1);
    if (t == 0x11)
        return 1;
    if (MI16(0x534f88 + t * 2) > MI32(0x237f420 + P))
        return 0;
    kind = M8(0x536480 + t);
    if (kind == 1) {
        uint8_t id;
        for (id = M8(0x237f48c + P); id != 0xff; id = M8(0x237f4ed + id * 0xc + P)) {
            uint16_t w = M16(0x237f4ee + id * 0xc + P);
            uint8_t type = (uint8_t)(w >> 10), x, y, h;
            int32_t base, i2;
            int8_t i, j;

            if (type > 14)
                continue;
            x = w & 0x1f;
            y = (w & 0x3e0) >> 5;
            if ((M16(0x237f4f0 + id * 0xc + P) >> 14) == 1 || M8(0x2380404 + P + x * 0x18 + y) < 13)
                continue;
            base = MI16(0x534f18 + type * 2) >> 5;
            h = (uint8_t)(base + (M8(0x237f4f2 + id * 0xc + P) >> 4));
            for (j = (int8_t)(y - 2); j <= y + 2; j++) {
                for (i = (int8_t)(x - 2); i <= x + 2; i++) {
                    uint8_t other;
                    int32_t dx, dy, d;
                    if (i < 0 || i >= 0x20 || j < 0 || j >= 0x18)
                        continue;
                    other = M8(0x2380104 + P + i * 0x18 + j);
                    if (other != 0xff) {
                        i2 = MI16(0x534f18 + (M16(0x237f4ee + other * 0xc + P) >> 10) * 2) >> 5;
                        if (i2 > base)
                            h = (uint8_t)(h / 2);
                    }
                    dx = abs(i - x);
                    dy = abs(j - y);
                    d = dx >= dy ? dx : dy;
                    /* reads the building's own cell, which passed the same test above: never fires */
                    if (d == 1 && M8(0x2380404 + P + x * 0x18 + y) < 13)
                        h = (uint8_t)(h / 2);
                }
            }
            if (h >= best) {
                bx = x;
                by = y;
                best = h;
                found = 1;
            }
        }
    } else if (kind == 3) {
        uint8_t x, y, n;
        found = 0x32;   /* the number of tries left, then the found flag */
        do {
            int8_t i, j;
            x = (uint8_t)((int32_t)f411ef0() % (0x20 - kind - 2));
            y = (uint8_t)((int32_t)f411ef0() % (0x18 - kind - 2));
            found--;
            n = 0;
            for (j = (int8_t)y; j < y + kind + 2; j++) {
                for (i = (int8_t)x; i < x + kind + 2; i++) {
                    if (M8(0x2380404 + P + i * 0x18 + j) >= 13 && M8(0x2380104 + P + i * 0x18 + j) == 0xff &&
                        f421ca0(param_1, (uint8_t)i, (uint8_t)j) == 0 &&
                        f421d00(param_1, (uint8_t)i, (uint8_t)j) == 0 &&
                        f421ec0(param_1, (uint8_t)i, (uint8_t)j) == 0)
                        n++;
                }
            }
        } while (n != (kind + 2) * (kind + 2) && found > 0);
        if (found > 0) {
            bx = (uint8_t)(x + 1);
            by = (uint8_t)(y + 1);
            found = 1;
        }
    } else if (kind == 4) {
        uint8_t id = M8(0x237f48c + P), cur, type;
        /* ORIGINAL BUG: the walk does not test for the end of the list; it assumes a type 0x15 exists */
        do {
            type = (uint8_t)(M16(0x237f4ee + id * 0xc + P) >> 10);
            cur = id;
            id = M8(0x237f4ed + id * 0xc + P);
        } while (type != 0x15);
        bx = M16(0x237f4ee + cur * 0xc + P) & 0x1f;
        by = (M16(0x237f4ee + cur * 0xc + P) & 0x3e0) >> 5;
        found = 1;
    }
    if (found != 1)
        return 1;
    f406730(param_1, t, bx, by, 0);
    return 0;
}

/* 0x41aaa0  Ghidra FUN_0041aaa0  reference: functions/0x41aaa0.c */
int8_t f41aaa0(int32_t param_1) {
    uint32_t P = PL(param_1);
    uint32_t list = M32(0x5354e0 + (int8_t)M8(0x237f487 + P) * 0x14);   /* wanted types, ends with 0x11 */
    uint32_t flags = M32(0x237f42c + P);
    /* the original counts in a stack array for types 0x22..0x3b only; the lists of the game hold no other */
    uint8_t have[256] = {0}, want[256] = {0}, buildings = 0, id, e, avail;

    for (id = M8(0x237f48c + P); id != 0xff; id = M8(0x237f4ed + id * 0xc + P)) {
        uint16_t w = M16(0x237f4ee + id * 0xc + P);
        if ((w >> 10) > 14)
            continue;
        if (M8(0x2380404 + P + (w & 0x1f) * 0x18 + ((w & 0x3e0) >> 5)) < 13)
            continue;
        buildings++;
    }
    for (id = M8(0x237f493 + P); id != 0xff; id = M8(0x237ff01 + id * 0x24 + P)) {
        uint8_t t = (uint8_t)(M16(0x237ff02 + id * 0x24 + P) >> 10);
        if (t >= 0x22 && t < 0x36)
            have[t]++;
    }
    do {
        e = M8(list);
        list++;
        if (e == 0x11)
            return (int8_t)e;
        if (e == 0x26) {
            uint32_t sel = 0x239988a + (int8_t)M8(0x2378c77) * 0x144 + param_1;
            if (M8(sel) == 0) e = 0x26;
            if (M8(sel) == 1) e = 0x2d;
            if (M8(sel) == 2) e = 0x31;
            if (M8(sel) == 3) e = 0x32;
        }
        avail = 1;
        if (e == 0x22 && (flags & 0x400)) e = 0x24;
        if (e == 0x2e && (flags & 8)) e = 0x2f;
        if (e == 0x2b && (flags & 0x100)) e = 0x2c;
        if (e == 0x23 && (flags & 0x1000)) e = 0x25;
        if (e == 0x33 && (flags & 0x200)) e = 0x30;
        switch (e) {
        case 0x26: if (!(flags & 0x2000)) avail = 0; break;
        case 0x2d: if (!(flags & 0x800)) avail = 0; break;
        case 0x31: if (!(flags & 0x4000)) avail = 0; break;
        case 0x32: if (!(flags & 0x8000)) avail = 0; break;
        case 0x34: if (!(flags & 1) || (uint8_t)f4210e0(param_1, 0x15, 0) == 0) avail = 0; break;
        }
        if ((uint8_t)f4210e0(param_1, 0x16, 0) == 0 && e != 0x22)
            avail = 0;
        if (!(M32(0x239994c + (int8_t)M8(0x2378c77) * 0x144 + param_1 * 4) & (1u << ((e - 0x22) & 31))))
            avail = 0;
        if (MI8(0x536480 + e) == 1 && buildings == 0)
            avail = 0;
        if (avail == 1)
            want[e]++;
    } while (have[e] >= want[e]);
    return (int8_t)e;
}

/* 0x41aff0  Ghidra FUN_0041aff0  reference: functions/0x41aff0.c */
uint32_t f41aff0(uint32_t param_1) {
    /* the computer player buys and places its next building; returns 0 if it must wait for money or has
       just built, 1 otherwise */
    uint32_t P = PL(param_1);
    uint32_t pb = M32(0x5354dc + MI8(0x237f487 + P) * 0x14);   /* this character's building order */
    uint8_t want = M8(0x237f441 + P);
    uint8_t n10 = (uint8_t)(10 - M8(0x237f498 + P));
    uint8_t cnt[256] = {0}, cnt2[256] = {0};
    uint8_t c, t, n = 0, ok, size, found = 0, done = 0, bx = 0, by = 0, gx, gy;
    int8_t grid[0x20][0x18];
    int16_t sum = 0, best = -128, best2 = 0x7f;
    uint32_t other;
#define OPT (MI8(0x2378c77) * 0x144)

    if (M8(0x237f48e + P) + M8(0x237f48f + P) >= (int32_t)M8(0x2399978 + OPT) - 1) return 1;
    if ((MI32(0x2378c54) >> 4) > M8(0x239997d + OPT) * 0x3c) return 1;
    if ((MI32(0x2378c54) >> 4) == 0) return 0;
    if (MI32(0x23999b4 + OPT + param_1 * 4) == 0) return 1;
    if (MI8(0x2378c74) == 1 && M8(0x2399977 + OPT) == 0) return 1;

    /* count what stands, then walk the order until something is missing */
    for (c = M8(0x237f48c + P); c != 0xff; c = M8(0x237f4ed + c * 0xc + P)) {
        uint8_t k = (uint8_t)(M16(0x237f4ee + c * 0xc + P) >> 10);
        if (k >= 0x12 && k < 0x22) cnt[k]++;       /* the original clears only 0x12..0x1e of its counters */
    }
    do {
        t = M8(pb);
        pb++;
        n++;
        if (t == 0x11) {
            M8(0x237f441 + P) = 0xff;
            return 1;
        }
        ok = 1;
        if ((uint8_t)f4210e0((int32_t)param_1, 0x14, 0) == 0 && t != 0x12 && t != 0x14) ok = 0;
        if ((MI32(0x23999b4 + OPT + param_1 * 4) & (int32_t)(1u << (t & 31))) == 0) ok = 0;
        if (MI8(0x237f443 + P) != 0 && t == 0x1b) ok = 0;
        if (t == 0x12 && (uint8_t)f4210e0((int32_t)param_1, t, 0) >= M8(0x239997b + OPT)) ok = 0;
        if (ok == 1) cnt2[t]++;
    } while ((int32_t)cnt[t] - (int32_t)cnt2[t] >= 0);

    if (n + 2 < want)
        M8(0x237f441 + P) = n;
    else if (want - n <= 2 && n < want)
        t = M8(pb + (want - n) - 1);
    else if (n > want)
        M8(0x237f441 + P) = n;
    if (MI16(0x534f88 + t * 2) > MI32(0x237f420 + P)) return 0;

    /* rate every cell: space next to the own buildings that they would cover (or that they keep clear of) */
    memset(grid, 0, sizeof grid);
    for (other = 0; (int32_t)other < MI32(0x534e80); other = (uint8_t)(other + 1)) {
        uint32_t dir;
        if (other == param_1) continue;
        if ((int32_t)(M8(0x237f4b4 + P) & (1u << (other & 31))) >> (other & 31) != 1) continue;
        dir = (((uint32_t)M16(0x237f484 + P) >> ((other << 2) & 31)) & 0xf) - M8(0x237f486 + P) * 2u;
        dir &= 7;
        for (c = M8(0x237f48c + P); c != 0xff; c = M8(0x237f4ed + c * 0xc + P)) {
            uint32_t cell = 0x237f4ee + c * 0xc + P;
            uint8_t kind = (uint8_t)(M16(cell) >> 10);
            int8_t hp = (int8_t)((int32_t)(M8(cell + 4) * 100) / (int32_t)M8(0x53516c + kind));
            int8_t val = -1, x, y;
            uint8_t rad = 1, line = 0, ext = 2;
            int32_t cx, cy;

            if (kind == 0x1d) { val = -2; rad = 2; ext = 4; }
            else if (kind == 0x19 || kind == 0x1b) ext = 4;
            else if (kind <= 5) { val = 3; rad = 3; line = 1; ext = 1; }
            else if ((kind >= 6 && kind <= 0xb) || kind == 0xc) { val = 4; rad = 3; line = 1; ext = 1; }
            else if (kind >= 0xd && kind <= 0xe) { val = 6; rad = 4; line = 1; ext = 1; }
            else if (kind == 0x1c) { val = 6; rad = 4; }
            else if (kind == 0x18) { val = -12; rad = 4; }
            else if (kind == 0x15) { val = -14; rad = 4; }
            if (line == 1 && hp <= 0x32) val = (int8_t)(val - val / 2);

            cx = M16(cell) & 0x1f;
            cy = (M16(cell) & 0x3e0) >> 5;
            for (x = (int8_t)(cx - rad); x < cx + rad + ext; x++) {
                for (y = (int8_t)(cy - rad); y < cy + rad + ext; y++) {
                    uint8_t dx, dy;
                    int8_t d;
                    int hit = 0;
                    if (x < 0 || x >= 0x20 || y < 0 || y >= 0x18) continue;
                    dx = (uint8_t)abs(cx - x);
                    dy = (uint8_t)abs(cy - y);
                    d = (int8_t)((dy > dx ? dy : dx) - 1);
                    if (line == 1) {                        /* a wall or tower: only on the enemy's side */
                        if (!((dx < 4 && dy < 4) || dx + dy < 6) || d >= (int32_t)rad) continue;
                        d = (int8_t)(val - d);
                        if (d < 1) d = 1;
                        switch (dir) {
                        case 0: hit = cy > y && dy > 2 * dx; break;
                        case 1: hit = cy > y && cx < x && dy == dx; break;
                        case 2: hit = cx < x && dx > 2 * dy; break;
                        case 3: hit = cy < y && cx < x && dy == dx; break;
                        case 4: hit = cy < y && dy > 2 * dx; break;
                        case 5: hit = cy < y && cx > x && dy == dx; break;
                        case 6: hit = cx > x && dx > 2 * dy; break;
                        case 7: hit = cy > y && cx > x && dy == dx; break;
                        }
                        if (hit) grid[x][y] = (int8_t)(grid[x][y] + d);
                    } else if (!done) {                     /* other buildings: once, not per enemy */
                        if (val > 0) {
                            d = (int8_t)(val - d);
                            if (d < 1) d = 1;
                        } else {
                            d = (int8_t)(val + d);
                            if (d > -1) d = -1;
                        }
                        grid[x][y] = (int8_t)(grid[x][y] + d);
                    }
                }
            }
        }
        done = 1;
    }

    /* the best free place of the building's size */
    size = M8(0x536480 + t);
    {
        int8_t x, y;
        for (y = 0; y <= 0x18 - size; y++) {
            for (x = 0; x <= 0x20 - size; x++) {
                uint8_t xx, yy;
                for (yy = (uint8_t)y; yy < y + size; yy++) {
                    for (xx = (uint8_t)x; xx < x + size; xx++) {
                        sum = (int16_t)(sum + grid[xx][yy]);
                        if (M8(0x2380104 + P + xx * 0x18 + yy) <= 0xfe) goto next;
                        if ((int32_t)f421ca0((int32_t)param_1, xx, yy) > 0) goto next;
                        if (f421d00((int32_t)param_1, xx, yy) > 0) goto next;
                        if (f421ec0((int32_t)param_1, xx, yy) > 0) goto next;
                    }
                }
                if (t == 0x1c) {                            /* this one goes where it covers least */
                    if (sum <= best2) { best2 = sum; bx = (uint8_t)x; by = (uint8_t)y; found = 1; }
                } else if (sum >= best) {
                    best = sum; bx = (uint8_t)x; by = (uint8_t)y; found = 1;
                }
            next:
                sum = 0;
            }
        }
    }

    if ((int32_t)f411ef0() % 100 < n10 * n10 / 2) {         /* weaker players place at random */
        best = 0;
        best2 = 0;
    }
    gx = bx;
    gy = by;
    if (!(best > 0 || best2 < 0) && found == 1) {
        uint8_t bad;
        found = 50;
        do {
            int8_t x, y;
            gx = (uint8_t)((int32_t)f411ef0() % (0x20 - size - 2));
            gy = (uint8_t)((int32_t)f411ef0() % (0x18 - size - 2));
            found--;
            bad = 0;
            for (y = (int8_t)gy; y < gy + size + 2; y++) {
                for (x = (int8_t)gx; x < gx + size + 2; x++) {
                    if (M8(0x2380104 + P + x * 0x18 + y) <= 0xfe) bad = 1;
                    if ((int32_t)f421ca0((int32_t)param_1, (uint8_t)x, (uint8_t)y) > 0) bad = 1;
                    if (f421d00((int32_t)param_1, (uint8_t)x, (uint8_t)y) > 0) bad = 1;
                    if (f421ec0((int32_t)param_1, (uint8_t)x, (uint8_t)y) > 0) bad = 1;
                }
            }
        } while (bad == 1 && found > 0);
        if (found > 0) {
            gx++;
            gy++;
            found = 1;
        }
    }
    if (found == 1) {
        f406730((int32_t)param_1, t, gx, gy, M8(0x237f48e + P) & 3);
        M8(0x237f441 + P) = 0;
        return 0;
    }
    return 1;
#undef OPT
}

/* 0x41c6a0  Ghidra FUN_0041c6a0  reference: functions/0x41c6a0.c */
/* grid of one cell: how the four orthogonal neighbours count as walls (41eef0 with the walls-only flag) */
static uint32_t walls_next(int32_t p, int32_t x, int32_t y) {
    uint32_t s;
    s  = f41eef0(p, (int8_t)(x - 1), (int8_t)y, 1);
    s += f41eef0(p, (int8_t)x, (int8_t)(y - 1), 1);
    s += f41eef0(p, (int8_t)(x + 1), (int8_t)y, 1);
    s += f41eef0(p, (int8_t)x, (int8_t)(y + 1), 1);
    return s;
}

uint32_t f41c6a0(uint32_t param_1) {
    /* the computer player places its next wall or tower; returns 0 if it must wait for money or has just
       built, 1 otherwise */
    uint32_t P = PL(param_1), c77 = (uint32_t)(MI8(0x2378c77) * 0x144);
    int32_t p = (int32_t)param_1;
    uint8_t early = (MI32(0x2378c54) >> 4) <= M8(0x239997e + c77) * 0x3c;
    uint8_t character = M8(0x5354d8 + MI8(0x237f487 + P) * 0x14);
    uint8_t done = 0, found = 0, c, id, mode, rad, val, fx = 0xff, fy = 0, bx = 0xff, by = 0, top = 0;
    uint8_t dir[256];
    int8_t grid[0x20][0x18], small[9][9], low = 0x7f, x, y;
    uint32_t i, flags, f324;
    int32_t n, cost, X, Y;

    if ((uint8_t)f4210e0(p, 0x14, 0) == 0) return 1;
    if (M8(0x237f48e + P) + M8(0x237f48f + P) >= (int32_t)M8(0x2399978 + c77) - 1) return 1;
    if (MI16(0x237f4a8 + P) < (int32_t)M8(0x5353d5 + character)) return 1;
    if ((MI32(0x2378c54) >> 4) > M8(0x239997c + c77) * 0x3c) return 1;
    if (MI8(0x2378c74) == 1 && M8(0x2399977 + c77) == 0) return 1;

    /* rate the cells: where would one more wall protect the buildings from the enemies? */
    memset(grid, 0, sizeof grid);
    for (i = 0; (int32_t)i < MI32(0x534e80); i = (uint8_t)(i + 1)) {
        dir[i] = 0xff;
        if (i == param_1) continue;
        if ((int32_t)(M8(0x237f4b4 + P) & (1u << (i & 31))) >> (i & 31) != 1) continue;
        dir[i] = (uint8_t)(((((uint32_t)M16(0x237f484 + P) >> ((i << 2) & 31)) & 0xf) - M8(0x237f486 + P) * 2u) & 7);
        for (c = M8(0x237f48c + P); c != 0xff; c = M8(0x237f4ed + c * 0xc + P)) {
            uint32_t cell = 0x237f4ee + c * 0xc + P;
            uint8_t kind = (uint8_t)(M16(cell) >> 10);
            uint8_t line = 0, ext = 2, reach = 0;
            int8_t v = (int8_t)-(MI16(0x534f88 + kind * 2) >> 7);
            int32_t cx, cy;

            if (kind == 0x1d) { v = -3; if (!early) v = (int8_t)(v * 3); ext = 4; }
            else if (kind == 0x19 || kind == 0x1b) ext = 4;
            else if (kind <= 5) { v = 3; reach = 3; line = 1; ext = 1; }
            else if ((kind >= 6 && kind <= 0xb) || kind == 0xc) { v = 4; reach = 3; line = 1; ext = 1; }
            else if (kind >= 0xd && kind <= 0xe) { v = 6; reach = 4; line = 1; ext = 1; }
            else if (kind == 0xf) { v = 2; reach = 2; line = 1; ext = 2; }
            else if (kind == 0x1c) { v = 5; reach = 2; }
            else if (kind == 0x18) {
                int32_t gold = MI32(0x237f420 + P) - 2000;
                v = (int8_t)(v - (int8_t)((gold / (int32_t)(uint8_t)f4210e0(p, kind, 1)) >> 10));
                if (!early) v = (int8_t)(v * 2);
            }

            cx = M16(cell) & 0x1f;
            cy = (M16(cell) & 0x3e0) >> 5;
            for (x = (int8_t)(cx - reach); x < cx + reach + ext; x++) {
                for (y = (int8_t)(cy - reach); y < cy + reach + ext; y++) {
                    uint8_t dx, dy;
                    int8_t d;
                    int hit = 0, behind;
                    if (x < 0 || x >= 0x20 || y < 0 || y >= 0x18) continue;
                    dx = (uint8_t)abs(cx - x);
                    dy = (uint8_t)abs(cy - y);
                    d = (int8_t)((dy > dx ? dy : dx) - 1);
                    if (line == 1) {
                        if (!((dx < 4 && dy < 4) || dx + dy < 6) || d >= (int32_t)reach) continue;
                        d = (int8_t)(v - d);
                        if (d < 1) d = 1;
                        switch (dir[i]) {
                        case 0: hit = cy > y && dy > 2 * dx; break;
                        case 1: hit = cy > y && cx < x && dy == dx; break;
                        case 2: hit = cx < x && dx > 2 * dy; break;
                        case 3: hit = cy < y && cx < x && dy == dx; break;
                        case 4: hit = cy < y && dy > 2 * dx; break;
                        case 5: hit = cy < y && cx > x && dy == dx; break;
                        case 6: hit = cx > x && dx > 2 * dy; break;
                        case 7: hit = cy > y && cx > x && dy == dx; break;
                        }
                        if (hit) grid[x][y] = (int8_t)(grid[x][y] + d);
                    } else if (!done) {
                        behind = (cx < x && cy < y) || (cx < x && dx > dy) || (cy < y && dy > dx);
                        if (v > 0) {
                            if (behind) d++;
                            d = (int8_t)(v - d);
                            if (d < 1) d = 1;
                        } else {
                            if (behind) d--;
                            d = (int8_t)(v + d);
                            if (d > -1) d = -1;
                        }
                        grid[x][y] = (int8_t)(grid[x][y] + d);
                    }
                }
            }
        }
        done = 1;
    }

    /* which piece: tower 5 or 0xb, wall 0xc or 0xd */
    flags = M32(0x23999b4 + c77 + param_1 * 4);
    f324 = M32(0x237f42c + P);
    n = (uint8_t)f4210e0(p, 0xc, 1);
    id = 0xff;
    if (flags & 1) id = 5;
    if ((f324 & 2) && (flags & 0x40)) id = 0xb;
    {
        int32_t a = (uint8_t)f4210e0(p, 0, 1);
        if ((a > n * ((n >> 1) + 1) || (uint8_t)f4210e0(p, 0xc, 1) == 0) && (flags & 0x1000)) id = 0xc;
    }
    if (id == 0xc && (f324 & 2) && !(flags & 0x2000)) id = 0xd;
    if (id == 5) { mode = 1; val = 3; rad = 2; }
    else if (id == 0xb) { mode = 1; val = 4; rad = 3; }
    else if (id == 0xc) { mode = 0; val = 4; rad = 3; }
    else if (id == 0xd) { mode = 0; val = 5; rad = 4; }
    else return 1;

    /* what the piece itself would cover, around its own cell */
    memset(small, 0, sizeof small);
    for (i = 0; (int32_t)i < MI32(0x534e80); i = (uint8_t)(i + 1)) {
        int32_t u, w, r = rad;
        for (u = 0; u < 2 * r + 1; u++) {
            for (w = 0; w < 2 * r + 1; w++) {
                uint8_t dx = (uint8_t)abs(u - r), dy = (uint8_t)abs(w - r);
                int8_t d = (int8_t)((dy > dx ? dy : dx) - 1);
                int hit = 0;
                if (!((dx < 4 && dy < 4) || dx + dy < 6) || d >= r) continue;
                d = (int8_t)(val - d);
                if (d < 1) d = 1;
                switch (dir[i]) {
                case 0: hit = r > w && dy > 3 * dx; break;
                case 1: hit = r > w && r < u && dy == dx; break;
                case 2: hit = r < u && dx > 3 * dy; break;
                case 3: hit = r < w && r < u && dy == dx; break;
                case 4: hit = r < w && dy > 3 * dx; break;
                case 5: hit = r < w && r > u && dy == dx; break;
                case 6: hit = r > u && dx > 3 * dy; break;
                case 7: hit = r > w && r > u && dy == dx; break;
                }
                if (hit) small[u][w] = (int8_t)(small[u][w] + d);
            }
        }
    }

    /* every free cell that joins the walls: how much of the most threatened ground would the piece cover? */
    for (y = 0; y < 0x18; y++) {
        for (x = 0; x < 0x20; x++) {
            uint8_t n1, n2, n3, n4, n5, n6, n7, n8, n9, n10, n11, n12, straight, gaps, corner, score, sum;
            int occupied = M8(0x2380104 + P + x * 0x18 + y) <= 0xfe;
            int32_t u, w, r = rad;
#define AT(ax, ay) (uint8_t)f41eef0(p, (int8_t)(ax), (int8_t)(ay), (int8_t)mode)
            n1 = AT(x, y - 2);
            n2 = AT(x - 1, y - 1);
            n3 = AT(x, y - 1);
            n4 = AT(x + 1, y - 1);
            n5 = AT(x - 2, y);
            n6 = AT(x - 1, y);
            n7 = AT(x + 1, y);
            n8 = AT(x + 2, y);
            n9 = AT(x - 1, y + 1);
            n10 = AT(x, y + 1);
            n11 = AT(x + 1, y + 1);
            n12 = AT(x, y + 2);
#undef AT
            straight = (uint8_t)(2 * (n3 + n6 + n7 + n10));
            gaps = (uint8_t)(n1 * (6 - 2 * n10) * (1 - n3) + n5 * (6 - 2 * n7) * (1 - n6) +
                             n8 * (6 - 2 * n6) * (1 - n7) + n12 * (6 - 2 * n3) * (1 - n10));
            corner = (uint8_t)(3 * (n2 * n3 * n6 + n4 * n3 * n7 + n9 * n10 * n6 + n11 * n10 * n7));
            if (mode == 0) corner = (uint8_t)(corner + 3 * (n2 + n4 + n9 + n11));
            score = (uint8_t)(straight + corner + gaps);
            if (occupied) continue;
            if (!((score >= 2 && score <= 6 && straight > 0) || (straight + corner == 0 && mode == 0))) continue;

            fx = (uint8_t)x;
            fy = (uint8_t)y;
            found = 1;
            sum = 0;
            for (u = 0; u < 2 * r + 1; u++) {
                for (w = 0; w < 2 * r + 1; w++) {
                    uint8_t weight = (uint8_t)small[u][w];
                    int8_t nx, ny, g;
                    if (weight == 0) continue;
                    nx = (int8_t)(x - r + u);
                    ny = (int8_t)(y - r + w);
                    if (nx < 0 || nx >= 0x20 || ny < 0 || ny >= 0x18) continue;
                    g = grid[nx][ny];
                    if (f421ca0(p, (uint8_t)x, (uint8_t)y) + mode == 2) g = (int8_t)(g - 0x10);
                    if (g < low) { low = g; sum = 0; top = 0; }
                    if (g == low) sum = (uint8_t)(sum + weight);
                    if (sum > top) { top = sum; bx = (uint8_t)x; by = (uint8_t)y; }
                }
            }
        }
    }

    if (bx != 0xff) { X = bx; Y = by; }
    else if (fx != 0xff) { X = fx; Y = fy; }
    else { X = 0; Y = 0; found = 0; }
    if (found != 1 || low >= -1) return 1;

    if (id > 0xb) {
        /* a wall: rather extend it from the end of a row that starts here, if one is near enough */
        uint8_t reach = (uint8_t)(MI16(0x534f88 + id * 2) / (int32_t)MI16(0x534f88)), k, stop;
        static const int8_t step[4][2] = { {-1, 0}, {0, -1}, {1, 0}, {0, 1} };
        int w;
        top = reach;
        fx = 0xff;
        for (w = 0; w < 4; w++) {
            x = (int8_t)X;
            y = (int8_t)Y;
            stop = 0;
            for (k = 0; k < reach && !stop; k++) {
                if ((w == 0 && x < 0) || (w == 1 && y < 0) || (w == 2 && x >= 0x20) || (w == 3 && y >= 0x18) ||
                    M8(0x2380104 + P + x * 0x18 + y) <= 0xfe) {
                    k = 100;
                } else if (walls_next(p, x, y) != 0) {
                    stop = 1;
                    if (k < top) { top = k; fx = (uint8_t)x; fy = (uint8_t)y; }
                }
                x = (int8_t)(x + step[w][0]);
                y = (int8_t)(y + step[w][1]);
            }
        }
        if (top < reach) {
            if (flags & 1) id = 5;
            if ((f324 & 2) && (flags & 0x40)) id = 0xb;
            X = fx;
            Y = fy;
        }
    }
    cost = MI16(0x534f88 + id * 2);
    if (cost > MI32(0x237f420 + P)) return 0;
    f406730(p, id, (uint8_t)X, (uint8_t)Y, 0);
    return 0;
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
/* 0x41fde0  Ghidra FUN_0041fde0  reference: functions/0x41fde0.c
   ai_assign_weapons: shares a computer player's weapons out over the entries of its target list.
   The Ghidra local_2d (4 bytes) and the list after it are the byte array buf; buf[8] is local_2d. */
void f41fde0(int32_t param_1) {
    uint32_t P = PL(param_1);
    uint8_t buf[512] = {0};
    uint8_t *lst = &buf[8];           /* lst[k] is the byte at &local_2d + k */
    uint8_t bStack_35, local_36, local_7, local_d;
    int16_t local_30, sStack_c, sStack_6;
    uint16_t uStack_a;
    int32_t iVar4;
    uint32_t G = M8(0x2378c77u);

    for (bStack_35 = 0; bStack_35 < 0xc; bStack_35++) {
        M8(0x23800d7u + P + (uint32_t)bStack_35 * 4u) = 0;
    }
    local_7 = (uint8_t)M8(0x237f4b3u + P);

    for (local_d = 0; local_d < 0xe; local_d++) {
        local_30 = -1;
        uStack_a = (uint16_t)((uint32_t)M8(0x237f497u + P) << 1);
        for (bStack_35 = (uint8_t)M8(0x237f493u + P); bStack_35 != 0xff;
             bStack_35 = (uint8_t)M8(0x237ff01u + P + (uint32_t)bStack_35 * 0x24u)) {
            uint32_t rec = P + (uint32_t)bStack_35 * 0x24u;
            uint32_t kind = M8(0x534ea4u + local_d);
            if ((uint32_t)(M16(0x237ff02u + rec) >> 10) == kind
                && (kind != 0x34u || (M16(0x237ff06u + rec) & 0x8000u) == 0)) {
                iVar4 = f422720(param_1, bStack_35);
                if (iVar4 == -1) {
                    int16_t sVar3 = (int16_t)(uStack_a - 1);
                    uStack_a = (uint16_t)sVar3;
                    lst[sVar3 + 1] = bStack_35;
                } else {
                    local_30 = (int16_t)(local_30 + 1);
                    lst[local_30 + 1] = bStack_35;
                }
            }
        }
        lst[0] = 0;   /* local_2d &= 0xffffff00: the counter byte is cleared */
        while ((int32_t)lst[0] <= (int32_t)local_30) {
            uint8_t uVar1 = lst[lst[0] + 1];
            sStack_6 = (int16_t)f422720(param_1, uVar1);
            sStack_c = (int16_t)f4227a0(param_1, M8(0x534ea4u + local_d));
            if (sStack_c == -1 || sStack_6 <= sStack_c) {
                if (sStack_c == sStack_6) {
                    M8(0x23800d7u + P + (uint32_t)(int32_t)sStack_6 * 4u) =
                        (uint8_t)(M8(0x23800d7u + P + (uint32_t)(int32_t)sStack_6 * 4u) + 1);
                } else {
                    int16_t sVar3 = (int16_t)(uStack_a - 1);
                    uStack_a = (uint16_t)sVar3;
                    lst[sVar3 + 1] = uVar1;
                }
            } else {
                sStack_6 = sStack_c;
                f4202d0(param_1, (int8_t)local_7, uVar1, sStack_c);
            }
            lst[0] = (uint8_t)(lst[0] + 1);
        }
        lst[0] = (uint8_t)((uint32_t)M8(0x237f497u + P) * 2u - 1u);
        while ((int32_t)uStack_a <= (int32_t)lst[0]) {
            uint8_t uVar1 = lst[lst[0] + 1];
            sStack_6 = (int16_t)f4227a0(param_1, M8(0x534ea4u + local_d));
            if (sStack_6 != -1) {
                f4202d0(param_1, (int8_t)local_7, uVar1, sStack_6);
            }
            /* ORIGINAL BUG (kept, docs/original-bugs.md): with no weapons (count 0) the counter starts at 255
               and this loop does not end; the caller does not test the count. */
            lst[0] = (uint8_t)(lst[0] - 1);
        }
    }

    for (bStack_35 = (uint8_t)M8(0x237f493u + P); bStack_35 != 0xff;
         bStack_35 = (uint8_t)M8(0x237ff01u + P + (uint32_t)bStack_35 * 0x24u)) {
        uint32_t rec = P + (uint32_t)bStack_35 * 0x24u;
        uint8_t typ = (uint8_t)(M16(0x237ff02u + rec) >> 10);
        if (typ == '+' || typ == ',') {
            M16(0x237ff14u + rec) = 0xff;
            for (uint32_t pl = 0; pl < 4; pl++) {
                if ((M8(0x23998c4u + (uint32_t)param_1 + G * 0x144u) & (1u << (pl & 0x1fu))) != 0) {
                    for (local_36 = (uint8_t)M8(0x237f493u + pl * 0x160cu); local_36 != 0xff;
                         local_36 = (uint8_t)M8(0x237ff01u + pl * 0x160cu + (uint32_t)local_36 * 0x24u)) {
                        if ((M16(0x237ff02u + pl * 0x160cu + (uint32_t)local_36 * 0x24u) >> 10) == 0x34) {
                            M16(0x237ff14u + rec) = (uint16_t)((pl << 14) | local_36);
                        }
                    }
                }
            }
        }
    }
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
    /* rates cell param_3 of player param_2 as a target for player param_1 and files it with f4222c0 */
    uint32_t P1 = (uint32_t)param_1 * 0x160c, P2 = param_2 * 0x160c;
    uint32_t cell = 0x237f4ee + param_3 * 0xc + P2;
    int32_t palace = 100 - (int32_t)(M8(0x237f4f2 + (uint32_t)M8(0x237f442 + P1) * 0xc + P1) * 100) / (int32_t)M8(0x53516c + 0x1d);
    uint8_t enemy = M8(0x237f4b1 + P2);
    uint8_t kind = (uint8_t)(M16(cell) >> 10);
    uint32_t L = M8(0x5354d8 + MI8(0x237f487 + P1) * 0x14) & 0xf;
    uint8_t hp, size, i, j;
    int32_t score, sign = 1, covered = 0, cx, cy;

    if (kind > 0x22) return;
    hp = (uint8_t)((int32_t)(M8(cell + 4) * 100) / (int32_t)M8(0x53516c + kind));
    score = M8(0x5352e8 + kind * 3 + L);
    if ((M16(cell + 2) >> 14) == 3) score = score * 3 / 2;
    if (kind == 0x1c) sign = -1;
    size = M8(0x536480 + kind);

    if (kind > 0xf && size < 4) {
        uint32_t dir = (((uint32_t)M16(0x237f484 + P1) >> ((param_2 << 2) & 31)) & 0xf) - M8(0x237f486 + P2) * 2u;
        dir &= 7;
        cx = M16(cell) & 0x1f;
        cy = (M16(cell) & 0x3e0) >> 5;
        for (i = 0; i < size; i++) {
            for (j = 0; j < size; j++) {
                int8_t x, y;
                covered = 0;
                for (x = (int8_t)(cx + i - 4); x <= cx + i + 4; x++) {
                    for (y = (int8_t)(cy + j - 4); y <= cy + j + 4; y++) {
                        uint8_t dx = (uint8_t)abs(x - cx), dy = (uint8_t)abs(y - cy), dist = dx, nk, reach = 0;
                        uint8_t c;
                        int hit = 0;
                        if ((int8_t)dy > (int32_t)dx) dist = dy;
                        c = M8(0x2380104 + P2 + x * 0x18 + y);
                        if (c == param_3 || c >= 0xfe || x < 0 || x >= 0x20 || y < 0 || y >= 0x18) continue;
                        nk = (uint8_t)(M16(0x237f4ee + c * 0xc + P2) >> 10);
                        if (dist < 4 && nk > 0xf) {
                            uint8_t div = dist <= 2 ? M8(0x5353ab + L) : M8(0x5353ae + L);
                            score += (M8(0x5352e8 + nk * 3 + L) / (int32_t)div) * sign;
                        }
                        if (nk < 6) reach = 2;
                        else if (nk <= 0xc) reach = 3;
                        else if (nk <= 0xe) reach = 4;
                        if (dist > reach) continue;
                        switch (dir) {                          /* is it in the way of the shot? */
                        case 0: hit = y < cy && dx == 0; break;
                        case 1: hit = y < cy && x > cx && (int8_t)dx == (int8_t)dy; break;
                        case 2: hit = x > cx && dy == 0; break;
                        case 3: hit = y > cy && x > cx && (int8_t)dx == (int8_t)dy; break;
                        case 4: hit = y > cy && dx == 0; break;
                        case 5: hit = y > cy && x < cx && (int8_t)dx == (int8_t)dy; break;
                        case 6: hit = x < cx && dy == 0; break;
                        case 7: hit = y < cy && x < cx && (int8_t)dx == (int8_t)dy; break;
                        }
                        if (hit) covered = 1;
                    }
                }
            }
            if (!covered) break;                                /* only the last j counts */
        }
    }
    if (covered) return;

    if (MI8(0x2378c75) >= 1 && MI8(0x2378c75) <= 4 &&
        param_2 == M8(0x2399881 + MI8(0x2378c77) * 0x144) &&
        (M16(0x239999a + MI8(0x2378c77) * 0x144 + param_2 * 2) & (1u << ((kind - 0x12) & 31))) != 0) {
        score <<= 1;
        if (kind == 0x1c) sign = 1;
    }
    if (hp <= 0x42) score = score * M8(0x5353c0 + L) / 100;

    if (kind == 0x12) {
        int32_t v = (uint8_t)f4210e0((int32_t)param_2, 0x12, 1);
        if (v > M8(0x5353b1 + L)) score += (v - M8(0x5353b1 + L)) * 3;
    } else if (kind == 0x18) {
        int32_t v = (uint8_t)f4210e0((int32_t)param_2, 0x18, 1);
        if (v > 0) score += ((MI32(0x237f420 + P2) - 2000) / v) / (int32_t)M8(0x5353a8 + L);
    } else if (kind == 0x14) {
        if ((uint8_t)f4210e0((int32_t)param_2, 0x14, 1) == 1) score += M8(0x5353b7 + L);
    } else if (kind == 0x1d) {
        int32_t v;
        if (hp <= 0x19) score += M8(0x5353c6 + L);
        else if (hp <= 0x32) score += M8(0x5353c3 + L);
        v = (uint8_t)f4210e0((int32_t)param_2, 0x12, 0);
        if (v < M8(0x5353b4 + L)) score += (M8(0x5353b4 + L) - v) * 5;
        if ((MI32(0x2378c54) >> 4) > M8(0x239997e + MI8(0x2378c77) * 0x144) * 0x3c ||
            (uint8_t)f4210e0((int32_t)param_2, 0x14, 0) == 0)
            score <<= 1;
    } else if (kind == 0x1a) {
        if (enemy == 0x5e) score += M8(0x5353cc + L);
        else if (enemy != 0) score += M8(0x5353c9 + L);
    }

    cx = M16(cell) & 0x1f;
    cy = (M16(cell) & 0x3e0) >> 5;
    if ((MI8(0x2378c75) == 7 || MI8(0x2378c75) == 8) && M8(0x2378ca2) == 0) score /= 100;

    {
        uint8_t gun = M8(0x2380404 + P2 + cx * 0x18 + cy);
        if (gun < 0xd) {                                        /* a cannon stands on the cell */
            int32_t sum = 0;
            uint32_t n;
            uint8_t type = (uint8_t)(M16(0x237ff02 + P2 + gun * 0x24) >> 10);
            score += M8(0x5352e8 + type * 3 + L) * ((palace + 100) / 100);
            for (n = M8(0x237f493 + P2); n != 0xff;
                 /* ORIGINAL BUG: the next link is read from the rating player's list, not the rated one */
                 n = M8(0x237ff01 + n * 0x24 + P1)) {
                type = (uint8_t)(M16(0x237ff02 + P2 + n * 0x24) >> 10);
                sum += MI16(0x534f88 + type * 2);
            }
            score += sum / (int32_t)(M8(0x5353ba + L) * 10);
        }
    }

    score *= sign;
    if (score < 0) score = 0;
    if (score > 0xfa) score = 0xfa;
    f4222c0(param_1, (int8_t)param_2, (uint16_t)(param_3 & 0xff), (uint8_t)score);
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
    uint8_t stage = M8(0x2378c78);
    int32_t line;
#define NEXT() (M8(0x2378c78) = (uint8_t)(M8(0x2378c78) + 1))
#define HAS(p, t) ((uint8_t)f4210e0((p), (t), 0))

    if (M8(0x2378c76) == 1) {
        if (HAS(2, 0x1d) == 0) M8(0x2378c78) = 11;
    } else if (M8(0x2378c76) == 2) {
        if (HAS(3, 0x1d) == 0) M8(0x2378c78) = 11;
    } else if (M8(0x2378c76) == 3) {
        int32_t a = HAS(1, 0x1d);
        int32_t b = HAS(2, 0x1d);
        int32_t c = HAS(3, 0x1d);
        if (a + b + c == 0) M8(0x2378c78) = 11;
    }
    if (M8(0x2378c76) == 1) {
        switch (MI8(0x2378c78)) {
        case 0:
            if (M8(0x2378fcb) != 0) {
                NEXT();
                M8(0x239b376) = 2;
                f498cc0(2);
                M8(0x2378fcb) = 0;
            }
            break;
        case 1: {
            /* bearing from the first player's castle to the second's, in degrees */
            int32_t dx = (MI16(0x2382094) + MI16(0x2382096)) / 2 - (MI16(0x237f47c) + MI16(0x237f47e)) / 2;
            int32_t dz = (MI16(0x2382098) + MI16(0x238209a)) / 2 - (MI16(0x237f480) + MI16(0x237f482)) / 2;
            int32_t a = (int32_t)f4a02d0(dx >> 2, dz >> 2);
            a = ((a - 0xc00 + M8(0x237f486) * 0x400) & 0xfff) * 0x168 / 0x1000;
            if (abs(a - MI16(0x2378fc2)) <= 5 || abs((a + 0x168) % 0x168 - (MI16(0x2378fc2) + 0x168) % 0x168) <= 5) {
                NEXT();
                M8(0x2378fc7) = 0;
                M8(0x2378fc8) = 0;
            }
            break;
        }
        case 2:
            if (M8(0x2378fc7) != 0 && M8(0x2378fc8) != 0) NEXT();
            break;
        case 3:
            if (M8(0x239b377) == 4) NEXT();
            break;
        case 4: {
            uint8_t cell = (uint8_t)f418c20(2, 0, 0x2000000);
            int32_t x, z, a, want;
            if (cell == 0xff) M8(0x2378c78) = 7;
            x = f41f420(2, cell, 0x4fe288);
            x -= (int16_t)f41efb0(0, M8(0x23a3838), 0x4fe288);
            z = f41f420(2, cell, 0x4fe280);
            z -= (int16_t)f41efb0(0, M8(0x23a3838), 0x4fe280);
            a = (int32_t)f4a02d0(x >> 2, z >> 2);
            a = ((a - 0xc00 + M8(0x237f486) * 0x400) & 0xfff) * 0x168 / 0x1000;
            want = -((M16(0x237ff12 + M8(0x23a3838) * 0x24) & 0x3ff) / 2);
            if (abs(a - (want + 0x168)) <= 1 || abs((a + 0x168) % 0x168 - (want + 0x2d0) % 0x168) <= 1) NEXT();
            break;
        }
        case 5:
            if ((M8(0x2378fcc) == 1 || M8(0x2378fcc) == 5) && M8(0x2378caa) != 0) NEXT();
            break;
        case 6:
            if (HAS(2, 0x19) == 0) {
                NEXT();
                M8(0x2378fca) = 0;
            }
            break;
        case 7:
            if (M8(0x2378fca) != 0) {
                NEXT();
                M8(0x2378fc6) = 0;
            }
            break;
        case 8:
            if (M8(0x239b377) == 2 && M8(0x2378fc6) != 0) NEXT();
            break;
        case 9:
            if ((uint8_t)f4212d0(2, 0x22) == 0) NEXT();
            break;
        case 11:
            f498cc0(0xb);
            break;
        }
    } else if (M8(0x2378c76) == 2) {
        switch (MI8(0x2378c78)) {
        case 0: if (M8(0x23a383f) == 0xc) NEXT(); break;
        case 1: if (HAS(0, 0x14) != 0) NEXT(); break;
        case 2: if (HAS(0, 0x12) > 5) NEXT(); break;
        case 3: if (HAS(0, 0) > 4) NEXT(); break;
        case 4: if (M8(0x23a383f) == 0xb) NEXT(); break;
        case 5: if ((uint8_t)f4212d0(0, 0x22) != 0) NEXT(); break;
        case 6: if (HAS(0, 0x16) != 0) NEXT(); break;
        case 7: if ((uint8_t)f4212d0(0, 0x2e) != 0) NEXT(); break;
        case 8: if ((uint8_t)f4212d0(0, 0x34) != 0) NEXT(); break;
        case 9: if (M8(0x2378fcc) == 2) NEXT(); break;
        case 11: f498cc0(0xb); break;
        }
    } else if (M8(0x2378c76) == 3) {
        switch (MI8(0x2378c78)) {
        case 0: if (HAS(0, 0x1a) != 0) NEXT(); break;
        case 1: if (M32(0x237f42c) & 0x400) NEXT(); break;
        case 2: if (M8(0x2378fcc) == 3) NEXT(); break;
        case 3: if (M32(0x237f42c) & 0x10000) NEXT(); break;
        case 4: if (M32(0x237f42c) & 0x2000) NEXT(); break;
        case 5: if (M8(0x2378fcc) == 4) NEXT(); break;
        case 6: if (HAS(0, 0x1b) != 0) NEXT(); break;
        case 7: if (M8(0x2378fcd) == 'p') NEXT(); break;
        case 8: if (M8(0x237f430) & 0x20) NEXT(); break;
        case 9: if (M8(0x2378fcd) == 's') NEXT(); break;
        case 11: f498cc0(0xb); break;
        }
    }
    /* the hint of the stage: repeated up to three times, after the delays of the table */
    line = (MI8(0x2378c76) - 1) * 0x2c + MI8(0x2378c78) * 4;
    if (stage == M8(0x2378c78)) {
        if (M8(0x2378fc9) < 3 &&
            (MI32(0x2378c54) >> 4) - MI16(0x2378fc4) > MI16(0x536560 + (line + M8(0x2378fc9)) * 2) &&
            MI8(0x2378c78) < 11) {
            M8(0x2378fc9)++;
            if (M8(0x2378fc9) == 3) f498cc0(0xb);
            f4658b0(line + M8(0x2378fc9));
        }
    } else {
        M16(0x2378fc4) = (uint16_t)(MI32(0x2378c54) >> 4);
        if (M8(0x2378c78) != 11) f4658b0(line);
        M8(0x2378fc9) = 0;
    }
#undef NEXT
#undef HAS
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
/* the wind of this moment (none while 0x2378c82 is set) */
static void wind_now(int16_t *wx, int16_t *wz) {
    uint32_t t = ((uint32_t)(MI32(0x2378c54) >> 5)) & 0xff;
    *wx = 0;
    *wz = 0;
    if (M8(0x2378c82) == 0) {
        *wx = (int16_t)(M32(0x2384c60 + t * 8) + M32(0x2399868));
        *wz = (int16_t)(M32(0x2384c64 + t * 8) + M32(0x239986c));
    }
}

/* correct the aim of gun K by the deviation d (and the turn already in ang), with the old and the new wind */
static void aim_again(uint32_t P, uint32_t K, uint32_t type, int32_t d, int32_t ang,
                      int32_t pct_x, int32_t pct_z, int32_t limit) {
    uint32_t n = (uint32_t)(ang + M8(0x237f486 + P) * 0x400) & 0xfff;
    int16_t sx = MI16(0x237ff1e + K), sz = MI16(0x237ff20 + K), wx, wz;
    int32_t drift, v, m, q, extra, power;

    drift = -f425160((int32_t)n, sx, sz);                   /* what the last wind did */
    v = -f425200((int32_t)n, sx, sz);
    wind_now(&wx, &wz);
    drift += f425160((int32_t)n, wx, wz) * pct_z / 100;
    v += f425200((int32_t)n, wx, wz) * pct_x / 100;
    d += v >> 3;
    ang -= (drift * MI16(0x238541c + type * 2)) >> 9;
    power = M8(0x237ff0d + K);
    m = M8(0x2399cfe + type) * d;
    q = m / 0xa0;
    extra = abs(m % 0xa0) > limit;
    if (d < 0) extra = -extra;
    power += q + extra;
    if (power > 0xff) power = 0xff;
    M8(0x237ff0c + K) = (uint8_t)power;
    ang = (ang + (M16(0x237ff10 + K) & 0x3ff) * 0x5b / 16) & 0xfff;
    ang = ((ang << 4) / 0x5b) % 0x2d0;
    M16(0x237ff12 + K) = (uint16_t)((M16(0x237ff12 + K) & 0xfc00) + ang);
}

void f422960(int32_t param_1, uint8_t param_2) {
    /* the computer player aims gun param_2 */
    uint32_t P = PL(param_1), K = P + (uint32_t)param_2 * 0x24;
    uint16_t w2 = M16(0x237ff14 + K), w3 = M16(0x237ff16 + K);
    uint8_t load = M8(0x237ff0d + K);
    uint32_t type = M16(0x237ff02 + K) >> 10;
    uint32_t owner2, owner3, slot2, high;
    int32_t lvl, spread, pct_x = 100, pct_z = 100, jitter = 0;
    int16_t wx, wz;

    if (type == 0x34) return;
    owner2 = w2 >> 14;
    owner3 = w3 >> 14;
    slot2 = w2 & 0xff;
    high = (w2 & 0x100) != 0;                               /* target is a point above the ground list */
    lvl = M8(0x237f498 + P) * 2 / 3;
    if (M8(0x2399974 + MI8(0x2378c77) * 0x144) == 0)
        lvl -= MI8(0x2378c74);
    else
        lvl -= MI8(0x2378c74) + 1;
    spread = (6 - lvl) * (6 - lvl);
    if (spread > 0) {                                       /* weaker players aim worse */
        pct_x = (int32_t)f411ef0() % (spread * 2) + 100 - spread;
        pct_z = (int32_t)f411ef0() % (spread * 2) + 100 - spread;
        jitter = (int32_t)f411ef0() % (spread * 2) - spread;
    }

    if (type == 0x2b || type == 0x2c) {                     /* direct aim at a position */
        uint32_t q = 0x237ff00 + owner2 * 0x160c + slot2 * 0x24;
        int32_t x = MI16(q + 0xc), y = MI16(q + 0xe), z = MI16(q + 0x10);
        int32_t dx, dy, dz, ang, el, dist, drift, lo, hi;
        uint32_t n;

        if (x != MI16(q + 0x12) || z != MI16(q + 0x16)) {   /* it is moving: lead it */
            uint32_t h = M16(q + 6) & 0xfff, tab = M32(0x2385498);
            x += (MI16(tab + ((h + 0x400) & 0xfff) * 2) * 0x28) >> 8;
            z += (MI16(tab + h * 2) * 0x28) >> 8;
            y = f401540((uint32_t)x, (uint32_t)z, M32(0x2398518)) - 0xe00;
        }
        dx = x - (int16_t)f41efb0(param_1, param_2, 0x4fe288);
        dy = y - (int16_t)f41efb0(param_1, param_2, 0x4fe284);
        dz = z - (int16_t)f41efb0(param_1, param_2, 0x4fe280);
        ang = (int32_t)f4a02d0(dx >> 4, dz >> 4) + 0x400 + jitter;
        dist = (int32_t)f401820((uint32_t)((dx >> 4) * (dx >> 4) + (dz >> 4) * (dz >> 4)));
        el = (int32_t)f4a02d0(dist, dy >> 4) + 0x21;
        wind_now(&wx, &wz);
        n = (uint32_t)(ang + M8(0x237f486 + P) * 0x400) & 0xfff;
        drift = f425160((int32_t)n, wx, wz) * pct_z / 100;
        ang -= (drift * MI16(0x238541c + type * 2)) >> 9;
        M8(0x237ff0c + K) = 0x7f;
        ang = (M8(0x237f486 + P) * 0x400 - ang) & 0xfff;
        ang = ((ang << 4) / 0x5b) % 0x2d0;
        el /= 0xb;
        if (dy > 0) el = 0;
        lo = M8(0x535268 + type * 2);
        hi = M8(0x535269 + type * 2);
        if (el < lo)
            el = lo;
        else if (el > hi)
            el = hi;
        M16(0x237ff12 + K) = (uint16_t)((uint32_t)(el - 5) << 10);
        M16(0x237ff12 + K) = (uint16_t)((M16(0x237ff12 + K) & 0xfc00) + ang);
        return;
    }

    if ((w2 == w3 || owner2 == owner3) && load != 0) {
        if (slot2 != (w3 & 0xffu) && owner2 == owner3) {    /* between two targets of one player */
            int32_t cx, cz, ax, az, bx, bz, a, b, turn, lat, r1, r2;
            uint32_t slot3 = w3 & 0xff;
            cx = (int16_t)f41efb0(param_1, param_2, 0x4fe288) >> 7;
            cz = (int16_t)f41efb0(param_1, param_2, 0x4fe280) >> 7;
            if (!high) {
                ax = (int16_t)f41efb0((int32_t)owner2, slot2, 0x4fe288) >> 7;
                az = (int16_t)f41efb0((int32_t)owner2, slot2, 0x4fe280) >> 7;
            } else {
                ax = f41f420((int32_t)owner2, slot2, 0x4fe288) >> 7;
                az = f41f420((int32_t)owner2, slot2, 0x4fe280) >> 7;
            }
            if ((w3 & 0x100) == 0) {
                bx = (int16_t)f41efb0((int32_t)owner2, slot3, 0x4fe288) >> 7;
                bz = (int16_t)f41efb0((int32_t)owner2, slot3, 0x4fe280) >> 7;
            } else {
                bx = f41f420((int32_t)owner2, slot3, 0x4fe288) >> 7;
                bz = f41f420((int32_t)owner2, slot3, 0x4fe280) >> 7;
            }
            ax = ax * pct_x / 100;
            az = az * pct_z / 100;
            a = (int32_t)f4a02d0((ax - cx) >> 2, (az - cz) >> 2) - 0xc00;
            b = (int32_t)f4a02d0((bx - cx) >> 2, (bz - cz) >> 2) - 0xc00;
            turn = turn_towards(a, b);
            M16(0x237ff06 + K) = (uint16_t)((uint32_t)(turn & 0xff) << 8);
            r1 = (int32_t)f401820((uint32_t)((ax - cx) * (ax - cx) + (az - cz) * (az - cz)));
            r2 = (int32_t)f401820((uint32_t)((bx - cx) * (bx - cx) + (bz - cz) * (bz - cz)));
            lat = r1 - r2;
            if (lat > 0x7f) lat = 0x7f;
            if (lat < -0x7f) lat = -0x7f;
            M16(0x237ff06 + K) = (uint16_t)((M16(0x237ff06 + K) & 0xff00) | (lat & 0xff));
            aim_again(P, K, type, lat >> 1, -(turn * 4), pct_x, pct_z, 0x50);
        } else if (w2 == w3) {                              /* the same target again */
            int16_t tx, tz;
            int32_t d, ang;
            if (!high) {
                tx = (int16_t)f41efb0((int32_t)owner2, slot2, 0x4fe288);
                tz = (int16_t)f41efb0((int32_t)owner2, slot2, 0x4fe280);
            } else {
                tx = f41f420((int32_t)owner2, slot2, 0x4fe288);
                tz = f41f420((int32_t)owner2, slot2, 0x4fe280);
            }
            if (tz != MI16(0x237ff1a + K) || tx != MI16(0x237ff18 + K)) {   /* it moved: start over */
                M16(0x237ff16 + K) &= 0xff00;
                M16(0x237ff16 + K) = (uint16_t)(M16(0x237ff16 + K) + 0xff);
                return;
            }
            ang = -(int32_t)(int8_t)(M16(0x237ff06 + K) >> 8) * 4;
            d = (int8_t)(M16(0x237ff06 + K) & 0xff) >> 1;
            d = d * pct_x / 100;
            aim_again(P, K, type, d, ang + jitter, pct_x, pct_z, 0x3c);
        }
        return;
    }

    {                                                       /* first shot at this target */
        int32_t dx, dy, dz, d, ang, drift, v, m, q, extra, power;
        uint32_t n;
        if (!high) {
            dx = (int16_t)f41efb0((int32_t)owner2, slot2, 0x4fe288);
            dx -= (int16_t)f41efb0(param_1, param_2, 0x4fe288);
            dz = (int16_t)f41efb0((int32_t)owner2, slot2, 0x4fe280);
            dz -= (int16_t)f41efb0(param_1, param_2, 0x4fe280);
        } else {
            dx = f41f420((int32_t)owner2, slot2, 0x4fe288);
            dx -= (int16_t)f41efb0(param_1, param_2, 0x4fe288);
            dz = f41f420((int32_t)owner2, slot2, 0x4fe280);
            dz -= (int16_t)f41efb0(param_1, param_2, 0x4fe280);
        }
        dy = -(MI16(0x237f47a + owner2 * 0x160c) - MI16(0x237f47a + P));
        d = (int32_t)f401820((uint32_t)((dx >> 8) * (dx >> 8) + (dz >> 8) * (dz >> 8))) + (dy >> 8);
        ang = (int32_t)f4a02d0(dx >> 8, dz >> 8) + 0x400;
        d = d * pct_x / 100;
        ang += jitter;
        wind_now(&wx, &wz);
        n = (uint32_t)(ang + M8(0x237f486 + P) * 0x400) & 0xfff;
        drift = f425160((int32_t)n, wx, wz) * pct_z / 100;
        v = f425200((int32_t)n, wx, wz) * pct_x / 100;
        d += v >> 3;
        ang -= (drift * MI16(0x238541c + type * 2)) >> 9;
        m = M8(0x2399cfe + type) * d;
        q = m / 0xa0;
        extra = abs(m % 0xa0) > 0x50;
        /* ORIGINAL BUG (likely): for a negative distance the rounding term is minus the quotient, not
           minus one as in the two cases above, so the power comes out as 0 */
        if (d < 0) extra = -q;
        power = q + extra;
        if (power > 0xff) power = 0xff;
        M8(0x237ff0c + K) = (uint8_t)power;
        ang = (M8(0x237f486 + P) * 0x400 - ang) & 0xfff;
        ang = ((ang << 4) / 0x5b) % 0x2d0;
        M16(0x237ff12 + K) = (uint16_t)((M16(0x237ff12 + K) & 0xfc00) + ang);
    }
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
    uint32_t P = PL(param_1);
    uint32_t K = P + (uint32_t)param_2 * 0x24;   /* cannon record of the slot */
    uint32_t type = M16(0x237ff02 + K) >> 10;
    int32_t c77 = (int8_t)M8(0x2378c77);
    int32_t time, price;

    if (M8(0x2378c74) == 1 && M8(0x2399976 + c77 * 0x144) == 1) {
        if (param_1 == MI32(0x2378c6c)) {
            f483320(0xd5, 0, 0, 0);
            if (M8(0x2378c75) == 3 && M8(0x2378c76) == 4)
                f42bc60(100, 0x5192dc, 1, 3);
        }
        return;
    }
    if (type == 0x34) {
        if ((M16(0x237ff06 + K) & 0x4000) != 0 && M8(0x237f498 + P) != 0)
            return;
        if ((M16(0x237ff06 + K) & 0x9000) == 0) {
            price = MI16(0x53502c);
            if ((uint8_t)f4210e0(param_1, 0x15, 0) == 0)
                price = price * 0xf / 10;
            time = MI32(0x2378c54) >> 4;
            if (price <= (int32_t)(M32(0x237f420 + P) + M32(0x237f428 + P)) &&
                (int32_t)M8(0x2399980 + param_1 + c77 * 0x144) * 10 <= time &&
                (M16(0x237ff06 + K) & 0x6000) == 0) {
                M32(0x237f420 + P) -= (uint32_t)price;
                M32(0x23809f8 + P) += (uint32_t)price;
                f406c10((uint32_t)param_1, param_2);
                M16(0x237ff06 + K) |= 0x4000;
            }
        } else if (M8(0x237f498 + P) == 0 && M8(0x2380a1d + P) != 0xff) {
            if ((int32_t)M8(0x2399980 + param_1 + c77 * 0x144) * 10 <= MI32(0x2378c54) >> 4) {
                f406c10((uint32_t)param_1, param_2);
                M16(0x23809ea + P) += M8(0x535222);
                M16(0x237ff06 + K) |= 0x4000;
                M8(0x2378fcc) = 2;
            }
        } else if (M8(0x237f498 + P) != 0 && M8(0x2380a1d + P) != 0xff) {
            int32_t dx = MI16(0x237ff0c + K) - MI16(0x237ff18 + K);
            int32_t dz = MI16(0x237ff10 + K) - MI16(0x237ff1a + K);
            int32_t dist = (int32_t)f401820((uint32_t)(dx * dx + dz * dz));
            if ((int32_t)M8(0x2399980 + param_1 + (int8_t)M8(0x2378c77) * 0x144) * 10 <= MI32(0x2378c54) >> 4 &&
                dist <= 0x100) {
                f406c10((uint32_t)param_1, param_2);
                M16(0x23809ea + P) += M8(0x535222);
                M16(0x237ff06 + K) |= 0x8000;
                M16(0x237ff06 + K) |= 0x4000;
                M16(0x237ff18 + K) = 0x7fff;
            }
        }
        return;
    }
    {
        uint8_t charge = M8(0x237ff0c + K);
        uint32_t target = M16(0x237ff14 + K) >> 14;
        uint8_t per_charge = M8(0x5351da + type);
        uint8_t allowed = 1;
        /* the original also computes the durability percent of the cell here and never reads it */
        if (M8(0x2399973 + c77 * 0x144) != 0) {
            allowed = M8(0x53520a + type);
            if (per_charge == 0)
                allowed = 1;
        }
        if (M8(0x237f498 + P) == 0) {
            price = MI16(0x534fc4 + type * 2);
            if (per_charge != 0)
                price += (int32_t)M8(0x237ff0c + K) * per_charge * MI16(0x53508c) / 0x32;
            if ((M8(0x2378c75) == 7 || M8(0x2378c75) == 8) && M8(0x2378ca2) == 0)
                price = 0;
            if ((uint8_t)f4210e0(param_1, 0x15, 0) == 0)
                price = price * 0xf / 10;
            time = MI32(0x2378c54) >> 4;
            if ((M16(0x237ff04 + K) & 0xfff) == 0 && charge != 0 && allowed == 1 && M8(0x2380a1d + P) != 0xff &&
                M16(0x237ff0e + K) == M16(0x237ff12 + K) &&
                price <= (int32_t)(M32(0x237f420 + P) + M32(0x237f428 + P)) &&
                (int32_t)M8(0x2399980 + param_1 + c77 * 0x144) * 10 <= time) {
                int32_t speed, angle, x, y, z;
                M32(0x237f420 + P) -= (uint32_t)price;
                M32(0x23809f8 + P) += (uint32_t)price;
                M16(0x23809ea + P) += M8(0x5351ee + type);
                speed = ((M16(0x237ff0e + K) >> 10) + 5) * 0xb;
                angle = (((int32_t)(M16(0x237ff0e + K) & 0x3ff) * -0x5b) / 16
                         + M8(0x237f486 + P) * 0x400) & 0xfff;
                z = (int16_t)f41efb0(param_1, param_2, 0x4fe280);
                y = (int16_t)f41efb0(param_1, param_2, 0x4fe284);
                x = (int16_t)f41efb0(param_1, param_2, 0x4fe288);
                f406e60((int32_t)type, charge, x, y, z, (uint32_t)angle, (uint32_t)speed);
                switch (type) {
                case 0x22: M8(0x2378fcc) = 5; break;
                case 0x24: M8(0x2378fcc) = 3; break;
                case 0x26: M8(0x2378fcc) = 4; break;
                case 0x2e: M8(0x2378fcc) = 1; break;
                }
                if (((M32(0x23b4358) >> 28) & 4) != 4) {
                    M16(0x237ff18 + K) = M16(0x23b4352);
                    M16(0x237ff1a + K) = M16(0x23b4356);
                }
                f406c10((uint32_t)param_1, param_2);
                M16(0x237ff04 + K) &= 0x3000;
                M16(0x237ff04 + K) = (uint16_t)(M16(0x237ff04 + K) - 0x4000);
                M8(0x237ff1c + K) = 0;
            } else {
                if ((M16(0x237ff04 + K) & 0xfff) != 0)
                    f483320(0xd2, 0, 0, 0);
                else if (M16(0x237ff0e + K) != M16(0x237ff12 + K))
                    f483320(0xd3, 0, 0, 0);
                else if ((int32_t)M8(0x2399980 + param_1 + (int8_t)M8(0x2378c77) * 0x144) * 10 > MI32(0x2378c54) >> 4)
                    f483320(0xd4, 0, 0, 0);
                else if (allowed == 0)
                    f483320(0xd6, 0, 0, 0);
                else if ((int32_t)(M32(0x237f420 + P) + M32(0x237f428 + P)) < price)
                    f483320(0xd7, 0, 0, 0);
                f4a7480(0x35);
            }
        } else {
            uint32_t share = M8(0x5354d7 + (int8_t)M8(0x237f487 + P) * 0x14);
            int32_t limit = (int32_t)(M32(0x237f420 + P) * share) / 100;
            price = MI16(0x534fc4 + type * 2);
            if (per_charge != 0)
                price += (int32_t)M8(0x237ff0c + K) * per_charge * MI16(0x53508c) / 0x32;
            if ((uint8_t)f4210e0(param_1, 0x15, 0) == 0)
                price = price * 0xf / 10;
            if ((M8(0x2378c75) == 7 || M8(0x2378c75) == 8) && M8(0x2378ca2) == 0)
                price = 0;
            time = MI32(0x2378c54) >> 4;
            if ((M16(0x237ff04 + K) & 0xfff) == 0 && charge != 0 && allowed == 1 && price <= limit &&
                M16(0x23807c2 + M8(0x2378c81) * 2 + target * 0x160c) != 0 &&
                (int32_t)M8(0x2399984 + (int8_t)M8(0x2378c77) * 0x144) * 0x3c <= time &&
                (int32_t)M8(0x2399980 + param_1 + (int8_t)M8(0x2378c77) * 0x144) * 10 <= time &&
                M16(0x237ff0e + K) == M16(0x237ff12 + K)) {
                price >>= 2;
                M32(0x237f420 + P) -= (uint32_t)price * 4;
                M32(0x23809f8 + P) += (uint32_t)price * 4;
                M16(0x23809ea + P) += M8(0x5351ee + type);
                M32(0x237f4e0 + P) -= (uint32_t)price * 2;
                M32(0x237f4e8 + P) -= (uint32_t)price;
                M32(0x237f4e4 + P) -= (uint32_t)price;
                f406c10((uint32_t)param_1, param_2);
                M16(0x237ff04 + K) &= 0x3000;
                M16(0x237ff04 + K) = (uint16_t)(M16(0x237ff04 + K) - 0x4000);
                M8(0x237ff1c + K) = 0;
            }
        }
    }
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
/* the shorter way round between two headings, a quarter of it, limited to one signed byte */
static int32_t turn_towards(int32_t a, int32_t b) {
    int32_t w1 = (a + 0x1000) % 0x1000, w2 = (b + 0x1000) % 0x1000;
    int32_t turn = abs(a - b) < abs(w1 - w2) ? (a - b) >> 2 : (w1 - w2) >> 2;
    if (turn > 0x7f) turn = 0x7f;
    if (turn < -0x7f) turn = -0x7f;
    return turn;
}

void f4256b0(int32_t param_1) {
    uint32_t rec = (uint32_t)param_1 * 0x40;                 /* shot record */
    uint32_t o = M8(0x23a430e + rec) & 3, slot = M8(0x23a430f + rec);
    uint32_t K = PL(o) + slot * 0x24;                        /* the cannon that fired it */
    uint32_t t = M16(0x237ff14 + K) >> 14;
    uint32_t type = M16(0x237ff02 + K) >> 10;
    uint32_t P;                                              /* flight data of the shot */
    int32_t x, z, computer;

    x = (int16_t)f41efb0((int32_t)o, slot, 0x4fe288);
    z = (int16_t)f41efb0((int32_t)o, slot, 0x4fe280);
    if (M8(0x2399882 + (int8_t)M8(0x2378c77) * 0x144 + o) != 0) {
        int32_t speed = ((M16(0x237ff0e + K) >> 10) + 5) * 0xb;
        int32_t angle = ((-(int32_t)(M16(0x237ff0e + K) & 0x3ff) * 0x5b) / 16 + M8(0x237f486 + PL(o)) * 0x400) & 0xfff;
        int32_t y = (int16_t)f41efb0((int32_t)o, slot, 0x4fe284);
        f406e60((int32_t)type, M8(0x237ff0c + K), x, y, z, (uint32_t)angle, (uint32_t)speed);
        P = 0x23b4334;
    } else {
        P = 0x23a4314 + rec;
    }

    if (((MI32(P + 0x24) >> 28) & 4) != 4) {
        computer = M8(0x2399882 + (int8_t)M8(0x2378c77) * 0x144 + o) != 0;   /* read again, as the original */
        if (computer) {
            int32_t py, ax, ay, az, dy, bx, bz, a, b, d, r1, r2;
            uint32_t u;
            x >>= 2;
            z >>= 2;
            py = MI16(0x237f47a + t * 0x160c);
            ax = MI16(P + 0x1e) >> 2;
            ay = MI16(P + 0x20);
            az = MI16(P + 0x22) >> 2;
            dy = ay - py;
            u = M8(0x237ff14 + K);
            if ((M16(0x237ff14 + K) & 0x100) == 0) {
                bx = (int16_t)f41efb0((int32_t)t, u, 0x4fe288) >> 2;
                bz = (int16_t)f41efb0((int32_t)t, u, 0x4fe280) >> 2;
            } else {
                bx = f41f420((int32_t)t, u, 0x4fe288) >> 2;
                bz = f41f420((int32_t)t, u, 0x4fe280) >> 2;
            }
            a = (int32_t)f4a02d0((bx - x) >> 6, (bz - z) >> 6) - 0xc00;
            b = (int32_t)f4a02d0((ax - x) >> 6, (az - z) >> 6) - 0xc00;
            M16(0x237ff06 + K) = (uint16_t)((uint32_t)(int32_t)(int8_t)turn_towards(a, b) << 8);
            r1 = (int32_t)f401820((uint32_t)((bx - x) * (bx - x) + (bz - z) * (bz - z)));
            r2 = (int32_t)f401820((uint32_t)((ax - x) * (ax - x) + (az - z) * (az - z)));
            d = (r1 - r2) >> 5;
            if (d > 0) {
                if (dy > -0x40) d += dy >> 7;
            } else if (dy > 0) {
                d += dy >> 8;
            }
            if (d > 0x7f) d = 0x7f;
            if (d < -0x7f) d = -0x7f;
            M16(0x237ff06 + K) &= 0xff00;
            M16(0x237ff06 + K) |= (uint16_t)(d & 0xff);
        } else {
            uint32_t n = M8(0x237ff1c + K);
            M8(0x237ff1c + K) = (uint8_t)(n + 1);
            if ((MI16(P) == 0xe || MI16(P) == 0x11) && (MI16(P + 0x12) >= 0 || n == 0)) {
                M8(0x237ff1c + K) = 0;
                return;
            }
            {
                int32_t u1 = MI16(0x237ff18 + K) * (int32_t)n, u2 = MI16(0x237ff1a + K) * (int32_t)n;
                M16(0x237ff18 + K) = (uint16_t)((u1 + MI16(P + 0x1e)) / (int32_t)(n + 1));
                M16(0x237ff1a + K) = (uint16_t)((u2 + MI16(P + 0x22)) / (int32_t)(n + 1));
            }
            if (((MI32(P + 0x24) >> 28) & 2) == 2) {
                uint32_t hit = (M32(P + 0x24) & 0x30000) >> 16;
                uint32_t cell = M32(P + 0x24) & 0xff;
                if (hit != o && (M32(P + 0x24) & 0xf00000) == 0x100000)
                    M16(0x237ff06 + K) = (uint16_t)(M16(0x237ff06 + K) +
                        MI16(0x534f88 + (M16(0x237f4ee + cell * 0xc + PL(hit)) >> 10) * 2));
            } else if (M8(0x239b377) == 4) {
                uint32_t foe = M8(0x237f4b3 + PL(o));
                if (M8(0x239992c + (int8_t)M8(0x2378c77) * 0x144 + foe) != 0xff && foe != o &&
                    (int32_t)o == MI32(0x2378c6c)) {
                    int32_t ax, az, cx, cz, d, r1, r2;
                    x >>= 2;
                    z >>= 2;
                    ax = MI16(P + 0x1e) >> 2;
                    az = MI16(P + 0x22) >> 2;
                    cx = (MI16(0x237f47c + PL(foe)) + MI16(0x237f47e + PL(foe))) >> 3;
                    cz = (MI16(0x237f480 + PL(foe)) + MI16(0x237f482 + PL(foe))) >> 3;
                    r1 = (int32_t)f401820((uint32_t)((cx - x) * (cx - x) + (cz - z) * (cz - z)));
                    r2 = (int32_t)f401820((uint32_t)((ax - x) * (ax - x) + (az - z) * (az - z)));
                    d = (r1 - r2) >> 7;
                    if (type != 0x2b && type != 0x2c) {
                        if (d > 0) {
                            if (d > 0x20) f42bc60(0x9d, 0x519328, 8, 1);
                            else if (d > 0xc) f42bc60(0x95, 0x519314, 8, 1);
                        } else if (d < -0x18) {
                            f42bc60(0x8d, 0x519300, 8, 1);
                        } else if (d < -8) {
                            f42bc60(0x84, 0x5192ec, 9, 1);
                        }
                    }
                }
            }
        }
    } else {
        computer = M8(0x2399882 + (int8_t)M8(0x2378c77) * 0x144 + o) != 0;   /* read again, as the original */
        if (computer) {
            int32_t bx = MI16(0x237ff18 + K), py = MI16(0x237f47a + t * 0x160c), bz = MI16(0x237ff1a + K);
            int32_t ax = MI16(P + 0x18), ay = MI16(P + 0x1a), az = MI16(P + 0x1c);
            int32_t dy = ay - py, a, b, d, r1, r2;
            a = (int32_t)f4a02d0((bx - x) >> 6, (bz - z) >> 6) - 0xc00;
            b = (int32_t)f4a02d0((ax - x) >> 6, (az - z) >> 6) - 0xc00;
            M16(0x237ff06 + K) = (uint16_t)((uint32_t)(int32_t)(int8_t)turn_towards(a, b) << 8);
            r1 = (int32_t)f401820((uint32_t)((bx - x) * (bx - x) + (bz - z) * (bz - z)));
            r2 = (int32_t)f401820((uint32_t)((ax - x) * (ax - x) + (az - z) * (az - z)));
            d = r1 - r2;
            if (d <= 0 && dy > 0)
                d -= dy * 2;
            else
                d += dy * 2;
            d >>= 7;
            if (d > 0x7f) d = 0x7f;
            if (d < -0x80) d = -0x80;
            M16(0x237ff06 + K) &= 0xff00;
            M16(0x237ff06 + K) |= (uint16_t)(d & 0xff);
        } else {
            uint32_t n = M8(0x237ff1c + K);
            M8(0x237ff1c + K) = (uint8_t)(n + 1);
            if ((MI16(P) == 0xe || MI16(P) == 0x11) && (MI16(P + 0x12) >= 0 || n == 0)) {
                M8(0x237ff1c + K) = 0;
                return;
            }
            {
                int32_t u1 = MI16(0x237ff18 + K) * (int32_t)n, u2 = MI16(0x237ff1a + K) * (int32_t)n;
                M16(0x237ff18 + K) = (uint16_t)((u1 + MI16(P + 0x18)) / (int32_t)(n + 1));
                M16(0x237ff1a + K) = (uint16_t)((u2 + MI16(P + 0x1c)) / (int32_t)(n + 1));
            }
            if ((int32_t)o == MI32(0x2378c6c) && type != 0x2b && type != 0x2c)
                f42bc60(0x84, 0x5192ec, 9, 1);
        }
    }
}

/* 0x426630  Ghidra FUN_00426630  reference: functions/0x426630.c */
void f426630(int32_t param_1, uint8_t param_2) {
    uint32_t K = PL(param_1) + (uint32_t)param_2 * 0x24;   /* cannon record of the slot */
    uint32_t t, type, i;
    int32_t tx, ty, tz, angle, speed;

    t = M16(0x237ff14 + K) >> 14;          /* player aimed at */
    type = M16(0x237ff02 + K) >> 10;
    M16(0x237ff10 + K) = M16(0x237ff0e + K);
    M8(0x237ff0d + K) = M8(0x237ff0c + K);
    M16(0x237ff16 + K) = M16(0x237ff14 + K);
    if (M8(0x2378c82) == 0) {
        i = (M32(0x2378c54) >> 5) & 0xff;
        M16(0x237ff1e + K) = (uint16_t)(M32(0x2384c60 + i * 8) + M32(0x2399868));
        M16(0x237ff20 + K) = (uint16_t)(M32(0x2384c64 + i * 8) + M32(0x239986c));
    } else {
        M16(0x237ff1e + K) = 0;
        M16(0x237ff20 + K) = 0;
    }
    tx = (int16_t)f41efb0(param_1, param_2, 0x4fe288);
    tz = (int16_t)f41efb0(param_1, param_2, 0x4fe280);
    speed = ((M16(0x237ff0e + K) >> 10) + 5) * 0xb;
    angle = (((int32_t)(M16(0x237ff0e + K) & 0x3ff) * -0x5b) / 16
             + M8(0x237f486 + PL(param_1)) * 0x400) & 0xfff;
    ty = (int16_t)f41efb0(param_1, param_2, 0x4fe284);
    f406e60((int32_t)type, M8(0x237ff0c + K), tx, ty, tz, (uint32_t)angle, (uint32_t)speed);

    {
        int homing = ((M32(0x23b4358) >> 28) & 4) == 4;
        int32_t bx, bz, ax, az, py, dy, a, b, w1, w2, turn, d, r1, r2;

        if (homing) {
            tx >>= 7;
            tz >>= 7;
            bx = MI16(0x237ff18 + K) >> 7;
            py = MI16(0x237f47a + t * 0x160c);
            bz = MI16(0x237ff1a + K) >> 7;
            ax = MI16(0x23b434c) >> 7;
            dy = MI16(0x23b434e) - py;
            az = MI16(0x23b4350) >> 7;
            a = (int32_t)f4a02d0((bx - tx) >> 2, (bz - tz) >> 2) - 0xc00;
            b = (int32_t)f4a02d0((ax - tx) >> 2, (az - tz) >> 2) - 0xc00;
        } else {
            uint32_t u;
            tx >>= 2;
            tz >>= 2;
            py = MI16(0x237f47a + t * 0x160c);
            ax = MI16(0x23b4352) >> 2;
            dy = MI16(0x23b4354) - py;
            az = MI16(0x23b4356) >> 2;
            u = M8(0x237ff14 + K);
            if ((M16(0x237ff14 + K) & 0x100) == 0) {
                bx = (int16_t)f41efb0((int32_t)t, u, 0x4fe288) >> 2;
                bz = (int16_t)f41efb0((int32_t)t, u, 0x4fe280) >> 2;
            } else {
                bx = f41f420((int32_t)t, u, 0x4fe288) >> 2;
                bz = f41f420((int32_t)t, u, 0x4fe280) >> 2;
            }
            a = (int32_t)f4a02d0((bx - tx) >> 6, (bz - tz) >> 6) - 0xc00;
            b = (int32_t)f4a02d0((ax - tx) >> 6, (az - tz) >> 6) - 0xc00;
        }
        /* the shorter way round between the two headings */
        w1 = (a + 0x1000) % 0x1000;
        w2 = (b + 0x1000) % 0x1000;
        if (abs(a - b) < abs(w1 - w2))
            turn = (a - b) >> 2;
        else
            turn = (w1 - w2) >> 2;
        if (turn > 0x7f) turn = 0x7f;
        if (turn < -0x7f) turn = -0x7f;
        M16(0x237ff06 + K) = (uint16_t)((uint32_t)(int32_t)(int8_t)turn << 8);

        r1 = (int32_t)f401820((uint32_t)((bx - tx) * (bx - tx) + (bz - tz) * (bz - tz)));
        r2 = (int32_t)f401820((uint32_t)((ax - tx) * (ax - tx) + (az - tz) * (az - tz)));
        if (homing) {
            d = r1 - r2;
            if (d < 1 && dy > 0)
                d -= dy >> 6;
            else
                d += dy >> 6;
            if (d > 0x7f) d = 0x7f;
            if (d < -0x80) d = -0x80;
        } else {
            d = (r1 - r2) >> 5;
            if (d < 1) {
                if (dy > 0) d += dy >> 8;
            } else if (dy > -0x40) {
                d += dy >> 7;
            }
            if (d > 0x7f) d = 0x7f;
            if (d < -0x7f) d = -0x7f;
        }
        M16(0x237ff06 + K) &= 0xff00;
        M16(0x237ff06 + K) |= (uint16_t)(d & 0xff);
    }
    f422960(param_1, param_2);
}

/* 0x426fa0  Ghidra FUN_00426fa0  reference: functions/0x426fa0.c
   steinmetz_auto_repair: picks one damaged building of a castle and orders its repair. */
uint32_t f406af0(uint32_t owner, uint32_t cell, uint32_t points);

/* cost word (0x534f88 table) of the weapon found through the cell grid 0x2380404 and type word 0x237ff02 */
static int16_t grid_cost(uint32_t P, uint32_t a, uint32_t b) {
    uint32_t g = M8(0x2380404u + P + a + b * 0x18u);
    uint16_t w2 = M16(0x237ff02u + P + g * 0x24u);
    return (int16_t)M16(0x534f88u + (uint32_t)(w2 >> 10) * 2u);
}

void f426fa0(int32_t param_1) {
    uint32_t P = PL(param_1);
    uint32_t G = M8(0x2378c77u);
    int8_t cVar1 = (int8_t)M8(0x237f440u + P);
    int32_t iVar10 = (int32_t)M32(0x237f420u + P) + (int32_t)M32(0x237f428u + P)
                     + (int32_t)(int8_t)M8(0x237f441u + P) * -100;
    int32_t iVar4;
    uint8_t bStack_28;
    uint8_t bStack_15 = 0xff;
    int16_t sStack_2a;
    int16_t sStack_26 = 0;
    int16_t sStack_1e = 0;
    int8_t cStack_16;
    int8_t cStack_8;

    if ((((int8_t)M8(0x2378c75u) != 5 || (int8_t)M8(0x2378c76u) >= 9) && iVar10 > 0)
        && (iVar4 = (int32_t)f4210e0(param_1, 0x14, 0), iVar4 != 0)
        && (int32_t)(M32(0x2378c54u) >> 4) <= (int32_t)M8(0x239997eu + G * 0x144u) * 0x3c
        && ((int8_t)M8(0x2378c74u) != 1 || M8(0x2399977u + G * 0x144u) != 0)) {

        for (bStack_28 = (uint8_t)M8(0x237f48cu + P); bStack_28 != 0xff;
             bStack_28 = (uint8_t)M8(0x237f4edu + P + (uint32_t)bStack_28 * 0xcu)) {
            uint32_t rec = P + (uint32_t)bStack_28 * 0xcu;
            uint8_t bVar3 = (uint8_t)(M16(0x237f4eeu + rec) >> 10);
            uint8_t bVar7;
            uint32_t uVar5;
            uint8_t uVar8;

            if (bVar3 == 0x10) {
                continue;
            }
            bVar7 = (uint8_t)(100 - (int8_t)((M8(0x237f4f2u + rec) * 100u) / M8(0x53516cu + bVar3)));
            uVar5 = M32(0x237f434u + P + ((uint32_t)bVar3 >> 4) * 4u) >> ((bVar3 & 0xfu) << 1);
            if ((int8_t)(M16(0x237f4f0u + rec) >> 14) == 0
                && (uint8_t)(100u - (uint32_t)(uint8_t)cVar1) <= bVar7
                && bVar3 < 0x22 && (uVar5 & 3u) != 0) {
                uVar8 = (uint8_t)((M16(0x237f4eeu + rec) & 0x3e0u) >> 5);
                uint32_t b = M16(0x237f4eeu + rec) & 0x1fu;
                if (bVar3 < 0x1e) {
                    sStack_2a = (int16_t)(((int32_t)(int16_t)M16(0x534f88u + (uint32_t)bVar3 * 2u) * 0x4b
                                           * (int32_t)bVar7) / 10000);
                } else {
                    sStack_2a = (int16_t)(((int32_t)grid_cost(P, uVar8, b) * 0x4b * (int32_t)bVar7) / 10000);
                }
                if (sStack_2a > 0) {
                    int16_t sVar9 = (int16_t)(sStack_2a >> 1);
                    if (M8(0x2380404u + P + b * 0x18u + uVar8) < 0xd) {
                        sVar9 = (int16_t)(sVar9 + 0x3c);
                    }
                    sVar9 = (int16_t)(sVar9 * (int16_t)(uVar5 & 3u));
                    iVar4 = (int32_t)f4210e0(param_1, bVar3, 1);
                    if (iVar4 > 1) {
                        sVar9 = (int16_t)(sVar9 / 2);
                    }
                    if (sStack_26 < sVar9) {
                        sStack_1e = sStack_2a;
                        bStack_15 = bStack_28;
                        sStack_26 = sVar9;
                    }
                }
            }
        }

        if (bStack_15 != 0xff) {
            uint32_t rec = P + (uint32_t)bStack_15 * 0xcu;
            uint8_t bVar3;
            int32_t full;
            int32_t iVar;
            int32_t cost;

            if (iVar10 < sStack_1e) {
                sStack_1e = (int16_t)iVar10;
            }
            bVar3 = (uint8_t)(M16(0x237f4eeu + rec) >> 10);
            full = (int32_t)M8(0x53516cu + bVar3);
            if (bVar3 < 0x1e) {
                cost = (int32_t)(int16_t)M16(0x534f88u + (uint32_t)bVar3 * 2u);
            } else {
                uint32_t a = (uint32_t)((M16(0x237f4eeu + rec) & 0x3e0u) >> 5);
                uint32_t b = M16(0x237f4eeu + rec) & 0x1fu;
                cost = (int32_t)grid_cost(P, a, b);
            }
            cStack_16 = (int8_t)(((int32_t)sStack_1e * full * 100) / (cost * 0x4b));

            /* the cost lookup above uses the same index as the loop; the division is signed as in the original */
            iVar = (int32_t)M8(0x53516cu + bVar3) - (int32_t)M8(0x237f4f2u + rec);
            cStack_8 = (int8_t)iVar;
            if (iVar <= (int32_t)(uint8_t)cStack_16 + 1) {
                cStack_16 = cStack_8;
            }
            if (cStack_16 != 0) {
                uint32_t uVar2 = M32(0x237f420u + P);
                M32(0x237f420u + P) = (uint32_t)((int32_t)M32(0x237f420u + P) - (int32_t)sStack_1e);
                if (f406af0((uint32_t)param_1, bStack_15, (uint32_t)(int32_t)cStack_16) != 0) {
                    /* ORIGINAL BUG (kept, docs/original-bugs.md): on refusal the gold value of the paying player is
                       written into the local player's gold (dword 0x2378c6c), whoever paid. */
                    M32(0x237f420u + PL(M32(0x2378c6cu))) = uVar2;
                }
            }
        }
    }
}
