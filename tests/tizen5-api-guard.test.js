/* tests/tizen5-api-guard.test.js - the Tizen 5.0 platform-API ratchet (round 55).

   Owner, 12 Dec 2026: the app must run on Tizen 5.0+. Any API or property that needs 6.0 or newer is
   banned unless it is behind an existence check (if (tizen.xxx)) with a 5.0 fallback. The list of
   platform namespaces the app touches is therefore frozen here: a new namespace fails the build until
   someone has checked its minimum version against the Tizen 5.0 reference and guarded it.

   b2bapis is banned outright: it needs a partner profile the app does not have, and the owner's rule
   names it explicitly.

   The known list lives in tests/tizen5-api.known.txt, one namespace per line, and may only shrink.
*/
"use strict";
var fs = require("fs"), path = require("path"), assert = require("assert");
var dir = path.join(__dirname, "..", "app", "js");
var known = fs.readFileSync(path.join(__dirname, "tizen5-api.known.txt"), "utf8")
    .split("\n")
    .map(function (l) { return l.split("\t")[0].trim(); })
    .filter(function (l) { return /^(tizen|webapis|b2bapis)\.[a-zA-Z]+$/.test(l); });
var knownSet = {};
known.forEach(function (k) { knownSet[k] = 1; });

var found = {}, b2b = [];
fs.readdirSync(dir).forEach(function (f) {
    if (!/\.js$/.test(f) || f === "app.bundle.js") return;
    var src = fs.readFileSync(path.join(dir, f), "utf8");
    var m;
    var reW = /webapis\.([a-zA-Z]+)/g;
    while ((m = reW.exec(src))) found["webapis." + m[1]] = (found["webapis." + m[1]] || 0) + 1;
    var reT = /tizen\.([a-zA-Z]+)\.[a-zA-Z]+/g;
    while ((m = reT.exec(src))) found["tizen." + m[1]] = (found["tizen." + m[1]] || 0) + 1;
    if (/b2bapis/.test(src)) b2b.push(f);
});

assert.deepStrictEqual(b2b, [], "b2bapis needs a partner profile and is banned: " + b2b.join(", "));

var fresh = Object.keys(found).filter(function (k) { return !knownSet[k]; });
assert.deepStrictEqual(fresh, [], "new platform namespace(s) - check the minimum Tizen version and guard it: " + fresh.join(", "));

var stale = known.filter(function (k) { return !found[k]; });
if (stale.length) console.log("tizen5: known entries no longer used (delete them): " + stale.join(", "));
console.log("tizen5 api guard: " + Object.keys(found).length + " platform namespaces, all frozen, 0 b2bapis, 0 new");
