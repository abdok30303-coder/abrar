/* node tests/alert-test-row.test.js - «تجربة صوت التنبيه» in Settings > الصوت والتنبيهات.

   Owner 17 Dec 2026: «ضيف خيار في الصوت والتنبيهات اسمه تجربة صوت التنبيه», clarified the same minute:
   «الى هو حان الان موعد ...» - the spoken alert clip, not the adhan. This test presses the real remote keys
   to the row and OK on it, and measures: the alert's own file plays through the alert's own element, a second
   OK stops it, its clip ending stops it, the row says which of those it is doing, and the trial is never
   written down as an alert that fired (the catch-up reads that record). */
"use strict";
var fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");

var ROOT = path.join(__dirname, "..");
var CHROME = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].filter(function (p) { return fs.existsSync(p); })[0];
if (!CHROME) { console.log("skip alert test row: no Chrome on this machine"); process.exit(0); }

/* the row must be in the sound section's own list, and the trial must never mark an alert */
var setSrc = fs.readFileSync(path.join(ROOT, "app", "js", "abrar-settings.js"), "utf8");
var alertSrc = fs.readFileSync(path.join(ROOT, "app", "js", "prayer-alert.js"), "utf8");
var soundRows = /function rowsSound\(\)[\s\S]*?\n    \}/.exec(setSrc);
if (!soundRows) { console.log("FAIL alert test row: rowsSound() not found"); process.exit(1); }
if (soundRows[0].indexOf("تجربة صوت التنبيه") === -1) { console.log("FAIL alert test row: the row is not in الصوت والتنبيهات"); process.exit(1); }
if (!/testSound\s*:/.test(alertSrc) || !/function testSound\(/.test(alertSrc)) { console.log("FAIL alert test row: prayerAlert.testSound is not exported"); process.exit(1); }
var testFn = /function testSound\(key\)[\s\S]*?\n    \}\n/.exec(alertSrc);
if (!testFn) { console.log("FAIL alert test row: testSound() not found"); process.exit(1); }
if (/markAlert\(/.test(testFn[0])) { console.log("FAIL alert test row: the trial marks an alert as fired"); process.exit(1); }
if (!/isPrayerAlert\(playingKey\)/.test(testFn[0])) { console.log("FAIL alert test row: the trial does not refuse to take the speaker from a real alert"); process.exit(1); }
if (!/FILES\[key\]/.test(testFn[0])) { console.log("FAIL alert test row: the trial does not use the alert's own file table"); process.exit(1); }

var dir = fs.mkdtempSync(path.join(os.tmpdir(), "abrar-at-"));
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
fs.copyFileSync(path.join(__dirname, "alerttestprobe.js"), path.join(dir, "alerttestprobe.js"));

var index = path.join(dir, "index.html");
var html = fs.readFileSync(index, "utf8");
html = html.replace('<script src="js/build.js"></script>',
    '<script src="stub.js"></script>\n    <script src="js/build.js"></script>\n    <script src="alerttestprobe.js"></script>');
fs.writeFileSync(index, html);

var port = 9031;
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
            "--autoplay-policy=no-user-gesture-required",
            "--window-size=1920,1080", "--virtual-time-budget=120000", "--user-data-dir=" + path.join(dir, "prof"),
            "--dump-dom", "http://127.0.0.1:" + port + "/index.html"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: 110000 });
    } catch (e) { finish(1, "FAIL alert test row: the browser did not return a page: " + (e && e.message)); }
    var m = /<title>([^<]*)<\/title>/.exec(dom);
    var title = m ? m[1] : "";
    if (title.indexOf("AT-OK") !== 0) finish(1, "FAIL alert test row: " + (title || "the probe never finished"));
    finish(0, "ok   alert test row: " + title);
}, 1500);
