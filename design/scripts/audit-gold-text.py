#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""audit-gold-text.py — الفحص التاني للذهبي: كل نص لونه ذهبي، من computed style.

الفحص الأول (audit-gold.py) بيقرا البكسل وبيمسك البلوكات المصمتة بس — أي ذهبي رفيع
(نص، أيقونة، حدّ) بيعدّي من غيره. السكربت ده بيكمّل الناقص: بيمشي على كل عقدة نص
ويقرا `color`، وكمان بيمسك النص المتدرّج (background-clip:text + gradient ذهبي).

الاستخدام:
    python3 audit-gold-text.py screen1.html screen2.html ... [--window 1920,1080] [--json]

القاعدة: رقم hero واحد بالكتير ممكن يكون ذهبي. أي نص ذهبي تاني = مخالفة.
exit 1 لو فيه أكتر من عنصر ذهبي واحد (بعد تجميع أجزاء الرقم الواحد).
"""
import argparse, json, os, re, subprocess, sys, tempfile

JS = r"""
<script>
window.addEventListener('load',function(){
 function rgb(s){var m=/rgba?\(([^)]+)\)/.exec(s||'');if(!m)return null;
   var p=m.group?m.group(1).split(','):m[1].split(',');return [parseFloat(p[0]),parseFloat(p[1]),parseFloat(p[2]),p.length>3?parseFloat(p[3]):1];}
 function isGold(c){if(!c||c[3]<0.5)return false;var r=c[0],g=c[1],b=c[2];
   return r>150&&g>105&&b<150&&(r-b)>50&&(g-b)>35;}
 function gradGold(bi){if(!bi||bi==='none')return false;
   var m=bi.match(/rgba?\([^)]+\)/g)||[];
   for(var i=0;i<m.length;i++){var c=rgb(m[i]);if(c&&isGold(c))return true;}return false;}
 var out=[];
 function walk(n){for(var c=n.firstChild;c;c=c.nextSibling){
   if(c.nodeType===3){var t=(c.textContent||'').replace(/\s+/g,' ').trim();if(!t)continue;
     var e=c.parentElement,cs=getComputedStyle(e);
     var col=rgb(cs.color), clip=(cs.webkitBackgroundClip||cs.backgroundClip||'');
     var gold=false, how='';
     if(isGold(col)){gold=true;how='color';}
     else if(clip.indexOf('text')>=0 && gradGold(cs.backgroundImage)){gold=true;how='gradient-text';}
     if(gold) out.push([t.slice(0,30),cs.color,how,e.tagName.toLowerCase()+'.'+(e.className||'').toString().split(' ')[0],
                        Math.round(e.getBoundingClientRect().top)]);}
   else if(c.nodeType===1){if(!/^(SCRIPT|STYLE)$/.test(c.tagName)) walk(c);}}}
 walk(document.body); document.title='GT'+JSON.stringify(out);});
</script>"""

def measure(path, window):
    src = open(path, encoding='utf-8').read()
    d = os.path.dirname(os.path.abspath(path))
    fd, tmp = tempfile.mkstemp(suffix='.html', dir=d)
    with os.fdopen(fd, 'w', encoding='utf-8') as fh:
        fh.write(src.replace('</body>', JS + '</body>'))
    try:
        dom = subprocess.run([os.environ.get('CHROME', 'google-chrome'), '--headless=new', '--disable-gpu',
                              '--hide-scrollbars', '--window-size=' + window, '--virtual-time-budget=4000',
                              '--user-data-dir=' + tempfile.mkdtemp(), '--dump-dom', 'file://' + tmp],
                             capture_output=True, text=True).stdout
    finally:
        os.unlink(tmp)
    m = re.search(r'<title>GT(.*?)</title>', dom, re.S)
    if not m:
        raise SystemExit('measure failed: ' + path)
    raw = m.group(1).replace('&quot;', '"').replace('&amp;', '&').replace('&lt;', '<').replace('&gt;', '>')
    return json.loads(raw)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('files', nargs='+')
    ap.add_argument('--window', default='1920,1080')
    ap.add_argument('--json', action='store_true')
    a = ap.parse_args()
    worst = 0; report = []
    for f in a.files:
        hits = measure(f, a.window)
        # تجميع أجزاء الرقم الواحد: نفس الـtop ونفس الحجم = عنصر واحد
        groups = {}
        for h in hits:
            groups.setdefault((h[3], h[4] // 20), []).append(h)
        n = len(groups)
        worst = max(worst, n)
        report.append({'file': f, 'elements': n, 'hits': hits})
        if not a.json:
            print('%-30s عناصر نص ذهبية: %d' % (os.path.basename(f), n))
            for h in hits[:12]:
                print('    %-28s %-22s %-14s <%s>' % (h[0], h[1], h[2], h[3]))
    if a.json:
        print(json.dumps(report, ensure_ascii=False, indent=1))
    print('MAX gold-text per screen: %d  (القاعدة: 1 — رقم hero واحد)' % worst)
    sys.exit(1 if worst > 1 else 0)

if __name__ == '__main__':
    main()
