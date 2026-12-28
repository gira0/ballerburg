/* P9.05: C skeleton. Write the bodies; keep the signatures unless the explanation says otherwise.
   Reference: extracted_out/decomp/functions/<address>.c (Ghidra). Original bugs keep their
   code and carry an ORIGINAL BUG comment (docs/original-bugs.md). */
#include "arena.h"
#include "protos.h"

/* External game functions (other modules) used by these bodies: prototypes from the Ghidra signatures. */
uint32_t f411ef0(void);
int8_t f4210e0(int32_t param_1, uint32_t param_2, int32_t param_3);
int8_t f4212d0(int32_t param_1, uint32_t param_2); /* 0x4212d0, other module */
int32_t f4220b0(int32_t param_1); /* 0x4220b0, other module */
int16_t f41f420(int32_t param_1, uint32_t param_2, uint32_t param_3);
uint32_t f4a02d0(int32_t param_1, int32_t param_2);
uint32_t f449a90(uint32_t param_1, uint32_t param_2);
void f4d2b68(uint32_t param_1);
/* Library and Win32 calls (not in the arena; the module build stubs them) */
void f4d2e72(uint32_t param_1);
uint32_t f4b7f5b(uint32_t param_1);
void f499d30(void);
void f49a1f0(void);
void f4d394b(void);
uint32_t SetCursor(uint32_t param_1);
void ReleaseCapture(void);
void f417770(int32_t param_1); /* 0x417770, other module */
void f4126a0(void); /* 0x4126a0, other module */
void f412630(void); /* 0x412630, other module */
uint32_t f401820(uint32_t param_1); /* 0x401820: Ghidra gives void, but the caller uses the result */
void f465930(int32_t param_1, int32_t param_2, uint32_t param_3); /* 0x465930, other module */
void f42ef00(uint32_t self, uint32_t allocator);   /* deque of bytes: construct (P9.06) */
int32_t GetSystemMetrics(int32_t i);
uint32_t GetSysColor(int32_t i);
void SetSysColors(int32_t n, uint32_t elems, uint32_t colors);
void MoveWindow(uint32_t hwnd, int32_t x, int32_t y, uint32_t w, uint32_t h, int32_t repaint);
uint32_t LoadCursorA(uint32_t inst, uint32_t name);
int32_t GetVersionExA(uint32_t info);
int32_t GetKeyboardState(uint32_t buf);
int32_t SetKeyboardState(uint32_t buf);
void keybd_event(uint32_t vk, uint32_t scan, uint32_t flags, uint32_t extra);
uint32_t f4d476e(uint32_t a, uint32_t b, uint32_t c, uint32_t d);
uint32_t f4d3f6c(uint32_t a, uint32_t b, uint32_t c, uint32_t d, uint32_t e, uint32_t f, uint32_t g, uint32_t h, uint32_t i, uint32_t j, uint32_t k);
uint32_t PeekMessageA(uint32_t lpMsg, uint32_t hwnd, uint32_t min, uint32_t max, uint32_t remove);
uint32_t DispatchMessageA(uint32_t lpMsg);
void f4b8eaa(uint32_t a, uint32_t b);
uint32_t SystemParametersInfoA(uint32_t action, uint32_t param, uint32_t pv, uint32_t win);
void mouse_event(uint32_t flags, uint32_t dx, uint32_t dy, uint32_t data, uint32_t extra);
void f4d35c3(void);
uint32_t CreateBrushIndirect(uint32_t param_1);
uint32_t DeleteObject(uint32_t param_1);
void CWnd_dtor(uint32_t param_1); /* MFC CWnd destructor (address to confirm) */
/* C library formatter (sprintf-like, 0x4b8b92), not in the arena */
uint32_t f4b8b92(uint32_t param_1, uint32_t param_2, uint8_t param_3);
/* Byte, word and signed views of the arena (the Ghidra types are undefined1/2). */
#define I8(a)  (*(int8_t *)(arena + (a)))
#define I16(a) (*(int16_t *)(arena + (a)))
#define U16(a) M16(a)
#define L8(k)  M32(0x02398720u + 4u * (uint32_t)(k))
#define L8S(k) MI32(0x02398720u + 4u * (uint32_t)(k))

/* 0x4275e0  Ghidra FUN_004275e0  reference: functions/0x4275e0.c */
void f4275e0(int32_t param_1) {
    /* chooses the target (aim) of player param_1 for the current turn: bomb or shot route, then the
       nearest opponent, then marks the opponents in range and calls 0x427e80 for each. Ghidra: FUN_004275e0.
       Ghidra's auStack_4c and auStack_3c are one array here (aS[0..15]). */
    uint32_t aS[17];
    uint32_t base = (uint32_t)param_1 * 0x160cu;
    uint32_t k;
    int32_t local_80, local_70, local_8, iVar2, iVar3, iVar5;
    uint32_t local_94, local_90, local_84, local_58, uVar4, uVar6, uVar7;
    int32_t local_8c;
    uint8_t bVar1;
    if (M8(0x0239b377u) == 10) {
        return;
    }
    M8(0x0237f4b3u + base) = (uint8_t)param_1;
    if (M8(0x0239b377u) == 4 || M8(0x0239b377u) == 6) {
        k = M8(0x023a3838u);
        if (k == 0xff) {
            return;
        }
        local_94 = (((uint32_t)M8(0x0237f486u + base) * 0x400u) -
                    (uint32_t)((int32_t)(((U16(0x0237ff12u + k * 0x24u + base) & 0x3ffu) * 0x5bu) >> 4))) & 0xfffu;
        local_80 = (int32_t)I8(0x0237f478u + base) * 0x400;
        local_70 = (int32_t)I8(0x0237f479u + base) * -0x400;
        uVar6 = U16(0x0237ff02u + k * 0x24u + base) & 0x1fu;
        uVar7 = (U16(0x0237ff02u + k * 0x24u + base) >> 5) & 0x1fu;
        if (M8(0x02380104u + uVar7 + base + uVar6 * 0x18u) < 0xfe) {
            local_8 = ((int32_t)I8(0x00536480u +
                        (U16(0x0237f4eeu + (uint32_t)M8(0x02380104u + uVar7 + base + uVar6 * 0x18u) * 0xcu + base) >> 10)))
                      << 7;
        } else {
            local_8 = 0;
        }
        switch (M8(0x0237f486u + base)) {
        case 0:
            local_80 = local_80 + (int32_t)(uVar6 * 0x100u) + local_8;
            local_70 = local_70 - (int32_t)(uVar7 * 0x100u + (uint32_t)local_8);
            break;
        case 1:
            local_80 = local_80 - (int32_t)(uVar7 * 0x100u + (uint32_t)local_8);
            local_70 = local_70 - (int32_t)(uVar6 * 0x100u + (uint32_t)local_8);
            break;
        case 2:
            local_80 = local_80 - (int32_t)(uVar6 * 0x100u + (uint32_t)local_8);
            local_70 = local_70 + (int32_t)(uVar7 * 0x100u) + local_8;
            break;
        case 3:
            local_80 = local_80 + (int32_t)(uVar7 * 0x100u) + local_8;
            local_70 = local_70 + (int32_t)(uVar6 * 0x100u) + local_8;
            break;
        default:
            break;
        }
    } else {
        local_94 = M32(0x02378c64u);
        local_80 = (((int32_t)I16(0x0237f47cu + (uint32_t)param_1 * 0x160cu) +
                     (int32_t)I16(0x0237f47eu + (uint32_t)param_1 * 0x160cu)) >> 1);
        local_70 = (((int32_t)I16(0x0237f480u + (uint32_t)param_1 * 0x160cu) +
                     (int32_t)I16(0x0237f482u + (uint32_t)param_1 * 0x160cu)) >> 1);
    }
    for (local_8c = 0; local_8c < 4; local_8c++) {
        aS[local_8c * 4] = 0;
        if (local_8c != param_1 && I8(0x0239992cu + (uint32_t)local_8c + M8(0x02378c77u) * 0x144u) != -1) {
            iVar2 = (((int32_t)I16(0x0237f47cu + (uint32_t)local_8c * 0x160cu) +
                      (int32_t)I16(0x0237f47eu + (uint32_t)local_8c * 0x160cu)) >> 1) - local_80;
            iVar5 = (((int32_t)I16(0x0237f480u + (uint32_t)local_8c * 0x160cu) +
                      (int32_t)I16(0x0237f482u + (uint32_t)local_8c * 0x160cu)) >> 1) - local_70;
            iVar3 = (int32_t)f4a02d0(iVar2, iVar5);
            aS[local_8c * 4 + 1] = ((uint32_t)iVar3 + 0x400u) & 0xfffu;
            iVar2 = iVar2 >> 2;
            iVar5 = iVar5 >> 2;
            iVar2 = iVar2 * iVar2 + -0x500 + iVar5 * iVar5;
            if (iVar2 > -1) {
                uVar4 = f401820((uint32_t)iVar2);
                uVar6 = f4a02d0((int32_t)uVar4, 0x500);
                aS[local_8c * 4 + 2] = uVar6;
                if ((int32_t)aS[local_8c * 4 + 2] > 0x7ff) {
                    aS[local_8c * 4 + 2] = 0x1000u - aS[local_8c * 4 + 2];
                }
                {
                    int32_t d = (int32_t)(aS[local_8c * 4 + 1] - local_94);
                    local_58 = (uint32_t)(d < 0 ? -d : d);
                }
                if ((int32_t)local_58 > 0x7ff) {
                    local_58 = 0x1000u - local_58;
                }
                if ((int32_t)local_58 <= (int32_t)aS[local_8c * 4 + 2]) {
                    aS[local_8c * 4] = 1;
                    aS[local_8c * 4 + 4] = local_58;
                }
            }
        }
    }
    local_90 = 0x1000;
    if (M8(0x0239b377u) == 4 || M8(0x0239b377u) == 6) {
        k = M8(0x023a3838u);
        if (I16(0x0237ff18u + k * 0x24u + base) != 0x7fff || I16(0x0237ff1au + k * 0x24u + base) != 0x7fff) {
            local_84 = 0xffffffffu;
            for (local_8c = 0; local_8c < 4; local_8c++) {
                if (local_8c != param_1) {
                    iVar3 = (((int32_t)I16(0x0237f47cu + (uint32_t)local_8c * 0x160cu) +
                              (int32_t)I16(0x0237f47eu + (uint32_t)local_8c * 0x160cu)) >> 1) -
                            ((int32_t)I16(0x0237ff18u + k * 0x24u + base) >> 2);
                    iVar2 = (((int32_t)I16(0x0237f480u + (uint32_t)local_8c * 0x160cu) +
                              (int32_t)I16(0x0237f482u + (uint32_t)local_8c * 0x160cu)) >> 1) -
                            ((int32_t)I16(0x0237ff1au + k * 0x24u + base) >> 2);
                    uVar6 = (uint32_t)(iVar3 * iVar3 + iVar2 * iVar2);
                    if (uVar6 < local_84) {
                        M8(0x0237f4b3u + base) = (uint8_t)local_8c;
                        local_84 = uVar6;
                    }
                }
            }
        }
        if (aS[M8(0x0237f4b3u + base) * 4u] == 0) {
            M8(0x0237f4b3u + base) = (uint8_t)param_1;
            for (local_8c = 0; local_8c < 4; local_8c++) {
                if (aS[local_8c * 4] != 0 && (int32_t)aS[local_8c * 4 + 4] < (int32_t)local_90) {
                    M8(0x0237f4b3u + base) = (uint8_t)local_8c;
                    local_90 = aS[local_8c * 4 + 4];
                }
            }
        }
    } else {
        for (local_8c = 0; local_8c < 4; local_8c++) {
            if (aS[local_8c * 4] != 0 && (int32_t)aS[local_8c * 4 + 4] < (int32_t)local_90) {
                M8(0x0237f4b3u + base) = (uint8_t)local_8c;
                local_90 = aS[local_8c * 4 + 4];
            }
        }
    }
    uVar6 = M8(0x0237f4b3u + base);
    if (I8(0x0237f499u + base) == -1) {
        bVar1 = M8(0x0237f48cu + uVar6 * 0x160cu);
        while ((uint32_t)bVar1 != 0xff) {
            local_58 = bVar1;
            f427e80(param_1, (int32_t)uVar6, local_58);
            bVar1 = M8(0x0237f4edu + local_58 * 0xcu + uVar6 * 0x160cu);
        }
    } else {
        uVar7 = M8(0x0237f499u + base);
        if (uVar7 == 0xff) {
            M8(0x0237f499u + base) = M8(0x0237f48cu + uVar6 * 0x160cu);
        } else {
            f427e80(param_1, (int32_t)uVar6, uVar7);
            M8(0x0237f499u + base) = M8(0x0237f4edu + uVar7 * 0xcu + uVar6 * 0x160cu);
        }
    }
    M8(0x02378fc0u) = M8(0x0239988au + uVar6 + M8(0x02378c77u) * 0x144u);
}

