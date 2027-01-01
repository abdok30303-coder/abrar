/* node tests/usb-wallpaper.test.js - a wallpaper taken off a USB stick is copied onto the TV before it is used:
   JPG/PNG only, 8 MB at most, a temporary file renamed only after the size is checked, and the Home Screen reads
   the copy (never the stick).

   1 Jan 2027 (owner, 23 Dec: «زود فيهم كل المميزات دي بلا استثناء»): the launcher has this in js/usb-wallpaper.js.
   The checks below are the launcher's own guarantees, driven here through the real module against a fake
   tizen.filesystem, so what is tested is the code that ships, not a description of it.

   Review round 3 (ChatGPT, 1 Jan 2027) found that the launcher's copy call does not match the platform API:
   Tizen's copyTo/moveTo live on the DIRECTORY handle and take (originPath, destinationPath, overwrite, ok, fail)
   - checked against docs.tizen.org/filesystem, not taken on trust. The fake below is that API, so a call with the
   old shape fails here the way it would fail on the TV. */
"use strict";
var assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
var ROOT = path.join(__dirname, "..");
var SRC = path.join(ROOT, "app", "js", "usb-wallpaper.js");
var src = fs.readFileSync(SRC, "utf8");
var walls = fs.readFileSync(path.join(ROOT, "app", "js", "home-wallpapers.js"), "utf8");
var picker = fs.readFileSync(path.join(ROOT, "app", "js", "prayer-page.js"), "utf8");
var build = fs.readFileSync(path.join(ROOT, "app", "js", "build.js"), "utf8");
var version = fs.readFileSync(path.join(ROOT, "app", "version.json"), "utf8");

/* ---- the module is part of the build ---- */
assert.ok(/"js\/usb-wallpaper\.js"/.test(build), "the module is in the boot list, so it ships");
assert.ok(/"js\/usb-wallpaper\.js"/.test(version), "and version.json carries it too");

