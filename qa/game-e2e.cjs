'use strict';
// 无头 Chrome，使用键盘事件与确定的动画时钟。通关进度和战场状态由游戏产生。
const {openBrowser,portable,url}=require('./browser.cjs');
const {route,loadout}=require('./star-routes.cjs');
const {equipTeam}=require('./expansion.cjs');
const assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
  const browser=await openBrowser(),errors=[];
  try{
    const p=await browser.newPage({viewport:{width:1366,height:800},offline:true});
    p.on('pageerror',e=>{if(!errors.length)console.error(e);errors.push(e.message)});
    p.on('request',r=>{if(r.url().startsWith('http'))errors.push(r.url())});
    await p.addInitScript(()=>{
      let now=2000,fn;
      Object.defineProperty(performance,'now',{value:()=>now,configurable:true});
      window.requestAnimationFrame=cb=>{fn=cb;return 1};
      window.tick=(steps=1)=>{now+=steps*1000/120+.0000001;fn(now)};
      window.readOptions=()=>new StarSave.Save().options();
      const send=(type,code)=>window.dispatchEvent(new KeyboardEvent(type,{code,bubbles:true}));
      let old=new Set();
      window.playRoute=seq=>{
        for(const [keys,steps] of seq){
          const current=new Set(keys);
          for(const k of old)if(!current.has(k))send('keyup',k);
          for(const k of current)if(!old.has(k))send('keydown',k);
          old=current;tick(steps);
        }
      };
      window.advance=count=>{for(let j=0;j<count;j++)tick(10)};
    });
    p.setDefaultTimeout(5000);
    const click=cmd=>p.evaluate(cmd=>{
      const a=[...document.querySelectorAll('button[data-cmd]')].find(b=>b.dataset.cmd===cmd&&b.offsetWidth&&!b.disabled);
      if(!a)throw new Error(cmd+' missing. '+document.body.innerText.slice(-220));
      a.click();
    },cmd);
    const snap=async name=>{await p.waitForTimeout(230);await p.screenshot({path:path.join(__dirname,name+'.png')})};
    await p.goto(process.argv.includes('--source')?url:portable);await p.evaluate(async()=>{await document.fonts.ready;tick()});
    await click('sound');await snap('world');
    await click('node:2');assert.equal(await p.locator('main').getAttribute('data-scene'),'map');
    for(const hard of [false,true]){
      if(hard){await click('chart');await click('hard');await click('duo')}
      await click('go');
      for(let i=0;i<12;i++){
        if(!hard&&i===1){
          const data=()=>p.evaluate(()=>JSON.parse(localStorage.getItem(StarSave.key)));
          const before=await data();
          await click('start');
          await p.evaluate(()=>advance(1450));
          assert.match(await p.locator('#s-title').innerText(),/再试/);
          assert.match(await p.locator('#s-dialog').innerText(),/探索保底：星愿币 \+11 · 经验 \+9/);
          assert.deepEqual(await data(),{...before,gold:before.gold+11,xp:before.xp+9});
          console.log('PASS idle loss, +11 gold and +9 xp only, no advance, retry');
          await click('reset');
        }
        const options=await p.evaluate(()=>readOptions());
        assert.equal(options.hard,hard);assert.equal(options.solo,!hard);
        const steps=route(i,{...options,retry:!hard&&i===1});
        const groups=[];
        for(const [[a,b],bond] of steps){
          const move=[];
          if(a.dir)move.push(a.dir>0?'KeyD':'KeyA');if(a.attack||a.attackHold)move.push('KeyE');if(a.dash)move.push('KeyQ');if(a.jump)move.push('KeyW');if(a.skill)move.push('KeyS');
          if(b.dir)move.push(b.dir>0?'ArrowRight':'ArrowLeft');if(b.attack||b.attackHold)move.push('Slash');if(b.dash)move.push('ShiftRight');if(b.jump)move.push('ArrowUp');if(b.skill)move.push('ArrowDown');
          if(bond)move.push('Space');
          const prev=groups.at(-1);
          if(prev&&prev[1]<10&&String(prev[0])===String(move))prev[1]++;
          else groups.push([move,1]);
        }
        await click('start');
        const split=Math.min(23,groups.length);
        await p.evaluate(seq=>playRoute(seq),groups.slice(0,split));
        if(!hard&&i%2===1)await snap('boss-'+(i+1));
        await p.evaluate(seq=>{playRoute(seq);playRoute([[[],1]]);advance(15)},groups.slice(split));
        const record=await p.evaluate(i=>{const s=new StarSave.Save();return {r:s.records[i],title:document.querySelector('#s-title')?.textContent}},i);
        console.log(hard?'duo eclipse':'solo normal',i+1,record);
        assert.equal(record.r?.stars,3);assert.ok(record.title);
        if(!hard&&[0,5,11].includes(i))await snap('won-'+(i+1));
        if(!hard&&i===10){
          // 末关和星蚀长战改用弓、围巾与冰冻/治疗组合。只通过菜单换装。
          await click('map');await equipTeam(p,click,loadout(11));await click('go');
        }else if(i<11)await click('next');
        else{
          await p.keyboard.press('Escape');
          assert.equal(await p.locator('#battle').getAttribute('data-scene'),'map','Esc after result');
        }
      }
      await p.evaluate(()=>tick());await snap(hard?'map-eclipse':'map-clear');
      await p.reload();await p.evaluate(()=>tick());
      assert.equal(await p.evaluate(()=>new StarSave.Save().stars),36);
    }
    await click('home');
    for(const [i,id] of ['swing','fountain','flowers'].entries()){
      await click('deco:'+i);await click('place:'+i+':'+id);
      await click('plot:'+i);
      if(!i){await click('harvest:0');await click('plot:0')}
      await click('plant:'+i+':'+['carrot','tomato','pumpkin'][i]);
    }
    await click('pets');await click('pets:fox');await click('adopt:fox');await click('close');
    await p.evaluate(()=>{const now=Date.now();Date.now=()=>now+181000;tick()});
    await p.waitForTimeout(650);await snap('garden-grown');
    for(let i=0;i<3;i++){await click('plot:'+i);await click('harvest:'+i)}
    await click('pets');await click('feed:fox:pumpkin');await click('close');
    await p.reload();const options=await p.evaluate(()=>readOptions());
    assert.equal(options.pet.id,'fox');assert.equal(options.pet.lv,2);assert.equal(options.cozy,3);
    await click('go');await p.evaluate(()=>tick());
    assert.equal(await p.locator('.bond small').textContent(),'15%');
    console.log('PASS three placed furnishings, simulated elapsed crop time, harvest, pet level and 15% bond persisted');
    assert.deepEqual(errors,[]);
    console.log('PASS 24 victories, 72 stars, reload, no external requests or script errors');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
