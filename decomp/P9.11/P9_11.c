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
void f4a1fb0(uint32_t param_1);
void f4a1fc0(uint32_t param_1);
void f467350(uint32_t param_1);
void f47d240(void);
void f47c6c0(void);
uint32_t f47e890(void);
void f47e6c0(uint32_t self, int8_t flag);
void f47e8a0(uint32_t self, uint32_t n);
uint8_t f47e4c0(uint32_t self, uint32_t n, uint32_t flag);
void f4cbb10(void);
void f459cc0(uint32_t param_1, uint32_t param_2, uint32_t param_3, uint32_t param_4);
void f45a040(uint32_t param_1, uint32_t param_2, uint32_t param_3, uint32_t param_4);
void f458ae0(uint32_t p1, uint32_t p2, uint32_t p3, uint32_t p4, uint32_t p5, uint32_t p6, uint32_t p7);
void f4a1f50(uint32_t p1, uint32_t p2, uint32_t p3, uint32_t p4);
void f4a1e40(uint32_t p1, uint32_t p2, uint32_t p3, uint32_t p4, uint32_t p5, uint32_t p6);
void f4a2500(uint32_t param_1);
void f4a25c0(uint32_t p1, uint32_t p2, uint32_t p3, uint32_t p4, uint32_t p5, uint32_t p6, uint32_t p7, uint32_t p8);
uint32_t f4a2100(uint32_t p1, uint32_t p2);
uint32_t f4b8183(uint32_t p1, uint32_t p2);
void f4b8de7(uint32_t p1, uint32_t p2, uint32_t p3);
uint32_t f4b8d22(uint32_t p1);
void f4b7f9c(uint32_t p1);
void f4d2e04(void);
void f4d0315(uint32_t p1, uint32_t p2, uint32_t p3);

/* the Ghidra arithmetic is 32-bit: S() reads a value as signed; CUR4 is DAT_02191e74 * 4 (the current player's dword offset) */
#define S(x) ((int32_t)(x))
#define CUR4 (M32(0x2191e74u) * 4u)
/* PT(b): the current player's dword of the per-player table at b; PS(b): the same, signed */
#define PT(b) M32((b) + CUR4)
#define PS(b) S(M32((b) + CUR4))
void f465e20(uint32_t p1, uint32_t p2, uint32_t p3, uint32_t p4);
void f466090(uint32_t p1, uint32_t p2, uint32_t p3, uint32_t p4);
void f47c600(uint32_t p1, uint32_t p2, uint32_t p3, uint32_t p4);
void f499c20(void);
void f473730(void);
uint32_t f49af30(void);
uint32_t f4d2b3f(uint32_t p1);
void f4b925e(uint32_t p1, uint32_t p2, uint32_t p3, uint32_t p4, uint32_t p5);
/* CRT _malloc (library, not in this module): the harness supplies the arena block */
uint32_t lib_malloc(uint32_t p1);
void f467760(uint32_t p1, uint32_t p2);

uint32_t f466430();
uint32_t f49d590();
uint32_t f49ac70();
void f47ddc0(uint32_t self, uint32_t p);
/* 0x468880  Ghidra FUN_00468880 : the "take this seat" button of a player row on the multiplayer screen.
   Body shared with 0x4688b4, which is an entry into the middle of this function. */
static void take_seat(int32_t row, uint32_t selected) {
#define WIN M32(0x2219b3cu)
#define SUB M32(WIN + 0x24u)
    uint32_t items, r = (uint32_t)row * 4u;
    f49d590((uint32_t)row);
    M32(M32(0x52dcb4u) + M32(WIN + 4u) * 4u + 0xb0u) = 1;
    f49ac70((uint32_t)row);
    f473140(M32(0x535e2cu), 0x2219b58u + (M32(WIN + 4u) - 6u) * 0x48u);
    M32(WIN + 0x20u) = selected;
    M32(SUB + 0x10u) = 0xc;
    M32(SUB + 0x1cu) = (uint32_t)((MI32(0x52c540u + M32(0x2191e74u) * 4u) - 4) / 0xf);
    M8(M32(M32(0x52dcb4u) + r + 0x100u)) = 1;
    items = M32(SUB + 4u);
    f47ddc0(items + 0x10u, M32(0x535ee8u));
    M32(WIN + 0x1cu) = M32(0x52c540u + M32(0x2191e74u) * 4u);
    M32(WIN + 8u) = 2;
    f47ddc0(M32(SUB + 4u), M32(0x535e2cu));
    M32(M32(M32(0x52dcb4u) + r + 0xf0u) + 8u) = 0;
    M32(M32(M32(0x52dcb4u) + r + 0x110u) + 8u) = 0;
    M32(M32(M32(0x52dcb4u) + r + 0x120u) + 8u) = 0;
    M32(M32(M32(0x52dcb4u) + r + 0x134u) + 8u) = 0;
    M8(M32(0x52dcb4u) + 1u) = 1;
#undef WIN
#undef SUB
}

void f468880(void) {
    int32_t row = (int32_t)(M32(M32(0x2219b3cu) + 4u) - 6u);
    if (M32(0x21e7154u) == 0) {
        M32(0x2219b3cu) = 0;
        f466430(0);
        return;
    }
    take_seat(row, 0);
}

/* 0x4688b4  Ghidra FUN_004688b4 : an entry inside 0x468880 that Ghidra lists as its own function. It
   takes the row in param_2 and the selected entry in EDI (0 on the only path through 0x468880). */
void f4688b4(uint32_t param_1, int32_t param_2) {
    (void)param_1;
    take_seat(param_2, 0);
}

/* lobby_slot_set_name. Ghidra FUN_00468b20. Copies the string at param_2 into the name string of slot param_1.
   The string object: buffer +4, length +8, capacity +0xc (the string class of the game). */
static void str_assign(uint32_t obj, uint32_t src) {
    uint32_t uVar5 = 0xffffffffu;
    uint32_t pcVar7 = src;
    uint32_t uVar6;
    uint32_t uVar7;
    uint8_t cVar4 = 0;

    do {
        if (uVar5 == 0) break;
        uVar5--;
        cVar4 = M8(pcVar7);
        pcVar7++;
    } while (cVar4 != 0);
    uVar6 = ~uVar5 - 1;
    uVar7 = f47e890();
    if (uVar7 < uVar6) {
        f4cbb10();
    }
    {
        uint32_t iVar2 = M32(obj + 4);
        if (iVar2 == 0 || (cVar4 = M8(iVar2 - 1)) == 0 || cVar4 == 0xff) {
            if (uVar6 != 0) {
                if (0x1f < M32(obj + 0xc) || M32(obj + 0xc) < uVar6) {
                    f47e6c0(obj, 1);
                    goto L_reallocate;
                }
                goto L_copy;
            }
            f47e6c0(obj, 1);
        } else if (uVar6 == 0) {
            M8(iVar2 - 1) = (uint8_t)(cVar4 - 1);
            f47e6c0(obj, 0);
        } else {
L_reallocate:
            f47e8a0(obj, uVar6);
L_copy:
            {
                uint32_t dst = M32(obj + 4);
                uint32_t s = src;
                uint32_t k;
                for (k = uVar6 >> 2; k != 0; k--) {
                    M32(dst) = M32(s);
                    s += 4;
                    dst += 4;
                }
                for (k = uVar6 & 3; k != 0; k--) {
                    M8(dst) = M8(s);
                    s += 1;
                    dst += 1;
                }
            }
            M32(obj + 8) = uVar6;
            M8(M32(obj + 4) + uVar6) = 0;
        }
    }
}

void f468b20(int32_t param_1, uint32_t param_2) {
    uint32_t slot = (uint32_t)param_1;
    uint32_t pb = M32(0x52dcb4);
    uint32_t uVar5;
    uint32_t iVar1;
    uint8_t cVar4 = 0;

    M32(pb + slot * 4 + 200) = 0;
    if (M32(0x21e7154) != 1) {
        iVar1 = M32(M32(M32(pb + slot * 4 + 0x100) + 0x24) + 4);
        str_assign(iVar1, param_2);
        M32(M32(M32(pb + slot * 4 + 0x100) + 0x24) + 0x10) = 1;
        M32(M32(M32(pb + slot * 4 + 0x100) + 0x24) + 0x1c) = 1;
        M8(M32(pb + slot * 4 + 0x100)) = 0;
    } else {
        uint32_t k;
        uint32_t pcVar8;
        uint32_t s;

        uVar5 = 0xffffffffu;
        iVar1 = M32(M32(M32(pb + slot * 4 + 0x100) + 0x24) + 4);
        s = 0x535e14;
        do {
            if (uVar5 == 0) break;
            uVar5--;
            cVar4 = M8(s);
            s++;
        } while (cVar4 != 0);
        uVar5 = ~uVar5 - 1;
        cVar4 = f47e4c0(iVar1 + 0x10, uVar5, 1);
        if (cVar4 != 0) {
            pcVar8 = M32(iVar1 + 0x14);
            s = 0x535e14;
            for (k = uVar5 >> 2; k != 0; k--) {
                M32(pcVar8) = M32(s);
                s += 4;
                pcVar8 += 4;
            }
            for (k = uVar5 & 3; k != 0; k--) {
                M8(pcVar8) = M8(s);
                s += 1;
                pcVar8 += 1;
            }
            M32(iVar1 + 0x18) = uVar5;
            M8(uVar5 + M32(iVar1 + 0x14)) = 0;
        }
        iVar1 = M32(M32(M32(pb + slot * 4 + 0x100) + 0x24) + 4);
        str_assign(iVar1, param_2);
        M32(M32(M32(pb + slot * 4 + 0x100) + 0x24) + 0x10) = 2;
        M32(M32(M32(pb + slot * 4 + 0x100) + 0x24) + 0x14) = 0;
        M32(M32(M32(pb + slot * 4 + 0x100) + 0x24) + 0x1c) = 2;
        M8(M32(pb + slot * 4 + 0x100)) = 0;
    }
    M32(M32(pb + slot * 4 + 0x100) + 0x20) = 0;
    M32(M32(pb + slot * 4 + 0x100) + 0x1c) = 0x22;
    M32(M32(pb + slot * 4 + 0xf0) + 8) = 3;
    M32(M32(pb + slot * 4 + 0x110) + 8) = 3;
    M32(M32(pb + slot * 4 + 0x120) + 8) = 3;
    M32(M32(pb + slot * 4 + 0x134) + 8) = 3;
    M8(0x2219b84 + slot * 0x12) = 1;
    M8(pb + 1) = 1;
}

/* 0x468e20  Ghidra FUN_00468e20  reference: functions/0x468e20.c */
/* lobby_choices_store. Ghidra FUN_00468e20. Copies the choices of the lobby options into the slot table at
   0x2219b95 and sets the per-slot state bytes at 0x2219bdf. The gotos keep Ghidra's control flow. */
void f468e20(void) {
    uint32_t pb;
    uint32_t puVar6;
    uint32_t puVar1;
    uint32_t puVar2;
    uint32_t pcVar3;
    uint32_t piVar4;
    int32_t iVar5;

    pb = M32(0x52dcb4);
    if (pb != 0) {
        M32(pb + 0xb0) = M32(M32(pb + 0xe8) + 0x20);
        M32(pb + 0xac) = M32(M32(pb + 0xec) + 0x20);
        puVar6 = pb;
        puVar1 = 0x2219b95;
        piVar4 = pb + 0x120;
        do {
            puVar2 = puVar1 + 0x48;
            M8(puVar1 + 4) = M8(M32(piVar4 - 0x30) + 0x20);
            M8(puVar1) = M8(M32(piVar4) + 0x20);
            M8(puVar1 + 6) = M8(M32(piVar4 + 0x14) + 0x20);
            puVar1 = puVar2;
            piVar4 += 4;
        } while (puVar2 < 0x2219cb5);

        iVar5 = 0x114;
        pcVar3 = 0x2219bdf;
        do {
            if (M32(0x2191e90) == 0 && M32(0x2191e94) == 0) {
                if (M32(pcVar3 - 0x13) == 0) {
                    if (1 < S(M32(M32(puVar6 + iVar5 - 0x10) + 0x20))) {
                        if (M8(pcVar3) == 0xff) {
                            M32(M32(puVar6 + iVar5) + 0x20) = 0;
                            puVar6 = pb;
                        }
                        M8(pcVar3) = (uint8_t)(M8(M32(puVar6 + iVar5 - 0x10) + 0x20) - 2);
                        goto LAB_00468f31;
                    }
                    M8(pcVar3) = 0xff;
                    if (S(M32(M32(puVar6 + iVar5 - 0x10) + 0x20)) != 1) goto LAB_00468f21;
                    M8(pcVar3 - 1) = 0xff;
                }
            } else if (M32(pcVar3 - 0x13) == 0) {
                if (S(M32(M32(puVar6 + iVar5 - 0x10) + 0x20)) < 1) {
                    M8(pcVar3) = 0xff;
LAB_00468f21:
                    M8(pcVar3 - 1) = 0;
                } else {
                    if (M8(pcVar3) == 0xff) {
                        M32(M32(puVar6 + iVar5) + 0x20) = 0;
                        puVar6 = pb;
                    }
                    M8(pcVar3) = (uint8_t)(M8(M32(puVar6 + iVar5 - 0x10) + 0x20) - 1);
LAB_00468f31:
                    M8(pcVar3 - 1) = M8(M32(puVar6 + iVar5) + 0x20);
                }
            } else if (M32(0x2191e94) != 0) {
                M8(pcVar3) = 0xfe;
                goto LAB_00468f31;
            }
            iVar5 += 4;
            pcVar3 += 0x48;
        } while (iVar5 < 0x120);
        M8(puVar6 + 1) = 1;
    }
}

/* 0x4692f0  Ghidra FUN_004692f0  reference: functions/0x4692f0.c */
/* dropdown_add_rows. Ghidra FUN_004692f0. Adds one row object per entry of the list at +0x2c. */
void f4692f0(int32_t param_1, uint32_t param_2) {
    uint32_t p1 = (uint32_t)param_1;
    uint32_t i = 0;
    int32_t off = 0;
    uint32_t row;

    if ((int32_t)M32(M32(p1 + 0x24) + 0x1c) > 0) {
        do {
            row = f499af0();
            M32(row) = 1;
            M32(row + 0x2c) = i;
            M32(row + 0x10) = M32(p1 + 0xc) + 3;
            M32(row + 0x14) = M32(p1 + 0x18) + (uint32_t)off + M32(p1 + 0x10);
            M32(row + 0x18) = (M32(p1 + 0x14) - M32(0x520160)) + M32(0x520158);
            M32(row + 0x1c) = 0xf;
            M32(row + 0x20) = 0;
            M32(row + 0x24) = 0;
            M32(row + 0x28) = 0;
            M32(row + 4) = 3;
            M32(row + 0x48) = 0x468f60;
            M32(row + 0x40) = 0x4664b0;
            M32(row + 0x30) = param_2;
            M8(row + 0x39) = 0x4b;
            f499b40(row);
            off += 0xf;
            M32(M32(p1 + 0x2c) + i * 4) = row;
            i++;
        } while ((int32_t)i < (int32_t)M32(M32(p1 + 0x24) + 0x1c));
    }
}

/* 0x4693a0  Ghidra FUN_004693a0  reference: functions/0x4693a0.c */
/* dropdown_create. Ghidra FUN_004693a0. Creates the two row-list objects of a drop down, then fills the rows. */
void f4693a0(int32_t param_1, uint32_t param_2) {
    uint32_t p1 = (uint32_t)param_1;
    uint32_t a;
    uint32_t b;

    a = f499af0();
    M32(a) = 1;
    M32(a + 0x2c) = M32(p1 + 4);
    M32(a + 0x10) = M32(p1 + 0xc);
    M32(a + 0x14) = M32(p1 + 0x10);
    M32(a + 0x18) = M32(p1 + 0x14);
    M32(a + 0x1c) = M32(0x52032c) - M32(0x520324);
    M32(a + 0x20) = 0;
    M32(a + 0x24) = 0;
    M32(a + 0x28) = 0;
    M32(a + 0x44) = 0;
    M32(a + 0x48) = 0x4686e0;
    M32(a + 0x40) = 0x468530;
    M32(a + 0x30) = param_2;
    M8(a + 0x39) = 0x4a;
    f499b40(a);
    M32(p1 + 0x30) = a;

    b = f499af0();
    /* UNVERIFIED: the index 0x52031c is taken as a dword (element of 0x21920e8, undefined4 array) */
    M32(b) = (M32(p1 + 8) == 0) ? 1u : 0u;
    M32(b + 0x2c) = M32(p1 + 4);
    M32(b + 0x10) = (M32(p1 + 0xc) - M32(0x520328)) + M32(0x520320) + M32(p1 + 0x14);
    M32(b + 0x14) = M32(p1 + 0x10);
    M32(b + 0x18) = M32(0x520328) - M32(0x520320);
    M32(b + 0x1c) = M32(0x52032c) - M32(0x520324);
    M32(b + 0x20) = M32(0x21920e8 + M32(0x52031c) * 4);
    M32(b + 0x24) = M32(0x520320);
    M32(b + 0x28) = M32(0x520324);
    M32(b + 0x44) = 0;
    M32(b + 0x48) = 0x4686e0;
    M32(b + 0x40) = 0x468530;
    M32(b + 0x30) = param_2;
    M8(b + 0x39) = 0x4a;
    f499b40(b);
    M32(p1 + 0x28) = b;
    f4692f0(param_1, param_2);
}

uint32_t f42e000();
uint32_t f49d710();
uint32_t f47cc20();
uint32_t f47e1f0();
uint32_t f47e060();
/* 0x4694c0  Ghidra FUN_004694c0 : takes the typed keys into the chat input line (CString at
   object+0xd8); Return sends the line, Backspace removes the last character, at most 254 characters. */
void f4694c0(void) {
    const uint32_t tmp = 0x26f0100u;
    char c;
    if (M32(M32(0x52dcb4u) + 8u) == 0) return;
    while ((c = (char)f42e000()) != 0) {
        uint32_t obj = M32(0x52dcb4u), str = obj + 0xd8u, len = M32(str + 8u);
        if (c == '\r') {
            uint32_t d = M32(str + 4u);
            f49d710(d != 0 ? d : 0x4ededcu);
            d = M32(M32(0x52dcb4u) + 0xdcu);
            f47cc20(M32(0x221d384u), d != 0 ? d : 0x4ededcu);
            f47e6c0(tmp, 0);
            f47e1f0(M32(0x52dcb4u) + 0xd8u, tmp, 0, 0xffffffffu);
            f47e6c0(tmp, 1);
        } else if (c == '\b') {
            if (len != 0) {
                f47e1f0(str, f47e060(str, tmp, 0, len - 1u), 0, 0xffffffffu);
                f47e6c0(tmp, 1);
            }
        } else if (len < 0xfe) {
            if (f47e4c0(str, len + 1u, 0) != 0) {
                M8(M32(str + 4u) + M32(str + 8u)) = (uint8_t)c;
                M32(str + 8u) = len + 1u;
                M8(M32(str + 4u) + len + 1u) = 0;
            }
        }
    }
}

/* 0x4696e0  Ghidra FUN_004696e0  reference: functions/0x4696e0.c */
/* list_frame_draw. Ghidra FUN_004696e0. Draws the frame lines of a list for the current player (CUR4). */
void f4696e0(void) {
    int32_t iVar1;
    int32_t iVar2;

    f4a2500(M32(0x21920e8 + M32(0x5202b8) * 4));
    iVar1 = (int32_t)CUR4;
    iVar2 = S(M32(0x52c408 + iVar1)) + 9;
    if (iVar2 <= S(M32(0x52c438 + iVar1)) - S(M32(0x5202c4)) + S(M32(0x52c408 + iVar1)) - 0x12 + S(M32(0x5202bc))) {
        do {
            f4a1e40(M32(0x5202bc), M32(0x5202c0), (uint32_t)iVar2, M32(0x52c420 + iVar1) - 7,
                    M32(0x5202c4) - M32(0x5202bc), M32(0x5202c8) - M32(0x5202c0));
            f4a1e40(M32(0x520294), M32(0x520298), (uint32_t)iVar2, M32(0x52c420 + CUR4) - 0x6b,
                    M32(0x52029c) - M32(0x520294), M32(0x5202a0) - M32(0x520298));
            iVar2 += S(M32(0x5202c4)) - S(M32(0x5202bc));
            iVar1 = (int32_t)CUR4;
        } while (iVar2 <= S(M32(0x52c438 + iVar1)) + S(M32(0x52c408 + iVar1)) - S(M32(0x5202c4)) - 0x12 + S(M32(0x5202bc)));
    }
    iVar2 = S(M32(0x52c438 + CUR4)) + S(M32(0x52c408 + CUR4)) - S(M32(0x5202c4)) - 0x12 + S(M32(0x5202bc));
    f4a1e40(M32(0x5202bc), M32(0x5202c0), (uint32_t)iVar2, M32(0x52c420 + CUR4) - 7,
            M32(0x5202c4) - M32(0x5202bc), M32(0x5202c8) - M32(0x5202c0));
    f4a1e40(M32(0x520294), M32(0x520298), (uint32_t)iVar2, M32(0x52c420 + CUR4) - 0x6b,
            M32(0x52029c) - M32(0x520294), M32(0x5202a0) - M32(0x520298));
    f4a1e40(M32(0x520258), M32(0x52025c), S(M32(0x52c408 + CUR4)) + 7, M32(0x52c420 + CUR4) - 8,
            M32(0x520260) - M32(0x520258), M32(0x520264) - M32(0x52025c));
    f4a1e40(M32(0x52026c), M32(0x520270), S(M32(0x52c438 + CUR4)) - 0x12 + S(M32(0x52c408 + CUR4)),
            M32(0x52c420 + CUR4) - 8, M32(0x520274) - M32(0x52026c), M32(0x520278) - M32(0x520270));
    f4a1e40(M32(0x520230), M32(0x520234), S(M32(0x52c408 + CUR4)) + 7, M32(0x52c420 + CUR4) - 0x6b,
            M32(0x520238) - M32(0x520230), M32(0x52023c) - M32(0x520234));
    f4a1e40(M32(0x520244), M32(0x520248), S(M32(0x52c438 + CUR4)) - 0x12 + S(M32(0x52c408 + CUR4)),
            M32(0x52c420 + CUR4) - 0x6b, M32(0x52024c) - M32(0x520244), M32(0x520250) - M32(0x520248));
    iVar1 = (int32_t)CUR4;
    iVar2 = S(M32(0x52c420 + iVar1)) - 0x68;
    if (iVar2 <= S(M32(0x52c420 + iVar1)) - S(M32(0x5202b4)) - 7 + S(M32(0x5202ac))) {
        do {
            f4a1e40(M32(0x520280), M32(0x520284), S(M32(0x52c408 + iVar1)) + 7, (uint32_t)iVar2,
                    M32(0x520288) - M32(0x520280), M32(0x52028c) - M32(0x520284));
            f4a1e40(M32(0x5202a8), M32(0x5202ac), S(M32(0x52c438 + CUR4)) - 0x11 + S(M32(0x52c408 + CUR4)),
                    (uint32_t)iVar2, M32(0x5202b0) - M32(0x5202a8), M32(0x5202b4) - M32(0x5202ac));
            iVar2 += S(M32(0x5202b4)) - S(M32(0x5202ac));
            iVar1 = (int32_t)CUR4;
        } while (iVar2 <= S(M32(0x52c420 + iVar1)) - S(M32(0x5202b4)) - 7 + S(M32(0x5202ac)));
    }
    iVar2 = S(M32(0x52c420 + CUR4)) - S(M32(0x5202b4)) - 7 + S(M32(0x5202ac));
    f4a1e40(M32(0x520280), M32(0x520284), S(M32(0x52c408 + CUR4)) + 7, (uint32_t)iVar2,
            M32(0x520288) - M32(0x520280), M32(0x52028c) - M32(0x520284));
    f4a1e40(M32(0x5202a8), M32(0x5202ac), S(M32(0x52c438 + CUR4)) - 0x11 + S(M32(0x52c408 + CUR4)),
            (uint32_t)iVar2, M32(0x5202b0) - M32(0x5202a8), M32(0x5202b4) - M32(0x5202ac));
}

/* 0x469ab0  Ghidra FUN_00469ab0  reference: functions/0x469ab0.c */
/* lobby_option_marks_update (name from the explanation: option buttons). Ghidra FUN_00469ab0. For each pair of
   setting and marker object: the marker's state (+4) becomes 3 while the setting has its trigger value, and goes
   back from 3 to 0 otherwise. Objects are read from the options block (pb). */
static void mark3(uint32_t obj, int cond) {
    if (cond) {
        M32(obj + 4) = 3;
    } else if (M32(obj + 4) == 3) {
        M32(obj + 4) = 0;
    }
}

void f469ab0(void) {
    uint32_t pb = M32(0x52dcb4);

    mark3(M32(pb + 0x1c4), M32(pb + 0x160) == 0);
    mark3(M32(pb + 0x1e8), (S(M32(pb + 0x164)) + S(M32(pb + 0x160)) == 8) || S(M32(pb + 0x160)) == 5);
    mark3(M32(pb + 0x1c8), M32(pb + 0x164) == 0);
    mark3(M32(pb + 0x1ec), (S(M32(pb + 0x160)) + S(M32(pb + 0x164)) == 8) || S(M32(pb + 0x164)) == 5);
    mark3(M32(pb + 0x1cc), M32(pb + 0x168) == 0);
    mark3(M32(pb + 0x1f0), M32(pb + 0x168) == 0xc);
    mark3(M32(pb + 0x1d0), M32(pb + 0x16c) == 0);
    mark3(M32(pb + 0x1f4), M32(pb + 0x16c) == 10);
    mark3(M32(pb + 0x1d4), M32(pb + 0x174) == 0);
    mark3(M32(pb + 0x1f8), M32(pb + 0x174) == 20000);
    if (M32(0x2191e94) == 0) {
        mark3(M32(pb + 0x1d8), M32(pb + 0x178) == 0);
        mark3(M32(pb + 0x1fc), M32(pb + 0x178) == 5);
        if (M32(0x2191e94) == 0) {
            mark3(M32(pb + 0x1dc), M32(pb + 0x180) == 5);
            mark3(M32(pb + 0x200), M32(pb + 0x180) == 0xf0);
        }
    }
    mark3(M32(pb + 0x1e0), M32(pb + 0x170) == 0);
    mark3(M32(pb + 0x204), M32(pb + 0x170) == 8);
    mark3(M32(pb + 0x1e4), M32(pb + 0x17c) == 0);
    if (M32(pb + 0x17c) == 5) {
        M32(M32(pb + 0x208) + 4) = 3;
        return;
    }
    if (M32(M32(pb + 0x208) + 4) == 3) {
        M32(M32(pb + 0x208) + 4) = 0;
    }
}

/* 0x469da0  Ghidra FUN_00469da0  reference: functions/0x469da0.c */
/* match_option_table_fill. Ghidra FUN_00469da0. Fills the 4 option slots (pointers at pb+0xf0..0xfc) from the
   option bytes at 0x2219b9b (stride 0x48). Each slot has a value dword at +0x20 and the strings at +0x24.
   Byte 0xfe marks a string option, 0x80..0xfd a value option, 0xff an empty option. Sets the state flags
   (+8) of the option objects; flag 3 = hidden/locked, 2 = selectable, 1 = chosen, 0 = plain. */
static void str_assign_r(uint32_t obj, uint32_t src);

static void flag_to2(uint32_t obj) {
    if (M32(obj + 8) == 0 || M32(obj + 8) == 3) {
        M32(obj + 8) = 2;
    }
}

void f469da0(void) {
    uint32_t pb = M32(0x52dcb4);
    uint32_t iv;
    uint32_t i;
    uint32_t B;
    uint32_t bVar1;
    uint32_t iVar3;
    uint32_t k;
    uint32_t cv;
    uint32_t u11;
    uint32_t p;

    if (pb == 0) {
        return;
    }
    i = 0;
    iv = 0xf0;
    B = 0x2219b9b;
    M32(M32(pb + 0xec) + 0x20) = M32(pb + 0xac);
    M32(M32(pb + 0xe8) + 0x20) = M32(pb + 0xb0);
    do {
        M32(M32(pb + iv) + 0x20) = (uint32_t)(int32_t)(int8_t)M8(B - 2);
        M32(M32(pb + iv + 0x44) + 0x20) = M8(B);
        M32(M32(pb + iv + 0x30) + 0x20) = (uint32_t)(int32_t)(int8_t)M8(B - 6);
        bVar1 = M8(B - 4);
        if (bVar1 == 0xfe) {
            /* string option: name at 0x535f58 into the first string, label from the table into the second */
            iVar3 = M32(M32(M32(pb + iv + 0x10) + 0x24) + 4);
            str_assign_r(iVar3, 0x535f58);
            M32(M32(pb + iv + 0x10) + 0x20) = 0;
            iVar3 = M32(M32(M32(pb + iv + 0x20) + 0x24) + 4);
            str_assign_r(iVar3 + 0x40, B - 0x43);
            M32(M32(pb + iv + 0x20) + 0x20) = 4;
            M32(M32(pb + iv + 0x20) + 8) = 3;
            if (i != M32(0x221d384)) {
                M32(M32(pb + iv + 0x30) + 8) = 3;
            }
            if (M32(0x21e7154) == 1) {
                if (M8(0x2219b8c + M32(0x221d384) * 0x12) == 1) {
                    M32(M32(pb + iv) + 8) = 3;
                    M32(M32(pb + iv + 0x44) + 8) = 3;
                } else {
                    flag_to2(M32(pb + iv));
                    flag_to2(M32(pb + iv + 0x44));
                }
            } else {
                M32(M32(pb + iv) + 8) = 3;
                M32(M32(pb + iv + 0x44) + 8) = 3;
            }
        } else if ((int8_t)bVar1 < 0) {
            if (bVar1 != 0xff || M8(B - 5) != 0xff) {
                /* text option: the string from 0x535e2c */
                iVar3 = M32(M32(M32(pb + iv + 0x10) + 0x24) + 4);
                str_assign_r(iVar3, 0x535e2c);
                M32(M32(pb + iv + 0x10) + 0x20) = 0;
                M32(M32(pb + iv) + 8) = 0;
                M32(M32(pb + iv + 0x44) + 8) = 0;
                M32(M32(pb + iv + 0x30) + 8) = 0;
                M32(M32(pb + iv + 0x20) + 8) = 0;
            } else {
                M32(M32(pb + iv + 0x10) + 0x20) = 1;
                M32(M32(pb + iv) + 8) = 0;
                M32(M32(pb + iv + 0x44) + 8) = 0;
                M32(M32(pb + iv + 0x30) + 8) = 0;
                M32(M32(pb + iv + 0x20) + 8) = 0;
            }
        } else {
            M32(M32(pb + iv + 0x10) + 0x20) = bVar1 + 2;
            M32(M32(pb + iv + 0x20) + 0x20) = (uint32_t)(int32_t)(int8_t)M8(B - 5);
            if (M32(0x21e7154) == 1) {
                if (M8(0x2219b8c + M32(0x221d384) * 0x12) == 1) {
                    M32(M32(pb + iv) + 8) = 3;
                    M32(M32(pb + iv + 0x44) + 8) = 3;
                    M32(M32(pb + iv + 0x30) + 8) = 3;
                } else {
                    flag_to2(M32(pb + iv));
                    flag_to2(M32(pb + iv + 0x44));
                    flag_to2(M32(pb + iv + 0x20));
                    flag_to2(M32(pb + iv + 0x30));
                }
            } else {
                M32(M32(pb + iv) + 8) = 3;
                M32(M32(pb + iv + 0x44) + 8) = 3;
                M32(M32(pb + iv + 0x20) + 8) = 3;
                M32(M32(pb + iv + 0x30) + 8) = 3;
            }
        }
        iv += 4;
        i++;
        B += 0x48;
    } while (iv < 0x100);

    if (M32(pb + 0x10) == 4 && M32(0x21e7154) == 1 && M8(0x2219b8c + M32(0x221d384) * 0x12) == 0) {
        iv = 0x184;
        do {
            M32(M32(pb + iv)) = 0;
            iv += 4;
        } while (iv < 0x198);
        iv = 0x1e8;
        do {
            M32(M32(pb + iv - 0x24)) = 3;
            M32(M32(pb + iv)) = 3;
            iv += 4;
        } while (iv < 0x1f8);
        f469ab0();
    }

    if (M32(pb + 0x10) == 4) {
        M32(M32(M32(pb + 0xe8) + 0x28)) = 0;
        M32(M32(M32(pb + 0xe8) + 0x30)) = 1;
        M32(M32(M32(pb + 0xe8) + 0x30) + 4) = 0;
    } else {
        M32(M32(M32(pb + 0xe8) + 0x28)) = 1;
        M32(M32(M32(pb + 0xe8) + 0x30)) = 1;
        M32(M32(M32(pb + 0xe8) + 0x30) + 4) = 3;
    }

    cv = 0;
    if (M32(0x21e7154) == 1) {
        for (k = 0; k < 0xf; k++) {
            switch (k) {
            case 0: cv = M8(pb + 0x14d); break;
            case 1: cv = M8(pb + 0x150); break;
            case 2: cv = M8(pb + 0x152); break;
            case 3: cv = M8(pb + 0x154); break;
            case 4: cv = M8(pb + 0x156); break;
            case 5: cv = M8(pb + 0x149); break;
            case 6: cv = M8(pb + 0x14b); break;
            case 7: cv = M8(pb + 0x14e); break;
            case 8: cv = M8(pb + 0x151); break;
            case 9: cv = M8(pb + 0x153); break;
            case 10: cv = M8(pb + 0x155); break;
            case 11: cv = M8(pb + 0x157); break;
            case 12: cv = M8(pb + 0x148); break;
            case 13: cv = M8(pb + 0x14a); break;
            case 14: cv = M8(pb + 0x14c); break;
            }
            u11 = M32(0x5203b0);
            if ((uint8_t)cv == 0) {
                u11 = M32(0x5203c4);
            }
            M32(M32(pb + k * 4 + 0x184) + 0x28) = u11;
        }
        if (M8(0x2219b8c + M32(0x221d384) * 0x12) == 1) {
            iv = 0x104;
            p = 0x2219bcc;
            do {
                iVar3 = M32(pb + iv);
                if (M32(p) == 0) {
                    M32(iVar3 + 8) = 3;
                } else if (M32(iVar3 + 8) != 1) {
                    M32(iVar3 + 8) = 2;
                }
                iv += 4;
                p += 0x48;
            } while (iv < 0x110);
        }
    }
}

/* 0x46a5c0  Ghidra FUN_0046a5c0  reference: functions/0x46a5c0.c */
/* match_option_labels_draw. Ghidra FUN_0046a5c0. Draws the labels of the match options for the current player.
   The highlight (hiA/hiB) is drawn only in the second setup (2191e94 == 1 and option 0x10 == 4). */
static void hi_a(uint32_t y) {
    f4a23b0(0xff8c8c8c);
    f4a2500(M32(0x21920e8 + M32(0x5203d0) * 4));
    f4a1e40(M32(0x520370), M32(0x520374), (M32(0x52c648 + CUR4) - M32(0x52c6f0 + CUR4)) - 2,
            y, M32(0x520378) - M32(0x520370), M32(0x52037c) - M32(0x520374));
    f4a1e40(M32(0x520384), M32(0x520388), (M32(0x52c648 + CUR4) - M32(0x52038c)) - 2 + M32(0x520384),
            y, M32(0x52038c) - M32(0x520384), M32(0x520390) - M32(0x520388));
    f4a23b0(0xff282828);
}

static void hi_b(uint32_t x_src, uint32_t y) {
    f4a23b0(0xff8c8c8c);
    f4a2500(M32(0x21920e8 + M32(0x5203d0) * 4));
    f4a1e40(M32(0x5203d4), M32(0x5203d8), M32(x_src + CUR4) - 0x1e, y,
            M32(0x5203dc) - M32(0x5203d4), M32(0x5203e0) - M32(0x5203d8));
    f4a23b0(0xff282828);
}

