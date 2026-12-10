#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""audit-gold.py — يعدّ العناصر الذهبية في شاشة بقراءة البكسل (مش قايمة ألوان).

السبب: الأزرار الذهبية في المشروع بتتولد من gradient (مثال #E8C95A → #C9A227)
مش من لون واحد، فأي فحص بيدوّر على #D4AF37 بس مش هيشوفها.

الاستخدام:
    python3 audit-gold.py shot1.png shot2.png ...
    python3 audit-gold.py --render page1.html page2.html      # ياخد اللقطة بنفسه 1920×1080

الخيارات:
    --exclude-nav   يستثني كبسولة التنقل النشطة (y≈936، 180×68) لأنها chrome مش محتوى
القاعدة: عنصر محتوى ذهبي واحد بالكتير في الشاشة (رقم hero أو زر أساسي واحد).
"""
import argparse, os, subprocess, tempfile

def gold(px):
    r, g, b = px[:3]
    return r > 150 and g > 105 and b < 140 and (r - b) > 55 and (g - b) > 40

def blobs_of(png, scale=4):
    from PIL import Image
    im = Image.open(png).convert('RGB')
    im = im.resize((im.width // scale, im.height // scale))
    W, H = im.size; px = im.load(); seen = [[False] * W for _ in range(H)]; out = []
    for y in range(H):
        for x in range(W):
            if seen[y][x] or not gold(px[x, y]):
                continue
            st = [(x, y)]; seen[y][x] = True; pts = []
            while st:
                cx, cy = st.pop(); pts.append((cx, cy))
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = cx + dx, cy + dy
                    if 0 <= nx < W and 0 <= ny < H and not seen[ny][nx] and gold(px[nx, ny]):
                        seen[ny][nx] = True; st.append((nx, ny))
            if len(pts) >= 12:
                xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
                out.append((len(pts), min(xs) * scale, min(ys) * scale,
                            (max(xs) - min(xs)) * scale, (max(ys) - min(ys)) * scale))
    out.sort(reverse=True)
    return out

def classify(b):
    # القاعدة (§16.69): الذهبي المصمت = مكان المؤشر. المقياس والحالة مخالفة.
    _, x, y, w, h = b
    if h <= 28 and w >= 120:
        return 'مقياس'          # شريط تقدم/صوت أو شريحة منه
    if 80 <= w <= 115 and 40 <= h <= 60:
        return 'حالة'           # مفتاح تشغيل/إيقاف
    return 'مؤشر'               # زر عليه التركيز، صف مختار، أو رقم hero

def shoot(html, window='1920,1080'):
    d = os.path.dirname(os.path.abspath(html))
    png = os.path.join(tempfile.mkdtemp(), 'shot.png')
    subprocess.run([os.environ.get('CHROME', 'google-chrome'), '--headless=new', '--disable-gpu',
                    '--hide-scrollbars', '--force-device-scale-factor=1', '--window-size=' + window,
                    '--virtual-time-budget=4000', '--user-data-dir=' + tempfile.mkdtemp(),
                    '--screenshot=' + png, 'file://' + os.path.abspath(html)],
                   capture_output=True)
    return png

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('files', nargs='+')
    ap.add_argument('--render', action='store_true', help='المدخلات HTML مش صور')
    ap.add_argument('--window', default='1920,1080')
    ap.add_argument('--exclude-nav', action='store_true')
    a = ap.parse_args()
    worst = 0
    for f in a.files:
        png = shoot(f, a.window) if a.render else f
        solid = [b for b in blobs_of(png) if b[3] >= 40 and b[4] >= 20 and b[0] >= 120]
        if a.exclude_nav:
            solid = [b for b in solid if not (b[2] > 880 and abs(b[3] - 180) < 40 and abs(b[4] - 68) < 20)]
        kinds = [(classify(b), b) for b in solid]
        # تجميع أجزاء الرقم الواحد: نفس السطر ونفس الارتفاع = مؤشر واحد (01/32/00)
        def group_key(b):
            return (b[2] // 25, b[4] // 15)
        seen_groups = {}
        for k, b in kinds:
            if k == 'مؤشر':
                seen_groups.setdefault(group_key(b), []).append(b)
        merged = len(seen_groups)
        bad = [k for k in kinds if k[0] != 'مؤشر']
        markers = [k for k in kinds if k[0] == 'مؤشر']
        worst = max(worst, merged)
        print('%-30s ذهبي: %d  مؤشر:%d (بلوكات %d)  مقياس/حالة:%d  %s'
              % (os.path.basename(f), len(kinds), merged, len(markers), len(bad),
                 'VIOLATION' if bad or merged > 1 else 'ok'))
        for k, b in kinds[:8]:
            print('    %-6s area=%d x=%d y=%d w=%d h=%d' % (k, b[0], b[1], b[2], b[3], b[4]))
    print('MAX per screen: %d  (القاعدة: 1 مؤشر · المقياس والحالة مخالفة دايمًا)' % worst)

if __name__ == '__main__':
    main()
