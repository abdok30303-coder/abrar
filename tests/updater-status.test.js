/* node tests/updater-status.test.js - the About row tells the truth about the version check.

   13 Dec 2026 (owner, after asking «التحديث داخل أبرار نفسه فعّال؟»): the check reached GitHub and
   compared correctly, but the row only appeared when a newer version existed, so a successful «you are
   up to date» and a failed request looked the same: nothing. And the answer never appeared while the
   viewer stood in About, because the panel was only marked stale. The states are now explicit:
   idle/checking (no row yet), available (a newer version), current («أنت على أحدث إصدار»), failed
   («تعذّر الفحص»). This test drives js/updater.js with a stubbed request and reads the row strings. */
"use strict";
var fs = require("fs"), path = require("path"), vm = require("vm");
var SRC = fs.readFileSync(path.join(__dirname, "..", "app", "js", "updater.js"), "utf8");
var SET = fs.readFileSync(path.join(__dirname, "..", "app", "js", "abrar-settings.js"), "utf8");
var fails = 0;
function ok(cond, msg) { if (!cond) { console.log("FAIL " + msg); fails++; } }

function load(version, answer) {
    var win = { APL_BUILD: { version: version } };
    win.XMLHttpRequest = function () {
        var self = this;
        this.open = function () {};
        this.send = function () {
            setTimeout(function () {
                if (answer === "error") { if (self.onerror) self.onerror(); return; }
                self.status = answer === "500" ? 500 : 200;
                self.responseText = answer === "500" ? "" : JSON.stringify({ version: answer });
                if (self.onload) self.onload();
            }, 0);
        };
    };
    /* the page's globals are the window itself, so the bare `XMLHttpRequest` inside the file must find it */
    win.window = win;
    win.setTimeout = setTimeout;
    win.Promise = Promise;
    vm.createContext(win);
    vm.runInContext(SRC, win);
    return win.APL.updater;
}

(async function () {
    var newer = load("1.0.6", "1.0.7");
    ok(newer.state().status === "idle", "before the request the state is idle, not a verdict");
    await newer.check();
    ok(newer.state().status === "available" && newer.state().available === true, "a newer version reads available");
    ok(newer.state().url === "https://github.com/abdok30303-coder/abrar/releases/tag/v1.0.7", "the row opens the release page of that version");

    var same = load("1.0.7", "1.0.7");
    await same.check();
    ok(same.state().status === "current", "an equal version reads current, not available and not failed");
    ok(same.state().available === false, "current is not «a new version is available»");

    var older = load("1.0.7", "1.0.6");
    await older.check();
    ok(older.state().status === "current", "a published version older than the running one is not offered");

    var broken = load("1.0.7", "error");
    await broken.check();
    ok(broken.state().status === "failed", "a failed request reads failed, never «you are up to date»");

    var http = load("1.0.7", "500");
    await http.check();
    ok(http.state().status === "failed", "an HTTP error is a failed check");

    var junk = load("1.0.7", "not-a-version");
    await junk.check();
    ok(junk.state().status === "failed", "an unreadable answer is a failed check");

    /* the three rows the viewer reads in About */
    ok(/أنت على أحدث إصدار/.test(SET), "About has the up-to-date row");
    ok(/تعذّر الفحص/.test(SET), "About has the failed-check row");
    /* 28 Dec 2026: the row no longer sends anyone to a browser page - a TV cannot download a file from one.
       It hands the install to TV-Store on the TV, on Abrar's own page. */
    ok(/حدّث من TV-Store/.test(SET), "the newer-version row offers the update from TV-Store on the TV");
    ok(/APL\.updater\.openStore/.test(SET), "the row hands the install to TV-Store instead of a page");
    ok(!/تثبيت تلقائي|installs itself/i.test(SET), "nothing promises an automatic install");
    /* and the row appears without the viewer leaving the screen */
    ok(/APL\.updater\.check\(\)\.then\(function \(\)[\s\S]{0,320}render\(null, focusIndex\)/.test(SET),
        "the answer redraws About while it is on top");

    if (fails) process.exit(1);
    console.log("ok   updater-status: idle/available/current/failed are separate, the three About rows exist, the answer redraws in place");
})();
