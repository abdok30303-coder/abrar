/* Review round 19, 1 Jan 2027: every XMLHttpRequest in the app that reads a network or local file must have a
   timeout and an error path, or a stalled read leaves the screen waiting for ever (the same bug the weather had:
   "a stalled request left the weather busy for ever"). quran-audio.js had five without one. */
var fs = require("fs"), path = require("path");
var dir = path.join(__dirname, "..", "app", "js");
var bad = [];
fs.readdirSync(dir).filter(function (f) { return /\.js$/.test(f) && f !== "app.bundle.js"; }).forEach(function (f) {
    var s = fs.readFileSync(path.join(dir, f), "utf8");
    var re = /new (?:global\.)?XMLHttpRequest\(\)/g, m;
    while ((m = re.exec(s))) {
        /* from the request's creation to its send(): the timeout and the error handler live in that block, however
           the file is wrapped */
        var sendAt = s.indexOf(".send(", m.index);
        var seg = s.slice(m.index, sendAt > 0 ? sendAt + 6 : m.index + 4000);
        var hasTimeout = /\.timeout\s*=/.test(seg);
        var hasErr = /onerror|ontimeout|onabort/.test(seg);
        if (!hasTimeout || !hasErr) {
            var line = s.slice(0, m.index).split("\n").length;
            bad.push(f + ":" + line + (hasTimeout ? " (no error path)" : " (no timeout)"));
        }
    }
});
if (bad.length) throw Error("a request that can hang for ever: " + bad.join(", "));
console.log("ok   every XMLHttpRequest has a timeout and an error path: " + "all of them");
