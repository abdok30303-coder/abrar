# أبرار · Abrar

A prayer and Quran app for Samsung Tizen 6.0+ TVs, built for the Samsung app
store: **an ordinary app, not a launcher**. No root, no home-screen role, no
Vetro, no HDMI layer, no self-update, no account, no ads, no telemetry.

It carries the Islamic feature set of [Salah Launcher](https://github.com/abdok30303-coder/apl-plus-musalla)
(the same code base, ported):

| | |
|---|---|
| Prayer | Times calculated on the TV, adhan and a full-screen alert, per-prayer alerts, qada and kaffara |
| Quran | The full Hafs Mushaf offline with tafsir, reciters, memorisation (tahfeez), a khatma plan |
| Sound | ~170 radio stations (MP3Quran), anasheed, sound packs |
| Dhikr | Morning and evening adhkar with sources, the full library, the digital tasbih |
| Calendar | Hijri date, Ramadan and the two Eids, Dar al-Ifta's announced month |
| Look | Frosted glass on every page, bundled wallpapers, home widgets, gradient text |
| Calculators | Inheritance (fara'id), zakat, qada and kaffara, prayer tracking |

Arabic first, with English and French interfaces.

## Home Screen

Abrar's home screen shows Abrar's own pages, never the TV's apps:

Prayer and Quran · Mushaf · Listen to the Quran · Radio and nasheeds · Adhkar ·
Tasbih · Tasks · Khatma · Save settings · Settings

## Build

```sh
python3 tools/make-bundle.py     # rebuild app/js/app.bundle.js from app/js/build.js
python3 tools/build-wgt.py       # releases/abrar-v<version>.wgt + its .sha256
sh tools/run-tests.sh            # every test in tests/
```

`tools/ui-smoke.js` boots the app in a DOM (jsdom) and opens every page; it is a
manual check because it needs `npm install jsdom --no-save`.

## Install on a TV (developer mode)

1. TV: `Apps` → type `12345` → Developer mode on, then reboot and note the TV's IP.
2. PC: Tizen Studio or `sdb connect <tv-ip>`.
3. `sdb install releases/abrar-v<version>.wgt`

## License

MIT. Abrar is derived from Salah Launcher, which is derived from Knikt's APL
Launcher; the credits and the full list of upstream work are in
[NOTICE.md](NOTICE.md).
