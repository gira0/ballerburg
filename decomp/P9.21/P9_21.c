/* P9.21: C reconstruction 0x49fa90-0x4a1d80 (40 functions) of Ballerburg.exe.
   Level L1 = compiles with gcc -std=c99 -fno-strict-aliasing -fwrapv. Callees in other modules and library
   code are declared below (prototypes only). Thiscall callees take self as their first argument.
   Thunks f4a19d0..f4a1d80 are "jmp [slot]" tail jumps: the arguments of the caller pass through to the
   callee, so they are written with no arguments and call bridge_tail(slot).
   Widths of unnamed globals come from objdump (mov BYTE/WORD/DWORD PTR ds:...), see notes/P9.21-*.md. */
#include "arena.h"
#include "protos.h"
#include <math.h>

/* ---- other modules and library code (prototypes only) ---- */
void f49f9e0(int32_t slot);
void f4a2250(uint32_t rec);
void f4a2130(uint32_t rec);
void f4a8e80(uint32_t obj);
void f4a8ec0(uint32_t obj);
uint32_t f4a8e60(void);
int32_t f401820(int32_t value);                 /* integer square root (other module) */
void f412710(void);
void f4074b0(int32_t player, int32_t a, int32_t b);
void f4393d0(void);
void f4ddd06(uint32_t buf, int32_t a, int32_t b);
void f4b8b92(uint32_t dst, uint32_t fmt, ...);  /* sprintf-like (library, vararg) */
uint32_t lib_LoadLibraryA(uint32_t name);       /* library */
uint32_t lib_GetProcAddress(uint32_t module, uint32_t name);
void lib_FreeLibrary(uint32_t module);
void bridge_tail(uint32_t slot);                /* jmp [slot]: pass-through tail call */
void bridge_call0(uint32_t fn);                 /* call of a function pointer value */

/* ---- helpers ---- */
#define S8(a)   (*(int8_t  *)(arena + (uint32_t)(a)))
#define S16(a)  (*(int16_t *)(arena + (uint32_t)(a)))
#define U8(a)   M8(a)
#define U16(a)  M16(a)
#define SCRATCH 0x2680000u             /* arena scratch for the 1024-byte stack buffer of f4a18f0 */

/* Byte offset of level-indexed tables: signed byte at 0x2378c77 times k (0x144 per level, 0x51 dwords). */
static inline uint32_t sel144(void) { return (uint32_t)((int32_t)S8(0x2378c77) * 0x144); }
static inline uint32_t sel51(void)  { return (uint32_t)((int32_t)S8(0x2378c77) * 0x51); }
/* Per-player block of the record table at 0x237f420: stride 0x160c. */
static inline uint32_t pb(uint32_t i) { return i * 0x160cu; }
/* Entry k of the 16-bit sine/angle table at 0x239ad40. */
static inline int32_t tab_ad40(int32_t k) { return S16(0x239ad40u + (uint32_t)k * 2u); }

/* ---- the list of active objects (records of 0x58 bytes at 0x22277e0) ---- */

/* 0x49fa90  Ghidra FUN_0049fa90 */
void f49fa90(int32_t param_1) {
    int32_t iVar1 = MI32(0x22229a4);
    uint32_t rec = (uint32_t)param_1 * 0x58u;
    MI32(0x22229a4) = param_1;
    MI32(0x22277e0 + rec) = -1;
    if (iVar1 == -1) {
        MI32(0x22277e4 + rec) = -1;
    } else {
        MI32(0x22277e4 + rec) = iVar1;
        MI32(0x22277e0 + (uint32_t)iVar1 * 0x58u) = param_1;
    }
    uint32_t obj = M32(0x22277f0 + rec);
    M32(obj + 0xd8) = M32(obj + 0xd8) | 0x48200u;
}

/* 0x49faf0  Ghidra FUN_0049faf0 */
void f49faf0(int32_t param_1) {
    uint32_t rec = (uint32_t)param_1 * 0x58u;
    if (M32(0x22277f0 + rec) != 0) {
        f4a2250(M32(0x22277f0 + rec));
        f4a2130(M32(0x22277f0 + rec));
    }
    if (MI32(0x22277e0 + rec) == -1) {
        MI32(0x22229a4) = MI32(0x22277e4 + rec);
    } else {
        MI32(0x22277e4 + (uint32_t)MI32(0x22277e0 + rec) * 0x58u) = MI32(0x22277e4 + rec);
    }
    uint32_t uVar1 = M32(0x22229a0);
    if (MI32(0x22277e4 + rec) == -1) {
        M32(0x22229a0) = (uint32_t)param_1;
        M32(0x22277e0 + rec) = uVar1;
        return;
    }
    M32(0x22229a0) = (uint32_t)param_1;
    M32(0x22277e0 + (uint32_t)MI32(0x22277e4 + rec) * 0x58u) = M32(0x22277e0 + rec);
    M32(0x22277e0 + rec) = uVar1;
}

