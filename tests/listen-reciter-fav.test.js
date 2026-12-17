/* node tests/listen-reciter-fav.test.js - a held OK on the reciter pill favourites the reciter that is playing.

   Owner 17 Dec 2026: «ضغطه طويله على اسم القارئ بصفحه الاستماع في ابرار لازم تضيفه للمفضله». The pill kept its
   short press (opens the reciter picker) and gained a held press (toggles the favourite, with a toast and the
   heart on the pill). The two are told apart the way the hadith reader does it - a release decides when the set
   sends one, the press stream decides when it does not - so it works on the owner's remote, which sends no
   keyup. This asserts both: a hold changes the favourite and does not open the picker, a short press opens the
   picker and leaves the favourite alone.
*/
"use strict";
var fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");

var ROOT = path.join(__dirname, "..");
var CHROME = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].filter(function (p) { return fs.existsSync(p); })[0];
if (!CHROME) { console.log("skip listen reciter fav: no Chrome on this machine"); process.exit(0); }

var dir = fs.mkdtempSync(path.join(os.tmpdir(), "abrar-lf-"));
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
fs.copyFileSync(path.join(__dirname, "listenfavprobe.js"), path.join(dir, "listenfavprobe.js"));

var index = path.join(dir, "index.html");
var html = fs.readFileSync(index, "utf8");
html = html.replace('<script src="js/build.js"></script>',
    '<script src="stub.js"></script>\n    <script src="js/build.js"></script>\n    <script src="listenfavprobe.js"></script>');
fs.writeFileSync(index, html);

var port = 9023;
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
    } catch (e) { finish(1, "FAIL listen reciter fav: the browser did not return a page: " + (e && e.message)); }
    var m = /<title>([^<]*)<\/title>/.exec(dom);
    var title = m ? m[1] : "";
    if (title.indexOf("LF-OK") !== 0) finish(1, "FAIL listen reciter fav: " + (title || "the probe never finished"));
    finish(0, "ok   listen reciter fav: " + title);
}, 1500);
