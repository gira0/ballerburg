/* P9.02: C reconstruction, module 0x4071e8-0x411860 (40 game functions). Private, never committed.
   Reference: extracted_out/decomp/functions/<address>.c (Ghidra) and notes/P1.18*. Original bugs keep their
   code and carry an ORIGINAL BUG comment (docs/original-bugs.md). Bodies still TODO_BODY() are not written yet. */
#include "arena.h"
#include "protos.h"

#define MI16(a) (*(int16_t *)(arena + (a)))

/* Event record pool: 1024 records of 0x40 bytes at 0x23a4300 (record i at E(i)).
   +0x00 int32 key (tick), +0x04 int32 second key, +0x08 int32 creation sequence,
   +0x0c byte kind, +0x0e byte flags (bits 0..2 class, 0x40 done), +0x0f byte arg,
   +0x10 int16 prev in list (or next free in the free list), +0x12 int16 next,
   +0x14 int16 value, +0x15 byte player, +0x16 byte player or int16 countdown, +0x17 byte,
   +0x18 byte, +0x1c int16 player.
   The list is sorted by the +0x00 key; QHEAD is its first record, QFREE the first free one. */
static inline uint32_t E(int32_t i) { return (uint32_t)(0x23a4300 + 0x40 * i); }
#define QHEAD  0x51849cu   /* int16, -1 = empty list */
#define QFREE  0x51849eu   /* int16, first free record */
#define TICK   0x2378c54u  /* int32 */
#define SEQ    0x2378c68u  /* int32 */
#define BUSY   0x2378c7cu  /* byte: non-zero selects the fallback path of several functions */
#define BUSY2  0x2378ca0u  /* byte: second condition of the fallback path */
#define COST_TAB  0x534f88u  /* int16 per argument (subtracted from the player's gold block) */
#define DELAY_TAB 0x535090u  /* int16 per argument (delay in ticks, times 16) */
/* per-player block, stride 0x160c: +0x00 int32 gold, +0x08 int32 (DAT_0237f428),
   +0x6e byte, +0x6c byte, +0x73 byte, +0x75 byte, +0x78 byte, +0x87 byte, +0x0 ... */
#define PLAYER(p) (0x237f420u + 0x160cu * (uint32_t)(p))

/* Other game functions called from here (Ghidra signatures; a caller's view where Ghidra shows none). */
void f49c270(void);
void f49c1a0(void);
void f49c080(void);
void f49c7e0(void);
void f49b880(uint32_t, uint32_t, uint32_t, uint32_t);
int8_t f4210e0(int32_t, uint32_t, int32_t);
uint32_t f406730(int32_t, int32_t, int32_t, int32_t, uint32_t);
void f4b7f5b(uint32_t);
/* thiscall (this in ECX in the original): this is passed as the first argument here. UNVERIFIED. */
void f42d920(uint32_t self);
void f42d980(uint32_t self);
void f4d2b68(uint32_t self);
/* host (Windows) calls: the buffer is a host pointer, not an arena address. */
void host_GetKeyboardState(uint8_t *buf);
void host_SetKeyboardState(uint8_t *buf);
void f4d0315(uint32_t *obj, uint32_t text, ...);
uint32_t host_timeGetTime(void);
void host_Sleep(uint32_t ms);
void f4b8c6b(uint32_t);
void f4a2070(int32_t, uint32_t);
int32_t f4b8e14(uint32_t, uint8_t *);
void f4b8e36(uint32_t, uint8_t *);
int32_t f4b8de7(uint32_t, uint32_t, uint32_t);
int32_t f4b9cf0(uint32_t, uint32_t);
uint8_t f4b8d22(uint32_t);
uint32_t f4b88ac(uint32_t, uint32_t);
void f4b866e(uint32_t, uint32_t, uint32_t);
void f4b858e(uint32_t);
int32_t f4b8183(uint32_t, uint32_t);
void f4b8019(uint32_t, int32_t, uint32_t, int32_t);
void f4b7f9c(int32_t);
void f4d2e04(uint32_t);

/* 0x40d060 callees (other modules, archive API, host timer). Signatures from the call sites. */
void host_timeBeginPeriod(uint32_t);
uint32_t f4a18b0(uint32_t);
uint32_t arc_CreateContainerEx(uint32_t, uint32_t);
void arc_AppendArchive(uint32_t, uint32_t);
uint32_t arc_CreateFile(uint32_t, uint32_t);
void arc_Read(uint32_t, uint32_t, uint32_t);
void arc_ReleaseFile(uint32_t);
void arc_ReleaseContainer(uint32_t);
void f4a22d0(uint32_t);
void f4a3b40(void);
void f4a1600(void);
void f411af0(void);
void f411ee0(uint32_t);
void f4a21a0(uint32_t);
void f47eef0(void);
int32_t f4a20b0(void);
int32_t f4a2000(uint32_t *);
void f411ce0(uint32_t);
void f411de0(void);
int32_t f42da40(uint32_t, uint32_t);
int32_t f4a20d0(uint32_t, uint32_t, uint32_t, uint32_t);
void f47db50(void);
void f47db90(void);
void f49a2a0(void);
void f4a8510(void);
void f435730(void);
void f4a1990(void);
void f49c310(int32_t, uint32_t, uint32_t);
uint32_t f411ef0(void);
void f449510(int32_t);
void f412f50(void);
void f43f790(int32_t);
void f4491d0(int32_t, int32_t, uint32_t);
void f430a80(int32_t, int32_t, uint32_t, uint32_t);
void f44d3a0(int32_t, int32_t, uint32_t, uint32_t);
void f406540(uint32_t);
void f42bc60(uint32_t, uint32_t, uint32_t, uint32_t);
void f44a8b0(int32_t, int32_t);
void f486580(void);
void f42cff0(int32_t, int32_t, int32_t, int32_t);
void f449a90(int32_t, int32_t);
void f4a7480(uint32_t);
void f4174b0(void);
void f483460(uint32_t);
void f498cc0(uint32_t);
  /* Ghidra: returns 16-bit in one call, 8-bit in the loop; the caller truncates */
void f483320(uint32_t, uint32_t, uint32_t, uint32_t);
void f4d2e72(uint32_t);

/* 0x407660: pop the first free record. The compiled code leaves its index in eax, so the
   callers below use the index as a return value. UNVERIFIED: checked by reading, not by vectors. */
/* ORIGINAL BUG (docs/original-bugs.md, 0x407660, seen): no test for an empty free list; with all 1,024 records in use the head is -1 and the code reads outside the pool. */
static int32_t alloc_slot(void) {
    int32_t old = MI16(QFREE);
    MI16(QFREE) = MI16(E(old) + 0x10);
    return old;
}

/* 0x407620: build the pool. Records chained by +0x10 (prev/free) and +0x12 (next), list and free head set. */
void f407620(void) {
    int32_t i;
    for (i = 0; i < 1024; i++) {
        uint32_t e = E(i);
        MI16(e + 0x00) = -1;
        MI16(e + 0x02) = -1;
        MI16(e + 0x10) = (int16_t)(i - 1);
        MI16(e + 0x12) = (int16_t)(i + 1);
    }
    MI16(0x23b42d2u) = -1;
    MI16(QHEAD) = -1;
    MI16(QFREE) = 0x3ff;
}

/* 0x407660 (see alloc_slot). */
void f407660(void) {
    (void)alloc_slot();
}

/* 0x407680: insert record slot into the list, keeping the list sorted by key (+0x00). */
void f407680(int32_t param_1) {
    int32_t cur = MI16(QHEAD);
    int16_t n = (int16_t)param_1;
    int32_t key_cur;
    int16_t prev;
    if (cur == -1) {
        MI16(QHEAD) = n;
        MI16(E(n) + 0x10) = -1;
        MI16(E(n) + 0x12) = -1;
        return;
    }
    key_cur = MI32(E(cur));
    while (key_cur <= MI32(E(param_1))) {
        if (MI16(E(cur) + 0x12) == -1) {
            MI16(E(n) + 0x10) = (int16_t)cur;
            MI16(E(n) + 0x12) = -1;
            MI16(E(cur) + 0x12) = n;
            return;
        }
        cur = MI16(E(cur) + 0x12);
        key_cur = MI32(E(cur));
    }
    prev = MI16(E(cur) + 0x10);
    MI16(E(n) + 0x10) = prev;
    MI16(E(n) + 0x12) = (int16_t)cur;
    if (prev == -1) {
        MI16(QHEAD) = n;
    } else {
        MI16(E(prev) + 0x12) = n;
    }
    MI16(E(cur) + 0x10) = n;
}

/* 0x407750: unlink record param_1 from the list and push it on the free list. */
void f407750(int32_t param_1) {
    int16_t n = (int16_t)param_1;
    if (MI16(E(n) + 0x10) == -1) {
        MI16(QHEAD) = MI16(E(n) + 0x12);
    } else {
        MI16(E(MI16(E(n) + 0x10)) + 0x12) = MI16(E(n) + 0x12);
    }
    if (MI16(E(n) + 0x12) != -1) {
        MI16(E(MI16(E(n) + 0x12)) + 0x10) = MI16(E(n) + 0x10);
    }
    MI16(E(n) + 0x10) = MI16(QFREE);
    MI16(QFREE) = n;
}

/* 0x4072d0: queue a record of class param_1 with argument param_2; charges the player's block unless its byte at +0x78 is set. */
void f4072d0(int32_t param_1, int32_t param_2) {
    int32_t slot, key;
    uint32_t e;
    if (M8(BUSY) != 0) {
        f49c1a0();
        return;
    }
    slot = alloc_slot();
    e = E(slot);
    MI32(e + 0x08) = MI32(SEQ);
    MI32(SEQ) += 1;
    M8(e + 0x0f) = (uint8_t)param_2;
    M8(e + 0x0e) = (uint8_t)param_1 | 0x30;
    M8(e + 0x0c) = 9;
    M8(e + 0x15) = (uint8_t)param_1;
    M8(e + 0x14) = (uint8_t)param_2;
    if (M8(PLAYER(param_1) + 0x78) == 0) {
        MI32(PLAYER(param_1) + 0x08) -= MI16(COST_TAB + 2 * (uint32_t)param_2);
    }
    key = MI32(TICK) + 1;
    MI32(E(slot) + 0x00) = key;
    MI32(e + 0x04) = (int32_t)MI16(DELAY_TAB + 2 * (uint32_t)param_2) * 0x10 + key;
    f407680(slot);
}

/* 0x407390: queue a record of kind 0x0b (class param_1, argument param_2). */
void f407390(uint8_t param_1, uint8_t param_2) {
    int32_t slot, key;
    uint32_t e;
    if (M8(BUSY) != 0) {
        f49c270();
        return;
    }
    slot = alloc_slot();
    e = E(slot);
    MI32(e + 0x08) = MI32(SEQ);
    MI32(SEQ) += 1;
    M8(e + 0x0c) = 0x0b;
    M8(e + 0x0e) = param_1 | 0x30;
    M8(e + 0x19) = param_1;
    M8(e + 0x18) = param_2;
    key = MI32(TICK) + 1;
    MI32(E(slot) + 0x00) = key;
    MI32(e + 0x04) = key;
    f407680(slot);
}

/* 0x4074b0: queue a record of kind 2. Argument 0 also queues a second record (args 0x0c, 0x0d), recursively. */
void f4074b0(int32_t param_1, int32_t param_2, int8_t param_3) {
    int32_t slot, tick;
    uint32_t e;
    int8_t c;
    if (M8(BUSY) != 0 && M8(BUSY2) != 0) {
        f49c080();
        return;
    }
    slot = alloc_slot();
    e = E(slot);
    MI32(e + 0x08) = MI32(SEQ);
    MI32(SEQ) += 1;
    M8(e + 0x0c) = 2;
    M8(e + 0x0e) = (uint8_t)param_1 | 0x28;
    c = (int8_t)param_2;
    M8(e + 0x14) = (uint8_t)c;
    M8(e + 0x18) = (uint8_t)(param_3 - c);
    M8(e + 0x16) = (uint8_t)param_1;
    if (param_2 == 0) {
        M8(e + 0x15) = 5;
        M8(e + 0x17) = M8(PLAYER(param_1) + 0x6c);
        f4074b0(param_1, 0x0c, 0x0d);
    } else {
        M8(e + 0x15) = (uint8_t)c;
        if (param_2 < 0x22) {
            M8(e + 0x17) = M8(PLAYER(param_1) + 0x6c);
        } else {
            M8(e + 0x17) = M8(PLAYER(param_1) + 0x73);
        }
    }
    tick = MI32(TICK);
    MI32(E(slot) + 0x00) = tick + 1;
    MI32(e + 0x04) = tick + 0x11;
    f407680(slot);
}

/* 0x4075a0: queue a record of kind 5 (flags 0x40, arg byte, 16-bit value). */
void f4075a0(uint8_t param_1, uint8_t param_2, uint16_t param_3) {
    int32_t slot, tick;
    uint32_t e;
    if (M8(BUSY) == 0 || M8(BUSY2) == 0) {
        slot = alloc_slot();
        e = E(slot);
        MI32(e + 0x08) = MI32(SEQ);
        MI32(SEQ) += 1;
        M8(e + 0x0c) = 5;
        M8(e + 0x0e) = param_1 | 0x40;
        M8(e + 0x0f) = param_2;
        MI16(e + 0x14) = (int16_t)param_3;
        tick = MI32(TICK) + 1;
        MI32(E(slot) + 0x00) = tick;
        MI32(e + 0x04) = tick;
        f407680(slot);
        return;
    }
    f49c7e0();
}

/* 0x407900: first record in list order with flags&7 == param_1 and kind == param_2; -1 if none.
   Reads record -1 when the list is empty (the loop tests the head before the -1 check). */
/* ORIGINAL BUG (docs/original-bugs.md, 0x407900, seen): the empty list is not tested before the first read; with head -1 it reads the record in front of the pool (0x23a42c0). */
int32_t f407900(uint8_t param_1, int8_t param_2) {
    int32_t cur = MI16(QHEAD);
    while ((M8(E(cur) + 0x0e) & 7) != param_1 || (int8_t)M8(E(cur) + 0x0c) != param_2) {
        cur = MI16(E(cur) + 0x12);
        if (cur == -1) {
            return -1;
        }
    }
    return cur;
}

/* 0x407950: as f407900, comparing the byte at +0x0f instead of +0x0c. */
/* ORIGINAL BUG (docs/original-bugs.md, 0x407950, seen): same as 0x407900 on an empty list. */
int32_t f407950(uint8_t param_1, int8_t param_2) {
    int32_t cur = MI16(QHEAD);
    while ((M8(E(cur) + 0x0e) & 7) != param_1 || (int8_t)M8(E(cur) + 0x0f) != param_2) {
        cur = MI16(E(cur) + 0x12);
        if (cur == -1) {
            return -1;
        }
    }
    return cur;
}

/* 0x4077d0: remove every record whose flags and arg match the masks; applies a counter change per kind. */
void f4077d0(uint32_t param_1, uint32_t param_2, uint32_t param_3, uint32_t param_4) {
    int32_t cur;
    int16_t next;
    uint32_t e;
    int16_t v;
    if (M8(BUSY) != 0) {
        f49b880(param_1, param_2, param_3, param_4);
    }
    if (MI16(QHEAD) == -1) {
        return;
    }
    cur = MI16(QHEAD);
    do {
        e = E(cur);
        next = MI16(e + 0x12);
        if ((M8(e + 0x0e) & (uint8_t)param_2) == (uint8_t)param_1) {
            if ((M8(e + 0x0f) & (uint8_t)param_4) == (uint8_t)param_3 && (M8(e + 0x0e) & 0x40) == 0) {
                if (M8(e + 0x0c) == 0) {
                    v = MI16(e + 0x14);
                    if (v < 0x1e && v != 0x11 && v != 0x10) {
                        M8(PLAYER(MI16(e + 0x1c)) + 0x6e) -= 1;
                    }
                } else if (M8(e + 0x0c) == 1) {
                    if (MI16(e + 0x14) == 0x35) {
                        M8(PLAYER(MI16(e + 0x1c)) + 0x87) = 0;
                    } else {
                        M8(PLAYER(MI16(e + 0x1c)) + 0x75) -= 1;
                    }
                }
                f407750(cur);
            }
        }
        cur = next;
    } while (next != -1);
}

/* 0x409b90: countdown of record param_1 (slot index). When its event check fails (f4210e0 < 1) it is
   re-queued through f407390; otherwise the countdown at +0x16 drops by one and is copied to the player block. */
void f409b90(int32_t param_1) {
    uint32_t e = E(param_1);
    int32_t r = f4210e0(M8(e + 0x15), 0x1a, 0);
    if (r < 1) {
        f407390(M8(e + 0x15), 0);
        return;
    }
    MI16(e + 0x16) -= 1;
    MI16(PLAYER(M8(e + 0x15)) + 0x7e) = MI16(e + 0x16);
}

/* 0x40a040: pay out up to the record's amount (+0x14) from the player's gold (block +0x00). */
/* ORIGINAL BUG (docs/original-bugs.md, 0x40a040, proven): the delivery is queued with the full amount before it is cut to the sender's gold, so more may arrive than was paid. */
void f40a040(int32_t param_1) {
    uint32_t e = E(param_1);
    int32_t iVar1;
    f406730(M8(e + 0x16), 0x35, M8(e + 0x17), MI16(e + 0x14), 0);
    iVar1 = MI32(PLAYER(M8(e + 0x16)));
    if (iVar1 < MI16(e + 0x14)) {
        MI16(e + 0x14) = (int16_t)iVar1;
    }
    MI32(PLAYER(M8(e + 0x16))) = iVar1 - MI16(e + 0x14);
}

/* 0x40cb10: empty procedure. */
void f40cb10(void) {
    return;
}

/* 0x40cb30: toggle bits along a line from (x0, y0) to (x1, y1) in a bit grid at 0x23a3b00 (32-bit words).
   Walks x from x0 to x1-1; y is the fixed-point line value (16.16). */
void f40cb30(int32_t x0, int32_t y0, int32_t x1, int32_t y1) {
    int32_t slope, yy, idx;
    uint8_t bVar1;
    if (x0 != x1) {
        slope = ((y1 - y0) * 0x10000) / (x1 - x0);
        yy = (slope >> 1) + y0 * 0x10000;
        do {
            idx = yy >> 16;
            yy += slope;
            idx = (x0 >> 5) + idx * 4;
            bVar1 = (uint8_t)x0;
            x0 += 1;
            M32((uint32_t)(0x23a3b00 + idx * 4)) ^= 0x80000000u >> (bVar1 & 0x1f);
        } while (x0 < x1);
    }
}

/* 0x40ce10: call the routine at 0x4d2e72 with its string argument. */
void f40ce10(void) {
    f4d2e72(0x518f4c);
}

/* 0x40ce20: call the routine at 0x4b7f5b with the code address 0x40ce30. */
void f40ce20(void) {
    f4b7f5b(0x40ce30);
}

/* ---- the rest of the module: bodies not written yet (23 of 40), see notes ---- */
/* 0x4071e8: queue a record of kind 10 (flags param_1, value param_2, player param_4) with 0x18 random bytes
   from f411ef0 at +0x18, and charge the player unless its byte at +0x78 is set. Returns 0. */
uint32_t f4071e8(int32_t param_1, uint8_t param_2, int32_t param_3, int32_t param_4) {
    int32_t slot, tick, i;
    uint32_t e;
    slot = alloc_slot();
    tick = MI32(TICK);
    e = E(slot);
    MI32(E(slot) + 0x00) = tick + 1;
    MI32(e + 0x04) = tick + 2;
    M8(e + 0x0e) = (uint8_t)param_1;
    MI32(e + 0x08) = MI32(SEQ);
    MI32(SEQ) += 1;
    M8(e + 0x0f) = (uint8_t)param_3;
    M8(e + 0x0c) = 10;
    M8(e + 0x0d) = 1;
    M8(e + 0x14) = param_2;
    M8(e + 0x15) = (uint8_t)param_4;
    MI16(e + 0x16) = (int16_t)f411ef0();
    for (i = 0; i < 0x18; i++) {
        M8(e + 0x18 + i) = f411ef0();
    }
    M16(PLAYER(param_1) + 0x82) = 0;
    M8(PLAYER(param_1) + 0x92) = (uint8_t)param_3;
    if (M8(PLAYER(param_1) + 0x78) == 0) {
        MI32(PLAYER(param_1) + 0x08) -= (int32_t)MI16(COST_TAB + 2 * (uint32_t)param_3) * param_4;
    }
    f407680(slot);
    return 0;
}

/* 0x407400: queue a record of kind 0x0c for player param_1 unless its byte at +0x87 is 1. */
/* ORIGINAL BUG (docs/original-bugs.md, 0x407400, proven): the test reads byte +0x87, set only when the first gift starts, so two gifts ordered on the same tick are both accepted. */
void f407400(int32_t param_1, uint32_t param_2, uint32_t param_3) {
    int32_t slot, tick;
    uint32_t e;
    if (M8(PLAYER(param_1) + 0x87) != 1) {
        if (M8(BUSY) != 0) {
            f49c310(param_1, param_2, param_3);
            return;
        }
        slot = alloc_slot();
        e = E(slot);
        MI32(e + 0x08) = MI32(SEQ);
        MI32(SEQ) += 1;
        M8(e + 0x0e) = (uint8_t)param_1 | 0x20;
        M8(e + 0x0c) = 0x0c;
        M8(e + 0x17) = (uint8_t)param_2;
        tick = MI32(TICK);
        M8(e + 0x16) = (uint8_t)param_1;
        MI16(e + 0x14) = (int16_t)param_3;
        MI32(E(slot) + 0x00) = tick + 1;
        MI32(e + 0x04) = tick + 1;
        f407680(slot);
    }
}

/* Indirect calls through the function-pointer tables (0x5184a0, 0x5184d8, 0x518510): the target is a code
   address in the original. icall0/icall1 are not modelled here (no emulator or C target yet): UNVERIFIED. */
void icall0(uint32_t target);
void icall1(uint32_t target, uint32_t arg);

/* 0x4079a0: per-tick scan of the event list. Sets the flag at 0x2378c74 from the clock (0x2378c58 & 0x1fff),
   then runs every record whose key is due, through the tables; a record whose second key equals the tick is
   removed. */
