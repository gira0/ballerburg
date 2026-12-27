/* P9.15: C reconstruction of 0x4873d0-0x4880f0 (40 functions), from the Ghidra dump and the disassembly.

   Shape of the module (checked against the disassembly, all 38 slot entries):
   - 0x4873d0 and 0x487400 set small state bytes (a counter, a 0..10 clamp; a set of state bytes).
   - The other 38 are two entries per slot number k = 0..0x12. Entry A (even address) stores k into the dword
     0x52bbe8 and the byte 0x239bd71, divides the byte by the signed dword divisor 0x52bbec (IDIV, quotient
     stored as int32 at 0x2219734, remainder as int32 at 0x2219730) and returns 0. Entry B (odd address) does the
     same, then calls FUN_00498c30 (other module: f498c30), stores 1 in the dword 0x2219b08 and returns 1.

   Original quirk, kept: the divisor 0x52bbec is not checked. A zero divisor makes IDIV raise a divide error.
   The divisor is set outside this module (not analysed here), so whether 0 can occur is open. */
#include "arena.h"
#include "protos.h"

/* FUN_00498c30 is in another module (P9.x): void, no arguments. */
void f498c30(void);

/* Shared body of the 38 slot entries: store k, quotient and remainder of k by the divisor. */
static void slot_divmod(uint32_t k) {
    M32(0x0052bbe8) = k;
    M8(0x0239bd71) = (uint8_t)k;
    int32_t q = (int32_t)M8(0x0239bd71) / MI32(0x0052bbec);
    MI32(0x02219734) = q;
    MI32(0x02219730) = (int32_t)M8(0x0239bd71) - q * MI32(0x0052bbec);
}

/* 0x4873d0  Ghidra FUN_004873d0  reference: functions/0x4873d0.c */
uint32_t f4873d0(void) {
    /* signed byte 0x534e9b, counts up to 10 */
    if ((int32_t)(int8_t)M8(0x00534e9b) < 10) {
        M8(0x00534e9b) = (uint8_t)(M8(0x00534e9b) + 1);
    }
    return 0;
}

/* 0x487400  Ghidra FUN_00487400  reference: functions/0x487400.c */
uint32_t f487400(void) {
    M8(0x02378c75) = 8;
    M8(0x02378c76) = (uint8_t)((int32_t)(int8_t)M8(0x02378ca2) + 1);
    M8(0x02378c77) = 0;
    M8(0x00534e84) = 1;
    M8(0x00534e99) = 0;
    return 0;
}

/* 0x487440  Ghidra FUN_00487440  slot 0  reference: functions/0x487440.c */
uint32_t f487440(void) {
    slot_divmod(0);
    return 0;
}

/* 0x487490  Ghidra FUN_00487490  slot 0 (B: calls f498c30, other module)  reference: functions/0x487490.c */
uint32_t f487490(void) {
    slot_divmod(0);
    f498c30();
    M32(0x02219b08) = 1;
    return 1;
}

/* 0x4874f0  Ghidra FUN_004874f0  slot 1  reference: functions/0x4874f0.c */
uint32_t f4874f0(void) {
    slot_divmod(1);
    return 0;
}

/* 0x487540  Ghidra FUN_00487540  slot 1 (B: calls f498c30, other module)  reference: functions/0x487540.c */
uint32_t f487540(void) {
    slot_divmod(1);
    f498c30();
    M32(0x02219b08) = 1;
    return 1;
}

/* 0x4875a0  Ghidra FUN_004875a0  slot 2  reference: functions/0x4875a0.c */
uint32_t f4875a0(void) {
    slot_divmod(2);
    return 0;
}

/* 0x4875f0  Ghidra FUN_004875f0  slot 2 (B: calls f498c30, other module)  reference: functions/0x4875f0.c */
uint32_t f4875f0(void) {
    slot_divmod(2);
    f498c30();
    M32(0x02219b08) = 1;
    return 1;
}

/* 0x487650  Ghidra FUN_00487650  slot 3  reference: functions/0x487650.c */
uint32_t f487650(void) {
    slot_divmod(3);
    return 0;
}

/* 0x4876a0  Ghidra FUN_004876a0  slot 3 (B: calls f498c30, other module)  reference: functions/0x4876a0.c */
uint32_t f4876a0(void) {
    slot_divmod(3);
    f498c30();
    M32(0x02219b08) = 1;
    return 1;
}

/* 0x487700  Ghidra FUN_00487700  slot 4  reference: functions/0x487700.c */
uint32_t f487700(void) {
    slot_divmod(4);
    return 0;
}

/* 0x487750  Ghidra FUN_00487750  slot 4 (B: calls f498c30, other module)  reference: functions/0x487750.c */
uint32_t f487750(void) {
    slot_divmod(4);
    f498c30();
    M32(0x02219b08) = 1;
    return 1;
}

/* 0x4877b0  Ghidra FUN_004877b0  slot 5  reference: functions/0x4877b0.c */
uint32_t f4877b0(void) {
    slot_divmod(5);
    return 0;
}

/* 0x487800  Ghidra FUN_00487800  slot 5 (B: calls f498c30, other module)  reference: functions/0x487800.c */
uint32_t f487800(void) {
    slot_divmod(5);
    f498c30();
    M32(0x02219b08) = 1;
    return 1;
}

/* 0x487860  Ghidra FUN_00487860  slot 6  reference: functions/0x487860.c */
uint32_t f487860(void) {
    slot_divmod(6);
    return 0;
}

/* 0x4878b0  Ghidra FUN_004878b0  slot 6 (B: calls f498c30, other module)  reference: functions/0x4878b0.c */
uint32_t f4878b0(void) {
    slot_divmod(6);
    f498c30();
    M32(0x02219b08) = 1;
    return 1;
}

