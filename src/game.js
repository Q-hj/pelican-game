export const LENGTH=1080;
export const OPENING=5;
export const POWERS={
  dash:{name:'空中冲刺',duration:3,color:'#ff8626'},
  magnet:{name:'吸鱼磁铁',duration:8,color:'#ad64f7'},
  shield:{name:'防撞护盾',duration:12,color:'#13bcd7'}
};
export const powerKeys=Object.keys(POWERS);
export const chapters=['第一章 · 蔚蓝海岸','第二章 · 赤岩矿谷'];
export const perChapter=5;
export const chapterOf=i=>Math.floor(i/perChapter);
export const levels=[
  {name:'晴湾码头',length:360,gap:40,lanes:[0,-1,0,1,0],arc:3,hint:'熟悉转向，沿着小鱼骑行',tint:'none'},
  {name:'椰林栈桥',length:520,gap:39,lanes:[0,1,0,-1,1,-1],arc:4,hint:'跟随鱼群，提前左右换道',tint:'saturate(1.16) hue-rotate(-7deg)'},
  {name:'飞鱼浅滩',length:680,gap:38,lanes:[0,-1,0,1,0,0],arc:2,hint:'沿弧线起跳，滑翔过栏',tint:'hue-rotate(10deg) saturate(1.12)'},
  {name:'逐浪海峡',length:860,gap:35,lanes:[0,1,-1,0,-1,1],arc:3,hint:'穿过双路障间的空隙',tint:'sepia(.18) saturate(1.28)'},
  {name:'落日灯塔',length:LENGTH,gap:32,lanes:[0,-1,1,0,1,-1,-1,1],arc:2,hint:'跳过整排横栏，冲向灯塔',tint:'sepia(.35) hue-rotate(-17deg) saturate(1.43)'}
  ,{name:'矿井入口',length:420,hint:'按住 S 或 ↓ 低头钻过矿梁',pattern:['beam','ore','beam','spring']},
  {name:'碎岩坡道',length:560,hint:'空中再按跳跃，飞越矿石堆',pattern:['ore','stack','spring','stack','beam']},
  {name:'交错轨道',length:700,hint:'避开横移矿车，空中按 ↓ 快速落地',pattern:['cart','ore','cart','beam','spring']},
  {name:'紫晶隧道',length:840,hint:'靠近紫晶墙时按 Shift 冲碎它',pattern:['crystal','cart','beam','crystal','stack']},
  {name:'熔光出口',length:1020,hint:'交替使用冲撞、二段跳和俯冲',pattern:['crystal','stack','beam','cart','spring','beam','crystal','cart','stack']}
];
export const cartX=(item,time)=>2.85*Math.sin(time*1.85+item.at*.21);
function mineCourse(index){
  const {length,pattern}=levels[index],objects=[];
  const gap=[48,46,43,41,37][index-perChapter];
  for(let i=0,at=48;at<length-16;i++,at+=gap){
    const kind=pattern[i%pattern.length];
    const x=kind==='ore'?[0,-2.4,2.4][i%3]:0;
    objects.push({kind,at,x,y:0});
    for(let j=-2;j<=2;j++){
      const arc=Math.cos(j*Math.PI/4);
      const height=kind==='stack'?3.25:kind==='ore'?1.85:kind==='spring'?2.7:0;
      objects.push({kind:'fish',at:at+j*4+(kind==='spring'?7:0),x:kind==='cart'?(i%2?2.4:-2.4):x,y:1+arc*height});
    }
    if(i%4===3 && at+20<length-10)objects.push({kind:powerKeys[(i-3)/4%3],at:at+20,x:0,y:1.35});
  }
  return objects;
}
export function course(index=0){
  if(chapterOf(index))return mineCourse(index);
  const {length,lanes,gap,arc}=levels[index],objects=[];
  for(let i=0,start=23;start+24<length;i++,start+=gap){
    const lane=lanes[i%lanes.length]*2.35;
    const jump=(i+1)%arc===0;
    for(let j=0;j<5;j++)objects.push({kind:'fish',at:start+j*4,x:lane,y:.99+(jump?Math.sin(j*Math.PI/4)*1.88:0)});
    const blocked=jump?[lane]:[lane===0?(i%2?-2.35:2.35):0];
    if(!jump && index>=3)blocked.push(lane===0?-blocked[0]:-lane);
    if(jump && index===4 && i%4===3)blocked.push(...[-2.35,0,2.35].filter(x=>x!==lane));
    for(const x of blocked)objects.push({kind:'barrier',at:start+8,x,y:0});
    if(i>=3 && i%3===0 && start+40<length)objects.push({kind:powerKeys[(i/3-1+index)%3],at:start+28,x:i===3?0:lane,y:1.35});
  }
  return objects;
}
// Use a clean run at normal speed as each course's reference score.
function points(fish,cleans,time){
  return Math.max(0,Math.round(fish*100+cleans*50+2000-time*15));
}
export const starTargets=levels.map((level,i)=>{
  const items=course(i);
  const fish=items.filter(o=>o.kind==='fish').length;
  const obstacles=items.filter(o=>['beam','cart','ore','stack','crystal'].includes(o.kind)).length;
  const reference=points(fish,obstacles,level.length/14);
  return [1,Math.ceil(reference*.60),Math.ceil(reference*.85)];
});
export function rating(index,score){
  return starTargets[index].filter(min=>score>=min).length;
}
export class Journey{
  constructor(data={}){
    // Old saves tracked consecutive clears but had no scores. Don't invent stars.
    this.best=levels.map((_,i)=>{
      const saved=data?.best?.[i];
      if(Number.isSafeInteger(saved)&&saved>=0)return saved;
      const count=chapterOf(i)?data?.mine:data?.cleared;
      return Number.isInteger(count)&&i%perChapter<count?0:null;
    });
    this.chapter=data?.chapter===1?1:0;
    this.pending=Number.isInteger(data?.pending)&&this.done(data.pending)?data.pending:null;
    this.pendingScore=this.pending!==null&&Number.isSafeInteger(data?.pendingScore)?data.pendingScore:null;
    this.stock=Object.fromEntries(powerKeys.map(k=>{
      const n=data?.stock?.[k];return [k,Number.isSafeInteger(n)&&n>=0?n:0];
    }));
  }
  get current(){
    const next=this.best.findIndex((score,i)=>chapterOf(i)===this.chapter && score===null);
    return next<0?(this.chapter+1)*perChapter-1:next;
  }
  done(i){return this.best[i]!=null;}
  chapterDone(chapter){return this.best.every((score,i)=>chapterOf(i)!==chapter || score!==null);}
  complete(ride){
    if(this.pending!==null || ride.awarded || ride.distance<ride.level.length)return false;
    ride.awarded=true;this.pending=ride.index;
    this.chapter=chapterOf(ride.index);
    this.pendingScore=points(ride.fish,ride.cleans,ride.time);
    this.best[ride.index]=Math.max(this.best[ride.index]??0,this.pendingScore);
    return true;
  }
  claim(kind){
    if(this.pending===null || !powerKeys.includes(kind))return false;
    this.stock[kind]++;this.pending=null;this.pendingScore=null;return true;
  }
}
export class Ride{
  x=0;y=0;vy=0;turn=0;distance=0;time=0;fish=0;speed=0;glide=false;impact=0;
  constructor(index=0,stock={}){
    this.index=index;this.level=levels[index];this.items=course(index);this.stock=stock;
  }
  openingUsed=false;
  expires={dash:0,magnet:0,shield:0};
  get openingLeft(){
    if(this.time>=OPENING-1e-9 || (this.openingUsed&&!powerKeys.some(k=>this.stock[k]>0)))return 0;
    return OPENING-this.time;
  }
  remaining(kind){return Math.max(0,this.expires[kind]-this.time);}
  choose(kind){
    if(!this.openingLeft || !powerKeys.includes(kind))return false;
    if(this.openingUsed){
      if(!(this.stock[kind]>0))return false;
      this.stock[kind]--;
    }else this.openingUsed=true;
    this.activate(kind,true);
    return true;
  }
  activate(kind,stack=false){
    this.expires[kind]=this.time+POWERS[kind].duration+(stack?this.remaining(kind):0);
    if(kind==='dash'){
      this.speed=31;this.impact=0;this.vy=0;this.glide=true;
    }
  }
  low=false;doubleUsed=false;burst=0;cooldown=0;cleans=0;
  jump(){
    if(this.remaining('dash')||this.low)return false;
    if(this.y===0&&!this.vy){this.vy=10.4;return true;}
    if(this.y>.2&&!this.doubleUsed){this.doubleUsed=true;this.vy=10.4;this.glide=false;return true;}
    return false;
  }
  smash(){
    if(this.cooldown>0||this.remaining('dash'))return false;
    this.burst=.65;this.cooldown=3;this.impact=0;return true;
  }
  step(dt,axis,hold,emit,down=false){
    if(this.distance>=this.level.length)return;
    this.time+=dt;
    const dash=this.remaining('dash')>0;
    this.cooldown=Math.max(0,this.cooldown-dt);this.burst=Math.max(0,this.burst-dt);
    this.low=!dash && down && !this.y && this.vy<=0;
    this.turn+=(axis-this.turn)*(1-Math.exp(-dt*(dash?20:14)));
    this.x=Math.max(-3.32,Math.min(3.32,this.x+this.turn*(dash?10:7)*dt));
    this.impact=Math.max(0,this.impact-dt);
    if(dash){
      this.glide=true;
      this.y+=((hold?3.65:2.45)-this.y)*(1-Math.exp(-dt*8));
    }else{
      this.speed=this.burst?23:Math.min(14,this.speed+dt*9);
      if(down&&this.y>0)this.vy=Math.min(this.vy,-16);
      this.glide=!down&&hold&&this.y>0&&this.vy<2.4;
      this.vy-=dt*(this.glide?7:25);
      if(this.glide)this.vy=Math.max(-2.6,this.vy);
      this.y=Math.max(0,this.y+this.vy*dt);
      if(!this.y){this.vy=0;this.glide=false;this.doubleUsed=false;this.low=down;}
    }
    this.distance=Math.min(this.level.length,this.distance+dt*this.speed);
    for(const item of this.items){
      if(item.used||Math.abs(item.at-this.distance)>1.1)continue;
      const dx=Math.abs(this.x-(item.kind==='cart'?cartX(item,this.time):item.x));
      let effect=item.kind;
      if(item.kind==='fish'){
        if(!this.remaining('magnet') && (dx>.97 || (!dash && Math.abs(this.y+1-item.y)>1.17)))continue;
        this.fish++;
      }else if(item.kind==='spring'){
        if(dx>1.6||this.y>.35||dash)continue;
        this.vy=14;this.low=false;this.doubleUsed=false;
      }else if(!powerKeys.includes(item.kind)){
        const kind=item.kind;
        const clear=dash || (kind==='beam'?this.low:
          kind==='crystal'?this.burst>0:
          kind==='stack'?this.y>2.7:
          dx>1.08 || this.y>(kind==='cart'?1.65:1.03) || this.burst>0);
        if(clear){
          if(kind==='crystal' || item.at<=this.distance){
            item.used=true;
            if(kind!=='barrier'){this.cleans++;emit(kind==='crystal'?'shatter':'clear');}
          }
          continue;
        }
        if(this.impact)continue;
        effect='barrier';
        if(this.remaining('shield')){
          this.expires.shield=0;effect='blocked';
        }else{
          this.speed=4;this.impact=1;
        }
      }else{
        if(dx>1.15 || (!dash && Math.abs(this.y+1-item.y)>1.55))continue;
        this.activate(item.kind);
      }
      item.used=true;emit(effect);
    }
    if(this.distance===this.level.length)emit('finish');
  }
}
