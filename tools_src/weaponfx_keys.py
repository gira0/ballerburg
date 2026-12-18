# P5.3c: map the weaponfx sound keys in Ballerburg.exe to their Sound\WeaponFX\*.wav records in Main.cpr.
#
# 1. Keys: every "weaponfx\<name>" string in the EXE (file offset = VA - 0x400000).
# 2. Records: every "Sound\WeaponFX\<file>\0" name in Main.cpr, followed by its 12-byte record tail
#    (u32 off, u32 size, u32 kind), the layout of P2.2f. Found by a raw scan, because the directory
#    walk of tools_src/cpr_dir_map.py does not reach the name page at 0x8489xxx..0x848axxx.
# 3. Entries: each record's off must be the start of a located entry (extracted_out/cpr/Main/manifest.json,
#    from tools_src/cpr_extract.py). A record with off 0 and size 0 is an empty slot.
# Key -> file: the key's part after "weaponfx\" is matched case-insensitively to the file stem.
# The runtime loader is not traced; "%s.wav" is at VA 0x53401a.
#
# Output holds names and offsets only, no game bytes. extracted_out/ is gitignored.
# Usage:
#   python3 -I tools_src/weaponfx_keys.py extracted/exe/Ballerburg.exe extracted/Data/Main.cpr \
#       --manifest extracted_out/cpr/Main/manifest.json [--csv extracted_out/weaponfx_keys.csv]
#   python3 -I tools_src/weaponfx_keys.py --selfcheck extracted/exe/Ballerburg.exe extracted/Data/Main.cpr \
#       --manifest extracted_out/cpr/Main/manifest.json
import argparse
import csv
import json
import re
import struct
import sys

BASE = 0x400000
KEY_RE = re.compile(rb'weaponfx\\[\x20-\x7e]*')
REC_RE = re.compile(rb'Sound\\WeaponFX\\([^\x00]*)\x00')


def exe_keys(exe):
    seen, keys = set(), []
    for m in KEY_RE.finditer(exe):
        va = m.start() + BASE
        name = m.group().decode('latin1').split('\\', 1)[1]
        if name.lower() not in seen:
            seen.add(name.lower())
            keys.append((va, name))
    return keys


def cpr_records(cpr):
    recs = {}
    for m in REC_RE.finditer(cpr):
        name = m.group(1).decode('latin1')
        p = m.end()
        if p + 12 > len(cpr):
            continue
        off, size, kind = struct.unpack('<III', cpr[p:p + 12])
        stem = name.rsplit('.', 1)[0].lower()
        recs.setdefault(stem, (name, m.start(), off, size, kind))
    return recs


def run(exe_path, cpr_path, manifest_path):
    exe = open(exe_path, 'rb').read()
    cpr = open(cpr_path, 'rb').read()
    man = json.load(open(manifest_path))
    entry_offs = {int(e['off'], 16): e for e in man['entries']}
    keys = exe_keys(exe)
    recs = cpr_records(cpr)
    rows = []
    for va, key in keys:
        stem = key.lower()
        if stem not in recs:
            rows.append(dict(key=key, va=va, file='', cpr_off='', size=0, kind='', status='no record'))
            continue
        name, _, off, size, kind = recs[stem]
        if size == 0 and off == 0:
            status = 'empty'
        elif off in entry_offs:
            status = 'entry'
        else:
            status = 'off not an entry'
        rows.append(dict(key=key, va=va, file=name, cpr_off=off, size=size, kind=kind, status=status,
                         entry_kind=entry_offs.get(off, {}).get('kind', '')))
    return keys, recs, rows


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('exe', nargs='?', default='extracted/exe/Ballerburg.exe')
    ap.add_argument('cpr', nargs='?', default='extracted/Data/Main.cpr')
    ap.add_argument('--manifest', default='extracted_out/cpr/Main/manifest.json')
    ap.add_argument('--csv')
    ap.add_argument('--selfcheck', action='store_true')
    a = ap.parse_args()
    keys, recs, rows = run(a.exe, a.cpr, a.manifest)
    if a.csv:
        with open(a.csv, 'w', newline='') as f:
            w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
            w.writeheader()
            w.writerows(rows)
    by = {}
    for r in rows:
        by[r['status']] = by.get(r['status'], 0) + 1
    print('keys in EXE:', len(keys), 'first VA', hex(keys[0][0]), 'last VA', hex(keys[-1][0]))
    print('status counts:', by)
    for r in rows:
        if r['status'] != 'entry':
            print(' ', hex(r['va']), r['key'], r['status'], r['file'])
    if a.selfcheck:
        assert len(keys) == 44, len(keys)
        assert keys[0][0] == 0x534388 and keys[-1][0] == 0x534a54, (hex(keys[0][0]), hex(keys[-1][0]))
        assert by.get('entry', 0) == 43, by
        assert by.get('empty', 0) == 1 and by.get('no record', 0) == 0 and by.get('off not an entry', 0) == 0, by
        assert sum(1 for r in rows if r['status'] == 'entry' and r['size'] == 0) == 0
        print('selfcheck ok: 44 keys, 43 entries, 1 empty (katapult_horizontal), 0 missing')
    return 0


if __name__ == '__main__':
    sys.exit(main())
