/* P9.12: reconstruction of 40 functions at 0x477f30-0x47ec10 (C99, gcc, -fno-strict-aliasing -fwrapv).
   Sources: Ghidra C (extracted_out/decomp/functions/<addr>.c, private) and the explanations in the notes
   (the spec). Memory is the flat arena: an address is an offset into arena[].
   Original bugs keep their code and carry an ORIGINAL BUG comment (docs/original-bugs.md).

   Thiscall functions (Ghidra `in_ECX` = this) take the object as the first parameter `self`.
   The CString core of this module (0x47dc20..0x47e890) uses one layout: self+4 data address,
   self+8 length, self+12 allocated size; the reference count of the data is the byte at data-1
   (0 or 0xff = not shared, otherwise the number of sharers minus one).

   Stack locals whose address is passed to a game or library function live in the arena scratch
   area below (the real stack is not in the arena). */
#include "arena.h"
#include "protos.h"

/* ---- other modules and library code (declared here, not in protos.h) ---- */
extern int32_t  f4a25d0(uint32_t s);                 /* string length helper (0x4a25d0), used by 0x47c600 */
extern void     f4a1f00(uint32_t self, uint32_t a, uint32_t s);   /* string assign (0x4a1f00) */
extern void     f4a1fb0(uint32_t p);                 /* release string buffer (0x4a1fb0) */
extern void     f4a1fc0(uint32_t p);                 /* release object (0x4a1fc0) */
extern uint32_t f4a2100(uint32_t s, uint32_t n);     /* string copy into new buffer (0x4a2100) */
extern void     f4a2430(uint32_t p);                 /* (0x4a2430) */
extern uint32_t f4a2720(void);                       /* (0x4a2720) */
extern void     f4a2730(void);                       /* (0x4a2730) */
extern void     f4a2620(void);                       /* (0x4a2620) */
extern void     f4a2510(uint32_t a, uint32_t b, uint32_t c, uint32_t d, uint32_t e, uint32_t f);
extern void     f4a2500(uint32_t p);
extern void     f4a1e40(uint32_t a, uint32_t b, uint32_t c, uint32_t d, uint32_t e, uint32_t f);
extern void     f4a1f80(uint32_t a);
extern void     f438f80(void);
extern void     f4d0315(uint32_t dst, uint32_t src); /* CString assign (0x4d0315) */
extern void     f4d2e04(void);                       /* (0x4d2e04) */
extern void     f4d2b68(uint32_t p);                 /* game free (0x4d2b68) */
extern void     lib_004d7bab(uint32_t self, uint32_t id, uint32_t parent);  /* MFC CDialog ctor */
extern void     lib_004d35c3(uint32_t self);         /* MFC control ctor */
extern void     lib_004e03b2(uint32_t self);         /* MFC control dtor */
extern void     lib_004d2e04(uint32_t self);         /* MFC CString dtor */
extern void     lib_004d77e1(uint32_t self);         /* MFC CDialog dtor */
extern uint32_t f4d2b3f(uint32_t size);              /* game allocator (0x4d2b3f) */
extern void     f467350(uint32_t p);                 /* (0x467350) */
extern void     f4b9630(uint32_t dst, uint32_t src, uint32_t n);   /* memmove (0x4b9630) */
extern void     f4cbd3c(void);                       /* range error, does not return (0x4cbd3c) */
extern void     f4cbb10(void);                       /* length error, does not return (0x4cbb10) */
extern void     host_Sleep(uint32_t ms);             /* Sleep */

/* arena scratch for stack-like buffers (outside the game image, which ends below 0x2400000) */
#define SCRATCH_BUF   0x2600000u   /* 1024-byte string buffer used by 0x47c600 */
#define SCRATCH_CSTR  0x2600400u   /* one CString slot used by 0x47c6c0 */
#define EMPTY_STR     0x4ededcu    /* DAT_004ededc: shared empty string data */

/* ---- CString core helpers (layout in the header comment) ---- */
#define S_DATA(s) M32((s) + 4u)
#define S_LEN(s)  M32((s) + 8u)
#define S_CAP(s)  M32((s) + 12u)

static void s_clear(uint32_t s) {
    M32(s + 4u) = 0;
    M32(s + 8u) = 0;
    M32(s + 12u) = 0;
}

/* release one reference of the data at d (d != 0): free it when it was not shared */
static void s_unref(uint32_t d) {
    uint8_t c = M8(d - 1u);
    if (c == 0 || c == 0xff) {
        f4d2b68(d - 1u);
    } else {
        M8(d - 1u) = (uint8_t)(c - 1);
    }
}

