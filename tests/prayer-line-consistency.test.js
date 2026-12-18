/* node tests/prayer-line-consistency.test.js - one prayer time, one number on screen.

   The Home Screen prints the next prayer three ways at once: the hero's «أذان الفجر …» line, the
   countdown beside it, and the same prayer's cell in the times strip. In one state on screen the line
   read «٣:١٥ ص» while the countdown only worked for «٥:٣١ ص» - two sources for one number. This test
   boots the shipped bundle in a real browser, with a fixed clock, and checks on the rendered DOM that:

     - the adhan line's clock time is the time the countdown counts to (within a minute, because the
       countdown rounds its minutes up), and
     - the strip's cell for that same prayer prints the same clock time.

   Six cases: before Fajr, after Isha, on two different days, and in a city other than Makkah (Cairo).
   The clock is faked by replacing Date before the bundle loads, so the app's own "now" is the instant
   the case names; the city is the one the app is seeded with, as on a real TV. */
"use strict";
var fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");

var ROOT = path.join(__dirname, "..");
var CHROME = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].filter(function (p) { return fs.existsSync(p); })[0];
if (!CHROME) { console.log("skip prayer-line-consistency: no Chrome on this machine"); process.exit(0); }

var MAKKAH = { id: "makkah", name: "Makkah", lat: 21.4225, lon: 39.8262, tz: "Asia/Riyadh" };
var CAIRO = { id: "cairo", name: "Cairo", lat: 30.0444, lon: 31.2357, tz: "Africa/Cairo" };

/* each case: the instant the app must think it is, and the city it is in */
var CASES = [
    { name: "Makkah before Fajr", utc: Date.UTC(2026, 11, 17, 23, 0), city: MAKKAH },
    { name: "Makkah after Isha", utc: Date.UTC(2026, 11, 18, 20, 30), city: MAKKAH },
    { name: "Makkah before Fajr, June", utc: Date.UTC(2026, 5, 9, 23, 0), city: MAKKAH },
    { name: "Makkah after Isha, June", utc: Date.UTC(2026, 5, 10, 19, 0), city: MAKKAH },
    { name: "Cairo before Fajr", utc: Date.UTC(2026, 11, 18, 0, 0), city: CAIRO },
    { name: "Cairo after Isha", utc: Date.UTC(2026, 11, 18, 21, 0), city: CAIRO }
];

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

/* the probe: read the three numbers off the rendered page and say, in the title, whether they agree */
fs.writeFileSync(path.join(dir, "plprobe.js"), [
    "window.addEventListener('load', function () {",
    "  setTimeout(function () {",
    "    function digits(s) { var m = { '\\u0660': '0', '\\u0661': '1', '\\u0662': '2', '\\u0663': '3', '\\u0664': '4', '\\u0665': '5', '\\u0666': '6', '\\u0667': '7', '\\u0668': '8', '\\u0669': '9' };",
    "      return String(s || '').replace(/[\\u0660-\\u0669]/g, function (c) { return m[c]; }); }",
    "    function txt(sel) { var n = document.querySelector(sel); return n ? digits((n.textContent || '').replace(/\\s+/g, ' ').trim()) : null; }",
    "    try { if (APL.alert) APL.alert.close(); } catch (e) {}",
    "    try { if (APL.firstRun) APL.firstRun.close(); } catch (e) {}",
    "    try { if (APL.abrarHome && !APL.abrarHome.isOpen()) APL.abrarHome.open(); } catch (e) {}",
    "    var adhan = txt('.ah-hero__adhan');",
    "    var count = txt('.ah-hero__count');",
    "    var names = [].slice.call(document.querySelectorAll('.ah-t__n')).map(function (n) { return (n.textContent || '').trim(); });",
    "    var cells = [].slice.call(document.querySelectorAll('.ah-t__v')).map(function (n) { var v = digits((n.textContent || '')); var mm = /(\\d{1,2}):(\\d{2})/.exec(v); return mm ? (mm[1] + ':' + mm[2]) : null; });",
    "    if (!adhan || !count || !names.length) { document.title = 'PL-FAIL nothing on screen: adhan=' + adhan + ' count=' + count + ' cells=' + names.length; return; }",
    "    var hm = /(\\d{1,2}):(\\d{2})/.exec(adhan);",
    "    if (!hm) { document.title = 'PL-FAIL no clock in the adhan line: ' + adhan; return; }",
    "    var lineMin = (+hm[1] % 24) * 60 + (+hm[2]);",
    "    var nums = count.match(/\\d+/g) || [];",
    "    if (nums.length < 2) { document.title = 'PL-FAIL no numbers in the countdown: ' + count; return; }",
    "    var left = (+nums[0]) * 60 + (+nums[1]);",
    /* the app's «now» is the CITY's clock, not this machine's: read it from the bar, the way a person reads it */
    "    var clock = txt('.ah-top__clock');",
    "    var ck = /(\\d{1,2}):(\\d{2})/.exec(clock || '');",
    "    if (!ck) { document.title = 'PL-FAIL no clock in the top bar: ' + clock; return; }",
    "    var nowMin = (+ck[1] % 12) * 60 + (+ck[2]);",
    "    if (!/\\u0635|AM/.test(clock || '')) nowMin += 720;",
    "    var target = (nowMin + left) % 1440;",
    "    var diff = Math.abs(target - lineMin); if (diff > 720) diff = 1440 - diff;",
    "    var pname = (adhan.match(/أذان\\s+(\\S+)/) || [])[1] || '';",
    "    var idx = names.indexOf(pname);",
    "    var cell = idx >= 0 ? cells[idx] : null;",
    "    var why = [];",
    "    if (diff > 1) why.push('countdown-target=' + Math.floor(target / 60) + ':' + ('0' + (target % 60)).slice(-2) + ' line=' + hm[1] + ':' + hm[2]);",
    "    if (!cell) why.push('no strip cell for ' + pname + ' in [' + names.join(',') + ']');",
    "    else if (+cell.split(':')[0] % 24 !== +hm[1] % 24 || +cell.split(':')[1] !== +hm[2]) why.push('cell=' + cell + ' line=' + hm[1] + ':' + hm[2]);",
    "    document.title = why.length ? ('PL-FAIL ' + why.join(' | ')) : ('PL-OK ' + pname + ' ' + hm[1] + ':' + hm[2] + ' left=' + left);",
    "  }, 3600);",
    "});"
].join("\n"));

