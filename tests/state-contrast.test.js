/* tests/state-contrast.test.js - the state tokens must clear the floor, and white@.40 stays banned (round 51).

   Two rules the owner set on 12 Dec 2026 and that nothing was enforcing:

   1. white@.40 is banned on a frame. It measured 3.78:1, under every floor, and it was in the app as a
      card edge.
   2. A state colour must clear 7:1 against the ground it is actually painted on. The error and warning
      grounds are a tint over the app background, so the ground is computed here the same way the browser
      composites it - a figure read off a CSS line is not a measurement.

   This test recomputes both from app/css/custom.css. It fails if a banned alpha comes back, if a state
   token goes missing, or if a state colour drops under the floor.
*/
"use strict";
var fs = require("fs"), path = require("path"), assert = require("assert");
var dir = path.join(__dirname, "..", "app", "css");
var APP_BG = "#070B12";
var FLOOR = 7;

function hex(c) {
    c = c.trim().replace("#", "");
    if (c.length === 3) c = c.split("").map(function (x) { return x + x; }).join("");
    return [parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16)];
}
function over(fg, a, bg) {
    var f = hex(fg), b = hex(bg);
    return f.map(function (v, i) { return Math.round(a * v + (1 - a) * b[i]); });
}
function lum(rgb) {
    var v = rgb.map(function (x) { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
}
function ratio(a, b) {
    var la = lum(a), lb = lum(b), hi = Math.max(la, lb), lo = Math.min(la, lb);
    return (hi + 0.05) / (lo + 0.05);
}
function ground(spec) {
    var m = spec.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+))?\s*\)/);
    if (!m) return hex(spec);
    if (m[4] === undefined || parseFloat(m[4]) === 1) return [+m[1], +m[2], +m[3]];
    return over("#" + [1, 2, 3].map(function (i) { return ("0" + (+m[i]).toString(16)).slice(-2); }).join(""), parseFloat(m[4]), APP_BG);
}

/* 1. white@.40 is banned on a frame */
var banned = [];
fs.readdirSync(dir).forEach(function (f) {
    if (!/\.css$/.test(f)) return;
    var src = fs.readFileSync(path.join(dir, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    var re = /([^{}]+)\{([^{}]*)\}/g, m;
    while ((m = re.exec(src))) {
        m[2].split(";").forEach(function (d) {
            if (!/border/.test(d)) return;
            if (/rgba\(\s*255\s*,\s*255\s*,\s*255\s*,\s*(0?\.4|0?\.40)\s*\)/.test(d)) {
                banned.push(f + " :: " + m[1].replace(/\s+/g, " ").trim());
            }
        });
    }
});
assert.deepStrictEqual(banned, [], "white@.40 is banned on a frame (3.78:1): " + banned.join(" | "));

/* 2. the state tokens clear the floor on the ground they paint */
var custom = fs.readFileSync(path.join(dir, "custom.css"), "utf8");
function tok(name) {
    var m = custom.match(new RegExp("--" + name + "\\s*:\\s*([^;]+);"));
    assert.ok(m, "state token --" + name + " is missing from custom.css");
    return m[1].trim();
}
var states = [["ok", "--ab-state-ok-fg", "--ab-state-ok-bg"], ["err", "--ab-state-err-fg", "--ab-state-err-bg"], ["warn", "--ab-state-warn-fg", "--ab-state-warn-bg"]];
var report = [];
states.forEach(function (s) {
    var fg = tok(s[1].slice(2)), bg = tok(s[2].slice(2));
    var r = ratio(ground(fg), ground(bg));
    report.push(s[0] + " " + r.toFixed(2) + ":1");
    assert.ok(r >= FLOOR, "state " + s[0] + " is " + r.toFixed(2) + ":1, under the " + FLOOR + ":1 floor");
});
console.log("state contrast: " + report.join(" · ") + " (floor " + FLOOR + ":1), white@.40 banned: 0 uses");
