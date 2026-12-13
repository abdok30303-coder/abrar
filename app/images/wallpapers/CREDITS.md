# Wallpaper sources and optimisation

- Wallpapers 21, 22, 23: AI-generated cinematic interpretations of Al Masjid Al Haram, the Al Aqsa
  compound and Al Masjid An Nabawi.
- Wallpapers 24, 25, 27, 29, 31, 32, 33, 50, 52, 53: supplied by the package owner through the linked
  Google Drive folder.

**13 wallpapers ship in this build, 3.79 MB in total.** The set was curated down from 43 for package
size (design round 13, Muse's list), and on 13 Dec 2026 the eleven scenery and illustration pictures
(wp05, wp06, wp17, wp19, wp35, wp39, wp41, wp43, wp44, wp45, wp47) left the package: the owner's call
was that the natural backgrounds go and the mosque pictures and the Quran page stay. Everything that
left is in the git history. The files that stayed are the original bytes - nothing was re-encoded at a
lower quality to save the space.

Every file is **1920 px wide** and encoded as lossy **WebP** (quality 65 for the supplied set;
quality 70 for the three mosque artworks), with its metadata removed. They are not all 1920 × 1080:
eight are exactly that, and the other five are taller (1920 × 1280). The screen draws a wallpaper
full-bleed with `background-size: cover`, so a taller file is cropped to the screen's own 16:9 frame
rather than squashed. The user-facing Wallpaper setting has precedence over individual app artwork, so
manual and timed changes are always visible.

WebP is supported by the Chromium M85 engine on Samsung Tizen 6.5 TVs.