void f4079a0(void) {
    uint32_t v = MI32(0x2378c58u) & 0x1fff;
    int32_t cur, iVar2, iVar3;
    uint8_t bVar1;
    int16_t next;
    if (v < 0x1401) {
        M8(0x2378c74u) = 0;
    } else {
        M8(0x2378c74u) = 1;
        if (v > 0x1bff) {
            M8(0x2378c74u) = 0;
        }
    }
    if (M8(0x2399975u + M8(0x2378c77u) * 0x144u) == 3) {
        M8(0x2378c74u) = 1;
    }
    if (MI16(QHEAD) == -1) {
        return;
    }
    cur = MI16(QHEAD);
    iVar2 = MI32(E(cur));
    iVar3 = MI32(TICK);
    if (iVar2 > iVar3) {
        return;
    }
    do {
        bVar1 = M8(E(cur) + 0x0c);
        if (bVar1 < 0x0e) {
            if (iVar2 == iVar3) {
                icall0(M32(0x5184a0u + 4u * bVar1));
            } else {
                icall1(M32(0x5184d8u + 4u * bVar1), (uint32_t)cur);
            }
            iVar3 = MI32(TICK);
            if (MI32(E(cur) + 0x04) == MI32(TICK)) {
                icall1(M32(0x518510u + 4u * bVar1), (uint32_t)cur);
                f407750(cur);
                iVar3 = MI32(TICK);
            }
        }
        next = MI16(E(cur) + 0x12);
        cur = next;
        if (cur == -1) {
            return;
        }
        iVar2 = MI32(E(cur));
    } while (iVar2 <= iVar3);
}

/* 0x408620: apply one finished event (record param_1): durability and counters of the cell, the per-player
   counters, a message per type, and the palace and shot flags. Types of DAT_0053516c, DAT_00535178 and
   DAT_00535172 are assumed (dword, dword, byte): UNVERIFIED. */
void f408620(int32_t param_1) {
    uint32_t e = E(param_1);
    int32_t pl = MI16(e + 0x1c);
    int32_t sub = MI16(e + 0x20);
    int32_t sVar3, sVar2, iVarA, iVarB, iVarC;
    uint32_t uVar8, uVar5;
    uint8_t bVar1;
    uint32_t pcVar6, pcVar7;
    if (pl == M8(0x2378c6cu) && MI32(0x2378c54u) > 5 && MI16(e + 0x14) != 0x10) {
        f483320(0xac, 0, (uint32_t)MI16(e + 0x14), 0);
    }
    uVar8 = MI32(0x535178u);
    sVar3 = MI16(e + 0x14);
    if (sVar3 <= 0xe) {
        iVarA = pl * 0x160c;
        if ((M8(0x237f42cu + iVarA) & 2) != 0) {
            if (sVar3 < 6) {
                MI16(e + 0x14) = (int16_t)(sVar3 + 6);
                uVar8 = MI32(0x53516cu);
                iVarA = iVarA + sub * 12;
                uVar5 = (uint32_t)M8(0x535172u) * (uint32_t)M8(0x237f4f2u + iVarA);
                M16(0x237f4eeu + iVarA) = (uint16_t)((M16(0x237f4eeu + iVarA) & 0x3ff) + 0x1800);
            } else if (sVar3 == 0xc) {
                MI16(e + 0x14) = 0xd;
                iVarA = iVarA + sub * 12;
                M16(0x237f4eeu + iVarA) = (uint16_t)((M16(0x237f4eeu + iVarA) & 0x3ff) | 0x3400);
                uVar5 = ((uVar8 >> 8) & 0xff) * (uint32_t)M8(0x237f4f2u + iVarA);
            } else {
                goto call_42cff0;
            }
            M8(0x237f4f2u + iVarA) = (uint8_t)(uVar5 / (uVar8 & 0xff));
        }
call_42cff0:
        f42cff0(pl, MI16(e + 0x16), MI16(e + 0x18), 0);
    }
    /* 0x40873d */
    sVar3 = MI16(e + 0x20);
    sVar2 = MI16(e + 0x1c);
    iVarA = pl * 0x160c;
    iVarB = iVarA + sub * 12;
    M16(0x237f4f0u + iVarB) = (uint16_t)(M16(0x237f4f0u + iVarB) & 0x3000);
    f449a90(sVar2, sVar3);
    sVar3 = MI16(e + 0x14);
    bVar1 = M8(0x53516cu + (uint32_t)sVar3);
    if (bVar1 < M8(0x237f4f2u + iVarB)) {
        M8(0x237f4f2u + iVarB) = bVar1;
    }
    M8(0x237f4f3u + iVarB) = 0;
    iVarC = (M8(0x536520u + (uint32_t)sVar3) + pl * 0xb06) * 2;
    M8(0x237f4b7u + iVarC) -= 1;
    M8(0x237f4b6u + iVarC) += 1;
    if (sVar3 == 0x12) {
        sVar3 = f4210e0(pl, 0x12, 0);
        iVarB = M8(0x2378c77u);
        MI16(0x237f4acu + iVarA) = (int16_t)(sVar3 * 10);
        M8(0x237f4a8u + pl * 0xb06) += M8(0x2399979u + iVarB * 0x144);
    } else if (sVar3 == 0x1b) {
        MI32(0x2378c4cu) = MI32(0x2378c54u);
    } else if (sVar3 == 0x1a) {
        MI32(0x2378c48u) = MI32(0x2378c54u);
    }
    if (MI16(e + 0x14) == 0x11) {
        pcVar6 = 0x2380a1du;
        do {
            pcVar7 = pcVar6 + 0x160c;
            M8(pcVar6) = (uint8_t)((M8(pcVar6 - 1) == M8(0x2380a1cu + iVarA)) ? 2 : 0) - 1;
            pcVar6 = pcVar7;
        } while (pcVar7 < 0x238624du);
        M8(0x2380a1du + iVarA) = 1;
        f4a7480(0x43);
        f4174b0();
    }
    if (M8(0x239b377u) == 1) {
        sVar3 = MI16(e + 0x14);
        if (sVar3 == 0x14 || sVar3 == 0x16 || sVar3 == 0x15) {
            f483460(1);
            f498cc0(2);
            f498cc0(1);
        }
    }
}

/* 0x409310: message and cost record of an event (kind 0x11 type codes 0x23..0x34) for the local or another player. */
void f409310(int32_t param_1) {
    uint32_t e = E(param_1);
    int32_t iVar4 = MI16(e + 0x1c);
    int16_t sVar1 = MI16(e + 0x20);
    int32_t iVar3;
    uint32_t uVar6 = 0, uVar8 = 0, pcVar7 = 0;
    int32_t doCall = 0;
    if (iVar4 == M8(0x2378c6cu)) {
        if (MI32(0x2378c54u) < 6) {
            goto case_27;
        }
        f483320(0xac, 0, (uint32_t)MI16(e + 0x14), 0);
        switch (MI16(e + 0x14)) {
        case 0x26: uVar8 = 2; pcVar7 = 0x51864c; uVar6 = 0x1d8; doCall = 1; break;
        case 0x2d: uVar8 = 2; pcVar7 = 0x518660; uVar6 = 0x1d6; doCall = 1; break;
        case 0x31: uVar8 = 2; pcVar7 = 0x518638; uVar6 = 0x1da; doCall = 1; break;
        case 0x32: uVar8 = 2; pcVar7 = 0x518624; uVar6 = 0x1dc; doCall = 1; break;
        case 0x34: uVar8 = 2; pcVar7 = 0x518674; uVar6 = 0x1d4; doCall = 1; break;
        default: goto case_27;
        }
    } else {
        iVar3 = f4210e0(M8(0x2378c6cu), 0x13, 0);
        if (iVar3 == 0 ||
            M8(0x2380a1cu + 0x160cu * M8(0x2378c6cu)) == M8(0x2380a1cu + 0x160cu * (uint32_t)iVar4)) {
            goto case_27;
        }
        switch (MI16(e + 0x14)) {
        case 0x23: uVar8 = 2; pcVar7 = 0x5185fc; uVar6 = 0x1bf; doCall = 1; break;
        case 0x24: uVar8 = 2; pcVar7 = 0x5185d4; uVar6 = 0x1c3; doCall = 1; break;
        case 0x25: uVar8 = 2; pcVar7 = 0x5185c0; uVar6 = 0x1c7; doCall = 1; break;
        case 0x26: uVar8 = 2; pcVar7 = 0x518598; uVar6 = 0x1cb; doCall = 1; break;
        case 0x2d: uVar8 = 2; pcVar7 = 0x518570; uVar6 = 0x1d0; doCall = 1; break;
        case 0x2f: uVar8 = 2; pcVar7 = 0x5185e8; uVar6 = 0x1c1; doCall = 1; break;
        case 0x31: uVar8 = 2; pcVar7 = 0x5185ac; uVar6 = 0x1c9; doCall = 1; break;
        case 0x32: uVar8 = 3; pcVar7 = 0x518584; uVar6 = 0x1cd; doCall = 1; break;
        case 0x34: uVar8 = 2; pcVar7 = 0x518610; uVar6 = 0x1bd; doCall = 1; break;
        default: goto case_27;
        }
    }
    if (doCall) {
        f42bc60(uVar6, pcVar7, uVar8, 1);
    }
case_27:
    {
        int32_t sVar2 = MI16(e + 0x20);
        iVar3 = sVar1 * 0x24;
        M8(0x237ff05u + 0x160cu * (uint32_t)iVar4 + (uint32_t)iVar3) &= 0x3f;
        f44a8b0(MI16(e + 0x1c), sVar2);
        if (MI16(e + 0x1c) == M8(0x2378c6cu) &&
            (int8_t)M8(0x23a3838u) == -1 &&
            (M16(0x237ff02u + (uint32_t)iVar3 + 0x160cu * M8(0x2378c6cu)) & 0xfc00) < 0xd800) {
            M8(0x23a3838u) = (uint8_t)sVar1;
            if (MI16(e + 0x14) != 0x34) {
                f486580();
            }
        }
    }
}

/* 0x409a80: apply the cost of record param_1 (argument byte at +0x14) to player +0x15: the player's gold
   block (+0x00) drops by the cost, the +0x08 or +0x c4 counter is changed, and the countdown is copied. */
void f409a80(int32_t param_1) {
    uint32_t e = E(param_1);
    uint8_t arg, cls;
    int32_t cost;
    MI16(e + 0x16) = (int16_t)(MI16(DELAY_TAB + 2 * (uint32_t)M8(e + 0x14)) << 4);
    if (M8(e + 0x15) == M8(0x2399881u + 0x144u * M8(0x2378c77u))) {
        MI32(0x2378c48u) = MI32(TICK);
    }
    if (M8(e + 0x15) != M8(0x2378c6cu)) {
        if (f4210e0(M8(0x2378c6cu), 0x13, 0) != 0) {
            f483320(0xb0, M8(e + 0x15), M8(e + 0x14), 0);
        }
    }
    cls = M8(e + 0x15);
    arg = M8(e + 0x14);
    cost = MI16(COST_TAB + 2 * (uint32_t)arg);
    if (M8(PLAYER(cls) + 0x78) == 0) {
        MI32(PLAYER(cls) + 0x08) += cost;
    } else {
        MI32(PLAYER(cls) + 0xc4) -= cost;
    }
    MI32(PLAYER(cls)) -= cost;
    M8(PLAYER(cls) + 0x91) = arg;
    MI16(PLAYER(cls) + 0x7e) = MI16(e + 0x16);
}

/* 0x40ac20: dispatch record param_1 by its kind (+0x0d); kind 0 handles the event by its value (+0x14).
   Tables at 0x5356f0 (stride 10), 0x535258, 0x535190 and the cell grid are used as flat addresses. */
void f40ac20(int32_t param_1) {
    uint32_t e = E(param_1);
    uint8_t cVar1 = M8(e + 0x0d);
    int16_t sVar2, sVar5;
    uint16_t uVar3, uVar4;
    uint32_t uVar6, uVar11;
    int32_t iVar8, iVar9;
    int32_t bVar7;
    if (cVar1 != 0) {
        if (cVar1 == 1) {
            f449510(param_1);
            return;
        }
        if (cVar1 == 2 || cVar1 == 3) {
            f412f50();
            return;
        }
        if (cVar1 == 6) {
            M8(0x239992cu + MI32(0x2378c77u) * 0x144u + M8(e + 0x14)) = 0xff;
        }
        return;
    }
    sVar2 = MI16(e + 0x14);
    if (sVar2 == 0x16 || sVar2 == 0x14 || sVar2 == 0x15) {
        MI32(0x4fe160u) = MI32(e + 0x08);
        MI16(0x23b4352u) = MI16(e + 0x1c);
        MI16(0x23b4356u) = MI16(e + 0x20);
        MI16(0x23b4354u) = MI16(e + 0x1e);
        MI32(0x23b4358u) = MI32(e + 0x18);
        MI16(0x23b4334u) = sVar2;
        f406540(0x23b4334u);
    }
    uVar6 = MI32(e + 0x18);
    bVar7 = 1;
    if (uVar6 == 0xffffffffu) {
        f43f790(param_1);
        return;
    }
    if ((uVar6 & 0xf00000u) == 0x100000u &&
        M8(0x535190u + (M16(0x237f4eeu + (M8(e + 0x1a) & 3u) * 0x160cu + (uVar6 & 0xffffu) * 0xcu) >> 10)) == 0) {
        bVar7 = 0;
    }
    if ((uVar6 & 0xc0000000u) != 0) {
        f43f790(param_1);
        return;
    }
    if (bVar7) {
        switch (sVar2) {
        case 1:
        case 0xf:
            iVar9 = MI16(e + 0x20);
            iVar8 = MI16(e + 0x1c);
            uVar11 = 0;
            f4491d0(iVar8, iVar9, uVar11);
            break;
        case 3:
            iVar9 = MI16(e + 0x20);
            iVar8 = MI16(e + 0x1c);
            uVar11 = 1;
            f4491d0(iVar8, iVar9, uVar11);
            break;
        case 10:
            iVar9 = MI16(e + 0x20);
            iVar8 = MI16(e + 0x1c);
            uVar11 = 0;
            f4491d0(iVar8, iVar9, uVar11);
            break;
        default:
            break;
        }
    }
    uVar3 = M16(0x5356f0u + (uint32_t)(sVar2 * 10) + 2);
    if (uVar3 != 0) {
        f430a80(MI16(e + 0x1c), MI16(e + 0x20), uVar3, uVar3 >> 1);
        if (M8(0x535258u + (uint32_t)sVar2) == 0) {
            sVar5 = MI16(e + 0x1c);
            uVar11 = 1;
        } else {
            sVar5 = MI16(e + 0x1c);
            uVar11 = 2;
        }
        uVar4 = M16(0x5356f0u + (uint32_t)(sVar2 * 10) + 2);
        f44d3a0(sVar5, MI16(e + 0x20), uVar4, uVar11);
    }
    f43f790(param_1);
}

/* 0x40cba0: clip a line to the 0..0x7f range and call f40cb30 for the visible part. */
void f40cba0(int32_t param_1, int32_t param_2, int32_t param_3, int32_t param_4) {
    int32_t iVar1, iVar2, iVar3, iVar4;
    if (param_3 != param_1) {
        if (param_3 < param_1) {
            iVar3 = param_2;
            iVar4 = param_1;
        } else {
            iVar3 = param_4;
            param_4 = param_2;
            iVar4 = param_3;
            param_3 = param_1;
        }
        if (param_3 < 0x80) {
            if (param_3 < 0) {
                if (iVar4 < 0) {
                    return;
                }
                param_4 = param_4 - ((iVar3 - param_4) * param_3) / (iVar4 - param_3);
                param_3 = 0;
            }
            if (0x7f < iVar4) {
                iVar2 = 0x7f - iVar4;
                iVar1 = param_3 - iVar4;
                iVar4 = 0x7f;
                iVar3 = iVar3 + ((param_4 - iVar3) * iVar2) / iVar1;
            }
            if (param_4 < 0) {
                if (iVar3 < 0) {
                    f40cb30(param_3, 0, iVar4, 0);
                    return;
                }
                iVar2 = iVar3 - param_4;
                iVar1 = (iVar4 - param_3) * param_4;
                param_4 = 0;
                iVar1 = param_3 - iVar1 / iVar2;
                f40cb30(param_3, 0, iVar1, 0);
                param_3 = iVar1;
            } else if (0x7f < param_4) {
                if (0x7f < iVar3) {
                    return;
                }
                iVar2 = 0x7f - param_4;
                iVar1 = iVar3 - param_4;
                param_4 = 0x7f;
                param_3 = param_3 + ((iVar4 - param_3) * iVar2) / iVar1;
            }
            if (iVar3 < 0) {
                iVar3 = iVar4 - ((param_3 - iVar4) * iVar3) / (param_4 - iVar3);
                f40cb30(iVar3, 0, iVar4, 0);
                f40cb30(param_3, param_4, iVar3, 0);
                return;
            }
            if (0x7f < iVar3) {
                iVar2 = 0x7f - iVar3;
                iVar1 = param_4 - iVar3;
                iVar3 = 0x7f;
                iVar4 = iVar4 + ((param_3 - iVar4) * iVar2) / iVar1;
            }
            f40cb30(param_3, param_4, iVar4, iVar3);
        }
    }
}

/* 0x40ce40: thiscall. Base destructor call, vtable store at this, then the keyboard reset. */
void f40ce40(uint32_t self) {
    f42d920(self);
    M32(self) = 0x4ed9e8;
    f40ceb0();
}

/* 0x40ce70: thiscall (scalar deleting destructor form). Bit 0 of the argument frees the object (0x4d2b68).
   The unwinding frame of the original is not modelled. */
void f40ce70(uint8_t param_1) {
    uint32_t self = 0;   /* this is still in ECX in the original: not modelled here, UNVERIFIED */
    f40ce90();
    if ((param_1 & 1) != 0) {
        f4d2b68(self);
    }
}

/* 0x40ce90: thiscall. Vtable store at this, then the base destructor. */
void f40ce90(void) {
    uint32_t self = 0;   /* this (ECX) not modelled: UNVERIFIED */
    M32(self) = 0x4ed9e8;
    f42d980(self);
}

/* 0x40ceb0: clear the input state tables and the keyboard state, except the two toggle keys 0x90 and 0x91. */
void f40ceb0(void) {
    uint8_t kb[256];
    int32_t i;
    for (i = 0; i < 0x40; i++) {
        M32(0x53c408u + 4u * (uint32_t)i) = 0;
    }
    host_GetKeyboardState(kb);
    for (i = 0; i < 0x100; i++) {
        M32(0x53be70u + 4u * (uint32_t)i) = 0;
    }
    for (i = 0; i < 0x40; i++) {
        M32(0x53c270u + 4u * (uint32_t)i) = 0;
    }
    for (i = 0; i < 0x100; i++) {
        if (i != 0x90 && i != 0x91) {
            kb[i] = 0;
        }
    }
    host_SetKeyboardState(kb);
}

/* 0x40cf20: load Data\Spieler.dat into 0x2399d40 (0xe60 bytes) if it exists; the unwinding frame is not modelled. */
void f40cf20(void) {
    int32_t iVar1;
    if (MI32(0x2191e80u) == 2 && M8(0x2399d40u) == 0x0a) {
        f4d2e04(M32(0x53736cu));
        return;
    }
    iVar1 = f4b8183(0x518f70u, 0x518f84u);
    if (iVar1 != 0) {
        f4b8019(0x2399d40u, 1, 0xe60u, iVar1);
        f4b7f9c(iVar1);
    }
    f4d2e04(0);   /* Ghidra shows no argument here: UNVERIFIED */
}

/* 0x40cfd0: read Data\Spieler.dat through the file helper and copy 0xe60 bytes to 0x2399d40. */
void f40cfd0(void) {
    uint32_t local_10 = M32(0x53736cu);   /* host-side CString object, not an arena value */
    int32_t iVar1;
    f4d0315(&local_10, 0x518f70u);
    iVar1 = f4b88ac(local_10, 0x8000);
    if (iVar1 != -1) {
        f4b866e((uint32_t)iVar1, 0x2399d40u, 0xe60u);
        f4b858e((uint32_t)iVar1);
    }
    f4d2e04(0);   /* Ghidra shows no argument here: UNVERIFIED */
}

/* 0x40d060: program start-up. Opens the archives, reads the message tables (phrases, pointers, tooltips)
   and fixes their pointers to arena addresses, reads the resolution list, and starts the game through
   f40d413. Returns 0 when the start-up fails. Exception unwinding is not modelled. */
