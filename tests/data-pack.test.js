/* node tests/data-pack.test.js - every byte of every packed data file comes back exactly.

   The data files ship inside data/pack/*.pk as LZMA1 blocks (js/lzma.js expands them on the TV). This test reads
   each container with its own parser, expands every block with the shipped decoder, and compares the SHA-256 of
   every entry against the bytes the source file holds. Nothing is sampled: all 440 files, byte for byte. The
   Quran text is checked the same way and named separately, because its characters must never move. */
"use strict";
var fs = require("fs"), path = require("path"), crypto = require("crypto"), vm = require("vm"), zlib = require("zlib"), assert = require("assert");
var root = path.join(__dirname, ".."), app = path.join(root, "app"), packDir = path.join(app, "data", "pack");

/* the decoder as the TV runs it: js/lzma.js against a bare window */
var win = {};
vm.runInNewContext(fs.readFileSync(path.join(app, "js", "lzma.js"), "utf8"), { window: win, Promise: Promise });
assert.ok(win.APL && win.APL.lzma && win.APL.lzma.decode, "lzma.js exposes APL.lzma.decode");

function sha(b) { return crypto.createHash("sha256").update(b).digest("hex"); }

function readContainer(file) {
    var buf = fs.readFileSync(file), v = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    assert.strictEqual(buf.slice(0, 4).toString("latin1"), "ABPK", file + ": magic");
    assert.strictEqual(v.getUint8(4), 1, file + ": version");
    var c = { props: { lc: v.getUint8(5), lp: v.getUint8(6), pb: v.getUint8(7), dict: v.getUint32(8, true) }, entries: [], blocks: [] };
    var at = 14, nb = v.getUint16(12, true), i, j, n, nl, name;
    for (i = 0; i < nb; i++) {
        n = v.getUint16(at, true); at += 2;
        var list = [];
        for (j = 0; j < n; j++) {
            nl = v.getUint16(at, true); at += 2;
            name = buf.slice(at, at + nl).toString("utf8"); at += nl;
            list.push({ name: name, off: v.getUint32(at, true), len: v.getUint32(at + 4, true) }); at += 8;
        }
        c.blocks.push({ entries: list, comp: v.getUint32(at, true), raw: v.getUint32(at + 4, true), at: v.getUint32(at + 8, true) });
        at += 12;
    }
    c.buf = buf;
    return c;
}

/* round P6: one file is packed from its unwrapped form - data/riyad/riyad.json ships as a deflate wrapper
   ({"v":3,"enc":"dfl","d":"<base64>"}), and the container holds the plain rows inside it, which is what makes the
   book 809,372 bytes instead of 1,198,583. The comparison has to unwrap it the same way tools/pack-data.py does. */
var UNWRAPPED = { "data/riyad/riyad.json": 1 };
function sourceBytes(rel) {
    var raw = fs.readFileSync(path.join(app, rel));
    if (!UNWRAPPED[rel]) return raw;
    var o = JSON.parse(raw.toString("utf8"));
    assert.strictEqual(o.enc, "dfl", rel + ": the wrapper says how it is packed");
    return zlib.inflateRawSync(Buffer.from(o.d, "base64"));
}

var groups = fs.readdirSync(packDir).filter(function (f) { return /\.pk$/.test(f); }).sort();
assert.ok(groups.length >= 6, "six containers");
var total = 0, files = 0, ms = 0, quranChecked = 0, parsed = 0;
groups.forEach(function (f) {
    var c = readContainer(path.join(packDir, f));
    c.blocks.forEach(function (blk) {
        var t0 = Date.now();
        var out = win.APL.lzma.decode(new Uint8Array(c.buf.buffer, c.buf.byteOffset + blk.at, blk.comp), blk.raw, c.props);
        ms += Date.now() - t0;
        assert.ok(out && out.length === blk.raw, f + ": block expands to its recorded length");
        blk.entries.forEach(function (e) {
            var got = Buffer.from(out.slice(e.off, e.off + e.len));
            var want = sourceBytes(e.name);
            assert.strictEqual(got.length, want.length, e.name + ": length");
            assert.strictEqual(sha(got), sha(want), e.name + ": bytes");
            /* every packed file must still be the JSON the pages expect */
            JSON.parse(got.toString("utf8"));
            parsed++;
            files++;
            if (e.name.indexOf("data/quran/") === 0) quranChecked++;
        });
        total += blk.comp;
    });
});
assert.ok(parsed === files, "every entry parsed as JSON");

/* no data file may be left out of the packs: the packed entries must cover the whole data tree */
var packed = {};
groups.forEach(function (f) {
    readContainer(path.join(packDir, f)).blocks.forEach(function (b) { b.entries.forEach(function (e) { packed[e.name] = 1; }); });
});
["data/hekam", "data/tafsir", "data/tafsir-muyassar", "data/tafsir-en", "data/quran", "data/ramadan"]   /* riyad keeps its own deflate file */.forEach(function (dir) {
    var base = path.join(app, dir);
    (function walk(d) {
        fs.readdirSync(d).forEach(function (n) {
            var full = path.join(d, n);
            if (fs.statSync(full).isDirectory()) { if (n !== "pack") walk(full); return; }
            if (!/\.json$/.test(n)) return;          /* the licence texts ship as plain files */
            var rel = path.relative(app, full).split(path.sep).join("/");
            assert.ok(packed[rel], rel + " is in a pack");
        });
    })(base);
});

assert.ok(quranChecked >= 30, "the Quran files were checked too (" + quranChecked + ")");
console.log("data-pack: " + files + " files, byte for byte, " + total + " packed bytes, " + ms + " ms to expand every block");