/* 0x49fba0  Ghidra FUN_0049fba0: per-frame movement of the active objects */
void f49fba0(void) {
    float fVar1, fVar2, fVar3, fVar4, fVar6, fVar7, fVar8;
    int32_t iVar5, iVar9, iVar10, iVar12;
    uint32_t uVar11;

    iVar12 = MI32(0x2378c54);
    iVar5 = MI32(0x22229ac);
    iVar10 = MI32(0x22229a4);
    iVar9 = iVar5;
    MI32(0x22229a4) = iVar10;
    while (iVar9 != -1) {
        iVar5 = MI32(0x2228ff4 + (uint32_t)iVar9 * 0x2c);
        if (MI32(M32(0x2228ffc + (uint32_t)iVar9 * 0x2c) + 4) +
                MI32(0x2228ff8 + (uint32_t)iVar9 * 0x2c) <= iVar12) {
            f49f9e0(iVar9);
            iVar10 = MI32(0x22229a4);
        }
        iVar9 = iVar5;
        MI32(0x22229a4) = iVar10;
    }
    if (iVar10 != -1) {
        for (;;) {
            uint32_t rec = (uint32_t)iVar10 * 0x58u;
            iVar5 = MI32(0x22277e4 + rec);
            if (iVar12 < MI32(0x22277ec + rec) + MI32(0x22277e8 + rec)) {
                uint32_t obj = M32(0x22277f0 + rec);
                iVar10 = (int32_t)obj;
                iVar12 = iVar12 - MI32(0x22277e8 + rec);
                if ((U8(0x2227814 + rec) & 2) == 0) {
                    fVar3 = (float)iVar12;
                    fVar1 = MF(0x22277f8 + rec);
                    fVar2 = MF(0x22277f4 + rec);
                    MI32(obj + 0x54) = 0;
                    MI32(obj + 0x58) = 0;
                    MI32(obj + 0x60) = 0;
                    MF(obj + 0x50) = fVar3 * fVar1 + fVar2;
                    fVar1 = MF(0x2227800 + rec);
                    fVar2 = MF(0x22277fc + rec);
                    MI32(obj + 0x68) = 0;
                    MI32(obj + 0x70) = 0;
                    MI32(obj + 0x74) = 0;
                    MF(obj + 0x64) = fVar3 * fVar1 + fVar2;
                    MF(obj + 0x78) = fVar3 * MF(0x2227808 + rec) + MF(0x2227804 + rec);
                    M32(M32(obj + 0x144)) =
                        (uint32_t)((MI32(0x2227810 + rec) * iVar12 + MI32(0x222780c + rec)) * 0x1000000) | 0xffffffu;
                } else {
                    float s1 = (float)sin((double)MF(0x2227830 + rec));
                    float c1 = (float)cos((double)MF(0x2227830 + rec));
                    float s2 = (float)sin((double)MF(0x2227834 + rec));
                    float c2 = (float)cos((double)MF(0x2227834 + rec));
                    fVar7 = (float)iVar12;
                    fVar6 = fVar7 * MF(0x22277f8 + rec) + MF(0x22277f4 + rec);
                    fVar8 = fVar7 * MF(0x2227800 + rec) + MF(0x22277fc + rec);
                    fVar7 = fVar7 * MF(0x2227808 + rec) + MF(0x2227804 + rec);
                    MI32(obj + 0x60) = 0;
                    MF(obj + 0x50) = fVar6 * c2;
                    MF(obj + 0x54) = s2 * fVar8 * s1;
                    MF(obj + 0x58) = fVar7 * s2 * c1;
                    MF(obj + 0x64) = c1 * fVar8;
                    MF(obj + 0x68) = -(fVar7 * s1);
                    MF(obj + 0x70) = -(fVar6 * s2);
                    MF(obj + 0x74) = fVar8 * c2 * s1;
                    MF(obj + 0x78) = fVar7 * c2 * c1;
                    uVar11 = (uint32_t)(MI32(0x2227810 + rec) * iVar12 + MI32(0x222780c + rec)) & 0xffu;
                    M32(M32(obj + 0x144)) = (((uVar11 << 8) | uVar11) << 8 | uVar11) << 8 | uVar11;
                }
                fVar1 = (float)iVar12;
                if ((U8(0x2227814 + rec) & 1) != 0) {
                    MF(obj + 0xc0) = fVar1 * MF(0x2227824 + rec) + MF(0x2227818 + rec);
                    MF(obj + 0xc4) = fVar1 * MF(0x2227828 + rec) + MF(0x222781c + rec);
                    MF(obj + 0xc8) = fVar1 * MF(0x222782c + rec) + MF(0x2227820 + rec);
                }
            } else {
                f49faf0(iVar10);
            }
            if (iVar5 == -1) break;
            iVar10 = iVar5;
            iVar12 = MI32(0x2378c54);
        }
    }
}

