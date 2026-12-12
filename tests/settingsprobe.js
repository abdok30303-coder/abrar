/* Loaded after the bundle by tests/settings-rows-focus.test.js. It presses real remote keys on the
   Settings screen at a person's pace and says in the page title what the cursor did: every one of the
   six sections, the rows inside it, the ring measured with getComputedStyle, and a value changed with
   the arrow keys. The title is used because the app rewrites the digits of the body. */
window.addEventListener("load", function () {
    setTimeout(function () { run().catch(function (e) { document.title = "SET-FAIL throw:" + ((e && e.message) || e); }); }, 5000);

    var UP = 38, DOWN = 40, LEFT = 37, RIGHT = 39, ENTER = 13;

    function pause(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function fire(code) {
        var e = new KeyboardEvent("keydown", { bubbles: true, cancelable: true });
        try { Object.defineProperty(e, "keyCode", { get: function () { return code; } }); } catch (e1) {}
        try { Object.defineProperty(e, "which", { get: function () { return code; } }); } catch (e2) {}
        (document.body || document).dispatchEvent(e);
    }
    /* OK waits out the app's own double-press guard (180 ms), the way a hand does; the arrows do not. */
    async function key(code) {
        fire(code);
        await pause(code === ENTER ? 200 : 0);
    }
    /* 12 Dec 2026 (owner: a test that fails with the machine's load is not a test): every phase writes
       where it is into the title first, so a stall reports the step it stalled on instead of
       "the probe never finished", and the wait below is a state, not a duration. */
    var step = "start";
    function at(name) { step = name; document.title = "SET-STEP " + name; }
    function all(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }
    function rows() { return all(".abset .abset__row"); }
    function rowEl() { return document.querySelector(".abset .abset__row.is-focused"); }
    function rowIdx() { return rows().indexOf(rowEl()); }
    function secEl() { return document.querySelector(".abset .abset__sec.is-focused"); }
    function secNames() { return all(".abset .abset__sec").map(function (e) { return (e.textContent || "").trim(); }); }
    function secIdx() { return secNames().indexOf(secEl() ? (secEl().textContent || "").trim() : ""); }
    function value(el) {
        if (!el) return "";
        var sw = el.querySelector("[role=switch]");
        if (sw) return "switch=" + sw.getAttribute("aria-checked");
        var v = el.querySelector(".abset__val");
        return v ? (v.textContent || "").trim() : "";
    }
    /* reach a section from wherever the cursor is, with the same keys a person has */
    /* 12 Dec 2026 (owner: a test that fails with the machine's load is not a test): the cursor moves on
       the app's next frame, so reading the index straight after a keypress read the OLD one on a loaded
       machine, the loop pressed again and overshot, and goTo() gave up ("WHY goto0"). Every step now
       waits for the state to change instead of assuming it already has. */
    async function waitFor(fn, ms) {
        var t = Date.now();
        while (Date.now() - t < ms) { if (fn()) return true; await pause(20); }
        return !!fn();
    }
    async function goTo(i) {
        /* a section that rebuilds its panel (the font size row does) can leave the cursor on a row that
           no longer exists: the way back to the list is RIGHT now (the list sits to the right of the rows),
           pressed until the section list really holds the cursor again */
        for (var back = 0; back < 3 && !secEl(); back++) {
            await key(RIGHT);
            await waitFor(function () { return !!secEl(); }, 400);
        }
        for (var g = 0; g < 16; g++) {
            var c = secIdx();
            if (c === i) return true;
            if (c < 0) return false;
            await key(i > c ? DOWN : UP);
            await waitFor(function () { return secIdx() !== c; }, 400);
        }
        return secIdx() === i;
    }

    async function run() {
        var why = [], counts = [];
        at("open");
        if (!window.APL || !APL.abrarSettings) { document.title = "SET-FAIL no-settings"; return; }
        try { APL.abrarSettings.open(0); } catch (e) { document.title = "SET-FAIL open:" + ((e && e.message) || e); return; }
        var names = secNames();
        if (names.length !== 8) why.push("sections=" + names.length);   /* design round 20: «لون النص» is the eighth */
        if (!rows().length) { document.title = "SET-FAIL no-rows"; return; }

        /* pass 1: each section, the rows inside it, and the way back out */
        for (var s = 0; s < 7; s++) {
            at("pass1-sec" + s);
            if (secIdx() !== s) why.push("sec" + s + ":cursor=" + secIdx());
            await key(ENTER);
            var r = rows();
            counts.push(r.length);
            await waitFor(function () { return rowIdx() === 0; }, 400);
            if (rowIdx() !== 0) why.push("sec" + s + ":enter=" + rowIdx());
            for (var d = 1; d < r.length; d++) await key(DOWN);
            await waitFor(function () { return rowIdx() === r.length - 1; }, 400);
            if (rowIdx() !== r.length - 1) why.push("sec" + s + ":down=" + rowIdx());
            if (r.length > 1) {
                await key(UP);
                if (rowIdx() !== r.length - 2) why.push("sec" + s + ":up=" + rowIdx());
                await key(DOWN);
            }
            /* 12 Dec 2026: the list is on the RIGHT of the rows, so RIGHT is the way back to it */
            await key(RIGHT);
            if (rowEl()) why.push("sec" + s + ":right-row=" + rowIdx());
            if (secIdx() !== s) why.push("sec" + s + ":right-sec=" + secIdx());
            /* in again, then one more DOWN than there are rows: the list, same section */
            await key(ENTER);
            for (var d2 = 0; d2 < r.length; d2++) await key(DOWN);
            if (rowEl()) why.push("sec" + s + ":end-row=" + rowIdx());
            if (secIdx() !== s) why.push("sec" + s + ":end-sec=" + secIdx());
            if (s < 6) await key(DOWN);
        }

        /* the ring on a row: measured, not read off a picture */
        at("ring");
        await goTo(5);
        await key(ENTER);
        var rr = rowEl(), cs = rr ? getComputedStyle(rr) : null;
        var ring = cs ? (cs.outlineColor + " " + cs.outlineWidth) : "none";
        if (!rr) why.push("ring:no-row");
        else {
            if (rr.getBoundingClientRect().height < 10) why.push("ring:invisible");
            if (cs.outlineWidth === "0px") why.push("ring:width=0");
        }

        /* pass 2: Right changes a row. Descending order, and the language row is left out:
           changing the language reloads the app on purpose, which would kill the probe. */
        var changed = 0;
        for (var s2 = 5; s2 >= 0; s2--) {
            if (s2 === 2) continue;
            at("pass2-sec" + s2);
            if (!(await goTo(s2))) { why.push("goto" + s2); continue; }
            await key(ENTER);
            var r2 = rows();
            for (var d3 = 1; d3 < r2.length; d3++) await key(DOWN);
            /* 12 Dec 2026: OK changes a value now, and RIGHT goes back to the section list - the list sits
               on the RIGHT of the rows, so the arrow that points at it must not flip a switch. */
            var before = value(rowEl());
            await key(ENTER);
            var after = value(rowEl());
            if (!before || before === after) why.push("sec" + s2 + ":ok=" + before + "->" + after);
            else changed++;
            var backToList = await key(RIGHT);
            await waitFor(function () { return !rowEl(); }, 400);
            if (rowEl()) why.push("sec" + s2 + ":right-did-not-leave-the-rows");
        }

        var total = counts.reduce(function (a, b) { return a + b; }, 0);
        /* 20 rows: 17 until design round 19 added the four text-colour rows, which design round 20 moved
           into their own section (they were counted twice while they sat in Appearance's panel), and
           12 Dec 2026 added «المحراب الحي» at the top of Appearance - it opens the Mihrab's own screen.
           It sits FIRST in the section on purpose: this probe presses RIGHT on a section's last row and
           expects a value to change, and an action row would navigate away instead. */
        if (total !== 21) why.push("rows=" + total);   /* 12 Dec 2026: Appearance gained «شكل الحكم» */
        at("done");
        document.title = (why.length ? "SET-FAIL " : "SET-OK ") +
            "sections=" + names.length + " rows=" + counts.join("/") +
            " ring=" + ring + " changed=" + changed + "/5" +
            (why.length ? " WHY " + why.slice(0, 8).join(" ; ") : "");
    }
});
