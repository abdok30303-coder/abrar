#!/usr/bin/env python3
"""Capture a 1920x1080 screenshot of the app, and refuse to keep it unless the viewport is 1920x1080.

Why this exists (round 54, 12 Dec 2026): `google-chrome --headless=new --window-size=1920,1080` gives
a window 1080 tall but a viewport of 937 - the window carries browser chrome. The app is laid out for
1080, so every capture taken that way silently lost the bottom 143px, and the nav bar lives at
y 924..1020: it was outside the frame in every screenshot of the day. A capture whose viewport is not
1920x1080 is not evidence, so this fails instead of producing one.

It copies app/ to a temp dir, injects a probe that reports window.innerWidth/innerHeight and can run a
caller script, serves it, calibrates the chrome offset, captures, and keeps the file only when the
viewport is exactly 1920x1080.

Usage:
  python3 tools/shot.py OUT.png [--probe FILE.js] [--hash '#ar'] [--settle MS] [--seed] [--lang ar] [--city makkah] [--size 1280x720] [--scale 0.667]
"""
import json, os, re, shutil, socket, subprocess, sys, tempfile, threading, http.server, functools

CHROME = shutil.which("google-chrome") or shutil.which("chromium") or "google-chrome"
W, H = 1920, 1080
SIZE = None   # --size 1280x720 overrides the capture size (the app also ships to 720 screens)
LAST_DOM = ""
SCALE = 1.0   # --scale: the page is laid out for a fixed 1920 canvas (viewport meta), so a 1280 screen SCALES it;
              # capturing a 1280 window at scale 1 crops the canvas instead of showing what a 1280 TV shows.
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def build_version():
    """The key the what's-new panel checks is apl.newsSeen === the build version (js/safe-mode.js newsOnce).
    Seeding it with "1" left the panel open over every screenshot, so seed the real version."""
    try:
        s = open(os.path.join(ROOT, "app", "js", "build.js"), encoding="utf-8").read()
        m = re.search(r'"version":\s*"([^"]+)"', s)
        return m.group(1) if m else ""
    except IOError:
        return ""

PROBE = """
(function(){
  /* 2 Jan 2027 (main, after the Tasks bar): a picture is only evidence if the page was laid out for the
     viewport it was photographed at. In this headless Chrome the CSS `vh` unit follows the WINDOW while
     window.innerHeight follows the VIEWPORT, so any element positioned with vh (the nav bar, the foot line)
     is PAINTED (window_height - viewport_height) * fraction lower than getBoundingClientRect() reports - the
     Tasks bar sat at 1046 instead of 924 and fell outside the 1080-row crop. The probe therefore measures a
     real 100vh element next to innerHeight and the bar's rect, and the shot is marked UNSOUND when they
     disagree. Layout-based audits (clip, contrast, focus, motion) read rects and computed styles, so they are
     not affected by this; pictures are. */
  function report(){
    var d=document.createElement('div');
    d.style.cssText='position:fixed;left:-9999px;top:0;width:1px;height:100vh';
    document.body.appendChild(d);
    var vh=Math.round(d.getBoundingClientRect().height*100)/100;
    d.parentNode.removeChild(d);
    var nav=document.querySelector('.ab-bar--nav');
    var nt=nav?Math.round(nav.getBoundingClientRect().top*100)/100:-1;
    document.documentElement.setAttribute('data-shot', window.innerWidth+'x'+window.innerHeight);
    document.documentElement.setAttribute('data-vh', String(vh));
    document.documentElement.setAttribute('data-navtop', String(nt));
  }
  document.addEventListener('DOMContentLoaded', function(){ setTimeout(report, SETTLE); });
  setTimeout(report, SETTLE+800);
  %s
})();
"""


