#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""audit-contrast.py — تباين النص على الخلفية الحقيقية (بالبكسل، مش نظريًا).

الخلفيات هنا زجاج وشبه شفاف، فحساب التباين من `background-color` بيدّي رقم غلط.
السكربت بياخد لقطة حقيقية، يقصّ مستطيل كل عنصر نصي، يفصل بكسلات النص عن بكسلات
الخلفية (الخلفية = اللون الأغلب، النص = اللون الأبعد عنها بوزن كافٍ)، ويحسب نسبة
التباين بمعيار WCAG.

الاستخدام:
    python3 audit-contrast.py screen1.html screen2.html ... [--window 1920,1080] [--json]

الحدود: نص عادي ≥ 4.5:1 · نص كبير (≥36px) ≥ 3:1.
exit 1 لو فيه عنصر تحت الحد.
"""
import argparse, json, math, os, re, subprocess, sys, tempfile
from collections import Counter

JS = r"""
<script>
window.addEventListener('load',function(){
 var out=[];
 function walk(n){for(var c=n.firstChild;c;c=c.nextSibling){
   if(c.nodeType===3){var t=(c.textContent||'').replace(/\s+/g,' ').trim();if(!t)continue;
     var e=c.parentElement,r=e.getBoundingClientRect(),cs=getComputedStyle(e);
     if(r.width<6||r.height<6)continue;
     out.push([t.slice(0,28),Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height),
               parseFloat(cs.fontSize),cs.color]);}
   else if(c.nodeType===1){if(!/^(SCRIPT|STYLE)$/.test(c.tagName)) walk(c);}}}
 walk(document.body); document.title='CT'+JSON.stringify(out);});
