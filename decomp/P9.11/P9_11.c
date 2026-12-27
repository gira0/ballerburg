/* P9.11: C reconstruction, 40 functions 0x468880-0x477db0. Game-derived: committed under decomp/ (public repo).
   Reference: extracted_out/decomp/functions/<address>.c (Ghidra), explanations notes/P1.18d-*.md and notes/P1.18e-*.md.
   Memory is the flat arena (arena.h). thiscall functions take the object (ECX) as the first parameter `self`.
   Original bugs keep their code and carry an ORIGINAL BUG comment (docs/original-bugs.md). */
#include "arena.h"
#include "protos.h"

/* ---- callees outside P9.11 (other modules or the original's helpers): prototypes from the Ghidra signatures ---- */
uint32_t f49ad40(void);
void f49b0c0(void);
void f49dff0(void);
void f498cc0(uint32_t param_1);
void f4b92e0(uint32_t param_1, uint32_t param_2, uint32_t param_3, uint32_t param_4);
void f4b903b(uint32_t param_1);
void f4d2b68(uint32_t param_1);
void f47dc40(uint32_t self);                 /* stdstring_destroy (thiscall) */
void f438f80(void);
void f4a23b0(uint32_t param_1);
void f4a2430(uint32_t param_1);
void f4a2550(uint32_t param_1);
void f4a1f00(uint32_t param_1, uint32_t param_2, uint32_t param_3);
void f458d70(void);
uint32_t f499af0(void);
void f499b40(uint32_t param_1);

/* 0x468880  Ghidra FUN_00468880  reference: functions/0x468880.c */
void f468880(void) {
    TODO_BODY();
}

/* 0x4688b4  Ghidra FUN_004688b4  reference: functions/0x4688b4.c */
void f4688b4(uint32_t param_1, int32_t param_2) {
    TODO_BODY();
}

/* 0x468b20  Ghidra FUN_00468b20  reference: functions/0x468b20.c */
void f468b20(int32_t param_1, uint32_t param_2) {
    TODO_BODY();
}

/* 0x468e20  Ghidra FUN_00468e20  reference: functions/0x468e20.c */
void f468e20(void) {
    TODO_BODY();
}

/* 0x4692f0  Ghidra FUN_004692f0  reference: functions/0x4692f0.c */
void f4692f0(int32_t param_1, uint32_t param_2) {
    TODO_BODY();
}

/* 0x4693a0  Ghidra FUN_004693a0  reference: functions/0x4693a0.c */
void f4693a0(int32_t param_1, uint32_t param_2) {
    TODO_BODY();
}

/* 0x4694c0  Ghidra FUN_004694c0  reference: functions/0x4694c0.c */
void f4694c0(void) {
    TODO_BODY();
}

/* 0x4696e0  Ghidra FUN_004696e0  reference: functions/0x4696e0.c */
void f4696e0(void) {
    TODO_BODY();
}

/* 0x469ab0  Ghidra FUN_00469ab0  reference: functions/0x469ab0.c */
void f469ab0(void) {
    TODO_BODY();
}

/* 0x469da0  Ghidra FUN_00469da0  reference: functions/0x469da0.c */
void f469da0(void) {
    TODO_BODY();
}

/* 0x46a5c0  Ghidra FUN_0046a5c0  reference: functions/0x46a5c0.c */
void f46a5c0(void) {
    TODO_BODY();
}

/* 0x46adc0  Ghidra FUN_0046adc0  reference: functions/0x46adc0.c */
void f46adc0(void) {
    TODO_BODY();
}

/* 0x46baa0  Ghidra FUN_0046baa0  reference: functions/0x46baa0.c */
void f46baa0(void) {
    TODO_BODY();
}

/* 0x46d740  Ghidra FUN_0046d740  reference: functions/0x46d740.c */
void f46d740(void) {
    TODO_BODY();
}

/* 0x46d9e0  Ghidra FUN_0046d9e0  reference: functions/0x46d9e0.c */
void f46d9e0(void) {
    TODO_BODY();
}

