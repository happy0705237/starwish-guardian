'use strict';
// node qa/star-routes.cjs [关号 ...]    TRACE=1 显示每波、预警及命中记录。
// 只读取模拟层的可见信息。每一步都通过 Battle.step 提交键盘输入，不改写战场。
// route 返回纯数组，每个元素是 [[媛媛输入, dandan 输入], 是否拥抱]，每秒 120 步。
const assert=require('node:assert/strict');
global.window??=global;
require('../star-battle.js');
const {Battle,items,stages,defaults}=window.StarBattle;
const hz=120;
const trace=process.env.TRACE==='1';

const center=p=>p.x+p.w/2;
const idle=()=>({dir:0,jump:false,skill:false,attack:false,attackHold:false,dash:false});
function loadout(index,hard=false){
  const cleared=hard?stages.length:index;
  const kit=[cleared>=2?'fan':'wand',cleared>=3?'pendant':'feather','meteor'];
  return [kit,kit.slice()];
}
function steer(p,x){
  const dx=x-p.x;
  if(Math.abs(dx)<2||(p.vx*dx>0&&Math.abs(dx)<p.vx*p.vx/4080+1))return 0;
  return Math.sign(dx);
}
function collect(b,p,star=b.pickup){
  // 第三、五关的高星星要先借用侧边浮台，再跳往中层。
  const launch=p.ground?p.y:p.y+(431**2-p.vy**2)/2000;
  if(star.y<160&&launch>260){
    const support=b.platforms[Number(p.x>320)*2];
    const approach=center(support)+Math.sign(320-p.x)*30;
    return {dir:steer(p,approach),jump:p.ground&&Math.abs(p.x-approach)<104};
  }
  const dx=Math.abs(p.x-star.x);
  return {dir:steer(p,star.x),jump:p.ground&&p.y-star.y>48&&dx<(star.y<160&&p.y<250?192:127)};
}
function dodge(b,p,leader){
  if(b.gate)return {dir:steer(p,607),jump:false};
  if(b.pickup)return collect(b,p);
  if(b.has('hall'))return {dir:steer(p,575),jump:p.ground&&b.risks.some(r=>r.age<0&&r.age>-.27)};
  if(b.barrier==='phoenix')return {dir:steer(p,320),jump:false};
  const pad=b.nodes.find(n=>!n.on&&['pad','ring'].includes(n.kind));
  if(pad){
    const dist=pad.x-p.x;
    if(pad.kind==='pad')return {dir:steer(p,pad.x),jump:false};
    const canDash=!p.dashCD&&Math.abs(p.y-221)<29&&Math.abs(dist)<90;
    return {dir:canDash?Math.sign(dist)||1:steer(p,pad.x-35),jump:!canDash&&p.ground&&Math.abs(dist)<98,dash:canDash};
  }
  if(b.seals.length)return collect(b,p,b.seals[p.id]||b.seals[0]);
  if(b.barrier==='eclipse')return {dir:steer(p,320),jump:false};
  if(!b.enemies.length){
    const next=b.platforms[b.level.route?.[b.waveNo]];
    return {dir:next?steer(p,center(next)):0,jump:false};
  }
  // 冰柱/落焰：挑脚下附近未被覆盖的地面。月蚀：奔向金色光柱中心。
  const act=b.enemies.map(e=>e.action).filter(Boolean);
  const moon=act.find(a=>a.type==='moon');
  const avoid=act.filter(a=>a.type==='pillar').flatMap(a=>a.xs);
  let target=b.level.boss?320:b.time%3<1.5?456:260;
  if(leader!==p)target+=24;
  if(moon)target=moon.x;
  else if(avoid.length){
    const candidates=Array.from({length:60},(_,i)=>i*10+25).filter(x=>avoid.every(v=>Math.abs(v-x)>=49));
    const score=x=>Math.abs(x-p.x)+Math.abs(x-target)*.55;
    target=candidates.sort((a,b)=>score(a)-score(b))[0]??target;
  }
  let jump=false;
  for(const e of b.enemies){
    const a=e.action;
    if(a?.type==='dash'&&a.run){
      const dx=(p.x-e.x)*a.dir;
      if(dx>=0&&dx<165&&Math.abs(p.y-21-e.y)<48)jump=true;
    }
  }
  for(const a of b.attacks){
    if(a.type==='wave'&&p.y>265){
      const dx=(p.x-a.x)*Math.sign(a.vx);
      if(dx>0&&dx<112)jump=true;
    }
    if(a.type==='orb'){
      const dx=p.x-a.x,dy=p.y-21-a.y;
      const eta=(dx*a.vx+dy*a.vy)/(a.vx*a.vx+a.vy*a.vy);
      if(eta>0&&eta<.27&&Math.abs(dx-eta*a.vx)<26&&Math.abs(dy-eta*a.vy)<30)jump=true;
    }
  }
  return {dir:steer(p,target),jump:p.ground&&jump&&!b.freeze};
}
const lastFrame=new WeakMap();
function controls(b){
  const keys=[idle(),idle()];
  if(b.shift){lastFrame.delete(b);return [keys,false]}
  const living=b.living;
  const bond=b.charge>=100&&(!b.barrier||b.barrier==='eclipse'||b.barrier==='phoenix'&&!b.seals.length)&&b.near&&b.enemies.length>0&&!b.hug;
  const fallen=b.team.find(h=>!h.hp);
  for(const p of living){
    const key=keys[b.solo?0:p.id];
    if(!b.hug&&!bond){
      if(fallen){
        key.dir=steer(p,fallen.x);
        key.jump=p.ground&&p.y>fallen.y+52;
      }else Object.assign(key,dodge(b,p,living[0]));
    }
    if(!bond&&!b.hug&&!b.barrier&&b.enemies.length){
      const bow=p.kit[0]==='bow';
      key.dash=key.dash||!p.dashCD&&p.ground&&!!key.dir&&!!b.pickup&&Math.abs(b.pickup.x-p.x)>180&&b.pickup.y>160&&!key.jump;
      if(p.used){key.attackHold=false}
      else if(bow&&!key.dash&&!p.follow){
        key.attackHold=p.wind<.58;
        key.attack=!p.wind;
        if(!key.attackHold&&!b.pickup){
          const target=b.nearest(p);
          if(target)key.dir=Math.sign(target.x-p.x);
        }
      }else key.attackHold=key.attack=key.dash||!p.wind&&p.reload<=1/120&&!p.pending&&!(p.kit[0]==='fan'&&b.bullets.some(v=>v.id===p.id&&v.catchable));
    }
    if(!p.cd&&b.enemies.length&&!(b.barrier&&p.kit[2]==='meteor')){
      keys[p.id].skill=p.kit[2]==='bloom'?living.some(h=>h.max-h.hp>=2):
        p.kit[2]==='freeze'?!b.freeze:true;
    }
    if(b.solo)break;
  }
  const prior=lastFrame.get(b);
  if(prior)for(const [i,key] of keys.entries())for(const field of ['jump','dash','skill','attack'])if(prior[0][i][field]){
    key[field]=false;
  }
  const frame=[keys,bond&&!prior?.[1]];lastFrame.set(b,frame);return frame;
}
function simulate(index,options={}){
  const frames=[],events=[];
  const b=new Battle(index,options,(type,obj,n)=>{
    if(!['wave','pickup','warn','hurt','break','phase','bond','revive','down','meteor','bloom','freeze','loss','win'].includes(type))return;
    events.push(type);
    if(trace)console.log(b.time.toFixed(2),type,obj?.action?.type??'',n??'',b.team.map(p=>[Math.round(p.x),Math.round(p.y),p.hp]).join(' | '),b.enemies.map(e=>e.hp));
  });
  while(!b.result&&frames.length<120*hz){
    const [keys,bond]=controls(b);
    b.step(1/hz,keys,bond);
    frames.push([keys,bond]);
  }
  assert.equal(b.result,'win',b.level.title+' '+(b.result||'timeout')+' at '+b.time.toFixed(2)+'s, '+JSON.stringify({act:b.act,barrier:b.barrier,nodes:b.nodes,stars:b.starsWon,pickup:b.pickup,players:b.team.map(h=>[h.x,h.y,h.hp])}));
  assert.equal(events.filter(x=>x==='pickup').length,b.level.route?.length??(options.retry||options.trialMode?0:1));
  assert.equal(b.waveNo,b.level.waves?.length??1);
  if(b.level.boss){
    assert.equal(events.filter(t=>t==='phase').length,1);
    assert.equal(b.barrier,'');
  }
  assert.ok(!b.pickup&&!b.enemies.length);
  return {b,events,frames};
}
function route(index,options={}){return simulate(index,options).frames}
function verifyReplay(b,options,frames){
  // 不依赖决策器重新跑一次，检查按键脉冲以及导出序列的可重放性。
  const replay=new Battle(b.index,options);
  let prior=[[idle(),idle()],false];
  for(const frame of frames){
    const [keys,bond]=frame;
    assert.equal(keys.length,2);
    assert.equal(typeof bond,'boolean');
    assert.ok(!bond||!prior[1]);
    for(const [i,k] of keys.entries()){
      assert.ok([-1,0,1].includes(k.dir));
      for(const action of ['jump','skill','dash','attack']){
        assert.equal(typeof k[action],'boolean');
        assert.ok(!k[action]||!prior[0][i][action],action+' was held');
      }
    }
    if(options.solo)assert.ok(!keys[1].dir&&!keys[1].jump);
    assert.ok(!replay.result);
    replay.step(1/hz,keys,bond);
    prior=frame;
  }
  assert.equal(replay.result,'win');
  assert.equal(replay.starsWon,3);
  assert.equal(replay.time,b.time);
  assert.equal(replay.hits,b.hits);
}
module.exports={route,loadout,controls,simulate};
if(require.main===module){
  const nums=process.argv.slice(2).filter(x=>!x.startsWith("--")).map(n=>Number(n)-1);
  const indices=nums.length?nums:stages.map((_,i)=>i);
  for(const hard of [false,true])for(const solo of [true,false])for(const starter of hard?[false]:[true,false]){
    for(const index of indices){
      const name=[hard?'hard':'normal',solo?'solo':'duo',starter?'starter':'custom',index+1,stages[index].title].join(' ');
      try{
        const gear=starter?defaults:loadout(index,hard);
        const enhanced=hard||index>=items.bond.unlock;
        const options={solo,hard,enhanced,gear};
        for(const kit of gear)kit.forEach((id,slot)=>{
          assert.equal(items[id].slot,slot);assert.ok(items[id].unlock<=(hard?stages.length:index));
        });
        const {b,events,frames}=simulate(index,options);
        verifyReplay(b,options,frames);
        console.log('PASS',name,b.time.toFixed(2)+'s',b.starsWon+'★','hits='+b.hits,'downs='+b.downs,'stars='+events.filter(x=>x==='pickup').length,'bond='+events.filter(x=>x==='bond').length);
      }catch(e){console.error('FAIL',name,e.message);process.exitCode=1}
    }
  }
}

