/* node tests/retire-direct.test.js - the retirement calculator works from its own door.

   It shipped broken: the Prayer page's Other menu loaded js/retire.js alone, the engine lived only in the
   Kids route, and «احسب النتيجة» threw «Cannot read properties of undefined (reading 'compute')» after the
   twelve questions. A source-only test cannot see that: both files exist and both are correct. This boots
   the shipped bundle in a real browser, walks the real menu, fills the twelve questions, and fails unless a
   result is drawn with no script error. */
"use strict";
var fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");

var ROOT = path.join(__dirname, "..");
var CHROME = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].filter(function (p) { return fs.existsSync(p); })[0];
if (!CHROME) { console.log("skip retire-direct: no Chrome on this machine"); process.exit(0); }

var dir = fs.mkdtempSync(path.join(os.tmpdir(), "abrar-retire-"));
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
fs.copyFileSync(path.join(__dirname, "retireprobe.js"), path.join(dir, "retireprobe.js"));
var index = path.join(dir, "index.html");
var html = fs.readFileSync(index, "utf8");
html = html.replace('<script src="js/build.js"></script>',
    '<script src="stub.js"></script>\n    <script>window.__errs=[];window.addEventListener("error",function(e){window.__errs.push(String(e.message||e.error));});</script>\n    <script src="js/build.js"></script>\n    <script src="retireprobe.js"></script>');
fs.writeFileSync(index, html);

var port = 8941;
var server = cp.spawn("python3", ["-m", "http.server", String(port)], { cwd: dir, stdio: "ignore" });
function finish(code, msg) {
    try { server.kill("SIGKILL"); } catch (e) {}
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {}
    console.log(msg);
    process.exit(code);
}
setTimeout(function () {
    var dom = "";
    try {
        dom = cp.execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--no-sandbox", "--hide-scrollbars",
            "--window-size=1920,1080", "--virtual-time-budget=60000", "--user-data-dir=" + path.join(dir, "prof"),
            "--dump-dom", "http://127.0.0.1:" + port + "/index.html"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: 120000 });
    } catch (e) { finish(1, "FAIL retire-direct: the browser did not return a page: " + (e && e.message)); }
    var m = /<title>([^<]*)<\/title>/.exec(dom);
    var title = m ? m[1] : "";
    if (title.indexOf("RETIRE-OK") !== 0) finish(1, "FAIL retire-direct: " + (title || "the probe never finished (the page kept the app title)"));
    /* the numbers the twelve answers must produce: 100,000 + 20 years x 1,000 a month, and 2,500 a month for 20 years.
       The app draws them in the digits setting (١٢٣), so compare after mapping the Arabic-Indic digits back. */
    var plain = title.replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x660); });
    ["340,000", "600,000", "260,000"].forEach(function (need) {
        if (plain.indexOf(need) < 0) finish(1, "FAIL retire-direct: the result is missing " + need + " - " + title);
    });
    finish(0, "ok   retire-direct: the Other menu opens the calculator with its engine, twelve answers draw " + title.replace("RETIRE-OK ", ""));
}, 1200);
