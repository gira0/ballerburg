/* CString model of the game (MFC build), shared by the P9 modules: each module that needs it includes this
   file. Same layout and helpers as the P9.12 module (0x47dc20..0x47e8a0), so the two can be checked against
   each other. Game-derived C, public with decomp/ (Simon's decision 2026-12-27).

   Object layout (self = the CString address, thiscall):
     self+4 data pointer, self+8 length, self+12 allocated size (capacity).
     The data bytes follow the reference count byte at data-1: 0 or 0xff = not shared, otherwise
     the number of sharers minus one. Empty strings point at EMPTY_STR (0x4ededc, shared).
   Allocation: f4d2b3f(size) (game allocator, 0x4d2b3f) returns the block; the data is block+1.
   Release: f4d2b68(block) (game free, 0x4d2b68).

   Here 0x47e8a0 and its tail 0x47e920 are written (they were TODO in P9.12): the new capacity is
   (n | 0x1f) (or n when that is above 0xfffffffd), the block is capacity+2 bytes, and the old text is
   copied up to the old length or the capacity, whichever is smaller. The old block is released by the
   same rule as s_unref. Verified by reading the disassembly (0x47e8a0..0x47e930); not run against the
   emulator. */
#ifndef CSTRING_MODEL_H
#define CSTRING_MODEL_H

#include <stdint.h>
#include "arena.h"

#define CS_EMPTY 0x4ededcu   /* DAT_004ededc: shared empty data */
#define S_DATA(s) M32((s) + 4u)
#define S_LEN(s)  M32((s) + 8u)
#define S_CAP(s)  M32((s) + 12u)

/* game procedures used by the model (other modules / runtime) */
extern uint32_t f4d2b3f(uint32_t size);   /* allocator, returns the block */
extern void     f4d2b68(uint32_t block);  /* free */
extern void     f4cbb10(void);            /* length error, does not return */

static void cs_clear(uint32_t s) {
    M32(s + 4u) = 0;
    M32(s + 8u) = 0;
    M32(s + 12u) = 0;
}

/* release one reference of the data at d (d != 0) */
static void cs_unref(uint32_t d) {
    uint8_t c = M8(d - 1u);
    if (c == 0 || c == 0xff) {
        f4d2b68(d - 1u);
    } else {
        M8(d - 1u) = (uint8_t)(c - 1);
    }
}

static uint32_t cs_astrlen(uint32_t p) {
    uint32_t n = 0;
    while (M8(p + n) != 0) n++;
    return n;
}

static void cs_acopy(uint32_t dst, uint32_t src, uint32_t n) {
    uint32_t i;
    for (i = 0; i < n; i++) M8(dst + i) = M8(src + i);
}

/* 0x47e8a0 + 0x47e920: allocate a new block for n characters and move the text into it. */
static void cs_grow(uint32_t self, uint32_t n) {
    uint32_t cap = n | 0x1fu;
    uint32_t alloc, block, oldlen, copy_n, oldd;
    if (cap > 0xfffffffdu) cap = n;
    alloc = cap + 2u;
    if ((int32_t)alloc < 0) alloc = 0;
    block = f4d2b3f(alloc);
    oldlen = S_LEN(self);
    copy_n = oldlen;
    if (copy_n > cap) copy_n = cap;
    if (oldlen != 0) {
        cs_acopy(block + 1u, S_DATA(self), copy_n);
    }
    oldd = S_DATA(self);
    if (oldd != 0) cs_unref(oldd);
    S_LEN(self) = 0;
    S_DATA(self) = block + 1u;
    M8(block) = 0;
    S_CAP(self) = cap;
    S_LEN(self) = copy_n;
    M8(block + 1u + copy_n) = 0;
}

/* 0x47dc40: release the data, clear the fields */
static void cs_release(uint32_t self) {
    uint32_t d = S_DATA(self);
    if (d != 0) cs_unref(d);
    cs_clear(self);
}

/* 0x47e4a0: set the length and the terminator (the buffer is already large enough) */
static void cs_set_len(uint32_t self, uint32_t n) {
    S_LEN(self) = n;
    M8(S_DATA(self) + n) = 0;
}

