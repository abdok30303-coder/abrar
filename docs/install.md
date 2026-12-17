# التثبيت على تلفزيون سامسونج / Installing on a Samsung TV

ملف `.wgt` على فلاشة USB **مش** بيتثبّت على تلفزيون سامسونج. سامسونج بتثبّت الحزم عن طريق وضع المطوّر و`sdb`، أو من متجرها.
A `.wgt` file on a USB stick does **not** install on a Samsung TV. Samsung installs packages through developer mode plus `sdb`, or from its own store.

## الطريقة المتحققة / The verified route

1. **التلفزيون / TV:** افتح `Apps`، اكتب `12345` على الريموت، فعّل **Developer mode**، وبعدها اعمل إعادة تشغيل للتلفزيون.
   Open `Apps`, type `12345` on the remote, turn **Developer mode** on, then restart the TV.
2. **IP التلفزيون / The TV's IP:** `Settings` ← `General` ← `Network` ← `Network Status` ← `IP Settings` (أو من شاشة وضع المطوّر).
3. **الكمبيوتر / PC:** نزّل Tizen Studio (فيه `sdb`)، أو حزمة `sdb` لوحدها من Tizen.
   Install Tizen Studio (it ships `sdb`), or the standalone `sdb` CLI.
4. `sdb connect <TV-IP>`
5. `sdb install abrar-v<version>.wgt`

بعد كده التطبيق بيظهر في قائمة التطبيقات باسم «أبرار». معرّف الحزمة `abrarsalah.Abrar`.
The app then appears in the TV's app list as «أبرار». Package id `abrarsalah.Abrar`.

المصدر / Source: this is the procedure in the repository README ("Install on a TV (developer mode)"), which is the only install route that has been verified for this app.
