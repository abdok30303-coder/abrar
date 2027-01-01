/* node tests/hifz-screen.test.js — شاشة التحفيظ: النطاق، الغطاء، الإظهار، الحفظ.
   الفحص على المنطق نفسه مش على الشكل: التقدّم بيتخزن، الآية بتتغطى وتظهر،
   التنقل بيلف حول النطاق، والمدخل موجود فى القائمة، والنصوص فى الجدولين. */
"use strict";
var fs = require("fs"), vm = require("vm"), path = require("path");
var dir = path.join(__dirname, "..", "app", "js");
var fails = 0;
function ok(c, m) { if (!c) { fails++; console.log("FAIL: " + m); } else console.log("PASS: " + m); }

function mkEl(tag) {
    var e = {
        tagName: tag, className: "", id: "", textContent: "", innerHTML: "", children: [], parentNode: null, handlers: {},
        appendChild: function (c) { c.parentNode = e; e.children.push(c); return c; },
        removeChild: function (c) { var i = e.children.indexOf(c); if (i >= 0) e.children.splice(i, 1); c.parentNode = null; return c; },
        addEventListener: function (t, f) { e.handlers[t] = f; },
        removeEventListener: function (t) { delete e.handlers[t]; },
        setAttribute: function () {}, getAttribute: function () { return null; },
        querySelector: function () { return null; }
    };
    return e;
}

/* a Quran on disk: 114 surahs, 7 ayahs each, one juz file */
var SURAHS = [];
for (var i = 0; i < 114; i++) SURAHS.push(["سورة" + (i + 1), i * 7, 7]);
var META = { format: 1, surahs: SURAHS, juz: [0, 798], pages: [0], opening: "ب" };
var JUZ1 = { format: 1, juz: 1, start: 0, verses: [] };
for (var v = 0; v < 798; v++) JUZ1.verses.push("آية رقم " + (v + 1));

var metaFails = 0, metaCalls = 0;   /* round 86: the meta read can be made to fail, and every request is counted */
function FakeXHR() {
    var self = this;
    this.open = function (m, url) { self.url = url; };
    this.send = function () {
        var data = null;
        if (/meta\.json$/.test(self.url)) {
            metaCalls++;
            if (metaFails > 0) { metaFails--; self.status = 500; self.responseText = ""; self.onload(); return; }
            data = META;
        }
        else if (/juz\/01\.json$/.test(self.url)) data = JUZ1;
        if (data) { self.status = 200; self.responseText = JSON.stringify(data); self.onload(); }
        else { self.status = 404; self.responseText = "no"; self.onload(); }
    };
}

var body = mkEl("body"), head = mkEl("head");
var doc = { body: body, head: head, createElement: mkEl };
var store = {};
var win = {
    document: doc, console: console, Math: Math, Date: Date, Promise: Promise, XMLHttpRequest: FakeXHR,
    setTimeout: function () { return 0; }, clearTimeout: function () {},
    localStorage: {
        getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
        setItem: function (k, v) { store[k] = String(v); }
    }
};
win.window = win;
win.APL = {
    lang: "ar",
    KEY: { UP: 38, DOWN: 40, LEFT: 37, RIGHT: 39, ENTER: 13, RETURN: 10009, ESC: 27 },
    digits: function (s) { return String(s); },
    quran: { surahName: function (x) { return x; } }
};
var ctx = { window: win, document: doc, console: console, Math: Math, Date: Date, Promise: Promise,
    Object: Object, JSON: JSON, String: String, Array: Array, Number: Number, parseInt: parseInt,
    XMLHttpRequest: FakeXHR, setTimeout: win.setTimeout, clearTimeout: win.clearTimeout };
vm.runInNewContext(fs.readFileSync(path.join(dir, "hifz.js"), "utf8"), ctx);
var H = win.APL.hifz;

function bootHifz() {
    var b = mkEl("body"), h = mkEl("head"), d = { body: b, head: h, createElement: mkEl }, st = {};
    var w = {
        document: d, console: console, Math: Math, Date: Date, Promise: Promise, XMLHttpRequest: FakeXHR,
        setTimeout: function () { return 0; }, clearTimeout: function () {},
        localStorage: {
            getItem: function (k) { return Object.prototype.hasOwnProperty.call(st, k) ? st[k] : null; },
            setItem: function (k, v) { st[k] = String(v); }
        }
    };
    w.window = w;
    w.APL = {
        lang: "ar",
        KEY: { UP: 38, DOWN: 40, LEFT: 37, RIGHT: 39, ENTER: 13, RETURN: 10009, ESC: 27 },
        digits: function (x) { return String(x); },
        quran: { surahName: function (x) { return x; } }
    };
    var c = { window: w, document: d, console: console, Math: Math, Date: Date, Promise: Promise,
        Object: Object, JSON: JSON, String: String, Array: Array, Number: Number, parseInt: parseInt,
        XMLHttpRequest: FakeXHR, setTimeout: w.setTimeout, clearTimeout: w.clearTimeout };
    vm.runInNewContext(fs.readFileSync(path.join(dir, "hifz.js"), "utf8"), c);
    return { win: w, body: b };
}
function tick() { return new Promise(function (r) { setImmediate(r); }); }
function key(t, code) {
    var el = body.children[0];
    el.handlers[t]({ type: t, keyCode: code, preventDefault: function () {}, stopPropagation: function () {} });
}

