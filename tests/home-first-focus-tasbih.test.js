/* node tests/home-first-focus-tasbih.test.js - the app opens with the cursor on «السبحة», without opening it.

   Owner 17 Dec 2026: «كمان لما نفتح ابرار يبقي الريموت واقف بشكل افتراضي على زر السبحة بس من غير ميفتحها علشان
   نسهل الحركة وكدا». The first open of a run lands on that bar button with its ring drawn and Home on screen;
   every later return to Home keeps the old landing (the day's verse), so the shortcut is an opening, not a new
   navigation rule. */
"use strict";
var fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");

var ROOT = path.join(__dirname, "..");
var CHROME = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].filter(function (p) { return fs.existsSync(p); })[0];
if (!CHROME) { console.log("skip tasbih focus: no Chrome on this machine"); process.exit(0); }

var dir = fs.mkdtempSync(path.join(os.tmpdir(), "abrar-tf-"));
/* the copy this test works in is deleted when the process ends: 23 GB of them piled up in /tmp */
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
fs.copyFileSync(path.join(__dirname, "tasbihfocusprobe.js"), path.join(dir, "tasbihfocusprobe.js"));
var index = path.join(dir, "index.html");
var html = fs.readFileSync(index, "utf8");
html = html.replace('<script src="js/build.js"></script>',
    '<script src="stub.js"></script>\n    <script src="js/build.js"></script>\n    <script src="tasbihfocusprobe.js"></script>');
fs.writeFileSync(index, html);

var port = 9051;
var server = cp.spawn("python3", ["-m", "http.server", String(port)], { cwd: dir, stdio: "ignore" });
function finish(code, msg) {
    if (msg) console.log(msg);
    try { server.kill("SIGKILL"); } catch (e) {}
    process.exit(code);
}
setTimeout(function () {
    var dom = "";
    try {
        dom = cp.execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--no-sandbox", "--hide-scrollbars",
            "--window-size=1920,1080", "--virtual-time-budget=60000", "--user-data-dir=" + path.join(dir, "prof"),
            "--dump-dom", "http://127.0.0.1:" + port + "/index.html"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: 100000 });
    } catch (e) { finish(1, "FAIL tasbih focus: the browser did not return a page: " + (e && e.message)); }
    var m = /<title>([^<]*)<\/title>/.exec(dom);
    var title = m ? m[1] : "";
    if (title.indexOf("TF-OK") !== 0) finish(1, "FAIL tasbih focus: " + (title || "the probe never finished"));
    finish(0, "ok   tasbih focus: " + title);
}, 1500);
