/* P9.06: reconstruction of 40 functions at 0x42ea90-0x4302d0 (C99, gcc, -fno-strict-aliasing -fwrapv).
   Sources: Ghidra C (extracted_out/decomp/functions/<addr>.c, private) and the explanations in
   notes/P1.18c-explain-420000-43ffff.md (the spec). Memory is the flat arena: an address is an offset.
   Calling convention: thiscall functions take the object (ECX) as their first parameter `self`.
   Original bugs are kept and marked ORIGINAL BUG (docs/original-bugs.md). */
#include "arena.h"
#include "protos.h"

/* ---- other modules and library code (declared here, not in protos.h) ---- */
extern uint32_t f4d2b3f(uint32_t size);   /* 0x4d2b3f, game allocator for deque blocks and maps */
extern void     f4d2b68(uint32_t p);      /* 0x4d2b68, game free */
extern void     f4d2e72(uint32_t p);      /* 0x4d2e72, string constructor used by the static initialisers */
extern void     f4b7f5b(uint32_t fn);     /* 0x4b7f5b, atexit registration */
extern void     f4b925e(uint32_t arr, uint32_t size, uint32_t count, uint32_t ctor, uint32_t dtor); /* 0x4b925e */
extern uint32_t crt_malloc(uint32_t n);   /* CRT malloc, 0x4b9124 (library) */
extern void     crt_free(uint32_t p);     /* CRT free, 0x4b903b (library) */

/* ---- host (Windows) calls: the arena addresses of the strings and buffers are passed ---- */
extern uint32_t host_FindWindowA(uint32_t class_name);             /* FindWindowA(class, NULL) */
extern int32_t  host_IsWindow(uint32_t hwnd);
extern int32_t  host_SendCopyData(uint32_t hwnd, uint32_t wparam, uint32_t dwData, uint32_t cbData, uint32_t lpData);
                                                                    /* SendMessageA(hwnd, WM_COPYDATA, wparam, &cds) */
extern void     host_ShowCursor(int32_t show);

#define BLOCK        0x1000u     /* bytes per deque block */
#define MATCHER_CLS  0x00519fc8u /* "Ascaron Matcher" */
#define SENDER_HWND  0x0053c50cu /* DAT_0053c50c: window handle passed as wParam */

/* ---- iterator of the byte deque: four dwords, first, last, cur, node (layout of 0x42f580) ---- */
typedef struct { uint32_t f, l, c, n; } It;

static It it_get(uint32_t a) { It r; r.f = M32(a); r.l = M32(a + 4); r.c = M32(a + 8); r.n = M32(a + 12); return r; }
static void it_put(uint32_t a, It v) { M32(a) = v.f; M32(a + 4) = v.l; M32(a + 8) = v.c; M32(a + 12) = v.n; }

/* +n bytes; the block step is computed as in 0x42f580 (unsigned, rounding toward the block of the result) */
static It it_add(It a, int32_t n) {
    It r;
    uint32_t u = (a.c - a.f) + (uint32_t)n;
    uint32_t blocks;
    if ((int32_t)u < 0) blocks = (uint32_t)(-(int32_t)((0xfffu - u) >> 12));
    else                blocks = u >> 12;
    if (blocks == 0) {
        r.f = a.f; r.l = a.l; r.c = a.c + (uint32_t)n; r.n = a.n;
    } else {
        r.n = a.n + blocks * 4;
        r.f = M32(r.n);
        r.l = r.f + BLOCK;
        r.c = u + blocks * (uint32_t)(-0x1000) + r.f;
    }
    return r;
}

/* distance from b to a (0x42f5f0); a and b are iterators of the same deque */
static int32_t it_diff(It a, It b) {
    if (a.n == b.n) return (int32_t)(a.c - b.c);
    return (int32_t)(((((int32_t)(a.n - b.n) >> 2) - 1) * 0x1000 - (int32_t)b.c + (int32_t)b.l + (int32_t)a.c) - (int32_t)a.f);
}

/* the byte before the end of a deque (0x42fd40 uses back.cur - 1 with block steps) */
static uint32_t it_before(It b) {
    uint32_t u = (b.c - b.f) - 1;
    uint32_t blocks;
    if ((int32_t)u < 0) blocks = (uint32_t)(-(int32_t)((0xfffu - u) >> 12));
    else                blocks = u >> 12;
    if (blocks == 0) return b.c - 1;
    return u + blocks * (uint32_t)(-0x1000) + M32(b.n + blocks * 4);
}

