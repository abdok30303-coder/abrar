/* The package must be provably built from the tree it is published with.

   Owner's order, 29 Dec 2026: port the launcher's check-package-tree to Abrar, but through a manifest - Abrar's build
   minifies every css file and the bundle into a staging copy, so a byte-for-byte diff of package against tree is not
   possible (21 of 220 shipped files legitimately differ).

   What this test drives, through the real script and the real package in releases/:
     1. the package that was published passes;
     2. one changed byte inside one shipped file is caught (and named);
     3. a tree file that is no longer the one the package was built from is caught;
     4. a package with no manifest is refused, not passed.
   Before the script existed there was nothing to run, and every one of these four was unanswerable.
*/
"use strict";
var assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path"),
    cp = require("child_process"), zlib = require("zlib");
var ROOT = path.join(__dirname, "..");
var PKG = path.join(ROOT, "releases", "abrar-v1.0.90.wgt");
var MAN = PKG + ".manifest.json";
var CHECK = path.join(ROOT, "tools", "check-package-tree.py");

var fails = 0;
function ok(cond, msg) { if (!cond) { console.log("FAIL " + msg); fails++; } }
function run(pkg, man) {
    var args = [CHECK, pkg, path.join(ROOT, "app")];
    if (man) args.push("--manifest", man);
    var r = cp.spawnSync("python3", args, { encoding: "utf8" });
    return { code: r.status, out: (r.stdout || "") + (r.stderr || "") };
}

assert(fs.existsSync(CHECK), "tools/check-package-tree.py exists");
assert(fs.existsSync(PKG) && fs.existsSync(MAN), "the published package and its manifest exist");

/* 1. the published package passes */
var good = run(PKG, null);
ok(good.code === 0, "1: the published package matches its tree - got: " + good.out.trim().split("\n")[0]);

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

try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) {}
if (fails) process.exit(1);
console.log("ok   check-package-tree: the published package matches its tree, a changed byte and a stale source are both caught, a package without a manifest is refused");
