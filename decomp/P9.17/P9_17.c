/* P9.17: C reconstruction of Ballerburg.exe 0x492470-0x499270 (40 procedures), by hand from the Ghidra
   output (not committed) and the explanations in notes/P1.18g-explain-490000-49ffff.md.

   Conventions (docs/decompile-c.md):
   - Memory is the flat arena: the original address is the offset. M8/M16/M32/MI32/MF read the globals.
   - FLD(p, i) is an undefined4 * element i (Ghidra's p[i]), so FLD(p, 0xb) is the field at +0x2c.
   - DW(base, i) is an undefined4 array element of a global (base + 4 * i).
   - Procedures of other modules are called by their f<address> name and declared unprototyped below
     (their module's C does not exist yet). Library and import procedures are declared the same way.
   - Original bugs keep their code and carry an ORIGINAL BUG comment (docs/original-bugs.md).
   - Bodies that depend on a jump table of the EXE or on a float expression Ghidra did not recover stay
     TODO_BODY(): see notes/P9.17-*.md. */
#include <stdint.h>
#include <stdbool.h>
#include "arena.h"
#include "protos.h"

#define MS8(a)    (*(int8_t  *)(arena + (a)))
#define MI16(a)   (*(int16_t *)(arena + (a)))
#define DW(b, i)  M32((uint32_t)(b) + 4u * (uint32_t)(i))
#define FLD(p, i) M32((uint32_t)(p) + 4u * (uint32_t)(i))
#define CLS()     M32(0x2191e74u)          /* screen size class index (dword) */
#define CW(b)     M32((uint32_t)(b) + 4u * CLS())   /* per-size-class dword table */
#define PLAYER(p) ((uint32_t)(p) * 0x160cu)
/* Dword block of the statistics (0x2398720, element k) and the player order (byte table 0x534e94). */
#define PB(k)   M32(0x2398720u + 4u * (uint32_t)(k))
#define PIDX(a0) ((int32_t)MS8(0x534e94u + (uint32_t)(a0)))
/* Row record of the statistics columns: element 0x30 of the class table 0x52bbf8 (18 bytes per entry). */
#define BBX(k)  MI32(0x52bbf8u + 4u * CLS() + 0x18u * (uint32_t)(k))

/* Procedures of other modules and library code (unprototyped until their C exists). */
extern uint32_t f438f80();
extern uint32_t f42e000();
extern uint32_t f42e100();
extern uint32_t f42ea90();
extern uint32_t f42eaa0();
extern uint32_t f4392f0();
extern uint32_t f4554a0();
extern uint32_t f459cc0();
extern uint32_t f45a040();
extern uint32_t f45bac0();
extern uint32_t f45f060();
extern uint32_t f45f760();
extern uint32_t f45f840();
extern uint32_t f45f8a0();
extern uint32_t f460410();
extern uint32_t f460730();
extern uint32_t f461090();
extern uint32_t f461a20();
extern uint32_t f462750();
extern uint32_t f462840();
extern uint32_t f4630e0();
extern uint32_t f463330();
extern uint32_t f4639f0();
extern uint32_t f464030();
extern uint32_t f468670();
extern uint32_t f46d9e0();
extern uint32_t f471240();
extern uint32_t f471250();
extern uint32_t f471260();
extern uint32_t f471a70();
extern uint32_t f4723b0();
extern uint32_t f4723f0();
extern uint32_t f473090();
extern uint32_t f473140();
extern uint32_t f474560();
extern uint32_t f477d50();
extern uint32_t f4782e0();
extern uint32_t f481a00();
extern uint32_t f483460();
extern uint32_t f4861f0();
extern uint32_t f486fb0();
extern uint32_t f499af0();
extern uint32_t f499b40();
extern uint32_t f499bb0();
extern uint32_t f499c20();
extern uint32_t f49aeb0();
extern uint32_t f49dff0();
extern uint32_t f49e0d0();
extern uint32_t f4a02d0();
extern uint32_t f4a1e40();
extern void     f4a1eb0(float, float, float, float);
extern uint32_t f4a1f00();
extern uint32_t f4a1f50();
extern uint32_t f4a1fb0();
extern uint32_t f4a2100();
extern uint32_t f4a23b0();
extern uint32_t f4a2430();
extern uint32_t f4a2500();
extern uint32_t f4a2550();
extern uint32_t f4a25c0();
extern uint32_t f4a25d0();
extern uint32_t f4a7480();
extern uint32_t f4b8b92();
extern uint32_t f4d0315();
extern uint32_t f4d2e04();

/* 0x492470  FUN_00492470  drop_list_scroll_down: one step down, bounded by total minus visible. */
uint32_t f492470(int32_t param_1) {
    int32_t iVar1 = MI32(DW(0x2219728, MI32(param_1 + 0x2c)) + 0x24);
    if (MI32(iVar1 + 0x14) < MI32(iVar1 + 0x10) - MI32(iVar1 + 0x1c)) {
        MI32(iVar1 + 0x14) = MI32(iVar1 + 0x14) + 1;
        MI32(MI32(iVar1 + 0x20) + 0x14) =
            (MI32(iVar1 + 0x14) * MI32(iVar1 + 0x18)) /
                (MI32(iVar1 + 0x10) - MI32(iVar1 + 0x1c)) + MI32(iVar1 + 0x30);
    }
    return 0;
}

/* 0x4924e0  FUN_004924e0  drop_list_scroll_drag: moves the proportional top line of the open drop list.
   The float part (Ghidra: __ftol(a, b) of an expression it did not recover) is x87 code (disassembly
   0x4925b4..0x4925d1): fild A, fild B, fild C; fdivp (B / C); fdivp (A / (B / C)); call __ftol (0x4b8c44,
   truncation). A = (line top + DAT_02219b1c) - record +0x30, B = record +0x18, C = record +0x10 - record +0x1c.
   Computed in double: Windows keeps the x87 control word at 53-bit precision (assumed, not checked in the
   EXE). Only reached when C != 0 and B != 0. Not run against the emulator (callee 0x4b8c44 is a library
   procedure), so L1 only. */
uint32_t f4924e0(int32_t param_1) {
    uint32_t r = M32(0x22195f8u + 4u * FLD(param_1, 0xb));   /* iVar1: record of the open list */
    uint32_t q = FLD(r, 8);                                   /* record +0x20: the line record */
    int32_t local_c;
    if (MI32(r + 0x30) < MI32(q + 0x14) + MI32(0x2219b1cu)) {
        if (MI32(q + 0x14) + MI32(0x2219b1cu) < MI32(r + 0x30) + MI32(r + 0x18)) {
            if (MI32(r + 0x10) != MI32(r + 0x1c) && MI32(r + 0x18) != 0) {
                double a = (double)(MI32(q + 0x14) + MI32(0x2219b1cu) - MI32(r + 0x30));
                double b = (double)MI32(r + 0x18);
                double c = (double)(MI32(r + 0x10) - MI32(r + 0x1c));
                double v = a / (b / c);
                if (v >= 2147483648.0 || v < -2147483648.0) {
                    local_c = (int32_t)0x80000000u;    /* __ftol of an out-of-range value: indefinite integer */
                } else {
                    local_c = (int32_t)v;             /* truncation toward zero, as __ftol */
                }
                if (MI32(r + 0x10) < MI32(r + 0x1c)) {
                    local_c = 0;
                }
                if (local_c < 0) {
                    local_c = 0;
                } else if (MI32(r + 0x10) - MI32(r + 0x1c) < local_c) {
                    local_c = MI32(r + 0x10) - MI32(r + 0x1c);
                }
                M32(r + 0x14) = (uint32_t)local_c;
                M32(q + 0x14) = (uint32_t)(MI32(q + 0x14) + MI32(0x2219b1cu));
            }
        } else {
            M32(r + 0x14) = (uint32_t)(MI32(r + 0x10) - MI32(r + 0x1c));
            M32(q + 0x14) = (uint32_t)(MI32(r + 0x30) + MI32(r + 0x18));
        }
    } else {
        M32(r + 0x14) = 0;
        M32(q + 0x14) = FLD(r, 0xc);
    }
    return 0;
}

/* 0x492650  FUN_00492650  drop_box_row_choose: takes the clicked row of the open drop box. */
uint32_t f492650(int32_t param_1) {
    uint32_t box = M32(0x2219b3cu);
    int32_t iVar2;
    int8_t local_8;
    if (box == 0) {
        return 0;
    }
    iVar2 = MI32(param_1 + 0x2c) + MI32(MI32(box + 0x24) + 0x14);
    local_8 = (int8_t)iVar2;
    if (MI32(box + 4) == 0) {
        MS8(0x2378ca3u) = local_8;
    } else if (MI32(box + 4) == 1) {
        MS8(0x534e9cu) = (int8_t)(local_8 - 1);
    }
    MI32(box + 0x20) = iVar2;
    if (MI32(MI32(box + 0x24) + 0x10) <= MI32(box + 0x20)) {
        MI32(box + 0x20) = MI32(MI32(box + 0x24) + 0x10) - 1;
    }
    MI32(MI32(box + 0x24) + 0x2c) = MI32(box + 0x20);
    M32(M32(0x2219b40u) + 4) = 3;
    f468670(box);
    M32(box + 8) = 2;
    M32(0x2219b3cu) = 0;
    M32(0x2219b30u) = 0;
    return 1;
}

