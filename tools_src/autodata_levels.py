# P2.7 + P2.5 (partial): AutoData bodies (Autorun XML, menu Lua) and the Kampagne level records
# in Main.cpr. Stdlib only, no REA. Prints counts and structure, never the game text.
#
# What it checks, and what it reports:
#   1. AutoData.cpr: the three raw bodies (BMP, XML, Lua) found by magic (cpr_extract.scan_raw_autodata).
#      XML is parsed with ElementTree: menu, language, and every On/Option id cross-checked.
#      Every handler named in the XML must be a `function NAME(` in the Lua body.
#   2. Main.cpr: the Data\Kampagne\Lv<c>_<n>_<k>.odn records (74 names, all LZ).
#      Every LZ entry is decoded with cpr_lz_decode.decode_entry; decoded length must equal A,
#      and at most 127 bits of the stream may be unused. Then the 324-byte payloads are
#      compared word by word (u32 columns constant vs varying).
#
# Usage:
#   python3 -I tools_src/autodata_levels.py [--root <repo root>]
#   python3 -I tools_src/autodata_levels.py --selfcheck
import collections
import os
import re
import struct
import sys
import xml.etree.ElementTree as ET

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import cpr_header_names as H  # noqa: E402
import cpr_lz_decode as L  # noqa: E402
from cpr_extract import scan_raw_autodata  # noqa: E402

ROOT = os.path.normpath(os.path.join(HERE, '..'))
AUTODATA = os.path.join(ROOT, 'extracted', 'AutoData.cpr')
MAIN = os.path.join(ROOT, 'extracted', 'Data', 'Main.cpr')
ODN_RE = re.compile(r'^Lv(\d+)_(\d+)_(\d+)\.odn$')
FUNC_RE = re.compile(rb'^\s*function\s+([A-Za-z_]\w*)\s*\(', re.MULTILINE)


def autodata_report(path):
    d = open(path, 'rb').read()
    bodies = {b['name']: b for b in scan_raw_autodata(d)}
    xml_body = bodies['xml_0x41ba0']['payload']
    lua_body = bodies['lua_0x41fe0']['payload']
    root = ET.fromstring(xml_body)
    assert root.tag == 'Autorun', root.tag
    menus = root.findall('./Menus/Menu')
    assert len(menus) == 1, len(menus)
    menu = menus[0]
    handlers = []
    for attr in ('onload', 'onsetoptions'):
        handlers.append(menu.get(attr).split('(')[0])
    on_actions = menu.findall('./Actions/On')
    for on in on_actions:
        handlers.append(on.get('do'))
        if on.get('alternative'):
            handlers.append(on.get('alternative'))
    langs = menu.findall('./Language')
    assert len(langs) == 1, len(langs)
    lang = langs[0]
    options = lang.findall('Option')
    option_ids = {o.get('id') for o in options if o.get('id')}
    on_ids = {o.get('id') for o in on_actions}
    assert on_ids <= option_ids, on_ids - option_ids
    defined = set(m.decode() for m in FUNC_RE.findall(lua_body))
    missing = sorted(set(h for h in handlers if h) - defined)
    return {
        'bmp_declared': bodies['bmp_0x1020']['declared'],
        'xml_bytes': len(xml_body),
        'lua_bytes': len(lua_body),
        'lua_lines': lua_body.count(b'\n') + 1,
        'lua_functions': len(defined),
        'menu_name': menu.get('name'),
        'menu_script': menu.get('script'),
        'menu_handlers': len(set(h for h in handlers if h)),
        'on_actions': len(on_actions),
        'language': lang.get('name'),
        'language_background': lang.get('background'),
        'options': len(options),
        'option_ids': len(option_ids),
        'handlers_missing_in_lua': missing,
        'lua_tail': lua_body.rstrip()[-3:],
    }


def campaign_records(main_path):
    d = open(main_path, 'rb').read()
    recs, _ = H.walk(d)  # the game's record order (P8.3ch); cpr_dir_map.walk is one name off
    odn = [r for r in recs if r['name'].endswith('.odn')]
    plateau = [r for r in recs if r['name'].startswith('Data\\Plateaus\\')]
    return d, odn, plateau