/* 0x471240  cstring_init_empty (thiscall). Ghidra FUN_00471240. Writes the pointer 0x53736c holds into the object. */
void f471240(uint32_t self) {
    M32(self) = M32(0x53736c);
}

/* 0x471250  cstring_get_pointer (thiscall). Ghidra FUN_00471250. Returns the first dword of the object. */
uint32_t f471250(uint32_t self) {
    return M32(self);
}

/* 0x471260  Ghidra FUN_00471260 */
void f471260(void) {
    TODO_BODY();
}

/* 0x471a70  list_box_free. Ghidra FUN_00471a70 */
void f471a70(void) {
    uint32_t box = M32(0x2219b38);
    uint32_t iVar1;

    if (box != 0) {
        if (M32(box + 0x10) != 0 && (iVar1 = M32(box + 4)) != 0) {
            f4b92e0(iVar1, 0x10, M32(iVar1 - 4), 0x47dc40);
            f4d2b68(iVar1 - 4);
        }
        f4b903b(box);
        M32(0x2219b38) = 0;
    }
    M32(0x2191eb0) = 0;
    M32(0x2191ea8) = 0;
    M32(0x2191e88) = 0;
}

/* 0x471af0  Ghidra FUN_00471af0 */
void f471af0(void) {
    TODO_BODY();
}

/* 0x471c20  Ghidra FUN_00471c20 */
void f471c20(void) {
    TODO_BODY();
}

/* 0x4723b0  network_host_start. Ghidra FUN_004723b0 */
void f4723b0(void) {
    uint32_t iVar1 = f49ad40();

    if (iVar1 == 0) {
        f49b0c0();
    }
    M32(0x2191e80) = (uint32_t)(iVar1 == 0);
    M32(0x21e7154) = 1;
    f49dff0();
    f498cc0(0xd);
}

/* 0x4723f0  empty_handler_4723f0. Ghidra FUN_004723f0. Does nothing. */
void f4723f0(void) {
    return;
}

/* 0x472400  Ghidra FUN_00472400 */
void f472400(uint32_t param_1) {
    TODO_BODY();
}

/* 0x472610  Ghidra FUN_00472610 */
void f472610(int32_t param_1) {
    TODO_BODY();
}

/* 0x472830  Ghidra FUN_00472830 */
void f472830(int32_t param_1) {
    TODO_BODY();
}

/* 0x472c10  lobby_slot_pack. Ghidra FUN_00472c10 */
void f472c10(int32_t param_1) {
    uint32_t k = M32(0x221d384) * 0x48u;
    uint32_t i;

    M8(param_1 + 0x21) = M8(0x2219b95 + k);
    M8(param_1 + 0x22) = M8(0x2219b9a + k);
    M8(param_1 + 0x23) = M8(0x2219b97 + k);
    M8(param_1 + 0x24) = M8(0x2219b96 + k);
    for (i = 0; i < 16; i++) {
        M8(param_1 + 0xc + i) = M8(0x2219b58 + k + i);
    }
}

/* 0x472c80  lobby_slot_unpack. Ghidra FUN_00472c80 */
void f472c80(int32_t param_1, int32_t param_2) {
    uint32_t puVar1 = M32(0x52dcb4);
    uint32_t k;
    uint32_t i;

    if (puVar1 != 0) {
        k = (uint32_t)param_2 * 0x48u;
        M8(0x2219b95 + k) = M8(param_1 + 0x21);
        M8(0x2219b9a + k) = M8(param_1 + 0x22);
        M8(0x2219b97 + k) = M8(param_1 + 0x23);
        M8(0x2219b96 + k) = M8(param_1 + 0x24);
        M8(0x2219b84 + (uint32_t)param_2 * 0x12u) = 1;
        for (i = 0; i < 16; i++) {
            M8(0x2219b58 + k + i) = M8(param_1 + 0xc + i);
        }
        if (M32(0x2378c7c) != 0) {
            /* the object is a byte-indexed block: puVar1[1] is the byte at +1 (Ghidra: undefined *) */
            M8(puVar1 + 1) = 1;
        }
    }
}

