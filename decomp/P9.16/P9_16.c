/* P9.16: C reconstruction of the game's menu and screen code, 0x488150-0x492400 (40 procedures).
   Built from the Ghidra C (extracted_out/decomp/functions/<address>.c, game-derived, not committed) and the
   function explanations (notes/P1.18f, notes/P1.18g). Original bugs keep their code and carry an
   ORIGINAL BUG comment (docs/original-bugs.md). Build: gcc -std=c99 -fno-strict-aliasing -fwrapv.

   Conventions of this file:
   - Memory is the flat arena (arena.h). Every DAT_/_DAT_ global is read and written through M8/M16/M32/MI32/MF.
   - Pointer element size follows the declared type in Ghidra (undefined4 * = 4 bytes), e.g. the handle table at
     0x21920e8 is indexed with 4-byte steps (Ghidra printed byte steps).
   - Stack locals whose address is passed to a callee (a CString-like temporary) live in the arena scratch
     area SCRATCH; nothing reads it back.
   - SEH frames (ExceptionList) are not reproduced: they only run cleanup on unwinding.
   - Callee prototypes below are the other modules' functions (or the original's helpers). Calls to the
     runtime helper lib_ftol are not runnable, so the functions that use it stay at L1 at most.
   UNVERIFIED widths are marked where a global's size was assumed (see notes). */
#include <math.h>
#include <string.h>
#include "arena.h"
#include "protos.h"
#include "cstring_model.h"

#define SCRATCH 0x02650000u   /* arena scratch for stack temporaries (frame slots ebp-n at SCRATCH+0x180-n, all inside the arena) */
#define FLD(p, n) M32((p) + 4u * (n))   /* undefined4 * element n of a record at arena address p */
#define OFF(p, o) M32((p) + (o))
/* DAT_022196f3 is read with MOVSX (ghidra printed it unsigned): the menu index is a signed byte */
#define SIDX ((uint32_t)(int32_t)(int8_t)M8(0x022196f3))   /* int at byte offset o of the record at arena address p */
#define FR490(n)   (SCRATCH + 0x180u - (uint32_t)(n))   /* arena address of stack slot ebp-n */
#define REC490(o)  MI32(0x51f700u + (uint32_t)(o))             /* int field of the record at 0x51f700 */
#define RU490(o)   M32(0x51f700u + (uint32_t)(o))              /* undefined4 field of the record */
#define CLS490()   M32(0x2191e74u)                             /* screen size class (dword) */
#define SU490(b)   M32((uint32_t)(b) + 4u * CLS490())          /* per-class dword table */
#define SI490(b)   MI32((uint32_t)(b) + 4u * CLS490())         /* per-class int table */
uint32_t f467760();

/* Callees outside this module: their prototypes, from the call sites. */
uint32_t f471240();
uint32_t f471250();   /* also called with no argument (FUN_00471250()): argument not modelled */
uint32_t f4819d0(void);
void f4d0315(uint32_t dst, uint32_t fmt, ...);
uint32_t f4a2100();
void f4a1fb0(uint32_t a);
uint32_t f4cfe9f(uint32_t buf, int32_t n);
void f4d2f3d(uint32_t a);
void f4b8b92(uint32_t buf, uint32_t fmt, ...);
void f4a1eb0(float a, float b, float c, float d);
void f4927d0(void);
void f482760(int32_t a, int32_t b);
void f499bb0(void);
uint32_t f499af0(void);
void f499b40(uint32_t a);
void f4d2e04();
void f498cc0(uint32_t a);
void f483460(int32_t a);
void f497500(void);
void f498890(void);
void f498930(void);
void f4870e0(void);
void f498c30(void);
void f492650(void);
void f492740(void);
void f4a2510(int32_t a, int32_t b, int32_t c, int32_t d, uint32_t e, uint32_t f);
void f438f80(void);
void f4a2500(uint32_t a);
void f4a1e40(int32_t a, int32_t b, int32_t c, int32_t d, int32_t e, int32_t f);
void f4a2580(int32_t a);
void f4a23d0(uint32_t a);
void f4a23b0(uint32_t a);
void f4a2430(uint32_t a);
void f4a2550(int32_t a);
void f4a1f00(int32_t a, int32_t b, uint32_t c);
void f4a1f50(uint32_t a, uint32_t b, uint32_t c, uint32_t d);
void f4a25c0(uint32_t a, int32_t b, uint32_t c, uint32_t d, int32_t e, int32_t f, int32_t g, int32_t h);
int32_t f4a25d0(uint32_t a);
void f45a040(uint32_t a, uint32_t b, uint32_t c, uint32_t d);
void f458ae0(uint32_t a, uint32_t b, uint32_t c, uint32_t d, uint32_t e, int32_t f, int32_t g);
void f468600(uint32_t a);
void f468670(uint32_t a);
void f467350(uint32_t a);
void f4a8220(int32_t a);
void f499c20(void);




void f468530(void);
uint32_t f48b820(void);
uint32_t f48eb00(void);
uint32_t f48eb10(void);
uint32_t f48eb20(void);
uint32_t f48eb30(void);
uint32_t f48eb40(void);


/* Ghidra FUN_00488150 (menu item 19 mark) */
uint32_t f488150(void) {
    M32(0x0052bbe8) = 0x13;
    M8(0x0239bd71) = 0x13;
    MI32(0x02219734) = 0x13 / MI32(0x0052bbec);
    MI32(0x02219730) = 0x13 - (0x13 / MI32(0x0052bbec)) * MI32(0x0052bbec);
    return 0;
}

/* Ghidra FUN_004881a0 (menu item 19 choose) */
uint32_t f4881a0(void) {
    M32(0x0052bbe8) = 0x13;
    M8(0x0239bd71) = 0x13;
    MI32(0x02219734) = 0x13 / MI32(0x0052bbec);
    MI32(0x02219730) = 0x13 - MI32(0x02219734) * MI32(0x0052bbec);
    f498c30();
    M8(0x02219b08) = 1;
    return 1;
}

/* Ghidra FUN_00488200 (menu item 20 mark) */
uint32_t f488200(void) {
    M32(0x0052bbe8) = 0x14;
    M8(0x0239bd71) = 0x14;
    MI32(0x02219734) = 0x14 / MI32(0x0052bbec);
    MI32(0x02219730) = 0x14 - (0x14 / MI32(0x0052bbec)) * MI32(0x0052bbec);
    return 0;
}

/* Ghidra FUN_00488250 (menu item 20 choose) */
uint32_t f488250(void) {
    M32(0x0052bbe8) = 0x14;
    M8(0x0239bd71) = 0x14;
    MI32(0x02219734) = 0x14 / MI32(0x0052bbec);
    MI32(0x02219730) = 0x14 - MI32(0x02219734) * MI32(0x0052bbec);
    f498c30();
    M8(0x02219b08) = 1;
    return 1;
}

/* Ghidra FUN_004882b0 (menu item 21 mark) */
uint32_t f4882b0(void) {
    M32(0x0052bbe8) = 0x15;
    M8(0x0239bd71) = 0x15;
    MI32(0x02219734) = 0x15 / MI32(0x0052bbec);
    MI32(0x02219730) = 0x15 - (0x15 / MI32(0x0052bbec)) * MI32(0x0052bbec);
    return 0;
}

/* Ghidra FUN_00488300 (menu item 21 choose) */
uint32_t f488300(void) {
    M32(0x0052bbe8) = 0x15;
    M8(0x0239bd71) = 0x15;
    MI32(0x02219734) = 0x15 / MI32(0x0052bbec);
    MI32(0x02219730) = 0x15 - MI32(0x02219734) * MI32(0x0052bbec);
    f498c30();
    M8(0x02219b08) = 1;
    return 1;
}

/* Ghidra FUN_00488360: builds the menu panel items (page of up to 6 entries, 0x40-byte item records).
   The original reads the last field of local_c (set only when the table value is 0x280); see notes. */
void f488360(int32_t param_1, uint32_t param_2) {
    int32_t iVar1, iVar3, local_24, local_20, local_18, local_3c, local_38, local_34;
    int32_t local_8, local_10;
    uint32_t local_c = 0x0051f700u;   /* UNVERIFIED default: Ghidra leaves it unset unless table[0x280] */
    uint32_t uVar2, local_30;
    uint32_t p;

    f471240();
    (void)f4819d0();
    M8(0x022196f4) = 0;
    M32(0x02219718) = 0;
    iVar3 = (int32_t)(int8_t)M8(0x0052b364 + M8(0x023a383f)) * MI32(0x0052bd90 + M8(0x02191e74) * 4);
    M32(0x02219708) = 0;
    f499bb0();
    if (M8(0x023a383f) == 0x19) {
        if (M32(0x02192104) != 0) {
            f4a1fb0(M32(0x02192104));
        }
        f4d0315(SCRATCH, 0x0052d3cc);
        uVar2 = f471250(0x01000003u);
        M32(0x02192104) = f4a2100(uVar2);
        f4927d0();
    }
    local_10 = param_1;
    if (6 < param_1) {
        param_1 = 6;
    }
    M16(0x0052bbb8) = (uint16_t)(int16_t)param_1;
    M32(0x022196fc) = param_2;
    M16(0x02219700) = M8(0x0239bd71);
    for (local_20 = 0; local_20 < local_10; local_20 = local_20 + 1) {
        f482760((int8_t)M8(0x0239bd80 + local_20), 0);
        local_34 = 0;
        for (local_30 = 0x02378cc0u; M8(local_30) != 0; local_30 = local_30 + 1) {
            M8(0x02219078 + local_34 + local_20 * 0x40) = M8(local_30);
            local_34 = local_34 + 1;
        }
        M8(0x02219078 + local_34 + local_20 * 0x40) = 0;
    }
    iVar1 = MI32(0x0052bbf8 + M8(0x02191e74) * 4);
    local_8 = MI32(0x0052bc10 + M8(0x02191e74) * 4);
    if (M32(0x0051a644 + 4u * M8(0x02191e70)) == 0x280) {
        local_c = 0x0051f700u;
    }
    if (M8(0x023a383f) != 0x03) {
        p = f499af0();
        M32(0x0221967c) = p;
        FLD(p, 0) = 0;
        FLD(p, 11) = 3000;
        FLD(p, 4) = M32(0x0052bc88 + M8(0x02191e74) * 4);
        FLD(p, 5) = M32(0x0052bca0 + M8(0x02191e74) * 4);
        FLD(p, 6) = OFF(local_c, 0x69c) - OFF(local_c, 0x694);
        FLD(p, 7) = OFF(local_c, 0x6a0) - OFF(local_c, 0x698);
        FLD(p, 8) = M32(0x021920e8 + 4u * OFF(local_c, 0x690));
        FLD(p, 9) = OFF(local_c, 0x694);
        FLD(p, 10) = OFF(local_c, 0x698);
        FLD(p, 0x12) = 0x004870e0u;
        f499b40(p);
    }
    if (6 < local_10) {
        p = f499af0();
        M32(0x02219678) = p;
        FLD(p, 0) = 3;
        FLD(p, 11) = 0xbb9;
        FLD(p, 4) = (M32(0x0051a634) - (OFF(local_c, 0x6ec) - OFF(local_c, 0x6e4))) / 2 + iVar3;
        FLD(p, 5) = M32(0x0052bda8 + M8(0x02191e74) * 4);
        FLD(p, 6) = OFF(local_c, 0x6ec) - OFF(local_c, 0x6e4);
        FLD(p, 7) = OFF(local_c, 0x6f0) - OFF(local_c, 0x6e8);
        FLD(p, 8) = M32(0x021920e8 + 4u * OFF(local_c, 0x6e0));
        FLD(p, 9) = OFF(local_c, 0x6e4);
        FLD(p, 10) = OFF(local_c, 0x6e8);
        FLD(p, 0x11) = 0x00498890u;
        f499b40(p);

        p = f499af0();
        M32(0x02219674) = p;
        FLD(p, 0) = 3;
        FLD(p, 11) = 0xbba;
        FLD(p, 4) = (M32(0x0051a634) - (OFF(local_c, 0x6ec) - OFF(local_c, 0x6e4))) / 2 + iVar3;
        FLD(p, 5) = M32(0x0052bdc0 + M8(0x02191e74) * 4);
        FLD(p, 6) = OFF(local_c, 0x73c) - OFF(local_c, 0x734);
        FLD(p, 7) = OFF(local_c, 0x740) - OFF(local_c, 0x738);
        FLD(p, 8) = M32(0x021920e8 + 4u * OFF(local_c, 0x730));
        FLD(p, 9) = OFF(local_c, 0x734);
        FLD(p, 10) = OFF(local_c, 0x738);
        FLD(p, 0x11) = 0x00498930u;
        f499b40(p);
    }
    local_24 = ((M32(0x0051a638) - local_8)
                - (M16(0x0052bbb8) - 1) * ((MI32(0x0052bc40 + M8(0x02191e74) * 4) * 6) / (int16_t)M16(0x0052bbb8))) / 2;
    local_20 = M32(0x02219708);
    local_18 = 0;
    for (;;) {
        if (M32(0x0052bbf0) <= (uint32_t)local_18) {
            f4d2e04();
            return;
        }
        local_3c = (M32(0x0051a634) - iVar1) / 2 + iVar3;
        for (local_38 = 0; local_38 < MI32(0x0052bbec); local_38 = local_38 + 1) {
            uVar2 = f499af0();
            M32(0x02219680 + local_20 * 4) = uVar2;
            M32(M32(0x02219680 + local_20 * 4)) = 0;
            FLD(uVar2, 0x0b) = (uint32_t)local_20;
            FLD(uVar2, 4) = (uint32_t)local_3c;
            FLD(uVar2, 5) = (uint32_t)local_24;
            FLD(uVar2, 6) = (uint32_t)iVar1;
            FLD(uVar2, 7) = (uint32_t)local_8;
            FLD(uVar2, 8) = M32(0x021920e8 + 4u * OFF(local_c, 0x604));
            FLD(uVar2, 9) = OFF(local_c, 0x608);
            FLD(uVar2, 10) = OFF(local_c, 0x60c);
            FLD(uVar2, 0x10) = M32(0x0052d278 + 4u * local_20);
            FLD(uVar2, 0x12) = M32(0x0052d2d0 + 4u * local_20);
            f499b40(uVar2);
            local_20 = local_20 + 1;
            if (M32(0x02219708) + M16(0x0052bbb8) <= (uint32_t)local_20) {
                f4d2e04();
                return;
            }
            local_3c = local_3c + MI32(0x0052bc28 + M8(0x02191e74) * 4);
        }
        local_24 = local_24 + (MI32(0x0052bc40 + M8(0x02191e74) * 4) * 6) / (int16_t)M16(0x0052bbb8);
        local_18 = local_18 + 1;
    }
}

/* Ghidra FUN_0048b340 (option a decrease): step a byte counter down to 0 */
uint32_t f48b340(void) {
    if (0 < (int8_t)M8(0x022196ec + SIDX)) {
        M8(0x022196ec + SIDX) = (uint8_t)(M8(0x022196ec + SIDX) - 1);
    }
    return 0;
}

/* Ghidra FUN_0048b380 (option a increase): step up to limit table 0x52bbd0 - 1 */
uint32_t f48b380(void) {
    if ((int)(int8_t)M8(0x022196ec + SIDX) < (int)(int8_t)M8(0x0052bbd0 + SIDX) - 1) {
        M8(0x022196ec + SIDX) = (uint8_t)(M8(0x022196ec + SIDX) + 1);
    }
    return 0;
}

/* Ghidra FUN_0048b3d0 (option b decrease); index 4 applies the setting through FUN_004a8220 */
uint32_t f48b3d0(void) {
    if (0 < (int8_t)M8(0x022196ed + SIDX)) {
        M8(0x022196ed + SIDX) = (uint8_t)(M8(0x022196ed + SIDX) - 1);
    }
    if (M8(0x022196f3) == 4) {
        f4a8220((int32_t)M8(0x022196f1) << 4);
    }
    return 0;
}

