/* node tests/weather-cache.test.js - the weather is cached, and boot never waits for it.

   Owner 17 Dec 2026: «ابرار ديما بيعلق ٣ثوانى اول ميفتح وهو بيدور عن الطقس» and «مش لازم كل مره يفتح يبحث عن
   الطقس!». One browser, two opens: the cold open must ask for the weather once and only after the app is on
   screen; the warm open (a fresh saved reading) must not touch the network at all, and must show the saved
   value at once. The probe reloads the same page, so the second open is a real second open of the same TV. */
"use strict";
var fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");

var ROOT = path.join(__dirname, "..");
var CHROME = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].filter(function (p) { return fs.existsSync(p); })[0];
if (!CHROME) { console.log("skip weather cache: no Chrome on this machine"); process.exit(0); }

/* the shape of the fix, in the source: the Home asks for the weather after the app is on screen, and it
   starts the weather through start() (which reads the saved reading) rather than refresh() (which asks) */
var shell = fs.readFileSync(path.join(ROOT, "app", "js", "shell-widgets.js"), "utf8");
if (!/whenBooted\(function \(\) \{ try \{ if \(w\.start\) w\.start\(\);/.test(shell)) { console.log("FAIL weather cache: the Home no longer starts the weather behind the boot"); process.exit(1); }
if (!/APL_BOOT_OK/.test(shell)) { console.log("FAIL weather cache: the weather is not held until the app is on screen"); process.exit(1); }
var wx = fs.readFileSync(path.join(ROOT, "app", "js", "weather.js"), "utf8");
var fresh = /var FRESH_MS = (\d+) \* 60000/.exec(wx);
if (!fresh) { console.log("FAIL weather cache: the weather has no freshness window"); process.exit(1); }
var mins = parseInt(fresh[1], 10);
if (!(mins >= 30 && mins <= 60)) { console.log("FAIL weather cache: the freshness window is " + mins + " minutes, the owner asked for 30-60"); process.exit(1); }
if (!/if \(last && Date\.now\(\) - last\.at < FRESH_MS\) \{ schedule\(\); return; \}/.test(wx)) { console.log("FAIL weather cache: start() still asks for the weather with a fresh reading in hand"); process.exit(1); }

var dir = fs.mkdtempSync(path.join(os.tmpdir(), "abrar-wc-"));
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
fs.copyFileSync(path.join(__dirname, "weathercacheprobe.js"), path.join(dir, "weathercacheprobe.js"));
var index = path.join(dir, "index.html");
var html = fs.readFileSync(index, "utf8");
html = html.replace('<script src="js/build.js"></script>',
    '<script src="stub.js"></script>\n    <script src="js/build.js"></script>\n    <script src="weathercacheprobe.js"></script>');
fs.writeFileSync(index, html);

var port = 9041;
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
            "--dump-dom", "http://127.0.0.1:" + port + "/index.html"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: 110000 });
    } catch (e) { finish(1, "FAIL weather cache: the browser did not return a page: " + (e && e.message)); }
    var m = /<title>([^<]*)<\/title>/.exec(dom);
    var title = m ? m[1] : "";
    if (title.indexOf("WC-OK") !== 0) finish(1, "FAIL weather cache: " + (title || "the probe never finished"));
    finish(0, "ok   weather cache: " + title);
}, 1500);