</script>"""

def _run(html, window, extra, suffix, js=None):
    src = open(html, encoding='utf-8').read()
    d = os.path.dirname(os.path.abspath(html))
    fd, tmp = tempfile.mkstemp(suffix='.html', dir=d)
    with os.fdopen(fd, 'w', encoding='utf-8') as fh:
        fh.write(src.replace('</body>', js + '</body>') if js else src)
    cmd = [os.environ.get('CHROME', 'google-chrome'), '--headless=new', '--disable-gpu',
           '--hide-scrollbars', '--force-device-scale-factor=1', '--window-size=' + window,
           '--virtual-time-budget=4000', '--user-data-dir=' + tempfile.mkdtemp()] + extra + ['file://' + tmp]
    out = subprocess.run(cmd, capture_output=True, text=True).stdout
    os.unlink(tmp)
    return out

def rects(html, window):
    dom = _run(html, window, ['--dump-dom'], '.html', JS)
    m = re.search(r'<title>CT(.*?)</title>', dom, re.S)
    if not m:
        raise SystemExit('rects failed: ' + html)
    raw = m.group(1).replace('&quot;', '"').replace('&amp;', '&').replace('&lt;', '<').replace('&gt;', '>')
    return json.loads(raw)

def shot(html, window):
    png = os.path.join(tempfile.mkdtemp(), 's.png')
    _run(html, window, ['--screenshot=' + png], '.html')
    return png

def lum(c):
    def f(v):
        v /= 255.0
        return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    r, g, b = c[:3]
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)

def contrast(a, b):
    la, lb = lum(a), lum(b)
    hi, lo = max(la, lb), min(la, lb)
    return (hi + 0.05) / (lo + 0.05)

def analyse(img, box):
    """يفصل النص عن الخلفية داخل مستطيل العنصر.
    الخلفية = اللون الأغلب. النص = متوسط أغمق 5% أو أفتح 5% من البكسلات، أيهما أبعد
    عن الخلفية في الإضاءة. الطريقة دي بتشتغل مع الخلفيات المتدرّجة كمان، لأن التدرّج
    بيتوزّع على ألوان كتير فمفيش لون واحد بيغلب بنسبة كبيرة."""
    x, y, w, h = box
    W, H = img.size
    x = max(0, min(x + 1, W - 2)); y = max(0, min(y + 1, H - 2))
    w = max(1, min(w - 2, W - x)); h = max(1, min(h - 2, H - y))
    px = list(img.crop((x, y, x + w, y + h)).getdata())
    if len(px) < 9:
        return None
    hist = Counter(px)
    bg = hist.most_common(1)[0][0]
    # نقصّ على صندوق الحبر الفعلي: البكسلات اللي بتفرق عن الخلفية، عشان شرطة رفيعة
    # في صندوق عريض متتقاسش غلط (خلفية الصندوق مش هي خلفية النص)
    lb0 = lum(bg)
    ink = [(i % w, i // w) for i, c in enumerate(px) if abs(lum(c) - lb0) > 0.03]
    if len(ink) < 12:
        return ('UNMEASURED', bg, bg)
    x0 = min(p[0] for p in ink); x1 = max(p[0] for p in ink)
    y0 = min(p[1] for p in ink); y1 = max(p[1] for p in ink)
    px = list(img.crop((x + x0, y + y0, x + x1 + 1, y + y1 + 1)).getdata())
    hist = Counter(px)
    bg = hist.most_common(1)[0][0]
    ranked = sorted(px, key=lum)
    k = max(2, len(ranked) // 50)          # 2% الأطراف: قلب الحرف، مش حوافه المضلّلة
    def median(cols):
        n = len(cols)
        return tuple(sorted(c[i] for c in cols)[n // 2] for i in range(3))
    dark, bright = median(ranked[:k]), median(ranked[-k:])
    lb = lum(bg)
    text = dark if abs(lum(dark) - lb) > abs(lum(bright) - lb) else bright
    if text == bg:
        return None
    # حماية من الإنذار الكاذب: لو بكسلات النص أقل من 1% من المستطيل (شرطة أو نقطة
    # واحدة في صندوق كبير) القياس مش موثوق — بنعلّمه بدل ما نطلع رقم غلط.
    share = hist.get(text, 0) / float(len(px))
    if share < 0.01:
        return ('UNMEASURED', bg, text)
    return contrast(text, bg), bg, text

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('files', nargs='+')
    ap.add_argument('--window', default='1920,1080')
    ap.add_argument('--json', action='store_true')
    a = ap.parse_args()
    from PIL import Image
    rows = []
    for f in a.files:
        png = shot(f, a.window)
        img = Image.open(png).convert('RGB')
        items = []; unmeasured = []
        for t, x, y, w, h, fs, col in rects(f, a.window):
            r = analyse(img, (x, y, w, h))
            if not r:
                continue
            ratio, bg, fg = r
            if ratio == 'UNMEASURED':
                unmeasured.append(t); continue
            need = 3.0 if fs >= 36 else 4.5
            items.append({'text': t, 'size': fs, 'ratio': round(ratio, 2), 'need': need,
                          'pass': ratio >= need, 'bg': bg, 'fg': fg})
        items.sort(key=lambda i: i['ratio'])
        bad = [i for i in items if not i['pass']]
        rows.append({'file': f, 'measured': len(items), 'fail': len(bad),
                     'unmeasured': unmeasured, 'items': items})
        if not a.json:
            mn = items[0] if items else None
            print('%-24s قيس %3d · تحت الحد %2d · أقل تباين %s  %s'
                  % (os.path.basename(f), len(items), len(bad),
                     ('%.2f:1' % mn['ratio']) if mn else '-', ('«%s»' % mn['text']) if mn else ''))
            for i in bad[:10]:
                print('    %.2f:1  (مطلوب %.1f)  %2dpx  %s' % (i['ratio'], i['need'], i['size'], i['text']))
            for t in unmeasured[:5]:
                print('    غير قابل للقياس (جليف رفيع)  %s' % t)
    if a.json:
        print(json.dumps(rows, ensure_ascii=False, indent=1))
    total_bad = sum(r['fail'] for r in rows)
    print('TOTAL under threshold: %d' % total_bad)
    sys.exit(1 if total_bad else 0)

if __name__ == '__main__':
    main()
