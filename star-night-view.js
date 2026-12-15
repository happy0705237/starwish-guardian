'use strict';
(() => {
  const {btn,row,icon,people}=StarMenus;
  const {relics,weather}=StarNight;
  const {mode,keyFor}=StarTrial;
  const hint=s=>'<p class="hint">'+s+'</p>';
  const light=s=>'<p class="light">'+s+'</p>';
  const banner='<canvas class="night-banner" width="360" height="100" aria-label="媛媛和 dandan 坐船驶过星海"></canvas>';
  function collection(run){
    return '<div class="night-gifts">'+(Object.entries(run.talents).map(([id,n])=>
      '<span title="'+relics[id].text+'">'+icon(relics[id].icon)+relics[id].name+(n>1?' ×'+n:'')+'</span>').join('')||'暂未获得祝福')+'</div>';
  }
  function entrance(save){
    const d=save.d,record=d.nightBest[keyFor(d)],locked=save.done<6;
    return {title:'无尽星夜',ico:'spark',body:banner+
      row(mode(d),record?'最佳 '+record.waves+' 波 · '+(record.ms/1000).toFixed(1)+' 秒':'尚未出发')+
      hint('一起乘船追赶落下的星星。每两波选一份祝福，每六波迎战一位首领。生命与同心会带到下一段，战败时航程结束。')+
      light('不消耗便当。每段完成即发金币与星尘，刷新只保留纪录和已结算奖励。')+
      row('夜航星尘 '+icon('dust')+d.dust,btn('workshop','星图工坊','',locked))+
      row(record?btn('sail:best','再走 #'+record.seed):btn('close','返回'),btn('sail',locked?'普通第 6 关后开启':'随机启航','primary',locked))};
  }
  function summary(g){
    const r=g.endless;
    return row('星图 #'+r.seed,'通过 '+r.cleared+' 波',icon('coin')+'+'+r.coins,icon('dust')+'+'+g.dustEarned,g.coresEarned?icon('core')+'+'+g.coresEarned:'',(g.newRecord?'★ 新纪录':''));
  }
  function pause(g,sound){
    const r=g.endless;
    return {title:'中途靠岸',ico:'pause',body:row('星图 #'+r.seed,'第 '+g.round+' 波',(r.total+g.time).toFixed(1)+' 秒')+
      hint(g.level.tip+(g.round>=12?' 第 12 波起还会落下星火，注意地面红圈。':''))+
      light('三选一的祝福会保留到本轮结束。重来将从同一星图第 1 波开始。')+collection(r)+
      row(btn('reset','从头再来'),btn('map','结束航程'),btn('close','继续','primary'))+row(btn('help','玩法'),btn('sound',sound?'关闭声音':'开启声音'))};
  }
  function result(g){
    const r=g.endless;
    if(r.finished)return {title:'星海归航',ico:'route',body:banner+summary(g)+
      light('本轮 '+r.total.toFixed(1)+' 秒 · 拥抱 '+r.hugs+' 次 · 最后一段战报')+
      StarExtras.report(g)+collection(r)+row(btn('map','地图'),btn('sail','新星图'),btn('reset','原图重来','primary'))};
    const next=StarNight.sector(r.seed,r.segment+1,g.hard);
    const preview=next.chief?'首领将至 · '+next.base.title:next.base.title+' · '+weather[next.climate][0];
    const choices=r.choices.map(id=>{
      const item=relics[id],count=r.talents[id]||0;
      return btn('relic:'+id,icon(item.icon)+'<strong>'+item.name+'</strong><em>'+(count?'升到 '+(count+1)+' 层':!item.cap||id==='mint'?'立即生效':'本轮生效')+'</em><small>'+item.text+'</small>','tile');
    });
    return {title:'星海补给',ico:'spark',wide:true,body:summary(g)+
      StarExtras.report(g)+'<h3>下一段 · '+preview+'</h3>'+
      light(g.team.map(h=>people[h.id]+' '+h.hp+'/'+h.max).join('　')+'　同心 '+Math.floor(g.charge/g.chargeNeed*100)+'%　选择一项继续')+
      '<div class="cards night-choice">'+choices.join('')+'</div>'+collection(r)+row(r.refreshes<r.upgrades?.reroll&&!g.isMirror?btn('reroll','刷新祝福 · 余 '+(r.upgrades.reroll-r.refreshes)):'',btn('map','结束航程'))};
  }
  function paint(c,d,t){
    const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),w,h)};
    const col=c.createLinearGradient(0,0,0,100);
    ['#110f38','#32275e','#9963a9','#312667','#131839'].forEach((k,i)=>col.addColorStop(i/4,k));
    rect(0,0,360,100,col);
    for(let i=0;i<72;i++){
      const x=(i*113+380-t*1.8%380)%380,y=2+(i*53)%47,k=Math.sin(i*4+t*2);
      rect(x,y,1,1,k<0?'#8178bb':'#e5f6ff');
      if(k>.86&&i%3===0){rect(x-2,y,5,1,'#9ffff4');rect(x,y-2,1,5,'#fffcd6')}
    }
    for(let y=-19;y<=19;y++){
      const w=Math.round(Math.sqrt(361-y*y));
      rect(279-w,29+y,w*2+1,1,y>10?'#ffd37a':'#ffe79d');
      if(Math.abs(y+5)<18){
        const v=Math.round(Math.sqrt(324-(y+5)**2));
        const cut=Math.min(w+1,v-8);if(w+cut>0)rect(279-w,29+y,w+cut,1,'#463472');
      }
    }
    for(let i=0;i<30;i++){
      const x=6+i*12,y=38+6*Math.sin(i*.8)+5*Math.sin(i*2.44);
      rect(x-8,y,24,18,'#403576');rect(x-6,y-2,18,4,'#635199');
    }
    rect(0,56,360,45,'#1b234c');
    for(let i=0;i<120;i++){
      const x=(i*59+360-t*9%360)%360,y=56+i*7%43;
      rect(x,y,2+i%13,1,x>244&&x<302?'#d9a591':i%4?'#423a7a':'#5f6da8');
    }
    for(let i=0;i<7;i++){
      const x=10+i*51,y=55+Math.sin(t+i)*1.3;
      rect(x-3,y-13,6,12,'#282557');rect(x-7,y-14,14,3,'#242347');
      rect(x-2,y-10,4,5,'#ffb466');rect(x-1,y-10,2,4,'#fffab4');
      rect(x-3,y+4,6,1,'#ffbd77');rect(x-2,y+7,3,1,'#cc7376');
    }
    const x=164+Math.sin(t*.65)*6,y=78+Math.sin(t*2)*1.4;
    for(let j=0;j<12;j++){
      const w=54-2*j;rect(x-w,y+j,w*2,1,['#ffce86','#9d5474','#4b284f','#81465d'][Math.min(3,j%6)]);
    }
    for(let j=0;j<2;j++)LoveSprites.draw(c,{id:j,x:x+(j?17:-17),y,dir:j?-1:1,level:d.outfits[j]??10,t});
    StarHome.drawPet(c,d.pet,x+39,y-8,t,22);
    StarIcons.draw(c,'spark',x,y-57+Math.sin(t*2),15);
    for(let j=0;j<6;j++)rect(x-40+j*15,y+14+Math.sin(t*2+j),9,1,'#df978d');
  }
  function overlay(c,g,t){
    if(g.result)return;
    c.save();
    if(g.lantern&&g.enemies.length){
      const {x,y}=g.lantern,fy=y+Math.sin(t*4)*3;
      c.strokeStyle='#98f5fd';c.lineWidth=1;c.beginPath();c.arc(x,fy,19,0,Math.PI*2);c.stroke();
      StarIcons.draw(c,'freeze',x,fy,29);
      for(let j=0;j<4;j++)StarIcons.draw(c,'spark',x+Math.cos(t+j*1.57)*20,fy+Math.sin(t+j*1.57)*20,7);
    }
    if(g.shower){
      const a=g.shower,q=1-a.left/1.1,x=Math.round(a.x);
      c.fillStyle='#ff376d55';c.fillRect(x-36,263,72,37);c.fillStyle='#ff3c5c';c.fillRect(x-36,296,72,4);
      c.fillStyle='#ffffb0';c.fillRect(x-36,296,Math.round(q*72),2);
      for(let j=-3;j<=3;j++){
        c.fillStyle='#ff94c3';
        c.fillRect(x-32,275+j,Math.abs(j)+1,1);c.fillRect(x+31-Math.abs(j),275+j,Math.abs(j)+1,1);
      }
      StarIcons.draw(c,'meteor',x,70+q*210,29);
    }
    c.restore();
  }
  window.NightView={entrance,pause,result,paint,overlay};
})();
