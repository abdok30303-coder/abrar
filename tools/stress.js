/* tools/stress.js — the stability checks a viewer's hands actually make, run against the real app.

     node tools/stress.js                 every case except the soak
     node tools/stress.js --soak-min 30   add the long run (virtual time: 30 minutes of the app's own timers)
     node tools/stress.js --case mash     one case

   Cases:
     press  open A, open B before A closes, close, open the tasbih and the listen screen, close both - four
            cycles 60 ms apart. Reports JS errors, body children, live intervals and anything left behind.
     mash   12 presses 120 ms apart on the tasbih, then the listen screen, then the adhkar. A duplicated
            screen (two .tb-box, two .adh-scroll) is the failure this looks for.
     lang   the adhkar open, the language switched ar -> fr -> en -> ar under it. The grid must survive with
            the same card count and one .adh-zone (a second grid is a leak the language path used to make).
     theme  a lazy load started, then three themes switched while it is in flight. The screen must still open
            and the last theme must be the one on <html>.
     fast   open/close the adhkar and the hadith six times with no wait at all, then check nothing is left.
     soak   the app left running with the adhkar opened and closed every 30 s, sampled every 5 s: heap, node
            count, intervals. Heap and nodes must stay flat.

   Every case prints its own line and the whole run prints STRESS FAILURES: n at the end.
*/
"use strict";
var fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");

var ROOT = path.join(__dirname, "..");
var CHROME = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].filter(function (p) { return fs.existsSync(p); })[0];
if (!CHROME) { console.log("skip stress: no Chrome on this machine"); process.exit(0); }

var args = process.argv.slice(2);
function opt(n, d) { var i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; }
var ONLY = opt("--case", "");
var SOAK_MIN = parseInt(opt("--soak-min", "0"), 10);
var LANG = opt("--lang", "ar");

var dir = fs.mkdtempSync(path.join(os.tmpdir(), "abrar-stress-"));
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
var port = 8993;
var server = cp.spawn("python3", ["-m", "http.server", String(port)], { cwd: dir, stdio: "ignore" });
process.on("exit", function () { try { server.kill("SIGKILL"); } catch (e) {} });

