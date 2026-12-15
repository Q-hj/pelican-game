import * as T from 'three';
import {pi,group,mesh,rod,pipe,ring,box,ball,link,batch} from './shapes.js';

const tire=0x192a40, chrome=0xc2e5ea, mint=0x07c7aa, cream=0xfffbee, red=0xf73428, orange=0xff8922;
const sides=[-1,1];
function bicycle(root){
  const frame=group(root);
  const wheels=sides.map(s=>{
    const hub=group(root,0,.54,s*.96);
    ring(hub,tire,0,0,0,.476,.067);
    ring(hub,cream,0,0,0,.442,.035);
    ring(hub,chrome,0,0,0,.409,.015);
    for(let i=0;i<16;i++){
      const t=i*pi/8;
      rod(hub,0x879ba7,.008,[i%2?.065:-.065,0,0],[0,.405*Math.sin(t),.405*Math.cos(t)]);
    }
    rod(hub,chrome,.065,[-.154,0,0],[.154,0,0]);
    for(const sign of sides)ball(hub,tire,.16*sign,0,0,.032,.045,.045);
    return batch(hub);
  });
  const crank=[0,.52,.08],saddle=[0,1.22,.32],fork=[0,1.25,-.73];
  rod(frame,mint,.052,crank,saddle);rod(frame,mint,.058,crank,[0,1.09,-.78]);
  rod(frame,mint,.047,[0,1.14,.3],fork);rod(frame,mint,.067,[0,1.05,-.79],[0,1.32,-.71]);
  for(const s of sides){
    const rear=[s*.122,.54,.96];
    rod(frame,mint,.032,rear,saddle);rod(frame,mint,.031,rear,[.12*s,.52,.08]);
    rod(frame,mint,.043,[s*.117,.54,-.96],[0,1.1,-.77]);
    ring(frame,tire,s*.162,.52,.08,.175,.019);
    for(const k of sides)rod(frame,tire,.012,[s*.162,.52+k*.17,.08],[s*.162,.54+k*.063,.96]);
  }
  rod(frame,chrome,.036,saddle,[0,1.42,.38]);
  ball(frame,0x753a29,0,1.37,.32,.19,.075,.34);
  rod(frame,chrome,.034,[0,1.28,-.72],[0,1.68,-.65]);
  pipe(frame,chrome,.034,[[-.54,1.76,-.68],[-.26,1.72,-.79],[0,1.68,-.65],[.26,1.72,-.79],[.54,1.76,-.68]]);
  for(const s of sides)rod(frame,0x693b29,.054,[.31*s,1.73,-.77],[s*.57,1.78,-.66]);
  ball(frame,tire,0,1.44,-.85,.12,.12,.105);ball(frame,0xffec92,0,1.44,-.913,.104,.104,.064);
  batch(frame);
  return wheels;
}