void f46a5c0(void) {
    uint32_t pb = M32(0x52dcb4);
    int32_t iVar1 = S(M32(0x52c618 + CUR4));
    uint32_t uVar2;
    int hl;

    f4a2430(M32(0x21e7130));
    f4a2550(1);
    f4a23b0(0xff000000);
    f4a1f00(M32(0x52c648 + CUR4), (uint32_t)iVar1, M32(0x535ec8));
    f4a1f00(M32(0x52c690 + CUR4), (uint32_t)iVar1, M32(0x535ec4));
    if ((M8(pb + 3) == 0 && S(M32(pb + 0x10)) != 4) || M8(0x2219b8c + M32(0x221d384) * 0x12) == 1) {
        f4a1f00(M32(0x52c600 + CUR4), (uint32_t)iVar1, M32(0x535e30));
    }
    if (M8(pb + 3) == 0) {
        uVar2 = M32(0x535eb4);
        if (S(M32(pb + 0x160)) == 1) uVar2 = M32(0x5358b0);
        f4a1f00(M32(0x52c6c0 + CUR4), (uint32_t)iVar1 + 0x17, uVar2);
    }
    hl = (M32(0x2191e94) == 1 && S(M32(pb + 0x10)) == 4);
    if (hl) hi_a((uint32_t)iVar1 + 0x17);
    f4a1f00(M32(0x52c648 + CUR4), (uint32_t)iVar1 + 0x17, M32(0x535ebc));
    f4a23b0(0xff000000);
    f4a1f00(M32(0x52c690 + CUR4), (uint32_t)iVar1 + 0x19, M32(0x535eb8));

    if (M8(pb + 3) == 0) {
        uVar2 = M32(0x535eb0);
        if (S(M32(pb + 0x164)) == 1) uVar2 = M32(0x5358e0);
        f4a1f00(M32(0x52c6c0 + CUR4), (uint32_t)iVar1 + 0x2e, uVar2);
    }
    if (hl) hi_a((uint32_t)iVar1 + 0x2e);
    f4a1f00(M32(0x52c648 + CUR4), (uint32_t)iVar1 + 0x2e, M32(0x535eac));
    f4a23b0(0xff000000);
    f4a1f00(M32(0x52c6a8 + CUR4), (uint32_t)iVar1 + 0x32, M32(0x535ea8));

    if (M8(pb + 3) == 0) {
        uVar2 = M32(0x535ea4);
        if (S(M32(pb + 0x168)) == 1) uVar2 = M32(0x535870);
        f4a1f00(M32(0x52c6c0 + CUR4), (uint32_t)iVar1 + 0x45, uVar2);
    }
    f4a1f00(M32(0x52c660 + CUR4), (uint32_t)iVar1 + 0x45, M32(0x535ea0));
    if (hl) hi_b(0x52c6a8, (uint32_t)iVar1 + 0x4b);
    f4a1f00(M32(0x52c6a8 + CUR4), (uint32_t)iVar1 + 0x4b, M32(0x535e8c));
    f4a23b0(0xff000000);

    if (M8(pb + 3) == 0) {
        uVar2 = M32(0x535e94);
        if (S(M32(pb + 0x16c)) == 1) uVar2 = M32(0x535e98);
        f4a1f00(M32(0x52c6c0 + CUR4), (uint32_t)iVar1 + 0x5c, uVar2);
    }
    f4a1f00(M32(0x52c660 + CUR4), (uint32_t)iVar1 + 0x5c, M32(0x535e90));
    if (hl) hi_b(0x52c6a8, (uint32_t)iVar1 + 100);
    f4a1f00(M32(0x52c6a8 + CUR4), (uint32_t)iVar1 + 100, M32(0x535e9c));
    f4a23b0(0xff000000);

    if (M8(pb + 3) == 0) {
        f4a1f00(M32(0x52c600 + CUR4) + 0x1e, (uint32_t)iVar1 + 0x73, M32(0x535888));
    }
    f4a1f00(M32(0x52c660 + CUR4), (uint32_t)iVar1 + 0x73, M32(0x535e84));
    if (M8(pb + 3) == 0) {
        f4a1f00(M32(0x52c600 + CUR4) + 0x1e, (uint32_t)iVar1 + 0x8a, M32(0x535878));
    }
    f4a1f00(M32(0x52c660 + CUR4), (uint32_t)iVar1 + 0x8a, M32(0x535e80));
    if (M8(pb + 3) == 0) {
        f4a1f00(M32(0x52c600 + CUR4) + 0x1e, (uint32_t)iVar1 + 0xa1, M32(0x535880));
    }
    if (hl) hi_b(0x52c678, (uint32_t)iVar1 + 0xa1);
    f4a1f00(M32(0x52c678 + CUR4), (uint32_t)iVar1 + 0xa1, M32(0x535e7c));
    f4a23b0(0xff000000);

    if (M8(pb + 3) == 0) {
        f4a1f00(M32(0x52c600 + CUR4) + 0x1e, (uint32_t)iVar1 + 0xb8, M32(0x535890));
    }
    f4a1f00(M32(0x52c678 + CUR4), (uint32_t)iVar1 + 0xb8, M32(0x535e78));
    if (M8(pb + 3) == 0) {
        f4a1f00(M32(0x52c600 + CUR4) + 0x1e, (uint32_t)iVar1 + 0xcf, M32(0x535894));
    }
    if (hl) hi_b(0x52c678, (uint32_t)iVar1 + 0xcf);
    f4a1f00(M32(0x52c678 + CUR4), (uint32_t)iVar1 + 0xcf, M32(0x53586c));
    f4a23b0(0xff000000);
    f4a23b0(0xffffffff);
}

/* 0x46adc0  Ghidra FUN_0046adc0  reference: functions/0x46adc0.c */
/* match_option_values_draw. Ghidra FUN_0046adc0. Draws the values of the match options (numbers, "min" texts and
   the on/off words) for the current player. The text is formatted into a scratch buffer (the C++ local of the
   original; the arena model has no stack, see 0x473160). Boxed drawing (0x4663a0) only in the second setup. */
#define SCRATCH_BUF (ARENA_SIZE - 64u)
void f4b8b92(uint32_t buf, uint32_t fmt, ...);
void f4663a0(uint32_t p1, uint32_t p2, uint32_t p3, uint32_t p4, uint32_t p5, uint32_t p6);

void f46adc0(void) {
    uint32_t pb = M32(0x52dcb4);
    uint32_t iVar1 = PT(0x52c618);
    uint32_t iVar2;
    uint32_t uVar3;
    uint32_t buf = SCRATCH_BUF;
#define BYTE_NOT_ME (M8(0x2219b8c + M32(0x221d384) * 0x12) == 0)
#define C1 (S(M32(pb + 0x10)) == 4 && M32(0x21e7154) == 1 && BYTE_NOT_ME)
#define C2 ((S(M32(pb + 0x10)) != 4 || M32(0x21e7154) == 0) || M8(0x2219b8c + M32(0x221d384) * 0x12) == 1)

    f4a2430(M32(0x21e7130));
    f4a2550(3);
    if (S(M32(pb + 0x10)) == 4 && M32(0x21e7154) != 0 && M8(0x2219b8c + M32(0x221d384) * 0x12) != 1) {
        uVar3 = 0xffffffffu;
    } else {
        uVar3 = 0xff000000u;
    }
    f4a23b0(uVar3);
    f4b8b92(buf, 0x5299a0, M32(pb + 0x174));
    if (C1) {
        f4663a0(PS(0x52c648) - PS(0x52c6f0) - 2, iVar1, PT(0x52c6f0), buf, M32(0x21e7134), 1);
    } else {
        f4a1f00((uint32_t)(PS(0x52c648) - 0x28), iVar1, buf);
    }
    f4b8b92(buf, 0x5299a0, M32(pb + 0x170));
    if (C1) {
        f4663a0(PS(0x52c690) - PS(0x52c6d8) - 2, iVar1, PT(0x52c6d8), buf, M32(0x21e7134), 1);
    } else {
        f4a1f00((uint32_t)(PS(0x52c690) - 0x28), iVar1, buf);
    }
    iVar2 = iVar1 + 0x17;
    if (M8(pb + 3) == 0) {
        f4b8b92(buf, 0x5299a0, M32(pb + 0x160));
        if (C1) {
            f4663a0(PT(0x52c600), iVar2, PT(0x52c6d8), buf, M32(0x21e7134), 1);
        } else {
            f4a1f00((uint32_t)(PS(0x52c6c0) - 0x14), iVar2, buf);
        }
    }
    f4b8b92(buf, 0x529ca8, M32(pb + 0x178));
    if (C1) {
        f4663a0(PS(0x52c648) - PS(0x52c6f0) - 2, iVar2, PT(0x52c6f0), buf, M32(0x21e7134), M32(0x2191e94) == 0);
    } else {
        f4a1f00((uint32_t)(PS(0x52c648) - 0x28), iVar2, buf);
    }
    f4b8b92(buf, 0x5299a0, M32(pb + 0x17c));
    if (C1) {
        f4663a0(PS(0x52c690) - PS(0x52c6d8) - 2, iVar1 + 0x19, PT(0x52c6d8), buf, M32(0x21e7134), 1);
    } else {
        f4a1f00((uint32_t)(PS(0x52c690) - 0x28), iVar1 + 0x19, buf);
    }
    iVar2 = iVar1 + 0x2e;
    if (M8(pb + 3) == 0) {
        f4b8b92(buf, 0x5299a0, M32(pb + 0x164));
        if (C1) {
            f4663a0(PT(0x52c600), iVar2, PT(0x52c6d8), buf, M32(0x21e7134), 1);
        } else {
            f4a1f00((uint32_t)(PS(0x52c6c0) - 0x14), iVar2, buf);
        }
    }
    f4b8b92(buf, 0x529ca8, M32(pb + 0x180));
    if (C1) {
        f4663a0(PS(0x52c648) - PS(0x52c6f0) - 2, iVar2, PT(0x52c6f0), buf, M32(0x21e7134), M32(0x2191e94) == 0);
    } else {
        f4a1f00((uint32_t)(PS(0x52c648) - 0x28), iVar2, buf);
    }
    if (C2) {
        uVar3 = (M8(pb + 0x148) == 0) ? M32(0x535e5c) : M32(0x535e58);
        f4b8b92(buf, uVar3);
        f4a1f00((uint32_t)(PS(0x52c6a8) - 0x14), iVar1 + 0x32, buf);
    }
    iVar2 = iVar1 + 0x45;
    if (M8(pb + 3) == 0) {
        f4b8b92(buf, 0x5299a0, M32(pb + 0x168));
        if (C1) {
            f4663a0(PT(0x52c600), iVar2, PT(0x52c6d8), buf, M32(0x21e7134), 1);
        } else {
            f4a1f00((uint32_t)(PS(0x52c6c0) - 0x14), iVar2, buf);
        }
    }
    if (C2) {
        uVar3 = (M8(pb + 0x149) == 0) ? M32(0x535e5c) : M32(0x535e58);
        f4b8b92(buf, uVar3);
        f4a1f00((uint32_t)(PS(0x52c660) - 0x14), iVar2, buf);
    }
    if (C2) {
        uVar3 = (M8(pb + 0x14a) == 0) ? M32(0x535e5c) : M32(0x535e58);
        f4b8b92(buf, uVar3);
        f4a1f00((uint32_t)(PS(0x52c6a8) - 0x14), iVar1 + 0x4b, buf);
    }
    iVar2 = iVar1 + 0x5c;
    if (M8(pb + 3) == 0) {
        f4b8b92(buf, 0x5299a0, M32(pb + 0x16c));
        if (C1) {
            f4663a0(PT(0x52c600), iVar2, PT(0x52c6d8), buf, M32(0x21e7134), 1);
        } else {
            f4a1f00((uint32_t)(PS(0x52c6c0) - 0x14), iVar2, buf);
        }
    }
    if (C2) {
        uVar3 = (M8(pb + 0x14b) == 0) ? M32(0x535e5c) : M32(0x535e58);
        f4b8b92(buf, uVar3);
        f4a1f00((uint32_t)(PS(0x52c660) - 0x14), iVar2, buf);
    }
    if (C2) {
        uVar3 = (M8(pb + 0x14c) == 0) ? M32(0x535e5c) : M32(0x535e58);
        f4b8b92(buf, uVar3);
        f4a1f00((uint32_t)(PS(0x52c6a8) - 0x14), iVar1 + 100, buf);
    }
    if (M8(pb + 3) == 0 && C2) {
        uVar3 = (M8(pb + 0x14d) == 0) ? M32(0x535e5c) : M32(0x535e58);
        f4b8b92(buf, uVar3);
        f4a1f00((uint32_t)(PS(0x52c600) + 8), iVar1 + 0x73, buf);
    }
    if (C2) {
        uVar3 = (M8(pb + 0x14e) == 0) ? M32(0x535e5c) : M32(0x535e58);
        f4b8b92(buf, uVar3);
        f4a1f00((uint32_t)(PS(0x52c660) - 0x14), iVar1 + 0x73, buf);
    }
    if (M8(pb + 3) == 0 && C2) {
        uVar3 = (M8(pb + 0x150) == 0) ? M32(0x535e5c) : M32(0x535e58);
        f4b8b92(buf, uVar3);
        f4a1f00((uint32_t)(PS(0x52c600) + 8), iVar1 + 0x8a, buf);
    }
    if (C2) {
        uVar3 = (M8(pb + 0x151) == 0) ? M32(0x535e5c) : M32(0x535e58);
        f4b8b92(buf, uVar3);
        f4a1f00((uint32_t)(PS(0x52c660) - 0x14), iVar1 + 0x8a, buf);
    }
    if (M8(pb + 3) == 0 && C2) {
        uVar3 = (M8(pb + 0x152) == 0) ? M32(0x535e5c) : M32(0x535e58);
        f4b8b92(buf, uVar3);
        f4a1f00((uint32_t)(PS(0x52c600) + 8), iVar1 + 0xa1, buf);
    }
    if (C2) {
        uVar3 = (M8(pb + 0x153) == 0) ? M32(0x535e5c) : M32(0x535e58);
        f4b8b92(buf, uVar3);
        f4a1f00((uint32_t)(PS(0x52c678) - 0x14), iVar1 + 0xa1, buf);
    }
    if (M8(pb + 3) == 0 && C2) {
        uVar3 = (M8(pb + 0x154) == 0) ? M32(0x535e5c) : M32(0x535e58);
        f4b8b92(buf, uVar3);
        f4a1f00((uint32_t)(PS(0x52c600) + 8), iVar1 + 0xb8, buf);
    }
    if (C2) {
        uVar3 = (M8(pb + 0x155) == 0) ? M32(0x535e5c) : M32(0x535e58);
        f4b8b92(buf, uVar3);
        f4a1f00((uint32_t)(PS(0x52c678) - 0x14), iVar1 + 0xb8, buf);
    }
    if (M8(pb + 3) == 0 && C2) {
        uVar3 = (M8(pb + 0x156) == 0) ? M32(0x535e5c) : M32(0x535e58);
        f4b8b92(buf, uVar3);
        f4a1f00((uint32_t)(PS(0x52c600) + 8), iVar1 + 0xcf, buf);
    }
    if (C2) {
        uVar3 = (M8(pb + 0x157) == 0) ? M32(0x535e5c) : M32(0x535e58);
        f4b8b92(buf, uVar3);
        f4a1f00((uint32_t)(PS(0x52c678) - 0x14), iVar1 + 0xcf, buf);
    }
    f4a23b0(0xffffffff);
#undef BYTE_NOT_ME
#undef C1
#undef C2
}

/* 0x46baa0  Ghidra FUN_0046baa0  reference: functions/0x46baa0.c */
/* lobby_screen_draw. Ghidra FUN_0046baa0. Draws the whole lobby screen (the same parts as 0x473bf0, plus the
   chat lines and the timed messages). Times come from timeGetTime (library, lib_timeGetTime).
   UNVERIFIED: one call to 0x4a1f00 in the timed-message branch has one argument in Ghidra's output; the other
   two arguments are not recovered and are passed as 0 here. */
uint32_t lib_timeGetTime(void);
uint32_t f4a25d0(uint32_t p1, ...);
void f4a2340(uint32_t p1, uint32_t p2, uint32_t p3, uint32_t p4);
void f4a22a0(uint32_t p1);

void f46baa0(void) {
    uint32_t pb = M32(0x52dcb4);
    uint32_t iVar3;
    uint32_t iVar5;
    uint32_t iVar6;
    uint32_t uVar4;
    uint32_t uVar9;
    uint32_t iStack_4;
    uint32_t puVar1;
    uint32_t pcVar8;
    uint32_t piVar7;
    uint32_t DVar2;
    uint32_t bx;
    uint32_t c;

    f469da0();
    f4a2500(M32(0x219210c));
    f4a1e40(0, 0, 0, 0, 800, 600);
    f4a2430(M32(0x21e7134));
    f4a2550(3);
    f4a1f00(PT(0x52c210), PT(0x52c228), M32(0x535e54));
    f4a2550(1);
    f465e20(PT(0x52c270), PT(0x52c288), PT(0x52c240), PT(0x52c258));
    iVar3 = (uint32_t)CUR4;
    iVar5 = S(M32(0x52c270 + iVar3)) + 2;
    if (iVar5 <= S(M32(0x52c240 + iVar3)) - 2 + S(M32(0x52c270 + iVar3))) {
        do {
            f4a1e40(M32(0x520104), M32(0x520108), (uint32_t)iVar5, M32(0x52c2a0 + iVar3),
                    M32(0x52010c) - M32(0x520104), M32(0x520110) - M32(0x520108));
            iVar5 += S(M32(0x52010c)) - S(M32(0x520104));
            iVar3 = (uint32_t)CUR4;
        } while (iVar5 <= S(M32(0x52c240 + iVar3)) - 2 + S(M32(0x52c270 + iVar3)));
    }
    f466090((uint32_t)((S(PT(0x52c240)) + S(PT(0x52c270))) - S(M32(0x5200d0)) + S(M32(0x5200c8))),
            PT(0x52c288), PT(0x52c258), 1);
    f4a2430(M32(0x21e7130));
    f4694c0();

    iVar6 = 0;
    iVar5 = PS(0x52c270);
    iVar3 = PS(0x52c288);
    bx = M32(0x2219b38);
    if (S(M32(bx + 0x1c)) > 0) {
        do {
            f4a23b0(M32(0x51a488 + (uint32_t)((int32_t)(int8_t)M8(M32(bx + 0x14) + M32(bx + 8) + iVar6) * 0x14)));
            puVar1 = M32((S(M32(bx + 0x14)) + iVar6) * 0x10 + M32(bx + 4) + 4);
            if (puVar1 == 0) {
                puVar1 = 0x4ededc;
            }
            f4a1f00((uint32_t)(iVar5 + 0xe), iVar3, puVar1);
            iVar6++;
            iVar3 += 0xd;
        } while (S(iVar6) < S(M32(bx + 0x1c)));
    }
    f4a23b0(0xffffffff);

    if (M32(pb + 0xe0) != 0) {
        puVar1 = M32(pb + 0xdc);
        if (puVar1 == 0) {
            puVar1 = 0x4ededc;
        }
        iVar5 = (uint32_t)CUR4;
        iVar3 = S(f4a25d0(puVar1));
        if (S(M32(0x52d218 + iVar5)) < iVar3) {
            f4a2550(2);
            f4a2340(PS(0x52c270) + 0xe, 0, S(M32(0x52d218 + CUR4)) + 0xe + PS(0x52c270), 599);
            f4a22a0(1);
            puVar1 = M32(pb + 0xdc);
            if (puVar1 == 0) {
                puVar1 = 0x4ededc;
            }
            f4a1f00((uint32_t)(S(M32(0x52d218 + CUR4)) + 0xe + PS(0x52c270)), M32(0x52c2a0 + CUR4), puVar1);
            f4a22a0(0);
        } else {
            puVar1 = M32(pb + 0xdc);
            if (puVar1 == 0) {
                puVar1 = 0x4ededc;
            }
            f4a1f00((uint32_t)(PS(0x52c270) + 0xe), M32(0x52c2a0 + iVar5), puVar1);
        }
    }

    if (M32(pb + 8) != 0) {
        DVar2 = lib_timeGetTime();
        if ((int32_t)(DVar2 - M32(pb + 0xc)) < 300) {
            f4a23b0(0xc8ffffff);
            puVar1 = M32(pb + 0xdc);
            if (puVar1 == 0) {
                puVar1 = 0x4ededc;
            }
            iVar5 = S(f4a25d0(puVar1));
            if (S(M32(0x52d218 + CUR4)) < iVar5) {
                f4a2550(1);
                f4a1f00((uint32_t)(S(M32(0x52d218 + CUR4)) + 0xf + PS(0x52c270)), M32(0x52c2a0 + CUR4), 0x529cb0);
            } else {
                f4a2550(1);
                puVar1 = M32(pb + 0xdc);
                if (puVar1 == 0) {
                    puVar1 = 0x4ededc;
                }
                iVar5 = S(f4a25d0(puVar1, M32(0x52c2a0 + CUR4), 0x529cb0));
                f4a1f00((uint32_t)(iVar5 + 0xf + PS(0x52c270)), 0, 0);   /* UNVERIFIED arguments, see above */
            }
            f4a23b0(0xffffffff);
        }
        if (500 < (int32_t)(DVar2 - M32(pb + 0xc))) {
            f4a23b0(0xc8ffffff);
            puVar1 = M32(pb + 0xdc);
            if (puVar1 == 0) {
                puVar1 = 0x4ededc;
            }
            iVar5 = S(f4a25d0(puVar1));
            if (S(M32(0x52d218 + CUR4)) < iVar5) {
                f4a2550(1);
                f4a1f00((uint32_t)(S(M32(0x52d218 + CUR4)) + 0xf + PS(0x52c270)), M32(0x52c2a0 + CUR4), 0x529cb0);
            } else {
                f4a2550(1);
                puVar1 = M32(pb + 0xdc);
                if (puVar1 == 0) {
                    puVar1 = 0x4ededc;
                }
                iVar5 = S(f4a25d0(puVar1, M32(0x52c2a0 + CUR4), 0x529cb0));
                f4a1f00((uint32_t)(iVar5 + 0xf + PS(0x52c270)), 0, 0);   /* UNVERIFIED arguments, see above */
            }
            f4a23b0(0xffffffff);
            M32(pb + 0xc) = DVar2;
        }
    }
    f499c20();
    f4a2430(M32(0x21e7134));
    f4a2550(3);
    if ((M32(M32(pb + 0x1c) + 4) & 0xfffffff) == 0) {
        uVar9 = 0xff000000;
    } else {
        uVar9 = 0xffffeb9b;
    }
    f4a23b0(uVar9);
    f4a1f00((uint32_t)(PS(0x52c2b8) + 0x36), (uint32_t)(PS(0x52c2d0) + 0x14), M32(0x535bc0));
    if (M32(0x21e7154) == 1) {
        if ((M32(M32(pb + 0x18) + 4) & 0xfffffff) == 0) {
            uVar9 = 0xff000000;
        } else {
            uVar9 = 0xffffeb9b;
        }
        f4a23b0(uVar9);
        f4a1f00((uint32_t)(PS(0x52d1a0) + 0x36), (uint32_t)(PS(0x52d1b8) + 0x14), M32(0x535edc));
    }
    f4a23b0(0xffffffff);
    f4a2430(M32(0x21e7130));
    f4a2550(1);

    uVar4 = M32(M32(pb + 0x20) + 4) & 0xfffffff;
    iVar3 = S(M32(0x520098) - M32(0x520090)) * (int32_t)uVar4;
    iVar5 = S(M32(0x520094) - M32(0x52008c));
    f4a1e40(M32(0x52008c), (uint32_t)(M32(0x520090) + iVar3), PT(0x52c2b8), PT(0x52c2e8), (uint32_t)iVar5,
            M32(0x520098) - M32(0x520090));
    f4a1e40(M32(0x5200a0), (uint32_t)(M32(0x5200a4) + iVar3),
            (uint32_t)((PS(0x52c2b8) - S(M32(0x52017c))) - iVar5 + S(M32(0x520184))), PT(0x52c2e8),
            M32(0x5200a8) - M32(0x5200a0), M32(0x5200ac) - M32(0x5200a4));
    f4a25c0(M32(0x5200b4), (uint32_t)(iVar3 + S(M32(0x5200b8))), (uint32_t)(PS(0x52c2b8) + iVar5), PT(0x52c2e8),
            M32(0x5200bc) - M32(0x5200b4), M32(0x5200c0) - M32(0x5200b8),
            (uint32_t)((S(M32(0x520184)) + iVar5 * -2) - S(M32(0x52017c))), M32(0x5200c0) - M32(0x5200b8));
    f4a23b0(0xff000000);
    f4a2550(1);
    if (uVar4 == 1) {
        f4a23b0(0xffffeb9b);
    }
    f4a1f00((uint32_t)(PS(0x52c2b8) + 0x1a), (uint32_t)(PS(0x52c2e8) + 3), M32(0x535e50));
    f4a23b0(0xffffffff);
    f4a2430(M32(0x21e7130));
    f4a23b0(0xffffffff);

    f4a2500(M32(0x21920e8 + M32(0x5201c8) * 4));
    iVar5 = 0;
    puVar1 = 0x51a48c;
    pcVar8 = 0x2219b97;
    do {
        f4a1e40(M32(0x52021c), M32(0x520220), PT(0x52c348),
                (uint32_t)(((S(M32(0x5201d8)) - S(M32(0x5201d0))) + 1) * iVar5 + PS(0x52c360)),
                M32(0x520224) - M32(0x52021c), M32(0x520228) - M32(0x520220));
        if (M8(pcVar8) != 0xff) {
            f4a23b0(M32(puVar1));
            f4a1e40(M32(0x5201cc), M32(0x5201d0), PT(0x52c348),
                    (uint32_t)(((S(M32(0x5201d8)) - S(M32(0x5201d0))) + 1) * iVar5 + PS(0x52c360)),
                    M32(0x5201d4) - M32(0x5201cc), M32(0x5201d8) - M32(0x5201d0));
            f4a23b0(0xffffffff);
        }
        pcVar8 += 0x48;
        iVar5++;
        puVar1 += 20;
    } while (pcVar8 < 0x2219cb7);
    iVar5 = 0;
    pcVar8 = 0x2219b97;
    do {
        if (M32(pcVar8 - 0xb) == 1 || (int8_t)M8(pcVar8) >= 0) {
            f4a1e40(M32(0x520460), M32(0x520464), PT(0x52c348),
                    (uint32_t)(((S(M32(0x5201d8)) - S(M32(0x5201d0))) + 1) * iVar5 + PS(0x52c360)),
                    M32(0x520468) - M32(0x520460), M32(0x52046c) - M32(0x520464));
        }
        pcVar8 += 0x48;
        iVar5++;
    } while (pcVar8 < 0x2219cb7);
    f4a2430(M32(0x21e7130));
    f4a23b0(0xffffffff);
    f4a2500(M32(0x21920e8 + M32(0x520290) * 4));
    f4a2550(3);

    iStack_4 = 0;
    piVar7 = 0x520488;
    iVar5 = 0xb4;
    do {
        if (S(M32(pb + 0x10)) == (int32_t)iStack_4) {
            f4a2430(M32(0x21e7134));
            f4a23b0(0xffffffff);
            f4a1f00((uint32_t)(((S(M32(piVar7 + 8)) - S(M32(piVar7))) >> 1) + S(M32(piVar7))),
                    (uint32_t)(((S(M32(piVar7 + 12)) - S(M32(piVar7 + 4))) >> 1) - 0xb + S(M32(piVar7 + 4))),
                    M32(pb + iVar5));
        } else {
            f4a2430(M32(0x21e7130));
            f4a23b0(0x5a000000);
            f4a1f50(M32(piVar7), M32(piVar7 + 4), (uint32_t)(S(M32(piVar7 + 8)) - S(M32(piVar7))),
                    (uint32_t)(S(M32(piVar7 + 12)) - S(M32(piVar7 + 4))));
            f4a23b0(S(M32(pb + 0x10)) == (int32_t)iStack_4 ? 0xffffeb9b : 0xff000000);
            f4a1f00((uint32_t)(((S(M32(piVar7 + 8)) - S(M32(piVar7))) >> 1) + S(M32(piVar7))),
                    (uint32_t)(((S(M32(piVar7 + 12)) - S(M32(piVar7 + 4))) >> 1) - 0xb + S(M32(piVar7 + 4))),
                    M32(pb + iVar5));
            f4a23b0(0xaaaaaaaa);
            c = M32(piVar7);
            if (S(c) <= (S(M32(piVar7 + 8)) - S(M32(0x52029c))) + 3 + S(M32(0x520294))) {
                do {
                    f4a1e40(M32(0x520294), M32(0x520298), c, M32(piVar7 + 12),
                            M32(0x52029c) - M32(0x520294), M32(0x5202a0) - M32(0x520298));
                    c += S(M32(0x52029c)) - S(M32(0x520294));
                } while (S(c) <= (S(M32(piVar7 + 8)) - S(M32(0x52029c))) + 3 + S(M32(0x520294)));
            }
            f4a1e40(M32(0x520294), M32(0x520298),
                    (uint32_t)((S(M32(piVar7 + 8)) - S(M32(0x52029c))) + 3 + S(M32(0x520294))), M32(piVar7 + 12),
                    M32(0x52029c) - M32(0x520294), M32(0x5202a0) - M32(0x520298));
        }
        iStack_4++;
        iVar5 += 4;
        piVar7 += 20;
    } while (iVar5 < 200);
    f4a23b0(0xaaaaaaaa);

    iVar5 = S(M32(pb + 0x10));
    if (iVar5 != 0) {
        f4a1e40(M32(0x52026c), M32(0x520270), (uint32_t)(S(M32(0x520488 + iVar5 * 20)) - 4),
                (uint32_t)(S(M32(0x520494 + iVar5 * 20)) - 1),
                M32(0x520274) - M32(0x52026c), M32(0x520278) - M32(0x520270));
    }
    iVar5 = S(M32(pb + 0x10));
    if (iVar5 != 4) {
        f4a1e40(M32(0x520258), M32(0x52025c), M32(0x520490 + iVar5 * 20),
                (uint32_t)(S(M32(0x520494 + iVar5 * 20)) - 1),
                M32(0x520260) - M32(0x520258), M32(0x520264) - M32(0x52025c));
    }
    if (S(M32(pb + 0x10)) == 4) {
        f4a2430(M32(0x21e7130));
        f4a23b0(0xff000000);
        f4a1f00((uint32_t)((PS(0x52c3c0) >> 1) + PS(0x52c390)), (uint32_t)(PS(0x52c3a8) - 0x1e), M32(0x535e48));
        f4a23b0(0xffffffff);
        f467760(M32(pb + 0xe8), 0);
    }
    f4a23b0(0xffffffff);
    iVar5 = 0xec;
    do {
        f467760(M32(pb + iVar5), 0);
        iVar5 += 4;
    } while (iVar5 < 0x130);
    iVar5 = 0x134;
    do {
        f467760(M32(pb + iVar5), 0);
        iVar5 += 4;
    } while (iVar5 < 0x144);
    iVar5 = M32(pb + 0xec);
    if (M32(0x2219b3c) == iVar5) {
        iVar5 = M32(M32(iVar5 + 0x24) + 0x2c);
        if (iVar5 == 0) {
            uVar9 = M32(pb + 0x38);
            goto LAB_0046c648;
        }
    } else {
        iVar5 = M32(iVar5 + 0x20);
        if (iVar5 == 0) {
            uVar9 = M32(pb + 0x38);
            goto LAB_0046c648;
        }
    }
    uVar9 = M32(pb + M8(0x534efb + iVar5) * 4 + 0x3c);
LAB_0046c648:
    f4a2500(uVar9);
    f4a1e40(0, 0, (uint32_t)(PS(0x52c408) + 9), (uint32_t)(PS(0x52c420) - 0x6a), 100, 100);
    f4696e0();
    f4a23b0(0xff000000);
    f4a2430(M32(0x21e7130));
    f4a2550(3);
    f4a1f00((uint32_t)((PS(0x52c498) >> 1) + PS(0x52c480)), (uint32_t)(PS(0x52c360) - 0x16), M32(0x535e38));
    f4a1f00((uint32_t)((PS(0x52d0c8) >> 1) + PS(0x52d0b0)), (uint32_t)(PS(0x52c360) - 0x16), M32(0x5361ec));
    f4a2430(M32(0x21e7130));
    f4a2550(3);
    f4a1f00((uint32_t)((PS(0x52c4c8) >> 1) + PS(0x52c4b0)), (uint32_t)(PS(0x52c360) - 0x16), M32(0x535e3c));
    f4a2430(M32(0x21e7130));
    f4a2550(3);
    f4a1f00((uint32_t)((PS(0x52c4f8) >> 1) + PS(0x52c4e0)), (uint32_t)(PS(0x52c360) - 0x16), M32(0x535e40));
    f4a2430(M32(0x21e7130));
    f4a2550(3);
    f4a1f00((uint32_t)((PS(0x52c528) >> 1) + PS(0x52c510)), (uint32_t)(PS(0x52c360) - 0x16), M32(0x535e44));
    if (S(M32(pb + 0x10)) == 4 && M8(0x2219b8c + M32(0x221d384) * 0x12) == 0) {
        f4a2550(1);
        f4a1f00(PT(0x52c600), PT(0x52c618), M32(0x535e30));
    }
    if (S(M32(pb + 0x10)) == 4) {
        f46a5c0();
        f46adc0();
    } else {
        f4a23b0(0xffffffff);
        if (M32(0x2192070) != 0) {
            f4a2500(M32(0x2192070));
            f4a1e40(0, 0, 0x1c, 0xde, 0x2e9, 0xf2);
        }
    }
    f4a23b0(0xffffffff);
    f4a2500(M32(0x21920e8 + M32(0x520588) * 4));
    iVar5 = 0;
    pcVar8 = 0x2219b9d;
    do {
        if (M32(pcVar8 - 0x19) == 1 && M8(pcVar8) == 0x7b) {
            f4a1e40(M32(0x52058c), M32(0x520590), PT(0x52d230),
                    (uint32_t)(((S(M32(0x5201d8)) - S(M32(0x5201d0))) + 1) * iVar5 + PS(0x52d248)),
                    M32(0x520594) - M32(0x52058c), M32(0x520598) - M32(0x520590));
        }
        pcVar8 += 0x48;
        iVar5++;
    } while (pcVar8 < 0x2219cbd);
    if (M32(0x2219b3c) != 0) {
        f467760(M32(0x2219b3c), 1);
    }
    f4a23b0(0xffffffff);
    (void)c;
}

/* 0x46d740  Ghidra FUN_0046d740  reference: functions/0x46d740.c */
/* minimap_textures_load. Ghidra FUN_0046d740. Loads 29 minimap pictures (16-byte names, addresses in the
   table at 0x529cb4..0x529fc4) into the options block at +0x38..+0xa8. The names are not copied here. */
void f46d740(void) {
    static const uint32_t names[29][2] = {
        {0x529fc4, 0x38}, {0x529fa8, 0x3c}, {0x529f8c, 0x40}, {0x529f70, 0x44}, {0x529f54, 0x48},
        {0x529f38, 0x4c}, {0x529f1c, 0x50}, {0x529f00, 0x54}, {0x529ee4, 0x58}, {0x529ec8, 0x5c},
        {0x529eac, 0x60}, {0x529e90, 0x64}, {0x529e74, 0x68}, {0x529e58, 0x6c}, {0x529e3c, 0x70},
        {0x529e20, 0x74}, {0x529e04, 0x78}, {0x529de8, 0x7c}, {0x529dcc, 0x80}, {0x529db0, 0x84},
        {0x529d94, 0x88}, {0x529d78, 0x8c}, {0x529d5c, 0x90}, {0x529d40, 0x94}, {0x529d24, 0x98},
        {0x529d08, 0x9c}, {0x529cec, 0xa0}, {0x529cd0, 0xa4}, {0x529cb4, 0xa8}
    };
    uint32_t pb = M32(0x52dcb4);
    uint32_t i;

    if (pb != 0) {
        for (i = 0; i < 29; i++) {
            M32(pb + names[i][1]) = f4a2100(names[i][0], 0x10);
        }
    }
}

/* callees of FUN_0046d9e0 outside this module (the runner and the checks stub them) */
void f4b9630(uint32_t dst, uint32_t src, uint32_t n);   /* memmove */
uint32_t lib_malloc(uint32_t n);
void f499450(void);
void f42e100(void);
void f466560(void);
void f466640(void);
void f4674b0(uint32_t obj, uint32_t arg);
void f47dc20(uint32_t self, uint32_t p);
void f47de70(uint32_t self, uint32_t p);
void f47dc80(uint32_t self, uint32_t src);
void f47e4a0(uint32_t self, uint32_t n);
static void str_assign_k(uint32_t obj, uint32_t src);
#define SCR_STR (ARENA_SIZE - 0x140u)   /* stack std::string local (16 bytes) */
#define SCR_ALLOC (ARENA_SIZE - 0x150u) /* its allocator byte */
#define SCR_TMP (ARENA_SIZE - 0x160u)   /* stack CString local */
#define SCR_FMT (ARENA_SIZE - 0x170u)   /* stack CString local (file names) */

/* The inlined `erase()` of a game string object (buffer +4, length +8, capacity +0xc), as compiled into
   FUN_0046d9e0: make the buffer unshared, then erase everything. */
