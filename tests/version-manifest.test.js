/* v8.9.108: app/version.json carries a copy of the script list for anyone reading the repo.
   It had drifted (73 of 82 entries, different order). js/build.js is the one manifest;
   tools/make-bundle.py syncs the copy on every build, and this test fails if it slips again. */
var fs = require("fs"), path = require("path"), assert = require("assert");
var app = path.join(__dirname, "..", "app");
var build = fs.readFileSync(path.join(app, "js", "build.js"), "utf8");
var m = /"scripts"\s*:\s*\[(.*?)\]/s.exec(build);
assert.ok(m, "no scripts array in js/build.js");
var want = (m[1].match(/"[^"]+"/g) || []).map(function (s) { return s.slice(1, -1); });
assert.ok(want.length > 50, "build.js lists " + want.length + " scripts");
var cfg = fs.readFileSync(path.join(app, "config.xml"), "utf8");
var cfgVer = /id="[^"]+"\s+version="([^"]+)"/.exec(cfg)[1];   /* the widget's own version, not the XML declaration */
var vj = JSON.parse(fs.readFileSync(path.join(app, "version.json"), "utf8"));
assert.strictEqual(vj.version, cfgVer, "version.json version must match config.xml");
assert.deepStrictEqual(vj.scripts, want, "version.json scripts must equal js/build.js");
/* every listed script must exist, and the bundle must hold it */
var bundle = fs.readFileSync(path.join(app, "js", "app.bundle.js"), "utf8");
want.forEach(function (rel) {
    assert.ok(fs.existsSync(path.join(app, rel)), "missing script " + rel);
    assert.ok(bundle.indexOf("/* === " + rel + " === */") >= 0, "not in the bundle: " + rel);
});

/* the Settings footer prints the version, and it must read it from the same manifest the package is
   built with - a number typed into the screen would drift from config.xml the first time it is bumped */
var settingsJs = fs.readFileSync(path.join(app, "js", "abrar-settings.js"), "utf8");
var vfn = /function version\(\) \{([\s\S]{0,200}?)\n    \}/.exec(settingsJs);
assert.ok(vfn, "abrar-settings.js has no version()");
assert.ok(/APL_BUILD && global\.APL_BUILD\.version|APL_BUILD\.version/.test(vfn[1]),
    "the Settings footer does not read APL_BUILD.version: " + vfn[1].slice(0, 120));
/* the only literal allowed is version()'s own fallback for a missing manifest */
var withoutFn = settingsJs.replace(vfn[0], "");
assert.ok(!/["']\d+\.\d+\.\d+["']/.test(withoutFn.replace(/\/\*[\s\S]*?\*\//g, "")),
    "abrar-settings.js carries a hard-coded version number outside version()");

console.log("version-manifest: ok (" + want.length + " scripts)");
