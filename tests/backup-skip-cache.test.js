/* 13 Dec 2026 (panel, measured on the built app): opening the hadith screen writes apl.riyad.cache.<version>,
   3,000,533 characters of unpacked data. Neither the backup nor the IndexedDB mirror skipped it, so every
   snapshot was 3.1MB, apl.backups could never be written, and the daily backup failed with pack.saved=false
   while nothing said so. Measured after the fix: the same snapshot is 47,660 characters and saves.
   This test holds the two skip lists to that: a cache key is never part of a backup or a mirror pass. */
var fs = require("fs");
function ok(c, m) { if (!c) throw Error(m); }
function skipOf(file) {
    var s = fs.readFileSync(__dirname + "/../app/js/" + file, "utf8");
    var m = s.match(/var SKIP = (\/\^apl\\\.[^\n]*?\/);/);
    if (!m) throw Error("SKIP not found in " + file);
    return new Function("return " + m[1])();
}
var backups = skipOf("backup.js"), mirror = skipOf("idb-mirror.js");

/* the caches a screen can rebuild: never copied, never hashed */
["apl.riyad.cache.1.0.21", "apl.riyad.cache.1.0.22", "apl.riyad.cache.0"].forEach(function (k) {
    ok(backups.test(k), "the backup must skip " + k);
    ok(mirror.test(k), "the mirror must skip " + k);
});
/* and the user's own data is still carried */
["apl.prefs", "apl.city", "apl.tasbih.v1", "apl.sibha.v1", "apl.firstrun.city"].forEach(function (k) {
    ok(!backups.test(k), "the backup must keep " + k);
});
ok(backups.test("apl.backups"), "a backup never contains the backups");
ok(!mirror.test("apl.prefs"), "the mirror still mirrors prefs");
ok(backups.test("apl.riyad.cache.1.0.21.extra"), "the whole apl.riyad.cache.* family is skipped");
ok(!backups.test("other.riyad.cache.1"), "and only inside the apl namespace");

/* the stale-copy purge exists where the cache is written */
var riyad = fs.readFileSync(__dirname + "/../app/js/riyad.js", "utf8");
ok(/function dropOldCaches\(\)/.test(riyad) && /dropOldCaches\(\);/.test(riyad), "riyad.js drops the previous version's cache when it loads");
ok(/k !== CKEY/.test(riyad), "and never the cache it is about to use");

console.log("PASS: backup and mirror skip the hadith cache, keep the user's data, and an update drops the old cache");
