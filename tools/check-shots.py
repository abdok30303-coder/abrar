#!/usr/bin/env python3
"""كل لقطة تخرج من سكربت اللقطات لازم تكون 1920x1080 CSS بكسل بالظبط.
Reads the PNG header only (no image library needed) and exits non-zero on any other size.
Usage: python3 tools/check-shots.py <file-or-dir> ...
"""
import struct, sys, pathlib

WANT = (1920, 1080)

def size_of(path):
    d = pathlib.Path(path).read_bytes()[:33]
    if d[:8] != b'\x89PNG\r\n\x1a\n':
        return None
    return struct.unpack('>II', d[16:24])

def main(args):
    files = []
    for a in args:
        p = pathlib.Path(a)
        files += sorted(p.glob('*.png')) if p.is_dir() else [p]
    bad = 0
    for f in files:
        s = size_of(f)
        if s != WANT:
            print('BAD  %s %s' % (f, s))
            bad += 1
    print('%d file(s) checked, %d wrong size (want %dx%d)' % (len(files), bad, *WANT))
    return 1 if bad else 0

if __name__ == '__main__':
    sys.exit(main(sys.argv[1:] or ['/downloads/shots']))
