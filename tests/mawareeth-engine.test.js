/* 17 Dec 2026 (review 18.11 / 20.7 / 20.8): the inheritance engine had no tests at all, which is how the mother's
   share stayed wrong in the Umariyyatan for so long. The table below is the reference set from the review: the
   eighteen cases that must NOT move (checked against the engine as it was before this change) and the six that the
   fix is supposed to move, with the old answer kept beside each one so a future reader sees what was wrong. */
var assert = require("assert");
var M = require("../app/js/mawareeth-engine.js");

function calc(inp, male) { return M.calc(inp, male === true, "eg"); }
function rowsOf(res) {
    var out = [];
    res.rows.forEach(function (x) { if (!x.blocked) out.push(x.key + "=" + x.share.n + "/" + x.share.d); });
    return out.join(",");
}

/* kind, input, deceasedMale, expected rows, expected cases, what it used to be */
var TABLE = [
    ["changed", {"husband": 1, "mother": 1, "father": 1, "bro_f": 1}, false, "husband=1/2,father=1/3,mother=1/6", "umariyya"   /* was: husband=1/2,father=1/6,mother=1/3 */],
    ["changed", {"husband": 1, "mother": 1, "father": 1, "sis_f": 1}, false, "husband=1/2,father=1/3,mother=1/6", "umariyya"   /* was: husband=1/2,father=1/6,mother=1/3 */],
    ["changed", {"husband": 1, "mother": 1, "father": 1, "bro_m": 1}, false, "husband=1/2,father=1/3,mother=1/6", "umariyya"   /* was: husband=1/2,father=1/6,mother=1/3 */],
    ["changed", {"wife": 1, "mother": 1, "father": 1, "bro_f": 1}, true, "wife=1/4,father=1/2,mother=1/4", "umariyya"   /* was: wife=1/4,father=5/12,mother=1/3 */],
    ["changed", {"husband": 1, "mother": 1, "grandfather": 1, "sis_f": 1, "bro_m": 1}, false, "husband=3/8,mother=1/8,grandfather=1/8,sis_f=3/8", "awl"   /* was: husband=1/3,mother=2/9,grandfather=8/27,sis_f=4/27 */],
    ["changed", {"husband": 1, "mother": 1, "grandfather": 1, "sis_f": 1, "bro_m": 2}, false, "husband=3/8,mother=1/8,grandfather=1/8,sis_f=3/8", "awl"   /* was: husband=1/3,mother=2/9,grandfather=8/27,sis_f=4/27 */],
    ["ref", {"husband": 1, "mother": 1, "father": 1}, false, "husband=1/2,father=1/3,mother=1/6", "umariyya"],
    ["ref", {"wife": 1, "mother": 1, "father": 1}, true, "wife=1/4,father=1/2,mother=1/4", "umariyya"],
    ["ref", {"husband": 1, "mother": 1, "father": 1, "bro_f": 2}, false, "husband=1/2,father=1/3,mother=1/6", ""],
    ["ref", {"wife": 1, "mother": 1, "father": 1, "bro_f": 2}, true, "wife=1/4,father=7/12,mother=1/6", ""],
    ["ref", {"husband": 1, "mother": 1, "father": 1, "son": 1}, false, "husband=1/4,father=1/6,mother=1/6,son=5/12", ""],
    ["ref", {"husband": 1, "mother": 1, "bro_f": 1}, false, "husband=1/2,mother=1/3,bro_f=1/6", ""],
    ["ref", {"wife": 1, "mother": 1, "bro_f": 1}, true, "wife=1/4,mother=1/3,bro_f=5/12", ""],
    ["ref", {"mother": 1, "father": 1}, false, "father=2/3,mother=1/3", ""],
    ["ref", {"wife": 1, "son": 1, "daughter": 1}, true, "wife=1/8,son=7/12,daughter=7/24", ""],
    ["ref", {"husband": 1, "daughter": 1}, false, "husband=1/4,daughter=3/4", "radd"],
    ["ref", {"wife": 1, "son": 1, "mother": 1}, true, "wife=1/8,mother=1/6,son=17/24", ""],
    ["ref", {"son": 1}, false, "son=1/1", ""],
    ["ref", {"daughter": 2}, false, "daughter=1/1", "radd"],
    ["ref", {"husband": 1, "mother": 1, "grandfather": 1}, false, "husband=1/2,mother=1/3,grandfather=1/6", ""],
    ["ref", {"wife": 1, "grandfather": 1, "sis_f": 1, "mother": 1}, true, "wife=1/5,mother=4/15,grandfather=2/15,sis_f=2/5", "awl"],
    ["ref", {"husband": 1, "mother": 1, "father": 1, "bro_f": 1, "son": 1}, false, "husband=1/4,father=1/6,mother=1/6,son=5/12", ""],
    ["ref", {"mother": 1, "father": 1, "sis_f": 1}, false, "father=2/3,mother=1/3", ""],
    ["ref", {"husband": 1, "mother": 1, "grandfather": 1, "sis_f": 1}, false, "husband=1/3,mother=2/9,grandfather=8/27,sis_f=4/27", "akdariyya"],
];