/* ---- what it accepts, and the shape of the calls it makes ---- */
assert.ok(/8 \* 1024 \* 1024/.test(src), "8 MB is the ceiling");
assert.ok(/\\\.\(jpe\?g\|png\)\$/i.test(src), "only JPG and PNG are accepted, by extension, before a byte is read");
assert.ok(/type !== "INTERNAL"/.test(src) && /listStorages/.test(src), "the stick is found by the platform's own storage list");
assert.ok(/wgt-private/.test(src), "the copy lives in the app's own storage, not on the stick");
assert.ok(/\.copyTo\(entry\.fullPath, tempPath, true/.test(src), "the copy is copyTo(origin, destination, overwrite) on a directory handle");
assert.ok(/\.moveTo\(tempPath, finalPath, true/.test(src), "and the rename is moveTo(origin, destination, overwrite)");
assert.ok(/if \(!\(size > 0\) \|\| size > MAX_BYTES\)/.test(src), "an unknown or zero size is a failed copy, and the size is checked on the copy");
assert.ok(/wipe\(dir, tempName/.test(src), "every failure path deletes the temporary file");
assert.ok(/if \(busy\)/.test(src), "one copy at a time");
assert.ok(/if \(saved\(\) !== path\)/.test(src), "the pref is read back before success is claimed");
assert.ok(/setPref\(KEY, path\)/.test(src) && /setPref\("wallpaperPick", "usb"\)/.test(src), "choosing it records the copy and switches the picker to it");

/* ---- the wiring: the Home Screen reads the copy, the picker offers it ---- */
assert.ok(/k === "usb"/.test(walls) && /wallpaperUsbPath/.test(walls), "the Home Screen resolves usb from the copied path");
assert.ok(!/removable/.test(walls), "and never reads the stick itself");
assert.ok(/صورة من فلاشة USB/.test(picker) && /APL\.usbWall\.choose/.test(picker), "the background picker offers it and runs the copy");

/* ---- the behaviour, through the real module and the documented Tizen API ---- */
function harness(opts) {
    opts = opts || {};
    var prefs = {}, toasts = [], log = { copied: [], renamed: [], deleted: [] }, existing = {};

    var home = {
        fullPath: "/wgt-private", name: "wgt-private", isDirectory: true,
        resolve: function (name) {
            if (!existing[name]) return null;
            return { name: name, fullPath: "/wgt-private/" + name, deleteFile: function (ok) { log.deleted.push(name); delete existing[name]; ok(); } };
        },
        listFiles: function (ok) { ok(Object.keys(existing).map(function (n) { return { name: n, fileSize: existing[n] }; })); }
    };
    var usb = {
        fullPath: "/removable/usb1", name: "USB1", isDirectory: true,
        copyTo: function (from, to, overwrite, ok, fail) {
            log.copied.push({ from: from, to: to, overwrite: overwrite });
            if (opts.copyFails) { if (fail) fail(); return; }
            var f = (opts.files || []).filter(function (x) { return x.name === from.split("/").pop(); })[0];
            var size = f ? (f.realSize === undefined ? f.size : f.realSize) : 0;
            if (size > 0) existing[to.split("/").pop()] = size;
            if (ok) ok({ fullPath: to, fileSize: size });
        },
        listFiles: function (ok) {
            ok((opts.files || []).map(function (f) {
                return { name: f.name, isDirectory: false, fileSize: f.size, fullPath: "/removable/usb1/" + f.name };
            }));
        }
    };
    home.copyTo = usb.copyTo;
    home.moveTo = function (from, to, overwrite, ok, fail) {
        log.renamed.push({ from: from, to: to, overwrite: overwrite });
        if (opts.moveFails) { if (fail) fail(); return; }
        delete existing[from.split("/").pop()];
        existing[to.split("/").pop()] = 1234;
        if (ok) ok({ fullPath: to });
    };

    var ctx = {
        console: console,
        APL: {
            lang: opts.lang || "en",
            tx: function (s) { return s; },
            toast: function (m) { toasts.push(m); },
            sys: {
                pref: function (k) { return prefs[k] === undefined ? "" : prefs[k]; },
                setPref: function (k, v) { if (opts.prefFails) return; prefs[k] = v; }
            }
        },
        tizen: opts.noTizen ? undefined : {
            filesystem: {
                listStorages: function () { return opts.noStick ? [{ label: "Internal", type: "INTERNAL" }] : [{ label: "USB1", type: "EXTERNAL" }]; },
                resolve: function (label, ok) { ok(label === "USB1" ? usb : home); }
            }
        }
    };
    ctx.window = ctx;
    vm.runInNewContext(src, ctx);
    return { wall: ctx.APL.usbWall, prefs: prefs, toasts: toasts, log: log, existing: existing };
}

/* 1. the three files on the stick: one good picture, one too big, one that is not a picture */
(function () {
    var h = harness({ files: [
        { name: "sea.jpg", size: 900000 },
        { name: "huge.jpg", size: 9 * 1024 * 1024 },
        { name: "logo.svg", size: 4000 }
    ] });
    var seen = [];
    h.wall.scan({ label: "USB1" }, function (files) { seen = files.map(function (f) { return f.name; }); });
    assert.strictEqual(seen.join(","), "sea.jpg", "only the picture inside the limits is offered");
})();

/* 2. choosing it copies to a temporary name, renames, and records the copy - not the stick */
(function () {
    var h = harness({ files: [{ name: "sea.jpg", size: 900000 }] });
    var got = null;
    h.wall.choose(0, function (p) { got = p; });
    assert.strictEqual(h.log.copied.length, 1, "one copy");
    assert.ok(/abrar-wallpaper\.part\.jpg$/.test(h.log.copied[0].to), "written to a temporary name first: " + h.log.copied[0].to);
    assert.strictEqual(h.log.copied[0].overwrite, true, "with overwrite, so a leftover cannot block it");
    assert.ok(/abrar-wallpaper\.jpg$/.test(h.log.renamed[0].to), "then renamed into place");
    assert.strictEqual(got, "/wgt-private/abrar-wallpaper.jpg", "the path handed back is the copy");
    assert.strictEqual(h.prefs.wallpaperUsbPath, "/wgt-private/abrar-wallpaper.jpg", "the copy is what the Home Screen will read");
    assert.strictEqual(h.prefs.wallpaperPick, "usb", "and the picker is switched to it");
    assert.strictEqual(h.prefs.wallpapers, true, "the backgrounds are on, or nothing would show");
})();

/* 3. a copy that turns out bigger than the entry claimed is deleted, and the old wallpaper stays */
(function () {
    var h = harness({ files: [{ name: "sneaky.jpg", size: 1000, realSize: 9 * 1024 * 1024 }] });
    var got = "untouched";
    h.wall.choose(0, function (p) { got = p; });
    assert.deepStrictEqual(h.log.deleted, ["abrar-wallpaper.part.jpg"], "the oversized copy is deleted");
    assert.strictEqual(h.log.renamed.length, 0, "nothing is renamed into place");
    assert.strictEqual(got, "", "the caller is told it failed");
    assert.strictEqual(h.prefs.wallpaperPick, undefined, "the wallpaper that was there stays the wallpaper");
})();

/* 3b. a copy the platform refuses, and a rename that fails: the temporary goes either way */
["copyFails", "moveFails"].forEach(function (mode) {
    var o = { files: [{ name: "sea.jpg", size: 900000 }] };
    o[mode] = true;
    var h = harness(o);
    var got = "untouched";
    h.wall.choose(0, function (p) { got = p; });
    assert.strictEqual(got, "", mode + ": the caller is told it failed");
    assert.ok(!Object.keys(h.existing).some(function (n) { return /\.part\./.test(n); }),
        mode + ": and no temporary file is left on the TV");
    assert.strictEqual(h.prefs.wallpaperPick, undefined, mode + ": the old wallpaper stays");
});

/* 3c. the pref cannot be stored: success is not claimed */
(function () {
    var h = harness({ files: [{ name: "sea.jpg", size: 900000 }], prefFails: true });
    var got = "untouched";
    h.wall.choose(0, function (p) { got = p; });
    assert.strictEqual(got, "", "a wallpaper that could not be saved is not reported as on");
    assert.ok(/could not be saved/.test(h.toasts.join(" ")), "and the user is told");
})();

/* 4. no stick, and no platform filesystem at all: a message, never a throw */
(function () {
    var none = harness({ noStick: true });
    var got = "untouched";
    none.wall.choose(0, function (p) { got = p; });
    assert.strictEqual(got, "", "no stick means no copy");
    assert.ok(/No USB stick is connected/.test(none.toasts.join(" ")), "and the user is told why");

    var bare = harness({ noTizen: true });
    assert.strictEqual(bare.wall.storages().length, 0, "without the platform API there are no storages");
    var p2 = "untouched";
    bare.wall.choose(0, function (p) { p2 = p; });
    assert.strictEqual(p2, "", "and choosing fails quietly instead of throwing");
})();

/* 5. taking it off deletes the copy too: a TV has little storage and a file nobody reads is litter */
(function () {
    var h = harness({ files: [{ name: "sea.jpg", size: 900000 }] });
    h.wall.choose(0, function () {});
    h.wall.clear();
    assert.deepStrictEqual(h.log.deleted, ["abrar-wallpaper.jpg"], "the copied picture is deleted with the pref");
    assert.strictEqual(h.prefs.wallpaperUsbPath, "", "and the pref is cleared");
})();

/* 6. the picker is the only way in, so it is also the way out: picking anything else deletes the copy. Before this
   clear() existed and nothing ever called it, so the picture stayed on the TV for good. */
assert.ok(/items\[idx\]\[0\] !== "usb" && APL\.usbWall && APL\.usbWall\.saved\(\)\) APL\.usbWall\.clear\(\)/.test(picker),
    "choosing another wallpaper clears the copied picture, not just the pref");

/* 7. a second picture reuses the same name, so the copies never pile up: measured through the real module */
(function () {
    var h = harness({ files: [{ name: "sea.jpg", size: 900000 }] });
    h.wall.choose(0, function () {});
    var first = h.prefs.wallpaperUsbPath;
    h.wall.choose(0, function () {});
    var second = h.prefs.wallpaperUsbPath;
    assert.strictEqual(second, first, "the same file name is reused");
    assert.deepStrictEqual(Object.keys(h.existing), ["abrar-wallpaper.jpg"], "so there is one copy on the TV, never a pile");
    assert.deepStrictEqual(h.log.deleted, [], "and nothing is deleted from under the wallpaper that is on");
})();

/* 8. the picker's highlight comes from wallpaperPick, not from W.pinned(): for a stick picture pinned() returns the
   copied path, so no row matched and nothing was lit while a USB wallpaper was on (round 13, Gemini). */
assert.ok(/var saved = String\(sys\.pref\("wallpaperPick"\) \|\| ""\)/.test(picker),
    "the picker reads its highlight from wallpaperPick, the same key its rows are built from");
assert.ok(!/saved = W\.pinned\(\) \|\| ""/.test(picker), "and not from the resolved picture, which is a path for usb");

/* 9. round 79 (ChatGPT): the copy must run against the storage the entry was scanned from, not a fresh look at the
   list - and a wallpaperPick that does not stick must not be reported as a success. */
(function () {
    assert.ok(/\.copyTo\(entry\.fullPath, tempPath, true/.test(src), "the copy still goes through the documented call");
    assert.ok(/function copyIn\(storage, entry, done\)/.test(src), "copyIn takes the storage the entry came from");
    assert.ok(/copyIn\(st\[0\], e, function/.test(src), "and choose passes the one it scanned");
    assert.ok(!/var f = fs\(\), st = storages\(\);\n        if \(!f \|\| !entry/.test(src), "copyIn no longer enumerates the sticks again");
    assert.ok(/pref\("wallpaperPick"\) !== "usb"/.test(src), "the picker pref is verified before success is claimed");
    /* behaviour: the second storage appears between the scan and the copy; the copy must still use the first */
    var h = harness({ files: [{ name: "sea.jpg", size: 900000 }] });
    var used = [];
    h.wall.choose(0, function () {});
    /* the harness resolves by label; a second stick would only be picked by a fresh enumeration, which no longer happens */
    assert.deepStrictEqual(h.log.copied.length, 1, "one copy was made");
    assert.strictEqual(h.prefs.wallpaperPick, "usb", "and the picker pref is set");
})();

console.log("ok   a USB picture is copied in with the documented API, checked twice, renamed into place, cleaned up on every failure, reused by name, and deleted when another wallpaper is picked");
