# AI panel, batch 1 — 22 items (recorded 12 Dec 2026)

Recorded from the panel via main. Status: `open` until a row in the ledger says what was measured.
Priority order is the panel's.

## Priority 0 — correctness
1. Countdown does not match the clock by about an hour: bar 7:43 AM, Dhuhr 12:14 PM, expected 4h31m,
   counter says 3h30m44s. Re-check against the city-time fix (`a92a77f`) on Mecca and on Cairo, one
   screenshot with all three numbers and the arithmetic matching.

## Priority 1 — do right after the remote
2. «مضت» badge contrast 2.27:1, needs 4.5:1. Measure after the fix.
3. The «·» separator reads as the Arabic zero «٠» («١٢ · ديسمبر» reads «١٢٠ ديسمبر»). Same separator in
   the top bar, before «٣ رجب» and between counter units. Replace with a non-numeric separator.
4. Sunrise is past, not dimmed and carries no «مضت», while Fajr does. Unify or say it is not a prayer.
5. Yellow carries four meanings on one screen (focus, on, capsule, Dhuhr row). Yellow for focus only.

## Priority 2 — wording
6. «تنبيه الإقامة · مقفول» vs «مفعّل»: the opposite of «مفعّل» is «معطّل»; show an icon in both states.
7. Three near-identical entries: «خيارات» top, «الإعدادات» in Prayer, «الإعدادات» bottom.
8. «متابعة من حيث توقفت» with «صفحة ١ · الجزء ١» — wording should follow the state.
9. The «متابعة» bar is 75% empty and does not read as a button.
10. «آية اليوم» has 35% dead space on the left.
11. «الثلث الأخير من الليل» line has no container and no title.

## Priority 3 — layout
12. «م» separated from «١٢:١٤» by a wide gap; counter alignment.
13. Prayer cells look like buttons but cannot be pressed.
14. «خيارات» in the far corner — verify with a real navigation before changing.
15. Previous/next arrow direction — verify on a full screen before changing.
16. Adhkar: the «دخول البيت والخروج منه» card breaks the row (3 lines, neighbours 2).
17. Adhkar: the fifth row is a 20% sliver at the edge.
18. Radio: «أحمد الطرابلسي» appears twice in the reciter list.
19. Settings: dead space under the rows.
20. Home: the «متابعة» icon sits in the last RTL position.
21. Calculators: «ابدأ» inside a card that also carries the focus ring — two targets for one element.
22. Radio: the column title describes the category, not the content.

## Also seen by the owner in the 0.2.47 photo
23. The «متابعة من حيث توقفت» card is squashed (about 50px tall), its text is very small, the pause
    button touches the letters. Measure its height and line height against the other cards.
24. The gap between the verse card and the nav bar is too tight. Measure it.
