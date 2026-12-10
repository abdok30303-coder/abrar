# حزمة مراجعة أبرار 0.1.0 · Abrar 0.1.0 review package

الهدف: مراجعة تحويل «صلاة لانشر» إلى تطبيق عادي لمتجر سامسونج، قبل أي شغل تصميم أو ملفات متجر.
Goal: review the port of Salah Launcher into an ordinary Samsung store app, before design work and store assets.

- الريبو: `abdok30303-coder/abrar` (private) — كوميت `87b7e50`
- البناء: `releases/abrar-v0.1.0.wgt` — 27.7 MB، sha256 `3f7f5ecfe3119fe8081cd68cd7229507fbc9577c064c46380cf01e77d002d787`
- الاختبارات: 130/130 (`sh tools/run-tests.sh`) + اختبار تشغيل في DOM (`tools/ui-smoke.js`) بيفتح كل صفحة من غير أي throw
- الـdiff الكامل للملفات المهمة: `abrar-0.1.0.diff` في نفس المجلد

## ١) اللي اتغيّر — ملخص

| الملف | التغيير |
|---|---|
| `app/config.xml` | package `com.abrar.salah.Abrar`، نسخة 0.1.0، بدون `tizen:service` وبدون on-boot، صلاحيات مختصرة (شيلنا `system`, `packagemanager.info`, `tv.window`, `bluetooth*`), `background-support="disable"` |
| `app/js/system.js` | `detectVetro()` بقى دايمًا «مفيش Vetro»؛ `bridgeRequest`/`vetroGet`/`vetroPost`/`tvExec` بترفض فورًا (مفيش root ولا اتصال محلي) |
| `app/js/launcher.js` | الشاشة الرئيسية = ١٠ صفحات من أبرار (`virtualApps`)، `buildList` مابيقرأش تطبيقات التلفزيون، وشيلنا `bootCleanup` و`slowKeyRepeat` و`openSamsungHome` و`launchTube` و`openVlc` و`startBackdrops` |
| `app/js/apps.js` | stub: مفيش تعداد تطبيقات ولا فتح تطبيقات (`loadApps → []`) |
| `app/js/sources.js`, `folders.js`, `overlay.js` | stubs: مفيش HDMI ولا فولدرز ولا الطبقة |
| `app/js/updater.js`, `vetro-watch.js` | stubs: مفيش تحديث ذاتي ولا مراقبة Vetro |
| `app/js/background-engine.js` | stub: مفيش daemon؛ كل الدوال بترد «مش متاح» |
| `app/js/bg-daemon.js` | اتمسح (كان سكربت شل ١٠٠ كيلو للروت) |
| `app/bridge/`, `app/native/` | اتمسحوا (خدمة node ٢٤ ساعة + الهيلبر النيتيف) |
| `server/usage-count` | اتمسح (عدّاد استخدام + Cloudflare worker) |
| `app/js/prayer-alert.js` | مالمسناهوش: مسار `alarmSyncSystem` (Tizen AlarmAbsolute) بقى المسار الوحيد عمليًا لأن `APL.bgAudio.available()` بترد false دايمًا |
| النصوص | إعادة تسمية: Salah Launcher / صلاة لانشر / APL Overlay / APL Launcher Setup → أبرار/Abrar |

## ٢) أسئلة محددة لكلود ٢

1. **الأذان والتطبيق مقفول:** هل مسار `tizen.AlarmAbsolute` + `ApplicationControl` في `alarmSyncSystem` كافي لتطبيق عادي (مش لانشر) على Tizen 6.5؟ ابحث عن: هل الـalarm بيفتح التطبيق فعلًا لو مش في المقدمة؟ هل الصلاحية `http://tizen.org/privilege/alarm` كفاية، ولا محتاج `alarm.set`؟ هل فيه حد أقصى لعدد الـalarms المسجّلة (الكود بيسجّل أسبوع = ~٣٥ منبّه)؟
2. **pre-test سامسونج:** أي صلاحية أو API في `config.xml` متوقع تترفض في مراجعة المتجر؟ (بالأخص `application.launch`، `filesystem.read/write`، `unlimitedstorage`، `power`، `notification`، و`hwkey-event="enable"`).
3. **مسار الرجوع بعد الأذان:** في اللانشر كان الرجوع بيعتمد على `backTarget`/`hdmiSwitch` (روت). بعد الأذان إحنا الآن بنعمل `hide()` بس. على تطبيق عادي، إيه أفضل مسار رجوع للمدخل السابق بدون روت؟ (`tvwindow.getSourceList` + app-control `input_source`؟ ولا ده مقفول على تطبيق مش لانشر؟)
4. **`markNoVetro()` على طول:** بيخلي `DEFAULTS.homeReturn = false` وبيرمي listener. هل فيه مسار تاني في الكود بيعتمد على `homeReturn` أو `sys.noVetro()` بشكل هيبوظ الصوت أو الإشعارات؟
5. **الـstubs:** هل فيه مسار في الكود بيستخدم `APL.bgAudio` أو `APL.sources` من غير guard، بحيث الـstub يخلي الصوت أو الأذان في التطبيق نفسه يتعطل؟
6. **الأحجام:** 27.7 ميجا و٧٣٥ ملف — هل ده مقبول لمتجر سامسونج؟ (حد أقصى؟) ولو لأ، إيه أفضل حاجة نشيلها (data/ 32 ميجا وimages/ 14 ميجا).

## ٣) إزاي تتحقق

```sh
python3 tools/make-bundle.py && python3 tools/build-wgt.py && sh tools/run-tests.sh
npm install jsdom --no-save && node tools/ui-smoke.js
```
