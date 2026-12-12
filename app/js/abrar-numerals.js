/* v1.41 numerals: Arabic-Indic digits through the whole Arabic interface, and a fixed advance for the
   numbers that tick.

   One setting decides (Settings > General & Privacy > Digits, "digitStyle"): "arabic" converts, "west"
   leaves the interface alone. APL.digits() already respects it, but only for the values that happen to be
   passed through it; the prayer times, the counters, the page numbers, the counts on the cards and every
   string built inside another module were written straight into the DOM as Latin digits. Rather than chase
   a hundred call sites, the conversion happens once at the DOM: every text node that carries a Latin digit
   is rewritten, and the observer keeps it true for text that arrives later (a counter ticking, a screen
   redrawn, a toast).

   Two things are deliberately left alone:
   - Anything inside [data-latin] (the diagnostics screen and the measurement ladders). Those numbers are
     measurements, not content: "64px" and "1.85" are read as numbers by whoever is checking the build.
   - script/style/input/textarea/code, where a rewritten digit would corrupt a value or a rule.

   Measured, not guessed (54px, the app's own stack): Arabic-Indic digits are proportional - «١» is 14.91px
   and «٣» is 34.25px - so a counter that ticks through them changes width every second and the whole line
   shifts. --ab-dw is the widest digit of the active set, in em, measured once in the running font; the
   rules in abrar-numerals.css give the ticking cells a minimum width of that many digits. The result is the
   same on the TV as here even though the TV's Samsung font is not this one. */
(function () {
    var AR = "\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669";
    var LAT = "0123456789";
    var SKIP = "script,style,input,textarea,code,pre,[data-latin],.ab-latin";

    function arabic() {
        try { return APL.lang === "ar" && APL.sys && APL.sys.pref("digitStyle") === "arabic"; } catch (e) { return false; }
    }
    var LRI = "\u2066", PDI = "\u2069";
    /* A percentage is a number and its sign. The sign is neutral, so in an RTL line it jumped to the left of
       the digits: «٪٠» where Arabic writes «٠٪». The pair is laid out left-to-right inside an isolate, which
       keeps the sign on the right of the number wherever the line goes - no letter swapping, just bidi. */
    /* v1.43 (D32): a word that carries Latin letters is a name, not a number - «إذاعة mp3islam» came out
       as «mp٣islam» because the digit inside the name was rewritten. Word by word: a token with a Latin
       letter in it is left exactly as it is. */
    function convert(s) {
        return String(s).replace(/\S+/g, function (tok) {
            if (/[A-Za-z]/.test(tok)) return tok;
            return tok
                .replace(/([0-9]+(?:[.,][0-9]+)?)\s*%/g, function (m, n) {
                    return LRI + n.replace(/[0-9]/g, function (d) { return AR.charAt(+d); }) + "\u066a" + PDI;
                })
                .replace(/[0-9]/g, function (d) { return AR.charAt(+d); })
                .replace(/%/g, "\u066a");
        });
    }
    function skipped(node) {
        var p = node && node.parentNode;
        if (!p || !p.closest) return true;
        try { return !!p.closest(SKIP); } catch (e) { return true; }
    }
    function convertNode(t) {
        if (!t || !t.nodeValue || !/[0-9]|%/.test(t.nodeValue)) return;
        if (skipped(t)) return;
        /* round 27: writing the value back even when it did not change was a feedback loop - the write is a
           mutation, the observer walks the tree again, and every text node holding a digit was rewritten
           about 25 times a second for ever (measured on the radio's 128 station names while that screen was
           closed). Only a real change is written now, so the loop stops after one pass. */
        var out = convert(t.nodeValue);
        if (out !== t.nodeValue) t.nodeValue = out;
    }
    function walk(root) {
        if (!root || !arabic()) return;
        /* the value the app ticks into a cell arrives as a bare text node (textContent = "6:39"), and a
           tree walk from a text node finds nothing: that is how the top-bar clock stayed in Latin digits
           while every date beside it was Arabic. A text node is converted on its own. */
        if (root.nodeType === 3) { convertNode(root); return; }
        var list = [], n;
        try {
            var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null, false);
            while ((n = w.nextNode())) list.push(n);
        } catch (e) { return; }
        for (var i = 0; i < list.length; i++) convertNode(list[i]);
    }

    /* the widest digit of the active set, in em, measured in the interface's own font */
    function measure() {
        try {
            var host = document.createElement("span");
            host.setAttribute("aria-hidden", "true");
            host.style.cssText = "position:absolute;left:-9999px;top:0;font-size:100px;visibility:hidden;white-space:pre;font-family:inherit";
            var set = arabic() ? AR : LAT, max = 0;
            for (var i = 0; i < set.length; i++) {
                host.textContent = set.charAt(i);
                document.body.appendChild(host);
                max = Math.max(max, host.getBoundingClientRect().width);
                document.body.removeChild(host);
            }
            if (max > 0) document.documentElement.style.setProperty("--ab-dw", (max / 100).toFixed(3) + "em");
        } catch (e) {}
    }

    /* only the interface: <head> holds the window title and the meta the store reads, and neither is text
       the user sees; a probe that reports through the title must not have its numbers rewritten either */
    function inBody(node) {
        var b = document.body;
        if (!b || !node) return false;
        if (node === b) return true;
        try { return b.contains(node); } catch (e) { return false; }
    }
    var queued = false, roots = [];
    function schedule(node) {
        if (!node || !arabic() || !inBody(node)) return;
        roots.push(node);
        if (queued) return;
        queued = true;
        /* one frame, but never longer than that: a frame that does not come (a hidden tab, a busy render)
           must not leave the new text in Latin digits */
        var done = false;
        function flush() {
            if (done) return;
            done = true;
            queued = false;
            var list = roots; roots = [];
            for (var i = 0; i < list.length; i++) walk(list[i]);
        }
        try { window.requestAnimationFrame(flush); } catch (e) {}
        setTimeout(flush, 120);
    }
    /* v1.42 (D14/D30 root): the observer was watching <body>. The app builds its screens after start-up
       and a body that is replaced (or a screen that is re-parented) leaves that observer watching a node
       nobody writes to any more, so every number drawn after boot stayed in Latin digits while a manual
       walk converted it at once. <html> is never replaced: the observer watches that. */
    function observe() {
        if (!window.MutationObserver || !document.documentElement) return;
        try {
            new MutationObserver(function (muts) {
                for (var i = 0; i < muts.length; i++) {
                    var m = muts[i];
                    if (m.type === "characterData") { if (m.target && m.target.parentNode) schedule(m.target.parentNode); }
                    else if (m.addedNodes) { for (var k = 0; k < m.addedNodes.length; k++) schedule(m.addedNodes[k]); }
                }
            }).observe(document.documentElement, { childList: true, characterData: true, subtree: true });
        } catch (e) {}
    }
    function start() {
        measure();
        walk(document.body);
        observe();
        /* one settle pass after the first screens are built, in case they were built before start() */
        setTimeout(function () { try { walk(document.body); } catch (e) {} }, 1500);
        try { APL.sys && APL.sys.onPref && APL.sys.onPref("digitStyle", function () { measure(); walk(document.body); }); } catch (e) {}
        try { APL.sys && APL.sys.onPref && APL.sys.onPref("lang", function () { measure(); walk(document.body); }); } catch (e) {}
    }
    APL.numerals = { convert: convert, walk: walk, measure: measure, arabic: arabic };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(start, 400); });
    else setTimeout(start, 400);
})();
