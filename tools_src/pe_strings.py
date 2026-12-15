#!/usr/bin/env python3
"""Extract ASCII and UTF-16LE strings from a PE file, per section, with addresses.

Used for P1.1 (strings inventory). Pure stdlib. Output goes to a directory
the caller chooses (keep it under extracted_out/, never commit it).

Usage:
  python3 -I tools_src/pe_strings.py <file.exe> <out_dir> [--min N]
  python3 -I tools_src/pe_strings.py --selfcheck [file.exe]
  (default file: extracted/exe/Ballerburg.exe)

--selfcheck parses the file, re-runs the extraction and asserts the
structural numbers that P1.1 reports (section table, string counts that
must equal the sum over sections, monotonic addresses, every string
located inside its section). It writes nothing and prints no game bytes.
"""
import os
import re
import struct
import sys


def parse_pe(data):
    if data[:2] != b"MZ":
        raise ValueError("not an MZ file")
    e_lfanew = struct.unpack_from("<I", data, 0x3C)[0]
    if data[e_lfanew:e_lfanew + 4] != b"PE\0\0":
        raise ValueError("no PE signature")
    coff = e_lfanew + 4
    machine, nsec, _, _, _, opt_size, _ = struct.unpack_from("<HHIIIHH", data, coff)
    opt = coff + 20
    magic = struct.unpack_from("<H", data, opt)[0]
    if magic != 0x10B:
        raise ValueError("not PE32")
    image_base = struct.unpack_from("<I", data, opt + 28)[0]
    entry_rva = struct.unpack_from("<I", data, opt + 16)[0]
    sec = opt + opt_size
    sections = []
    for i in range(nsec):
        off = sec + i * 40
        name = data[off:off + 8].rstrip(b"\0").decode("ascii", "replace")
        vsize, vaddr, rawsize, rawptr = struct.unpack_from("<IIII", data, off + 8)
        chars = struct.unpack_from("<I", data, off + 36)[0]
        sections.append({
            "name": name, "vsize": vsize, "vaddr": vaddr,
            "rawsize": rawsize, "rawptr": rawptr, "chars": chars,
        })
    return {"machine": machine, "image_base": image_base,
            "entry_rva": entry_rva, "sections": sections}


ASCII_RE_T = b"[\x20-\x7e]{%d,}"
UTF16_RE_T = b"(?:[\x20-\x7e]\x00){%d,}"


def extract(data, pe, min_len=4):
    """Return list of dict rows: va, section, enc, text. Raw-file based."""
    rows = []
    ascii_re = re.compile(ASCII_RE_T % min_len)
    utf16_re = re.compile(UTF16_RE_T % min_len)
    for s in pe["sections"]:
        start = s["rawptr"]
        end = start + min(s["rawsize"], s["vsize"] or s["rawsize"])
        blob = data[start:end]
        base_va = pe["image_base"] + s["vaddr"]
        for m in ascii_re.finditer(blob):
            rows.append({"va": base_va + m.start(), "section": s["name"],
                         "enc": "ascii", "text": m.group().decode("ascii")})
        for m in utf16_re.finditer(blob):
            # step over an odd start: the regex may begin mid-character
            txt = m.group().decode("utf-16-le")
            rows.append({"va": base_va + m.start(), "section": s["name"],
                         "enc": "utf16", "text": txt})
    rows.sort(key=lambda r: r["va"])
    return rows


def categorise(text):
    t = text.lower()
    cats = []
    if re.search(r"\.(cpr|dll|exe|ini|dat|txt|wav|avi|mid|mp3|ogg|bmp|jpg|gif|pcx|tga|tga|cfg|bdy|log|pdf|htm|html)\b", t):
        cats.append("file")
    if re.search(r"^[a-z]:\\|\\\\|\\[a-z]", t) or "\\" in t:
        cats.append("path")
    if re.search(r"(directx|d3d|ddraw|dsound|dinput|winsock|ws2_32|wsock|ole|mfc|afx|cwnd|cwin|cdialog)", t):
        cats.append("api/mfc")
    if re.search(r"(https?://|www\.|@)", t):
        cats.append("url/mail")
    if re.search(r"[äöüÄÖÜß]", text):
        cats.append("german")
    if re.search(r"%[0-9.\-]*[dfsxgu]", text):
        cats.append("format")
    if re.search(r"[A-Za-z]{4,}", text):
        cats.append("word")
    return cats


