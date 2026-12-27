/* P9.19: C reconstruction of 0x49b690-0x49d9a0 (40 functions), from the Ghidra dump and the disassembly.

   Shape of the module:
   - 0x49b690..0x49b8d0: a free list of 12-byte entries at 0x2219c80 (prev int16 at +0, next int16 at +2,
     stamp int32 at +4, four bytes at +8..+11), head 0x221d398 (16-bit), with the tail pair 0x52f084 (head) and
     0x52f086 (tail). 0x49b880 takes an entry, stamps it and pushes it on the list.
   - 0x49bba0..0x49d9a0: writers of records of the "send buffer" (current record at 0x221d37c, with a
     mode word 0x2378c7c: 1 = append to the buffer at 0x221d3a0, 2 = build one record and send it through
     f49b580(player, buffer, length)). The lengths of the sends are taken from the disassembly
     (the Ghidra text prints the call without its arguments).
   - 0x49cbd0 (the largest) walks a received block of records, matches each against the entry list and writes
     records of the event pool at 0x23a4300 (64-byte records).

   Original bugs (kept, marked where they occur; rows of docs/original-bugs.md are not listed here):
   - 0x49cbd0: a record of kind 10 with a byte at +5 of 2 or more, and every kind outside 0..12, does not
     advance the read offset, so the walk never ends. The C loops forever in the same way.

   Conventions: an address is a uint32 offset into the flat arena (never a C pointer). Library procedures
   (lib_*) and other modules (f<address>) are declared below; they are not part of this module. */
#include "arena.h"
#include "protos.h"

/* Helpers for the 8/16/32-bit signed views of the arena (M8/M16/M32/MI32 are in arena.h). */
#define S8(a)  (*(int8_t *)(arena + (uint32_t)(a)))
#define S16(a) (*(int16_t *)(arena + (uint32_t)(a)))
#define S32(a) (*(int32_t *)(arena + (uint32_t)(a)))
/* Entry i of the list 0x2219c80, field off (0 prev, 2 next, 4 stamp, 8..11 bytes). */
#define ENT(i, off) ((uint32_t)(0x02219c80 + 12 * (int32_t)(i) + (off)))

/* Other modules (P9.x) and library procedures, prototypes only. */
void f4136c0(int32_t player, int32_t index);
void f4074b0(int32_t player, int32_t a, int32_t b);
int32_t f407660(void);
uint32_t f407680(int32_t index);
uint32_t f411ef0(void);
int32_t f41efb0(int32_t player, int32_t slot, uint32_t table);
void f47d630(int32_t player, uint32_t text);
void f473140(uint32_t a, uint32_t b);
void f472610(uint32_t p);
void f472c10(uint32_t p);
void f477f30(void);
void f47e6c0(int32_t a);
int8_t f47e4c0(uint32_t n, int32_t mode);
void f49ac70(int32_t p);
void f49a300(void);
void f49d9f0(void);
void f49e550(void);
void f49e8c0(void);
void f4cbb10(void);
void f49b580(int32_t player, uint32_t buffer, int32_t length);
uint32_t lib_4d2b3f(uint32_t size);
void lib_4d2b68(uint32_t p);
void lib_Sleep(uint32_t ms);
uint32_t lib_timeGetTime(void);
int32_t lib_Network_Initialize(void);
uint32_t lib_Network_GetIPAddress(uint32_t p);
void lib_Network_Shutdown(void);

/* Opens a record of n bytes for the send buffer. Returns 0 when the mode-1 buffer is full (the caller returns).
   Mode 1 appends to the buffer at 0x221d3a0 and counts the bytes in 0x221d3a4. Otherwise the record is the
   current buffer at 0x221d37c, header kind 5 and the current player (0x2378c6c). */
static int rec_open(uint32_t n, uint32_t *rec) {
    if (M32(0x02378c7c) == 1) {
        if (M32(0x0221d3a4) > 0xff00u) return 0;
        M32(0x0221d3a4) += n;
        *rec = M32(0x0221d3a0);
        M32(0x0221d3a0) += n;
    } else {
        uint32_t b = M32(0x0221d37c);
        M8(b + 8) = 5;
        M8(b + 0xb) = M8(0x02378c6c);
        *rec = b + 0xc;
    }
    return 1;
}

/* Count of a player's list entry: players 1..3 are the ones whose slot at 0x2219bdc+0x48k is not -1. */

/* 0x49b690  Ghidra FUN_0049b690  reference: functions/0x49b690.c */
void f49b690(void) {
    M32(0x0221d39c) = lib_4d2b3f(0x10000);
    M32(0x0221d3a0) = M32(0x0221d39c) + 0x10;
    M32(0x0221d3a4) = 0x10;
}

/* 0x49b6c0  Ghidra FUN_0049b6c0  reference: functions/0x49b6c0.c */
void f49b6c0(void) {
    if (M32(0x0221d39c) != 0) {
        lib_4d2b68(M32(0x0221d39c));
        M32(0x0221d3a0) = 0;
        M32(0x0221d39c) = 0;
    }
    M32(0x0221d3a4) = 0;
    if (M32(0x0221d37c) != 0) {
        lib_4d2b68(M32(0x0221d37c));
        M32(0x0221d37c) = 0;
    }
}

/* 0x49b710  Ghidra FUN_0049b710  reference: functions/0x49b710.c
   Links all 0x40 (= 0x0221cb62-0x2219c82 over 12) entries into the free list; 0x221d398 = head 0. */
void f49b710(void) {
    int16_t s = 0;
    uint32_t p = 0x02219c82;
    do {
        S16(p - 2) = (int16_t)(s - 1);
        S16(p) = (int16_t)(s + 1);
        p += 12;
        s++;
    } while (p < 0x0221cb62u);
    M16(0x0221d398) = 0;
    M16(0x0221cb56) = 0xffff;
    M16(0x0052f084) = 0xffff;
    M16(0x0052f086) = 0xffff;
}

/* 0x49b750  Ghidra FUN_0049b750  reference: functions/0x49b750.c
   Pops the free head. Returns its index, or -1 when the free list is empty. */
int32_t f49b750(void) {
    int16_t head = S16(0x0221d398);
    if (head != -1) {
        int16_t nxt = S16(ENT(head, 2));
        M16(0x0221d398) = (uint16_t)nxt;
        if (nxt != -1) {
            S16(ENT(nxt, 0)) = -1;
        }
        return head;
    }
    return head;
}

/* 0x49b790  Ghidra FUN_0049b790  reference: functions/0x49b790.c
   Appends entry idx to the tail of the active list (head 0x52f084, tail 0x52f086, 16-bit). */
void f49b790(int32_t param_1) {
    int16_t s = (int16_t)param_1;
    int16_t tail = S16(0x0052f086);
    int bflag = (S16(0x0052f084) == -1);
    if (tail != -1) {
        S16(ENT(tail, 2)) = s;
    }
    S16(ENT(param_1, 0)) = tail;
    S16(0x0052f086) = s;
    S16(ENT(param_1, 2)) = -1;
    if (bflag) {
        S16(0x0052f084) = s;
    }
}

/* 0x49b7e0  Ghidra FUN_0049b7e0  reference: functions/0x49b7e0.c
   Moves the entries at the head of the active list whose stamp is older than 0x40 ticks to the free list. */
