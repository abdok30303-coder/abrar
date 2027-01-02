/* tools/cold-open.js — every screen whose module is lazy, opened COLD: a fresh page, the press at 600 ms, before
   any idle preload has had a chance. This is the check that would have caught both defects of 2 Jan 2027 (the
   adhkar grid and the hadith doors opening empty because their module was not there yet).

     node tools/cold-open.js              every lazy screen
     node tools/cold-open.js --screen adhkar

   For each screen it reports: did the module exist at the press, did the screen open (node count), and how long the
   load + open took. A screen that reports "opened: false" is a dead press on a real TV.
*/
"use strict";
var fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");

var ROOT = path.join(__dirname, "..");
var CHROME = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].filter(function (p) { return fs.existsSync(p); })[0];
if (!CHROME) { console.log("skip cold-open: no Chrome on this machine"); process.exit(0); }

var args = process.argv.slice(2);
function opt(n, d) { var i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; }
var ONLY = opt("--screen", "");
var PRESS = parseInt(opt("--press", "600"), 10);

/* the entry a viewer's press goes through, and the module that has to be there afterwards */
var SCREENS = [
    ["adhkar", "APL.prayerPage.openAdhkar()", "APL.adhkarLib && APL.adhkarLib.length", ".adh-card"],
    ["hadith", "APL.prayerPage.openRiyad()", "APL.riyad", ".adhh-tile"],
    ["tasbih", "APL.openTasbih && APL.openTasbih()", "APL.tasbih", ".tb-box .tb-bead, .tb-box .tb-marker"],
    ["listen", "APL.openListen && APL.openListen()", "APL.quranAudio", ".qa-pill, .qa-wrap, [class^=qa-]"],
    ["zakat", "APL.openZakat && APL.openZakat()", "APL.zakat", "[class^=zk], [class*=zakat]"],
    ["mawareeth", "APL.openMaw && APL.openMaw()", "APL.mawareeth", "[class^=mw], [class*=mawarith]"],
    ["qada", "APL.openQada && APL.openQada()", "APL.qada", "[class^=qd], [class*=qada]"],
    ["tracker", "APL.openTracker && APL.openTracker()", "APL.tracker", "[class^=tr], [class*=track]"],
    ["sahaba", "APL.abrarSahaba && APL.abrarSahaba.open()", "APL.abrarSahaba", ".sah .ard__row, .ard__list--flat .ard__row"],
    /* 2 Jan 2027: talawat is lazy now, so a direct APL.abrarTalawat.open() is a no-op on a cold page - the real
       entry is the radio's «تلاوات مختارة» row, which is where a viewer goes. */
    ["talawat", "(function(){ try { APL.abrarRadio.open(); } catch (e) {} setTimeout(function(){ var b = document.querySelector('.ard__btn--talawat'); if (b) b.dispatchEvent(new MouseEvent('click', { bubbles: true })); }, 400); return true; })()", "APL.abrarTalawat", ".tlw"],
    /* 2 Jan 2027: the four screens inside js/prayer-page.js that the bar and the drawer open directly. They are in
       the boot bundle today, so they cannot be "not loaded yet" - but a dead press on any of them is the same
       failure, and nothing was pressing them from a cold page until now. */
    ["prayer", "APL.prayerPage.open()", "APL.prayerPage", ".pw__grid, .pw__col"],
    ["hekam", "APL.prayerPage.openHekam()", "APL.prayerPage", ".adhh-grid--hk .adhh-tile, .adhh-tile"],
    ["weather", "APL.prayerPage.openWeather()", "APL.prayerPage", "[class*=wx], [class*=weather], .aplpage__body"],
    ["stations", "APL.prayerPage.openStations()", "APL.prayerPage", ".ard__row"]
];
if (ONLY) SCREENS = SCREENS.filter(function (s) { return s[0] === ONLY; });

