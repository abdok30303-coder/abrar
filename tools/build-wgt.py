#!/usr/bin/env python3
"""Dev-only: build releases/abrar-v<version>.wgt from app/, plus its .sha256.

The package is the app/ tree zipped, with config.xml at the root, the same shape as
every previous release (tools/build-legacy.py zips its own variant the same way).
The version comes from app/config.xml, so the file name always matches the package.

Usage:
  python3 tools/build-wgt.py
"""
import hashlib, subprocess
import os
import re
import sys
import zlib
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = os.path.join(ROOT, "app")
RELEASES = os.environ.get("WGT_OUT_DIR") or os.path.join(ROOT, "releases")


SKIP_EXT = (".webp", ".jpg", ".jpeg", ".woff2", ".png", ".mp3", ".ogg", ".pk")


def _deflate(raw, name):
    """Raw deflate stream. Zopfli (pip install zopfli) is 4-6% smaller than zlib and any unzip reads it;
    without the module, or for files that do not compress, plain zlib level 9 is used."""
    best = None
    try:
        co = zlib.compressobj(9, zlib.DEFLATED, -15)
        best = co.compress(raw) + co.flush()
        if not name.lower().endswith(SKIP_EXT) and len(raw) > 2048:
            import zopfli.zlib as zz
            cache = os.environ.get("ZOPFLI_CACHE")
            cf = os.path.join(cache, hashlib.sha1(raw).hexdigest()) if cache else None
            if cf and os.path.isfile(cf):
                z = open(cf, "rb").read()
            else:
                z = zz.compress(raw, numiterations=int(os.environ.get("ZOPFLI_ITER", "5")))[2:-4]
                if cf:
                    os.makedirs(cache, exist_ok=True)
                    open(cf, "wb").write(z)
            if len(z) < len(best):
                best = z
    except ImportError:
        pass
    return best


# Dev-only files kept in the repo but not shipped to a TV: the test checklist, the C# source, project and compiled
# helper of the native source hand-off (v8.9.133: nothing in js/system.js runs it any more, the input request is the
# original launcher's again), and apl-diag.sh (a dev tool too: ux-extras.js rootDiag() has a built-in fallback).
# v0.2.0 dropped five names that named nothing in this repo - APLSourceHandoff.dll, APLSourceHandoff.runtimeconfig.json,
# settings-tree.js, background/daemon.sh, background/ramadan-cannon.sh - because a list of files that are not there
# only suggests files are being shipped. tests/build-wgt.test.js fails if a name here is not in the tree.
EXCLUDE_NAMES = {"TV-TEST.md", "CHANGELOG.md", "apl-diag.sh",
                 # 1 Jan 2027 (round P3): QCF_SurahHeader.woff2 was declared in custom.css and used nowhere - no rule
                 # and no script names the family. The file stays in the repo (nothing is deleted); it just stops
                 # riding in the package. 118,288 bytes.
                 "QCF_SurahHeader.woff2",
                 # one raw script nothing loads: kept in the repo, never shipped (keys.local.js and
                 # track-poster.js were removed from the tree on 13 Dec 2026 with the rest of the dead weight)
                 "track-viewer.js",
                 # 2 Jan 2027: perf-hud.js is a developer switch (localStorage["apl.perfHud"]), in no manifest and
                 # loaded by nothing in the tree. It used to be listed in bundle-only.txt, which says "this file is
                 # inside the bundle" - it was not, so it was in neither. It stays in the repo and is skipped here.
                 "perf-hud.js"}
EXCLUDE_EXT = {".cs", ".csproj"}
# 18 Dec 2026 (main): the hikam library and the tafsir are fetched on the first open and cached on the TV, so the
# package carries neither. Everything they hold stays published in the repo (branch data-v1) and the app reads it
# through data-pack.js; nothing is lost, but the first open needs a network once.
EXCLUDE_PATHS = {"data/pack/hekam.pk", "data/pack/tafsir.pk", "data/pack/tafsir-muyassar.pk"}
EXCLUDE_PREFIX = ("js/_p_",)   # local scratch files, never tracked