/* 0x492740  FUN_00492740  drop_box_row_hover: marks the row under the mouse in the open drop box. */
uint32_t f492740(int32_t param_1) {
    uint32_t box = M32(0x2219b3cu);
    if (box != 0) {
        uint32_t ctl = M32(box + 0x24);
        int32_t iVar1 = MI32(ctl + 0x2c);
        int32_t entry = MI32(param_1 + 0x2c) + MI32(ctl + 0x14);
        MI32(ctl + 0x2c) = entry;
        if (iVar1 != entry) {
            f4a7480(0x4e);
        }
        if (MI32(box + 4) == 1) {
            M32(0x22196f4u) = M32(0x22196f8u);
            M32(0x22196f8u) = (uint32_t)entry;
        }
    }
    return 0;
}

/* 0x4927d0  FUN_004927d0  settings_screen_open: builds the settings screen and its arrow buttons. */
void f4927d0(void) {
    /* Ghidra leaves the record pointer unset when the size class is not 0x280; it is taken as 0x51f700 here
       (not recovered for the other class). */
    uint32_t local_8 = 0x51f700u;
    uint32_t p;
    if (DW(0x51a644, M32(0x2191e70u)) == 0x280) {
        local_8 = 0x51f700u;
    }
    if (M32(0x51a640u) < 0x501) {
        if (M32(0x51a640u) == 0x500) {
            MS8(0x22196ecu) = 3;
        } else if (M32(0x51a640u) == 0x280) {
            MS8(0x22196ecu) = 0;
        } else if (M32(0x51a640u) == 800) {
            MS8(0x22196ecu) = 1;
        } else if (M32(0x51a640u) == 0x400) {
            MS8(0x22196ecu) = 2;
        }
    } else if (M32(0x51a640u) == 0x640) {
        MS8(0x22196ecu) = 4;
    } else if (M32(0x51a640u) == 0x800) {
        MS8(0x22196ecu) = 5;
    }
    MS8(0x22196edu) = (int8_t)(2 - MS8(0x518e34u));
    M8(0x22196eeu) = (uint8_t)((MI32(0x518e2cu) - 0x10) >> 4);
    M8(0x22196efu) = (uint8_t)((MI32(0x518e30u) - 0x10) >> 4);
    M8(0x22196f0u) = (uint8_t)(M8(0x239ab9bu) >> 4);
    M8(0x22196f1u) = (uint8_t)(M8(0x239ab9au) >> 4);
    M8(0x22196f2u) = (uint8_t)(M8(0x239ab9cu) >> 4);

    p = f499af0();
    M32(0x2219654u) = p;
    FLD(p, 0) = 0;
    FLD(p, 0xb) = 0x410;
    FLD(p, 4) = CW(0x52cee8u);
    FLD(p, 5) = CW(0x52cea0u);
    FLD(p, 6) = MI32(local_8 + 0xa98) - MI32(local_8 + 0xa90);
    FLD(p, 7) = MI32(local_8 + 0xa9c) - MI32(local_8 + 0xa94);
    FLD(p, 8) = DW(0x21920e8u, MI32(local_8 + 0xa8c));
    FLD(p, 9) = M32(local_8 + 0xa90);
    FLD(p, 0xa) = M32(local_8 + 0xa94);
    FLD(p, 0x12) = 0x48b340u;
    f499b40(p);

    p = f499af0();
    M32(0x2219648u) = p;
    FLD(p, 0) = 0;
    FLD(p, 0xb) = 0x411;
    FLD(p, 4) = CW(0x52cf00u);
    FLD(p, 5) = CW(0x52cea0u);
    FLD(p, 6) = MI32(local_8 + 0xac0) - MI32(local_8 + 0xab8);
    FLD(p, 7) = MI32(local_8 + 0xac4) - MI32(local_8 + 0xabc);
    FLD(p, 8) = DW(0x21920e8u, MI32(local_8 + 0xab4));
    FLD(p, 9) = M32(local_8 + 0xab8);
    FLD(p, 0xa) = M32(local_8 + 0xabc);
    FLD(p, 0x12) = 0x48b380u;
    f499b40(p);

    p = f499af0();
    M32(0x2219658u) = p;
    FLD(p, 0) = 0;
    FLD(p, 0xb) = 0x412;
    FLD(p, 4) = CW(0x52cee8u);
    FLD(p, 5) = CW(0x52ceb8u);
    FLD(p, 6) = MI32(local_8 + 0xa98) - MI32(local_8 + 0xa90);
    FLD(p, 7) = MI32(local_8 + 0xa9c) - MI32(local_8 + 0xa94);
    FLD(p, 8) = DW(0x21920e8u, MI32(local_8 + 0xa8c));
    FLD(p, 9) = M32(local_8 + 0xa90);
    FLD(p, 0xa) = M32(local_8 + 0xa94);
    FLD(p, 0x12) = 0x48b3d0u;
    f499b40(p);

    p = f499af0();
    M32(0x221964cu) = p;
    FLD(p, 0) = 0;
    FLD(p, 0xb) = 0x413;
    FLD(p, 4) = CW(0x52cf00u);
    FLD(p, 5) = CW(0x52ceb8u);
    FLD(p, 6) = MI32(local_8 + 0xac0) - MI32(local_8 + 0xab8);
    FLD(p, 7) = MI32(local_8 + 0xac4) - MI32(local_8 + 0xabc);
    FLD(p, 8) = DW(0x21920e8u, MI32(local_8 + 0xab4));
    FLD(p, 9) = M32(local_8 + 0xab8);
    FLD(p, 0xa) = M32(local_8 + 0xabc);
    FLD(p, 0x12) = 0x48b430u;
    f499b40(p);

    p = f499af0();
    M32(0x221965cu) = p;
    FLD(p, 0) = 0;
    FLD(p, 0xb) = 0x414;
    FLD(p, 4) = CW(0x52cee8u);
    FLD(p, 5) = CW(0x52ced0u);
    FLD(p, 6) = MI32(local_8 + 0xa98) - MI32(local_8 + 0xa90);
    FLD(p, 7) = MI32(local_8 + 0xa9c) - MI32(local_8 + 0xa94);
    FLD(p, 8) = DW(0x21920e8u, MI32(local_8 + 0xa8c));
    FLD(p, 9) = M32(local_8 + 0xa90);
    FLD(p, 0xa) = M32(local_8 + 0xa94);
    FLD(p, 0x12) = 0x48b4a0u;
    f499b40(p);

    p = f499af0();
    M32(0x2219650u) = p;
    FLD(p, 0) = 0;
    FLD(p, 0xb) = 0x415;
    FLD(p, 4) = CW(0x52cf00u);
    FLD(p, 5) = CW(0x52ced0u);
    FLD(p, 6) = MI32(local_8 + 0xac0) - MI32(local_8 + 0xab8);
    FLD(p, 7) = MI32(local_8 + 0xac4) - MI32(local_8 + 0xabc);
    FLD(p, 8) = DW(0x21920e8u, MI32(local_8 + 0xab4));
    FLD(p, 9) = M32(local_8 + 0xab8);
    FLD(p, 0xa) = M32(local_8 + 0xabc);
    FLD(p, 0x12) = 0x48b4e0u;
    f499b40(p);
}

/* 0x492e00  FUN_00492e00  settings_apply: turns the chosen rows into the game settings. */
void f492e00(void) {
    M32(0x51a640u) = DW(0x51a644u, MS8(0x22196ecu));
    M8(0x518e34u) = (uint8_t)(2 - MS8(0x22196edu));
    M32(0x518e2cu) = M8(0x22196eeu) * 0x10u + 0x10u;
    M32(0x518e30u) = M8(0x22196efu) * 0x10u + 0x10u;
    M8(0x239ab9bu) = (uint8_t)(M8(0x22196f0u) << 4);
    M8(0x239ab9au) = (uint8_t)(M8(0x22196f1u) << 4);
    M8(0x239ab9cu) = (uint8_t)(M8(0x22196f2u) << 4);
}

/* Scratch memory for stack buffers that are passed to callees by address (the arena model). Outside
   every range of the module's vectors (tracker/decomp/P9.17.json), so it does not change what is compared. */
#define SCR 0x2680000u

/* Make a control record of the flag-1 kind used by the screen builders (flag, id, x, y, w, h, handler). */
static uint32_t ctl_add(uint32_t flag, uint32_t id, uint32_t x, uint32_t y, uint32_t w, uint32_t h,
                        uint32_t handler) {
    uint32_t p = f499af0();
    M32(p) = flag;
    FLD(p, 0xb) = id;
    FLD(p, 4) = x;
    FLD(p, 5) = y;
    FLD(p, 6) = w;
    FLD(p, 7) = h;
    FLD(p, 0x12) = handler;
    f499b40(p);
    return p;
}

