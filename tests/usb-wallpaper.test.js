/* node tests/usb-wallpaper.test.js - a wallpaper taken off a USB stick is copied onto the TV before it is used:
   JPG/PNG only, 8 MB at most, a temporary file renamed only after the size is checked, and the Home Screen reads
   the copy (never the stick).

   1 Jan 2027 (owner, 23 Dec: «زود فيهم كل المميزات دي بلا استثناء»): the launcher has this in js/usb-wallpaper.js.
   The checks below are the launcher's own guarantees, driven here through the real module against a fake
   tizen.filesystem, so what is tested is the code that ships, not a description of it. */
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

/* ---- what it accepts ---- */
assert.ok(/8 \* 1024 \* 1024/.test(src), "8 MB is the ceiling");
assert.ok(/\\\.\(jpe\?g\|png\)\$/i.test(src), "only JPG and PNG are accepted, by extension, before a byte is read");
assert.ok(/type !== "INTERNAL"/.test(src) && /listStorages/.test(src), "the stick is found by the platform's own storage list");
assert.ok(/wgt-private/.test(src), "the copy lives in the app's own storage, not on the stick");
assert.ok(/createFile\(tempName/.test(src) && /moveTo\(dir, finalName/.test(src), "the copy is written to a temporary name and renamed after");
assert.ok(/if \(size && size > MAX_BYTES\)/.test(src), "the size is checked again on the copy, not only on the entry");
assert.ok(/setPref\(KEY, path\)/.test(src) && /setPref\("wallpaperPick", "usb"\)/.test(src), "choosing it records the copy and switches the picker to it");

/* ---- the wiring: the Home Screen reads the copy, the picker offers it ---- */
assert.ok(/k === "usb"/.test(walls) && /wallpaperUsbPath/.test(walls), "the Home Screen resolves usb from the copied path");
assert.ok(!/removable/.test(walls), "and never reads the stick itself");
assert.ok(/صورة من فلاشة USB/.test(picker) && /APL\.usbWall\.choose/.test(picker), "the background picker offers it and runs the copy");

/* ---- the behaviour, through the real module and a fake Tizen filesystem ---- */
function harness(opts) {
    opts = opts || {};
    var prefs = {}, toasts = [], log = { created: [], copied: [], renamed: [], deleted: [] };
    var stale = opts.stalePart ? { name: "abrar-wallpaper.part.jpg" } : null;
    var dir = {
        /* 1 Jan 2027 (review): a .part left by a stick pulled out mid-copy. createFile on an existing name fails,
           so the module has to clear it - otherwise the feature fails for ever after one bad attempt. */
        resolve: function (name) {
            if (!stale || name !== stale.name) return null;
            return {
                deleteFile: function (ok) { log.deleted.push(name); stale = null; ok(); }
            };
        },
        listFiles: function (ok) {
            ok((opts.files || []).map(function (f) {
                return {
                    name: f.name, isDirectory: false, fileSize: f.size,
                    copyTo: function (tmp, done) {
                        log.copied.push(f.name);
                        tmp.fileSize = (f.realSize === undefined ? f.size : f.realSize);
                        done();
                    }
                };
            }));
        },
        createFile: function (name, ok, fail) {
            if (stale && name === stale.name) { if (fail) fail(); return; }   /* the platform refuses an existing name */
            log.created.push(name);
            ok({
                fullPath: "/wgt-private/" + name, fileSize: 0,
                moveTo: function (_d, final, done) { log.renamed.push(final); done({ fullPath: "/wgt-private/" + final }); },
                deleteFile: function (ok2) { log.deleted.push(name); ok2(); }
            });
        }
    };
    var ctx = {
        console: console,
        APL: {
            lang: opts.lang || "en",
            tx: function (s) { return s; },
            toast: function (m) { toasts.push(m); },
            sys: {
                pref: function (k) { return prefs[k] === undefined ? "" : prefs[k]; },
                setPref: function (k, v) { prefs[k] = v; }
            }
        },
        tizen: opts.noTizen ? undefined : {
            filesystem: {
                listStorages: function () { return opts.noStick ? [{ label: "Internal", type: "INTERNAL" }] : [{ label: "USB1", type: "EXTERNAL" }]; },
                resolve: function (_label, ok) { ok(dir); }
            }
        }
    };
    ctx.window = ctx;
    vm.runInNewContext(src, ctx);
    return { wall: ctx.APL.usbWall, prefs: prefs, toasts: toasts, log: log };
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

/* 2. choosing it copies in under a temporary name, renames, and records the copy - not the stick */
(function () {
    var h = harness({ files: [{ name: "sea.jpg", size: 900000 }] });
    var got = null;
    h.wall.choose(0, function (p) { got = p; });
    assert.deepStrictEqual(h.log.created, ["abrar-wallpaper.part.jpg"], "the copy is written to a temporary name first");
    assert.deepStrictEqual(h.log.renamed, ["abrar-wallpaper.jpg"], "and renamed only after the copy is there");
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
    assert.deepStrictEqual(h.log.renamed, [], "nothing is renamed into place");
    assert.strictEqual(got, "", "the caller is told it failed");
    assert.strictEqual(h.prefs.wallpaperPick, undefined, "the wallpaper that was there stays the wallpaper");
})();

/* 3b. a temporary file left behind by an earlier attempt does not break the next one */
(function () {
    var h = harness({ files: [{ name: "sea.jpg", size: 900000 }], stalePart: true });
    var got = null;
    h.wall.choose(0, function (p) { got = p; });
    assert.deepStrictEqual(h.log.deleted, ["abrar-wallpaper.part.jpg"], "the old temporary is cleared first");
    assert.strictEqual(got, "/wgt-private/abrar-wallpaper.jpg", "and the copy still lands");
    assert.strictEqual(h.prefs.wallpaperPick, "usb", "with the wallpaper switched to it");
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

console.log("ok   a USB picture is copied in, checked twice, renamed into place, and only then used");
