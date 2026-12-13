# What is left before Abrar can go to the Samsung store

Checked 13 Dec 2026 against `docs/store/submission-checklist.md` (written earlier) and Samsung's own
TV Seller Office guides. This is the list of what is missing, not a plan of work.

## The decision that comes first

**Samsung's TV Seller Office has two membership levels, and they decide who can install the app:**

- **Public Seller** — free, sign up with a Samsung Account. Can use most of the system, but **can launch
  TV apps only in the United States**. (developer.samsung.com/tv-seller-office/guides/membership/becoming-seller-office-member.html)
- **Partner Seller** — requires an **offline contract signed with Samsung HQ or a local subsidiary** and
  a partnership request approved by a Samsung Content Manager. Only then can the app be launched in
  countries other than the U.S.

So: an Egypt/MENA release is a partnership decision, not a form. A U.S.-only release is open to anyone
with a Samsung Account.

## Package (measured on 1.0.3)

| Item | State |
| --- | --- |
| `.wgt` with `config.xml` | ✅ built by `tools/build-wgt.py` (20,768,164 bytes) |
| `author-signature.xml` + `signature1.xml` | ❌ **not signed.** `build-wgt.py` has no signing step; the USB/developer install works without it, the store will not accept the package |
| Tizen id `abrarsalah.Abrar` | ⚠️ the older checklist says `com.abrar.salah.Abrar` — **decide now**: the Tizen id and package id cannot change after registration |
| `required_version="5.0"` | ✅ x.y format, as the store requires |
| `tizen:service` / on-boot / root | ✅ none, and `tests/abrar-app.test.js` keeps it that way |
| Privileges declared (7) | ⚠️ internet, alarm, tv.audio, tv.inputdevice, filesystem.read/write, application.launch. The checklist expects more (notification, application.info, volume.set, unlimitedstorage, power, productinfo, network.public, avinfo). Each one added must be justified in the review, so add only what a screen actually uses |
| Size | ⚠️ `app/` is 51 MB unpacked; ask Samsung for the current limit before trimming (`app/data` and `app/images` are the candidates) |

## Assets (from the store's publication guide)

- ❌ **Icon**: the store wants a **1920x1080 PNG foreground** (2016+ models) plus a background image;
  `app/icon.png` is 512x512 today. (2015 models want 512x423.)
- ❌ **Screenshots**: four, JPG, 1280x720 or 1920x1080, under 500 kB each. We have 1920x1080 PNG captures
  in the build notes; they need exporting as JPG at that size.
- ❌ **App UI description**: a PPTX following Samsung's UI description guide. Not written.
- ✅ Descriptions (Arabic + English) drafted in `docs/store/description.md`; needs the short description
  and at least three keywords per language.
- ✅ **Privacy policy URL**: live at https://abdok30303-coder.github.io/abrar-site/privacy.html
  (checked 13 Dec 2026: HTTP 200, 24 KB, Arabic and English). It is the address the About row opens.
- ❌ **Contact email** for VOC enquiries: `docs/store/privacy.md` still has a placeholder where the
  developer address goes.

## Review risks worth deciding before submitting

1. **External links.** The About section opens a privacy-policy page in the TV browser, and the complaint
   row shows the complaint bot's address (shown, not opened). Store review restricts sending viewers out of the
   app; both need a line in the review notes explaining what they are.
2. **Third-party content.** Quran text, translations, recitations and 170+ radio streams ship or stream
   inside the app. Each needs its licence stated (the app already credits Talal Itani / ClearQuran under
   CC BY-ND 4.0 in About), and the review may ask for the rest.
3. **Alarms.** Prayer alerts fire with the app closed through Tizen's system alarm. The review will ask
   how many alarms and how far ahead they are registered.
4. **Updates.** Once the app is in the store, the TV's own app manager updates it — that is the only
   automatic update path that needs no root. The in-app check shipped in 1.0.3 then only has to point at
   the store instead of a release page.

## What is not needed

- No root, no service app, no system modification: the store forbids all three, and Abrar already has
  none of them.
