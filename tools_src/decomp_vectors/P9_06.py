"""Snapshot ranges and L2 vectors of module P9.06 (C reconstruction, see docs/decompile-c.md).

RANGES are the memory the module's functions may read or write (start, length). Suggested by
tools_src/decomp_refs.py, not checked yet: widen each one to the table size from the explanation.
Vectors are added by the module worker. Made-up inputs only; no game bytes in this file.
"""
RANGES = [
    (0x0519fd8, 0x14),
    (0x053c50c, 0x4),
    (0x218fd28, 0x4),
    (0x21e71ec, 0x4),
]