static void str_erase_all(uint32_t obj) {
    uint32_t pc = M32(obj + 4), len, from, rest, p;

    if (pc != 0 && M8(pc - 1) != 0 && M8(pc - 1) != 0xff) {
        uint32_t n = 0, k;
        f47e6c0(obj, 1);
        while (M8(pc + n) != 0) n++;
        if (f47e4c0(obj, n, 1) != 0) {
            for (k = 0; k < n; k++) M8(M32(obj + 4) + k) = M8(pc + k);
            f47e4a0(obj, n);
        }
    }
    len = M32(obj + 8);
    if (len == 0) return;
    from = len;                       /* npos (-1) is used unclipped, as in the original */
    f4b9630(M32(obj + 4), from + M32(obj + 4), len - from);
    rest = M32(obj + 8) - from;
    if (f47e890() < rest) f4cbb10();
    p = M32(obj + 4);
    if (p == 0 || M8(p - 1) == 0 || M8(p - 1) == 0xff) {
        if (rest == 0) {
            if (p != 0) f47e4a0(obj, 0);
            return;
        }
        if (M32(obj + 0xc) < rest) f47e8a0(obj, rest);
    } else if (rest == 0) {
        M8(p - 1) = (uint8_t)(M8(p - 1) - 1);
        f47e6c0(obj, 0);
        return;
    } else {
        f47e8a0(obj, rest);
    }
    M32(obj + 8) = rest;
    M8(M32(obj + 4) + rest) = 0;
}

#define DAT_00518e30 (*(int32_t *)(arena + 0x518e30))
#define DAT_00520074 (*(int32_t *)(arena + 0x520074))
#define DAT_00520078 (*(int32_t *)(arena + 0x520078))
#define DAT_0052007c (*(int32_t *)(arena + 0x52007c))
#define DAT_00520080 (*(int32_t *)(arena + 0x520080))
#define DAT_00520084 (*(int32_t *)(arena + 0x520084))
#define DAT_00520090 (*(int32_t *)(arena + 0x520090))
#define DAT_00520098 (*(int32_t *)(arena + 0x520098))
#define DAT_005200c8 (*(int32_t *)(arena + 0x5200c8))
#define DAT_005200d0 (*(int32_t *)(arena + 0x5200d0))
#define DAT_00520140 (*(int32_t *)(arena + 0x520140))
#define DAT_00520144 (*(int32_t *)(arena + 0x520144))
#define DAT_00520148 (*(int32_t *)(arena + 0x520148))
#define DAT_0052014c (*(int32_t *)(arena + 0x52014c))
#define DAT_00520158 (*(int32_t *)(arena + 0x520158))
#define DAT_00520160 (*(int32_t *)(arena + 0x520160))
#define DAT_00520178 (*(int32_t *)(arena + 0x520178))
#define DAT_0052017c (*(int32_t *)(arena + 0x52017c))
#define DAT_00520180 (*(int32_t *)(arena + 0x520180))
#define DAT_00520184 (*(int32_t *)(arena + 0x520184))
#define DAT_00520188 (*(int32_t *)(arena + 0x520188))
#define DAT_005201d0 (*(int32_t *)(arena + 0x5201d0))
#define DAT_005201d8 (*(int32_t *)(arena + 0x5201d8))
#define DAT_0052036c (*(int32_t *)(arena + 0x52036c))
#define DAT_00520370 (*(int32_t *)(arena + 0x520370))
#define DAT_00520374 (*(int32_t *)(arena + 0x520374))
#define DAT_00520378 (*(int32_t *)(arena + 0x520378))
#define DAT_0052037c (*(int32_t *)(arena + 0x52037c))
#define DAT_00520380 (*(int32_t *)(arena + 0x520380))
#define DAT_00520384 (*(int32_t *)(arena + 0x520384))
#define DAT_00520388 (*(int32_t *)(arena + 0x520388))
#define DAT_0052038c (*(int32_t *)(arena + 0x52038c))
#define DAT_00520390 (*(int32_t *)(arena + 0x520390))
#define DAT_005203a8 (*(int32_t *)(arena + 0x5203a8))
#define DAT_005203ac (*(int32_t *)(arena + 0x5203ac))
#define DAT_005203b0 (*(int32_t *)(arena + 0x5203b0))
#define DAT_005203b4 (*(int32_t *)(arena + 0x5203b4))
#define DAT_005203b8 (*(int32_t *)(arena + 0x5203b8))
#define DAT_005203c0 (*(int32_t *)(arena + 0x5203c0))
#define DAT_005203c4 (*(int32_t *)(arena + 0x5203c4))
#define DAT_005203c8 (*(int32_t *)(arena + 0x5203c8))
#define DAT_005203cc (*(int32_t *)(arena + 0x5203cc))
#define DAT_00520488 (*(int32_t *)(arena + 0x520488))
#define DAT_0052048c (*(int32_t *)(arena + 0x52048c))
#define DAT_00520490 (*(int32_t *)(arena + 0x520490))
#define DAT_00520494 (*(int32_t *)(arena + 0x520494))
#define DAT_0052049c (*(int32_t *)(arena + 0x52049c))
#define DAT_005204a0 (*(int32_t *)(arena + 0x5204a0))
#define DAT_005204a4 (*(int32_t *)(arena + 0x5204a4))
#define DAT_005204a8 (*(int32_t *)(arena + 0x5204a8))
#define DAT_005204b0 (*(int32_t *)(arena + 0x5204b0))
#define DAT_005204b4 (*(int32_t *)(arena + 0x5204b4))
#define DAT_005204b8 (*(int32_t *)(arena + 0x5204b8))
#define DAT_005204bc (*(int32_t *)(arena + 0x5204bc))
#define DAT_005204c4 (*(int32_t *)(arena + 0x5204c4))
#define DAT_005204c8 (*(int32_t *)(arena + 0x5204c8))
#define DAT_005204cc (*(int32_t *)(arena + 0x5204cc))
#define DAT_005204d0 (*(int32_t *)(arena + 0x5204d0))
#define DAT_005204d8 (*(int32_t *)(arena + 0x5204d8))
#define DAT_005204dc (*(int32_t *)(arena + 0x5204dc))
#define DAT_005204e0 (*(int32_t *)(arena + 0x5204e0))
#define DAT_005204e4 (*(int32_t *)(arena + 0x5204e4))
#define DAT_0052dcb4 (*(int32_t *)(arena + 0x52dcb4))
#define DAT_0052f07c (*(int32_t *)(arena + 0x52f07c))
#define DAT_00535e04 (*(int32_t *)(arena + 0x535e04))
#define DAT_00535e08 (*(int32_t *)(arena + 0x535e08))
#define DAT_00535e0c (*(int32_t *)(arena + 0x535e0c))
#define DAT_00535e10 (*(int32_t *)(arena + 0x535e10))
#define DAT_00535e14 (*(int32_t *)(arena + 0x535e14))
#define DAT_00535e18 (*(int32_t *)(arena + 0x535e18))
#define DAT_00535e1c (*(int32_t *)(arena + 0x535e1c))
#define DAT_00535e20 (*(int32_t *)(arena + 0x535e20))
#define DAT_00535e24 (*(int32_t *)(arena + 0x535e24))
#define DAT_00535e28 (*(int32_t *)(arena + 0x535e28))
#define DAT_00535ee8 (*(int32_t *)(arena + 0x535ee8))
#define DAT_00535eec (*(int32_t *)(arena + 0x535eec))
#define DAT_0053622c (*(int32_t *)(arena + 0x53622c))
#define DAT_0053736c (*(int32_t *)(arena + 0x53736c))
#define DAT_0218fe4a (*(uint8_t *)(arena + 0x218fe4a))
#define DAT_02191e74 (*(int32_t *)(arena + 0x2191e74))
#define DAT_02191e8c (*(int32_t *)(arena + 0x2191e8c))
#define DAT_02192104 (*(int32_t *)(arena + 0x2192104))
#define DAT_02192108 (*(int32_t *)(arena + 0x2192108))
#define DAT_0219210c (*(int32_t *)(arena + 0x219210c))
#define DAT_021e7154 (*(int32_t *)(arena + 0x21e7154))
#define DAT_02219b38 (*(int32_t *)(arena + 0x2219b38))
#define DAT_02219b3c (*(int32_t *)(arena + 0x2219b3c))
#define DAT_02219b40 (*(int32_t *)(arena + 0x2219b40))
#define DAT_0221d384 (*(int32_t *)(arena + 0x221d384))
/* 0x46d9e0  Ghidra FUN_0046d9e0  reference: functions/0x46d9e0.c. Builds the game set-up screen: loads its
   three bitmaps, creates the player, option and team boxes with their texts, and 46 click areas. */
void f46d9e0(void)
{
  uint32_t piVar1;
  int iVar2;
  char cVar3;
  uint32_t pvVar4;
  uint32_t DVar5;
  uint32_t puVar6;
  uint32_t uVar7;
  int iVar8;
  uint32_t uVar9;
  uint32_t pbVar10;
  uint32_t uVar11;
  uint32_t pcVar12;
  int iVar13;
  uint32_t pcVar14;
  uint32_t puVar15;
  uint32_t puVar16;
  uint32_t puStack_28;
  int iStack_24;
  int iStack_1c;
  uint32_t puStack_18;
  uint32_t uStack_14;
  
  M32(SCR_FMT) = (uint32_t)DAT_0053736c;
  if (DAT_02192104 != 0) {
    f4a1fb0(DAT_02192104);
    DAT_02192104 = 0;
  }
  if (DAT_02192108 != 0) {
    f4a1fb0(DAT_02192108);
    DAT_02192108 = 0;
  }
  if (DAT_0219210c != 0) {
    f4a1fb0(DAT_0219210c);
    DAT_0219210c = 0;
  }
  f4d0315(SCR_FMT,0x52a098,DAT_00518e30);
  if (DAT_00518e30 == 0x20) {
    puVar16 = 0x1010003;
  }
  else {
    puVar16 = 0x1000003;
  }
  DAT_02192104 = f4a2100(M32(SCR_FMT),puVar16);
  f4d0315(SCR_FMT,0x529404,DAT_00518e30);
  if (DAT_00518e30 == 0x20) {
    puVar16 = 0x1010003;
  }
  else {
    puVar16 = 0x1000003;
  }
  DAT_02192108 = f4a2100(M32(SCR_FMT),puVar16);
  f4d0315(SCR_FMT,0x52a070,0);
  DAT_0219210c = f4a2100(M32(SCR_FMT),0x1000000);
  DAT_0218fe4a = 0xff;
  M8(DAT_0052dcb4) = 1;
  DAT_02219b3c = 0;
  DAT_02191e8c = 1;
  M8(DAT_0052dcb4 + 0x14) = 0;
  *(uint32_t *)(arena + DAT_0052dcb4 + 0x144) = 0;
  M8(DAT_0052dcb4 + 3) = 0;
  pvVar4 = lib_malloc(0x34);
  *(uint32_t *)(arena + DAT_0052dcb4 + 4) = pvVar4;
  *(uint32_t *)(arena + DAT_0052dcb4 + 0xb4) = DAT_00535e18;
  *(uint32_t *)(arena + DAT_0052dcb4 + 0xb8) = DAT_00535e1c;
  *(uint32_t *)(arena + DAT_0052dcb4 + 0xbc) = DAT_00535e20;
  *(uint32_t *)(arena + DAT_0052dcb4 + 0xc0) = DAT_00535e24;
  *(uint32_t *)(arena + DAT_0052dcb4 + 0xc4) = DAT_00535e28;
  *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + 4) + 0x18) =
       ((*(int *)(arena + 0x52c258 + DAT_02191e74 * 4) - DAT_00520160) - DAT_0052014c) + DAT_00520158 +
       -8 + DAT_00520144;
  *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 4) + 0x14) = 0;
  DVar5 = lib_timeGetTime();
  *(uint32_t *)(arena + DAT_0052dcb4 + 0xc) = DVar5;
  puVar6 = (uint32_t)f4d2b3f(0x644);
  if (puVar6 == (uint32_t)0x0) {
    puVar15 = (uint32_t)0x0;
  }
  else {
    puVar15 = puVar6 + 4;
    M32(puVar6) = 100;
    f4b925e(puVar15,0x10,100,0x430300,0x47dc40);
  }
  *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 4) + 4) = puVar15;
  uVar7 = f4d2b3f(100);
  *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 4) + 8) = uVar7;
  M32(M32(DAT_0052dcb4 + 4)) = 100;
  *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 4) + 0x2c) = 0xffffffff;
  f499450();
  puVar16 = DAT_0052dcb4;
  M32(0x2219b8c + DAT_0221d384 * 0x48) = 0;
  *(uint32_t *)(arena + *(int *)(arena + puVar16 + 4) + 0x10) = 0;
  *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 4) + 0xc) = 0;
  *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 4) + 0x1c) = 6;
  DAT_02219b38 = *(int *)(arena + DAT_0052dcb4 + 4);
  *(uint32_t *)(arena + DAT_0052dcb4 + 8) = 0;
  f42e100();
  puVar16 = DAT_0052dcb4;
  str_erase_all(puVar16 + 0xd8);
  if (DAT_021e7154 == 1) {
    *(uint32_t *)(arena + DAT_0052dcb4 + 200) = 1;
    *(uint32_t *)(arena + DAT_0052dcb4 + 0xcc) = 1;
    *(uint32_t *)(arena + DAT_0052dcb4 + 0xd0) = 1;
    *(uint32_t *)(arena + DAT_0052dcb4 + 0xd4) = 1;
  }
  else {
    *(uint32_t *)(arena + DAT_0052dcb4 + 200) = 0;
    *(uint32_t *)(arena + DAT_0052dcb4 + 0xcc) = 0;
    *(uint32_t *)(arena + DAT_0052dcb4 + 0xd0) = 0;
    *(uint32_t *)(arena + DAT_0052dcb4 + 0xd4) = 0;
    *(uint32_t *)(arena + DAT_0052dcb4 + DAT_0221d384 * 4 + 200) = 1;
  }
  if (DAT_021e7154 == 1) {
    puVar6 = (uint32_t)f499af0();
    M32(puVar6) = 0;
    M32(puVar6 + 44) = 1000;
    M32(puVar6 + 16) = *(uint32_t *)(arena + 0x52c600 + DAT_02191e74 * 4);
    M32(puVar6 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x73;
    M32(puVar6 + 24) = DAT_005203b4 - DAT_005203ac;
    M32(puVar6 + 28) = DAT_005203b8 - DAT_005203b0;
    M32(puVar6 + 32) = M32(0x21920e8 + 4 * DAT_005203a8);
    M32(puVar6 + 36) = DAT_005203ac;
    M32(puVar6 + 40) = DAT_005203b0;
    M32(puVar6 + 68) = 0;
    M32(puVar6 + 72) = 0x46cef0;
    M32(puVar6 + 64) = 0;
    f499b40(puVar6);
    *(uint32_t *)(arena + DAT_0052dcb4 + 0x184) = puVar6;
    puVar6 = (uint32_t)f499af0();
    M32(puVar6) = 0;
    M32(puVar6 + 44) = 0x3e9;
    M32(puVar6 + 16) = *(uint32_t *)(arena + 0x52c600 + DAT_02191e74 * 4);
    M32(puVar6 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x8a;
    M32(puVar6 + 24) = DAT_005203b4 - DAT_005203ac;
    M32(puVar6 + 28) = DAT_005203b8 - DAT_005203b0;
    M32(puVar6 + 32) = M32(0x21920e8 + 4 * DAT_005203a8);
    M32(puVar6 + 36) = DAT_005203ac;
    M32(puVar6 + 40) = DAT_005203b0;
    M32(puVar6 + 68) = 0;
    M32(puVar6 + 72) = 0x46cef0;
    M32(puVar6 + 64) = 0;
    f499b40(puVar6);
    *(uint32_t *)(arena + DAT_0052dcb4 + 0x188) = puVar6;
    puVar6 = (uint32_t)f499af0();
    M32(puVar6) = 0;
    M32(puVar6 + 44) = 0x3ea;
    M32(puVar6 + 16) = *(uint32_t *)(arena + 0x52c600 + DAT_02191e74 * 4);
    M32(puVar6 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0xa1;
    M32(puVar6 + 24) = DAT_005203b4 - DAT_005203ac;
    M32(puVar6 + 28) = DAT_005203b8 - DAT_005203b0;
    M32(puVar6 + 32) = M32(0x21920e8 + 4 * DAT_005203a8);
    M32(puVar6 + 36) = DAT_005203ac;
    M32(puVar6 + 40) = DAT_005203b0;
    M32(puVar6 + 68) = 0;
    M32(puVar6 + 72) = 0x46cef0;
    M32(puVar6 + 64) = 0;
    f499b40(puVar6);
    *(uint32_t *)(arena + DAT_0052dcb4 + 0x18c) = puVar6;
    puVar6 = (uint32_t)f499af0();
    M32(puVar6) = 0;
    M32(puVar6 + 44) = 0x3eb;
    M32(puVar6 + 16) = *(uint32_t *)(arena + 0x52c600 + DAT_02191e74 * 4);
    M32(puVar6 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0xb8;
    M32(puVar6 + 24) = DAT_005203b4 - DAT_005203ac;
    M32(puVar6 + 28) = DAT_005203b8 - DAT_005203b0;
    M32(puVar6 + 32) = M32(0x21920e8 + 4 * DAT_005203a8);
    M32(puVar6 + 36) = DAT_005203ac;
    M32(puVar6 + 40) = DAT_005203b0;
    M32(puVar6 + 68) = 0;
    M32(puVar6 + 72) = 0x46cef0;
    M32(puVar6 + 64) = 0;
    f499b40(puVar6);
    *(uint32_t *)(arena + DAT_0052dcb4 + 400) = puVar6;
    puVar6 = (uint32_t)f499af0();
    M32(puVar6) = 0;
    M32(puVar6 + 44) = 0x3ec;
    M32(puVar6 + 16) = *(uint32_t *)(arena + 0x52c600 + DAT_02191e74 * 4);
    M32(puVar6 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0xcf;
    M32(puVar6 + 24) = DAT_005203b4 - DAT_005203ac;
    M32(puVar6 + 28) = DAT_005203b8 - DAT_005203b0;
    M32(puVar6 + 32) = M32(0x21920e8 + 4 * DAT_005203a8);
    M32(puVar6 + 36) = DAT_005203ac;
    M32(puVar6 + 40) = DAT_005203b0;
    M32(puVar6 + 68) = 0;
    M32(puVar6 + 72) = 0x46cef0;
    M32(puVar6 + 64) = 0;
    f499b40(puVar6);
    *(uint32_t *)(arena + DAT_0052dcb4 + 0x194) = puVar6;
    puVar6 = (uint32_t)f499af0();
    M32(puVar6) = 0;
    M32(puVar6 + 44) = 0x3ed;
    M32(puVar6 + 16) = *(int *)(arena + 0x52c660 + DAT_02191e74 * 4) + -0x1e;
    M32(puVar6 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x45;
    M32(puVar6 + 24) = DAT_005203c8 - DAT_005203c0;
    M32(puVar6 + 28) = DAT_005203cc - DAT_005203c4;
    M32(puVar6 + 32) = M32(0x21920e8 + 4 * DAT_005203a8);
    M32(puVar6 + 36) = DAT_005203c0;
    M32(puVar6 + 40) = DAT_005203c4;
    M32(puVar6 + 68) = 0;
    M32(puVar6 + 72) = 0x46cef0;
    M32(puVar6 + 64) = 0;
    f499b40(puVar6);
    *(uint32_t *)(arena + DAT_0052dcb4 + 0x198) = puVar6;
    puVar6 = (uint32_t)f499af0();
    M32(puVar6) = 0;
    M32(puVar6 + 44) = 0x3ee;
    M32(puVar6 + 16) = *(int *)(arena + 0x52c660 + DAT_02191e74 * 4) + -0x1e;
    M32(puVar6 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x5c;
    M32(puVar6 + 24) = DAT_005203c8 - DAT_005203c0;
    M32(puVar6 + 28) = DAT_005203cc - DAT_005203c4;
    M32(puVar6 + 32) = M32(0x21920e8 + 4 * DAT_005203a8);
    M32(puVar6 + 36) = DAT_005203c0;
    M32(puVar6 + 40) = DAT_005203c4;
    M32(puVar6 + 68) = 0;
    M32(puVar6 + 72) = 0x46cef0;
    M32(puVar6 + 64) = 0;
    f499b40(puVar6);
    *(uint32_t *)(arena + DAT_0052dcb4 + 0x19c) = puVar6;
    puVar6 = (uint32_t)f499af0();
    M32(puVar6) = 0;
    M32(puVar6 + 44) = 0x3ef;
    M32(puVar6 + 16) = *(int *)(arena + 0x52c660 + DAT_02191e74 * 4) + -0x1e;
    M32(puVar6 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x73;
    M32(puVar6 + 24) = DAT_005203c8 - DAT_005203c0;
    M32(puVar6 + 28) = DAT_005203cc - DAT_005203c4;
    M32(puVar6 + 32) = M32(0x21920e8 + 4 * DAT_005203a8);
    M32(puVar6 + 36) = DAT_005203c0;
    M32(puVar6 + 40) = DAT_005203c4;
    M32(puVar6 + 68) = 0;
    M32(puVar6 + 72) = 0x46cef0;
    M32(puVar6 + 64) = 0;
    f499b40(puVar6);
    *(uint32_t *)(arena + DAT_0052dcb4 + 0x1a0) = puVar6;
    puVar6 = (uint32_t)f499af0();
    M32(puVar6) = 0;
    M32(puVar6 + 44) = 0x3f0;
    M32(puVar6 + 16) = *(int *)(arena + 0x52c660 + DAT_02191e74 * 4) + -0x1e;
    M32(puVar6 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x8a;
    M32(puVar6 + 24) = DAT_005203c8 - DAT_005203c0;
    M32(puVar6 + 28) = DAT_005203cc - DAT_005203c4;
    M32(puVar6 + 32) = M32(0x21920e8 + 4 * DAT_005203a8);
    M32(puVar6 + 36) = DAT_005203c0;
    M32(puVar6 + 40) = DAT_005203c4;
    M32(puVar6 + 68) = 0;
    M32(puVar6 + 72) = 0x46cef0;
    M32(puVar6 + 64) = 0;
    f499b40(puVar6);
    *(uint32_t *)(arena + DAT_0052dcb4 + 0x1a4) = puVar6;
    puVar6 = (uint32_t)f499af0();
    M32(puVar6) = 0;
    M32(puVar6 + 44) = 0x3f1;
    M32(puVar6 + 16) = *(int *)(arena + 0x52c678 + DAT_02191e74 * 4) + -0x1e;
    M32(puVar6 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0xa1;
    M32(puVar6 + 24) = DAT_005203c8 - DAT_005203c0;
    M32(puVar6 + 28) = DAT_005203cc - DAT_005203c4;
    M32(puVar6 + 32) = M32(0x21920e8 + 4 * DAT_005203a8);
    M32(puVar6 + 36) = DAT_005203c0;
    M32(puVar6 + 40) = DAT_005203c4;
    M32(puVar6 + 68) = 0;
    M32(puVar6 + 72) = 0x46cef0;
    M32(puVar6 + 64) = 0;
    f499b40(puVar6);
    *(uint32_t *)(arena + DAT_0052dcb4 + 0x1a8) = puVar6;
    puVar6 = (uint32_t)f499af0();
    M32(puVar6) = 0;
    M32(puVar6 + 44) = 0x3f2;
    M32(puVar6 + 16) = *(int *)(arena + 0x52c678 + DAT_02191e74 * 4) + -0x1e;
    M32(puVar6 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0xb8;
    M32(puVar6 + 24) = DAT_005203c8 - DAT_005203c0;
    M32(puVar6 + 28) = DAT_005203cc - DAT_005203c4;
    M32(puVar6 + 32) = M32(0x21920e8 + 4 * DAT_005203a8);
    M32(puVar6 + 36) = DAT_005203c0;
    M32(puVar6 + 40) = DAT_005203c4;
    M32(puVar6 + 68) = 0;
    M32(puVar6 + 72) = 0x46cef0;
    M32(puVar6 + 64) = 0;
    f499b40(puVar6);
    *(uint32_t *)(arena + DAT_0052dcb4 + 0x1ac) = puVar6;
    puVar6 = (uint32_t)f499af0();
    M32(puVar6) = 0;
    M32(puVar6 + 44) = 0x3f3;
    M32(puVar6 + 16) = *(int *)(arena + 0x52c678 + DAT_02191e74 * 4) + -0x1e;
    M32(puVar6 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0xcf;
    M32(puVar6 + 24) = DAT_005203c8 - DAT_005203c0;
    M32(puVar6 + 28) = DAT_005203cc - DAT_005203c4;
    M32(puVar6 + 32) = M32(0x21920e8 + 4 * DAT_005203a8);
    M32(puVar6 + 36) = DAT_005203c0;
    M32(puVar6 + 40) = DAT_005203c4;
    M32(puVar6 + 68) = 0;
    M32(puVar6 + 72) = 0x46cef0;
    M32(puVar6 + 64) = 0;
    f499b40(puVar6);
    *(uint32_t *)(arena + DAT_0052dcb4 + 0x1b0) = puVar6;
    puVar6 = (uint32_t)f499af0();
    M32(puVar6) = 0;
    M32(puVar6 + 44) = 0x3f4;
    M32(puVar6 + 16) = *(int *)(arena + 0x52c6a8 + DAT_02191e74 * 4) + -0x1e;
    M32(puVar6 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x32;
    M32(puVar6 + 24) = DAT_005203b4 - DAT_005203ac;
    M32(puVar6 + 28) = DAT_005203b8 - DAT_005203b0;
    M32(puVar6 + 32) = M32(0x21920e8 + 4 * DAT_005203a8);
    M32(puVar6 + 36) = DAT_005203ac;
    M32(puVar6 + 40) = DAT_005203b0;
    M32(puVar6 + 68) = 0;
    M32(puVar6 + 72) = 0x46cef0;
    M32(puVar6 + 64) = 0;
    f499b40(puVar6);
    *(uint32_t *)(arena + DAT_0052dcb4 + 0x1b4) = puVar6;
    puVar6 = (uint32_t)f499af0();
    M32(puVar6) = 0;
    M32(puVar6 + 44) = 0x3f5;
    M32(puVar6 + 16) = *(int *)(arena + 0x52c6a8 + DAT_02191e74 * 4) + -0x1e;
    M32(puVar6 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x4b;
    M32(puVar6 + 24) = DAT_005203c8 - DAT_005203c0;
    M32(puVar6 + 28) = DAT_005203cc - DAT_005203c4;
    M32(puVar6 + 32) = M32(0x21920e8 + 4 * DAT_005203a8);
    M32(puVar6 + 36) = DAT_005203c0;
    M32(puVar6 + 40) = DAT_005203c4;
    M32(puVar6 + 68) = 0;
    M32(puVar6 + 72) = 0x46cef0;
    M32(puVar6 + 64) = 0;
    f499b40(puVar6);
    *(uint32_t *)(arena + DAT_0052dcb4 + 0x1b8) = puVar6;
    puVar6 = (uint32_t)f499af0();
    M32(puVar6) = 0;
    M32(puVar6 + 44) = 0x3f6;
    M32(puVar6 + 16) = *(int *)(arena + 0x52c6a8 + DAT_02191e74 * 4) + -0x1e;
    M32(puVar6 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 100;
    M32(puVar6 + 24) = DAT_005203c8 - DAT_005203c0;
    M32(puVar6 + 28) = DAT_005203cc - DAT_005203c4;
    M32(puVar6 + 32) = M32(0x21920e8 + 4 * DAT_005203a8);
    M32(puVar6 + 36) = DAT_005203c0;
    M32(puVar6 + 40) = DAT_005203c4;
    M32(puVar6 + 68) = 0;
    M32(puVar6 + 72) = 0x46cef0;
    M32(puVar6 + 64) = 0;
    f499b40(puVar6);
    *(uint32_t *)(arena + DAT_0052dcb4 + 0x1bc) = puVar6;
    puVar6 = (uint32_t)f499af0();
    M32(puVar6) = 3;
    M32(puVar6 + 44) = 2000;
    M32(puVar6 + 16) = *(uint32_t *)(arena + 0x52c600 + DAT_02191e74 * 4);
    M32(puVar6 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x17;
    M32(puVar6 + 24) = DAT_00520378 - DAT_00520370;
    M32(puVar6 + 28) = DAT_0052037c - DAT_00520374;
    M32(puVar6 + 32) = M32(0x21920e8 + 4 * DAT_0052036c);
    M32(puVar6 + 36) = DAT_00520370;
    M32(puVar6 + 40) = DAT_00520374;
    M32(puVar6 + 68) = 0x46cc30;
    M32(puVar6 + 64) = 0;
    f499b40(puVar6);
    *(uint32_t *)(arena + DAT_0052dcb4 + 0x1c4) = puVar6;
    puVar6 = (uint32_t)f499af0();
    M32(puVar6) = 3;
    M32(puVar6 + 44) = 0x7d1;
    M32(puVar6 + 16) = *(uint32_t *)(arena + 0x52c600 + DAT_02191e74 * 4);
    M32(puVar6 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x2e;
    M32(puVar6 + 24) = DAT_00520378 - DAT_00520370;
    M32(puVar6 + 28) = DAT_0052037c - DAT_00520374;
    M32(puVar6 + 32) = M32(0x21920e8 + 4 * DAT_0052036c);
    M32(puVar6 + 36) = DAT_00520370;
    M32(puVar6 + 40) = DAT_00520374;
    M32(puVar6 + 68) = 0x46cc30;
    M32(puVar6 + 64) = 0;
    f499b40(puVar6);
    *(uint32_t *)(arena + DAT_0052dcb4 + 0x1c8) = puVar6;
    puVar6 = (uint32_t)f499af0();
    M32(puVar6) = 3;
    M32(puVar6 + 44) = 0x7d2;
    M32(puVar6 + 16) = *(uint32_t *)(arena + 0x52c600 + DAT_02191e74 * 4);
    M32(puVar6 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x45;
    M32(puVar6 + 24) = DAT_00520378 - DAT_00520370;
    M32(puVar6 + 28) = DAT_0052037c - DAT_00520374;
    M32(puVar6 + 32) = M32(0x21920e8 + 4 * DAT_0052036c);
    M32(puVar6 + 36) = DAT_00520370;
    M32(puVar6 + 40) = DAT_00520374;
    M32(puVar6 + 68) = 0x46cc30;
    M32(puVar6 + 64) = 0;
    f499b40(puVar6);
    *(uint32_t *)(arena + DAT_0052dcb4 + 0x1cc) = puVar6;
    puVar6 = (uint32_t)f499af0();
    M32(puVar6) = 3;
    M32(puVar6 + 44) = 0x7d3;
    M32(puVar6 + 16) = *(uint32_t *)(arena + 0x52c600 + DAT_02191e74 * 4);
    M32(puVar6 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x5c;
    M32(puVar6 + 24) = DAT_00520378 - DAT_00520370;
    M32(puVar6 + 28) = DAT_0052037c - DAT_00520374;
    M32(puVar6 + 32) = M32(0x21920e8 + 4 * DAT_0052036c);
    M32(puVar6 + 36) = DAT_00520370;
    M32(puVar6 + 40) = DAT_00520374;
    M32(puVar6 + 68) = 0x46cc30;
    M32(puVar6 + 64) = 0;
    f499b40(puVar6);
    *(uint32_t *)(arena + DAT_0052dcb4 + 0x1d0) = puVar6;
    puVar6 = (uint32_t)f499af0();
    M32(puVar6) = 3;
    M32(puVar6 + 44) = 0x7d4;
    M32(puVar6 + 16) = (*(int *)(arena + 0x52c648 + DAT_02191e74 * 4) -
                *(int *)(arena + 0x52c6f0 + DAT_02191e74 * 4)) + -2;
    M32(puVar6 + 20) = *(uint32_t *)(arena + 0x52c618 + DAT_02191e74 * 4);
    M32(puVar6 + 24) = DAT_00520378 - DAT_00520370;
    M32(puVar6 + 28) = DAT_0052037c - DAT_00520374;
    M32(puVar6 + 32) = M32(0x21920e8 + 4 * DAT_0052036c);
    M32(puVar6 + 36) = DAT_00520370;
    M32(puVar6 + 40) = DAT_00520374;
    M32(puVar6 + 68) = 0x46cc30;
    M32(puVar6 + 64) = 0;
    f499b40(puVar6);
    *(uint32_t *)(arena + DAT_0052dcb4 + 0x1d4) = puVar6;
    puVar6 = (uint32_t)f499af0();
    M32(puVar6) = 3;
    M32(puVar6 + 44) = 0x7d5;
    M32(puVar6 + 16) = (*(int *)(arena + 0x52c648 + DAT_02191e74 * 4) -
                *(int *)(arena + 0x52c6f0 + DAT_02191e74 * 4)) + -2;
    M32(puVar6 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x17;
    M32(puVar6 + 24) = DAT_00520378 - DAT_00520370;
    M32(puVar6 + 28) = DAT_0052037c - DAT_00520374;
    M32(puVar6 + 32) = M32(0x21920e8 + 4 * DAT_0052036c);
    M32(puVar6 + 36) = DAT_00520370;
    M32(puVar6 + 40) = DAT_00520374;
    M32(puVar6 + 68) = 0x46cc30;
    M32(puVar6 + 64) = 0;
    f499b40(puVar6);
    *(uint32_t *)(arena + DAT_0052dcb4 + 0x1d8) = puVar6;
    puVar6 = (uint32_t)f499af0();
    M32(puVar6) = 3;
    M32(puVar6 + 44) = 0x7d6;
    M32(puVar6 + 16) = (*(int *)(arena + 0x52c648 + DAT_02191e74 * 4) -
                *(int *)(arena + 0x52c6f0 + DAT_02191e74 * 4)) + -2;
    M32(puVar6 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x2e;
    M32(puVar6 + 24) = DAT_00520378 - DAT_00520370;
    M32(puVar6 + 28) = DAT_0052037c - DAT_00520374;
    M32(puVar6 + 32) = M32(0x21920e8 + 4 * DAT_0052036c);
    M32(puVar6 + 36) = DAT_00520370;
    M32(puVar6 + 40) = DAT_00520374;
    M32(puVar6 + 68) = 0x46cc30;
    M32(puVar6 + 64) = 0;
    f499b40(puVar6);
    *(uint32_t *)(arena + DAT_0052dcb4 + 0x1dc) = puVar6;
    puVar6 = (uint32_t)f499af0();
    M32(puVar6) = 3;
    M32(puVar6 + 44) = 0x7d7;
    M32(puVar6 + 16) = (*(int *)(arena + 0x52c690 + DAT_02191e74 * 4) -
                *(int *)(arena + 0x52c6d8 + DAT_02191e74 * 4)) + -2;
    M32(puVar6 + 20) = *(uint32_t *)(arena + 0x52c618 + DAT_02191e74 * 4);
    M32(puVar6 + 24) = DAT_00520378 - DAT_00520370;
    M32(puVar6 + 28) = DAT_0052037c - DAT_00520374;
    M32(puVar6 + 32) = M32(0x21920e8 + 4 * DAT_0052036c);
    M32(puVar6 + 36) = DAT_00520370;
    M32(puVar6 + 40) = DAT_00520374;
    M32(puVar6 + 68) = 0x46cc30;
    M32(puVar6 + 64) = 0;
    f499b40(puVar6);
    *(uint32_t *)(arena + DAT_0052dcb4 + 0x1e0) = puVar6;
    puVar6 = (uint32_t)f499af0();
    M32(puVar6) = 3;
    M32(puVar6 + 44) = 0x7d8;
    M32(puVar6 + 16) = (*(int *)(arena + 0x52c690 + DAT_02191e74 * 4) -
                *(int *)(arena + 0x52c6d8 + DAT_02191e74 * 4)) + -2;
    M32(puVar6 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x19;
    M32(puVar6 + 24) = DAT_00520378 - DAT_00520370;
    M32(puVar6 + 28) = DAT_0052037c - DAT_00520374;
    M32(puVar6 + 32) = M32(0x21920e8 + 4 * DAT_0052036c);
    M32(puVar6 + 36) = DAT_00520370;
    M32(puVar6 + 40) = DAT_00520374;
    M32(puVar6 + 68) = 0x46cc30;
    M32(puVar6 + 64) = 0;
    f499b40(puVar6);
    *(uint32_t *)(arena + DAT_0052dcb4 + 0x1e4) = puVar6;
    puVar6 = (uint32_t)f499af0();
    M32(puVar6) = 3;
    M32(puVar6 + 44) = 0x7da;
    M32(puVar6 + 16) = ((*(int *)(arena + 0x52c6d8 + DAT_02191e74 * 4) +
                 *(int *)(arena + 0x52c600 + DAT_02191e74 * 4)) - DAT_0052038c) + DAT_00520384;
    M32(puVar6 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x17;
    M32(puVar6 + 24) = DAT_0052038c - DAT_00520384;
    M32(puVar6 + 28) = DAT_00520390 - DAT_00520388;
    M32(puVar6 + 32) = M32(0x21920e8 + 4 * DAT_00520380);
    M32(puVar6 + 36) = DAT_00520384;
    M32(puVar6 + 40) = DAT_00520388;
    M32(puVar6 + 68) = 0x46c910;
    M32(puVar6 + 64) = 0;
    f499b40(puVar6);
    *(uint32_t *)(arena + DAT_0052dcb4 + 0x1e8) = puVar6;
    puVar6 = (uint32_t)f499af0();
    M32(puVar6) = 3;
    M32(puVar6 + 44) = 0x7db;
    M32(puVar6 + 16) = ((*(int *)(arena + 0x52c6d8 + DAT_02191e74 * 4) +
                 *(int *)(arena + 0x52c600 + DAT_02191e74 * 4)) - DAT_0052038c) + DAT_00520384;
    M32(puVar6 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x2e;
    M32(puVar6 + 24) = DAT_0052038c - DAT_00520384;
    M32(puVar6 + 28) = DAT_00520390 - DAT_00520388;
    M32(puVar6 + 32) = M32(0x21920e8 + 4 * DAT_00520380);
    M32(puVar6 + 36) = DAT_00520384;
    M32(puVar6 + 40) = DAT_00520388;
    M32(puVar6 + 68) = 0x46c910;
    M32(puVar6 + 64) = 0;
    f499b40(puVar6);
    *(uint32_t *)(arena + DAT_0052dcb4 + 0x1ec) = puVar6;
    puVar6 = (uint32_t)f499af0();
    M32(puVar6) = 3;
    M32(puVar6 + 44) = 0x7dc;
    M32(puVar6 + 16) = ((*(int *)(arena + 0x52c6d8 + DAT_02191e74 * 4) +
                 *(int *)(arena + 0x52c600 + DAT_02191e74 * 4)) - DAT_0052038c) + DAT_00520384;
    M32(puVar6 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x45;
    M32(puVar6 + 24) = DAT_0052038c - DAT_00520384;
    M32(puVar6 + 28) = DAT_00520390 - DAT_00520388;
    M32(puVar6 + 32) = M32(0x21920e8 + 4 * DAT_00520380);
    M32(puVar6 + 36) = DAT_00520384;
    M32(puVar6 + 40) = DAT_00520388;
    M32(puVar6 + 68) = 0x46c910;
    M32(puVar6 + 64) = 0;
    f499b40(puVar6);
    *(uint32_t *)(arena + DAT_0052dcb4 + 0x1f0) = puVar6;
    puVar6 = (uint32_t)f499af0();
    M32(puVar6) = 3;
    M32(puVar6 + 44) = 0x7dd;
    M32(puVar6 + 16) = ((*(int *)(arena + 0x52c6d8 + DAT_02191e74 * 4) +
                 *(int *)(arena + 0x52c600 + DAT_02191e74 * 4)) - DAT_0052038c) + DAT_00520384;
    M32(puVar6 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x5c;
    M32(puVar6 + 24) = DAT_0052038c - DAT_00520384;
    M32(puVar6 + 28) = DAT_00520390 - DAT_00520388;
    M32(puVar6 + 32) = M32(0x21920e8 + 4 * DAT_00520380);
    M32(puVar6 + 36) = DAT_00520384;
    M32(puVar6 + 40) = DAT_00520388;
    M32(puVar6 + 68) = 0x46c910;
    M32(puVar6 + 64) = 0;
    f499b40(puVar6);
    *(uint32_t *)(arena + DAT_0052dcb4 + 500) = puVar6;
    puVar6 = (uint32_t)f499af0();
    M32(puVar6) = 3;
    M32(puVar6 + 44) = 0x7de;
    M32(puVar6 + 16) = (*(int *)(arena + 0x52c648 + DAT_02191e74 * 4) - DAT_0052038c) + -2 + DAT_00520384;
    M32(puVar6 + 20) = *(uint32_t *)(arena + 0x52c618 + DAT_02191e74 * 4);
    M32(puVar6 + 24) = DAT_0052038c - DAT_00520384;
    M32(puVar6 + 28) = DAT_00520390 - DAT_00520388;
    M32(puVar6 + 32) = M32(0x21920e8 + 4 * DAT_00520380);
    M32(puVar6 + 36) = DAT_00520384;
    M32(puVar6 + 40) = DAT_00520388;
    M32(puVar6 + 68) = 0x46c910;
    M32(puVar6 + 64) = 0;
    f499b40(puVar6);
    *(uint32_t *)(arena + DAT_0052dcb4 + 0x1f8) = puVar6;
    puVar6 = (uint32_t)f499af0();
    M32(puVar6) = 3;
    M32(puVar6 + 44) = 0x7df;
    M32(puVar6 + 16) = (*(int *)(arena + 0x52c648 + DAT_02191e74 * 4) - DAT_0052038c) + -2 + DAT_00520384;
    M32(puVar6 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x17;
    M32(puVar6 + 24) = DAT_0052038c - DAT_00520384;
    M32(puVar6 + 28) = DAT_00520390 - DAT_00520388;
    M32(puVar6 + 32) = M32(0x21920e8 + 4 * DAT_00520380);
    M32(puVar6 + 36) = DAT_00520384;
    M32(puVar6 + 40) = DAT_00520388;
    M32(puVar6 + 68) = 0x46c910;
    M32(puVar6 + 64) = 0;
    f499b40(puVar6);
    *(uint32_t *)(arena + DAT_0052dcb4 + 0x1fc) = puVar6;
    puVar6 = (uint32_t)f499af0();
    M32(puVar6) = 3;
    M32(puVar6 + 44) = 0x7e0;
    M32(puVar6 + 16) = (*(int *)(arena + 0x52c648 + DAT_02191e74 * 4) - DAT_0052038c) + -2 + DAT_00520384;
    M32(puVar6 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x2e;
    M32(puVar6 + 24) = DAT_0052038c - DAT_00520384;
    M32(puVar6 + 28) = DAT_00520390 - DAT_00520388;
    M32(puVar6 + 32) = M32(0x21920e8 + 4 * DAT_00520380);
    M32(puVar6 + 36) = DAT_00520384;
    M32(puVar6 + 40) = DAT_00520388;
    M32(puVar6 + 68) = 0x46c910;
    M32(puVar6 + 64) = 0;
    f499b40(puVar6);
    *(uint32_t *)(arena + DAT_0052dcb4 + 0x200) = puVar6;
    puVar6 = (uint32_t)f499af0();
    M32(puVar6) = 3;
    M32(puVar6 + 44) = 0x7e1;
    M32(puVar6 + 16) = (*(int *)(arena + 0x52c690 + DAT_02191e74 * 4) - DAT_0052038c) + -2 + DAT_00520384;
    M32(puVar6 + 20) = *(uint32_t *)(arena + 0x52c618 + DAT_02191e74 * 4);
    M32(puVar6 + 24) = DAT_0052038c - DAT_00520384;
    M32(puVar6 + 28) = DAT_00520390 - DAT_00520388;
    M32(puVar6 + 32) = M32(0x21920e8 + 4 * DAT_00520380);
    M32(puVar6 + 36) = DAT_00520384;
    M32(puVar6 + 40) = DAT_00520388;
    M32(puVar6 + 68) = 0x46c910;
    M32(puVar6 + 64) = 0;
    f499b40(puVar6);
    *(uint32_t *)(arena + DAT_0052dcb4 + 0x204) = puVar6;
    puVar6 = (uint32_t)f499af0();
    M32(puVar6) = 3;
    M32(puVar6 + 44) = 0x7e2;
    M32(puVar6 + 16) = (*(int *)(arena + 0x52c690 + DAT_02191e74 * 4) - DAT_0052038c) + -2 + DAT_00520384;
    M32(puVar6 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x19;
    M32(puVar6 + 24) = DAT_0052038c - DAT_00520384;
    M32(puVar6 + 28) = DAT_00520390 - DAT_00520388;
    M32(puVar6 + 32) = M32(0x21920e8 + 4 * DAT_00520380);
    M32(puVar6 + 36) = DAT_00520384;
    M32(puVar6 + 40) = DAT_00520388;
    M32(puVar6 + 68) = 0x46c910;
    M32(puVar6 + 64) = 0;
    f499b40(puVar6);
    *(uint32_t *)(arena + DAT_0052dcb4 + 0x208) = puVar6;
  }
  puVar6 = (uint32_t)f499af0();
  M32(puVar6) = 2;
  M32(puVar6 + 44) = 0x7e4;
  M32(puVar6 + 16) = ((*(int *)(arena + 0x52c270 + DAT_02191e74 * 4) +
               *(int *)(arena + 0x52c240 + DAT_02191e74 * 4)) - DAT_005200d0) + 3 + DAT_005200c8;
  iVar8 = DAT_0052014c + (*(int *)(arena + 0x52c288 + DAT_02191e74 * 4) - DAT_00520144);
  M32(puVar6 + 20) = iVar8;
  *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + 4) + 0x30) = iVar8;
  M32(puVar6 + 24) = DAT_00520080 - DAT_00520078;
  M32(puVar6 + 28) = DAT_00520084 - DAT_0052007c;
  M32(puVar6 + 32) = M32(0x21920e8 + 4 * DAT_00520074);
  M32(puVar6 + 36) = DAT_00520078;
  M32(puVar6 + 40) = DAT_0052007c;
  M32(puVar6 + 68) = 0x466220;
  M32(puVar6 + 72) = 0x4661e0;
  M32(puVar6 + 64) = 0;
  f499b40(puVar6);
  *(uint32_t *)(arena + DAT_02219b38 + 0x20) = puVar6;
  puVar6 = (uint32_t)f499af0();
  M32(puVar6) = 1;
  M32(puVar6 + 44) = 0x7e5;
  M32(puVar6 + 16) = ((*(int *)(arena + 0x52c270 + DAT_02191e74 * 4) +
               *(int *)(arena + 0x52c240 + DAT_02191e74 * 4)) - DAT_005200d0) + DAT_005200c8;
  M32(puVar6 + 20) = *(uint32_t *)(arena + 0x52c288 + DAT_02191e74 * 4);
  M32(puVar6 + 24) = DAT_00520148 - DAT_00520140;
  iVar13 = DAT_0052014c;
  iVar8 = DAT_00520144;
  M32(puVar6 + 32) = 0;
  M32(puVar6 + 36) = 0;
  M32(puVar6 + 28) = iVar13 - iVar8;
  M32(puVar6 + 40) = 0;
  M32(puVar6 + 68) = 0;
  M32(puVar6 + 72) = 0x4662c0;
  M32(puVar6 + 64) = 0;
  f499b40(puVar6);
  *(uint32_t *)(arena + DAT_02219b38 + 0x28) = puVar6;
  puVar6 = (uint32_t)f499af0();
  M32(puVar6) = 1;
  M32(puVar6 + 44) = 0x7e6;
  M32(puVar6 + 16) = *(int *)(arena + 0x52c270 + DAT_02191e74 * 4) + 2;
  M32(puVar6 + 20) = *(int *)(arena + 0x52c2a0 + DAT_02191e74 * 4) + 2;
  M32(puVar6 + 24) = *(int *)(arena + 0x52c240 + DAT_02191e74 * 4) + -4;
  iVar8 = *(int *)(arena + 0x52c288 + DAT_02191e74 * 4);
  iVar13 = *(int *)(arena + 0x52c2a0 + DAT_02191e74 * 4);
  iVar2 = *(int *)(arena + 0x52c258 + DAT_02191e74 * 4);
  M32(puVar6 + 32) = 0;
  M32(puVar6 + 36) = 0;
  M32(puVar6 + 40) = 0;
  M32(puVar6 + 28) = (iVar8 - iVar13) + -2 + iVar2;
  M32(puVar6 + 68) = 0;
  M32(puVar6 + 72) = 0x466fc0;
  M32(puVar6 + 64) = 0;
  f499b40(puVar6);
  puVar6 = (uint32_t)f499af0();
  M32(puVar6) = 1;
  M32(puVar6 + 44) = 0x7e7;
  M32(puVar6 + 16) = ((*(int *)(arena + 0x52c270 + DAT_02191e74 * 4) +
               *(int *)(arena + 0x52c240 + DAT_02191e74 * 4)) - DAT_005200d0) + DAT_005200c8;
  M32(puVar6 + 20) = ((*(int *)(arena + 0x52c288 + DAT_02191e74 * 4) +
               *(int *)(arena + 0x52c258 + DAT_02191e74 * 4)) - DAT_00520160) + 1 + DAT_00520158;
  M32(puVar6 + 24) = DAT_00520148 - DAT_00520140;
  iVar13 = DAT_0052014c;
  iVar8 = DAT_00520144;
  M32(puVar6 + 32) = 0;
  M32(puVar6 + 36) = 0;
  M32(puVar6 + 28) = iVar13 - iVar8;
  M32(puVar6 + 40) = 0;
  M32(puVar6 + 68) = 0;
  M32(puVar6 + 72) = 0x466300;
  M32(puVar6 + 64) = 0;
  f499b40(puVar6);
  *(uint32_t *)(arena + DAT_02219b38 + 0x24) = puVar6;
  puVar6 = (uint32_t)f499af0();
  M32(puVar6) = 0;
  M32(puVar6 + 44) = 0x7e8;
  M32(puVar6 + 16) = *(uint32_t *)(arena + 0x52c2b8 + DAT_02191e74 * 4);
  M32(puVar6 + 20) = *(uint32_t *)(arena + 0x52c2d0 + DAT_02191e74 * 4);
  M32(puVar6 + 24) = DAT_00520184 - DAT_0052017c;
  M32(puVar6 + 28) = DAT_00520188 - DAT_00520180;
  M32(puVar6 + 32) = M32(0x21920e8 + 4 * DAT_00520178);
  M32(puVar6 + 36) = DAT_0052017c;
  M32(puVar6 + 40) = DAT_00520180;
  M32(puVar6 + 68) = 0;
  M32(puVar6 + 72) = 0x4671e0;
  *(uint8_t *)(arena + (int)puVar6 + 0x39) = 0x4f;
  M32(puVar6 + 64) = 0;
  f499b40(puVar6);
  *(uint32_t *)(arena + DAT_0052dcb4 + 0x1c) = puVar6;
  if (DAT_021e7154 == 1) {
    puVar6 = (uint32_t)f499af0();
    M32(puVar6) = 0;
    M32(puVar6 + 44) = 0x7e8;
    M32(puVar6 + 16) = *(uint32_t *)(arena + 0x52d1a0 + DAT_02191e74 * 4);
    M32(puVar6 + 20) = *(uint32_t *)(arena + 0x52d1b8 + DAT_02191e74 * 4);
    M32(puVar6 + 24) = DAT_00520184 - DAT_0052017c;
    M32(puVar6 + 28) = DAT_00520188 - DAT_00520180;
    M32(puVar6 + 32) = M32(0x21920e8 + 4 * DAT_00520178);
    M32(puVar6 + 36) = DAT_0052017c;
    M32(puVar6 + 40) = DAT_00520180;
    M32(puVar6 + 68) = 0;
    M32(puVar6 + 72) = 0x4671a0;
    *(uint8_t *)(arena + (int)puVar6 + 0x39) = 0x4f;
    M32(puVar6 + 64) = 0;
    f499b40(puVar6);
    *(uint32_t *)(arena + DAT_0052dcb4 + 0x18) = puVar6;
    M32(puVar6 + 4) = 3;
  }
  else {
    *(uint32_t *)(arena + DAT_0052dcb4 + 0x18) = 0;
  }
  puVar6 = (uint32_t)f499af0();
  M32(puVar6) = 1;
  M32(puVar6 + 44) = 0x7e9;
  M32(puVar6 + 16) = *(uint32_t *)(arena + 0x52c2b8 + DAT_02191e74 * 4);
  M32(puVar6 + 20) = *(uint32_t *)(arena + 0x52c2e8 + DAT_02191e74 * 4);
  M32(puVar6 + 24) = DAT_00520184 - DAT_0052017c;
  iVar13 = DAT_00520098;
  iVar8 = DAT_00520090;
  M32(puVar6 + 32) = 0;
  M32(puVar6 + 36) = 0;
  M32(puVar6 + 28) = iVar13 - iVar8;
  M32(puVar6 + 40) = 0;
  M32(puVar6 + 68) = 0;
  M32(puVar6 + 72) = 0x466430;
  M32(puVar6 + 64) = 0;
  *(uint8_t *)(arena + puVar6 + 56) = 0x42;
  *(uint8_t *)(arena + (int)puVar6 + 0x39) = 0x44;
  f499b40(puVar6);
  *(uint32_t *)(arena + DAT_0052dcb4 + 0x20) = puVar6;
  if (DAT_021e7154 == 1) {
    puVar6 = (uint32_t)f499af0();
    M32(puVar6) = 1;
    M32(puVar6 + 44) = 0;
    M32(puVar6 + 16) = DAT_00520488;
    M32(puVar6 + 20) = DAT_0052048c;
    M32(puVar6 + 24) = DAT_00520490 - DAT_00520488;
    iVar13 = DAT_00520494;
    iVar8 = DAT_0052048c;
    M32(puVar6 + 32) = 0;
    M32(puVar6 + 36) = 0;
    M32(puVar6 + 28) = iVar13 - iVar8;
    M32(puVar6 + 40) = 0;
    M32(puVar6 + 68) = 0;
    M32(puVar6 + 72) = 0x466f00;
    M32(puVar6 + 64) = 0;
    f499b40(puVar6);
    *(uint32_t *)(arena + DAT_0052dcb4 + 0x24) = puVar6;
    puVar6 = (uint32_t)f499af0();
    M32(puVar6) = 1;
    M32(puVar6 + 44) = 1;
    M32(puVar6 + 16) = DAT_0052049c;
    M32(puVar6 + 20) = DAT_005204a0;
    M32(puVar6 + 24) = DAT_005204a4 - DAT_0052049c;
    iVar13 = DAT_005204a8;
    iVar8 = DAT_005204a0;
    M32(puVar6 + 32) = 0;
    M32(puVar6 + 36) = 0;
    M32(puVar6 + 28) = iVar13 - iVar8;
    M32(puVar6 + 40) = 0;
    M32(puVar6 + 68) = 0;
    M32(puVar6 + 72) = 0x466f00;
    M32(puVar6 + 64) = 0;
    f499b40(puVar6);
    *(uint32_t *)(arena + DAT_0052dcb4 + 0x28) = puVar6;
    puVar6 = (uint32_t)f499af0();
    M32(puVar6) = 1;
    M32(puVar6 + 44) = 2;
    M32(puVar6 + 16) = DAT_005204b0;
    M32(puVar6 + 20) = DAT_005204b4;
    M32(puVar6 + 24) = DAT_005204b8 - DAT_005204b0;
    iVar13 = DAT_005204bc;
    iVar8 = DAT_005204b4;
    M32(puVar6 + 32) = 0;
    M32(puVar6 + 36) = 0;
    M32(puVar6 + 28) = iVar13 - iVar8;
    M32(puVar6 + 40) = 0;
    M32(puVar6 + 68) = 0;
    M32(puVar6 + 72) = 0x466f00;
    M32(puVar6 + 64) = 0;
    f499b40(puVar6);
    *(uint32_t *)(arena + DAT_0052dcb4 + 0x2c) = puVar6;
    puVar6 = (uint32_t)f499af0();
    M32(puVar6) = 1;
    M32(puVar6 + 44) = 3;
    M32(puVar6 + 16) = DAT_005204c4;
    M32(puVar6 + 20) = DAT_005204c8;
    M32(puVar6 + 24) = DAT_005204cc - DAT_005204c4;
    iVar13 = DAT_005204d0;
    iVar8 = DAT_005204c8;
    M32(puVar6 + 32) = 0;
    M32(puVar6 + 36) = 0;
    M32(puVar6 + 28) = iVar13 - iVar8;
    M32(puVar6 + 40) = 0;
    M32(puVar6 + 68) = 0;
    M32(puVar6 + 72) = 0x466f00;
    M32(puVar6 + 64) = 0;
    f499b40(puVar6);
    *(uint32_t *)(arena + DAT_0052dcb4 + 0x30) = puVar6;
    puVar6 = (uint32_t)f499af0();
    M32(puVar6) = 1;
    M32(puVar6 + 44) = 4;
    M32(puVar6 + 16) = DAT_005204d8;
    M32(puVar6 + 20) = DAT_005204dc;
    M32(puVar6 + 24) = DAT_005204e0 - DAT_005204d8;
    iVar13 = DAT_005204e4;
    iVar8 = DAT_005204dc;
    M32(puVar6 + 32) = 0;
    M32(puVar6 + 36) = 0;
    M32(puVar6 + 28) = iVar13 - iVar8;
    M32(puVar6 + 40) = 0;
    M32(puVar6 + 68) = 0;
    M32(puVar6 + 72) = 0x466f00;
    M32(puVar6 + 64) = 0;
    f499b40(puVar6);
    *(uint32_t *)(arena + DAT_0052dcb4 + 0x34) = puVar6;
  }
  DAT_02219b40 = (uint32_t)f499af0();
  M32(DAT_02219b40 + 4) = 3;
  M32(DAT_02219b40) = 1;
  M32(DAT_02219b40 + 44) = 3000;
  M32(DAT_02219b40 + 16) = 0;
  M32(DAT_02219b40 + 20) = 0;
  M32(DAT_02219b40 + 24) = 800;
  M32(DAT_02219b40 + 28) = 600;
  M32(DAT_02219b40 + 32) = 0;
  M32(DAT_02219b40 + 36) = 0;
  M32(DAT_02219b40 + 40) = 0;
  M32(DAT_02219b40 + 68) = 0;
  M32(DAT_02219b40 + 72) = 0x4686e0;
  M32(DAT_02219b40 + 64) = 0;
  f499b40(DAT_02219b40);
  iVar13 = 0;
  iVar8 = 0xe8;
  puVar16 = DAT_0052dcb4;
  do {
    if (iVar8 != 0x130) {
      pvVar4 = lib_malloc(0x34);
      *(uint32_t *)(arena + DAT_0052dcb4 + iVar8) = pvVar4;
      *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x2c) = 0;
      *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 4) = iVar13;
      pvVar4 = lib_malloc(0x34);
      *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x24) = pvVar4;
      *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x24) + 0x10) = 0;
      *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x20) = 0;
      *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x24) + 0x2c) = 0;
      M8(M32(DAT_0052dcb4 + iVar8)) = 0;
      *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 8) = 0;
      puVar16 = DAT_0052dcb4;
      *(uint32_t *)(arena + iVar8 + 0x2219510) =
           *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x24);
    }
    iVar8 = iVar8 + 4;
    iVar13 = iVar13 + 1;
  } while (iVar8 < 0x144);
  if (DAT_021e7154 == 1) {
    *(uint32_t *)(arena + *(int *)(arena + puVar16 + 0xe8) + 8) = 2;
  }
  else {
    *(uint32_t *)(arena + *(int *)(arena + puVar16 + 0xe8) + 8) = 3;
  }
  *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xe8) + 0xc) =
       *(uint32_t *)(arena + 0x52c390 + DAT_02191e74 * 4);
  *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xe8) + 0x10) =
       *(uint32_t *)(arena + 0x52c3a8 + DAT_02191e74 * 4);
  *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xe8) + 0x14) =
       *(uint32_t *)(arena + 0x52c3c0 + DAT_02191e74 * 4);
  *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xe8) + 0x18) =
       *(uint32_t *)(arena + 0x52c3d8 + DAT_02191e74 * 4);
  *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xe8) + 0x1c) =
       *(uint32_t *)(arena + 0x52c3f0 + DAT_02191e74 * 4);
  *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xe8) + 0x24) + 0x10) = 2;
  puVar6 = (uint32_t)f4d2b3f(0x24);
  if (puVar6 == (uint32_t)0x0) {
    puVar15 = (uint32_t)0x0;
  }
  else {
    puVar15 = puVar6 + 4;
    M32(puVar6) = 2;
    f4b925e(puVar15,0x10,2,0x430300,0x47dc40);
  }
  *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xe8) + 0x24) + 4) = puVar15;
  iVar8 = *(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xe8) + 0x24) + 4);
  iVar13 = *(int *)(arena + iVar8 + 4);
  str_assign_k(iVar8 + 0, (uint32_t)(DAT_00535e20));
  iVar8 = *(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xe8) + 0x24) + 4);
  iVar13 = *(int *)(arena + iVar8 + 0x14);
  str_assign_k(iVar8 + 16, (uint32_t)(DAT_00535e24));
  *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xe8) + 0x20) =
       *(uint32_t *)(arena + DAT_0052dcb4 + 0xb0);
  *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xe8) + 0x24) + 0x2c) =
       *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xe8) + 0x20);
  f4674b0(*(uint32_t *)(arena + DAT_0052dcb4 + 0xe8),0xffffffff);
  f4693a0(*(uint32_t *)(arena + DAT_0052dcb4 + 0xe8),0xffffffff);
  if (DAT_021e7154 == 1) {
    *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xec) + 8) = 2;
  }
  else {
    *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xec) + 8) = 3;
  }
  *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xec) + 0xc) =
       *(uint32_t *)(arena + 0x52c408 + DAT_02191e74 * 4);
  *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xec) + 0x10) =
       *(uint32_t *)(arena + 0x52c420 + DAT_02191e74 * 4);
  *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xec) + 0x14) =
       *(uint32_t *)(arena + 0x52c438 + DAT_02191e74 * 4);
  *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xec) + 0x18) =
       *(uint32_t *)(arena + 0x52c450 + DAT_02191e74 * 4);
  *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xec) + 0x1c) =
       *(uint32_t *)(arena + 0x52c468 + DAT_02191e74 * 4);
  *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xec) + 0x24) + 0x10) = 0x1d;
  puVar6 = (uint32_t)f4d2b3f(0x1d4);
  if (puVar6 == (uint32_t)0x0) {
    puVar15 = (uint32_t)0x0;
  }
  else {
    puVar15 = puVar6 + 4;
    M32(puVar6) = 0x1d;
    f4b925e(puVar15,0x10,0x1d,0x430300,0x47dc40);
  }
  *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xec) + 0x24) + 4) = puVar15;
  iVar8 = *(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xec) + 0x24) + 4);
  iVar13 = *(int *)(arena + iVar8 + 4);
  str_assign_k(iVar8 + 0, (uint32_t)(DAT_00535eec));
