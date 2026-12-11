# Launcher feature parity — the module audit (round 8, Gemini)

Question the owner asked: does Abrar carry the launcher's features in full? This is the mechanical
answer, not an opinion: every module in `apl-plus-musalla/app/js` was compared with Abrar's, and each
one that Abrar does not have was read and judged. Eighteen modules are missing; none of them is a
missing feature for a store app.

| Module (in the launcher) | What it is | Verdict |
|---|---|---|
| `aerials.js` | Apple's aerial video list | Removed from the launcher's own custom build - dead code |
| `bg-daemon.js` | background daemon | Needs root; Abrar has no root by design |
| `catalog.js`, `devices.js` | generated app and device artwork | Launcher tiles for TV apps Abrar does not show |
| `launcher.js`, `settings.js`, `settings-tree.js`, `switcher.js`, `search.js` | the launcher's own screen, settings tree, app switcher, app search | Abrar is an app, not a home screen; its own screens replace them |
| `preview.js` | run the launcher on a PC | Development tool |
| `data-usage.js`, `usage-count.js` | internet and launch counters | Launcher telemetry; Abrar ships no counter |
| `safe-restore.js` | keep a copy of the app's files, roll back a bad update | Abrar is installed by the store and cannot replace its own files; `safe-mode.js` covers the recoverable part |
| `services.js` | stop Samsung services | Needs system privileges |
| `vetro-watch.js` | watch the Vetro bridge | No Vetro in Abrar |
| `tv-check.js` | one diagnostics screen | Abrar already has `diag.js` and `abrar-diag-screen.js` |
| `visual-fx.js` | ten visual effects | Abrar has `screensaver.js`, `ambient.js`, `light-mode.js`, `glass.js`, `luxe.js`, and `safe-mode.js` to drop the heavy ones |
| `session-resume.js` | reopen the screen the user was on after the TV tears the webview down | **The only real gap.** Worth having, but as a choice inside the Home Screen, not as a startup override - the owner's rule is that the app opens on its own Home Screen |

## What is left open

`session-resume` needs one design decision before it can be built: where the "continue from the last
screen" entry lives on the Home Screen, given that «متابعة من حيث توقفت» already belongs to the
mushaf's saved position (design round 6). Adding a second resume entry beside it is a Home Screen
layout decision, not a code decision.
