#!/usr/bin/env python3
"""set-version.py - change the shipped version in one place and carry it everywhere.

The version is written in four places and tests/news-version.test.js fails if any of
them disagree:
  app/config.xml      version="..."                     (the Tizen package version)
  app/js/build.js     "version": "..."  + the header comment
  app/version.json    "version": "..."  and notes start with "v<version>"
  app/js/safe-mode.js the first NEWS_AR / NEWS_EN entry starts with "✔ <version>:"

Usage:
  python3 tools/set-version.py 0.2.61 --ar "سطر عربي" --en "One English line"

--ar and --en are required: the "what's new" line is the owner's words. The new line is
prepended to NEWS_AR / NEWS_EN and the older entries stay as history.

13 Dec 2026 (review item 9):
  - the new version must go UP. 0.2.6 sorts below 0.2.60 numerically (6 < 60) and the
    store rejects a package whose version is lower than the one shipped, so a
    descending number is refused here instead of at upload time.
  - every file is read, checked and rendered in memory FIRST; nothing is written until
    all four are known to be writable. Before, a "return 3" halfway through left
    config.xml on the new number and build.js on the old one.
  - each file is replaced atomically (temp file in the same directory + os.replace), so
    an interrupted run leaves the old file whole instead of half of the new one.
  - the news line is escaped for a double-quoted JavaScript string: a quote, a backslash
    or a newline in the owner's sentence used to break safe-mode.js.
"""
import json, os, re, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = os.path.join(ROOT, "app")


def read(p):
    with open(p, encoding="utf-8") as f:
        return f.read()


def write_atomic(p, s):
    """Replace p with s in one step: a reader sees the old file or the new one, never half."""
    d = os.path.dirname(p) or "."
    fd, tmp = tempfile.mkstemp(dir=d, prefix=".setver-", suffix=".tmp")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            f.write(s)
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp, p)
    except Exception:
        try:
            os.unlink(tmp)
        except OSError:
            pass
        raise


def vkey(v):
    return tuple(int(x) for x in v.split("."))


def js_str(s):
    """The text as the inside of a double-quoted JavaScript string literal."""
    return (s.replace("\\", "\\\\").replace('"', '\\"')
             .replace("\r", " ").replace("\n", "\\n"))


def main(argv):
    if len(argv) < 2 or argv[1] in ("-h", "--help"):
        print(__doc__)
        return 0
    new = argv[1].strip()
    if not re.match(r"^\d+\.\d+\.\d+$", new):
        print("set-version: %r is not a version like 0.2.61" % new)
        return 2
    ar = en = None
    i = 2
    while i < len(argv):
        if argv[i] == "--ar" and i + 1 < len(argv):
            ar = argv[i + 1]; i += 2
        elif argv[i] == "--en" and i + 1 < len(argv):
            en = argv[i + 1]; i += 2
        else:
            print("set-version: unknown option %r" % argv[i]); return 2

    if not (ar and en):
        print("set-version: --ar and --en are required: the \"what's new\" line is the owner's words, "
              "and a new version without it ships yesterday's news under today's number")
        return 4

    vj_path = os.path.join(APP, "version.json")
    vj = json.loads(read(vj_path))
    old = str(vj["version"])
    if old == new:
        print("set-version: already %s" % new)
        return 0
    if vkey(new) < vkey(old):
        print("set-version: %s is LOWER than the shipped %s (0.2.6 sorts below 0.2.60) - the store "
              "rejects a package that goes backwards, so this is refused here" % (new, old))
        return 5

    # ---- render every file in memory; nothing is written until all four are ready ----
    plan = []

    p = os.path.join(APP, "config.xml"); s = read(p)
    s2 = re.sub(r'version="%s"' % re.escape(old), 'version="%s"' % new, s, count=1)
    if s2 == s:
        print("set-version: config.xml has no version=\"%s\"" % old); return 3
    plan.append((p, s2))

    p = os.path.join(APP, "js", "build.js"); s = read(p)
    s2 = s.replace('"version": "%s"' % old, '"version": "%s"' % new, 1)
    s2 = s2.replace("Abrar v%s" % old, "Abrar v%s" % new, 1)
    if s2 == s:
        print("set-version: build.js has no \"version\": \"%s\"" % old); return 3
    plan.append((p, s2))

    vj2 = dict(vj)
    vj2["version"] = new
    notes = str(vj.get("notes") or "")
    if notes.startswith("v" + old):
        vj2["notes"] = "v" + new + notes[len("v" + old):]
    plan.append((vj_path, json.dumps(vj2, ensure_ascii=False, indent=1) + "\n"))

    p = os.path.join(APP, "js", "safe-mode.js"); s = read(p)
    for name, line in (("NEWS_AR", ar), ("NEWS_EN", en)):
        m = re.search(name + r"\s*=\s*\[\s*\n(\s*)", s)
        if not m:
            print("set-version: %s not found in safe-mode.js" % name); return 3
        indent = m.group(1)
        head = s[:m.end()]
        tail = s[m.end():]
        s = head + '"\u2714 ' + new + ':  ' + js_str(line) + '",\n' + indent + tail
    plan.append((p, s))

    # ---- write: all four, atomically, and put the old ones back if a write fails ----
    done = []
    try:
        for path, body in plan:
            old_body = read(path)
            write_atomic(path, body)
            done.append((path, old_body))
    except Exception as e:
        for path, old_body in reversed(done):
            try:
                write_atomic(path, old_body)
            except Exception:
                pass
        print("set-version: write failed (%s); the files that were already written are back to %s" % (e, old))
        return 6

    print("set-version: %s -> %s in config.xml, js/build.js, version.json, js/safe-mode.js" % (old, new))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
