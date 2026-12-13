/* 13 Dec 2026 (panel, verified in the code): apl.lastAlert was written only inside catchUpNow, so an adhan the
   app played itself (the timer path through play(), and an alarm launch through alarmPlay()) was never
   recorded. Coming back to the app within eight minutes then ran catchUp(8), read a stale apl.lastAlert and
   played the same prayer a second time. Every path that starts an alert must mark it. */
var fs = require("fs");
var src = fs.readFileSync(__dirname + "/../app/js/prayer-alert.js", "utf8");
function ok(c, m) { if (!c) throw Error(m); }
function body(name) {
    var at = src.indexOf("function " + name + "(");
    if (at < 0) throw Error("function " + name + " not found");
    var i = src.indexOf("{", at), depth = 0;
    for (var j = i; j < src.length; j++) {
        var c = src[j];
        if (c === "{") depth++;
        else if (c === "}") { depth--; if (!depth) return src.slice(i, j + 1); }
    }
    throw Error("unbalanced braces in " + name);
}
function marks(name) { return (body(name).match(/markAlert\(/g) || []).length; }

ok(marks("play") >= 1, "play() marks the alert it starts (" + marks("play") + ")");
ok(marks("alarmPlay") >= 1, "alarmPlay() marks the alarm it plays (" + marks("alarmPlay") + ")");
ok(marks("catchUpNow") >= 1, "catchUpNow() still marks the prayer it plays (" + marks("catchUpNow") + ")");
/* the mark in play() must be before the first sound call, not after it */
var pb = body("play");
ok(pb.indexOf("markAlert(") < pb.indexOf("APL.bgAudio.playAlert"), "play() marks before it starts the sound");
/* the guard that reads the mark is still there: without it a mark changes nothing */
ok(/la && la\.key === best\.key && la\.at >= best\.at/.test(body("catchUpNow")), "catch-up still skips a prayer that is already marked");
console.log("PASS: alert once: play(), alarmPlay() and catchUpNow() all record the prayer they play");
