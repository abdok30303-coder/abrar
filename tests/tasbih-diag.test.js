/* node tests/tasbih-diag.test.js - the temporary counter measuring screen exists, and only under ?diag=1.

   12 Dec 2026 (owner): he asked for a measuring screen on the tasbih so he can photograph two numbers
   from his own TV instead of us guessing why presses go missing. It must be diagnostic only: no
   counting change, no timing change, and it must never appear on a normal start.
*/
"use strict";
var fs = require("fs"), path = require("path"), assert = require("assert");

var src = fs.readFileSync(path.join(__dirname, "..", "app", "js", "tasbih.js"), "utf8");

/* 1. it opens two ways: ?diag=1 on a PC, and a DOUBLE RED on the TV (a .wgt has no address bar) */
assert.ok(/var DIAG = \/\[\?&\]diag=1\/\.test\(/.test(src), "?diag=1 must still work");
assert.ok(/if \(DIAG\) diagBox\(\);/.test(src), "?diag=1 must build the box");
assert.ok(/function redPress\(\)[\s\S]{0,600}?diagToggle\(\)/.test(src), "two reds must toggle the box");
assert.ok(/APL\.tasbih = \{ open: open, close: close, redPress: redPress \}/.test(src), "redPress must be reachable from the app's key path");
assert.ok(/if \(c === \(APL\.KEY && APL\.KEY\.RED \? APL\.KEY\.RED : 403\)\) \{ redPress\(\); return; \}/.test(src),
    "the tasbih's own key handler must read red (it swallows every key before the app's colour keys)");
/* a single red is still «back», one window later - and red is not reset and not the bead style */
assert.ok(/redBack = setTimeout\(function \(\) \{[\s\S]{0,120}?close\(\);/.test(src), "one red must still leave the screen");

/* 2. it records the two numbers the owner photographs: presses the remote sent, and presses counted */
assert.ok(/function diagRaw\(\) \{ if \(!diag\.el\) return; diag\.raw\+\+/.test(src), "no raw press counter");
assert.ok(/function diagCounted\(\) \{\s*if \(!diag\.el\) return;\s*diag\.counted\+\+/.test(src), "no counted press counter");
assert.ok(/diag\.gaps\.push\(now - diag\.lastAt\); if \(diag\.gaps\.length > 6\) diag\.gaps\.shift\(\)/.test(src),
    "the last six gaps between counted presses must be kept");

/* 3. the hooks sit on the two real paths: an OK press arriving, and a press becoming a bead */
/* 18 Dec 2026 (owner): a repeat is no longer a bare return - it opens the dhikr's virtue and gives that press
   back - but it must still never reach diagRaw() or pressBead(), and a real press must still be counted raw. */
assert.ok(/if \(e\.repeat\) \{[\s\S]{0,600}?return;\s*\}/.test(src), "a repeat must leave the count path");
assert.ok(/if \(e\.repeat\) \{[\s\S]{0,600}?E\(\)\.untick[\s\S]{0,240}?show\("fadl"\)/.test(src),
    "a held OK must give its press back and open the virtue");
assert.ok(/st\.holdUsed = false;\s*\n\s*diagRaw\(\);/.test(src), "an arriving OK press must be counted as raw");
/* 13 Dec 2026: the count moved from release to press (his remote never sends keyup), so the hook now sits
   on the keydown path: diagCounted() then pressBead(), behind the 100 ms autorepeat guard. */
assert.ok(/st\._lastCountAt = _now;\s*diagCounted\(\);\s*pressBead\(\);/.test(src), "a press that becomes a bead must be counted on the press");
assert.ok(/if \(st\._lastCountAt && _now - st\._lastCountAt < 100\) return;/.test(src), "the 100 ms autorepeat guard must be there");

/* 4. it touches nothing else: no early return, no counter reset, no timing constant in the hooks */
assert.ok(!/diagRaw\(\);[^\n]*return;/.test(src), "the diag hook must not change the key path");
assert.ok(!/E\(\)\.reset[^\n]*diag/.test(src), "the diag must never reset the counter");

console.log("ok   tasbih diag: gated on ?diag=1, raw and counted presses, last six gaps, no behaviour change");