/* Ghidra FUN_0048b430 (option b increase) */
uint32_t f48b430(void) {
    if ((int)(int8_t)M8(0x022196ed + SIDX) < (int)(int8_t)M8(0x0052bbd1 + SIDX) - 1) {
        M8(0x022196ed + SIDX) = (uint8_t)(M8(0x022196ed + SIDX) + 1);
    }
    if (M8(0x022196f3) == 4) {
        f4a8220((int32_t)M8(0x022196f1) << 4);
    }
    return 0;
}

/* Ghidra FUN_0048b4a0 (option c decrease) */
uint32_t f48b4a0(void) {
    if (0 < (int8_t)M8(0x022196ee + SIDX)) {
        M8(0x022196ee + SIDX) = (uint8_t)(M8(0x022196ee + SIDX) - 1);
    }
    return 0;
}

/* Ghidra FUN_0048b4e0 (option c increase) */
uint32_t f48b4e0(void) {
    if ((int)(int8_t)M8(0x022196ee + SIDX) < (int)(int8_t)M8(0x0052bbd2 + SIDX) - 1) {
        M8(0x022196ee + SIDX) = (uint8_t)(M8(0x022196ee + SIDX) + 1);
    }
    return 0;
}

/* Ghidra FUN_0048b530 (credits screen open): loads Credits1 and starts the credits scroll item */
void f48b530(void) {
    uint32_t uVar1, local_8;

    f471240();
    if (M32(0x0219210c) != 0) {
        f4a1fb0(M32(0x0219210c));
    }
    f4d0315(SCRATCH, 0x0052d6c8);
    uVar1 = f471250(0x01000000u);
    M32(0x0219210c) = f4a2100(uVar1);
    M32(0x02219714) = 0xc0490fdbu;
    M16(0x02219700) = 0;
    f499bb0();
    local_8 = f499af0();
    FLD(local_8, 0) = 1;
    FLD(local_8, 4) = 0;
    FLD(local_8, 5) = 0;
    FLD(local_8, 6) = M32(0x0051a634);
    FLD(local_8, 7) = M32(0x0051a638);
    FLD(local_8, 8) = 0;
    FLD(local_8, 9) = 0;
    FLD(local_8, 10) = 0;
    FLD(local_8, 0x12) = 0x0048b820u;
    M8(local_8 + 0x39) = 0x4a;
    f499b40(local_8);
    f4d2e04();
}

/* Ghidra FUN_0048b820 (credits close): back to the main menu. Its SEH frame is not reproduced. */
uint32_t f48b820(void) {
    uint32_t uVar1;

    f471240();
    if (M32(0x021920e8) != 0) {
        f4a1fb0(M32(0x021920e8));
    }
    f4d0315(SCRATCH, 0x005287a4);
    uVar1 = f471250(0x10u);
    M32(0x021920e8) = f4a2100(uVar1);
    M8(0x0239bd74) = 0;
    M8(0x023a383f) = 0x18;
    f498cc0(M8(0x023a3840));
    f483460(1);
    f4d2e04();
    return 1;
}

/* Medal box: one item of the medals screen (0x221967c is the item last made). */
static void medal_box(uint32_t x, uint32_t y, uint32_t code) {
    uint32_t p = f499af0();
    M32(0x0221967c) = p;
    FLD(p, 0) = 1;
    FLD(p, 0xb) = 0;
    FLD(p, 4) = x;
    FLD(p, 5) = y;
    FLD(p, 6) = 0x6c;
    FLD(p, 7) = 0x7a;
    FLD(p, 0xc) = code;
    f499b40(p);
}

/* Ghidra FUN_0048b8e0 (medals screen build): loads the medal images and the medal boxes, then the
   return item. The medal box coordinates are the Ghidra constants. */
void f48b8e0(void) {
    uint32_t uVar1, p;
    uint32_t local_8 = 0x0051f700u;

    f471240();
    f499bb0();
    if (M32(0x02192104) != 0) {
        f4a1fb0(M32(0x02192104));
    }
    f4d0315(SCRATCH, 0x0052a098);
    if (M32(0x00518e30) == 0x20) {
        uVar1 = f471250(0x01010003u);
        M32(0x02192104) = f4a2100(uVar1);
    } else {
        uVar1 = f471250(0x01000003u);
        M32(0x02192104) = f4a2100(uVar1);
    }
    if (M32(0x02192108) != 0) {
        f4a1fb0(M32(0x02192108));
    }
    f4d0315(SCRATCH, 0x00529404);
    if (M32(0x00518e30) == 0x20) {
        uVar1 = f471250(0x01010003u);
        M32(0x02192108) = f4a2100(uVar1);
    } else {
        uVar1 = f471250(0x01000003u);
        M32(0x02192108) = f4a2100(uVar1);
    }
    if (M32(0x0219210c) != 0) {
        f4a1fb0(M32(0x0219210c));
    }
    f4d0315(SCRATCH, 0x0052d708);
    uVar1 = f471250(0x01000000u);
    M32(0x0219210c) = f4a2100(uVar1);

    medal_box(0x29, 0x5f, 0x2f);
    medal_box(0x9a, 0x5f, 0x30);
    medal_box(0x10b, 0x5f, 0x31);
    medal_box(0x17c, 0x5f, 0x32);
    medal_box(0x29, 0xe0, 0x33);
    medal_box(0x9a, 0xe0, 0x34);
    medal_box(0x10b, 0xe0, 0x35);
    medal_box(0x17c, 0xe0, 0x36);
    medal_box(0x29, 0x161, 0x39);
    medal_box(0x9a, 0x161, 0x38);
    medal_box(0x10b, 0x161, 0x37);
    medal_box(0x17c, 0x161, 0x3a);
    medal_box(0x245, 0x5f, 0x38);
    medal_box(0x245, 0xe0, 0x39);
    medal_box(0x245, 0x161, 0x3a);

    p = f499af0();
    M32(0x0221967c) = p;
    FLD(p, 0) = 0;
    FLD(p, 0xb) = 0xef;
    FLD(p, 4) = M32(0x0052ca80 + M8(0x02191e74) * 4);
    FLD(p, 5) = M32(0x0052ca98 + M8(0x02191e74) * 4);
    FLD(p, 6) = OFF(local_8, 0x8e0) - OFF(local_8, 0x8d8);
    FLD(p, 7) = OFF(local_8, 0x8e4) - OFF(local_8, 0x8dc);
    FLD(p, 8) = M32(0x02192108);
    FLD(p, 9) = OFF(local_8, 0x8d8);
    FLD(p, 10) = OFF(local_8, 0x8dc);
    FLD(p, 0x12) = 0x0048c8d0u;
    FLD(p, 0xf) = 0x00497500u;
    FLD(p, 0xc) = 9;
    f499b40(p);
    f4d2e04();
}

/* Ghidra FUN_0048c8d0 (back to the main menu). FUN_0048db00 is the same code. */
uint32_t f48c8d0(void) {
    M8(0x0239bd74) = 0;
    M8(0x023a383f) = 0x18;
    f498cc0(M8(0x023a3840));
    f483460(1);
    return 1;
}

/* Ghidra FUN_0048c910 (highscore screen open): loads the highscore pictures and the two buttons */
void f48c910(void) {
    uint32_t uVar1, p, local_c;
    uint32_t local_8 = 0x0051f700u;

    f471240();
    M8(0x0239bd71) = 0;
    if (M32(0x02192108) != 0) {
        f4a1fb0(M32(0x02192108));
    }
    if (M32(0x0219210c) != 0) {
        f4a1fb0(M32(0x0219210c));
    }
    f4d0315(SCRATCH, 0x00529404, M32(0x00518e30));
    if (M32(0x00518e30) == 0x20) {
        uVar1 = f471250(0x01010003u);
        M32(0x02192108) = f4a2100(uVar1);
    } else {
        uVar1 = f471250(0x01000003u);
        M32(0x02192108) = f4a2100(uVar1);
    }
    f4d0315(SCRATCH, 0x0052d72c);
    if (M32(0x00518e30) == 0x20) {
        uVar1 = f471250(0x01010000u);
        M32(0x0219210c) = f4a2100(uVar1);
    } else {
        uVar1 = f471250(0x01000000u);
        M32(0x0219210c) = f4a2100(uVar1);
    }
    f499bb0();
    p = f499af0();
    M32(0x0221967c) = p;
    FLD(p, 0) = 0;
    FLD(p, 0xb) = 0xef;
    FLD(p, 4) = M32(0x0052ca80 + M8(0x02191e74) * 4);
    FLD(p, 5) = M32(0x0052ca98 + M8(0x02191e74) * 4);
    FLD(p, 6) = OFF(local_8, 0x8e0) - OFF(local_8, 0x8d8);
    FLD(p, 7) = OFF(local_8, 0x8e4) - OFF(local_8, 0x8dc);
    FLD(p, 8) = M32(0x02192108);
    FLD(p, 9) = OFF(local_8, 0x8d8);
    FLD(p, 10) = OFF(local_8, 0x8dc);
    FLD(p, 0x12) = 0x0048db00u;
    FLD(p, 0xf) = 0x00497500u;
    f499b40(p);

    local_c = f499af0();
    FLD(local_c, 0) = 1;
    FLD(local_c, 0xb) = 2000;
    FLD(local_c, 4) = M32(0x0052cc18 + M8(0x02191e74) * 4);
    FLD(local_c, 5) = M32(0x0052cc00 + M8(0x02191e74) * 4);
    FLD(local_c, 6) = M32(0x0052cc48 + M8(0x02191e74) * 4) - M32(0x0052cc18 + M8(0x02191e74) * 4);
    FLD(local_c, 7) = M32(0x0052cc90 + M8(0x02191e74) * 4) - M32(0x0052cc00 + M8(0x02191e74) * 4);
    FLD(local_c, 0x12) = 0x0048eb00u;
    f499b40(local_c);

    local_c = f499af0();
    FLD(local_c, 0) = 1;
    FLD(local_c, 0xb) = 0x7d2;
    FLD(local_c, 4) = M32(0x0052cc48 + M8(0x02191e74) * 4);
    FLD(local_c, 5) = M32(0x0052cc00 + M8(0x02191e74) * 4);
    FLD(local_c, 6) = M32(0x0052cc78 + M8(0x02191e74) * 4) - M32(0x0052cc48 + M8(0x02191e74) * 4);
    FLD(local_c, 7) = M32(0x0052cc90 + M8(0x02191e74) * 4) - M32(0x0052cc00 + M8(0x02191e74) * 4);
    FLD(local_c, 0x12) = 0x0048eb10u;
    f499b40(local_c);
    f4d2e04();
}

/* Ghidra FUN_0048db00 (highscore close): same as FUN_0048c8d0 */
uint32_t f48db00(void) {
    M8(0x0239bd74) = 0;
    M8(0x023a383f) = 0x18;
    f498cc0(M8(0x023a3840));
    f483460(1);
    return 1;
}

/* Ghidra FUN_0048db40 (records screen open): loads the records pictures and the tab buttons */
void f48db40(void) {
    uint32_t uVar1, p, local_c;
    uint32_t local_8 = 0x0051f700u;
    int32_t local_10;

    f471240();
    M8(0x0239bd71) = 0;
    for (local_10 = 6; local_10 < 10; local_10 = local_10 + 1) {
        if (M32(0x021920e8 + 4u * local_10) != 0) {
            f4a1fb0(M32(0x021920e8 + 4u * local_10));
        }
    }
    f4d0315(SCRATCH, 0x0052d780);
    uVar1 = f471250(0x01000000u);
    M32(0x02192100) = f4a2100(uVar1);
    f4d0315(SCRATCH, 0x0052d75c);
    uVar1 = f471250(0x01000000u);
    M32(0x02192104) = f4a2100(uVar1);
    f4d0315(SCRATCH, 0x00529404, M32(0x00518e30));
    if (M32(0x00518e30) == 0x20) {
        uVar1 = f471250(0x01010003u);
        M32(0x02192108) = f4a2100(uVar1);
    } else {
        uVar1 = f471250(0x01000003u);
        M32(0x02192108) = f4a2100(uVar1);
    }
    f4d0315(SCRATCH, 0x0052d72c);
    uVar1 = f471250(0x01000000u);
    M32(0x0219210c) = f4a2100(uVar1);
    f499bb0();
    p = f499af0();
    M32(0x0221967c) = p;
    FLD(p, 0) = 0;
    FLD(p, 0xb) = 0xef;
    FLD(p, 4) = M32(0x0052ca80 + M8(0x02191e74) * 4);
    FLD(p, 5) = M32(0x0052ca98 + M8(0x02191e74) * 4);
    FLD(p, 6) = OFF(local_8, 0x8e0) - OFF(local_8, 0x8d8);
    FLD(p, 7) = OFF(local_8, 0x8e4) - OFF(local_8, 0x8dc);
    FLD(p, 8) = M32(0x02192108);
    FLD(p, 9) = OFF(local_8, 0x8d8);
    FLD(p, 10) = OFF(local_8, 0x8dc);
    FLD(p, 0x12) = 0x0048eb40u;
    FLD(p, 0xf) = 0x00497500u;
    M8(p + 0x38) = 0x42;   /* Ghidra: *(undefined1 *)(DAT_0221967c + 0xe) = 0x42 */
    f499b40(p);

    local_c = f499af0();
    FLD(local_c, 0) = 1;
    FLD(local_c, 0xb) = 2000;
    FLD(local_c, 4) = M32(0x0052cc18 + M8(0x02191e74) * 4);
    FLD(local_c, 5) = M32(0x0052cc00 + M8(0x02191e74) * 4);
    FLD(local_c, 6) = M32(0x0052cc30 + M8(0x02191e74) * 4) - M32(0x0052cc18 + M8(0x02191e74) * 4);
    FLD(local_c, 7) = M32(0x0052cc90 + M8(0x02191e74) * 4) - M32(0x0052cc00 + M8(0x02191e74) * 4);
    FLD(local_c, 0x12) = 0x0048eb00u;
    f499b40(local_c);

    local_c = f499af0();
    FLD(local_c, 0) = 1;
    FLD(local_c, 0xb) = 0x7d1;
    FLD(local_c, 4) = M32(0x0052cc30 + M8(0x02191e74) * 4);
    FLD(local_c, 5) = M32(0x0052cc00 + M8(0x02191e74) * 4);
    FLD(local_c, 6) = M32(0x0052cc48 + M8(0x02191e74) * 4) - M32(0x0052cc30 + M8(0x02191e74) * 4);
    FLD(local_c, 7) = M32(0x0052cc90 + M8(0x02191e74) * 4) - M32(0x0052cc00 + M8(0x02191e74) * 4);
    FLD(local_c, 0x12) = 0x0048eb10u;
    f499b40(local_c);

    local_c = f499af0();
    FLD(local_c, 0) = 1;
    FLD(local_c, 0xb) = 0x7d2;
    FLD(local_c, 4) = M32(0x0052cc48 + M8(0x02191e74) * 4);
    FLD(local_c, 5) = M32(0x0052cc00 + M8(0x02191e74) * 4);
    FLD(local_c, 6) = M32(0x0052cc60 + M8(0x02191e74) * 4) - M32(0x0052cc48 + M8(0x02191e74) * 4);
    FLD(local_c, 7) = M32(0x0052cc90 + M8(0x02191e74) * 4) - M32(0x0052cc00 + M8(0x02191e74) * 4);
    FLD(local_c, 0x12) = 0x0048eb20u;
    f499b40(local_c);

    local_c = f499af0();
    FLD(local_c, 0) = 1;
    FLD(local_c, 0xb) = 0x7d3;
    FLD(local_c, 4) = M32(0x0052cc60 + M8(0x02191e74) * 4);
    FLD(local_c, 5) = M32(0x0052cc00 + M8(0x02191e74) * 4);
    FLD(local_c, 6) = M32(0x0052cc78 + M8(0x02191e74) * 4) - M32(0x0052cc60 + M8(0x02191e74) * 4);
    FLD(local_c, 7) = M32(0x0052cc90 + M8(0x02191e74) * 4) - M32(0x0052cc00 + M8(0x02191e74) * 4);
    FLD(local_c, 0x12) = 0x0048eb30u;
    f499b40(local_c);
    f4d2e04();
}

