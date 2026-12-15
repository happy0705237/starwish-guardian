'use strict';
// 试炼只在内存里保留三场的进度。主线选关、星数、奖励与试炼互相独立。
(() => {
  const bosses=[1,3,5],sets={classic:bosses,dawn:[7,9,11],both:[1,3,5,7,9,11]};
  const gifts={
    might:{name:'灼霞',icon:'fan',text:'普攻伤害提高 18%'},
    haste:{name:'飞羽',icon:'feather',text:'主动技能冷却缩短 20%'},
    heal:{name:'春回',icon:'bloom',text:'两人各回复 4 点生命，可救起搭档'}
  };
  const keyFor=({hard,solo})=>(hard?'eclipse':'normal')+(solo?'Solo':'Duo');
  const mode=({hard,solo})=>(hard?'星蚀':'普通')+' · '+(solo?'单人':'双人');
  const tiers=['未定级','铜','银','金','星耀'];
  function award(save,g,t){
    const d=save.d,key=t.key,old=d.trialTiers[key]||0;
    const limit=t.bosses.reduce((sum,i)=>sum+StarBattle.levelAt(i,t.options.hard).par,0);
    const ratio=t.total/limit;
    const tier=ratio<=.7&&!t.downs&&t.hits<=t.bosses.length?4:
      ratio<=.9&&!t.downs?3:ratio<=1.1?2:1;
    g.trialTier=tier;
    g.sealsEarned=({classic:6,dawn:8,both:18}[t.set])*(t.options.hard?1.5:1)+(tier>old?[0,8,12,18,28][tier]:0);
    d.seals+=g.sealsEarned;d.trialTiers[key]=Math.max(tier,old);
    g.wardUnlocked=save.unlockRune('vanguard_ward');
  }
  class Trial {
    constructor(save,set='classic'){
      if(!Object.hasOwn(sets,set)||set!=='classic'&&save.done<12)throw Error('请先通过普通第 12 关');
      this.set=set;this.bosses=sets[set];
      if(save.done<6)throw Error('请先通过普通第 6 关');
      this.options={...save.options(),meal:null,trialMode:true};
      this.key=keyFor(this.options)+(set==='classic'?'':set);this.times=[];this.blessings=[];this.hp=null;
      this.total=0;this.best=save.d.trialBest[this.key]||0;
      this.downs=0;this.hits=0;this.record=false;
    }
    get index(){return this.bosses[this.blessings.length]}
    get complete(){return this.times.length===this.bosses.length}
    next(emit,retry=false){
      if(this.complete||this.blessings.length!==this.times.length)throw Error('请先选择下一场的祝福');
      const g=new StarBattle.Battle(this.index,{...this.options,blessings:this.blessings.slice(),retry},emit);
      if(this.hp)g.team.forEach((h,i)=>{h.hp=Math.min(h.max,this.hp[i])});
      g.trial=this;
      return g;
    }
    choose(id){
      if(this.complete||this.times.length!==this.blessings.length+1||!Object.hasOwn(gifts,id))return false;
      this.blessings.push(id);
      if(id==='heal')this.hp=this.hp.map(hp=>hp+4);
      return true;
    }
    finish(g,save){
      if(!g.result||g.trial!==this||g.paid||g.index!==this.index)return;
      g.paid=true;
      this.total+=g.time;this.downs+=g.downs;this.hits+=g.hits;
      if(g.result==='win'){
        this.times.push(g.time);this.hp=g.team.map(h=>h.hp);
        if(this.complete){
          award(save,g,this);
          this.best=save.d.trialBest[this.key]||0;
          if(!this.best||this.total<this.best){
            this.record=true;this.best=this.total;save.d.trialBest[this.key]=this.total;
          }
        }
      }
      save.recordKills(g);save.write();
    }
  }
  window.StarTrial={Trial,tiers,award,bosses,sets,gifts,keyFor,mode};
})();
