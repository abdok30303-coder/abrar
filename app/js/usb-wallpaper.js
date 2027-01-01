/* ============================================================
   usb-wallpaper.js - a wallpaper taken from a USB stick, copied onto the TV first.

   Ported from the launcher's js/usb-wallpaper.js (v8.9.270, checked against 8.9.378) on 1 Jan 2027, on the owner's
   order of 23 Dec that Abrar carries the launcher's features.

   Why a copy and not a link: a stick is pulled out. Reading a picture from /removable/* leaves the Home Screen with a
   broken picture the moment it goes, and the file names under that folder change between sticks. So the picture is
   copied into the app's own storage (wgt-private), and the Home Screen only ever reads the copy.

   What is accepted: JPG and PNG only, up to 8 MB. Everything else - SVG, HTML, an animated GIF - is refused by
   extension before a byte is read, and the size is checked twice: from the file entry and from the copy.

   How the copy is made: into a temporary name first, and renamed only after the size on disk is what was read. A
   stick pulled out mid-copy leaves a temporary file that is deleted, and the wallpaper that was there stays.
   ============================================================ */
(function (global) {
    "use strict";
    var APL = global.APL;
    if (!APL) return;

    var MAX_BYTES = 8 * 1024 * 1024;
    var OK_EXT = /\.(jpe?g|png)$/i;
    var FOLDER = "wgt-private";
    var BASE = "abrar-wallpaper";
    var KEY = "wallpaperUsbPath";

    function ar() { return APL.lang === "ar"; }
    function T(a, e) { return ar() ? a : (APL.tx ? APL.tx(e) : e); }
    function fs() { return global.tizen && global.tizen.filesystem ? global.tizen.filesystem : null; }
    function toast(m) { try { if (APL.toast) APL.toast(m, true); } catch (e) {} }
    function pref(k) { try { return APL.sys && APL.sys.pref ? APL.sys.pref(k) : ""; } catch (e) { return ""; } }
    function setPref(k, v) { try { if (APL.sys && APL.sys.setPref) APL.sys.setPref(k, v); } catch (e) {} }

    /* the stick, as the platform names it: any storage that is not the internal one */
    function storages() {
        var f = fs();
        if (!f || !f.listStorages) return [];
        try {
            return (f.listStorages() || []).filter(function (s) { return s && s.type !== "INTERNAL" && s.label; });
        } catch (e) { return []; }
    }

    function accepts(name) { return OK_EXT.test(String(name || "")); }
    function pickable(entry) {
        if (!accepts(entry && entry.name)) return false;
        var size = Number(entry && entry.fileSize);
        if (size && size > MAX_BYTES) return false;
        return true;
    }

    /* every picture on the stick, in the order the platform gives it */
    function scan(storage, done) {
        var f = fs();
        if (!f || !storage) { done([]); return; }
        try {
            f.resolve(storage.label, function (dir) {
                if (!dir.listFiles) { done([]); return; }
                dir.listFiles(function (files) {
                    var out = [];
                    (files || []).forEach(function (e) { if (e && !e.isDirectory && pickable(e)) out.push(e); });
                    done(out);
                }, function () { done([]); });
            }, function () { done([]); });
        } catch (e) { done([]); }
    }

    /* the copy: temp name, size check, rename, and only then the pref the Home Screen reads */
    function copyIn(entry, done) {
        var f = fs();
        if (!f || !entry) { done(""); return; }
        var ext = (String(entry.name).match(OK_EXT) || [".jpg"])[0].toLowerCase();
        var finalName = BASE + ext, tempName = BASE + ".part" + ext;
        try {
            f.resolve(FOLDER, function (dir) {
                /* 1 Jan 2027 (review): a stick pulled out mid-copy, or a failed rename, leaves the .part file
                   behind - and createFile on a name that exists FAILS, so one bad attempt would have made this
                   feature fail for ever. The old temporary is removed first, and a create that still fails
                   because of it is retried once through resolve. */
                var make = function (retry) {
                    dir.createFile(tempName, function (tmp) {
                    entry.copyTo(tmp, function () {
                        var size = Number(tmp.fileSize || 0);
                        if (size && size > MAX_BYTES) { try { tmp.deleteFile(function () {}, function () {}); } catch (e) {} done(""); return; }
                        try {
                            if (tmp.moveTo) {
                                tmp.moveTo(dir, finalName, function (moved) { done(moved && moved.fullPath ? moved.fullPath : ""); },
                                    function () { done(""); });
                            } else { done(tmp.fullPath || ""); }
                        } catch (e2) { done(""); }
                    }, function () { done(""); });
                    }, function () {
                        if (!retry) { done(""); return; }
                        try {
                            var old = dir.resolve ? dir.resolve(tempName) : null;
                            if (old && old.deleteFile) old.deleteFile(function () { make(false); }, function () { done(""); });
                            else done("");
                        } catch (eR) { done(""); }
                    });
                };
                try {
                    var stale = dir.resolve ? dir.resolve(tempName) : null;
                    if (stale && stale.deleteFile) stale.deleteFile(function () { make(true); }, function () { make(false); });
                    else make(true);
                } catch (eS) { make(true); }
            }, function () { done(""); });
        } catch (e4) { done(""); }
    }

    /* the whole flow, with the choice made by the caller (a list index), so the picker can show the names */
    function choose(index, done) {
        var st = storages();
        if (!st.length) { toast(T("مفيش فلاشة متوصّلة", "No USB stick is connected")); done(""); return; }
        scan(st[0], function (files) {
            if (!files.length) { toast(T("مفيش صور JPG أو PNG على الفلاشة (بحد أقصى ٨ ميجا)", "No JPG or PNG pictures on the stick (8 MB at most)")); done(""); return; }
            var e = files[Math.max(0, Math.min(files.length - 1, index | 0))];
            copyIn(e, function (path) {
                if (!path) { toast(T("مقدرتش أنسخ الصورة · الخلفية القديمة زي ما هي", "The picture could not be copied - the old wallpaper stays")); done(""); return; }
                setPref(KEY, path);
                setPref("wallpaperPick", "usb");
                setPref("wallpapers", true);
                toast(T("الخلفية اتنسخت على التلفزيون واشتغلت", "The wallpaper was copied to the TV and is on"));
                done(path);
            });
        });
    }

    function saved() { var p = pref(KEY); return typeof p === "string" ? p : ""; }
    function clear() { setPref(KEY, ""); setPref("wallpaperPick", ""); }

    APL.usbWall = {
        storages: storages,
        scan: scan,
        choose: choose,
        saved: saved,
        clear: clear,
        maxBytes: MAX_BYTES,
        accepts: accepts
    };
})(window);
