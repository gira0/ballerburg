#!/usr/bin/env python3
"""Find the sound and music call paths in Ballerburg.exe without a disassembler (P5.6).

What it reports (stdlib only, reads the PE headers, the import directory and the raw sections):
  1. mss32.dll call sites: every `call dword ptr [IAT slot]` (FF 15 imm32) whose slot is a
     mss32.dll import. Prints the count per import name and the total.
  2. Sound string inventory: NUL-terminated ASCII strings in the EXE that start with one of the
     sound prefixes (weaponfx\\, umweltfx\\, zauberfx\\, mousefx\\, Sound/, sound\\%s.wav).
  3. Code references to each of those strings: a `push imm32` (68h) or `mov r32, imm32` (B8+r)
     in an executable section whose immediate equals the string's VA. Reports the opcode address.
     This is a raw byte scan, not a decoder; REA xrefs confirm the same addresses (see the notes).

Usage:
  python3 -I tools_src/sound_trigger_scan.py extracted/exe/Ballerburg.exe
  python3 -I tools_src/sound_trigger_scan.py extracted/exe/Ballerburg.exe --selfcheck

Prints addresses, import names and counts only; it embeds no game bytes.
"""
import struct
import sys

PREFIXES = (b"weaponfx\\", b"umweltfx\\", b"zauberfx\\", b"mousefx\\", b"Sound/", b"sound\\%s.wav")


class PE:
    def __init__(self, path):
        d = self.d = open(path, "rb").read()
        if d[:2] != b"MZ":
            raise ValueError("not an MZ file")
        pe = struct.unpack_from("<I", d, 0x3C)[0]
        if d[pe:pe + 4] != b"PE\0\0":
            raise ValueError("not a PE file")
        nsec = struct.unpack_from("<H", d, pe + 6)[0]
        optsz = struct.unpack_from("<H", d, pe + 20)[0]
        self.base = struct.unpack_from("<I", d, pe + 24 + 28)[0]
        self.dd = pe + 24 + 96  # PE32 data directories
        self.secs = []  # (va, vsize, rawptr, rawsize, chars)
        so = pe + 24 + optsz
        for i in range(nsec):
            o = so + 40 * i
            vsize, va, rsize, rptr = struct.unpack_from("<IIII", d, o + 8)
            chars = struct.unpack_from("<I", d, o + 36)[0]
            self.secs.append((va, max(vsize, rsize), rptr, rsize, chars))

    def off(self, rva):
        for va, size, rptr, rsize, _c in self.secs:
            if va <= rva < va + size:
                o = rva - va
                if o >= rsize:
                    return None
                return rptr + o
        return None

    def cstr(self, rva):
        o = self.off(rva)
        if o is None:
            return b""
        e = self.d.index(b"\0", o)
        return self.d[o:e]

    def imports(self):
        """Map IAT slot VA (absolute) -> (dll, name) for the static import directory."""
        rva = struct.unpack_from("<I", self.d, self.dd + 8)[0]  # import table
        out = {}
        i = 0
        while True:
            o = self.off(rva + 20 * i)
            if o is None:
                break
            oft, _ts, _fc, nrva, ft = struct.unpack_from("<IIIII", self.d, o)
            if nrva == 0:
                break
            dll = self.cstr(nrva).decode("latin-1").lower()
            thunk = oft or ft
            j = 0
            while True:
                t = struct.unpack_from("<I", self.d, self.off(thunk + 4 * j))[0]
                if t == 0:
                    break
                slot = self.base + ft + 4 * j
                if t & 0x80000000:
                    name = "ord%d" % (t & 0xFFFF)
                else:
                    name = self.cstr(t + 2).decode("latin-1")
                out[slot] = (dll, name)
                j += 1
            i += 1
        return out

    def code_ranges(self):
        for va, size, rptr, rsize, chars in self.secs:
            if chars & 0x20000000:  # IMAGE_SCN_MEM_EXECUTE
                yield va, size, rptr, rsize


