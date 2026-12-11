/* node tests/hosts.test.js - the app only reaches the servers it lists.

   config.xml used to say <access origin="*"> and a CSP with bare http: and https:, which lets the
   app talk to any server on the internet. This test keeps the allow-list honest both ways: every
   host the shipped code names must be allowed (or a feature breaks on the TV with no clue why),
   and the CSP must allow exactly the same hosts (or the browser blocks what config.xml allows). */
"use strict";
var fs = require("fs"), path = require("path");
var ROOT = path.join(__dirname, "..");
var cfg = fs.readFileSync(path.join(ROOT, "app", "config.xml"), "utf8");

/* 1. every host the code names */
var hosts = {};
fs.readdirSync(path.join(ROOT, "app", "js")).forEach(function (f) {
    if (!/\.js$/.test(f) || f === "app.bundle.js" || f === "keys.local.js") return;
    var src = fs.readFileSync(path.join(ROOT, "app", "js", f), "utf8"), m;
    var re = /https?:\/\/([a-zA-Z0-9._-]+)/g;
    while ((m = re.exec(src))) {
        var h = m[1];
        if (/^(www\.w3\.org|tizen\.org|example\.com)$/.test(h) || h === "...") continue;
        hosts[h] = f;
    }
});
var names = Object.keys(hosts);
if (names.length < 20) { console.log("FAIL hosts: only " + names.length + " hosts found - the scan is broken"); process.exit(1); }

/* 2. each one is in <access origin>, and the CSP agrees */
var missing = names.filter(function (h) { return cfg.indexOf('<access origin="https://' + h + '"') === -1; });
if (missing.length) { console.log("FAIL hosts: not allowed in config.xml: " + missing.join(", ") + " (first named in " + hosts[missing[0]] + ")"); process.exit(1); }

var csp = (/<tizen:content-security-policy>([\s\S]*?)<\/tizen:content-security-policy>/.exec(cfg) || [])[1] || "";
if (!csp) { console.log("FAIL hosts: config.xml has no content-security-policy"); process.exit(1); }
var connect = (/connect-src([^;]*)/.exec(csp) || [])[1] || "";
var notInCsp = names.filter(function (h) { return connect.indexOf("https://" + h) === -1; });
if (notInCsp.length) { console.log("FAIL hosts: allowed in config.xml but blocked by the CSP: " + notInCsp.join(", ")); process.exit(1); }

/* 3. the two things that were wrong before: a wildcard, and the launcher bridge's own address */
if (/<access origin="\*"/.test(cfg)) { console.log('FAIL hosts: config.xml still allows every origin (*)'); process.exit(1); }
if (/127\.0\.0\.1|localhost/.test(cfg)) { console.log("FAIL hosts: config.xml still names a local bridge address"); process.exit(1); }
if (/connect-src[^;]*\shttps:(\s|;)/.test(csp) || /connect-src[^;]*\shttp:(\s|;)/.test(csp)) {
    console.log("FAIL hosts: the CSP allows every https/http host, not a list"); process.exit(1);
}

/* 4. the radio: every station host must be allowed, or that station is silent */
var stations = fs.readFileSync(path.join(ROOT, "app", "js", "radio-stations.js"), "utf8");
var sh = {}, sm;
var sre = /https?:\/\/([a-zA-Z0-9._-]+)/g;
while ((sm = sre.exec(stations))) sh[sm[1]] = 1;
var silent = Object.keys(sh).filter(function (h) { return cfg.indexOf('<access origin="https://' + h + '"') === -1; });
if (silent.length) { console.log("FAIL hosts: a radio station host is not allowed: " + silent.join(", ")); process.exit(1); }

console.log("ok   hosts: " + names.length + " hosts, all in <access> and in the CSP, " + Object.keys(sh).length + " of them radio stations");
