# Wallpaper sources and optimisation

- Wallpapers 01–20: supplied by the package owner through the linked Google Drive folder.
- Wallpaper 21: AI-generated cinematic interpretation of Al Masjid Al Haram.
- Wallpaper 22: AI-generated cinematic interpretation of the Al Aqsa compound.
- Wallpaper 23: AI-generated cinematic interpretation of Al Masjid An Nabawi.

**24 wallpapers ship in this build, 5.70 MB in total.** The set was curated down from 43 for package
size (design round 13, Muse's list): the 19 that left are in the git history, not recompressed, so
nothing was re-encoded at a lower quality to save the space.

Every file is **1920 px wide** and encoded as lossy **WebP** (quality 65 for the supplied set;
quality 70 for the three mosque artworks), with its metadata removed. They are not all 1920 × 1080:
twelve are exactly that, and the other twelve are taller (1920 × 1280 up to 1920 × 1439). The screen
draws a wallpaper full-bleed with `background-size: cover`, so a taller file is cropped to the
screen's own 16:9 frame rather than squashed. The user-facing Wallpaper setting has precedence over
individual app artwork, so manual and timed changes are always visible.

WebP is supported by the Chromium M85 engine on Samsung Tizen 6.5 TVs.
