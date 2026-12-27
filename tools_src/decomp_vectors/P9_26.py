"""Snapshot ranges and L2 vectors of module P9.26 (C reconstruction, see docs/decompile-c.md).

RANGES are the memory the module's functions may read or write (start, length). Suggested by
tools_src/decomp_refs.py, not checked yet: widen each one to the table size from the explanation.
Vectors are added by the module worker. Made-up inputs only; no game bytes in this file.
"""
RANGES = [
    (0x04f1a08, 0x4),
    (0x05372b8, 0x34),
    (0x237b870, 0x84),
    (0x237bcf0, 0x4),
    (0x237ccf0, 0x14),
    (0x237ce38, 0xa0),
    (0x237cfa0, 0x4),
    (0x237f004, 0x4),
    (0x23c3738, 0x4),
]
