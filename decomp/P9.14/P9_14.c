/* P9.14: C reconstruction 0x486580-0x4873a0 (40 functions) of Ballerburg.exe.
   Level L1 = compiles with gcc -std=c99 -fno-strict-aliasing -fwrapv. Callees in other modules and library code
   are declared below (prototypes only). Thiscall callees take self as their first argument.
   Explanations: notes/P1.18f-explain-480000-48ffff.md. Original bugs: none listed for this range in
   docs/original-bugs.md; see notes/P9.14-*.md for what was checked. */
#include "arena.h"
#include "protos.h"

/* ---- other modules and library code (prototypes only) ---- */
void f40ceb0(void);
void f483460(uint32_t arg);
void f484cf0(void);
void f490d10(void);
void f498c50(void);
void f498c70(void);
void f498cc0(uint32_t screen);
void f4861f0(void);
void f4863a0(void);
void f4a1fb0(uint32_t handle);
uint32_t f4a2100(uint32_t name, uint32_t arg);
void f471af0(void);
void f471a70(void);
void f477940(void);
void f47acd0(void);
int32_t f406af0(int32_t player, uint32_t slot, int32_t points);
void f4b7f5b(uint32_t fn);                  /* atexit */
void f4d2e72(uint32_t self, uint32_t str);  /* thiscall, one string argument */
void f4d2e04(uint32_t self);                /* thiscall, destructor */

/* ---- helpers ---- */
/* Per-player block: stride 0x160c; the player index is the dword at 0x2378c6c. */
static inline uint32_t cur_base(void) { return (uint32_t)MI32(0x2378c6c) * 0x160cu; }
/* Signed level index byte at 0x2378c77, times 0x144 (the 0x144-entry tables per level). */
static inline int32_t sel_off(void) { return (int32_t)(int8_t)M8(0x2378c77) * 0x144; }
/* Byte entry of the table at 0x239992c, index sel*0x144 + idx (0xff = not in play; byte-wide, found by
   the emulator check: the original compares BYTE PTR [...+0x239992c] with 0xff). */
static inline uint8_t level_at(int32_t idx) {
    return M8(0x239992c + (uint32_t)(sel_off() + idx));
}

/* 0x486580  Ghidra FUN_00486580  reference: functions/0x486580.c */
/* building_select: selects building slot param_1 of the local player and the weapon on it. */
void f486580(int32_t param_1) {
    uint32_t base = cur_base();
    uint32_t o = (uint32_t)(param_1 * 12) + base;
    M8(0x23a3836) = (uint8_t)param_1;
    M8(0x23a3816) = M8(0x237f4ee + o) & 0x1f;
    M8(0x23a3817) = (uint8_t)(M16(0x237f4ee + o) >> 5) & 0x1f;
    M8(0x239b378) = M8(0x23a3816);
    M8(0x239b379) = M8(0x23a3817);
    M8(0x23a3838) = M8(0x2380404 + (uint32_t)M8(0x23a3816) * 0x18u + base + M8(0x23a3817));
    if (M8(0x23a3838) > 0x0c) M8(0x23a3838) = 0xff;
    M8(0x23a383c) = M8(0x536480 + (M16(0x237f4ee + o) >> 10));
    M8(0x23a383d) = M8(0x23a383c);
}

/* 0x486630  Ghidra FUN_00486630  reference: functions/0x486630.c */
/* building_select_by_type: type param_1 (0x13, 0x14, 0x1a, 0x1b, 0x1d only), highest byte +4 wins. */
void f486630(uint32_t param_1) {
    uint32_t base = cur_base();
    int32_t iVar2;
    int32_t best = -1;               /* uVar4 */
    uint32_t sel = 0xff;             /* uVar3 */
    uint32_t cnt;                    /* uVar5 */
    uint8_t bVar1;
    switch (param_1) {
    case 0x13: iVar2 = 6; break;
    case 0x14: iVar2 = 7; break;
    case 0x1a: iVar2 = 0xc; break;
    case 0x1b: iVar2 = 0xd; break;
    case 0x1d: iVar2 = 0x10; break;
    default: return;
    }
    cnt = M8(0x237f4b6 + 2u * (uint32_t)iVar2 + base);
    if (cnt == 0) {
        f486580(M8(0x237f48c + base));
        /* Ghidra showed this call without arguments. The disassembly is a tail jump with 2 on the
           stack (0x48671e: mov [esp+4],2; jmp 0x498cc0). */
        f498cc0(2);
        return;
    }
    bVar1 = M8(0x237f48c + base);
    do {
        uint32_t r = base + (uint32_t)bVar1 * 12u;
        if ((M16(0x237f4ee + r) >> 10) == param_1) {
            if (best < (int32_t)M8(0x237f4f2 + r)) {
                sel = bVar1;
                best = (int32_t)M8(0x237f4f2 + r);
            }
            cnt = cnt - 1;
        }
        bVar1 = M8(0x237f4ed + r);
    } while ((int32_t)cnt > 0);
    f486580(sel);
}

