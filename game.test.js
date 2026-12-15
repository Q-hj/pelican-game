import test from 'node:test';
import assert from 'node:assert/strict';
import {Ride,Journey,levels,rating,starTargets} from './src/game.js';

test('coasting counts fish, recovers from barriers and finishes once',()=>{
  const ride=new Ride(),events={};
  for(let i=0;i<10000;i++)ride.step(1/90,0,false,k=>events[k]=(events[k]||0)+1);
  assert.equal(ride.distance,ride.level.length);
  assert.equal(events.finish,1);
  assert.ok(events.fish>0 && events.barrier>0 && ride.speed===14);
  assert.equal(events.fish,ride.fish);
});
test('jump clears hurdle, holding extends airtime without double jumping',()=>{
  for(const hold of [false,true]){
    const ride=new Ride();ride.distance=103;ride.speed=14;ride.jump();
    assert.equal(ride.jump(),false);
    for(let i=0;i<100;i++)ride.step(1/90,0,hold,k=>assert.notEqual(k,'barrier'));
    assert.equal(ride.y>0,hold);
    assert.ok(ride.fish>=4);
  }
});
test('steering stays on the pier',()=>{
  const ride=new Ride();
  for(const sign of [1,-1]){
    for(let i=0;i<150;i++)ride.step(1/90,sign,false,()=>{});
    assert.equal(ride.x,3.32*sign);
  }
});

function advance(r,frames,axis=0,hold=false){
  const events=[];
  for(let i=0;i<frames;i++)r.step(1/90,axis,hold,k=>events.push(k));
  return events;
}
test('opening choice is optional, single-use, and expires at five seconds',()=>{
  const r=new Ride();advance(r,449);
  assert.equal(r.choose('bad'),false);
  assert.equal(r.choose('magnet'),true);
  assert.equal(r.choose('dash'),false);
  assert.ok(r.remaining('magnet')>7.99);
  const missed=new Ride();advance(missed,450);
  assert.equal(missed.choose('shield'),false);
  assert.equal(missed.openingLeft,0);
  assert.equal(missed.openingUsed,false);
  assert.equal(new Ride().choose('dash'),true);
});
test('air dash can start mid-jump, steer, rise, cross barriers and land',()=>{
  const r=new Ride();r.jump();advance(r,18);const y=r.y;
  r.items=[{kind:'barrier',at:r.distance+1,x:0}];
  r.choose('dash');assert.equal(r.y,y);
  assert.deepEqual(advance(r,60,1,true),[]);
  assert.ok(r.y>3 && r.x>2 && r.speed>28);
  advance(r,60,-1);assert.ok(r.y<3 && r.x<0);
  advance(r,240);assert.equal(r.y,0);assert.equal(r.speed,14);
  assert.equal(r.remaining('dash'),0);
});
test('magnet collects across lanes, shield blocks one hit only',()=>{
  const r=new Ride();r.choose('magnet');r.speed=14;
  r.items=[{kind:'fish',at:1,x:3,y:3},{kind:'shield',at:5,x:0,y:1.35},
    {kind:'barrier',at:9,x:0},{kind:'barrier',at:13,x:0}];
  assert.deepEqual(advance(r,90),['fish','shield','blocked','barrier']);
  assert.equal(r.remaining('shield'),0);assert.ok(r.speed<14);
});
test('track pickups still work after the opening choice',()=>{
  const r=new Ride();r.choose('dash');
  const events=advance(r,900);
  assert.equal(events.filter(k=>k==='dash').length,1);
  assert.equal(r.choose('shield'),false);
});

