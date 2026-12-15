import * as T from 'three';
import {V,group,box,ball,mesh,pi,batch} from './shapes.js';
import {world} from './world.js';
import {rider} from './rider.js';
import {Ride,Journey,levels,chapterOf,chapters,perChapter,cartX,POWERS,powerKeys,rating,starTargets} from './game.js';
import {mineObjects,cues} from './mine.js';
import {powerView,badge} from './powers.js';

const $=s=>document.querySelector(s);
const scene=new T.Scene(),camera=new T.PerspectiveCamera(39,1,.1,340);
const renderer=new T.WebGLRenderer({canvas:$('#view'),antialias:true});
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
let lowPower=false;
function resize(){
  renderer.setPixelRatio(lowPower ? Math.min(1,800/innerWidth) : Math.min(window.devicePixelRatio,1.5));renderer.setSize(innerWidth,innerHeight,false);
  camera.aspect=innerWidth/innerHeight;
}
resize();window.addEventListener('resize',resize);
const landscape=world(scene),bird=rider(scene);
function collectible(){
  const g=new T.Group();
  ball(g,0xffb514,0,0,0,.42,.28,.17);
  for(const s of [-1,1]){
    ball(g,0xff7713,.38,s*.08,0,.22,.093,.07).rotation.z=s*.66;
    ball(g,0x132e46,-.209,.052,s*.145,.045);
  }
  ball(g,0xff8411,.04,.22,0,.16,.114,.053);
  ball(g,0xfff3a4,-.053,-.12,0,.31,.14,.14);return batch(g);
}
function hurdle(){
  const g=new T.Group();
  for(const s of [-1,1]){
    box(g,0x603617,.61*s,.49,0,.135,.96,.13);
    box(g,0x54322a,.61*s,.071,0,.28,.14,.66);
    ball(g,0xffab12,.61*s,1,0,.111);
  }
  box(g,0xff4323,0,.628,0,1.72,.48,.22);
  for(let i=-2;i<=2;i++)box(g,0xfff9ec,.33*i,.628,0,.16,.5,.232).rotation.z=-.36;
  return batch(g);
}
const powers=powerView(scene,choose);
const templates={fish:collectible(),barrier:hurdle(),...powers.tokens,...mineObjects()};
const pool=Object.fromEntries(Object.keys(templates).map(k=>[k,[]]));
function obstacles(){
  const used=Object.fromEntries(Object.keys(pool).map(k=>[k,0]));
  if(mode!=='home')for(const item of ride.items){
    const z=ride.distance-item.at;
    if(z>5||z< -80||item.used)continue;
    const k=item.kind,n=used[k]++;
    if(!pool[k][n]){pool[k][n]=templates[k].clone();scene.add(pool[k][n]);}
    const obj=pool[k][n];obj.position.set(k==='cart'?cartX(item,ride.time):item.x,item.y,z);
    if(k==='fish'){
      obj.rotation.y=Math.sin(t*2+item.at)*.48;obj.position.y+=.12*Math.sin(4*t+item.at);
      if(ride.remaining('magnet') && z<0){
        const pull=Math.max(0,1+z/10)**2;
        obj.position.lerp(new V(ride.x,ride.y+1.8,0),pull);
      }
    }else if(POWERS[k]){
      obj.position.y+=.14*Math.sin(3*t);obj.rotation.z=.09*Math.sin(4*t);
    }
  }
  for(const k of Object.keys(pool))pool[k].forEach((m,i)=>m.visible=i<used[k]);
}
let mode='home',ride=new Ride(),t=0,tour=0,transition=0,until=0,audio,muted=false;
const keys=new Set();
function tone(freq,end,duration=.15,delay=0){
  if(muted||!audio)return;
  const snd=audio.createOscillator(),amp=audio.createGain(),at=audio.currentTime+delay;
  snd.type='sine';snd.frequency.setValueAtTime(freq,at);snd.frequency.exponentialRampToValueAtTime(end,at+duration);
  amp.gain.setValueAtTime(.095,at);amp.gain.exponentialRampToValueAtTime(.0001,at+duration);
  snd.connect(amp).connect(audio.destination);snd.start(at);snd.stop(at+duration);
}
function clock(s){return [Math.floor(s/60),Math.floor(s%60)].map(n=>String(n).padStart(2,'0')).join(':');}
function message(text,seconds){$('#notice').textContent=text;until=t+seconds;}
const saveKey='pelican.coast.chapter1';
function loadProgress(){
  try{return new Journey(JSON.parse(localStorage.getItem(saveKey)));}
  catch{return new Journey();}
}
const journey=loadProgress();
let selected=journey.current;
function saveProgress(){
  try{localStorage.setItem(saveKey,JSON.stringify(journey));}
  catch{$('#mapButton small').textContent='第一章 · 仅本次保存';}
}
let page=journey.chapter;
function label(i){return `${chapterOf(i)+1}-${i%perChapter+1}  ${levels[i].name}`;}
function stars(i,score){
  const count=rating(i,score??0);
  const icons=[0,1,2].map(n=>`<svg aria-hidden="true" class="${n<count?'earned':''}" viewBox="0 0 24 24"><path d="M12 2 15.1 8.4 22 9.4 17 14.3 18.2 21.3 12 18 5.8 21.3 7 14.3 2 9.4 8.9 8.4Z"/></svg>`);
  return `<div class="stars" role="img" aria-label="${count} 星，满分 3 星">${icons.join('')}</div>`;
}
function mapView(){
  $('#tabs').replaceChildren();
  chapters.forEach((title,i)=>{
    const tab=document.createElement('button');tab.textContent=title;
    tab.setAttribute('aria-pressed',String(page===i));
    tab.onclick=()=>{page=i;mapView();};$('#tabs').append(tab);
  });
  $('#routes').replaceChildren();
  levels.forEach((level,i)=>{
    if(chapterOf(i)!==page)return;
    const btn=document.createElement('button');
    btn.className=i===selected?'selected':'';
    const best=journey.best[i];
    const state=best?`最高 ${best} 分`:journey.done(i)?'已通关':'出发';
    btn.innerHTML=`<span>${page+1}-${i%perChapter+1}</span><div>${level.name} · ${level.length} 米<small>${level.hint}</small></div><em>${stars(i,best)}${state}</em>`;
    btn.onclick=()=>{selected=i;start();};
    $('#routes').append(btn);
  });
  $('#bag').textContent='奖励次数：'+powerKeys.map(k=>`${POWERS[k].name} ×${journey.stock[k]}`).join('　');
}
function rewardView(){
  $('#prizes').replaceChildren();
  for(const k of powerKeys){
    const btn=document.createElement('button');
    btn.append(badge(k),POWERS[k].name+' +1');
    btn.onclick=()=>claim(k);$('#prizes').append(btn);
  }
}
function claim(kind){
  if(mode!=='finish'||!journey.claim(kind))return;
  saveProgress();tone(790,1270,.36);
  $('#reward').hidden=true;
  $('#receipt').hidden=false;
  $('#receipt').textContent=`${POWERS[kind].name} +1 · 已存 ${journey.stock[kind]} 次`;
  for(const id of ['#resume','#back'])$(id).hidden=false;
  $('#routesLink').hidden=selected===levels.length-1;
  $('#resume').textContent=selected===levels.length-1?'章节选关':'下一关 · '+levels[selected+1].name;
}
function change(next){
  mode=next;document.body.dataset.mode=mode;keys.clear();message('',0);
  $('#overlay').hidden=!['map','pause','finish'].includes(next);
  $('#map').hidden=next!=='map';$('#result').hidden=next==='map';
  if(next==='map'){page=chapterOf(selected);mapView();}
  if(next==='finish'||next==='pause'){
    const done=next==='finish';
    $('#stageName').textContent=chapters[chapterOf(selected)]+' · '+label(selected);
    $('#result h2').textContent=done?(journey.chapterDone(chapterOf(selected))?chapters[chapterOf(selected)].slice(0,3)+'通关！':'关卡完成！'):'骑行暂停';
    $('#rating').hidden=!done;
    const score=journey.pendingScore;
    if(done){
      const nextTarget=starTargets[selected][rating(selected,score)];
      const goal=nextTarget?`下一星 ${nextTarget} 分`:'三星达成！';
      $('#rating').innerHTML=stars(selected,score)+(score===null?'暂无历史得分':`本局 ${score} 分 · ${goal}`);
    }
    $('#summary').textContent=done&&!ride.time?'上次通关奖励尚未领取':`小鱼 ${ride.fish} 条 · 用时 ${clock(ride.time)}`+(done?` · 最高 ${journey.best[selected]} 分`:'');
    $('#reward').hidden=!done;$('#receipt').hidden=true;
    for(const id of ['#resume','#retry','#routesLink','#back'])$(id).hidden=done;
    $('#resume').textContent='继续骑行';
    if(done)rewardView();
  }
  if(mode==='home'){
    selected=journey.current;ride=new Ride(selected,journey.stock);transition=0;
    $('#mapButton small').textContent=chapters[journey.chapter];
    $('#destination').textContent=label(selected)+' · 切换章节 ›';
  }
  $('#view').style.filter=mode==='home'||mode==='map'?'none':ride.level.tint||'none';
  last=performance.now();ui();
}
function start(){
  if(journey.pending!==null || !levels[selected])return;
  journey.chapter=chapterOf(selected);saveProgress();
  if(window.AudioContext){audio??=new AudioContext();audio.resume();}
  ride=new Ride(selected,journey.stock);transition=mode==='home'||mode==='map'?0:1;
  change('ride');tone(420,790,.36);message(ride.level.hint,2.5);
}
function pause(){if(mode==='ride')change('pause');else if(mode==='pause')change('ride');}
$('#start').onclick=start;$('#retry').onclick=start;$('#pause').onclick=pause;
$('#mapButton').onclick=$('#routesLink').onclick=()=>change('map');
$('#back').onclick=$('#closeMap').onclick=()=>change('home');
$('#resume').onclick=()=>{
  if(mode==='pause')return pause();
  if(mode!=='finish'||journey.pending!==null)return;
  if(selected===levels.length-1)return change('map');
  selected++;start();
};
function toggle(id,flag,on,off,label){
  $(id+' use').setAttribute('href','#'+(flag?on:off));$(id).setAttribute('aria-label',label);
}
$('#sound').onclick=()=>{muted=!muted;toggle('#sound',muted,'mute','volume',muted?'打开声音':'静音');tone(740,890);};
if(!document.fullscreenEnabled)$('#full').hidden=true;
$('#full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{message('当前窗口不支持全屏',2);}};
document.onfullscreenchange=()=>toggle('#full',document.fullscreenElement,'shrink','expand',document.fullscreenElement?'退出全屏':'全屏');
function choose(kind){
  if(mode!=='ride'||!ride.choose(kind))return;
  saveProgress();event(kind);ui();
}
function press(code){
  if(mode!=='ride')return;
  const number=/^(?:Digit|Numpad)([1-3])$/.exec(code);
  if(number){choose(powerKeys[number[1]-1]);return;}
  keys.add(code);
  if(code==='Space'&&ride.jump())tone(ride.doubleUsed?550:255,ride.doubleUsed?990:654,.29);
  if((code==='ShiftLeft'||code==='ShiftRight')&&ride.smash())tone(177,880,.27);
}
window.onkeydown=e=>{
  if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault();
  if(e.repeat)return;
  if(mode==='finish'&&journey.pending!==null){
    const n=/^(?:Digit|Numpad)([1-3])$/.exec(e.code);
    if(n)claim(powerKeys[n[1]-1]);return;
  }
  if(e.code==='Escape'&&mode==='map'){change('home');return;}
  if(e.code==='Escape'||e.code==='KeyP')pause();
  else if(e.code==='Space'&&mode==='home')start();else press(e.code);
};
window.onkeyup=e=>keys.delete(e.code);
window.onblur=()=>{if(mode==='ride')pause();};
document.onvisibilitychange=()=>{if(document.hidden&&mode==='ride')pause();};
for(const btn of document.querySelectorAll('[data-key]')){
  btn.onpointerdown=e=>{e.preventDefault();btn.setPointerCapture(e.pointerId);press(btn.dataset.key);};
  btn.onlostpointercapture=()=>keys.delete(btn.dataset.key);
}
function event(kind){
  if(kind==='spring'){tone(240,1090,.42);message('弹跳板！',.55);}
  else if(kind==='shatter'){tone(940,178,.26);message('紫晶击破 +50',.75);}
  else if(kind==='fish'){
    tone(805,1190,.18);tone(1210,1410,.17,.075);
    $('#count').animate([{transform:'scale(1.55)',color:'#ff8610'},{transform:'scale(1)'}],{duration:220});
  }else if(kind==='barrier'){tone(170,41,.41);message('撞到路障，减速了！',1.2);}
  else if(kind==='blocked'){tone(670,310,.26);message('护盾挡住了路障！',1.1);}
  else if(POWERS[kind]){
    tone(310,1080,.4);tone(540,1500,.34,.11);
    message({dash:'冲刺中 · 左右穿梭，按住跳跃升高',magnet:'自动吸取全路段的小鱼',shield:'可抵挡一次碰撞'}[kind],1.8);
  }else if(kind==='finish'&&journey.complete(ride)){saveProgress();change('finish');[523,659,784,1046].forEach((n,i)=>tone(n,n,.48,.13*i));}
}
function ui(){
  powers.update(ride,mode,t);
  const next=ride.items.find(o=>!o.used&&o.at>=ride.distance&&o.at-ride.distance<30&&cues[o.kind]);
  const near=next&&next.at-ride.distance<13;
  $('#cue').textContent=next&&!ride.remaining('dash')?(near&&next.kind==='crystal'?'现在冲撞！':cues[next.kind]):'';
  const ready=ride.cooldown?ride.cooldown.toFixed(1)+'s':'就绪';
  $('#ability').textContent=`Shift 冲撞 ${ready} · ↓ 下潜 · 空格二段跳`;
  $('#ram').textContent=ride.cooldown?ready:'冲撞';
  $('#count').textContent=ride.fish;$('#time').textContent=clock(ride.time);
  $('#bar i').style.width=ride.distance/ride.level.length*100+'%';
  $('#remaining').textContent=`${label(ride.index)} · 剩余 ${Math.ceil(ride.level.length-ride.distance)} 米`;
  $('#flash').style.opacity=Math.max(0,ride.impact*2-1);
  if(t>until)$('#notice').textContent='';
}
const target=new V();
function render(dt){
  const home=mode==='home'||mode==='map',narrow=camera.aspect<=1.1;
  if(home||mode==='ride')t+=dt;
  if(home)tour+=dt*1.87;
  if(mode==='ride'){
    transition=Math.min(1,transition+dt*.75);
    const axis=Number(keys.has('ArrowRight')||keys.has('KeyD'))-Number(keys.has('ArrowLeft')||keys.has('KeyA'));
    for(let left=dt;left>0;left-=1/90)ride.step(Math.min(left,1/90),axis,keys.has('Space'),event,keys.has('KeyS')||keys.has('ArrowDown'));
  }
  const f=transition*transition*(3-2*transition);
  const boost=ride.remaining('dash') ? Math.min(1,ride.y/2,ride.remaining('dash')*3) : 0;
  const angle=(1-f)*1.985+.105*f;
  const radius=T.MathUtils.lerp(narrow?Math.max(10.45,4.55/camera.aspect):7.39,narrow?11.2:8.3,f);
  const center=ride.x*.84;
  camera.position.set(center+radius*Math.sin(angle),T.MathUtils.lerp(2.95,5.25+ride.y*.48,f),radius*Math.cos(angle));
  camera.fov=T.MathUtils.lerp(38,54,f)+boost*10;camera.updateProjectionMatrix();
  camera.projectionMatrix.elements[8]=narrow?0:-.44*(1-f);
  camera.projectionMatrix.elements[9]=narrow?.105*(1-f):0;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  target.set(center,T.MathUtils.lerp(1.81+ride.y*.85,1.37+ride.y*.42,f),-.12-5.8*f);
  camera.lookAt(target);
  bird.root.position.set(ride.x,ride.y,0);
  bird.animate(t,home?tour:ride.distance,ride.turn,ride.glide,ride.y>0,dt,ride.low,ride.vy< -13,ride.burst>0);
  landscape(t,ride.distance,home||f<.44,camera,ride.level.length,!!chapterOf(ride.index)&&!home);obstacles();ui();renderer.render(scene,camera);
}
let last=performance.now(),slowFrames=0;
function tick(now){
  const elapsed=(now-last)/1000;
  if(elapsed<=0 || (mode!=='ride' && elapsed<1/32))return;
  last=now;
  if(!lowPower && elapsed>.065 && ++slowFrames>=5){
    lowPower=true;
    renderer.shadowMap.enabled=false;
    resize();
  }
  const frozen=mode==='pause'||mode==='finish';
  render(frozen?0:Math.min(elapsed,.25));
}
if(journey.pending!==null){selected=journey.pending;ride=new Ride(selected,journey.stock);change('finish');}
else change('home');
renderer.setAnimationLoop(tick);
// Some embedded browsers stop animation callbacks while their pane is inactive.
setInterval(()=>{
  const now=performance.now();
  if(!document.hidden && now-last>100 && (mode==='ride'||mode==='home'))tick(now);
},60);