/* Ghidra FUN_0048eb00 .. FUN_0048eb30 (records tab selects 0..3) */
uint32_t f48eb00(void) { M8(0x0239bd71) = 0; return 0; }
uint32_t f48eb10(void) { M8(0x0239bd71) = 1; return 0; }
uint32_t f48eb20(void) { M8(0x0239bd71) = 2; return 0; }
uint32_t f48eb30(void) { M8(0x0239bd71) = 3; return 0; }

/* Ghidra FUN_0048eb40 (records close): back to the main menu. Its SEH frame is not reproduced. */
uint32_t f48eb40(void) {
    uint32_t uVar1;

    f471240();
    if (M32(0x02192100) != 0) {
        f4a1fb0(M32(0x02192100));
    }
    f4d0315(SCRATCH, 0x00528698, M32(0x00518e30));
    if (M32(0x00518e30) == 0x20) {
        uVar1 = f471250(0x01010003u);
        M32(0x02192100) = f4a2100(uVar1);
    } else {
        uVar1 = f471250(0x01000003u);
        M32(0x02192100) = f4a2100(uVar1);
    }
    if (M32(0x02192104) != 0) {
        f4a1fb0(M32(0x02192104));
    }
    f4d0315(SCRATCH, 0x0052d3cc);
    uVar1 = f471250(0x01000000u);
    M32(0x02192104) = f4a2100(uVar1);
    M8(0x0239bd74) = 0;
    M8(0x023a383f) = 0x18;
    f498cc0(M8(0x023a3840));
    f483460(1);
    f4d2e04();
    return 1;
}

/* Ghidra FUN_00490cb0: copy one byte */
void f490cb0(uint32_t param_1, uint32_t param_2) {
    M8(param_1) = M8(param_2);
}

/* Ghidra FUN_00490cc0: length of a zero-terminated string (C strlen; the count stops at the 0xffffffff limit) */
int32_t f490cc0(uint32_t param_1) {
    uint32_t uVar2 = 0xffffffffu;
    uint8_t cVar1;

    do {
        if (uVar2 == 0) {
            break;
        }
        uVar2 = uVar2 - 1;
        cVar1 = M8(param_1);
        param_1 = param_1 + 1;
    } while (cVar1 != 0);
    return (int32_t)(~uVar2 - 1);
}

/* Ghidra FUN_00490ce0: memcpy, dwords first, then bytes; returns the destination */
uint32_t f490ce0(uint32_t param_1, uint32_t param_2, uint32_t param_3) {
    uint32_t puVar2 = param_1;
    uint32_t uVar1;

    for (uVar1 = param_3 >> 2; uVar1 != 0; uVar1 = uVar1 - 1) {
        M32(puVar2) = M32(param_2);
        param_2 = param_2 + 4;
        puVar2 = puVar2 + 4;
    }
    for (param_3 = param_3 & 3; param_3 != 0; param_3 = param_3 - 1) {
        M8(puVar2) = M8(param_2);
        param_2 = param_2 + 1;
        puVar2 = puVar2 + 1;
    }
    return param_1;
}

/* Ghidra FUN_00490d10: frees the menu pictures and the handles, and clears them */
void f490d10(void) {
    if (M32(0x02219728) != 0) {
        f467350(M32(0x02219728));
        M32(0x02219728) = 0;
    }
    if (M32(0x0221972c) != 0) {
        f467350(M32(0x0221972c));
        M32(0x0221972c) = 0;
    }
    if (M32(0x02192104) != 0) {
        f4a1fb0(M32(0x02192104));
        M32(0x02192104) = 0;
    }
    if (M32(0x02192108) != 0) {
        f4a1fb0(M32(0x02192108));
        M32(0x02192108) = 0;
    }
    if (M32(0x0219210c) != 0) {
        f4a1fb0(M32(0x0219210c));
        M32(0x0219210c) = 0;
    }
    if (M32(0x02219724) != 0) {
        f4a1fb0(M32(0x02219724));
        M32(0x02219724) = 0;
    }
    if (M32(0x02192110) != 0) {
        f4a1fb0(M32(0x02192110));
        M32(0x02192110) = 0;
    }
}

/* Ghidra FUN_00491fc0: click handler of a list item. Item table 0x2219728 (4-byte entries). */
uint32_t f491fc0(int32_t param_1) {
    uint32_t idx = M32(param_1 + 0x2c);

    if (M32(M32(0x02219728 + 4u * idx) + 8) != 0 && M32(M32(0x02219728 + 4u * idx) + 8) != 3) {
        if (M32(0x02219b3c) == 0) {
            M32(0x02219b3c) = M32(0x02219728 + 4u * idx);
            f468600(M32(0x02219b3c));
            M32(M32(0x02219b3c) + 8) = 1;
            if (M32(M32(0x02219b40) + 4) == 3) {
                M32(M32(0x02219b40) + 4) = 0;
            }
        } else {
            M32(M32(0x02219b3c) + 8) = 2;
            if ((uint32_t)param_1 == M32(0x02219b40) || M32(0x02219728 + 4u * idx) == M32(0x02219b3c)) {
                M32(M32(0x02219b40) + 4) = 3;
                f468670(M32(0x02219b3c));
                M32(0x02219b3c) = 0;
            } else {
                f468670(M32(0x02219b3c));
                M32(0x02219b3c) = M32(0x02219728 + 4u * idx);
                f468600(M32(0x02219b3c));
                M32(M32(0x02219b3c) + 8) = 1;
            }
        }
    }
    return 0;
}

/* Ghidra FUN_004920e0: makes one item per entry of the list at param_1+0x24 (0xf px apart) */
void f4920e0(int32_t param_1, uint32_t param_2) {
    uint32_t puVar1;
    int32_t local_10;

    for (local_10 = 0; local_10 < MI32(M32(param_1 + 0x24) + 0x1c); local_10 = local_10 + 1) {
        puVar1 = f499af0();
        FLD(puVar1, 0) = 1;
        FLD(puVar1, 0xb) = (uint32_t)local_10;
        FLD(puVar1, 4) = M32(param_1 + 0xc) + 3;
        FLD(puVar1, 5) = M32(param_1 + 0x10) + M32(param_1 + 0x18) + (uint32_t)local_10 * 0xf;
        FLD(puVar1, 6) = (M32(param_1 + 0x14) - (M32(0x00520160) + M32(0x00520158))) - 3;
        FLD(puVar1, 7) = 0xf;
        FLD(puVar1, 8) = 0;
        FLD(puVar1, 9) = 0;
        FLD(puVar1, 10) = 0;
        FLD(puVar1, 1) = 3;
        FLD(puVar1, 0x12) = 0x00492650u;
        FLD(puVar1, 0x10) = 0x00492740u;
        FLD(puVar1, 0xc) = param_2;
        M8(puVar1 + 0x39) = 0x4b;
        f499b40(puVar1);
        M32(M32(param_1 + 0x2c) + (uint32_t)local_10 * 4) = puVar1;
    }
}

/* Ghidra FUN_00492200: makes the two picture items of a list entry, then the row items (FUN_004920e0) */
void f492200(int32_t param_1, uint32_t param_2) {
    uint32_t puVar1;

    puVar1 = f499af0();
    FLD(puVar1, 0) = 1;
    FLD(puVar1, 0xb) = M32(param_1 + 4);
    FLD(puVar1, 4) = M32(param_1 + 0xc);
    FLD(puVar1, 5) = M32(param_1 + 0x10);
    FLD(puVar1, 6) = M32(param_1 + 0x14) - (M32(0x00520328) - M32(0x00520320));
    FLD(puVar1, 7) = M32(0x0052032c) - M32(0x00520324);
    FLD(puVar1, 8) = 0;
    FLD(puVar1, 9) = 0;
    FLD(puVar1, 10) = 0;
    FLD(puVar1, 0x11) = 0;
    FLD(puVar1, 0x12) = 0x00491fc0u;
    FLD(puVar1, 0x10) = 0x00468530u;
    FLD(puVar1, 0xc) = param_2;
    M8(puVar1 + 0x39) = 0x4a;
    f499b40(puVar1);
    M32(param_1 + 0x30) = puVar1;

    puVar1 = f499af0();
    if (M32(param_1 + 8) == 0) {
        FLD(puVar1, 0) = 1;
    } else {
        FLD(puVar1, 0) = 0;
    }
    FLD(puVar1, 0xb) = M32(param_1 + 4);
    FLD(puVar1, 4) = (M32(param_1 + 0xc) + M32(param_1 + 0x14)) - (M32(0x00520328) - M32(0x00520320));
    FLD(puVar1, 5) = M32(param_1 + 0x10);
    FLD(puVar1, 6) = M32(0x00520328) - M32(0x00520320);
    FLD(puVar1, 7) = M32(0x0052032c) - M32(0x00520324);
    FLD(puVar1, 8) = M32(0x021920e8 + 4u * M32(0x0052031c));   /* index width UNVERIFIED (see notes) */
    FLD(puVar1, 9) = M32(0x00520320);
    FLD(puVar1, 10) = M32(0x00520324);
    FLD(puVar1, 0x11) = 0;
    FLD(puVar1, 0x12) = 0x00491fc0u;
    FLD(puVar1, 0x10) = 0x00468530u;
    FLD(puVar1, 0xc) = param_2;
    M8(puVar1 + 0x39) = 0x4a;
    f499b40(puVar1);
    M32(param_1 + 0x28) = puVar1;
    f4920e0(param_1, param_2);
}

/* Ghidra FUN_00492400: counts one item of a list down and sets the value of its bar item */
uint32_t f492400(int32_t param_1) {
    uint32_t iVar1 = M32(M32(0x02219728 + 4u * M32(param_1 + 0x2c)) + 0x24);

    if (0 < MI32(iVar1 + 0x14)) {
        M32(iVar1 + 0x14) = (uint32_t)(MI32(iVar1 + 0x14) - 1);
        /* the divisor is the item width; a zero width divides by zero (not guarded in the original) */
        M32(M32(iVar1 + 0x20) + 0x14) =
            (uint32_t)((MI32(iVar1 + 0x14) * MI32(iVar1 + 0x18)) / (MI32(iVar1 + 0x10) - MI32(iVar1 + 0x1c))
                       + MI32(iVar1 + 0x30));
    }
    return 0;
}

/* 0x4889e0: draws the menu page: header pictures, the preview picture or movie frame, the player columns of
   page 0x19, the title line, the message line and the text lines with their colour codes ('@x') */
