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
                    return f40d413();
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

/* BLOCKED (not written): see notes/P9.02-c-reconstruction.md */
uint32_t f40d413(void) {
    TODO_BODY();
}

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

/* BLOCKED (not written): see notes/P9.02-c-reconstruction.md */
void f40e970(void) {
    TODO_BODY();
}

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
