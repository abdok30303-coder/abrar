/* node tests/hadith-hold.test.js - a held OK on the hadith reader opens the details, and a tap still moves on.

   The owner's report on 1.0.27: a long press on a hadith showed nothing and moved to the next hadith
   instead. The reader's own action sat on the PRESS (his set sends no keyup), so the first press of a
   hold moved the hadith before anything could notice the key was being held.

   This runs the shipped bundle in a real browser and presses OK the way a set actually sends a hold -
   a stream of repeated ENTER presses - twice: once with the browser's repeat flag set (Chromium-based
   set) and once with no flag at all (a set that does not mark its autorepeat). In both:

     - the details panel opens (commentary and word meanings, from the data file)
     - the hadith does not move at any sample during the hold
     - the panel stays open while the finger is down
   and then a single press still moves to the next hadith with no panel.

   The probe is tests/holdprobe.js; the numbers come back in the page title.
*/
"use strict";
var fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");

var ROOT = path.join(__dirname, "..");
var CHROME = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].filter(function (p) { return fs.existsSync(p); })[0];
if (!CHROME) { console.log("skip hadith hold: no Chrome on this machine"); process.exit(0); }

var dir = fs.mkdtempSync(path.join(os.tmpdir(), "abrar-hold-"));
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
fs.copyFileSync(path.join(__dirname, "holdprobe.js"), path.join(dir, "holdprobe.js"));

var index = path.join(dir, "index.html");
var html = fs.readFileSync(index, "utf8");
html = html.replace('<script src="js/build.js"></script>',
    '<script src="stub.js"></script>\n    <script>window.__errs=[];window.addEventListener("error",function(e){window.__errs.push(String(e.message||e.error));});</script>\n    <script src="js/build.js"></script>\n    <script src="holdprobe.js"></script>');
fs.writeFileSync(index, html);

var port = 8971;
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
            "--window-size=1920,1080", "--virtual-time-budget=90000", "--user-data-dir=" + path.join(dir, "prof"),
            "--dump-dom", "http://127.0.0.1:" + port + "/index.html"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: 110000 });
    } catch (e) { finish(1, "FAIL hadith hold: the browser did not return a page: " + (e && e.message)); }

    var m = /<title>([^<]*)<\/title>/.exec(dom);
    var title = m ? m[1] : "";
    if (title.indexOf("HOLD-OK") !== 0) finish(1, "FAIL hadith hold: " + (title || "the probe never finished"));
    finish(0, "ok   hadith hold: " + title);
}, 1500);