#define F40D_FRAME 0x26e0000u   /* stands for the stack frame of 0x40d060 */
/* ORIGINAL BUG (docs/original-bugs.md, 0x40d060, seen): the phrase pointer loop runs to 0x5362bc, one entry past the 0xab0 bytes read, so the dword at 0x5362b8 also gets the buffer address added. */
uint32_t f40d060(void) {
    uint32_t dv, local_1c = 0, local_18 = 0, ppuVar3, ppuVar4;   /* local_18 is never set in Ghidra output: UNVERIFIED */
    int32_t iVar2, iVar7, iVar8, local_24;
    uint32_t piVar5;
    host_timeBeginPeriod(0);
    f40cb10();
    MI32(0x2191e64u) = (int32_t)f4a18b0(0x519040u);
    if (MI32(0x2191e64u) != 0) {
        MI32(0x2191e50u) = (int32_t)arc_CreateContainerEx(0x519038u, 1);
        if (MI32(0x2191e50u) != 0) {
            arc_AppendArchive(M32(0x2191e50u), 0x519028u);
        }
        f4a22d0(M32(0x2191e50u));
        f4a3b40();
        f4a1600();
        f40cfd0();
        f411af0();
        dv = host_timeGetTime();
        MI32(0x2378c40u) = (int32_t)(dv & 0xffff);
        f411ee0(M32(0x2378c40u));
        f4a21a0(M32(0x518e34u));
        f47eef0();
        iVar2 = (int32_t)arc_CreateFile(M32(0x2191e50u), 0x519014u);
        if (iVar2 != 0) {
            arc_Read((uint32_t)iVar2, 0x23854c0u, 0x1244fu);
            arc_ReleaseFile((uint32_t)iVar2);
        }
        iVar2 = (int32_t)arc_CreateFile(M32(0x2191e50u), 0x518ff8u);
        if (iVar2 != 0) {
            arc_Read((uint32_t)iVar2, 0x535808u, 0xab0u);
            arc_ReleaseFile((uint32_t)iVar2);
        }
        /* pointer table: each entry becomes an arena address (base 0x23854c0) */
        ppuVar3 = 0x535808u;
        do {
            ppuVar4 = ppuVar3 + 4;
            M32(ppuVar3) = 0x23854c0u + M32(ppuVar3);
            ppuVar3 = ppuVar4;
        } while (ppuVar4 < 0x5362bcu);
        iVar2 = (int32_t)arc_CreateFile(M32(0x2191e50u), 0x518fe0u);
        if (iVar2 != 0) {
            arc_Read((uint32_t)iVar2, 0x239be00u, 0x79eau);
            arc_ReleaseFile((uint32_t)iVar2);
        }
        iVar2 = (int32_t)arc_CreateFile(M32(0x2191e50u), 0x518fc4u);
        if (iVar2 != 0) {
            arc_Read((uint32_t)iVar2, 0x239b380u, 0x9f0u);
            arc_ReleaseFile((uint32_t)iVar2);
        }
        piVar5 = 0x239b384u;
        do {
            M32(piVar5 - 4) = 0x239be00u + M32(piVar5 - 4);
            M32(piVar5) = 0x239be00u + M32(piVar5);
            piVar5 += 8;
        } while (piVar5 < 0x239bd74u);
        iVar2 = f4a20b0();
        if (iVar2 != 0) {
            for (iVar2 = 0; iVar2 < 0xc; iVar2++) {
                M32(0x218fdccu + 4u * (uint32_t)iVar2) = 0;
            }
            iVar2 = f4a2000(&local_1c);
            iVar8 = 0;
            if (iVar2 == 0) {
                MI32(0x218fdccu) = 1;
            } else {
                local_24 = 0;
                if (0 < MI32(local_1c + 0x1000u)) {
                    do {
                        uint32_t a = (uint32_t)(MI32(local_1c + 0x1004u) + iVar8);
                        iVar2 = 0;
                        do {
                            if (MI32(0x51a644u + 4u * (uint32_t)iVar2) == MI32(a)) {
                                iVar7 = 0;
                                do {
                                    if (MI32(0x51a65cu + 4u * (uint32_t)iVar7) == MI32(a + 4) && iVar2 == iVar7) {
                                        if (MI32(a + 8) == 0x10) {
                                            MI32(0x218fdccu + 8u * (uint32_t)iVar2) = 1;
                                        } else if (MI32(a + 8) == 0x20) {
                                            MI32(0x218fdd0u + 8u * (uint32_t)iVar2) = 1;
                                        }
                                    }
                                    iVar7++;
                                } while (iVar7 < 6);
                            }
                            iVar2++;
                        } while (iVar2 < 6);
                        local_24++;
                        iVar8 += 0x14;
                    } while (local_24 < MI32(local_1c + 0x1000u));
                }
            }
            f411ce0(M32(0x51a640u));
            if (MI32(0x518e2cu) == 0x10) {
                iVar2 = MI32(0x218fdccu + 8u * (uint32_t)MI32(0x2191e74u));
            } else {
                iVar2 = MI32(0x218fdd0u + 8u * (uint32_t)MI32(0x2191e74u));
            }
            if (iVar2 == 0) {
                f411de0();
            }
            f411ce0(800);
            iVar2 = f42da40(M32(0x51a634u), M32(0x51a638u));
            if (iVar2 != 0) {
                MI32(0x53be54u) = (int32_t)M32(0x51a634u);
                MI32(0x53be58u) = (int32_t)M32(0x51a638u);
                MI32(0x53be5cu) = MI32(0x518e2cu);
                MI32(0x53be60u) = 0x55;
                iVar2 = f4a20d0(M32(local_18 + 0x1cu), M32(0x518e28u), 0, 0x53be54u);
                if (iVar2 != 0) {
                    f47db50();
                    f47db90();
                    f411ce0(0x280);
                    M32(F40D_FRAME - 0x14) = local_18;
                    M32(F40D_FRAME - 0x28) = 1;
                    M32(F40D_FRAME - 0x2c) = 0;
                    return f40d413(F40D_FRAME);
                }
            }
        }
        f49a2a0();
        f4a8510();
        f435730();
        f4a1990();
        if (MI32(0x2191e50u) != 0) {
            arc_ReleaseContainer(M32(0x2191e50u));
        }
        if (MI32(0x53c3acu) != 0) {
            f4d2b68(M32(0x53c3acu));
        }
        if (MI32(0x518e38u) == 0) {
            f4d2b68(M32(0x2399870u));
        }
    }
    f4d2e04(0);   /* Ghidra shows no argument here: UNVERIFIED */
    return 0;
}

/* 0x40d413  Ghidra FUN_0040d413: the game's main loop, from the point where the start-up screen is up to the
 * return of 0x40d060. The original is the rest of 0x40d060 after a catch block, so it works in that function's
 * stack frame: `ebp` is the arena address of the frame (locals at ebp-0x58..ebp-4; ebp-0x14 is the application
 * object). Returns 1 after the loop ends, 0 when the display cannot be set up again. Exception unwinding is not
 * modelled. L1 only. */
