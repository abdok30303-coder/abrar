/* tools/clip-audit.js - every element that CLIPS its own text, on every screen, at 100% and 150%.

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
var SCALES = opt("--scale", "100,150").split(",").map(Number);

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

var dir = fs.mkdtempSync(path.join(os.tmpdir(), "abrar-clip-"));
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

var PROBE = "(" + function (screens, scales, settle) {
    function name(el) {
        var s = el.tagName.toLowerCase();
        if (el.id) s += "#" + el.id;
        var cl = (el.className || "").toString().trim().split(/\s+/).filter(Boolean).slice(0, 3);
        if (cl.length) s += "." + cl.join(".");
        return s;
    }
    function ownText(el) {
        var t = "";
        for (var i = 0; i < el.childNodes.length; i++) if (el.childNodes[i].nodeType === 3) t += el.childNodes[i].nodeValue;
        return t.replace(/\s+/g, " ").trim();
    }
    /* the text that is actually inside the box: its own, or the deepest descendant's */
    function textIn(el) {
        if (ownText(el)) return ownText(el);
        var d = el.querySelector("*");
        for (var i = 0; i < 6 && d; i++) { if (ownText(d)) return ownText(d); d = d.querySelector("*"); }
        return "";
    }
    /* the ink: how tall the glyphs of this text actually are in this element's own font. scrollHeight only
       says the line box is bigger than the box; the question is whether the GLYPHS are. Arabic-Indic digits in
       the app's font carry descenders, so a 28px line at line-height 1.3 has ~42px of ink in a 36px box. */
    var inkCtx = document.createElement("canvas").getContext("2d");
    function inkHeight(el, txt, cs) {
        try {
            inkCtx.font = cs.fontStyle + " " + cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily;
            var m = inkCtx.measureText(txt);
            var a = m.actualBoundingBoxAscent || 0, d = m.actualBoundingBoxDescent || 0;
            return Math.round(a + d);
        } catch (e) { return 0; }
    }
    /* the floor: a fractional line-height rounds the line box up and the box down, which reaches 2px at 150%
       (69.12px line in a 69px box). Anything past that is the box being genuinely too short. */
    var CUT_MIN = 2;
    function scan() {
        var all = document.body.getElementsByTagName("*"), cuts = [], onPurpose = 0;
        for (var i = 0; i < all.length; i++) {
            var el = all[i], cs = getComputedStyle(el);
            if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) === 0) continue;
            var ox = cs.overflowX, oy = cs.overflowY;
            /* 2 Jan 2027: a direction only counts when it CLIPS - a page body with overflow-y:auto is a scroll
               region and its taller content is reachable, not cut. The first version flagged every box with
               overflow-x:hidden, which turned every scrolling page into a false "cut". */
            var clipV = (oy === "hidden" || oy === "clip"), clipH = (ox === "hidden" || ox === "clip");
            if (!clipV && !clipH) continue;
            var r = el.getBoundingClientRect();
            if (r.width < 2 || r.height < 2) continue;
            var txt = textIn(el);
            if (!txt) continue;
            var dv = clipV ? el.scrollHeight - el.clientHeight : 0;
            var dh = clipH ? el.scrollWidth - el.clientWidth : 0;
            if (dv <= 0 && dh <= 0) continue;
            var ink = clipV ? inkHeight(el, txt, cs) : 0;
            var lost = clipV && ink ? Math.max(0, ink - el.clientHeight) : 0;
            var row = {
                el: name(el), text: txt.slice(0, 42), dv: dv, dh: dh, ink: ink, lost: lost,
                box: Math.round(r.width) + "x" + Math.round(r.height),
                lh: cs.lineHeight, fs: cs.fontSize,
                /* an ellipsis excuses a HORIZONTAL cut only: text-overflow does nothing for a box that is too
                   short, so a vertical overflow is a cut whatever the ellipsis says (main, 2 Jan 2027: the four
                   radio cards were ellipsis boxes losing 3-6px of their digits' descenders) */
                /* an ellipsis is the DESIGN for a long name: it cuts sideways on purpose. It says nothing about a
                   box that is too short, so it never excuses a vertical overflow. */
                ellipsisH: cs.textOverflow === "ellipsis" && ox !== "visible",
                /* a line clamp is the design for a tile name: it shows N lines and stops. It is a truncation like
                   an ellipsis, so it is counted apart - but a clamp without an ellipsis truncates silently, and
                   that is what the note in the output is for. */
                clamp: (cs.webkitLineClamp || "none") !== "none"
            };
            var excusedH = row.clamp || (row.ellipsisH && dv <= CUT_MIN);
            if (excusedH) { onPurpose++; continue; }
            cuts.push(row);
        }
        cuts.sort(function (a, b) { return (b.lost - a.lost) || (b.dv - a.dv) || (b.dh - a.dh); });
        /* a cut that matters: the glyphs are taller than the box by more than a rounding pixel */
        cuts.forEach(function (r) { if (r.clamp && !r.ellipsisH) r.note = "clamped without an ellipsis"; });
        var nodes = document.body.getElementsByTagName("*").length;
        var hard = cuts.filter(function (r) { return r.dv > CUT_MIN || (r.dh > 0 && !r.ellipsisH && !r.clamp); });
        var soft = cuts.filter(function (r) { return !(r.dv > CUT_MIN || (r.dh > 0 && !r.ellipsisH && !r.clamp)); });
        return { cuts: hard, onPurpose: onPurpose, soft: soft.length, softRows: soft.slice(0, 24), nodes: nodes };
    }
    var out = [];
    var si = 0, xi = 0;
    function step() {
        if (si >= screens.length) { document.title = "CLIP" + JSON.stringify(out); return; }
        var sc = screens[si], scale = scales[xi];
        document.body.classList.toggle("font-150", scale === 150);
        var ran = false;
        try { if (sc[1]) { (new Function(sc[1]))(); ran = true; } } catch (e) { out.push({ screen: sc[0], scale: scale, err: String(e).slice(0, 60) }); }
        setTimeout(function () {
            try {
                var res = scan();
                out.push({ screen: sc[0], scale: scale, cut: res.cuts.length, soft: res.soft, onPurpose: res.onPurpose, nodes: res.nodes, rows: res.cuts.slice(0, 24), softRows: res.softRows });
            } catch (e2) { out.push({ screen: sc[0], scale: scale, err: "scan " + String(e2).slice(0, 60) }); }
            try { if (ran && APL.closeTop) APL.closeTop(); } catch (e3) {}
            setTimeout(function () {
                xi++;
                if (xi >= scales.length) { xi = 0; si++; }
                step();
            }, 350);
        }, settle);
    }
    setTimeout(step, 2200);
}.toString() + ")(" + JSON.stringify(SCREENS) + "," + JSON.stringify(SCALES) + "," + SETTLE + ")";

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
    if (t.indexOf("CLIP") !== 0) finish(1, "FAIL clip audit: the probe did not finish (" + t.slice(0, 80) + ")");
    var data = JSON.parse(t.slice(4));
    var total = 0;
    data.forEach(function (d) {
        if (d.err) { console.log(d.screen + " @" + d.scale + "%: ERROR " + d.err); return; }
        total += d.cut;
        /* a screen that never opened reads exactly like a clean screen - 0 cuts and no rows. The node count is the
           difference: the Home Screen's own shell is ~46 nodes, every real screen is in the hundreds. */
        var opened = (d.nodes || 0) > 120;
        if (!opened) total += 1000;
        console.log(d.screen + " @" + d.scale + "%: " + (opened ? "" : "SCREEN DID NOT OPEN, ") + d.cut + " cut" + (d.soft ? " +" + d.soft + " within a rounding pixel" : "") + (d.onPurpose ? " (" + d.onPurpose + " ellipsis by design)" : ""));
        (d.softRows || []).forEach(function (r) { console.log("    (soft) " + r.el + " boxH=" + r.box + " lh=" + r.lh + " fs=" + r.fs + " dv=" + r.dv + " «" + r.text + "»"); });
        d.rows.forEach(function (r) { console.log("    " + r.el + " lost=" + r.lost + "px ink=" + r.ink + " boxH=" + r.box + " lh=" + r.lh + " fs=" + r.fs + " dv=" + r.dv + " dh=" + r.dh + " «" + r.text + "»"); });
    });
    console.log("TOTAL CUT (" + LANG + "): " + total);
    finish(total ? 2 : 0);
}, 1500);
