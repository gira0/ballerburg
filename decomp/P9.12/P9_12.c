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
extern void     f4d0315(uint32_t dst, uint32_t fmt, ...); /* CString::Format (0x4d0315) */
extern void     f4d2e04(uint32_t self);              /* CString destructor (0x4d2e04), thiscall */
#define MI8(a) ((int32_t)*(int8_t *)(arena + (a)))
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

void f4a2550(int32_t a);
void f4a23b0(uint32_t a);
void f4a25c0(uint32_t a, uint32_t b, uint32_t c, uint32_t d, int32_t e, int32_t f, int32_t g, int32_t h);
void f4a1f50(uint32_t a, uint32_t b, uint32_t c, uint32_t d);
void f499c20(void);
void f4696e0(void);
void f46a5c0(void);
void f46adc0(void);
void f467760(uint32_t obj, int32_t flag);
void f45a040(uint32_t a, uint32_t b, uint32_t c, uint32_t d);
void f458ae0(uint32_t a, uint32_t b, uint32_t c, uint32_t d, uint32_t e, int32_t f, int32_t g);

/* ---- message lines and word wrap (stack CStrings live in arena scratch, 16 bytes each) ---- */
#define T_TEXT  0x2600500u   /* the new line being stored */
#define T_REST  0x2600510u
#define T_LINE  0x2600520u
#define T_WORD  0x2600530u
#define T_PART  0x2600540u
#define T_SPACE 0x2600550u
#define T_EMPTY_TEXT 0x21e71ecu   /* DAT_021e71ec: the game's empty text */

/* a CString built from a C string in the arena */
static void s_make(uint32_t s, uint32_t text) {
    f47e6c0(s, 0);
    f47e7f0(s, text, astrlen(text));
}

static uint32_t s_text(uint32_t s) { return S_DATA(s) != 0 ? S_DATA(s) : EMPTY_STR; }

