/* The rolling-record picture viewer (js/track-viewer.js). It has no test of its own until now - round 19 found the
   name in a list and there was no file behind it. It is one long line of code, so the invariants are checked on the
   source, the same way the other single-line modules are. */
var fs = require("fs"), path = require("path");
var src = fs.readFileSync(path.join(__dirname, "..", "app", "js", "track-viewer.js"), "utf8");

/* 1. the asset read cannot hang and cannot fail silently */
if (!/x\.timeout\s*=\s*\d+/.test(src)) throw Error("the poster read has no timeout");
if (!/x\.ontimeout\s*=\s*x\.onerror/.test(src)) throw Error("a timed-out read does not go down the error path");
if (!/Picture could not be loaded/.test(src) || !/تعذر تحميل الصورة/.test(src)) throw Error("a failed read says nothing on screen");

/* 2. every failure the viewer can hit says something in both languages and never leaves a blank overlay */
["Picture could not be rendered", "تعذر رسم الصورة", "Picture could not be opened", "تعذر فتح الصورة"].forEach(function (s) {
    if (src.indexOf(s) < 0) throw Error("missing message: " + s);
});

/* 3. the key handler is on the capture phase, taken off on close, and Back/Enter/Escape close it */
if (!/document\.addEventListener\('keydown',handler,true\)/.test(src)) throw Error("the key handler is not capture-phase");
if (!/removeEventListener\('keydown',handler,true\)/.test(src)) throw Error("the key handler is never taken off: it would outlive the screen");
if (!/k===10009\|\|k===27\|\|k===8\|\|k===13/.test(src)) throw Error("Back, Escape, Return and Enter do not close it");
if (!/e\.preventDefault\(\);e\.stopPropagation\(\)/.test(src)) throw Error("a key press would also reach the screen underneath");

/* 4. a late answer after close writes nothing into a removed overlay */
if (!/if\(disposed\|\|!overlay\|\|token!==serial\)return/.test(src)) throw Error("a late load can draw into a closed viewer");
if (!/token=\+\+serial/.test(src)) throw Error("the open/close serial is not bumped, so a stale answer cannot be told apart");

/* 5. close() really cleans up */
if (!/if\(overlay&&overlay\.parentNode\)overlay\.parentNode\.removeChild\(overlay\)/.test(src)) throw Error("close() leaves the overlay in the page");
if (!/A\.trackViewer=\{open:open,close:close\}/.test(src)) throw Error("the module does not export open/close");

console.log("ok   record viewer: the read cannot hang, every failure speaks, the key handler is capture and removed, and a late answer cannot draw into a closed viewer");
