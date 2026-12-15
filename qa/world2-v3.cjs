'use strict';
// node qa/world2-v3.cjs。主线和试炼使用按键决策器。机关边界与招式单测独立构造场景。
const assert=require('node:assert/strict');
global.window=global;
let now=1_800_000_000_000;
Date.now=()=>now;
const storage=new Map();
global.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)};
for(const name of ['battle','badges','save','trial','night','transfer','menus','book'])require('../star-'+name+'.js');
const {controls}=require('./star-routes.cjs');
const {Battle,stages,names,items}=StarBattle;
const {Save,key}=StarSave;
const {encode,decode,restore}=StarTransfer;
const dt=1/120;
function repeat(n,fn){for(let i=0;i<n;i++)fn(i)}
function almost(a,b){assert.ok(Math.abs(a-b)<1e-7,a+' vs '+b)}
const records=n=>Array.from({length:n},(_,i)=>({stars:3,best:12.25+i}));
function saveWith(n){
  storage.clear();
  const s=new Save();
  s.d.normal=records(n);
  return s;
}
function inAct(index,act){
  const g=new Battle(index,{solo:false});
  for(let i=1;i<=act;i++)g.loadAct(i);
  return g;
}
const retry=(index,extra={})=>new Battle(index,{retry:true,solo:false,...extra});
function complete(g,acts){
  let ticks=0;
  const seen=new Set([g.act]),shifts=[];
  while(!g.result&&ticks++<120*120){
    const previous=g.shift;
    g.step(dt,...controls(g));
    if(!previous&&g.shift)shifts.push(g.shift.total);
    seen.add(g.act);
  }
  assert.equal(g.result,'win',g.level.title+' / '+g.objective());
  assert.deepEqual([...seen],acts);
  assert.deepEqual(shifts,acts.slice(1).map(n=>g.level.boss&&n===2?.45:.35));
}
{
  const save=saveWith(0);
  assert.equal(stages.length,12);
  const titles=new Set();
  for(const [i,s] of stages.entries()){
    assert.equal(s.acts.length,3);
    s.acts.forEach(a=>titles.add(a.name));
    assert.equal(save.unlocked(i),true);
    if(i<11)assert.equal(save.unlocked(i+1),false);
    // 用第一卷的实际收入强化两人的共用主手，第二卷延续本档。
    if(i===6){
      for(const rank of [1,2]){
        save.upgrade('wand');assert.equal(save.d.ranks.wand,rank);
      }
    }
    const g=new Battle(i,save.options());
    complete(g,[0,1,2]);
    assert.equal(g.starsWon,3,s.title);
    assert.ok(save.reward(g).first);
    assert.equal(save.reward(g),undefined);
    assert.equal(save.done,i+1);
    assert.equal(save.stars,3*(i+1));
    assert.equal(save.pageStars(0),Math.min(i+1,6)*3);
    assert.equal(save.pageStars(6),Math.max(i-5,0)*3);
    assert.equal(save.page,i>=5?6:0);
    assert.equal(save.itemOpen('compass'),save.done>=9);
    assert.equal(save.itemOpen('nova'),save.done>=10);
    save.d.hard=true;
    assert.equal(save.unlocked(0),i>=5);
    assert.equal(save.unlocked(6),i===11);
    save.d.hard=false;
  }
  assert.equal(titles.size,36);
  save.focus(0);assert.equal(save.d.selected,5);
  save.focus(6);assert.equal(save.d.selected,11);
  assert.deepEqual(decode(encode(save.d)),save.d);
  console.log('PASS 12 campaign routes, 36 acts, 36 stars, one reward per victory, two chart unlocks');
}
{
  // 两个玩家必须都到门口。最后一帧才重建台面和敌群，倒计时中不重复结算。
  const g=new Battle(0,{solo:false});
  g.started=true;
  const [h,m]=g.team;
  h.x=608;g.enemies=[];
  g.progress(dt);assert.ok(!g.gate,'star not collected');
  g.pickup=null;repeat(89,()=>g.progress(dt));assert.equal(g.actWave,2);g.enemies=[];g.progress(dt);assert.ok(g.gate&&!g.shift);
  Object.assign(h,{hp:3,cd:2.25,wind:.18,combo:2,chain:.53,shots:8});
  Object.assign(m,{x:596,hp:4,cd:7.35,gold:true});
  g.charge=73;
  for(const list of [g.attacks,g.bullets,g.risks,g.stars])list.push({});
  const state=()=>[g.charge,...g.team.map(p=>[p.hp,p.cd,p.wind,p.combo,p.chain,p.shots,p.gold,p.kit.join()])];
  const before=state();
  g.progress(dt);
  assert.equal(g.shift.left,.35);
  for(const list of [g.attacks,g.bullets,g.risks,g.stars])assert.equal(list.length,0);
  repeat(41,()=>g.step(dt));assert.equal(g.act,0);
  g.step(dt);assert.equal(g.act,1);assert.deepEqual(state(),before);
  assert.ok(g.team.every(p=>p.x<160));
  const p=g.platforms[0];h.x=p.x+33;h.y=p.y;g.onFloor(h,p);
  repeat(60,()=>g.terrain(dt));assert.notEqual(p.x,p.bx);
  almost(h.x-p.x,33);almost(g.pickup.x,g.platforms[1].x+g.platforms[1].w/2);
  const sea=inAct(6,0);sea.terrain(.5);assert.notEqual(sea.platforms[0].y,sea.platforms[0].by);
  almost(sea.pickup.y,sea.platforms[2].y-28);
  const snow=inAct(2,0),dry=inAct(0,0);
  for(const b of [snow,dry]){b.team[0].vx=150;b.move(b.team[0],{},dt)}
  assert.ok(snow.team[0].vx>dry.team[0].vx);
  for(const index of [4,10]){
    const b=inAct(index,index===4?1:0),p=b.platforms[0];
    b.onFloor(b.team[0],p);
    repeat(191,()=>b.terrain(dt));assert.ok(!p.off&&p.blink);
    b.terrain(dt);assert.ok(p.off&&!b.team[0].ground);
    repeat(287,()=>b.terrain(dt));assert.ok(p.off);
    b.terrain(dt);assert.ok(!p.off);
  }
  const phase=inAct(10,1),[sun,moon]=phase.platforms;
  phase.terrain(2.399);assert.ok(!sun.off&&!sun.blink&&moon.off);
  phase.terrain(.002);assert.ok(sun.blink);
  phase.terrain(.8);assert.ok(sun.off&&!moon.off&&!sun.blink);
  const wind=inAct(8,0);wind.team[0].x=202;wind.terrain(dt);assert.ok(wind.team[0].vy<0);
  const breeze=inAct(8,1);breeze.terrain(1);assert.ok(breeze.gust>0);
  breeze.terrain(2);assert.ok(breeze.gust<0);
  const gate=inAct(4,0),hero=gate.team[0];
  hero.x=16;gate.interact(hero);assert.ok(hero.x>570);
  hero.kit[0]='fan';gate.launch(hero,{x:619,y:190},0,610,20,{range:.59,interval:1});
  gate.projectiles(dt);assert.ok(gate.bullets[0].x<70&&!gate.bullets[0].back);
  console.log('PASS 42-tick gate, combat state, moving/tidal platforms, ice, clouds, phase warning, wind, portal and fan');
}
{
  for(const [index,act] of [[0,2],[2,1],[6,1]]){
    const g=inAct(index,act),o=g.nodes[0],e=g.enemies[0];
    for(let n=o.n;n>0;n--){
      g.strike(o,25,g.team[0]);assert.equal(!!o.on,n===1);g.terrain(.2);
    }
    if(index===0)assert.ok(e.hp<e.max);
    if(index===2)assert.equal(g.freeze,2);
    if(index===6){
      assert.equal(o.kind,'spring');g.team[0].x=o.x;
      g.interact(g.team[0]);assert.ok(g.team[0].vy<-431);
    }
  }
  for(const i of [2,6]){
    const g=inAct(i,2);
    g.terrain(8.1);g.progress(dt);
    assert.equal(g.enemies.length,6);assert.ok(g.lamp.second);g.terrain(8);g.progress(dt);assert.equal(g.enemies.length,9);
    g.lamp.hp=1;g.orb(g.lamp,0,0);g.hazards(dt);g.progress(dt);
    assert.equal(g.result,'loss');
  }
  for(const i of [4,8,10]){
    const g=inAct(i,2),p=g.team[0];g.enemies=[];g.progress(.75);assert.ok(g.enemies.some(e=>e.elite));g.enemies=[];
    for(const o of g.nodes){
      g.progress(dt);assert.equal(g.result,'');
      p.x=o.x;p.y=o.y+20;
      if(i===10){p.dash=0;g.interact(p);assert.ok(!o.on);p.dash=.1}
      g.interact(p);assert.ok(o.on);
    }
    g.progress(dt);assert.equal(g.result,'win');
  }
  console.log('PASS interactive props, spring, three waves, lamp loss, paired switches and dash-only rings');
}
{
  // 逐种验证半血锁血，直接交互破盾时不借助路线的伤害或 AI。
  for(const [j,kind] of ['fox','dragon','eclipse','whale','stag','phoenix'].entries()){
    const i=2*j+1,hall=inAct(i,0);
    assert.ok(hall.has('hall')&&hall.pickup&&!hall.enemies.length);
    hall.terrain(dt);assert.ok(hall.risks.length);
    hall.pickup=null;hall.progress(dt);assert.ok(!hall.gate);
    const g=retry(i),e=g.enemies[0],[a,b]=g.team;
    assert.equal(g.act,1);assert.equal(e.kind,kind);
    g.started=true;
    g.hit(e,e.max,'wand',0);
    assert.equal(g.barrier,kind);assert.equal(e.hp,Math.ceil(e.max/2));
    g.hit(e,80,'wand',0);assert.equal(e.hp,Math.ceil(e.max/2));
    assert.equal(g.seals.length,[1,2,0,3,2,2][j]);
    const take=(h,s=g.seals[0])=>{h.x=s.x;h.y=s.y+20;g.interact(h)};
    if(kind==='stag'){
      take(a);g.terrain(3.99);assert.equal(g.seals.length,1);
      g.terrain(.02);assert.equal(g.seals.length,2);
      a.kit[0]='harp';a.string=1;a.x=45;b.x=595;a.y=b.y=226;
      g.interact(a);assert.equal(g.seals.length,0);
    }else if(kind==='phoenix'){
      const s=g.seals[0];g.field(dt);assert.ok(s.x>16);
      take(a);take(a);assert.equal(g.seals.length,1);
      assert.ok(g.charge<100);take(b);assert.equal(g.charge,100);
      assert.equal(g.barrier,kind);
      g.bond();
    }else if(kind==='eclipse'){
      assert.equal(g.charge,100);b.x=545;g.bond();assert.equal(g.barrier,kind);
      b.x=a.x+40;g.bond();
    }else{
      for(const s of [...g.seals])take(a,s);
    }
    assert.ok(!g.barrier&&g.shift.rift);
    const old=g.platforms;
    repeat(53,()=>g.step(dt));assert.equal(g.act,1);
    g.step(dt);assert.equal(g.act,2);assert.notEqual(g.platforms,old);
    assert.ok(e.rage&&e.hp>0&&e.stun>0);
    assert.equal(g.enemies[0],e);
  }
  console.log('PASS six halls, retry skip, all shield locks and unlocks, flower timeout, harp, star streams, 54-tick rifts');
}
// 选取确定的出招回合，仍经过正常预警和敌人每帧倒计时。
function prepare(i,turn,expected,phase2=false){
  const g=retry(i),e=g.enemies[0];
  if(phase2){e.rage=true;g.loadAct(2)}
  e.turn=turn;g.begin(e);
  const a=e.action;
  assert.equal(a.type,expected);assert.ok(a.label&&a.left>0);
  const launch=()=>{
    for(let j=0;j<300&&e.action===a&&!a.run;j++)g.enemy(e,dt);
    assert.ok(e.action!==a||a.run);
  };
  return {g,e,a,launch};
}
{
  for(const [i,turn,type,count,bonus] of [[1,0,'phantom',3,.4],[9,1,'petals',4,.72]]){
    const {g,e,a}=prepare(i,turn,type),h=g.team[0];
    assert.equal(a.images.length,count);assert.equal(a.images.filter(p=>p.real).length,1);
    h.x=e.x;h.y=e.y+20;
    if(i===1)h.dash=.12;else h.mirror=.8;
    g.interact(h);almost(e.stagger,e.limit*bonus);assert.equal(e.action,null);
    const full=prepare(i,turn,type);full.launch();
    assert.equal(full.g.risks.filter(r=>r.travel).length,count);
  }
  const fan=prepare(1,1,'boomerang');fan.launch();
  const b=fan.g.attacks[0],p=fan.g.team[0],vx=b.vx;
  assert.ok(b.fireFan);
  p.x=550;fan.g.team[1].x=590;repeat(136,()=>fan.g.hazards(dt));assert.ok(vx*b.vx<0);
  const parry=prepare(1,1,'boomerang');parry.launch();
  const m=parry.g.team[0],shot=parry.g.attacks[0];
  m.mirror=.8;m.x=shot.x;m.y=shot.y+21;parry.g.hazards(dt);
  assert.equal(parry.g.bullets[0].type,'reflect');
  const duel=prepare(1,1,'boomerang');duel.launch();
  duel.g.team[0].kit[0]='fan';
  const enemyFan=duel.g.attacks[0];
  duel.g.launch(duel.g.team[0],{x:enemyFan.x-38,y:enemyFan.y},0,735,26,{range:.59,interval:1});
  duel.g.projectiles(dt);
  assert.ok(!duel.g.attacks.some(b=>b.fireFan));
  assert.ok(duel.g.bullets.some(b=>b.type==='reflect'));
  duel.g.projectiles(dt);
  assert.equal(duel.e.max-duel.e.hp,26+44,'fan must deal both its own hit and reflected damage');
  const zig=prepare(1,0,'zig',true);zig.launch();assert.equal(zig.g.risks.length,3);
  const fire=prepare(1,1,'pillar',true);fire.launch();
  assert.ok(fire.g.risks.some(r=>r.type==='fire'&&r.age<0));
  const ice=prepare(3,0,'prison');ice.launch();
  assert.equal(ice.g.prison.h,ice.g.team[0]);
  ice.g.team.forEach(h=>h.dashCD=.7);
  ice.g.shoot(ice.g.team[1]);assert.equal(ice.g.prison,null);
  assert.ok(ice.g.team.every(h=>!h.dashCD)&&ice.e.stagger>0);
  const ai=prepare(3,0,'prison');ai.launch();
  ai.g.solo=true;ai.g.started=true;
  repeat(136,()=>ai.g.step(dt));assert.ok(!ai.g.prison&&ai.e.stagger>0);
  const mirror=prepare(3,1,'mirror');assert.equal(mirror.a.lines.length,3);
  mirror.launch();assert.equal(mirror.g.risks.length,3);
  const wave=prepare(3,0,'wave',true);wave.launch();
  assert.ok(wave.e.action.repeat);wave.g.release(wave.e,wave.e.action);
  assert.ok(wave.g.attacks[0].vx*wave.g.attacks[1].vx<0);
  const well=prepare(5,0,'vortex');well.launch();
  const x=well.g.team[0].x;repeat(70,()=>well.g.field(dt));
  assert.ok(well.g.team[0].x>x&&well.g.attacks.length>=3);
  const cross=prepare(5,2,'cross');cross.launch();assert.equal(cross.g.risks.length,2);
  const moon=prepare(5,0,'moon',true),old=moon.a.x;repeat(48,()=>moon.g.enemy(moon.e,dt));assert.notEqual(moon.a.x,old);
  for(const [i,n,type] of [[5,3,'core'],[11,2,'suns']]){
    const {g,e,launch}=prepare(i,n,type);
    launch();assert.equal(g.nodes.length,i===5?1:2);
    const o=g.nodes[0];
    g.field(dt);const start=o.y;g.field(.2);assert.notEqual(o.y,start);
    g.trigger(o,0);g.terrain(.2);g.trigger(o,0);assert.ok(e.stagger>0);
    if(i===5){
      g.team[0].x=o.x;g.team[0].y=o.y+20;g.field(dt);assert.equal(g.charge,12);
    }
  }
  const fountain=prepare(7,0,'springtide');fountain.launch();
  fountain.g.team[0].x=202;fountain.g.terrain(dt);assert.ok(fountain.g.team[0].vy<0);
  const leap=prepare(7,1,'breach');assert.ok(leap.e.y>300);leap.launch();
  leap.g.field(.5);assert.ok(leap.e.y<100&&leap.g.risks.some(r=>r.type==='surf'));
  const bubbles=prepare(7,2,'bubbles');bubbles.launch();
  assert.equal(bubbles.g.attacks.length,6);bubbles.g.pop(bubbles.g.attacks[0],20,0);
  assert.ok(!bubbles.g.attacks.length&&bubbles.e.hp<bubbles.e.max);
  const thorns=prepare(9,0,'thorns');thorns.launch();
  assert.ok(thorns.g.risks.length>=5&&thorns.g.risks[1].age<thorns.g.risks[0].age);
  const storm=prepare(9,2,'cyclone');storm.launch();
  const petal=storm.g.attacks[0],vy=petal.vy;storm.g.hazards(dt);
  assert.ok(petal.petal&&petal.vy>vy&&storm.g.risks[0].type==='wind');
  const shots=prepare(11,0,'feathers');shots.launch();
  assert.equal(shots.g.attacks.length,0);shots.g.field(dt);assert.equal(shots.g.attacks.length,1);
  shots.g.field(1);assert.equal(shots.g.attacks.length,shots.a.feathers.length);
  const dive=prepare(11,1,'dive');dive.launch();
  assert.ok(dive.g.risks.some(r=>r.type==='fire'&&r.life===3));
  const wheel=prepare(11,0,'wheel',true);wheel.launch();
  const [a,c]=wheel.g.risks;wheel.g.field(.2);
  assert.ok(a.b.y>a.a.y&&c.b.y<c.a.y);
  almost(a.b.x+c.b.x,640);almost(a.b.y+c.b.y,348);
  console.log('PASS boss telegraphs, interruption and parry, ice rescue, moving sanctuary, breakable cores, six new rotations');
}
{
  const sea=inAct(6,0),[jelly]=sea.enemies;
  sea.begin(jelly);sea.release(jelly,jelly.action);
  const b=sea.attacks[0],h=sea.team[0];assert.ok(b.bubble&&b.vy<0);
  h.dash=.15;h.x=b.x;h.y=b.y+20;sea.interact(h);
  assert.ok(!sea.attacks.length&&sea.charge>=4&&jelly.hp<jelly.max);
  const sentinel=inAct(10,1),bay=inAct(6,0),crab=bay.enemies[1];
  for(const [g,e] of [[bay,crab],[sentinel,sentinel.enemies[0]]]){
    const hero=g.team[0];hero.x=e.x+e.dir*45;
    g.hit(e,20,'wand',0);assert.equal(e.max-e.hp,8);
    if(e===crab)hero.x=e.x-e.dir*45;else hero.last='charge';
    g.hit(e,20,'wand',0);assert.ok(e.stun>0&&e.max-e.hp>=28);
  }
  const valley=inAct(8,0),[bee,,vine]=valley.enemies;
  for(const e of [bee,vine]){valley.begin(e);valley.release(e,e.action)}
  for(const type of ['sting','mine','whip'])assert.ok(valley.risks.some(r=>r.type===type));
  const cloud=inAct(10,0),e=cloud.enemies[0],x=e.x;
  cloud.begin(e);assert.notEqual(e.x,x);cloud.release(e,e.action);
  assert.equal(cloud.risks[0].type,'link');
  console.log('PASS six new mobs, burst, armor and stun, timed mine, whip and linked beam');
}
{
  const s=saveWith(0),d=s.d;
  const win=()=>s.reward({result:'win',index:s.done,starsWon:3,time:13});
  win();assert.equal(d.encounter,'ship');
  const gold=d.gold;assert.ok(s.trade('coupon'));assert.ok(!s.trade('coupon'));
  s.upgrade('wand');assert.equal(d.gold,gold-16-35);assert.equal(d.voucher,false);
  s.upgrade('wand');assert.equal(d.gold,gold-16-35-140);
  win();assert.equal(d.encounter,null);win();assert.equal(d.encounter,'bottle');
  const before=d.gold;assert.ok(s.trade('read'));assert.ok(!s.trade('read'));
  assert.equal(d.gold,before+18);assert.equal(d.bottles.length,1);
  win();win();assert.ok(s.trade('seed'));
  s.plant(1,'berry');assert.equal(s.plot(1),null);
  s.plant(1,'tomato');assert.equal(s.plot(1).sec,45);
  win();win();s.plant(2,'berry');assert.equal(s.plot(2).sec,60);
  assert.equal(s.pat('otter'),undefined);
  now+=60000;assert.ok(s.harvest(2));assert.equal(d.bag.berry,2);
  win();assert.ok(s.pat('otter'));assert.equal(d.petXP.otter,1);
  assert.ok(!s.pat('otter').includes('+1'));s.plant(2,'melon');assert.equal(s.plot(2),null);
  win();s.plant(2,'melon');assert.equal(s.plot(2).sec,150);
  now+=150000;assert.ok(s.harvest(2));assert.equal(d.bag.melon,1);
  assert.ok(!s.trade('lunch'));assert.ok(s.harvest(0));assert.ok(s.trade('lunch'));
  assert.equal(s.useMeal(),'bento');
  assert.ok(s.cook('souffle'));assert.equal(s.useMeal(),'souffle');
  assert.deepEqual([d.bag.melon,d.bag.berry],[0,3]);
  d.bag.berry=2;assert.ok(s.cook('berrypie'));assert.equal(s.useMeal(),'berrypie');
  const budget=d.gold;
  assert.ok(s.place(0,'chime')&&s.place(1,'arch'));
  assert.equal(d.gold,budget-520);
  assert.deepEqual(decode(encode(d)),d);
  const o={pet:{id:'otter',lv:5},decor:d.decor,meal:'berrypie'};
  const g=retry(1,o),[a,b]=g.team;
  b.hp=2;g.assist(5);assert.equal(b.shield,1);assert.equal(a.shield,0);
  assert.ok(g.bullets[0].otter);
  repeat(170,()=>g.projectiles(dt));assert.equal(g.report.pet,48);
  g.move(a,{dash:true},dt);almost(a.grace,.21);almost(a.dashCD,1.1*.8*.88*.78);
  const charge=g.charge;g.dodge(a,{});almost(g.charge-charge,10);
  const slow=retry(1,{pet:{id:'otter',lv:4}});slow.assist(5);
  assert.ok(slow.bullets[0].damage<48);assert.equal(slow.dashRate,1);
  for(const [id,item] of Object.entries(items).filter(([,v])=>v.slot===0)){
    const f=retry(1,{...o,meal:'souffle'}),h=f.team[0];h.kit[0]=id;
    almost(f.holdRate,.75/1.1);
    repeat(Math.ceil(item.hold*.75/1.1/dt),()=>f.action(h,{attackHold:true},dt));
    f.action(h,{},dt);
    assert.ok(['charge','perfect'].includes(h.last),id);
  }
  console.log('PASS shop refresh, voucher, seed and meal trades, bottle, unlocked crops, two dishes, decor, otter and all charge times');
}
{
  const gear=skill=>[['wand','compass','nova'],['wand','scarf',skill]];
  const g=retry(1,{gear:gear('bloom')}),h=g.team[0],e=g.enemies[0];
  h.ground=false;h.y=100;
  g.move(h,{dash:true},dt);assert.ok(h.airDash&&!h.extraDash);h.dash=0;
  g.move(h,{dash:true},dt);assert.ok(h.extraDash);h.dash=h.dashCD=0;
  g.move(h,{dash:true},dt);assert.equal(h.dash,0);
  g.shoot(h);almost(g.bullets[0].damage,11*1.3);
  g.shoot(h);almost(g.bullets[1].damage,11);
  h.x=e.x-80;h.y=e.y+20;
  g.orb(e,0,0);g.orb({x:21,y:120},0,0);
  g.cast(h);assert.equal(h.cd,10);assert.equal(e.max-e.hp,36);
  assert.ok(e.stagger>36);assert.equal(e.weak,3);
  assert.equal(g.attacks.length,1);assert.equal(g.attacks[0].x,21);
  g.hit(e,100,'wand',0);assert.equal(e.max-e.hp,151);
  repeat(361,()=>g.field(dt));assert.equal(e.weak,0);
  const names=new Set();
  for(const skill of ['meteor','bloom','freeze','reflect']){
    const f=retry(1,{gear:gear(skill)});
    f.charge=100;
    for(const h of f.team){h.hp=2;h.cd=5}
    f.bond();assert.equal(f.report.hugs,1);names.add(f.combo.name);
    assert.equal(f.combo,StarBattle.comboFor(gear(skill).reverse()));
    if(skill==='meteor')assert.equal(f.stars.filter(o=>o.echo).length,3);
    if(skill==='bloom')assert.ok(f.aura&&f.team.every(h=>h.hp===7));
    if(skill==='freeze')assert.ok(f.freeze===2*.78&&f.enemies[0].weak===5);
    if(skill==='reflect')assert.ok(f.team.every(h=>h.mirror===3&&!h.cd));
  }
  assert.equal(names.size,4);
  console.log('PASS compass double dash and single bonus, nova range and debuff, all four duo effects in either order');
}
{
  const {Trial}=StarTrial;
  for(const set of ['dawn','both'])assert.throws(()=>new Trial(saveWith(11),set));
  const save=saveWith(12),d=save.d;
  d.meal='souffle';d.xp=3500;
  const before=structuredClone(d.normal);
  for(const [set,ids] of [['classic',[1,3,5]],['dawn',[7,9,11]],['both',[1,3,5,7,9,11]]]){
    const trial=new Trial(save,set);
    for(const i of ids){
      const g=trial.next();
      assert.equal(g.index,i);assert.equal(g.act,1);assert.equal(g.meal,null);
      complete(g,[1,2]);trial.finish(g,save);
      if(!trial.complete)assert.ok(trial.choose('heal'));
    }
    assert.equal(trial.complete,true);
    assert.equal(d.trialBest[trial.key],trial.times.reduce((a,b)=>a+b));
    assert.equal(new Trial(save,set).best,trial.total);
  }
  assert.equal(Object.keys(d.trialBest).length,3);
  assert.deepEqual(d.normal,before);assert.equal(d.meal,'souffle');assert.equal(d.gold,100);
  const types=new Set(),biomes=new Set();
  for(const seed of [1234,1235,1236])for(let i=0;i<18;i++){
    const chart=StarNight.sector(seed,i,false);
    assert.deepEqual(chart,StarNight.sector(seed,i,false));
    for(const k of chart.waves.flat())types.add(k);
    biomes.add(chart.index);
  }
  assert.equal(biomes.size,12);
  for(const key of Object.keys(names))assert.ok(types.has(key),key);
  d.eclipse=records(12);d.petXP.otter=28;
  for(const i of [8,9,10,11])assert.ok(save.claim(i));
  const add=['d6','d7','d8','d9','d10','d11','dawn','otter3','otter5','e7','e9','e11'];
  for(const id of [...add,...Object.keys(names)]){
    const section=Object.hasOwn(names,id)?'monsters':id.startsWith('d')?'journal':'mail';
    const {body}=StarBook.build(save,null,'book',[section,id]);
    assert.ok(body.includes('data-page="'+id+'"'),id);
  }
  d.readMail=add;
  const {body}=StarBadges.build(save,null,'quests',['badges']);
  assert.equal(new Set(Array.from(body.matchAll(/data-stamp="([^"]+)"/g),m=>m[1])).size,24);
  d.selected=11;assert.deepEqual(decode(encode(d)),d);
  for(const invalidate of [
    t=>t.normal.push({stars:3,best:1}),t=>t.eclipse.push({stars:3,best:1}),
    t=>t.selected=12,t=>t.claimed.push(12),t=>t.readMail.push('d12'),
    t=>t.trialBest.normalSolofoo=43,t=>t.bag.berry=-2,t=>t.petXP.otter=29
  ]){
    const invalid=structuredClone(d);invalidate(invalid);
    assert.throws(()=>decode(encode(invalid)),String(invalidate));
  }
  console.log('PASS 3/3/6-boss trials with actual inputs, independent records, seeded endless pool, journal, mail, 15 beasts, 24 badges and save limits');
}
{
  // 固定样本由发行包内 V2.1、V2.2 的 StarTransfer.encode 生成，运行本测试无需旧版文件。
  const legacy=[
  "SW2.W1swLFtbImZhbiIsInNjYXJmIiwibWV0ZW9yIl0sWyJ3YW5kIiwiZmVhdGhlciIsImJsb29tIl1dXSxbMSx7ImZhbiI6M31dLFszLDc2Ml0sWzgsW3sic3RhcnMiOjIsImJlc3QiOjIzLjEyNX1dXSxbMTEseyJjYXQiOjgsImJ1bm55IjowLCJmb3giOjB9XSxbMTIseyJjYXJyb3QiOjgsInRvbWF0byI6NSwicHVtcGtpbiI6MX1dLFsxNixbMV1dLFsyMSxbImQwIiwiY2F0MyJdXSxbMjIseyJiYXQiOjE0fV0sWzI4LHsiZGF5IjowLCJwcm9ncmVzcyI6WzAsMCwwXSwicGFpZCI6MCwiY2xhaW1lZCI6WyJwYWlyIl0sImFubm91bmNlZCI6WyJwYWlyIl0sInJlY2lwZXMiOltdLCJodWdzIjozLCJkb2RnZXMiOjAsInJlc2N1ZXMiOjAsImNsZWFuIjowLCJ3YW5kcyI6MCwidG9nZXRoZXIiOjEsImRlcHRoIjowfV1d.1365b3e0",
  "SW2.W1szLDc2Ml0sWzgsW3sic3RhcnMiOjIsImJlc3QiOjIzLjEyNX1dXSxbMTEseyJjYXQiOjgsImJ1bm55IjowLCJmb3giOjB9XSxbMTIseyJjYXJyb3QiOjgsInRvbWF0byI6NSwicHVtcGtpbiI6MX1dLFsxNixbMV1dLFsyMSxbImQwIiwiY2F0MyJdXSxbMjIseyJiYXQiOjE0fV0sWzI4LHsiZGF5IjowLCJwcm9ncmVzcyI6WzAsMCwwXSwicGFpZCI6MCwiY2xhaW1lZCI6WyJwYWlyIl0sImFubm91bmNlZCI6WyJwYWlyIl0sInJlY2lwZXMiOltdLCJodWdzIjozLCJkb2RnZXMiOjAsInJlc2N1ZXMiOjAsImNsZWFuIjowLCJ3YW5kcyI6MCwidG9nZXRoZXIiOjEsImRlcHRoIjowfV0sWzI5LHRydWVdXQ==.f8c8a546"
];
  for(const [index,code] of legacy.entries()){
    const d=decode(code),s=saveWith(0);
    restore(s,d);assert.deepEqual(new Save().d,d);
    assert.equal(d.gold,762);assert.deepEqual(d.normal,[{stars:2,best:23.125}]);
    assert.equal(d.badges.hugs,3);assert.deepEqual(d.badges.claimed,['pair']);
    assert.equal(d.autoAttack,index===1);assert.equal(d.legacyFan,index===0);
    assert.deepEqual(d.readMail,['d0','cat3']);assert.deepEqual(d.claimed,[1]);
    assert.deepEqual(d.petXP,{cat:8,bunny:0,fox:0,otter:0});
    assert.deepEqual(d.bag,{carrot:8,tomato:5,pumpkin:1,berry:0,melon:0});
    assert.equal(d.kills.bat,14);assert.deepEqual(d.trialBest,{});assert.deepEqual(d.nightBest,{});
    if(index===0)assert.ok(s.itemOpen('fan')&&d.gear[0][0]==='fan'&&d.ranks.fan===3);
    assert.deepEqual(decode(encode(d)),d);
  }
  const partial={...StarSave.fresh(),normal:records(6),kills:{dragon:5},
    trialBest:{normalSolo:41.25},nightBest:{normalSolo:{seed:4587,waves:5,ms:23000}},
    badges:{hugs:2},petXP:{cat:3,bunny:4,fox:9},bag:{carrot:7,tomato:2,pumpkin:4}};
  storage.set(key,JSON.stringify(partial));
  const loaded=new Save().d;
  assert.equal(loaded.badges.hugs,2);assert.equal(loaded.badges.depth,0);
  for(const k of ['kills','trialBest','nightBest'])assert.deepEqual(loaded[k],partial[k]);
  assert.deepEqual(decode(encode(partial)),loaded);
  const sparse=saveWith(12);
  sparse.d.hard=true;sparse.focus(6);assert.equal(sparse.d.selected,6);
  sparse.reward({result:'win',index:6,time:22,starsWon:3});
  assert.equal(sparse.pageStars(0),0);assert.equal(sparse.pageStars(6),3);
  assert.equal(sparse.itemOpen('reflect'),false);
  const unauthorized=structuredClone(sparse.d);unauthorized.gear[0][2]='reflect';
  assert.throws(()=>decode(encode(unauthorized)));
  const moved=decode(encode(sparse.d));
  assert.equal(moved.selected,7);assert.deepEqual(moved.eclipse,JSON.parse(JSON.stringify(sparse.d.eclipse)));
  console.log('PASS archived V2.1 and V2.2 SW2 fixtures, local nested defaults, preserved best times and chart-II-first eclipse records');
}