/* 0x492e90  FUN_00492e90  stats_screen_open: the six tab buttons and the end buttons of the match result. */
void f492e90(void) {
    uint32_t local_8 = 0x51f700u;       /* see f4927d0: size class other than 0x280 not recovered */
    uint32_t local_10;
    uint8_t bVar2;
    M16(0x2219700u) = 0;
    f499bb0();

    ctl_add(1, 2000, CW(0x52bfa0u), CW(0x52c030u),
            (int32_t)CW(0x52bfb8u) - (int32_t)CW(0x52bfa0u) - 2, CW(0x52c060u), 0x497830u);
    ctl_add(1, 0x7d1, CW(0x52bfb8u), CW(0x52c030u),
            (int32_t)CW(0x52bfd0u) - (int32_t)CW(0x52bfb8u) - 2, CW(0x52c060u), 0x497840u);
    ctl_add(1, 0x7d2, CW(0x52bfd0u), CW(0x52c030u),
            (int32_t)CW(0x52bfe8u) - (int32_t)CW(0x52bfd0u) - 2, CW(0x52c060u), 0x497850u);
    ctl_add(1, 0x7d3, CW(0x52bfe8u), CW(0x52c030u),
            (int32_t)CW(0x52c000u) - (int32_t)CW(0x52bfe8u) - 2, CW(0x52c060u), 0x497860u);
    ctl_add(1, 0x7d4, CW(0x52c000u), CW(0x52c030u),
            (int32_t)CW(0x52c018u) - (int32_t)CW(0x52c000u) - 2, CW(0x52c060u), 0x497870u);
    ctl_add(1, 0x7d5, CW(0x52c018u), CW(0x52c030u), CW(0x52c048u), CW(0x52c060u), 0x497880u);

    {
        uint32_t p = f499af0();
        M32(p) = 0;
        FLD(p, 0xb) = 0xef;
        FLD(p, 4) = CW(0x52bf10u);
        FLD(p, 5) = CW(0x52bef8u);
        FLD(p, 6) = MI32(local_8 + 0x8e0) - MI32(local_8 + 0x8d8);
        FLD(p, 7) = MI32(local_8 + 0x8e4) - MI32(local_8 + 0x8dc);
        FLD(p, 8) = M32(0x21920f8u);
        FLD(p, 9) = M32(local_8 + 0x8d8);
        FLD(p, 0xa) = M32(local_8 + 0x8dc);
        FLD(p, 0xf) = 0x497500u;
        FLD(p, 0x12) = 0x4986d0u;
        f499b40(p);
    }
    if (MS8(0x2378c75u) < 5) {
        uint32_t p = f499af0();
        M32(p) = 0;
        FLD(p, 0xb) = 0x114;
        FLD(p, 4) = CW(0x52bf28u);
        FLD(p, 5) = CW(0x52bef8u);
        FLD(p, 6) = MI32(local_8 + 0x8e0) - MI32(local_8 + 0x8d8);
        FLD(p, 7) = MI32(local_8 + 0x8e4) - MI32(local_8 + 0x8dc);
        FLD(p, 8) = M32(0x21920f8u);
        FLD(p, 9) = M32(local_8 + 0x8d8);
        FLD(p, 0xa) = M32(local_8 + 0x8dc);
        FLD(p, 0xf) = 0x497500u;
        FLD(p, 0x12) = 0x498760u;
        f499b40(p);
    }
    bVar2 = (uint8_t)(M8(0x2378c76u) - 9 + MS8(0x2378c75u) * 8);
    local_10 = (M32(0x2399e14u + 4u * M8(0x2399d40u)) & (1u << (bVar2 & 0x1f))) >> (bVar2 & 0x1f);
    if (local_10 == 0) {
        local_10 = (uint32_t)(int32_t)MS8(0x2380a1du + PLAYER(M8(0x2378c6cu)));
    }
    if ((((local_10 == 1) && (M8(0x2378c76u) < 8)) && (0 < MS8(0x2378c75u)) && (MS8(0x2378c75u) < 5)) ||
        (MS8(0x2378c75u) == 6)) {
        uint32_t p = f499af0();
        M32(p) = 0;
        FLD(p, 0xb) = 0x115;
        FLD(p, 4) = CW(0x52bf40u);
        FLD(p, 5) = CW(0x52bef8u);
        FLD(p, 6) = MI32(local_8 + 0x8e0) - MI32(local_8 + 0x8d8);
        FLD(p, 7) = MI32(local_8 + 0x8e4) - MI32(local_8 + 0x8dc);
        FLD(p, 8) = M32(0x21920f8u);
        FLD(p, 9) = M32(local_8 + 0x8d8);
        FLD(p, 0xa) = M32(local_8 + 0x8dc);
        FLD(p, 0xf) = 0x497500u;
        FLD(p, 0x12) = 0x4987a0u;
        f499b40(p);
    }
}

/* 0x497830..0x497880  selection_set_0..5: store the selection index. */
uint32_t f497830(void) { M16(0x2219700u) = 0; return 0; }
uint32_t f497840(void) { M16(0x2219700u) = 1; return 0; }
uint32_t f497850(void) { M16(0x2219700u) = 2; return 0; }
uint32_t f497860(void) { M16(0x2219700u) = 3; return 0; }
uint32_t f497870(void) { M16(0x2219700u) = 4; return 0; }
uint32_t f497880(void) { M16(0x2219700u) = 5; return 0; }

/* 0x497890  FUN_00497890  profile_new_screen_open: the new profile dialog. */
void f497890(void) {
    uint32_t local_8 = 0x51f700u;
    int32_t local_10 = 0;
    uint32_t local_c, uVar1;
    int32_t local_18, local_1c, iVar2;
    f471240();
    MS8(0x22196ecu) = 0;
    MS8(0x22196edu) = 1;
    M8(0x22196dcu) = 0;
    MS8(0x22196d8u) = 0;
    if (M32(0x2192108u) != 0) {
        f4a1fb0(M32(0x2192108u));
    }
    f4d0315(SCR + 0x200, 0x529404u, M32(0x518e30u));
    if (M32(0x518e30u) == 0x20) {
        uVar1 = f471250(0x01010003u);
        M32(0x2192108u) = f4a2100(uVar1);
    } else {
        uVar1 = f471250(0x01000003u);
        M32(0x2192108u) = f4a2100(uVar1);
    }
    local_c = f499af0();
    M32(local_c) = 0;
    FLD(local_c, 0xb) = 5000;
    FLD(local_c, 4) = CW(0x52d038u);
    FLD(local_c, 5) = CW(0x52cf30u) + CW(0x52d020u);
    FLD(local_c, 6) = MI32(local_8 + 0xa98) - MI32(local_8 + 0xa90);
    FLD(local_c, 7) = MI32(local_8 + 0xa9c) - MI32(local_8 + 0xa94);
    FLD(local_c, 8) = DW(0x21920e8u, MI32(local_8 + 0xa8c));
    FLD(local_c, 9) = M32(local_8 + 0xa90);
    FLD(local_c, 0xa) = M32(local_8 + 0xa94);
    FLD(local_c, 0x12) = 0x4984e0u;
    f499b40(local_c);

    local_c = f499af0();
    M32(local_c) = 0;
    FLD(local_c, 0xb) = 0x1389;
    FLD(local_c, 4) = CW(0x52d050u);
    FLD(local_c, 5) = CW(0x52cf30u) + CW(0x52d020u);
    FLD(local_c, 6) = MI32(local_8 + 0xac0) - MI32(local_8 + 0xab8);
    FLD(local_c, 7) = MI32(local_8 + 0xac4) - MI32(local_8 + 0xabc);
    FLD(local_c, 8) = DW(0x21920e8u, MI32(local_8 + 0xab4));
    FLD(local_c, 9) = M32(local_8 + 0xab8);
    FLD(local_c, 0xa) = M32(local_8 + 0xabc);
    FLD(local_c, 0x12) = 0x498510u;
    f499b40(local_c);

    for (local_1c = 0; local_1c < 10; local_1c = local_1c + 1) {
        if (M8(0x2399dfcu + local_1c) == 0xff) {
            local_10 = local_10 + 1;
        }
    }
    if (local_10 == 10) {
        local_18 = (MI32(0x51a634u) - (MI32(local_8 + 0x930) - MI32(local_8 + 0x928))) / 2;
    } else {
        local_c = f499af0();
        M32(local_c) = 0;
        FLD(local_c, 0xb) = 0x116;
        FLD(local_c, 4) = CW(0x52cfd8u);
        FLD(local_c, 5) = CW(0x52cf90u);
        FLD(local_c, 6) = MI32(local_8 + 0x930) - MI32(local_8 + 0x928);
        FLD(local_c, 7) = MI32(local_8 + 0x934) - MI32(local_8 + 0x92c);
        FLD(local_c, 8) = M32(0x2192108u);
        FLD(local_c, 9) = M32(local_8 + 0x928);
        FLD(local_c, 0xa) = M32(local_8 + 0x92c);
        FLD(local_c, 0x11) = 0;
        FLD(local_c, 0xf) = 0x498610u;
        FLD(local_c, 0x12) = 0x4985e0u;
        FLD(local_c, 0x10) = 0;
        f499b40(local_c);
        local_18 = MI32(CW(0x52cf78u));
    }
    local_c = f499af0();
    M32(local_c) = 0;
    FLD(local_c, 0xb) = 0x17e;
    FLD(local_c, 4) = (uint32_t)local_18;
    FLD(local_c, 5) = CW(0x52cf90u);
    FLD(local_c, 6) = MI32(local_8 + 0x930) - MI32(local_8 + 0x928);
    FLD(local_c, 7) = MI32(local_8 + 0x934) - MI32(local_8 + 0x92c);
    FLD(local_c, 8) = M32(0x2192108u);
    FLD(local_c, 9) = M32(local_8 + 0x928);
    FLD(local_c, 0xa) = M32(local_8 + 0x92c);
    FLD(local_c, 0x11) = 0;
    FLD(local_c, 0xf) = 0x498610u;
    FLD(local_c, 0x12) = 0x498540u;
    FLD(local_c, 0x10) = 0;
    f499b40(local_c);
    M32(0x2219670u) = local_c;
    f42e100();
    f4d2e04();
}

