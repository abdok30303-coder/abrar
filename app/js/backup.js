/* ============================================================
   backup.js — saving the settings and the app order.

   What is saved: every launcher key kept on the screen
   (localStorage "apl.*"): the preferences, each profile's layout,
   hidden apps and statistics, the folders, the weather and prayer
   place, the radio settings. Not the backups themselves.

   Three places:
     - on the screen, as snapshots (the last 10 are kept, plus one
       automatic snapshot a day);
     - in a file, in the app's own private folder (wgt-private),
       one file per backup, named with its date;
     - back from either of them: choosing a snapshot restores it and
       the launcher restarts.

   On a PC (preview) the file is downloaded and chosen with the
   browser's own file picker instead.
   ============================================================ */
(function (global) {
    "use strict";
    function TX(s) { return APL.tx ? APL.tx(s) : s; }   /* French: the English text is the key into lang-fr.js; missing = English */

    var APL = global.APL, sys = APL && APL.sys;
    if (!APL || !sys) return;

    var STORE = "apl.backups";             // snapshots kept on the screen
    /* Abrar keeps its backup files in its own private folder on the screen (wgt-private), through the
       platform's file API: no root, no shell, and nothing outside the app can read them. */
    var DIR = "wgt-private";
    var MAX = 10;
    var running = false;

    /* ---------- what a backup holds ---------- */
    /* v8.9.97: caches and the backups' own copies are not part of a backup (they are rebuilt, and they filled the storage), and a restore leaves them alone */
    /* 13 Dec 2026 (panel, measured): apl.riyad.cache.<version> is 3,000,533 characters of unpacked hadith
       written once per install. It was not skipped, so every snapshot carried 3.1MB, apl.backups could
       never be written (quota), and the daily backup failed in silence with pack.saved = false. A cache is
       rebuilt from the package, so it is not part of a backup. */
    var SKIP = /^apl\.(backups|appsCache|onlineIcons|onlineIconsMiss|appArt|errlog|gen|riyad\.cache)/;
    function collect() {
        var data = {};
        try {
            for (var i = 0; i < global.localStorage.length; i++) {
                var k = global.localStorage.key(i);
                if (!k || k.indexOf("apl.") !== 0 || SKIP.test(k)) continue;
                data[k] = global.localStorage.getItem(k);
            }
        } catch (e) {}
        return data;
    }

    function stamp(d) {
        d = d || new Date();
        function two(n) { return (n < 10 ? "0" : "") + n; }
        return d.getFullYear() + two(d.getMonth() + 1) + two(d.getDate()) + "-" + two(d.getHours()) + two(d.getMinutes()) + two(d.getSeconds());
    }
    function isoText(ms) {
        var d = new Date(ms);
        function two(n) { return (n < 10 ? "0" : "") + n; }
        return d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate()) + " " + two(d.getHours()) + ":" + two(d.getMinutes());
    }

    function make(reason) {
        var pack = {
            format: "apl-backup/1",
            at: Date.now(),
            launcher: sys.version,
            model: (sys.product && sys.product().model) || "",
            reason: reason || "manual",
            profiles: (sys.profiles && sys.profiles.list()) || [],
            data: collect()
        };
        return pack;
    }

    /* ---------- snapshots on the screen ---------- */
    function list() {
        var all = [];
        try { all = JSON.parse(global.localStorage.getItem(STORE) || "[]") || []; } catch (e) { all = []; }
        if (!Array.isArray(all)) {
            try { var raw = global.localStorage.getItem(STORE); if (raw !== null) global.localStorage.setItem(STORE + ".corrupt", raw); } catch (e2) {}
            all = [];
        }
        /* cgn-15: a damaged index can hold non-entries (null, numbers) that crashed sort/add/buildMain */
        all = all.filter(function (b) { return b && typeof b === "object" && typeof b.at === "number" && b.data && typeof b.data === "object" && !Array.isArray(b.data); });
        return all.slice().sort(function (a, b) { return b.at - a.at; });
    }
    function writeList(all) {
        try { var cur = global.localStorage.getItem(STORE); if (cur) { try { JSON.parse(cur); } catch (pe) { global.localStorage.setItem(STORE + ".corrupt", cur); } } } catch (e1) {}
        try { global.localStorage.setItem(STORE, JSON.stringify(all.slice(0, MAX))); return true; } catch (e) { return false; }
    }
    function add(pack) {
        var all = list();
        all.unshift(pack);
        // The automatic ones do not push a manual backup out: keep the last 3 automatic at most
        var autos = all.filter(function (b) { return b.reason === "auto"; });
        if (autos.length > 3) {
            var drop = {};
            autos.slice(3).forEach(function (b) { drop[b.at] = true; });
            all = all.filter(function (b) { return !drop[b.at]; });
        }
        /* only the newest before-restore snapshot is kept: it must not push the manual backups out */
        var undo = all.filter(function (b) { return b.reason === "before-restore"; });
        if (undo.length > 1) {
            var d2 = {};
            undo.slice(1).forEach(function (b) { d2[b.at] = true; });
            all = all.filter(function (b) { return !d2[b.at]; });
        }
        pack.saved = writeList(all) !== false;
        return pack;
    }

    function backupNow(reason) {
        var pack = make(reason);
        add(pack);
        return pack;
    }

    function remove(at) {
        var all = list().filter(function (b) { return b.at !== at; });
        writeList(all);
    }

    function removeAll() {
        writeList([]);
    }

    /* A snapshot a day, kept on the screen: the first start-up of the day makes one. */
    function autoDaily() {
        if (sys.pref("autoBackup") === false) return;
        var all = list(), last = all.filter(function (b) { return b.reason === "auto"; })[0];
        var day = 24 * 3600 * 1000;
        if (last && Date.now() - last.at < day) return;
        var pack = add(make("auto"));
        /* 13 Dec 2026 (panel, measured): with the 3MB hadith cache inside every snapshot the daily backup could
           never be written and nothing said so - the screen showed no backup at all and the user found out only
           when a restore was refused. The cache is out of the snapshot now, and a failure still leaves a trace
           in the error log (Settings > Performance > Error Log) instead of silence. */
        if (pack && pack.saved === false && global.APL_ERRLOG && global.APL_ERRLOG.push) {
            global.APL_ERRLOG.push("backup", "the daily backup was not saved (storage full)", "backup.autoDaily");
        }
        return pack;
    }

    /* ---------- restore ---------- */
    /* v8.9.108 (review 2): a restore used to write the backup's keys and then delete every apl.* key the
       backup did not have, so a backup taken before the tasks, the occasions, the adhkar progress or the
       qada log existed silently wiped them. It merges now: the backup's keys are written, keys the backup
       never knew about stay exactly as they are, and the viewer sees the counts before anything is touched. */
    function snapshotOfCurrent() {
        var have = {}, k, i;
        try {
            for (i = 0; i < global.localStorage.length; i++) { k = global.localStorage.key(i); if (k) have[k] = global.localStorage.getItem(k); }
        } catch (e) {}
        return have;
    }
    function plan(pack) {
        var out = { ok: false, write: [], keep: [], same: 0, keys: 0, version: "" }, have = {}, k;
        if (!pack || !pack.data || typeof pack.data !== "object" || Array.isArray(pack.data)) return out;
        have = snapshotOfCurrent();
        for (k in pack.data) {
            if (!Object.prototype.hasOwnProperty.call(pack.data, k)) continue;
            if (k.indexOf("apl.") !== 0 || SKIP.test(k) || k === STORE) continue;
            if (typeof pack.data[k] !== "string") continue;
            out.keys++;
            if (Object.prototype.hasOwnProperty.call(have, k) && have[k] === pack.data[k]) out.same++;
            else out.write.push(k);
        }
        if (!out.keys) return out;
        out.version = String(pack.launcher || pack.version || "");   /* the launcher version the backup was taken on */
        for (k in have) {
            if (!Object.prototype.hasOwnProperty.call(have, k)) continue;
            if (k.indexOf("apl.") !== 0 || SKIP.test(k) || k === STORE) continue;
            if (!Object.prototype.hasOwnProperty.call(pack.data, k)) out.keep.push(k);
        }
        out.ok = true;
        return out;
    }
    /* v8.9.108 (audit): a restore is only "done" when every key reads back as written. The safety copy must be saved
       first (if it cannot be, nothing is touched), each write is read back, and if any key failed the keys already
       written are put back to what they were, so a half restore is never left behind or reported as success. */
    function apply(pack) {
        var p = plan(pack);
        if (!p.ok) return { ok: false, reason: "invalid", wrote: 0, kept: 0, failed: 0 };
        var before = snapshotOfCurrent();
        // A snapshot of the current state first: a restore can be undone
        var safety = make("before-restore");
        add(safety);
        if (safety.saved === false) return { ok: false, reason: "nosafety", wrote: 0, kept: p.keep.length, failed: 0 };
        var failed = 0, done = [];
        p.write.forEach(function (k) {
            try {
                global.localStorage.setItem(k, pack.data[k]);
                done.push(k);
                if (global.localStorage.getItem(k) !== pack.data[k]) failed++;
            } catch (e) { failed++; }
        });
        var back = 0;
        if (failed) {
            done.forEach(function (k) {
                try {
                    if (Object.prototype.hasOwnProperty.call(before, k)) global.localStorage.setItem(k, before[k]); else global.localStorage.removeItem(k);
                    back++;
                } catch (e) {}
            });
        }
        return { ok: failed === 0, reason: failed ? "storage" : "", wrote: failed ? 0 : p.write.length, kept: p.keep.length, failed: failed, rolledBack: back };
    }

    function restore(pack, then) {
        var p = plan(pack);
        if (!p.ok) { if (APL.toast) APL.toast(APL.t("This backup is not valid"), true); return; }
        var ar = String(APL.lang || "en").indexOf("ar") === 0;
        var msg = ar
            ? ("هيتكتب " + APL.digits(p.write.length) + " مفتاح من النسخة. " +
               (p.keep.length ? (APL.digits(p.keep.length) + " مفتاح عندك مش موجود في النسخة هيفضل زي ما هو. ") : "") +
               (p.version ? ("النسخة: " + p.version + ". ") : "") +
               "نسخة أمان من وضعك الحالي بتتحفظ الأول، والتطبيق بيعيد التشغيل بعدها.")
            : (p.write.length + " saved keys will be written from this backup. " +
               (p.keep.length ? (p.keep.length + " keys on this screen are not in the backup and will stay as they are. ") : "") +
               (p.version ? ("Version: " + p.version + ". ") : "") +
               "A safety copy of the current state is saved first, and the app restarts after.");
        var go = function () {
            var r = apply(pack);
            if (!r.ok) {
                if (APL.toast) APL.toast(r.reason === "nosafety"
                    ? (ar ? "الاسترجاع اتلغى: مقدرتش أحفظ نسخة أمان، ومفيش حاجة اتغيّرت" : TX("The restore was cancelled: the safety copy could not be saved, nothing was changed"))
                    : (ar ? "الاسترجاع ما كملش: المساحة مش كفاية، ورجّعت كل حاجة زي ما كانت" : TX("The restore did not finish: not enough space, everything was put back as it was")), true);
                return;
            }
            setTimeout(function () { if (then) then(); global.location.reload(); }, 450);
        };
        if (APL.alert) {
            APL.alert({ title: APL.t("Restore this backup?"), message: msg,
                buttons: [{ label: APL.t("Restore"), run: go }, { label: APL.t("Cancel") }] });
            return;
        }
        go();
    }

    /* ---------- the files in Abrar's own folder ---------- */
    function fileName(pack) { return "apl-backup-" + stamp(new Date(pack.at)) + (pack.reason === "auto" ? "-auto" : "") + ".json"; }

    function withDir(fn) {
        return new Promise(function (resolve, reject) {
            var tz = global.tizen;
            if (!tz || !tz.filesystem) { reject(new Error(APL.t("Not available here"))); return; }
            try {
                tz.filesystem.resolve("wgt-private", function (dir) {
                    try { resolve(fn(dir)); } catch (e) { reject(e); }
                }, function (e) { reject(new Error((e && e.message) || APL.t("Not available here"))); }, "rw");
            } catch (e) { reject(e); }
        });
    }

    function exportToFile(pack) {
        pack = pack || make("manual");
        add(pack);
        if (sys.PREVIEW) {
            download(pack);
            return Promise.resolve({ preview: true, path: APL.t("your computer") });
        }
        var name = fileName(pack), text = JSON.stringify(pack);
        return withDir(function (dir) {
            try { dir.deleteFile(name); } catch (e) {}
            return new Promise(function (resolve, reject) {
                var f = dir.createFile(name);
                f.openStream("w", function (stream) {
                    try { stream.write(text); stream.close(); resolve({ path: name }); }
                    catch (e) { try { stream.close(); } catch (e2) {} reject(e); }
                }, function (e) { reject(e); }, "UTF-8");
            });
        });
    }

    function download(pack) {
        try {
            var blob = new global.Blob([JSON.stringify(pack, null, 1)], { type: "application/json" });
            var url = global.URL.createObjectURL(blob);
            var a = document.createElement("a");
            a.href = url;
            a.download = "apl-backup-" + stamp(new Date(pack.at)) + ".json";
            document.body.appendChild(a);
            a.click();
            setTimeout(function () { document.body.removeChild(a); global.URL.revokeObjectURL(url); }, 1000);
        } catch (e) {}
    }

    function filesOnScreen() {
        if (sys.PREVIEW) return Promise.resolve([]);
        return withDir(function (dir) {
            return new Promise(function (resolve) {
                dir.listFiles(function (files) {
                    resolve((files || []).filter(function (f) {
                        return f && !f.isDirectory && /^apl-backup-[A-Za-z0-9._-]+\.json$/.test(String(f.name));
                    }).map(function (f) { return String(f.name); }).sort());
                }, function () { resolve([]); });
            });
        }).catch(function () { return []; });
    }

    function importFromFile(name) {
        name = String(name || "");
        if (!/^apl-backup-[A-Za-z0-9._-]+\.json$/.test(name)) return Promise.reject(new Error(APL.t("No backup file found in {path}", { path: DIR })));
        return withDir(function (dir) {
            return new Promise(function (resolve, reject) {
                var f;
                try { f = dir.resolve(name); } catch (e) { reject(new Error(APL.t("No backup file found in {path}", { path: DIR }))); return; }
                f.openStream("r", function (stream) {
                    var text = "";
                    try { text = stream.read(stream.bytesAvailable); stream.close(); } catch (e) { try { stream.close(); } catch (e2) {} }
                    var pack = null;
                    try { pack = JSON.parse(text); } catch (e) { pack = null; }
                    if (!pack || !pack.data) { reject(new Error(APL.t("No backup file found in {path}", { path: DIR }))); return; }
                    restore(pack);
                    resolve(pack);
                }, function () { reject(new Error(APL.t("No backup file found in {path}", { path: DIR }))); }, "UTF-8");
            });
        });
    }

    /* The newest file in the folder, without choosing one with the remote. */
    function importLatest() {
        return filesOnScreen().then(function (list) {
            if (!list.length) throw new Error(APL.t("No backup file found in {path}", { path: DIR }));
            return importFromFile(list[list.length - 1]);
        });
    }

    /* ---------- the page ---------- */
    var root, bodyEl, titleEl, subEl, hintEl, nav, tiles = [], openFlag = false, mode = "main", importArmedUntil = 0;

    function el(tag, cls, html) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (html !== undefined) e.innerHTML = html;
        return e;
    }

    function card(label, value, note, run, badge) {
        var c = el("div", "aplx-card",
            '<div class="aplx-card__label">' + label + "</div>" +
            '<div class="aplx-card__value">' + value + (badge ? ' <span class="aplx-badge ' + badge.cls + '">' + badge.text + "</span>" : "") + "</div>" +
            (note ? '<div class="aplx-card__note">' + note + "</div>" : ""));
        c.addEventListener("click", function () { run && run(); });
        tiles.push({ el: c, run: run || function () {} });
        return c;
    }
    function row(label, sub, value, run) {
        var r = el("div", "aplx-row",
            '<div class="aplx-row__main"><span class="aplx-row__label">' + label + "</span>" +
            (sub ? '<span class="aplx-row__sub">' + sub + "</span>" : "") + "</div>" +
            (value ? '<span class="aplx-row__value">' + value + "</span>" : ""));
        r.addEventListener("click", function () { run && run(); });
        tiles.push({ el: r, run: run || function () {} });
        return r;
    }

    function buildMain() {
        bodyEl.innerHTML = "";
        tiles = [];
        titleEl.textContent = APL.t("Save Settings and App Order");
        subEl.textContent = APL.t("The backup follows each profile: its layout, its hidden apps, its statistics.");

        var row1 = el("div", "aplx-cards");
        row1.appendChild(card(APL.t("Back Up Now"), "⤓", APL.t("A snapshot of every setting and every profile, kept on this screen."),
            function () {
                var made = backupNow("manual");
                if (APL.toast) APL.toast(made.saved === false ? APL.t("Not enough storage to save the backup") : APL.t("Backup created"), true);
                render();
            }));
        row1.appendChild(card(APL.t("Export to the Screen's Storage"), "↗", APL.t("Abrar's private folder"),
            function () {
                exportToFile(make("manual")).then(function (r) {
                    if (APL.toast) APL.toast(APL.t("Backup exported to {path}", { path: r.path }), true);
                }, function (e) { if (APL.toast) APL.toast(e.message); });
            }));
        row1.appendChild(card(APL.t("Automatic Backup"),
            sys.pref("autoBackup") === false ? APL.t("Off") : APL.t("On"),
            APL.t("A snapshot a day, kept on this screen."),
            function () { sys.setPref("autoBackup", sys.pref("autoBackup") === false); render(); },
            { cls: sys.pref("autoBackup") === false ? "aplx-badge--off" : "aplx-badge--on",
              text: sys.pref("autoBackup") === false ? APL.t("Off") : APL.t("On") }));
        bodyEl.appendChild(row1);

        var row2 = el("div", "aplx-cards");
        row2.appendChild(card(APL.t("Import from the Screen's Storage"), "↘", APL.t("Abrar's private folder"),
            function () {
                /* cgn: an import replaces every setting on this profile, so the first press only arms it */
                var now = Date.now();
                if (now > importArmedUntil) {
                    importArmedUntil = now + 8000;
                    if (APL.toast) APL.toast(APL.t("Import replaces every setting. Press again to confirm."), true);
                    return;
                }
                importArmedUntil = 0;
                importLatest().then(function () {
                    if (APL.toast) APL.toast(APL.t("Backup imported from {path}", { path: DIR }), true);
                }, function (e) { if (APL.toast) APL.toast(e.message); });
            }));
        row2.appendChild(card(APL.t("Restore"), "⟲", APL.t("Settings and app order restored"),
            function () {
                var all = list();
                if (!all.length) { if (APL.toast) APL.toast(APL.t("No backup yet")); return; }
                mode = "restore";
                render();
            }));
        bodyEl.appendChild(row2);

        var head = el("p", "aplpage__sub", APL.t("Backups on this Screen"));
        bodyEl.appendChild(head);
        var box = el("div", "aplx-list");
        var all = list();
        if (!all.length) {
            box.appendChild(row(APL.t("No backup yet"), "", "", null));
        } else {
            all.forEach(function (b) {
                box.appendChild(row(isoText(b.at), (b.reason === "auto" ? APL.t("Automatic") : APL.t("Manual")) + " · " +
                    Object.keys(b.data || {}).length + " " + APL.t("keys") + " · " + String(b.launcher || "").replace(/[<>&"']/g, ""),
                    "", function () { APL.alert({
                        title: APL.t("Backup"), focus: 1,
                        message: isoText(b.at) + " (" + (b.reason === "auto" ? APL.t("Automatic") : APL.t("Manual")) + ")",
                        buttons: [
                            { label: APL.t("Cancel") },
                            { label: APL.t("Restore"), run: function () { restore(b); } },
                            { label: APL.t("Delete"), destructive: true, run: function () {
                                remove(b.at);
                                if (APL.toast) APL.toast(APL.t("Backup deleted"), true);
                                render();
                            } }
                        ]
                    }); }));
            });
        }
        bodyEl.appendChild(box);
        hintEl.textContent = APL.t("Abrar's private folder");
    }

    function render() {
        /* v8.9.97: the "Restore" card used to set mode "restore" and nothing drew it; the list of backups is on this screen, so it now jumps to the first one */
        var jump = (mode === "restore"); mode = "main";
        buildMain();
        nav.setTiles(tiles.map(function (t) { return t.el; }), true);
        if (tiles.length) nav.focus(jump && tiles.length > 5 ? 5 : 0);
    }

    function open() {
        if (openFlag) { render(); return; }
        if (!root) {
            root = el("section", "aplpage aplpage--glass");
            var head = el("div", "aplpage__head"), wrap = el("div", "aplpage__titlewrap");
            titleEl = el("h1", "aplpage__title");
            subEl = el("p", "aplpage__sub");
            wrap.appendChild(titleEl); wrap.appendChild(subEl);
            head.appendChild(wrap);
            bodyEl = el("div", "aplpage__body");
            hintEl = el("p", "aplpage__hint");
            root.appendChild(head); root.appendChild(bodyEl); root.appendChild(hintEl);
            document.body.appendChild(root);
            nav = new APL.Nav({
                onSelect: function (i) { if (tiles[i] && tiles[i].run) tiles[i].run(); },
                onBack: function () { close(); }
            });
        }
        mode = "main";
        openFlag = true;
        if (bodyEl) bodyEl.scrollTop = 0;
        render();
        (APL.showScreen ? APL.showScreen(root) : root.classList.add("is-open"));
        document.body.classList.add("has-aplpage");
        APL.pushNav(nav);
    }
    function close() {
        if (!openFlag) return;
        openFlag = false;
        (APL.hideScreen ? APL.hideScreen(root) : root.classList.remove("is-open"));
        document.body.classList.remove("has-aplpage");
        APL.popNav(nav);
    }

    APL.backup = {
        open: open,
        close: close,
        isOpen: function () { return openFlag; },
        list: list,
        backupNow: backupNow,
        remove: remove,
        removeAll: removeAll,
        restore: restore,
        _plan: plan,
        _apply: apply,
        exportToFile: exportToFile,
        importLatest: importLatest,
        filesOnScreen: filesOnScreen,
        collect: collect,
        autoDaily: autoDaily
    };

    setTimeout(autoDaily, 12000);
})(window);