uint32_t AIM_INIT_LIBRARY(), f401850(), f411f20(), f4126a0(), f412a10(), f414010(), f4283b0(), f4290b0(), f42a080(), f42a490(), f42d600(), f42d9b0(), f42ed20(), f4307a0(), f431ae0(), f435a60(), f435d60(), f435ea0(), f436100(), f436230(), f436310(), f436330(), f437ed0(), f438370(), f4386c0(), f4388f0(), f438ae0(), f438b70(), f438c10(), f438d00(), f438f20(), f439400(), f439a10(), f439a70(), f43d1c0(), f43e050(), f44e850(), f464490(), f4658b0(), f465d00(), f466d40(), f471af0(), f477f30(), f47d140(), f47db70(), f47ec10(), f47f2a0(), f480e50(), f481930(), f487060(), f487080(), f498c70(), f498c90(), f499280(), f499450(), f499620(), f499d30(), f49a270(), f49ad40(), f49aeb0(), f49aff0(), f49b060(), f49b0c0(), f49b0e0(), f49b110(), f49b710(), f49b7e0(), f49c890(), f49c8f0(), f49c980(), f49c9f0(), f49cab0(), f49cae0(), f49cb90(), f49d420(), f49d7c0(), f49d8a0(), f49d960(), f49d9a0(), f49d9f0(), f49dff0(), f49e1c0(), f49e3d0(), f49e520(), f4a0510(), f4a1f80(), f4a20e0(), f4a2620(), f4a2720(), f4a2730(), f4a3dc0(), f4a3f20(), f4a4030(), f4a7f30(), f4a8210(), f4a8220(), f4a83b0(), f4a84a0(), f4a9010(), f4d2b3f();   /* callees of the main loop */
void f4b8b92(uint8_t *buf, uint32_t fmt, ...);
#define DAT_00518de0 (*(int32_t *)(arena + 0x518de0))
#define DAT_00518e28 (*(int32_t *)(arena + 0x518e28))
#define DAT_00518e2c (*(int32_t *)(arena + 0x518e2c))
#define DAT_00518e34 (*(int32_t *)(arena + 0x518e34))
#define DAT_00518e38 (*(int32_t *)(arena + 0x518e38))
#define DAT_0051a62c (*(int32_t *)(arena + 0x51a62c))
#define DAT_0051a630 (*(int32_t *)(arena + 0x51a630))
#define DAT_0051a634 (*(int32_t *)(arena + 0x51a634))
#define DAT_0051a638 (*(int32_t *)(arena + 0x51a638))
#define DAT_0051a63c (*(int32_t *)(arena + 0x51a63c))
#define DAT_0051a640 (*(int32_t *)(arena + 0x51a640))
#define DAT_0051a674 (*(int32_t *)(arena + 0x51a674))
#define DAT_0051a834 (*(int32_t *)(arena + 0x51a834))
#define DAT_0051a838 (*(int32_t *)(arena + 0x51a838))
#define DAT_0052bbcc (*(float *)(arena + 0x52bbcc))
#define DAT_0052e0b8 (*(int16_t *)(arena + 0x52e0b8))
#define DAT_0052e0ba (*(int16_t *)(arena + 0x52e0ba))
#define DAT_0052e0bc (*(int32_t *)(arena + 0x52e0bc))
#define DAT_0052f078 (*(int32_t *)(arena + 0x52f078))
#define DAT_0052f080 (*(int32_t *)(arena + 0x52f080))
#define DAT_00534e84 (*(signed char *)(arena + 0x534e84))
#define DAT_00534e99 (*(signed char *)(arena + 0x534e99))
#define DAT_00535ff4 (*(int32_t *)(arena + 0x535ff4))
#define DAT_005362a4 (*(int32_t *)(arena + 0x5362a4))
#define DAT_005362a8 (*(int32_t *)(arena + 0x5362a8))
#define DAT_005362ac (*(int32_t *)(arena + 0x5362ac))
#define DAT_005364b7 (*(signed char *)(arena + 0x5364b7))
#define DAT_005364f7 (*(uint8_t *)(arena + 0x5364f7))
#define DAT_0053736c (*(int32_t *)(arena + 0x53736c))
#define DAT_0053be54 (*(int32_t *)(arena + 0x53be54))
#define DAT_0053be58 (*(int32_t *)(arena + 0x53be58))
#define DAT_0053be5c (*(int32_t *)(arena + 0x53be5c))
#define DAT_0053be60 (*(int32_t *)(arena + 0x53be60))
#define DAT_0053be68 (*(float *)(arena + 0x53be68))
#define DAT_0053be6c (*(float *)(arena + 0x53be6c))
#define DAT_0053c374 (*(int32_t *)(arena + 0x53c374))
#define DAT_0053c378 (*(int32_t *)(arena + 0x53c378))
#define DAT_0053c380 (*(int32_t *)(arena + 0x53c380))
#define DAT_0053c384 (*(int32_t *)(arena + 0x53c384))
#define DAT_0053c388 (*(float *)(arena + 0x53c388))
#define DAT_0053c38c (*(int32_t *)(arena + 0x53c38c))
#define DAT_0053c3ac (*(int32_t *)(arena + 0x53c3ac))
#define DAT_0218f07c (*(float *)(arena + 0x218f07c))
#define DAT_0218fdcc (*(int32_t *)(arena + 0x218fdcc))
#define DAT_0218fdd0 (*(int32_t *)(arena + 0x218fdd0))
#define DAT_02191e50 (*(int32_t *)(arena + 0x2191e50))
#define DAT_02191e74 (*(int32_t *)(arena + 0x2191e74))
#define DAT_02191e80 (*(int32_t *)(arena + 0x2191e80))
#define DAT_02191e84 (*(int32_t *)(arena + 0x2191e84))
#define DAT_021e7148 (*(int32_t *)(arena + 0x21e7148))
#define DAT_021e7154 (*(int32_t *)(arena + 0x21e7154))
#define DAT_02219b0c (*(uint8_t *)(arena + 0x2219b0c))
#define DAT_02219b98 (*(signed char *)(arena + 0x2219b98))
#define DAT_0221cb6c (*(int32_t *)(arena + 0x221cb6c))
#define DAT_0221d364 (*(int32_t *)(arena + 0x221d364))
#define DAT_0221d368 (*(int32_t *)(arena + 0x221d368))
#define DAT_0221d384 (*(int32_t *)(arena + 0x221d384))
#define DAT_0221d388 (*(int32_t *)(arena + 0x221d388))
#define DAT_0221d38c (*(int32_t *)(arena + 0x221d38c))
#define DAT_0221d390 (*(int32_t *)(arena + 0x221d390))
#define DAT_0221d3ac (*(int32_t *)(arena + 0x221d3ac))
#define DAT_02378c40 (*(int32_t *)(arena + 0x2378c40))
#define DAT_02378c44 (*(signed char *)(arena + 0x2378c44))
#define DAT_02378c46 (*(signed char *)(arena + 0x2378c46))
#define DAT_02378c47 (*(signed char *)(arena + 0x2378c47))
#define DAT_02378c54 (*(int32_t *)(arena + 0x2378c54))
#define DAT_02378c58 (*(int32_t *)(arena + 0x2378c58))
#define DAT_02378c6c (*(int32_t *)(arena + 0x2378c6c))
#define DAT_02378c75 (*(signed char *)(arena + 0x2378c75))
#define DAT_02378c76 (*(signed char *)(arena + 0x2378c76))
#define DAT_02378c77 (*(signed char *)(arena + 0x2378c77))
#define DAT_02378c7c (*(int32_t *)(arena + 0x2378c7c))
#define DAT_02378ca0 (*(uint8_t *)(arena + 0x2378ca0))
#define DAT_02378ca2 (*(signed char *)(arena + 0x2378ca2))
#define DAT_0237f49b (*(uint8_t *)(arena + 0x237f49b))
#define DAT_02380a1c (*(uint8_t *)(arena + 0x2380a1c))
#define DAT_02380a1d (*(signed char *)(arena + 0x2380a1d))
#define DAT_02398720 (*(int32_t *)(arena + 0x2398720))
#define DAT_02399870 (*(uint32_t *)(arena + 0x2399870))
#define DAT_02399880 (*(uint8_t *)(arena + 0x2399880))
#define DAT_0239992c (*(uint8_t *)(arena + 0x239992c))
#define DAT_02399975 (*(signed char *)(arena + 0x2399975))
#define DAT_023999c4 (*(int32_t *)(arena + 0x23999c4))
#define DAT_023999c5 (*(uint8_t *)(arena + 0x23999c5))
#define DAT_02399b08 (*(uint8_t *)(arena + 0x2399b08))
#define DAT_02399dfc (*(uint8_t *)(arena + 0x2399dfc))
#define DAT_0239ab9a (*(uint8_t *)(arena + 0x239ab9a))
#define DAT_023a3839 (*(signed char *)(arena + 0x23a3839))
#define DAT_023a383f (*(uint8_t *)(arena + 0x23a383f))
uint32_t f40d413(uint32_t ebp)
{
  char cVar1;
  uint32_t DVar2;
  int iVar3;
  int iVar4;
  uint32_t uVar5;
  int iVar6;
  uint32_t pcVar7;
  int iVar8;
  uint32_t puVar10;
  int bVar11;
  
  *(uint32_t *)(arena + (int32_t)ebp + -4) = 0;
  AIM_INIT_LIBRARY();
  f431ae0();
  DVar2 = host_timeGetTime();
  DAT_02378c40 = DVar2 & 0xffff;
  f411ee0(DAT_02378c40);
  f487060();
  DAT_02378c7c = 0;
  DAT_0051a674 = 1;
  f49a270();
  f49d960();
  f466d40();
  f499620();
  f499280();
  f481930();
  while (DAT_0053c374 == 0) {
    f40ceb0();
    DAT_0221d3ac = 0;
    bVar11 = DAT_00534e99 == '\x01';
    DAT_0052f080 = 20000;
    *(uint32_t *)(arena + (int32_t)ebp + -0x20) = 0;
    iVar4 = DAT_0051a63c;
    if (bVar11) {
      if (DAT_0051a63c != DAT_0051a634) {
        *(uint8_t *)(arena + (int32_t)ebp + -4) = 7;
        f411ce0(iVar4);
        *(uint32_t *)(arena + (int32_t)ebp + -4) = 0;
        f4a20e0();
        iVar4 = *(int *)(arena + (int32_t)ebp + -0x14);
        iVar3 = f42da40(DAT_0051a634,DAT_0051a638);
        if (iVar3 == 0) goto LAB_0040e576;
        DAT_0053be54 = DAT_0051a634;
        DAT_0053be58 = DAT_0051a638;
        DAT_0053be5c = DAT_00518e2c;
        DAT_0053be60 = 0x55;
        iVar4 = f4a20d0(*(uint32_t *)(arena + iVar4 + 0x1c),DAT_00518e28,0,0x53be54);
        if (iVar4 == 0) goto LAB_0040e576;
      }
      if (*(int *)(arena + (int32_t)ebp + -0x28) == 1) {
        if (DAT_0221d364 == 0) {
          DAT_023a3839 = '\0';
          f435ea0();
        }
        f47db90();
        f47db70();
        *(uint32_t *)(arena + (int32_t)ebp + -0x28) = 0;
      }
      f4a7f30(0x1c);
      f4a8210();
      *(uint32_t *)(arena + (int32_t)ebp + -0x20) = 1;
      f435a60();
      f498c70();
      if (*(int *)(arena + (int32_t)ebp + -0x2c) == 0) {
        DAT_023a383f = 3;
        f483460(0);
        *(uint32_t *)(arena + (int32_t)ebp + -0x2c) = 1;
      }
      if ((DAT_0221d364 != 0) && (DAT_02378c7c == 0)) {
        DAT_0052e0b8 = 0x1299;
        DAT_0052e0ba = 0x1298;
        DAT_02191e80 = 2;
        if (DAT_0221d364 == 1) {
          iVar4 = f49ad40();
          if (iVar4 == 0) {
            DAT_021e7154 = 1;
          }
          else {
            DAT_021e7148 = DAT_005362a8;
LAB_0040d661:
            DAT_0221d364 = 0;
LAB_0040d66d:
            DAT_0052e0b8 = 0x1311;
            DAT_0052e0ba = 0x1310;
            DAT_0051a834 = 300;
            DAT_0051a838 = 100;
            f498cc0(0xf);
          }
        }
        else if (DAT_0221d364 == 2) {
          iVar4 = f49aeb0();
          if (iVar4 != 0) {
            DAT_021e7148 = DAT_005362ac;
            goto LAB_0040d661;
          }
          DAT_021e7154 = 0;
          DAT_0221d368 = 1;
          DAT_0221cb6c = DAT_0052e0bc;
          iVar4 = f49b110(0);
          if (iVar4 == 1) {
            f49b060();
            DAT_02378c7c = 0;
            DAT_02191e80 = 2;
            DAT_021e7148 = DAT_005362a4;
            goto LAB_0040d66d;
          }
          f42ed20();
        }
        f49dff0();
      }
      if (DAT_0221d38c == 1) {
        if (DAT_02378c7c == 1) {
          f49aff0();
        }
        else if (DAT_02378c7c == 2) {
          DAT_0051a834 = 300;
          DAT_0051a838 = 100;
          DAT_021e7148 = DAT_00535ff4;
          f498cc0(0xf);
          f49b060();
        }
        DAT_0221d38c = 0;
      }
      if (DAT_02378c7c != 0) {
        f498cc0(0xd);
        f499450();
      }
      if (DAT_02378c7c == 1) {
        f49b0c0();
      }
      do {
        if ((DAT_0053c374 != 0) || (DAT_00534e99 != '\x01')) goto LAB_0040d773;
        f42d9b0();
        f40e900(0);
        f43d1c0(0xff);
        if ((DAT_02219b0c & 1) != 0) {
          f499d30();
        }
        f412a10();
      } while (DAT_02378c47 == '\0');
      DAT_0053c374 = 1;
LAB_0040d773:
      
      DAT_0051a630 = 0;
      DAT_0053c388 = 0.0;
      do {
        f42d9b0();
        f40e900(0);
        iVar4 = (int32_t)((double)MF(0x53c388) * (double)MF(0x4edab4));
        f43d1c0(0xff - iVar4);
        iVar4 = (int32_t)((double)MF(0x53c388) * (double)MF(0x4edab4));
        f4a8220((int)((0xff - iVar4) * (uint32_t)DAT_0239ab9a) / 0xff);
        DAT_0053c388 = DAT_0053be6c + DAT_0053c388;
        host_Sleep(10);
      } while (DAT_0053c388 < 1.0);
      f43d1c0(0);
      f4a8220(0);
      f435d60();
      DAT_0051a630 = 1;
      f411860();
      if (DAT_02378c7c == 1) {
        f49b0e0();
      }
    }
    else {
      
    }
    if (DAT_02378c7c != 0) {
      f471af0();
      f499280();
    }
    if ((DAT_02378c75 < '\x05') &&
       (DAT_023a3839 = M8(0x5364f7 + DAT_02378c75 * 8 + DAT_02378c76), DAT_023a3839 != '\0'))
    {
      f435ea0();
      f436100();
      f40e900(0);
      DAT_0053c388 = 0.0;
      do {
        f42d9b0();
        f40e900(0);
        uVar5 = (int32_t)((double)MF(0x53c388) * (double)MF(0x4edab4));
        f436230(uVar5);
        DAT_0053c388 = DAT_0053be6c + DAT_0053c388;
        if ((DAT_02219b0c & 1) != 0) {
          DAT_0053c388 = DAT_0053c388 + 10.0;
        }
        host_Sleep(10);
      } while (DAT_0053c388 < 1.0);
      DAT_0053c388 = 0.0;
      do {
        f42d9b0();
        f40e900(0);
        f436230(0xff);
        DAT_0053c388 = DAT_0053be6c + DAT_0053c388;
        if ((DAT_02219b0c & 1) != 0) {
          DAT_0053c388 = DAT_0053c388 + 10.0;
        }
        host_Sleep(10);
      } while (DAT_0053c388 < 5.0);
      DAT_0053c388 = 0.0;
      do {
        f42d9b0();
        f40e900(0);
        iVar4 = (int32_t)((double)MF(0x53c388) * (double)MF(0x4edab4));
        f436230(0xff - iVar4);
        DAT_0053c388 = DAT_0053be6c + DAT_0053c388;
        host_Sleep(10);
      } while (DAT_0053c388 < 1.0);
      f436230(0);
      f436310();
    }
    f40ceb0();
    DAT_02378ca0 = 0;
    f407620();
    f401850();
    DAT_0053c3ac = f4d2b3f(0x8000);
    DAT_02399870 = f4d2b3f(0x1000);
    DAT_00518e38 = 0;
    puVar10 = DAT_02399870;
    for (iVar4 = 0x400; iVar4 != 0; iVar4 = iVar4 + -1) {
      M32(puVar10) = 0;
      puVar10 = puVar10 + 4;
    }
    DAT_02378c77 = '\0';
    DAT_0052f080 = 60000;
    if (DAT_02378c7c == 2) {
      DAT_02378c75 = '\a';
      cVar1 = f465d00();
      DAT_02378c76 = cVar1 + '\x01';
      DAT_02378c77 = '\0';
      DAT_02378ca2 = f465d00();
    }
    else {
      if (DAT_02378c7c == 1) {
        DAT_02378c75 = '\a';
        cVar1 = f465d00();
        DAT_02378c76 = cVar1 + '\x01';
      }
      DAT_02378c77 = '\0';
      if (DAT_02378c75 == '\b') {
        if (DAT_02378c76 != '\x05') goto LAB_0040dac8;
        uVar5 = 1;
        iVar4 = f465d00(1);
        iVar3 = (int)DAT_02378c75;
        iVar4 = iVar4 + 1;
      }
      else if ((DAT_02378c75 == '\x05') && ('\b' < DAT_02378c76)) {
        uVar5 = 1;
        iVar4 = f465d00(1);
        iVar4 = iVar4 + 1;
        iVar3 = 8;
      }
      else {
LAB_0040dac8:
        iVar4 = (int)DAT_02378c76;
        iVar3 = (int)DAT_02378c75;
        uVar5 = 1;
      }
      f4b8b92(arena + ebp - 0x58,0x518fa4,iVar3,iVar4,uVar5);
      iVar4 = arc_CreateFile(DAT_02191e50,(int32_t)ebp + -0x58);
      if (iVar4 != 0) {
        arc_Read(iVar4,0x2399880 + DAT_02378c77 * 0x144,0x144);
        arc_ReleaseFile(iVar4);
        f42d600(0);
      }
      if (('\0' < DAT_02378c75) && (DAT_02378c75 < '\x06')) {
        if (M8(0x5364b7 + DAT_02378c75 * 8 + DAT_02378c76) != '\0') {
          f4b8b92(arena + ebp - 0x58,0x518fa4,(int)DAT_02378c75,
                       (int)DAT_02378c76,DAT_02378c77 + 2);
          iVar4 = arc_CreateFile(DAT_02191e50,(int32_t)ebp + -0x58);
          if (iVar4 != 0) {
            arc_Read(iVar4,0x23999c4 + DAT_02378c77 * 0x144,0x144);
            arc_ReleaseFile(iVar4);
            f42d600(1);
          }
        }
      }
      if (DAT_02378c7c == 1) {
        f49c890();
LAB_0040dc01:
        if ((DAT_02378c75 == '\b') && (DAT_02378c76 != '\x05')) {
LAB_0040dc13:
          f42a080();
        }
      }
      else {
        if (DAT_02378c75 == '\b') {
          if (DAT_02378c76 == '\x05') {
LAB_0040dbe1:
            f49d9f0();
            DAT_02378c6c = (int)DAT_02219b98;
            DAT_023999c5 = DAT_02219b98;
            M8(0x2399881) = DAT_02219b98;
            f477f30();
            goto LAB_0040dc01;
          }
          goto LAB_0040dc13;
        }
        if (DAT_02378c75 != '\x05') goto LAB_0040dc01;
        if ('\b' < DAT_02378c76) goto LAB_0040dbe1;
      }
      M32(ebp - 0x1c) = DAT_0053736c;
      iVar4 = DAT_02378c7c;
      *(uint8_t *)(arena + (int32_t)ebp + -4) = 9;
      if (iVar4 != 2) {
        iVar4 = 0;
        puVar10 = 0x2398720;
        do {
          f4d0315((uint32_t *)(arena + ebp - 0x1c), 0x518f88,
                       M8(0x239992c + DAT_02378c77 * 0x144 + iVar4));
          iVar3 = arc_CreateFile(DAT_02191e50,*(uint32_t *)(arena + (int32_t)ebp + -0x1c));
          if (iVar3 == 0) {
            M32(puVar10) = 0xffffffff;
          }
          else {
            arc_Read(iVar3,puVar10,0x400);
            arc_ReleaseFile(iVar3);
          }
          puVar10 = puVar10 + 0x400;
          iVar4 = iVar4 + 1;
        } while ((int)puVar10 < 0x2399720);
        f480e50();
        f42a490();
      }
      *(uint8_t *)(arena + (int32_t)ebp + -4) = 0;
      f4d2e04(ebp - 0x1c);
    }
    if (DAT_0053c374 != 0) goto LAB_0040e869;
    DAT_0053c38c = 0;
    if (DAT_02378c7c != 0) {
      f49b710();
      if (DAT_02378c7c == 1) {
        f49c9f0();
      }
      else if (DAT_02378c7c == 2) {
        f49cab0();
      }
    }
    f4a7f30(*(uint8_t *)(arena + 0x2399880 + DAT_02378c77 * 0x144));
    f4126a0();
    if (DAT_0053c374 != 0) goto LAB_0040e869;
    if (DAT_0051a640 != DAT_0051a634) {
      f4a20e0();
      iVar4 = DAT_0051a640;
      *(uint8_t *)(arena + (int32_t)ebp + -4) = 10;
      f411ce0(iVar4);
      iVar4 = DAT_00518e2c;
      *(uint32_t *)(arena + (int32_t)ebp + -4) = 0;
      if (iVar4 == 0x10) {
        iVar4 = M32(0x218fdcc + DAT_02191e74 * 8);
      }
      else {
        iVar4 = M32(0x218fdd0 + DAT_02191e74 * 8);
      }
      if (iVar4 == 0) {
        f411de0();
      }
      iVar4 = f42da40(DAT_0051a634,DAT_0051a638);
      if (iVar4 == 0) goto LAB_0040e576;
      DAT_0053be58 = DAT_0051a638;
      DAT_0053be54 = DAT_0051a634;
      DAT_0053be5c = DAT_00518e2c;
      DAT_0053be60 = 0x55;
      iVar4 = f4a20d0(*(uint32_t *)(arena + *(int *)(arena + (int32_t)ebp + -0x14) + 0x1c),DAT_00518e28,0,
                           0x53be54);
      if (iVar4 == 0) goto LAB_0040e576;
    }
    f43e050(*(uint32_t *)(arena + (int32_t)ebp + -0x20));
    if (DAT_0053c374 != 0) goto LAB_0040e869;
    if ((DAT_0051a62c != 0) && (iVar4 = f4a2720(), iVar4 != 0)) {
      f4a2730();
      f4a2620();
      f4a1f80(1);
    }
    f40ceb0();
    if (DAT_02378c7c == 0) {
      DVar2 = host_timeGetTime();
      DAT_0221d390 = DVar2 & 0xffff;
    }
    f411ee0(DAT_0221d390);
    f47ec10();
    f47d140();
    f411f20(DAT_0053c3ac);
    f4a0510();
    f4d2b68(DAT_02399870);
    DAT_00518e38 = 1;
    f4d2b68(DAT_0053c3ac);
    DAT_0053c3ac = 0;
    if (((DAT_02378c7c != 0) || (DAT_02378c75 == '\x05')) ||
       ((DAT_02378c75 == '\b' && (DAT_02378c76 == '\x05')))) {
      f438370();
      pcVar7 = 0x2219b98;
      do {
        if ((signed char)M8(pcVar7) != -1) {
          iVar4 = (signed char)M8(pcVar7) * 0x160c;
          M8(0x2380a1c + iVar4) = M8(pcVar7 + 1);
          if (-1 < (signed char)M8(pcVar7 + 4)) {
            M8(0x237f49b + iVar4) = M8(0x2399dfc + (signed char)M8(pcVar7 + 4));
          }
        }
        pcVar7 = pcVar7 + 0x48;
      } while ((int)pcVar7 < 0x2219cb8);
    }
    f4a21a0(DAT_00518e34);
    f436330(*(uint8_t *)(arena + 0x2399880 + DAT_02378c77 * 0x144));
    f4a3f20();
    f498c90(0xd8,0);
    DAT_00534e84 = '\0';
    f47f2a0();
    if (DAT_02378c7c != 0) {
      DAT_02191e84 = 1;
    }
    if (DAT_0221d38c == 0) {
      f439a10();
      DAT_0053c378 = 0;
      DAT_0053be68 = 0.0;
      DAT_0053be6c = 0.0;
      DAT_0053c384 = 0;
      DAT_0053c380 = 0;
      f4a9010();
      f4307a0();
      f439400();
      f4079a0();
      f414010();
      f464490();
      f44e850();
      f40cb10();
      f412a10();
      f498cc0(2);
      f439a70(0xff);
      DAT_02378c54 = DAT_02378c54 + 1;
    }
    DAT_02378ca0 = 1;
    if ((DAT_02378c75 < '\x01') || ('\x04' < DAT_02378c75)) {
      if (DAT_02378c75 == '\x05') {
        if (DAT_02378c76 < '\t') goto LAB_0040e061;
        uVar5 = 0x12;
      }
      else if (((DAT_02378c75 == '\a') || (DAT_02378c75 == '\b')) && (DAT_02378ca2 == '\0')) {
        uVar5 = 4;
      }
      else {
LAB_0040e061:
        uVar5 = 2;
      }
    }
    else {
      uVar5 = 0x12;
    }
    f498cc0(uVar5);
    if (DAT_02378c7c != 0) {
      DAT_0221d388 = DAT_0052f078;
      if (DAT_02378c7c == 1) {
        f49cae0();
      }
      else if (DAT_02378c7c == 2) {
        f49cb90();
      }
      DAT_02378c6c = (int)(signed char)M8(0x2219b98 + DAT_0221d384 * 0x48);
    }
    DAT_0053c384 = 0;
    DAT_0053c378 = 0;
    f40e900(1);
    while ((DAT_0053c374 == 0 && (DAT_00534e84 == '\0'))) {
      if (DAT_0221d38c != 0) goto LAB_0040e44c;
      if (DAT_02378c7c != 0) {
        f49d420();
      }
      iVar3 = DAT_0053c384;
      iVar4 = DAT_00518de0;
      DAT_0053c384 = DAT_0053c384 + DAT_0053c378;
      iVar6 = DAT_0053c384 / DAT_00518de0;
      iVar8 = DAT_0053c384 % DAT_00518de0;
      *(float *)(arena + (int32_t)ebp + -0x20) = (float)DAT_00518de0;
      *(int *)(arena + (int32_t)ebp + -0x30) = iVar8;
      iVar3 = iVar3 / iVar4;
      DAT_0053be68 = (float)*(int *)(arena + (int32_t)ebp + -0x30) / *(float *)(arena + (int32_t)ebp + -0x20);
      iVar6 = iVar6 - iVar3;
      if (((DAT_02378c7c != 0) && (DAT_02378c7c == 2)) && (DAT_0053c38c == 0)) {
        if ((int)(DAT_02378c54 + iVar6) < (int)DAT_0221d388) {
          iVar8 = DAT_0221d388 + DAT_0052f078 * -2;
          if (iVar8 <= (int)(DAT_02378c54 + iVar6)) goto LAB_0040e1b8;
          DAT_0053c384 = iVar8 * iVar4 + -1;
          iVar3 = (DAT_0221d388 + DAT_0052f078 * -2) - iVar3;
          *(int *)(arena + (int32_t)ebp + -0x30) = DAT_0053c384 % iVar4;
          iVar4 = *(int *)(arena + (int32_t)ebp + -0x30);
        }
        else {
          DAT_0053c384 = iVar4 * DAT_0221d388 + -1;
          iVar3 = DAT_0221d388 - iVar3;
          *(int *)(arena + (int32_t)ebp + -0x30) = DAT_0053c384 % iVar4;
          iVar4 = *(int *)(arena + (int32_t)ebp + -0x30);
        }
        iVar6 = iVar3 + -1;
        DAT_0053be68 = (float)iVar4 / *(float *)(arena + (int32_t)ebp + -0x20);
      }
LAB_0040e1b8:
      DAT_0053c380 = iVar6;
      if ((0x20 < (int)DAT_02378c54) && (DAT_02378c46 == '\0')) {
        f4a8210();
        if (DAT_02378c75 == '\x06') {
          f4658b0(DAT_02378c76 * 0x2c + -0x2c);
        }
        DAT_02378c46 = '\x01';
      }
      if (0 < iVar6) {
        do {
          if (DAT_02378c44 == '\0') {
            if ((DAT_02378c7c == 1) && (DAT_02378c54 == DAT_0221d388)) {
              f49d420();
            }
            f4a9010();
            f4307a0();
            f439400();
            f4079a0();
            f414010();
            if ((DAT_00534e84 != '\0') && (DAT_02378c7c == 1)) {
              f49d9a0();
            }
            f464490();
            if (DAT_02378c7c != 0) {
              f49b7e0();
              if ((DAT_02378c54 & 0x1f) == 0) {
                if (DAT_02378c7c == 1) {
                  f49c8f0();
                }
                else {
                  f49c980();
                }
              }
              if ((DAT_02378c54 & 0xf) == 0) {
                if (DAT_02378c7c == 1) {
                  f49d8a0();
                }
                else {
                  f49d7c0();
                }
              }
            }
            DAT_02378c54 = DAT_02378c54 + 1;
            if (0x13f < (int)DAT_02378c54) {
              DAT_0052f080 = 20000;
            }
            if ((M8(0x2399975 + DAT_02378c77 * 0x144) == '\0') ||
               (M8(0x2399975 + DAT_02378c77 * 0x144) == '\x04')) {
              DAT_02378c58 = DAT_02378c58 + 1;
            }
          }
          iVar6 = iVar6 + -1;
        } while (iVar6 != 0);
      }
      f4a3dc0();
      f44e850();
      f40cb10();
      f412a10();
      f439a70(0xff);
      f4115a0();
      f40e970();
      if ((DAT_02219b0c & 1) != 0) {
        f499d30();
      }
      f40e900(0);
      f42d9b0();
    }
    if (DAT_0221d38c == 0) {
      DAT_0053c388 = 0.0;
      DAT_0051a630 = 0;
      do {
        f42d9b0();
        f40e900(0);
        iVar4 = (int32_t)((double)MF(0x53c388) * (double)MF(0x4edab4));
        f439a70(0xff - iVar4);
        iVar4 = (int32_t)((double)MF(0x53c388) * (double)MF(0x4edab4));
        f4a8220((int)((0xff - iVar4) * (uint32_t)DAT_0239ab9a) / 0xff);
        iVar4 = (int32_t)((double)MF(0x53c388) * (double)MF(0x4edab4));
        f4a84a0((int)((0xff - iVar4) * (uint32_t)DAT_0239ab9a) / 0xff);
        DAT_0053c388 = DAT_0053be6c + DAT_0053c388;
      } while (DAT_0053c388 < 1.0);
      f439a70(0);
    }
LAB_0040e44c:
    f4a8220(0);
    f4a84a0(0);
    f4a83b0();
    f437ed0();
    f4a4030();
    DAT_0051a630 = 1;
    if (((DAT_0053c374 == 0) && (DAT_00534e84 != '\x02')) && (DAT_0221d38c == 0)) {
      if (((DAT_02378c75 < '\x05') && (DAT_02378c76 == '\b')) &&
         (M8(0x2380a1d + DAT_02378c6c * 0x160c) == '\x01')) {
        DAT_023a3839 = DAT_02378c75 + '\t';
        f435ea0();
      }
      iVar4 = DAT_0051a63c;
      if (DAT_0051a63c != DAT_0051a634) {
        *(uint8_t *)(arena + (int32_t)ebp + -4) = 0xc;
        f411ce0(iVar4);
        *(uint32_t *)(arena + (int32_t)ebp + -4) = 0;
        f4a20e0();
        iVar4 = f42da40(DAT_0051a634,DAT_0051a638);
        if (iVar4 == 0) {
LAB_0040e576:
          f487080();
          f49a2a0();
          f4a8510();
          f435730();
          f4a1990();
          if (DAT_02191e50 != 0) {
            arc_ReleaseContainer(DAT_02191e50);
          }
          if (DAT_0053c3ac != 0) {
            f4d2b68(DAT_0053c3ac);
          }
          if (DAT_00518e38 == 0) {
            f4d2b68(DAT_02399870);
          }
          *(uint32_t *)(arena + (int32_t)ebp + -4) = 0xffffffff;
          f4d2e04(ebp - 0x24);
          return 0;
        }
        DAT_0053be58 = DAT_0051a638;
        DAT_0053be54 = DAT_0051a634;
        DAT_0053be5c = DAT_00518e2c;
        DAT_0053be60 = 0x55;
        iVar4 = f4a20d0(*(uint32_t *)(arena + *(int *)(arena + (int32_t)ebp + -0x14) + 0x1c),DAT_00518e28,0,
                             0x53be54);
        if (iVar4 == 0) goto LAB_0040e576;
      }
      if (DAT_02378c7c == 0) {
        f49e520();
      }
      else if (DAT_02378c7c == 1) {
        f49e3d0();
      }
      else if (DAT_02378c7c == 2) {
        f49e1c0();
      }
      f4386c0();
      f40e900(0);
      DAT_0218f07c = 0.0;
      while ((DAT_0053c374 == 0 && (DAT_0218f07c < 7.0))) {
        f42d9b0();
        f40e900(0);
        DAT_0218f07c = DAT_0218f07c + DAT_0053be6c;
        f4388f0();
        if ((DAT_02219b0c & 1) != 0) {
          DAT_0218f07c = DAT_0218f07c + 7.0;
        }
        if ((DAT_02378c7c != 0) && (DAT_0221d38c == 0)) {
          f49d420();
        }
      }
      DAT_00534e84 = '\x03';
      f4283b0();
      f4290b0();
      while (((DAT_0053c374 == 0 && (DAT_00534e84 == '\x03')) && (0.0 < DAT_0052bbcc))) {
        f42d9b0();
        f40e900(0);
        DAT_0218f07c = DAT_0218f07c + DAT_0053be6c;
        f438ae0();
        if ((DAT_02219b0c & 1) != 0) {
          f499d30();
        }
        if ((DAT_02378c7c != 0) && (DAT_0221d38c == 0)) {
          f49d420();
        }
      }
      f438b70();
      if (DAT_0052bbcc <= 0.0) {
        DAT_00534e99 = '\x01';
        DAT_02378c76 = '\0';
        DAT_02378c77 = '\0';
        DAT_00534e84 = '\x01';
      }
      if ((DAT_02399b08 & 3) != 0) {
        f438c10();
        f4a7f30(0x1d);
        f4a8210();
        while ((DAT_0053c374 == 0 && (DAT_0218f07c < 10.0))) {
          f42d9b0();
          f40e900(0);
          DAT_0218f07c = DAT_0218f07c + DAT_0053be6c;
          f438d00();
          if ((DAT_02219b0c & 1) != 0) {
            DAT_0218f07c = DAT_0218f07c + 10.0;
          }
          if ((DAT_02378c7c != 0) && (DAT_0221d38c == 0)) {
            f49d420();
          }
        }
        f438f20();
        f4a83b0();
      }
    }
    f40cf20();
    f411860();
    if (DAT_0221d38c == 1) {
      DAT_00534e99 = '\x01';
    }
    DAT_02191e84 = 0;
  }
  if (DAT_02378c7c == 1) {
    f49aff0();
  }
  else if (DAT_02378c7c == 2) {
    f49b060();
  }
LAB_0040e869:
  f40cf20();
  f411860();
  f49a2a0();
  f4a8510();
  f487080();
  f435730();
  f4a1990();
  host_Sleep(2000);
  if (DAT_02191e50 != 0) {
    arc_ReleaseContainer(DAT_02191e50);
  }
  if (DAT_0053c3ac != 0) {
    f4d2b68(DAT_0053c3ac);
  }
  if (DAT_00518e38 == 0) {
    f4d2b68(DAT_02399870);
  }
  *(uint32_t *)(arena + (int32_t)ebp + -4) = 0xffffffff;
  f4d2e04(ebp - 0x24);
  return 1;
}
#undef DAT_00518de0
#undef DAT_00518e28
#undef DAT_00518e2c
#undef DAT_00518e34
#undef DAT_00518e38
#undef DAT_0051a62c
#undef DAT_0051a630
#undef DAT_0051a634
#undef DAT_0051a638
#undef DAT_0051a63c
#undef DAT_0051a640
#undef DAT_0051a674
#undef DAT_0051a834
#undef DAT_0051a838
#undef DAT_0052bbcc
#undef DAT_0052e0b8
#undef DAT_0052e0ba
#undef DAT_0052e0bc
#undef DAT_0052f078
#undef DAT_0052f080
#undef DAT_00534e84
#undef DAT_00534e99
#undef DAT_00535ff4
#undef DAT_005362a4
#undef DAT_005362a8
#undef DAT_005362ac
#undef DAT_005364b7
#undef DAT_005364f7
#undef DAT_0053736c
#undef DAT_0053be54
#undef DAT_0053be58
#undef DAT_0053be5c
#undef DAT_0053be60
#undef DAT_0053be68
#undef DAT_0053be6c
#undef DAT_0053c374
#undef DAT_0053c378
#undef DAT_0053c380
#undef DAT_0053c384
#undef DAT_0053c388
#undef DAT_0053c38c
#undef DAT_0053c3ac
#undef DAT_0218f07c
#undef DAT_0218fdcc
#undef DAT_0218fdd0
#undef DAT_02191e50
#undef DAT_02191e74
#undef DAT_02191e80
#undef DAT_02191e84
#undef DAT_021e7148
#undef DAT_021e7154
#undef DAT_02219b0c
#undef DAT_02219b98
#undef DAT_0221cb6c
#undef DAT_0221d364
#undef DAT_0221d368
#undef DAT_0221d384
#undef DAT_0221d388
#undef DAT_0221d38c
#undef DAT_0221d390
#undef DAT_0221d3ac
#undef DAT_02378c40
#undef DAT_02378c44
#undef DAT_02378c46
#undef DAT_02378c47
#undef DAT_02378c54
#undef DAT_02378c58
#undef DAT_02378c6c
#undef DAT_02378c75
#undef DAT_02378c76
#undef DAT_02378c77
#undef DAT_02378c7c
#undef DAT_02378ca0
#undef DAT_02378ca2
#undef DAT_0237f49b
#undef DAT_02380a1c
#undef DAT_02380a1d
#undef DAT_02398720
#undef DAT_02399870
#undef DAT_02399880
#undef DAT_0239992c
#undef DAT_02399975
#undef DAT_023999c4
#undef DAT_023999c5
#undef DAT_02399b08
#undef DAT_02399dfc
#undef DAT_0239ab9a
#undef DAT_023a3839
#undef DAT_023a383f

/* 0x40e900: frame timing. Waits up to 15 ms since the last call (unless param_1 is 1) and sets the
   frame time in seconds (float) at 0x53be6c; with param_1 == 1 the frame time is fixed to 0x42 ms. Host timer calls. */
void f40e900(int32_t param_1) {
    uint32_t dv;
    dv = host_timeGetTime();
    if (param_1 != 1 && dv - MI32(0x53c37cu) < 0xf) {
        host_Sleep(0xf - (dv - MI32(0x53c37cu)));
    }
    dv = host_timeGetTime();
    if (param_1 == 1) {
        MI32(0x53c378u) = 0x42;
    } else {
        MI32(0x53c378u) = (int32_t)(dv - MI32(0x53c37cu));
    }
    MI32(0x53c37cu) = (int32_t)dv;
    MF(0x53be6cu) = (float)((double)(float)MI32(0x53c378u) * 0.001);
}