/* 0x497cf0  FUN_00497cf0  profile_new_screen_update: draws the new profile screen and types the name. */
void f497cf0(void) {
    uint32_t local_c = 0x51f700u;
    uint32_t uVar1;
    int32_t iVar2;
    int32_t local_14;
    int8_t local_5;
    f471240();
    f4a2500(M32(0x21920e8u));
    f4a1e40(M32(local_c + 0x5f4), M32(local_c + 0x5f8), 0, 0,
            MI32(local_c + 0x5fc) - MI32(local_c + 0x5f4), MI32(local_c + 0x600) - MI32(local_c + 0x5f8));
    f4a2500(M32(0x21920ecu));
    f4a1e40(M32(local_c + 0x658), M32(local_c + 0x65c), CW(0x52bd18u), CW(0x52bd30u),
            MI32(local_c + 0x660) - MI32(local_c + 0x658), MI32(local_c + 0x664) - MI32(local_c + 0x65c));
    f4a23b0(0x82000000u);
    f4a1f50(0, 0, 800, 600);
    f4a23b0(0xffffffffu);
    f459cc0(CW(0x52cf18u), CW(0x52cf30u), CW(0x52cf48u), CW(0x52cf60u));
    f45a040(CW(0x52cf18u) + CW(0x52cfa8u), CW(0x52cf30u) + CW(0x52cfc0u),
            CW(0x52cf48u) + (uint32_t)((int32_t)CW(0x52cfa8u) * -2),
            CW(0x52cf60u) + (uint32_t)((int32_t)CW(0x52cfa8u) * -2));
    f4a23b0(0x82000000u);
    f4a1f50(CW(0x52cf18u) + 4 + CW(0x52cfa8u), CW(0x52cf30u) + 4 + CW(0x52cfc0u),
            CW(0x52cf48u) + (uint32_t)((int32_t)CW(0x52cfa8u) * -2) - 8,
            CW(0x52cf60u) + (uint32_t)((int32_t)CW(0x52cfa8u) * -2) - 8);
    f4a23b0(0xffffffffu);
    f4a2500(DW(0x21920e8u, MI32(local_c + 0xaa0)));
    f4a25c0(M32(local_c + 0xaa4), M32(local_c + 0xaa8),
            (MI32(local_c + 0xa9c) - MI32(local_c + 0xa94)) / 2 + CW(0x52d038u),
            CW(0x52cf30u) + CW(0x52d020u), 2,
            MI32(local_c + 0xab0) - MI32(local_c + 0xaa8),
            CW(0x52d050u) - CW(0x52d038u),
            MI32(local_c + 0xab0) - MI32(local_c + 0xaa8));
    f499c20();
    f4a2550(3);
    f4a2430(M32(0x21e7130u));
    f4a1f00(MI32(0x51a634u) / 2, CW(0x52cf30u) + CW(0x52cff0u), M32(0x535ff8u));
    f4a1f00(MI32(0x51a634u) / 2, CW(0x52cf30u) + CW(0x52d008u), M32(0x535ffcu));
    f4a1e40(M32(local_c + 0xc34), M32(local_c + 0xc38),
            (MI32(0x51a634u) - (int32_t)CW(0x52d080u)) / 2 - 0x10,
            CW(0x52cf30u) + CW(0x52d098u),
            MI32(local_c + 0xc3c) - MI32(local_c + 0xc34),
            MI32(local_c + 0xc40) - MI32(local_c + 0xc38));
    f4a25c0(M32(local_c + 0xc48), M32(local_c + 0xc4c),
            (MI32(0x51a634u) - (int32_t)CW(0x52d080u)) / 2,
            CW(0x52cf30u) + CW(0x52d098u), 3,
            MI32(local_c + 0xc54) - MI32(local_c + 0xc4c),
            CW(0x52d080u),
            MI32(local_c + 0xc54) - MI32(local_c + 0xc4c));
    f4a1e40(M32(local_c + 0xc5c), M32(local_c + 0xc60),
            (MI32(0x51a634u) + (int32_t)CW(0x52d080u)) / 2,
            CW(0x52cf30u) + CW(0x52d098u),
            MI32(local_c + 0xc64) - MI32(local_c + 0xc5c),
            MI32(local_c + 0xc68) - MI32(local_c + 0xc60));
    if (MS8(0x22196ecu) != MS8(0x22196edu)) {
        if (M32(0x219210cu) != 0) {
            f4a1fb0(M32(0x219210cu));
        }
        f4d0315(SCR + 0x300, 0x528c10u, (uint32_t)(MS8(0x22196ecu) + 1));
        if (M32(0x518e30u) == 0x20) {
            uVar1 = f471250(0x01010003u);
            M32(0x219210cu) = f4a2100(uVar1);
        } else {
            uVar1 = f471250(0x01000003u);
            M32(0x219210cu) = f4a2100(uVar1);
        }
        MS8(0x22196edu) = MS8(0x22196ecu);
    }
    f4a2500(M32(0x219210cu));
    f4a1e40(0, 0, (uint32_t)(MI32(0x51a634u) / 2 - 0x20),
            CW(0x52cf30u) + CW(0x52d068u), 0x40, 0x40);
    do {
        for (;;) {
            for (;;) {
                local_5 = (int8_t)f42e000();
                if (local_5 == 0) {
                    goto LAB_0049840d;
                }
                if (local_5 != 8) {
                    break;
                }
                if (0 < MS8(0x22196d8u)) {
                    MS8(0x22196d8u) = (int8_t)(MS8(0x22196d8u) - 1);
                    M8(0x22196dcu + (uint32_t)MS8(0x22196d8u)) = 0;
                }
            }
            if (local_5 == 0x0d) {
                break;
            }
            if (MS8(0x22196d8u) < 0x0f) {
                M8(0x22196dcu + (uint32_t)MS8(0x22196d8u)) = (uint8_t)local_5;
                MS8(0x22196d8u) = (int8_t)(MS8(0x22196d8u) + 1);
                M8(0x22196dcu + (uint32_t)MS8(0x22196d8u)) = 0;
            }
        }
        iVar2 = (int32_t)f486fb0(0x22196dcu);
    } while (iVar2 == 0);
    local_14 = 0;
    if (M8(0x22196dcu) != 0) {
        /* ORIGINAL BUG (docs/original-bugs.md, 0x497cf0): as in 0x498540 the slot search ends at 10 with all
       slots taken and overwrites the built in Player profile. */
    for (; (M8(0x2399dfcu + (uint32_t)local_14) != 0xff && local_14 < 10); local_14 = local_14 + 1) {
        }
        M8(0x2399d40u) = (uint8_t)local_14;
        M8(0x2399dfcu + (uint32_t)local_14) = M8(0x22196ecu);
        f473140(0x22196dcu, 0x2399d41u + (uint32_t)local_14 * 0x10u);
        f499bb0();
        M8(0x239b377u) = 9;
        f481a00(1);
        f483460(1);
    }
LAB_0049840d:
    iVar2 = (int32_t)f486fb0(0x22196dcu);
    if (iVar2 == 0) {
        FLD(M32(0x2219670u), 1) = 3;
    } else if (MI32(M32(0x2219670u) + 4) == 3) {
        FLD(M32(0x2219670u), 1) = 0;
    }
    f4a1f00(MI32(0x51a634u) / 2, CW(0x52cf30u) + CW(0x52d098u), 0x22196dcu);
    f4a2550(1);
    iVar2 = (int32_t)f4a25d0(0x22196dcu, CW(0x52cf30u) + CW(0x52d098u), 0x529cb0u);
    f4a1f00((iVar2 + MI32(0x51a634u)) / 2);
    f4d2e04();
}

/* 0x4984e0  FUN_004984e0  avatar_previous: picture number down, wraps from 0 to 15. */
uint32_t f4984e0(void) {
    MS8(0x22196ecu) = (int8_t)(MS8(0x22196ecu) - 1);
    if (MS8(0x22196ecu) < 0) {
        MS8(0x22196ecu) = 0x0f;
    }
    return 0;
}

/* 0x498510  FUN_00498510  avatar_next: picture number up, wraps from 15 to 0. */
uint32_t f498510(void) {
    MS8(0x22196ecu) = (int8_t)(MS8(0x22196ecu) + 1);
    if (0x0f < MS8(0x22196ecu)) {
        MS8(0x22196ecu) = 0;
    }
    return 0;
}

/* 0x498540  FUN_00498540  profile_create_finish: stores the new profile in the first free slot. */
uint32_t f498540(void) {
    int32_t local_8 = 0;
    if (M8(0x22196dcu) == 0) {
        return 0;
    }
    /* ORIGINAL BUG (docs/original-bugs.md): with all ten slots taken the search ends at 10, the slot of the
       built in Player profile, and this overwrites it. The menu opens this screen only with a free slot. */
    for (; (M8(0x2399dfcu + (uint32_t)local_8) != 0xff && local_8 < 10); local_8 = local_8 + 1) {
    }
    M8(0x2399d40u) = (uint8_t)local_8;
    M8(0x2399dfcu + (uint32_t)local_8) = M8(0x22196ecu);
    f473140(0x22196dcu, 0x2399d41u + (uint32_t)local_8 * 0x10u);
    f499bb0();
    M8(0x239b377u) = 9;
    f481a00(1);
    f483460(1);
    return 1;
}

/* 0x4985e0  FUN_004985e0  dialog_close_to_menu. */
uint32_t f4985e0(void) {
    f499bb0();
    M8(0x239b377u) = 9;
    f481a00(1);
    f483460(1);
    return 1;
}

/* 0x4986d0  FUN_004986d0  match_end_to_scenario: leaves a finished match for the scenario menu page. */
uint32_t f4986d0(void) {
    if (M8(0x2378c7cu) == 1) {
        f49e0d0();
    }
    if (MS8(0x2378c75u) == 1) {
        M8(0x23a383fu) = 7;
    } else if (MS8(0x2378c75u) == 2) {
        M8(0x23a383fu) = 0x11;
    } else if (MS8(0x2378c75u) == 3) {
        M8(0x23a383fu) = 0x12;
    } else if (MS8(0x2378c75u) == 4) {
        M8(0x23a383fu) = 0x16;
    }
    M8(0x534e99u) = 1;
    M8(0x2378c76u) = 0;
    M8(0x2378c77u) = 0;
    M8(0x534e84u) = 1;
    return 1;
}

