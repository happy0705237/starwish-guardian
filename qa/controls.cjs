'use strict';
const {openBrowser,portable,url}=require('./browser.cjs');
const assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
  const br=await openBrowser(),errors=[];
  try{
    for(const mobile of [false,true]){
      const p=await br.newPage({isMobile:mobile,hasTouch:mobile,offline:true,viewport:mobile?{width:390,height:844}:{width:1440,height:900}});
      p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
      p.on('request',r=>{if(r.url().startsWith('http'))errors.push(r.url())});
      p.setDefaultTimeout(3000);
      const el=s=>p.locator(s+':visible').last();
      const click=cmd=>mobile?el('[data-cmd="'+cmd+'"]').tap():el('[data-cmd="'+cmd+'"]').click();
      const data=()=>p.evaluate(()=>JSON.parse(localStorage.getItem(StarSave.key)));
      const shot=async n=>{await p.waitForTimeout(245);await p.screenshot({path:path.join(__dirname,(mobile?'touch-':'pc-')+n+'.png')})};
      const bounds=async s=>{
        const b=await el(s).boundingBox(),v=p.viewportSize();
        assert.ok(b&&b.x>=-2&&b.y>=-1&&b.x+b.width<=v.width+2&&b.y+b.height<=v.height+1,s+' '+JSON.stringify([b,v]));
      };
      await p.goto(process.argv.includes('--source')?url:portable);await p.evaluate(()=>document.fonts.ready);
      await bounds('#battle');await shot('map');
      assert.equal((await data()).gold,100);
      await click('home');await shot('home');
      await click('plot:0');await click('harvest:0');await click('plot:0');await click('plant:0:carrot');
      await click('plot:0');await click('water:0');
      assert.equal((await data()).plots[0].watered,true);
      await click('plot:1');await click('plant:1:tomato');await click('plot:2');await click('plant:2:pumpkin');
      await click('deco:1');await shot('deco');await click('place:1:flowers');
      await click('pets');await shot('pets');await click('feed:cat:carrot');await click('close');
      await click('quests');await click('claim:0');await click('close');await click('home');await shot('garden');
      assert.equal((await data()).gold,45);
      await click('store');await click('sell:carrot');await click('close');
      assert.equal((await data()).gold,53);
      await click('gear');await click('up:0:wand');await click('close');
      assert.equal((await data()).gold,53);assert.equal((await data()).upgrades,0);
      // 模拟番茄成熟，实际收获并出售补足首次强化所需的 70 金。
      await p.evaluate(()=>{const now=Date.now;Date.now=()=>now()+91000});
      await click('home');await click('plot:1');await click('harvest:1');
      await click('store');await click('sell:tomato');await click('close');
      assert.equal((await data()).gold,71);
      await click('gear');await shot('gear');await click('up:0:wand');await click('gear:0:feather');await click('equip:0:feather');await click('close');
      await p.reload();const d=await data();
      assert.equal(d.gold,1);assert.equal(d.gear[0][1],'feather');assert.equal(d.ranks.wand,1);
      assert.equal(d.petXP.cat,1);assert.equal(d.plots[2].crop,'pumpkin');assert.equal(d.decor[1],'flowers');assert.deepEqual(d.claimed,[0]);
      await click('help');await bounds('#s-dialog');await click('close');
      await click('node:0');await shot('intro');await click('start');
      if(!mobile){
        await p.keyboard.down('d');await p.waitForTimeout(390);await p.keyboard.press('w');await p.waitForTimeout(348);await p.keyboard.up('d');
        await p.keyboard.press('s');await p.waitForTimeout(160);
        assert.match(await el('#enemy-info').innerText(),/1\/2 波 · 清敌\s*$/);
        await p.keyboard.press('Escape');await click('help');await click('close');assert.match(await el('#s-title').innerText(),/休息/);await click('close');
        await click('full');await p.waitForTimeout(280);await bounds('#arena');await click('full');
        await p.keyboard.press('r');await p.waitForTimeout(120);assert.ok(await el('#s-intro').isVisible());
        await click('duo');await p.reload();assert.equal((await data()).solo,false);
      }else{
        const session=await p.context().newCDPSession(p);
        async function pt(code,id){const r=await el('#s-pads [data-push="'+code+'"]').boundingBox();return {id,x:r.x+r.width/2,y:r.y+r.height/2}}
        const a=await pt('KeyD',0),b=await pt('ArrowUp',1);
        const fire=(type,touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints});
        await fire('touchStart',[a]);await p.waitForTimeout(349);await fire('touchStart',[a,b]);await p.waitForTimeout(363);await fire('touchEnd',[]);
        await el('.skill.k0').tap();await p.waitForTimeout(125);
        assert.match(await el('#enemy-info').innerText(),/1\/2 波 · 清敌\s*$/);
        assert.match(await el('.skill.k0').innerText(),/s/);
        await click('duo');await click('reset');
        for(const [width,height] of [[844,390],[640,360],[320,568],[768,1024]]){
          await p.setViewportSize({width,height});await p.waitForTimeout(200);
          await bounds('#battle');await bounds('#s-pads');await bounds('#s-team');await shot('battle-'+width);
          await click('pause');await bounds('#s-dialog');await click('close');
        }
      }
      console.log('PASS',mobile?'touch movement and skill, four sizes':'keyboard, pause/help, fullscreen','farm, water, inventory, placement, quests, upgrades, load');
      await p.close();
    }
    assert.deepEqual(errors,[]);
  }finally{await br.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
