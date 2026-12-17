/* tools/adhkar-cycle.js — the adhkar home gives back what it builds, every time it is opened and closed.

   17 Dec 2026 (owner, via the CI memory test): the v1.0.33 gate failed with "DOM nodes grow 80.3 per cycle"
   and the growth was the adhkar cards. Two things were wrong and both are measured here:
     - the screen's scroll rail is a child of document.body, not of the page, so leaving the screen left it
       behind (the next build removed it, a leave-and-never-come-back did not);
     - the rail's scroll listener was added to the page body on every build.
   And the memory probe closed the screen with APL.prayerPage.back(), which the page has never exported - the
   throw was swallowed and the adhkar screen was never actually closed, which is why the growth only showed up
   on a machine fast enough to finish the grid before the next sample. This test opens and closes the real
   screen CYCLES times and fails if any count differs from the second cycle on.

   Real time, not virtual: the grid is built after the screen's first frame, and virtual time starved that
   frame on the third open, so a virtual-time run measured a placeholder. One Chrome, one CDP session.

   Usage:
     node tools/adhkar-cycle.js              6 cycles
     node tools/adhkar-cycle.js --cycles 12
*/
"use strict";
var fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process"), http = require("http");

var ROOT = path.join(__dirname, "..");
var CHROME = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].filter(function (p) { return fs.existsSync(p); })[0];
if (!CHROME) { console.log("skip adhkar-cycle: no Chrome on this machine"); process.exit(0); }

var cycles = 6, ci = process.argv.indexOf("--cycles");
if (ci > -1) cycles = Math.max(2, parseInt(process.argv[ci + 1], 10) || 6);

function copyTree(from, to) {
    fs.mkdirSync(to, { recursive: true });
    fs.readdirSync(from, { withFileTypes: true }).forEach(function (e) {
        var a = path.join(from, e.name), b = path.join(to, e.name);
        if (e.isDirectory()) copyTree(a, b); else fs.copyFileSync(a, b);
    });
}
function cdpGet(port, p) {
    return new Promise(function (resolve, reject) {
        var req = http.get({ host: "127.0.0.1", port: port, path: p, timeout: 2000 }, function (res) {
            var b = "";
            res.on("data", function (d) { b += d; });
            res.on("end", function () { try { resolve(JSON.parse(b)); } catch (e) { reject(e); } });
        });
        req.on("error", reject);
        req.on("timeout", function () { req.destroy(new Error("timeout")); });
    });
}
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

/* Runs in the page: open the adhkar home, wait for its 27 cards, close it, and sample once the node count has
   stopped moving and the page itself reports closed. */
var PROBE = function (CYCLES) {
    return new Promise(function (resolve) {
        var rows = [], c = 0;
        function nodes() { return document.getElementsByTagName("*").length; }
        function cards() { return document.querySelectorAll(".adh-card").length; }
        function rails() { return document.querySelectorAll(".adh-scroll").length; }
        function zones() { return document.querySelectorAll(".adh-zone").length; }
        function open_() { try { return !!(APL.prayerPage && APL.prayerPage.isOpen && APL.prayerPage.isOpen()); } catch (e) { return false; } }
        function step() {
            if (c >= CYCLES) { resolve({ cycles: CYCLES, rows: rows }); return; }
            var err = "", wt = 0;
            try { APL.prayerPage.openAdhkar(); } catch (e) { err += "open:" + e.message; }
            (function waitCards() {
                if (cards() === 0 && wt++ < 40) { setTimeout(waitCards, 50); return; }   /* 2 s for the deferred build */
                var openCards = cards();
                setTimeout(function () {
                    try { APL.prayerPage.close(); } catch (e2) { err += " close:" + e2.message; }
                    var prev = -1, same = 0, guard = 0;
                    (function settle() {
                        var n = nodes();
                        if (n === prev && !open_()) same++; else { same = 0; prev = n; }
                        if (same < 2 && guard++ < 50) { setTimeout(settle, 40); return; }
                        c++;
                        rows.push({ cycle: c, openCards: openCards, nodes: nodes(), cards: cards(), rails: rails(), zones: zones(), open: open_(), err: err });
                        setTimeout(step, 40);
                    })();
                }, 150);
            })();
        }
        setTimeout(step, 600);
    });
};

