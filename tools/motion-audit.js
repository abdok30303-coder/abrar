/* tools/motion-audit.js - what is still MOVING on every screen, with reduce-motion on and off.

   2 Jan 2027 (owner's order: motion is one of the graphics items). The app carries a reduce-motion preference and
   59 CSS animation declarations; the question a viewer feels is not how many are declared but how many are still
   running when he asked for less motion. This walks the real page, per screen, and reports every running animation
   the browser knows about (document.getAnimations(): CSS animations and transitions), split into finite and
   infinite - an infinite one never stops on its own, so it costs the TV every frame forever.

     node tools/motion-audit.js                 # every screen, reduce-motion on and off
     node tools/motion-audit.js --screen radio
     node tools/motion-audit.js --mode off      # only the normal state

   2 Jan 2027 (main, from Raad's group): the ayah tile lost the descenders of its numbers because the tile had
   overflow:hidden and 3-6px more content than height, and the same pattern turned up in four radio stat cards.
   Fixing four by hand leaves the fifth, so this walks the real page: for every element whose computed overflow
   is hidden/clip and that holds text, it compares scrollHeight/scrollWidth with clientHeight/clientWidth and
   reports the ones where the content is bigger than the box (the text is being cut).

     node tools/clip-audit.js                 # every screen, 100% and 150%
     node tools/clip-audit.js --scale 150     # one scale
     node tools/clip-audit.js --screen radio  # one screen

   Lazy screens (zakat, mawareeth, qada, tracker, sahaba, drip, kids) load their module on first use and are
   not in this sweep yet: APL.zakat is undefined until abrar-calc's loader has run.

   The floor: a fractional line-height (1.6 x 32px = 51.2) rounds the line box up and the box down, so
   scrollHeight sits 1px over clientHeight on every row of that class. That 1px is the browser's rounding, not
   a glyph outside the box (the line box is centred on the font's em box, and the ink is inside it - checked by
   eye at 150% on the adhkar tiles and the radio cards). Rows are therefore split: CUT means the box is more
   than 1px smaller than its content or the text overflows sideways, and everything else is reported as
   "within a rounding pixel".

   An element that clips on purpose (text-overflow: ellipsis, or a known scroller) is reported separately: the
   count that matters is CUT = clipped, overflowing, and not asking for an ellipsis.
*/
"use strict";
var fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");
var ROOT = path.join(__dirname, "..");
var CHROME = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].filter(function (p) { return fs.existsSync(p); })[0];
if (!CHROME) { console.log("skip clip audit: no Chrome on this machine"); process.exit(0); }

var args = process.argv.slice(2);
function opt(n, d) { var i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; }
var SETTLE = parseInt(opt("--settle", "1200"), 10);
var ONLY = opt("--screen", "");
var LANG = opt("--lang", "ar");   /* 2 Jan 2027: French is the longest interface and runs ltr - the same boxes clip differently */
var MODES = opt("--mode", "on,off").split(",");   /* on = the viewer asked for less motion */

var SCREENS = [
    ["home", ""],
    ["prayer", "APL.prayerPage.open()"],
    ["adhkar", "APL.prayerPage.openAdhkar()"],
    ["hadith", "APL.prayerPage.openRiyad()"],
    ["hekam", "APL.prayerPage.openHekam()"],
    ["weather", "APL.prayerPage.openWeather()"],
    ["mushaf", "APL.openQuran ? APL.openQuran() : APL.quran.open()"],
    ["listen", "APL.openListen ? APL.openListen() : APL.quranAudio.open()"],
    ["radio", "APL.abrarRadio.open()"],
    ["tasbih", "APL.tasbih.open()"],
    ["calc", "APL.abrarCalc.open()"],
    ["settings", "APL.abrarSettings.open()"],
    ["khatma", "APL.khatma.open()"],
    ["tasks", "APL.tasksPage.open()"]
];
if (ONLY) SCREENS = SCREENS.filter(function (s) { return s[0] === ONLY; });

var dir = fs.mkdtempSync(path.join(os.tmpdir(), "abrar-motion-"));
process.on("exit", function () { try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {} });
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

