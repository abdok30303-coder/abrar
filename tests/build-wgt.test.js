/* node tests/build-wgt.test.js - the packaging tool itself is checked, not just the app.

   Two real faults reached a release candidate because nothing tested tools/build-wgt.py:
   a JS-style comment written into the Python file (the build stopped with a SyntaxError and no
   test noticed), and five EXCLUDE_NAMES entries naming files that are not in this repo at all.
   This checks that the tool parses and that every exclusion entry names something in the tree. */
"use strict";
var fs = require("fs"), path = require("path"), cp = require("child_process");
var ROOT = path.join(__dirname, "..");
var TOOL = path.join(ROOT, "tools", "build-wgt.py");
var fails = [];

/* 1. it parses. Same check as python3 -m py_compile, through compile() so no __pycache__ is left behind. */
try {
    cp.execFileSync("python3", ["-c",
        'compile(open(' + JSON.stringify(TOOL) + ',encoding="utf-8").read(),"build-wgt.py","exec")'],
        { cwd: ROOT, stdio: "pipe" });
} catch (e) {
    var err = ((e.stderr || "") + (e.stdout || "")).toString().split("\n").filter(Boolean).slice(0, 3).join(" | ");
    fails.push("tools/build-wgt.py does not parse: " + (err || e.message));
}

/* 2. every exclusion entry names a file that is actually there. A name for a file that does not
   exist cannot exclude anything; it only makes the list read as if those files were being shipped. */
var src = fs.readFileSync(TOOL, "utf8");
function setBody(name) {
    if (new RegExp(name + "\\s*=\\s*set\\(\\s*\\)").test(src)) return "";   /* set() is a valid empty set */
    var m = new RegExp(name + "\\s*=\\s*\\{([\\s\\S]*?)\\}").exec(src);
    return m ? m[1] : null;
}
function entries(body) {
    if (body === null) return null;
    body = body.replace(/#[^\n]*/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
    var out = [], re = /"([^"]+)"/g, m;
    while ((m = re.exec(body))) out.push(m[1]);
    return out;
}
function walk(dir, acc) {
    fs.readdirSync(dir, { withFileTypes: true }).forEach(function (d) {
        var p = path.join(dir, d.name);
        if (d.isDirectory()) walk(p, acc); else acc.push(p);
    });
    return acc;
}
var APP = path.join(ROOT, "app");
var files = walk(APP, []);

var names = entries(setBody("EXCLUDE_NAMES"));
if (names === null) fails.push("tools/build-wgt.py has no EXCLUDE_NAMES set to read");
else names.forEach(function (n) {
    var hit = files.filter(function (f) { return path.basename(f) === n; });
    if (!hit.length) fails.push("EXCLUDE_NAMES names " + n + ", which is not in app/ - a name that excludes nothing only misleads");
});

var paths = entries(setBody("EXCLUDE_PATHS"));
if (paths === null) fails.push("tools/build-wgt.py has no EXCLUDE_PATHS set to read");
else paths.forEach(function (p) {
    if (!fs.existsSync(path.join(APP, p))) fails.push("EXCLUDE_PATHS names " + p + ", which is not in app/");
});

/* 3. the notice that ships inside the package is the notice at the root of the repo. It used to live only at the
   root, so the package reached the store without it: the store sees the wgt, not the repository. */
try {
    var rootNotice = fs.readFileSync(path.join(ROOT, "NOTICE.md"), "utf8");
    var appNotice = fs.readFileSync(path.join(APP, "NOTICE.md"), "utf8");
    if (rootNotice !== appNotice) fails.push("app/NOTICE.md differs from NOTICE.md - the package would ship a different notice from the repo");
} catch (e) { fails.push("NOTICE.md or app/NOTICE.md is missing: " + e.message); }

if (fails.length) {
    fails.forEach(function (f) { console.log("FAIL build-wgt: " + f); });
    process.exit(1);
}
console.log("ok   build-wgt: parses, " + names.length + " exclusion names and " + paths.length +
    " exclusion paths all exist in app/, and app/NOTICE.md matches the root notice");