// Elliptical sections along the bill create a flat upper rim and a full, curved pouch.
function bill(p,color,sections){
  const points=[],index=[],n=32;
  sections.forEach(([z,top,bottom,width],i)=>{
    for(let j=0;j<n;j++){
      const angle=2*pi*j/n;
      points.push(Math.cos(angle)*width,(top+bottom)/2+Math.sin(angle)*(top-bottom)/2,-z);
      if(i){const a=i*n+j,b=i*n+(j+1)%n;index.push(a,b,a-n,b,b-n,a-n)}
    }
  });
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.setIndex(index);geo.computeVertexNormals();mesh(p,geo,color);
}
function pelican(parent){
  const body=group(parent),plumage=group(body);
  ball(plumage,cream,0,1.95,.2,.5,.59,.725).rotation.x=-.2;
  for(const s of [-1,0,1])ball(plumage,cream,.13*s,2.13,.85,.12,.12,.42).rotation.x=-.36;
  ball(plumage,cream,0,2.42,-.12,.35,.67,.355).rotation.x=-.34;
  ball(plumage,red,0,2.41,-.12,.406,.135,.415).rotation.x=.13;
  const scarf=group(body,0,2.44,.26);
  for(let i=0;i<2;i++)pipe(scarf,red,.086,[[0,0,0],[.04,.045,.3],[.1,.09-i*.2,.64],[.15,.19-i*.26,.99-i*.14]]).scale.x=1.45;
  const head=group(body,0,2.94,-.32),face=group(head);
  ball(face,cream,0,0,0,.55,.57,.55);
  ball(face,cream,0,-.19,-.08,.545,.363,.496);
  bill(face,0xff9225,[[.19,-.1,-.25,.13],[.36,-.09,-.47,.36],[.54,-.1,-.57,.386],[.79,-.12,-.59,.335],[1.03,-.135,-.54,.27],[1.28,-.15,-.4,.19],[1.45,-.16,-.25,.1],[1.51,-.19,-.2,.001]]);
  bill(face,0x94362a,[[.35,-.06,-.12,.35],[.54,-.08,-.135,.39],[1.25,-.12,-.18,.2],[1.51,-.17,-.2,0]]);
  bill(face,0xffc32d,[[.26,.04,-.085,.32],[.45,.07,-.1,.4],[.67,.045,-.11,.352],[1.18,-.014,-.145,.236],[1.43,-.06,-.17,.15],[1.51,-.085,-.207,.087],[1.54,-.13,-.2,0]]);
  const eyes=[];
  for(const s of sides){
    const eye=group(head,.405*s,.062,-.33);eye.rotation.y=-s*.78;
    ball(eye,0xfffbef,0,0,0,.139,.169,.062);
    ball(eye,0x14273d,-.008*s,0,-.046,.092,.127,.045);
    ball(eye,0xffffff,-.037*s,.05,-.087,.031);
    eyes.push(eye);
    ball(face,0xffad82,.49*s,-.125,-.229,.018,.057,.092).rotation.y=s*.38;
    ball(face,0xc3651a,.296*s,.008,-.706,.016,.015,.055).rotation.y=-.25*s;
    pipe(face,tire,.022,[[s*.535,.23,.105],[s*.518,-.045,.152],[s*.37,-.351,.134],[s*.19,-.46,-.08]]);
    ball(face,0xffc52b,s*.529,-.043,.146,.034,.056,.056);
  }
  const helmet=group(face,0,.224,.036);helmet.rotation.x=-.11;
  const dome=mesh(helmet,new T.SphereGeometry(1,48,24,0,2*pi,0,pi/2),red);dome.scale.set(.591,.47,.615);
  ball(helmet,0xb82724,0,.006,-.035,.608,.059,.69);
  ball(helmet,red,0,.038,-.062,.612,.063,.701);
  for(const s of [-1,1]){
    pipe(helmet,cream,.026,Array.from({length:13},(_,i)=>[s*.098,.463*Math.sin(i*pi/12),.61*Math.cos(i*pi/12)]));
    for(let j=-1;j<2;j++)ball(helmet,0x92212a,s*.539,.176,j*.137,.029,.069,.041).rotation.z=-s*.42;
  }
  batch(plumage);
  const wings=sides.map(s=>{
    const hinge=group(body,s*.38,2.18,.26);
    const feathers=group(hinge);feathers.rotation.x=-.36;
    ball(feathers,0xfffdf3,s*.099,-.04,-.34,.16,.232,.465);
    for(let j=0;j<3;j++)ball(feathers,j===2?0xc4d4e5:0xe4edf5,s*(.09+j*.012),.056-j*.137,-.675+j*.09,.107,.115,.38);
    batch(feathers);return hinge;
  });
  return {body,head,scarf,eyes,wings};
}
export function rider(scene){
  const root=group(scene),wheels=bicycle(root);
  const {body,head,scarf,eyes,wings}=pelican(root);
  const legs=sides.map(s=>{
    const foot=group(root),ankle=[.28*s,.55,0];
    const bar=rod(root,chrome,.026,[.18*s,.52,.08],ankle);
    box(foot,tire,0,-.056,0,.24,.058,.152);
    for(let i=-1;i<=1;i++)ball(foot,orange,i*.066,0,-.064,.067,.055,.18).rotation.y=-.22*i;
    const leg=rod(root,orange,.053,ankle,[.34*s,1.6,.24]);
    return {foot,bar,leg,s};
  });
  let flap=0,tuck=0;
  return {root,animate(t,dist,turn,glide,air,dt,low,dive,burst){
    tuck=T.MathUtils.damp(tuck,low?1:0,25,dt);
    body.rotation.x=-tuck*.58;
    body.scale.y=1-.28*tuck;
    body.position.z=1.26*tuck;
    wheels.forEach(w=>w.rotation.x=-dist/.54);
    const cycle=dist*1.46+.8;
    legs.forEach(({foot,bar,leg,s})=>{
      const y=.59+s*.22*Math.sin(cycle),z=.08+s*.22*Math.cos(cycle);
      foot.position.set(.295*s,y,z);foot.rotation.x=s*.23*Math.sin(cycle);
      link(bar,[.19*s,.52,.08],[.2*s,y-.06,z]);link(leg,[.29*s,y,z],[.325*s,1.72,.155]);
    });
    flap=T.MathUtils.damp(flap,glide?1:air?.31:0,10,dt);
    wings.forEach((w,i)=>{w.rotation.y=-sides[i]*flap*1.72;w.rotation.x=flap*(.43+.17*Math.sin(7*t));});
    body.position.y=.016*Math.sin(2*cycle)+.014*Math.sin(t*3);
    head.rotation.x=.04*Math.sin(t*2.4)-.08*flap;
    head.rotation.y=-turn*.22+.075*Math.sin(t*1.55);
    eyes.forEach(e=>e.scale.y=Math.min(1,.05+Math.abs((t+1)%4.35-2)*13));
    scarf.rotation.x=.12*Math.sin(8*t);scarf.rotation.y=.16*Math.sin(5*t)-turn*.48;
    root.rotation.set(.1*flap-(dive?.24:0)+(burst?.12:0),-turn*.19,-turn*.2);
  }};
}
