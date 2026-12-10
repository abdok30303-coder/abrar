/* node tests/qibla.test.js - the qibla on a TV is a fixed bearing for the chosen city,
   computed from its coordinates. No sensor, no compass, nothing that moves. */
"use strict";
var fs = require("fs"), path = require("path"), assert = require("assert"), vm = require("vm");
var src = fs.readFileSync(path.join(__dirname, "..", "app", "js", "qibla.js"), "utf8");
var sandbox = { window: {}, console: console, Math: Math };
sandbox.window.APL = { prayer: { city: function () { return { name: "Cairo", lat: 30.0444, lon: 31.2357 }; } } };
vm.createContext(sandbox);
vm.runInContext(src, sandbox);
var Q = sandbox.window.APL.qibla;

function near(actual, want, tol, what) {
    assert.ok(Math.abs(actual - want) <= tol, what + ": " + actual + " vs " + want);
}
/* published bearings to the Kaaba from these cities (initial great-circle bearing) */
near(Q.bearing(30.0444, 31.2357), 136.1, 0.6, "Cairo");
near(Q.bearing(51.5074, -0.1278), 118.9, 0.8, "London");
near(Q.bearing(40.7128, -74.0060), 58.5, 0.8, "New York");
near(Q.bearing(-6.2088, 106.8456), 295.1, 0.8, "Jakarta");
near(Q.bearing(24.7136, 46.6753), 243.8, 1.0, "Riyadh (south-west of the Kaaba)");
near(Q.bearing(21.4225, 39.8252), 0, 0.5, "the Kaaba itself is 0");
assert.strictEqual(Q.bearing("x", 1), null, "a bad latitude gives null, never a wrong number");
assert.strictEqual(Q.bearing(95, 10), null, "a latitude past the pole is refused");

/* the screens get the city's own numbers */
var q = Q.current();
assert.strictEqual(q.city, "Cairo");
near(q.bearing, 136.1, 0.6, "current() reads the app's city");

/* the dial is static markup: one arrow, no sensor, no timer */
var svg = Q.dial(210, q.bearing);
assert.ok(svg.indexOf("<svg") === 0 && svg.indexOf("</svg>") > 0, "an svg");
assert.ok((svg.match(/<path/g) || []).length === 1, "exactly one arrow");
assert.ok(svg.indexOf("rotate(136.1") > 0, "the arrow carries the bearing");
assert.ok(!/deviceorientation|magnetometer|setInterval|requestAnimationFrame/.test(svg), "nothing live");
var code = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
assert.ok(!/deviceorientation|magnetometer|DeviceOrientation|gyroscope/i.test(code), "the module reads no sensor at all");

/* direction names */
assert.strictEqual(Q.pointName(136.1, false), "\u062c\u0646\u0648\u0628 \u0634\u0631\u0642", "Cairo points south-east");
assert.strictEqual(Q.pointName(0, true), "north");
assert.strictEqual(Q.pointName(295.1, true), "north-west");
console.log("qibla: ok (bearing from coordinates, static dial, no sensor)");
