'use strict';
// 独立的固定步长场景。索引 0 的靶子暂时静止，敌方碰撞用真实 hazards 判定。
const assert=require('node:assert/strict');
global.window=global;
let stored=null;
global.localStorage={getItem:()=>stored,setItem:(k,s)=>stored=s};
for(const name of ['battle','badges','save','transfer','trial','night'])require('../star-'+name+'.js');
const {Battle,items,defaults}=StarBattle,dt=1/120;
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b);
function setup(main='wand',opts={}){
  const events=[];
  const g=new Battle(0,{solo:false,gear:[[main,'scarf','meteor'],defaults[1]],...opts},(type,p)=>events.push(type));
  const [h,m]=g.team,e=g.enemies[0];
  g.enemies=[e];g.started=true;g.freeze=100;
  Object.assign(e,{x:220,y:281,hp:9000,max:9000,limit:2790});
  m.x=440;
  const tick=(key={},n=1,mate={})=>{while(n--)g.step(dt,[key,mate])};
  const hold=(n=Math.round(items[main].hold*120))=>{tick({attack:true,attackHold:true});tick({attackHold:true},n-1);tick()};
  return {g,h,m,e,events,tick,hold};
}
const tap={attack:true},dash={dash:true,dir:1};
{
  const {g,h,tick}=setup();
  tick({},100);assert.equal(h.shots,0);
  tick(dash);assert.equal(h.dashCD,1.1);
  g.hurt(h,1);assert.equal(h.hp,h.max);
  tick({},20);assert.ok(h.x>165&&h.x<180);
  g.hurt(h,1);assert.equal(h.hp,h.max-1);
  tick(tap);assert.equal(h.last,'dash');
  tick({},120);tick({jump:true});tick(dash);
  assert.ok(h.airDash);tick({},21);assert.ok(!h.ground);
  h.dashCD=0;tick(dash);assert.equal(h.dash,0);
  tick({},90);assert.ok(h.ground&&!h.airDash);
  tick({jump:true});tick(dash);assert.ok(h.airDash);
  const late=setup();late.tick(dash);late.tick({},42);late.tick(tap);assert.equal(late.h.last,'tap');
}
for(const type of ['orb','wave','pillar','dash']){
  const {g,h,e,tick}=setup();tick(dash);
  const a={type,resolved:0,risk:1,x:h.x,y:279,dir:-1,w:56,xs:[h.x]};
  if(type==='pillar')g.release(e,a);
  else if(type==='dash'){
    e.action=Object.assign(a,{run:.82,ox:h.x});g.enemy(e,dt);
  }else{
    g.attacks=[{type,source:a,x:h.x,y:279,vx:-120,vy:0,damage:1,life:2}];g.hazards(dt);
  }
  g.dodge(h,a);
  near(h.dashCD,.7);assert.equal(g.charge,6);assert.equal(h.hp,h.max);assert.equal(g.report.dodges[0],1);
}
console.log('PASS manual default, dash displacement, cooldown, airborne limit, landing, follow-up window, four evasion sources');
{
  const {g,tick,h,hold}=setup('wand',{autoAttack:true});
  tick({},121);assert.equal(h.shots,4);assert.equal(g.bullets.at(-1).damage,22);
  hold();assert.ok(g.bullets.some(b=>b.comet));assert.equal(h.last,'charge');
  tick({...dash,...tap});assert.equal(g.bullets.filter(b=>Math.abs(b.bend)===1.15).length,2);
  const c=setup(),second={...c.e,y:320};c.g.enemies.push(second);
  c.hold();near(c.g.charge,4);c.tick({},42);assert.equal(second.hp,8959);
}
{
  const {h,g,e,tick,hold}=setup('blade');
  e.x=122;h.y=249;h.ground=false;e.y=228;
  for(let i=1;i<=4;i++){
    h.reload=0;tick(tap);assert.equal(h.bounces,Math.min(i,3));assert.equal(h.combo,(i-1)%3+1);
  }
  assert.equal(g.report.damage[0],83);tick({},112);assert.equal(h.bounces,0);
  e.y=155;hold();assert.ok(h.vy<0&&!h.ground);assert.equal(g.report.damage[0],126);
  const d=setup('blade');d.e.x=143;d.tick({...tap,...dash});assert.equal(d.g.report.damage[0],26);
  d.tick({},21);assert.equal(d.g.report.damage[0],41);
}
{
  const {g,h,e,tick}=setup('fan');
  tick(tap);const b=g.bullets[0];e.y=199;tick({},20);assert.equal(b.vy,0);
  tick({},54);assert.ok(b.back);tick({dir:1},70);assert.ok(h.gold&&!h.reload);
  tick(tap);assert.ok(g.bullets[0].gold);near(g.bullets[0].damage,26*1.4);
  const pass=setup('fan');pass.tick(tap);pass.tick({},73);
  pass.m.x=pass.g.bullets[0].x;const charge=pass.g.charge;pass.tick({},1,{dir:-1});
  assert.ok(pass.g.bullets[0].sent);near(pass.g.charge-charge,5);near(pass.g.bullets[0].damage,26*1.6);
  const tri=setup('fan');tri.hold();assert.equal(tri.g.bullets.length,3);
  tri.tick({...tap,...dash});assert.ok(tri.g.bullets.some(v=>v.slide));
}
{
  const a=setup('bell');a.e.x=444;
  for(let j=0;j<4;j++){a.tick(tap);a.tick({},63)}
  assert.equal(a.h.bells.length,3);
  a.g.attacks=[{type:'orb',x:76,y:273}];a.hold();
  assert.equal(a.h.bells.length,0);assert.ok(a.g.attacks[0].slow>1);
  a.tick({...tap,...dash});assert.ok(a.h.spin);
  const c=setup('bell');c.e.x=400;c.tick(tap);c.e.x=c.h.bells[0].x;c.e.y=c.h.bells[0].y;c.tick();
  assert.equal(c.h.bells.length,0);assert.equal(c.g.report.damage[0],19);
  for(const y of [210,267]){
    const {h,e,g,tick}=setup('bell');h.y=y;h.ground=false;e.x=68;e.y=155;
    tick(tap);assert.ok(h.slam&&h.vy>900);tick({},15);
    assert.ok(h.ground&&!h.slam);assert.equal(g.bullets.length,2);
    assert.equal(g.report.damage[0],y===210?48:34);
  }
}
{
  const a=setup('bow');a.g.enemies.push({...a.e,x:282},{...a.e,x:354});
  a.tick(tap);a.tick({},70);assert.equal(a.g.report.damage[0],30);
  for(const [n,damage] of [[65,15],[66,70],[87,70],[88,48]]){
    const {g,hold,tick,events}=setup('bow');hold(n);tick({},30);
    assert.equal(g.report.damage[0],damage);assert.equal(events.includes('perfect'),damage===70);
    if(damage===70)near(g.charge,8+48*1.45*.12);
  }
  const d=setup('bow');d.tick({...dash,...tap});assert.equal(d.g.report.damage[0],32);
}
{
  const {g,h,m,tick,events}=setup('harp');
  tick(tap);assert.equal(g.bullets.length,2);assert.ok(h.taut&&h.string);assert.equal(g.report.damage[0],7);
  tick({},22);assert.ok(g.report.damage[0]>=14);
  m.x=110;tick();assert.ok(events.includes('boom')&&!h.string);
  const a=setup('harp');a.hold();assert.equal(a.g.strings(a.h).length,3);
  a.h.y=a.m.y=151;a.h.x=220;a.e.x=254;a.e.y=207;a.h.pulse=0;
  const hp=a.e.hp;a.g.sustain(a.h,dt);assert.ok(a.e.hp<hp,'anchor-only segment damages target');
  a.tick({...tap,...dash});assert.ok(a.h.shield&&a.m.shield&&!a.h.anchor);
}
console.log('PASS all six tap, charge and dash moves, air combo, fan relay, frost slam, perfect release and triangle');
{
  const old=StarSave.fresh();old.normal=[{stars:3,best:19}];old.gear[0][0]='fan';old.ranks.fan=3;
  delete old.autoAttack;delete old.legacyFan;stored=JSON.stringify(old);
  const save=new StarSave.Save();assert.ok(save.itemOpen('fan'));assert.equal(save.options().autoAttack,false);
  const {encode,decode}=StarTransfer;
  const raw=JSON.parse(atob(encode(save.d).split('.')[1])).filter(([i])=>i<29);
  const payload=btoa(JSON.stringify(raw));let crc=2166136261;
  for(const ch of payload)crc=Math.imul(crc^ch.charCodeAt(0),16777619);
  assert.deepEqual(decode('SW2.'+payload+'.'+(crc>>>0).toString(16).padStart(8,'0')),save.d);
  const d=StarSave.fresh();d.normal=old.normal;
  d.gear[0][0]='fan';assert.throws(()=>decode(encode(d)));d.gear[0][0]='blade';
  d.autoAttack=true;assert.deepEqual(decode(encode(d)),d);
  d.gear[1][0]='harp';assert.throws(()=>decode(encode(d)));
  d.normal=Array(6).fill(old.normal[0]);d.eclipse=old.normal;d.ranks={blade:3,harp:2};
  assert.deepEqual(decode(encode(d)),d);
  assert.throws(()=>decode(encode({...d,autoAttack:1})));
  save.d=d;const run=new StarNight.Run(save,4321);run.talents={heart:1,rain:1,fire:1,break:1};
  const g=run.next(),h=g.team[0];h.cd=5;g.move(h,dash,dt);g.dodge(h,{});
  assert.equal(h.cd,4);near(h.dashCD,.7);near(g.charge,20);
  g.shoot(h,'dash');near(h.reload,.27*.88);near(h.power,1.21*1.16);near(g.staggerRate,1.35);
}
console.log('PASS legacy fan progression, SW2 compatibility, loadout validation, toggles and endless relics');

const {simulate}=require('./star-routes.cjs');
for(const main of ['wand','blade','fan','bell','bow','harp']){
  for(let i=0;i<6;i++){
    const {b}=simulate(i,{solo:true,gear:[defaults[0],[main,'feather','bloom']]});
    assert.equal(b.starsWon,3);assert.ok(b.report.damage[1]>0);
  }
}
console.log('PASS 36 companion runs, all six weapons contribute and finish with three stars');
