/* The owner's Arabic number rule on the countdown units, run against the real unitLabel in i18n.js:
   1 singular, 2 dual, 3-10 plural, 11 and up the singular again. The bug it guards is «6 ساعة». */
var fs = require('fs');
var src = fs.readFileSync(__dirname + '/../app/js/i18n.js', 'utf8');
var a = src.indexOf('APL.unitLabel = function');
var b = src.indexOf('APL.countBlocks = function');
if (a < 0 || b < 0) throw Error('unitLabel not found in i18n.js');
var body = src.slice(a, b);
var AR = { hour: 'ساعة', hours: 'ساعات', minute: 'دقيقة', minutes: 'دقائق', second: 'ثانية', seconds: 'ثوانٍ' };
var FR = { hour: 'heure', hours: 'heures', minute: 'minute', minutes: 'minutes', second: 'seconde', seconds: 'secondes' };
function plural(n, one, two, few, many) {
    var v = Math.abs(parseInt(n, 10) || 0);
    if (v === 1) return one;
    if (v === 2) return two || one;
    if (v >= 3 && v <= 10) return few || one;
    return many || one;
}
function mk(lang, T) {
    var APL = { lang: lang, t: function (k) { return T[k] || k; }, cityClock: { plural: plural } };
    new Function('APL', body + '; APL.__u = APL.unitLabel;')(APL);
    return APL.__u;
}
var ar = mk('ar', AR), fr = mk('fr', FR), en = mk('en', {});
function chk(fn, n, key, text, digit) {
    var r = fn(n, key);
    if (r.text !== text) throw Error(key + ' ' + n + ': expected «' + text + '», got «' + r.text + '»');
    if (r.digit !== digit) throw Error(key + ' ' + n + ': digit should be ' + digit);
}
chk(ar, 1, 'h', 'ساعة', false);
chk(ar, 2, 'h', 'ساعتان', false);
chk(ar, 3, 'h', 'ساعات', true);
chk(ar, 6, 'h', 'ساعات', true);
chk(ar, 10, 'h', 'ساعات', true);
chk(ar, 11, 'h', 'ساعة', true);
chk(ar, 45, 'm', 'دقيقة', true);
chk(ar, 6, 'm', 'دقائق', true);
chk(ar, 2, 'm', 'دقيقتان', false);
chk(ar, 32, 's', 'ثانية', true);
chk(ar, 5, 's', 'ثوانٍ', true);
chk(ar, 2, 's', 'ثانيتان', false);
chk(ar, 0, 's', 'ثانية', true);
/* the full matrix the owner asked for: three bands on three units in three languages */
var AR_EXPECT = {
    h: { 1: 'ساعة', 2: 'ساعتان', 3: 'ساعات', 10: 'ساعات', 11: 'ساعة', 99: 'ساعة' },
    m: { 1: 'دقيقة', 2: 'دقيقتان', 3: 'دقائق', 10: 'دقائق', 11: 'دقيقة', 99: 'دقيقة' },
    s: { 1: 'ثانية', 2: 'ثانيتان', 3: 'ثوانٍ', 10: 'ثوانٍ', 11: 'ثانية', 99: 'ثانية' }
};
Object.keys(AR_EXPECT).forEach(function (k) {
    Object.keys(AR_EXPECT[k]).forEach(function (n) {
        var num = Number(n);
        chk(ar, num, k, AR_EXPECT[k][n], num !== 1 && num !== 2);
    });
});
var FR_EXPECT = { h: ['heure', 'heures'], m: ['minute', 'minutes'], s: ['seconde', 'secondes'] };
var EN_EXPECT = { h: ['hour', 'hours'], m: ['minute', 'minutes'], s: ['second', 'seconds'] };
[['fr', fr, FR_EXPECT], ['en', en, EN_EXPECT]].forEach(function (row) {
    Object.keys(row[2]).forEach(function (k) {
        [1, 2, 3, 10, 11, 99].forEach(function (n) {
            chk(row[1], n, k, n === 1 ? row[2][k][0] : row[2][k][1], true);
        });
    });
});
chk(fr, 1, 'm', 'minute', true);
chk(fr, 26, 's', 'secondes', true);
chk(fr, 2, 'h', 'heures', true);
chk(en, 1, 'h', 'hour', true);
chk(en, 6, 'h', 'hours', true);
/* the two blocks the owner saw in one shot: «6 ساعة · 45 دقيقة · 32 ثانية» must read «6 ساعات» */
var line = [ar(6, 'h'), ar(45, 'm'), ar(32, 's')].map(function (r) { return r.text; }).join(' · ');
if (line !== 'ساعات · دقيقة · ثانية') throw Error('countdown line reads ' + line);
console.log('PASS: Arabic one/dual/plural/tamyiz and the French and English plural on all three units (1, 2, 3, 10, 11, 99)');