/* deque object layout (0x42ef00): +0 allocator byte, +4 front iterator, +0x14 back iterator,
   +0x24 map of block pointers, +0x28 map size in slots, +0x2c element count */
#define D_FRONT 0x04u
#define D_BACK  0x14u
#define D_MAP   0x24u
#define D_MSIZE 0x28u
#define D_COUNT 0x2cu

/* ============================================================ matcher messages (0x42ea90..0x42ee80) */

void f42ea90(void) { host_ShowCursor(1); }                        /* cursor_show */
void f42eaa0(void) { host_ShowCursor(0); }                        /* cursor_hide */

static uint32_t cstr_len(uint32_t s) { uint32_t n = 0; while (M8(s + n) != 0) n++; return n; }

/* "tag" + text + NUL in one block, sent as WM_COPYDATA (0x42eaf0 with "STRT", 0x42ec40 with "INFO") */
static uint32_t send_tagged(const char tag[4], uint32_t text) {
    uint32_t hwnd = host_FindWindowA(MATCHER_CLS);
    if (host_IsWindow(hwnd) == 0) return 0;
    uint32_t n = cstr_len(text) + 1;                     /* bytes of the text including its NUL */
    uint32_t buf = crt_malloc(n + 4);
    for (uint32_t i = 0; i < n; i++) M8(buf + 4 + i) = M8(text + i);
    for (uint32_t i = 0; i < 4; i++) M8(buf + i) = (uint8_t)tag[i];
    int32_t r = host_SendCopyData(hwnd, M32(SENDER_HWND), 0, n + 4, buf);
    crt_free(buf);
    return r != 0 ? 1u : 0u;
}

uint32_t f42eaf0(uint32_t text) { return send_tagged("STRT", text); }   /* matcher_send_start */
uint32_t f42ec40(uint32_t text) { return send_tagged("INFO", text); }   /* matcher_send_info */

bool f42ebd0(void) {                                                   /* matcher_send_quit */
    uint32_t hwnd = host_FindWindowA(MATCHER_CLS);
    if (host_IsWindow(hwnd) == 0) return false;
    /* the original copies the literal "QUIT" (0x519fd8) with wsprintfA to the stack; the bytes sent are the same */
    return host_SendCopyData(hwnd, M32(SENDER_HWND), 0, 5, 0x00519fd8u) != 0;
}

bool f42ed20(void) {                                                   /* matcher_send_join */
    uint32_t hwnd = host_FindWindowA(MATCHER_CLS);
    if (host_IsWindow(hwnd) == 0) return false;
    return host_SendCopyData(hwnd, M32(SENDER_HWND), 0, 5, 0x00519fe0u) != 0;
}

bool f42ed90(void) {                                                   /* matcher_send_exit */
    uint32_t hwnd = host_FindWindowA(MATCHER_CLS);
    if (host_IsWindow(hwnd) == 0) return false;
    return host_SendCopyData(hwnd, M32(SENDER_HWND), 0, 5, 0x00519fe8u) != 0;
}

/* "MAXn" or "ACTn" (fmt "%d" with n in 1..4) into a 5-byte block; returns the block */
static uint32_t format_one_digit(uint32_t fmt, int32_t n) {
    uint32_t buf = crt_malloc(5);
    uint32_t o = 0;
    for (uint32_t i = 0; M8(fmt + i) != 0; i++) {
        if (M8(fmt + i) == '%' && M8(fmt + i + 1) == 'd') { M8(buf + o++) = (uint8_t)('0' + n); i++; }
        else M8(buf + o++) = M8(fmt + i);
    }
    M8(buf + o) = 0;
    return buf;
}

bool f42ee00(int32_t n) {                                              /* matcher_send_max_players */
    uint32_t hwnd = host_FindWindowA(MATCHER_CLS);
    if (host_IsWindow(hwnd) == 0 || n < 1 || n > 4) return false;
    uint32_t buf = format_one_digit(0x00519ff0u, n);                   /* "MAX%d" */
    int32_t r = host_SendCopyData(hwnd, M32(SENDER_HWND), 0, 5, buf);
    crt_free(buf);
    return r != 0;
}

