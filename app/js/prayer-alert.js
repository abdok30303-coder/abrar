/* ============================================================
   prayer-alert.js — spoken prayer alerts & task chimes via Vetro.

   Routes alerts through Vetro's persistent GStreamer root daemon first
   so alerts ALWAYS play reliably in both foreground and background
   (pausing & resuming Quran Radio automatically). Falls back to HTML5
   Audio + synthesized WebAudio chime on PC preview or when Vetro is
   unreachable.
   ============================================================ */
(function (global) {
    "use strict";
    function TX(s) { return APL.tx ? APL.tx(s) : s; }   /* French: the English text is the key into lang-fr.js; missing = English */

    var APL = global.APL, sys = APL && APL.sys;
    if (!APL || !sys) return;

    var FILES = {
        fajr: "sounds/prayer/fajr.mp3",
        dhuhr: "sounds/prayer/dhuhr.mp3",
        asr: "sounds/prayer/asr.mp3",
        maghrib: "sounds/prayer/maghrib.mp3",
        isha: "sounds/prayer/isha.mp3",
        task: "sounds/task-alert.mp3",
        cannon: "sounds/ramadan-cannon.mp3",
        "ramadan-cannon": "sounds/ramadan-cannon.mp3"
    };
    var el = null, playingKey = "", resumeTimer = null;
    /* v8.9.136: a prayer alert does not bring back what it paused. The manager heard the Isha alert and then the
       radio's own adhan (the station broadcasts it at the same minute), which sounds like takbeer right after the
       alert. Only a non-prayer alert resumes now, and every alert records what was playing and what came back, for
       Settings > Alert Readiness Check. */
    var PRAYER_KEYS = { fajr: 1, dhuhr: 1, asr: 1, maghrib: 1, isha: 1, maghrib_ramadan: 1 };
    function isPrayerAlert(key) { return !!PRAYER_KEYS[String(key || "")]; }
    var wasPlaying = [];
    function sourcesPlaying() {
        var out = [];
        try { if (APL.radio && APL.radio.isPlaying && APL.radio.isPlaying()) out.push("radio"); } catch (e1) {}
        try { if (APL.audioPack && APL.audioPack.isPlaying && APL.audioPack.isPlaying()) out.push("recording"); } catch (e2) {}
        try { if (APL.quranAudio && APL.quranAudio.isPlaying && APL.quranAudio.isPlaying()) out.push("quran"); } catch (e3) {}
        return out;
    }

    function asset(p) { return p && global.APL_ASSET ? global.APL_ASSET(p) : p; }
    function volume() {
        var v = parseFloat(sys.pref("prayerAlertVolume"));
        /* round 42: this accepted 0 as a real volume, so a profile that somehow carried 0 played the adhan in silence,
           while the scheduler's own clamp (prayer.js) treats anything under 0.1 as unset and uses 0.92. One rule. */
        return (v >= 0.1 && v <= 1) ? v : 0.92;
    }

    /* 17 Dec 2026 (review N2): "ended" passed the event object straight into finish(), and finish treats any
       truthy argument as "the alert never played" - so the radio, the surah or the recording came back after a
       real adhan. A finished adhan is the normal end: force = false. One named handler so removeEventListener
       below removes exactly what was added. */
    function onAdhanEnded() { finish(false); }
    function audio() {
        if (el) return el;
        el = document.createElement("audio");
        el.preload = "auto";
        el.addEventListener("ended", onAdhanEnded);
        el.addEventListener("error", function () { beep(); finish(true); });   /* v8.9.136: the sound never played, so the paused sources come back */
        document.body.appendChild(el);
        return el;
    }

    /* 18 Dec 2026 (report item 49): every beep built and closed its own AudioContext. Chromium 76 caps how many a page
       may open, so a run of alerts could end with the sound dead until the app was restarted. One context for the
       module, resumed before it plays (a context that has been suspended by the system plays nothing). */
    var beepCtx = null;
    function beep() {
        try {
            var AC = global.AudioContext || global.webkitAudioContext;
            if (!AC) return;
            if (!beepCtx) { try { beepCtx = new AC(); } catch (e0) { beepCtx = null; } }
            var ctx = beepCtx;
            if (!ctx) return;
            try { if (ctx.state === "suspended" && ctx.resume) ctx.resume(); } catch (eR) {}
            [0, 0.28, 0.56].forEach(function (t, i) {
                var o = ctx.createOscillator(), g = ctx.createGain();
                o.type = "sine";
                o.frequency.value = [523.25, 659.25, 880][i] || 880;
                g.gain.setValueAtTime(0.0001, ctx.currentTime + t);
                g.gain.exponentialRampToValueAtTime(0.25 * volume(), ctx.currentTime + t + 0.04);
                g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.36);
                o.connect(g); g.connect(ctx.destination);
                o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.4);
            });
            /* the context stays open for the next alert; it is only closed when the page goes away */
        } catch (e) {}
    }

    function finish(force) {   /* v8.9.136: force = the alert never played (daemon failed), so the paused sources come back whatever the key is */
        /* 17 Dec 2026: the trial clip in Settings > Sound and alerts ended. Nothing fired, so nothing resumes and
           nothing is written to the alert line - it is not an alert, and the readiness check must not read it as one. */
        if (testKey) { testKey = ""; clearTimeout(testT); testT = 0; return; }
        if (alarmRestore) { var putBack = alarmRestore; putBack(); }   /* 13 Dec 2026: the mute comes back when the adhan ends, not on a blind timer */
        var ended = playingKey;                 /* v8.9.136: what just ended decides the resume and the diagnostic line */
        clearTimeout(resumeTimer);
        resumeTimer = null;
        playingKey = "";
        var resumed = [];
        if (force || !isPrayerAlert(ended)) {
            if (APL.radio && APL.radio.resumeAfterAlert) {
                resumed.push("radio");
                APL.radio.resumeAfterAlert().then(function (r) {
                    if (r && APL.toast) APL.toast(APL.t("Radio resumed"), true);
                }, function (e) { diag({ resumeFailed: { what: "radio", at: Date.now(), err: String(e && e.message || e) } }); });
            }
            /* v1.2.116: Surat Al-Kahf / the Eid takbeer (js/audio-pack.js) are paused and resumed like the radio */
            if (APL.audioPack && APL.audioPack.resumeAfterAlert) {
                resumed.push("recording");
                APL.audioPack.resumeAfterAlert().then(function (r) {
                    if (r && APL.toast) APL.toast(APL.t("Recording resumed"), true);
                }, function (e) { diag({ resumeFailed: { what: "recording", at: Date.now(), err: String(e && e.message || e) } }); });
            }
            if (APL.quranAudio && APL.quranAudio.resumeAfterAlert) {
                resumed.push("quran");
                APL.quranAudio.resumeAfterAlert().then(function (r) {
                    if (r && APL.toast) APL.toast(APL.lang === "ar" ? "تم استئناف تلاوة القرآن" : TX("Quran audio resumed"), true);
                }, function (e) { diag({ resumeFailed: { what: "quran", at: Date.now(), err: String(e && e.message || e) } }); });
            }
        }
        /* the line Settings > Alert Readiness Check shows: which alert, what it paused, what came back after it */
        diag({ lastAlert: { key: ended || "", at: Date.now(), wasPlaying: wasPlaying, resumed: resumed } });
        wasPlaying = [];
        /* v8.9.125: the adhan of an alarm launch ended: close the small card now, which also takes the TV back to
           the screen that was there before the alarm. The flag is cleared so a later alert cannot close a card twice. */
        if (alarmLaunchKey) {
            alarmLaunchKey = "";
            try { if (APL.adhanScreen && APL.adhanScreen.done) APL.adhanScreen.done("audio-end"); } catch (e5) {}
        }
        /* the cards that waited for the prayer alert: shown now, so a task due in the prayer's minute is
           never hidden under the adhan */
        if (afterQueue.length) {
            var q = afterQueue.slice();
            afterQueue = [];
            setTimeout(function () {
                q.forEach(function (fn) { try { fn(); } catch (e6) {} });
            }, 600);
        }
        heldAlert = null;   /* the diagnostic slot is cleared with the alert that owned it */
    }
    function pauseAudioPack() {
        var pPack = (!APL.audioPack || !APL.audioPack.isPlaying || !APL.audioPack.isPlaying())
            ? Promise.resolve(false)
            : APL.audioPack.pauseForAlert().then(function (p) { return !!p; }, function () { return false; });
        return pPack.then(function (apPaused) {
            if (APL.quranAudio && APL.quranAudio.isPlaying && APL.quranAudio.isPlaying()) {
                return APL.quranAudio.pauseForAlert().then(function (qaPaused) {
                    if (qaPaused && APL.toast) APL.toast(APL.lang === "ar" ? "تم إيقاف تلاوة القرآن مؤقتاً" : TX("Quran audio paused"), true);
                    return apPaused || qaPaused;
                }, function () { return apPaused; });
            }
            return apPaused;
        });
    }

    function playHtml(key) {
        if (key === "maghrib_ramadan") {
            var cannonSrc = asset("sounds/ramadan-cannon.mp3");
            var adhanSrc = asset(FILES.maghrib);
            var startSeq = function () {
                var a = audio();
                a.volume = volume();
                playingKey = "maghrib_ramadan";
                a.src = cannonSrc;
                var onCannonEnd = function () {
                    a.removeEventListener("ended", onCannonEnd);
                    a.src = adhanSrc;
                    a.addEventListener("ended", onAdhanEnded);
                    a.play().catch(function () { beep(); finish(true); });   /* v8.9.136: same: no adhan played, give the sources back */
                };
                a.removeEventListener("ended", onAdhanEnded);
                a.addEventListener("ended", onCannonEnd);
                a.play().catch(function () {
                    a.removeEventListener("ended", onCannonEnd);   /* v8.9.97: else the adhan starts a second time when it ends */
                    a.src = adhanSrc;
                    a.addEventListener("ended", onAdhanEnded);
                    a.play().catch(function () { beep(); finish(true); });   /* v8.9.136: same: no adhan played, give the sources back */
                });
                clearTimeout(resumeTimer);
                resumeTimer = setTimeout(function () { finish(false); }, 26000);
            };
            pauseAudioPack().then(function (apPaused) {
                if (APL.radio && APL.radio.pauseForAlert && APL.radio.isPlaying()) {
                    APL.radio.pauseForAlert().then(function (paused) {
                        if (paused && APL.toast) APL.toast(APL.t("Quran Radio paused"), true);
                        setTimeout(startSeq, paused || apPaused ? 600 : 0);
                    }, startSeq);
                } else {
                    if (apPaused) setTimeout(startSeq, 600); else startSeq();
                }
            });
            return;
        }
        var src = asset(FILES[key] || FILES.isha);
        var start = function () {
            var a = audio();
            a.volume = volume();
            playingKey = key;
            try {
                a.src = src;
                var p = a.play();
                if (p && p.catch) p.catch(function () { beep(); finish(true); });   /* v8.9.136: the alert never played */
            } catch (e) { beep(); finish(true); return; }   /* v8.9.136: the alert never played */
            clearTimeout(resumeTimer);
            resumeTimer = setTimeout(function () { finish(false); }, 20000);   /* N2: the adhan ran its length - not a failure */
        };
        pauseAudioPack().then(function (apPaused) {
            if (APL.radio && APL.radio.pauseForAlert && APL.radio.isPlaying()) {
                APL.radio.pauseForAlert().then(function (paused) {
                    if (paused && APL.toast) APL.toast(APL.t("Quran Radio paused"), true);
                    setTimeout(start, paused || apPaused ? 600 : 0);
                }, start);
            } else {
                if (apPaused) setTimeout(start, 600); else start();
            }
        });
    }

    /* v1.2.35: the root daemon plays the alert over the launcher's own AVPlay radio, which it
       cannot pause. So the launcher pauses the radio itself and resumes it after a FIXED delay
       (the daemon's PCM chime is about 1.5 s + its 4 s hold; the MP3 fallback is up to 5.7 s).
       Change DAEMON_ALERT_MS if the alert on the TV turns out shorter or longer. Untested on TV. */
    var DAEMON_ALERT_MS = 10000, daemonResume = null;
    function cancelDaemonResume() { clearTimeout(daemonResume); daemonResume = null; }
    function pauseRadioFirst(pauseRad) {
        return (pauseRad ? pauseAudioPack() : Promise.resolve(false)).then(function (apPaused) {
            if (!pauseRad || !APL.radio || !APL.radio.isPlaying || !APL.radio.isPlaying() || !APL.radio.pauseForAlert) {
                return apPaused;
            }
            return APL.radio.pauseForAlert().then(function (paused) {
                if (paused && APL.toast) APL.toast(APL.t("Quran Radio paused"), true);
                return paused || apPaused;
            }, function () { return apPaused; });
        });
    }
    function scheduleDaemonResume(customMs) {
        cancelDaemonResume();
        daemonResume = setTimeout(function () { daemonResume = null; finish(); }, customMs || DAEMON_ALERT_MS);
    }

    /* v8.9.100: an alert that fires while the launcher is behind another app cannot come out of the WebView.
       The TV gives the sound to the app in front, and system.js suspends our AudioContext the moment the page
       is hidden, so playHtml() only looks like it played and the alert was lost. In the background the alert
       goes through the root daemon or it does not play at all: one more install/availability attempt, then the
       reason is recorded (Settings > Error Log) instead of falling back to an element nobody can hear. */
    function hiddenNow() { try { return !!(global.document && global.document.hidden); } catch (e) { return false; } }
    function bgWhy() {
        try { var st = APL.bgAudio && APL.bgAudio.state && APL.bgAudio.state(); return (st && st.why) || "vetro unreachable"; } catch (e) { return "vetro unreachable"; }
    }
    function bgFailed(key) {
        var rec = { at: Date.now(), key: key, why: bgWhy() };
        try { APL.prayerAlert.bgFailure = rec; } catch (e) {}
        try { if (global.APL_ERRLOG && global.APL_ERRLOG.push) global.APL_ERRLOG.push("alert", "no background audio route: " + rec.why, "prayer-alert.js"); } catch (e2) {}
    }
    /* install() starts the bridge and re-deposits the daemon, so it is the one repair worth trying before giving up */
    function daemonReadyAgain() {
        if (!APL.bgAudio || !APL.bgAudio.install) return Promise.resolve(false);
        return Promise.resolve(APL.bgAudio.install()).then(function () { return APL.bgAudio.available(); }, function () { return false; });
    }

    /* 12 Dec 2026 (owner, from his phone): at the prayer minute the TV played the task chime and then the
       adhan. His decision, in his words: «عاوزين بس يظهر صوت تنبيه الصلاة» - in the prayer's minute there is
       ONE sound, the prayer's. Any other alert that lands in that minute loses its SOUND and keeps its card;
       it is shown after the prayer alert ends so the card is never hidden under the adhan. Nothing is
       cancelled and no alert is muted outside that minute. */
    var heldAlert = null;          /* kept for the diagnostic: the alert whose sound the prayer took */
    var afterQueue = [];           /* cards waiting for the prayer alert to end */
    function prayerPriority(key) { return isPrayerAlert(key) || key === "cannon"; }
    function prayerBusy() { return !!playingKey && prayerPriority(playingKey); }
    /* show a card now, or - while the prayer alert owns the speaker - the moment it ends */
    function afterPrayerAlert(fn) {
        if (typeof fn !== "function") return;
        if (prayerBusy()) { afterQueue.push(fn); return; }
        fn();
    }
    function stopPlaying() {
        try { if (el) { el.pause(); try { el.currentTime = 0; } catch (e0) {} } } catch (e1) {}
        clearTimeout(resumeTimer);
        resumeTimer = null;
        playingKey = "";
    }

    /* 17 Dec 2026 (owner): «ضيف خيار في الصوت والتنبيهات اسمه تجربة صوت التنبيه», and «الى هو حان الان موعد ...» -
       the spoken «حان الآن موعد صلاة الفجر» clip the alert plays, not the adhan and not a chime. It goes through
       the same file table and the same element at the same volume as the alert, so what the owner hears in the
       test is what he will hear at the prayer - and it is deliberately NOT markAlert()'d: nothing fired, so the
       catch-up must never think this prayer's alert is done. It never takes the speaker from a real alert, and it
       never outlives its own file (a 15 s ceiling in case the clip's ended event is lost). */
    var testKey = "", testT = 0;
    function testSound(key) {
        var k = (key === "maghrib_ramadan") ? "maghrib" : (FILES[key] && PRAYER_KEYS[key] ? key : "isha");
        if (testKey) { stopTest(); return "stopped"; }
        if (playingKey && isPrayerAlert(playingKey)) return "busy";     /* a real alert is on the speaker: leave it */
        var a = audio();
        testKey = k;
        try {
            a.pause();
            a.src = asset(FILES[k]);
            a.volume = volume();
            try { a.currentTime = 0; } catch (e0) {}
            var pr = a.play();
            if (pr && pr.catch) pr.catch(function () { stopTest(); });
        } catch (e) { stopTest(); return "failed"; }
        clearTimeout(testT);
        testT = setTimeout(stopTest, 15000);
        return "started";
    }
    function stopTest() {
        clearTimeout(testT); testT = 0;
        if (!testKey) return;
        testKey = "";
        try { if (el) { el.pause(); try { el.currentTime = 0; } catch (e0) {} } } catch (e1) {}
    }
    function testSoundState() {
        var dur = 0, at = 0;
        try { dur = (el && isFinite(el.duration)) ? el.duration : 0; at = (el && isFinite(el.currentTime)) ? el.currentTime : 0; } catch (e) {}
        return { playing: !!testKey, key: testKey, file: testKey ? asset(FILES[testKey]) : "", duration: dur, at: at };
    }

    function play(key) {
        var rawKey = key;
        var validKey = (rawKey === "maghrib_ramadan") ? "maghrib_ramadan" : (FILES[key] ? key : "isha");
        /* priority, before anything is paused or started */
        if (prayerPriority(validKey)) {
            if (playingKey && !prayerPriority(playingKey)) heldAlert = { key: playingKey, at: Date.now() };
            stopPlaying();
        } else if (prayerBusy()) {
            /* the prayer's minute: this alert keeps its card and loses its sound */
            heldAlert = { key: validKey, at: Date.now(), silent: true };
            diag({ silentAlert: heldAlert });
            return;
        }
        /* 13 Dec 2026 (panel, verified): markAlert was written only inside catchUpNow, so an adhan the app played
           itself was never recorded in apl.lastAlert. Coming back to the app within eight minutes then ran
           catchUp(8), found a stale apl.lastAlert and played the same prayer again. Every path that actually
           starts an alert marks it here, so the catch-up sees it as done. */
        markAlert(validKey);
        wasPlaying = sourcesPlaying();   /* v8.9.136: recorded before anything is paused, for the diagnostic line */
        var pauseRad = sys.pref("radioDuringAlert") !== false;
        var isMagRam = (validKey === "maghrib_ramadan");
        var resumeHold = isMagRam ? 22000 : DAEMON_ALERT_MS;
        var hidden = hiddenNow();

        /* failure before anything was paused: hidden = record why and stop, visible = HTML fallback as before */
        function htmlOrNothing() {
            if (hidden) { bgFailed(validKey); return; }
            playHtml(validKey);
        }
        /* failure AFTER the radio / recitation was paused: give them back, or they stay silent with no alert */
        function failedAfterPause(paused) {
            cancelDaemonResume();
            if (hidden) { bgFailed(validKey); if (paused) finish(true); return; }
            playHtml(validKey);   /* pauses again if needed and calls finish() itself */
        }

        if (APL.bgAudio && APL.bgAudio.playAlert) {
            var chain, attempted = false;
            try { chain = APL.bgAudio.available(); } catch (e0) { chain = Promise.resolve(false); }
            chain.then(function (ok) {
                if (ok) return true;
                return hidden ? daemonReadyAgain() : false;
            }, function () {
                return hidden ? daemonReadyAgain() : false;
            }).then(function (ok) {
                if (!ok) { htmlOrNothing(); return; }
                return pauseRadioFirst(pauseRad).then(function (paused) {
                    playingKey = validKey;
                    clearTimeout(resumeTimer);
                    resumeTimer = setTimeout(function () { playingKey = ""; }, isMagRam ? 24000 : 12000);
                    var started;
                    attempted = true;
                    try { started = Promise.resolve(APL.bgAudio.playAlert(validKey, volume(), pauseRad)); } catch (e1) { started = Promise.reject(e1); }
                    return started.then(function (st) {
                        if (!st) failedAfterPause(paused);
                        else if (paused) scheduleDaemonResume(resumeHold);
                    }, function () { failedAfterPause(paused); });
                });
            }).then(null, function () { if (!attempted) htmlOrNothing(); });   /* once the daemon was asked, never add HTML on top (double sound) */
            return;
        }
        htmlOrNothing();
    }

    /* ============================================================
       v8.9.121: the prayer alert with another app (or an HDMI input) in front, WITHOUT root.
       A Tizen alarm starts the launcher at the prayer time; the launcher is then the app in front, so its own audio is
       heard, and it plays the azan on the way in. Nothing here is required: no alarm API, a refused privilege or a
       missing app id all end in a quiet 0, and the old paths (the in-app timer, and the root daemon when there is one)
       carry on exactly as before.
       ============================================================ */
    var ALARM_KEY = "apl.alarmIds", ALERT_PARAM = "apl_alert";
    /* v8.9.125: set while the adhan playing belongs to an alarm launch, so the small adhan card is closed the
       moment that sound ends (js/adhan-screen.js). Empty on every other path. */
    var alarmLaunchKey = "";
    function TZ(name) { try { return global.tizen && global.tizen[name] ? global.tizen[name] : null; } catch (e) { return null; } }
    function appId() { try { return global.tizen.application.getCurrentApplication().appInfo.id; } catch (e) { return null; } }
    /* v8.9.127: the stored list holds {id, at, key} so a re-sync can keep the alarms that are already right instead of
       clearing everything first. Older builds stored bare ids, so both shapes are read. */
    function alarmList() {
        var a;
        try { a = JSON.parse(global.localStorage.getItem(ALARM_KEY) || "[]"); } catch (e) { return []; }
        if (!Array.isArray(a)) return [];
        var out = [];
        a.forEach(function (e) {
            if (!e) return;
            if (typeof e === "string") { out.push({ id: e, at: 0, key: "" }); return; }
            if (e.id) out.push({ id: String(e.id), at: Number(e.at) || 0, key: String(e.key || "") });
        });
        return out;
    }
    function clearAlarms() {
        var A = TZ("alarm"), n = 0, known = {}, ids = [];
        if (!A || typeof A.remove !== "function") { try { global.localStorage.removeItem(ALARM_KEY); } catch (e0) {} return 0; }
        alarmList().forEach(function (e) { known[e.id] = 1; ids.push(e.id); });
        /* 14 Dec 2026 (owner: «عند إيقاف تنبيهات صلاة لانشر وأبرار لسه برضه بيفتح على الشاشة»): the stored list is the
           only place this app knows its own alarm ids from, so an alarm registered by an older build, or by a run
           whose list was lost, stayed registered forever and kept opening the app at the prayer time with the
           alerts switched off. getAll() returns every alarm THIS app registered, so anything the list does not
           know about is ours to remove too. */
        var unnamed = 0;
        try {
            if (typeof A.getAll === "function") {
                var all = A.getAll() || [];
                for (var gi = 0; gi < all.length; gi++) {
                    var gid = all[gi] && all[gi].id;
                    if (gid && !known[gid]) { known[gid] = 1; ids.push(gid); }
                    else if (!gid) unnamed++;   /* an entry with no id: it exists, we cannot name it */
                }
            }
        } catch (eG) {}
        /* 29 Dec 2026 (owner, from the launcher's 8.9.375): a system list whose entries carry no id is NOT an empty
           system. Nothing is assumed about it here - it is counted and written to the diagnostic line, so a TV that
           returns alarms this way is visible instead of looking like a TV with no alarms. */
        if (unnamed) { try { diag({ unnamed: unnamed, unnamedAt: Date.now() }); } catch (eU) {} }
        /* 16 Dec 2026 (owner: «لما اضغط عدم تفعيل التنبيهات في ابرار بيقوم معلق»): a month of alarms is about 150
           of them (ALARM_DAYS x five prayers), and every remove() is a call out of the web process. Removing them
           one after another inside the switch's own handler kept the screen frozen for seconds - the switch never
           repainted and the app read as hung. They are removed in slices now: each tick removes what fits in
           CLEAR_SLICE_MS and hands the rest to the next tick, so the screen keeps painting while they go. */
        var i = 0, stuck = [];
        function slice() {
            var t0 = Date.now();
            while (i < ids.length) {
                /* 29 Dec 2026 (owner, from the launcher's alert work): a remove that throws must not take the id
                   out of the record - the alarm may still be registered, and the record is the only thing that
                   will ever ask for it again. A swallowed failure here was an alarm the app forgot it owned. */
                try { A.remove(ids[i]); n++; } catch (e) { stuck.push(ids[i]); }
                i++;
                if (Date.now() - t0 >= CLEAR_SLICE_MS) break;
            }
            if (i < ids.length) { setTimeout(slice, 0); return; }
            try {
                if (stuck.length) {
                    global.localStorage.setItem(ALARM_KEY, JSON.stringify(stuck.map(function (id) {
                        return { id: id, at: 0, key: "", verified: false };
                    })));
                } else { global.localStorage.removeItem(ALARM_KEY); }
            } catch (e2) {}
        }
        slice();
        return n;   /* what this tick removed; the rest follow on the next ones */
    }
    var CLEAR_SLICE_MS = 8;
    /* One alarm per prayer still ahead today, each carrying the prayer's name into the launch. */
    function alarmSync() {
        if (alertsOff()) { clearAlarms(); diag({ route: "off" }); return Promise.resolve(0); }
        return daemonRoute().then(function (rooted) {
            if (rooted) {
                /* the daemon already holds the times: drop any alarm left from a root-less period and register none,
                   so the TV never opens the launcher at the prayer time */
                var cleared = clearAlarms();
                diag({ route: "daemon", daemonAt: Date.now(), cleared: cleared });
                return 0;
            }
            return alarmSyncSystem();
        });
    }
    /* Abrar: a store app is not opened every day, and a Tizen alarm is consumed when it fires.
       Registering a fortnight ahead means a TV that sits untouched for two weeks still has alarms,
       and every app start plus the 6-hourly re-sync pushes the horizon forward again. */
    var ALARM_DAYS = 30;   /* review: a month ahead, so a TV left alone for weeks still calls the adhan */
    /* v8.9.127: registering a week is only useful if a failure never takes the working alarms with it. So the old
       list is read first, an alarm that is already right for the same prayer and minute is kept as it is, new ones are
       added one by one, and only when something is actually in place does the rest of the old list get removed. If the
       times are not ready, or every add fails, the old alarms are left exactly where they are. */
    function alarmSyncSystem() {
        var A = TZ("alarm"), made = [], kept = 0, failed = 0;
        if (!A || typeof A.add !== "function" || !global.tizen.AlarmAbsolute ||
            !global.tizen.ApplicationControl || !global.tizen.ApplicationControlData) {
            diag({ route: "alarm", skipped: "no alarm api", count: alarmList().length, unnamed: 0 });
            return Promise.resolve(0);
        }
        var id = appId();
        if (!id) {
            diag({ route: "alarm", skipped: "no app id", count: alarmList().length, unnamed: 0 });
            return Promise.resolve(0);
        }
        var now = Date.now(), L = [];
        /* a whole week ahead, offline: APL.prayer.upcoming() reads the saved month or the local calculation, never the
           network. A build without upcoming() falls back to the today-only list. */
        try {
            if (APL.prayer && typeof APL.prayer.upcoming === "function") L = APL.prayer.upcoming(ALARM_DAYS) || [];
            else if (APL.prayer && typeof APL.prayer.list === "function") L = APL.prayer.list() || [];
        } catch (e) { L = []; }
        var old = alarmList();
        /* 29 Dec 2026 (owner, from the launcher's alert work): the record is a memory of what we asked for, not a
           statement about the system. getAll() is asked once per sync, and an id the system does not return is not
           "already right" - trusting the record there skipped the add and left a prayer with no alert. When the read
           itself throws the answer is "I do not know", never "it is gone": nothing is dropped and the ids are kept
           as unverified, so the next sync asks again. */
        var sysIds = null, sysUnnamed = 0;
        try {
            if (typeof A.getAll === "function") {
                var allNow = A.getAll() || [];
                sysIds = {};
                for (var si = 0; si < allNow.length; si++) {
                    var sid = allNow[si] && allNow[si].id;
                    if (sid) sysIds[String(sid)] = 1; else sysUnnamed++;
                }
                /* 29 Dec 2026 (owner, from the launcher's 8.9.375): a list with entries but not one usable id says
                   nothing about what is registered. Read as an empty system it made every record id look gone - a
                   duplicate alarm for every prayer and the real ids removed. It is unknown, so nothing moves. */
                if (sysUnnamed && !Object.keys(sysIds).length) sysIds = null;
            }
        } catch (eSys) { sysIds = null; }
        var sysKnown = !!sysIds;
        /* the times are not ready yet (a cold start before the schedule loads): keep what is already registered */
        if (!L.length) {
            diag({ route: "alarm", synced: Date.now(), count: old.length, skipped: "no times", days: ALARM_DAYS, listLen: 0, unnamed: sysUnnamed });
            return Promise.resolve(0);
        }
        var used = {}, next = [];
        function alreadyThere(key, at) {
            for (var i = 0; i < old.length; i++) {
                var e = old[i];
                if (used[e.id] || !e.at) continue;
                if (e.key === key && Math.abs(e.at - at) <= 60000) {
                    if (sysKnown && !sysIds[e.id]) return null;   /* the system does not have it: add it again */
                    return e;
                }
            }
            return null;
        }
        L.forEach(function (t) {
            if (!t || !t.at || t.key === "sunrise" || !FILES[t.key]) return;
            var at = t.at.getTime ? t.at.getTime() : Number(t.at);
            if (!at || at < now + 30000) return;
            var same = alreadyThere(t.key, at);
            /* already right: leave it alone (unverified when the system could not be read) */
            if (same) { used[same.id] = 1; kept++; next.push({ id: same.id, at: same.at, key: same.key, verified: sysKnown }); return; }
            try {
                var data = [new global.tizen.ApplicationControlData(ALERT_PARAM, [t.key])];
                var ac = new global.tizen.ApplicationControl("http://tizen.org/appcontrol/operation/default", null, null, null, data);
                var aid = A.add(new global.tizen.AlarmAbsolute(new Date(at)), id, ac);
                if (!aid) throw new Error("no alarm id");
                next.push({ id: String(aid), at: at, key: t.key });
                made.push(aid);
            } catch (e2) { failed++; lastAlarmError = (e2 && e2.message) || "add failed"; }
        });
        /* nothing in place at all: the old alarms stay exactly as they are */
        if (!next.length) {
            diag({ route: "alarm", synced: Date.now(), count: old.length, added: 0, kept: 0, failed: failed, error: lastAlarmError || "", unnamed: sysUnnamed });
            return Promise.resolve(0);
        }
        /* only now drop what is no longer part of the plan, and only when the whole sync went through: after a partial
           failure every alarm that was already there is kept as well, so nothing is ever lost to a bad run */
        if (failed) {
            old.forEach(function (e) { if (!used[e.id]) next.push(e); });
        } else {
            old.forEach(function (e) {
                if (used[e.id]) return;
                try { A.remove(e.id); }
                catch (e3) {
                    /* it may still be registered: keep it, unverified, so the next sync (or clearAlarms' getAll
                       sweep) asks for it again instead of forgetting an alarm that is still set */
                    next.push({ id: e.id, at: e.at || 0, key: e.key || "", verified: false });
                }
            });
        }
        try { global.localStorage.setItem(ALARM_KEY, JSON.stringify(next)); } catch (e4) {}
        diag({ route: "alarm", synced: Date.now(), count: next.length, added: made.length, kept: kept, failed: failed,
               days: ALARM_DAYS, listLen: L.length, error: lastAlarmError || "", unnamed: sysUnnamed });
        return Promise.resolve(next.length);
    }
    var lastAlarmError = "", lastAlarmAt = 0;
    function alertsOff() { try { return !!(sys && sys.pref && sys.pref("prayerAlerts") === false); } catch (e) { return false; } }
    /* 14 Dec 2026 (owner, measured): switching the alerts OFF did not touch the alarms that were already
       registered - the pref listener in js/prayer.js only pushes the flag to the root daemon, and the only
       place that clears the alarms (alarmSync) ran at start, every six hours, on visibilitychange and on a
       clock change. So a TV holding a month of alarms went on opening the app at every prayer time with the
       switch off. The switch now clears them the moment it is turned off. */
    /* 16 Dec 2026 (owner: «لما اضغط عدم تفعيل التنبيهات في ابرار بيقوم معلق»): the switch's own handler used to
       run the whole alarm sweep inside the pref write, so the settings screen could not repaint until it ended.
       The sweep now starts on the next tick: the switch flips, the screen paints, and only then does the work
       begin (and it runs in slices, see clearAlarms). */
    try {
        if (sys && sys.onPref) sys.onPref("prayerAlerts", function () {
            setTimeout(function () { try { alarmSync(); } catch (ePA) {} }, 0);
        });
    } catch (ePS) {}

    /* v8.9.124: which route carries the prayer alert.
       Root daemon reachable AND holding a fresh prayer schedule: the daemon plays the prayer itself in the background
       (js/prayer.js pushes 30 days of times on every sync), so NO system alarm is registered and the launcher is never
       pulled to the front. No root, or a schedule the daemon never received: the v8.9.121 system alarm starts the
       launcher at the prayer time and the launcher plays the adhan. The route is decided the same way everywhere, and
       written to apl.alarmDiag so Settings > Alert Readiness Check can say which one is in use. */
    /* NOTE (29 Dec 2026): this freshness test is unreachable in Abrar. It only ever decides the daemon route, and
       js/background-engine.js hardcodes APL.bgAudio.available() to Promise.resolve(false) because a store app has no
       daemon - so daemonRoute() is always false and the system alarm is always the route. Left as it is, unchanged,
       because the launcher (which does have a daemon) reads the same idea; do not spend time on it here. */
    var SCHED_KEY = "apl.daemonScheduleAt", SCHED_FRESH_MS = 36 * 3600000, ROUTE_MS = 60000;
    var routeCache = { at: 0, root: false };
    function daemonScheduleFresh() {
        var t = 0;
        try { t = Number(global.localStorage.getItem(SCHED_KEY) || 0); } catch (e) { return false; }
        return t > 0 && (Date.now() - t) < SCHED_FRESH_MS;
    }
    /* One Vetro round trip per minute at most: the retry ladder and every visibility change ask the same question. */
    function daemonRoute() {
        if (!APL.bgAudio || !APL.bgAudio.available) { routeCache = { at: Date.now(), root: false }; return Promise.resolve(false); }
        if (routeCache.at && Date.now() - routeCache.at < ROUTE_MS) return Promise.resolve(routeCache.root);
        var p;
        try { p = Promise.resolve(APL.bgAudio.available()); } catch (e) { p = Promise.resolve(false); }
        return p.then(function (ok) {
            routeCache = { at: Date.now(), root: !!ok && daemonScheduleFresh() };
            return routeCache.root;
        }, function () { routeCache = { at: Date.now(), root: false }; return false; });
    }
    /* "fajr@2026-12-05_12:46" is the daemon's last-fired stamp: is it this prayer, close to this time? */
    function daemonPlayed(stamp, key, at) {
        var m = /^([a-z_]+)@(\d{4})-(\d{2})-(\d{2})_(\d{2}):(\d{2})$/.exec(String(stamp || ""));
        if (!m || (m[1] !== key && m[1].indexOf(key + "_") !== 0)) return false;
        var t = new Date(+m[2], +m[3] - 1, +m[4], +m[5], +m[6], 0, 0).getTime();
        return Math.abs(t - at) <= 15 * 60000;
    }
    function routeName() { return !routeCache.at ? "unknown" : (routeCache.root ? "daemon" : "alarm"); }
    /* Settings asks this before showing the readiness lines, so the answer is measured now and not from a cold cache. */
    function routeCheck() {
        return daemonRoute().then(function (rooted) {
            diag({ route: rooted ? "daemon" : "alarm", routeAt: Date.now(), scheduleAt: Number(global.localStorage.getItem(SCHED_KEY) || 0) });
            return rooted ? "daemon" : "alarm";
        }, function () { return "alarm"; });
    }
    /* v8.9.122: what this TV can do with the alarm path, so a silent failure is never silent again. */
    function alarmState() {
        var A = TZ("alarm"), d = diag();
        return { api: !!A, absolute: !!(global.tizen && global.tizen.AlarmAbsolute), control: !!(global.tizen && global.tizen.ApplicationControl),
                 app: appId() || "", scheduled: alarmList().length, lastError: lastAlarmError, at: lastAlarmAt,
                 off: alertsOff(), route: routeName(), routeAt: routeCache.at, scheduleAt: Number(global.localStorage.getItem(SCHED_KEY) || 0),
                 unnamed: Number(d.unnamed) || 0,   /* 29 Dec 2026: system alarms the app could not name */
                 last: (d && d.lastAlert) || null };   /* v8.9.136: the last alert, what was playing, what resumed */
    }
    /* A real system alarm a minute from now: the only way to prove on a TV that the path fires without waiting for a prayer. */
    function alarmTest(seconds) {
        var A = TZ("alarm"), id = appId();
        var secs = Math.max(10, Math.min(120, Math.floor(Number(seconds) || 60)));
        if (!A || !global.tizen.AlarmAbsolute || !global.tizen.ApplicationControl || !id) {
            lastAlarmError = !A ? "no alarm api" : (!id ? "no app id" : "no alarm classes");
            return Promise.resolve({ ok: false, why: lastAlarmError });
        }
        try {
            var at = new Date(Date.now() + secs * 1000);
            var data = [new global.tizen.ApplicationControlData(ALERT_PARAM, ["fajr"])];
            var ac = new global.tizen.ApplicationControl("http://tizen.org/appcontrol/operation/default", null, null, null, data);
            var aid = A.add(new global.tizen.AlarmAbsolute(at), id, ac);
            lastAlarmError = ""; lastAlarmAt = Date.now();
            return Promise.resolve({ ok: true, id: aid, at: at.getTime() });
        } catch (e) {
            lastAlarmError = (e && e.message) || "add failed";
            return Promise.resolve({ ok: false, why: lastAlarmError });
        }
    }
    var DIAG_KEY = "apl.alarmDiag";
    function diag(patch) {
        var d = {};
        try { d = JSON.parse(global.localStorage.getItem(DIAG_KEY) || "{}") || {}; } catch (e) { d = {}; }
        if (patch) {
            for (var k in patch) if (patch.hasOwnProperty(k)) d[k] = patch[k];
            try { global.localStorage.setItem(DIAG_KEY, JSON.stringify(d)); } catch (e2) {}
        }
        return d;
    }
    /* Do the alarms this app registered still exist in the system? This is what tells whether the TV drops them. */
    function alarmCheck() {
        var A = TZ("alarm"), ids = alarmList(), alive = 0, why = "";
        if (!A) return Promise.resolve({ registered: ids.length, alive: 0, why: "no alarm api" });
        ids.forEach(function (e) {
            try {
                if (typeof A.getRemainingSeconds === "function") { A.getRemainingSeconds(e.id); alive++; }
                else alive++;
            } catch (e) { why = (e && e.message) || "missing"; }
        });
        return Promise.resolve({ registered: ids.length, alive: alive, why: why });
    }
    var LAST_KEY = "apl.lastAlert";
    function lastAlert() { try { return JSON.parse(global.localStorage.getItem(LAST_KEY) || "null"); } catch (e) { return null; } }
    function markAlert(key) { try { global.localStorage.setItem(LAST_KEY, JSON.stringify({ key: key, at: Date.now() })); } catch (e) {} }
    /* Tizen does not wake an app that is already running for an alarm, so a prayer that came in while the launcher was
       behind another app is played the moment the launcher is in front again, if it is still close to the prayer time. */
    function catchUp(minutes) {
        /* always a promise: the answer may need one Vetro round trip (what the daemon last played) */
        return Promise.resolve().then(function () { return catchUpNow(minutes); });
    }
    function catchUpNow(minutes) {
        if (alertsOff()) return "";
        var win = (Number(minutes) || 8) * 60000, now = Date.now(), L = [];
        /* offline, from the saved month: a throw here means the schedule has not loaded yet, and the next return to
           the app asks again. Left as it is - not a route decision, so nothing to distinguish. */
        try { L = (APL.prayer && APL.prayer.list) ? (APL.prayer.list() || []) : []; } catch (e) { return ""; }
        var best = null;
        L.forEach(function (t) {
            if (!t || !t.at || t.key === "sunrise" || !FILES[t.key]) return;
            var at = t.at.getTime ? t.at.getTime() : Number(t.at);
            if (!at || at > now || now - at > win) return;
            if (!best || at > best.at) best = { key: t.key, at: at };
        });
        if (!best) return "";
        var la = lastAlert();
        if (la && la.key === best.key && la.at >= best.at) return "";
        var fire = function (daemonStamp) {
            if (daemonPlayed(daemonStamp, best.key, best.at)) {
                /* the root daemon already played this prayer in the background: never play it a second time in the app */
                markAlert(best.key);
                diag({ catchUpSkipped: best.key, daemon: String(daemonStamp || "").slice(0, 40) });
                return "";
            }
            markAlert(best.key);
            try { play(best.key); } catch (e3) {}
            return best.key;
        };
        return daemonRoute().then(function (rooted) {
            if (!rooted || !APL.bgAudio || !APL.bgAudio.lastFired) return fire("");
            try {
                return Promise.resolve(APL.bgAudio.lastFired()).then(function (lf) { return fire(lf && lf.prayer); },
                                                                  function () { return fire(""); });
            } catch (e4) { return fire(""); }
        }, function () { return fire(""); });
    }
    /* Which prayer the launcher was started for (an alarm), or "" for a normal start. */
    /* 29 Dec 2026 (owner, from the launcher's 8.9.375): "there is no alert parameter" and "the read threw" used to
       be the same empty string, and alarmPlay() reads that as "no alert" - so an alarm launch whose app-control read
       failed opened the app at the prayer time and played nothing, with no line anywhere. Three answers now:
       a prayer key, "none" (nothing asked for), "error" (we could not tell). The last one is written to the
       diagnostic line so the next start says what happened. */
    function alertFromLaunch() {
        var failed = false;
        try {
            var app = global.tizen && global.tizen.application ? global.tizen.application.getCurrentApplication() : null;
            var ctl = app && app.getRequestedAppControl ? app.getRequestedAppControl() : null;
            var data = ctl && ctl.appControl ? ctl.appControl.data : null;
            for (var i = 0; data && i < data.length; i++) {
                if (data[i] && data[i].key === ALERT_PARAM) {
                    var v = data[i].value;
                    return String((v && v[0]) || "");
                }
            }
        } catch (e) { failed = true; }
        try { var m = /[?&]apl_alert=([a-z_]+)/.exec(String(global.location && global.location.search || "")); if (m) return m[1]; } catch (e2) { failed = true; }
        if (failed) { try { diag({ launchRead: "failed", launchReadAt: Date.now() }); } catch (eD) {} return "error"; }
        return "none";
    }
    /* The screen must be on and the TV must not be muted, or the azan plays to nobody. The mute is put back after. */
    var alarmRestore = null;   /* the mute to put back when the adhan ends, if we are the ones who unmuted */
    function alarmAudible() {
        try { var P = TZ("power"); if (P && P.request) P.request("SCREEN_NORMAL"); } catch (e) {}
        var AC = TZ("tvaudiocontrol"), was = false;
        if (!AC || !AC.getMute || !AC.setMute) return function () {};
        try { was = !!AC.getMute(); }
        catch (e2) { try { diag({ mute: "failed", muteAt: Date.now() }); } catch (eM) {} return function () {}; }
        if (!was) return function () {};
        /* 13 Dec 2026 (panel): the mute went back on a blind 20-second timer, so a viewer who unmuted the TV to
           keep listening was muted again under their hand. A mute change the app did not make is the viewer's, and
           it cancels the restore. The window around our own setMute keeps our change from counting as theirs. */
        var userMute = false, ours = 0;
        try {
            if (AC.registerVolumeChangeListener) AC.registerVolumeChangeListener(function () { if (Date.now() - ours > 400) userMute = true; });
        } catch (e5) {}
        ours = Date.now();
        /* 29 Dec 2026: a mute that will not lift is not a silent detail - the adhan plays to nobody, so it is
           written to the diagnostic line instead of disappearing */
        try { AC.setMute(false); }
        catch (e3) { try { diag({ mute: "failed", muteAt: Date.now() }); } catch (eM2) {} return function () {}; }
        return function () { alarmRestore = null; if (userMute) return; try { AC.setMute(true); } catch (e4) {} };
    }
    function alarmPlay() {
        if (alertsOff()) return "";
        var key = alertFromLaunch();
        if (!key || key === "none") return "";      /* nothing asked for: not an alert, not a failure */
        if (key === "error") return "";             /* the launch reason could not be read: recorded, nothing to play */
        diag({ launch: key, launchAt: Date.now() });
        /* 13 Dec 2026 (panel): an alarm launch plays the adhan without going through catchUpNow, so it was not
           recorded either - the same prayer could play again on the next return to the app. */
        markAlert(key);
        var restore = alarmAudible();
        /* the 20 s timer is only the fallback for an alert that never reports its end; finish() puts the mute back
           the moment the adhan is over, which is what the viewer expects */
        alarmRestore = restore;
        setTimeout(function () { if (alarmRestore) alarmRestore(); }, 20000);
        /* v8.9.125: an alarm launch opens the small adhan card instead of the Home screen. It is one DOM node with an
           inline star, no library and no image, and the sound starts on the very next line; the card is closed by
           finish() the moment the adhan ends, so the TV returns to the screen that was there before the alarm. */
        alarmLaunchKey = key;
        /* the sound is asked for first and the screen is painted after it, so nothing waits on the layout */
        try { play(FILES[key] ? key : "isha"); } catch (e) {}
        try {
            if (APL.adhanScreen && APL.adhanScreen.show) {
                APL.adhanScreen.show({ key: key, holdMs: key === "maghrib_ramadan" ? 26000 : 22000 });
            }
        } catch (e0) {}
        return key;
    }
    if (global.document) {
        var armOnce = false;
        function arm() {
            if (armOnce) return;
            armOnce = true;
            /* v8.9.125: an alarm launch shows the card and starts the adhan first, before anything else boots */
            try { alarmPlay(); } catch (e) {}
            /* review: the month is re-registered every six hours, on every return to the app (visibilitychange
               below) and whenever the TV's clock or zone changes, so a month of alarms is always in place */
            try { setInterval(function () { try { alarmSync(); } catch (e3) {} }, 6 * 3600 * 1000); } catch (e1) {}
            /* the prayer times load late on a cold start, so the sync repeats until it registers at least one alarm */
            [2500, 12000, 30000, 60000, 120000].forEach(function (ms) {
                setTimeout(function () {
                    try {
                        alarmSync().then(function (n) {
                            if (n > 0) diag({ firstOkAt: ms });
                        }, function () {});
                    } catch (e2) {}
                }, ms);
            });
        }
        try {
            if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", arm);
            else arm();
        } catch (e0) { arm(); }
        /* the user comes back from another app: re-arm for the rest of the day (a no-op when it is already armed) */
        /* the TV's clock or time zone changed: the absolute alarms are now at the wrong wall clock, re-register them */
        try {
            if (global.tizen && global.tizen.time && typeof global.tizen.time.setDateTimeChangeListener === "function") {
                global.tizen.time.setDateTimeChangeListener(function () { try { alarmSync(); } catch (eT) {} });
            }
            if (global.tizen && global.tizen.time && typeof global.tizen.time.setTimezoneChangeListener === "function") {
                global.tizen.time.setTimezoneChangeListener(function () { try { alarmSync(); } catch (eZ) {} });
            }
        } catch (eTC) {}
        try { if (global.document && typeof document.addEventListener === "function") document.addEventListener("visibilitychange", function () {
            if (document.hidden) return;
            try { alarmSync(); } catch (e) {}
            try { catchUp(8); } catch (e2) {}
        }); } catch (e1) {}
    }
    /* v8.9.121: end of the alarm path */

    APL.prayerAlert = {
        play: play,
        test: function (key) { play(key || "isha"); },
        /* v8.7.35: the Background Test. The TV's root daemon waits and plays, so it works with another app in front. */
        testLater: function (key, seconds) {
            var k = FILES[key] ? key : "dhuhr";
            if (!APL.bgAudio || !APL.bgAudio.playAlertIn) return Promise.resolve(false);
            return APL.bgAudio.playAlertIn(k, seconds || 8, volume(), sys.pref("radioDuringAlert") !== false);
        },
        isPlaying: function () { return !!playingKey; },
        /* the trial row in Settings > Sound and alerts (17 Dec 2026) */
        testSound: testSound, stopTest: stopTest, testSoundState: testSoundState,
        /* for the measurement only: which alert has the speaker, and which one lost its sound to it */
        _state: function () { return { playing: playingKey, held: heldAlert && heldAlert.key, waiting: afterQueue.length }; },
        _finish: finish,
        /* a card that must not be hidden under the prayer alert asks for this: it runs now, or when the
           prayer alert ends. tasks.js uses it so a task due in the prayer's minute still shows. */
        isPrayerBusy: prayerBusy, afterPrayerAlert: afterPrayerAlert,
        _isPrayerAlert: isPrayerAlert,     /* v8.9.136: tested on its own: a prayer alert resumes nothing */
        _sourcesPlaying: sourcesPlaying,
        alarmSync: alarmSync, clearAlarms: clearAlarms, alarmPlay: alarmPlay, alertFromLaunch: alertFromLaunch,
        alarmState: alarmState, alarmTest: alarmTest, catchUp: catchUp, alarmCheck: alarmCheck, alarmDiag: diag,
        routeCheck: routeCheck, daemonRoute: daemonRoute, daemonPlayed: daemonPlayed,
        filesPresent: function () {
            var ok = {};
            ["fajr", "dhuhr", "asr", "maghrib", "isha"].forEach(function (k) { ok[k] = asset(FILES[k]); });
            return ok;
        }
    };
})(window);