test('all ten stages start at zero and can be completed first',()=>{
  assert.equal(levels.length,10);
  levels.forEach((level,i)=>{
    const book=new Journey(),r=new Ride(i);
    assert.equal(rating(i,book.best[i]),0);
    r.distance=level.length;
    assert.ok(book.complete(r));
    assert.equal(book.best.filter(n=>n!==null).length,1);
    assert.ok(!book.chapterDone(Math.floor(i/5)));
    const [,two,three]=starTargets[i];
    assert.deepEqual([0,1,two-1,two,three-1,three,three*2].map(n=>rating(i,n)),[0,1,1,2,2,3,3]);
  });
});
test('a lower replay score survives pending reward reload without replacing the best',()=>{
  const book=new Journey();
  for(const fish of [40,0]){
    const r=new Ride(0);r.distance=r.level.length;r.fish=fish;r.time=30;
    assert.ok(book.complete(r));
    if(fish)assert.ok(book.claim('dash'));
  }
  const saved=new Journey(JSON.parse(JSON.stringify(book)));
  assert.equal(rating(0,saved.pendingScore),1);
  assert.equal(rating(0,saved.best[0]),3);
  assert.equal(saved.pending,0);assert.ok(saved.claim('shield'));
  assert.equal(saved.best[0],5550);
});
test('a completed replay earns another choice',()=>{
  let book=new Journey();
  for(const index of [0,1,2,3,4,0]){
    const r=new Ride(index,book.stock);
    assert.equal(book.complete(r),false);
    assert.ok(r.items.every(item=>item.at<r.level.length));
    const events=advance(r,12000);
    assert.equal(events.filter(k=>k==='finish').length,1);
    assert.equal(book.complete(r),true);
    assert.equal(book.pending,index);
    book=new Journey(JSON.parse(JSON.stringify(book)));
    assert.equal(book.claim('invalid'),false);
    assert.equal(book.claim('dash'),true);
    assert.equal(book.claim('shield'),false);
    assert.equal(book.complete(r),false);
    assert.ok(book.current>=Math.min(index+1,4));
  }
  assert.ok(book.chapterDone(0));assert.equal(book.stock.dash,6);
});
test('mine progress and coast saves coexist; every stage can finish',()=>{
  const book=new Journey({cleared:2,stock:{dash:2}});
  assert.deepEqual(book.best.slice(0,3),[0,0,null]);
  assert.ok(book.best.every((n,i)=>rating(i,n)===0));
  for(let i=5;i<10;i++){
    const r=new Ride(i,book.stock);
    assert.ok(r.items.every(o=>o.at<r.level.length));
    assert.equal(advance(r,12500).filter(e=>e==='finish').length,1);
    assert.ok(book.complete(r));assert.ok(book.claim('shield'));
  }
  const restored=new Journey(JSON.parse(JSON.stringify(book)));
  assert.ok(restored.chapterDone(1)&&!restored.chapterDone(0));
  assert.deepEqual([restored.stock.shield,restored.stock.dash],[5,2]);
  assert.ok(restored.done(1)&&!restored.done(2));
});
test('double jump, dive, duck and ram have separate timing',()=>{
  const r=new Ride(5);r.items=[];r.jump();advance(r,30);assert.ok(r.jump());assert.ok(!r.jump());advance(r,23);assert.ok(r.y>3);
  for(let i=0;i<30;i++)r.step(1/90,0,false,()=>{},true);
  assert.ok(r.low && !r.y);
  r.items=[{kind:'beam',at:r.distance,x:0}];r.step(1/90,0,false,()=>{},true);assert.equal(r.impact,0);
  assert.ok(r.smash());assert.ok(!r.smash());r.items=[{kind:'crystal',at:r.distance+4,x:0}];
  assert.ok(advance(r,50).includes('shatter'));advance(r,230);assert.ok(r.smash());
});
test('free choice precedes stock; paid choices stack and expire without losing unused stock',()=>{
  const book=new Journey({cleared:1,stock:{dash:2,shield:1}});
  const r=new Ride(1,book.stock);
  assert.equal(r.choose('dash'),true);assert.equal(book.stock.dash,2);
  assert.equal(r.choose('magnet'),false);
  assert.equal(r.choose('dash'),true);assert.equal(r.remaining('dash'),6);
  assert.equal(book.stock.dash,1);
  assert.equal(r.choose('shield'),true);assert.equal(book.stock.shield,0);
  advance(r,450);
  assert.equal(r.choose('dash'),false);
  const saved=new Journey(JSON.parse(JSON.stringify(book)));
  assert.deepEqual(saved.stock,{dash:1,magnet:0,shield:0});
  assert.equal(new Ride(1,saved.stock).choose('shield'),true);
});
