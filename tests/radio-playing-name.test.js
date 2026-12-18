/* 13 Dec 2026 (owner, on his TV): «بس مبتعرضش اسم المحطة اللي شغالة». The screen named the station from the saved
   preference only (sys.pref("radioStation")), so a station that started from the home widget, the prayer page or
   a resumed stream left the player card and the playing row on the last saved choice. The stream that is really
   playing is in APL.radio.state().url, so the screen now resolves the name from that URL first. */
var fs = require("fs");
var src = fs.readFileSync(__dirname + "/../app/js/abrar-radio.js", "utf8");
function ok(c, m) { if (!c) throw Error(m); }
function grab(name) {
    var at = src.indexOf("function " + name + "(");
    if (at < 0) throw Error("function " + name + " not found");
    var i = src.indexOf("{", at), depth = 0;
    for (var j = i; j < src.length; j++) {
        var c = src[j];
        if (c === "{") depth++;
        else if (c === "}") { depth--; if (!depth) return src.slice(i, j + 1); }
    }
    throw Error("unbalanced braces in " + name);
}
/* 18 Dec 2026 (report item 62): playingId keeps its URL map in two module-level variables now, so the extracted
   function needs them declared beside it. They are module state, not part of the answer. */
var code = "var uIdx = null, uIdxKey = \"\";\nfunction urlIndexOf() " + grab("urlIndexOf") + "\nfunction curId() " + grab("curId") + "\nfunction playingId() " + grab("playingId");

function run(pref, state, stations) {
    var S = function () { return stations; };
    var R = function () { return { state: function () { return state; } }; };
    var rs = function () { return state; };
    var sys = { pref: function () { return pref; } };
    return new Function("S", "R", "rs", "sys", code + "\nreturn playingId();")(S, R, rs, sys);
}

var stations = {
    list: [{ id: "quran" }, { id: "cairo" }, { id: "saudi" }],
    urls: function (id) {
        if (id === "cairo") return ["https://a.example/cairo-1", "https://a.example/cairo-2"];
        if (id === "saudi") return ["https://a.example/saudi-1"];
        return ["https://a.example/quran-1"];
    },
    get: function (id) { return { id: id }; }
};

/* the saved choice says "quran" but the stream that is playing is Cairo's second mirror */
ok(run("quran", { playing: true, url: "https://a.example/cairo-2" }, stations) === "cairo",
   "the station that is really playing wins over the saved preference");
ok(run("quran", { playing: true, url: "https://a.example/saudi-1" }, stations) === "saudi", "and follows the stream");
/* nothing playing: the saved station is still the right answer for the card */
ok(run("saudi", { playing: false, url: "" }, stations) === "saudi", "with nothing playing the saved station is used");
/* an unknown stream must not invent a station */
ok(run("saudi", { playing: true, url: "https://elsewhere.example/x" }, stations) === "saudi", "an unknown stream falls back");
/* a damaged station table must not throw */
ok(run("saudi", { playing: true, url: "https://a.example/cairo-1" }, null) === "saudi", "no station table falls back");
ok(run("saudi", { playing: true, url: "https://a.example/cairo-1" }, { list: [{ id: "cairo" }] }) === "saudi", "no urls() falls back");

/* the three places that show the name ask playingId, not curId */
ok(/var id = playingId\(\), o = id \? S\(\)\.get\(id\) : null;/.test(src), "the player card names the playing station");
ok(/fillRows\(body, items\(\), playingId\(\)\);/.test(src), "the list marks the playing station");
ok(/fillRows\(listBody, list, playingId\(\)\);/.test(src), "and so does the refilled list");
ok(/ard__btn--orig" \+ \(playingId\(\) \? "" : " is-on"\)/.test(src), "the original-radio button follows it too");

console.log("PASS: radio: the name and the marker follow the stream that is playing, not only the saved choice");
