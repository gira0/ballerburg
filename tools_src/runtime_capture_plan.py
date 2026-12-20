#!/usr/bin/env python3
"""Print the runtime capture plan for the P7.1 desktop session (no game bytes, no media needed).

Pure stdlib. Lists every breakpoint, watchpoint and record field that the blocked tasks
(P4.4f, P4.7c, P4.1f, P4.1j, P4.1s, P2.4o, P4.6h, P6.3j) need from one capture run, together
with the file-offset arithmetic used to map a virtual address (VA) to the EXE, and the
record-sheet header from docs/capture-protocol.md section 5.

Usage:
  python3 -I tools_src/runtime_capture_plan.py [--json] [--selfcheck]

--selfcheck asserts the numbers in notes/P7.1-runtime-capture-runbook.md and exits non-zero
on the first failure. It reads no file and embeds no game bytes.
"""
import json
import sys

IMAGE_BASE = 0x400000          # PE image base of Ballerburg.exe (notes/NOTES.md)
TEXT_VA = 0x401000             # .text section VA (file offset 0x1000, same delta)
TEXT_RAW = 0x1000

# Record-sheet header, copied from docs/capture-protocol.md section 5.
RECORD_HEADER = ("run_id,date,env,exe_sha256,resolution,scenario_id,rep,shot,player,ai_level,"
                 "plateau,angle_shown,powder_shown,weapon,key_inputs,outcome_text,damage_shown,"
                 "turn_after,file_B,file_I,file_R,notes").split(",")

# Each entry: id of the blocked task, kind, VA, what to log, the tool to use.
PLAN = [
    {"task": "P4.4f", "kind": "exec-bp", "va": 0x4063C0, "tool": "gdb (wine_capture)",
     "log": "hit count and timestamp per full match; dump 3 args and return address on hit",
     "done_when": "0 hits in one full match (writer never runs) or the callers are listed"},
    {"task": "P4.7c", "kind": "hook", "va": 0x4202D0, "tool": "gdb (wine_capture)",
     "log": "endpoint pair written by FUN_004202d0 with the scenario row (S02-S04) and CPU level",
     "done_when": "for one known AI position: cell, endpoints, shown angle and powder"},
    {"task": "P4.1f", "kind": "hw-watch", "va": 0x221EC80, "va_end": 0x221ED3C, "tool": "WinDbg ba r4",
     "log": "first read of each dword handle slot after a cannon is placed; the reader's address",
     "done_when": "the reader that loads a cannon record (P4.1j) is named"},
    {"task": "P4.1s", "kind": "hw-watch", "va": None, "tool": "WinDbg ba r4 on spawn+0x20",
     "log": "spawn record address and the value written to +0x20 at runtime",
     "done_when": "the writer of +0x20 is named (renderer pointer, runtime filled)"},
    {"task": "P2.4o", "kind": "hw-watch", "va": None, "tool": "WinDbg ba r4 on object+0x12c",
     "log": "object address, the code address of the first reader after loading a level",
     "done_when": "the block reader for 0x80000002 bytes is named"},
    {"task": "P4.6h", "kind": "screenshot", "va": 0x221EFC4, "tool": "screenshot + WinDbg",
     "log": "menu label of entry 0x42 shown on screen, and the read of the upgrade slot 0x221efc4",
     "done_when": "the label text of cost ids 14 and 23 is recorded (text only, no art)"},
    {"task": "P6.3j", "kind": "separate-run", "va": None, "tool": "Procmon or regshot in a throwaway VM",
     "log": "Start Menu shortcut paths and Run keys written by Setup.exe",
     "done_when": "shortcut and Run key names listed (not part of the P7 session)"},
]


def file_offset(va):
    """Map a VA in .text to its file offset (same delta as the section, see TEXT_RAW)."""
    if va < TEXT_VA:
        raise ValueError("not in .text: %#x" % va)
    return va - TEXT_VA + TEXT_RAW


def build():
    rows = []
    for e in PLAN:
        r = dict(e)
        if e["va"] is not None:
            r["va"] = "%#x" % e["va"]
            # File offsets only apply to code addresses; 0x221xxxx slots are runtime data.
            is_code = e["kind"] in ("exec-bp", "hook")
            r["file_offset"] = "%#x" % file_offset(e["va"]) if is_code else None
        if "va_end" in e:
            r["va_end"] = "%#x" % e["va_end"]
        rows.append(r)
    return {"image_base": "%#x" % IMAGE_BASE, "record_header": RECORD_HEADER, "breakpoints": rows}


def selfcheck():
    assert IMAGE_BASE == 0x400000
    assert file_offset(TEXT_VA) == TEXT_RAW == 0x1000
    assert file_offset(0x4063C0) == 0x63C0
    assert file_offset(0x4202D0) == 0x202D0
    assert len(RECORD_HEADER) == 22, len(RECORD_HEADER)
    assert RECORD_HEADER[0] == "run_id" and RECORD_HEADER[-1] == "notes"
    assert len(PLAN) == 7
    tasks = [e["task"] for e in PLAN]
    assert len(set(tasks)) == len(tasks)
    for e in PLAN:
        if e.get("va") is not None:
            assert e["va"] >= TEXT_VA
    assert (PLAN[2]["va_end"] - PLAN[2]["va"]) == 0xBC          # slot table 0x221ec80..0x221ed3c
    assert (0x221EFC4 - 0x221EF00) == 0xC4                       # slot 0x221efc4 inside table B
    print("runtime_capture_plan selfcheck: ok (%d entries)" % len(PLAN))


def main(argv):
    if "--selfcheck" in argv:
        selfcheck()
        return 0
    data = build()
    if "--json" in argv:
        print(json.dumps(data, indent=2))
    else:
        for r in data["breakpoints"]:
            print("%-6s %-12s va=%-10s off=%-10s %s" % (r["task"], r["kind"], r["va"],
                                                       r.get("file_offset") or "-", r["tool"]))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