/* ---- the in-page probe: one IIFE, the case chosen by window.__CASE__ ---- */
function probe(caseName, soakMin) {
    return "(function(){" +
        "var out={case:" + JSON.stringify(caseName) + ", errs:[]}, W=function(ms){return new Promise(function(r){setTimeout(r,ms);});};" +
        "window.addEventListener('error',function(e){out.errs.push(String(e.message||e).slice(0,110));});" +
        "function q(s){return document.querySelectorAll(s).length;}" +
        "var ivN=0,oSI=window.setInterval,oCI=window.clearInterval;" +
        "window.setInterval=function(){ivN++;return oSI.apply(window,arguments);};" +
        "window.clearInterval=function(){ivN--;return oCI.apply(window,arguments);};" +
        "function heap(){var m=performance.memory||{};return m.usedJSHeapSize?Math.round(m.usedJSHeapSize/1048576):-1;}" +
        "function state(){return {tb:q('.tb-box'),qa:q('.qa-wrap'),zones:q('.adh-zone'),rail:q('.adh-scroll'),doors:q('.adhh-scroll'),lf:q('#apl-loadfail'),kids:document.body.children.length,iv:ivN};}" +
        "function finish(extra){out.result=extra||null;out.final=state();out.errCount=out.errs.length;" +
        "var d=document.createElement('div');d.id='diag';d.textContent='DIAG::'+JSON.stringify(out);document.body.appendChild(d);}" +
        "var CASE=" + JSON.stringify(caseName) + ";" +
        "function mash(fn,n,gap){return new Promise(function(res){var i=0,t0=Date.now();var iv=oSI.call(window,function(){if(i>=n){clearInterval(iv);" +
        "setTimeout(function(){res({presses:n,gap:gap,ms:Date.now()-t0,s:state(),errs:out.errs.length});},1200);return;}" +
        "try{fn();}catch(e){out.errs.push(String(e.message||e).slice(0,80));}i++;},gap);});}" +
        "setTimeout(function(){(async function(){" +
        " if(CASE==='press'){" +
        "  var steps=[function(){APL.prayerPage.openAdhkar();},function(){APL.prayerPage.openRiyad();},function(){APL.prayerPage.close();}," +
        "   function(){if(APL.openTasbih)APL.openTasbih();},function(){if(APL.openListen)APL.openListen();}," +
        "   function(){if(APL.tasbih&&APL.tasbih.close)APL.tasbih.close();},function(){if(APL.quranAudio&&APL.quranAudio.close)APL.quranAudio.close();}," +
        "   function(){APL.prayerPage.close();}];" +
        "  var cyc=[],i=0,c=0;" +
        "  await new Promise(function(res){var iv=oSI.call(window,function(){if(c>=4){clearInterval(iv);res();return;}" +
        "   try{steps[i]();}catch(e){out.errs.push('s'+i+':'+String(e.message||e).slice(0,80));}i++;" +
        "   if(i>=steps.length){i=0;c++;cyc.push({cycle:c,s:state()});}},60);});" +
        "  finish({cycles:cyc});" +
        " } else if(CASE==='mash'){" +
        "  var r={};r.tasbih=await mash(function(){if(APL.openTasbih)APL.openTasbih();},12,120);" +
        "  try{APL.tasbih&&APL.tasbih.close&&APL.tasbih.close();}catch(e){}" +
        "  r.listen=await mash(function(){if(APL.openListen)APL.openListen();},12,120);" +
        "  try{APL.quranAudio&&APL.quranAudio.close&&APL.quranAudio.close();}catch(e){}" +
        "  r.adhkar=await mash(function(){APL.prayerPage.openAdhkar();},12,120);" +
        "  finish(r);" +
        " } else if(CASE==='lang'){" +
        "  APL.prayerPage.openAdhkar();await W(700);var a={before:q('.adh-card')};" +
        "  APL.setLang('fr');await W(250);APL.setLang('en');await W(250);APL.setLang('ar');await W(500);" +
        "  a.after=q('.adh-card');a.zones=q('.adh-zone');a.rail=q('.adh-scroll');finish(a);" +
        /* 2 Jan 2027: the adhkar screen drew its 27 cards 10 ms after the open and then emptied itself back to
           «جارٍ فتح الأذكار…» a moment later in 1 run out of 3 - a dead press every tool reported green, because each
           sampled once. This case opens a lazy screen, waits 2.5 s and counts again. */
        " } else if(CASE==='hold'){" +
        "  var SC=[" +
        "   ['adhkar',function(){APL.prayerPage.openAdhkar();},'.adh-card']," +
        "   ['hadith',function(){APL.prayerPage.openRiyad();},'.adhh-tile']," +
        "   ['tasbih',function(){APL.openTasbih&&APL.openTasbih();},'.tb-box']," +
        "   ['listen',function(){APL.openListen&&APL.openListen();},'[class^=qa-]']," +
        "   ['zakat',function(){APL.openZakat&&APL.openZakat();},'[class^=zk]']," +
        "   ['mawareeth',function(){APL.openMaw&&APL.openMaw();},'[class^=mw]']];" +
        "  var res=[];" +
        "  try {" +
        "   for(var si=0;si<SC.length;si++){" +
        "    var nm=SC[si][0], fn=SC[si][1], sel=SC[si][2], a25=0, a0=0, a1=0;" +
        "    try{ fn(); }catch(eO){ out.errs.push('open:'+nm); }" +
        /* 2 Jan 2027 (main): the old case sampled at 900ms and 2500ms only, so on ace9f16 - where the second
           entry into later() redrew the placeholder and the grid was already empty by 900ms - a0 was 0 and the
           case passed while the screen was blank. A first sample at 250ms sees the cards the screen really drew,
           and the fail condition is now "something was there and the last sample is 0" rather than "a0>0". */
        "    await W(250); try{ a25=q(sel); }catch(eP){}" +
        "    await W(650); try{ a0=q(sel); }catch(eA){}" +
        "    await W(2500); try{ a1=q(sel); }catch(eB){}" +
        /* and the screen must not still be showing the loading line at the end, whatever the card count says. */
        "    var ph=''; try{ ph=(document.body.innerText||'').indexOf('جارٍ فتح الأذكار')>=0 ? 'loading-line' : ''; }catch(eF){}" +
        "    res.push({screen:nm,at250:a25,atOpen:a0,after:a1,drained:((a25>0||a0>0)&&a1===0),stuck:ph});" +
        "    try{ if(APL.prayerPage&&APL.prayerPage.close) APL.prayerPage.close(); }catch(eC){}" +
        "    try{ if(APL.tasbih&&APL.tasbih.close) APL.tasbih.close(); }catch(eD){}" +
        "    try{ if(APL.quranAudio&&APL.quranAudio.close) APL.quranAudio.close(); }catch(eE){}" +
        "    await W(400);" +
        "   }" +
        "  } catch(eH){ out.errs.push('hold:'+String(eH.message||eH).slice(0,90)); }" +
        "  finish({screens:res});" +
        " } else if(CASE==='theme'){" +
        "  APL.openListen();APL.setUiTheme('lite');await W(60);APL.setUiTheme('sepia');await W(60);APL.setUiTheme('nightink');" +
        "  await W(1500);finish({qa:!!APL.quranAudio,theme:document.documentElement.getAttribute('data-theme'),s:state()});" +
        " } else if(CASE==='fast'){" +
        "  for(var k=0;k<3;k++){APL.prayerPage.openAdhkar();APL.prayerPage.close();APL.prayerPage.openRiyad();APL.prayerPage.close();}" +
        "  await W(800);finish(state());" +
        " } else if(CASE==='soak'){" +
        "  var samples=[];var t0=Date.now();" +
        "  function sample(){samples.push({t:Math.round((Date.now()-t0)/1000),heap:heap(),iv:ivN,nodes:document.getElementsByTagName('*').length,kids:document.body.children.length});}" +
        "  sample();var sIv=oSI.call(window,sample,5000);" +
        "  var cIv=oSI.call(window,function(){try{APL.prayerPage.openAdhkar();setTimeout(function(){try{APL.prayerPage.close();}catch(e){}},3000);}catch(e){out.errs.push('cycle');}},30000);" +
        "  await W(" + (soakMin * 60000) + ");clearInterval(sIv);clearInterval(cIv);sample();" +
        "  var hs=samples.filter(function(x){return x.heap>0;}).map(function(x){return x.heap;});" +
        "  finish({minutes:Math.round((Date.now()-t0)/60000),samples:samples.length,heapMin:Math.min.apply(null,hs),heapMax:Math.max.apply(null,hs)," +
        "   heapDelta:samples[samples.length-1].heap-samples[0].heap,nodesFirst:samples[0].nodes,nodesLast:samples[samples.length-1].nodes});" +
        " } else { finish({note:'unknown case'}); }" +
        "})();},1400);" +
        "})();";
}

