'use strict';
(() => {
  const {icon,btn,row,people}=StarMenus,{meals}=StarSave;
  const {bosses,gifts,keyFor,mode}=StarTrial;
  const info=s=>'<p class="hint">'+s+'</p>';
  const summary=d=>'普通 '+d.normal.filter(Boolean).length+'/12　星蚀 '+d.eclipse.filter(Boolean).length+'/12　'+icon('coin')+d.gold;
  function kitchen(save){
    const d=save.d;
    const bag=row(...Object.entries(d.bag).map(([id,n])=>icon(id)+StarSave.crops[id].name+' ×'+n));
    const list=Object.entries(meals).map(([id,m])=>{
      const ingredients=Object.entries(m.cost).map(([k,n])=>'<span class="'+(d.bag[k]<n?'short':'')+'">'+icon(k)+'×'+n+'</span>').join(' ');
      const ready=d.meal===id;
      return '<article class="dish'+(ready?' packed':'')+'"><strong>'+m.name+'</strong><div>'+ingredients+'</div><p>'+m.text+'</p>'+
        (ready?btn('unpack','已装好 · 退回食材','on'):btn('cook:'+id,d.meal?'已带便当':save.canCook(id)?'做好带走':'食材不够',save.canCook(id)?'primary':'',!save.canCook(id)))+'</article>';
    });
    return {title:'小院厨房',ico:'pumpkin',wide:true,body:bag+'<div class="dishes">'+list.join('')+'</div>'+
      info('两人共享一份便当。下次主线开战时消耗，仅该场有效。重来需重新制作，试炼不消耗。')+
      row(btn('close','回小院'),btn('map','去冒险',d.meal?'primary':''))};
  }
  function report(g){
    const r=g.report;
    const player=(name,i)=>'<span class="player-'+i+'">'+name+'</span><b>'+r.damage[i]+'</b><b>'+r.rescues[i]+'</b><b>'+r.dodges[i]+'</b>';
    return '<div class="battle-log"><div><strong>双人战报</strong><span>伤害</span><span>救援</span><span>极限闪避</span>'+
      people.map(player).join('')+'</div><p>'+icon('bond')+'拥抱 '+r.hugs+' 次 · 合击 '+r.bond+'　宠物 '+r.pet+
      (!g.hits?'　★ 无伤':!g.downs?'　★ 无人倒下':'')+'</p>'+(g.milestone?'<p>★ '+g.milestone+'</p>':'')+'</div>';
  }
  const secs=v=>v.toFixed(2)+' 秒';
  function trial(save,set='classic'){
    const bosses=StarTrial.sets[set];
    const d=save.d,best=d.trialBest[keyFor(d)+(set==='classic'?'':set)],locked=save.done<(set==='classic'?6:12);
    return {title:'星夜试炼',ico:'crown',body:
      row(...['classic','dawn','both'].map((id,i)=>btn('trial:'+id,['星愿三首领','晨光三首领','双卷六首领'][i],id===set?'on':'')))+
      '<div class="boss-line">'+bosses.map(i=>'<div><canvas width="122" height="100" data-chief="'+i+'"></canvas>'+StarBattle.stages[i].title+'</div>').join('')+'</div>'+
      row(mode(d),best?'最快 '+secs(best):'暂无纪录',StarTrial.tiers[d.trialTiers[keyFor(d)+(set==='classic'?'':set)]||0])+
      row('试炼徽印 '+icon('seal')+d.seals,btn('glory','荣耀兑换','',save.done<6))+
      info('跳过殿前幕，依次击败首领。每场保留剩余生命，选一项祝福再出发。仅累计战斗用时，重来从第一场开始。')+
      '<p class="light">试炼不消耗便当，不影响主线成绩。单人和双人分别计时。</p>'+
      row(btn('close','返回'),btn(set==='classic'?'challenge':'challenge:'+set,locked?'普通第 '+(set==='classic'?6:12)+' 关后开启':'开始连战','primary',locked))};
  }
  function trialResult(g){
    const t=g.trial,bosses=t.bosses,lost=g.result==='loss';
    const head=row(mode(t.options),'累计 '+secs(t.total),t.record?'新纪录！':t.best?'最快 '+secs(t.best):'');
    const again=row(btn('map','返回地图'),btn('reset','重新连战','primary'));
    if(lost)return {title:'试炼止步 · '+g.level.title,ico:'cross',body:head+info(g.level.tip)+report(g)+again};
    if(t.complete)return {title:'星夜试炼 · 完成',ico:'crown',body:head+
      row('段位 · '+StarTrial.tiers[g.trialTier],icon('seal')+'徽印 +'+g.sealsEarned,g.wardUnlocked?'获得晨曦庇佑':'')+
      info(t.times.map((n,i)=>StarBattle.stages[bosses[i]].title+' '+secs(n)).join('　')+'\n全程受击 '+t.hits+' 次　倒下 '+t.downs+' 次')+
      '<h3>最后一战 · '+g.level.title+'</h3>'+report(g)+again};
    const choices=Object.entries(gifts).map(([id,v])=>btn('bless:'+id,icon(v.icon)+'<strong>'+v.name+'</strong><small>'+v.text+'</small>','tile')).join('');
    return {title:g.level.title+' · 过关',ico:'crown',wide:true,body:head+report(g)+
      '<h3>选择祝福，迎战'+StarBattle.stages[bosses[t.times.length]].title+'</h3>'+
      '<p class="light">剩余生命　'+g.team.map(h=>people[h.id]+' '+h.hp+'/'+h.max).join('　')+'　加成持续到本轮结束，可叠加。</p>'+
      '<div class="cards bless">'+choices+'</div>'+row(btn('map','结束本轮'))};
  }
  function transfer(save,pending){
    if(pending)return {title:'确认导入',ico:'note',body:
      '<h3>当前进度</h3>'+row(summary(save.d))+'<h3>准备导入</h3>'+row(summary(pending))+
      info('确认后，当前浏览器的关卡、装备、家园和设置将被覆盖。建议先复制原存档码留作备份。')+
      row(btn('transfer','取消'),btn('restore','确认覆盖','primary'))};
    return {title:'存档搬家',ico:'letter',body:
      '<label class="code-label" for="export-code">我的存档码</label><textarea spellcheck="false" id="export-code" readonly></textarea>'+
      row(btn('copy','复制存档码','primary'))+
      '<label class="code-label" for="import-code">从其他设备导入</label><textarea id="import-code" maxlength="16384" spellcheck="false" placeholder="在这里粘贴 SW2. 开头的存档码"></textarea>'+
      '<p class="light">只在本机处理。先校验并预览进度，确认后才会覆盖。</p>'+
      row(btn('profile','返回队伍'),btn('preview','检查存档码'))};
  }
  function paint(el,save){
    for(const c of el.querySelectorAll('canvas[data-chief]')){
      StarCreatures.draw(c.getContext('2d'),{x:61,y:49,t:1,dir:-1,kind:StarBattle.stages[c.dataset.chief].boss});
    }
    const out=el.querySelector('#export-code');
    if(out)out.value=StarTransfer.encode(save.d);
  }
  // 首次通关纪念画。按游戏画面的像素网格绘制日出、海面和飘起的愿灯。
  function sunrise(canvas,g,t){
    const c=canvas.getContext('2d'),night=g.hard;
    if(g.index===11)return StarMap2.ending(c,t,g);
    const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))};
    const sky=night?['#201840','#3d3377','#6754a3','#b782c2','#ffbbbc']:['#76498a','#bb658c','#f98a75','#ffad70','#ffdc8e'];
    const wash=c.createLinearGradient(0,0,0,56);
    sky.forEach((color,j)=>wash.addColorStop(j/4,color));rect(0,0,360,56,wash);
    const spark=(x,y,k,col)=>{rect(x-k,y,2*k+1,1,col);rect(x,y-k,1,2*k+1,col)};
    for(let i=0;i<34;i++)if(Math.sin(t*2+i*13)>.08)spark(i*53%360,2+(i*7)%30,i%3?0:1,'#fffbc8');
    const sun=53-24*Math.min(1,t/3);
    const light=c.createRadialGradient(251,sun,9,251,sun,68);
    light.addColorStop(0,'#fff592cc');light.addColorStop(1,'#ffb53700');rect(180,0,145,56,light);
    for(let y=-17;y<=17;y++){const w=Math.round(Math.sqrt(289-y*y));rect(251-w,sun+y,w*2+1,1,'#fff6b2')}
    for(let i=0;i<14;i++){
      const x=(i*53+t*1.7)%402-28,y=11+i*29%37,w=9+i*7%32;
      rect(x,y,w,2,'#ffe1b280');rect(x+w*.3,y-2,w*.48,2,'#ffe8c780');
      rect(x-6,y+2,w+12,1,'#ffdb9ec2');
    }
    for(let i=0;i<2;i++)for(let x=0;x<360;x+=2){
      const h=Math.max(0,Math.round((Math.sin(x*.062+i*3)*4+Math.cos(x*.15)*2+Math.sin(x*.028)*7+15-i*7)*Math.min(1,Math.abs(x-253)/65)));
      rect(x,56-h,2,h,i?'#723863':'#a6537280');
    }
    rect(0,56,360,40,night?'#494080':'#c26a88');
    for(let i=0;i<92;i++)rect((i*47+t*5)%380-16,57+i*13%36,4+i%15,1,night?'#7768ae':'#ff9286');
    for(let i=0;i<13;i++)rect(244+Math.sin(t*2+i*9)*7-i,56+i*3,14+i,1,'#ffe591');
    for(let i=0;i<16;i++){
      const x=11+i*23+Math.sin(t+i)*5,y=79-(t*(4+i%4)+i*37)%87;
      if(x>123&&x<191)continue;
      rect(x-5,y-2,12,11,'#ffcf6c26');rect(x-3,y+1,8,5,'#f77744');
      rect(x-2,y,6,7,'#d55052');rect(x-1,y+1,4,5,'#ffd070');rect(x,y+2,2,4,'#ffffc3');
      rect(x-1,y+7,4,1,'#592448');
    }
    for(let x=0;x<360;x+=3){
      const y=78+Math.min(12,Math.abs(151-x)*.08);
      rect(x,y,3,19,'#382341');rect(x,y,3,1,'#ff9b72');
      if(x<119||x>183){
        const h=2+Math.round(3+3*Math.sin(47*x));rect(x,y-h,1,h,'#502451');
        if(x%9===0)spark(x,y-h,1,x%2?'#ffa1b9':'#ffda85');
      }
    }
    for(let id=0;id<2;id++)LoveSprites.draw(c,{id,x:140+id*24,y:80,dir:id?-1:1,pose:'hug',level:g.outfits[id]??g.level.outfit,t});
    StarIcons.draw(c,'bond',152,20+Math.sin(t*2)*2,17);
  }
  window.StarExtras={kitchen,report,trial,trialResult,transfer,paint,sunrise};
})();
