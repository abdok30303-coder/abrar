# Measuring the install time, the same way twice

The owner reported that Apps2Samsung installs Abrar but takes longer than Salah Launcher. Measured on
13 Dec 2026, **Abrar's package is smaller than the launcher's in every dimension** (20,768,164 vs
27,877,199 bytes; 669 vs 742 files; 48.1 vs 57.9 MB unpacked), so the size is not the explanation. These
steps measure the real thing on the same TV, same network, same way.

## What to do (remote only)

**Round 1 — Abrar**
1. Home → Apps → find **أبرار** → hold OK (or press the Tools/More key) → **Delete**. Confirm.
2. Note the clock: **start time** (to the minute is enough).
3. Open Apps2Samsung → أبرار → **Install**. Press OK once and do not touch the remote.
4. When the app appears on the Apps list (or the install notice closes), note the **end time**.
5. **Do not open the app yet.**

**Round 2 — Salah Launcher**
6. Delete **صلاة لانشر** the same way.
7. Note the **start time**.
8. Install it from Apps2Samsung the same way, one press, no other remote use.
9. Note the **end time**.

**Round 3 — first open (this is a different number)**
10. Open **Abrar** and count the seconds until the home screen is usable (the clock appears).
11. Close it, open it again, count again. The second number is the normal start.

## What each number tells us

- **Install time Abrar > Launcher** → something in the package or the TV's handling of it. We then look at
  the file count inside `data/` (Abrar ships 116 extra small tafsir files) and at the package's zip layout.
- **Install time the same, first open slow** → it is not the install at all: the app's first start does the
  first-run setup and, if the city is set to automatic, up to four IP-location requests
  (`js/auto-location.js`: ipwho.is, geojs.io, ipapi.co, freeipapi.com, first answer wins). On a slow
  connection that is seconds of a blank-looking screen.
- **Both slow** → the TV or the network, not the app.

## What Abrar does in its first seconds (measured from the code, not from the TV)

- Boot loads one file, `js/app.bundle.js` (2.73 MB, 91 scripts merged) plus the interface fonts (1.3 MB).
- Nothing else is fetched at start: the heavy data (`data/hekam` 17.4 MB, `data/tafsir` 8.1 MB,
  `data/tafsir-muyassar` 2.6 MB, `data/quran` 2.3 MB, `data/riyad` 1.6 MB) loads only when its own screen
  opens.
- No cache is built and no package is downloaded at start. The version check added in 1.0.3 runs only when
  Settings › About is opened.