/* 0x49fe10  Ghidra FUN_0049fe10: spawn the object samples of the active list */
void f49fe10(void) {
    int32_t iVar12, iVar13, iVar6, local_24;
    float fVar7, fVar8, fVar9, fVar10;
    double fsinA, fcosA;
    uint8_t uVar2, uVar3, uVar4, uVar5;
    uint32_t pa;          /* arena address of the current float sample (pfVar11) */
    uint32_t pCount;      /* arena address of the count (piVar1) */

    MI32(0x222b264) = 0;
    iVar12 = MI32(0x22229ac);
    if (iVar12 == -1) {
        M32(M32(0x2378a6c) + 0x140) = M32(0x2378a74);
        return;
    }
    do {
        local_24 = 0;
        iVar13 = iVar12 * 0x2c;
        fsinA = sin((double)MF(0x2229014 + (uint32_t)iVar13));
        iVar6 = MI32(0x2229000 + (uint32_t)iVar13);
        fVar7 = MF(0x2229008 + (uint32_t)iVar13);
        fVar8 = MF(0x2229010 + (uint32_t)iVar13);
        uVar2 = U8(0x2229018 + (uint32_t)iVar13);
        fVar9 = MF(0x2229004 + (uint32_t)iVar13);
        uVar3 = U8(0x2229019 + (uint32_t)iVar13);
        fVar10 = MF(0x222900c + (uint32_t)iVar13);
        uVar4 = U8(0x222901a + (uint32_t)iVar13);
        pCount = M32(M32(0x2228ffc + (uint32_t)iVar13)) + 4u +
                 (uint32_t)((MI32(0x2378c54) - MI32(0x2228ff8 + (uint32_t)iVar13)) * 8);
        fcosA = cos((double)MF(0x2229014 + (uint32_t)iVar13));
        if (0 < MI32(pCount)) {
            pa = M32(M32(0x2228ffc + (uint32_t)iVar13) +
                     (uint32_t)((MI32(0x2378c54) - MI32(0x2228ff8 + (uint32_t)iVar13)) * 8)) + 8u;
            do {
                iVar13 = (int32_t)f4a8e60();
                if (iVar13 != 0) {
                    uint32_t o = (uint32_t)iVar13;
                    MI32(o + 0x48) = MI32(0x2378c54) + 2;
                    MF(o + 0x8) = ((float)fcosA * MF(pa - 8) - (float)fsinA * MF(pa)) * fVar8 + fVar9;
                    MF(o + 0xc) = fVar7 - fVar8 * MF(pa - 4);
                    MF(o + 0x10) = ((float)fsinA * MF(pa - 8) + (float)fcosA * MF(pa)) * fVar8 + fVar10;
                    M32(o + 0x20) = (uint32_t)U8(pa + 0xd) + (uint32_t)iVar6;
                    MF(o + 0x14) = fVar8 * MF(pa + 4);
                    MF(o + 0x18) = fVar8 * MF(pa + 8);
                    U8(o + 0x1e) = uVar2;
                    U8(o + 0x1f) = U8(pa + 0xc);
                    U8(o + 0x1d) = uVar3;
                    U8(o + 0x1c) = uVar4;
                    MI32(o + 0x4c) = 0;
                    MI32(o + 0x50) = 0;
                    MI32(o + 0x54) = 0;
                    MI32(o + 0x58) = 0;
                    MI32(o + 0x5c) = 0;
                    MI32(o + 0x60) = 0;
                    MI32(o + 0x64) = 0;
                    MI32(o + 0x68) = 0;
                    U8(o + 0x6f) = 0;
                    U8(o + 0x6e) = 0;
                    U8(o + 0x6d) = 0;
                    U8(o + 0x6c) = 0;
                    MI32(o + 0x70) = 0;
                    f4a8e80(o);
                    M32(0x22229b0 + (uint32_t)MI32(0x222b264) * 4u) = o;
                    MI32(0x222b264) = MI32(0x222b264) + 1;
                }
                local_24 = local_24 + 1;
                pa = pa + 0x18;
            } while (local_24 < MI32(pCount));
        }
        iVar13 = iVar12 * 0xb;
        iVar12 = MI32(0x2228ff4 + (uint32_t)iVar13 * 4u);
    } while (MI32(0x2228ff4 + (uint32_t)iVar13 * 4u) != -1);
    M32(M32(0x2378a6c) + 0x140) = M32(0x2378a74);
}

/* 0x4a0010  Ghidra FUN_004a0010 */
void f4a0010(void) {
    int32_t i = 0;
    if (MI32(0x222b264) < 1) {
        M32(M32(0x2378a6c) + 0x140) = M32(0x2378a74);
        return;
    }
    do {
        f4a8ec0(M32(0x22229b0 + (uint32_t)i * 4u));
        i = i + 1;
    } while (i < MI32(0x222b264));
    M32(M32(0x2378a6c) + 0x140) = M32(0x2378a74);
}

/* 0x4a0090  Ghidra FUN_004a0090: one step of a moving object (16-bit fields of the record) */
uint32_t f4a0090(uint32_t param_1, int32_t param_2) {
    int16_t *o = (int16_t *)(arena + param_1);
    uint32_t uVar3 = ((uint32_t)(param_2 >> 5)) & 0xffu;
    int32_t iVar8 = (MI32(0x2384c60 + uVar3 * 8) - o[6]) + MI32(0x2399868);
    int32_t iVar7 = (MI32(0x2384c64 + uVar3 * 8) - o[8]) + MI32(0x239986c);
    int32_t iVar4 = f401820(iVar8 * iVar8 + (int32_t)o[7] * (int32_t)o[7] + iVar7 * iVar7);
    int16_t sVar5, sVar6, sVar1;
    if (iVar4 == 0) {
        sVar5 = 0;
        sVar6 = 0;
        sVar1 = 0;
    } else {
        iVar4 = (o[2] * iVar4) / (int32_t)o[1];
        sVar5 = (int16_t)((uint32_t)(iVar4 * iVar8 + 0x8000) >> 16);
        sVar6 = (int16_t)((uint32_t)(0x8000 - o[7] * iVar4) >> 16);
        sVar1 = (int16_t)((uint32_t)(iVar4 * iVar7 + 0x8000) >> 16);
    }
    o[6] = (int16_t)(o[6] + sVar5);
    o[7] = (int16_t)(o[7] + sVar6);
    o[8] = (int16_t)(o[8] + sVar1);
    o[7] = (int16_t)(S16(0x239996c + sel144()) + o[7]);
    if (o[0] == 0x11 || o[0] == 0xe) {
        uint32_t sinb = M32(0x2385498);     /* the sine table is reached through this pointer */
        if (o[9] < 1) {
            if (o[9] == 0) {
                o[7] = (int16_t)(o[7] >> 1);
                o[8] = (int16_t)(o[8] >> 1);
                o[6] = (int16_t)(o[6] >> 1);
                o[9] = -1;
            }
        } else {
            int32_t iVar4b = (S16(sinb + ((((uint32_t)(int32_t)o[11] + 0x400u) & 0xfffu)) * 2u) * 0x2d) >> 12;
            o[6] = (int16_t)(((int32_t)S16(sinb - 0x800u + ((uint32_t)((int32_t)o[10] + 0x400)) * 2u) * iVar4b) >> 12)
                   + o[6];
            o[7] = (int16_t)(o[7] + (int16_t)((S16(sinb + (uint32_t)((int32_t)o[11] * 2)) * -0x2d) >> 12));
            sVar1 = (int16_t)(((int32_t)S16(sinb + (((uint32_t)((int32_t)o[10] + 0x400)) & 0xfffu) * 2u) * iVar4b) >> 12)
                    + o[8];
            o[8] = sVar1;
            sVar1 = (int16_t)f4a02d0((int32_t)o[6], (int32_t)sVar1);
            uint16_t uVar2 = (uint16_t)(((uint32_t)(int32_t)sVar1 + 0x400u) & 0xfffu);
            o[10] = (int16_t)uVar2;
            sVar1 = (int16_t)f4a02d0(
                ((int32_t)S16(sinb + (((0x400u - (uint32_t)(int32_t)(int16_t)uVar2) & 0xfffu)) * 2u) * (int32_t)o[8] -
                 (int32_t)S16(sinb + (((uint32_t)-(int32_t)(int16_t)uVar2) & 0xfffu) * 2u) * (int32_t)o[6]) >> 12,
                (int32_t)o[7]);
            o[1] = (int16_t)(o[1] - 2);
            o[9] = (int16_t)(o[9] - 1);
            o[11] = sVar1;
        }
    }
    o[12] = o[3];
    o[13] = o[4];
    o[3] = (int16_t)(o[6] + o[3]);
    o[14] = o[5];
    o[4] = (int16_t)(o[7] + o[4]);
    o[5] = (int16_t)(o[8] + o[5]);
    return 0;
}

