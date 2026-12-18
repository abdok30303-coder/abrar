# التثبيت على تلفزيون سامسونج / Installing on a Samsung TV

ملف `.wgt` على فلاشة USB **مش** بيتثبّت على تلفزيون سامسونج.
A `.wgt` file on a USB stick does **not** install on a Samsung TV.

**قبل أي حاجة: الحزمة المنشورة مش موقّعة.** مفيش جواها `author-signature.xml` ولا `signature1.xml`، وسامسونج بتشترط توقيع المطوّر قبل ما تقبل التثبيت على التلفزيون. فأي طريقة تثبيت لازم تكون بتوقّع الحزمة الأول.
**First: the published package is not signed.** It carries no `author-signature.xml` and no `signature1.xml`, and Samsung requires a developer signature before it installs on a TV. Any route below has to sign the package first.

## الطريقة الأساسية: Apps2Samsung / The main route: Apps2Samsung

1. **التلفزيون / TV:** افتح `Apps`، اكتب `12345` على الريموت، فعّل **Developer mode**، وبعدها اعمل إعادة تشغيل للتلفزيون.
   Open `Apps`, type `12345` on the remote, turn **Developer mode** on, then restart the TV.
2. **IP التلفزيون / The TV's IP:** `Settings` ← `General` ← `Network` ← `Network Status` ← `IP Settings` (أو من شاشة وضع المطوّر).
3. **الكمبيوتر / PC:** نزّل ملف `.wgt` من [صفحة الإصدارات](https://github.com/abdok30303-coder/abrar/releases/latest)، وافتح [Apps2Samsung](https://github.com/Apps2Samsung/Apps2Samsung/releases)، اختار تلفزيونك، اختار الملف، واضغط Install.
   Download the `.wgt` from the [releases page](https://github.com/abdok30303-coder/abrar/releases/latest), open [Apps2Samsung](https://github.com/Apps2Samsung/Apps2Samsung/releases), pick your TV, pick the file, press Install.

Apps2Samsung هو اللي بيعيد توقيع الحزمة بشهادة مطوّر قبل التثبيت، وده السبب إنه المسار الأساسي.
Apps2Samsung re-signs the package with a developer certificate before installing, which is why it is the main route.

## الطريقة التانية: `sdb` (بعد التوقيع) / The second route: `sdb` (after signing)

`sdb install` بيقبل الحزمة **لو كانت موقّعة** بشهادة مطوّر. الحزمة المنشورة مش موقّعة، فلازم توقّعها بنفسك الأول:
`sdb install` accepts the package **only when it is signed** with a developer certificate. The published one is not, so sign it yourself first:

1. اعمل شهادة مطوّر في Tizen Studio (`Certificate Manager`، نوع `Samsung`)، وسجّل الدخول بحساب مطوّر سامسونج المجاني.
   Create a developer certificate in Tizen Studio (`Certificate Manager`, type `Samsung`) and sign in with a free Samsung developer account.
2. وقّع الحزمة: `tizen package -t wgt -s <اسم الشهادة> -- app` (أو من Tizen Studio: `Project` ← `Build Signed Package`).
   Sign it: `tizen package -t wgt -s <certificate name> -- app` (or in Tizen Studio: `Project` ← `Build Signed Package`).
3. على التلفزيون: وضع المطوّر زي فوق، وبعدها من الكمبيوتر `sdb connect <TV-IP>` ثم `sdb install <الملف الموقّع>.wgt`.
   On the TV: developer mode as above, then from the PC `sdb connect <TV-IP>` and `sdb install <signed file>.wgt`.

بعد كده التطبيق بيظهر في قائمة التطبيقات باسم «أبرار». معرّف الحزمة `abrarsalah.Abrar`.
The app then appears in the TV's app list as «أبرار». Package id `abrarsalah.Abrar`.

## الأرضية / What it runs on

Tizen 6.0 فأحدث (موديلات 2021 وما بعدها). متجرّب على 6.5.
Tizen 6.0 or newer (2021 models and later). Tested on 6.5.