def scan(path):
    pe = PE(path)
    imps = pe.imports()
    mss = {slot: name for slot, (dll, name) in imps.items() if dll == "mss32.dll"}
    calls = {}
    total = 0
    for va, size, rptr, rsize in pe.code_ranges():
        blob = pe.d[rptr:rptr + min(size, rsize)]
        for i in range(len(blob) - 5):
            if blob[i] == 0xFF and blob[i + 1] == 0x15:
                slot = struct.unpack_from("<I", blob, i + 2)[0]
                if slot in mss:
                    calls[mss[slot]] = calls.get(mss[slot], 0) + 1
                    total += 1
    strings = {}
    # strings live in the data sections; scan every non-code section for the prefixes
    for va, size, rptr, rsize, chars in pe.secs:
        if chars & 0x20000000:
            continue
        blob = pe.d[rptr:rptr + rsize]
        for pref in PREFIXES:
            k = blob.find(pref)
            while k >= 0:
                e = blob.find(b"\0", k)
                if e < 0:
                    break
                s = blob[k:e]
                if len(s) < 200 and all(32 <= c < 127 or c >= 0x80 for c in s):
                    strings[pe.base + va + k - 0] = s
                k = blob.find(pref, k + 1)
    refs = {}
    targets = {}
    for va, s in strings.items():
        targets[va] = s
    code = []
    for va, size, rptr, rsize in pe.code_ranges():
        blob = pe.d[rptr:rptr + min(size, rsize)]
        code.append((pe.base + va, blob))
    for cva, blob in code:
        for i in range(1, len(blob) - 3):
            v = struct.unpack_from("<I", blob, i)[0]
            if v in targets and (blob[i - 1] == 0x68 or 0xB8 <= blob[i - 1] <= 0xBF):
                # opcode address: push imm32 (68h) or mov r32, imm32 (B8+r)
                refs.setdefault(v, []).append(cva + i - 1)
    return {"mss_calls": calls, "mss_total": total, "strings": targets, "refs": refs,
            "mss_imports": len(mss)}


DEFAULT_EXE = "extracted/exe/Ballerburg.exe"


def main(argv):
    if argv and argv[0] in ("-h", "--help"):
        print(__doc__)
        return 0
    path = argv[0] if argv and not argv[0].startswith("--") else DEFAULT_EXE
    res = scan(path)
    if "--selfcheck" in argv:
        ok = True
        def check(name, got, want):
            nonlocal ok
            good = got == want
            ok &= good
            print("%s %s: got %s want %s" % ("ok " if good else "FAIL", name, got, want))
        check("mss32 call sites total", res["mss_total"], 281)
        check("mss32 imports in the import table", res["mss_imports"], 57)
        check("mss32 imports called", len(res["mss_calls"]), 47)
        strs = res["strings"]
        weap = [v for v in strs.values() if v.startswith(b"weaponfx\\")]
        check("weaponfx keys", len(weap), 44)
        check("Sound/ paths", len([v for v in strs.values() if v.startswith(b"Sound/")]), 13)
        ref_of = lambda txt: [a for a, s in strs.items() if s == txt]
        def refs_for(txt):
            out = []
            for a in ref_of(txt):
                out += res["refs"].get(a, [])
            return sorted(out)
        check("refs to sound\\%s.wav", [hex(x) for x in refs_for(b"sound\\%s.wav")], ["0x4a8974"])
        check("refs to Sound/Menue.mp3", [hex(x) for x in refs_for(b"Sound/Menue.mp3")], ["0x4a8014", "0x4a816a"])
        check("refs to Sound/Speech/%s.mp3", [hex(x) for x in refs_for(b"Sound/Speech/%s.mp3")], ["0x4658ff"])
        check("refs to Sound/Speech/%s%.1d.mp3", [hex(x) for x in refs_for(b"Sound/Speech/%s%.1d.mp3")], ["0x465983"])
        print("selfcheck", "PASS" if ok else "FAIL")
        return 0 if ok else 1
    for name, n in sorted(res["mss_calls"].items(), key=lambda kv: -kv[1]):
        print("%4d %s" % (n, name))
    print("total mss32 call sites:", res["mss_total"])
    print("sound strings:", len(res["strings"]))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
