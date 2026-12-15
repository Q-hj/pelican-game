import * as T from 'three';
import {box,ball,mesh,batch} from './shapes.js';

export const cues={
  beam:'黄黑矿梁 · 按住下潜',cart:'横移矿车 · 跳起或换道',stack:'高墙 · 空中再跳一次',
  crystal:'紫晶墙 · 靠近后冲撞',spring:'弹跳板 · 对准中路',ore:'矿石 · 跳跃或绕行'
};
export function mineObjects(){
  const models=Object.fromEntries(Object.keys(cues).map(k=>[k,new T.Group()]));
  const {beam,cart,stack,ore,crystal,spring}=models;
  const stone=new T.DodecahedronGeometry(1),gem=new T.OctahedronGeometry(1);
  for(const side of [-1,1]){
    box(beam,0x4c3340,4*side,2,0,.34,4,.5);
    for(const h of [2.65,3.8])box(beam,0xffbe16,4*side,h,0,.41,.29,.6);
    for(const z of [-.42,.42])ball(cart,0x322636,side*.61,.3,z,.32,.32,.18);
    box(spring,0x27ffab,side*1.36,.18,0,.14,.25,2.4);
    for(const z of [-.48,.38])box(spring,0xffffff,.4*side,.26,z,.97,.08,.23).rotation.y=-side*.56;
  }
  box(beam,0xf6a81a,0,3.24,0,8,.97,.55);
  for(let j=-5;j<=5;j++)box(beam,0x342738,j*.7,3.24,.29,.32,1.02,.04).rotation.z=.36;
  for(const side of [-1,1])box(beam,0xffffff,side*.26,3.24,.35,.7,.17,.05).rotation.z=side*.61;
  box(cart,0xc24220,0,.93,0,1.87,.81,1.14);box(cart,0xffbd32,0,1.31,0,2,.17,1.21);
  box(spring,0x08765c,0,.1,0,2.8,.23,2.5);
  for(let j=-1;j<=1;j++){
    mesh(cart,stone,0x433347,j*.52,1.37,0).scale.set(.45,.38,.49);
    mesh(ore,stone,0xb75523,j*.52,.45,0).scale.set(.62,.68,.72);
  }
  for(let j=-5;j<=5;j++){
    mesh(crystal,gem,j%2?0x9b28f4:0xd76eff,j*.76,1.85,0).scale.set(.73,2.4+.28*Math.sin(j*3),.65);
    for(let i=0;i<3;i++)mesh(stack,stone,i%2?0x954829:0xd77635,j*.76,i*.84+.4,0).scale.set(.67,.67,.83);
  }
  for(const m of Object.values(models))batch(m);
  return models;
}