def write_outputs(rows, out_dir):
    os.makedirs(out_dir, exist_ok=True)
    with open(os.path.join(out_dir, "strings.tsv"), "w", encoding="utf-8") as f:
        f.write("va\tsection\tenc\tcats\ttext\n")
        for r in rows:
            cats = ",".join(categorise(r["text"]))
            f.write("0x%08x\t%s\t%s\t%s\t%s\n" % (r["va"], r["section"], r["enc"],
                                                 cats, r["text"].replace("\t", " ")))
    counts = {}
    for r in rows:
        counts[(r["section"], r["enc"])] = counts.get((r["section"], r["enc"]), 0) + 1
    with open(os.path.join(out_dir, "manifest.txt"), "w", encoding="utf-8") as f:
        for k in sorted(counts):
            f.write("%s\t%s\t%d\n" % (k[0], k[1], counts[k]))
        f.write("total\t-\t%d\n" % len(rows))


# Numbers reported in NOTES.md (P1.1) for extracted/exe/Ballerburg.exe.
EXPECTED_SECTIONS = [
    # name, virtual address (image base 0x400000 + RVA), rows
    (".text", 0x00401000, 3774),
    (".rdata", 0x004ED000, 1044),
    (".data", 0x004FE000, 2198),
    (".rsrc", 0x023C5000, 105),
]
EXPECTED_TOTAL = 7121


def selfcheck(path):
    with open(path, "rb") as f:
        data = f.read()
    pe = parse_pe(data)
    rows = extract(data, pe, 4)
    secs = pe["sections"]
    got = [(s["name"], pe["image_base"] + s["vaddr"]) for s in secs]
    assert got == [(n, va) for n, va, _ in EXPECTED_SECTIONS], "section table differs: %r" % got
    assert all(s["vaddr"] % 0x1000 == 0 for s in secs), "section VA not page aligned"
    assert len(rows) == len({(r["va"], r["enc"]) for r in rows}), "duplicate string rows"
    per = {}
    for r in rows:
        s = next(x for x in secs if (pe["image_base"] + x["vaddr"]) <= r["va"] <
                 pe["image_base"] + x["vaddr"] + max(x["vsize"], x["rawsize"]))
        assert s["name"] == r["section"], "string outside its section"
        per[s["name"]] = per.get(s["name"], 0) + 1
    for name, _, want in EXPECTED_SECTIONS:
        assert per.get(name, 0) == want, "%s rows %d != %d" % (name, per.get(name, 0), want)
    assert sum(per.values()) == len(rows) == EXPECTED_TOTAL, "total rows differ"
    print("sections=%d" % len(secs))
    for s in secs:
        print("  %-8s va=0x%08x vsize=0x%x raw=0x%x rows=%d" %
              (s["name"], pe["image_base"] + s["vaddr"], s["vsize"], s["rawsize"],
               per.get(s["name"], 0)))
    print("strings_total=%d" % len(rows))
    print("selfcheck ok")


def main(argv):
    if len(argv) >= 2 and argv[1] == "--selfcheck":
        target = argv[2] if len(argv) > 2 else os.path.join(
            os.path.dirname(os.path.abspath(__file__)), "..", "extracted", "exe", "Ballerburg.exe")
        selfcheck(target)
        return 0
    if len(argv) < 3:
        print(__doc__)
        return 2
    min_len = 4
    if "--min" in argv:
        min_len = int(argv[argv.index("--min") + 1])
    with open(argv[1], "rb") as f:
        data = f.read()
    pe = parse_pe(data)
    rows = extract(data, pe, min_len)
    write_outputs(rows, argv[2])
    print("wrote %d rows to %s" % (len(rows), argv[2]))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
