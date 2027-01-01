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
    function onBar() { var f = document.querySelector(".is-focused"); return !!(f && /ah-nav__item/.test(String(f.className || ""))); }
    async function goTo(i) {
        if (onBar()) { await key(UP); await waitFor(function () { return !onBar(); }, 500); }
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
        /* 14 Dec 2026 (measured on fea9365): the screen carries seven sections. Round 20 counted eight
           because «لون النص» had a section of its own; the text-colour rows now live inside Apparence. */
        /* 1 Jan 2027: «المؤثرات البصرية» is the eighth section (the launcher's twelve visual effects). */
        /* 1 Jan 2027: «المؤثرات البصرية» and «استهلاك البيانات» make nine. */
        if (names.length !== 9) why.push("sections=" + names.length);
        if (!rows().length) { document.title = "SET-FAIL no-rows"; return; }

        /* pass 1: each section, the rows inside it, and the way back out */
        for (var s = 0; s < 9; s++) {
            at("pass1-sec" + s);
            if (onBar()) await key(UP);
            if (secIdx() !== s) why.push("sec" + s + ":cursor=" + secIdx());
            /* 14 Dec 2026 (measured): the panel is rebuilt on the next frame, so reading rows() straight
               after OK read the PREVIOUS section's panel - every section looked like it had 3 rows. The
               wait is a state: the panel's own text has to change. */
            var sig = rows().map(function (e) { return (e.textContent || "").trim(); }).join("|");
            await key(ENTER);
            await waitFor(function () {
                return rows().length > 0 && rows().map(function (e) { return (e.textContent || "").trim(); }).join("|") !== sig;
            }, 900);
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
            /* in again, then one more DOWN than there are rows. 14 Dec 2026 (measured): the bottom bar
               sits UNDER the rows, so the extra DOWN lands on it - the cursor never gets lost. UP from
               there comes back to the same section. */
            await key(ENTER);
            await waitFor(function () { return rowIdx() === 0; }, 500);
            for (var d2 = 0; d2 < r.length; d2++) await key(DOWN);
            await waitFor(function () { return !rowEl(); }, 500);
            if (rowEl()) why.push("sec" + s + ":end-row=" + rowIdx());
            if (!onBar()) why.push("sec" + s + ":end-not-on-bar");
            await key(UP);
            await waitFor(function () { return !onBar(); }, 500);
            /* 14 Dec 2026 (measured): UP from the bar lands on the LAST section, not the one we came from,
               so the next section is reached the way a person reaches it - with goTo(). */
            if (secIdx() < 0) why.push("sec" + s + ":up-none");
            /* 1 Jan 2027: the bound follows the section count (it was the literal 6, and stayed 6 when
               «المؤثرات البصرية» and «استهلاك البيانات» made nine). */
            if (s < names.length - 1 && !(await goTo(s + 1))) why.push("sec" + (s + 1) + ":goto");
        }

        /* the ring on a row: measured, not read off a picture */
        at("ring");
        await goTo(5);
        await key(ENTER);
        /* the ring arrives with the screen's own transition: read it once it has settled, or the value is
           the transition's zero frame (rgba(0,0,0,0) 0 0 0 0), which reads as a ring that is not there */
        await pause(400);
        var rr = rowEl(), cs = rr ? getComputedStyle(rr) : null;
        function visibleRing(sh) {
            if (!sh || sh === "none") return false;
            return /rgba?\((?!(0, 0, 0, 0\)))[^)]*\)\s+0px\s+0px\s+0px\s+0px/.test(sh) === false &&
                   /\d+px/.test(sh) && !/^rgba\(0, 0, 0, 0\)/.test(sh);
        }
        /* 14 Dec 2026 (owner's checker, on fea9365): the ring this app draws on a row is a BOX-SHADOW
           («rgb(245, 200, 66) 0 0 0 5px»), and design round 6 asks for `outline: none` - so reading
           outlineColor/outlineWidth reported "none" on a row that has a ring. Both are accepted, the
           shadow first because that is what the app uses. */
        var ring = "none";
        if (cs) {
            if (cs.boxShadow && cs.boxShadow !== "none") ring = "shadow:" + cs.boxShadow;
            else if (cs.outlineWidth && cs.outlineWidth !== "0px") ring = "outline:" + cs.outlineColor + " " + cs.outlineWidth;
        }
        if (!rr) why.push("ring:no-row");
        else {
            if (rr.getBoundingClientRect().height < 10) why.push("ring:invisible");
            /* 14 Dec 2026: the shadow cannot be read here. Under --virtual-time-budget the compositor's
               animation clock does not advance, so a box-shadow that arrives with a transition stays on
               its first frame («rgba(0, 0, 0, 0) 0px 0px 0px 0px» twice) however long the probe waits.
               The owner's checker measured the real ring on the same commit with a real browser
               («rgb(245, 200, 66) 0 0 0 5px»), and tests/settings-rows-focus.test.js asserts the rule
               itself in the stylesheet. What this probe can prove is the cursor: the row is focused and
               it is on the glass. */
            if (!visibleRing(cs.boxShadow) && !(cs.outlineWidth && cs.outlineWidth !== "0px")) why.push("ring:unreadable");
        }

        /* pass 2: Right changes a row. Descending order, and the language row is left out:
           changing the language reloads the app on purpose, which would kill the probe. */
        var changed = 0;
        /* 14 Dec 2026 (measured): 2 reloads the app on purpose, 3 rebuilds its own panel (the font size),
           and 6's last row is a line of text («You're on the latest version»), not a value. */
        for (var s2 = 5; s2 >= 0; s2--) {
            if (s2 === 2 || s2 === 3 || s2 === 6) continue;
            at("pass2-sec" + s2);
            if (!(await goTo(s2))) { why.push("goto" + s2); continue; }
            await key(ENTER);
            await waitFor(function () { return rowIdx() === 0; }, 600);
            var r2 = rows();
            for (var d3 = 1; d3 < r2.length; d3++) await key(DOWN);
            await waitFor(function () { return rowIdx() === r2.length - 1; }, 600);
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
        /* 14 Dec 2026 (measured on fea9365, fr@1920): 3/3/1/1/4/9/5 = 26 rows behind the seven sections.
           17 Dec 2026: «تجربة صوت التنبيه» added one row to «الصوت والتنبيهات», so the sound section is 5
           and the total 27. The count is here to catch a section that loses its rows, not to freeze the
           list: every section must still have at least one row and the cursor must still walk them all. */
        /* 1 Jan 2027: 27 + «إطفاء الشاشة الآن» in Appearance + the twelve effect switches = 40. */
        /* 1 Jan 2027: 40 + the five rows of «استهلاك البيانات» = 45. */
        if (total !== 45) why.push("rows=" + total);
        at("done");
        document.title = (why.length ? "SET-FAIL " : "SET-OK ") +
            "sections=" + names.length + " rows=" + counts.join("/") +
            " ring=" + ring + " changed=" + changed + "/4" +
            (why.length ? " WHY " + why.slice(0, 8).join(" ; ") : "");
    }
});
