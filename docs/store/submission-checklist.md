# Samsung app store submission checklist (Abrar)

## Package
- [ ] `abrar-v<version>.wgt` built by `python3 tools/build-wgt.py`, `.sha256` alongside.
- [ ] Package id `com.abrar.salah.Abrar`, `required_version="6.5"`, profile `tv`.
- [ ] No `tizen:service`, no on-boot hook, no `http://tizen.org/privilege/system`.
- [ ] Privileges match the privacy policy: alarm, internet, notification,
      application.launch/info, tv.audio, tv.inputdevice, volume.set,
      unlimitedstorage, filesystem.read/write, power, productinfo,
      network.public, avinfo.
- [ ] Size check: currently ~28 MB, 735 files (ask Samsung for the limit before
      trimming; `app/data` 32 MB and `app/images` 14 MB are the candidates).

## Assets
- [ ] Icon: 512x512 PNG, the app's own mark (app/icon.png is still the launcher's).
- [ ] Screenshots 1920x1080: home, prayer, Mushaf, radio, adhkar, calculators,
      settings, hadith (real captures, not mockups).
- [ ] Short description, long description (Arabic + English), keywords.
- [ ] Privacy policy URL (host the text in `privacy.md`).

## Review answers
- [ ] Content rating: religious content, no user-generated content, no ads, no purchases.
- [ ] Explain the alarm permission: prayer alerts at the five prayer times, one alarm
      per prayer, registered 14 days ahead.
- [ ] Explain network use: radio/recitation streams, zakat metal prices, Hijri feed.
- [ ] Confirm no root, no system modification, no background service.

## Before submitting
- [ ] Test on the owner's TV (Tizen 6.5): install, alarm with the app closed, alarm
      with the TV in standby, every page, Arabic and English.
- [ ] Pre-test in Tizen Studio (`sdb` install + the store's own pre-test tool if available).
- [ ] 720p check (layout scale factor) and 4K check.
