#!/bin/sh
# tools/release.sh <version> "<tag message>" - the one door to a tag.
#
# 18 Dec 2026 (main): the release gate on the server is `sh tools/run-tests.sh` plus the old-engine check,
# the bundle check and the .sha256 check - ALL of it, not a chosen subset. Four releases in a row
# (1.0.70 to 1.0.73) were tagged after a hand-picked list of eight checks passed, and every one of them
# failed the server's gate on a test the hand-picked list never ran. This script runs the server's own
# gate here, in the same order, and only then tags and pushes. There is no other way to make a tag.
#
# Usage:  sh tools/release.sh 1.0.75 "release 1.0.75: ..."
set -e
v="$1"; msg="$2"
[ -n "$v" ] || { echo "usage: sh tools/release.sh <version> \"<tag message>\""; exit 2; }
[ -n "$msg" ] || msg="release $v"
cd "$(dirname "$0")/.." || exit 1

echo "== 1/4 tools/run-tests.sh (every test in the repository, as the server runs it)"
sh tools/run-tests.sh

echo "== 2/4 tools/check-old-engines.py"
python3 tools/check-old-engines.py

echo "== 3/4 tools/make-bundle.py --check (the bundle matches its sources)"
python3 tools/make-bundle.py --check

echo "== 4/4 the package in releases/ matches its .sha256"
f="releases/abrar-v${v}.wgt"
[ -f "$f" ] || { echo "FAIL missing $f - build the package first"; exit 1; }
[ -f "$f.sha256" ] || { echo "FAIL missing $f.sha256"; exit 1; }
want=$(cut -d' ' -f1 "$f.sha256"); got=$(sha256sum "$f" | cut -d' ' -f1)
[ "$want" = "$got" ] || { echo "FAIL $f does not match its .sha256"; exit 1; }

echo "== gate green: tagging v$v"
git tag -a "v$v" -m "$msg"
TOKEN=$(git remote get-url origin | sed -E 's#https://x-access-token:([^@]+)@.*#\1#')
git -c http.extraheader="AUTHORIZATION: basic $(printf 'x-access-token:%s' "$TOKEN" | base64)" push origin "v$v"
echo "== tagged and pushed v$v. Next: verify the run, then releases/latest and the downloaded size."