/* length of a NUL-terminated arena string (the loop of the original, which stops at 0xffffffff) */
static uint32_t astrlen(uint32_t p) {
    uint32_t n = 0;
    while (M8(p + n) != 0) n++;
    return n;
}

/* copy n bytes of the arena from src to dst (non-overlapping) */
static void acopy(uint32_t dst, uint32_t src, uint32_t n) {
    uint32_t i;
    for (i = 0; i < n; i++) M8(dst + i) = M8(src + i);
}

/* keep only [pos, pos+n) of the string itself (the aliased case of assign and substr) */
static void s_substr_in_place(uint32_t s, uint32_t pos, uint32_t n) {
    uint32_t end = n + pos, rest, cut, newlen, p;
    if (S_LEN(s) < end) f4cbd3c();
    f47e5e0(s);
    rest = S_LEN(s) - end;
    cut = (rest >= 0xffffffffu) ? 0xffffffffu : rest;
    if (rest >= 0xffffffffu || cut != 0) {
        p = S_DATA(s) + end;
        f4b9630(p, p + cut, rest - cut);
        newlen = S_LEN(s) - cut;
        if (f47e4c0(s, newlen, 0) != 0) f47e4a0(s, newlen);
    }
    f47e5e0(s);
    if (S_LEN(s) < pos) pos = S_LEN(s);
    if (pos == 0) return;
    f4b9630(S_DATA(s), S_DATA(s) + pos, S_LEN(s) - pos);
    newlen = S_LEN(s) - pos;
    if (f47e4c0(s, newlen, 0) != 0) f47e4a0(s, newlen);
}

/* take another reference to the buffer of src */
static void s_share(uint32_t s, uint32_t src) {
    uint32_t sd = S_DATA(src);
    if (sd == 0) sd = EMPTY_STR;
    S_DATA(s) = sd;
    S_LEN(s) = S_LEN(src);
    S_CAP(s) = S_CAP(src);
    M8(sd - 1u) = (uint8_t)(M8(sd - 1u) + 1);
}

/* "assign n bytes from src" as in 0x47ddc0 / 0x47e7f0 (the two are the same code) */
static void s_assign(uint32_t self, uint32_t src, uint32_t n) {
    uint32_t d = S_DATA(self);
    uint8_t c = 0;
    if (n > 0xfffffffdu) f4cbb10();
    if (d != 0) c = M8(d - 1u);
    if (d == 0 || c == 0 || c == 0xff) {
        if (n == 0) { f47e6c0(self, 1); return; }
        if (S_CAP(self) < 0x20u && n <= S_CAP(self)) goto copy;
        f47e6c0(self, 1);
    } else if (n == 0) {
        M8(d - 1u) = (uint8_t)(c - 1);
        s_clear(self);
        return;
    }
    f47e8a0(self, n);
copy:
    acopy(S_DATA(self), src, n);
    S_LEN(self) = n;
    M8(S_DATA(self) + n) = 0;
}

/* 0x477f30  Ghidra FUN_00477f30 : scales the 0x48-byte records of 0x2219b9b.. by a factor
   table 0x536a50 indexed by the record's byte at +0x00 (see the record table note). */
void f477f30(void) {
    uint32_t p = 0x2219b9bu;
    do {
        int32_t i = (int8_t)M8(p - 3);
        if (i != -1) {
            uint32_t u = M8(0x536a50u + M8(p));
            MI32(0x2399894u + (uint32_t)(i * 4)) = (int32_t)((uint32_t)MI32(0x2399894u + (uint32_t)(i * 4)) * u) >> 1;
            MI32(0x23999d8u + (uint32_t)(i * 4)) = (int32_t)((uint32_t)MI32(0x23999d8u + (uint32_t)(i * 4)) * u) >> 1;
            M8(0x2399930u + (uint32_t)i) = (uint8_t)(((int32_t)((uint32_t)M8(0x2399930u + (uint32_t)i) * u)) >> 1);
            M8(0x2399a74u + (uint32_t)i) = (uint8_t)(((int32_t)((uint32_t)M8(0x2399a74u + (uint32_t)i) * u)) >> 1);
        }
        p += 0x48;
    } while ((int32_t)p < 0x2219cbb);
}

/* 0x47acd0  Ghidra FUN_0047acd0 : releases four string objects and clears the slots of the
   object table at 0x52dcb4 (first 0x00 .. 0x13c dwords, 0x130 skipped, then 0x38..0xa8). */
