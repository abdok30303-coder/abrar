/* The package must be provably built from the tree it is published with.

   Owner's order, 29 Dec 2026: port the launcher's check-package-tree to Abrar, but through a manifest - Abrar's build
   minifies every css file and the bundle into a staging copy, so a byte-for-byte diff of package against tree is not
   possible (21 of 220 shipped files legitimately differ).

   What this test drives, through the real script and the real package in releases/:
     1. the package for the version in app/version.json passes (--current);
     2. one changed byte inside one shipped file is caught (and named);
     3. a tree file that is no longer the one the package was built from is caught;
     4. a package with no manifest is refused, not passed;
     5. a tree whose version is ahead of every package (unreleased work) passes with a note;
     6. a version with no package that is not ahead of the newest one is refused - a forgotten build must not pass.
   Before the script existed there was nothing to run, and every one of these was unanswerable.

   1 Jan 2027 (main): the test used to name releases/abrar-v1.0.90.wgt in full, so from the next release on it would
   have checked the previous package against the new tree and blocked the tag forever. The version now comes from
   app/version.json, and a missing package passes only while the tree is ahead of the last one.
*/
"use strict";
var assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path"),
    cp = require("child_process"), zlib = require("zlib");
var ROOT = path.join(__dirname, "..");
var CHECK = path.join(ROOT, "tools", "check-package-tree.py");
var RELEASES = path.join(ROOT, "releases");

/* The newest package in releases/ is the fixture for the refusals: they test the checker, not the version. */
function vkey(v) { return v.split(".").map(function (n) { return parseInt(n, 10) || 0; }); }
var packages = fs.readdirSync(RELEASES)
    .map(function (n) { return /^abrar-v(\d[0-9.]*)\.wgt$/.exec(n); })
    .filter(Boolean).map(function (m) { return m[1]; });
packages.sort(function (a, b) { var x = vkey(a), y = vkey(b); for (var i = 0; i < 3; i++) { if (x[i] !== y[i]) return x[i] - y[i]; } return 0; });
assert(packages.length > 0, "releases/ carries at least one package");
var PKG = path.join(RELEASES, "abrar-v" + packages[packages.length - 1] + ".wgt");
var MAN = PKG + ".manifest.json";

var fails = 0;
function ok(cond, msg) { if (!cond) { console.log("FAIL " + msg); fails++; } }
function run(pkg, man) {
    var args = [CHECK, pkg, path.join(ROOT, "app")];
    if (man) args.push("--manifest", man);
    var r = cp.spawnSync("python3", args, { encoding: "utf8" });
    return { code: r.status, out: (r.stdout || "") + (r.stderr || "") };
}

/* --current is the mode the suite uses: app/version.json decides which package is checked */
function runCurrent(app) {
    var r = cp.spawnSync("python3", [CHECK, "--current", app], { encoding: "utf8" });
    return { code: r.status, out: (r.stdout || "") + (r.stderr || "") };
}

function fixture(version, names) {
    var dir = fs.mkdtempSync(path.join(os.tmpdir(), "apcur-"));
    fs.mkdirSync(path.join(dir, "app"));
    fs.mkdirSync(path.join(dir, "releases"));
    fs.writeFileSync(path.join(dir, "app", "version.json"), JSON.stringify({ version: version }));
    names.forEach(function (n) { fs.writeFileSync(path.join(dir, "releases", n), "x"); });
    return dir;
}

assert(fs.existsSync(CHECK), "tools/check-package-tree.py exists");
assert(fs.existsSync(PKG) && fs.existsSync(MAN), "the published package and its manifest exist");

/* 1. the package the tree claims to be passes */
var good = runCurrent(path.join(ROOT, "app"));
ok(good.code === 0, "1: the package for this tree's version matches it - got: " + good.out.trim().split("\n")[0]);

var tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aptree-"));

