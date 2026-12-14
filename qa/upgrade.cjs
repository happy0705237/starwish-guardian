'use strict';
// 使用上一个发行版的原始单文件在隔离上下文导出一份存档，再经新版本的界面导入。
const {openBrowser,portable,url}=require('./browser.cjs');
const assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const path=require('node:path');
(async()=>{
  const br=await openBrowser();
  try{
    const errors=[];
    const old=await br.newPage({offline:true});
    const p=await br.newPage({offline:true});
    for(const page of [old,p]){
      page.setDefaultTimeout(7000);
      page.on('pageerror',e=>errors.push(e.message));
      page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
    }
    if(!process.argv[2])throw Error('请传入 V2.0、V2.1 或 V2.2 单文件路径');
    await old.goto(pathToFileURL(path.resolve(process.argv[2])).href);
    const {d,code}=await old.evaluate(()=>{
      if(!window.StarTransfer){
        const s=new StarSave.Save();
        Object.assign(s.d,{normal:[{stars:3,best:17}],selected:1,petXP:{cat:21,bunny:0,fox:0},bag:{carrot:3,tomato:6,pumpkin:7},gold:923,claimed:[0],gear:[['fan','scarf','meteor'],['wand','feather','bloom']],ranks:{fan:3}});
        s.write();return {d:s.d,code:null};
      }
      if(Object.hasOwn(StarSave.fresh(),'autoAttack')){
        const s=new StarSave.Save();
        Object.assign(s.d,{autoAttack:true,normal:Array(6).fill({stars:3,best:15}),
          eclipse:Array(4).fill({stars:2,best:28}),hard:true,selected:4,
          gear:[['harp','twin','reflect'],['bow','scarf','bloom']],ranks:{harp:2,reflect:1},
          meal:'soup',bag:{carrot:8,tomato:21,pumpkin:4},petXP:{cat:7,bunny:17,fox:28},
          xp:1348,gold:741,pet:'fox',kills:{fox:14,eclipse:2},readMail:['cat3','fox5','wish','e3'],
          nightBest:{normalSolo:{waves:14,ms:239994,seed:5831}},trialBest:{normalDuo:82.253}});
        Object.assign(s.d.badges,{announced:['dawn','wing'],claimed:['dawn'],dodges:3});
        s.write();
        const code=StarTransfer.encode(s.d);StarTransfer.decode(code);
        return {d:s.d,code};
      }
      if(StarSave.fresh().nightBest){
        const s=new StarSave.Save();
        s.d.normal=[{stars:3,best:13.25}];s.d.gear[0][0]='fan';s.d.ranks.fan=3;s.d.meal='pie';
        s.write();return {d:s.d,code:StarTransfer.encode(s.d)};
      }
      const s=new StarSave.Save();
      Object.assign(s.d,{xp:900,gold:1234,sound:false,selected:5,hard:true,
        normal:Array(6).fill({stars:3,best:15}),eclipse:Array(6).fill({stars:2,best:32}),
        gear:[['fan','pendant','meteor'],['bell','scarf','bloom']],petXP:{cat:21,fox:28,bunny:17},
        readMail:['d0','e5','cat3','wish'],outfits:[6,8],trialBest:{eclipseDuo:123.4},
        kills:{eclipse:5},owned:['lamp'],decor:['lamp',null,null],sky:'night',meal:'pie'});
      s.write();return {d:s.d,code:StarTransfer.encode(s.d)};
    });
    const v22=Object.hasOwn(d,'autoAttack'),v21=!!d.nightBest&&!v22;
    if(!d.nightBest)assert.equal(d.badges,undefined);
    if(!v22)assert.equal(d.autoAttack,undefined);
    if(code)assert.ok(code.startsWith('SW2.'));
    const checkLegacy=save=>{
      assert.deepEqual(save.nightBest,d.nightBest||{});
      assert.ok(save.badges);assert.equal(save.autoAttack,v22);
      for(const [k,v] of Object.entries(d)){
        const expected=k==='petXP'?{...v,otter:0}:k==='bag'?{...v,berry:0,melon:0}:v;
        assert.deepEqual(save[k],expected,k);
      }
      if(v21)assert.equal(save.legacyFan,true);
    };
    await p.goto(process.argv.includes('--source')?url:portable);
    // 先经旧版 JSON 本地加载，再清空此隔离页面，重新走 SW2 导入确认流程。
    await p.evaluate(data=>localStorage.setItem(StarSave.key,JSON.stringify(data)),d);
    await p.reload();
    const migrated=await p.evaluate(()=>JSON.parse(localStorage.getItem(StarSave.key)));
    checkLegacy(migrated);
    if(!code){
      assert.ok(migrated.legacyFan);
      assert.deepEqual(await p.evaluate(()=>{const s=new StarSave.Save();return StarTransfer.decode(StarTransfer.encode(s.d))}),migrated);
      assert.deepEqual(errors,[]);
      console.log('PASS V1 local JSON, old fan, ranks and all legacy fields, V3 SW2 roundtrip');return;
    }
    await p.evaluate(()=>localStorage.removeItem(StarSave.key));await p.reload();
    const click=async cmd=>p.locator('[data-cmd="'+cmd+'"]:visible').last().click();
    await click('profile');await click('transfer');
    await p.locator('#import-code').fill(code);await click('preview');await click('restore');await p.reload();
    const save=await p.evaluate(()=>JSON.parse(localStorage.getItem(StarSave.key)));
    checkLegacy(save);assert.deepEqual(save,migrated);
    if(v21){
      assert.equal(save.legacyFan,true);
      assert.ok(await p.evaluate(()=>new StarSave.Save().itemOpen('fan')));
      await click('gear');
      assert.match(await p.locator('.item-panel h3').innerText(),/流霞扇.*[+]3/);
      await click('close');
    }
    assert.deepEqual(await p.evaluate(()=>{const s=new StarSave.Save();return StarTransfer.decode(StarTransfer.encode(s.d))}),save);
    for(const [width,height] of [[320,568],[390,844],[640,360],[768,1024],[1366,800]]){
      await p.setViewportSize({width,height});
      const valid=await p.evaluate(()=>{
        const box=s=>document.querySelector(s).getBoundingClientRect();
        return box('.world-top').bottom<=box('.meal-ready').top&&box('.route-top [data-cmd=hard]').right<=box('#arena').right;
      });
      assert.ok(valid,'map layout '+width);
    }
    assert.deepEqual(errors,[]);
    console.log('PASS',v22?'V2.2':v21?'V2.1 stage 1 fan +3':'V2.0','local JSON and portable export to new UI, all legacy fields identical on reload, five map layouts');
  }finally{await br.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