/* 0x427e80  Ghidra FUN_00427e80  reference: functions/0x427e80.c */
void f427e80(int32_t param_1, int32_t param_2, uint32_t param_3) {
    /* line-of-fire test for slot record param_3 of map param_2 (shot kind, sightline in the cell grid
       0x2380104); writes 1 (free) or 0 (blocked) to 0x2398720[param_3]. Ghidra: FUN_00427e80.
       0x2398720 entries are dwords (the 0x400-dword block). */
    uint8_t bVar4 = 0;
    uint32_t rec = 0x0237f4eeu + (uint32_t)param_3 * 0xcu + (uint32_t)param_2 * 0x160cu;
    uint8_t bVar10 = (uint8_t)(U16(rec) >> 10);
    if (bVar10 < 0x23) {
        uint8_t bVar1 = M8(0x00536480u + (U16(rec) >> 10));
        if (bVar10 > 0xf && bVar1 < 4) {
            uint8_t sh = (uint8_t)(param_2 << 2) & 0x1f;
            uint8_t bVar2 = (uint8_t)((((uint32_t)U16(0x0237f484u + (uint32_t)param_1 * 0x160cu) >> sh) & 0xf) +
                                      (uint8_t)(M8(0x0237f486u + (uint32_t)param_2 * 0x160cu) * -2));
            uint8_t bVar3 = (uint8_t)U16(rec);
            int32_t cVar5 = (int32_t)(int8_t)((U16(rec) & 0x3e0) >> 5);
            int32_t b11;
            for (b11 = 0; b11 < bVar1; b11++) {
                int32_t l13;
                for (l13 = 0; l13 < bVar1; l13++) {
                    bVar4 = 0;
                    int32_t ce;
                    for (ce = ((int32_t)(bVar3 & 0x1f) - 4) + b11; ce <= (int32_t)(bVar3 & 0x1f) + 4 + b11; ce++) {
                        int32_t c10;
                        for (c10 = cVar5 - 4 + l13; c10 <= cVar5 + 4 + l13; c10++) {
                            int32_t iv9 = ce - (int32_t)(bVar3 & 0x1f);
                            uint8_t bVar6 = (uint8_t)(iv9 < 0 ? -iv9 : iv9);
                            iv9 = c10 - cVar5;
                            uint8_t bVar7 = (uint8_t)(iv9 < 0 ? -iv9 : iv9);
                            uint8_t bStack_7 = bVar6;
                            if ((int32_t)bVar6 < (int32_t)(int8_t)bVar7) {
                                bStack_7 = bVar7;
                            }
                            uint8_t bStack_12;
                            if (ce < 0 || ce > 0x1f || c10 < 0 || c10 > 0x17) {
                                bStack_12 = 0xff;
                            } else {
                                bStack_12 = M8(0x02380104u + (uint32_t)(c10 + ce * 0x18) + (uint32_t)param_2 * 0x160cu);
                            }
                            if (bStack_12 != (uint8_t)param_3 && bStack_12 < 0xfe &&
                                ce > -1 && ce < 0x20 && c10 > -1 && c10 < 0x18) {
                                uint8_t bVar8 = (uint8_t)(U16(0x0237f4eeu + (uint32_t)bStack_12 * 0xcu + (uint32_t)param_2 * 0x160cu) >> 10);
                                uint8_t bStack_f = 0;
                                if (bVar8 < 6) {
                                    bStack_f = 2;
                                } else if (bVar8 < 0xd) {
                                    bStack_f = 3;
                                } else if (bVar8 < 0xf) {
                                    bStack_f = 4;
                                }
                                if (bStack_7 <= bStack_f) {
                                    switch (bVar2 & 7) {
                                    case 0:
                                        if (c10 < cVar5 && bVar6 == 0) bVar4 = 1;
                                        break;
                                    case 1:
                                        if (c10 < cVar5 && (int32_t)(bVar3 & 0x1f) < ce && bVar6 == bVar7) bVar4 = 1;
                                        break;
                                    case 2:
                                        if ((int32_t)(bVar3 & 0x1f) < ce && bVar7 == 0) bVar4 = 1;
                                        break;
                                    case 3:
                                        if (cVar5 < c10 && (int32_t)(bVar3 & 0x1f) < ce && bVar6 == bVar7) bVar4 = 1;
                                        break;
                                    case 4:
                                        if (cVar5 < c10 && bVar6 == 0) bVar4 = 1;
                                        break;
                                    case 5:
                                        if (cVar5 < c10 && ce < (int32_t)(bVar3 & 0x1f) && bVar6 == bVar7) bVar4 = 1;
                                        break;
                                    case 6:
                                        if (ce < (int32_t)(bVar3 & 0x1f) && bVar7 == 0) bVar4 = 1;
                                        break;
                                    case 7:
                                        if (c10 < cVar5 && ce < (int32_t)(bVar3 & 0x1f) && bVar6 == bVar7) bVar4 = 1;
                                        break;
                                    }
                                }
                            }
                        }
                    }
                }
                if (!bVar4) {
                    break;
                }
            }
        }
        if (bVar4) {
            M32(0x02398720u + param_3 * 4u) = 0;
        } else {
            M32(0x02398720u + param_3 * 4u) = 1;
        }
    }
}

/* 0x4283b0  Ghidra FUN_004283b0  reference: functions/0x4283b0.c */
void f4283b0(void) {
    /* AI scores of the four players: fills the 0x2398720 block (per player 0x0e dwords at 0x2398720+4*(p*0xe))
       and sorts the players into 0x534e94. Ghidra: FUN_004283b0. local_8 = L8(k). */
    int32_t l60[18];
    int32_t l4[4];
    int32_t l18[4];
    int32_t a94[9];
    int32_t p, q;
    int32_t local_64;
    l60[0] = 100; l60[1] = 100; l60[2] = 100; l60[3] = 100;
    l4[0] = 0; l4[1] = 0; l4[2] = 0; l4[3] = 0;
    l18[0] = 0; l18[1] = 0; l18[2] = 0; l18[3] = 0;
    for (p = 0; p < 4; p++) {
        for (q = 0; q < 0x100; q++) {
            M32(0x02398720u + 4u * (uint32_t)(p * 0x100 + q)) = 0;
        }
    }
    for (p = 0; p < 4; p++) {
        for (q = 0; q < 0xe; q++) {
            M32(0x02398810u + 4u * (uint32_t)q + 0x38u * (uint32_t)p) = 0;
            l60[q + 4] = 0;
        }
        l60[0xf] = 100000;
        a94[p * 2] = p;
        a94[p * 2 + 1] = -1;
        M8(0x00534e94u + (uint32_t)p) = 0xff;
        M32(0x02398800u + 4u * (uint32_t)p) = 0;
    }
    for (p = 0; p < 4; p++) {
        int32_t lpen = 0;
        int32_t lown = 0;
        f417770(p);
        for (q = 0; q < 4; q++) {
            if (I8(0x0239992cu + (uint32_t)q) != -1) {
                if (M8(0x02380a1cu + (uint32_t)q * 0x160cu) == M8(0x02380a1cu + (uint32_t)p * 0x160cu)) {
                    l4[p] = l4[p] + 1;
                    if (M8(0x02399880u + (uint32_t)q + 2) == 0) {
                        lown = lown + 5;
                    } else {
                        lown = lown + (int32_t)M8(0x02399880u + (uint32_t)q + 2);
                    }
                } else {
                    l18[p] = l18[p] + 1;
                    if (M8(0x02399880u + (uint32_t)q + 2) == 0) {
                        lpen = lpen + 5;
                    } else {
                        lpen = lpen + (int32_t)M8(0x02399880u + (uint32_t)q + 2);
                    }
                }
                L8(q + 0x38) = 1;
            }
        }
        if (l18[p] == 0) {
            l18[p] = 1;
            lpen = 5;
        }
        if (l4[p] == 0) {
            l4[p] = 1;
            lown = 5;
        }
        l60[p] = (lpen / l18[p] - lown / l4[p]) * 10 + l60[p];
        if (M8(0x02380a1du + (uint32_t)p * 0x160cu) == 1) {
            a94[8] = (int32_t)M32(0x02380a08u + (uint32_t)p * 0x160cu);
            if (I8(0x02378c75u) == 7 || I8(0x02378c75u) == 8) {
                if (M8(0x02378ca2u) == 0) {
                    local_64 = 10;
                } else if (M8(0x02378ca2u) == 1) {
                    local_64 = 0xf;
                } else if (M8(0x02378ca2u) == 2) {
                    local_64 = 0x2d;
                } else {
                    local_64 = 0x3c;
                }
            } else {
                local_64 = 0x2d;
            }
            if (a94[8] < local_64 * 0x3c) {
                l60[p] = ((local_64 * 0x3c - a94[8]) * 0x32) / (local_64 * 0x3c) + l60[p];
            }
        }
        q = (int32_t)M8(0x02378c81u) - 1;
        while (0 < q && U16(0x023807c4u + (uint32_t)q * 2u + (uint32_t)p * 0x160cu) == 0) {
            q = q - 1;
        }
        L8(p + 0x34) = U16(0x023807c4u + (uint32_t)q * 2u + (uint32_t)p * 0x160cu);
    }
    for (p = 0; p < 4; p++) {
        uint32_t c81 = M8(0x02378c81u);
        L8(p) = U16(0x023809eau + (uint32_t)p * 0x160cu);
        L8(p + 4) = U16(0x023809ecu + (uint32_t)p * 0x160cu);
        L8(p + 0xc) = M32(0x023809f0u + (uint32_t)p * 0x160cu);
        L8(p + 0x10) = M32(0x02380a04u + (uint32_t)p * 0x160cu);
        L8(p + 0x14) = M32(0x0237f420u + (uint32_t)p * 0x160cu);
        L8(p + 0x18) = (uint32_t)U16(0x02380828u + c81 * 2u + (uint32_t)p * 0x160cu) * 10u +
                       (uint32_t)M8(0x02380954u + c81 + (uint32_t)p * 0x160cu) * 100u;
        L8(p + 0x1c) = M32(0x023809f8u + (uint32_t)p * 0x160cu);
        L8(p + 0x20) = (uint32_t)M8(0x02380985u + c81 + (uint32_t)p * 0x160cu) * 100u;
        L8(p + 0x24) = (uint32_t)U16(0x0238088au + c81 * 2u + (uint32_t)p * 0x160cu) * 10u;
        L8(p + 0x28) = (uint32_t)(int32_t)(int16_t)I16(0x0237f4a8u + (uint32_t)p * 0x160cu);
        L8(p + 0x2c) = U16(0x023809eeu + (uint32_t)p * 0x160cu);
        L8(p + 0x30) = M32(0x02380a08u + (uint32_t)p * 0x160cu);
        if (L8S(p) < 10) {
            L8(p + 8) = 0xffffffffu;
        } else {
            L8(p + 8) = (uint32_t)(L8S(p + 4) * 100 / L8S(p));
        }
        if (L8(p) != 0 && l60[4] < L8S(p)) {
            l60[4] = L8S(p);
        }
        if (L8(p) != 0 && l60[5] < (int32_t)U16(0x023809ecu + (uint32_t)p * 0x160cu)) {
            l60[5] = (int32_t)U16(0x023809ecu + (uint32_t)p * 0x160cu);
        }
        if (9 < L8S(p) && l60[6] < L8S(p + 8)) {
            l60[6] = L8S(p + 8);
        }
        if (L8(p + 0xc) != 0 && l60[7] < L8S(p + 0xc)) {
            l60[7] = L8S(p + 0xc);
        }
        if (L8(p + 0x10) != 0 && l60[8] < L8S(p + 0x10)) {
            l60[8] = L8S(p + 0x10);
        }
        if (L8(p + 0x14) != 0 && l60[9] < L8S(p + 0x14)) {
            l60[9] = L8S(p + 0x14);
        }
        if (-1 < L8S(p + 0x18) && l60[10] < L8S(p + 0x18)) {
            l60[10] = L8S(p + 0x18);
        }
        if (L8(p + 0x1c) != 0 && l60[0xb] < L8S(p + 0x1c)) {
            l60[0xb] = L8S(p + 0x1c);
        }
        if (L8(p + 0x20) != 0 && l60[0xc] < L8S(p + 0x20)) {
            l60[0xc] = L8S(p + 0x20);
        }
        if (L8(p + 0x24) != 0 && l60[0xd] < L8S(p + 0x24)) {
            l60[0xd] = L8S(p + 0x24);
        }
        if (l60[0xe] < L8S(p + 0x28)) {
            l60[0xe] = L8S(p + 0x28);
        }
        if (L8S(p + 0x2c) < l60[0xf]) {
            l60[0xf] = L8S(p + 0x2c);
        }
        if (l60[0x10] < L8S(p + 0x30)) {
            l60[0x10] = L8S(p + 0x30);
        }
    }
    for (p = 0; p < 4; p++) {
        if ((uint32_t)l60[0x10] <= L8(p + 0x30) + 2u) {
            L8(p + 0x30) = (uint32_t)l60[0x10];
        }
    }
    for (p = 0; p < 4; p++) {
        if (L8(p) == (uint32_t)l60[4] && l60[4] != 0) L8(p * 0xe + 0x3c) = 1;
        if (L8(p + 4) == (uint32_t)l60[5] && l60[5] != 0) L8(p * 0xe + 0x3d) = 1;
        if (L8(p + 8) == (uint32_t)l60[6] && l60[6] != 0) L8(p * 0xe + 0x3e) = 1;
        if (L8(p + 0xc) == (uint32_t)l60[7] && l60[7] != 0) L8(p * 0xe + 0x3f) = 1;
        if (L8(p + 0x10) == (uint32_t)l60[8] && l60[8] != 0) L8(p * 0xe + 0x40) = 1;
        if (L8(p + 0x14) == (uint32_t)l60[9] && l60[9] != 0) L8(p * 0xe + 0x41) = 1;
        if (L8(p + 0x18) == (uint32_t)l60[10] && l60[10] != 0) L8(p * 0xe + 0x42) = 1;
        if (L8(p + 0x1c) == (uint32_t)l60[0xb] && 0 < l60[0xb]) L8(p * 0xe + 0x43) = 1;
        if (L8(p + 0x20) == (uint32_t)l60[0xc] && 0 < l60[0xc]) L8(p * 0xe + 0x44) = 1;
        if (L8(p + 0x24) == (uint32_t)l60[0xd] && 0 < l60[0xd]) L8(p * 0xe + 0x45) = 1;
        if (L8(p + 0x28) == (uint32_t)l60[0xe] && l60[0xe] != 0) L8(p * 0xe + 0x46) = 1;
        if (L8(p + 0x2c) == (uint32_t)l60[0xf] && l60[0xf] != 100000) L8(p * 0xe + 0x47) = 1;
        if (L8(p + 0x30) == (uint32_t)l60[0x10] && l60[0x10] != 0) L8(p * 0xe + 0x48) = 1;
        for (q = 0; q < 0xd; q++) {
            l60[p] = (int32_t)L8(p * 0xe + q + 0x3c) * 5 + l60[p];
        }
        l60[p] = (l18[p] - l4[p]) * 0x19 + 0x32 + l60[p];
        L8(p + 0x34) = (uint32_t)(l60[p] * (int32_t)L8(p + 0x34)) / 100u;
        if (L8S(p + 0x34) < 0) {
            L8(p + 0x34) = 0;
        }
        a94[p * 2 + 1] = (int32_t)L8(p + 0x34);
    }
    for (p = 3; 0 < p; p--) {
        for (q = 0; q < p; q++) {
            if (a94[q * 2 + 1] < a94[q * 2 + 3]) {
                int32_t t = a94[q * 2 + 2];
                a94[q * 2 + 2] = a94[q * 2];
                a94[q * 2] = t;
                t = a94[q * 2 + 3];
                a94[q * 2 + 3] = a94[q * 2 + 1];
                a94[q * 2 + 1] = t;
            }
        }
    }
    for (p = 0; p < 4; p++) {
        M8(0x00534e94u + (uint32_t)p) = (uint8_t)a94[p * 2];
    }
    if (I8(0x02378c75u) < 5 || I8(0x02378c75u) == 8) {
        for (p = 1; p < 4; p++) {
            if (I8(0x00534e94u + (uint32_t)p) == (int32_t)M8(0x02399881u)) {
                for (q = p; 0 < q; q--) {
                    M8(0x00534e94u + (uint32_t)q) = M8(0x00534e93u + (uint32_t)q);
                }
                M8(0x00534e94u) = M8(0x02399881u);
            }
        }
    }
}