/* 0x4a02d0  Ghidra FUN_004a02d0: angle of a vector (x = param_1, y = param_2) as a 12-bit value, via the
   16-bit table at 0x239ad40. Pure: no calls outside the module. */
uint32_t f4a02d0(int32_t param_1, int32_t param_2) {
    int32_t iVar1, iVar2, iVar3;

    if (0 < param_1) {
        if (param_2 < 1) {
            if (-param_2 < param_1) {
                iVar3 = 0xff;
                iVar2 = 0x80;
                do {
                    iVar1 = iVar2;
                    if ((param_2 * -0x1000) / param_1 <= tab_ad40(iVar3)) iVar1 = -iVar2;
                    iVar3 = iVar3 + iVar1;
                    iVar2 = iVar2 >> 1;
                } while (iVar2 != 0);
                return (uint32_t)(-(0x1000 - iVar3)) & 0xfffu;
            }
            iVar2 = 0xff;
            param_2 = (param_1 * 0x1000) / param_2;
            iVar3 = 0x80;
            do {
                iVar1 = iVar3;
                if (-tab_ad40(iVar2) == param_2 || -param_2 < tab_ad40(iVar2)) iVar1 = -iVar3;
                iVar2 = iVar2 + iVar1;
                iVar3 = iVar3 >> 1;
            } while (iVar3 != 0);
            return (uint32_t)(-(iVar2 + 0xc00)) & 0xfffu;
        }
        if (param_2 < param_1) {
            iVar2 = 0xff;
            iVar3 = 0x80;
            do {
                iVar1 = iVar3;
                if ((param_2 * 0x1000) / param_1 <= tab_ad40(iVar2)) iVar1 = -iVar3;
                iVar2 = iVar2 + iVar1;
                iVar3 = iVar3 >> 1;
            } while (iVar3 != 0);
            return (uint32_t)(-iVar2) & 0xfffu;
        }
        iVar2 = 0x80;
        iVar3 = 0xff;
        do {
            iVar1 = iVar2;
            if ((param_1 * 0x1000) / param_2 <= tab_ad40(iVar3)) iVar1 = -iVar2;
            iVar3 = iVar3 + iVar1;
            iVar2 = iVar2 >> 1;
        } while (iVar2 != 0);
        return (uint32_t)(-(0x400 - iVar3)) & 0xfffu;
    }
    if (0 < param_2) {
        if (-param_2 == param_1 || -param_1 < param_2) {
            iVar2 = 0xff;
            iVar3 = 0x80;
            do {
                iVar1 = iVar3;
                if ((param_1 * -0x1000) / param_2 <= tab_ad40(iVar2)) iVar1 = -iVar3;
                iVar2 = iVar2 + iVar1;
                iVar3 = iVar3 >> 1;
            } while (iVar3 != 0);
            return (uint32_t)(-(iVar2 + 0x400)) & 0xfffu;
        }
        param_1 = (param_2 * 0x1000) / param_1;
        iVar3 = 0xff;
        iVar2 = 0x80;
        do {
            iVar1 = iVar2;
            if (-tab_ad40(iVar3) == param_1 || -param_1 < tab_ad40(iVar3)) iVar1 = -iVar2;
            iVar3 = iVar3 + iVar1;
            iVar2 = iVar2 >> 1;
        } while (iVar2 != 0);
        return (uint32_t)(-(0x800 - iVar3)) & 0xfffu;
    }
    if (param_1 == 0 && param_2 == 0) return 0;
    if (param_2 != param_1 && -param_2 <= -param_1) {
        if (param_1 == 0) return 0x400;
        iVar2 = 0xff;
        iVar3 = 0x80;
        do {
            iVar1 = iVar3;
            if ((param_2 * 0x1000) / param_1 <= tab_ad40(iVar2)) iVar1 = -iVar3;
            iVar2 = iVar2 + iVar1;
            iVar3 = iVar3 >> 1;
        } while (iVar3 != 0);
        return (uint32_t)(-(iVar2 + 0x800)) & 0xfffu;
    }
    if (param_2 == 0) return 0x800;
    iVar2 = 0x80;
    iVar3 = 0xff;
    do {
        iVar1 = iVar2;
        if ((param_1 * 0x1000) / param_2 <= tab_ad40(iVar3)) iVar1 = -iVar2;
        iVar3 = iVar3 + iVar1;
        iVar2 = iVar2 >> 1;
    } while (iVar2 != 0);
    return (uint32_t)(-(0xc00 - iVar3)) & 0xfffu;
}

