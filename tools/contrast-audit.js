/* tools/contrast-audit.js — every text colour against the background it is actually drawn on, for every theme.

   Round P3 (the group measured .ab-cardsrc__url at 2.48:1 and 2.85:1). Guessing which pairs are weak is not
   evidence, so this walks the real page in a real browser, once per theme, and reports the pairs that fail:

     node tools/contrast-audit.js            # all six themes, Home screen
     node tools/contrast-audit.js --hash '#ar' --settle 2500

   For each element that draws its own text it takes the computed colour and the first ancestor with a non-transparent
   background, composites that background over what is behind it, and computes the WCAG ratio. Text under 3:1 is
   reported as FAIL, under 4.5:1 as WEAK (the owner's target is 4.5:1; 3:1 is the floor for large text).
   It prints a summary and the worst fifteen pairs per theme as JSON.
*/
"use strict";
var fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");

var ROOT = path.join(__dirname, "..");
var CHROME = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].filter(function (p) { return fs.existsSync(p); })[0];
if (!CHROME) { console.log("skip contrast audit: no Chrome on this machine"); process.exit(0); }

var args = process.argv.slice(2);
function opt(name, dflt) { var i = args.indexOf(name); return i >= 0 ? args[i + 1] : dflt; }
var SETTLE = parseInt(opt("--settle", "2500"), 10);
var THEMES = (opt("--themes", "glass,lite,mashrabiya,night,nightink,sepia")).split(",");
var OPEN = opt("--open", "");   /* a screen to open before the audit: any JS, run in the page */
var SHOT = opt("--shot", "");   /* --shot out.png: capture the same page instead of auditing it */
var THEME1 = opt("--theme", "");

var dir = fs.mkdtempSync(path.join(os.tmpdir(), "abrar-contrast-"));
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
fs.copyFileSync(path.join(ROOT, "tools", "preview", "stub.js"), path.join(dir, "stub.js"));

var PROBE = "(" + function (themes, openJs) {
    function lum(c) {
        var m = c.map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
        return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2];
    }
    function ratio(a, b) { var l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); }
    function parse(s) {
        var m = /rgba?\(([^)]+)\)/.exec(s || "");
        if (!m) return null;
        var p = m[1].split(",").map(function (x) { return parseFloat(x); });
        return { rgb: [p[0], p[1], p[2]], a: p.length > 3 ? p[3] : 1 };
    }
    function over(fg, bg) {
        var a = fg.a;
        return [fg.rgb[0] * a + bg[0] * (1 - a), fg.rgb[1] * a + bg[1] * (1 - a), fg.rgb[2] * a + bg[2] * (1 - a)];
    }
    function bgOf(el) {
        var cur = el, stack = [];
        while (cur && cur.nodeType === 1) {
            var c = parse(getComputedStyle(cur).backgroundColor);
            if (c && c.a > 0) { stack.push(c); if (c.a >= 0.999) break; }
            cur = cur.parentElement;
        }
        var base = [10, 15, 26];   /* the boot colour, what is behind everything */
        for (var i = stack.length - 1; i >= 0; i--) base = over(stack[i], base);
        return base;
    }
    function name(el) {
        var s = el.tagName.toLowerCase();
        if (el.id) s += "#" + el.id;
        var cl = (el.className || "").toString().trim().split(/\s+/).filter(Boolean).slice(0, 3);
        if (cl.length) s += "." + cl.join(".");
        return s;
    }
    function ownText(el) {
        var t = "";
        for (var i = 0; i < el.childNodes.length; i++) {
            var n = el.childNodes[i];
            if (n.nodeType === 3) t += n.nodeValue;
        }
        return t.replace(/\s+/g, " ").trim();
    }
    try { if (openJs) (new Function(openJs))(); } catch (e) { document.title = "OPENFAIL " + e.message; return; }
    var out = {};
    themes.forEach(function (th) {
        document.documentElement.setAttribute("data-theme", th);
        var all = document.body.getElementsByTagName("*"), rows = [];
        for (var i = 0; i < all.length; i++) {
            var el = all[i], txt = ownText(el);
            if (!txt) continue;
            var cs = getComputedStyle(el);
            if (cs.visibility === "hidden" || cs.display === "none" || parseFloat(cs.opacity) === 0) continue;
            var r = el.getBoundingClientRect();
            if (r.width < 2 || r.height < 2) continue;
            var fg = parse(cs.color);
            if (!fg || fg.a === 0) continue;
            var bg = bgOf(el);
            var drawn = over(fg, bg);
            var size = parseFloat(cs.fontSize), weight = parseInt(cs.fontWeight, 10) || 400;
            var large = size >= 24 || (size >= 18.66 && weight >= 700);
            rows.push({ el: name(el), text: txt.slice(0, 40), ratio: Math.round(ratio(drawn, bg) * 100) / 100,
                color: cs.color, bg: "rgb(" + bg.map(Math.round).join(",") + ")", px: Math.round(size), large: large });
        }
        rows.sort(function (a, b) { return a.ratio - b.ratio; });
        out[th] = {
            n: rows.length,
            fail3: rows.filter(function (x) { return x.ratio < 3; }).length,
            weak45: rows.filter(function (x) { return x.ratio >= 3 && x.ratio < 4.5; }).length,
            worst: rows.slice(0, 15)
        };
    });
    document.title = "CONTRAST" + JSON.stringify(out);
}.toString() + ")(" + JSON.stringify(THEMES) + "," + JSON.stringify(OPEN) + ")";

