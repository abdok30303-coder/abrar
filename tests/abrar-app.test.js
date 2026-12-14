/* node tests/abrar-app.test.js - Abrar is an app, not a launcher: the Home Screen is
   Abrar's own features, nothing enumerates or launches the TV's apps, and the package
   carries no home-screen role, no background service and no root-only privilege. */
"use strict";
var fs = require("fs"), path = require("path"), assert = require("assert");
var root = path.join(__dirname, ".."), app = path.join(root, "app");
function rd(p) { return fs.readFileSync(path.join(app, p), "utf8"); }

var cfg = rd("config.xml");
assert.ok(/id="abrarsalah\.Abrar"/.test(cfg), "package id is Abrar's own");
assert.ok(!/<tizen:service/.test(cfg), "no background service");
assert.ok(!/on-boot/.test(cfg), "no boot hook");
assert.ok(!/privilege\/system"/.test(cfg), "no http://tizen.org/privilege/system");
assert.ok(!/bluetooth/.test(cfg), "no bluetooth privileges");
/* 14 Dec 2026 (owner): 6.0 is the floor - Filter Effects Level 2 lists backdrop-filter as Yes from 6.0 and
   No on 5.5 and 5.0, so the glass this app is built on does not run on 5.x. */
assert.ok(/required_version="6.0"/.test(cfg), "Tizen 6.0+");

var L = rd("js/shell-widgets.js");
var ids = (L.match(/id: "abrar\.[a-z]+"/g) || []).map(function (s) { return s.slice(5, -1); });
["abrar.prayer", "abrar.mushaf", "abrar.listen", "abrar.radio", "abrar.adhkar", "abrar.tasbih", "abrar.tasks", "abrar.khatma", "abrar.backup", "abrar.settings"]
    .forEach(function (id) { assert.ok(ids.indexOf(id) >= 0, "Home tile " + id); });
var virt = L.slice(L.indexOf("function virtualApps() {"), L.indexOf("function buildList(list) {"));
assert.ok(!/apl\.tizentube|apl\.sources|apl\.samsunghome|apl\.kids/.test(virt), "no launcher-only tiles on the Home Screen");
assert.ok(!/APL\.folders\.all\(\)\.map/.test(L.slice(L.indexOf("function buildList(list) {"), L.indexOf("var pkgTimer = null;"))), "no folders on the Home Screen");
assert.ok(!/APL\.autoArt\.run/.test(L), "no artwork search at boot");

var A = rd("js/apps.js");
assert.ok(!/tizen\.application\.getAppsContext|tizen\.application\.launch/.test(A), "apps.js launches nothing");
assert.ok(/loadApps = function \(\) \{ return Promise\.resolve\(\[\]\)/.test(A), "no app enumeration");

var S = rd("js/sources.js");
assert.ok(!/tvinputdevice|getSourceList|input_source|appcontrol/i.test(S), "no HDMI source code");

assert.ok(!fs.existsSync(path.join(app, "bridge")), "no bridge service folder");
assert.ok(!fs.existsSync(path.join(app, "native")), "no native helper folder");

var U = rd("js/updater.js");
/* v1.0.3 (owner): the updater may READ app/version.json to say «a new version is available». It still
   downloads no package and asks no root: no releases/ path, no .wgt, no Vetro, no shell. */
assert.ok(!/\.wgt|Vetro|sys\.exec/.test(U), "updater downloads nothing and asks no root");
assert.ok(/raw\.githubusercontent\.com\/[^"\n]*\/app\/version\.json/.test(U), "the version check reads app/version.json");

console.log("abrar-app: ok (10 Home tiles, no launcher role, no root, no service, no self-update)");
