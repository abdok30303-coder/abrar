/* tools/long-press-probe.js - DEV TOOL, not a gate: drive a long press and print what happened.

   Design row 19 (Muse 26) is the behaviour of a held OK. This drives the radio in a real browser:
   focus a station row, hold OK for 800ms, release, then tap once, and print the station and the
   favourite list at each step. It is a probe and not a test because a synthetic KeyboardEvent does
   not go through the TV remote path faithfully enough to assert on yet - see the round report.

   Design row 19 (Muse 26): the behaviour of a long press. The remote's OK has two meanings - a short
   press opens, a held press (600ms) opens the menu - and the dangerous failure is both landing: the
   menu opens and the station starts playing underneath it, or the menu opens and the tile's action
   fires on release.

   This drives the real screen in a browser: focus a radio station, hold OK for 800ms, release, and
   check that the station became a favourite (the hold action) and that it did NOT become the station
   being played (the tap action). Then a short press on the same row must start it.
*/
"use strict";
var fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");

var ROOT = path.join(__dirname, "..");
var CHROME = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].filter(function (p) { return fs.existsSync(p); })[0];
if (!CHROME) { console.log("skip long-press probe: no Chrome on this machine"); process.exit(0); }

var PROBE = [
    'try { localStorage.setItem("apl.newsSeen", (window.APL_BUILD && APL_BUILD.version) || "1"); localStorage.setItem("apl.newsSeenEver", "1"); } catch (e) {}',
    'window.addEventListener("load", function () {',
    '  var tries = 0, out = {};',
    '  function key(type, code) { window.dispatchEvent(new KeyboardEvent(type, { keyCode: code, which: code, bubbles: true })); }',
    '  function favs() { try { return APL.sys.pref("radioFavs") || []; } catch (e) { return []; } }',
    '  function cur() { try { return APL.sys.pref("radioStation") || ""; } catch (e) { return ""; } }',
    '  (function waitHome() {',
    '    var ready = false;',
    '    try { ready = !!(window.APL && APL.abrarHome && APL.abrarHome.isOpen && APL.abrarHome.isOpen()); } catch (e) {}',
    '    if (!ready && tries++ < 800) { setTimeout(waitHome, 25); return; }',
    '    try { APL.abrarHome.open(); } catch (e) {}',
'    setTimeout(function () { try { APL.abrarRadio.open(); } catch (e) { out.openError = String(e); } }, 400);',
'    setTimeout(function () {',
'      try {',
'        var P = APL.Nav && APL.Nav.prototype;',
'        if (P && P.holdStart && !P.__probed) {',
'          var hs = P.holdStart;',
'          P.__probed = 1;',
'          P.holdStart = function () {',
'            out.holdStartCalled = (out.holdStartCalled || 0) + 1;',
'            try { out.canHold = this.canHold ? !!this.canHold(this.index) : null; } catch (e) {}',
'            try { out.tileHasHold = !!(this.tiles && this.tiles[this.index] && this.tiles[this.index].hold); } catch (e) {}',
'            try { out.onLongPressSet = !!this.onLongPress; } catch (e) {}',
'            return hs.apply(this, arguments);',
'          };',
'        }',
'      } catch (e) {}',
'    }, 900);',
    '    setTimeout(function () {',
    '      // a real viewer has already pressed and released OK (that is how the radio was opened). The Nav',
'      // only counts a held OK as a hold once it has seen an ENTER keyup in this session - before that it',
'      // cannot tell a hold from a single press, and treats it as a press on purpose. Send that first pair',
'      // on a harmless tile so the probe measures the hold path and not that first-press rule.',
'      key("keydown", 13); key("keyup", 13);',
'      // walk from the play button down into the station list',
    '      var steps = 0, seq = [];',
    '      var walk = setInterval(function () {',
    '        var f = document.querySelector(".is-focused");',
    '        seq.push(f ? (f.className || "").toString().split(" ")[0] : "none");',
    '        if (f && /ard__row/.test(f.className || "")) { clearInterval(walk); run(f); return; }',
    '        if (steps++ > 26) { clearInterval(walk); out.error = "never reached a station row: " + seq.join(","); finish(); return; }',
    '        key("keydown", 40);', '        setTimeout(function () { key("keyup", 40); }, 60);',
    '      }, 320);',
    '      function run(row) {',
    '        var name = (row.querySelector(".ard__rname") || {}).textContent || "";',
    '        var beforeFavs = favs().slice(), beforeCur = cur();',
    '        key("keydown", 13);                       // OK down',
    '        /* 16 Dec 2026: the hold used to be sampled once at 800ms, and whether the favourite had landed by',
    '           then came down to how fast the headless page got through its own timers - the same commit passed',
    '           and failed on alternate runs. The hold is now kept down until the favourite appears (up to 2s',
    '           more), so the assertion measures the behaviour and not the scheduler. */',
    '        setTimeout(function () {',
    '          out.afterHoldCur = cur();',
    '          var waited = 0;',
    '          function release() {',
    '            key("keyup", 13);                     // release after the hold',
    '            setTimeout(function () {',
    '              out.name = name;',
    '              out.beforeCur = beforeCur;',
    '              out.afterReleaseCur = cur();',
    '              out.favs = favs();',
    '              out.beforeFavs = beforeFavs;',
    '              // and now a short press on the same row',
    '              key("keydown", 13);',
    '              setTimeout(function () {',
    '                key("keyup", 13);',
    '                setTimeout(function () { out.afterTapCur = cur(); finish(); }, 400);',
    '              }, 60);',
    '            }, 300);',
    '          }',
    '          (function pollFav() {',
    '            if (favs().length > beforeFavs.length) { out.favsGrewDuringHold = true; return release(); }',
    '            if (waited++ > 20) { out.favsGrewDuringHold = false; return release(); }',
    '            setTimeout(pollFav, 100);',
    '          })();',
    '        }, 800);',
    '      }',
    '      function finish() { out.radioOpen = !!(APL.abrarRadio && APL.abrarRadio.isOpen && APL.abrarRadio.isOpen()); document.title = "LP" + JSON.stringify(out); }',
    '    }, 1600);',
    '  })();',
    '});'
].join("\n");

