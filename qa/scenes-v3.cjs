'use strict';
// 实际浏览器的 120 Hz 按键复放。只读渲染回调保存各幕截图，主线进度另由 game-e2e 全流程验证。
const {openBrowser,url,portable}=require('./browser.cjs');
const {create,sequence,attach,equipTeam}=require('./expansion.cjs');
const {loadout}=require('./star-routes.cjs');
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const root=path.join(__dirname,'v3'),source=process.argv.includes('--source');
fs.mkdirSync(root,{recursive:true});
(async()=>{
 const br=await openBrowser(),errors=[];
 try{
  const p=await create(br,source?url:portable,errors,true),{click,data}=attach(p);
  const lighting=await p.evaluate(()=>{
    const c=document.createElement('canvas');c.width=640;c.height=360;
    const g=c.getContext('2d',{willReadFrequently:true});
    function sample(page,n){
      g.clearRect(0,0,640,360);
      if(page)StarMap2.draw(g,1.25,n);else StarMap.draw(g,1.25);
      StarMap2.lights(g,1.25,n,page);
      return new Uint32Array(g.getImageData(0,0,640,360).data.buffer);
    }
    return [2,4,6,8,10,12].map(n=>{
      const a=sample(n>=8,n-1),b=sample(n>=8,n);
      return b.reduce((v,x,i)=>v+Number(x!==a[i]),0);
    });
  });
  assert.ok(lighting.every(n=>n>120));console.log('PASS six regional lighting changes at fixed time',lighting);
  const snap=async name=>{await p.evaluate(()=>tick());await p.screenshot({path:path.join(root,name+'.png')})};
  const setup=async n=>{
    await p.evaluate(n=>{
      const s=new StarSave.Save();
      Object.assign(s.d,{normal:Array.from({length:n},()=>({stars:3,best:32})),selected:n===12?6:0,sound:false,meal:'souffle',
        decor:['chime','arch','lamp'],owned:['chime','arch','lamp'],pet:n===12?'otter':'cat',encounter:n===12?'ship':'bottle'});
      s.write();
    },n);
    await p.reload();await p.evaluate(async()=>{await document.fonts.ready;tick()});
  };
  const layout=async tag=>{
    const issues=await p.evaluate(()=>{
      const bad=[],q=s=>[...document.querySelectorAll(s)].filter(el=>el.offsetWidth>0);
      for(const el of q('.world-top>*,.node b,.node .stars,.world-bottom,.s-stage,#enemy-info,.s-tools,.encounter,.home-bottom,.spot b,#s-team button,#s-pads button')){
        const b=el.getBoundingClientRect();
        if(b.x<-.8||b.right>innerWidth+.8||b.bottom>innerHeight+1||el.scrollWidth>el.clientWidth+2)bad.push([el.innerText,b.x,b.right,b.bottom,el.scrollWidth,el.clientWidth]);
      }
      for(const set of ['.s-stage,#enemy-info,.s-tools','.world-top>*,.meal-ready','.node b,.node .stars,.world-bottom,.encounter','.spot.pet b,.home-bottom']){
        const list=q(set);
        for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
          const a=list[i].getBoundingClientRect(),b=list[j].getBoundingClientRect();
          if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>2&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2)bad.push([list[i].innerText,list[j].innerText,'overlap']);
        }
      }
      return bad;
    });
    if(issues.length){errors.push([tag,issues]);console.log(tag,issues)}
  };
  await click('chart');assert.equal((await data()).selected,0);
  await setup(6);await layout('bottle-320');await click('chart');assert.equal((await data()).selected,6);await click('hard');assert.equal((await data()).hard,false);
  await click('encounter');await click('trade:read');assert.equal((await data()).bottles.length,1);
  await setup(12);await click('hard');assert.equal((await data()).hard,true);await click('hard');
  for(const [w,h] of [[320,568],[390,844],[640,360],[768,1024],[844,390],[1366,800]]){
    await p.setViewportSize({width:w,height:h});await snap('map2-'+w);await layout('map2-'+w);
    await click('chart');await snap('map1-'+w);await layout('map1-'+w);
    await click('home');await snap('home-'+w);await layout('home-'+w);
    await click('map');await click('chart');
    await click('node:11');await click('start');await snap('fight-'+w);await layout('fight-'+w);
    await click('duo');await snap('duo-'+w);await layout('duo-'+w);await click('solo');
    await click('pause');await click('map');
  }
  await click('encounter');await click('trade:coupon');assert.equal((await data()).voucher,true);
  await p.evaluate(()=>{
    const old=StarView.prototype.render;
    window.shots={};
    StarView.prototype.render=function(g,...args){
      old.call(this,g,...args);
      const id=(g.index+1)+'-'+(g.act+1);
      if(!shots[id]&&g.started&&!g.shift&&g.elapsed>(g.level.boss&&g.act===2?2.05:.6)){
        shots[id]=this.ctx.canvas.toDataURL();
      }
    };
  });
  for(let i=0;i<12;i++){
    if(i===0)await click('chart');
    if(i===11)await equipTeam(p,click,loadout(i));
    await click('node:'+i);const options=await p.evaluate(()=>new StarSave.Save().options());
    const g=new StarBattle.Battle(i,options);
    await click('start');await p.evaluate(seq=>play(seq),sequence(g));
    const shots=await p.evaluate(()=>{const saved=shots;window.shots={};return saved});
    assert.equal(Object.keys(shots).length,3,'act frames '+(i+1));
    for(const [name,png] of Object.entries(shots))fs.writeFileSync(path.join(root,name+'.png'),Buffer.from(png.split(',')[1],'base64'));
    assert.match(await p.locator('#s-title').innerText(),/胜利|心愿归来|云海晨钟/,'stage '+(i+1));
    await click('map');
    console.log('PASS stage',i+1,Object.keys(shots));
  }
  assert.deepEqual(errors,[]);console.log('PASS chart gating, both encounters, six layouts, 36 actual Canvas frames, offline with zero errors');
 }finally{await br.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