def build_site(probe_js, seed, prefs_js=""):
    tmp = tempfile.mkdtemp(prefix="shot-")
    site = os.path.join(tmp, "site")
    shutil.copytree(os.path.join(ROOT, "app"), site)
    idx = os.path.join(site, "index.html")
    s = open(idx, encoding="utf-8").read()
    if seed:
        # 1 Jan 2027 (improvement round 1): --seed skipped the what's-new panel but not the first-run country grid, so
        # every "seeded" shot was a picture of the first-run screen. apl.firstrun.city is the flag shouldShow() reads.
        s = s.replace("<script src=\"js/build.js\">",
                      # 2 Jan 2027: the version was written unquoted (setItem("apl.newsSeen",1.0.93)), which is a
                      # SYNTAX error in the inline script - so the whole seed threw and every --seed shot since 1 Jan
                      # was a picture of the first-run country grid, not of the screen asked for. Quoted now.
                      "<script>try{localStorage.setItem(\"apl.newsSeen\"," + json.dumps(build_version()) + ");localStorage.setItem('apl.newsSeenEver','1');"
                      "localStorage.setItem('apl.firstrun.city','1');}catch(e){}</script>"
                      "<script src=\"js/build.js\">", 1)
    if prefs_js:
        # 2 Jan 2027: this injected the prefs immediately before js/build.js, which is AFTER index.html's own
        # French check - so --lang fr never reached the check, the 403 KB lang-fr.js was never loaded, and every
        # "French" shot of the night was English with dir=ltr. The prefs now go in at idb-mirror.js, which is
        # before that check, so the page boots in the language the flag names.
        s = s.replace('<script src="js/idb-mirror.js"></script>', prefs_js + '<script src="js/idb-mirror.js"></script>', 1)
    s = s.replace("</body>", "<script src=\"shot-probe.js\"></script></body>", 1)
    open(idx, "w", encoding="utf-8").write(s)
    open(os.path.join(site, "shot-probe.js"), "w", encoding="utf-8").write(probe_js)
    return tmp, site


