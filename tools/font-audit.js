/* tools/font-audit.js — every piece of text a viewer can read, and how big it is on screen.

     node tools/font-audit.js              every screen, Arabic, 1920x1080
     node tools/font-audit.js --lang fr    another language
     node tools/font-audit.js --floor 20   report text under this many px (default 20)
     node tools/font-audit.js --screen adhkar

   Why: the group counted 191 declarations under 20px in the stylesheets, but a declaration is not what a viewer
   reads - a rule can be overridden, or apply to an element that is never drawn. This walks the RENDERED page: for
   every element that holds its own text (no child with text), it reads the computed font-size and keeps the ones
   under the floor, with the class, the text and the screen. A line at 18px in a footnote and a line at 18px in a
   control look the same here and different on a TV, so the report is per screen and sorted smallest first.

   Prints one block per screen: how many lines are under the floor, the smallest, and the ten worst with their
   class and the first words. Ends with FONT UNDER <floor>: n.
*/
"use strict";
var fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");

var ROOT = path.join(__dirname, "..");
var CHROME = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].filter(function (p) { return fs.existsSync(p); })[0];
if (!CHROME) { console.log("skip font-audit: no Chrome on this machine"); process.exit(0); }

var args = process.argv.slice(2);
function opt(n, d) { var i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; }
var LANG = opt("--lang", "ar");
var FLOOR = parseInt(opt("--floor", "20"), 10);
var ONLY = opt("--screen", "");

var dir = fs.mkdtempSync(path.join(os.tmpdir(), "abrar-font-"));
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
var version = (/"version":\s*"([^"]+)"/.exec(fs.readFileSync(path.join(ROOT, "app", "js", "build.js"), "utf8")) || [])[1] || "1";

var port = 8995;
var server = cp.spawn("python3", ["-m", "http.server", String(port)], { cwd: dir, stdio: "ignore" });
process.on("exit", function () { try { server.kill("SIGKILL"); } catch (e) {} });

/* the screens, in the order a viewer meets them; each entry is the call that opens it */
var SCREENS = [
    ["home", ""],
    ["prayer", "APL.prayerPage.open()"],
    ["adhkar", "APL.prayerPage.openAdhkar()"],
    ["hadith", "APL.prayerPage.openRiyad()"],
    ["listen", "APL.openListen()"],
    ["tasbih", "APL.openTasbih()"],
    ["zakat", "APL.openZakat()"],
    ["mawareeth", "APL.openMaw()"],
    ["qada", "APL.openQada()"],
    ["tracker", "APL.openTracker()"],
    ["sahaba", "APL.abrarSahaba && APL.abrarSahaba.open()"],
    ["radio", "APL.abrarRadio && APL.abrarRadio.open()"],
    ["talawat", "APL.loadFail ? APL.loadFail.load(['js/abrar-talawat.js'], function(){ APL.abrarTalawat.open(); }) : 0"],
    ["settings", "APL.abrarSettings && APL.abrarSettings.open()"],
    ["khatma", "APL.abrarKhatma && APL.abrarKhatma.open()"],
    ["mushaf", "APL.openQuran()"]
];
if (ONLY) SCREENS = SCREENS.filter(function (s) { return s[0] === ONLY; });

