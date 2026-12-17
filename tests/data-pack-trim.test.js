/* node tests/data-pack-trim.test.js - the pack gives its memory back and stays readable afterwards.

   18 Dec 2026 (performance batch, item 6): every group's pack stayed parsed in memory for the whole run - the
   biggest single thing the app held - and nothing released it. APL.dataPack.trim() drops a container nobody has
   read for four minutes (and all of them when the app is hidden), and the next read re-fetches it. This runs the
   shipped bundle in a real browser: hold the tafsir pack, trim everything, then read a file of that group this
   run has never parsed. If the container is not re-fetched, that read fails. The first file must also still read
   back identical.
*/
"use strict";
var fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");

var ROOT = path.join(__dirname, "..");
var CHROME = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].filter(function (p) { return fs.existsSync(p); })[0];
if (!CHROME) { console.log("skip data-pack-trim: no Chrome on this machine"); process.exit(0); }

var dir = fs.mkdtempSync(path.join(os.tmpdir(), "abrar-trim-"));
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
fs.copyFileSync(path.join(__dirname, "datapacktrimprobe.js"), path.join(dir, "datapacktrimprobe.js"));
var index = path.join(dir, "index.html");
fs.writeFileSync(index, fs.readFileSync(index, "utf8").replace('<script src="js/build.js"></script>',
    '<script src="stub.js"></script>\n    <script src="js/build.js"></script>\n    <script src="datapacktrimprobe.js"></script>'));

var port = 8971;
var server = cp.spawn("python3", ["-m", "http.server", String(port)], { cwd: dir, stdio: "ignore" });
var dom = "";
try {
    dom = cp.execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--no-sandbox", "--hide-scrollbars",
        "--window-size=1920,1080", "--virtual-time-budget=60000", "--user-data-dir=" + path.join(dir, "prof"),
        "--dump-dom", "http://127.0.0.1:" + port + "/index.html"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: 120000 });
} catch (e) { /* the dump still carries what the page managed */ }
try { server.kill("SIGKILL"); } catch (e2) {}
try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e3) {}

var m = /<title>TRIM(\{.*?\})<\/title>/.exec(dom);
if (!m) { console.log("FAIL data-pack-trim: the page never finished (did the app boot?)"); process.exit(1); }
var v = null;
try { v = JSON.parse(m[1]); } catch (e4) { console.log("FAIL data-pack-trim: unreadable report"); process.exit(1); }
function fail(msg) { console.log("FAIL data-pack-trim: " + msg + " | " + JSON.stringify(v)); process.exit(1); }
if (v.err) fail("the probe threw: " + v.err);
if (!v.a) fail("the first read returned nothing");
if (!(v.groupsBefore > 0)) fail("no pack container was held before the trim");
if (!(v.freed > 0)) fail("trim(0) freed nothing");
if (v.groupsAfter !== 0) fail("trim(0) left " + v.groupsAfter + " containers behind");
if (!v.c) fail("a file of the trimmed group could not be read after the trim");
if (!(v.groupsAgain > 0)) fail("the trimmed group was not re-fetched on the next read");
if (!v.aSame) fail("the first file read back different after the trim");
console.log("ok   data-pack-trim: freed " + Math.round(v.freed / 1024) + " KB, the group re-fetched on the next read, content unchanged");
