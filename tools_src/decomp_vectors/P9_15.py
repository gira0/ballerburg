"""Snapshot ranges and L2 vectors of module P9.15 (C reconstruction, see docs/decompile-c.md).

RANGES are the memory the module's functions may read or write (start, length). Suggested by
tools_src/decomp_refs.py, not checked yet: widen each one to the table size from the explanation.
Vectors are added by the module worker. Made-up inputs only; no game bytes in this file.
"""
RANGES = [
    (0x052bbec, 0x4),
    (0x0534e84, 0x1b),
    (0x2219730, 0x8),
    (0x2219b08, 0x4),
    (0x2378c75, 0x31),
    (0x239bd71, 0x4),
]
