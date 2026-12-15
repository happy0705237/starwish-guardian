'use strict';
// 交接后运行 node qa/phase1-ui.cjs --source 或 --portable。仅用独立离线浏览器上下文。
const assert=require('node:assert/strict');
const {openBrowser,url,portable}=require('./browser.cjs');
(async()=>{
  const browser=await openBrowser(),errors=[];
  try{
    const p=await browser.newPage({offline:true});
    p.on('pageerror',e=>errors.push(e.message));
    p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
    p.setDefaultTimeout(6000);
    await p.goto(process.argv.includes('--portable')?portable:url);
    const click=cmd=>p.locator('[data-cmd="'+cmd+'"]:visible').last().click();
    const data=()=>p.evaluate(()=>JSON.parse(localStorage.getItem(StarSave.key)));
    const dialog=p.locator('#s-dialog');
    const fits=async()=>{
      const bad=await p.evaluate(()=>{
        const errors=[];
        for(const group of ['header nav','.route-top','#s-dialog','.phase-grid']){
          const el=document.querySelector(group);if(!el?.offsetWidth)continue;
          const r=el.getBoundingClientRect();
          if(r.left< -1||r.right>innerWidth+1||el.scrollWidth>el.clientWidth+1)errors.push(group+' overflow');
          const buttons=[...el.querySelectorAll('button')].filter(b=>b.offsetWidth&&!b.classList.contains('x'));
          for(const [i,b] of buttons.entries()){
            const a=b.getBoundingClientRect();
            if(b.scrollWidth>b.clientWidth+2||a.left< -1||a.right>innerWidth+1)errors.push(b.dataset.cmd+' clipped');
            for(const c of buttons.slice(0,i)){
              const x=c.getBoundingClientRect();
              if(Math.min(x.right,a.right)-Math.max(x.left,a.left)>2&&Math.min(x.bottom,a.bottom)-Math.max(x.top,a.top)>2)errors.push(c.dataset.cmd+' overlaps '+b.dataset.cmd);
            }
          }
        }
        return errors;
      });
      assert.deepEqual(bad,[]);
    };
    for(const [width,height] of [[1366,800],[320,568],[390,844],[640,360],[844,390]]){
      await p.setViewportSize({width,height});
      await p.evaluate(()=>{
        const d=StarSave.fresh();d.normal=d.eclipse=Array(12).fill({stars:3,best:24});
        Object.assign(d,{gold:3000,cores:30,seals:120,dust:300,maxHeat:12,kills:{bat:60},sound:false});
        d.petXP.cat=8;localStorage.setItem(StarSave.key,JSON.stringify(d));
      });
      await p.reload();await p.evaluate(()=>document.fonts.ready);await fits();
      await click('pact');await fits();await click('pactToggle:iron');await click('heatPay:6');await click('heatPay:8');await click('heatPay:12');
      assert.deepEqual((await data()).contracts,['iron']);assert.equal((await data()).cores,58);await click('close');
      await click('gear');await fits();
      for(let n=0;n<4;n++)await click('up:0:wand');
      assert.equal((await data()).ranks.wand,4);assert.equal((await data()).cores,49);
      await click('runes:0');await fits();await click('runeEquip:0:glass_breaker');
      assert.equal((await data()).runeEquip[0],'glass_breaker');await click('close');
      await click('trial');await click('glory');await fits();await click('exchange:bond_spark');
      assert.equal((await data()).seals,90);await click('close');
      await click('night');await click('workshop');await fits();await click('craft:evade_bolt');await click('craft:reroll');
      assert.equal((await data()).dust,230);await click('close');
      await click('home');await fits();await click('book');await click('book:monsters');await click('book:monsters:bat');
      for(let n=0;n<3;n++)await click('mastery:bat');
      assert.equal((await data()).bestiaryClaimed.bat,3);await click('close');await click('wardrobe');
      assert.equal(await p.locator('canvas[data-suit]').count(),18);
      for(let n=0;n<18;n++){
        await click('wardrobe:pair:'+n);await click('wear:pair:'+n);
        assert.deepEqual((await data()).outfits,[n,n]);
      }
      await click('close');await click('map');
      // 固定战况只测试真实 finish → 存档 → 结果弹窗，完整按键由 game-e2e 验证。
      for(const outcome of ['win','loss']){
        await p.evaluate(outcome=>{
          const proto=StarBattle.Battle.prototype,step=proto.step;
          proto.step=function(...args){
            if(!this.started)return step.apply(this,args);
            proto.step=step;this.time=12;this.finish(outcome);
          };
        },outcome);
        await click('node:0');await click('start');await dialog.waitFor({state:'visible'});
        assert.match(await dialog.innerText(),outcome==='win'?/评价 SS[\s\S]*契约热度 2/:/探索保底/);
        await fits();await click('map');
      }
      assert.deepEqual(errors,[]);console.log('PASS',width,height);
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