/* 0x486750  Ghidra FUN_00486750  reference: functions/0x486750.c */
/* opponent_target_from_current: first valid opponent from the current list position (3 tries). */
void f486750(void) {
    uint32_t base = cur_base();
    int32_t it = 0;
    uint32_t pos = M8(0x2380a21 + base);
    do {
        uint8_t bVar1 = M8(0x2380a1e + pos + base);
        uint32_t ib = (uint32_t)bVar1 * 0x160cu;
        if (level_at(bVar1) != 0xff && M8(0x237f4d6 + ib) != 0 &&
            M8(0x2380a1c + ib) != M8(0x2380a1c + base)) {
            M8(0x237f4b3 + base) = bVar1;
            M8(0x2380a21 + base) = (uint8_t)pos;
            return;
        }
        pos = pos + 1;
        if (2 < (int32_t)pos) pos = 0;
        it = it + 1;
    } while (it < 3);
}

/* 0x4867f0  Ghidra FUN_004867f0  reference: functions/0x4867f0.c */
/* opponent_target_previous: as 0x486750, stepping down with wrap from 0 to 2. */
void f4867f0(void) {
    uint32_t base = cur_base();
    int32_t it = 0;
    uint32_t pos = M8(0x2380a21 + base);
    uint8_t bVar1 = 0;
    for (;;) {
        pos = pos - 1;
        if ((int32_t)pos < 0) pos = 2;
        bVar1 = M8(0x2380a1e + pos + base);
        uint32_t ib = (uint32_t)bVar1 * 0x160cu;
        if (level_at(bVar1) != 0xff && M8(0x237f4d6 + ib) != 0 &&
            M8(0x2380a1c + ib) != M8(0x2380a1c + base)) break;
        it = it + 1;
        if (2 < it) return;
    }
    M8(0x237f4b3 + base) = bVar1;
    M8(0x2380a21 + base) = (uint8_t)pos;
}

/* 0x486890  Ghidra FUN_00486890  reference: functions/0x486890.c */
/* opponent_target_next: as 0x486750, stepping up with wrap from 2 to 0. */
void f486890(void) {
    uint32_t base = cur_base();
    int32_t it = 0;
    uint32_t pos = M8(0x2380a21 + base);
    uint8_t bVar1 = 0;
    for (;;) {
        pos = pos + 1;
        if (2 < (int32_t)pos) pos = 0;
        bVar1 = M8(0x2380a1e + pos + base);
        uint32_t ib = (uint32_t)bVar1 * 0x160cu;
        if (level_at(bVar1) != 0xff && M8(0x237f4d6 + ib) != 0 &&
            M8(0x2380a1c + ib) != M8(0x2380a1c + base)) break;
        it = it + 1;
        if (2 < it) return;
    }
    M8(0x237f4b3 + base) = bVar1;
    M8(0x2380a21 + base) = (uint8_t)pos;
}

/* 0x486940  Ghidra FUN_00486940  reference: functions/0x486940.c */
/* key_alphabet_string_init: fills the static string object 0x2219030 with the 32 character alphabet. */
void f486940(void) {
    f4d2e72(0x2219030u, 0x518f4cu);
}

/* 0x486950  Ghidra FUN_00486950  reference: functions/0x486950.c */
/* key_alphabet_register_destructor: atexit(LAB_00486960). */
static void lab_486960(void) __attribute__((unused));
static void lab_486960(void) {          /* the code at 0x486960, not a separate procedure */
    f4d2e04(0x2219030u);
}
void f486950(void) {
    f4b7f5b(0x486960u);
}