/* 0x498760  FUN_00498760  match_restart. */
uint32_t f498760(void) {
    M8(0x534e84u) = 1;
    M8(0x2378c77u) = 0;
    if (M8(0x23a383fu) != 0xff) {
        f498c70();
    }
    f498cc0(2);
    return 1;
}

/* 0x4987a0  FUN_004987a0  match_continue: goes on to the next level after a won one. */
uint32_t f4987a0(void) {
    uint8_t bVar1;
    uint32_t local_c;
    if (MS8(0x2378c75u) == 5) {
        M8(0x534e99u) = 1;
        M8(0x2378c76u) = 0;
        M8(0x2378c77u) = 0;
    }
    bVar1 = (uint8_t)(M8(0x2378c76u) - 9 + MS8(0x2378c75u) * 8);
    local_c = (M32(0x2399e14u + 4u * M8(0x2399d40u)) & (1u << (bVar1 & 0x1f))) >> (bVar1 & 0x1f);
    if (local_c == 0) {
        local_c = (uint32_t)(int32_t)MS8(0x2380a1du + PLAYER(M8(0x2378c6cu)));
    }
    if ((((local_c == 1) && (M8(0x2378c76u) < 8)) && (0 < MS8(0x2378c75u)) && (MS8(0x2378c75u) < 5)) ||
        (MS8(0x2378c75u) == 6)) {
        M8(0x2378c77u) = 0;
        M8(0x2378c76u) = (uint8_t)(M8(0x2378c76u) + 1);
        if (M8(0x23a383fu) != 0xff) {
            f498c70();
        }
        f498cc0(2);
    }
    M8(0x534e84u) = 1;
    return 1;
}

/* 0x498890  FUN_00498890  list_scroll_back: scrolls the six line list back by one. */
uint32_t f498890(void) {
    int32_t i;
    if (MI32(0x2219708u) < 1 || (double)MF(0x2219714u) < 0.2) {
        return 1;
    }
    MI32(0x2219708u) = MI32(0x2219708u) - 1;
    for (i = 0; i < 6; i = i + 1) {
        FLD(M32(0x2219680u + 4u * (uint32_t)i), 0x10) = DW(0x52d278u, i + MI32(0x2219708u));
        FLD(M32(0x2219680u + 4u * (uint32_t)i), 0x12) = DW(0x52d2d0u, i + MI32(0x2219708u));
    }
    MF(0x2219714u) = 0.0f;
    return 0;
}

/* 0x498930  FUN_00498930  list_scroll_on: scrolls the six line list on by one. */
uint32_t f498930(void) {
    int32_t i;
    if (((int32_t)M8(0x23a383au) - 6 <= MI32(0x2219708u)) || (double)MF(0x2219714u) < 0.2) {
        return 1;
    }
    MI32(0x2219708u) = MI32(0x2219708u) + 1;
    for (i = 0; i < 6; i = i + 1) {
        FLD(M32(0x2219680u + 4u * (uint32_t)i), 0x10) = DW(0x52d278u, i + MI32(0x2219708u));
        FLD(M32(0x2219680u + 4u * (uint32_t)i), 0x12) = DW(0x52d2d0u, i + MI32(0x2219708u));
    }
    MF(0x2219714u) = 0.0f;
    return 0;
}

/* Cell of the highlight grid: page * per-page count + place, as a byte (the grid is 8 bits wide). */
static uint8_t grid_entry(int32_t page, int32_t place) {
    return (uint8_t)(page * (int32_t)(int8_t)M8(0x52bbecu) + place);
}

/* 0x4989e0  FUN_004989e0  grid_page_previous: highlight one page back. */
void f4989e0(void) {
    int8_t cVar1;
    MS8(0x2219734u) = (int8_t)(MS8(0x2219734u) - 1);
    if (MS8(0x2219734u) < 0) {
        MS8(0x2219734u) = (int8_t)(M8(0x52bbf0u) - 1);
        cVar1 = MS8(0x2219734u);
        while (M8(0x239bd71u) = grid_entry(cVar1, MS8(0x2219730u)),
               MI16(0x52bbb8u) <= (int16_t)(uint16_t)M8(0x239bd71u)) {
            MS8(0x2219734u) = (int8_t)(MS8(0x2219734u) - 1);
            cVar1 = MS8(0x2219734u);
        }
    }
    M8(0x239bd71u) = grid_entry(MS8(0x2219734u), MS8(0x2219730u));
}

/* 0x498a80  FUN_00498a80  grid_page_next: highlight one page on. */
void f498a80(void) {
    MS8(0x2219734u) = (int8_t)(MS8(0x2219734u) + 1);
    if ((int32_t)M8(0x52bbf0u) <= (int32_t)MS8(0x2219734u)) {
        MS8(0x2219734u) = 0;
    }
    M8(0x239bd71u) = grid_entry(MS8(0x2219734u), M8(0x2219730u));
    if (MI16(0x52bbb8u) <= (int16_t)(uint16_t)M8(0x239bd71u)) {
        MS8(0x2219734u) = 0;
        M8(0x239bd71u) = M8(0x2219730u);
    }
}

/* 0x498b00  FUN_00498b00  grid_line_previous: highlight up in its page. */
void f498b00(void) {
    int8_t cVar1, cVar2;
    MS8(0x2219730u) = (int8_t)(MS8(0x2219730u) - 1);
    cVar1 = MS8(0x2219734u);
    cVar2 = (int8_t)M8(0x52bbecu);
    if (MS8(0x2219730u) < 0) {
        MS8(0x2219730u) = (int8_t)(cVar2 - 1);
        M8(0x239bd71u) = (uint8_t)(cVar1 * cVar2 + MS8(0x2219730u));
        while (MI16(0x52bbb8u) <= (int16_t)(uint16_t)M8(0x239bd71u)) {
            MS8(0x2219730u) = (int8_t)(MS8(0x2219730u) - 1);
            M8(0x239bd71u) = (uint8_t)(cVar1 * cVar2 + MS8(0x2219730u));
        }
    }
    M8(0x239bd71u) = (uint8_t)(cVar1 * cVar2 + MS8(0x2219730u));
}

/* 0x498ba0  FUN_00498ba0  grid_line_next: highlight down in its page. */
void f498ba0(void) {
    MS8(0x2219730u) = (int8_t)(MS8(0x2219730u) + 1);
    if ((int32_t)M8(0x52bbecu) <= (int32_t)MS8(0x2219730u)) {
        MS8(0x2219730u) = 0;
    }
    M8(0x239bd71u) = grid_entry(MS8(0x2219734u), MS8(0x2219730u));
    if (MI16(0x52bbb8u) <= (int16_t)(uint16_t)M8(0x239bd71u)) {
        MS8(0x2219730u) = 0;
        M8(0x239bd71u) = (uint8_t)(MS8(0x2219734u) * (int8_t)M8(0x52bbecu));
    }
}

/* 0x498c20  FUN_00498c20  menu_toggle_key. */
void f498c20(void) {
    f481a00(0);
}

/* 0x498c30  FUN_00498c30  menu_use_key. */
void f498c30(void) {
    M32(0x2219720u) = 0;
    f481a00(2);
}

/* 0x498c50  FUN_00498c50  menu_back_key. */
void f498c50(void) {
    M32(0x2219720u) = 1;
    f481a00(1);
}

/* 0x498c70  FUN_00498c70  menu_close. */
void f498c70(void) {
    M32(0x2219720u) = 0xffff;
    f481a00(0);
}

/* 0x498c90  FUN_00498c90  screen_2_on_key: key code 0xd8 opens screen 2. */
void f498c90(int32_t param_1) {
    if (param_1 == 0xd8) {
        f498cc0(2);
    }
}

/* 0x498cc0  FUN_00498cc0  screen_change: releases the old screen and builds the new one.
   Ghidra switches on the old screen (first switch) and on the new one (second switch). */
