#!/usr/bin/env python3
"""Dev-only: pack app/data/** into app/data/pack/<group>.pk containers (LZMA1), and print the table.

Why: the .wgt is a zip, so every data file already ships deflate-compressed (level 9). Gzipping a file the zip
will then store gains nothing. LZMA1 codes this Arabic text ~27% smaller than deflate, so the data ships as
LZMA blocks and js/lzma.js expands them on the TV, on demand, with the data still inside the package (no
network, nothing removed).

Container (little-endian), one file per group:
    "ABPK" u8 version=1 u8 lc u8 lp u8 pb u32 dictSize u16 blockCount
    per block: u16 entryCount, per entry (u16 nameLen, name, u32 off, u32 len), u32 compLen, u32 rawLen, u32 dataOff
    then the LZMA1 streams.

A block holds whole files back to back, so a block decodes in one pass and each entry is a slice of its output.
BLOCK_MAX bounds what one page load has to expand.

Usage:
  python3 tools/pack-data.py            write app/data/pack/*.pk and print the table
  python3 tools/pack-data.py --check    rebuild in memory, report drift (exit 1 if a container differs)
"""
import lzma
import os
import struct
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = os.path.join(ROOT, "app")
OUT = os.path.join(APP, "data", "pack")

BLOCK_MAX = 700000         # raw bytes per block: one page's data expands in one pass, and stays small
LC, LP, PB = 4, 0, 0       # tuned for UTF-8 Arabic text: pb=0 is the win, lc=4 the usual choice
DICT = 1 << 21             # 2 MB window, larger than any block, so a block is never window-limited

# container name -> folder under app/data. js/data-pack.js carries the same list.
GROUPS = [
    ("hekam", "data/hekam"),
    ("tafsir", "data/tafsir"),
    ("tafsir-muyassar", "data/tafsir-muyassar"),
    ("tafsir-en", "data/tafsir-en"),
    ("quran", "data/quran"),
    ("ramadan", "data/ramadan"),
    # 1 Jan 2027 (round P6, the owner's decision): the Riyad book rides in an LZMA container too. The note below
    # said the page would pay ~2.4 s to expand it, so it was left as a deflate stream; measured in the harness, the
    # expand is in the same class as the JSON.parse that follows it, and the package saves 398,215 bytes. The first
    # open still has to be timed on the TV - if it is felt there, this line is the one to take back.
    ("riyad", "data/riyad"),
]

# data/riyad/riyad.json keeps its own form ({"v":3,"enc":"dfl","d":"<base64 deflate>"}): it is one 4.15 MB file
# read in one go, and expanding that much LZMA costs a slow TV ~2.4 s on that page. Deflate is ~4x faster and the
# page already pays it today. Packing it would save 0.39 MB and cost the page its speed - not worth it.
PACKED_JSON = {"data/riyad/riyad.json"}   # round P6: the deflate wrapper is unwrapped first, so the container
                                          # holds the plain rows and LZMA codes them at ~800 KB, not the 1.58 MB
                                          # wrapper compressed a second time (which came out at 1.21 MB)


def unpack_source(rel, raw):
    if rel in PACKED_JSON:
        import base64
        import json
        import zlib
        d = json.loads(raw.decode("utf-8"))
        if d.get("enc") == "dfl" and isinstance(d.get("d"), str):
            return zlib.decompress(base64.b64decode(d["d"]), -15)
    return raw


def lzma_raw(raw):
    return lzma.compress(raw, format=lzma.FORMAT_RAW, filters=[
        {"id": lzma.FILTER_LZMA1, "preset": 9, "lc": LC, "lp": LP, "pb": PB, "dict_size": DICT}])


def build():
    """{container: bytes} plus the entry list, for the whole tree."""
    groups = {}
    entries = []
    for name, prefix in GROUPS:
        base = os.path.join(APP, prefix.replace("/", os.sep))
        for dirpath, dirnames, filenames in os.walk(base):
            dirnames.sort()
            for fn in sorted(filenames):
                full = os.path.join(dirpath, fn)
                rel = os.path.relpath(full, APP).replace(os.sep, "/")
                if "/pack/" in rel or not rel.endswith(".json"):
                    continue          # the licence texts stay plain files: nothing reads them as JSON
                raw = unpack_source(rel, open(full, "rb").read())
                groups.setdefault(name, []).append((rel, raw))
                entries.append((rel, len(raw)))
    containers = {}
    for name, _prefix in GROUPS:
        items = groups.get(name)
        if not items:
            continue
        items.sort(key=lambda it: (-len(it[1]), it[0]))
        blocks, cur, cur_size = [], [], 0
        for rel, raw in items:
            if cur and cur_size + len(raw) > BLOCK_MAX:
                blocks.append(cur)
                cur, cur_size = [], 0
            cur.append((rel, raw))
            cur_size += len(raw)
        if cur:
            blocks.append(cur)
        head = bytearray(b"ABPK" + struct.pack("<BBBB", 1, LC, LP, PB) +
                         struct.pack("<I", DICT) + struct.pack("<H", len(blocks)))
        packed = []
        for blk in blocks:
            decoded = b"".join(raw for _, raw in blk)
            packed.append((blk, lzma_raw(decoded), len(decoded)))
        index_len = 0
        for blk, comp, raw_len in packed:
            index_len += 2 + sum(2 + len(rel.encode("utf-8")) + 8 for rel, _ in blk) + 12
        data_off = len(head) + index_len
        for blk, comp, raw_len in packed:
            head += struct.pack("<H", len(blk))
            off = 0
            for rel, raw in blk:
                nb = rel.encode("utf-8")
                head += struct.pack("<H", len(nb)) + nb + struct.pack("<II", off, len(raw))
                off += len(raw)
            head += struct.pack("<III", len(comp), raw_len, data_off)
            data_off += len(comp)
        containers[name] = bytes(head) + b"".join(comp for _, comp, _ in packed)
    return containers, entries


def main():
    check = "--check" in sys.argv
    containers, entries = build()
    total_packed = sum(len(b) for b in containers.values())
    total_raw = sum(n for _, n in entries)
    print("%-16s %7s %11s" % ("container", "bytes", "entries"))
    for name, _prefix in GROUPS:
        blob = containers.get(name)
        if blob is None:
            continue
        n = sum(1 for rel, _ in entries if rel.startswith("data/%s/" % name))
        print("%-16s %7d %11d" % (name, len(blob), n))
    print("TOTAL %d bytes packed, %d bytes raw, %d files" % (total_packed, total_raw, len(entries)))
    if check:
        drift = [n for n, b in containers.items()
                 if not os.path.isfile(os.path.join(OUT, n + ".pk"))
                 or open(os.path.join(OUT, n + ".pk"), "rb").read() != b]
        for n in drift:
            print("drift: " + n)
        return 1 if drift else 0
    os.makedirs(OUT, exist_ok=True)
    for name, blob in containers.items():
        open(os.path.join(OUT, name + ".pk"), "wb").write(blob)
    return 0


if __name__ == "__main__":
    sys.exit(main())
