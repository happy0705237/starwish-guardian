'use strict';
// 仅用公开模拟对象和内存存档，时间不参与输出，便于与单文件逐字比对。
const assert=require('node:assert/strict');
global.window=global;
let raw=null;
global.localStorage={getItem:()=>raw,setItem:(_,s)=>raw=s};
for(const mod of ['battle','badges','save','trial','night','transfer','menus','book'])require('../star-'+mod+'.js');
const {Battle,gradeFor,defaults,contracts}=StarBattle,{Save}=StarSave,{encode,decode}=StarTransfer;
const eq=assert.deepEqual,near=(x,y)=>assert.ok(Math.abs(x-y)<1e-7,x+' vs '+y);
function fresh(){raw=null;return new Save()}
function full(){
  const s=fresh();s.d.normal=Array.from({length:12},()=>({stars:3,best:40}));return s;
}
const boss=(options={},i=1)=>new Battle(i,{retry:true,...options});
const rune=id=>boss({runes:[id,null]});
{
  const s=fresh(),d=s.d;
  eq([d.gold,d.cores,d.dust,d.seals],[100,0,0,0]);d.gold=1000;
  s.upgrade('wand');s.upgrade('wand');s.upgrade('wand');eq(d.ranks.wand,2);
  d.cores=9;d.voucher=true;s.upgrade('wand');eq([d.gold,d.cores],[710,6]);
  s.upgrade('wand');eq([d.ranks.wand,d.gold,d.cores],[4,470,0]);
  d.xp=4340;eq(s.rank.level,15);
  const hero=(acc)=>boss({level:15,gear:[['wand',acc,'meteor'],defaults[1]],ranks:{[acc]:4}}).team[0];
  eq(hero('scarf').max,15);eq(hero('pendant').max,9);eq(hero('feather').max,10);
  near(hero('feather').cooldown,8*.85*.88);near(hero('feather').speed,235*1.12);
  for(const [id,k] of [['pendant',1.45],['twin',1.31],['compass',1.62]]){
    const g=boss({gear:[['wand',id,'meteor'],defaults[1]],ranks:{[id]:4}}),h=g.team[0];
    if(id==='compass')g.move(h,{dash:true},1/120);
    g.shoot(h);near(g.bullets[0].damage,11*k);
  }
  const g=boss({ranks:{wand:4,meteor:4}});g.shoot(g.team[0],'charge');near(g.bullets[0].damage,41*1.28*1.15);
  g.cast(g.team[0]);eq(g.charge,12);
}
{
  for(const hard of [false,true]){
    const g=new Battle(2,{hard,solo:false}),e=g.enemies[0];
    eq(g.enemies.length,3);eq(e.hp,Math.round(265*(hard?1.5:1)*1.45));
    g.enemies=[];g.progress(.74);eq(g.actWave,1);g.progress(.011);eq(g.actWave,2);
    g.loadAct(2);eq([g.lamp.hp,g.lamp.left],[12,hard?28:24]);
    for(const left of hard?[19,10]:[16,8]){g.lamp.left=left;g.progress(0)}
    eq(g.actWave,3);eq(g.enemies.length,hard?11:9);
  }
  const g=boss({hard:true,solo:false,contracts:['iron','swift','dim','scarce','fragile','volatile'],meal:'soup'});
  const h=g.team[0],e=g.enemies[0];eq(g.heat,12);eq(g.meal,null);eq(g.revivesLeft,1);
  eq(e.max,Math.round(5000*1.5*1.55*1.35));eq(e.limit,Math.round(e.max*.4));
  eq(boss({trialMode:true}).enemies[0].max,1800);
  g.gain(10);near(g.charge,6.5);g.hurt(h,1);eq(h.hp,h.max-2);eq(h.inv,.78);
  g.recover(e);near(e.wait,1.08*.68*.8);g.orb(e,0,100);near(g.attacks[0].vx,115);
  g.fallClock=.001;g.step(1/120,[{dir:1},{}]);assert.ok(g.risks.some(r=>r.type==='starfall'&&r.width===38));
  const m=new Battle(0,{contracts:['volatile']});m.hit(m.enemies[0],1000,'wand',0);near(m.risks[0].age,-.85);
  eq(boss({trialMode:true,contracts:Object.keys(contracts)}).heat,0);
}
{
  for(const i of [5,11]){
    const g=boss({contracts:['dim']},i);
    for(const cost of [100,125]){eq(g.chargeNeed,cost);g.charge=cost;g.hug=0;g.bond()}
    eq(g.chargeNeed,150);g.hug=0;g.hit(g.enemies[0],99999,'wand',0);
    if(i===11)for(const h of g.team)g.touch(g.seals[0],h);
    eq(g.charge,150);g.bond();eq(g.barrier,'');assert.ok(g.shift.rift);
  }
  const g=boss({hard:true}),h=g.team[0],e=g.enemies[0];
  for(let n=0;n<3;n++){h.hp=0;near(g.currentRescueTime,1.2+n*.5);g.revive(h);eq(h.inv,1.4)}
  h.hp=0;g.revive(h);g.charge=100;g.bond();eq([g.revivesLeft,h.hp],[0,0]);
  g.risks=[{type:'mine'}];g.attacks=[{type:'orb',x:60,y:300},{type:'orb',x:620,y:300},{type:'wave'}];
  g.breakGuard(e);near(e.stun,2.2*.78);eq(g.attacks.length,2);eq(g.risks.length,1);
  g.freezeFor(2);near(g.freeze,2*.78**2);eq(e.ccCount,2);
}
{
  const a=rune('evade_bolt');a.dodge(a.team[0],{});eq(a.bullets.length,2);eq(a.charge,10);
  const b=rune('air_double'),h=b.team[0];h.ground=false;h.coyote=0;h.y=240;b.move(h,{jump:true},1/120);
  assert.ok(h.doubleJump&&h.vy<0);near(b.power(h),1.12);
  const c=rune('mirror_surge');for(const p of c.team)p.cd=5;c.team[0].grace=.1;c.dodge(c.team[0],{});eq(c.team.map(p=>p.cd),[3.8,3.8]);
  const d=rune('glass_breaker'),e=d.enemies[0];eq(d.team[0].max,6);d.hit(e,100,'wand',0);near(e.stagger,135);
  e.stun=1;d.hit(e,100,'wand',0);eq(d.report.damage[0],285);
  const f=rune('bond_spark');f.charge=100;f.bond();eq(f.spark,6);near(f.power(f.team[1]),1.22);
  const w=rune('vanguard_ward'),p=w.team[0];w.enemies[0].x=p.x;w.enemies[0].y=p.y;w.hurt(p,3);eq([p.hp,p.wardHit,w.report.damage[0]],[8,0,30]);w.buildAct(2);eq(p.wardHit,1);
}
{
  const s=full(),d=s.d;
  for(const [time,downs,hits,grade] of [[90,1,9,'B'],[60,1,8,'A'],[60,0,7,'S'],[40,0,0,'SS']])
    eq(gradeFor({time,downs,hits,level:{par:65},report:{dodges:[0,0]}}),grade);
  d.contracts=Object.keys(contracts);const g=new Battle(0,s.options());g.time=10;g.finish('win');
  const prize=s.reward(g);eq(prize.boxes,[1,2,3]);eq(prize.gold,Math.round(32*1.5*2.2)+50);
  eq(d.starClaimed.n0,7);eq(d.cores,7);eq(d.maxHeat,12);eq(s.reward(g),undefined);
  s.claimHeat(6);s.claimHeat(6);eq(d.cores,12);assert.ok(d.runes.includes('glass_breaker'));
  const bad=boss();bad.time=2;bad.finish('loss');eq(s.consolation(bad),undefined);
  bad.time=3;bad.enemies[0].hp=1;eq(s.consolation(bad),{gold:27,xp:23});eq(s.consolation(bad),undefined);
  d.kills.fox=10;s.claimMastery('fox');s.claimMastery('fox');
  const m=boss(s.options());m.hit(m.enemies[0],100,'wand',0);near(m.enemies[0].stagger,112);
  s.claimMastery('fox');eq(d.seals,10);eq(s.claimMastery('fox'),undefined);
  for(const [i,id] of [[7,'air_double'],[9,'mirror_surge']]){
    d.hard=true;s.reward({result:'win',index:i,time:40,starsWon:3});assert.ok(d.runes.includes(id));
  }
}
{
  const s=full(),d=s.d;d.contracts=['iron'];
  const t=new StarTrial.Trial(s);
  for(let i=0;i<3;i++){
    const g=t.next();eq(g.heat,0);g.time=22;g.finish('win');t.finish(g,s);t.finish(g,s);
    if(i<2)t.choose('might');else eq(g.trialTier,4);
  }
  eq(d.seals,34);assert.ok(d.runes.includes('vanguard_ward'));s.exchange('bond_spark');eq(d.seals,4);
  d.dust=145;for(const id of Object.keys(StarSave.talents))s.workshop(id);s.workshop('evade_bolt');eq(d.dust,0);
  const n=new StarNight.Run(s,1234),g=n.next();eq(g.heat,0);eq(g.team[0].max,9);eq(g.team[0].shield,2.5);
  g.time=24;g.waveNo=2;g.finish('win');n.finish(g,s);eq(d.dust,7);eq(g.gold,14);assert.ok(n.reroll());assert.ok(!n.reroll());
  const seg={cleared:20,segment:9,coins:0};StarNight.award(s,g,seg,false);eq(d.dust,257);eq(d.cores,11);
  StarNight.award(s,g,seg,false);eq(d.dust,257);
  d.runeEquip=['bond_spark','bond_spark'];d.ranks.wand=4;d.maxHeat=12;s.claimHeat(12);d.outfits=[17,12];
  eq(decode(encode(d)),d);
  for(const patch of [{dust:-1},{heatClaimed:[2,2]},{seals:1.2},{runes:['unknown']},{runeEquip:['glass_breaker',null]},{starClaimed:{n12:4}},{nightUpgrades:{reroll:4}},{bestiaryClaimed:{fox:4}}])
    assert.throws(()=>decode(encode({...d,...patch})));
  raw=JSON.stringify({gear:defaults,normal:[],plots:[null,null,null],gold:872,bag:{carrot:6}});
  const old=new Save();eq(old.d.gold,872);eq(old.d.bag.berry,0);eq(old.d.nightUpgrades.fortune,0);
  const data=btoa('[[29,false]]');let hash=2166136261;
  for(const c of data)hash=Math.imul(hash^c.charCodeAt(0),16777619);
  const migrated=decode('SW2.'+data+'.'+(hash>>>0).toString(16).padStart(8,'0'));
  eq(migrated.gold,160);eq(migrated.runeEquip,[null,null]);eq(decode(encode(StarSave.fresh())).gold,100);
}
{
  // V3.0 本地档缺少全部新增字段，损坏码和非法资产均不得覆盖原档。
  const rec={stars:3,best:30};
  raw=JSON.stringify({gear:defaults,normal:Array(6).fill(rec),plots:[null,null,null],gold:500,ranks:{wand:3}});
  const old=new Save(),before=raw;
  eq(old.d,{...StarSave.fresh(),normal:Array(6).fill(rec),plots:[null,null,null],gold:500,ranks:{wand:3}});
  const code=encode(old.d);
  eq(decode(code),old.d);
  const corrupt=code.slice(0,-1)+(code.endsWith('0')?'1':'0');
  for(const bad of [corrupt,...[{cores:-1},{dust:-1},{seals:-1},{contracts:['bogus']},
    {outfits:[18,null]},{runeEquip:['air_double',null]}].map(p=>encode({...old.d,...p}))]){
    assert.throws(()=>StarTransfer.restore(old,decode(bad)));
    eq(raw,before);eq(old.d,JSON.parse(before));
  }
  const s=fresh(),d=s.d;
  s.reward({index:0,result:'win',starsWon:3,time:30});
  for(const [hard,index] of [[true,7],[false,4],[false,11]]){
    d.hard=hard;
    const win={index,result:'win',starsWon:3,time:30};
    eq(s.reward({...win}).boxes,[1,2,3]);eq(s.reward({...win,time:40}).boxes,[]);
    d.hard=false;eq(d.selected,1);eq(decode(encode(d)),d);
  }
  eq([s.done,s.eclipseDone,s.stars,s.unlocked(5),s.hardOpen(0)],[3,1,9,false,false]);
  assert.ok(!d.badges.announced.includes('chord'));
  eq(decode(encode({...d,selected:5})),d); // 旧联机档曾将游标指到未开放的普通 06
  for(const patch of [{selected:10},{hard:true},{normal:[null]},{eclipse:[null,{...rec,stars:0}]},
    {normal:[rec,null,{...rec,best:-1}]},{trialBest:{normalSolo:1}}])assert.throws(()=>decode(encode({...d,...patch})));
  StarTransfer.restore(s,decode(encode(d)));eq(new Save().d,d);
}
{
  const s=fresh(),d=s.d;
  eq(['carrot','tomato','pumpkin','berry','melon'].map(k=>StarSave.crops[k].value),[8,18,34,14,28]);
  for(const acc of ['feather','pendant','twin','compass']){
    const kit=['wand',acc,'bloom'];
    for(let level=1;level<=15;level++){
      const hp=StarBattle.heroStats(kit,{level,ranks:{[acc]:4}}).max;
      eq(hp,StarBattle.hpFor(kit)+Math.floor(level/4));
    }
  }
  const enemy=boss(),e=enemy.enemies[0];
  for(let n=1;n<=8;n++){
    near(enemy.control(e,1),Math.max(.45,.78**n));
    enemy.team[0].hp=0;enemy.revive(enemy.team[0]);near(enemy.currentRescueTime,Math.min(3,1.2+n*.5));
  }
  const win={result:'win',index:0,time:50,starsWon:1,grade:'B'};
  eq(s.reward({...win}).boxes,[1]);win.starsWon=3;eq(s.reward({...win}).boxes,[2,3]);
  for(const [grade,rate] of Object.entries({B:1,A:1.15,S:1.3,SS:1.5})){
    const p=s.reward({...win,grade});
    eq([p.boxes,p.gold,p.xp],[[],Math.round(32*rate),Math.round(25*rate)]);
  }
  d.maxHeat=12;
  for(const n of [2,4,6,8,10,12]){
    assert.ok(s.claimHeat(n));const claimed=structuredClone(d);
    eq(s.claimHeat(n),undefined);eq(d,claimed);
  }
  eq(d.heatClaimed,[2,4,6,8,10,12]);assert.ok(d.runes.includes('glass_breaker'));
  for(const [hard,index,id] of [[false,7,12],[false,11,13],[true,6,14],[true,11,15]]){
    assert.ok(!StarBook.unlocked(s,id));d.hard=hard;s.reward({...win,index});assert.ok(StarBook.unlocked(s,id));
  }
  d.hard=false;d.outfits=[16,17];eq(decode(encode(d)),d);
  const t=full(),limit=[1,3,5].reduce((a,i)=>a+StarBattle.stages[i].par,0);
  for(const [ratio,tier,seals] of [[1.2,1,14],[1,2,18],[.8,3,24],[.6,4,34],[.6,4,6]]){
    const g={};StarTrial.award(t,g,{key:'normalSolo',bosses:[1,3,5],set:'classic',options:{hard:false},total:limit*ratio,downs:0,hits:0});
    eq([g.trialTier,g.sealsEarned],[tier,seals]);
  }
  t.exchange('crown');eq(t.exchange('crown'),undefined);eq(t.d.seals,36);
  t.exchange('cores');eq([t.d.seals,t.d.cores],[21,2]);
  t.exchange('bond_spark');eq(t.d.seals,21);
}
console.log('PASS V3.1 economy, scaling, waves, controls, contracts, runes, rewards, night, trial, mastery and migration');
console.log('PASS U-01/U-02 V3.0 migration and invalid codes, cross-map SW2 rewards, locks and old cursor recovery');