void f47acd0(void) {
    int32_t i;
    if (M32(0x2192070u) != 0) { f4a1fb0(M32(0x2192070u)); M32(0x2192070u) = 0; }
    if (M32(0x2192104u) != 0) { f4a1fb0(M32(0x2192104u)); M32(0x2192104u) = 0; }
    if (M32(0x2192108u) != 0) { f4a1fb0(M32(0x2192108u)); M32(0x2192108u) = 0; }
    if (M32(0x219210cu) != 0) { f4a1fb0(M32(0x219210cu)); M32(0x219210cu) = 0; }
    i = 0xe8;
    M32(M32(0x52dcb4u)) = 0;
    M32(0x2191e94u) = 0;
    do {
        if (i != 0x130) {
            f467350(M32(M32(0x52dcb4u) + (uint32_t)i));
        }
        i += 4;
    } while (i < 0x144);
    M32(0x2219b38u) = 0;
    i = 0x38;
    do {
        f4a1fc0(M32(M32(0x52dcb4u) + (uint32_t)i));
        i += 4;
    } while (i < 0xac);
}

/* 0x47c600  Ghidra FUN_0047c600 : assigns a string truncated to at most p4 characters, dropping
   characters from the end until its length (f4a25d0) is <= p4. Copy limit 0x3fe characters. */
void f47c600(uint32_t p1, uint32_t p2, uint32_t p3, int32_t p4) {
    int32_t i = 0;
    int32_t n = f4a25d0(p3);
    uint32_t src = p3;
    uint8_t c;
    if (n <= p4) {
        f4a1f00(p1, p2, p3);
        return;
    }
    c = M8(src);
    for (; c != 0 && i < 0x3fe; i++) {
        M8(SCRATCH_BUF + (uint32_t)i) = c;
        src++;
        c = M8(src);
    }
    M8(SCRATCH_BUF + (uint32_t)i) = 0;
    n = f4a25d0(SCRATCH_BUF);
    for (; p4 < n && i > 0; i--) {
        M8(SCRATCH_BUF + (uint32_t)(i - 1)) = 0;
        n = f4a25d0(SCRATCH_BUF);
    }
    f4a1f00(p1, p2, SCRATCH_BUF);
}

/* 0x47c6c0  Ghidra FUN_0047c6c0 : chooses the multiplayer menu caption by the state at
   object+0x10 (0 arc, 1 sch, 2 tak, 3 str, 4 nothing, others str), replaces the string in
   0x2192070 with it, then calls f4d2e04. */
void f47c6c0(void) {
    uint32_t caption;
    switch (M32(M32(0x52dcb4u) + 0x10u)) {
    case 0:  caption = 0x52a160u; break;   /* images\menuitems\multiplayer\arc... */
    case 1:  caption = 0x52a130u; break;   /* ...\sch... */
    case 2:  caption = 0x52a108u; break;   /* ...\tak... */
    case 3:  caption = 0x52a0dcu; break;   /* ...\str... */
    case 4:  f4d2e04(); return;
    default: caption = 0x52a0dcu; break;
    }
    M32(SCRATCH_CSTR) = M32(0x53736cu);
    f4d0315(SCRATCH_CSTR, caption);
    if (M32(0x2192070u) != 0) {
        f4a1fb0(M32(0x2192070u));
        M32(0x2192070u) = 0;
    }
    M32(0x2192070u) = f4a2100(M32(SCRATCH_CSTR), 0);
    f4d2e04();
}

/* 0x47db50  Ghidra FUN_0047db50 : loads images\MenuItems\StartBild.jpg into 0x21e71e8. */
void f47db50(void) {
    M32(0x21e71e8u) = f4a2100(0x52a188u, 0);
}

/* 0x47db70  Ghidra FUN_0047db70 : releases 0x21e71e8.
   Suspicious (not yet checked against the original): the test is `== 0`, so the buffer is only
   released when it is already zero, and the release is called with 0. Kept as in the original. */
void f47db70(void) {
    if (M32(0x21e71e8u) == 0) {
        f4a1fb0(0);
        M32(0x21e71e8u) = 0;
    }
}

/* 0x47db90  Ghidra FUN_0047db90 : one start-screen step: draws the start picture and waits 2 s.
   Only the calls are reconstructed; their arguments are the ones of the Ghidra text. */