void f498cc0(uint32_t param_1) {
    uint32_t n;
    int32_t iVar1;
    M8(0x2378caau) = 0;
    M32(0x21e7150u) = 0xbf800000u;
    M32(0x51a9bcu) = 0xbf800000u;
    f499bb0();
    if (param_1 == 2 && M8(0x2378ca2u) == 0 && (MS8(0x2378c75u) == 7 || MS8(0x2378c75u) == 8)) {
        param_1 = 4;
    }
    switch (M8(0x239b377u)) {
    case 0x03:
        f42ea90();
        f464030();
        break;
    case 0x0c:
        M32(0x2191e88u) = 0;
        f471a70();
        break;
    case 0x0e:
        f4723f0();
        break;
    case 0x12:
        f4392f0();
        M32(0x52bbbcu) = 0x3f000000u;
        MF(0x221970cu) = 0.0f;
        M32(0x52bbc0u) = 0x43160000u;
        M32(0x52bbc4u) = 0x3f4ccccdu;
        MF(0x2219710u) = 0.0f;
        M32(0x52bbc8u) = 0x44160000u;
        n = (uint32_t)M8(0x2378c6cu) * 0xb06u;
        iVar1 = f4a02d0((MI16(0x237f47cu + n) + MI16(0x237f47eu + n)) >> 1,
                        -((MI16(0x237f480u + n) + MI16(0x237f482u + n)) >> 1));
        MF(0x221970cu) = ((float)iVar1 / 4096.0f + (float)iVar1 / 4096.0f) * 3.1415927f + 1.5707964f;
        MF(0x2219710u) = MF(0x221970cu);
        break;
    default:
        break;
    }
    if (M8(0x239b377u) == 2 || M8(0x239b377u) == 6 || M8(0x239b377u) == 4) {
        M8(0x239b376u) = M8(0x239b377u);
    }
    M8(0x239b377u) = (uint8_t)param_1;
    switch (param_1 & 0xff) {
    case 0:
        break;
    case 1:
        f45f060();
        f463330();
        f45f760();
        f462840();
        if (MS8(0x2378c75u) == 6) {
            f462750();
        }
        break;
    case 2:
        if (M8(0x239b376u) != 2) {
            f4392f0();
        }
        f45f060();
        f4630e0();
        f462840();
        if (MS8(0x2378c75u) == 6) {
            f462750();
        }
        break;
    case 3:
        if (M8(0x239b376u) != 3) {
            f4392f0();
        }
        f42eaa0();
        f45f840();
        f4639f0();
        break;
    case 4:
        f4392f0();
        f4630e0();
        if (MI32(0x23a3838u) == -1) {
            f4861f0();
        }
        f45f8a0();
        f462840();
        if (MS8(0x2378c75u) == 6) {
            f462750();
        }
        break;
    case 6:
        if ((int32_t)M8(0x2378c6cu) * 0x160c == -0x237f4b6) {
            f498cc0(2);
        } else {
            if (M8(0x239b376u) != 6) {
                f4392f0();
            }
            f4630e0();
            if (MI32(0x23a3838u) == -1) {
                f4861f0();
            }
            f460730();
            f462840();
            if (MS8(0x2378c75u) == 6) {
                f462750();
            }
        }
        break;
    case 7:
        f461090();
        f4630e0();
        f45f760();
        f462840();
        if (MS8(0x2378c75u) == 6) {
            f462750();
        }
        break;
    case 8:
        f4782e0();
        break;
    case 9:
        M8(0x23a3840u) = (uint8_t)param_1;
        break;
    case 10:
        f4392f0();
        f4630e0();
        f460410();
        f45f760();
        f462840();
        if (MS8(0x2378c75u) == 6) {
            f462750();
        }
        break;
    case 11:
        f45bac0();
        break;
    case 12:
        iVar1 = (int32_t)f49aeb0();
        M32(0x2191e80u) = (uint32_t)(iVar1 == 0);
        f49dff0();
        f471260();
        break;
    case 13:
        f46d9e0();
        break;
    case 14:
        f4723b0();
        break;
    case 15:
        f473090();
        break;
    case 16:
        M32(0x2191ee0u) = M8(0x2378c6cu);
        f477d50();
        break;
    case 17:
        f45f060();
        f4630e0();
        f45f760();
        f462840();
        if (MS8(0x2378c75u) == 6) {
            f462750();
        }
        break;
    case 18:
        f4554a0();
        break;
    case 19:
        f497890();
        break;
    case 20:
        f474560();
        break;
    case 21:
        f461a20();
        f4630e0();
        f45f760();
        f462840();
        break;
    default:
        break;
    }
}

/* 0x499270  FUN_00499270  empty procedure. */
void f499270(void) {
}

/* 0x497500  FUN_00497500  button_draw_small: switch on the state (low bits of +0x04) through the table at
   0x4975bd: state 1 pushes 0xffffeb9b, states 0, 2 and 3 push 0xff000000 (the table is in the EXE; it was not
   recovered by Ghidra, read with objdump). */
void f497500(int32_t param_1) {
    uint32_t local_4 = 3;
    uint32_t local_8;
    f438f80();
    f4a2550(3);
    f4a2430(M32(0x21e7130u));
    local_8 = FLD(param_1, 1) & 0x7fffffffu;
    if (local_8 <= 3) {
        if (local_8 == 1) {
            f4a23b0(0xffffeb9bu);
        } else {
            f4a23b0(0xff000000u);
        }
    }
    f4a1f00((uint32_t)(((int32_t)FLD(param_1, 6)) >> 1) + FLD(param_1, 4),
            FLD(param_1, 5) + local_4,
            M32(0x535808u + 4u * FLD(param_1, 0xb)));
    f4a23b0(0xffffffffu);
}

/* 0x4975d0  FUN_004975d0  button_draw_choice: when the mode byte (0x2378ca2) matches the record's kind
   (+0x2c = 0x184 + mode), one call of f4a1e40 with the record's rectangle; otherwise the switch of
   button_draw_small (table 0x497736: state 1 pushes 0xffffeb9b, the others 0xff000000). */
void f4975d0(int32_t param_1) {
    uint32_t local_4 = 3;
    uint32_t local_8;
    int32_t mode;
    uint32_t kind;
    f438f80();
    mode = MS8(0x2378ca2u);
    kind = FLD(param_1, 0xb);
    if ((mode == 0 && kind == 0x184u) || (mode == 1 && kind == 0x185u) ||
        (mode == 2 && kind == 0x186u) || (mode == 3 && kind == 0x187u)) {
        f4a1e40(FLD(param_1, 9), FLD(param_1, 0xa) + 2u * FLD(param_1, 7),
                FLD(param_1, 4), FLD(param_1, 5), FLD(param_1, 6), FLD(param_1, 7));
        f4a23b0(0xff000000u);
    } else {
        local_8 = FLD(param_1, 1) & 0x7fffffffu;
        if (local_8 <= 3) {
            if (local_8 == 1) {
                f4a23b0(0xffffeb9bu);
            } else {
                f4a23b0(0xff000000u);
            }
        }
    }
    f4a2550(3);
    f4a2430(M32(0x21e7130u));
    f4a1f00((uint32_t)(((int32_t)FLD(param_1, 6)) >> 1) + FLD(param_1, 4),
            FLD(param_1, 5) + local_4,
            M32(0x535808u + 4u * FLD(param_1, 0xb)));
    f4a23b0(0xffffffffu);
}

/* 0x497750  FUN_00497750  button_draw_large: as button_draw_small with local_4 = 20 and the device word at
   0x21e7134; the switch table 0x497819 gives state 0 and 3 -> 0xffffffff, 1 -> 0xffffeb9b, 2 -> 0xff73b964. */
void f497750(int32_t param_1) {
    uint32_t local_4 = 0x14u;
    uint32_t local_8;
    f438f80();
    f4a2550(3);
    f4a2430(M32(0x21e7134u));
    local_8 = FLD(param_1, 1) & 0x7fffffffu;
    if (local_8 <= 3) {
        switch (local_8) {
        case 1: f4a23b0(0xffffeb9bu); break;
        case 2: f4a23b0(0xff73b964u); break;
        default: f4a23b0(0xffffffffu); break;
        }
    }
    f4a1f00((uint32_t)(((int32_t)FLD(param_1, 6)) >> 1) + FLD(param_1, 4),
            FLD(param_1, 5) + local_4,
            M32(0x535808u + 4u * FLD(param_1, 0xb)));
    f4a23b0(0xffffffffu);
}

/* 0x498610  FUN_00498610  button_draw_small_b: as button_draw_small with local_4 = 3, no size-class test;
   switch table 0x4986b2: state 1 pushes 0xffffeb9b, the others 0xff000000. */
void f498610(int32_t param_1) {
    uint32_t local_4 = 3;
    uint32_t local_8;
    f438f80();
    f4a2550(3);
    f4a2430(M32(0x21e7130u));
    local_8 = FLD(param_1, 1) & 0x7fffffffu;
    if (local_8 <= 3) {
        if (local_8 == 1) {
            f4a23b0(0xffffeb9bu);
        } else {
            f4a23b0(0xff000000u);
        }
    }
    f4a1f00((uint32_t)(((int32_t)FLD(param_1, 6)) >> 1) + FLD(param_1, 4),
            FLD(param_1, 5) + local_4,
            M32(0x535808u + 4u * FLD(param_1, 0xb)));
    f4a23b0(0xffffffffu);
}

/* 0x4934c0  FUN_004934c0  stats_screen_draw: the statistics table of a finished match and six history graphs. */

static void seg9(float x1, float y1, float x2, float y2);

/* One graph of tab 0..5: min and max over the shown players, then the segments. base is the first sample
   of player 0, w the size of a sample (2 for words, 1 for bytes). */