#ifndef MI16
#define MI16(a) (*(int16_t *)(arena + (a)))
#endif
uint32_t f459cc0(), f4a8ae0();
uint32_t f492e00();
#define MOVIES 0x26ff000u    /* the original's local table of 81 picture names of 16 bytes */
#define MPAGE 0x26ff600u     /* the local CString */
#define LINE 0x2219038u      /* text output buffer */
static void md_mark(uint32_t cell, int lit) {
    if (lit)
        M32(M32(cell) + 4) = 3;
    else if (M32(M32(cell) + 4) == 3)
        M32(M32(cell) + 4) = 0;
}
static void md_switch(uint32_t cell, uint32_t on) {
    M32(M32(cell)) = on;
    M8(M32(cell) + 0x39) = on ? 0 : 0x44;
}
static int32_t md_sel(uint32_t table, int32_t i) { return (int32_t)(int8_t)M8(table + i); }
void f4889e0(void) {
    static const uint32_t names[71] = { 0x52d6bc, 0x52d6b0, 0x52d6a4, 0x52d698, 0x52d68c, 0x52d680, 0x52d674, 0x52d66c, 0x52d660, 0x52d654, 0x52d648, 0x52d63c, 0x52d630, 0x52d624, 0x52d61c, 0x52d614, 0x52d60c, 0x52d604, 0x52d5fc, 0x52d5f4, 0x52d5ec, 0x52d5e4, 0x52d5dc, 0x52d5d4, 0x52d5cc, 0x52d5c4, 0x52d5bc, 0x52d5b4, 0x52d5ac, 0x52d5a0, 0x52d594, 0x52d588, 0x52d57c, 0x52d574, 0x52d564, 0x52d560, 0x52d55c, 0x52d54c, 0x52d548, 0x52d544, 0x52d540, 0x52d53c, 0x52d538, 0x52d534, 0x52d524, 0x52d514, 0x52d504, 0x52d4f4, 0x52d4f0, 0x52d4ec, 0x52d4e8, 0x52d4e4, 0x52d4e0, 0x52d4dc, 0x52d4cc, 0x52d4bc, 0x52d4ac, 0x52d49c, 0x52d498, 0x52d488, 0x52d478, 0x52d468, 0x52d464, 0x52d454, 0x52d450, 0x52d440, 0x52d430, 0x52d42c, 0x52d424, 0x52d41c, 0x52d414 };
    uint32_t page, win, scr;
    int32_t lang, shift, i, k, col;

    page = f4819d0();
    f471240(MPAGE);
    memset(arena + MOVIES, 0, 81 * 16);
    for (i = 0; i < 71; i++)
        strcpy((char *)(arena + MOVIES + i * 16), (const char *)(arena + names[i]));
    MF(0x2219718) = (float)((double)MF(0x2219718) + MF(0x53be6c));

    md_mark(0x221967c, (int8_t)M8(0x23a383f) == 0xd);
    if ((int8_t)M8(0x23a383f) == 0xd)
        M32(M32(0x221967c)) = 1;

    if (M8(0x23a383f) == 0x19) {
        md_switch(0x2219654, 0);
        md_switch(0x2219648, 0);
        /* the second pair is switched on but stays dark */
        M32(M32(0x221965c)) = 1;
        M32(M32(0x2219650)) = 1;
        M8(M32(0x2219654) + 0x39) = 0x44;
        M8(M32(0x2219648) + 0x39) = 0x44;
        M8(M32(0x221965c) + 0x39) = 0;
        M8(M32(0x2219650) + 0x39) = 0;
        switch (M8(0x239bd71)) {
        case 1:
        case 2:
            md_switch(0x2219658, 1);
            md_switch(0x221964c, 1);
            M8(0x22196f3) = (uint8_t)(M8(0x239bd71) - 1);
            md_mark(0x2219654, M8(0x22196ec + M8(0x22196f3)) == 0);
            md_mark(0x2219648, md_sel(0x22196ec, md_sel(0x22196f3, 0)) == md_sel(0x52bbd0, md_sel(0x22196f3, 0)) - 1);
            break;
        case 3:
            md_switch(0x2219658, 0);
            md_switch(0x221964c, 0);
            M8(0x22196f3) = 2;
            md_mark(0x2219654, M8(0x22196ee) == 0);
            md_mark(0x2219648, md_sel(0x22196ec, md_sel(0x22196f3, 0)) == md_sel(0x52bbd0, md_sel(0x22196f3, 0)) - 1);
            md_mark(0x2219658, M8(0x22196ed + md_sel(0x22196f3, 0)) == 0);
            md_mark(0x221964c, md_sel(0x22196ed, md_sel(0x22196f3, 0)) == md_sel(0x52bbd1, md_sel(0x22196f3, 0)) - 1);
            break;
        case 4:
            f4a8ae0();
            f492e00();
            md_switch(0x2219658, 0);
            md_switch(0x221964c, 0);
            md_switch(0x221965c, 0);
            md_switch(0x2219650, 0);
            M8(0x22196f3) = 4;
            md_mark(0x2219654, M8(0x22196f0) == 0);
            md_mark(0x2219648, md_sel(0x22196ec, md_sel(0x22196f3, 0)) == md_sel(0x52bbd0, md_sel(0x22196f3, 0)) - 1);
            md_mark(0x2219658, M8(0x22196ed + md_sel(0x22196f3, 0)) == 0);
            md_mark(0x221964c, md_sel(0x22196ed, md_sel(0x22196f3, 0)) == md_sel(0x52bbd1, md_sel(0x22196f3, 0)) - 1);
            md_mark(0x221965c, M8(0x22196ee + md_sel(0x22196f3, 0)) == 0);
            md_mark(0x2219650, md_sel(0x22196ee, md_sel(0x22196f3, 0)) == md_sel(0x52bbd2, md_sel(0x22196f3, 0)) - 1);
            break;
        default:
            md_switch(0x2219654, 1);
            md_switch(0x2219648, 1);
            md_switch(0x2219658, 1);
            md_switch(0x221964c, 1);
            M8(0x22196f3) = 0;
        }
    }

    MF(0x2219714) = (float)((double)MF(0x2219714) + MF(0x53be6c));
    lang = (int32_t)M32(0x2191e74);
    shift = md_sel(0x52b364, (int8_t)M8(0x23a383f)) * (int32_t)M32(0x52bd90 + lang * 4);
    if ((int16_t)MI16(0x52bbb8) <= 0 || M8(0x23a383f) == 0xff) {
        f4d2e04(MPAGE);
        return;
    }
    scr = M32(0x51a644 + M32(0x2191e70) * 4) == 0x280 ? 0x51f700 : 0x5205b0;
    win = (uint32_t)lang * 4;
#define S(off) ((int32_t)M32(scr + (off)))
#define T(tab) ((int32_t)M32((tab) + win))
    f4a2500(M32(0x21920e8));
    f4a1e40(S(0x5f4), S(0x5f8), 0, 0, S(0x5fc) - S(0x5f4), S(0x600) - S(0x5f8));
    f4a2500(M32(0x21920ec));
    f4a1e40(S(0x658), S(0x65c), T(0x52bd18), T(0x52bd30), S(0x660) - S(0x658), S(0x664) - S(0x65c));
    f4a2500(M32(0x21920f4));
    f4a1e40(S(0x66c), S(0x670), T(0x52bd48) + shift, ((int32_t)M32(0x51a638) - (S(0x678) - S(0x670))) / 2,
            S(0x674) - S(0x66c), S(0x678) - S(0x670));
    f4a2500(M32(0x21920f8));
    f4a1e40(S(0x680), S(0x684), T(0x52bd60) + shift, ((int32_t)M32(0x51a638) - (S(0x68c) - S(0x684))) / 2,
            S(0x688) - S(0x680), S(0x68c) - S(0x684));
    f4a2500(M32(0x2192108));
    f4a23b0(0xffffffffu);
    if (M8(0x218fe48) == 3 || M8(0x218fe48) > 0x20 || M8(0x218fe48) == 0 || M8(0x218fe48) == 0x20)
        f4a25c0(0, 0, T(0x52bd48) + shift - 0x24 + 0x5c / 2,
                ((int32_t)M32(0x51a638) - (S(0x678) - S(0x670))) / 2 + 0xb8 - 0x5c / 2, 0x5c, 0x5c, 0x5c, 0x5c);
    else
        f4a25c0(0, 0, T(0x52bd48) + shift + 0x38 + 0x5c / 2,
                ((int32_t)M32(0x51a638) - (S(0x678) - S(0x670))) / 2 + 0xb8 - 0x5c / 2, 0x5c, 0x5c, -0x5c, 0x5c);
    if (shift == 0) {
        f4a23b0(0xffffffffu);
        f4a25c0(0, 0, T(0x52bd60) + 0x5e - 0x5c / 2,
                ((int32_t)M32(0x51a638) - (S(0x68c) - S(0x684))) / 2 + 0xb7 - 0x5c / 2, 0x5c, 0x5c, 0x5c, 0x5c);
    }
    if (M8(0x23a383f) != 3 && M8(0x23a383f) != 0xd) {
        f4a2430(M32(0x21e7134));
        f4a23b0(0xffffffffu);
        f4a2550(1);
        f4a1f00(10, 10, 0x2399d41 + (int8_t)M8(0x2399d40) * 0x10);
        f4a2500(M32(0x219210c));
        f4a1e40(0, 0, 2, 0x22, 0x40, 0x40);
    }
    if (shift != 0) {
        f459cc0(T(0x52bdd8), T(0x52bdf0), T(0x52be08) - T(0x52bdd8), T(0x52be20) - T(0x52bdf0));
        f4a2430(M32(0x21e7130));
        f482760(M8(0x239bd71), 1);
        f4a23b0(0xffffffffu);
        if (M8(0x23a383f) == 0x19) {
            f4a2500(M32(0x2192104));
            f4a1e40(0, 0, T(0x52bdd8) + 0xf, T(0x52bdf0) + 0x11, 0x146, 0xba);
            f458ae0(0x2378cc0, T(0x52bdd8) + 8 + T(0x52be38), T(0x52bdf0) + 10 + T(0x52be50),
                    T(0x52be08) - T(0x52bdd8) + T(0x52be38) * -2 - 0xb,
                    T(0x52be20) - T(0x52bdf0) + T(0x52be50) * -2 - 0xb, 0x10, 5);
        } else if (M8(page + 3) == 0) {
            f458ae0(0x2378cc0, T(0x52bdd8) + T(0x52be38), T(0x52bdf0) + T(0x52be50),
                    T(0x52be08) - T(0x52bdd8) + T(0x52be38) * -2,
                    T(0x52be20) - T(0x52bdf0) + T(0x52be50) * -2, 0x10, 5);
        } else {
            if (M8(page + 3) != M32(0x22196f4)) {
                if (M32(0x2192104) != 0)
                    f4a1fb0(M32(0x2192104));
                f4d0315(MPAGE, 0x52d3f8, MOVIES + (uint32_t)M8(page + 3) * 0x10);
                M32(0x2192104) = f4a2100(f471250(MPAGE, 0x1000000), 0x1000000);
                M32(0x22196f4) = M8(page + 3);
            }
            f4a2500(M32(0x2192104));
            f4a1e40(0, 0, T(0x52bdd8) + 0x11, T(0x52bdf0) + 0xf, 0x140, 0xe6);
            f458ae0(0x2378cc0, T(0x52bdd8) + 0x13, T(0x52bdf0) + 0xb, 0x13c, 0xe2, 0x10, 5);
        }
    }
    if (M8(0x23a383a) > 6) {
        md_mark(0x2219678, M32(0x2219708) == 0);
        md_mark(0x2219674, (int32_t)M32(0x2219708) == (int32_t)M8(0x23a383a) - 6);
    }
    if (M8(0x23a383f) == 0x19) {
        f4a2500(M32(0x2192100));
        for (col = 0; col < 3; col++) {
            uint32_t cell = 0x2219654 + (uint32_t)col * 4;
            f4a23b0(0xffffffffu);
            if (M32(M32(cell)) == 0 || M32(M32(cell)) == 3) {
                uint32_t row = 0x52bbf8 + (uint32_t)(col + 199) * 0x18;
                f4a25c0(S(0xaa4), S(0xaa8), (S(0xa9c) - S(0xa94)) / 2 + T(0x52cee8), T(row), 2,
                        S(0xab0) - S(0xaa8), T(0x52cf00) - T(0x52cee8), S(0xab0) - S(0xaa8));
                f4a2550(3);
                f4a1f00((T(0x52cf00) - 3 + T(0x52cee8) + S(0xa9c) - S(0xa94)) / 2, T(row) - 0x14,
                        M32(0x535808 + (uint32_t)(md_sel(0x22196f3, 0) + 0x1f2 + col) * 4));
                if (M8(0x239bd71) == 0 || M8(0x239bd71) > 3) {
                    if (M8(0x239bd71) == 4) {
                        int32_t level;
                        level = (int32_t)(int64_t)((double)md_sel(0x22196ec, col + md_sel(0x22196f3, 0)) * MF(0x4ee08c));
                        f4a23b0(0xfff0d469u);
                        level = (int32_t)(int64_t)((double)md_sel(0x22196ec, col + md_sel(0x22196f3, 0)) * MF(0x4ee088));
                        f4a1f50(T(0x52cee8) + 0x18, T(row) + 4, level, 0x10);
                    }
                } else {
                    f4a1f00((T(0x52cf00) - 3 + T(0x52cee8) + S(0xa9c) - S(0xa94)) / 2, T(row),
                            M32(0x535808 + (uint32_t)((int32_t)M32(0x52bbd4 + M8(0x239bd71) * 4) +
                                                       md_sel(0x22196ec, col + md_sel(0x22196f3, 0))) * 4));
                }
            }
        }
    }
    f499c20();
    f4a2430(M32(0x21e7138));
    f4a23b0(0x80f5f5ffu);
    f4a2550(2);
    f4a1f00(0x318, 0x240, M32(0x5361f0));
    f4a2430(M32(0x21e7134));
    f4a23b0(0xfff5f5ffu);
    f4a2550(3);
    {
        uint32_t title;
        switch ((int8_t)M8(0x23a383f)) {
        case 3: case 9: title = 0x536220; break;
        case 5: case 0x20: title = 0x536224; break;
        case 6: case 7: case 0x11: case 0x12: case 0x16: title = 0x536204; break;
        case 0xd: title = 0x5361fc; break;
        case 0x18: title = 0x53620c; break;
        case 0x19: title = 0x5361f8; break;
        case 0x1a: title = 0x536200; break;
        case 0x1b: title = 0x536208; break;
        case 0x1f: title = 0x536210; break;
        default: title = 0x5361f4; break;
        }
        f4a1f00((int32_t)M32(0x51a634) / 2, T(0x52bd30) + T(0x52bd78), M32(title));
    }
    if (M8(0x23a383f) != 3) {
        k = (int32_t)(M32(M32(0x221967c) + 4) & 0x7fffffff);
        if (k <= 3)
            f4a23b0(k == 1 ? 0xffffeb9bu : 0xff000000u);
        f4b8b92(LINE, M32(M8(0x23a383f) == 0 || M8(0x23a383f) == 3 ? 0x535bcc : 0x535bc4));
        if (M8(0x23a383f) != 0xd)
            f4a1f00((int32_t)M32(0x51a634) / 2, T(0x52bca0) + T(0x52bce8), LINE);
    }
    {
        int32_t y, left, x, ty, count;
        count = (int16_t)MI16(0x52bbb8);
        y = ((int32_t)M32(0x51a638) - T(0x52bc10) - (count - 1) * ((T(0x52bc40) * 6) / count)) / 2;
        left = ((int32_t)M32(0x51a634) - T(0x52bbf8)) / 2 + shift;
        for (i = 0; i < (int16_t)MI16(0x52bbb8); i++) {
            uint32_t s;
            int32_t n = 0;
            f4a23b0(0xffffffffu);
            s = 0x2219078 + (uint32_t)(i + (int32_t)M32(0x2219708)) * 0x40;
            x = (int32_t)M32(0x51a634) / 2 + shift;
            ty = y + T(0x52bce8);
            k = (int32_t)(M32(M32(0x2219680 + i * 4) + 4) & 0x7fffffff);
            if (k <= 3)
                f4a23b0(k == 1 ? 0xffffeb9bu : 0xff000000u);
            f4a2550(3);
            while (M8(s) != 0) {
                if (M8(s) == '@') {
                    uint8_t c;
                    if (n != 0) {
                        M8(LINE + n) = 0;
                        f4a1f00(x, ty, LINE);
                        x += (int32_t)f4a25d0(LINE);
                        n = 0;
                    }
                    s++;
                    c = M8(s);
                    s++;
                    switch ((int8_t)c) {
                    case '@': case 'W': f4a23b0(0xffffffffu); break;
                    case 'B': f4a23b0(0xff0000ffu); break;
                    case 'G': f4a23b0(0xff37ff37u); break;
                    case 'R': f4a23b0(0xffff0000u); break;
                    case 'Y': f4a23b0(0xffffc837u); break;
                    case 'n':
                        ty += T(0x52bd00);
                        x = left + T(0x52bcd0) + T(0x52bd00);
                        break;
                    case 'V': {    /* the player name of this line */
                        int32_t t = MI16(0x239bda0 + (int8_t)M8(0x23a383f) * 2);
                        int32_t p = M8(0x52aac2 + 4 * (int32_t)MI16(0x52afba + 2 * (t + (int8_t)M8(0x239bd80 + i + M32(0x2219708)))));
                        uint32_t from = 0x2399d41 + (uint32_t)p * 0x10;
                        s--;
                        if (p == (int8_t)M8(0x2399d40))
                            f4a23b0(0xffffeb9bu);
                        for (n = 0; n < 0x10; n++)
                            M8(LINE + n) = M8(from + n);
                        break;
                    }
                    }
                } else {
                    M8(LINE + n) = M8(s);
                    n++;
                    s++;
                }
            }
            if (n != 0) {
                M8(LINE + n) = 0;
                if ((int32_t)f4a25d0(LINE) < 0x9b) {
                    f4a2430(M32(0x21e7134));
                } else {
                    f4a2430(M32(0x21e7130));
                    if ((int32_t)f4a25d0(LINE) > 0x9a)
                        f4a2430(M32(0x21e7138));
                }
                f4a1f00(x, ty, LINE);
            }
            y += (T(0x52bc40) * 6) / (int16_t)MI16(0x52bbb8);
        }
    }
#undef S
#undef T
    f4d2e04(MPAGE);
}

/* ---- not written yet (see the notes for the reason of each) ---- */
void f48b620(void) {
    float t;
    double sum;
    int32_t alpha;
    uint32_t slot, str = SCRATCH, name;
    f471240();
    f4a2510(0, 0, M32(0x51a634u), M32(0x51a638u), 0x3f800000u, 0x455ac000u);
    f438f80();
    f4a2500(M32(0x21920ecu));
    f4a1e40(0, 0, 0, 0, 1, 1);
    f4a2580(1);
    f4a23d0(0x40000000u);
    sum = (double)MF(0x2219714u) + (double)MF(0x53be6cu);
    MF(0x2219714u) = (float)sum;
    alpha = (int32_t)((sin(sum / 2.0) + 1.0) * 128.0);
    t = MF(0x2219714u);
    if ((int32_t)(int16_t)M16(0x2219700u) < (int32_t)(((double)t + (double)3.1415927f) / (double)6.2831855f)) {
        M16(0x2219700u) = (uint16_t)(int32_t)(((double)MF(0x2219714u) + (double)3.1415927f) / (double)6.2831855f);
        slot = (M16(0x2219700u) & 1) == 0 ? 9u : 0u;
        if (M32(0x21920e8u + slot * 4u) != 0) f4a1fb0(M32(0x21920e8u + slot * 4u));
        f4d0315(str, 0x52d6e8u, (int32_t)(int16_t)M16(0x2219700u) % 5 + 1);
        name = f471250(str);
        M32(0x21920e8u + slot * 4u) = f4a2100(name, 0x1000000u);
    }
    f4a2500(M32(0x21920e8u));
    f4a1e40(0, 0, 0, 0, 800, 600);
    f4a23b0((uint32_t)alpha << 24 | 0xffffffu);
    f4a2500(M32(0x219210cu));
    f4a1e40(0, 0, 0, 0, 800, 600);
    f4d2e04();
}
/* 0x48ec70  FUN_0048ec70  scenario screen build: creates the two record lists (0x2219728 and 0x221972c),
   their button records (with the handler addresses), fills the two CString tables of the scenario names
   (the CString object is at base + 16 * (i + 1)), and sets the mode from DAT_02378ca3.
   CString assignments follow the model in cstring_model.h (cs_set_from = the code repeated 0x48ec70 times).
   Stack slots: FR48(n) is ebp-n in SCRATCH+0x400. Calls to other modules, the allocator (_malloc, which is
   the CRT malloc: not modelled, extern) and the MFC helpers are unprototyped uses. L1 only. */
