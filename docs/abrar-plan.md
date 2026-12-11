# Abrar: state and plan

Working notes so the next run continues instead of rediscovering. Keep short.

## Done

**0.1.0 foundation (stage 1-2)**

- Separate private repo `abdok30303-coder/abrar`, imported from the Salah Launcher tree.
- Launcher-only code removed: home-screen role, app enumeration/launching, tiles,
  folders, HDMI sources, HDMI cover layer, native overlay helper, node bridge
  service (`app/bridge`, `app/native` gone), self-updater, usage counter and its
  Cloudflare worker.
- Root/Vetro neutered in `js/system.js`: `detectVetro()` always marks "no Vetro",
  `bridgeRequest`, `vetroGet`, `vetroPost` and `tvExec` reject at once. Settings
  hides every row marked `vetro(...)` because `sys.noVetro()` is always true.
- Root daemon removed: `js/bg-daemon.js` deleted, `js/background-engine.js` is a
  stub answering "not available". The prayer alert is the Tizen system alarm only
  (`js/prayer-alert.js` -> `alarmSyncSystem`), registered 14 days ahead, re-synced
  every 6 hours and on every app start.
- Home Screen = Abrar's own ten pages (`virtualApps()` in `js/launcher.js`).
- Rebranded user-visible text (Salah Launcher / صلاة لانشر / APL* -> Abrar / أبرار).
- Package: `com.abrar.salah.Abrar`, version 0.1.0, trimmed privileges, no service,
  no boot hook, `background-support="disable"`.
- `tools/ui-smoke.js`: boots the app in jsdom and opens every page (manual check).
- Release v0.1.0 (prerelease) in the repo with the .wgt + .sha256 and install steps.

**Design foundation (stage 3)**

- `docs/design-system-v1.0.md`: the spec as delivered (tokens, grid, seven screens).
- `app/css/abrar.css`: tokens, type scale, glass surfaces, one focus ring, small
  control scale. Loaded last in `index.html` so it wins.
- `app/fonts`: IBM Plex Sans Arabic + IBM Plex Sans, 500/600/700 (OFL).

## Design build: how to do it

Spec rules that constrain the code:

- Glass = solid RGBA background + `::before` gradient + a light border. `backdrop-filter`
  only as an `@supports` enhancement, never on long lists. No `filter: blur()` on
  anything larger than 200x200.
- ES5 only in `app/js` (the TV webview has no ES6 in the launcher's target build).
- Never animate `width`/`height`.
- Layout is authored at 1920x1080 and scaled by a root factor; check 720p first.
- Focus ring: `4px solid #FFD95E`, `outline-offset: 4px`, halo `0 0 0 10px rgba(255,217,94,.20)`.
  Scale 1.04 on small controls only; cards and rows get the ring with no scale.
- Functional text never below 22px; Arabic 500/600/700, tabular numerals for times.

Order of work (one page per commit, tests green each time):

1. **Home** (`js/launcher.js` + a new `js/abrar-home.js`): top bar (menu, search,
   clock + Hijri date, brand), next-prayer card 840x340, qibla card 840x340,
   five prayer-time cards 328x168, three shortcut cards 560x164 (Mushaf, Adhkar,
   Radio), bottom navigation 7 items. Replace the tvOS shelf: no photo wallpaper,
   no poster/backdrop machinery, no app shelf.
2. **Prayer page** (`js/prayer-page.js`): next-prayer card + qibla card + two buttons
   (adhan alert, iqama alert) in a right column 840, "today's times" card 896x720
   with six 94px rows and status chips.
3. **Hadith page** (new, owner's request): hadith of the day + browse Riyad al-Salihin,
   every hadith with its source, narrator and number, no generated text. Data already
   in the package (`js/riyad.js`, `js/hadith-saver.js`). Bottom navigation becomes 8
   items; re-order, never drop an existing one.
4. **Mushaf, Radio, Adhkar, Calculators, Settings**: same tokens, same grid.
5. Screenshots: `google-chrome --headless=new --no-sandbox --window-size=1920,1080
   --virtual-time-budget=14000 --screenshot=...` against a copy of `app/` with a
   stub script that defines `tizen`/`webapis` and sets `apl.firstrun.city`,
   `apl.newsSeen` and `apl.lang=ar` (see the run of 2026-12-11 for the stub).

## Then

- Real-device test on the owner's TV (Tizen 6.5): install, the 60-second background
  alarm with the app closed, then with the TV in standby, then each page.
- Store package: icon set (app/icon.png is Abrar's own icon since 11 Dec 2026 - navy #070B12 with the gold #D4AF37 arch and eight-point star, 512x512 RGBA, same rounded-square corner radius as the launcher's), 1920x1080
  screenshots, short/long description in Arabic and English, keywords, privacy
  statement, content rating answers.
- Review package for Claude 2 (v0.1 is in `docs/review-0.1.0/`; questions answered
  or not, see the parent's relay).
