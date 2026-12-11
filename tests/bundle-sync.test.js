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
console.log("ok   bundle: app/js/app.bundle.js matches the source");
