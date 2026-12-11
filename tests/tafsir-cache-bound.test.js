/* tests/tafsir-cache-bound.test.js — the two tafsir caches are bounded.
   AI round 1 (Gemini, package weight and memory): both caches kept every surah read in the
   session. The Arabic tafsir is 8 MB across 114 files and the English one 1.1 MB, so a reader
   going through the mushaf accumulated all of it in a webview that cannot give memory back. */
"use strict";
var assert = require("assert");
var fs = require("fs");
var path = require("path");

var src = fs.readFileSync(path.join(__dirname, "..", "app", "js", "quran.js"), "utf8");

/* no cache is written outside the bounded setter */
var bare = src.match(/\b(?:tfCache|enTfCache)\s*\[[^\]]+\]\s*=(?!=)/g) || [];
assert.equal(bare.length, 0, "a tafsir cache is written outside tfCachePut: " + bare.join(", "));

assert.ok(/var TF_CACHE_MAX\s*=\s*4;/.test(src), "TF_CACHE_MAX is missing");
assert.ok(/tfCachePut\(tfCache, tfCacheOrder, s, d\)/.test(src), "the Arabic tafsir write is not bounded");
assert.ok(/tfCachePut\(enTfCache, enTfCacheOrder, n, d\)/.test(src), "the English tafsir write is not bounded");
assert.ok(/tfCache = \{\}; tfCacheOrder = \[\];/.test(src), "the teardown leaves the order array behind");

/* behaviour: lift tfCachePut out of the source and run it */
var m = src.match(/var TF_CACHE_MAX = (\d+);\s*function tfCachePut\(cache, order, key, value\) \{[\s\S]*?\n    \}/);
assert.ok(m, "tfCachePut was not found in quran.js");
var cap = +m[1];
var put = new Function(m[0] + "\nreturn tfCachePut;")();

var cache = {}, order = [];
for (var i = 1; i <= 10; i++) put(cache, order, i, { ayahs: i });
assert.equal(order.length, cap, "the order array grew past the cap: " + order.length);
assert.equal(Object.keys(cache).length, cap, "the cache grew past the cap: " + Object.keys(cache).length);
assert.deepEqual(order, [7, 8, 9, 10], "the newest surahs must be the ones kept: " + order.join(","));

/* re-reading a surah already in the cache makes it the newest, and never duplicates it */
put(cache, order, 8, { ayahs: 8 });
assert.deepEqual(order, [7, 9, 10, 8], "a re-read surah must move to the newest slot: " + order.join(","));
assert.equal(Object.keys(cache).length, cap, "a re-read surah duplicated itself");

/* the value kept is the newest one written for that surah */
put(cache, order, 8, { ayahs: 88 });
assert.equal(cache[8].ayahs, 88, "the newer text did not replace the older one");

console.log("tafsir-cache-bound: ok");
