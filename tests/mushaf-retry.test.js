/* tests/mushaf-retry.test.js — the mushaf's error path can actually be retried (stability round 7).

   The mushaf reads its text from the package. If a file is missing or unreadable the screen says so
   and offers «إعادة المحاولة». A review of that path asked the right question: what state has to be
   clean for the second attempt to be a real attempt, and what must survive it. These assertions pin
   the answers so a later change cannot quietly break the retry.
*/
"use strict";
var assert = require("assert");
var fs = require("fs");
var path = require("path");

var src = fs.readFileSync(path.join(__dirname, "..", "app", "js", "quran.js"), "utf8");

function between(start, end) {
    var a = src.indexOf(start);
    assert.ok(a > -1, "missing " + start);
    var b = src.indexOf(end, a + start.length);
    assert.ok(b > a, "missing " + end);
    return src.slice(a, b);
}

/* 1. a failed read must not leave the in-flight promise behind, or the retry resolves to the same
      rejection for ever and the screen never comes back */
var load = between("function load() {", "function pad2(");
assert.ok(/if \(token === generation\) pending = null; throw e;/.test(load),
    "a failed load leaves `pending` set: every retry would reuse the failed promise");

/* 2. `data` is only ever built inside the success handler, so a partial read cannot pass for a
      finished one (the opened && data branch would then show half a mushaf instead of the error) */
assert.ok(/data = \{ surahs: d\.surahs, pages: d\.pages, juz: d\.juz,/.test(load),
    "data is no longer assigned in the success handler");
assert.ok(load.indexOf("data = {") > load.indexOf(".then(function (d) {"),
    "data must be assigned inside the then(), never before it");

/* 3. the error screen offers a retry that really closes and reopens */
var fail = between("function failScreen(mode) {", "function close() {");
assert.ok(/close\(\); open\(p, mode\);/.test(fail), "the retry button does not reopen the screen");

/* 4. the verse the reader asked for survives the failure: the retry must land on it, not on the page */
var open = between("function open(page, mode) {", "function failScreen(");
assert.ok(/if \(pendingAyah !== null\) \{ target = pendingAyah;/.test(open),
    "the requested verse is dropped on a retry");

/* 5. closing pops the nav entry the open pushed, or Back needs two presses after an error */
var close = between("function close() {", "    APL.quran = {");
assert.ok(/if \(nav\) APL\.popNav\(nav\);/.test(close), "close() does not pop the mushaf's nav entry");

/* and it drops a destination that belonged to the attempt being closed */
assert.ok(/pendingAyah = null;/.test(close),
    "close() leaves the requested verse behind: the next plain open would jump to it");

/* 6. the saved reading position is not overwritten from a screen that has no reader on it */
assert.ok(/if \(readBody && view === "read"\)/.test(between("function rememberScroll() {", "/* v8.9.108")),
    "rememberScroll writes the position from a screen that is not the reader");

console.log("mushaf-retry: ok");
