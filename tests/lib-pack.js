/* Reads one file out of a shipped data container (app/data/pack/<group>.pk) with the app's own decoder
   (js/lzma.js), so a test checks the bytes the TV actually reads, not a copy in the repo. */
var fs = require("fs"), path = require("path"), vm = require("vm");
var win = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "..", "app", "js", "lzma.js"), "utf8"), { window: win, Promise: Promise });

function entry(group, name) {
    var file = path.join(__dirname, "..", "app", "data", "pack", group + ".pk");
    var buf = fs.readFileSync(file), v = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    if (buf.slice(0, 4).toString("latin1") !== "ABPK") throw new Error(file + ": not a data pack");
    var props = { lc: v.getUint8(5), lp: v.getUint8(6), pb: v.getUint8(7), dict: v.getUint32(8, true) };
    var at = 14, nb = v.getUint16(12, true), i, j, n, nl, nm, found = null, blocks = [];
    for (i = 0; i < nb; i++) {
        n = v.getUint16(at, true); at += 2;
        var list = [];
        for (j = 0; j < n; j++) {
            nl = v.getUint16(at, true); at += 2;
            nm = buf.slice(at, at + nl).toString("utf8"); at += nl;
            list.push({ name: nm, off: v.getUint32(at, true), len: v.getUint32(at + 4, true) }); at += 8;
        }
        blocks.push({ list: list, comp: v.getUint32(at, true), raw: v.getUint32(at + 4, true), at: v.getUint32(at + 8, true) });
        at += 12;
    }
    for (i = 0; i < blocks.length && !found; i++) {
        for (j = 0; j < blocks[i].list.length; j++) if (blocks[i].list[j].name === name) found = { block: i, e: blocks[i].list[j] };
    }
    if (!found) throw new Error(name + " is not in " + group + ".pk");
    var blk = blocks[found.block];
    var out = win.APL.lzma.decode(new Uint8Array(buf.buffer, buf.byteOffset + blk.at, blk.comp), blk.raw, props);
    return Buffer.from(out.slice(found.e.off, found.e.off + found.e.len));
}

module.exports = { entry: entry, text: function (g, n) { return entry(g, n).toString("utf8"); } };