bool f42ee80(int32_t n) {                                              /* matcher_send_active_players */
    uint32_t hwnd = host_FindWindowA(MATCHER_CLS);
    if (host_IsWindow(hwnd) == 0 || n < 1 || n > 4) return false;
    uint32_t buf = format_one_digit(0x00519ff8u, n);                   /* "ACT%d" */
    int32_t r = host_SendCopyData(hwnd, M32(SENDER_HWND), 0, 5, buf);
    crt_free(buf);
    return r != 0;
}

/* ============================================================ byte deque (0x42ef00..0x430020) */

void f42ef00(uint32_t self, uint32_t allocator) {                     /* deque_bytes_construct */
    M8(self) = M8(allocator);
    for (uint32_t off = 4; off <= 0x2c; off += 4) M32(self + off) = 0;
}

void f42ef30(uint32_t self) {                                         /* deque_bytes_pop_front */
    uint32_t c = M32(self + 0xc) + 1;
    uint32_t cnt = M32(self + D_COUNT) - 1;
    M32(self + 0xc) = c;
    M32(self + D_COUNT) = cnt;
    if (cnt == 0 || c == M32(self + 8)) {
        uint32_t node = M32(self + 0x10);
        M32(self + 0x10) = node + 4;
        f4d2b68(M32(node));
        if (M32(self + D_COUNT) == 0) {
            M32(self + 4) = 0; M32(self + 8) = 0; M32(self + 0xc) = 0; M32(self + 0x10) = 0;
            M32(self + 0x14) = 0; M32(self + 0x18) = 0; M32(self + 0x1c) = 0; M32(self + 0x20) = 0;
            f4d2b68(M32(self + D_MAP));
            return;
        }
        uint32_t first = M32(M32(self + 0x10));
        M32(self + 4) = first;
        M32(self + 8) = first + BLOCK;
        M32(self + 0xc) = first;
        /* the node pointer is unchanged here (0x42ef30 writes it onto itself) */
    }
}

/* push_back of one byte (0x42efc0): a block is added when the back block is full */
void f42efc0(uint32_t self, uint32_t value) {
    if (M32(self + D_COUNT) != 0) {
        uint32_t p = M32(self + 0x1c);
        if (p != M32(self + 0x18)) {
            M32(self + 0x1c) = p + 1;
            if (p + 1 == M32(self + 0x18)) {
                if (p != 0) M8(p) = M8(value);
                uint32_t blk = f4d2b3f(BLOCK);
                uint32_t node = M32(self + 0x20);
                if (node < M32(self + D_MAP) + M32(self + D_MSIZE) * 4 - 4) {
                    M32(self + 0x20) = node + 4;
                    M32(node + 4) = blk;
                    It t = { blk, blk + BLOCK, blk, node + 4 };
                    it_put(self + D_BACK, t);
                } else {
                    uint32_t slots = ((int32_t)(node - M32(self + 0x10)) >> 2) + 1;
                    int32_t bytes = (int32_t)(slots * 8);
                    if (bytes < 0) bytes = 0;
                    uint32_t nmap = f4d2b3f((uint32_t)bytes);
                    /* copies the map entries to the middle of the new map (0x42f630) */
                    uint32_t newnodes = nmap + ((slots * 2) & ~3u);
                    uint32_t q = newnodes;
                    for (uint32_t s = M32(self + 0x10); s != node + 4; s += 4) { M32(q) = M32(s); q += 4; }
                    f4d2b68(M32(self + D_MAP));
                    M32(self + D_MAP) = nmap;
                    M32(self + D_MSIZE) = slots * 2;
                    uint32_t slot = newnodes + slots * 4;
                    M32(slot) = blk;
                    It fr = { M32(newnodes), M32(newnodes) + BLOCK, M32(self + 0xc), newnodes };
                    It bk = { blk, blk + BLOCK, blk, slot };
                    it_put(self + D_FRONT, fr);
                    it_put(self + D_BACK, bk);
                }
                M32(self + D_COUNT) = M32(self + D_COUNT) + 1;
                return;
            }
            if (p != 0) {
                M8(p) = M8(value);
                M32(self + D_COUNT) = M32(self + D_COUNT) + 1;
                return;
            }
            M32(self + D_COUNT) = M32(self + D_COUNT) + 1;   /* p == 0: nothing written (0x42f2a2) */
            return;
        }
    }
    /* count is 0 or the back block is at its end: the common tail below */
    uint32_t blk = f4d2b3f(BLOCK);
    if (M32(self + D_COUNT) == 0) {
        M32(self + D_MSIZE) = 2;
        uint32_t map = f4d2b3f(8);
        M32(self + D_MAP) = map;
        M32(map + 4) = blk;
        It t = { blk, blk + BLOCK, blk + 0x800, map + 4 };
        it_put(self + D_FRONT, t);
        it_put(self + D_BACK, t);
    } else {
        uint32_t node = M32(self + 0x20);
        if (node < M32(self + D_MAP) + M32(self + D_MSIZE) * 4 - 4) {
            M32(self + 0x20) = node + 4;
            M32(node + 4) = blk;
            It t = { blk, blk + BLOCK, blk, node + 4 };
            it_put(self + D_BACK, t);
        } else {
            uint32_t slots = ((int32_t)(node - M32(self + 0x10)) >> 2) + 1;
            int32_t bytes = (int32_t)(slots * 8);
            if (bytes < 0) bytes = 0;
            uint32_t nmap = f4d2b3f((uint32_t)bytes);
            uint32_t newnodes = nmap + ((slots * 2) & ~3u);
            uint32_t q = newnodes;
            for (uint32_t s = M32(self + 0x10); s != node + 4; s += 4) { M32(q) = M32(s); q += 4; }
            f4d2b68(M32(self + D_MAP));
            M32(self + D_MAP) = nmap;
            M32(self + D_MSIZE) = slots * 2;
            uint32_t slot = newnodes + slots * 4;
            M32(slot) = blk;
            It fr = { M32(newnodes), M32(newnodes) + BLOCK, M32(self + 0xc), newnodes };
            It bk = { blk, blk + BLOCK, blk, slot };
            it_put(self + D_FRONT, fr);
            it_put(self + D_BACK, bk);
        }
    }
    uint32_t p = M32(self + 0x1c);
    M32(self + 0x1c) = p + 1;
    if (p != 0) M8(p) = M8(value);
    M32(self + D_COUNT) = M32(self + D_COUNT) + 1;
}