(async function () {
    var dir = fs.mkdtempSync(path.join(os.tmpdir(), "abrar-adh-"));
    ["index.html", "js", "css", "images", "fonts", "sounds", "data"].forEach(function (n) {
        var a = path.join(ROOT, "app", n);
        if (!fs.existsSync(a)) return;
        if (fs.statSync(a).isDirectory()) copyTree(a, path.join(dir, n)); else fs.copyFileSync(a, path.join(dir, n));
    });
    fs.copyFileSync(path.join(ROOT, "tools", "preview", "stub.js"), path.join(dir, "stub.js"));
    var index = path.join(dir, "index.html");
    fs.writeFileSync(index, fs.readFileSync(index, "utf8").replace('<script src="js/build.js"></script>',
        '<script src="stub.js"></script>\n    <script src="js/build.js"></script>'));

    var port = 9160 + Math.floor(Math.random() * 40);
    var server = cp.spawn("python3", ["-m", "http.server", String(port)], { cwd: dir, stdio: "ignore" });
    await sleep(900);
    var dbg = 9600 + Math.floor(Math.random() * 300);
    var chrome = cp.spawn(CHROME, ["--headless=new", "--disable-gpu", "--no-sandbox", "--hide-scrollbars",
        "--window-size=1920,1080", "--remote-debugging-port=" + String(dbg), "--user-data-dir=" + path.join(dir, "prof"),
        "http://127.0.0.1:" + port + "/index.html"], { stdio: "ignore" });

    var target = null;
    for (var i = 0; i < 60 && !target; i++) {
        await sleep(250);
        try {
            var list = await cdpGet(dbg, "/json/list");
            target = (list || []).filter(function (t) { return t.type === "page" && t.webSocketDebuggerUrl; })[0] || null;
        } catch (e) {}
    }
    var out = null;
    if (target) {
        out = await new Promise(function (resolve) {
            var ws = new WebSocket(target.webSocketDebuggerUrl), id = 1, timer = setTimeout(function () { try { ws.close(); } catch (e) {} resolve(null); }, 120000);
            ws.onopen = function () {
                ws.send(JSON.stringify({ id: id++, method: "Runtime.enable" }));
                ws.send(JSON.stringify({ id: id++, method: "Runtime.evaluate", params: {
                    expression: "(" + PROBE.toString() + ")(" + cycles + ")", awaitPromise: true, returnByValue: true, timeout: 110000 } }));
            };
            ws.onmessage = function (m) {
                var d = null;
                try { d = JSON.parse(m.data); } catch (e) { return; }
                if (d.id === 2 && d.result) {
                    clearTimeout(timer);
                    var v = d.result.result && d.result.result.value;
                    try { ws.close(); } catch (e2) {}
                    resolve(v || null);
                }
            };
            ws.onerror = function () { clearTimeout(timer); resolve(null); };
        });
    }
    try { chrome.kill("SIGKILL"); } catch (e3) {}
    try { server.kill("SIGKILL"); } catch (e4) {}
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e5) {}

    if (!out || !out.rows || out.rows.length < 2) { console.log("no adhkar report: the page never finished (did the app boot?)"); process.exit(1); }
    var rows = out.rows;
    console.log(JSON.stringify({ cycles: out.cycles, rows: rows }, null, 1));
    var bad = [], base = rows[1];
    rows.forEach(function (r) {
        if (r.open) bad.push("cycle " + r.cycle + " left the adhkar page open after close");
        if (r.openCards < 2) bad.push("cycle " + r.cycle + " never built the grid (" + r.openCards + " cards)");
        if (r.rails > 1) bad.push("cycle " + r.cycle + " left " + r.rails + " rails in the document");
        if (r.zones > 1) bad.push("cycle " + r.cycle + " left " + r.zones + " grids in the page");
        if (r.err) bad.push("cycle " + r.cycle + " threw: " + r.err);
    });
    rows.slice(2).forEach(function (r) {
        if (r.nodes !== base.nodes) bad.push("cycle " + r.cycle + " nodes " + r.nodes + " vs " + base.nodes);
        if (r.cards !== base.cards) bad.push("cycle " + r.cycle + " cards " + r.cards + " vs " + base.cards);
        if (r.rails !== base.rails) bad.push("cycle " + r.cycle + " rails " + r.rails + " vs " + base.rails);
        if (r.zones !== base.zones) bad.push("cycle " + r.cycle + " zones " + r.zones + " vs " + base.zones);
    });
    if (bad.length) { console.log("LEAK? " + bad.join(" | ")); process.exit(2); }
    console.log("ok   adhkar cycle: " + base.openCards + " cards built, " + base.nodes + " nodes after close, identical over " + out.cycles + " cycles");
})();