def odn_report(d, odn):
    names_ok = all(ODN_RE.match(r['name'].split('\\')[-1]) for r in odn)
    chapters = collections.Counter(int(ODN_RE.match(r['name'].split('\\')[-1]).group(1)) for r in odn)
    lz, raw = [], []
    sizes = collections.Counter()
    max_unused = 0
    for r in odn:
        if r['kind'] == 2:
            out, info = L.decode_entry(d, r['off'])
            assert info['A'] == len(out), (r['name'], info['A'], len(out))
            max_unused = max(max_unused, info['bits_total'] - info['bits_used'])
            sizes[len(out)] += 1
            lz.append(out)
        else:
            raw.append(d[r['off']:r['off'] + r['size']])
    p324 = [p for p in lz if len(p) == 324]
    const_cols, varying_cols = [], []
    for i in range(81):
        distinct = len(set(struct.unpack_from('<I', p, 4 * i)[0] for p in p324))
        (const_cols if distinct == 1 else varying_cols).append(i)
    return {
        'records': len(odn),
        'lz': len(lz),
        'raw': len(raw),
        'raw_hex': raw[0].hex() if raw else None,
        'names_match_pattern': names_ok,
        'chapters': len(chapters),
        'payload_sizes': dict(sorted(sizes.items())),
        'max_unused_bits': max_unused,
        'const_u32_cols_324': len(const_cols),
        'varying_u32_cols_324': len(varying_cols),
        'first_const_cols': const_cols[:8],
    }


def selfcheck():
    a = autodata_report(AUTODATA)
    print('AutoData: BMP %d B declared, XML %d B, Lua %d B (%d lines, %d functions)'
          % (a['bmp_declared'], a['xml_bytes'], a['lua_bytes'], a['lua_lines'], a['lua_functions']))
    print('  menu "%s" script=%s, %d On actions, %d handler names, language %s (%d Option, %d with id)'
          % (a['menu_name'], a['menu_script'], a['on_actions'], a['menu_handlers'],
             a['language'], a['options'], a['option_ids']))
    print('  handlers missing from the Lua body: %s' % (a['handlers_missing_in_lua'] or 'none'))
    assert a['bmp_declared'] == 265080 and a['xml_bytes'] == 1072 and a['lua_bytes'] == 5363
    assert a['menu_name'] == 'main' and a['menu_script'] == 'menu_main.lua'
    assert a['language'] == 'GERMAN' and a['language_background'] == 'Ballerburg.bmp'
    assert a['on_actions'] == 6 and a['lua_tail'] == b'end'
    assert a['handlers_missing_in_lua'] == [], a['handlers_missing_in_lua']

    d, odn, plateau = campaign_records(MAIN)
    o = odn_report(d, odn)
    print('Main.cpr Kampagne: %d .odn records (%d LZ, %d raw); chapters Lv0..Lv%d: %d'
          % (o['records'], o['lz'], o['raw'], max(int(ODN_RE.match(r['name'].split('\\')[-1]).group(1)) for r in odn), o['chapters']))
    print('  LZ payload sizes: %s; max unused stream bits: %d' % (o['payload_sizes'], o['max_unused_bits']))
    print('  raw record: %s; u32 columns of the 324-byte payloads: %d constant, %d varying'
          % (o['raw_hex'], o['const_u32_cols_324'], o['varying_u32_cols_324']))
    print('  Plateaus records reachable by the directory walk: %d' % len(plateau))
    assert o['records'] == 74 and o['lz'] == 74 and o['raw'] == 0
    assert o['names_match_pattern'] and o['chapters'] == 9
    assert o['raw_hex'] is None  # the FF FF FF FF stub is plateau.-1, not Lv7_1_2 (P8.3ch)
    assert o['payload_sizes'] == {292: 3, 324: 71}
    assert o['max_unused_bits'] < 128
    assert o['const_u32_cols_324'] == 27 and o['varying_u32_cols_324'] == 54
    assert len(plateau) == 6
    print('selfcheck: OK')
    return 0


def main(argv):
    if '--selfcheck' in argv:
        return selfcheck()
    a = autodata_report(AUTODATA)
    print(a)
    d, odn, _ = campaign_records(MAIN)
    print(odn_report(d, odn))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