/* 0x4290b0  Ghidra FUN_004290b0  reference: functions/0x4290b0.c */
void f4290b0(void) {
    /* records and the best rows of the round for the player DAT_02399d40 (scores per category, medals,
       the row of each category). Ghidra: FUN_004290b0. The Ghidra stack packing (bStack_32, bStack_31 and
       the 0x0d-0x12 bytes) is kept in F[] so that 16-bit reads of the same bytes see the same values. */
    uint8_t F[32];
    uint8_t bVar1;
    int32_t local_18, local_1c, iVar3, local_33;
    uint32_t uVar2, uStack_10, local_12, s;
    uint8_t bStack_9;
    uint8_t local_a;
    int32_t idx;
    for (idx = 0; idx < 32; idx++) {
        F[idx] = 0;
    }
    F[0] = 0; F[2] = 1; F[3] = 0xf; F[4] = 2; F[5] = 0xf;
    F[6] = 0x04; F[7] = 0x0f; F[8] = 0x08; F[9] = 0x0f;
    F[10] = 0; F[11] = 0x70; F[12] = 0; F[13] = 0; F[14] = 0; F[15] = 0x70;
    F[16] = 0xf0; F[17] = 0x0f;
    bVar1 = M8(0x02399d40u);
    local_a = bVar1;
    M32(0x0239b140u) = M32(0x0239a3c0u + (uint32_t)bVar1 * 4u);
    if (I8(0x02378c75u) > 0 && I8(0x02378c75u) < 5) {
        F[1] = (uint8_t)(I8(0x02378c76u) - 9 + I8(0x02378c75u) * 8);
        if (M8(0x02380a1du + (uint32_t)M8(0x02378c6cu) * 0x160cu) == 1) {
            M32(0x02399e14u + (uint32_t)bVar1 * 4u) |= 1u << (F[1] & 0x1f);
            if (MI32(0x02380a08u + (uint32_t)M8(0x02378c6cu) * 0x160cu) <
                MI32(0x02399e40u + (uint32_t)F[1] * 4u + (uint32_t)bVar1 * 0x80u)) {
                M32(0x02399e40u + (uint32_t)F[1] * 4u + (uint32_t)bVar1 * 0x80u) =
                    M32(0x02380a08u + (uint32_t)M8(0x02378c6cu) * 0x160cu);
            }
            if (MI32(0x02380a08u + (uint32_t)M8(0x02378c6cu) * 0x160cu) <
                MI32(0x0239a3ecu + (uint32_t)F[1] * 4u)) {
                M32(0x0239a3ecu + (uint32_t)F[1] * 4u) = M32(0x02380a08u + (uint32_t)M8(0x02378c6cu) * 0x160cu);
                M16(0x0239a46cu + (uint32_t)F[1] * 2u) = U16(0x023987f0u + (uint32_t)M8(0x02378c6cu) * 4u);
                local_18 = 0;
                do {
                    M8(0x0239a4acu + (uint32_t)local_18 + (uint32_t)F[1] * 0x10u) =
                        M8(0x02399d41u + (uint32_t)local_18 + (uint32_t)bVar1 * 0x10u);
                    iVar3 = local_18 + (int32_t)bVar1 * 0x10;
                    local_18 = local_18 + 1;
                } while (M8(0x02399d41u + (uint32_t)iVar3) != 0);
            }
        }
    }
    if (I8(0x02378c75u) != 6) {
        if ((I8(0x02378c75u) < 1 || I8(0x02378c75u) > 4) && I8(0x02378c75u) != 8) {
            local_18 = 1;
        } else {
            local_18 = 0;
        }
        for (local_1c = 0; local_1c < 4; local_1c++) {
            uint32_t base = (uint32_t)local_1c * 0x160cu;
            if (M8(0x0237f498u + base) == 0 && I8(0x0239992cu + (uint32_t)local_1c) != -1 &&
                M8(0x02380a1du + base) == 1) {
                uVar2 = 0xffffffffu;
                if (U16(0x023809eau + base) > 9) {
                    uVar2 = (U16(0x023809ecu + base) * 100u) / U16(0x023809eau + base);
                }
                uStack_10 = uVar2;
                if (U16(0x0239a6acu + (uint32_t)local_18 * 2u) < U16(0x023809eau + base)) {
                    M16(0x0239a6acu + (uint32_t)local_18 * 2u) = U16(0x023809eau + base);
                    f429f40(0, local_18, local_1c);
                }
                if (U16(0x0239a6b0u + (uint32_t)local_18 * 2u) < U16(0x023809ecu + base)) {
                    M16(0x0239a6b0u + (uint32_t)local_18 * 2u) = U16(0x023809ecu + base);
                    f429f40(1, local_18, local_1c);
                }
                if ((int32_t)U16(0x0239a6b4u + (uint32_t)local_18 * 2u) < (int32_t)uStack_10) {
                    M16(0x0239a6b4u + (uint32_t)local_18 * 2u) = (uint16_t)uStack_10;
                    f429f40(2, local_18, local_1c);
                }
                if ((int32_t)U16(0x0239a6b8u + (uint32_t)local_18 * 2u) < MI32(0x023809f0u + base)) {
                    M16(0x0239a6b8u + (uint32_t)local_18 * 2u) = (uint16_t)M32(0x023809f0u + base);
                    f429f40(3, local_18, local_1c);
                }
                if ((int32_t)U16(0x0239a6bcu + (uint32_t)local_18 * 2u) < MI32(0x02380a04u + base)) {
                    M16(0x0239a6bcu + (uint32_t)local_18 * 2u) = (uint16_t)M32(0x02380a04u + base);
                    f429f40(4, local_18, local_1c);
                }
                if ((int32_t)U16(0x0239a6c0u + (uint32_t)local_18 * 2u) < MI32(0x023809f8u + base)) {
                    M16(0x0239a6c0u + (uint32_t)local_18 * 2u) = (uint16_t)M32(0x023809f8u + base);
                    f429f40(5, local_18, local_1c);
                }
                if ((int32_t)U16(0x0239a6c4u + (uint32_t)local_18 * 2u) < MI32(0x02380a00u + base)) {
                    M16(0x0239a6c4u + (uint32_t)local_18 * 2u) = (uint16_t)M32(0x02380a00u + base);
                    f429f40(6, local_18, local_1c);
                }
                if (U16(0x0239a6c8u + (uint32_t)local_18 * 2u) < U16(0x023809eeu + base)) {
                    M16(0x0239a6c8u + (uint32_t)local_18 * 2u) = U16(0x023809eeu + base);
                    f429f40(7, local_18, local_1c);
                }
                if (MI32(0x02380a08u + base) < (int32_t)U16(0x0239a6ccu + (uint32_t)local_18 * 2u)) {
                    M16(0x0239a6ccu + (uint32_t)local_18 * 2u) = (uint16_t)M32(0x02380a08u + base);
                    f429f40(8, local_18, local_1c);
                }
            }
        }
    }
    if (M8(0x02380a1du + (uint32_t)M8(0x02378c6cu) * 0x160cu) == 1) {
        uint32_t c6c = (uint32_t)M8(0x02378c6cu) * 0x160cu;
        local_12 = (uint32_t)(F[(uint32_t)(I8(0x02378c75u)) * 2u] |
                              ((uint32_t)F[((uint32_t)I8(0x02378c75u)) * 2u + 1u] << 8));
        for (local_33 = 0; local_33 < 0xf; local_33++) {
            bStack_9 = 0;
            if ((local_12 & 1) != 0) {
                switch (local_33) {
                case 0: case 1: case 2: case 3: {
                    static const int32_t lo[4] = {0x961, 0x1519, 0x20d1, 0x1771};
                    static const int32_t hi[4] = {0xe11, 0x1c21, 0x2a31, 0x1e79};
                    static const uint32_t mask[4] = {0xffu, 0xff00u, 0xff0000u, 0xff000000u};
                    int32_t k = local_33;
                    iVar3 = 0;
                    for (local_18 = 0; local_18 < 8; local_18++) {
                        iVar3 = iVar3 + MI32(0x02399e40u + (uint32_t)(local_18 + k * 8) * 4u + (uint32_t)local_a * 0x80u);
                    }
                    if (iVar3 < lo[k]) {
                        bStack_9 = 3;
                    } else if (iVar3 < hi[k]) {
                        bStack_9 = 2;
                    } else if ((M32(0x02399e14u + (uint32_t)local_a * 4u) & mask[k]) == mask[k]) {
                        bStack_9 = 1;
                    }
                    break;
                }
                case 4: case 5: case 6: case 7: {
                    int32_t want = local_33 - 4;
                    if (I8(0x02378ca2u) == want && I8(0x00534e9au) == 3) {
                        if (I8(0x00534e9bu) < 6) {
                            if (I8(0x00534e9bu) < 4) {
                                if (I8(0x00534e9bu) > 1) bStack_9 = 1;
                            } else {
                                bStack_9 = 2;
                            }
                        } else {
                            bStack_9 = 3;
                        }
                    } else if (I8(0x02378ca2u) == want && I8(0x00534e9au) == 2) {
                        if (I8(0x00534e9bu) < 5) {
                            if (I8(0x00534e9bu) > 2) bStack_9 = 1;
                        } else {
                            bStack_9 = 2;
                        }
                    } else if (I8(0x02378ca2u) == want && I8(0x00534e9au) == 1 && I8(0x00534e9bu) > 3) {
                        bStack_9 = 1;
                    }
                    break;
                }
                case 8: case 13: {
                    if (U16(0x023809eau + c6c) < 10) {
                        uVar2 = 0;
                    } else {
                        uVar2 = (U16(0x023809ecu + c6c) * 100u) / U16(0x023809eau + c6c);
                    }
                    if (uVar2 < 0x4b) {
                        if (uVar2 < 0x37) {
                            if (uVar2 > 0x22) bStack_9 = 1;
                        } else {
                            bStack_9 = 2;
                        }
                    } else {
                        bStack_9 = 3;
                    }
                    break;
                }
                case 9: case 12: {
                    iVar3 = MI32(0x02398720u + 0xd0u + (uint32_t)M8(0x02378c6cu) * 4u);
                    if (iVar3 < 1000) {
                        if (iVar3 < 600) {
                            if (iVar3 > 299) bStack_9 = 1;
                        } else {
                            bStack_9 = 2;
                        }
                    } else {
                        bStack_9 = 3;
                    }
                    break;
                }
                case 10: {
                    iVar3 = MI32(0x023809f4u + c6c);
                    if (iVar3 < 0xdac) {
                        if (iVar3 < 2000) {
                            if (iVar3 > 999) bStack_9 = 1;
                        } else {
                            bStack_9 = 2;
                        }
                    } else {
                        bStack_9 = 3;
                    }
                    break;
                }
                case 11: case 14: {
                    iVar3 = MI32(0x02380a00u + c6c);
                    if (iVar3 < 0xdac) {
                        if (iVar3 < 2000) {
                            if (iVar3 > 899) bStack_9 = 1;
                        } else {
                            bStack_9 = 2;
                        }
                    } else {
                        bStack_9 = 3;
                    }
                    break;
                }
                default:
                    break;
                }
                s = ((uint32_t)local_33 & 0xfu) << 1;
                if ((((MI32(0x0239a3c0u + (uint32_t)local_a * 4u) >> s) & 3) < (int32_t)bStack_9) &&
                    (M32(0x0239a3c0u + (uint32_t)local_a * 4u) =
                         (M32(0x0239a3c0u + (uint32_t)local_a * 4u) & (uint32_t)(-(3 << s) - 1)) +
                         ((uint32_t)bStack_9 << s),
                     F[0] < bStack_9)) {
                    F[0] = bStack_9;
                }
            }
            local_12 = (uint32_t)((int32_t)local_12 >> 1) & 0xffffu;
        }
    }
    M8(0x02399b08u) = (uint8_t)(local_a * 0x10 + F[0]);
}

/* 0x429f40  Ghidra FUN_00429f40  reference: functions/0x429f40.c */
void f429f40(int32_t param_1, int32_t param_2, int32_t param_3) {
    /* copies a NUL-terminated name from 0x237f3e0+param_3*16 into 0x239a6d0+param_2*16+param_1*128 and sets
       the byte at 0x239ab50 for the first entry, then the other three entries (c counts up). */
    uint32_t c = 1;
    uint32_t src = 0x0237f3e0u + (uint32_t)param_3 * 0x10u;
    uint32_t dst = 0x0239a6d0u + (uint32_t)param_2 * 0x10u + (uint32_t)param_1 * 0x80u;
    uint8_t ch;
    do {
        ch = M8(src);
        M8(dst) = ch;
        src++;
        dst++;
    } while (ch != 0);
    M8(0x0239ab50u + (uint32_t)(param_1 * 8 + param_2)) = M8(0x02380a1cu + (uint32_t)param_3 * 0x160cu);
    for (int32_t i = 0; i < 4; i++) {
        if (i != param_3) {
            src = 0x0237f3e0u + (uint32_t)i * 0x10u;
            dst = 0x0239a6d0u + (uint32_t)param_2 * 0x10u + c * 0x20u + (uint32_t)param_1 * 0x80u;
            do {
                ch = M8(src);
                M8(dst) = ch;
                src++;
                dst++;
            } while (ch != 0);
            M8(0x0239ab50u + (uint32_t)(param_1 * 8 + param_2) + c * 2u) = M8(0x02380a1cu + (uint32_t)i * 0x160cu);
            c++;
        }
    }
}

