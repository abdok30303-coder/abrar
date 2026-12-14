/* ============================================================
   sahaba-stories.js — «قصص الصحابة» as the radio engine sees them.

   The page has its own screen (js/abrar-sahaba.js) and its own data file
   (js/sahaba-data.js), but it plays on the radio's engine, js/radio.js. The engine
   asks APL.radioStations two questions about whatever id is in the
   «radioStation» preference - what are its addresses, and is it a finite list that
   remembers where it stopped - so a story answers both here and
   js/radio-stations.js hands the engine this table.

   A story is one MP3, so it is an episode list of one: the engine then keeps its
   position in «radio_eppos_<id>» (radio.js, epPos/epPosSet) the same way it does for
   the kids' episode lists, and resumes it on the next play. Nothing new is written
   for playback - no second player, no second position store.
   ============================================================ */
(function (global) {
    "use strict";
    var APL = global.APL;
    if (!APL || !APL.sahabaData) return;

    /* the id the rest of the app sees: the source's id with a prefix, so a story can never be
       mistaken for a radio station id (those are plain words like «ahmad_alhawashi») */
    var PREFIX = "sahaba_";
    var list = [], byId = {}, byUrl = {}, i, o, it;

    for (i = 0; i < APL.sahabaData.length; i++) {
        o = APL.sahabaData[i];
        it = { id: PREFIX + o.id, n: o.id, ar: o.ar, en: o.en, url: o.url };
        list.push(it);
        byId[it.id] = it;
        byUrl[it.url] = it;
    }

    /* 14 Dec 2026 (owner): 106 of the 114 names begin with «الصحابي» / «الصحابية», and the viewer wants the
       companion's own name on the screen. The prefix is stripped where the name is SHOWN, in one place: the
       data file keeps the source's wording, and the id, the address and everything saved are untouched, so
       nothing that plays or is remembered changes. */
    function bareName(ar) {
        return String(ar || "").replace(/^\s*\u0627\u0644\u0635\u062d\u0627\u0628\u064a(\u0629)?\s+/, "");
    }

    APL.sahabaStories = {
        prefix: PREFIX,
        list: list,
        get: function (id) { return (id && byId.hasOwnProperty(id)) ? byId[id] : null; },
        /* one address, exactly as the source published it */
        urls: function (id) { var s = this.get(id); return s ? [s.url] : []; },
        episodic: function (id) { return !!this.get(id); },
        epName: function (id, idx) { var s = this.get(id); return (s && idx === 0) ? bareName(s.ar) : ""; },
        bareName: bareName,
        /* the story a stream address belongs to: the page reads the address that is really playing,
           not the saved choice, and needs to name it */
        byUrl: function (url) {
            var u = String(url || "");
            return byUrl.hasOwnProperty(u) ? byUrl[u] : null;
        },
        name: function (s) { return s ? (APL.lang === "ar" ? bareName(s.ar) : s.en) : ""; }
    };
})(window);
