'use strict';
(() => {
  const {items,stages}=StarBattle,{pets,crops,furniture,milestones}=StarSave;
  const people=['媛媛','dandan'];
  const pad=i=>String(i+1).padStart(2,'0');
  const icon=id=>' <i aria-hidden="true" data-star="'+id+'"></i> ';
  const btn=(cmd,label,tone='',off=false)=>`<button data-cmd="${cmd}" class="${tone}" ${off?'disabled':''}>${label}</button>`;
  const row=(...s)=>'<div class="row">'+s.filter(Boolean).map(v=>v.startsWith('<button')?v:'<span>'+v+'</span>').join('')+'</div>';
  const line=(s,cls='')=>`<p class="${cls}">${s}</p>`;
  const hint=s=>line(s,'hint');
  const money=n=>icon('coin')+n;
  const meter=(value,total)=>`<span class="meter"><u style="width:${Math.min(100,100*value/(total||1))}%"></u></span>`;
  const homeIds=new Set([...Object.keys(pets),...Object.keys(crops),...Object.keys(furniture)]);
  function paint(root){
    for(const el of root.querySelectorAll('i[data-star]')){
      if(el.style.backgroundImage)continue;
      const id=el.dataset.star;
      const url=homeIds.has(id)?StarHome.icon(id):StarIcons.icon(id);
      el.style.backgroundImage='url("'+url+'")';
    }
  }
  const starRow=n=>`<div class="stars" aria-label="${n} 星">${[1,2,3].map(i=>`<span class="${i<=n?'':'empty'}">★</span>`).join('')}</div>`;
  const cards=(a,cls='')=>`<div class="cards ${cls}">${a.join('')}</div>`;
  const tile=(id,name,foot,cmd,on,off)=>btn(cmd,icon(id)+`<strong>${name}</strong><small>${foot}</small>`,'tile'+(on?' on':''),off);
  function build(save,game,menu,params){
    const d=save.d,{level,progress,goal}=save.rank;
    const out=(title,body,ico='spark',wide=false)=>({title,body,ico,wide});
    const bank=()=>row('持有 '+money(d.gold));
    const i=Number(params[0])||0;
    const rest=btn('close','返回');
    switch(menu){
      case 'pact':{
        const heat=save.heat;
        const opts=Object.entries(StarBattle.contracts).map(([id,[name,desc]])=>
          btn('pactToggle:'+id,'<strong>'+(d.contracts.includes(id)?'✓ ':'')+name+' +2</strong><small>'+desc+'</small>','tile'+(d.contracts.includes(id)?' on':'')));
        const awards=Object.entries(StarSave.heatRewards).map(([key,[cores,gold,gift]])=>{
          const n=+key,got=d.heatClaimed.includes(n);
          return row('热度 '+n,icon('core')+cores,gold?money(gold):gift,btn('heatPay:'+n,got?'已领取':'领取','',got||d.maxHeat<n));
        });
        return out('星辉契约',hint('仅限主线 · 热度 '+heat+'/12　币与经验 ×'+(1+heat*.1).toFixed(1)+'　晶核 +'+heat/2)+
          cards(opts,'phase-grid')+'<h3>最高通关热度 '+d.maxHeat+'</h3>'+awards.join('')+row(rest),'pact',true);
      }
      case 'runes':{
        const equipped=d.runeEquip[i];
        return out(people[i]+' · 星辉符文',cards(Object.entries(StarBattle.runes).map(([id,[name,desc,source]])=>
          btn('runeEquip:'+i+':'+id,'<strong>'+name+'</strong><small>'+desc+'</small><small>'+(d.runes.includes(id)?equipped===id?'已装备':'点击装备':source)+'</small>',
            'tile'+(equipped===id?' on':''),!d.runes.includes(id))),'phase-grid')+
          row(btn('gear:'+i,'返回装备'),btn('runeEquip:'+i+':none','卸下符文','',!equipped)),'rune',true);
      }
      case 'glory':return out('荣耀兑换',row('试炼徽印 '+icon('seal')+d.seals)+Object.entries(StarSave.shop).map(([id,[cost,name]])=>
        row(name,icon('seal')+cost,btn('exchange:'+id,save.redeemed(id)?'已拥有':'兑换','',save.redeemed(id)||d.seals<cost))).join('')+row(btn('trial','返回试炼')),'seal');
      case 'workshop':return out('星图工坊',row('夜航星尘 '+icon('dust')+d.dust)+
        row('星闪追光 · 45',btn('craft:evade_bolt',d.runes.includes('evade_bolt')?'已拥有':'兑换符文','',d.runes.includes('evade_bolt')||d.dust<45))+
        hint('永久天赋只在无尽星夜生效。首次通过 5、10、15、20 波自动获得星尘和晶核。')+
        Object.entries(StarSave.talents).map(([id,[name,desc]])=>{
          const n=d.nightUpgrades[id],cost=[25,55,100][n];
          return row(name+' Lv.'+n,desc,btn('craft:'+id,cost?'升级 '+icon('dust')+cost:'已满级','',!cost||d.dust<cost));
        }).join('')+row(btn('night','返回星夜')),'dust');
      case 'gear':{
        const kit=d.gear[i],id=params[1]||kit[0],it=items[id];
        const open=k=>save.itemOpen(k);
        const lock=!open(id),rank=d.ranks[id]||0,price=save.price(id);
        const equipped=kit[it.slot]===id;
        const choices=people.map((name,j)=>btn('gear:'+j,name,i===j?'on':''));
        const head=row(...choices,btn('wardrobe:'+i,'衣橱'),money(d.gold),icon('core')+d.cores,btn('runes:'+i,icon('rune')+'符文 · '+(StarBattle.runes[d.runeEquip[i]]?.[0]||'空')));
        const select=cards(Object.entries(items).filter(([,v])=>v.slot!=null).map(([k,v])=>{
          const use=kit[v.slot]===k;
          const tip=open(k)?use?'已装备':['主手','饰品','技能'][v.slot]:StarBattle.itemHint(k);
          return tile(k,v.name,tip+(d.ranks[k]?' +'+d.ranks[k]:''),'gear:'+i+':'+k,k===id,false);
        }),'gear-grid');
        const acc={scarf:'生命上限 +1',feather:'技能冷却 −3%，跑速 +3%',pendant:'普攻 +5%',twin:'连线增伤 +4%',compass:'冲刺增伤 +8%'};
        const effect=['普攻伤害 +7%，+4 蓄力或冲刺派生再 +15%',acc[id],'冷却缩短 5%，+4 施法回 8 同心，伤害与治疗 +15%'][it.slot];
        const cd=it.cd&&it.slot===2?' 当前冷却 '+(it.cd*(kit[1]==='feather'?.85*(1-.03*(d.ranks.feather||0)):1)*(1-rank*.05)*(d.decor.includes('fountain')?.92:1)).toFixed(1)+' 秒。':'';
        const moves=it.moves?.map((s,n)=>line('<b>'+['点按','蓄力 '+it.hold+' 秒','冲刺后攻击'][n]+'</b> '+s,'move')).join('');
        const info=`<div class="item-panel">${icon(id)}<h3>${it.name}${rank?' +'+rank:''}</h3>${moves||line(it.text+cd)}${line(lock?'通过'+StarBattle.itemHint(id)+'解锁。':'每次强化 · '+effect+'，全队共享。','light')}</div>`;
        const buttons=lock?row(rest):row(btn('equip:'+i+':'+id,equipped?'已装备':'装备','primary',equipped),btn('up:'+i+':'+id,rank===4?'已满级':(rank===3?'突破 ':'强化 ')+money(price.gold)+(price.cores?icon('core')+price.cores:''),'',rank===4));
        const preview=it.slot===2&&!equipped;
        const combo=StarBattle.comboFor(preview?d.gear.map((kit,j)=>i===j?[kit[0],kit[1],id]:kit):d.gear);
        return out('装备与技能',head+'<div class="gear-main">'+select+'<div>'+info+buttons+'</div></div>'+hint(icon('bond')+(preview?'合体技预览':'当前合体技')+' · '+combo.name+'　'+combo.text)+line('每人各选一件主手、饰品、技能和符文。两人的主动技能决定拥抱效果。','light'),'bag',true);
      }
      case 'pets':{
        const id=params[0]||d.pet,v=pets[id],locked=save.done<v.unlock,lv=save.petLevel(id);
        const cap=milestones[lv]||28;
        const select=cards(Object.entries(pets).map(([key,p])=>tile(key,p.name,save.done<p.unlock?'过第 '+p.unlock+' 关':d.pet===key?'出战中':'Lv.'+save.petLevel(key),'pets:'+key,id===key,false)));
        const pantry=cards(Object.entries(crops).map(([key,c])=>tile(key,c.name+' ×'+d.bag[key],'喂食 +'+c.food,'feed:'+id+':'+key,false,locked||!d.bag[key]||lv===5)));
        return out('宠物伙伴',select+`<h3>${v.name}　Lv.${lv}　${v.skill}</h3>`+line(v.text(lv)+(d.decor.includes('fountain')?' 月泉喷池使冷却额外缩短 8%。':''))+
          hint(icon('crown')+(lv<5?'Lv.5 解锁':id===d.pet?'满级生效':'出战生效')+' · '+StarBattle.petTalents[id])+
          (locked?hint('通过普通第 '+v.unlock+' 关后就会加入队伍。'):row('亲密度',meter(d.petXP[id],cap),d.petXP[id]+'/'+cap))+
          pantry+row(btn('home','去种菜'),btn('adopt:'+id,d.pet===id?'已出战':'带它出战','primary',locked||d.pet===id)),'cat');
      }
      case 'plot':{
        const p=save.plot(i);
        let body;
        if(!p)body=hint('种子免费。每块地可浇水一次，缩短 '+save.waterRate*100+'% 生长时间。')+
          cards(Object.entries(crops).map(([k,c])=>tile(k,c.name,save.done<c.unlock?'普通 '+c.unlock+' 关解锁':c.sec+' 秒 · 种下','plant:'+i+':'+k,false,save.done<c.unlock)));
        else{
          const crop=crops[p.crop];
          body=`<div class="big-icon">${icon(p.crop)}</div><h3>${crop.name}　${p.sec?'<span id="grow-left">还需 '+p.sec+' 秒</span>':'可以收获啦'}</h3>`+
            row(meter(crop.sec-p.sec,crop.sec))+row(rest,p.sec?btn('water:'+i,p.watered?'已浇水':'浇水','primary',p.watered):btn('harvest:'+i,'收获','primary'));
        }
        return out('菜地 '+(i+1),body+line('离开游戏也能生长。收获后可喂宠物、做便当或卖菜。','light'),p?.crop||'carrot');
      }
      case 'store':{
        const sale=cards(Object.entries(crops).map(([id,c])=>tile(id,c.name+' ×'+d.bag[id],'卖出 '+c.value+' 金币','sell:'+id,false,!d.bag[id])));
        return out('蔬菜仓库',bank()+sale+line('点一下卖出一份。留些蔬菜给宠物，或去厨房准备便当。','light')+row(rest,btn('pets','去喂食'),btn('kitchen','去厨房','primary')),'pumpkin');
      }
      case 'deco':{
        const list=cards(Object.entries(furniture).map(([id,[title,price,perk]])=>{
          const pos=d.decor.indexOf(id);
          return tile(id,title,perk+'<br>'+(pos===i?'已摆放':pos!==-1?'从 '+(pos+1)+' 号位移来':d.owned.includes(id)?'免费摆放':price+' 金币'),'place:'+i+':'+id,pos===i,pos===i);
        }));
        return out('装饰位 '+(i+1),bank()+list+hint('首次摆放时购买。移动已摆放的物品会交换位置。每件在场装饰增加 5 点开局同心能量。')+row(rest,btn('place:'+i,'收起装饰','',!d.decor[i])),'home');
      }
      case 'quests':return StarBadges.build(save,game,menu,params);
      case 'profile':return out('队伍成长',`<h3>媛媛 & dandan　Lv.${level}</h3>`+row('经验',meter(goal?progress:1,goal),goal?progress+' / '+goal:'已满级')+
        hint('普攻伤害 +'+2.5*(level-1)+'%　生命 +'+Math.floor(level/4)+'　初始同心 +'+save.cozy*5)+
        line('通关获取经验和金币。每升一级普攻伤害增加 2.5%，每四级增加 1 点生命。队伍最高 15 级。')+
        line('普通关卡已过 '+save.done+' / 12　星蚀关卡已过 '+d.eclipse.filter(Boolean).length+' / 12')+
        (d.bottles.length?'<h3>漂流瓶里的短笺</h3>'+d.bottles.map(i=>hint(StarMap2.notes[i])).join(''):'')+
        line(save.done>=5?items.bond.text:'通过第 5 关能强化同心拥抱。')+row(game?rest:btn('transfer','存档搬家'),btn('quests','冒险委托','primary')),'spark');
      case 'help':return out('冒险指南',hint('跳上发光的浮台拿金星，每关三幕，完成目标后一起进入右侧星门。守灯时拦住来敌，星环要跳起冲刺穿过。首领战要躲开红色预警，打满金色破防条，首领眩晕时间逐次缩短，受到 1.6 倍伤害。')+
        line('媛媛用 A / D 移动，W 跳，E 攻击，S 技能，Q 或左 Shift 冲刺。dandan 用 ← / → 移动，↑ 跳，/ 或小键盘 1 攻击，↓ 技能，右 Shift 或小键盘 0 冲刺。')+
        line('点按连击，按住等光环收拢再松手。冲刺时或结束后 0.18 秒内按攻击可出特殊招式。脚下青条表示冲刺冷却，空中默认可冲一次。触屏按「攻」「冲」，底部图标施放技能。')+
        line('单人也能用方向键和 J / K / L 攻击、施法、冲刺。dandan 自动战斗，按 ↓ 可提前叫他施法。搭档倒下后，靠近停留 '+(d.decor.includes('swing')?'0.8':'1.2')+' 秒首次救起，之后每次多 0.5 秒，上限 3 秒。星蚀限复活 3 次。两人都倒下或守护的灯火熄灭，战斗失败。')+
        line('命中和拾星积攒同心能量。拥抱消耗从 100 逐次增加 25，最高 180。满格时靠拢按空格或点拥抱，可回血、清除飞弹、获得护盾并反击。')+
        line('两人的主动技能决定合体技。预警结束前 0.25 秒脱险或擦过光弹，同心额外 +6。')+
        line('通关、无人倒下、目标时间内过关各得一星。小院可看信、换装、摸宠、做便当。普通通关后可挑战星夜试炼和无尽星夜。')+
        line('标准手柄用左摇杆或十字键移动，A 跳跃，X 攻击，B 冲刺，Y 技能，RB 拥抱，单人 LB 唤搭档，Start 暂停。双人只接一只手柄时，手柄控制 dandan。')+
        line('Esc 暂停或返回　R 重来　F 全屏　M 声音。点队伍等级可导出存档码，战斗中途不存档。','light')+row(btn('close','知道了','primary')),'route');
      case 'pause':return game.endless?NightView.pause(game,d.sound):out('休息一下',`<h3>${pad(game.index)}　${game.level.title}</h3>`+hint(game.level.tip)+
        line('本次 '+game.time.toFixed(1)+' 秒　倒下 '+game.downs+' 次　'+(game.trial?'试炼累计 '+(game.trial.total+game.time).toFixed(1)+' 秒':'目标 '+game.level.par+' 秒'))+
        line(game.combo.name+' · '+game.combo.text)+
        (game.meal?line(StarSave.meals[game.meal].name+' · '+(game.meal==='bento'&&!game.bento?'保护已触发':StarSave.meals[game.meal].text)):'')+
        (game.trial?line('本轮祝福 · '+(game.trial.blessings.map(k=>StarTrial.gifts[k].name).join('、')||'尚未选择')):'')+
        row(btn('reset',game.trial?'重新连战':'重来'),btn('map',game.trial?'退出试炼':'退出本关'),btn('close','继续','primary'))+row(btn('help','玩法'),btn('sound',d.sound?'关闭声音':'开启声音')),'pause');
      case 'result':{
        if(game.endless)return NightView.result(game);
        if(game.trial)return StarExtras.trialResult(game);
        const report=StarExtras.report(game);
        if(game.result==='loss')return out('再试一次',hint(game.level.tip)+(game.consolation?line('探索保底：星愿币 +'+game.consolation.gold+' · 经验 +'+game.consolation.xp):'')+report+line((game.lamp&&!game.lamp.hp?'灯火熄灭了。':'队伍倒下了。')+'可以回去强化装备、喂养宠物，再来挑战。')+
          row(btn('map','返回地图'),btn('reset','重新挑战','primary')),'cross');
        const p=game.prize,last=game.index===11,volume=last||game.index===5;
        const gifts=Object.keys(items).filter(k=>(game.hard?items[k].eclipse:!items[k].eclipse&&items[k].unlock)===game.index+1);
        let bonus=p.first?gifts.map(k=>icon(k)+'解锁 '+items[k].name).join('　'):'';
        if(p.first&&!game.hard)bonus+=game.index===1?'　糯米加入':game.index===3?'　冰糖加入':last?'　晨光星蚀与双卷试炼开启':game.index===5?'　开启群岛、星蚀、试炼和无尽':game.index===7?'　浪花加入':game.index===6?'　新作物 · 星海莓':game.index===8?'　新作物 · 晨光瓜':'';
        return out(last?'云海晨钟 · 下一个 500 天':volume?game.hard?'长夜破晓':'心愿归来':game.level.title+' · 胜利',starRow(game.starsWon)+
          row('评价 '+game.grade+' ×'+p.rate,'契约热度 '+p.heat,icon('core')+'+'+p.cores)+
          (p.boxes.length?line('首次达成 '+p.boxes.join('★、')+'★'+(!game.hard&&p.boxes.includes(2)?game.index>=6?' · 星海莓 +1':' · 番茄 +1':'')+'　'+p.unlocks.join('、')):'')+
          row('用时 '+game.time.toFixed(1)+' / '+game.level.par+' 秒','倒下 '+game.downs+' 次')+
          (volume&&p.first?'<canvas class="sunrise" width="360" height="96" aria-label="两人相拥放飞心愿灯"></canvas>':'')+
          hint(game.level.story)+report+row(money('+'+p.gold),'经验 +'+p.xp,p.levelUp?'升到 Lv.'+level:'')+
          (bonus?row(bonus):'')+row(btn('home','回家'),btn('map','地图'),(last||!save.unlocked(game.index+1))?btn('reset','再战','primary'):btn('next','下一关','primary')),'crown');
      }
    }
  }
  window.StarMenus={build,pad,icon,paint,btn,row,meter,starRow,people};
})();
