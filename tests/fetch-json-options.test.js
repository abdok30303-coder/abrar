/* Review round 17, 1 Jan 2027: fetchJSON wrote its abort signal onto the caller's options object, so two requests
   sharing one options object left the first one un-abortable and its timeout unable to stop it. The function now
   works on a copy. Measured here: the caller's object is untouched and each request carries its own signal. */
var fs = require("fs");
var src = fs.readFileSync(__dirname + "/../app/js/timers.js", "utf8");
var a = src.indexOf("    function fetchJSON("), b = src.indexOf("    APL.fetchJSON = fetchJSON;");
if (a < 0 || b < 0) throw Error("fetchJSON not found in timers.js");
var block = src.slice(a, b);

function mk() {
    var seen = [], signals = [];
    var APL = {};
    function Ctl() { this.signal = { id: ++signals.length }; signals.push(this.signal); this.abort = function () { this.aborted = true; }; }
    var g = {
        Promise: Promise,
        AbortController: Ctl,
        setTimeout: function () { return 0; },
        clearTimeout: function () {},
        fetch: function (url, o) { seen.push({ url: url, o: o }); return Promise.resolve({ ok: true, json: function () { return Promise.resolve({ ok: 1 }); } }); }
    };
    new Function("global", "APL", "function TX(s){return s;}\n" + block + "\n; return fetchJSON;")(g, APL);
    return { call: g.__f, seen: seen, signals: signals, fetch: function (u, ms, o) { return new Function("global", "APL", "function TX(s){return s;}\n" + block + "\n; return fetchJSON;")(g, APL)(u, ms, o); } };
}

var one = mk();
var shared = { busyWord: "x" };
var p1 = one.fetch("https://a.test/1", 1000, shared);
var p2 = one.fetch("https://a.test/2", 1000, shared);
if (shared.signal !== undefined) throw Error("the caller's options object was given a signal");
if (shared.busyWord !== "x") throw Error("the caller's options were changed");
if (one.seen.length !== 2) throw Error("both requests went out");
if (one.seen[0].o === one.seen[1].o) throw Error("the two requests share one options object");
if (!one.seen[0].o.signal || !one.seen[1].o.signal || one.seen[0].o.signal === one.seen[1].o.signal) throw Error("each request has its own signal");
if (one.seen[0].o.busyWord !== "x") throw Error("the options were passed on");
Promise.all([p1, p2]).then(function () {
    console.log("ok   fetchJSON copies the caller's options: no shared signal, both requests carry their own");
}, function (e) { console.error("FAIL", e); process.exit(1); });