void f49b7e0(void) {
    int32_t lim = S32(0x02378c54) - 0x40;
    if (lim >= 0 && S16(0x0052f084) != -1) {
        int16_t h = S16(0x0052f084);
        do {
            int32_t i = h;
            if (lim <= S32(ENT(i, 4))) break;
            int16_t nxt = S16(ENT(i, 2));
            S16(0x0052f084) = nxt;
            if (nxt == -1) {
                S16(0x0052f084) = -1;
                S16(0x0052f086) = -1;
            } else {
                S16(ENT(nxt, 0)) = -1;
            }
            if (S16(0x0221d398) != -1) {
                S16(ENT(S16(0x0221d398), 0)) = (int16_t)i;
            }
            S16(ENT(i, 2)) = S16(0x0221d398);
            h = S16(0x0052f084);
            S16(ENT(i, 0)) = -1;
            S16(0x0221d398) = (int16_t)i;
        } while (h != -1);
    }
}

/* 0x49b880  Ghidra FUN_0049b880  reference: functions/0x49b880.c
   Takes a free entry, stamps it with the current tick and four bytes, and appends it to the active list. */
void f49b880(uint8_t param_1, uint8_t param_2, uint8_t param_3, uint8_t param_4) {
    int32_t idx = f49b750();
    if (idx != -1) {
        S32(ENT(idx, 4)) = S32(0x02378c54);
        M8(ENT(idx, 8)) = param_1;
        M8(ENT(idx, 9)) = param_2;
        M8(ENT(idx, 10)) = param_3;
        M8(ENT(idx, 11)) = param_4;
        f49b790(idx);
    }
}

/* 0x49b8d0  Ghidra FUN_0049b8d0  reference: functions/0x49b8d0.c
   Records one event of player param_1 (kind param_2) into the send buffer, after the per-player counters
   (0x237f48e..0x237f497 and 0x237f4a7 for kind 0x35) allow it. The record is 0x18 bytes, sent as 0x24. */
void f49b8d0(uint32_t param_1, int32_t param_2, int32_t param_3, int32_t param_4, uint16_t param_5) {
    uint32_t pl = param_1;
    uint32_t base = param_1 * 0x160c;
    uint32_t rec;
    if (param_2 > 0x21) {
        if (param_2 == 0x35) {
            if (M8(0x0237f4a7 + base) == 1) return;
            M8(0x0237f4a7 + base) = 1;
        } else {
            if (M8(0x0237f497 + base) <= (uint32_t)(M8(0x0237f495 + base) + M8(0x0237f496 + base))) return;
            M8(0x0237f496 + base) += 1;
        }
    } else {
        if (M8(0x02399978 + (uint32_t)(int32_t)S8(0x02378c77) * 0x144) <=
            (uint32_t)(M8(0x0237f48e + base) + M8(0x0237f48f + base))) return;
        if (param_2 < 0x1e) {
            if (param_2 == 0x11) {
                M8(0x0237f496 + base) += 1;
            } else if (param_2 != 0x10) {
                M8(0x0237f48f + base) += 1;
            }
        }
    }
    /* LAB_0049b97e */
    if (!rec_open(0x18, &rec)) return;
    M8(rec + 7) = 0xff;
    M8(rec + 6) = (uint8_t)pl | 8;
    M32(rec) = M32(0x02378c54);
    if (M8(0x02378ca0) != 0 && M8(0x0237f498 + base) == 0) {
        M32(0x0237f428 + base) -= (int32_t)S16(0x00534f88 + param_2 * 2);
    }
    int32_t cnt = S8(0x00536480 + param_2);
    int32_t left = cnt;
    if (param_2 < 0x22) {
        M8(rec + 4) = 0;
        if (cnt > 0) {
            uint32_t p = 0x02380404 + param_4 + base + param_3 * 0x18;
            do {
                int32_t k = 0;
                do {
                    uint8_t bv = M8(p + k);
                    if (bv < 0xfe && bv > 0xc) f4136c0((int32_t)pl, (int32_t)bv - 0xd);
                    M8(p + k - 0x300) = 0xfe;
                    k++;
                } while (k < cnt);
                p += 0x18;
                left--;
            } while (left != 0);
        }
    } else {
        M8(rec + 4) = 1;
        if (param_2 != 0x34 && param_2 != 0x35 && cnt > 0) {
            uint32_t p = 0x02380404 + param_4 + base + param_3 * 0x18;
            do {
                int32_t k = 0;
                do {
                    uint8_t bv = M8(p + k);
                    if (bv < 0xfe && bv > 0xc) f4136c0((int32_t)pl, (int32_t)bv - 0xd);
                    M8(p + k) = 0xfe;
                    k++;
                } while (k < cnt);
                p += 0x18;
                left--;
            } while (left != 0);
        }
    }
    M16(rec + 10) = (uint16_t)param_3;
    M16(rec + 8) = (uint16_t)param_2;
    M16(rec + 12) = (uint16_t)param_4;
    M16(rec + 14) = param_5;
    M16(rec + 16) = (uint16_t)pl;
    M16(rec + 18) = (uint16_t)(S16(0x00535090 + param_2 * 2) << 4);
    if (M32(0x02378c7c) == 2) {
        f49b580(0, M32(0x0221d37c), 0x24);
    }
}

/* 0x49bba0  Ghidra FUN_0049bba0  reference: functions/0x49bba0.c
   Writes a kind-3 record for slot param_2 of player param_1 (once; bit 0x40 of the slot's flag blocks it). */
void f49bba0(int32_t param_1, int32_t param_2, uint16_t param_3) {
    uint32_t iv = (uint32_t)(param_1 * 0x160c + param_2 * 12);
    if ((M8(0x0237f4f1 + iv) & 0x40) == 0) {
        uint32_t rec;
        if (!rec_open(0x14, &rec)) return;
        M8(0x0237f4f1 + iv) |= 0xc0;
        uint16_t u = M16(0x0237f4ee + iv);
        M8(rec + 7) = (uint8_t)param_2;
        M8(rec + 6) = (uint8_t)param_1 | 8;
        M8(rec + 4) = 3;
        M32(rec) = M32(0x02378c54);
        M16(rec + 8) = (uint16_t)(u >> 10);
        M16(rec + 10) = (uint16_t)param_1;
        M16(rec + 12) = (uint16_t)param_2;
        M16(rec + 14) = param_3;
        M16(rec + 16) = 0;
        if (M32(0x02378c7c) == 2) {
            f49b580(0, M32(0x0221d37c), 0x20);
        }
    }
}

/* 0x49bca0  Ghidra FUN_0049bca0  reference: functions/0x49bca0.c
   Copies the name of slot param_1 (0x2219b58+0x48k, a CString) and the two texts at 0x535e2c and 0x536230 into
   new strings, then sends or stores them. The "" fallback of the original is a constant of the EXE that is not
   located here: a null pointer is passed instead (open). */
