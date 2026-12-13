/* 13 Dec 2026 (panel, verified in the code and measured in a browser): the Tizen AbortError retry could never
   run. `isLoading = false` sat five lines above `if (... && isLoading)`, so the test always read false, and the
   counter was cleared at the top of every playCurrentAyah() - so fixing only the flag would have made it retry
   forever. Measured after: an always-aborting play() is attempted 2 -> 4 times and then stops (bounded), and a
   first-abort-then-ok run ends with the recitation playing. */
var fs = require("fs");
var src = fs.readFileSync(__dirname + "/../app/js/quran-audio.js", "utf8");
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
var play = body("playCurrentAyah");

/* the state is captured before it is cleared */
ok(/var wasLoading = isLoading;/.test(play), "the loading state is captured before it is cleared");
ok(play.indexOf("var wasLoading = isLoading;") < play.indexOf("isLoading = false;"), "captured before the clear");
ok(/abortRetry\|0\) < 2 && wasLoading/.test(play), "and the retry tests the captured state, not the cleared one");
/* bounded: the counter is not reset at the top of the attempt any more */
ok(!/function playCurrentAyah\(\) \{\s*abortRetry = 0;/.test(play), "the retry counter is not cleared at the top of every attempt");
ok(/playPromise\.then\(function \(\) \{ abortRetry = 0; \}/.test(play), "it is cleared when a play() actually starts");
/* out of retries: the viewer is told instead of a dead player with no message */
ok(/toastErr/.test(play.slice(play.indexOf('AbortError'))), "a run that is out of retries shows a message");

console.log("PASS: quran abort retry: the state is read before it is cleared, the retry is bounded, and a dead start says so");