/* 0x472cf0  Ghidra FUN_00472cf0 */
void f472cf0(void) {
    TODO_BODY();
}

/* 0x473090  Ghidra FUN_00473090 */
void f473090(void) {
    TODO_BODY();
}

/* 0x473140  string_copy. Ghidra FUN_00473140. Copies the NUL-terminated string at param_1 to param_2. */
void f473140(uint32_t param_1, uint32_t param_2) {
    uint8_t c;
    do {
        c = M8(param_1);
        M8(param_2) = c;
        param_2 = param_2 + 1;
        param_1 = param_1 + 1;
    } while (c != 0);
}

/* 0x473160  Ghidra FUN_00473160 */
void f473160(uint32_t param_1) {
    TODO_BODY();
}

/* 0x473730  Ghidra FUN_00473730 */
void f473730(void) {
    TODO_BODY();
}

/* 0x473bf0  Ghidra FUN_00473bf0 */
void f473bf0(void) {
    TODO_BODY();
}

/* 0x474560  Ghidra FUN_00474560 (1724 lines of Ghidra output; see notes/P1.18l) */
void f474560(void) {
    TODO_BODY();
}

/* 0x477940  Ghidra FUN_00477940 */
void f477940(void) {
    TODO_BODY();
}

/* 0x477a10  Ghidra FUN_00477a10 */
void f477a10(void) {
    TODO_BODY();
}

/* 0x477c90  Ghidra FUN_00477c90 */
void f477c90(void) {
    TODO_BODY();
}

/* 0x477d50  screen_click_area_add. Ghidra FUN_00477d50 */
void f477d50(void) {
    uint32_t p;

    M32(0x561480) = 0;
    M32(0x2219af8) = 0x45e4e0;
    M32(0x2219af4) = 0x45e650;
    p = f499af0();
    M32(p) = 1;
    M32(p + 0x10) = 0;
    M32(p + 0x14) = 0;
    M32(p + 0x18) = M32(0x51a634);
    M32(p + 0x1c) = M32(0x51a638);
    M32(p + 0x20) = 0;
    M32(p + 0x24) = 0;
    M32(p + 0x28) = 0;
    M32(p + 0x48) = 0x45e4d0;
    f499b40(p);
}

/* 0x477db0  battle_labels_draw. Ghidra FUN_00477db0.
   UNVERIFIED types: the index globals 0x2191ee0 (taken as dword) and 0x2378c77 (byte) follow their uses elsewhere. */
void f477db0(void) {
    uint32_t iVar1;
    uint32_t idx = M32(0x2191ee0);
    uint32_t k = (uint32_t)M8(0x2378c77) * 0x144u + idx;

    iVar1 = (((uint32_t)M16(0x51a644 + M32(0x2191e70) * 2) != 0x280u) ? 1u : 0u) * 4u + 0x10u;
    f438f80();
    f4a23b0(0xffffffffu);
    f4a2430(M32(0x21e7130));
    f4a2550(3);
    f4a1f00(M32(0x51a634) >> 1, M32(0x51d468 + M32(0x2191e74) * 4) - iVar1, M32(0x535f70));
    f4a1f00(M32(0x51a634) >> 1, M32(0x51d468 + M32(0x2191e74) * 4) + iVar1, M32(0x535f74));
    f4a2550(1);
    f4a1f00(iVar1, iVar1, M32(0x5360e8));
    f4a1f00(iVar1, iVar1 * 2, M32(0x5360ec));
    if (M32(0x239992c + k * 4) != 0xffffffffu) {
        uint32_t player = idx * 0x160cu;
        f4a2550(2);
        f4a1f00(M32(0x51a634) - iVar1, M32(0x51a638) + iVar1 * -2,
                M32(0x5359bc + (M8(0x237f488 + player) & 3u) * 4u));
        f4a23b0(M32(0x51a48c + (uint32_t)M8(0x2399948 + k) * 5u * 4u));
        f4a1f00(M32(0x51a634) - iVar1, M32(0x51a638) + iVar1 * -3, 0x237f3e0 + idx * 0x10u);
    }
    f458d70();
}