/* 0x40e970  Ghidra FUN_0040e970: the keyboard handling of one game tick. Every action key is read through its
 * configured scan code (0x21e7200..), debounced in 0x53c408 and latched in 0x53c270, and acts by the view mode
 * (0x239b377): free camera, cannon aiming (mode 4), workshop, crosshair, and so on. L1 only. */
uint32_t f4071c0(), f4241f0(), f42e000(), f42e100(), f4390c0(), f4392f0(), f464430(), f486150(), f4863a0(), f4867f0(), f486890(), f486970(), f486990(), f486a30(), f486ad0(), f486b30(), f486b50(), f486ba0(), f486bc0(), f486be0(), f486c00(), f486c20(), f486c40(), f486cf0(), f486d30(), f486d70(), f486db0(), f486f30(), f486f70(), f49ded0(), f49df40(), f4a2430(), f4a27c0();   /* callees of the key handling */
#define SC_X 0x26fe000u    /* the camera move vector, on the stack in the original */
#define SC_Y 0x26fe004u
#define SC_Z 0x26fe008u
void host_call1(uint32_t fn, uint32_t arg);
/* One key of the free camera: 1 while it is down; the debounce byte is shifted as for every key. */
static int key_held(int8_t code) {
    uint8_t v = M8(0x53c408 + code);
    M8(0x53c408 + code) = (v >> 1 & 0x7e) | (v & 0xfe);
    return v != 0;
}
/* Stores the angle at `at` and brings it back into -2pi..2pi. */
static void wrap_angle(double *a, uint32_t at) {
    double v = *a;
    MF(at) = (float)v;
    if ((M32(at) & 0x80000000) == 0) {
        if (v > (double)6.2831855f) {
            do v -= (double)6.2831855f; while (v > (double)6.2831855f);
            MF(at) = (float)v;
        }
    } else if (v < (double)-6.2831855f) {
        do v += (double)6.2831855f; while (v < (double)-6.2831855f);
        MF(at) = (float)v;
    }
    *a = v;
}
#define DAT_00518de0 (*(int32_t *)(arena + 0x518de0))
#define DAT_0051a9bc (*(int32_t *)(arena + 0x51a9bc))
#define DAT_0052bbbc (*(float *)(arena + 0x52bbbc))
#define DAT_0052bbc0 (*(float *)(arena + 0x52bbc0))
#define DAT_0052bbc4 (*(float *)(arena + 0x52bbc4))
#define DAT_0052bbc8 (*(float *)(arena + 0x52bbc8))
#define DAT_00534e84 (*(uint8_t *)(arena + 0x534e84))
#define DAT_00534ff0 (*(int16_t *)(arena + 0x534ff0))
#define DAT_00535268 (*(uint8_t *)(arena + 0x535268))
#define DAT_00535269 (*(uint8_t *)(arena + 0x535269))
#define DAT_00536410 (*(uint8_t *)(arena + 0x536410))
#define DAT_0053be6c (*(float *)(arena + 0x53be6c))
#define DAT_0053be70 (*(int32_t *)(arena + 0x53be70))
#define DAT_0053c378 (*(int32_t *)(arena + 0x53c378))
#define DAT_0053c394 (*(float *)(arena + 0x53c394))
#define DAT_0053c398 (*(float *)(arena + 0x53c398))
#define DAT_0053c39c (*(float *)(arena + 0x53c39c))
#define DAT_0053c3a0 (*(float *)(arena + 0x53c3a0))
#define DAT_0053c3a4 (*(float *)(arena + 0x53c3a4))
#define DAT_0053c439 (*(uint8_t *)(arena + 0x53c439))
#define DAT_0053c43a (*(uint8_t *)(arena + 0x53c43a))
#define DAT_0053c43b (*(uint8_t *)(arena + 0x53c43b))
#define DAT_0053c43c (*(uint8_t *)(arena + 0x53c43c))
#define DAT_0053c43d (*(uint8_t *)(arena + 0x53c43d))
#define DAT_0053c43e (*(uint8_t *)(arena + 0x53c43e))
#define DAT_0053c450 (*(uint8_t *)(arena + 0x53c450))
#define DAT_0053c451 (*(uint8_t *)(arena + 0x53c451))
#define DAT_0053c457 (*(uint8_t *)(arena + 0x53c457))
#define DAT_0053c459 (*(uint8_t *)(arena + 0x53c459))
#define DAT_0053c45d (*(uint8_t *)(arena + 0x53c45d))
#define DAT_0053c45f (*(uint8_t *)(arena + 0x53c45f))
#define DAT_0053c462 (*(uint8_t *)(arena + 0x53c462))
#define DAT_0053c514 (*(int32_t *)(arena + 0x53c514))
#define DAT_00560730 (*(int32_t *)(arena + 0x560730))
#define DAT_00560738 (*(int32_t *)(arena + 0x560738))
#define DAT_005608c8 (*(int32_t *)(arena + 0x5608c8))
#define DAT_005608cc (*(int32_t *)(arena + 0x5608cc))
#define DAT_005608d0 (*(int32_t *)(arena + 0x5608d0))
#define DAT_005608d4 (*(int32_t *)(arena + 0x5608d4))
#define DAT_005608d8 (*(int32_t *)(arena + 0x5608d8))
#define DAT_005608dc (*(int32_t *)(arena + 0x5608dc))
#define DAT_005608e0 (*(int32_t *)(arena + 0x5608e0))
#define DAT_005608e4 (*(int32_t *)(arena + 0x5608e4))
#define DAT_005608ec (*(int32_t *)(arena + 0x5608ec))
#define DAT_02191e60 (*(int32_t *)(arena + 0x2191e60))
#define DAT_02191e7c (*(int32_t *)(arena + 0x2191e7c))
#define DAT_02191ee4 (*(int32_t *)(arena + 0x2191ee4))
#define DAT_02191ee8 (*(uint8_t *)(arena + 0x2191ee8))
#define DAT_02191fe8 (*(int32_t *)(arena + 0x2191fe8))
#define DAT_02191ff8 (*(int32_t *)(arena + 0x2191ff8))
#define DAT_021e7130 (*(int32_t *)(arena + 0x21e7130))
#define DAT_021e7150 (*(int32_t *)(arena + 0x21e7150))
#define DAT_021e7200 (*(int32_t *)(arena + 0x21e7200))
#define DAT_021e7204 (*(signed char *)(arena + 0x21e7204))
#define DAT_021e7208 (*(signed char *)(arena + 0x21e7208))
#define DAT_021e7209 (*(signed char *)(arena + 0x21e7209))
#define DAT_021e720e (*(signed char *)(arena + 0x21e720e))
#define DAT_021e7210 (*(signed char *)(arena + 0x21e7210))
#define DAT_021e7211 (*(signed char *)(arena + 0x21e7211))
#define DAT_021e7212 (*(signed char *)(arena + 0x21e7212))
#define DAT_021e7214 (*(signed char *)(arena + 0x21e7214))
#define DAT_021e7215 (*(signed char *)(arena + 0x21e7215))
#define DAT_021e7216 (*(signed char *)(arena + 0x21e7216))
#define DAT_021e7217 (*(signed char *)(arena + 0x21e7217))
#define DAT_021e7218 (*(signed char *)(arena + 0x21e7218))
#define DAT_021e7219 (*(signed char *)(arena + 0x21e7219))
#define DAT_021e721a (*(signed char *)(arena + 0x21e721a))
#define DAT_021e721b (*(signed char *)(arena + 0x21e721b))
#define DAT_021e721c (*(signed char *)(arena + 0x21e721c))
#define DAT_021e721e (*(signed char *)(arena + 0x21e721e))
#define DAT_021e721f (*(signed char *)(arena + 0x21e721f))
#define DAT_021e7220 (*(signed char *)(arena + 0x21e7220))
#define DAT_021e7221 (*(signed char *)(arena + 0x21e7221))
#define DAT_021e7222 (*(signed char *)(arena + 0x21e7222))
#define DAT_021e7223 (*(signed char *)(arena + 0x21e7223))
#define DAT_021e7224 (*(signed char *)(arena + 0x21e7224))
#define DAT_021e7225 (*(signed char *)(arena + 0x21e7225))
#define DAT_021e7226 (*(signed char *)(arena + 0x21e7226))
#define DAT_021e7227 (*(signed char *)(arena + 0x21e7227))
#define DAT_021e7228 (*(signed char *)(arena + 0x21e7228))
#define DAT_021e7229 (*(signed char *)(arena + 0x21e7229))
#define DAT_021e723c (*(signed char *)(arena + 0x21e723c))
#define DAT_021e7242 (*(signed char *)(arena + 0x21e7242))
#define DAT_021e7243 (*(signed char *)(arena + 0x21e7243))
#define DAT_021e7244 (*(signed char *)(arena + 0x21e7244))
#define DAT_021e7245 (*(signed char *)(arena + 0x21e7245))
#define DAT_021e7246 (*(signed char *)(arena + 0x21e7246))
#define DAT_021e7247 (*(signed char *)(arena + 0x21e7247))
#define DAT_021e7257 (*(signed char *)(arena + 0x21e7257))
#define DAT_021e7258 (*(signed char *)(arena + 0x21e7258))
#define DAT_021e7259 (*(signed char *)(arena + 0x21e7259))
#define DAT_021e725a (*(signed char *)(arena + 0x21e725a))
#define DAT_021e725b (*(signed char *)(arena + 0x21e725b))
#define DAT_021e725c (*(signed char *)(arena + 0x21e725c))
#define DAT_021e7262 (*(signed char *)(arena + 0x21e7262))
#define DAT_021e7263 (*(signed char *)(arena + 0x21e7263))
#define DAT_021e7264 (*(signed char *)(arena + 0x21e7264))
#define DAT_021e7265 (*(signed char *)(arena + 0x21e7265))
#define DAT_021e7266 (*(signed char *)(arena + 0x21e7266))
#define DAT_021e7267 (*(signed char *)(arena + 0x21e7267))
#define DAT_021e726a (*(signed char *)(arena + 0x21e726a))
#define DAT_021e726b (*(signed char *)(arena + 0x21e726b))
#define DAT_021e726c (*(signed char *)(arena + 0x21e726c))
#define DAT_021e726d (*(signed char *)(arena + 0x21e726d))
#define DAT_021e726e (*(signed char *)(arena + 0x21e726e))
#define DAT_021e726f (*(signed char *)(arena + 0x21e726f))
#define DAT_021e7270 (*(signed char *)(arena + 0x21e7270))
#define DAT_021e7271 (*(signed char *)(arena + 0x21e7271))
#define DAT_021e7272 (*(signed char *)(arena + 0x21e7272))
#define DAT_021e7273 (*(signed char *)(arena + 0x21e7273))
#define DAT_021e7274 (*(signed char *)(arena + 0x21e7274))
#define DAT_021e7275 (*(signed char *)(arena + 0x21e7275))
#define DAT_021e7276 (*(signed char *)(arena + 0x21e7276))
#define DAT_021e7277 (*(signed char *)(arena + 0x21e7277))
#define DAT_021e7278 (*(signed char *)(arena + 0x21e7278))
#define DAT_021e7279 (*(signed char *)(arena + 0x21e7279))
#define DAT_021e727a (*(signed char *)(arena + 0x21e727a))
#define DAT_021e727b (*(signed char *)(arena + 0x21e727b))
#define DAT_021e727c (*(signed char *)(arena + 0x21e727c))
#define DAT_021e727d (*(signed char *)(arena + 0x21e727d))
#define DAT_021e727e (*(signed char *)(arena + 0x21e727e))
#define DAT_021e7282 (*(signed char *)(arena + 0x21e7282))
#define DAT_021e7283 (*(signed char *)(arena + 0x21e7283))
#define DAT_021e7284 (*(signed char *)(arena + 0x21e7284))
#define DAT_021e7285 (*(signed char *)(arena + 0x21e7285))
#define DAT_021e7286 (*(signed char *)(arena + 0x21e7286))
#define DAT_021e7287 (*(signed char *)(arena + 0x21e7287))
#define DAT_021e7288 (*(signed char *)(arena + 0x21e7288))
#define DAT_021e728b (*(signed char *)(arena + 0x21e728b))
#define DAT_021e728c (*(signed char *)(arena + 0x21e728c))
#define DAT_021e728d (*(signed char *)(arena + 0x21e728d))
#define DAT_021e728e (*(signed char *)(arena + 0x21e728e))
#define DAT_021e728f (*(signed char *)(arena + 0x21e728f))
#define DAT_021e7290 (*(signed char *)(arena + 0x21e7290))
#define DAT_021e7291 (*(signed char *)(arena + 0x21e7291))
#define DAT_021e7292 (*(signed char *)(arena + 0x21e7292))
#define DAT_0221970c (*(float *)(arena + 0x221970c))
#define DAT_02219710 (*(float *)(arena + 0x2219710))
#define DAT_02378c44 (*(signed char *)(arena + 0x2378c44))
#define DAT_02378c45 (*(uint8_t *)(arena + 0x2378c45))
#define DAT_02378c54 (*(int32_t *)(arena + 0x2378c54))
#define DAT_02378c6c (*(int32_t *)(arena + 0x2378c6c))
#define DAT_02378c74 (*(signed char *)(arena + 0x2378c74))
#define DAT_02378c75 (*(signed char *)(arena + 0x2378c75))
#define DAT_02378c77 (*(signed char *)(arena + 0x2378c77))
#define DAT_02378c7c (*(int32_t *)(arena + 0x2378c7c))
#define DAT_02378ca2 (*(signed char *)(arena + 0x2378ca2))
#define DAT_02378caa (*(uint8_t *)(arena + 0x2378caa))
#define DAT_0237f420 (*(int32_t *)(arena + 0x237f420))
#define DAT_0237f430 (*(int32_t *)(arena + 0x237f430))
#define DAT_0237f493 (*(uint8_t *)(arena + 0x237f493))
#define DAT_0237f495 (*(uint8_t *)(arena + 0x237f495))
#define DAT_0237f498 (*(signed char *)(arena + 0x237f498))
#define DAT_0237f4f1 (*(uint8_t *)(arena + 0x237f4f1))
#define DAT_0237f4f2 (*(signed char *)(arena + 0x237f4f2))
#define DAT_0237ff00 (*(int32_t *)(arena + 0x237ff00))
#define DAT_0237ff01 (*(uint8_t *)(arena + 0x237ff01))
#define DAT_0237ff0c (*(uint8_t *)(arena + 0x237ff0c))
#define DAT_0237ff0d (*(uint8_t *)(arena + 0x237ff0d))
#define DAT_0237ff12 (*(int16_t *)(arena + 0x237ff12))
#define DAT_02380a1d (*(uint8_t *)(arena + 0x2380a1d))
#define DAT_02380a1e (*(uint8_t *)(arena + 0x2380a1e))
#define DAT_02380a21 (*(uint8_t *)(arena + 0x2380a21))
#define DAT_02399977 (*(signed char *)(arena + 0x2399977))
#define DAT_0239997d (*(uint8_t *)(arena + 0x239997d))
#define DAT_0239997e (*(uint8_t *)(arena + 0x239997e))
#define DAT_02399987 (*(signed char *)(arena + 0x2399987))
#define DAT_0239ab9a (*(uint8_t *)(arena + 0x239ab9a))
#define DAT_0239ab9b (*(uint8_t *)(arena + 0x239ab9b))
#define DAT_0239ab9c (*(uint8_t *)(arena + 0x239ab9c))
#define DAT_0239b377 (*(signed char *)(arena + 0x239b377))
#define DAT_0239bd72 (*(signed char *)(arena + 0x239bd72))
#define DAT_0239bd73 (*(uint8_t *)(arena + 0x239bd73))
#define DAT_023a3836 (*(uint8_t *)(arena + 0x23a3836))
#define DAT_023a3838 (*(uint8_t *)(arena + 0x23a3838))
#define DAT_023a383b (*(uint8_t *)(arena + 0x23a383b))
void f40e970(void)
{
  uint32_t pbVar1;
  int iVar2;
  uint32_t puVar3;
  short sVar4;
  float fVar5;
  float fVar6;
  char cVar7;
  uint8_t bVar8;
  uint16_t uVar9;
  int iVar10;
  uint32_t uVar11;
  uint32_t uVar12;
  uint32_t uVar14;
  uint8_t bVar15;
  uint8_t bVar16;
  uint8_t bVar17;
  uint16_t uVar18;
  uint32_t uVar19;
  uint16_t uVar21;
  int iVar22;
  int iVar23;
  int bVar24;
  float local_10;
  float local_c;
  float local_8;
  int local_4;
  int type_i = 0, fast_i = 0;
  
  if (((DAT_02378c54 != 0) && (DAT_02191ee4 == 0)) && (DAT_0239b377 != '\x12')) {
    iVar10 = (int)DAT_021e720e;
    bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar10);
    *(uint8_t *)(arena + 0x53c408 + iVar10) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
    if (bVar8 == 0) {
      *(uint8_t *)(arena + 0x53c270 + iVar10) = 0;
    }
    else if (*(char *)(arena + 0x53c270 + iVar10) == '\0') {
      DAT_02378c44 = '\x01' - DAT_02378c44;
      if (DAT_02378c7c != 0) {
        f49ded0((int)DAT_02378c44);
      }
      *(uint8_t *)(arena + 0x53c270 + (int)DAT_021e720e) = 1;
    }
  }
  if (DAT_02378c7c != 0) {
    iVar10 = (int)DAT_021e721b;
    bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar10);
    *(uint8_t *)(arena + 0x53c408 + iVar10) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
    if (bVar8 == 0) {
      bVar8 = *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e721c);
      *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e721c) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
      if (bVar8 == 0) {
        *(uint8_t *)(arena + 0x53c270 + iVar10) = 0;
        goto LAB_0040eab8;
      }
    }
    if (*(char *)(arena + 0x53c270 + iVar10) == '\0') {
      if (DAT_02191ee4 == 0) {
        DAT_02191ee4 = 1;
        (*(int8_t *)(arena + 0x2191ee8)) = 0;
        DAT_02191fe8 = 0;
        f42e100();
      }
      else {
        if (0 < DAT_02191fe8) {
          f49df40(0x2191ee8);
        }
        f40ceb0();
        DAT_02191ee4 = 0;
      }
      *(uint8_t *)(arena + 0x53c270 + (int)DAT_021e721b) = 1;
    }
  }
LAB_0040eab8:
  if (DAT_02191ee4 == 1) {
    f4a2430(DAT_021e7130);
    cVar7 = f42e000();
    if (cVar7 == '\0') {
      return;
    }
    do {
      if (cVar7 == '\r') {
        f40ceb0();
        DAT_02191ee4 = 0;
        return;
      }
      if (cVar7 == '\b') {
        if (0 < DAT_02191fe8) {
          iVar10 = DAT_02191fe8 + 3;
          DAT_02191fe8 = DAT_02191fe8 + -1;
          *(uint8_t *)(arena + 0x2191ee4 + iVar10) = 0;
        }
      }
      else if (DAT_02191fe8 < 0xfe) {
        *(char *)(arena + 0x2191ee8 + DAT_02191fe8) = cVar7;
        iVar10 = DAT_02191fe8 + 1;
        DAT_02191fe8 = DAT_02191fe8 + 1;
        *(uint8_t *)(arena + 0x2191ee8 + iVar10) = 0;
      }
      cVar7 = f42e000();
    } while (cVar7 != '\0');
    return;
  }
  if ((DAT_02378c44 != '\0') && (DAT_0239b377 != '\0')) {
    return;
  }
  iVar10 = (int)DAT_021e721a;
  bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar10);
  *(uint8_t *)(arena + 0x53c408 + iVar10) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
  if (bVar8 == 0) {
    *(uint8_t *)(arena + 0x53c270 + iVar10) = 0;
  }
  else if (*(char *)(arena + 0x53c270 + iVar10) == '\0') {
    f4114e0();
    *(uint8_t *)(arena + 0x53c270 + (int)DAT_021e721a) = 1;
  }
  iVar10 = (int)DAT_021e7214;
  bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar10);
  *(uint8_t *)(arena + 0x53c408 + iVar10) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
  if (bVar8 == 0) {
    *(uint8_t *)(arena + 0x53c270 + iVar10) = 0;
  }
  else if (*(char *)(arena + 0x53c270 + iVar10) == '\0') {
    DAT_02378c45 = '\x01' - DAT_02378c45;
    *(uint8_t *)(arena + 0x53c270 + iVar10) = 1;
  }
  iVar10 = (int)DAT_021e7212;
  bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar10);
  *(uint8_t *)(arena + 0x53c408 + iVar10) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
  if (bVar8 == 0) {
    *(uint8_t *)(arena + 0x53c270 + iVar10) = 0;
LAB_0040eceb:
    uVar14 = DAT_02378c6c;
  }
  else {
    if (*(char *)(arena + 0x53c270 + iVar10) != '\0') goto LAB_0040eceb;
    if (((DAT_023a3836 != 0xff) &&
        (iVar10 = DAT_02378c6c * 0x160c + (uint32_t)DAT_023a3836 * 0xc,
        (uint8_t)M8(0x237f4f2 + 1 * (iVar10)) <
        *(uint8_t *)(arena + 0x53516c + (uint32_t)(*(uint16_t *)(arena + 0x237f4ee + iVar10) >> 10)))) &&
       (((M8(0x237f4f1 + 1 * (iVar10)) & 0x40) == 0 &&
        ((((DAT_02378c74 == '\0' || (M8(0x2399977 + 1 * (DAT_02378c77 * 0x144)) != '\0')) &&
          (iVar10 = f4210e0(DAT_02378c6c,0x14,0), iVar10 != 0)) &&
         (DAT_02378c54 >> 4 <= (int)((uint32_t)(uint8_t)M8(0x239997e + 1 * (DAT_02378c77 * 0x144)) * 0x3c)))))))
    {
      f486db0();
    }
    uVar14 = DAT_02378c6c;
    *(uint8_t *)(arena + 0x53c270 + (int)DAT_021e7212) = 1;
  }
  iVar10 = (int)(*(int8_t *)(arena + 0x21e7201));
  bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar10);
  *(uint8_t *)(arena + 0x53c408 + iVar10) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
  if (bVar8 == 0) {
    *(uint8_t *)(arena + 0x53c270 + iVar10) = 0;
  }
  else {
    if (*(char *)(arena + 0x53c270 + iVar10) != '\0') goto LAB_0040edbb;
    switch(DAT_0239b377) {
    case '\x01':
    case '\t':
      if (DAT_0239b377 != '\t') {
        f40ceb0();
        f498c70();
      }
      goto LAB_0040ed77;
    case '\x03':
      DAT_023a383b = 3;
      f40ceb0();
      f486150();
      break;
    case '\x04':
      if (((DAT_02378c75 != '\a') && (DAT_02378c75 != '\b')) || (DAT_02378ca2 != '\0'))
      goto switchD_0040ed40_caseD_5;
    case '\x02':
      f486c20();
      break;
    case '\v':
    case '\x10':
      goto switchD_0040ed40_caseD_b;
    case '\x12':
      DAT_02378c44 = '\0';
    default:
switchD_0040ed40_caseD_5:
      f40ceb0();
LAB_0040ed77:
      f498cc0(2);
    }
    uVar14 = DAT_02378c6c;
switchD_0040ed40_caseD_b:
    *(uint8_t *)(arena + 0x53c270 + (int)(*(int8_t *)(arena + 0x21e7201))) = 1;
  }
