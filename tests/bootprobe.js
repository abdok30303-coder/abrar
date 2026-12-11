/* Loaded after the bundle in the boot test: says, in the page title, whether the app really started.
   The title is used because the app rewrites the digits of everything in the body (Eastern Arabic numerals). */
window.addEventListener("load", function () {
    setTimeout(function () {
        var ok = true, why = [];
        if (typeof APL !== "object" || !APL) { ok = false; why.push("no APL"); }
        else {
            if (typeof APL.sys !== "object") { ok = false; why.push("sys=" + typeof APL.sys); }
            if (typeof APL.prayer !== "object") { ok = false; why.push("prayer=" + typeof APL.prayer); }
            else {
                var t = null;
                try { t = APL.prayer.todayTimes ? APL.prayer.todayTimes() : (APL.prayer.today ? APL.prayer.today() : null); } catch (e) { why.push("times:" + e.message); }
                var n = 0;
                if (t && typeof t === "object") Object.keys(t).forEach(function (k) { if (t[k] !== null && t[k] !== undefined && String(t[k]).length) n++; });
                if (n < 5) { ok = false; why.push("times=" + n); }
            }
        }
        var errs = (window.__errs || []).slice(0, 3).join(" | ");
        document.title = (ok ? "BOOT-OK" : "BOOT-FAIL") + (errs ? " ERR " + errs : "") + (why.length ? " WHY " + why.join(",") : "");
    }, 5000);
});
