'use strict';
// 衣橱与邮筒共用原菜单的弹窗、按钮、焦点和离线像素图。
(() => {
  const {icon,btn,people,pad}=StarMenus;
  const {stages,names}=StarBattle;
  const suits=['初次见面','心跳假日','夜跑搭档','海风球场','山间露营','晴空汽水','橘猫耳朵','初雪围巾','心形手势','小院午后','星河舞会','桃花约定','汐湾水手','晨钟礼服','深海星纱','炽凤羽衣','星蚀誓约','破晓星冠'];
  const requirements=['','','普通第 6 关','普通第 1 关','普通累计 9 星','普通第 5 关','任一宠物 Lv.3','普通第 2 关','星蚀累计 3 星','','普通第 3 关','普通第 4 关','普通第 8 关','普通第 12 关','星蚀第 7 关','星蚀第 12 关','领取热度 8 奖励','领取热度 12 奖励或荣耀兑换'];
  const total=records=>records.reduce((sum,r)=>sum+(r?.stars||0),0);
  function unlocked(save,id){
    if(id===null)return true;
    if(!Number.isInteger(id)||id<0||id>=suits.length)return false;
    if(id>=12){
      const d=save.d;
      return !![d.normal[7],d.normal[11],d.eclipse[6],d.eclipse[11],d.heatClaimed.includes(8),d.heatClaimed.includes(12)||d.trialShop.includes('crown')][id-12];
    }
    if(id===4)return total(save.d.normal)>=9;
    if(id===6)return Object.keys(StarSave.pets).some(p=>save.petLevel(p)>=3);
    if(id===8)return total(save.d.eclipse)>=3;
    return save.done>=[0,0,6,1,0,5,0,2,0,0,3,4][id];
  }
  function wardrobe(save,[target,choice]){
    const who=['0','1'].includes(target)?target:'pair';
    const current=save.d.outfits;
    const active=who==='pair'?(current[0]===current[1]?current[0]:null):current[+who];
    const selected=choice===undefined?null:Number(choice);
    const preview=Number.isInteger(selected)&&selected>=0&&selected<suits.length;
    const locked=preview&&!unlocked(save,selected);
    const select=i=>who==='pair'||+who===i;
    const worn=current.map((id,i)=>preview&&select(i)?selected:id);
    const equal=current.every((id,i)=>!select(i)||id===selected);
    const auto=current.every((id,i)=>!select(i)||id===null);
    const tabs=['0','1','pair'].map((id,i)=>btn('wardrobe:'+id,people[i]||'两人同款',who===id?'on':'')).join('');
    const grid=suits.map((name,i)=>{
      const locked=!unlocked(save,i),on=(preview?selected:active)===i;
      const tag=locked?icon('lock'):i===active?'<em>穿着</em>':'';
      return btn('wardrobe:'+who+':'+i,'<canvas width="76" height="55" data-suit="'+i+'"></canvas><span>'+name+'</span>'+tag,'wb-tile'+(on?' on':'')+(locked?' sealed':''));
    }).join('');
    const title=preview?suits[selected]:active!==null?suits[active]:auto?'跟随场景':'自由搭配';
    const label=locked?'解锁条件 · '+requirements[selected]:preview&&!equal?'试穿中，确认后生效':'点选一套衣服试穿';
    const names=worn.map((id,i)=>'<span>'+people[i]+'<small>'+(id===null?'随场景':suits[id])+'</small></span>').join('');
    const count=suits.filter((_,i)=>unlocked(save,i)).length;
    const action=btn('wear:'+who+':auto','随场景','',auto)+btn('wear:'+who+':'+selected,locked?'未解锁':preview&&equal?'已穿上':'穿上','primary',locked||!preview||equal);
    return {title:'双人衣橱',ico:'bag',wide:true,body:
      '<div class="wb-tabs">'+tabs+'<small>已收集 '+count+' / 18</small></div>'+
      '<div class="wb-closet"><div class="wb-mirror"><div class="wb-scene"><canvas width="154" height="88" data-try="'+worn.map(v=>v??'-').join(',')+'"></canvas>'+
      '<div class="wb-names">'+names+'</div></div><h3>'+title+'</h3><small>'+label+'</small><div class="row">'+action+'</div></div>'+
      '<div class="wb-grid">'+grid+'</div></div>'};
  }

  const petPost={
    cat:[
      ['胡萝卜失踪案','说好只尝一口的。可是你们把胡萝卜切成了三片，我就每片都尝了一口。\n\n别找第四片啦，留在 dandan 的口袋里了。'],
      ['门口的脚印','今天我学会了数脚步声。轻轻的四下，是媛媛。快快的两下，是 dandan。\n\n最喜欢的还是乱成一团的那种。那就是你们一起回来了。']
    ],
    bunny:[
      ['借一条围巾','下雪那天，媛媛的围巾落在秋千上了。我想把它叠好，一不小心在里面睡着了。\n\n醒来的时候，身上又多了一条。谢谢你，dandan。'],
      ['小小的绷带','以前你们一受伤，我就急得把两只耳朵系成结。现在我会包扎啦。\n\n今天带的绷带一条也没用上，这是我最开心的一天。']
    ],
    otter:[
      ['一枚好看的石头','小船晃了一下，石头从我的肚皮上滚了下去。幸好你们伸手接住了。把它放在信封里，替我压住海风吧。'],
      ['出海的约定','今天我第一次游得比船快。下次风浪太大，就让我的水泡在前面带路。你们只管拉紧彼此的手。']
    ],
    fox:[
      ['口袋里的雪','第一次来小院，我从雪灯镇带了两片雪花。一路上攥得太紧，到家只剩两滴水。\n\n我把它们浇在了你们种的第一块地里。'],
      ['慢一秒也好','今晚我偷偷把时间冻住了一小会儿。萤火虫停在半空，你们刚好笑得眯起了眼睛。\n\n多看了一秒，我才舍得让星星继续走。']
    ]
  };
  const after=[
    ['狐王的路灯','从前我跟着发光的信跑，总怕赶不上最后一缕晚霞。今晚我把扇子挂在山口，用萤火虫照亮回家的路。\n\n有空带橘子来玩，山里的果子熟了。'],
    ['迟到的钟声','雪灯镇今晚又下雪了。这一次，冰铃敲了四下。\n\n前三下留给回家的旅人，多出来的那一下，送给在湖面上来回跑的你们。'],
    ['月亮的回信','天亮以后，我也学会了早点回家。你们留在渡口的那盏灯，我替你们收好了。\n\n明年第一场日出之前，记得来取。放心，我会提前叫醒你们。']
  ];
  after.push(['海底和声','昨夜我向海底唱了你们的名字。天亮时，珊瑚都开了小花。'],['春天的邮戳','花苞一左一右地开了。把花瓣夹进信纸，寄给一起赶路的两个人。'],['日出的回声','你们敲响的晨钟还在响。今天把翅膀借给风，送你们回家。']);
  const beasts=[
    ['bat','会瞄准一位伙伴发射光弹。看到细线，向侧面跑开。','爱把信纸折成翅膀。雨天不肯出门，生怕把别人的心事淋湿。'],
    ['snow','地面的竖直红带会在原地爆开。等它瞄准，再走出红带。','雪灯镇的小向导，记路全靠脚印。每逢下雪都得重新认一遍路。'],
    ['wisp','一次散出三颗光弹。顺着空隙跳开，或用拥抱清除飞弹。','白天睡在渡口的灯罩里，夜里给迷路的船引航。最爱听船桨划水的声音。'],
    ['fox','横向冲刺前跳上浮台，半血时去夺回信封。留意第二次冲刺。','习惯把好看的东西藏在尾巴里。那一小撮金粉，过了三次雨季还没抖干净。'],
    ['dragon','跑出冰柱，跳过冰浪。半血时触碰两边的冰铃破盾。','它把每年第一场雪的声音保存在冰铃里。仔细听，能听到去年冬天的笑声。'],
    ['eclipse','月蚀时跑进金色光柱。半血时两人靠近，满能量拥抱破盾。','怕寂寞的守夜人。它曾偷偷把清晨推迟一刻钟，只为多听一句晚安。']
  ];
  beasts.push(
    ['jelly','攻击或冲刺戳破气泡，获得 4 同心。','把潮水的颜色藏进泡泡。'],
    ['crab','正面减伤六成。冲刺穿背或下砸。','常把贝壳当成新帽子。'],
    ['bee','斜向俯冲，避开两秒后爆开的蒲公英。','翅膀点亮花径的夜晚。'],
    ['vine','红线出现后跳过藤鞭。','总在高处替风车打结。'],
    ['cloudling','瞬移后留意两只云翼偶间的光束。','它们用光线缝合破开的云朵。'],
    ['sentinel','蓄力击穿旋转星盾。','只为听钟声才守在天门。'],
    ['whale',stages[7].tip,'一头悄悄学唱歌的蓝鲸。'],
    ['stag',stages[9].tip,'鹿角盛着山谷的第一滴露水。'],
    ['phoenix',stages[11].tip,'羽毛每燃尽一次，天空就多一缕晨光。']);
  function contents(save){
    const d=save.d;
    const journal=stages.map((s,i)=>({id:'d'+i,title:s.title,tag:pad(i),scene:i,open:!!d.normal[i],
      need:'通过普通第 '+(i+1)+' 关，写下这一页。',text:s.intro+'\n\n'+s.story}));
    journal.push({id:'wish',title:'完整心愿信',tag:icon('letter'),scene:0,open:!!d.normal[5],need:'集齐两半信纸，通过普通第 6 关后拆封。',
      text:'写给一起看日出的我们\n\n「往后的每一年，我都想和你一起看第一场日出。」\n\n「明早也行，记得叫我起床。」',from:'媛媛  &  dandan'});
    journal.push({id:'dawn',title:'晨钟与下一个 500 天',tag:icon('letter'),scene:11,open:!!d.normal[11],need:'通过普通第 12 关后拆封。',text:'第 502 天。钟响之后，我问你，下一个五百天要去哪里？\n\n你把海图翻过来，在空白的背面画了一间小屋。先回家吧，菜该熟了。',from:'媛媛 & dandan'});
    const mail=Object.entries(petPost).flatMap(([pet,letters])=>letters.map(([title,text],i)=>{
      const lv=i?5:3,name=StarSave.pets[pet].name;
      return {id:pet+lv,title,tag:icon(pet),short:name+' Lv.'+lv,pet,scene:[0,2,6,3][Object.keys(petPost).indexOf(pet)],
        open:save.petLevel(pet)>=lv,need:name+' 达到 Lv.'+lv+' 后寄出。',text,from:name};
    }));
    after.forEach(([title,text],i)=>{
      const scene=i*2+1,from=stages[scene].title;
      mail.push({id:'e'+scene,title,tag:icon('crown'),short:from,scene,kind:stages[scene].boss,open:!!d.eclipse[scene],
        need:'通过星蚀第 '+(scene+1)+' 关后寄出。',text,from});
    });
    const monsters=beasts.map(([kind,move,bio],i)=>({id:kind,kind,tag:icon(i>=3&&i<=5||i>=12?'crown':'spark'),title:names[kind],
      scene:[0,2,4,1,3,5,6,6,8,8,10,10,7,9,11][i],move,bio,open:true,kills:d.kills[kind]||0}));
    return {journal,mail,monsters};
  }
  const unseen=(save,page)=>page.open&&!save.d.readMail.includes(page.id);
  function hasNews(save){
    const {journal,mail}=contents(save);
    return Object.keys(names).some(id=>save.mastery(id).ready)||journal.some(page=>unseen(save,page))||mail.some(page=>unseen(save,page));
  }
  function pick(save,sections,[group,id]){
    const next=pages=>pages.find(p=>unseen(save,p));
    if(!Object.hasOwn(sections,group))group=next(sections.journal)?'journal':next(sections.mail)?'mail':'journal';
    const pages=sections[group];
    const page=pages.find(p=>p.id===id)||(group!=='monsters'&&next(pages))||pages.find(p=>p.open)||pages[0];
    return {group,pages,page};
  }
  function book(save,args){
    const sections=contents(save);
    const {group,pages,page}=pick(save,sections,args);
    const red=p=>group==='monsters'?save.mastery(p.id).ready:unseen(save,p);
    const tabs=Object.entries({journal:'旅行日记',mail:'远方来信',monsters:'魔物图鉴'}).map(([key,title])=>{
      const news=sections[key].some(p=>key==='monsters'?save.mastery(p.id).ready:unseen(save,p));
      return btn('book:'+key,title,(key===group?'on ':'')+(news?'wb-news':''));
    }).join('');
    const index=pages.map(p=>btn('book:'+group+':'+p.id,'<em>'+(p.open?p.tag:icon('lock'))+'</em>'+(p.short||p.title),
      'wb-index'+(p===page?' on':'')+(red(p)?' wb-news':''))).join('');
    const hero='<canvas class="wb-banner" width="320" height="94" data-panorama="'+page.scene+'" data-pet="'+(page.pet||'')+'" data-beast="'+(page.kind||'')+'" data-page="'+page.id+'"></canvas>';
    let article;
    if(!page.open){
      article='<div class="wb-locked">'+icon('letter')+'<h3>'+(page.short||page.title)+'</h3><p>'+page.need+'</p></div>';
    }else if(group==='monsters'){
      const m=save.mastery(page.id);
      const reward=[m.gold?'星愿币 +'+m.gold:'',m.cores?'晶核 +'+m.cores:'',m.seals?'徽印 +'+m.seals:'',m.lv===1?'破防 +12%':''].filter(Boolean).join(' · ');
      article=hero+'<h3>'+page.title+'　<small>击败 '+page.kills+' 次</small></h3><p>'+page.bio+'</p><p class="wb-move">'+page.move+'</p>'+
        '<p>熟练度 Lv.'+m.lv+(m.lv>=2?' · 破防 +12%':'')+(m.target?' · '+m.target+' 次奖励 '+reward:' · 已满级')+'</p>'+
        (m.target?btn('mastery:'+page.id,'领取熟练奖励','primary',!m.ready):'');
    }else{
      const next=page.id==='d5'?btn('book:journal:wish',icon('letter')+'拼好两半心愿信','primary'):'';
      article=hero+'<h3>'+page.title+'</h3><p>'+page.text+'</p>'+(page.from?'<div class="wb-sign">—— '+page.from+'</div>':next);
    }
    return {title:'星愿手账',ico:'letter',wide:true,body:'<div class="wb-tabs">'+tabs+'</div><div class="wb-spread"><div class="wb-indexes">'+index+'</div>'+
      '<article class="wb-page">'+article+'</article></div>'};
  }

  function paint(root,save){
    for(const el of root.querySelectorAll('canvas[data-suit]')){
      const ctx=el.getContext('2d');
      for(let id=0;id<2;id++)LoveSprites.draw(ctx,{id,x:id?56:20,y:53,dir:id?-1:1,level:+el.dataset.suit});
    }
    const el=root.querySelector('canvas[data-try]');
    if(el){
      const ctx=el.getContext('2d'),inHome=document.querySelector('#battle')?.dataset.scene==='home';
      const auto=inHome?9:stages[save.d.selected].outfit;
      const levels=el.dataset.try.split(',').map(s=>s==='-'?auto:+s);
      for(let i=0;i<18;i++)StarIcons.draw(ctx,'spark',7+(i*37)%142,5+(i*17)%55,i%3?5:8);
      for(let id=0;id<2;id++){
        const x=id?114:40;
        ctx.fillStyle='#c58fac';ctx.fillRect(x-25,74,50,6);
        ctx.fillStyle='#ffe1ac';ctx.fillRect(x-27,72,54,4);
        ctx.fillStyle='#ebac81';ctx.fillRect(x-20,73,40,2);
        LoveSprites.draw(ctx,{id,x,y:73,dir:id?-1:1,level:levels[id]});
      }
      StarIcons.draw(ctx,'bond',77,42,19);
    }
    const banner=root.querySelector('canvas[data-panorama]');
    if(!banner)return;
    const ctx=banner.getContext('2d');
    const {panorama,pet,beast,page}=banner.dataset;
    ctx.imageSmoothingEnabled=false;ctx.save();ctx.scale(.5,.5);ctx.translate(0,-73);
    StarSkies.draw(ctx,+panorama,1);ctx.restore();
    if(beast){
      const big=!!stages[+panorama].boss;
      ctx.save();ctx.translate(160,47);if(!big)ctx.scale(2,2);
      StarCreatures.draw(ctx,{kind:beast,t:1,dir:1});ctx.restore();
    }else{
      ctx.fillStyle='#421e40';ctx.fillRect(0,85,320,9);
      ctx.fillStyle='#ffcc92';ctx.fillRect(0,85,320,2);
      for(let x=2;x<320;x+=18){ctx.fillStyle='#98545b';ctx.fillRect(x,87,16,3)}
      for(let id=0;id<2;id++){
        const space=pet?43:page==='wish'?12:22;
        LoveSprites.draw(ctx,{id,x:160+(id?space:-space),y:85,dir:id?-1:1,level:save.d.outfits[id]??stages[+panorama].outfit,pose:page==='wish'?'hug':'idle'});
      }
      if(pet)StarHome.drawPet(ctx,pet,160,68,1,42);
      if(page==='wish')StarIcons.draw(ctx,'bond',160,21,24);
    }
  }
  function command(code,{save,show,toast,refresh}){
    const [cmd,arg,choice]=code.split(':');
    if(cmd==='mastery'){const note=save.claimMastery(arg);if(note)toast(note);refresh();show('book:monsters:'+arg,true);return true}
    if(cmd==='wardrobe'){show(code,choice!==undefined);return true}
    if(cmd==='wear'){
      const id=choice==='auto'?null:Number(choice);
      if(!['0','1','pair'].includes(arg)||!unlocked(save,id))return true;
      for(let i=0;i<2;i++)if(arg==='pair'||+arg===i)save.d.outfits[i]=id;
      save.write();refresh();show('wardrobe:'+arg,true);
      toast(id===null?'穿搭将随场景变化':'换上了「'+suits[id]+'」');return true;
    }
    if(cmd==='book'){
      const {group,page}=pick(save,contents(save),[arg,choice]);
      if(group!=='monsters'&&unseen(save,page)){
        save.d.readMail.push(page.id);save.write();refresh();
      }
      show('book:'+group+':'+page.id,!!arg);return true;
    }
    return false;
  }
  const build=(save,game,menu,params=[])=>menu==='wardrobe'?wardrobe(save,params):book(save,params);
  window.StarBook={build,paint,command,hasNews,unlocked};
})();
