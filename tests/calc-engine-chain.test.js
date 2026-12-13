/* node tests/calc-engine-chain.test.js - a calculator screen never opens without its engine.

   13 Dec 2026 (owner, live fault): the Retirement calculator opened from the Prayer page's Other menu
   loaded js/retire.js and nothing else. The engine (js/retire-engine.js) was loaded only by the Kids
   route, so the twelve answers ended in «Cannot read properties of undefined (reading 'compute')».
   js/zakat.js and js/mawareeth.js return immediately without their engine too, so the same mistake
   would leave those screens dead with no message. This test reads the loaders and fails if any screen
   that needs an engine is loaded without it first in the same chain. */
"use strict";
var fs = require("fs"), path = require("path");
var ROOT = path.join(__dirname, "..", "app", "js");
function rd(f) { return fs.readFileSync(path.join(ROOT, f), "utf8"); }
var fails = 0;
function ok(cond, msg) { if (!cond) { console.log("FAIL " + msg); fails++; } }

/* screen -> the engine it cannot run without */
var NEEDS = { "retire.js": "retire-engine.js", "zakat.js": "zakat-engine.js", "mawareeth.js": "mawareeth-engine.js" };

/* every loader in the app that pulls a screen in: the prayer page, the Abrar calculators screen, the Kids screen */
var LOADERS = ["prayer-page.js", "abrar-calc.js", "kids.js"];
LOADERS.forEach(function (file) {
    var src = rd(file);
    Object.keys(NEEDS).forEach(function (screen) {
        var engine = NEEDS[screen], at = -1;
        while ((at = src.indexOf('"js/' + screen + '"', at + 1)) >= 0) {
            /* the chain that loads the screen is the ~500 characters before it: engine first, then screen */
            var window = src.slice(Math.max(0, at - 600), at);
            ok(window.indexOf('"js/' + engine + '"') >= 0,
                file + " loads js/" + screen + " without js/" + engine + " in the same chain");
        }
    });
});

/* the Prayer page's Other menu must go through the loader, not straight to the screen file */
var pp = rd("prayer-page.js");
ok(/function openRetireTool\(\)[\s\S]{0,400}retire-engine\.js/.test(pp), "openRetireTool loads the retirement engine first");
ok(/run: openRetireTool/.test(pp), "the Other menu's retirement item goes through openRetireTool, not a bare screen load");

/* and the screens themselves keep saying so: zakat and mawareeth return early without their engine */
ok(/if \(!APL \|\| !APL\.zakatEngine\) return;/.test(rd("zakat.js")), "zakat.js refuses to define APL.zakat without its engine");
ok(/if \(!APL \|\| !APL\.mawEngine\) return;/.test(rd("mawareeth.js")), "mawareeth.js refuses to define APL.mawareeth without its engine");

if (fails) process.exit(1);
console.log("ok   calc-engine-chain: every calculator screen loads its engine first (retire, zakat, mawareeth)");
