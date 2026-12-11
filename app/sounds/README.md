# Sounds

The interface sounds (moving between tiles, OK, Back) are **synthesized** in `js/system.js`
(`APL.sound`): a few milliseconds of a soft tone, no file to load, nothing to miss. An earlier
build also asked for `navigate.wav`, `click.wav` and `back.wav` here; those files were never in
the package, so every start-up logged three 404s. That request is gone.

What lives in this folder:

- `prayer/` — the adhan and the prayer alerts
- `task-alert.wav` — a reminder that came due
- `ramadan-cannon.wav` — the cannon at iftar in Ramadan
