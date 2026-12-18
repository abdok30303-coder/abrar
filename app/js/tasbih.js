/* tasbih.js — the digital tasbih window (a vertical string of large beads, the dhikr in calligraphy with its transliteration, a big count
   "29 OF 33", three diamond round markers, the tassel at the end of the string, and the "100 A HUNDRED TODAY"
   completion state. The beads, cord, silver ring and tassel are the real pixels from that video's frames
   (images/tasbih/), one bead sliding down through the cord zone per count like in the video). Lazy-loaded from the Prayer page service cards, engine in js/tasbih-engine.js.
   Remote only: OK counts, ◀▶ switch the dhikr, ▲▼ switch the bead style, Yellow (405) resets the current
   dhikr, CH Up/Down (427/428) = Skip on the choice screens, Back returns. Counts for today are kept on the
   device; nothing is sent. Same brown TV style as the other windows.
   Now: the tasbih opens DIRECTLY on the first unfinished dhikr of the morning or evening
   adhkar (by the clock, the reader's 4:00-15:00 rule), no choice pages first; OK/▶ count one (the
   bead visibly FALLS onto the pile like the video), ◀ changes the bead style, ▲▼ and CH change the
   dhikr, Yellow resets, Back leaves the tasbih. */
(function (global) {
    "use strict";
    var APL = global.APL;
    if (!APL) return;
    var E = function () { return APL.tasbihEngine; };
    var ar = function () { return APL.lang === "ar"; };
        function TX(s) { return APL.tx ? APL.tx(s) : s; }   /* French: the English text is the key into lang-fr.js; missing = English */
    function LT(v, a, b) { return ar() ? v[a] : TX(v[b]); }
    function T(a, e) { return ar() ? a : TX(e); }
    function dg(x) { return APL.digits ? APL.digits(String(x)) : String(x); }
    function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; }
    function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return c === "&" ? "&amp;" : (c === "<" ? "&lt;" : (c === ">" ? "&gt;" : (c === '"' ? "&quot;" : "&#39;"))); }); }   /* quotes too, so a value can never leave an attribute */
    function p2(n) { return (n < 10 ? "0" : "") + n; }
    function ymd(d) { return d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate()); }
    function today() { return ymd(new Date()); }
    function store() { return global.localStorage; }

    var CSS = ".tb-box{position:fixed;left:120px;top:60px;right:120px;bottom:60px;z-index:9000;display:flex;flex-direction:column;font-size:30px;line-height:1.35;color:#fff}" +
        ".tb-head{padding:28px 56px 8px}.tb-head h1{margin:0;font-size:46px;color:#d9a184}.tb-head p{margin:6px 0 0;font-size:26px;opacity:.8}" +
        ".tb-body{flex:1;overflow:hidden;padding:12px 56px;position:relative;min-height:0}.tb-body h2{margin:6px 0 10px;font-size:34px}.tb-foot{flex:0 0 auto;padding:10px 56px 22px;font-size:28px;opacity:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
        ".tb-box .is-focused:not(.tb-countwrap){background:rgba(177,124,106,.22)!important;border-color:#d9a184!important}" +
        ".tb-row{display:flex;align-items:center;justify-content:space-between;padding:12px 24px;margin:6px 0;border-radius:16px;background:rgba(255,255,255,.06);border:3px solid transparent;box-sizing:border-box}" +
        ".tb-dense .tb-row{font-size:24px;padding:5px 18px;margin:2px 0;border-radius:12px}.tb-dense .tb-row small{font-size:18px}.tb-dense .tb-ban{font-size:18px;padding:2px 18px;margin:0}" +
        ".tb-row small{display:block;font-size:22px;opacity:.7}.tb-ban{margin:6px 0;padding:10px 20px;font-size:24px}.tb-warn{color:#ffd9a8}.tb-list{height:100%;overflow:hidden}.tb-txt{overflow:hidden;font-size:30px;line-height:1.7;height:66%}" +
        /* 18 Dec 2026 (owner, at 150%): the hint line sat OUTSIDE the gold frame and the last bead was cut at the
           frame's bottom edge. In the count scene the head is hidden, so the frame takes the whole window: the
           countwrap covers the box, the footer keeps its own row inside it, and the strand is scaled into the
           row it has left (fitStrand, below). */
        ".tb-scene-black .tb-body{position:static}.tb-scene-black .tb-countwrap{z-index:0}.tb-scene-black .tb-foot{position:relative;z-index:3;background:#000}.tb-beadinner{position:absolute;left:0;right:0;top:0;bottom:0;transform-origin:top center}" +
        ".tb-scene-black .tb-beadcol{padding-bottom:104px}" +
        ".tb-countwrap{display:flex;align-items:stretch;direction:ltr;background:#000;position:absolute;left:0;top:0;right:0;bottom:0;padding:0 40px}.tb-scene-black .tb-head{display:none}.tb-scene-black .tb-foot{background:#000}.tb-beadshadow{position:absolute;left:50%;bottom:-6px;width:56px;height:10px;margin-left:-28px;border-radius:50%;background:rgba(0,0,0,.5)}" +
        ".tb-beadcol{flex:0 0 340px;margin-right:342px;display:flex;justify-content:center;overflow:hidden;position:relative;isolation:isolate}" +   /* v8.9.114: the clip gets its own layer so the moving beads never repaint the cord */  /* strand center at 65% of the screen, measured from the frames (audit r6) */
        ".tb-cord{position:absolute;left:50%;width:12px;margin-left:-6px;top:-2px;bottom:-2px;background-repeat:repeat-y;background-position:center top;background-size:12px auto} /* v8.9.112: no layout animation on the cord: it repainted the tiled rope image every frame and tore on TV */" +  /* center-core tile at 1:1 keeps the video's rope twist readable (audit r2) */
        ".tb-marker{position:absolute;left:50%;top:0;transition:transform 1s ease-in,opacity .8s ease;pointer-events:none;z-index:1;will-change:transform}" +
        ".tb-bead{position:absolute;left:0;right:0;top:0;display:flex;align-items:center;justify-content:center;transition:transform .25s ease-out,opacity .25s ease-out;z-index:2;will-change:transform}" +
        ".tb-bead img{width:106px;height:auto}" +  /* natural aspect; per-style width overrides below */
        "" +
        ".tb-tasselimg{position:absolute;left:50%;top:0;height:262px;width:auto;transform:translate(-50%,-320px);transition:transform .6s ease-out;z-index:3;will-change:transform}" +  /* the end piece TRAVELS with the strand and arrives as the round completes (video f036->f048; audit r6) */
        ".tb-textcol{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:0 30px}" +
        /* 13 Dec 2026 (owner, measured at 1280x720): the window is drawn for 1920x1080 and the 720 set broke -
           the footer wrapped to two lines (75px -> 118px), the dhikr name and the count split into four lines,
           and the beads were cut at the footer. Short screens get smaller chrome, a footer that never wraps
           and never shrinks, and text that keeps its own line. */
        "@media (max-height:800px){" +
        /* these carry !important only because the app's numeral sheet already sets .tb-foot and .tb-foot * at 28/32px
           with !important; a plain media rule loses to it and the 720 set never lands */
        ".tb-head{padding:8px 24px 2px;overflow:visible}.tb-head h1{font-size:26px !important}.tb-head p{font-size:16px !important;margin:2px 0 0}" +
        ".tb-body{padding:6px 24px;min-height:0}" +
        /* 14 Dec 2026 (owner, measured at 1280x720 fr): this block dropped the remote guide to 17px - below the
           app's 22px floor and under the 32px the theme gives it - and kept it on one nowrap line, so 1381px of
           French were cut to 1036 with an ellipsis (345px gone). The size is the theme's now, and the line wraps. */
        ".tb-foot{flex:0 0 auto;padding:6px 24px 10px;line-height:1.3;white-space:normal;overflow:visible;text-align:center}" +
        ".tb-dhikr{font-size:44px !important;line-height:1.35}.tb-num{font-size:88px !important;margin-top:0;line-height:1.3}.tb-of{font-size:28px !important;letter-spacing:2px;margin-top:0;line-height:1.5}" +
        ".tb-src{font-size:17px !important;margin-top:4px;white-space:nowrap}.tb-translit{font-size:16px !important;letter-spacing:2px;white-space:nowrap}.tb-of{white-space:nowrap}.tb-dhikr{white-space:nowrap}" +
        /* 13 Dec 2026 (owner, measured at 1280x720 in French): the bead column took 300 of the 1040 card
           (150 for the strip + a 150 margin), so the dhikr had 416px and Ayat al-Kursi ran past the bottom of
           its block mid-line, with the French translation clipped mid-sentence under it. The strip keeps its
           beads at 110px and the margin drops to 30: the text column gains 160px. The strip also ends 34px
           above the card edge so the last bead and the string are not cut. */
        ".tb-beadcol{flex:0 0 110px;margin-right:30px;padding-bottom:34px;box-sizing:border-box;overflow:visible}.tb-bead img{width:54px}.tb-tasselimg{height:120px}" +
        ".tb-scene-black .tb-beadcol{padding-bottom:74px}" +
        ".tb-textcol{padding:0 12px;min-width:0}.tb-countwrap{padding:0 20px}" +
        /* the long dhikr at 44px needed nine lines in the 416px column; at 30px in the wider one the whole
           Ayat al-Kursi fits and the fade only appears when it really still scrolls */
        ".tb-dhikr-long{font-size:30px;line-height:1.55}" +
        ".tb-box.has-abrar-bars{top:82px !important;bottom:108px !important}" +
        "}" +
        "@font-face{font-family:'TbAmiri';src:url(fonts/amiri.woff2) format('woff2');font-weight:400;font-display:swap}" +
        /* the counter face: Amiri's ٠ is a diamond dot identical to the progress diamonds. Every Arabic font draws ٠ as a dot; Noto Kufi's is the
           biggest ROUND one in the package (0.287em vs Cairo 0.13), clearly not a progress diamond */
        "@font-face{font-family:'TbCounter';src:url(fonts/ui/noto-kufi-arabic-arabic-700.woff2) format('woff2');font-weight:700;font-display:swap}" +
        "@font-face{font-family:'TbCormorant';src:url(fonts/cormorant-400.woff2) format('woff2');font-weight:400;font-display:swap}" +
        "@font-face{font-family:'TbCormorant';src:url(fonts/cormorant-500.woff2) format('woff2');font-weight:500;font-display:swap}" +
        "@font-face{font-family:'TbNumerals';src:url(fonts/tasbih-numerals.ttf) format('truetype');font-weight:400;font-display:swap}" +
        ".tb-dhikr{font-size:110px;font-weight:400;font-family:'TbAmiri',serif;color:var(--tb-tint,#f5ead6);line-height:1.5}" +
        ".tb-translit{font-size:26px;font-family:'TbCormorant',serif;font-weight:500;letter-spacing:7px;text-transform:uppercase;opacity:.75;margin-top:2px;display:flex;align-items:center;justify-content:center}" +
        ".tb-num{font-size:170px;font-weight:400;color:var(--tb-tint,#e9dfce);line-height:1.1;margin-top:2px}" +
        ".tb-countwrap.tb-ar .tb-num{font-family:'TbCounter','TbAmiri',serif}" +
        ".tb-countwrap.tb-en .tb-num{font-family:'TbNumerals','TbCormorant',serif}" +
        ".tb-of{font-family:'TbCormorant','TbAmiri',serif;font-feature-settings:'lnum' 1}" +  /* lining figures like the reference "OF 33" (audit r4) */
        ".tb-of{font-size:26px;letter-spacing:4px;opacity:.8;margin-top:0}" +
        ".tb-src{font-size:28px;font-weight:600;font-family:'Plex Arabic',sans-serif;color:#C7CDD8;margin-top:4px}" +
        ".tb-dhikr-long{flex:0 0 auto;font-size:44px;font-family:'TbAmiri',serif;color:var(--tb-tint,#f5ead6);line-height:1.65;text-align:center}" +
        /* a card that scrolls says so: its bottom edge fades out instead of stopping on a hard line */
        ".tb-dhikr-long--scroll{-webkit-mask-image:linear-gradient(to bottom,#000 0,#000 calc(100% - 34px),transparent 100%);mask-image:linear-gradient(to bottom,#000 0,#000 calc(100% - 34px),transparent 100%)}" +
        /* 13 Dec 2026 (owner): the translation under the Arabic, on screen from the first frame, two lines at most */
        /* 15 Dec 2026 (owner, on the French tasbih card): the line measured 13px with 450px of text in it. It is a flex
   item of .tb-textcol (a column flex box), so it shrank with the column and the two-line cap never applied -
   French is the longest translation and hit it first. flex:none keeps its own two lines and the reading above it
   takes the shrink, which is what the reading is built to do. */
        ".tb-dhikr-tr{flex:none;font-size:26px;line-height:1.4;color:rgba(255,255,255,.82);margin-top:6px;max-width:840px;margin-left:auto;margin-right:auto;overflow:hidden;text-align:center;white-space:nowrap;text-overflow:ellipsis}" +
        ".tb-dhikr-tr--clip{-webkit-mask-image:linear-gradient(to bottom,#000 0,#000 calc(100% - 22px),transparent 100%);mask-image:linear-gradient(to bottom,#000 0,#000 calc(100% - 22px),transparent 100%)}" +
        /* the short screen's sizes come after the rule above, or the 26px wins and the line eats the card */
        "@media (max-height:800px){.tb-dhikr-tr{font-size:22px;line-height:1.35;margin-top:6px}}" +
        /* 14 Dec 2026 (owner): a fade over the second line read as a cut sentence. On a short screen the
           line ends with an ellipsis instead: the reader sees that there is more, and nothing looks broken. */
        "@media (max-height:800px){.tb-dhikr-tr--clip{-webkit-mask-image:none;mask-image:none;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;line-clamp:2;overflow:hidden}}" +
        /* 14 Dec 2026 (owner): the button that opens the whole translation exists only when the two lines are
           actually cut. It sits in the count screen's free bottom corner, and the blue key does the same job
           from the remote. */
        ".tb-tr-btn{position:absolute;right:26px;bottom:18px;display:flex;align-items:center;gap:12px;padding:10px 20px;border:2px solid rgba(120,170,240,.55);border-radius:999px;background:rgba(30,44,68,.72);font-size:24px;line-height:1.2;color:#dfe8f6}" +
        ".tb-tr-key{width:14px;height:14px;border-radius:50%;background:#4f8fe0;box-shadow:0 0 0 3px rgba(79,143,224,.28)}" +
        "@media (max-height:800px){.tb-tr-btn{font-size:19px;padding:7px 14px;right:14px;bottom:8px;gap:8px}.tb-tr-key{width:11px;height:11px}}" +
        /* the full translation screen: a solid panel, nothing scrolling, the Arabic above the French */
        ".tb-tr-panel{position:absolute;left:0;top:0;right:0;bottom:0;z-index:20;background:#241818;display:flex;align-items:center;justify-content:center;padding:48px 72px;box-sizing:border-box}" +
        ".tb-tr-inner{max-width:1500px;width:100%;text-align:center}" +
        ".tb-tr-ar{font-family:'TbAmiri',serif !important;font-size:40px;line-height:1.6;color:#f5ead6;margin-bottom:28px}" +
        ".tb-tr-fr{font-size:36px;line-height:1.6;color:#e6e9ef;direction:ltr;text-align:center}" +
        "@media (max-height:800px){.tb-tr-panel{padding:24px 40px}.tb-tr-ar{font-size:30px;line-height:1.5;margin-bottom:14px}.tb-tr-fr{font-size:26px;line-height:1.55}}" +
        ".tb-setlbl{font-size:28px;opacity:.7;margin-top:2px}" +
        ".tb-longen{font-size:0.5em;font-family:sans-serif;line-height:1.4;opacity:.8;margin-top:10px;text-align:center;letter-spacing:0}" +
        "@keyframes tbfade{from{opacity:0}to{opacity:1}}.tb-fadein{animation:tbfade .45s ease-out}" +
        ".tb-dias{display:flex;justify-content:center;margin-top:14px;direction:ltr}" +  /* the reference fills the diamonds left to right in every UI language (audit r6) */
        ".tb-fadl{position:absolute;left:0;right:0;top:0;bottom:0;background:#000;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:0 120px;text-align:center}" +
        ".tb-fadl .tb-fdhikr{font-size:56px;font-family:'TbAmiri',serif;color:var(--tb-tint,#f5ead6);margin-bottom:10px;line-height:1.5}" +
        ".tb-fadl .tb-fhead{font-size:26px;letter-spacing:3px;opacity:.7;margin-bottom:16px}" +
        ".tb-fadl .tb-ftxt{font-size:34px;font-family:'TbAmiri',serif;line-height:1.7;max-height:330px;overflow:hidden}" +
        ".tb-fadl .tb-fref{font-size:24px;opacity:.65;margin-top:14px}" +
        ".tb-fadl .tb-fexp{font-size:26px;line-height:1.55;opacity:.85;margin-top:14px;max-height:200px;overflow:hidden;color:var(--tb-tint,#f5ead6)}" +
        ".tb-fadl .tb-ftotal{font-size:24px;opacity:.65;margin-top:14px}" +
        ".tb-dia{width:16px;height:16px;margin:0 9px;border:2px solid var(--tb-tint,#d9a184);border-radius:50%;box-sizing:border-box}" +
        ".tb-dia.on{background:var(--tb-tint,#ffd36b);border-color:var(--tb-tint,#ffd36b)}" +
        ".tb-box{background:linear-gradient(180deg,#412d2e 0%,#372525 45%,#1f1313 100%);border-color:#b17c6a;-webkit-backdrop-filter:none;backdrop-filter:none}body.perf .tb-box{background:#241818}" +
        /* v8.9.99: the window starts at 60px and the prayer page header sits at 49-100, so a strip of the page
           title showed above the window's top edge. While the window is open the page header is hidden. */
        "body.tb-modal .aplpage__title,body.tb-modal .aplpage__sub{visibility:hidden}" +
        /* 13 Dec 2026 (owner, measured): opened over the prayer page, the tasbih is an overlay, not a screen -
           the page behind stayed painted and scrolled up 132px, so its own header sat under the fixed top bar
           and «Abrar», «Back» and «Options» were printed twice. The screen behind is hidden while the tasbih
           is open, and the page is put back at the top when it closes. */
        "body.tb-modal .aplpage{visibility:hidden}";

    var box, headT, headS, body, foot, handler, handlerUp, st;

    var hiddenBehind = [];
    /* TEMPORARY - REMOVE WHEN THE TWO PHOTOGRAPHS ARRIVE (owner's instruction, 12 Dec 2026): once he has
       sent the two screenshots of this box, the red handler goes off the tasbih entirely (red returns to
       the app) and the whole measuring box is deleted: DIAG, diag, diagBox, diagOff, diagToggle, redPress,
       diagRaw, diagCounted, diagDraw, diagText, the two hooks and the APL.tasbih export entry.
       12 Dec 2026 (owner): a temporary measuring screen for the counter, under ?diag=1 ONLY.
       He presses OK on his own TV and photographs two numbers: the presses the remote really sent
       (raw) and the presses the counter recorded (counted), plus the last six gaps between recorded
       presses in milliseconds. That tells us whether presses are lost on the way in or on the way
       through, without guessing. It changes nothing else: no counting, no timing, no layout. */
    var DIAG = /[?&]diag=1/.test(String((global.location && global.location.search) || ""));
    var diag = { raw: 0, counted: 0, gaps: [], lastAt: 0, el: null, at: 0 };
    /* 12 Dec 2026 (owner): ?diag=1 cannot be typed on a TV - the app is installed from a .wgt and has no
       address bar. The box opens with a DOUBLE RED on the tasbih screen, the same gesture the performance
       panel already uses, and ?diag=1 still opens it on a PC. Red on this screen was only ever «back», and
       it is not reset and not the bead style, so nothing else is taken from it. */
    var RED_WINDOW = 450, redAt = 0, redBack = null;
    function diagText() {
        var g = diag.gaps.map(function (v) { return v + "ms"; }).join("  ");
        return "DIAG · raw " + diag.raw + " · counted " + diag.counted + (g ? " · gaps " + g : " · gaps —");
    }
    function diagBox() {
        if (diag.el) return diag.el;
        if (!box) return null;
        diag.el = document.createElement("div");
        diag.el.className = "tb-diag";
        diag.el.style.cssText = "position:fixed;left:24px;bottom:24px;z-index:9999;padding:10px 14px;" +
            "border-radius:10px;background:#0A0F1A;color:#F5C842;font:600 22px/1.35 monospace;" +
            "direction:ltr;text-align:left;pointer-events:none;max-width:900px";
        box.appendChild(diag.el);
        diagDraw();
        return diag.el;
    }
    function diagOff() {
        if (diag.el && diag.el.parentNode) diag.el.parentNode.removeChild(diag.el);
        diag.el = null;
        redAt = 0;                 /* the press that closed it is not half of the next double */
    }
    function diagToggle() { if (diag.el) diagOff(); else diagBox(); }
    /* two reds on this screen open or close the box; a single red is still «back», one window later */
    function redPress() {
        if (!box) return false;
        var now = Date.now(), dbl = redAt && (now - redAt) < RED_WINDOW;
        redAt = now;
        if (dbl) {
            redAt = 0;
            if (redBack) { clearTimeout(redBack); redBack = null; }
            diagToggle();
            return true;
        }
        if (redBack) clearTimeout(redBack);
        redBack = setTimeout(function () {
            redBack = null;
            if (box) close();
        }, RED_WINDOW);
        return true;
    }
    function diagDraw() {
        if (!diag.el) return;
        diag.el.textContent = diagText();
        diag.el.setAttribute("data-diag", "raw=" + diag.raw + ";counted=" + diag.counted + ";gaps=" + diag.gaps.join(","));
    }
    function diagRaw() { if (!diag.el) return; diag.raw++; diag.at = Date.now(); diagDraw(); }
    function diagCounted() {
        if (!diag.el) return;
        diag.counted++;
        var now = Date.now();
        if (diag.lastAt) { diag.gaps.push(now - diag.lastAt); if (diag.gaps.length > 6) diag.gaps.shift(); }
        diag.lastAt = now;
        diagDraw();
    }
    function ensureCss() { if (document.getElementById("tb-css")) return; var s = el("style"); s.id = "tb-css"; s.appendChild(document.createTextNode(CSS)); document.head.appendChild(s); }
    function setFocus(i) {
        var l = st.items; if (!l.length) return;
        st.f = Math.max(0, Math.min(l.length - 1, i));
        /* design round 25 (Muse 22): the screen used to light its own row and leave every other ring
           where it was - the Home Screen's bottom bar kept its ring on «السبحة», which is the tile that
           opened this window, so the cursor sat at y=935 on the bar and OK re-opened the same tab
           instead of counting. The ring now goes through the one setter (round 26), which takes it off
           everything else first, so the only ring on screen is the counter. */
        var target = l[st.f];
        if (global.APL && global.APL.setFocus) global.APL.setFocus(target);
        else for (var j = 0; j < l.length; j++) l[j].classList.toggle("is-focused", j === st.f);
        try { tbSync(); } catch (eTN) {}
        var e = l[st.f], host = e.parentNode;
        if (host && host.classList.contains("tb-list")) { var er = e.getBoundingClientRect(), hr = host.getBoundingClientRect(); if (er.top < hr.top) host.scrollTop -= hr.top - er.top + 6; else if (er.bottom > hr.bottom) host.scrollTop += er.bottom - hr.bottom + 6; }
    }
    function foot0(t) { foot.textContent = t; }
    function fillRest(elm, reserve) {
        body.appendChild(elm);
        var h = body.clientHeight - elm.offsetTop - (reserve == null ? 100 : reserve);
        if (h > 60) elm.style.height = h + "px";
    }
    function moreCue(host) { if (!host || host.__cue) return; host.__cue = 1; var c = document.createElement("div"); c.setAttribute("aria-hidden", "true"); c.style.cssText = "position:sticky;bottom:0;height:0;overflow:visible;pointer-events:none;display:none"; c.innerHTML = '<span style="position:absolute;left:50%;bottom:6px;margin-left:-24px;width:48px;height:30px;line-height:30px;text-align:center;border-radius:15px;background:rgba(0,0,0,.6);color:#fff;font-size:20px">&#9660;</span>'; host.appendChild(c); function upd() { c.style.display = host.scrollTop < 8 && host.clientHeight < host.scrollHeight - 4 ? "block" : "none"; } host.addEventListener("scroll", upd); setTimeout(upd, 0); setTimeout(upd, 400); }

    /* ---------- beads: the REAL beads, cord, silver ring and tassel from the video frames, extracted frame-by-frame to
       images/tasbih/ (ffmpeg crops, no redraw). The string is a loop: one bead slides down through the
       exposed cord zone per count, exactly like the video; the bead that leaves at the bottom edge comes
       back around at the top edge with the next look. ---------- */
    var IMG = "images/tasbih/";
    var STYLE_CFG = {
        wood: { beads: ["wood-0.webp", "wood-1.webp", "wood-2.webp", "wood-3.webp"], pitch: 115, gap: 191, cord: "cord-gold.webp", marker: "wood-marker.webp", markerW: 76, tassel: false, tint: "#e9dfc9", slots: 6, beadW: 133, topBase: -124 },
        turquoise: { beads: ["turq-0.webp", "turq-1.webp", "turq-2.webp", "turq-3.webp"], pitch: 124, gap: 191, cord: "cord-blue.webp", marker: "ring.webp", markerW: 94, tassel: false, tint: "#e8ecf0", slots: 6, beadW: 133, topBase: -124 },
        amber: { beads: ["amber-0.webp", "amber-1.webp", "amber-2.webp", "amber-3.webp"], pitch: 124, gap: 191, cord: "cord-red.webp", marker: "loop-red.webp", markerW: 52, tassel: true, tint: "#f5d5a2", slots: 5, beadW: 120, topBase: -60 },
        ruby: { beads: ["ruby-0.webp", "ruby-1.webp", "ruby-2.webp", "ruby-3.webp"], pitch: 124, gap: 191, cord: "cord-ruby.webp", marker: "ring.webp", markerW: 94, tassel: false, tint: "#f3e4e4", slots: 6, beadW: 133, topBase: -124 } /* his 52109070: a red copy of the blue bead, same shape and effects, as a 4th style */
    };
    var TOP_GROUP = 3;
    function topBase(cfg) { return cfg.topBase || -Math.round(cfg.pitch * 0.9); }
    /* The marker (the ribbed ring / small wood disc / glass loop) is threaded on the string. The
       video shows it GLIDING down the strand one slot per count, not sitting fixed: at count 65 it
       is inside the top group, at 66 it rests on the pile top, at 67 it is one bead into the pile
       (f019/f026/f034). A 100-round's separators fall at 33 and 66; the end piece is the third
       (f036 at 98 shows no ring, it is the last separator itself). */
    function markerRestY(cfg) { return topBase(cfg) + TOP_GROUP * cfg.pitch - 12; }
    function ringRel(n, target) {
        var fs = target >= 67 ? [33, 66] : (target >= 34 ? [33] : []);
        for (var i = 0; i < fs.length; i++) { var rel = n - fs[i]; if (rel >= -2 && rel <= 2) return rel; }
        return -99; /* hidden */
    }
    function ringY(cfg, rel) {
        if (rel === -2) return slotY(cfg, 0) + cfg.pitch - 15;
        if (rel === -1) return slotY(cfg, 1) + cfg.pitch - 15;
        if (rel === 0) return slotY(cfg, TOP_GROUP) - 22;
        if (rel === 1) return slotY(cfg, TOP_GROUP) + cfg.pitch - 15;
        return slotY(cfg, TOP_GROUP + 1) + cfg.pitch - 15; /* rel 2 */
    }
    function placeRing(refs, n, target, instant) {
        if (!refs || !refs.marker) return;
        var rel = ringRel(n, target);
        if (instant) refs.marker.style.transition = "none";
        if (rel === -99) refs.marker.style.opacity = "0";
        else { refs.marker.style.opacity = refs.cfg.tassel ? "0.85" : "1"; refs.marker.style.transform = "translateY(" + ringY(refs.cfg, rel) + "px)"; }
        if (instant) { void refs.marker.offsetWidth; refs.marker.style.transition = ""; }
    }
    function slotY(cfg, p) {
        if (p < TOP_GROUP) return topBase(cfg) + p * cfg.pitch;
        return topBase(cfg) + TOP_GROUP * cfg.pitch + cfg.gap + (p - TOP_GROUP) * cfg.pitch;
    }
    /* 18 Dec 2026 (owner, at 150%): the strand is drawn in fixed pixels, so on a short window its last bead ran
       past the frame and was cut. It is scaled as one piece into the height the column really has above the
       footer row: the proportions, the spacing and the cord stay exactly as drawn, only smaller. */
    function fitStrand() {
        var col = document.querySelector(".tb-beadcol");
        if (!col || !col._inner || !col._cfg) return 1;
        var cs = getComputedStyle(col);
        var h = col.clientHeight - (parseFloat(cs.paddingTop) || 0) - (parseFloat(cs.paddingBottom) || 0);
        if (!h || h < 60) return 1;
        var cfg = col._cfg, low = 0, top = topBase(cfg), i, y;
        for (i = 0; i < cfg.slots; i++) { y = slotY(cfg, i) + cfg.pitch; if (y > low) low = y; }
        if (low <= 0) return 1;
        /* 18 Dec 2026 (owner, second pass): scaling about the top still left the FIRST bead cut at the frame's top
           edge - the strand is drawn from a negative topBase, i.e. above the column. The strand is measured from
           its own top to its last bead, scaled into the row it has, and moved down by exactly that negative top
           (translate then scale: the point at topBase lands on 0). Nothing is cut at either edge. */
        /* the bead IMAGE is taller than its slot (the slot is the pitch, the picture is not), so the picture
           overhangs the slot by half the difference at each end - measured from the image's own natural size,
           because a getBoundingClientRect here would already be inside a transform. */
        var ov = 0;
        try {
            var im = col.querySelector(".tb-bead img");
            if (im && im.naturalWidth) ov = Math.max(0, (im.naturalHeight * ((cfg.beadW || 106) / im.naturalWidth) - cfg.pitch) / 2);
        } catch (eOv) { ov = 0; }
        var span = (low - top) + 2 * ov;
        if (span <= 0) return 1;
        /* a bead's top curve drawn flush on the frame line still READS as cut, so the strand keeps a clear inset
           of its own at the top of the row (the owner's second pass measured exactly that). */
        var inset = 18;
        var k = Math.min(1, (h - 4 - inset) / span);
        var dy = (-top + ov) * k + inset;
        col._inner.style.transform = "translateY(" + dy.toFixed(1) + "px) scale(" + k.toFixed(3) + ")";
        col._k = k;
        return k;
    }
    var fitT = null;
    function fitSoon() {
        clearTimeout(fitT);
        fitT = setTimeout(function () { try { fitStrand(); } catch (e) {} }, 120);
    }
    try { global.addEventListener("resize", fitSoon); } catch (eFR) {}

    function beadCol(style) {
        var cfg = STYLE_CFG[style] || STYLE_CFG.wood;
        var col = el("div", "tb-beadcol");
        /* the cord, the beads, the marker and the end piece are one strand: they go in an inner box so the
           whole strand can be scaled to the row it has without touching a single bead's own position */
        var inner = el("div", "tb-beadinner");
        col.appendChild(inner);
        col._inner = inner; col._cfg = cfg;
        var cord = el("div", "tb-cord");
        cord.style.backgroundImage = "url(" + IMG + cfg.cord + ")";
        inner.appendChild(cord);
        inner.appendChild(el("div", "tb-beadshadow"));   /* v8.9.114: the static soft shadow under the strand, instead of the box-reflect that re-rendered on every bead move */
        var marker = null;
        if (cfg.marker) {
            marker = el("img", "tb-marker");
            marker.src = IMG + cfg.marker; marker.alt = "";
            marker.style.width = cfg.markerW + "px";
            marker.style.marginLeft = (-Math.round(cfg.markerW / 2)) + "px";
            marker.style.transform = "translateY(" + markerRestY(cfg) + "px)";
            marker.style.opacity = "0"; /* placeRing shows it in its video window */
            inner.appendChild(marker);
        }
        var slots = [];
        for (var i = 0; i < cfg.slots; i++) {
            var b = el("div", "tb-bead");
            b.style.height = cfg.pitch + "px";
            var im = el("img"); im.src = IMG + cfg.beads[i % cfg.beads.length]; im.alt = "";
            im.style.width = (cfg.beadW || 106) + "px";
            b.appendChild(im);
            inner.appendChild(b);
            slots.push({ el: b, img: im, p: i, v: i % cfg.beads.length });
        }
        var tas = null;
        if (cfg.tassel) {
            tas = el("img", "tb-tasselimg");
            tas.src = IMG + "tassel-amber.webp"; tas.alt = "";
            inner.appendChild(tas);
        }
        return { col: col, cfg: cfg, slots: slots, marker: marker, end: tas, cord: cord };
    }
    /* The end piece is threaded at the end of the string: hidden above the screen while the round is
       young, it peeks in from the top for the last beads (f036, count 98) and comes to rest at the
       bottom when the round completes (f048, count 100). */
    /* 13 Dec 2026 (panel, measured): the three stops were pixels drawn for a 1080 column (~700px). At 720 the
       column is ~390px, so the last stop (625) put the end piece 233px below the bottom and the column's
       overflow:hidden cut it. The stops are shares of the column's own height now: -0.46H, -0.10H and 0.89H
       measure -320, -70 and 625 on a 700px column, and land inside the column at any height. */
    function endY(remaining) {
        var h = 0;
        try { var c = document.querySelector(".tb-beadcol"); h = c ? c.clientHeight : 0; } catch (e) {}
        if (!h) h = 700;
        return remaining >= 3 ? -Math.round(0.46 * h) : (remaining === 2 || remaining === 1) ? -Math.round(0.10 * h) : Math.round(0.89 * h);
    }
    /* the string drains near the round's end: with 2 beads left the end piece peeks from the top edge
       above one bead (f036); with 1 left it hangs alone above the cord zone */
    function hiddenTop(remaining) { return remaining === 2 ? 2 : remaining === 1 ? TOP_GROUP : 0; }
    function beadOpacity(refs, p) {
        if (!refs.cfg.tassel) return "1";
        if (refs.completed && p >= TOP_GROUP) return "0";
        if (!refs.completed && p < TOP_GROUP && p < hiddenTop(refs.remaining)) return "0";
        return "1";
    }
    function updateEnd(refs, remaining) {
        if (!refs || !refs.end) return;
        refs.remaining = remaining;
        refs.end.style.transform = "translate(-50%," + endY(remaining) + "px)";
        /* at rest the cord disappears into the knob; mid-round it runs the full column (audit r6) */
        refs.cord.style.bottom = remaining === 0 ? "20px" : "-2px";
    }
    function laySlots(refs, animate) {
        for (var j = 0; j < refs.slots.length; j++) {
            var s = refs.slots[j];
            s.el.style.transition = animate ? "" : "none";
            s.el.style.transform = "translateY(" + slotY(refs.cfg, s.p) + "px)";
            s.el.style.opacity = beadOpacity(refs, s.p);
            s.el.classList.toggle("tb-low", s.p === refs.slots.length - 1);
        }
    }
    function advanceBeads(refs) {
        var N = refs.slots.length;
        for (var j = 0; j < refs.slots.length; j++) {
            var s = refs.slots[j];
            s.p = (s.p + 1) % N;
            if (s.p === 0) { /* the bead that left at the bottom comes back around the loop: it re-enters
                                  from ABOVE the screen and slides in, no pop (audit r6) */
                s.v = (s.v + 1) % refs.cfg.beads.length;
                s.img.src = IMG + refs.cfg.beads[s.v];
                s.el.classList.toggle("tb-low", false);
                s.el.style.transition = "none";
                s.el.style.opacity = "0";
                s.el.style.transform = "translateY(" + slotY(refs.cfg, -1) + "px)";
                void s.el.offsetWidth;
                s.el.style.transition = "";
                s.el.style.opacity = "1";
                s.el.style.transform = "translateY(" + slotY(refs.cfg, 0) + "px)";
            } else {
                s.el.style.transform = "translateY(" + slotY(refs.cfg, s.p) + "px)";
                s.el.style.opacity = beadOpacity(refs, s.p);
                s.el.classList.toggle("tb-low", s.p === N - 1);
            }
        }
    }

    /* Every 10 counts the threaded marker drops through the cord zone onto the pile and a new one
       is threaded under the top group (: "every 10 counts the 10-separator (ring) drops";
       video: the marker is a piece of the strand, not a fixed ornament). The drop is NOT a count. */
    function dropMarker(refs) {
        if (!refs || !refs.marker) return;
        var cfg = refs.cfg, im = refs.marker;
        var y0 = markerRestY(cfg), y1 = y0 + cfg.gap + 34;
        im.style.transition = "none"; im.style.opacity = cfg.tassel ? "0.85" : "1";
        im.style.transform = "translateY(" + y0 + "px)"; void im.offsetWidth; im.style.transition = "";
        if (window.__TB_FREEZE_LOOP) { /* test hook: hold it mid-glide for screenshots */
            im.style.transition = "none";
            im.style.transform = "translateY(" + Math.round((y0 + y1) / 2) + "px)";
            im.style.opacity = "0.9";
            return;
        }
        setTimeout(function () { im.style.transform = "translateY(" + y1 + "px)"; im.style.opacity = "0"; }, 40);
        setTimeout(function () { if (im.parentNode) im.parentNode.removeChild(im); }, 1150);
        setTimeout(function () {
            if (!refs.col.isConnected) return;
            var nw = el("img", "tb-marker");
            nw.src = IMG + cfg.marker; nw.alt = "";
            nw.style.width = cfg.markerW + "px";
            nw.style.marginLeft = (-Math.round(cfg.markerW / 2)) + "px";
            nw.style.transform = "translateY(" + y0 + "px)";
            nw.style.transition = "none"; nw.style.opacity = "0"; /* the glide (placeRing) owns it now */
            refs.col.appendChild(nw);
            refs.marker = nw;
        }, 1250);
    }

    /* The tasbih shows the morning or evening adhkar by the clock — the adhkar reader's own lists and its 4:00-15:00
       rule (prayer-page.js) — then the eight short dhikrs after them. */
    /* v8.9.7 (round-9 improvement 1): within 45 minutes after an adhan the tasbih opens on the guided
       after-prayer adhkar (js/adhkar.js's afterprayer list; the sources show in the long-press virtue
       view from js/adhkar-info.js). Outside that window the clock rule of holds. */
    var forceTab = "";   /* his 52121412: a category picked in the Du'as & Adhkar grid opens the tasbih on it */
    function adhkarTab() {
        if (forceTab) return forceTab;
        if (global.__TB_TAB) return global.__TB_TAB;
        try {
            var tt = APL.prayer && APL.prayer.today ? APL.prayer.today() : null;
            if (tt) {
                var nw = new Date(), mins = nw.getHours() * 60 + nw.getMinutes(), ks = ["fajr", "dhuhr", "asr", "maghrib", "isha"];
                for (var i = 0; i < ks.length; i++) {
                    var hm = tt[ks[i]];
                    if (!hm) continue;
                    var pp = String(hm).split(":"), m2 = parseInt(pp[0], 10) * 60 + parseInt(pp[1], 10);
                    if (mins >= m2 && mins - m2 <= 45) return "afterprayer";
                }
            }
        } catch (e) {}
        var h = new Date().getHours(); return (h >= 4 && h < 15) ? "morning" : "evening";
    }
    /* the display carries no source/narrator tails or (surah:ayah) refs; the
       sources stay in the data and show in the long-press virtue view instead */
    function stripRef(t) {
        var s2 = (APL.adhkarInfo && APL.adhkarInfo.clean) ? APL.adhkarInfo.clean(t) : String(t || "");
        s2 = s2.replace(/\s*\([^)]*:\d+(?:\s*[-–]\s*\d+)?\)/g, "");
        return s2.replace(/[،,\s]+[.:]?‌?$/, "").replace(/\s+$/, "");
    }
    /* v8.9.96 (his 50606806): the morning / evening / after-prayer adhkar carried Arabic only here; the English text already lives in adhkar-info.js (the same one the adhkar page shows) */
    /* 13 Dec 2026 (owner): French reads the French line when adhkar-info has one. inf.fr === "" is the
       deliberate "no translation for this card" (the three-surahs card), and an empty string hides the
       line; a dhikr with no French entry keeps the English one. */
    function adhkarEn(tab, i) {
        try {
            var inf = APL.adhkarInfo && APL.adhkarInfo.get ? APL.adhkarInfo.get(tab, i) : null;
            if (!inf) return "";
            if (APL.lang === "fr" && inf.fr !== undefined) return String(inf.fr);
            return inf.en ? String(inf.en) : "";
        } catch (e) { return ""; }
    }
    function buildList() {
        var tab = adhkarTab();
        var src = (APL.adhkar && APL.adhkar[tab]) || [];
        var pfx = tab === "morning" ? "am" : (tab === "evening" ? "ae" : (tab === "afterprayer" ? "ap" : "a_" + tab + "_"));
        var items = [], i;
        for (i = 0; i < src.length; i++) {
            /* v1.41: a verse keeps its address on screen. Ayat al-Kursi read without «البقرة 255» is a text with
               no source, and a religious text without its source is the worst thing on this screen. Only a
               surah:ayah reference is lifted out; narrator tails stay in the long-press virtue view. */
            var raw = src[i].text || "", ref = "", mm = raw.match(/\(([^()]*:\s*\d+(?:\s*[-–]\s*\d+)?)\)/);
            /* 17 Dec 2026 (owner: «اية الكرسي طالعه فوق في السبحة»): a long text that is read ONCE is a reading
               item, not something to count - Ayat al-Kursi is the first of them in the morning list. On the
               counter screen it filled the card and pushed the counter out of it. The counter's list skips them;
               they are untouched on the Adhkar screen, which is where they are read. */
            if ((Number(src[i].count) || 1) <= 1 && raw.length > 120) continue;
            if (mm) ref = mm[1].replace(/\s*:\s*/, " ").replace(/[0-9]/g, function (ch) { return "٠١٢٣٤٥٦٧٨٩".charAt(+ch); });
            /* E7 (11 Dec): a reference is a citation, not the dhikr itself, so it speaks the interface's language:
               English reads «Al-Baqarah 255» and Arabic keeps «البقرة ٢٥٥». The English form is read out of the
               English text the data already carries — «(Al-Baqarah 2:255)» becomes «Al-Baqarah 255» — so nothing
               is written here that the source did not say. */
            var enTxt = src[i].e || adhkarEn(tab, i) || "", refEn = "", em = enTxt.match(/\(([^()]*:\s*\d+[^()]*)\)/);
            if (em) refEn = em[1].replace(/^(.+?)\s+\d+:(\d+)$/, "$1 $2");
            /* 13 Dec 2026 (owner): in French the translation line is the French one. Only the three-surahs card
               (morning 14 / evening 13) carries fr === "" and hides the line; the four cards with no French entry
               (morning 20/21, evening 19/20) keep the English line by the owner's decision. src[i].e used to win
               over the French; it no longer does. */
            var enTxt = adhkarEn(tab, i);
            if (APL.lang !== "fr") enTxt = src[i].e || enTxt;
            items.push({ id: pfx + i, ar: stripRef(raw), en: enTxt, target: src[i].count || 1, long: true, idx: i, src: ref, srcEn: refEn });
        }
        /* v8.9.110: a section picked on the Du'as & Adhkar page shows ONLY that section's items. The general short dhikr
           (la ilaha illa Allah ...) used to be appended after them, so next/prev, Back-and-reopen and the resume rule all
           slid into them. They stay only for the plain tasbih (no section) and as a fallback for an empty section. */
        if (!forceTab || !src.length) for (i = 0; i < E().DHIKRS.length; i++) items.push(E().DHIKRS[i]);
        return { tab: tab, items: items, adhkarN: src.length };
    }
    function setName(tab) {
        if (tab === "morning") return T("أذكار الصباح", "Morning adhkar");
        if (tab === "evening") return T("أذكار المساء", "Evening adhkar");
        if (tab === "afterprayer") return T("أذكار بعد الصلاة", "After-prayer adhkar");
        if (tab === "sleep") return T("أذكار النوم والاستيقاظ", "Sleep and waking");
        if (tab === "dua") return T("أدعية من القرآن والسنة", "Du'as from the Qur'an and Sunnah");
        var cm = /^c(\d+)$/.exec(tab);
        if (cm && APL.adhkarLib && APL.adhkarLib[Number(cm[1])]) return APL.adhkarLib[Number(cm[1])][APL.lang === "ar" ? 0 : 1];
        return T("الأدعية والأذكار", "Du'as & Adhkar");
    }
    /* "· ١" on the virtue screen read as "١٠٠" at that size, so the position carries its total now — the same
       "1 / 21" the count screen shows. */
    function dLabel(d) { return d.long ? setName(st.tab) + " · " + dg(d.idx + 1) + " / " + dg(st.adhkarN) : T(d.ar, d.en); }
    function slotAt(refs, p) { for (var i = 0; i < refs.slots.length; i++) if (refs.slots[i].p === p) return refs.slots[i]; return null; }

    /* ---------- state ---------- */
    function load() { st.data = E().load(store(), today()); }
    function persist() {
        if (!E().save(store(), st.data) && APL.toast) APL.toast(T("تعذّر حفظ التسبيح، قد لا يبقى هذا العدّ.", "Could not save the tasbih; this count may not be kept."));
    }
    /* The bead style is remembered and changed anytime with LEFT on the count screen. */
    function cur() { return E().dhikr(st.data.dhikr); }
    function todayN(id) { return E().todayOf(st.data, id || st.data.dhikr); }
    function disp(id) { var d = E().dhikr(id || st.data.dhikr); return E().displayCount(todayN(d.id), d.target); }

    /* ---------- screens ---------- */
    function openTr() {
        if (!st || !st.trSrc || st.trPanel) return;
        var p = el("div", "tb-tr-panel");
        var inner = el("div", "tb-tr-inner");
        var arEl = el("div", "tb-tr-ar", esc(st.trSrc.ar)); arEl.setAttribute("dir", "rtl");
        var frEl = el("div", "tb-tr-fr", esc(st.trSrc.fr)); frEl.setAttribute("dir", "ltr");
        inner.appendChild(arEl); inner.appendChild(frEl);
        p.appendChild(inner);
        box.appendChild(p);
        st.trPanel = p;
        /* no scrolling on this screen: the French steps down to fit, never below 28px */
        try {
            var room = p.clientHeight - 96, fs = 36;
            while (inner.scrollHeight > room && fs > 28) { fs -= 2; frEl.style.fontSize = fs + "px"; }
        } catch (e) {}
    }
    function closeTr() {
        if (st && st.trPanel && st.trPanel.parentNode) st.trPanel.parentNode.removeChild(st.trPanel);
        if (st) st.trPanel = null;
    }
    function drawCount() {
        var d = cur(), n = disp(), done = E().complete(n, d.target);
        if (st) { st.trSrc = null; closeTr(); }
        var wrap = el("div", "tb-countwrap");
        var refs = beadCol(st.data.style); st.refs = refs;
        var txt = el("div", "tb-textcol tb-fadein");
        var longFit = null, trLine = null;
        if (d.long) {
            longFit = el("div", "tb-dhikr-long");
            if (APL.lang !== "ar") {
                /* his 52111558: the Arabic is the BIG text */
                /* 13 Dec 2026 (owner, measured in the browser at 1920x1080): the translation sat INSIDE the block
                   that scrolls for a long dhikr, so at rest the reader saw the Arabic fill the box and the
                   translation started exactly at the clip edge - 0px of it on screen - and only slid in after the
                   auto-scroll began. The Arabic keeps the scrolling box to itself; the translation is its own
                   block under it (tb-dhikr-tr), so it is on screen from the first frame and never scrolls away. */
                var arS = el("div", "tb-dhikr-arb", esc(d.ar)); arS.setAttribute("dir", "rtl"); arS.style.fontFamily = "'TbAmiri',serif"; arS.style.fontSize = "1.15em"; arS.style.lineHeight = "1.6";
                longFit.appendChild(arS);
            } else {
                longFit.appendChild(el("div", "tb-dhikr-longin", esc(d.ar)));
            }
            txt.appendChild(longFit);
            /* the translation line: only where there is one (the cards with no French for this text hide it
               rather than leave an empty line), two lines at most, faded at the edge when it is cut */
            if (APL.lang !== "ar" && d.en) {
                trLine = el("div", "tb-dhikr-tr", esc(d.en));
                trLine.setAttribute("dir", "ltr");
                txt.appendChild(trLine);
            }
            txt.appendChild(el("div", "tb-setlbl", esc(setName(st.tab) + " · " + dg(d.idx + 1) + " / " + dg(st.adhkarN))));
            if (d.src || d.srcEn) txt.appendChild(el("div", "tb-src", esc(APL.lang === "ar" ? d.src : (d.srcEn || d.src))));
        } else {
            txt.appendChild(el("div", "tb-dhikr", esc(d.ar)));
            var tr = el("div", "tb-translit", esc(d.en) + '<svg width="18" height="12" viewBox="0 0 18 12" style="margin-left:10px" aria-hidden="true"><path d="M2 2l7 7 7-7" fill="none" stroke="#e9dfce" stroke-width="2.4" stroke-linecap="round" opacity=".8"/></svg>');
            tr.setAttribute("dir", "ltr");
            if (!ar()) txt.appendChild(tr);
        }
        var num = el("div", "tb-num", esc(dg(n)));
        txt.appendChild(num);
        /* a dhikr said once has no target to show: «من 1» over three diamonds said two things that contradicted
           each other, so below two the line and the diamonds both go and the count stands alone. */
        var multi = d.target > 1;
        var of = el("div", "tb-of", !multi ? "" : (done && d.target === 100 ? esc(T("مائة اليوم", "A HUNDRED TODAY")) : (done ? esc(T("أتممت الجولة", "ROUND DONE")) : esc(T("من ", "OF ") + dg(d.target)))));
        txt.appendChild(of);
        if (multi) {
            var dias = el("div", "tb-dias");
            E().diamonds(n, d.target).forEach(function (on) { dias.appendChild(el("span", "tb-dia" + (on ? " on" : ""))); });
            txt.appendChild(dias);
        }
        txt.style.flex = "1";
        txt.setAttribute("dir", APL.lang === "ar" ? "rtl" : "ltr");
        wrap.style.setProperty("--tb-tint", refs.cfg.tint);
        wrap.classList.add(APL.lang === "ar" ? "tb-ar" : "tb-en");
        wrap.appendChild(txt);
        wrap.appendChild(refs.col);
        body.appendChild(wrap);
        st.countEl = wrap;
        box.classList.add("tb-scene-black");
        st.refs = refs;
        for (var bi = 0; bi < refs.slots.length; bi++) { refs.slots[bi].v = (bi + n) % refs.cfg.beads.length; refs.slots[bi].img.src = IMG + refs.cfg.beads[refs.slots[bi].v]; }
        refs.completed = done;
        if (refs.cfg.tassel) updateEnd(refs, d.target - n);
        laySlots(refs, false);
        placeRing(refs, n, d.target, true);
        fitSoon();
        /* 14 Dec 2026 (owner, measured at 1280x720 in French): the beads are placed by fixed pitch numbers written
           for the 1080 card, so at 720 the strand was 765px tall inside a 488px column and the bottom third -
           two beads and the cord - was cut off by the column's own overflow. The whole strand is scaled to the
           column it has, so every bead is on screen at any height. */
        try {
            var bcol = refs.col;
            if (bcol && bcol.clientHeight > 60) {
                var k = Math.min(1, (bcol.clientHeight - 16) / Math.max(1, bcol.scrollHeight));   /* 16px of air under the last bead */
                if (k < 0.995) {
                    bcol.style.transformOrigin = "top center";
                    bcol.style.transform = "scale(" + k.toFixed(3) + ")";
                    bcol.style.marginLeft = (bcol.offsetWidth * (1 - k) / -2) + "px";
                } else {
                    bcol.style.transform = "";
                    bcol.style.marginLeft = "";
                }
            }
        } catch (eBead) {}
        if (longFit) { /* the adhkar are long readings: start large and step down to fit, never below 32px */
            /* 14 Dec 2026: a fresh slate for every draw - the class and the fixed height below carry the fade and
               the scroll, and one left over from an earlier draw scrolled a card that now fits. */
            longFit.classList.remove("tb-dhikr-long--scroll"); longFit.style.height = ""; longFit.style.overflow = "";
            /* v8.9.98: the space the reading actually has is the wrap minus what the count block below it really
               takes. The old fixed 360 reserve under-counted in English, where the translation sits under the Arabic
               in the same block: the ayah clipped at the top and auto-scrolled, so its first lines were never on
               screen while the English was read. Measure instead of assuming. */
            /* 14 Dec 2026 (owner, measured at 1080x720): the translation line and its «Lire la traduction» button are
               part of the column, and the button was built AFTER the budget was worked out - so it was never
               reserved and the column overflowed by its height (count block 352 in a 322 box, 30px gone, the
               Arabic's top lines hidden under the header). The line and the button are decided first now, and
               the reserve is measured with the button in it. */
            var tbtn = null, trCap = 0;
            if (trLine) {
                /* two lines at most: the card is a reading surface and the translation is a reference line, not a
                   second reading. Measured, not assumed: the line box comes from the computed style, and the fade
                   only goes on when the text is actually cut. */
                try {
                    var cs0 = getComputedStyle(trLine), lh0 = parseFloat(cs0.lineHeight) || (parseFloat(cs0.fontSize) || 26) * 1.45;
                    /* 15 Dec 2026 (owner): ONE line with a visible ellipsis. Two lines took 83px from the reading and
                       the reading is the point of the card; the whole translation is one key away. */
                    var maxH0 = Math.round(lh0) + 2;
                    trCap = Math.min(trLine.scrollHeight || 0, maxH0);
                    if (trLine.scrollWidth > trLine.clientWidth + 1) { trLine.classList.add("tb-dhikr-tr--clip"); }
                } catch (eTR0) {}
                /* 14 Dec 2026 (owner): a cut translation gets one visible line and one key. Measured, not
                   assumed: the button is built only when the clip class is really on the line. */
                if (trLine.classList.contains("tb-dhikr-tr--clip")) {
                    tbtn = el("div", "tb-tr-btn");
                    tbtn.appendChild(el("span", "tb-tr-key"));
                    tbtn.appendChild(el("span", "tb-tr-lbl", APL.lang === "ar" ? "اقرأ الترجمة" : (APL.lang === "fr" ? "Lire la traduction" : "Read the translation")));
                    wrap.appendChild(tbtn);
                    st.trSrc = { ar: d.ar, fr: d.en };
                }
            }
            var reserve = 300;
            /* 15 Dec 2026 (measured): offsetHeight read 13 for a line that ends up 83, so the reserve under-counted
               by exactly the translation's growth and the column overflowed. The cap the line is given is the
               height it will take, so the reserve is built from that - no dependence on layout timing. */
            /* 15 Dec 2026 (measured, fr@1920): the reserve was built from three named blocks plus a flat 90, and at
               that moment the counter and the source line still measured 0 - so the reserve said 248 while the
               column really carried 445 under the reading. The reading then grew to 353 in a 220px space, and a
               centred column spills its overflow BOTH ways: the Arabic's first line sat 35px above the card's top
               edge (measured top -35 against a card at 0). Every sibling is measured now, margins included, after
               a forced reflow - no named-block guesswork and no dependence on layout timing. */
            try {
                void wrap.offsetHeight;                                   /* force layout before measuring */
                var others = 0;
                /* the reading's own siblings, not the children of the card: wrap is the card body, and its children
                   include the whole count block - counting that made the reserve equal to the card and the reading
                   fell to the 140px floor (measured: reading 140 with 350 of text, scrolling). */
                var par = longFit.parentNode || wrap;
                for (var ci = 0; ci < par.children.length; ci++) {
                    var ch = par.children[ci];
                    if (ch === longFit || (ch.contains && ch.contains(longFit))) continue;   /* the reading itself, or a wrapper holding it, is not part of the reserve */
                    var ccs = getComputedStyle(ch);
                    others += (ch.offsetHeight || 0) + (parseFloat(ccs.marginTop) || 0) + (parseFloat(ccs.marginBottom) || 0);
                }
                if (others > 60) reserve = others;
            } catch (eR) { reserve = 300; }
            /* 15 Dec 2026 (measured, fr@1920): the 220px floor overrode the space that was really left once the
               translation line took its two lines - the reading got 353px in a column that had 165, and a centred
               column spills its overflow BOTH ways, so the Arabic's first line sat above the card's top edge.
               The floor is a floor for a readable reading, not a licence to overflow: below it the reading
               scrolls, which is what the card is built to do. */
            var limit = Math.max(140, wrap.clientHeight - reserve), fs = 44; /* space the column actually has (the column itself grows with content, so it cannot be the measure) */
            longFit.style.fontSize = fs + "px";
            /* 14 Dec 2026 (owner: «المحتوى الديني مايتخبّاش»): the floor was 32px, and ayaat al-kursi needs about
               26px to fit a 1080 card - so it was cut and auto-scrolled while a size that fits was one step
               away. The ladder goes to 24px now, and only a reading that still does not fit below that scrolls. */
            /* a few pixels of rounding are not a cut: 6px of tolerance keeps the ladder from shrinking for a
               sub-pixel and keeps the scroll (and its 12-second animation) off a card that fits. */
            /* 15 Dec 2026 (owner): the Qur'an is the card, the translation is a reference line. The reading does not
               shrink to make room for it - the ladder stops at 38 and the card is what gives. */
            while (longFit.scrollHeight > limit + 6 && fs > 38) { fs -= 2; longFit.style.fontSize = fs + "px"; }
            /* 14 Dec 2026 (measured): the card is only pinned to the budget when the reading really passes it -
               otherwise it grows to fit and the whole reading is on the glass (fr@1920: 353px of text in a
               347px budget, nothing hidden). And the distance it scrolls is what is really below its own edge,
               not scrollHeight - limit: at 720 the column gives the card 220px while the budget is 200, so the
               old arithmetic scrolled 21px to hide 1px. */
            /* 14 Dec 2026 (owner, measured at 1920 in en and fr): the card was pinned to the budget before the
               20px question was asked, so a reading 2px past it (355 in a 353 box) lost its last 2px and never
               scrolled - a hairline cut with nothing moving. The height is pinned only when the card really has
               to scroll; anything under that grows to fit and shows every line. */
            /* 15 Dec 2026 (measured, fr@1920 at 38px): the fit was decided once, in the same frame the card was
               built - and the reading's own layout had not settled (the Arabic block is set in 1.15em and the
               Amiri face lands a frame later). The card came out pinned to 352px with a fade mask and a
               12-second scroll over ONE pixel of overflow, while the settled reading measured 352 of 352.
               The decision is a function now, re-run on the next frame and once more after the fonts settle,
               so the pin, the fade and the scroll only exist where something is really hidden. */
            function fitReading() {
                longFit.classList.remove("tb-dhikr-long--scroll");
                longFit.style.height = ""; longFit.style.overflow = "";
                if (longFit.firstChild) { longFit.firstChild.style.transition = ""; longFit.firstChild.style.transform = ""; }
                var over = longFit.scrollHeight - limit;
                if (over > 20) {
                    longFit.style.height = limit + "px"; longFit.style.overflow = "hidden";
                    void longFit.offsetHeight;
                    over = longFit.scrollHeight - (longFit.clientHeight || limit);
                    if (over <= 20) { longFit.style.height = ""; longFit.style.overflow = ""; over = 0; }
                }
                if (over > 20) { /* a real cut: SCROLL it, never shrink below 38px */
                    var inn = longFit.firstChild;
                    /* 13 Dec 2026 (owner): the pace follows the text now: about 16 characters a second, never
                       under 12s for the whole card. The bottom edge fades while the card scrolls. */
                    longFit.classList.add("tb-dhikr-long--scroll");
                    var chars = (longFit.textContent || "").length;
                    var secs = Math.max(12, Math.round(chars / 16));
                    if (st.scrollT) clearTimeout(st.scrollT);
                    st.scrollT = setTimeout(function () { inn.style.transition = "transform " + secs + "s linear"; inn.style.transform = "translateY(" + (-over) + "px)"; }, 1600);
                }
            }
            fitReading();
            if (window.requestAnimationFrame) requestAnimationFrame(fitReading);
            setTimeout(fitReading, 420);
        }
        /* 12 Dec 2026 (Claude, on the code): the line named the YELLOW key for reset, and the 6-button
           remote has no colour keys at all - there was no way to reset. Reset is on a held LEFT now (a
           short LEFT still changes the bead style), and the line names only keys that exist. */
        /* 13 Dec 2026 (owner): the footer named a gesture that no longer exists. It names the real ones. */
        foot0(T("OK: تسبيحة · يمين مطوّل: الفضل · أحمر مرتين: تصفير · فوق وتحت: الذكر · رجوع", "OK: count · hold Right: virtue · red twice: reset · Up Down: dhikr · Back"));
    }
    /* long-press (OK held) opens the dhikr's virtue. Virtues come only from the
       app's own vetted adhkar-info table (a named hadith or none) or the engine's dhikr fields. */
    function fadlFor(d) {
        if (d.long && APL.adhkarInfo) {
            var info = APL.adhkarInfo.get(st.tab, d.idx);
            var xa = (info && info.x) ? info.x.ar : "", xe = (info && info.x) ? info.x.en : "";
            if (info && info.v) return { ar: info.v.ar, en: info.v.en, refAr: info.v.refAr || info.srcAr || "", refEn: info.v.refEn || info.srcEn || "", xAr: xa, xEn: xe };
            if (info && (info.srcAr || xa)) return { ar: "", en: "", refAr: info.srcAr || "", refEn: info.srcEn || "", xAr: xa, xEn: xe };
            return null;
        }
        if (d.fadlAr) return { ar: d.fadlAr, en: d.fadlEn || "", refAr: d.fadlRefAr || "", refEn: d.fadlRefEn || "", xAr: d.xAr || "", xEn: d.xEn || "" };
        return { ar: d.mAr || "", en: d.mEn || "", refAr: "", refEn: "" }; /* short dhikrs at least show their meaning */
    }
    function drawFadl() {
        var d = cur(), f = fadlFor(d);
        var w = el("div", "tb-fadl");
        w.style.setProperty("--tb-tint", (st.refs && st.refs.cfg.tint) || "#f5ead6");
        w.appendChild(el("div", "tb-fdhikr", esc(d.long ? dLabel(d) : T(d.ar, d.en))));
        w.appendChild(el("div", "tb-fhead", esc(T("الفضل", "VIRTUE"))));
        var txt = (f && (APL.lang === "ar" ? f.ar : (f.en || f.ar))) || T("لم يرد في حديث مُسمّى فضلٌ مخصوص لهذا الذكر.", "No named hadith states a specific virtue for this dhikr.");
        st.txtEl = el("div", "tb-ftxt", esc(txt));
        w.appendChild(st.txtEl);
        var ref = f && (APL.lang === "ar" ? f.refAr : (f.refEn || f.refAr));
        if (ref) w.appendChild(el("div", "tb-fref", esc(dg(ref))));
        /* v8.9.97: the short explanation of the virtue (what it means, why it is encouraged) under the source */
        var xp = f && (APL.lang === "ar" ? f.xAr : (f.xEn || f.xAr));
        if (xp) w.appendChild(el("div", "tb-fexp", esc(dg(xp))));   /* v8.9.7: the Arabic UI keeps Arabic-Indic digits (the sources in adhkar-info.js carry Latin ones) */
        /* today's running total across every dhikr, a small line on the virtue screen (approved round-9
           improvement 6: here, not on the video-matched count screen, not a menu). */
        /* v8.9.98: a bare ٠ at the end of this line reads as a full stop in Amiri ("اليوم."), so the number
           carries its noun. */
        var gt = E().grandTotal(st.data);
        w.appendChild(el("div", "tb-ftotal", esc(gt > 0 ? T("اليوم: " + dg(gt) + " تسبيحة", "Today: " + dg(gt) + " tasbih") : T("اليوم: لم تُسبّح بعد", "Today: none yet"))));
        body.appendChild(w);
        box.classList.add("tb-scene-black");
        foot0(T("رجوع · CH: الفضل التالي", "Back · CH: next virtue"));
    }
    function show(kind, f0) {
        box.setAttribute("dir", ar() ? "rtl" : "ltr"); box.setAttribute("lang", ar() ? "ar" : (APL.lang === "fr" ? "fr" : "en"));
        st.kind = kind; st.items = []; st.txtEl = null; st.f0 = 0; st.falling = false; body.innerHTML = "";
        box.classList.remove("tb-scene-black");
        headT.textContent = T("السبحة", "Tasbih");
        headS.textContent = T("سبحة رقمية بالخرز · عدّاد اليوم · بلا إنترنت", "A beaded digital tasbih · today's count · offline");
        if (kind === "count") drawCount(); else if (kind === "fadl") drawFadl();
        setFocus(f0 !== undefined ? f0 : (st.f0 || 0));
        /* design round 25 (Muse 22): the count screen has no rows in st.items, so setFocus() above returned
           at once and the window opened with the ring still on the Home Screen behind it - the «السبحة» tile
           at y=935. The counter is this screen's one primary action, so the ring goes on it, through the one
           setter so the Home's ring comes off first. */
        if (kind === "count" && st.countEl && global.APL && global.APL.setFocus) {
            st.countEl.tabIndex = -1;
            global.APL.setFocus(st.countEl);
            try { st.countEl.focus({ preventScroll: true }); } catch (e) {}
        }
    }

    function cycleDhikr(dir, stay) {
        var L = E().list(), i, ix = 0;
        for (i = 0; i < L.length; i++) if (L[i].id === st.data.dhikr) ix = i;
        ix = (ix + dir + L.length) % L.length;
        st.data.dhikr = L[ix].id; persist(); show(stay ? "fadl" : "count");
        /* a MANUAL dhikr change drops nothing: the dhikr-change separator drops only when a dhikr
           finishes by itself */
    }
    function cycleStyle(dir) {
        var L = E().STYLES, ix = L.indexOf(st.data.style);
        ix = (ix + dir + L.length) % L.length;
        st.data.style = L[ix]; persist(); show("count");
    }
    /* 12 Dec 2026 (owner): ONE place paints the counter face. advanceBeads() rebuilds the strand's DOM, so a
       reference captured before it points at a node that is no longer on screen - the face was being written
       into the old node and the reader saw a number two or three behind the count. Every paint queries the
       live document, so whatever is on screen right now is what gets the number. */
    function paintCount() {
        if (!st || !st.data) return;
        var d = cur();
        if (!d) return;
        var n = E().displayCount(E().todayOf(st.data, st.data.dhikr), d.target), done = E().complete(n, d.target);
        var numEl = document.querySelector(".tb-num"), ofEl = document.querySelector(".tb-of"), dias = document.querySelector(".tb-dias"), j;
        if (numEl) numEl.textContent = dg(n);
        if (ofEl) ofEl.textContent = (done && d.target === 100) ? T("مائة اليوم", "A HUNDRED TODAY") : (done ? T("أتممت الجولة", "ROUND DONE") : T("من ", "OF ") + dg(d.target));
        if (dias) { var ds = dias.childNodes, dia = E().diamonds(n, d.target); for (j = 0; j < ds.length; j++) ds[j].classList.toggle("on", dia[j]); }
    }

    function pressBead() {
        /* a press during the completion pause means "another round of the same dhikr": cancel the
           pending automatic switch */
        if (st.pendingSwitch) { clearTimeout(st.pendingSwitch); st.pendingSwitch = null; }
        var refs = st.refs;
        if (!refs || !body.querySelector(".tb-num")) { show("count"); return; }
        /* 12 Dec 2026 (owner: «مفيش ضغطة تضيع»): the count is recorded on every press, always. A press that
           lands while a bead is still falling used to be dropped by `if (st.falling) return`; now it is
           counted here and its movement joins a queue that plays out one step per settle, so the strand
           still moves one bead per pull and never jumps. */
        var r = E().tick(st.data, st.data.dhikr, today());
        persist();
        var d = cur(), n = r.display, done = r.complete;
        /* the number answers the press at once - the bead movement is what waits its turn */
        paintCount();
        if (st.falling) {
            st.qCount = (st.qCount || 0) + 1;
            /* the face keeps up while the queue drains, and paints once more when it is empty */
            if (!st.paintT) st.paintT = setInterval(function () {
                if (!st) return;
                paintCount();
                if (!st.qCount) { clearInterval(st.paintT); st.paintT = null; paintCount(); }
            }, 120);
            return;
        }
        st.falling = true;
        /* one queued movement: the number, the diamonds, the ring and the strand all catch up to the count
           that was already stored, then the next queued step follows at the same 230ms rhythm */
        function drainQueue(refs) {
            if (!st || !st.qCount || st.refs !== refs) { if (st) st.falling = false; return; }
            st.qCount--;
            var dd = cur(), nn = E().displayCount(E().todayOf(st.data, st.data.dhikr), dd.target);
            if (refs.cfg.tassel) updateEnd(refs, dd.target - nn);
            if (APL.sound && APL.sound.tick) APL.sound.tick();
            if (!global.__TB_FREEZE_LOOP) { advanceBeads(refs); placeRing(refs, nn, dd.target, false); }
            paintCount();
            st.falling = true;
            setTimeout(function () {
                if (!st || st.refs !== refs) return;
                st.falling = false;
                if (st.qCount > 0) { drainQueue(refs); return; }
                /* the queue is empty: the face is put on the live number one last time */
                paintCount();
            }, 230);
        }
        /* phase 1: the lowest uncounted bead DETACHES and FALLS through the cord zone
           onto the pile — fast, ease-in, alone; it never vanishes and reappears */
        var x = slotAt(refs, TOP_GROUP - 1);
        if (x && x.el.style.opacity !== "0") {
            var yLand = slotY(refs.cfg, TOP_GROUP) - refs.cfg.pitch; /* ON the pile, not through it */
            if (window.__TB_FREEZE_LOOP) { /* test hook: hold the fall mid-glide for screenshots */
                x.el.style.transition = "none";
                x.el.style.transform = "translateY(" + Math.round((slotY(refs.cfg, TOP_GROUP - 1) + yLand) / 2) + "px)";
            } else {
                x.el.style.transition = "transform .22s ease-in";
                x.el.style.zIndex = "4";
                x.el.style.transform = "translateY(" + yLand + "px)";
            }
        } else if (refs.cfg.tassel && refs.remaining === 1 && refs.end && !window.__TB_FREEZE_LOOP) {
            /* the round's last pull brings the end piece itself down (f036 at 98: nothing is left
               up top but the string's end; audit r7) */
            refs.end.style.transition = "transform .22s ease-in";
            refs.end.style.transform = "translate(-50%," + (slotY(refs.cfg, TOP_GROUP) - 60) + "px)";
        }
        /* phase 2: the count LANDS (number, diamonds, end piece, sound), then the strand shifts one
           step: the pile sinks, a fresh bead enters from the top edge */
        setTimeout(function () {
            if (!st) return; /* Back during the fall/land pause closes the window and nulls st */
            st.falling = false;
            var numEl = body.querySelector(".tb-num"), ofEl = body.querySelector(".tb-of"), dias = body.querySelector(".tb-dias");
            /* v1.43 (D37): only numEl was guarded. When the counter had not drawn its diamonds yet, dias was
               null and the first tick threw a TypeError - the bead update, refs.completed and the click sound
               were all lost. Every element is guarded before it is used. */
            if (!numEl || !ofEl || !dias) return;
            /* the count may have moved on while this bead was falling: the settle reads the live number, it
               does not paint the one captured at press time (that used to walk the display backwards) */
            var liveN = E().displayCount(E().todayOf(st.data, st.data.dhikr), d.target), liveDone = E().complete(liveN, d.target);
            numEl.textContent = dg(liveN);
            ofEl.textContent = liveDone && d.target === 100 ? T("مائة اليوم", "A HUNDRED TODAY") : (liveDone ? T("أتممت الجولة", "ROUND DONE") : T("من ", "OF ") + dg(d.target));
            var ds = dias.childNodes, liveDia = E().diamonds(liveN, d.target);
            for (var j = 0; j < ds.length; j++) ds[j].classList.toggle("on", liveDia[j]);
            refs.completed = liveDone;
            if (refs.cfg.tassel) updateEnd(refs, d.target - n);
            if (APL.sound && APL.sound.tick) APL.sound.tick();
            setTimeout(function () { if (st && st.refs === refs && !global.__TB_FREEZE_LOOP) { advanceBeads(refs); placeRing(refs, n, d.target, false); } if (refs.end) refs.end.style.transition = ""; }, 70);
            /* queued presses: one more bead movement each, same 230ms rhythm, until the queue is empty */
            drainQueue(refs);
        }, window.__TB_FREEZE_LOOP ? 0 : 230);
        /* when the dhikr finishes it switches to the next one automatically, and the dhikr-change
           separator drops at that moment, uncounted */
        if (done) {
            st.pendingSwitch = setTimeout(function () {
                if (!st) return; /* Back during the completion pause (audit r8) */
                st.pendingSwitch = null;
                st.data.dhikr = E().nextDhikr(st.data.dhikr); persist();
                show("count");
                setTimeout(function () { if (st && st.refs) { advanceBeads(st.refs); dropMarker(st.refs); } }, 150);
            }, window.__TB_FREEZE_LOOP ? 2400 : 380); /*: the next dhikr shows right after the count lands (230ms) and the strand shifts (70ms), not after a 2.4s pause */
        }
    }
    function onKey(e) {
        var c = e.keyCode, K = APL.KEY;
        if (c === 447 || c === 448 || c === 449) return;
        e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation();
        var _now = Date.now();
        /* a repeat of a held arrow is dropped for the arrows' own jobs (stepping the dhikr), but RIGHT's
           repeat is the «الفضل» gesture now, so it must reach the count branch below. */
        if (e.repeat && c !== K.ENTER && c !== K.RIGHT && st && st._lk === c && (!(c >= 37 && c <= 40) || _now - st._lt < 170)) return;
        if (st) { st._lk = c; st._lt = _now; }
        /* the translation panel owns the screen while it is open: Back closes it and nothing counts behind it */
        if (st && st.trPanel) {
            if (c === K.RETURN || c === K.ESC || c === K.BACKSPACE || c === (APL.KEY && APL.KEY.RED ? APL.KEY.RED : 403)) closeTr();
            return;
        }
        /* blue opens the whole translation, only where the two lines are really cut */
        if (c === (K.BLUE || 405) && st && st.kind === "count" && st.trSrc) { openTr(); return; }
        var it = st.items, f = st.f, kind = st.kind;
        /* red: the tasbih's own handler swallows every key before the app's colour-key logic sees it, so
           red was dead on this screen. It is read here: two reds open the measuring box, one is «back». */
        if (c === (APL.KEY && APL.KEY.RED ? APL.KEY.RED : 403)) { redPress(); return; }
        if (c === 427 || c === 428) {
            if (kind === "count") cycleDhikr(c === 427 ? 1 : -1); /* CH flips the dhikr */
            else if (kind === "fadl") cycleDhikr(c === 427 ? 1 : -1, true);   /* v8.9.97: on the virtue screen CH moves to the next/previous dhikr's virtue */
            return;
        }
        if (c === K.RETURN || c === K.ESC || c === K.BACKSPACE) {
            /*: Back LEAVES the tasbih to where he came from; there is no menu */
            if (kind === "fadl") show("count"); else close();
            return;
        }
        if (kind === "count") {
            /*: OK and ▶ count one; ◀ changes the bead style; ▲▼ change the dhikr
               by direction (CH flips it too, handled above) */
            if (c === K.ENTER && tbOnBar >= 0) {
                var bi2 = tbBarItems()[tbOnBar];
                if (bi2) { try { bi2.click(); } catch (eBR) {} }
                return;
            }
            if (c === K.ENTER) {
                if (e.repeat) {
                    /* 18 Dec 2026 (owner, from his TV): a held OK opens «فضل من قال هذا الذكر» and a short OK
                       counts. The count is taken on the press (his remote sends no keyup), so the press that
                       became a hold is given back before the virtue opens - a long press leaves no count. */
                    if (!st.holdUsed && st._lastCountAt && (_now - st._lastCountAt) < 900 && E().untick) {
                        st.holdUsed = true;
                        E().untick(st.data, st.data.dhikr, today());
                        persist();
                        show("fadl");
                    }
                    return;
                }
                st.holdUsed = false;
                diagRaw();              /* the measuring box only: one press arrived from the remote */
                /* 13 Dec 2026 (owner's decision): the count moved from RELEASE to PRESS. His remote never
                   sends keyup, so every press armed a 450 ms timer, the virtue view opened, and the number
                   stayed where it was - the counter never counted on his TV. A press that arrives less than
                   100 ms after the one before it is the remote's autorepeat (measured presses on his set
                   were 180-381 ms apart, autorepeat is ~40 ms), so it is dropped; every real press counts one.
                   Measured with the box: six keydown-only presses, raw 6 / counted 6 - nothing lost. */
                if (st._lastCountAt && _now - st._lastCountAt < 100) return;
                st._lastCountAt = _now;
                diagCounted();
                pressBead();
                return;
            }
            else if (c === K.RIGHT) {
                /* 13 Dec 2026 (owner's decision): «الفضل» moved off OK to a held RIGHT - the same gesture on
                   the opposite arrow from the reset (held LEFT), so OK is the counter and nothing else. */
                if (e.repeat) { show("fadl"); return; }
                pressBead();
            }
            else if (c === K.LEFT) {
                /* 13 Dec 2026 (owner): a held LEFT reset the count, and LEFT means «back» everywhere else in
                   the app - anyone holding it to leave wiped the count. A hold does nothing now; a short press
                   still changes the bead style. Resetting goes through the two-press confirm below. */
                if (e.repeat) return;
                cycleStyle(1);
            }
            else if (c === K.DOWN) {
                /* 14 Dec 2026 (owner's decision): Down and Up still step the dhikr - his own remote map - but on the
                   LAST dhikr Down hands the cursor to the bar's first button, because otherwise the eleven buttons
                   this screen wears cannot be reached at all (measured: no key reached them). The last one is read
                   from the engine's own list (29 items today), never a fixed number. */
                if (tbOnBar >= 0) { tbBarStep(1); return; }
                var Ld = E().list(), ixD = 0, qD;
                for (qD = 0; qD < Ld.length; qD++) if (Ld[qD].id === st.data.dhikr) ixD = qD;
                if (ixD >= Ld.length - 1 && tbBarGo(0)) return;
                cycleDhikr(1);
            }
            else if (c === K.UP) {
                if (tbOnBar >= 0) {
                    if (tbOnBar === 0) {
                        tbOnBar = -1;
                        var card0 = box ? box.querySelector(".tb-countwrap") : null;
                        if (card0 && APL.setFocus) APL.setFocus(card0);
                        try { tbSync(); } catch (eU1) {}
                        return;
                    }
                    tbBarStep(-1);
                    return;
                }
                cycleDhikr(-1);
            }
            else if (c === 405) {
                /* 13 Dec 2026 (owner): the count is the work of a person's dhikr, so one red press no longer
                   wipes it. The first press arms and says so, a second within six seconds resets - the same
                   two-press confirm the tasks page uses for a bulk delete. */
                var nowR = Date.now();
                if (!st._redArm || nowR - st._redArm > 6000) {
                    st._redArm = nowR;
                    if (APL.toast) APL.toast(APL.t("Press red again to clear today's count"), true);
                    return;
                }
                st._redArm = 0;
                E().reset(st.data, st.data.dhikr, today()); persist(); show("count");
            }
        } else if (kind === "fadl") {
            /* v1.43: ENTER alone goes to the counter. A left or a right press must never change the screen
               (a wrong press has to be undone with one press): they move between the adhkar like ▲▼ do. */
            if (c === K.ENTER) show("count");
            /* 13 Dec 2026: a held RIGHT that opened this screen kept cycling the adhkar at the repeat rate
               (~5 a second) - the hand on the arrow changed what the person was reading. Repeats do nothing. */
            else if (c === K.RIGHT) { if (!e.repeat) cycleDhikr(1); }
            else if (c === K.LEFT) { if (!e.repeat) cycleDhikr(-1); }
            else if (c === K.DOWN && st.txtEl) st.txtEl.scrollTop += 120;
            else if (c === K.UP && st.txtEl) st.txtEl.scrollTop -= 120;
        }
        if (APL.sound && APL.sound.tick && c >= 37 && c <= 40) APL.sound.tick();
    }
    var tbNav = null, tbBar = null, tbOnBar = -1;   /* -1: the cursor is on the dhikr; else the index of the bar button it is on */
    /* 14 Dec 2026 (owner's decision, recorded): on this screen Down steps the dhikr - that is the owner's own
       remote map («arrows change the dhikr, OK counts»), and it is NOT changed to satisfy the app-wide rule that
       Down from the last content tile enters the bar. The bar is part of the tile list (it is registered, its
       eleven buttons are real tiles), but no key on this screen moves the cursor onto it: the tasbih is a modal
       with one job, and RETURN leaves it. If the owner wants the bar reachable from here, that is his call - the
       code below is where it would change. */
    /* The screen's own ring stays the tasbih's: this only keeps the Nav's tile list equal to what is really on
       screen - its rows, or the counter on the count screen - plus the bar the screen is wearing, so nothing
       claims to be focused that is not, and the bar is part of the same list the movement rules read. */
    function tbSync() {
        if (!tbNav || !box) return;
        var out = [], i, l = (st && st.items) ? st.items : [];
        for (i = 0; i < l.length; i++) out.push(l[i]);
        if (!out.length) {
            var cur = box.querySelector(".is-focused") || box.querySelector(".tb-countwrap");
            if (cur) out.push(cur);
        }
        if (tbBar && tbBar.extras) for (i = 0; i < tbBar.extras.length; i++) if (tbBar.extras[i]) out.push(tbBar.extras[i]);
        var ringEl0 = document.querySelector(".is-focused");
        tbNav.setTiles(out, true, true);
        /* 14 Dec 2026 (measured): setTiles sweeps the old ring off this Nav's tiles, so the ring this screen had
           just put on a bar button was wiped in the same call - the cursor went from the counter to nowhere. */
        if (ringEl0 && ringEl0.isConnected && !document.querySelector(".is-focused")) {
            try { if (APL.setFocus) APL.setFocus(ringEl0); else ringEl0.classList.add("is-focused"); } catch (eR0) {}
        }
        tbNav.index = -1;
        for (i = 0; i < tbNav.tiles.length; i++) {
            if (tbNav.tiles[i] && tbNav.tiles[i].classList && tbNav.tiles[i].classList.contains("is-focused")) { tbNav.index = i; break; }
        }
        if (tbNav.index < 0 && st && typeof st.f === "number" && st.f >= 0 && st.f < tbNav.tiles.length) tbNav.index = st.f;
    }
    /* 14 Dec 2026: the bar's buttons are read from the DOM when they are needed - tbBar.extras is not reliable
       after a reopen. */
    function tbBarItems() {
        var bars = [].slice.call(document.querySelectorAll(".ah-nav")), bar = null, i;
        for (i = 0; i < bars.length; i++) {
            var r = bars[i].getBoundingClientRect();
            if (!r.width || !r.height) continue;
            if (getComputedStyle(bars[i]).visibility === "hidden") continue;
            if (!bars[i].querySelector(".ah-nav__item")) continue;
            bar = bars[i]; break;
        }
        return bar ? [].slice.call(bar.querySelectorAll(".ah-nav__item")) : [];
    }
    function tbBarGo(i) {
        var items = tbBarItems();
        if (!items.length) return false;
        tbOnBar = Math.max(0, Math.min(items.length - 1, i));
        try { if (APL.setFocus) APL.setFocus(items[tbOnBar]); else items[tbOnBar].classList.add("is-focused"); } catch (eB1) { return false; }
        try { tbSync(); } catch (eB2) {}
        return true;
    }
    function tbBarStep(dir) {
        var items = tbBarItems();
        if (!items.length) return;
        var n = tbOnBar + dir;
        if (n < 0) n = 0;
        if (n > items.length - 1) n = items.length - 1;
        tbBarGo(n);
    }
    function open(done, opts) {
        /* v0.1.0: the engine is its own lazy file. If a caller opens the window before that file has
           arrived, the old code read APL.tasbihEngine.DHIKRS and threw "Cannot read properties of
           undefined". Now the window fetches the engine and re-opens itself; a screen that throws is
           worse than a screen that waits. */
        if (!APL.tasbihEngine) {
            if (APL.lazyLoad) { APL.lazyLoad("js/tasbih-engine.js", function (ok) { if (ok && APL.tasbihEngine) open(done, opts); }); return; }
            if (APL.toast) APL.toast(T("تعذّر فتح السبحة", "Could not open the tasbih"));
            return;
        }
        ensureCss(); if (box) close();
        /* 12 Dec 2026 (Claude): st is rebuilt on every open, but the queue's 120 ms interval was not
           stopped first - it kept running against the old state and painted on the new screen. */
        if (st && st.paintT) { clearInterval(st.paintT); }
        forceTab = (opts && opts.tab) || "";
        st = { kind: "count", items: [], f: 0, data: null, done: done };
        var bl = buildList();
        st.tab = bl.tab; st.adhkarN = bl.adhkarN;
        E().setList(bl.items);
        load();
        box = el("div", "tb-box apl-gbox"); var head = el("div", "tb-head"); headT = el("h1"); headS = el("p"); head.appendChild(headT); head.appendChild(headS);
        body = el("div", "tb-body"); foot = el("div", "tb-foot"); box.appendChild(head); box.appendChild(body); box.appendChild(foot);
        document.body.appendChild(box); document.body.classList.add("tb-modal");
        /* 13 Dec 2026 (owner, measured): opened over the prayer page the tasbih is an overlay, not a screen, so
           the page behind stayed painted and scrolled up 132px - its own header landed under the fixed top bar
           and «Abrar», «Back» and «Options» were printed twice. The screens behind are hidden inline (a class
           rule loses to the theme layer) and put back when the tasbih closes. */
        hiddenBehind = [];
        try {
            var behind = document.querySelectorAll(".aplpage, .ab-screen");
            for (var bi = 0; bi < behind.length; bi++) {
                if (getComputedStyle(behind[bi]).visibility !== "visible") continue;
                hiddenBehind.push({ el: behind[bi], vis: behind[bi].style.visibility });
                behind[bi].style.visibility = "hidden";
            }
        } catch (e) {}
        /* the overlay is fixed; putting the document back at the top keeps the hidden page from sitting 132px up.
           scrollTop rather than scrollTo: the test runner has no scrollTo and logs it as an error. */
        try { document.documentElement.scrollTop = 0; document.body.scrollTop = 0; } catch (e) {}
        /* §16.8: the same two bars on every screen. Decorative here: the tasbih keeps its own remote
           mapping (OK counts, arrows change the dhikr), so they are not added to any tile list. */
        /* 14 Dec 2026 (owner, measured): the tasbih pushed no Nav of its own, so APL.topNav() stayed on the Home
           Screen's Nav while this window was open - fifteen tiles, every one of them 0x0, index 2. Nothing on this
           screen moves the ring through that Nav (its keys are its own, below), but anything else that asks the app
           "what is focused here" got the Home's dead tiles and would have moved a cursor nobody can see. This Nav
           only describes the tasbih: its root, and whichever element is really carrying the ring. */
        if (!tbNav) {
            /* 14 Dec 2026 (owner, measured): this was a hand-made object with root/tiles/current and no geometry(),
               so the shared movement rules threw on it (n.geometry is not a function) and its one tile was the
               counter. It is a real APL.Nav now: same class as every other screen, so geometry(), focus(), current()
               and the bar helpers all work on it.
               Its keys stay its own: the window listener in js/navigation.js is bubble-phase and this screen reads
               the remote in capture phase on document, which runs first and stops propagation - measured with the
               counter, three presses give ٠ -> ١ -> ٢ -> ٣, one per press, both before and after this change. */
            tbNav = new APL.Nav({
                root: box,
                rawArrowKeys: true,
                onSelect: function (i, el) { if (el && el.__run) el.__run(); },
                /* The screen's keys are its own: this hands every key to the tasbih's handler and consumes it, so the
                   shared rules never move the ring or press a tile here. On the TV the document handler below runs
                   first (capture) and stops propagation, so this is the path only for a key that never reached the
                   document - measured: three presses give ٠ -> ١ -> ٢ -> ٣, one per press. */
                onKey: function (code, e) { try { onKey(e); } catch (eK) {} return true; }
            });
        }
        tbNav.root = box;
        tbBar = null; tbOnBar = -1;
        try { if (APL.abrarChrome && APL.abrarChrome.attachBars) tbBar = APL.abrarChrome.attachBars({ current: "tasbih", back: function () { close(); }, page: box }); } catch (e0) {}
        try { if (tbNav && APL.pushNav) APL.pushNav(tbNav); } catch (eNav) {}
        try { tbSync(); } catch (eS1) {}
        /* the counter is painted a beat after the window opens, so the tile list is taken once more when it is there */
        setTimeout(function () { try { if (tbNav) tbSync(); } catch (eT2) {} }, 80);
        handler = APL.diagScreen ? APL.diagScreen.wrapKey(onKey, "Tasbih") : onKey; document.addEventListener("keydown", handler, true);
        /* 13 Dec 2026: keyup no longer counts (see onKey). It only clears the old hold timer. */
        handlerUp = function (e) {
            if (e.keyCode !== APL.KEY.ENTER || !st) return;
            clearTimeout(st.holdT);
            st.okDown = false;
        };
        document.addEventListener("keyup", handlerUp, true);
        if (DIAG) diagBox();
        box.addEventListener("click", function (ev) { var t = ev.target, host = t.closest ? (t.closest(".tb-row") || t.closest(".tb-btn")) : t, i = st.items.indexOf(host); if (i >= 0) { setFocus(i); onKey({ keyCode: APL.KEY.ENTER, preventDefault: function () {}, stopPropagation: function () {} }); } });
        /* it opens DIRECTLY on the counter, no style or options page first: the stored
           dhikr resumes when it is still in today's list; a finished adhkar item (or a dhikr from the
           other time's set) lands on the first unfinished dhikr of this time's adhkar, and once those
           are all done it lands on the first short dhikr. */
        var ix = -1, i0, nx = -1;
        for (i0 = 0; i0 < bl.adhkarN; i0++) {
            var it1 = bl.items[i0];
            if (!E().complete(E().displayCount(E().todayOf(st.data, it1.id), it1.target), it1.target)) { nx = i0; break; }
        }
        for (i0 = 0; i0 < bl.items.length; i0++) if (bl.items[i0].id === st.data.dhikr) { ix = i0; break; }
        /* an unfinished adhkar item always wins, unless the stored dhikr is itself an unfinished
           adhkar item (resume the reading flow); after the adhkar are all done the stored dhikr
           (or the first short one) is where it lands */
        if (nx >= 0 && !(ix >= 0 && ix < bl.adhkarN)) ix = nx;
        else if (ix < 0) ix = nx >= 0 ? nx : (forceTab && bl.adhkarN ? 0 : bl.adhkarN);
        if (forceTab && bl.adhkarN && ix >= bl.adhkarN) ix = nx >= 0 ? nx : 0;
        /* v8.9.98: the adhkar chooser can open one chosen item straight in this window
           (open(null, {tab: "morning", idx: 7})); anything out of range falls back to the rule above. */
        if (opts && typeof opts.idx === "number" && opts.idx >= 0 && opts.idx < bl.items.length) ix = opts.idx;
        st.data.dhikr = bl.items[ix].id;
        persist();
        show("count");
    }
    function close() {
        if (!box) return;
        /* 12 Dec 2026 (Claude): the queue interval returned early when st was null, so clearInterval was
           never reached and every close during a fast press left an interval running for the life of the
           app - and after a reopen it painted on the new screen. It is stopped here, before st goes. */
        try { if (st && st.paintT) clearInterval(st.paintT); if (st) { st.paintT = null; st.qCount = 0; } } catch (eT) {}
        document.removeEventListener("keydown", handler, true);
        try { if (tbNav && APL.popNav) APL.popNav(tbNav); tbNav = null; } catch (ePop) {}
        if (handlerUp) document.removeEventListener("keyup", handlerUp, true);
        if (box.parentNode) box.parentNode.removeChild(box);
        /* 14 Dec 2026: the bars this window replaced belong to the page underneath, which is still open -
           put them back instead of leaving the page bare (measured on the adhkar sections). */
        try {
            if (APL.abrarChrome && APL.abrarChrome.restoreBars) APL.abrarChrome.restoreBars();
            else if (APL.abrarChrome && APL.abrarChrome.detachBars) APL.abrarChrome.detachBars();
        } catch (e1) {}
        document.body.classList.remove("tb-modal");
        try { for (var hi = 0; hi < hiddenBehind.length; hi++) hiddenBehind[hi].el.style.visibility = hiddenBehind[hi].vis; } catch (e) {}
        hiddenBehind = [];
        try { document.documentElement.scrollTop = 0; document.body.scrollTop = 0; } catch (e) {}
        box = null; var d = st && st.done; st = null;
        if (d) d();
        function restoreFocus() {
            if (box) return;
            var nav = APL.topNav ? APL.topNav() : null;
            var current = nav && nav.current ? nav.current() : null;
            if (current && current.isConnected && nav.setFocus) nav.setFocus(current);
        }
        /* Detaching the bars can expose the parent on the next frame. Refocus only once it can take focus. */
        if (global.requestAnimationFrame) global.requestAnimationFrame(function () { global.requestAnimationFrame(restoreFocus); });
        else global.setTimeout(restoreFocus, 0);
    }
    /* redPress: the tasbih reads red first, so two reds open the measuring box and one is still «back»
       (it closes this window after the double-press window, which is the only cost of the gesture) */
    APL.tasbih = { open: open, close: close, redPress: redPress };
    /* 12 Dec 2026 (design agent's report: «قارئ السبحة بيفتح فوق شاشة الحديث»): the tasbih was the one full
       screen missing from the one-screen register (js/navigation.js), so a screen opened on top of it - the
       hadith, the mushaf, the calculators - never closed it, and it stayed painted over the new screen.
       Registered here, every screen's open() closes it through APL.closeScreens. The tasbih itself does not
       close the page it was opened from: it is a reader over that page, and Back returns to it. */
    if (APL.registerScreen) {
        APL.registerScreen("tasbih", { open: open, close: close, isOpen: function () { return !!box; } });
    }
})(window);