/* 0x486970  Ghidra FUN_00486970  reference: functions/0x486970.c */
/* screen_return_to_battle */
void f486970(void) {
    if (M8(0x239b377) == 1) f498c70();
    f40ceb0();
    f498cc0(2);
}

/* 0x486990  Ghidra FUN_00486990  reference: functions/0x486990.c */
/* weapon_screen_open_previous */
void f486990(void) {
    uint32_t base = cur_base();
    if (M8(0x239b377) != 4 && M8(0x239b377) != 6) {
        if (M8(0x239b377) == 1) f498c70();
        f40ceb0();
        if (M8(0x23a3838) != 0xff) {
            if ((M16(0x237ff02 + (uint32_t)M8(0x23a3838) * 0x24u + base) & 0xfc00) == 0xd000) {
                f498cc0(6);
            } else {
                f498cc0(4);
            }
            goto after;
        }
    }
    f4863a0();
after:
    if (M8(0x23a3838) == 0xff) {
        f498cc0(2);
        return;
    }
    M32(0x21e7150) = 0x40a00000u;   /* 5.0f */
}

/* 0x486a30  Ghidra FUN_00486a30  reference: functions/0x486a30.c */
/* weapon_screen_open_next */
void f486a30(void) {
    uint32_t base = cur_base();
    if (M8(0x239b377) != 4 && M8(0x239b377) != 6) {
        if (M8(0x239b377) == 1) f498c70();
        f40ceb0();
        if (M8(0x23a3838) != 0xff) {
            if ((M16(0x237ff02 + (uint32_t)M8(0x23a3838) * 0x24u + base) & 0xfc00) == 0xd000) {
                f498cc0(6);
            } else {
                f498cc0(4);
            }
            goto after;
        }
    }
    f4861f0();
after:
    if (M8(0x23a3838) == 0xff) {
        f498cc0(2);
        return;
    }
    M32(0x21e7150) = 0x40a00000u;   /* 5.0f */
}

/* 0x486ad0  Ghidra FUN_00486ad0  reference: functions/0x486ad0.c */
/* menu_page_12_open_if_room */
void f486ad0(void) {
    uint32_t base = cur_base();
    int32_t sum = (int32_t)M8(0x237f48f + base) + (int32_t)M8(0x237f48e + base);
    if (sum < (int32_t)M8(0x2399978 + (uint32_t)sel_off()) - 1) {
        M8(0x23a383f) = 0xc;
        f483460(0);
        f498cc0(1);
    }
}

/* 0x486b30  Ghidra FUN_00486b30  reference: functions/0x486b30.c */
/* menu_page_11_open */
void f486b30(void) {
    M8(0x23a383f) = 0xb;
    f483460(0);
    f498cc0(1);
}

/* 0x486b50  Ghidra FUN_00486b50  reference: functions/0x486b50.c */
/* screen_7_open_if_allowed */
void f486b50(void) {
    uint32_t base = cur_base();
    if (M8(0x237f4c4 + base) != 0 && M8(0x239b377) != 7) {
        if (M8(0x239b377) == 1) f498c70();
        f40ceb0();
        f498cc0(7);
    }
}

/* 0x486ba0  Ghidra FUN_00486ba0  reference: functions/0x486ba0.c */
/* menu_page_16_open */
void f486ba0(void) {
    M8(0x23a383f) = 0x10;
    f483460(0);
    f498cc0(1);
}

/* 0x486bc0  Ghidra FUN_00486bc0  reference: functions/0x486bc0.c */
/* menu_page_15_open */
void f486bc0(void) {
    M8(0x23a383f) = 0xf;
    f483460(0);
    f498cc0(1);
}

/* 0x486be0  Ghidra FUN_00486be0  reference: functions/0x486be0.c */
/* screen_17_open */
void f486be0(void) {
    if (M8(0x239b377) != 0x11) {
        if (M8(0x239b377) == 1) f498c70();
        f40ceb0();
        f498cc0(0x11);
    }
}

/* 0x486c00  Ghidra FUN_00486c00  reference: functions/0x486c00.c */
/* menu_page_20_open */
void f486c00(void) {
    M8(0x23a383f) = 0x14;
    f483460(0);
    f498cc0(1);
}

/* 0x486c20  Ghidra FUN_00486c20  reference: functions/0x486c20.c */
/* menu_page_1_open */
void f486c20(void) {
    M8(0x23a383f) = 1;
    f483460(0);
    f498cc0(1);
}

