#!/usr/bin/env python3
"""Capture what the app shows at a list of millisecond marks after DOMContentLoaded.

Boot-order bugs are invisible in a single screenshot: by the time the app is ready everything looks
right, but for the first few hundred ms something else may be on screen. This takes one capture per
mark, with the viewport verified at 1920x1080 (see tools/shot.py for why), and records which layers
were on screen at that mark.

Usage: python3 tools/boot-frames.py OUTDIR 0 100 300 600 1000
"""
import os, re, shutil, socket, subprocess, sys, tempfile, threading, http.server, functools

CHROME = shutil.which("google-chrome") or shutil.which("chromium") or "google-chrome"
W, H = 1920, 1080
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
  var T = %d;
  function sig(){
    var parts = [];
    var sels = ['#home', '#rows', '#row0', '.dock', '#boot', '.boot', '.ab-screen', '.aplpage', '.ah-nav', '.hc__t', '.status'];
    sels.forEach(function(s){
      var n = document.querySelectorAll(s), vis = 0;
      for (var i=0;i<n.length;i++){
        var e = n[i];
        var cs = getComputedStyle(e), r = e.getBoundingClientRect();
        if (cs.display==='none' || cs.visibility==='hidden' || parseFloat(cs.opacity||'1') < 0.05) continue;
        if (r.width < 4 || r.height < 4) continue;
        vis++;
      }
      if (n.length) parts.push(s + '=' + vis + '/' + n.length);
    });
    document.documentElement.setAttribute('data-shot', window.innerWidth+'x'+window.innerHeight+'|t='+T+'|'+parts.join(' '));
  }
  document.addEventListener('DOMContentLoaded', function(){ setTimeout(sig, T); });
})();
"""


def site_for(t):
    tmp = tempfile.mkdtemp(prefix="boot-")
    site = os.path.join(tmp, "site")
    shutil.copytree(os.path.join(ROOT, "app"), site)
    idx = os.path.join(site, "index.html")
    s = open(idx, encoding="utf-8").read()
    s = s.replace('<script src="js/build.js">',
                  '<script>try{localStorage.setItem("apl.newsSeen","' + build_version() + '");localStorage.setItem("apl.newsSeenEver","1");}catch(e){}</script><script src="js/build.js">', 1)
    s = s.replace("</body>", '<script src="boot-probe.js"></script></body>', 1)
    open(idx, "w", encoding="utf-8").write(s)
    open(os.path.join(site, "boot-probe.js"), "w", encoding="utf-8").write(PROBE % t)
    return tmp, site


def run(site, win_h, budget, png):
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=site)
    sock = socket.socket(); sock.bind(("127.0.0.1", 0)); port = sock.getsockname()[1]; sock.close()
    httpd = http.server.HTTPServer(("127.0.0.1", port), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    prof = tempfile.mkdtemp(prefix="bp-")
    args = [CHROME, "--headless=new", "--no-sandbox", "--disable-gpu", "--user-data-dir=" + prof,
            "--window-size=%d,%d" % (W, win_h), "--force-device-scale-factor=1",
            "--virtual-time-budget=%d" % budget]
    if png:
        args.append("--screenshot=" + png)
    args += ["--dump-dom", "http://127.0.0.1:%d/index.html" % port]
    r = subprocess.run(args, capture_output=True, text=True, timeout=150)
    httpd.shutdown(); shutil.rmtree(prof, ignore_errors=True)
    m = re.search(r'data-shot="([^"]*)"', r.stdout)
    return m.group(1) if m else "NO-PROBE"


def main():
    outdir = sys.argv[1]
    marks = [int(x) for x in sys.argv[2:]] or [0, 100, 300, 600, 1000]
    os.makedirs(outdir, exist_ok=True)
    tmp, site = site_for(0)
    probe = run(site, H, 3000, None)
    m = re.match(r'(\d+)x(\d+)', probe)
    if not m:
        sys.exit("boot-frames: the page never reported its viewport (%s)" % probe)
    offset = H - int(m.group(2))
    win_h = H + offset
    shutil.rmtree(tmp, ignore_errors=True)
    print("boot-frames: chrome offset %dpx, capturing at window %d" % (offset, win_h))
    for t in marks:
        tmp, site = site_for(t)
        png = os.path.join(outdir, "boot-%04dms.png" % t)
        rep = run(site, win_h, t + 40, png)
        shutil.rmtree(tmp, ignore_errors=True)
        size = ""
        if rep.startswith("1920x1080"):
            size = "ok"
        else:
            size = "VIEWPORT-BAD"
            if os.path.exists(png):
                os.remove(png)
        print("t=%-5d %s %s" % (t, size, rep))


if __name__ == "__main__":
    main()