/* 0x4a0510  Ghidra FUN_004a0510: reset of the match state (all players, all record tables).
   Element widths: the stores of the 0x583 / 0xb06 / 0x160c strides are 4 / 2 / 1 byte per the Ghidra pointer
   types; the globals of unnamed width follow their objdump mov (BYTE/WORD/DWORD). */
uint32_t f4a0510(void) {
    uint32_t local_8, iVar4, iVar3;
    uint8_t bVar1;
    uint32_t uVar2;
    int8_t c75 = S8(0x2378c75), c76 = S8(0x2378c76);

    bVar1 = U8(0x2399880 + sel144() + 1);
    M32(0x2378c6c) = (uint32_t)bVar1;
    if ((uint8_t)S8(0x2399978 + sel144()) > 199) {
        U8(0x2399978 + sel144()) = 199;
    }
    f412710();
    for (local_8 = 0; local_8 < 4; local_8++) {
        uint32_t p = pb(local_8);
        M32(0x2378c88 + local_8 * 4) = 0;
        M32(0x2378c84 + local_8 * 4) = 0;
        M32(0x237f428 + p) = 0;
        U8(0x237f443 + p) = 0;
        U8(0x237f487 + p) = U8(sel144() + 0x2399886 + local_8);
        U8(0x237f498 + p) = U8(sel144() + 0x2399882 + local_8);
        U16(0x237f4a8 + p) = 0;
        U16(0x237f4ac + p) = 0;
        if (U8(0x237f498 + p) == 0) {
            M32(0x237f420 + p) = M32(0x2399894 + 4u * (sel51() + local_8));
            M32(0x237f424 + p) = 0;
            U8(0x237f441 + p) = 5;
        } else {
            M32(0x237f420 + p) = 0;
            M32(0x237f424 + p) = M32(0x2399894 + 4u * (sel51() + local_8));
            U8(0x237f441 + p) = 0;
        }
        if (c75 < 5 || (c75 == 8 && c76 < 5)) {
            U16(0x237f4a8 + p) = (uint16_t)U8(0x23998cc + local_8 + sel144());
        }
        if ((((c75 < 1) || (4 < c75)) && (c75 != 6)) && ((c75 != 5 || (8 < c76)))) {
            if (((c75 == 7) || (c75 == 8)) && (S8(0x2378ca2) > 0)) {
                M32(0x237f434 + p) = 0x55555555u;
                M32(0x237f438 + p) = 0x44551554u;
                M32(0x237f43c + p) = 1;
            } else if (((c75 == 7) || (c75 == 8)) && (S8(0x2378ca2) == 0)) {
                M32(0x237f434 + p) = 0x15555555u;
                M32(0x237f438 + p) = 0x40000000u;
                M32(0x237f43c + p) = 1;
                U8(0x237f441 + p) = 0;
            } else if ((c75 == 5) && (c76 > 8)) {
                M32(0x237f434 + p) = 0;
                M32(0x237f438 + p) = 0;
                M32(0x237f43c + p) = 0;
            }
        } else {
            M32(0x237f434 + p) = 0x55555555u;
            M32(0x237f438 + p) = 0x44551554u;
            M32(0x237f43c + p) = 1;
            U8(0x2380a1c + p) = (uint8_t)(((uint32_t)U8(0x2399947 + sel144()) >> ((local_8 << 1) & 0x1f)) & 3);
        }
        U8(0x237f440 + p) = 100;
        M32(0x237f4dc + p) = 0;
        M32(0x237f4e0 + p) = 0;
        M32(0x237f4e4 + p) = 0;
        M32(0x237f4e8 + p) = 0;
        U8(0x239995c + local_8) = (uint8_t)(U8(0x239995c + local_8) | 4);
        M32(0x2399aa0 + local_8 * 4) = M32(0x2399aa0 + local_8 * 4) | 4;
        U8(0x237f488 + p) = U8(0x239988a + local_8 + sel144());
        M32(0x237f42c + p) = M32(0x23999a4 + 4u * (sel51() + local_8));
        M32(0x237f430 + p) = 4;
        U16(0x237f49e + p) = 0;
        U16(0x237f4a0 + p) = 0;
        U16(0x237f4a2 + p) = 0xff;
        U8(0x237f4a6 + p) = 0;
        U8(0x237f4a7 + p) = 0;
        U8(0x237f4b1 + p) = 0;
        U8(0x237f4b2 + p) = 0;
        U16(0x237f4a4 + p) = 0;
        U8(0x237f478 + p) = 0;
        U8(0x237f479 + p) = 0;
        U16(0x237f47a + p) = 0;
        U8(0x237f486 + p) = 0;
        U8(0x237f489 + p) = 0;
        U8(0x237f48a + p) = 0;
        U8(0x237f48b + p) = 0xff;
        U16(0x237f484 + p) = 0;
        U8(0x237f4b3 + p) = (uint8_t)local_8;
        U8(0x237f4b4 + p) = 0;
        U8(0x237f499 + p) = 0xff;
        U8(0x237f4b0 + p) = 0x1e;
        U16(0x237f4aa + p) = 0;
        U8(0x237f49a + p) = 0;
        if (U8(0x237f498 + p) == 0) {
            U8(0x237f49b + p) = U8(0x2399dfc + U8(0x2399d40));
        } else {
            int32_t v = (int8_t)U8(0x237f487 + p);
            int32_t s = v >> 7;
            U8(0x237f49b + p) = (uint8_t)((v ^ s) - s);
        }
        U8(0x237f49c + p) = 0;
        U8(0x2380a1d + p) = 0;
        U8(0x2380a29 + p) = 0;
        U16(0x23809ea + p) = 0;
        U16(0x23809ec + p) = 0;
        M32(0x23809f0 + p) = 0;
        M32(0x23809f4 + p) = 0;
        M32(0x2380a0c + p) = 0;
        M32(0x23809f8 + p) = 0;
        M32(0x23809fc + p) = 0;
        M32(0x2380a00 + p) = 0;
        M32(0x2380a04 + p) = 0;
        M32(0x2380a08 + p) = 0;
        U16(0x23809ee + p) = 0;
        U16(0x2380a14 + p) = 0;
        U16(0x2380a18 + p) = 0;
        U16(0x2380a16 + p) = 0;
        U16(0x2380a1a + p) = 0;
        U8(0x237f4b5 + p) = 0;
        U8(0x2380a22 + p) = 0;
        U8(0x2380a23 + p) = 0;
        U8(0x2380a24 + p) = 0;
        U8(0x2380a25 + p) = 0;
        U8(0x2380a26 + p) = 0;
        U8(0x2380a27 + p) = 0;
        U8(0x2380a28 + p) = 0;
        if ((M32(0x237f42c + p) & 0x80000u) == 0) {
            if ((M32(0x237f42c + p) & 0x40000u) == 0) {
                if ((M32(0x237f42c + p) & 0x20000u) == 0) {
                    if ((M32(0x237f42c + p) & 0x10000u) == 0) {
                        U8(0x237f497 + p) = 2;
                    } else {
                        U8(0x237f497 + p) = 3;
                    }
                } else {
                    U8(0x237f497 + p) = 4;
                }
            } else {
                U8(0x237f497 + p) = 6;
            }
        } else {
            U8(0x237f497 + p) = 8;
        }
        for (iVar4 = 0; iVar4 < 200; iVar4++) {
            U16(0x237f4ee + iVar4 * 0xc + p) = 0;
            U16(0x237f4f0 + iVar4 * 0xc + p) = 0;
            U8(0x237f4f3 + iVar4 * 0xc + p) = 0;
            U8(0x237f4f2 + iVar4 * 0xc + p) = 0;
        }
        for (iVar4 = 0; iVar4 < 0x12; iVar4++) {
            U8(0x237f4b6 + iVar4 * 2 + p) = 0;
            U8(0x237f4b7 + iVar4 * 2 + p) = 0;
        }
        for (iVar4 = 0; iVar4 < 0xd; iVar4++) {
            uint32_t q = iVar4 * 0x24 + p;
            U16(0x237ff02 + q) = 0;
            U16(0x237ff04 + q) = 0;
            U16(0x237ff0e + q) = 0;
            U16(0x237ff12 + q) = 0;
            U8(0x237ff0c + q) = 0;
            U16(0x237ff1e + q) = 0;
            U16(0x237ff20 + q) = 0;
            U16(0x237ff06 + q) = 0;
            U8(0x237ff1c + q) = 0;
            U16(0x237ff18 + q) = 0x7fff;
            U16(0x237ff1a + q) = 0x7fff;
            U16(0x237ff10 + q) = 0;
            U8(0x237ff0d + q) = 0;
            U16(0x237ff14 + q) = 0xff;
            U16(0x237ff16 + q) = 0xff;
        }
        for (iVar4 = 0; iVar4 < 0x20; iVar4++) {
            for (iVar3 = 0; iVar3 < 0x18; iVar3++) {
                U8(0x2380104 + iVar3 + p + iVar4 * 0x18) = 0xff;
                U8(0x2380404 + iVar3 + p + iVar4 * 0x18) = 0xff;
            }
        }
        for (iVar4 = 0; iVar4 < 0xc; iVar4++) {
            U16(0x23800d4 + iVar4 * 4 + p) = 0xff;
            U8(0x23800d6 + iVar4 * 4 + p) = 0;
            U8(0x23800d7 + iVar4 * 4 + p) = 0;
        }
    }
    for (local_8 = 0; local_8 < 0xff; local_8++) {
        U16(0x2397920 + local_8 * 0xc) = 0;
        U16(0x2397922 + local_8 * 0xc) = 0;
        U16(0x2397924 + local_8 * 0xc) = 0;
        U16(0x2397926 + local_8 * 0xc) = 0;
        U8(0x239792a + local_8 * 0xc) = 0;
        U16(0x2397928 + local_8 * 0xc) = 0;
    }
    for (local_8 = 0; local_8 < 4; local_8++) {
        M32(0x23854a0 + local_8 * 4) = 0xffffffffu;
    }
    if ((M32(0x2378c7c) == 0) && (c75 != 5) && ((c75 != 8) || (c76 != 5))) {
        for (local_8 = 0; local_8 < 4; local_8++) {
            uVar2 = U8(0x2399880 + local_8 + 2);
            iVar4 = (int32_t)S8(0x2399884 + local_8 + 2);
            if ((U8(0x239992c + local_8) == 0xff) && (uVar2 == 0)) {
                U8(0x237f3e0 + local_8 * 0x10) = 0;
            } else if (uVar2 == 0) {
                f4b8b92(0x237f3e0 + local_8 * 0x10, 0x519104,
                        0x2399d41 + (uint32_t)U8(0x2399d40) * 0x10);
            } else {
                f4b8b92(0x237f3e0 + local_8 * 0x10, 0x5293fc,
                        M32(0x535a48 + (uint32_t)U8(0x239988e + local_8) * 4), M32(0x53011c + uVar2 * 4), uVar2, iVar4);
            }
        }
    }
    for (local_8 = 0; local_8 < 4; local_8++) {
        uint32_t s = 4u * (sel51() + local_8);
        if ((M32(0x23999a4 + s) & 0x400u) == 0x400u) {
            M32(0x239994c + s) = M32(0x239994c + s) & 0xffffeu;
            f4074b0((int32_t)local_8, 0x22, 0x24);
        }
        if (c75 > 6) {
            for (iVar4 = 0; iVar4 < 4; iVar4++) {
                if ((U8(0x2380a1c + iVar4 * 0x160c) != U8(0x2380a1c + local_8 * 0x160c)) &&
                    (U8(0x239992c + iVar4) != 0xff)) {
                    U8(0x23998c8 + local_8) = (uint8_t)(U8(0x23998c8 + local_8) | (uint8_t)(1u << (iVar4 & 0x1f)));
                    U8(0x23998c4 + local_8) = (uint8_t)(U8(0x23998c4 + local_8) | (uint8_t)(1u << (iVar4 & 0x1f)));
                }
            }
        }
    }
    f4393d0();
    for (local_8 = 0; local_8 < 499; local_8++) {
        U8(0x2398520 + local_8) = 0;
    }
    U8(0x239851c) = 0;
    U8(0x239790f) = 0;
    M32(0x237f3cc) = 0;
    M32(0x239aba0) = 0;
    M32(0x239b354) = 0xffffffffu;
    U8(0x534e98) = 200;
    U8(0x2378c8c) = 0;
    M32(0x2378c48) = 0;
    M32(0x2378c4c) = 0;
    M32(0x2378c50) = 0;
    U8(0x2378c44) = 0;
    U8(0x2378c45) = 0;
    U8(0x2378c46) = 0;
    U8(0x2399b08) = 0;
    M32(0x239b140) = 0xffffffffu;
    U8(0x2378c82) = 0;
    U8(0x2378c83) = 0;
    M32(0x2378c5c) = 0;
    M32(0x2378c60) = 0;
    U8(0x2378c80) = 0;
    U8(0x2378c81) = 0;
    U8(0x23a3838) = 0xff;
    U8(0x23a3836) = 0xff;
    U8(0x23a3840) = 10;
    U8(0x2378ec0) = 0;
    U8(0x2378fc6) = 0;
    U8(0x2378fc7) = 0;
    U8(0x2378fc8) = 0;
    U8(0x2378fc9) = 0;
    U8(0x2378fcb) = 0;
    U8(0x2378fcc) = 0;
    U8(0x2378fca) = 0;
    M16(0x2378fc2) = 0;
    M16(0x2378fc4) = 0;
    M32(0x2378fd0) = 0;
    M16(0x2378fd4) = 0;
    U8(0x536a55) = 0x1e;
    return 0;
}

