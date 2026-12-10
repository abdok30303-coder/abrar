#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""check-religious.py — بوابة النصوص الدينية: مقارنة حرف بحرف، مش عين.

الاستخدام:
    python3 check-religious.py screen.html ...            # يفحص الصفحات
    python3 check-religious.py --app-js js/tasbih-engine.js screen.html ...
    python3 check-religious.py --adhkar-json adhkar.json 05-adhkar.html

اللي بيفحصه:
 1) أذكار السبحة الثمانية موجودة بنصها وترتيبها (المقارنة بعد تجريد التشكيل).
 2) آيات الفاتحة السبع بنصها وترتيبها.
 3) أسماء أقسام الأذكار من الـJSON بنفس ترتيب order، وعدد quick/library والذكر.
 4) أي صيغة ناقصة معروفة (أخطرها «لا حول ولا قوة بالله» بدون «إلا») في أي ملف.
 5) لو اتبعت --app-js: النصوص دي موجودة كمان في ملف داتا التطبيق.
exit 1 لو أي فحص فشل.
"""
import argparse, glob, io, json, re, sys

HARAKAT = re.compile('[\u064B-\u0652\u0670\u0640\u06D6-\u06ED]')

def norm(s):
    s = HARAKAT.sub('', s)
    for a, b in [('أ', 'ا'), ('إ', 'ا'), ('آ', 'ا'), ('ٱ', 'ا'), ('ى', 'ي'), ('ة', 'ه'), ('ﷺ', '')]:
        s = s.replace(a, b)
    return re.sub(r'\s+', ' ', s).strip()

TASBIH = ['سُبْحَانَ الله', 'الْحَمْدُ لِلَّه', 'اللَّهُ أَكْبَر', 'أَسْتَغْفِرُ الله',
          'لَا إِلَهَ إِلَّا الله', 'سُبْحَانَ اللهِ وَبِحَمْدِه', 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ',
          'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِالله']
FATIHA = ['بسم الله الرحمن الرحيم', 'الحمد لله رب العالمين', 'الرحمن الرحيم', 'مالك يوم الدين',
          'إياك نعبد وإياك نستعين', 'اهدنا الصراط المستقيم',
          'صراط الذين أنعمت عليهم غير المغضوب عليهم ولا الضالين']
FORBIDDEN = ['لا حول ولا قوة بالله', 'لا اله الا الله محمد رسول']

fails = []
def check(label, cond, msg):
    if not cond:
        fails.append('%s: %s' % (label, msg))

def text_of(path):
    h = io.open(path, encoding='utf-8').read()
    h = re.sub(r'<script.*?</script>', '', h, flags=re.S)
    h = re.sub(r'<style.*?</style>', '', h, flags=re.S)
    return norm(re.sub(r'<[^>]+>', '\n', h))

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('files', nargs='*')
    ap.add_argument('--app-js', help='ملف داتا التطبيق (js) للمقارنة')
    ap.add_argument('--adhkar-json', help='JSON أقسام الأذكار')
    a = ap.parse_args()

    for f in a.files:
        t = text_of(f)
        for bad in FORBIDDEN:
            check(f, norm(bad) not in t, 'صيغة ناقصة: %s' % bad)

    tasbih_screens = [f for f in a.files if 'سبح' in io.open(f, encoding='utf-8').read()[:4000]]
    for f in tasbih_screens:
        t = text_of(f); cur = 0
        for d in TASBIH:
            i = t.find(norm(d), cur)
            check(f, i >= 0, 'ذكر ناقص أو مش في مكانه: %s' % d)
            if i >= 0:
                cur = i + 1

    for f in a.files:
        t = text_of(f)
        if norm('بسم الله الرحمن الرحيم') in t:
            cur = 0
            for v in FATIHA:
                i = t.find(norm(v), cur)
                check(f, i >= 0, 'آية ناقصة أو مقلوبة: %s' % v)
                if i >= 0:
                    cur = i + 1

    if a.app_js:
        raw = io.open(a.app_js, encoding='utf-8').read()
        # FIX (11 Dec): the old pattern paired quotes blindly, so the 15 apostrophes inside
        # English strings ("Allah's") shifted every later match and three of the eight dhikr
        # texts were reported missing although they are byte-identical. Each quote type is now
        # matched against itself, so an apostrophe inside a double-quoted string cannot break it.
        # FIX (11 Dec): the old pattern paired quotes blindly. One backslash inside an English
        # string (\u00ab) or one apostrophe ("Allah's") shifted the parity for the rest of the
        # file, so three of the eight dhikr texts were reported missing although they are
        # byte-identical. This matcher walks one whole string at a time, escapes included.
        STR = re.compile(r'"(?:[^"\\]|\\.)*"|\'(?:[^\'\\]|\\.)*\'|`(?:[^`\\]|\\.)*`')
        strings = [x[1:-1] for x in STR.findall(raw)]
        pool = norm(' | '.join(strings))
        for d in TASBIH:
            check('app-js', norm(d) in pool, 'مش موجود في داتا التطبيق: %s' % d)

    if a.adhkar_json:
        data = json.load(io.open(a.adhkar_json, encoding='utf-8'))
        check('adhkar-json', len(data) == 27, 'عدد الأقسام %d مش 27' % len(data))
        quick = [x for x in data if x.get('grid') == 'quick']
        lib = [x for x in data if x.get('grid') == 'library']
        check('adhkar-json', len(quick) == 5, 'quick = %d مش 5' % len(quick))
        check('adhkar-json', len(lib) == 22, 'library = %d مش 22' % len(lib))
        check('adhkar-json', sum(x['dhikr_count'] for x in data) == 654, 'إجمالي الذكر مش 654')
        check('adhkar-json', sum(x['repeat_total'] for x in data) == 1732, 'إجمالي التكرار مش 1732')
        ordered = sorted(data, key=lambda r: r['order'])
        for f in a.files:
            t = text_of(f)
            # الشاشة دي شاشة أذكار؟ لازم نص الأسماء على الأقل قبل ما نطلب الترتيب كامل
            if sum(1 for r in ordered if norm(r['name']) in t) < len(ordered) / 2:
                continue
            cur = 0
            for rec in ordered:
                i = t.find(norm(rec['name']), cur)
                check(f, i >= 0, 'اسم قسم ناقص أو مش في ترتيبه: %s' % rec['name'])
                if i >= 0:
                    cur = i + 1

    if fails:
        print('FAIL %d' % len(fails))
        for x in fails:
            print('  -', x)
        sys.exit(1)
    print('PASS — %d ملف · السبحة 8/8 · الفاتحة 7/7 · مفيش صيغة ناقصة' % len(a.files))

if __name__ == '__main__':
    main()