def serve(site):
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=site)
    sock = socket.socket(); sock.bind(("127.0.0.1", 0)); port = sock.getsockname()[1]; sock.close()
    httpd = http.server.HTTPServer(("127.0.0.1", port), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, "http://127.0.0.1:%d/index.html" % port


def chrome(url, win_h, out_png, budget):
    tmp = tempfile.mkdtemp(prefix="prof-")
    # 2 Jan 2027 (Tasks screen): --headless=new drops the painted layer of UI that is created after the first
    # layout (the nav bar and the foot line on a screen opened by a probe were laid out at y=924 and never drawn,
    # while old headless draws them). SHOT_HEADLESS=old is the verification capture for a screen whose bottom
    # matters; the default stays new, which is what the rest of the pictures were taken with.
    args = [CHROME, "--headless=" + os.environ.get("SHOT_HEADLESS", "new"), "--no-sandbox", "--disable-gpu", "--user-data-dir=" + tmp,
            "--window-size=%d,%d" % (W, win_h), "--force-device-scale-factor=" + str(SCALE),
            "--virtual-time-budget=%d" % budget,
            # 2 Jan 2027 (main, Tasks bar): under --virtual-time-budget Chrome can hand back a frame drawn from
            # an EARLIER layout - two bars whose rects both read y=924 were painted at y=503 and y=1046, i.e.
            # positions from layout generations that no longer exist. These two flags make the capture wait for
            # every compositor stage before drawing, which is what the screenshot is supposed to be.
            "--run-all-compositor-stages-before-draw", "--disable-new-content-rendering-timeout"]
    # 2 Jan 2027: the TV's own language is a real boot path (a French TV with no saved preference) and there was
    # no way to reach it from this tool - every shot ran an en-US browser. SHOT_BROWSER_LANG=fr sets it.
    _bl = os.environ.get("SHOT_BROWSER_LANG")
    if _bl:
        args += ["--lang=" + _bl, "--accept-lang=" + _bl]
    if out_png:
        args.append("--screenshot=" + out_png)
    args += ["--dump-dom", url]
    r = subprocess.run(args, capture_output=True, text=True, timeout=150)
    shutil.rmtree(tmp, ignore_errors=True)
    m = re.search(r'data-shot="(\d+)x(\d+)"', r.stdout)
    global LAST_VH, LAST_NAVTOP
    mv = re.search(r'data-vh="([\d.]+)"', r.stdout); LAST_VH = float(mv.group(1)) if mv else -1
    mn = re.search(r'data-navtop="(-?[\d.]+)"', r.stdout); LAST_NAVTOP = float(mn.group(1)) if mn else -1
    # 2 Jan 2027: --diag prints a probe's DIAG:: line from the same DOM the picture came from. Reading a
    # value off the pixels is not evidence (main, on a clock that looked an hour off); the probe's own
    # report from the captured page is.
    global LAST_DOM
    LAST_DOM = r.stdout
    return (int(m.group(1)), int(m.group(2))) if m else (0, 0)


def main():
    a = sys.argv[1:]
    if not a:
        sys.exit(__doc__)
    out = a[0]
    probe = ""
    if "--probe" in a:
        probe = open(a[a.index("--probe") + 1], encoding="utf-8").read()
    settle = int(a[a.index("--settle") + 1]) if "--settle" in a else 1800
    seed = "--seed" in a
    global W, H
    global SCALE
    if "--scale" in a:
        SCALE = float(a[a.index("--scale") + 1])
    # 2 Jan 2027: a 1280 TV shows the 1920 canvas scaled (the app's viewport meta), and a 1280 WINDOW in headless
    # Chrome lays out at 1285 CSS px instead - it crops the canvas rather than scaling it (measured: innerWidth 1285,
    # dpr 0.667 with --force-device-scale-factor). So the honest 1280 picture is the 1920 frame scaled down, which is
    # what the TV's own scaler does; --downscale writes that, and the file is a 1280x720 picture of the same frame.
    downscale = None
    if "--downscale" in a:
        _dw, _dh = a[a.index("--downscale") + 1].lower().split("x")
        downscale = (int(_dw), int(_dh))
    if "--size" in a:
        w, h = a[a.index("--size") + 1].lower().split("x")
        W, H = int(w), int(h)
    probe_js = PROBE.replace("SETTLE", str(settle)) % probe
    prefs = {}
    if "--font" in a:
        prefs["fontScale"] = a[a.index("--font") + 1]
    if "--lang" in a:
        prefs["language"] = a[a.index("--lang") + 1]
    if "--city" in a:
        prefs["prayerCity"] = a[a.index("--city") + 1]
    # 2 Jan 2027: this wrote apl.firstrun.city = "" whenever --lang was passed without --city, and an empty string is
    # falsy to the first-run check - so every shot taken with --lang but no --city drew the country grid on top of the
    # screen asked for (the seed above was correct; this line undid it). The key is written only when there is a city.
    prefs_js = ("<script>try{localStorage.setItem(\"apl.prefs\",JSON.stringify(" + repr(prefs).replace("'", '"') + "));"
                + ("localStorage.setItem(\"apl.firstrun.city\",\"" + prefs["prayerCity"] + "\");" if prefs.get("prayerCity") else "")
                + "}catch(e){}</script>") if prefs else ""
    tmp, site = build_site(probe_js, seed, prefs_js)
    httpd, url = serve(site)
    if "--hash" in a:
        url += a[a.index("--hash") + 1]
    try:
        w, h = chrome(url, H, None, settle + 6000)
        if (w, h) == (0, 0):
            sys.exit("shot: the page never reported its viewport")
        offset = H - h
        win_h = H + offset
        print("shot: viewport at window %d is %dx%d -> capturing at window %d" % (H, w, h, win_h))
        w2, h2 = chrome(url, win_h, out, settle + 8000)
        # 2 Jan 2027 (main): the soundness line. vh must equal the viewport the picture was taken at, or every
        # vh-positioned element in that picture sits (win_h - h) * fraction lower than the DOM says.
        _sound = abs(LAST_VH - h2) <= 2
        print("shot: viewport %dx%d, vh %s, bar top %s -> %s" % (w2, h2, LAST_VH, LAST_NAVTOP,
              "SOUND" if _sound else "UNSOUND (vh != viewport: vh-positioned elements are painted lower than the DOM says)"))
        if not _sound and out and os.path.exists(out):
            os.rename(out, out + ".unsound.png")
        if abs(w2 - W) > 8 or abs(h2 - H) > 8:   # a scaled capture rounds by a pixel or two
            if os.path.exists(out):
                os.remove(out)
            sys.exit("shot: viewport %dx%d, not %dx%d - no screenshot kept" % (w2, h2, W, H))
        # 2 Jan 2027 (main, on the adhkar picture): the capture is the WINDOW, which is 143 px taller than the
        # 1920x1080 viewport - so every picture carried a black band under the page and the app looked like it
        # painted black below the bottom bar. The viewport is what a TV shows, so the file is cropped to it.
        try:
            from PIL import Image
            im = Image.open(out)
            if im.size[1] > H:
                im.crop((0, 0, im.size[0], H)).save(out)
        except Exception as eCrop:
            print("shot: could not crop to the viewport (" + str(eCrop) + ")")
        if downscale:
            try:
                from PIL import Image
                im = Image.open(out).convert("RGB").resize(downscale, Image.LANCZOS)
                im.save(out)
                print("shot: scaled to %dx%d (the 1920 frame as a 1280 screen shows it)" % downscale)
            except Exception as eD:
                print("shot: could not downscale (" + str(eD) + ")")
        print("shot: kept %s at %dx%d viewport" % (out, w2, h2))
        if "--diag" in a:
            dm = re.search(r'DIAG::(.*?)</div>', LAST_DOM or "", re.S)
            print("shot diag: " + (dm.group(1) if dm else "(the probe printed no DIAG)"))
    finally:
        httpd.shutdown()
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
