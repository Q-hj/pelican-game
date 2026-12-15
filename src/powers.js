import * as T from 'three';
import {group,mesh,ball} from './shapes.js';
import {OPENING,POWERS,powerKeys} from './game.js';

const paths={
  dash:'M57 10 21 56 H44 L38 90 80 42 H55 L67 10Z',
  magnet:'M17 21 H37 V55 A13 13 0 0 0 63 55 V21 H83 V55 A33 33 0 0 1 17 55Z',
  shield:'M50 10 82 23 V46 Q82 72 50 90 Q18 72 18 46 V23Z'
};
// Reuse the same badges on the buttons and the floating track pickups.
export function badge(kind){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=200;
  const c=canvas.getContext('2d');c.scale(2,2);
  c.fillStyle='#103956';c.beginPath();c.arc(50,50,50,0,Math.PI*2);c.fill();
  c.fillStyle=POWERS[kind].color;c.strokeStyle='white';c.lineWidth=5;
  c.beginPath();c.arc(50,50,44,0,Math.PI*2);c.fill();c.stroke();
  c.fillStyle='white';c.fill(new Path2D(paths[kind]));
  if(kind==='magnet'){c.fillStyle='#633199';for(const x of [17,63])c.fillRect(x,33,20,5);}
  if(kind==='shield'){c.fillStyle='#0886aa';c.fill(new Path2D('M50 21 72 30 V46 Q72 64 50 77Z'));}
  return canvas;
}
export function powerView(scene,choose){
  const $=s=>document.querySelector(s);
  const picker=$('#powers'),active=$('#activePower'),timer=$('#seconds');
  const tokens={},chips={},buttons={};
  powerKeys.forEach((kind,i)=>{
    const icon=badge(kind),power=POWERS[kind];
    const texture=new T.CanvasTexture(icon);texture.colorSpace=T.SRGBColorSpace;
    const token=new T.Sprite(new T.SpriteMaterial({map:texture,transparent:true,depthWrite:false}));
    token.scale.setScalar(1.52);tokens[kind]=token;
    const button=document.createElement('button');
    button.innerHTML=`<kbd>${i+1}</kbd>${power.name}`;
    buttons[kind]=button;
    button.append(document.createElement('small'));
    button.prepend(icon);button.onclick=()=>choose(kind);$('#choices').append(button);
    const chip=document.createElement('span');chip.style.borderColor=power.color;
    active.append(chip);chips[kind]=chip;
  });
  const trails=group(scene);
  const streak=new T.ConeGeometry(.055,3.25,7);
  for(const side of [-1,1])for(let i=0;i<3;i++){
    const mat=new T.MeshBasicMaterial({color:i===1?0xffac25:0xfff7b5,transparent:true,opacity:.85,depthWrite:false});
    const m=mesh(trails,streak,mat,side*(1.12+i*.14),1.93+i*.1,1.76);
    m.rotation.x=Math.PI/2;m.castShadow=false;
  }
  const bubble=ball(scene,new T.MeshBasicMaterial({color:0x26e8ff,transparent:true,opacity:.22,depthWrite:false}),0,0,0,1.5,2,2.1);
  bubble.castShadow=false;
  function update(ride,mode,t){
    const left=ride.openingLeft;
    picker.hidden=mode!=='ride'||!left;
    if(!picker.hidden){
      $('#allowance').textContent=ride.openingUsed?'使用奖励次数 · 同类延时':'首次免费 · 之后消耗奖励';
      for(const k of powerKeys){
        const n=ride.stock[k]||0;
        buttons[k].disabled=ride.openingUsed&&!n;
        buttons[k].lastChild.textContent=n?'+'+n:'';
      }
      timer.textContent=(Math.ceil(left*10)/10).toFixed(1)+' 秒';
      picker.style.setProperty('--left',left/OPENING);
    }
    active.classList.toggle('above',!picker.hidden);
    active.hidden=mode!=='ride';
    for(const k of powerKeys){
      const remaining=ride.remaining(k);
      chips[k].hidden=!remaining;
      if(remaining)chips[k].textContent=POWERS[k].name+' · '+Math.ceil(remaining)+' 秒';
    }
    trails.visible=!!ride.remaining('dash')||ride.burst>0;trails.position.set(ride.x,ride.y,0);
    trails.rotation.y=-ride.turn*.31;trails.scale.z=.98+.14*Math.sin(t*29);
    bubble.visible=!!ride.remaining('shield');bubble.position.set(ride.x,ride.y+1.87,0);
  }
  return {tokens,update};
}
