/* P9.18: C reconstruction of Ballerburg.exe 0x499280-0x49b600 (40 procedures), by hand from the Ghidra
   output (not committed) and the explanations in notes/P1.18g-explain-490000-49ffff.md. Field widths
   (byte, word, dword) were checked against the EXE's machine code with objdump, not only against Ghidra.

   Conventions (docs/decompile-c.md):
   - Memory is the flat arena: the original address is the offset. M8/M16/M32/MI32/MF read the globals.
   - Thiscall procedures take the object first (self = ECX). Their prototypes are in protos.h.
   - Procedures of other modules and library code are called by their f<address> name (declared
     unprototyped below); imports of the network DLL and Windows API calls are called as lib_<name>.
   - Indirect calls through a pointer read from memory are bridge_call0/1 (cannot run here: L1 only).
   - Stack buffers that the original passes to a callee are scratch cells of the arena (SCR_*). Only the
     module's own ranges are compared by the checker, so scratch cells are not part of the result.
   - Original bugs keep their code and carry an ORIGINAL BUG comment (docs/original-bugs.md). None are
     added here: see notes/P9.18-c-reconstruction.md.
   - 0x499a70's helper and the other MFC/CRT helpers of this range are called as f<address> too. */
#include <stdint.h>
#include <stdbool.h>
#include "arena.h"
#include "protos.h"

#define W8(a, v)   (M8(a) = (uint8_t)(v))
#define W32(a, v)  (M32(a) = (uint32_t)(v))
#define W16(a, v)  (M16(a) = (uint16_t)(v))

/* Scratch cells of the arena for stack buffers the original passes to callees (not in the checked ranges). */
#define SCR_RECV_LEN 0x2680010u   /* out-parameter of Network_ReceiveMessage (a stack word in the original) */
#define SCR_NEW_ID   0x2680018u   /* out-parameter of Network_CheckForNewClients (a stack dword) */
#define SCR_PIXEL    0x2680040u   /* 0x14-byte buffer of the pixel lookup 0x4a2640 */

/* Other modules and library procedures (unprototyped until their C exists). */
extern uint32_t f4b7f5b();   /* registers a procedure to run at exit (library) */
extern uint32_t f4d2e72();   /* string constructor (library) */
extern uint32_t f4d2b68();   /* release helper of the CString buffers (library, cdecl with the pointer) */
extern uint32_t f4d2b3f();   /* allocator (library): size in, pointer out */
extern uint32_t f42ea50();
extern uint32_t f42ebd0();
extern uint32_t f42ed90();
extern uint32_t f42eaf0();
extern uint32_t f42ed20();
extern uint32_t f468b20();
extern uint32_t f473140();
extern uint32_t f49b690();   /* event_buffer_init */
extern uint32_t f49b6c0();   /* network_buffers_free */
extern uint32_t f49bca0();   /* network_player_lost */
extern uint32_t f49e120();
extern uint32_t f49e550();
extern uint32_t f49e880();
extern uint32_t f49e8c0();
extern uint32_t f4a2640();   /* pixel lookup of a control */
extern uint32_t f4a2650();
extern uint32_t f4a2570();
extern uint32_t f4a2580();
extern uint32_t f4a22e0();
extern uint32_t f4a23b0();
extern uint32_t f4a24f0();
extern uint32_t f4a2500();
extern uint32_t f4a7480();   /* sound or cursor change (library of this game) */
extern uint32_t f49d560();   /* other module (network player slot reset) */
extern uint32_t f49cbd0();  /* other module (network data record) */
extern uint32_t f472c80();  /* other module (network message kind 10) */
extern uint32_t f472830();  /* other module (network message kind 11) */
extern uint32_t f47cc20();  /* other module (network message kind 20) */
extern uint32_t f47d630();  /* other module (network message kind 24) */
/* Indirect calls: the target is a code address read from the arena; not modelled, so these trap when run. */
extern uint32_t bridge_call0();
extern uint32_t bridge_call1();
extern uint32_t bridge_dispatch0();

/* Imports of the network DLL and Windows API (lib_). */
extern uint32_t lib_Network_Initialize();
extern uint32_t lib_Network_InitializeCom();
extern uint32_t lib_Network_InitConnect();
extern uint32_t lib_Network_CloseConnect();
extern uint32_t lib_Network_ShutdownCom();
extern uint32_t lib_Network_Shutdown();
extern uint32_t lib_Network_StartGame();
extern uint32_t lib_Network_SearchForLanGames();
extern uint32_t lib_Network_StartRequestListening();
extern uint32_t lib_Network_StopRequestListening();
extern uint32_t lib_Network_GetInfoBlock();
extern uint32_t lib_Network_JoinServer();
extern uint32_t lib_Network_ConnectSettings();
extern uint32_t lib_Network_SendMessage();
extern uint32_t lib_Network_ReceiveMessage();
extern uint32_t lib_Network_CheckForNewClients();
extern uint32_t lib_timeGetTime();
extern uint32_t lib_Sleep();
extern uint32_t lib_ReleaseCapture();

/* Copies one byte or one dword of the arena (width as the EXE moves it). */
static void cp8(uint32_t dst, uint32_t src) { M8(dst) = M8(src); }
static void cp32(uint32_t dst, uint32_t src) { M32(dst) = M32(src); }

/* Option block (0x22198e8) and its backups (0x2219738 full, 0x2219810 subset).
   Full block fields: byte +3, dword +0x10, byte +0x14, dword +0xac, dword +0xb0, 16 bytes +0x148,
   9 dwords +0x160..+0x180. Subset: byte +3, byte +0x14, dword +0xb0, 16 bytes +0x148, 9 dwords +0x160.
   The save copies go from the option block to the backup; the restore copies go back. */
#define OPT 0x22198e8u
#define BAK 0x2219738u
#define SUB 0x2219810u

/* 0x499280 settings_block_save (cdecl, no arguments) */
void f499280(void) {
    cp8(BAK + 0x00, OPT + 0x03);
    cp32(BAK + 0x04, OPT + 0x10);
    cp8(BAK + 0x08, OPT + 0x14);
    cp32(BAK + 0x0c, OPT + 0xac);
    cp32(BAK + 0x10, OPT + 0xb0);
    for (uint32_t i = 0; i < 16; i++) cp8(BAK + 0x14 + i, OPT + 0x148 + i);
    for (uint32_t j = 0; j < 9; j++) cp32(BAK + 0x2c + 4 * j, OPT + 0x160 + 4 * j);
}

/* 0x499450 settings_block_restore (cdecl, no arguments): the reverse of 0x499280 */
void f499450(void) {
    cp8(OPT + 0x03, BAK + 0x00);
    cp32(OPT + 0x10, BAK + 0x04);
    cp8(OPT + 0x14, BAK + 0x08);
    cp32(OPT + 0xac, BAK + 0x0c);
    cp32(OPT + 0xb0, BAK + 0x10);
    for (uint32_t i = 0; i < 16; i++) cp8(OPT + 0x148 + i, BAK + 0x14 + i);
    for (uint32_t j = 0; j < 9; j++) cp32(OPT + 0x160 + 4 * j, BAK + 0x2c + 4 * j);
}

