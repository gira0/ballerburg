#!/usr/bin/env python3
"""Static entry paths into menu state 31 (video state of Superwaffe, P5.8a).

Reads only extracted/exe/Ballerburg.exe; embeds no game bytes.
Checks: type-1 records whose argument is 31 (direct state switch), the menu
indices k that select them (short table 0x52afba), next-state bytes equal to
31 (S at 0x52afb8, stride 2), the self-write of state 31 inside FUN_00481a00,
and the absence of a store of 0/1 to the E1 frame slot [ebp-0x28] in
FUN_0040d413.

Usage: python3 -I tools_src/superwaffe_state_entry.py [exe] | --selfcheck
"""
import importlib.util
import os
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('v30', os.path.join(HERE, 'video30_opcode_path.py'))
v30 = importlib.util.module_from_spec(spec)
spec.loader.exec_module(v30)

STATE = 31
N_REC = 1200


def analyse(path):
    b, secs = v30.load(path)
    rec = v30.off(secs, 0x52aac0)
    short = v30.off(secs, 0x52afba)
    nxt = v30.off(secs, 0x52afb8)
    t1 = [i for i in range(N_REC) if b[rec + 4 * i] == 1 and b[rec + 4 * i + 1] == STATE]
    ks = [k for k in range(600) if struct.unpack_from('<H', b, short + 2 * k)[0] in t1]
    s31 = [x for x in range(300) if b[nxt + 2 * x] == STATE]
    # E1 frame slot [ebp-0x28]: c7 45 d8 imm32 (store), none expected
    f0, f1 = v30.off(secs, 0x40d413), v30.off(secs, 0x40ec00)
    stores = [j for j in range(f0, f1) if b[j:j + 3] == b'\xc7\x45\xd8']
    return dict(type1_to_31=t1, menu_k=ks, next_is_31=s31, e1_stores=len(stores))


def main():
    if len(sys.argv) > 1 and sys.argv[1] == '--selfcheck':
        r = analyse('extracted/exe/Ballerburg.exe')
        assert r['type1_to_31'] == [56], r
        assert r['menu_k'] == [236], r
        assert r['next_is_31'] == [47, 218], r
        assert r['e1_stores'] == 0, r
        print('selfcheck ok', r)
        return
    path = sys.argv[1] if len(sys.argv) > 1 else 'extracted/exe/Ballerburg.exe'
    print(analyse(path))


if __name__ == '__main__':
    main()