# 0.2.46 (perf): the 89 modules that are also inside js/app.bundle.js. They stay in the repo - they are the
# source the bundle is built from, and js/build.js keeps listing all 89 - but they are not shipped as separate
# files: the bundle is the only copy on the TV. 736 -> 648 files, the JS in the package 6.4MB -> 3.76MB.
BUNDLE_ONLY = set()
try:
    for _ln in open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "bundle-only.txt"), encoding="utf-8"):
        _ln = _ln.strip()
        if _ln and not _ln.startswith("#"):
            BUNDLE_ONLY.add(_ln)
except IOError:
    pass


# v1.0.24 (package size): the data files that ship inside data/pack/<group>.pk. The sources stay in the repo -
# they are what tools/pack-data.py packs and what the tests read - but the package carries the container only.
PACKED = set()
for _g in ("hekam", "tafsir", "tafsir-muyassar", "tafsir-en", "quran", "riyad", "ramadan"):
    if os.path.isfile(os.path.join(APP, "data", "pack", _g + ".pk")):
        for _dp, _dn, _fn in os.walk(os.path.join(APP, "data", _g)):
            for _f in _fn:
                if _f.endswith(".json"):
                    PACKED.add(os.path.relpath(os.path.join(_dp, _f), APP).replace(os.sep, "/"))


PUBLISHED_LOCK = os.path.join(ROOT, "tools", "published-packages.txt")


def _check_published(name, data):
    """1 Jan 2027 (round R1, the owner's order): a version that has shipped never changes bytes.

    The updater compares the version number: a TV on 1.0.92 looking at a package called 1.0.92 decides there is
    nothing to install, so rebuilding an old name in place ships nothing and breaks the hash everybody already has.
    The lock file records the sha256 each shipped name was published with; a different byte count here is a hard stop.
    """
    want = None
    try:
        for line in open(PUBLISHED_LOCK, encoding="utf-8"):
            line = line.strip()
            if not line or line.startswith("#"):
                continue
            parts = line.split()
            if len(parts) >= 2 and parts[0] == name:
                want = parts[1]
    except IOError:
        return
    if not want:
        return
    import hashlib
    got = hashlib.sha256(data).hexdigest()
    if got != want:
        sys.exit("build-wgt: %s is already published with sha256 %s, and this build would give it %s.\n"
                 "A shipped version never changes bytes - raise the version (tools/set-version.py) and build a new "
                 "package name. If this really is the same bytes, the lock file is stale." % (name, want, got))


def _skip(rel):
    base = os.path.basename(rel)
    return (rel in EXCLUDE_NAMES or base in EXCLUDE_NAMES or rel in EXCLUDE_PATHS or rel in BUNDLE_ONLY
            or rel in PACKED
            or os.path.splitext(base)[1].lower() in EXCLUDE_EXT
            or any(rel.startswith(pf) for pf in EXCLUDE_PREFIX))