var dir = fs.mkdtempSync(path.join(os.tmpdir(), "abrar-cold-"));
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
var version = (/\"version\":\s*\"([^\"]+)\"/.exec(fs.readFileSync(path.join(ROOT, "app", "js", "build.js"), "utf8")) || [])[1] || "1";

var port = 8991;
var server = cp.spawn("python3", ["-m", "http.server", String(port)], { cwd: dir, stdio: "ignore" });
process.on("exit", function () { try { server.kill("SIGKILL"); } catch (e) {} });

/* Wait for the ROWS, not just the module: a lazy screen finishes drawing a frame or two after its module arrives,
   and stopping at "ready" reports a screen that draws fine as a dead press (adhkar, 2 Jan, 512 nodes, 0 rows). */
function probeFor(entry, moduleExpr, gridSel) {
    return "(function(){" +
        "var t0=Date.now(), out={entry:" + JSON.stringify(entry) + "};" +
        "setTimeout(function(){" +
        "  try{ out.moduleAtPress = !!(" + moduleExpr + "); }catch(e){ out.moduleAtPress='err'; }" +
        "  try{ " + entry + "; }catch(e){ out.threw = String(e.message||e); }" +
        "  var iv=setInterval(function(){" +
        "    var n=document.getElementsByTagName('*').length;" +
        "    var grid=0; try{ grid=document.querySelectorAll(" + JSON.stringify(gridSel) + ").length; }catch(e){}" +
        "    var ready=false; try{ ready = !!(" + moduleExpr + "); }catch(e){}" +
        "    if((ready && grid>0 && n>150) || Date.now()-t0>8000){" +
        "      clearInterval(iv); out.ms=Date.now()-t0; out.nodes=n; out.grid=grid; out.ready=ready;" +
        "      out.opened = ready && n>150 && grid>0;   /* ready at press or after = the press still lands; only grid>0 means it drew */" +
        "      var d=document.createElement('div'); d.id='diag'; d.textContent='DIAG::'+JSON.stringify(out); document.body.appendChild(d);" +
        "    }" +
        "  },120);" +
        "}, " + PRESS + ");" +
    "})();";
}

setTimeout(function () {
    var rows = [];
    SCREENS.forEach(function (sc) {
        var site = path.join(dir, "index.html");
        var html = fs.readFileSync(site, "utf8");
        var base = html.replace(/<script src="cold-probe\.js"><\/script>/, "");
        fs.writeFileSync(path.join(dir, "cold-probe.js"), probeFor(sc[1], sc[2], sc[3]));
        var seeded = base.replace('<script src="js/build.js">',
            "<script>try{localStorage.setItem('apl.newsSeen'," + JSON.stringify(version) + ");localStorage.setItem('apl.newsSeenEver','1');" +
            "localStorage.setItem('apl.firstrun.city','1');localStorage.setItem('apl.prefs',JSON.stringify({language:'ar',prayerCity:'makkah'}));}catch(e){}</script>" +
            '<script src="js/build.js">');
        fs.writeFileSync(site, seeded.replace("</body>", '<script src="cold-probe.js"></script></body>'));
        var dom = "";
        try {
            dom = cp.execFileSync(CHROME, ["--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars",
                "--window-size=1920,1080", "--virtual-time-budget=30000", "--user-data-dir=" + path.join(dir, "prof-" + sc[0]),
                "--dump-dom", "http://127.0.0.1:" + port + "/index.html"],
                { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: 60000 });
        } catch (e) { rows.push({ screen: sc[0], err: "browser: " + (e && e.message) }); return; }
        var m = /DIAG::(.*?)<\/div>/.exec(dom);
        if (!m) { rows.push({ screen: sc[0], err: "no diag" }); return; }
        var r = JSON.parse(m[1]); r.screen = sc[0];
        rows.push(r);
    });
    var bad = 0;
    rows.forEach(function (r) {
        if (r.err) { bad++; console.log(r.screen.padEnd(11) + " ERROR " + r.err); return; }
        if (!r.opened) bad++;
        console.log(r.screen.padEnd(11) + (r.opened ? "OPENED  " : "DEAD    ") +
            " moduleAtPress=" + r.moduleAtPress + " ready=" + r.ready + " nodes=" + r.nodes + " grid=" + r.grid + " ms=" + r.ms + (r.threw ? " threw=" + r.threw : ""));
    });
    console.log("COLD DEAD PRESSES: " + bad);
    try { server.kill("SIGKILL"); } catch (e) {}
    process.exit(bad ? 2 : 0);
}, 1200);
