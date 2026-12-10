#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""audit-fonts.py — يقيس font-size لكل نص من computed style في صفحات HTML.

الاستخدام:
    python3 audit-fonts.py screen1.html screen2.html ... [--min 28] [--window 1920,1080] [--json]

بيشتغل بـ Chrome headless (لازم google-chrome أو chromium في PATH).
بيطبع جدول: عدد العناصر النصية، أصغر حجم، توزيع الأحجام، وكل نص تحت الحد.
exit 1 لو فيه أي نص تحت --min (افتراضي 28) — يصلح بوابة في CI.
"""
import argparse, collections, json, os, re, subprocess, sys, tempfile

JS = r"""
<script>
window.addEventListener('load',function(){
 var out=[];
 function walk(n){for(var c=n.firstChild;c;c=c.nextSibling){
   if(c.nodeType===3){var t=(c.textContent||'').replace(/\s+/g,' ').trim();
     if(t){var e=c.parentElement,cs=getComputedStyle(e);
       out.push([parseFloat(cs.fontSize),t.slice(0,40),
                 e.tagName.toLowerCase()+'.'+(e.className||'').toString().split(' ')[0]]);}}
   else if(c.nodeType===1){if(!/^(SCRIPT|STYLE)$/.test(c.tagName)) walk(c);}}}
 walk(document.body); document.title='FONTS'+JSON.stringify(out);});
</script>"""

CHROME = os.environ.get('CHROME', 'google-chrome')

def measure(path, window):
    src = open(path, encoding='utf-8').read()
    # الملف المؤقت لازم يكون في نفس مجلد الأصل عشان الـCSS النسبي يتحمّل
    d = os.path.dirname(os.path.abspath(path))
    fd, tmpname = tempfile.mkstemp(suffix='.html', dir=d)
    with os.fdopen(fd, 'w', encoding='utf-8') as fh:
        fh.write(src.replace('</body>', JS + '</body>'))
    try:
        dom = subprocess.run([CHROME, '--headless=new', '--disable-gpu', '--hide-scrollbars',
                              '--window-size=' + window, '--virtual-time-budget=4000',
                              '--user-data-dir=' + tempfile.mkdtemp(), '--dump-dom', 'file://' + tmpname],
                             capture_output=True, text=True).stdout
    finally:
        os.unlink(tmpname)
    m = re.search(r'<title>FONTS(.*?)</title>', dom, re.S)
    if not m:
        raise SystemExit('measure failed: ' + path)
    raw = m.group(1).replace('&quot;', '"').replace('&amp;', '&').replace('&lt;', '<').replace('&gt;', '>')
    return json.loads(raw)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('files', nargs='+')
    ap.add_argument('--min', type=float, default=28)
    ap.add_argument('--window', default='1920,1080')
    ap.add_argument('--json', action='store_true')
    a = ap.parse_args()
    report, bad_total = [], 0
    for f in a.files:
        rows = measure(f, a.window)
        sizes = collections.Counter(int(r[0]) for r in rows)
        small = [r for r in rows if r[0] < a.min]
        bad_total += len(small)
        report.append({'file': f, 'count': len(rows),
                       'min': min((int(r[0]) for r in rows), default=0),
                       'sizes': dict(sorted(sizes.items(), reverse=True)),
                       'under_min': [{'size': r[0], 'text': r[1], 'el': r[2]} for r in small]})
    if a.json:
        print(json.dumps(report, ensure_ascii=False, indent=1))
    else:
        for r in report:
            dist = ' · '.join('%d×%d' % (v, k) for k, v in r['sizes'].items())
            print('%-28s نص %3d · أصغر %3d · %s · تحت %g: %d'
                  % (r['file'], r['count'], r['min'], dist, a.min, len(r['under_min'])))
            for s in r['under_min'][:40]:
                print('    %.0f  %s   <%s>' % (s['size'], s['text'], s['el']))
        print('TOTAL under %g: %d' % (a.min, bad_total))
    sys.exit(1 if bad_total else 0)

if __name__ == '__main__':
    main()