/* 0x42a080  Ghidra FUN_0042a080  reference: functions/0x42a080.c */
void f42a080(void) {
    /* sets up the new round: picks the weather/row for this round, the four player rows and the
       unit tables from 0x239ac94.. (Ghidra: FUN_0042a080). Byte and dword widths follow the Ghidra
       declarations of the globals; the widths of 0x2399894 and 0x2399930 are assumed (see notes). */
    uint32_t local_10 = 0xffffffffu;
    int32_t local_1c;
    int8_t local_18;
    int8_t local_8;
    uint32_t uVar3, uVar4;
    int32_t iVar2;
    uint8_t bVar1;
    f4126a0();
    iVar2 = (int32_t)f411ef0();
    M8(0x02398514u) = (uint8_t)(iVar2 % 0x18);
    uVar3 = M8(0x00536544u + (uint32_t)((iVar2 % 0x18) & 0xff)) & 3u;
    local_8 = (int8_t)uVar3;
    M8(0x02399881u) = (uint8_t)local_8;
    M8(0x02399880u + uVar3 + 2) = 0;
    if (I8(0x02378ca2u) > 0) {
        M32(0x02399894u + uVar3 * 4u) = (uint32_t)((MI32(0x02399894u + uVar3 * 4u) * (I8(0x00534e9au) + 1)) >> 1);
        M8(0x02399930u + uVar3) = (uint8_t)(int8_t)(((uint32_t)M8(0x02399930u + uVar3) * (uint32_t)(I8(0x00534e9au) + 1)) >> 1);
    }
    if (I8(0x02378ca3u) == 0) {
        bVar1 = (uint8_t)f411ef0();
        M8(0x0239988au + uVar3) = bVar1 & 3;
    } else {
        M8(0x0239988au + uVar3) = (uint8_t)(I8(0x02378ca3u) - 1);
    }
    M8(0x02399989u) = (uint8_t)(1 << (uint8_t)local_8);
    M8(0x02380a1cu + uVar3 * 0x160cu) = 0;
    M8(0x02399947u) = (uint8_t)(M8(0x02399947u) & ((uint32_t)(-(int32_t)(int8_t)(3 << (uint8_t)(uVar3 << 1))) - 1u));
    for (local_1c = 1; local_1c <= I8(0x00534e9au); local_1c++) {
        uVar3 = (((int32_t)M8(0x00536544u + M8(0x02398514u)) >> ((local_1c << 1) & 0x1f)) & 3);
        M8(0x02399948u + uVar3) = (uint8_t)((int8_t)local_1c + 0x0d);
        bVar1 = (uint8_t)f411ef0();
        M8(0x0239988au + uVar3) = bVar1 & 3;
        M8(0x02399880u + uVar3 + 2) = M8(0x00534e9bu);
        iVar2 = (int32_t)f411ef0();
        M8(0x02399884u + uVar3 + 2) = (uint8_t)(int8_t)(iVar2 % 3);
        M8(0x02380a1cu + uVar3 * 0x160cu) = 1;
        M8(0x02399947u) = (uint8_t)((M8(0x02399947u) & ((uint32_t)(-(int32_t)(int8_t)(3 << (uint8_t)(uVar3 << 1))) - 1u))
                                    + (uint8_t)(1 << (uint8_t)(uVar3 << 1)));
        if (I8(0x00534e9au) > 1) {
            local_10 = uVar3;
        }
    }
    if (I8(0x00534e9cu) == -1) {
        f412630();
    } else {
        M8(0x02399880u) = M8(0x00534efbu + (uint32_t)(int32_t)I8(0x00534e9cu) + 1);
    }
    uVar3 = f411ef0() & 0x80000007u;
    if ((int32_t)uVar3 < 0) {
        uVar3 = ((uVar3 - 1) | 0xfffffff8u) + 1;
    }
    M32(0x0239996cu) = (uint32_t)((int32_t)(int16_t)uVar3 + 0x21);
    for (local_1c = 0; local_1c < 4; local_1c++) {
        uVar4 = (((int32_t)M8(0x00536544u + M8(0x02398514u)) >> ((local_1c << 1) & 0x1f)) & 3);
        uVar3 = M8(0x0239988au + uVar4);
        M32(0x02399934u + uVar4 * 4u) = M32(0x0239ac94u + uVar3 * 4u);
        M32(0x0239994cu + uVar4 * 4u) = M32(0x0239acacu + uVar3 * 4u);
        M32(0x0239995cu + uVar4 * 4u) = M32(0x0239acbcu + uVar3 * 4u);
        M32(0x023999a4u + uVar4 * 4u) = M32(0x0239ad04u + uVar3 * 4u);
        M32(0x023999b4u + uVar4 * 4u) = M32(0x0239ad14u + uVar3 * 4u);
        M16(0x0239999au + uVar4 * 2u) = 0;
        if (uVar4 == local_10) {
            M32(0x0239995cu + uVar4 * 4u) = 4;
            M32(0x023999b4u + uVar4 * 4u) &= 0xf7ffffffu;
        }
        {
            int32_t iv = (int32_t)f411ef0();
            if (I8(0x02378ca2u) == 3) {
                local_18 = (int8_t)(iv % 5) + -0x1a;
            } else if (I8(0x02378ca2u) == 2) {
                local_18 = (int8_t)(iv % 5) + -0x24;
            } else if (I8(0x02378ca2u) == 1) {
                local_18 = (int8_t)(iv % 5) + -0x2e;
            } else {
                local_18 = (int8_t)(iv % 5) + -0x38;
            }
        }
        M8(0x0239992cu + uVar4) = (uint8_t)local_18;
        if (I8(0x00534e9au) < local_1c) {
            M8(0x0239992cu + uVar4) = 0xff;
            M8(0x02380a1du + uVar4 * 0x160cu) = 0xff;
        } else if (I8(0x02378ca2u) > 0) {
            M16(0x0239999au + uVar4 * 2u) = 0x800;
        }
    }
    M8(0x02378c77u) = 0;
}

/* 0x42a490  Ghidra FUN_0042a490  reference: functions/0x42a490.c */
void f42a490(void) {
    /* Sets bits 16..19 of two dword tables (0x2399934 and 0x23999a4) for the four players. */
    int8_t g75 = I8(0x02378c75);
    int8_t g76 = I8(0x02378c76);
    if ((g75 == 5 && g76 > 8) || g75 == 8 || g75 == 7) {
        for (int32_t i = 0; i < 4; i++) {
            if (I8(0x02378ca2) < 2) {
                M32(0x02399934u + i * 4) |= 0x40000u;
                M32(0x023999a4u + i * 4) |= 0x40000u;
            } else {
                int8_t c = 8;
                uint8_t b = M8(0x02399880u + i + 2);
                if (b < 8) c = 6;
                if (b < 7) c = 4;
                if (b < 5) c = 3;
                if (b < 3) c = 2;
                if (c < I8(0x02378ca4u + i)) c = I8(0x02378ca4u + i);
                if (c > 2) {
                    M32(0x02399934u + i * 4) |= 0x10000u;
                    M32(0x023999a4u + i * 4) |= 0x10000u;
                }
                if (c > 3) {
                    M32(0x02399934u + i * 4) |= 0x20000u;
                    M32(0x023999a4u + i * 4) |= 0x20000u;
                }
                if (c > 4) {
                    M32(0x02399934u + i * 4) |= 0x40000u;
                    M32(0x023999a4u + i * 4) |= 0x40000u;
                }
                if (c > 6) {
                    M32(0x02399934u + i * 4) |= 0x80000u;
                    M32(0x023999a4u + i * 4) |= 0x80000u;
                }
            }
        }
    }
}

/* 0x42a6a0  Ghidra FUN_0042a6a0  reference: functions/0x42a6a0.c
   Hint and message check for the acting player (DAT_02378c77). It counts the situation of the
   four players (alliance byte 0x2380a1c, flags 0x237f42c, list 0x237f493/0x237ff02) and calls
   0x42bc60 (message id, text address, count, kind) for each condition that holds.
   Widths assumed (Ghidra gives undefined types): DAT_0239aba0 and DAT_02378c4c dword, DAT_02399934
   and DAT_023999b4 dword tables (stride 4), DAT_02384c12 byte. */
