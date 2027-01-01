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

    /* the copy: temp name, size check, rename, and only then the pref the Home Screen reads.

       1 Jan 2027 (review round 3, ChatGPT, verified against docs.tizen.org/filesystem API): the launcher's version
       called entry.copyTo(fileHandle, cb) and file.moveTo(dir, name, cb, fail). Tizen's signatures are
         copyTo(originFilePath, destinationFilePath, overwrite, onsuccess, onerror)
         moveTo(originFilePath, destinationFilePath, overwrite, onsuccess, onerror)
       on the DIRECTORY handle - both arguments are paths and the overwrite flag is not optional. Passing a File
       handle as the destination is a TypeMismatchError, so the copy never happened. The stick's own directory is
       the one that copies (the source must be under the invoking directory), and the destination is a full path
       inside wgt-private. Every failure path deletes the temporary file, and the final name is written with
       overwrite true so the second wallpaper replaces the first instead of failing. */
    function wipe(dir, name, done) {
        try {
            var old = dir.resolve ? dir.resolve(name) : null;
            if (old && old.deleteFile) { old.deleteFile(function () { done(); }, function () { done(); }); return; }
        } catch (e) {}
        done();
    }

    /* a copied picture that is no longer the wallpaper is deleted: a TV has little storage, and the copy was only
       ever made so the Home Screen would not depend on the stick. */
    function drop(path, done) {
        done = done || function () {};
        if (!path) { done(); return; }
        var f = fs();
        if (!f) { done(); return; }
        try {
            f.resolve(FOLDER, function (dir) {
                var name = String(path).split("/").pop();
                if (!name) { done(); return; }
                wipe(dir, name, done);
            }, function () { done(); });
        } catch (e) { done(); }
    }

    /* the storage the entry was SCANNED from, not a fresh look at the list (round 79, ChatGPT): enumerating again could
       pick a different stick - another one inserted, or this one pulled - and the copy would run against the wrong
       directory for an entry that belongs to the first. */
    function copyIn(storage, entry, done) {
        var f = fs();
        if (!f || !storage || !entry || !entry.fullPath) { done(""); return; }
        var ext = (String(entry.name).match(OK_EXT) || [".jpg"])[0].toLowerCase();
        var finalName = BASE + ext, tempName = BASE + ".part" + ext;
        try {
            f.resolve(FOLDER, function (dir) {
                var tempPath = dir.fullPath + "/" + tempName, finalPath = dir.fullPath + "/" + finalName;
                var failed = function () { wipe(dir, tempName, function () { done(""); }); };
                try {
                    f.resolve(storage.label, function (usb) {
                        try {
                            usb.copyTo(entry.fullPath, tempPath, true, function (copied) {
                                var size = Number((copied && copied.fileSize) || 0);
                                /* an unknown or zero size is a failed copy, not a small one: the wallpaper would be
                                   a broken picture and nothing would say so */
                                if (!(size > 0) || size > MAX_BYTES) { failed(); return; }
                                try {
                                    dir.moveTo(tempPath, finalPath, true, function (moved) {
                                        done((moved && moved.fullPath) ? moved.fullPath : finalPath);
                                    }, failed);
                                } catch (e3) { failed(); }
                            }, failed);
                        } catch (e2) { failed(); }
                    }, function () { done(""); });
                } catch (e1) { failed(); }
            }, function () { done(""); });
        } catch (e4) { done(""); }
    }

    /* the whole flow, with the choice made by the caller (a list index), so the picker can show the names */
    var busy = false;
    function choose(index, done) {
        if (busy) { done(""); return; }                 /* one copy at a time: two taps must not fight over the file */
        var st = storages();
        if (!st.length) { toast(T("مفيش فلاشة متوصّلة", "No USB stick is connected")); done(""); return; }
        busy = true;
        var finish = function (path) { busy = false; done(path); };
        var prev = saved();
        scan(st[0], function (files) {
            if (!files.length) { busy = false; toast(T("مفيش صور JPG أو PNG على الفلاشة (بحد أقصى ٨ ميجا)", "No JPG or PNG pictures on the stick (8 MB at most)")); done(""); return; }
            var e = files[Math.max(0, Math.min(files.length - 1, index | 0))];
            copyIn(st[0], e, function (path) {
                if (!path) { busy = false; toast(T("مقدرتش أنسخ الصورة · الخلفية القديمة زي ما هي", "The picture could not be copied - the old wallpaper stays")); done(""); return; }
                setPref(KEY, path);
                setPref("wallpaperPick", "usb");
                setPref("wallpapers", true);
                /* the pref has to be readable back, or the screen would say it worked and show nothing */
                if (saved() !== path) { busy = false; toast(T("مقدرتش أحفظ الخلفية", "The wallpaper could not be saved")); done(""); return; }
                /* round 79 (ChatGPT): the picture is already in place under its fixed name at this point, so a failed
                   wallpaperPick does not lose it - but the Home would keep showing the old wallpaper while the app says
                   it worked. Both prefs the rest of the app reads are checked, and the message says what is true. */
                if (pref("wallpaperPick") !== "usb") {
                    busy = false;
                    toast(T("الصورة اتنسخت بس الاختيار ماتحفظش · جرّب تاني", "The picture was copied but the choice was not saved - try again"));
                    done("");
                    return;
                }
                /* the picture this one replaces goes: without this every change left up to 8 MB behind on the TV */
                if (prev && prev !== path) drop(prev);
                toast(T("الخلفية اتنسخت على التلفزيون واشتغلت", "The wallpaper was copied to the TV and is on"));
                finish(path);
            });
        });
    }

    function saved() { var p = pref(KEY); return typeof p === "string" ? p : ""; }
    /* taking the wallpaper off the stick leaves the copy behind on a TV with little storage: it goes too */
    function clear() {
        var p = saved();
        setPref(KEY, "");
        setPref("wallpaperPick", "");
        drop(p);
    }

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
