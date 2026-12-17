/* Loaded after the bundle by tests/weather-cache.test.js. It answers two questions the owner asked in one
   sentence: «مش لازم كل مره يفتح يبحث عن الطقس!».
     cold open  -> the weather is asked for once, and only after the app is on screen (APL_BOOT_OK)
     warm open  -> with a fresh saved reading in localStorage, the network is not touched at all
   The count comes from performance resource entries, so it sees every request whatever started it, and it
   survives the reload the probe does between the two phases. */
window.addEventListener("load", function () {
    setTimeout(function () { run().catch(function (e) { document.title = "WC-FAIL throw:" + ((e && e.message) || e); }); }, 2500);

    function pause(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function wxRequests() {
        var out = [];
        try {
            performance.getEntriesByType("resource").forEach(function (e) {
                if (/open-meteo\.com/.test(String(e.name || ""))) out.push(Math.round(e.startTime));
            });
        } catch (e) {}
        return out;
    }
    function freshCache() {
        try {
            localStorage.setItem("apl.weather.last", JSON.stringify({
                placeKey: "makkah", unit: "C", textAr: "غائم", textEn: "Cloudy", temp: 19, code: 3, at: Date.now(),
                hi: 27, lo: 18, hoursAll: [], curTime: "", wind: 8, hum: 40, feel: 18
            }));
        } catch (e) {}
    }
    function shown() {
        var r = document.querySelector(".statusx__row--weather");
        return r ? (r.textContent || "").replace(/\s+/g, " ").trim() : "";
    }

    async function run() {
        var phase = "";
        try { phase = sessionStorage.getItem("wcPhase") || ""; } catch (e) {}
        if (phase !== "warm") {
            /* phase 1: cold. Let the app do its own first open, then save a fresh reading and reload. */
            await pause(2500);
            var cold = wxRequests();
            var bootMs = window.APL_BOOT_MS || 0;
            var coldOut = { coldCalls: cold.length, coldAfterBoot: cold.every(function (t) { return t >= bootMs - 50; }), bootMs: bootMs };
            freshCache();
            try { sessionStorage.setItem("wcPhase", "warm"); sessionStorage.setItem("wcCold", JSON.stringify(coldOut)); } catch (e2) {}
            location.reload();
            return;
        }
        /* phase 2: warm - a fresh reading is already in storage */
        await pause(3000);
        var cold2 = {};
        try { cold2 = JSON.parse(sessionStorage.getItem("wcCold") || "{}"); } catch (e3) {}
        var warm = wxRequests();
        var out = { coldCalls: cold2.coldCalls, coldAfterBoot: cold2.coldAfterBoot, bootMs: cold2.bootMs,
                    warmCalls: warm.length, shown: shown().slice(0, 40) };
        if (out.coldCalls < 1) { document.title = "WC-FAIL a cold open asked for the weather " + out.coldCalls + " times " + JSON.stringify(out); return; }
        if (!out.coldAfterBoot) { document.title = "WC-FAIL the weather was asked for before the app was on screen " + JSON.stringify(out); return; }
        if (out.warmCalls !== 0) { document.title = "WC-FAIL a warm open still touched the network " + JSON.stringify(out); return; }
        if (!out.shown || !/١٩|19/.test(out.shown)) { document.title = "WC-FAIL the saved reading is not on screen " + JSON.stringify(out); return; }
        document.title = "WC-OK " + JSON.stringify(out);
    }
});