void f47db90(void) {
    if (f4a2720() == 0) {
        host_Sleep(5);
        return;
    }
    f4a2510(0, 0, M32(0x51a634u), M32(0x51a638u), M32(0x51a830u), M32(0x51a82cu));
    f438f80();
    f4a2500(M32(0x21e71e8u));
    f4a1e40(0, 0, 0, 0, 800, 600);
    f4a2730();
    f4a2620();
    f4a1f80(1);
    host_Sleep(2000);
}

/* 0x47dc20  Ghidra FUN_0047dc20 : CString(char): the byte is copied, the data is empty. */
void f47dc20(uint32_t self, uint32_t p) {
    M8(self) = M8(p);
    s_clear(self);
}

/* 0x47dc40  Ghidra FUN_0047dc40 : ~CString-like release of the data, then the fields are cleared. */
void f47dc40(uint32_t self) {
    uint32_t d = S_DATA(self);
    if (d != 0) s_unref(d);
    s_clear(self);
}

/* 0x47dc80  Ghidra FUN_0047dc80 : CString::operator=(const CString &src). Self-assignment
   shortens the string in place (memmove, see the original); otherwise a shared copy when the
   source is shared, or a copy of the bytes. */
void f47dc80(uint32_t self, uint32_t src) {
    uint32_t n = S_LEN(src);
    if (self == src) {
        int32_t iVar3, iVar7;
        if (S_LEN(self) < n) f4cbd3c();
        f47e5e0(self);
        iVar3 = (int32_t)(S_LEN(self) - n);
        iVar7 = -1;
        if (iVar3 != 0) {
            uint32_t at = n + S_DATA(self);
            iVar7 = iVar3;
            f4b9630(at, at + (uint32_t)iVar7, (uint32_t)(iVar3 - iVar7));
            iVar7 = (int32_t)S_LEN(self) - iVar7;
            if (f47e4c0(self, (uint32_t)iVar7, 0) != 0) {
                f47e4a0(self, (uint32_t)iVar7);
            }
        }
        f47e5e0(self);
        return;
    }
    if (n != 0) {
        uint32_t d = S_DATA(src);
        if (d == 0) d = EMPTY_STR;
        if (M8(d - 1u) < 0xfeu) {
            uint32_t dd;
            f47e6c0(self, 1);
            dd = S_DATA(src);
            if (dd == 0) dd = EMPTY_STR;
            S_DATA(self) = dd;
            S_LEN(self) = S_LEN(src);
            S_CAP(self) = S_CAP(src);
            M8(dd - 1u) = (uint8_t)(M8(dd - 1u) + 1);
            return;
        }
    }
    if (f47e4c0(self, n, 1) != 0) {
        uint32_t d = S_DATA(src);
        if (d == 0) d = EMPTY_STR;
        acopy(S_DATA(self), d, n);
        S_LEN(self) = n;
        M8(S_DATA(self) + n) = 0;
    }
}

/* 0x47ddc0  Ghidra FUN_0047ddc0 : assign from a NUL-terminated arena string. */
void f47ddc0(uint32_t self, uint32_t p) {
    s_assign(self, p, astrlen(p));
}

/* 0x47de70  Ghidra FUN_0047de70 : append a NUL-terminated arena string. */
void f47de70(uint32_t self, uint32_t p) {
    uint32_t n = astrlen(p);
    uint32_t total;
    uint32_t d;
    uint8_t c = 0;
    if (-S_LEN(self) - 1u <= n) f4cbb10();
    if (n == 0) return;
    total = S_LEN(self) + n;
    if (total > 0xfffffffdu) f4cbb10();
    d = S_DATA(self);
    if (d != 0) c = M8(d - 1u);
    if (d == 0 || c == 0 || c == 0xff) {
        if (total == 0) {
            if (d == 0) return;
            f47e4a0(self, 0);
            return;
        }
        if (total <= S_CAP(self)) goto copy;
    } else if (total == 0) {
        M8(d - 1u) = (uint8_t)(c - 1);
        f47e6c0(self, 0);
        return;
    }
    f47e8a0(self, total);
copy:
    acopy(S_DATA(self) + S_LEN(self), p, n);
    S_LEN(self) = total;
    M8(S_DATA(self) + total) = 0;
}

/* 0x47df40  Ghidra FUN_0047df40 : Delete(first, count). The memmove and the length update are
   as in the original; the shared case copies the string first (copy on write). */
