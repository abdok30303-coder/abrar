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
"""
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = os.path.join(ROOT, "app")


def read(p):
    with open(p, encoding="utf-8") as f:
        return f.read()


def write(p, s):
    with open(p, "w", encoding="utf-8") as f:
        f.write(s)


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
    old = vj["version"]
    if old == new:
        print("set-version: already %s" % new)
        return 0

    # config.xml
    p = os.path.join(APP, "config.xml"); s = read(p)
    s2 = re.sub(r'version="%s"' % re.escape(old), 'version="%s"' % new, s, count=1)
    if s2 == s:
        print("set-version: config.xml has no version=\"%s\"" % old); return 3
    write(p, s2)

    # build.js: the field and the header comment
    p = os.path.join(APP, "js", "build.js"); s = read(p)
    s2 = s.replace('"version": "%s"' % old, '"version": "%s"' % new, 1)
    s2 = s2.replace("Abrar v%s" % old, "Abrar v%s" % new, 1)
    if s2 == s:
        print("set-version: build.js has no \"version\": \"%s\"" % old); return 3
    write(p, s2)

    # version.json: version + the notes prefix
    vj["version"] = new
    notes = str(vj.get("notes") or "")
    if notes.startswith("v" + old):
        vj["notes"] = "v" + new + notes[len("v" + old):]
    write(vj_path, json.dumps(vj, ensure_ascii=False, indent=1) + "\n")

    # safe-mode.js: a new first entry in each news list, the older ones kept as history
    p = os.path.join(APP, "js", "safe-mode.js"); s = read(p)
    for name, line in (("NEWS_AR", ar), ("NEWS_EN", en)):
        m = re.search(name + r"\s*=\s*\[\s*\n(\s*)", s)
        if not m:
            print("set-version: %s not found in safe-mode.js" % name); return 3
        indent = m.group(1)
        head = s[:m.end()]
        tail = s[m.end():]
        s = head + '"\u2714 ' + new + ':  ' + line.replace('"', "'") + '",\n' + indent + tail
    write(p, s)

    print("set-version: %s -> %s in config.xml, js/build.js, version.json, js/safe-mode.js" % (old, new))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