/* pop_back (0x42f2c0) */
void f42f2c0(uint32_t self) {
    if (M32(self + 0x1c) == M32(self + 0x14)) {
        uint32_t node = M32(self + 0x20);
        M32(self + 0x20) = node - 4;
        f4d2b68(M32(node));
        if (M32(self + D_COUNT) == 0) {
            if (M32(self + 0x10) == M32(self + 0x20)) f4d2b68(M32(M32(self + 0x10)));
            M32(self + 4) = 0; M32(self + 8) = 0; M32(self + 0xc) = 0; M32(self + 0x10) = 0;
            M32(self + 0x14) = 0; M32(self + 0x18) = 0; M32(self + 0x1c) = 0; M32(self + 0x20) = 0;
            f4d2b68(M32(self + D_MAP));
            return;
        }
        uint32_t first = M32(M32(self + 0x20));
        M32(self + 0x14) = first;
        M32(self + 0x18) = first + BLOCK;
        M32(self + 0x1c) = first + BLOCK;
    }
    if (M32(self + D_COUNT) != 0) M32(self + 0x1c) = M32(self + 0x1c) - 1;
    uint32_t cnt = M32(self + D_COUNT) - 1;
    M32(self + D_COUNT) = cnt;
    if (cnt == 0) {
        uint32_t node = M32(self + 0x20);
        M32(self + 0x20) = node - 4;
        f4d2b68(M32(node));
        if (M32(self + D_COUNT) == 0) {
            if (M32(self + 0x10) == M32(self + 0x20)) f4d2b68(M32(M32(self + 0x10)));
            M32(self + 4) = 0; M32(self + 0x14) = 0; M32(self + 0x18) = 0; M32(self + 0x1c) = 0;
            M32(self + 8) = 0; M32(self + 0x20) = 0; M32(self + 0xc) = 0; M32(self + 0x10) = 0;
            f4d2b68(M32(self + D_MAP));
            return;
        }
        uint32_t first = M32(M32(self + 0x20));
        M32(self + 0x14) = first;
        M32(self + 0x18) = first + BLOCK;
        M32(self + 0x1c) = first + BLOCK;
    }
}

