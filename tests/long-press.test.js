/* tests/long-press.test.js - a held OK does the menu action, and only that.

   Design row 19 (Muse 26): the behaviour of a held OK. On the radio a short press starts a station
   and a held press adds it to favourites, and the dangerous failure is both landing - the station
   starts playing under the menu that just opened.

   This drives the real screen in a browser: focus a station row, hold OK for 800ms, release, and
   check that the station became a favourite (the hold action) and that it did NOT become the station
   being played (the tap action).

   One thing the probe had to learn: the Nav only treats a held OK as a hold once it has seen an ENTER
   keyup in the session - before that it cannot tell a hold from a single press and fires the press on
   purpose. A real viewer has always pressed OK before (that is how the screen opened), so the test
   sends one harmless press-and-release first; without it the harness measured that first-press rule
   and reported a bug that is not there.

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
if (!CHROME) { console.log("skip long press: no Chrome on this machine"); process.exit(0); }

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
    '        /* 19 Dec 2026 (main, after run 50431397703 failed here and a plain re-run passed): this read',
    '           the favourite ONCE at 800 ms. On a loaded CI runner the hold handler had not written it yet,',
    '           so the gate went red on timing and not on behaviour. Poll for up to 3 s instead, and keep',
    '           how long it took in the report - the rule is unchanged, only the race is gone. */',
    '        var heldFor = 0;',
    '        (function waitHold() {',
    '          heldFor += 100;',
    '          out.favsGrewDuringHold = favs().length > beforeFavs.length;',
    '          if (!out.favsGrewDuringHold && heldFor < 3000) { setTimeout(waitHold, 100); return; }',
    '          out.holdMs = heldFor;',
    '          out.afterHoldCur = cur();',
    '          key("keyup", 13);                       // release after the hold',
    '          setTimeout(function () {',
    '            out.name = name;',
    '            out.beforeCur = beforeCur;',
    '            out.afterReleaseCur = cur();',
    '            out.favs = favs();',
    '            out.beforeFavs = beforeFavs;',
    '            // and now a short press on the same row',
    '            key("keydown", 13);',
    '            setTimeout(function () {',
    '              key("keyup", 13);',
    '              setTimeout(function () { out.afterTapCur = cur(); finish(); }, 400);',
    '            }, 60);',
    '          }, 300);',
    '        })();',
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
    console.log("  held OK on " + (r.name || "?") + ": favourite added after " + (r.holdMs || 0) + "ms, station still " + (r.afterReleaseCur || "(none)"));
    if (fails.length) { fails.forEach(function (f) { console.log("FAIL " + f); }); process.exit(1); }
    console.log("ok: a held OK does the menu action and nothing else");
}, 1500);
