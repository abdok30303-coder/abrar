/* tools/bg-timers.js — which timers keep running while the launcher is not in front.

   Round S2 (the owner's order: any setTimeout/setInterval still running while the app is in the background). APL.timers
   skips its jobs when document.hidden; anything that calls setInterval directly does not. This measures instead of
   guessing: a script before js/build.js wraps setInterval/setTimeout, records where each was created, then the page is
   told it is hidden and every callback that fires after that is counted with its creation site.

   Usage: node tools/bg-timers.js [--open '<js to run first>'] [--wait 6000]
*/
"use strict";
var fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");
var ROOT = path.join(__dirname, "..");
var CHROME = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].filter(function (p) { return fs.existsSync(p); })[0];
if (!CHROME) { console.log("skip bg-timers: no Chrome on this machine"); process.exit(0); }
var args = process.argv.slice(2);
function opt(n, d) { var i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; }
var OPEN = opt("--open", ""), WAIT = parseInt(opt("--wait", "6000"), 10);

var dir = fs.mkdtempSync(path.join(os.tmpdir(), "abrar-bg-"));
process.on("exit", function () { try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {} });
function copyTree(a, b) { fs.mkdirSync(b, { recursive: true }); fs.readdirSync(a, { withFileTypes: true }).forEach(function (e) { var x = path.join(a, e.name), y = path.join(b, e.name); if (e.isDirectory()) copyTree(x, y); else fs.copyFileSync(x, y); }); }
["index.html", "js", "css", "images", "fonts", "sounds", "data"].forEach(function (n) {
    var a = path.join(ROOT, "app", n); if (!fs.existsSync(a)) return;
    if (fs.statSync(a).isDirectory()) copyTree(a, path.join(dir, n)); else fs.copyFileSync(a, path.join(dir, n));
});
fs.copyFileSync(path.join(ROOT, "tools", "preview", "stub.js"), path.join(dir, "stub.js"));

var PRE = [
    "(function(){",
    "  var realI = window.setInterval, realT = window.setTimeout, made = [], fired = {};",
    "  window.__bgMade = made; window.__bgFired = fired;",
    "  function site() {",
    "    try {",
    "      var lines = (new Error()).stack.split(String.fromCharCode(10)), i, s;",
    "      for (i = 2; i < lines.length && i < 7; i++) {",
    "        s = lines[i].replace(/^\\s*at\\s*/, '');",
    "        if (!/index\\.html/.test(s)) return s.replace(/\\(?http:\\/\\/[^)]*\\//, '').slice(0, 90);",
    "      }",
    "      return (lines[2] || '?').replace(/^\\s*at\\s*/, '').slice(0, 90);",
    "    } catch (e) { return '?'; }",
    "  }",
    "  window.setInterval = function (fn, ms) { var s = site(); made.push({ kind: 'interval', ms: ms, site: s });",
    "    return realI.call(window, function () { if (document.hidden) { fired[s] = (fired[s] || 0) + 1; } return fn.apply(this, arguments); }, ms); };",
    "  window.setTimeout = function (fn, ms) { var s = site(); made.push({ kind: 'timeout', ms: ms, site: s });",
    "    return realT.call(window, function () { if (document.hidden) { fired[s] = (fired[s] || 0) + 1; } return fn.apply(this, arguments); }, ms); };",
    "})();"
].join("\n");

var index = path.join(dir, "index.html");
var html = fs.readFileSync(index, "utf8");
var seed = "<script>try{localStorage.setItem('apl.newsSeen','1');localStorage.setItem('apl.newsSeenEver','1');localStorage.setItem('apl.firstrun.city','1');}catch(e){}</script>";
html = html.replace('<script src="js/build.js"></script>',
    '<script src="stub.js"></script>\n    ' + seed + '\n    <script>' + PRE + '</script>\n    <script src="js/build.js"></script>');
var probe = "setTimeout(function(){ try{" + (OPEN ? OPEN + ";" : "") + "}catch(e){} }, 1500);" +
    "setTimeout(function(){ try{ Object.defineProperty(document,'hidden',{configurable:true,get:function(){return true;}});" +
    " document.dispatchEvent(new Event('visibilitychange')); }catch(e){} }, 2500);" +
    "setTimeout(function(){ var f=window.__bgFired||{}, m=window.__bgMade||[]; var rows=Object.keys(f).map(function(k){return k+' x'+f[k];});" +
    " var iv=m.filter(function(x){return x.kind==='interval';});" +
    " var ivs=m.filter(function(x){return x.kind==='interval';}).map(function(x){return x.site;});" +
    " var hot=rows.filter(function(r){ return ivs.some(function(s){return r.indexOf(s)===0;}); });" +
    " document.title='BGT'+JSON.stringify({made:m.length,intervals:iv.length,firedWhileHidden:rows.length,intervalSites:hot,rows:rows.slice(0,8)}); }, 2500+" + WAIT + ");";
html = html.replace("</body>", "<script>" + probe + "</script>\n</body>");
fs.writeFileSync(index, html);

var port = 8977;
var server = cp.spawn("python3", ["-m", "http.server", String(port)], { cwd: dir, stdio: "ignore" });
function finish(c, m) { if (m) console.log(m); try { server.kill("SIGKILL"); } catch (e) {} process.exit(c); }
setTimeout(function () {
    var dom = "";
    try {
        dom = cp.execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--no-sandbox", "--window-size=1920,1223",
            "--virtual-time-budget=60000", "--user-data-dir=" + path.join(dir, "prof"), "--dump-dom",
            "http://127.0.0.1:" + port + "/index.html"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: 110000 });
    } catch (e) { finish(1, "FAIL bg-timers: the browser did not return a page: " + (e && e.message)); }
    var m = /<title>([\s\S]*?)<\/title>/.exec(dom), t = m ? m[1] : "";
    if (t.indexOf("BGT") !== 0) finish(1, "FAIL bg-timers: the probe did not finish (" + t.slice(0, 80) + ")");
    var d = JSON.parse(t.slice(3));
    console.log("timers created: " + d.made + " (" + d.intervals + " intervals)");
    console.log("creation sites that fired while hidden: " + d.firedWhileHidden);
    console.log("of them, repeating intervals: " + (d.intervalSites || []).length);
    (d.intervalSites || []).forEach(function (r) { console.log("  INTERVAL " + r); });
    d.rows.forEach(function (r) { console.log("  " + r); });
    finish(0);
}, 1500);