/* 0x499620 settings_subset_save (cdecl, no arguments) */
void f499620(void) {
    cp8(SUB + 0x00, OPT + 0x03);
    cp8(SUB + 0x08, OPT + 0x14);
    cp32(SUB + 0x10, OPT + 0xb0);
    for (uint32_t i = 0; i < 16; i++) cp8(SUB + 0x14 + i, OPT + 0x148 + i);
    for (uint32_t j = 0; j < 9; j++) cp32(SUB + 0x2c + 4 * j, OPT + 0x160 + 4 * j);
}

/* 0x4997e0 settings_subset_restore (cdecl, no arguments): the reverse of 0x499620 */
void f4997e0(void) {
    cp8(OPT + 0x03, SUB + 0x00);
    cp8(OPT + 0x14, SUB + 0x08);
    cp32(OPT + 0xb0, SUB + 0x10);
    for (uint32_t i = 0; i < 16; i++) cp8(OPT + 0x148 + i, SUB + 0x14 + i);
    for (uint32_t j = 0; j < 9; j++) cp32(OPT + 0x160 + 4 * j, SUB + 0x2c + 4 * j);
}

/* 0x4999a0 static_object_init_once: sets bit 0 of the flag byte 0x23a3aca, then registers 0x4999d0 */
void f4999a0(void) {
    if ((M8(0x23a3aca) & 1) == 0) {
        W8(0x23a3aca, M8(0x23a3aca) | 1);
    }
    f4999d0();
}

/* 0x4999d0 static_object_register_destructor: registers 0x411ed0 to run at exit */
void f4999d0(void) {
    f4b7f5b(0x411ed0u);
}

/* 0x499a00 key_alphabet_string_init_c: constructs the 32 character alphabet string at 0x2219b00 */
void f499a00(void) {
    f4d2e72(0x518f4cu);
}

/* 0x499a10 key_alphabet_register_destructor_c: registers 0x499a20 to run at exit */
void f499a10(void) {
    f4b7f5b(0x499a20u);
}

/* 0x499a40 string_member_static_init (cdecl): the static object 0x22198e8 gets an empty string member */
void f499a40(void);
void f499ac0(uint32_t self);

void f499a40(void) {
    f499ac0(0x22198e8u);
}

/* 0x499a50 string_member_register_destructor: registers 0x499a60 to run at exit */
void f499a50(void) {
    f4b7f5b(0x499a60u);
}

/* 0x499a70 string_member_release (thiscall, self = object): drops the reference of the text at +0xd8 */
void f499a70(uint32_t self) {
    uint32_t text = M32(self + 0xdc);
    if (text != 0) {
        int8_t rc = (int8_t)M8(text - 1);
        if (rc == 0 || rc == -1) {
            f4d2b68(text - 1);
        } else {
            W8(text - 1, (uint8_t)(rc - 1));
        }
    }
    W32(self + 0xdc, 0);
    W32(self + 0xe0, 0);
    W32(self + 0xe4, 0);
}

/* 0x499ac0 string_member_init (thiscall, self = object in ECX).
   The original stores the top byte of ECX at +0xd8 (it reads [esp+3] after push ecx; the callers pass
   the object address, so the byte is the top byte of that address). Kept as found, see the notes. */
void f499ac0(uint32_t self) {
    W8(self + 0xd8, (uint8_t)(self >> 24));
    W32(self + 0xdc, 0);
    W32(self + 0xe0, 0);
    W32(self + 0xe4, 0);
}

/* 0x499af0 control_new: allocates a 0x4c byte screen control with default values and returns it */
uint32_t f499af0(void) {
    uint32_t c = f4d2b3f(0x4c);
    W32(c + 0x0c, 0);
    W32(c + 0x08, 0);
    W32(c + 0x04, 0);
    W32(c + 0x2c, 0xffffffffu);
    W32(c + 0x30, 0xffffffffu);
    W32(c + 0x34, 0);
    W32(c + 0x3c, 0);
    W32(c + 0x40, 0);
    W32(c + 0x44, 0);
    W32(c + 0x48, 0);
    if (M8(0x239b377) == 9) {          /* screen 9: click and key sounds 0x45 and 0x46 */
        W8(c + 0x38, 0x45);
        W8(c + 0x39, 0x46);
        return c;
    }
    W8(c + 0x38, 0x42);
    W8(c + 0x39, 0x44);
    return c;
}

/* 0x499b40 control_list_push (cdecl, control record): pushes it on the front of the list 0x2219b2c */
void f499b40(int32_t param_1) {
    uint32_t p = (uint32_t)param_1;
    W32(p + 0x0c, 0);
    W32(p + 0x08, M32(0x2219b2c));
    W32(0x2219b2c, p);
}

/* 0x499b60 control_remove (cdecl, control record): unlinks it, clears the current pointer if it was the
   current one, and frees it */
void f499b60(int32_t param_1) {
    uint32_t p = (uint32_t)param_1;
    if (M32(p + 0x0c) == 0) {
        W32(0x2219b2c, M32(p + 0x08));
    } else {
        W32(M32(p + 0x0c) + 0x08, M32(p + 0x08));
    }
    if (M32(p + 0x08) != 0) {
        W32(M32(p + 0x08) + 0x0c, M32(p + 0x0c));
    }
    if (M32(0x2219b30) == p) {
        W32(0x2219b30, 0);
    }
    f4d2b68(p);
}

/* 0x499bb0 control_list_clear (cdecl): frees every control, releases the capture and resets the input state */
void f499bb0(void) {
    uint32_t c = M32(0x2219b2c);
    while (c != 0) {
        uint32_t next = M32(c + 0x08);
        f499b60((int32_t)c);
        c = next;
    }
    f42ea50();
    lib_ReleaseCapture();
    W32(0x2219b04, 0);
    W32(0x2219b0c, 0);
    W32(0x2219b30, 0);
    W32(0x2219b2c, 0);
    W32(0x2219afc, 0);
    W32(0x2219af8, 0);
    W32(0x2219af4, 0);
    W32(0x2219b3c, 0);
    W32(0x52dcac, 0xffffffffu);
    W32(0x52dcb0, 0xffffffffu);
    W32(0x52dca8, 0xffffffffu);
}

/* 0x499c20 control_list_draw (cdecl): draws the list through the draw callbacks. The per-type dispatch is
   an indirect jump through the table at 0x499d18 (4 entries): not modelled here, so L1 only. */
void f499c20(void) {
    if (M32(0x2219b2c) == 0) return;
    f4a23b0(0xffffffffu);
    f4a2570(1);
    f4a2580(0);
    f4a22e0(1);
    f4a24f0(0xffffffffu);
    uint32_t p = M32(0x2219b2c);
    do {
        uint32_t next = M32(p + 0x08);
        if (M32(p) != 1) {
            f4a2500(M32(p + 0x20));
            if ((M32(p + 0x04) & 0x7fffffffu) < 4) {
                /* the original jumps through the table at 0x499d18 + 4 * type: */
                bridge_dispatch0(0x499d18u + 4u * (uint32_t)MI32(p + 0x04));
                return;
            }
            if (M32(p + 0x3c) != 0) {
                bridge_call1(M32(p + 0x3c), p);
            }
        }
        p = next;
    } while (p != 0);
}