void f47df40(uint32_t self, uint32_t first, uint32_t count) {
    uint32_t d, rem, newlen;
    uint8_t c;
    if (S_LEN(self) < first) f4cbd3c();
    d = S_DATA(self);
    if (d != 0 && (c = M8(d - 1u)) != 0 && c != 0xff) {
        uint32_t n;
        M8(d - 1u) = (uint8_t)(c - 1);
        s_clear(self);
        n = astrlen(d);
        if (f47e4c0(self, n, 1) != 0) {
            acopy(S_DATA(self), d, n);
            f47e4a0(self, n);
        }
    }
    rem = S_LEN(self) - first;
    if (rem < count) count = rem;
    if (count == 0) return;
    {
        uint32_t at = S_DATA(self) + first;
        f4b9630(at, at + count, rem - count);
    }
    newlen = S_LEN(self) - count;
    if (newlen > 0xfffffffdu) f4cbb10();
    d = S_DATA(self);
    c = 0;
    if (d != 0) c = M8(d - 1u);
    if (d == 0 || c == 0 || c == 0xff) {
        if (newlen == 0) {
            if (d == 0) return;
            S_LEN(self) = 0;
            M8(d) = 0;
            return;
        }
        if (newlen <= S_CAP(self)) goto set;
    } else if (newlen == 0) {
        M8(d - 1u) = (uint8_t)(c - 1);
        f47e6c0(self, 0);
        return;
    }
    f47e8a0(self, newlen);
set:
    S_LEN(self) = newlen;
    M8(S_DATA(self) + newlen) = 0;
}

/* 0x47e4a0  Ghidra FUN_0047e4a0 : sets the length and writes the terminator. */
void f47e4a0(uint32_t self, uint32_t n) {
    S_LEN(self) = n;
    M8(S_DATA(self) + n) = 0;
}

/* 0x47e4c0  Ghidra FUN_0047e4c0 : prepare the buffer for n characters. flag != 0 means the
   buffer may be replaced; returns 1 when the caller must copy the new text, 0 when the string
   became empty. The allocation (0x47e8a0) is not reconstructed yet, see the TODO there. */
uint32_t f47e4c0(uint32_t self, uint32_t n, int8_t flag) {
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
                    s_clear(self);
                    return 0;
                }
                f4d2b68(d - 1u);
            }
            s_clear(self);
            return 0;
        }
        if (flag != 0) {
            if (S_CAP(self) < 0x20u && n <= S_CAP(self)) return 1;
            if (d != 0) {
                c = M8(d - 1u);
                if (c != 0 && c != 0xff) {
                    M8(d - 1u) = (uint8_t)(c - 1);
                    s_clear(self);
                    f47e8a0(self, n);
                    return 1;
                }
                f4d2b68(d - 1u);
            }
            s_clear(self);
            f47e8a0(self, n);
            return 1;
        }
        if (n <= S_CAP(self)) return 1;
    } else if (n == 0) {
        M8(d - 1u) = (uint8_t)(c - 1);
        s_clear(self);
        return 0;
    }
    f47e8a0(self, n);
    return 1;
}

/* 0x47e5e0  Ghidra FUN_0047e5e0 : copy-on-write. A shared buffer is replaced by a private copy
   of the same text. An unshared or locked buffer is left alone. */
void f47e5e0(uint32_t self) {
    uint32_t d = S_DATA(self);
    uint8_t c;
    if (d == 0) return;
    c = M8(d - 1u);
    if (c == 0 || c == 0xff) return;
    M8(d - 1u) = (uint8_t)(c - 1);
    s_clear(self);
    s_assign(self, d, astrlen(d));
}

/* 0x47e6c0  Ghidra FUN_0047e6c0 : release the buffer when flag != 0, then clear the fields. */
void f47e6c0(uint32_t self, int8_t flag) {
    if (flag != 0) {
        uint32_t d = S_DATA(self);
        if (d != 0) s_unref(d);
    }
    s_clear(self);
}

/* 0x47e7f0  Ghidra FUN_0047e7f0 : assign n bytes from the arena at src (the same code as
   0x47ddc0, with the length given). */
void f47e7f0(uint32_t self, uint32_t src, uint32_t n) {
    s_assign(self, src, n);
}

/* 0x47e890  Ghidra FUN_0047e890 : returns the maximum length (0xfffffffd). */
uint32_t f47e890(uint32_t self) {
    (void)self;
    return 0xfffffffdu;
}

/* 0x47e8a0  CString allocate buffer for n characters: capacity n|0x1f, then 0x47e920 (the original's
   catch handler that retries with exactly n is not reconstructed) */
void f47e8a0(uint32_t self, uint32_t n) {
    uint32_t cap = n | 0x1f;
    int32_t size;
    if (cap > 0xfffffffdu) cap = n;
    size = (int32_t)(cap + 2);
    if (size < 0) size = 0;
    f47e920(self, cap, f4d2b3f((uint32_t)size));
}

