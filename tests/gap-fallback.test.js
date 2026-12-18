/* tests/gap-fallback.test.js - the Tizen 6.0 flex-gap fallback is generated, in sync, and inert everywhere else.

   Chromium 76 (Tizen 6.0 sets) has no flex `gap`. app/css/gap-fallback.css rewrites every gap as a margin, scoped to
   html.no-flex-gap, which the boot measurement in index.html sets only when a real flex row measures zero. This test
   keeps the generated file from going stale silently, and keeps the switch and the link in place.
*/
"use strict";
var cp = require("child_process"), fs = require("fs"), path = require("path");
var root = path.join(__dirname, "..");
function fail(m) { console.log("FAIL gap fallback: " + m); process.exit(1); }
var r = cp.spawnSync("python3", [path.join(root, "tools", "gap-fallback.py"), "--check"], { encoding: "utf8" });
if (r.error && r.error.code === "ENOENT") { console.log("skip gap fallback: no python3 here"); process.exit(0); }
if (r.status !== 0) fail("the generated css is out of date: " + String(r.stdout || "").trim() + String(r.stderr || "").trim());
var css = fs.readFileSync(path.join(root, "app", "css", "gap-fallback.css"), "utf8");
if (!/html\.no-flex-gap /.test(css)) fail("the rules must be scoped to html.no-flex-gap");
if (/html\.no-flexgap /.test(css)) fail("a rule still uses the old class name (html.no-flexgap)");
if (!/> \* \+ \* \{ margin-(inline|block)-start:/.test(css)) fail("no margin rule in the generated file");
var idx = fs.readFileSync(path.join(root, "app", "index.html"), "utf8");
if (idx.indexOf("css/gap-fallback.css") < 0) fail("index.html does not link the generated file");
if (!/noflexgap=1/.test(idx)) fail("index.html has no ?noflexgap=1 switch");
if (!/classList\.add\("no-flex-gap"\)/.test(idx)) fail("index.html never sets no-flex-gap");
console.log("ok   gap fallback: generated file in sync, scoped to html.no-flex-gap, linked, with the ?noflexgap=1 switch");
