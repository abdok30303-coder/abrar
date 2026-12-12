/* Tafsir window: four looks under one saved key, a bottom button bar, and no four-point diamond ornaments anywhere. */
var fs=require('fs'), path=require('path'), root=path.join(__dirname,'..','app');
var q=fs.readFileSync(path.join(root,'js','quran.js'),'utf8'), css=fs.readFileSync(path.join(root,'css','custom.css'),'utf8'), hk=fs.readFileSync(path.join(root,'js','hikam.js'),'utf8');
if(q.indexOf('apl.tafsir.skin.v1')<0||q.indexOf('TAF_SKINS = 4')<0) throw Error('tafsir skin key/count missing');
[1,2,3].forEach(function(n){ if(css.indexOf('.mq__tf-s'+n+' ')<0) throw Error('skin '+n+' css missing'); });
if(q.indexOf('mq__tf-btns')>=0) throw Error('the tafsir window has no button bar, only the hint line');
if(q.indexOf('code === 427 || code === 428) { cycleTafSkin')<0) throw Error('CH must change the tafsir look');
if(hk.indexOf('2756')>=0||hk.indexOf('M130 3l12 12')>=0) throw Error('diamond ornament in hikam.js');
if(/\.mq__tf-orn\s*\{[^}]*rotate\(45deg\)/.test(css)) throw Error('diamond ornament in tafsir css');
/* 12 Dec 2026: LEFT is the previous wisdom; the look is CH and a held LEFT (the 6-button remote has no CH) */
if(hk.indexOf('c === 427 || c === 428) { var dsk')<0) throw Error('CH must change the wisdom look');
if(hk.indexOf('c === K.LEFT) step(-1)')<0) throw Error('LEFT must be the previous wisdom');
if(hk.indexOf('c === K.LEFT && e.repeat)')>=0) throw Error('a held LEFT must not change the look');
console.log('ok');
