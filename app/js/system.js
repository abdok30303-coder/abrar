/* ============================================================
   system.js — Samsung hardware access + launcher preferences.

   APIs used (all available to a non-partner Tizen app):
     tizen.tvaudiocontrol      volume, mute, audio output format
     webapis.productinfo       model, firmware
     webapis.network           connection type, SSID, IP, MAC, DNS…
     tizen.systeminfo          storage, display, Tizen version
     tizen.tvinputdevice       Play/Pause, color and Info keys
   Remote keys, picture, Game Mode: root commands through Vetro
   (via the private bridge, bridge/service.js). Without Vetro, the local
   network remote (ws://127.0.0.1:8001) puts the screen to sleep: the first
   time, the screen asks whether to allow Abrar, which must be accepted.

   On PC (preview), everything is simulated and marked "(preview)".
   ============================================================ */
(function (global) {
    "use strict";

    var tz = global.tizen;
    var wa = global.webapis;
    var PREVIEW = !tz;
    var APL = global.APL;

    /* ---------- preferences (stored on the screen) ---------- */
    var DEFAULTS = {
        profileName: "",            // first name shown in Control Center (Settings)
        clock24: true,
        showHint: true,
        reduceMotion: false,
        bigText: false,             // v3.3.3
        highContrast: false,        // v3.3.3
        mihrabPan: false,           // v8.8.2: slow zoom/pan of the Living Mihrab picture, off by default (it used a whole CPU core)
        saverPan: false,            // v8.8.3: slow zoom/pan of the wallpaper/art screen saver, off by default (same whole-core animation the Mihrab had)
        ambientFx: false,           // v3.4.2: Living Mihrab motion (sky fade, adhan glow pulse)
        wallTint: false,            // v3.4.1: soft colour wash taken from the local wallpaper
        focusFx: false,             // v3.4.2: heavy feature, closed by default (was true) // v1.2.91: white ring + dimmed neighbours around the selected icon
        ringColour: "white",         // v1.2.92: focus ring colour: white | app | green
        ringSize: "medium",          // v1.2.92: focus ring thickness: thin | medium | thick
        keepHome: false,            // v8.9.98: Keep Home in memory: no nightly reload and no cache trimming while another app is in front (off by default: weak TV)
        softReload: true,           // v1.2.119: one page reload a day at 04:00 when the radio is stopped, no alert is near and nobody uses the screen
        nightDim: "off",            // v1.2.92: Night Dimming from this hour ("21", "22"...) until 6:00, or "off"
        numberKeys: true,           // v1.2.92: 1-6 jump to the dock icons
        qaPrayerWidget: true,       // v8.7.14: full prayer widget under the Quran listening player
        liteTimers: true,           // v8.7.13: Mihrab ambient jobs run on the shared timer and pause while the launcher is not in front
        autoPerf: false,            // v8.7.28: OFF by default (was on). v1.2.91: heavy effects off by themselves when the remote lags (js/smart-perf.js)
        dnd: false,
        sleepTimer: 0,              // minutes, 0 = off
        sleepAt: 0,                 // timestamp of the scheduled sleep
        screensaverDelay: 5,        // minutes, 0 = never
        screensaverStyle: "mihrab",    // v8.7.28: default is the Living Mihrab (was "wallpaper"). "wallpaper" (local pictures) | "mihrab" | "art" (app artwork) | "clock" | "dark"
        mihrabRadio: true,          // v8.7.28: in the Living Mihrab screen saver, OK starts / stops the radio (other keys leave the screen saver)
        mihrabShift: false,         // v8.7.71: the Living Mihrab's slow burn-in shift, off unless turned on
        screensaverClockMove: 0,    // minutes between two corners of the screen saver's clock, 0 = it stays put
        uiSounds: true,             // small navigation clicks, like on Apple TV
        hiddenApps: [],
        appOrder: [],
        sourceDevices: {},          // device chosen for each input (Sources screen)
        hdmiRemap: {},              // v1.2.103: remote button code -> HDMI number it opens (Remote Button Remapper); kept here, never sent to Vetro
        sourcePorts: null,          // the screen's HDMI ports, read through Vetro (sources.js)
        pinnedSources: [],          // inputs shown on the Home Screen as tiles (sources.js)
        autoUpdate: true,           // launcher updates from GitHub, on their own
        autoArt: false,             // kept for the original project only: online artwork is removed here
        appsPerRow: 6,              // dock and grid: 5, 6 or 7 (launcher.js sizes())
        searchHidden: false,        // Search also finds the hidden apps (search.js)
        shelfArt: "sheets",         // Top Shelf of apps without artwork: "sheets" | "logo" | "black" (genart.js, launcher.js)
        smartHubTileSet: false,     // the Smart Hub tile was hidden once in this profile (it starts hidden)
        radioFavs: [],              // v8.7.92: up to 3 favourite station ids, beside the original radio button
        fx_blur_bg: false,          // v8.7.92: heavy and optional: the Home Screen picture is shown blurred
        fx_aurora_glow: false,
        fx_dynamic_sky: false,
        fx_chamfer_glass: false,
        fx_royal_gilding: false,
        fx_living_mesh: false,
        fx_eastern_numerals: false,
        fx_cinematic_mihrab: false,
        fx_holographic_wisdom: false,
        fx_animated_weather: false,
        fx_spring_physics: false,
        fx_edge_vignette: false,
        fx_focus_shine: false,
        quran_audio_reciter: "Minshawy_Murattal_128kbps",
        quran_audio_reciter_mushaf: "Minshawy_Murattal_128kbps",   /* v8.9.9: the Mushaf page reciter, independent of the listening page */
        quran_audio_surah: 45,
        quran_audio_ayah: 17,
        quran_audio_mode: "continuous",
        quran_audio_volume: 1,
        quran_audio_tafsir: true,
        quran_audio_fav_reciters: ["Minshawy_Murattal_128kbps", "Husary_64kbps", "Abdul_Basit_Murattal_64kbps", "Alafasy_64kbps"],
        quran_night: false,         // v8.9.97: night listening mode on the Quran listening page (dimmed, warm text)
        quran_bg_playback: true,    // v8.9.96: Quran audio keeps playing when TV switches apps (default: on; the listening page has a switch)
        hubShelf: true,             // Top Shelf: the apps' own Smart Hub rows first (liveshelf.js)
        liveShelf: false,           // v3.4.2: heavy feature, closed by default (was true)   //   then the content of the moment (TMDB / YouTube…), then shelfArt
        qaDebug: "off",             // v8.9.92 diagnostic for the dark line under the listening-page widget: "off" | "outline" | "nofilter" | "plaintext" | "noocc" | "nobdf" | "noradius" | "nolayer" | "up10" | "noscale"
        windowBlur: true,           // v8.9.97: frosted blur behind the calculator and tool windows (apl-gbox); off = plain dark pane, lighter on the TV
        widgetGlass: "soft",        // v8.9.98 (his 52166685): "soft" (smoother frost, between frost and airy) is the default | "frost" (the 8.9.97 look) | "lite" | "airy" | "deep" | "clear" (no pane layers)
        visualEffects: true,        // v8.7.28: blur / glass: ON by default (was off)
        richFx: true,               // v8.7.28: Enhanced glass blur and motion: ON by default (was off)
        cleanFrameBackdrops: false, // a poster only where an app shows nothing of its own (app-art.js)
        gameWanted: false,          // Game Mode requested (applied when switching to an input)
        ccHintCount: 0,             // number of times the Control Center tip has been shown
        appearance: "dark",         // "dark" | "light" | "auto" (follows the sun)
        folders: [],                // Home Screen folders: { id, name, apps: [ids] }
        aerialHidden: [],           // themes and places hidden from the Aerial screen saver
        bgMotion: false,            // slow background motion: costs more than one CPU core when idle
        homeReturn: true,           // when an app closes: the launcher rather than the Samsung home
        alexaBridge: true,          // the Echo Dot can open apps (overlay/Alexa.cs)
        servicesCut: {},            // blocked Samsung services and their original settings (services.js)
        bootCleanup: true,          // once per power-on: closes what Samsung opens on its own
        homeAppSaved: null,         // { home, autostart } before "Start on Abrar", put back when it is turned off
        idleClose: true,            // an app left in the background for 10 min is closed (overlay/IdleApps.cs)
        pauseKey: "samsunghome",    // ⏯ on the remote: "samsunghome" | "controlcenter" | "playpause"
        language: "auto",           // "auto" (screen language) | "ar" | "en": read at start-up by i18n.js

        /* ---- this build (Abrar — Egypt) ---- */
        clockFormat: "12",          // "12" (with AM/PM, ص/م) | "24": the Home Screen clock (launcher.js startClock)
        digitStyle: "arabic",         // v1.2.97: "west" (1 2 3) | "arabic" (١ ٢ ٣): prayer widget, clock, weather, in Arabic only (i18n.js)
        homeDate: "full",           // the date beside the clock: "full" (Gregorian + Hijri) | "greg" | "off" (js/home-clock.js)
        secondClock: "off",         // "off" or the key of a country in js/home-clock.js: its time across the card
        statsOrder: true,           // rows below the dock sorted by how often the app is opened from APL (launch-stats.js)
        lightMode: false,           // fewer background jobs (light-mode.js)
        diagGlitch: false,          // v8.9.119: the glitch diagnosis in js/timers.js writes to the Error Log (off by default)
        wallpapers: true,           // the six local photographs behind the Home Screen (home-wallpapers.js)
        wallpaperEvery: 5,          // minutes between two photographs
        wallpaperSource: "local",   // v1.2.108: "local" | "mixed" | "online": online = family-friendly daily collections (home-wallpapers.js)
        wallpaperPick: "",          // v8.7.92: "" = rotate | packaged file | "custom" (wallpaperUrl)
        wallpaperUrl: "",           // v8.7.92: https link of the user's own picture
        onlineWallpaperSource: "both", // "both" | "bing" | "nasa"
        onlineIcons: false,         // v1.2.108: real icons from the App Store catalogue for apps with no tile of their own (autoart.js)
        prayerCity: "cairo",       // key in js/cities.js (prayer.js)
        prayerAuto: false,          // v8.7.28: OFF by default (opt-in). v8.7.27: the city is found from the screen's settings and the Internet address (js/auto-location.js); choosing a city by hand turns it off
        hijriOffset: 0,             // v8.7.31: had no default, so the Hijri Date Adjustment row showed "undefined"
        hijriSource: "auto",        // v8.7.27: "auto" (by the country of the city) | "egypt" | "HJCoSA" | "UAQ" | "DIYANET" (js/islamic.js, js/prayer.js)
        hijriCountry: "auto",       // v8.7.50: whose announcements set Ramadan and the Eids: "auto" (Egypt for the Egyptian calendar, else the city's country) or a country code
        hijriFeedStamp: 0,          // v8.7.50: changes when new announced dates arrive online (js/islamic.js)
        hijriFixBase: {},           // v8.7.52: the automatic start of each corrected month when it was corrected (js/islamic.js setFix); a manual correction wins over online dates
        hijriFix: {},               // v8.7.27: Ramadan / Eid corrected by hand: { "1448-9": 1 } = month 9 of 1448 starts 1 day later (js/islamic.js setFix)
        prayerAlerts: true,         // a short spoken alert at each prayer time
        prayerAlertVolume: 0.92,
        prayerWidgetShow: "occ",    // v7.2.1/v8.5.0: "occ" | "ayah" | "tafsir" | "hekam" | "pers"
        ramadanWidget: true,        // v8.7.40: the Ramadan widget (crescent / lantern, duas, tips) on the Home Screen, shown by itself in Ramadan only
        ramadanDeco: true,          // v8.7.76: the Ramadan decorations (bunting, lanterns, crescent in the wisdom window); independent of the mode
        eidFireworks: true,         // v8.7.76: the Eid fireworks; independent of the mode
        ramadanWidgetPreview: 0,    // v8.7.40: 0 = off | 1 | 12 | 27: shows the widget as if it were that day of Ramadan, to look at it outside Ramadan
        hekamWidget: true,          // v8.7.28: ON by default (was off). v8.5.0: separate Home Screen widget for Hekam, rotating every 5 min
        hekamPos: "top-right",      // v8.5.0: "top-right" | "top-center" | "top-left" | "bottom-right" | "bottom-center" | "bottom-left" | "inline"
        hekamScale: 150,            // v8.5.0: 100 | 125 | 150 | 175 | 200
        personalRemindDays: 3,      // v8.1.0: toast days before a personal occasion: 0 (off) | 1 | 3 | 7
        prayerWidgetFull: false,    // v7.1.1: Home Screen: the prayer widget across the whole screen above the apps row, with the next four occasions, tasks and weather
        prayerWidgetScale: 75,      // v8.9.89: default 175% (was 0 = 100%). v1.2.105: Home Screen prayer widget, % bigger than its v1.2.104 size: 0 | 25 | 50 | 75 | 100 | 150 | 200
        radioHandoff: true,         // v7.2.0: if the AVPlay radio is cut while another app/HDMI is in front, the background player carries it on
        radioBackground: true,      // v7.0.8: on by default: the AVPlay radio keeps going when another app or an HDMI input is in front (Settings > Accessibility)
        mushafNightColor: "mauve", // v8.7.79: "default" | "mauve": the Quran text colour in the Mushaf Night look
        uiTextColor: "auto",     // v8.7.77: "default" | "violetpink" (the purple-pink gradient for the main launcher texts)
        uiFont: "default",          // v7.0.8: "default" | "tahoma" | "naskh" | "kufi" | "serif" | "apl" (css/custom.css, js/safe-mode.js)
        uiAccent: "green",          // v8.9.98 (his 52131433): "green" | "gold" | "blue" launcher accent (css/custom.css vars, js/safe-mode.js)
        radioDuringAlert: true,     // pause the radio while a prayer alert plays, then resume
        radioStation: "",           // v8.7.65: id of a station from js/radio-stations.js; empty = Cairo
        radioUrl: "",               // empty: the station of js/site-config.js
        weatherPlace: "cairo",     // key in js/cities.js (weather.js)
        channelKeys: true,          // Channel Up / Down opens APL Settings (the Home key stays with Samsung)
        systemFilter: true,         // hide Samsung services and plugins that look like apps (apps.js)
        shownSystemApps: [],        // the ones brought back from Settings › Apps › System Components
        autoBackup: true,           // a daily snapshot of the settings and the app order (backup.js)
        showNextTask: true,         // show remaining time until next task on the Home Screen (tasks.js)
        showEmptyTaskHint: true,    // show compact Tasks status line when no upcoming task is scheduled
        taskAlerts: true,           // play background/foreground alert when a scheduled task is due
        pictureKept: false,         // v8.9.121: put the picture mode back once after a power cut (off by default)
        pictureWanted: 0,           // kept for rememberPicture; the screen's picture mode is not reachable without root
        vetroNotices: true          // v1.2.85: short on-screen notice when Vetro stops answering / is back (vetro-watch.js)
    };
    /* OLED panels, told by the model the screen reports: the S8x / S9x TVs from 2022 on, whatever the
       region letters (QE55S95BATXXU, QN65S90FAEXZA, KQ65SD95AFXKR…), and the Odyssey OLED monitors with
       Smart TV, whose code has an S where the Neo (mini LED) ones have an N (LS49CG954SUXEN, LS34BG850SNXGO,
       LS32DG802SUXEN). A still picture can mark them, so the screen saver's clock moves there unless the
       viewer chose otherwise (Settings › Screen Saver › Move the Clock). PC preview: ?oled. */
    var OLED_RE = /^[A-Z]{2}\d{2}S[A-Z]?[89]\d|^LS\d{2}[A-Z]G[689]\d{2}S/;
    var OLED = PREVIEW ? /[?&]oled\b/.test(global.location.search)
        : OLED_RE.test(String((function () { try { return wa.productinfo.getRealModel(); } catch (e) { return ""; } })() || "").toUpperCase());
    if (OLED) DEFAULTS.screensaverClockMove = 2;
    /* Screen settings (shared) and the settings of each profile in the household:
       Home Screen layout, hidden apps, preferences, recent apps. */
    /* v8.9.108 (audit B22): the text size belongs to the person, not the household - each profile keeps its own. */
    var PROFILE_KEYS = { fontScale: 1, bigText: 1, hiddenApps: 1, appOrder: 1, clock24: 1, showHint: 1, reduceMotion: 1, dnd: 1,
                         uiSounds: 1, screensaverStyle: 1, screensaverDelay: 1, screensaverClockMove: 1, mihrabShift: 1, liveShelf: 1, hubShelf: 1, recentApps: 1,
                         appearance: 1, folders: 1, aerialHidden: 1, smartHubTileSet: 1 };
    DEFAULTS.recentApps = [];
    var COLORS = ["#ff9f0a", "#30d158", "#0a84ff", "#bf5af2", "#ff375f", "#64d2ff", "#ffd60a", "#ac8e68"];
    /* v8.9.108 (audit B29): a damaged settings file used to fall back to the defaults in silence, so the viewer's
       choices disappeared with no word. Keep the damaged copy and record it, so the Home Screen can say so once. */
    var loadFailures = [];
    function load(k, fallback) {
        var raw = null;
        try { raw = global.localStorage.getItem(k); } catch (e) { return fallback; }
        if (raw === null || raw === "") return fallback;
        try {
            var v = JSON.parse(raw);
            return v || fallback;
        } catch (e2) {
            if (loadFailures.indexOf(k) === -1) loadFailures.push(k);
            try { global.localStorage.setItem(k + ".bad." + Date.now(), raw); } catch (e3) {}
            return fallback;
        }
    }
    /* v1.41: a save that fails used to vanish. The settings were then lost at the next start with nothing
       said anywhere. The error log keeps it, and one flag tells Settings that storage is full. */
    var storageFull = false;
    function save(k, v) {
        try { global.localStorage.setItem(k, JSON.stringify(v)); }
        catch (e) {
            storageFull = true;
            try { if (global.APL_ERRLOG && global.APL_ERRLOG.push) global.APL_ERRLOG.push("storage", "save failed: " + k, ""); } catch (e2) {}
        }
    }

    var prefs = load("apl.prefs", {});
    /* v8.9.89: one time, the Home Screen prayer widget goes to 175% on this device (prayerWidgetScale 75). The flag lives in the prefs themselves, so it is applied once; after that every size stays his to choose and nothing forces it again. */
    if (!prefs.migPws175) { prefs.migPws175 = 1; prefs.prayerWidgetScale = 75; try { save("apl.prefs", prefs); } catch (eMig) {} }
    var household = load("apl.profiles", null);
    if (!household || !household.list || !household.list.length) {
        // First launch with profiles: the current settings become those of the first profile
        household = { current: "p1", list: [{ id: "p1", name: prefs.profileName || APL.t("Me"), color: COLORS[2] }] };
        var first = {};
        Object.keys(PROFILE_KEYS).forEach(function (k) { if (k in prefs) first[k] = prefs[k]; });
        save("apl.prefs.p1", first);
        save("apl.profiles", household);
    }
    var pprefs = load("apl.prefs." + household.current, {});
    // Up to 1.0.19, Otherwise also had App Colors (now Large Logo) and the APL wallpaper (now Black)
    var OLD_ART = { colors: "logo", wallpaper: "black", all: "black" };
    if (OLD_ART[prefs.shelfArt]) { prefs.shelfArt = OLD_ART[prefs.shelfArt]; save("apl.prefs", prefs); }
    // Up to 1.0.14, "App Backgrounds" off (per profile) gave a plain dark Top Shelf: now shelfArt "black"
    household.list.forEach(function (p) {
        var pp = p.id === household.current ? pprefs : load("apl.prefs." + p.id, {});
        if (!("appBackgrounds" in pp)) return;
        if (pp.appBackgrounds === false && p.id === household.current) { prefs.shelfArt = "black"; save("apl.prefs", prefs); }
        delete pp.appBackgrounds;
        save("apl.prefs." + p.id, pp);
    });

    /* v8.9.97: the Quran recitation speed feature was removed: drop its saved value */
    if ("quran_audio_speed" in prefs) { delete prefs.quran_audio_speed; save("apl.prefs", prefs); }
    household.list.forEach(function (p) {
        var pp = p.id === household.current ? pprefs : load("apl.prefs." + p.id, {});
        if ("quran_audio_speed" in pp) { delete pp.quran_audio_speed; save("apl.prefs." + p.id, pp); }
    });

    /* v8.9.121: Dark is the default look. A screen left on "Automatic" used to turn light by itself at sunrise, which is the
       white Settings screen seen on the TV. One time, a saved "auto" becomes "dark"; the flag lives in each profile's own prefs,
       so a viewer who picks Automatic himself after that keeps it. Light and Automatic stay in the list for whoever wants them. */
    household.list.forEach(function (p) {
        var dpp = p.id === household.current ? pprefs : load("apl.prefs." + p.id, {});
        if (dpp.migDarkDefault) return;
        dpp.migDarkDefault = 1;
        if (dpp.appearance === "auto") dpp.appearance = "dark";
        save("apl.prefs." + p.id, dpp);
    });

    function currentProfile() {
        for (var i = 0; i < household.list.length; i++) if (household.list[i].id === household.current) return household.list[i];
        return household.list[0];
    }
    function pref(k) {
        if (k === "profileName") return currentProfile().name;
        var src = PROFILE_KEYS[k] ? pprefs : prefs;
        if (k in src) return src[k];
        /* v1.41: French reads the clock in 24 hours («12:14», not «12:14 PM»). A choice the user
           made still wins, because it is stored and read above. */
        if (k === "clockFormat" && APL.lang === "fr") return "24";
        return DEFAULTS[k];
    }
    function setPref(k, v) {
        if (k === "profileName") { currentProfile().name = v; save("apl.profiles", household); }
        else if (PROFILE_KEYS[k]) { pprefs[k] = v; save("apl.prefs." + household.current, pprefs); }
        else { prefs[k] = v; save("apl.prefs", prefs); }
        (listeners[k] || []).forEach(function (fn) { fn(v); });
    }
    var listeners = {};
    function onPref(k, fn) { (listeners[k] = listeners[k] || []).push(fn); }

    /* Is Vetro on the screen at all (vetrotvapp.app, vetrotvapp.svc)? Installed from Apps2Samsung's TV-Store
       without root (a Q72D on Reddit), the Home key stays Samsung's: Return to the Launcher, which needs no
       Vetro, then replaced Samsung's home as soon as Home showed it, with no way back to Samsung's menus. Without
       Vetro it is off unless chosen, and the settings that need Vetro say so (settings.js). Asked again at every
       start; any doubt (the list can't be read) counts as Vetro there, so nothing changes. */
    var noVetro = false;
    function markNoVetro() {
        if (noVetro) return;
        noVetro = true;
        var before = pref("homeReturn");
        DEFAULTS.homeReturn = false;
        if (pref("homeReturn") !== before) (listeners.homeReturn || []).forEach(function (fn) { fn(false); });
    }
    /* v1.1.4: Vetro answering on its port is proof it is on the screen, whatever the app list said (its id or name
       can differ from the usual one). The "Needs Vetro" marks then go away and Home returns to the launcher again. */
    function clearNoVetro() {
        if (!noVetro) return;
        noVetro = false;
        var before = pref("homeReturn");
        DEFAULTS.homeReturn = true;
        if (pref("homeReturn") !== before) (listeners.homeReturn || []).forEach(function (fn) { fn(true); });
    }
    function detectVetro() {
        /* Abrar: a store app. There is no Vetro, no root and no bridge on the screen it runs on,
           so the screen is always "without Vetro" and every root-only row and path stays off. */
        markNoVetro();
    }
    detectVetro();

    /* ---------- profiles ---------- */
    var profileListeners = [];
    var profiles = {
        list: function () { return household.list.slice(); },
        current: currentProfile,
        colors: COLORS,
        switchTo: function (id) {
            if (id === household.current) return;
            /* v1.99.0 child profile: no switching out of it, except profiles.exitKid() (3 s hold on the Mute key) */
            var cpk = currentProfile();
            if (cpk && cpk.kid && !profiles._exiting) { try { if (global.APL && global.APL.toast) global.APL.toast(global.APL.t("Child profile is locked"), true); } catch (e) {} return; }
            var tgk = household.list.filter(function (p) { return p.id === id; })[0];
            if (tgk && tgk.kid && cpk && !cpk.kid) household.lastAdult = cpk.id;
            household.current = id;
            save("apl.profiles", household);
            pprefs = load("apl.prefs." + id, {});
            Object.keys(PROFILE_KEYS).forEach(function (k) { (listeners[k] || []).forEach(function (fn) { fn(pref(k)); }); });
            profileListeners.forEach(function (fn) { fn(currentProfile()); });
        },
        add: function (name) {
            var n = 1, id;
            do { id = "p" + (++n); } while (household.list.some(function (p) { return p.id === id; }));
            var p = { id: id, name: name || APL.t("Profile {n}", { n: household.list.length + 1 }), color: COLORS[household.list.length % COLORS.length] };
            household.list.push(p);
            save("apl.profiles", household);
            return p;
        },
        update: function (id, fields) {
            var cpu = currentProfile();
            if (cpu && cpu.kid && !profiles._exiting) return;       // v1.99.0: no editing while the child profile is active
            household.list.forEach(function (p) { if (p.id === id) Object.keys(fields).forEach(function (k) { p[k] = fields[k]; }); });
            save("apl.profiles", household);
            profileListeners.forEach(function (fn) { fn(currentProfile()); });
        },
        remove: function (id) {
            if (household.list.length < 2) return false;
            var cpr = currentProfile();
            if (cpr && cpr.kid && !profiles._exiting) return false;  // v1.99.0
            household.list = household.list.filter(function (p) { return p.id !== id; });
            try { global.localStorage.removeItem("apl.prefs." + id); } catch (e) {}
            if (household.current === id) profiles.switchTo(household.list[0].id);
            save("apl.profiles", household);
            return true;
        },
        onChange: function (fn) { profileListeners.push(fn); },
        /* v1.99.0 child profile */
        isKid: function () { var c = currentProfile(); return !!(c && c.kid); },
        exitKid: function () {
            var c = currentProfile();
            if (!c || !c.kid) return false;
            var target = household.list.filter(function (p) { return p.id === household.lastAdult && !p.kid; })[0] ||
                         household.list.filter(function (p) { return !p.kid; })[0];
            profiles._exiting = true;
            try {
                if (target) profiles.switchTo(target.id);
                else profiles.update(c.id, { kid: false });
            } finally { profiles._exiting = false; }
            return true;
        },
        /* History: the last apps opened by this profile */
        noteLaunch: function (appId) {
            var r = (pref("recentApps") || []).filter(function (x) { return x !== appId; });
            r.unshift(appId);
            setPref("recentApps", r.slice(0, 12));
        }
    };

    function safe(fn, fallback) { try { var v = fn(); return (v === undefined || v === null || v === "") ? fallback : v; } catch (e) { return fallback; } }

    /* ---------- sound ---------- */
    var mock = { volume: 18, mute: false };
    var audio = {
        getVolume: function () { return PREVIEW ? mock.volume : safe(function () { return tz.tvaudiocontrol.getVolume(); }, 0); },
        setVolume: function (v) {
            v = Math.max(0, Math.min(100, Math.round(v)));
            if (PREVIEW) { mock.volume = v; return v; }
            safe(function () { tz.tvaudiocontrol.setVolume(v); });
            return audio.getVolume();
        },
        isMute: function () { return PREVIEW ? mock.mute : safe(function () { return tz.tvaudiocontrol.isMute(); }, false); },
        setMute: function (m) { if (PREVIEW) mock.mute = m; else safe(function () { tz.tvaudiocontrol.setMute(m); }); },
        outputMode: function () {
            var m = PREVIEW ? "PCM" : safe(function () { return tz.tvaudiocontrol.getOutputMode(); }, "—");
            return { PCM: "PCM", DOLBY: "Dolby Digital", DTS: "DTS", AAC: "AAC", DOLBY_DIGITAL_PLUS: "Dolby Digital+" }[m] || m;
        }
    };

    /* ---------- network ---------- */
    function network() {
        if (PREVIEW) return { connected: true, type: "Wi-Fi", ssid: APL.t("Livebox-(preview)"), signal: 4, ip: "192.168.1.50", mac: "XX:XX:XX:XX:XX:XX", gateway: "192.168.1.1", dns: "192.168.1.1" };
        var n = wa && wa.network;
        var t = safe(function () { return n.getActiveConnectionType(); }, -1);
        var type = { 0: APL.t("Disconnected"), 1: "Wi-Fi", 2: "Ethernet", 3: "Mobile" }[t] || APL.t("Unknown");
        return {
            connected: t > 0,
            type: type,
            ssid: t === 1 ? safe(function () { return n.getWiFiSsid(); }, "—") : "—",
            signal: t === 1 ? safe(function () { return n.getWiFiSignalStrengthLevel(); }, 0) : 0,
            ip: safe(function () { return n.getIp(); }, "—"),
            mac: safe(function () { return n.getMac(); }, "—"),
            gateway: safe(function () { return n.getGateway(); }, "—"),
            dns: safe(function () { return n.getDns(); }, "—")
        };
    }

    /* ---------- device ---------- */
    function product() {
        if (PREVIEW) return { model: "LS32CM801UUXEN", name: APL.t("Smart Monitor M8 (preview)"), firmware: "T-PTMLCWWC-0090", tizen: "9.0" };
        var p = wa && wa.productinfo;
        return {
            model: safe(function () { return p.getRealModel(); }, safe(function () { return p.getModel(); }, "—")),
            name: safe(function () { return p.getModel(); }, APL.t("Samsung screen")),
            firmware: safe(function () { return p.getFirmware(); }, "—"),
            tizen: safe(function () { return tz.systeminfo.getCapability("http://tizen.org/feature/platform.version"); }, "—")
        };
    }

    /* Apps are drawn in 1920 × 1080 (the screen offers them no other mode), while the panel and
       the videos can be 4K or 8K: both are shown. */
    function display() {
        return new Promise(function (resolve) {
            if (PREVIEW) return resolve(APL.t("3840 × 2160 (preview)"));
            var p = wa && wa.productinfo;
            var panel = safe(function () { return p.is8KPanelSupported() ? "7680 × 4320" : ""; }, "") ||
                        safe(function () { return p.isUdPanelSupported() ? "3840 × 2160" : ""; }, "");
            try {
                tz.systeminfo.getPropertyValue("DISPLAY", function (d) {
                    var ui = d.resolutionWidth + " × " + d.resolutionHeight;
                    resolve(panel && panel !== ui ? APL.t("{panel} (interface {ui})", { panel: panel, ui: ui }) : ui);
                }, function () { resolve(panel || "—"); });
            } catch (e) { resolve(panel || "—"); }
        });
    }

    function gb(bytes) { var n = (bytes / 1e9).toFixed(1); return APL.t("{n} GB", { n: n }); }
    function storage() {
        return new Promise(function (resolve) {
            if (PREVIEW) return resolve(APL.t("4.1 GB free of 8.0 GB (preview)"));
            try {
                tz.systeminfo.getPropertyValue("STORAGE", function (s) {
                    var u = (s.units || [])[0];
                    resolve(u ? APL.t("{free} free of {total}", { free: gb(u.availableCapacity), total: gb(u.capacity) }) : "—");
                }, function () { resolve("—"); });
            } catch (e) { resolve("—"); }
        });
    }

    function hdr() {
        if (PREVIEW) return APL.t("Supported");
        return safe(function () { return wa.avinfo.isHdrTvSupport() ? APL.t("Supported") : APL.t("Not supported"); }, "—");
    }

    /* ---------- remote keys ----------
       Simulated by Vetro, as root (/usr/bin/input_keyevent, like Vetro's
       launcher). Samsung's network remote (WebSocket 8001/8002) does not answer
       on every screen: it is now only a fallback, without Vetro. */
    var XKEYS = { KEY_MENU: "XF86Menu", KEY_POWER: "XF86PowerOff", KEY_SOURCE: "XF86Display", KEY_HOME: "XF86Home",
                  KEY_RETURN: "XF86Back", KEY_EXIT: "XF86Exit", KEY_INFO: "XF86Info" };
    function remoteKey(key) {
        /* The screen's own remote API, the same route Samsung's phone app uses: no root, no shell. */
        if (PREVIEW) return Promise.reject(new Error(APL.t("PC preview: {key} not sent", { key: key })));
        var x = XKEYS[key] || key;
        if (!/^[A-Za-z0-9]+$/.test(x)) return Promise.reject(new Error(APL.t("Unknown key: {key}", { key: key })));
        return wsRemoteKey(key);
    }

    /* Fallback without Vetro: Samsung's network remote. */
    var TOKEN_KEY = "apl.remoteToken";
    function wsRemoteKey(key) {
        return new Promise(function (resolve, reject) {
            var name = global.btoa("Abrar");
            var token = "";
            try { token = global.localStorage.getItem(TOKEN_KEY) || ""; } catch (e) {}
            var urls = [
                "ws://127.0.0.1:8001/api/v2/channels/samsung.remote.control?name=" + name,
                "wss://127.0.0.1:8002/api/v2/channels/samsung.remote.control?name=" + name + (token ? "&token=" + token : "")
            ];
            (function attempt(i) {
                if (i >= urls.length) { reject(new Error(APL.t("Vetro is not responding (open Vetro once on the screen)"))); return; }
                var done = false, ws;
                var timer = setTimeout(function () { if (!done) { done = true; try { ws.close(); } catch (e) {} attempt(i + 1); } }, 5000);
                try { ws = new global.WebSocket(urls[i]); } catch (e) { clearTimeout(timer); attempt(i + 1); return; }
                ws.onmessage = function (m) {
                    var d = {};
                    try { d = JSON.parse(m.data); } catch (e) {}
                    if (d.event === "ms.channel.connect") {
                        if (d.data && d.data.token) { try { global.localStorage.setItem(TOKEN_KEY, d.data.token); } catch (e) {} }
                        ws.send(JSON.stringify({ method: "ms.remote.control", params: {
                            Cmd: "Click", DataOfCmd: key, Option: "false", TypeOfRemote: "SendRemoteKey" } }));
                        done = true; clearTimeout(timer);
                        setTimeout(function () { try { ws.close(); } catch (e) {} resolve(); }, 400);
                    } else if (d.event === "ms.channel.unauthorized") {
                        done = true; clearTimeout(timer); reject(new Error(APL.t("Access denied on the screen")));
                    }
                };
                ws.onerror = function () { if (!done) { done = true; clearTimeout(timer); attempt(i + 1); } };
            })(0);
        });
    }

    /* Opens Samsung's Settings menu, for the settings the launcher does not handle itself. */
    /* ---------- remote keys ----------
       Abrar must register the keys it wants the remote to deliver: an unregistered key never reaches the app. */
    /* Abrar does not read the screen's other apps and does not touch them. */
    function runningApps() { return Promise.reject(new Error(APL.t("Unavailable"))); }

    function registerKeys() {
        if (!tz || !tz.tvinputdevice) return;
        try {
            var all = tz.tvinputdevice.getSupportedKeys && tz.tvinputdevice.getSupportedKeys();
            if (Array.isArray(all)) {
                all.forEach(function (k) {
                    var nm = k && k.name;
                    if (nm && nm !== "VolumeUp" && nm !== "VolumeDown" && nm !== "VolumeMute" && nm !== "Power") {
                        try { tz.tvinputdevice.registerKey(nm); } catch (e) {}
                    }
                });
            }
        } catch (e) {}
        [
            "MediaPlayPause", "MediaPlay", "MediaPause", "MediaStop", "MediaFastForward", "MediaRewind",
            "ColorF0Red", "ColorF1Green", "ColorF2Yellow", "ColorF3Blue",
            "Info", "ChannelUp", "ChannelDown", "Search", "Guide", "Exit", "Extra", "Apps",
            "PreviousChannel", "Caption", "E-Manual", "PictureMode",
            "Shahid", "Netflix", "PrimeVideo", "DisneyPlus", "TVPlus", "YouTube"
        ].forEach(function (k) {
            try { tz.tvinputdevice.registerKey(k); } catch (e) {}
        });
    }

    function sleepNow() { return remoteKey("KEY_POWER"); }

    /* Abrar does not switch the screen to another input and does not launch anything: the platform
       app-control that did it is gone with the privilege it needed. After the adhan the card just closes. */

    /* Root command on the screen, through Vetro and the bridge. No backslashes in commands: Vetro doubles them. */
    function refuseShell() {
        /* Abrar runs no shell command: there is no root on this screen and the store build has none.
           Kept as a name so the modules that used to ask for one get a plain refusal. */
        return Promise.reject(new Error(APL.t("Unavailable")));
    }

    /* v8.9.121: the TV's web engine leaves its picture/media scratch files (/tmp/WebMedia-*) behind when an app stops badly, and on
       a small-memory screen they pile up in RAM. A launcher start leaves a marker file; 90 s later only regular files named
       WebMedia-* that are OLDER than that marker AND untouched for 30 minutes are removed, so nothing a running app is using is
       taken. Nothing else in /tmp is named. Needs Vetro; never runs in the PC preview; gives up after 5 tries. Off with the pref
       cleanTmpPictures = false. */
    var CLEAN_MARK = "/tmp/apl-launcher-started";
    function cleanLeftPicturesCmd() {
        /* no marker, no delete. One pass: file names are read line by line (spaces are safe), and the number printed is the number really removed. */
        return "[ -f " + CLEAN_MARK + " ] || { echo 0; exit 0; }; " +
            "find /tmp -maxdepth 1 -name 'WebMedia-*' -type f ! -newer " + CLEAN_MARK + " -mmin +30 | " +
            "while IFS= read -r x; do rm -f \"$x\" && echo d; done | wc -l";
    }
    var cleanBusy = false;

    /* v8.9.99: the start-up clean-up is for a DEAD player only. The background daemon plays the radio as
       "gst-launch-1.0 -q playbin uri=<station url>", and the station addresses contain radio/quran, so the
       pkill below used to kill a radio the user had running in the background on every reload or return
       from HDMI. When the radio is wanted or the daemon says it is playing, nothing is touched: not the
       player, not the pipe or pid files it is using. */
    function radioShouldKeepRunning() {
        try {
            if (APL.radio && APL.radio.wanted && APL.radio.wanted()) return true;
        } catch (e) {}
        try {
            var st = APL.bgAudio && APL.bgAudio.state && APL.bgAudio.state();
            if (st && (st.playing || st.starting || st.paused)) return true;
        } catch (e) {}
        return false;
    }

    /* ---------- picture and Game Mode: the screen's AV service (D-Bus) ----------
       Answers look like "ii <value> <code>", with code 0 when all is well. */
    var AVOC = "busctl --system call org.tizen.tv.avoc /org/tizen/tv/avoc org.tizen.tv.avoc.AvOutputControl ";
    var PICTURE = [
        { id: "backlight", get: "GetBacklight i 0", set: "SetBacklight ii", min: 0, max: 50 },
        { id: "contrast", get: "GetContrast i 0", set: "SetContrast yi", min: 0, max: 50 },
        { id: "sharpness", get: "GetSharpness i 0", set: "SetSharpness yi", min: 0, max: 20 },
        { id: "color", get: "GetColorStrength i 0", set: "SetColorStrength yi", min: 0, max: 50 },
        { id: "pictureMode", get: "GetPictureMode i 0", set: "SetPictureMode ii", coded: true }
    ];
    /* Modes in this screen's Samsung list, noted on the M8 (Game Mode forces another one). */
    var PICTURE_MODES = [[65536, APL.t("Dynamic")], [65537, "Standard"], [65552, APL.t("Eco")], [65538, APL.t("Movie")]];
    var GAME_PICTURE = 458769;
    function pictureModeName(v) {
        if (v === GAME_PICTURE) return APL.t("Game");
        for (var i = 0; i < PICTURE_MODES.length; i++) if (PICTURE_MODES[i][0] === v) return PICTURE_MODES[i][1];
        return APL.t("Automatic");
    }
    function answerValue(line) { return parseInt(String(line || "").trim().split(/\s+/)[1], 10); }

    var MOCK_TV = [
        { id: "backlight", writable: true, value: 32, min: 0, max: 50 },
        { id: "contrast", writable: true, value: 45, min: 0, max: 50 },
        { id: "sharpness", writable: true, value: 10, min: 0, max: 20 },
        { id: "color", writable: true, value: 25, min: 0, max: 50 },
        { id: "pictureMode", writable: true, value: 65537, coded: true }
    ];
    var tvCache = null, tvAt = 0, tvPending = null;
    /* Writes a value and reads it back: the value read back is what counts. The last argument is 1:
       the screen saves the value (with 0, it applies but the screen forgets it in under a second). */
    /* On the M8, Standard has its backlight and contrast at 0 (black picture, unreadable menus):
       in that case a mode takes over the values of the mode being left. */
    /* v8.9.121: a power cut at the wall brings the screen back on Dynamic, whatever the viewer had chosen. With Settings >
       Picture > Keep Picture Mode on (off by default) the mode the viewer last had is put back ONCE, at the first start after
       a real gap. Never in Game Mode (the input's own mode is the screen's business), never twice in one start, and a screen
       that refuses is left alone: best effort, not an enforcement. */
    function rememberPicture(v) {
        try { if (typeof v === "number" && v > 0 && v !== GAME_PICTURE) { prefs.pictureWanted = v; save("apl.prefs", prefs); } } catch (e) {}
    }
    var pictureTried = false;
   /* v8.9.121: after the boot clean-up burst, not on top of it */

    /* Game Mode: the screen accepts it once an input (HDMI, USB-C) has been shown since
       power-on. Before that, the request is held (gameWanted) and sent when switching to an input. */
        /* Game Mode is the screen's own picture setting: it needs root, so Abrar answers "Unavailable"
       instead of pretending. applyOnInput stays a no-op for the input path that calls it. */
    var game = {
        get: function () { return Promise.reject(new Error(APL.t("Unavailable"))); },
        set: function () { return Promise.reject(new Error(APL.t("Unavailable"))); },
        applyOnInput: function () { return Promise.resolve(); }
    };
    /* The screen's other settings: AV service (D-Bus) or vconf, read and written directly, as
       above. All tried on the M8: write, read back, restore. "--": negative values.
       V = the value. No backslashes: Vetro doubles them. */
    var NATIVE = {
        tint:       { get: "GetColorTint i 0", set: "SetColorTint yi -- V 1", min: 0, max: 30 },
        shadow:     { get: "GetBrightness i 0", set: "SetBrightness ii -- V 1", min: -5, max: 5 },
        gamma:      { get: "GetGamma i 0", set: "SetGamma ii -- V 1", min: -3, max: 3 },
        blur:       { get: "GetBlurReduction i 0", set: "SetBlurReduction iy -- 1 V", min: 0, max: 10 },
        judder:     { get: "GetJuddlerReduction i 0", set: "SetJuddlerReduction iy -- 1 V", min: 0, max: 10 },
        balance:    { get: "GetBalance u 0", set: "SetBalance uu -- V 1", min: 0, max: 20 },
        delay:      { get: "GetDelay u 0", set: "SetDelay uu -- V 1", min: 0, max: 250, step: 10 },
        eq0:        { get: "GetEqualizer uu 0 0", set: "SetEqualizer iii -- 0 V 1", min: 0, max: 100, step: 10 },
        eq1:        { get: "GetEqualizer uu 1 0", set: "SetEqualizer iii -- 1 V 1", min: 0, max: 100, step: 10 },
        eq2:        { get: "GetEqualizer uu 2 0", set: "SetEqualizer iii -- 2 V 1", min: 0, max: 100, step: 10 },
        eq3:        { get: "GetEqualizer uu 3 0", set: "SetEqualizer iii -- 3 V 1", min: 0, max: 100, step: 10 },
        eq4:        { get: "GetEqualizer uu 4 0", set: "SetEqualizer iii -- 4 V 1", min: 0, max: 100, step: 10 },
        contrastUp: { get: "GetDynamicContrast i 0", set: "SetDynamicContrast ii -- V 1" },
        colorTone:  { get: "GetColorToneMode i 0", set: "SetColorToneMode ii -- V 1" },
        colorSpace: { get: "GetColorSpace i 0", set: "SetColorSpace ii -- V 1" },
        clarity:    { get: "GetAutoMotionPlus i 0", set: "SetAutoMotionPlus ii -- V 1" },
        eyeSaver:   { get: "GetEyeSaverMode i 0", set: "SetEyeSaverMode ii -- V 1" },
        adaptive:   { get: "GetAdaptivePicture", set: "SetAdaptivePicture i -- V" },
        energy:     { get: "GetEnergySaving i 0", set: "SetEnergySaving ii -- 1 V" },
        ecoSensor:  { get: "GetEcoSensor i 0", set: "SetEcoSensor ii -- 1 V" },
        hdmiBlack:  { get: "GetHdmiBlackLevel i 0", set: "SetHdmiBlackLevel ii -- V 1" },
        earc:       { get: "GetEarcEnable", set: "SetEarcEnable i -- V" },
        soundMode:  { get: "GetSoundMode u 0", set: "SetSoundMode uu -- V 1" },
        autoVolume: { get: "GetAutoVolume u 0", set: "SetAutoVolume uu -- V 1" },
        feedback:   { get: "GetSoundFeedback i 0", set: "SetSoundFeedback ii -- 1 V" },
        /* The screen's home app (db/appfw/home_appid). At power-on the screen puts either the TV input or the
           home app in front, and Autorun Smart Hub chooses the home app: with the launcher as home app, it is
           on screen about a second after power-on instead of after the start-up service (~1 min). Autorun
           also opened Samsung's home at every wake: Abrar turns it off while the screen sleeps and
           on again once it is awake (overlay/Autorun.cs). Off: the screen's own home app again, as the
           firmware records it in db/first_screen/type. */
        homeApp:    { home: true }
    };
    var HOME_KEY = "db/appfw/home_appid", AUTOSTART_KEY = "db/menu/smart_hub/ontvsetting/auto_start";
    var MOCK_NATIVE = {};
    /* Writes then reads back: the value read back is what counts. */
    function withTimeout(p, ms) {
        return new Promise(function (resolve, reject) {
            var t = setTimeout(function () {
                reject(new Error(APL.t("The screen didn't answer within {s} s. Try again in a minute.", { s: Math.round(ms / 1000) })));
            }, ms);
            p.then(function (v) { clearTimeout(t); resolve(v); }, function (e) { clearTimeout(t); reject(e); });
        });
    }
    /* Start on Abrar read back. When the screen doesn't keep it, the message says what it kept
       (and what vconftool answered, when it said anything): "refused" alone told nobody why. */
    /* On: saves the screen's home app and Autorun as they are, then makes the launcher the home app and
       turns Autorun on. Off: puts back exactly what was saved; without a saved value, the home app the
       firmware records in db/first_screen/type, then Samsung's home, and Autorun off. */
    var APP_ID_RE = /^[A-Za-z0-9._-]{1,120}$/;
    /* Gradual adjustment (◀ ▶): the displayed value changes right away, the write
       goes out 350 ms after the last key press, one at a time. */
    var tvTimers = {}, tvWriting = {};
    /* ---------- navigation sounds (synthesized, no file) ---------- */
    var actx = null;
    function blip(freq, dur, vol) {
        if (!pref("uiSounds")) return;
        try {
            if (!actx) { var AC = global.AudioContext || global.webkitAudioContext; if (!AC) return; actx = new AC(); }
            if (actx.state === "suspended" && actx.resume) actx.resume();
            // A few milliseconds in and out: a sound that starts or stops at full level is a snap in the
            // speakers ("like breaking plastic", Reddit, on an S93F), on top of the TV's own key sound
            var t = actx.currentTime + 0.005, o = actx.createOscillator(), g = actx.createGain();
            o.type = "sine"; o.frequency.setValueAtTime(freq, t);
            g.gain.setValueAtTime(0.0001, t);
            g.gain.linearRampToValueAtTime(vol, t + 0.006);
            g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
            g.gain.linearRampToValueAtTime(0, t + dur + 0.01);
            o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + dur + 0.03);
        } catch (e) {}
    }
    /* Interface sounds: the files launcher/sounds/navigate.wav, click.wav and
       back.wav if they are there (your real sounds), decoded once into memory and played
       through WebAudio (almost no latency). Otherwise, small synthesized clicks. */
    var buffers = {}, players = {}, FILES = { navigate: "sounds/navigate.wav", click: "sounds/click.wav", back: "sounds/back.wav" };
    // Fallback if the file cannot be read into memory (e.g. page opened from disk)
    function loadPlayer(k) {
        try {
            var a = new global.Audio(FILES[k]);
            a.preload = "auto";
            a.addEventListener("canplaythrough", function () { if (!buffers[k]) players[k] = a; });
        } catch (e) {}
    }
    function loadSounds() {
        var AC = global.AudioContext || global.webkitAudioContext;
        Object.keys(FILES).forEach(function (k) {
            if (!AC || !global.XMLHttpRequest) { loadPlayer(k); return; }
            try {
                var x = new XMLHttpRequest();
                x.open("GET", FILES[k], true);
                x.responseType = "arraybuffer";
                x.onload = function () {
                    if (!x.response || (x.status && x.status !== 200 && x.status !== 0)) return;
                    try {
                        if (!actx) actx = new AC();
                        var done = function (buf) { buffers[k] = buf; };
                        var pr = actx.decodeAudioData(x.response, done, function () {});
                        if (pr && pr.then) pr.then(done, function () {});
                    } catch (e) {}
                };
                x.onerror = function () { loadPlayer(k); };
                x.send();
            } catch (e) { loadPlayer(k); }
        });
    }
    function play(k, rate, vol) {
        if (!pref("uiSounds")) return !!(buffers[k] || players[k]);
        var buf = buffers[k];
        if (!buf && players[k]) {
            try {
                var a = players[k];
                a.volume = vol || 1;
                a.playbackRate = rate || 1;
                a.currentTime = 0;
                var pr = a.play();
                if (pr && pr.catch) pr.catch(function () {});
            } catch (e) {}
            return true;
        }
        if (!buf) return false;
        try {
            if (actx.state === "suspended" && actx.resume) actx.resume();
            var src = actx.createBufferSource(), g = actx.createGain();
            src.buffer = buf;
            if (rate) src.playbackRate.value = rate;
            g.gain.value = vol || 1;
            src.connect(g); g.connect(actx.destination);
            src.start(0);
        } catch (e) {}
        return true;
    }
    var sound = {
        tick: function () { if (!play("navigate")) blip(2100, 0.022, 0.045); },
        select: function () { if (!play("click")) blip(1250, 0.06, 0.07); },
        back: function () { if (!play("back")) blip(900, 0.05, 0.06); },
        // Edge of the grid: the navigation sound, lower and softer
        edge: function () { if (!play("navigate", 0.72, 0.6)) blip(420, 0.05, 0.05); }
    };
    if (global.document && document.readyState !== "loading") setTimeout(loadSounds, 300);
    else if (global.document) document.addEventListener("DOMContentLoaded", function () { setTimeout(loadSounds, 300); });
    if (global.document) {
        document.addEventListener("visibilitychange", function () {
            // Release WebAudio session immediately when another app or HDMI comes in front
            try {
                if (document.hidden && actx && actx.state === "running" && actx.suspend) actx.suspend();
            } catch (e) {}
        });
    }

    /* ---------- Vetro Remapper & Physical Key Bindings ---------- */

    var CODE_TO_OTT = {
        "231": "Shahid", "578": "Shahid", "648": "Shahid", "447": "Shahid", "582": "Shahid",
        "226": "Netflix", "574": "Netflix", "102": "Netflix", "583": "Netflix", "448": "Netflix",
        "228": "Prime Video", "575": "Prime Video", "584": "Prime Video", "449": "Prime Video",
        "229": "Disney+", "576": "Disney+", "585": "Disney+", "450": "Disney+",
        "230": "TV Plus", "577": "TV Plus", "586": "TV Plus", "451": "TV Plus",
        "398": "Red", "403": "Red",
        "399": "Green", "404": "Green",
        "400": "Yellow", "405": "Yellow",
        "401": "Blue", "406": "Blue"
    };

    var OTT_CODE_ALIASES = {
        "Shahid": ["231", "578", "648", "447", "582"],
        "Netflix": ["226", "574", "102", "583", "448"],
        "Prime Video": ["228", "575", "584", "449"],
        "Disney+": ["229", "576", "585", "450"],
        "TV Plus": ["230", "577", "586", "451"],
        "Samsung TV Plus": ["230", "577", "586", "451"],
        "Red": ["398", "403"],
        "Green": ["399", "404"],
        "Yellow": ["400", "405"],
        "Blue": ["401", "406"]
    };


    /* v1.2.92 — binding a button that is already bound.
       Pressing it while the launcher listened made the screen run the OLD binding: Vetro's own rule, the root
       supervisor (remap-table.tsv) and this file's key handler each launched the old app, which took the person out
       of the launcher and stopped the new binding. Now, from the moment the listening starts until the new app is
       chosen (or the choice is cancelled, or 90 s pass):
         - Vetro's rule list is emptied (its copy is kept here),
         - remap-table.tsv is set aside (remap-table.tsv.paused) so the supervisor has nothing to intercept,
         - handleRemapKey does nothing.
       Then everything is put back (setRemapRule builds on the kept list, so no other binding is lost). */
    var RT = "/opt/usr/home/owner/APL/bg/remap-table.tsv";
    var REMAP_RESUME_SH = "if [ -f " + RT + ".paused ]; then touch " + RT + "; cat " + RT + ".paused >> " + RT + "; rm -f " + RT + ".paused; fi; ";
    var REMAP_ENSURE_SH = "for p in /opt/usr/home/owner/APL/bg-daemon.sh /run/apl-bg/bg-daemon.sh; do if [ -r \"$p\" ] && [ -O \"$p\" ] && [ -z \"$(ls -l \"$p\" 2>/dev/null | cut -c5-10 | grep w)\" ] && [ ! -L \"$p\" ] && [ -f \"$p\" ]; then cat \"$p\" | sh -s -- remap-ensure; break; fi; done; true";

    /* Put everything back as it was (a cancelled or timed-out binding). */
    /* v8.7.36: a binding that was interrupted (launcher closed or left while "press the button" was open) left Vetro with an
       empty list. When the launcher is back and no binding is in progress, the saved list is restored, but only if Vetro's
       list is still empty, so nothing changed meanwhile in Vetro is overwritten. */
    try {
        global.document.addEventListener("visibilitychange", function () {
        });
    } catch (eVis) {}

    /* v1.2.103: a remote button bound to an HDMI input. The binding lives in the pref hdmiRemap ({ "226": 2, ... }) and is handled
       here, by the launcher, when it has the key: it opens the input the same way the Sources screen does (sources.js openHdmi).
       It is not sent to Vetro and not written to the root remap table, so nothing else about the buttons changes; while another
       app is in front the button keeps its normal action. */

        /* Starts Vetro's background SERVICE again (never its screen): the same step the bridge takes by itself after
       several minutes of silence, here on demand. The service id is looked up among the installed apps. */
        /* Read-only: what Vetro's app inventory says (counts only). */
    
    global.APL = global.APL || {};
    global.APL.sound = sound;
    global.APL.sys = {
        PREVIEW: PREVIEW,
        pref: pref, setPref: setPref, onPref: onPref, profiles: profiles, storageFull: function () { return storageFull; },
        /* v8.9.108 (audit B29): which settings files could not be read at start-up (empty on a healthy device). */
        loadFailures: function () { return loadFailures.slice(); },
        audio: audio, network: network, product: product, display: display, storage: storage, hdr: hdr,
        remoteKey: remoteKey, sleepNow: sleepNow,
                noVetro: function () { return noVetro; },
        registerKeys: registerKeys,
        exec: refuseShell, game: game, runningApps: runningApps,
        
        
        
        
        
        DEFAULTS: DEFAULTS,
        native: {   /* Abrar has no root: the screen's own picture and sound settings are not reachable, so these answer "Unavailable" instead of trying a shell command */
            get: function () { return Promise.reject(new Error(APL.t("Unavailable"))); },
            set: function () { return Promise.reject(new Error(APL.t("Unavailable"))); },
            reset: function () { return Promise.reject(new Error(APL.t("Unavailable"))); },
            info: function (id) { return NATIVE[id]; } },
        isOled: function () { return OLED; },
        PICTURE_MODES: PICTURE_MODES, pictureModeName: pictureModeName, setPictureMode: function () { return Promise.reject(new Error(APL.t("Unavailable"))); },
        rememberPicture: rememberPicture,
        tvItem: function () { return Promise.reject(new Error(APL.t("Unavailable"))); },
        tvAdjust: function () { return Promise.reject(new Error(APL.t("Unavailable"))); },
        tvValue: function () { return Promise.reject(new Error(APL.t("Unavailable"))); },
        version: (global.APL_UPDATE && global.APL_UPDATE.running) || "1.0.0"
    };
})(window);
