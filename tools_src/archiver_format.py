# P2.11b: the ASCARON_ARCHIVE V0.9 container as Archiver.dll opens and reads it.
#
# The open rules below are taken from the unpacked Archiver.dll (UPX removed in scratch,
# image base 0x10000000, see notes/P2.11b-archive-format.md):
#   open     FUN_10003d30 (cpr_OpenArchive path, reached from arc_ArchiveOpen 0x10002860):
#            - file length <= 5 or the first 4 bytes are not "BAUM": go on
#            - "BAUM" at offset 0 selects another reader (vtable slot +8), not used by Main.cpr
#            - length < 0x20 : reject
#            - FUN_10003300 (IsArchiveHeader): strncmp(buf, "ASCARON_ARCHIVE V0.9", 0x20) == 0
#            - then a table of 16-byte units starts at 0x20; each unit must fit in the file
#   payload  FUN_10006d30 / FUN_100030a0 read entries through the stream chain; the codec is
#            the LZ method of cpr_lz_decode.py (P2.2b). Entries are located and decoded by
#            cpr_extract.py (P2.3); this tool re-checks them against the DLL's own rules.
#   names    the 113 header-table records from 0x3C (cpr_lz_decode.read_directory) and the
#            name pages (cpr_locate.name_pages, cpr_extract.parse_name_page).
#
# What this tool asserts on the local media (run with -I; output is not written unless --out):
#   - magic and header rules as the DLL checks them, for Main.cpr and AutoData.cpr
#   - 113 header-table records (count word 0x28 = 0x71)
#   - every located entry decodes to exactly its declared length (no overlaps)
#   - entry counts by kind and total declared bytes equal the numbers in notes/P2.3-extractor.md
#
# Usage (run with -I; keep game media out of git):
#   python3 -I tools_src/archiver_format.py extracted/Data/Main.cpr
#   python3 -I tools_src/archiver_format.py --selfcheck [Main.cpr [AutoData.cpr]]
import os, struct, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)  # cpr_extract, cpr_locate, cpr_lz_decode live next to this file

import cpr_extract  # noqa: E402
import cpr_lz_decode  # noqa: E402

MAGIC = b'ASCARON_ARCHIVE V0.9'
HEADER_LEN = 0x20          # IsArchiveHeader compares this many bytes (strncmp, stops at NUL)
ALT_TAG = b'BAUM'          # second header the DLL accepts (not in Main.cpr or AutoData.cpr)
DEFAULT_ROOT = os.path.join(HERE, '..', 'extracted')

# Expected numbers (notes/P2.3-extractor.md, P2.2f, P2.2h): asserted, not guessed.
EXPECT_HEADER_RECORDS = 113
EXPECT_KINDS = {'lz': 1054, 'chain': 897, 'jpeg': 231, 'wav': 13}
EXPECT_DECLARED_BYTES = 202800782


def strncmp(a, b, n):
    """C strncmp as used by Archiver.dll (FUN_10009540): equal until a mismatch or a NUL."""
    for i in range(n):
        x = a[i] if i < len(a) else 0
        y = b[i] if i < len(b) else 0
        if x != y:
            return False
        if x == 0:
            return True
    return True


def is_archive_header(data):
    """FUN_10003300: the first 0x20 bytes compared with the magic."""
    return strncmp(data[:HEADER_LEN], MAGIC + b'\0', HEADER_LEN)


def open_rules(data):
    """FUN_10003d30 decision, in the DLL's order. Returns (ok, reader)."""
    if len(data) > 5 and strncmp(data[:4], ALT_TAG, 4):
        return True, 'BAUM'
    if len(data) < HEADER_LEN:
        return False, None
    if not is_archive_header(data):
        return False, None
    # the 16-byte units from 0x20 must lie inside the file (checked for the first unit only here,
    # the full unit layout is open, see the notes)
    if len(data) < HEADER_LEN + 16:
        return False, None
    return True, 'ASCARON'


def check_archive(path):
    data = open(path, 'rb').read()
    ok, reader = open_rules(data)
    assert ok and reader == 'ASCARON', (path, ok, reader)
    recs = cpr_lz_decode.read_directory(data)
    entries, stats = cpr_extract.decode_entries(data)
    errors = cpr_extract.check(entries, [])
    assert not errors, errors[:5]
    kinds = {}
    declared = 0
    decoded = 0
    for e in entries:
        kinds[e['kind']] = kinds.get(e['kind'], 0) + 1
        declared += e['declared']
        decoded += len(e['payload'])
    assert decoded == declared, (decoded, declared)
    return {'path': path, 'bytes': len(data), 'header_records': len(recs),
            'entries': len(entries), 'kinds': kinds, 'declared_bytes': declared,
            'decoded_bytes': decoded}


def selfcheck(main_path, auto_path):
    m = check_archive(main_path)
    assert m['header_records'] == EXPECT_HEADER_RECORDS, m['header_records']
    assert m['kinds'] == EXPECT_KINDS, m['kinds']
    assert m['entries'] == sum(EXPECT_KINDS.values()), m['entries']
    assert m['declared_bytes'] == EXPECT_DECLARED_BYTES, m['declared_bytes']
    assert m['decoded_bytes'] == m['declared_bytes']
    a = check_archive(auto_path)
    assert a['header_records'] == 3, a['header_records']
    print('archiver_format selfcheck OK')
    print(f"Main.cpr: {m['header_records']} header records, {m['entries']} entries "
          f"{m['kinds']}, {m['declared_bytes']} bytes decoded = declared")
    print(f"AutoData.cpr: {a['header_records']} header records, {a['entries']} entries, "
          f"{a['declared_bytes']} bytes")
    return 0


def main(argv):
    if argv and argv[0] == '--selfcheck':
        rest = argv[1:]
        main_p = rest[0] if rest else os.path.join(DEFAULT_ROOT, 'Data', 'Main.cpr')
        auto_p = rest[1] if len(rest) > 1 else os.path.join(DEFAULT_ROOT, 'AutoData.cpr')
        return selfcheck(main_p, auto_p)
    if not argv or argv[0].startswith('-'):
        print(__doc__)
        return 2
    res = check_archive(argv[0])
    print(res)
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