/* CString assignment into a stored line: share the buffer when possible, else copy */
static void s_store(uint32_t dst, uint32_t src) {
    uint32_t n = S_LEN(src);
    if (n != 0 && M8(s_text(src) - 1u) < 0xfe) {
        f47e6c0(dst, 1);
        s_share(dst, src);
    } else if (f47e4c0(dst, n, 1) != 0) {
        acopy(S_DATA(dst), s_text(src), n);
        f47e4a0(dst, n);
    }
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
    M32(SCRATCH_CSTR) = M32(0x53736cu);
    switch (M32(M32(0x52dcb4u) + 0x10u)) {
    case 0:  caption = 0x52a160u; break;   /* images\menuitems\multiplayer\arc... */
    case 1:  caption = 0x52a130u; break;   /* ...\sch... */
    case 2:  caption = 0x52a108u; break;   /* ...\tak... */
    case 3:  caption = 0x52a0dcu; break;   /* ...\str... */
    case 4:  f4d2e04(SCRATCH_CSTR); return;
    default: caption = 0x52a0dcu; break;
    }
    f4d0315(SCRATCH_CSTR, caption);
    if (M32(0x2192070u) != 0) {
        f4a1fb0(M32(0x2192070u));
        M32(0x2192070u) = 0;
    }
    M32(0x2192070u) = f4a2100(M32(SCRATCH_CSTR), 0);
    f4d2e04(SCRATCH_CSTR);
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

uint32_t lib_malloc(uint32_t n);
uint32_t f499af0(void);
void f499b40(uint32_t rec);
void f4674b0(uint32_t obj, uint32_t arg);
void f4693a0(int32_t obj, uint32_t arg);
void f473140(uint32_t a, uint32_t b);
void f466a20(void);
void f46d740(void);
void f468e20(void);

/* 0x4782e0  Ghidra FUN_004782e0 : builds the multiplayer menu screen: loads its pictures, fills the
   four player slots, creates all buttons (event records) and the list controls with their captions.
   The button records are 0x50-byte entries from the event pool (0x499af0); field offsets are
   +0 state, +0x10/+0x14 position, +0x18/+0x1c size, +0x20 picture, +0x24/+0x28 source position,
   +0x2c id, +0x30 command, +0x40/+0x44/+0x48 the callbacks. */
#define DC       M32(0x52dcb4u)
#define CTL(o)   M32(DC + (o))           /* control object pointer */
#define SUB(o)   M32(CTL(o) + 0x24u)     /* its list part: +4 items, +0x10 count, +0x2c selection */
#define ITEMS(o) M32(SUB(o) + 4u)
#define TL(a)    M32((a) + M32(0x2191e74u) * 4u)
#define TMP_STR  0x2600600u              /* the local CString of the picture names */
#define TMP_OBJ  0x2600610u
#define TMP_BYTE 0x2600620u

static void make_button(uint32_t slot, uint32_t state, uint32_t id, uint32_t x, uint32_t y, uint32_t w,
                        uint32_t h, uint32_t bmp, uint32_t sx, uint32_t sy, uint32_t cmd, uint32_t cb44,
                        uint32_t cb48, uint32_t extra) {
    uint32_t rec = f499af0();
    M32(rec) = state;
    M32(rec + 0x2cu) = id;
    M32(rec + 0x10u) = x;
    M32(rec + 0x14u) = y;
    M32(rec + 0x18u) = w;
    M32(rec + 0x1cu) = h;
    M32(rec + 0x20u) = bmp;
    M32(rec + 0x24u) = sx;
    M32(rec + 0x28u) = sy;
    M32(rec + 0x44u) = cb44;
    if (cb48 != 0) M32(rec + 0x48u) = cb48;
    M32(rec + 0x40u) = 0;
    M32(rec + 0x30u) = cmd;
    if (extra == 0x9c4u) M8(rec + 0x39u) = 0x4f;
    if (extra == 0x9c5u) {
        M8(rec + 0x38u) = 0x42;
        M8(rec + 0x39u) = 0x44;
    }
    f499b40(rec);
    M32(DC + slot) = rec;
}

/* array of n strings with its count in front (operator new[], element constructor 0x430300) */
static uint32_t new_strings(uint32_t n) {
    uint32_t block = f4d2b3f(n * 16u + 4u), i;
    if (block == 0) return 0;
    M32(block) = n;
    for (i = 0; i < n; i++) s_clear(block + 4u + i * 16u);
    return block + 4u;
}

/* position and size of a control (+0xc..+0x1c), x and y computed by the caller */
static void place_ctl(uint32_t off, uint32_t x, uint32_t y, uint32_t w, uint32_t item_w, uint32_t item_h) {
    M32(CTL(off) + 0xcu) = x;
    M32(CTL(off) + 0x10u) = y;
    M32(CTL(off) + 0x14u) = w;
    M32(CTL(off) + 0x18u) = item_w;
    M32(CTL(off) + 0x1cu) = item_h;
}

static void show_ctl(uint32_t off, uint32_t arg) {
    f4674b0(CTL(off), arg);
    f4693a0((int32_t)CTL(off), arg);
}

void f4782e0(void) {
    int32_t i, n, me, row;
    uint32_t off, flags, flag_byte;
    M32(TMP_STR) = M32(0x53736cu);
    for (off = 0x2192104u; off <= 0x219210cu; off += 4) {
        if (M32(off) != 0) {
            f4a1fb0(M32(off));
            M32(off) = 0;
        }
    }
    f4d0315(TMP_STR, 0x52a098u, M32(0x518e30u));
    flags = M32(0x518e30u) == 0x20 ? 0x1010003u : 0x1000003u;
    M32(0x2192104u) = f4a2100(M32(TMP_STR), flags);
    f4d0315(TMP_STR, 0x529404u, M32(0x518e30u));
    flags = M32(0x518e30u) == 0x20 ? 0x1010003u : 0x1000003u;
    M32(0x2192108u) = f4a2100(M32(TMP_STR), flags);
    f4d0315(TMP_STR, 0x52a070u);
    M32(0x219210cu) = f4a2100(M32(TMP_STR), 0x1000000u);
    M8(0x218fe4au) = 0xff;
    M8(DC) = 1;
    M32(0x2219b3cu) = 0;
    M8(0x2191e94u) = 1;
    M32(DC + 0x10u) = 4;
    f466a20();
    M8(DC + 0x14u) = 0;
    M32(DC + 0x144u) = 0;
    M8(DC + 3u) = 0;
    for (i = 0; i < 5; i++) M32(DC + 0xb4u + (uint32_t)i * 4u) = M32(0x535e18u + (uint32_t)i * 4u);
    me = MI8(0x2399d40u);
    f473140(0x2399d41u + (uint32_t)(me * 16), 0x2219b58u);
    {
        uint32_t other = M32(0x535e2cu);
        f473140(other, 0x2219ba0u);
        f473140(other, 0x2219be8u);
        f473140(other, 0x2219c30u);
    }
    f473140(0x2399d41u + (uint32_t)(me * 16), 0x2219b58u + M32(0x221d384u) * 0x48u);
    M32(0x2219b84u) = 1;
    M32(0x2219bccu) = 1;
    M32(0x2219c14u) = 0;
    M32(0x2219c5cu) = 0;
    M8(0x2219be4u) = 0xff;
    for (n = 0, i = 0; i < 10; i++)
        if (M8(0x2399dfcu + (uint32_t)i) != 0xff) n++;
    for (i = 0; i < 10; i++) {
        if (M8(0x2399dfcu + (uint32_t)i) != 0xff && (i != me || n < 2)) {
            M8(0x2219be4u) = (uint8_t)i;
            break;
        }
    }
    M8(0x2219b97u) = 0xfe;
    M8(0x2219bdfu) = 0xfe;
    M8(0x2219b9cu) = M8(0x2399d40u);
    M8(0x2219c2cu) = 0xff;
    M8(0x2219c74u) = 0xff;
    for (off = 0; off < 4; off++) {
        uint32_t base = off * 0x48u;
        M8(0x2219b95u + base) = 0;
        M8(0x2219b9au + base) = 0;
        M8(0x2219b96u + base) = 0;
        M8(0x2219b9bu + base) = 0;
    }
    M8(0x2219c27u) = 0xff;
    M8(0x2219c6fu) = 0xff;
    M32(DC + 0xc8u) = 1;
    M32(DC + 0xccu) = 1;
    M32(DC + 0xd0u) = 0;
    M32(DC + 0xd4u) = 0;

    {   /* the five name/computer buttons and the ones next to them (callback at +0x48) */
        static const uint32_t a[][4] = {   /* slot, id, y offset, command */
            {0x184, 1000, 0x73, 0x18}, {0x188, 0x3e9, 0x8a, 0x19}, {0x18c, 0x3ea, 0xa1, 0x1a},
            {0x190, 0x3eb, 0xb8, 0x1b}, {0x194, 0x3ec, 0xcf, 0x1c}};
        static const uint32_t b[][5] = {   /* slot, id, x table, y offset, command */
            {0x198, 0x3ed, 0x52c660, 0x45, 0x20}, {0x19c, 0x3ee, 0x52c660, 0x5c, 0x21},
            {0x1a0, 0x3ef, 0x52c660, 0x73, 0x22}, {0x1a4, 0x3f0, 0x52c660, 0x8a, 0x23},
            {0x1ac, 0x3f2, 0x52c678, 0xb8, 0x25}};
        for (i = 0; i < 5; i++)
            make_button(a[i][0], 0, a[i][1], TL(0x52c600u), TL(0x52c618u) + a[i][2],
                        M32(0x5203b4u) - M32(0x5203acu), M32(0x5203b8u) - M32(0x5203b0u),
                        M32(0x21920e8u + M32(0x5203a8u) * 4u), M32(0x5203acu), M32(0x5203b0u), a[i][3], 0,
                        0x46cef0u, 0);
        for (i = 0; i < 5; i++)
            make_button(b[i][0], 0, b[i][1], TL(b[i][2]) - 0x1eu, TL(0x52c618u) + b[i][3],
                        M32(0x5203c8u) - M32(0x5203c0u), M32(0x5203ccu) - M32(0x5203c4u),
                        M32(0x21920e8u + M32(0x5203a8u) * 4u), M32(0x5203c0u), M32(0x5203c4u), b[i][4], 0,
                        0x46cef0u, 0);
        make_button(0x1b4, 0, 0x3f4, TL(0x52c6a8u) - 0x1eu, TL(0x52c618u) + 0x32u,
                    M32(0x5203b4u) - M32(0x5203acu), M32(0x5203b8u) - M32(0x5203b0u),
                    M32(0x21920e8u + M32(0x5203a8u) * 4u), M32(0x5203acu), M32(0x5203b0u), 0x29, 0, 0x46cef0u, 0);
    }
    {   /* two columns of state 3 buttons (callback at +0x44) */
        uint32_t x[8], y[8], k;
        static const uint32_t slot1[8] = {0x1c4, 0x1c8, 0x1cc, 0x1d0, 0x1d4, 0x1e0, 0x1e4, 0};
        static const uint32_t id1[8] = {2000, 0x7d1, 0x7d2, 0x7d3, 0x7d4, 0x7d7, 0x7d8, 0};
        static const uint32_t cmd1[8] = {0x14, 0x15, 0x16, 0x17, 0x1d, 0x27, 0x28, 0};
        for (k = 0; k < 4; k++) x[k] = TL(0x52c600u);
        for (k = 0; k < 4; k++) y[k] = TL(0x52c618u) + 0x17u + 0x17u * k;
        x[4] = TL(0x52c648u) - TL(0x52c6f0u) - 2u;
        y[4] = TL(0x52c618u);
        x[5] = TL(0x52c690u) - TL(0x52c6d8u) - 2u;
        y[5] = TL(0x52c618u);
        x[6] = x[5];
        y[6] = TL(0x52c618u) + 0x19u;
        for (k = 0; k < 7; k++)
            make_button(slot1[k], 3, id1[k], x[k], y[k], M32(0x520378u) - M32(0x520370u),
                        M32(0x52037cu) - M32(0x520374u), M32(0x21920e8u + M32(0x52036cu) * 4u),
                        M32(0x520370u), M32(0x520374u), cmd1[k], 0x46cc30u, 0, 0);
        {
            static const uint32_t slot2[7] = {0x1e8, 0x1ec, 0x1f0, 0x1f4, 0x1f8, 0x204, 0x208};
            static const uint32_t id2[7] = {0x7da, 0x7db, 0x7dc, 0x7dd, 0x7de, 0x7e1, 0x7e2};
            static const uint32_t cmd2[7] = {0x14, 0x15, 0x16, 0x17, 0x1d, 0x27, 0x28};
            for (k = 0; k < 4; k++) {
                x[k] = TL(0x52c6d8u) + TL(0x52c600u) - M32(0x52038cu) + M32(0x520384u);
                y[k] = TL(0x52c618u) + 0x17u + 0x17u * k;
            }
            x[4] = TL(0x52c648u) - M32(0x52038cu) - 2u + M32(0x520384u);
            y[4] = TL(0x52c618u);
            x[5] = TL(0x52c690u) - M32(0x52038cu) - 2u + M32(0x520384u);
            y[5] = TL(0x52c618u);
            x[6] = x[5];
            y[6] = TL(0x52c618u) + 0x19u;
            for (k = 0; k < 7; k++)
                make_button(slot2[k], 3, id2[k], x[k], y[k], M32(0x52038cu) - M32(0x520384u),
                            M32(0x520390u) - M32(0x520388u), M32(0x21920e8u + M32(0x520380u) * 4u),
                            M32(0x520384u), M32(0x520388u), cmd2[k], 0x46c910u, 0, 0);
        }
    }
    make_button(0x1c, 0, 0x9c4, TL(0x52c2b8u), TL(0x52c2d0u), M32(0x520184u) - M32(0x52017cu),
                M32(0x520188u) - M32(0x520180u), M32(0x21920e8u + M32(0x520178u) * 4u), M32(0x52017cu),
                M32(0x520180u), 10, 0, 0x477fe0u, 0x9c4);
    make_button(0x20, 1, 0x9c5, TL(0x52c2b8u), TL(0x52c2e8u), M32(0x520184u) - M32(0x52017cu),
                M32(0x520098u) - M32(0x520090u), 0, 0, 0, 0x2d, 0, 0x477fb0u, 0x9c5);
    for (i = 0; i < 4; i++) {   /* the four tab buttons, rectangles from 0x52049c */
        static const uint32_t slot3[4] = {0x28, 0x2c, 0x30, 0x34};
        static const uint32_t cmd3[4] = {1, 2, 3, 0x3b};
        uint32_t r = 0x52049cu + (uint32_t)i * 20u;
        make_button(slot3[i], 1, (uint32_t)i + 1u, M32(r), M32(r + 4u), M32(r + 8u) - M32(r),
                    M32(r + 12u) - M32(r + 4u), 0, 0, 0, cmd3[i], 0, 0x466f00u, 0);
    }
    {
        uint32_t rec = f499af0();
        M32(0x2219b40u) = rec;
        M32(rec + 4u) = 3;
        M32(rec) = 1;
        M32(rec + 0x2cu) = 3000;
        M32(rec + 0x10u) = 0;
        M32(rec + 0x14u) = 0;
        M32(rec + 0x18u) = 800;
        M32(rec + 0x1cu) = 600;
        M32(rec + 0x20u) = 0;
        M32(rec + 0x24u) = 0;
        M32(rec + 0x28u) = 0;
        M32(rec + 0x44u) = 0;
        M32(rec + 0x48u) = 0x4686e0u;
        M32(rec + 0x40u) = 0;
        f499b40(M32(0x2219b40u));
    }
    /* control objects of 0x34 bytes (+0x24: list part of 0x34 bytes) in DC + 0xe8 .. 0x140 */
    for (off = 0xe8, i = 0; off < 0x144; off += 4, i++) {
        if (off == 0x130) continue;
        M32(DC + off) = lib_malloc(0x34);
        M32(CTL(off) + 0x2cu) = 0;
        M32(CTL(off) + 4u) = (uint32_t)i;
        M32(CTL(off) + 0x24u) = lib_malloc(0x34);
        M32(SUB(off) + 0x10u) = 0;
        M32(CTL(off) + 0x20u) = 0;
        M32(SUB(off) + 0x2cu) = 0;
        M8(CTL(off)) = 0;
        M32(CTL(off) + 8u) = 0;
        M32(0x2219510u + off) = M32(CTL(off) + 0x24u);
    }

    M32(CTL(0xe8) + 8u) = 2;
    place_ctl(0xe8, TL(0x52c390u), TL(0x52c3a8u), TL(0x52c3c0u), TL(0x52c3d8u), TL(0x52c3f0u));
    M32(SUB(0xe8) + 0x10u) = 2;
    M32(SUB(0xe8) + 4u) = new_strings(2);
    f47ddc0(ITEMS(0xe8), M32(0x535e20u));
    f47ddc0(ITEMS(0xe8) + 0x10u, M32(0x535e24u));
    M32(CTL(0xe8) + 0x20u) = 0;
    M32(SUB(0xe8) + 0x2cu) = 0;
    show_ctl(0xe8, 0x3c);

    M32(CTL(0xec) + 8u) = 2;
    place_ctl(0xec, TL(0x52c408u), TL(0x52c420u), TL(0x52c438u), TL(0x52c450u), TL(0x52c468u));
    M32(SUB(0xec) + 0x10u) = 0x1d;
    M32(SUB(0xec) + 4u) = new_strings(0x1d);
    f47ddc0(ITEMS(0xec), M32(0x535eecu));
    for (i = 0x10; i < 0x1d0; i += 0x10)
        f47ddc0(ITEMS(0xec) + (uint32_t)i, M32(0x535d88u + (uint32_t)(i / 16 - 1) * 4u));
    M32(CTL(0xec) + 0x20u) = 0;
    M32(SUB(0xec) + 0x2cu) = 0;
    show_ctl(0xec, 6);
    f46d740();

    {   /* the four player rows of each column */
        uint32_t y0 = TL(0x52c360u);
#define ROW_Y(k) ((M32(0x5201d8u) - M32(0x5201d0u) + 1u) * (uint32_t)(k) + y0)
        for (row = 3, off = 0xfc; row >= 0; row--, off -= 4) {   /* four choices each */
            static const uint32_t text[4] = {0x52a06c, 0x52a068, 0x52a064, 0x52a060};
            M32(CTL(off) + 8u) = 3;
            place_ctl(off, TL(0x52c480u), ROW_Y(row), TL(0x52c498u), TL(0x52c3d8u), TL(0x52c3f0u));
            M32(SUB(off) + 0x10u) = 4;
            M32(SUB(off) + 4u) = new_strings(4);
            for (i = 0; i < 4; i++) f47ddc0(ITEMS(off) + (uint32_t)i * 16u, text[i]);
            M32(CTL(off) + 0x20u) = (uint32_t)row;
            M32(SUB(off) + 0x2cu) = (uint32_t)row;
            show_ctl(off, 0xc);
            M32(CTL(off) + 8u) = 3;
        }
        y0 = TL(0x52c360u);
        for (row = 3, off = 0x140; row >= 0; row--, off -= 4) {   /* five choices each */
            static const uint32_t text[5] = {0x52a058, 0x52a050, 0x52a048, 0x52a040, 0x52a038};
            M32(CTL(off) + 8u) = 3;
            place_ctl(off, TL(0x52d0b0u), ROW_Y(row), TL(0x52d0c8u), TL(0x52c3d8u), TL(0x52c3f0u));
            M32(SUB(off) + 0x10u) = 5;
            M32(SUB(off) + 4u) = new_strings(5);
            for (i = 0; i < 5; i++) f47ddc0(ITEMS(off) + (uint32_t)i * 16u, text[i]);
            M32(CTL(off) + 0x20u) = 0;
            M32(SUB(off) + 0x2cu) = (uint32_t)row;
            show_ctl(off, 0xd);
            M32(CTL(off) + 8u) = 0;
        }
        M32(CTL(0x134) + 8u) = 2;
        M32(CTL(0x138) + 8u) = 2;
        y0 = TL(0x52c360u);
        for (row = 3, off = 0x10c; off > 0xfc; row--, off -= 4) {   /* one text each */
            M32(CTL(off) + 8u) = 2;
            place_ctl(off, TL(0x52c4b0u), ROW_Y(row), TL(0x52c4c8u), TL(0x52c3d8u), TL(0x52c540u));
            M32(SUB(off) + 0x10u) = 1;
            M32(SUB(off) + 4u) = new_strings(1);
            M32(CTL(off) + 8u) = 3;
            f47ddc0(ITEMS(off), (off == 0x100 || off == 0x104) ? M32(0x535f58u) : 0x21e71ecu);
            M32(CTL(off) + 0x20u) = 0;
            M32(SUB(off) + 0x2cu) = (uint32_t)row;
            show_ctl(off, 0xffffffffu);
            M32(CTL(off) + 8u) = 3;
        }
        M32(0x2191ea0u) = 0;
        for (i = 0; i < 10; i++) {   /* the colours that are free */
            if (M8(0x2399dfcu + (uint32_t)i) != 0xff) {
                M8(0x218fcc8u + M32(0x2191ea0u)) = (uint8_t)i;
                M32(0x2191ea0u) += 1u;
            }
        }
        y0 = TL(0x52c360u);
        M8(TMP_BYTE) = 0;
        f47dc20(TMP_OBJ, TMP_BYTE);
        for (row = 3, off = 0x11c; off > 0x10c; row--, off -= 4) {   /* the colour names */
            M32(CTL(off) + 8u) = 3;
            place_ctl(off, TL(0x52c4e0u), ROW_Y(row), TL(0x52c4f8u), TL(0x52c3d8u), TL(0x52c3f0u));
            M32(SUB(off) + 0x10u) = M32(0x2191ea0u);
            M32(SUB(off) + 4u) = new_strings(M32(0x2191ea0u) + 1u);
            for (i = 0; i < MI32(0x2191ea0u); i++)
                f47ddc0(ITEMS(off) + (uint32_t)i * 16u, 0x2399d41u + (uint32_t)M8(0x218fcc8u + (uint32_t)i) * 16u);
            f47ddc0(M32(0x2191ea0u) * 16u + ITEMS(off), 0x21e71ecu);
            M32(CTL(off) + 0x20u) = M32(0x2191ea0u);
            M32(SUB(off) + 0x2cu) = M32(0x2191ea0u);
            show_ctl(off, 0x3e);
            M32(CTL(off) + 8u) = 3;
        }
        M32(CTL(0x110) + 8u) = 2;
        M32(CTL(0x110) + 0x20u) = 0;
        M32(CTL(0x114) + 8u) = 2;
        for (i = 0; i < MI32(0x2191ea0u); i++) {
            flag_byte = M8(0x218fcc8u + (uint32_t)i);
            if ((int32_t)flag_byte == MI8(0x2219b9cu)) M32(CTL(0x110) + 0x20u) = (uint32_t)i;
            if ((int32_t)flag_byte == MI8(0x2219be4u)) M32(CTL(0x114) + 0x20u) = (uint32_t)i;
        }
        M8(0x534e90u) = M8(0x218fcc8u + M32(CTL(0x110) + 0x20u));
        M8(0x534e91u) = M8(0x218fcc8u + M32(CTL(0x114) + 0x20u));
        y0 = TL(0x52c360u);
        for (row = 3, off = 0x12c; off > 0x11c; row--, off -= 4) {   /* five choices each */
            M32(CTL(off) + 8u) = 2;
            place_ctl(off, TL(0x52c510u), ROW_Y(row), TL(0x52c528u), TL(0x52c3d8u), TL(0x52c3f0u));
            M32(SUB(off) + 0x10u) = 5;
            M32(SUB(off) + 4u) = new_strings(5);
            f47ddc0(ITEMS(off), M32(0x535eecu));
            for (i = 1; i < 5; i++) f47ddc0(ITEMS(off) + (uint32_t)i * 16u, M32(0x535e00u + (uint32_t)i * 4u));
            M32(CTL(off) + 0x20u) = 0;
            M32(SUB(off) + 0x2cu) = 0;
            show_ctl(off, 7);
            M32(CTL(off) + 8u) = 3;
        }
#undef ROW_Y
    }
    M32(CTL(0x120) + 8u) = 2;
    M32(CTL(0x124) + 8u) = 2;
    f468e20();
    M32(0x2219b3cu) = 0;
    f47c6c0();
    f47dc40(TMP_OBJ);
    f4d2e04(TMP_STR);
}
#undef DC
#undef CTL
#undef SUB
#undef ITEMS
#undef TL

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

/* 0x47ada0  Ghidra FUN_0047ada0 : draws the multiplayer menu screen (caption, scroll list, four player
   rows, five tab buttons, controls of the object at *(0x52dcb4), preview picture). */
#define LANG       M32(0x2191e74u)
#define TBL(a)     M32((a) + LANG * 4u)
#define MENU       M32(0x52dcb4u)
#define RECT_X0(i) MI32(0x520488u + (uint32_t)(i) * 20u)
#define RECT_Y0(i) MI32(0x52048cu + (uint32_t)(i) * 20u)
#define RECT_X1(i) MI32(0x520490u + (uint32_t)(i) * 20u)
#define RECT_Y1(i) MI32(0x520494u + (uint32_t)(i) * 20u)
#define BLIT(x, y, dx, dy, w, h) f4a1e40((uint32_t)(x), (uint32_t)(y), (uint32_t)(dx), (uint32_t)(dy), (uint32_t)(w), (uint32_t)(h))
void f47ada0(void) {
    uint32_t count, i, pic;
    int32_t h, w, off, sel;
    M32(0x21e7154u) = 1;
    f478030();
    M32(0x21e7154u) = 0;
    f4a2500(M32(0x219210cu));
    BLIT(0, 0, 0, 0, 800, 600);
    f4a2430(M32(0x21e7134u));
    f4a2550(3);
    f4a1f00(TBL(0x52c210u), TBL(0x52c228u), M32(0x53604cu));
    f4a2550(1);
    f4a2430(M32(0x21e7130u));
    f499c20();
    f4a2430(M32(0x21e7134u));
    f4a2550(3);
    if ((M32(M32(MENU + 0x1cu) + 4u) & 0xfffffffu) != 0) f4a23b0(0xffffeb9bu);
    f4a1f00(TBL(0x52c2b8u) + 0x36u, TBL(0x52c2d0u) + 0x14u, M32(0x535edcu));
    f4a23b0(0xffffffffu);
    f4a2430(M32(0x21e7130u));
    f4a2550(1);
    h = MI32(0x520098u) - MI32(0x520090u);
    count = M32(M32(MENU + 0x20u) + 4u) & 0xfffffffu;
    w = MI32(0x520094u) - MI32(0x52008cu);
    f4a2500(M32(0x2192100u));
    off = (int32_t)((uint32_t)h * count);
    BLIT(M32(0x52008cu), MI32(0x520090u) + off, TBL(0x52c2b8u), TBL(0x52c2e8u), w, h);
    BLIT(M32(0x5200a0u), MI32(0x5200a4u) + off,
         (MI32(0x52c2b8u + LANG * 4u) - MI32(0x52017cu)) - w + MI32(0x520184u), TBL(0x52c2e8u),
         MI32(0x5200a8u) - MI32(0x5200a0u), MI32(0x5200acu) - MI32(0x5200a4u));
    f4a25c0(M32(0x5200b4u), M32(0x5200b8u) + (uint32_t)off, TBL(0x52c2b8u) + (uint32_t)w, TBL(0x52c2e8u),
            MI32(0x5200bcu) - MI32(0x5200b4u), MI32(0x5200c0u) - MI32(0x5200b8u),
            (MI32(0x520184u) + w * -2) - MI32(0x52017cu), MI32(0x5200c0u) - MI32(0x5200b8u));
    f4a23b0(0xff000000u);
    f4a2550(1);
    if (count == 1) f4a23b0(0xffffeb9bu);
    f4a1f00(TBL(0x52c2b8u) + 0x1au, TBL(0x52c2e8u) + 3u, M32(0x535bc4u));
    f4a23b0(0xffffffffu);
    f4a2430(M32(0x21e7130u));
    f4a23b0(0xffffffffu);
    f4a2500(M32(0x21920e8u + M32(0x5201c8u) * 4u));
    for (i = 0; i < 4; i++) {   /* four player rows; the flag bytes are 0x48 apart from 0x2219b97 */
        uint32_t row_y = (uint32_t)((MI32(0x5201d8u) - MI32(0x5201d0u)) + 1) * i;
        BLIT(M32(0x52021cu), M32(0x520220u), TBL(0x52c348u), row_y + TBL(0x52c360u),
             MI32(0x520224u) - MI32(0x52021cu), MI32(0x520228u) - MI32(0x520220u));
        if (M8(0x2219b97u + i * 0x48u) != 0xff) {
            f4a23b0(M32(0x51a48cu + i * 20u));
            BLIT(M32(0x5201ccu), M32(0x5201d0u), TBL(0x52c348u), row_y + TBL(0x52c360u),
                 MI32(0x5201d4u) - MI32(0x5201ccu), MI32(0x5201d8u) - MI32(0x5201d0u));
            f4a23b0(0xffffffffu);
        }
    }
    f4a2550(3);
    f4a2430(M32(0x21e7130u));
    f4a23b0(0xffffffffu);
    f4a2500(M32(0x21920e8u + M32(0x520290u) * 4u));
    for (i = 0; i < 5; i++) {   /* the tab buttons; rectangles at 0x520488 */
        int32_t tx, ty;
        uint32_t caption = M32(MENU + i * 4u + 0xb4u);
        tx = ((RECT_X1(i) - RECT_X0(i)) >> 1) + RECT_X0(i);
        ty = ((RECT_Y1(i) - RECT_Y0(i)) >> 1) - 0xb + RECT_Y0(i);
        if (MI32(MENU + 0x10u) == (int32_t)i) {
            f4a2430(M32(0x21e7134u));
            f4a23b0(0xffffffffu);
            f4a1f00((uint32_t)tx, (uint32_t)ty, caption);
        } else {
            int32_t x, limit;
            f4a2430(M32(0x21e7130u));
            f4a23b0(0x5a000000u);
            f4a1f50((uint32_t)RECT_X0(i), (uint32_t)RECT_Y0(i), (uint32_t)(RECT_X1(i) - RECT_X0(i)),
                    (uint32_t)(RECT_Y1(i) - RECT_Y0(i)));
            f4a23b0((int32_t)i == MI32(MENU + 0x10u) ? 0xffffeb9bu : (i == 0 ? 0u : 0xff000000u));
            f4a1f00((uint32_t)tx, (uint32_t)ty, M32(MENU + i * 4u + 0xb4u));
            f4a23b0(0xaaaaaaaau);
            x = RECT_X0(i);
            limit = (MI32(0x520294u) - MI32(0x52029cu)) + 3;
            if (x <= limit + RECT_X1(i)) {
                do {
                    BLIT(M32(0x520294u), M32(0x520298u), x, RECT_Y1(i), MI32(0x52029cu) - MI32(0x520294u),
                         MI32(0x5202a0u) - MI32(0x520298u));
                    x += MI32(0x52029cu) - MI32(0x520294u);
                    limit = (MI32(0x520294u) - MI32(0x52029cu)) + 3;
                } while (x <= limit + RECT_X1(i));
            }
            BLIT(M32(0x520294u), M32(0x520298u), (MI32(0x520294u) - MI32(0x52029cu)) + 3 + RECT_X1(i),
                 RECT_Y1(i), MI32(0x52029cu) - MI32(0x520294u), MI32(0x5202a0u) - MI32(0x520298u));
        }
    }
    f4a23b0(0xaaaaaaaau);
    sel = MI32(MENU + 0x10u);
    if (sel != 0)
        BLIT(M32(0x52026cu), M32(0x520270u), RECT_X0(sel) - 4, RECT_Y1(sel) - 1,
             MI32(0x520274u) - MI32(0x52026cu), MI32(0x520278u) - MI32(0x520270u));
    sel = MI32(MENU + 0x10u);
    if (sel != 4)
        BLIT(M32(0x520258u), M32(0x52025cu), RECT_X1(sel), RECT_Y1(sel) - 1,
             MI32(0x520260u) - MI32(0x520258u), MI32(0x520264u) - MI32(0x52025cu));
    if (MI32(MENU + 0x10u) == 4) {
        f4a2430(M32(0x21e7130u));
        f4a23b0(0xff000000u);
        f4a1f00((uint32_t)((MI32(0x52c3c0u + LANG * 4u) >> 1) + MI32(0x52c390u + LANG * 4u)),
                TBL(0x52c3a8u) - 0x1eu, M32(0x535e48u));
        f4a23b0(0xffffffffu);
        f467760(M32(MENU + 0xe8u), 0);
    }
    f4a23b0(0xffffffffu);
    for (i = 0xec; i < 0x130; i += 4) f467760(M32(MENU + i), 0);
    for (i = 0x134; i < 0x144; i += 4) f467760(M32(MENU + i), 0);
    {
        uint32_t ctl = M32(MENU + 0xecu), v;
        if (M32(0x2219b3cu) == ctl) v = M32(M32(ctl + 0x24u) + 0x2cu);
        else v = M32(ctl + 0x20u);
        pic = v == 0 ? M32(MENU + 0x38u) : M32(MENU + (uint32_t)M8(0x534efbu + v) * 4u + 0x3cu);
    }
    f4a2500(pic);
    BLIT(0, 0, TBL(0x52c408u) + 9u, TBL(0x52c420u) - 0x6au, 100, 100);
    f4696e0();
    f4a23b0(0xff000000u);
    f4a2430(M32(0x21e7130u));
    f4a2550(3);
    {
        static const uint32_t cols[5][2] = {{0x52c498u, 0x52c480u}, {0x52d0c8u, 0x52d0b0u},
            {0x52c4c8u, 0x52c4b0u}, {0x52c4f8u, 0x52c4e0u}, {0x52c528u, 0x52c510u}};
        static const uint32_t text[5] = {0x535e38u, 0x5361ecu, 0x535e3cu, 0x535e40u, 0x535e44u};
        for (i = 0; i < 5; i++)
            f4a1f00((uint32_t)((MI32(cols[i][0] + LANG * 4u) >> 1) + MI32(cols[i][1] + LANG * 4u)),
                    TBL(0x52c360u) - 0x16u, M32(text[i]));
    }
    if (MI32(MENU + 0x10u) == 4 && M8(0x2219b8cu + (uint32_t)M8(0x221d384u) * 0x48u) == 0) {
        f4a2550(1);
        f4a1f00(TBL(0x52c600u), TBL(0x52c618u), M32(0x535e30u));
    }
    f4a23b0(0xff000000u);
    f4a1f50(TBL(0x52d0e0u), TBL(0x52d0f8u), TBL(0x52d110u), TBL(0x52d128u));
    f45a040(TBL(0x52d0e0u), TBL(0x52d0f8u), TBL(0x52d110u), TBL(0x52d128u));
    if (MI32(0x52dca8u) != -1)
        f458ae0(M32(M32(0x52dca8u) * 4u + 0x5360f0u), TBL(0x52d140u), TBL(0x52d158u), TBL(0x52d170u),
                TBL(0x52d188u), 0xf, 5);
    if (MI32(MENU + 0x10u) == 4) {
        f46a5c0();
        M32(0x21e7154u) = 1;
        f46adc0();
        M32(0x21e7154u) = 0;
    } else {
        f4a23b0(0xffffffffu);
        if (M32(0x2192070u) != 0) {
            f4a2500(M32(0x2192070u));
            BLIT(0, 0, 0x1c, 0xde, 0x2e9, 0xf2);
        }
    }
    if (M32(0x2219b3cu) != 0) f467760(M32(0x2219b3cu), 1);
    f4a23b0(0xffffffffu);
}
#undef RECT_X0
#undef RECT_Y0
#undef RECT_X1
#undef RECT_Y1
#undef BLIT

void f4a2580(int32_t a);
void f4a2570(int32_t a);
void f4a22e0(int32_t a);
void f4a24f0(uint32_t a);
uint32_t f4a2060(int32_t a);
void f4a1b90(uint32_t a);
void f4a1ac0(uint32_t verts, int32_t n);

/* 0x47b750  Ghidra FUN_0047b750 : draws the textured cables (quad strips, texture 0x1f7) of the
   records on a player's list: head byte at 0x237f493 + player * 0x160c, records of 0x24 bytes with
   the next index at 0x237ff01 and the type in the top bits of 0x237ff02. Types 0x2b and 0x2c share
   one shape, type 0x2d has another. A quad is four vertices of x, y, z, u, v. */
#define QUAD 0x2600600u
#define Q ((uint32_t *)(arena + QUAD))
static uint32_t fbits(float f) {
    union { float f; uint32_t u; } c;
    c.f = f;
    return c.u;
}
void f47b750(int32_t param_1) {
    float fVar3, fVar4, fVar5, fVar6, fVar7, fVar8, fVar9, fVar10;
    uint32_t r, g, b, tex, i, ofs, type, rec;
    f4a2580(1);
    f4a2570(0);
    f4a23b0(0xffffffffu);
    r = (M32(0x51a68cu) >> 0x11 & 0x7f) + (M32(0x51a690u) >> 0x10 & 0xff);
    g = (M32(0x51a68cu) >> 9 & 0x7f) + (M32(0x51a690u) >> 8 & 0xff);
    b = (uint32_t)(MI32(0x51a68cu) >> 1 & 0x7f) + (M32(0x51a690u) & 0xff);
    if (r > 0xff) r = 0xff;
    if (g > 0xff) g = 0xff;
    if (b > 0xff) b = 0xff;
    f4a23b0(((r | 0xffffff00u) << 8 | g) << 8 | b);
    f4a22e0(1);
    f4a24f0(0xffffffffu);
    tex = f4a2060(0x1f7);
    if (tex == 0) return;
    f4a2500(tex);
    for (i = M8(0x237f493u + (uint32_t)param_1 * 0x160cu); i != 0xff; i = M8(0x237ff01u + ofs)) {
        ofs = (uint32_t)param_1 * 0x160cu + i * 0x24u;
        type = (uint32_t)(M16(0x237ff02u + ofs) >> 10);
        rec = ((uint32_t)param_1 * 0x390u + i) * 4u;
        if (type < 0x2b || type > 0x2d) continue;
        if (type < 0x2d) {
            f4a1b90(M32(M32(0x221fd40u + rec) + 0x18u));
            fVar3 = (float)((double)MF(0x221fddcu + rec) * (double)0.382f);
            Q[3] = 0u;
            Q[4] = 0x3dcccccdu;
            Q[8] = 0x3f800000u;
            fVar4 = (float)(fVar3 - (double)0.44399998f);
            Q[9] = 0x3f666666u;
            Q[13] = 0x41a00000u;
            Q[14] = 0x3f666666u;
            Q[18] = 0x41980000u;
            Q[19] = 0x3dcccccdu;
            Q[0] = 0xbfa5e354u;
            fVar5 = (float)(fVar3 - (double)0.47199997f);
            Q[1] = fbits(-0.052f);
            Q[2] = fbits(-0.087f);
            Q[5] = 0xbfa45a1du;
            Q[6] = fbits(-0.051f);
            Q[7] = fbits(-0.058f);
            Q[10] = 0xbd79db23u;
            Q[11] = fbits(-0.165f);
            Q[15] = 0xbd958106u;
            Q[16] = fbits(-0.165f);
            Q[12] = fbits(fVar4);
            Q[17] = fbits(fVar5);
            f4a1ac0(QUAD, 4);
            fVar6 = (float)(fVar3 - (double)0.44500002f);
            Q[0] = 0xbfa45a1du;
            Q[1] = fbits(-0.051f);
            Q[2] = fbits(-0.058f);
            Q[5] = 0xbfa41893u;
            Q[6] = fbits(-0.026f);
            Q[7] = fbits(-0.059f);
            Q[10] = 0xbd71a9fcu;
            Q[11] = fbits(-0.139f);
            Q[15] = 0xbd79db23u;
            Q[16] = fbits(-0.165f);
            Q[12] = fbits(fVar6);
            Q[17] = fbits(fVar4);
            f4a1ac0(QUAD, 4);
            fVar3 = (float)(fVar3 - (double)0.47300002f);
            Q[0] = 0xbfa41893u;
            Q[1] = fbits(-0.026f);
            Q[2] = fbits(-0.059f);
            Q[5] = 0xbfa5a1cbu;
            Q[6] = fbits(-0.026f);
            Q[7] = fbits(-0.088f);
            Q[10] = 0xbd916873u;
            Q[11] = fbits(-0.139f);
            Q[15] = 0xbd71a9fcu;
            Q[16] = fbits(-0.139f);
            Q[12] = fbits(fVar3);
            Q[17] = fbits(fVar6);
            f4a1ac0(QUAD, 4);
            Q[0] = 0xbfa5a1cbu;
            Q[1] = fbits(-0.026f);
            Q[2] = fbits(-0.088f);
            Q[5] = 0xbfa5e354u;
            Q[6] = fbits(-0.052f);
            Q[7] = fbits(-0.087f);
            Q[10] = 0xbd958106u;
            Q[11] = fbits(-0.165f);
            Q[15] = 0xbd916873u;
            Q[16] = fbits(-0.139f);
            Q[12] = fbits(fVar5);
            Q[17] = fbits(fVar3);
            f4a1ac0(QUAD, 4);
            Q[0] = 0x3d958106u;
            Q[1] = fbits(-0.165f);
            Q[5] = 0x3d79db23u;
            Q[6] = fbits(-0.165f);
            Q[10] = 0x3fa53f7du;
            Q[11] = fbits(-0.049f);
            Q[12] = fbits(-0.062f);
            Q[15] = 0x3fa6c8b4u;
            Q[16] = fbits(-0.049f);
            Q[17] = fbits(-0.09f);
            Q[2] = fbits(fVar5);
            Q[7] = fbits(fVar4);
            f4a1ac0(QUAD, 4);
            Q[0] = 0x3d79db23u;
            Q[1] = fbits(-0.165f);
            Q[5] = 0x3d71a9fcu;
            Q[6] = fbits(-0.139f);
            Q[10] = 0x3fa58106u;
            Q[11] = fbits(-0.024f);
            Q[12] = fbits(-0.063f);
            Q[15] = 0x3fa53f7du;
            Q[16] = fbits(-0.049f);
            Q[17] = fbits(-0.062f);
            Q[2] = fbits(fVar4);
            Q[7] = fbits(fVar6);
            f4a1ac0(QUAD, 4);
            Q[0] = 0x3d71a9fcu;
            Q[1] = fbits(-0.139f);
            Q[5] = 0x3d916873u;
            Q[6] = fbits(-0.139f);
            Q[10] = 0x3fa70a3du;
            Q[11] = fbits(-0.024f);
            Q[12] = fbits(-0.091f);
            Q[15] = 0x3fa58106u;
            Q[16] = fbits(-0.024f);
            Q[17] = fbits(-0.063f);
            Q[2] = fbits(fVar6);
            Q[7] = fbits(fVar3);
            f4a1ac0(QUAD, 4);
            Q[0] = 0x3d916873u;
            Q[1] = fbits(-0.139f);
            Q[5] = 0x3d958106u;
            Q[6] = fbits(-0.165f);
            Q[10] = 0x3fa6c8b4u;
            Q[11] = fbits(-0.049f);
            Q[12] = fbits(-0.09f);
            Q[15] = 0x3fa70a3du;
            Q[16] = fbits(-0.024f);
            Q[17] = fbits(-0.091f);
            Q[2] = fbits(fVar3);
            Q[7] = fbits(fVar5);
            f4a1ac0(QUAD, 4);
            Q[3] = 0u;
            Q[4] = 0x3dcccccdu;
            Q[8] = 0x3f800000u;
            Q[9] = 0x3f666666u;
            Q[13] = 0x40a00000u;
            Q[14] = 0x3f666666u;
            Q[18] = 0x40800000u;
            Q[19] = 0x3dcccccdu;
            Q[0] = 0xbd958106u;
            Q[1] = fbits(-0.165f);
            Q[5] = 0xbd79db23u;
            Q[6] = fbits(-0.165f);
            Q[10] = 0x3d79db23u;
            Q[11] = fbits(-0.165f);
            Q[15] = 0x3d958106u;
            Q[16] = fbits(-0.165f);
            Q[2] = fbits(fVar5);
            Q[7] = fbits(fVar4);
            Q[12] = fbits(fVar4);
            Q[17] = fbits(fVar5);
            f4a1ac0(QUAD, 4);
            Q[0] = 0xbd79db23u;
            Q[1] = fbits(-0.165f);
            Q[5] = 0xbd71a9fcu;
            Q[6] = fbits(-0.139f);
            Q[10] = 0x3d71a9fcu;
            Q[11] = fbits(-0.139f);
            Q[15] = 0x3d79db23u;
            Q[16] = fbits(-0.165f);
            Q[2] = fbits(fVar4);
            Q[7] = fbits(fVar6);
            Q[12] = fbits(fVar6);
            Q[17] = fbits(fVar4);
            f4a1ac0(QUAD, 4);
            Q[0] = 0xbd71a9fcu;
            Q[1] = fbits(-0.139f);
            Q[5] = 0xbd916873u;
            Q[6] = fbits(-0.139f);
            Q[10] = 0x3d916873u;
            Q[11] = fbits(-0.139f);
            Q[15] = 0x3d71a9fcu;
            Q[16] = fbits(-0.139f);
            Q[2] = fbits(fVar6);
            Q[7] = fbits(fVar3);
            Q[12] = fbits(fVar3);
            Q[17] = fbits(fVar6);
            f4a1ac0(QUAD, 4);
            Q[0] = 0xbd916873u;
            Q[5] = 0xbd958106u;
            Q[10] = 0x3d958106u;
            Q[11] = fbits(-0.165f);
            Q[15] = 0x3d916873u;
            Q[16] = fbits(-0.139f);
            Q[12] = fbits(fVar5);
            Q[17] = fbits(fVar3);
        } else {
            f4a1b90(M32(0x221fd40u + rec));
            fVar3 = (float)((double)MF(0x221fddcu + rec) * -(double)0.2f);
            Q[3] = 0u;
            Q[4] = 0x3dcccccdu;
            Q[8] = 0x3f800000u;
            fVar4 = (float)((double)MF(0x221fddcu + rec) * (double)1.47f);
            Q[9] = 0x3f666666u;
            Q[13] = 0x41a00000u;
            Q[14] = 0x3f666666u;
            Q[18] = 0x41980000u;
            Q[19] = 0x3dcccccdu;
            Q[0] = 0xc061fbe7u;
            fVar5 = (float)(fVar3 - (double)1.845f);
            Q[1] = fbits(-1.133f);
            Q[2] = fbits(3.343f);
            Q[5] = 0xc05d9168u;
            Q[6] = fbits(-1.135f);
            Q[7] = fbits(3.395f);
            Q[10] = 0xbe6872b0u;
            fVar6 = (float)(fVar4 - (double)1.337f);
            Q[15] = 0xbe828f5cu;
            fVar7 = (float)(fVar3 - (double)1.852f);
            fVar8 = (float)(fVar4 - (double)1.4319999f);
            Q[11] = fbits(fVar5);
            Q[12] = fbits(fVar6);
            Q[16] = fbits(fVar7);
            Q[17] = fbits(fVar8);
            f4a1ac0(QUAD, 4);
            fVar9 = (float)(fVar3 - (double)1.7590001f);
            Q[0] = 0xc05d9168u;
            fVar10 = (float)(fVar4 - (double)1.3429999f);
            Q[1] = fbits(-1.135f);
            Q[2] = fbits(3.395f);
            Q[5] = 0xc05d0e56u;
            Q[6] = fbits(-1.049f);
            Q[7] = fbits(3.389f);
            Q[10] = 0xbe604189u;
            Q[15] = 0xbe6872b0u;
            Q[11] = fbits(fVar9);
            Q[12] = fbits(fVar10);
            Q[16] = fbits(fVar5);
            Q[17] = fbits(fVar6);
            f4a1ac0(QUAD, 4);
            Q[0] = 0xc05d0e56u;
            Q[1] = fbits(-1.049f);
            Q[2] = fbits(3.389f);
            Q[5] = 0xc06178d5u;
            Q[6] = fbits(-1.047f);
            Q[7] = fbits(3.337f);
            fVar3 = (float)(fVar3 - (double)1.766f);
            Q[10] = 0xbe7ced91u;
            fVar4 = (float)(fVar4 - (double)1.439f);
            Q[15] = 0xbe604189u;
            Q[11] = fbits(fVar3);
            Q[12] = fbits(fVar4);
            Q[16] = fbits(fVar9);
            Q[17] = fbits(fVar10);
            f4a1ac0(QUAD, 4);
            Q[0] = 0xc06178d5u;
            Q[1] = fbits(-1.047f);
            Q[2] = fbits(3.337f);
            Q[5] = 0xc061fbe7u;
            Q[6] = fbits(-1.133f);
            Q[7] = fbits(3.343f);
            Q[10] = 0xbe828f5cu;
            Q[15] = 0xbe7ced91u;
            Q[11] = fbits(fVar7);
            Q[12] = fbits(fVar8);
            Q[16] = fbits(fVar3);
            Q[17] = fbits(fVar4);
            f4a1ac0(QUAD, 4);
            Q[0] = 0x3e828f5cu;
            Q[5] = 0x3e6872b0u;
            Q[10] = 0x405d9168u;
            Q[11] = fbits(-1.156f);
            Q[12] = fbits(3.403f);
            Q[15] = 0x4061fbe7u;
            Q[16] = fbits(-1.153f);
            Q[17] = fbits(3.351f);
            Q[1] = fbits(fVar7);
            Q[2] = fbits(fVar8);
            Q[6] = fbits(fVar5);
            Q[7] = fbits(fVar6);
            f4a1ac0(QUAD, 4);
            Q[0] = 0x3e6872b0u;
            Q[5] = 0x3e604189u;
            Q[10] = 0x405d0e56u;
            Q[11] = fbits(-1.07f);
            Q[12] = fbits(3.397f);
            Q[15] = 0x405d9168u;
            Q[16] = fbits(-1.156f);
            Q[17] = fbits(3.403f);
            Q[1] = fbits(fVar5);
            Q[2] = fbits(fVar6);
            Q[6] = fbits(fVar9);
            Q[7] = fbits(fVar10);
            f4a1ac0(QUAD, 4);
            Q[0] = 0x3e604189u;
            Q[5] = 0x3e7ced91u;
            Q[10] = 0x406178d5u;
            Q[11] = fbits(-1.067f);
            Q[12] = fbits(3.345f);
            Q[15] = 0x405d0e56u;
            Q[16] = fbits(-1.07f);
            Q[17] = fbits(3.397f);
            Q[1] = fbits(fVar9);
            Q[2] = fbits(fVar10);
            Q[6] = fbits(fVar3);
            Q[7] = fbits(fVar4);
            f4a1ac0(QUAD, 4);
            Q[0] = 0x3e7ced91u;
            Q[5] = 0x3e828f5cu;
            Q[10] = 0x4061fbe7u;
            Q[11] = fbits(-1.153f);
            Q[12] = fbits(3.351f);
            Q[15] = 0x406178d5u;
            Q[16] = fbits(-1.067f);
            Q[17] = fbits(3.345f);
            Q[1] = fbits(fVar3);
            Q[2] = fbits(fVar4);
            Q[6] = fbits(fVar7);
            Q[7] = fbits(fVar8);
            f4a1ac0(QUAD, 4);
            Q[3] = 0u;
            Q[4] = 0x3dcccccdu;
            Q[8] = 0x3f800000u;
            Q[9] = 0x3f666666u;
            Q[13] = 0x40a00000u;
            Q[14] = 0x3f666666u;
            Q[18] = 0x40800000u;
            Q[19] = 0x3dcccccdu;
            Q[0] = 0xbe828f5cu;
            Q[5] = 0xbe6872b0u;
            Q[10] = 0x3e6872b0u;
            Q[15] = 0x3e828f5cu;
            Q[1] = fbits(fVar7);
            Q[2] = fbits(fVar8);
            Q[6] = fbits(fVar5);
            Q[7] = fbits(fVar6);
            Q[11] = fbits(fVar5);
            Q[12] = fbits(fVar6);
            Q[16] = fbits(fVar7);
            Q[17] = fbits(fVar8);
            f4a1ac0(QUAD, 4);
            Q[0] = 0xbe6872b0u;
            Q[5] = 0xbe604189u;
            Q[10] = 0x3e604189u;
            Q[15] = 0x3e6872b0u;
            Q[1] = fbits(fVar5);
            Q[2] = fbits(fVar6);
            Q[6] = fbits(fVar9);
            Q[7] = fbits(fVar10);
            Q[11] = fbits(fVar9);
            Q[12] = fbits(fVar10);
            Q[16] = fbits(fVar5);
            Q[17] = fbits(fVar6);
            f4a1ac0(QUAD, 4);
            Q[0] = 0xbe604189u;
            Q[5] = 0xbe7ced91u;
            Q[10] = 0x3e7ced91u;
            Q[15] = 0x3e604189u;
            Q[1] = fbits(fVar9);
            Q[2] = fbits(fVar10);
            Q[6] = fbits(fVar3);
            Q[7] = fbits(fVar4);
            Q[11] = fbits(fVar3);
            Q[12] = fbits(fVar4);
            Q[16] = fbits(fVar9);
            Q[17] = fbits(fVar10);
            f4a1ac0(QUAD, 4);
            Q[0] = 0xbe7ced91u;
            Q[5] = 0xbe828f5cu;
            Q[10] = 0x3e828f5cu;
            Q[15] = 0x3e7ced91u;
            Q[11] = fbits(fVar7);
            Q[12] = fbits(fVar8);
            Q[16] = fbits(fVar3);
            Q[17] = fbits(fVar4);
        }
        /* the closing quad (the far end of the cable) */
        Q[1] = Q[16];
        Q[2] = Q[17];
        Q[6] = Q[11];
        Q[7] = Q[12];
        f4a1ac0(QUAD, 4);
    }
}
#undef QUAD
#undef Q


/* 0x47c770  Ghidra FUN_0047c770 : grows the message list (object at *(0x52dcb4)+4: capacity,
   line array, colour bytes) by 100 lines. */
void f47c770(void) {
    uint32_t list = M32(M32(0x52dcb4u) + 4u);
    uint32_t n = M32(list) + 100u, block, lines = 0, colours, i;
    block = f4d2b3f(n * 16u + 4u);
    if (block != 0) {
        lines = block + 4u;
        M32(block) = n;
        for (i = 0; i < n; i++) s_clear(lines + i * 16u);   /* the element constructor 0x430300 */
    }
    colours = f4d2b3f(M32(M32(M32(0x52dcb4u) + 4u)) + 100u);
    for (i = 0; (int32_t)i < MI32(M32(M32(0x52dcb4u) + 4u)); i++) {
        list = M32(M32(0x52dcb4u) + 4u);
        s_store(lines + i * 16u, M32(list + 4u) + i * 16u);
        M8(colours + i) = M8(M32(M32(M32(0x52dcb4u) + 4u) + 8u) + i);
    }
    list = M32(M32(0x52dcb4u) + 4u);
    if (M32(list + 4u) != 0) {
        uint32_t old = M32(list + 4u);
        for (i = M32(old - 4u); i != 0; i--) f47dc40(old + (i - 1u) * 16u);   /* element destructors */
        f4d2b68(old - 4u);
    }
    f4d2b68(M32(M32(M32(0x52dcb4u) + 4u) + 8u));
    M32(M32(M32(0x52dcb4u) + 4u) + 4u) = lines;
    M32(M32(M32(0x52dcb4u) + 4u) + 8u) = colours;
    M32(M32(M32(0x52dcb4u) + 4u)) += 100u;
}

/* 0x47c9f0  Ghidra FUN_0047c9f0 : appends one line with its colour to the message list and moves the
   scroll bar (object at *(0x2219b38)) along when the view was at the bottom. */
void f47c9f0(uint32_t param_1, uint8_t param_2) {
    uint32_t list, bar;
    int32_t top;
    if (param_1 == 0 || M8(param_1) == 0) return;
    s_make(T_TEXT, param_1);
    list = M32(M32(0x52dcb4u) + 4u);
    if (MI32(list) <= MI32(list + 0x10u)) f47c770();
    list = M32(M32(0x52dcb4u) + 4u);
    s_store(M32(list + 0x10u) * 16u + M32(list + 4u), T_TEXT);
    list = M32(M32(0x52dcb4u) + 4u);
    M8(M32(list + 0x10u) + M32(list + 8u)) = param_2;
    M32(list + 0x10u) += 1u;
    bar = M32(0x2219b38u);
    top = MI32(bar + 0x14u);
    if (top < MI32(bar + 0x10u) - MI32(bar + 0x1cu)) {
        list = M32(M32(0x52dcb4u) + 4u);
        if (MI32(list + 0x1cu) + top == MI32(list + 0x10u) - 1) M32(bar + 0x14u) = (uint32_t)(top + 1);
        M32(M32(bar + 0x20u) + 0x14u) = (uint32_t)((MI32(bar + 0x18u) * MI32(bar + 0x14u))
            / (MI32(bar + 0x10u) - MI32(bar + 0x1cu)) + MI32(bar + 0x30u));
    }
    f47e6c0(T_TEXT, 1);
}

/* Word wrap shared by 0x47cc20 and 0x47d630 (the two are the same code with another width table and
   line sink). Words are moved from `rest` to `line` while both fit; a single word wider than the line
   is cut into characters. */
static void wrap_text(uint32_t text, uint32_t colour, uint32_t widths, int chat) {
    int32_t at, limit;
    uint32_t n = astrlen(T_EMPTY_TEXT);
    f47e6c0(T_REST, 0);
    f47e7f0(T_REST, text, astrlen(text));
    f4a2430(M32(0x21e7130u));
#define WIDTH(t) f4a25d0(s_text(t))
#define LIMIT()  MI32((widths) + M32(0x2191e74u) * 4u)
#define EMIT(t)  do { if (chat) f47d430(s_text(t), colour); else f47c9f0(s_text(t), (uint8_t)colour); } while (0)
#define SPACE()  (M8(T_SPACE) = 0x20, (int32_t)f47e3f0(T_REST, T_SPACE, 0, 1))
    if (WIDTH(T_REST) <= LIMIT()) {
        EMIT(T_REST);
        f47e6c0(T_REST, 1);
        return;
    }
    do {
        f47e6c0(T_LINE, 0);
        f47e6c0(T_WORD, 0);
        f47e7f0(T_LINE, T_EMPTY_TEXT, n);
        for (;;) {
            at = SPACE();
            if (at == -1) {
                f47e1f0(T_WORD, T_REST, 0, 0xffffffffu);
                if (WIDTH(T_WORD) + WIDTH(T_LINE) <= LIMIT()) {
                    f47e710(T_LINE, T_WORD, 0, 0xffffffffu);
                    if (f47e4c0(T_REST, n, 1) != 0) {
                        acopy(S_DATA(T_REST), T_EMPTY_TEXT, n);
                        f47e4a0(T_REST, n);
                    }
                }
                break;
            }
            f47e1f0(T_WORD, f47e060(T_REST, T_PART, 0, (uint32_t)at + 1u), 0, 0xffffffffu);
            f47e6c0(T_PART, 1);
            limit = WIDTH(T_WORD);
            if (limit + WIDTH(T_LINE) > LIMIT()) break;
            f47e710(T_LINE, T_WORD, 0, 0xffffffffu);
            f47e1f0(T_REST, f47e060(T_REST, T_PART, (uint32_t)at + 1u, 0xffffffffu), 0, 0xffffffffu);
            f47e6c0(T_PART, 1);
        }
        EMIT(T_LINE);
        while (SPACE() == 0) {
            f47e1f0(T_REST, f47e060(T_REST, T_PART, 1, 0xffffffffu), 0, 0xffffffffu);
            f47e6c0(T_PART, 1);
        }
        if (WIDTH(T_WORD) > LIMIT()) {
            if (f47e4c0(T_LINE, n, 1) != 0) {
                acopy(S_DATA(T_LINE), T_EMPTY_TEXT, n);
                f47e4a0(T_LINE, n);
            }
            for (;;) {
                f47e1f0(T_WORD, f47e060(T_REST, T_PART, 0, 1), 0, 0xffffffffu);
                f47e6c0(T_PART, 1);
                limit = WIDTH(T_LINE);
                if (limit + WIDTH(T_WORD) > LIMIT()) break;
                f47e710(T_LINE, T_WORD, 0, 0xffffffffu);
                f47e1f0(T_REST, f47e060(T_REST, T_PART, 1, 0xffffffffu), 0, 0xffffffffu);
                f47e6c0(T_PART, 1);
            }
            EMIT(T_LINE);
        }
        f47e6c0(T_WORD, 1);
        f47e6c0(T_LINE, 1);
    } while (S_LEN(T_REST) != 0);
#undef WIDTH
#undef LIMIT
#undef EMIT
#undef SPACE
    f47e6c0(T_REST, 1);
}

/* 0x47cc20  Ghidra FUN_0047cc20 : wraps a text into the message list. The colour passed on is the
   low byte of param_1 + 0xd (the original passes the address, not the byte stored there). */
void f47cc20(int32_t param_1, uint32_t param_2) {
    wrap_text(param_2, (uint32_t)param_1 + 0xdu, 0x52d218u, 0);
}

/* 0x47d140  Ghidra FUN_0047d140 : empties the ten chat lines (CStrings of 16 bytes at 0x218fd28)
   and sets their time stamps (0x218fcfc) to -1. A shared buffer is copied first. */
void f47d140(void) {
    uint32_t i;
    for (i = 0; i < 10; i++) {
        uint32_t s = 0x218fd28u + i * 16u, d = S_DATA(s);
        uint8_t c;
        if (d != 0 && (c = M8(d - 1u)) != 0 && c != 0xff) {
            M8(d - 1u) = (uint8_t)(c - 1);
            s_clear(s);
            f47e7f0(s, d, astrlen(d));
        }
        if (S_LEN(s) != 0 && (d = S_DATA(s)) != 0) {
            c = M8(d - 1u);
            if (c == 0 || c == 0xff) {
                S_LEN(s) = 0;
                M8(d) = 0;
            } else {
                M8(d - 1u) = (uint8_t)(c - 1);
                f47e6c0(s, 0);
            }
        }
        M32(0x218fcfcu + i * 4u) = 0xffffffffu;
    }
    M32(0x2191e98u) = 0;
}

/* 0x47d240  Ghidra FUN_0047d240 : drops the chat lines older than 0x96 ticks and moves the rest up,
   with their time stamps (0x218fcfc) and colours (0x218fcd4). */
void f47d240(void) {
    int32_t n = MI32(0x2191e98u), k = 0, j = 0, i;
    if (n <= 0) return;
    while (k < n && MI32(0x2378c54u) - 0x96 > MI32(0x218fcfcu + 4u * (uint32_t)k)) k++;
    if (k == 0) return;
    for (i = k; i < n; i++, j++) {
        uint32_t dst = 0x218fd28u + 16u * (uint32_t)j, src = 0x218fd28u + 16u * (uint32_t)i;
        uint32_t len = S_LEN(src);
        if (len != 0 && M8(s_text(src) - 1u) < 0xfe) {
            if (S_DATA(dst) != 0) s_unref(S_DATA(dst));
            s_clear(dst);
            s_share(dst, src);
        } else if (f47e4c0(dst, len, 1) != 0) {
            acopy(S_DATA(dst), s_text(src), len);
            S_LEN(dst) = len;
            M8(S_DATA(dst) + len) = 0;
        }
        M32(0x218fcd4u + 4u * (uint32_t)j) = M32(0x218fcd4u + 4u * (uint32_t)i);
        M32(0x218fcfcu + 4u * (uint32_t)j) = M32(0x218fcfcu + 4u * (uint32_t)i);
    }
    M32(0x2191e98u) = (uint32_t)j;
}

/* 0x47d430  Ghidra FUN_0047d430 : appends one chat line with a colour value; keeps at most ten. */
void f47d430(uint32_t param_1, uint32_t param_2) {
    uint32_t i, n;
    if (param_1 == 0 || M8(param_1) == 0) return;
    if (MI32(0x2191e98u) > 8) {
        for (i = 0; i < 9; i++) {
            f47e1f0(0x218fd28u + i * 16u, 0x218fd38u + i * 16u, 0, 0xffffffffu);
            M32(0x218fcfcu + i * 4u) = M32(0x218fd00u + i * 4u);
            M32(0x218fcd4u + i * 4u) = M32(0x218fcd8u + i * 4u);
        }
        M32(0x2191e98u) = 9;
    }
    n = astrlen(param_1);
    s_clear(T_TEXT);
    if (f47e4c0(T_TEXT, n, 1) != 0) {
        acopy(S_DATA(T_TEXT), param_1, n);
        M8(S_DATA(T_TEXT) + n) = 0;
        S_LEN(T_TEXT) = n;
    }
    s_store(0x218fd28u + M32(0x2191e98u) * 16u, T_TEXT);
    M32(0x218fcd4u + M32(0x2191e98u) * 4u) = param_2;
    M32(0x218fcfcu + M32(0x2191e98u) * 4u) = M32(0x2378c54u);
    M32(0x2191e98u) += 1u;
    f47e6c0(T_TEXT, 1);
}

/* 0x47d630  Ghidra FUN_0047d630 : wraps a text into the chat lines (see wrap_text). */
void f47d630(int32_t param_1, uint32_t param_2) {
    wrap_text(param_2, (uint32_t)param_1 + 0xdu, 0x51d558u, 1);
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
