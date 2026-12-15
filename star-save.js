'use strict';
(() => {
  const {items,stages,defaults}=StarBattle;
  const crops={
    berry:{name:'星海莓',sec:60,value:14,food:2,unlock:7},
    melon:{name:'晨光瓜',sec:150,value:28,food:4,unlock:9},
    carrot:{name:'胡萝卜',sec:35,value:8,food:1},
    tomato:{name:'番茄',sec:90,value:18,food:2},
    pumpkin:{name:'南瓜',sec:180,value:34,food:4}
  };
  const furniture={
    chime:['珊瑚贝壳铃',240,'全队蓄力速度 +10%'],arch:['樱花观星拱门',280,'全队冲刺冷却 −12%'],
    lamp:['萤火灯笼',65,'拾星同心额外 +10'],flowers:['风铃花架',85,'浇水减时 45%'],swing:['藤蔓秋千',120,'救援只需 0.8 秒'],
    tent:['露营小帐',150,'拥抱额外回血 1 点'],fountain:['月泉喷池',180,'技能和宠物冷却 −8%'],statue:['星愿雕像',220,'首领破防效率 +15%']
  };
  const meals={
    berrypie:{name:'海盐莓果派',cost:{berry:2},text:'冲刺冷却缩短 22%，冲刺保护延长到 0.21 秒。'},
    souffle:{name:'云朵舒芙蕾',cost:{melon:1,berry:1},text:'全部武器蓄力时间缩短 25%。'},
    soup:{name:'胡萝卜汤',cost:{carrot:2},text:'两人生命上限各增加 1 点。'},
    pie:{name:'番茄派',cost:{tomato:2},text:'两人普攻伤害提高 12%。'},
    pudding:{name:'南瓜布丁',cost:{pumpkin:1},text:'本关胜利的金币与经验增加 25%。'},
    bento:{name:'星愿便当',cost:{carrot:1,tomato:1,pumpkin:1},text:'全队首次受到致命伤时保留 1 点生命。'}
  };
  const pets={
    cat:{name:'橘子',unlock:0,skill:'猫爪追击',text:lv=>'每 7 秒扑向敌人，造成 '+(15+lv*5)+' 点伤害。'},
    bunny:{name:'糯米',unlock:2,skill:'绒绒治愈',text:lv=>'给血量比例最低的伙伴回复 '+(lv>=4?2:1)+' 点生命，冷却 '+(15-lv)+' 秒。'},
    fox:{name:'冰糖',unlock:4,skill:'蓝焰凝霜',text:lv=>'每 '+(15-lv)+' 秒冻结敌人与敌方招式 '+(.6+lv*.15).toFixed(2)+' 秒。'},
    otter:{name:'浪花',unlock:8,skill:'水泡护航',text:lv=>'每 8 秒发射追敌水泡，造成 '+(18+6*lv)+' 点伤害，保护生命比例最低的伙伴 1 秒。'}
  };
  const milestones=[0,3,8,16,28];
  const key='starwish.rpg.2';
  const fresh=()=>({
    gear:defaults.map(v=>v.slice()),ranks:{},xp:0,gold:100,solo:true,autoAttack:false,legacyFan:false,sound:true,selected:0,hard:false,
    normal:[],eclipse:[],pet:'cat',petXP:{cat:0,bunny:0,fox:0,otter:0},bag:{carrot:1,tomato:0,pumpkin:0,berry:0,melon:0},
    plots:[{crop:'carrot',until:0},null,null],decor:[null,null,null],owned:[],
    claimed:[],harvests:0,feeds:0,upgrades:0,
    outfits:[null,null],readMail:[],kills:{},sky:'day',pats:{},meal:null,trialBest:{},
    visits:0,encounter:null,bottles:[],voucher:false,quickSeed:false,nightBest:{},badges:window.StarBadges?.fresh()??{},
    cores:0,dust:0,seals:0,starClaimed:{},contracts:[],maxHeat:0,heatClaimed:[],runes:[],runeEquip:[null,null],
    nightUpgrades:{reroll:0,vitality:0,fortune:0,aegis:0},nightMilestones:[],trialTiers:{},trialShop:[],bestiaryClaimed:{}
  });
  function merge(saved){
    const base=fresh(),out={...base,...saved};
    for(const k of ['petXP','bag','kills','trialBest','nightBest','badges','pats','ranks','starClaimed','nightUpgrades','trialTiers','bestiaryClaimed']){
      const v=saved[k];
      if(v&&typeof v==='object'&&!Array.isArray(v))out[k]={...base[k],...v};
    }
    // 旧联机档可能把游标移到了跨图战绩的下一关。只修复这种游标，所有战绩原样保留。
    const {selected:i,normal,eclipse,hard}=out;
    if(Number.isInteger(i)&&i>0&&i<12&&Array.isArray(normal)&&Array.isArray(eclipse)){
      const records=hard?eclipse:normal;
      if(records[i-1]&&records.slice(0,i).includes(null)){
        const view=Object.create(Save.prototype);view.d=out;
        if(!view.unlocked(i))out.selected=view.nextStage(i>=6&&view.unlocked(6)?6:0);
      }
    }
    return out;
  }
  const xpMin=level=>(level-1)*(85+level*15);
  const rates={B:1,A:1.15,S:1.3,SS:1.5};
  const heatRewards={2:[3,80],4:[5,120],6:[5,0,'孤注破阵'],8:[8,0,'星蚀誓约'],10:[10,200],12:[15,0,'破晓星冠']};
  const shop={vanguard_ward:[25,'晨曦庇佑'],bond_spark:[30,'双心余烬'],cores:[15,'星蚀晶核 ×2'],crown:[60,'破晓星冠']};
  const talents={reroll:['星象重演','每次靠岸可刷新祝福 1 次'],vitality:['远航暖茶','生命上限 +1'],fortune:['丰盈星潮','航段星尘与金币 +15%'],aegis:['启航护幕','每段开场护盾 +2.5 秒']};
  class Save {
    get heat(){return this.done>=6?this.d.contracts.length*2:0}
    toggleContract(id){
      if(this.done<6||!Object.hasOwn(StarBattle.contracts,id))return;
      const a=this.d.contracts;
      if(a.includes(id))a.splice(a.indexOf(id),1);else a.push(id);
      this.write();
    }
    unlockRune(id){
      if(!Object.hasOwn(StarBattle.runes,id)||this.d.runes.includes(id))return false;
      this.d.runes.push(id);return true;
    }
    claimHeat(n){
      const d=this.d,prize=heatRewards[n];
      if(!prize||!Number.isInteger(n)||d.maxHeat<n||d.heatClaimed.includes(n))return;
      d.heatClaimed.push(n);d.cores+=prize[0];d.gold+=prize[1];
      if(n===6)this.unlockRune('glass_breaker');
      this.write();return '热度 '+n+' 奖励已领取';
    }
    redeemed(id){
      return this.d.trialShop.includes(id)||this.d.runes.includes(id)||id==='crown'&&this.d.heatClaimed.includes(12);
    }
    exchange(id){
      const d=this.d;
      if(this.done<6||!Object.hasOwn(shop,id)||this.redeemed(id)||d.seals<shop[id][0])return;
      d.seals-=shop[id][0];
      if(id==='cores')d.cores+=2;
      else {d.trialShop.push(id);this.unlockRune(id)}
      this.write();return '已兑换 '+shop[id][1];
    }
    workshop(id){
      const d=this.d,rune=id==='evade_bolt';
      if(this.done<6||(rune?d.runes.includes(id):!Object.hasOwn(talents,id)))return;
      const cost=rune?45:[25,55,100][d.nightUpgrades[id]];
      if(!cost||d.dust<cost)return;
      d.dust-=cost;
      if(rune)this.unlockRune(id);else d.nightUpgrades[id]++;
      this.write();return rune?'星闪追光已解锁':'星图天赋升级成功';
    }
    mastery(id){
      const boss=stages.some(s=>s.boss===id),lv=this.d.bestiaryClaimed[id]||0;
      const target=(boss?[2,5,10]:[10,30,60])[lv],ready=!!target&&this.d.kills[id]>=target;
      const [gold,cores,seals]=[[boss?50:30,0,0],[0,boss?2:1,0],[0,boss?3:2,boss?10:0]][lv]||[0,0,0];
      return {lv,target,ready,gold,cores,seals};
    }
    claimMastery(id){
      const {lv,ready,gold,cores,seals}=this.mastery(id);
      if(!Object.hasOwn(StarBattle.names,id)||!ready)return;
      const d=this.d;d.bestiaryClaimed[id]=lv+1;d.gold+=gold;d.cores+=cores;d.seals+=seals;this.write();
      return StarBattle.names[id]+' 熟练度 Lv.'+(lv+1);
    }
    price(id){
      const rank=this.d.ranks[id]||0;
      return {gold:([70,140,160,240][rank]||0)*(this.d.voucher?.5:1),cores:[0,0,3,6][rank]||0};
    }
    constructor(){
      this.d=fresh();this.canSave=true;
      try{
        const saved=JSON.parse(localStorage.getItem(key));
        if(saved&&saved.gear&&saved.normal&&saved.plots){
          this.d=merge(saved);
          if(!Object.hasOwn(saved,'autoAttack')&&this.done===1)this.d.legacyFan=true;
          this.d.autoAttack=saved.autoAttack===true;
        }
      }catch{this.canSave=false}
      this.write();
    }
    write(){
      try{localStorage.setItem(key,JSON.stringify(this.d));this.canSave=true}catch{this.canSave=false}
    }
    get rank(){
      let level=1;while(level<15&&this.d.xp>=xpMin(level+1))level++;
      return {level,progress:this.d.xp-xpMin(level),goal:level===15?0:xpMin(level+1)-xpMin(level)};
    }
    get done(){return this.d.normal.filter(Boolean).length}
    get eclipseDone(){return this.d.eclipse.filter(Boolean).length}
    itemOpen(id){return id==='fan'&&this.d.legacyFan&&this.done===1||StarBattle.itemOpen(id,this.done,this.d.eclipse.slice(0,6).filter(Boolean).length)}
    action(kind,id){
      const note=window.StarBadges?.action(this,kind,id);
      this.write();return note?'　★ '+note:'';
    }
    get records(){return this.d.hard?this.d.eclipse:this.d.normal}
    get stars(){return this.records.reduce((v,r)=>v+(r?.stars||0),0)}
    get cozy(){return this.d.decor.filter(Boolean).length}
    // 联机可提前留下战绩。解锁卷章看对应普通关卡是否齐全，不以数组长度代替进度。
    hardOpen(i){
      const need=i>=6?12:6;
      return this.d.normal.slice(0,need).filter(Boolean).length===need;
    }
    unlocked(i,hard=this.d.hard){
      if(!stages[i]||hard&&!this.hardOpen(i)||i>=6&&!this.hardOpen(0))return false;
      const page=i>=6?6:0,records=hard?this.d.eclipse:this.d.normal;
      return records.slice(page,i).filter(Boolean).length===i-page;
    }
    nextStage(page,hard=this.d.hard){
      let i=page;
      while(i<page+5&&(hard?this.d.eclipse:this.d.normal)[i])i++;
      return i;
    }
    get page(){return this.d.selected>=6?6:0}
    pageStars(offset=this.page){return this.records.slice(offset,offset+6).reduce((a,r)=>a+(r?.stars||0),0)}
    focus(page){this.d.selected=this.nextStage(page);this.write()}
    trade(id){
      const d=this.d;
      if(d.encounter==='bottle'&&id==='read'){
        const n=Math.floor(d.visits/4)%3;
        if(!d.bottles.includes(n))d.bottles.push(n);
        d.gold+=18;
      }else if(d.encounter==='ship'){
        if(id==='coupon'&&!d.voucher&&d.gold>=16){d.gold-=16;d.voucher=true}
        else if(id==='seed'&&!d.quickSeed&&d.gold>=4){d.gold-=4;d.quickSeed=true}
        else if(id==='lunch'&&!d.meal&&d.bag.carrot>=2){d.bag.carrot-=2;d.meal='bento'}
        else return false;
      }else return false;
      d.encounter=null;this.write();return true;
    }
    petLevel(id){return milestones.filter(n=>this.d.petXP[id]>=n).length}
    options(){
      const {solo,gear,hard,ranks,pet,decor,outfits,meal}=this.d;
      return {solo,autoAttack:this.d.autoAttack,gear,hard,ranks:{...ranks},enhanced:this.done>=5,level:this.rank.level,cozy:this.cozy,
        contracts:this.done>=6?this.d.contracts.slice():[],runes:this.d.runeEquip.slice(),
        bestiaryMastery:Object.keys(this.d.bestiaryClaimed).filter(k=>this.d.bestiaryClaimed[k]>=2),
        pet:{id:pet,lv:this.petLevel(pet)},decor:decor.slice(),outfits:outfits.slice(),meal};
    }
    bonus(i,first=!this.records[i],meal=this.d.contracts.includes('scarce')?null:this.d.meal){
      const boss=!!stages[i].boss,hard=this.d.hard;
      const factor=meal==='pudding'?1.25:1;
      return {gold:Math.round(factor*((boss?54:32)+(hard?18:0)+(first?60:0))),xp:Math.round(factor*((boss?45:25)+(hard?15:0)+(first?70:0)))};
    }
    consolation(g){
      if(g.paid||g.result!=='loss'||g.time<3||g.endless||g.trial)return;
      g.paid=true;
      const e=g.enemies?.[0],remaining=g.enemies||[],hp=remaining.reduce((n,m)=>n+m.hp,0),max=g.waveMax||remaining.reduce((n,m)=>n+m.max,0);
      const ratio=Math.min(.5,Math.max(.2,g.lossRatio??(g.level.boss?(e?1-e.hp/e.max:0):((g.act||0)+1-(max?hp/max:0))/3)));
      g.lossRatio=ratio;
      const base=this.bonus(g.index,false,g.meal||null);
      const gold=Math.round(base.gold*ratio),xp=Math.round(base.xp*ratio);
      this.d.gold+=gold;this.d.xp+=xp;this.write();return g.consolation={gold,xp};
    }
    recordKills(g){
      if(g.counted)return;
      g.counted=true;
      for(const [id,n] of Object.entries(g.report?.kills||{})){
        if(n>0)this.d.kills[id]=(this.d.kills[id]||0)+n;
      }
      if(g.report)g.milestone=window.StarBadges?.record(this,g)||'';
    }
    reward(g){
      if(g.result!=='win'||g.paid)return;
      g.paid=true;
      const i=g.index,old=this.records[i];
      const prize=this.bonus(i,!old,g.meal??null),level=this.rank.level;
      const d=this.d,heat=g.heat||0,rate=rates[g.grade]||1,hard=d.hard,boss=!!stages[i].boss;
      const key=(hard?'e':'n')+i;
      let mask=d.starClaimed[key]||0,cores=Math.floor(heat/2),extra=0;
      const boxes=[],unlocks=[];
      for(let n=1;n<=g.starsWon;n++){
        const bit=1<<(n-1);if(mask&bit)continue;
        mask|=bit;boxes.push(n);
        if(hard)cores+=n===3?(boss?3:2):1;
        else if(n===3)cores+=boss?2:1;
        else if(n===1)extra+=20;
        else {extra+=30;d.bag[i>=6?'berry':'tomato']++}
      }
      if(mask)d.starClaimed[key]=mask;
      d.maxHeat=Math.max(d.maxHeat,heat);
      if(hard){
        const rune={7:'air_double',9:'mirror_surge'}[i];
        if(rune&&this.unlockRune(rune))unlocks.push(StarBattle.runes[rune][0]);
        if(i===11&&!old)cores+=5;
      }
      const outfit=(hard?{6:'深海星纱',11:'炽凤羽衣'}:{7:'汐湾水手',11:'晨钟礼服'})[i];
      if(!old&&outfit)unlocks.push(outfit);
      prize.gold=Math.round(prize.gold*rate*(1+heat*.10))+extra;
      prize.xp=Math.round(prize.xp*rate*(1+heat*.10));
      Object.assign(prize,{cores,boxes,unlocks,rate,heat});
      g.coresEarned=cores;d.cores+=cores;
      d.gold+=prize.gold;d.xp+=prize.xp;
      // 显式 null 可保证内存、本地 JSON 和 SW2 往返一致，跨图成绩不跳过本地前置关。
      while(this.records.length<i)this.records.push(null);
      this.records[i]={stars:Math.max(g.starsWon,old?.stars||0),best:Math.min(g.time,old?.best||Infinity)};
      if(this.unlocked(i))this.d.selected=i<11&&this.unlocked(i+1)?i+1:i;
      this.d.visits++;
      this.d.encounter=[null,'ship',null,'bottle'][this.d.visits%4];
      this.recordKills(g);
      this.write();
      return {...prize,first:!old,levelUp:this.rank.level>level};
    }
    upgrade(id){
      const item=items[id],rank=this.d.ranks[id]||0;
      if(!item||item.slot==null||!this.itemOpen(id)||rank>=4)return;
      const {gold:cost,cores}=this.price(id);
      if(this.d.gold<cost)return '金币不足，收菜卖出或完成委托可以赚金币';
      if(this.d.cores<cores)return '星蚀晶核不足，挑战三星或星辉契约';
      this.d.cores-=cores;this.d.voucher=false;this.d.gold-=cost;this.d.ranks[id]=rank+1;this.d.upgrades++;
      return item.name+' 已强化到 +'+(rank+1)+this.action('upgrade',id);
    }
    plant(i,crop){
      if(this.d.plots[i]||!crops[crop]||this.done<crops[crop].unlock)return;
      this.d.plots[i]={crop,until:Date.now()+(this.d.quickSeed?500:1000)*crops[crop].sec};this.d.quickSeed=false;this.write();
    }
    plot(i){
      const p=this.d.plots[i];if(!p)return null;
      const sec=Math.max(0,Math.ceil((p.until-Date.now())/1000));
      return {...p,sec,stage:sec===0?2:sec<=crops[p.crop].sec*.6?1:0};
    }
    water(i){
      const p=this.d.plots[i];if(!p||p.watered||!this.plot(i).sec)return;
      p.watered=true;p.until-=Math.ceil(crops[p.crop].sec*this.waterRate)*1000;return this.action('water',p.crop);
    }
    get waterRate(){return this.d.decor.includes('flowers')?.45:.30}
    harvest(i){
      const p=this.plot(i);if(p?.stage!==2)return;
      this.d.bag[p.crop]++;this.d.plots[i]=null;this.d.harvests++;
      return crops[p.crop].name+' +1'+this.action('harvest',p.crop);
    }
    sell(crop){
      if(!this.d.bag[crop])return;
      this.d.bag[crop]--;this.d.gold+=crops[crop].value;this.write();
      return '金币 +'+crops[crop].value;
    }
    feed(id,crop){
      if(!this.d.bag[crop]||pets[id].unlock>this.done||this.petLevel(id)>=5)return;
      const lv=this.petLevel(id);
      this.d.petXP[id]=Math.min(28,this.d.petXP[id]+crops[crop].food);
      this.d.bag[crop]--;this.d.feeds++;
      return pets[id].name+(lv<this.petLevel(id)?' 升到 Lv.'+this.petLevel(id)+' 了！':' 亲密度 +'+crops[crop].food)+this.action('feed',id);
    }
    pat(id){
      if(!pets[id]||this.done<pets[id].unlock)return;
      const now=Date.now(),name=pets[id].name,lv=this.petLevel(id);
      if(lv>=5)return name+' 眯起眼，蹭了蹭你的手。';
      const wait=Math.ceil(((this.d.pats[id]||0)-now)/1000);
      if(wait>0)return name+' 很开心！再过 '+wait+' 秒可增加亲密度';
      this.d.pats[id]=now+60000;this.d.petXP[id]++;
      return name+' 亲密度 +1'+(lv<this.petLevel(id)?'　升到 Lv.'+this.petLevel(id)+'！':'')+this.action('pat',id);
    }
    canCook(id){
      return !this.d.meal&&!!meals[id]&&Object.entries(meals[id].cost).every(([k,n])=>this.d.bag[k]>=n);
    }
    cook(id){
      if(!this.canCook(id))return;
      for(const [k,n] of Object.entries(meals[id].cost))this.d.bag[k]-=n;
      this.d.meal=id;return '已装好'+meals[id].name+'，下次主线开战生效'+this.action('cook',id);
    }
    unpack(){
      if(!this.d.meal)return;
      for(const [k,n] of Object.entries(meals[this.d.meal].cost))this.d.bag[k]+=n;
      this.d.meal=null;this.write();return '食材已放回仓库';
    }
    useMeal(){
      if(this.heat&&this.d.contracts.includes('scarce'))return null;
      const meal=this.d.meal;
      if(meal){this.d.meal=null;this.write()}
      return meal;
    }
    place(i,item){
      const {owned,decor}=this.d;
      if(item&&!owned.includes(item)){
        if(!furniture[item]||this.d.gold<furniture[item][1])return false;
        this.d.gold-=furniture[item][1];owned.push(item);
      }
      const at=item?decor.indexOf(item):-1;
      if(at!==-1)decor[at]=decor[i];
      decor[i]=item||null;
      if(item)this.action('place',item);else this.write();
      return true;
    }
    get quests(){
      const d=this.d;
      return [
        ['第一篮菜','收获作物',d.harvests,1,30],['并肩出发','通过普通关卡',this.done,1,40],
        ['亲密伙伴','给宠物喂食',d.feeds,3,55],['小屋焕新','同时摆放装饰',this.cozy,3,90],
        ['锻造学徒','强化装备或技能',d.upgrades,3,95],['霜夜钟声','通过普通关卡',this.done,4,120],
        ['心愿归来','拿到普通关卡星星',d.normal.reduce((n,r)=>n+(r?.stars||0),0),15,150],
        ['长夜破晓','通过星蚀关卡',d.eclipse.filter(Boolean).length,6,300],
        ['灯塔微光','通过普通关卡',this.done,8,135],['春风有信','通过普通关卡',this.done,10,175],
        ['晨钟齐鸣','通过普通关卡',this.done,12,240],['环岛夜航','通过第二卷星蚀关卡',d.eclipse.slice(6).filter(Boolean).length,6,350]
      ].map(([title,label,value,target,gold],i)=>({title,label,value,target,gold,claimed:d.claimed.includes(i),ready:value>=target&&!d.claimed.includes(i)}));
    }
    claim(i){
      const q=this.quests[i];if(!q?.ready)return;
      this.d.claimed.push(i);this.d.gold+=q.gold;this.write();return '委托完成，金币 +'+q.gold;
    }
  }
  window.StarSave={Save,shop,talents,heatRewards,crops,furniture,pets,milestones,key,meals,fresh,merge};
})();
