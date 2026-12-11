/* D26: change the interface language the way the Settings row does, reload, and read it back - for the
   three languages the store page claims (Arabic, English, French) and back to Arabic. The preview stub
   used to seed the prefs on every load, which reset the language before the app booted and made the app
   look like it never saved; tools/preview/stub.js seeds once now. */
window.addEventListener("load", function () {
    var STEPS = ["en", "fr", "ar"];
    setTimeout(function () {
        var want = null, obs = "", step = 0;
        try {
            want = localStorage.getItem("lp.want");
            obs = localStorage.getItem("lp.obs") || "";
            step = parseInt(localStorage.getItem("lp.step") || "0", 10);
            if (want) { obs += want + ">" + String(APL.lang) + "|"; localStorage.setItem("lp.obs", obs); }
        } catch (e) {}
        if (step < STEPS.length) {
            try {
                localStorage.setItem("lp.step", String(step + 1));
                localStorage.setItem("lp.want", STEPS[step]);
                APL.sys.setPref("language", STEPS[step]);
            } catch (e1) {}
            setTimeout(function () { try { location.reload(); } catch (e2) {} }, 300);
            return;
        }
        var p = {};
        try { p = JSON.parse(localStorage.getItem("apl.prefs") || "{}") || {}; } catch (e3) {}
        var log = document.createElement("script");
        log.type = "text/plain";
        log.id = "probelog";
        log.textContent = "\nsteps=" + obs + "\nlang=" + String(APL.lang) + "\npref=" + String(p.language || "") +
            "\nt_home=" + String(APL.t("Home")) + "\nt_settings=" + String(APL.t("Settings")) +
            "\ndir=" + String(document.documentElement.getAttribute("dir") || "") + "\n";
        document.body.appendChild(log);
        document.title = "LANG-DONE";
    }, 4000);
});
