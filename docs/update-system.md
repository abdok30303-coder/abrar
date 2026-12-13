# How Abrar updates, and what a root install would take

Written 13 Dec 2026, after reading the launcher's update path and measuring Abrar's own. This file
exists so the next person does not start from zero. Nothing here is implemented beyond the version
check that shipped in 1.0.3.

## What Abrar has today (1.0.3)

- `app/js/updater.js` reads `app/version.json` from `main` over HTTPS, once per app open, and compares
  it with `APL_BUILD.version`. If a newer version is published, Settings › About shows one row:
  «فيه نسخة جديدة vX» with the release page behind «فتح».
- No polling. No message when the network fails. Nothing on the Home screen.
- **No install.** The app never downloads a package and never replaces its own files.
- `releases/abrar-v<version>.wgt` and `releases/abrar-v<version>.wgt.sha256` are published on `main`,
  and every release carries the package as a GitHub release asset. Both are for a human, or for a
  future updater, to read.

## How the launcher (apl-plus-musalla) updates itself

Read from `launcher/app/js/updater.js` (351 lines), `launcher/app/js/system.js` (line 1299),
`launcher/app/bridge/service.js` (840 lines) and `launcher/app/config.xml` (lines 74-79):

1. **Check**: `check()` fetches
   `https://raw.githubusercontent.com/abdok30303-coder/apl-plus-musalla/main/app/version.json`
   and compares `version` with the running one.
2. **Ask**: `install()` shows an `APL.alert` naming the running and the new version.
3. **Run commands**: `tvExec(cmd)` posts to `/exec` on **Vetro** (port 8099) through the package's own
   Node **service app** (`APLMusalla.Bridge`, `tizen:service`, `service-type nodejs`). Vetro holds root
   on the TV; without it the call fails and the launcher says so.
4. **The install itself** is a sequence of shell commands, each step named in its failure message:
   Vetro answers → the launcher folder exists → the TV has a downloader and an unzip → download the
   `.wgt` to `/tmp` → **check the sha256 published beside it** (`releases/<file>.wgt.sha256`) → unpack
   to a temporary directory → confirm the unpacked tree holds `index.html` and the new version → copy
   over the installed files → restart the app. If any step fails, nothing is replaced and the message
   says which step failed and why, then shows the USB / Apps2Samsung path instead.

The key point: **the install is not a web-app capability.** It is a root shell, reached through a
service app that ships inside the package.

## What a root install would need in Abrar

1. **A service app in the package**: `<tizen:service>` + a Node `bridge/service.js` + the
   `service-type nodejs` metadata, a second app id, its privileges, and a bigger package. Today
   `app/config.xml` has **no** `tizen:service`, and `tests/abrar-app.test.js` actively asserts there is
   no bridge folder, no native helper and no shell (`app/js/system.js` line 806: `exec: refuseShell`).
2. **A shell channel** replacing `refuseShell`.
3. **The install pipeline** on top of it: hash must match, unpack to a temporary place, confirm
   `index.html` and the version, back up the installed tree, copy, restart, and roll back if any step
   fails.
4. **A device with working root to test on.** The owner's Vetro root has been broken since firmware
   1722.1 (open todo), so there is no machine to prove it on.

## Why it is deferred (13 Dec 2026)

Abrar is built on the opposite rule: it refuses a shell and never replaces its own files. Adding a
service app changes the package's shape and its attack surface, and a half-built or untested root
install is worse than none: it replaces the app's files on someone's TV, and a mid-way failure can
leave them with no working app. With no rooted device to test on, the risk is not measurable.

**Deferred, not rejected.** Revisit when (a) the owner's root works again, and (b) someone can test a
full install and a deliberate mid-way failure on a real TV.

## The supported path for automatic updates

The Samsung store (Seller Office): the TV's own app manager updates an installed app. That is the only
route that updates Abrar for every viewer without root. See the store checklist in the same folder.