/* 0x4a1600  Ghidra FUN_004a1600: initial values of the player and level tables. Pure stores. */
uint32_t f4a1600(void) {
    uint32_t local_c, local_10, local_14;
    uint8_t local_8;
    uint8_t v = (uint8_t)M32(0x21e71ec);

    U8(0x2399d41) = v;
    U8(0x2399d51) = v;
    U8(0x2399d61) = v;
    U8(0x2399d71) = v;
    U8(0x2399d81) = v;
    U8(0x2399d91) = v;
    U8(0x2399da1) = v;
    U8(0x2399db1) = v;
    U8(0x2399dc1) = v;
    U8(0x2399dd1) = v;
    U8(0x2399d40) = 0;
    for (local_c = 0; (int32_t)local_c < 10; local_c++) {
        local_8 = (uint8_t)((local_c & 3) << 4);
        U8(0x2399df1 + local_c) = local_8;
        M32(0x2399e14 + local_c * 4) = 0;
        U8(0x2399dfc + local_c) = 0xff;
        M32(0x239a3c0 + local_c * 4) = 0;
        for (local_10 = 0; local_10 < 0x20; local_10++) {
            M32(0x2399e40 + local_10 * 4 + local_c * 0x80) = 35999;
        }
    }
    for (local_10 = 0; local_10 < 0x20; local_10++) {
        M32(0x239a3ec + local_10 * 4) = 35999;
        U16(0x239a46c + local_10 * 2) = 0;
        M32(0x239a4ac + local_10 * 0x10) = M32(0x530174);
        M32(0x239a4b0 + local_10 * 0x10) = M32(0x530178);
    }
    M16(0x239a6ac) = 10;
    M16(0x239a6b0) = 10;
    M16(0x239a6b4) = 10;
    M16(0x239a6b8) = 500;
    M16(0x239a6bc) = 500;
    M16(0x239a6c0) = 500;
    M16(0x239a6c4) = 500;
    M16(0x239a6c8) = 0x32;
    M16(0x239a6cc) = 35999;
    M16(0x239a6ae) = 10;
    M16(0x239a6b2) = 10;
    M16(0x239a6b6) = 10;
    M16(0x239a6ba) = 500;
    M16(0x239a6be) = 500;
    M16(0x239a6c2) = 500;
    M16(0x239a6c6) = 500;
    M16(0x239a6ca) = 0x32;
    M16(0x239a6ce) = 35999;
    for (local_c = 0; (int32_t)local_c < 9; local_c++) {
        for (local_10 = 0; local_10 < 4; local_10++) {
            for (local_14 = 0; local_14 < 2; local_14++) {
                uint32_t iVar1 = local_10 * 0x20 + local_c * 0x80;
                M32(0x239a6d0 + local_14 * 0x10 + iVar1) = M32(0x530174);
                M32(0x239a6d0 + local_14 * 0x10 + iVar1 + 4) = M32(0x530178);
                U8(0x239ab50 + local_c * 8 + local_14 + local_10 * 2) = (uint8_t)local_10;
            }
        }
    }
    U8(0x239ab9b) = 0x70;
    U8(0x239ab9c) = 0x50;
    U8(0x239ab9a) = 0x30;
    U8(0x2399e07) = 5;
    return 0;
}