static void stats_graph(uint32_t base, uint32_t w, int32_t cnt_players, uint32_t *pd0, uint32_t *pa8) {
    uint32_t d0 = *pd0, a8 = *pa8;
    int32_t a0, j;
    uint32_t n = M8(0x2378c81u);
    float local_3c, local_4c, fVar6, fVar7, local_10, local_14, local_18, local_20;
    for (a0 = 0; a0 < cnt_players; a0 = a0 + 1) {
        if (PB((uint32_t)MS8(0x534e94u + (uint32_t)a0) + 0x38u) == 1) {
            uint32_t pl = PLAYER(MS8(0x534e94u + (uint32_t)a0));
            for (j = 0; j < (int32_t)n; j = j + 1) {
                uint32_t v = (w == 2) ? M16(base + pl + 2u * (uint32_t)j) : M8(base + pl + (uint32_t)j);
                if (d0 < v) {
                    d0 = v;
                }
                if (v < a8) {
                    a8 = v;
                }
            }
        }
    }
    *pd0 = d0;
    *pa8 = a8;
    /* ORIGINAL BUG (docs/original-bugs.md, 0x4934c0): with no sample (n = 0) d0 stays 0 and a8 65000; the
       tabs 1 to 5 then write these as the ends of the scale. */
    if (d0 == a8) {
        for (a0 = 0; a0 < cnt_players; a0 = a0 + 1) {
            if (PB((uint32_t)MS8(0x534e94u + (uint32_t)a0) + 0x38u) == 1) {
                fVar6 = 180.0f;
                fVar7 = 521.0f - 74.0f;
                local_18 = (float)(449 - 1) + fVar6;
                local_20 = fVar7;
                f4a23b0(DW(0x51a48cu, M8(0x2399948u + (uint32_t)MS8(0x534e94u + (uint32_t)a0)) * 5u));
                seg9(fVar6, fVar7, local_18, local_20);
            }
        }
    } else {
        local_3c = (float)(449 - 1) / (float)(int32_t)(n - 1);
        local_4c = 147.0f / (float)((int32_t)d0 - (int32_t)a8);
        for (a0 = 0; a0 < cnt_players; a0 = a0 + 1) {
            if (PB((uint32_t)MS8(0x534e94u + (uint32_t)a0) + 0x38u) == 1) {
                uint32_t pl = PLAYER(MS8(0x534e94u + (uint32_t)a0));
                for (j = 0; j < (int32_t)(n - 1); j = j + 1) {
                    uint32_t v0 = (w == 2) ? M16(base + pl + 2u * (uint32_t)j) : M8(base + pl + (uint32_t)j);
                    uint32_t v1 = (w == 2) ? M16(base + pl + 2u * (uint32_t)j + 2u) : M8(base + pl + (uint32_t)j + 1u);
                    local_10 = (float)((int32_t)v0 - (int32_t)a8);
                    local_14 = (float)((int32_t)v1 - (int32_t)a8);
                    fVar6 = (float)j * local_3c + 180.0f;
                    fVar7 = 521.0f - local_10 * local_4c;
                    local_18 = (float)(j + 1) * local_3c + 180.0f;
                    local_20 = 521.0f - local_14 * local_4c;
                    f4a23b0(DW(0x51a48cu, M8(0x2399948u + (uint32_t)MS8(0x534e94u + (uint32_t)a0)) * 5u));
                    seg9(fVar6, fVar7, local_18, local_20);
                }
            }
        }
    }
}

/* The nine strokes that make one graph segment one pixel wider in each direction. */
static void seg9(float x1, float y1, float x2, float y2) {
    f4a1eb0(x1, y1, x2, y2);
    f4a1eb0(x1, y1 - 1.0f, x2, y2 - 1.0f);
    f4a1eb0(x1 - 1.0f, y1, x2 - 1.0f, y2);
    f4a1eb0(x1 + 1.0f, y1, x2 + 1.0f, y2);
    f4a1eb0(x1, y1 + 1.0f, x2, y2 + 1.0f);
    f4a1eb0(x1 - 1.0f, y1 - 1.0f, x2 - 1.0f, y2 - 1.0f);
    f4a1eb0(x1 + 1.0f, y1 - 1.0f, x2 + 1.0f, y2 - 1.0f);
    f4a1eb0(x1 + 1.0f, y1 + 1.0f, x2 + 1.0f, y2 + 1.0f);
    f4a1eb0(x1 - 1.0f, y1 + 1.0f, x2 - 1.0f, y2 + 1.0f);
}


