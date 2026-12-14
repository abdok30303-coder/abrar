/* Extracts the real audioNow/tickAudioBadge from shell-widgets.js and runs them on stub players. */
var fs=require('fs'), src=fs.readFileSync(__dirname+'/../app/js/shell-widgets.js','utf8');
/* 14 Dec 2026: tickAudioBadge now sizes and places the badge through sizeAudioBadge(), which lives after
   it - the old extraction stopped at the end of tickAudioBadge, so the function it calls was missing and
   the whole file died with «sizeAudioBadge is not defined». The extraction runs to the end of
   sizeAudioBadge, and the sandbox gets the two things it reads: a style object on the element and
   global.innerWidth (the screens scale from 1920). */
var body=src.match(/function audioNow\(\)[\s\S]*?function sizeAudioBadge\(el\)[\s\S]*?\n    \}/)[0];
function run(players, el, vw){
    var APL={t:function(s){return s;},quranAudio:players.q,radio:players.r,audioPack:players.p};
    var document={getElementById:function(){return el;}};
    var global={innerWidth:vw||1920};
    var f=new Function('APL','document','global', body+'; return {audioNow:audioNow,tickAudioBadge:tickAudioBadge,sizeAudioBadge:sizeAudioBadge};');
    return f(APL,document,global);
}
var el={hidden:true,textContent:"",style:{}};
var M=run({q:{isPlaying:function(){return false;}},r:{isPlaying:function(){return false;}},p:{isPlaying:function(){return false;}}}, el);
if(M.audioNow()!=="")throw Error("nothing playing must give an empty label");
M.tickAudioBadge(); if(el.hidden!==true)throw Error("badge must stay hidden when nothing plays");

M=run({q:{isPlaying:function(){return true;}},r:{isPlaying:function(){return true;}},p:{isPlaying:function(){return true;}}}, el);
if(M.audioNow()!=="Quran recitation")throw Error("recitation wins over the radio");
M.tickAudioBadge(); if(el.hidden||el.textContent!=="\u266a Quran recitation")throw Error("badge text "+el.textContent);
/* 14 Dec 2026: the badge is sized from the screen, not fixed at 26px - 1920 is the ratio's own base */
if(el.style.fontSize!=="26px")throw Error("badge font size at 1920: "+el.style.fontSize);
if(el.style.top!=="64px")throw Error("badge top at 1920: "+el.style.top);
if(el.style.maxWidth!=="420px")throw Error("badge max width at 1920: "+el.style.maxWidth);
/* and it shrinks with the screen: 1280 is two thirds of 1920 */
M=run({q:{isPlaying:function(){return true;}}}, el, 1280); M.tickAudioBadge();
if(el.style.fontSize!=="17px")throw Error("badge font size at 1280: "+el.style.fontSize);

M=run({r:{isPlaying:function(){return true;}},p:{isPlaying:function(){return true;}}}, el);
if(M.audioNow()!=="Radio")throw Error("radio second");
M=run({p:{isPlaying:function(){return true;}}}, el);
if(M.audioNow()!=="Sound playing")throw Error("sound pack third");
/* a player that throws must not stop the badge */
M=run({q:{isPlaying:function(){throw new Error("boom");}},r:{isPlaying:function(){return true;}}}, el);
if(M.audioNow()!=="Radio")throw Error("a throwing player is skipped");
/* stopping turns it off again */
M=run({q:{isPlaying:function(){return false;}}}, el); M.tickAudioBadge();
if(el.hidden!==true)throw Error("badge hides when the sound stops");
console.log("PASS: home sound badge follows recitation, radio and sound packs, and hides when they stop");
