#!/usr/bin/env python3
"""Dev-only: rebuild app/js/app.bundle.js from the script order in app/js/build.js.

The TV loads ONE file (js/app.bundle.js): boot.js walks APL_BUILD.scripts from
js/build.js and loads that file, so the bundle has to hold every module in that
order. This script makes it from the sources, so a change never has to be copied
into the bundle by hand (and the bundle can be checked for drift).

Usage:
  python3 tools/make-bundle.py            write app/js/app.bundle.js
  python3 tools/make-bundle.py --check    change nothing, report drift (exit 1 if it differs)

Format, exactly as the existing bundle: for every script in the manifest one
header line "/* === js/x.js === */" followed by that file unchanged, the
sections joined by one newline. Nothing is minified, so a diff names the source.
"""
import difflib
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = os.path.join(ROOT, "app")
BUILD = os.path.join(APP, "js", "build.js")
BUNDLE = os.path.join(APP, "js", "app.bundle.js")
VERSION = os.path.join(APP, "version.json")


def script_list(app_dir=APP):
    build = os.path.join(app_dir, "js", "build.js")
    src = open(build, encoding="utf-8").read()
    m = re.search(r'"scripts"\s*:\s*\[(.*?)\]', src, re.S)
    if not m:
        sys.exit("make-bundle: no \"scripts\" array in " + build)
    out = re.findall(r'"([^"]+)"', m.group(1))
    if not out:
        sys.exit("make-bundle: the scripts array is empty")
    return out


def render(app_dir=APP):
    """Return the bundle text for the tree in app_dir."""
    parts = []
    for rel in script_list(app_dir):
        path = os.path.join(app_dir, rel.replace("/", os.sep))
        if not os.path.isfile(path):
            sys.exit("make-bundle: missing script " + rel)
        text = open(path, encoding="utf-8").read()
        # boot.js: a marker after each file, so a bundle that stops half-way tells the fallback
        # loader which files already ran (they must not run a second time).
        parts.append("/* === %s === */\n" % rel + text + '\n;(window.APL_BUNDLE_DONE=window.APL_BUNDLE_DONE||{})["%s"]=1;' % rel)
    # cgn-18: a bundle that throws mid-way still fires onload; boot.js falls back to the
    # separate files only when this end marker is missing.
    return "\n".join(parts) + "\n/* bundle end: boot.js checks this ran (cgn-18) */\nwindow.APL_BUNDLE_END = true;\n"


def stamp_build(check=False):
    """13 Dec 2026 (owner): two people measured the same app on two different checkouts and could not tell.
    The manifest carries the commit it was built from, so a screenshot or a report can name its build.
    Only the two stamp lines are touched; --check reports a stale stamp without writing."""
    import subprocess
    try:
        commit = subprocess.check_output(["git", "-C", ROOT, "rev-parse", "--short", "HEAD"], stderr=subprocess.DEVNULL).decode().strip()
    except Exception:
        commit = "unknown"
    import datetime
    built = datetime.datetime.now().strftime("%Y-%m-%dT%H:%M:%S")
    path = os.path.join(APP, "js", "build.js")
    src = open(path, encoding="utf-8").read()
    new = re.sub(r'\n  "commit": "[^"]*",', "", src)
    new = re.sub(r'\n  "builtAt": "[^"]*",', "", new)
    new = new.replace('window.APL_BUILD = {', 'window.APL_BUILD = {\n  "commit": "%s",\n  "builtAt": "%s",' % (commit, built), 1)
    if new == src:
        return commit
    if check:
        print("make-bundle: build stamp is stale (commit %s)" % commit)
        return commit
    open(path, "w", encoding="utf-8").write(new)
    return commit


def sync_version_json(scripts, check=False):
    """v8.9.108: app/version.json carries its own copy of the script list, and it had drifted
    (73 of 82 entries, in a different order). js/build.js is the one manifest; keep the copy equal
    so nobody reads a stale list. Only the "scripts" array is touched: the file stays as written."""
    if not os.path.isfile(VERSION):
        return 0
    raw = open(VERSION, encoding="utf-8").read()
    m = re.search(r'("scripts"\s*:\s*)\[(.*?)\]', raw, re.S)
    if not m:
        return 0
    cur = re.findall(r'"([^"]+)"', m.group(2))
    if cur == list(scripts):
        return 0
    if check:
        print("version.json scripts differ: %d entries there, %d in js/build.js" % (len(cur), len(scripts)))
        return 0
    new = "\n    " + ",\n    ".join('"%s"' % x for x in scripts) + "\n  "
    out = raw[:m.start(2)] + new + raw[m.end(2):]
    try:
        import json as _json
        _json.loads(out)
    except Exception as e:
        print("version.json left alone: the edit would not be valid JSON (%s)" % e)
        return 0
    with open(VERSION, "w", encoding="utf-8", newline="\n") as f:
        f.write(out)
    print("version.json scripts synced to js/build.js (%d entries)" % len(scripts))
    return 0



def minify_js(text):
    """13 Dec 2026 (package size): strip comments and layout only - no renaming, no compression.
    The bundle is a build artifact, so it is the one file that can ship without its comments
    while the sources stay readable. Terser is read from node_modules/.bin/terser."""
    import subprocess, shutil, tempfile
    exe = os.path.join(ROOT, "node_modules", ".bin", "terser")
    if not os.path.isfile(exe):
        exe = shutil.which("terser")
    if not exe:
        sys.exit("make-bundle: --minify needs terser (npm install terser --no-save)")
    fd, tmp = tempfile.mkstemp(suffix=".js")
    os.close(fd)
    try:
        open(tmp, "w", encoding="utf-8").write(text)
        out = subprocess.run([exe, tmp, "--comments", "false"],
                             stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        if out.returncode != 0:
            sys.exit("make-bundle: terser failed - " + out.stderr.decode("utf-8", "replace")[:800])
        return out.stdout.decode("utf-8") + "\n"
    finally:
        os.remove(tmp)


def main(argv):
    check = "--check" in argv
    minify = "--minify" in argv
    new = render()
    if minify:
        new = minify_js(new)
    old = ""
    if os.path.isfile(BUNDLE):
        old = open(BUNDLE, encoding="utf-8").read()
    sync_version_json(script_list(), check)
    stamp_build(check)
    if check:
        if new == old:
            print("bundle is in sync with js/build.js (%d bytes, %d scripts)"
                  % (len(new), len(script_list())))
            return 0
        a, b = old.splitlines(), new.splitlines()
        diff = [l for l in difflib.unified_diff(a, b, "app.bundle.js", "rebuilt", n=0, lineterm="")]
        print("bundle differs from the sources: %d diff lines (old %d lines, new %d lines)"
              % (len(diff), len(a), len(b)))
        for line in diff[:40]:
            print(line)
        if len(diff) > 40:
            print("... %d more" % (len(diff) - 40))
        return 1
    with open(BUNDLE, "w", encoding="utf-8", newline="\n") as f:
        f.write(new)
    print("wrote js/app.bundle.js: %d bytes, %d scripts" % (len(new), len(script_list())))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