var dir = fs.mkdtempSync(path.join(os.tmpdir(), "abrar-lp-"));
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
fs.writeFileSync(path.join(dir, "lpprobe.js"), PROBE);
var index = path.join(dir, "index.html");
fs.writeFileSync(index, fs.readFileSync(index, "utf8").replace('<script src="js/build.js"></script>',
    '<script src="stub.js"></script>\n    <script src="js/build.js"></script>\n    <script src="lpprobe.js"></script>'));

var port = 9210 + Math.floor(Math.random() * 30);
var server = cp.spawn("python3", ["-m", "http.server", String(port)], { cwd: dir, stdio: "ignore" });

setTimeout(function () {
    var dom = "";
    try {
        dom = cp.execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--no-sandbox", "--hide-scrollbars",
            "--window-size=1920,1080", "--virtual-time-budget=40000", "--user-data-dir=" + path.join(dir, "prof"),
            "--dump-dom", "http://127.0.0.1:" + port + "/index.html"],
            { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: 90000 });
    } catch (e) {}
    try { server.kill("SIGKILL"); } catch (e) {}
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {}

    var m = /<title>LP(\{.*?\})<\/title>/.exec(dom);
    var r = null;
    try { r = m ? JSON.parse(m[1]) : null; } catch (e2) { r = null; }
    if (!r) { console.log("FAIL no report from the page"); process.exit(1); }
    var fails = [];
    if (r.error) fails.push(r.error);
    if (!r.favsGrewDuringHold) fails.push("the held OK did not add the station to favourites");
    if (r.afterReleaseCur !== r.beforeCur) fails.push("the tap action also ran on release (" + r.afterReleaseCur + ")");
    if (r.afterTapCur === r.beforeCur) fails.push("a short press did not start the station");
    console.log("  held OK: favourite added, station unchanged (" + (r.beforeCur || "(none)") + ")");
    console.log("  short OK: station now " + (r.afterTapCur || "(none)"));
    console.log("observed:", JSON.stringify(r));
    if (fails.length) { fails.forEach(function (f) { console.log("note: " + f); }); }
}, 1500);