/* 0x487910  Ghidra FUN_00487910  slot 7  reference: functions/0x487910.c */
uint32_t f487910(void) {
    slot_divmod(7);
    return 0;
}

/* 0x487960  Ghidra FUN_00487960  slot 7 (B: calls f498c30, other module)  reference: functions/0x487960.c */
uint32_t f487960(void) {
    slot_divmod(7);
    f498c30();
    M32(0x02219b08) = 1;
    return 1;
}

/* 0x4879c0  Ghidra FUN_004879c0  slot 8  reference: functions/0x4879c0.c */
uint32_t f4879c0(void) {
    slot_divmod(8);
    return 0;
}

/* 0x487a10  Ghidra FUN_00487a10  slot 8 (B: calls f498c30, other module)  reference: functions/0x487a10.c */
uint32_t f487a10(void) {
    slot_divmod(8);
    f498c30();
    M32(0x02219b08) = 1;
    return 1;
}

/* 0x487a70  Ghidra FUN_00487a70  slot 9  reference: functions/0x487a70.c */
uint32_t f487a70(void) {
    slot_divmod(9);
    return 0;
}

/* 0x487ac0  Ghidra FUN_00487ac0  slot 9 (B: calls f498c30, other module)  reference: functions/0x487ac0.c */
uint32_t f487ac0(void) {
    slot_divmod(9);
    f498c30();
    M32(0x02219b08) = 1;
    return 1;
}

/* 0x487b20  Ghidra FUN_00487b20  slot 10  reference: functions/0x487b20.c */
uint32_t f487b20(void) {
    slot_divmod(10);
    return 0;
}

/* 0x487b70  Ghidra FUN_00487b70  slot 10 (B: calls f498c30, other module)  reference: functions/0x487b70.c */
uint32_t f487b70(void) {
    slot_divmod(10);
    f498c30();
    M32(0x02219b08) = 1;
    return 1;
}

/* 0x487bd0  Ghidra FUN_00487bd0  slot 11  reference: functions/0x487bd0.c */
uint32_t f487bd0(void) {
    slot_divmod(11);
    return 0;
}

/* 0x487c20  Ghidra FUN_00487c20  slot 11 (B: calls f498c30, other module)  reference: functions/0x487c20.c */
uint32_t f487c20(void) {
    slot_divmod(11);
    f498c30();
    M32(0x02219b08) = 1;
    return 1;
}

/* 0x487c80  Ghidra FUN_00487c80  slot 12  reference: functions/0x487c80.c */
uint32_t f487c80(void) {
    slot_divmod(12);
    return 0;
}

/* 0x487cd0  Ghidra FUN_00487cd0  slot 12 (B: calls f498c30, other module)  reference: functions/0x487cd0.c */
uint32_t f487cd0(void) {
    slot_divmod(12);
    f498c30();
    M32(0x02219b08) = 1;
    return 1;
}

/* 0x487d30  Ghidra FUN_00487d30  slot 13  reference: functions/0x487d30.c */
uint32_t f487d30(void) {
    slot_divmod(13);
    return 0;
}

/* 0x487d80  Ghidra FUN_00487d80  slot 13 (B: calls f498c30, other module)  reference: functions/0x487d80.c */
uint32_t f487d80(void) {
    slot_divmod(13);
    f498c30();
    M32(0x02219b08) = 1;
    return 1;
}

/* 0x487de0  Ghidra FUN_00487de0  slot 14  reference: functions/0x487de0.c */
uint32_t f487de0(void) {
    slot_divmod(14);
    return 0;
}

/* 0x487e30  Ghidra FUN_00487e30  slot 14 (B: calls f498c30, other module)  reference: functions/0x487e30.c */
uint32_t f487e30(void) {
    slot_divmod(14);
    f498c30();
    M32(0x02219b08) = 1;
    return 1;
}

/* 0x487e90  Ghidra FUN_00487e90  slot 15  reference: functions/0x487e90.c */
uint32_t f487e90(void) {
    slot_divmod(15);
    return 0;
}

/* 0x487ee0  Ghidra FUN_00487ee0  slot 15 (B: calls f498c30, other module)  reference: functions/0x487ee0.c */
uint32_t f487ee0(void) {
    slot_divmod(15);
    f498c30();
    M32(0x02219b08) = 1;
    return 1;
}

/* 0x487f40  Ghidra FUN_00487f40  slot 16  reference: functions/0x487f40.c */
uint32_t f487f40(void) {
    slot_divmod(16);
    return 0;
}

/* 0x487f90  Ghidra FUN_00487f90  slot 16 (B: calls f498c30, other module)  reference: functions/0x487f90.c */
uint32_t f487f90(void) {
    slot_divmod(16);
    f498c30();
    M32(0x02219b08) = 1;
    return 1;
}

/* 0x487ff0  Ghidra FUN_00487ff0  slot 17  reference: functions/0x487ff0.c */
uint32_t f487ff0(void) {
    slot_divmod(17);
    return 0;
}

/* 0x488040  Ghidra FUN_00488040  slot 17 (B: calls f498c30, other module)  reference: functions/0x488040.c */
uint32_t f488040(void) {
    slot_divmod(17);
    f498c30();
    M32(0x02219b08) = 1;
    return 1;
}

/* 0x4880a0  Ghidra FUN_004880a0  slot 18  reference: functions/0x4880a0.c */
uint32_t f4880a0(void) {
    slot_divmod(18);
    return 0;
}

/* 0x4880f0  Ghidra FUN_004880f0  slot 18 (B: calls f498c30, other module)  reference: functions/0x4880f0.c */
uint32_t f4880f0(void) {
    slot_divmod(18);
    f498c30();
    M32(0x02219b08) = 1;
    return 1;
}
