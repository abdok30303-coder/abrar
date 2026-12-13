/* A date change updates the prayer table, not the countdown, controls or focus. */
"use strict";
var assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path"), cp = require("child_process"), url = require("url");
var chrome = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find(function (p) { return fs.existsSync(p); });
if (!chrome) { console.log("skip prayer-day-switch: no Chrome"); process.exit(0); }
var dir = fs.mkdtempSync(path.join(os.tmpdir(), "abrar-prayer-day-"));
var code = `
var APL = {lang: 'ar', KEY: {LEFT:37, UP:38, RIGHT:39, DOWN:40}, NAV: {}, countBlocks: function (ms, cls) { var e = document.createElement('i'); e.className = cls; return e; },
    digits: String, tx: function (s) { return s; }, t: function (s) { return s; },
    sys: {pref: function () {}, onPref: function () {}},
    prayer: { next: function () { return {at: new Date('2026-12-13T16:00:00Z'), time:'16:00', name:'Prayer', ms: 12345}; },
        upcoming: function () { return [{at: this.next().at, dayIso:'2026-12-13'}]; }, cityName: function () { return 'City'; }, hijri: function () { return ''; },
        refresh: function () { return new Promise(function () {}); }, iqamaOf: function () { return 0; }, alertsOn:function () {return true;},
        list: function (day) { return [{name:'Asr',key:'asr',time:day === '2026-12-14' ? '17:00' : '16:00',at:new Date(day+'T16:00:00Z')}]; }
    },
    abrarChrome: {dayLine: function (day) {return day;}}, sound: {tick: function () {}}
};`;
var probe = `
try {
    APL.prayerPage.open();
    var q = function (s) { return document.querySelector(s); };
    var n = APL.topNav(), hero = q('.pp2-next'), timer = q('.pp2-next__count'), next = q('.pp2-days .pp2-daybtn:nth-child(2)');
    var values = [];
    function capture(tag) {
        values.push([tag, q('.pp2-times__day').textContent, q('.pp2-row__time').textContent, hero === q('.pp2-next'), timer === q('.pp2-next__count'),
            next === q('.pp2-days .pp2-daybtn:nth-child(2)'), document.activeElement === n.current(), !!q('.pp2-daybtn--back')].join(':'));
    }
    n.focus(n.tiles.indexOf(next));
    document.dispatchEvent(new KeyboardEvent('keydown',{keyCode:39,which:39,bubbles:true,cancelable:true}));
    capture('right');
    next = q('.pp2-days .pp2-daybtn:nth-child(2)'); next.click(); capture('click');
    var back = q('.pp2-daybtn--back'); n.focus(n.tiles.indexOf(back)); back.click();
    capture('today');
    document.title = values.join('|');
} catch (error) { document.title = String(error.stack || error); }
`;
try {
    ["navigation.js", "prayer-page.js"].forEach(function (name) { fs.copyFileSync(path.join(__dirname, "..", "app", "js", name), path.join(dir, name)); });
    fs.writeFileSync(path.join(dir, "fixture.js"), code);
    fs.writeFileSync(path.join(dir, "probe.js"), probe);
    var page = path.join(dir, "index.html");
    fs.writeFileSync(page, '<!doctype html><meta charset="utf-8"><body><script src="fixture.js"></script><script src="navigation.js"></script><script src="prayer-page.js"></script><script src="probe.js"></script>');
    var dom = cp.execFileSync(chrome, ["--headless=new", "--no-sandbox", "--disable-dev-shm-usage", "--user-data-dir=" + path.join(dir, "chrome"), "--dump-dom", url.pathToFileURL(page).href],
        { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 15000 });
    var title = /<title>([^<]+)<\/title>/.exec(dom);
    assert.deepStrictEqual(title && title[1].split("|"), ["right:2026-12-14:5:00 م:true:true:true:true:true", "click:2026-12-15:4:00 م:true:true:true:true:true", "today:2026-12-13:4:00 م:true:true:true:true:false"]);
    console.log("prayer-day-switch: ok (day, times and back button update; countdown, controls and focus are preserved)");
} finally { try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {} }
