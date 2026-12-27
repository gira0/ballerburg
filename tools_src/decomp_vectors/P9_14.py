"""Snapshot ranges and L2 vectors of module P9.14 (C reconstruction, see docs/decompile-c.md).

RANGES are the memory the module's functions may read or write (start, length). Suggested by
tools_src/decomp_refs.py, not checked yet: widen each one to the table size from the explanation.
Vectors are added by the module worker. Made-up inputs only; no game bytes in this file.
"""
RANGES = [
    (0x052bbb8, 0x4),
    (0x0534e9a, 0x5),
    (0x053516c, 0x4),
    (0x2191e88, 0x10),
    (0x2191ee0, 0x4),
    (0x2192110, 0x4),
    (0x2378c6c, 0x3a),
    (0x2378fca, 0x4),
    (0x237f420, 0xc),
    (0x237f48c, 0x6a),
    (0x237ff00, 0x22),
    (0x2380104, 0x4),
    (0x2380404, 0x4),
    (0x2380a1c, 0x9),
    (0x239992c, 0x4),
    (0x2399978, 0x4),
    (0x239b377, 0x6),
    (0x239bd74, 0x4),
    (0x23a3816, 0x2e),
]