/* 0x486c40  Ghidra FUN_00486c40  reference: functions/0x486c40.c */
/* weapon_select: selects the weapon of building slot param_1. */
void f486c40(uint8_t param_1) {
    uint32_t base = cur_base();
    M8(0x2378fca) = (uint8_t)(M8(0x2378fca) + 1);
    f40ceb0();
    M8(0x23a3838) = param_1;
    uint16_t uVar1 = M16(0x237ff02 + (uint32_t)param_1 * 0x24u + base);
    if ((uVar1 & 0xfc00) == 0xd000) {
        f498cc0(6);
        M32(0x21e7150) = 0x40a00000u;
        return;
    }
    M8(0x23a383b) = 0;
    f486580(M8(0x2380104 + (uint32_t)(uVar1 & 0x1f) * 0x18u + base + ((uVar1 >> 5) & 0x1f)));
    f498cc0(4);
    M32(0x21e7150) = 0x40a00000u;   /* 5.0f */
}

/* 0x486cf0  Ghidra FUN_00486cf0  reference: functions/0x486cf0.c */
/* tax_step_up: local player's tax byte +5, capped at 0x50. */
void f486cf0(void) {
    uint32_t base = cur_base();
    uint8_t cVar1 = M8(0x237f4b0 + base);
    uint8_t n = (uint8_t)(cVar1 + 5);
    M8(0x237f4b0 + base) = n;
    if (n > 0x4f) M8(0x237f4b0 + base) = 0x50;
}

/* 0x486d30  Ghidra FUN_00486d30  reference: functions/0x486d30.c */
/* tax_step_down: local player's tax byte -5, floor 0. */
void f486d30(void) {
    uint32_t base = cur_base();
    if (M8(0x237f4b0 + base) < 6) {
        M8(0x237f4b0 + base) = 0;
        return;
    }
    M8(0x237f4b0 + base) = (uint8_t)(M8(0x237f4b0 + base) - 5);
}

/* 0x486d70  Ghidra FUN_00486d70  reference: functions/0x486d70.c */
/* weapon_flag_toggle: toggles bit 12 of the weapon record of slot DAT_023a3838; returns the record address. */
uint32_t f486d70(void) {
    uint32_t uVar1 = M8(0x23a3838);
    uint32_t base = cur_base();
    M16(0x237ff1e + uVar1 * 0x24u + base) = (uint16_t)(M16(0x237ff1e + uVar1 * 0x24u + base) ^ 0x1000);
    return 0x237ff00 + uVar1 * 0x24u + base;
}

/* 0x486db0  Ghidra FUN_00486db0  reference: functions/0x486db0.c */
/* building_repair: repairs the selected building as far as the money allows. */
void f486db0(void) {
    uint32_t uVar6 = M8(0x23a3836);
    uint32_t base = cur_base();
    uint32_t iVar4 = base + uVar6 * 0xcu;
    uint32_t wrec = 0x237ff02 + (uint32_t)M8(0x23a3838) * 0x24u + base;
    int16_t sVar1;
    int32_t iVar2;
    int32_t iVar3;
    uint32_t uVar7;
    int32_t iVar8;
    if (M8(0x23a3838) < 0xfe && M8(0x536480 + (M16(wrec) >> 10)) == 3) {
        sVar1 = (int16_t)M16(0x534f88 + (uint32_t)(M16(wrec) >> 10) * 2u);
    } else {
        sVar1 = (int16_t)M16(0x534f88 + (uint32_t)(M16(0x237f4ee + iVar4) >> 10) * 2u);
    }
    uVar7 = M8(0x53516c + (M16(0x237f4ee + iVar4) >> 10));
    iVar2 = MI32(0x237f420 + base);
    /* (100 - durability_lost * 100 / full) * price * 75 / 10000, in unsigned arithmetic as Ghidra shows */
    iVar3 = (int32_t)((100u - ((uint32_t)M8(0x237f4f2 + iVar4) * 100u) / uVar7)
                      * (uint32_t)(int32_t)sVar1 * 0x4bu) / 10000;
    iVar8 = iVar2 + MI32(0x237f428 + base);
    if (iVar8 < iVar3) {
        iVar3 = (int32_t)(uVar7 * (uint32_t)iVar8 * 100u) / ((int32_t)sVar1 * 0x4b);
        if (iVar3 > 0) MI32(0x237f420 + base) = -MI32(0x237f428 + base);
    } else {
        MI32(0x237f420 + base) = iVar2 - iVar3;
        iVar3 = (int32_t)(uVar7 - M8(0x237f4f2 + iVar4));
    }
    if ((int32_t)(uVar7 - M8(0x237f4f2 + iVar4)) <= iVar3 + 1) {
        iVar3 = (int32_t)(uVar7 - M8(0x237f4f2 + iVar4));
    }
    if (iVar3 > 0) {
        int32_t r = f406af0(MI32(0x2378c6c), uVar6, iVar3);
        if (r != 0) MI32(0x237f420 + base) = iVar2;
    }
}