LAB_0046fd50:
  iStack_24 = 0x10;
  puStack_28 = 0x535d88;
  do {
    iVar8 = *(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xec) + 0x24) + 4) + iStack_24;
    iVar13 = *(int *)(arena + iVar8 + 4);
  str_assign_k(iVar8 + 0, (uint32_t)(M32(puStack_28)));
    iStack_24 = iStack_24 + 0x10;
    puStack_28 = puStack_28 + 4;
  } while (iStack_24 < 0x1d0);
  *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xec) + 0x20) = 0;
  *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xec) + 0x24) + 0x2c) =
       *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xec) + 0x20);
  f4674b0(*(uint32_t *)(arena + DAT_0052dcb4 + 0xec),0xffffffff);
  f4693a0(*(uint32_t *)(arena + DAT_0052dcb4 + 0xec),0xffffffff);
  f46d740();
  puStack_28 = (uint32_t)0x5;
  iVar8 = 0xfc;
  iStack_1c = 0xd8;
  iStack_24 = *(int *)(arena + 0x52c360 + DAT_02191e74 * 4);
  do {
    *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 8) = 3;
    *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0xc) =
         *(uint32_t *)(arena + 0x52c480 + DAT_02191e74 * 4);
    *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x10) =
         ((DAT_005201d8 - DAT_005201d0) + 1) * ((int)puStack_28 + -2) + iStack_24;
    *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x14) =
         *(uint32_t *)(arena + 0x52c498 + DAT_02191e74 * 4);
    *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x18) =
         *(uint32_t *)(arena + 0x52c3d8 + DAT_02191e74 * 4);
    *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x1c) =
         *(uint32_t *)(arena + 0x52c3f0 + DAT_02191e74 * 4);
    *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x24) + 0x10) = 4;
    puVar6 = (uint32_t)f4d2b3f(0x44);
    if (puVar6 == (uint32_t)0x0) {
      puVar15 = (uint32_t)0x0;
    }
    else {
      puVar15 = puVar6 + 4;
      M32(puVar6) = 4;
      f4b925e(puVar15,0x10,4,0x430300,0x47dc40);
    }
    *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x24) + 4) = puVar15;
    uVar9 = 0xffffffff;
    iVar13 = *(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x24) + 4);
    uStack_14 = iVar13;
  str_assign_k(uStack_14 + 0, (uint32_t)(0x52a06c));
    uVar9 = 0xffffffff;
    iVar13 = *(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x24) + 4);
    uStack_14 = iVar13 + 0x10;
  str_assign_k(uStack_14 + 0, (uint32_t)(0x52a068));
    uVar9 = 0xffffffff;
    iVar13 = *(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x24) + 4);
    uStack_14 = iVar13 + 0x20;
  str_assign_k(uStack_14 + 0, (uint32_t)(0x52a064));
    uVar9 = 0xffffffff;
    iVar13 = *(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x24) + 4);
    uStack_14 = iVar13 + 0x30;
  str_assign_k(uStack_14 + 0, (uint32_t)(0x52a060));
    iVar13 = iStack_1c;
    *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x20) = (int)(char)((signed char)M8(0x2219b99 + iStack_1c));
    *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x24) + 0x2c) =
         *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x20);
    f4674b0(*(uint32_t *)(arena + DAT_0052dcb4 + iVar8),0xffffffff);
    f4693a0(*(uint32_t *)(arena + DAT_0052dcb4 + iVar8),0xffffffff);
    iStack_1c = iVar13 + -0x48;
    puStack_28 = (uint32_t)((int)puStack_28 + -1);
    iVar8 = iVar8 + -4;
  } while (-0x48 < iStack_1c);
  puStack_28 = (uint32_t)0x16;
  iVar8 = 0x140;
  iStack_1c = 0xd8;
  *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + DAT_0221d384 * 4 + 0xf0) + 8) = 2;
  iStack_24 = *(int *)(arena + 0x52c360 + DAT_02191e74 * 4);
  do {
    *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 8) = 3;
    *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0xc) =
         *(uint32_t *)(arena + 0x52d0b0 + DAT_02191e74 * 4);
    *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x10) =
         ((DAT_005201d8 - DAT_005201d0) + 1) * ((int)puStack_28 + -0x13) + iStack_24;
    *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x14) =
         *(uint32_t *)(arena + 0x52d0c8 + DAT_02191e74 * 4);
    *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x18) =
         *(uint32_t *)(arena + 0x52c3d8 + DAT_02191e74 * 4);
    *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x1c) =
         *(uint32_t *)(arena + 0x52c3f0 + DAT_02191e74 * 4);
    *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x24) + 0x10) = 5;
    puVar6 = (uint32_t)f4d2b3f(0x54);
    if (puVar6 == (uint32_t)0x0) {
      puVar15 = (uint32_t)0x0;
    }
    else {
      puVar15 = puVar6 + 4;
      M32(puVar6) = 5;
      f4b925e(puVar15,0x10,5,0x430300,0x47dc40);
    }
    *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x24) + 4) = puVar15;
    uVar9 = 0xffffffff;
    iVar13 = *(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x24) + 4);
    uStack_14 = iVar13;
  str_assign_k(uStack_14 + 0, (uint32_t)(0x52a058));
    uVar9 = 0xffffffff;
    iVar13 = *(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x24) + 4);
    uStack_14 = iVar13 + 0x10;
  str_assign_k(uStack_14 + 0, (uint32_t)(0x52a050));
    f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x24) + 4) + 0x20, 0x52a048);
    f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x24) + 4) + 0x30, 0x52a040);
    f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x24) + 4) + 0x40, 0x52a038);
    iVar13 = iStack_1c;
    *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x20) = (uint32_t)(uint8_t)((signed char)M8(0x2219b9b + iStack_1c));
    *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x24) + 0x2c) =
         *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x20);
    f4674b0(*(uint32_t *)(arena + DAT_0052dcb4 + iVar8),0xffffffff);
    f4693a0(*(uint32_t *)(arena + DAT_0052dcb4 + iVar8),0xffffffff);
    iStack_1c = iVar13 + -0x48;
    piVar1 = (DAT_0052dcb4 + iVar8);
    puStack_28 = (uint32_t)((int)puStack_28 + -1);
    iVar8 = iVar8 + -4;
    *(uint32_t *)(arena + M32(piVar1) + 8) = 0;
    if (iStack_1c < -0x47) {
      *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 0x134) + 8) = 2;
      iStack_24 = *(int *)(arena + 0x52c360 + DAT_02191e74 * 4);
      f47dc20(SCR_STR, SCR_ALLOC);
      puStack_28 = (uint32_t)0xd;
      iVar8 = 0x11c;
      puStack_18 = 0x536290;
      uStack_14 = 0xd8;
      do {
        *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 8) = 3;
        *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0xc) =
             *(uint32_t *)(arena + 0x52c4e0 + DAT_02191e74 * 4);
        *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x10) =
             ((DAT_005201d8 - DAT_005201d0) + 1) * ((int)puStack_28 + -10) + iStack_24;
        *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x14) =
             *(uint32_t *)(arena + 0x52c4f8 + DAT_02191e74 * 4);
        *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x18) =
             *(uint32_t *)(arena + 0x52c3d8 + DAT_02191e74 * 4);
        *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x1c) =
             *(uint32_t *)(arena + 0x52c3f0 + DAT_02191e74 * 4);
        *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x24) + 0x10) = 3;
        puVar6 = (uint32_t)f4d2b3f(0x84);
        if (puVar6 == (uint32_t)0x0) {
          puVar15 = (uint32_t)0x0;
        }
        else {
          puVar15 = puVar6 + 4;
          M32(puVar6) = 8;
          f4b925e(puVar15,0x10,8,0x430300,0x47dc40);
        }
        iStack_1c = 0;
        pbVar10 = 0x5354d1;
        *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x24) + 4) = puVar15;
        puVar6 = puStack_18;
        do {
          f47ddc0((SCR_STR), M32(puVar6));
          f47de70(SCR_STR, 0x52a034);
          f47de70(SCR_STR, M32(0x535808 + 4 * M8(pbVar10)));
          f47dc80(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x24) + 4) + iStack_1c, SCR_STR);
          pbVar10 = pbVar10 + 0x14;
          puVar6 = puVar6 + 4;
          iStack_1c = iStack_1c + 0x10;
        } while ((int)pbVar10 < 0x53550d);
        f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x24) + 4) + 0x30, 0x21e71ec);
        uVar9 = uStack_14;
        if ((char)((signed char)M8(0x2219b97 + uStack_14)) < '\0') {
          if (*(char *)(arena + uStack_14 + 0x2219e67) == -2) {
            *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x20) = 4;
            f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x24) + 4) + 0x40, 0x2219b58 + uStack_14);
            *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 8) = 3;
          }
          else {
            *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x20) = 3;
          }
        }
        else {
          *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x20) =
               (int)(char)((signed char)M8(0x2219b96 + uStack_14));
        }
        *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x24) + 0x2c) =
             *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x20);
        f4674b0(*(uint32_t *)(arena + DAT_0052dcb4 + iVar8),0xffffffff);
        f4693a0(*(uint32_t *)(arena + DAT_0052dcb4 + iVar8),0xffffffff);
        uStack_14 = uVar9 + -0x48;
        puStack_28 = (uint32_t)((int)puStack_28 + -1);
        iVar8 = iVar8 + -4;
        puStack_18 = puStack_18 - 12;
      } while (-0x48 < (int)uStack_14);
      puStack_28 = (uint32_t)0x11;
      iVar8 = 300;
      iVar13 = 0xd8;
      iStack_24 = *(int *)(arena + 0x52c360 + DAT_02191e74 * 4);
      do {
        *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 8) = 3;
        *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0xc) =
             *(uint32_t *)(arena + 0x52c510 + DAT_02191e74 * 4);
        *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x10) =
             ((DAT_005201d8 - DAT_005201d0) + 1) * ((int)puStack_28 + -0xe) + iStack_24;
        *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x14) =
             *(uint32_t *)(arena + 0x52c528 + DAT_02191e74 * 4);
        *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x18) =
             *(uint32_t *)(arena + 0x52c3d8 + DAT_02191e74 * 4);
        *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x1c) =
             *(uint32_t *)(arena + 0x52c3f0 + DAT_02191e74 * 4);
        *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x24) + 0x10) = 5;
        puVar6 = (uint32_t)f4d2b3f(0x54);
        if (puVar6 == (uint32_t)0x0) {
          puVar15 = (uint32_t)0x0;
        }
        else {
          puVar15 = puVar6 + 4;
          M32(puVar6) = 5;
          f4b925e(puVar15,0x10,5,0x430300,0x47dc40);
        }
        *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x24) + 4) = puVar15;
        f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x24) + 4) + 0, DAT_00535eec);
        f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x24) + 4) + 0x10, DAT_00535e04);
        f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x24) + 4) + 0x20, DAT_00535e08);
        f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x24) + 4) + 0x30, DAT_00535e0c);
        f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x24) + 4) + 0x40, DAT_00535e10);
        *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x20) = (int)(char)((signed char)M8(0x2219b95 + iVar13));
        *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x24) + 0x2c) =
             *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8) + 0x20);
        f4674b0(*(uint32_t *)(arena + DAT_0052dcb4 + iVar8),0xffffffff);
        f4693a0(*(uint32_t *)(arena + DAT_0052dcb4 + iVar8),0xffffffff);
        iVar13 = iVar13 + -0x48;
        puStack_28 = (uint32_t)((int)puStack_28 + -1);
        iVar8 = iVar8 + -4;
      } while (-0x48 < iVar13);
      if (DAT_021e7154 == 0) {
        *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 0x120) + 8) = 3;
        *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 0x134) + 8) = 3;
      }
      iVar8 = 3;
      iStack_24 = *(int *)(arena + 0x52c360 + DAT_02191e74 * 4);
      do {
        *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x100) + 8) = 2;
        *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x100) + 0xc) =
             *(uint32_t *)(arena + 0x52c4b0 + DAT_02191e74 * 4);
        *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x100) + 0x10) =
             ((DAT_005201d8 - DAT_005201d0) + 1) * iVar8 + iStack_24;
        *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x100) + 0x14) =
             *(uint32_t *)(arena + 0x52c4c8 + DAT_02191e74 * 4);
        *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x100) + 0x18) =
             *(uint32_t *)(arena + 0x52c3d8 + DAT_02191e74 * 4);
        *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x100) + 0x1c) =
             *(uint32_t *)(arena + 0x52c540 + DAT_02191e74 * 4);
        if (iVar8 == 0) {
          *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + 0x100) + 0x24) + 0x10) = 1;
          puVar6 = (uint32_t)f4d2b3f(0x14);
          if (puVar6 == (uint32_t)0x0) {
            puVar15 = (uint32_t)0x0;
          }
          else {
            puVar15 = puVar6 + 4;
            M32(puVar6) = 1;
            f4b925e(puVar15,0x10,1,0x430300,0x47dc40);
          }
          *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + 0x100) + 0x24) + 4) = puVar15;
          *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 0x100) + 8) = 3;
        }
        else {
          *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x100) + 0x24) + 0x10) =
               0xc;
          puVar6 = (uint32_t)f4d2b3f(0xc4);
          if (puVar6 == (uint32_t)0x0) {
            puVar15 = (uint32_t)0x0;
          }
          else {
            puVar15 = puVar6 + 4;
            M32(puVar6) = 0xc;
            f4b925e(puVar15,0x10,0xc,0x430300,0x47dc40);
          }
          *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x100) + 0x24) + 4) =
               puVar15;
          f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x100) + 0x24) + 4) + 0x10, DAT_00535ee8);
          f471240(SCR_TMP);
          f4d0315(SCR_TMP,0x52a02c,DAT_0053622c);
          uVar7 = f471250(SCR_TMP);
          f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x100) + 0x24) + 4) + 0x20, uVar7);
          f4d0315(SCR_TMP,0x52a024,DAT_0053622c);
          uVar7 = f471250(SCR_TMP);
          f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x100) + 0x24) + 4) + 0x30, uVar7);
          f4d0315(SCR_TMP,0x52a01c,DAT_0053622c);
          uVar7 = f471250(SCR_TMP);
          f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x100) + 0x24) + 4) + 0x40, uVar7);
          f4d0315(SCR_TMP,0x52a014,DAT_0053622c);
          uVar7 = f471250(SCR_TMP);
          f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x100) + 0x24) + 4) + 0x50, uVar7);
          f4d0315(SCR_TMP,0x52a00c,DAT_0053622c);
          uVar7 = f471250(SCR_TMP);
          f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x100) + 0x24) + 4) + 0x60, uVar7);
          f4d0315(SCR_TMP,0x52a004,DAT_0053622c);
          uVar7 = f471250(SCR_TMP);
          f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x100) + 0x24) + 4) + 0x70, uVar7);
          f4d0315(SCR_TMP,0x529ffc,DAT_0053622c);
          uVar7 = f471250(SCR_TMP);
          f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x100) + 0x24) + 4) + 0x80, uVar7);
          f4d0315(SCR_TMP,0x529ff4,DAT_0053622c);
          uVar7 = f471250(SCR_TMP);
          f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x100) + 0x24) + 4) + 0x90, uVar7);
          f4d0315(SCR_TMP,0x529fec,DAT_0053622c);
          uVar7 = f471250(SCR_TMP);
          f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x100) + 0x24) + 4) + 0xa0, uVar7);
          f4d0315(SCR_TMP,0x529fe4,DAT_0053622c);
          uVar7 = f471250(SCR_TMP);
          f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x100) + 0x24) + 4) + 0xb0, uVar7);
          f4d2e04();
        }
        if (DAT_021e7154 == 0) {
          *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x100) + 8) = 3;
        }
        iVar13 = iVar8 * 0x48;
        f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x100) + 0x24) + 4) + 0, 0x2219b58 + iVar13);
        cVar3 = ((signed char)M8(0x2219b97 + iVar13));
        if (cVar3 == -2) {
          *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x100) + 0x20) = 0;
          if (iVar8 == DAT_0221d384) {
            *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x120) + 8) = 2;
          }
          else {
            *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x120) + 8) = 3;
          }
          if (DAT_021e7154 == 1) {
            *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0xf0) + 8) = 2;
            *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x134) + 8) = 2;
          }
        }
        else if (cVar3 < '\0') {
          if ((cVar3 == -1) && (((signed char)M8(0x2219b96 + iVar13)) == -1)) {
            *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x100) + 0x20) = 1;
            *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0xf0) + 8) = 0;
            *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x134) + 8) = 0;
            *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x120) + 8) = 0;
            *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x110) + 8) = 0;
          }
          else {
            *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x100) + 0x20) = 0;
            *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0xf0) + 8) = 0;
            *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x134) + 8) = 0;
            *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x120) + 8) = 0;
            *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x110) + 8) = 0;
          }
        }
        else {
          *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x100) + 0x20) = cVar3 + 2;
          if (DAT_021e7154 == 1) {
            *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0xf0) + 8) = 2;
            *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x134) + 8) = 2;
            *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x120) + 8) = 2;
            *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x110) + 8) = 2;
          }
        }
        *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x100) + 0x24) + 0x2c) =
             *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x100) + 0x20);
        f4674b0(*(uint32_t *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x100),0xffffffff);
        f4693a0(*(uint32_t *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x100),0xffffffff);
        if ((((signed char)M8(0x2219b94 + iVar13)) != -1) && (iVar8 != 0)) {
          if (DAT_021e7154 == 1) {
            f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x100) + 0x24) + 4) + 0x10, DAT_00535e14);
            *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x100) + 0x24) + 0x10)
                 = 2;
            *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x100) + 0x24) + 0x14)
                 = 0;
            *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x100) + 0x24) + 0x1c)
                 = 2;
          }
          else {
            *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x100) + 0x24) + 0x10)
                 = 1;
            *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x100) + 0x24) + 0x1c)
                 = 1;
          }
          *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x100) + 0x20) = 0;
          *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar8 * 4 + 0x100) + 0x1c) = 0x22;
        }
        iVar8 = iVar8 + -1;
      } while (-1 < iVar8);
      if (*(int *)(arena + DAT_0052dcb4 + 0x10) == 4) {
        f466560();
      }
      else {
        f466640();
      }
      f468e20();
      DAT_0052f07c = 10;
      f47c6c0();
      M8(DAT_0052dcb4 + 1) = 1;
      f47dc40(SCR_STR);
      f4d2e04();
      return;
    }
  } while( true );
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
/* name_list_dialog_build. Ghidra FUN_00471260. Builds the list box record at 0x2219b38 (0x34 bytes) with a copy of
   the names of the records at 0x221cb60, then the scroll handle, three buttons (4000..4002), two arrows and one
   click row per visible line. The string copy follows the game's string class (see str_assign_r).
   ORIGINAL BUG (docs/original-bugs.md, 0x471260): when a box is still open, its string array is freed with the
   address of the first string (+4), which is 4 bytes past the block, and the strings are not destroyed. Kept here. */
