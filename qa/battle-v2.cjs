'use strict';
// node qa/battle-v2.cjs。先隔离检查技能、判定和加成，再用真实按键路线核对完整战报。
const assert=require('node:assert/strict');
const {route,loadout}=require('./star-routes.cjs');
const {Battle,comboFor,defaults,stages}=window.StarBattle;
const dt=1/120;
const near=(v,w)=>assert.ok(Math.abs(v-w)<1e-7,v+' != '+w);
const gear=(a,b)=>defaults.map(([weapon,charm],id)=>[weapon,charm,id?b:a]);
const combo=(a,b,config={})=>new Battle(1,{retry:true,gear:gear(a,b),solo:false,...config});
function hug(g){g.charge=100;g.bond()}

{
  for(const [a,b,name] of [['meteor','meteor','同心拥抱'],['meteor','freeze','碎冰星爆'],
    ['bloom','meteor','繁花星阵'],['freeze','bloom','静谧暖冬']]){
    assert.equal(comboFor(gear(a,b)).name,name);
    assert.deepEqual(comboFor(gear(a,b)),comboFor(gear(b,a)));
  }
  const g=combo('meteor','meteor',{decor:['tent']});
  g.team[0].hp=1;g.bond();assert.equal(g.report.hugs,0);
  hug(g);g.bond();
  assert.equal(g.report.hugs,1);assert.equal(g.team[0].hp,4);assert.equal(g.report.bond,60);
  const ice=combo('meteor','freeze',{decor:['statue'],enhanced:true});
  hug(ice);assert.equal(ice.report.bond,140);near(ice.enemies[0].stagger,280*1.15);
  const flowers=combo('meteor','bloom');
  for(const h of flowers.team)h.hp=1;
  hug(flowers);flowers.team[1].x=430;
  for(let i=0;i<360;i++)flowers.healAura(dt);
  assert.equal(flowers.aura,null);assert.deepEqual(flowers.team.map(h=>h.hp),[6,3]);
  const warm=combo('freeze','bloom',{enhanced:true});
  warm.team[0].hp=0;warm.team[1].hp=1;hug(warm);
  assert.ok(warm.team.every(h=>h.hp===h.max&&h.shield===4.1));
  assert.deepEqual(warm.report.rescues,[0,1]);
  const last=new Battle(5,{retry:true,gear:gear('freeze','meteor')});
  const boss=last.enemies[0];
  last.hit(boss,9999,'meteor',0);assert.equal(last.barrier,'eclipse');
  last.hit(boss,9999,'meteor',1);assert.equal(last.report.damage[1],0);
  last.bond();assert.equal(last.barrier,'');assert.equal(last.report.bond,160);
  last.hit(boss,9999,'cat');last.hit(boss,9999,'meteor',0);
  assert.equal(last.report.kills.eclipse,1);
  assert.equal(last.report.damage[0]+last.report.pet+last.report.bond,boss.max);
  console.log('PASS combinations, healing area, rescue, boss shield and effective damage');
}
{
  const events=[];
  const g=new Battle(0,{solo:false,decor:['lamp','swing','fountain'],meal:'soup',pet:{id:'cat',lv:2},
    outfits:[0,null],retry:true,blessings:['might','haste','haste']},(...args)=>events.push(args));
  const [a,b]=g.team;
  assert.equal(g.charge,15);assert.equal(g.retry,true);assert.deepEqual(g.outfits,[0,null]);
  assert.deepEqual([a.max,b.max],[9,8]);near(a.power,1.18);near(a.cooldown,8*.92*.8*.8);
  near(g.petWait,5*.92);g.petWait=0;g.assist(dt);
  assert.equal(g.report.pet,25);near(g.petWait,7*.92);
  g.started=true;g.pickup={x:a.x,y:a.y-21};b.hp=0;
  g.step(dt);assert.equal(events.find(e=>e[0]==='pickup')[2],25);assert.equal(g.charge,43);
  for(let i=1;i<95;i++)g.step(dt);
  assert.equal(b.hp,0);g.step(dt);assert.equal(b.hp,3);
  assert.deepEqual(g.report.rescues,[1,0]);
  const pie=new Battle(0,{meal:'pie',blessings:['might','might']});
  near(pie.team[0].power,1.12*1.36);
  const lunch=new Battle(0,{meal:'bento'});
  lunch.hurt(lunch.team[0],99);lunch.hurt(lunch.team[1],99);
  assert.deepEqual(lunch.team.map(h=>h.hp),[1,0]);assert.equal(lunch.downs,1);
  assert.equal(new Battle(0,{meal:'pudding'}).meal,'pudding');
  console.log('PASS furnishings, meals, blessings, rescue duration and battle options');
}
{
  // 落柱/安全区的最后 0.25 秒。站在安全区不动、跑早、跑迟、靠护盾抵挡都不给分。
  function warning(type,left,escape,shield=0){
    const g=new Battle(1,{retry:true}),p=g.team[0],e=g.enemies[0];
    p.shield=shield;g.team[1].x=350;
    const hit=type==='moon'?400:60,clear=type==='moon'?250:190;
    p.x=hit;
    e.action={type,left,x:250,w:60,xs:[60]};
    g.enemy(e,dt);
    if(escape)p.x=clear;
    while(e.action)g.enemy(e,dt);
    return g.report.dodges[0];
  }
  for(const type of ['pillar','moon']){
    assert.equal(warning(type,.25,true),1);
    assert.equal(warning(type,.3,true),0);
    assert.equal(warning(type,.2,false),0);
    assert.equal(warning(type,.2,true,1),0);
  }
  for(const type of ['dash','wave'])for(const landEarly of [false,true]){
    const g=new Battle(type==='wave'?3:1,{retry:true}),e=g.enemies[0],p=g.team[0];
    p.x=460;e.x=576;e.y=274;
    e.action={type,left:dt*2,y:274,dir:-1};
    g.enemy(e,dt);p.y=201;g.enemy(e,dt);
    assert.equal(g.report.dodges[0],0,'wait for crossing');
    if(landEarly)p.y=300;
    for(let i=0;i<105;i++){g.enemy(e,dt);g.hazards(dt)}
    assert.equal(g.report.dodges[0],landEarly?0:1,type);
    assert.equal(p.hp,landEarly?p.max-2:p.max,type);
  }
  function graze(offset,inv=0){
    const events=[];
    const g=new Battle(0,{},type=>events.push(type)),p=g.team[0];
    g.team[1].x=460;p.inv=inv;
    const source={resolved:0};
    g.attacks=[0,1].map(i=>({type:'orb',x:p.x-30-i*5,y:p.y-21-offset,vx:180,vy:0,life:5,damage:1,source}));
    for(let i=0;i<80;i++)g.hazards(dt);
    assert.equal(events.filter(s=>s==='dodge').length,g.report.dodges[0]);
    assert.equal(g.charge,g.report.dodges[0]*6);
    return [g.report.dodges[0],g.hits];
  }
  assert.deepEqual(graze(26),[1,0]);assert.deepEqual(graze(18),[0,1]);
  assert.deepEqual(graze(36),[0,0]);assert.deepEqual(graze(26,1),[0,0]);
  console.log('PASS late escapes, close projectiles, duplicate prevention, invulnerability');
}
{
  for(const hard of [false,true])for(const [index,level] of stages.entries()){
    const options={solo:!hard,hard,gear:hard?loadout(index,true):defaults,level:hard?11:Math.min(9,1+index),ranks:hard?{fan:4,bow:3,scarf:2,pendant:3,meteor:2}:index>=6?{wand:2,scarf:1,feather:1}:{},enhanced:hard||index>=5,pet:{id:'cat',lv:hard?5:1}};
    const g=new Battle(index,options);
    let hp=0;
    const seen=new Set();
    const count=()=>{for(const e of g.enemies)if(!seen.has(e)){seen.add(e);hp+=e.max}};
    count();
    for(const frame of route(index,options)){
      const wave=g.waveNo;
      g.step(dt,...frame);
      if(wave!==g.waveNo)count();
    }
    const {damage,bond,pet,kills}=g.report;
    assert.equal(g.result,'win',level.title);
    // 守灯以倒计时结束为胜，未击杀的敌人保留剩余生命。
    assert.equal(damage[0]+damage[1]+bond+pet,hp-g.enemies.reduce((n,e)=>n+e.hp,0),level.title);
    for(const [id,n] of Object.entries(kills)){
      const expected=Array.from(seen).filter(e=>!e.hp).map(e=>e.kind);
      assert.equal(n,expected.filter(k=>k===id).length);
    }
  }
  console.log('PASS 24 route replays, every enemy and every HP attributed exactly once');
}