void f49bca0(int32_t param_1) {
    uint32_t local_c = 0;
    uint32_t local_8 = 0;
    uint32_t pc;
    uint32_t n;
    uint32_t i;
    int8_t cVar3 = S8(0x02219b98 + param_1 * 0x48);
    uint32_t pcVar4 = 0x02219b58 + (uint32_t)param_1 * 0x48;
    f47e6c0(0);
    n = 0xffffffffu;
    pc = pcVar4;
    {
        int8_t c;
        do {
            if (n == 0) break;
            n--;
            c = S8(pc);
            pc++;
        } while (c != 0);
    }
    n = ~n - 1;
    if (f47e4c0(n, 1) != 0) {
        uint32_t src = pcVar4, dst = local_c;
        for (i = n >> 2; i != 0; i--) { M32(dst) = M32(src); src += 4; dst += 4; }
        for (i = n & 3; i != 0; i--) { M8(dst) = M8(src); src++; dst++; }
        M8(local_c + n) = 0;
        local_8 = n;
    }
    f49ac70(param_1);
    uint32_t text2 = M32(0x00536230);
    uint32_t text1 = M32(0x00535e2c);
    if (M8(0x00534e84) == 0) {
        n = 0xffffffffu;
        pc = M32(0x00536230);
        {
            int8_t c;
            do {
                if (n == 0) break;
                n--;
                c = S8(pc);
                pc++;
            } while (c != 0);
        }
        n = ~n - 1;
        if ((uint32_t)(-local_8 - 1) <= n) {
            f4cbb10();
        }
        if (n != 0) {
            if (f47e4c0(local_8 + n, 0) != 0) {
                uint32_t src = text2, dst = local_c + local_8;
                for (i = n >> 2; i != 0; i--) { M32(dst) = M32(src); src += 4; dst += 4; }
                for (i = n & 3; i != 0; i--) { M8(dst) = M8(src); src++; dst++; }
                M8(local_c + local_8 + n) = 0;
            }
        }
        f47d630(param_1, local_c);
        f49bfe0((uint8_t)cVar3);
        f49e8c0();
    } else {
        M8(0x0239992c + (uint32_t)(int32_t)S8(0x02378c77) * 0x144 + param_1) = 0xff;
        f473140(text1, pcVar4);
        text1 = M32(0x00535e2c);
        if (M32(0x02191e8c) == 1) {
            uint32_t V = M32(0x0052dcb4);
            uint32_t Ptr = M32(V + param_1 * 4 + 0x100);
            uint32_t Q = M32(Ptr + 0x24);
            uint32_t iVar1 = M32(Q + 4);
            n = 0xffffffffu;
            pc = M32(0x00535e2c);
            {
                int8_t c;
                do {
                    if (n == 0) break;
                    n--;
                    c = S8(pc);
                    pc++;
                } while (c != 0);
            }
            n = ~n - 1;
            if (f47e4c0(n, 1) != 0) {
                uint32_t src = text1, dst = M32(iVar1 + 4);
                for (i = n >> 2; i != 0; i--) { M32(dst) = M32(src); src += 4; dst += 4; }
                for (i = n & 3; i != 0; i--) { M8(dst) = M8(src); src++; dst++; }
                M32(iVar1 + 8) = n;
                M8(n + M32(iVar1 + 4)) = 0;
            }
            uint32_t text3 = M32(0x00535ee8);
            Ptr = M32(V + param_1 * 4 + 0x100);
            Q = M32(Ptr + 0x24);
            iVar1 = M32(Q + 4);
            n = 0xffffffffu;
            pc = M32(0x00535ee8);
            {
                int8_t c;
                do {
                    if (n == 0) break;
                    n--;
                    c = S8(pc);
                    pc++;
                } while (c != 0);
            }
            n = ~n - 1;
            if (f47e4c0(n, 1) != 0) {
                uint32_t src = text3, dst = M32(iVar1 + 0x14);
                for (i = n >> 2; i != 0; i--) { M32(dst) = M32(src); src += 4; dst += 4; }
                for (i = n & 3; i != 0; i--) { M8(dst) = M8(src); src++; dst++; }
                M32(iVar1 + 0x18) = n;
                M8(n + M32(iVar1 + 0x14)) = 0;
            }
            M32(Ptr + 0x20) = 0;
            M32(Q + 0x10) = 0xc;
            M32(Q + 0x14) = 0;
            M32(Q + 0x1c) = (uint32_t)((int32_t)(M32(0x0052c540 + M32(0x02191e74) * 4) - 4) / 0xf);
            M8(Ptr) = 1;
            M32(Ptr + 0x1c) = M32(0x0052c540 + M32(0x02191e74) * 4);
            M32(Ptr + 8) = 2;
            M32(M32(V + param_1 * 4 + 0xf0) + 8) = 0;
            M32(M32(V + param_1 * 4 + 0x110) + 8) = 0;
            M32(M32(V + param_1 * 4 + 0x120) + 8) = 0;
            M32(M32(V + param_1 * 4 + 0x134) + 8) = 0;
        }
        M8(M32(0x0052dcb4) + 1) = 1;
    }
    if (local_c != 0) {
        int8_t c3 = S8(local_c - 1);
        if (c3 != 0 && c3 != -1) {
            M8(local_c - 1) = (uint8_t)(c3 - 1);
            return;
        }
        lib_4d2b68(local_c - 1);
    }
    (void)text2;
}

/* 0x49bfe0  Ghidra FUN_0049bfe0  reference: functions/0x49bfe0.c
   Writes a kind-7 record with the byte param_1 (a 12-byte record, sent as 0x18). */
void f49bfe0(uint8_t param_1) {
    uint32_t rec;
    if (!rec_open(0x0c, &rec)) return;
    uint8_t bv = M8(0x0221d384);
    M8(rec + 7) = 0;
    M8(rec + 4) = 7;
    M8(rec + 6) = bv | 0x20;
    M8(rec + 5) = 6;
    M32(rec) = M32(0x02378c54);
    M8(rec + 8) = param_1;
    if (M32(0x02378c7c) == 2) {
        f49b580(0, M32(0x0221d37c), 0x18);
    }
}

/* 0x49c080  Ghidra FUN_0049c080  reference: functions/0x49c080.c */
void f49c080(int32_t param_1, int32_t param_2, int8_t param_3) {
    uint32_t rec;
    if (!rec_open(0x10, &rec)) return;
    M8(rec + 4) = 2;
    M8(rec + 6) = (uint8_t)param_1 | 0x28;
    int8_t cVar2 = (int8_t)param_2;
    M8(rec + 7) = (uint8_t)cVar2;
    M32(rec) = M32(0x02378c54);
    M8(rec + 12) = (uint8_t)(param_3 - cVar2);
    M8(rec + 8) = (uint8_t)cVar2;
    M8(rec + 10) = (uint8_t)param_1;
    if (param_2 == 0) {
        uint8_t u = M8(0x0237f48c + (uint32_t)param_1 * 0x160c);
        M8(rec + 9) = 5;
        M8(rec + 11) = u;
        f4074b0(param_1, 0xc, 0xd);
    } else {
        uint8_t u = (param_2 < 0x22) ? M8(0x0237f48c + (uint32_t)param_1 * 0x160c)
                                     : M8(0x0237f493 + (uint32_t)param_1 * 0x160c);
        M8(rec + 11) = u;
        M8(rec + 9) = (uint8_t)cVar2;
    }
    if (M32(0x02378c7c) == 2) {
        f49b580(0, M32(0x0221d37c), 0x1c);
    }
}

