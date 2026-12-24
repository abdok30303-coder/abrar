/* node tests/wisdom-no-source.test.js - v8.9.276 (launcher, owner): the wisdom card shows the text alone.
   The source line under it was removed, and a wisdom no longer has to carry a citation to reach the screen. */
"use strict";
var fs = require("fs"), assert = require("assert"), path = require("path");
var src = fs.readFileSync(path.join(__dirname, "..", "app", "js", "home-status.js"), "utf8");
function windowOf(name, chars) {
    var i = src.indexOf("function " + name + "(");
    assert.ok(i > 0, name + " found");
    return src.slice(i, i + (chars || 900));
}
var wide = windowOf("hekamHtml", 600), small = windowOf("hekamSourcedHtml", 600);
assert.ok(wide.indexOf("sx-ayah__s") < 0, "the wide wisdom card draws no source line under the text");
assert.ok(small.indexOf("sx-ayah__s") < 0, "and neither does the small one");
assert.ok(wide.indexOf("sx-ayah__t") > 0 && small.indexOf("sx-ayah__t") > 0, "both still draw the wisdom itself");
assert.ok(!/cur\.ref|got\.ref/.test(wide + small), "no pick is made or repeated for the sake of a citation");
/* the ayah card keeps its own line: only the wisdom lost it */
assert.ok(src.indexOf('<div class="sx-ayah__s">\' + APL.enx("سورة ")') > 0, "the ayah card still names its surah and ayah");
console.log("ok   the wisdom card is the text alone, and the ayah card still names its surah");
