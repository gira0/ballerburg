/* P9.03: C skeleton. Write the bodies; keep the signatures unless the explanation says otherwise.
   Reference: extracted_out/decomp/functions/<address>.c (Ghidra). Original bugs keep their
   code and carry an ORIGINAL BUG comment (docs/original-bugs.md). */
#include "arena.h"
#include "protos.h"
#include <string.h>

/* Indirect call through a dword of the original (target not modelled yet, see notes). */
void icall_void(uint32_t target);
/* Callees outside this module (other P9 modules and the original's helpers): their prototypes. */
void f405670(int32_t a, int32_t b, int32_t c, uint16_t d);
void f449390(uint32_t a);
void f4494f0(int32_t a);
void f422560(int32_t a, uint32_t b);
void f4185d0(int32_t a, uint32_t b);
void f4a7480(uint32_t a);
void f4a5870(int32_t a, uint32_t b, int32_t c);
void f44a840(int32_t a, int32_t b);
void f44a550(int32_t a, int32_t b);
void f406e60(int32_t a, int32_t b, int32_t c, int32_t d, int32_t e, int32_t f, int32_t g, int32_t h);
int16_t f4a02d0(int32_t a, int32_t b);
void f498cc0(int32_t a);
void f4861f0(void);
uint32_t f411ef0(void);
int8_t f4210e0(int32_t a, int32_t b, int32_t c);
int16_t f401820(uint32_t a);
void f483460(int32_t a);
int16_t f4185a0(int32_t a);
int32_t f4220b0(int32_t a);
int32_t f41a300(int32_t a);
int32_t f41c6a0(int32_t a);
int32_t f41aff0(int32_t a);
int32_t f418e80(int32_t a);
int32_t f4b8183(uint32_t a, uint32_t b);
int32_t f4b8de7(int32_t a, uint32_t b, uint32_t c);
int32_t f4b9cf0(uint32_t a, uint32_t b);
void f4b7f9c(int32_t a);
void f411660(int32_t a, uint32_t b, uint32_t c);
void f411780(int32_t a, uint32_t b, uint32_t c);

void f403630(uint32_t a, uint32_t b, uint32_t c, uint32_t d, uint32_t e, uint32_t f);
void f402f30(uint32_t a, uint32_t b, uint32_t c, uint32_t d, uint32_t e, uint32_t f);
uint32_t f401540(uint32_t a, uint32_t b, uint32_t c);
void f483320(uint32_t a, uint32_t b, uint32_t c, uint32_t d);
void f406220(uint32_t a, uint32_t b);
void f423f10(uint32_t a, uint32_t b);
void f4182f0(uint32_t a);
void f4857c0(void);
void f485ba0(void);
void f42a6a0(void);
void f42cd40(uint32_t a);
void f4275e0(uint32_t a);
void f418fc0(uint32_t a);
uint32_t f418c20(uint32_t a, uint32_t b, uint32_t c);
void f41f9d0(uint32_t a);
void f41fde0(uint32_t a);
void f422960(uint32_t a, uint32_t b);
void f4241f0(uint32_t a, uint32_t b);
void f419af0(uint32_t a);
void f41f780(uint32_t a);
void f426fa0(uint32_t a);
void f421380(void);

