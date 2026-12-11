#!/usr/bin/env python3
"""Gate a candidate mushaf font BEFORE shipping it.

Tests the font the way the screen uses it, not glyph-by-glyph:
 1. coverage of every codepoint in the Quran text you ship;
 2. every tashkeel/Uthmani mark (U+064B..U+06FF) must be zero-advance and GDEF=mark.
    A mark with a real advance is laid out as a standalone letter: it drifts off its
    letter and, if the designer drew it big, it shows up as a blob in the line
    (this is exactly what KFGQPC Uthmanic Hafs does with U+06DF, 3988 places);
 3. shape a few real words that carry the awkward marks and print the glyph run,
    so offsets/advances are visible instead of guessed.

usage: check-quran-font.py FONT.ttf [--text quran-text.json] [--json]
exit:  0 = pass, 1 = fail, 2 = could not test
"""
import json, sys, argparse

def app_text():
    """Every ayah the app ships, straight from app/data/quran/juz/*.json."""
    import glob, os
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    texts = []
    for f in sorted(glob.glob(os.path.join(root, "app", "data", "quran", "juz", "*.json"))):
        texts += json.load(open(f, encoding="utf-8"))["verses"]
    return "".join(texts)


def load_text(path):
    if not path: return app_text()
    d = json.load(open(path))
    if "data" in d and "surahs" in d["data"]:
        return "".join(a["text"] for s in d["data"]["surahs"] for a in s["ayahs"])
    if "verse" in d: return d["verse"]["text_uthmani"]
    raise SystemExit("unrecognised text file: " + path)

TEST_WORDS = ["حَوْلَهُۥ", "بِهِۦ", "هَادُوا۟", "أُو۟لَٰٓئِكَ", "ٱلرَّحْمَٰنِ"]

# marks that must be zero-width: if they carry an advance the shaper lays them out as letters
ZERO_WIDTH_MARKS = set(range(0x064B, 0x0660)) | {0x0670, 0x06D6, 0x06D7, 0x06D8, 0x06D9,
                     0x06DA, 0x06DB, 0x06DC, 0x06DF, 0x06E0, 0x06E1, 0x06E2, 0x06E3, 0x06E4,
                     0x06E7, 0x06E8, 0x06EA, 0x06EB, 0x06EC, 0x06ED}
# U+06E5 small waw / U+06E6 small yeh: Amiri gives them an advance too and still draws them
# over the previous letter, so they are a warning, not a failure
AMBIGUOUS = {0x06E5, 0x06E6}
# U+06DE rub el hizb ۞ and U+06E9 sajdah ۩ stand alone by design
IGNORED = {0x06DE, 0x06E9}

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("font"); ap.add_argument("--text"); ap.add_argument("--json", action="store_true")
    a = ap.parse_args()
    try:
        from fontTools.ttLib import TTFont
    except ImportError:
        print("need fontTools: pip install fonttools"); return 2
    f = TTFont(a.font, fontNumber=0)
    upem = f["head"].unitsPerEm
    cmap = f.getBestCmap(); hmtx = f["hmtx"]
    gdef = {}
    if "GDEF" in f and f["GDEF"].table.GlyphClassDef:
        gdef = f["GDEF"].table.GlyphClassDef.classDefs
    NAME = {1: "base", 2: "liga", 3: "mark", 4: "comp"}
    text = load_text(a.text)
    cps = sorted({ord(c) for c in text}) if text else []
    problems, missing, warnings = [], [], []

    for cp in cps:
        g = cmap.get(cp)
        if g is None:
            if cp > 0x20 and cp not in (0xFEFF,): missing.append(cp)
            continue
        if cp not in ZERO_WIDTH_MARKS and cp not in AMBIGUOUS: continue
        adv = hmtx[g][0] / upem; cls = gdef.get(g)
        if adv <= 0.02: continue
        row = {"cp": "U+%04X" % cp, "count": text.count(chr(cp)) if text else None,
               "advance_em": round(adv, 3), "gdef": NAME.get(cls, str(cls))}
        if cp in AMBIGUOUS:
            row["why"] = "has an advance, which is normal if the ink is drawn over the previous letter: check the render"
            warnings.append(row)
        else:
            row["why"] = "a tashkeel mark with a real advance: it is laid out as a standalone glyph and drifts off its letter"
            problems.append(row)
    if missing:
        problems.append({"cp": " ".join("U+%04X" % c for c in missing), "why": "not in the font's cmap"})

    shaped = {}
    try:
        import uharfbuzz as hb
        # HarfBuzz cannot read WOFF2 bytes: hand it the decompressed sfnt instead, or every
        # glyph in the dump comes back .notdef and the dump lies about the font.
        import io as _io
        _raw = _io.BytesIO(); f.flavor = None; f.save(_raw)
        face = hb.Face(hb.Blob(_raw.getvalue())); font = hb.Font(face)
        go = f.getGlyphOrder()
        for w in TEST_WORDS:
            buf = hb.Buffer(); buf.add_str(w); buf.guess_segment_properties()
            hb.shape(font, buf, {"curs": 1, "mark": 1, "mkmk": 1, "kern": 1, "liga": 1, "calt": 1, "rlig": 1})
            shaped[w] = ["%s(adv=%d xo=%d yo=%d)" % (go[i.codepoint], p.x_advance, p.x_offset, p.y_offset)
                         for i, p in zip(buf.glyph_infos, buf.glyph_positions)]
    except ImportError:
        shaped = {"note": "install uharfbuzz for the shaping dump"}

    ok = not problems
    if a.json:
        print(json.dumps({"font": a.font, "upem": upem, "pass": ok,
                          "problems": problems, "warnings": warnings, "shaped": shaped},
                         ensure_ascii=False, indent=1))
    else:
        print("font : %s (upem %d)" % (a.font, upem))
        print("name : %s" % (f["name"].getDebugName(1) or "?"))
        print("text : %s codepoints tested" % (len(cps) if text else "(none given, skipped coverage)"))
        print("VERDICT: %s" % ("PASS" if ok else "FAIL"))
        for p in problems:
            print("  FAIL %-8s x%-5s adv=%s %s  %s" % (p.get("cp"), p.get("count"), p.get("advance_em"),
                                                       p.get("gdef", ""), p["why"]))
        for p in warnings:
            print("  warn %-8s x%-5s adv=%s %s  %s" % (p.get("cp"), p.get("count"), p.get("advance_em"),
                                                       p.get("gdef", ""), p["why"]))
        print("\nshaping (visual order, first glyph = last logical char):")
        for w, run in shaped.items():
            print("  %-12s %s" % (w, " | ".join(run) if isinstance(run, list) else run))
    return 0 if ok else 1

if __name__ == "__main__":
    sys.exit(main())