/* 0x47ec10  Ghidra FUN_0047ec10 : initialises the table at 0x23a3aa2 (words, 0xffff and 0 in
   pairs up to 0x23a3aca), then sets the scalars below. Widths: the loop uses 16-bit stores; the
   scalars are taken as 16-bit too (not checked against the Ghidra types yet). */
void f47ec10(void) {
    uint32_t p = 0x23a3aa2u;
    do {
        M16(p - 2u) = 0xffff;
        M16(p) = 0;
        p += 4u;
    } while ((int32_t)p < 0x23a3aca);
    M16(0x23a3aa0u) = 0;
    M16(0x23a3aa2u) = 1;
    M16(0x23a38a0u) = 0;
    M16(0x23a3844u) = 0;
    M16(0x23a3846u) = 0;
    M16(0x23a3ac8u) = 1;
    M16(0x23a3842u) = 0x1ff;
}

/* ---- not reconstructed yet (bodies trap when run) ---- */

void f4782e0(void) {
    TODO_BODY();
}

/* 0x478030  Ghidra FUN_00478030: copies the two side-state bytes and the per-slot values of the object at
   PTR_DAT_0052dcb4 into its table (slots 0x184..0x198 and 0x1e8..0x1f8 get 0 or 3), then sets the 15
   entries at +0x184 .. from the flags at +0x148..+0x157 (the store is skipped for entries 9, 11, 13, 14),
   and the value is DAT_005203b0 or DAT_005203c4. Checked against the Ghidra text; the bytes read
   from the object are the ones the Ghidra text names (undefined1 array of PTR_DAT_0052dcb4). L1 only:
   calls f469ab0 (P9.11). */
void f469ab0(void);

void f478030(void) {
    uint32_t base = M32(0x52dcb4u);
    uint32_t i;
    int32_t iVar3;
    uint8_t cVar5;
    if (base == 0) return;
    M32(M32(base + 0xecu) + 0x20u) = M32(base + 0xacu);
    M32(M32(base + 0xe8u) + 0x20u) = M32(base + 0xb0u);
    M8(0x534e90u) = M8(0x218fcc8u + (uint32_t)MI32(M32(base + 0x110u) + 0x20u));
    iVar3 = 0xf0;
    M8(0x534e91u) = M8(0x218fcc8u + (uint32_t)MI32(M32(base + 0x114u) + 0x20u));
    M8(0x2219b9cu) = M8(0x534e90u);
    M8(0x2219be4u) = M8(0x534e91u);
    i = 0x2219b99u;
    do {
        uint32_t slot = M32(base + (uint32_t)iVar3);
        iVar3 += 4;
        MI32(M32(slot) + 0x20u) = (int32_t)(int8_t)M8(i);
        i += 0x48u;
    } while (iVar3 < 0x100);

    if (M32(base + 0x10u) == 4) {
        if (M8(0x2219b8cu + M32(0x221d384u) * 0x12u) == 0) {
            iVar3 = 0x184;
            do {
                uint32_t slot = M32(base + (uint32_t)iVar3);
                iVar3 += 4;
                M32(slot) = 0;
            } while (iVar3 < 0x198);
            iVar3 = 0x1e8;
            do {
                M32(M32(base + (uint32_t)iVar3 - 0x24u)) = 3;
                {
                    uint32_t slot = M32(base + (uint32_t)iVar3);
                    iVar3 += 4;
                    M32(slot) = 3;
                }
            } while (iVar3 < 0x1f8);
            f469ab0();
        }
        if (M32(base + 0x10u) == 4) {
            M32(M32(M32(base + 0xe8u) + 0x28u)) = 0;
            M32(M32(M32(base + 0xe8u) + 0x30u)) = 1;
            M32(M32(M32(base + 0xe8u) + 0x30u) + 4u) = 0;
            goto lab_781bb;
        }
    }
    M32(M32(M32(base + 0xe8u) + 0x28u)) = 1;
    M32(M32(M32(base + 0xe8u) + 0x30u)) = 1;
    M32(M32(M32(base + 0xe8u) + 0x30u) + 4u) = 3;
lab_781bb:
    cVar5 = 0;
    if (M32(0x21e7154u) == 1) {
        int32_t k;
        for (k = 0; k < 0xf; k++) {
            /* the flag byte for entry k: Ghidra's switch, offsets 0x14d.. of the object */
            static const uint32_t flag_off[15] = {
                0x14d, 0x150, 0x152, 0x154, 0x156, 0x149, 0x14b, 0x14e,
                0x151, 0x153, 0x155, 0x157, 0x148, 0x14a, 0x14c };
            cVar5 = M8(base + flag_off[k]);
            if (k == 9 || k == 11 || k == 13 || k == 14) continue;  /* goto LAB_00478290: no store */
            {
                uint32_t v = M32(0x5203b0u);
                if (cVar5 == 0) v = M32(0x5203c4u);
                M32(M32(base + (uint32_t)k * 4u + 0x184u) + 0x28u) = v;
            }
        }
    }
    (void)i;
}

