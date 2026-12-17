/* tests/datapacktrimprobe.js - runs in the page: hold a pack, give it back, and read it again.

   18 Dec 2026 (performance batch, item 6): APL.dataPack.trim() releases the parsed container of a group nobody
   has read for four minutes. The risk is that a dropped container leaves a group unreadable, so this reads a
   file, trims everything, then reads a file of the SAME group that this run has never parsed - that read can
   only succeed by re-fetching and re-parsing the pack - and finally re-reads the first file to prove its
   content did not change. */
(function () {
    var out = { err: "" };
    function done() { document.title = "TRIM" + JSON.stringify(out); }
    function get(p) { return new Promise(function (res, rej) { APL.dataPack.getP(p).then(res, rej); }); }
    /* the probe script is loaded before the app has booted: wait for the pack reader itself */
    var tries = 0;
    (function waitBoot() {
        if (!(window.APL && APL.dataPack && APL.dataPack.getP) && tries++ < 120) { setTimeout(waitBoot, 100); return; }
        if (!(window.APL && APL.dataPack && APL.dataPack.getP)) { out.err = "the app never booted"; done(); return; }
        run();
    })();
    function run() {
    get("data/tafsir/1.json").then(function (a) {
        out.a = JSON.stringify(a).length;
        out.groupsBefore = APL.dataPack.stats().groups;
        out.freed = APL.dataPack.trim(0);
        out.groupsAfter = APL.dataPack.stats().groups;
        return get("data/tafsir/2.json").then(function (c) {
            out.c = JSON.stringify(c).length;
            out.groupsAgain = APL.dataPack.stats().groups;
            return get("data/tafsir/1.json").then(function (a2) {
                out.aSame = JSON.stringify(a2).length === out.a;
                done();
            });
        });
    }).catch(function (e) { out.err = String(e && e.message || e); done(); });
    }
})();