(async function main() {
    ok(!!H && typeof H.open === "function" && typeof H.close === "function", "APL.hifz موجود بـopen/close");

    H.open();
    ok(H.isOpen(), "open() فتح الشاشة");
    var el = body.children[0];
    ok(el.className === "hf", "الصنف hf");
    ok(el.handlers.keydown && el.handlers.keyup, "بتسمع keydown وkeyup (الضغطة المطوّلة محتاجة الاتنين)");

    /* قبل تحميل المصحف: الأسهم مابتعملش حاجة (مش بتكسر) */
    key("keydown", 40);
    ok(H._state().cursor === 0, "قبل التحميل: السهم مابيحركش ومابيكسرش");

    await tick(); await tick(); await tick();
    ok(el.innerHTML.indexOf("سورة1") !== -1, "أول سورة ظاهرة بعد التحميل");
    ok(el.innerHTML.indexOf("لم يبدأ") !== -1, "سورة مابدأتش بتقول «لم يبدأ»");

    key("keydown", 13);
    var st = H._state();
    ok(st.screen === "range", "OK فتح شاشة النطاق");
    ok(st.from === 1 && st.to === 7, "النطاق الافتراضى ١..٧");
    ok(el.innerHTML.indexOf("من الآية") !== -1, "سطر «من الآية» موجود");

    key("keydown", 39); key("keydown", 39);
    ok(H._state().from === 3, "▶ زوّد البداية");
    key("keydown", 40);
    for (var q = 0; q < 9; q++) key("keydown", 37);
    st = H._state();
    ok(st.to === st.from, "النهاية مابتقلش عن البداية");

    key("keydown", 13);
    st = H._state();
    ok(st.screen === "session" && !!st.session, "الجلسة بدأت");
    ok(st.session.shown === false, "الآية متغطية فى الأول");
    ok(el.innerHTML.indexOf("is-hidden") !== -1, "الغطاء على النص");
    ok(el.innerHTML.indexOf("OK لإظهار الآية") !== -1, "سطر الإظهار ظاهر");

    await tick(); await tick();
    ok(el.innerHTML.indexOf("آية رقم") !== -1, "نص الآية اتحمّل من ملف الجزء");

    key("keyup", 13);
    ok(H._state().session.shown === true, "OK أظهر الآية");
    ok(el.innerHTML.indexOf("is-hidden") === -1, "الغطاء اتشال");

    var before = H._state().session.at;
    key("keydown", 39);
    var st2 = H._state();
    ok(st2.session.at === (before + 1) % (st2.to - st2.from + 1), "▶ نقل للآية اللى بعدها ولفّ عند الآخر");
    ok(st2.session.shown === false, "الآية الجديدة متغطية");

    key("keydown", 10009);
    ok(store["apl.hifz"] !== undefined, "التقدّم اتخزن فى localStorage");
    var saved = JSON.parse(store["apl.hifz"]);
    ok(saved["1"] && saved["1"].from >= 1, "مفتاح السورة محفوظ بنطاقه");

    key("keydown", 10009);
    ok(H._state().screen === "list", "رجوع رجّع للقائمة");
    key("keydown", 10009);
    ok(H.isOpen() === false && body.children.length === 0, "رجوع قفل الشاشة وشالها");

    var pp = fs.readFileSync(path.join(dir, "prayer-page.js"), "utf8");
    ok(pp.indexOf('APL.t("Memorisation")') !== -1 && pp.indexOf("APL.hifz.open") !== -1, "المدخل فى قائمة الأدوات");
    var build = fs.readFileSync(path.join(dir, "build.js"), "utf8");
    ok(build.indexOf('"js/hifz.js"') !== -1, "الملف فى manifest البيلد");
    var ar = fs.readFileSync(path.join(dir, "lang-ar.js"), "utf8");
    var fr = fs.readFileSync(path.join(dir, "lang-fr.js"), "utf8");
    ok(ar.indexOf('"Memorisation"') !== -1, "عربى: مفتاح التحفيظ");
    ok(fr.indexOf('"Memorisation"') !== -1 && fr.indexOf('"OK to show the verse"') !== -1, "فرنساوى: المفاتيح");

    var src = fs.readFileSync(path.join(dir, "hifz.js"), "utf8");
    ok(src.indexOf("XMLHttpRequest") !== -1 && src.indexOf("data/quran/") !== -1, "بيقرا ملفات القرآن المحلية بس");
    ok(!/https?:\/\//.test(src), "صفر عنوان إنترنت فى الموديول");
    /* round 24: a failed meta read used to stay cached as a rejected promise, so the screen never recovered.
       round 86: the old check was /metaReq = null;/ - which the declaration at the top of the module satisfies on its
       own, so it passed on the broken code. It is measured on a fresh copy of the module now. */
    ok(/metaReq = null;\s*throw e;/.test(src), "قراءة فاشلة مش بتتخزن: metaReq بيتفضّى فى مسار الفشل");
    var B2 = bootHifz(), c0 = metaCalls;
    metaFails = 1;
    B2.win.APL.hifz.open();
    await tick(); await tick(); await tick();
    ok(metaCalls === c0 + 1, "أول قراءة فاشلة: طلب واحد (اللى فشل)");
    B2.win.APL.hifz.close();
    B2.win.APL.hifz.open();
    await tick(); await tick(); await tick(); await tick();
    ok(metaCalls === c0 + 2, "بعد فشل، الفتحة اللى بعدها بتطلب الملف تانى");
    ok(B2.body.children[0] && B2.body.children[0].innerHTML.indexOf("سورة1") !== -1, "وبتشتغل عادى بعد الفشل");

    console.log(fails ? (fails + " failed") : "ok   hifz: range, cover, reveal, progress, menu, manifest, both tables");
    process.exit(fails ? 1 : 0);
})();