/* 2. one changed byte inside one shipped file */
(function () {
    /* rewrite the package with js/build.js altered by one character, then keep the real manifest */
    var py = [
        "import sys, zipfile",
        "src, dst = sys.argv[1], sys.argv[2]",
        "zi = zipfile.ZipFile(src); zo = zipfile.ZipFile(dst, 'w', zipfile.ZIP_DEFLATED)",
        "for n in zi.namelist():",
        "    d = zi.read(n)",
        "    if n == 'js/build.js':",
        "        d = d.replace(b'\"custom\": true', b'\"custom\": false')",
        "    zo.writestr(n, d)",
        "zo.close()"
    ].join("\n");
    var tampered = path.join(tmp, "tampered.wgt");
    var w = cp.spawnSync("python3", ["-c", py, PKG, tampered], { encoding: "utf8" });
    assert(w.status === 0, "the tampered copy was written: " + (w.stderr || ""));
    fs.copyFileSync(MAN, tampered + ".manifest.json");
    var r = run(tampered, null);
    ok(r.code !== 0, "2: a changed byte in a shipped file is refused");
    ok(/js\/build\.js/.test(r.out), "2: the failure names the file that changed");
})();

/* 3. a tree file that is no longer the one the package was built from */
(function () {
    var man = JSON.parse(fs.readFileSync(MAN, "utf8"));
    man.files["css/custom.css"].src_sha256 = "0".repeat(64);
    var stale = path.join(tmp, "stale.manifest.json");
    fs.writeFileSync(stale, JSON.stringify(man, null, 1));
    var r = run(PKG, stale);
    ok(r.code !== 0, "3: a manifest whose source hash no longer matches the tree is refused");
    ok(/custom\.css/.test(r.out), "3: the failure names the tree file");
})();

/* 4. a package with no manifest is refused */
(function () {
    var lone = path.join(tmp, "lone.wgt");
    fs.copyFileSync(PKG, lone);
    var r = run(lone, null);
    ok(r.code !== 0, "4: a package with no manifest is refused");
    ok(/manifest/.test(r.out), "4: the message says the manifest is what is missing");
})();

/* 5. unreleased work: the tree's version is ahead of every package, so there is nothing to prove yet */
(function () {
    var dir = fixture("1.0.91", ["abrar-v1.0.90.wgt", "abrar-v1.0.90.wgt.sha256"]);
    var r = runCurrent(path.join(dir, "app"));
    ok(r.code === 0, "5: a version ahead of every package passes - got: " + r.out.trim());
    ok(/no package for 1\.0\.91 yet/.test(r.out), "5: and the note names the version it is waiting for");
    fs.rmSync(dir, { recursive: true, force: true });
})();

/* 6. a version whose package was never built is refused - a forgotten build must not pass the suite */
(function () {
    /* 6a: the version matches the newest package on record, but its .wgt is not there */
    var same = fixture("1.0.90", ["abrar-v1.0.90.wgt.sha256"]);
    var r1 = runCurrent(path.join(same, "app"));
    ok(r1.code !== 0, "6a: the version's own package missing while its .sha256 is here is refused");
    ok(/abrar-v1\.0\.90\.wgt does not exist/.test(r1.out), "6a: and the message names the file that is missing");
    fs.rmSync(same, { recursive: true, force: true });

    /* 6b: the tree is behind the newest package: this is not the tree being published */
    var behind = fixture("1.0.89", ["abrar-v1.0.90.wgt"]);
    var r2 = runCurrent(path.join(behind, "app"));
    ok(r2.code !== 0, "6b: a tree older than the newest package is refused");
    ok(/not newer than the last package/.test(r2.out), "6b: and the message says why");
    fs.rmSync(behind, { recursive: true, force: true });
})();

try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) {}
if (fails) process.exit(1);
/* round 83 (Claude): four ways the gate could still pass without verifying, or fail on a good tree */
(function () {
    var py = fs.readFileSync(path.join(ROOT, "tools", "check-package-tree.py"), "utf8");
    if (!/if not want:/.test(py) || !/has no normalised package hash recorded/.test(py)) throw Error("a manifest without pkg_norm_sha256 still skips the check");
    if (!/holds no files - nothing was verified/.test(py)) throw Error("an empty package can still read as OK");
    if (!/while len\(out\) > 1 and out\[-1\] == 0/.test(py)) throw Error("1.0.90.0 still compares as newer than 1.0.90");
    if (!/is not a manifest \(a JSON object was expected/.test(py)) throw Error("a manifest that is valid JSON but not an object still crashes");
})();

console.log("ok   check-package-tree: the version's own package is checked, a changed byte and a stale source are caught, a package without a manifest is refused, unreleased work says so, and a forgotten build fails");
