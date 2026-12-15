import * as T from 'three';

export const V = T.Vector3;
export const pi = Math.PI;
const palette = new Map();
const globe = new T.SphereGeometry(1,32,20);
const cube = new T.BoxGeometry();
const pole = new T.CylinderGeometry(1,1,1,12);
const up = new V(0,1,0);
export function place(parent,obj,x=0,y=0,z=0){
  parent.add(obj); obj.position.set(x,y,z); return obj;
}
export const group=(p,...pos)=>place(p,new T.Group(),...pos);
export function mesh(p,geo,c,...pos){
  if(!c.isMaterial && !palette.has(c)) palette.set(c,new T.MeshStandardMaterial({color:c,roughness:.66}));
  const obj = new T.Mesh(geo,c.isMaterial?c:palette.get(c));
  obj.castShadow=obj.receiveShadow=true;
  return place(p,obj,...pos);
}
export function ball(p,c,x,y,z,a,b=a,d=a){
  const m=mesh(p,globe,c,x,y,z);m.scale.set(a,b,d);return m;
}
export function box(p,c,x,y,z,a,b,d){
  const m=mesh(p,cube,c,x,y,z);m.scale.set(a,b,d);return m;
}
export function link(m,a,b){
  const start=new V(...a), end=new V(...b);
  m.position.lerpVectors(start,end,.5);m.scale.y=start.distanceTo(end);
  m.quaternion.setFromUnitVectors(up,end.sub(start).normalize());return m;
}
export function rod(p,c,r,a,b){
  const m=mesh(p,pole,c);m.scale.set(r,1,r);return link(m,a,b);
}
export function pipe(p,c,r,points){
  const curve=new T.CatmullRomCurve3(points.map(v=>new V(...v)));
  return mesh(p,new T.TubeGeometry(curve,22,r,8,false),c);
}
export function ring(p,c,x,y,z,r,w){
  const m=mesh(p,new T.TorusGeometry(r,w,12,56),c,x,y,z);m.rotation.y=pi/2;return m;
}
// Static scenery shares draw calls, including differently coloured instances.
export function batch(parent){
  parent.updateWorldMatrix(true,true);
  const inverse=parent.matrixWorld.clone().invert(), sets=new Map();
  parent.traverse(m=>{
    if(!m.isMesh)return;
    if(!sets.has(m.geometry))sets.set(m.geometry,[]);
    sets.get(m.geometry).push(m);
  });
  parent.clear();
  for(const [g,list] of sets){
    const set=new T.InstancedMesh(g,new T.MeshStandardMaterial(),list.length);
    list.forEach((m,i)=>{
      set.setMatrixAt(i,new T.Matrix4().multiplyMatrices(inverse,m.matrixWorld));
      set.setColorAt(i,m.material.color);
    });
    set.receiveShadow=set.castShadow=true;parent.add(set);
  }
  return parent;
}
