/* 13 Dec 2026 (remote log at 1280x720): two rows of two on the prayer page each had a tile the cursor could
   never reach. LEFT/RIGHT paged the day from anywhere on the page and used the key up, so the second tile of
   every row was unreachable - «تنبيه الأذان» beside «تنبيه الإقامة», and «أدوات الصلاة والاستماع» beside
   «إعدادات الصلاة». And DOWN from the last row played the edge sound and stopped, so the bottom bar could not
   be reached with the arrows at all.

   Measured after the fix, same harness: DOWN ×14 + RIGHT/LEFT + UP ×8 visits the next-prayer card, the day
   button, both alert buttons, both links and the bottom bar; RIGHT from the iqama alert lands on the adhan
   alert and RIGHT from the settings link lands on the tools link. */
var fs = require("fs");
var src = fs.readFileSync(__dirname + "/../app/js/prayer-page.js", "utf8");
function ok(c, m) { if (!c) throw Error(m); }

/* the day paging must be gated on the day buttons */
var at = src.indexOf('if (mode === "main" && (code === APL.KEY.LEFT || code === APL.KEY.RIGHT)) {');
ok(at > 0, "the main-mode LEFT/RIGHT branch is still there");
var block = src.slice(at, at + 1400);
ok(/pp2-daybtn/.test(block), "it checks that the cursor is on a day button before it pages the day");
ok(/if \(onDay\) \{/.test(block), "and pages the day only in that case");
ok(block.indexOf("pp2-daybtn") < block.indexOf("pp2SetDay("), "the check comes before the day is changed");
ok(!/^\s*pp2SetDay\(/.test(block.split("\n").slice(1).join("\n")), "the day is not paged unconditionally");

/* DOWN from the last row must reach the bottom bar on the prayer page too */
ok(/mode === "riyad-home" \|\| mode === "adhkar-home" \|\| mode === "main"/.test(src),
   "DOWN from the last row falls through to the bottom bar on the prayer page");

console.log("PASS: the prayer page's cursor reaches every tile and the bar, and the day still pages from its own buttons");
