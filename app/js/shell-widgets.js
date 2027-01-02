/* ============================================================
   shell-widgets.js — the Home Screen's widget and tile engine (it was launcher.js).

   Three states, driven only by where the focus is:
     shelf : focus in the dock (top row). The app's artwork fills
             the whole screen, the 2nd row peeks out at the bottom.
     grid  : focus in a lower row. Everything moves up, the artwork
             becomes a blurred background, the app's name shows under its icon.
     full  : ▲ from the dock (if the app has artwork). The interface slides
             off the screen; ▼ / Back brings it back, OK opens the app.
   ============================================================ */
(function (global) {
    "use strict";

    var APL = global.APL;
    var GRID_DOCK_TOP = 64;      // dock position once the grid has moved up
    var ROWS_TOP = 1076;         // top of the 2nd row inside .home
    var FULL_SHIFT = 430;        // shift that moves the dock off the screen

    var apps = [];          // apps shown (hidden apps excluded)
    var allApps = [];       // all apps, including Settings and Sources
    var dom = {};

    function $(id) { return document.getElementById(id); }

    /* v0.2.46 (owner 12 Dec 2026): the launcher's desktop is gone from Abrar - the page carries no
       #bgA/#bgB/#bgBlur/#home/#row0/#rows/#hint/#shelfInfo at all. The code below used to make a detached
       stand-in for any of them it could not find; that is what kept the engine alive (and grew the DOM on
       every pass). There is no stand-in now: a missing node is simply missing, and every drawing path
       checks for it before it touches one. */
    function cacheDom() {
        dom.body = document.body;
        dom.toast = $("toast");
        dom.boot = $("boot");
    }

    /* ---------- colours ---------- */
    function rgba(hex, a) {
        var h = (hex || "#2a2a2e").replace("#", "");
        if (!/^([0-9a-f]{3}|[0-9a-f]{6})$/i.test(h)) h = "2a2a2e";   /* v8.9.97: a gradient or a colour name must not give rgba(NaN...) */
        if (h.length === 3) h = h[0]+h[0]+h[1]+h[1]+h[2]+h[2];
        return "rgba(" + parseInt(h.substr(0,2),16) + "," + parseInt(h.substr(2,2),16) + "," +
               parseInt(h.substr(4,2),16) + "," + a + ")";
    }


    /* Settings › Appearance › Top Shelf › Otherwise › Black: a plain dark background behind every app,
       its own artwork included (the launcher's own Settings and Sources keep their large icon). What the

    /* Home wallpapers are a real screen-wide mode. When enabled they take priority
       over every app's packaged shelf picture, so Change Wallpaper Now is visible

    /* ---------- dynamic backdrops (app-art.js) ---------- */
    /* The title a service is showing right now: the storefront's trending list for the
       screen's country (JustWatch, no key needed), one poster per app. Settings ›



    /* Grid background, as on tvOS: the Top Shelf image, frozen and blurred.
       It is drawn ONCE into a tiny canvas (the blur costs nothing),
       which the screen stretches: no blur is recomputed while navigating. */
    var blurCanvas = null, blurToken = 0;

    /* The blurred background is only prepared when entering the grid: computing it on
       every move in the dock was what made navigation stutter. */
    var blurWanted = null;
    /* Liquid Glass with no live blur: the dock shows a soft copy of the picture behind it (the sheets
       are soft already), lined up with it (layout), so the
       picture looks frosted through the glass. A static image, drawn once when the picture changes.
       Not the small copy of live content: enlarged 6 times without a blur, it showed as big pixels in
       the dock (seen on the M8); the dock is then clear glass over the picture. */
    var frostSrc, frostToken = 0;


    /* The picture itself, as an <img> that is decoded before it is shown. As a
       CSS background on a full-screen layer the browser painted the file as it
       decoded, so a backdrop filled in a line at a time from the top - every
       time the row was scrolled, not only on the first pass. An <img> whose
       decode has finished is painted whole. The layer keeps its own colour

    /* Drawing a full-screen image takes 100 ms on the M8, whatever the effect: the dock
       backgrounds stay ready in invisible layers, and switching between them redraws nothing. */
    var layers = {};
    /* Crossfade without a dip to black (two half-faded pictures over black): of the two layers, the
       upper one in the page does the fading and the lower one stays whole underneath. The new one fades
       in over the old one, or appears at once under it while the old one fades out. Nothing moves and
       the stacking never changes: only the opacity, so no full-screen repaint (100 ms on the M8). */
    var FADE_MS = 300;

    var backdropToken = 0;

    /* Wallpapers are global scenery, not app artwork. Keeping one decoded
       full-screen image in the two base layers prevents six or more copies of


    /* 10 s on the same app: the next title it carries takes over, like the Top
       Shelf's own rotation. Only apps with a catalogue of their own advance
       (app-art.js says no otherwise), so a channel never slides on to a rival. */
    var ROTATE_MS = 10000, rotTimer = null, rotN = 0;

    /* A poster, in the dock and in the grid alike. A fresh layer each time: the picture
       changes with the title, so there is nothing to keep per app. The one before it is

    /* The frosted panes follow the layer that is on screen. Refreshing before the
       new layer was shown made the glass read the OLD one: moving to an app with


    /* Slow camera move over the Top Shelf image, like Apple TV's animated backgrounds.
       Off by default: at rest on the M8 it takes more than one core by itself (135%, versus
       16% without it), and the images change every 9 s, so it never stops. */
    var motionN = 0;






    /* Apps per row: the tiles share the dock's width (1750 px inside its padding, 50 px gaps) and keep
       their 5:3 shape; the dock sits flush at the bottom edge (1032), and the rows start below

    /* ---------- live Top Shelf ---------- */
    var liveTimer = null;

    var liveShown = null;                                 // the Top Shelf item on screen: in full screen, OK opens it if it can


    /* The pane for the title that comes next is baked while this one is on
       screen: the twenty-second change then lands on a slice that is already

    /* A new full-screen image costs 100 ms: as rarely as possible, and never while navigating. */
    var LIVE_ROTATE_MS = 20000;

    /* New sources found (Smart Hub rows read late): the app in the dock starts over with them. */

    /* The panes of the apps either side are baked while this one is on screen:
       stepping along the row never waits for one, which was the last place a
    /* v1.2.91: the artwork two icons away is read from the package a little later, when the screen is idle, so
       it is ready for the next presses. Plain images (no blur made), at most 6 kept, only for the dock, never in the
       light mode. */
    var farImgs = {}, farKeys = [], farTimer = null;

    var bgTimer = null, lastFocus = 0;


    /* When an app opens: the screen dims right away, the app appears over it.
       The veil goes away on returning Home, or by itself if the app couldn't open. */
    var veilTimer = null, veilHeldUntil = 0;
    /* TizenTube from cold: the launcher comes back to the front while TizenBrew restarts (instead
       of the Samsung home screen) and stays black until then. */

    /* TizenTube replaces Samsung's YouTube app: that one must be closed first,
       otherwise TizenTube can get stuck or give way to Samsung's YouTube (same
       fix as "Fix TizenTube" in Vetro). With no answer from Vetro within 1.5 s,
       it launches anyway. */
    var TUBE = /^(TizenTube|TizenBrew)$/;
    var SAMSUNG_YOUTUBE = ["com.samsung.tv.cobalt-yt", "111299001912"];

    /* Settings › Apps: closes the apps left open behind the launcher. Only Home Screen apps
       and the big video apps: never a screen service. TizenTube stays ready (20 s from cold). */
    var KEEP_OPEN = /^(Abrar\.|APLauncher\.|apl\.launcher\.|xvvl3S1bvH\.|vetrotvapp)/;
    var VIDEO_APPS = ["org.tizen.netflix-app", "org.tizen.primevideo", "HEPsqFNie0.tvplusstandalone"];   // their tile carries a different id
            /* Once per full power-on: at start-up the system opens these apps by itself, and also the
       services turned off in Settings (they then stay closed, apart from a few). Tried on the M8:
       from 400 to 770 MB of available memory. The file in /tmp disappears on restart. It waits for the
       launcher to be in front, in the background: never an app that was just opened, and Home always responds. */
    var BOOT_CLOSE = VIDEO_APPS.concat(["MCmYXNxgcu.DisneyPlus", "com.samsung.tv.home.media", "com.samsung.tv.mycontents", "com.samsung.tv.quicklaunch",
                                        "org.tizen.browser", "com.samsung.tv.bixbycapsuleviewer", "org.tizen.art-app", "com.samsung.tv.aria-video",
                                        "com.samsung.tv.cobalt-yt"]);
    /* A command run once Vetro answers. Right after a full start Vetro needs up to 90 s, and the launcher can
       already be on screen a second after power-on (the screen's home app): the bridge then answers
       { ok: false } instead of failing, so that counts as "not yet" too. Tried every 15 s, `tries` times. */

    var bootCleaned = false;

    /* The system repeats a key after 350 ms, and the remote only "releases" it after 250 to
       340 ms: on a busy screen, in every app, a short press sometimes counted twice.
       The setting is lost on restart: it is set again at every launch, as soon as Vetro answers. */

    /* ---------- misc ---------- */
    /* info = secondary message, hidden when "Do Not Disturb" is on */
    function toast(msg, info, state) {
        /* design (12 Dec 2026): a failure is not an "info" message. It carries its own state, it is
           never hidden by Do Not Disturb, and its colour is a measured token, never a bare red. */
        if (state === "error" || state === "warn") info = false;
        if (info && APL.sys.pref("dnd")) return;
        dom.toast.textContent = APL.enx ? APL.enx(msg) : msg;
        dom.toast.classList.remove("is-error", "is-warn");
        if (state === "error") dom.toast.classList.add("is-error");
        else if (state === "warn") dom.toast.classList.add("is-warn");
        dom.toast.classList.add("is-visible");
        clearTimeout(toast._t);
        toast._t = setTimeout(function () { dom.toast.classList.remove("is-visible"); }, 2600);
    }

    /* Settings › General & Privacy › Clock Format: "12" (the default of this build, with AM/PM —
       ص/م in Arabic) or "24". The old "clock24" preference of the original project is not used
       any more, so a screen that still carries it shows 12 hours too. */
    function clockText(d) {
        var m = (d.getMinutes() < 10 ? "0" : "") + d.getMinutes();
        if (APL.sys.pref("clockFormat") === "24") {
            var h24 = d.getHours();
            return APL.digits((h24 < 10 ? "0" : "") + h24 + ":" + m);
        }
        var h = d.getHours(), h12 = (h % 12) || 12;
        var ampm = h < 12 ? (APL.lang === "ar" ? "ص" : "AM") : (APL.lang === "ar" ? "م" : "PM");
        return APL.digits(h12 + ":" + m) + " " + ampm;
    }
    /* v1.2.115: coming back to the Home Screen (from an app, HDMI, a page of the launcher) the prayer card, the
       task card and the weather are brought up to date at once. Before, they waited for their next tick (the
       shared timer made every job wait a full period after the launcher came back to the front). Only the jobs
       that are cheap and safe to run now are run (never the screen saver, wallpapers or Control Center jobs). */
    var lastRefreshHome = 0, refreshSoon = 0;
    /* v1.99.0 FIX: this function used to be the home-screen refresh, but a second one (reload of the app list,
       further down) replaced it, so on Home / coming back the prayer and task cards waited for their 15 s tick.
       It is now APL.refreshWidgets and every return path calls it: the cards are redrawn at once (< 1 s). */
    /* runs now when the app is already on screen, otherwise the moment the splash comes down (or 6 s at the
       latest, so a build that never sets the flag still gets its weather) */
    function whenBooted(fn) {
        var waited = 0;
        (function wait() {
            if (global.APL_BOOT_OK || waited > 6000) { try { fn(); } catch (e) {} return; }
            waited += 120;
            setTimeout(wait, 120);
        })();
    }
    APL.refreshWidgets = function (force) {
        var now = Date.now();
        /* v8.8.2: forced calls get the same 250 ms guard, but instead of being dropped they are
           merged into one refresh right after the window (coming back from an app used to run the
           full widget refresh 6-8 times inside 2 seconds, from visibilitychange + focus + pageshow + goHome). */
        if (now - lastRefreshHome < 250) {
            if (!force) return;
            if (!refreshSoon) refreshSoon = setTimeout(function () { refreshSoon = 0; APL.refreshWidgets(true); }, 260 - (now - lastRefreshHome));
            return;
        }
        try { if (APL.hekamOnHome) APL.hekamOnHome(); } catch (e) {}      // v8.6.4: a new random wisdom each time the Home Screen comes back
        lastRefreshHome = now;
        try {
            if (APL.timers && APL.timers.runNow) { APL.timers.runNow("prayer-tick"); APL.timers.runNow("tasks-tick"); }
            var w = APL.weather;
            if (w && w.refresh && !(w.busy && w.busy())) {
                var cur = w.get && w.get();
                /* a saved reading is good for the weather's own window (45 min), so opening the app shows it
                   without touching the network; only an older one is refreshed, and that behind the value */
                if (!cur || now - (cur.at || 0) > (w.freshMs || 2700000)) {
                    /* 17 Dec 2026 (owner): «ابرار ديما بيعلق ٣ثوانى اول ميفتح وهو بيدور عن الطقس». This refresh runs
                       from the Home's own first paint, which is inside the boot window - the weather request was on
                       the air at 339 ms, before the splash came down at 488 ms. Nothing may be asked of the network
                       until the viewer is looking at the app: the request waits for APL_BOOT_OK. The Home is complete
                       without it (the times and the widget are drawn from local data), and the weather fills its own
                       cell when it arrives. */
                    /* start() shows the saved reading first and only asks the network when it is older than the
                       weather's own window; refresh() would ask every time. */
                    whenBooted(function () { try { if (w.start) w.start(); else w.refresh(); } catch (eW2) {} });
                }
            }
        } catch (e) {}
    };
    /* v8.9.108 (audit B69/B31): the Home Screen says when sound is playing - recitation, the radio or a sound pack.
       Read-only: it asks each player's own isPlaying() and never starts or stops anything. */
    function audioNow() {
        var r = "";
        try { if (APL.quranAudio && APL.quranAudio.isPlaying && APL.quranAudio.isPlaying()) r = APL.t("Quran recitation"); } catch (e) {}
        try { if (!r && APL.radio && APL.radio.isPlaying && APL.radio.isPlaying()) r = APL.t("Radio"); } catch (e2) {}
        try { if (!r && APL.audioPack && APL.audioPack.isPlaying && APL.audioPack.isPlaying()) r = APL.t("Sound playing"); } catch (e3) {}
        return r;
    }
    APL.audioNow = audioNow;      /* v8.9.108 (audit B38): the screen saver reads the same answer, never starts anything */
    function tickAudioBadge() {
        var el = document.getElementById("audioBadge");
        if (!el) return;
        var now = audioNow();
        if (!now) { if (!el.hidden) el.hidden = true; return; }
        var txt = "\u266a " + now;
        if (el.textContent !== txt) el.textContent = txt;
        sizeAudioBadge(el);
        el.hidden = false;
    }
    /* 14 Dec 2026 (measured at 720/1080/1920): the badge sat on body at a fixed 26px with a fixed 80px
       offset, outside the screen's own scale, so it did not shrink with the screen and it landed on top of
       the «خيارات» button - 151x62 px of overlap at 1920 and 95x33 at 720. It is sized and placed from the
       same ratio the screens use now, on the side the brand sits, and its text is cut with an ellipsis
       rather than growing wider than its room. */
    function sizeAudioBadge(el) {
        try {
            var w = global.innerWidth || 1920;
            var s = w / 1920;   /* the screens scale up as well as down (a 4K panel is twice 1920) */
            el.style.top = Math.round(64 * s) + "px";
            el.style.insetInlineStart = Math.round(210 * s) + "px";
            el.style.insetInlineEnd = "auto";
            el.style.fontSize = Math.round(26 * s) + "px";
            el.style.padding = Math.round(12 * s) + "px " + Math.round(24 * s) + "px";
            el.style.maxWidth = Math.round(420 * s) + "px";
            el.style.overflow = "hidden";
            el.style.textOverflow = "ellipsis";
            el.style.whiteSpace = "nowrap";
            el.style.boxSizing = "border-box";
        } catch (eSB) {}
    }
    /* v0.2.46: the launcher's clock card and js/home-clock.js are gone, so this only keeps the two
       things Abrar still uses on coming back to the screen: the sound badge and the Home widget refresh. */
    function startClock() {
        document.addEventListener("visibilitychange", function () {
            if (document.hidden) return;
            APL.refreshWidgets(true);
            setTimeout(function () { APL.refreshWidgets(true); }, 400);
            setTimeout(function () { APL.refreshWidgets(true); }, 1500);      // a second look once the screen has settled
        });
        window.addEventListener("focus", function () { if (!document.hidden) APL.refreshWidgets(true); });
        window.addEventListener("pageshow", function () { APL.refreshWidgets(true); });
        tickAudioBadge();
        APL.timers.every("audioBadge", 3000, tickAudioBadge);   /* shared timer: skipped while another app is in front */
    }


    /* v1.2.92: ▲/▼ held for more than a second in the grid jump two rows at a time instead of one. */

    var vStart = 0, vLast = 0;





    function asset(p) { return global.APL_ASSET ? global.APL_ASSET(p) : p; }


    /* v8.9.133: the kids section's mark - an eight-pointed star, thin lines and a dot (no cross, no four-point diamond) */
    function kidsStar(px) {
        return '<svg viewBox="0 0 64 64" width="' + px + '" height="' + px + '" aria-hidden="true"><path d="M32 5 L36.4 21.4 L51.1 12.9 L42.6 27.6 L59 32 L42.6 36.4 L51.1 51.1 L36.4 42.6 L32 59 L27.6 42.6 L12.9 51.1 L21.4 36.4 L5 32 L21.4 27.6 L12.9 12.9 L27.6 21.4 Z" fill="none" stroke="#ffd36b" stroke-width="2.4" stroke-linejoin="round"/><circle cx="32" cy="32" r="3.4" fill="#ffe3a6"/></svg>';
    }
    /* The kids window is lazy-loaded like the other tool windows; the tile lands on the sites screen. */
    function openKidsSection() {
        function go() { try { if (APL.kids && APL.kids.openSites) APL.kids.openSites(); } catch (e) {} }
        if (APL.kids && APL.kids.openSites) { go(); return; }
        if (!APL.lazyLoad) { go(); return; }
        APL.lazyLoad("js/kids.js", function (ok) {
            if (ok) go();
            else toast(APL.lang === "ar" ? "تعذّر فتح هذه الصفحة" : "Couldn't open this page");
        });
    }

    /* Apps built into the launcher, like Settings on Apple TV. */
    /* Abrar: the Home Screen is Abrar's own features. Nothing here is the
       TV's installed apps: no app tiles, no HDMI sources, no folders. */
    function abTile(iconName, colour, px) {
        var c = colour || "#0f8a5f";
        return '<div class="vtile" style="background:radial-gradient(125% 125% at 28% 12%,' + c + 'e6 0%,' + c + '80 46%,rgba(10,14,20,.62) 100%);'
             + 'box-shadow:inset 0 1px 0 rgba(255,255,255,.30),inset 0 -1px 0 rgba(0,0,0,.28),0 14px 34px rgba(0,0,0,.42);'
             + 'border:1px solid rgba(255,255,255,.16)">'
             + (APL.icon ? APL.icon(iconName, px || 92, 1.6) : "") + '</div>';
    }
    function abLazy(files, open) {
        return function () {
            var i = 0;
            (function next() {
                if (i >= files.length) { open(); return; }
                var f = files[i++];
                if (!APL.lazyLoad) { open(); return; }
                APL.lazyLoad(f, function (ok) { if (!ok) { toast(APL.lang === "ar" ? "تعذّر فتح هذه الصفحة" : "Couldn't open this page"); return; } next(); });
            })();
        };
    }
    function virtualApps() {
        var ar = APL.lang === "ar";
        return [
            { id: "abrar.prayer", name: ar ? "الصلاة والقرآن" : "Prayer and Quran", virtual: true, accent: "#0f8a5f", eyebrow: ar ? "أبرار" : "ABRAR",
              tileHtml: abTile("mosque", "#0f8a5f", 96), shelfHtml: abTile("mosque", "#0f8a5f", 190),
              run: function () { if (APL.prayerPage) APL.prayerPage.open(); } },
            { id: "abrar.mushaf", name: ar ? "المصحف" : "Mushaf", virtual: true, accent: "#1f6f5c", eyebrow: ar ? "أبرار" : "ABRAR",
              tileHtml: abTile("mushaf", "#1f6f5c", 96), shelfHtml: abTile("mushaf", "#1f6f5c", 190),
              run: function () { if (APL.openQuran) APL.openQuran(); else if (APL.quran) APL.quran.open(); } },
            { id: "abrar.listen", name: ar ? "استماع القرآن" : "Listen to the Quran", virtual: true, accent: "#0d9488", eyebrow: ar ? "أبرار" : "ABRAR",
              tileHtml: abTile("headphones", "#0d9488", 96), shelfHtml: abTile("headphones", "#0d9488", 190),
              run: function () { if (APL.openListen) APL.openListen(); } },
            { id: "abrar.radio", name: ar ? "الراديو والأناشيد" : "Radio and Nasheeds", virtual: true, accent: "#b4791f", eyebrow: ar ? "أبرار" : "ABRAR",
              tileHtml: abTile("music", "#b4791f", 96), shelfHtml: abTile("music", "#b4791f", 190),
              run: function () { if (APL.prayerPage && APL.prayerPage.openStations) APL.prayerPage.openStations(); } },
            { id: "abrar.adhkar", name: ar ? "الأذكار" : "Adhkar", virtual: true, accent: "#7a5cc4", eyebrow: ar ? "أبرار" : "ABRAR",
              tileHtml: abTile("lantern", "#7a5cc4", 96), shelfHtml: abTile("lantern", "#7a5cc4", 190),
              run: function () { if (APL.prayerPage && APL.prayerPage.openAdhkar) APL.prayerPage.openAdhkar(); } },
            { id: "abrar.tasbih", name: ar ? "السبحة" : "Tasbih", virtual: true, accent: "#3f7f5c", eyebrow: ar ? "أبرار" : "ABRAR",
              tileHtml: abTile("beads", "#3f7f5c", 96), shelfHtml: abTile("beads", "#3f7f5c", 190),
              run: abLazy(["js/tasbih-engine.js", "js/tasbih.js"], function () { if (APL.tasbih) APL.tasbih.open(); }) },
            { id: "abrar.tasks", name: ar ? "المهام" : "Tasks", virtual: true, accent: "#2563eb", eyebrow: ar ? "أبرار" : "ABRAR",
              tileHtml: abTile("tasks", "#2563eb", 96), shelfHtml: abTile("tasks", "#2563eb", 190),
              run: function () { if (APL.tasksPage) APL.tasksPage.open(); } },
            { id: "abrar.khatma", name: ar ? "الختمة" : "Khatma", virtual: true, accent: "#8a5c2c", eyebrow: ar ? "أبرار" : "ABRAR",
              tileHtml: abTile("scroll", "#8a5c2c", 96), shelfHtml: abTile("scroll", "#8a5c2c", 190),
              run: function () { if (APL.khatma && APL.khatma.panel) APL.khatma.panel(); } },
            { id: "abrar.backup", name: ar ? "حفظ الإعدادات" : "Save Settings", virtual: true, accent: "#5c6470", eyebrow: ar ? "أبرار" : "ABRAR",
              tileHtml: abTile("shield", "#5c6470", 96), shelfHtml: abTile("shield", "#5c6470", 190),
              run: function () { if (APL.backup) APL.backup.open(); } },
            { id: "abrar.settings", name: APL.t("Settings"), virtual: true, accent: "#8e8e93", eyebrow: ar ? "أبرار" : "ABRAR",
              tile: asset("images/apps/settings-tile.webp"),
              run: function () { APL.abrarSettings.open(); } }
        ];
    }

    /* Abrar never opens another app and never calls the platform's app launcher: there is nothing here
       to hand the screen over to. */

    /* The catalogue is in flight while the dock is already up: the poster of the app in
       focus replaces its artwork as soon as it lands, and turning the setting off puts
       the artwork back without a restart. */
    /* The catalogue is a fallback, and it costs two requests: nothing is fetched
       until Dynamic Backdrops is turned on. A boot with the setting off (the
       default) must not reach JustWatch at all. Turning it on loads the list and
       paints the app in focus; turning it off puts that app's own artwork and
       its Top Shelf straight back, without a restart. */

    function boot() {
        if (global.APL_MARK) global.APL_MARK("shell:boot");
        cacheDom();
        if (dom.hint && dom.hint.querySelector(".hint__text")) dom.hint.querySelector(".hint__text").textContent = APL.t("Press ▲ for full screen");   // index.html only has the English text
        startClock();
        /* v8.9.108 (audit B29): if a settings file could not be read, say so once instead of silently showing defaults. */
        try {
            var _bad = APL.sys.loadFailures ? APL.sys.loadFailures() : [];
            if (_bad.length && APL.toast) APL.toast(APL.t("Some settings could not be read and went back to their defaults. A copy of the damaged file is kept."), true);
        } catch (eBad) {}
        APL.sys.registerKeys();
        document.body.classList.toggle("reduce-motion", !!APL.sys.pref("reduceMotion"));
        APL.sys.onPref("reduceMotion", function (v) { document.body.classList.toggle("reduce-motion", !!v); });
        applyPerf();
        APL.sys.onPref("visualEffects", applyPerf);
        APL.sys.onPref("richFx", applyPerf);
        document.body.classList.toggle("no-focus-fx", APL.sys.pref("focusFx") === false);
        APL.sys.onPref("focusFx", function (v) { document.body.classList.toggle("no-focus-fx", v === false); });
        applyTheme();
        APL.sys.onPref("appearance", applyTheme);
        APL.sys.profiles.onChange(applyTheme);
        APL.timers.every("theme", 60000, applyTheme);   // v1.2.100: shared timer; skipped while hidden
        document.addEventListener("visibilitychange", function () { if (!document.hidden) applyTheme(); });
        /* v8.7.57: with a saved list of apps, the Home Screen is drawn at once from it, then the screen's real answer
           replaces it (rebuilt only when an app was installed or removed). With no saved list: as before. */
        var cachedList = APL.cachedApps ? APL.cachedApps() : null;
        var fromCache = !!(cachedList && cachedList.length);
        var realList = APL.loadApps();
        (fromCache ? Promise.resolve(cachedList) : realList).then(function (list) {
            if (global.APL_MARK) global.APL_MARK("shell:apps");
            /* v0.2.46: there is no shelf to draw. The list is still built, because the rest of the shell
               (and the profiles screen) reads it, but nothing is painted and no tile is made. */
            buildList(list);
            global.APL_SHELF_DRAWN = function () { return true; };
            /* the flag is set when the splash goes, below - not here, so a throw after this line still
               counts as a start that never reached the viewer */
            try { global.APL_READY_MS = Math.round(global.performance.now()); } catch (e) {}   // v1.2.101: for the Error Report
            /* v8.7.16: the last 5 start-up times (load = the code is in, ready = the Home Screen is up), shown in Settings > Performance */
            try {
                var bl = JSON.parse(global.localStorage.getItem("apl.bootlog") || "[]");
                if (!Array.isArray(bl)) bl = [];
                var al = {}, nt = -1;
                try { al = JSON.parse(global.localStorage.getItem("apl.alive") || "{}") || {}; } catch (eA) { al = {}; }
                try { nt = global.performance.navigation.type; } catch (eN) {}
                bl.push({ v: (global.APL_BUILD && global.APL_BUILD.version) || "", load: global.APL_BOOT_MS || 0, ready: global.APL_READY_MS || 0,
                          gap: al.t ? Math.round((Date.now() - al.t) / 1000) : -1, hid: al.h ? 1 : 0, nav: nt });   // v8.9.89: gap since the last heartbeat, was it hidden, 0 navigate / 1 reload
                while (bl.length > 5) bl.shift();
                global.localStorage.setItem("apl.bootlog", JSON.stringify(bl));
            } catch (eBl) {}
            if (!fromCache && requestedAction()) runAction(requestedAction());   // opened for a specific reason: TizenTube, App Switcher…
            setTimeout(function () {
                dom.boot.classList.add("is-hidden");
                /* 13 Dec 2026 (owner): APL_BOOT_OK means "the viewer is looking at the app", and that is this
                   moment - the splash going away - not the app-list promise resolving. It was tied to the list,
                   so a slow list alone put "Abrar could not start" over a working Home Screen. */
                global.APL_BOOT_OK = true;
            }, 120);
        }).catch(function (eBoot) {   /* v8.9.97: a throw in start-up must not leave the splash up forever */
            try { global.APL_BOOT_STACK = String(eBoot && eBoot.stack || ""); } catch (eSt) {}
            try { global.APL_BOOT_ERR = String(eBoot && eBoot.message || eBoot); if (global.APL_ERRLOG && global.APL_ERRLOG.push) global.APL_ERRLOG.push("boot", global.APL_BOOT_ERR, "launcher.boot"); } catch (eL) {}
            try { dom.boot.classList.add("is-hidden"); } catch (eH) {}
        });
        if (fromCache) realList.then(function (fresh) {
            try {
                var ids = function (l) { return l.map(function (a) { return a.id; }).sort().join("|"); };
                /* v8.9.108 (audit): a refused or empty enumeration (apps.js resolves [] then) must not blank a Home Screen that was drawn from a
                   good cache; the next successful read replaces the cache as before. */
                if (!fresh || !fresh.length) {
                    /* keep the cached Home Screen */
                } else if (ids(fresh) !== ids(cachedList)) {
                    /* v0.2.1: the list is kept up to date either way; the DOM is only touched when the
                       shelf has actually been drawn, so a fresh read cannot pull the build forward. */
                    buildList(fresh);
                }
            } catch (eFresh) {}
            if (requestedAction()) runAction(requestedAction());
        });
    }

    /* Full list: the dock (your apps, Settings, Sources), then your websites,
       Vetro, App Store, Samsung TV Plus and the rest in alphabetical order. */
    var virtuals = null;
    /* Abrar: the Home Screen is drawn from Abrar's own features only. */
    function buildList(list) {
        virtuals = virtuals || virtualApps();
        defaultOrder = virtuals.slice();
        allApps = applySavedOrder(defaultOrder);
    }

    /* An app installed, updated or deleted (by Abrar, the App Store…):
       the grid updates by itself, without restarting the launcher. */
    var pkgTimer = null;
    function watchPackages() {
        var pm = global.tizen && global.tizen.package;
        if (!pm || typeof pm.setPackageInfoEventListener !== "function") return;
        function again() {
            clearTimeout(pkgTimer);
            pkgTimer = setTimeout(function () {
                APL.loadApps().then(function (list) { buildList(list); });
            }, 1500);
        }
        try { pm.setPackageInfoEventListener({ oninstalled: again, onupdated: again, onuninstalled: again }); } catch (e) {}
    }

    /* ---------- chosen layout (Edit Home Screen) ---------- */
    var defaultOrder = [];
    function applySavedOrder(list) {
        var saved = APL.sys.pref("appOrder") || [];
        if (!saved.length) return list.slice();
        var pos = {};
        saved.forEach(function (id, i) { pos[id] = i; });
        // A layout from before these tiles: TizenTube first, Overscan in place of Internet
        if (!("apl.tizentube" in pos)) pos["apl.tizentube"] = -1;
        var browser = saved.indexOf("org.tizen.browser");
        if (browser !== -1 && !("org.apps2samsung.overscan" in pos)) pos["org.apps2samsung.overscan"] = browser;
        // Only once: AquaPlay moves up into the dock (its widgets show there) in place of TizenBrew,
        // which the TizenTube tile replaces
        var AQUA = "AquaPlay02.AquaPlay", BREW = "xvvl3S1bvH.TizenBrewStandalone", moved = false;
        if (!APL.sys.pref("aquaInDock") && BREW in pos && list.some(function (a) { return a.id === AQUA; })) {
            var brewAt = pos[BREW];
            pos[BREW] = AQUA in pos ? pos[AQUA] : 100000;
            pos[AQUA] = brewAt;
            moved = true;
        }
        // Only once: Stremio moves up into the dock, after AquaPlay (its widgets only show there)
        var STREMIO = "IkWsFHtOY9.Stremio", moveStremio = !APL.sys.pref("stremioInDock") && list.some(function (a) { return a.id === STREMIO; });
        if (moveStremio) pos[STREMIO] = (AQUA in pos ? pos[AQUA] : 0) + 0.5;
        // Known apps in their place; new apps at the end, as on tvOS.
        var ordered = list.map(function (a, i) { return { a: a, k: (a.id in pos) ? pos[a.id] : 100000 + i }; })
                          .sort(function (x, y) { return x.k - y.k; })
                          .map(function (x) { return x.a; });
        if (moved || moveStremio) APL.sys.setPref("appOrder", ordered.map(function (a) { return a.id; }));
        if (moved) APL.sys.setPref("aquaInDock", true);
        if (moveStremio) APL.sys.setPref("stremioInDock", true);
        return ordered;
    }
    function saveOrder() { APL.sys.setPref("appOrder", allApps.map(function (a) { return a.id; })); }

    /* ---------- Custom App Icons (choose from launcher or USB/storage) ---------- */

    var customIconsRaw = null, customIconsMap = null;



    /* ---------- "hold OK" menu (as on tvOS) ---------- */
    var PROTECTED = /^(vetrotvapp|Abrar\.|APLauncher\.|xvvl3S1bvH\.|com\.samsung\.|org\.tizen\.|samsung\.)/i;   // xvvl3S1bvH: TizenBrew



    /* After a folder change: the Home Screen follows, and the layout is kept. */

    /* Open an app as the Home Screen knows it (folder, App Switcher…). */





    /* Deletion through Vetro (it refuses system and protected apps), then
       a real check in the list of installed apps. */

    /* ---------- Edit Home Screen: the app jiggles, the arrows move it ---------- */
    var editing = null;





    /* Home button: closes whatever is open and goes back to the 1st app.
       Returns false if already on the Home Screen (2nd press = Control Center). */

    /* Open an app from elsewhere (a profile's recent apps) */

    /* Profile change: its layout and its hidden apps */
    APL.sys.profiles.onChange(function () {
        if (!defaultOrder.length) return;
        var keep = allApps;
        allApps = applySavedOrder(defaultOrder.filter(function (d) { return keep.indexOf(d) !== -1; }));
    });

    /* The list again, the focus kept: an input pinned or unpinned in Sources. */




    /* Appearance: light, dark, or following the sun (sunrise and sunset from the prayer times (France maths as fallback)). */
    function isNight(d) {
        /* v3.3.3: follows the real Sunrise and Maghrib of the chosen city (APL.prayer); the Paris maths below is only the fallback */
        try {
            var L = APL.prayer && APL.prayer.list ? APL.prayer.list() : null, sr = null, mg = null;
            (L || []).forEach(function (x) { if (x.key === "sunrise") sr = x.at; else if (x.key === "maghrib") mg = x.at; });
            if (sr && mg && sr < mg) return d < sr || d >= mg;
        } catch (e) {}
        /* v8.9.121: this fallback ran while the prayer times were still loading, and it used a fixed Paris latitude with a
           made-up longitude (2.35). On a TV in Egypt a start at 09:40 therefore came up dark and turned light a moment later
           when the real times arrived. The city's own latitude and longitude are there from the first moment. */
        var c = null;
        try { c = APL.prayer && APL.prayer.city ? APL.prayer.city() : null; } catch (eC) { c = null; }
        var day = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 86400000);
        var lat = ((c && c.lat) || 30.0444) * Math.PI / 180, lon = (c && c.lon) || 31.2357;
        var decl = 23.44 * Math.PI / 180 * Math.sin(2 * Math.PI * (284 + day) / 365);
        var half = Math.acos(-Math.tan(lat) * Math.tan(decl)) * 12 / Math.PI;
        var noon = 12 - d.getTimezoneOffset() / 60 - lon / 15, h = d.getHours() + d.getMinutes() / 60;
        if (!isFinite(half)) return false;                 /* polar day: the sun does not set */
        return h < noon - half || h > noon + half;
    }

    function applyTheme() {
        var a = APL.sys.pref("appearance");
        var light = a === "light" || (a === "auto" && !isNight(new Date()));
        document.body.classList.toggle("theme-light", light);
        if (APL.overlay) APL.overlay.setTheme(light);
        // Generated backgrounds exist for both themes: the other one, already made
    }

    /* Performance mode: no real-time blur or glass (which made the screen lag). */
    function applyPerf() {
        var light = APL.lightMode && APL.lightMode.on();
        document.body.classList.toggle("perf", light || !APL.sys.pref("visualEffects"));
        document.body.classList.toggle("rich-fx", !light && !!APL.sys.pref("richFx"));
    }


    /* Home button (sent here by Vetro): if already on the Home Screen for a while,
       another press opens / closes Control Center, like the TV button on Apple TV. */
    var lastShown = Date.now(), hiddenAt = 0;
    /* the alive heartbeat (system.js reads apl.alive to tell a power cut from a reload) */
    function beat(h) { try { global.localStorage.setItem("apl.alive", JSON.stringify({ t: Date.now(), h: h ? 1 : 0 })); } catch (e) {} }
    /* v8.9.121: how long the screen was off before this start, read BEFORE the first heartbeat overwrites it. system.js uses
       it to tell a power cut (put the picture mode back) from a reload or a short trip to an app (leave everything alone). */
    try {
        var alPrev = JSON.parse(global.localStorage.getItem("apl.alive") || "{}") || {};
        global.APL_START_GAP = alPrev.t ? Math.round((Date.now() - alPrev.t) / 1000) : -1;
    } catch (eGap) { global.APL_START_GAP = -1; }
    beat(false);
    setInterval(function () { if (!document.hidden) beat(false); }, 30000);
    document.addEventListener("visibilitychange", function () {
        // An app opens over the Home Screen: coming back, it is at rest again, not still in full screen
        if (document.hidden) { hiddenAt = Date.now(); beat(true); return; }
        lastShown = Date.now();
        beat(false);
    });
    var lastHome = 0;
    /* The native Control Center (overlay/) asks for a launcher page: Settings, Connection… */
    function requestedAction() {
        try {
            var data = global.tizen.application.getCurrentApplication().getRequestedAppControl().appControl.data || [];
            for (var i = 0; i < data.length; i++) if (data[i].key === "apl_action") return data[i].value[0];
        } catch (e) {}
        return "";
    }
    function runAction(action) {
        if (action === "boot") return;           // APL Boot putting the launcher on screen after a start-up: nothing to open
        /* 13 Dec 2026: the launcher's control centre is gone from Abrar (js/controlcenter.js removed), so
           the pause key has nothing to toggle and no panel to close. */
        if (action === "settings") APL.abrarSettings.open();
        else if (action === "connexions") APL.abrarSettings.open();
        else if (action.indexOf("open:") === 0) openById(action.substr(5));   // "Alexa, turn on…"
    }
    global.addEventListener("appcontrol", function () {
        var action = requestedAction();
        if (action) { lastShown = Date.now(); runAction(action); return; }
        lastHome = Date.now();
        if (!document.hidden && Date.now() - lastShown > 1500) {
            // Home from anywhere in the launcher (deep in Settings, full screen, Sources…): the Home Screen
            // at rest, on its first app
            if (APL.abrarHome && APL.abrarHome.open) APL.abrarHome.open();
        } else {
            lastShown = Date.now();
        }
    });

    APL.toast = function (m, info) { toast(m, info); };
    /* v8.7.92: a short tip for a new feature, shown only the first 3 times (key = a pref counter) */
    APL.tip = function (key, ar, en, delay) {
        var n = parseInt(APL.sys.pref(key), 10) || 0;
        if (n >= 3) return;
        APL.sys.setPref(key, n + 1);
        setTimeout(function () { toast(APL.lang === "ar" ? ar : (APL.tx ? APL.tx(en) : en), true); }, delay || 1800);
    };
    APL.allApps = function () { return allApps; };
    /* 13 Dec 2026: the goHome helper is gone. Its two callers were both in this file (the appcontrol Home key and
       the blue key) and they now open Abrar's own Home Screen directly; nothing outside this file used it. */
    function openById(id) {
        var i, a;
        for (i = 0; i < allApps.length; i++) if (allApps[i].id === id) { a = allApps[i]; break; }
        if (a && a.run) a.run();
    }

    /* Channel Up / Channel Down open Abrar Settings (Settings › Remote and Devices › Channel Up / Down).
       These keys are only seen if Samsung hands them to the app: on many screens the system keeps
       them for its own channel list, and then nothing happens. */
    var CH_UP = 427, CH_DOWN = 428;
    

    /* v1.2.92: Number keys 1-6 select the icons of the first row; the same number again opens the app.
       Only on the Home Screen at rest (no menu, box or page open). Settings > Home Screen > Number Keys. */
    

    /* Control Center / Samsung Home: Play/Pause or the red key (C on the keyboard in the PC preview). */
    APL.addHotkey(function (code) {
        var K = APL.KEY;
        /* Abrar: the Blue key brings you home, inside the app. Nothing here
           launches another app, opens the App Switcher or the Control Center. */
        if (code === K.BLUE) { if (APL.abrarHome && APL.abrarHome.open) APL.abrarHome.open(); return true; }
        return false;
    });

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
    else boot();

})(window);