TABLE.forEach(function (c) {
    var res = calc(c[1], c[2]);
    assert.strictEqual(res.ok, true, "case " + JSON.stringify(c[1]) + " must calculate: " + res.error);
    assert.strictEqual(rowsOf(res), c[3], "shares for " + JSON.stringify(c[1]) + (c[0] === "changed" ? " (this is one the fix moves)" : " (reference case: must not move)"));
    assert.strictEqual((res.cases || []).join(","), c[4], "cases for " + JSON.stringify(c[1]));
});

/* a blocked sibling inherits nothing, so it cannot move the mother - the whole point of the fix */
[{ husband: 1, mother: 1, father: 1, bro_f: 1 }, { husband: 1, mother: 1, father: 1, sis_f: 1 }, { husband: 1, mother: 1, father: 1, bro_m: 1 }].forEach(function (o) {
    var r = calc(o, false);
    assert.ok(r.cases.indexOf("umariyya") >= 0, "still the Umariyyatan with a blocked sibling: " + JSON.stringify(o));
    assert.strictEqual(r.rows.filter(function (x) { return x.key === "mother"; })[0].share.n + "/" + r.rows.filter(function (x) { return x.key === "mother"; })[0].share.d, "1/6", "mother on a sixth: " + JSON.stringify(o));
});

/* ---- counts: Arabic-Indic digits, a separator, and a count that is not a count ---- */
assert.strictEqual(calc({ daughter: "\u0661\u0661" }, false).ok, true, "Arabic-Indic count is read");
assert.strictEqual(calc({ daughter: "1,1" }, false).ok, false, "«1,1» is not eleven heirs");
assert.strictEqual(calc({ son: "abc", wife: 1 }, false).error, "invalid_count", "an unreadable count stops the result");
assert.strictEqual(calc({ son: 1.9 }, false).ok, false, "a fractional count is an error, not a silent floor");
assert.strictEqual(calc({ son: -1 }, false).ok, false, "a negative count is an error");
assert.strictEqual(calc({ wife: 1 }, "false").error, "female_with_wife", "the sex flag is compared as a boolean, not truthiness");
assert.strictEqual(calc({ wife: 1 }, true).ok, true, "a wife with a male deceased is fine");

/* ---- estate settlement: Arabic digits, a separator, a negative will, a third decimal ---- */
var e1 = M.netEstate("\u0661\u0660\u0660\u0660\u0660\u0660", 0, 0, 0);
assert.strictEqual(e1.total, 10000000, "an Arabic-Indic estate is read, not zeroed");
assert.strictEqual(e1.invalid, false, "and is not flagged");
var e2 = M.netEstate(100000, 0, "20,000", 0);
assert.strictEqual(e2.debts, 2000000, "a debt typed 20,000 is a debt");
assert.strictEqual(e2.net, 8000000, "and comes off the estate");
var e3 = M.netEstate(1000, 0, 0, -100);
assert.strictEqual(e3.will, 0, "a negative will is zero, not a gift");
assert.strictEqual(e3.net, 100000, "and does not add to the estate");
assert.strictEqual(e3.willNegative, true, "the negative will is reported");
assert.strictEqual(M.netEstate("abc", 0, 0, 0).invalid, true, "an unreadable estate is flagged");
assert.strictEqual(M.netEstate(1.005, 0, 0, 0).total, 101, "1.005 is 101 cents, not 100");
assert.strictEqual(M.netEstate(100, 0, 0, 50, false).will, 3333, "the will is capped at a third");

/* ---- the estate's cents are handed out once ---- */
[[3, 3], [6, 6], [7, 7]].forEach(function (c) {
    var shares = [], i, sum = 0;
    for (i = 0; i < c[0]; i++) shares.push({ key: "k" + i, f: { n: 1, d: c[1] } });
    var map = M.centsMap(10000, shares);
    for (i = 0; i < c[0]; i++) sum += map["k" + i];
    assert.strictEqual(sum, 10000, c[0] + " shares of 1/" + c[1] + " must add up to the estate");
});
var mixed = M.centsMap(100000, [{ key: "a", f: { n: 1, d: 2 } }, { key: "b", f: { n: 1, d: 3 } }, { key: "c", f: { n: 1, d: 6 } }]);
assert.strictEqual(mixed.a + mixed.b + mixed.c, 100000, "a half, a third and a sixth add up to the estate");

/* ---- a bequest line that is neither a son's nor a daughter's ---- */
assert.strictEqual(M.calcBequest({ son: 1 }, false, "eg", [{ kind: "cousin", boys: 1 }]).ok, false, "an unknown bequest line is refused");
assert.strictEqual(M.calcBequest({ son: 1 }, false, "eg", [{ kind: "daughter", girls: 1.5 }]).ok, false, "a fractional bequest count is refused");

console.log("mawareeth-engine: ok (" + TABLE.length + " cases: 18 reference + 6 moved, input handling, cents)");
