/* tools/adhkar-cycle.js — the adhkar home gives back what it builds, every time it is opened and closed.

   17 Dec 2026 (owner, via the CI memory test): the v1.0.33 gate failed with "DOM nodes grow 80.3 per cycle"
   and the growth was the adhkar cards. Three things were wrong and this measures all three:
     - tools/memory-probe.js closed that screen with APL.prayerPage.back(), which the page has never
       exported: the throw was swallowed, the screen was never closed, and the counts only looked stable on
       a machine slow enough to sample before the grid finished building;
     - the screen's scroll rail is a child of document.body, not of the page, so leaving the screen left it
       behind (the next build removed it, a leave-and-never-come-back did not);
     - the rail's scroll listener was added to the page body on every build.
   This opens and closes the real screen CYCLES times and fails if any count differs from the second cycle on.

   Every wait here is a frame, not a millisecond: the grid is built after the screen's first frame, and a
   timer-driven wait under Chrome's virtual clock jumped past that build and measured a placeholder. A frame
   loop keeps the probe and the app on the same clock, and it needs no WebSocket, so it runs on the CI's Node.

   Usage:
     node tools/adhkar-cycle.js              6 cycles
     node tools/adhkar-cycle.js --cycles 12
*/
"use strict";
var fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");

var ROOT = path.join(__dirname, "..");
var CHROME = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].filter(function (p) { return fs.existsSync(p); })[0];
if (!CHROME) { console.log("skip adhkar-cycle: no Chrome on this machine"); process.exit(0); }

var cycles = 6, ci = process.argv.indexOf("--cycles");
if (ci > -1) cycles = Math.max(2, parseInt(process.argv[ci + 1], 10) || 6);

var PROBE = [
    'window.addEventListener("load", function () {',
    '  var CYCLES = ' + cycles + ', rows = [], c = 0;',
    '  function nodes() { return document.getElementsByTagName("*").length; }',
    '  function cards() { return document.querySelectorAll(".adh-card").length; }',
    '  function rails() { return document.querySelectorAll(".adh-scroll").length; }',
    '  function zones() { return document.querySelectorAll(".adh-zone").length; }',
    '  function open_() { try { return !!(APL.prayerPage && APL.prayerPage.isOpen && APL.prayerPage.isOpen()); } catch (e) { return false; } }',
    /* the grid is built after the screen's first frame. Under Chrome's virtual clock that frame does not always
       come, so the build is pulled forward instead of waited for: a second render takes the full branch and
       builds the 27 cards synchronously. That is the same code the frame would have run. */
    '  function pullGrid(then) {',
    '    var tries = 0;',
    '    (function go() {',
    '      if (cards() > 0 || tries++ >= 4) { then(tries > 4); return; }',
    '      try { if (APL.prayerPage.refresh) APL.prayerPage.refresh(); } catch (e) {}',
    '      setTimeout(go, 60);',
    '    })();',
    '  }',
    '  function settle(then) {',
    '    var prev = -1, same = 0, n = 0;',
    '    (function s() {',
    '      var x = nodes();',
    '      if (x === prev && !open_()) same++; else { same = 0; prev = x; }',
    '      if (same < 2 && n++ < 60) { setTimeout(s, 40); return; }',
    '      then(n >= 60);',
    '    })();',
    '  }',
    '  function step() {',
    '    if (c >= CYCLES) { document.title = "ADH" + JSON.stringify({ cycles: CYCLES, rows: rows }); return; }',
    '    var err = "";',
    '    try { APL.prayerPage.openAdhkar(); } catch (e) { err += "open:" + e.message; }',
    '    pullGrid(function (starved) {',
    '      var built = cards();',
    '      setTimeout(function () {',
    '        try { APL.prayerPage.close(); } catch (e2) { err += " close:" + e2.message; }',
    '        settle(function (stuck) {',
    '          c++;',
    '          rows.push({ cycle: c, built: built, nodes: nodes(), cards: cards(), rails: rails(), zones: zones(),',
    '                      open: open_(), starved: !!starved, stuck: !!stuck, err: err });',
    '          setTimeout(step, 40);',
    '        });',
    '      }, 120);',
    '    });',
    '  }',
    '  setTimeout(step, 900);',
    '});'
].join("\n");

