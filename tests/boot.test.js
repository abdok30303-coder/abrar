/* node tests/boot.test.js - the app really starts.

   Unit tests load one module at a time, so an export that names something that no
   longer exists (APL.sys built from an object literal) passes every one of them and
   still leaves the app dead on the TV. This test boots the shipped bundle in a real
   browser, with the same Tizen stand-in the preview uses, and checks the three
   things that must be true before anything else: APL.sys exists, APL.prayer exists,
   and the Home Screen shows five prayer times. */
"use strict";
var fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");

var ROOT = path.join(__dirname, "..");
var CHROME = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].filter(function (p) { return fs.existsSync(p); })[0];
if (!CHROME) { console.log("skip boot: no Chrome on this machine"); process.exit(0); }

var dir = fs.mkdtempSync(path.join(os.tmpdir(), "abrar-boot-"));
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
fs.copyFileSync(path.join(ROOT, "tests", "bootprobe.js"), path.join(dir, "bootprobe.js"));
var index = path.join(dir, "index.html");
var html = fs.readFileSync(index, "utf8");
html = html.replace('<script src="js/build.js"></script>',
    '<script src="stub.js"></script>\n    <script>window.__errs=[];window.addEventListener("error",function(e){window.__errs.push(String(e.message||e.error));});</script>\n    <script src="js/build.js"></script>\n    <script src="bootprobe.js"></script>');
fs.writeFileSync(index, html);

var port = 8931;
var server = cp.spawn("python3", ["-m", "http.server", String(port)], { cwd: dir, stdio: "ignore" });
function finish(code, msg) {
    try { server.kill("SIGKILL"); } catch (e) {}
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {}
    if (msg) console.log(msg);
    process.exit(code);
}
setTimeout(function () {
    var dom = "";
    try {
        dom = cp.execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--no-sandbox", "--hide-scrollbars",
            "--window-size=1920,1080", "--virtual-time-budget=25000", "--user-data-dir=" + path.join(dir, "prof"),
            "--dump-dom", "http://127.0.0.1:" + port + "/index.html"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: 90000 });
    } catch (e) { finish(1, "FAIL boot: the browser did not return a page: " + (e && e.message)); }

    var m = /<title>([^<]*)<\/title>/.exec(dom);
    var title = m ? m[1] : "";
    if (title.indexOf("BOOT-OK") !== 0) finish(1, "FAIL boot: " + (title || "no title from the boot probe (the app never finished starting)"));
    finish(0, "ok   boot: APL.sys and APL.prayer are objects and the five prayer times are computed");
}, 1200);
