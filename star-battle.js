'use strict';
// 星愿守护战。独立于画面与浏览器存档的 120 Hz 战斗模拟。
(() => {
  const items = {
    wand: {name:'星芒杖',slot:0,unlock:0,cd:.32,hold:.45,moves:['星弹追敌，每第 4 发伤害翻倍。','追踪星彗溅射周围，额外 +4 同心。','甩出两道交叉星矢。']},
    blade:{name:'晨星剑',slot:0,unlock:1,cd:.27,hold:.45,moves:['横斩、上挑、回旋。空中命中回弹，最多 3 次。','升龙星刃跃向高空，强力破防。','穿刺瞬斩留下延迟爆裂的剑痕。']},
    fan:  {name:'流霞扇',slot:0,unlock:2,cd:.52,hold:.5,moves:['掷扇后走位接回，下一扇 +40%。搭档接扇反掷，+5 同心。','同时掷出三把短程回旋扇。','沿冲刺方向掷出贯穿滑扇。']},
    bell: {name:'霜晶铃',slot:0,unlock:4,cd:.48,hold:.5,moves:['地面震击凝聚霜铃，空中下砸激起冰柱和霜浪。','引爆霜铃，冰环减缓附近光弹。','霜铃向外展开，冲撞敌人。']},
    bow:  {name:'星轨弓',slot:0,unlock:6,cd:.26,hold:.55,moves:['向前速射，直线穿透两个目标。','贯穿光炮。收环后 0.18 秒内松手触发满月一击。','瞬发半蓄力贯穿箭。']},
    harp: {name:'同心星弦',slot:0,unlock:6,eclipse:1,cd:.4,hold:.5,moves:['交错音符点亮光弦。拉远至金色再靠拢，引发音爆。','放置 3 秒星锚，形成三角弦阵。','向搭档冲刺引爆金弦，获得短暂护盾。']},
    scarf:   {name:'同心围巾', slot:1, unlock:0, text:'生命上限从 7 增至 8。适合留在搭档身边救援。'},
    feather: {name:'风羽徽章', slot:1, unlock:0, text:'跑速提高 20%，主动技能的冷却时间缩短 15%。'},
    pendant: {name:'月光坠', slot:1, unlock:3, text:'生命上限降至 6，普通攻击的伤害提高 25%。'},
    twin:    {name:'双生手环', slot:1, unlock:6, eclipse:2, text:'两人都站着且处于可拥抱的距离时，佩戴者的普攻伤害提高 15%。亮起的心形连线表示加成生效。'},
    meteor:  {name:'流星雨', slot:2, unlock:0, cd:8, text:'连续召来 3 颗流星，每颗造成 24 点伤害。'},
    bloom:   {name:'花开结界', slot:2, unlock:0, cd:13, text:'两人各回复 2 点生命，获得 1.4 秒护盾。'},
    freeze:  {name:'霜雪时停', slot:2, unlock:2, cd:12, text:'全场敌人受到 34 点伤害，敌人和敌方招式冻结 2.2 秒。'},
    reflect: {name:'星光弹反', slot:2, unlock:6, eclipse:4, cd:7, text:'举起镜盾 0.8 秒，挡住伤害。每颗触碰镜盾的光弹都会折返追敌，造成 44 点伤害。其他招式只挡伤。'},
    compass:{name:'晨星罗盘',slot:1,unlock:9,text:'空中可冲刺两次，冲刺后 1.5 秒内下次攻击伤害 +30%。'},
    nova:{name:'晨钟星鸣',slot:2,unlock:10,cd:10,text:'清除近身光弹，音环造成 36 点伤害与高破防，使敌人 3 秒内多受 15% 伤害。'},
    bond:    {name:'同心拥抱', unlock:5, text:'拥抱强化，伤害从 60 提升到 100，护盾延长至 2.6 秒。'}
  };
  const itemOpen=(id,done,eclipseCount=0)=>Object.hasOwn(items,id)&&items[id].unlock<=done&&(items[id].eclipse||0)<=eclipseCount;
  const itemHint=id=>items[id]?.eclipse?'星蚀第 '+items[id].eclipse+' 关':items[id]?.unlock?'普通第 '+items[id].unlock+' 关':'初始开放';
  const petTalents={
    otter:'乘风破浪 · 冲刺冷却缩短 20%，冲刺闪避额外 +4 同心。',
    cat:'破风爪 · 两人普攻的破防效率提高 25%。',
    bunny:'暖绒盾 · 糯米治疗时，每溢出 1 点生命给目标 1 秒护盾。',
    fox:'霜焰 · 时停期间，敌人受到的所有伤害提高 20%。'
  };
  const defaults = [['wand','scarf','meteor'],['wand','feather','bloom']];
  const combos={
    meteor_nova:{name:'钟鸣星落',text:'晨钟召来三道星光追击。'},
    bloom_nova:{name:'花海回音',text:'拥抱额外回复 3 点生命，留下 3 秒花阵。'},
    freeze_nova:{name:'冰晶和声',text:'冻结全场 2 秒，并施加 5 秒易伤。'},
    nova_reflect:{name:'日晕回响',text:'两人获得 3 秒镜盾，清空主动技能冷却。'},
    plain:{name:'同心拥抱',text:'回复生命、获得护盾，清除飞弹并反击。'},
    freeze_meteor:{name:'碎冰星爆',text:'拥抱额外造成 40 点伤害，拥抱的破防效率翻倍。'},
    bloom_meteor:{name:'繁花星阵',text:'拥抱后留下 3 秒花阵，阵内每秒回复 1 点生命。'},
    bloom_freeze:{name:'静谧暖冬',text:'拥抱时两人回复全部生命，护盾额外延长 1.5 秒。'},
    meteor_reflect:{name:'飞星回响',text:'追击 2 道星光，每道 18 点伤害。清掉的每颗光弹再追加一道，最多再加 3 道。'},
    bloom_reflect:{name:'花镜守望',text:'两人各获得 4 秒镜盾。反弹的每颗光弹造成 44 点伤害，并让反弹者回复 1 点生命。'},
    freeze_reflect:{name:'霜镜归时',text:'冻结敌人和敌方招式 1.5 秒，两人当前的技能冷却各减少 3 秒。'}
  };
  const comboFor=(gear=defaults)=>combos[gear.map(kit=>kit[2]).sort().join('_')]||combos.plain;
  const names={bat:'纸翼蝠',snow:'雪团精',wisp:'夜灯灵',fox:'赤霞狐王',dragon:'霜铃龙',eclipse:'蚀月魔灵'};
  const stages = [
    {title:'落霞驿桥',outfit:11,par:23,plats:[[176,229,102],[352,166,96],[487,234,98]],
      route:[0,2],waves:[['bat','bat'],['bat','bat','bat']],
      intro:'第 501 天，纸翼蝠抢走了昨晚放飞的心愿。',
      tip:'每幕拾一颗金星，消灭魔物后往右走进星门。断桥木舟会移动，在红枫亭击打火灯笼三次能引发冲击波。',
      story:'纸翼蝠松开爪子，掉下一柄小剑。剑柄上画着一只狐狸，尾巴尖还沾着我们信封上的金粉。'},
    {title:'赤霞狐王',outfit:3,par:35,plats:[[120,230,118],[389,230,118]],
      boss:'fox',hp:5000,
      intro:'狐狸捧着一封信，尾巴尖上还沾着金粉。',
      tip:'红带是冲刺路线。跳上浮台避开地面冲刺。半血时跳到另一侧浮台夺回心愿信，破盾后当心第二次冲刺。',
      story:'它一直追着信上的光跑，原来是想照亮回家的路。它把流霞扇交给我们。我们扇起一阵风，送它回了山里。'},
    {title:'雪灯小镇',outfit:7,par:36,plats:[[112,232,92],[273,164,95],[434,232,92]],
      route:[2,1,0],waves:[['snow','bat'],['snow','snow'],['bat','snow','bat']],
      intro:'雪地上有一串小脚印，通向远处的钟楼。',
      tip:'冲刺急停离开冰柱预警，击打三次风铃可时停。最后拦住两波敌人，守住暖灯 12 秒。',
      story:'我们在雪地里捡到一枚月光坠。把它举到路灯前，才看清里面冻着半张写了字的纸。'},
    {title:'霜铃龙',outfit:7,par:46,plats:[[80,227,100],[270,238,100],[450,227,100]],
      boss:'dragon',hp:6000,
      intro:'钟声响了三下，湖面上升起一双冰蓝色的翅膀。',
      tip:'跑出冰柱的预警带，跳上浮台躲冰浪。半血时触碰两侧浮台上的冰铃来破盾，双人可以分头行动。破盾后当心反向冰浪。',
      story:'铃声停下，冰里的纸慢慢展开。那是我写的前半句，「往后的每一年……」后半句落到星海里去了。'},
    {title:'星河渡口',outfit:10,par:54,plats:[[95,226,125],[259,158,122],[426,226,125]],
      route:[0,2,1],waves:[['wisp','snow'],['wisp','bat','snow'],['wisp','wisp','bat']],
      intro:'一盏盏夜灯围了过来，想借走我们最后的星光。',
      tip:'冲进紫门穿到另一端，星云台踩上 1.6 秒就会消失。最后踩亮或击亮左右印记召唤星炮。',
      story:'两半心愿靠在一起，发出和我们第一次牵手时一样的温度。星河尽头，月亮缺了一角。'},
    {title:'蚀月魔灵',outfit:10,par:60,plats:[[125,232,105],[410,232,105]],
      boss:'eclipse',hp:6400,
      intro:'天亮之前，最后一片月影挡住了回家的路。',
      tip:'月蚀时跑进金色光柱，跳跃躲不开全屏月影。半血时同心能量会充满，靠近搭档并拥抱来破盾。之后光柱会变窄。',
      story:'「往后的每一年，我都想和你一起看第一场日出。」媛媛念完后半句，在信末又添了一行小字。\n「明早也行，记得叫我起床。」'}
  ];
  // 星蚀首领殿的专用台面。其余幕由 buildAct 调整。
  const eclipseStages={
    1:{plats:[[69,230,104],[450,230,104]]},
    3:{plats:[[61,219,95],[260,172,120],[478,219,95]]},
    5:{plats:[[83,224,88],[468,224,88]]}
  };
  const levelAt=(i,hard)=>hard?{...stages[i],par:Math.round(stages[i].par*1.12),plats:eclipseStages[i]?.plats||stages[i].plats}:stages[i];
  const contracts={
    swift:['疾风魔潮','出招间隔 −20%，光弹速度 +15%'],iron:['坚甲宿敌','敌人生命 +35%，首领韧性提高'],
    fragile:['薄翼同行','受击额外失去 1 点生命'],scarce:['孤星相守','全队只可复活一次，便当留在仓库'],
    dim:['微光同心','同心获取减少 35%'],volatile:['星烬自爆','小怪阵亡自爆，首领战每 18 秒降下星陨']
  };
  const runes={
    evade_bolt:['星闪追光','极限闪避追射两道星矢，额外 +4 同心','星图工坊 · 45 星尘'],
    air_double:['云步双跃','可二段跳，空中普攻与技能伤害 +12%','星蚀 08'],
    mirror_surge:['镜返共振','弹反或冲刺闪避使全队技能冷却减少 1.2 秒','星蚀 10'],
    glass_breaker:['孤注破阵','生命 −2，首领破防 +35%，眩晕伤害 ×1.85','契约热度 6'],
    bond_spark:['双心余烬','拥抱后全队普攻 +22%、跑速 +15%，持续 6 秒','荣耀兑换 · 30 徽印'],
    vanguard_ward:['晨曦庇佑','每幕首次受击免伤，反震附近敌人','试炼通关或 25 徽印']
  };
  function heroStats(kit,{level=1,ranks={},meal,rune,boost=1,cdRate=1}){
    const acc=kit[1],tier=ranks[acc]||0,feather=acc==='feather'?tier:0;
    const max=Math.max(3,hpFor(kit)+Math.min(3,Math.floor(level/4))+(acc==='scarf'?tier:0)+Number(meal==='soup')-2*Number(rune==='glass_breaker'));
    return {max,hp:max,rune,wardHit:Number(rune==='vanguard_ward'),tier,weapon4:ranks[kit[0]]===4,skill4:ranks[kit[2]]===4,
      power:(1+(level-1)*.025+(ranks[kit[0]]||0)*.07)*boost,
      speed:acc==='feather'?235*(1+.03*feather):196,
      cooldown:skillCD(kit)*(1-.03*feather)*(1-(ranks[kit[2]]||0)*.05)*cdRate};
  }
  function gradeFor(g){
    const par=g.level.par,t=g.time;
    const points=60+(!g.downs?20:0)+(t<=par?15:0)+(t<=par*.8?5:0)+
      (!g.hits?20:g.hits<=3?10:g.hits<=6?5:0)+Math.min(15,3*(g.report.dodges[0]+g.report.dodges[1]));
    return points>=105?'SS':points>=88?'S':points>=70?'A':'B';
  }
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const ease=(a,b,x)=>a+clamp(b-a,-x,x);
  const decay=(v,dt)=>Math.max(0,v-dt);
  const close=(a,b)=>Math.abs(a.x-b.x)<84&&Math.abs(a.y-b.y)<59;
  const hpFor=gear=>gear[1]==='scarf'?8:gear[1]==='pendant'?6:7;
  const skillCD=gear=>items[gear[2]].cd*(gear[1]==='feather'?.85:1);
  // 预警和实际判定共用边界。光弹按掠过角色后的距离另算。
  function threatened(a,p){
    if(a.type==='moon')return Math.abs(p.x-a.x)>a.w/2;
    if(a.type==='pillar')return a.xs.some(v=>Math.abs(v-p.x)<a.w/2);
    if(a.type==='wave')return p.y>265;
    return a.type==='dash'&&Math.abs(p.y-21-a.y)<44;
  }
  const moves={dash:'霞光突袭',fan:'散星',pillar:'落焰',wave:'冰浪',moon:'月蚀'};
  class Battle{
    constructor(i,{autoAttack=false,autoByHero=null,solo=true,gear=defaults,enhanced=false,hard=false,level=1,ranks={},pet=null,decor=[],
      cozy=decor.filter(Boolean).length,meal=null,outfits=[null,null],retry=false,trialMode=false,night=false,blessings=[],contracts=[],runes=[],bestiaryMastery=[],heroProfiles=[]}={},emit=()=>{}){
      this.autoAttack=autoAttack;this.autoByHero=Array.isArray(autoByHero)?autoByHero.slice():null;this.index=i;this.level=levelAt(i,hard);this.solo=solo;this.hard=hard;this.enhanced=enhanced;
      this.emit=emit;this.started=false;this.result='';this.time=this.freeze=this.charge=this.hug=this.waveNo=this.hits=this.downs=0;
      this.challenge=night||trialMode;
      this.contracts=this.challenge?[]:[...new Set(contracts)].filter(k=>Object.hasOwn(StarBattle.contracts,k));
      this.heat=this.contracts.length*2;this.runes=runes.slice();this.bestiaryMastery=new Set(bestiaryMastery);
      this.chargeNeed=100;this.totalRescues=0;this.spark=0;this.fallClock=18;
      this.revivesLeft=this.hasContract('scarce')?1:hard?3:Infinity;
      if(this.hasContract('scarce'))meal=null;
      this.waveWait=0;this.bullets=[];this.attacks=[];this.stars=[];
      this.seals=[];this.barrier='';
      this.outfits=outfits.slice();this.retry=retry;this.meal=meal;this.bento=meal==='bento';
      this.combo=comboFor(gear);this.aura=null;
      this.report={damage:[0,0],rescues:[0,0],dodges:[0,0],hugs:0,pet:0,bond:0,
        kills:Object.fromEntries(Object.keys(names).map(id=>[id,0]))};
      this.rescueTime=decor.includes('swing')?.8:1.2;
      this.starGain=decor.includes('lamp')?25:15;
      this.extraHeal=decor.includes('tent')?1:0;
      this.staggerRate=decor.includes('statue')?1.15:1;
      this.cdRate=decor.includes('fountain')?.92:1;
      const might=blessings.filter(id=>id==='might').length,haste=blessings.filter(id=>id==='haste').length;
      const boost=(meal==='pie'?1.12:1)*(1+.18*might);
      this.pet=pet;this.petWait=5*this.cdRate;this.petPulse=0;this.gain(cozy*5);
      this.talent=pet?.lv>=5?pet.id:null;
      this.dashRate=(this.talent==='otter'?.8:1)*(meal==='berrypie'?.78:1)*(decor.includes('arch')?.88:1);
      this.holdRate=(meal==='souffle'?.75:1)/(decor.includes('chime')?1.1:1);
      this.platforms=this.level.plats.map(([x,y,w])=>({x,y,w}));
      this.floor=[...this.platforms,{x:0,y:300,w:640}];
      this.team=gear.map((kit,id)=>{
        const stats=heroStats(kit,{level,ranks,...heroProfiles[id],meal,rune:runes[id]||null,boost,cdRate:this.cdRate*.8**haste});
        return {x:68+id*56,y:300,id,dir:1,vx:0,vy:0,ground:true,...stats,kit:kit.slice(),cd:0,
          dash:0,dashCD:0,dashDir:1,airDash:false,grace:0,follow:0,bounces:0,wind:0,pending:null,
          combo:0,chain:0,slam:null,bells:[],spin:0,string:0,taut:0,anchor:null,pulse:0,gold:false,
          shots:0,reload:0,inv:0,shield:0,mirror:0,flowerMirror:0,attack:0,cast:0,rescue:0,coyote:.1,buffer:0};
      });
      this.nodes=[];this.risks=[];this.elapsed=0;
      if(!night)this.loadAct(this.level.boss&&(retry||trialMode)?1:0);
    }
    hasContract(id){return this.contracts.includes(id)}
    get currentRescueTime(){return Math.min(3,this.rescueTime+this.totalRescues*.5)}
    control(e,time){
      if(!e?.boss)return time;
      e.ccCount=(e.ccCount||0)+1;
      return time*Math.max(.45,.78**e.ccCount);
    }
    freezeFor(time){this.freeze+=this.control(this.enemies.find(e=>e.boss),time)}
    breakGuard(e){
      e.stagger=0;e.stun=this.control(e,2.2);e.action=null;e.wait=.65;
      this.attacks=this.attacks.filter(b=>b.type!=='orb'||!this.team.some(h=>dist(h,b)<=240));
      this.emit('break',e);
    }
    resonate(p){
      if(p.rune==='mirror_surge')for(const h of this.team)h.cd=decay(h.cd,1.2);
    }
    spawn(append=false){
      const l=this.level, list=l.boss?[l.boss]:[...l.waves[this.waveNo]];
      if(!l.boss&&!this.solo)list.push(list[this.waveNo%list.length]);
      if(this.lamp&&this.hard&&append)list.push(list[0]);
      this.actWave=(this.actWave||0)+1;
      if(!append)this.waveMax=0;
      const p=this.platforms[l.route?.[this.waveNo]];
      if(this.endless)this.pickup=p?{x:p.x+p.w/2,y:p.y-28}:null;
      this.waveNo++;this.waveWait=0;
      const arrivals=list.map((kind,k)=>{
        const boss=!!l.boss;
        const elite=!boss&&!this.endless&&this.act===2&&this.actWave===2&&k===0;
        const baseHp=this.challenge?window.StarActs.challengeHp[kind]:l.hp||window.StarActs.hp[kind];
        const hp=Math.round(baseHp*(elite?1.52:1)*(this.hard?1.5:1)*(this.solo?1:boss?1.55:1.45)*(this.hasContract('iron')?1.35:1));
        const x=boss?498:[409,534,278,181,350][k],y=boss?159:[121,202,189,121,173][k];
        const p=this.platforms[k%this.platforms.length];
        const ground=kind==='crab'||kind==='vine';
        const gx=ground?p.x+p.w/2:x,gy=ground?p.y-19:y;
        return {kind,boss,elite,ccCount:0,k,base:ground?p:null,x:gx,y:gy,bx:gx,by:gy,dir:-1,age:0,hp,max:hp,flash:0,stun:0,rage:false,
          stagger:0,limit:Math.round(hp*(boss?this.hasContract("iron")?.40:.34:.31)),turn:0,action:null,wait:(boss?1.25:1.15+k*.86)*(this.hasContract("swift")?.8:1)};
      });
      this.waveMax+=arrivals.reduce((sum,e)=>sum+e.max,0);
      this.enemies=append?[...this.enemies,...arrivals]:arrivals;
      if(this.waveNo>1)this.emit('wave');
    }
    get living(){return this.team.filter(h=>h.hp>0)}
    get near(){return close(...this.team)}
    get linked(){return this.near&&this.team.every(h=>h.hp>0)&&this.team.some(h=>h.kit[1]==='twin')}
    get starsWon(){return this.result==='win'?1+Number(this.downs===0)+Number(this.time<=this.level.par):0}
    hurt(h,n,moon=false){
      if(!h.hp||!moon&&h.grace||h.inv>0||h.shield>0)return;
      if(h.wardHit){
        h.wardHit=0;h.inv=.78;
        for(const e of this.enemies)if(dist(h,e)<=120){
          if(!e.boss)e.x=clamp(e.x+Math.sign(e.x-h.x||1)*35,16,624);
          this.hit(e,30,'ward',h.id,3);
        }
        this.emit('rupture',h);return;
      }
      if(this.hasContract('fragile'))n=Math.max(2,n+1);
      if(this.bento&&h.hp<=n){
        this.bento=false;h.hp=1;h.inv=1.4;this.hits++;
        this.emit('bento',h);return;
      }
      h.hp=Math.max(0,Math.round((h.hp-n)*100)/100);h.inv=.78;this.hits++;
      this.emit('hurt',h,n);
      if(!h.hp){this.downs++;this.cancel(h);h.vx=0;h.vy=Math.max(h.vy,0);h.rescue=0;this.emit('down',h)}
    }
    heal(h,n){
      if(!h.hp)return;
      const gain=Math.round(Math.min(n,h.max-h.hp)*100)/100;h.hp=Math.round((h.hp+gain)*100)/100;
      if(gain)this.emit('heal',h,gain);
    }
    revive(h){
      if(h.hp||this.revivesLeft<=0)return;
      this.revivesLeft--;this.totalRescues++;
      this.report.rescues[1-h.id]++;
      h.hp=3;h.inv=1.4;h.rescue=0;this.emit('revive',h);
    }
    protect(e){
      this.barrier=e.kind;e.action=null;e.wait=2.5;e.stun=e.stagger=0;
      this.attacks=[];this.bullets=[];this.stars=[];
      const left=this.team[0].x<320;
      const ids=e.kind==='fox'?[left?1:0]:e.kind==='dragon'?[0,2]:[];
      this.seals=ids.map(i=>{
        const p=this.platforms[i];return {x:p.x+p.w/2,y:p.y-29};
      });
      if(e.kind==='eclipse')this.charge=this.chargeNeed;
      if(e.y>300)e.y=159;
      this.risks=[];this.nodes=[];this.prison=null;
      if(['whale','stag','phoenix'].includes(e.kind))this.createSeals();
      this.emit('phase',e);
    }
    unseal(){
      this.barrier='';this.seals=[];
      const e=this.enemies[0];
      this.passage(true);e.action=null;e.stun=1.2;e.wait=.8;this.attacks=[];
      this.emit('break',e);
    }
    bond(){
      if(this.hug)return;
      if(this.revivesLeft===0&&this.living.length<2&&!['eclipse','phoenix'].includes(this.barrier)){
        this.emit('note','复活次数已耗尽');return;
      }
      if(this.charge<this.chargeNeed){this.emit('note','命中敌人积攒同心能量，满格后再拥抱');return}
      if(!this.near&&!(this.revivesLeft<=0&&this.living.length===1&&['eclipse','phoenix'].includes(this.barrier))){this.emit('note','再靠近一点，在同一高度拥抱');return}
      const echo=this.combo===combos.meteor_reflect;
      const flower=this.combo===combos.bloom_reflect,rewind=this.combo===combos.freeze_reflect;
      const echoes=this.combo===combos.meteor_nova?3:echo?2+Math.min(3,this.attacks.filter(b=>b.type==='orb').length):0;
      if(this.barrier==='phoenix'&&this.seals.length)return;
      if(this.barrier==='eclipse'||this.barrier==='phoenix')this.unseal();
      if(this.prison)this.rescueIce();
      if(this.combo===combos.freeze_nova){this.freezeFor(2);for(const e of this.enemies)e.weak=5}
      this.charge=0;this.hug=.54;this.report.hugs++;
      this.chargeNeed=Math.min(180,100+25*this.report.hugs);
      if(this.team.some(h=>h.rune==='bond_spark'))this.spark=6;
      const frost=this.combo===combos.freeze_meteor,winter=this.combo===combos.bloom_freeze;
      const mid=clamp((this.team[0].x+this.team[1].x)/2,30,610);
      const face=this.team[0].x<this.team[1].x?1:-1;
      for(const h of this.team){
        this.cancel(h);const down=!h.hp;
        if(down)this.revive(h);
        if(!h.hp)continue;
        this.heal(h,winter?h.max:(down?0:2)+this.extraHeal);
        h.dir=h.id?-face:face;h.x=mid-h.dir*12;h.vx=h.vy=0;h.y=Math.min(...this.team.map(a=>a.y));
        h.shield=Math.max(h.shield,(this.enhanced?2.6:1.8)+(winter?1.5:0));
        if(flower){h.mirror=h.flowerMirror=4;h.shield=Math.max(h.shield,4)}
        if(this.combo===combos.nova_reflect){h.cd=0;h.mirror=3}
        if(this.combo===combos.bloom_nova)this.heal(h,3);
        if(rewind)h.cd=decay(h.cd,3);
      }
      this.attacks=[];
      const pos={x:mid,y:this.team[0].y-25};
      if(rewind)this.freezeFor(1.5);
      for(let i=0;i<echoes;i++)this.stars.push({...pos,echo:true,delay:i*.12,side:i%2?1:-1});
      if(this.combo===combos.bloom_meteor||this.combo===combos.bloom_nova)this.aura={...pos,r:96,left:3,pulses:3};
      this.emit('bond',{...pos,combo:this.combo.name,frost,winter,echo,flower,rewind});
      for(const e of this.enemies)this.hit(e,(this.enhanced?100:60)+(frost?40:0),'bond');
    }
    healAura(dt){
      const a=this.aura;if(!a)return;
      a.left=decay(a.left,dt);
      if(a.left<=a.pulses-1+1e-8){
        for(const h of this.living)if(Math.hypot(h.x-a.x,h.y-25-a.y)<=a.r)this.heal(h,1);
        if(!--a.pulses)this.aura=null;
      }
    }
    hit(e,damage,type,owner,stagger=1){
      if(e.hp<=0||this.barrier)return;
      // 只计实际扣血。首领在半血处锁血，过量伤害不记入战报。
      const floor=e.boss&&!e.rage?Math.ceil(e.max/2):0;
      const glass=e.boss&&this.team[owner]?.rune==='glass_breaker',mastery=this.bestiaryMastery.has(e.kind)?1.12:1;
      const n=Math.min(e.hp-floor,Math.round(damage*this.armor(e,type,owner)*(e.stun>0?glass?1.85:1.6:1)*(this.talent==='fox'&&this.freeze>0?1.2:1)));
      e.hp-=n;e.flash=.125;
      if(type==='bond'||owner==='bond')this.report.bond+=n;
      else if(type==='cat')this.report.pet+=n;
      else if(owner===0||owner===1)this.report.damage[owner]+=n;
      this.emit('hit',e,n,type);
      if(type!=='bond')this.gain(damage*.12);
      if(!e.hp){
        if(!e.boss&&this.hasContract('volatile'))this.risk('volatile',{x:e.x,y:e.y},{x:e.x,y:e.y},.85,.18,52,2);
        this.report.kills[e.kind]++;this.emit('vanish',e);return}
      if(!e.boss){
        if(!e.stun&&(e.stagger+=damage*stagger*mastery)>=e.limit){e.stun=.45;e.stagger=0;e.action=null}
        return;
      }
      if(!e.rage&&e.hp<=floor){
        e.rage=true;this.protect(e);return;
      }
      if(e.stun<=0){
        const double=type==='bell'||type==='bond'&&this.combo===combos.freeze_meteor;
        const claw=this.talent==='cat'&&items[type]?.slot===0;
        e.stagger+=damage*(double?2:stagger)*this.staggerRate*mastery*(glass?1.35:1)*(claw?1.25:1);
        if(e.stagger>=e.limit)this.breakGuard(e);
      }
    }
    move(h,key,dt){
      const axis=h.hp?key.dir||0:0;
      h.buffer=h.hp&&key.jump?.13:decay(h.buffer,dt);
      h.coyote=h.ground?.105:decay(h.coyote,dt);
      const extra=h.kit[1]==='compass'&&!h.ground&&h.airDash&&!h.extraDash&&!h.dash;
      if(h.hp&&key.dash&&(extra||!h.dashCD&&(h.ground||!h.airDash))){
        if(extra)h.extraDash=true;
        if(h.kit[1]==='compass')h.boost=1.5;
        h.dashDir=axis||h.dir;h.dash=.16;h.grace=this.meal==='berrypie'?.21:.15;h.dashCD=1.1*this.dashRate;h.follow=.34;
        if(!h.ground)h.airDash=true;
        h.slam=null;h.vy=0;this.emit('dash',h);
      }
      const slow=h.wind&&h.kit[0]==='bow'?.78:1;
      h.vx=h.dash?h.dashDir*635:ease(h.vx,axis*slow*h.speed*(this.spark?1.15:1),dt*(this.has('iceFloor')&&h.y===300&&!axis&&!h.follow?425:2040));
      if(h.dash)h.dir=h.dashDir;else if(axis)h.dir=axis;
      const second=!h.coyote&&!h.ground&&!h.doubleJump&&h.rune==='air_double';
      if(!h.dash&&(h.coyote||second)&&h.buffer){
        if(second)h.doubleJump=true;
        h.vy=-431;h.coyote=h.buffer=0;this.emit('jump',h);
      }
      h.x=clamp(h.x+h.vx*dt,16,624);
      const old=h.y;
      if(!h.dash)h.vy+=1000*dt;
      h.y+=h.vy*dt;h.ground=false;
      if(h.y<86){h.y=86;h.vy=Math.max(0,h.vy)}
      if(h.vy>=0)for(const p of this.floor){
        if(!p.off&&h.x>=p.x-4&&h.x<=p.x+p.w+4&&old<=p.y&&h.y>=p.y){
          h.y=p.y;h.vy=0;h.ground=true;h.doubleJump=false;h.airDash=false;h.bounces=0;this.onFloor(h,p);
          if(h.slam)this.land(h);
          break;
        }
      }
    }
    auto(h,leader){
      const dx=leader.x-h.x,dy=h.y-leader.y;
      const staying=Math.abs(dx)<54&&Math.abs(dy)<59;
      const dir=staying?0:Math.abs(dx)>12?Math.sign(dx):Math.sign(320-h.x);
      const jump=h.ground&&(dy>49||leader.vy<-245&&dy>8);
      const skill=h.kit[2]==='bloom'?this.living.some(p=>p.max-p.hp>=2):
        h.kit[2]==='reflect'?!h.cd&&!h.mirror&&!this.freeze&&this.incoming(h):
        this.enemies.length>0&&!this.freeze&&this.time>1;
      const key={dir,jump,skill},weapon=h.kit[0],risk=!this.freeze&&this.incoming(h);
      const foe=this.nearest(h),regroup=this.charge>=this.chargeNeed-4||this.barrier||!foe;
      if(!regroup){
        if(weapon==='blade'||weapon==='bell'){
          key.dir=Math.abs(foe.x-h.x)>34?Math.sign(foe.x-h.x):0;
          key.jump=h.ground&&foe.y<h.y-57;
        }else if(weapon==='harp'){
          const goal=h.taut?leader.x:leader.x<320?550:90;
          key.dir=Math.abs(goal-h.x)>26?Math.sign(goal-h.x):0;
          key.jump=h.ground&&foe.y<h.y-80;
        }else if(weapon==='fan'){
          const fan=this.bullets.find(b=>b.type==='fan'&&b.back&&!b.sent);
          if(fan){key.dir=Math.sign(fan.x-h.x);key.jump=h.ground&&fan.y<h.y-50}
        }
      }
      // 破盾阶段在伙伴身边等候，避免把队伍冲散。
      if(risk&&(!this.barrier||leader.vx)&&!h.shield&&!h.dashCD&&!(skill&&h.kit[2]==='reflect')){
        const rush=this.enemies.find(e=>e.action?.run)||this.attacks.find(a=>a.type==='wave'&&Math.abs(a.x-h.x)<64);
        key.dir=rush?Math.sign(rush.x-h.x):Math.sign(320-h.x)||1;key.dash=true;key.jump=false;
      }
      if(foe&&!this.barrier){
        if(weapon==='bow'&&!h.used&&!risk&&!key.dash&&!h.follow){
          key.attackHold=h.wind<.58;key.attack=!h.wind;
          if(!key.dir)h.dir=Math.sign(foe.x-h.x)||1;
        }else key.attack=!h.reload&&!(weapon==='bell'&&!h.ground&&h.vy<0);
      }
      return this.guide(h,key,leader);
    }
    incoming(h){
      // 跟随伙伴会留着镜盾等招式靠近，避免刚开场就空放。
      return this.attacks.some(b=>{
        const dx=h.x-b.x,dy=h.y-21-b.y;
        if(b.type==='wave')return h.y>265&&Math.abs(dx)<64&&dx*b.vx>=0;
        return Math.hypot(dx,dy)<58&&dx*b.vx+dy*b.vy>=0;
      })||this.enemies.some(e=>{
        const a=e.action;
        if(!a||!threatened(a,h))return false;
        if(a.run)return Math.abs(e.x-h.x)<103&&(h.x-e.x)*a.dir>=0;
        return (a.type==='moon'||a.type==='pillar')&&a.left<=.16;
      });
    }
    cast(h){
      const id=h.kit[2];
      if(h.cd>0||!h.hp||!this.enemies.length&&id!=='bloom'||this.barrier&&id==='meteor')return;
      h.cd=h.cooldown;h.cast=.45;
      const scale=(h.skill4?1.15:1)*this.airBonus(h);
      if(h.skill4)this.gain(8);
      this.emit(id,h);
      if(id==='nova'){
        const c={x:h.x,y:h.y-20};
        this.attacks=this.attacks.filter(b=>b.type!=='orb'||dist(c,b)>202);
        for(const e of this.enemies)if(dist(c,e)<=202){this.hit(e,36*scale,id,h.id,4);e.weak=3}
      }else if(id==='meteor'){
        for(let i=0;i<3;i++)this.stars.push({delay:i*.21,side:i-1,id:h.id,scale});
      }else if(id==='bloom'){
        for(const p of this.living){this.heal(p,h.skill4?2.3:2);p.shield=Math.max(p.shield,1.4)}
      }else if(id==='reflect'){
        h.reflectScale=scale;h.mirror=Math.max(h.mirror,.8);h.shield=Math.max(h.shield,.8);
      }else{
        this.freezeFor(2.2);
        for(const e of this.enemies)this.hit(e,34*scale,id,h.id);
      }
    }
    nearest(h){
      const from={x:h.x,y:h.y-19};
      return this.enemies.filter(e=>e.hp).sort((a,b)=>dist(a,from)-dist(b,from))[0];
    }
    cancel(h){
      h.wind=h.follow=h.dash=h.grace=h.spin=0;h.used=false;h.slam=h.pending=null;
    }
    gain(n){this.charge=Math.min(this.chargeNeed,this.charge+n*(this.hasContract('dim')?.65:1))}
    airBonus(h){return h.rune==='air_double'&&!h.ground?1.12:1}
    power(h){
      return h.power*this.airBonus(h)*(this.spark?1.22:1)*(h.kit[1]==='pendant'?1.25+h.tier*.05:h.kit[1]==='twin'&&this.linked?1.15+h.tier*.04:1);
    }
    action(h,key,dt){
      const type=h.kit[0],limit=items[type].hold*this.holdRate;
      // 按下时优先派生。普通点按在松开时结算，按键比一帧更短也能缓存。
      if(key.attack&&h.follow){
        h.pending=null;h.follow=h.wind=0;h.used=!!key.attackHold;
        this.shoot(h,'dash');
        return;
      }
      if(h.used){if(!key.attackHold)h.used=false;return}
      if(key.attackHold){
        const before=h.wind;
        h.wind=Math.min(3,h.wind+dt);
        if(before<limit-1e-8&&h.wind>=limit-1e-8)this.emit('ready',h);
        h.pending=null;return;
      }
      if(key.attack||h.wind){
        const full=h.wind>=limit-1e-8;
        const perfect=full&&type==='bow'&&h.wind<limit+.18;
        h.pending={mode:perfect?'perfect':full?'charge':'tap',left:full?.55:.18};
        h.wind=0;
      }
      if(h.pending&&(h.pending.left-=dt)<0)h.pending=null;
      if(h.reload||h.slam)return;
      const mode=h.pending?.mode;
      const auto=this.autoByHero?this.autoByHero[h.id]:this.autoAttack;
      if(!mode&&(!auto||this.solo&&h!==this.living[0]||!this.enemies.length))return;
      if(type==='fan'&&(!mode||mode==='tap')&&this.bullets.some(b=>b.id===h.id&&b.catchable))return;
      h.pending=null;this.shoot(h,mode||'tap');
    }
    // 直线投射物在出手时确定方向。折扇只有回程更新目标。
    launch(h,from,angle,speed,damage,options={}){
      this.bullets.push({...from,type:h.kit[0],id:h.id,linear:true,age:0,damage,
        vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,hit:new Set(),...options});
    }
    advance(b,dt){
      const h=this.team[b.id],mate=this.team[1-b.id];
      if(b.age>3)return false;
      if(b.scar){
        if(b.age<.14)return true;
        this.area(h,b,98,b.damage,2);this.emit('rupture',b);return false;
      }
      if(b.back){
        const to={x:h.x,y:h.y-19},d=dist(b,to);
        if(b.catchable&&!b.sent&&mate.hp&&(Math.abs(mate.vx)>5||!mate.ground)&&dist(b,{x:mate.x,y:mate.y-19})<29){
          b.sent=true;b.back=false;b.gold=true;b.damage=b.base*1.6;b.age=0;b.hit.clear();
          const e=this.nearest(mate),a=e?Math.atan2(e.y-b.y,e.x-b.x):Math.atan2(-b.vy,-b.vx);
          b.vx=800*Math.cos(a);b.vy=800*Math.sin(a);this.gain(5);this.emit('pass',mate);
          return true;
        }
        if(d<24){
          if(b.catchable&&h.hp){
            h.reload=0;
            if(Math.abs(h.vx)>5||!h.ground){h.gold=true;this.emit('catch',h)}
          }
          return false;
        }
        const speed=780/b.interval;
        b.vx=(to.x-b.x)/d*speed;b.vy=(to.y-b.y)/d*speed;
      }
      b.x+=b.vx*dt;b.y+=b.vy*dt;
      const wave=b.note?Math.cos(b.age*21)*b.note*240*dt:0;
      b.y+=wave;
      if(b.type==='fan'){
        b.portal=decay(b.portal||0,dt);this.warp(b);
        for(const s of this.seals.slice())if(['whale','stag'].includes(this.barrier)&&dist(s,b)<41)this.touch(s,h);
        const fire=this.attacks.find(a=>a.fireFan&&dist(b,a)<42);
        if(fire){this.reflectOrb(fire,h);this.attacks=this.attacks.filter(a=>a!==fire)}
      }
      if(!b.props)b.props=new Set();
      for(const o of this.nodes)if(!b.props.has(o)&&dist(o,b)<27&&!['spring','ring','pearl'].includes(o.kind)){
        b.props.add(o);this.trigger(o,h.id);
      }
      this.pop(b,23,h.id);
      for(const e of this.enemies){
        if(!e.hp||b.hit.has(e)||dist(e,b)>(e.boss?30:16)+(b.gold?22:b.radius||0))continue;
        b.hit.add(e);this.hit(e,b.damage,b.type,b.id,b.stagger);
        if(b.hit.size>=b.cap)return false;
      }
      if(b.range&&!b.back&&(b.age>=b.range||b.x<10||b.x>630||b.y<30||b.y>303)){
        b.back=true;b.hit.clear();this.emit('turn',b);
      }
      return b.back||b.x>=-24&&b.x<=664&&b.y>=-24&&b.y<=350;
    }
    area(h,c,r,n,stagger=1){
      for(const e of this.enemies)if(dist(c,e)<r+(e.boss?30:14))this.hit(e,n,h.kit[0],h.id,stagger);
    }
    shoot(h,mode='tap'){
      const from={x:h.x,y:h.y-19},type=h.kit[0],target=this.nearest(h);
      const dash=mode==='dash',full=mode==='charge'||mode==='perfect',power=this.power(h)*(h.boost?1.3+.08*h.tier:1)*((dash||full)&&h.weapon4?1.15:1);
      h.boost=0;this.strike(from,type==='blade'||type==='bell'?105:72,h);
      h.shots++;h.reload=items[type].cd;h.attack=.2;h.last=mode;
      const aim=target?Math.atan2(target.y-from.y,target.x-from.x):h.dir<0?Math.PI:0;
      if(type==='wand'){
        if(target){
          if(!h.dash)h.dir=target.x>=h.x?1:-1;
          if(!full&&!dash)h.combo=(h.combo+1)%4;
          for(const bend of dash?[-1.15,1.15]:[.18]){
            this.bullets.push({...from,type,id:h.id,damage:(full?41:dash?19:h.combo?11:22)*power,
              target,bend,age:0,comet:full});
          }
          if(full)this.gain(4);
        }
      }else if(type==='blade'){
        this.slash(h,from,power,full,dash);
      }else if(type==='fan'){
        const gold=h.gold&&!full&&!dash;
        if(!full&&!dash)h.gold=false;
        const base=26*power,interval=.88**(this.talents?.rain||0);
        if(dash)this.launch(h,from,h.dashDir<0?Math.PI:0,920,42*power,{radius:44,slide:true});
        else for(const angle of full?[-.32,0,.32]:[0]){
          this.launch(h,from,aim+angle,735/interval,full?16*power:base*(gold?1.4:1),
            {base,gold,radius:full?7:14,range:(full?.29:.59)*interval,interval,catchable:!full});
        }
      }else if(type==='bell'){
        if(dash){
          h.spinPower=power;h.spin=.55;h.spinHit=new Set();this.emit('frost',from);
        }else if(full){
          this.area(h,from,212,(44+19*h.bells.length)*power);
          h.bells=[];
          for(const b of this.attacks)if(b.type==='orb'&&dist(b,from)<230)b.slow=1.65;
          this.emit('frost',from,212);
        }else if(!h.ground){
          h.slam={y:h.y,power};h.vy=950;h.dash=0;h.coyote=0;
        }else{
          this.area(h,from,141,26*power);
          if(h.bells.length<3)h.bells.push({...from});
          this.emit('frost',from,141);
        }
      }else if(type==='bow'){
        this.arrow(h,from,power,mode);
      }else{
        const mate=this.team[1-h.id];
        if(dash&&h.dashDir*(mate.x-h.x)>=0){
          this.boom(h,true,power);
        }else if(full){
          h.anchor={...from,left:3,power};h.string=3;this.emit('anchor',from);
        }else{
          h.string=2.2;
          for(const note of [-1,1])this.launch(h,from,aim,525,(dash?22:10)*power,{note,radius:11});
        }
      }
      this.emit(type==='blade'?'slashSound':type==='harp'?'pluck':'shoot',h);
    }
    slash(h,c,power,full,dash){
      const step=full?4:dash?5:h.chain?h.combo%3+1:1;
      h.combo=step>3?0:step;h.chain=.82;
      const r=[0,101,119,131,152,108][step],face=dash?h.dashDir:h.dir;
      if(full){h.vy=-465;h.ground=false;h.coyote=0}
      if(dash){
        h.x=clamp(h.x+face*67,16,624);
        this.bullets.push({...c,x:h.x,type:'blade',id:h.id,linear:true,scar:true,age:0,damage:15*power});
      }
      let hit=false;
      for(const e of this.enemies){
        const dx=(e.x-c.x)*face,dy=e.y-c.y,pad=e.boss?30:14;
        const inside=full?Math.abs(dx)<76+pad&&dy<34&&dy>-r-pad:
          dist(c,e)<r+pad&&(step===3||dx>=-24-pad)&&(step!==1||Math.abs(dy)<68+pad);
        if(inside&&e.hp){
          hit=true;this.hit(e,[0,17,19,30,43,25.5][step]*power,'blade',h.id,step>=3?2:1);
        }
      }
      this.emit('arc',{...c,face,step,r,hit});
      if(hit&&!h.ground&&!dash&&!full&&h.bounces<3){
        h.vy=-205;h.bounces++;this.emit('bounce',h);
      }
    }
    land(h){
      const {power,y}=h.slam;h.slam=null;
      const c={x:h.x,y:h.y-18},n=power*(h.y===300&&h.y-y>=65?1.4:1);
      this.emit('slam',c);
      for(const e of this.enemies)if(Math.abs(e.x-h.x)<68&&e.y>h.y-214)this.hit(e,34*n,'bell',h.id);
      for(const side of [-1,1])this.launch(h,c,side<0?Math.PI:0,510,20*n,{radius:34,ice:true});
    }
    aimArrow(h,c,mode){
      const tap=mode==='tap',dash=mode==='dash';
      const facing=dash?h.dashDir:h.dir;
      const forward=this.enemies.filter(e=>e.hp&&(e.x-c.x)*facing>=0);
      const slope=e=>Math.atan2(e.y-c.y,Math.abs(e.x-c.x));
      const aim=forward.sort((a,b)=>Math.abs(slope(a))-Math.abs(slope(b)))[0];
      const pitch=aim?slope(aim):-.09;
      const angle=tap?clamp(pitch,-.55,.38):pitch;
      const dx=facing*Math.cos(angle),dy=Math.sin(angle);
      const edge=(v,d,max)=>d>0?(max-v)/d:d<0?-v/d:Infinity;
      const length=Math.min(edge(c.x,dx,640),edge(c.y,dy,360));
      return {dx,dy,length,forward};
    }
    arrow(h,c,power,mode){
      const perfect=mode==='perfect',dash=mode==='dash';
      const {dx,dy,length,forward}=this.aimArrow(h,c,mode);
      if(mode==='tap'){
        this.launch(h,c,Math.atan2(dy,dx),915,15*power,{cap:2,radius:5});return;
      }
      this.emit('ray',{...c,dx,dy,length,id:h.id,perfect});
      if(perfect){this.gain(8);this.emit('perfect',h)}
      for(const e of forward){
        const x=e.x-c.x,y=e.y-c.y;
        if(x*dx+y*dy>=0&&Math.abs(x*dy-y*dx)<(e.boss?34:20))
          this.hit(e,(dash?32:48)*(perfect?1.45:1)*power,'bow',h.id,2);
      }
    }
    boom(h,shield,power=this.power(h)){
      const mate=this.team[1-h.id],c={x:(h.x+mate.x)/2,y:(h.y+mate.y)/2-19};
      this.area(h,c,190,48*power,2);
      h.string=h.taut=0;h.anchor=null;
      if(shield)for(const p of this.living)p.shield=Math.max(p.shield,.85);
      this.emit('boom',c);
    }
    strings(h){
      const [a,b]=this.team.map(p=>({x:p.x,y:p.y-19}));
      return h.anchor?[[a,b],[a,h.anchor],[b,h.anchor]]:[[a,b]];
    }
    sustain(h,dt){
      const power=h.anchor?.power||this.power(h),c={x:h.x,y:h.y-19};
      if(h.kit[0]==='bell'){
        if(h.spin)for(const e of this.enemies)if(dist(e,c)<102&&!h.spinHit.has(e)){
          this.hit(e,34*(h.spinPower||power),'bell',h.id);h.spinHit.add(e);
        }
        h.bells=h.bells.filter((b,i)=>{
          const a=this.time*(h.spin?14:4)+i*2*Math.PI/h.bells.length;
          b.x=c.x+Math.cos(a)*(h.spin?85:36);b.y=c.y+Math.sin(a)*(h.spin?55:24);
          if(this.barrier||!this.enemies.some(e=>dist(e,b)<(e.boss?40:23)))return true;
          this.area(h,b,68,19*power);this.emit('frost',b,68);return false;
        });
      }
      if(h.anchor&&(h.anchor.left-=dt)<=0)h.anchor=null;
      const mate=this.team[1-h.id];
      if(!mate.hp||!h.string&&!h.anchor){h.taut=0;return}
      const d=dist(h,mate),side=Math.sign(h.x-mate.x);
      if(d>240&&!h.taut)h.taut=side;
      if(h.taut&&(d<100||side!==h.taut)){this.boom(h,false,power);return}
      if(h.pulse||this.barrier)return;
      h.pulse=.16;
      const segments=this.strings(h);
      for(const e of this.enemies){
        if(segments.some(([a,b])=>{
          const x=b.x-a.x,y=b.y-a.y;
          const t=clamp(((e.x-a.x)*x+(e.y-a.y)*y)/(x*x+y*y||1),0,1);
          return Math.hypot(e.x-a.x-t*x,e.y-a.y-t*y)<(e.boss?40:23);
        })){
          this.hit(e,(h.taut?7:5)*power,'harp',h.id);this.emit('noteHit',e);
        }
      }
    }
    projectiles(dt){
      for(const s of this.stars){
        s.delay-=dt;
        if(s.delay>0)continue;
        const target=this.enemies.find(e=>e.hp>0);
        if(!target)continue;
        if(s.echo)this.bullets.push({type:'echo',x:s.x,y:s.y,target,damage:18,bend:s.side*1.1,age:0});
        else this.bullets.push({type:'meteor',id:s.id,x:target.x-68+s.side*52,y:-20,target,damage:24*(s.scale||1),bend:0,age:0});
      }
      this.stars=this.stars.filter(s=>s.delay>0);
      // 碰撞可在遍历中追加反弹弹体，留到下一模拟步。
      const active=this.bullets;this.bullets=[];
      const kept=active.filter(b=>{
        if(this.barrier&&b.type!=='fan')return false;
        b.age+=dt;
        if(b.linear)return this.advance(b,dt);
        if(!b.target.hp)b.target=this.enemies.find(e=>e.hp>0);
        const e=b.target;if(!e||b.age>3)return false;
        const angle=Math.atan2(e.y-b.y,e.x-b.x)+b.bend*Math.max(0,1-b.age*4);
        const speed=b.type==='meteor'||b.comet?615:b.type==='echo'||b.type==='reflect'?560:437;
        b.vx=Math.cos(angle)*speed;b.vy=Math.sin(angle)*speed;
        b.x+=b.vx*dt;b.y+=b.vy*dt;
        // 合体追弹没有个人编号，引爆泡泡计入合体伤害，仍按泡泡规则充能。
        this.pop(b,20,b.type==='echo'?'bond':b.id);
        if(dist(e,b)>(e.boss?27:13))return true;
        this.hit(e,b.damage,b.type==='echo'?'bond':b.type,b.id);
        if(b.comet)for(const m of this.enemies)if(m!==e&&dist(e,m)<112)this.hit(m,b.damage,b.type,b.id);
        return false;
      });
      this.bullets=this.shift?[]:kept.concat(this.bullets);
    }
    begin(e,repeat=false){
      const team=this.living;if(!team.length)return;
      const target=team[(e.turn+e.k)%team.length];
      const special=!repeat&&this.special(e,target);
      if(special==='custom')return;
      const type=repeat?e.action.type:special||(e.kind==='snow'?'pillar':'fan');
      const x=target.x,y=target.y-21;
      const duration=type==='moon'?1.98:type==='dash'?repeat?.89:1.12:type==='wave'?1:type==='pillar'?1.14:.86;
      const a={type,label:moves[type],duration,left:duration,repeat,x,y,dir:e.x>320?-1:1,risk:0,resolved:0};
      if(type==='pillar'){
        a.xs=[x];a.w=e.boss?61:47;
        if(e.boss){
          for(const px of [x-167,x+167,...(e.rage||this.hard?[x-334,x+334]:[])])if(px>0&&px<640)a.xs.push(px);
          if(e.kind!=='fox')a.label=e.kind==='dragon'?'冰柱':'星坠';
        }
      }else if(type==='dash'){
        a.y=repeat?205:274;
      }else if(type==='moon'){
        a.x=[156,468,284,411][e.turn%4];a.w=e.rage?137:176;
        a.x=clamp(a.x,x-295,x+295);a.base=a.x;
      }else if(type==='wave'){
        a.dir=repeat?1:-1;if(e.kind==='eclipse')a.label='月影潮';
      }else{
        a.n=e.boss?(e.rage?7:5)+(this.hard?2:0):e.kind==='wisp'?3:1;
        a.spread=e.boss?.255:.32;
      }
      if(!repeat)e.turn++;
      e.action=a;this.emit('warn',e);
    }
    dodge(p,attack){
      // 扇形光弹共享本次攻击的标记，每位玩家只结算一次。
      const bit=1<<p.id;
      if(attack.resolved&bit)return;
      attack.resolved|=bit;
      if(!p.hp||!p.grace&&(p.inv||p.shield))return;
      if(p.grace)p.dashCD=decay(p.dashCD,.4);
      this.report.dodges[p.id]++;
      this.gain(6+(p.grace&&this.talent==='otter'?4:0));
      if(p.grace)this.resonate(p);
      if(p.rune==='evade_bolt'){
        this.gain(4);const target=this.nearest(p);
        if(target)for(const bend of [-1,1])this.bullets.push({type:'wand',id:p.id,x:p.x,y:p.y-20,target,damage:18*p.power,bend,age:0});
      }
      this.emit('dodge',p,p.grace&&this.talent==='otter'?10:6);
    }
    release(e,a){
      if(a.custom){this.launchSpecial(e,a);return}
      const {type,x,y,dir}=a;
      const damage=e.boss?(type==='moon'?3:2):1;
      // 冲刺和冰浪还要等到真正越过角色才给奖励，避免跳早落地挨打也计闪避。
      for(const p of this.living)if(threatened(a,p))a.risk&=~(1<<p.id);
      if(type==='fan'){
        const speed=(e.boss?193:142)*(e.rage?1.19:1)*(this.hard?1.17:1)*(this.hasContract("swift")?1.15:1);
        const angle=Math.atan2(y-e.y,x-e.x);
        for(let i=0;i<a.n;i++){
          const r=angle+(i-(a.n-1)/2)*a.spread;
          this.attacks.push({type:'orb',x:e.x,y:e.y,vx:Math.cos(r)*speed,vy:Math.sin(r)*speed,life:5,damage:1,kind:e.kind,source:a,graze:0,sender:e.k});
        }
      }else if(type==='dash'){
        a.run=.82;a.ox=e.x;this.emit('rush',e);return;
      }else if(type==='wave'){
        this.attacks.push({type,x:dir>0?-10:650,y:284,vx:dir*321,vy:0,life:2.15,damage,kind:e.kind,source:a});
      }else{
        for(const p of this.living){
          if(threatened(a,p)){
            if(p.grace&&type==='pillar')this.dodge(p,a);
            else this.hurt(p,damage,type==='moon');
          }
          else if(a.risk&(1<<p.id))this.dodge(p,a);
        }
        if(type==='pillar'&&e.kind==='fox'&&e.rage)for(const x of a.xs)this.risk('fire',{x:x+55,y:65},{x:x+55,y:300},.55,.19,22);
        this.emit('burst',a);
      }
      if(type==='wave'&&(e.rage||this.hard)&&!a.repeat){this.begin(e,true);return}
      this.recover(e);
    }
    recover(e){
      e.action=null;
      e.wait=(e.boss?(e.rage?.57:1.08):1.73+e.k*.29)*(this.hard?.68:1)*(this.hasContract("swift")?.8:1);
    }
    enemy(e,dt){
      if(this.barrier)return;
      e.stun=decay(e.stun,dt);if(e.stun>0)return;
      e.age+=dt;
      const a=e.action;
      if(a?.run){
        a.run=decay(a.run,dt);
        e.x=a.ox+((a.dir<0?56:584)-a.ox)*(1-a.run/.82);
        for(const p of this.living){
          const ahead=(e.x-p.x)*a.dir;
          if(Math.abs(ahead)<40&&threatened(a,p)){
            this.contact(p,a,2);
          }else if(ahead>=40&&(a.risk&(1<<p.id)))this.dodge(p,a);
        }
        if(!a.run){
          e.bx=e.x<320?133:498;
          if((e.rage||this.hard)&&!a.repeat)this.begin(e,true);else this.recover(e);
        }
      }else if(a){
        if(a.type==='moon'&&e.rage&&a.base!=null)a.x=clamp(a.base+Math.sin((a.duration-a.left)*1.35)*93,76,564);
        if(a.type==='dash'){
          e.y=ease(e.y,a.y,315*dt);e.x=ease(e.x,a.dir<0?576:64,300*dt);e.dir=a.dir;
        }
        if(a.left<=.25+1e-8&&a.type!=='fan'){
          for(const p of this.living)if(!p.shield&&!p.inv&&threatened(a,p))a.risk|=1<<p.id;
        }
        a.left=decay(a.left,dt);
        if(!a.left)this.release(e,a);
      }else{
        const offset=e.age*(e.boss?.88:1.28)+e.k*2;
        const cx=e.bx+Math.sin(offset)*(e.boss?66:107);
        e.x=ease(e.x,clamp(cx,60,578),dt*158);
        e.y=ease(e.y,e.by+Math.sin(offset*1.73)*31,dt*195);
        if(e.base){e.x=e.base.x+e.base.w/2+(e.kind==='crab'?Math.sin(offset)*38:0);e.y=e.base.y-20}
        e.dir=(this.living[0]?.x??320)>e.x?1:-1;
        e.wait-=dt;
        if(e.wait<=0)this.begin(e);
      }
    }
    reflectOrb(b,p){
      const target=this.enemies.find(e=>e.hp&&e.k===b.sender)||this.enemies.find(e=>e.hp);
      if(!target)return;
      (b.source||b).resolved|=1<<p.id;
      this.bullets.push({type:'reflect',x:b.x,y:b.y,vx:-b.vx,vy:-b.vy,id:p.id,target,damage:44*(p.reflectScale||1),bend:0,age:0});
      if(p.flowerMirror)this.heal(p,1);
      this.resonate(p);this.emit('rebound',p);
    }
    contact(p,a,damage){
      if(p.grace){this.dodge(p,a);a.evaded=(a.evaded||0)|(1<<p.id)}
      else if(!(a.evaded&(1<<p.id))){a.resolved|=1<<p.id;this.hurt(p,damage)}
    }
    hazards(dt){
      this.attacks=this.attacks.filter(b=>{
        if(b.fireFan&&!b.returned&&b.life<1.6){b.vx*=-1;b.vy*=-1;b.returned=true}
        if(b.petal)b.vy+=95*dt;
        if(this.lamp&&dist(b,this.lamp)<25){this.lamp.hp=Math.max(0,this.lamp.hp-1);return false}
        const speed=b.slow?.35:1;
        b.slow=decay(b.slow||0,dt);b.life-=dt*speed;b.x+=b.vx*dt*speed;b.y+=b.vy*dt*speed;
        if(b.type==='orb'){
          // 两人站在一起时先检测镜面，不能让另一人的判定框吃掉光弹。
          const mirror=this.team.find(p=>p.hp&&p.mirror&&Math.hypot(b.x-p.x,b.y-p.y+21)<34);
          if(mirror){this.reflectOrb(b,mirror);return false}
        }
        for(const p of this.living){
          const dx=b.x-p.x,dy=b.y-(p.y-21),bit=1<<p.id,a=b.source||b;
          if(b.type==='wave'){
            if(Math.abs(dx)<24&&p.y>265){
              this.contact(p,a,b.damage);
            }else if(dx*Math.sign(b.vx)>=24&&(a.risk&bit))this.dodge(p,a);
          }else if(Math.abs(dx)<16&&Math.abs(dy)<24){
            this.contact(p,a,b.damage);return false;
          }else if(Math.abs(dx)<24&&Math.abs(dy)<32){
            if(!p.inv&&!p.shield)b.graze|=bit;
          }else if((b.graze&bit)&&dx*b.vx+dy*b.vy>0){
            this.dodge(p,a);
          }
        }
        return b.life>0&&b.x>-32&&b.x<672&&b.y>-45&&b.y<345;
      });
    }
    assist(dt){
      if(!this.pet)return;
      this.petPulse=decay(this.petPulse,dt);
      this.petWait=decay(this.petWait,dt);
      if(this.petWait||!this.enemies.some(e=>e.hp)||this.barrier&&this.pet.id==='cat')return;
      const {id,lv}=this.pet;
      const p=this.living.sort((a,b)=>a.hp/a.max-b.hp/b.max)[0];
      if(!p)return;
      if(id==='otter'){
        const target=this.nearest(p);
        this.bullets.push({type:'cat',otter:true,target,x:p.x,y:p.y-35,bend:.65,age:0,damage:18+6*lv});
        p.shield=Math.max(1,p.shield);this.petWait=8;
      }else if(id==='bunny'){
        if(p.hp===p.max&&!this.talent)return;
        const heal=lv>=4?2:1,overflow=Math.max(0,p.hp+heal-p.max);
        this.heal(p,heal);this.petWait=15-lv;
        if(overflow&&this.talent==='bunny'){
          p.shield=Math.max(p.shield,overflow);
          this.emit('fluff',p,overflow);
        }
      }else if(id==='fox'){
        this.freezeFor(.6+lv*.15);this.petWait=15-lv;
      }else{
        this.hit(this.enemies.find(e=>e.hp),15+5*lv,'cat');this.petWait=7;
      }
      this.petWait*=this.cdRate;
      this.petPulse=.7;this.emit('assist',p);
    }
    step(dt,keys=[{},{}],bond=false){
      if(this.result)return;
      if(!this.started){
        if(!keys.some(k=>k.dir||k.jump||k.skill||k.attack||k.attackHold||k.dash)&&!bond)return;
        this.started=true;
      }
      this.time+=dt;
      if(this.shift){
        if((this.shift.left-=dt)<=1e-8){
          const rift=this.shift.rift;this.shift=null;
          if(this.endless){this.buildAct(2);this.emit('rift',this.enemies[0])}
          else this.loadAct(rift?2:this.act+1);
        }
        return;
      }
      this.spark=decay(this.spark,dt);
      if(this.level.boss&&this.enemies.length&&this.hasContract('volatile')&&(this.fallClock-=dt)<=0){
        this.fallClock+=18;
        const h=this.living[0];
        if(h){const p={x:h.x,y:h.y-20};this.risk('starfall',p,p,1.1,.2,38,2)}
      }
      this.terrain(dt);
      this.hug=decay(this.hug,dt);
      this.healAura(dt);
      if(bond)this.bond();
      const lead=this.living[0];
      for(const h of this.team){
        for(const s of ['cd','reload','shield','inv','cast','attack','mirror','flowerMirror','dashCD','dash','grace','follow','chain','spin','pulse','string'])h[s]=decay(h[s],dt);
        if(!h.dash&&Math.abs(h.vx)>h.speed*(this.spark?1.15:1))h.vx=0;
        let key=keys[h.id]||{};
        if(this.solo){
          if(h===lead)key={...keys[0],skill:keys[0].skill||key.skill};
          else if(h.hp){
            const ai=this.auto(h,lead);
            key={...ai,skill:key.skill||ai.skill};
          }
        }
        if(h.hp&&this.prison?.h===h)continue;
        if(!this.hug)this.move(h,key,dt);
        if(key.skill)this.cast(h);
        if(h.hp&&!this.hug)this.action(h,key,dt);
        this.interact(h);
        if(h.hp&&this.pickup&&Math.abs(h.x-this.pickup.x)<25&&Math.abs(h.y-21-this.pickup.y)<31){
          this.emit('pickup',this.pickup,this.starGain);this.pickup=null;this.gain(this.starGain);
        }
        if(!h.hp){
          h.rescue=this.revivesLeft>0&&this.near?h.rescue+dt:0;
          if(h.rescue>=this.currentRescueTime-1e-8)this.revive(h);
        }
      }
      for(const h of this.living)this.sustain(h,dt);
      this.assist(dt);this.projectiles(dt);
      this.enemies=this.enemies.filter(e=>e.hp>0);
      if(!this.freeze&&!this.shift)this.field(dt);
      if(!this.living.length){this.finish('loss');return}
      if(!this.endless){
        this.progress(dt);
        if(this.result||this.shift)return;
        if(!this.enemies.length){
          this.attacks=[];this.freeze=decay(this.freeze,dt);
          return;
        }
      }
      if(!this.enemies.length){
        this.attacks=[];this.bullets=[];this.stars=[];this.risks=[];this.freeze=0;
        if(this.pickup)return;
        if(this.level.boss||this.waveNo===this.level.waves.length){this.finish('win');return}
        this.waveWait+=dt;
        if(this.waveWait>1.22)this.spawn();
        return;
      }
      for(const e of this.enemies)e.flash=decay(e.flash,dt);
      if(this.freeze>0)this.freeze=decay(this.freeze,dt);
      else{
        for(const e of this.enemies)this.enemy(e,dt);
        this.hazards(dt);
      }
      if(!this.living.length)this.finish('loss');
    }
    finish(result){
      this.result=result;
      if(result==='win'&&!this.trial&&!this.endless)this.grade=gradeFor(this);
      this.emit(result);
    }
  }
  window.StarBattle={Battle,heroStats,contracts,runes,gradeFor,items,names,stages,defaults,hpFor,skillCD,levelAt,comboFor,itemOpen,itemHint,petTalents};
  if(typeof module==='object'&&module.exports){require('./star-acts.js');require('./star-dawn.js')}
})();
