/* Review round 20, 1 Jan 2027: sys.onPref has no way to remove a listener, so a screen that registers one every time
   it opens (or every time a switch is turned on) piles them up for the life of the app. This checks the two places
   that used to do it: the auto-location switch in the settings and every other onPref call site that sits inside a
   function which runs more than once. */
var fs = require("fs"), path = require("path");
var dir = path.join(__dirname, "..", "app", "js");
var settings = fs.readFileSync(path.join(dir, "abrar-settings.js"), "utf8");
var n = (settings.match(/onPref\("prayerCity"/g) || []).length;
if (n !== 1) throw Error("the auto-location switch registers " + n + " prayerCity listeners; onPref cannot remove one, so it must be one");
if (!/if \(!autoWatched\) \{/.test(settings)) throw Error("the single registration is not guarded: a second activation would add another");
/* the general shape of the same mistake: an onPref registered inside a switch's set() handler runs again on every
   flip of that switch. Such a call must sit behind a once-only guard. */
var files = fs.readdirSync(dir).filter(function (f) { return /\.js$/.test(f) && f !== "app.bundle.js"; });
var unguarded = [];
files.forEach(function (f) {
    var s = fs.readFileSync(path.join(dir, f), "utf8");
    var re = /set:\s*function\s*\([^)]*\)\s*\{/g, m;
    while ((m = re.exec(s))) {
        var seg = s.slice(m.index, m.index + 3000);
        if (!/onPref\(/.test(seg)) continue;
        if (/if \(!\w+Watched\)|if \(!\w+Once\)|if \(!wired\)/.test(seg)) continue;
        unguarded.push(f + ":" + s.slice(0, m.index).split("\n").length);
    }
});
if (unguarded.length) throw Error("a pref listener registered inside a switch handler with no once-only guard: " + unguarded.join(", "));
console.log("ok   pref listeners are registered once, not per open and not per switch");