/* 0x4a18b0  Ghidra FUN_004a18b0: load the game DLL and bind its entry points
   ORIGINAL BUG (docs/original-bugs.md, row 0x4a18b0): when binding fails, f4a1990 is called, but it only frees
   a library whose handle is in 0x222b574, which is still 0 here, so the library stays loaded. Kept as is. */
uint32_t f4a18b0(uint32_t param_1) {
    M32(0x222b570) = lib_LoadLibraryA(param_1);
    if (M32(0x222b570) == 0) return 0;
    if (f4a18f0(M32(0x222b570)) == 0) {
        f4a1990();
        return 0;
    }
    M32(0x222b574) = M32(0x222b570);
    return M32(0x222b570);
}

/* 0x4a18f0  Ghidra FUN_004a18f0: bind the 193 entry names of the DLL. Each record is 0x44 bytes: a pointer to
   the slot (4 bytes) followed by the name (0x40 bytes) at 0x530184. */
uint32_t f4a18f0(uint32_t param_1) {
    uint32_t lpProcName = 0x530184u;
    int32_t local_404 = 0xc1;
    uint32_t bVar2 = 1;
    do {
        uint32_t pFVar3 = lib_GetProcAddress(param_1, lpProcName);
        if (pFVar3 == 0) {
            f4b8b92(SCRATCH, 0x5334c4, lpProcName);
            f4ddd06(SCRATCH, 0, 0);
            bVar2 = 0;
        }
        uint32_t pCVar1 = lpProcName - 4;
        lpProcName = lpProcName + 0x44;
        local_404 = local_404 - 1;
        M32(M32(pCVar1)) = pFVar3;
    } while (local_404 != 0);
    if (bVar2) {
        M32(0x222b570) = param_1;
        return param_1;
    }
    return 0;
}

