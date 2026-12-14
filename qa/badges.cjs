'use strict';
// 固定本地日历，验证委托轮换、一次性奖励、旧档与场次结算。浏览器入口仅使用隔离的离线上下文。
const assert=require('node:assert/strict');
global.window=global;
const store=new Map(),clock=Date.now;
global.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
for(const file of ['battle','badges','save','transfer','menus','book'])require('../star-'+file+'.js');
const {Save,key}=StarSave;
const {action,day,valid,fresh,record,command,ready}=StarBadges;
let date=new Date(2026,11,12,23,59,59);
Date.now=()=>date.getTime();
function load(d){
  store.clear();if(d)store.set(key,JSON.stringify(d));
  return new Save();
}
const page=(s,...args)=>StarMenus.build(s,null,'quests',args).body;
const click=(save,cmd)=>command(cmd,{save,show(){},refresh(){},toast(){}});
const win=()=>({
  result:'win',hits:0,downs:0,starsWon:3,hard:true,solo:false,level:{boss:'dragon'},
  team:[{kit:['wand']},{kit:['wand']}],
  report:{damage:[20,30],hugs:4,dodges:[1,2],rescues:[1,1],kills:{bat:5}}
});
const runDay=s=>{
  for(let i=0;i<2;i++){
    action(s,'water','carrot');action(s,'harvest','carrot');action(s,'cook','soup');
    record(s,win());
  }
};
{
  const s=load();
  assert.equal([...page(s).matchAll(/data-cmd="claim:(\d+)"/g)].length,12);
  assert.equal(click(s,'claim:0'),false);
  assert.equal(ready(s),false);
  const original=structuredClone(s.d);
  const g=win();
  g.result='loss';record(s,g);assert.deepEqual(s.d,original);
  g.result='win';record(s,g);assert.equal(s.d.badges.rescues,2);
  const first=structuredClone(s.d);record(s,g);assert.deepEqual(s.d,first);
  const alternate=load();
  const h=win();h.endless=true;h.round=8;h.hits=1;h.solo=true;record(alternate,h);
  const b=alternate.d.badges;
  assert.equal(b.clean,0);assert.equal(b.together,0);assert.equal(b.wands,0);assert.equal(b.depth,8);
  const trial=win();trial.trial=true;record(alternate,trial);assert.equal(b.wands,0);
  assert.ok(valid(b));
  console.log('PASS 8 original and 4 new quests, losses, duplicate settlement, solo and challenge boundaries');
}
{
  const old=StarSave.fresh();delete old.badges;
  Object.assign(old,{
    normal:Array(6).fill({stars:3,best:24}),eclipse:Array(6).fill({stars:3,best:30}),
    readMail:['d0','d1','d2','d3','d4','d5','wish','cat3','cat5','bunny3','bunny5','fox3','fox5','e1','e3','e5'],
    petXP:{cat:28,bunny:28,fox:28},trialBest:{normalSolo:100},ranks:{wand:3},harvests:12,
    owned:Object.keys(StarSave.furniture),kills:{bat:100}
  });
  const s=load(old);
  assert.deepEqual(s.d.badges,fresh());
  assert.match(page(s,'badges'),/已获得 10 \/ 24/);
  const before=s.d.gold;click(s,'medalPay:comet');assert.equal(s.d.gold,before);
  for(const recipe of Object.keys(StarSave.meals))action(s,'cook',recipe);
  record(s,win());record(s,{...win(),endless:true,round:10});
  assert.match(page(s,'badges'),/已获得 18 \/ 24/);
  Object.assign(s.d,{normal:Array(12).fill({stars:3,best:27}),kills:{...s.d.kills,whale:1,stag:1}});
  s.d.petXP.otter=28;s.d.trialBest.normalSoloboth=201.8;
  const all=page(s,'badges');
  const ids=[...all.matchAll(/data-cmd="quests:badges:([a-z]+)"/g)].map(m=>m[1]);
  assert.equal(new Set(ids).size,24);assert.match(all,/已获得 24 \/ 24/);
  for(const id of ids){
    const n=s.d.gold;assert.equal(click(s,'medalPay:'+id),true);
    const after=s.d.gold;assert.ok(after>n,id);
    click(s,'medalPay:'+id);assert.equal(s.d.gold,after);
    assert.ok(valid(s.d.badges));
  }
  assert.equal(new Save().d.badges.claimed.length,24);
  assert.deepEqual(StarTransfer.decode(StarTransfer.encode(s.d)),s.d);
  for(const bad of [{day:-2},{claimed:['leaf','leaf']},{progress:[0,1]},{progress:[7,1,1]},{depth:12},
    {paid:8},{recipes:['salad']},{hugs:1.5},{announced:['fake']},{together:true},{unknown:0}]){
    const forged={...s.d,badges:{...s.d.badges,...bad}};
    assert.equal(valid(forged.badges),false);
    assert.throws(()=>StarTransfer.decode(StarTransfer.encode(forged)));
  }
  console.log('PASS 10 retroactive + 8 challenge and 6 dawn badges, unique payouts, saved progress, invalid codes');
}
{
  const s=load(),oldDay=day();
  runDay(s);s.write();
  const btn='dayPay:'+oldDay+':0';
  const before=s.d.gold;click(s,btn);assert.ok(s.d.gold>before);
  const paid=s.d.gold;
  click(new Save(),btn);assert.equal(new Save().d.gold,paid);
  date.setSeconds(date.getSeconds()+1);
  assert.equal(day(),oldDay+1);
  click(s,'dayPay:'+oldDay+':1');assert.equal(s.d.gold,paid);
  assert.doesNotMatch(page(s,'daily'),/>已领取</);
  runDay(s);
  const frozen=structuredClone(s.d.badges);
  date.setDate(date.getDate()-1);runDay(s);
  assert.deepEqual(s.d.badges,frozen);click(s,btn);assert.equal(s.d.gold,paid);
  date.setDate(date.getDate()+1);
  const tasks=new Set(),combinations=new Set();
  let previous=[];
  for(let i=0;i<366;i++){
    const t=load(),initial=page(t,'daily'),labels=[...initial.matchAll(/<strong>([^<]+)<\/strong>/g)].map(m=>m[1]);
    assert.equal(labels.length,3);
    for(let j=0;j<3;j++){tasks.add(labels[j]);assert.notEqual(previous[j],labels[j])}
    previous=labels;combinations.add(labels.join('/'));
    assert.equal(page(t,'daily'),initial);
    assert.deepEqual(t.d.badges,fresh(),'viewing a date does not write to a save');
    runDay(t);assert.ok(ready(t));
    for(let j=0;j<3;j++){
      const pay='dayPay:'+day()+':'+j,gold=t.d.gold;
      click(t,pay);assert.ok(t.d.gold>gold);
      const after=t.d.gold;click(t,pay);assert.equal(t.d.gold,after);
    }
    assert.equal(t.d.badges.paid,7);
    assert.deepEqual(StarTransfer.decode(StarTransfer.encode(t.d)),t.d);
    date.setDate(date.getDate()+1);
  }
  assert.equal(tasks.size,11);assert.equal(combinations.size,48);
  console.log('PASS local midnight, stale command rejection, rollback protection, 366 days, 11 tasks and 48 combinations');
}
Date.now=clock;
async function ui(){
  const {openBrowser,portable,url}=require('./browser.cjs');
  const br=await openBrowser(),errors=[];
  try{
    const p=await br.newPage({offline:true,hasTouch:true,viewport:{width:390,height:844}});
    p.setDefaultTimeout(4200);
    p.on('pageerror',e=>errors.push(e.message));
    p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
    await p.addInitScript(()=>{
      const date=new Date(2026,11,12,12);
      while(Math.floor(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000)%3)date.setDate(date.getDate()+1);
      Date.now=()=>date.getTime();window.tomorrow=()=>date.setDate(date.getDate()+1);
    });
    await p.goto(process.argv.includes('--portable')?portable:url);
    await p.evaluate(()=>{
      const d=StarSave.fresh();delete d.badges;
      d.normal=[{stars:3,best:14}];d.sound=false;d.plots[1]={crop:'carrot',until:0};
      localStorage.setItem(StarSave.key,JSON.stringify(d));
    });
    await p.reload();await p.evaluate(()=>document.fonts.ready);
    const data=()=>p.evaluate(()=>JSON.parse(localStorage.getItem(StarSave.key)));
    const tap=cmd=>p.locator('[data-cmd="'+cmd+'"]:visible').last().tap();
    await tap('home');
    for(const i of [0,1]){await tap('plot:'+i);await tap('harvest:'+i)}
    await tap('quests');assert.equal(await p.locator('.q-list .q').count(),12);
    await tap('claim:0');await tap('quests:daily');
    const n=await p.evaluate(()=>StarBadges.day());
    await tap('dayPay:'+n+':0');assert.equal((await data()).badges.paid,1);
    await tap('quests:badges');assert.equal(await p.locator('.wish-grid .wish-mark').count(),24);
    assert.equal(await p.evaluate(()=>new Set([...document.querySelectorAll('.wish-grid canvas')].map(c=>c.toDataURL())).size),24);
    await tap('medalPay:dawn');await tap('quests:badges:comet');
    assert.match(await p.locator('.wish-detail').innerText(),/无尽/);
    assert.ok(await p.locator('[data-cmd="medalPay:comet"]').isDisabled());
    for(const [width,height] of [[320,568],[640,360],[844,390],[1280,800]]){
      await p.setViewportSize({width,height});
      for(const tab of ['base','daily','badges']){
        await tap('quests:'+tab);
        assert.ok(await p.locator('#s-dialog').evaluate(el=>el.scrollWidth<=el.clientWidth+1),tab+' at '+width);
      }
    }
    await tap('quests:daily');await p.evaluate(()=>tomorrow());
    await p.locator('[data-cmd="dayPay:'+(n+1)+':0"]').waitFor();
    assert.equal(await p.locator('[data-cmd="dayPay:'+n+':0"]').count(),0);
    const before=await data();await p.reload();assert.deepEqual(await data(),before);
    assert.deepEqual(before.badges.claimed,['dawn']);assert.deepEqual(before.claimed,[0]);
    assert.deepEqual(errors,[]);
    console.log('PASS offline Chrome, real menus, 24 unique pixel emblems, tap claims, midnight refresh and four layouts');
  }finally{await br.close()}
}
if(!process.argv.includes('--node'))ui().catch(e=>{console.error(e);process.exitCode=1});
