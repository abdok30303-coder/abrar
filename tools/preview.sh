#!/bin/sh
# Web preview of Abrar in a plain browser (no TV, no Tizen SDK).
#   sh tools/preview.sh          → http://127.0.0.1:8899/
#   PORT=9000 sh tools/preview.sh
# Copies app/ to .preview/, adds the browser stand-in for the Tizen APIs, and serves it.
set -e
ROOT=$(cd "$(dirname "$0")/.." && pwd)
rm -rf "$ROOT/.preview"
mkdir -p "$ROOT/.preview"
cp -r "$ROOT/app/." "$ROOT/.preview/"
cp "$ROOT/tools/preview/stub.js" "$ROOT/.preview/stub.js"
python3 - "$ROOT/.preview/index.html" <<'PY'
import io, sys
p = sys.argv[1]
s = io.open(p, encoding="utf-8").read()
tag = '<script src="js/build.js"></script>'
if "stub.js" not in s:
    s = s.replace(tag, '<script src="stub.js"></script>\n    ' + tag, 1)
    io.open(p, "w", encoding="utf-8").write(s)
PY
echo "Abrar web preview: http://127.0.0.1:${PORT:-8899}/   (Ctrl+C to stop)"
cd "$ROOT/.preview" && exec python3 -m http.server "${PORT:-8899}"