function probe() {
    return "(function(){" +
        "var FLOOR=" + FLOOR + ", out={screens:[]};" +
        "function textOf(el){ return String(el.textContent||'').replace(/\\s+/g,' ').trim(); }" +
        "function own(el){ for (var i=0;i<el.children.length;i++){ var c=el.children[i]; if (textOf(c)) return false; } return true; }" +
        "function scan(){ var hits=[];" +
        "  Array.prototype.forEach.call(document.querySelectorAll('body *'), function(el){" +
        "    if (el.closest('#apl-loadfail')) return;" +
        "    var t=textOf(el); if(!t || t.length<2) return;" +
        "    if(!own(el)) return;" +
        "    var r=el.getBoundingClientRect(); if(r.width<2||r.height<2) return;" +
        "    var cs=getComputedStyle(el); if(cs.visibility==='hidden'||cs.display==='none'||parseFloat(cs.opacity)<0.05) return;" +
        "    var fs=parseFloat(cs.fontSize);" +
        "    if(fs<FLOOR) hits.push({fs:Math.round(fs*10)/10, cls:String(el.className||el.tagName).slice(0,48), t:t.slice(0,44)});" +
        "  });" +
        "  return hits; }" +
        "function closeAll(){ try{ if(APL.prayerPage) APL.prayerPage.close(); }catch(e){}" +
        "  try{ APL.tasbih&&APL.tasbih.close&&APL.tasbih.close(); }catch(e){}" +
        "  try{ APL.quranAudio&&APL.quranAudio.close&&APL.quranAudio.close(); }catch(e){}" +
        "  try{ APL.quran&&APL.quran.close&&APL.quran.close(); }catch(e){} }" +
        "var LIST=" + JSON.stringify(SCREENS) + ";" +
        "function wait(ms){ return new Promise(function(r){ setTimeout(r,ms); }); }" +
        "(async function(){ await wait(1600);" +
        "  for (var i=0;i<LIST.length;i++){ var name=LIST[i][0], call=LIST[i][1];" +
        "    closeAll(); await wait(260);" +
        "    if (call) { try { eval(call); } catch(e) { out.screens.push({screen:name, err:String(e.message||e).slice(0,80)}); continue; } }" +
        "    await wait(900);" +
        "    var hits=scan(); hits.sort(function(a,b){return a.fs-b.fs;});" +
        "    out.screens.push({screen:name, under:hits.length, min:hits.length?hits[0].fs:null, worst:hits.slice(0,10)});" +
        "  }" +
        "  closeAll();" +
        "  var d=document.createElement('div'); d.id='diag'; d.textContent='DIAG::'+JSON.stringify(out); document.body.appendChild(d);" +
        "})();" +
        "})();";
}

setTimeout(function () {
    var site = path.join(dir, "index.html");
    var html = fs.readFileSync(path.join(ROOT, "app", "index.html"), "utf8");
    fs.writeFileSync(path.join(dir, "font-probe.js"), probe());
    var seeded = html.replace('<script src="js/build.js">',
        "<script>try{localStorage.setItem('apl.newsSeen'," + JSON.stringify(version) + ");localStorage.setItem('apl.newsSeenEver','1');" +
        "localStorage.setItem('apl.firstrun.city','1');localStorage.setItem('apl.prefs',JSON.stringify({language:" + JSON.stringify(LANG) + ",prayerCity:'makkah'}));}catch(e){}</script>" +
        '<script src="js/build.js">');
    fs.writeFileSync(site, seeded.replace("</body>", '<script src="font-probe.js"></script></body>'));
    var dom = "";
    try {
        dom = cp.execFileSync(CHROME, ["--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars",
            "--window-size=1920,1080", "--virtual-time-budget=120000", "--user-data-dir=" + path.join(dir, "prof"),
            "--dump-dom", "http://127.0.0.1:" + port + "/index.html"],
            { encoding: "utf8", maxBuffer: 128 * 1024 * 1024, timeout: 180000 });
    } catch (e) { console.log("font-audit: browser failed: " + (e && e.message)); process.exit(1); }
    var m = /DIAG::(.*?)<\/div>/.exec(dom);
    if (!m) { console.log("font-audit: no report (the probe never finished)"); process.exit(1); }
    var out = JSON.parse(m[1]);
    var total = 0;
    out.screens.forEach(function (s) {
        if (s.err) { console.log(s.screen.padEnd(11) + " ERROR " + s.err); return; }
        total += s.under;
        console.log(s.screen.padEnd(11) + " under " + String(FLOOR) + "px: " + String(s.under).padStart(3) + (s.min ? "   smallest " + s.min + "px" : ""));
        s.worst.slice(0, 5).forEach(function (h) {
            console.log("            " + String(h.fs).padStart(5) + "px  " + h.cls.padEnd(34) + " " + h.t);
        });
    });
    console.log("FONT UNDER " + FLOOR + "px: " + total);
    try { server.kill("SIGKILL"); } catch (e) {}
}, 1500);
