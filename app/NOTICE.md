# Notice & credits

## Original project
Salah Launcher is based on **APL Launcher** (APL-Launcher-for-TizenOS) by **Knikt (Gero Corp.)**. All credit for the launcher's original design and code belongs to its author; this edition adds the Arabic/prayer/Quran features and removes the original author's personal support link.

## Third-party content
- **Quran text** — Tanzil Project, Uthmani text v1.1, licensed CC BY 3.0. The copyright block in `app/data/quran/LICENSE-TANZIL.txt` must stay unchanged; the text must not be modified.
- **English translation (listening page and verse tafsir window, English mode)** - *The Qur'an in English*, Translation by Talal Itani, ClearQuran.com, Allah Edition, licensed **CC BY-ND 4.0** (https://creativecommons.org/licenses/by-nd/4.0/). Bundled with the app (114 surah files, 6,236 verses, wording unchanged) so it works offline. The credit shows under the ayah, in the verse window, in the listening options and in Settings > About Abrar. Full licence: `app/LICENSES.md` and `app/data/tafsir-en/LICENSE-CLEARQURAN.txt`.
- **Quran listening page background** (`app/images/quran-bg.webp`) - "Quran, Tunisia.JPG" by Habib M'henni, own work, public domain (Wikimedia Commons: https://commons.wikimedia.org/wiki/File:Quran,_Tunisia.JPG). Cropped to 16:9 and resized to 1920x1080 and stored as WebP; no other change.
- **Home wallpapers 24-25, 27-47 and 50-53** (`app/images/wallpapers/wp24` to `wp47`, `wp50` to `wp53`; there is no wp26, wp48 or wp49) - AI-generated images. Shipped as supplied (1920 pixels wide, no further recompression).
- **Arabic texts** - Riyad as-Salihin and Wisdom (al-Hikam) are digitised from printed Arabic books; the source of each is named on its screen.
- **Arabic tafsir (al-Muyassar and al-Saadi)** - two separate cases, and the rights are **not** settled for either one, so neither is claimed as public domain here:
  - *al-Muyassar* is a modern work commissioned by the King Fahd Complex for the Printing of the Holy Quran, not an old book. The app shows that credit on the listening options screen. The packaged files carry no record of the edition they came from.
  - *Tafsir al-Saadi* (*Taysir al-Karim al-Rahman*) is by Abd al-Rahman ibn Nasir al-Saadi (died 1956). It is **not** in the public domain in life-plus-70 countries until the end of 2026 (it is in Saudi Arabia, where the term is life plus 50). The packaged files carry no record of the edition they came from, and the script that assembled them (`tools/tafsir-tail.py` with its page-range file) is not in this repository.
  - Both texts are bundled offline in `app/data/tafsir/` and `app/data/tafsir-muyassar/`. Before this app is distributed on a store, the rights holder and the exact edition need to be established, or the two screens removed from that build.
- **English hadith translation** - the English translation of the hadith meanings is the sunnah.com translation, and it is attributed to sunnah.com on the screen.
- **Fonts** — Tajawal, Cairo, Almarai, IBM Plex Sans Arabic, Noto Kufi Arabic, Noto Naskh Arabic, El Messiri, Readex Pro, Changa; SIL Open Font License 1.1 (via Fontsource).
- **Online services used at run time** — AlAdhan (prayer times), Open-Meteo (weather), EveryAyah (recitations), the Egyptian Quran Radio stream, Bing/NASA wallpapers. Each has its own terms.
- **TMDB** — only if you add your own key: this product uses the TMDB API but is not endorsed or certified by TMDB.
- **Vetro** — optional integration with the Vetro root app (andrearicci93/vetro); not included.

## Trademarks
App names and logos in `app/images/apps/` (Netflix, YouTube, Spotify and others) belong to their owners. They are used only to identify the apps installed on the TV; this project is not affiliated with or endorsed by them.