def zip_tree(stage, out_path):
    """Same shape as before (every folder entry, then files, config.xml reachable at the root), written by hand so the
    deflate streams can come from zopfli. Standard zip, no zip64 needed (the package is far below 4 GB).
    Returns {relative path: sha256 of the bytes written into the package}, which is what the manifest records."""
    import struct
    if os.path.exists(out_path):
        os.remove(out_path)
    entries = []
    shipped = {}
    for base, dirs, files in os.walk(stage):
        dirs.sort()
        for name in sorted(dirs):
            full = os.path.join(base, name)
            entries.append((os.path.relpath(full, stage).replace(os.sep, "/") + "/", None))
        for name in sorted(files):
            full = os.path.join(base, name)
            rel = os.path.relpath(full, stage).replace(os.sep, "/")
            if _skip(rel):
                continue
            entries.append((rel, full))
    out = open(out_path, "wb")
    central = []
    dostime, dosdate = 0, (1 << 5) | 1 | ((2020 - 1980) << 9)
    for name, full in entries:
        nb = name.encode("utf-8")
        if full is None:
            data, comp, method = b"", b"", 0
            ext = 0x10 | (0o40755 << 16)
        else:
            data = open(full, "rb").read()
            comp = _deflate(data, name) if data else b""
            method = 8
            if not data or len(comp) >= len(data):
                comp, method = data, 0
            ext = 0o100644 << 16
        if full is not None:
            shipped[name] = (hashlib.sha256(data).hexdigest(),
                             hashlib.sha256(norm_bytes(data, name)).hexdigest())
        crc = zlib.crc32(data) & 0xffffffff
        off = out.tell()
        flag = 0x800
        out.write(struct.pack("<IHHHHHIIIHH", 0x04034b50, 20, flag, method, dostime, dosdate, crc, len(comp), len(data), len(nb), 0))
        out.write(nb); out.write(comp)
        central.append(struct.pack("<IHHHHHHIIIHHHHHII", 0x02014b50, 0x031e, 20, flag, method, dostime, dosdate, crc, len(comp), len(data), len(nb), 0, 0, 0, 0, ext, off) + nb)
    cd_off = out.tell()
    for r in central:
        out.write(r)
    cd_len = out.tell() - cd_off
    out.write(struct.pack("<IHHHHIIH", 0x06054b50, 0, 0, len(central), len(central), cd_len, cd_off, 0))
    out.close()
    return shipped



def _stamp_problem():
    """Refuse a package whose build stamp does not name the commit the tree is on."""
    import subprocess
    raw = open(os.path.join(APP, "js", "build.js"), "r", encoding="utf-8").read()
    m = re.search(r'"commit":\s*"([^"]+)"', raw)
    if not m:
        sys.exit("build-wgt: js/build.js has no \"commit\" stamp")
    stamped = m.group(1)
    try:
        head = subprocess.check_output(["git", "-C", ROOT, "rev-parse", "--short", "HEAD"],
                                       stderr=subprocess.DEVNULL).decode().strip()
    except Exception:
        print("build-wgt: WARNING: git is not available here, so the build stamp %r cannot be checked against HEAD" % stamped)
        return
    if stamped != head:
        # the stamp names the code commit; the commit that carries the stamp is a child of it and changes
        # nothing but the stamp itself, so that one step is allowed and anything else is not
        try:
            changed = subprocess.check_output(["git", "-C", ROOT, "diff", "--name-only", stamped, "HEAD"],
                                              stderr=subprocess.DEVNULL).decode().split()
        except Exception:
            changed = None
        allowed = {"app/js/build.js", "app/js/app.bundle.js"}
        if changed is None or set(changed) - allowed:
            sys.exit("build-wgt: the build stamp is %r but the tree is on %r - the package would name a commit "
                     "it was not built from. Run: python3 tools/make-bundle.py && git add app/js/build.js "
                     "app/js/app.bundle.js && git commit -m 'build stamp: %s' && build again"
                     % (stamped, head, head))


def _manifest_version():
    raw = open(os.path.join(APP, "js", "build.js"), "r", encoding="utf-8").read()
    m = re.search(r'"version":\s*"([^"]+)"', raw)
    return m.group(1) if m else None


def _css_structure_problem():
    """v8.9.99: refuse to build a package whose CSS is structurally broken. v8.9.98 shipped
    .saver__hadith-b { never closed (custom.css:5046): the browser dropped every rule after it,
    636 lines including the whole new adhkar grid, and the adhkar page fell back to one column.
    An unclosed /* does the same. Both are silent at runtime, so they are checked here."""
    import glob
    for f in sorted(glob.glob(os.path.join(APP, "css", "*.css"))):
        raw = open(f, encoding="utf-8", errors="replace").read()
        i = raw.find("/*")
        while i >= 0:
            j = raw.find("*/", i + 2)
            if j < 0:
                return "%s:%d: unclosed /* comment - every rule after it is dropped" % (os.path.relpath(f, ROOT), raw.count("\n", 0, i) + 1)
            i = raw.find("/*", j + 2)
        clean = re.sub(r"/\*.*?\*/", lambda m: re.sub(r"[^\n]", " ", m.group(0)), raw, flags=re.S)
        depth = last_zero = 0
        for idx, line in enumerate(clean.split("\n"), 1):
            depth += line.count("{") - line.count("}")
            if depth < 0:
                return "%s:%d: extra } - the rules around it are dropped" % (os.path.relpath(f, ROOT), idx)
            if depth == 0:
                last_zero = idx
        if depth > 0:
            return "%s:%d: this rule is never closed (%d unclosed at end of file) - every rule after it is dropped" % (os.path.relpath(f, ROOT), last_zero + 1, depth)
    return None



