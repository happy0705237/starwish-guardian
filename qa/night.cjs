'use strict';
const {create,attach,sequence}=require('./expansion.cjs');
const {openBrowser,url,portable}=require('./browser.cjs');
const assert=require('node:assert/strict');
require('../star-night.js');
const {Run,sector,relics}=StarNight;
function setup(solo=true,hard=false){
  const s=new StarSave.Save();
  Object.assign(s.d,{normal:Array.from({length:6},()=>({stars:3,best:20})),xp:800,solo,hard,sound:false,meal:'soup'});
  return s;
}
assert.throws(()=>new Run(new StarSave.Save()));
const weather=new Set();
for(const solo of [true,false])for(const hard of [false,true]){
  const s=setup(solo,hard),run=new Run(s,5632);
  for(let j=0;j<18;j++){
    const g=run.next();
    assert.deepEqual(g.chart,sector(run.seed,j,hard));weather.add(g.chart.climate);
    assert.equal(g.meal,null);assert.equal(g.round,2*j+1);
    assert.throws(()=>run.next());
    sequence(g);
    assert.equal(g.round,2*j+2);
    if(j%3===2)assert.equal(g.level.boss,['fox','dragon','eclipse','whale','stag','phoenix'][Math.floor(j/3)]);
    run.finish(g,s);
    const paid=s.d.gold;run.finish(g,s);
    assert.equal(s.d.gold,paid);assert.equal(s.d.xp,800);
    assert.equal(new Set(run.choices).size,3);
    assert.equal(run.choose('unknown'),false);
    assert.equal(run.choose(run.choices[0]),true);assert.equal(run.choose(run.choices[0]),false);
  }
  assert.equal(s.d.nightBest[run.key].waves,36);
  assert.equal(s.d.meal,'soup');
  console.log('PASS 36 waves, six bosses, no duplicate reward',run.key,run.total.toFixed(2));
}
for(let seed=1000;seed<=1100;seed++)weather.add(sector(seed,1,false).climate);
assert.equal(weather.size,5);
{
  const s=setup(),r=new Run(s,4011);
  for(const [k,v] of Object.entries(relics))if(Number.isFinite(v.cap))r.talents[k]=v.cap;
  r.hp=[1,0];r.choices=r.draw();assert.equal(new Set(r.choices).size,3);
  assert.ok(r.choose('shield'));assert.equal(r.next().team[0].shield,8);
  const c=setup(),t=new Run(c,8293);const g=t.next();
  g.team[0].x=g.lantern.x;g.team[0].y=g.lantern.y+21;
  g.step(1/120,[{dir:1},{}]);assert.equal(g.lantern,null);assert.ok(g.freeze>=2);
  g.level.boss=null;g.chart.climate='rain';g.freeze=0;
  const p=g.team[1];g.shower={x:p.x,left:.001,risk:0,resolved:0};g.step(1/120,[{},{}]);assert.equal(p.hp,p.max-2);
  console.log('PASS stack caps, fallback supplies, frost lamp, star shower');
}
(async()=>{
  const errors=[],b=await openBrowser();
  try{
    const p=await create(b,process.argv.includes('--source')?url:portable,errors);
    const {click,data,snap}=attach(p);
    await click('night');assert.ok(await p.locator('[data-cmd=sail]').isDisabled());await click('close');
    const s=setup();s.d.nightBest.normalSolo={waves:1,ms:5000,seed:5632};
    await p.evaluate(d=>localStorage.setItem(StarSave.key,JSON.stringify(d)),s.d);await p.reload();
    await p.evaluate(async()=>{await document.fonts.ready;tick()});await click('night');await snap('night-run');
    const run=new Run(s,5632);
    await click('sail:best');await click('pause');await click('close');
    for(let i=0;i<3;i++){
      const g=run.next(),moves=sequence(g);
      await click('start');
      await p.evaluate(sequence=>play(sequence),moves);
      assert.match(await p.locator('#s-title').innerText(),/星海补给/);
      run.finish(g,s);
      assert.deepEqual(await data(),s.d);
      assert.deepEqual(await p.locator('button[data-cmd^="relic:"]').evaluateAll(els=>els.map(e=>e.dataset.cmd.slice(6))),run.choices);
      if(i===0)await snap('night-gifts');
      const id=run.choices[0];run.choose(id);await click('relic:'+id);
    }
    await click('start');await click('pause');await click('reset');
    assert.match(await p.locator('#s-intro').innerText(),/1–2 波/);
    // 切换到双人以排除单人 AI 自动输出。使用同一星图，等到狐王出现后放开两人的按键。
    await click('map');await click('duo');
    const duo=setup(false);duo.d.nightBest.normalDuo={waves:1,ms:5000,seed:5632};
    await p.evaluate(()=>{const d=new StarSave.Save();d.d.nightBest.normalDuo={waves:1,ms:5000,seed:5632};d.write()});
    await p.reload();await p.evaluate(()=>tick());
    await click('night');await click('sail:best');
    const voyage=new Run(duo,5632);
    for(let i=0;i<3;i++){
      const g=voyage.next(),moves=sequence(g);
      await click('start');let ticks=0;
      await p.evaluate(sequence=>play(sequence),i===2?moves.filter(([,n])=>(ticks+=n)<(g.firstTime+.6)*120):moves);
      if(i<2){
        voyage.finish(g,duo);const id=voyage.choices[0];
        voyage.choose(id);await click('relic:'+id);
      }
    }
    await p.evaluate(()=>{for(let i=0;i<2200;i++)tick(10)});
    assert.match(await p.locator('#s-title').innerText(),/星海归航/);
    assert.equal((await data()).nightBest.normalSolo.waves,6);
    assert.equal((await data()).nightBest.normalDuo.waves,5);
    await click('map');await p.reload();await p.evaluate(()=>tick());
    assert.ok(await p.evaluate(()=>{const d=new StarSave.Save().d;return StarTransfer.decode(StarTransfer.encode(d)).nightBest.normalSolo.waves===6}));
    await click('quests');await click('quests:badges');await snap('medals');await click('quests:daily');await snap('today');await click('close');
    await p.setViewportSize({width:320,height:568});await snap('narrow-map');
    await click('night');await snap('narrow-night');await click('close');
    assert.deepEqual(errors,[]);console.log('PASS offline browser, unlock, successive 6 waves, choices, pause, reset, loss, best, transfer');
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
