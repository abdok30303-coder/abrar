/* zakat-engine.js - zakat arithmetic for the Zakat Calculator (lazy-loaded). Pure functions, no DOM.
   Written from the common published rules (nisab 85 g of pure gold / 595 g of silver, 2.5%, one lunar year).
   Guidance only: scholars differ on details (see the notes returned with each result). Prices are typed by the user
   (the launcher is offline), so a result without a price says that the nisab could not be checked. */
(function (root, factory) {
    if (typeof module === "object" && module.exports) module.exports = factory();
    else { root.APL = root.APL || {}; root.APL.zakatEngine = factory(); }
})(typeof window !== "undefined" ? window : this, function () {
    "use strict";
    var RATE = 0.025, GOLD_NISAB_G = 85, SILVER_NISAB_G = 595, FITR_KG = 2.04;   /* v8.9.99: the gold nisab is 85 g of PURE (24k) gold, a fixed decision; the 85 g of 21k basis (74.375 g pure) is gone */
    /* v8.9.108 (audit): one number reader. A string may carry thousands separators or spaces and Arabic-Indic / Persian digits and
       decimal mark ("1,000,000", "١٠٠٠٠٠٠", "١٢٫٥"); it is turned into a plain number first. Anything else is NaN (not a number). */
    /* 14 Dec 2026 (infinall): every comma and space was stripped before the check, so a typo like «1,2,3»
       read as 123 and «1,00» as 100 - a wrong amount judged with full confidence. A thousands separator is
       accepted only in its proper shape (groups of three after the first group); anything else is not a
       number. */
    function norm(x) {
        if (typeof x === "number") return x;
        if (x === null || x === undefined) return NaN;
        var s = String(x).trim().replace(/[\u0660-\u0669]/g, function (c) { return String(c.charCodeAt(0) - 0x660); })
            .replace(/[\u06F0-\u06F9]/g, function (c) { return String(c.charCodeAt(0) - 0x6F0); })
            .replace(/\u066B/g, ".");
        var grouped = /^\d{1,3}(?:[,\u066C\u00A0' ]\d{3})+(?:\.\d+)?$/;
        var plain = /^(?:\d+(?:\.\d*)?|\.\d+)$/;
        if (grouped.test(s)) return Number(s.replace(/[,\u066C\u00A0' ]/g, ""));
        return plain.test(s) ? Number(s) : NaN;
    }
    /* 14 Dec 2026 (infinall): a negative amount was quietly turned into zero - a debt typed with a minus sign
       was ignored and a negative sum read as nothing owed. It is an input error and says so. */
    function bad(x) { return !(x === null || x === undefined || x === "") && (!isFinite(norm(x)) || norm(x) < 0); }
    function num(x) { x = norm(x); return isFinite(x) && x > 0 ? x : 0; }
    /* 20.4: 1.4 * 0.025 is 0.034999999999999996, so a half-qirsh was cut to 0.03 instead of 0.04 in 13107 of 500000
       cases. The floating point is settled at 15 digits before the rounding, not after. */
    function r2(x) { return Math.round(Number((x * 100).toPrecision(15))) / 100; }
    /* 20.1: 85 * 1000.09 is 85007.65000000001, so a sum exactly on the nisab read as «below» it (12.8% of prices).
       The comparison allows a millionth of a currency unit, which is far below a cent and far above the drift. */
    var EPS = 1e-6;
    function r3(x) { return Math.round(x * 1000) / 1000; }

    /* cash, savings and trade goods, minus debts due now. goldPrice = price of 1 g of 24k gold (optional). */
    function money(cash, debts, goldPrice, hawlPassed) {
        var net = Math.max(0, num(cash) - num(debts)), gp = num(goldPrice);
        /* 14 Dec 2026 (infinall): the nisab was rounded to two decimals BEFORE the comparison, so a nisab of
           10.49376 was judged as 10.49 and a net of 10.492 came out «due» - zakat on a sum below the nisab.
           The comparison uses the exact nisab; the rounded one is what the screen shows. */
        var nisabExact = gp ? GOLD_NISAB_G * gp : null, nisab = nisabExact === null ? null : r2(nisabExact);
        var inv = bad(cash) || bad(debts) || bad(goldPrice);
        var due = nisabExact === null ? null : net >= nisabExact - EPS;
        /* 18 Dec 2026 (worklist 1): the engine decided «due» on the nisab alone and left the hawl to the screen. The
           caller can say the year has not passed, and the answer is then a plain no rather than a guess. */
        if (hawlPassed === false && due === true) due = false;
        /* 18 Dec 2026 (hawl «not sure»): an unanswered hawl is an unknown answer, not a yes and not a no. */
        if (hawlPassed === null) due = null;
        /* 20.5: `invalid` was reported but `due` and `zakat` were still printed as final answers. A number the engine
           could not read makes the result unknown, not zero. */
        if (inv) due = null;
        return { invalid: inv, net: r2(net), nisab: nisab, due: due, zakat: due === true ? r2(net * RATE) : (due === null ? null : 0), zakatIfDue: r2(net * RATE) };
    }
    /* weights in grams by karat {24,22,21,18}; price = price of 1 g of 24k gold (optional) */
    function gold(w, price, nisabG) {
        var pure = 0, k, neg = false;
        w = w || {};
        /* 18 Dec 2026 (review round 2, item 11): num() turns a negative weight into 0, so a bad input was counted as no
           gold at all with nothing said. A weight that is negative or not a number is reported as invalid. */
        for (k in { 24: 1, 22: 1, 21: 1, 18: 1 }) {
            if (w[k] !== undefined && w[k] !== "" && w[k] !== null) {
                var vk = norm(w[k]);
                if (!isFinite(vk) || vk < 0) neg = true;
            }
            pure += num(w[k]) * (+k) / 24;
        }
        /* 17 Dec 2026 (review 20.2 + 20.3): the weight was rounded to three decimals BEFORE the value and the nisab
           were judged, so 18k 113.333 g (84.99975 g pure) came out «due» and the value was taken from the rounded
           grams. The exact weight decides; the rounded one is only what the screen prints, and it prints downwards so
           a weight under the nisab never reads as 85. */
        var exact = pure, p = num(price), value = p ? exact * p : null, ng = num(nisabG) || GOLD_NISAB_G, due = exact >= ng - EPS;
        return { pureGrams: Math.floor(exact * 1000) / 1000, pureExact: exact, invalid: neg, nisabGrams: ng, due: due, zakatGrams: due ? r3(exact * RATE) : 0, zakatValue: (due && p) ? r2(exact * RATE * p) : null, value: value === null ? null : r2(value) };
    }
    function silver(grams, price) {
        /* 20.3: same as gold - 594.9996 g was rounded to 595 and judged due. The exact weight decides, the display rounds down. */
        var neg = false;
        if (grams !== undefined && grams !== "" && grams !== null) { var vg = norm(grams); if (!isFinite(vg) || vg < 0) neg = true; }
        var g = num(grams), p = num(price), due = g >= SILVER_NISAB_G - EPS;
        return { grams: Math.floor(g * 1000) / 1000, gramsExact: g, invalid: neg, nisabGrams: SILVER_NISAB_G, due: due, zakatGrams: due ? r3(g * RATE) : 0, zakatValue: (due && p) ? r2(g * RATE * p) : null, value: p ? r2(g * p) : null };
    }
    /* trade shares: market value now (like trade goods, nisab = 85 g gold).
       investment shares (held for yearly profit): 2.5% of the net profit received in the year (the view most used for these). */
    function stocks(tradeValue, yearlyProfit, goldPrice) {
        var tv = num(tradeValue), gp = num(goldPrice);
        /* 14 Dec 2026 (infinall): same rounding-before-comparison as money() - judged on the exact nisab. */
        var nisabExact = gp ? GOLD_NISAB_G * gp : null, nisab = nisabExact === null ? null : r2(nisabExact);
        var tradeDue = nisabExact === null ? null : tv >= nisabExact - EPS;
        var profit = num(yearlyProfit);
        return { trade: { value: r2(tv), nisab: nisab, due: tradeDue, zakat: tradeDue === true ? r2(tv * RATE) : (tradeDue === null ? null : 0) }, invest: { profit: r2(profit), zakat: r2(profit * RATE) },
            total: tradeDue === null && tv > 0 ? null : r2((tradeDue === false ? 0 : tv * RATE) + profit * RATE), totalCertain: tradeDue !== null || tv === 0 };
    }
    /* zakat al-fitr: one amount per person you support, paid before the Eid prayer */
    function fitr(persons, perPerson) {
        var n = Math.floor(num(persons)), a = num(perPerson);
        return { persons: n, kg: r2(n * FITR_KG), perPersonKg: FITR_KG, total: a ? r2(n * a) : null };
    }
    /* everything together: a = {cash, w:{24,22,21,18}, silverG, shares, crypto, property, business, owed, pension}, debts due within the year.
       Gold decides the nisab (85 g of 24k at the typed/online price). Gold and silver need their price to be valued; without one they are left out and reported. */
    function total(a, debts, goldPrice, silverPrice, basis, hawlPassed, currency) {
        a = a || {};
        var gp = num(goldPrice), sp = num(silverPrice), gl = gold(a.w, gp), sv = silver(a.silverG, sp), miss = [];
        /* 18 Dec 2026 (item 10): the estate was valued from pureGrams/grams - the DISPLAY figures, floored to three
           decimals - so a weight was worth slightly less than it is. The exact weights value it. */
        var goldV = gp ? (gl.pureExact !== undefined ? gl.pureExact : gl.pureGrams) * gp : 0, silverV = sp ? (sv.gramsExact !== undefined ? sv.gramsExact : sv.grams) * sp : 0;
        if (!gp && gl.pureGrams > 0) miss.push("gold");
        if (!sp && sv.grams > 0) miss.push("silver");
        var assets = num(a.cash) + goldV + silverV + num(a.shares) + num(a.crypto) + num(a.property) + num(a.business) + num(a.owed) + num(a.pension);
        var liab = num(debts), net = Math.max(0, assets - liab);
        /* 14 Dec 2026 (infinall): the sum was judged against a nisab already rounded to two decimals. Exact
           for the comparison, rounded for the line the screen prints. */
        var nisabExact = gp ? GOLD_NISAB_G * gp : null;
        if (basis === "silver") nisabExact = sp ? SILVER_NISAB_G * sp : null;
        var nisab = nisabExact === null ? null : r2(nisabExact);
        var due = nisabExact === null ? null : net >= nisabExact - EPS;
        /* 18 Dec 2026 (worklist 1): the engine decided «due» on the nisab alone and left the hawl to the screen. The
           caller can say the year has not passed, and the answer is then a plain no rather than a guess. */
        if (hawlPassed === false && due === true) due = false;
        /* 18 Dec 2026 (hawl «not sure»): an unanswered hawl is an unknown answer, not a yes and not a no. */
        if (hawlPassed === null) due = null;
        /* 18.10/1: an unpriced asset voided a definite answer. If the priced assets already reach the nisab the answer
           is yes whatever the missing price is; only a sum below it stays «cannot tell». */
        if (miss.length && due !== true) due = null;
        var invT = bad(a.cash) || bad(debts) || bad(goldPrice) || bad(silverPrice) || !!gl.invalid || !!sv.invalid || bad(a.shares) || bad(a.crypto) || bad(a.property) || bad(a.business) || bad(a.owed) || bad(a.pension);
        if (invT) due = null;
        return { basis: basis === "silver" ? "silver" : "gold", assets: r2(assets), goldValue: r2(goldV), silverValue: r2(silverV), liabilities: r2(liab), net: r2(net), nisab: nisab, silverNisab: sp ? r2(SILVER_NISAB_G * sp) : null, goldNisab: gp ? r2(GOLD_NISAB_G * gp) : null,
            due: due, zakat: due === true ? r2(net * RATE) : (due === null ? null : 0), zakatIfDue: r2(net * RATE), missing: miss, invalid: invT,
            /* 18 Dec 2026 (worklist 26): the figures are in one currency and it travels with them, so a caller cannot
               add a price in one currency to assets in another without knowing. */
            currency: (typeof currency === "string" && currency) ? currency : null, hawlBlocked: hawlPassed === false || hawlPassed === null };
    }
    /* crops and fruit: nisab 5 awsuq, about 612 kg of good wheat per Egypt's Dar al-Ifta (other bodies say about 653 g).
       Rain-fed 10%, irrigated at cost 5%, mixed 7.5%. Due at harvest; no hawl. */
    var CROP_NISAB_KG = 612, CROP_RATES = { rain: 0.10, irr: 0.05, mixed: 0.075 };
    function crops(kg, price, kind) {
        /* 20.5: an unknown kind fell back to the rain-fed rate, so «irrigated» typed in English took 10% instead of 5%.
           An unrecognised kind is an input error now. */
        var g = num(kg), p = num(price), known = (kind === "rain" || kind === "irr" || kind === "mixed"), rate = known ? CROP_RATES[kind] : null, due = known ? (g >= CROP_NISAB_KG) : null;
        return { kg: r3(g), nisabKg: CROP_NISAB_KG, rate: rate, due: due, invalid: !known, zakatKg: due ? r3(g * rate) : (known ? 0 : null), zakatValue: (due && p) ? r2(g * rate * p) : null, value: p ? r2(g * p) : null };
    }
    /* rikaz (pre-Islamic buried treasure): the khums, 20%, no nisab and no hawl, due when dug out. */
    var RIKAZ_RATE = 0.20;
    function rikaz(amount) { var a = num(amount); return { value: r2(a), rate: RIKAZ_RATE, zakat: r2(a * RIKAZ_RATE) }; }
    /* grazing livestock tables (the commonly published ones). Counts below the nisab owe nothing. */
    function camelsDue(n) {
        n = Math.floor(num(n));
        if (n < 5) return null;
        if (n <= 24) return { sheep: Math.floor(n / 5) };
        if (n <= 35) return { bintMakhad: 1 };
        if (n <= 45) return { bintLabun: 1 };
        if (n <= 60) return { hiqqah: 1 };
        if (n <= 75) return { jadhaah: 1 };
        if (n <= 90) return { bintLabun: 2 };
        if (n <= 120) return { hiqqah: 2 };
        var m = n - n % 10, q = m / 10, a = Math.floor(m / 50);   /* over 120: one hiqqah per fifty and one bint labun per forty, leftovers under ten are excused; closed form so huge counts stay instant */
        while ((a % 4) !== (q % 4)) a--;   /* 5a = q (mod 4), at most 3 steps */
        var b = (m - 50 * a) / 40;
        var out = {}; if (a > 0) out.hiqqah = a; if (b > 0) out.bintLabun = b; return out;
    }
    function cattleDue(n) {
        n = Math.floor(num(n));
        if (n < 30) return null;
        /* one musinnah per forty and one tabi' per thirty; a leftover under thirty is excused (waqas), so pick the decomposition with the smallest leftover and prefer musinnah on ties (e.g. 120 allows 3 musinnah or 4 tabi'). Closed form, instant for any count. */
        var r0 = n % 10, a = 0, b = 0, found = false;
        for (var i = 0; i < 3 && !found; i++) {
            var r = r0 + 10 * i; if (r >= 30) break;
            var q = (n - r) / 10;   /* need q = 4a + 3b */
            var aMax = Math.floor(q / 4);
            while (aMax >= 0 && (aMax % 3) !== (q % 3)) aMax--;   /* 4a = q (mod 3) */
            if (aMax >= 0) { a = aMax; b = (q - 4 * a) / 3; found = true; }
        }
        if (!found) return null;
        var out = {}; if (a > 0) out.musinnah = a; if (b > 0) out.tabi = b; return out;
    }
    function sheepDue(n) {
        n = Math.floor(num(n));
        if (n < 40) return 0;
        if (n <= 120) return 1;
        if (n <= 200) return 2;
        if (n < 300) return 3;                   /* 201-299: three sheep */
        return Math.floor(n / 100);              /* v8.9.99: one more sheep for each FULL hundred above 300, so 301-399 = 3, 400-499 = 4, 500-599 = 5 (the old 3 + ceil((n-300)/100) made 301 = 4 and 401 = 5) */
    }
    function livestock(camels, cattle, sheep) { return { camels: camelsDue(camels), cattle: cattleDue(cattle), sheep: sheepDue(sheep) }; }
    /* defined-contribution pension pot you own: the NZF proxy counts 25% of the fund when it is held in shares (one view; scholars differ). */
    var PENSION_PROXY = 0.25;
    function pension(value) { var v = num(value); return { value: r2(v), proxy: r2(v * PENSION_PROXY) }; }
    /* long-term shares proxy: 30% of the market value as the zakatable portion (NZF Canada style; one view; scholars differ). */
    var SHARE_PROXY = 0.30;
    var api = { total: total, money: money, gold: gold, silver: silver, stocks: stocks, fitr: fitr, crops: crops, rikaz: rikaz, livestock: livestock, pension: pension,
        RATE: RATE, GOLD_NISAB_G: GOLD_NISAB_G, SILVER_NISAB_G: SILVER_NISAB_G, FITR_KG: FITR_KG, CROP_NISAB_KG: CROP_NISAB_KG, CROP_RATES: CROP_RATES, RIKAZ_RATE: RIKAZ_RATE, PENSION_PROXY: PENSION_PROXY, SHARE_PROXY: SHARE_PROXY };
    /* v8.9.108 (audit B17): the nisab figures can also come from the bundled nisab.json, so a correction is a data
       change, not a code edit. A missing or out-of-range figure keeps the built-in one; nothing here trusts the file. */
    api.norm = norm; api.isBad = bad;
    api.setNisab = function (o) {
        o = (o && typeof o === "object") ? o : {};
        /* 18.10/3 + 20.6: true was read as 1 gram, and a string was coerced the same way. Only a real number in range counts. */
        function pick(v, lo, hi, cur) { return (typeof v === "number" && isFinite(v) && v >= lo && v <= hi) ? v : cur; }
        GOLD_NISAB_G = pick(o.goldGrams, 1, 500, GOLD_NISAB_G);
        SILVER_NISAB_G = pick(o.silverGrams, 1, 5000, SILVER_NISAB_G);
        CROP_NISAB_KG = pick(o.cropKg, 1, 5000, CROP_NISAB_KG);
        FITR_KG = pick(o.fitrKg, 0.5, 10, FITR_KG);
        api.GOLD_NISAB_G = GOLD_NISAB_G; api.SILVER_NISAB_G = SILVER_NISAB_G; api.CROP_NISAB_KG = CROP_NISAB_KG; api.FITR_KG = FITR_KG;
        return { goldGrams: GOLD_NISAB_G, silverGrams: SILVER_NISAB_G, cropKg: CROP_NISAB_KG, fitrKg: FITR_KG };
    };
    return api;
});