/* 0x47e4c0: prepare the buffer for n characters. flag != 0: the buffer may be replaced. Returns 1 when
   the caller must copy the new text, 0 when the string became empty. */
static uint32_t cs_prepare(uint32_t self, uint32_t n, int8_t flag) {
    uint32_t d;
    uint8_t c = 0;
    if (n > 0xfffffffdu) f4cbb10();
    d = S_DATA(self);
    if (d != 0) c = M8(d - 1u);
    if (d == 0 || c == 0 || c == 0xff) {
        if (n == 0) {
            if (flag == 0) {
                if (d != 0) {
                    S_LEN(self) = 0;
                    M8(d) = 0;
                }
                return 0;
            }
            if (d != 0) {
                c = M8(d - 1u);
                if (c != 0 && c != 0xff) {
                    M8(d - 1u) = (uint8_t)(c - 1);
                    cs_clear(self);
                    return 0;
                }
                f4d2b68(d - 1u);
            }
            cs_clear(self);
            return 0;
        }
        if (flag != 0) {
            if (S_CAP(self) < 0x20u && n <= S_CAP(self)) return 1;
            if (d != 0) {
                c = M8(d - 1u);
                if (c != 0 && c != 0xff) {
                    M8(d - 1u) = (uint8_t)(c - 1);
                    cs_clear(self);
                    cs_grow(self, n);
                    return 1;
                }
                f4d2b68(d - 1u);
            }
            cs_clear(self);
            cs_grow(self, n);
            return 1;
        }
        if (n <= S_CAP(self)) return 1;
    } else if (n == 0) {
        M8(d - 1u) = (uint8_t)(c - 1);
        cs_clear(self);
        return 0;
    }
    cs_grow(self, n);
    return 1;
}

/* 0x47e6c0: release the buffer when flag != 0, then clear the fields */
static void cs_drop(uint32_t self, int8_t flag) {
    if (flag != 0) {
        uint32_t d = S_DATA(self);
        if (d != 0) cs_unref(d);
    }
    cs_clear(self);
}

/* 0x47dc80 (other source): assign the CString src to self (the non-self-assignment part). */
static void cs_copy_from(uint32_t self, uint32_t src) {
    uint32_t n = S_LEN(src);
    if (n != 0) {
        uint32_t d = S_DATA(src);
        if (d == 0) d = CS_EMPTY;
        if (M8(d - 1u) < 0xfeu) {
            uint32_t dd;
            cs_drop(self, 1);
            dd = S_DATA(src);
            if (dd == 0) dd = CS_EMPTY;
            S_DATA(self) = dd;
            S_LEN(self) = S_LEN(src);
            S_CAP(self) = S_CAP(src);
            M8(dd - 1u) = (uint8_t)(M8(dd - 1u) + 1);
            return;
        }
    }
    if (cs_prepare(self, n, 1) != 0) {
        uint32_t d = S_DATA(src);
        if (d == 0) d = CS_EMPTY;
        cs_acopy(S_DATA(self), d, n);
        S_LEN(self) = n;
        M8(S_DATA(self) + n) = 0;
    }
}

/* 0x47ddc0 / 0x47e7f0: assign n bytes from the arena at src */
static void cs_assign_bytes(uint32_t self, uint32_t src, uint32_t n) {
    uint32_t d = S_DATA(self);
    uint8_t c = 0;
    if (n > 0xfffffffdu) f4cbb10();
    if (d != 0) c = M8(d - 1u);
    if (d == 0 || c == 0 || c == 0xff) {
        if (n == 0) { cs_drop(self, 1); return; }
        if (S_CAP(self) < 0x20u && n <= S_CAP(self)) goto copy;
        cs_drop(self, 1);
    } else if (n == 0) {
        M8(d - 1u) = (uint8_t)(c - 1);
        cs_clear(self);
        return;
    }
    cs_grow(self, n);
copy:
    cs_acopy(S_DATA(self), src, n);
    S_LEN(self) = n;
    M8(S_DATA(self) + n) = 0;
}

#endif