/* 0x499d30 control_input_update (cdecl): the input state machine over the control list. Every call to a
   control's handler goes through a pointer stored in the record (+0x40, +0x44, +0x48): bridge_call1. */
void f499d30(void) {
    uint32_t p2;
    uint32_t pc;
    W32(0x52dca8, 0xffffffffu);
    if (M8(0x2378c44) != 0 && M8(0x239b377) != 0x12 && M8(0x239b377) != 0x0b) {
        W32(0x52dca8, 0xffffffffu);
        return;
    }
    if ((M32(0x2219b0c) & 2) != 0) {
        if (M32(0x51a630) == 1) {
            f49a1e0();
            return;
        }
        W32(0x52dca8, 0xffffffffu);
        return;
    }
    if ((M32(0x2219b0c) & 1) == 0) {
        W32(0x52dcb0, 0xffffffffu);
        MF(0x2219b28) = 0.0f;
        W32(0x2219b08, 0);
        if (M32(0x2219b30) != 0) {
            uint32_t cur = M32(0x2219b30);
            if (M32(0x2219b04) == 2) {
                W32(0x2219b04, 0);
                f42ea50();
                lib_ReleaseCapture();
                if (M32(cur + 0x48) != 0 && M32(0x51a630) == 1 &&
                    bridge_call1(M32(cur + 0x48), cur) != 0) {
                    return;
                }
            } else {
                if (M32(cur + 0x04) != 0x80000002u) goto after_current;
                if (M32(cur + 0x48) != 0 && M32(0x51a630) == 1) {
                    if (bridge_call1(M32(cur + 0x48), cur) != 0) {
                        return;
                    }
                    W32(0x2219b30, 0);
                    goto after_current;
                }
            }
            W32(0x2219b30, 0);
        }
    } else {
        if (M32(0x2219b30) != 0) {
            uint32_t cur = M32(0x2219b30);
            W32(0x52dca8, M32(cur + 0x30));
            if (M32(0x52dcb0) != M32(cur + 0x2c)) {
                f4a7480(M8(cur + 0x39));
                W32(0x52dcb0, M32(cur + 0x2c));
            }
            if (M32(0x2219b04) == 2) {
                if (M32(cur + 0x44) == 0) return;
                if (M32(0x51a630) == 1) {
                    bridge_call1(M32(cur + 0x44), cur);
                    return;
                }
                return;
            }
            if (MI32(cur) == 3 && M32(cur + 0x04) == 0x80000002u) {
                MF(0x2219b28) = MF(0x53be6c) + MF(0x2219b28);
                if ((double)0.35 < (double)MF(0x2219b28)) {
                    MF(0x2219b28) = (float)((double)MF(0x2219b28) - 0.1);
                    if (M32(cur + 0x44) != 0 && M32(0x51a630) == 1 &&
                        bridge_call1(M32(cur + 0x44), cur) != 0) {
                        return;
                    }
                }
            }
        }
        if (M32(0x2219b08) == 1) {
            W32(0x2219b0c, M32(0x2219b0c) & 0xfffffffeu);
        }
    }

after_current:
    p2 = M32(0x2219b30);
    if (M32(0x2219b2c) != 0) {
        uint32_t p6;
        uint32_t next;
        W32(0x2219b30, 0);
        if (M32(0x51a630) == 1) {
            int32_t iv3 = MI32(0x2219b10);
            int32_t iv5 = MI32(0x2219b14);
            p6 = M32(0x2219b2c);
            do {
                next = M32(p6 + 0x08);
                if (MI32(p6 + 0x04) != 3) {
                    if (MI32(p6 + 0x10) <= iv3) {
                        if (iv3 < MI32(p6 + 0x18) + MI32(p6 + 0x10)) {
                            if (MI32(p6 + 0x14) <= iv5) {
                                if (iv5 < MI32(p6 + 0x1c) + MI32(p6 + 0x14)) {
                                    if (M32(p6) == 1 || M32(p6) == 2 ||
                                        (int32_t)f49a120((int32_t)p6) == 1) {
                                        uint32_t fp;
                                        if ((M32(0x2219b0c) & 1) == 0) {
                                            if (p2 == p6) {
                                                W32(0x52dca8, M32(p6 + 0x30));
                                                if (M32(p6 + 0x04) == 0x80000002u && M32(p6 + 0x48) != 0 &&
                                                    bridge_call1(M32(p6 + 0x48), p6) != 0) {
                                                    return;
                                                }
                                            } else if (p2 != 0) {
                                                W32(p2 + 0x04, 0);
                                            }
                                            W32(p6 + 0x04, 1);
                                            W32(0x52dca8, M32(p6 + 0x30));
                                            fp = M32(p6 + 0x40);
                                        } else {
                                            if (p2 != 0) {
                                                if (p2 != p6) {
                                                    W32(p2 + 0x04, 0x80000000u);
                                                    W32(0x2219b30, p2);
                                                    return;
                                                }
                                                if (MI32(p6 + 0x04) >= 0) {
                                                    if (M32(p6) == 2) {
                                                        W32(0x2219b04, 2);
                                                        W32(0x2219b18, 0);
                                                        W32(0x2219b1c, 0);
                                                        W32(p6 + 0x04, 0x80000002u);
                                                        W32(0x2219b30, p6);
                                                        break;
                                                    }
                                                    MF(0x2219b28) = 0.0f;
                                                    W32(0x52dca8, M32(p6 + 0x30));
                                                    if (M32(p6 + 0x44) != 0 &&
                                                        bridge_call1(M32(p6 + 0x44), p6) != 0) {
                                                        return;
                                                    }
                                                }
                                                W32(p6 + 0x04, 0x80000002u);
                                                W32(0x2219b30, p6);
                                                break;
                                            }
                                            W32(p6 + 0x04, 0x80000002u);
                                            if (M32(p6) == 2) {
                                                W32(0x2219b04, 2);
                                                W32(0x2219b18, 0);
                                                W32(0x2219b1c, 0);
                                                W32(0x2219b30, p6);
                                                break;
                                            }
                                            MF(0x2219b28) = 0.0f;
                                            W32(0x52dca8, M32(p6 + 0x30));
                                            fp = M32(p6 + 0x44);
                                        }
                                        W32(0x2219b30, p6);
                                        if (fp != 0) {
                                            if (bridge_call1(fp, p6) != 0) {
                                                return;
                                            }
                                        }
                                        break;
                                    }
                                    W32(0x52dcac, 0xffffffffu);
                                    W32(0x52dcb0, 0xffffffffu);
                                    iv3 = MI32(0x2219b10);
                                    iv5 = MI32(0x2219b14);
                                }
                            }
                        }
                    }
                }
                p6 = next;
            } while (next != 0);
        }
        if (M32(0x2219b30) != p2 && p2 != 0) {
            if ((M32(0x2219b0c) & 1) != 0 && MI32(p2 + 0x04) < 0) {
                W32(p2 + 0x04, M32(p2 + 0x04) & 0x80000000u);
                W32(0x2219b30, p2);
                return;
            }
            W32(p2 + 0x04, 0);
        }
    }
    (void)pc;
}