/* 0x49c1a0  Ghidra FUN_0049c1a0  reference: functions/0x49c1a0.c */
void f49c1a0(int32_t param_1, int32_t param_2) {
    uint32_t rec;
    if (!rec_open(0x0c, &rec)) return;
    M8(rec + 4) = 9;
    M8(rec + 6) = (uint8_t)param_1 | 0x30;
    M8(rec + 7) = (uint8_t)param_2;
    M32(rec) = M32(0x02378c54);
    M8(rec + 8) = (uint8_t)param_2;
    M8(rec + 9) = (uint8_t)param_1;
    if (M8(0x0237f498 + (uint32_t)param_1 * 0x160c) == 0) {
        M32(0x0237f428 + (uint32_t)param_1 * 0x160c) -= (int32_t)S16(0x00534f88 + param_2 * 2);
    }
    if (M32(0x02378c7c) == 2) {
        f49b580(0, M32(0x0221d37c), 0x18);
    }
}

/* 0x49c270  Ghidra FUN_0049c270  reference: functions/0x49c270.c */
void f49c270(uint8_t param_1, uint8_t param_2) {
    uint32_t rec;
    if (!rec_open(0x10, &rec)) return;
    M8(rec + 4) = 0xb;
    M8(rec + 6) = param_1 | 0x30;
    M32(rec) = M32(0x02378c54);
    M8(rec + 13) = param_1;
    M8(rec + 12) = param_2;
    if (M32(0x02378c7c) == 2) {
        f49b580(0, M32(0x0221d37c), 0x1c);
    }
}

/* 0x49c310  Ghidra FUN_0049c310  reference: functions/0x49c310.c */
void f49c310(uint8_t param_1, uint8_t param_2, uint16_t param_3) {
    uint32_t rec;
    if (!rec_open(0x0c, &rec)) return;
    M8(rec + 4) = 0xc;
    M8(rec + 6) = param_1 | 0x20;
    M32(rec) = M32(0x02378c54);
    M8(rec + 10) = param_1;
    M8(rec + 11) = param_2;
    M16(rec + 8) = param_3;
    if (M32(0x02378c7c) == 2) {
        f49b580(0, M32(0x0221d37c), 0x18);
    }
}

/* 0x49c3c0  Ghidra FUN_0049c3c0  reference: functions/0x49c3c0.c
   Writes a kind-10 record for slot param_2 of player param_1 with the screen position of its cell.
   Kinds 0x34 and 0x35 are written without the position part. */
void f49c3c0(int32_t param_1, int32_t param_2) {
    uint32_t rec;
    if (!rec_open(0x1c, &rec)) return;
    uint32_t iv = (uint32_t)(param_1 * 0x160c + param_2 * 0x24);
    uint16_t w = M16(0x0237ff02 + iv);
    M32(rec) = M32(0x02378c54);
    uint32_t kind = w >> 10;
    M8(rec + 6) = (uint8_t)param_1;
    M8(rec + 7) = (uint8_t)param_2;
    M8(rec + 4) = 10;
    M8(rec + 5) = 0;
    if (kind == 0x34 || kind == 0x35) {
        if (M32(0x02378c7c) == 2) {
            f49b580(0, M32(0x0221d37c), 0x28);
        }
        return;
    }
    uint8_t bv = M8(0x0237ff0c + iv);
    int32_t pl8 = (int8_t)param_1;
    int16_t sVar5 = (int16_t)f41efb0(pl8, param_2, 0x004fe288);
    uint16_t uVar6 = (uint16_t)f41efb0(pl8, param_2, 0x004fe284);
    int16_t sVar7 = (int16_t)f41efb0(pl8, param_2, 0x004fe280);
    uint32_t uVar11 = ((uint32_t)M8(0x0237f486 + (uint32_t)param_1 * 0x160c) * 0x400
                       - (uint32_t)((int32_t)((M16(0x0237ff0e + iv) & 0x3ff) * 0x5b) >> 4)) & 0xfff;
    int32_t p2b = (int32_t)(((M16(0x0237ff0e + iv) >> 10) + 5) * 0xb);
    int16_t sVar4 = S16(0x00534f3a + ((int32_t)kind - 0x22) * 4);
    int16_t newX = (int16_t)(sVar5 + (int16_t)((int32_t)S16(M32(0x02385498) + uVar11 * 2) * (int32_t)sVar4 >> 12));
    int16_t sVar5b = S16(M32(0x02385498) + ((uVar11 + 0x400) & 0xfff) * 2);
    M16(rec + 10) = (uint16_t)newX;
    M16(rec + 8) = (uint16_t)((int32_t)kind - 0x22);
    M16(rec + 12) = uVar6;
    M16(rec + 14) = (uint16_t)(sVar7 + (int16_t)((int32_t)sVar5b * (int32_t)sVar4 >> 12));
    M16(rec + 16) = bv;
    M16(rec + 18) = (uint16_t)uVar11;
    M16(rec + 20) = (uint16_t)p2b;
    if (M32(0x02378c7c) == 2) {
        f49b580(0, M32(0x0221d37c), 0x28);
    }
}

/* 0x49c5e0  Ghidra FUN_0049c5e0  reference: functions/0x49c5e0.c */
void f49c5e0(int32_t param_1, int32_t param_2, int32_t param_3) {
    uint32_t rec;
    if (!rec_open(0x10, &rec)) return;
    M8(rec + 4) = 4;
    M8(rec + 6) = (uint8_t)param_1 | 0x48;
    M8(rec + 7) = (uint8_t)param_3;
    M32(rec) = M32(0x02378c54);
    M16(rec + 8) = (uint16_t)param_2;
    M16(rec + 10) = (uint16_t)param_1;
    M16(rec + 12) = (uint16_t)param_3;
    if (param_2 < 0x22) {
        M8(0x0237f4f3 + (uint32_t)param_1 * 0x160c + (uint32_t)param_3 * 0xc) = 1;
    } else {
        M8(0x0237ff1d + (uint32_t)param_1 * 0x160c + (uint32_t)param_3 * 0x24) = 1;
    }
    if (M32(0x02378c7c) == 2) {
        f49b580(0, M32(0x0221d37c), 0x1c);
    }
}

/* 0x49c6d0  Ghidra FUN_0049c6d0  reference: functions/0x49c6d0.c
   Writes a 0x24-byte record with 24 random bytes from f411ef0 and updates the player's counter 0x237f428. */
void f49c6d0(int32_t param_1, uint8_t param_2, int32_t param_3, int32_t param_4) {
    uint32_t rec;
    if (!rec_open(0x24, &rec)) return;
    M8(rec + 7) = (uint8_t)param_3;
    M8(rec + 6) = (uint8_t)param_1;
    M8(rec + 4) = 10;
    M8(rec + 5) = 1;
    M32(rec) = M32(0x02378c54);
    M8(rec + 9) = (uint8_t)param_4;
    M16(rec + 10) = (uint16_t)f411ef0();
    for (int32_t i = 0; i < 0x18; i++) {
        M8(rec + 0xc + i) = (uint8_t)f411ef0();
    }
    M8(rec + 8) = param_2;
    uint32_t base = (uint32_t)(param_1 * 0x160c);
    M16(0x0237f4a2 + base) = 0;
    M8(0x0237f4b2 + base) = (uint8_t)param_3;
    if (M8(0x0237f498 + base) == 0) {
        M32(0x0237f428 + base) -= (int32_t)S16(0x00534f88 + param_3 * 2) * param_4;
    }
    if (M32(0x02378c7c) == 2) {
        f49b580(0, M32(0x0221d37c), 0x30);
    }
}

