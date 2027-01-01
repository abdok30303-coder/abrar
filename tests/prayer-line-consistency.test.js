/* node tests/prayer-line-consistency.test.js - one prayer time, one number on screen, and it moves.

   The Home Screen prints the next prayer three ways at once: the hero's «أذان الفجر …» line, the countdown
   beside it, the elapsed line under it, and the same prayer's cell in the times strip. Two faults were seen
   on the owner's TV: a line that read «٣:١٥ ص» beside a countdown computed for «٥:٣١ ص», and - worse - a
   countdown that FROZE at 8h30 while the clock beside it moved on.

   So this test does not compare two strings. It freezes the clock at a known instant, then steps it one
   minute at a time for thirty minutes and checks, at every single step, on the rendered DOM:

     now (the bar's clock) + the countdown  ==  the adhan line's clock time   (within a minute: the
                                                countdown rounds its minutes up)
     the countdown never goes UP
     the strip's cell for that prayer prints the same clock time

   A frozen ticker fails at the first step it should have moved. Three instants (before Fajr, before Dhuhr,
   after Isha) at both 1920x1080 and 1280x720.

   The clock is frozen rather than shifted: Chrome runs this page on a virtual clock that races forward, and a
   shifted clock let the app's "now" drift between reads - two of six cases disagreed on the server for exactly
   that reason. Steps are driven both ways: by a remote key press (the app recomputes on any key) and, three
   times, by waiting for the app's own tick with no key at all. */
"use strict";
var fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");

var ROOT = path.join(__dirname, "..");
var CHROME = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].filter(function (p) { return fs.existsSync(p); })[0];
if (!CHROME) { console.log("skip prayer-line-consistency: no Chrome on this machine"); process.exit(0); }

var MAKKAH = { id: "makkah", name: "Makkah", lat: 21.4225, lon: 39.8262, tz: "Asia/Riyadh" };
var CAIRO = { id: "cairo", name: "Cairo", lat: 30.0444, lon: 31.2357, tz: "Africa/Cairo" };

/* three instants a day, each at both sizes */
var INSTANTS = [
    { name: "before Fajr", utc: Date.UTC(2026, 11, 17, 23, 0), city: MAKKAH },
    { name: "before Dhuhr", utc: Date.UTC(2026, 11, 18, 7, 0), city: MAKKAH },
    { name: "after Isha", utc: Date.UTC(2026, 11, 18, 20, 30), city: MAKKAH },
    { name: "Cairo after Isha", utc: Date.UTC(2026, 11, 18, 21, 0), city: CAIRO }
];
var SIZES = [{ w: 1920, h: 1080 }, { w: 1280, h: 720 }];
var CASES = [];
INSTANTS.forEach(function (cs) { SIZES.forEach(function (s) { CASES.push({ name: cs.name + " @" + s.w, utc: cs.utc, city: cs.city, w: s.w, h: s.h }); }); });

var dir = fs.mkdtempSync(path.join(os.tmpdir(), "abrar-plc-"));
function copyTree(from, to) {
    fs.mkdirSync(to, { recursive: true });
    fs.readdirSync(from, { withFileTypes: true }).forEach(function (e) {
        var a = path.join(from, e.name), b = path.join(to, e.name);
        if (e.isDirectory()) copyTree(a, b); else fs.copyFileSync(a, b);
    });
}
["index.html", "js", "css", "images", "fonts", "sounds", "data"].forEach(function (n) {
    var a = path.join(ROOT, "app", n);
    if (!fs.existsSync(a)) return;
    if (fs.statSync(a).isDirectory()) copyTree(a, path.join(dir, n)); else fs.copyFileSync(a, path.join(dir, n));
});
fs.copyFileSync(path.join(ROOT, "tools", "preview", "stub.js"), path.join(dir, "stub.js"));

