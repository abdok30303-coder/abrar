# Licences and credits

Abrar ships third-party text, fonts and audio. This file lists them with the licence each
one carries, so the package can be checked before it goes to the store. Where a licence asks
for a credit, the app shows it: on the screen that uses the work and in Settings > About Abrar.

## The Qur'an in English — Translation by Talal Itani

- Used for: the English line under the ayah on the Quran listening screen, and the verse
  tafsir window in English mode.
- Text: *The Qur'an in English*, Allah Edition ("Allah" for the Divine).
- Source: <https://ClearQuran.com> (archive `clearquran-txt-allah-edition.zip`, file
  `clearquran-allah-edition.txt`, last update October 9, 2026; retrieved 2026-12-11).
- Licence: **CC BY-ND 4.0** — <https://creativecommons.org/licenses/by-nd/4.0/>
- The publisher's permission, in their own words (<https://clearquran.com/download/>):
  > These Quran files are free to use, store, convert, and distribute, including in
  > commercial projects. You don't need to ask for permission. Just keep the translation's
  > wording unchanged and credit the source.
- Credit line, shown in the app and reproduced here:
  **Translation by Talal Itani, ClearQuran.com**
- What the app does with it: nothing but a format change. The wording is unchanged; 114
  surahs and 6,236 verses are stored exactly as published, with the same verse numbering.
  The publisher's `surah|ayah|text` lines become one JSON file per surah under
  `data/tafsir-en/`. `data/tafsir-en/LICENSE-CLEARQURAN.txt` carries the same licence and
  `data/tafsir-en/PROVENANCE.json` carries the source hash and a digest of the verse text.

## Qur'an text (Arabic, Uthmani)

- Used for: the mushaf, the verse text and the search index.
- Source: Tanzil Quran Text (Uthmani 1.1), <https://tanzil.net/>, CC BY 3.0 as stated in the
  Tanzil notice; distributed verbatim, never changed.
- Licence text shipped with the data: `data/quran/LICENSE-TANZIL.txt`.
- Details: `data/quran/PROVENANCE.json`.

## Tafsir al-Muyassar (Arabic)

- Used for: the short tafsir under the ayah (default in Arabic).
- Source: King Fahd Quran Complex, via the Quran Encyclopedia.
- Stored on the device in `data/tafsir-muyassar/`.

## Tafsir al-Saadi (Arabic)

- Used for: the long tafsir under the ayah and the tafsir screen.
- Text: *Taysir al-Karim al-Rahman fi Tafsir Kalam al-Mannan*.
- Stored on the device in `data/tafsir/`.

## Amiri Quran font

- Source: <https://github.com/google/fonts/tree/main/ofl/amiriquran>
- Licence: SIL Open Font License 1.1 — `fonts/AmiriQuran-OFL.txt`.

## IBM Plex Sans Arabic (fonts/ibm-plex-*.woff2, fonts/ui/ibm-plex-sans-arabic-*.woff2)

- Used for: the interface text when the font setting is «Plex» - regular, semibold and bold.
- Source: IBM Plex, <https://github.com/IBM/plex> (packages/plex-sans-arabic), retrieved 2026-12-11;
  the bold was added 2027-01-01 and is subset to the same 679 characters as the semibold beside it.
- Licence: SIL Open Font License 1.1 — <https://scripts.sil.org/OFL>

## Recitations and radio streams

- Recitations and the radio station list are played from their publishers' own servers; no
  audio is stored in the package. See `data/quran/reciters.json` and
  `js/radio-stations.js` for the sources of each entry.

## Removed in v0.2.0

Two online sources used in earlier versions are gone from the app, so their credits are gone
too: the Saheeh International translation read from QuranEnc.com and the English Ibn Kathir
(Abridged) tafsir read from the Quran Foundation API (api.quran.com). Both were fetched at
runtime and neither was redistributed with the package; the bundled Itani translation above
replaces them and works offline.