/* 0x49a120 control_pixel_hit (cdecl, control record): 1 when the pixel of the control is opaque.
   The callee 0x4a2640 writes the lookup record into the 0x14-byte buffer; word +0x10 is the row stride. */
uint32_t f49a120(int32_t param_1) {
    uint32_t p = (uint32_t)param_1;
    int32_t r = (int32_t)f4a2640(M32(p + 0x20), SCR_PIXEL, 1);
    if (r == 1) {
        uint32_t stride = M32(SCR_PIXEL + 0x10);
        int32_t idx = ((MI32(p + 0x28) - MI32(p + 0x14) + MI32(0x2219b14)) * (int32_t)(stride >> 2)
                       - MI32(p + 0x10) + MI32(p + 0x24) + MI32(0x2219b10));
        uint32_t cell = M32(SCR_PIXEL) + 3u + 4u * (uint32_t)idx;
        if (M8(cell) != 0) {
            f4a2650(M32(p + 0x20));
            if (M32(p + 0x2c) != M32(0x52dcac) && M32(p + 0x2c) != 0xffffffffu) {
                f4a7480(M8(p + 0x38));
                W32(0x52dcac, M32(p + 0x2c));
            }
            return 1;
        }
        f4a2650(M32(p + 0x20));
    }
    return 0;
}

/* 0x49a1e0 screen_callback_a_run (cdecl): runs the callback in 0x2219af8 when there is one */
void f49a1e0(void) {
    if (M32(0x2219af8) == 0) return;
    bridge_call0(M32(0x2219af8));
}

/* 0x49a1f0 screen_callback_b_run (cdecl): runs the callback in 0x2219af4 when there is one */
void f49a1f0(void) {
    if (M32(0x2219af4) == 0) return;
    bridge_call0(M32(0x2219af4));
}

/* 0x49a240 key_alphabet_string_init_d (cdecl) */
void f49a240(void) {
    f4d2e72(0x518f4cu);
}

/* 0x49a250 key_alphabet_register_destructor_d (cdecl): registers 0x49a260 to run at exit */
void f49a250(void) {
    f4b7f5b(0x49a260u);
}

/* 0x49a270 network_connects_init (cdecl): clears the connect records 0x2219b74 .. 0x2219c94 */
void f49a270(void) {
    uint32_t p = 0x2219b74u;
    do {
        lib_Network_InitConnect(0u, p);
        p += 0x48;
    } while ((int32_t)p < 0x2219c94);
}

/* 0x49a2a0 network_shutdown (cdecl): closes every connect, then shuts the network down */
void f49a2a0(void) {
    f49b6c0();
    if (M32(0x221d3a8) == 0) return;
    uint32_t p = 0x2219b74u;
    uint32_t com = M32(0x221d3a8);
    do {
        if (MI32(p) != -1) {
            lib_Network_CloseConnect(com, p);
            com = M32(0x221d3a8);
        }
        p += 0x48;
    } while ((int32_t)p < 0x2219c94);
    lib_Network_ShutdownCom(com);
    W32(0x221d3a8, 0);
    lib_Network_Shutdown();
}

/* 0x49a300 network_pump (cdecl): polls the four player slots, drops timed-out players, and handles the
   messages of each slot by type (switch on the message byte at +8). Calls into 0x472830..0x49d560 are the
   other modules' procedures (their C does not exist yet). Stride of a player block: 0x160c bytes (the
   per-player table at 0x237f4b0, 0x23807c2 is its word view). */
