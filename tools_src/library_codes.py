# P1.12: library rows named by short code in notes/ and docs/pr/*library-codes.tsv.
# A row that a notes file (or a TSV written by a task) gives the short code CRT, MFC or OLE is library
# code (MSVC runtime or MFC/OLE), not game code. This module reads those rows and returns the
# addresses, so mfc_split.py can treat them as library seeds and coverage_audit.py can stop counting
# them as game explanations.
#
# Recognised row shapes (each must be a whole row, with nothing else but the address, the optional
# FUN_ name and the code):
#   - 0x4b8422 CRT                       (bullet or bare line)
#   | 0x4b9560 | FUN_004b9560 | CRT |    (markdown table)
#   TSV with a header row that has an "address" and a "code" column (docs/pr/*library-codes.tsv)
# A row whose cell is a status (open, blocked, unexplained, ?) is not a library row or a role.
#
# Usage: python3 -I tools_src/library_codes.py [--selfcheck]
#   Prints the count per source. Output is not written anywhere: the source files are the record.
import glob
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
NOTES_DIR = os.path.join(ROOT, 'notes')
TSV_GLOB = os.path.join(ROOT, 'docs', 'pr', '*library-codes.tsv')
CODES = ('CRT', 'MFC', 'OLE')
ADDR = r'(?:0x)?([0-9a-fA-F]{6})'
FUN = r'(?:FUN_([0-9a-fA-F]{8}))'
ROW = re.compile(r'^[\s\-|*]*0x([0-9a-fA-F]{6})[\s|]+(?:' + FUN + r'[\s|]+)?(%s)[\s|.]*$' % '|'.join(CODES))
STATUS_CELLS = {'open', 'blocked', 'unexplained', '?'}


def is_status(line):
    """True when a table cell (or the whole line) is a status word: open, blocked, unexplained or ?.
    Prose that merely contains the word ("the file is open") is not a status row."""
    cells = [c.strip().strip('`*').lower() for c in line.split('|')]
    return any(c in STATUS_CELLS for c in cells) or line.strip().lower() in STATUS_CELLS


def from_notes():
    """{addr: (code, 'notes/<file>')} for every row of notes/ that names a library code."""
    found = {}
    for fname in sorted(os.listdir(NOTES_DIR)):
        if not fname.endswith('.md'):
            continue
        with open(os.path.join(NOTES_DIR, fname), encoding='utf-8') as fh:
            for line in fh:
                if is_status(line):
                    continue
                m = ROW.match(line.rstrip('\n'))
                if m:
                    found.setdefault('0x%x' % int(m.group(1), 16), (m.group(3), fname))
    return found


def from_tsv():
    """{addr: (code, file)} from TSV files whose header has an address and a code column."""
    found = {}
    for path in sorted(glob.glob(TSV_GLOB)):
        with open(path, encoding='utf-8') as fh:
            header = None
            for line in fh:
                cells = line.rstrip('\n').split('\t')
                if header is None:
                    if 'address' in cells and 'code' in cells:
                        header = cells
                    continue
                if len(cells) != len(header):
                    continue
                row = dict(zip(header, cells))
                a = row['address'].strip()
                code = row['code'].strip()
                if code in CODES and re.fullmatch(r'0x[0-9a-fA-F]{6}', a):
                    found.setdefault('0x%x' % int(a, 16), (code, os.path.basename(path)))
    return found


HEX6 = re.compile(r'(?<![0-9a-zA-Z])(?:0x)?(4[0-9a-fA-F]{5})(?![0-9a-zA-Z])')
FUN = re.compile(r'FUN_([0-9a-fA-F]{8})')
WORD = re.compile(r'[A-Za-z]{3,}')


def library_codes():
    """Merged {addr: (code, source)}. A notes row wins over a TSV row for the same address.
    An address that a notes role line describes as game code is left out (a conflict, listed by
    conflicts()), so a library row never overrides a role that another notes file gives."""
    merged = from_tsv()
    merged.update(from_notes())
    for a in conflicts():
        merged.pop(a, None)
    return merged


LEAD = re.compile(r'^[\s\-|*]*0x([0-9a-fA-F]{6})\b')
SELF_NOTES = 'P1.8-coverage-audit.md'  # its own lines list addresses as work to do, not as roles


def conflicts():
    """Addresses with a library-code row and a role line of their own (the line starts with the address)
    in another notes file. A role line that only cites the address in prose does not count."""
    lib = {**from_tsv(), **from_notes()}
    own = set()
    for fname, lines in role_lines_by_file().items():
        if fname == SELF_NOTES:
            continue
        for line in lines:
            m = LEAD.match(line)
            if m:
                own.add('0x%x' % int(m.group(1), 16))
    return sorted((a for a in lib if a in own), key=lambda a: int(a, 16))


def role_lines_by_file():
    """{notes file: [line, ...]} for the role lines (same rule as role_lines)."""
    out = {}
    for fname in sorted(os.listdir(NOTES_DIR)):
        if not fname.endswith('.md'):
            continue
        with open(os.path.join(NOTES_DIR, fname), encoding='utf-8') as fh:
            for line in fh:
                line = line.rstrip('\n')
                if is_status(line) or ROW.match(line):
                    continue
                addrs = {'0x%x' % int(m.group(1), 16) for m in HEX6.finditer(line)}
                addrs |= {'0x%x' % int(m.group(1), 16) for m in FUN.finditer(line)}
                if addrs and len(WORD.findall(HEX6.sub(' ', FUN.sub(' ', line)))) >= 3:
                    out.setdefault(fname, []).append(line)
    return out


def selfcheck():
    notes = from_notes()
    tsv = from_tsv()
    merged = library_codes()
    # Task notes keep adding rows, so exact totals would go stale with every PR: assert how the sets
    # combine, and as floors the counts of 2026-12-22 (they only grow).
    both = set(notes) & set(tsv)
    assert len(notes) >= 362 and len(tsv) >= 257, (len(notes), len(tsv))
    assert set(conflicts()) <= set(notes) | set(tsv)
    assert len(merged) == len(set(notes) | set(tsv)) - len(conflicts()), len(merged)
    assert not set(merged) & set(conflicts())
    # the two sources must agree on the code of every address they share
    for a in both:
        assert notes[a][0] == tsv[a][0], (a, notes[a], tsv[a])
    assert all(code in CODES for code, _ in merged.values())
    print('selfcheck ok: notes %d, tsv %d, conflicts %d, merged %d' % (len(notes), len(tsv), len(conflicts()), len(merged)))
    return 0


if __name__ == '__main__':
    if '--selfcheck' in sys.argv:
        sys.exit(selfcheck())
    m = library_codes()
    by = {}
    for code, src in m.values():
        by[code] = by.get(code, 0) + 1
    print('notes rows %d, tsv rows %d, merged %d' % (len(from_notes()), len(from_tsv()), len(m)))
    print(sorted(by.items()))