void f42a6a0(void) {
    uint32_t uVar6, uVar3, k;
    uint8_t c1, bVar2;
    int32_t iVar4, iVar5, iVar7, i;
    int32_t local_8, local_40, local_4c, local_58, local_44;
    int32_t local_2c[9];

    uVar6 = M8(0x02399881u + M8(0x02378c77u) * 0x144u);
    c1 = M8(0x02380a1cu + uVar6 * 0x160cu);
    iVar5 = MI32(0x0237f420u + uVar6 * 0x160cu);
    local_8 = f4210e0((int32_t)uVar6, 0x1bu, 0);
    iVar4 = f4210e0((int32_t)uVar6, 0x1au, 1);
    local_2c[8] = f4210e0((int32_t)uVar6, 0x1cu, 1);
    local_2c[0] = 1;
    local_2c[1] = 1;
    local_2c[2] = 1;
    local_2c[3] = 1;
    local_40 = 0;
    local_2c[4] = 1;
    local_2c[5] = 1;
    local_2c[6] = 1;
    local_2c[7] = 1;
    local_4c = 0;
    local_58 = 0;
    if (M32(0x0239aba0u) < M32(0x02378c54u)) {
        M8(0x0239790fu) = 0;
    }
    for (i = 0; i < 4; i++) {
        uint32_t off = (uint32_t)i * 0x160cu;
        uVar3 = M32(0x0237f42cu + off);
        if ((uVar3 & 0x400u) == 0 && (uVar3 & 8u) == 0 && (uVar3 & 0x1000u) == 0 &&
            (uVar3 & 0x200u) == 0 && (uVar3 & 0x100u) == 0) {
            local_2c[i] = 0;
        }
        if (M8(0x02380a1cu + off) != c1 &&
            ((uVar3 & 0x400u) != 0 || (uVar3 & 8u) != 0 || (uVar3 & 0x1000u) != 0 ||
             (uVar3 & 0x200u) != 0 || (uVar3 & 0x100u) != 0)) {
            local_40 = local_40 + 1;
        }
        if ((uVar3 & 0x2000u) == 0 && (uVar3 & 0x800u) == 0 && (uVar3 & 0x4000u) == 0 &&
            (uVar3 & 0x8000u) == 0) {
            local_2c[i + 4] = 0;
        }
        if (M8(0x02380a1cu + off) != c1) {
            bVar2 = M8(0x0237f493u + off);
            while ((k = bVar2) != 0xffu) {
                iVar7 = (int32_t)(U16(0x0237ff02u + k * 0x24u + off) >> 10);
                if (iVar7 == 0x26 || iVar7 == 0x32 || iVar7 == 0x31 || iVar7 == 0x2d) {
                    local_4c = local_4c + 1;
                }
                bVar2 = M8(0x0237ff01u + k * 0x24u + off);
            }
        }
        if ((uVar3 & 0x2000u) == 0 && (uVar3 & 0x800u) == 0 &&
            (uVar3 & 0x4000u) == 0 && (uVar3 & 0x8000u) == 0) {
            local_2c[i + 4] = 0;
        }
        if (M8(0x02380a1cu + off) != c1) {
            iVar7 = f4212d0(i, 0x34);
            local_58 = local_58 + iVar7;
        }
    }
    uVar3 = M32(0x0237f42cu + uVar6 * 0x160cu);
    if (0x12c0u < M32(0x02378c54u) - M32(0x02378c48u) && iVar4 != 0 && 1000 < iVar5 &&
        M8(0x02378c75u) != 6 && local_2c[uVar6] == 0 && M8(0x0237f4b1u + uVar6 * 0x160cu) == 0 &&
        M32(0x02399934u + (M8(0x02378c77u) * 0x51u + uVar6) * 4u) != M32(0x0237f42cu + uVar6 * 0x160cu)) {
        f42bc60(0, 0x005197e0u, 3, 2);
    }
    if (0xf00u < M32(0x02378c54u) - M32(0x02378c4cu) && I16(0x0237f4a0u + uVar6 * 0x160cu) == 0 &&
        2000 < iVar5 && local_8 != 0) {
        f42bc60(10, 0x005197d4u, 3, 2);
    }
    iVar7 = f4220b0((int32_t)uVar6);
    if (local_8 != 0 && 900 < iVar7 && M8(0x0237f4a6u + uVar6 * 0x160cu) == 0) {
        f42bc60(0x1c, 0x005197c8u, 2, 2);
    }
    if (I16(0x0237f4a8u + uVar6 * 0x160cu) < 0x1e) {
        f42bc60(0xa5, 0x005197b4u, 4, 1);
    } else {
        iVar7 = f4210e0((int32_t)uVar6, 0x18u, 1);
        if (iVar7 == 0 && 0x76c < MI32(0x0237f420u + uVar6 * 0x160cu) &&
            (M32(0x02378c54u) >> 4) < (uint32_t)(M8(0x0239997du + M8(0x02378c77u) * 0x144u) * 0x3cu) &&
            (M32(0x023999b4u + (M8(0x02378c77u) * 0x51u + uVar6) * 4u) & 0x1000000u) != 0) {
            f42bc60(0xa9, 0x005197a0u, 2, 1);
        } else if (iVar5 < 100000) {
            if (0 < local_58) {
                iVar5 = f4212d0((int32_t)uVar6, 0x2b);
                iVar7 = f4212d0((int32_t)uVar6, 0x2c);
                if (iVar5 + iVar7 == 0) {
                    f42bc60(0xad, 0x00519778u, 2, 1);
                    goto LAB_0042acd0;
                }
            }
            iVar5 = f4210e0((int32_t)uVar6, 0x14u, 1);
            if (iVar5 == 0 &&
                (M32(0x02378c54u) >> 4) < (uint32_t)(M8(0x0239997du + M8(0x02378c77u) * 0x144u) * 0x3cu) &&
                (M32(0x023999b4u + (M8(0x02378c77u) * 0x51u + uVar6) * 4u) & 0x100000u) != 0) {
                f42bc60(0xaf, 0x00519764u, 2, 1);
            } else if (local_2c[uVar6] == 0) {
                if (local_40 != 0 && 0x20u < M32(0x02378c54u) &&
                    M32(0x02399934u + (M8(0x02378c77u) * 0x51u + uVar6) * 4u) !=
                        M32(0x0237f42cu + uVar6 * 0x160cu)) {
                    f42bc60(0xb1, 0x00519750u, 2, 1);
                }
            } else if (0 < local_4c) {
                f42bc60(0xb3, 0x0051973cu, 2, 1);
            }
        } else {
            f42bc60(0xab, 0x0051978cu, 2, 1);
        }
    }
LAB_0042acd0:
    if ((M8(0x02378c75u) == 5 || M8(0x02378c75u) == 7 || M8(0x02378c75u) == 8) &&
        0x1fu < M32(0x02378c54u)) {
        k = M8(0x0237f488u + uVar6 * 0x160cu);
        if (k == 0) {
            f42bc60(0x1e, 0x0051972cu, 3, 3);
        } else if (k == 1) {
            f42bc60(0x3b, 0x0051971cu, 3, 3);
        } else if (k == 2) {
            f42bc60(0x59, 0x0051970cu, 3, 3);
        } else if (k == 3) {
            f42bc60(0x6e, 0x005196fcu, 3, 3);
        }
    }
    if (M8(0x02378c75u) == 1) {
        switch (M8(0x02378c76u)) {
        case 1:
            if (23999u < M32(0x02378c54u)) {
                f42bc60(0x23, 0x005196ecu, 1, 3);
            }
            break;
        case 2:
            if (0x12bfu < M32(0x02378c54u) && iVar4 == 0 &&
                M32(0x02399934u + (M8(0x02378c77u) * 0x51u + uVar6) * 4u) !=
                    M32(0x0237f42cu + uVar6 * 0x160cu)) {
                f42bc60(0x25, 0x005196dcu, 1, 3);
            }
            if (0x1dffu < M32(0x02378c54u) && iVar4 == 1 && (uVar3 & 0x400u) == 0) {
                f42bc60(0x27, 0x005196ccu, 1, 3);
            }
            break;
        case 3:
            if (0x383fu < M32(0x02378c54u)) {
                f42bc60(0x2a, 0x005196bcu, 1, 3);
            }
            break;
        case 4:
            if (0x383fu < M32(0x02378c54u)) {
                f42bc60(0x2d, 0x005196acu, 1, 3);
            }
            break;
        case 5:
            if (0x3fu < M32(0x02378c54u)) {
                f42bc60(0x2f, 0x0051969cu, 1, 3);
            }
            break;
        case 6:
            if (0x257fu < M32(0x02378c54u)) {
                f42bc60(0x31, 0x0051968cu, 1, 3);
            }
            if (0x12bfu < M32(0x02378c54u)) {
                local_44 = 0;
                bVar2 = M8(0x0237f493u);
                while ((k = bVar2) != 0xffu) {
                    if ((int32_t)(U16(0x0237ff02u + k * 0x24u) >> 10) == 0x31) {
                        local_44 = local_44 + 1;
                    }
                    bVar2 = M8(0x0237ff01u + k * 0x24u);
                }
                if (0 < local_44) {
                    f42bc60(0x32, 0x0051967cu, 1, 3);
                }
            }
            break;
        case 7:
            /* DAT_00535189 is the divisor of the share test; the original does not check it for zero */
            if ((M8(0x02380afeu + M8(0x02380a4eu) * 0xcu) * 100u) / M8(0x00535189u) < 0x28u) {
                f42bc60(0x35, 0x0051966cu, 1, 3);
            }
            if (0x167fu < M32(0x02378c54u) && M32(0x02378c4cu) == 0 && local_8 != 0) {
                f42bc60(0x36, 0x0051965cu, 1, 3);
            }
            break;
        case 8:
            if ((M8(0x02380afeu + M8(0x02380a4eu) * 0xcu) * 100u) / M8(0x00535189u) < 0x28u) {
                f42bc60(0x35, 0x0051966cu, 1, 3);
            }
            if (0x167fu < M32(0x02378c54u) && M32(0x02378c4cu) == 0 && local_8 != 0) {
                f42bc60(0x3a, 0x0051964cu, 1, 3);
            }
            break;
        }
    } else if (M8(0x02378c75u) == 2) {
        switch (M8(0x02378c76u)) {
        case 1:
            if (0x12bfu < M32(0x02378c54u) && local_2c[8] == 0 && M8(0x02378c77u) == 0) {
                f42bc60(0x3f, 0x0051963cu, 1, 3);
            }
            if (0x1a3fu < M32(0x02378c54u) && I16(0x0237f4a8u + uVar6 * 0x160cu) < 0x32 &&
                M8(0x02378c77u) == 0) {
                f42bc60(0x40, 0x0051962cu, 1, 3);
            }
            if (M8(0x02378c77u) == 1) {
                f42bc60(0x41, 0x0051961cu, 1, 3);
            }
            if (0x1dffu < M32(0x02378c54u) && local_2c[uVar6 + 4] == 1 &&
                (iVar5 = f4210e0((int32_t)uVar6, 0x15u, 1)) == 0) {
                f42bc60(0x42, 0x0051960cu, 1, 3);
            }
            break;
        case 2:
            if ((M8(0x02383716u + M8(0x02383666u) * 0xcu) * 100u) / M8(0x00535189u) < 0x28u) {
                f42bc60(0x44, 0x005195fcu, 1, 3);
            }
            if (0x12bfu < M32(0x02378c54u) && (iVar5 = f4212d0((int32_t)uVar6, 0x2b)) == 0) {
                f42bc60(0x45, 0x005195ecu, 1, 3);
            }
            break;
        case 3:
            if (0x257fu < M32(0x02378c54u)) {
                f42bc60(0x47, 0x005195dcu, 1, 3);
            }
            break;
        case 4:
            if (0x12bfu < M32(0x02378c54u) && local_2c[8] == 0) {
                f42bc60(0x49, 0x005195ccu, 1, 3);
            }
            if (M8(0x02378c77u) == 1) {
                f42bc60(0x4a, 0x005195bcu, 1, 3);
            }
            break;
        case 5:
            if (M8(0x02378c77u) == 1) {
                f42bc60(0x4d, 0x005195acu, 1, 3);
            }
            break;
        case 6:
            if (0x167fu < M32(0x02378c54u) && M8(0x02378c77u) == 0) {
                f42bc60(0x50, 0x0051959cu, 1, 3);
            }
            if (0x1dffu < M32(0x02378c54u) && M8(0x02378c77u) == 0) {
                f42bc60(0x51, 0x0051958cu, 1, 3);
            }
            if (0xb3fu < M32(0x02378c54u) && (iVar5 = f4210e0((int32_t)uVar6, 0x18u, 1)) == 0) {
                f42bc60(0x52, 0x0051957cu, 1, 3);
            }
            if (M8(0x02378c77u) == 1) {
                f42bc60(0x54, 0x0051956cu, 1, 3);
            }
            break;
        case 7:
            /* DAT_02384c12 width not known from Ghidra: read as a byte */
            if (M8(0x02384c12u) != 0) {
                f42bc60(0x56, 0x0051955cu, 1, 3);
            }
            break;
        case 8:
            if ((M8(0x02380afeu + M8(0x02380a4eu) * 0xcu) * 100u) / M8(0x00535189u) < 0x28u) {
                f42bc60(0x58, 0x0051954cu, 1, 3);
            }
            break;
        }
    } else if (M8(0x02378c75u) == 3) {
        switch (M8(0x02378c76u)) {
        case 2:
            if (M8(0x02378c77u) == 1) {
                f42bc60(0x60, 0x0051953cu, 1, 3);
            }
            break;
        case 3:
            if ((M8(0x0238210au + M8(0x0238205au) * 0xcu) * 100u) / M8(0x00535189u) < 0x28u) {
                f42bc60(0x62, 0x0051952cu, 1, 3);
            }
            break;
        case 5:
            if (0x257fu < M32(0x02378c54u)) {
                f42bc60(0x66, 0x0051951cu, 1, 3);
            }
            break;
        case 6:
            if (0x28u < U16(0x023809eeu + uVar6 * 0x160cu) ||
                (0x257fu < M32(0x02378c54u) && I16(0x0237f4a8u + uVar6 * 0x160cu) < 0x50)) {
                f42bc60(0x68, 0x0051950cu, 1, 3);
            }
            if (0x2cffu < M32(0x02378c54u)) {
                f42bc60(0x69, 0x005194fcu, 1, 3);
            }
            break;
        case 7:
            local_44 = 0;
            for (i = 0; i < 4; i++) {
                iVar5 = f4210e0(i, 0x1bu, 0);
                local_44 = local_44 + iVar5;
            }
            if (0xb3fu < M32(0x02378c54u) && 0 < local_44 - local_8) {
                f42bc60(0x6b, 0x005194ecu, 1, 3);
            }
            break;
        case 8:
            if ((M8(0x0237f4f2u + M8(0x0237f442u + uVar6 * 0x160cu) * 0xcu + uVar6 * 0x160cu) * 100u) /
                M8(0x00535189u) < 0x46u) {
                f42bc60(0x6d, 0x005194dcu, 1, 3);
            }
            break;
        }
    } else if (M8(0x02378c75u) == 4) {
        switch (M8(0x02378c76u)) {
        case 1:
            local_44 = 0;
            for (i = 0; i < 4; i++) {
                iVar5 = f4210e0(i, 0x1bu, 0);
                local_44 = local_44 + iVar5;
            }
            if (0x257fu < M32(0x02378c54u) && 0 < local_44 - local_8) {
                f42bc60(0x72, 0x005194ccu, 1, 3);
            }
            if (M8(0x02378c77u) == 1) {
                f42bc60(0x73, 0x005194bcu, 1, 3);
            }
            if ((M8(0x0237f4f2u + M8(0x0237f442u + uVar6 * 0x160cu) * 0xcu + uVar6 * 0x160cu) * 100u) /
                M8(0x00535189u) < 0x3cu) {
                f42bc60(0x74, 0x005194acu, 1, 3);
            }
            break;
        case 2:
            if (0x167fu < M32(0x02378c54u) && M32(0x02378c4cu) == 0 && local_8 != 0) {
                f42bc60(0x76, 0x0051949cu, 1, 3);
            }
            break;
        case 3:
            if (0x3fu < M32(0x02378c54u)) {
                f42bc60(0x78, 0x0051948cu, 1, 3);
            }
            break;
        case 4:
            if ((M8(0x0237f4f2u + M8(0x0237f442u + uVar6 * 0x160cu) * 0xcu + uVar6 * 0x160cu) * 100u) /
                M8(0x00535189u) < 0x28u) {
                f42bc60(0x7a, 0x0051947cu, 1, 3);
            }
            break;
        case 5:
            local_44 = 0;
            for (i = 0; i < 4; i++) {
                iVar5 = f4210e0(i, 0x1bu, 0);
                local_44 = local_44 + iVar5;
            }
            if (0xeffu < M32(0x02378c54u) && 0 < local_44 - local_8) {
                f42bc60(0x7c, 0x0051946cu, 1, 3);
            }
            if (local_44 == local_8) {
                f42bc60(0x7d, 0x0051945cu, 1, 3);
            }
            break;
        case 6:
            if (0x437fu < M32(0x02378c54u)) {
                f42bc60(0x7f, 0x0051944cu, 1, 3);
            }
            break;
        case 7:
            if (0x3fu < M32(0x02378c54u)) {
                f42bc60(0x81, 0x0051943cu, 1, 3);
            }
            break;
        case 8:
            if ((M8(0x0237f4f2u + M8(0x0237f442u + uVar6 * 0x160cu) * 0xcu + uVar6 * 0x160cu) * 100u) /
                M8(0x00535189u) < 0x28u) {
                f42bc60(0x83, 0x0051942cu, 1, 3);
            }
            break;
        }
    }
    /* per other player: comparisons of strength, gold, stock and rank (kinds 1 and 3) */
    for (i = 0; i < 4; i++) {
        uint32_t oi = (uint32_t)i * 0x160cu;
        uint32_t op = uVar6 * 0x160cu;
        if (M8(0x02380a1cu + oi) != c1 && M8(0x02399882u + M8(0x02378c77u) * 0x144u + (uint32_t)i) != 0) {
            if (I16(0x0237f4a8u + op) * 2 < I16(0x0237f4a8u + oi)) {
                f42bc60(0x129, 0x00519418u, 2, 1);
            } else if (I16(0x0237f4a8u + oi) * 2 < I16(0x0237f4a8u + op)) {
                f42bc60(0x132, 0x00519404u, 2, 1);
            }
            if ((uint32_t)M8(0x0237f495u + op) * 2u < (uint32_t)M8(0x0237f495u + oi) &&
                M8(0x0237f495u + op) != 0) {
                f42bc60(299, 0x005193f0u, 2, 1);
            } else if ((uint32_t)M8(0x0237f495u + oi) * 2u < (uint32_t)M8(0x0237f495u + op) &&
                       M8(0x0237f495u + oi) != 0) {
                f42bc60(0x134, 0x005193dcu, 2, 1);
            }
            if ((uint32_t)M8(0x02380985u + M8(0x02378c81u) + op) * 2u <
                (uint32_t)M8(0x02380985u + M8(0x02378c81u) + oi)) {
                f42bc60(0x12d, 0x005193c8u, 2, 1);
            } else if ((uint32_t)M8(0x02380985u + M8(0x02378c81u) + oi) * 2u <
                       (uint32_t)M8(0x02380985u + M8(0x02378c81u) + op)) {
                f42bc60(0x136, 0x005193b4u, 2, 1);
            }
            if (MI32(0x023809f0u + op) * 2 < MI32(0x023809f0u + oi) && 999 < MI32(0x023809f0u + op)) {
                f42bc60(0x12f, 0x005193a0u, 3, 1);
            } else if (MI32(0x023809f0u + oi) * 2 < MI32(0x023809f0u + op) && 999 < MI32(0x023809f0u + oi)) {
                f42bc60(0x138, 0x0051938cu, 2, 1);
            }
        }
    }
    if (M32(0x02378c54u) - M32(0x02378c50u) < 0x3c1u ||
        (M8(0x02378c74u) != 0 && M8(0x02399977u + M8(0x02378c77u) * 0x144u) == 0) ||
        M8(0x0237f495u + uVar6 * 0x160cu) == 0) {
        if (M32(0x02378c54u) < 0x7081u) {
            int32_t iv = (int32_t)f411ef0();
            if (iv % 100 < 0x32) {
                f42bc60(0x13a, 0x00519350u, 9, 1);
            } else {
                f42bc60(0x1ea, 0x0051933cu, 9, 1);
            }
        } else {
            f42bc60(0x1e7, 0x00519364u, 3, 1);
        }
    } else {
        f42bc60(0x1e0, 0x00519378u, 7, 1);
    }
}

/* 0x42bc60  Ghidra FUN_0042bc60  reference: functions/0x42bc60.c */
uint32_t f42bc60(int32_t param_1, uint32_t param_2, uint32_t param_3, uint32_t param_4) {
    /* decides whether a message/effect of kind param_1 is shown for player param_2 (random roll with
       the chances of the original); calls 0x42c0d0 when it is shown. Ghidra: FUN_0042bc60. */
    uint8_t bVar1 = M8(0x02398520u + (uint32_t)param_1);
    int bVar5 = 0;
    uint32_t uVar2 = (M32(0x02378c54u) - M32(0x0237f3ccu)) / 0xa0u;
    uint8_t local_b = (uint8_t)uVar2;
    if (local_b < 8) {
        uVar2 = local_b;
        if (uVar2 < 4) {
            if (local_b != 0) {
                local_b = 1;
            }
        } else {
            local_b = 2;
        }
    } else {
        local_b = 3;
    }
    if (I8(0x02378c75u) == 5 && (int32_t)I8(0x02378c76u) > 8) {
        return (uint32_t)(int32_t)I8(0x02378c76u);
    }
    if (I8(0x02378c75u) == 6) {
        return uVar2;
    }
    if (M8(0x0239ab9cu) == 0) {
        return uVar2;
    }
    if (M8(0x0239b377u) == 0x10) {
        return 0x10;
    }
    if (param_1 < 0xb5) {
        uVar2 = (uint32_t)(param_1 - 3);
        switch (param_1) {
        case 3: case 6: case 9: case 0xd: case 0x11: case 0x14: case 0x18:
            bVar5 = 1;
            break;
        case 0x84: case 0x8d: case 0x95: case 0x9d: {
            int32_t iVar3 = (int32_t)bVar1 * -5 + 100;
            int32_t iVar4 = (int32_t)f411ef0();
            uVar2 = (uint32_t)(iVar4 / 100);
            if ((iVar4 % 100 < iVar3) && (0 < iVar3)) {
                bVar5 = 1;
                break;
            }
            /* falls through to the default case, as in the original */
        }
        /* fall through */
        default:
            if (bVar1 == 0) {
                bVar5 = 1;
            }
        }
    } else {
        uVar2 = local_b;
        if (local_b == 0 ||
            ((param_1 < 0xb5 || param_1 > 0xc5) && (param_1 < 0x143 || param_1 > 0x1bc))) {
            if (local_b < 2 ||
                ((param_1 < 0xc6 || param_1 > 0x128) && (param_1 < 0x1bd || param_1 > 0x1df))) {
                uVar2 = local_b;
                if (uVar2 > 2 &&
                    ((0x128 < param_1 && param_1 < 0x143) || (0x1df < param_1 && param_1 < 499))) {
                    if (param_1 < 0x129 || param_1 > 0x139) {
                        if ((0x139 < param_1 && param_1 < 0x143) || (0x1df < param_1 && param_1 < 499)) {
                            bVar5 = 1;
                        }
                    } else {
                        bVar5 = (bVar1 == 0);
                    }
                }
            } else if (param_1 < 0xc6 || param_1 > 0xcc) {
                if ((param_1 < 0xcd || param_1 > 0x128) && (param_1 < 0x1d4 || param_1 > 0x1df)) {
                    if (bVar1 == 0) {
                        bVar5 = 1;
                    }
                } else {
                    int32_t iVar3 = (int32_t)f411ef0();
                    uVar2 = (uint32_t)(iVar3 / 100);
                    bVar5 = (iVar3 % 100) < (int32_t)(100 / (int32_t)(bVar1 + 1));
                }
            } else {
                int32_t iVar4 = (int32_t)bVar1 * -0x14 + 100;
                int32_t iVar3 = (int32_t)f411ef0();
                uVar2 = (uint32_t)(iVar3 / 100);
                if ((iVar3 % 100 < iVar4) && (0 < iVar4)) {
                    bVar5 = 1;
                }
            }
        } else if (param_1 < 0x143 || param_1 > 0x157) {
            if ((param_1 < 0x158 || param_1 > 0x1a0) &&
                ((param_1 < 0xb7 || param_1 > 0xc5) && (param_1 < 0x1b1 || param_1 > 0x1bc))) {
                if (0x1a0 < param_1 && param_1 < 0x1b1) {
                    bVar5 = 1;
                }
            } else {
                int32_t iVar3 = (int32_t)f411ef0();
                uVar2 = (uint32_t)(iVar3 / 100);
                bVar5 = (iVar3 % 100) < (int32_t)(100 / (int32_t)(bVar1 + 1));
            }
        } else {
            int32_t iVar4 = (int32_t)bVar1 * -0x14 + 100;
            int32_t iVar3 = (int32_t)f411ef0();
            uVar2 = (uint32_t)(iVar3 / 100);
            if ((iVar3 % 100 < iVar4) && (0 < iVar4)) {
                bVar5 = 1;
            }
        }
    }
    if (bVar5) {
        f42c0d0((int32_t)param_1, param_2, (int32_t)param_3, (int32_t)param_4);
    }
    return uVar2;
}