/* add an empty block at the back (0x42f400) */
void f42f400(uint32_t self) {
    uint32_t blk = f4d2b3f(BLOCK);
    if (M32(self + D_COUNT) == 0) {
        M32(self + D_MSIZE) = 2;
        uint32_t map = f4d2b3f(8);
        M32(self + D_MAP) = map;
        M32(map + 4) = blk;
        uint32_t node = map + 4;
        uint32_t first = M32(node);
        M32(self + 4) = first;  M32(self + 8) = first + BLOCK;
        M32(self + 0x14) = first; M32(self + 0x18) = first + BLOCK;
        M32(self + 0xc) = blk + 0x800; M32(self + 0x1c) = blk + 0x800;
        M32(self + 0x10) = node; M32(self + 0x20) = node;
        return;
    }
    uint32_t node = M32(self + 0x20);
    uint32_t slot;
    if (node < M32(self + D_MAP) + M32(self + D_MSIZE) * 4 - 4) {
        M32(self + 0x20) = node + 4;
        M32(node + 4) = blk;
        slot = node + 4;
    } else {
        uint32_t slots = ((int32_t)(node - M32(self + 0x10)) >> 2) + 1;
        int32_t bytes = (int32_t)(slots * 8);
        if (bytes < 0) bytes = 0;
        uint32_t nmap = f4d2b3f((uint32_t)bytes);
        uint32_t newnodes = nmap + ((slots * 2) & ~3u);
        uint32_t q = newnodes;
        for (uint32_t s = M32(self + 0x10); s != node + 4; s += 4) { M32(q) = M32(s); q += 4; }
        f4d2b68(M32(self + D_MAP));
        M32(self + D_MAP) = nmap;
        M32(self + D_MSIZE) = slots * 2;
        slot = newnodes + slots * 4;
        M32(slot) = blk;
        M32(self + 4) = M32(newnodes);
        M32(self + 8) = M32(newnodes) + BLOCK;
        M32(self + 0x10) = newnodes;
    }
    uint32_t first = M32(slot);
    M32(self + 0x14) = first;
    M32(self + 0x18) = first + BLOCK;
    M32(self + 0x1c) = blk;
    M32(self + 0x20) = slot;
}

/* iterator constructors and copies (0x42f550, 0x42f560) */
void f42f550(uint32_t self) { M32(self) = 0; M32(self + 4) = 0; M32(self + 8) = 0; M32(self + 12) = 0; }
void f42f560(uint32_t self, uint32_t src) {
    M32(self) = M32(src); M32(self + 4) = M32(src + 4); M32(self + 8) = M32(src + 8); M32(self + 12) = M32(src + 12);
}

/* iterator + n into result (0x42f580, returns result) */
uint32_t f42f580(uint32_t self, uint32_t result, int32_t n) {
    it_put(result, it_add(it_get(self), n));
    return result;
}

/* iterator - n into result (0x42ffb0, returns result) */
uint32_t f42ffb0(uint32_t self, uint32_t result, int32_t n) {
    it_put(result, it_add(it_get(self), -n));
    return result;
}

/* iterator difference: self - other (0x42f5f0) */
int32_t f42f5f0(uint32_t self, uint32_t other) { return it_diff(it_get(self), it_get(other)); }

/* new map of 2n slots; the old nodes are copied into it (0x42f630); returns the node base */
uint32_t f42f630(uint32_t self, uint32_t n) {
    int32_t bytes = (int32_t)(n * 4);
    if (bytes < 0) bytes = 0;
    uint32_t nmap = f4d2b3f((uint32_t)bytes);
    uint32_t base = nmap + (n & ~3u);
    uint32_t q = base;
    for (uint32_t s = M32(self + 0x10); s != M32(self + 0x20) + 4; s += 4) { M32(q) = M32(s); q += 4; }
    f4d2b68(M32(self + D_MAP));
    M32(self + D_MAP) = nmap;
    M32(self + D_MSIZE) = n;
    return base;
}

/* iterator += n in place (0x42f6a0) */
void f42f6a0(uint32_t self, int32_t n) { it_put(self, it_add(it_get(self), n)); }

/* iterator set to (cur, node) (0x42f710) */
void f42f710(uint32_t self, uint32_t cur, uint32_t node) {
    It t = { M32(node), M32(node) + BLOCK, cur, node };
    it_put(self, t);
}

/* copy the bytes from first (incl.) to end (excl.) backwards into the destination end (0x42f740);
   a, b, c are the iterators first, end and destination end; the result is written to result */
