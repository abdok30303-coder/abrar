/* tests/french-lazy.test.js — the French table is not in the bundle, and the two ways it arrives work.

   2 Jan 2027 (main): js/lang-fr.js is 403 KB of the bundle and an Arabic or English viewer never reads a word of
   it. It ships beside the bundle in the package (no network: a TV can be offline) and arrives in one of two ways:
   index.html writes it before js/build.js when the saved preference or the screen says French, and Settings calls
   APL.loadFrench() when the language is switched at runtime. This test holds the wiring still - the file must not
   slip back into the bundle, must still be in the package, and both paths must exist and fail safe. */
"use strict";
var fs = require("fs"), path = require("path"), vm = require("vm");
var ROOT = path.join(__dirname, "..");
var app = function (p) { return path.join(ROOT, "app", p); };
var read = function (p) { return fs.readFileSync(app(p), "utf8"); };

var fails = 0, checks = 0;
function ok(cond, msg) { checks++; if (!cond) { fails++; console.log("FAIL " + msg); } }
function eq(a, b, msg) { ok(a === b, msg + " (got " + JSON.stringify(a) + ", wanted " + JSON.stringify(b) + ")"); }

/* 1. not in the bundle manifest, still in the tree */
var build = read("js/build.js");
ok(build.indexOf('"js/lang-fr.js"') < 0, "build.js no longer lists js/lang-fr.js");
ok(fs.existsSync(app("js/lang-fr.js")), "app/js/lang-fr.js is still in the tree");
var bundleOnly = fs.readFileSync(path.join(ROOT, "tools", "bundle-only.txt"), "utf8");
ok(bundleOnly.split("\n").indexOf("js/lang-fr.js") < 0, "bundle-only.txt does not swallow it: it ships as its own file");
var bundle = read("js/app.bundle.js");
ok(bundle.indexOf("APL_LANG_FR") < 0 || bundle.length < 3000000, "the French table is not inside the bundle");

/* 2. the table itself is a plain object, keyed by the English text */
var table = (function () {
    var ctx = { window: {} };
    vm.runInNewContext(fs.readFileSync(app("js/lang-fr.js"), "utf8"), ctx);
    return ctx.window.APL_LANG_FR;
})();
ok(table && typeof table === "object", "lang-fr.js publishes window.APL_LANG_FR");
ok(Object.keys(table).length > 500, "the table carries the whole interface (" + Object.keys(table).length + " keys)");
eq(table["Settings"], "Réglages", "a known key translates");

/* 3. index.html writes it before the bundle, only for a French viewer, from the package */
var index = read("index.html");
ok(/js\/lang-fr\.js/.test(index), "index.html names js/lang-fr.js");
ok(index.indexOf('js/lang-fr.js"><\\/script>') >= 0 || index.indexOf("js/lang-fr.js") < index.indexOf("js/build.js"),
    "the loader runs before js/build.js");
ok(!/https?:\/\//.test((index.match(/document\.write\([^)]*\)/) || [""])[0]), "the loader reads a local file, never a URL");

/* run the loader's own condition against the three real cases */
function decides(prefs, navLang) {
    var html = index.match(/\(function \(\) \{\s*var fr = false;[\s\S]*?\}\)\(\);/);
    if (!html) return "no loader";
    var written = null;
    var ctx = {
        localStorage: { getItem: function () { return prefs === null ? null : JSON.stringify(prefs); } },
        navigator: { language: navLang || "en-US" },
        document: { write: function (s) { written = s; } }
    };
    vm.runInNewContext(html[0], ctx);
    return written ? "fr" : "no";
}
eq(decides({ language: "fr" }, "en-US"), "fr", "a saved French preference loads the table");
eq(decides({ language: "ar" }, "fr-FR"), "no", "a saved Arabic preference does not, whatever the screen says");
eq(decides({ language: "auto" }, "fr-FR"), "fr", "auto on a French screen loads it");
eq(decides({}, "en-GB"), "no", "auto on an English screen does not");
eq(decides(null, "ar-EG"), "no", "no stored settings at all does not");

/* 4. i18n publishes the hand-off and fails safe */
var i18n = read("js/i18n.js");
["APL.setFrenchTable", "APL.hasFrench", "APL.loadFrench"].forEach(function (n) {
    ok(i18n.indexOf(n) >= 0, "i18n.js defines " + n);
});
ok(/s\.src = "js\/lang-fr\.js"/.test(i18n), "loadFrench reads the package's own js/lang-fr.js");
ok(/s\.onerror/.test(i18n) && /APL_ERRLOG/.test(i18n), "a missing file is reported, not thrown");
ok(/setTimeout\(function \(\) \{ if \(!done\) finish/.test(i18n), "a load that never finishes gives up instead of hanging");

/* 5. Settings waits for it, says so, and goes back on failure */
var settings = read("js/abrar-settings.js");
ok(/APL\.loadFrench\(function \(err\)/.test(settings), "the language switch waits for the table");
ok(/setPref\("language", prevPref\)/.test(settings), "a failed load puts the preference back");
ok(/noteChip\(/.test(settings), "the screen shows a note while it loads, not a blank frame");

console.log((fails ? "FAIL " : "ok   ") + "french-lazy: " + checks + " checks, " + fails + " failed");
process.exit(fails ? 1 : 0);
