'use strict';
(() => {
  const {items,stages,defaults}=StarBattle;
  const crops={
    berry:{name:'星海莓',sec:60,value:20,food:2,unlock:7},
    melon:{name:'晨光瓜',sec:150,value:41,food:4,unlock:9},
    carrot:{name:'胡萝卜',sec:35,value:12,food:1},
    tomato:{name:'番茄',sec:90,value:26,food:2},
    pumpkin:{name:'南瓜',sec:180,value:48,food:4}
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
    gear:defaults.map(v=>v.slice()),ranks:{},xp:0,gold:160,solo:true,autoAttack:false,legacyFan:false,sound:true,selected:0,hard:false,
    normal:[],eclipse:[],pet:'cat',petXP:{cat:0,bunny:0,fox:0,otter:0},bag:{carrot:1,tomato:0,pumpkin:0,berry:0,melon:0},
    plots:[{crop:'carrot',until:0},null,null],decor:[null,null,null],owned:[],
    claimed:[],harvests:0,feeds:0,upgrades:0,
    outfits:[null,null],readMail:[],kills:{},sky:'day',pats:{},meal:null,trialBest:{},
    visits:0,encounter:null,bottles:[],voucher:false,quickSeed:false,nightBest:{},badges:window.StarBadges?.fresh()??{}
  });
  function merge(saved){
    const base=fresh(),out={...base,...saved};
    for(const k of ['petXP','bag','kills','trialBest','nightBest','badges','pats','ranks']){
      const v=saved[k];
      if(v&&typeof v==='object'&&!Array.isArray(v))out[k]={...base[k],...v};
    }
    return out;
  }
  const xpMin=level=>(level-1)*(70+level*10);
  class Save {
    constructor(){
      this.d=fresh();this.canSave=true;
      try{
        const saved=JSON.parse(localStorage.getItem(key));
        if(saved&&saved.gear&&saved.normal&&saved.plots){
          this.d=merge(saved);
          if(!Object.hasOwn(saved,'autoAttack')&&saved.normal.length===1)this.d.legacyFan=true;
          this.d.autoAttack=saved.autoAttack===true;
        }
      }catch{this.canSave=false}
      this.write();
    }
    write(){
      try{localStorage.setItem(key,JSON.stringify(this.d));this.canSave=true}catch{this.canSave=false}
    }
    get rank(){
      let level=1;while(level<12&&this.d.xp>=xpMin(level+1))level++;
      return {level,progress:this.d.xp-xpMin(level),goal:level===12?0:xpMin(level+1)-xpMin(level)};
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
    unlocked(i){
      if(!stages[i]||this.d.hard&&this.done<(i>=6?12:6))return false;
      return i===0||this.d.hard&&i===6||!!this.records[i-1];
    }
    get page(){return this.d.selected>=6?6:0}
    pageStars(offset=this.page){return this.records.slice(offset,offset+6).reduce((a,r)=>a+(r?.stars||0),0)}
    focus(page){this.d.selected=page+Math.min(5,this.records.slice(page,page+6).filter(Boolean).length);this.write()}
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
        pet:{id:pet,lv:this.petLevel(pet)},decor:decor.slice(),outfits:outfits.slice(),meal};
    }
    bonus(i,first=!this.records[i],meal=this.d.meal){
      const boss=!!stages[i].boss,hard=this.d.hard;
      const factor=meal==='pudding'?1.25:1;
      return {gold:Math.round(factor*((boss?54:32)+(hard?18:0)+(first?60:0))),xp:Math.round(factor*((boss?45:25)+(hard?15:0)+(first?70:0)))};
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
      this.d.gold+=prize.gold;this.d.xp+=prize.xp;
      this.records[i]={stars:Math.max(g.starsWon,old?.stars||0),best:Math.min(g.time,old?.best||Infinity)};
      this.d.selected=i<11&&this.unlocked(i+1)?i+1:i;
      this.d.visits++;
      this.d.encounter=[null,'ship',null,'bottle'][this.d.visits%4];
      this.recordKills(g);
      this.write();
      return {...prize,first:!old,levelUp:this.rank.level>level};
    }
    upgrade(id){
      const item=items[id],rank=this.d.ranks[id]||0;
      if(!item||item.slot==null||!this.itemOpen(id)||rank>=3)return;
      const cost=(rank+1)*(this.d.voucher?35:70);
      if(this.d.gold<cost)return '金币不足，收菜卖出或完成委托可以赚金币';
      this.d.voucher=false;this.d.gold-=cost;this.d.ranks[id]=rank+1;this.d.upgrades++;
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
  window.StarSave={Save,crops,furniture,pets,milestones,key,meals,fresh,merge};
})();