/* 0x486f30  Ghidra FUN_00486f30  reference: functions/0x486f30.c */
/* viewed_player_previous: DAT_02191ee0 steps down with wrap, skipping empty slots (at most 4 tries). */
void f486f30(void) {
    int32_t iVar1 = 0;
    do {
        MI32(0x2191ee0) = MI32(0x2191ee0) - 1;
        if (MI32(0x2191ee0) < 0) MI32(0x2191ee0) = 3;
    } while (level_at(MI32(0x2191ee0)) == 0xff && (iVar1 = iVar1 + 1, iVar1 < 4));
}

/* 0x486f70  Ghidra FUN_00486f70  reference: functions/0x486f70.c */
/* viewed_player_next: DAT_02191ee0 steps up with wrap, skipping empty slots (at most 4 tries). */
void f486f70(void) {
    int32_t iVar1 = 0;
    do {
        MI32(0x2191ee0) = MI32(0x2191ee0) + 1;
        if (MI32(0x2191ee0) > 3) MI32(0x2191ee0) = 0;
    } while (level_at(MI32(0x2191ee0)) == 0xff && (iVar1 = iVar1 + 1, iVar1 < 4));
}

/* 0x486fb0  Ghidra FUN_00486fb0  reference: functions/0x486fb0.c */
/* player_name_is_valid: 1 if the string at param_1 is 1 to 15 characters and does not start or end with a space. */
uint32_t f486fb0(uint32_t param_1) {
    int32_t n = 0;
    if (M8(param_1) != 0) {
        do {
            if (n > 0xf) break;
            n = n + 1;
        } while (M8(param_1 + (uint32_t)n) != 0);
        if (n != 0 && n != 0x10 && M8(param_1) != ' ' && M8(param_1 + (uint32_t)(n - 1)) != ' ') {
            return 1;
        }
    }
    return 0;
}

/* 0x487030  Ghidra FUN_00487030  reference: functions/0x487030.c */
/* key_alphabet_string_init_b: as 0x486940 for the object 0x2219704. */
void f487030(void) {
    f4d2e72(0x2219704u, 0x518f4cu);
}

/* 0x487040  Ghidra FUN_00487040  reference: functions/0x487040.c */
/* key_alphabet_register_destructor_b: atexit(LAB_00487050). */
static void lab_487050(void) __attribute__((unused));
static void lab_487050(void) {          /* the code at 0x487050, not a separate procedure */
    f4d2e04(0x2219704u);
}
void f487040(void) {
    f4b7f5b(0x487050u);
}

/* 0x487060  Ghidra FUN_00487060  reference: functions/0x487060.c */
/* screen_state_reset */
void f487060(void) {
    f484cf0();
    M16(0x52bbb8) = 0xffff;
    M8(M32(0x52dcb4)) = 0;
}

/* 0x487080  Ghidra FUN_00487080  reference: functions/0x487080.c */
/* options_screen_release: when the flag at *0x52dcb4 is 1, runs the release of the first open screen. */
void f487080(void) {
    if (M8(M32(0x52dcb4)) == 1) {
        if (MI32(0x2191e8c) == 1) f471af0();
        else if (MI32(0x2191e90) == 1) f477940();
        else if (MI32(0x2191e94) == 1) f47acd0();
        else if (MI32(0x2191e88) == 1) f471a70();
    }
}