/* 0x4a1990  Ghidra FUN_004a1990: unload the DLL (calls its shutdown hook first) */
void f4a1990(void) {
    if (M32(0x222b574) != 0) {
        if (M32(0x222b2c8) != 0) {
            bridge_call0(M32(0x222b2c8));
        }
        lib_FreeLibrary(M32(0x222b570));
        M32(0x222b574) = 0;
    }
    M32(0x222b570) = 0;
}

/* 0x4a19d0 .. 0x4a1d80: jump thunks "jmp [slot]" of the DLL entry points (arguments pass through). */
void f4a19d0(void) { bridge_tail(0x222b56c); }
void f4a19e0(void) { bridge_tail(0x222b568); }
void f4a19f0(void) { bridge_tail(0x222b564); }
void f4a1a00(void) { bridge_tail(0x222b560); }
void f4a1a20(void) { bridge_tail(0x222b558); }
void f4a1a50(void) { bridge_tail(0x222b54c); }
void f4a1a60(void) { bridge_tail(0x222b548); }
void f4a1a90(void) { bridge_tail(0x222b53c); }
void f4a1aa0(void) { bridge_tail(0x222b538); }
void f4a1ab0(void) { bridge_tail(0x222b534); }
void f4a1ac0(void) { bridge_tail(0x222b530); }
void f4a1b10(void) { bridge_tail(0x222b51c); }
void f4a1b20(void) { bridge_tail(0x222b518); }
void f4a1b40(void) { bridge_tail(0x222b510); }
void f4a1b80(void) { bridge_tail(0x222b504); }
void f4a1b90(void) { bridge_tail(0x222b4fc); }
void f4a1ba0(void) { bridge_tail(0x222b4f8); }
void f4a1bc0(void) { bridge_tail(0x222b4f0); }
void f4a1be0(void) { bridge_tail(0x222b4ec); }
void f4a1c00(void) { bridge_tail(0x222b4e8); }
void f4a1c10(void) { bridge_tail(0x222b4e4); }
void f4a1c60(void) { bridge_tail(0x222b4d8); }
void f4a1c90(void) { bridge_tail(0x222b4d4); }
void f4a1d10(void) { bridge_tail(0x222b4c4); }
void f4a1d30(void) { bridge_tail(0x222b4bc); }
void f4a1d50(void) { bridge_tail(0x222b4b4); }
void f4a1d70(void) { bridge_tail(0x222b4ac); }
void f4a1d80(void) { bridge_tail(0x222b4a8); }
