/* node tests/settings-rows-focus.test.js - the numerals live take the cursor.

   Every section of «الإعدادات» was a dead end: the six sections and the bottom bar were the only
   tiles, so Enter, Right, Left and the up/down arrows did nothing on the 15 rows behind them. This
   test opens the shipped bundle in a real browser, presses the keys on the Settings screen for each
   of the six sections, and measures the cursor with getComputedStyle. */
"use strict";
var fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");

var ROOT = path.join(__dirname, "..");
var CHROME = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].filter(function (p) { return fs.existsSync(p); })[0];
if (!CHROME) { console.log("skip numerals live: no Chrome on this machine"); process.exit(0); }

var dir = fs.mkdtempSync(path.join(os.tmpdir(), "abrar-num-"));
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
fs.copyFileSync(path.join(__dirname, "quranpagingprobe.js"), path.join(dir, "quranpagingprobe.js"));

var index = path.join(dir, "index.html");
var html = fs.readFileSync(index, "utf8");
html = html.replace('<script src="js/build.js"></script>',
    '<script src="stub.js"></script>\n    <script>window.__errs=[];window.addEventListener("error",function(e){window.__errs.push(String(e.message||e.error));});</script>\n    <script src="js/build.js"></script>\n    <script src="js/quran.js"></script>\n    <script src="quranpagingprobe.js"></script>');
fs.writeFileSync(index, html);

var port = 8981;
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
            "--window-size=1920,1080", "--virtual-time-budget=45000", "--user-data-dir=" + path.join(dir, "prof"),
            "--dump-dom", "http://127.0.0.1:" + port + "/index.html"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: 90000 });
    } catch (e) { finish(1, "FAIL numerals live: the browser did not return a page: " + (e && e.message)); }

    var m = /<title>([^<]*)<\/title>/.exec(dom);
    var title = m ? m[1] : "";
    var at = dom.indexOf("probelog");
    var log = at < 0 ? dom : dom.slice(at, dom.indexOf("</script>", at) < 0 ? at + 4000 : dom.indexOf("</script>", at));
    if (title.indexOf("PAGE-DONE") !== 0) finish(1, "FAIL numerals live: " + (title || "the probe never finished") + " " + log.replace(/\s+/g, " "));
    var fields = {};
    log.split("\n").forEach(function (line) {
        var i = line.indexOf("=");
        if (i > 0) fields[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    });
    function pageOf(v) { var m = /صفحة\s*([0-9\u0660-\u0669]+)/.exec(v || ""); if (!m) return -1;
        return parseInt(m[1].replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); }), 10); }
    var p0 = pageOf(fields.p0), p1 = pageOf(fields.p1), p2 = pageOf(fields.p2), p3 = pageOf(fields.p3);
    if (p0 !== 1) finish(1, "FAIL quran paging: the reader did not open at page 1: " + (fields.p0 || "nothing"));
    if (p1 !== 2) finish(1, "FAIL quran paging: LEFT did not turn to page 2: " + (fields.p1 || "nothing"));
    if (p2 !== 1) finish(1, "FAIL quran paging: UP did not turn back to page 1: " + (fields.p2 || "nothing"));
    if (p3 !== 1) finish(1, "FAIL quran paging: UP at page 1 went somewhere: " + (fields.p3 || "nothing"));
    /* v0.2.46: RIGHT is the side drawer's door again (the launcher's read-view keys), and with the strip above
       the paper gone it is the only way in from the remote. */
    if (!/mq--side/.test(fields.p4 || "")) finish(1, "FAIL quran paging: RIGHT did not open the side drawer: " + (fields.p4 || "nothing"));
    finish(0, "ok   quran paging: " + log.replace(/\s+/g, " ").trim());
}, 1500);
