'use strict';
// node qa/save-v2.cjs。使用固定时钟和内存存储，验证旧档、迁移、厨房与小院。
const assert=require('node:assert/strict');
global.window=global;
let now=1_800_000_000_000;
Date.now=()=>now;
const storage=new Map();
let blocked=false;
global.localStorage={
  getItem:k=>storage.get(k)??null,
  setItem(k,v){if(blocked)throw Error('quota');storage.set(k,v)}
};
for(const name of ['battle','badges','save','transfer','menus','book'])require('../star-'+name+'.js');
const {Save,key,fresh}=StarSave;
const {encode,decode,restore}=StarTransfer;
function load(d){
  storage.clear();
  if(d)storage.set(key,JSON.stringify(d));
  return new Save();
}

// 使用独立的旧版数据，防止将新版默认值误当作旧存档字段。
const old={
  gear:[['fan','pendant','freeze'],['bell','scarf','bloom']],ranks:{fan:3,freeze:2},xp:911,gold:348,
  solo:false,sound:false,selected:2,hard:true,
  normal:Array.from({length:6},(_,i)=>({stars:3,best:13.25+i})),eclipse:[{stars:1,best:41},{stars:2,best:34}],
  pet:'bunny',petXP:{cat:8,bunny:17,fox:4},bag:{carrot:12,tomato:2,pumpkin:4},
  plots:[{crop:'tomato',until:now+45000,watered:true},null,{crop:'pumpkin',until:now-1}],
  decor:['lamp','swing','tent'],owned:['swing','tent','fountain','lamp'],
  claimed:[0,1,2,5],harvests:37,feeds:19,upgrades:5
};
{
  const s=load(old);
  assert.deepEqual(s.d,{...fresh(),...old,petXP:{...old.petXP,otter:0},bag:{...old.bag,berry:0,melon:0}});
  assert.deepEqual(s.d.kills,{});assert.ok(StarBook.hasNews(s));
  assert.equal(s.plot(0).sec,45);assert.equal(s.plot(2).sec,0);
  assert.equal(s.claim(1),undefined);
  assert.equal(s.stars,3);assert.equal(s.done,6);assert.equal(s.petLevel('bunny'),4);
  Object.assign(s.d,{sky:'night',outfits:[8,6],pats:{cat:now+40000},meal:'bento',
    trialBest:{normalSolo:67.125,eclipseDuo:84.75},kills:{bat:5,fox:2},readMail:['cat3','d0','wish','e1']});
  const code=encode(s.d);
  const candidate=decode('  '+code.slice(0,35)+'\n'+code.slice(35)+' ');
  assert.deepEqual(candidate,s.d);
  const target=load(),identity=target.d;
  restore(target,candidate);
  assert.equal(target.d,identity);
  assert.deepEqual(new Save().d,s.d);
  console.log('PASS legacy progress, farm, pets, gear, quests, V2 code round trip and reload');
}
{
  const s=load(old),before=storage.get(key);
  const code=encode(s.d);
  for(const broken of ['',code.slice(0,-1),code+'x',code.replace('SW2','SW1'),'x'.repeat(16385)])assert.throws(()=>decode(broken));
  // 对错误内容重新计算校验和，确保真正触发嵌套字段校验。
  const cases=[
    d=>d.gear[0][0]='scarf',d=>d.petXP.cat=29,d=>delete d.bag.carrot,d=>d.bag.tomato=-1,
    d=>d.ranks.fan=5,d=>d.plots[0].watered='yes',d=>d.plots[2].crop='pear',
    d=>d.decor[1]='lamp',d=>d.decor[1]='flowers',d=>d.normal[2].stars=4,
    d=>d.eclipse[0].best=0,d=>d.eclipse[0].extra=1,d=>d.readMail=['unknown'],
    d=>d.kills={wisp:1.2},d=>d.kills=JSON.parse('{"__proto__":1}'),d=>d.trialBest={normalSolo:-1},
    d=>d.outfits=[12,0],d=>d.meal='mystery',d=>d.claimed.push(1)
  ];
  for(const mutate of cases){
    const bad=structuredClone(s.d);mutate(bad);
    assert.throws(()=>decode(encode(bad)),String(mutate));
    assert.throws(()=>restore(s,bad),String(mutate));
    assert.equal(JSON.stringify(s.d),before);assert.equal(storage.get(key),before);
  }
  const locked=fresh();locked.outfits=[8,6];assert.throws(()=>decode(encode(locked)));
  blocked=true;
  try{
    assert.throws(()=>restore(s,fresh()),/无法写入/);
    assert.equal(storage.get(key),before);assert.equal(JSON.stringify(s.d),before);
    const offline=new Save();
    assert.equal(offline.canSave,false);offline.pat('cat');
    assert.equal(decode(encode(offline.d)).petXP.cat,9);
    assert.equal(storage.get(key),before);
  }finally{blocked=false}
  console.log('PASS damaged codes, invalid nested fields, locked clothes and failed writes preserve progress');
}
{
  const costs={soup:[2,0,0],pie:[0,2,0],pudding:[0,0,1],bento:[1,1,1],berrypie:[0,0,0,2,0],souffle:[0,0,0,1,1]};
  for(const [id,cost] of Object.entries(costs)){
    const s=load();assert.equal(s.cook(id),undefined);assert.equal(s.d.meal,null);
    s.d.bag={carrot:3,tomato:3,pumpkin:3,berry:3,melon:3};
    assert.ok(s.cook(id));assert.equal(s.cook('pudding'),undefined);
    assert.deepEqual(Object.values(s.d.bag),Array.from({length:5},(_,k)=>3-(cost[k]||0)));
    const packed=new Save();
    assert.equal(packed.options().meal,id);assert.ok(packed.unpack());
    assert.equal(packed.unpack(),undefined);assert.deepEqual(Object.values(packed.d.bag),[3,3,3,3,3]);
    packed.cook(id);
    const g=new StarBattle.Battle(0,packed.options());
    assert.equal(g.meal,id);assert.equal(packed.useMeal(),id);assert.equal(packed.useMeal(),null);
    assert.equal(new Save().d.meal,null);assert.equal(packed.unpack(),undefined);
    assert.deepEqual(Object.values(packed.d.bag),Array.from({length:5},(_,k)=>3-(cost[k]||0)));
  }
  const s=load();s.d.bag.pumpkin=1;s.cook('pudding');
  const expected={gold:115,xp:119};assert.deepEqual(s.bonus(0),expected);
  const game={index:0,meal:s.useMeal(),result:'win',starsWon:3,time:9,report:{kills:{bat:5}}};
  const reward=s.reward(game);
  assert.deepEqual({gold:reward.gold,xp:reward.xp},{...expected,gold:expected.gold+50});
  assert.equal(s.d.gold,265);assert.equal(s.d.xp,119);
  assert.equal(s.reward(game),undefined);assert.equal(s.d.kills.bat,5);
  assert.deepEqual(s.bonus(0),{gold:32,xp:25});
  console.log('PASS six recipes, ingredient refunds, one battle per meal and single pudding payout');
}
{
  const s=load();s.pat('fox');assert.equal(s.d.petXP.fox,0);
  s.d.normal=old.normal;s.d.petXP.cat=7;s.d.petXP.fox=28;
  s.pat('cat');s.pat('bunny');s.pat('fox');
  assert.deepEqual(s.d.petXP,{cat:8,bunny:1,fox:28,otter:0});assert.equal(s.petLevel('cat'),3);
  now+=59999;
  const reloaded=new Save();reloaded.pat('cat');assert.equal(reloaded.d.petXP.cat,8);
  now++;reloaded.pat('cat');assert.equal(reloaded.d.petXP.cat,9);assert.equal(reloaded.d.feeds,0);
  reloaded.plant(1,'pumpkin');reloaded.water(1);assert.equal(reloaded.plot(1).sec,126);
  assert.ok(reloaded.place(1,'flowers'));reloaded.water(1);assert.equal(reloaded.plot(1).sec,126);
  reloaded.plant(2,'pumpkin');reloaded.water(2);assert.equal(reloaded.plot(2).sec,99);
  reloaded.place(1,null);assert.equal(reloaded.waterRate,.3);
  now+=99000;
  const home=new Save();assert.equal(home.plot(1).sec,27);assert.ok(home.harvest(2));assert.equal(home.harvest(2),undefined);
  console.log('PASS per-pet cooldown, level gates, watering with and without flowers and offline growth');
}
