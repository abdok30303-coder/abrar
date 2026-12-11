/* Samsung requires the app to answer the remote's EXIT key: code 10182 closes the app, and the screen
   goes back to the broadcasting channel. The handler sits in the one key path every screen goes
   through (navigation.js), so it works on the Home Screen, inside a page, and while a field is being
   typed in. This test presses the key and counts the exits. */
var fs = require("fs"), vm = require("vm");
var src = fs.readFileSync(__dirname + "/../app/js/navigation.js", "utf8");
function noop() {}
var L = {}, exited = 0, closed = 0;
var sandbox = {
    console: console, Date: Date, Math: Math,
    setTimeout: setTimeout, clearTimeout: clearTimeout, setInterval: setInterval, clearInterval: clearInterval,
    requestAnimationFrame: noop,
    getComputedStyle: function () { return { overflowY: "visible" }; },
    document: { addEventListener: noop, querySelector: function () { return null; }, documentElement: {}, body: {}, hidden: false, activeElement: null },
    addEventListener: function (n, f) { (L[n] = L[n] || []).push(f); },
    close: function () { closed++; },
    tizen: { application: { getCurrentApplication: function () { return { appInfo: { id: "com.abrar.salah.Abrar" }, exit: function () { exited++; } }; } } },
    APL: { KEY: { LEFT: 37, UP: 38, RIGHT: 39, DOWN: 40, ENTER: 13, RETURN: 10009, EXIT: 10182, MEDIA_PLAY: 415, MEDIA_PLAY_PAUSE: 10252, RED: 403, GREEN: 404, YELLOW: 405, BLUE: 406, INFO: 457, ESC: 27, BACKSPACE: 8 },
           sound: { select: noop, back: noop, tick: noop, edge: noop } }
};
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(src, sandbox);

function fire(n, ev) { (L[n] || []).forEach(function (f) { f(ev); }); }
function press(code) {
    var prevented = 0, stopped = 0;
    fire("keydown", { keyCode: code, preventDefault: function () { prevented++; }, stopPropagation: function () { stopped++; } });
    return prevented;
}

if (sandbox.APL.KEY.EXIT !== 10182) throw Error("the key map must name the EXIT key 10182, got " + sandbox.APL.KEY.EXIT);
if (typeof sandbox.APL.exitApp !== "function") throw Error("APL.exitApp must exist for the key path and for other screens");

/* a screen with a tile focused: EXIT must leave, and must not press anything */
var hits = 0;
var nav = new sandbox.APL.Nav({ onSelect: function () { hits++; }, onBack: noop });
var tile = { classList: { add: noop, remove: noop }, hasAttribute: function () { return true; }, getAttribute: function () { return null; },
             getBoundingClientRect: function () { return { left: 0, right: 10, top: 0, bottom: 10, width: 10, height: 10 }; },
             parentElement: null, parentNode: null, querySelector: function () { return null; }, focus: noop, closest: function () { return null; } };
nav.setTiles([tile]);
sandbox.APL.pushNav(nav);

if (!press(10182)) throw Error("the EXIT key must be consumed (preventDefault), otherwise the TV also handles it");
if (exited !== 1) throw Error("EXIT must call application.exit(), got " + exited + " calls");
if (hits !== 0) throw Error("EXIT must not activate the focused tile");
if (closed !== 0) throw Error("EXIT must use application.exit(), not window.close()");

/* a second press leaves again (the handler is not one-shot) */
press(10182);
if (exited !== 2) throw Error("a second EXIT must leave again, got " + exited);

/* the ordinary keys are untouched: OK still presses, Back still goes back */
var backs = 0;
var nav2 = new sandbox.APL.Nav({ onSelect: function () { hits++; }, onBack: function () { backs++; } });
nav2.setTiles([tile]);
sandbox.APL.pushNav(nav2);
press(13);
if (hits !== 1) throw Error("OK must still activate the tile after EXIT was added, got " + hits);
press(10009);
if (backs !== 1) throw Error("Back must still reach the screen, got " + backs);

/* without the platform API the app still closes instead of doing nothing */
var L2 = {}, closed2 = 0;
var bare = { console: console, Date: Date, Math: Math, setTimeout: setTimeout, clearTimeout: clearTimeout,
             requestAnimationFrame: noop, getComputedStyle: function () { return { overflowY: "visible" }; },
             document: { addEventListener: noop, querySelector: function () { return null; }, documentElement: {}, body: {}, hidden: false, activeElement: null },
             addEventListener: function (n, f) { (L2[n] = L2[n] || []).push(f); },
             close: function () { closed2++; }, APL: {} };
bare.window = bare;
vm.createContext(bare);
vm.runInContext(src, bare);
(L2.keydown || []).forEach(function (f) {
    f({ keyCode: 10182, preventDefault: noop, stopPropagation: noop });
});
if (closed2 !== 1) throw Error("without tizen.application the app must still close, got " + closed2);
console.log("PASS: the EXIT key (10182) calls application.exit() from the main key path and nothing else");
