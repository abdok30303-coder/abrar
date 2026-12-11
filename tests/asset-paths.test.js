/* tests/asset-paths.test.js — no manifest may name a picture that is not in the package.

   Design round 13 curated the wallpapers from 43 to 24 files. Three lists still named the files that
   left: the Living Mihrab's PICS (three of its fifteen screens would have gone black), the build
   manifest's "images" list, and version.json's copy of it. The build reported the dangling entries and
   nobody would have seen them until a TV showed an empty screen. These assertions make the three lists
   fail loudly instead: every path they name is a file on disk, and the wallpaper side of each list is
   exactly the set of files that ship.
*/
"use strict";
var assert = require("assert");
var fs = require("fs");
var path = require("path");

var APP = path.join(__dirname, "..", "app");
function exists(rel) { return fs.existsSync(path.join(APP, rel)); }
function files() { return fs.readdirSync(path.join(APP, "images", "wallpapers")); }

var wallFiles = files().filter(function (f) { return /\.webp$/i.test(f); }).sort();
var wallSet = wallFiles.map(function (f) { return "images/wallpapers/" + f; }).concat(["images/wallpapers/CREDITS.md"]).sort();

/* 1. the Living Mihrab: every picture it rotates to is on disk, and the count stays 15 */
var ambient = fs.readFileSync(path.join(APP, "js", "ambient.js"), "utf8");
var pics = ambient.slice(ambient.indexOf("var PICS = ["), ambient.indexOf("var PICS_EN"));
var paths = (pics.match(/"(images\/[^"]+)"/g) || []).map(function (s) { return s.slice(1, -1); });
assert.equal(paths.length, 15, "the Living Mihrab rotates through 15 pictures, found " + paths.length);
var gone = paths.filter(function (p) { return !exists(p); });
assert.deepEqual(gone, [], "the Living Mihrab would show a black screen for: " + gone.join(", "));

var en = /var PICS_EN = \[([\s\S]*?)\]/.exec(ambient);
assert.ok(en, "PICS_EN not found");
var enCount = (en[1].match(/"[^"]*"/g) || []).length;
assert.equal(enCount, paths.length, "PICS_EN has " + enCount + " names for " + paths.length + " pictures");

/* 2. build.js: the shipped file list names only files that ship */
var build = fs.readFileSync(path.join(APP, "js", "build.js"), "utf8");
var block = /"images"\s*:\s*\[([\s\S]*?)\n  \]/.exec(build);
assert.ok(block, "build.js has no images list");
var buildImages = (block[1].match(/"[^"]+"/g) || []).map(function (s) { return s.slice(1, -1); });
var buildGone = buildImages.filter(function (p) { return !exists(p); });
assert.deepEqual(buildGone, [], "build.js lists files that are not in the package: " + buildGone.join(", "));
var buildWall = buildImages.filter(function (p) { return p.indexOf("images/wallpapers/") === 0; }).sort();
assert.deepEqual(buildWall, wallSet, "build.js wallpaper list is not the set that ships");

/* 3. version.json: the same list, and it has to be the same list */
var vj = JSON.parse(fs.readFileSync(path.join(APP, "version.json"), "utf8"));
var vjGone = vj.images.filter(function (p) { return !exists(p); });
assert.deepEqual(vjGone, [], "version.json lists files that are not in the package: " + vjGone.join(", "));
var vjWall = vj.images.filter(function (p) { return p.indexOf("images/wallpapers/") === 0; }).sort();
assert.deepEqual(vjWall, wallSet, "version.json wallpaper list is not the set that ships");

/* 4. and the two manifests agree with each other */
assert.deepEqual(vj.images.slice().sort(), buildImages.slice().sort(),
    "version.json and js/build.js disagree about the files in the package");

console.log("asset-paths: ok  (" + paths.length + " mihrab pictures, " + wallFiles.length + " wallpapers, " + buildImages.length + " files)");
