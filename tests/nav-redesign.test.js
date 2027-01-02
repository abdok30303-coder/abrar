/* tests/nav-redesign.test.js - the owner's nav bar, as a guard against the old look coming back.

   2 Jan 2027. The owner's rule, in his words: "الدهبي المليان = الريموت واقف هنا. الخط العريض تحت العنصر =
   إنت في الشاشة دي. شيل التعبئة البيضا خالص." A filled gold rect means the remote is standing on the
   item; a bold bar under the word means this is the screen you are on; the white fill is gone.

   What this file checks, statically, in the stylesheets:
     1. the current item carries no fill, is bold, and draws a 72x8 bar in the theme's text colour
     2. the focus is a 16px-radius gold rect with #141414 ink and a 4px dark edge drawn as a shadow
     3. neither state scales or animates
     4. the bar reads exactly two theme variables, --nav-bg and --nav-text, and all six themes set them
     5. #FFC43D (the suggested gold that is not this app's gold) appears nowhere
   The rendering evidence is the measured screenshots and the label-width probe in the round report;
   this file only stops the source from drifting away from them.
*/
"use strict";
var fs = require("fs"), path = require("path");
var CSS = path.join(__dirname, "..", "app", "css");
var files = fs.readdirSync(CSS).filter(function (f) { return /\.css$/.test(f); });
var map = {};
files.forEach(function (f) { map[f] = fs.readFileSync(path.join(CSS, f), "utf8"); });
var all = files.map(function (f) { return map[f]; }).join("\n");
/* declarations only: a comment may name the colour that was rejected, and this file must not read prose */
var allDecl = all.replace(/\/\*[\s\S]*?\*\//g, "");

var fails = [];
function check(ok, msg) { if (!ok) fails.push(msg); }
function bodies(sel, text) {
    var src = text || all, out = [],
        re = new RegExp("(^|[}\\/\\s])" + sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*(,[^{]*)?\\{([^}]*)\\}", "g"), m;
    while ((m = re.exec(src))) out.push(m[3]);
    return out;
}
var screens = map["abrar-screens.css"] || "";
var themes = map["abrar-themes.css"] || "";

/* 1. the current item: no fill, bold, a 72x8 bar under the word */
var cur = bodies(".ah-nav__item.is-current", screens);
check(cur.length > 0, "no .ah-nav__item.is-current rule");
var curTxt = cur.join(" ");
check(/background:\s*none/.test(curTxt), "the current item should carry no fill");
check(!/background:\s*(#|var\()/i.test(curTxt.replace(/background:\s*none/g, "")), "the current item should have no background at all");
check(/font-weight:\s*700/.test(curTxt), "the current item's word should be bold (700)");
var after = bodies(".ah-nav__item.is-current::after", screens).join(" ");
check(/width:\s*72px/.test(after), "the bar under the word should be 72px wide");
check(/height:\s*8px/.test(after), "the bar under the word should be 8px tall");
check(/background:\s*currentColor/.test(after), "the bar should take the theme's text colour");
check(/position:\s*absolute/.test(after), "the bar should be positioned, not in flow");
check(bodies(".ah-nav__item", screens).some(function (t) { return /position:\s*relative/.test(t); }),
    "the item needs position:relative for the bar to be placed against it");

/* 2. focus: filled gold, 16px radius, #141414 ink, 4px dark edge as a shadow */
var foc = bodies(".ah-nav__item.is-focused", screens).join(" ");
check(/background:\s*var\(--nav-focus/.test(foc), "focus should be filled with the theme's gold");
check(/border-radius:\s*16px/.test(foc), "focus rect should be 16px radius");
check(/color:\s*var\(--nav-focus-ink,\s*#141414\)/.test(foc), "focus ink should be #141414");
check(/box-shadow:\s*0 0 0 4px/.test(foc), "the outer dark edge should be a 4px shadow");
check(/transition:\s*none/.test(foc), "focus must not animate");

/* 3. no scale, no motion on either state */
[".ah-nav__item", ".ah-nav__item.is-current", ".ah-nav__item.is-focused"].forEach(function (sel) {
    bodies(sel, screens).forEach(function (t) {
        check(!/transform:\s*scale/.test(t), sel + " should not scale");
        (t.match(/transition:\s*([^;]+)/g) || []).forEach(function (decl) {
            var v = decl.replace(/transition:\s*/, "").trim();
            check(v === "none", sel + " should not animate (found transition: " + v + ")");
        });
    });
});

/* 4. two variables per theme, and every theme sets them */
["glass", "mashrabiya", "nightink", "night", "sepia", "lite"].forEach(function (t) {
    var b = bodies('html[data-theme="' + t + '"]', themes).join(" ");
    check(/--nav-bg:/.test(b), t + " does not set --nav-bg");
    check(/--nav-text:/.test(b), t + " does not set --nav-text");
});
check(/--nav-focus:\s*#F5C842/.test(bodies('html[data-theme="night"]', themes).join(" ")),
    "night's --ab-gold is a pale blue, so the nav focus must name a gold of its own");

/* 5. the suggested gold is not this app's gold */
check(allDecl.toLowerCase().indexOf("#ffc43d") === -1, "#FFC43D is not this app's gold and should not be in a declaration");

/* 6. the old double ring (2px ink + 6px gold) is not left behind on the bar in any file */
files.forEach(function (f) {
    bodies(".ah-nav__item.is-focused", map[f]).forEach(function (t) {
        check(!/0 0 0 2px/.test(t), f + " still carries the old 2px+6px ring on a nav item");
    });
});

if (fails.length) { fails.forEach(function (f) { console.log("FAIL " + f); }); process.exit(1); }
console.log("ok: gold = remote here, bold bar = this screen, no white fill");
