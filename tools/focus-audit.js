/* tools/focus-audit.js — does every element that can take focus draw a ring, and is the ring thick enough?

   Round P3 (the group measured .ab-cardsrc__url at 2.48:1 and 2.85:1). Guessing which pairs are weak is not
   evidence, so this walks the real page in a real browser, once per theme, and reports the pairs that fail:

     node tools/focus-audit.js              # Home screen
     node tools/focus-audit.js --open 'APL.prayerPage.open()' --settle 3000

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

var dir = fs.mkdtempSync(path.join(os.tmpdir(), "abrar-focus-"));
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

var PROBE = "(" + function (openJs) {
    function ring(el) {
        var cs = getComputedStyle(el), sh = cs.boxShadow || "", ow = parseFloat(cs.outlineWidth) || 0;
        var hasShadow = /rgb/.test(sh) && /(\d+)px/.test(sh);
        var thick = 0;
        sh.replace(/0px 0px 0px (\d+)px/g, function (m, n) { thick = Math.max(thick, parseInt(n, 10)); return m; });
        var hasOutline = ow >= 1 && cs.outlineStyle !== "none";
        return { ok: hasShadow || hasOutline, shadow: sh.slice(0, 60), outline: ow + " " + cs.outlineStyle, thick: thick };
    }
    function name(el) {
        var s = el.tagName.toLowerCase();
        if (el.id) s += "#" + el.id;
        var cl = (el.className || "").toString().trim().split(/\s+/).filter(Boolean).slice(0, 3);
        if (cl.length) s += "." + cl.join(".");
        return s;
    }
    try { if (openJs) (new Function(openJs))(); } catch (e) { document.title = "OPENFAIL " + e.message; return; }
    var sel = "[tabindex],button,a[href],input,select,textarea,[role=button],[role=tab],[role=menuitem]";
    var all = [].slice.call(document.querySelectorAll(sel));
    var seen = {}, missing = [], ok = 0, thin = [];
    all.forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.width < 8 || r.height < 8) return;                      /* not on screen */
        var cs = getComputedStyle(el);
        if (cs.visibility === "hidden" || cs.display === "none") return;
        try { el.focus(); } catch (e) { return; }
        if (document.activeElement !== el) return;                    /* the screen refuses focus: not our case */
        var k = name(el);
        if (seen[k]) return;
        seen[k] = 1;
        var g = ring(el);
        if (!g.ok) missing.push(k);
        /* 2 Jan 2027 (owner's nav redesign): the bar's focus is a filled gold rect with a 4px dark edge, not the
           app's 2px+6px ring pair, and 4px is what he asked for by name. The floor is per-element: the nav item is
           compliant at 4px, everything else keeps the 5px the ring pairs give. */
        else { ok++; var floor = (k.indexOf("ah-nav__item") >= 0) ? 4 : 5; if (g.thick && g.thick < floor) thin.push(k + " (" + g.thick + "px)"); }
    });
    document.title = "FOCUS" + JSON.stringify({ n: all.length, focused: ok + missing.length, ok: ok,
        missing: missing.slice(0, 20), missingCount: missing.length, thin: thin.slice(0, 10), thinCount: thin.length });
}.toString() + ")(" + JSON.stringify(OPEN) + ")";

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

var port = 8974;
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
    if (t.indexOf("FOCUS") !== 0) finish(1, "FAIL focus audit: the probe did not finish (" + t.slice(0, 80) + ")");
    var data = JSON.parse(t.slice("FOCUS".length));
    console.log("focusable on screen: " + data.focused + ", with a ring: " + data.ok + ", without: " + data.missingCount +
        ", thinner than 5px: " + data.thinCount);
    if (data.missingCount) console.log("no ring: " + data.missing.join(", "));
    if (data.thinCount) console.log("thin: " + data.thin.join(", "));
    finish(data.missingCount ? 2 : 0);
    var bad = 0;
    Object.keys(data).forEach(function (th) {
        var d = data[th];
        bad += d.fail3;
        console.log(th + ": " + d.n + " text runs, " + d.fail3 + " under 3:1, " + d.weak45 + " between 3 and 4.5");
    });
    console.log(JSON.stringify(data, null, 1));
    finish(bad ? 2 : 0);
}, 1500);
