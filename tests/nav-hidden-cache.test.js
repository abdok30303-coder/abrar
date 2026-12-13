/* A visible tile can disappear without the screen replacing its tile array.
   Run the real navigation module in Chrome so display:none and DOM focus are real. */
"use strict";
var assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path"), cp = require("child_process"), url = require("url");
var chrome = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find(function (p) { return fs.existsSync(p); });
if (!chrome) { console.log("skip nav-hidden-cache: no Chrome"); process.exit(0); }
var dir = fs.mkdtempSync(path.join(os.tmpdir(), "abrar-nav-hidden-"));
var html = '<!doctype html><meta charset="utf-8"><title>pending</title>' +
    '<style>.row{position:relative;display:flex;gap:20px;width:300px}.row button{width:70px;height:28px}</style><body>' +
    '<script src="navigation.js"></script><script>' +
    '(function () { var outcomes = ["rtl", "ltr"].map(function (dir) {' +
    '  var row = document.createElement("div"); row.className = "row"; row.dir = dir;' +
    '  row.innerHTML = "<button>A</button><button>B</button><button>C</button>"; document.body.appendChild(row);' +
    '  var t = [].slice.call(row.children), nav = new APL.Nav(), right = dir === "ltr", key = right ? 39 : 37;' +
    '  APL.pushNav(nav); nav.setTiles(t); nav.focus(0);' +
    '  var cached = nav.geometry(), valid = cached[1].r > cached[1].l && nav.neighbour(right ? "right" : "left") === 1;' +
    '  t[1].style.display = "none";' +
    '  var sameCache = nav.geometry() === cached, hidden = t[1].getBoundingClientRect().width === 0;' +
    '  var event = new KeyboardEvent("keydown", {key: right ? "ArrowRight" : "ArrowLeft", keyCode: key, which: key, bubbles: true, cancelable: true});' +
    '  t[0].dispatchEvent(event);' +
    '  var ring = row.querySelector(".is-focused");' +
    '  var outcome = [dir, valid, sameCache, hidden, nav.geometry() !== cached, nav.current().textContent, ring && ring.textContent, document.activeElement.textContent];' +
    '  APL.popNav(nav); row.remove(); return outcome.join(":");' +
    '}); document.title = outcomes.join("|"); })();</script>';
try {
    fs.copyFileSync(path.join(__dirname, "..", "app", "js", "navigation.js"), path.join(dir, "navigation.js"));
    var page = path.join(dir, "index.html");
    fs.writeFileSync(page, html);
    var dom = cp.execFileSync(chrome, ["--headless=new", "--no-sandbox", "--disable-dev-shm-usage", "--no-first-run", "--user-data-dir=" + path.join(dir, "chrome"), "--dump-dom", url.pathToFileURL(page).href],
        { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 15000 });
    var title = /<title>([^<]+)<\/title>/.exec(dom);
    assert.strictEqual(title && title[1], "rtl:true:true:true:true:C:C:C|ltr:true:true:true:true:C:C:C", "a cached tile hidden before the next arrow must not take the ring or DOM focus");
    console.log("nav-hidden-cache: ok (RTL and LTR skip the hidden cached tile; nav, ring and DOM focus agree)");
} finally { try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {} }