#define FR48(n)    (SCRATCH + 0x400u + (uint32_t)(n))
#define RD48(o)    M32(0x51f700u + (uint32_t)(o))
#define RS48(o)    MI32(0x51f700u + (uint32_t)(o))
#define CLS48()    M32(0x2191e74u)
#define SU48(b)    M32((uint32_t)(b) + 4u * CLS48())

extern uint32_t f_malloc(uint32_t size);         /* CRT malloc (import), not modelled */
extern void     f4674b0(uint32_t a, uint32_t b);
extern void     f4b925e(uint32_t a, uint32_t b, uint32_t c, uint32_t d, uint32_t e);
extern uint32_t f4d2b3f(uint32_t size);

static void cs_set_from(uint32_t obj, uint32_t src, uint32_t n) {
    if (n > 0xfffffffdu) f4cbb10();
    if (cs_prepare(obj, n, 1) != 0) {
        cs_acopy(S_DATA(obj), src, n);
        S_LEN(obj) = n;
        M8(S_DATA(obj) + n) = 0;
    }
}

/* one record of list 0x2219728 or 0x221972c: the fields common to the button records */
static void rec_button(uint32_t lo, uint32_t kind, uint32_t c10, uint32_t c14, uint32_t w18, uint32_t h1c,
                       uint32_t c20, uint32_t c24, uint32_t c28, uint32_t fn44_or_48, uint32_t fn3c,
                       uint32_t c30) {
    (void)kind; (void)fn44_or_48;
    M32(lo) = 0;
    M32(lo + 0x2cu) = kind;
    M32(lo + 0x10u) = c10;
    M32(lo + 0x14u) = c14;
    M32(lo + 0x18u) = w18;
    M32(lo + 0x1cu) = h1c;
    M32(lo + 0x20u) = c20;
    M32(lo + 0x24u) = c24;
    M32(lo + 0x28u) = c28;
    if (fn3c != 0) {
        M32(lo + 0x3cu) = fn3c;
        M8(lo + 0x38u) = 0x42;
    }
    M32(lo + 0x30u) = c30;
}

void f48ec70(void) {
    uint32_t local_8 = 0x51f700u;
    uint32_t lo, local_104, local_c4, local_c0, local_bc, local_c, local_2c, local_130;
    uint32_t local_58, local_5c, local_54, local_88, local_84, local_8c, local_18;
    uint32_t local_14 = 0x1du, local_28, local_24;
    uint32_t uVar2, uVar4, base;
    int32_t i;
    (void)local_8; (void)local_130; (void)local_28; (void)local_c0;
    f471240();
    M8(0x02378ca2u) = 0;
    if (M8(0x00534e9au) == 0) M8(0x00534e9au) = 1;
    M32(0x02219728u) = f_malloc(0x34u);
    M32(M32(0x02219728u) + 0x2cu) = 0;
    M32(M32(0x02219728u) + 4u) = 0;
    M32(M32(0x02219728u) + 0x24u) = f_malloc(0x34u);
    M32(M32(M32(0x02219728u) + 0x24u) + 0x10u) = 0;
    M32(M32(0x02219728u) + 0x20u) = 0;
    M32(M32(M32(0x02219728u) + 0x24u) + 0x2cu) = 0;
    M32(M32(0x02219728u)) = 0;
    M32(M32(0x02219728u) + 8u) = 0;
    M32(0x0221972cu) = f_malloc(0x34u);
    M32(M32(0x0221972cu) + 0x2cu) = 0;
    M32(M32(0x0221972cu) + 4u) = 1;
    M32(M32(0x0221972cu) + 0x24u) = f_malloc(0x34u);
    M32(M32(M32(0x0221972cu) + 0x24u) + 0x10u) = 0;
    M32(M32(0x0221972cu) + 0x20u) = 0;
    M32(M32(M32(0x0221972cu) + 0x24u) + 0x2cu) = 0;
    M32(M32(0x0221972cu)) = 0;
    M32(M32(0x0221972cu) + 8u) = 0;
    M32(0x022195f8u) = M32(M32(0x02219728u) + 0x24u);
    M32(0x022195fcu) = M32(M32(0x0221972cu) + 0x24u);
    M32(0x02219b3cu) = 0;
    M8(0x0239bd71u) = 0;
    M8(0x022196f8u) = 0;
    M8(0x022196f4u) = 0;
    /* menu bitmaps: the 0x20 bit depth picks the 0x01010003 flags, else 0x01000003 */
    if (M32(0x02192104u) != 0) f4a1fb0(M32(0x02192104u));
    f4d0315(FR48(0x1c), 0x0052a098u, M32(0x00518e30u));
    if (M32(0x00518e30u) == 0x20) {
        uVar2 = f471250(0x01010003u);
        M32(0x02192104u) = f4a2100(uVar2);
    } else {
        uVar2 = f471250(0x01000003u);
        M32(0x02192104u) = f4a2100(uVar2);
    }
    if (M32(0x02192108u) != 0) f4a1fb0(M32(0x02192108u));
    f4d0315(FR48(0x1c), 0x00529404u, M32(0x00518e30u));
    if (M32(0x00518e30u) == 0x20) {
        uVar2 = f471250(0x01010003u);
        M32(0x02192108u) = f4a2100(uVar2);
    } else {
        uVar2 = f471250(0x01000003u);
        M32(0x02192108u) = f4a2100(uVar2);
    }
    if (M32(0x0219210cu) != 0) f4a1fb0(M32(0x0219210cu));
    f4d0315(FR48(0x1c), 0x0052d7b8u);
    uVar2 = f471250(0x1000000u);
    M32(0x0219210cu) = f4a2100(uVar2);
    if (M32(0x02219724u) != 0) f4a1fb0(M32(0x02219724u));
    /* the original pushes 0x10 as a second argument here (not in the other call sites): not modelled */
    M32(0x02219724u) = f4a2100(0x00529fc4u);
    switch ((int8_t)M8(0x02378ca2u)) {
    case 0: f4d0315(FR48(0x1c), 0x0052d328u); break;
    case 1: f4d0315(FR48(0x1c), 0x0052d350u); break;
    case 2: f4d0315(FR48(0x1c), 0x0052d37cu); break;
    case 3: f4d0315(FR48(0x1c), 0x0052d3a4u); break;
    default: break;
    }
    if (M32(0x02192110u) != 0) {
        f4a1fb0(M32(0x02192110u));
        M32(0x02192110u) = 0;
    }
    uVar2 = f471250(0u);
    M32(0x02192110u) = f4a2100(uVar2);
    f499bb0();
    /* list 0x2219728, record 1 (the 0x54-byte menu list) */
    lo = f499af0();
    rec_button(lo, 0xef, SU48(0x0052cca8u), SU48(0x0052ccc0u), RS48(0x930) - RS48(0x928),
               RS48(0x934) - RS48(0x92c), M32(0x02192108u), RD48(0x928), RD48(0x92c), 0, 0x00497500u, 9);
    M32(lo + 0x48u) = 0x00487160u;
    f499b40(lo);
    lo = f499af0();
    rec_button(lo, 0x188, SU48(0x0052ccd8u), SU48(0x0052ccc0u), RS48(0x930) - RS48(0x928),
               RS48(0x934) - RS48(0x92c), M32(0x02192108u), RD48(0x928), RD48(0x92c), 0, 0x00497500u, 8);
    M32(lo + 0x48u) = 0x004871a0u;
    f499b40(lo);
    lo = f499af0();
    rec_button(lo, 0x184, SU48(0x0052ccf0u), SU48(0x0052cd08u), RS48(0x8e0) - RS48(0x8d8),
               RS48(0x8e4) - RS48(0x8dc), M32(0x02192108u), RD48(0x8d8), RD48(0x8dc), 0, 0x004975d0u, 0);
    M32(lo + 0x44u) = 0x004871c0u;
    f499b40(lo);
    lo = f499af0();
    rec_button(lo, 0x185, SU48(0x0052ccf0u), SU48(0x0052cd20u), RS48(0x8e0) - RS48(0x8d8),
               RS48(0x8e4) - RS48(0x8dc), M32(0x02192108u), RD48(0x8d8), RD48(0x8dc), 0, 0x004975d0u, 1);
    M32(lo + 0x44u) = 0x00487220u;
    f499b40(lo);
    lo = f499af0();
    rec_button(lo, 0x186, SU48(0x0052ccf0u), SU48(0x0052cd38u), RS48(0x8e0) - RS48(0x8d8),
               RS48(0x8e4) - RS48(0x8dc), M32(0x02192108u), RD48(0x8d8), RD48(0x8dc), 0, 0x004975d0u, 2);
    M32(lo + 0x44u) = 0x00487280u;
    f499b40(lo);
    lo = f499af0();
    rec_button(lo, 0x187, SU48(0x0052ccf0u), SU48(0x0052cd50u), RS48(0x8e0) - RS48(0x8d8),
               RS48(0x8e4) - RS48(0x8dc), M32(0x02192108u), RD48(0x8d8), RD48(0x8dc), 0, 0x004975d0u, 3);
    M32(lo + 0x44u) = 0x004872e0u;
    f499b40(lo);
    lo = f499af0();
    rec_button(lo, 0x1b5, SU48(0x0052cca8u), SU48(0x0052cd68u), RS48(0xa84) - RS48(0xa7c),
               RS48(0xa88) - RS48(0xa80), M32(0x02192104u), RD48(0xa7c), RD48(0xa80), 0, 0x00497750u, 10);
    M8(lo + 0x39u) = 0x4f;
    M32(lo + 0x48u) = 0x00487400u;
    f499b40(lo);
    lo = f499af0();
    rec_button(lo, 0x410, SU48(0x0052cd98u), SU48(0x0052cd80u), RS48(0xa98) - RS48(0xa90),
               RS48(0xa9c) - RS48(0xa94), M32(0x021920e8u + 4u * (uint32_t)RS48(0xa8c)), RD48(0xa90), RD48(0xa94),
               0, 0, 4);
    M32(lo + 0x48u) = 0x00487340u;
    f499b40(lo);
    M32(0x0221966cu) = lo;
    lo = f499af0();
    rec_button(lo, 0x411, SU48(0x0052cdb0u), SU48(0x0052cd80u), RS48(0xac0) - RS48(0xab8),
               RS48(0xac4) - RS48(0xabc), M32(0x021920e8u + 4u * (uint32_t)RS48(0xab4)), RD48(0xab8), RD48(0xabc),
               0, 0, 4);
    M32(lo + 0x48u) = 0x00487370u;
    f499b40(lo);
    M32(0x02219668u) = lo;
    lo = f499af0();
    rec_button(lo, 0x410, SU48(0x0052cdc8u), SU48(0x0052cd80u), RS48(0xa98) - RS48(0xa90),
               RS48(0xa9c) - RS48(0xa94), M32(0x021920e8u + 4u * (uint32_t)RS48(0xa8c)), RD48(0xa90), RD48(0xa94),
               0, 0, 5);
    M32(lo + 0x48u) = 0x004873a0u;
    f499b40(lo);
    M32(0x02219664u) = lo;
    lo = f499af0();
    rec_button(lo, 0x411, SU48(0x0052cde0u), SU48(0x0052cd80u), RS48(0xac0) - RS48(0xab8),
               RS48(0xac4) - RS48(0xabc), M32(0x021920e8u + 4u * (uint32_t)RS48(0xab4)), RD48(0xab8), RD48(0xabc),
               0, 0, 5);
    M32(lo + 0x48u) = 0x004873d0u;
    f499b40(lo);
    M32(0x02219660u) = lo;
    /* the screen record at 0x2219b40 */
    lo = f499af0();
    M32(0x02219b40u) = lo;
    M32(lo) = 1;
    M32(lo + 4u) = 3;
    M32(lo + 0x2cu) = 0;
    M32(lo + 0x10u) = 0;
    M32(lo + 0x14u) = 0;
    M32(lo + 0x18u) = 800;
    M32(lo + 0x1cu) = 600;
    M32(lo + 0x20u) = 0;
    M32(lo + 0x24u) = 0;
    M32(lo + 0x28u) = 0;
    M32(lo + 0x44u) = 0;
    M32(lo + 0x48u) = 0x00491fc0u;
    M32(lo + 0x40u) = 0;
    f499b40(M32(0x02219b40u));
    /* list 0x2219728 header */
    M32(M32(0x02219728u) + 4u) = 0;
    M32(M32(0x02219728u) + 8u) = 2;
    M32(M32(0x02219728u) + 0xcu) = SU48(0x0052ce40u);
    M32(M32(0x02219728u) + 0x10u) = SU48(0x0052ce58u);
    M32(M32(0x02219728u) + 0x14u) = SU48(0x0052c438u);
    M32(M32(0x02219728u) + 0x18u) = SU48(0x0052c450u);
    M32(M32(0x02219728u) + 0x1cu) = 0x53u;
    M32(M32(M32(0x02219728u) + 0x24u) + 0x10u) = 5;
    /* the first name object (0x54-byte block) */
    local_24 = f4d2b3f(0x54u);
    if (local_24 == 0) {
        local_104 = 0;
    } else {
        M32(local_24) = 5;
        f4b925e(local_24 + 4u, 0x10u, 5u, 0x00430300u, 0x0047dc40u);
        local_104 = local_24 + 4u;
    }
    M32(M32(M32(0x02219728u) + 0x24u) + 4u) = local_104;
    local_5c = M32(0x00535eecu);
    local_58 = M32(M32(M32(0x02219728u) + 0x24u) + 4u);
    local_54 = (uint32_t)f490cc0(M32(0x00535eecu));
    if (0xfffffffdu < local_54) f4cbb10();
    cs_set_from(local_58, local_5c, local_54);
    f4674b0(M32(0x02219728u), 7);
    base = M32(M32(M32(0x02219728u) + 0x24u) + 4u);
    (void)base;
    for (i = 0; i < 4; i++) {
        local_8c = M32(0x005359bcu + 4u * (uint32_t)i);
        local_88 = (uint32_t)(i + 1) * 0x10u + M32(M32(M32(0x02219728u) + 0x24u) + 4u);
        local_84 = (uint32_t)f490cc0(local_8c);
        if (0xfffffffdu < local_84) f4cbb10();
        cs_set_from(local_88, local_8c, local_84);
    }
    M32(M32(0x02219728u) + 0x20u) = (uint32_t)(int32_t)(int8_t)M8(0x02378ca3u);
    M32(M32(M32(0x02219728u) + 0x24u) + 0x2cu) = 0;
    f4674b0(M32(0x02219728u), 7);
    f492200(M32(0x02219728u), 7);
    /* list 0x221972c */
    local_c = 0x1cu;
    M32(M32(0x0221972cu) + 4u) = 1;
    M32(M32(0x0221972cu) + 8u) = 2;
    M32(M32(0x0221972cu) + 0xcu) = SU48(0x0052ce10u);
    M32(M32(0x0221972cu) + 0x10u) = SU48(0x0052ce28u);
    M32(M32(0x0221972cu) + 0x14u) = SU48(0x0052c438u);
    M32(M32(0x0221972cu) + 0x18u) = SU48(0x0052c450u);
    M32(M32(0x0221972cu) + 0x1cu) = 0xacu;
    M32(M32(M32(0x0221972cu) + 0x24u) + 0x10u) = 0x1du;
    local_2c = f4d2b3f(0x1d4u);
    if (local_2c == 0) {
        local_130 = 0;
    } else {
        M32(local_2c) = local_14;
        f4b925e(local_2c + 4u, 0x10u, local_14, 0x00430300u, 0x0047dc40u);
        local_130 = local_2c + 4u;
    }
    M32(M32(M32(0x0221972cu) + 0x24u) + 4u) = local_130;
    local_c4 = M32(0x00535eecu);
    local_c0 = M32(M32(M32(0x0221972cu) + 0x24u) + 4u);
    local_bc = (uint32_t)f490cc0(M32(0x00535eecu));
    if (0xfffffffdu < local_bc) f4cbb10();
    cs_set_from(local_c0, local_c4, local_bc);
    for (local_18 = 0; local_18 < local_c; local_18++) {
        uVar2 = M32(0x00535d88u + 4u * local_18);
        base = (local_18 + 1u) * 0x10u + M32(M32(M32(0x0221972cu) + 0x24u) + 4u);
        uVar4 = (uint32_t)f490cc0(uVar2);
        if (0xfffffffdu < uVar4) f4cbb10();
        cs_set_from(base, uVar2, uVar4);
    }
    M32(M32(0x0221972cu) + 0x20u) = (uint32_t)(int32_t)M8(0x00534e9cu) + 1u;
    M32(M32(M32(0x0221972cu) + 0x24u) + 0x2cu) = 0;
    f4674b0(M32(0x0221972cu), 6);
    f492200(M32(0x0221972cu), 6);
    f4d2e04();
}

