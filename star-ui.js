'use strict';
(() => {
  const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
  const {paint,icon,pad,btn,people,build,meter,starRow}=StarMenus;
  const {stages,items,Battle}=StarBattle,{Save,pets,crops}=StarSave;
  const save=new Save(),d=save.d,audio=LoveSound;
  const root=$('#battle'),canvas=$('#combat'),ctx=canvas.getContext('2d'),view=new StarView(canvas);
  const hub=$('#hub'),dialog=$('#s-dialog'),mask=$('.s-mask'),call=$('#s-call');
  const oldNodes=[[77,221],[168,153],[261,217],[361,134],[451,226],[559,142]];
  const pressed=new Set(),held=new Map(),pointers=new Map(),pushEls=new Map();
  const position=([x,y])=>'left:'+x/6.4+'%;top:'+y/3.6+'%';
  let scene='',game=null,menu='',params=[],backTo='',time=0,prev=0,lastDraw=0,acc=0,delay=0,toastId,tip='',ttl=0,homeStamp='';
  let homeData=null,pending=null,ending=null,endingTime=0,voyage=null,warmTimer=0;
  let hud=null,hudCache=null;
  const isMobileTouch=()=>!!window.StarAndroid||(window.matchMedia&&matchMedia('(pointer: coarse)').matches);
  function rebuildPushCache(){
    pushEls.clear();
    for(const el of all('[data-push]')){
      const k=el.dataset.push;
      let list=pushEls.get(k);
      if(!list){list=[];pushEls.set(k,list)}
      list.push(el);
    }
  }
  function stopPrewarm(){if(warmTimer){clearTimeout(warmTimer);warmTimer=0}}
  function prewarmBattle(g){
    stopPrewarm();
    if(!g)return;
    const tasks=[];
    const lv=g.level;
    for(let id=0;id<2;id++){
      const outfit=g.outfits[id]??lv.outfit;
      for(let f=0;f<12;f++)tasks.push(()=>LoveSprites.prewarm?.(id,outfit,'run',f));
      tasks.push(()=>LoveSprites.prewarm?.(id,outfit,'jump',0));
      tasks.push(()=>LoveSprites.prewarm?.(id,outfit,'fall',0));
      tasks.push(()=>LoveSprites.prewarm?.(id,outfit,'fall',1));
    }
    const kinds=new Set();
    if(lv.boss)kinds.add(lv.boss);
    if(lv.waves)for(const w of lv.waves)for(const k of w)kinds.add(k);
    for(const e of g.enemies)kinds.add(e.kind);
    for(const kind of kinds){
      const count=['fox','dragon','eclipse','whale','stag','phoenix'].includes(kind)?16:12;
      for(let f=0;f<count;f++)tasks.push(()=>StarCreatures.prewarm?.(kind,f));
    }
    let idx=0;
    const pump=()=>{
      warmTimer=0;
      if(scene!=='fight'||game!==g||idx>=tasks.length)return;
      const t0=performance.now();
      while(idx<tasks.length&&performance.now()-t0<4)tasks[idx++]();
      if(idx<tasks.length)warmTimer=setTimeout(pump,16);
    };
    warmTimer=setTimeout(pump,20);
  }
  const refresh=()=>{if(scene==='home')cottage(true);else{header();if(scene==='map')atlas()}};
  const clear=()=>{if(game&&!game.isMirror)for(const h of game.team){h.wind=0;h.used=false;h.pending=null}
    pressed.clear();held.clear();pointers.clear();StarLan.clearHandsInput();all('.down').forEach(b=>b.classList.remove('down'))};
  function toast(s){
    if(!s)return;
    const el=$('#toast');clearTimeout(toastId);el.textContent=s;el.hidden=false;
    toastId=setTimeout(()=>el.hidden=true,2300);
  }
  function header(){
    const {level,progress,goal}=save.rank;
    $('#s-lv').innerHTML='Lv.'+level+meter(goal?progress:1,goal);
    $('#s-coin').innerHTML=icon('coin')+d.gold+icon('core')+d.cores;
    $('#s-coin').setAttribute('aria-label','星愿币 '+d.gold+'，星蚀晶核 '+d.cores+'，打开委托');
    const sound=$('[data-cmd="sound"]');
    sound.innerHTML=icon(d.sound?'sound':'mute');
    sound.setAttribute('aria-label',d.sound?'关闭声音':'开启声音');
    const nav=[['map','route','冒险'],['gear','bag','装备'],['pets',d.pet,'宠物'],['home','home','家园'],['quests','note','委托']];
    $('#s-nav').innerHTML=nav.map(([action,image,name])=>{
      const red=action==='quests'&&(save.quests.some(q=>q.ready)||StarBadges.ready(save))||action==='home'&&(StarBook.hasNews(save)||d.plots.some((_,i)=>save.plot(i)?.stage===2));
      return btn(action,icon(image)+name,(action===scene?'on ':'')+(red?'news':''));
    }).join('');
    root.classList.toggle('solo',d.solo);
    const right=all('#s-pads>div:last-child button');
    right[3].dataset.push=d.solo?'KeyQ':'ShiftRight';
    right[4].dataset.push=d.solo?'KeyE':'Slash';
    for(const el of right.slice(2))el.setAttribute('aria-label',el.getAttribute('aria-label').replace(/^(媛媛|dandan)/,d.solo?'媛媛':'dandan'));
    for(const el of all('.s-modes button')){
      el.setAttribute('aria-pressed',String((el.dataset.cmd==='solo')===d.solo));
    }
    paint($('header'));paint($('footer'));rebuildPushCache();
  }
  function hide(){
    menu='';params=[];pending=null;ending=null;voyage=null;mask.hidden=true;dialog.replaceChildren();audio.pause(false);clear();acc=0;prev=performance.now();
    if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
  }
  function show(command,refresh=false){
    const [name,...args]=command.split(':');
    const scroll=refresh&&menu===name?dialog.scrollTop:0;
    if(!refresh||menu!==name)backTo=menu==='pause'?'pause':menu==='lan'&&(name==='gear'||name==='wardrobe'||name==='pact')?'lan':'';
    menu=name;params=args;
    if(name!=='confirmImport')pending=null;
    const page=name==='lan'?StarLan.buildDialog(save):name==='encounter'?StarMap2.market(save):name==='wardrobe'||name==='book'?StarBook.build(save,game,name,args):
      name==='night'?NightView.entrance(save):name==='kitchen'?StarExtras.kitchen(save):name==='trial'?StarExtras.trial(save,args[0]):
      name==='transfer'||name==='confirmImport'?StarExtras.transfer(save,pending):build(save,game,name,args);
    if(['gear','pause','help'].includes(name)){
      const handsBtn=(name==='pause'&&d.solo&&!StarLan.isInRoom()&&isMobileTouch())
        ?'<button role="switch" aria-checked="'+StarLan.shouldUseHandsUI()+'" data-cmd="lan:toggleHands">手游大键布局　'+(StarLan.shouldUseHandsUI()?'开':'关')+'</button>':'';
      const toggle='<div class="assist-row" style="gap:.55em;flex-wrap:wrap"><button role="switch" aria-checked="'+d.autoAttack+'" data-cmd="autoAttack">自动普攻辅助　'+(d.autoAttack?'开':'关')+'</button>'+handsBtn+'</div>';
      page.body=name==='gear'?page.body.replace('<div class="gear-main">',toggle+'<div class="gear-main">'):toggle+page.body;
    }
    const {title,body,ico,wide}=page;
    clear();acc=0;mask.hidden=false;if(!StarLan.isActiveBattle())audio.pause(true);
    dialog.className=wide?'wide':'';
    dialog.innerHTML=`${menu==='result'?'':'<button class="x" aria-label="返回" data-cmd="close">×</button>'}<h2 id="s-title">${icon(ico)}${title}</h2>${body}`;
    paint(dialog);StarBook.paint(dialog,save);StarExtras.paint(dialog,save);StarBadges.paint(dialog,save);if(name==='lan')StarLan.paintDialog(dialog);dialog.scrollTop=scroll;
    voyage=dialog.querySelector('.night-banner')?.getContext('2d');
    if(voyage)NightView.paint(voyage,d,0);
    ending=dialog.querySelector('.sunrise');endingTime=0;
    if(ending)StarExtras.sunrise(ending,game,0);
    dialog.focus({preventScroll:true});
  }
  function close(){
    if(menu==='result'){
      if(game.isMirror){go('map');return}
      if(game.endless&&!game.endless.finished){toast('选择一项祝福继续，或点「结束航程」');return}
      if(game.trial&&!game.trial.complete&&game.result==='win'){toast('选择一项祝福继续，或点「结束本轮」');return}
      go('map');return
    }
    if(backTo==='pause'){show('pause');return}
    if(backTo==='lan'){StarLan.onLocalProfileChanged();show('lan');return}
    hide();
  }
  function route(t){
    const page=save.page,nodes=page?StarMap2.nodes:oldNodes;
    if(page)StarMap2.draw(ctx,t,save.done);else StarMap.draw(ctx,t,save.done);
    StarMap2.lights(ctx,t,save.done,page);
    ctx.save();
    for(let i=1;i<6;i++){
      const [x,y]=nodes[i-1],[a,b]=nodes[i];
      const active=save.unlocked(i+page);
      for(let j=1;j<=10;j++){
        const q=j/11,px=Math.round(x+(a-x)*q),py=Math.round(y+(b-y)*q+10*Math.sin(Math.PI*q));
        ctx.fillStyle='#271d4cbd';ctx.fillRect(px-2,py-2,5,5);
        ctx.fillStyle=active?'#fff28f':'#fffbdf';ctx.fillRect(px-1,py-1,3,3);
      }
    }
    const [x,y]=nodes[d.selected-page];
    for(let i=0;i<2;i++)LoveSprites.draw(ctx,{id:i,x:x+(i?12:-12),y:y-17,dir:i?-1:1,level:d.outfits[i]??stages[d.selected].outfit,t});
    ctx.restore();
  }
  function atlas(){
    const offset=save.page,nodes=offset?StarMap2.nodes:oldNodes;
    const level=StarBattle.levelAt(d.selected,d.hard),best=save.records[d.selected];
    hub.innerHTML=`<div class="world-top route-top"><button data-cmd="chart" aria-label="星愿大陆 ⇄ 晨光群岛">${offset?'晨光群岛':'星愿大陆'} ⇄<b>★ ${save.pageStars()}/18　总 ${save.stars}/36</b></button>${btn('full','退出全屏','leave-full')}${btn('pact',icon('pact')+'契约 '+save.heat,'',save.done<6)}${btn('trial',icon(save.done<6?'lock':'crown')+'星夜试炼')}${btn('night',icon(save.done<6?'lock':'spark')+'无尽星夜')}${btn('hard',(d.hard?'星蚀':'普通')+' ⇄'+(!save.hardOpen(offset)?icon('lock'):''))}</div>`+
      (d.meal?'<div class="meal-ready">'+icon('pumpkin')+StarSave.meals[d.meal].name+(d.contracts.includes('scarce')?' · 本场保留':' · 已装好')+'</div>':'')+
      (d.encounter?'<button data-cmd="encounter" class="encounter '+(offset?'bay':'')+'">'+icon(d.encounter==='ship'?'coin':'letter')+(d.encounter==='ship'?'商船':'漂流瓶')+'</button>':'')+
      nodes.map((p,j)=>{
        const i=j+offset;
        const r=save.records[i],l=stages[i],locked=!save.unlocked(i);
        return `<button data-cmd="node:${i}" style="${position(p)}" class="node ${i===d.selected?'focus ':''}${l.boss?'chief ':''}${locked?'locked':''}" aria-label="第 ${i+1} 关 ${l.title}${locked?' 未解锁':''}"><span>${locked?icon('lock'):l.boss?icon('crown'):pad(i)}</span><b>${l.title}</b>${r?starRow(r.stars):''}</button>`;
      }).join('')+
      `<div class="world-bottom"><canvas width="120" height="108"></canvas><div><strong>${pad(d.selected)}　${level.title}</strong><small>${best?'最佳 '+best.best.toFixed(1)+' 秒　':level.boss?'首领战　':'三幕冒险　'}${icon('coin')}+${save.bonus(d.selected).gold}　经验 +${save.bonus(d.selected).xp}</small></div>${btn('go',icon('cross')+'进入关卡','primary')}</div>`;
    const g=hub.querySelector('canvas').getContext('2d');
    if(!level.boss)g.scale(2,2);
    StarCreatures.draw(g,{x:level.boss?60:30,y:level.boss?54:27,kind:level.boss||level.waves[0][0],dir:1,t:1});
    paint(hub);
  }
  function homeState(){
    const friends=Object.keys(pets).filter(id=>save.done>=pets[id].unlock);
    return {plots:d.plots.map((_,i)=>save.plot(i)),pet:d.pet,decor:d.decor,sky:d.sky,meal:d.meal,
      news:StarBook.hasNews(save),outfits:d.outfits,friends,levels:Object.fromEntries(friends.map(id=>[id,save.petLevel(id)]))};
  }
  function cottage(force=false){
    const data=homeState(),hash=JSON.stringify(data);
    if(!force&&hash===homeStamp)return;
    homeStamp=hash;homeData=data;
    hub.innerHTML=StarGarden.markup(save,data);
    paint(hub);header();
  }
  function go(where,trial=null,retry=false){
    const wasFight=scene==='fight';
    $('#toast').hidden=true;
    hide();scene=where;root.dataset.scene=scene;
    const fight=scene==='fight';
    hub.hidden=fight;$('#combat-ui').hidden=!fight;
    delay=ttl=0;call.hidden=true;game=null;
    if(fight)prepare(trial,retry);
    else{
      if(wasFight&&StarLan.isHost())StarLan.onHostNavigateMap();
      audio.setTheme(scene==='map'?save.page?26:12:13);
      if(scene==='map')atlas();else cottage(true);
    }
    header();StarLan.updateHandsMode();
  }
  function setupArenaHud(trial){
    const l=game.level;
    view.reset();audio.setTheme(14+game.index);
    $('.s-stage b').textContent=game.endless?'∞':trial?(trial.times.length+1)+'/'+trial.bosses.length:pad(game.index);
    $('.s-stage span').textContent=l.title;
    $('.s-stage b').classList.toggle('eclipse',!!game.hard);
    $('#s-intro').hidden=!!game.started;
    $('#s-intro p').textContent=game.endless?'无尽星夜 · 第 '+game.round+'–'+(game.round+1)+' 波　星图 #'+(trial||game.endless).seed:trial?'星夜试炼 · '+l.title+'　累计 '+trial.total.toFixed(1)+' 秒':l.intro;
    $('#s-intro small').textContent=l.boss?['横冲时跳上浮台','跳过冰浪，跑出冰柱','月蚀时跑进金色光柱','借喷泉躲浪 · 踩响三枚海螺','四秒内点亮左右花苞','各接星流 · 靠拢拥抱'][(game.index-1)/2]:(d.autoAttack?'辅助普攻开启':'点按攻击 · 长按蓄力 · 冲刺接攻击')+'　完成目标后进右侧星门';
    if(game.endless)$('#s-intro small').textContent=(game.chart.chief?'次波迎战'+l.title:StarNight.weather[game.chart.climate][0])+' · '+l.tip;
    if(game.meal)$('#s-intro small').textContent+=' · 带上'+StarSave.meals[game.meal].name;
    if(StarLan.isGuest())$('#s-intro small').textContent='双机联机 · 你操控 '+people[StarLan.myRole()]+'，等待房主开战';
    $('#enemy-info').replaceChildren();
    const ally=h=>`<div class="ally a${h.id}"><canvas width="36" height="32"></canvas><div><b>${people[h.id]}</b><span></span>${meter(1,1)}</div></div>`;
    const skill=h=>`<button class="skill k${h.id}" data-push="${h.id?'ArrowDown':'KeyS'}">${icon(h.kit[2])}<span>${items[h.kit[2]].name}<small></small></span></button>`;
    const [a,b]=game.team;
    $('#s-team').innerHTML=ally(a)+skill(a)+`<button class="bond" data-push="Space">${icon('bond')}<span>拥抱 <small></small>${meter(0,100)}</span></button>`+skill(b)+ally(b);
    $('.bond').title=game.combo.name+' · '+game.combo.text;
    all('.ally canvas').forEach((el,id)=>LoveSprites.draw(el.getContext('2d'),{id,x:18,y:49,dir:id?-1:1,level:game.outfits[id]??l.outfit}));
    paint($('#s-team'));rebuildPushCache();
    hud={
      stageB:$('.s-stage b'),stageSpan:$('.s-stage span'),enemyBox:$('#enemy-info'),
      enemySpan:null,bossHp:null,bossStag:null,isBoss:null,
      allies:[0,1].map(id=>{const el=$('.a'+id);return {hp:el.querySelector('span'),bar:el.querySelector('u')}}),
      skills:[0,1].map(id=>{const el=$('.k'+id);return {btn:el,small:el.querySelector('small')}}),
      bondBtn:$('.bond'),bondBar:$('.bond u'),bondSmall:$('.bond small')
    };
    hudCache={stageB:'',stageSpan:'',enemyText:'',bossHp:'',bossStag:'',hp:['',''],hpW:['',''],skW:[null,null],skT:['',''],bondR:null,bondW:'',bondT:'',callHidden:null,callText:''};
    updateHUD();StarLan.updateHandsMode();StarLan.updateHandsHUD(game);prewarmBattle(game);
  }
  function prepare(trial,retry){
    if(StarLan.isHost()){
      if(trial){
        trial.options=StarLan.mergeOptions(trial.options);
        if(trial.bosses){
          trial.key=StarTrial.keyFor(trial.options)+(trial.set==='classic'?'':trial.set);
          trial.best=save.d.trialBest[trial.key]||0;
        }else trial.key=StarTrial.keyFor(trial.options);
        game=trial.next(effect,retry);
      }else{
        game=new Battle(d.selected,{...StarLan.mergeOptions(save.options()),retry},effect);
      }
      setupArenaHud(trial);
      StarLan.onHostBattlePrepared(game);
      return;
    }
    game=trial?trial.next(effect,retry):new Battle(d.selected,{...save.options(),retry},effect);
    setupArenaHud(trial);
  }
  function enterGuestBattle(mirror,ctx){
    $('#toast').hidden=true;
    hide();scene='fight';root.dataset.scene='fight';
    hub.hidden=true;$('#combat-ui').hidden=false;
    delay=ttl=0;call.hidden=true;game=mirror;
    setupArenaHud(mirror.trial);
    header();StarLan.updateHandsMode();
  }
  const set=(el,value)=>{if(el.textContent!==value)el.textContent=value};
  function updateHUD(){
    if(!hud||!game)return;
    const e=game.enemies[0],box=hud.enemyBox,boss=!!game.level.boss&&!game.has('hall');
    if(hud.isBoss!==boss){
      hud.isBoss=boss;
      box.className=boss?'boss':'';
      box.innerHTML=boss?'<span></span><div class="boss-bars"><u></u><b></b></div>':'<span></span>';
      hud.enemySpan=box.querySelector('span');
      hud.bossHp=box.querySelector('.boss-bars u');
      hud.bossStag=box.querySelector('.boss-bars b');
      hudCache.enemyText='';hudCache.bossHp='';hudCache.bossStag='';
    }
    if(game.endless){
      const sb='∞ '+game.round;
      if(hudCache.stageB!==sb){hudCache.stageB=sb;hud.stageB.textContent=sb}
    }else{
      const ss=game.scene.name;
      if(hudCache.stageSpan!==ss){hudCache.stageSpan=ss;hud.stageSpan.textContent=ss}
    }
    if(boss&&e){
      const et=(game.endless?'':'第 '+(game.act+1)+'/3 幕 · ')+(e.rage&&!game.barrier?'Ⅱ':'Ⅰ')+'　'+e.hp+' / '+e.max;
      if(hudCache.enemyText!==et){hudCache.enemyText=et;hud.enemySpan.textContent=et}
      const hpW=(e.hp/e.max*100).toFixed(1)+'%';
      if(hudCache.bossHp!==hpW){hudCache.bossHp=hpW;hud.bossHp.style.width=hpW}
      const stW=(e.stagger/e.limit*100).toFixed(1)+'%';
      if(hudCache.bossStag!==stW){hudCache.bossStag=stW;hud.bossStag.style.width=stW}
    }else if(!boss){
      const progress=game.endless?'第 '+game.round+' 波 · '+StarNight.weather[game.chart.climate][0]:'第 '+(game.act+1)+'/3 幕';
      const et=progress+'　'+(game.endless?game.pickup?'☆ 未拾取':'★ 已拾取':game.objective());
      if(hudCache.enemyText!==et){hudCache.enemyText=et;hud.enemySpan.textContent=et}
    }
    for(const h of game.team){
      const i=h.id,a=hud.allies[i],k=hud.skills[i];
      const hpStr=h.hp+'/'+h.max;
      if(hudCache.hp[i]!==hpStr){hudCache.hp[i]=hpStr;a.hp.textContent=hpStr}
      const hpW=(100*h.hp/h.max).toFixed(1)+'%';
      if(hudCache.hpW[i]!==hpW){hudCache.hpW[i]=hpW;a.bar.style.width=hpW}
      const blocked=game.barrier&&h.kit[2]==='meteor';
      const wait=!!h.cd||!h.hp||!!blocked;
      if(hudCache.skW[i]!==wait){hudCache.skW[i]=wait;k.btn.classList.toggle('waiting',wait)}
      const skT=!h.hp?'倒下':h.cd?Math.ceil(h.cd)+' s':blocked?'先破盾':i&&game.solo?'自动':i?'↓ 就绪':'S 就绪';
      if(hudCache.skT[i]!==skT){hudCache.skT[i]=skT;k.small.textContent=skT}
    }
    const ready=game.charge>=game.chargeNeed;
    const exhausted=game.revivesLeft===0&&game.living.length<2;
    const forced=exhausted&&['phoenix','eclipse'].includes(game.barrier);
    if(hudCache.bondR!==ready){hudCache.bondR=ready;hud.bondBtn.classList.toggle('ready',ready)}
    const bw=Math.floor(game.charge/game.chargeNeed*100)+'%';
    if(hudCache.bondW!==bw){hudCache.bondW=bw;hud.bondBar.style.width=bw}
    const bt=forced?'破盾':exhausted?'耗尽':ready?game.near?'就绪':'靠近':bw;
    if(hudCache.bondT!==bt){hudCache.bondT=bt;hud.bondSmall.textContent=bt}
    let msg=ttl>0?tip:'';
    if(game.started&&!game.result){
      if(game.team.some(h=>!h.hp))msg='靠近倒下的伙伴 '+game.currentRescueTime+' 秒即可救援';
      if(!e&&game.pickup)msg='跳到浮台上，拿到金星才能继续';
      if(e?.boss&&e.action&&!e.action.run)msg=e.action.type==='moon'?'月蚀 · 快进入金色光柱！':e.action.label+' · 躲开红色预警';
      if(e?.stun>0)msg=e.boss&&game.team.some(h=>h.rune==='glass_breaker')?'破防！孤注破阵 ×1.85':'破防！伤害 ×1.6';
      if(game.freeze>0)msg='时停 '+game.freeze.toFixed(1)+' 秒';
      if(game.gate)msg=game.solo?'向右进入星门 →':'两人一起进入右侧星门 →';
      if(game.shift)msg='';
      if(game.prison)msg='伙伴被冻住了！靠近攻击冰晶或拥抱';
      if(game.barrier)msg=game.barrier==='whale'?'踩响潮汐海螺 · 还剩 '+game.seals.length+' 枚':game.barrier==='stag'?'四秒内点亮双花苞 '+(game.padTime?game.padTime.toFixed(1):''):game.barrier==='phoenix'?(game.seals.length?'各接一股星流 · 还剩 '+game.seals.length+' 股':'靠近拥抱 · 敲响晨钟'):game.barrier==='fox'?'跳上浮台夺回信件，击破护盾':game.barrier==='dragon'?'触碰冰铃破盾 · 还剩 '+game.seals.length+' 枚':'靠拢后按空格或点拥抱，击破月影';
    }
    if(game.revivesLeft===0&&game.started&&!game.result)msg='复活次数已耗尽'+(forced&&ready?' · 可直接拥抱破盾':game.barrier?' · '+msg:'');
    const ch=!msg||!!game.result;
    if(hudCache.callHidden!==ch){hudCache.callHidden=ch;call.hidden=ch}
    if(!ch&&hudCache.callText!==msg){hudCache.callText=msg;call.textContent=msg}
  }
  function playEffectCore(type,p,n,source){
    if(!game)return;
    view.event(type,p,n,source);
    if(type==='rift'){audio.setTheme(27+(game.index>>1));audio.fx('rift')}
    if(['gate','nova','chime','portal','spring'].includes(type))audio.fx('chime');
    if(['dawnCast','iceLock','passage'].includes(type))audio.fx('tide');
    if(type==='seal'||type==='dodge')audio.fx('star');
    if(type==='bento')audio.fx('heart');
    const sound={dash:'dash',slashSound:'slash',ready:'ready',catch:'catch',pass:'pass',slam:'slam',pluck:'pluck',boom:'pluck',perfect:'pass',jump:'jump',reflect:'warp',rebound:'star',pickup:'star',bloom:'heart',freeze:'warp',meteor:'meteor',bond:'hug',hurt:'hurt',
      revive:'checkpoint',break:'break',loss:'fall',win:'clear',vanish:'vanish',phase:'warn',warn:p?.boss?'warn':'',shoot:'shoot',assist:'switch'}[type];
    if(sound)audio.fx(sound);
    const petId=game.pet?.id||d.pet;
    const msg={note:p,wave:'新一波敌人来了',phase:'击破护盾，进入异境',bond:game.combo.name+' · 同心拥抱',pickup:'拾取金星　同心 +'+n,revive:'伙伴重新站起来了',assist:pets[petId]?.name+' · '+pets[petId]?.skill}[type];
    if(msg){tip=msg;ttl=1.25}
  }
  function effect(type,p,n,source){
    playEffectCore(type,p,n,source);
    if(StarLan.isHostActive())StarLan.recordEvent(type,p,n,source);
    if(type==='win'||type==='loss'){
      if(game.endless)game.endless.finish(game,save);
      else if(game.trial)game.trial.finish(game,save);
      else if(type==='win')game.prize=save.reward(game);
      else{save.consolation(game);save.recordKills(game);save.write()}
      if(StarLan.isHost())StarLan.onHostFinish(game);
      header();
      delay=type==='win'?.96:.58;clear();
    }
  }
  function begin(){
    if(game&&!game.isMirror&&!game.started&&!menu){
      if(game.meal)save.useMeal();
      game.started=true;$('#s-intro').hidden=true;
      if(!game.endless&&game.index===0){ttl=2.8;tip='向右起跳，拿到金色的星星'}
    }
  }
  function singleInput(){
    const has=k=>held.has(k),hit=k=>pressed.has(k);
    return {
      dir:+(has('KeyD')||has('ArrowRight'))-+(has('KeyA')||has('ArrowLeft')),
      jump:hit('KeyW')||hit('ArrowUp'),
      attack:hit('KeyE')||hit('KeyJ')||hit('Slash')||hit('Numpad1'),
      attackHold:has('KeyE')||has('KeyJ')||has('Slash')||has('Numpad1'),
      dash:hit('ShiftLeft')||hit('KeyQ')||hit('KeyL')||hit('ShiftRight')||hit('Numpad0'),
      skill:hit('KeyS')||hit('KeyK')||hit('ArrowDown')
    };
  }
  function step(){
    if(StarLan.isHostActive()){
      const [pair,bond]=StarLan.hostKeys(singleInput(),pressed.has('Space'));
      game.step(1/120,pair,bond);pressed.clear();return;
    }
    const has=k=>held.has(k),hit=k=>pressed.has(k);
    const a={dir:+(has('KeyD')||d.solo&&has('ArrowRight'))-+(has('KeyA')||d.solo&&has('ArrowLeft')),jump:hit('KeyW')||d.solo&&hit('ArrowUp'),attack:hit('KeyE')||d.solo&&hit('KeyJ'),attackHold:has('KeyE')||d.solo&&has('KeyJ'),
      dash:hit('ShiftLeft')||hit('KeyQ')||d.solo&&hit('KeyL'),skill:hit('KeyS')||d.solo&&hit('KeyK')};
    const b={dir:+has('ArrowRight')-+has('ArrowLeft'),jump:hit('ArrowUp'),attack:hit('Slash')||hit('Numpad1'),attackHold:has('Slash')||has('Numpad1'),
      dash:hit('ShiftRight')||hit('Numpad0'),skill:hit('ArrowDown')};
    game.step(1/120,[a,b],hit('Space'));pressed.clear();
  }
  function render(now){
    const dt=Math.max(0,Math.min(.09,(now-prev)/1000));prev=now;
    // 在 90/120Hz 高刷手机屏上：输入与 120Hz 物理每帧照常步进（零输入延迟），仅将 Canvas 绘制平滑锁定在 ~60fps
    const shouldDraw=!isMobileTouch()||!lastDraw||now-lastDraw>=14.2;
    if(shouldDraw)lastDraw=now;
    StarPad.poll();
    if(!menu||StarLan.isActiveBattle()){
      time+=dt;
      if(scene==='map'&&!menu){if(shouldDraw)route(time)}
      else if(scene==='home'&&!menu){if(shouldDraw)StarHome.draw(ctx,homeData,time)}
      else if(scene==='fight'&&game){
        if(StarLan.isGuestActive()){
          const m=StarLan.guestTick(dt);
          if(m){
            ttl-=dt;updateHUD();StarLan.updateHandsHUD(m);
            if(shouldDraw){
              view.render(m,time,dt);
              if(m.endless)NightView.overlay(ctx,m,time);
            }
          }
          if(delay>0){delay=Math.max(0,delay-dt);if(!delay)show('result')}
        }else{
          if(game.started&&!StarLan.isPausedWaiting()){
            acc+=dt;let steps=0;while(acc>=1/120&&steps<11){step();acc-=1/120;steps++}
            if(steps===11&&acc>1/120)acc=0;
            ttl-=dt;updateHUD();
          }else if(game.started){
            updateHUD();
          }
          if(StarLan.isHostActive())StarLan.hostTick(dt,game);
          StarLan.updateHandsHUD(game);
          if(shouldDraw){
            view.render(game,time,dt);
            if(game.endless)NightView.overlay(ctx,game,time);
          }
          if(delay>0){delay=Math.max(0,delay-dt);if(!delay)show('result')}
        }
      }
    }
    if(menu&&ending&&shouldDraw)StarExtras.sunrise(ending,game,endingTime+=dt);
    else if(menu&&voyage&&shouldDraw)NightView.paint(voyage,d,endingTime+=dt);
    requestAnimationFrame(render);
  }
  function swapMode(solo){
    if(game?.trial||game?.endless){toast('挑战期间固定人数，回到地图后可以切换');return}
    if(solo===d.solo)return;clear();
    d.solo=solo;if(game)game.solo=solo;
    save.write();header();
    toast(solo?'单人同行 · dandan 自动跟随和施法':'双人同屏 · 两人各自移动和施法');
  }
  async function full(){
    const on=!document.body.classList.contains('expanded');
    document.body.classList.toggle('expanded',on);clear();StarLan.updateHandsMode();
    try{
      if(on&&document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();
      else if(!on&&document.fullscreenElement)await document.exitFullscreen();
    }catch{}
  }
  document.addEventListener('fullscreenchange',()=>{document.body.classList.toggle('expanded',!!document.fullscreenElement);StarLan.updateHandsMode()});
  async function copyCode(){
    const box=$('#export-code');box.focus();box.select();
    try{await navigator.clipboard.writeText(box.value);toast('存档码已复制')}
    catch{
      let ok=false;
      try{ok=document.execCommand('copy')}catch{}
      toast(ok?'存档码已复制':'已选中存档码，请按 Ctrl+C 或长按复制');
    }
  }
  function command(code){
    if(delay>0)return;
    $('#toast').hidden=true;
    const [cmd,arg,v]=code.split(':'),i=Number(arg)||0;
    audio.unlock();audio.fx('click');
    const controls={save,show,toast,refresh};
    if(StarLan.command(code))return;
    if(StarBook.command(code,controls)){StarLan.onLocalProfileChanged();return}
    if(StarBadges.command(code,controls))return;
    switch(cmd){
      case 'pactToggle':case 'heatPay':{
        if(save.done<6||StarLan.isGuest())return;
        if(cmd==='pactToggle')save.toggleContract(arg);else toast(save.claimHeat(i));
        StarLan.onLocalProfileChanged();refresh();show('pact',true);return;
      }
      case 'exchange':case 'craft':{
        const note=cmd==='craft'?save.workshop(arg):save.exchange(arg);
        if(note)toast(note);refresh();show(cmd==='craft'?'workshop':'glory',true);return;
      }
      case 'runeEquip':
        if(i>1||i<0||v!=='none'&&!d.runes.includes(v))return;
        d.runeEquip[i]=v==='none'?null:v;save.write();StarLan.onLocalProfileChanged();show('gear:'+i);return;
      case 'reroll':
        if(!StarLan.isGuest()&&game?.endless?.reroll())show('result',true);
        return;
      case 'chart':
        if(!save.hardOpen(0)){toast('通过普通第 6 关后扬帆前往晨光群岛');return}
        if(!save.page&&save.done<12)d.hard=false;
        save.focus(save.page?0:6);go('map');return;
      case 'trade':
        if(save.trade(arg)){hide();refresh();toast(arg==='read'?'短笺已收藏 · 金币 +18':'兑换成功，下次通关刷新奇遇')}
        else toast('请检查金币、作物和已携带的物品');
        return;
      case 'copy':copyCode();return;
      case 'preview':
        try{pending=StarTransfer.decode($('#import-code').value);show('confirmImport')}
        catch(e){toast(e.message)}
        return;
      case 'restore':
        if(!pending||menu!=='confirmImport'||game)return;
        try{StarTransfer.restore(save,pending)}catch(e){toast(e.message);return}
        audio.setEnabled(d.sound);go('map');toast('存档已导入');return;
      case 'sky':
        d.sky={day:'dusk',dusk:'night',night:'day'}[d.sky];save.write();cottage(true);return;
      case 'pat':
        toast(save.pat(arg));StarHome.pat(arg,time);audio.fx('heart');cottage();return;
      case 'cook':case 'unpack':
        toast(cmd==='cook'?save.cook(arg):save.unpack());audio.fx('switch');show('kitchen',true);refresh();return;
      case 'sail':
        if(save.done>=6)go('fight',new StarNight.Run(save,arg==='best'?d.nightBest[StarTrial.keyFor(d)]?.seed:undefined));
        return;
      case 'relic':{
        if(StarLan.isGuest()){toast('请等待房主选择下一段祝福');return}
        const voyage=game?.endless;
        if(menu==='result'&&voyage?.choose(arg)){
          go('fight',voyage);toast('已选择 · '+StarNight.relics[arg].name);
        }
        return;
      }
      case 'challenge':
        if(save.done>=6)go('fight',new StarTrial.Trial(save,arg));
        return;
      case 'bless':{
        if(StarLan.isGuest()){toast('请等待房主选择下一场祝福');return}
        const trial=game?.trial;
        if(menu==='result'&&trial&&trial.choose(arg)){go('fight',trial);toast('获得祝福 · '+StarTrial.gifts[arg].name)}
        return;
      }
      case 'autoAttack':
        d.autoAttack=!d.autoAttack;
        if(game&&!game.isMirror){
          game.autoAttack=d.autoAttack;
          if(game.autoByHero)game.autoByHero[StarLan.myRole()]=d.autoAttack;
          const run=game.trial||game.endless;
          if(run)run.options.autoAttack=d.autoAttack;
        }
        save.write();StarLan.onLocalProfileChanged();show([menu,...params].join(':'),true);return;
      case 'sound':
        d.sound=!d.sound;save.write();audio.setEnabled(d.sound);header();
        if(menu==='pause')show('pause',true);return;
      case 'full':full();return;
      case 'start':
        if(StarLan.isGuestActive()){StarLan.requestHostStart();return}
        begin();return;
      case 'solo':case 'duo':swapMode(cmd==='solo');return;
      case 'close':close();return;
      case 'pause':if(!game.result)show('pause');return;
      case 'map':
        if(game?.started&&!game.result&&!menu){show('pause');return}
        go('map');return;
      case 'home':go('home');return;
      case 'node':
        if(!save.unlocked(i)){toast('先通过第 '+i+' 关，才能进入'+stages[i].title);return}
        d.selected=i;save.write();go('fight');return;
      case 'next':case 'reset':case 'go':
        if(StarLan.isGuest()&&(cmd==='next'||cmd==='reset')){toast('请等待房主继续，或返回地图');return}
        if(cmd==='reset'&&game.endless){go('fight',new StarNight.Run(save,game.endless.seed),true);return}
        if(cmd==='reset'&&game.trial){go('fight',new StarTrial.Trial(save,game.trial.set),true);return}
        if(cmd==='reset')d.selected=game.index;
        save.write();go('fight',null,cmd==='reset');return;
      case 'hard':
        if(!save.hardOpen(0)){toast('通过普通第 6 关，开启星蚀难度');return}
        if(save.page&&save.done<12){toast('通过普通第 12 关，开启群岛星蚀');return}
        d.hard=!d.hard;save.focus(save.page);
        save.write();atlas();toast(d.hard?'星蚀 · 敌人生命 +50%，攻击更快':'普通难度');return;
      case 'equip':
        if(save.itemOpen(v)){d.gear[i][items[v].slot]=v;save.write();audio.fx('switch');StarLan.onLocalProfileChanged()}
        show('gear:'+i+':'+v,true);break;
      case 'up':toast(save.upgrade(v));StarLan.onLocalProfileChanged();show('gear:'+i+':'+v,true);break;
      case 'plant':save.plant(i,v);hide();toast('种下了'+crops[v].name);break;
      case 'water':hide();toast('浇水完成，生长时间缩短 '+save.waterRate*100+'%'+(save.water(i)||''));break;
      case 'harvest':toast(save.harvest(i));audio.fx('star');hide();break;
      case 'sell':toast(save.sell(arg));show('store',true);break;
      case 'place':
        if(save.place(i,v)){hide();toast(v?'布置好了':'已收进仓库')}else toast('金币不足，完成委托或卖菜可以赚金币');
        break;
      case 'feed':toast(save.feed(arg,v));audio.fx('heart');show('pets:'+arg,true);break;
      case 'adopt':
        if(pets[arg].unlock<=save.done){d.pet=arg;save.write();toast(pets[arg].name+' 会跟你一起冒险')}
        show('pets:'+arg,true);break;
      case 'claim':toast(save.claim(i));audio.fx('star');show('quests',true);break;
      default:show(code,menu===cmd);return;
    }
    header();if(scene==='home')cottage(true);
  }
  const bindings=['KeyE','KeyQ','KeyJ','KeyK','KeyL','ShiftLeft','ShiftRight','Slash','Numpad1','Numpad0','KeyA','KeyD','KeyW','KeyS','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space'];
  function keyDown(k,source='keyboard'){
    if(!game||game.result||menu)return;
    const lan=StarLan.isInRoom();
    if(!lan){
      if(!d.solo&&['KeyJ','KeyK','KeyL'].includes(k))return;
      if(d.solo&&['Slash','Numpad1','ShiftRight','Numpad0'].includes(k))return;
    }
    if(held.has(k)){held.get(k).add(source);return}
    if(!game.isMirror)begin();
    held.set(k,new Set([source]));pressed.add(k);
    const els=pushEls.get(k);if(els)for(let i=0;i<els.length;i++)els[i].classList.add('down');
    if(StarLan.isGuestActive()){
      StarLan.setGuestInputFromKeys(singleInput(),pressed.has('Space'));
      pressed.clear();
    }
  }
  function keyUp(k,source='keyboard'){
    const sources=held.get(k);
    if(!sources)return;
    sources.delete(source);if(sources.size)return;
    held.delete(k);
    const els=pushEls.get(k);if(els)for(let i=0;i<els.length;i++)els[i].classList.remove('down');
    if(StarLan.isGuestActive()){
      StarLan.setGuestInputFromKeys(singleInput(),false);
    }
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(e.target===mask){close();return}
    if(!b||b.disabled)return;
    b.blur();
    if(b.dataset.cmd)command(b.dataset.cmd);
    else if(b.dataset.push&&e.detail===0){keyDown(b.dataset.push);keyUp(b.dataset.push)}
  });
  window.addEventListener('pointerdown',e=>{
    if(e.button>0||menu)return;
    const b=e.target.closest('button[data-push]');if(!b)return;
    e.preventDefault();audio.unlock();b.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,b.dataset.push);keyDown(b.dataset.push,'touch');
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(type,e=>{
    const k=pointers.get(e.pointerId);pointers.delete(e.pointerId);
    if(k&&![...pointers.values()].includes(k))keyUp(k,'touch');
  });
  window.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return;
    const k=e.code;
    if(!e.repeat)audio.unlock();
    if(e.target instanceof HTMLTextAreaElement||e.target instanceof HTMLInputElement){
      if(k!=='Escape'&&k!=='Tab')return;
    }
    if(k==='Escape'||k==='KeyP'){
      e.preventDefault();if(!e.repeat&&!delay){if(menu)close();else if(game)show('pause');else if(scene==='home')go('map')}
      return;
    }
    if(menu){
      if(k==='KeyR'&&menu==='result'&&game.result==='loss'){command('reset');return}
      if(k==='Tab'){
        const buttons=[...dialog.querySelectorAll('button:not(:disabled),textarea')],index=buttons.indexOf(document.activeElement);
        const j=index<0?(e.shiftKey?buttons.length-1:0):(index+(e.shiftKey?-1:1)+buttons.length)%buttons.length;
        buttons[j]?.focus();e.preventDefault();
      }
      if(k==='Enter'&&!e.repeat&&document.activeElement===dialog){
        e.preventDefault();dialog.querySelector('button.primary:not(:disabled)')?.click();
      }
      return;
    }
    if(k==='Enter'&&document.activeElement===document.body&&!e.repeat){
      if(scene==='map')command('go');else if(game)begin();return;
    }
    if(game&&bindings.includes(k)){
      if(k==='Space'&&document.activeElement?.tagName==='BUTTON')return;
      e.preventDefault();if(!e.repeat)keyDown(k);
    }else if(!e.repeat){
      const cmd={KeyH:'help',KeyF:'full',KeyM:'sound',KeyR:game?'reset':null}[k];
      if(cmd){e.preventDefault();command(cmd)}
    }
  });
  window.addEventListener('keyup',e=>keyUp(e.code));
  function blur(){
    if(StarLan.isActiveBattle()){clear();return}
    clear();if(game?.started&&!game.result&&!menu)show('pause');
  }
  window.addEventListener('blur',blur);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)blur()});
  setInterval(()=>{
    if(menu==='quests'&&Number(dialog.querySelector('[data-quest-day]')?.dataset.questDay)!==StarBadges.day())show(['quests',...params].join(':'),true);
    if(scene==='home'){
      cottage();
      if(menu==='plot'&&$('#grow-left')){
        const p=save.plot(+params[0]);
        if(p?.sec){
          set($('#grow-left'),'还需 '+p.sec+' 秒');
          dialog.querySelector('u').style.width=100*(1-p.sec/crops[p.crop].sec)+'%';
        }else show('plot:'+params[0],true);
      }
    }
    if(!game){
      const ready=d.plots.some((_,i)=>save.plot(i)?.stage===2)||StarBook.hasNews(save);
      $('#s-nav [data-cmd=home]').classList.toggle('news',ready);
      $('#s-nav [data-cmd=quests]').classList.toggle('news',save.quests.some(q=>q.ready)||StarBadges.ready(save));
    }
  },500);
  const favicon=document.createElement('link');favicon.rel='icon';favicon.href=StarIcons.icon('spark');document.head.append(favicon);
  root.hidden=false;audio.setEnabled(d.sound);go('map');paint(root);
  if(!save.canSave)toast('当前浏览器未开放存储，关闭页面后进度会丢失');
  StarPad.init({press:keyDown,release:keyUp,command,toast,context:()=>({scene,menu,solo:d.solo,started:!!game?.started,finished:!!game?.result})});
  StarLan.init({
    save,audio,view,canvas,root,
    getState:()=>({scene,menu,game,delay}),
    show,hide,toast,header,refresh,go,
    openFromLobby:cmd=>{backTo='lan';show(cmd);backTo='lan'},
    enterGuestBattle,
    playMirrorEffect:playEffectCore,
    onGuestBattleFinished:m=>{game=m;header();delay=m.result==='win'?.96:.58;clear()},
    pressKey:keyDown,
    releaseKey:keyUp,
    beginBattle:begin,
  });
  window.StarAndroidBack=()=>{
    if(menu){close();return true}
    if(scene==='fight'&&game&&!game.result){show('pause');return true}
    if(scene==='home'){go('map');return true}
    return false;
  };
  prev=performance.now();requestAnimationFrame(render);
})();