function run(caseName, soakMin, budgetMs) {
    var site = path.join(dir, "index.html");
    var base = fs.readFileSync(path.join(ROOT, "app", "index.html"), "utf8");
    fs.writeFileSync(path.join(dir, "stress-probe.js"), probe(caseName, soakMin));
    var seeded = base.replace('<script src="js/build.js">',
        "<script>try{localStorage.setItem('apl.newsSeen'," + JSON.stringify(version) + ");localStorage.setItem('apl.newsSeenEver','1');" +
        "localStorage.setItem('apl.firstrun.city','1');localStorage.setItem('apl.prefs',JSON.stringify({language:" + JSON.stringify(LANG) + ",prayerCity:'makkah'}));}catch(e){}</script>" +
        '<script src="js/build.js">');
    fs.writeFileSync(site, seeded.replace("</body>", '<script src="stress-probe.js"></script></body>'));
    var dom = "";
    try {
        dom = cp.execFileSync(CHROME, ["--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars",
            "--window-size=1920,1080", "--virtual-time-budget=" + budgetMs,
            "--user-data-dir=" + path.join(dir, "prof-" + caseName), "--dump-dom",
            "http://127.0.0.1:" + port + "/index.html"],
            { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: 300000 });
    } catch (e) { return { case: caseName, err: "browser: " + (e && e.message) }; }
    var m = /DIAG::(.*?)<\/div>/.exec(dom);
    if (!m) return { case: caseName, err: "no diag" };
    try { return JSON.parse(m[1]); } catch (e2) { return { case: caseName, err: "bad diag" }; }
}