void f49a300(void) {
    uint32_t buf = M32(0x221d37c);            /* the receive buffer (the same as iVar6 of the original) */
    uint32_t pl;
    int32_t iv20;
    uint32_t pc;
    int32_t n;

    W32(0x2219c78, lib_timeGetTime());
    if (M32(0x2378c7c) == 1) {
        iv20 = 1;
        pc = 0x2219bb8u;
        do {
            if ((int8_t)M8(pc + 0x24) != -1 && iv20 != MI32(0x221d384) &&
                2000 < (int32_t)(M32(0x2219c78) - M32(pc - 4)) && M32(pc) == 0) {
                f49d560((int32_t)iv20);
                W32(pc, 1);
            }
            pc += 0x48;
            iv20++;
        } while ((int32_t)pc < 0x2219c90);
    } else if (2000 < (int32_t)(M32(0x2219c78) - M32(0x2219b6c)) && M32(0x2219b70) == 0) {
        f49d560(0);
        W32(0x2219b70, 1);
    }

    iv20 = 0;
    pc = 0x2219b6cu;
    do {
        if ((int8_t)M8(pc + 0x28) != -1 && iv20 != MI32(0x221d384) &&
            MI32(0x52f080) < (int32_t)(M32(0x2219c78) - M32(pc))) {
            if (M32(0x2378c7c) == 1) {
                f49bca0();
            } else {
                f49ac70(iv20);
                W32(0x221d38c, 1);
            }
            lib_Network_CloseConnect(M32(0x221d3a8), pc + 0x08);
        }
        pc += 0x48;
        iv20++;
    } while ((int32_t)pc < 0x2219c8c);

    for (pl = 0; pl <= 3; pl++) {
        iv20 = (int32_t)(pl * 0x48u);
        if ((int8_t)M8(0x2219b94 + (uint32_t)iv20) != -1 && (int32_t)pl != MI32(0x221d384)) {
            do {
                int32_t msg = f49b600((int32_t)pl);
                int32_t iv7;
                if (msg < 1) break;
                W32(0x2219b6c + 0x48 * pl, M32(0x2219c78));
                W32(0x2219b70 + 0x48 * pl, 0);
                iv7 = (int32_t)M32(0x221d37c);
                switch (M8(buf + 8)) {
                case 1: {
                    /* the game state from the host: 4 slot names (bytes), 0x51 dwords at 0x2399880,
                       0x400 dwords at 0x2398720, then the state dword and two bytes */
                    uint32_t k;
                    uint32_t src;
                    uint32_t dst;
                    uint32_t cnt;
                    W32(0x221d3ac, 1);
                    for (k = 0; k < 4; k++) {
                        W8(0x2219b98 + 0x48 * k, M8(buf + 0x1158 + k));
                        W8(0x2219b99 + 0x48 * k, M8(buf + 0x1154 + k));
                    }
                    src = buf + 0x0c;
                    dst = 0x2399880u;
                    for (cnt = 0x51; cnt != 0; cnt--) {
                        M32(dst) = M32(src);
                        src += 4;
                        dst += 4;
                    }
                    src = buf + 0x150;
                    dst = 0x2398720u;
                    for (cnt = 0x400; cnt != 0; cnt--) {
                        M32(dst) = M32(src);
                        src += 4;
                        dst += 4;
                    }
                    W32(0x221d390, M32(buf + 0x115c));
                    W8(0x2399881, M8(0x2219b98 + 0x48 * M32(0x221d384)));
                    W32(0x2378c6c, M8(0x2399881));
                    break;
                }
                case 2:
                    W32(0x2219b88 + 0x48 * pl, M32(buf + 0x0c));
                    if (M32(buf + 0x0c) == 3) {
                        W32(0x2219b8c + 0x48 * pl, 1);
                    } else {
                        W32(0x2219b8c + 0x48 * pl, 0);
                    }
                    break;
                case 3:
                    W32(0x221d3b0, 1);
                    break;
                case 4:
                    W32(0x221d388, M32(buf + 0x0c));
                    f49cbd0(buf);
                    break;
                case 5: {
                    uint32_t len;
                    uint32_t cnt;
                    uint32_t src;
                    uint32_t dst;
                    if (MI32(0x221d3a4) > 0xff00) break;
                    len = M32(buf + 4) - 0x0c;
                    src = buf + 0x0c;
                    dst = M32(0x221d3a0);
                    for (cnt = len >> 2; cnt != 0; cnt--) {
                        M32(dst) = M32(src);
                        src += 4;
                        dst += 4;
                    }
                    for (cnt = len & 3; cnt != 0; cnt--) {
                        W8(dst, M8(src));
                        src += 1;
                        dst += 1;
                    }
                    W32(0x221d3a0, M32(0x221d3a0) + M32(iv7 + 4) - 0x0c);
                    W32(0x221d3a4, M32(0x221d3a4) - 0x0c + M32(iv7 + 4));
                    break;
                }
                case 6:
                    if (M32(0x2378c7c) == 1) {
                        f49bca0();
                    } else {
                        f49ac70((int32_t)pl);
                        W32(0x221d38c, 1);
                    }
                    break;
                case 7:
                    W8(0x2378c44, M8(buf + 0x0c));
                    if (M32(0x2378c7c) != 1) break;
                    {
                        uint32_t q = 1;
                        pc = 0x2219bdcu;
                        do {
                            if ((int8_t)M8(pc) != -1 && (int32_t)q != MI32(0x221d384) && q != pl) {
                                f49b580((int32_t)q, buf, 0x10);
                            }
                            pc += 0x48;
                            q++;
                        } while ((int32_t)pc < 0x2219cb4);
                    }
                    break;
                case 8:
                    if (MI32(0x534e80) > 0) {
                        int32_t cnt2 = 0;
                        uint32_t off = 0;
                        uint32_t pw = 0x237f4b0u;
                        uint32_t pv = buf + 0x0c;
                        do {
                            if (cnt2 != MI32(0x2378c6c)) {
                                W16(0x23807c2 + 2 * (M8(0x2378c81) + off), M16(pv));
                                W8(pw, M8((uint32_t)cnt2 + 0x14 + (uint32_t)iv7));
                            }
                            cnt2++;
                            pv += 2;
                            off += 0xb06;
                            pw += 0x160c;
                        } while (cnt2 < MI32(0x534e80));
                    }
                    break;
                case 9: {
                    int32_t cv = (int8_t)M8(0x2219b98 + (uint32_t)iv20);
                    W16(0x23807c2 + 2 * (M8(0x2378c81) + (uint32_t)(cv * 0xb06)), M16(buf + 0x0c));
                    W8(0x237f4b0 + (uint32_t)(cv * 0x160c), M8((uint32_t)iv7 + 0x0e));
                    break;
                }
                case 10:
                    f472c80(buf, pl);
                    break;
                case 11:
                    f472830(buf);
                    break;
                case 12:
                    W8(buf + 8, 0x0d);
                    f49b580((int32_t)pl, buf, 0x10);
                    break;
                case 14:
                    if (M32(0x2378c7c) == 1) {
                        f49ac70((int32_t)pl);
                        lib_Network_CloseConnect(M32(0x221d3a8), 0x2219b74u + 0x48 * pl);
                    } else {
                        if (M32(0x2378c7c) != 2) break;
                        W32(0x221d38c, 1);
                    }
                    break;
                case 15:
                    W32(0x221d3b4, 1);
                    W32(0x221d384, M32(buf + 0x0c));
                    break;
                case 16:
                    W32(0x221d3b4, 1);
                    break;
                case 17:
                    W8(buf + 8, 0x12);
                    if (M32(0x52f07c) == 10 || M32(0x52f07c) == 0x14) {
                        W32(0x2219b88 + 0x48 * pl, 2);
                        W32(0x2219b8c + 0x48 * pl, 0);
                        W32(iv7 + 0x0c, 1);
                    } else {
                        W32(iv7 + 0x0c, 0);
                    }
                    f49b580((int32_t)pl, buf, 0x10);
                    break;
                case 18:
                    W32(0x52f08c, M32(buf + 0x0c));
                    break;
                case 19:
                    W32(0x52f07c, 0x1e);
                    W8(0x534e99, 0);
                    break;
                case 20: {
                    uint32_t q = 1;
                    uint8_t b4 = M8(buf + 0x0d);
                    uint32_t cur = buf;
                    if (M32(0x2378c7c) == 1) {
                        pc = 0x2219bdcu;
                        do {
                            if (q != pl && (int8_t)M8(pc) != -1 && (int32_t)q != MI32(0x221d384)) {
                                f49b580((int32_t)q, cur, (int32_t)b4 + 0x10);
                                cur = M32(0x221d37c);
                            }
                            pc += 0x48;
                            q++;
                        } while (pc < 0x2219cb4);
                    }
                    f47cc20((int32_t)(int8_t)M8(iv7 + 0x0c), cur + 0x10);
                    break;
                }
                case 21: {
                    uint8_t b4 = M8(buf + 0x0c);
                    uint32_t base = (uint32_t)M8(buf + 0x0d) * 0x160cu;
                    uint8_t b3 = M8(0x237f493 + base);
                    while (b3 != 0xff) {
                        uint32_t rec = base + (uint32_t)b3 * 0x24u;
                        uint16_t u5 = (uint16_t)(M16(0x237ff02 + rec) >> 10);
                        if (u5 != 0x34 && u5 != 0x35) {
                            uint32_t i17 = 0;
                            if (b4 != 0) {
                                do {
                                    if (M16(0x237ff02 + rec) == M16(iv7 + 0x10 + i17 * 4)) {
                                        W16(0x237ff02 + rec, M16(iv7 + 0x10 + i17 * 4));
                                        W16(0x237ff12 + rec, M16(iv7 + 0x12 + i17 * 4));
                                        break;
                                    }
                                    i17++;
                                } while (i17 < (uint32_t)b4);
                            }
                        }
                        b3 = M8(0x237ff01 + rec);
                    }
                    break;
                }
                case 22: {
                    uint32_t q = 0;
                    uint32_t tbl = 0;     /* index of the player table (0x160c per player) */
                    uint32_t rd = buf + 0x10;
                    do {
                        if (q != (uint32_t)MI32(0x2378c6c)) {
                            int32_t i17 = (int32_t)(int8_t)M8(buf + 0x0c + q);
                            uint8_t b4 = M8(0x237f493 + tbl);
                            while (b4 != 0xff) {
                                uint32_t rec = tbl + (uint32_t)b4 * 0x24u;
                                uint16_t u5 = (uint16_t)(M16(0x237ff02 + rec) >> 10);
                                if (u5 != 0x34 && u5 != 0x35) {
                                    int32_t i9 = 0;
                                    if (0 < i17) {
                                        do {
                                            if (M16(0x237ff02 + rec) == M16(rd + (uint32_t)i9 * 4)) {
                                                W16(0x237ff02 + rec, M16(rd + (uint32_t)i9 * 4));
                                                W16(0x237ff12 + rec, M16(rd + 2 + (uint32_t)i9 * 4));
                                                break;
                                            }
                                            i9++;
                                        } while (i9 < i17);
                                    }
                                }
                                b4 = M8(0x237ff01 + rec);
                            }
                        }
                        tbl += 0x160c;
                        {
                            int8_t cnt8 = (int8_t)M8(buf + 0x0c + q);
                            q++;
                            rd += (uint32_t)(int32_t)cnt8 * 4;
                        }
                    } while (tbl < 0x5830u);
                    break;
                }
                case 23:
                    W32(0x53c38c, 1);
                    break;
                case 24: {
                    uint8_t b4 = M8(buf + 0x0d);
                    f47d630((int32_t)(int8_t)M8(buf + 0x0c), buf + 0x10);
                    if (M32(0x2378c7c) == 1) {
                        uint32_t q = 1;
                        pc = 0x2219bdcu;
                        do {
                            if ((int8_t)M8(pc) != -1 && (int32_t)q != MI32(0x221d384) && q != pl) {
                                f49b580((int32_t)q, buf, (int32_t)b4 + 0x10);
                            }
                            pc += 0x48;
                            q++;
                        } while ((int32_t)pc < 0x2219cb4);
                    }
                    break;
                }
                case 25:
                    W32(0x221971c, 1);
                    break;
                case 26:
                    W8(buf + 8, 0x1b);
                    W32(iv7 + 0x0c, M32(0x2191e80));
                    W8(iv7 + 0x10, 0x7b);
                    W8(iv7 + 0x11, 0x23);
                    f49b580(0, buf, 0x14);
                    break;
                case 27:
                    W32(0x52f090 + 4 * pl, M32(buf + 0x0c));
                    W8(0x2219b9d + (uint32_t)iv20, M8(iv7 + 0x10));
                    W8(0x2219b9e + (uint32_t)iv20, M8(iv7 + 0x11));
                    break;
                case 28: {
                    int32_t cv = (int8_t)M8(0x2219b98 + (uint32_t)iv20);
                    W32(0x2219b90 + 0x48 * pl, 1);
                    if (cv < 0 || cv > 3) break;
                    W32(0x23809f0 + 0x160c * (uint32_t)cv, M32(iv7 + 0x1c));
                    W32(0x23809f8 + 0x160c * (uint32_t)cv, M32(iv7 + 0x20));
                    W32(0x23809fc + 0x160c * (uint32_t)cv, M32(iv7 + 0x24));
                    W32(0x2380a00 + 0x160c * (uint32_t)cv, M32(iv7 + 0x28));
                    W32(0x2380a04 + 0x160c * (uint32_t)cv, M32(iv7 + 0x2c));
                    W32(0x2380a08 + 0x160c * (uint32_t)cv, M32(iv7 + 0x30));
                    W32(0x237f420 + 0x160c * (uint32_t)cv, M32(iv7 + 0x34));
                    W32(0x2380a10 + 0x160c * (uint32_t)cv, M32(iv7 + 0x38));
                    W32(0x2380a0c + 0x160c * (uint32_t)cv, M32(iv7 + 0x3c));
                    W16(0x23809ea + 0x160c * (uint32_t)cv, M16(iv7 + 0x40));
                    W16(0x23809ec + 0x160c * (uint32_t)cv, M16(iv7 + 0x42));
                    W16(0x237f4a8 + 0x160c * (uint32_t)cv, M16(iv7 + 0x44));
                    W16(0x23809ee + 0x160c * (uint32_t)cv, M16(iv7 + 0x46));
                    break;
                }
                case 29: {
                    uint32_t dp = 0x23809f8u;
                    uint32_t sp = buf + 0x20;
                    W32(0x221d3b8, 1);
                    do {
                        W32(dp - 8, M32(sp - 4));
                        W32(dp, M32(sp));
                        W32(dp + 4, M32(sp + 4));
                        W32(dp + 8, M32(sp + 8));
                        W32(dp + 12, M32(sp + 12));
                        W32(dp + 16, M32(sp + 16));
                        W32(dp - 0x15d8, M32(sp + 20));
                        W32(dp + 24, M32(sp + 24));
                        W32(dp + 20, M32(sp + 28));
                        W16(dp - 0x0e, M16(sp + 32));
                        W16(dp - 12, M16(sp + 0x22));
                        W16(dp - 0x1550, M16(sp + 36));
                        W16(dp - 10, M16(sp + 0x26));
                        dp += 0x160c;
                        sp += 0x3c;
                    } while (dp < 0x2386228u);
                    break;
                }
                default:
                    break;
                }
            } while ((int8_t)M8(0x2219b94 + (uint32_t)iv20) != -1);
        }
    }
    (void)n;
}