static void str_assign_r(uint32_t obj, uint32_t src) {
    uint32_t uVar5 = 0xffffffffu;
    uint32_t pcVar9 = src;
    uint32_t uVar6;
    uint32_t iVar2;
    uint8_t cVar1 = 0;

    do {
        if (uVar5 == 0) break;
        uVar5--;
        cVar1 = M8(pcVar9);
        pcVar9++;
    } while (cVar1 != 0);
    uVar5 = ~uVar5 - 1;
    if (uVar5 > 0xfffffffdu) {
        f4cbb10();
    }
    iVar2 = M32(obj + 4);
    if (iVar2 == 0 || (cVar1 = M8(iVar2 - 1)) == 0 || cVar1 == 0xff) {
        if (uVar5 != 0) {
            if (0x1f < M32(obj + 0xc) || M32(obj + 0xc) < uVar5) {
                if (iVar2 != 0) {
                    cVar1 = M8(iVar2 - 1);
                    if (cVar1 == 0 || cVar1 == 0xff) {
                        f4d2b68(iVar2 - 1);
                    } else {
                        M8(iVar2 - 1) = (uint8_t)(cVar1 - 1);
                    }
                }
                M32(obj + 4) = 0;
                M32(obj + 8) = 0;
                M32(obj + 0xc) = 0;
                goto L_realloc;
            }
            goto L_copy;
        }
        if (iVar2 != 0) {
            cVar1 = M8(iVar2 - 1);
            if (cVar1 != 0 && cVar1 != 0xff) {
                M8(iVar2 - 1) = (uint8_t)(cVar1 - 1);
                M32(obj + 4) = 0;
                M32(obj + 8) = 0;
                M32(obj + 0xc) = 0;
                return;
            }
            f4d2b68(iVar2 - 1);
        }
        M32(obj + 4) = 0;
        M32(obj + 8) = 0;
        M32(obj + 0xc) = 0;
    } else if (uVar5 == 0) {
        M8(iVar2 - 1) = (uint8_t)(cVar1 - 1);
        M32(obj + 4) = 0;
        M32(obj + 8) = 0;
        M32(obj + 0xc) = 0;
    } else {
L_realloc:
        f47e8a0(obj, uVar5);
L_copy:
        uVar6 = 0;
        {
            uint32_t dst = M32(obj + 4);
            uint32_t s = src;
            uint32_t k;
            for (k = uVar5 >> 2; k != 0; k--) {
                M32(dst) = M32(s);
                s += 4;
                dst += 4;
            }
            for (k = uVar5 & 3; k != 0; k--) {
                M8(dst) = M8(s);
                s += 1;
                dst += 1;
            }
            (void)uVar6;
        }
        M32(obj + 8) = uVar5;
        M8(M32(obj + 4) + uVar5) = 0;
    }
}

