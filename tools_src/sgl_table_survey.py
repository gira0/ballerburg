# P2.4h: read the sgl_* function-name table that Ballerburg.exe fills with GetProcAddress.
#
# The table is 193 records of 68 bytes starting at VA 0x530184: a 64-byte NUL-terminated name at
# record+4 and the 4-byte slot address (the 'DAT_...' global that receives the function pointer)
# at record+0. The loader is FUN_004a18f0 (loop count 0xc1, stride 0x44); the DLL is loaded by
# FUN_004a18b0 with the name "d3d_dll.dll" (0x519040), called from FUN_0040d060.
# Nothing is printed beyond names and slot addresses; no game bytes are written to git.
#
# Usage (run with -I):
#   python3 -I tools_src/sgl_table_survey.py [exe_path] [--json out.json]
#   python3 -I tools_src/sgl_table_survey.py --selfcheck [exe_path]   (default extracted/exe/Ballerburg.exe)
import json
import struct
import sys

DEFAULT_EXE = 'extracted/exe/Ballerburg.exe'
IMAGE_BASE = 0x400000
TABLE_VA = 0x530184
RECORD = 0x44
COUNT = 0xc1  # 193, the loop count in FUN_004a18f0


def load_table(exe_path):
    with open(exe_path, 'rb') as f:
        data = f.read()
    recs = []
    for k in range(COUNT):
        name_va = TABLE_VA + RECORD * k
        off = name_va - IMAGE_BASE
        name = data[off:off + 64].split(b'\0')[0].decode('latin1')
        slot = struct.unpack('<I', data[off - 4:off])[0]
        recs.append({'index': k, 'name': name, 'slot': slot})
    return recs


def selfcheck(exe_path):
    recs = load_table(exe_path)
    assert len(recs) == 193, len(recs)
    slots = set(r['slot'] for r in recs)
    assert len(slots) == 193, len(slots)  # every record writes its own slot
    by_slot = {r['slot']: r for r in recs}
    # DAT_0222b3d0 is written by the loader and read by the wrapper FUN_004a2110 (index 103).
    assert by_slot[0x0222b3d0]['name'] == 'sgl_LoadObject', by_slot[0x0222b3d0]
    assert by_slot[0x0222b3d0]['index'] == 103
    # DAT_0222b560 is read by the wrapper FUN_004a1a00 (index 3).
    assert by_slot[0x0222b560]['name'] == 'sgl_LoadOdinMesh', by_slot[0x0222b560]
    assert by_slot[0x0222b560]['index'] == 3
    assert recs[0]['name'] == 'sgl_DrawOdinMesh' and recs[-1]['name'] == 'sgl_EndScene'
    assert all(r['name'].startswith('sgl_') for r in recs)
    print('selfcheck ok: %d records, %d distinct slots; sgl_LoadObject at 0x0222b3d0 (index 103), '
          'sgl_LoadOdinMesh at 0x0222b560 (index 3)' % (len(recs), len(slots)))


if __name__ == '__main__':
    argv = sys.argv[1:]
    if '--selfcheck' in argv:
        rest = [a for a in argv if a != '--selfcheck']
        selfcheck(rest[0] if rest else DEFAULT_EXE)
    else:
        json_out = None
        if '--json' in argv:
            i = argv.index('--json')
            json_out = argv[i + 1]
            argv = argv[:i] + argv[i + 2:]
        exe = argv[0] if argv else DEFAULT_EXE
        recs = load_table(exe)
        for r in recs:
            print('%3d %-32s slot 0x%08x' % (r['index'], r['name'], r['slot']))
        if json_out:
            with open(json_out, 'w') as f:
                json.dump([{'index': r['index'], 'name': r['name'], 'slot': '0x%08x' % r['slot']}
                           for r in recs], f, indent=1)
