#!/usr/bin/env python3
"""tools/make-daily-ayah.py — build app/data/ayah-daily.json from the shipped Quran data.

The Home screen shows one verse a day with its reference. The text is copied
verbatim from app/data/quran (the same 6236 verses the Mushaf draws), never
typed by hand, and the reference is always "سورة <name>: <ayah>". A verse that
is too long for the card is dropped, and the script fails loudly if a pick is
missing, so the list can never drift from the data.
"""
import io, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
QD = os.path.join(ROOT, "app", "data", "quran")
OUT = os.path.join(ROOT, "app", "data", "ayah-daily.json")

# short, well-known verses: (surah, ayah)
PICKS = [
    (2, 152), (2, 186), (3, 139), (6, 17), (8, 46), (10, 57), (11, 88),
    (13, 28), (14, 7), (16, 90), (17, 80), (20, 114), (25, 74), (28, 24),
    (29, 69), (31, 17), (33, 41), (39, 53), (40, 60), (49, 13), (51, 56),
    (55, 60), (64, 11), (65, 3), (94, 5), (94, 6), (103, 3),
]
MAXLEN = 165

# the reference must be spelled properly: one name in the shipped table lost its hamza
NAME_FIX = {14: "\u0625\u0628\u0631\u0627\u0647\u064a\u0645"}

def main():
    meta = json.load(io.open(os.path.join(QD, "meta.json"), encoding="utf-8"))
    surahs = meta["surahs"]
    verses = []
    for j in range(1, 31):
        d = json.load(io.open(os.path.join(QD, "juz", "%02d.json" % j), encoding="utf-8"))
        verses.extend(d["verses"])
    if len(verses) != 6236:
        sys.exit("quran data holds %d verses, expected 6236" % len(verses))

    info = {}
    p = os.path.join(QD, "surahs-info.json")
    if os.path.exists(p):
        raw = json.load(io.open(p, encoding="utf-8"))
        if isinstance(raw, dict):
            for k, v in raw.items():
                info[int(k)] = v if isinstance(v, str) else (v.get("name_ar") or v.get("ar") or v.get("name") or "")
        elif isinstance(raw, list):
            for i, v in enumerate(raw, 1):
                info[i] = v if isinstance(v, str) else (v.get("name_ar") or v.get("ar") or v.get("name") or "")

    out = []
    for s, a in PICKS:
        if s < 1 or s > 114 or a < 1 or a > surahs[s - 1][2]:
            sys.exit("pick %d:%d is outside the surah table" % (s, a))
        idx = surahs[s - 1][1] + (a - 1)
        text = verses[idx]
        if not isinstance(text, str) or not text.strip():
            sys.exit("pick %d:%d has no text" % (s, a))
        if len(text) > MAXLEN:
            print("skip %d:%d (%d chars)" % (s, a, len(text)))
            continue
        name = NAME_FIX.get(s) or info.get(s) or ""
        if not name:
            sys.exit("no surah name for %d (surahs-info.json)" % s)
        out.append({"s": s, "a": a, "name": name, "text": text, "ref": "\u0633\u0648\u0631\u0629 %s: %d" % (name, a)})
    if len(out) < 12:
        sys.exit("only %d verses kept, need at least 12" % len(out))
    io.open(OUT, "w", encoding="utf-8").write(json.dumps(out, ensure_ascii=False, indent=0) + "\n")
    print("wrote %s: %d verses, longest %d chars" % (OUT, len(out), max(len(x["text"]) for x in out)))

if __name__ == "__main__":
    main()