/* 0x49ac70 player_record_reset (cdecl, player 0..3): sets the defaults of the player's record */
void f49ac70(int32_t param_1) {
    uint32_t p = (uint32_t)param_1;
    uint32_t iv = p * 0x48u;
    W8(0x2219b58 + iv, 0);
    W8(0x2219b94 + iv, 0xff);
    W8(0x2219b9c + iv, 0xff);
    W8(0x2219b95 + iv, 0);
    W8(0x2219b9b + iv, 0);
    W8(0x2219b97 + iv, 0xff);
    W8(0x2219b98 + iv, 0xff);
    W8(0x2219b96 + iv, 0);
    W32(0x2219b84 + 0x48 * p, 0);
    W32(0x2219b70 + 0x48 * p, 0);
    W8(0x2219b9a + iv, 0xff);
    W32(0x2219b6c + 0x48 * p, 0xffffffffu);
    W32(0x2219b68 + 0x48 * p, 0xffffffffu);
    W32(0x2219b88 + 0x48 * p, 1);
    W8(0x2219b9d + iv, 0x7b);
    W8(0x2219b9e + iv, 0x23);
}

/* 0x49acf0 player_records_init (cdecl): resets the four player records and their connects */
void f49acf0(void) {
    uint32_t i = 0;
    uint32_t p = 0x2219b99u;
    do {
        f49ac70((int32_t)i);
        lib_Network_InitConnect(M32(0x221d3a8), p - 0x25);
        W8(p, i);
        W8(p + 1, 0);
        p += 0x48;
        i++;
    } while ((int32_t)p < 0x2219cb9);
    W32(0x221d380, 0);
    W32(0x221d384, 0);
}

