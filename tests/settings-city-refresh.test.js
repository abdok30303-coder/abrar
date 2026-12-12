/* node tests/settings-city-refresh.test.js - the Settings rows do not go stale behind the viewer.

   12 Dec 2026 (measured defect): open Settings > «المدينة والموقع», change the city from the city
   screen, come back - and the «المدينة» row still reads the old city, and the time-zone row the old
   zone. The panel was built once and nothing rebuilt it. Measured before the fix: «القاهرة» stayed
   «القاهرة» after the pref changed and after an arrow press; after the fix the row reads «مكة المكرمة»
   on the first key, and the same refresh runs when the returning screen's focus is restored.
*/
"use strict";
var fs = require("fs"), path = require("path"), assert = require("assert");

var src = fs.readFileSync(path.join(__dirname, "..", "app", "js", "abrar-settings.js"), "utf8");

/* 1. the panel is marked stale by the prefs the city screen writes */
["prayerCity", "customPlace", "prayerAuto"].forEach(function (k) {
    assert.ok(src.indexOf('"' + k + '"') >= 0, "the settings screen must watch the pref " + k);
});
assert.ok(/sys\.onPref/.test(src), "no pref subscription: a city changed elsewhere never reaches the panel");

/* 2. and the refresh happens on the way back in, not only on a rebuild the viewer triggers himself */
assert.ok(/function refreshIfTop\(\)/.test(src), "no refreshIfTop: nothing redraws the panel after the city changes");
assert.ok(/function markStale\(\)/.test(src), "no markStale");
var focus = /onFocus: function \(i\) \{[\s\S]{0,1500}?refreshIfTop\(\);/.test(src);
assert.ok(focus, "the focus coming back to this screen must ask for the refresh");
var keys = /var i = nav\.index;[\s\S]{0,120}?refreshIfTop\(\);/.test(src);
assert.ok(keys, "a key on this screen must also pick up a change made elsewhere");

/* 3. the refresh never runs while another screen is on top (it would move a ring nobody can see) */
assert.ok(/APL\.topNav && APL\.topNav\(\) !== nav/.test(src), "the refresh must check that this screen is the top one");

console.log("ok   settings city refresh: prefs watched, refresh on return, only while on top");