/* 0x490e00  FUN_00490e00  menu screen draw: fills a 0x174-byte stack frame (7-byte mini records of
   the menu tables, table values from the globals 0x529800..0x52988c) and draws the frame, the bars and the
   two counters. Stack slots live in SCRATCH (FR490(n) is ebp-n). Widths of the globals are the ones Ghidra
   used on each assignment; DAT_022196f8 / DAT_022196f4 are byte-wide ASSUMED. Calls to other modules and to
   the CString helpers 0x4d0315 / 0x471250 are unprototyped uses; the function is L1 only. */
void f490e00(void) {
    int32_t local_174, local_94, local_98, local_8;
    f471240();
    M32(FR490(0x8c)) = 0x72;
    M32(FR490(0x88)) = 1;
    M32(FR490(0x84)) = 2;
    M32(FR490(0x80)) = 3;
    M32(FR490(0x7c)) = 4;
    M32(FR490(0x78)) = 5;
    M32(FR490(0x74)) = 6;
    M32(FR490(0x70)) = 7;
    M32(FR490(0x6c)) = 8;
    M32(FR490(0x68)) = 9;
    M32(FR490(0x64)) = 10;
    M32(FR490(0x60)) = 0xb;
    M32(FR490(0x5c)) = 0xc;
    M32(FR490(0x58)) = 0xd;
    M32(FR490(0x54)) = 0xe;
    M32(FR490(0x50)) = 0xf;
    M32(FR490(0x4c)) = 0x10;
    M32(FR490(0x48)) = 0x11;
    M32(FR490(0x44)) = 0x12;
    M32(FR490(0x40)) = 0x13;
    M32(FR490(0x3c)) = 0x14;
    M32(FR490(0x38)) = 0x15;
    M32(FR490(0x34)) = 0x16;
    M32(FR490(0x30)) = 0x17;
    M32(FR490(0x2c)) = 0x18;
    M32(FR490(0x28)) = 0x19;
    M32(FR490(0x24)) = 0x1a;
    M32(FR490(0x20)) = 0x1b;
    M32(FR490(0x1c)) = 0x1c;
    M32(FR490(0x18)) = 0x1d;
    M32(FR490(0x14)) = 0x1e;
    M32(FR490(0x10)) = 0x1f;
    M32(FR490(0x16c)) = M32(0x0052d7f8u);
    M16(FR490(0x168)) = M16(0x0052d7fcu);
    M8(FR490(0x166)) = M8(0x0052d7feu);
    M32(FR490(0x165)) = M32(0x00529888u);
    M8(FR490(0x161)) = M8(0x0052988cu);
    M16(FR490(0x160)) = 0;
    M32(FR490(0x15e)) = M32(0x00529880u);
    M8(FR490(0x15a)) = M8(0x00529884u);
    M16(FR490(0x159)) = 0;
    M32(FR490(0x157)) = M32(0x00529878u);
    M8(FR490(0x153)) = M8(0x0052987cu);
    M16(FR490(0x152)) = 0;
    M32(FR490(0x150)) = M32(0x00529870u);
    M8(FR490(0x14c)) = M8(0x00529874u);
    M16(FR490(0x14b)) = 0;
    M32(FR490(0x149)) = M32(0x00529868u);
    M8(FR490(0x145)) = M8(0x0052986cu);
    M16(FR490(0x144)) = 0;
    M32(FR490(0x142)) = M32(0x00529860u);
    M8(FR490(0x13e)) = M8(0x00529864u);
    M16(FR490(0x13d)) = 0;
    M32(FR490(0x13b)) = M32(0x0052985cu);
    M16(FR490(0x137)) = 0;
    M8(FR490(0x135)) = 0;
    M32(FR490(0x134)) = M32(0x00529854u);
    M8(FR490(0x130)) = M8(0x00529858u);
    M16(FR490(0x12f)) = 0;
    M32(FR490(0x12d)) = M32(0x0052984cu);
    M8(FR490(0x129)) = M8(0x00529850u);
    M16(FR490(0x128)) = 0;
    M32(FR490(0x126)) = M32(0x00529844u);
    M8(FR490(0x122)) = M8(0x00529848u);
    M16(FR490(0x121)) = 0;
    M32(FR490(0x11f)) = M32(0x0052983cu);
    M8(FR490(0x11b)) = M8(0x00529840u);
    M16(FR490(0x11a)) = 0;
    M32(FR490(0x118)) = M32(0x00529834u);
    M8(FR490(0x114)) = M8(0x00529838u);
    M16(FR490(0x113)) = 0;
    M32(FR490(0x111)) = M32(0x0052982cu);
    M8(FR490(0x10d)) = M8(0x00529830u);
    M16(FR490(0x10c)) = 0;
    M32(FR490(0x10a)) = M32(0x00529828u);
    M16(FR490(0x106)) = 0;
    M8(FR490(0x104)) = 0;
    M32(FR490(0x103)) = M32(0x00529824u);
    M16(FR490(0xff)) = 0;
    M8(FR490(0xfd)) = 0;
    M32(FR490(0xfc)) = M32(0x00529820u);
    M16(FR490(0xf8)) = 0;
    M8(FR490(0xf6)) = 0;
    M32(FR490(0xf5)) = M32(0x0052981cu);
    M16(FR490(0xf1)) = 0;
    M8(FR490(0xef)) = 0;
    M32(FR490(0xee)) = M32(0x00529818u);
    M16(FR490(0xea)) = 0;
    M8(FR490(0xe8)) = 0;
    M32(FR490(0xe7)) = M32(0x00529814u);
    M16(FR490(0xe3)) = 0;
    M8(FR490(0xe1)) = 0;
    M32(FR490(0xe0)) = M32(0x00529810u);
    M16(FR490(0xdc)) = 0;
    M8(FR490(0xda)) = 0;
    M32(FR490(0xd9)) = M32(0x0052980cu);
    M16(FR490(0xd5)) = 0;
    M8(FR490(0xd3)) = 0;
    M32(FR490(0xd2)) = M32(0x00529808u);
    M16(FR490(0xce)) = 0;
    M8(FR490(0xcc)) = 0;
    M32(FR490(0xcb)) = M32(0x00529804u);
    M16(FR490(0xc7)) = 0;
    M8(FR490(0xc5)) = 0;
    M32(FR490(0xc4)) = M32(0x00529800u);
    M16(FR490(0xc0)) = 0;
    M8(FR490(0xbe)) = 0;
    M32(FR490(0xbd)) = M32(0x005297fcu);
    M16(FR490(0xb9)) = 0;
    M8(FR490(0xb7)) = 0;
    M32(FR490(0xb6)) = M32(0x005297f8u);
    M16(FR490(0xb2)) = 0;
    M8(FR490(0xb0)) = 0;
    M32(FR490(0xaf)) = M32(0x005297f4u);
    M16(FR490(0xab)) = 0;
    M8(FR490(0xa9)) = 0;
    M32(FR490(0xa8)) = M32(0x005297f0u);
    M16(FR490(0xa4)) = 0;
    M8(FR490(0xa2)) = 0;
    /* local_90 = &DAT_0051f700 (record base); it is the constant 0x51f700 below. The class index is
       DAT_02191e74 (dword, the screen size class). Stack slots: FR490(n) is ebp-n (see the frame above). */
    if (M8(0x00534e9au) == 1) {
        M32(M32(0x0221966cu) + 4u) = 3;
    } else if (MI32(M32(0x0221966cu) + 4u) == 3) {
        M32(M32(0x0221966cu) + 4u) = 0;
    }
    if (M8(0x00534e9au) == 3) {
        M32(M32(0x02219668u) + 4u) = 3;
    } else if (MI32(M32(0x02219668u) + 4u) == 3) {
        M32(M32(0x02219668u) + 4u) = 0;
    }
    if (M8(0x00534e9bu) == 1) {
        M32(M32(0x02219664u) + 4u) = 3;
    } else if (MI32(M32(0x02219664u) + 4u) == 3) {
        M32(M32(0x02219664u) + 4u) = 0;
    }
    if (M8(0x00534e9bu) == 10) {
        M32(M32(0x02219660u) + 4u) = 3;
    } else if (MI32(M32(0x02219660u) + 4u) == 3) {
        M32(M32(0x02219660u) + 4u) = 0;
    }
    f4a2500(M32(0x0219210cu));
    f4a1e40(0, 0, 0, 0, 800, 600);
    f4a2430(M32(0x021e7134u));
    f4a2550(3);
    f4a1f00(SU490(0x0052c210u), SU490(0x0052c228u), M32(0x0053621cu));
    f4a2500(M32(0x02192110u));
    f4a1e40(0, 0, 0xd0, 0x37, 0x227, 0x18b);
    f4a2550(1);
    f4a2430(M32(0x021e7130u));
    /* DAT_022196f8 / DAT_022196f4: width not verified (byte assumed; read as an index into 0x534efb) */
    if (M32(0x02219b3cu) == 0 || MI32(M32(0x02219b3cu) + 4u) != 1) {
        M8(0x022196f8u) = (uint8_t)(M8(0x00534e9cu) + 1u);
    }
    if (M8(0x022196f8u) != M8(0x022196f4u)) {
        if (M32(0x02219724u) != 0) {
            f4a1fb0(M32(0x02219724u));
            M32(0x02219724u) = 0;
        }
        if (M8(0x022196f8u) == 0) {
            f4d0315(FR490(0x170), 0x0052d7dcu, FR490(0x16c));
        } else {
            f4d0315(FR490(0x170), 0x0052d7dcu,
                    FR490(0x170) + ((uint32_t)M8(0x00534efbu + M8(0x022196f8u)) + 1u) * 7u + 4u);
        }
        uint32_t uVar1 = f471250(0x10u);
        M32(0x02219724u) = f4a2100(uVar1);
        M8(0x022196f4u) = M8(0x022196f8u);
    }
    f4a2500(M32(0x02219724u));
    f4a1e40(0, 0, SU490(0x0052ce70u), SU490(0x0052ce88u), 100, 100);
    local_94 = SI490(0x0052ce70u) - 9;
    local_98 = SI490(0x0052ce88u) + 0x6a;
    local_8 = 0x7c;
    f4a2500(M32(0x021920e8u + 4u * (uint32_t)REC490(3000)));
    for (local_174 = local_94 + 9;
         local_174 <= (local_94 - 0x12 + local_8) - (REC490(0xbc4) - REC490(0xbbc));
         local_174 = local_174 + (REC490(0xbc4) - REC490(0xbbc))) {
        f4a1e40(RU490(0xbbc), RU490(0xbc0), local_174, local_98 - 7,
                REC490(0xbc4) - REC490(0xbbc), REC490(0xbc8) - REC490(0xbc0));
        f4a1e40(RU490(0xb94), RU490(0xb98), local_174, local_98 - 0x6b,
                REC490(0xb9c) - REC490(0xb94), REC490(0xba0) - REC490(0xb98));
    }
    local_174 = 0;   /* the loop variable is dead after the loop */
    {
        int32_t iVar2 = (local_94 - 0x12 + local_8) - (REC490(0xbc4) - REC490(0xbbc));
        f4a1e40(RU490(0xbbc), RU490(0xbc0), iVar2, local_98 - 7,
                REC490(0xbc4) - REC490(0xbbc), REC490(0xbc8) - REC490(0xbc0));
        f4a1e40(RU490(0xb94), RU490(0xb98), iVar2, local_98 - 0x6b,
                REC490(0xb9c) - REC490(0xb94), REC490(0xba0) - REC490(0xb98));
        f4a1e40(RU490(0xb58), RU490(0xb5c), local_94 + 7, local_98 - 8,
                REC490(0xb60) - REC490(0xb58), REC490(0xb64) - REC490(0xb5c));
        f4a1e40(RU490(0xb6c), RU490(0xb70), local_94 - 0x12 + local_8, local_98 - 8,
                REC490(0xb74) - REC490(0xb6c), REC490(0xb78) - REC490(0xb70));
        f4a1e40(RU490(0xb30), RU490(0xb34), local_94 + 7, local_98 - 0x6b,
                REC490(0xb38) - REC490(0xb30), REC490(0xb3c) - REC490(0xb34));
        f4a1e40(RU490(0xb44), RU490(0xb48), local_94 - 0x12 + local_8, local_98 - 0x6b,
                REC490(0xb4c) - REC490(0xb44), REC490(0xb50) - REC490(0xb48));
    }
    for (local_174 = local_98 - 0x68;
         local_174 <= ((local_98 - 7) - REC490(0xbb4)) + REC490(0xbac);
         local_174 = local_174 + (REC490(0xbb4) - REC490(0xbac))) {
        f4a1e40(RU490(0xb80), RU490(0xb84), local_94 + 7, local_174,
                REC490(0xb88) - REC490(0xb80), REC490(0xb8c) - REC490(0xb84));
        f4a1e40(RU490(0xba8), RU490(0xbac), local_94 - 0x11 + local_8, local_174,
                REC490(0xbb0) - REC490(0xba8), REC490(0xbb4) - REC490(0xbac));
    }
    {
        int32_t iVar2 = ((local_98 - 7) - REC490(0xbb4)) + REC490(0xbac);
        f4a1e40(RU490(0xb80), RU490(0xb84), local_94 + 7, iVar2,
                REC490(0xb88) - REC490(0xb80), REC490(0xb8c) - REC490(0xb84));
        f4a1e40(RU490(0xba8), RU490(0xbac), local_94 - 0x11 + local_8, iVar2,
                REC490(0xbb0) - REC490(0xba8), REC490(0xbb4) - REC490(0xbac));
    }
    f4a25c0(RU490(0xaa4), RU490(0xaa8),
            (REC490(0xa9c) - REC490(0xa94)) / 2 + SI490(0x0052cd98u),
            SU490(0x0052cd80u), 2,
            REC490(0xab0) - REC490(0xaa8),
            SI490(0x0052cdb0u) - SI490(0x0052cd98u),
            REC490(0xab0) - REC490(0xaa8));
    f4a25c0(RU490(0xaa4), RU490(0xaa8),
            (REC490(0xa9c) - REC490(0xa94)) / 2 + SI490(0x0052cdc8u),
            SU490(0x0052cd80u), 2,
            REC490(0xab0) - REC490(0xaa8),
            SI490(0x0052cde0u) - SI490(0x0052cdc8u),
            REC490(0xab0) - REC490(0xaa8));
    f4a2550(3);
    f4a23b0(0xff000000u);
    f4a1f00(((SI490(0x0052cdb0u) - 3 + SI490(0x0052cd98u) + REC490(0xa9c)) - REC490(0xa94)) / 2,
            SU490(0x0052cdf8u), M32(0x00535f94u));
    f4a1f00(((SI490(0x0052cde0u) - 3 + SI490(0x0052cdc8u) + REC490(0xa9c)) - REC490(0xa94)) / 2,
            SU490(0x0052cdf8u), M32(0x00535f98u));
    f4a23b0(0xffffffffu);
    f4d0315(FR490(0x170), 0x005299a0u, (uint32_t)M8(0x00534e9au));
    uint32_t uVar1 = f471250();
    f4a1f00(((SI490(0x0052cdb0u) - 3 + SI490(0x0052cd98u) + REC490(0xa9c)) - REC490(0xa94)) / 2,
            SU490(0x0052cd80u), uVar1);
    f4d0315(FR490(0x170), 0x005299a0u, (uint32_t)M8(0x00534e9bu));
    uVar1 = f471250();
    f4a1f00(((SI490(0x0052cde0u) - 3 + SI490(0x0052cdc8u) + REC490(0xa9c)) - REC490(0xa94)) / 2,
            SU490(0x0052cd80u), uVar1);
    f4a23b0(0xff000000u);
    f4a1f50(SU490(0x0052d0e0u), SU490(0x0052d0f8u), SU490(0x0052d110u), SU490(0x0052d128u));
    f45a040(SU490(0x0052d0e0u), SU490(0x0052d0f8u), SU490(0x0052d110u), SU490(0x0052d128u));
    if (MI32(0x0052dca8u) != -1) {
        f458ae0(M32(M32(0x0052dca8u) * 4u + 0x005360f0u),
                SU490(0x0052d140u), SU490(0x0052d158u), SU490(0x0052d170u), SU490(0x0052d188u), 0xf, 5);
    }
    f499c20();
    f467760(M32(0x02219728u), 0);
    f467760(M32(0x0221972cu), 0);
    if (M32(0x02219b3cu) != 0) {
        f467760(M32(0x02219b3cu), 1);
    }
    f4d2e04();
}