/* 0x42c0d0  Ghidra FUN_0042c0d0  reference: functions/0x42c0d0.c */
void f42c0d0(int32_t param_1, uint32_t param_2, int32_t param_3, int32_t param_4) {
    /* counts one event for kind param_1 and, when it is due, starts it (0x465930); resets the
       counters of the kind range after 10 events. Ghidra: FUN_0042c0d0.
       The tick 0x2378c54 and its copy 0x237f3cc are dwords; DAT_0239851c is assumed a byte (no type in Ghidra). */
    int32_t iVar2 = (int32_t)f411ef0();
    int8_t cVar1 = I8(0x02399e07u);
    if ((I8(0x02378c75u) == 7 || I8(0x02378c75u) == 8) && I8(0x02378ca2u) == 0 && cVar1 > 4) {
        cVar1 = 4;
    }
    if (I8(0x0239790fu) < param_4) {
        M8(0x02398520u + (uint32_t)param_1) = (uint8_t)(M8(0x02398520u + (uint32_t)param_1) + 1);
        if (I8(0x00536a58u + (uint32_t)param_1) <= cVar1) {
            f465930(param_1, iVar2 % param_3, param_2);
        }
        M32(0x0237f3ccu) = M32(0x02378c54u);
        M8(0x0239b354u) = (uint8_t)param_1;
        M8(0x0239790fu) = (uint8_t)param_4;
        if (((0x128 < param_1 && param_1 < 0x143) || (0x1df < param_1 && param_1 < 499)) &&
            (M8(0x0239851cu) = (uint8_t)(M8(0x0239851cu) + 1), M8(0x0239851cu) > 10)) {
            for (int32_t local_c = 0; local_c < 0x1e; local_c++) {
                M8(0x02398520u + (uint32_t)local_c) = 0;
            }
            for (int32_t local_c = 0x84; local_c < 499; local_c++) {
                M8(0x02398520u + (uint32_t)local_c) = 0;
            }
            M8(0x0239851cu) = 0;
        }
    }
}

/* 0x42c220  Ghidra FUN_0042c220  reference: functions/0x42c220.c */
void f42c220(int32_t param_1, int32_t param_2, uint32_t param_3) {
    if (M8(0x02378c6cu) == (uint32_t)param_1 && (uint32_t)param_2 != M8(0x02378c6cu)) {
        if (M8(0x0237f495u + (uint32_t)param_2 * 0x160cu) == 0) {
            f42bc60(0x1a1, 0x005199a4u, 4, 1);
        }
        switch (param_3) {
        case 0x22:
            f42bc60(371, 0x005198f0, 4, 1);
            break;
        case 0x24:
            f42bc60(371, 0x005198f0, 4, 1);
            break;
        case 0x23:
            f42bc60(366, 0x00519904, 5, 1);
            break;
        case 0x25:
            f42bc60(366, 0x00519904, 5, 1);
            break;
        case 0x26:
            f42bc60(347, 0x0051997c, 3, 1);
            break;
        case 0x2b:
            f42bc60(363, 0x00519918, 3, 1);
            break;
        case 0x2c:
            f42bc60(363, 0x00519918, 3, 1);
            break;
        case 0x2d:
            f42bc60(353, 0x00519954, 4, 1);
            break;
        case 0x2e:
            f42bc60(375, 0x005198dc, 4, 1);
            break;
        case 0x2f:
            f42bc60(375, 0x005198dc, 4, 1);
            break;
        case 0x30:
            f42bc60(360, 0x0051992c, 3, 1);
            break;
        case 0x33:
            f42bc60(360, 0x0051992c, 3, 1);
            break;
        case 0x31:
            f42bc60(344, 0x00519990, 3, 1);
            break;
        case 0x32:
            f42bc60(350, 0x00519968, 3, 1);
            break;
        case 0x34:
            f42bc60(357, 0x00519940, 3, 1);
            break;
        default:
            break;
        }
    } else if ((uint32_t)param_2 == M8(0x02378c6cu)) {
        if (M8(0x0237f495u + (uint32_t)param_2 * 0x160cu) == 0) {
            f42bc60(0xc6, 0x005198c8u, 4, 1);
        }
        switch (param_3) {
        case 0x22:
            f42bc60(217, 0x0051983c, 4, 1);
            break;
        case 0x24:
            f42bc60(217, 0x0051983c, 4, 1);
            break;
        case 0x23:
            f42bc60(221, 0x00519828, 4, 1);
            break;
        case 0x25:
            f42bc60(215, 0x00519850, 2, 1);
            break;
        case 0x26:
            f42bc60(207, 0x005198a0, 2, 1);
            break;
        case 0x2b:
            f42bc60(229, 0x00519800, 2, 1);
            break;
        case 0x2c:
            f42bc60(229, 0x00519800, 2, 1);
            break;
        case 0x2d:
            f42bc60(211, 0x00519878, 2, 1);
            break;
        case 0x2e:
            f42bc60(225, 0x00519814, 4, 1);
            break;
        case 0x2f:
            f42bc60(225, 0x00519814, 4, 1);
            break;
        case 0x30:
            f42bc60(231, 0x005197ec, 2, 1);
            break;
        case 0x33:
            f42bc60(231, 0x005197ec, 2, 1);
            break;
        case 0x31:
            f42bc60(205, 0x005198b4, 2, 1);
            break;
        case 0x32:
            f42bc60(209, 0x0051988c, 2, 1);
            break;
        case 0x34:
            f42bc60(213, 0x00519864, 2, 1);
            break;
        default:
            break;
        }
    }
}

/* 0x42c5a0  Ghidra FUN_0042c5a0  reference: functions/0x42c5a0.c */
void f42c5a0(int32_t param_1, int32_t param_2, uint32_t param_3) {
    int32_t iv = (int8_t)f4210e0(param_2, param_3 & 0xff, 0);
    if ((uint32_t)param_1 == M8(0x02378c6cu) && (uint32_t)param_2 != M8(0x02378c6cu)) {
        switch (param_3) {
        case 0xf: if (iv == 0) f42bc60(0x19d, 0x00519ae4u, 2, 1); break;
        case 0x10: f42bc60(383, 0x00519aa8, 2, 1); break;
        case 0x11: f42bc60(379, 0x00519abc, 4, 1); break;
        case 0x12: if (iv < 1) f42bc60(0x1a5, 0x00519b84u, 5, 1); else f42bc60(0x181, 0x00519b98u, 6, 1); break;
        case 0x13: if (iv == 0) f42bc60(0x189, 0x00519b48u, 2, 1); break;
        case 0x14: if (iv == 0) f42bc60(0x18b, 0x00519b34u, 7, 1); break;
        case 0x15: if (iv == 0) f42bc60(0x198, 0x00519af8u, 5, 1); break;
        case 0x16: if (iv == 0) f42bc60(0x192, 0x00519b20u, 2, 1); break;
        case 0x18: f42bc60(391, 0x00519b70, 2, 1); break;
        case 0x19: if (iv == 0) f42bc60(0x19f, 0x00519ad0u, 2, 1); break;
        case 0x1b: if (iv == 0) f42bc60(0x194, 0x00519b0cu, 4, 1); break;
        case 0x1c: f42bc60(181, 0x00519b5c, 2, 1); break;
        default:
            break;
        }
    } else if ((uint32_t)param_2 == M8(0x02378c6cu)) {
        switch (param_3) {
        case 0xf: f42bc60(258, 0x00519a08, 2, 1); break;
        case 0x11: f42bc60(233, 0x005199b8, 2, 1); break;
        case 0x12: if (iv < 1) f42bc60(0xca, 0x00519a80u, 3, 1); else f42bc60(0xeb, 0x00519a94u, 7, 1); break;
        case 0x13: f42bc60(242, 0x00519a6c, 4, 1); break;
        case 0x14: f42bc60(246, 0x00519a58, 3, 1); break;
        case 0x15: f42bc60(255, 0x00519a1c, 3, 1); break;
        case 0x16: f42bc60(249, 0x00519a44, 2, 1); break;
        case 0x18: f42bc60(260, 0x005199f4, 2, 1); break;
        case 0x19: f42bc60(262, 0x005199e0, 3, 1); break;
        case 0x1b: f42bc60(251, 0x00519a30, 4, 1); break;
        case 0x1c: f42bc60(265, 0x005199cc, 3, 1); break;
        default:
            break;
        }
    }
}

/* 0x42c960  Ghidra FUN_0042c960  reference: functions/0x42c960.c */
void f42c960(int32_t param_1) {
    /* resets player p: name "Spieler <p+1>" (library formatter at 0x4b8b92), counters and 32 timers */
    f4b8b92(0x02399d41u + (uint32_t)param_1 * 0x10u, 0x00519bacu, (uint8_t)(param_1 + 1));
    M32(0x0239a3c0u + (uint32_t)param_1 * 4u) = 0;
    M32(0x02399e14u + (uint32_t)param_1 * 4u) = 0;
    M8(0x02399dfcu + (uint32_t)param_1) = 0xff;
    for (int32_t i = 0; i < 0x20; i++) {
        M32(0x02399e40u + (uint32_t)i * 4u + (uint32_t)param_1 * 0x80u) = 35999;
    }
}

/* 0x42c9e0  Ghidra FUN_0042c9e0  reference: functions/0x42c9e0.c */
uint8_t f42c9e0(uint8_t param_1, uint32_t param_2, uint32_t param_3) {
    /* advances a 12-byte record along the table at DAT_02385498 and returns 0 when the step is short */
    uint32_t tab = M32(0x02385498u);
    uint32_t b = (uint32_t)param_1 * 0xcu;
    int16_t s1 = I16(tab + (uint32_t)(((int32_t)I16(0x02397928u + b) + 0x400) & 0xfff) * 2u);
    M16(0x02397920u + b) = (uint16_t)(I16(0x02397920u + b) + (int16_t)((I16(tab + (uint32_t)(int32_t)I16(0x02397928u + b) * 2u) * 0x18) >> 12));
    M16(0x02397922u + b) = (uint16_t)(I16(0x02397922u + b) + (int16_t)((s1 * 0x18) >> 12));
    M16(param_2) = U16(0x02397920u + b);
    M16(param_2 + 4) = U16(0x02397922u + b);
    M16(param_3) = U16(0x02397928u + b);
    uint8_t ret = M8(0x0239792au + b) & 7;
    int32_t dx = (int32_t)I16(0x02397924u + b) - (int32_t)I16(0x02397920u + b);
    int32_t dy = (int32_t)I16(0x02397926u + b) - (int32_t)I16(0x02397922u + b);
    int32_t ax = dx < 0 ? -dx : dx;
    int32_t ay = dy < 0 ? -dy : dy;
    if (ax + ay < 0xc0) {
        ret = 0;
        f42cdd0(param_1);
    }
    return ret;
}

/* 0x42cb80  Ghidra FUN_0042cb80  reference: functions/0x42cb80.c */
void f42cb80(int32_t param_1, uint8_t param_2, uint32_t param_3, int32_t param_4) {
    uint8_t n = 0;
    for (;;) {
        if (param_4 <= (int32_t)n) {
            return;
        }
        int32_t i = (int32_t)f42ce30();
        if (i == -1) {
            return;
        }
        M16(0x02397920u + (uint32_t)i * 0xcu) = (uint16_t)f41f420(param_1, param_2, 0x004fe288u);
        M16(0x02397922u + (uint32_t)i * 0xcu) = (uint16_t)f41f420(param_1, param_2, 0x004fe280u);
        if (param_3 == 0xff) {
            int16_t s = I16(0x02397920u + (uint32_t)i * 0xcu);
            int32_t r = (int32_t)f411ef0();
            M16(0x02397924u + (uint32_t)i * 0xcu) = (uint16_t)(int16_t)(s - 0x300 + (int16_t)(r % 0x600));
            s = I16(0x02397922u + (uint32_t)i * 0xcu);
            r = (int32_t)f411ef0();
            M16(0x02397926u + (uint32_t)i * 0xcu) = (uint16_t)(int16_t)(s - 0x300 + (int16_t)(r % 0x600));
        } else {
            M16(0x02397924u + (uint32_t)i * 0xcu) = (uint16_t)f41f420(param_1, param_3 & 0xff, 0x004fe288u);
            M16(0x02397926u + (uint32_t)i * 0xcu) = (uint16_t)f41f420(param_1, param_3 & 0xff, 0x004fe280u);
        }
        int16_t s2 = (int16_t)f4a02d0(I16(0x02397924u + (uint32_t)i * 0xcu) - I16(0x02397920u + (uint32_t)i * 0xcu),
                                      I16(0x02397926u + (uint32_t)i * 0xcu) - I16(0x02397922u + (uint32_t)i * 0xcu));
        M16(0x02397928u + (uint32_t)i * 0xcu) = (uint16_t)(((int32_t)s2 - 0xc00) & 0xfff);
        M8(0x0239792au + (uint32_t)i * 0xcu) = (uint8_t)((param_1 << 3) | 2);
        n++;
    }
}

