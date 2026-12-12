/* node tests/tasbih-diag.test.js - the temporary counter measuring screen exists, and only under ?diag=1.

   12 Dec 2026 (owner): he asked for a measuring screen on the tasbih so he can photograph two numbers
   from his own TV instead of us guessing why presses go missing. It must be diagnostic only: no
   counting change, no timing change, and it must never appear on a normal start.
*/
"use strict";
var fs = require("fs"), path = require("path"), assert = require("assert");

var src = fs.readFileSync(path.join(__dirname, "..", "app", "js", "tasbih.js"), "utf8");

/* 1. behind the flag, and only the flag */
assert.ok(/var DIAG = \/\[\?&\]diag=1\/\.test\(/.test(src), "the diag screen must be gated on ?diag=1");
assert.ok(/if \(DIAG\) \{[\s\S]{0,1200}?box\.appendChild\(diag\.el\)/.test(src), "the diag box is only built under the flag");

/* 2. it records the two numbers the owner photographs: presses the remote sent, and presses counted */
assert.ok(/function diagRaw\(\) \{ if \(!DIAG\) return; diag\.raw\+\+/.test(src), "no raw press counter");
assert.ok(/function diagCounted\(\) \{\s*if \(!DIAG\) return;\s*diag\.counted\+\+/.test(src), "no counted press counter");
assert.ok(/diag\.gaps\.push\(now - diag\.lastAt\); if \(diag\.gaps\.length > 6\) diag\.gaps\.shift\(\)/.test(src),
    "the last six gaps between counted presses must be kept");

/* 3. the hooks sit on the two real paths: an OK press arriving, and a press becoming a bead */
assert.ok(/if \(e\.repeat\) return;[^\n]*\n\s*diagRaw\(\);/.test(src), "an arriving OK press must be counted as raw");
assert.ok(/diagCounted\(\); pressBead\(\);/.test(src), "a press that becomes a bead must be counted");

/* 4. it touches nothing else: no early return, no counter reset, no timing constant in the hooks */
assert.ok(!/diagRaw\(\);[^\n]*return;/.test(src), "the diag hook must not change the key path");
assert.ok(!/E\(\)\.reset[^\n]*diag/.test(src), "the diag must never reset the counter");

console.log("ok   tasbih diag: gated on ?diag=1, raw and counted presses, last six gaps, no behaviour change");
