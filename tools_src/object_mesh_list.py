# P2.4i: mesh list layer of the .6do and .7do object payloads in Main.cpr.
#
# Two container layouts, both read from the loader code in d3d_Dll.dll (REA, notes/P2.4i-object-mesh-list.md):
#   chunk format ("6do", FUN_0501d510 via FUN_0501dad0): u32 tag, u32 len, then len-4 payload bytes.
#     len counts itself, so the chunk is 4 + len bytes. The stream ends with the u32 tag 0x81111111.
#     The first chunk, tag 0x80000001, holds the 3-byte name "6do", a u32 version (0x10001), and 328 bytes.
#   record format ("7do", FUN_05006cf0 / FUN_05006d40 via FUN_0501db20): u32 header word, then records
#     (u32 id, u32 size, size bytes padded to 4), ended by the record (id 0xffffffff, size 0).
#     Record id 8 is the mesh body the renderer reads; id 9 is six floats (bounds).
#
# The tool walks every payload, checks that the walk ends exactly at the end of the payload,
# and counts the chunks, records and nodes. It does not decode vertex or face data.
#
# Usage (run with -I):
#   python3 -I tools_src/object_mesh_list.py [cpr_out_dir] [--json out.json]
#   python3 -I tools_src/object_mesh_list.py --selfcheck [cpr_out_dir]   (default extracted_out/cpr/Main)
import collections
import json
import os
import struct
import sys

DEFAULT_OUT = 'extracted_out/cpr/Main'
CHUNK_MAGIC = 0x80000001
CHUNK_END = 0x81111111
REC_END_ID = 0xffffffff


class Bad(Exception):
    pass


def walk_chunks(d):
    """Return [(tag, payload_off, payload_len)] up to the end tag; raise Bad if the walk does not end exactly."""
    out = []
    p = 0
    while True:
        if p + 4 > len(d):
            raise Bad('no end tag')
        tag = struct.unpack_from('<I', d, p)[0]
        if tag == CHUNK_END:
            if p + 4 != len(d):
                raise Bad('bytes after end tag: %d' % (len(d) - p - 4))
            return out
        if p + 8 > len(d):
            raise Bad('truncated chunk header')
        length = struct.unpack_from('<I', d, p + 4)[0]
        if length < 4 or p + 4 + length > len(d):
            raise Bad('chunk length %d at %d' % (length, p))
        out.append((tag, p + 8, length - 4))
        p += 4 + length


def walk_records(d):
    """Return (header_word, [(id, payload_off, size)]) up to the end record; raise Bad if not exact."""
    if len(d) < 12:
        raise Bad('short')
    header = struct.unpack_from('<I', d, 0)[0]
    out = []
    p = 4
    while True:
        if p + 8 > len(d):
            raise Bad('no end record')
        rid, size = struct.unpack_from('<II', d, p)
        if rid == REC_END_ID:
            if size != 0 or p + 8 != len(d):
                raise Bad('end record size %d, %d bytes after it' % (size, len(d) - p - 8))
            return header, out
        padded = (size + 3) & ~3
        if p + 8 + padded > len(d):
            raise Bad('record %d size %d overruns' % (rid, size))
        out.append((rid, p + 8, size))
        p += 8 + padded


def walk_nodes(buf, off, nodes):
    """Reader of tag 0x80000007 (FUN_0501cf20): 268-byte node, then child if +0x18 is set, then sibling if +0x10."""
    if off + 268 > len(buf):
        raise Bad('node overrun')
    nodes.append(struct.unpack_from('<I', buf, off + 8)[0])
    child = struct.unpack_from('<I', buf, off + 0x18)[0]
    sib = struct.unpack_from('<I', buf, off + 0x10)[0]
    o = off + 268
    if child:
        o = walk_nodes(buf, o, nodes)
    if sib:
        o = walk_nodes(buf, o, nodes)
    return o


def classify(d):
    """Return (kind, detail). kind is 'chunk', 'record' or 'other'."""
    if len(d) >= 4 and struct.unpack_from('<I', d, 0)[0] == CHUNK_MAGIC:
        try:
            chunks = walk_chunks(d)
            return 'chunk', chunks
        except Bad as e:
            return 'other', 'chunk walk: %s' % e
    try:
        return 'record', walk_records(d)
    except Bad as e:
        return 'other', 'record walk: %s' % e


