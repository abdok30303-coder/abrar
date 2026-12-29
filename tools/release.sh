#!/bin/sh
# tools/release.sh - the one door to a tag.
#
# 18 Dec 2026 (main): the release gate on the server is `sh tools/run-tests.sh` plus the old-engine check,
# the bundle check and the .sha256 check - ALL of it, not a chosen subset. Four releases in a row (1.0.70
# to 1.0.73) were tagged after a hand-picked list of eight checks passed, and every one of them failed the
# server's gate on a test that list never ran. There is no other way to make a tag now.
#
# The whole suite takes about four minutes on one core, which is longer than a single agent command may
# run, so the gate runs in four parts and each part stamps the commit it ran against. A tag is refused
# unless ALL FOUR parts passed against the CURRENT commit:
#
#   sh tools/release.sh --gate 1      # tests 1..N/4
#   sh tools/release.sh --gate 2
#   sh tools/release.sh --gate 3
#   sh tools/release.sh --gate 4
#   sh tools/release.sh --tag 1.0.75 "release 1.0.75: ..."
#
# Nothing is tagged by a gate call, and the tag call runs no tests: it only checks the four stamps, the
# bundle check, the old-engine check and the .sha256, then tags and pushes.
set -e
cd "$(dirname "$0")/.." || exit 1
HEAD_SHA=$(git rev-parse HEAD)
STAMP_DIR="/tmp/abrar-release-gate"
mkdir -p "$STAMP_DIR"

mode="$1"
case "$mode" in
--gate)
    part="$2"
    [ -n "$part" ] || { echo "usage: sh tools/release.sh --gate <1|2|3|4>"; exit 2; }
    files=$(ls tests/*.test.js | awk -v p="$part" 'NR % 4 == p % 4')
    echo "== gate part $part/4 at $HEAD_SHA: $(echo "$files" | wc -l | tr -d ' ') test files"
    fail=0
    for t in $files; do
        log="$STAMP_DIR/$(basename "$t").log"
        node "$t" > "$log" 2>&1 && rc=0 || rc=$?
        if [ "$rc" -ne 0 ] && [ "$rc" -ne 2 ]; then
            fail=$((fail + 1))
            echo "FAIL $t"
            tail -6 "$log"
        fi
    done
    if [ "$fail" -ne 0 ]; then
        rm -f "$STAMP_DIR/$HEAD_SHA-$part.ok"
        echo "== gate part $part/4: $fail failing file(s) - no tag"
        exit 1
    fi
    # the smoke test rides in part 4, the way tools/run-tests.sh runs it after the glob
    if [ "$part" = "4" ]; then
        node tools/ui-smoke.js > "$STAMP_DIR/ui-smoke.log" 2>&1 || { echo "FAIL tools/ui-smoke.js"; tail -6 "$STAMP_DIR/ui-smoke.log"; rm -f "$STAMP_DIR/$HEAD_SHA-4.ok"; exit 1; }
    fi
    date +%s > "$STAMP_DIR/$HEAD_SHA-$part.ok"
    echo "== gate part $part/4: green at $HEAD_SHA"
    ;;
--tag)
    v="$2"
    msg="$3"
    [ -n "$v" ] || { echo "usage: sh tools/release.sh --tag <version> \"<tag message>\""; exit 2; }
    [ -n "$msg" ] || msg="release $v"
    echo "== the gate at $HEAD_SHA"
    for p in 1 2 3 4; do
        [ -f "$STAMP_DIR/$HEAD_SHA-$p.ok" ] || { echo "FAIL gate part $p has not passed at this commit - run: sh tools/release.sh --gate $p"; exit 1; }
    done
    echo "   all four parts passed at this commit"
    echo "== old engines"
    python3 tools/check-old-engines.py
    echo "== the bundle matches its sources"
    python3 tools/make-bundle.py --check
    echo "== the package in releases/ matches its .sha256"
    f="releases/abrar-v${v}.wgt"
    [ -f "$f" ] || { echo "FAIL missing $f - build the package first"; exit 1; }
    [ -f "$f.sha256" ] || { echo "FAIL missing $f.sha256"; exit 1; }
    want=$(cut -d' ' -f1 "$f.sha256"); got=$(sha256sum "$f" | cut -d' ' -f1)
    [ "$want" = "$got" ] || { echo "FAIL $f does not match its .sha256"; exit 1; }
    echo "== the package was built from this tree"
    python3 tools/check-package-tree.py "$f" app
    echo "== gate green: tagging v$v"
    git tag -a "v$v" -m "$msg"
    TOKEN=$(git remote get-url origin | sed -E 's#https://x-access-token:([^@]+)@.*#\1#')
    # 18 Dec 2026 (1.0.77): pushing "v$v" by name failed with "src refspec matches more than one" because the
    # release is built on a BRANCH named v$v and the tag has the same name - push the tag ref explicitly.
    git -c http.extraheader="AUTHORIZATION: basic $(printf 'x-access-token:%s' "$TOKEN" | base64)" push origin "refs/tags/v$v"
    rm -f "$STAMP_DIR/$HEAD_SHA"-*.ok
    echo "== tagged and pushed v$v. Next: verify the run, then releases/latest and the downloaded size."
    ;;
*)
    echo "usage: sh tools/release.sh --gate <1|2|3|4>   then   sh tools/release.sh --tag <version> \"<message>\""
    exit 2
    ;;
esac