LAB_0040edbb:
  if (DAT_0239b377 != '\x10') {
    iVar10 = (int)(*(int8_t *)(arena + 0x21e7202));
    bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar10);
    *(uint8_t *)(arena + 0x53c408 + iVar10) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
    if (bVar8 == 0) {
      *(uint8_t *)(arena + 0x53c270 + iVar10) = 0;
    }
    else if (*(char *)(arena + 0x53c270 + iVar10) == '\0') {
      if (DAT_005608ec == 0) {
        f486970();
        uVar14 = DAT_02378c6c;
      }
      *(uint8_t *)(arena + 0x53c270 + (int)(*(int8_t *)(arena + 0x21e7202))) = 1;
    }
    iVar10 = (int)DAT_021e7215;
    bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar10);
    *(uint8_t *)(arena + 0x53c408 + iVar10) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
    if (bVar8 == 0) {
      *(uint8_t *)(arena + 0x53c270 + iVar10) = 0;
    }
    else if (*(char *)(arena + 0x53c270 + iVar10) == '\0') {
      if (M8(0x237f495 + 1 * (uVar14 * 0x160c)) != '\0') {
        f486990();
        uVar14 = DAT_02378c6c;
      }
      *(uint8_t *)(arena + 0x53c270 + (int)DAT_021e7215) = 1;
    }
    iVar10 = (int)(*(int8_t *)(arena + 0x21e7203));
    bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar10);
    *(uint8_t *)(arena + 0x53c408 + iVar10) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
    if (bVar8 == 0) {
      bVar8 = *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7262);
      *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7262) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
      if (bVar8 != 0) goto LAB_0040eee1;
      *(uint8_t *)(arena + 0x53c270 + iVar10) = 0;
    }
    else {
LAB_0040eee1:
      if (*(char *)(arena + 0x53c270 + iVar10) == '\0') {
        if (M8(0x237f495 + 1 * (uVar14 * 0x160c)) != '\0') {
          f486990();
          uVar14 = DAT_02378c6c;
        }
        *(uint8_t *)(arena + 0x53c270 + (int)(*(int8_t *)(arena + 0x21e7203))) = 1;
      }
    }
    iVar10 = (int)(char)DAT_021e7204;
    bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar10);
    *(uint8_t *)(arena + 0x53c408 + iVar10) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
    if (bVar8 == 0) {
      bVar8 = *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7263);
      *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7263) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
      if (bVar8 != 0) goto LAB_0040ef72;
      *(uint8_t *)(arena + 0x53c270 + iVar10) = 0;
    }
    else {
LAB_0040ef72:
      if (*(char *)(arena + 0x53c270 + iVar10) == '\0') {
        if (M8(0x237f495 + 1 * (uVar14 * 0x160c)) != '\0') {
          f486a30();
          uVar14 = DAT_02378c6c;
        }
        *(uint8_t *)(arena + 0x53c270 + (int)(char)DAT_021e7204) = 1;
      }
    }
    iVar10 = (int)(*(int8_t *)(arena + 0x21e7205));
    bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar10);
    *(uint8_t *)(arena + 0x53c408 + iVar10) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
    if (bVar8 == 0) {
      *(uint8_t *)(arena + 0x53c270 + iVar10) = 0;
    }
    else if (*(char *)(arena + 0x53c270 + iVar10) == '\0') {
      if (DAT_005608dc == 0) {
        f486b50();
        uVar14 = DAT_02378c6c;
      }
      *(uint8_t *)(arena + 0x53c270 + (int)(*(int8_t *)(arena + 0x21e7205))) = 1;
    }
    iVar10 = (int)DAT_021e7208;
    bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar10);
    *(uint8_t *)(arena + 0x53c408 + iVar10) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
    if (bVar8 == 0) {
      *(uint8_t *)(arena + 0x53c270 + iVar10) = 0;
    }
    else if (*(char *)(arena + 0x53c270 + iVar10) == '\0') {
      if (DAT_005608d4 == 0) {
        f486bc0();
        uVar14 = DAT_02378c6c;
      }
      *(uint8_t *)(arena + 0x53c270 + (int)DAT_021e7208) = 1;
    }
    iVar10 = (int)DAT_021e7209;
    bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar10);
    *(uint8_t *)(arena + 0x53c408 + iVar10) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
    if (bVar8 == 0) {
      *(uint8_t *)(arena + 0x53c270 + iVar10) = 0;
    }
    else if (*(char *)(arena + 0x53c270 + iVar10) == '\0') {
      if (DAT_005608d8 == 0) {
        f486ba0();
        uVar14 = DAT_02378c6c;
      }
      *(uint8_t *)(arena + 0x53c270 + (int)DAT_021e7209) = 1;
    }
    iVar10 = (int)DAT_021e7216;
    bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar10);
    *(uint8_t *)(arena + 0x53c408 + iVar10) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
    if (bVar8 == 0) {
      *(uint8_t *)(arena + 0x53c270 + iVar10) = 0;
    }
    else if (*(char *)(arena + 0x53c270 + iVar10) == '\0') {
      if (DAT_005608e4 == 0) {
        f486ad0();
        uVar14 = DAT_02378c6c;
      }
      *(uint8_t *)(arena + 0x53c270 + (int)DAT_021e7216) = 1;
    }
    iVar10 = (int)DAT_021e7217;
    bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar10);
    *(uint8_t *)(arena + 0x53c408 + iVar10) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
    if (bVar8 == 0) {
      *(uint8_t *)(arena + 0x53c270 + iVar10) = 0;
    }
    else if (*(char *)(arena + 0x53c270 + iVar10) == '\0') {
      if (DAT_005608e0 == 0) {
        f486b30();
        uVar14 = DAT_02378c6c;
      }
      *(uint8_t *)(arena + 0x53c270 + (int)DAT_021e7217) = 1;
    }
    iVar10 = (int)DAT_021e7218;
    bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar10);
    *(uint8_t *)(arena + 0x53c408 + iVar10) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
    if (bVar8 == 0) {
      *(uint8_t *)(arena + 0x53c270 + iVar10) = 0;
    }
    else if (*(char *)(arena + 0x53c270 + iVar10) == '\0') {
      if (DAT_005608cc == 0) {
        f486c00();
        uVar14 = DAT_02378c6c;
      }
      *(uint8_t *)(arena + 0x53c270 + (int)DAT_021e7218) = 1;
    }
    iVar10 = (int)DAT_021e7219;
    bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar10);
    *(uint8_t *)(arena + 0x53c408 + iVar10) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
    if (bVar8 == 0) {
      *(uint8_t *)(arena + 0x53c270 + iVar10) = 0;
    }
    else if (*(char *)(arena + 0x53c270 + iVar10) == '\0') {
      if (DAT_005608c8 == 0) {
        f486c20();
        uVar14 = DAT_02378c6c;
      }
      *(uint8_t *)(arena + 0x53c270 + (int)DAT_021e7219) = 1;
    }
    iVar10 = (int)(*(int8_t *)(arena + 0x21e7206));
    bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar10);
    *(uint8_t *)(arena + 0x53c408 + iVar10) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
    if (bVar8 == 0) {
      *(uint8_t *)(arena + 0x53c270 + iVar10) = 0;
    }
    else if (*(char *)(arena + 0x53c270 + iVar10) == '\0') {
      if (DAT_005608d0 == 0) {
        f486be0();
        f40ceb0();
        uVar14 = DAT_02378c6c;
      }
      *(uint8_t *)(arena + 0x53c270 + (int)(*(int8_t *)(arena + 0x21e7206))) = 1;
    }
    iVar10 = (int)DAT_021e7210;
    bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar10);
    *(uint8_t *)(arena + 0x53c408 + iVar10) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
    if (bVar8 == 0) {
      *(uint8_t *)(arena + 0x53c270 + iVar10) = 0;
    }
    else if (*(char *)(arena + 0x53c270 + iVar10) == '\0') {
      f486cf0();
      uVar14 = DAT_02378c6c;
      *(uint8_t *)(arena + 0x53c270 + (int)DAT_021e7210) = 1;
    }
    iVar10 = (int)DAT_021e7211;
    bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar10);
    *(uint8_t *)(arena + 0x53c408 + iVar10) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
    if (bVar8 == 0) {
      *(uint8_t *)(arena + 0x53c270 + iVar10) = 0;
    }
    else if (*(char *)(arena + 0x53c270 + iVar10) == '\0') {
      f486d30();
      uVar14 = DAT_02378c6c;
      *(uint8_t *)(arena + 0x53c270 + (int)DAT_021e7211) = 1;
    }
  }
  uVar19 = 0;
  if (((DAT_0239b377 == '\x02') || (DAT_0239b377 == '\x04')) || (DAT_0239b377 == '\x06')) {
    iVar10 = 0;
    do {
      iVar23 = (int)(char)(int8_t)M8(0x21e7229 + 1 * (iVar10));
      bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar23);
      uVar19 = bVar8 & 0xfffffffe;
      *(uint8_t *)(arena + 0x53c408 + iVar23) = bVar8 >> 1 & 0x7e | (uint8_t)uVar19;
      if (bVar8 == 0) {
        *(uint8_t *)(arena + 0x53c270 + iVar23) = 0;
      }
      else if (*(char *)(arena + 0x53c270 + iVar23) == '\0') {
        iVar23 = uVar14 * 0x160c;
        if (iVar10 < (int)(uint32_t)(uint8_t)M8(0x237f495 + 1 * (iVar23))) {
          iVar22 = 0;
          uVar11 = (uint32_t)(uint8_t)M8(0x237f493 + 1 * (iVar23));
          if (uVar11 != 0xff) {
            do {
              iVar2 = iVar23 + uVar11 * 0x24;
              uVar19 = *(uint16_t *)(arena + 0x237ff02 + iVar2) & 0xfc00;
              if (uVar19 != 0xd400) {
                if (iVar10 == iVar22) {
                  f486c40(uVar11);
                  uVar14 = DAT_02378c6c;
                  goto LAB_0040f3f5;
                }
                iVar22 = iVar22 + 1;
              }
              uVar11 = (uint32_t)(uint8_t)M8(0x237ff01 + 1 * (iVar2));
            } while (uVar11 != 0xff);
            *(uint8_t *)(arena + 0x53c270 + (int)(char)(int8_t)M8(0x21e7229 + 1 * (iVar10))) = 1;
            goto LAB_0040f40c;
          }
        }
LAB_0040f3f5:
        *(uint8_t *)(arena + 0x53c270 + (int)(char)(int8_t)M8(0x21e7229 + 1 * (iVar10))) = 1;
      }
LAB_0040f40c:
      iVar10 = iVar10 + 1;
    } while (iVar10 < 8);
  }
  switch(DAT_0239b377) {
  case '\0':
    iVar10 = (int)DAT_021e7226;
    bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar10);
    *(uint8_t *)(arena + 0x53c408 + iVar10) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
    if (bVar8 == 0) {
      *(uint8_t *)(arena + 0x53c270 + iVar10) = 0;
    }
    else if (*(char *)(arena + 0x53c270 + iVar10) == '\0') {
      uVar14 = uVar14 + 1 & 3;
      *(uint8_t *)(arena + 0x53c270 + iVar10) = 1;
      DAT_023a3836 = 0xff;
      DAT_023a3838 = 0xff;
      DAT_02378c6c = uVar14;
    }
    if (key_held(49)) {
      if (DAT_0239ab9a < 0x7e) DAT_0239ab9a = DAT_0239ab9a + 1;
    } else if (key_held(50) && DAT_0239ab9a != 0) {
      DAT_0239ab9a = DAT_0239ab9a - 1;
    }
    if (key_held(51)) {
      if (DAT_0239ab9b < 0x7e) DAT_0239ab9b = DAT_0239ab9b + 1;
    } else if (key_held(52) && DAT_0239ab9b != 0) {
      DAT_0239ab9b = DAT_0239ab9b - 1;
    }
    if (key_held(53)) {
      if (DAT_0239ab9c < 0x7e) DAT_0239ab9c = DAT_0239ab9c + 1;
    } else if (key_held(54) && DAT_0239ab9c != 0) {
      DAT_0239ab9c = DAT_0239ab9c - 1;
    }
    if (key_held(90)) M32(0x237f430 + uVar14 * 0x160c) = 0xf37f;
    if (key_held(72)) {
      f4a83b0();
      f4a8510();
      f4a3b40();
      f4a7f30(M8(0x2399880 + DAT_02378c77 * 0x144));
      f4a8210();
      uVar14 = DAT_02378c6c;
    }
    if (key_held(87)) {
      DAT_00534e84 = 1;
      M8(0x2380a1d + uVar14 * 0x160c) = 1;
      f4126a0();
      uVar14 = DAT_02378c6c;
    }
    if (key_held(85)) DAT_00518de0 = 0x42;
    if (key_held(73)) DAT_00518de0 = 0x21;
    if (key_held(79)) DAT_00518de0 = 10;
    if (key_held(81)) DAT_02191e7c = 1;
    if (key_held(DAT_021e7227)) {
      if (M8(0x237f498 + uVar14 * 0x160c) == 0)
        MI32(0x237f420 + uVar14 * 0x160c) += 500;
      else
        MI32(0x237f424 + uVar14 * 0x160c) += 500;
    }
    bVar8 = *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7228);
    *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7228) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
    if (bVar8 != 0) {
      if (M8(0x237f4f2 + 1 * ((uint32_t)DAT_023a3836 * 0xc + uVar14 * 0x160c)) != '\0') {
        M8(0x237f4f2 + 1 * ((uint32_t)DAT_023a3836 * 0xc + uVar14 * 0x160c)) =
             M8(0x237f4f2 + 1 * ((uint32_t)DAT_023a3836 * 0xc + uVar14 * 0x160c)) + -1;
      }
    }
    {
      /* the two view angles; the original keeps the unrounded value on the x87 stack from one key to the next */
      double ang = DAT_0053c3a4;
      if (key_held(DAT_021e7222)) { ang += DAT_0053be6c; wrap_angle(&ang, 0x53c3a4); }
      if (key_held(DAT_021e7223)) { ang -= DAT_0053be6c; wrap_angle(&ang, 0x53c3a4); }
      ang = DAT_0053c3a0;
      if (key_held(DAT_021e7224)) { ang -= DAT_0053be6c; wrap_angle(&ang, 0x53c3a0); }
      if (key_held(DAT_021e7225)) { ang += DAT_0053be6c; wrap_angle(&ang, 0x53c3a0); }
    }
    bVar8 = *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e721e);
    *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e721e) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
    if (bVar8 != 0) {
      MF(SC_Z) = DAT_0053be6c * 90.0;
      MF(SC_X) = 0.0;
      MF(SC_Y) = 0.0;
      f4a27c0(DAT_02191ff8,SC_X,SC_Y,SC_Z);
      DAT_0053c394 = DAT_0053c394 + MF(SC_X);
      DAT_0053c398 = DAT_0053c398 + MF(SC_Y);
      DAT_0053c39c = DAT_0053c39c + MF(SC_Z);
    }
    bVar8 = *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e721f);
    *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e721f) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
    if (bVar8 != 0) {
      MF(SC_Z) = DAT_0053be6c * 90.0;
      MF(SC_X) = 0.0;
      MF(SC_Y) = 0.0;
      f4a27c0(DAT_02191ff8,SC_X,SC_Y,SC_Z);
      DAT_0053c394 = DAT_0053c394 - MF(SC_X);
      DAT_0053c398 = DAT_0053c398 - MF(SC_Y);
      DAT_0053c39c = DAT_0053c39c - MF(SC_Z);
    }
    bVar8 = *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7220);
    *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7220) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
    if (bVar8 != 0) {
      MF(SC_Z) = DAT_0053be6c * 20.0;
      MF(SC_X) = 0.0;
      MF(SC_Y) = 0.0;
      f4a27c0(DAT_02191ff8,SC_X,SC_Y,SC_Z);
      DAT_0053c394 = DAT_0053c394 + MF(SC_X);
      DAT_0053c398 = DAT_0053c398 + MF(SC_Y);
      DAT_0053c39c = DAT_0053c39c + MF(SC_Z);
    }
    bVar8 = *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7221);
    *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7221) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
    if (bVar8 != 0) {
      MF(SC_Z) = DAT_0053be6c * 20.0;
      MF(SC_X) = 0.0;
      MF(SC_Y) = 0.0;
      f4a27c0(DAT_02191ff8,SC_X,SC_Y,SC_Z);
      DAT_0053c394 = DAT_0053c394 - MF(SC_X);
      DAT_0053c398 = DAT_0053c398 - MF(SC_Y);
      DAT_0053c39c = DAT_0053c39c - MF(SC_Z);
    }
    f4390c0(M32(0x53c394),M32(0x53c398),M32(0x53c39c),M32(0x53c3a0),M32(0x53c3a4),0,0);
    break;
  case '\x02':
    goto switchD_0040f432_caseD_2;
  case '\x03':
    if ((DAT_0239bd72 == '4') &&
       ((int)DAT_00534ff0 <=
        *(int *)(arena + 0x237f428 + uVar14 * 0x160c) + MI32(0x237f420 + 4 * (uVar14 * 0x583)))) {
      DAT_023a383b = 2;
      f40ceb0();
      f486150();
    }
    f464430();
    iVar10 = (int)DAT_021e7292;
    bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar10);
    *(uint8_t *)(arena + 0x53c408 + iVar10) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
    if (bVar8 == 0) {
      *(uint8_t *)(arena + 0x53c270 + iVar10) = 0;
      DAT_02191e60 = 0;
      return;
    }
    if (*(char *)(arena + 0x53c270 + iVar10) == '\0') {
      *(uint8_t *)(arena + 0x53c270 + iVar10) = 1;
      DAT_02191e60 = 1;
      return;
    }
    break;
  case '\x04':
    if (DAT_023a3838 == 0xff) {
      f40ceb0();
      f498cc0(2);
      return;
    }
    iVar10 = uVar14 * 0x160c + (uint32_t)DAT_023a3838 * 0x24;
    if ((*(uint16_t *)(arena + 0x237ff04 + iVar10) & 0xc000) == 0xc000) {
      *(uint32_t *)(arena + DAT_00560730 + 4) = 3;
      return;
    }
    type_i = *(uint16_t *)(arena + 0x237ff02 + iVar10) >> 10;
    if ((*(uint16_t *)(arena + 0x237ff04 + iVar10) & 0x3ff) == 0) {
      if (*(int *)(arena + DAT_00560730 + 4) == 3) {
        *(uint32_t *)(arena + DAT_00560730 + 4) = 0;
        goto LAB_0040fb6a;
      }
    }
    else {
      *(uint32_t *)(arena + DAT_00560730 + 4) = 3;
LAB_0040fb6a:
      uVar14 = DAT_02378c6c;
    }
    bVar15 = DAT_023a3838;
    bVar8 = *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e726a);
    bVar24 = bVar8 != 0;
    *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e726a) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
    fast_i = bVar24;
    iVar10 = (int)DAT_021e7266;
    bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar10);
    *(uint8_t *)(arena + 0x53c408 + iVar10) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
    if (bVar8 == 0) {
      bVar8 = *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7273);
      *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7273) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
      if (bVar8 != 0) goto LAB_0040fc12;
      *(uint8_t *)(arena + 0x53c270 + iVar10) = 0;
    }
    else {
LAB_0040fc12:
      if ((type_i == 43) || (type_i == 44)) {
        if (*(char *)(arena + 0x53c270 + iVar10) == '\0') {
          MI32(0x53be70 + 4 * (iVar10)) = 0;
          *(uint8_t *)(arena + 0x53c270 + iVar10) = 1;
          iVar23 = uVar14 * 0x160c + (uint32_t)bVar15 * 0x24;
          uVar9 = *(uint16_t *)(arena + 0x237ff12 + iVar23);
          uVar18 = uVar9 & 0x3ff;
          *(uint16_t *)(arena + 0x237ff12 + iVar23) = uVar18;
          uVar19 = (uint32_t)(uVar9 >> 10);
          local_4 = uVar19 + 5;
          bVar8 = M8(0x535269 + 1 * ((uint32_t)(*(uint16_t *)(arena + 0x237ff02 + iVar23) >> 10) * 2));
          if (fast_i == 0) {
            if ((uint32_t)bVar8 <= uVar19 + 6) goto LAB_0040fd47;
            iVar22 = uVar19 + 1;
          }
          else {
            if ((uint32_t)bVar8 <= uVar19 + 9) {
LAB_0040fd47:
              *(uint16_t *)(arena + 0x237ff12 + iVar23) = (bVar8 - 5) * 0x400 | uVar18;
              goto LAB_0040fe3b;
            }
            iVar22 = uVar19 + 4;
          }
          *(uint16_t *)(arena + 0x237ff12 + iVar23) = (uint16_t)(iVar22 << 10) | uVar18;
        }
        else if (0xfa < (int)MI32(0x53be70 + 4 * (iVar10))) {
          MI32(0x53be70 + 4 * (iVar10)) = MI32(0x53be70 + 4 * (iVar10)) + -0x42;
          iVar23 = uVar14 * 0x160c + (uint32_t)bVar15 * 0x24;
          uVar9 = *(uint16_t *)(arena + 0x237ff12 + iVar23);
          uVar21 = uVar9 & 0x3ff;
          *(uint16_t *)(arena + 0x237ff12 + iVar23) = uVar21;
          uVar18 = (uint16_t)(uint8_t)M8(0x535269 + 1 * ((uint32_t)(*(uint16_t *)(arena + 0x237ff02 + iVar23) >> 10) * 2));
          uVar9 = uVar9 >> 10;
          if (fast_i == 0) {
            if (uVar18 <= (uint16_t)(uVar9 + 6)) goto LAB_0040fe26;
            *(uint16_t *)(arena + 0x237ff12 + iVar23) = (uVar9 + 1) * 0x400 | uVar21;
          }
          else if ((uint16_t)(uVar9 + 9) < uVar18) {
            *(uint16_t *)(arena + 0x237ff12 + iVar23) = (uVar9 + 4) * 0x400 | uVar21;
          }
          else {
LAB_0040fe26:
            *(uint16_t *)(arena + 0x237ff12 + iVar23) = (uVar18 - 5) * 0x400 | uVar21;
          }
          bVar15 = DAT_023a3838;
        }
LAB_0040fe3b:
        DAT_021e7150 = 0x40a00000;
      }
      else {
        if (*(char *)(arena + 0x53c270 + iVar10) == '\0') {
          MI32(0x53be70 + 4 * (iVar10)) = 0;
          *(uint8_t *)(arena + 0x53c270 + iVar10) = 1;
        }
        else {
          if ((int)MI32(0x53be70 + 4 * (iVar10)) < 0xfb) goto LAB_0040fe49;
          MI32(0x53be70 + 4 * (iVar10)) = MI32(0x53be70 + 4 * (iVar10)) + -0x42;
        }
        pbVar1 = 0x237ff0c + (uint32_t)bVar15 * 0x24 + uVar14 * 0x160c;
        bVar8 = M8(pbVar1);
        if (bVar24) {
          if (bVar8 + 8 < 0x100) {
            M8(pbVar1) = bVar8 + 8;
          }
          else {
            M8(pbVar1) = 0xff;
          }
        }
        else if (bVar8 != 0xff) {
          M8(pbVar1) = bVar8 + 1;
        }
      }
LAB_0040fe49:
      MI32(0x53be70 + 4 * (iVar10)) = MI32(0x53be70 + 4 * (iVar10)) + DAT_0053c378;
    }
    iVar10 = (int)DAT_021e7267;
    bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar10);
    *(uint8_t *)(arena + 0x53c408 + iVar10) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
    if (bVar8 == 0) {
      bVar8 = *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7274);
      *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7274) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
      if (bVar8 != 0) goto LAB_0040fec1;
      *(uint8_t *)(arena + 0x53c270 + iVar10) = 0;
    }
    else {
LAB_0040fec1:
      if ((type_i == 43) || (type_i == 44)) {
        if (*(char *)(arena + 0x53c270 + iVar10) == '\0') {
          MI32(0x53be70 + 4 * (iVar10)) = 0;
          *(uint8_t *)(arena + 0x53c270 + iVar10) = 1;
          iVar10 = uVar14 * 0x160c + (uint32_t)bVar15 * 0x24;
          uVar9 = *(uint16_t *)(arena + 0x237ff12 + iVar10);
          uVar18 = uVar9 & 0x3ff;
          *(uint16_t *)(arena + 0x237ff12 + iVar10) = uVar18;
          uVar11 = (uint32_t)(uVar9 >> 10);
          local_4 = uVar11 + 5;
          uVar19 = (uint32_t)(uint8_t)M8(0x535268 + 1 * ((uint32_t)(*(uint16_t *)(arena + 0x237ff02 + iVar10) >> 10) * 2));
          if (fast_i == 0) {
LAB_004100a7:
            if ((int)uVar19 < local_4 + -1) {
              *(uint16_t *)(arena + 0x237ff12 + iVar10) = ((short)local_4 + -6) * 0x400 | uVar18;
            }
            else {
LAB_004100bf:
              *(uint16_t *)(arena + 0x237ff12 + iVar10) = ((short)uVar19 + -5) * 0x400 | uVar18;
            }
          }
          else {
            if (uVar11 + 1 <= uVar19) goto LAB_004100bf;
            *(uint16_t *)(arena + 0x237ff12 + iVar10) = ((short)local_4 + -9) * 0x400 | uVar18;
          }
        }
        else if (0xfa < (int)MI32(0x53be70 + 4 * (iVar10))) {
          MI32(0x53be70 + 4 * (iVar10)) = MI32(0x53be70 + 4 * (iVar10)) + -0x42;
          iVar10 = uVar14 * 0x160c + (uint32_t)bVar15 * 0x24;
          uVar9 = *(uint16_t *)(arena + 0x237ff12 + iVar10);
          uVar18 = uVar9 & 0x3ff;
          *(uint16_t *)(arena + 0x237ff12 + iVar10) = uVar18;
          uVar11 = (uint32_t)(uVar9 >> 10);
          local_4 = uVar11 + 5;
          uVar19 = (uint32_t)(uint8_t)M8(0x535268 + 1 * ((uint32_t)(*(uint16_t *)(arena + 0x237ff02 + iVar10) >> 10) * 2));
          if (fast_i == 0) goto LAB_004100a7;
          if (uVar11 + 1 <= uVar19) goto LAB_004100bf;
          *(uint16_t *)(arena + 0x237ff12 + iVar10) = ((short)local_4 + -9) * 0x400 | uVar18;
        }
        DAT_021e7150 = 0x40a00000;
        MI32(0x53be70 + 4 * (DAT_021e7267)) = MI32(0x53be70 + 4 * (DAT_021e7267)) + DAT_0053c378;
      }
      else {
        if (*(char *)(arena + 0x53c270 + iVar10) == '\0') {
          MI32(0x53be70 + 4 * (iVar10)) = 0;
          *(uint8_t *)(arena + 0x53c270 + iVar10) = 1;
LAB_0040feed:
          pbVar1 = 0x237ff0c + (uint32_t)bVar15 * 0x24 + uVar14 * 0x160c;
          bVar8 = M8(pbVar1);
          if (bVar24) {
            if (0 < (int)(bVar8 - 8)) {
              bVar8 = bVar8 - 8;
              goto LAB_0040ff4e;
            }
            M8(pbVar1) = 1;
          }
          else if (1 < bVar8) {
            bVar8 = bVar8 - 1;
LAB_0040ff4e:
            M8(pbVar1) = bVar8;
          }
        }
        else if (0xfa < (int)MI32(0x53be70 + 4 * (iVar10))) {
          MI32(0x53be70 + 4 * (iVar10)) = MI32(0x53be70 + 4 * (iVar10)) + -0x42;
          goto LAB_0040feed;
        }
        MI32(0x53be70 + 4 * (iVar10)) = MI32(0x53be70 + 4 * (iVar10)) + DAT_0053c378;
      }
    }
    iVar10 = (int)DAT_021e7264;
    bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar10);
    *(uint8_t *)(arena + 0x53c408 + iVar10) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
    if (bVar8 == 0) {
      bVar8 = *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7271);
      *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7271) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
      if (bVar8 != 0) goto LAB_0041014c;
      *(uint8_t *)(arena + 0x53c270 + iVar10) = 0;
    }
    else {
LAB_0041014c:
      if (*(char *)(arena + 0x53c270 + iVar10) == '\0') {
        MI32(0x53be70 + 4 * (iVar10)) = 0;
        *(uint8_t *)(arena + 0x53c270 + iVar10) = 1;
LAB_00410182:
        uVar18 = *(uint16_t *)(arena + 0x237ff12 + (uint32_t)bVar15 * 0x24 + uVar14 * 0x160c) & 0xfc00;
        uVar9 = *(uint16_t *)(arena + 0x237ff12 + (uint32_t)bVar15 * 0x24 + uVar14 * 0x160c) & 0x3ff;
        *(uint16_t *)(arena + 0x237ff12 + (uint32_t)bVar15 * 0x24 + uVar14 * 0x160c) = uVar18;
        if (fast_i == 0) {
          if (0x2ce < (uint16_t)(uVar9 + 1)) goto LAB_004101ec;
          uVar9 = uVar9 + 1;
        }
        else if ((uint16_t)(uVar9 + 8) < 0x2cf) {
          uVar9 = uVar9 + 8;
        }
        else {
          uVar9 = uVar9 - 0x2c7;
        }
        *(uint16_t *)(arena + 0x237ff12 + (uint32_t)bVar15 * 0x24 + uVar14 * 0x160c) = uVar9 | uVar18;
      }
      else if (0xfa < (int)MI32(0x53be70 + 4 * (iVar10))) {
        MI32(0x53be70 + 4 * (iVar10)) = MI32(0x53be70 + 4 * (iVar10)) + -0x42;
        goto LAB_00410182;
      }
LAB_004101ec:
      DAT_021e7150 = 0x40a00000;
      MI32(0x53be70 + 4 * (iVar10)) = MI32(0x53be70 + 4 * (iVar10)) + DAT_0053c378;
    }
    iVar10 = (int)DAT_021e7265;
    bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar10);
    *(uint8_t *)(arena + 0x53c408 + iVar10) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
    if (bVar8 == 0) {
      bVar8 = *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7272);
      *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7272) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
      if (bVar8 != 0) goto LAB_0041026b;
      *(uint8_t *)(arena + 0x53c270 + iVar10) = 0;
    }
    else {
LAB_0041026b:
      if (*(char *)(arena + 0x53c270 + iVar10) == '\0') {
        MI32(0x53be70 + 4 * (iVar10)) = 0;
        *(uint8_t *)(arena + 0x53c270 + iVar10) = 1;
LAB_004102a1:
        puVar3 = (0x237ff12 + (uint32_t)bVar15 * 0x24 + uVar14 * 0x160c);
        uVar9 = M16(puVar3) & 0xfc00;
        uVar19 = M16(puVar3) & 0x3ff;
        M16(puVar3) = uVar9;
        sVar4 = (short)uVar19;
        if (fast_i == 0) {
          if ((int)(uVar19 - 1) < 0) {
            M16(puVar3) = uVar9 | 0x2cf;
          }
          else {
            M16(puVar3) = sVar4 - 1U | uVar9;
          }
        }
        else if ((int)(uVar19 - 8) < 0) {
          M16(puVar3) = sVar4 + 0x2c7U | uVar9;
        }
        else {
          M16(puVar3) = sVar4 - 8U | uVar9;
        }
      }
      else if (0xfa < (int)MI32(0x53be70 + 4 * (iVar10))) {
        MI32(0x53be70 + 4 * (iVar10)) = MI32(0x53be70 + 4 * (iVar10)) + -0x42;
        goto LAB_004102a1;
      }
      DAT_021e7150 = 0x40a00000;
      MI32(0x53be70 + 4 * (iVar10)) = MI32(0x53be70 + 4 * (iVar10)) + DAT_0053c378;
    }
    iVar10 = (int)DAT_021e726b;
    bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar10);
    *(uint8_t *)(arena + 0x53c408 + iVar10) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
    if (bVar8 == 0) {
      bVar8 = *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7275);
      *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7275) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
      if (bVar8 != 0) goto LAB_004103c1;
      if (*(char *)(arena + 0x53c270 + iVar10) == '\x01') {
        f4392f0();
        DAT_02378caa = 0;
        DAT_0051a9bc = 0xbf800000;
        uVar14 = DAT_02378c6c;
        bVar15 = DAT_023a3838;
      }
      *(uint8_t *)(arena + 0x53c270 + (int)DAT_021e726b) = 0;
    }
    else {
LAB_004103c1:
      if (*(char *)(arena + 0x53c270 + iVar10) == '\0') {
        if (M8(0x2399987 + 1 * (DAT_02378c77 * 0x144)) != '\0') {
          f4392f0();
          DAT_02378caa = 1;
          uVar14 = DAT_02378c6c;
          bVar15 = DAT_023a3838;
        }
        *(uint8_t *)(arena + 0x53c270 + (int)DAT_021e726b) = 1;
      }
      DAT_021e7150 = 0x40a00000;
      DAT_0051a9bc = 0x40a00000;
    }
    iVar10 = (int)DAT_021e726c;
    bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar10);
    *(uint8_t *)(arena + 0x53c408 + iVar10) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
    if (bVar8 == 0) {
      bVar8 = *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7277);
      *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7277) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
      if (bVar8 != 0) goto LAB_0041047a;
      *(uint8_t *)(arena + 0x53c270 + iVar10) = 0;
    }
    else {
LAB_0041047a:
      if (*(char *)(arena + 0x53c270 + iVar10) == '\0') {
        *(uint8_t *)(arena + 0x53c270 + iVar10) = 1;
        iVar10 = uVar14 * 0x160c + (uint32_t)bVar15 * 0x24;
        M8(0x237ff0c + 1 * (iVar10)) = M8(0x237ff0d + 1 * (iVar10));
        *(uint16_t *)(arena + 0x237ff12 + iVar10) = *(uint16_t *)(arena + 0x237ff10 + iVar10);
      }
    }
    iVar10 = (int)DAT_021e726d;
    bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar10);
    *(uint8_t *)(arena + 0x53c408 + iVar10) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
    if (bVar8 == 0) {
      bVar8 = *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7276);
      *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7276) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
      if (bVar8 == 0) {
        *(uint8_t *)(arena + 0x53c270 + iVar10) = 0;
        return;
      }
    }
    if (*(char *)(arena + 0x53c270 + iVar10) == '\0') {
      *(uint8_t *)(arena + 0x53c270 + iVar10) = 1;
      f4241f0(uVar14,bVar15);
      return;
    }
    break;
  case '\x06':
    if (DAT_023a3838 == 0xff) {
      f40ceb0();
      f498cc0(2);
      uVar14 = DAT_02378c6c;
    }
    if ((*(uint16_t *)(arena + 0x237ff02 + (uint32_t)DAT_023a3838 * 0x24 + uVar14 * 0x160c) & 0xfc00) !=
        0xd000) {
      f40ceb0();
      f498cc0(2);
      uVar14 = DAT_02378c6c;
    }
    uVar19 = (uint32_t)DAT_023a3838;
    iVar23 = uVar14 * 0x160c;
    iVar10 = uVar19 * 0x24 + iVar23;
    uVar9 = *(uint16_t *)(arena + 0x237ff06 + uVar19 * 0x24 + iVar23);
    if ((uVar9 & 0x1000) == 0) {
      if ((uVar9 & 0x6000) != 0) goto LAB_004109db;
      iVar10 = (int)DAT_021e728f;
      bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar10);
      *(uint8_t *)(arena + 0x53c408 + iVar10) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
      cVar7 = DAT_021e727b;