/* 0x411af0  Ghidra FUN_00411af0  reference: functions/0x411af0.c */
void f411af0(void) {
    /* ORIGINAL BUG (docs/original-bugs.md, 0x411af0 settings_load): a word longer than the 1000-byte buffer
       is not limited. The arena model has no stack, so this is not reproduced. Kept as a note. */
    /* read the settings file (settings.dat) line by line into the options (P1.18b, 0x411af0).
       The original's 1000-byte stack buffer local_3e8 is an arena scratch area here (0x26fe000, unused). */
    uint32_t buf = 0x26fe000;
    int32_t iVar1 = f4b8183(0x5191d8, 0x519270);
    int32_t iVar2;
    if (iVar1 != 0) {
        for (;;) {
            iVar2 = f4b8de7(iVar1, 0x519104, buf);
            if (iVar2 < 1) {
                break;
            }
            iVar2 = f4b9cf0(buf, 0x519264);
            if (iVar2 == 0) {
                f411660(iVar1, buf, 0x51a634);
                M32(0x51a640) = M32(0x51a634);
            } else {
                iVar2 = f4b9cf0(buf, 0x519258);
                if (iVar2 == 0) {
                    f411660(iVar1, buf, 0x51a638);
                } else {
                    iVar2 = f4b9cf0(buf, 0x519248);
                    if (iVar2 == 0) {
                        f411660(iVar1, buf, 0x518e34);
                    } else {
                        iVar2 = f4b9cf0(buf, 0x519238);
                        if (iVar2 == 0) {
                            f411660(iVar1, buf, 0x518e30);
                        } else {
                            iVar2 = f4b9cf0(buf, 0x51922c);
                            if (iVar2 == 0) {
                                f411660(iVar1, buf, 0x518e2c);
                            } else {
                                iVar2 = f4b9cf0(buf, 0x51921c);
                                if (iVar2 == 0) {
                                    f411780(iVar1, buf, 0x239ab9b);
                                } else {
                                    iVar2 = f4b9cf0(buf, 0x51920c);
                                    if (iVar2 == 0) {
                                        f411780(iVar1, buf, 0x239ab9c);
                                    } else {
                                        iVar2 = f4b9cf0(buf, 0x519200);
                                        if (iVar2 == 0) {
                                            f411780(iVar1, buf, 0x239ab9a);
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
        f4b7f9c(iVar1);
    }
}

/* 0x411ce0  Ghidra FUN_00411ce0  reference: functions/0x411ce0.c */
void f411ce0(int32_t param_1) {
    /* screen_size_apply: width -> height and size classes (P1.18b, 0x411ce0). */
    if (param_1 < 0x501) {
        if (param_1 != 0x500) {
            if (param_1 != 0x280) {
                if (param_1 == 800) {
                    M32(0x51a638) = 600;
                    M32(0x2191e70) = 0;
                    M32(0x2191e74) = 1;
                    M32(0x2191e78) = 2;
                    goto db6;
                }
                if (param_1 == 0x400) {
                    M32(0x51a638) = 0x300;
                    M32(0x2191e74) = 2;
                    goto dae;
                }
            }
            goto d65;
        }
        M32(0x51a638) = 0x400;
        M32(0x2191e74) = 3;
    } else if (param_1 == 0x640) {
        M32(0x51a638) = 0x4b0;
        M32(0x2191e74) = 4;
    } else {
        if (param_1 != 0x800) goto d65;
        M32(0x51a638) = 0x600;
        M32(0x2191e74) = 5;
    }
dae:
    M32(0x2191e70) = 2;
    M32(0x2191e78) = 0;
    goto db6;
d65:
    M32(0x51a638) = 0x1e0;
    M32(0x2191e70) = 0;
    M32(0x2191e74) = 0;
    M32(0x2191e78) = 2;
db6:
    M32(0x2219b24) = M32(0x51a638);
    M32(0x51a634) = (uint32_t)param_1;
    M32(0x2219b20) = (uint32_t)param_1;
    if (M32(0x518e44) == 0) {
        /* Indirect jump through dword 0x518e4c (Ghidra: "treating indirect jump as call").
           Target is not known; see notes/P9.03 (open). */
        icall_void(M32(0x518e4c));
    }
}

/* 0x411de0  Ghidra FUN_00411de0  reference: functions/0x411de0.c */
void f411de0(void) {
    /* screen_mode_pick (P1.18b). The SEH frame of the original is compiler scaffolding and is not kept. */
    int32_t i1, i2;
    for (i1 = 0; i1 <= 1; i1++) {
        for (i2 = 0; i2 < 6; i2++) {
            if (M32(0x218fdcc + 4 * (uint32_t)(i1 + i2 * 2)) == 1) {
                M32(0x51a640) = M32(0x51a644 + 4 * (uint32_t)i2);
                M32(0x518e2c) = (i1 != 0) ? 0x20 : 0x10;
                f411ce0((int32_t)M32(0x51a640));
                return;
            }
        }
    }
}

/* 0x411e90  Ghidra FUN_00411e90  reference: functions/0x411e90.c */
void f411e90(void) {
    return;
}

/* 0x411ee0  Ghidra FUN_00411ee0  reference: functions/0x411ee0.c */
void f411ee0(uint32_t param_1) {
    M32(0x53c3b8) = param_1;
}

/* 0x411ef0  Ghidra FUN_00411ef0  reference: functions/0x411ef0.c */
uint32_t f411ef0(void) {
    M32(0x53c3b8) = M32(0x53c3b8) * 0x343fd + 0x269ec3;
    return (M32(0x53c3b8) >> 16) & 0x7fff;
}

/* 0x411f20  Ghidra FUN_00411f20  reference: functions/0x411f20.c */
void f411f20(uint32_t param_1) {
    /* sound/wind table setup for the current player (P1.18b, 0x411f20). */
    int32_t local_1c, local_24, local_14, local_c, iVar4, iVar5, iVar7;
    uint32_t local_10, uVar6, uVar8;
    int16_t sVar2, sVar3;
    uint8_t bVar1;
    uint32_t c77 = (uint32_t)M8(0x2378c77) * 0x144;
    for (local_1c = 0; local_1c < 0x200; local_1c++) {
        M16(0x239ad40 + (uint32_t)local_1c * 2) = (uint16_t)(int16_t)(
            (((int32_t)(int16_t)M16(M32(0x2385498) + (uint32_t)local_1c * 2)) << 0xc) /
             (int32_t)(int16_t)M16(M32(0x2385498) + 0x800 + (uint32_t)local_1c * 2));
    }
    M8(0x2399946 + c77) = 0x3c;
    local_10 = (uint32_t)(int32_t)(int16_t)M16(0x239996e + c77);
    uVar8 = (uint32_t)M8(0x2399970 + c77);
    iVar5 = (int32_t)((((uint64_t)M8(0x2399946 + c77)) << 0xc) / 0x168);
    bVar1 = M8(0x2399971 + c77);
    M32(0x2378c54) = 0;
    switch (M8(0x2399975 + c77)) {
    case 0:
        M32(0x2378c58) = 0;
        break;
    case 1:
        M32(0x2378c58) = 0;
        break;
    case 2:
        M32(0x2378c58) = 0x800;
        break;
    case 3:
        M32(0x2378c58) = 0x1800;
        break;
    case 4:
        M32(0x2378c58) = 0;
        break;
    }
    M32(0x534e78) = 0x7fffffff;
    M32(0x534e7c) = 0x7fffffff;
    f412230((int32_t)param_1);
    if (bVar1 == 0) {
        if (uVar8 == 0) {
            local_24 = 0;
            local_14 = 0;
        } else {
            local_24 = (int32_t)(((int32_t)M32(0x534ed8 + uVar8 * 4) *
                        (int32_t)(int16_t)M16(M32(0x2385498) + ((local_10 + 0x400) & 0xfff) * 2)) >> 12);
            local_14 = (int32_t)(((int32_t)M32(0x534ed8 + uVar8 * 4) *
                        (int32_t)(int16_t)M16(M32(0x2385498) + local_10 * 2)) >> 12);
        }
        for (local_1c = 0; local_1c < 0x100; local_1c++) {
            M32(0x2384c60 + (uint32_t)local_1c * 8) = (uint32_t)local_24;
            M32(0x2384c64 + (uint32_t)local_1c * 8) = (uint32_t)local_14;
        }
    } else {
        local_1c = 0;
        do {
            uVar6 = f411ef0();
            local_c = (int32_t)M32(0x534ec0 + (uint32_t)bVar1 * 4) + (int32_t)(uVar6 & 0x1f) + local_1c;
            if (0xf6 < local_c) {
                local_c = 0x100;
            }
            iVar7 = (int32_t)f411ef0();
            local_10 = (uint32_t)((int32_t)((int32_t)local_10 + iVar7 % (iVar5 * 2 + 1)) - iVar5) & 0xfff;
            sVar2 = (int16_t)M16(M32(0x2385498) + ((local_10 + 0x400) & 0xfff) * 2);
            iVar7 = (int32_t)M32(0x534ed8 + uVar8 * 4);
            sVar3 = (int16_t)M16(M32(0x2385498) + local_10 * 2);
            iVar4 = (int32_t)M32(0x534ed8 + uVar8 * 4);
            for (; local_1c < local_c; local_1c++) {
                M32(0x2384c60 + (uint32_t)local_1c * 8) = (uint32_t)((iVar7 * (int32_t)sVar2) >> 12);
                M32(0x2384c64 + (uint32_t)local_1c * 8) = (uint32_t)((iVar4 * (int32_t)sVar3) >> 12);
            }
        } while (local_1c < 0x100);
    }
    M32(0x2399868) = 0;
    M32(0x239986c) = 0;
}

/* 0x412230  Ghidra FUN_00412230  reference: functions/0x412230.c */
void f412230(int32_t param_1) {
    /* range_tables_init (P1.18b): clear the height grid, find per weapon type the power that reaches 40960.
       Types of DAT_023b4352/4356 are taken as 16-bit (the explanation does not give them). */
    int32_t i, k;
    uint32_t local_1c;
    uint32_t uVar2, uVar4;
    uint16_t local_6;
    int32_t local_30, local_18, local_14;
    int16_t local_22, local_e, local_26;
    int32_t iVar3;
    M32(0x2398518) = (uint32_t)param_1;
    for (i = 0; i < 0x4000; i++) {
        M16((uint32_t)param_1 + (uint32_t)i * 2) = 0;
    }
    for (i = 0; i < 0x100; i++) {
        M32(0x2384c60 + (uint32_t)i * 8) = 0;
        M32(0x2384c64 + (uint32_t)i * 8) = 0;
    }
    for (k = 0; k < 0x12; k++) {
        local_1c = 0x1a2;
        if (k == 0x11 || k == 0xe) {
            local_1c = 0x302;
        }
        uVar4 = (uint32_t)M8(0x5352ac + (uint32_t)k * 2) * 0xb;
        uVar2 = (uint32_t)M8(0x5352ad + (uint32_t)k * 2) * 0xb;
        if (local_1c < uVar4 || uVar2 < local_1c) {
            if (uVar4 < local_1c) {
                if (local_1c < uVar2) {
                    local_6 = (uint16_t)((uVar4 + uVar2) / 2);
                } else {
                    local_6 = (uint16_t)uVar2;
                }
            } else {
                local_6 = (uint16_t)uVar4;
            }
        } else {
            local_6 = (uint16_t)local_1c;
        }
        local_22 = 10;
        local_e = 10;
        local_18 = 50000;
        local_26 = 6;
        local_14 = 7000;
        for (i = 0; i < 10; i++) {
            f406e60(k + 0x22, (int32_t)local_22, 0, -10, -31200, 0, (int32_t)local_6, 0);
            local_30 = 1;
            if (((M32(0x23b4358) >> 0x1c) & 4U) != 4) {
                local_30 = (int32_t)M16(0x23b4356) + 0x79e0;
            }
            {
                uint32_t d = 0xa000u - (uint32_t)local_30;
                uint32_t sg = (uint32_t)((int32_t)d >> 31);
                if ((int32_t)((d ^ sg) - sg) < local_18) {
                    local_e = local_22;
                    local_18 = (int32_t)((d ^ sg) - sg);
                }
            }
            if (local_30 == 1) {
                local_30 = local_14;
                local_22 = (int16_t)(((int32_t)local_26 + (int32_t)local_22) / 2);
            } else if (local_30 == local_14 || i == 0) {
                local_26 = local_22;
                local_22 = (int16_t)(((int32_t)local_22 * 39000) / local_30);
            } else {
                iVar3 = (int32_t)local_26;
                local_26 = local_22;
                local_22 = (int16_t)(local_22 + (int16_t)((((int32_t)local_22 - iVar3) * (0xa000 - local_30)) / (local_30 - local_14)));
            }
            local_14 = local_30;
            if (0x7f < local_22) {
                local_22 = 0x7f;
            }
        }
        M8(0x2399d20 + (uint32_t)k) = (uint8_t)local_e;
    }
    for (i = 0; i < 0x100; i++) {
        M32(0x2384c60 + (uint32_t)i * 8) = 0x200;
        M32(0x2384c64 + (uint32_t)i * 8) = 0;
    }
    for (k = 0; k < 0x12; k++) {
        local_1c = 0x1a2;
        if (k == 0x11 || k == 0xe) {
            local_1c = 0x302;
        }
        uVar2 = (uint32_t)M8(0x5352ac + (uint32_t)k * 2) * 0xb;
        uVar4 = (uint32_t)M8(0x5352ad + (uint32_t)k * 2) * 0xb;
        if (local_1c < uVar2 || uVar4 < local_1c) {
            if (uVar2 < local_1c) {
                if (local_1c < uVar4) {
                    local_6 = (uint16_t)((uVar2 + uVar4) / 2);
                } else {
                    local_6 = (uint16_t)uVar4;
                }
            } else {
                local_6 = (uint16_t)uVar2;
            }
        } else {
            local_6 = (uint16_t)local_1c;
        }
        f406e60(k + 0x22, (int32_t)M8(0x2399d20 + (uint32_t)k), 0, -10, -31200, 0, (int32_t)local_6, 0);
        {
            int16_t sVar1 = f4a02d0((int32_t)(int16_t)M16(0x23b4352) >> 4,
                                    (int32_t)((int32_t)M16(0x23b4356) + 0x79e0) >> 4);
            M16(0x2385460 + (uint32_t)k * 2) = (uint16_t)(sVar1 - 0xc00);
        }
    }
}

/* 0x412630  Ghidra FUN_00412630  reference: functions/0x412630.c */
int32_t f412630(void) {
    int32_t r = (int32_t)f411ef0();
    M8(0x2399880) = M8(0x5192a8 + (uint32_t)(r % 0x11));
    return r / 0x11;
}

/* 0x412650  Ghidra FUN_00412650  reference: functions/0x412650.c */
void f412650(void) {
    uint32_t i;
    uint32_t src = 0x535510, dst = 0x2399880;
    for (i = 0; i < 0x51; i++) {
        M32(dst) = M32(src);
        dst += 4;
        src += 4;
    }
}

/* 0x4126a0  Ghidra FUN_004126a0  reference: functions/0x4126a0.c */
void f4126a0(void) {
    uint32_t i;
    uint32_t src = 0x2399880 + (uint32_t)M8(0x2378c77) * 0x51 * 4;
    uint32_t dst = 0x239abe0;
    for (i = 0; i < 0x51; i++) {
        M32(dst) = M32(src);
        dst += 4;
        src += 4;
    }
}

/* 0x412700  Ghidra FUN_00412700  reference: functions/0x412700.c */
void f412700(void) {
    return;
}

/* 0x412710  Ghidra FUN_00412710  reference: functions/0x412710.c */
void f412710(void) {
    uint32_t i, c;
    for (i = 0; i < 0x32; i++) {
        M8(0x2399b20 + i * 10) = (uint8_t)(i - 1);
        M8(0x2399b21 + i * 10) = (uint8_t)(i + 1);
    }
    M8(0x2399b20) = 0xff;
    M8(0x2399d0b) = 0xff;
    M8(0x534e9d) = 0x31;
    M8(0x534e9e) = 0xff;
    M8(0x2378ca8) = 0;
    for (i = 0; i < 0x32; i++) {
        M8(0x239b160 + i * 10) = (uint8_t)(i - 1);
        M8(0x239b161 + i * 10) = (uint8_t)(i + 1);
    }
    M8(0x239b160) = 0xff;
    M8(0x239b34b) = 0xff;
    M8(0x534e9f) = 0x31;
    M8(0x534ea0) = 0xff;
    M8(0x2378ca9) = 0;
    for (i = 0; i < 4; i++) {
        uint32_t g = i * 0x160c;
        for (c = 0; c < 200; c++) {
            M8(0x237f4ec + c * 0xc + g) = (uint8_t)(c - 1);
            M8(0x237f4ed + c * 0xc + g) = (uint8_t)(c + 1);
        }
        M8(0x237f4ec + g) = 0xff;
        M8(0x237fe41 + g) = 0xff;
        M8(0x237f48c + g) = 0xff;
        M8(0x237f48d + g) = 199;
        M8(0x237f48e + g) = 0;
        M8(0x237f48f + g) = 0;
        for (c = 0; c < 0x1e; c++) {
            M8(0x237fe4c + c * 6 + g) = (uint8_t)(c - 1);
            M8(0x237fe4d + c * 6 + g) = (uint8_t)(c + 1);
        }
        M8(0x237fe4c + g) = 0xff;
        M8(0x237fefb + g) = 0xff;
        M8(0x237f490 + g) = 0xff;
        M8(0x237f491 + g) = 0x1d;
        M8(0x237f492 + g) = 0;
        for (c = 0; c < 0xd; c++) {
            M8(0x237ff00 + c * 0x24 + g) = (uint8_t)(c - 1);
            M8(0x237ff01 + c * 0x24 + g) = (uint8_t)(c + 1);
        }
        M8(0x237ff00 + g) = 0xff;
        M8(0x23800b1 + g) = 0xff;
        M8(0x237f493 + g) = 0xff;
        M8(0x237f494 + g) = 0xc;
        M8(0x237f495 + g) = 0;
        M8(0x237f496 + g) = 0;
    }
}

/* 0x412a10  Ghidra FUN_00412a10  reference: functions/0x412a10.c */
void f412a10(void) {
    /* state dispatch of the build/menu screen (P1.18b). Ghidra's cases 7..0x16 without code are kept empty. */
    uint32_t c6c = (uint32_t)M8(0x2378c6c) * 0x160c;
    uint32_t c77 = (uint32_t)M8(0x2378c77) * 0x144;
    switch (M8(0x239b377)) {
    case 0:
    case 1:
    case 2:
        break;
    case 3:
        if (M8(0x239bd72) < 0x22) {
            if (((M8(0x239bd72) != 0x12) && (M8(0x239bd72) != 0x14)) && (M8(0x237f4c4 + c6c) == 0)) {
                f498cc0(2);
                return;
            }
            if ((M8(0x239bd72) == 0x12) && (M8(0x239997b + c77) <= M8(0x237f4c0 + c6c))) {
                f498cc0(2);
                return;
            }
            if ((uint32_t)M8(0x2399978 + c77) <= (uint32_t)M8(0x237f48e + c6c) + (uint32_t)M8(0x237f48f + c6c)) {
                f498cc0(2);
                return;
            }
        }
        if (0xc4 < (uint32_t)M8(0x237f48e + c6c) + (uint32_t)M8(0x237f48f + c6c)) {
            f498cc0(2);
        }
        break;
    case 4:
        if (M8(0x23a3838) == 0xff) {
            f4861f0();
        }
        if (M8(0x23a3838) == 0xff) {
            f498cc0(2);
        } else if (((int32_t)M16(0x237ff02 + (uint32_t)M8(0x23a3838) * 0x24 + c6c) >> 10) == 0x34) {
            f498cc0(6);
        }
        break;
    default:
        f498cc0(2);
        break;
    case 6:
        if (M8(0x23a3838) == 0xff) {
            f4861f0();
        }
        if (M8(0x23a3838) == 0xff) {
            f498cc0(2);
        } else if (((int32_t)M16(0x237ff02 + (uint32_t)M8(0x23a3838) * 0x24 + c6c) >> 10) != 0x34) {
            f498cc0(4);
        }
        break;
    case 7: case 8: case 9: case 10: case 0xb: case 0xc: case 0xd: case 0xf:
    case 0x10: case 0x11: case 0x12: case 0x13: case 0x14: case 0x15: case 0x16:
        break;
    }
}

/* 0x412cd0  Ghidra FUN_00412cd0  reference: functions/0x412cd0.c */
uint32_t f412cd0(void) {
    uint32_t u = M8(0x534e9d);
    if (u == 0xff) {
        u = 0xff;
    } else {
        M8(0x534e9d) = M8(0x2399b20 + u * 10);
    }
    return u;
}

/* 0x412d10  Ghidra FUN_00412d10  reference: functions/0x412d10.c */
void f412d10(int32_t param_1) {
    /* unlink list entry param_1 from its neighbours and push it on the free list (0x2399b20 links). */
    if (M8(0x2399b20 + (uint32_t)param_1 * 10) == 0xff) {
        M8(0x534e9e) = M8(0x2399b21 + (uint32_t)param_1 * 10);
    } else {
        M8(0x2399b21 + (uint32_t)M8(0x2399b20 + (uint32_t)param_1 * 10) * 10) = M8(0x2399b21 + (uint32_t)param_1 * 10);
    }
    if (M8(0x2399b21 + (uint32_t)param_1 * 10) != 0xff) {
        M8(0x2399b20 + (uint32_t)M8(0x2399b21 + (uint32_t)param_1 * 10) * 10) = M8(0x2399b20 + (uint32_t)param_1 * 10);
    }
    M8(0x2399b20 + (uint32_t)param_1 * 10) = M8(0x534e9d);
    M8(0x534e9d) = (uint8_t)param_1;
    M8(0x2378ca8) = (uint8_t)(M8(0x2378ca8) - 1);
}

/* 0x412dd0  Ghidra FUN_00412dd0  reference: functions/0x412dd0.c */
void f412dd0(int32_t param_1) {
    if (M8(0x534e9e) == 0xff) {
        M8(0x2399b20 + (uint32_t)param_1 * 10) = 0xff;
        M8(0x2399b21 + (uint32_t)param_1 * 10) = 0xff;
    } else {
        M8(0x2399b20 + (uint32_t)M8(0x534e9e) * 10) = (uint8_t)param_1;
        M8(0x2399b20 + (uint32_t)param_1 * 10) = 0xff;
        M8(0x2399b21 + (uint32_t)param_1 * 10) = M8(0x534e9e);
    }
    M8(0x534e9e) = (uint8_t)param_1;
    M8(0x2378ca8) = (uint8_t)(M8(0x2378ca8) + 1);
}

/* 0x412e50  Ghidra FUN_00412e50  reference: functions/0x412e50.c */
void f412e50(void) {
    /* ORIGINAL BUG (docs/original-bugs.md, 0x412e50 fires_tick): local_c (spread) is never set back to 0
       inside the loop, so later fires in the same tick may spread too. Kept. */
    /* walk the active list (head 0x534e9e); each entry's timer is the 16-bit word at +4. */
    uint32_t local_c = 0;
    uint32_t local_8;
    uint8_t bVar1 = M8(0x534e9e);
    while (local_8 = bVar1, local_8 != 0xff) {
        bVar1 = M8(0x2399b21 + local_8 * 10);
        M16(0x2399b24 + local_8 * 10) = (uint16_t)(M16(0x2399b24 + local_8 * 10) - 1);
        if (M16(0x2399b24 + local_8 * 10) == 0) {
            f412d10((int32_t)local_8);
        } else if ((M16(0x2399b24 + local_8 * 10) & 0x3f) == 0) {
            if ((M16(0x2399b24 + local_8 * 10) & 0x7f) == 0) {
                local_c = 1;
            }
            f405670((int32_t)(int16_t)M16(0x2399b26 + local_8 * 10),
                    (int32_t)(int16_t)M16(0x2399b28 + local_8 * 10),
                    (int32_t)local_c,
                    M16(0x2399b22 + local_8 * 10));
        }
        f449390(local_8);
    }
}

/* 0x412f50  Ghidra FUN_00412f50  reference: functions/0x412f50.c */
void f412f50(int32_t param_1) {
    uint32_t local_8;
    uint8_t bVar1 = M8(0x534e9e);
    while (local_8 = bVar1, local_8 != 0xff) {
        bVar1 = M8(0x2399b21 + local_8 * 10);
        if ((int32_t)(uint32_t)M16(0x2399b22 + local_8 * 10) <= param_1) {
            f412d10((int32_t)local_8);
        }
    }
    f4494f0(param_1);
}

/* 0x412fc0  Ghidra FUN_00412fc0  reference: functions/0x412fc0.c */
uint32_t f412fc0(void) {
    uint32_t u = M8(0x534e9f);
    if (u == 0xff) {
        u = 0xff;
    } else {
        M8(0x534e9f) = M8(0x239b160 + u * 10);
    }
    return u;
}

/* 0x413000  Ghidra FUN_00413000  reference: functions/0x413000.c */
void f413000(int32_t param_1) {
    if (M8(0x239b160 + (uint32_t)param_1 * 10) == 0xff) {
        M8(0x534ea0) = M8(0x239b161 + (uint32_t)param_1 * 10);
    } else {
        M8(0x239b161 + (uint32_t)M8(0x239b160 + (uint32_t)param_1 * 10) * 10) = M8(0x239b161 + (uint32_t)param_1 * 10);
    }
    if (M8(0x239b161 + (uint32_t)param_1 * 10) != 0xff) {
        M8(0x239b160 + (uint32_t)M8(0x239b161 + (uint32_t)param_1 * 10) * 10) = M8(0x239b160 + (uint32_t)param_1 * 10);
    }
    M8(0x239b160 + (uint32_t)param_1 * 10) = M8(0x534e9f);
    M8(0x534e9f) = (uint8_t)param_1;
    M8(0x2378ca9) = (uint8_t)(M8(0x2378ca9) - 1);
}

/* 0x4130c0  Ghidra FUN_004130c0  reference: functions/0x4130c0.c */
void f4130c0(int32_t param_1) {
    if (M8(0x534ea0) == 0xff) {
        M8(0x239b160 + (uint32_t)param_1 * 10) = 0xff;
        M8(0x239b161 + (uint32_t)param_1 * 10) = 0xff;
    } else {
        M8(0x239b160 + (uint32_t)M8(0x534ea0) * 10) = (uint8_t)param_1;
        M8(0x239b160 + (uint32_t)param_1 * 10) = 0xff;
        M8(0x239b161 + (uint32_t)param_1 * 10) = M8(0x534ea0);
    }
    M8(0x534ea0) = (uint8_t)param_1;
    M8(0x2378ca9) = (uint8_t)(M8(0x2378ca9) + 1);
}

/* 0x413140  Ghidra FUN_00413140  reference: functions/0x413140.c */
uint32_t f413140(int32_t param_1) {
    /* take the first free slot of cell group param_1 (12-byte slots, 0x160c per group). */
    uint32_t g = (uint32_t)param_1 * 0x160c;
    uint32_t uVar1 = M8(0x237f48d + g);
    if (uVar1 != 0xff) {
        uint32_t s = uVar1 * 0xc + g;
        M8(0x237f48d + g) = M8(0x237f4ec + s);
        M16(0x237f4ee + s) = 0;
        M16(0x237f4f0 + s) = 0;
        M8(0x237f4f3 + s) = 0;
        M32(0x237f4f4 + s) = 0xffffffff;
    }
    return uVar1;
}

/* 0x413200  Ghidra FUN_00413200  reference: functions/0x413200.c */
void f413200(int32_t param_1, uint32_t param_2) {
    /* ORIGINAL BUG (docs/original-bugs.md, 0x413200 castle_unlink_building): the selection byte 0x23a3836 is
       cleared for any player's cell index, not only the local player's. Kept. */
    uint32_t g = (uint32_t)param_1 * 0x160c;
    uint32_t s = param_2 * 0xc + g;
    uint32_t uVar1 = (uint32_t)M16(0x237f4ee + s) >> 10;
    /* CONCAT31((int3)((uint)(param_1*0x160c) >> 8), (undefined1)param_2) */
    f422560((int32_t)(int8_t)param_1, (((uint32_t)(g) >> 8) << 8) | (uint8_t)param_2);
    f4185d0(param_1, param_2);
    if (M8(0x237f4f3 + s) == 1) {
        f4a7480(0x3d);
    } else {
        f4a5870(param_1, param_2, 0);
    }
    if (M8(0x237f4ec + s) == 0xff) {
        M8(0x237f48c + g) = M8(0x237f4ed + s);
    } else {
        M8(0x237f4ed + (uint32_t)M8(0x237f4ec + s) * 0xc + g) = M8(0x237f4ed + s);
    }
    if (M8(0x237f4ed + s) != 0xff) {
        M8(0x237f4ec + (uint32_t)M8(0x237f4ed + s) * 0xc + g) = M8(0x237f4ec + s);
    }
    M8(0x237f4ec + s) = M8(0x237f48d + g);
    M16(0x237f4ee + s) = M16(0x237f4ee + s) & 0x3ff;
    M8(0x237f48d + g) = (uint8_t)param_2;
    if (((uVar1 < 0x1e) && (uVar1 != 0x11)) && (uVar1 != 0x10)) {
        M8(0x237f48e + g) = (uint8_t)(M8(0x237f48e + g) - 1);
    } else if (uVar1 == 0x11) {
        M8(0x237f495 + g) = (uint8_t)(M8(0x237f495 + g) - 1);
    }
    if (param_2 == M8(0x23a3836)) {
        M8(0x23a3836) = 0xff;
    }
}

/* 0x413450  Ghidra FUN_00413450  reference: functions/0x413450.c */
void f413450(int32_t param_1, int32_t param_2) {
    uint32_t g = (uint32_t)param_1 * 0x160c;
    uint32_t s = (uint32_t)param_2 * 0xc + g;
    uint32_t uVar1;
    if (M8(0x237f48c + g) == 0xff) {
        M8(0x237f4ec + s) = 0xff;
        M8(0x237f4ed + s) = 0xff;
    } else {
        M8(0x237f4ec + (uint32_t)M8(0x237f48c + g) * 0xc + g) = (uint8_t)param_2;
        M8(0x237f4ec + s) = 0xff;
        M8(0x237f4ed + s) = M8(0x237f48c + g);
    }
    M8(0x237f48c + g) = (uint8_t)param_2;
    uVar1 = (uint32_t)M16(0x237f4ee + s) >> 10;
    if (((uVar1 < 0x1e) && (uVar1 != 0x11)) && (uVar1 != 0x10)) {
        M8(0x237f48f + g) = (uint8_t)(M8(0x237f48f + g) - 1);
        M8(0x237f48e + g) = (uint8_t)(M8(0x237f48e + g) + 1);
    } else if (uVar1 == 0x11) {
        M8(0x237f496 + g) = (uint8_t)(M8(0x237f496 + g) - 1);
        M8(0x237f495 + g) = (uint8_t)(M8(0x237f495 + g) + 1);
    }
}

/* 0x4135e0  Ghidra FUN_004135e0  reference: functions/0x4135e0.c */
uint32_t f4135e0(int32_t param_1) {
    uint32_t g = (uint32_t)param_1 * 0x160c;
    uint32_t local_8 = M8(0x237f491 + g);
    if (local_8 == 0xff) {
        uint8_t b = M8(0x237f490 + g);
        uint32_t cur;
        for (;;) {
            cur = b;
            if (M8(0x237fe4d + cur * 6 + g) == 0xff) break;
            b = M8(0x237fe4d + cur * 6 + g);
        }
        f4136c0(param_1, (int32_t)cur);
        local_8 = M8(0x237f491 + g);
    }
    M8(0x237f491 + g) = M8(0x237fe4c + local_8 * 6 + g);
    M16(0x237fe4e + local_8 * 6 + g) = 0;
    return local_8;
}

/* 0x4136c0  Ghidra FUN_004136c0  reference: functions/0x4136c0.c */
void f4136c0(int32_t param_1, int32_t param_2) {
    /* detach slot param_2 of group param_1 from the list and mark its cells free (0x2380404 cell map). */
    uint32_t g = (uint32_t)param_1 * 0x160c;
    uint32_t s = (uint32_t)param_2 * 6 + g;
    uint16_t uVar1 = M16(0x237fe4e + s);
    uint16_t uVar2 = M16(0x237fe4e + s);
    int32_t iVar3 = (int32_t)(int8_t)M8(0x536480 + ((uint32_t)M16(0x237fe4e + s) >> 10));
    int32_t l14, l1c;
    for (l14 = 0; l14 < iVar3; l14++) {
        for (l1c = 0; l1c < iVar3; l1c++) {
            int32_t idx = (((int32_t)uVar2 >> 5) & 0x1f) + l1c + (((int32_t)uVar1 & 0x1f) + l14) * 0x18;
            M8(0x2380404 + (uint32_t)idx + g) = 0xff;
        }
    }
    f44a840(param_1, param_2);
    if (M8(0x237fe4c + s) == 0xff) {
        M8(0x237f490 + g) = M8(0x237fe4d + s);
    } else {
        M8(0x237fe4d + (uint32_t)M8(0x237fe4c + s) * 6 + g) = M8(0x237fe4d + s);
    }
    if (M8(0x237fe4d + s) != 0xff) {
        M8(0x237fe4c + (uint32_t)M8(0x237fe4d + s) * 6 + g) = M8(0x237fe4c + s);
    }
    M8(0x237fe4c + s) = M8(0x237f491 + g);
    M16(0x237fe4e + s) = M16(0x237fe4e + s) & 0x3ff;
    M8(0x237f491 + g) = (uint8_t)param_2;
    M8(0x237f492 + g) = (uint8_t)(M8(0x237f492 + g) - 1);
}

/* 0x413920  Ghidra FUN_00413920  reference: functions/0x413920.c */
void f413920(int32_t param_1, int32_t param_2) {
    uint32_t g = (uint32_t)param_1 * 0x160c;
    uint32_t s = (uint32_t)param_2 * 6 + g;
    uint16_t uVar1 = M16(0x237fe4e + s);
    uint16_t uVar2 = M16(0x237fe4e + s);
    int32_t iVar4 = (int32_t)(int8_t)M8(0x536480 + ((uint32_t)M16(0x237fe4e + s) >> 10));
    int8_t cVar3 = (int8_t)param_2;
    int32_t l14, l1c;
    for (l14 = 0; l14 < iVar4; l14++) {
        for (l1c = 0; l1c < iVar4; l1c++) {
            int32_t idx = (((int32_t)uVar2 >> 5) & 0x1f) + l1c + (((int32_t)uVar1 & 0x1f) + l14) * 0x18;
            M8(0x2380404 + (uint32_t)idx + g) = (uint8_t)(cVar3 + 13);
        }
    }
    f44a550(param_1, param_2);
    if (M8(0x237f490 + g) == 0xff) {
        M8(0x237fe4c + s) = 0xff;
        M8(0x237fe4d + s) = 0xff;
    } else {
        M8(0x237fe4c + (uint32_t)M8(0x237f490 + g) * 6 + g) = (uint8_t)cVar3;
        M8(0x237fe4c + s) = 0xff;
        M8(0x237fe4d + s) = M8(0x237f490 + g);
    }
    M8(0x237f490 + g) = (uint8_t)cVar3;
    M8(0x237f492 + g) = (uint8_t)(M8(0x237f492 + g) + 1);
}

/* 0x413af0  Ghidra FUN_00413af0  reference: functions/0x413af0.c */
uint32_t f413af0(int32_t param_1) {
    uint32_t g = (uint32_t)param_1 * 0x160c;
    uint32_t u = M8(0x237f494 + g);
    if (u != 0xff) {
        uint32_t s = u * 0x24 + g;
        M8(0x237f494 + g) = M8(0x237ff00 + s);
        M16(0x237ff02 + s) = 0;
        M16(0x237ff04 + s) = 0;
        M8(0x237ff1d + s) = 0;
        M16(0x237ff0e + s) = 0;
        M16(0x237ff12 + s) = 0;
        M8(0x237ff0c + s) = 0;
        M16(0x237ff1e + s) = 0;
        M16(0x237ff20 + s) = 0;
        M16(0x237ff06 + s) = 0;
        M16(0x237ff18 + s) = 0x7fff;
        M16(0x237ff1a + s) = 0x7fff;
        M16(0x237ff10 + s) = 0;
        M8(0x237ff0d + s) = 0;
        M16(0x237ff14 + s) = 0xff;
        M16(0x237ff16 + s) = 0xff;
        M8(0x237ff1c + s) = 0;
    }
    return u;
}

/* 0x413cd0  Ghidra FUN_00413cd0  reference: functions/0x413cd0.c */
void f413cd0(int32_t param_1, uint32_t param_2) {
    uint32_t g = (uint32_t)param_1 * 0x160c;
    uint32_t s = param_2 * 0x24 + g;
    uint16_t uVar1 = M16(0x237ff02 + s);
    if (M8(0x237ff1d + s) == 1) {
        f4a7480(0x3d);
    } else {
        f4a5870(param_1, (int32_t)param_2, 1);
    }
    if (M8(0x237ff00 + s) == 0xff) {
        M8(0x237f493 + g) = M8(0x237ff01 + s);
    } else {
        M8(0x237ff01 + (uint32_t)M8(0x237ff00 + s) * 0x24 + g) = M8(0x237ff01 + s);
    }
    if (M8(0x237ff01 + s) != 0xff) {
        M8(0x237ff00 + (uint32_t)M8(0x237ff01 + s) * 0x24 + g) = M8(0x237ff00 + s);
    }
    M8(0x237ff00 + s) = M8(0x237f494 + g);
    M8(0x237f494 + g) = (uint8_t)param_2;
    if (((int32_t)uVar1 >> 10) == 0x35) {
        M8(0x237f4a7 + g) = 0;
    } else {
        M8(0x237f495 + g) = (uint8_t)(M8(0x237f495 + g) - 1);
    }
    if (param_2 == M8(0x23a3838) && (uint32_t)param_1 == M8(0x2378c6c)) {
        M8(0x23a3838) = 0xff;
    }
}

/* 0x413ee0  Ghidra FUN_00413ee0  reference: functions/0x413ee0.c */
void f413ee0(int32_t param_1, int32_t param_2) {
    uint32_t g = (uint32_t)param_1 * 0x160c;
    uint32_t s = (uint32_t)param_2 * 0x24 + g;
    uint16_t uVar1 = M16(0x237ff02 + s);
    if (M8(0x237f493 + g) == 0xff) {
        M8(0x237ff00 + s) = 0xff;
        M8(0x237ff01 + s) = 0xff;
    } else {
        M8(0x237ff00 + (uint32_t)M8(0x237f493 + g) * 0x24 + g) = (uint8_t)param_2;
        M8(0x237ff00 + s) = 0xff;
        M8(0x237ff01 + s) = M8(0x237f493 + g);
    }
    M8(0x237f493 + g) = (uint8_t)param_2;
    if (((int32_t)uVar1 >> 10) != 0x35) {
        M8(0x237f496 + g) = (uint8_t)(M8(0x237f496 + g) - 1);
        M8(0x237f495 + g) = (uint8_t)(M8(0x237f495 + g) + 1);
    }
}

/* 0x414010  Ghidra FUN_00414010  reference: functions/0x414010.c
 * One game tick: counts down the timers of the players, moves the walking men (guards 0x34, gold carriers
 * 0x35), every few ticks updates population mood and tax income, caps the money, and drives the computer
 * players. */
#define REC(p) ((uint32_t)(p) * 0x160c)
#define MODE ((uint32_t)((int8_t)M8(0x2378c77) * 0x144))
#define PLAYERS MI32(0x534e80)
#define MW(a) (*(int16_t *)(arena + (a)))

static void money_reset(uint32_t rec) {
    M32(0x237f4e4 + rec) = 0; M32(0x237f4e8 + rec) = 0; M32(0x237f4dc + rec) = 0; M32(0x237f4e0 + rec) = 0;
}

/* Position of the man's record rec (stride 0x24) after a step of 40 along heading `a` (12 bits). */
static int32_t step_x(uint32_t a) { return (MW(M32(0x2385498) + ((a + 0x400) & 0xfff) * 2) * 0x28) >> 0xc; }
static int32_t step_z(uint32_t a) { return (MW(M32(0x2385498) + a * 2) * 0x28) >> 0xc; }

static void footprints(uint32_t m, uint32_t kind, uint32_t who) {
    f403630((uint32_t)(int32_t)MW(m + 0x12), (uint32_t)(int32_t)MW(m + 0x14), (uint32_t)(int32_t)MW(m + 0x16), kind,
            (M16(m + 6) & 0xfff) >> 10, who);
    f402f30((uint32_t)(int32_t)MW(m + 0xc), (uint32_t)(int32_t)MW(m + 0xe), (uint32_t)(int32_t)MW(m + 0x10), kind,
            (M16(m + 6) & 0xfff) >> 10, who);
}

static void walk_guard(uint32_t m, uint32_t p, uint32_t man) {
    if (M8(m + 0x1c) != 0) M8(m + 0x1c) = M8(m + 0x1c) - 1;
    M16(m + 0x12) = M16(m + 0xc); M16(m + 0x14) = M16(m + 0xe); M16(m + 0x16) = M16(m + 0x10);
    if ((M16(m + 6) & 0x1000) == 0 || MW(m + 0x18) != 0x7fff) {
        int32_t dx = MW(m + 0x18) - MW(m + 0xc);
        int32_t dz = -(MW(m + 0x1a) - MW(m + 0x10));
        if (dx <= 0x96 && dx >= -0x96 && dz <= 0x96 && dz >= -0x96) {
            M16(m + 6) &= 0x1fff;
        } else {
            uint16_t h = (uint16_t)f4a02d0(dx, dz);
            M16(m + 0x1e) &= 0xf000;
            M16(m + 0x1e) |= h & 0xfff;
            if ((M16(m + 6) & 0xfff) == (M16(m + 0x1e) & 0xfff)) {
                M16(m + 6) &= 0xbfff;
                M16(m + 6) |= 0x2000;
            }
        }
        M16(m + 0x20) = M16(m + 0x1e) & 0xfff;
    }
    if ((M16(m + 6) & 0x2000) != 0) {
        uint32_t a = M16(m + 6) & 0xfff;
        int32_t x = MW(m + 0xc) + step_x(a);
        int32_t z = MW(m + 0x10) + step_z(a);
        if (x < -0x8000) x = -0x8000; else if (x > 0x7ffe) x = 0x7ffe;
        if (z < -0x8000) z = -0x8000; else if (z > 0x7fff) z = 0x7fff;
        M16(m + 0xc) = (uint16_t)x;
        M16(m + 0x10) = (uint16_t)z;
        int16_t y = (int16_t)f401540((uint32_t)(int32_t)MW(m + 0xc), (uint32_t)(int32_t)MW(m + 0x10), M32(0x2398518));
        M16(m + 0xe) = (uint16_t)(y - 0xe00);
        footprints(m, 0x21, p << 0x10 | man);
    }
    uint32_t cur = M16(m + 6) & 0xfff;
    uint32_t want = M16(m + 0x1e) & 0xfff;
    if (cur < want) {
        if (want - cur <= 0x800) cur = want - cur < 0x10 ? want : cur + 0x10;
        else if (want - cur <= 0xff0) cur -= 0x10;
        else cur = want;
    } else if (want < cur) {
        if (cur - want <= 0x800) cur = cur - want < 0x10 ? want : cur - 0x10;
        else if (cur - want <= 0xff0) cur += 0x10;
        else cur = want;
    }
    M16(m + 6) &= 0xf000;
    M16(m + 6) |= (uint16_t)cur & 0xfff;
}

static void walk_carrier(uint32_t m, uint32_t p, uint32_t man) {
    M16(m + 0x12) = M16(m + 0xc); M16(m + 0x14) = M16(m + 0xe); M16(m + 0x16) = M16(m + 0x10);
    int32_t dx = MW(m + 0x18) - MW(m + 0xc);
    int32_t dz = -(MW(m + 0x1a) - MW(m + 0x10));
    if (dx <= 100 && dx >= -100 && dz <= 100 && dz >= -100) {
        /* arrived: the gold is moved from the sender to the receiver */
        uint32_t to = M16(m + 6) >> 0xe;
        uint32_t gold = M16(m + 6) & 0x3fff;
        M16(0x23998a4 + to * 2 + p * 8 + MODE) += (uint16_t)(gold / 100);
        M16(0x23998a4 + p * 2 + to * 8 + MODE) -= (uint16_t)(gold / 100);
        if (M8(0x237f498 + REC(to)) == 0) {
            M32(0x237f420 + REC(to)) += gold;
            if (to == M32(0x2378c6c)) f483320(0xb9, p, gold, 0);
        } else {
            M32(0x237f424 + REC(to)) += gold;
        }
        f406220(p, man);
    } else {
        uint32_t h = (uint32_t)f4a02d0(dx, dz) & 0xfff;
        M16(m + 0x1e) &= 0xf000;
        M16(m + 0x1e) |= (uint16_t)h;
        M16(m + 0xc) += (uint16_t)step_x(h);
        M16(m + 0x10) += (uint16_t)step_z(h);
        int16_t y = (int16_t)f401540((uint32_t)(int32_t)MW(m + 0xc), (uint32_t)(int32_t)MW(m + 0x10), M32(0x2398518));
        M16(m + 0xe) = (uint16_t)(y - 0xe00);
        footprints(m, 0x1e, p << 0x10 | man);
    }
}

void f414010(void) {
    int32_t p;
    f412e50();
    for (p = 0; p < 4; p++) {
        uint32_t rec = REC(p);
        if (M16(0x2380a14 + rec) != 0) M16(0x2380a14 + rec) -= 1;
        if (M16(0x2380a18 + rec) != 0) M16(0x2380a18 + rec) -= 1;
        if (M16(0x2380a16 + rec) != 0) M16(0x2380a16 + rec) -= 1;
        if (M16(0x2380a1a + rec) != 0) M16(0x2380a1a + rec) -= 1;
        if (M8(0x2380a22 + rec) != 0) M8(0x2380a22 + rec) -= 1;
    }
    /* the highest of six per-player levels */
    static const uint32_t top[6] = {0x2378c5c, 0x2378c60, 0x2378c90, 0x2378c94, 0x2378c98, 0x2378c9c};
    int k;
    for (k = 0; k < 6; k++) M32(top[k]) = 0;
    for (p = 0; p < 4; p++)
        for (k = 0; k < 6; k++)
            if (MI32(top[k]) < (int32_t)M8(0x2380a23 + k + REC(p))) M32(top[k]) = M8(0x2380a23 + k + REC(p));

    for (p = 0; p < PLAYERS; p++) {
        uint32_t man = M8(0x237f493 + REC(p));
        while (man != 0xff) {
            uint32_t m = 0x237ff00 + man * 0x24 + REC(p);
            uint32_t next = M8(m + 1);
            if (M16(m + 4) >> 0xe == 2) {
                uint16_t w = M16(m + 4);
                if ((w & 0xfff) != 0) M16(m + 4) -= 1;
                if ((w & 0xfff) < 2) M16(m + 4) &= 0x3000;
            }
            uint32_t type = M16(m + 2) >> 10;
            if (type == 0x34) walk_guard(m, (uint32_t)p, man);
            else if (type == 0x35) walk_carrier(m, (uint32_t)p, man);
            else f423f10((uint32_t)p, man);
            man = next;
        }
    }
    if ((M32(0x2378c54) & 0xf) == 0)
        for (p = 0; p < PLAYERS; p++) f4182f0((uint32_t)p);
    /* the original has an empty loop over 255 indices here */
    for (p = 0; p < PLAYERS; p++) {
        f4210e0(p, 0x12, 0);
        f4210e0(p, 0x1d, 0);
    }
    if ((M32(0x2378c54) & 3) == 0) {
        if ((int8_t)M8(0x23a383f) != -1) f483460(0);
        if (M8(0x239b377) == 3) f4857c0(); else f485ba0();
    }
    if ((M32(0x2378c54) & 0xf) == 0 && MI32(0x2378c54) > 0x20) f42a6a0();
    if ((M32(0x2378c54) & 0xff) == 0)
        for (p = 0; p < PLAYERS; p++) f4180a0(p);
    if ((M32(0x2378c54) & 0x1f) == 1) {
        for (p = 0; p < PLAYERS; p++) {
            uint32_t rec = REC(p);
            M16(0x237f4ac + rec) = (uint16_t)((uint8_t)f4210e0(p, 0x12, 0) * 10);
            /* the mood approaches the tax level, more slowly the longer the game runs */
            int32_t q = (uint8_t)((MI32(0x2378c54) >> 4) / 2);
            int32_t v = MW(0x237f4aa + rec);
            int32_t step = v >> 3;
            int32_t d = ((v - q * step) >> 6) - ((v - (q + 1) * step) >> 6);
            M16(0x237f4a8 + rec) = (uint16_t)(MW(0x237f4a8 + rec) + d);
            if ((int32_t)M16(0x237f4ac + rec) < MW(0x237f4a8 + rec)) M16(0x237f4a8 + rec) = M16(0x237f4ac + rec);
            else if (MW(0x237f4a8 + rec) < 0) M16(0x237f4a8 + rec) = 0;
        }
        int32_t i;
        for (i = 0; i < 0xff; i++)
            if ((M8(0x239792a + i * 0xc) & 7) != 0) f42cd40((uint32_t)i);
    }
    if ((M32(0x2378c54) & 0x1f) == 0) {
        for (p = 0; p < PLAYERS; p++) {
            uint32_t rec = REC(p);
            if ((int8_t)M8(0x2380a1d + rec) != -1 && (uint8_t)f4210e0(p, 0x1d, 0) != 0) {
                int32_t income = M8(0x2399930 + p + MODE) / 2 +
                                 MW(0x237f4a8 + rec) * (int32_t)M8(0x2399930 + p + MODE) *
                                     (int32_t)M8(0x237f4b0 + rec) / 800;
                M32(0x2380a04 + rec) += (uint32_t)income;
                if (M8(0x237f498 + rec) == 0) M32(0x237f420 + rec) += (uint32_t)income;
                else M32(0x237f424 + rec) += (uint32_t)income;
            }
        }
        if (M8(0x2378c75) != 6) f4163f0();
    }
    if ((M32(0x2378c54) & 3) == 0 && M8(0x237f498 + REC(M32(0x2378c6c))) == 0) f4275e0(M32(0x2378c6c));

    for (p = 0; p < PLAYERS; p++) {
        uint32_t rec = REC(p);
        if (M8(MODE + 0x2399882 + p) == 0) {
            if ((uint8_t)f4210e0(p, 0x18, 0) == 0 && MI32(0x237f420 + rec) > 2000) {
                M32(0x237f420 + rec) = 2000;
                if (p == MI32(0x2378c6c) && MW(0x2378c8c) == 0) {
                    if ((uint8_t)f4210e0(p, 0x18, 1) == 0 && (M32(0x23999b4 + MODE + p * 4) & 0x1000000) != 0)
                        f483320(0xb7, 0, 0, 0);
                    M16(0x2378c8c) = 0xf0;
                }
            } else if (MI32(0x237f420 + rec) < 0) {
                M32(0x237f420 + rec) = 0;
            } else if (MI32(0x237f420 + rec) > 100000) {
                M32(0x237f420 + rec) = 100000;
                if (p == MI32(0x2378c6c) && MW(0x2378c8c) == 0) {
                    f483320(0xf0, 0, 0, 0);
                    M16(0x2378c8c) = 0x1e0;
                }
            }
        } else if (M32(0x2378c7c) != 2) {
            int32_t money = (int32_t)(M32(0x237f420 + rec) + M32(0x237f424 + rec));
            if ((uint8_t)f4210e0(p, 0x18, 0) == 0 && money > 1999) {
                M32(0x237f424 + rec) = 2000;
                M32(0x237f420 + rec) = 0;
                money_reset(rec);
                f418fc0((uint32_t)p);
            } else if (money < 0) {
                M32(0x237f420 + rec) = 0;
                M32(0x237f424 + rec) = 0;
                money_reset(rec);
            } else if (money > 100000) {
                M32(0x237f424 + rec) = 100000;
                M32(0x237f420 + rec) = 0;
                money_reset(rec);
                f418fc0((uint32_t)p);
            }
        }
    }
    if (MW(0x2378c8c) > 0) M16(0x2378c8c) -= 1;
    /* warn the local player when the weakest palace block gets weaker than half a hundred */
    uint32_t block = (uint8_t)f418c20(M32(0x2378c6c), 0, 0x20000000);
    if (block != 0xff) {
        uint8_t hp = M8(0x237f4f2 + block * 0xc + REC(M32(0x2378c6c)));
        int lower = hp < M8(0x534e98);
        M8(0x534e98) = hp;
        if (lower && hp < 0x32) f483320(0xb6, 0, 0, 0);
    }
    if (M32(0x2378c7c) != 2) {
        for (p = 0; p < PLAYERS; p++) {
            uint32_t rec = REC(p);
            uint8_t level = M8(MODE + 0x2399882 + p);
            if (level == 0 || (int8_t)M8(0x2380a1d + rec) == -1) continue;
            f41f9d0((uint32_t)p);
            if (MI32(0x2378c54) % (int32_t)((uint32_t)M8(0x519292 + level * 2) << 4) == p * 2 + 1) {
                f41fde0((uint32_t)p);
                f415880(p);
                f418130(p);
            }
            if ((M32(0x2378c54) & 0xf) == 0 && (uint8_t)f4210e0(p, 0x12, 1) > 2) {
                uint32_t man;
                for (man = M8(0x237f493 + rec); man != 0xff; man = M8(0x237ff01 + man * 0x24 + rec)) {
                    uint32_t m = 0x237ff00 + man * 0x24 + rec;
                    if ((M16(m + 0x14) & 0xff) == 0xff) continue;
                    if (M16(m + 4) >> 0xe == 0) {
                        f422960((uint32_t)p, man);
                        f4241f0((uint32_t)p, man);
                    } else if (M16(m + 2) >> 10 == 0x2b || M16(m + 2) >> 10 == 0x2c) {
                        f422960((uint32_t)p, man);
                    }
                }
            }
            if (MI32(0x2378c54) % (int32_t)((uint32_t)M8(0x519293 + level * 2) << 4) == p * 2) {
                f419af0((uint32_t)p);
                f41f780((uint32_t)p);
                f418fc0((uint32_t)p);
            }
        }
    }
    if ((M32(0x2378c54) & 0x3f) == 3) {
        if (M32(0x2378c7c) == 0) {
            for (p = 0; p < PLAYERS; p++)
                if (M8(0x237f498 + REC(p)) == 0) f426fa0((uint32_t)p);
        } else {
            f426fa0(M8(0x2399881 + MODE));
        }
    }
    if ((M32(0x2378c54) & ((1u << (M8(0x2378c80) & 0x1f)) * 0x10 - 1)) == 5) {
        for (p = 0; p < PLAYERS; p++) f417770(p);
        M8(0x2378c81) += 1;
        if (M8(0x2378c81) > 0x31) f417e30();
    }
    if (M8(0x2378c75) == 6 && (M32(0x2378c54) & 0xf) == 0) f421380();
    if (M8(0x2378c75) == 5 && (int8_t)M8(0x2378c76) > 8 &&
        (MW(0x2378fd4) + 1) * (int32_t)M8(0x536a55) == MI32(0x2378c54) >> 4) {
        M16(0x2378fd4) += 1;
        uint32_t me = M8(0x2378c6c);
        for (p = 0; p < 4; p++) {
            if (M8(0x239992c + p + MODE) != 0xff && (uint32_t)p != me) {
                M32(0x2378c6c) = (uint32_t)p;
                M8(0x2399881 + MODE) = (uint8_t)p;
            }
        }
        M8(0x239b376) = 2;
        f498cc0(0x12);
        M8(0x23a3838) = 0xff;
        M8(0x23a3836) = 0xff;
    }
}
#undef REC
#undef MODE
#undef PLAYERS
#undef MW


/* 0x415880  Ghidra FUN_00415880  reference: functions/0x415880.c */
void f415880(int32_t param_1) {
    /* ORIGINAL BUG (docs/original-bugs.md, 0x415880 ai_spend): the research draw loop has no exit when every
       allowed spell is learned and the learned bits still differ. Kept (not reached in the vectors). */
    /* choice of the next build item for player param_1 (P1.18c). The 4-byte counter that Ghidra splits over
       uStack_24/22/21 is an ordinary int i; the 4-byte running best is best (starts at -500000); local_c is the
       chosen case. Table 0x535064 is taken as 16-bit (stride 2), 0x535274 and 0x535210 as bytes. */
    uint32_t g = (uint32_t)param_1 * 0x160c;
    int32_t local_c = 0;
    int32_t best = -500000;
    int8_t cVar1 = (int8_t)M8(0x237f498 + g);
    uint8_t bVar5 = M8(0x237f4b3 + g);
    int32_t iVar4 = f4210e0(param_1, 0x1b, 0);
    uint32_t c77 = (uint32_t)M8(0x2378c77) * 0x144;
    uint32_t t54 = M32(0x2378c54) >> 4;
    int32_t local_1c;
    uint32_t i;
    if ((((0 < iVar4) && (M16(0x237f4a0 + g) == 0)) &&
         ((uint32_t)M8(0x2399984 + c77) * 0x3c <= t54)) &&
        ((((uint32_t)M8(0x2399980 + (uint32_t)param_1 + c77) * 10) < t54) &&
         ((int16_t)f4185a0(param_1) <= (int16_t)M16(0x237f4a2 + g))) &&
        (M8(0x237f49a + g) == 0)) {
        uint32_t maskAddr = 0x239995c + 4 * ((uint32_t)M8(0x2378c77) * 0x51 + (uint32_t)param_1);
        for (i = 0; i < 0x10; i++) {
            if (((M32(0x237f430 + g) & (1u << (i & 0x1f))) != 0) &&
                ((int32_t)((uint32_t)(uint8_t)(cVar1 + 0x14) * (uint32_t)(int32_t)(int16_t)M16(0x535064 + i * 2)) / 0x14
                 <= (int32_t)M32(0x237f420 + g))) {
                switch (i) {
                case 0:
                    local_1c = 0;
                    for (uint8_t c = M8(0x237f493 + (uint32_t)bVar5 * 0x160c); c != 0xff;
                         c = M8(0x237ff01 + (uint32_t)c * 0x24 + (uint32_t)bVar5 * 0x160c)) {
                        uint32_t s = (uint32_t)c * 0x24 + (uint32_t)bVar5 * 0x160c;
                        if (M8(0x535274 + (M16(0x237ff02 + s) >> 10)) == 0) {
                            local_1c += M8(0x535210 + (M16(0x237ff02 + s) >> 10));
                        }
                    }
                    if ((4 < local_1c) &&
                        (((int32_t)f416270(param_1, 0x14) < 0x1e ||
                          (int32_t)f416270(param_1, 0x1d) < 0x1e) ||
                         (((int32_t)f416270(param_1, 0x1a) < 0x1e) && (M8(0x237f4b1 + g) != 0)))) {
                        local_c = 4;
                    }
                    break;
                case 1:
                    local_1c = 0;
                    for (uint8_t c = M8(0x237f493 + (uint32_t)bVar5 * 0x160c); c != 0xff;
                         c = M8(0x237ff01 + (uint32_t)c * 0x24 + (uint32_t)bVar5 * 0x160c)) {
                        uint32_t s = (uint32_t)c * 0x24 + (uint32_t)bVar5 * 0x160c;
                        if (M8(0x535274 + (M16(0x237ff02 + s) >> 10)) == 1) {
                            local_1c += M8(0x535210 + (M16(0x237ff02 + s) >> 10));
                        }
                    }
                    if ((4 < local_1c) &&
                        (((int32_t)f416270(param_1, 0x14) < 0x1e ||
                          (int32_t)f416270(param_1, 0x1d) < 0x1e) ||
                         (((int32_t)f416270(param_1, 0x1a) < 0x1e) && (M8(0x237f4b1 + g) != 0)))) {
                        local_c = 4;
                    }
                    break;
                case 2:
                    iVar4 = f4220b0(param_1);
                    if (1000 < iVar4) {
                        local_c = 4;
                    }
                    break;
                case 4:
                    local_1c = 0;
                    for (uint8_t c = M8(0x237f48c + (uint32_t)bVar5 * 0x160c); c != 0xff;
                         c = M8(0x237f4ed + (uint32_t)c * 0xc + (uint32_t)bVar5 * 0x160c)) {
                        uint32_t s = (uint32_t)c * 0xc + (uint32_t)bVar5 * 0x160c;
                        if (0x11 < (M16(0x237f4ee + s) >> 10)) {
                            local_1c += (int16_t)M16(0x534f88 + (M16(0x237f4ee + s) >> 10) * 2);
                        }
                    }
                    if (5000 < local_1c) {
                        local_c = 4;
                    }
                    break;
                case 5:
                    if (M8(0x237f495 + (uint32_t)bVar5 * 0x160c) > 3) {
                        local_c = 4;
                    }
                    break;
                case 8:
                    local_1c = 0;
                    for (uint8_t c = M8(0x237f48c + (uint32_t)bVar5 * 0x160c); c != 0xff;
                         c = M8(0x237f4ed + (uint32_t)c * 0xc + (uint32_t)bVar5 * 0x160c)) {
                        uint32_t s = (uint32_t)c * 0xc + (uint32_t)bVar5 * 0x160c;
                        if ((M16(0x237f4ee + s) >> 10) < 0xf) {
                            local_1c += (int16_t)M16(0x534f88 + (M16(0x237f4ee + s) >> 10) * 2);
                        }
                    }
                    if (0x1194 < local_1c) {
                        local_c = 4;
                    }
                    break;
                case 9:
                    if ((int16_t)M16(0x237f4a8 + (uint32_t)bVar5 * 0xb06 * 2) > 0x3c) {
                        local_c = 4;
                    }
                    break;
                case 0xc:
                case 0xd:
                case 0xe:
                case 0xf:
                    local_c = 4;
                    break;
                default:
                    break;
                }
            }
        }
        if ((local_c == 0) && ((M32(0x237f430 + g) & 0xf000) == 0)) {
            local_1c = 0;
            for (i = 0; i < 0x20; i++) {
                local_1c += (int32_t)(((1u << (i & 0x1f)) & M32(0x237f430 + g)) >> (i & 0x1f));
            }
            if ((local_1c < 4) && ((M32(maskAddr) & 0xfff) != M32(0x237f430 + g))) {
                uint8_t bv;
                do {
                    do {
                        iVar4 = (int32_t)f411ef0();
                        bv = (uint8_t)(iVar4 % 0xc);
                    } while ((1u << (bv & 0x1f) & M32(maskAddr)) == 0);
                } while ((1u << (bv & 0x1f) & M32(0x237f430 + g)) != 0);
                M16(0x237f4a0 + g) = 0x1e;
                M8(0x237f4b2 + g) = (uint8_t)(bv + 0x6e);
            } else if ((1u << ((M8(0x237f488 + g) + 0xc) & 0x1f) & M32(maskAddr)) != 0) {
                M16(0x237f4a0 + g) = 0x1e;
                M8(0x237f4b2 + g) = (uint8_t)(M8(0x237f488 + g) + 'z');
            }
        }
    }
    if (local_c == 0) {
        if (-500000 < (int32_t)M32(0x237f4e0 + g)) {
            best = (int32_t)M32(0x237f4e0 + g);
            local_c = 0;
        }
        if (best < (int32_t)M32(0x237f4e8 + g)) {
            best = (int32_t)M32(0x237f4e8 + g);
            local_c = 1;
        }
        if (best < (int32_t)M32(0x237f4dc + g)) {
            best = (int32_t)M32(0x237f4dc + g);
            local_c = 2;
        }
        if (best < (int32_t)M32(0x237f4e4 + g)) {
            local_c = 3;
        }
    }
    switch (local_c) {
    case 0:
        if (((f41a300(param_1) != 0) && (f41c6a0(param_1) != 0)) && (f41aff0(param_1) != 0)) {
            f418e80(param_1);
        }
        break;
    case 1:
        if (((f41aff0(param_1) != 0) && (f41a300(param_1) != 0)) && (f41c6a0(param_1) != 0)) {
            f418e80(param_1);
        }
        break;
    case 2:
        if (((f41c6a0(param_1) != 0) && (f41aff0(param_1) != 0)) && (f41a300(param_1) != 0)) {
            f418e80(param_1);
        }
        break;
    case 3:
        if (((f418e80(param_1) != 0) && (f41c6a0(param_1) != 0)) && (f41aff0(param_1) != 0)) {
            f41a300(param_1);
        }
        break;
    }
}

/* 0x416270  Ghidra FUN_00416270  reference: functions/0x416270.c */
uint32_t f416270(int32_t param_1, int32_t param_2) {
    /* largest value of one field among the list entries of group param_1 whose type is param_2 (P1.18c). */
    uint32_t local_8 = 0xff;
    uint32_t local_c = 0;
    uint32_t local_10;
    uint32_t local_18;
    int32_t local_14;
    uint8_t bVar1;
    uint32_t g = (uint32_t)param_1 * 0x160c;
    switch (param_2) {
    case 0x13:
        local_14 = 6;
        break;
    case 0x14:
        local_14 = 7;
        break;
    default:
        return 0xff;
    case 0x1a:
        local_14 = 0xc;
        break;
    case 0x1b:
        local_14 = 0xd;
        break;
    case 0x1d:
        local_14 = 0x10;
        break;
    }
    local_10 = (uint32_t)M8(0x237f4b6 + (uint32_t)local_14 * 2 + g);
    if (local_10 != 0) {
        bVar1 = M8(0x237f48c + g);
        while (local_18 = bVar1, (int32_t)local_10 > 0) {
            if (((int32_t)(uint32_t)M16(0x237f4ee + local_18 * 0xc + g) >> 10) == param_2) {
                if (local_c < (uint32_t)M8(0x237f4f2 + local_18 * 0xc + g)) {
                    local_c = (uint32_t)M8(0x237f4f2 + local_18 * 0xc + g);
                }
                local_10 = local_10 - 1;
            }
            bVar1 = M8(0x237f4ed + local_18 * 0xc + g);
        }
        local_8 = (local_c * 100) / (uint32_t)M8(0x53516c + (uint32_t)param_2);
    }
    return local_8;
}

/* 0x4163f0  Ghidra FUN_004163f0: the victory and defeat check.  Per player record (0x160c bytes): +team byte
   0x2380a1c, result 0x2380a1d (0 playing, 1 won, -1 lost), previous result 0x2380a29, time 0x2380a08, count
   0x237f495 (a team is out when all its counts are 0).  Two paths: a single computer (0x2378c7c == 0, with
   the mission goals of the level record c77) and the network game.  The per team byte arrays are indexed by
   the team number; the original only has room for 4 teams on its stack. */
#define PLR(a, q) ((a) + (uint32_t)(q) * 0x160c)
static void set_result(uint32_t q, uint8_t v) {
    M8(PLR(0x2380a29, q)) = M8(PLR(0x2380a1d, q));
    M8(PLR(0x2380a1d, q)) = v;
}
/* "lost" (-1): the time is stored only when the result changed */
static void set_lost(uint32_t q, uint32_t time) {
    set_result(q, 0xff);
    if (M8(PLR(0x2380a1d, q)) != M8(PLR(0x2380a29, q))) M32(PLR(0x2380a08, q)) = time;
}
/* per team sums of the counts; a player with count 0 has lost */
static void count_teams(uint8_t *team, uint32_t time) {
    uint32_t q;
    for (q = 0; q < 4; q++) {
        uint8_t t = M8(PLR(0x2380a1c, q));
        team[t] = (uint8_t)(team[t] + M8(PLR(0x237f495, q)));
        if (M8(PLR(0x237f495, q)) == 0)
            set_lost(q, time);
        else
            M32(PLR(0x2380a08, q)) = time;
    }
}

void f4163f0(void) {
    uint8_t team[256], alive[256], mask = 0, flag = 0, counter = 0;
    uint32_t time, me, L, q, k, masks[4], neg = 0;
    uint16_t built[4], missing[4];

    memset(team, 0, sizeof team);
    memset(alive, 0, sizeof alive);
    if (M8(0x534e84) != 0) return;
    time = (uint32_t)(MI32(0x2378c54) >> 4);

    if (M32(0x2378c7c) == 0) {
        L = (uint32_t)((int8_t)M8(0x2378c77) * 0x144);
        me = M8(0x2399881 + L);
        M8(PLR(0x2380a1d, me)) = 0;
        if (M8(0x2378ca2) == 0 && (((int8_t)M8(0x2378c75) == 5 && (int8_t)M8(0x2378c76) > 8) ||
                                   M8(0x2378c75) == 7 || M8(0x2378c75) == 8)) {
            count_teams(team, time);
            if (team[0] + team[1] + team[2] + team[3] - team[M8(PLR(0x2380a1c, me))] == 0) set_result(me, 1);
            if (M8(PLR(0x2380a1d, me)) == 0xff || M8(PLR(0x2380a1d, me)) == 1) f4174b0();
            return;
        }
        for (q = 0; q < 4; q++) {
            masks[q] = M16(0x2399992 + q * 2 + L);
            if (f4210e0((int32_t)q, 0x1d, 0) != 0) {
                mask = (uint8_t)(mask + (1u << q));
                M32(PLR(0x2380a08, q)) = time;
            }
            built[q] = 0;
            if ((masks[q] == 0 && q != me) || M8(0x239992c + q + L) == 0xff) masks[q] = 0x8000;
            for (k = 0; k < 12; k++)
                if (f4210e0((int32_t)me, (int32_t)(k + 0x12), 0) != 0)     /* buildings of me, for every q */
                    built[q] = (uint16_t)(built[q] + (1u << k));
            built[q] &= (uint16_t)masks[q];
            if (built[q] == masks[q] && q != me) flag = 1;
            if (q == me && M8(0x2378c75) == 1 && M8(0x2378c76) == 2 && (M32(PLR(0x237f42c, me)) & 0x400) == 0)
                built[q] = 0;
        }
        {
            uint8_t left = mask & M8(0x2399989 + L);
            uint16_t want = M16(0x239999a + me * 2 + L);
            if (want != 0) {
                missing[me] = 0;
                for (k = 0; k < 12; k++)
                    if (f4210e0((int32_t)me, (int32_t)(k + 0x12), 0) == 0)
                        missing[me] = (uint16_t)(missing[me] + (1u << k));
                missing[me] &= M16(0x239999a + me * 2 + L);
            } else {
                missing[me] = 0xffff;
            }
            if ((int32_t)time > M8(0x239997f + L) * 0x3c || left != M8(0x2399989 + L) ||
                missing[me] == M16(0x239999a + me * 2 + L) || flag == 1) {
                set_lost(me, time);
                f4174b0();
                return;
            }
        }
        if ((int8_t)M8(0x2378c75) < 5 || M8(0x2378c75) == 8) {
            if (mask == 1u << (me & 31)) {
                set_result(me, 1);
                f4174b0();
                return;
            }
        } else {
            for (q = 0; q < 4; q++)
                if (mask == 1u << q) {
                    for (k = 0; k < 4; k++) M8(PLR(0x2380a1d, k)) = 0xff;
                    M8(PLR(0x2380a1d, q)) = 1;
                    for (k = 0; k < 4; k++) M32(PLR(0x2380a08, k)) = time;
                    f4174b0();
                    return;
                }
        }
        for (q = 0; q < 4; q++) {
            missing[q] = 0;
            if (q == me) continue;
            for (k = 0; k < 12; k++)
                if (f4210e0((int32_t)q, (int32_t)(k + 0x12), 0) == 0)
                    missing[q] = (uint16_t)(missing[q] + (1u << k));
            missing[q] &= M16(0x239999a + q * 2 + L);
            if (missing[q] == M16(0x239999a + q * 2 + L) || M8(PLR(0x2380a1c, q)) == M8(PLR(0x2380a1c, me)))
                counter++;
        }
        for (q = 0; q < 4; q++)
            if ((int16_t)M16(0x23998a4 + L + me * 8 + q * 2) < 0) neg++;
        if (MI32(PLR(0x237f420, me)) >= MI32(0x239998c + L) &&
            (int16_t)M16(PLR(0x237f4a8, me)) >= M8(0x2399990 + L) &&
            (int32_t)time >= M8(0x2399991 + L) * 0x3c && built[me] == masks[me] && counter == 3 && neg == 0) {
            set_result(me, 1);
            f4174b0();
        }
        return;
    }

    if (M8(0x2378ca2) == 0) {
        count_teams(team, time);
        for (q = 0; q < 4; q++) {
            uint8_t t = M8(PLR(0x2380a1c, q));
            if (team[0] + team[1] + team[2] + team[3] - team[t] != 0) continue;
            if (M8(0x239992c + (uint32_t)((int8_t)M8(0x2378c77) * 0x144) + q) == 0xff) continue;
            for (k = 0; k < 4; k++) {
                if (M8(PLR(0x2380a1c, k)) == M8(PLR(0x2380a1c, q)))
                    set_result(k, 1);
                else
                    set_lost(k, time);
            }
        }
    } else {
        for (q = 0; q < 4; q++) {
            uint8_t t = M8(PLR(0x2380a1c, q));
            int32_t v = f4210e0((int32_t)q, 0x1d, 0);
            if (M8(0x239992c + (uint32_t)((int8_t)M8(0x2378c77) * 0x144) + q) == 0xff) v = 0;
            if (v != 0) {
                set_result(q, 0);
                M32(PLR(0x2380a08, q)) = time;
                alive[t]++;
            } else {
                set_lost(q, time);
                counter++;
            }
        }
        for (q = 0; q < 4; q++) {
            uint8_t t = M8(PLR(0x2380a1c, q));
            if (M8(PLR(0x2380a1d, q)) == 0 && counter == 3) set_result(q, 1);
            if (alive[t] != 0 && alive[0] + alive[1] + alive[2] + alive[3] == alive[t])
                for (k = 0; k < 4; k++)
                    if (M8(PLR(0x2380a1c, k)) == t) set_result(k, 1);
        }
    }
    me = M8(0x2399881 + (uint32_t)((int8_t)M8(0x2378c77) * 0x144));
    if (M8(PLR(0x2380a1d, me)) == 0xff && M8(0x239b377) != 0x10) f498cc0(0x10);
    if ((int32_t)((uint32_t)(int8_t)M8(0x2380a1d) * (uint32_t)(int8_t)M8(0x2382029) *
                  (uint32_t)(int8_t)M8(0x2383635) * (uint32_t)(int8_t)M8(0x2384c41)) != 0)
        f4174b0();
}
#undef PLR

/* 0x4174b0  Ghidra FUN_004174b0  reference: functions/0x4174b0.c */
void f4174b0(void) {
    /* per-player choice of the next map block and its cell owners (P1.18c). The index that Ghidra writes as
       CONCAT12(...) & 0xff is the plain loop counter, so each index is counter * 0x160c. */
    uint8_t local_8, bStack_7, bVar1;
    int8_t cStack_6 = -1;
    for (local_8 = 0; local_8 < 4; local_8++) {
        if (M8(0x2380a1d + (uint32_t)local_8 * 0x160c) == 1) {
            cStack_6 = (int8_t)M8(0x2380a1c + (uint32_t)local_8 * 0x160c);
        }
    }
    if (cStack_6 != -1) {
        for (local_8 = 0; local_8 < 4; local_8++) {
            if ((int8_t)M8(0x2380a1c + (uint32_t)local_8 * 0x160c) == cStack_6) {
                M8(0x2380a1d + (uint32_t)local_8 * 0x160c) = 1;
            } else {
                M8(0x2380a1d + (uint32_t)local_8 * 0x160c) = 0xff;
            }
        }
    }
    if ((int8_t)M8(0x2378c75) == 6) {
        M32(0x534e84) = 1;
    }
    if (((int8_t)M8(0x2378c75) < 1) || (4 < (int8_t)M8(0x2378c75))) {
        if ((int8_t)M8(0x2378c75) == 5) {
            M32(0x534e84) = 1;
        } else if ((int8_t)M8(0x2378c75) == 8) {
            M32(0x534e84) = 1;
        } else if ((int8_t)M8(0x2378c75) == 7) {
            M32(0x534e84) = 1;
        }
    } else {
        bVar1 = (uint8_t)(M8(0x2378c76) - 9 + (int32_t)(int8_t)M8(0x2378c75) * 8);
        if (M8(0x2380a1d + (uint32_t)M8(0x2399881 + (uint32_t)M8(0x2378c77) * 0x144) * 0x160c) == 1) {
            if ((int32_t)M8(0x2378c77) < (int32_t)M8(0x5364c0 + bVar1)) {
                M8(0x2378c77) = (uint8_t)(M8(0x2378c77) + 1);
                for (bStack_7 = 0; bStack_7 < 4; bStack_7++) {
                    uint32_t i = (uint32_t)bStack_7 * 0x160c;
                    uint32_t c77 = (uint32_t)M8(0x2378c77) * 0x144;
                    M8(0x2380a1d + i) = 0;
                    M8(0x2380a1c + i) = (uint8_t)(((uint32_t)M8(0x2399947 + c77) >> ((bStack_7 & 0xf) << 1)) & 3);
                    if (bStack_7 != M8(0x2378c6c)) {
                        M8(0x237f4b3 + i) = bStack_7;
                    }
                }
                if (M8(0x239b377) == 1) {
                    f483460(1);
                    f498cc0(2);
                    f498cc0(1);
                }
            } else if ((int32_t)M8(0x2378c77) == (int32_t)M8(0x5364c0 + bVar1)) {
                M32(0x534e84) = 1;
            }
        } else {
            M32(0x534e84) = 1;
        }
    }
    f4126a0();
}

/* 0x417770  Ghidra FUN_00417770  reference: functions/0x417770.c */
void f417770(int32_t param_1) {
    /* per-player history sample of the current year for the economy graphs (P1.18c). acc is the 32-bit sum
       that Ghidra splits over uStack_c, uStack_a and uStack_9. */
    uint32_t g = (uint32_t)param_1 * 0x160c;
    uint32_t acc = 0;
    uint8_t bVar1, bVar8, local_15;
    int32_t local_8 = 0;
    int32_t iVar3, iVar4, iVar7;
    int16_t local_10, sVar2, sVar6;
    uint32_t q15 = 0;
    uint8_t c81 = M8(0x2378c81);
    int bVar5 = 0;
    if (((int8_t)M8(0x2378c75) == 7 || (int8_t)M8(0x2378c75) == 8) && M8(0x2378ca2) == 0) {
        bVar5 = 1;
    }
    for (bVar1 = M8(0x237f493 + g); bVar1 != 0xff; bVar1 = M8(0x237ff01 + (uint32_t)bVar1 * 0x24 + g)) {
        sVar2 = (int16_t)M16(0x534f88 + ((uint32_t)M16(0x237ff02 + (uint32_t)bVar1 * 0x24 + g) >> 10) * 2);
        acc = acc + (uint32_t)(int32_t)sVar2;
    }
    iVar7 = (int32_t)acc;
    if (((!bVar5) && ((iVar7 = f4210e0(param_1, 0x1d, 0)) < 1)) || ((bVar5) && (acc == 0))) {
        M16(0x23807c4 + (uint32_t)c81 * 2 + g) = 0;
        if (c81 != 0) {
            M16(0x2380828 + (uint32_t)c81 * 2 + g) = M16(0x2380826 + (uint32_t)c81 * 2 + g);
            M16(0x238088c + (uint32_t)c81 * 2 + g) = M16(0x238088a + (uint32_t)c81 * 2 + g);
            M16(0x23808f0 + (uint32_t)c81 * 2 + g) = M16(0x23808ee + (uint32_t)c81 * 2 + g);
            M8(0x2380954 + (uint32_t)c81 + g) = M8(0x2380953 + (uint32_t)c81 + g);
            M8(0x2380986 + (uint32_t)c81 + g) = M8(0x2380985 + (uint32_t)c81 + g);
            M8(0x23809b8 + (uint32_t)c81 + g) = M8(0x23809b7 + (uint32_t)c81 + g);
        }
        M8(0x2380a29 + g) = M8(0x2380a1d + g);
        M8(0x2380a1d + g) = 0xff;
        if (M8(0x2380a1d + g) != M8(0x2380a29 + g)) {
            M32(0x2380a08 + g) = M32(0x2378c54) >> 4;
        }
    } else {
        bVar1 = M8(0x237f48c + g);
        while (local_15 = bVar1, local_15 != 0xff) {
            bVar8 = (uint8_t)(M16(0x237f4ee + (uint32_t)local_15 * 0xc + g) >> 10);
            if ((bVar8 < 0x1e) || (0x21 < bVar8)) {
                local_8 = local_8 + (int32_t)(((uint32_t)(int32_t)(int16_t)M16(0x534f88 + (uint32_t)bVar8 * 2) *
                                               (uint32_t)M8(0x237f4f2 + (uint32_t)local_15 * 0xc + g)) /
                                              (int32_t)(uint32_t)M8(0x53516c + (uint32_t)bVar8)) ;
            }
            bVar1 = M8(0x237f4ed + (uint32_t)local_15 * 0xc + g);
        }
        M16(0x2380828 + (uint32_t)c81 * 2 + g) = (uint16_t)(local_8 / 10);
        M16(0x238088c + (uint32_t)c81 * 2 + g) = (uint16_t)((int32_t)M32(0x2380a00 + g) / 10);
        M16(0x23808f0 + (uint32_t)c81 * 2 + g) = (uint16_t)((int32_t)M32(0x237f420 + g) / 10);
        M8(0x2380954 + (uint32_t)c81 + g) = (uint8_t)(acc / 100);
        M8(0x2380986 + (uint32_t)c81 + g) = (uint8_t)((int32_t)M32(0x23809fc + g) / 100);
        M8(0x23809b8 + (uint32_t)c81 + g) = M8(0x237f4a8 + g);
        if (M16(0x23809ea + g) != 0) {
            q15 = (((uint32_t)M16(0x23809ec + g) * 100) / (uint32_t)M16(0x23809ea + g)) & 0xffffff;
        }
        if (bVar5) {
            iVar7 = (int32_t)M32(0x23809fc + g);
            iVar3 = (int32_t)M32(0x2380a00 + g);
            iVar4 = (int32_t)M32(0x23809f0 + g);
            local_10 = f401820(q15 * 0x19);
            local_10 = (int16_t)((int16_t)(acc / 10) + (int16_t)(iVar7 / 0x32) + (int16_t)(iVar3 / 0x32) +
                                 (int16_t)(iVar4 / 10) + local_10);
        } else {
            sVar6 = f401820(M32(0x237f420 + g));
            sVar2 = (int16_t)M16(0x237f4a8 + g);
            iVar7 = (int32_t)M32(0x23809fc + g);
            iVar3 = (int32_t)M32(0x2380a00 + g);
            iVar4 = (int32_t)M32(0x23809f0 + g);
            local_10 = f401820(q15 * 0x19);
            local_10 = (int16_t)(sVar6 + (int16_t)(local_8 / 100) + (int16_t)(acc / 100) + sVar2 +
                                 (int16_t)(iVar7 / 0x32) + (int16_t)(iVar3 / 0x32) + (int16_t)(iVar4 / 100) + local_10);
        }
        M16(0x23807c4 + (uint32_t)c81 * 2 + g) = (uint16_t)local_10;
    }
}

/* 0x417e30  Ghidra FUN_00417e30  reference: functions/0x417e30.c */
void f417e30(void) {
    /* average each cell pair of the 25 rows of every map block (P1.18c). */
    int32_t l8, l10;
    for (l8 = 0; l8 < 0x19; l8++) {
        uint32_t iVar1 = (uint32_t)l8 * 2;
        for (l10 = 0; l10 < (int32_t)M32(0x534e80); l10++) {
            uint32_t g = (uint32_t)l10 * 0x160c;
            uint32_t k = (uint32_t)l8;
            M16(0x23807c4 + k * 2 + g) = (uint16_t)((M16(0x23807c4 + k * 4 + g) + M16(0x23807c6 + k * 4 + g)) / 2);
            M16(0x2380828 + k * 2 + g) = (uint16_t)((M16(0x2380828 + k * 4 + g) + M16(0x238082a + k * 4 + g)) / 2);
            M16(0x238088c + k * 2 + g) = (uint16_t)((M16(0x238088c + k * 4 + g) + M16(0x238088e + k * 4 + g)) / 2);
            M16(0x23808f0 + k * 2 + g) = (uint16_t)((M16(0x23808f0 + k * 4 + g) + M16(0x23808f2 + k * 4 + g)) / 2);
            M8(0x2380954 + k + g) = (uint8_t)((M8(0x2380954 + iVar1 + g) + M8(0x2380955 + iVar1 + g)) / 2);
            M8(0x2380986 + k + g) = (uint8_t)((M8(0x2380986 + iVar1 + g) + M8(0x2380987 + iVar1 + g)) / 2);
            M8(0x23809b8 + k + g) = (uint8_t)((M8(0x23809b8 + iVar1 + g) + M8(0x23809b9 + iVar1 + g)) / 2);
        }
    }
    M8(0x2378c81) = 0x19;
    M8(0x2378c80) = (uint8_t)(M8(0x2378c80) + 1);
}

/* 0x4180a0  Ghidra FUN_004180a0  reference: functions/0x4180a0.c */
void f4180a0(int32_t param_1) {
    /* people growth/tax step for player param_1 (P1.18c). Ghidra's stack byte cStack_9 and the
       partial writes of local_d are kept as separate variables. */
    uint32_t g = (uint32_t)param_1 * 0x160c;
    int32_t iVar2 = 0x28 - (int32_t)M8(0x237f4b0 + g);
    uint32_t local_d;
    int8_t cStack_9;
    int8_t cVar1;
    f4210e0(param_1, 0x13, 0);
    cVar1 = f4210e0(param_1, 0x19, 0);
    local_d = ((uint32_t)iVar2 << 8) | (uint8_t)cVar1;
    cStack_9 = (int8_t)((uint32_t)iVar2 >> 24);
    if ((cVar1 != 0) && (0 < iVar2)) {
        local_d = (uint32_t)iVar2 * 0x400;
        cStack_9 = (int8_t)(((uint32_t)(iVar2 * 4)) >> 24);
    }
    if (cStack_9 < 0) {
        uint32_t t = ((local_d >> 8) << 1) & 0xffffff;
        local_d = t << 8;
    }
    M16(0x237f4aa + g) = (uint16_t)((local_d >> 8) << 3);
}

/* 0x418130  Ghidra FUN_00418130  reference: functions/0x418130.c */
void f418130(int32_t param_1) {
    /* per-player flags for the growth screen (P1.18c). (&DAT_0237f4a8)[p*0xb06] is a word array: stride 0x160c. */
    uint32_t g = (uint32_t)param_1 * 0x160c;
    int8_t cVar2 = f4210e0(param_1, 0x12, 0);
    uint8_t local_6;
    int32_t iVar4, iVar5;
    uint8_t bVar3;
    if (cVar2 == 0) {
        local_6 = 0;
    } else {
        int16_t sVar1 = (int16_t)M16(0x237f4a8 + g);
        iVar4 = f4210e0(param_1, 0x12, 0);
        local_6 = (uint8_t)((int32_t)sVar1 / iVar4);
    }
    if (local_6 < 10) {
        M8(0x237f4b0 + g) = 0x1e;
    } else {
        M8(0x237f4b0 + g) = 0x28;
    }
    M8(0x237f49a + g) = 0;
    iVar4 = (int32_t)M32(0x237f420 + g);
    bVar3 = (uint8_t)(((uint32_t)M8(0x237f4f2 + (uint32_t)M8(0x237f442 + g) * 0xc + g) * 100) /
                      (uint32_t)M8(0x535189));
    iVar5 = f4210e0(param_1, 0x12, 1);
    if ((((iVar5 < 4) && (iVar4 < (int32_t)M32(0x534fac))) || (bVar3 < 0x4b)) &&
        ((M32(0x2378c54) >> 4) < 0x78)) {
        M8(0x237f49a + g) = 1;
    }
    iVar5 = f4210e0(param_1, 0x12, 1);
    if (((iVar5 < 3) && (iVar4 < (int32_t)M32(0x534fac))) && (bVar3 < 0x50)) {
        M8(0x237f49a + g) = 2;
    }
    if ((4 < local_6) && (M8(0x237f49a + g) == 1)) {
        M8(0x237f4b0 + g) = M8(0x237f4b0 + g);
    }
}

