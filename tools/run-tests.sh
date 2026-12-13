#!/bin/sh
# v8.9.108: run every test in tests/*.test.js, print one block per failure, and end with the count.
# Usage: sh tools/run-tests.sh   (exit 0 only when every test passed)
cd "$(dirname "$0")/.." || exit 1
fail=0
total=0
out="/tmp/apl-test-$$.log"
for t in tests/*.test.js; do
    total=$((total + 1))
    node "$t" > "$out" 2>&1
    rc=$?
    if [ "$rc" -eq 2 ]; then
        # a test that needs jsdom and cannot find it says so and exits 2: the environment, not the code
        total=$((total - 1))
        echo "SKIP $t (needs jsdom: npm install jsdom --no-save)"
    elif [ "$rc" -ne 0 ]; then
        fail=$((fail + 1))
        echo "FAIL $t"
        tail -6 "$out"
    fi
done
# 13 Dec 2026 (owner): ui-smoke boots the app in a DOM and is the only test that reads APL_BOOT_OK and
# APL_BOOT_ERR - without it a broken start-up stayed green for hours. It needs jsdom; when jsdom is not
# installed it says so and exits 2, and the suite says it was skipped instead of failing on the environment.
total=$((total + 1))
node tools/ui-smoke.js > "$out" 2>&1
smoke=$?
if [ "$smoke" -eq 2 ]; then
    total=$((total - 1))
    echo "SKIP tools/ui-smoke.js (needs jsdom: npm install jsdom --no-save)"
elif [ "$smoke" -ne 0 ]; then
    fail=$((fail + 1))
    echo "FAIL tools/ui-smoke.js"
    tail -8 "$out"
fi
rm -f "$out"
echo "$((total - fail))/$total tests passed"
[ "$fail" -eq 0 ]
