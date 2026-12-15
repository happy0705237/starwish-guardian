'use strict';
// node qa/gear-v21.cjs；加 --source 或 --portable 可额外运行离线浏览器交互检查。
const assert=require('node:assert/strict');
const {simulate}=require('./star-routes.cjs');
const {Battle,defaults,comboFor,itemOpen,itemHint,stages}=StarBattle;
global.localStorage={getItem:()=>null,setItem:()=>{}};
for(const name of ['badges','save','transfer','menus','book'])require('../star-'+name+'.js');
const dt=1/120,near=(x,y)=>assert.ok(Math.abs(x-y)<1e-7,x+' != '+y);
const gear=(a,b)=>defaults.map(([main,accessory],i)=>[main,accessory,i?b:a]);
const orb=(h,sender=0)=>({type:'orb',x:h.x+20,y:h.y-21,vx:-132,vy:0,life:5,damage:1,sender});
const flush=g=>{for(let i=0;i<360;i++)g.projectiles(dt)};
const hug=g=>{g.charge=100;g.bond()};
const cleared=n=>Array.from({length:n},()=>({stars:3,best:34.5}));
{
  const save=new StarSave.Save(),d=save.d;
  d.gold=1200;
  for(const [k,n] of [['bow',0],['twin',2],['reflect',4]]){
    assert.equal(itemOpen(k,5,6),false);
    assert.equal(itemOpen(k,6,n),true);
    assert.equal(itemHint(k),n===0?'普通第 6 关':'星蚀第 '+n+' 关');
    d.normal=cleared(n?6:5);d.eclipse=cleared(Math.max(0,n-1));
    const start=d.gold;
    assert.equal(save.upgrade(k),undefined);assert.equal(d.gold,start);
    const bad=structuredClone(d);
    bad.gear[0][StarBattle.items[k].slot]=k;
    assert.throws(()=>StarTransfer.decode(StarTransfer.encode(bad)));
    bad.gear=d.gear;bad.ranks[k]=1;
    assert.throws(()=>StarTransfer.decode(StarTransfer.encode(bad)));
    d.normal=cleared(6);d.eclipse=cleared(n);
    assert.ok(save.upgrade(k));assert.equal(d.gold,start-70);
    d.gear[0][StarBattle.items[k].slot]=k;
  }
  assert.equal(itemOpen('unknown',6,6),false);
  assert.deepEqual(StarTransfer.decode(StarTransfer.encode(d)),d);
  console.log('PASS normal 6 and eclipse 2/4 unlocks, ranks and loadout transfer gates');
}
{
  const rays=[],g=new Battle(0,{gear:[['bow','scarf','meteor'],defaults[1]]},(type,p)=>{if(type==='ray')rays.push(p)});
  const h=g.team[0];h.x=210;h.y=300;
  g.enemies=[[170,281],[255,201],[330,281],[470,281],[550,281]].map(([x,y],k)=>({...g.enemies[0],hp:300,max:300,limit:300,x,y,k}));
  g.shoot(h,'charge');assert.equal(rays.length,1);near(rays[0].length,430);
  assert.deepEqual(g.enemies.map(e=>e.max-e.hp),[0,0,48,48,48]);
  flush(g);assert.equal(g.report.damage[0],144);
  h.kit[1]='twin';const mate=g.team[1];mate.x=257;
  assert.ok(g.linked);g.shoot(h,'charge');assert.equal(g.report.damage[0],144+3*55);
  mate.x=390;assert.equal(g.linked,false);
  mate.x=257;mate.hp=0;assert.equal(g.linked,false);g.shoot(h,'charge');
  assert.equal(g.report.damage[0],144+3*55+144);
  const boss=new Battle(1,{retry:true,gear:[['bow','twin','meteor'],defaults[1]]}),e=boss.enemies[0];
  e.hp=e.max/2+3;boss.shoot(boss.team[0],'charge');
  assert.equal(boss.barrier,'fox');assert.equal(boss.report.damage[0],3);
  console.log('PASS piercing line, off-line/behind exclusions, twin link and half-HP shield');
}
{
  const g=new Battle(0,{gear:gear('bloom','reflect')}),[a,h]=g.team;
  h.x=a.x;
  assert.equal(g.auto(h,a).skill,false);
  g.attacks=[orb(h,1)];assert.equal(g.auto(h,a).skill,true);
  g.cast(h);assert.equal(h.mirror,.8);near(h.cd,7*.85);
  g.hazards(dt);assert.equal(g.attacks.length,0);assert.equal(g.bullets.length,1);
  assert.equal(g.bullets[0].target,g.enemies[1]);
  assert.equal(g.hits,0);assert.deepEqual(g.report.dodges,[0,0]);
  flush(g);assert.deepEqual(g.report.damage,[0,44]);
  g.hurt(h,3);assert.equal(g.hits,0);
  g.started=true;h.reload=a.reload=5;
  for(let i=0;i<97;i++)g.step(dt);
  assert.equal(h.mirror,0);assert.equal(h.shield,0);
  g.hurt(h,2);assert.equal(h.hp,h.max-2);
  const wave=new Battle(3,{retry:true,gear:gear('reflect','meteor')});
  const p=wave.team[0];wave.cast(p);
  wave.attacks=[{type:'wave',x:p.x,y:283,vx:321,vy:0,life:2,damage:2}];wave.hazards(dt);
  assert.equal(p.hp,p.max);assert.equal(wave.bullets.length,0);assert.equal(wave.attacks.length,1);
  console.log('PASS AI threat response, short reflection window, return to sender, no damage from shielded wave');
}
{
  for(const [s,name] of [['meteor','飞星回响'],['bloom','花镜守望'],['freeze','霜镜归时']]){
    assert.equal(comboFor(gear('reflect',s)).name,name);
    assert.deepEqual(comboFor(gear('reflect',s)),comboFor(gear(s,'reflect')));
  }
  assert.equal(comboFor(gear('reflect','reflect')).name,'同心拥抱');
  const whale=new Battle(7,{retry:true,gear:gear('reflect','meteor')});
  hug(whale);
  const {x,y}=whale.stars[0];
  whale.attacks=Array.from({length:6},(_,i)=>({x:x+86*i,y,bubble:true,chain:true}));
  whale.projectiles(dt);
  assert.equal(whale.attacks.length,0);
  assert.equal(whale.report.bond,60+6*32);assert.deepEqual(whale.report.damage,[0,0]);
  assert.ok(whale.charge>6*4);
  for(const count of [0,1,3,6]){
    const g=new Battle(1,{retry:true,gear:gear('reflect','meteor')});
    g.attacks=Array.from({length:count},()=>orb(g.team[0]));
    g.attacks.push({type:'wave'});hug(g);assert.equal(g.attacks.length,0);
    flush(g);assert.equal(g.report.bond,60+18*(2+Math.min(3,count)));assert.equal(g.charge,0);
    assert.deepEqual(g.report.damage,[0,0]);
  }
  const f=new Battle(1,{retry:true,gear:gear('reflect','bloom')});
  const h=f.team[0];h.hp=1;hug(f);
  assert.ok(f.team.every(p=>p.shield===4&&p.mirror===4&&p.flowerMirror===4));
  f.attacks=[orb(h)];f.hazards(dt);flush(f);
  assert.equal(h.hp,4);assert.equal(f.report.damage[0],44);
  const ice=new Battle(1,{retry:true,gear:gear('reflect','freeze')});
  ice.team[0].cd=1;ice.team[1].cd=7;hug(ice);
  near(ice.freeze,1.5*.78);assert.deepEqual(ice.team.map(p=>p.cd),[0,4]);
  console.log('PASS three mirrored combinations, projectile cap, charge accounting and overlapping effects');
}
{
  for(const lv of [4,5]){
    const g=new Battle(1,{retry:true,pet:{id:'cat',lv}}),e=g.enemies[0];
    g.hit(e,20,'bell',0);near(e.stagger,lv===5?50:40);
    g.hit(e,10,'meteor',0);near(e.stagger,lv===5?60:50);
    const f=new Battle(1,{retry:true,pet:{id:'fox',lv}});
    f.hit(f.enemies[0],20,'wand',0);assert.equal(f.report.damage[0],20);
    f.freeze=2;f.hit(f.enemies[0],20,'wand',0);assert.equal(f.report.damage[0],lv===5?44:40);
    for(const lost of [0,1,2,3]){
      const b=new Battle(0,{pet:{id:'bunny',lv}}),p=b.team[0];
      p.hp-=lost;b.petWait=0;b.assist(dt);
      assert.equal(p.shield,lv===5?Math.max(0,2-lost):0);assert.equal(p.hp,p.max-Math.max(0,lost-2));
    }
  }
  console.log('PASS three pet talents at level 5 only, including partial and full overheal');
}
{
  let count=0;
  for(const hard of [false,true])for(const solo of [false,true]){
    for(const [a,b] of [['reflect','bloom'],['reflect','freeze'],['meteor','reflect']]){
      for(const i of stages.keys()){
        const g=simulate(i,{hard,solo,gear:[['bow','twin',a],['bow','twin',b]],enhanced:true,level:9,pet:{id:['cat','bunny','fox'][i%3],lv:5}}).b;
        assert.equal(g.result,'win');assert.equal(g.starsWon,3);count++;
        if(g.level.boss){
          const {damage,pet,bond}=g.report;
          assert.equal(damage[0]+damage[1]+pet+bond,Math.round(g.level.hp*(hard?1.5:1)*(solo?1:1.55)));
        }
      }
    }
  }
  console.log('PASS '+count+' three-star runs, 3 skill combinations, normal/eclipse, solo/duo, level 9 team');
}
async function browserCheck(){
  const {openBrowser,url,portable}=require('./browser.cjs');
  const browser=await openBrowser(),errors=[];
  try{
    const page=await browser.newPage({offline:true,viewport:{width:1280,height:800}});
    page.setDefaultTimeout(4000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
    await page.goto(process.argv.includes('--portable')?portable:url);
    const click=code=>page.locator('[data-cmd="'+code+'"]:visible').last().click();
    const data=()=>page.evaluate(()=>JSON.parse(localStorage.getItem(StarSave.key)));
    const fits=()=>page.locator('#s-dialog').evaluate(el=>el.scrollWidth<=el.clientWidth+1&&
      [...el.querySelectorAll('.tile')].every(b=>b.scrollWidth<=b.clientWidth+1));
    await click('gear');await click('gear:0:reflect');
    assert.match(await page.locator('.item-panel').innerText(),/星蚀第 4 关/);
    assert.equal(await page.locator('[data-cmd="equip:0:reflect"]').count(),0);
    await page.evaluate(()=>{
      const s=new StarSave.Save(),d=s.d;
      d.normal=d.eclipse=Array(6).fill({stars:3,best:23});
      d.gold=1400;d.cores=9;d.sound=false;d.petXP={cat:28,bunny:28,fox:28};s.write();
    });
    await page.reload();await page.evaluate(()=>document.fonts.ready);
    await click('gear');
    for(const id of ['bow','twin','reflect']){
      await click('gear:0:'+id);
      if(id==='reflect')assert.match(await page.locator('#s-dialog').innerText(),/合体技预览.*花镜守望/);
      await click('equip:0:'+id);
      for(let n=0;n<3;n++)await click('up:0:'+id);
    }
    assert.equal((await data()).gold,290);
    assert.deepEqual((await data()).gear[0],['bow','twin','reflect']);
    assert.match(await page.locator('#s-dialog').innerText(),/当前合体技.*花镜守望/);
    for(const width of [1280,621,390,320]){
      await page.setViewportSize({width,height:width<400?640:800});
      assert.equal(await fits(),true,width+'px gear');
    }
    await click('close');await click('pets');
    for(const id of ['cat','bunny','fox']){
      await click('pets:'+id);
      assert.match(await page.locator('#s-dialog').innerText(),/满级生效|出战生效/);
      assert.equal(await fits(),true,'320px pet '+id);
    }
    await click('close');await page.reload();await click('node:0');
    assert.match(await page.locator('.skill.k0').innerText(),/星光弹反/);
    await click('start');await page.keyboard.press('s');await page.waitForTimeout(450);
    assert.match(await page.locator('.skill.k0 small').innerText(),/s/);
    const n=await page.evaluate(()=>{
      const s=new StarSave.Save(),canvas=document.createElement('canvas');
      canvas.width=640;canvas.height=360;
      const icons=['bow','twin','reflect'].map(k=>StarIcons.icon(k));
      const view=new StarView(canvas),frames=new Set();
      for(const id of ['bloom','meteor','freeze']){
        view.reset();
        const opts=s.options();opts.gear[1][2]=id;
        const g=new StarBattle.Battle(4,opts,(...args)=>view.event(...args));
        g.started=true;g.time=2;g.charge=100;g.bond();g.shoot(g.team[0]);
        for(let i=0;i<20;i++){g.step(1/120);view.render(g,2+i/120,1/120)}
        frames.add(canvas.toDataURL());
      }
      return [new Set(icons).size,frames.size];
    });
    assert.deepEqual(n,[3,3]);assert.deepEqual(errors,[]);
    console.log('PASS offline Chrome unlock menus, upgrades, 4 sizes, skill input and 3 visual variants');
  }finally{await browser.close()}
}
if(process.argv.includes('--source')||process.argv.includes('--portable')){
  browserCheck().catch(e=>{console.error(e);process.exitCode=1});
}