void f4934c0(void) {
    int32_t iVar1, iVar3, iVar4, iVar8, iVar9, local_c, local_a0, local_24, local_ac, local_bc;
    int32_t local_30, local_40, local_1c, local_2c, local_44, local_cc;
    uint32_t uVar10, uVar2, uVar5, local_28, local_d0, local_a8;
    uint8_t local_51;
    uint32_t local_8 = 0x2398720u;
    int32_t local_50;
    uint32_t local_9a = SCR + 0x100u;   /* two-byte dash string */
    uint32_t local_94 = SCR + 0x000u;   /* 67-byte text buffer */
    int32_t a0;
    (void)local_8;

    local_51 = 0;
    if (M32(0x221971cu) == 1) {
        MF(0x52bbccu) = MF(0x52bbccu) - MF(0x53be6cu);
    }
    f4b8b92(local_9a, 0x52b398u);
    iVar1 = CW(0x52beb0u);
    if (DW(0x51a644u, M32(0x2191e70u)) == 0x280) {
        local_28 = 0x51f700u;
    } else {
        local_28 = 0x5205b0u;
    }
    uVar10 = M32(local_28 + 0x5e0);
    uVar2 = M32(local_28 + 0x5e4);
    iVar3 = MI32(local_28 + 0x5e8);
    iVar4 = MI32(local_28 + 0x5e0);
    local_c = MI32(local_28 + 0x5ec) - MI32(local_28 + 0x5e4);
    f4a23b0(0xffffffffu);
    f4a2500(M32(0x21920e8u));
    f4a1e40(0, 0, 0, 0, MI32(0x51a634u), MI32(0x51a638u));
    f4a23b0(0x40ffffffu);
    f4a2500(M32(0x21920ecu));
    f4a1e40(0x1a, 0x2d, 0x1a, 0x2d, 0x2ec, 0x121);
    f4a23b0(0x30ffffffu);
    f4a1e40(0xb3, 0x176, 0xb3, 0x176, 0x1c2, 0x95);
    f4a2430(M32(0x21e7134u));
    f4a2550(1);
    f4a23b0(0xffffffffu);
    iVar8 = (int32_t)f4a25d0(M32(0x535bd4u), CW(0x52be68u), M32(0x535bd4u));
    f4a1f00((uint32_t)((MI32(0x51a634u) - iVar8) / 2));
    f4a2430(M32(0x21e7130u));
    uVar5 = CW(0x52be80u);
    local_cc = (int32_t)CW(0x52be98u);
    for (local_a0 = 1; local_a0 < 0xe; local_a0 = local_a0 + 1) {
        f4a1f00(uVar5, (uint32_t)local_cc, DW(0x535bd4u, local_a0));
        local_cc = local_cc + iVar1;
    }
    f4a1f00(uVar5, (uint32_t)(local_cc + iVar1), DW(0x535bd4u, local_a0));
    local_bc = (int32_t)CW(0x52bec8u);
    for (local_a0 = 0; local_a0 < 4; local_a0 = local_a0 + 1) {
        if (PB(PIDX(local_a0) + 0x38) == 1) {
            int32_t y;
            iVar8 = (int32_t)CW(0x52be98u);
            f4b8b92(local_94, 0x519104u, 0x237f3e0u + (uint32_t)PIDX(local_a0) * 0x10u);
            f4a23b0(DW(0x51a48cu, M8(0x2399948u + (uint32_t)PIDX(local_a0)) * 5u));
            f4a1f00((uint32_t)local_bc, (uint32_t)(iVar8 - iVar1), local_94);
            iVar8 = (iVar8 - iVar1) + iVar1;
            y = iVar8;
            /* Row +0x00: dash when the first value is 0, else the value (format 0x5299a0). */
            if (PB(PIDX(local_a0)) == 0) {
                f4a1f00((uint32_t)local_bc, (uint32_t)y, local_9a);
            } else {
                f4b8b92(local_94, 0x5299a0u, PB(PIDX(local_a0)));
                f4a1f00((uint32_t)local_bc, (uint32_t)y, local_94);
            }
            y = y + iVar1;
            /* Row +0x10 (index 4): dash on index 0, shows index 4. */
            if (PB(PIDX(local_a0)) == 0) {
                f4a1f00((uint32_t)local_bc, (uint32_t)y, local_9a);
            } else {
                f4b8b92(local_94, 0x5299a0u, PB(PIDX(local_a0) + 4));
                f4a1f00((uint32_t)local_bc, (uint32_t)y, local_94);
            }
            y = y + iVar1;
            /* Row +0x20 (index 8): a percentage, dash when index 0 is below 10. */
            if ((int32_t)PB(PIDX(local_a0)) < 10) {
                f4a1f00((uint32_t)local_bc, (uint32_t)y, local_9a);
            } else {
                f4b8b92(local_94, 0x529c18u, PB(PIDX(local_a0) + 8));
                f4a1f00((uint32_t)local_bc, (uint32_t)y, local_94);
            }
            y = y + iVar1;
            /* Rows +0x30 .. +0x80 (indices 0xc .. 0x20): dash on 0, else value with unit 0x535a00. */
            if (PB(PIDX(local_a0) + 0xc) == 0) {
                f4a1f00((uint32_t)local_bc, (uint32_t)y, local_9a);
            } else {
                f4b8b92(local_94, 0x5299b8u, PB(PIDX(local_a0) + 0xc), M32(0x535a00u));
                f4a1f00((uint32_t)local_bc, (uint32_t)y, local_94);
            }
            y = y + iVar1;
            if (PB(PIDX(local_a0) + 0x10) == 0) {
                f4a1f00((uint32_t)local_bc, (uint32_t)y, local_9a);
            } else {
                f4b8b92(local_94, 0x5299b8u, PB(PIDX(local_a0) + 0x10), M32(0x535a00u));
                f4a1f00((uint32_t)local_bc, (uint32_t)y, local_94);
            }
            y = y + iVar1;
            if (PB(PIDX(local_a0) + 0x14) == 0) {
                f4a1f00((uint32_t)local_bc, (uint32_t)y, local_9a);
            } else {
                f4b8b92(local_94, 0x5299b8u, PB(PIDX(local_a0) + 0x14), M32(0x535a00u));
                f4a1f00((uint32_t)local_bc, (uint32_t)y, local_94);
            }
            y = y + iVar1;
            if ((int32_t)PB(PIDX(local_a0) + 0x18) < 0) {
                f4a1f00((uint32_t)local_bc, (uint32_t)y, local_9a);
            } else {
                f4b8b92(local_94, 0x5299b8u, PB(PIDX(local_a0) + 0x18), M32(0x535a00u));
                f4a1f00((uint32_t)local_bc, (uint32_t)y, local_94);
            }
            y = y + iVar1;
            if (PB(PIDX(local_a0) + 0x1c) == 0) {
                f4a1f00((uint32_t)local_bc, (uint32_t)y, local_9a);
            } else {
                f4b8b92(local_94, 0x5299b8u, PB(PIDX(local_a0) + 0x1c), M32(0x535a00u));
                f4a1f00((uint32_t)local_bc, (uint32_t)y, local_94);
            }
            y = y + iVar1;
            if (PB(PIDX(local_a0) + 0x20) == 0) {
                f4a1f00((uint32_t)local_bc, (uint32_t)y, local_9a);
            } else {
                f4b8b92(local_94, 0x5299b8u, PB(PIDX(local_a0) + 0x20), M32(0x535a00u));
                f4a1f00((uint32_t)local_bc, (uint32_t)y, local_94);
            }
            y = y + iVar1;
            if (PB(PIDX(local_a0) + 0x24) == 0) {
                f4a1f00((uint32_t)local_bc, (uint32_t)y, local_9a);
            } else {
                f4b8b92(local_94, 0x5299b8u, PB(PIDX(local_a0) + 0x24), M32(0x535a00u));
                f4a1f00((uint32_t)local_bc, (uint32_t)y, local_94);
            }
            /* Rows +0xa0 and +0xb0 (indices 0x28, 0x2c) use unit 0x535998; the gap is one row. */
            f4b8b92(local_94, 0x5299b8u, PB(PIDX(local_a0) + 0x28), M32(0x535998u));
            f4a1f00((uint32_t)local_bc, (uint32_t)(y + iVar1), local_94);
            y = y + iVar1 + iVar1;
            f4b8b92(local_94, 0x5299b8u, PB(PIDX(local_a0) + 0x2c), M32(0x535998u));
            f4a1f00((uint32_t)local_bc, (uint32_t)y, local_94);
            y = y + iVar1;
            /* Index 0x30: a time in seconds, shown as hours, minutes and seconds. */
            local_1c = (int32_t)PB(PIDX(local_a0) + 0x30);
            local_2c = local_1c / 0xe10;
            iVar9 = (local_1c % 0xe10) / 0x3c;
            local_44 = local_1c % 0xe10 + iVar9 * -0x3c;
            f4b8b92(local_94, 0x529bdcu, (uint32_t)local_2c, (uint32_t)iVar9, (uint32_t)local_44);
            f4a1f00((uint32_t)local_bc, (uint32_t)y, local_94);
            f4b8b92(local_94, 0x5299a0u, PB(PIDX(local_a0) + 0x34));
            f4a1f00((uint32_t)local_bc, (uint32_t)(y + iVar1 * 2), local_94);
            local_bc = local_bc + (int32_t)CW(0x52bee0u);
        }
    }
    f4a2500(M32(0x21920f4u));
    f4a23b0(0xffffffffu);
    for (local_a0 = 0; local_a0 < 4; local_a0 = local_a0 + 1) {
        if (PB(PIDX(local_a0) + 0x38) == 1) {
            local_40 = (int32_t)CW(0x52be98u) + 6;
            local_30 = (int32_t)CW(0x52bec8u) - 0x10 + (int32_t)local_51 * (int32_t)CW(0x52bee0u);
            if ((MS8(0x2380a1du + PLAYER(PIDX(local_a0))) == 1) ||
                (MS8(0x2380a1du + PLAYER(PIDX(local_a0))) != -1)) {
                f4a1e40(uVar10, uVar2, (uint32_t)local_30, (uint32_t)(local_40 - iVar1), (uint32_t)(iVar3 - iVar4),
                        (uint32_t)local_c);
            }
            for (local_ac = 0; local_ac < 0xd; local_ac = local_ac + 1) {
                if (PB(PIDX(local_a0) * 0xe + local_ac + 0x3c) == 1) {
                    f4a1e40(uVar10, uVar2, (uint32_t)local_30, (uint32_t)local_40, (uint32_t)(iVar3 - iVar4),
                            (uint32_t)local_c);
                }
                local_40 = local_40 + iVar1;
            }
            local_51 = (uint8_t)(local_51 + 1);
        }
    }
    local_a8 = 65000u;
    local_d0 = 0;
    if (M8(0x239b377u) == 9) {
        f499c20();
    }
    f4a2430(M32(0x21e7130u));
    f4a2550(3);
    iVar1 = (int32_t)CW(0x52c030u);
    for (local_a0 = 0; local_a0 < 6; local_a0 = local_a0 + 1) {
        if (local_a0 == (int32_t)M16(0x2219700u)) {
            f4a23b0(0xfff5f5ffu);
        } else {
            f4a23b0(0xff000000u);
        }
        iVar3 = (int32_t)CW(0x52c048u);
        iVar4 = BBX(local_a0 + 0x27);
        f4b8b92(local_94, M32(0x535c24u + 4u * (uint32_t)local_a0));
        f4a1f00((uint32_t)(iVar3 / 2 + iVar4), (uint32_t)(iVar1 - 1), local_94);
        if (local_a0 != (int32_t)M16(0x2219700u)) {
            f4a23b0(0x40000000u);
            if (local_a0 < 5) {
                f4a1f50((uint32_t)BBX(local_a0 + 0x27), CW(0x52c030u),
                        (uint32_t)(BBX(local_a0 + 0x28) - BBX(local_a0 + 0x27) - 2), CW(0x52c060u));
                f4a23b0(0xff808080u);
                f4a1f50((uint32_t)(BBX(local_a0 + 0x27) - 1),
                        (uint32_t)((int32_t)CW(0x52c030u) - 2 + (int32_t)CW(0x52c060u)),
                        (uint32_t)(BBX(local_a0 + 0x28) - BBX(local_a0 + 0x27) - 1), 2);
            } else {
                f4a1f50((uint32_t)BBX(local_a0 + 0x27), CW(0x52c030u), (uint32_t)((int32_t)CW(0x52c048u) - 2),
                        CW(0x52c060u));
                f4a23b0(0xff808080u);
                f4a1f50((uint32_t)(BBX(local_a0 + 0x27) - 1),
                        (uint32_t)((int32_t)CW(0x52c030u) - 2 + (int32_t)CW(0x52c060u)),
                        (uint32_t)((int32_t)CW(0x52c048u) - 1), 2);
            }
            f4a23b0(0xff000000u);
            f4a1eb0((float)(BBX(local_a0 + 0x27) - 1), (float)((int32_t)CW(0x52c030u) + 1 + (int32_t)CW(0x52c060u)),
                    (float)(BBX(local_a0 + 0x27) + 2 + (int32_t)CW(0x52c048u)),
                    (float)((int32_t)CW(0x52c030u) + 1 + (int32_t)CW(0x52c060u)));
        }
    }
    (void)iVar1;
    switch (M16(0x2219700u)) {
    case 0:
        stats_graph(0x23807c4u, 2, (int32_t)M8(0x534e80u), &local_d0, &local_a8);
        break;
    case 1:
        stats_graph(0x23809b8u, 1, (int32_t)M8(0x534e80u), &local_d0, &local_a8);
        break;
    case 2:
        stats_graph(0x2380828u, 2, (int32_t)M8(0x534e80u), &local_d0, &local_a8);
        break;
    case 3:
        stats_graph(0x2380986u, 1, (int32_t)M8(0x534e80u), &local_d0, &local_a8);
        break;
    case 4:
        stats_graph(0x238088cu, 2, (int32_t)M8(0x534e80u), &local_d0, &local_a8);
        break;
    case 5:
        stats_graph(0x2380954u, 1, (int32_t)M8(0x534e80u), &local_d0, &local_a8);
        break;
    default:
        break;
    }
    /* Labels and the top and bottom values of the tab (multiplier and unit per tab). */
    switch (M16(0x2219700u)) {
    case 0:
        local_24 = 1;
        local_50 = (int32_t)M32(0x535f90u);
        break;
    case 1:
        local_24 = 1;
        local_50 = (int32_t)M32(0x535998u);
        break;
    case 2:
        local_24 = 10;
        local_50 = (int32_t)M32(0x535a00u);
        break;
    case 3:
        local_24 = 100;
        local_50 = (int32_t)M32(0x535a00u);
        break;
    case 4:
        local_24 = 10;
        local_50 = (int32_t)M32(0x535a00u);
        break;
    case 5:
        local_24 = 100;
        local_50 = (int32_t)M32(0x535a00u);
        break;
    default:
        break;
    }
    if (M16(0x2219700u) != 0) {
        f4a2430(M32(0x21e7134u));
        f4a2550(2);
        f4a23b0(0xffffffffu);
        f4b8b92(local_94, 0x5299b8u, (uint32_t)((int32_t)local_d0 * local_24), (uint32_t)local_50);
        f4a1f00(0xa2, 0x177, local_94);
        f4b8b92(local_94, 0x5299b8u, (uint32_t)((int32_t)local_a8 * local_24), (uint32_t)local_50);
        f4a1f00(0xa2, 0x1f6, local_94);
    }
    if (M32(0x221971cu) == 1) {
        f4a2430(M32(0x21e7134u));
        f4a2550(1);
        f4a23b0(0xffff2828u);
        f4b8b92(local_94, 0x52d800u, (uint32_t)(int32_t)MF(0x536244u));
        f4a1f00(0x23, 0x17, local_94);
    }
}