void f47ada0(void) {
    TODO_BODY();
}

void f47b750(int32_t param_1) {
    TODO_BODY();
}

void f47c770(void) {
    TODO_BODY();
}

void f47c9f0(uint32_t param_1, uint8_t param_2) {
    TODO_BODY();
}

void f47cc20(int32_t param_1, uint32_t param_2) {
    TODO_BODY();
}

void f47d140(void) {
    TODO_BODY();
}

void f47d240(void) {
    TODO_BODY();
}

void f47d430(uint32_t param_1, uint32_t param_2) {
    TODO_BODY();
}

void f47d630(int32_t param_1, uint32_t param_2) {
    TODO_BODY();
}

/* 0x47e1f0  CString::assign(src, pos, n), thiscall, returns self (objdump 0x47e1f0..0x47e3eb). Aliased
   source (self == src): the text is cut down to [pos, pos+n) in place. Else a whole, sharable source
   buffer (reference count < 0xfe) is shared; otherwise the characters are copied. */
uint32_t f47e1f0(uint32_t self, uint32_t src, uint32_t pos, uint32_t count) {
    uint32_t avail, n, d, sd;
    uint8_t c = 0;
    if (S_LEN(src) < pos) f4cbd3c();
    avail = S_LEN(src) - pos;
    n = (count < avail) ? count : avail;
    if (self == src) {
        s_substr_in_place(self, pos, n);
        return self;
    }
    if (n != 0 && n == S_LEN(src)) {
        sd = S_DATA(src);
        if (sd == 0) sd = EMPTY_STR;
        if (M8(sd - 1u) < 0xfe) {
            d = S_DATA(self);
            if (d != 0) s_unref(d);
            s_clear(self);
            s_share(self, src);
            return self;
        }
    }
    if (f47e890(self) < n) f4cbb10();
    d = S_DATA(self);
    if (d != 0) c = M8(d - 1u);
    if (d == 0 || c == 0 || c == 0xff) {
        if (n == 0) { f47e6c0(self, 1); return self; }
        if (S_CAP(self) <= 0x1f && S_CAP(self) >= n) goto copy;
        f47e6c0(self, 1);
    } else if (n == 0) {
        M8(d - 1u) = (uint8_t)(c - 1);
        f47e6c0(self, 0);
        return self;
    }
    f47e8a0(self, n);
copy:
    sd = S_DATA(src);
    if (sd == 0) sd = EMPTY_STR;
    acopy(S_DATA(self), sd + pos, n);
    S_LEN(self) = n;
    M8(S_DATA(self) + n) = 0;
    return self;
}

/* 0x47e3f0  CString::find(pattern, pos, n), thiscall: the first position >= pos where the n bytes of
   `pattern` occur, else -1. With n == 0 it returns pos while pos <= length. */
uint32_t f47e3f0(uint32_t self, uint32_t pattern, uint32_t pos, uint32_t n) {
    uint32_t len, p, i, left, rest;
    if (n == 0 && pos <= S_LEN(self)) return pos;
    len = S_LEN(self);
    if (pos >= len) return 0xffffffffu;
    rest = len - pos;
    if (n > rest) return 0xffffffffu;
    p = S_DATA(self) + pos;
    left = rest - n + 1;
    for (;;) {
        uint32_t found = 0, start = p;
        for (i = 0; i < left; i++) {                     /* memchr */
            if (M8(start + i) == M8(pattern)) { found = start + i; break; }
        }
        if (found == 0) return 0xffffffffu;
        for (i = 0; i < n; i++) if (M8(found + i) != M8(pattern + i)) break;
        if (i == n) return found - S_DATA(self);
        left = left + start - found - 1;
        p = found + 1;
    }
}

