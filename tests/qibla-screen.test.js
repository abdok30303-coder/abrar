/* node tests/qibla-screen.test.js — the qibla dial gets a door.
   الغرض: قبل كده js/qibla.js كان بيحسب الزاوية ويرسم القرص ومحدش بينده عليه خالص،
   فالميزة كانت فى الكود ومش موجودة للمستخدم. الاختبار بيتأكد إن:
   (١) APL.qibla عنده open/close/isOpen، (٢) الشاشة بتبنى قرص + درجة + اتجاه + المدينة،
   (٣) رجوع/OK بيقفلها، (٤) القائمة بتاعة أدوات شاشة الصلاة فيها المدخل. */
"use strict";
var fs = require("fs"), vm = require("vm"), path = require("path");
var root = path.join(__dirname, "..", "app", "js");
var fails = 0;
function ok(c, m) { if (!c) { fails++; console.log("FAIL: " + m); } else console.log("PASS: " + m); }

/* ---- a DOM just big enough for the screen ---- */
function mkEl(tag) {
    var e = {
        tagName: tag, className: "", id: "", textContent: "", innerHTML: "",
        children: [], parentNode: null, handlers: {},
        appendChild: function (c) { c.parentNode = e; e.children.push(c); return c; },
        removeChild: function (c) {
            var i = e.children.indexOf(c);
            if (i >= 0) e.children.splice(i, 1);
            c.parentNode = null;
            return c;
        },
        addEventListener: function (t, f) { e.handlers[t] = f; },
        removeEventListener: function (t) { delete e.handlers[t]; },
        setAttribute: function () {}, getAttribute: function () { return null; }
    };
    return e;
}
var body = mkEl("body"), head = mkEl("head");
var doc = { body: body, head: head, createElement: mkEl, documentElement: mkEl("html") };

var win = { document: doc, console: console, Math: Math, Date: Date, isFinite: isFinite };
win.window = win;
win.APL = {
    lang: "ar",
    KEY: { RETURN: 10009, ENTER: 13, ESC: 27 },
    prayer: { city: function () { return { name: "القاهرة", lat: 30.0444, lon: 31.2357 }; } }
};
var ctx = {
    window: win, document: doc, console: console, Math: Math, Date: Date, isFinite: isFinite,
    Object: Object, JSON: JSON, String: String, Array: Array, Number: Number, parseInt: parseInt
};
vm.runInNewContext(fs.readFileSync(path.join(root, "qibla.js"), "utf8"), ctx);

var Q = win.APL.qibla;
ok(!!Q, "APL.qibla موجود");
ok(typeof Q.open === "function" && typeof Q.close === "function" && typeof Q.isOpen === "function",
   "فيه open/close/isOpen");
ok(Q.isOpen() === false, "مقفول فى الأول");

/* (١) الزاوية نفسها: القاهرة → الكعبة بين ١٣٠ و ١٤٥ درجة (شمال شرق) */
var lab = Q.label(false);
ok(lab.bearing > 130 && lab.bearing < 145, "زاوية القاهرة " + lab.bearing + "° فى المدى الصح");
ok(lab.point === "جنوب شرق", "اسم الاتجاه بالعربى: " + lab.point);
ok(Q.label(true).point === "south-east", "اسم الاتجاه بالإنجليزى: " + Q.label(true).point);

/* (٢) الشاشة */
Q.open();
ok(Q.isOpen() === true, "open() فتح الشاشة");
ok(body.children.length === 1, "عنصر واحد بس اتضاف للصفحة");
var el = body.children[0];
ok(el.className === "qb", "الصنف qb");
var html = el.innerHTML;
ok(html.indexOf("<svg") !== -1, "القرص اترسم (svg)");
ok(html.indexOf(lab.text) !== -1, "الدرجة مكتوبة: " + lab.text);
ok(html.indexOf("جنوب شرق") !== -1, "الاتجاه مكتوب بالكلمات");
ok(html.indexOf("القاهرة") !== -1, "المدينة اللى اتحسبت منها");
ok(html.indexOf("اتجاه القبلة") !== -1, "العنوان بالعربى");
ok(html.indexOf("رجوع للخروج") !== -1, "سطر الرجوع موجود");
ok(!/font-size:(1[0-9]|2[0-7])px/.test(html), "مفيش نص أصغر من 28px فى الشاشة");

/* (٣) زرار الرجوع بيقفل */
var onKey = el.handlers.keydown;
ok(typeof onKey === "function", "الشاشة بتسمع الكيبورد");
var prevented = false;
onKey({ keyCode: 10009, preventDefault: function () { prevented = true; }, stopPropagation: function () {} });
ok(prevented, "الرجوع اتمنع من التسريب للشاشة اللى تحتها");
ok(Q.isOpen() === false && body.children.length === 0, "الشاشة اتقفلت واتشالت");

/* (٤) المدخل فى قائمة أدوات شاشة الصلاة */
var pp = fs.readFileSync(path.join(root, "prayer-page.js"), "utf8");
ok(pp.indexOf('APL.t("Qibla direction")') !== -1, "المدخل فى قائمة الأدوات");
ok(pp.indexOf("APL.qibla.open") !== -1, "المدخل بينده APL.qibla.open");

/* (٥) الترجمة: المفتاح موجود فى الجدولين */
var ar = fs.readFileSync(path.join(root, "lang-ar.js"), "utf8");
var fr = fs.readFileSync(path.join(root, "lang-fr.js"), "utf8");
ok(ar.indexOf('"Qibla direction"') !== -1, "عربى: المفتاح موجود");
ok(fr.indexOf('"Qibla direction"') !== -1, "فرنساوى: المفتاح موجود");

/* (٦) حروف البوصلة بتتبع اللغة — ده الفحص اللى يمنع رجوع حرف عربى فى واجهة إنجليزية */
function dialFor(lang) {
    win.APL.lang = lang;
    return Q.dial(400, 136);
}
var dEn = dialFor("en"), dFr = dialFor("fr"), dAr = dialFor("ar");
ok(/[\u0600-\u06FF]/.test(dEn) === false, "الإنجليزية: صفر حروف عربية على القرص");
ok(dEn.indexOf(">N<") !== -1 && dEn.indexOf(">E<") !== -1 && dEn.indexOf(">S<") !== -1 && dEn.indexOf(">W<") !== -1,
   "الإنجليزية: N/E/S/W");
ok(/[\u0600-\u06FF]/.test(dFr) === false, "الفرنساوى: صفر حروف عربية على القرص");
ok(dFr.indexOf(">O<") !== -1 && dFr.indexOf(">N<") !== -1, "الفرنساوى: N/E/S/O (ouest)");
ok(dAr.indexOf(">\u0634<") !== -1 && dAr.indexOf(">\u063a<") !== -1, "العربى: ش/ق/ج/غ");
/* التباين: اللون بقى #C7CDD8 (7.66:1 على كحلى القرص) بعد ما كان #8E96A3 (4.10:1) */
ok(dAr.indexOf('#C7CDD8') !== -1 && dAr.indexOf('#8E96A3') === -1, "لون الحروف فوق حد 4.5:1");
win.APL.lang = "ar";

console.log(fails ? (fails + " failed") : "ok   qibla screen: dial, door, back key, menu entry, both tables, cardinal letters per language");
process.exit(fails ? 1 : 0);
