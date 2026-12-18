/* tests/install-docs.test.js - the install docs tell the truth about how the package installs.

   18 Dec 2026 (main): the published .wgt carries no author-signature.xml and no signature1.xml, and Samsung requires a
   developer signature, so `sdb install` cannot work on the file as published. Apps2Samsung re-signs it and is the main
   route; sdb comes second and only after signing. The floor is Tizen 6.0 (tested on 6.5).
*/
"use strict";
var fs = require("fs"), path = require("path");
var ROOT = path.join(__dirname, "..");
function fail(m) { console.log("FAIL install docs: " + m); process.exit(1); }
function read(p) { return fs.readFileSync(path.join(ROOT, p), "utf8"); }

var md = read("docs/install.md");
if (md.indexOf("Apps2Samsung") < 0) fail("docs/install.md does not name Apps2Samsung");
if (!/not signed|مش موقّعة/.test(md)) fail("docs/install.md does not say the published package is unsigned");
if (md.indexOf("author-signature.xml") < 0) fail("docs/install.md does not name the missing signature file");
if (!/Tizen 6\.0/.test(md)) fail("docs/install.md does not state the Tizen 6.0 floor");
if (md.indexOf("Apps2Samsung") > md.indexOf("sdb install")) fail("docs/install.md puts the sdb route before Apps2Samsung");

var wf = read(".github/workflows/release.yml");
if (wf.indexOf("Apps2Samsung") < 0) fail("the release notes template does not name Apps2Samsung");
if (!/not signed|مش موقّعة/.test(wf)) fail("the release notes template does not say the package is unsigned");
if (wf.indexOf("sdb install") < 0) fail("the release notes template dropped the sdb route entirely");

var upper = read("docs/INSTALL.md");
if (upper.indexOf("Apps2Samsung") < 0) fail("docs/INSTALL.md does not name Apps2Samsung");
if (/Salah Launcher/.test(upper)) fail("docs/INSTALL.md still calls this app Salah Launcher");
if (!/unsigned|من غير توقيع/.test(upper)) fail("docs/INSTALL.md does not say the package ships unsigned");

var page = read("docs/index.html");
if (/6\.5\+|2022 or newer|موديل 2022/.test(page)) fail("docs/index.html still says 6.5+ / 2022 or newer");
if (!/Tizen 6\.0/.test(page)) fail("docs/index.html does not state the Tizen 6.0 floor");
console.log("ok   install docs: both install guides name Apps2Samsung and the unsigned package, Apps2Samsung first, the unsigned package and the signature named, sdb second, Tizen 6.0 floor on the page and in the notes");
