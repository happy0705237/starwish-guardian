'use strict';
const assert=require('node:assert/strict');
const {create,attach}=require('./expansion.cjs');
const {openBrowser,portable,url}=require('./browser.cjs');
const target=process.argv.includes('--portable')?portable:url;
(async()=>{
  const br=await openBrowser(),errors=[];
  try{
    for(const touch of [true,false]){
      const p=await create(br,target,errors,touch),{click,data}=attach(p);
      await click('sound');await click('gear');
      for(const id of ['blade','harp','bow','bell','fan','wand']){
        await click('gear:0:'+id);assert.equal(await p.locator('.item-panel .move').count(),3);
      }
      await click('autoAttack');assert.equal((await data()).autoAttack,true);
      await click('close');await click('help');await click('autoAttack');await click('close');
      await click('go');await click('pause');await click('autoAttack');await click('autoAttack');await click('close');
      assert.equal((await data()).autoAttack,false);
      await p.evaluate(()=>{
        const step=StarBattle.Battle.prototype.step;
        StarBattle.Battle.prototype.step=function(...args){window.current=this;return step.apply(this,args)};
      });
      for(const [width,height] of touch?[[320,568],[390,844],[640,360],[768,1024],[844,390]]:[[1366,800]]){
        await p.setViewportSize({width,height});
        for(const mode of ['solo','duo']){
          await click(mode);await click('reset');await p.evaluate(()=>tick());
          const bad=await p.evaluate(touch=>{
            const visible=s=>[...document.querySelectorAll(s)].filter(el=>el.offsetWidth).map(el=>[el.dataset.push||el.className||el.id,el.getBoundingClientRect()]);
            const pads=visible('#s-pads button'),hud=visible('.s-stage,#enemy-info,.s-tools,#s-team>*');
            const all=[...pads,...hud,...visible('.s-modes,.s-keys')],fail=[];
            const overlap=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>.6&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>.6;
            if(touch&&pads.length!==(document.querySelector('.solo')?5:10))fail.push('pad count '+pads.length);
            for(const [i,[name,a]] of all.entries()){
              if(a.left<-.5||a.right>innerWidth+.5||a.top<-.5||a.bottom>innerHeight+.5)fail.push(name+' bounds');
              for(const [other,b] of all.slice(i+1))if(overlap(a,b))fail.push([name,other]);
            }
            for(const [name,box] of pads)if(overlap(box,document.querySelector('#arena').getBoundingClientRect()))fail.push(name+' battlefield');
            return fail;
          },touch);
          assert.deepEqual(bad,[],width+' '+mode+' '+JSON.stringify(bad));
          const id=mode==='solo'?0:1;
          if(touch){
            const session=await p.context().newCDPSession(p);
            const fire=(type,touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints});
            const point=async i=>{
              const box=await p.locator('#s-pads>div:last-child button').nth(i).boundingBox();
              return [{x:box.x+box.width/2,y:box.y+box.height/2,id:1}];
            };
            await fire('touchStart',await point(4));
            await p.evaluate(()=>{for(let j=0;j<6;j++)tick(10)});
            await fire('touchEnd',[]);await p.evaluate(()=>tick());
            assert.equal(await p.evaluate(id=>current.team[id].last,id),'charge');
            await fire('touchStart',await point(3));await p.evaluate(()=>tick());await fire('touchEnd',[]);
            assert.ok(await p.evaluate(id=>current.team[id].dash>0,id));await session.detach();
          }else{
            const attack=id?'Numpad1':'j',dash=id?'Numpad0':'l';
            await p.keyboard.down(attack);await p.evaluate(()=>{for(let i=0;i<6;i++)tick(10)});
            await p.keyboard.up(attack);await p.evaluate(()=>tick());
            assert.equal(await p.evaluate(id=>current.team[id].last,id),'charge');
            await p.keyboard.press(dash);await p.keyboard.press(id?'ArrowDown':'k');await p.evaluate(()=>tick());
            assert.ok(await p.evaluate(id=>current.team[id].dash&&current.team[id].cd,id));
          }
        }
        console.log('PASS',width,height,'solo/duo charge, release, dash, HUD and controls');
      }
      if(!touch){
        await p.evaluate(()=>{
          const canvas=document.querySelector('#combat'),view=new StarView(canvas);
          const ids=['wand','blade','fan','bell','bow','harp'];
          for(const id of ids){
            const g=new StarBattle.Battle(0,{solo:false,gear:[[id,'scarf','meteor'],['wand','feather','bloom']]},(...args)=>view.event(...args));
            view.reset();g.started=true;g.team[0].x=175;g.team[1].x=459;
            g.team[0].wind=.56;view.render(g,2,1/120);g.team[0].wind=0;
            for(const mode of ['tap','charge','dash']){
              g.shoot(g.team[0],mode);
              for(let j=0;j<30;j++){g.step(1/120);view.render(g,2+j/120,1/120)}
            }
          }
        });
      }
      await p.close();
    }
    assert.deepEqual(errors,[]);console.log('PASS gear, auto assist, six weapon effects, no HTTP or script errors');
  }finally{await br.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