/* 0x49ad40 network_host_start (cdecl): starts a LAN game as host. 0 on success, 1 when a library call fails */
uint32_t f49ad40(void) {
    W32(0x2219c7c, lib_Network_Initialize());
    if (M32(0x2219c7c) != 1) return 1;
    W32(0x2219c7c, lib_Network_InitializeCom(10, 2, 3, 0x221d3a8u));
    if (M32(0x2219c7c) != 1) return 1;

    uint32_t idx = M8(0x2399d40);
    uint32_t name = 0x2399d41u + idx * 0x10;   /* the player's name record (16 bytes) */
    if (M8(name) == 0) {
        /* the record is empty: copy the default string from the pointer at 0x535f5c */
        int32_t off = (int32_t)0x52e890u - (int32_t)M32(0x535f5c);
        W32(0x2219c7c, 1);
        uint32_t src = M32(0x535f5c);
        uint8_t c;
        do {
            c = M8(src);
            W8(src + (uint32_t)off, c);
            src++;
        } while (c != 0);
    } else {
        W32(0x2219c7c, 1);
        int32_t off = (int32_t)0x52e890u - (int32_t)name;
        uint32_t src = name;
        uint32_t n = 0;
        uint8_t c;
        do {
            n++;
            c = M8(src);
            W8(src + (uint32_t)off, c);
            src++;
        } while (c != 0);
        uint32_t suffix = M32(0x535f60);
        if (M8(src - 2) == 's') suffix = M32(0x535f64);   /* the last character before the NUL */
        uint32_t dst = 0x52e890u + (n - 1);
        do {
            c = M8(suffix);
            W8(dst, c);
            dst++;
            suffix++;
        } while (c != 0);
    }
    W32(0x2219c7c, lib_Network_StartGame(M32(0x221d3a8), 0x52e890u, M32(0x52f060), M16(0x52e0ba), M16(0x52e0b8)));
    if (M32(0x2219c7c) != 1) return 1;

    f49acf0();
    f49b690();
    W32(0x221d37c, f4d2b3f(0x8800));
    W32(0x2378c7c, 1);
    W32(0x221d384, 0);
    W8(0x2219b94, 0);
    if (M32(0x2191e80) == 2) {
        f49e120();
        f42eaf0(0x52e890u);
        f42ed20();
    }
    W8(0x2219b94, 0);
    W32(0x221d38c, 0);
    W8(0x2219b9c, M8(0x2399d40));
    W32(0x52f07c, 10);
    W32(0x52f080, 20000);
    return 0;
}

/* 0x49aeb0 network_client_start (cdecl): joins as client. 0 on success, 1 when a library call fails */
uint32_t f49aeb0(void) {
    W32(0x2219c7c, lib_Network_Initialize());
    if (M32(0x2219c7c) != 1) return 1;
    W32(0x2219c7c, lib_Network_InitializeCom(10, 2, 3, 0x221d3a8u));
    if (M32(0x2219c7c) == 1) {
        f49acf0();
        f49b690();
        W32(0x221d37c, f4d2b3f(0x8800));
        W32(0x2378c7c, 2);
        W32(0x221d38c, 0);
        W32(0x52f080, 20000);
        return 0;
    }
    return 1;
}

/* 0x49af30 network_search_games (cdecl): searches the LAN for games; true when the search failed */
bool f49af30(void) {
    W32(0x2219c7c, lib_Network_SearchForLanGames(M32(0x221d3a8), 0x221cb60u, M32(0x52f064), 0x221d368u,
                                                  M16(0x52e0b8)));
    return M32(0x2219c7c) != 1;
}

/* 0x49af70 network_players_drop (cdecl): resets the player records 0..3 and closes their connects */
void f49af70(void) {
    uint32_t p = 0x2219b94u;       /* byte of the record at 0x2219b58 + 0x48 * k + 0x3c */
    do {
        W8(p - 0x3c, 0);
        W8(p, 0xff);
        W8(p + 8, 0xff);
        W8(p + 1, 0);
        W8(p + 3, 0xff);
        W8(p + 4, 0xff);
        W8(p + 2, 0);
        W32(p - 0x10, 0);
        W32(p - 0x24, 0);
        W32(p - 0x2c, 0xffffffffu);
        W32(p - 0x0c, 1);
        W32(p - 0x08, 0);
        if (MI32(p - 0x20) != -1) {
            lib_Network_CloseConnect(M32(0x221d3a8), p - 0x20);
        }
        p += 0x48;
    } while ((int32_t)p < 0x2219cb4);
    W32(0x221d380, 0);
    W32(0x221d384, 0);
}

/* 0x49aff0 network_stop (cdecl): stops the network game and resets the network state */
void f49aff0(void) {
    if (M32(0x2191e80) == 2) {
        f42ebd0();
    }
    f49af70();
    lib_Network_ShutdownCom(M32(0x221d3a8));
    W32(0x221d3a8, 0);
    lib_Network_Shutdown();
    f49b6c0();
    W32(0x52f07c, 0xffffffffu);
    W32(0x2378c7c, 0);
    W32(0x2191e80, 0);
    W16(0x52e0b8, 0x1311);
    W16(0x52e0ba, 0x1310);
}

/* 0x49b060 network_stop_b (cdecl): the same as 0x49aff0 without the first check, then 0x42ed90 */
void f49b060(void) {
    f49af70();
    lib_Network_ShutdownCom(M32(0x221d3a8));
    W32(0x221d3a8, 0);
    lib_Network_Shutdown();
    f49b6c0();
    W32(0x52f07c, 0xffffffffu);
    W32(0x2378c7c, 0);
    W32(0x2191e80, 0);
    W16(0x52e0b8, 0x1311);
    W16(0x52e0ba, 0x1310);
    f42ed90();
}

/* 0x49b0c0 network_listen_start (cdecl) */
void f49b0c0(void) {
    lib_Network_StartRequestListening(M32(0x221d3a8));
    W32(0x221d394, 1);
    f49e880();
}

/* 0x49b0e0 network_listen_stop (cdecl) */
void f49b0e0(void) {
    lib_Network_StopRequestListening(M32(0x221d3a8));
    W32(0x221d394, 0);
    f49e8c0();
    f49e550();
}

/* 0x49b110 network_join (cdecl, index in the game list): 0 when joined, 1 when not */
uint32_t f49b110(int32_t param_1) {
    uint32_t com;
    int32_t r;
    int32_t tries = 0;
    if (M32(0x221d368) == 0) return 1;
    W32(0x52f07c, 0xffffffffu);
    if (MI32(0x2219b74) != -1) {
        lib_Network_CloseConnect(M32(0x221d3a8), 0x2219b74u);
    }
    W32(0x52f088, 0x221cb60u);
    r = (int32_t)lib_Network_GetInfoBlock(M32(0x221d3a8), param_1, 0x52f088u);
    if (r != 1) return 1;
    r = (int32_t)lib_Network_JoinServer(M32(0x221d3a8), 0x2219b74u, M32(M32(0x52f088) + 0x0c), M16(0x52e0ba));
    if (r != 1 || MI32(0x2219b74) == -1) return 1;

    lib_Network_ConnectSettings(M32(0x221d3a8), 0x2219b74u, 0x20000, 0x20000, 0x10000);
    W32(0x221d3b4, 0);
    W32(0x221d384, 0xffffffffu);
    W8(0x2219b94, 0);
    W32(0x2219b6c, lib_timeGetTime());
    do {
        lib_Sleep(0xfa);
        f49a300();
        com = M32(0x221d3a8);
        if (M32(0x221d3b4) == 1) break;
        tries++;
    } while (tries < 0x14);
    if (M32(0x221d3b4) == 1 && MI32(0x221d384) != -1) {
        int32_t slot;
        uint32_t iv;
        W8(0x2219b94, 0);
        slot = MI32(0x221d384);
        W32(0x2219b84 + 0x48 * (uint32_t)slot, 1);
        W8(0x2219b97 + 0x48 * (uint32_t)slot, 0xfe);
        if (M32(0x2191e80) == 2) {
            f49e120();
            slot = MI32(0x221d384);
        }
        int8_t cv = (int8_t)M8(0x2399d40);
        iv = (uint32_t)slot * 0x48u;
        W8(0x2219b9c + iv, M8(0x2399d40));
        W8(0x2219b96 + iv, 0);
        f473140(0x2399d41u + (uint32_t)(int32_t)cv * 0x10u, 0x2219b58u + iv);
        W32(0x52f07c, 10);
        W32(M32(0x52dcb4) + 4, 1);
        return 0;
    }
    W8(0x2219b9c + 0x48 * (uint32_t)MI32(0x221d384), 0xff);
    W32(0x221d384, 0);
    lib_Network_CloseConnect(com, 0x2219b74u);
    W8(0x2219b94, 0xff);
    return 1;
}