var index = path.join(dir, "index.html");
var html = fs.readFileSync(index, "utf8");
var seed = "<script>try{localStorage.setItem('apl.newsSeen'," + JSON.stringify(version()) + ");localStorage.setItem('apl.newsSeenEver','1');localStorage.setItem('apl.firstrun.city','1');}catch(e){}</script>";
html = html.replace('<script src="js/build.js"></script>',
    '<script src="stub.js"></script>\n    ' + seed + '\n    <script src="js/build.js"></script>');
if (SHOT && THEME1) html = html.replace('<script src="js/build.js"></script>',
    '<script>document.documentElement.setAttribute("data-theme",' + JSON.stringify(THEME1) + ');</script>\n    <script src="js/build.js"></script>');
/* 1 Jan 2027 (main, verified by Raad's group): the probe that runs --open was injected ONLY when --shot was
   absent, so --shot --open silently ignored the screen and captured the Home screen instead. Any picture
   taken that way was not the screen it claimed. The probe now runs in both modes; in --shot mode it only
   opens the screen (the full audit loop would repaint the theme before the capture) and reports a marker
   that the capture step refuses to save without. */
var SHOTPROBE = "(function(){try{" + (OPEN || "") + ";document.title='OPENOK';}catch(e){document.title='OPENFAIL '+e.message;}})()";
html = html.replace("</body>", '<script>setTimeout(function(){' + (SHOT ? SHOTPROBE : PROBE) + ';},' + SETTLE + ');</script>\n</body>');
fs.writeFileSync(index, html);
function version() {
    try { return (/"version":\s*"([^"]+)"/.exec(fs.readFileSync(path.join(ROOT, "app", "js", "build.js"), "utf8")) || [])[1] || "1"; }
    catch (e) { return "1"; }
}

var port = 8973;
var server = cp.spawn("python3", ["-m", "http.server", String(port)], { cwd: dir, stdio: "ignore" });
function finish(code, msg) { if (msg) console.log(msg); try { server.kill("SIGKILL"); } catch (e) {} process.exit(code); }
setTimeout(function () {
    var dom = "";
    try {
        var extra = SHOT ? ["--screenshot=" + path.resolve(SHOT), "--window-size=1920,1223", "--dump-dom"] : ["--dump-dom"];
        dom = cp.execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--no-sandbox", "--hide-scrollbars",
            "--window-size=1920,1080", "--virtual-time-budget=60000", "--user-data-dir=" + path.join(dir, "prof")]
            .concat(extra).concat(["http://127.0.0.1:" + port + "/index.html"]), { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: 110000 });
    } catch (e) { finish(1, "FAIL contrast audit: the browser did not return a page: " + (e && e.message)); }
    if (SHOT) {
        var ms = /<title>([\s\S]*?)<\/title>/.exec(dom), mt = ms ? ms[1] : "";
        if (mt.indexOf("OPENFAIL") === 0) { try { fs.unlinkSync(path.resolve(SHOT)); } catch (e) {} finish(1, "FAIL shot: --open threw: " + mt.slice(9, 90)); }
        if (OPEN && mt.indexOf("OPENOK") !== 0) { try { fs.unlinkSync(path.resolve(SHOT)); } catch (e) {} finish(1, "FAIL shot: the --open probe never ran, so the picture is not the screen you asked for (" + mt.slice(0, 60) + ")"); }
        finish(0, "shot: " + path.resolve(SHOT) + (OPEN ? " (screen opened)" : " (Home)"));
    }
    var m = /<title>([\s\S]*?)<\/title>/.exec(dom);
    var t = m ? m[1] : "";
    if (t.indexOf("CONTRAST") !== 0) finish(1, "FAIL contrast audit: the probe did not finish (" + t.slice(0, 80) + ")");
    var data = JSON.parse(t.slice("CONTRAST".length));
    var bad = 0;
    Object.keys(data).forEach(function (th) {
        var d = data[th];
        bad += d.fail3;
        console.log(th + ": " + d.n + " text runs, " + d.fail3 + " under 3:1, " + d.weak45 + " between 3 and 4.5");
    });
    console.log(JSON.stringify(data, null, 1));
    finish(bad ? 2 : 0);
}, 1500);
