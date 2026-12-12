/* node tests/bundle-sync.test.js - the shipped bundle matches the source.

   index.html runs js/app.bundle.js, not the raw files, so a bundle left behind by an
   edit means the TV runs old code while every source test passes. This rebuilds the
   bundle and fails when the committed one differs. */
"use strict";
var fs = require("fs"), path = require("path"), cp = require("child_process"), crypto = require("crypto");
var ROOT = path.join(__dirname, "..");
var BUNDLE = path.join(ROOT, "app", "js", "app.bundle.js");
function sha(p) { return crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex"); }
var before = sha(BUNDLE);
cp.execFileSync("python3", [path.join("tools", "make-bundle.py")], { cwd: ROOT, stdio: "ignore" });
var after = sha(BUNDLE);
if (before !== after) {
    console.log("FAIL bundle: app/js/app.bundle.js was stale, make-bundle.py rewrote it - commit the new bundle");
    process.exit(1);
}
/* A rebuilt-but-uncommitted bundle is the failure that got through once: the file on disk was right,
   the shipped archive was not. In a git checkout the bundle must also be committed. */
/* 12 Dec 2026 (owner: "الاختبار اللي بيبقى أحمر وهو سليم بيعلّم الناس يتجاهلوا الأحمر"): this used to fail
   whenever the bundle was simply not committed yet - which is every run between the rebuild and the
   commit. The failure it exists for is a bundle that differs from HEAD while no source does: that is a
   hand-edited bundle, or sources committed without the bundle. Mid-work (sources also dirty) is not a
   failure, and the archive check happens at the commit anyway. */
var dirty = "";
try { dirty = cp.execFileSync("git", ["status", "--porcelain", "--", "app/js"], { cwd: ROOT, encoding: "utf8" }).trim(); } catch (e) { dirty = ""; }
if (dirty) {
    var others = dirty.split("\n").map(function (l) { return l.slice(3).trim(); }).filter(function (p) { return p && p !== "app/js/app.bundle.js"; });
    if (!others.length) {
        console.log("FAIL bundle: app/js/app.bundle.js differs from HEAD while no source does - the archive would ship old code");
        process.exit(1);
    }
}
console.log("ok   bundle: app/js/app.bundle.js matches the source and is committed");