fs.writeFileSync(path.join(dir, "plprobe.js"), [
    "window.addEventListener('load', function () {",
    "  var DIG = { '\\u0660': '0', '\\u0661': '1', '\\u0662': '2', '\\u0663': '3', '\\u0664': '4', '\\u0665': '5', '\\u0666': '6', '\\u0667': '7', '\\u0668': '8', '\\u0669': '9' };",
    "  function digits(s) { return String(s || '').replace(/[\\u0660-\\u0669]/g, function (c) { return DIG[c]; }); }",
    "  function txt(sel) { var n = document.querySelector(sel); return n ? digits((n.textContent || '').replace(/\\s+/g, ' ').trim()) : null; }",
    "  function hm(s) { var m = /(\\d{1,2}):(\\d{2})/.exec(s || ''); return m ? (+m[1] % 24) * 60 + (+m[2]) : null; }",
    /* 12-hour text to minutes, with the two cases that catch everyone: 12 ص is 00:00 and 12 م is 12:00 */
    "  function hm12(s) {",
    "    var m = /(\\d{1,2}):(\\d{2})/.exec(s || ''); if (!m) return null;",
    "    var h = +m[1], mi = +m[2], pm = /\\u0645|PM|pm/.test(s || ''), am = /\\u0635|AM|am/.test(s || '');",
    "    if (pm && h < 12) h += 12;",
    "    if (am && h === 12) h = 0;",
    "    return (h % 24) * 60 + mi;",
    "  }",
    "  function key() { var e = new KeyboardEvent('keydown', { bubbles: true, cancelable: true }); Object.defineProperty(e, 'keyCode', { get: function () { return 40; } }); document.dispatchEvent(e); }",
    "  function read() {",
    /* 2 Jan 2027 (main): the clock is read from the value the bar writes beside its text (data-h/data-mi/data-pm),
       not by parsing the printed line - a badge word with a «م» in it once turned 2:01 ص into 2:01 م. The text
       parse stays only as a fallback for a bar that does not carry the attributes. */
    "    var clock = (function(){ var n = document.querySelector('.ah-top__clock'); if (!n) return null;",
    "      var h = n.getAttribute('data-h'), mi = n.getAttribute('data-mi'), pm = n.getAttribute('data-pm');",
    "      if (h === null || mi === null) return hm12(txt('.ah-top__clock'));",
    "      var hv = +h; if (pm === '1' && hv < 12) hv += 12; if (pm === '0' && hv === 12) hv = 0;",
    "      return (hv % 24) * 60 + (+mi); })();",
    "    var adhan = txt('.ah-hero__adhan'), count = txt('.ah-hero__count');",
    "    if (clock === null || !adhan || !count) return null;",
    "    var nums = count.match(/\\d+/g) || [];",
    "    if (nums.length < 2) return null;",
    "    var names = [].slice.call(document.querySelectorAll('.ah-t__n')).map(function (n) { return (n.textContent || '').trim(); });",
    "    var cells = [].slice.call(document.querySelectorAll('.ah-t__v')).map(function (n) { return hm12(digits(n.textContent || '')); });",
    "    var pname = (adhan.match(/أذان\\s+(\\S+)/) || [])[1] || '';",
    "    var idx = names.indexOf(pname);",
    "    var line = hm12(adhan);",
    "    return { clock: clock, line: line, left: (+nums[0]) * 60 + (+nums[1]), cell: idx >= 0 ? cells[idx] : null, name: pname };",
    "  }",
    "  setTimeout(function () {",
    "    try { if (APL.alert) APL.alert.close(); } catch (e) {}",
    "    try { if (APL.firstRun) APL.firstRun.close(); } catch (e) {}",
    "    try { if (APL.abrarHome && !APL.abrarHome.isOpen()) APL.abrarHome.open(); } catch (e) {}",
    "    setTimeout(function () {",
    "      var base = window.__CLOCK0, bad = [], prev = null, i, r;",
    "      function check(tag) {",
    "        var v = read();",
    "        if (!v) { bad.push(tag + ': nothing on screen'); return; }",
    "        var diff = Math.abs(((v.clock + v.left) % 1440) - v.line); if (diff > 720) diff = 1440 - diff;",
    "        if (diff > 1) bad.push(tag + ': clock ' + Math.floor(v.clock / 60) + ':' + ('0' + v.clock % 60).slice(-2) + ' + left ' + v.left + ' != line ' + Math.floor(v.line / 60) + ':' + ('0' + v.line % 60).slice(-2));",
    "        if (v.cell === null) bad.push(tag + ': no strip cell for ' + v.name);",
    "        else if (Math.abs(v.cell - v.line) > 1) bad.push(tag + ': cell ' + v.cell + ' != line ' + v.line);",
    "        if (prev !== null && v.left > prev) bad.push(tag + ': the countdown went UP (' + prev + ' -> ' + v.left + ')');",
    "        prev = v.left;",
    "      }",
    "      var step = 0;",
    "      function nextStep() {",
    "        if (step >= 30) { return slowSteps(); }",
    "        step++;",
    "        window.__setClock(base + step * 60000);",
    "        key();",
    "        setTimeout(function () { check('step ' + step); nextStep(); }, 60);",
    "      }",
    "      var slow = 0;",
    "      function slowSteps() {",
    "        if (slow >= 3) { document.title = bad.length ? ('PL-FAIL ' + bad.slice(0, 3).join(' | ')) : ('PL-OK 30 steps + 3 ticker steps'); return; }",
    "        slow++;",
    "        step++;",
    "        window.__setClock(base + step * 60000);",
    "        setTimeout(function () { check('tick step ' + step); slowSteps(); }, 1400);",
    "      }",
    "      nextStep();",
    "    }, 2600);",
    "  }, 0);",
    "});"
].join("\n"));