def load(out_dir):
    with open(os.path.join(out_dir, 'manifest.json'), 'rb') as f:
        records = json.loads(f.read().decode('utf-8'))['records']
    items = []
    for rec in records:
        name = rec.get('name', '')
        ext = os.path.splitext(name)[1].lower()
        if ext not in ('.6do', '.7do') or not rec.get('file'):
            continue
        path = os.path.join(out_dir, rec['file'])
        if os.path.exists(path):
            with open(path, 'rb') as f:
                items.append((ext, name, f.read()))
    return items


def survey(items):
    res = {'.6do': collections.Counter(), '.7do': collections.Counter()}
    chunk_tags = collections.Counter()
    rec_ids = collections.Counter()
    nodes_total = 0
    node_check = collections.Counter()
    unresolved = []
    for ext, name, d in items:
        kind, detail = classify(d)
        res[ext][kind] += 1
        if kind == 'chunk':
            tags = [t for t, _, _ in detail]
            chunk_tags.update(hex(t) for t in tags)
            # the 0x80000007 node list must be a whole number of 268-byte nodes that the reader consumes exactly
            for t, off, ln in detail:
                if t == 0x80000007 and ln:
                    nodes = []
                    end = walk_nodes(d[off:off + ln], 0, nodes)
                    node_check[(end == ln, len(nodes) * 268 == ln)] += 1
                    nodes_total += len(nodes)
        elif kind == 'record':
            _, recs = detail
            rec_ids.update(r[0] for r in recs)
        else:
            unresolved.append((ext, name, detail))
    return {'counts': {k: dict(v) for k, v in res.items()}, 'chunk_tags': dict(chunk_tags),
            'record_ids': {str(k): v for k, v in rec_ids.most_common()}, 'nodes_total': nodes_total,
            'node_check': {str(k): v for k, v in node_check.items()},
            'unresolved': unresolved}


def selfcheck(out_dir):
    items = load(out_dir)
    s = survey(items)
    c6 = s['counts']['.6do']
    c7 = s['counts']['.7do']
    # every payload of the two families is classified: 132 .6do and 477 .7do entries
    assert sum(c6.values()) == 132, c6
    assert sum(c7.values()) == 477, c7
    assert c6 == {'chunk': 129, 'record': 2, 'other': 1}, c6
    assert c7 == {'record': 474, 'chunk': 2, 'other': 1}, c7
    # chunk-format payloads: 129 + 2 walk to the end tag, and each has the same 10 tags once
    for t in [0x80000001 + i for i in range(9)] + [0x8000000a]:
        assert s['chunk_tags'].get(hex(t)) == 131, (hex(t), s['chunk_tags'].get(hex(t)))
    assert s['nodes_total'] == 0 and s['node_check'] == {}, (s['nodes_total'], s['node_check'])   # 0x80000007 is empty everywhere
    # record-format payloads (474 .7do + 2 .6do): exactly one id-8 mesh body each, 476 in all
    assert s['record_ids'].get('8') == 476, s['record_ids']
    print(json.dumps({k: v for k, v in s.items() if k != 'unresolved'}, indent=1))
    print('unresolved:', [(e, n) for e, n, _ in s['unresolved']])
    print('selfcheck ok')


def main(argv):
    if '--selfcheck' in argv:
        rest = [a for a in argv if a != '--selfcheck']
        return selfcheck(rest[0] if rest else DEFAULT_OUT)
    out_dir = DEFAULT_OUT
    json_path = None
    args = list(argv)
    if '--json' in args:
        i = args.index('--json')
        json_path = args[i + 1]
        del args[i:i + 2]
    if args:
        out_dir = args[0]
    s = survey(load(out_dir))
    text = json.dumps({k: v for k, v in s.items() if k != 'unresolved'}, indent=1)
    print(text)
    if json_path:
        with open(json_path, 'w') as f:
            f.write(text)
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]) or 0)