void f471260(void) {
    uint32_t bx;
    uint32_t p;
    uint32_t iVar7;
    uint32_t iVar8;
    uint32_t iVar10;
    uint32_t iVar2;
    uint32_t local_1c;
    uint32_t local_14;
    uint32_t local_18;
    uint32_t piVar3;

    f49af30();
    M32(0x2191e88) = 1;
    iVar10 = (uint32_t)(S(PT(0x52c198)) + (S(M32(0x520094)) - S(M32(0x52008c))) * 2);
    iVar7 = M32(0x520098) - M32(0x520090);
    M32(0x2191eb0) = 0;
    M32(0x2191ea8) = 0;
    if (M32(0x2219b38) != 0) {
        if (M32(M32(0x2219b38) + 0x10) != 0) {
            f4b903b(M32(M32(0x2219b38) + 4));
        }
        f4b903b(M32(0x2219b38));
        M32(0x2219b38) = 0;
    }
    bx = lib_malloc(0x34);
    M32(0x2219b38) = bx;
    M32(bx + 0x18) = (uint32_t)(S(PT(0x52c0c0)) - S(PT(0x52c1f8)) - S(PT(0x52c1e0)) - S(M32(0x520160))
                                - S(M32(0x52014c)) + S(M32(0x520158)) - 8 + S(M32(0x520144)));
    M32(bx + 0x14) = 0;
    M32(bx + 0x10) = M32(0x221d368);
    iVar8 = M32(0x221d368);
    if (iVar8 == 0) {
        M32(bx + 4) = 0;
    } else {
        piVar3 = f4d2b3f(iVar8 * 0x10 + 4);
        if (piVar3 == 0) {
            piVar3 = 0;
        } else {
            M32(piVar3) = iVar8;
            piVar3 += 4;
            f4b925e(piVar3, 0x10, iVar8, 0x430300, 0x47dc40);
        }
        local_1c = 0x221cb60;
        local_14 = 0;
        M32(bx + 4) = piVar3;
        if ((int32_t)M32(0x221d368) > 0) {
            local_18 = 0;
            do {
                iVar8 = M32(bx + 4) + local_18;
                /* the name of the record (+0x14) is copied into element iVar8 */
                str_assign_r(iVar8, local_1c + 0x14);
                local_1c = local_1c + M32(local_1c + 0x10) + 0x14;
                local_14++;
                local_18 += 0x10;
            } while ((int32_t)local_14 < (int32_t)M32(0x221d368));
        }
    }
    M32(bx + 0x2c) = 0xffffffffu;
    M32(bx + 0xc) = 0;
    M32(bx + 0x1c) = (uint32_t)((S(PT(0x52c0c0)) - S(PT(0x52c1f8)) - S(PT(0x52c1e0))) / 13);
    iVar8 = M32(bx + 0x1c);
    if (S(M32(bx + 0x10)) <= S(M32(bx + 0x1c))) {
        iVar8 = M32(bx + 0x10);
    }
    M32(bx + 0x1c) = iVar8;

    p = f499af0();
    M32(p) = 2;
    M32(p + 0x2c) = 0;
    M32(p + 0x10) = (uint32_t)(((S(PT(0x52c0a8)) - S(PT(0x52c1c8))) + S(PT(0x52c078))) - S(M32(0x5200d0)) + 3 + S(M32(0x5200c8)));
    iVar8 = (uint32_t)(((S(PT(0x52c090)) + S(PT(0x52c1e0))) - S(M32(0x520144))) + S(M32(0x52014c)));
    M32(p + 0x14) = iVar8;
    M32(bx + 0x30) = iVar8;
    M32(p + 0x18) = M32(0x520080) - M32(0x520078);
    M32(p + 0x1c) = M32(0x520084) - M32(0x52007c);
    M32(p + 0x20) = M32(0x21920e8 + M32(0x520074) * 4);
    M32(p + 0x24) = M32(0x520078);
    M32(p + 0x28) = M32(0x52007c);
    M32(p + 0x44) = 0x466220;
    M32(p + 0x48) = 0x4661e0;
    M32(p + 0x40) = 0;
    f499b40(p);
    M32(bx + 0x20) = p;

    p = f499af0();
    M32(0x2191ea8) = p;
    M32(p) = 1;
    M32(p + 0x2c) = 4000;
    M32(p + 0x10) = PT(0x52c108);
    M32(p + 0x14) = PT(0x52c120);
    M32(p + 0x18) = iVar10;
    M32(p + 0x1c) = iVar7;
    M32(p + 0x20) = 0;
    M32(p + 0x24) = 0;
    M32(p + 0x28) = 0;
    M32(p + 0x44) = 0;
    M32(p + 0x48) = 0x466500;
    M32(p + 0x40) = 0;
    M8(p + 0x38) = 0x42;
    M8(p + 0x39) = 0x44;
    f499b40(p);

    p = f499af0();
    M32(0x2191eac) = p;
    M32(p) = 1;
    M32(p + 0x2c) = 0xfa1;
    M32(p + 0x10) = PT(0x52c108) + PT(0x52c1b0) + iVar10;
    M32(p + 0x14) = PT(0x52c120);
    M32(p + 0x18) = iVar10;
    M32(p + 0x1c) = iVar7;
    M32(p + 0x20) = 0;
    M32(p + 0x24) = 0;
    M32(p + 0x28) = 0;
    M32(p + 0x44) = 0;
    M32(p + 0x48) = 0x466540;
    M32(p + 0x40) = 0;
    M8(p + 0x38) = 0x42;
    M8(p + 0x39) = 0x44;
    f499b40(p);

    p = f499af0();
    M32(0x2191eb0) = p;
    M32(p) = 1;
    M32(p + 0x2c) = 0xfa2;
    M32(p + 0x10) = PT(0x52c108) + (PT(0x52c1b0) + iVar10) * 2;
    M32(p + 0x14) = PT(0x52c120);
    M32(p + 0x18) = iVar10;
    M32(p + 0x1c) = iVar7;
    M32(p + 0x20) = 0;
    M32(p + 0x24) = 0;
    M32(p + 0x28) = 0;
    M32(p + 0x44) = 0;
    M32(p + 0x48) = 0x466360;
    M32(p + 0x40) = 0;
    M8(p + 0x38) = 0x42;
    M8(p + 0x39) = 0x44;
    f499b40(p);

    p = f499af0();
    M32(p) = 1;
    M32(p + 0x2c) = 0xfa3;
    M32(p + 0x10) = ((S(PT(0x52c0a8)) - S(PT(0x52c1c8))) + S(PT(0x52c078))) - S(M32(0x5200d0)) + S(M32(0x5200c8));
    M32(p + 0x14) = PT(0x52c090) + PT(0x52c1e0);
    M32(p + 0x18) = M32(0x520148) - M32(0x520140);
    iVar7 = M32(0x52014c);
    iVar10 = M32(0x520144);
    M32(p + 0x20) = 0;
    M32(p + 0x24) = 0;
    M32(p + 0x1c) = iVar7 - iVar10;
    M32(p + 0x28) = 0;
    M32(p + 0x44) = 0;
    M32(p + 0x48) = 0x4662c0;
    M32(p + 0x40) = 0;
    f499b40(p);
    M32(bx + 0x28) = p;

    p = f499af0();
    M32(p) = 1;
    M32(p + 0x2c) = 0xfa4;
    M32(p + 0x10) = ((S(PT(0x52c0a8)) - S(PT(0x52c1c8))) + S(PT(0x52c078))) - S(M32(0x5200d0)) + S(M32(0x5200c8));
    M32(p + 0x14) = (uint32_t)(((S(PT(0x52c090)) - S(PT(0x52c1f8))) + S(PT(0x52c0c0))) - S(M32(0x520160)) + 1 + S(M32(0x520158)));
    M32(p + 0x18) = M32(0x52015c) - M32(0x520154);
    iVar7 = M32(0x520160);
    iVar10 = M32(0x520158);
    M32(p + 0x20) = 0;
    M32(p + 0x24) = 0;
    M32(p + 0x1c) = iVar7 - iVar10;
    M32(p + 0x28) = 0;
    M32(p + 0x44) = 0;
    M32(p + 0x48) = 0x466300;
    M32(p + 0x40) = 0;
    f499b40(p);
    M32(bx + 0x24) = p;

    iVar10 = 0;
    if (S(M32(bx + 0x1c)) > 0) {
        iVar7 = 0;
        do {
            p = f499af0();
            M32(p) = 1;
            M32(p + 0x2c) = iVar10;
            M32(p + 0x10) = PT(0x52c1c8) + PT(0x52c078);
            M32(p + 0x14) = PT(0x52c090) + PT(0x52c1e0) + iVar7;
            iVar8 = (uint32_t)(((S(PT(0x52c0a8)) + S(PT(0x52c1c8)) * -2) - S(M32(0x520160))) + S(M32(0x520158)));
            M32(p + 0x1c) = 0xd;
            M32(p + 0x18) = iVar8;
            M32(p + 0x20) = 0;
            M32(p + 0x24) = 0;
            M32(p + 0x28) = 0;
            M32(p + 0x44) = 0x466340;
            M32(p + 0x48) = 0;
            M32(p + 0x40) = 0;
            f499b40(p);
            iVar10++;
            iVar7 += 0xd;
        } while (S(iVar10) < S(M32(bx + 0x1c)));
    }
    (void)iVar2;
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
/* lobby_screen_free. Ghidra FUN_00471af0. Frees the textures and drop downs, then the minimaps. */
void f471af0(void) {
    uint32_t pb;
    uint32_t i;

    if (M32(0x2192070) != 0) { f4a1fb0(M32(0x2192070)); M32(0x2192070) = 0; }
    if (M32(0x2192104) != 0) { f4a1fb0(M32(0x2192104)); M32(0x2192104) = 0; }
    if (M32(0x2192108) != 0) { f4a1fb0(M32(0x2192108)); M32(0x2192108) = 0; }
    if (M32(0x219210c) != 0) { f4a1fb0(M32(0x219210c)); M32(0x219210c) = 0; }
    pb = M32(0x52dcb4);
    M8(pb) = 0;
    M8(0x2191e8c) = 0;
    for (i = 0xe8; i < 0x144; i += 4) {
        if (i != 0x130) {
            f467350(M32(pb + i));
        }
    }
    if (M32(pb + 4) != 0) {
        uint32_t s = M32(pb + 4);
        uint32_t iVar1 = M32(s + 4);
        if (iVar1 != 0) {
            f4b92e0(iVar1, 0x10, M32(iVar1 - 4), 0x47dc40);
            f4d2b68(iVar1 - 4);
        }
        f4d2b68(M32(s + 8));
        f4b903b(M32(pb + 4));
        M32(pb + 4) = 0;
    }
    M32(0x2219b38) = 0;
    for (i = 0x38; i < 0xac; i += 4) {
        f4a1fc0(M32(pb + i));
    }
}

/* 0x471c20  Ghidra FUN_00471c20 */
/* name_list_dialog_draw. Ghidra FUN_00471c20. Draws the name list dialog (see notes/P1.18e). */
void f471c20(void) {
    int32_t iVar4;
    int32_t iVar6;
    int32_t iVar7;
    int32_t iVar8;
    uint32_t uVar1;
    uint32_t uVar2;
    uint32_t uVar5;
    uint32_t puVar3;
    uint32_t b;

    f4a2500(M32(0x21920e8));
    f4a1e40(M32(0x51fcf4), M32(0x51fcf8), 0, 0, M32(0x51fcfc) - M32(0x51fcf4), M32(0x51fd00) - M32(0x51fcf8));
    f4a2500(M32(0x21920ec));
    f4a1e40(M32(0x51fd58), M32(0x51fd5c), PT(0x52bd18), PT(0x52bd30),
            M32(0x51fd60) - M32(0x51fd58), M32(0x51fd64) - M32(0x51fd5c));
    f4a2500(M32(0x21920f4));
    f4a1e40(M32(0x51fd6c), M32(0x51fd70), PT(0x52bd48),
            (uint32_t)((S(M32(0x51fd70) - M32(0x51fd78)) + S(M32(0x51a638))) / 2),
            M32(0x51fd74) - M32(0x51fd6c), M32(0x51fd78) - M32(0x51fd70));
    f4a2500(M32(0x21920f8));
    f4a1e40(M32(0x51fd80), M32(0x51fd84), PT(0x52bd60),
            (uint32_t)((S(M32(0x51fd84) - M32(0x51fd8c)) + S(M32(0x51a638))) / 2),
            M32(0x51fd88) - M32(0x51fd80), M32(0x51fd8c) - M32(0x51fd84));
    f4a23b0(0x82000000);
    f4a1f50(0, 0, 800, 600);
    f4a23b0(0xffffffff);
    f459cc0(PT(0x52c078), PT(0x52c090), PT(0x52c0a8), PT(0x52c0c0));
    iVar4 = PS(0x52c138);
    f45a040(PT(0x52c078) + iVar4, PT(0x52c150) + PT(0x52c090),
            (uint32_t)(PS(0x52c0a8) + iVar4 * -2), (uint32_t)(PS(0x52c0c0) + iVar4 * -2));
    f4a23b0(0x82000000);
    iVar4 = PS(0x52c138) * 2 + 8;
    f4a1f50(PT(0x52c078) + 4 + PT(0x52c138), PT(0x52c150) + 4 + PT(0x52c090),
            (uint32_t)(PS(0x52c0a8) - iVar4), (uint32_t)(PS(0x52c0c0) - iVar4));
    f4a23b0(0xffffffff);
    f4a2430(M32(0x21e7130));
    f4a2550(1);
    f4a1f00((uint32_t)(PS(0x52c168) + PS(0x52c078)), (uint32_t)(PS(0x52c180) + PS(0x52c090)), M32(0x535dfc));

    uVar1 = M32(M32(0x2191eac) + 4) & 0xfffffff;
    iVar7 = S(M32(0x520094) - M32(0x52008c));
    iVar8 = S(M32(0x520098) - M32(0x520090));
    uVar2 = M32(M32(0x2191eb0) + 4) & 0xfffffff;
    uVar5 = M32(M32(0x2191ea8) + 4) & 0xfffffff;
    f4a2500(M32(0x21920e8 + M32(0x520088) * 4));
    iVar4 = iVar8 * (int32_t)uVar5;
    f4a1e40(M32(0x52008c), (uint32_t)(M32(0x520090) + iVar4), PT(0x52c108), PT(0x52c120), (uint32_t)iVar7, (uint32_t)iVar8);
    f4a1e40(M32(0x5200a0), (uint32_t)(M32(0x5200a4) + iVar4),
            (uint32_t)(PS(0x52c198) + PS(0x52c108) + iVar7), PT(0x52c120),
            M32(0x5200a8) - M32(0x5200a0), (uint32_t)iVar8);
    f4a25c0(M32(0x5200b4), (uint32_t)(M32(0x5200b8) + iVar4), (uint32_t)(PS(0x52c108) + iVar7), PT(0x52c120),
            M32(0x5200bc) - M32(0x5200b4), M32(0x5200c0) - M32(0x5200b8), PT(0x52c198), M32(0x5200c0) - M32(0x5200b8));
    f4a23b0(0xff000000);
    f4a2550(3);
    if (uVar5 == 1) {
        f4a23b0(0xffffeb9b);
    }
    f4a1f00((uint32_t)((PS(0x52c198) >> 1) + PS(0x52c108) + iVar7), PT(0x52c120) + 3, M32(0x535e00));
    f4a23b0(0xffffffff);

    iVar6 = iVar8 * (int32_t)uVar1;
    iVar4 = PS(0x52c1b0) + PS(0x52c198) + iVar7 * 2;
    f4a1e40(M32(0x52008c), (uint32_t)(M32(0x520090) + iVar6), (uint32_t)(PS(0x52c108) + iVar4), PT(0x52c120),
            (uint32_t)iVar7, (uint32_t)iVar8);
    f4a1e40(M32(0x5200a0), (uint32_t)(M32(0x5200a4) + iVar6),
            (uint32_t)(PS(0x52c198) + PS(0x52c108) + iVar4 + iVar7), PT(0x52c120),
            M32(0x5200a8) - M32(0x5200a0), (uint32_t)iVar8);
    f4a25c0(M32(0x5200b4), (uint32_t)(M32(0x5200b8) + iVar6), (uint32_t)(PS(0x52c108) + iVar4 + iVar7), PT(0x52c120),
            M32(0x5200bc) - M32(0x5200b4), M32(0x5200c0) - M32(0x5200b8), PT(0x52c198), M32(0x5200c0) - M32(0x5200b8));
    f4a23b0(0xff000000);
    if (uVar1 == 1) {
        f4a23b0(0xffffeb9b);
    }
    f4a1f00((uint32_t)((PS(0x52c198) >> 1) + PS(0x52c108) + iVar4 + iVar7), PT(0x52c120) + 3, M32(0x535ee4));
    iVar4 = iVar4 * 2;
    f4a23b0(0xffffffff);

    iVar6 = iVar8 * (int32_t)uVar2;
    f4a1e40(M32(0x52008c), (uint32_t)(M32(0x520090) + iVar6), (uint32_t)(PS(0x52c108) + iVar4), PT(0x52c120),
            (uint32_t)iVar7, (uint32_t)iVar8);
    f4a1e40(M32(0x5200a0), (uint32_t)(M32(0x5200a4) + iVar6),
            (uint32_t)(PS(0x52c198) + PS(0x52c108) + iVar4 + iVar7), PT(0x52c120),
            M32(0x5200a8) - M32(0x5200a0), (uint32_t)iVar8);
    f4a25c0(M32(0x5200b4), (uint32_t)(M32(0x5200b8) + iVar6), (uint32_t)(PS(0x52c108) + iVar4 + iVar7), PT(0x52c120),
            M32(0x5200bc) - M32(0x5200b4), M32(0x5200c0) - M32(0x5200b8), PT(0x52c198), M32(0x5200c0) - M32(0x5200b8));
    f4a23b0(0xff000000);
    if (uVar2 == 1) {
        f4a23b0(0xffffeb9b);
    }
    f4a1f00((uint32_t)((PS(0x52c198) >> 1) + PS(0x52c108) + iVar4 + iVar7), PT(0x52c120) + 3, M32(0x535e50));
    f4a23b0(0xffffffff);

    f465e20((uint32_t)(PS(0x52c078) + PS(0x52c1c8)), (uint32_t)(PS(0x52c090) + PS(0x52c1e0)),
            (uint32_t)(PS(0x52c0a8) + PS(0x52c1c8) * -2),
            (uint32_t)((PS(0x52c0c0) - PS(0x52c1f8)) - PS(0x52c1e0)));
    f466090((uint32_t)((((PS(0x52c0a8) - PS(0x52c1c8)) + PS(0x52c078)) - M32(0x5200d0)) + M32(0x5200c8)),
            (uint32_t)(PS(0x52c090) + PS(0x52c1e0)),
            (uint32_t)((PS(0x52c0c0) - PS(0x52c1f8)) - PS(0x52c1e0)), 1);
    f4a2550(1);

    iVar6 = 0;
    iVar4 = PS(0x52c1c8);
    iVar7 = PS(0x52c078);
    iVar8 = PS(0x52c1e0) + PS(0x52c090);
    b = M32(0x2219b38);
    if (S(M32(b + 0x1c)) > 0) {
        do {
            if (iVar6 == S(M32(b + 0x2c)) - S(M32(b + 0x14))) {
                f4a23b0(0xffffff69);
            }
            puVar3 = M32((S(M32(b + 0x14)) + iVar6) * 0x10 + M32(b + 4) + 4);
            if (puVar3 == 0) {
                puVar3 = 0x4ededc;
            }
            f47c600((uint32_t)(iVar4 + 0xc + iVar7), (uint32_t)iVar8, puVar3, 0xae);
            f4a23b0(0xffffffff);
            iVar6++;
            iVar8 += 0xd;
        } while (iVar6 < S(M32(b + 0x1c)));
    }
    f499c20();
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
/* castle_plan_draw. Ghidra FUN_00472400. param_1 is a list of dwords ending with -1 (type bits 16..21,
   column bits 10..14, row bits 4..8). Draws the black box, the grid, then buildings (type < 0x22) and weapons. */
void f472400(uint32_t param_1) {
    uint32_t p = param_1;
    int32_t iVar1;
    int32_t iVar3;
    int32_t iVar4;
    uint32_t uVar5;
    uint32_t entry;

    f438f80();
    f4a23b0(0xff000000);
    f4a1f50(S(M32(0x52c5a0 + CUR4)) + 3,
            (S(M32(0x52c5b8 + CUR4)) - S(M32(0x52c5e8 + CUR4))) + 2, 0xc1, 0x91);
    f4a23b0(0xff404040);
    iVar4 = 0;
    do {
        f4a1f50(S(M32(0x52c5a0 + CUR4)) + 3 + iVar4,
                (S(M32(0x52c5b8 + CUR4)) - S(M32(0x52c5e8 + CUR4))) + 2, 1, 0x91);
        iVar4 += 6;
    } while (iVar4 < 0xc1);
    iVar4 = 0;
    do {
        f4a1f50(S(M32(0x52c5a0 + CUR4)) + 3,
                (S(M32(0x52c5b8 + CUR4)) - S(M32(0x52c5e8 + CUR4))) + 2 + iVar4, 0xc1, 1);
        iVar4 += 6;
    } while (iVar4 < 0x91);

    iVar3 = 0;
    iVar4 = S(M32(p));
    while (iVar4 != -1 && iVar3 < 0x100) {
        iVar3++;
        entry = (uint32_t)iVar4;
        uVar5 = (entry >> 0x10) & 0x3f;
        p += 4;
        if (uVar5 < 0x22) {
            f4a23b0(M32(0x560d14));
            iVar1 = (int8_t)M8(0x536480 + uVar5) * 6 - 1;
            f4a1f50(S(M32(0x52c5a0 + CUR4)) + 4 + (int32_t)(((entry >> 10) & 0x1f) * 6),
                    ((int32_t)(((entry >> 4) & 0x1f) * 6) - S(M32(0x52c5e8 + CUR4))) + 3 + S(M32(0x52c5b8 + CUR4)),
                    (uint32_t)iVar1, (uint32_t)iVar1);
        }
        iVar4 = S(M32(p));
    }

    iVar3 = 0;
    iVar4 = S(M32(param_1));
    p = param_1;
    while (iVar4 != -1 && iVar3 < 0x100) {
        iVar4 = S(M32(p));
        iVar3++;
        p += 4;
        entry = (uint32_t)iVar4;
        uVar5 = (entry >> 0x10) & 0x3f;
        if (0x21 < uVar5) {
            f4a23b0(M32(0x561114));
            iVar1 = (int8_t)M8(0x536480 + uVar5) * 6 - 1;
            f4a1f50(S(M32(0x52c5a0 + CUR4)) + 4 + (int32_t)(((entry >> 10) & 0x1f) * 6),
                    ((int32_t)(((entry >> 4) & 0x1f) * 6) - S(M32(0x52c5e8 + CUR4))) + 3 + S(M32(0x52c5b8 + CUR4)),
                    (uint32_t)iVar1, (uint32_t)iVar1);
        }
        iVar4 = S(M32(p));
    }
    /* Ghidra shows FUN_004a23b0 with no argument here; its argument is not recovered (UNVERIFIED): 0 */
    f4a23b0(0);
}

/* 0x472610  Ghidra FUN_00472610 */
/* match_setup_pack. Ghidra FUN_00472610. Copies the slot table (0x2219b95, 0x48 bytes per entry) and the
   settings of the options block into the match setup record at param_1 (0x1c bytes per entry, flags at +0xa0). */
void f472610(int32_t param_1) {
    uint32_t p1 = (uint32_t)param_1;
    uint32_t puVar1 = 0x2219b95;
    uint32_t puVar2 = p1 + 0x21;
    uint32_t pb = M32(0x52dcb4);
    uint32_t uVar3;
    uint32_t i;

    do {
        M8(puVar2 - 1) = M8(puVar1 + 4);
        M8(puVar2) = M8(puVar1);
        M8(puVar2 + 1) = M8(puVar1 + 5);
        M8(puVar2 + 2) = M8(puVar1 + 2);
        M8(puVar2 + 3) = M8(puVar1 + 1);
        M8(puVar2 + 4) = M8(puVar1 + 6);
        M32(puVar2 - 5) = M32(puVar1 - 9);
        M8(puVar2 + 5) = M8(puVar1 + 7);
        M8(puVar2 + 6) = M8(puVar1 + 8);
        if ((int8_t)M8(puVar1 + 2) < 0) {
            for (i = 0; i < 0x10; i++) {
                M8(puVar2 + i - 0x15) = M8(puVar1 + i - 0x3d);
            }
        }
        puVar1 += 0x48;
        puVar2 += 0x1c;
    } while ((int32_t)puVar1 < 0x2219cb5);

    M8(p1 + 0x8c) = M8(pb + 0x160);
    M8(p1 + 0x8d) = M8(pb + 0x164);
    M8(p1 + 0x8e) = M8(pb + 0x168);
    M8(p1 + 0x8f) = M8(pb + 0x16c);
    M8(p1 + 0x90) = M8(pb + 0x170);
    M8(p1 + 0x91) = M8(pb + 0x17c);
    M8(p1 + 0x92) = M8(pb + 0xac);
    M8(p1 + 0x93) = M8(pb + 0x178);
    M32(p1 + 0x98) = M32(pb + 0x180);
    M32(p1 + 0x9c) = M32(pb + 0x174);
    M8(p1 + 0x94) = M8(pb + 0x10);
    M8(p1 + 0x95) = M8(pb + 0xb0);
    M8(p1 + 0x96) = M8(pb + 0x14);

    uVar3 = (M8(pb + 0x14d) != 0);
    if (M8(pb + 0x150) != 0) uVar3 |= 2;
    if (M8(pb + 0x152) != 0) uVar3 |= 4;
    if (M8(pb + 0x154) != 0) uVar3 |= 8;
    if (M8(pb + 0x156) != 0) uVar3 |= 0x10;
    if (M8(pb + 0x149) != 0) uVar3 |= 0x20;
    if (M8(pb + 0x14b) != 0) uVar3 |= 0x40;
    if (M8(pb + 0x14e) != 0) uVar3 |= 0x80;
    if (M8(pb + 0x151) != 0) uVar3 |= 0x100;
    if (M8(pb + 0x153) != 0) uVar3 |= 0x200;
    if (M8(pb + 0x155) != 0) uVar3 |= 0x400;
    if (M8(pb + 0x157) != 0) uVar3 |= 0x800;
    if (M8(pb + 0x148) != 0) uVar3 |= 0x1000;
    if (M8(pb + 0x14a) != 0) uVar3 |= 0x2000;
    if (M8(pb + 0x14c) != 0) uVar3 |= 0x4000;
    M32(p1 + 0xa0) = uVar3;
}

/* 0x472830  Ghidra FUN_00472830 */
/* match_setup_unpack. Ghidra FUN_00472830. The reverse of 0x472610: reads the match setup record at param_1 back
   into the slot table and the options block. Entry index DAT_0221d384 (UNVERIFIED: a dword) is skipped. */
#define SETFLAG(addr, cond) (M8(addr) = ((cond) ? 1u : 0u))
void f472830(int32_t param_1) {
    uint32_t p1 = (uint32_t)param_1;
    uint32_t iVar1 = M32(0x221d384);
    uint32_t pb = M32(0x52dcb4);
    uint32_t iVar4;
    uint32_t puVar2;
    uint32_t puVar3;
    uint32_t iVar5;

    if (pb != 0) {
        iVar4 = 0;
        puVar2 = 0x2219b99;
        puVar3 = p1 + 0x20;
        do {
            M8(puVar2 + 2) = M8(puVar3 + 5);
            M8(puVar2) = M8(puVar3);
            if (iVar4 != iVar1) {
                M8(puVar2 - 4) = M8(puVar3 + 1);
                M8(puVar2 + 1) = M8(puVar3 + 2);
                M8(puVar2 - 2) = M8(puVar3 + 3);
                M8(puVar2 - 3) = M8(puVar3 + 4);
                M32(puVar2 - 0xd) = M32(puVar3 - 4);
                M8(puVar2 + 3) = M8(puVar3 + 6);
                M8(puVar2 + 4) = M8(puVar3 + 7);
                if ((int8_t)M8(puVar2 + 3) >= 0) {
                    M8(puVar2 + 3) = 0xfe;
                }
                if ((int8_t)M8(puVar2 - 2) < 0) {
                    for (iVar5 = 0; iVar5 < 0x10; iVar5++) {
                        M8(puVar2 + iVar5 - 0x41) = M8(puVar3 + iVar5 - 0x14);
                    }
                }
                if (M8(puVar2 - 2) == 0xfe) {
                    M32(puVar2 - 0x15) = 1;
                } else {
                    M32(puVar2 - 0x15) = 0;
                }
            }
            puVar2 += 0x48;
            iVar4++;
            puVar3 += 0x1c;
        } while ((int32_t)puVar2 < 0x2219cb9);

        M32(pb + 0x160) = M8(p1 + 0x8c);
        M32(pb + 0x164) = M8(p1 + 0x8d);
        M32(pb + 0x168) = M8(p1 + 0x8e);
        M32(pb + 0x16c) = M8(p1 + 0x8f);
        M32(pb + 0x170) = M8(p1 + 0x90);
        M32(pb + 0x17c) = M8(p1 + 0x91);
        M32(pb + 0xac) = M8(p1 + 0x92);
        M32(pb + 0x178) = M8(p1 + 0x93);
        M32(pb + 0x180) = M32(p1 + 0x98);
        M32(pb + 0x174) = M32(p1 + 0x9c);
        SETFLAG(pb + 0x14, M8(p1 + 0x96) != 0);
        if (M32(pb + 0x10) != M8(p1 + 0x94)) {
            M32(pb + 0x10) = M8(p1 + 0x94);
            f47c6c0();
        }
        M32(pb + 0xb0) = M8(p1 + 0x95);
        SETFLAG(pb + 0x14d, (M8(p1 + 0xa0) & 1) != 0);
        SETFLAG(pb + 0x150, (M8(p1 + 0xa0) & 2) != 0);
        SETFLAG(pb + 0x152, (M8(p1 + 0xa0) & 4) != 0);
        SETFLAG(pb + 0x154, (M8(p1 + 0xa0) & 8) != 0);
        SETFLAG(pb + 0x156, (M8(p1 + 0xa0) & 0x10) != 0);
        SETFLAG(pb + 0x149, (M8(p1 + 0xa0) & 0x20) != 0);
        SETFLAG(pb + 0x14b, (M8(p1 + 0xa0) & 0x40) != 0);
        SETFLAG(pb + 0x14e, (int8_t)M8(p1 + 0xa0) < 0);
        SETFLAG(pb + 0x151, (M32(p1 + 0xa0) & 0x100) != 0);
        SETFLAG(pb + 0x153, (M32(p1 + 0xa0) & 0x200) != 0);
        SETFLAG(pb + 0x155, (M32(p1 + 0xa0) & 0x400) != 0);
        SETFLAG(pb + 0x157, (M32(p1 + 0xa0) & 0x800) != 0);
        SETFLAG(pb + 0x148, (M32(p1 + 0xa0) & 0x1000) != 0);
        SETFLAG(pb + 0x14a, (M32(p1 + 0xa0) & 0x2000) != 0);
        if ((M32(p1 + 0xa0) & 0x4000) != 0) {
            M8(pb + 0x14c) = 1;
            return;
        }
        M8(pb + 0x14c) = 0;
    }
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
/* Ghidra FUN_00472cf0. Draws the message box of the lobby: frames, the chat list and the name bars. */
void f472cf0(void) {
    int32_t iVar5 = (int32_t)M32(0x51a634) >> 1;
    int32_t iVar6 = (int32_t)M32(0x51a638) >> 1;
    uint32_t idx = M32(0x2191e74);
    uint32_t uVar1;
    int32_t iVar2;
    int32_t iVar3;
    int32_t iVar4;
    int32_t w = (int32_t)M32(0x52c198 + idx * 4);

    f4a2500(M32(0x21920e8));
    f4a1e40(M32(0x51fcf4), M32(0x51fcf8), 0, 0, M32(0x51fcfc) - M32(0x51fcf4), M32(0x51fd00) - M32(0x51fcf8));
    f4a2500(M32(0x21920ec));
    f4a1e40(M32(0x51fd58), M32(0x51fd5c), M32(0x52bd18 + idx * 4), M32(0x52bd30 + idx * 4),
            M32(0x51fd60) - M32(0x51fd58), M32(0x51fd64) - M32(0x51fd5c));
    f4a2500(M32(0x21920f4));
    f4a1e40(M32(0x51fd6c), M32(0x51fd70), M32(0x52bd48 + idx * 4),
            (uint32_t)(((int32_t)(M32(0x51fd70) - M32(0x51fd78)) + (int32_t)M32(0x51a638)) / 2),
            M32(0x51fd74) - M32(0x51fd6c), M32(0x51fd78) - M32(0x51fd70));
    f4a2500(M32(0x21920f8));
    f4a1e40(M32(0x51fd80), M32(0x51fd84), M32(0x52bd60 + idx * 4),
            (uint32_t)(((int32_t)(M32(0x51fd84) - M32(0x51fd8c)) + (int32_t)M32(0x51a638)) / 2),
            M32(0x51fd88) - M32(0x51fd80), M32(0x51fd8c) - M32(0x51fd84));
    f4a23b0(0x82000000);
    f4a1f50(0, 0, 800, 600);
    f4a23b0(0xffffffff);
    f459cc0((uint32_t)((iVar5 - ((int32_t)M32(0x51a834) >> 1)) - 0x14),
            (uint32_t)((iVar6 - ((int32_t)M32(0x51a838) >> 1)) - 0x28),
            M32(0x51a834) + 0x28, M32(0x51a838) + 0x50);
    f4a23b0(0x82000000);
    f4a1f50((uint32_t)(iVar5 - ((int32_t)M32(0x51a834) >> 1)),
            (uint32_t)((iVar6 - ((int32_t)M32(0x51a838) >> 1)) - 0x13), M32(0x51a834), M32(0x51a838));
    f4a23b0(0xffffffff);
    f45a040((uint32_t)(iVar5 - ((int32_t)M32(0x51a834) >> 1)),
            (uint32_t)((iVar6 - ((int32_t)M32(0x51a838) >> 1)) - 0x13), M32(0x51a834), M32(0x51a838));
    f4a2430(M32(0x21e7130));
    f4a2550(1);
    f458ae0(M32(0x21e7148), (uint32_t)((iVar5 - ((int32_t)M32(0x51a834) >> 1)) + 10),
            (uint32_t)((iVar6 - ((int32_t)M32(0x51a838) >> 1)) - 0x11),
            M32(0x51a834) - 0x14, M32(0x51a838) - 4, 0x14, 6);
    uVar1 = M32(M32(0x2191ea4) + 4) & 0xfffffff;
    iVar3 = (int32_t)(M32(0x520098) - M32(0x520090));
    iVar2 = (int32_t)(M32(0x520094) - M32(0x52008c));
    f4a2500(M32(0x21920e8 + M32(0x520088) * 4));
    iVar4 = iVar3 * (int32_t)uVar1;
    f4a1e40(M32(0x52008c), (uint32_t)(M32(0x520090) + (uint32_t)iVar4),
            (uint32_t)((iVar5 - (w >> 1)) - iVar2),
            (uint32_t)(((int32_t)M32(0x51a838) >> 1) - 8 + iVar6), (uint32_t)iVar2, (uint32_t)iVar3);
    f4a1e40(M32(0x5200a0), (uint32_t)(M32(0x5200a4) + (uint32_t)iVar4),
            (uint32_t)((w >> 1) + iVar5),
            (uint32_t)(((int32_t)M32(0x51a838) >> 1) - 8 + iVar6),
            M32(0x5200a8) - M32(0x5200a0), (uint32_t)iVar3);
    f4a25c0(M32(0x5200b4), (uint32_t)(iVar4 + (int32_t)M32(0x5200b8)),
            (uint32_t)(iVar5 - (w >> 1)),
            (uint32_t)(((int32_t)M32(0x51a838) >> 1) - 8 + iVar6),
            M32(0x5200bc) - M32(0x5200b4), M32(0x5200c0) - M32(0x5200b8),
            (uint32_t)w, M32(0x5200c0) - M32(0x5200b8));
    f4a23b0(0xff000000);
    f4a2550(3);
    if (uVar1 == 1) {
        f4a23b0(0xffffeb9b);
    }
    f4a1f00((uint32_t)iVar5, (uint32_t)(((int32_t)M32(0x51a838) >> 1) - 5 + iVar6), M32(0x535c5c));
    f4a23b0(0xffffffff);
}

/* 0x473090  Ghidra FUN_00473090 */
/* Ghidra FUN_00473090. Creates one object (dword 0x2191ea4) for the list of the message area. */
void f473090(void) {
    int32_t iVar1 = (int32_t)M32(0x52c198 + M32(0x2191e74) * 4) + (int32_t)(M32(0x520094) - M32(0x52008c)) * 2;
    int32_t iVar4 = (int32_t)M32(0x51a634) >> 1;
    int32_t iVar5 = (int32_t)M32(0x51a638) >> 1;
    int32_t iVar3 = (int32_t)(M32(0x520098) - M32(0x520090));
    uint32_t puVar2;

    M32(0x2219af8) = 0;
    M32(0x2219af4) = 0;
    puVar2 = f499af0();
    M32(0x2191ea4) = puVar2;
    M32(puVar2) = 1;
    M32(puVar2 + 0x2c) = 9999;
    M32(puVar2 + 0x10) = (uint32_t)(iVar4 - (iVar1 >> 1));
    iVar4 = (int32_t)M32(0x51a838) >> 1;
    M32(puVar2 + 0x18) = (uint32_t)iVar1;
    M32(puVar2 + 0x1c) = (uint32_t)iVar3;
    M32(puVar2 + 0x14) = (uint32_t)(iVar4 - 8 + iVar5);
    M32(puVar2 + 0x20) = 0;
    M32(puVar2 + 0x24) = 0;
    M32(puVar2 + 0x28) = 0;
    M32(puVar2 + 0x44) = 0;
    M32(puVar2 + 0x48) = 0x45c060;
    M32(puVar2 + 0x40) = 0;
    f499b40(puVar2);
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
/* shading_table_load. Ghidra FUN_00473160. Reads Data\Shading<n>_2d.dat (name built with 0x4d0315). The game
   media has no such file, so the read loop does not run there. The original keeps the name in a C++ local
   (a stack slot); the arena model has no stack, so the name is kept in a scratch cell at the end of the arena
   (ARENA_SIZE - 16), which no game address uses. ORIGINAL BUG (docs/original-bugs.md, 0x473160): the numbers are
   read into the shared empty string 0x537380 (pv below), so reading such a file would change the shared empty text. */
#define SCRATCH_CSTR (ARENA_SIZE - 16u)

static uint32_t rd_byte_shading(uint32_t h, uint32_t pv) {
    f4b8de7(h, 0x519104, pv);
    return f4b8d22(pv) & 0xffu;
}

void f473160(uint32_t param_1) {
    uint32_t pv = M32(0x53736c);
    uint32_t h;
    uint32_t p7;
    uint32_t p8;
    uint32_t k;
    uint32_t r1, r2, r3, r4;
    static const int32_t offs[8] = {-0x28, 0, 0x28, 0x50, 0x78, 0xa0, 0xc8, 0xf0};

    M32(SCRATCH_CSTR) = pv;
    f4d0315(SCRATCH_CSTR, 0x52a0c4, param_1);
    h = f4b8183(M32(SCRATCH_CSTR), 0x519270);
    if (h != 0) {
        p7 = 0x51a6f4;
        do {
            for (k = 0; k < 8; k++) {
                r1 = rd_byte_shading(h, pv);
                r2 = rd_byte_shading(h, pv);
                r3 = rd_byte_shading(h, pv);
                r4 = rd_byte_shading(h, pv);
                M32(p7 + (uint32_t)offs[k]) = (r1 << 24) | (r2 << 16) | (r3 << 8) | r4;
            }
            p8 = p7 + 4;
            p7 = p8;
        } while ((int32_t)p8 < 0x51a718);
        f4b7f9c(h);
    }
    f4d2e04();
    f4d2e04();
    f4d2e04();
    f4d2e04();
    f4d2e04();
}

/* 0x473730  Ghidra FUN_00473730 */
/* Same copy as str_assign (string object: buffer +4, length +8, capacity +0xc), but the length check is the
   constant 0xfffffffd of this function (not the max size call). Ghidra FUN_00473730 uses it twice. */
static void str_assign_k(uint32_t obj, uint32_t src) {
    uint32_t uVar5 = 0xffffffffu;
    uint32_t pcVar7 = src;
    uint32_t uVar6;
    uint8_t cVar4 = 0;

    do {
        if (uVar5 == 0) break;
        uVar5--;
        cVar4 = M8(pcVar7);
        pcVar7++;
    } while (cVar4 != 0);
    uVar6 = ~uVar5 - 1;
    if (uVar6 > 0xfffffffdu) {
        f4cbb10();
    }
    {
        uint32_t iVar2 = M32(obj + 4);
        if (iVar2 == 0 || (cVar4 = M8(iVar2 - 1)) == 0 || cVar4 == 0xff) {
            if (uVar6 != 0) {
                if (0x1f < M32(obj + 0xc) || M32(obj + 0xc) < uVar6) {
                    f47e6c0(obj, 1);
                    goto L_realloc;
                }
                goto L_copy;
            }
            f47e6c0(obj, 1);
        } else if (uVar6 == 0) {
            M8(iVar2 - 1) = (uint8_t)(cVar4 - 1);
            f47e6c0(obj, 0);
        } else {
L_realloc:
            f47e8a0(obj, uVar6);
L_copy:
            {
                uint32_t dst = M32(obj + 4);
                uint32_t s = src;
                uint32_t k;
                for (k = uVar6 >> 2; k != 0; k--) {
                    M32(dst) = M32(s);
                    s += 4;
                    dst += 4;
                }
                for (k = uVar6 & 3; k != 0; k--) {
                    M8(dst) = M8(s);
                    s += 1;
                    dst += 1;
                }
            }
            M32(obj + 8) = uVar6;
            M8(M32(obj + 4) + uVar6) = 0;
        }
    }
}

/* Ghidra FUN_00473730. Copies the names of the slots into the entries of the lobby (0x110..0x11c) and sets their
   states; on the host (screen 4) also resets the markers 0x184..0x198 and 0x1e8..0x1f8 and calls 0x469ab0. */
void f473730(void) {
    uint32_t pb = M32(0x52dcb4);
    uint32_t local_10;
    uint32_t local_c;
    uint32_t local_8;
    uint32_t iVar3;
    uint32_t iVar2;
    uint32_t uVar8 = 0;
    uint32_t puVar1;
    uint8_t cVar4 = 0;
    static const uint32_t flagoff[15] = {0x14d, 0x150, 0x152, 0x154, 0x156, 0x149, 0x14b, 0x14e,
                                         0x151, 0x153, 0x155, 0x157, 0x148, 0x14a, 0x14c};

    if (pb == 0) {
        return;
    }
    M32(M32(pb + 0xec) + 0x20) = M32(pb + 0xac);
    local_8 = 0;
    M32(M32(pb + 0xe8) + 0x20) = M32(pb + 0xb0);
    local_10 = 0x2219b58;
    local_c = 0x110;
    do {
        M32(M32(pb + local_c - 0x20) + 0x20) = (uint32_t)(int32_t)(int8_t)M8(local_10 + 0x41);
        if (S(M32(local_10 + 0x2c)) == 1) {
            iVar3 = M32(M32(M32(pb + local_c - 0x10) + 0x24) + 4);
            str_assign_k(iVar3, M32(0x535f58));
            iVar3 = M32(M32(M32(pb + local_c) + 0x24) + 4);
            str_assign_k(iVar3 + 0x40, local_10);
            M32(M32(pb + local_c) + 0x20) = 4;
            M32(M32(pb + local_c) + 8) = 3;
        } else {
            iVar3 = M32(M32(M32(pb + local_c - 0x10) + 0x24) + 4);
            str_assign_k(iVar3, local_10);
        }
        if (M8(local_10 + 0x3f) != 0xff && local_8 != M32(0x221d384)) {
            M32(M32(pb + local_c + 0x10) + 0x20) = (uint32_t)(int32_t)(int8_t)M8(local_10 + 0x3d);
        }
        local_c += 4;
        local_8++;
        local_10 += 0x48;
    } while (local_c < 0x120);

    if (S(M32(pb + 0x10)) == 4) {
        if (M8(0x2219b8c + M32(0x221d384) * 0x12) == 0) {
            iVar3 = 0x184;
            do {
                puVar1 = pb + iVar3;
                iVar3 += 4;
                M32(M32(puVar1)) = 0;
            } while (iVar3 < 0x198);
            iVar3 = 0x1e8;
            do {
                M32(M32(pb + iVar3 - 0x24)) = 3;
                puVar1 = pb + iVar3;
                iVar3 += 4;
                M32(M32(puVar1)) = 3;
            } while (iVar3 < 0x1f8);
            f469ab0();
        }
        if (S(M32(pb + 0x10)) == 4) {
            M32(M32(M32(pb + 0xe8) + 0x28)) = 0;
            M32(M32(M32(pb + 0xe8) + 0x30)) = 1;
            M32(M32(M32(pb + 0xe8) + 0x30) + 4) = 0;
            goto LAB_00473aee;
        }
    }
    M32(M32(M32(pb + 0xe8) + 0x28)) = 1;
    M32(M32(M32(pb + 0xe8) + 0x30)) = 1;
    M32(M32(M32(pb + 0xe8) + 0x30) + 4) = 3;
LAB_00473aee:
    cVar4 = 0;
    if (M32(0x21e7154) == 1) {
        iVar3 = 0;
        do {
            cVar4 = M8(pb + flagoff[iVar3]);
            iVar2 = iVar3 * 4;
            uVar8 = M32(0x5203b0);
            if (cVar4 == 0) {
                uVar8 = M32(0x5203c4);
            }
            iVar3++;
            M32(M32(pb + iVar2 + 0x184) + 0x28) = uVar8;
        } while (iVar3 < 0xf);
    }
}

/* 0x473bf0  Ghidra FUN_00473bf0 */
/* Ghidra FUN_00473bf0. Draws the game screen parts for the current player (the setup of the match page).
   Calls the drawing of 0x473730 with the flag 0x21e7154 set, then the boxes, names and buttons. */
void f473bf0(void) {
    uint32_t pb = M32(0x52dcb4);
    uint32_t uVar1;
    int32_t iVar3;
    int32_t iVar4;
    int32_t iVar6;
    uint32_t puVar2;
    uint32_t pv5;
    uint32_t pcVar7;
    uint32_t uVar8 = 0;
    int32_t iStack_4;

    M32(0x21e7154) = 1;
    f473730();
    M32(0x21e7154) = 0;
    f4a2500(M32(0x219210c));
    f4a1e40(0, 0, 0, 0, 800, 600);
    f4a2430(M32(0x21e7134));
    f4a2550(3);
    f4a1f00(PT(0x52c210), PT(0x52c228), M32(0x536048));
    f4a2550(1);
    f4a2430(M32(0x21e7130));
    f499c20();
    f4a2430(M32(0x21e7134));
    f4a2550(3);
    if ((M32(M32(pb + 0x1c) + 4) & 0xfffffff) != 0) {
        f4a23b0(0xffffeb9b);
    }
    f4a1f00((uint32_t)(PS(0x52c2b8) + 0x36), (uint32_t)(PS(0x52c2d0) + 0x14), M32(0x535edc));
    f4a23b0(0xffffffff);
    f4a2430(M32(0x21e7130));
    f4a2550(1);

    iVar3 = S(M32(0x520098) - M32(0x520090));
    uVar1 = M32(M32(pb + 0x20) + 4) & 0xfffffff;
    iVar4 = S(M32(0x520094) - M32(0x52008c));
    f4a2500(M32(0x2192100));
    iVar6 = iVar3 * (int32_t)uVar1;
    f4a1e40(M32(0x52008c), (uint32_t)(M32(0x520090) + iVar6), PT(0x52c2b8), PT(0x52c2e8), (uint32_t)iVar4, (uint32_t)iVar3);
    f4a1e40(M32(0x5200a0), (uint32_t)(M32(0x5200a4) + iVar6),
            (uint32_t)((PS(0x52c2b8) - S(M32(0x52017c))) - iVar4 + S(M32(0x520184))), PT(0x52c2e8),
            M32(0x5200a8) - M32(0x5200a0), M32(0x5200ac) - M32(0x5200a4));
    f4a25c0(M32(0x5200b4), (uint32_t)(M32(0x5200b8) + iVar6), (uint32_t)(PS(0x52c2b8) + iVar4), PT(0x52c2e8),
            M32(0x5200bc) - M32(0x5200b4), M32(0x5200c0) - M32(0x5200b8),
            (uint32_t)((S(M32(0x520184)) + iVar4 * -2) - S(M32(0x52017c))), M32(0x5200c0) - M32(0x5200b8));
    f4a23b0(0xff000000);
    f4a2550(1);
    if (uVar1 == 1) {
        f4a23b0(0xffffeb9b);
    }
    f4a1f00((uint32_t)(PS(0x52c2b8) + 0x1a), (uint32_t)(PS(0x52c2e8) + 3), M32(0x535bc4));
    f4a23b0(0xffffffff);
    f4a2430(M32(0x21e7130));
    f4a23b0(0xffffffff);

    f4a2500(M32(0x21920e8 + M32(0x5201c8) * 4));
    iVar3 = 0;
    puVar2 = 0x51a48c;
    pcVar7 = 0x2219b97;
    do {
        f4a1e40(M32(0x52021c), M32(0x520220), PT(0x52c348),
                (uint32_t)(((S(M32(0x5201d8)) - S(M32(0x5201d0))) + 1) * iVar3 + PS(0x52c360)),
                M32(0x520224) - M32(0x52021c), M32(0x520228) - M32(0x520220));
        if (M8(pcVar7) != 0xff) {
            f4a23b0(M32(puVar2));
            f4a1e40(M32(0x5201cc), M32(0x5201d0), PT(0x52c348),
                    (uint32_t)(((S(M32(0x5201d8)) - S(M32(0x5201d0))) + 1) * iVar3 + PS(0x52c360)),
                    M32(0x5201d4) - M32(0x5201cc), M32(0x5201d8) - M32(0x5201d0));
            f4a23b0(0xffffffff);
        }
        pcVar7 += 0x48;
        iVar3++;
        puVar2 += 20;
    } while (pcVar7 < 0x2219cb7);
    f4a2550(3);
    f4a2430(M32(0x21e7130));
    f4a23b0(0xffffffff);

    f4a2500(M32(0x21920e8 + M32(0x520290) * 4));
    iStack_4 = 0;
    pv5 = 0x520488;
    iVar3 = 0xb4;
    do {
        if (S(M32(pb + 0x10)) == iStack_4) {
            f4a2430(M32(0x21e7134));
            f4a23b0(0xffffffff);
            f4a1f00((uint32_t)(((S(M32(pv5 + 8)) - S(M32(pv5))) >> 1) + S(M32(pv5))),
                    (uint32_t)(((S(M32(pv5 + 12)) - S(M32(pv5 + 4))) >> 1) - 0xb + S(M32(pv5 + 4))),
                    M32(pb + iVar3));
        } else {
            f4a2430(M32(0x21e7130));
            f4a23b0(0x5a000000);
            f4a1f50(M32(pv5), M32(pv5 + 4), (uint32_t)(S(M32(pv5 + 8)) - S(M32(pv5))),
                    (uint32_t)(S(M32(pv5 + 12)) - S(M32(pv5 + 4))));
            f4a23b0(iStack_4 == S(M32(pb + 0x10)) ? 0xffffeb9b : 0xff000000);
            f4a1f00((uint32_t)(((S(M32(pv5 + 8)) - S(M32(pv5))) >> 1) + S(M32(pv5))),
                    (uint32_t)(((S(M32(pv5 + 12)) - S(M32(pv5 + 4))) >> 1) - 0xb + S(M32(pv5 + 4))),
                    M32(pb + iVar3));
            f4a23b0(0xaaaaaaaa);
            iVar4 = S(M32(pv5));
            if (iVar4 <= (S(M32(0x520294)) - S(M32(0x52029c))) + 3 + S(M32(pv5 + 8))) {
                do {
                    f4a1e40(M32(0x520294), M32(0x520298), (uint32_t)iVar4, M32(pv5 + 12),
                            M32(0x52029c) - M32(0x520294), M32(0x5202a0) - M32(0x520298));
                    iVar4 += S(M32(0x52029c)) - S(M32(0x520294));
                } while (iVar4 <= (S(M32(0x520294)) - S(M32(0x52029c))) + 3 + S(M32(pv5 + 8)));
            }
            f4a1e40(M32(0x520294), M32(0x520298),
                    (uint32_t)((S(M32(0x520294)) - S(M32(0x52029c))) + 3 + S(M32(pv5 + 8))), M32(pv5 + 12),
                    M32(0x52029c) - M32(0x520294), M32(0x5202a0) - M32(0x520298));
        }
        iStack_4++;
        iVar3 += 4;
        pv5 += 20;
    } while (iVar3 < 200);
    f4a23b0(0xaaaaaaaa);

    iVar3 = S(M32(pb + 0x10));
    if (iVar3 != 0) {
        f4a1e40(M32(0x52026c), M32(0x520270), (uint32_t)(S(M32(0x520488 + iVar3 * 20)) - 4),
                (uint32_t)(S(M32(0x520494 + iVar3 * 20)) - 1),
                M32(0x520274) - M32(0x52026c), M32(0x520278) - M32(0x520270));
    }
    iVar3 = S(M32(pb + 0x10));
    if (iVar3 != 4) {
        f4a1e40(M32(0x520258), M32(0x52025c), M32(0x520490 + iVar3 * 20),
                (uint32_t)(S(M32(0x520494 + iVar3 * 20)) - 1),
                M32(0x520260) - M32(0x520258), M32(0x520264) - M32(0x52025c));
    }
    if (S(M32(pb + 0x10)) == 4) {
        f4a2430(M32(0x21e7130));
        f4a23b0(0xff000000);
        f4a1f00((uint32_t)((PS(0x52c3c0) >> 1) + PS(0x52c390)), (uint32_t)(PS(0x52c3a8) - 0x1e), M32(0x535e48));
        f4a23b0(0xffffffff);
        f467760(M32(pb + 0xe8), 0);
    }
    f4a23b0(0xffffffff);
    iVar3 = 0xec;
    do {
        f467760(M32(pb + iVar3), 0);
        iVar3 += 4;
    } while (iVar3 < 0x130);
    iVar3 = 0x134;
    do {
        f467760(M32(pb + iVar3), 0);
        iVar3 += 4;
    } while (iVar3 < 0x144);
    iVar3 = (int32_t)M32(pb + 0xec);
    if (M32(0x2219b3c) == (uint32_t)iVar3) {
        iVar3 = (int32_t)M32(M32((uint32_t)iVar3 + 0x24) + 0x2c);
        if (iVar3 == 0) {
            uVar8 = M32(pb + 0x38);
            goto LAB_004742a8;
        }
    } else {
        iVar3 = (int32_t)M32((uint32_t)iVar3 + 0x20);
        if (iVar3 == 0) {
            uVar8 = M32(pb + 0x38);
            goto LAB_004742a8;
        }
    }
    uVar8 = M32(pb + M8(0x534efb + (uint32_t)iVar3) * 4 + 0x3c);
LAB_004742a8:
    f4a2500(uVar8);
    f4a1e40(0, 0, (uint32_t)(PS(0x52c408) + 9), (uint32_t)(PS(0x52c420) - 0x6a), 100, 100);
    f4696e0();
    f4a23b0(0xff000000);
    f4a2430(M32(0x21e7130));
    f4a2550(3);
    f4a1f00((uint32_t)((PS(0x52c498) >> 1) + PS(0x52c480)), (uint32_t)(PS(0x52c360) - 0x16), M32(0x535e38));
    f4a1f00((uint32_t)((PS(0x52d0c8) >> 1) + PS(0x52d0b0)), (uint32_t)(PS(0x52c360) - 0x16), M32(0x5361ec));
    f4a1f00((uint32_t)((PS(0x52c4c8) >> 1) + PS(0x52c4b0)), (uint32_t)(PS(0x52c360) - 0x16), M32(0x535e3c));
    f4a1f00((uint32_t)((PS(0x52c4f8) >> 1) + PS(0x52c4e0)), (uint32_t)(PS(0x52c360) - 0x16), M32(0x535e40));
    f4a1f00((uint32_t)((PS(0x52c528) >> 1) + PS(0x52c510)), (uint32_t)(PS(0x52c360) - 0x16), M32(0x535e44));
    if (S(M32(pb + 0x10)) == 4 && M8(0x2219b8c + M32(0x221d384) * 0x12) == 0) {
        f4a2550(1);
        f4a1f00(PT(0x52c600), PT(0x52c618), M32(0x535e30));
    }
    if (S(M32(pb + 0x10)) == 4) {
        f46a5c0();
        M32(0x21e7154) = 1;
        f46adc0();
        M32(0x21e7154) = 0;
    } else {
        f4a23b0(0xffffffff);
        if (M32(0x2192070) != 0) {
            f4a2500(M32(0x2192070));
            f4a1e40(0, 0, 0x1c, 0xde, 0x2e9, 0xf2);
        }
    }
    f4a23b0(0xff000000);
    f4a1f50(PT(0x52d0e0), PT(0x52d0f8), PT(0x52d110), PT(0x52d128));
    f45a040(PT(0x52d0e0), PT(0x52d0f8), PT(0x52d110), PT(0x52d128));
    if (M32(0x52dca8) != 0xffffffffu) {
        f458ae0(M32(M32(0x52dca8) * 4 + 0x5360f0), PT(0x52d140), PT(0x52d158), PT(0x52d170), PT(0x52d188), 0xf, 5);
    }
    if (M32(0x2219b3c) != 0) {
        f467760(M32(0x2219b3c), 1);
    }
    f4a23b0(0xffffffff);
}

void f466720(int8_t param_1);
void f4668a0(int8_t param_1);
void f466a20(void);
void f466bb0(void);
#define DAT_00534e9a (*(signed char *)(arena + 0x534e9a))
#define DAT_00534e9b (*(signed char *)(arena + 0x534e9b))
#define DAT_00534e9c (*(signed char *)(arena + 0x534e9c))
#define DAT_00535e2c (*(int32_t *)(arena + 0x535e2c))
#define DAT_02191e90 (*(int32_t *)(arena + 0x2191e90))
#define DAT_02219b84 (*(int32_t *)(arena + 0x2219b84))
#define DAT_02219b95 (*(uint8_t *)(arena + 0x2219b95))
#define DAT_02219b96 (*(uint8_t *)(arena + 0x2219b96))
#define DAT_02219b97 (*(uint8_t *)(arena + 0x2219b97))
#define DAT_02219b9a (*(uint8_t *)(arena + 0x2219b9a))
#define DAT_02219b9b (*(uint8_t *)(arena + 0x2219b9b))
#define DAT_02219b9c (*(uint8_t *)(arena + 0x2219b9c))
#define DAT_02219bcc (*(int32_t *)(arena + 0x2219bcc))
#define DAT_02219bdd (*(uint8_t *)(arena + 0x2219bdd))
#define DAT_02219bde (*(uint8_t *)(arena + 0x2219bde))
#define DAT_02219bdf (*(uint8_t *)(arena + 0x2219bdf))
#define DAT_02219be2 (*(uint8_t *)(arena + 0x2219be2))
#define DAT_02219be3 (*(uint8_t *)(arena + 0x2219be3))
#define DAT_02219be4 (*(uint8_t *)(arena + 0x2219be4))
#define DAT_02219c14 (*(int32_t *)(arena + 0x2219c14))
#define DAT_02219c25 (*(uint8_t *)(arena + 0x2219c25))
#define DAT_02219c26 (*(uint8_t *)(arena + 0x2219c26))
#define DAT_02219c27 (*(uint8_t *)(arena + 0x2219c27))
#define DAT_02219c2a (*(uint8_t *)(arena + 0x2219c2a))
#define DAT_02219c2b (*(uint8_t *)(arena + 0x2219c2b))
#define DAT_02219c2c (*(uint8_t *)(arena + 0x2219c2c))
#define DAT_02219c5c (*(int32_t *)(arena + 0x2219c5c))
#define DAT_02219c6d (*(uint8_t *)(arena + 0x2219c6d))
#define DAT_02219c6e (*(uint8_t *)(arena + 0x2219c6e))
#define DAT_02219c6f (*(uint8_t *)(arena + 0x2219c6f))
#define DAT_02219c72 (*(uint8_t *)(arena + 0x2219c72))
#define DAT_02219c73 (*(uint8_t *)(arena + 0x2219c73))
#define DAT_02378ca2 (*(signed char *)(arena + 0x2378ca2))
#define DAT_02378ca3 (*(signed char *)(arena + 0x2378ca3))
#define DAT_02399d40 (*(signed char *)(arena + 0x2399d40))
/* 0x474560  Ghidra FUN_00474560  reference: functions/0x474560.c. Builds the network game set-up screen, the
   sibling of 0x46d9e0: same three bitmaps and boxes, filled from the players of the session. */
void f474560(void)
{
  uint32_t piVar1;
  char cVar2;
  int iVar3;
  uint32_t puVar4;
  uint32_t pvVar5;
  uint32_t puVar6;
  uint32_t uVar7;
  uint32_t uVar8;
  uint32_t uVar9;
  int iVar10;
  int iVar11;
  uint32_t pcVar12;
  uint32_t pcVar13;
  uint32_t puVar14;
  uint32_t pbVar15;
  uint32_t puVar16;
  uint32_t puStack_24;
  uint32_t puStack_20;
  uint32_t puStack_18;
  uint32_t uStack_14;
  
  M32(SCR_FMT) = (uint32_t)DAT_0053736c;
  if (DAT_02192104 != 0) {
    f4a1fb0(DAT_02192104);
    DAT_02192104 = 0;
  }
  if (DAT_02192108 != 0) {
    f4a1fb0(DAT_02192108);
    DAT_02192108 = 0;
  }
  if (DAT_0219210c != 0) {
    f4a1fb0(DAT_0219210c);
    DAT_0219210c = 0;
  }
  f4d0315(SCR_FMT,0x52a098,DAT_00518e30);
  if (DAT_00518e30 == 0x20) {
    puVar16 = 0x1010003;
  }
  else {
    puVar16 = 0x1000003;
  }
  DAT_02192104 = f4a2100(M32(SCR_FMT),puVar16);
  f4d0315(SCR_FMT,0x529404,DAT_00518e30);
  if (DAT_00518e30 == 0x20) {
    puVar16 = 0x1010003;
  }
  else {
    puVar16 = 0x1000003;
  }
  DAT_02192108 = f4a2100(M32(SCR_FMT),puVar16);
  f4d0315(SCR_FMT,0x52a070,0);
  DAT_0219210c = f4a2100(M32(SCR_FMT),0x1000000);
  DAT_0218fe4a = 0xff;
  M8(DAT_0052dcb4) = 1;
  DAT_02219b3c = 0;
  DAT_02191e90 = 1;
  *(int *)(arena + DAT_0052dcb4 + 0x10) = (int)DAT_02378ca2;
  switch(DAT_02378ca2) {
  case '\0':
    f466720(0);
    break;
  case '\x01':
    f4668a0(0);
    break;
  case '\x02':
    f466a20();
    break;
  case '\x03':
    f466bb0();
  }
  M8(DAT_0052dcb4 + 0x14) = 0;
  *(uint32_t *)(arena + DAT_0052dcb4 + 0x144) = 0;
  M8(DAT_0052dcb4 + 3) = 0;
  *(uint32_t *)(arena + DAT_0052dcb4 + 0xb4) = DAT_00535e18;
  *(uint32_t *)(arena + DAT_0052dcb4 + 0xb8) = DAT_00535e1c;
  *(uint32_t *)(arena + DAT_0052dcb4 + 0xbc) = DAT_00535e20;
  *(uint32_t *)(arena + DAT_0052dcb4 + 0xc0) = DAT_00535e24;
  *(uint32_t *)(arena + DAT_0052dcb4 + 0xc4) = DAT_00535e28;
  iVar3 = (int)DAT_02399d40;
  f473140(0x2399d41 + iVar3 * 0x10,0x2219b58);
  uVar7 = DAT_00535e2c;
  f473140(DAT_00535e2c,0x2219ba0);
  f473140(uVar7,0x2219be8);
  f473140(uVar7,0x2219c30);
  iVar10 = DAT_0221d384;
  iVar11 = DAT_0221d384 * 0x48;
  f473140(0x2399d41 + iVar3 * 0x10,0x2219b58 + iVar11);
  DAT_02219b9c = DAT_02399d40;
  DAT_02219b84 = 1;
  DAT_02219bcc = 0;
  DAT_02219c14 = 0;
  DAT_02219c5c = 0;
  M32(0x2219b84 + iVar10 * 0x48) = 1;
  DAT_02219be4 = 0xfd;
  DAT_02219c2c = 0xff;
  M8(0x02219c74) = 0xff;
  DAT_02219b95 = 0;
  DAT_02219bdd = 0;
  DAT_02219c25 = 0;
  DAT_02219c6d = 0;
  DAT_02219b9a = 0;
  DAT_02219be2 = 0;
  DAT_02219c2a = 0;
  DAT_02219c72 = 0;
  DAT_02219b97 = 0xfe;
  DAT_02219bdf = 0xff;
  DAT_02219c27 = 0xff;
  DAT_02219c6f = 0xff;
  M8(0x2219b97 + iVar11) = 0xfe;
  DAT_02219b96 = 0;
  DAT_02219bde = 0;
  DAT_02219c26 = 0;
  DAT_02219c6e = 0;
  DAT_02219b9b = 0;
  DAT_02219be3 = 0;
  DAT_02219c2b = 0;
  DAT_02219c73 = 0;
  *(uint32_t *)(arena + DAT_0052dcb4 + 200) = 1;
  *(uint32_t *)(arena + DAT_0052dcb4 + 0xcc) = 1;
  *(uint32_t *)(arena + DAT_0052dcb4 + 0xd0) = 1;
  *(uint32_t *)(arena + DAT_0052dcb4 + 0xd4) = 1;
  puVar4 = (uint32_t)f499af0();
  M32(puVar4) = 0;
  M32(puVar4 + 44) = 1000;
  M32(puVar4 + 16) = *(uint32_t *)(arena + 0x52c600 + DAT_02191e74 * 4);
  M32(puVar4 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x73;
  M32(puVar4 + 24) = DAT_005203b4 - DAT_005203ac;
  M32(puVar4 + 28) = DAT_005203b8 - DAT_005203b0;
  M32(puVar4 + 32) = M32(0x21920e8 + 4 * DAT_005203a8);
  M32(puVar4 + 36) = DAT_005203ac;
  M32(puVar4 + 40) = DAT_005203b0;
  M32(puVar4 + 68) = 0;
  M32(puVar4 + 72) = 0x46cef0;
  M32(puVar4 + 64) = 0;
  M32(puVar4 + 48) = 0x18;
  f499b40(puVar4);
  *(uint32_t *)(arena + DAT_0052dcb4 + 0x184) = puVar4;
  puVar4 = (uint32_t)f499af0();
  M32(puVar4) = 0;
  M32(puVar4 + 44) = 0x3e9;
  M32(puVar4 + 16) = *(uint32_t *)(arena + 0x52c600 + DAT_02191e74 * 4);
  M32(puVar4 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x8a;
  M32(puVar4 + 24) = DAT_005203b4 - DAT_005203ac;
  M32(puVar4 + 28) = DAT_005203b8 - DAT_005203b0;
  M32(puVar4 + 32) = M32(0x21920e8 + 4 * DAT_005203a8);
  M32(puVar4 + 36) = DAT_005203ac;
  M32(puVar4 + 40) = DAT_005203b0;
  M32(puVar4 + 68) = 0;
  M32(puVar4 + 72) = 0x46cef0;
  M32(puVar4 + 64) = 0;
  M32(puVar4 + 48) = 0x19;
  f499b40(puVar4);
  *(uint32_t *)(arena + DAT_0052dcb4 + 0x188) = puVar4;
  puVar4 = (uint32_t)f499af0();
  M32(puVar4) = 0;
  M32(puVar4 + 44) = 0x3ea;
  M32(puVar4 + 16) = *(uint32_t *)(arena + 0x52c600 + DAT_02191e74 * 4);
  M32(puVar4 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0xa1;
  M32(puVar4 + 24) = DAT_005203b4 - DAT_005203ac;
  M32(puVar4 + 28) = DAT_005203b8 - DAT_005203b0;
  M32(puVar4 + 32) = M32(0x21920e8 + 4 * DAT_005203a8);
  M32(puVar4 + 36) = DAT_005203ac;
  M32(puVar4 + 40) = DAT_005203b0;
  M32(puVar4 + 68) = 0;
  M32(puVar4 + 72) = 0x46cef0;
  M32(puVar4 + 64) = 0;
  M32(puVar4 + 48) = 0x1a;
  f499b40(puVar4);
  *(uint32_t *)(arena + DAT_0052dcb4 + 0x18c) = puVar4;
  puVar4 = (uint32_t)f499af0();
  M32(puVar4) = 0;
  M32(puVar4 + 44) = 0x3eb;
  M32(puVar4 + 16) = *(uint32_t *)(arena + 0x52c600 + DAT_02191e74 * 4);
  M32(puVar4 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0xb8;
  M32(puVar4 + 24) = DAT_005203b4 - DAT_005203ac;
  M32(puVar4 + 28) = DAT_005203b8 - DAT_005203b0;
  M32(puVar4 + 32) = M32(0x21920e8 + 4 * DAT_005203a8);
  M32(puVar4 + 36) = DAT_005203ac;
  M32(puVar4 + 40) = DAT_005203b0;
  M32(puVar4 + 68) = 0;
  M32(puVar4 + 72) = 0x46cef0;
  M32(puVar4 + 64) = 0;
  M32(puVar4 + 48) = 0x1b;
  f499b40(puVar4);
  *(uint32_t *)(arena + DAT_0052dcb4 + 400) = puVar4;
  puVar4 = (uint32_t)f499af0();
  M32(puVar4) = 0;
  M32(puVar4 + 44) = 0x3ec;
  M32(puVar4 + 16) = *(uint32_t *)(arena + 0x52c600 + DAT_02191e74 * 4);
  M32(puVar4 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0xcf;
  M32(puVar4 + 24) = DAT_005203b4 - DAT_005203ac;
  M32(puVar4 + 28) = DAT_005203b8 - DAT_005203b0;
  M32(puVar4 + 32) = M32(0x21920e8 + 4 * DAT_005203a8);
  M32(puVar4 + 36) = DAT_005203ac;
  M32(puVar4 + 40) = DAT_005203b0;
  M32(puVar4 + 68) = 0;
  M32(puVar4 + 72) = 0x46cef0;
  M32(puVar4 + 64) = 0;
  M32(puVar4 + 48) = 0x1c;
  f499b40(puVar4);
  *(uint32_t *)(arena + DAT_0052dcb4 + 0x194) = puVar4;
  puVar4 = (uint32_t)f499af0();
  M32(puVar4) = 0;
  M32(puVar4 + 44) = 0x3ed;
  M32(puVar4 + 16) = *(int *)(arena + 0x52c660 + DAT_02191e74 * 4) + -0x1e;
  M32(puVar4 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x45;
  M32(puVar4 + 24) = DAT_005203c8 - DAT_005203c0;
  M32(puVar4 + 28) = DAT_005203cc - DAT_005203c4;
  M32(puVar4 + 32) = M32(0x21920e8 + 4 * DAT_005203a8);
  M32(puVar4 + 36) = DAT_005203c0;
  M32(puVar4 + 40) = DAT_005203c4;
  M32(puVar4 + 68) = 0;
  M32(puVar4 + 72) = 0x46cef0;
  M32(puVar4 + 64) = 0;
  M32(puVar4 + 48) = 0x20;
  f499b40(puVar4);
  *(uint32_t *)(arena + DAT_0052dcb4 + 0x198) = puVar4;
  puVar4 = (uint32_t)f499af0();
  M32(puVar4) = 0;
  M32(puVar4 + 44) = 0x3ee;
  M32(puVar4 + 16) = *(int *)(arena + 0x52c660 + DAT_02191e74 * 4) + -0x1e;
  M32(puVar4 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x5c;
  M32(puVar4 + 24) = DAT_005203c8 - DAT_005203c0;
  M32(puVar4 + 28) = DAT_005203cc - DAT_005203c4;
  M32(puVar4 + 32) = M32(0x21920e8 + 4 * DAT_005203a8);
  M32(puVar4 + 36) = DAT_005203c0;
  M32(puVar4 + 40) = DAT_005203c4;
  M32(puVar4 + 68) = 0;
  M32(puVar4 + 72) = 0x46cef0;
  M32(puVar4 + 64) = 0;
  M32(puVar4 + 48) = 0x21;
  f499b40(puVar4);
  *(uint32_t *)(arena + DAT_0052dcb4 + 0x19c) = puVar4;
  puVar4 = (uint32_t)f499af0();
  M32(puVar4) = 0;
  M32(puVar4 + 44) = 0x3ef;
  M32(puVar4 + 16) = *(int *)(arena + 0x52c660 + DAT_02191e74 * 4) + -0x1e;
  M32(puVar4 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x73;
  M32(puVar4 + 24) = DAT_005203c8 - DAT_005203c0;
  M32(puVar4 + 28) = DAT_005203cc - DAT_005203c4;
  M32(puVar4 + 32) = M32(0x21920e8 + 4 * DAT_005203a8);
  M32(puVar4 + 36) = DAT_005203c0;
  M32(puVar4 + 40) = DAT_005203c4;
  M32(puVar4 + 68) = 0;
  M32(puVar4 + 72) = 0x46cef0;
  M32(puVar4 + 64) = 0;
  M32(puVar4 + 48) = 0x22;
  f499b40(puVar4);
  *(uint32_t *)(arena + DAT_0052dcb4 + 0x1a0) = puVar4;
  puVar4 = (uint32_t)f499af0();
  M32(puVar4) = 0;
  M32(puVar4 + 44) = 0x3f0;
  M32(puVar4 + 16) = *(int *)(arena + 0x52c660 + DAT_02191e74 * 4) + -0x1e;
  M32(puVar4 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x8a;
  M32(puVar4 + 24) = DAT_005203c8 - DAT_005203c0;
  M32(puVar4 + 28) = DAT_005203cc - DAT_005203c4;
  M32(puVar4 + 32) = M32(0x21920e8 + 4 * DAT_005203a8);
  M32(puVar4 + 36) = DAT_005203c0;
  M32(puVar4 + 40) = DAT_005203c4;
  M32(puVar4 + 68) = 0;
  M32(puVar4 + 72) = 0x46cef0;
  M32(puVar4 + 64) = 0;
  M32(puVar4 + 48) = 0x23;
  f499b40(puVar4);
  *(uint32_t *)(arena + DAT_0052dcb4 + 0x1a4) = puVar4;
  puVar4 = (uint32_t)f499af0();
  M32(puVar4) = 0;
  M32(puVar4 + 44) = 0x3f1;
  M32(puVar4 + 16) = *(int *)(arena + 0x52c678 + DAT_02191e74 * 4) + -0x1e;
  M32(puVar4 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0xa1;
  M32(puVar4 + 24) = DAT_005203c8 - DAT_005203c0;
  M32(puVar4 + 28) = DAT_005203cc - DAT_005203c4;
  M32(puVar4 + 32) = M32(0x21920e8 + 4 * DAT_005203a8);
  M32(puVar4 + 36) = DAT_005203c0;
  M32(puVar4 + 40) = DAT_005203c4;
  M32(puVar4 + 68) = 0;
  M32(puVar4 + 72) = 0x46cef0;
  M32(puVar4 + 64) = 0;
  M32(puVar4 + 48) = 0x24;
  f499b40(puVar4);
  *(uint32_t *)(arena + DAT_0052dcb4 + 0x1a8) = puVar4;
  puVar4 = (uint32_t)f499af0();
  M32(puVar4) = 0;
  M32(puVar4 + 44) = 0x3f2;
  M32(puVar4 + 16) = *(int *)(arena + 0x52c678 + DAT_02191e74 * 4) + -0x1e;
  M32(puVar4 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0xb8;
  M32(puVar4 + 24) = DAT_005203c8 - DAT_005203c0;
  M32(puVar4 + 28) = DAT_005203cc - DAT_005203c4;
  M32(puVar4 + 32) = M32(0x21920e8 + 4 * DAT_005203a8);
  M32(puVar4 + 36) = DAT_005203c0;
  M32(puVar4 + 40) = DAT_005203c4;
  M32(puVar4 + 68) = 0;
  M32(puVar4 + 72) = 0x46cef0;
  M32(puVar4 + 64) = 0;
  M32(puVar4 + 48) = 0x25;
  f499b40(puVar4);
  *(uint32_t *)(arena + DAT_0052dcb4 + 0x1ac) = puVar4;
  puVar4 = (uint32_t)f499af0();
  M32(puVar4) = 0;
  M32(puVar4 + 44) = 0x3f3;
  M32(puVar4 + 16) = *(int *)(arena + 0x52c678 + DAT_02191e74 * 4) + -0x1e;
  M32(puVar4 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0xcf;
  M32(puVar4 + 24) = DAT_005203c8 - DAT_005203c0;
  M32(puVar4 + 28) = DAT_005203cc - DAT_005203c4;
  M32(puVar4 + 32) = M32(0x21920e8 + 4 * DAT_005203a8);
  M32(puVar4 + 36) = DAT_005203c0;
  M32(puVar4 + 40) = DAT_005203c4;
  M32(puVar4 + 68) = 0;
  M32(puVar4 + 72) = 0x46cef0;
  M32(puVar4 + 64) = 0;
  M32(puVar4 + 48) = 0x26;
  f499b40(puVar4);
  *(uint32_t *)(arena + DAT_0052dcb4 + 0x1b0) = puVar4;
  puVar4 = (uint32_t)f499af0();
  M32(puVar4) = 0;
  M32(puVar4 + 44) = 0x3f4;
  M32(puVar4 + 16) = *(int *)(arena + 0x52c6a8 + DAT_02191e74 * 4) + -0x1e;
  M32(puVar4 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x32;
  M32(puVar4 + 24) = DAT_005203b4 - DAT_005203ac;
  M32(puVar4 + 28) = DAT_005203b8 - DAT_005203b0;
  M32(puVar4 + 32) = M32(0x21920e8 + 4 * DAT_005203a8);
  M32(puVar4 + 36) = DAT_005203ac;
  M32(puVar4 + 40) = DAT_005203b0;
  M32(puVar4 + 68) = 0;
  M32(puVar4 + 72) = 0x46cef0;
  M32(puVar4 + 64) = 0;
  M32(puVar4 + 48) = 0x29;
  f499b40(puVar4);
  *(uint32_t *)(arena + DAT_0052dcb4 + 0x1b4) = puVar4;
  puVar4 = (uint32_t)f499af0();
  M32(puVar4) = 0;
  M32(puVar4 + 44) = 0x3f5;
  M32(puVar4 + 16) = *(int *)(arena + 0x52c6a8 + DAT_02191e74 * 4) + -0x1e;
  M32(puVar4 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x4b;
  M32(puVar4 + 24) = DAT_005203c8 - DAT_005203c0;
  M32(puVar4 + 28) = DAT_005203cc - DAT_005203c4;
  M32(puVar4 + 32) = M32(0x21920e8 + 4 * DAT_005203a8);
  M32(puVar4 + 36) = DAT_005203c0;
  M32(puVar4 + 40) = DAT_005203c4;
  M32(puVar4 + 68) = 0;
  M32(puVar4 + 72) = 0x46cef0;
  M32(puVar4 + 64) = 0;
  M32(puVar4 + 48) = 0x2a;
  f499b40(puVar4);
  *(uint32_t *)(arena + DAT_0052dcb4 + 0x1b8) = puVar4;
  puVar4 = (uint32_t)f499af0();
  M32(puVar4) = 0;
  M32(puVar4 + 44) = 0x3f6;
  M32(puVar4 + 16) = *(int *)(arena + 0x52c6a8 + DAT_02191e74 * 4) + -0x1e;
  M32(puVar4 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 100;
  M32(puVar4 + 24) = DAT_005203c8 - DAT_005203c0;
  M32(puVar4 + 28) = DAT_005203cc - DAT_005203c4;
  M32(puVar4 + 32) = M32(0x21920e8 + 4 * DAT_005203a8);
  M32(puVar4 + 36) = DAT_005203c0;
  M32(puVar4 + 40) = DAT_005203c4;
  M32(puVar4 + 68) = 0;
  M32(puVar4 + 72) = 0x46cef0;
  M32(puVar4 + 64) = 0;
  M32(puVar4 + 48) = 0x2b;
  f499b40(puVar4);
  *(uint32_t *)(arena + DAT_0052dcb4 + 0x1bc) = puVar4;
  puVar4 = (uint32_t)f499af0();
  M32(puVar4) = 3;
  M32(puVar4 + 44) = 2000;
  M32(puVar4 + 16) = *(uint32_t *)(arena + 0x52c600 + DAT_02191e74 * 4);
  M32(puVar4 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x17;
  M32(puVar4 + 24) = DAT_00520378 - DAT_00520370;
  M32(puVar4 + 28) = DAT_0052037c - DAT_00520374;
  M32(puVar4 + 32) = M32(0x21920e8 + 4 * DAT_0052036c);
  M32(puVar4 + 36) = DAT_00520370;
  M32(puVar4 + 40) = DAT_00520374;
  M32(puVar4 + 68) = 0x46cc30;
  M32(puVar4 + 64) = 0;
  M32(puVar4 + 48) = 0x14;
  f499b40(puVar4);
  *(uint32_t *)(arena + DAT_0052dcb4 + 0x1c4) = puVar4;
  puVar4 = (uint32_t)f499af0();
  M32(puVar4) = 3;
  M32(puVar4 + 44) = 0x7d1;
  M32(puVar4 + 16) = *(uint32_t *)(arena + 0x52c600 + DAT_02191e74 * 4);
  M32(puVar4 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x2e;
  M32(puVar4 + 24) = DAT_00520378 - DAT_00520370;
  M32(puVar4 + 28) = DAT_0052037c - DAT_00520374;
  M32(puVar4 + 32) = M32(0x21920e8 + 4 * DAT_0052036c);
  M32(puVar4 + 36) = DAT_00520370;
  M32(puVar4 + 40) = DAT_00520374;
  M32(puVar4 + 68) = 0x46cc30;
  M32(puVar4 + 64) = 0;
  M32(puVar4 + 48) = 0x15;
  f499b40(puVar4);
  *(uint32_t *)(arena + DAT_0052dcb4 + 0x1c8) = puVar4;
  puVar4 = (uint32_t)f499af0();
  M32(puVar4) = 3;
  M32(puVar4 + 44) = 0x7d2;
  M32(puVar4 + 16) = *(uint32_t *)(arena + 0x52c600 + DAT_02191e74 * 4);
  M32(puVar4 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x45;
  M32(puVar4 + 24) = DAT_00520378 - DAT_00520370;
  M32(puVar4 + 28) = DAT_0052037c - DAT_00520374;
  M32(puVar4 + 32) = M32(0x21920e8 + 4 * DAT_0052036c);
  M32(puVar4 + 36) = DAT_00520370;
  M32(puVar4 + 40) = DAT_00520374;
  M32(puVar4 + 68) = 0x46cc30;
  M32(puVar4 + 64) = 0;
  M32(puVar4 + 48) = 0x16;
  f499b40(puVar4);
  *(uint32_t *)(arena + DAT_0052dcb4 + 0x1cc) = puVar4;
  puVar4 = (uint32_t)f499af0();
  M32(puVar4) = 3;
  M32(puVar4 + 44) = 0x7d3;
  M32(puVar4 + 16) = *(uint32_t *)(arena + 0x52c600 + DAT_02191e74 * 4);
  M32(puVar4 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x5c;
  M32(puVar4 + 24) = DAT_00520378 - DAT_00520370;
  M32(puVar4 + 28) = DAT_0052037c - DAT_00520374;
  M32(puVar4 + 32) = M32(0x21920e8 + 4 * DAT_0052036c);
  M32(puVar4 + 36) = DAT_00520370;
  M32(puVar4 + 40) = DAT_00520374;
  M32(puVar4 + 68) = 0x46cc30;
  M32(puVar4 + 64) = 0;
  M32(puVar4 + 48) = 0x17;
  f499b40(puVar4);
  *(uint32_t *)(arena + DAT_0052dcb4 + 0x1d0) = puVar4;
  puVar4 = (uint32_t)f499af0();
  M32(puVar4) = 3;
  M32(puVar4 + 44) = 0x7d4;
  M32(puVar4 + 16) = (*(int *)(arena + 0x52c648 + DAT_02191e74 * 4) -
              *(int *)(arena + 0x52c6f0 + DAT_02191e74 * 4)) + -2;
  M32(puVar4 + 20) = *(uint32_t *)(arena + 0x52c618 + DAT_02191e74 * 4);
  M32(puVar4 + 24) = DAT_00520378 - DAT_00520370;
  M32(puVar4 + 28) = DAT_0052037c - DAT_00520374;
  M32(puVar4 + 32) = M32(0x21920e8 + 4 * DAT_0052036c);
  M32(puVar4 + 36) = DAT_00520370;
  M32(puVar4 + 40) = DAT_00520374;
  M32(puVar4 + 68) = 0x46cc30;
  M32(puVar4 + 64) = 0;
  M32(puVar4 + 48) = 0x1d;
  f499b40(puVar4);
  *(uint32_t *)(arena + DAT_0052dcb4 + 0x1d4) = puVar4;
  puVar4 = (uint32_t)f499af0();
  M32(puVar4) = 3;
  M32(puVar4 + 44) = 0x7d5;
  M32(puVar4 + 16) = (*(int *)(arena + 0x52c648 + DAT_02191e74 * 4) -
              *(int *)(arena + 0x52c6f0 + DAT_02191e74 * 4)) + -2;
  M32(puVar4 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x17;
  M32(puVar4 + 24) = DAT_00520378 - DAT_00520370;
  M32(puVar4 + 28) = DAT_0052037c - DAT_00520374;
  M32(puVar4 + 32) = M32(0x21920e8 + 4 * DAT_0052036c);
  M32(puVar4 + 36) = DAT_00520370;
  M32(puVar4 + 40) = DAT_00520374;
  M32(puVar4 + 68) = 0x46cc30;
  M32(puVar4 + 64) = 0;
  M32(puVar4 + 48) = 0x1e;
  f499b40(puVar4);
  *(uint32_t *)(arena + DAT_0052dcb4 + 0x1d8) = puVar4;
  puVar4 = (uint32_t)f499af0();
  M32(puVar4) = 3;
  M32(puVar4 + 44) = 0x7d6;
  M32(puVar4 + 16) = (*(int *)(arena + 0x52c648 + DAT_02191e74 * 4) -
              *(int *)(arena + 0x52c6f0 + DAT_02191e74 * 4)) + -2;
  M32(puVar4 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x2e;
  M32(puVar4 + 24) = DAT_00520378 - DAT_00520370;
  M32(puVar4 + 28) = DAT_0052037c - DAT_00520374;
  M32(puVar4 + 32) = M32(0x21920e8 + 4 * DAT_0052036c);
  M32(puVar4 + 36) = DAT_00520370;
  M32(puVar4 + 40) = DAT_00520374;
  M32(puVar4 + 68) = 0x46cc30;
  M32(puVar4 + 64) = 0;
  M32(puVar4 + 48) = 0x1f;
  f499b40(puVar4);
  *(uint32_t *)(arena + DAT_0052dcb4 + 0x1dc) = puVar4;
  puVar4 = (uint32_t)f499af0();
  M32(puVar4) = 3;
  M32(puVar4 + 44) = 0x7d7;
  M32(puVar4 + 16) = (*(int *)(arena + 0x52c690 + DAT_02191e74 * 4) -
              *(int *)(arena + 0x52c6d8 + DAT_02191e74 * 4)) + -2;
  M32(puVar4 + 20) = *(uint32_t *)(arena + 0x52c618 + DAT_02191e74 * 4);
  M32(puVar4 + 24) = DAT_00520378 - DAT_00520370;
  M32(puVar4 + 28) = DAT_0052037c - DAT_00520374;
  M32(puVar4 + 32) = M32(0x21920e8 + 4 * DAT_0052036c);
  M32(puVar4 + 36) = DAT_00520370;
  M32(puVar4 + 40) = DAT_00520374;
  M32(puVar4 + 68) = 0x46cc30;
  M32(puVar4 + 64) = 0;
  M32(puVar4 + 48) = 0x27;
  f499b40(puVar4);
  *(uint32_t *)(arena + DAT_0052dcb4 + 0x1e0) = puVar4;
  puVar4 = (uint32_t)f499af0();
  M32(puVar4) = 3;
  M32(puVar4 + 44) = 0x7d8;
  M32(puVar4 + 16) = (*(int *)(arena + 0x52c690 + DAT_02191e74 * 4) -
              *(int *)(arena + 0x52c6d8 + DAT_02191e74 * 4)) + -2;
  M32(puVar4 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x19;
  M32(puVar4 + 24) = DAT_00520378 - DAT_00520370;
  M32(puVar4 + 28) = DAT_0052037c - DAT_00520374;
  M32(puVar4 + 32) = M32(0x21920e8 + 4 * DAT_0052036c);
  M32(puVar4 + 36) = DAT_00520370;
  M32(puVar4 + 40) = DAT_00520374;
  M32(puVar4 + 68) = 0x46cc30;
  M32(puVar4 + 64) = 0;
  M32(puVar4 + 48) = 0x28;
  f499b40(puVar4);
  *(uint32_t *)(arena + DAT_0052dcb4 + 0x1e4) = puVar4;
  puVar4 = (uint32_t)f499af0();
  M32(puVar4) = 3;
  M32(puVar4 + 44) = 0x7da;
  M32(puVar4 + 16) = ((*(int *)(arena + 0x52c6d8 + DAT_02191e74 * 4) +
               *(int *)(arena + 0x52c600 + DAT_02191e74 * 4)) - DAT_0052038c) + DAT_00520384;
  M32(puVar4 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x17;
  M32(puVar4 + 24) = DAT_0052038c - DAT_00520384;
  M32(puVar4 + 28) = DAT_00520390 - DAT_00520388;
  M32(puVar4 + 32) = M32(0x21920e8 + 4 * DAT_00520380);
  M32(puVar4 + 36) = DAT_00520384;
  M32(puVar4 + 40) = DAT_00520388;
  M32(puVar4 + 68) = 0x46c910;
  M32(puVar4 + 64) = 0;
  M32(puVar4 + 48) = 0x14;
  f499b40(puVar4);
  *(uint32_t *)(arena + DAT_0052dcb4 + 0x1e8) = puVar4;
  puVar4 = (uint32_t)f499af0();
  M32(puVar4) = 3;
  M32(puVar4 + 44) = 0x7db;
  M32(puVar4 + 16) = ((*(int *)(arena + 0x52c6d8 + DAT_02191e74 * 4) +
               *(int *)(arena + 0x52c600 + DAT_02191e74 * 4)) - DAT_0052038c) + DAT_00520384;
  M32(puVar4 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x2e;
  M32(puVar4 + 24) = DAT_0052038c - DAT_00520384;
  M32(puVar4 + 28) = DAT_00520390 - DAT_00520388;
  M32(puVar4 + 32) = M32(0x21920e8 + 4 * DAT_00520380);
  M32(puVar4 + 36) = DAT_00520384;
  M32(puVar4 + 40) = DAT_00520388;
  M32(puVar4 + 68) = 0x46c910;
  M32(puVar4 + 64) = 0;
  M32(puVar4 + 48) = 0x15;
  f499b40(puVar4);
  *(uint32_t *)(arena + DAT_0052dcb4 + 0x1ec) = puVar4;
  puVar4 = (uint32_t)f499af0();
  M32(puVar4) = 3;
  M32(puVar4 + 44) = 0x7dc;
  M32(puVar4 + 16) = ((*(int *)(arena + 0x52c6d8 + DAT_02191e74 * 4) +
               *(int *)(arena + 0x52c600 + DAT_02191e74 * 4)) - DAT_0052038c) + DAT_00520384;
  M32(puVar4 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x45;
  M32(puVar4 + 24) = DAT_0052038c - DAT_00520384;
  M32(puVar4 + 28) = DAT_00520390 - DAT_00520388;
  M32(puVar4 + 32) = M32(0x21920e8 + 4 * DAT_00520380);
  M32(puVar4 + 36) = DAT_00520384;
  M32(puVar4 + 40) = DAT_00520388;
  M32(puVar4 + 68) = 0x46c910;
  M32(puVar4 + 64) = 0;
  M32(puVar4 + 48) = 0x16;
  f499b40(puVar4);
  *(uint32_t *)(arena + DAT_0052dcb4 + 0x1f0) = puVar4;
  puVar4 = (uint32_t)f499af0();
  M32(puVar4) = 3;
  M32(puVar4 + 44) = 0x7dd;
  M32(puVar4 + 16) = ((*(int *)(arena + 0x52c6d8 + DAT_02191e74 * 4) +
               *(int *)(arena + 0x52c600 + DAT_02191e74 * 4)) - DAT_0052038c) + DAT_00520384;
  M32(puVar4 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x5c;
  M32(puVar4 + 24) = DAT_0052038c - DAT_00520384;
  M32(puVar4 + 28) = DAT_00520390 - DAT_00520388;
  M32(puVar4 + 32) = M32(0x21920e8 + 4 * DAT_00520380);
  M32(puVar4 + 36) = DAT_00520384;
  M32(puVar4 + 40) = DAT_00520388;
  M32(puVar4 + 68) = 0x46c910;
  M32(puVar4 + 64) = 0;
  M32(puVar4 + 48) = 0x17;
  f499b40(puVar4);
  *(uint32_t *)(arena + DAT_0052dcb4 + 500) = puVar4;
  puVar4 = (uint32_t)f499af0();
  M32(puVar4) = 3;
  M32(puVar4 + 44) = 0x7de;
  M32(puVar4 + 16) = (*(int *)(arena + 0x52c648 + DAT_02191e74 * 4) - DAT_0052038c) + -2 + DAT_00520384;
  M32(puVar4 + 20) = *(uint32_t *)(arena + 0x52c618 + DAT_02191e74 * 4);
  M32(puVar4 + 24) = DAT_0052038c - DAT_00520384;
  M32(puVar4 + 28) = DAT_00520390 - DAT_00520388;
  M32(puVar4 + 32) = M32(0x21920e8 + 4 * DAT_00520380);
  M32(puVar4 + 36) = DAT_00520384;
  M32(puVar4 + 40) = DAT_00520388;
  M32(puVar4 + 68) = 0x46c910;
  M32(puVar4 + 64) = 0;
  M32(puVar4 + 48) = 0x1d;
  f499b40(puVar4);
  *(uint32_t *)(arena + DAT_0052dcb4 + 0x1f8) = puVar4;
  puVar4 = (uint32_t)f499af0();
  M32(puVar4) = 3;
  M32(puVar4 + 44) = 0x7df;
  M32(puVar4 + 16) = (*(int *)(arena + 0x52c648 + DAT_02191e74 * 4) - DAT_0052038c) + -2 + DAT_00520384;
  M32(puVar4 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x17;
  M32(puVar4 + 24) = DAT_0052038c - DAT_00520384;
  M32(puVar4 + 28) = DAT_00520390 - DAT_00520388;
  M32(puVar4 + 32) = M32(0x21920e8 + 4 * DAT_00520380);
  M32(puVar4 + 36) = DAT_00520384;
  M32(puVar4 + 40) = DAT_00520388;
  M32(puVar4 + 68) = 0x46c910;
  M32(puVar4 + 64) = 0;
  M32(puVar4 + 48) = 0x1e;
  f499b40(puVar4);
  *(uint32_t *)(arena + DAT_0052dcb4 + 0x1fc) = puVar4;
  puVar4 = (uint32_t)f499af0();
  M32(puVar4) = 3;
  M32(puVar4 + 44) = 0x7e0;
  M32(puVar4 + 16) = (*(int *)(arena + 0x52c648 + DAT_02191e74 * 4) - DAT_0052038c) + -2 + DAT_00520384;
  M32(puVar4 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x2e;
  M32(puVar4 + 24) = DAT_0052038c - DAT_00520384;
  M32(puVar4 + 28) = DAT_00520390 - DAT_00520388;
  M32(puVar4 + 32) = M32(0x21920e8 + 4 * DAT_00520380);
  M32(puVar4 + 36) = DAT_00520384;
  M32(puVar4 + 40) = DAT_00520388;
  M32(puVar4 + 68) = 0x46c910;
  M32(puVar4 + 64) = 0;
  M32(puVar4 + 48) = 0x1f;
  f499b40(puVar4);
  *(uint32_t *)(arena + DAT_0052dcb4 + 0x200) = puVar4;
  puVar4 = (uint32_t)f499af0();
  M32(puVar4) = 3;
  M32(puVar4 + 44) = 0x7e1;
  M32(puVar4 + 16) = (*(int *)(arena + 0x52c690 + DAT_02191e74 * 4) - DAT_0052038c) + -2 + DAT_00520384;
  M32(puVar4 + 20) = *(uint32_t *)(arena + 0x52c618 + DAT_02191e74 * 4);
  M32(puVar4 + 24) = DAT_0052038c - DAT_00520384;
  M32(puVar4 + 28) = DAT_00520390 - DAT_00520388;
  M32(puVar4 + 32) = M32(0x21920e8 + 4 * DAT_00520380);
  M32(puVar4 + 36) = DAT_00520384;
  M32(puVar4 + 40) = DAT_00520388;
  M32(puVar4 + 68) = 0x46c910;
  M32(puVar4 + 64) = 0;
  M32(puVar4 + 48) = 0x27;
  f499b40(puVar4);
  *(uint32_t *)(arena + DAT_0052dcb4 + 0x204) = puVar4;
  puVar4 = (uint32_t)f499af0();
  M32(puVar4) = 3;
  M32(puVar4 + 44) = 0x7e2;
  M32(puVar4 + 16) = (*(int *)(arena + 0x52c690 + DAT_02191e74 * 4) - DAT_0052038c) + -2 + DAT_00520384;
  M32(puVar4 + 20) = *(int *)(arena + 0x52c618 + DAT_02191e74 * 4) + 0x19;
  M32(puVar4 + 24) = DAT_0052038c - DAT_00520384;
  M32(puVar4 + 28) = DAT_00520390 - DAT_00520388;
  M32(puVar4 + 32) = M32(0x21920e8 + 4 * DAT_00520380);
  M32(puVar4 + 36) = DAT_00520384;
  M32(puVar4 + 40) = DAT_00520388;
  M32(puVar4 + 68) = 0x46c910;
  M32(puVar4 + 64) = 0;
  M32(puVar4 + 48) = 0x28;
  f499b40(puVar4);
  *(uint32_t *)(arena + DAT_0052dcb4 + 0x208) = puVar4;
  puVar4 = (uint32_t)f499af0();
  M32(puVar4) = 0;
  M32(puVar4 + 44) = 0x9c4;
  M32(puVar4 + 16) = *(uint32_t *)(arena + 0x52c2b8 + DAT_02191e74 * 4);
  M32(puVar4 + 20) = *(uint32_t *)(arena + 0x52c2d0 + DAT_02191e74 * 4);
  M32(puVar4 + 24) = DAT_00520184 - DAT_0052017c;
  M32(puVar4 + 28) = DAT_00520188 - DAT_00520180;
  M32(puVar4 + 32) = M32(0x21920e8 + 4 * DAT_00520178);
  M32(puVar4 + 36) = DAT_0052017c;
  M32(puVar4 + 40) = DAT_00520180;
  M32(puVar4 + 68) = 0;
  M32(puVar4 + 72) = 0x4736e0;
  M32(puVar4 + 64) = 0;
  M32(puVar4 + 48) = 10;
  *(uint8_t *)(arena + (int)puVar4 + 0x39) = 0x4f;
  f499b40(puVar4);
  *(uint32_t *)(arena + DAT_0052dcb4 + 0x1c) = puVar4;
  puVar4 = (uint32_t)f499af0();
  M32(puVar4) = 1;
  M32(puVar4 + 44) = 0x9c5;
  M32(puVar4 + 16) = *(uint32_t *)(arena + 0x52c2b8 + DAT_02191e74 * 4);
  M32(puVar4 + 20) = *(uint32_t *)(arena + 0x52c2e8 + DAT_02191e74 * 4);
  M32(puVar4 + 24) = DAT_00520184 - DAT_0052017c;
  iVar3 = DAT_00520098;
  iVar10 = DAT_00520090;
  M32(puVar4 + 32) = 0;
  M32(puVar4 + 36) = 0;
  M32(puVar4 + 28) = iVar3 - iVar10;
  M32(puVar4 + 40) = 0;
  M32(puVar4 + 68) = 0;
  M32(puVar4 + 72) = 0x4736b0;
  M32(puVar4 + 64) = 0;
  M32(puVar4 + 48) = 0x10;
  *(uint8_t *)(arena + puVar4 + 56) = 0x42;
  *(uint8_t *)(arena + (int)puVar4 + 0x39) = 0x44;
  f499b40(puVar4);
  *(uint32_t *)(arena + DAT_0052dcb4 + 0x20) = puVar4;
  puVar4 = (uint32_t)f499af0();
  M32(puVar4) = 1;
  M32(puVar4 + 44) = 0;
  M32(puVar4 + 16) = DAT_00520488;
  M32(puVar4 + 20) = DAT_0052048c;
  M32(puVar4 + 24) = DAT_00520490 - DAT_00520488;
  iVar3 = DAT_00520494;
  iVar10 = DAT_0052048c;
  M32(puVar4 + 32) = 0;
  M32(puVar4 + 28) = iVar3 - iVar10;
  M32(puVar4 + 36) = 0;
  M32(puVar4 + 40) = 0;
  M32(puVar4 + 68) = 0;
  M32(puVar4 + 72) = 0x466f00;
  M32(puVar4 + 64) = 0;
  M32(puVar4 + 48) = 0;
  f499b40(puVar4);
  *(uint32_t *)(arena + DAT_0052dcb4 + 0x24) = puVar4;
  puVar4 = (uint32_t)f499af0();
  M32(puVar4) = 1;
  M32(puVar4 + 44) = 1;
  M32(puVar4 + 16) = DAT_0052049c;
  M32(puVar4 + 20) = DAT_005204a0;
  M32(puVar4 + 24) = DAT_005204a4 - DAT_0052049c;
  iVar3 = DAT_005204a8;
  iVar10 = DAT_005204a0;
  M32(puVar4 + 32) = 0;
  M32(puVar4 + 36) = 0;
  M32(puVar4 + 28) = iVar3 - iVar10;
  M32(puVar4 + 40) = 0;
  M32(puVar4 + 68) = 0;
  M32(puVar4 + 72) = 0x466f00;
  M32(puVar4 + 64) = 0;
  M32(puVar4 + 48) = 1;
  f499b40(puVar4);
  *(uint32_t *)(arena + DAT_0052dcb4 + 0x28) = puVar4;
  puVar4 = (uint32_t)f499af0();
  M32(puVar4) = 1;
  M32(puVar4 + 44) = 2;
  M32(puVar4 + 16) = DAT_005204b0;
  M32(puVar4 + 20) = DAT_005204b4;
  M32(puVar4 + 24) = DAT_005204b8 - DAT_005204b0;
  iVar3 = DAT_005204bc;
  iVar10 = DAT_005204b4;
  M32(puVar4 + 32) = 0;
  M32(puVar4 + 36) = 0;
  M32(puVar4 + 28) = iVar3 - iVar10;
  M32(puVar4 + 40) = 0;
  M32(puVar4 + 68) = 0;
  M32(puVar4 + 72) = 0x466f00;
  M32(puVar4 + 64) = 0;
  M32(puVar4 + 48) = 2;
  f499b40(puVar4);
  *(uint32_t *)(arena + DAT_0052dcb4 + 0x2c) = puVar4;
  puVar4 = (uint32_t)f499af0();
  M32(puVar4) = 1;
  M32(puVar4 + 44) = 3;
  M32(puVar4 + 16) = DAT_005204c4;
  M32(puVar4 + 20) = DAT_005204c8;
  M32(puVar4 + 24) = DAT_005204cc - DAT_005204c4;
  iVar3 = DAT_005204d0;
  iVar10 = DAT_005204c8;
  M32(puVar4 + 32) = 0;
  M32(puVar4 + 36) = 0;
  M32(puVar4 + 28) = iVar3 - iVar10;
  M32(puVar4 + 40) = 0;
  M32(puVar4 + 68) = 0;
  M32(puVar4 + 72) = 0x466f00;
  M32(puVar4 + 64) = 0;
  M32(puVar4 + 48) = 3;
  f499b40(puVar4);
  *(uint32_t *)(arena + DAT_0052dcb4 + 0x30) = puVar4;
  puVar4 = (uint32_t)f499af0();
  M32(puVar4) = 1;
  M32(puVar4 + 44) = 4;
  M32(puVar4 + 16) = DAT_005204d8;
  M32(puVar4 + 20) = DAT_005204dc;
  M32(puVar4 + 24) = DAT_005204e0 - DAT_005204d8;
  iVar3 = DAT_005204e4;
  iVar10 = DAT_005204dc;
  M32(puVar4 + 32) = 0;
  M32(puVar4 + 36) = 0;
  M32(puVar4 + 28) = iVar3 - iVar10;
  M32(puVar4 + 40) = 0;
  M32(puVar4 + 68) = 0;
  M32(puVar4 + 72) = 0x466f00;
  M32(puVar4 + 64) = 0;
  M32(puVar4 + 48) = 0x3b;
  f499b40(puVar4);
  *(uint32_t *)(arena + DAT_0052dcb4 + 0x34) = puVar4;
  DAT_02219b40 = (uint32_t)f499af0();
  M32(DAT_02219b40 + 4) = 3;
  M32(DAT_02219b40) = 1;
  M32(DAT_02219b40 + 44) = 3000;
  M32(DAT_02219b40 + 16) = 0;
  M32(DAT_02219b40 + 20) = 0;
  M32(DAT_02219b40 + 24) = 800;
  M32(DAT_02219b40 + 28) = 600;
  M32(DAT_02219b40 + 32) = 0;
  M32(DAT_02219b40 + 36) = 0;
  M32(DAT_02219b40 + 40) = 0;
  M32(DAT_02219b40 + 68) = 0;
  M32(DAT_02219b40 + 72) = 0x4686e0;
  M32(DAT_02219b40 + 64) = 0;
  f499b40(DAT_02219b40);
  iVar3 = 0xe8;
  iVar10 = 0;
  do {
    if (iVar3 != 0x130) {
      pvVar5 = lib_malloc(0x34);
      *(uint32_t *)(arena + DAT_0052dcb4 + iVar3) = pvVar5;
      *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar3) + 0x2c) = 0;
      *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar3) + 4) = iVar10;
      pvVar5 = lib_malloc(0x34);
      *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar3) + 0x24) = pvVar5;
      *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar3) + 0x24) + 0x10) = 0;
      *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar3) + 0x20) = 0;
      *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar3) + 0x24) + 0x2c) = 0;
      M8(M32(DAT_0052dcb4 + iVar3)) = 0;
      *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar3) + 8) = 0;
      *(uint32_t *)(arena + iVar3 + 0x2219510) =
           *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar3) + 0x24);
    }
    iVar3 = iVar3 + 4;
    iVar10 = iVar10 + 1;
  } while (iVar3 < 0x144);
  *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xe8) + 8) = 2;
  *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xe8) + 0xc) =
       *(uint32_t *)(arena + 0x52c390 + DAT_02191e74 * 4);
  *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xe8) + 0x10) =
       *(uint32_t *)(arena + 0x52c3a8 + DAT_02191e74 * 4);
  *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xe8) + 0x14) =
       *(uint32_t *)(arena + 0x52c3c0 + DAT_02191e74 * 4);
  *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xe8) + 0x18) =
       *(uint32_t *)(arena + 0x52c3d8 + DAT_02191e74 * 4);
  *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xe8) + 0x1c) =
       *(uint32_t *)(arena + 0x52c3f0 + DAT_02191e74 * 4);
  *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xe8) + 0x24) + 0x10) = 2;
  puVar4 = (uint32_t)f4d2b3f(0x24);
  if (puVar4 == (uint32_t)0x0) {
    puVar6 = (uint32_t)0x0;
  }
  else {
    puVar6 = puVar4 + 4;
    M32(puVar4) = 2;
    f4b925e(puVar6,0x10,2,0x430300,0x47dc40);
  }
  *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xe8) + 0x24) + 4) = puVar6;
  iVar10 = *(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xe8) + 0x24) + 4);
  iVar3 = *(int *)(arena + iVar10 + 4);
  str_assign_k(iVar10 + 0, (uint32_t)(DAT_00535e20));
  iVar10 = *(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xe8) + 0x24) + 4);
  iVar3 = *(int *)(arena + iVar10 + 0x14);
  str_assign_k(iVar10 + 16, (uint32_t)(DAT_00535e24));
  *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xe8) + 0x20) = 0;
  *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xe8) + 0x24) + 0x2c) = 0;
  f4674b0(*(uint32_t *)(arena + DAT_0052dcb4 + 0xe8),0x3c);
  f4693a0(*(uint32_t *)(arena + DAT_0052dcb4 + 0xe8),0x3c);
  *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xec) + 8) = 2;
  *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xec) + 0xc) =
       *(uint32_t *)(arena + 0x52c408 + DAT_02191e74 * 4);
  *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xec) + 0x10) =
       *(uint32_t *)(arena + 0x52c420 + DAT_02191e74 * 4);
  *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xec) + 0x14) =
       *(uint32_t *)(arena + 0x52c438 + DAT_02191e74 * 4);
  *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xec) + 0x18) =
       *(uint32_t *)(arena + 0x52c450 + DAT_02191e74 * 4);
  *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xec) + 0x1c) =
       *(uint32_t *)(arena + 0x52c468 + DAT_02191e74 * 4);
  *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xec) + 0x24) + 0x10) = 0x1d;
  puVar4 = (uint32_t)f4d2b3f(0x1d4);
  if (puVar4 == (uint32_t)0x0) {
    puVar6 = (uint32_t)0x0;
  }
  else {
    puVar6 = puVar4 + 4;
    M32(puVar4) = 0x1d;
    f4b925e(puVar6,0x10,0x1d,0x430300,0x47dc40);
  }
  *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xec) + 0x24) + 4) = puVar6;
  iVar10 = *(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xec) + 0x24) + 4);
  iVar3 = *(int *)(arena + iVar10 + 4);
  str_assign_k(iVar10 + 0, (uint32_t)(DAT_00535eec));
