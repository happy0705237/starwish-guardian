'use strict';
// 每两波组成一段航程。星图编号和段数唯一决定敌群、气象、目标与祝福，和画面的随机粒子无关。
(() => {
  const {Battle,levelAt}=StarBattle;
  const {keyFor}=StarTrial;
  const relics={
    fire:{name:'流火尾羽',icon:'fan',text:'普攻伤害提高 16%。',cap:6},
    rain:{name:'骤雨弦',icon:'wand',text:'普攻间隔缩短 12%。',cap:4},
    tide:{name:'回潮声',icon:'bell',text:'每次拥抱额外回复 1 点，护盾延长 0.8 秒。',cap:3},
    mint:{name:'薄荷星糖',icon:'bloom',text:'两人立即恢复 5 点生命，能救起搭档。',cap:Infinity},
    wing:{name:'纸鹤的风',icon:'feather',text:'主动技能冷却缩短 18%。',cap:4},
    ember:{name:'日落余温',icon:'scarf',text:'两人生命上限增加 2 点，同时恢复 2 点。',cap:4},
    comet:{name:'拾光口袋',icon:'spark',text:'拾星时两人各回复 1 点，额外获得 10 同心。',cap:3},
    frost:{name:'冰河回响',icon:'freeze',text:'每波敌人初登场时冻结 1.5 秒。',cap:2},
    paw:{name:'猫爪节拍',icon:'cat',text:'出战宠物的行动间隔缩短 22%。',cap:3},
    ward:{name:'月影替身',icon:'pendant',text:'为全队储存一次致命保护，触发时停留在 1 点生命。',cap:1},
    heart:{name:'两颗流星',icon:'bond',text:'漂亮闪避额外获得 14 同心，并缩短两人技能冷却 1 秒。',cap:3},
    break:{name:'破晓钟',icon:'crown',text:'首领破防效率提高 35%，破防后眩晕额外延长 0.6 秒。',cap:3}
  };
  const weather={
    calm:['晴夜','拾取金星并清空敌人，留意下一波的浮台。'],
    rain:['坠星雨','地面会浮现红色标记，星火落地前跑开或跳上浮台。'],
    hush:['长风','敌人的出招间隔缩短。时停可以帮你们争取时间。'],
    frost:['霜灯','每波出现一枚蓝色霜灯，触碰它会冻结全场敌人 2 秒。'],
    mist:['双月','每波多一位陪伴的夜灯灵。集中火力，别让它第二次施法。']
  };
  function generator(seed){
    let v=seed|0;
    return n=>{v=(Math.imul(v,1664525)+1013904223)>>>0;return Math.floor(v/4294967296*n)};
  }
  function sector(seed,segment,hard){
    const rand=generator(Math.imul(seed+segment*397,2654435761));
    const chief=segment%3===2;
    const index=chief?(Math.floor(segment/3)%6)*2+1:((segment+seed)%6)*2;
    const base=levelAt(index,hard);
    const climate=chief?'calm':segment===0?'frost':['rain','hush','frost','mist'][rand(4)];
    const kinds=['bat','snow','wisp','jelly','crab','bee','vine','cloudling','sentinel'];
    const waves=Array.from({length:2},(_,j)=>{
      if(chief&&j)return [base.boss];
      const size=2+Number(segment>0||j>0);
      const enemies=Array.from({length:size},(_,i)=>kinds[(rand(segment>2?9:segment?3:2)+i)%kinds.length]);
      if(climate==='mist')enemies.push('wisp');
      return enemies;
    });
    const first=rand(3);
    // 首领前的金星落在外侧浮台，星蚀龙巢的高台留给对付冰浪。
    const route=chief?[rand(2)*(base.plats.length-1),null]:[first,(first+1+rand(2))%3];
    return {index,climate,chief,base,waves,route};
  }
  class NightBattle extends Battle{
    constructor(run,emit,retry){
      const chart=sector(run.seed,run.segment,run.options.hard);
      super(chart.index,{...run.options,retry,night:true},emit);
      this.endless=run;this.chart=chart;this.baseRound=run.segment*2;
      this.scene={traits:chart.index===6?['movingPlat','tide']:chart.index===8?['breeze']:chart.index===10?['phasePlat']:[]};
      this.platforms.forEach((p,k)=>Object.assign(p,{k,bx:p.x,by:p.y}));
      this.waveNo=0;this.firstTime=0;this.totalStart=run.total;
      this.level={...chart.base,waves:chart.waves,route:chart.route,boss:null};
      const r=this.talents={...run.talents};
      for(const h of this.team){
        h.max+=2*(r.ember||0)+run.upgrades.vitality;
        h.shield=2.5*run.upgrades.aegis;
        h.hp=run.hp?Math.min(h.max,run.hp[h.id]):h.max;
        if(run.guard)h.shield=8;
        h.nightWard=true;
        h.power*=1+.16*(r.fire||0);
        h.cooldown*=.82**(r.wing||0);
      }
      this.extraHeal+=r.tide||0;this.starGain+=10*(r.comet||0);
      this.staggerRate*=1+.35*(r.break||0);
      this.teamCdRate=this.cdRate;
      this.petWait*=.78**(r.paw||0);this.cdRate*=.78**(r.paw||0);
      this.bento=!!r.ward;
      this.charge=Math.min(100,Math.max(this.charge,run.charge));
      this.spawn();
    }
    get round(){return this.baseRound+this.waveNo}
    spawn(){
      if(!this.endless){super.spawn();return}
      const {chief,base,climate}=this.chart;
      const boss=chief&&this.waveNo===1;
      this.level.boss=boss?base.boss:null;
      this.level.hp=boss?base.hp:null;
      this.level.tip=boss?base.tip:weather[climate][1];
      this.shower=null;this.stormClock=3.7;this.lantern=null;
      super.spawn();
      if(this.pickup)this.pickup.platform=this.platforms[this.level.route[this.waveNo-1]];
      const mult=boss?.82+.028*this.baseRound:.95+.061*this.baseRound;
      for(const e of this.enemies){
        if(e.k===3)Object.assign(e,{x:181,bx:181,y:121,by:121,wait:2.32});
        e.max=e.hp=Math.max(1,Math.round(e.max*mult));e.limit=Math.round(e.max*(boss?.34:.31));
        // 起手错开，便于判断每一发预警属于哪个敌人。
        if(!boss)e.wait=.94+e.k*.67;
      }
      this.freeze=0;if(this.talents.frost)this.freezeFor(1.5*this.talents.frost);
      if(climate==='frost'){
        const p=this.platforms[this.pickup.x>320?0:2];
        this.lantern={x:p.x+p.w/2,y:p.y-23};
      }
      if(boss)this.emit('note',base.title+' · '+base.tip.split('。')[0]);
    }
    shoot(h,mode){
      super.shoot(h,mode);
      if(h.reload>0)h.reload*=.88**(this.talents.rain||0);
    }
    recover(e){
      super.recover(e);
      e.wait*=Math.max(.54,1-.012*this.baseRound)*(this.chart.climate==='hush'?.69:1);
    }
    bond(){
      const before=this.report.hugs;
      super.bond();
      if(before!==this.report.hugs)for(const h of this.team)h.shield+=.8*(this.talents.tide||0);
    }
    dodge(h,attack){
      const n=this.report.dodges[h.id];
      super.dodge(h,attack);
      if(n!==this.report.dodges[h.id]&&this.talents.heart){
        this.gain(14*this.talents.heart);
        for(const p of this.team)p.cd=Math.max(0,p.cd-this.talents.heart);
      }
    }
    hit(e,...args){
      const was=e.stun;
      super.hit(e,...args);
      if(!was&&e.stun>0)e.stun+=.6*(this.talents.break||0);
    }
    step(dt,keys,bond){
      if(this.result)return;
      const before=this.pickup;
      super.step(dt,keys,bond);
      if(this.waveNo===1&&!this.firstTime&&!this.enemies.length&&!this.pickup)this.firstTime=this.time;
      if(before&&!this.pickup&&this.talents.comet){
        for(const p of this.living)this.heal(p,this.talents.comet);
      }
      if(!this.started||this.result||this.shift||!this.enemies.length)return;
      if(this.lantern&&this.living.some(h=>Math.hypot(h.x-this.lantern.x,h.y-21-this.lantern.y)<32)){
        this.freezeFor(2);this.emit('freeze',this.lantern);this.lantern=null;
      }
      if(this.barrier||this.enemies[0]?.action?.type==='moon'){
        this.shower=null;this.stormClock=3.7;return;
      }
      if(this.freeze||this.round<12&&this.chart.climate!=='rain')return;
      if(this.shower){
        const a=this.shower;a.left-=dt;
        if(a.left<=.25)for(const h of this.living)if(h.y>265&&Math.abs(h.x-a.x)<36&&!h.inv&&!h.shield)a.risk|=1<<h.id;
        if(a.left<=0){
          for(const h of this.living){
            if(h.y>265&&Math.abs(h.x-a.x)<36)this.contact(h,a,this.round>=18?3:2);
            else if(a.risk&1<<h.id)this.dodge(h,a);
          }
          this.emit('meteor',{x:a.x,y:287});this.shower=null;this.stormClock=Math.max(2.6,4.2-this.round*.048);
          if(!this.living.length)this.finish('loss');
        }
      }else if((this.stormClock-=dt)<=0){
        const target=this.living[Math.floor(this.time/5)%this.living.length];
        this.shower={x:target.x,left:1.1,risk:0,resolved:0};this.emit('note','坠星雨 · 离开地面红圈');
      }
    }
  }
  function award(save,g,r,win){
    const d=save.d,rate=1+.15*d.nightUpgrades.fortune,boss=!!g.level.boss;
    g.dustEarned=win?Math.round((6+r.segment*3+(boss?12:0))*(g.hard?1.4:1)*rate):0;
    g.gold=win?Math.round((12+(g.hard?6:0)+(boss?20:0))*rate):0;
    g.coresEarned=0;g.milestones=[];
    for(const [wave,dust,cores] of [[5,20,1],[10,40,2],[15,70,3],[20,120,5]]){
      if(r.cleared<wave||d.nightMilestones.includes(wave))continue;
      d.nightMilestones.push(wave);g.milestones.push(wave);
      g.dustEarned+=dust;g.coresEarned+=cores;
    }
    d.dust+=g.dustEarned;d.cores+=g.coresEarned;d.gold+=g.gold;
    r.coins+=g.gold;
  }
  class Run{
    constructor(save,seed=1000+Math.floor(Math.random()*9000)){
      if(save.done<6)throw Error('通过普通第 6 关开启无尽星夜');
      this.upgrades={reroll:0,vitality:0,aegis:0,fortune:0,...save.d.nightUpgrades};
      this.refreshes=0;
      this.seed=seed;this.options={...save.options(),meal:null};
      this.key=keyFor(this.options);this.segment=0;this.hp=null;this.charge=0;
      this.total=0;this.talents={};this.choices=[];this.coins=0;this.hugs=0;this.cleared=0;
      this.finished=false;this.active=null;
    }
    next(emit,retry=false){
      if(this.finished||this.choices.length||this.active)throw Error('不能重复出发');
      return this.active=new NightBattle(this,emit,retry);
    }
    reroll(){
      if(!this.choices.length||this.refreshes>=this.upgrades.reroll)return false;
      const last=this.choices.join();this.refreshes++;
      this.choices=this.draw();
      if(last===this.choices.join())this.choices.push(this.choices.shift());
      return true;
    }
    draw(){
      const rand=generator(this.seed*137+this.segment*9749+this.refreshes*3877);
      const keys=Object.keys(relics).filter(k=>(this.talents[k]||0)<relics[k].cap);
      const deal=[];
      if(this.hp.some(v=>v<=3))deal.push('mint');
      while(deal.length<3&&keys.length){
        const id=keys.splice(rand(keys.length),1)[0];
        if(!deal.includes(id))deal.push(id);
      }
      // 极长对局中数值祝福会全部满级，保留一组可重复领取的补给。
      for(const id of ['mint','flare','shield'])if(deal.length<3&&!deal.includes(id))deal.push(id);
      return deal;
    }
    choose(id){
      if(!this.choices.includes(id)||this.finished)return false;
      this.choices=[];this.segment++;
      if(id==='mint'||id==='ember')this.hp=this.hp.map(v=>v+(id==='mint'?5:2));
      if(id==='flare')this.charge=100;
      if(id==='shield')this.guard=true;
      if(!['mint','flare','shield'].includes(id))this.talents[id]=(this.talents[id]||0)+1;
      return true;
    }
    finish(g,save){
      if(!g.result||g.paid||g!==this.active)return;
      g.paid=true;this.active=null;
      const win=g.result==='win';
      this.cleared=g.round-Number(!win);
      const ms=Math.round(1000*(this.total+(win?g.time:g.firstTime)));
      this.total+=g.time;this.hugs+=g.report.hugs;
      const old=save.d.nightBest[this.key];
      g.newRecord=this.cleared>0&&(!old||old.waves<this.cleared||old.waves===this.cleared&&old.ms>ms);
      if(g.newRecord)save.d.nightBest[this.key]={waves:this.cleared,ms,seed:this.seed};
      award(save,g,this,win);
      if(win){
        this.hp=g.team.map(h=>h.hp);this.charge=g.charge;
        this.guard=false;
        if(!g.bento)delete this.talents.ward;
        this.refreshes=0;
        this.choices=this.draw();
      }else this.finished=true;
      save.recordKills(g);save.write();
    }
  }
  const supplies={
    flare:{name:'满天花火',icon:'meteor',text:'下一段以满同心能量出发。'},
    shield:{name:'金色晨雾',icon:'lamp',text:'下一段开场时两人获得 8 秒护盾。'}
  };
  window.StarNight={Run,award,NightBattle,sector,relics:{...relics,...supplies},weather};
})();