/* 0x42cd40  Ghidra FUN_0042cd40  reference: functions/0x42cd40.c */
void f42cd40(uint32_t param_1) {
    /* angle of the slot (x2-x1, y2-y1) minus 0xc00, 12 bits */
    int32_t i = (int32_t)(param_1 & 0xff) * 0xc;
    int16_t s = (int16_t)f4a02d0(I16(0x02397924u + i) - I16(0x02397920u + i),
                                 I16(0x02397926u + i) - I16(0x02397922u + i));
    M16(0x02397928u + i) = (uint16_t)(((int32_t)s - 0xc00) & 0xfff);
}

/* 0x42cdd0  Ghidra FUN_0042cdd0  reference: functions/0x42cdd0.c */
void f42cdd0(int32_t param_1) {
    uint32_t b = (uint32_t)param_1 * 0xcu;
    M16(0x02397920u + b) = 0;
    M16(0x02397922u + b) = 0;
    M16(0x02397924u + b) = 0;
    M16(0x02397926u + b) = 0;
    M16(0x02397928u + b) = 0;
    M8(0x0239792au + b) = 0;
}

/* 0x42ce30  Ghidra FUN_0042ce30  reference: functions/0x42ce30.c */
int32_t f42ce30(void) {
    /* first free slot (flag bits 0..2 of byte +0xa == 0), 0..254, or -1 */
    int32_t i = 0;
    do {
        if ((M8(0x0239792au + (uint32_t)i * 0xcu) & 7) == 0) {
            return i;
        }
        i++;
    } while (i < 0xff);
    return -1;
}

/* 0x42ce70  Ghidra FUN_0042ce70  reference: functions/0x42ce70.c */
void f42ce70(void) {
    /* picks two random slots of a random player that has an active slot with flag 0x1d and drops a
       new unit there (calls 0x42cb80). Ghidra: FUN_0042ce70. */
    int32_t i1 = f4210e0(0, 0x1d, 0);
    int32_t i2 = f4210e0(1, 0x1d, 0);
    int32_t i3 = f4210e0(2, 0x1d, 0);
    int32_t i4 = f4210e0(3, 0x1d, 0);
    if (i1 + i2 + i3 + i4 != 0) {
        uint32_t u5;
        do {
            u5 = f411ef0() & 3u;
            i1 = f4210e0((int32_t)u5, 0x1d, 0);
        } while (i1 == 0);
        do {
            do {
                i1 = (int32_t)f411ef0() % (int32_t)M8(0x02399978u + (uint32_t)M8(0x02378c77u) * 0x144u);
            } while ((U16(0x0237f4eeu + (uint32_t)i1 * 0xcu + u5 * 0x160cu) >> 10) < 0x12);
        } while (((U16(0x0237f4eeu + (uint32_t)i1 * 0xcu + u5 * 0x160cu) >> 10) > 0x1d) ||
                 ((int32_t)U16(0x0237f4f0u + (uint32_t)i1 * 0xcu + u5 * 0x160cu) >> 14) == 1);
        do {
            do {
                i2 = (int32_t)f411ef0() % (int32_t)M8(0x02399978u + (uint32_t)M8(0x02378c77u) * 0x144u);
            } while ((U16(0x0237f4eeu + (uint32_t)i2 * 0xcu + u5 * 0x160cu) >> 10) < 0x12);
        } while (((U16(0x0237f4eeu + (uint32_t)i2 * 0xcu + u5 * 0x160cu) >> 10) > 0x1d) ||
                 ((int32_t)U16(0x0237f4f0u + (uint32_t)i2 * 0xcu + u5 * 0x160cu) >> 14) == 1);
        f42cb80((int32_t)u5, (uint8_t)i1, (uint32_t)i2, 1);
    }
}

/* 0x42cff0  Ghidra FUN_0042cff0  reference: functions/0x42cff0.c */
void f42cff0(int32_t param_1, int32_t param_2, int32_t param_3, int32_t param_4) {
    /* flood of a cell (x = param_2, y = param_3) in map param_1: marks the neighbours that are passable/blocked,
       recursing into the neighbours when param_4 == 0. Layout: a 0x18-byte row per x, 0x160c per player. */
    uint32_t base = (uint32_t)param_1 * 0x160cu + (uint32_t)param_2 * 0x18u;
    uint32_t u4 = M8(0x02380104u + (uint32_t)param_3 + base);
    int bVar3;
    uint32_t uVar5;
    int16_t local1c;
    uint32_t local18 = 0;
    if (u4 < 0xfe) {
        bVar3 = (U16(0x0237f4eeu + u4 * 0xcu + (uint32_t)param_1 * 0x160cu) >> 10) > 5;
    } else {
        bVar3 = 1;
    }
    if (param_3 > 0 && M8(0x02380103u + (uint32_t)param_3 + base) < 0xfe) {
        uVar5 = U16(0x0237f4eeu + (uint32_t)M8(0x02380103u + (uint32_t)param_3 + base) * 0xcu + (uint32_t)param_1 * 0x160cu) >> 10;
        if (uVar5 < 6) {
            local18 = !bVar3;
            if (param_4 == 0) {
                f42cff0(param_1, param_2, param_3 - 1, 1);
            }
        } else if (uVar5 > 0xb) {
            if (uVar5 == 0xc || uVar5 == 0xd || uVar5 == 0xe) {
                local18 = 1;
            }
        } else if (bVar3) {
            local18 = 1;
            if (param_4 == 0) {
                f42cff0(param_1, param_2, param_3 - 1, 1);
            }
        }
    }
    if (param_2 < 0x1f && M8(0x02380104u + (uint32_t)param_3 + base + 0x18u) < 200) {
        uVar5 = U16(0x0237f4eeu + (uint32_t)M8(0x02380104u + (uint32_t)param_3 + base + 0x18u) * 0xcu + (uint32_t)param_1 * 0x160cu) >> 10;
        if (uVar5 < 6) {
            if (!bVar3) local18 |= 2;
            if (param_4 == 0) {
                f42cff0(param_1, param_2 + 1, param_3, 1);
            }
        } else if (uVar5 > 0xb) {
            if (uVar5 == 0xc || uVar5 == 0xd || uVar5 == 0xe) {
                local18 |= 2;
            }
        } else if (bVar3) {
            local18 |= 2;
            if (param_4 == 0) {
                f42cff0(param_1, param_2 + 1, param_3, 1);
            }
        }
    }
    if (param_3 < 0x17 && M8(0x02380105u + (uint32_t)param_3 + base) < 200) {
        uVar5 = U16(0x0237f4eeu + (uint32_t)M8(0x02380105u + (uint32_t)param_3 + base) * 0xcu + (uint32_t)param_1 * 0x160cu) >> 10;
        if (uVar5 < 6) {
            if (!bVar3) local18 |= 4;
            if (param_4 == 0) {
                f42cff0(param_1, param_2, param_3 + 1, 1);
            }
        } else if (uVar5 > 0xb) {
            if (uVar5 == 0xc || uVar5 == 0xd || uVar5 == 0xe) {
                local18 |= 4;
            }
        } else if (bVar3) {
            local18 |= 4;
            if (param_4 == 0) {
                f42cff0(param_1, param_2, param_3 + 1, 1);
            }
        }
    }
    if (param_2 > 0 && M8(0x02380104u + (uint32_t)param_3 + base - 0x18u) < 200) {
        uVar5 = U16(0x0237f4eeu + (uint32_t)M8(0x02380104u + (uint32_t)param_3 + base - 0x18u) * 0xcu + (uint32_t)param_1 * 0x160cu) >> 10;
        if (uVar5 < 6) {
            if (!bVar3) local18 |= 8;
            if (param_4 == 0) {
                f42cff0(param_1, param_2 - 1, param_3, 1);
            }
        } else if (uVar5 > 0xb) {
            if (uVar5 == 0xc || uVar5 == 0xd || uVar5 == 0xe) {
                local18 |= 8;
            }
        } else if (bVar3) {
            local18 |= 8;
            if (param_4 == 0) {
                f42cff0(param_1, param_2 - 1, param_3, 1);
            }
        }
    }
    if (u4 < 0xfe && (U16(0x0237f4eeu + u4 * 0xcu + (uint32_t)param_1 * 0x160cu) >> 10) < 0xc) {
        local1c = bVar3 ? 6 : 0;
        int8_t cVar1 = I8(0x00519274u + local18 * 2u);
        int8_t cVar2 = I8(0x00519275u + local18 * 2u);
        if (u4 < 200) {
            uint32_t a = 0x0237f4eeu + u4 * 0xcu + (uint32_t)param_1 * 0x160cu;
            uint32_t b = 0x0237f4f0u + u4 * 0xcu + (uint32_t)param_1 * 0x160cu;
            M16(a) = (uint16_t)(M16(a) & 0x3ff);
            M16(a) = (uint16_t)(M16(a) | (uint16_t)((int32_t)(local1c + cVar1) * 0x400));
            M16(b) = (uint16_t)(M16(b) & 0xcfff);
            M16(b) = (uint16_t)(M16(b) | ((((uint32_t)(int32_t)cVar2) & 3u) << 12));
            if ((M16(b) & 0xc000) == 0) {
                f449a90(param_1, u4);
            }
        }
    }
}

/* 0x42d5f0  Ghidra FUN_0042d5f0  reference: functions/0x42d5f0.c */
void f42d5f0(void) {
}

/* 0x42d600  Ghidra FUN_0042d600  reference: functions/0x42d600.c */
void f42d600(int32_t param_1) {
    /* maps 4 bytes of a per-player block through the table at 0x5192bc */
    for (int32_t i = 0; i < 4; i++) {
        uint32_t a = 0x02399886u + (uint32_t)param_1 * 0x144u + (uint32_t)i;
        M8(a) = M8(0x005192bcu + (uint32_t)(int32_t)(int8_t)M8(a));
    }
}

/* 0x42d650  Ghidra FUN_0042d650  reference: functions/0x42d650.c */
int32_t f42d650(int32_t param_1) {
    /* sum over the slot lists of player param_1: list A (0x237ff01 chain) and list B (0x237f48c chain) */
    int32_t sum = 0;
    uint32_t base = (uint32_t)param_1 * 0x160cu;
    uint32_t c = M8(0x0237f493u + base);
    while (c != 0xff) {
        sum += I16(0x00534f88u + (uint32_t)(U16(0x0237ff02u + c * 0x24u + base) >> 10) * 2u);
        c = M8(0x0237ff01u + c * 0x24u + base);
    }
    c = M8(0x0237f48cu + base);
    while (c != 0xff) {
        uint32_t k = (uint32_t)U16(0x0237f4eeu + c * 0xcu + base) >> 10;
        if (k < 0x1e || k > 0x21) {
            sum += ((I16(0x00534f88u + k * 2u) * 100 * (int32_t)M8(0x0237f4f2u + c * 0xcu + base))
                    / (int32_t)M8(0x0053516cu + k)) / 100;
        }
        c = M8(0x0237f4edu + c * 0xcu + base);
    }
    return sum;
}

/* 0x42d790  Ghidra FUN_0042d790  reference: functions/0x42d790.c */
void f42d790(uint32_t param_1, uint32_t param_2) {
    uint32_t src = param_1, dst = param_2;
    /* copies at most 15 characters and NUL-terminates; the 16th byte is forced to 0 */
    for (uint32_t i = 0;; i++) {
        if (i > 0xf) {
            M8(dst - 1) = 0;
            return;
        }
        uint8_t c = M8(src);
        M8(dst) = c;
        src++;
        dst++;
        if (c == 0) {
            return;
        }
    }
}

/* 0x42d800  Ghidra FUN_0042d800  reference: functions/0x42d800.c */
void f42d800(void) {
    /* string constant 0x518f4c passed to the library routine at 0x4d2e72 */
    f4d2e72(0x00518f4cu);
}

/* 0x42d810  Ghidra FUN_0042d810  reference: functions/0x42d810.c */
void f42d810(void) {
    /* registers the code label 0x42d820 with the library routine at 0x4b7f5b */
    f4b7f5b(0x0042d820u);
}

/* 0x42d840  Ghidra FUN_0042d840  reference: functions/0x42d840.c */
void f42d840(void) {
    /* constructs the global byte queue; the allocator byte is a stack local (scratch 0x2600040) */
    f42ef00(0x53c3d0u, 0x02600040u);
}

/* 0x42d860  Ghidra FUN_0042d860  reference: functions/0x42d860.c */
void f42d860(void) {
    f4b7f5b(0x0042d870u);
}

/* 0x42d880  Ghidra FUN_0042d880  reference: functions/0x42d880.c */
void f42d880(uint32_t self) {
    /* queue of 0x1000-byte blocks at self: pops entries and frees finished blocks (library free) */
    int32_t iVar1 = (int32_t)M32(self + 0x2cu);
    while (iVar1 != 0) {
        int32_t iVar3 = (int32_t)M32(self + 0xcu) + 1;
        M32(self + 0xcu) = (uint32_t)iVar3;
        M32(self + 0x2cu) = (uint32_t)(iVar1 - 1);
        if (iVar1 - 1 == 0 || iVar3 == (int32_t)M32(self + 8u)) {
            uint32_t puVar2 = M32(self + 0x10u);
            M32(self + 0x10u) = puVar2 + 4u;
            f4d2b68(M32(puVar2));
            if (M32(self + 0x2cu) == 0) {
                M32(self + 4u) = 0;
                M32(self + 8u) = 0;
                M32(self + 0xcu) = 0;
                M32(self + 0x10u) = 0;
                M32(self + 0x14u) = 0;
                M32(self + 0x18u) = 0;
                M32(self + 0x1cu) = 0;
                M32(self + 0x20u) = 0;
                f4d2b68(M32(self + 0x24u));
            } else {
                iVar1 = (int32_t)M32(M32(self + 0x10u));
                M32(self + 4u) = (uint32_t)iVar1;
                M32(self + 8u) = (uint32_t)iVar1 + 0x1000u;
                M32(self + 0xcu) = (uint32_t)iVar1;
            }
        }
        iVar1 = (int32_t)M32(self + 0x2cu);
    }
}

/* 0x42d920  Ghidra FUN_0042d920  reference: functions/0x42d920.c */
void f42d920(uint32_t self) {
    /* constructor of the window helper at self: vtable, two flags and the brush (library calls) */
    f4d35c3();
    M32(self) = 0x004edc28u;
    M32(0x0053c374u) = 0;
    M32(self + 0x3cu) = 0;
    M32(0x0053c3c4u) = 0;
    M32(0x0053c3c8u) = 0;
    M32(0x0053c510u) = CreateBrushIndirect(0x0053c3c4u);
}

/* 0x42d960  Ghidra FUN_0042d960  reference: functions/0x42d960.c */
void f42d960(uint32_t self, uint8_t param_1) {
    f42d980(self);
    if ((param_1 & 1) != 0) {
        f4d2b68(self);
    }
}

