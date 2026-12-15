import * as T from 'three';
import {pi,V,group,mesh,rod,box,ball,batch} from './shapes.js';

const white=0xfffbec, coral=0xed4231, navy=0x193d58;
const rough=new T.DodecahedronGeometry(1,0), puff=new T.IcosahedronGeometry(1,1);
let seed=17;
const rand=()=> (seed=seed*16807%2147483647)/2147483647;
function rock(p,c,x,y,z,a,b,d,geo=rough){const m=mesh(p,geo,c,x,y,z);m.scale.set(a,b,d);return m;}
function tower(p,x,z,s){
  const g=group(p,x,-1.15,z);g.scale.setScalar(s);
  rock(g,0xffdd94,0,-.2,0,5,1.3,4,puff);
  for(let i=0;i<15;i++){
    const a=i*2.4;rock(g,i%3?0x469e56:0x8cce52,2.7*Math.cos(a),.64,2.15*Math.sin(a),1,.44+rand()*.7,1);
  }
  for(let i=0;i<5;i++)mesh(g,new T.CylinderGeometry(1.17-i*.108,1.28-i*.108,1.38,16),i%2?coral:white,0,1.44+i*1.38,0);
  rod(g,navy,1.12,[0,7.6,0],[0,7.9,0]);rod(g,0xffce56,.64,[0,7.9,0],[0,9,0]);
  for(let i=0;i<8;i++){
    const a=pi*i/4;rod(g,navy,.055,[.64*Math.sin(a),7.87,.64*Math.cos(a)],[.64*Math.sin(a),9,.64*Math.cos(a)]);
  }
  mesh(g,new T.ConeGeometry(1.04,.94,16),coral,0,9.44,0);
  rod(g,navy,.046,[0,9.6,0],[0,10.9,0]);box(g,coral,0,10.56,.55,.06,.48,1.1);
  for(const y of [2.4,5.15])box(g,navy,1.28-y*.075,y,0,.07,.53,.33);
  batch(g);return g;
}
const leafGeo=(()=>{
  const g=new T.BufferGeometry(),v=[],f=[];
  for(let i=0;i<=8;i++){
    const u=i/8,w=.38*Math.sin(pi*u)**.65,h=2.65*u*(1-u)-.44*u;
    v.push(2.32*u,h-w*.67,-w,2.32*u,h,0,2.32*u,h-w*.67,w);
    if(i)for(let j=3*i;j<3*i+2;j++)f.push(j-3,j-2,j,j-2,j+1,j,j,j-2,j-3,j,j+1,j-2);
  }
  g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(f);g.computeVertexNormals();return g;
})();
function palm(p,x,y,z,s){
  const g=group(p,x,y,z);g.scale.setScalar(s);g.rotation.y=rand()*6;
  for(let i=0;i<9;i++)rod(g,i%2?0xa66538:0xb67c44,.218-i*.01,[i*i*.012,i*.45,0],[(i+1)**2*.012,(i+1)*.45+.02,0]);
  for(let i=0;i<11;i++){
    const leaf=mesh(g,leafGeo,[0x16895b,0x5bbd32,0x84d630,0x2cac55][i%4],.97,4,0);
    leaf.rotation.y=i*2.4;leaf.rotation.z=(i%3)*.3-.22;
  }
  for(let i=0;i<3;i++)rock(g,0x88411b,.91+Math.sin(i*2)*.2,3.84,Math.cos(i*2)*.22,.21,.24,.2);
}
function sail(p,x,z,s,color){
  const g=group(p,x,-1.1,z);g.scale.setScalar(s);
  rock(g,coral,0,0,0,.58,.42,1.75);box(g,white,0,.21,0,.81,.16,2.9);
  rod(g,navy,.04,[0,0,0],[0,4,0]);
  for(const k of [-1,1]){
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute([0,.54,.1*k,0,.54,1.34*k,0,k<0?3.94:3.25,.1*k],3));geo.setIndex([0,1,2,2,1,0]);geo.computeVertexNormals();
    mesh(g,geo,k>0?color:white);
  }
  return g;
}
function boardwalk(scene){
  const g=group(scene),boards=[0xe5ab6c,0xeeba7c,0xe6ad70,0xf0bb79,0xedae69];
  for(let i=-40;i<158;i++){
    const z=-i*.6;
    box(g,boards[Math.floor(rand()*5)],0,-.094,z,9,.18,.591);
    for(const s of [-1,1]){
      if(i%2===0)box(g,0xfff0cd,s*3.73,.002,z,.105,.007,1.2);
      for(let j=0;j<2 && i<23;j++)box(g,j?0xd8995e:0xffcf8c,s*rand()*4.25,-.004,z+rand()*.38-.19,.15+rand()*.66,.003,.017);
      if(i%6===0){
        const x=s*4.32;
        box(g,0xa26038,x,-.3,z,.26,2.58,.26);box(g,white,x,.93,z,.287,.21,.29);
        box(g,0xe78b47,x,.71,z,.266,.19,.27);
        box(g,0xc98a4c,x,.72,z-1.8,.127,.125,3.6);
        box(g,0xecbb79,x,.37,z-1.8,.083,.074,3.6);
      }
    }
  }
  batch(g);return g;
}
function landscape(scene){
  const g=group(scene);
  for(let i=-2;i<14;i++){
    const z=-12*i;
    rock(g,0xffdf95,13,-1.48,z,9.25,1.4,12,puff);
    rock(g,0x98d342,16,-.9,z,9,1.69,12,puff);
    rock(g,0x48b276,27,-1,z,12,6+rand()*13,14);
    palm(g,6.8+rand()*2,-.52,z,1+rand()*.65);
    for(let k=0;k<14;k++)rock(g,[0x73be27,0x239e56,0x388f4a,0xb7d733][k%4],5.7+rand()*5,-.12,z+rand()*11,.53+rand(),rand()*1.2,.8+rand());
    if(i%3===1){
      rock(g,0xffe2a3,-10,-1.6,z,5,1.42,5,puff);
      palm(g,-9,-.52,z,1.3);palm(g,-12,-.65,z+2,.94);
      for(let j=0;j<7;j++)rock(g,0x74ca38,-8-rand()*3,-.34,z+rand()*4-2,1,rand()+.4,1);
    }
  }
  batch(g);return g;
}
function skySea(scene){
  const sky=mesh(scene,new T.SphereGeometry(255,36,24),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 dir;void main(){float h=normalize(dir).y;vec3 color=mix(vec3(.73,.949,1.),vec3(.022,.53,.95),smoothstep(-.07,.32,h));gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
    }`}));sky.receiveShadow=sky.castShadow=false;
  const water=mesh(scene,new T.PlaneGeometry(440,440),new T.ShaderMaterial({uniforms:{time:{value:0},distanceRun:{value:0}},
    vertexShader:`varying vec3 v;void main(){v=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);}`,
    fragmentShader:`uniform float time;uniform float distanceRun;varying vec3 v;
    void main(){vec2 p=v.xz-vec2(0.,distanceRun);float d=length(cameraPosition-v);
    vec3 col=mix(vec3(.008,.84,.76),vec3(.004,.37,.79),smoothstep(5.,50.,d));
    float wave=sin(5.*p.x+sin(p.y*1.8+time)+time*1.8)+sin(p.y*3.+p.x*7.+time*.78)+cos(p.x*1.6-p.y*2.+time);
    col+=vec3(.63)*smoothstep(2.15,2.45,wave)*(1.-smoothstep(12.,55.,d));
    col+=.036*wave; col=mix(col,vec3(.68,.945,1.),smoothstep(44.,152.,d));gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
    }`}),0,-1.15,0);water.rotation.x=-pi/2;water.castShadow=water.receiveShadow=false;
  const far=group(scene);
  for(let i=0;i<33;i++){
    const a=i*2.4,x=Math.cos(a),z=Math.sin(a),h=7+rand()*25;
    const cloud=group(far,68*x,h,68*z);cloud.rotation.y=-a;
    for(let j=0;j<6;j++)rock(cloud,0xffffff,0,j===2?2:0,2.1*(j-2.5),2,1+rand()*2.75,3.5,puff);
    if(i%3===1)rock(far,0x58b7b5,83*x,-5,83*z,11,8+rand()*12,16);
  }
  batch(far);far.children.forEach(m=>m.castShadow=false);
  return {sky,water};
}
function canyon(scene){
  const g=group(scene);
  for(let j=-3;j<=17;j++){
    const z=-j*8;
    box(g,0x542739,0,-1.5,z,70,.4,8.02);
    for(const s of [-1,1]){
      const x=s*(9+rand()*2);
      for(let i=0;i<3;i++){
        const h=4+rand()*5;
        rock(g,[0xaf492d,0xe67d38,0xffb44d][i],x+s*i*1.8,i*3-2,z,4.4,h,6.5);
      }
      box(g,0x553340,s*3.5,.016,z,.15,.04,8.01);
      if(j%2===0){
        box(g,0x592d24,s*4.38,2.2,z,.28,5,.34);
        box(g,0xffab25,s*4.38,3.6,z,.52,.83,.52);
        for(let i=0;i<3;i++)rock(g,0x9645ce,s*(5+i*.39),.9,z+2+i*.35,.44,1.1+rand(),.5);
      }
    }
  }
  batch(g);return g;
}
export function world(scene){
  scene.fog=new T.FogExp2(0xb7ecff,.012);
  scene.add(new T.HemisphereLight(0xfffaff,0xffe3cc,1.88));
  const sun=new T.DirectionalLight(0xfff6dc,2.14);sun.position.set(7,13,-5);sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:.5,far:35});
  sun.shadow.mapSize.set(1536,1536);sun.shadow.normalBias=.018;sun.shadow.bias=-.0003;scene.add(sun);
  const {sky,water}=skySea(scene),road=boardwalk(scene),coast=landscape(scene);
  const intro=group(scene);tower(intro,-29,22,.82);
  const yacht=sail(intro,-20,13.5,.78,0xffbc22),yacht2=sail(intro,-27,.4,.68,0xff5b4c);
  const palms=group(intro);palm(palms,-5.85,-.8,-2.5,1.1);rock(palms,0xffdc8e,-7,-1.6,-2.6,2.7,1.3,3);batch(palms);
  const ships=[sail(scene,-16,-32,.84,0xffaf16),sail(scene,-26,-68,1.4,coral)];
  const mine=canyon(scene),end=group(scene),beacon=tower(end,-11,-6,1.32);
  for(const s of [-1,1])rod(end,coral,.13,[s*4,0,0],[s*4,5.9,0]);
  for(let i=0;i<20;i++)for(let j=0;j<3;j++)box(end,(i+j)%2?navy:white,-3.8+i*.4,4.84+j*.4,0,.4,.4,.08);
  const sunset=new T.Color(0xffac6b);
  return (t,d,home,camera,length,desert)=>{
    mine.visible=desert;mine.position.z=d%16;beacon.visible=!desert;
    water.visible=!desert;sky.visible=!desert;
    scene.background=desert?sunset:null;
    scene.fog.color.setHex(desert?0xffb678:0xb7ecff);
    sky.position.copy(camera.position);water.material.uniforms.time.value=t;water.material.uniforms.distanceRun.value=d;
    intro.visible=home&&!desert;road.position.z=d%3.6;coast.position.z=d%36;coast.visible=!home&&!desert;
    end.visible=length-d<122;end.position.z=d-length;
    yacht.rotation.x=.045*Math.sin(2*t);yacht2.rotation.x=.05*Math.cos(1.7*t);
    ships.forEach((m,i)=>{m.visible=!home&&!desert;m.position.z=(d+80-36*i)%112-112;m.rotation.x=.06*Math.sin(2*t+i)});
  };
}
