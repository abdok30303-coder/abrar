/* Review round 31, 1 Jan 2027: fetchList built its 9 s timeout around AbortController, and when the engine has none
   the timer did nothing - a hung fetch left state.loading true for ever, so the artwork never loaded and never retried.
   The timeout is a race in that case. */
var fs = require("fs"), path = require("path");
var src = fs.readFileSync(path.join(__dirname, "..", "app", "js", "app-art.js"), "utf8");
if (!/if \(!ctl\) \{/.test(src)) throw Error("no fallback timeout when AbortController is missing");
if (!/Promise\.race\(\[req, new Promise/.test(src)) throw Error("the fallback is not a race against the same 9 s");
var i = src.indexOf("function fetchList("), j = src.indexOf("function start(");
var block = src.slice(i, j);
if (!/state\.loading = false/.test(src)) throw Error("loading is never cleared on failure");
if (!/}, function \(\) \{ state\.loading = false; return false; \}\)/.test(src)) throw Error("a failed first fetch leaves loading stuck");
console.log("ok   app artwork: the request times out even without AbortController, and a failure clears loading");
