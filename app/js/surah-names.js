/* ============================================================
   surah-names.js — the 114 surah names in English, and nothing else.

   2 Jan 2027 (main's order: quran.js first, with the surah table kept in the bundle): js/quran.js is 134,780 bytes
   (5.1% of the bundle) and it is the mushaf reader - but the Home screen's daily-ayah card asks for a surah NAME in
   English and French («Surah Al-Baqarah: 152»), and that lookup used to be the only reason the reader had to be in
   the bundle. The names are 1.4 KB; the reader is not. The table lives here, in the bundle, so the Arabic Home (which
   needs neither) never loads the reader, and an English or French viewer still gets the name before the mushaf has
   ever been opened.

   js/quran.js reads APL.SN_EN from here instead of carrying its own copy (it loads after the bundle, so the table is
   always there by then).
   ============================================================ */
(function (global) {
    "use strict";
    var APL = global.APL = global.APL || {};
    var SN_EN = ["Al-Fatihah", "Al-Baqarah", "Aal-Imran", "An-Nisa", "Al-Ma'idah", "Al-An'am", "Al-A'raf", "Al-Anfal", "At-Tawbah", "Yunus", "Hud", "Yusuf", "Ar-Ra'd", "Ibrahim", "Al-Hijr", "An-Nahl", "Al-Isra", "Al-Kahf", "Maryam", "Ta-Ha", "Al-Anbiya", "Al-Hajj", "Al-Mu'minun", "An-Nur", "Al-Furqan", "Ash-Shu'ara", "An-Naml", "Al-Qasas", "Al-Ankabut", "Ar-Rum", "Luqman", "As-Sajdah", "Al-Ahzab", "Saba", "Fatir", "Ya-Sin", "As-Saffat", "Sad", "Az-Zumar", "Ghafir", "Fussilat", "Ash-Shura", "Az-Zukhruf", "Ad-Dukhan", "Al-Jathiyah", "Al-Ahqaf", "Muhammad", "Al-Fath", "Al-Hujurat", "Qaf", "Adh-Dhariyat", "At-Tur", "An-Najm", "Al-Qamar", "Ar-Rahman", "Al-Waqi'ah", "Al-Hadid", "Al-Mujadilah", "Al-Hashr", "Al-Mumtahanah", "As-Saff", "Al-Jumu'ah", "Al-Munafiqun", "At-Taghabun", "At-Talaq", "At-Tahrim", "Al-Mulk", "Al-Qalam", "Al-Haqqah", "Al-Ma'arij", "Nuh", "Al-Jinn", "Al-Muzzammil", "Al-Muddaththir", "Al-Qiyamah", "Al-Insan", "Al-Mursalat", "An-Naba", "An-Nazi'at", "Abasa", "At-Takwir", "Al-Infitar", "Al-Mutaffifin", "Al-Inshiqaq", "Al-Buruj", "At-Tariq", "Al-A'la", "Al-Ghashiyah", "Al-Fajr", "Al-Balad", "Ash-Shams", "Al-Layl", "Ad-Duha", "Ash-Sharh", "At-Tin", "Al-Alaq", "Al-Qadr", "Al-Bayyinah", "Az-Zalzalah", "Al-Adiyat", "Al-Qari'ah", "At-Takathur", "Al-Asr", "Al-Humazah", "Al-Fil", "Quraysh", "Al-Ma'un", "Al-Kawthar", "Al-Kafirun", "An-Nasr", "Al-Masad", "Al-Ikhlas", "Al-Falaq", "An-Nas"];
    APL.SN_EN = SN_EN;
    /* the same call the mushaf exposes, so a caller does not have to know whether the reader is loaded yet */
    APL.surahNameEn = function (x) {
        if (typeof x === "number") return SN_EN[x - 1] || x;
        return x;
    };
})(window);
