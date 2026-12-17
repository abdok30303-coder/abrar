/* 17 Dec 2026 (review 18.10 / 20.1-20.5): the zakat engine had no tests either. These pin the nisab boundary, the
   gold and silver weight, the half-qirsh rounding, the unknown crop kind, and the inputs it used to read as zero. */
var assert = require("assert");
var Z = require("../app/js/zakat-engine.js");

/* 20.1: a sum exactly on the nisab is due. 85 * 1000.09 is 85007.65000000001 in floating point. */
var m = Z.money(85007.65, 0, 1000.09);
assert.strictEqual(m.due, true, "a sum exactly on the nisab is due");
assert.strictEqual(m.zakat, 2125.19, "and its zakat is 2.5%");
assert.strictEqual(Z.money(85007.6, 0, 1000.09).due, false, "a hair under the nisab is not due");
assert.strictEqual(Z.money(85007.65, 0, null).due, null, "without a gold price the nisab cannot be judged");
assert.strictEqual(Z.money("١٠٠٠٠٠", 0, 1000.09).net, 100000, "Arabic-Indic digits are read");
assert.strictEqual(Z.money("abc", 0, 1000.09).due, null, "an unreadable amount leaves the answer open");
assert.strictEqual(Z.money("abc", 0, 1000.09).invalid, true, "and says the input was invalid");

/* 20.2 / 20.3: the exact weight decides, the rounded one is only printed. */
var g = Z.gold({ 22: 100 }, 5000);
assert.strictEqual(g.value, 458333.33, "the value comes from the exact pure weight, not the rounded grams");
assert.strictEqual(g.zakatValue, 11458.33, "and so does the zakat");
assert.strictEqual(Z.gold({ 18: 113.333 }, 0).due, false, "84.99975 g pure is under 85 g, whatever it rounds to");
assert.strictEqual(Z.gold({ 24: 85 }, 0).due, true, "exactly 85 g pure is due");
assert.strictEqual(Z.silver(594.9996, 0).due, false, "594.9996 g of silver is under 595");
assert.strictEqual(Z.silver(595, 0).due, true, "exactly 595 g of silver is due");

/* 20.4: a half qirsh is not lost to the floating point. */
assert.strictEqual(Z.money(1.4, 0, null).zakatIfDue, 0.04, "1.4 * 2.5% is 0.04, not 0.03");
assert.strictEqual(Z.gold({ 24: 85 }, 1000).zakatValue, 2125, "and the same rule in gold");

/* 20.5: an unknown crop kind is an input error, not the rain-fed rate. */
var c = Z.crops(1000, 10, "irrigated");
assert.strictEqual(c.invalid, true, "an unknown crop kind is refused");
assert.strictEqual(c.due, null, "and the answer is left open");
assert.strictEqual(Z.crops(1000, 10, "irr").zakatKg, 50, "the irrigated rate is 5%");
assert.strictEqual(Z.crops(1000, 10, "rain").zakatKg, 100, "the rain-fed rate is 10%");

/* 18.10/1: an unpriced asset must not void an answer that is already yes. */
var t1 = Z.total({ cash: 1000000, w: { 24: 100 } }, 0, 1000, null);
assert.strictEqual(t1.due, true, "priced assets over the nisab are due even with a missing silver price");
var t2 = Z.total({ cash: 100, silverG: 1 }, 0, 1000, null);
assert.strictEqual(t2.due, null, "below the nisab with an unpriced asset the answer stays open");
assert.deepStrictEqual(t2.missing.indexOf("silver") >= 0, true, "and the missing price is reported");

/* 18.10/3: the nisab figures come from numbers, not from whatever coerces. */
assert.strictEqual(Z.setNisab({ goldGrams: true }).goldGrams, 85, "true is not 1 gram");
assert.strictEqual(Z.setNisab({ goldGrams: "80" }).goldGrams, 85, "a string is not a number here");
assert.strictEqual(Z.setNisab({ goldGrams: 80 }).goldGrams, 80, "a real number in range is taken");

console.log("zakat-engine: ok (nisab, weight, rounding, crops, missing prices)");