def _minify_css(text):
    """Strip comments and layout only, never inside a string: a build-stage step, the source files
    keep their comments. 13 Dec 2026 (package size)."""
    out = []
    i, n = 0, len(text)
    quote = None
    while i < n:
        ch = text[i]
        if quote:
            out.append(ch)
            if ch == "\\" and i + 1 < n:
                out.append(text[i + 1]); i += 2; continue
            if ch == quote: quote = None
            i += 1; continue
        if ch in "\"'":
            quote = ch; out.append(ch); i += 1; continue
        if ch == "/" and i + 1 < n and text[i + 1] == "*":
            j = text.find("*/", i + 2)
            i = n if j < 0 else j + 2
            continue
        if ch in " \t\r\n":
            j = i
            while j < n and text[j] in " \t\r\n": j += 1
            out.append(" ")
            i = j; continue
        out.append(ch); i += 1
    return "".join(out)


def _minify_stage(stage):
    """Shrink the package without touching the sources: the bundle loses its comments and layout
    (terser, no renaming and no compression), every css file loses its comments and blank space.
    Returns (bundle_before, bundle_after, css_before, css_after)."""
    import glob, shutil
    bundle = os.path.join(stage, "js", "app.bundle.js")
    b0 = os.path.getsize(bundle)
    exe = os.path.join(ROOT, "node_modules", ".bin", "terser")
    if not os.path.isfile(exe):
        exe = shutil.which("terser")
    if exe:
        r = subprocess.run([exe, bundle, "--comments", "false", "-o", bundle],
                           stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        if r.returncode != 0:
            print("  minify: terser failed, bundle left as built - " + r.stderr.decode("utf-8", "replace")[:300])
    b1 = os.path.getsize(bundle)
    c0 = c1 = 0
    for f in sorted(glob.glob(os.path.join(stage, "css", "*.css"))):
        raw = open(f, encoding="utf-8", errors="replace").read()
        new = _minify_css(raw)
        c0 += len(raw.encode()); c1 += len(new.encode())
        if len(new.encode()) < len(raw.encode()):
            open(f, "w", encoding="utf-8", newline="\n").write(new)
    print("  minify: bundle %d -> %d, css %d -> %d" % (b0, b1, c0, c1))
    return b0, b1, c0, c1




# The build stamp inside js/build.js (commit, builtAt) is rewritten by tools/make-bundle.py after a commit, so the
# tree copy and the packaged copy legitimately differ by those two values and nothing else. Everything else in the
# file - the version, the script list, the image list - has to match, so the two stamp values are masked and the rest
# is compared as it is. Without this, running the test suite (which rebuilds the stamp) would make every package look
# like it came from a different tree.
_STAMP_FIELDS = (re.compile(rb'"commit":\s*"[0-9a-f]*"'), re.compile(rb'"builtAt":\s*"[^"]*"'))


def norm_bytes(data, rel):
    if rel == "js/build.js":
        for rx in _STAMP_FIELDS:
            data = rx.sub(b'"<stamp>"', data)
    return data


def src_hash(path, rel):
    with open(path, "rb") as f:
        return hashlib.sha256(norm_bytes(f.read(), rel)).hexdigest()


def _git(*args):
    try:
        return subprocess.check_output(["git", "-C", ROOT] + list(args), stderr=subprocess.DEVNULL).decode().strip()
    except Exception:
        return ""


def write_manifest(out, shipped):
    """Record, beside the package, what each shipped file was made from.

    A .sha256 only proves the file has not changed since it was hashed; it says nothing about which tree built it.
    A plain tree-vs-package diff cannot answer that either, because the package's CSS and bundle are minified at
    build time. So the build records both hashes for every file: the tree file it came from and the bytes that went
    into the package. tools/check-package-tree.py then proves package -> manifest -> tree, without re-running the
    minifier, and names any file whose two hashes differ without being listed as minified.
    """
    import json, datetime
    app_hashes, minified, entries = {}, [], {}
    for rel, (pkg_hash, pkg_norm) in shipped.items():
        src = os.path.join(APP, rel)
        h = src_hash(src, rel) if os.path.isfile(src) else None
        app_hashes[rel] = h
        entries[rel] = {"src_sha256": h, "pkg_sha256": pkg_hash, "pkg_norm_sha256": pkg_norm}
        if h is not None and h != pkg_norm:
            minified.append(rel)
    # round R2: the package this manifest describes was just written, so a tracked package shows up as a change and
    # would mark every honest build dirty. The state that matters is the SOURCE tree, and main() has already refused
    # to build unless that was clean - so the flag is read from the source files only, never from releases/.
    _st = [ln for ln in _git("status", "--porcelain").splitlines() if ln.strip() and "releases/" not in ln]
    dirty = bool(_st)
    # built_at is the package's own build stamp when it has one: a manifest written later for a package that is
    # already published must not claim the package was built at the moment the manifest was written.
    built_at = ""
    try:
        _raw = open(os.path.join(APP, "js", "build.js"), encoding="utf-8").read()
        _m = re.search(r'"builtAt":\s*"([^"]+)"', _raw)
        if _m:
            # build.js stamps the build machine's local time (no zone); the manifest is UTC like every other
            # timestamp it carries, so the zone is applied here instead of being assumed away
            _dt = datetime.datetime.fromisoformat(_m.group(1))
            built_at = _dt.astimezone(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    except Exception:
        built_at = ""
    now = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    data = {
        "version": _manifest_version(),
        "package": os.path.basename(out),
        "package_sha256": hashlib.sha256(open(out, "rb").read()).hexdigest(),
        "package_size": os.path.getsize(out),
        "commit": _git("rev-parse", "HEAD"),
        "tree_dirty": dirty,
        "built_at": built_at or now,
        "manifest_written": now,
        "minified": sorted(minified),
        "files": {rel: entries[rel] for rel in sorted(entries)},
    }
    with open(out + ".manifest.json", "w", encoding="utf-8", newline="\n") as f:
        json.dump(data, f, ensure_ascii=False, indent=1, sort_keys=True)
        f.write("\n")
    print("  manifest: %s.manifest.json (%d files, %d minified, commit %s%s)"
          % (os.path.basename(out), len(data["files"]), len(minified), (data["commit"] or "?")[:7],
             ", tree dirty" if dirty else ""))
    return data


def manifest_only(pkg):
    """Write the manifest for a package that already exists, without rebuilding it. Used to record a package that
    was built before the manifest existed; it never touches the package bytes."""
    import zipfile
    if not os.path.isfile(pkg):
        sys.exit("build-wgt: %s does not exist" % pkg)
    with zipfile.ZipFile(pkg) as z:
        shipped = {}
        for n in z.namelist():
            if n.endswith("/"):
                continue
            d = z.read(n)
            shipped[n] = (hashlib.sha256(d).hexdigest(), hashlib.sha256(norm_bytes(d, n)).hexdigest())
    write_manifest(pkg, shipped)
    return 0


def main():
    if len(sys.argv) > 1 and sys.argv[1] == "--manifest-only":
        if len(sys.argv) < 3:
            sys.exit("usage: build-wgt.py --manifest-only releases/abrar-v<version>.wgt")
        return manifest_only(sys.argv[2])
    cfg = open(os.path.join(APP, "config.xml"), encoding="utf-8").read()
    m = re.search(r'version="(\d+\.\d+\.\d+)"', cfg)
    if not m:
        sys.exit("build-wgt: no version in app/config.xml")
    version = m.group(1)
    # 1 Jan 2027 (round R2, the owner's order): a package built from a working tree that still had changes in it
    # recorded a commit that did not contain those changes - the manifest then names code the package was not built
    # from, and a release can no longer be reproduced. A clean tree only.
    _dirty = subprocess.run(["git", "status", "--porcelain"], cwd=ROOT, stdout=subprocess.PIPE, text=True).stdout.strip()
    if _dirty:
        sys.exit("build-wgt: the tree has uncommitted changes, so the package would not match the commit it names.\n"
                 "Commit them (or stash them) and build again. In the tree:\n  " +
                 "\n  ".join(_dirty.splitlines()[:12]))
    bad = _css_structure_problem()
    if bad:
        sys.exit("build-wgt: CSS is structurally broken, fix it before packaging - %s" % bad)
    # 13 Dec 2026 (review item 10): the package carries the commit it was built from (js/build.js
    # "commit"), and that stamp was always one commit behind - the bundle is stamped before the change
    # is committed, so the number named the parent. Refuse to build a package whose stamp does not name
    # the commit the tree is on: the fix is one command, and a build that names the wrong commit makes
    # every later report about "which build" unverifiable.
    _stamp_problem()
    mv = _manifest_version()
    if mv != version:
        sys.exit("build-wgt: js/build.js version %r does not match config.xml %r - the TV installer would refuse the package (wrong-version-in-package)" % (mv, version))
    if not os.path.isfile(os.path.join(APP, "config.xml")):
        sys.exit("build-wgt: app/config.xml is missing")
    # v8.9.121: the Quran font gate. Every font that draws Quran text is checked against the
    # text the app ships: a mark with a real advance is laid out as a standalone letter and
    # shows up as a blob in the line (that is what KFGQPC Uthmanic Hafs did with U+06DF,
    # 3,988 places). A font swap that breaks a mark fails the build instead of the screen.
    for _font in ("AmiriQuran.woff2",):
        _gate = subprocess.run([sys.executable, os.path.join(ROOT, "tools", "check-quran-font.py"),
                                os.path.join(APP, "fonts", _font)], cwd=ROOT,
                               stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
        if _gate.returncode != 0:
            sys.exit("build-wgt: the Quran font gate failed on %s\n%s" % (_font, _gate.stdout[-1500:]))
    print("  quran font gate: AmiriQuran passes")
    os.makedirs(RELEASES, exist_ok=True)
    out = os.path.join(RELEASES, "abrar-v%s.wgt" % version)
    # 13 Dec 2026 (package size): zip a staging copy whose bundle and css are stripped of comments and
    # layout, so the sources in app/ keep theirs. Nothing else in the stage is touched.
    import shutil, tempfile
    stage = tempfile.mkdtemp(prefix="wgt-stage-")
    try:
        shutil.copytree(APP, stage, dirs_exist_ok=True)
        _minify_stage(stage)
        shipped = zip_tree(stage, out)
    finally:
        shutil.rmtree(stage, ignore_errors=True)
    write_manifest(out, shipped)
    _bytes = open(out, "rb").read()
    _check_published(os.path.basename(out), _bytes)   # round R1: a shipped name never changes bytes
    digest = hashlib.sha256(_bytes).hexdigest()
    with open(out + ".sha256", "w", encoding="utf-8", newline="\n") as f:
        f.write("%s  %s\n" % (digest, os.path.basename(out)))
    print("wgt: %s" % out)
    print("  version %s, size %.1f MB, sha256 %s" % (version, os.path.getsize(out) / 1e6, digest))
    tracked = subprocess.run(["git", "ls-files", "--error-unmatch", os.path.relpath(out, ROOT)],
                             cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL).returncode == 0
    if not tracked:
        print("WARNING: %s is not committed to git. The TV updater reads the package and its .sha256" % os.path.basename(out))
        print("  from releases/ on main over raw.githubusercontent - commit BOTH files before announcing")
        print("  the update, or the TV stops at 'could not verify the file'. (v8.8.6 missed this step.)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