/* Ghidra FUN_0048c1b0 (game screen draw of the score bar: 15 slots, 2 bits each, from table 0x239a3c0) */
void f48c1b0(void) {
    int32_t iVar1, iVar2, local_58, local_54, local_8, local_c, local_10;
    uint32_t auStack_94[15];
    int32_t local_50[14];
    uint32_t local_18, local_14, p;
    int32_t i;

    local_10 = (int32_t)M8(0x02399d40);
    local_c = 0;
    local_50[9] = 0;
    local_50[10] = 1;
    local_50[11] = 3;
    local_50[12] = 5;
    local_50[0] = 0;
    local_50[1] = 5;
    local_50[2] = 10;
    local_50[3] = 0x14;
    local_50[4] = 0x1e;
    local_50[5] = 0x2d;
    local_50[6] = 0x3c;
    local_50[7] = 0x4b;
    local_14 = 0x0051f700u;
    local_54 = 0x46;
    p = M8(0x02191e74);

    f4a2500(M32(0x0219210c));
    f4a1e40(0, 0, 0, 0, 800, 600);
    f4a2430(M32(0x021e7134));
    f4a2550(3);
    f4a1f00(M32(0x0052c210 + p * 4), M32(0x0052c228 + p * 4), M32(0x00536214));
    f4a2550(3);
    f4a2430(M32(0x021e7138));
    f4a23b0(0xfff5f5ffu);
    f4a2500(M32(0x02192104));

    for (i = 0; i < 0xf; i = i + 1) {
        auStack_94[i] = (uint32_t)((MI32(0x0239a3c0 + (uint32_t)local_10 * 4) >> ((uint8_t)(i << 1) & 0x1f)) & 3);
        local_c = local_c + local_50[auStack_94[i] + 9];
        if (auStack_94[i] != 0) {
            local_18 = M32(0x0052bbf8 + p * 4 + (uint32_t)(i * 2 + 0x77) * 0x18);
            local_50[13] = (int32_t)M32(0x0052bbf8 + p * 4 + (uint32_t)(i * 2 + 0x78) * 0x18);
            local_54 = (int32_t)auStack_94[i] + 0x45;
            f4a1e40(MI32(local_14 + (uint32_t)local_54 * 0x14 + 4),
                    MI32(local_14 + (uint32_t)local_54 * 0x14 + 8),
                    M32(0x0052bbf8 + p * 4 + (uint32_t)(i * 2 + 0x77) * 0x18),
                    M32(0x0052bbf8 + p * 4 + (uint32_t)(i * 2 + 0x78) * 0x18),
                    MI32(local_14 + (uint32_t)local_54 * 0x14 + 0xc) - MI32(local_14 + (uint32_t)local_54 * 0x14 + 4),
                    MI32(local_14 + (uint32_t)local_54 * 0x14 + 0x10) - MI32(local_14 + (uint32_t)local_54 * 0x14 + 8));
        }
        local_58 = (MI32(local_14 + (uint32_t)local_54 * 0x14 + 0xc) - MI32(local_14 + (uint32_t)local_54 * 0x14 + 4)) / 2
                   + MI32(0x0052bbf8 + p * 4 + (uint32_t)(i * 2 + 0x77) * 0x18);
        f4a1f00(local_58,
                MI32(0x0052bbf8 + p * 4 + (uint32_t)(i * 2 + 0x78) * 0x18) + 0x52,
                M32(0x00535ef0 + (uint32_t)i * 4));   /* element width UNVERIFIED: 4 bytes assumed */
    }
    for (i = 0; i < 8; i = i + 1) {
        if (local_50[i] <= local_c) {
            local_8 = i;
        }
    }

    f4a2430(M32(0x021e7130));
    f4a23b0(0xff000000u);
    local_58 = MI32(0x0052c9f0 + p * 4);
    f4a1f00(local_58, M32(0x0052ca20 + p * 4), M32(0x00535f4c));
    f4a23b0(0x80000000u);
    local_58 = MI32(0x0052c9f0 + p * 4);
    iVar1 = MI32(0x0052ca08 + p * 4);
    iVar2 = f4a25d0(M32(0x00535f2c + (uint32_t)local_8 * 4));
    if (0x60 < iVar2) {
        f4a2430(M32(0x021e7138));
    }
    f4a1f00(local_58 + 2, iVar1 + 2, M32(0x00535f2c + (uint32_t)local_8 * 4));
    f4a23b0(0xfff5f5ffu);
    f4a1f00(local_58, iVar1, M32(0x00535f2c + (uint32_t)local_8 * 4));

    local_18 = M32(0x0052ca50 + p * 4);
    local_50[13] = MI32(0x0052ca38 + p * 4);
    if (local_8 < 7) {
        f4a25c0(M32(local_14 + 0x5c0), (int32_t)(MI32(local_14 + 0x5bc) + local_8 * 0x22), local_18, (uint32_t)local_50[13],
                MI32(local_14 + 0x5b8) - MI32(local_14 + 0x5c0), MI32(local_14 + 0x5c4) - MI32(local_14 + 0x5bc),
                MI32(local_14 + 0x5c0) - MI32(local_14 + 0x5b8), MI32(local_14 + 0x5c4) - MI32(local_14 + 0x5bc));
        local_18 = M32(0x0052ca68 + p * 4);
        f4a1e40(MI32(local_14 + 0x5b8), MI32(local_14 + 0x5bc) + local_8 * 0x22, local_18, (uint32_t)local_50[13],
                MI32(local_14 + 0x5c0) - MI32(local_14 + 0x5b8), MI32(local_14 + 0x5c4) - MI32(local_14 + 0x5bc));
    } else {
        f4a2500(M32(0x02192100));
        f4a25c0(M32(local_14 + 0x5d4), M32(local_14 + 0x5d0), local_18, (uint32_t)local_50[13],
                MI32(local_14 + 0x5cc) - MI32(local_14 + 0x5d4), MI32(local_14 + 0x5d8) - MI32(local_14 + 0x5d0),
                MI32(local_14 + 0x5d4) - MI32(local_14 + 0x5cc), MI32(local_14 + 0x5d8) - MI32(local_14 + 0x5d0));
        local_18 = M32(0x0052ca68 + p * 4);
        f4a1e40(MI32(local_14 + 0x5cc), MI32(local_14 + 0x5d0), local_18, (uint32_t)local_50[13],
                MI32(local_14 + 0x5d4) - MI32(local_14 + 0x5cc), MI32(local_14 + 0x5d8) - MI32(local_14 + 0x5d0));
    }
    f4a23b0(0xff000000u);
    f4a1f50(M32(0x0052d0e0 + p * 4), M32(0x0052d0f8 + p * 4), M32(0x0052d110 + p * 4), M32(0x0052d128 + p * 4));
    f45a040(M32(0x0052d0e0 + p * 4), M32(0x0052d0f8 + p * 4), M32(0x0052d110 + p * 4), M32(0x0052d128 + p * 4));
    if (MI32(0x0052dca8) != -1) {
        f458ae0(M32(MI32(0x0052dca8) * 4 + 0x005360f0), M32(0x0052d140 + p * 4), M32(0x0052d158 + p * 4),
                M32(0x0052d170 + p * 4), M32(0x0052d188 + p * 4), 0xf, 5);
    }
    f4a2430(M32(0x021e7134));
    f4a23b0(0xff000000u);
    f4a2550(3);
    f4a1f00(M32(0x0052d1d0 + p * 4), M32(0x0052d200 + p * 4), M32(0x005362b0));
    f4a1f00(M32(0x0052d1e8 + p * 4), M32(0x0052d200 + p * 4), M32(0x005362b4));
    f499c20();
}

/* Ghidra FUN_0048dfc0 (records screen draw): level names, times, and the 4 bars of the records.
   The stack tables of Ghidra (local_ac..local_30, a dead set of 32 ints) are not reproduced. A local
   text buffer passed to a callee is the arena scratch (SCRATCH). The byte index DAT_0239bd71 is signed
   (MOVSX) and is taken as such in the 8-step offsets. */
void f48dfc0(void) {
    static const uint8_t t28[32] = {
        0, 2, 5, 1, 0xf, 0x13, 0, 0xc, 8, 0xc, 9, 0xe, 0x11, 0x12, 0x15, 0x1a,
        0x11, 3, 0xf, 0x10, 0x1a, 0x19, 0x15, 0x18, 10, 4, 0xf, 0x17, 0x16, 0x15, 0x1a, 0x18};
    uint8_t bVar3;
    uint32_t uVar2, uVar6, uVar4, local_8, local_e4, local_b8;
    int32_t iVar1, iVar5, local_104, local_bc, local_c0, local_b0, sidx, e2;

    bVar3 = M8(0x0239bd71);
    sidx = (int32_t)(int8_t)bVar3;
    f4a2500(M32(0x0219210c));
    f4a1e40(0, 0, 0, 0, 800, 600);
    f4a2430(M32(0x021e7134));
    f4a2550(3);
    f4a1f00(M32(0x0052c210 + M8(0x02191e74) * 4), M32(0x0052c228 + M8(0x02191e74) * 4), M32(0x00536204));
    f4a2550(1);
    f4a2430(M32(0x021e7130));
    local_104 = MI32(0x0052cab0 + M8(0x02191e74) * 4);
    for (local_e4 = 0; (int)local_e4 < 8; local_e4 = local_e4 + 1) {
        f4a23b0(0xff000000u);
        iVar1 = MI32(0x0052cae0 + M8(0x02191e74) * 4);
        f4b8b92(SCRATCH, 0x0052d7ac, (int32_t)local_e4 + 1);
        f4a1f00(iVar1, local_104, SCRATCH);
        local_b8 = t28[local_e4 + (uint32_t)(uint8_t)bVar3 * 8];
        uVar6 = local_b8 % 3;
        uVar4 = local_b8 / 3;
        local_8 = local_b8 / 0xf;
        f4a2500(M32(0x02192100 + 4u * local_8));
        f4a23b0(0xffffffffu);
        f4a1e40((int32_t)(uVar6 * 0x4c), (int32_t)((uVar4 % 5) * 0x32), iVar1 - 0x58, local_104 - 0xb, 0x4c, 0x32);
        f4a23b0(0xff000040u);
        f4a1f00(MI32(0x0052caf8 + M8(0x02191e74) * 4), local_104, 0x0239a4ac + (uint32_t)(local_e4 + sidx * 8) * 0x10);
        f4a23b0(0xff402000u);
        iVar1 = MI32(0x0239a3ec + (uint32_t)(local_e4 + sidx * 8) * 4);
        local_b0 = iVar1 / 0xe10;
        iVar5 = (iVar1 % 0xe10) / 0x3c;
        uVar2 = M32(0x0052cb10 + M8(0x02191e74) * 4);
        f4b8b92(SCRATCH, 0x00529bdc, local_b0, iVar5, iVar1 % 0xe10 + iVar5 * -0x3c);
        f4a1f00(uVar2, local_104, SCRATCH);
        f4a23b0(0xff400000u);
        uVar2 = M32(0x0052cb28 + M8(0x02191e74) * 4);
        f4b8b92(SCRATCH, 0x0052d7a4, (uint32_t)M16(0x0239a46c + (uint32_t)(local_e4 + sidx * 8) * 2), M32(0x00535f90));
        f4a1f00(uVar2, local_104, SCRATCH);
        local_104 = local_104 + MI32(0x0052cac8 + M8(0x02191e74) * 4);
    }
    f499c20();
    f4a2550(3);
    uVar2 = M32(0x0052cc00 + M8(0x02191e74) * 4);
    for (e2 = 0; e2 < 4; e2 = e2 + 1) {
        if ((uint32_t)e2 == M8(0x0239bd71)) {
            f4a23b0(0xfff5f5ffu);
        } else {
            f4a23b0(0xff000000u);
        }
        local_bc = MI32(0x0052bbf8 + M8(0x02191e74) * 4 + (uint32_t)(e2 + 0xad) * 0x18) -
                   MI32(0x0052bbf8 + M8(0x02191e74) * 4 + (uint32_t)(e2 + 0xac) * 0x18);
        local_c0 = MI32(0x0052cc90 + M8(0x02191e74) * 4) - MI32(0x0052cc00 + M8(0x02191e74) * 4);
        iVar5 = local_bc / 2;
        iVar1 = MI32(0x0052bbf8 + M8(0x02191e74) * 4 + (uint32_t)(e2 + 0xac) * 0x18);
        f4b8b92(SCRATCH, M32(0x00535f78 + (uint32_t)e2 * 4));
        f4a1f00(iVar5 + iVar1, uVar2, SCRATCH);
        if ((uint32_t)e2 != M8(0x0239bd71)) {
            f4a23b0(0x40000000u);
            f4a1f50(M32(0x0052bbf8 + M8(0x02191e74) * 4 + (uint32_t)(e2 + 0xac) * 0x18),
                    M32(0x0052cc00 + M8(0x02191e74) * 4),
                    (uint32_t)((MI32(0x0052bbf8 + M8(0x02191e74) * 4 + (uint32_t)(e2 + 0xad) * 0x18) -
                                MI32(0x0052bbf8 + M8(0x02191e74) * 4 + (uint32_t)(e2 + 0xac) * 0x18)) - 1),
                    (uint32_t)local_c0);
        }
        if (e2 != 0) {
            f4a23b0(0xff9b9b9bu);
            f4a1eb0((float)(MI32(0x0052bbf8 + M8(0x02191e74) * 4 + (uint32_t)(e2 + 0xac) * 0x18) - 1),
                    (float)(MI32(0x0052cc00 + M8(0x02191e74) * 4) - 2),
                    (float)(MI32(0x0052bbf8 + M8(0x02191e74) * 4 + (uint32_t)(e2 + 0xac) * 0x18) - 1),
                    (float)(MI32(0x0052cc90 + M8(0x02191e74) * 4) + 1));
            f4a23b0(0xff4f4f4fu);
            f4a1eb0((float)MI32(0x0052bbf8 + M8(0x02191e74) * 4 + (uint32_t)(e2 + 0xac) * 0x18),
                    (float)(MI32(0x0052cc00 + M8(0x02191e74) * 4) - 1),
                    (float)MI32(0x0052bbf8 + M8(0x02191e74) * 4 + (uint32_t)(e2 + 0xac) * 0x18),
                    (float)(MI32(0x0052cc90 + M8(0x02191e74) * 4) + 2));
            f4a23b0(0xff000000u);
            f4a1eb0((float)(MI32(0x0052bbf8 + M8(0x02191e74) * 4 + (uint32_t)(e2 + 0xac) * 0x18) + 1),
                    (float)(MI32(0x0052cc00 + M8(0x02191e74) * 4) - 1),
                    (float)(MI32(0x0052bbf8 + M8(0x02191e74) * 4 + (uint32_t)(e2 + 0xac) * 0x18) + 1),
                    (float)(MI32(0x0052cc90 + M8(0x02191e74) * 4) + 1));
        }
        if (e2 != 3) {
            f4a23b0(0xff9b9b9bu);
            f4a1eb0((float)(MI32(0x0052bbf8 + M8(0x02191e74) * 4 + (uint32_t)(e2 + 0xad) * 0x18) - 1),
                    (float)(MI32(0x0052cc00 + M8(0x02191e74) * 4) - 2),
                    (float)(MI32(0x0052bbf8 + M8(0x02191e74) * 4 + (uint32_t)(e2 + 0xad) * 0x18) - 1),
                    (float)(MI32(0x0052cc90 + M8(0x02191e74) * 4) + 1));
            f4a23b0(0xff4f4f4fu);
            f4a1eb0((float)MI32(0x0052bbf8 + M8(0x02191e74) * 4 + (uint32_t)(e2 + 0xad) * 0x18),
                    (float)(MI32(0x0052cc00 + M8(0x02191e74) * 4) - 1),
                    (float)MI32(0x0052bbf8 + M8(0x02191e74) * 4 + (uint32_t)(e2 + 0xad) * 0x18),
                    (float)(MI32(0x0052cc90 + M8(0x02191e74) * 4) + 2));
            f4a23b0(0xff000000u);
            f4a1eb0((float)(MI32(0x0052bbf8 + M8(0x02191e74) * 4 + (uint32_t)(e2 + 0xad) * 0x18) + 1),
                    (float)(MI32(0x0052cc00 + M8(0x02191e74) * 4) - 1),
                    (float)(MI32(0x0052bbf8 + M8(0x02191e74) * 4 + (uint32_t)(e2 + 0xad) * 0x18) + 1),
                    (float)(MI32(0x0052cc90 + M8(0x02191e74) * 4) + 1));
        }
    }
}