/* 0x49c7e0  Ghidra FUN_0049c7e0  reference: functions/0x49c7e0.c */
void f49c7e0(uint8_t param_1, uint8_t param_2, uint16_t param_3) {
    uint32_t rec;
    if (!rec_open(0x0c, &rec)) return;
    M8(rec + 4) = 5;
    M8(rec + 6) = param_1 | 0x40;
    M8(rec + 7) = param_2;
    M32(rec) = M32(0x02378c54);
    M16(rec + 8) = param_3;
    if (M32(0x02378c7c) == 2) {
        f49b580(0, M32(0x0221d37c), 0x18);
    }
}

/* 0x49c890  Ghidra FUN_0049c890  reference: functions/0x49c890.c
   Copies the four player bytes of each slot into the record at 0x221d37c (four slots). */
void f49c890(void) {
    uint32_t r = M32(0x0221d37c);
    M8(r + 8) = 1;
    f49d9f0();
    uint32_t pc2 = r + 0x1158;
    uint32_t pc3 = 0x02219b97;
    int32_t k;
    for (k = 0; k < 4; k++) {
        M8(pc2 - 8) = M8(pc3 - 3);
        if (S8(pc3) == -1) {
            M8(pc2) = 0xff;
            M8(pc2 - 4) = 0xff;
        } else {
            M8(pc2) = M8(pc3 + 1);
            M8(pc2 - 4) = M8(pc3 + 2);
        }
        pc3 += 0x48;
        pc2 += 1;
    }
    f477f30();
}

/* 0x49c8f0  Ghidra FUN_0049c8f0  reference: functions/0x49c8f0.c
   Builds the status record of the game (16-bit values per player) and sends it to each active player. */
void f49c8f0(void) {
    uint32_t r = M32(0x0221d37c);
    M8(r + 8) = 8;
    if (S32(0x00534e80) > 0) {
        int32_t iVar5 = 0;
        int32_t iVar6 = 0;
        uint32_t puVar3 = r + 0xc;
        uint32_t puVar7 = 0x0237f4b0;
        int32_t n = S32(0x00534e80);
        do {
            uint32_t iVar4 = (uint32_t)M8(0x02378c81) + (uint32_t)iVar5;
            int32_t iVar2 = iVar6 + 1;
            iVar5 += 0xb06;
            M16(puVar3) = M16(0x023807c2 + iVar4 * 2);
            M8(iVar6 + 0x14 + r) = M8(puVar7);
            iVar6 = iVar2;
            puVar3 += 2;
            puVar7 += 0x160c;
        } while (iVar6 < n);
    }
    int32_t p = 1;
    uint32_t pc = 0x02219bdc;
    do {
        if (S8(pc) != -1 && p != S32(0x0221d384)) {
            f49b580(p, r, 0x18);
        }
        pc += 0x48;
        p++;
    } while (pc < 0x02219cb4);
}

/* 0x49c980  Ghidra FUN_0049c980  reference: functions/0x49c980.c */
void f49c980(void) {
    uint32_t r = M32(0x0221d37c);
    M8(r + 8) = 9;
    M8(r + 0xb) = M8(0x02378c6c);
    M16(r + 0xc) = M16(0x023807c2 + ((uint32_t)M8(0x02378c81) + (uint32_t)M8(0x02378c6c) * 0xb06) * 2);
    M8(r + 0xe) = M8(0x0237f4b0 + (uint32_t)M8(0x02378c6c) * 0x160c);
    f49b580(0, r, 0x10);
}

/* 0x49c9f0  Ghidra FUN_0049c9f0  reference: functions/0x49c9f0.c
   Copies the 0x144-byte status block and 0x1000 bytes of table 0x2398720 into the record, stamps the time
   and sends the record to each active player (0x1160 bytes). */
void f49c9f0(void) {
    uint32_t r = M32(0x0221d37c);
    uint32_t src = 0x02399880, dst = r + 0xc;
    int32_t i;
    for (i = 0x51; i != 0; i--) { M32(dst) = M32(src); src += 4; dst += 4; }
    src = 0x02398720; dst = r + 0x150;
    for (i = 0x400; i != 0; i--) { M32(dst) = M32(src); src += 4; dst += 4; }
    uint32_t t = lib_timeGetTime();
    M32(0x0221d390) = t & 0xffff;
    int32_t p = 1;
    M32(r + 0x115c) = M32(0x0221d390);
    uint32_t bVar4 = 2;
    uint32_t pc = 0x02219bdc;
    M8(0x02399880 + (uint32_t)(int32_t)S8(0x02378c77) * 0x144 + 1) = M8(0x00536544 + M32(0x02398514)) & 3;
    do {
        if (S8(pc) != -1 && p != S32(0x0221d384)) {
            M8(r + 0xd) = (uint8_t)((M8(0x00536544 + M32(0x02398514)) >> (bVar4 & 0x1f)) & 3);
            f49b580(p, r, 0x1160);
        }
        pc += 0x48;
        p++;
        bVar4 += 2;
    } while (pc < 0x02219cb4);
}

/* 0x49cab0  Ghidra FUN_0049cab0  reference: functions/0x49cab0.c
   Waits up to the flag 0x221d3ac is set, polling every 200 ms. */
void f49cab0(void) {
    do {
        lib_Sleep(200);
        f49a300();
        if (M32(0x0221d3ac) != 0) return;
    } while (M32(0x0221d38c) == 0);
}

/* 0x49cae0  Ghidra FUN_0049cae0  reference: functions/0x49cae0.c
   Clears the 0x12-dword entries of 0x2219b90, waits until no other player is still in state 4, then sets 5 in
   each entry and sends a state-3 record to each active player. */
void f49cae0(void) {
    uint32_t p2;
    for (p2 = 0x02219b90; p2 < 0x02219cb0; p2 += 0x48) {
        M32(p2) = 0;
    }
    int bflag;
    do {
        lib_Sleep(10);
        f49a300();
        bflag = 1;
        int32_t iVar4 = 1;
        uint32_t piVar3 = 0x02219bd0;
        do {
            if (S8(piVar3 + 12) != -1 && iVar4 != S32(0x0221d384) && S32(piVar3) != 4) {
                bflag = 0;
            }
            piVar3 += 0x48;
            iVar4++;
        } while (piVar3 < 0x02219ca8);
    } while (!bflag);
    uint32_t pz;
    for (pz = 0x02219b88; pz < 0x02219ca8; pz += 0x48) {
        M32(pz) = 5;
    }
    uint32_t r = M32(0x0221d37c);
    int32_t iVar5 = 1;
    uint32_t pc = 0x02219bdc;
    M8(r + 8) = 3;
    do {
        if (S8(pc) != -1 && iVar5 != S32(0x0221d384)) {
            f49b580(iVar5, r, 0xc);
        }
        pc += 0x48;
        iVar5++;
    } while (pc < 0x02219cb4);
}

/* 0x49cb90  Ghidra FUN_0049cb90  reference: functions/0x49cb90.c
   Sends a state-4 record (f49d5b0) and waits until the flag 0x221d3b0 is set. */
