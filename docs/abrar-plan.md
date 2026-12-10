# Abrar: state and plan

Working notes so the next run continues instead of rediscovering. Keep short.

## Done (0.1.0, stage 1-2)

- Separate private repo `abdok30303-coder/abrar`, imported from the Salah Launcher tree.
- Launcher-only code removed: home-screen role, app enumeration/launching, tiles,
  folders, HDMI sources, HDMI cover layer, native overlay helper, node bridge
  service (`app/bridge`, `app/native` gone), self-updater, usage counter and its
  Cloudflare worker.
- Root/Vetro neutered in `js/system.js`: `detectVetro()` always marks "no Vetro",
  `bridgeRequest`, `vetroGet`, `vetroPost` and `tvExec` reject at once. Settings
  hides every row marked `vetro(...)` because `sys.noVetro()` is always true.
- Root daemon removed: `js/bg-daemon.js` deleted, `js/background-engine.js` is a
  stub that answers "not available". The prayer alert is the Tizen system alarm
  (`js/prayer-alert.js`, `alarmSyncSystem`), which is now the only route.
- Home Screen = Abrar's own ten pages (`virtualApps()` in `js/launcher.js`).
- Rebranded user-visible text (Salah Launcher / صلاة لانشر / APL* -> Abrar / أبرار).
- Package: `com.abrar.salah.Abrar`, version 0.1.0, trimmed privileges, no service,
  no boot hook, `background-support="disable"`.
- `tools/ui-smoke.js`: boots the app in jsdom and opens every page (manual check).

## Next

1. Real-device test on the owner's TV (Tizen 6.5): install, then the alarm path with
   the app closed, then each page. Owner screenshots are the acceptance test.
2. Glass design pass on every page once the design spec arrives (Muse).
3. Store package: icon set (app/icon.png is still the launcher's), 1920x1080
   screenshots, short/long description, privacy statement, content rating answers.
4. Settings page audit: confirm only app rows show on a screen without Vetro.
5. Review package for Claude 2 (diff + the files that matter + specific questions).
