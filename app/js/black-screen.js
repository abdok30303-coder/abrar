/* ============================================================
   black-screen.js - «شاشة سوداء»: the picture goes black inside Abrar, and any key brings it back.

   The owner's request 1 Jan 2027: «متنساش خيار شاشة سوداء تتشال بضغط اي زرار».

   What this is not: it is not KEY_POWER. The launcher's «Sleep Now» sends the TV's own power key and leaves the
   app to the platform; the owner wants a layer inside the app instead, so the app stays where it is and comes back
   in one press.

   What it does:
     - one black layer over the whole screen, above every other layer Abrar draws;
     - the FIRST key of any kind takes it off and does nothing else in that press - the listener sits on the window
       in the capture phase, so the press that wakes the screen never reaches a screen's own handler and never moves
       the cursor;
     - nothing is written anywhere: no pref, no storage, no flag. Close the app on a black screen and it opens on
       the normal screen, because there was never anything to remember;
     - the sound is untouched. This is not a mute and never touches an audio element, so the adhan and the radio
       keep playing under it (the launcher does not mute on sleep either - checked in 8.9.378: sleepNow() is the
       power key and nothing else).
   ============================================================ */
(function (global) {
    "use strict";
    var APL = global.APL;
    if (!APL) return;

    var el = null, on = false;

    /* any key at all: arrows, OK, back, colour keys, digits, volume */
    function anyKey(e) {
        try { if (e && e.preventDefault) e.preventDefault(); } catch (e1) {}
        try { if (e && e.stopPropagation) e.stopPropagation(); } catch (e2) {}
        try { if (e && e.stopImmediatePropagation) e.stopImmediatePropagation(); } catch (e3) {}
        hide();
    }

    function show() {
        if (on) return true;
        var d = global.document;
        if (!d || !d.body) return false;
        el = d.createElement("div");
        el.className = "ab-blackout";
        el.setAttribute("aria-hidden", "true");
        /* a mouse or a touch on a TV is rare but must not leave the screen black with no way back */
        try { el.addEventListener("click", hide); } catch (e0) {}
        d.body.appendChild(el);
        try { global.addEventListener("keydown", anyKey, true); } catch (e4) {}
        on = true;
        return true;
    }

    function hide() {
        if (!on) return false;
        on = false;
        try { global.removeEventListener("keydown", anyKey, true); } catch (e) {}
        try { if (el && el.parentNode) el.parentNode.removeChild(el); } catch (e2) {}
        el = null;
        return true;
    }

    APL.blackScreen = {
        show: show,
        hide: hide,
        isOn: function () { return on; }
    };
})(window);
