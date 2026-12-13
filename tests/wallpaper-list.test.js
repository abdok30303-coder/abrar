/* tests/wallpaper-list.test.js — the wallpaper list and the files are one list, not two.

   The Wallpaper setting draws one tile per entry in home-wallpapers.js LIST. An entry with no file is
   an empty square on the TV; a file with no entry is weight in the package that nobody can pick. The
   set was curated down from 43 to 24 in design round 13 (Muse's list) and then to 13 on 13 Dec 2026
   (the scenery and illustration pictures left), and these assertions are what
   keeps the two sides equal from here on.
*/
"use strict";
var assert = require("assert");
var fs = require("fs");
var path = require("path");

var WALL = path.join(__dirname, "..", "app", "images", "wallpapers");
var JS = path.join(__dirname, "..", "app", "js", "home-wallpapers.js");

var files = fs.readdirSync(WALL).filter(function (f) { return /\.webp$/i.test(f); }).sort();
var src = fs.readFileSync(JS, "utf8");

/* the entries of LIST, in order */
var listed = [];
var re = /file:\s*"images\/wallpapers\/([^"]+)"/g, m;
while ((m = re.exec(src))) listed.push(m[1]);
listed.sort();

assert.ok(listed.length > 0, "home-wallpapers.js lists no wallpapers at all");

/* 1. every entry has its file */
var missing = listed.filter(function (f) { return files.indexOf(f) === -1; });
assert.deepEqual(missing, [], "the setting would draw an empty square for: " + missing.join(", "));

/* 2. every file has its entry */
var orphan = files.filter(function (f) { return listed.indexOf(f) === -1; });
assert.deepEqual(orphan, [], "these files ship but nobody can pick them: " + orphan.join(", "));

/* 3. the curated size, so a stray file or entry shows up as a diff rather than as a surprise */
assert.equal(files.length, 13, "the curated set is 13 wallpapers, found " + files.length);

/* 4. CREDITS.md tells the truth about the set it ships with */
var credits = fs.readFileSync(path.join(WALL, "CREDITS.md"), "utf8");
assert.ok(/13 wallpapers ship in this build/.test(credits), "CREDITS.md does not state the count");
assert.ok(/not all 1920 × 1080|not all 1920 x 1080/i.test(credits) || /twelve are exactly that/.test(credits),
    "CREDITS.md still claims every file is 1920 x 1080");

console.log("wallpaper-list: ok  (" + files.length + " files, " + listed.length + " entries)");
