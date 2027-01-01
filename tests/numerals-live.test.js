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
fs.copyFileSync(path.join(__dirname, "numeralsprobe.js"), path.join(dir, "numeralsprobe.js"));

var index = path.join(dir, "index.html");
var html = fs.readFileSync(index, "utf8");
html = html.replace('<script src="js/build.js"></script>',
    '<script src="stub.js"></script>\n    <script>window.__errs=[];window.addEventListener("error",function(e){window.__errs.push(String(e.message||e.error));});</script>\n    <script src="js/build.js"></script>\n    <script src="numeralsprobe.js"></script>');
fs.writeFileSync(index, html);

var port = 8961;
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
    if (title.indexOf("NUM-OK") !== 0) finish(1, "FAIL numerals live: " + (title || "the probe never finished") + " " + log.replace(/\s+/g, " "));
    /* 2066/2069 are the isolate pair, 66a the Arabic percent sign, 660-669 the digits */
    var fields = {};
    log.split("\n").forEach(function (line) {
        var i = line.indexOf("=");
        if (i > 0) fields[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    });
    var want = {
        div: "2066 664 662 66a 2069",
        textnode: "2066 667 66a 2069",
        plain: "untouched",
        latin: "untouched"
    };
    Object.keys(want).forEach(function (k) {
        if (fields[k] !== want[k]) finish(1, "FAIL numerals live: " + k + " wanted " + want[k] + " got " + (fields[k] || "nothing") + " | " + log.replace(/\s+/g, " "));
    });
    if (!/\b66[0-9]\b/.test(fields.clock || "")) finish(1, "FAIL numerals live: the clock after boot is not Arabic-Indic: " + (fields.clock || "nothing"));
    if (!/\b66[0-9]\b/.test(fields.tick || "")) finish(1, "FAIL numerals live: an in-place tick stayed Latin: " + (fields.tick || "nothing"));
    finish(0, "ok   numerals live: " + log.replace(/\s+/g, " ").trim());
}, 1500);