joined_r0x0041098c:
      if (bVar8 == 0) {
        bVar8 = *(uint8_t *)(arena + 0x53c408 + (int)cVar7);
        *(uint8_t *)(arena + 0x53c408 + (int)cVar7) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
        if (bVar8 == 0) {
          *(uint8_t *)(arena + 0x53c270 + iVar10) = 0;
          goto LAB_004109db;
        }
      }
      if (*(char *)(arena + 0x53c270 + iVar10) == '\0') {
        uVar12 = (uint8_t)(DAT_023a3838);
        *(uint8_t *)(arena + 0x53c270 + iVar10) = 1;
        f4241f0(uVar14,uVar12);
      }
    }
    else if ((uVar9 & 0x4000) == 0) {
      iVar22 = (int)DAT_021e728e;
      bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar22);
      iVar23 = (uint8_t)(bVar8);
      *(uint8_t *)(arena + 0x53c408 + iVar22) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
      if (bVar8 == 0) {
        bVar8 = *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e727a);
        iVar23 = (uint8_t)(bVar8);
        *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e727a) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
        if (bVar8 != 0) goto LAB_00410663;
        *(uint8_t *)(arena + 0x53c270 + iVar22) = 0;
      }
      else {
LAB_00410663:
        iVar23 = (uint8_t)(*(char *)(arena + 0x53c270 + iVar22));
        if (*(char *)(arena + 0x53c270 + iVar22) == '\0') {
          pbVar1 = 0x237ff00 + iVar10 + 0x21;
          M8(pbVar1) = M8(pbVar1) | 0x20;
          f4075a0(uVar14,uVar19,*(uint16_t *)(arena + 0x237ff00 + iVar10 + 0x20));
          uVar14 = DAT_02378c6c;
          iVar23 = (int)DAT_021e728e;
          *(uint8_t *)(arena + 0x53c270 + iVar23) = 1;
        }
      }
      iVar22 = (int)DAT_021e7291;
      bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar22);
      *(uint8_t *)(arena + 0x53c408 + iVar22) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
      if (bVar8 == 0) {
        bVar8 = *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e727d);
        *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e727d) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
        if (bVar8 != 0) goto LAB_004106eb;
        *(uint8_t *)(arena + 0x53c270 + iVar22) = 0;
      }
      else {
LAB_004106eb:
        if (*(char *)(arena + 0x53c270 + iVar22) == '\0') {
          pbVar1 = 0x237ff00 + iVar10 + 0x21;
          M8(pbVar1) = M8(pbVar1) & 0xdf;
          f4075a0(uVar14,DAT_023a3838,*(uint16_t *)(arena + 0x237ff00 + iVar10 + 0x20));
          *(uint8_t *)(arena + 0x53c270 + (int)DAT_021e7291) = 1;
          uVar14 = DAT_02378c6c;
        }
      }
      iVar23 = (int)DAT_021e728c;
      bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar23);
      *(uint8_t *)(arena + 0x53c408 + iVar23) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
      if (bVar8 == 0) {
        bVar8 = *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7278);
        iVar22 = (uint8_t)(bVar8);
        *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7278) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
        if (bVar8 != 0) goto LAB_0041077d;
        *(uint8_t *)(arena + 0x53c270 + iVar23) = 0;
      }
      else {
LAB_0041077d:
        if (*(char *)(arena + 0x53c270 + iVar23) == '\0') {
          uVar9 = *(uint16_t *)(arena + 0x237ff00 + iVar10 + 0x20) & 0xf000 |
                  *(short *)(arena + 0x237ff00 + iVar10 + 0x20) + 0x40U & 0xfff;
          *(uint16_t *)(arena + 0x237ff00 + iVar10 + 0x20) = uVar9;
          f4075a0(uVar14,DAT_023a3838,uVar9);
          *(uint8_t *)(arena + 0x53c270 + (int)DAT_021e728c) = 1;
LAB_00410812:
          uVar14 = DAT_02378c6c;
        }
        else if (0xfa < (int)MI32(0x53be70 + 4 * (iVar23))) {
          sVar4 = *(short *)(arena + 0x237ff00 + iVar10 + 0x20);
          MI32(0x53be70 + 4 * (iVar23)) = MI32(0x53be70 + 4 * (iVar23)) + -0xfa;
          bVar8 = DAT_023a3838;
          uVar9 = *(uint16_t *)(arena + 0x237ff00 + iVar10 + 0x20) & 0xf000 | sVar4 + 0x40U & 0xfff;
          *(uint16_t *)(arena + 0x237ff00 + iVar10 + 0x20) = uVar9;
          f4075a0(uVar14,bVar8,uVar9);
          goto LAB_00410812;
        }
        iVar22 = (int)DAT_021e728c;
        MI32(0x53be70 + 4 * (iVar22)) = MI32(0x53be70 + 4 * (iVar22)) + DAT_0053c378;
      }
      iVar23 = (int)DAT_021e728d;
      bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar23);
      *(uint8_t *)(arena + 0x53c408 + iVar23) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
      if (bVar8 == 0) {
        bVar8 = *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7279);
        iVar22 = (uint8_t)(bVar8);
        *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7279) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
        if (bVar8 != 0) goto LAB_00410884;
        *(uint8_t *)(arena + 0x53c270 + iVar23) = 0;
      }
      else {
LAB_00410884:
        if (*(char *)(arena + 0x53c270 + iVar23) == '\0') {
          uVar9 = *(uint16_t *)(arena + 0x237ff00 + iVar10 + 0x20) & 0xf000 |
                  *(short *)(arena + 0x237ff00 + iVar10 + 0x20) - 0x40U & 0xfff;
          *(uint16_t *)(arena + 0x237ff00 + iVar10 + 0x20) = uVar9;
          f4075a0(uVar14,DAT_023a3838,uVar9);
          *(uint8_t *)(arena + 0x53c270 + (int)DAT_021e728d) = 1;
LAB_00410919:
          uVar14 = DAT_02378c6c;
        }
        else if (0xfa < (int)MI32(0x53be70 + 4 * (iVar23))) {
          sVar4 = *(short *)(arena + 0x237ff00 + iVar10 + 0x20);
          MI32(0x53be70 + 4 * (iVar23)) = MI32(0x53be70 + 4 * (iVar23)) + -0xfa;
          bVar8 = DAT_023a3838;
          uVar9 = *(uint16_t *)(arena + 0x237ff00 + iVar10 + 0x20) & 0xf000 | sVar4 - 0x40U & 0xfff;
          *(uint16_t *)(arena + 0x237ff00 + iVar10 + 0x20) = uVar9;
          f4075a0(uVar14,bVar8,uVar9);
          goto LAB_00410919;
        }
        iVar22 = (int)DAT_021e728d;
        MI32(0x53be70 + 4 * (iVar22)) = MI32(0x53be70 + 4 * (iVar22)) + DAT_0053c378;
      }
      iVar10 = (int)DAT_021e7290;
      bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar10);
      *(uint8_t *)(arena + 0x53c408 + iVar10) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
      cVar7 = DAT_021e727c;
      goto joined_r0x0041098c;
    }