var CASES = ["press", "mash", "lang", "theme", "fast", "hold"];
if (ONLY) CASES = [ONLY];
if (SOAK_MIN > 0 && !ONLY) CASES.push("soak");

var bad = 0;
CASES.forEach(function (c) {
    var budget = c === "soak" ? (SOAK_MIN * 60000 + 30000) : 40000;
    var r = run(c, SOAK_MIN, budget);
    if (r.err) { bad++; console.log(c.padEnd(6) + " ERROR " + r.err); return; }
    var errs = r.errCount || 0;
    var line = c.padEnd(6) + " errors=" + errs;
    if (c === "press") {
        var last = r.result.cycles[r.result.cycles.length - 1].s;
        line += "  cycles=4 kids=" + last.kids + " left(tb/qa/zones/rail)=" + last.tb + "/" + last.qa + "/" + last.zones + "/" + last.rail;
        if (last.tb || last.zones || last.rail) bad++;
    } else if (c === "mash") {
        line += "  tasbih(tb=" + r.result.tasbih.s.tb + ") listen(qa=" + r.result.listen.s.qa + ") adhkar(zones=" + r.result.adhkar.s.zones + ",rail=" + r.result.adhkar.s.rail + ")";
        if (r.result.tasbih.s.tb > 1 || r.result.adhkar.s.zones > 1 || r.result.adhkar.s.rail > 1) bad++;
    } else if (c === "lang") {
        line += "  cards " + r.result.before + " -> " + r.result.after + " zones=" + r.result.zones + " rail=" + r.result.rail;
        if (r.result.after !== r.result.before || r.result.zones !== 1) bad++;
    } else if (c === "theme") {
        line += "  listen=" + (r.result.qa ? "open" : "missing") + " theme=" + r.result.theme;
        if (!r.result.qa || r.result.theme !== "nightink") bad++;
    } else if (c === "fast") {
        line += "  left(zones/rail/doors)=" + r.result.zones + "/" + r.result.rail + "/" + r.result.doors;
        if (r.result.zones || r.result.rail) bad++;
    } else if (c === "hold") {
        var scr = (r.result && r.result.screens) || [];
        var drained = scr.filter(function (x) { return x.drained; });
        var stuck = scr.filter(function (x) { return x.stuck; });
        line += "  " + scr.map(function (x) { return x.screen + " " + x.at250 + "/" + x.atOpen + "->" + x.after; }).join(" · ");
        if (drained.length) { line += "  DRAINED: " + drained.map(function (x) { return x.screen; }).join(","); bad++; }
        if (stuck.length) { line += "  STILL-LOADING: " + stuck.map(function (x) { return x.screen; }).join(","); bad++; }
        if (!drained.length && !stuck.length && scr.length < 6) { line += "  (only " + scr.length + " screens ran)"; bad++; }
    } else if (c === "soak") {
        line += "  " + r.result.minutes + " min, " + r.result.samples + " samples, heap " + r.result.heapMin + "-" + r.result.heapMax +
            " MB (delta " + r.result.heapDelta + "), nodes " + r.result.nodesFirst + " -> " + r.result.nodesLast;
        if (r.result.heapDelta > 3) bad++;
    }
    if (errs) bad++;
    console.log(line);
});
console.log("STRESS FAILURES: " + bad);
try { server.kill("SIGKILL"); } catch (e) {}
process.exit(bad ? 2 : 0);
