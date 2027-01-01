/* node tests/settings-rows-focus.test.js - the settings rows take the cursor.

   Every section of «الإعدادات» was a dead end: the six sections and the bottom bar were the only
   tiles, so Enter, Right, Left and the up/down arrows did nothing on the 15 rows behind them. This
   test opens the shipped bundle in a real browser, presses the keys on the Settings screen for each
   of the six sections, and measures the cursor with getComputedStyle. */
"use strict";
var fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");

var ROOT = path.join(__dirname, "..");
var CHROME = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].filter(function (p) { return fs.existsSync(p); })[0];
if (!CHROME) { console.log("skip settings rows: no Chrome on this machine"); process.exit(0); }

var dir = fs.mkdtempSync(path.join(os.tmpdir(), "abrar-set-"));
/* the copy this test works in is deleted when the process ends: 23 GB of them piled up in /tmp */
process.on("exit", function () { try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {} });
function copyTree(from, to) {
    fs.mkdirSync(to, { recursive: true });
    fs.readdirSync(from, { withFileTypes: true }).forEach(function (e) {
        var a = path.join(from, e.name), b = path.join(to, e.name);
        if (e.isDirectory()) copyTree(a, b);
        else fs.copyFileSync(a, b);
    });
}
["index.html", "js", "css", "images", "fonts", "sounds", "data"].forEach(function (n) {
    var a = path.join(ROOT, "app", n);
    if (!fs.existsSync(a)) return;
    if (fs.statSync(a).isDirectory()) copyTree(a, path.join(dir, n)); else fs.copyFileSync(a, path.join(dir, n));
});
fs.copyFileSync(path.join(ROOT, "tools", "preview", "stub.js"), path.join(dir, "stub.js"));
fs.copyFileSync(path.join(__dirname, "settingsprobe.js"), path.join(dir, "settingsprobe.js"));

var index = path.join(dir, "index.html");
var html = fs.readFileSync(index, "utf8");
html = html.replace('<script src="js/build.js"></script>',
    '<script src="stub.js"></script>\n    <script>window.__errs=[];window.addEventListener("error",function(e){window.__errs.push(String(e.message||e.error));});</script>\n    <script src="js/build.js"></script>\n    <script src="settingsprobe.js"></script>');
fs.writeFileSync(index, html);

/* 14 Dec 2026: the ring itself is asserted here, in the stylesheet, because the headless run cannot read
   it (a box-shadow that arrives with a transition stays on its first frame under --virtual-time-budget).
   The row's rule must draw a ring, and the colour it uses must be defined for the theme. */
var setCss = fs.readFileSync(path.join(ROOT, "app", "css", "abrar-settings.css"), "utf8");
var rowRule = /\.abset__row\.is-focused[^{]*\{([^}]*)\}/.exec(setCss);
if (!rowRule) finish(1, "FAIL settings rows: .abset__row.is-focused has no rule");
/* round G1: the outer stop is 6px now - the owner's rule is a 4px gold band and the 2px dark belt sits inside it. */
if (!/box-shadow:\s*0 0 0 2px[^;]*0 0 0 6px/.test(rowRule[1])) finish(1, "FAIL settings rows: the focused row draws no ring: " + rowRule[1].trim().slice(0, 120));
if (!/outline:\s*none/.test(rowRule[1])) finish(1, "FAIL settings rows: the focused row still draws an outline (design round 6 asks for none)");
var themeCss = fs.readFileSync(path.join(ROOT, "app", "css", "abrar-themes.css"), "utf8") + fs.readFileSync(path.join(ROOT, "app", "css", "abrar.css"), "utf8");
if (!/--ab-focus:\s*#[0-9A-Fa-f]{6}/.test(themeCss)) finish(1, "FAIL settings rows: --ab-focus is not defined, so the ring's colour resolves to nothing");

var port = 8941;
var server = cp.spawn("python3", ["-m", "http.server", String(port)], { cwd: dir, stdio: "ignore" });
function finish(code, msg) {
    if (msg) console.log(msg);
    try { server.kill("SIGKILL"); } catch (e) {}
    /* the temp copy is left for /tmp: deleting a live browser profile can block the exit */
    process.exit(code);
}
setTimeout(function () {
    var dom = "";
    try {
        dom = cp.execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--no-sandbox", "--hide-scrollbars",
            "--window-size=1920,1080", "--virtual-time-budget=120000", "--user-data-dir=" + path.join(dir, "prof"),
            "--dump-dom", "http://127.0.0.1:" + port + "/index.html"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: 90000 });
    } catch (e) { finish(1, "FAIL settings rows: the browser did not return a page: " + (e && e.message)); }

    var m = /<title>([^<]*)<\/title>/.exec(dom);
    var title = m ? m[1] : "";
    /* 12 Dec 2026 (owner: a test that fails with the machine's load is not a test): the probe writes the
       step it is on into the title, so a stall says where it stalled instead of "never finished", and
       the virtual-time budget is the same 120 s the memory probe uses. */
    if (title.indexOf("SET-OK") !== 0) finish(1, "FAIL settings rows: " + (title || "the probe never finished"));
    finish(0, "ok   settings rows: " + title);
}, 1500);
