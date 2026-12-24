#!/usr/bin/env python3
"""Speech lines of the browser port against the calls in Ballerburg.exe (P8.4da, P8.4db).

Stdlib only; reads the user's own EXE and embeds no game bytes. Compares id, clip name, folder, number of variants and
priority of every line in port/src/speech.ts and port/src/speechCampaign.ts with the arguments of the calls of the speech
gate FUN_0042bc60, and the time of each mission hint with the tick compare in front of its call in FUN_0042a6a0.

Usage (from the repo root): python3 -I tools_src/speech_port_lines.py [exe] [--selfcheck]
"""
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from sound_index_writers import PE, resolve, speech_calls  # noqa: E402
from speech_conditions import hints  # noqa: E402

SRC = os.path.join(HERE, "..", "port", "src")
KIND = {"line": ("kugelschlepper", 1), "genie": ("genie", 2), "magier": ("magier", 2), "kampagne": ("kampagne", 3)}
LINE = re.compile(r"\b(line|genie|magier|kampagne)\((\d+), '(\w+)'(?:, (\d+))?\)")


def port_lines():
    out = {}
    for name in ("speech.ts", "speechCampaign.ts"):
        with open(os.path.join(SRC, name), encoding="utf-8") as f:
            for kind, ident, clip, variants in LINE.findall(f.read()):
                folder, prio = KIND[kind]
                out[int(ident)] = ("%s/%s" % (folder, clip), int(variants or 1), prio)
    return out


def exe_lines(pe):
    out = {}
    for ident, name, count, prio, va in (resolve(r) for r in speech_calls(pe)[1]):
        out.setdefault(ident, set()).add((name.replace("\\", "/").lower(), count, prio))
    return out


def port_times():
    """{(chapter, level, clip): seconds} of the mission hints; 0 without a time."""
    with open(os.path.join(SRC, "speechCampaign.ts"), encoding="utf-8") as f:
        text = f.read()
    text = text[text.index("const HINTS"):text.index("const GREETING_TICK")]
    text = text.replace("ALLY_IN_DANGER", "kampagne(53, 'K1072')").replace("m.idleMagician()", "m.after(360)")
    out = {}
    for ch, lv, body in re.findall(r"'(\d)/(\d)': \[(.*?)\],\n(?=  '|\};)", text, re.S):
        for rule in re.split(r"(?=\[kampagne)", body)[1:]:
            clip = LINE.search(rule)[3]
            m = re.search(r"m\.after\((\d+)\)", rule)
            out[int(ch), int(lv), clip] = int(m[1]) if m else 0
    return out


def exe_times(pe):
    out = {}
    for _va, name, _id, ch, lv, tick in hints(pe):
        if ch:
            out[ch, lv, re.search(r"K\d{4}", name)[0]] = (tick or 0) // 16
    return out


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    pe = PE(args[0] if args else os.path.join(HERE, "..", "extracted", "exe", "Ballerburg.exe"))
    port, exe = port_lines(), exe_lines(pe)
    bad = [(i, v, exe.get(i)) for i, v in sorted(port.items()) if exe.get(i) != {(v[0].lower(), v[1], v[2])}]
    left = sorted(next(iter(v))[0] for i, v in exe.items() if i not in port)
    pt, et = port_times(), exe_times(pe)
    print("port lines: %d, different from the EXE: %d; speech ids called in the EXE: %d" % (len(port), len(bad), len(exe)))
    for row in bad:
        print("  different:", row)
    print("mission hints: %d in the port, %d in the EXE, different: %s" % (
        len(pt), len(et), sorted(k for k in pt.keys() | et.keys() if pt.get(k) != et.get(k))))
    print("lines of the EXE that the port does not have (%d): %s" % (len(left), " ".join(left)))
    if "--selfcheck" in sys.argv:
        assert not bad and len(port) == 131
        assert pt == et and len(pt) == 46
        assert len(left) == 87
        # Of the campaign only the clips of the mission starts (K1010, K1020, ...) and K3041 are left.
        assert all(re.fullmatch(r"kampagne/k(\d\d\d0|3041)", n) for n in left if n.startswith("kampagne"))
        print("selfcheck OK")


if __name__ == "__main__":
    main()
