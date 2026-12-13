/* Run the navigation module's key/focus behavior in Chromium with real DOM focus. */
"use strict";
var assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path"), cp = require("child_process"), url = require("url");
var chrome = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find(function (p) { return fs.existsSync(p); });
if (!chrome) { console.log("skip nav-hold-and-return: no Chrome"); process.exit(0); }
var dir = fs.mkdtempSync(path.join(os.tmpdir(), "abrar-nav-hold-"));
var probe = `
(async function () {
    var outcomes = [], events = [];
    var sleep = function (ms) { return new Promise(function (done) { setTimeout(done, ms); }); };
    function row(a, b) {
        var box = document.createElement('div');
        box.style.cssText = 'position:relative;display:flex;gap:32px';
        [a, b].forEach(function (label) { var button = document.createElement('button'); button.textContent = label; box.appendChild(button); });
        document.body.appendChild(box);
        return { box: box, tiles: Array.prototype.slice.call(box.children) };
    }
    function key(code, eventType, repeat) {
        var e = new KeyboardEvent(eventType || 'keydown', {keyCode: code, which: code, bubbles: true, cancelable: true, repeat: !!repeat});
        (document.activeElement || document.body).dispatchEvent(e);
    }
    function holds() {
        var r = row('A', 'B');
        var n = new APL.Nav({rawArrowKeys:true,
            onHoldStart: function (i) { events.push('start' + i); },
            onHoldCancel: function (i) { events.push('cancel' + i); },
            onSelect: function (i) { events.push('short' + i); },
            onLongPress: function (i) { events.push('long' + i); }});
        APL.pushNav(n); n.setTiles(r.tiles); return n;
    }
    var n = holds();
    key(13); await sleep(60); key(39); key(39, 'keyup');
    outcomes.push('moved=' + n.index + ':' + Boolean(n._hold));
    key(13, 'keydown', true); key(13, 'keyup'); await sleep(110);
    outcomes.push('arrow=' + events.join(','));
    key(13); key(13,'keyup'); await sleep(110);
    outcomes.push('new-press=' + events.slice(-2).join(','));
    APL.popNav(n);
    events = []; n = holds(); key(13); await sleep(50); APL.popNav(n);
    outcomes.push('closed=' + Boolean(n._hold) + ':' + events.join(','));
    key(13,'keyup'); await sleep(680);
    outcomes.push('after-close=' + Boolean(n._hold) + ':' + events.join(','));
    events = []; n = holds(); key(13); await sleep(40);
    n.setTiles(row('X','Y').tiles, true);
    outcomes.push('replaced=' + Boolean(n._hold) + ':' + events.join(','));
    key(13,'keyup'); await sleep(110); APL.popNav(n);
    outcomes.push('after-replace=' + events.join(','));

    function rooted(a,b) { var r = row(a,b); var n = new APL.Nav(); n.root = r.box; return {n:n, tiles:r.tiles}; }
    function show(s,i) { APL.pushNav(s.n); s.n.setTiles(s.tiles); s.n.focus(i); }
    function focused() { var ring = document.querySelector('.is-focused'); return [ring && ring.textContent, document.activeElement.textContent].join(':'); }
    var callbacks = [];
    window.requestAnimationFrame = function (fn) { callbacks.push(fn); };
    function flushFrame() { var queued = callbacks; callbacks = []; queued.forEach(function (fn) { fn(performance.now()); }); }
    var base = rooted('base-A','base-B'), closing = rooted('closing-A','closing-B'), latest = rooted('new-A','new-B');
    show(base,1); show(closing,0); APL.popNav(closing.n); flushFrame();
    outcomes.push('normal-return=' + focused());
    show(closing,0); APL.popNav(closing.n); show(latest,0);
    flushFrame(); outcomes.push('rapid-open=' + (APL.topNav() === latest.n) + ':' + focused());
    document.title = outcomes.join('|');
})().catch(function (e) { document.title = String(e && e.stack || e); });
`;
try {
    fs.copyFileSync(path.join(__dirname, "..", "app", "js", "navigation.js"), path.join(dir, "navigation.js"));
    fs.writeFileSync(path.join(dir, "probe.js"), probe);
    var page = path.join(dir, "index.html");
    fs.writeFileSync(page, '<!doctype html><meta charset="utf-8"><title>pending</title><body><script src="navigation.js"></script><script src="probe.js"></script>');
    var dom = cp.execFileSync(chrome, ["--headless=new", "--no-sandbox", "--disable-dev-shm-usage", "--no-first-run", "--virtual-time-budget=3500", "--user-data-dir=" + path.join(dir, "chrome"), "--dump-dom", url.pathToFileURL(page).href],
        { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 15000 });
    var title = /<title>([^<]+)<\/title>/.exec(dom);
    assert.deepStrictEqual(title && title[1].split("|"), [
        "moved=1:false", "arrow=start0,cancel0", "new-press=start1,short1",
        "closed=false:start0,cancel0", "after-close=false:start0,cancel0",
        "replaced=false:start0,cancel0", "after-replace=start0,cancel0",
        "normal-return=base-B:base-B", "rapid-open=true:new-A:new-A"
    ]);
    console.log("nav-hold-and-return: ok (move/replace/close cancel original hold; rapid reopen keeps the active focus)");
} finally { try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {} }