/* 0x42d980  Ghidra FUN_0042d980  reference: functions/0x42d980.c */
void f42d980(uint32_t self) {
    M32(self) = 0x004edc28u;
    DeleteObject(M32(0x0053c510u));
    CWnd_dtor(self);
}

/* 0x42d9b0  Ghidra FUN_0042d9b0  reference: functions/0x42d9b0.c */
uint32_t f42d9b0(void) {
    /* message pump: drains the queue; WM_QUIT (0x12) ends it. Scratch MSG at arena 0x2600000
       (not game memory: the host structure of PeekMessageA). */
    int32_t iv = PeekMessageA(0x02600000u, 0, 0, 0, 1);
    for (;;) {
        if (iv == 0) {
            f4b8eaa(0x300, 0x300);
            return 1;
        }
        if (M32(0x02600004u) == 0x12) {
            break;
        }
        if (M32(0x02600004u) == 0x1c) {
            M32(0x0051a62cu) = M32(0x02600008u);
        }
        DispatchMessageA(0x02600000u);
        iv = PeekMessageA(0x02600000u, 0, 0, 0, 1);
    }
    M32(0x0053c374u) = 1;
    return 0;
}

/* 0x42da40  Ghidra FUN_0042da40  reference: functions/0x42da40.c */
uint32_t f42da40(uint32_t self, int32_t param_1, int32_t param_2) {
    /* creates (once) the game window and sets up cursor, system colours and keyboard state.
       Scratch host structures: 0x2600050 colours, 0x2600100 OSVERSIONINFO, 0x2600200 keyboard state. */
    int32_t iv1 = GetSystemMetrics(0);
    int32_t iv2 = GetSystemMetrics(1);
    int32_t local19c = iv2;
    int32_t local198;
    if (param_1 == 0 && param_2 == 0) {
        param_1 = iv1;
    } else {
        iv2 = GetSystemMetrics(7);
        param_1 = param_1 + iv2 * 2;
        local198 = GetSystemMetrics(8);
        iv2 = GetSystemMetrics(4);
        iv2 = iv2 + param_2 + local198 * 2;
    }
    if (M32(self + 0x1cu) == 0) {
        uint32_t uVar3 = f4d476e(3, 0, M32(0x0053c510u), 0);
        iv1 = (int32_t)f4d3f6c(0, uVar3, 0x00519fbcu, 0x90000000u, (uint32_t)((iv1 - param_1) / 2),
                               (uint32_t)((local19c - iv2) / 2), (uint32_t)param_1, (uint32_t)iv2, 0, 0, 0);
        if (iv1 == 0) {
            return 0;
        }
    }
    M32(0x02600058u) = GetSysColor(5);
    M32(0x02600050u) = 5;
    M32(0x02600054u) = 0;
    SetSysColors(1, 0x02600050u, 0x02600054u);
    MoveWindow(M32(self + 0x1cu), 0, 0, (uint32_t)param_1, (uint32_t)iv2, 1);
    SetSysColors(1, 0x02600050u, 0x02600058u);
    SystemParametersInfoA(0x11, 0, 0, 0);
    M32(0x0053c50cu) = M32(self + 0x1cu);
    M32(0x0053c3c0u) = LoadCursorA(0, 0x7f00);
    SetCursor(M32(0x0053c3c0u));
    M32(0x02600100u) = 0x94;
    if (GetVersionExA(0x02600100u) == 1) {
        uint32_t platform = M32(0x02600110u);
        if (platform == 1) {
            if (GetKeyboardState(0x02600200u) == 1) {
                M8(0x02600290u) |= 1;
                SetKeyboardState(0x02600200u);
                return 1;
            }
        } else if (platform == 2) {
            if (GetKeyboardState(0x02600200u) == 1 && M8(0x02600290u) != 1) {
                keybd_event(0x90, 'E', 1, 0);
                keybd_event(0x90, 'E', 3, 0);
            }
        }
    }
    return 1;
}

/* 0x42e000  Ghidra FUN_0042e000  reference: functions/0x42e000.c */
uint8_t f42e000(void) {
    /* pops one byte from a queue of 0x1000-byte blocks (list at 0x53c3e0); returns 0 when empty */
    if (M32(0x0053c3fcu) == 0) {
        return 0;
    }
    uint8_t v = M8(M32(0x0053c3dcu));
    M32(0x0053c3dcu) += 1;
    M32(0x0053c3fcu) -= 1;
    if (M32(0x0053c3fcu) == 0 || M32(0x0053c3dcu) == M32(0x0053c3d8u)) {
        uint32_t blk = M32(M32(0x0053c3e0u));
        M32(0x0053c3e0u) += 4;
        f4d2b68(blk);
        if (M32(0x0053c3fcu) == 0) {
            M32(0x0053c3dcu) = 0;
            M32(0x0053c3ecu) = 0;
            M32(0x0053c3d4u) = 0;
            M32(0x0053c3d8u) = 0;
            M32(0x0053c3e0u) = 0;
            M32(0x0053c3e4u) = 0;
            M32(0x0053c3e8u) = 0;
            M32(0x0053c3f0u) = 0;
            f4d2b68(M32(0x0053c3f4u));
            return v;
        }
        M32(0x0053c3d4u) = M32(M32(0x0053c3e0u));
        M32(0x0053c3d8u) = M32(0x0053c3d4u) + 0x1000u;
        M32(0x0053c3dcu) = M32(0x0053c3d4u);
    }
    return v;
}

/* 0x42e100  Ghidra FUN_0042e100  reference: functions/0x42e100.c, written from procedure_assembly.
 * Empties the byte queue at 0x53c3d0 (the text typed so far): it constructs an empty local queue and assigns it
 * to the global one. The assignment is inlined MSVC deque code: copy the other queue's bytes over the front and
 * remove the rest, or append when the other queue is longer. With an empty local queue only the removal runs.
 * The iterators on the stack live in a scratch frame here (FR + the offset from ESP). */
#define FR 0x26fd000u
#define Q  0x53c3d0u     /* the global queue object; +4 front iterator, +0x14 back iterator, +0x2c count */
void f42f550(uint32_t self);
void f42f560(uint32_t self, uint32_t src);
uint32_t f42f580(uint32_t self, uint32_t result, int32_t n);
int32_t f42f5f0(uint32_t self, uint32_t other);
void f42f6a0(uint32_t self, int32_t n);
void f42f740(uint32_t result, uint32_t a_f, uint32_t a_l, uint32_t a_c, uint32_t a_n, uint32_t b_f, uint32_t b_l,
             uint32_t b_c, uint32_t b_n, uint32_t c_f, uint32_t c_l, uint32_t c_c, uint32_t c_n);
void f42f7c0(uint32_t result, uint32_t a_f, uint32_t a_l, uint32_t a_c, uint32_t a_n, uint32_t b_f, uint32_t b_l,
             uint32_t b_c, uint32_t b_n, uint32_t c_f, uint32_t c_l, uint32_t c_c, uint32_t c_n);
void f42f840(uint32_t self);
void f42f870(uint32_t self);
uint32_t f42f8a0(uint32_t self, uint32_t value);
void f42ef30(uint32_t self);
void f42f2c0(uint32_t self);
static void it_load(uint32_t to, uint32_t from) {
    M32(to) = M32(from); M32(to + 4) = M32(from + 4); M32(to + 8) = M32(from + 8); M32(to + 12) = M32(from + 12);
}
void f42e100(void) {
    uint32_t p, limit, i;
    f42ef00(FR + 0x80, FR + 0x43);                 /* the local queue */
    p = FR + 0x80;
    f42f550(FR + 0x70);
    limit = M32(0x53c3fc);
    if (M32(p + 0x2c) <= limit) {
        uint32_t end, src, dst, before, after, n;
        f42f560(FR + 0x44, p + 0x14);
        f42f560(FR + 0x5c, p + 4);
        end = M32(FR + 0x4c);                      /* local back: cur */
        it_load(FR + 0x10, Q + 4);                 /* destination: front of the global queue */
        it_load(FR + 0x20, FR + 0x44);
        M32(FR + 0x2c) = M32(FR + 0x50);
        it_load(FR + 0x30, FR + 0x5c);             /* source: front of the local queue */
        M32(FR + 0x28) = end;
        if (M32(FR + 0x38) != end) {
            src = M32(FR + 0x38);
            do {
                M8(M32(FR + 0x18)) = M8(src);
                f42f870(FR + 0x10);
                f42f840(FR + 0x30);
                src = M32(FR + 0x38);
            } while (src != end);
        }
        dst = M32(FR + 0x18);
        M32(FR + 0x70) = M32(FR + 0x10); M32(FR + 0x74) = M32(FR + 0x14);
        M32(FR + 0x78) = dst;            M32(FR + 0x7c) = M32(FR + 0x1c);
        it_load(FR + 0x30, FR + 0x70);             /* where the copy stopped */
        it_load(FR + 0x10, Q + 0x14);              /* back of the global queue */
        after = f42f5f0(FR + 0x10, FR + 0x30);
        it_load(FR + 0x20, Q + 4);
        before = f42f5f0(FR + 0x30, FR + 0x20);
        it_load(FR + 0x20, Q + 0x14);
        M32(FR + 0x58) = before;
        n = f42f5f0(FR + 0x20, FR + 0x10);
        if (before < n) {                          /* move the front up and drop bytes there */
            f42f740(FR + 0x20, M32(Q + 4), M32(Q + 8), M32(Q + 0xc), M32(Q + 0x10),
                    M32(FR + 0x30), M32(FR + 0x34), M32(FR + 0x38), M32(FR + 0x3c),
                    M32(FR + 0x10), M32(FR + 0x14), M32(FR + 0x18), M32(FR + 0x1c));
            for (i = after; i != 0; i--)
                f42ef30(Q);
        } else {                                   /* move the back down and drop bytes there */
            f42f7c0(FR + 0x20, M32(FR + 0x10), M32(FR + 0x14), M32(FR + 0x18), M32(FR + 0x1c),
                    M32(Q + 0x14), M32(Q + 0x18), M32(Q + 0x1c), M32(Q + 0x20),
                    M32(FR + 0x30), M32(FR + 0x34), M32(FR + 0x38), M32(FR + 0x3c));
            for (i = after; i != 0; i--)
                f42f2c0(Q);
            before = M32(FR + 0x58);
        }
        if (before != 0) {
            it_load(FR + 0x20, Q + 4);
            f42f580(FR + 0x20, FR + 0x44, (int32_t)before);
        }
    } else {
        uint32_t cur, stop, src, dst, back, node, block_end;
        f42f560(FR + 0x20, p + 4);
        it_load(FR + 0x30, FR + 0x20);
        f42f6a0(FR + 0x30, (int32_t)limit);        /* the first byte past the limit */
        cur = M32(p + 0xc);
        M32(FR + 0x44) = M32(p + 4); M32(FR + 0x48) = M32(p + 8); M32(FR + 0x50) = M32(p + 0x10);
        it_load(FR + 0x10, Q + 4);
        M32(FR + 0x5c) = M32(FR + 0x44); M32(FR + 0x60) = M32(FR + 0x48); M32(FR + 0x68) = M32(FR + 0x50);
        M32(FR + 0x64) = cur;
        stop = M32(FR + 0x38);
        dst = M32(FR + 0x18);
        if (cur != stop) {
            src = cur;
            do {
                M8(dst) = M8(src);
                f42f870(FR + 0x10);
                f42f840(FR + 0x5c);
                src = M32(FR + 0x64);
                dst = M32(FR + 0x18);
            } while (src != stop);
        }
        back = M32(p + 0x1c);
        M32(FR + 0x70) = M32(FR + 0x10); M32(FR + 0x78) = dst;
        M32(FR + 0x48) = M32(FR + 0x10); M32(FR + 0x50) = dst;
        M32(FR + 0x44) = Q;
        M32(FR + 0x4c) = M32(FR + 0x14);
        M32(FR + 0x54) = M32(FR + 0x1c);
        M32(FR + 0x74) = M32(FR + 0x14);
        block_end = M32(FR + 0x34);
        for (i = 0; i < 20; i += 4) M32(FR + 0x5c + i) = M32(FR + 0x44 + i);   /* the appending iterator */
        node = M32(FR + 0x3c);
        M32(FR + 0x7c) = M32(FR + 0x1c);
        M32(FR + 0x28) = back;
        M32(FR + 0x44) = M32(FR + 0x30);
        if (stop != back) {
            src = stop;
            do {
                f42f8a0(FR + 0x5c, src);
                src++;
                if (src == block_end) {
                    src = M32(node + 4);
                    node += 4;
                    block_end = src + 0x1000;
                }
            } while (src != M32(FR + 0x28));
        }
    }
    f42d880(FR + 0x80);
}

/* 0x42e710  Ghidra FUN_0042e710  reference: functions/0x42e710.c */
void f42e710(uint32_t param_1, uint32_t param_2, uint32_t param_3) {
    if (M32(0x00519fb8u) == 0xffffffffu) {
        M32(0x0053c514u) = 1;
    }
    M32(0x02219b10u) = param_2;
    M32(0x02219b0cu) |= 1u;
    M32(0x02219b14u) = param_3;
    f499d30();
    M8(0x0053c409u) |= 3;
    f4d394b();
}

/* 0x42e850  Ghidra FUN_0042e850  reference: functions/0x42e850.c */
void f42e850(uint32_t param_1, uint32_t param_2, uint32_t param_3) {
    if (M32(0x02219b04u) != 2 && (M32(0x02219b0cu) & 2u) != 0) {
        M32(0x02219b14u) = param_3;
        M32(0x02219b0cu) &= 0xfffffffdu;
        M32(0x02219b10u) = param_2;
        f49a1f0();
        M8(0x0053c40au) &= 0xfd;
        M32(0x02219b04u) = 0;
        M32(0x02219b18u) = 0;
        M32(0x02219b1cu) = 0;
        f42ea50();
        ReleaseCapture();
    }
    f4d394b();
}

/* 0x42e9b0  Ghidra FUN_0042e9b0  reference: functions/0x42e9b0.c */
void f42e9b0(uint32_t param_1, uint32_t param_2) {
    /* moves the mouse to (param_1, param_2) by a relative event after switching the mouse acceleration off.
       Scratch structures live at arena 0x2600010.. (host memory of SystemParametersInfoA). */
    M32(0x02600020u) = 0;
    M32(0x02600024u) = 0;
    M32(0x02600028u) = 0;
    SystemParametersInfoA(3, 0, 0x02600010u, 0);
    SystemParametersInfoA(4, 0, 0x02600020u, 2);
    mouse_event(0x8000, 0, 0, 0, 0);
    mouse_event(1, param_1, param_2, 0, 0);
    SystemParametersInfoA(4, 0, 0x02600010u, 2);
}

/* 0x42ea50  Ghidra FUN_0042ea50  reference: functions/0x42ea50.c */
void f42ea50(void) {
    /* restores the cursor saved in 0x53c508 (SetCursor is a Win32 call, see the declaration) */
    if (M32(0x0053c508u) != 0) {
        M32(0x0053c508u) = SetCursor(M32(0x0053c508u));
    }
}