void f49cb90(void) {
    f49d5b0(4);
    M32(0x0221d3b0) = 0;
    do {
        lib_Sleep(5);
        f49a300();
        if (M32(0x0221d3b0) != 0) return;
    } while (M32(0x0221d38c) == 0);
}

/* 0x49cbd0  Ghidra FUN_0049cbd0  reference: functions/0x49cbd0.c
   Walks the block at param_1 (end offset at +4, time at +0xc, records from +0x10). A record kind (byte at +4)
   is checked against the active list first: a match with bit 0x40 clear sets bVar7 and the record is skipped.
   Each kind writes one 0x40-byte record of the event pool 0x23a4300 (key at +0 = time, serial 0x2378c68 at
   +0x08), using a slot from f407660 and returning it with f407680. Original bug (kept): kind 10 with a byte at +5
   of 2 or more, and every kind above 12, does not advance the offset, so the walk never ends. */
static void pool_row_mark(int32_t player, uint32_t row, int32_t count, int32_t rows, int with_offset) {
    /* Marks rows x count bytes with 0xfe; a byte above 0xc and below 0xfe is reported to f4136c0 first. */
    int32_t r;
    for (r = 0; r < rows; r++) {
        int32_t k;
        for (k = 0; k < count; k++) {
            uint32_t a = row + (uint32_t)k;
            uint8_t bv = M8(a);
            if (bv < 0xfe && bv > 0xc) f4136c0(player, (int32_t)bv - 0xd);
            if (with_offset) M8(a - 0x300) = 0xfe; else M8(a) = 0xfe;
        }
        row += 0x18;
    }
}

uint32_t f49cbd0(int32_t param_1) {
    uint32_t blk = (uint32_t)param_1;
    uint32_t end = M32(blk + 4);
    int32_t t = S32(blk + 0xc);
    int32_t off = 0x10;
    uint32_t ret = end;
    if ((int32_t)end > 0x10) {
        do {
            int bVar7 = 0;
            int bVar8 = 0;
            int16_t sVar3 = S16(0x0052f086);
            while (sVar3 != -1 && !bVar8) {
                int32_t i = sVar3;
                if (S32(ENT(i, 4)) < S32(blk + off)) {
                    bVar8 = 1;
                } else {
                    uint8_t bv = M8(blk + 6 + off);
                    bVar8 = 0;
                    if ((M8(ENT(i, 9)) & bv) == M8(ENT(i, 8)) &&
                        (M8(ENT(i, 11)) & M8(blk + 7 + off)) == M8(ENT(i, 10)) &&
                        (bv & 0x40) == 0) {
                        bVar7 = 1;
                        bVar8 = 1;
                    }
                }
                sVar3 = S16(ENT(i, 0));
            }
            uint32_t kind = M8(blk + 4 + off);
            switch (kind) {
            case 0:
            case 1: {
                if (!bVar7) {
                    uint32_t ps = blk + 8 + off;
                    int16_t sK = S16(ps);
                    int32_t idx = f407660();
                    int32_t e = idx * 0x40;
                    int special = (sK == 0x26 || sK == 0x2d || sK == 0x31 || sK == 0x32 ||
                                   sK == 0x22 || sK == 0x23 || sK == 0x25 || sK == 0x24);
                    M32(0x023a4308 + e) = M32(0x02378c68);
                    M32(0x02378c68) += 1;
                    M8(0x023a430e + e) = M8(blk + 6 + off);
                    M8(0x023a430f + e) = 0xff;
                    M8(0x023a430c + e) = special ? 0 : M8(blk + 4 + off);
                    M32(0x023a4314 + e) = M32(ps);
                    M32(0x023a4318 + e) = M32(ps + 4);
                    M32(0x023a431c + e) = M32(ps + 8);
                    M32(0x023a4320 + e) = M32(ps + 12);
                    if (special) {
                        M16(0x023a4314 + e) = (sK == 0x26 || sK == 0x2d || sK == 0x31 || sK == 0x32) ? 0x20 : 0x1f;
                        S32(0x023a4300 + e) = t;
                        S32(0x023a4304 + e) = S16(ps + 10) + t;
                        f407680(idx);
                    } else {
                        S32(0x023a4300 + e) = t;
                        S32(0x023a4304 + e) = S16(ps + 10) + t;
                        f407680(idx);
                        sK = S16(ps);
                        int32_t n = (int32_t)S8(0x00536480 + sK);
                        int32_t player = S16(ps + 8);
                        uint32_t row = 0x02380404 + (uint32_t)(player * 0x160c) + (uint32_t)(int32_t)S16(ps + 4) +
                                       (uint32_t)((int32_t)S16(ps + 2) * 0x18);
                        if (sK < 0x22) {
                            if (n > 0) {
                                uint32_t base = 0x02380404 + (uint32_t)(player * 0x160c);
                                (void)base;
                                pool_row_mark(player, row, n, n, 1);
                            }
                        } else if (sK != 0x34 && sK != 0x35 && n > 0) {
                            pool_row_mark(player, row, n, n, 0);
                        }
                    }
                }
                off += 0x18;
                break;
            }
            case 2:
                if (!bVar7) {
                    int32_t idx = f407660();
                    int32_t e = idx * 0x40;
                    M32(0x023a4308 + e) = M32(0x02378c68);
                    M32(0x02378c68) += 1;
                    M8(0x023a430e + e) = M8(blk + 6 + off);
                    M8(0x023a430f + e) = M8(blk + 7 + off);
                    M8(0x023a430c + e) = M8(blk + 4 + off);
                    M32(0x023a4314 + e) = M32(blk + 8 + off);
                    M32(0x023a4318 + e) = M32(blk + 0xc + off);
                    S32(0x023a4300 + e) = t;
                    S32(0x023a4304 + e) = t + 0x10;
                    f407680(idx);
                }
                off += 0x10;
                break;
            case 3:
                if (!bVar7) {
                    uint32_t p = blk + 8 + off;
                    int32_t idx = f407660();
                    int32_t e = idx * 0x40;
                    M32(0x023a4308 + e) = M32(0x02378c68);
                    M32(0x02378c68) += 1;
                    M8(0x023a430e + e) = M8(blk + 6 + off);
                    M8(0x023a430f + e) = M8(blk + 7 + off);
                    M8(0x023a430c + e) = M8(blk + 4 + off);
                    M32(0x023a4314 + e) = M32(p);
                    M32(0x023a4318 + e) = M32(p + 4);
                    uint32_t uVar6 = M32(p + 8);
                    S32(0x023a4300 + e) = t;
                    M32(0x023a431c + e) = uVar6;
                    int32_t iVar14 = S16(blk + 0xe + off);
                    if (S16(blk + 8 + off) == 0x1d) {
                        S32(0x023a4304 + e) = t + iVar14 * 8;
                    } else {
                        S32(0x023a4304 + e) = iVar14 * 0x10 + t;
                    }
                    f407680(idx);
                    uint32_t uVar11 = M8(blk + 6 + off) & 3;
                    uint32_t iVar9 = (uint32_t)M8(blk + 7 + off) * 0xc;
                    M8(0x0237f4f1 + uVar11 * 0x160c + iVar9) |= 0xc0;
                    ret = 0x0237f4f0 + uVar11 * 0x160c + iVar9;
                }
                off += 0x14;
                break;
            case 4:
            case 11:
                if (!bVar7) {
                    int32_t idx = f407660();
                    int32_t e = idx * 0x40;
                    M32(0x023a4308 + e) = M32(0x02378c68);
                    M32(0x02378c68) += 1;
                    M8(0x023a430e + e) = M8(blk + 6 + off);
                    M8(0x023a430f + e) = M8(blk + 7 + off);
                    M8(0x023a430c + e) = M8(blk + 4 + off);
                    M32(0x023a4314 + e) = M32(blk + 8 + off);
                    M32(0x023a4318 + e) = M32(blk + 0xc + off);
                    S32(0x023a4300 + e) = t;
                    S32(0x023a4304 + e) = t;
                    ret = f407680(idx);
                }
                off += 0x10;
                break;
            case 5:
            case 12:
            case 7:
                if (!bVar7) {
                    int32_t idx = f407660();
                    int32_t e = idx * 0x40;
                    M32(0x023a4308 + e) = M32(0x02378c68);
                    M32(0x02378c68) += 1;
                    M8(0x023a430e + e) = M8(blk + 6 + off);
                    M8(0x023a430f + e) = M8(blk + 7 + off);
                    M8(0x023a430c + e) = M8(blk + 4 + off);
                    if (kind == 7) M8(0x023a430d + e) = M8(blk + 5 + off);
                    M32(0x023a4314 + e) = M32(blk + 8 + off);
                    S32(0x023a4304 + e) = t;
                    S32(0x023a4300 + e) = t;
                    f407680(idx);
                }
                off += 0xc;
                break;
            case 6:
            case 8:
                off += 0x34;
                break;
            case 9:
                if (!bVar7) {
                    int32_t idx = f407660();
                    int32_t e = idx * 0x40;
                    M32(0x023a4308 + e) = M32(0x02378c68);
                    M32(0x02378c68) += 1;
                    M8(0x023a430e + e) = M8(blk + 6 + off);
                    M8(0x023a430f + e) = M8(blk + 7 + off);
                    M8(0x023a430c + e) = M8(blk + 4 + off);
                    M32(0x023a4314 + e) = M32(blk + 8 + off);
                    S32(0x023a4300 + e) = t;
                    S32(0x023a4304 + e) = (int32_t)S16(0x00535090 + (uint32_t)M8(blk + 7 + off) * 2) * 0x10 + t;
                    f407680(idx);
                }
                off += 0xc;
                break;
            case 10: {
                uint32_t uVar11 = M8(blk + 5 + off);
                if (uVar11 == 0) {
                    ret = 0;
                    if (!bVar7) {
                        S8(0x02399984 + (uint32_t)(int32_t)S8(0x02378c77) * 0x144) = 0;
                        int32_t idx = f407660();
                        int32_t e = idx * 0x40;
                        M32(0x023a4308 + e) = M32(0x02378c68);
                        M32(0x02378c68) += 1;
                        M8(0x023a430e + e) = M8(blk + 6 + off);
                        M8(0x023a430f + e) = M8(blk + 7 + off);
                        M8(0x023a430d + e) = M8(blk + 5 + off);
                        M8(0x023a430c + e) = M8(blk + 4 + off);
                        for (int32_t k = 0; k < 5; k++) {
                            M32(0x023a4314 + e + 4 * k) = M32(blk + 8 + off + 4 * k);
                        }
                        S32(0x023a4300 + e) = t;
                        uint32_t spec = 0x0237ff02 + (uint32_t)M8(0x023a430f + e) * 0x24 +
                                        (uint32_t)M8(0x023a430e + e) * 0x160c;
                        uint32_t sh = M16(spec) >> 10;
                        S32(0x023a4304 + e) = (int32_t)(M8(0x005351b6 + sh) + t + M8(0x00535192 + sh) * 0x10);
                        ret = f407680(idx);
                    }
                    off += 0x1c;
                } else {
                    ret = uVar11 - 1;
                    if (ret == 0) {
                        if (!bVar7) {
                            int32_t idx = f407660();
                            int32_t e = idx * 0x40;
                            M32(0x023a4308 + e) = M32(0x02378c68);
                            M32(0x02378c68) += 1;
                            M8(0x023a430e + e) = M8(blk + 6 + off);
                            M8(0x023a430f + e) = M8(blk + 7 + off);
                            M8(0x023a430d + e) = M8(blk + 5 + off);
                            M8(0x023a430c + e) = M8(blk + 4 + off);
                            for (int32_t k = 0; k < 7; k++) {
                                M32(0x023a4314 + e + 4 * k) = M32(blk + 8 + off + 4 * k);
                            }
                            S32(0x023a4300 + e) = t;
                            S32(0x023a4304 + e) = t + 1;
                            ret = f407680(idx);
                        }
                        off += 0x24;
                    }
                    /* uVar11 >= 2: no case of the original advances the offset (ORIGINAL BUG, kept). */
                }
                break;
            }
            default:
                /* No case in the original for this kind: the offset does not advance (ORIGINAL BUG, kept). */
                break;
            }
        } while (off < (int32_t)end);
    }
    return ret;
}