LAB_0047652d:
  puStack_18 = (uint32_t)0x10;
  puStack_20 = 0x535d88;
  do {
    iVar10 = *(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xec) + 0x24) + 4) + (int)puStack_18;
    iVar3 = *(int *)(arena + iVar10 + 4);
  str_assign_k(iVar10 + 0, (uint32_t)(M32(puStack_20)));
    puStack_18 = (uint32_t)((int)puStack_18 + 0x10);
    puStack_20 = puStack_20 + 4;
  } while ((int)puStack_18 < 0x1d0);
  *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xec) + 0x20) = 0;
  *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xec) + 0x24) + 0x2c) = 0;
  f4674b0(*(uint32_t *)(arena + DAT_0052dcb4 + 0xec),6);
  f4693a0(*(uint32_t *)(arena + DAT_0052dcb4 + 0xec),6);
  f46d740();
  uStack_14 = 3;
  puStack_24 = (uint32_t)0xfc;
  puStack_20 = M32(0x52c360 + DAT_02191e74 * 4);
  do {
    puVar4 = puStack_24;
    *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + (int)puStack_24) + 8) = 3;
    *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + (int)puStack_24) + 0xc) =
         *(uint32_t *)(arena + 0x52c480 + DAT_02191e74 * 4);
    *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + (int)puStack_24) + 0x10) =
         ((DAT_005201d8 - DAT_005201d0) + 1) * uStack_14 + (int)puStack_20;
    *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + (int)puStack_24) + 0x14) =
         *(uint32_t *)(arena + 0x52c498 + DAT_02191e74 * 4);
    *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + (int)puStack_24) + 0x18) =
         *(uint32_t *)(arena + 0x52c3d8 + DAT_02191e74 * 4);
    *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + (int)puStack_24) + 0x1c) =
         *(uint32_t *)(arena + 0x52c3f0 + DAT_02191e74 * 4);
    *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + (int)puStack_24) + 0x24) + 0x10) = 4;
    puVar6 = (uint32_t)f4d2b3f(0x44);
    if (puVar6 == (uint32_t)0x0) {
      puVar14 = (uint32_t)0x0;
    }
    else {
      puVar14 = puVar6 + 4;
      M32(puVar6) = 4;
      f4b925e(puVar14,0x10,4,0x430300,0x47dc40);
    }
    *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + (int)puVar4) + 0x24) + 4) = puVar14;
    uVar8 = 0xffffffff;
    iVar10 = *(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + (int)puVar4) + 0x24) + 4);
    iVar3 = *(int *)(arena + iVar10 + 4);
  str_assign_k(iVar10 + 0, (uint32_t)(0x52a06c));
    uVar8 = 0xffffffff;
    iVar10 = *(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + (int)puStack_24) + 0x24) + 4);
    iVar3 = *(int *)(arena + iVar10 + 0x14);
  str_assign_k(iVar10 + 16, (uint32_t)(0x52a068));
    uVar8 = 0xffffffff;
    iVar10 = *(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + (int)puStack_24) + 0x24) + 4);
    iVar3 = *(int *)(arena + iVar10 + 0x24);
  str_assign_k(iVar10 + 32, (uint32_t)(0x52a064));
    puVar4 = puStack_24;
    iVar10 = *(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + (int)puStack_24) + 0x24) + 4);
    uVar8 = 0xffffffff;
    iVar3 = *(int *)(arena + iVar10 + 0x34);
  str_assign_k(iVar10 + 48, (uint32_t)(0x52a060));
      puVar4 = puStack_24;
    uVar8 = uStack_14;
    *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + (int)puVar4) + 0x20) = uStack_14;
    *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + (int)puVar4) + 0x24) + 0x2c) = uStack_14;
    f4674b0(*(uint32_t *)(arena + DAT_0052dcb4 + (int)puVar4),0xc);
    f4693a0(*(uint32_t *)(arena + DAT_0052dcb4 + (int)puVar4),0xc);
    puStack_24 = puVar4 - 4;
    uStack_14 = uVar8 + -1;
  } while (1 < (int)(uVar8 + 1));
  uStack_14 = 3;
  iVar10 = 0x140;
  *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + DAT_0221d384 * 4 + 0xf0) + 8) = 2;
  puStack_20 = M32(0x52c360 + DAT_02191e74 * 4);
  do {
    *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10) + 8) = 3;
    *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10) + 0xc) =
         *(uint32_t *)(arena + 0x52d0b0 + DAT_02191e74 * 4);
    *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10) + 0x10) =
         ((DAT_005201d8 - DAT_005201d0) + 1) * uStack_14 + (int)puStack_20;
    *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10) + 0x14) =
         *(uint32_t *)(arena + 0x52d0c8 + DAT_02191e74 * 4);
    *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10) + 0x18) =
         *(uint32_t *)(arena + 0x52c3d8 + DAT_02191e74 * 4);
    *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10) + 0x1c) =
         *(uint32_t *)(arena + 0x52c3f0 + DAT_02191e74 * 4);
    *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10) + 0x24) + 0x10) = 5;
    puVar4 = (uint32_t)f4d2b3f(0x54);
    if (puVar4 == (uint32_t)0x0) {
      puVar6 = (uint32_t)0x0;
    }
    else {
      puVar6 = puVar4 + 4;
      M32(puVar4) = 5;
      f4b925e(puVar6,0x10,5,0x430300,0x47dc40);
    }
    *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10) + 0x24) + 4) = puVar6;
    uVar8 = 0xffffffff;
    puVar4 = *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10) + 0x24) + 4);
    puStack_24 = puVar4;
    iVar3 = M32(puVar4 + 4);
  str_assign_k(puStack_24, (uint32_t)(0x52a058));
    uVar8 = 0xffffffff;
    iVar3 = *(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10) + 0x24) + 4);
    puStack_24 = (uint32_t)(iVar3 + 0x10);
    iVar11 = *(int *)(arena + iVar3 + 0x14);
  str_assign_k(puStack_24, (uint32_t)(0x52a050));
    uVar8 = 0xffffffff;
    iVar3 = *(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10) + 0x24) + 4);
    puStack_24 = (uint32_t)(iVar3 + 0x20);
    iVar11 = *(int *)(arena + iVar3 + 0x24);
  str_assign_k(puStack_24, (uint32_t)(0x52a048));
    f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10) + 0x24) + 4) + 0x30, 0x52a040);
    f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10) + 0x24) + 4) + 0x40, 0x52a038);
    uVar8 = uStack_14;
    *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10) + 0x20) = 0;
    *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10) + 0x24) + 0x2c) = uStack_14;
    f4674b0(*(uint32_t *)(arena + DAT_0052dcb4 + iVar10),0xd);
    f4693a0(*(uint32_t *)(arena + DAT_0052dcb4 + iVar10),0xd);
    piVar1 = (DAT_0052dcb4 + iVar10);
    iVar10 = iVar10 + -4;
    uStack_14 = uVar8 + -1;
    *(uint32_t *)(arena + M32(piVar1) + 8) = 0;
    if ((int)(uVar8 + 0x12) < 0x13) {
      iVar10 = 9;
      *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 0x134) + 8) = 2;
      *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 0x138) + 8) = 2;
      puStack_20 = M32(0x52c360 + DAT_02191e74 * 4);
      do {
        *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10 * 4 + 0xe8) + 8) = 2;
        *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10 * 4 + 0xe8) + 0xc) =
             *(uint32_t *)(arena + 0x52c4b0 + DAT_02191e74 * 4);
        *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10 * 4 + 0xe8) + 0x10) =
             ((DAT_005201d8 - DAT_005201d0) + 1) * (iVar10 + -6) + (int)puStack_20;
        *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10 * 4 + 0xe8) + 0x14) =
             *(uint32_t *)(arena + 0x52c4c8 + DAT_02191e74 * 4);
        *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10 * 4 + 0xe8) + 0x18) =
             *(uint32_t *)(arena + 0x52c3d8 + DAT_02191e74 * 4);
        *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10 * 4 + 0xe8) + 0x1c) =
             *(uint32_t *)(arena + 0x52c540 + DAT_02191e74 * 4);
        if (iVar10 == 6) {
          *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + 0x100) + 0x24) + 0x10) = 1;
          puVar4 = (uint32_t)f4d2b3f(0x14);
          if (puVar4 == (uint32_t)0x0) {
            puVar6 = (uint32_t)0x0;
          }
          else {
            puVar6 = puVar4 + 4;
            M32(puVar4) = 1;
            f4b925e(puVar6,0x10,1,0x430300,0x47dc40);
          }
          *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + 0x100) + 0x24) + 4) = puVar6;
          *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 0x100) + 8) = 3;
          f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + 0x100) + 0x24) + 4) + 0, 0x2219b58);
        }
        else {
          *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10 * 4 + 0xe8) + 0x24) + 0x10) =
               0xb;
          puVar4 = (uint32_t)f4d2b3f(0xb4);
          if (puVar4 == (uint32_t)0x0) {
            puVar6 = (uint32_t)0x0;
          }
          else {
            puVar6 = puVar4 + 4;
            M32(puVar4) = 0xb;
            f4b925e(puVar6,0x10,0xb,0x430300,0x47dc40);
          }
          *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10 * 4 + 0xe8) + 0x24) + 4) =
               puVar6;
          f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10 * 4 + 0xe8) + 0x24) + 4) + 0, DAT_00535e2c);
          f471240(SCR_TMP);
          f4d0315(SCR_TMP,0x52a02c,DAT_0053622c);
          uVar7 = f471250(SCR_TMP);
          f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10 * 4 + 0xe8) + 0x24) + 4) + 0x10, uVar7);
          f4d0315(SCR_TMP,0x52a024,DAT_0053622c);
          uVar7 = f471250(SCR_TMP);
          f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10 * 4 + 0xe8) + 0x24) + 4) + 0x20, uVar7);
          f4d0315(SCR_TMP,0x52a01c,DAT_0053622c);
          uVar7 = f471250(SCR_TMP);
          f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10 * 4 + 0xe8) + 0x24) + 4) + 0x30, uVar7);
          f4d0315(SCR_TMP,0x52a014,DAT_0053622c);
          uVar7 = f471250(SCR_TMP);
          f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10 * 4 + 0xe8) + 0x24) + 4) + 0x40, uVar7);
          f4d0315(SCR_TMP,0x52a00c,DAT_0053622c);
          uVar7 = f471250(SCR_TMP);
          f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10 * 4 + 0xe8) + 0x24) + 4) + 0x50, uVar7);
          f4d0315(SCR_TMP,0x52a004,DAT_0053622c);
          uVar7 = f471250(SCR_TMP);
          f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10 * 4 + 0xe8) + 0x24) + 4) + 0x60, uVar7);
          f4d0315(SCR_TMP,0x529ffc,DAT_0053622c);
          uVar7 = f471250(SCR_TMP);
          f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10 * 4 + 0xe8) + 0x24) + 4) + 0x70, uVar7);
          f4d0315(SCR_TMP,0x529ff4,DAT_0053622c);
          uVar7 = f471250(SCR_TMP);
          f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10 * 4 + 0xe8) + 0x24) + 4) + 0x80, uVar7);
          f4d0315(SCR_TMP,0x529fec,DAT_0053622c);
          uVar7 = f471250(SCR_TMP);
          f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10 * 4 + 0xe8) + 0x24) + 4) + 0x90, uVar7);
          f4d0315(SCR_TMP,0x529fe4,DAT_0053622c);
          uVar7 = f471250(SCR_TMP);
          f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10 * 4 + 0xe8) + 0x24) + 4) + 0xa0, uVar7);
          f4d2e04();
        }
        *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10 * 4 + 0xe8) + 0x20) = 0;
        *(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10 * 4 + 0xe8) + 0x24) + 0x2c) =
             iVar10 + -6;
        f4674b0(*(uint32_t *)(arena + DAT_0052dcb4 + iVar10 * 4 + 0xe8),0xe);
        f4693a0(*(uint32_t *)(arena + DAT_0052dcb4 + iVar10 * 4 + 0xe8),0xe);
        iVar10 = iVar10 + -1;
      } while (5 < iVar10);
      puStack_20 = M32(0x52c360 + DAT_02191e74 * 4);
      f47dc20(SCR_STR, SCR_ALLOC);
      puStack_18 = (uint32_t)0xd;
      iVar10 = 0x11c;
      puStack_24 = 0x536290;
      do {
        *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10) + 8) = 3;
        *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10) + 0xc) =
             *(uint32_t *)(arena + 0x52c4e0 + DAT_02191e74 * 4);
        *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10) + 0x10) =
             ((DAT_005201d8 - DAT_005201d0) + 1) * ((int)puStack_18 + -10) + (int)puStack_20;
        *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10) + 0x14) =
             *(uint32_t *)(arena + 0x52c4f8 + DAT_02191e74 * 4);
        *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10) + 0x18) =
             *(uint32_t *)(arena + 0x52c3d8 + DAT_02191e74 * 4);
        *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10) + 0x1c) =
             *(uint32_t *)(arena + 0x52c3f0 + DAT_02191e74 * 4);
        *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10) + 0x24) + 0x10) = 3;
        puVar4 = (uint32_t)f4d2b3f(0x84);
        if (puVar4 == (uint32_t)0x0) {
          puVar6 = (uint32_t)0x0;
        }
        else {
          puVar6 = puVar4 + 4;
          M32(puVar4) = 8;
          f4b925e(puVar6,0x10,8,0x430300,0x47dc40);
        }
        uStack_14 = 0;
        *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10) + 0x24) + 4) = puVar6;
        pbVar15 = 0x5354d1;
        puVar4 = puStack_24;
        do {
          f47ddc0((SCR_STR), M32(puVar4));
          f47de70(SCR_STR, 0x52a034);
          f47de70(SCR_STR, M32(0x535808 + 4 * M8(pbVar15)));
          f47dc80(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10) + 0x24) + 4) + uStack_14, SCR_STR);
          pbVar15 = pbVar15 + 0x14;
          puVar4 = puVar4 + 4;
          uStack_14 = uStack_14 + 0x10;
        } while ((int)pbVar15 < 0x53550d);
        f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10) + 0x24) + 4) + 0x30, 0x21e71ec);
        *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10) + 0x20) = 3;
        *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar10) + 0x24) + 0x2c) = 3;
        f4674b0(*(uint32_t *)(arena + DAT_0052dcb4 + iVar10),0xf);
        f4693a0(*(uint32_t *)(arena + DAT_0052dcb4 + iVar10),0xf);
        iVar10 = iVar10 + -4;
        puStack_18 = (uint32_t)((int)puStack_18 + -1);
        puStack_24 = puStack_24 - 12;
      } while (0x10c < iVar10);
      f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + 0x110) + 0x24) + 4) + 0x40, 0x2219b58);
      iVar10 = 0x11;
      iVar3 = 300;
      *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 0x110) + 0x20) = 4;
      *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 0x110) + 8) = 3;
      puStack_20 = M32(0x52c360 + DAT_02191e74 * 4);
      do {
        *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar3) + 8) = 2;
        *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar3) + 0xc) =
             *(uint32_t *)(arena + 0x52c510 + DAT_02191e74 * 4);
        *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar3) + 0x10) =
             ((DAT_005201d8 - DAT_005201d0) + 1) * (iVar10 + -0xe) + (int)puStack_20;
        *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar3) + 0x14) =
             *(uint32_t *)(arena + 0x52c528 + DAT_02191e74 * 4);
        *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar3) + 0x18) =
             *(uint32_t *)(arena + 0x52c3d8 + DAT_02191e74 * 4);
        *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar3) + 0x1c) =
             *(uint32_t *)(arena + 0x52c3f0 + DAT_02191e74 * 4);
        *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar3) + 0x24) + 0x10) = 5;
        puVar4 = (uint32_t)f4d2b3f(0x54);
        if (puVar4 == (uint32_t)0x0) {
          puVar6 = (uint32_t)0x0;
        }
        else {
          puVar6 = puVar4 + 4;
          M32(puVar4) = 5;
          f4b925e(puVar6,0x10,5,0x430300,0x47dc40);
        }
        *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar3) + 0x24) + 4) = puVar6;
        f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar3) + 0x24) + 4) + 0x0, DAT_00535eec);
        f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar3) + 0x24) + 4) + 0x10, DAT_00535e04);
        f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar3) + 0x24) + 4) + 0x20, DAT_00535e08);
        f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar3) + 0x24) + 4) + 0x30, DAT_00535e0c);
        f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar3) + 0x24) + 4) + 0x40, DAT_00535e10);
        *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar3) + 0x20) = 0;
        *(uint32_t *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar3) + 0x24) + 0x2c) = 0;
        f4674b0(*(uint32_t *)(arena + DAT_0052dcb4 + iVar3),7);
        f4693a0(*(uint32_t *)(arena + DAT_0052dcb4 + iVar3),7);
        iVar3 = iVar3 + -4;
        iVar10 = iVar10 + -1;
      } while (0x11c < iVar3);
      iVar10 = 1;
      iVar3 = 0x114;
      iVar11 = 0x50;
      puStack_18 = 0x2219ba0;
      do {
        if (*(int *)(arena + puStack_18 + 0x2c) == 0) {
          *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar3 + -0x20) + 8) = 0;
          *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar3 + 0x10) + 8) = 0;
        }
        else {
          f47ddc0(*(int *)(arena + *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar3) + 0x24) + 4) + iVar11, puStack_18);
          *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar3) + 0x20) = iVar10 + 4;
          *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar3) + 8) = 3;
          if (iVar10 != DAT_0221d384) {
            *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar3 + 0x10) + 8) = 3;
          }
        }
        iVar11 = iVar11 + 0x10;
        iVar10 = iVar10 + 1;
        iVar3 = iVar3 + 4;
        puStack_18 = puStack_18 + 0x48;
      } while (iVar11 < 0x80);
      iVar10 = 1;
      *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xec) + 0x20) = DAT_00534e9c + 1;
      *(int *)(arena + DAT_0052dcb4 + 0xac) = DAT_00534e9c + 1;
      *(int *)(arena + *(int *)(arena + DAT_0052dcb4 + 0x120) + 0x20) = (int)DAT_02378ca3;
      DAT_02219b95 = DAT_02378ca3;
      if (1 < DAT_00534e9a + 1) {
        iVar3 = 0xf4;
        pcVar12 = 0x2219bdf;
        do {
          iVar10 = iVar10 + 1;
          *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar3) + 0x20) = 1;
          puVar16 = DAT_0052dcb4;
          iVar11 = (int)DAT_00534e9b;
          M8(pcVar12 + 2) = '\x01';
          *(int *)(arena + *(int *)(arena + puVar16 + iVar3 + 0x10) + 0x20) = iVar11;
          puVar16 = DAT_0052dcb4;
          M8(pcVar12) = DAT_00534e9b;
          *(uint32_t *)(arena + *(int *)(arena + puVar16 + iVar3) + 8) = 2;
          *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar3 + 0x20) + 8) = 2;
          *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar3 + 0x20) + 0x20) = 0;
          *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar3 + 0x30) + 8) = 2;
          *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + iVar3 + 0x44) + 8) = 2;
          iVar3 = iVar3 + 4;
          pcVar12 = pcVar12 + 0x48;
        } while (iVar10 < DAT_00534e9a + 1);
      }
      *(uint32_t *)(arena + *(int *)(arena + DAT_0052dcb4 + 0xe8) + 0x20) = 0;
      f468e20();
      DAT_02219b3c = 0;
      f47c6c0();
      f47dc40(SCR_STR);
      f4d2e04();
      return;
    }
  } while( true );
}

