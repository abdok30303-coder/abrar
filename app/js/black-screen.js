/* ============================================================
   black-screen.js - «شاشة سوداء»: the picture goes black inside Abrar, and any key brings it back.

   The owner's request, 1 Jan 2027: «متنساش خيار شاشة سوداء تتشال بضغط اي زرار».

   What this is not: it is not KEY_POWER. The launcher's «Sleep Now» sends the TV's own power key and leaves the app
   to the platform; here the app stays where it is and comes back in one press.

   The rules the code below keeps (each one is a way this could go wrong, and the review of 1 Jan 2027 named them):
     - the FIRST key of any kind takes the layer off and does nothing else in that press - not the screen underneath,
       and not the button the cursor was on. So the keydown, its auto-repeats and its keyup are all swallowed;
     - a key HELD DOWN must not close the layer the instant it opens: repeats are swallowed while the layer is on and
       only a fresh press takes it off;
     - the listener is registered once, at load, in the capture phase, and this file sits early in the boot list, so
       it runs before the screens that listen for keys themselves. A listener added when the layer opens would run
       after theirs and could not stop them;
     - nothing is written anywhere: no pref, no storage, no flag. An app closed on a black screen opens on the
       normal screen, because there was never anything to remember;
     - the sound is untouched. This is not a mute and never touches an audio element, so the adhan and the radio keep
       playing under it (the launcher does not mute on sleep either: 8.9.378 sleepNow() is the power key only);
    - DELIBERATE, not a bug (owner's decision, 1 Jan 2027): when the adhan opens while the layer is on, the sound
       plays and its card stays hidden behind the layer until a key is pressed. The layer is chosen to sleep or to dim
       the room, not to watch anything, so an adhan that lit the screen would undo what it was turned on for. The card
       is still there, whole, one key away. Do not make it lift the layer without asking him first.
   ============================================================ */
(function (global) {
    "use strict";
    var APL = global.APL;
    if (!APL) return;

    var el = null, on = false, wakeCode = null, wakeT = 0;

    function swallow(e) {
        try { if (e.preventDefault) e.preventDefault(); } catch (e1) {}
        try { if (e.stopPropagation) e.stopPropagation(); } catch (e2) {}
        try { if (e.stopImmediatePropagation) e.stopImmediatePropagation(); } catch (e3) {}
    }

    /* the press that wakes the screen is over: stop swallowing, forget its code */
    function endPress() {
        wakeCode = null;
        try { global.clearTimeout(wakeT); } catch (e) {}
        wakeT = 0;
    }

    /* a keyup that never arrives (the app loses focus mid-press) must not swallow the next press for ever. The
       window restarts on every repeat of the same press: a viewer who holds the key for three seconds must not have
       the tail of that press reach the screen underneath (measured on a 1.5 s window: the repeats got through). */
    function armEnd() {
        try {
            if (wakeT) global.clearTimeout(wakeT);
            wakeT = global.setTimeout(endPress, 1500);
        } catch (e) {}
    }

    function onKey(e) {
        if (!on && wakeCode === null) return;             /* the layer is off and no press is being swallowed */
        var code = (e && (e.keyCode || e.which)) || 0;
        if (on) {
            if (e.type === "keydown" && e.repeat) { swallow(e); return; }   /* a held key does not count as a press */
            if (e.type === "keydown") { wakeCode = code; hideLayer(); }
            swallow(e);
            return;
        }
        /* the layer is off, but that press is still going: its repeats and its keyup are not the app's */
        if (code !== wakeCode) return;
        /* round 78 (Claude, measured in a fake DOM): a keydown that is NOT a repeat is a fresh press, so the old one
           must have lost its keyup. Swallowing it made that key dead until the viewer stopped pressing it for 1.5 s, and
           every new press restarted the window. === false, not !e.repeat: an engine that never sets repeat gives
           undefined, and those must still be swallowed as repeats. */
        if (e.type === "keydown" && e.repeat === false) { endPress(); return; }
        swallow(e);
        if (e.type === "keyup") endPress();
        else armEnd();                                     /* still held: the press owns the next 1.5 s too */
    }

    function hideLayer() {
        if (!on) return false;
        on = false;
        try { if (el && el.parentNode) el.parentNode.removeChild(el); } catch (e2) {}
        el = null;
        armEnd();
        return true;
    }

    function show() {
        if (on && el && el.parentNode) return true;        /* already black: nothing to add */
        var d = global.document;
        if (!d || !d.body) return false;
        endPress();
        el = d.createElement("div");
        el.className = "ab-blackout";
        el.setAttribute("aria-hidden", "true");
        /* a mouse or a touch on a TV is rare, but must not leave the screen black with no way back */
        try { el.addEventListener("click", function (ev) { swallow(ev); hide(); }); } catch (e0) {}
        d.body.appendChild(el);
        on = true;
        return true;
    }

    function hide() {
        var had = hideLayer();
        endPress();
        return had;
    }

    /* registered once, at load: see the note at the top about why this cannot be added when the layer opens */
    ["keydown", "keypress", "keyup"].forEach(function (type) {
        try { global.addEventListener(type, onKey, true); } catch (e) {}
    });

    APL.blackScreen = {
        show: show,
        hide: hide,
        isOn: function () { return on; }
    };
})(window);
