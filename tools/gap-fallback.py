#!/usr/bin/env python3
"""Generate app/css/gap-fallback.css: the flex `gap` of every rule, written as margins for an engine that has none.

Why a generated file: `gap` in a flex container is Chromium 84+, and Tizen 6.0 (2021 sets) ships Chromium 76. There
is no CSS feature query that can see this - `@supports (gap: 1px)` asks whether the property is VALID, and on M76 it
is (grid gap has had it since 57), so a `@supports not` block would never run. The page measures a real flex row at
boot instead (js/gapcheck is inline in index.html) and puts `no-flex-gap` on <html> only when the measurement fails.

Every rule here is scoped under `html.no-flex-gap`, so an engine that has flex gap never sees any of them: the 6.5
path is untouched by construction, not by luck.

Usage:
  python3 tools/gap-fallback.py           write app/css/gap-fallback.css
  python3 tools/gap-fallback.py --check   change nothing, exit 1 when the file is out of date
"""
import glob, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = os.path.join(ROOT, "app")
OUT = os.path.join(APP, "css", "gap-fallback.css")
SKIP = {"css/gap-fallback.css"}


def blocks(text):
    """(selector, declarations, at-rule context) for every style rule, walking nested @media/@supports."""
    i, n, out = 0, len(text), []
    while i < n:
        j = text.find("{", i)
        if j < 0:
            break
        head = text[i:j].strip()
        depth, k = 1, j + 1
        while k < n and depth:
            if text[k] == "{":
                depth += 1
            elif text[k] == "}":
                depth -= 1
            k += 1
        body = text[j + 1:k - 1]
        if head.startswith("@"):
            if head.lower().startswith(("@media", "@supports", "@layer")):
                for sel, decls, ctx in blocks(body):
                    out.append((sel, decls, (ctx + " | " + head) if ctx else head))
            i = k
        else:
            out.append((head, body, ""))
            i = k
    return out


def decls_of(body):
    body = re.sub(r"/\*.*?\*/", "", body, flags=re.S)
    d = {}
    for part in body.split(";"):
        if ":" in part:
            k, v = part.split(":", 1)
            d[k.strip().lower()] = v.strip()
    return d


def len_px(v):
    """the value, or None when it is not a plain length (percent, calc, var -> left to the report)."""
    v = v.strip().rstrip("!important").strip()
    # 18 Dec 2026: a bare "0" is a plain length too. `gap: 0 24px` (row 0, column 24px) was skipped as "not a plain
    # length", so the drapery bar's children lost their 24 px on a Tizen 6.0 set - the one place it shows most.
    if v == "0":
        return "0px"
    return v if re.match(r"^-?\d+(\.\d+)?(px|rem|em|vw|vh)$", v) else None


def main():
    check = "--check" in sys.argv
    rules, skipped, warnings = [], [], []
    for path in sorted(glob.glob(os.path.join(APP, "css", "*.css"))):
        rel = os.path.relpath(path, APP).replace(os.sep, "/")
        if rel in SKIP:
            continue
        for sel, body, ctx in blocks(open(path, encoding="utf-8").read()):
            d = decls_of(body)
            if "display" not in d or "flex" not in d["display"]:
                continue
            if not any(k in d for k in ("gap", "row-gap", "column-gap")):
                continue
            wrap = "wrap" in d.get("flex-wrap", "")
            col = "column" in d.get("flex-direction", "")
            if "gap" in d:
                parts = d["gap"].split()
                row_gap = parts[0]
                col_gap = parts[1] if len(parts) > 1 else parts[0]
            else:
                row_gap = d.get("row-gap", "0")
                col_gap = d.get("column-gap", "0")
            if "!important" in (row_gap + col_gap):
                warnings.append("%s: %s uses !important on gap" % (rel, sel.split("\n")[-1][:60]))
            rv, cv = len_px(row_gap), len_px(col_gap)
            if rv is None or cv is None:
                skipped.append("%s: %s (gap: %s %s - not a plain length)" % (rel, sel.split("\n")[-1][:50], row_gap, col_gap))
                continue
            if wrap:
                skipped.append("%s: %s (flex-wrap: the margins would add an outer edge - handled by hand if it shows)" % (rel, sel.split("\n")[-1][:50]))
                continue
            # 18 Dec 2026: the head of a rule can carry the comment that came before it, which ended up inside the
            # selector in the generated file (valid CSS, unreadable output). Strip comments from the selector.
            sel_clean = " ".join(re.sub(r"/\*.*?\*/", " ", sel, flags=re.S).split())
            margin = "margin-block-start" if col else "margin-inline-start"
            value = rv if col else cv
            rules.append((ctx, sel_clean, margin, value))
    # 18 Dec 2026: custom.css already carries hand-written `.no-flex-gap` fallbacks. Two margins on the same child
    # would add up, so a rule that is already hand-written is never generated again. Axis names are normalised
    # because the hand-written ones use the physical `margin-top` and this generator writes the logical name.
    have = set()
    for path in sorted(glob.glob(os.path.join(APP, "css", "*.css"))):
        rel = os.path.relpath(path, APP).replace(os.sep, "/")
        if rel in SKIP:
            continue
        for m in re.finditer(r"\.no-flex-gap\s+([^{}]+?)\s*>\s*\*\s*\+\s*\*\s*\{\s*margin-(inline-start|block-start|top|inline-end|bottom)\s*:", open(path, encoding="utf-8").read()):
            axis = {"top": "block-start", "bottom": "block-end"}.get(m.group(2), m.group(2))
            have.add((" ".join(m.group(1).split()), "margin-" + axis))
    kept = []
    for r in rules:
        if (r[1], r[2]) in have:
            continue
        kept.append(r)
    already = len(rules) - len(kept)
    rules = kept
    rules.sort(key=lambda r: (r[0], r[1]))
    out = ["/* GENERATED by tools/gap-fallback.py - do not edit by hand.",
           "   The flex gap of every rule below, written as a margin for an engine without it (Tizen 6.0 / Chromium 76).",
           "   Every selector is scoped to html.no-flex-gap, which the boot measurement sets only when a real flex row",
           "   measures zero. An engine with flex gap never matches one of these rules. */", ""]
    cur_ctx = None
    for ctx, sel, margin, value in rules:
        if ctx != cur_ctx:
            if cur_ctx:
                out.append("}")
            if ctx:
                out.append(ctx + " {")
            cur_ctx = ctx
        out.append("html.no-flex-gap %s > * + * { %s: %s; }" % (sel, margin, value))
    if cur_ctx:
        out.append("}")
    text = "\n".join(out) + "\n"
    old = open(OUT, encoding="utf-8").read() if os.path.exists(OUT) else ""
    if check:
        if old != text:
            sys.exit("gap-fallback.css is out of date - run python3 tools/gap-fallback.py")
        print("gap-fallback: up to date (%d rules)" % len(rules))
        return
    open(OUT, "w", encoding="utf-8").write(text)
    print("wrote css/gap-fallback.css: %d rules (%d already hand-written in custom.css)" % (len(rules), already))
    for s in skipped:
        print("  skipped:", s)
    for w in warnings:
        print("  warn:", w)


if __name__ == "__main__":
    main()
