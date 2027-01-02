/* v1.44 (D38-D41): the direction family. Every one of these was a piece of code that assumed
   right-to-left, so an English (left-to-right) screen drew itself backwards. This test pins all four:
     1. APL.countText no longer opens an RTL run in English (it flipped the mushaf header to
        «verses · Page 4 of 604 286» instead of «286 verses · Page 4 of 604»).
     2. the prayer screen's day row follows the interface language instead of being pinned to rtl,
        and its arrows turn with the row.
     3. the «go deeper» chevron on the prayer links points along the reading direction.
     4. home's «verse of the day» reference is English in English, built from the mushaf's own
        surah-name list (one source of truth), and Arabic/French keep the Arabic reference.
*/
var fs = require("fs");
var dir = __dirname + "/../app/js/";
function src(f) { return fs.readFileSync(dir + f, "utf8"); }
function ok(c, m) { if (!c) throw Error(m); }

/* ---- 1. countText, run for real with the two languages ---- */
var i18n = src("i18n.js");
var body = i18n.match(/APL\.countText = function \(n, ar, en, arPlural, arAcc\) \{[\s\S]*?\n\};/)[0]
    .replace(/^APL\.countText = /, "").replace(/;$/, "");
function countIn(lang) {
    var APL = { lang: lang, digits: function (s) { return s; } };
    var fn = new Function("APL", "return " + body + ";")(APL);
    return fn(286, "آية", "verses", "آيات", "آية");
}
var enCount = countIn("en");
ok(enCount.indexOf("\u200F") < 0, "EN countText still carries an RTL mark: " + JSON.stringify(enCount));
ok(enCount === "286 verses", "EN countText: " + JSON.stringify(enCount));
var arCount = countIn("ar");
ok(arCount.indexOf("\u200F") === 0, "AR countText lost its RTL mark: " + JSON.stringify(arCount));
ok(arCount === "\u200F286 آية", "AR countText: " + JSON.stringify(arCount));
/* the header that went wrong: number and page must stay in one direction */
ok((enCount + " · Page 4 of 604").indexOf("\u200F") < 0, "EN mushaf header still RTL");

/* ---- 2. the prayer day row ---- */
var pp = src("prayer-page.js");
ok(pp.indexOf('foot.dir = "rtl"') < 0, "the prayer day row is still pinned to rtl");
ok(/foot\.dir = arRow \? "rtl" : "ltr"/.test(pp), "the prayer day row does not follow the language");
ok(/pp2-arrow", arRow \? "\\u203a" : "\\u2039"/.test(pp), "the «yesterday» arrow does not turn with the row");
ok(/pp2-arrow", arRow \? "\\u2039" : "\\u203a"/.test(pp), "the «tomorrow» arrow does not turn with the row");

/* ---- 3. the «go deeper» chevron ---- */
ok(pp.indexOf('pp2-link__arrow" dir="ltr">\\u2039') < 0, "the go-deeper chevron is still hardcoded to Arabic");
ok(/var deeper = APL\.lang === "ar" \? "\\u2039" : "\\u203a"/.test(pp), "the go-deeper chevron does not follow the language");

/* ---- 4. the surah-name list is exported, and home uses it ---- */
var q = src("quran.js");
ok(/surahName: function/.test(q), "quran.js does not export its surah-name list");
/* 2 Jan 2027: js/quran.js left the bundle, so the 114 English names live in js/surah-names.js (in the bundle) and
   the reader reads them from there. The invariant is unchanged: one list, exported, and the verse reference uses it
   before the reader has ever been opened. */
var sn = src("surah-names.js");
ok(/var SN_EN = \[/.test(sn), "js/surah-names.js lost the English surah-name list");
ok(/APL\.SN_EN = SN_EN/.test(sn), "js/surah-names.js does not export the list");
ok(/APL\.SN_EN && APL\.SN_EN\.length === 114/.test(q), "quran.js does not read the bundle's list");
var da = src("daily-ayah.js");
ok(/APL\.surahNameEn\(|APL\.quran\.surahName\(v\.s\)/.test(da), "home's verse reference does not use the exported surah names");
/* 14 Dec 2026 (owner, on the French Home shot): French keeps the Arabic reference no more - «سورة القصص: 24»
   was the last Arabic line on a French screen. The gate is «not Arabic» now, and French takes «Sourate» with
   French spacing before the colon while every other language takes «Surah». */
ok(/APL\.lang !== "ar" && APL\.surahNameEn/.test(da), "home's verse reference is not gated on a non-Arabic language");
ok(da.indexOf('(APL.lang === "fr" ? "Sourate " : "Surah ")') >= 0, "the French verse reference does not say «Sourate»");
ok(da.indexOf('(APL.lang === "fr" ? " : " : ": ")') >= 0, "the French verse reference does not use French spacing before the colon");
ok(da.indexOf('APL.lang !== "fr"') < 0, "the verse reference still excludes French");
/* the English list must cover all 114 surahs, or a reference would fall back to Arabic mid-sentence */
var names = sn.match(/var SN_EN = \[([\s\S]*?)\];/)[1].split('", "').length;
ok(/typeof x === "number"/.test(q), "surahName does not take a surah number, so home gets an Arabic name before the mushaf data loads");
var list = sn.match(/var SN_EN = \[([\s\S]*?)\];/)[1].replace(/^"|"$/g, "").split('", "');
ok(list[16] === "Al-Isra", "surah 17 is " + list[16] + ", not Al-Isra");
ok(list[1] === "Al-Baqarah", "surah 2 is " + list[1] + ", not Al-Baqarah");
ok(names === 114, "English surah-name list has " + names + " names, not 114");


/* ---- 5. the three translated screens whose shell was pinned to rtl ---- */
[["bank.js", /root\.setAttribute\("dir", ar\(\) \? "rtl" : "ltr"\)/],
 ["chess.js", /box\.setAttribute\("dir", ar\(\) \? "rtl" : "ltr"\)/],
 ["personal.js", /root\.setAttribute\("dir", APL\.lang === "ar" \? "rtl" : "ltr"\)/]].forEach(function (p) {
    var s = src(p[0]);
    ok(p[1].test(s), p[0] + ": the screen shell still ignores the interface language");
    ok(!/setAttribute\("dir", "rtl"\)/.test(s), p[0] + ": a shell is still pinned to rtl");
});
ok(/inp\.dir = APL\.lang === "ar" \? "rtl" : "ltr"/.test(src("personal.js")), "the occasion name field is still pinned to rtl");

/* the mushaf line itself: the page is rtl, so the note must take the interface direction explicitly */
var css = fs.readFileSync(__dirname + "/../app/css/custom.css", "utf8");
ok(/html\[dir="ltr"\] \.mq__surah-note \{ direction: ltr; \}/.test(css), "the mushaf count line has no left-to-right rule");

console.log("PASS: English is left-to-right all the way through: counts, day row, chevrons, verse reference, translated screens");
