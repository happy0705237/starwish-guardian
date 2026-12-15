'use strict';
// 常驻委托继续使用 Save.quests / Save.claim。新增奖励只在点击领取时发放。
(() => {
  const fresh=()=>({
    day:0,progress:[0,0,0],paid:0,claimed:[],announced:[],recipes:[],
    hugs:0,dodges:0,rescues:0,clean:0,wands:0,together:0,depth:0
  });
  const state=save=>Array.isArray(save.d.badges?.announced)?save.d.badges:(save.d.badges=fresh());
  const total=records=>records.reduce((n,r)=>n+(r?.stars||0),0);
  const sum=values=>values.reduce((a,b)=>a+b,0);
  const recipes=['soup','pie','pudding','bento'];
  // 旧存档能证明的成就直接从已有记录读取。无历史战报的挑战从本版开始累计。
  const medals=[
    ['dawn','第一缕光','任一普通关卡得到 3 星',3,25,d=>Math.max(0,...d.normal.map(r=>r?.stars||0))],
    ['sun','拾星归来','收齐普通主线的 18 颗星',18,80,d=>total(d.normal)],
    ['book','读到最后','读完日记、完整心愿信和全部来信',16,90,d=>d.readMail.length],
    ['sword','百战同行','累计击败 100 只魔物',100,70,d=>sum(Object.values(d.kills))],
    ['anvil','匠心独运','将一件装备或技能强化到 +3',3,65,d=>Math.max(0,...Object.values(d.ranks))],
    ['pair','并肩作战','双人模式中两人各自造成伤害并获胜',1,45,(d,b)=>b.together],
    ['leaf','满园春色','累计收获 12 份作物',12,40,d=>d.harvests],
    ['pot','四季滋味','亲手做过全部 4 种便当',4,60,(d,b)=>b.recipes.length],
    ['home','小院藏家','拥有全部 6 件装饰，不必同时摆放',6,70,d=>d.owned.length],
    ['paw','三颗皇冠','将三只宠物都养到 Lv.5',3,100,d=>Object.values(d.petXP).filter(x=>x>=28).length],
    ['aid','拉你一把','在获胜的战斗中累计救援 3 次',3,65,(d,b)=>b.rescues],
    ['heart','抱紧一点','单场获胜并拥抱 4 次',4,60,(d,b)=>b.hugs],
    ['wing','凌波微步','单场获胜并完成 3 次极限闪避',3,70,(d,b)=>b.dodges],
    ['shield','一尘不染','击败任意首领，全队本场未受击',1,100,(d,b)=>b.clean],
    ['wand','不忘初心','都带星芒杖，通过任一星蚀主线关卡',1,80,(d,b)=>b.wands],
    ['moon','满天星辰','收齐星蚀主线的 18 颗星',18,130,d=>total(d.eclipse)],
    ['crown','三战三捷','完成任意一轮星夜试炼',1,100,d=>+!!Object.keys(d.trialBest).length],
    ['comet','星夜远航','在无尽模式中完成第 10 波',10,120,(d,b)=>b.depth],
    ['coral','潮音入梦','击败潮音鲸灵',1,65,d=>d.kills.whale||0],
    ['petals','花雨同行','击败晨露鹿王',1,75,d=>d.kills.stag||0],
    ['chord','晨钟初响','普通通关两卷',12,100,d=>d.normal.filter(Boolean).length],
    ['friend','水上伙伴','浪花达到 Lv.5',28,80,d=>d.petXP.otter||0],
    ['voyage','星海拾遗','收齐第二卷普通星星',18,120,d=>total(d.normal.slice(6))],
    ['summit','六星连珠','完成双卷大试炼',1,180,d=>+Object.keys(d.trialBest).some(k=>k.endsWith('both'))]
  ];
  const ids=medals.map(m=>m[0]);
  function collection(save){
    const b=state(save);
    return medals.map(([id,title,label,target,gold,read],i)=>{
      const value=Math.min(target,read(save.d,b)),claimed=b.claimed.includes(id);
      return {id,title,label,target,gold,value,claimed,done:value===target,ready:value===target&&!claimed,series:Math.floor(i/6)};
    });
  }

  // 按本地日历日期计算序号，不受夏令时天长变化影响。查看时跨日不写盘。
  function day(){
    const now=new Date(Date.now());
    return Math.max(1,Math.floor(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/86400000));
  }
  const pools=[
    [
      ['harvest','leaf','清晨的菜篮','收获 2 份作物',2,22,'小院的第一篮菜，给今天的旅行添点甜。'],
      ['water','leaf','花架下的水壶','给菜地浇水 2 次',2,20,'沿着田埂走一圈，别漏了刚冒头的小芽。'],
      ['cook','pot','两人份的午饭','在厨房制作 1 份便当',1,24,'把好吃的装在一起，带去下一个驿站。']
    ],[
      ['win','dawn','再走一段','赢得 2 场战斗',2,30,'熟悉的路也值得重走一次。'],
      ['kills','sword','村口的委托','在胜场中击败 8 只魔物',8,32,'护送晚归的旅人，沿路收集散落的星光。'],
      ['bat','wing','寻回信纸','在胜场中击败 4 只纸翼蝠',4,26,'落霞驿桥的邮差又在追着信封跑了。'],
      ['main','book','昨日的足迹','通过 1 次普通或星蚀主线关卡',1,25,'在旅行日记里，再写下一个地名。']
    ],[
      ['safe','shield','一起回家','赢得 1 场战斗，全队无人倒下',1,34,'身边留一小块位置，等搭档跟上来。'],
      ['hug','heart','心跳同拍','在胜场中拥抱 1 次',1,35,'看见同心能量满格，就靠近一点。'],
      ['pair','pair','一人一半','两位主角都造成个人伤害并获胜',1,30,'单人同行也能完成，记得让搭档出手。'],
      ['stars','sun','桥头的星光','一场主线战斗获得至少 2 星',2,32,'选一段熟悉的路，把星星带回小院。']
    ]
  ];
  function rotation(n){
    return pools.map((pool,i)=>{
      const [key,id,title,label,target,gold,story]=pool[(n+(i?Math.floor(n/(i===1?4:5)):0))%pool.length];
      return {key,id,title,label,target,gold,story,series:i};
    });
  }
  function daily(save,n=day()){
    const b=state(save),today=b.day===n;
    return rotation(n).map((q,i)=>{
      const value=today?b.progress[i]:0,claimed=today&&!!(b.paid&(1<<i));
      return {...q,value,claimed,ready:value===q.target&&!claimed};
    });
  }
  const bool=v=>Number.isSafeInteger(v)&&v>=0&&v<=1;
  const int=(v,max)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
  const subset=(list,source)=>Array.isArray(list)&&list.length===new Set(list).size&&list.every(id=>source.includes(id));
  function valid(b){
    if(!b||typeof b!=='object'||Array.isArray(b))return false;
    const keys=Object.keys(fresh());
    if(keys.length!==Object.keys(b).length||keys.some(k=>!Object.hasOwn(b,k)))return false;
    if(!int(b.day,3000000)||!int(b.paid,7)||!Array.isArray(b.progress)||b.progress.length!==3)return false;
    if(!b.day&&(b.paid||b.progress.some(v=>v!==0)))return false;
    if(!rotation(b.day).every((q,i)=>int(b.progress[i],q.target)&&(!(b.paid&(1<<i))||b.progress[i]===q.target)))return false;
    return subset(b.recipes,recipes)&&subset(b.announced,ids)&&subset(b.claimed,b.announced)&&
      int(b.hugs,4)&&int(b.dodges,3)&&int(b.rescues,3)&&int(b.depth,10)&&bool(b.clean)&&bool(b.wands)&&bool(b.together);
  }
  function update(save,counts){
    const b=state(save),n=day();
    let notice='';
    // 日期回拨时保留已领取的记录，防止随刷新重复领同一天的奖励。
    if(n>=b.day){
      for(const [i,q] of rotation(n).entries()){
        const amount=counts[q.key]||0;
        if(amount<=0)continue;
        if(b.day!==n){b.day=n;b.progress=[0,0,0];b.paid=0}
        const before=b.progress[i];
        b.progress[i]=Math.min(q.target,before+amount);
        if(before<q.target&&b.progress[i]===q.target)notice='今日委托完成 · '+q.title;
      }
    }
    const earned=collection(save).filter(m=>m.done&&!b.announced.includes(m.id));
    if(earned.length){
      b.announced.push(...earned.map(m=>m.id));
      notice='获得徽章 · '+earned[0].title+(earned.length>1?' 等 '+earned.length+' 枚':'');
    }
    return notice;
  }
  const recorded=new WeakSet();
  function record(save,g){
    if(!g||g.result!=='win'||recorded.has(g))return '';
    recorded.add(g);
    const b=state(save),r=g.report||{},main=!g.trial&&!g.endless;
    const pair=!!(r.damage?.[0]>0&&r.damage?.[1]>0);
    b.hugs=Math.min(4,Math.max(b.hugs,r.hugs||0));
    b.dodges=Math.min(3,Math.max(b.dodges,sum(r.dodges||[])));
    b.rescues=Math.min(3,b.rescues+sum(r.rescues||[]));
    if(g.level?.boss&&g.hits===0)b.clean=1;
    if(g.solo===false&&pair)b.together=1;
    if(main&&g.hard&&g.team?.length===2&&g.team.every(h=>h.kit[0]==='wand'))b.wands=1;
    if(g.endless)b.depth=Math.min(10,Math.max(b.depth,g.round||0));
    return update(save,{win:1,main:+main,kills:sum(Object.values(r.kills||{})),bat:r.kills?.bat||0,
      safe:+(g.downs===0),hug:r.hugs||0,pair:+pair,stars:main&&g.starsWon>=2?2:0});
  }
  function action(save,kind,id){
    const b=state(save);
    if(kind==='cook'&&recipes.includes(id)&&!b.recipes.includes(id))b.recipes.push(id);
    return update(save,{[kind]:1});
  }
  function ready(save){
    return daily(save).some(q=>q.ready)||collection(save).some(m=>m.ready);
  }
  function command(code,{save,show,toast,refresh}){
    const [cmd,k,slot]=code.split(':');
    if(cmd!=='dayPay'&&cmd!=='medalPay')return false;
    const b=state(save),n=day();
    let q,page;
    if(cmd==='dayPay'){
      page='quests:daily';
      if(k!==String(n)||n!==b.day||!['0','1','2'].includes(slot)){
        show(page,true);toast('请查看今天的委托');return true;
      }
      q=daily(save,n)[+slot];
      if(q.ready)b.paid|=1<<Number(slot);
    }else{
      q=collection(save).find(m=>m.id===k);
      if(!q)return true;
      page='quests:badges:'+k;
      if(q.ready){
        if(!b.announced.includes(k))b.announced.push(k);
        b.claimed.push(k);
      }
    }
    if(!q?.ready)return true;
    save.d.gold+=q.gold;save.write();refresh();show(page,true);
    toast(q.title+' · 已领取 '+q.gold+' 金币');
    return true;
  }

  const stamp=(q,tone='')=>'<canvas aria-hidden="true" class="wish-stamp '+tone+'" width="27" height="29" data-stamp="'+q.id+'" data-series="'+q.series+'"></canvas>';
  const money=n=>StarMenus.icon('coin')+n;
  const counter=q=>Math.min(q.value,q.target)+' / '+q.target;
  const label=q=>q.claimed?'已领取':q.ready?'领取':'进行中';
  const pay=(cmd,q)=>StarMenus.btn(cmd,label(q),q.ready?'primary':'',!q.ready);
  function ordinary(list){
    const body=list.map((q,i)=>'<div class="q"><div><strong>'+q.title+'</strong>　'+money(q.gold)+
      '<p>'+q.label+'　'+counter(q)+'</p></div>'+pay('claim:'+i,q)+'</div>');
    return '<div class="q-list">'+body.join('')+'</div>';
  }
  function dailyPage(save,list,n){
    const date=new Date(n*86400000);
    const heading=state(save).day>n?'本机日期早于上次记录，日期恢复后可继续今日委托':
      (date.getUTCMonth()+1)+' 月 '+date.getUTCDate()+' 日　当地零点换新，请记得当天领取';
    return '<p class="wish-day">'+heading+'</p><div class="wish-daily">'+list.map((q,i)=>
      '<article class="'+(q.claimed?'paid':'')+'">'+stamp(q)+'<div><strong>'+q.title+'</strong>'+
      '<small>'+q.story+'</small><p>'+q.label+' <span>'+counter(q)+'</span></p>'+StarMenus.meter(q.value,q.target)+'</div>'+
      '<aside><span>'+money(q.gold)+'</span>'+pay('dayPay:'+n+':'+i,q)+'</aside></article>').join('')+'</div>';
  }
  function medalsPage(list,id){
    const {meter}=StarMenus;
    const selected=list.find(q=>q.id===id)||list.find(q=>q.ready)||list.find(q=>!q.done)||list[0];
    const cards=list.map(q=>{
      const cls=['wish-mark',q===selected?'current':'',q.claimed?'paid':q.ready?'won':'waiting'].join(' ');
      const text=q.title+'，'+(q.claimed?'已领取':q.ready?'可领取':counter(q));
      return '<button type="button" class="'+cls+'" data-cmd="quests:badges:'+q.id+'" aria-label="'+text+
        '" aria-pressed="'+(q===selected)+'">'+stamp(q)+'<span>'+q.title+'</span></button>';
    });
    const detail='<article class="wish-detail">'+stamp(selected)+'<div><strong>'+selected.title+'</strong><p>'+
      selected.label+'</p><div class="wish-track">'+meter(selected.value,selected.target)+'<small>'+counter(selected)+'</small></div></div>'+
      '<aside><span>'+money(selected.gold)+'</span>'+pay('medalPay:'+selected.id,selected)+'</aside></article>';
    const done=list.filter(q=>q.done).length;
    return detail+'<div class="wish-grid">'+cards.join('')+'</div><div class="wish-caption">点选徽章查看条件及奖励　·　已获得 '+done+' / '+list.length+'</div>';
  }
  function build(save,game,menu,params=[]){
    const {btn,row}=StarMenus,n=day(),[tab,id]=params;
    const main=save.quests,now=daily(save,n),badges=collection(save);
    const page=tab==='daily'||tab==='badges'?tab:'base';
    const tabs=[['base','冒险委托',main],['daily','今日委托',now],['badges','成就徽章',badges]].map(([key,title,list])=>
      btn('quests:'+key,title,(page===key?'on ':'')+(list.some(q=>q.ready)?'wish-dot':''))).join('');
    const content=page==='daily'?dailyPage(save,now,n):page==='badges'?medalsPage(badges,id):ordinary(main);
    const body='<div class="wish-tabs" data-quest-day="'+n+'">'+tabs+'</div>'+content+row(btn('close','返回'),money(save.d.gold));
    return {title:page==='daily'?'今日委托':page==='badges'?'成就徽章':'冒险委托',body,ico:page==='badges'?'crown':'note',wide:true};
  }

  // 每枚徽章用 27 × 29 的像素网格绘制。星金、春绿和月紫丝带区分三组主题。
  const emblems={
    dawn:['....w....','....w....','...wyw...','wwwwywwww','.wyyyyyw.','..wyyyw..','..yy.yy..','.yy...yy.','.y.....y.'],
    sun:['....w....','.w.....w.','...yyy...','..ywwwy..','wywwwwwyw','..ywwwy..','...yyy...','.w.....w.','....w....'],
    book:['.........','www...www','wyyw.wyyw','wywywywyw','wyywwwyyw','wywywywyw','wyywwwyyw','www.w.www','...www...'],
    sword:['......www','.....wwwy','....wwwy.','...wwwy..','y.wwwy...','.ywwy....','..yy.....','.y..y....','yy...y...'],
    anvil:['......yy.','..w...y..','wwwwwwwww','.yyyyyyy.','..yyy.y..','...www...','...yyy...','..yyyyy..','.wwwwwww.'],
    pair:['.ww...ww.','wwww.wwww','wyyw.wyyw','.ww...ww.','.........','.www.www.','wwwwwwwww','www.y.www','yyy...yyy'],
    leaf:['.......ww','....ggggw','..ggggwgg','.ggggwgg.','.gwwgggg.','gggwggg..','.gwgg....','yy.......','y........'],
    pot:['..w...w..','...w.w...','....y....','..yyyyy..','.wwwwwww.','r.......r','.rrrrrrr.','.ryyryyr.','..yyyyy..'],
    home:['....r....','...rrr.w.','..rryrrw.','.rryyyrr.','rryyyyyrr','.wwwwwyw.','.wgw..gw.','.wyw..yw.','.yyy..yy.'],
    paw:['..ww.ww..','..ww.ww..','w.......w','ww..w..ww','...www...','..wwwww..','.wwwwwww.','.wwyyyww.','..yy.yy..'],
    aid:['..ww.ww..','.wwwwwww.','wwww.wwww','wwww.wwww','ww.....ww','.www.www.','..ww.ww..','...www...','....w....'],
    heart:['.rr...rr.','rwwr.rrrr','rwwrrrrrr','rwrrrrrrr','rrrrrrrrr','.rrrrrrr.','..rrrrr..','...rrr...','....r....'],
    wing:['.......ww','....wwwww','...wwwwy.','..wwyww..','.wwywwww.','.wywww...','wywwwyy..','ywww.....','wy.......'],
    shield:['....w....','..wwyww..','wwyyyyyww','wyyywyyyw','wyywwwyyw','.wyywyyw.','.wyyyyyw.','..wwyww..','....w....'],
    wand:['....w....','...wyw...','..wyyyw..','...wyw...','....w..w.','...y.....','w.y...w..','.y.......','y........'],
    moon:['...www...','..ww.....','.ww....y.','www...yyy','www....y.','wwww.....','.wwww..ww','..wwwwww.','....yy...'],
    crown:['....w....','w..wyw..w','yy.yyy.yy','yyyyyyyyy','.yyyryyy.','.yyrrryy.','.yyyryyy.','.........','.wwwwwww.'],
    comet:['.......wy','.....wwy.','...wwyy.y','..www.yy.','.wwwww.y.','wwwywww..','.wwwww...','..www....','...w.....']
  };
  Object.assign(emblems,{coral:emblems.moon,petals:emblems.leaf,chord:emblems.crown,friend:emblems.paw,voyage:emblems.comet,summit:emblems.sun});
  const palettes=[
    ['#f56b74','#b22c58','#763252','#4f203e'],
    ['#39d7ad','#127c85','#1d6978','#203960'],
    ['#9b8aff','#59419a','#59439b','#322258'],['#ffe975','#db853a','#bd5743','#632847']
  ];
  function draw(c,id,series){
    const [silk,seam,face,shade]=palettes[series],edge='#201536';
    const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
    for(const x of [5,15]){
      rect(x,17,7,10,edge);rect(x+1,17,5,9,seam);
      rect(x+1,19,3,7,silk);rect(x+1,25,5,1,'#ffcd6b');
      for(let i=0;i<3;i++){
        rect(x+i,27-i,1,1,edge);rect(x+6-i,27-i,1,1,edge);
      }
    }
    for(let y=-11;y<=11;y++){
      const hw=Math.min(11,15-Math.abs(y));
      const strip=(pad,color)=>rect(13-hw+pad,12+y,2*(hw-pad)+1,1,color);
      strip(0,edge);
      if(Math.abs(y)>10)continue;
      strip(1,y>0?'#ab5235':'#fff1ad');
      if(Math.abs(y)>9)continue;
      strip(2,y>1?'#feac3c':'#ffce58');
      if(Math.abs(y)>8)continue;
      strip(3,'#773d54');
      if(Math.abs(y)>7)continue;
      strip(4,y>-1?shade:face);
    }
    const art=emblems[id],ink={w:'#fffce1',y:'#ffce56',r:'#ff728e',g:'#7bffd0'};
    for(const pass of [1,0])for(let y=0;y<9;y++)for(let x=0;x<9;x++){
      const color=ink[art[y][x]];
      if(color)rect(x+9,y+8+pass,1,1,pass?edge:color);
    }
    for(const x of [5,21]){
      rect(x-1,11,3,1,'#fff8c8');rect(x,10,1,3,'#fff8c8');
      rect(x,11,1,1,silk);
    }
    rect(9,3,5,1,'#fffcd5');rect(6,5,2,1,'#ffefb5');rect(10,21,7,1,'#ffdf83');
  }
  function paint(root){
    for(const el of root.querySelectorAll('canvas[data-stamp]')){
      draw(el.getContext('2d'),el.dataset.stamp,+el.dataset.series);
    }
  }
  window.StarBadges={fresh,valid,record,action,ready,build,paint,command,day};
})();
