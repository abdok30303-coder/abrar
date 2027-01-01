#!/usr/bin/env python3
"""Proves a package was built from the tree it is being published with.

A .sha256 only proves the file has not changed since it was hashed; it says nothing about which tree built it, so a
package that does not correspond to the commit being published could go out and nobody could tell by eye. The
launcher's version of this script compares the package with the tree byte for byte. Abrar cannot: the build minifies
every css file and the bundle into a staging copy (tools/build-wgt.py, _minify_stage), so 21 of the 220 shipped files
legitimately differ from their sources.

So the build writes releases/<package>.manifest.json, which records for every shipped file the hash of the tree file it
came from and the hash of the bytes that went into the package. This script checks the chain:

    package bytes  ->  manifest.package_sha256   (the file is the one the manifest describes)
    package file   ->  manifest.files[p].pkg_sha256
    tree file      ->  manifest.files[p].src_sha256   (the source is still the one it was built from)
    every file whose two hashes differ is listed in manifest.minified, so an unexplained transform is a failure
    the set of files build-wgt would ship from this tree today is exactly the set in the manifest

Usage:
  python3 tools/check-package-tree.py releases/abrar-v1.0.90.wgt [app] [--manifest path]
  python3 tools/check-package-tree.py --current [app]     # the package this tree claims to be

--current is what the test suite runs. The version in app/version.json decides which package is checked, so a
release checks its own package instead of the previous one. When no package exists for that version the answer
depends on where the tree stands: ahead of every package in releases/ is unreleased work and says so; not ahead
means the package for this version was never built, and that fails.
"""
import hashlib
import importlib.util
import json
import os
import re
import sys
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def _builder():
    """tools/build-wgt.py, imported for its exclusion rules - one list, not a second copy of it."""
    path = os.path.join(ROOT, "tools", "build-wgt.py")
    spec = importlib.util.spec_from_file_location("abrar_build_wgt", path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def sha256_file(path):
    with open(path, "rb") as f:
        return hashlib.sha256(f.read()).hexdigest()


def shippable(app, builder):
    out = set()
    for dirpath, _dirnames, filenames in os.walk(app):
        for name in filenames:
            rel = os.path.relpath(os.path.join(dirpath, name), app).replace(os.sep, "/")
            if not builder._skip(rel):
                out.add(rel)
    return out


def version_key(v):
    """"1.0.90" -> (1, 0, 90), so 1.0.90 sorts above 1.0.9 (a string compare puts 1.0.9 last)."""
    out = []
    for part in str(v).split("."):
        digits = "".join(ch for ch in part if ch.isdigit())
        out.append(int(digits) if digits else 0)
    # round 83 (Claude): 1.0.90.0 and 1.0.90 are the same version, but a tuple compare said the first was newer, so a
    # tree whose version has a trailing zero looked "unreleased" while its package sat right there
    while len(out) > 1 and out[-1] == 0:
        out.pop()
    return tuple(out)


def current_package(app):
    """The package the tree claims to be, or None when the tree is ahead of every package (unreleased work).

    A version whose package is missing while an equal or newer package is already in releases/ is a package that
    was never built: that is a failure, not a pass, or a forgotten build would go through the suite unnoticed.
    """
    version_file = os.path.join(app, "version.json")
    if not os.path.isfile(version_file):
        sys.exit("check-package-tree: %s does not exist" % version_file)
    with open(version_file, encoding="utf-8") as f:
        version = str(json.load(f).get("version") or "")
    if not version:
        sys.exit("check-package-tree: %s carries no version" % version_file)
    rel = os.path.join(os.path.dirname(os.path.abspath(app)), "releases")
    known = set()
    if os.path.isdir(rel):
        for name in os.listdir(rel):
            m = re.match(r"^abrar-v(\d[0-9.]*)\.wgt", name)
            if m:
                known.add(m.group(1))
    pkg = os.path.join(rel, "abrar-v%s.wgt" % version)
    if os.path.isfile(pkg):
        # round R1 (the owner's order): the file NAME and the version INSIDE the package are two different claims.
        # A package called 1.0.93 that carries config.xml 1.0.92 installs as 1.0.92 and the TV then refuses it as a
        # downgrade, so the name alone proves nothing.
        try:
            with zipfile.ZipFile(pkg) as z:
                cfg = z.read("config.xml").decode("utf-8", "ignore")
        except (zipfile.BadZipFile, KeyError) as e:
            sys.exit("check-package-tree: %s cannot be read as a package (%s)" % (pkg, e))
        m = re.search(r'<widget[^>]*\bversion="([^"]+)"', cfg)
        if not m:
            sys.exit("check-package-tree: %s carries no widget version in config.xml" % pkg)
        if m.group(1) != version:
            sys.exit("check-package-tree: %s is named for %s but its config.xml says %s - the TV installs what the "
                     "manifest says, not what the file is called" % (pkg, version, m.group(1)))
        return pkg
    newest = max(known, key=version_key) if known else ""
    if not known or version_key(version) > version_key(newest):
        print("check-package-tree: no package for %s yet - the tree is ahead of the last package (%s), nothing to prove"
              % (version, newest or "none"))
        return None
    sys.exit("check-package-tree: releases/abrar-v%s.wgt does not exist, and %s is not newer than the last package "
             "(%s) - build the package for this version before it is published" % (version, version, newest))


def main(argv):
    args = [a for a in argv[1:]]
    manifest_path = None
    if "--manifest" in args:
        i = args.index("--manifest")
        if i + 1 >= len(args):
            sys.exit("check-package-tree: --manifest needs a path after it")
        manifest_path = args[i + 1]
        del args[i:i + 2]
    if "--current" in args:
        del args[args.index("--current")]
        app = args[0] if args else os.path.join(ROOT, "app")
        pkg = current_package(app)
        if pkg is None:
            return 0
    else:
        if not args:
            sys.exit("usage: check-package-tree.py <package.wgt> [app-dir] [--manifest path]")
        pkg = args[0]
        app = args[1] if len(args) > 1 else os.path.join(ROOT, "app")
    manifest_path = manifest_path or (pkg + ".manifest.json")

    if not os.path.isfile(pkg):
        sys.exit("check-package-tree: %s does not exist" % pkg)
    if not os.path.isfile(manifest_path):
        sys.exit("check-package-tree: %s is missing - the build writes it (tools/build-wgt.py). "
                 "A package without it cannot be tied to a tree." % manifest_path)
    if not os.path.isdir(app):
        sys.exit("check-package-tree: %s is not a directory - there is no tree to compare the package with" % app)
    with open(manifest_path, encoding="utf-8") as f:
        try:
            man = json.load(f)
        except ValueError as e:
            sys.exit("check-package-tree: %s is not valid JSON: %s" % (manifest_path, e))
    if not isinstance(man, dict):
        sys.exit("check-package-tree: %s is not a manifest (a JSON object was expected, %s found)"
                 % (manifest_path, type(man).__name__))

    problems = []

    got_pkg_hash = sha256_file(pkg)
    if man.get("package_sha256") != got_pkg_hash:
        problems.append("the package is %s, the manifest says %s" % (got_pkg_hash[:16], str(man.get("package_sha256"))[:16]))
    if man.get("package_size") != os.path.getsize(pkg):
        problems.append("the package is %d bytes, the manifest says %s" % (os.path.getsize(pkg), man.get("package_size")))

    try:
        z = zipfile.ZipFile(pkg)
    except zipfile.BadZipFile as e:
        sys.exit("check-package-tree: %s is not a readable package: %s" % (pkg, e))
    with z:
        names = [n for n in z.namelist() if not n.endswith("/")]
        if len(names) != len(set(names)):
            dupes = sorted({n for n in names if names.count(n) > 1})
            sys.exit("check-package-tree: the package holds the same file twice (%s) - one of them would be hidden"
                     % ", ".join(dupes[:5]))
        if not names:
            sys.exit("check-package-tree: %s holds no files - nothing was verified" % pkg)
        inside = {n: hashlib.sha256(z.read(n)).hexdigest() for n in names}
        inside_bytes = {n: z.read(n) for n in names}
    files = man.get("files") or {}
    minified = set(man.get("minified") or [])

    for rel in sorted(inside):
        if rel not in files:
            problems.append("%s is in the package and not in the manifest" % rel)
            continue
        if not isinstance(files[rel], dict):
            problems.append("%s has no usable record in the manifest" % rel)
            continue
        if files[rel].get("pkg_sha256") != inside[rel]:
            problems.append("%s in the package is not the file the manifest recorded" % rel)
    for rel in sorted(files):
        if rel not in inside:
            problems.append("%s is in the manifest and not in the package" % rel)

    builder = _builder()
    # 1 Jan 2027 (review round 6, ChatGPT): the normalised package hash was read from the manifest and never checked
    # against the package itself, so a manifest could carry any value there. It is recomputed here.
    for rel in sorted(files):
        if not isinstance(files[rel], dict):
            continue
        want = files[rel].get("pkg_norm_sha256")
        got = hashlib.sha256(builder.norm_bytes(inside_bytes.get(rel, b""), rel)).hexdigest()
        if not want:
            # round 83 (Claude): a manifest that simply left the field out skipped this check AND the "identical to its
            # source" one for a minified file - two checks bypassed by an omission
            problems.append("%s has no normalised package hash recorded" % rel)
        elif want != got:
            problems.append("%s: the manifest's normalised package hash is not the package's" % rel)

    for rel in sorted(files):
        src = os.path.join(app, rel)
        want = files[rel].get("src_sha256")
        if want is None:
            problems.append("%s has no source recorded" % rel)
            continue
        if not os.path.isfile(src):
            problems.append("%s is in the package and not in %s" % (rel, os.path.basename(app)))
            continue
        with open(src, "rb") as f:
            got = hashlib.sha256(builder.norm_bytes(f.read(), rel)).hexdigest()
        if got != want:
            problems.append("%s: the tree file is not the one the package was built from" % rel)
        if got != files[rel].get("pkg_norm_sha256") and rel not in minified:
            problems.append("%s differs from its source but is not listed as minified" % rel)

    if os.path.isdir(app):
        want_set = shippable(app, builder)
        for rel in sorted(want_set - set(files)):
            problems.append("%s is in the tree and not in the package - rebuild it" % rel)
        for rel in sorted(set(files) - want_set):
            problems.append("%s is in the package and the build would not ship it now" % rel)

    # 1 Jan 2027: a file listed as minified must be one that really differs, and must exist in the package
    for rel in sorted(minified):
        if rel not in files:
            problems.append("%s is listed as minified and is not in the package" % rel)
        elif isinstance(files[rel], dict) and files[rel].get("src_sha256") == files[rel].get("pkg_norm_sha256"):
            problems.append("%s is listed as minified and is identical to its source" % rel)

    if problems:
        print("check-package-tree: the package does not match %s:" % os.path.basename(app))
        for p in problems[:20]:
            print("  " + p)
        if len(problems) > 20:
            print("  ... and %d more" % (len(problems) - 20))
        return 1
    print("check-package-tree: OK, %d files match the tree (%d minified at build), package %s"
          % (len(inside), len(minified), got_pkg_hash[:12]))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