LAB_004109db:
    iVar10 = (int)DAT_021e728b;
    bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar10);
    *(uint8_t *)(arena + 0x53c408 + iVar10) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
    if (bVar8 == 0) {
      bVar8 = *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e727e);
      *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e727e) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
      if (bVar8 == 0) {
        *(uint8_t *)(arena + 0x53c270 + iVar10) = 0;
        return;
      }
    }
    if (*(char *)(arena + 0x53c270 + iVar10) == '\0') {
      f486d70();
      *(uint8_t *)(arena + 0x53c270 + (int)DAT_021e728b) = 1;
      return;
    }
    break;
  case '\n':
    iVar23 = (int)DAT_021e726e;
    bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar23);
    iVar10 = 0;
    *(uint8_t *)(arena + 0x53c408 + iVar23) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
    if (bVar8 == 0) {
      bVar8 = *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7284);
      iVar10 = 0;
      *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7284) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
      if (bVar8 != 0) goto LAB_00410ab2;
      *(uint8_t *)(arena + 0x53c270 + iVar23) = 0;
    }
    else {
LAB_00410ab2:
      if (*(char *)(arena + 0x53c270 + iVar23) == '\0') {
        local_4 = iVar10;
        f4071c0(uVar14,M8(0x2380a1e + 1 * (uVar14 * 0x160c + (uint32_t)(uint8_t)M8(0x2380a21 + 1 * (uVar14 * 0x160c)))),
                     DAT_0239bd73,1);
        f498cc0(2);
        *(uint8_t *)(arena + 0x53c270 + (int)DAT_021e726e) = 1;
        iVar10 = local_4;
      }
    }
    iVar23 = (int)DAT_021e726f;
    bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar23);
    bVar15 = (uint8_t)iVar10;
    *(uint8_t *)(arena + 0x53c408 + iVar23) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
    if (bVar8 == bVar15) {
      bVar8 = *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7285);
      *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7285) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
      if (bVar8 != bVar15) goto LAB_00410b63;
      *(uint8_t *)(arena + 0x53c270 + iVar23) = bVar15;
    }
    else {
LAB_00410b63:
      if (*(uint8_t *)(arena + 0x53c270 + iVar23) == bVar15) {
        f4392f0();
        f4867f0();
        *(uint8_t *)(arena + 0x53c270 + (int)DAT_021e726f) = 1;
      }
    }
    iVar10 = (int)DAT_021e7270;
    bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar10);
    *(uint8_t *)(arena + 0x53c408 + iVar10) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
    if (bVar8 == bVar15) {
      bVar8 = *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7286);
      *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7286) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
      if (bVar8 == bVar15) goto LAB_00410bcd;
    }
    if (*(uint8_t *)(arena + 0x53c270 + iVar10) == bVar15) {
      f4392f0();
      f486890();
      *(uint8_t *)(arena + 0x53c270 + (int)DAT_021e7270) = 1;
      return;
    }
    break;
  case '\x10':
    iVar10 = (int)DAT_021e7282;
    bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar10);
    *(uint8_t *)(arena + 0x53c408 + iVar10) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
    if (bVar8 == 0) {
      bVar8 = *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7287);
      *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7287) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
      if (bVar8 != 0) goto LAB_0040f4aa;
      *(uint8_t *)(arena + 0x53c270 + iVar10) = 0;
    }
    else {
LAB_0040f4aa:
      if (*(char *)(arena + 0x53c270 + iVar10) == '\0') {
        f486f30();
        uVar14 = DAT_02378c6c;
        *(uint8_t *)(arena + 0x53c270 + (int)DAT_021e7282) = 1;
      }
    }
    iVar10 = (int)DAT_021e7283;
    bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar10);
    *(uint8_t *)(arena + 0x53c408 + iVar10) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
    if (bVar8 == 0) {
      bVar8 = *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7288);
      *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7288) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
      if (bVar8 == 0) {
        *(uint8_t *)(arena + 0x53c270 + iVar10) = 0;
        goto switchD_0040f432_caseD_2;
      }
    }
    if (*(char *)(arena + 0x53c270 + iVar10) == '\0') {
      f486f70();
      uVar14 = DAT_02378c6c;
      *(uint8_t *)(arena + 0x53c270 + (int)DAT_021e7283) = 1;
    }
switchD_0040f432_caseD_2:
    iVar10 = (int)DAT_021e7242;
    bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar10);
    *(uint8_t *)(arena + 0x53c408 + iVar10) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
    if (bVar8 == 0) {
      bVar8 = *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7257);
      *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7257) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
      if (bVar8 != 0) goto LAB_0040f594;
      *(uint8_t *)(arena + 0x53c270 + iVar10) = 0;
    }
    else {
LAB_0040f594:
      fVar5 = DAT_0052bbbc - DAT_0053be6c;
      DAT_0052bbc4 = DAT_0052bbbc;
      DAT_0052bbbc = fVar5;
      if (fVar5 < 0.19634955f) {
        DAT_0052bbbc = 0.19634955f;
      }
      *(uint8_t *)(arena + 0x53c270 + iVar10) = 1;
    }
    iVar10 = (int)DAT_021e7243;
    bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar10);
    *(uint8_t *)(arena + 0x53c408 + iVar10) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
    if (bVar8 == 0) {
      bVar8 = *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7258);
      *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7258) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
      if (bVar8 != 0) goto LAB_0040f620;
      *(uint8_t *)(arena + 0x53c270 + iVar10) = 0;
    }
    else {
LAB_0040f620:
      fVar5 = DAT_0053be6c + DAT_0052bbbc;
      DAT_0052bbc4 = DAT_0052bbbc;
      DAT_0052bbbc = fVar5;
      if (1.5707964f < fVar5) {
        DAT_0052bbbc = 1.5707964f;
      }
      *(uint8_t *)(arena + 0x53c270 + iVar10) = 1;
    }
    iVar10 = (int)DAT_021e7244;
    bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar10);
    *(uint8_t *)(arena + 0x53c408 + iVar10) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
    if (bVar8 == 0) {
      bVar8 = *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7259);
      *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e7259) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
      if (bVar8 != 0) goto LAB_0040f6ae;
      *(uint8_t *)(arena + 0x53c270 + iVar10) = 0;
    }
    else {
LAB_0040f6ae:
      DAT_02219710 = DAT_0221970c;
      DAT_0221970c = DAT_0221970c - (DAT_0053be6c + DAT_0053be6c);
      if (DAT_0221970c < 0.0) {
        DAT_0221970c = DAT_0221970c + 6.2831855f;
      }
      *(uint8_t *)(arena + 0x53c270 + iVar10) = 1;
    }
    iVar10 = (int)DAT_021e7245;
    bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar10);
    *(uint8_t *)(arena + 0x53c408 + iVar10) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
    if (bVar8 == 0) {
      bVar8 = *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e725a);
      *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e725a) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
      if (bVar8 != 0) goto LAB_0040f744;
      *(uint8_t *)(arena + 0x53c270 + iVar10) = 0;
    }
    else {
LAB_0040f744:
      DAT_02219710 = DAT_0221970c;
      DAT_0221970c = DAT_0053be6c + DAT_0053be6c + DAT_0221970c;
      if (6.2831855f < DAT_0221970c) {
        DAT_0221970c = DAT_0221970c - 6.2831855f;
      }
      *(uint8_t *)(arena + 0x53c270 + iVar10) = 1;
    }
    iVar10 = (int)DAT_021e7247;
    bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar10);
    *(uint8_t *)(arena + 0x53c408 + iVar10) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
    if (bVar8 == 0) {
      bVar8 = *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e725c);
      *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e725c) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
      if (bVar8 != 0) goto LAB_0040f7e0;
      *(uint8_t *)(arena + 0x53c270 + iVar10) = 0;
    }
    else {
LAB_0040f7e0:
      DAT_0052bbc8 = DAT_0052bbc0;
      DAT_0052bbc0 = DAT_0053be6c * 80.0 + DAT_0052bbc0;
      fast_i = M8(0x536410 + 1 * ((uint32_t)*(uint8_t *)(arena + 0x2399880 + DAT_02378c77 * 0x144) * 4 +
                                    uVar14));
      if ((float)fast_i < DAT_0052bbc0) {
        DAT_0052bbc0 = (float)fast_i;
      }
      *(uint8_t *)(arena + 0x53c270 + iVar10) = 1;
    }
    bVar15 = 0;
    iVar10 = (int)DAT_021e7246;
    bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar10);
    *(uint8_t *)(arena + 0x53c408 + iVar10) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
    if (bVar8 == 0) {
      bVar8 = *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e725b);
      *(uint8_t *)(arena + 0x53c408 + (int)DAT_021e725b) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
      if (bVar8 != 0) goto LAB_0040f89d;
      *(uint8_t *)(arena + 0x53c270 + iVar10) = 0;
    }
    else {
LAB_0040f89d:
      DAT_0052bbc8 = DAT_0052bbc0;
      DAT_0052bbc0 = DAT_0052bbc0 - DAT_0053be6c * 80.0;
      if (DAT_0052bbc0 < 60.0) {
        DAT_0052bbc0 = 60.0;
      }
      *(uint8_t *)(arena + 0x53c270 + iVar10) = 1;
    }
    if (DAT_0239b377 != '\x10') {
      iVar10 = (int)DAT_021e723c;
      bVar8 = *(uint8_t *)(arena + 0x53c408 + iVar10);
      *(uint8_t *)(arena + 0x53c408 + iVar10) = bVar8 >> 1 & 0x7e | bVar8 & 0xfe;
      if (bVar8 == 0) {
LAB_00410bcd:
        *(uint8_t *)(arena + 0x53c270 + iVar10) = bVar15;
        return;
      }
      if (*(char *)(arena + 0x53c270 + iVar10) == '\0') {
        if (((DAT_023a3838 < 0xfe) || (DAT_023a3836 < 0xfe)) ||
           (DAT_02378c54 >> 4 <= (int)((uint32_t)(uint8_t)M8(0x239997d + 1 * (DAT_02378c77 * 0x144)) * 0x3c))) {
          f40ceb0();
          if (DAT_023a3838 == 0xff) {
            if (((DAT_023a3836 != 0xff) && (*(int *)(arena + DAT_00560738 + 4) != 3)) &&
               (M32(DAT_00560738 + 0x48) != 0)) {
              host_call1(M32(DAT_00560738 + 0x48), DAT_00560738);
            }
          }
          else {
            if (DAT_0239b377 == '\x01') {
              f498c70();
            }
            f40ceb0();
            if (DAT_023a3838 == 0xff) {
              f4863a0();
              *(uint8_t *)(arena + 0x53c270 + (int)DAT_021e723c) = 1;
              return;
            }
            if ((*(uint16_t *)(arena + 0x237ff02 + (uint32_t)DAT_023a3838 * 0x24 + DAT_02378c6c * 0x160c) &
                0xfc00) == 0xd000) {
              f498cc0(6);
            }
            else {
              f498cc0(4);
            }
          }
        }
        *(uint8_t *)(arena + 0x53c270 + (int)DAT_021e723c) = 1;
        return;
      }
    }
    break;
  case '\x16':
    if (DAT_0053c514 == 1) {
      f498cc0(2);
      return;
    }
  }
  return;
}
#undef DAT_00518de0
#undef DAT_0051a9bc
#undef DAT_0052bbbc
#undef DAT_0052bbc0
#undef DAT_0052bbc4
#undef DAT_0052bbc8
#undef DAT_00534e84
#undef DAT_00534ff0
#undef DAT_00535268
#undef DAT_00535269
#undef DAT_00536410
#undef DAT_0053be6c
#undef DAT_0053be70
#undef DAT_0053c378
#undef DAT_0053c394
#undef DAT_0053c398
#undef DAT_0053c39c
#undef DAT_0053c3a0
#undef DAT_0053c3a4
#undef DAT_0053c439
#undef DAT_0053c43a
#undef DAT_0053c43b
#undef DAT_0053c43c
#undef DAT_0053c43d
#undef DAT_0053c43e
#undef DAT_0053c450
#undef DAT_0053c451
#undef DAT_0053c457
#undef DAT_0053c459
#undef DAT_0053c45d
#undef DAT_0053c45f
#undef DAT_0053c462
#undef DAT_0053c514
#undef DAT_00560730
#undef DAT_00560738
#undef DAT_005608c8
#undef DAT_005608cc
#undef DAT_005608d0
#undef DAT_005608d4
#undef DAT_005608d8
#undef DAT_005608dc
#undef DAT_005608e0
#undef DAT_005608e4
#undef DAT_005608ec
#undef DAT_02191e60
#undef DAT_02191e7c
#undef DAT_02191ee4
#undef DAT_02191ee8
#undef DAT_02191fe8
#undef DAT_02191ff8
#undef DAT_021e7130
#undef DAT_021e7150
#undef DAT_021e7200
#undef DAT_021e7204
#undef DAT_021e7208
#undef DAT_021e7209
#undef DAT_021e720e
#undef DAT_021e7210
#undef DAT_021e7211
#undef DAT_021e7212
#undef DAT_021e7214
#undef DAT_021e7215
#undef DAT_021e7216
#undef DAT_021e7217
#undef DAT_021e7218
#undef DAT_021e7219
#undef DAT_021e721a
#undef DAT_021e721b
#undef DAT_021e721c
#undef DAT_021e721e
#undef DAT_021e721f
#undef DAT_021e7220
#undef DAT_021e7221
#undef DAT_021e7222
#undef DAT_021e7223
#undef DAT_021e7224
#undef DAT_021e7225
#undef DAT_021e7226
#undef DAT_021e7227
#undef DAT_021e7228
#undef DAT_021e7229
#undef DAT_021e723c
#undef DAT_021e7242
#undef DAT_021e7243
#undef DAT_021e7244
#undef DAT_021e7245
#undef DAT_021e7246
#undef DAT_021e7247
#undef DAT_021e7257
#undef DAT_021e7258
#undef DAT_021e7259
#undef DAT_021e725a
#undef DAT_021e725b
#undef DAT_021e725c
#undef DAT_021e7262
#undef DAT_021e7263
#undef DAT_021e7264
#undef DAT_021e7265
#undef DAT_021e7266
#undef DAT_021e7267
#undef DAT_021e726a
#undef DAT_021e726b
#undef DAT_021e726c
#undef DAT_021e726d
#undef DAT_021e726e
#undef DAT_021e726f
#undef DAT_021e7270
#undef DAT_021e7271
#undef DAT_021e7272
#undef DAT_021e7273
#undef DAT_021e7274
#undef DAT_021e7275
#undef DAT_021e7276
#undef DAT_021e7277
#undef DAT_021e7278
#undef DAT_021e7279
#undef DAT_021e727a
#undef DAT_021e727b
#undef DAT_021e727c
#undef DAT_021e727d
#undef DAT_021e727e
#undef DAT_021e7282
#undef DAT_021e7283
#undef DAT_021e7284
#undef DAT_021e7285
#undef DAT_021e7286
#undef DAT_021e7287
#undef DAT_021e7288
#undef DAT_021e728b
#undef DAT_021e728c
#undef DAT_021e728d
#undef DAT_021e728e
#undef DAT_021e728f
#undef DAT_021e7290
#undef DAT_021e7291
#undef DAT_021e7292
#undef DAT_0221970c
#undef DAT_02219710
#undef DAT_02378c44
#undef DAT_02378c45
#undef DAT_02378c54
#undef DAT_02378c6c
#undef DAT_02378c74
#undef DAT_02378c75
#undef DAT_02378c77
#undef DAT_02378c7c
#undef DAT_02378ca2
#undef DAT_02378caa
#undef DAT_0237f420
#undef DAT_0237f430
#undef DAT_0237f493
#undef DAT_0237f495
#undef DAT_0237f498
#undef DAT_0237f4f1
#undef DAT_0237f4f2
#undef DAT_0237ff00
#undef DAT_0237ff01
#undef DAT_0237ff0c
#undef DAT_0237ff0d
#undef DAT_0237ff12
#undef DAT_02380a1d
#undef DAT_02380a1e
#undef DAT_02380a21
#undef DAT_02399977
#undef DAT_0239997d
#undef DAT_0239997e
#undef DAT_02399987
#undef DAT_0239ab9a
#undef DAT_0239ab9b
#undef DAT_0239ab9c
#undef DAT_0239b377
#undef DAT_0239bd72
#undef DAT_0239bd73
#undef DAT_023a3836
#undef DAT_023a3838
#undef DAT_023a383b

/* 0x4114e0: count the screenshot files Screenshots\Picture_%03d.bmp (up to 998) and stop at the first gap. */
void f4114e0(void) {
    uint32_t local_10 = M32(0x53736cu);   /* host-side CString object */
    int32_t iVar1, iVar2;
    f4b8c6b(0x519088u);
    iVar2 = 1;
    do {
        f4d0315(&local_10, 0x519068u, iVar2);
        iVar1 = f4b88ac(local_10, 2);
        if (iVar1 == -1) {
            f4d0315(&local_10, 0x51904cu, iVar2);
            f4a2070(2, local_10);
            break;
        }
        f4b858e((uint32_t)iVar1);
        iVar2 += 1;
    } while (iVar2 < 999);
    f4d2e04(0);   /* Ghidra shows no argument here: UNVERIFIED */
}

/* 0x4115a0: as f4114e0 for VideoStream\Picture_%04d.bmp (up to 9998), only when 0x53c3b4 is set. */
void f4115a0(void) {
    uint32_t local_10 = M32(0x53736cu);   /* host-side CString object */
    int32_t iVar1, iVar2;
    if (MI32(0x53c3b4u) != 0) {
        f4b8c6b(0x5190d0u);
        iVar2 = 1;
        do {
            f4d0315(&local_10, 0x5190b0u, iVar2);
            iVar1 = f4b88ac(local_10, 2);
            if (iVar1 == -1) {
                f4d0315(&local_10, 0x519094u, iVar2);
                f4a2070(2, local_10);
                break;
            }
            f4b858e((uint32_t)iVar1);
            iVar2 += 1;
        } while (iVar2 < 9999);
    }
    f4d2e04(0);   /* Ghidra shows no argument here: UNVERIFIED */
}

/* 0x411660: read a setting of the settings section (TRUE/FALSE, MEDIUM, numbers) into the dword at
   param_3 (an arena address). The 8-byte local of the original is a host buffer here. */
void f411660(uint32_t param_1, uint32_t param_2, uint32_t param_3) {
    uint8_t local_8[8];
    int32_t iVar1 = f4b8e14(param_1, local_8);
    uint32_t uVar2;
    if (iVar1 == 0) {
        iVar1 = f4b8de7(param_1, 0x519104u, param_2);
        if (iVar1 != 0 && f4b9cf0(param_2, 0x519100u) != 0) {
            return;
        }
        iVar1 = f4b8de7(param_1, 0x519104u, param_2);
        if (iVar1 != 0) {
            if (f4b9cf0(param_2, 0x5190f8u) == 0) { M32(param_3) = 1; return; }
            if (f4b9cf0(param_2, 0x5190f0u) == 0) { M32(param_3) = 0; return; }
            if (f4b9cf0(param_2, 0x5190ecu) == 0) { M32(param_3) = 2; return; }
            if (f4b9cf0(param_2, 0x5190e4u) == 0) { M32(param_3) = 1; return; }
            if (f4b9cf0(param_2, 0x5190dcu) == 0) { M32(param_3) = 0; return; }
            uVar2 = f4b8d22(param_2);
            M32(param_3) = uVar2;
        }
    }
}

/* 0x411780: the byte-valued variant of f411660 (same settings section); the result is the byte at param_3. */
void f411780(uint32_t param_1, uint32_t param_2, uint32_t param_3) {
    uint8_t local_8[8];
    int32_t iVar2 = f4b8e14(param_1, local_8);
    uint8_t uVar1;
    if (iVar2 != 0) {
        return;
    }
    iVar2 = f4b8de7(param_1, 0x519104u, param_2);
    if ((iVar2 == 0 || f4b9cf0(param_2, 0x519100u) == 0) &&
        (iVar2 = f4b8de7(param_1, 0x519104u, param_2), iVar2 != 0)) {
        if (f4b9cf0(param_2, 0x5190f8u) == 0) {
            M8(param_3) = 1;
            f4b8e36(param_1, local_8);
            return;
        }
        if (f4b9cf0(param_2, 0x5190f0u) == 0) {
            M8(param_3) = 0;
            f4b8e36(param_1, local_8);
            return;
        }
        uVar1 = f4b8d22(param_2);
        M8(param_3) = uVar1;
    }
    f4b8e36(param_1, local_8);
}

/* Format helpers of the CString family. The objects are host-side here (not arena addresses). */
void f4b8b92(uint8_t *obj, uint32_t fmt, ...);
void f4d31e0(uint8_t *obj);
void f4b8019(uint32_t text, int32_t mode, uint32_t len, int32_t handle);

/* 0x411860: write settings.dat (resolution, depth, texture detail, volumes, music). The Y resolution is
   taken from a table keyed by the X resolution; for other X values the original uses a pointer to a host
   object here, which this version does not model (UNVERIFIED). */
/* ORIGINAL BUG (docs/original-bugs.md, 0x411860, seen): for a screen width other than the listed ones, ResolutionY is written from an empty CString (a meaningless number); this version writes 0 instead (UNVERIFIED). */
void f411860(void) {
    uint8_t local_64[8], local_5d[8], local_56[10], local_4c[64];
    uint32_t local_6c, local_68 = M32(0x53736cu), res, yres;
    int32_t iVar1;
    local_6c = M32(0x53736cu);
    f4b8b92(local_64, 0x5191f8u);
    f4b8b92(local_5d, 0x5191f0u);
    f4b8b92(local_56, 0x5191e8u);
    res = MI32(0x51a640u);
    yres = 0;
    if (res < 0x501) {
        if (res == 0x500) { yres = 0x400; }
        else if (res == 0x280) { yres = 0x1e0; }
        else if (res == 800) { yres = 0x258; }
        else if (res == 0x400) { yres = 0x300; }
    } else {
        if (res == 0x640) { yres = 0x4b0; }
        else if (res == 0x800) { yres = 0x600; }
    }
    iVar1 = f4b8183(0x5191d8u, 0x518f84u);
    if (iVar1 != 0) {
        f4d0315(&local_6c, 0x5191b0u);
        f4b8b92(local_4c, 0x51919cu, res);
        f4d31e0(local_4c);
        f4b8b92(local_4c, 0x519188u, yres);
        f4d31e0(local_4c);
        f4b8b92(local_4c, 0x519174u, M32(0x518e2cu));
        f4d31e0(local_4c);
        f4b8b92(local_4c, 0x519160u,
                (uint32_t)(uintptr_t)(local_56 + (int32_t)M32(0x518e34u) * -7));   /* UNVERIFIED */
        f4d31e0(local_4c);
        f4b8b92(local_4c, 0x51914cu, M32(0x518e30u));
        f4d31e0(local_4c);
        f4b8b92(local_4c, 0x519138u, M8(0x239ab9bu));
        f4d31e0(local_4c);
        f4b8b92(local_4c, 0x519124u, M8(0x239ab9cu));
        f4d31e0(local_4c);
        f4b8b92(local_4c, 0x519108u, M8(0x239ab9au));
        f4d31e0(local_4c);
        f4b8019(local_6c, 1, M32(local_6c - 8u), iVar1);   /* length word of the host object: UNVERIFIED */
        f4b7f9c(iVar1);
    }
    f4d2e04(0);   /* Ghidra shows no argument here: UNVERIFIED */
    (void)local_68;
}
