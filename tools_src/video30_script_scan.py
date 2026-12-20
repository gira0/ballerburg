# Search the script data for a caller of video index 30 (Superwaffe), P5.3d.
# Stdlib only. Reads extracted/Data/Main.cpr, extracted/AutoData.cpr and
# extracted/ascaron.scripting.dll (packed, strings only). Prints counts, never game bytes.
#
# Checks, each with a count:
#   - every Main.cpr directory record decodes (LZ kind 2 via cpr_lz_decode, raw kind 1)
#   - no payload carries a Lua 4 bytecode header (ESC "Lua")
#   - no 4-byte event record (x, 0x1f, 30, x), the EXE event-table layout
#   - no u32 word equal to 31 (opcode) anywhere; one u32 word equal to 30
#   - AutoData menu Lua has no video call (Video/Movie/Bink/Play lines)
#   - ascaron.scripting.dll has no Superwaffe/video/.bik string
#
# Usage:
#   python3 -I tools_src/video30_script_scan.py [--root <repo root>]
#   python3 -I tools_src/video30_script_scan.py --selfcheck
import collections
import os
import re
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import cpr_dir_map as M  # noqa: E402
import cpr_lz_decode as L  # noqa: E402

EXPECT = {'records': 113, 'bytes': 112680, 'kinds': {'2': 109, '1': 3, 'chain': 1}}


def payloads(root):
    d = open(os.path.join(root, 'extracted', 'Data', 'Main.cpr'), 'rb').read()
    recs, _ = M.walk(d)
    recs = M.classify_chains(d, M.classify(d, recs))
    out = []
    for r in recs:
        if r['kind'] == 2:
            data, _info = L.decode_entry(d, r['off'])
        else:
            data = d[r['off']:r['off'] + r['size']]
        out.append((r['name'], data, str(r['kind'])))
    return out


def scan(root):
    recs = payloads(root)
    res = {
        'records': len(recs),
        'bytes': sum(len(p) for _, p, _ in recs),
        'kinds': dict(collections.Counter(k for _, _, k in recs)),
    }
    res['lua_bytecode'] = sum(1 for _, p, _ in recs if b'\x1bLua' in p)
    ev = 0
    for _, p, _ in recs:
        for i in range(0, len(p) - 3, 4):
            if p[i + 1] == 0x1f and p[i + 2] == 30:
                ev += 1
    res['event_hits_1f_30'] = ev
    res['u32_31'] = sum(1 for _, p, _ in recs for i in range(0, len(p) - 3, 4)
                        if struct.unpack_from('<I', p, i)[0] == 31)
    res['u32_30'] = sum(1 for _, p, _ in recs for i in range(0, len(p) - 3, 4)
                        if struct.unpack_from('<I', p, i)[0] == 30)
    ad = open(os.path.join(root, 'extracted', 'AutoData.cpr'), 'rb').read()
    lua = ad[0x41FE0:0x41FE0 + 5363].decode('latin-1')
    res['menu_video_lines'] = sum(1 for l in lua.splitlines()
                                  if re.search(r'[Vv]ideo|[Mm]ovie|[Bb]ink', l))
    dll = open(os.path.join(root, 'extracted', 'ascaron.scripting.dll'), 'rb').read()
    res['dll_video_strings'] = len(re.findall(rb'(?i)superwaffe|\.bik|videos?\\', dll))
    return res


def selfcheck(root):
    r = scan(root)
    assert r['records'] == EXPECT['records'], r
    assert r['bytes'] == EXPECT['bytes'], r
    assert r['kinds'] == EXPECT['kinds'], r
    assert r['lua_bytecode'] == 0 and r['event_hits_1f_30'] == 0, r
    assert r['u32_31'] == 0 and r['u32_30'] == 1, r
    assert r['menu_video_lines'] == 0 and r['dll_video_strings'] == 0, r
    print('selfcheck ok', r)


def main(argv):
    root = argv[argv.index('--root') + 1] if '--root' in argv else os.path.dirname(HERE)
    if '--selfcheck' in argv:
        selfcheck(root)
        return 0
    print(scan(root))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
