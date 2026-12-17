/* node tests/home-three-texts.test.js - the Home Screen's three texts of the day (owner 17 Dec 2026).

   «هيتعرض اية اليوم تحتها حديث تحتها حكمة»: the space the verse card held alone now carries three stacked
   cards - the verse, a hadith and a wisdom - each with its own small title and its own source line, each
   clamped to two lines so nothing is cut mid-word and nothing leaves the frame, and the home never scrolls.

   This runs the shipped bundle in a real browser (the same way tests/doors-scroll.test.js does) and asserts
   the three cards, their titles and sources, the clamp (including on a text far longer than any real one),
   and that the stack ends above the bar.
*/
"use strict";
var fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");

var ROOT = path.join(__dirname, "..");
var CHROME = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].filter(function (p) { return fs.existsSync(p); })[0];
if (!CHROME) { console.log("skip home three texts: no Chrome on this machine"); process.exit(0); }

var dir = fs.mkdtempSync(path.join(os.tmpdir(), "abrar-txt-"));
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
fs.copyFileSync(path.join(__dirname, "threetextsprobe.js"), path.join(dir, "threetextsprobe.js"));

var index = path.join(dir, "index.html");
var html = fs.readFileSync(index, "utf8");
html = html.replace('<script src="js/build.js"></script>',
    '<script src="stub.js"></script>\n    <script>try{var p=JSON.parse(localStorage.getItem("apl.prefs")||"{}");p.prayerCard="widget";localStorage.setItem("apl.prefs",JSON.stringify(p));}catch(e){}</script>\n    <script src="js/build.js"></script>\n    <script src="threetextsprobe.js"></script>');
fs.writeFileSync(index, html);

var port = 8991;
var server = cp.spawn("python3", ["-m", "http.server", String(port)], { cwd: dir, stdio: "ignore" });
function finish(code, msg) {
    if (msg) console.log(msg);
    try { server.kill("SIGKILL"); } catch (e) {}
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e2) {}
    process.exit(code);
}
setTimeout(function () {
    var dom = "";
    try {
        dom = cp.execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--no-sandbox", "--hide-scrollbars",
            "--window-size=1920,1080", "--virtual-time-budget=60000", "--user-data-dir=" + path.join(dir, "prof"),
            "--dump-dom", "http://127.0.0.1:" + port + "/index.html"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: 100000 });
    } catch (e) { finish(1, "FAIL home three texts: the browser did not return a page: " + (e && e.message)); }

    var m = /<title>([^<]*)<\/title>/.exec(dom);
    var title = m ? m[1] : "";
    if (title.indexOf("TXT-OK") !== 0) finish(1, "FAIL home three texts: " + (title || "the probe never finished"));
    finish(0, "ok   home three texts: " + title);
}, 1500);