/* Ghidra FUN_0048cc30 (score screen draw): the 9 score rows with their two numbers, the totals, and
   the 3 bars. Local text buffers are arena scratch (SCRATCH + offsets); the stack-passed flags are bools.
   Calls with no argument (FUN_00471250()) are called with none here too: the argument is not modelled. */
void f48cc30(void) {
    int32_t local_30[9] = {0xf4, 0xf5, 0xf6, 0xf7, 0xf8, 0xfb, 0xfd, 0xff, 0x100};
    uint32_t p = M8(0x02191e74);
    int32_t sb = (int32_t)(int8_t)M8(0x0239bd71);   /* bStack_7d = DAT_0239bd71, read as char */
    int32_t local_9, local_40 = 0, local_74, local_78, local_70, local_6c, local_44, local_3c;
    int32_t iVar1, iStack_7c, local_34;
    uint32_t local_68, uVar2;
    uint32_t b64 = SCRATCH + 0x100, b8 = SCRATCH + 0x200, b84 = SCRATCH + 0x300, b89 = SCRATCH + 0x400;
    uint32_t b90 = SCRATCH + 0x340, b9c = SCRATCH + 0x380, ba0 = SCRATCH + 0x3c0;
    int flag;

    f471240();
    local_9 = (int8_t)(char)((MI32(0x0052cb70 + p * 4) << 1) / 5);
    f4a2500(M32(0x0219210c));
    f4a1e40(0, 0, 0, 0, 800, 600);
    f4a2430(M32(0x021e7134));
    f4a2550(3);
    f4a1f00(M32(0x0052c210 + p * 4), M32(0x0052c228 + p * 4), M32(0x00536218));
    f4a2550(1);
    f4a2430(M32(0x021e7130));
    f4a23b0(0xff000000u);
    local_78 = MI32(0x0052cb58 + p * 4);
    for (local_68 = 0; (int)local_68 < 9; local_68 = local_68 + 1) {
        local_74 = MI32(0x0052cb88 + p * 4);
        f4a1f00(local_74, local_78, M32(0x00535808 + 4u * (uint32_t)local_30[local_68]));
        local_74 = MI32(0x0052cbb8 + p * 4);
        f4a23b0(M32(0x0051a498 + (uint32_t)M8(0x0239ab50 + local_68 * 8 + sb) * 0x14));
        f4a1f00(local_74, local_78, 0x0239a6d0 + (uint32_t)(sb * 0x10) + local_68 * 0x80);
        local_78 = local_78 + local_9;
        f4b8b92(b64, 0x0052d758);
        f4a23b0(0xff000000u);
        f4a1f00(local_74, local_78, b64);
        iVar1 = f4a25d0(b64);
        local_74 = local_74 + iVar1;
        f4a23b0(M32(0x0051a498 + (uint32_t)M8(0x0239ab52 + local_68 * 8 + sb) * 0x14));
        f4d0315(b8, 0x00519104, 0x0239a6f0 + (uint32_t)(sb * 0x10) + local_68 * 0x80);
        local_6c = 0x18;
        for (;;) {
            f4cfe9f(b84, local_6c);
            uVar2 = f471250();
            iVar1 = f4a25d0(uVar2);
            flag = 0x78 < iVar1;
            f4d2e04();
            if (!flag) {
                break;
            }
            local_6c = local_6c - 1;
        }
        uVar2 = f4cfe9f(b89 + 1, local_6c);
        f4d2f3d(uVar2);
        f4d2e04();
        uVar2 = f471250();
        f4a1f00(local_74, local_78, uVar2);
        uVar2 = f471250();
        iVar1 = f4a25d0(uVar2);
        local_74 = local_74 + iVar1;
        uVar2 = f471250();
        local_40 = f4a25d0(uVar2);
        f4d0315(b8, 0x00519104, 0x0239a710 + (uint32_t)(sb * 0x10) + local_68 * 0x80);
        local_6c = 0x18;
        for (;;) {
            f4cfe9f(b90, local_6c);
            uVar2 = f471250();
            iVar1 = f4a25d0(uVar2);
            flag = 0x78 < iVar1;
            f4d2e04();
            if (!flag) {
                break;
            }
            local_6c = local_6c - 1;
        }
        uVar2 = f4cfe9f(b89 + 1, local_6c);
        f4d2f3d(uVar2);
        f4d2e04();
        uVar2 = f471250();
        iVar1 = f4a25d0(uVar2);
        if (4 < iVar1) {
            if (4 < local_40) {
                f4b8b92(b64, 0x0052d754);
                f4a23b0(0xff000000u);
                f4a1f00(local_74, local_78, b64);
                iVar1 = f4a25d0(b64);
                local_74 = local_74 + iVar1;
            }
            f4a23b0(M32(0x0051a498 + (uint32_t)M8(0x0239ab54 + local_68 * 8 + sb) * 0x14));
            uVar2 = f471250();
            f4a1f00(local_74, local_78, uVar2);
            uVar2 = f471250();
            iVar1 = f4a25d0(uVar2);
            local_74 = local_74 + iVar1;
            uVar2 = f471250();
            local_40 = f4a25d0(uVar2);
        }
        f4d0315(b8, 0x00519104, 0x0239a730 + (uint32_t)(sb * 0x10) + local_68 * 0x80);
        local_6c = 0x18;
        for (;;) {
            f4cfe9f(b9c, local_6c);
            uVar2 = f471250();
            iVar1 = f4a25d0(uVar2);
            flag = 0x78 < iVar1;
            f4d2e04();
            if (!flag) {
                break;
            }
            local_6c = local_6c - 1;
        }
        uVar2 = f4cfe9f(ba0, local_6c);
        f4d2f3d(uVar2);
        f4d2e04();
        uVar2 = f471250();
        iVar1 = f4a25d0(uVar2);
        if (4 < iVar1) {
            if (4 < local_40) {
                f4b8b92(b64, 0x0052d754);
                f4a23b0(0xff000000u);
                f4a1f00(local_74, local_78, b64);
                iVar1 = f4a25d0(b64);
                local_74 = local_74 + iVar1;
            }
            f4a23b0(M32(0x0051a498 + (uint32_t)M8(0x0239ab56 + local_68 * 8 + sb) * 0x14));
            uVar2 = f471250();
            f4a1f00(local_74, local_78, uVar2);
            uVar2 = f471250();
            iVar1 = f4a25d0(uVar2);
            local_74 = local_74 + iVar1;
        }
        f4b8b92(b64, 0x0052d750);
        f4a23b0(0xff000000u);
        f4a1f00(local_74, local_78, b64);
        local_78 = local_78 + (MI32(0x0052cb70 + p * 4) - local_9);
    }

    local_78 = MI32(0x0052cb58 + p * 4);
    local_74 = MI32(0x0052cba0 + p * 4);
    f4b8b92(b64, 0x005299a0, (uint32_t)M16(0x0239a6ac + sb * 2));
    f4a1f00(local_74, local_78, b64);
    local_78 = local_78 + MI32(0x0052cb70 + p * 4);
    f4b8b92(b64, 0x005299a0, (uint32_t)M16(0x0239a6b0 + sb * 2));
    f4a1f00(local_74, local_78, b64);
    local_78 = local_78 + MI32(0x0052cb70 + p * 4);
    f4b8b92(b64, 0x00529c18, (uint32_t)M16(0x0239a6b4 + sb * 2));
    f4a1f00(local_74, local_78, b64);
    local_78 = local_78 + MI32(0x0052cb70 + p * 4);
    f4b8b92(b64, 0x005299b8, (uint32_t)M16(0x0239a6b8 + sb * 2), M32(0x00535a00));
    f4a1f00(local_74, local_78, b64);
    local_78 = local_78 + MI32(0x0052cb70 + p * 4);
    f4b8b92(b64, 0x005299b8, (uint32_t)M16(0x0239a6bc + sb * 2), M32(0x00535a00));
    f4a1f00(local_74, local_78, b64);
    local_78 = local_78 + MI32(0x0052cb70 + p * 4);
    f4b8b92(b64, 0x005299b8, (uint32_t)M16(0x0239a6c0 + sb * 2), M32(0x00535a00));
    f4a1f00(local_74, local_78, b64);
    local_78 = local_78 + MI32(0x0052cb70 + p * 4);
    f4b8b92(b64, 0x005299b8, (uint32_t)M16(0x0239a6c4 + sb * 2), M32(0x00535a00));
    f4a1f00(local_74, local_78, b64);
    local_78 = local_78 + MI32(0x0052cb70 + p * 4);
    f4b8b92(b64, 0x005299b8, (uint32_t)M16(0x0239a6c8 + sb * 2), M32(0x00535998));
    f4a1f00(local_74, local_78, b64);
    local_78 = local_78 + MI32(0x0052cb70 + p * 4);
    local_68 = (uint32_t)M16(0x0239a6cc + sb * 2);
    local_34 = (int32_t)(local_68 / 0xe10);
    local_70 = (int32_t)((local_68 % 0xe10) / 0x3c);
    iStack_7c = (int32_t)(local_68 % 0xe10) + local_70 * -0x3c;
    f4b8b92(b64, 0x00529bdc, local_34, local_70, iStack_7c);
    f4a1f00(local_74, local_78, b64);
    f499c20();
    f4a2550(3);
    local_78 = MI32(0x0052cc00 + p * 4);
    for (local_68 = 0; (int)local_68 < 3; local_68 = local_68 + 2) {
        if ((int)local_68 / 2 == (int)M8(0x0239bd71)) {
            f4a23b0(0xfff5f5ffu);
        } else {
            f4a23b0(0xc8000000u);
        }
        local_3c = MI32(0x0052bbf8 + p * 4 + (uint32_t)(local_68 + 0xae) * 0x18) -
                   MI32(0x0052bbf8 + p * 4 + (uint32_t)(local_68 + 0xac) * 0x18);
        local_44 = MI32(0x0052cc90 + p * 4) - MI32(0x0052cc00 + p * 4);
        local_74 = local_3c / 2 + MI32(0x0052bbf8 + p * 4 + (uint32_t)(local_68 + 0xac) * 0x18);
        f4b8b92(b64, M32(0x00535f88 + (uint32_t)((int)local_68 / 2) * 4));
        f4a1f00(local_74, local_78, b64);
        if ((int)local_68 / 2 != (int)M8(0x0239bd71)) {
            f4a23b0(0x40000000u);
            f4a1f50(M32(0x0052bbf8 + p * 4 + (uint32_t)(local_68 + 0xac) * 0x18),
                    M32(0x0052cc00 + p * 4),
                    (uint32_t)((MI32(0x0052bbf8 + p * 4 + (uint32_t)(local_68 + 0xae) * 0x18) -
                                MI32(0x0052bbf8 + p * 4 + (uint32_t)(local_68 + 0xac) * 0x18)) - 1),
                    (uint32_t)local_44);
        }
        if (local_68 != 0) {
            f4a23b0(0xff9b9b9bu);
            f4a1eb0((float)(MI32(0x0052bbf8 + p * 4 + (uint32_t)(local_68 + 0xac) * 0x18) - 1),
                    (float)(MI32(0x0052cc00 + p * 4) - 2),
                    (float)(MI32(0x0052bbf8 + p * 4 + (uint32_t)(local_68 + 0xac) * 0x18) - 1),
                    (float)(MI32(0x0052cc90 + p * 4) + 1));
            f4a23b0(0xff4f4f4fu);
            f4a1eb0((float)MI32(0x0052bbf8 + p * 4 + (uint32_t)(local_68 + 0xac) * 0x18),
                    (float)(MI32(0x0052cc00 + p * 4) - 1),
                    (float)MI32(0x0052bbf8 + p * 4 + (uint32_t)(local_68 + 0xac) * 0x18),
                    (float)(MI32(0x0052cc90 + p * 4) + 2));
            f4a23b0(0xff000000u);
            f4a1eb0((float)(MI32(0x0052bbf8 + p * 4 + (uint32_t)(local_68 + 0xac) * 0x18) + 1),
                    (float)(MI32(0x0052cc00 + p * 4) - 1),
                    (float)(MI32(0x0052bbf8 + p * 4 + (uint32_t)(local_68 + 0xac) * 0x18) + 1),
                    (float)(MI32(0x0052cc90 + p * 4) + 1));
        }
        if (local_68 != 2) {
            f4a23b0(0xff9b9b9bu);
            f4a1eb0((float)(MI32(0x0052bbf8 + p * 4 + (uint32_t)(local_68 + 0xae) * 0x18) - 1),
                    (float)(MI32(0x0052cc00 + p * 4) - 2),
                    (float)(MI32(0x0052bbf8 + p * 4 + (uint32_t)(local_68 + 0xae) * 0x18) - 1),
                    (float)(MI32(0x0052cc90 + p * 4) + 1));
            f4a23b0(0xff4f4f4fu);
            f4a1eb0((float)MI32(0x0052bbf8 + p * 4 + (uint32_t)(local_68 + 0xae) * 0x18),
                    (float)(MI32(0x0052cc00 + p * 4) - 1),
                    (float)MI32(0x0052bbf8 + p * 4 + (uint32_t)(local_68 + 0xae) * 0x18),
                    (float)(MI32(0x0052cc90 + p * 4) + 2));
            f4a23b0(0xff000000u);
            f4a1eb0((float)(MI32(0x0052bbf8 + p * 4 + (uint32_t)(local_68 + 0xae) * 0x18) + 1),
                    (float)(MI32(0x0052cc00 + p * 4) - 1),
                    (float)(MI32(0x0052bbf8 + p * 4 + (uint32_t)(local_68 + 0xae) * 0x18) + 1),
                    (float)(MI32(0x0052cc90 + p * 4) + 1));
        }
    }
    f4d2e04();
}