static It copy_backward_it(It a, It b, It c) {
    if (a.c != b.c) {
        do {
            if (b.c == b.f) { b.n -= 4; b.f = M32(b.n); b.c = b.f + BLOCK; }
            b.c -= 1;
            if (c.c == c.f) { c.n -= 4; c.f = M32(c.n); c.c = c.f + BLOCK; c.l = c.c; }
            c.c -= 1;
            M8(c.c) = M8(b.c);
        } while (a.c != b.c);
    }
    return c;
}

/* copy forward from a (incl.) to b (excl.) into c (0x42f7c0) */
static It copy_forward_it(It a, It b, It c) {
    if (a.c != b.c) {
        do {
            M8(c.c) = M8(a.c);
            c.c += 1;
            if (c.c == c.l) { c.n += 4; c.f = M32(c.n); c.c = c.f; c.l = c.f + BLOCK; }
            a.c += 1;
            if (a.c == a.l) { a.n += 4; a.f = M32(a.n); a.c = a.f; a.l = a.f + BLOCK; }
        } while (a.c != b.c);
    }
    return c;
}

void f42f740(uint32_t result, uint32_t a_f, uint32_t a_l, uint32_t a_c, uint32_t a_n,
             uint32_t b_f, uint32_t b_l, uint32_t b_c, uint32_t b_n,
             uint32_t c_f, uint32_t c_l, uint32_t c_c, uint32_t c_n) {
    It a = { a_f, a_l, a_c, a_n }, b = { b_f, b_l, b_c, b_n }, c = { c_f, c_l, c_c, c_n };
    it_put(result, copy_backward_it(a, b, c));
}

void f42f7c0(uint32_t result, uint32_t a_f, uint32_t a_l, uint32_t a_c, uint32_t a_n,
             uint32_t b_f, uint32_t b_l, uint32_t b_c, uint32_t b_n,
             uint32_t c_f, uint32_t c_l, uint32_t c_c, uint32_t c_n) {
    It a = { a_f, a_l, a_c, a_n }, b = { b_f, b_l, b_c, b_n }, c = { c_f, c_l, c_c, c_n };
    it_put(result, copy_forward_it(a, b, c));
}

/* iterator ++ (0x42f840, 0x42f870 are the same code) */
void f42f840(uint32_t self) {
    uint32_t c = M32(self + 8) + 1;
    M32(self + 8) = c;
    if (c == M32(self + 4)) {
        uint32_t n = M32(self + 12) + 4;
        M32(self + 12) = n;
        uint32_t f = M32(n);
        M32(self) = f; M32(self + 4) = f + BLOCK; M32(self + 8) = f;
    }
}
void f42f870(uint32_t self) { f42f840(self); }

/* insert_iterator of the byte deque (0x42f8a0): puts *value before the cursor and moves the cursor past it.
   self is the cursor object: +0 the deque, +4 the cursor iterator. Returns self. */
uint32_t f42f8a0(uint32_t self, uint32_t value) {
    uint32_t d = M32(self);
    It cur = it_get(self + 4);
    It pos;                                  /* where the cursor is after the insertion */

    if (cur.c == M32(d + 0xc)) {             /* at the front */
        if (M32(d + D_COUNT) == 0 || M32(d + 0xc) == M32(d + 4)) f430020(d);
        uint32_t nc = M32(d + 0xc) - 1;
        M32(d + 0xc) = nc;
        f42fd20(nc, value);
        M32(d + D_COUNT) = M32(d + D_COUNT) + 1;
        pos = it_get(d + D_FRONT);
    } else {
        if (cur.c != M32(d + 0x1c)) {        /* in the middle */
            It begin = it_get(d + D_FRONT);
            uint32_t off = (uint32_t)it_diff(cur, begin);
            if (off < (M32(d + D_COUNT) >> 1)) {
                /* closer to the front: push a copy of the front byte, shift the front part left */
                f42fd90(d, M32(d + 0xc));
                It fr = it_get(d + D_FRONT);
                pos = it_add(fr, (int32_t)off);
                It A = it_add(fr, 2), B = it_add(pos, 1), C = it_add(fr, 1);
                copy_forward_it(A, B, C);
                M8(pos.c) = M8(value);
            } else {
                /* closer to the back: push a copy of the back byte, shift the back part right */
                f42efc0(d, f42fd40(d));
                It fr = it_get(d + D_FRONT);
                pos = it_add(fr, (int32_t)off);
                It bk = it_get(d + D_BACK);
                It B = it_add(bk, -2), C = it_add(bk, -1);
                copy_backward_it(pos, B, C);
                M8(pos.c) = M8(value);
            }
        } else {                             /* at the back */
            if (M32(d + D_COUNT) == 0) {
                f42f400(d);
                uint32_t i = M32(d + 0x1c);
                M32(d + 0x1c) = i + 1;
                f42fd20(i, value);
            } else {
                uint32_t i = M32(d + 0x1c);
                if (i == M32(d + 0x18)) {
                    f42f400(d);
                    i = M32(d + 0x1c);
                    M32(d + 0x1c) = i + 1;
                    f42fd20(i, value);
                } else {
                    M32(d + 0x1c) = i + 1;
                    if (i + 1 != M32(d + 0x18)) {
                        f42fd20(i, value);
                    } else {
                        f42fd20(i, value);
                        f42f400(d);
                    }
                }
            }
            M32(d + D_COUNT) = M32(d + D_COUNT) + 1;
            pos = it_add(it_get(d + D_BACK), -1);
        }
    }
    /* the cursor is now the new byte; the insert iterator moves past it (0x42fccc) */
    it_put(self + 4, pos);
    f42f840(self + 4);
    return self;
}

