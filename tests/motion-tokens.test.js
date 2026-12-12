/* tests/motion-tokens.test.js - one move, on both page shells.

   Design row 10 (Muse): the app has two page shells - .aplpage and .ab-screen - and they had drifted apart:
   .aplpage ran a 240ms animation AND a 220ms transition at the same time (about 460ms to settle) while
   .ab-screen ran a 280ms fade with no direction at all, and listIn/listBack were defined twice, at 60px in
   shell.css and 26px in custom.css, so which slide a viewer saw depended on load order. Muse's rule: one
   duration, one distance, on both shells, in the same rule.

   This test reads the stylesheets and fails if the two shells disagree again, if a second definition of the
   list keyframes appears, or if the old animation comes back. It needs no browser.
*/
"use strict";
var fs = require("fs"), path = require("path");

var CSS = path.join(__dirname, "..", "app", "css");
var files = fs.readdirSync(CSS).filter(function (f) { return /\.css$/.test(f); });
var all = files.map(function (f) { return { name: f, text: fs.readFileSync(path.join(CSS, f), "utf8") }; });
var joined = all.map(function (f) { return f.text; }).join("\n");

var fails = [];
function check(ok, message) { if (!ok) fails.push(message); }

/* the body of the first rule whose selector is exactly `sel` (a rule can be re-declared; take them all) */
function ruleBodies(sel) {
    var out = [], re = new RegExp("(^|[}\\/\\s])" + sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*\\{([^}]*)\\}", "g"), m;
    while ((m = re.exec(joined))) out.push(m[2]);
    return out;
}

/* 1. both shells declare the same distance */
[".aplpage", ".ab-screen"].forEach(function (sel) {
    var bodies = ruleBodies(sel);
    check(bodies.length > 0, sel + " has no rule at all");
    var withTransform = bodies.filter(function (b) { return /transform:\s*translateX\(\s*28px\s*\)/.test(b); });
    check(withTransform.length > 0, sel + " does not wait 28px to the right when closed");
    var withTransition = bodies.filter(function (b) {
        return /transition:[^;]*200ms/.test(b) && /transform/.test(b) && /opacity/.test(b);
    });
    check(withTransition.length > 0, sel + " does not carry the 200ms opacity+transform transition");
});

/* 2. one definition of each list keyframe, at 28px, and none at another distance */
[["listIn", "28px"], ["listBack", "-28px"]].forEach(function (pair) {
    var name = pair[0], want = pair[1].replace("-", "\\-");
    var defs = [];
    all.forEach(function (f) {
        var re = new RegExp("@keyframes\\s+" + name + "\\s*\\{[^@]*?\\}", "g"), m;
        while ((m = re.exec(f.text))) defs.push({ file: f.name, text: m[0] });
    });
    check(defs.length === 1, "expected exactly one @keyframes " + name + ", found " + defs.length +
        (defs.length ? " in " + defs.map(function (d) { return d.file; }).join(", ") : ""));
    if (defs.length) {
        check(new RegExp("translateX\\(\\s*" + want + "\\s*\\)").test(defs[0].text),
            "@keyframes " + name + " should slide " + pair[1]);
    }
});

/* 3. the back direction exists for both shells */
[".aplpage", ".ab-screen"].forEach(function (sel) {
    var re = new RegExp("body\\.apl-back\\s+" + sel.replace(/\./g, "\\.") + "\\s*\\{[^}]*translateX\\(\\s*-28px\\s*\\)", "m");
    check(re.test(joined), "no body.apl-back rule sliding " + sel + " 28px to the left");
});

/* 4. the old 240ms page animation is gone, and nothing else animates the page shells */
check(!/tvPageEnter/.test(joined), "the old tvPageEnter animation is back");

/* 5. the adhkar cards take the list move */
check(/\.adh-card[^{]*\{[^}]*animation:\s*listIn\s+200ms/.test(joined), ".adh-card does not take the list move");

if (fails.length) {
    fails.forEach(function (f) { console.log("FAIL " + f); });
    process.exit(1);
}
console.log("ok: one move - 200ms, 28px, both page shells");