var PROBE = "(" + function (screens, modes, settle) {
    function name(el) {
        var s = el.tagName ? el.tagName.toLowerCase() : String(el);
        if (el.id) s += "#" + el.id;
        var cl = (el.className || "").toString().trim().split(/\s+/).filter(Boolean).slice(0, 2);
        if (cl.length) s += "." + cl.join(".");
        return s;
    }
    function scan() {
        var anims = [];
        try { anims = document.getAnimations ? document.getAnimations() : []; } catch (e) { return { err: String(e).slice(0, 50) }; }
        var rows = [];
        for (var i = 0; i < anims.length; i++) {
            var a = anims[i], eff = null, target = null;
            try { eff = a.effect; target = eff && eff.target; } catch (e) {}
            var timing = (eff && eff.getTiming) ? eff.getTiming() : {};
            var iters = timing.iterations;
            rows.push({
                el: target ? name(target) : "(detached)",
                kind: a.constructor && a.constructor.name,
                name: (a.animationName || a.transitionProperty || ""),
                iter: iters === Infinity ? "infinite" : iters,
                dur: timing.duration,
                play: a.playState
            });
        }
        var running = rows.filter(function (r) { return r.play === "running"; });
        return {
            n: rows.length, running: running.length,
            infinite: running.filter(function (r) { return r.iter === "infinite"; }),
            names: running.map(function (r) { return r.kind + ":" + r.name + " on " + r.el; })
        };
    }
    var out = [], si = 0, mi = 0;
    function step() {
        if (si >= screens.length) { document.title = "MOTION" + JSON.stringify(out); return; }
        var sc = screens[si], mode = modes[mi];
        document.body.classList.toggle("reduce-motion", mode === "on");
        var ran = false;
        try { if (sc[1]) { (new Function(sc[1]))(); ran = true; } } catch (e) { out.push({ screen: sc[0], mode: mode, err: String(e).slice(0, 50) }); }
        setTimeout(function () {
            var res = scan();
            out.push({ screen: sc[0], mode: mode, n: res.n, running: res.running, infinite: res.infinite, names: res.names });
            try { if (ran && APL.closeTop) APL.closeTop(); } catch (e) {}
            setTimeout(function () {
                mi++;
                if (mi >= modes.length) { mi = 0; si++; }
                step();
            }, 300);
        }, settle);
    }
    setTimeout(step, 2200);
}.toString() + ")(" + JSON.stringify(SCREENS) + "," + JSON.stringify(MODES) + "," + SETTLE + ")";

function version() {
    try { return (/"version":\s*"([^"]+)"/.exec(fs.readFileSync(path.join(ROOT, "app", "js", "build.js"), "utf8")) || [])[1] || "1"; }
    catch (e) { return "1"; }
}
var index = path.join(dir, "index.html");
var html = fs.readFileSync(index, "utf8");
html = html.replace('<script src="js/build.js"></script>',
    "<script>try{localStorage.setItem('apl.newsSeen'," + JSON.stringify(version()) + ");localStorage.setItem('apl.newsSeenEver','1');" +
    "localStorage.setItem('apl.firstrun.city','1');localStorage.setItem('apl.prefs',JSON.stringify({language:'" + LANG + "',prayerCity:'makkah'}));}catch(e){}</script>\n    <script src=\"js/build.js\"></script>");
html = html.replace("</body>", '<script>setTimeout(function(){' + PROBE + ";},2200);</script>\n</body>");
fs.writeFileSync(index, html);

var port = 8981;
var server = cp.spawn("python3", ["-m", "http.server", String(port)], { cwd: dir, stdio: "ignore" });
function finish(code, msg) { if (msg) console.log(msg); try { server.kill("SIGKILL"); } catch (e) {} process.exit(code); }
setTimeout(function () {
    var dom = "";
    try {
        dom = cp.execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--no-sandbox", "--hide-scrollbars",
            "--window-size=1920,1080", "--virtual-time-budget=180000", "--user-data-dir=" + path.join(dir, "prof"),
            "--dump-dom", "http://127.0.0.1:" + port + "/index.html"],
            { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: 200000 });
    } catch (e) { finish(1, "FAIL clip audit: the browser did not return a page: " + (e && e.message)); }
    var m = /<title>([\s\S]*?)<\/title>/.exec(dom), t = m ? m[1] : "";
    if (t.indexOf("MOTION") !== 0) finish(1, "FAIL motion audit: the probe did not finish (" + t.slice(0, 80) + ")");
    var data = JSON.parse(t.slice(6));
    var bad = 0;
    data.forEach(function (d) {
        if (d.err) { console.log(d.screen + " [reduce-motion " + d.mode + "]: ERROR " + d.err); return; }
        if (d.mode === "on") bad += d.infinite.length;
        console.log(d.screen + " [reduce-motion " + d.mode + "]: " + d.n + " animations, " + d.running + " running, " + d.infinite.length + " infinite");
        (d.infinite || []).slice(0, 6).forEach(function (r) { console.log("    INFINITE " + r.kind + " " + r.name + " on " + r.el); });
        if (d.mode === "on" && d.running) (d.names || []).slice(0, 8).forEach(function (x) { console.log("    running: " + x); });
    });
    console.log("INFINITE WITH REDUCE-MOTION: " + bad);
    finish(bad ? 2 : 0);
}, 1500);