/* write one byte (0x42fd20): nothing is written when dst is 0 */
void f42fd20(uint32_t dst, uint32_t src) { if (dst != 0) M8(dst) = M8(src); }

/* address of the last byte of the deque (0x42fd40) */
uint32_t f42fd40(uint32_t self) { return it_before(it_get(self + D_BACK)); }

/* push_front of one byte (0x42fd90) */
void f42fd90(uint32_t self, uint32_t value) {
    if (M32(self + D_COUNT) == 0 || M32(self + 0xc) == M32(self + 4)) {
        uint32_t blk = f4d2b3f(BLOCK);
        if (M32(self + D_COUNT) == 0) {
            M32(self + D_MSIZE) = 2;
            uint32_t map = f4d2b3f(8);
            M32(self + D_MAP) = map;
            M32(map + 4) = blk;
            It t = { blk, blk + BLOCK, blk + 0x801, map + 4 };
            it_put(self + D_FRONT, t);
            it_put(self + D_BACK, t);
        } else {
            uint32_t fnode = M32(self + 0x10);
            if (M32(self + D_MAP) < fnode) {
                M32(self + 0x10) = fnode - 4;
                M32(fnode - 4) = blk;
                It t = { blk, blk + BLOCK, blk + BLOCK, fnode - 4 };
                it_put(self + D_FRONT, t);
            } else {
                uint32_t bnode = M32(self + 0x20);
                if (bnode == fnode) {
                    uint32_t v = M32(fnode);
                    M32(self + 0x20) = bnode + 4;
                    M32(bnode) = v;
                    M32(fnode + 4) = M32(fnode);
                    M32(fnode) = blk;
                    It t = { blk, blk + BLOCK, blk + BLOCK, fnode };
                    it_put(self + D_FRONT, t);
                } else {
                    uint32_t slots = ((int32_t)(bnode - fnode) >> 2) + 1;
                    int32_t bytes = (int32_t)(slots * 8);
                    if (bytes < 0) bytes = 0;
                    uint32_t nmap = f4d2b3f((uint32_t)bytes);
                    uint32_t base = nmap + ((slots * 2) & ~3u);
                    f42ff80(M32(self + 0x10), bnode + 4, base);
                    f4d2b68(M32(self + D_MAP));
                    M32(self + D_MAP) = nmap;
                    M32(self + D_MSIZE) = slots * 2;
                    uint32_t slot = base - 4;
                    M32(slot) = blk;
                    It fr = { blk, blk + BLOCK, blk + BLOCK, slot };
                    it_put(self + D_FRONT, fr);
                    uint32_t bslot = slot + slots * 4;
                    It bk = { M32(bslot), M32(bslot) + BLOCK, M32(self + 0x1c), bslot };
                    it_put(self + D_BACK, bk);
                }
            }
        }
    }
    uint32_t p = M32(self + 0xc) - 1;
    M32(self + 0xc) = p;
    if (p != 0) M8(p) = M8(value);
    M32(self + D_COUNT) = M32(self + D_COUNT) + 1;
}