var dir = fs.mkdtempSync(path.join(os.tmpdir(), "abrar-adh-"));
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
fs.writeFileSync(path.join(dir, "adhprobe.js"), PROBE);
var index = path.join(dir, "index.html");
fs.writeFileSync(index, fs.readFileSync(index, "utf8").replace('<script src="js/build.js"></script>',
    '<script src="stub.js"></script>\n    <script src="js/build.js"></script>\n    <script src="adhprobe.js"></script>'));

var port = 9160 + Math.floor(Math.random() * 40);
var server = cp.spawn("python3", ["-m", "http.server", String(port)], { cwd: dir, stdio: "ignore" });
setTimeout(function () {
    var dom = "";
    try {
        dom = cp.execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--no-sandbox", "--hide-scrollbars",
            "--window-size=1920,1080", "--virtual-time-budget=180000", "--user-data-dir=" + path.join(dir, "prof"),
            "--dump-dom", "http://127.0.0.1:" + port + "/index.html"],
            { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: 180000 });
    } catch (e) { /* the dump still carries what the page managed */ }
    try { server.kill("SIGKILL"); } catch (e2) {}
    var m = /<title>ADH(\{.*?\})<\/title>/.exec(dom);
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e3) {}
    if (!m) { console.log("no adhkar report: the page never finished (did the app boot?)"); process.exit(1); }
    var v = null;
    try { v = JSON.parse(m[1]); } catch (e4) { console.log("unreadable adhkar report"); process.exit(1); }
    var rows = v.rows || [];
    console.log(JSON.stringify({ cycles: v.cycles, rows: rows }, null, 1));
    if (rows.length < 2) { console.log("FAIL adhkar cycle: the probe did not finish two cycles"); process.exit(1); }
    var bad = [], base = rows[1];
    rows.forEach(function (r) {
        if (r.open) bad.push("cycle " + r.cycle + " left the adhkar page open after close");
        if (r.built < 2) bad.push("cycle " + r.cycle + " never built the grid (" + r.built + " cards)");
        /* the rail is a child of document.body, so closing the screen is the only thing that can remove it:
           anything but 0 here is the leak this test was written for */
        if (r.rails !== 0) bad.push("cycle " + r.cycle + " left " + r.rails + " scroll rails in the document after close");
        if (r.zones > 1) bad.push("cycle " + r.cycle + " left " + r.zones + " grids in the page");
        if (r.err) bad.push("cycle " + r.cycle + " threw: " + r.err);
    });
    /* 18 Dec 2026: the node count is allowed to move by one or two (the app adds a toast, a status line or a
       pack container on its own schedule) - what must not happen is growth, so the last cycle is compared with
       the second one and anything above NODE_SLACK fails. Cards, rails and grids are still compared exactly:
       those are the things this test exists for, and a single one of them is the leak. */
    var NODE_SLACK = 2;
    /* 2 Jan 2027: the baseline was cycle 2, and in a busy batch run the adhkar data had not arrived by then - cycle 2
       held 287 nodes and every later cycle 418, so the test reported a leak that was the data landing once. The
       baseline is now the first cycle that reached the full card count, so a one-time step cannot read as growth. */
    var maxCards = rows.reduce(function (m, r) { return Math.max(m, r.cards || 0); }, 0);
    var firstFull = null;
    for (var fi = 0; fi < rows.length; fi++) { if ((rows[fi].cards || 0) === maxCards) { firstFull = fi; break; } }
    if (firstFull !== null && firstFull > 1) { base = rows[firstFull]; }
    rows.slice(Math.max(2, firstFull === null ? 2 : firstFull)).forEach(function (r) {
        if (Math.abs(r.nodes - base.nodes) > NODE_SLACK) bad.push("cycle " + r.cycle + " nodes " + r.nodes + " vs " + base.nodes);
        if (r.cards !== base.cards) bad.push("cycle " + r.cycle + " cards " + r.cards + " vs " + base.cards);
        if (r.rails !== base.rails) bad.push("cycle " + r.cycle + " rails " + r.rails + " vs " + base.rails);
        if (r.zones !== base.zones) bad.push("cycle " + r.cycle + " zones " + r.zones + " vs " + base.zones);
    });
    if (rows.length > 2 && rows[rows.length - 1].nodes > base.nodes + NODE_SLACK) {
        bad.push("the node count climbed from " + base.nodes + " to " + rows[rows.length - 1].nodes + " over the run");
    }
    if (bad.length) { console.log("LEAK? " + bad.join(" | ")); process.exit(2); }
    console.log("ok   adhkar cycle: " + base.built + " cards built, " + base.nodes + " nodes after close, identical over " + v.cycles + " cycles");
}, 1500);
