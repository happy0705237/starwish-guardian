'use strict';
// 在独立的离线 Chrome 上下文构造不同进度，检查衣橱像素、解锁、来信与存档迁移。
const {openBrowser,url,portable}=require('./browser.cjs');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await openBrowser();
  try{
    const page=await browser.newPage({offline:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
    await page.goto(process.argv.includes('--portable')?portable:url);
    const summary=await page.evaluate(()=>{
      const expect=(value,label)=>{if(!value)throw Error(label)};
      const {Save,key}=StarSave;
      const legacy=StarSave.fresh();
      for(const field of ['outfits','readMail','kills'])delete legacy[field];
      localStorage.setItem(key,JSON.stringify(legacy));
      const save=new Save(),d=save.d;
      const root=document.createElement('section');
      const show=code=>{
        const [menu,...args]=code.split(':');
        root.innerHTML=StarBook.build(save,null,menu,args).body;
        StarMenus.paint(root);StarBook.paint(root,save);
      };
      const run=code=>expect(StarBook.command(code,{show,save,refresh(){},toast(){}}),code);
      const cmd=code=>root.querySelector('button[data-cmd="'+code+'"]');
      const items=()=>Array.from({length:18},(_,i)=>i).filter(i=>StarBook.unlocked(save,i)).join(',');
      expect(items()==='0,1,9','starter collection');
      run('wardrobe:0:6');
      const tiles=Array.from(root.querySelectorAll('[data-suit]'),el=>el.toDataURL());
      expect(tiles.length===18&&new Set(tiles).size===18,'18 unique pairs');
      expect(cmd('wear:0:6').disabled,'locked preview');
      run('wear:0:6');
      expect(d.outfits[0]===null,'cannot equip locked clothes');
      run('wear:0:0');run('wear:1:1');
      expect(String(d.outfits)==='0,1','individual choice');
      run('wear:pair:auto');
      expect(d.outfits.every(id=>id===null),'auto reset');
      expect(!StarBook.hasNews(save),'empty mailbox');
      run('book:journal:wish');
      expect(!d.readMail.length&&!root.innerText.includes('明早也行'),'ending hidden');
      d.normal=Array(3).fill({stars:3,best:22});
      expect(items()==='0,1,3,4,7,9,10','chapter + star gates');
      expect(StarBook.hasNews(save),'chapter notification');
      run('book');
      expect(String(d.readMail)==='d0','opens earliest unread entry');
      run('book:journal:d0');
      expect(d.readMail.length===1,'no duplicate read marks');
      d.normal=Array(12).fill({stars:3,best:22});
      d.eclipse=Array(12).fill({stars:3,best:33});
      d.petXP={cat:28,bunny:28,fox:28,otter:28};
      expect(items().split(',').length===16,'campaign collection');
      d.maxHeat=12;save.claimHeat(8);save.claimHeat(12);
      expect(items().split(',').length===18,'full collection');
      run('wear:pair:6');
      const letters=['d0','d1','d2','d3','d4','d5','wish','cat3','cat5','bunny3','bunny5','fox3','fox5','e1','e3','e5','d6','d7','d8','d9','d10','d11','dawn','otter3','otter5','e7','e9','e11'];
      for(const id of letters){
        run('book:'+(id==='wish'||id.startsWith('d')?'journal':'mail')+':'+id);
        expect(root.querySelector('canvas[data-page="'+id+'"]'),id+' illustration');
        expect(d.readMail.includes(id),id+' read');
      }
      expect(!StarBook.hasNews(save),'all notifications cleared');
      for(const [kind,name] of Object.entries(StarBattle.names)){
        d.kills[kind]=17;
        run('book:monsters:'+kind);
        const text=root.querySelector('article').textContent;
        expect(text.includes(name)&&text.includes('17'),kind+' bestiary');
      }
      save.write();
      const restored=new Save(),imported=StarTransfer.decode(StarTransfer.encode(d));
      for(const s of [restored.d,imported]){
        expect(s.readMail.length===28&&String(s.outfits)==='6,6'&&s.kills.eclipse===17,'round trip');
      }
      return {pairs:tiles.length,letters:d.readMail.length,monsters:Object.keys(d.kills).length};
    });
    // 用实际的菜单入口和按钮事件，重放已经解锁的衣橱及手账。
    await page.reload();
    page.setDefaultTimeout(4000);
    const click=code=>page.locator('[data-cmd="'+code+'"]:visible').last().click();
    const stored=()=>page.evaluate(()=>JSON.parse(localStorage.getItem(StarSave.key)));
    await click('home');await click('wardrobe');
    await click('wardrobe:0');await click('wardrobe:0:0');await click('wear:0:0');
    assert.deepEqual((await stored()).outfits,[0,6]);
    await click('close');await click('book');await click('book:journal:d5');
    await click('book:journal:wish');
    assert.match(await page.locator('.wb-page').innerText(),/明早也行/);
    await click('book:mail');await click('book:mail:fox5');
    assert.match(await page.locator('.wb-page').innerText(),/慢一秒/);
    await click('book:monsters');await click('book:monsters:eclipse');
    assert.match(await page.locator('.wb-page').innerText(),/击败 17/);
    await click('close');
    await page.setViewportSize({width:320,height:568});
    await click('gear');await click('wardrobe:0');
    await click('wardrobe:pair');await click('wear:pair:auto');
    assert.deepEqual((await stored()).outfits,[null,null]);
    const fits=()=>page.locator('#s-dialog').evaluate(d=>d.scrollWidth<=d.clientWidth+1);
    assert.equal(await fits(),true,'wardrobe narrow layout');
    await click('close');await click('book');await click('book:mail');
    assert.equal(await fits(),true,'mailbox narrow layout');
    assert.deepEqual(errors,[]);
    console.log('PASS wardrobe, diary, letters, bestiary, legacy, transfer and menu navigation',summary);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