/* 0x47e710  CString::append(src, pos, n), thiscall, returns self */
uint32_t f47e710(uint32_t self, uint32_t src, uint32_t pos, uint32_t count) {
    uint32_t avail, n, newlen, d, sd;
    uint8_t c = 0;
    if (S_LEN(src) < pos) f4cbd3c();
    avail = S_LEN(src) - pos;
    n = (avail < count) ? avail : count;
    if (0xffffffffu - S_LEN(self) <= n) f4cbb10();
    if (n == 0) return self;
    newlen = S_LEN(self) + n;
    if (newlen > 0xfffffffdu) f4cbb10();
    d = S_DATA(self);
    if (d != 0) c = M8(d - 1u);
    if (d == 0 || c == 0 || c == 0xff) {
        if (newlen == 0) {
            if (d == 0) return self;
            S_LEN(self) = newlen;
            M8(d) = 0;
            return self;
        }
        if (S_CAP(self) >= newlen) goto copy;
    } else if (newlen == 0) {
        M8(d - 1u) = (uint8_t)(c - 1);
        f47e6c0(self, 0);
        return self;
    }
    f47e8a0(self, newlen);
copy:
    sd = S_DATA(src);
    if (sd == 0) sd = EMPTY_STR;
    acopy(S_DATA(self) + S_LEN(self), sd + pos, n);
    S_LEN(self) = newlen;
    M8(S_DATA(self) + newlen) = 0;
    return self;
}

/* 0x47e060  CString::substr(return slot, pos, n), thiscall: builds a new string in `out` and returns it.
   out+0 gets the low byte of pos (the empty allocator object of the return value). */
uint32_t f47e060(uint32_t self, uint32_t out, uint32_t first, uint32_t count) {
    uint32_t avail, n, sd;
    M8(out) = (uint8_t)first;
    s_clear(out);
    if (S_LEN(self) < first) f4cbd3c();
    avail = S_LEN(self) - first;
    n = (count < avail) ? count : avail;
    if (out == self) {
        s_substr_in_place(out, first, n);
        return out;
    }
    if (n != 0 && n == S_LEN(self)) {
        sd = S_DATA(self);
        if (sd == 0) sd = EMPTY_STR;
        if (M8(sd - 1u) < 0xfe) {
            f47e6c0(out, 1);
            s_share(out, self);
            return out;
        }
    }
    if (f47e4c0(out, n, 1) != 0) {
        sd = S_DATA(self);
        if (sd == 0) sd = EMPTY_STR;
        acopy(S_DATA(out), sd + first, n);
        S_LEN(out) = n;
        M8(S_DATA(out) + n) = 0;
    }
    return out;
}

/* 0x47e920  second half of the buffer allocation: moves the text into the new buffer `buf` of capacity
   `cap` (the original takes self in EBX, cap in ESI and buf in the frame of 0x47e8a0, which it is entered
   from by fall-through). buf[0] is the reference count byte. */
void f47e920(uint32_t self, uint32_t cap, uint32_t buf) {
    uint32_t len = S_LEN(self), d;
    if (len != 0) {
        uint32_t k = (len <= cap) ? len : cap;
        acopy(buf + 1u, S_DATA(self), k);
    }
    d = S_DATA(self);
    len = S_LEN(self);
    if (d != 0) s_unref(d);
    S_LEN(self) = 0;
    S_DATA(self) = buf + 1u;
    M8(buf) = 0;
    S_CAP(self) = cap;
    if (len > cap) len = cap;
    S_LEN(self) = len;
    M8(S_DATA(self) + len) = 0;
}

/* 0x47e9e0  dialog constructor (CDialog with resource 0x67), thiscall, returns self. The two CString
   members at +0x5c/+0x60 start as the shared empty string; +0x64 is an MFC control. */
uint32_t f47e9e0(uint32_t self, uint32_t parent) {
    lib_004d7bab(self, 0x67, parent);
    M32(self + 0x5c) = M32(0x53736c);
    M32(self + 0x60) = M32(0x53736c);
    lib_004d35c3(self + 0x64);
    M32(self + 0x64) = 0x4ef5ec;
    M32(self) = 0x4edf80;
    return self;
}

/* 0x47ea60  scalar deleting destructor of the dialog */
uint32_t f47ea60(uint32_t self, uint8_t param_1) {
    f47ea80(self);
    if ((param_1 & 1) != 0) f4d2b68(self);
    return self;
}

/* 0x47ea80  dialog destructor */
void f47ea80(uint32_t self) {
    lib_004e03b2(self + 0x64);
    lib_004d2e04(self + 0x60);
    lib_004d2e04(self + 0x5c);
    lib_004d77e1(self);
}