/* 0x49b2e0 network_host_accept (cdecl): accepts a new client from the host's side. 1 when nothing was
   accepted or on error, 0 when a client was taken into a free slot and the game can start. */
uint32_t f49b2e0(void) {
    uint32_t p;
    uint32_t iv6;
    uint32_t iv10 = 0;
    uint32_t iv11 = 0;
    uint32_t iv4 = 0;
    bool found = false;

    lib_Network_InitConnect(M32(0x221d3a8), 0x2219b48u);
    iv6 = (uint32_t)lib_Network_CheckForNewClients(M32(0x221d3a8), 0x2219b48u, SCR_NEW_ID);
    if (iv6 != 1) {
        return 1;
    }
    p = 0x2219bb0u;
    do {
        if (M32(p) == M32(SCR_NEW_ID)) found = true;
        p += 0x48;
    } while ((int32_t)p < 0x2219c88);
    if (!found) {
        uint32_t pc;
        iv6 = 1;
        pc = 0x2219bdeu;
        do {
            if (M8(pc + 1) == 0xff && M8(pc) == 0) {
                if (iv6 < 4) {
                    uint32_t pn;
                    iv11 = iv6 * 0x48u;
                    pn = 0x2219b74u + iv11;
                    if (MI32(pn) != -1) {
                        lib_Network_CloseConnect(M32(0x221d3a8), pn);
                    }
                    W32(pn, M32(0x2219b48));
                    W32(0x2219b78 + iv11, M32(0x2219b4c));
                    {
                        uint32_t uv3 = M32(0x2219b50);
                        W8(0x2219b94 + iv11, 0);
                        W32(0x2219b84 + 0x48 * iv6, 1);
                        W32(0x2219b7c + iv11, uv3);
                    }
                    {
                        uint32_t uv3 = M32(0x2219b54);
                        W8(0x2219b97 + iv11, 0xfe);
                        W8(0x2219b96 + iv11, 0);
                        W32(0x2219b80 + iv11, uv3);
                    }
                    {
                        uint32_t pv = M32(0x221d3a8);
                        W32(0x2219b68 + 0x48 * iv6, M32(SCR_NEW_ID));
                        lib_Network_ConnectSettings(pv, pn, 0x20000, 0x20000, 0x10000);
                    }
                    {
                        uint32_t dv = lib_timeGetTime();
                        uint32_t iv10b = M32(0x221d37c);
                        W32(0x221d380, M32(0x221d380) + 1);
                        W32(0x2219b6c + 0x48 * iv6, dv);
                        W32(0x52f090 + 4 * iv6, 0xffffffffu);
                        W8(iv10b + 8, 0x1a);
                        f49b580((int32_t)iv6, M32(0x221d37c), 0xc);
                        iv10 = 0;
                        iv4 = M32(0x221d37c);
                        goto wait_loop;
                    }
                }
                break;
            }
            pc += 0x48;
            iv6++;
        } while (pc < 0x2219cb6);
        W8(M32(0x221d37c) + 8, 0x10);
        lib_Network_SendMessage(M32(0x221d3a8), M32(0x221d37c), 0xc, 0x2219b48u, 0);
    }
    lib_Network_CloseConnect(M32(0x221d3a8), 0x2219b48u);
    return 1;

wait_loop:
    /* the continuation of the slot wait: entered from the goto above, sleeps and pumps up to 20 times */
    while (iv10 = iv10 + 1, iv10 < 0x14) {
        lib_Sleep(0xfa);
        f49a300();
        iv4 = M32(0x221d37c);
        if (MI32(0x52f090 + 4 * iv6) != -1) break;
    }
    if (MI32(0x52f090 + 4 * iv6) == MI32(0x2191e80) && M8(0x2219b9e + iv11) == 0x23) {
        W8(M32(0x221d37c) + 8, 0x0f);
        W32(iv4 + 0x0c, iv6);
        lib_Network_SendMessage(M32(0x221d3a8), M32(0x221d37c), 0x10, 0x2219b48u, 0);
        W8(0x2219b9c + iv11, 0xfe);
        W8(0x2219b58 + iv11, 0);
        f468b20(iv6, 0x2219b58u + iv11);
        W32(M32(0x52dcb4) + 4, 1);
        return 0;
    }
    W8(0x2219b9d + iv11, 0x7b);
    W8(0x2219b9e + iv11, 0x23);
    W8(iv4 + 8, 0x10);
    lib_Network_SendMessage(M32(0x221d3a8), M32(0x221d37c), 0xc, 0x2219b48u, 0);
    f49ac70((int32_t)iv6);
    W8(0x2219b9c + iv11, 0xff);
    lib_Network_CloseConnect(M32(0x221d3a8), 0x2219b48u);
    W32(M32(0x52dcb4) + 4, 1);
    return 1;
}

/* 0x49b580 network_send (cdecl, player, message, length): 1 when sent, 0 when the send failed */
uint32_t f49b580(int32_t param_1, uint32_t param_2, int32_t param_3) {
    uint32_t p = (uint32_t)param_1;
    uint32_t c = 0x2219b74u + 0x48 * p;
    int32_t r = (int32_t)lib_Network_SendMessage(M32(0x221d3a8), param_2, param_3, c, 0);
    if (r == 1) return 1;
    if (M32(0x2378c7c) == 1) {
        f49bca0();
    } else {
        f49ac70(param_1);
        W32(0x221d38c, 1);
    }
    lib_Network_CloseConnect(M32(0x221d3a8), c);
    return 0;
}

/* 0x49b600 network_receive (cdecl, player): the length received, -1 when there is nothing, -2 when the
   connection was lost (the player is dropped) */
int32_t f49b600(int32_t param_1) {
    uint32_t p = (uint32_t)param_1;
    uint32_t c = 0x2219b74u + 0x48 * p;
    int32_t r;
    W32(SCR_RECV_LEN, p);
    r = (int32_t)lib_Network_ReceiveMessage(M32(0x221d3a8), M32(0x221d37c), 0x8800, c, SCR_RECV_LEN);
    if (r == 0) return -1;
    if (r != 999) return MI32(SCR_RECV_LEN);
    if (M32(0x2378c7c) == 1) {
        f49bca0();
    } else {
        f49ac70(param_1);
        W32(0x221d38c, 1);
    }
    lib_Network_CloseConnect(M32(0x221d3a8), c);
    return -2;
}
