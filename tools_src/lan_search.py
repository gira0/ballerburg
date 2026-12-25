#!/usr/bin/env python3
"""P6.6a: count the LAN search datagrams in a pcap written by wine_capture/lan_search.sh.

  python3 -I tools_src/lan_search.py ~/ballerburg-captures/runs/<run>/udp.pcap
  python3 -I tools_src/lan_search.py --selfcheck     (made-up pcap; reads no game bytes)

A search starts with a request (byte 3 = 03) that carries no known host: dword at +16 is 0xffffffff.
"""
import struct
import sys


def datagrams(data):
    """(source ip, destination ip, payload) of every IPv4 UDP frame in a little-endian Ethernet pcap"""
    if data[:4] != b"\xd4\xc3\xb2\xa1":
        raise ValueError("not a little-endian microsecond pcap")
    o = 24
    while o + 16 <= len(data):
        n = struct.unpack_from("<I", data, o + 8)[0]
        frame, o = data[o + 16:o + 16 + n], o + 16 + n
        ip = frame[14:]
        if frame[12:14] != b"\x08\x00" or ip[9] != 17:
            continue
        h = (ip[0] & 15) * 4
        length = struct.unpack_from(">H", ip, h + 4)[0]
        yield ".".join(map(str, ip[12:16])), ".".join(map(str, ip[16:20])), ip[h + 8:h + length]


def searches(data):
    """one row per search: requests sent, replies seen, request/reply lengths, tags (byte 3)"""
    out = []
    for _, _, p in datagrams(data):
        if p[3] == 3 and p[16:20] == b"\xff" * 4:
            out.append({"requests": 0, "replies": 0, "lengths": set(), "tags": set()})
        if not out:
            raise ValueError("datagram before the first search")
        out[-1]["requests" if p[3] == 3 else "replies"] += 1
        out[-1]["lengths"].add(len(p))
        out[-1]["tags"].add(p[3])
    return out


def selfcheck():
    def frame(tag, known, n):
        p = bytes([10, 2, 3, tag]) + bytes(12) + known + bytes(n - 20)
        udp = struct.pack(">HHHH", 4371, 4371, 8 + len(p), 0) + p
        ip = bytes([0x45]) + bytes(8) + bytes([17]) + bytes(2) + bytes([10, 0, 0, 1, 255, 255, 255, 255]) + udp
        f = bytes(12) + b"\x08\x00" + ip
        return struct.pack("<IIII", 0, 0, len(f), len(f)) + f

    cap = b"\xd4\xc3\xb2\xa1" + bytes(20) + frame(3, b"\xff" * 4, 96) + frame(1, bytes(4), 120) + frame(3, bytes(4), 96) * 9
    assert searches(cap) == [{"requests": 10, "replies": 1, "lengths": {96, 120}, "tags": {1, 3}}]
    print("lan_search selfcheck: ok")


if __name__ == "__main__":
    if "--selfcheck" in sys.argv:
        selfcheck()
    elif len(sys.argv) != 2:
        sys.exit(__doc__)
    else:
        with open(sys.argv[1], "rb") as f:
            for i, s in enumerate(searches(f.read()), 1):
                print("search %d: requests %d, replies %d, lengths %s, tags %s"
                      % (i, s["requests"], s["replies"], sorted(s["lengths"]), sorted(s["tags"])))