var index = fs.readFileSync(path.join(dir, "index.html"), "utf8");
var port = 8990 + (process.pid % 9);
var server = cp.spawn("python3", ["-m", "http.server", String(port)], { cwd: dir, stdio: "ignore" });

function finish(code, msg) {
    try { server.kill("SIGKILL"); } catch (e) {}
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {}
    if (msg) console.log(msg);
    process.exit(code);
}

function caseHtml(cs) {
    var fixed = cs.utc;
    var prefs = { city: cs.city.name, country: cs.city.tz, prayerCity: cs.city.id, prayerAlerts: true, adhan: true, language: "ar", theme: "dark", fontScale: "100" };
    var seed = "<script>(function(){var R=Date,FIXED=" + fixed + ";function F(a,b,c,d,e,f,g){var n=arguments.length;" +
        "if(n===0)return new R(FIXED);if(n===1)return new R(a);return new R(a,b,c,d,e,f,g);}" +
        "F.prototype=R.prototype;F.now=function(){return FIXED};F.parse=R.parse;F.UTC=R.UTC;window.Date=F;" +
        "window.__CLOCK0=" + fixed + ";window.__setClock=function(ms){FIXED=ms;};" +
        "try{localStorage.setItem('apl.prefs'," + JSON.stringify(JSON.stringify(prefs)) + ");" +
        "localStorage.setItem('apl.city'," + JSON.stringify(JSON.stringify(cs.city)) + ");" +
        "localStorage.setItem('apl.newsSeen','9.9.9');localStorage.setItem('apl.newsSeenEver','1');" +
        "localStorage.setItem('apl.firstrun.city','1');}catch(e){}})();</script>";
    return index.replace('<script src="js/build.js"></script>',
        seed + '\n    <script src="stub.js"></script>\n    <script src="js/build.js"></script>\n    <script src="plprobe.js"></script>');
}

function runCase(cs, cb) {
    var safe = cs.name.replace(/[^a-z0-9]+/gi, "-");
    var file = path.join(dir, "case-" + safe + ".html");
    fs.writeFileSync(file, caseHtml(cs));
    var dom = "";
    try {
        dom = cp.execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--no-sandbox", "--hide-scrollbars",
            "--window-size=" + cs.w + "," + cs.h, "--virtual-time-budget=120000",
            "--user-data-dir=" + path.join(dir, "prof-" + safe),
            "--dump-dom", "http://127.0.0.1:" + port + "/" + path.basename(file)],
            { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: 110000 });
    } catch (e) { return cb("the browser did not return a page: " + (e && e.message)); }
    var m = /<title>([^<]*)<\/title>/.exec(dom);
    var title = m ? m[1] : "";
    if (title.indexOf("PL-OK") === 0) return cb(null, title);
    if (title.indexOf("PL-FAIL") === 0) return cb(title);
    return cb("no answer from the probe (title: " + (title || "empty") + ")");
}

setTimeout(function () {
    var bad = [], i = 0;
    (function next() {
        if (i >= CASES.length) {
            if (bad.length) finish(1, "FAIL prayer-line-consistency: " + bad.length + " of " + CASES.length + " cases disagree:\n  " + bad.join("\n  "));
            return finish(0, "ok   prayer-line-consistency: " + CASES.length + " cases - 30 one-minute steps each (plus 3 ticker-only steps): now + countdown = the adhan time, the countdown never goes up, the strip's cell matches");
        }
        var cs = CASES[i++];
        runCase(cs, function (err) { if (err) bad.push(cs.name + ": " + err); next(); });
    })();
}, 900);