/* copy dwords from first (incl.) to last (excl.) to dst (0x42ff80, returns the end of dst) */
uint32_t f42ff80(uint32_t first, uint32_t last, uint32_t dst) {
    for (; first != last; first += 4) { M32(dst) = M32(first); dst += 4; }
    return dst;
}

/* add an empty block at the front (0x430020) */
void f430020(uint32_t self) {
    uint32_t blk = f4d2b3f(BLOCK);
    uint32_t f, l, c, n;
    if (M32(self + D_COUNT) == 0) {
        M32(self + D_MSIZE) = 2;
        uint32_t map = f4d2b3f(8);
        M32(self + D_MAP) = map;
        M32(map + 4) = blk;
        n = map + 4;
        c = blk + 0x801;
        f = M32(n);
        l = f + BLOCK;
    } else {
        uint32_t fnode = M32(self + 0x10);
        if (M32(self + D_MAP) < fnode) {
            M32(self + 0x10) = fnode - 4;
            M32(fnode - 4) = blk;
            f = M32(fnode - 4);
            l = f + BLOCK;
            c = blk + BLOCK;
            M32(self + 4) = f; M32(self + 8) = l; M32(self + 0xc) = c;
            return;
        }
        uint32_t bnode = M32(self + 0x20);
        if (bnode == fnode) {
            uint32_t v = M32(fnode);
            M32(self + 0x20) = bnode + 4;
            M32(bnode) = v;
            M32(fnode + 4) = M32(fnode);
            M32(fnode) = blk;
            f = M32(fnode);
            M32(self + 4) = f; M32(self + 8) = f + BLOCK; M32(self + 0xc) = blk + BLOCK;
            return;
        }
        uint32_t slots = ((int32_t)(bnode - fnode) >> 2) + 1;
        int32_t bytes = (int32_t)(slots * 8);
        if (bytes < 0) bytes = 0;
        uint32_t nmap = f4d2b3f((uint32_t)bytes);
        uint32_t base = nmap + ((slots * 2) & ~3u);
        uint32_t q = base;
        for (uint32_t s = M32(self + 0x10); s != bnode + 4; s += 4) { M32(q) = M32(s); q += 4; }
        f4d2b68(M32(self + D_MAP));
        M32(self + D_MAP) = nmap;
        M32(self + D_MSIZE) = slots * 2;
        uint32_t slot = base - 4;
        M32(slot) = blk;
        M32(self + 4) = blk;
        M32(self + 8) = blk + BLOCK;
        M32(self + 0xc) = blk + BLOCK;
        M32(self + 0x10) = slot;
        c = M32(self + 0x1c);
        uint32_t nb = M32(slot + slots * 4);
        n = slot + slots * 4;
        f = nb;
        l = nb + BLOCK;
        /* back iterator below */
        M32(self + 0x14) = f; M32(self + 0x18) = l; M32(self + 0x1c) = c; M32(self + 0x20) = n;
        return;
    }
    /* empty-deque path and map growth above both end here with the back iterator */
    M32(self + 0x14) = f; M32(self + 0x18) = l; M32(self + 0x1c) = c; M32(self + 0x20) = n;
    M32(self + 4) = f; M32(self + 8) = l; M32(self + 0xc) = c; M32(self + 0x10) = n;
}

/* ============================================================ static initialisers (0x4301f0..0x4302d0) */

void f4301f0(void) { f4d2e72(0x00518f4cu); }                      /* init_code_alphabet_string_2 */
void f430200(void) { f4b7f5b(0x00430210u); }                      /* atexit_register_430210 */
void f430230(void) { f4d2e72(0x021e71ecu); }                      /* init_string_218fe44 */
void f430240(void) { f4b7f5b(0x00430250u); }                      /* atexit_register_430250 */
void f430270(void) { M32(0x0218fdc8u) = M32(0x0053736cu); }       /* init_empty_string_pointer */
void f430280(void) { f4b7f5b(0x00430290u); }                      /* atexit_register_430290 */
void f4302b0(void) { f4b925e(0x0218fd28u, 0x10u, 10u, 0x00430300u, 0x0047dc40u); } /* init_array_218fd28 */
void f4302d0(void) { f4b7f5b(0x004302e0u); }                      /* atexit_register_4302e0 */
