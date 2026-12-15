'use strict';
// 旧存档在独立浏览器内构造。连战从界面进入，按键序列由相同初始条件下的自动玩家生成。
const {openBrowser,url,portable}=require('./browser.cjs');
const {controls}=require('./star-routes.cjs');
const path=require('node:path'),assert=require('node:assert/strict');
global.localStorage={getItem(){return null},setItem(){}};
require('../star-badges.js');require('../star-save.js');require('../star-trial.js');
function sequence(g){
  const groups=[];
  while(!g.result&&g.time<160){
    const [keys,bond]=controls(g),[a,b]=keys,move=[];
    if(a.dir)move.push(a.dir>0?'KeyD':'KeyA');
    if(a.attack||a.attackHold)move.push('KeyE');if(a.dash)move.push('KeyQ');if(a.jump)move.push('KeyW');if(a.skill)move.push('KeyS');
    if(b.dir)move.push(b.dir>0?'ArrowRight':'ArrowLeft');
    if(b.attack||b.attackHold)move.push('Slash');if(b.dash)move.push('ShiftRight');if(b.jump)move.push('ArrowUp');if(b.skill)move.push('ArrowDown');
    if(bond)move.push('Space');
    const prev=groups.at(-1);
    if(prev&&prev[1]<10&&String(prev[0])===String(move))prev[1]++;
    else groups.push([move,1]);
    g.step(1/120,keys,bond);
  }
  assert.equal(g.result,'win');return groups;
}
function attach(p){
  const click=cmd=>p.evaluate(cmd=>{
    const b=[...document.querySelectorAll('button[data-cmd]')].filter(v=>v.dataset.cmd===cmd&&v.offsetWidth&&!v.disabled).at(-1);
    if(!b)throw Error('找不到 '+cmd+' '+document.body.innerText.slice(-180));
    b.click();
    // 第一条键盘输入承担第一帧，不在点击开战时多走一帧。
    if(cmd!=='start')tick();
  },cmd);
  const data=()=>p.evaluate(()=>JSON.parse(localStorage.getItem(StarSave.key)));
  const snap=async id=>{
    await p.waitForTimeout(210);
    await p.screenshot({path:path.join(__dirname,'v2-'+id+'.png')});
  };
  return {click,data,snap};
}
async function equipTeam(p,click,gear){
  await click('gear');
  for(const [id,kit] of gear.entries()){
    await click('gear:'+id);
    for(const item of kit){
      const choice=id+':'+item;
      await click('gear:'+choice);
      if(await p.locator('[data-cmd="equip:'+choice+'"]').isEnabled())await click('equip:'+choice);
    }
  }
  await click('close');
  assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.getItem(StarSave.key)).gear),gear);
}
async function create(browser,uri,errors,small=false){
  const p=await browser.newPage({offline:true,isMobile:small,hasTouch:small,viewport:small?{width:320,height:640}:{width:1280,height:800}});
  p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
  p.on('request',r=>{if(r.url().startsWith('http'))errors.push(r.url())});
  await p.addInitScript(()=>{
    let now=5000,frame;
    Object.defineProperty(performance,'now',{value:()=>now});
    window.requestAnimationFrame=f=>{frame=f;return 1};
    window.tick=(steps=1)=>frame(now+=steps*1000/120+.0000001);
    window.play=groups=>{
      let prior=new Set();
      const send=(type,code)=>window.dispatchEvent(new KeyboardEvent(type,{code,bubbles:true}));
      for(const [codes,count] of [...groups,[[],1]]){
        const keys=new Set(codes);
        for(const k of prior)if(!keys.has(k))send('keyup',k);
        for(const k of keys)if(!prior.has(k))send('keydown',k);
        prior=keys;tick(count);
      }
      for(let i=0;i<16;i++)tick(10);
    };
  });
  p.setDefaultTimeout(5000);await p.goto(uri);
  await p.evaluate(async()=>{await document.fonts.ready;tick()});
  return p;
}
async function runTrial(p,blessings,shot,set='classic'){
  const {click,data,snap}=attach(p);
  const original=await data(),save=new StarSave.Save();save.d=structuredClone(original);
  const trial=new StarTrial.Trial(save,set);await click('trial');
  if(set!=='classic')await click('trial:'+set);
  if(shot)await snap('trial');
  await click(set==='classic'?'challenge':'challenge:'+set);
  for(let i=0;i<trial.bosses.length;i++){
    const g=trial.next(),hp=g.team.map(h=>h.hp+'/'+h.max);
    assert.equal(g.act,1);assert.equal(g.enemies[0].kind,g.level.boss);
    assert.deepEqual(await p.locator('.ally div>span:not(.meter)').allTextContents(),hp);
    const move=sequence(g);
    await click('start');await p.evaluate(groups=>play(groups),move);
    assert.match(await p.locator('#s-title').innerText(),i===trial.bosses.length-1?/完成/:/过关/);
    assert.equal(await p.locator('.battle-log').count(),1);
    trial.finish(g,save);
    if(i<trial.bosses.length-1){
      assert.equal(await p.locator('[data-cmd^="bless:"]').count(),3);
      if(shot&&i===0){await p.keyboard.press('Escape');await snap('blessings')}
      assert.equal(trial.choose(blessings[i]),true);assert.equal(trial.choose(blessings[i]),false);
      await click('bless:'+blessings[i]);
    }
  }
  if(shot)await snap('clear');
  const final=await data();
  assert.deepEqual(final,save.d);
  for(const k of ['normal','eclipse','gold','xp','selected','meal'])assert.deepEqual(final[k],original[k]);
  await click('map');await p.reload();await p.evaluate(()=>tick());
  assert.deepEqual((await data()).trialBest,save.d.trialBest);
  console.log('PASS',trial.key,trial.total.toFixed(2)+'s','carry HP, three choices, record, main save unchanged');
}
module.exports={sequence,attach,create,equipTeam};
if(require.main===module)(async()=>{
  const b=await openBrowser(),errors=[];
  try{
    const p=await create(b,process.argv.includes('--source')?url:portable,errors),{click,data,snap}=attach(p);
    await click('trial');assert.equal(await p.locator('[data-cmd=challenge]').isDisabled(),true);await click('close');
    const legacy=await data();
    for(const k of ['outfits','readMail','kills','sky','pats','meal','trialBest'])delete legacy[k];
    Object.assign(legacy,{normal:Array.from({length:6},()=>({stars:3,best:44})),selected:4,petXP:{cat:7,bunny:2,fox:28},bag:{carrot:7,tomato:4,pumpkin:3},owned:['lamp','flowers','tent'],decor:['lamp','flowers','tent'],sound:false,xp:770});
    await p.evaluate(d=>localStorage.setItem(StarSave.key,JSON.stringify(d)),legacy);
    await p.reload();await p.evaluate(async()=>{await document.fonts.ready;tick()});
    const current=await data();
    for(const [k,value] of Object.entries(legacy))assert.deepEqual(current[k],k==='petXP'?{...value,otter:0}:k==='bag'?{...value,berry:0,melon:0}:value);
    assert.deepEqual(current.kills,{});
    await click('home');assert.equal(await p.locator('.spot.pet').count(),3);
    await click('pat:cat');await click('pat:cat');assert.equal((await data()).petXP.cat,8);
    await click('sky');await snap('dusk');await click('sky');await p.evaluate(()=>{for(let j=0;j<30;j++)tick(9)});
    await snap('night');assert.equal((await data()).sky,'night');
    await click('wardrobe');await click('wardrobe:pair:6');await snap('wardrobe');await click('wear:pair:6');await click('close');
    await click('book');await click('book:journal:wish');await snap('wish');await click('close');
    await click('kitchen');await snap('kitchen');await click('cook:bento');await click('unpack');
    assert.deepEqual((await data()).bag,{...legacy.bag,berry:0,melon:0});
    await click('cook:pudding');await click('map');
    await click('go');await click('map');assert.equal((await data()).meal,'pudding');
    console.log('PASS V1 save upgrade, three pets, cooldown, day/dusk/night, wardrobe, wish, meal cancel');
    await click('trial');await click('challenge');await click('duo');assert.equal((await data()).solo,true);
    // 单人搭档会自行打到半血，此时等待玩家破盾。双人都放下按键才能稳定触发失败。
    await click('map');await click('duo');await click('trial');await click('challenge');
    await click('start');await click('pause');await click('reset');await click('start');
    await p.evaluate(()=>{for(let i=0;i<6000&&!document.querySelector('#s-title');i++)tick(10)});
    assert.match(await p.locator('#s-title').innerText(),/止步/);await click('reset');
    assert.equal(await p.locator('.s-stage b').innerText(),'1/3');await click('map');await click('solo');
    await runTrial(p,['might','haste'],true);
    await click('duo');await runTrial(p,['heal','might'],false);
    await click('hard');await runTrial(p,['haste','heal'],false);
    await click('solo');await runTrial(p,['might','might'],false);
    await click('home');await click('book');await click('book:monsters');await click('book:monsters:dragon');await snap('bestiary');await click('close');
    await click('profile');await click('transfer');
    const code=await p.locator('#export-code').inputValue(),full=await data();
    const q=await create(b,url,errors,true),mobile=attach(q);
    await mobile.click('profile');await mobile.click('transfer');
    const target=await mobile.data();
    await q.locator('#import-code').fill(code+'x');await mobile.click('preview');
    assert.match(await q.locator('#toast').innerText(),/校验失败/);assert.deepEqual(await mobile.data(),target);
    await q.locator('#import-code').fill(code);await mobile.click('preview');
    assert.deepEqual(await mobile.data(),target);await mobile.click('restore');
    await q.reload();await q.evaluate(()=>tick());assert.deepEqual(await mobile.data(),full);
    await mobile.click('home');await mobile.snap('mobile-night');await mobile.click('kitchen');
    assert.ok(await q.locator('#s-dialog').evaluate(el=>el.clientWidth>=el.scrollWidth));await mobile.snap('mobile-kitchen');
    await mobile.click('map');await mobile.click('trial');await mobile.snap('mobile-trial');await mobile.click('close');
    await mobile.click('go');await mobile.click('start');assert.equal((await mobile.data()).meal,null);
    await q.evaluate(frames=>play(frames),sequence(new StarBattle.Battle(full.selected,Object.assign(new StarSave.Save(),{d:full}).options())));
    assert.match(await q.locator('#s-title').innerText(),/胜利/);
    assert.match(await q.locator('#s-dialog').innerText(),/评价 SS ×1\.5/);
    assert.equal((await mobile.data()).gold-full.gold,207);
    await p.evaluate(()=>{
      const s=new StarSave.Save();
      Object.assign(s.d,{normal:Array.from({length:12},()=>({stars:3,best:44})),hard:false,solo:true,xp:1770,selected:6});
      s.write();
    });
    await p.reload();await p.evaluate(()=>tick());
    await runTrial(p,['heal','might'],false,'dawn');
    await click('duo');await runTrial(p,Array(5).fill('heal'),false,'both');
    assert.equal(Object.keys((await data()).trialBest).length,6);
    assert.deepEqual(errors,[]);
    console.log('PASS campaign transfer, reject corrupt code, confirm, reload, one-use pudding, 320px, no errors or network');
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