/* 0x4870e0  Ghidra FUN_004870e0  reference: functions/0x4870e0.c */
/* menu_back: returns to the saved screen, or closes the Escape box. */
uint32_t f4870e0(void) {
    if (M8(0x23a383f) == 0 || M8(0x23a383f) == 3) {
        M8(0x23a3840) = M8(0x239b377);
        M8(0x23a383f) = M8(0x52aac9);   /* (char) of the pointer variable at 0x52aac9 */
        f483460(1);
    } else {
        M8(0x239bd74) = 0;
        if (M8(0x23a383f) == 0x0d) {
            M16(0x2219720) = 1;
            M8(0x23a383f) = M8(0x23a3840);
            f483460(1);
        } else {
            f498c50();
        }
    }
    return 1;
}

/* 0x487160  Ghidra FUN_00487160  reference: functions/0x487160.c */
/* menu_close_to_saved_screen */
uint32_t f487160(void) {
    f490d10();
    M8(0x239bd74) = 0;
    M8(0x23a383f) = 0xff;
    f498cc0(M8(0x23a3840));
    f483460(1);
    return 1;
}

/* 0x4871a0  Ghidra FUN_004871a0  reference: functions/0x4871a0.c */
/* screen_20_open */
uint32_t f4871a0(void) {
    f490d10();
    f498cc0(0x14);
    return 1;
}

/* 0x4871c0  Ghidra FUN_004871c0  reference: functions/0x4871c0.c */
/* scenario_mode_pick_0: mode 0 (arcade) and its menu picture. */
uint32_t f4871c0(void) {
    if (M8(0x2378ca2) != 0) {
        M8(0x2378ca2) = 0;
        if (M32(0x2192110) != 0) {
            f4a1fb0(M32(0x2192110));
            M32(0x2192110) = 0;
        }
        M32(0x2192110) = f4a2100(0x52d328u, 0);
    }
    return 0;
}

/* 0x487220  Ghidra FUN_00487220  reference: functions/0x487220.c */
/* scenario_mode_pick_1: mode 1 (quick). */
uint32_t f487220(void) {
    if (M8(0x2378ca2) != 1) {
        M8(0x2378ca2) = 1;
        if (M32(0x2192110) != 0) {
            f4a1fb0(M32(0x2192110));
            M32(0x2192110) = 0;
        }
        M32(0x2192110) = f4a2100(0x52d350u, 0);
    }
    return 0;
}

/* 0x487280  Ghidra FUN_00487280  reference: functions/0x487280.c */
/* scenario_mode_pick_2: mode 2 (tactic). */
uint32_t f487280(void) {
    if (M8(0x2378ca2) != 2) {
        M8(0x2378ca2) = 2;
        if (M32(0x2192110) != 0) {
            f4a1fb0(M32(0x2192110));
            M32(0x2192110) = 0;
        }
        M32(0x2192110) = f4a2100(0x52d37cu, 0);
    }
    return 0;
}

/* 0x4872e0  Ghidra FUN_004872e0  reference: functions/0x4872e0.c */
/* scenario_mode_pick_3: mode 3 (strategy). */
uint32_t f4872e0(void) {
    if (M8(0x2378ca2) != 3) {
        M8(0x2378ca2) = 3;
        if (M32(0x2192110) != 0) {
            f4a1fb0(M32(0x2192110));
            M32(0x2192110) = 0;
        }
        M32(0x2192110) = f4a2100(0x52d3a4u, 0);
    }
    return 0;
}

/* 0x487340  Ghidra FUN_00487340  reference: functions/0x487340.c */
/* setting_a_decrease: byte 0x534e9a down to 1. */
uint32_t f487340(void) {
    if (M8(0x534e9a) > 1) M8(0x534e9a) = (uint8_t)(M8(0x534e9a) - 1);
    return 0;
}

/* 0x487370  Ghidra FUN_00487370  reference: functions/0x487370.c */
/* setting_a_increase: byte 0x534e9a up to 3. */
uint32_t f487370(void) {
    if (M8(0x534e9a) < 3) M8(0x534e9a) = (uint8_t)(M8(0x534e9a) + 1);
    return 0;
}

/* 0x4873a0  Ghidra FUN_004873a0  reference: functions/0x4873a0.c */
/* setting_b_decrease: byte 0x534e9b down to 1. */
uint32_t f4873a0(void) {
    if (M8(0x534e9b) > 1) M8(0x534e9b) = (uint8_t)(M8(0x534e9b) - 1);
    return 0;
}