/* 0x49d420  Ghidra FUN_0049d420  reference: functions/0x49d420.c */
void f49d420(void) {
    f49a300();
    uint32_t r = M32(0x0221d39c);
    if (M32(0x02378c7c) == 1 && M32(0x02378c54) == M32(0x0221d388)) {
        M32(0x0221d388) += M32(0x0052f078);
        int32_t p = 0;
        uint32_t pc = 0x02219b94;
        M8(r + 8) = 4;
        M32(r + 4) = M32(0x0221d3a4);
        M32(r + 0xc) = M32(0x0221d388);
        do {
            if (S8(pc) != -1 && p != S32(0x0221d384)) {
                f49b580(p, r, M32(0x0221d3a4));
            }
            pc += 0x48;
            p++;
        } while (pc < 0x02219cb4);
        f49cbd0((int32_t)r);
        M32(0x0221d3a0) = r + 0x10;
        M32(0x0221d3a4) = 0x10;
    }
}

/* 0x49d4d0  Ghidra FUN_0049d4d0  reference: functions/0x49d4d0.c */
void f49d4d0(void) {
    f49e550();
    f472610(M32(0x0221d37c));
    int32_t p = 1;
    uint32_t pc = 0x02219bdc;
    M8(M32(0x0221d37c) + 8) = 0xb;
    do {
        if (S8(pc) != -1 && p != S32(0x0221d384)) {
            f49b580(p, M32(0x0221d37c), 0xa4);
        }
        pc += 0x48;
        p++;
    } while (pc < 0x02219cb4);
}

/* 0x49d530  Ghidra FUN_0049d530  reference: functions/0x49d530.c */
void f49d530(void) {
    f472c10(M32(0x0221d37c));
    M8(M32(0x0221d37c) + 8) = 10;
    f49b580(0, M32(0x0221d37c), 0x28);
}

/* 0x49d560  Ghidra FUN_0049d560  reference: functions/0x49d560.c */
void f49d560(uint32_t param_1) {
    uint32_t r = M32(0x0221d37c);
    M8(r + 8) = 0xc;
    M32(r + 0xc) = M32(0x02219c78);
    f49b580((int32_t)param_1, r, 0x10);
}

