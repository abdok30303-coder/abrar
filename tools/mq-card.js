"use strict";
var fs=require("fs"),path=require("path"),os=require("os"),cp=require("child_process");
var ROOT=process.argv[2]||"/tmp/abrar";
var CHROME=["/usr/bin/google-chrome","/usr/bin/chromium","/usr/bin/chromium-browser"].filter(function(p){return fs.existsSync(p);})[0];
var dir=fs.mkdtempSync(path.join(os.tmpdir(),"abrar-mqcard-"));
function copyTree(a,b){fs.mkdirSync(b,{recursive:true});fs.readdirSync(a,{withFileTypes:true}).forEach(function(e){var x=path.join(a,e.name),y=path.join(b,e.name);if(e.isDirectory())copyTree(x,y);else fs.copyFileSync(x,y);});}
["index.html","js","css","images","fonts","sounds","data"].forEach(function(n){var a=path.join(ROOT,"app",n);if(!fs.existsSync(a))return;if(fs.statSync(a).isDirectory())copyTree(a,path.join(dir,n));else fs.copyFileSync(a,path.join(dir,n));});
var PROBE="("+function(){
  function scan(){
    var rows=[],anims=[];try{anims=document.getAnimations();}catch(e){return {err:String(e).slice(0,40)};}
    for(var i=0;i<anims.length;i++){var a=anims[i],t=null,eff=null;try{eff=a.effect;t=eff&&eff.target;}catch(e){}
      if(a.playState!=="running")continue;
      rows.push((a.constructor&&a.constructor.name)+":"+(a.transitionProperty||a.animationName||"")+" on "+(t?(t.className||t.tagName):"?"));}
    return {running:rows.length,names:rows};
  }
  function W(ms){return new Promise(function(r){setTimeout(r,ms);});}
  var out={};
  (async function(){
    await W(2400);
    for(var mi=0;mi<2;mi++){
      var mode=mi===0?"on":"off";
      document.body.classList.toggle("reduce-motion",mode==="on");
      try{ if(APL.closeTop)APL.closeTop(); }catch(e){}
      await W(400);
      try{APL.prayerPage.openAdhkar();}catch(e){out[mode]={err:"open "+e};continue;}
      await W(1600);
      var cards=document.querySelectorAll(".adh-card");
      if(cards.length<2){out[mode]={err:"cards="+cards.length};continue;}
      cards[0].classList.add("is-focused");
      await W(500);
      var settled=scan();
      cards[0].classList.remove("is-focused");
      cards[1].classList.add("is-focused");
      var at0=scan();
      await W(660);
      var at660=scan();
      out[mode]={cards:cards.length,settled:settled.running,at0:at0.running,at660:at660.running,names:at0.names.slice(0,14)};
      cards[1].classList.remove("is-focused");
    }
    document.title="MQCARD"+JSON.stringify(out);
  })();
}.toString()+")()";
var index=path.join(dir,"index.html");
var html=fs.readFileSync(index,"utf8");
var ver="1";try{ver=(/"version":\s*"([^"]+)"/.exec(fs.readFileSync(path.join(ROOT,"app","js","build.js"),"utf8"))||[])[1]||"1";}catch(e){}
html=html.replace('<script src="js/build.js"></script>',"<script>try{localStorage.setItem('apl.newsSeen',"+JSON.stringify(ver)+");localStorage.setItem('apl.newsSeenEver','1');localStorage.setItem('apl.firstrun.city','1');localStorage.setItem('apl.prefs',JSON.stringify({language:'ar',prayerCity:'makkah'}));}catch(e){}</script>\n    <script src=\"js/build.js\"></script>");
html=html.replace("</body>","<script>setTimeout(function(){"+PROBE+";},2200);</script>\n</body>");
fs.writeFileSync(index,html);
var port=8987,server=cp.spawn("python3",["-m","http.server",String(port)],{cwd:dir,stdio:"ignore"});
setTimeout(function(){
  var dom="";
  try{dom=cp.execFileSync(CHROME,["--headless=new","--disable-gpu","--no-sandbox","--hide-scrollbars","--window-size=1920,1080","--virtual-time-budget=120000","--user-data-dir="+path.join(dir,"prof"),"--dump-dom","http://127.0.0.1:"+port+"/index.html"],{encoding:"utf8",maxBuffer:64*1024*1024,timeout:110000});}
  catch(e){console.log("FAIL browser: "+(e&&e.message));process.exit(1);}
  var m=/<title>([\s\S]*?)<\/title>/.exec(dom),t=m?m[1]:"";
  if(t.indexOf("MQCARD")!==0){console.log("FAIL probe: "+t.slice(0,90));process.exit(1);}
  var d=JSON.parse(t.slice(6));
  ["on","off"].forEach(function(mode){
    var x=d[mode]||{};
    if(x.err){console.log(mode+": ERROR "+x.err);return;}
    console.log("reduce-motion "+mode+": "+x.cards+" cards, settled "+x.settled+", after move "+x.at0+" running, at +660ms "+x.at660);
    (x.names||[]).forEach(function(n){console.log("    "+n);});
  });
  var bad=(d.on&&d.on.at0>0)||(d.on&&d.on.at660>0);
  console.log("ADHKAR CARD STILL MOVING UNDER REDUCE-MOTION: "+((d.on&&(d.on.at0||0))||0));
  try{server.kill("SIGKILL");}catch(e){}
  process.exit(bad?2:0);
},1500);
