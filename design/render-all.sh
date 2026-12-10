#!/bin/bash
cd /tmp/abrar
for p in 01-home 02-prayer 03-quran 03-quran-options 04-radio 04-radio-idle 05-adhkar 06-calculators 07-settings 08-system 09-states 09-states-2 09-states-3 10-hadith 14-khitma 15-tasks; do
  rm -rf /tmp/cp-$p
  google-chrome --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --window-size=1920,1080 --virtual-time-budget=3000 --user-data-dir=/tmp/cp-$p --screenshot=/tmp/shot/$p.png "file:///tmp/abrar/$p.html" >/dev/null 2>&1
  cp /tmp/shot/$p.png /downloads/abrar/
done
for p in 01-home 02-prayer 03-quran 04-radio 04-radio-idle 05-adhkar 06-calculators 07-settings 14-khitma 15-tasks; do
  rm -rf /tmp/cp-720-$p
  google-chrome --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --window-size=1280,720 --virtual-time-budget=3000 --user-data-dir=/tmp/cp-720-$p --screenshot=/tmp/shot/720-$p.png "file:///tmp/abrar/w-720p-$p.html" >/dev/null 2>&1
  cp /tmp/shot/720-$p.png /downloads/abrar/
  rm -rf /tmp/cp-1366-$p
  google-chrome --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --window-size=1366,768 --virtual-time-budget=3000 --user-data-dir=/tmp/cp-1366-$p --screenshot=/tmp/shot/1366-$p.png "file:///tmp/abrar/w-1366-$p.html" >/dev/null 2>&1
  cp /tmp/shot/1366-$p.png /downloads/abrar/
done
rm -rf /tmp/cp-sheet
google-chrome --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --window-size=1920,1080 --virtual-time-budget=6000 --user-data-dir=/tmp/cp-sheet --screenshot=/tmp/shot/sheet.png "file:///tmp/abrar/w-sheet.html" >/dev/null 2>&1
cp /tmp/shot/sheet.png /downloads/abrar/sheet-9-screens.png
echo DONE