var index = fs.readFileSync(path.join(dir, "index.html"), "utf8");
var port = 8933 + (process.pid % 40);
var server = cp.spawn("python3", ["-m", "http.server", String(port)], { cwd: dir, stdio: "ignore" });

function finish(code, msg) {
    try { server.kill("SIGKILL"); } catch (e) {}
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {}
    if (msg) console.log(msg);
    process.exit(code);
}

/* the fake clock and the seeded city, written before the bundle so the app reads them as its own */
function caseHtml(cs) {
    var off = cs.utc - Date.now();
    /* the clock is FROZEN at the case's instant, not shifted: Chrome runs this page on a virtual clock that
       races forward, and a shifted clock let the app's "now" drift between the reads (two of six cases
       disagreed on the server for exactly that reason). A frozen clock makes every case deterministic. */
    var fixed = cs.utc;
    var prefs = { city: cs.city.name, country: cs.city.tz, prayerCity: cs.city.id, prayerAlerts: true, adhan: true, language: "ar", theme: "dark", fontScale: "100" };
    var seed = "<script>(function(){var R=Date,O=" + off + ",FIXED=" + fixed + ";function F(a,b,c,d,e,f,g){var n=arguments.length;" +
        "if(n===0)return new R(FIXED);if(n===1)return new R(a);return new R(a,b,c,d,e,f,g);}" +
        "F.prototype=R.prototype;F.now=function(){return FIXED};F.parse=R.parse;F.UTC=R.UTC;window.Date=F;" +
        "try{localStorage.setItem('apl.prefs'," + JSON.stringify(JSON.stringify(prefs)) + ");" +
        "localStorage.setItem('apl.city'," + JSON.stringify(JSON.stringify(cs.city)) + ");" +
        "localStorage.setItem('apl.newsSeen','9.9.9');localStorage.setItem('apl.newsSeenEver','1');" +
        "localStorage.setItem('apl.firstrun.city','1');}catch(e){}})();</script>";
    return index.replace('<script src="js/build.js"></script>',
        seed + '\n    <script src="stub.js"></script>\n    <script src="js/build.js"></script>\n    <script src="plprobe.js"></script>');
}

function runCase(cs, cb) {
    var file = path.join(dir, "case-" + cs.name.replace(/[^a-z0-9]+/gi, "-") + ".html");
    fs.writeFileSync(file, caseHtml(cs));
    var dom = "";
    try {
        dom = cp.execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--no-sandbox", "--hide-scrollbars",
            "--window-size=1920,1080", "--virtual-time-budget=30000",
            "--user-data-dir=" + path.join(dir, "prof-" + cs.name.replace(/[^a-z0-9]+/gi, "-")),
            "--dump-dom", "http://127.0.0.1:" + port + "/" + path.basename(file)],
            { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: 60000 });
    } catch (e) { return cb("the browser did not return a page: " + (e && e.message)); }
    var m = /<title>([^<]*)<\/title>/.exec(dom);
    var title = m ? m[1] : "";
    if (title.indexOf("PL-OK") === 0) return cb(null, title);
    if (title.indexOf("PL-FAIL") === 0) return cb(title);
    return cb("no answer from the probe (title: " + (title || "empty") + ")");
}

setTimeout(function () {
    var bad = [], done = 0, i = 0;
    (function next() {
        if (i >= CASES.length) {
            if (bad.length) finish(1, "FAIL prayer-line-consistency: " + bad.length + " of " + CASES.length + " cases disagree:\n  " + bad.join("\n  "));
            return finish(0, "ok   prayer-line-consistency: " + CASES.length + " cases - the adhan line, the countdown's target and the strip's cell are the same clock time");
        }
        var cs = CASES[i++];
        runCase(cs, function (err, ok) {
            if (err) bad.push(cs.name + ": " + err);
            done++;
            next();
        });
    })();
}, 900);
