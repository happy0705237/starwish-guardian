'use strict';
// 离线浏览器注入标准 Gamepad API 输入，不依赖真实设备。
const {openBrowser,url,portable}=require('./browser.cjs');
const {route}=require('./star-routes.cjs');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await openBrowser(),errors=[];
  try{
    const p=await browser.newPage({offline:true,viewport:{width:1280,height:800}});
    p.on('pageerror',e=>errors.push(e.message));
    p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
    await p.addInitScript(()=>{
      let now=5000;
      const queue=[],pads=[];
      Object.defineProperty(performance,'now',{value:()=>now});
      window.requestAnimationFrame=fn=>queue.push(fn);
      Object.defineProperty(navigator,'getGamepads',{value:()=>{
        if(window.blocked)throw Error('Gamepad input not permitted');
        return pads;
      }});
      const tick=(frames=1,hz=60)=>{
        for(let i=0;i<frames;i++){
          now+=1000/hz+.000001;
          for(const fn of queue.splice(0))fn(now);
        }
      };
      const connect=(index,mapping='standard')=>{
        pads[index]={id:'simulated '+index,index,connected:true,mapping,axes:[0,0],
          buttons:Array.from({length:17},()=>({value:0,pressed:false}))};
      };
      const disconnect=index=>{pads[index]=null;tick(2)};
      const push=(index,keys=[],x=0,y=0,frames=1,scroll=0)=>{
        const d=pads[index];d.axes=[x,y,0,scroll];
        d.buttons.forEach((button,i)=>{button.pressed=keys.includes(i);button.value=+button.pressed});
        tick(frames);
      };
      const tap=(index,button)=>{push(index,[button]);push(index)};
      const $=s=>document.querySelector(s);
      const expect=(test,label)=>{if(!test)throw Error(label+' | '+document.activeElement?.dataset?.cmd+' | '+($('#s-title')?.textContent||$('#battle').dataset.scene))};
      const key=k=>!!$('[data-push="'+k+'"].down');
      const click=code=>{
        const b=[...document.querySelectorAll('[data-cmd="'+code+'"]')].filter(b=>b.offsetWidth&&!b.disabled).at(-1);
        if(!b)throw Error('missing '+code);
        b.click();tick(2);
      };
      const focusPad=(index,cmd)=>{
        const n=document.querySelectorAll('button').length+2;
        for(let i=0;i<n&&document.activeElement?.dataset.cmd!==cmd;i++)tap(index,5);
        expect(document.activeElement?.dataset.cmd===cmd,'cannot reach '+cmd);
      };
      window.sim={tick,connect,disconnect,push,tap,$,expect,key,click,focusPad};
    });
    await p.goto(process.argv.includes('--portable')?portable:url);
    await p.evaluate(async()=>{await document.fonts.ready;sim.tick()});
    await p.evaluate(()=>{
      const {tick,connect,disconnect,push,tap,$,expect,click,focusPad}=sim;
      click('sound');
      expect(!$('#pad-state'),'no empty badge');
      connect(0,'');tick();expect(!$('#pad-state'),'unmapped controllers ignored');disconnect(0);
      const profile=$('#s-lv');profile.focus();
      connect(2);push(2,[0],0,0,4);
      expect(document.activeElement===profile&&$('#battle').dataset.scene==='map','arrival does not activate or steal focus');
      expect($('#pad-state').textContent.includes('1 媛媛'),'solo assignment');
      push(2);profile.blur();push(2,[],.75);
      expect(document.activeElement.dataset.cmd==='node:1','stick follows map path');
      window.dispatchEvent(new KeyboardEvent('keydown',{code:'ShiftLeft'}));
      tick(40);expect(document.activeElement.dataset.cmd==='node:1','keyboard stops held menu repeat');
      push(2);tap(2,14);expect(document.activeElement.dataset.cmd==='node:0','d-pad left');
      focusPad(2,'home');tap(2,0);
      expect($('#battle').dataset.scene==='home','shoulder navigation and confirm');
      focusPad(2,'wardrobe');tap(2,0);expect($('#s-title').textContent.includes('衣橱'),'home menu');
      tap(2,15);expect($('#s-dialog').contains(document.activeElement),'modal focus stays inside');
      tap(2,1);tap(2,1);expect($('#battle').dataset.scene==='map','B closes then returns home to map');
      click('help');expect($('.pad-guide')?.textContent.includes('Start'),'connected controls in guide');
      tap(2,1);push(2,[0],0,0,12);
      expect($('#battle').dataset.scene==='fight'&&!$('#s-intro').hidden,'holding confirm does not start or jump');
      push(2);push(2,[],.39,0,4);expect(!$('#s-intro').hidden,'stick deadzone');
    });
    console.log('PASS simulated gamepad detection, keyboard focus, map, home, dialog, hold across scenes');
    await p.evaluate(()=>{
      const {push,tap,$,expect,key,tick,disconnect,connect,click}=sim;
      push(2,[],.74,0,16);push(2,[],.38,0,7);
      expect(key('KeyD')&&!key('ArrowRight'),'solo movement and stick hysteresis');
      push(2,[0],.82,0,21);push(2);
      expect(/1\/2 波 · 清敌\s*$/.test($('#enemy-info').innerText),'jump and movement collect a star');
      push(2,[2],0,0,32);expect(key('KeyE'),'X holds charge');push(2);expect(!key('KeyE'),'X release');
      push(2,[1]);expect(key('KeyQ'),'B dash');push(2);
      push(2,[3,4]);expect(key('KeyS')&&key('ArrowDown'),'Y and solo LB skill keys');
      expect($('.skill.k0').classList.contains('waiting')&&$('.skill.k1').classList.contains('waiting'),'both cooldowns started');
      push(2,[3,5]);push(2,[5]);expect(key('Space'),'shared hug remains held');
      push(2);expect(!key('Space'),'hug released');
      push(2,[15]);expect(key('KeyD'),'D-pad movement');
      const keyboard=type=>window.dispatchEvent(new KeyboardEvent(type,{code:'KeyD'}));
      keyboard('keydown');push(2);expect(key('KeyD'),'pad release preserves keyboard');
      push(2,[15]);keyboard('keyup');expect(key('KeyD'),'keyboard release preserves pad');
      push(2,[15,9],0,0,6);
      expect(!key('KeyD')&&$('#s-title').innerText.includes('休息'),'Start pause, clear movement');
      push(2,[15]);push(2,[15,9]);push(2,[15],0,0,4);
      expect($('.s-mask').hidden&&!key('KeyD'),'resume waits for neutral');
      push(2);push(2,[],.6);expect(key('KeyD'),'neutral rearms input');
      window.dispatchEvent(new Event('blur'));tick(2);window.dispatchEvent(new Event('focus'));tick(2);
      expect(!$('.s-mask').hidden&&!key('KeyD'),'focus loss pauses');
      tap(2,1);push(2,[14]);expect(key('KeyA'),'left movement');
      disconnect(2);
      expect(!$('#pad-state')&&!key('KeyA')&&!$('.s-mask').hidden,'unplug pauses and releases');
      click('close');click('duo');click('reset');
      connect(2);tick(2);push(2,[15]);
      expect($('#pad-state').textContent.includes('1 dandan')&&key('ArrowRight')&&!key('KeyD'),'one controller plus keyboard');
    });
    console.log('PASS simulated first-star pickup, skill, hug, keyboard overlap, blur, pause, resume and hot unplug');
    await p.evaluate(()=>{
      const {connect,tick,push,tap,$,expect,key,disconnect,click}=sim;
      connect(0);tick(2);
      expect(!$('.s-mask').hidden&&$('.pad-guide').textContent.includes('2 dandan'),'safe reassignment');
      tap(0,9);push(2);push(2,[14,2,3,5]);push(0,[15,2,3,5]);
      expect(key('KeyA')&&key('ArrowRight')&&key('KeyS')&&key('ArrowDown'),'order follows arrival rather than slot id');
      push(2);expect(!key('KeyA')&&key('Space')&&key('ArrowRight'),'release one controller preserves the other');
      push(0);expect(!key('Space'),'both controllers released');
      connect(1);tick(2);push(1,[0,3],-.94);expect(!key('KeyA')&&!key('Space'),'third controller inactive');
      disconnect(1);expect($('.s-mask').hidden,'standby unplug does not pause');
      push(0,[15]);disconnect(2);
      expect(!$('.s-mask').hidden&&!key('ArrowRight')&&$('#pad-state').textContent.includes('1 dandan'),'unplug and reassign during battle');
      tap(0,9);push(0,[15]);expect(key('ArrowRight'),'remaining pad controls player two');
      window.blocked=true;tick(2);expect(!$('#pad-state')&&!key('ArrowRight')&&!$('.s-mask').hidden,'denied input fails closed');
      window.blocked=false;tick(2);push(0);click('map');connect(2);tick(2);
    });
    console.log('PASS simulated dual pads, connection order, reassignment, concurrent hug and API loss');
    for(const [width,height] of [[1280,800],[320,568],[640,360],[390,844],[768,1024]]){
      await p.setViewportSize({width,height});
      await p.evaluate(()=>{
        const {click,expect,$,push}=sim;
        for(const scene of ['map','fight']){
          if(scene==='fight')click('go');
          const a=$('#pad-state').getBoundingClientRect(),n=$('header nav').getBoundingClientRect();
          expect(a.left>=0&&a.right<=innerWidth&&a.top>=0&&a.bottom<=innerHeight,'status fits '+innerWidth+'px');
          expect(a.right<=n.left+1||a.bottom<=n.top+1,'status clear of navigation '+innerWidth+'px');
          if(scene==='fight')click('map');
        }
        if(innerWidth===640){
          click('help');push(0,[],0,0,15,.8);
          expect($('#s-dialog').scrollTop>0,'right stick can scroll long help');
          push(0,[],0,0,18,-1);push(0);
          expect($('#s-dialog').scrollTop===0,'right stick scroll back');click('close');
        }
      });
    }
    console.log('PASS gamepad status across five screen sizes, no external requests or script errors');
    // 路线中的整场输入只走两只模拟手柄。从选关、移动、跳跃、施法到结算。
    const options=await p.evaluate(()=>new StarSave.Save().options());
    assert.equal(options.solo,false);
    const frames=route(0,options);
    await p.evaluate(frames=>{
      const {tap,push,tick,expect,$}=sim;
      tap(0,0);
      expect(!$('#s-intro').hidden,'controller selects stage');
      for(const [keys,bond] of frames){
        keys.forEach(({dir,jump,skill,attackHold,dash},player)=>{
          const buttons=[];
          if(jump)buttons.push(0);
          if(skill)buttons.push(3);
          if(attackHold)buttons.push(2);
          if(dash)buttons.push(1);
          if(bond&&player)buttons.push(5);
          push(player?2:0,buttons,dir,0,0);
        });
        tick(1,120);
      }
      push(0);push(2);tick(75);
      expect($('#s-title')?.textContent.includes('胜利'),'two controllers complete a campaign stage');
      expect(JSON.parse(localStorage.getItem(StarSave.key)).normal[0].stars===3,'three stars recorded');
      tap(2,1);expect($('#battle').dataset.scene==='map','B returns to map after victory');
    },frames);
    assert.deepEqual(errors,[]);
    console.log('PASS controller-only simulated two-player route, level 1, 3 stars, return to map');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
