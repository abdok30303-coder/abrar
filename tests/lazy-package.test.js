/* tests/lazy-package.test.js — every lazy module is really in the package.

   2 Jan 2027 (main, on package c83a783): js/quran.js was made lazy and the build left it OUT of the package
   entirely - app/js/quran.js was in the repo, the package's js/ had 34 files and no quran.js - so the mushaf
   answered «تعذّر تحميل جزء من التطبيق · quran.js» on a real TV. The cause: tools/bundle-only.txt still listed it
   (that list says "this module lives only inside the bundle"), so the packager skipped it while the bundle no
   longer contained it. lang-fr.js had the same shape once.

   The rule this file holds, for every path the app loads at runtime:
     - the path is named by APL.lazyLoad("js/x.js") or APL.loadFail.load(["js/x.js", ...]) in the sources;
     - it is either in js/build.js (so it is inside the bundle) or NOT in tools/bundle-only.txt (so it ships as its
       own file);
     - it exists in app/;
     - and, when the version's package has been built, it is really inside the .wgt.

   Run: node tests/lazy-package.test.js */
"use strict";
var fs = require("fs"), path = require("path");
var ROOT = path.join(__dirname, "..");
var APP = path.join(ROOT, "app");

var fails = 0, checks = 0;
function ok(cond, msg) { checks++; if (!cond) { fails++; console.log("FAIL " + msg); } }

/* 1. every lazy path the sources name */
var sources = fs.readdirSync(path.join(APP, "js")).filter(function (f) { return /\.js$/.test(f); });
var lazy = {};
sources.forEach(function (f) {
    var s = fs.readFileSync(path.join(APP, "js", f), "utf8");
    var re = /(?:APL\.lazyLoad|lazyLoad|loadFail\.load)\(\s*(\[[^\]]*\]|"(?:js\/[^"]+)")/g, m;
    while ((m = re.exec(s))) {
        var paths = (m[1].match(/js\/[A-Za-z0-9._-]+\.js/g) || []);
        paths.forEach(function (p) { lazy[p] = lazy[p] || []; if (lazy[p].indexOf(f) < 0) lazy[p].push(f); });
    }
});
var names = Object.keys(lazy).sort();
ok(names.length >= 8, "the scan found the lazy modules (" + names.length + ": " + names.join(", ") + ")");

/* 2. the manifest and the bundle-only list */
var build = fs.readFileSync(path.join(APP, "js", "build.js"), "utf8");
var only = fs.readFileSync(path.join(ROOT, "tools", "bundle-only.txt"), "utf8").split("\n")
    .map(function (l) { return l.trim(); }).filter(function (l) { return l && l.charAt(0) !== "#"; });
var inBundle = {}, onlySet = {};
(build.match(/"js\/[A-Za-z0-9._-]+\.js"/g) || []).forEach(function (q) { inBundle[q.replace(/"/g, "")] = true; });
only.forEach(function (p) { onlySet[p] = true; });

/* 2b. every line in bundle-only.txt must really be inside the bundle: a line that names a file the bundle no
   longer holds is a build error that ships a missing module (the c83a783 defect, one line long) */
only.forEach(function (p) {
    ok(!!inBundle[p], "tools/bundle-only.txt lists " + p + " as bundle-only, but js/build.js does not put it in the bundle - " +
        "the packager skips it and the bundle does not hold it, so the file is in neither");
});

names.forEach(function (p) {
    ok(fs.existsSync(path.join(APP, p)), p + " is loaded at runtime but does not exist in app/ (asked for by " + lazy[p].join(", ") + ")");
    var bundled = !!inBundle[p], onlyInBundle = !!onlySet[p];
    ok(bundled || !onlyInBundle, p + " is in tools/bundle-only.txt (so the packager skips it) but NOT in js/build.js - " +
        "it would be missing from the package, which is the c83a783 defect");
});

/* 3. and really inside the package, when it has been built */
var cfg = fs.readFileSync(path.join(APP, "config.xml"), "utf8");
var ver = (/<widget[^>]*version="([^"]+)"/.exec(cfg) || [])[1];
var wgt = ver ? path.join(ROOT, "releases", "abrar-v" + ver + ".wgt") : "";
if (wgt && fs.existsSync(wgt)) {
    var zlib = require("zlib");
    /* a zip is read with the central directory: name + method + sizes, then inflate what is deflated */
    var buf = fs.readFileSync(wgt);
    var eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
    var count = buf.readUInt16LE(eocd + 10), off = buf.readUInt32LE(eocd + 16), inside = {};
    for (var i = 0; i < count; i++) {
        if (buf.readUInt32LE(off) !== 0x02014b50) break;
        var nameLen = buf.readUInt16LE(off + 28), extraLen = buf.readUInt16LE(off + 30), comLen = buf.readUInt16LE(off + 32);
        inside[buf.toString("utf8", off + 46, off + 46 + nameLen)] = true;
        off += 46 + nameLen + extraLen + comLen;
    }
    ok(Object.keys(inside).length > 100, "the package's central directory was read (" + Object.keys(inside).length + " entries)");
    names.forEach(function (p) {
        if (inBundle[p]) { ok(!inside[p], p + " is in the bundle and also shipped as a file (the packager should skip it)"); return; }
        ok(!!inside[p], p + " is lazy and NOT inside releases/abrar-v" + ver + ".wgt - the screen would fail on a TV");
    });
} else {
    console.log("note: no package built for this version yet, so the package half of the check was skipped");
}

console.log((fails ? "FAIL " : "ok   ") + "lazy modules: " + (checks - fails) + "/" + checks +
    " checks - every runtime-loaded file is either bundled or shipped, and present in the package when it exists");
process.exit(fails ? 1 : 0);