/* 0x49d590  Ghidra FUN_0049d590  reference: functions/0x49d590.c */
void f49d590(uint32_t param_1) {
    M8(M32(0x0221d37c) + 8) = 0xe;
    f49b580((int32_t)param_1, M32(0x0221d37c), 0xc);
}

/* 0x49d5b0  Ghidra FUN_0049d5b0  reference: functions/0x49d5b0.c */
void f49d5b0(uint32_t param_1) {
    uint32_t r = M32(0x0221d37c);
    M8(r + 8) = 2;
    M32(r + 0xc) = param_1;
    f49b580(0, r, 0x10);
}

/* 0x49d5e0  Ghidra FUN_0049d5e0  reference: functions/0x49d5e0.c
   Sends a state-0x11 record and polls 20 times (250 ms each) for an answer in 0x52f08c. */
int32_t f49d5e0(void) {
    M8(M32(0x0221d37c) + 8) = 0x11;
    f49b580(0, M32(0x0221d37c), 0xc);
    M32(0x0052f08c) = 0xffffffffu;
    int32_t i = 0;
    do {
        lib_Sleep(0xfa);
        f49a300();
        if (M32(0x0052f08c) != 0xffffffffu) {
            return (int32_t)M32(0x0052f08c);
        }
        i++;
    } while (i < 0x14);
    return -1;
}

/* 0x49d640  Ghidra FUN_0049d640  reference: functions/0x49d640.c */
void f49d640(void) {
    int32_t p = 1;
    M8(M32(0x0221d37c) + 8) = 0x13;
    uint32_t pc = 0x02219bdc;
    do {
        if (S8(pc) != -1 && p != S32(0x0221d384)) {
            f49b580(p, M32(0x0221d37c), 0xc);
        }
        pc += 0x48;
        p++;
    } while (pc < 0x02219cb4);
}

/* 0x49d710  Ghidra FUN_0049d710  reference: functions/0x49d710.c
   Copies a string (at most 0xff bytes with the terminator) into the record at 0x221d37c and sends it. */
void f49d710(uint32_t param_1) {
    uint32_t r = M32(0x0221d37c);
    uint32_t s = param_1;
    if (s == 0 || M8(s) == 0) return;
    M8(r + 8) = 0x14;
    uint32_t pc = r + 0x10;
    int32_t i4 = 0;
    int32_t i5 = 0;
    uint8_t c1;
    do {
        i4 = i5;
        M8(pc) = M8(s);
        pc++;
        i5 = i4 + 1;
        if (0xfe < i5) {
            M8(pc) = 0;
            break;
        }
        c1 = M8(s);
        s++;
    } while (c1 != 0);
    M8(r + 0xd) = (uint8_t)i5;
    M8(r + 0xc) = (uint8_t)M32(0x0221d384);
    if (M32(0x02378c7c) == 1) {
        int32_t p = 1;
        uint32_t pc2 = 0x02219bdc;
        do {
            if (S8(pc2) != -1 && p != S32(0x0221d384)) {
                f49b580(p, r, i4 + 0x11);
            }
            pc2 += 0x48;
            p++;
        } while (pc2 < 0x02219cb4);
        return;
    }
    f49b580(0, r, i4 + 0x11);
}

/* 0x49d7c0  Ghidra FUN_0049d7c0  reference: functions/0x49d7c0.c
   Sends the list of the current player's active slots (16-bit pairs) in a state-0x15 record. */
void f49d7c0(void) {
    uint32_t r = M32(0x0221d37c);
    int8_t cVar7 = 0;
    M8(r + 8) = 0x15;
    uint32_t iv5 = (uint32_t)M8(0x02378c6c) * 0x160c;
    uint8_t bv = M8(0x0237f493 + iv5);
    uint32_t p3 = r + 0x10;
    uint32_t iVar8 = M8(0x02378c6c);
    while (bv != 0xff) {
        uint32_t iv6 = (uint32_t)bv * 0x24;
        uint16_t uVar2 = (uint16_t)(M16(0x0237ff02 + iv5 + iv6) >> 10);
        uint32_t p9 = p3;
        if (uVar2 != 0x34 && uVar2 != 0x35) {
            M16(p3) = M16(0x0237ff02 + iv5 + iv6);
            p9 = p3 + 4;
            cVar7 = (int8_t)(cVar7 + 1);
            M16(p3 + 2) = M16(0x0237ff12 + (uint32_t)M8(0x02378c6c) * 0x160c + iv6);
            iVar8 = M8(0x02378c6c);
        }
        iv5 = iVar8 * 0x160c;
        p3 = p9;
        bv = M8(0x0237ff01 + iv5 + iv6);
    }
    M8(r + 0xc) = (uint8_t)cVar7;
    M8(r + 0xd) = M8(0x02378c6c);
    f49b580(0, r, (int32_t)(p3 - r));
}

/* 0x49d8a0  Ghidra FUN_0049d8a0  reference: functions/0x49d8a0.c
   Writes, for each of the four players, the count and the (16-bit) pairs of their active slots, then sends. */
void f49d8a0(void) {
    uint32_t r = M32(0x0221d37c);
    uint32_t puVar5 = r + 0x10;
    M8(r + 8) = 0x16;
    uint32_t pc = r + 0xc;
    int32_t iv6 = 0;
    do {
        int8_t cVar3 = 0;
        uint8_t bv = M8(0x0237f493 + (uint32_t)iv6);
        while (bv != 0xff) {
            uint32_t iv7 = (uint32_t)iv6 + (uint32_t)bv * 0x24;
            uint16_t u = (uint16_t)(M16(0x0237ff02 + iv7) >> 10);
            if (u != 0x34 && u != 0x35) {
                M16(puVar5) = M16(0x0237ff02 + iv7);
                M16(puVar5 + 2) = M16(0x0237ff12 + iv7);
                puVar5 += 4;
                cVar3 = (int8_t)(cVar3 + 1);
            }
            bv = M8(0x0237ff01 + iv7);
        }
        M8(pc) = (uint8_t)cVar3;
        iv6 += 0x160c;
        pc++;
    } while (iv6 < 0x5830);
    int32_t p = 1;
    uint32_t pc2 = 0x02219bdc;
    do {
        if (S8(pc2) != -1 && p != S32(0x0221d384)) {
            f49b580(p, r, (int32_t)(puVar5 - r));
        }
        pc2 += 0x48;
        p++;
    } while (pc2 < 0x02219cb4);
}

/* 0x49d960  Ghidra FUN_0049d960  reference: functions/0x49d960.c
   Starts the network, reads the local IP address when it worked, and shuts the network down again. */
void f49d960(void) {
    M32(0x00534e88) = 0xffffffffu;
    M32(0x02219c7c) = (uint32_t)lib_Network_Initialize();
    if (M32(0x02219c7c) == 1) {
        M32(0x00534e88) = lib_Network_GetIPAddress(0);
        lib_Network_Shutdown();
    }
}

/* 0x49d9a0  Ghidra FUN_0049d9a0  reference: functions/0x49d9a0.c */
void f49d9a0(void) {
    int32_t p = 1;
    M8(M32(0x0221d37c) + 8) = 0x17;
    uint32_t pc = 0x02219bdc;
    do {
        if (S8(pc) != -1 && p != S32(0x0221d384)) {
            f49b580(p, M32(0x0221d37c), 0xc);
        }
        pc += 0x48;
        p++;
    } while (pc < 0x02219cb4);
}
