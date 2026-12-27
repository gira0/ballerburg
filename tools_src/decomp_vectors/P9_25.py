"""Snapshot ranges and L2 vectors of module P9.25 (C reconstruction, see docs/decompile-c.md).

RANGES are the memory the module's functions may read or write (start, length). Suggested by
tools_src/decomp_refs.py, not checked yet: widen each one to the table size from the explanation.
Vectors are added by the module worker. Made-up inputs only; no game bytes in this file.
"""
RANGES = [
    (0x051a448, 0x6),
    (0x0536c54, 0xc),
    (0x0536cd4, 0xc),
    (0x0536dac, 0x20),
    (0x0536ea8, 0x4),
    (0x0ff0000, 0x4),
    (0x222b9cc, 0x4),
    (0x222ba48, 0x80),
    (0x2249e2c, 0x4),
    (0x2249ea8, 0x80),
    (0x23789ec, 0x4),
    (0x2378a6c, 0x48),
    (0x2378c54, 0x4),
    (0x2378fd8, 0x4),
    (0x237b7d8, 0x2c),
    (0x2384c60, 0x8),
    (0x2398518, 0x4),
    (0x2399868, 0x8),
]
