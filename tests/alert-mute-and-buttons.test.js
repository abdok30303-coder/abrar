/* 13 Dec 2026 (panel): two small silences. (1) The adhan's mute was put back on a blind 20-second timer, so a
   viewer who unmuted to keep listening was muted again under their hand. (2) openLazyWin and the Memorisation
   button returned with no message when their module was missing, so the tap did nothing at all. */
var fs = require("fs");
function ok(c, m) { if (!c) throw Error(m); }
function body(file, name) {
    var src = fs.readFileSync(__dirname + "/../app/js/" + file, "utf8");
    var at = src.indexOf("function " + name + "(");
    if (at < 0) throw Error("function " + name + " not found in " + file);
    var i = src.indexOf("{", at), depth = 0;
    for (var j = i; j < src.length; j++) {
        var c = src[j];
        if (c === "{") depth++;
        else if (c === "}") { depth--; if (!depth) return src.slice(i, j + 1); }
    }
    throw Error("unbalanced braces in " + name);
}
var audible = body("prayer-alert.js", "alarmAudible");
ok(/registerVolumeChangeListener/.test(audible), "the mute restore listens for a volume change");
ok(/userMute/.test(audible) && /if \(userMute\) return/.test(audible), "and does not mute a viewer who unmuted");
ok(/ours = Date\.now\(\)/.test(audible), "our own setMute is not counted as the viewer's change");
ok(/Date\.now\(\) - ours > 400/.test(audible), "with a window around it");

var fin = body("prayer-alert.js", "finish");
ok(/alarmRestore/.test(fin), "finish() puts the mute back when the adhan ends");

var lazy = body("prayer-page.js", "openLazyWin");
ok(/if \(!APL\.lazyLoad\) \{ loadFail\(\); return; \}/.test(lazy), "a missing lazy loader says so instead of doing nothing");
ok(/APL\[name\] && APL\[name\]\.open/.test(lazy), "and a module without open() is not called blindly");

var page = fs.readFileSync(__dirname + "/../app/js/prayer-page.js", "utf8");
ok(/Memorisation"\), icon: "info", run: function \(\) \{ if \(APL\.hifz && APL\.hifz\.open\) \{ APL\.hifz\.open\(\); return; \} loadFail\(\); \}/.test(page),
   "the Memorisation button says so when hifz is not there");

console.log("PASS: the adhan mute comes back at the end unless the viewer changed it, and no tools button is silently dead");