/* 0x477940  Ghidra FUN_00477940 */
/* options_screen_free_b. Ghidra FUN_00477940. Frees the textures and drop downs; clears 0x2191e90. */
void f477940(void) {
    uint32_t pb;
    uint32_t i;

    if (M32(0x2192070) != 0) { f4a1fb0(M32(0x2192070)); M32(0x2192070) = 0; }
    if (M32(0x2192104) != 0) { f4a1fb0(M32(0x2192104)); M32(0x2192104) = 0; }
    if (M32(0x2192108) != 0) { f4a1fb0(M32(0x2192108)); M32(0x2192108) = 0; }
    if (M32(0x219210c) != 0) { f4a1fb0(M32(0x219210c)); M32(0x219210c) = 0; }
    pb = M32(0x52dcb4);
    M8(pb) = 0;
    M32(0x2191e90) = 0;
    for (i = 0xe8; i < 0x144; i += 4) {
        if (i != 0x130) {
            f467350(M32(pb + i));
        }
    }
    M32(0x2219b38) = 0;
    for (i = 0x38; i < 0xac; i += 4) {
        f4a1fc0(M32(pb + i));
    }
}

/* 0x477a10  Ghidra FUN_00477a10 : draws the box with the mission title and goal (strings 0x5360e0/e4)
   and the typed text at 0x2191ee8. */
void f477a10(void) {
#define TBL(a) M32((a) + M32(0x2191e74u) * 4u)
    uint32_t x, y, tmp = 0x26f0000u, n;
    f438f80();
    y = TBL(0x51bfe0u);
    x = TBL(0x51bfc8u);
    f459cc0(TBL(0x51d330u) + x, TBL(0x51d348u) + y, TBL(0x51d360u), TBL(0x51d378u));
    f4a23b0(0xff000000u);
    f4a1f50(TBL(0x51d390u) + x, TBL(0x51d3a8u) + y, TBL(0x51d3c0u), TBL(0x51d3d8u));
    f45a040(TBL(0x51d390u) + x, TBL(0x51d3a8u) + y, TBL(0x51d3c0u), TBL(0x51d3d8u));
    f4a2430(M32(0x21e7134u));
    f4a2550(3);
    f4a23b0(0xffffffffu);
    f4a1f00(x, TBL(0x51d3f0u) + y, M32(0x5360e0u));
    f4a2430(M32(0x21e7130u));
    f4a1f00(x, TBL(0x51d408u) + y, M32(0x5360e4u));
    f4a2430(M32(0x21e7130u));
    M32(tmp + 4u) = 0;
    M32(tmp + 8u) = 0;
    M32(tmp + 12u) = 0;
    for (n = 0; M8(0x2191ee8u + n) != 0; n++) {}
    if (f47e4c0(tmp, n, 1) != 0) {
        uint32_t i, d = M32(tmp + 4u);
        for (i = 0; i < n; i++) M8(d + i) = M8(0x2191ee8u + i);
        f47e4a0(tmp, n);
    }
    f4a2550(1);
    if (M32(tmp + 8u) != 0) {   /* the typed text (missing from the Ghidra output; from 0x477b8c-0x477c5f) */
        uint32_t d = M32(tmp + 4u);
        if (f4a25d0(d != 0 ? d : 0x4ededcu) <= MI32(0x51d450u + M32(0x2191e74u) * 4u)) {
            f4a1f00(TBL(0x51d420u) + x, TBL(0x51d438u) + y, 0x2191ee8u);
        } else {   /* too wide: clip to the box and right-align */
            f4a2550(2);
            f4a2340(TBL(0x51d420u) + x, 0, TBL(0x51d450u) + TBL(0x51d420u) + x, M32(0x51a638u) - 1u);
            f4a22a0(1);
            f4a1f00(TBL(0x51d420u) + TBL(0x51d450u) + x, TBL(0x51d438u) + y, 0x2191ee8u);
            f4a22a0(0);
        }
    }
    {
        uint32_t d = M32(tmp + 4u);
        if (d != 0) {
            uint8_t c = M8(d - 1u);
            if (c != 0 && c != 0xff) M8(d - 1u) = (uint8_t)(c - 1);
            else f4d2b68(d - 1u);
        }
    }
#undef TBL
}

/* 0x477c90  Ghidra FUN_00477c90 */
/* chat_list_draw. Ghidra FUN_00477c90. Draws each name of the chat list with its colour. */
void f477c90(void) {
    uint32_t iVar1;
    uint32_t iVar3 = 0;
    int32_t iVar4 = 0;
    uint32_t puVar5 = 0x218fd2c;
    uint32_t puVar2;

    iVar1 = M16(0x51a644 + M32(0x2191e70) * 2);
    f47d240();
    f438f80();
    f4a2430(M32(0x21e7130));
    f4a2550(1);
    if ((int32_t)M32(0x2191e98) > 0) {
        do {
            f4a23b0(M32(0x51a48c + M32(0x218fcd4 + (uint32_t)iVar4 * 4) * 5 * 4));
            puVar2 = 0x4ededc;
            if (M32(puVar5) != 0) {
                puVar2 = M32(puVar5);
            }
            f4a1f00(M32(0x51d300 + M32(0x2191e74) * 4), M32(0x51d318 + M32(0x2191e74) * 4) + iVar3, puVar2);
            iVar4++;
            puVar5 += 0x10;
            iVar3 += (uint32_t)(iVar1 != 0x280) * 4 + 0x10;
        } while (iVar4 < (int32_t)M32(0x2191e98));
    }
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
