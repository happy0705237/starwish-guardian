'use strict';
// 每幕的台面坐标、机关和目标都是只读蓝图。计时和触发状态归战斗实例所有。
(() => {
  const {Battle,stages,names}=window.StarBattle;
  Object.assign(names,{jelly:'泡影水母',crab:'礁壳蟹',bee:'花灯蜂',vine:'藤蔓花精',cloudling:'云翼偶',sentinel:'星环卫',whale:'潮音鲸灵',stag:'晨露鹿王',phoenix:'破晓炽凤'});
  const sequel=[
    ['贝壳栈道','第 502 天，海风把一张会唱歌的海图吹到了窗前。','踩上潮汐木板拾星。戳破泡泡反击，绕到蟹壳背后，最后守住船灯。','小船停在灯塔下。海獭把一枚空壳贴到媛媛耳边，里面有一头鲸在哼歌。'],
    ['潮音鲸灵','深海送来一段低音，浪尖升起一座会游泳的小岛。','借喷泉躲浪。半血踩响三枚海螺，流霞扇也能串响。','第一枚晨曦音符从海螺中滚出来。海獭跟着跳上了船，我们给它取名叫浪花。','whale',6600],
    ['风车花坡','风车转得飞快，竟然把我们的船吹到了山上。','踩气流高跳，迎风冲刺。最后点亮两侧风铃，清除蜂群。','我们把船系在风车脚下。花丛里有一行湿漉漉的蹄印，旁边是两朵并排的花苞。'],
    ['晨露鹿王','樱枝抖落一场小雨，水珠里映出四头一模一样的鹿。','找金角真身。四秒内碰亮左右花苞，或用星弦穿过两朵。','第二枚音符挂在鹿角上。dandan 踮起脚去摘，连人带音符被吹上了云端。','stag',6900],
    ['云端星梯','晴光照着一半台阶，另一半还睡在星影里。','浮台闪烁时换色。最后一幕跳起冲刺穿过三道星环。','天门外的钟架空空的。媛媛拉住我的手，我们听见云海下传来巨大的心跳声。'],
    ['破晓炽凤','晨钟藏在一对金色翅膀里，只差最后一个音。','各接一股星流，再靠近拥抱。涅槃后冲刺穿过旋转光束。','第三枚音符落进我们紧握的手。云海升起一口金钟，两个人一起推，钟声一路追上了太阳。','phoenix',8600]
  ];
  for(const [title,intro,tip,story,boss,hp] of sequel)stages.push({title,intro,tip,story,boss,hp,outfit:[2,4,11][Math.floor((stages.length-6)/2)]});
  const act=(name,geom,traits='',mobs='',star=null)=>({name,plats:geom.map(([x,y,w=108])=>[x,y,w]),traits:traits.split(' ').filter(Boolean),mobs:mobs?mobs.split(' '):[],star});
  const path=[[96,232],[266,169],[438,230]],low=[[122,239],[268,219],[422,239]],high=[[75,223],[267,149],[469,222]];
  const hall=(name,traits,star=1)=>act(name,[[106,238],[268,226],[454,232]],'hall '+traits,'',star);
  const boss=(name,geom=low,traits='')=>act(name,geom,traits);
  const chapters=[
    [act('枫林桥头',stages[0].plats,'','bat bat',0),act('断桥浮舟',[[148,230,128],[385,228,132]],'movingPlat','bat bat',1),act('红枫亭尽',path,'lanternProp elite','bat bat',0)],
    [hall('鸟居火道','spring fire'),boss('霞光古桥',stages[1].plats),boss('血月枫阁',high)],
    [act('雪村冰巷',low,'iceFloor','snow bat',2),act('冻湖铃桥',path,'bellProp','snow snow bat',0),act('钟楼暖灯防卫',[[114,232],[411,225]],'defendLamp','snow bat snow snow')],
    [hall('裂冰湖道','iceFloor cloudPlat breath'),boss('冰湖钟台',stages[3].plats),boss('极光冰穹',path,'movingPlat tide')],
    [act('星门港栈',path,'portalPair','wisp snow',0),act('浮云星桥',high,'cloudPlat','wisp bat wisp',2),act('双星望月台',low,'switchPads elite','wisp wisp')],
    [hall('碎星长阶','cloudPlat surge'),boss('蚀月古殿',stages[5].plats),boss('破晓星穹',high,'phasePlat')],
    [act('潮汐码头',low,'movingPlat tide','jelly crab',2),act('珍珠浅滩',high,'shell','jelly jelly crab',0),act('沉船甲板',[[84,226],[436,220]],'defendLamp','crab jelly jelly crab')],
    [hall('礁石灯塔','surge tide'),boss('汐湾海面',low,'fountain'),boss('星潮漩涡海',high,'movingPlat tide fountain')],
    [act('风车草坡',high,'windColumn','bee bee vine',0),act('蒲公英索桥',[[86,223],[269,182],[451,219]],'breeze','vine bee bee',2),act('花神亭院',low,'switchPads elite','bee vine')],
    [hall('向日葵花径','spring thorn'),boss('明媚樱谷',path,'windColumn'),boss('萤火夜樱林',low,'breeze windColumn')],
    [act('晴云栈台',path,'cloudPlat portalPair','cloudling cloudling',2),act('日晷光廊',low,'phasePlat','sentinel cloudling',0),act('天门星环',high,'rings elite','sentinel sentinel')],
    [hall('晨钟光阶','movingPlat tide',2),boss('炽金云殿',low),boss('万丈日出云海',path,'movingPlat tide')]
  ];
  stages.forEach((s,i)=>{
    s.par=[65,72,85,88,88,102,92,96,95,108,105,120][i];
    s.acts=chapters[i];s.plats=s.acts[s.boss?1:0].plats;
    if(!s.boss){
      for(const a of s.acts){
        a.waves=a.traits.includes('defendLamp')?[a.mobs.slice(0,2),a.mobs.slice(2),[a.mobs[0],a.mobs[1]]]:
          [a.mobs,[...a.mobs].reverse().slice(0,2)];
      }
      s.waves=s.acts.flatMap(a=>a.waves);
      s.route=s.acts.filter(a=>a.star!==null).map(a=>a.star);
    }
  });
  const hp={bat:250,snow:265,wisp:435,jelly:270,crab:310,bee:400,vine:445,cloudling:525,sentinel:565};
  // 试炼连续作战、无尽逐段加压，保留原曲线，不叠加主线时长调整。
  const challengeHp={bat:90,snow:146,wisp:211,jelly:155,crab:192,bee:150,vine:180,cloudling:195,sentinel:220,
    fox:1800,dragon:2750,eclipse:3850,whale:3300,stag:3900,phoenix:4700};
  const center=p=>p.x+p.w/2;
  const near=(p,q,r)=>Math.hypot(p.x-q.x,p.y-q.y)<r;
  const body=h=>({x:h.x,y:h.y-20});
  const dec=(v,dt)=>Math.max(0,(v||0)-dt);
  const clamp=x=>Math.min(624,Math.max(16,x));
  Object.assign(Battle.prototype,{
    has(key){return this.scene?.traits.includes(key)},
    buildAct(i){
      this.act=i;this.actWave=0;this.waveWait=0;this.scene=this.level.acts[i];this.elapsed=0;
      this.attacks=[];this.bullets=[];this.stars=[];this.risks=[];this.nodes=[];this.prison=null;
      this.lamp=null;this.gate=false;this.pickup=null;this.gust=0;this.fountain=0;this.padTime=0;
      const geom=this.hard&&this.level.boss&&i===1?this.level.plats:this.scene.plats;
      this.platforms=geom.map(([x,y,w],k)=>{
        if(this.hard&&!this.level.boss)x+=k%2?-18:14;
        return {x,y,w,bx:x,by:y,k};
      });
      this.floor=[...this.platforms,{x:0,y:300,w:640}];
      for(const h of this.team){
        h.wardHit=Number(h.rune==='vanguard_ward');h.doubleJump=false;h.ride=null;h.portal=0;h.root=0;
        if(i!==2||!this.level.boss)Object.assign(h,{x:68+h.id*56,y:300,vx:0,vy:0,ground:true,airDash:false,extraDash:false,dash:0});
      }
      const node=(kind,x,y,n=1)=>this.nodes.push({kind,x,y,n});
      for(const k of ['bellProp','lanternProp','shell'])if(this.has(k))node(k,320,253,k==='shell'?1:3);
      if(this.has('switchPads'))for(const x of [112,528])node('pad',x,285);
      if(this.has('rings'))for(const x of [144,320,496])node('ring',x,202);
      if(this.has('spring'))for(const x of [154,414])node('spring',x,295);
      if(this.has('defendLamp'))this.lamp={x:this.index===6?467:320,y:270,hp:12,left:this.hard?28:24,second:false};
      if(this.scene.star!==null){
        const p=this.platforms[this.scene.star];
        this.pickup={x:center(p),y:p.y-28,platform:p};
      }
    },
    loadAct(i){
      this.buildAct(i);
      if(!this.level.boss)this.waveNo=this.level.acts.slice(0,i).reduce((n,a)=>n+a.waves.length,0);
      if(this.has('hall'))this.enemies=[];
      else if(i!==2||!this.level.boss)this.spawn();
      if(i===2&&this.level.boss){
        const e=this.enemies[0];e.turn=0;e.x=e.bx=486;e.y=e.by=157;
        this.emit('rift',e);
      }
    },
    passage(rift=false){
      if(this.shift)return;
      this.shift={left:rift?.45:.35,total:rift?.45:.35,rift};
      this.attacks=[];this.bullets=[];this.stars=[];this.risks=[];this.freeze=0;this.prison=null;
      this.emit('passage',this.shift);
    },
    objective(){
      if(this.gate)return this.solo?'向右进入星门':'一起进入星门';
      if(this.has('hall'))return this.pickup?'拾星 · 避开伏击':'星门充能 '+Math.ceil(10-this.elapsed)+' 秒';
      if(this.lamp)return '守灯 '+Math.ceil(this.lamp.left)+' 秒 · '+this.lamp.hp+'/12';
      if(!this.level.boss&&this.actWave===1&&!this.enemies.length)return '下一波即将抵达';
      if(this.has('rings'))return this.nodes.every(o=>o.on)?'星环已亮 · 清敌':'冲过星环 '+this.nodes.filter(o=>o.kind==='ring'&&o.on).length+'/3';
      if(this.has('switchPads'))return this.nodes.every(o=>o.on)?'双印已亮 · 清敌':'点亮双印 '+this.nodes.filter(o=>o.kind==='pad'&&o.on).length+'/2';
      return this.actWave+'/2 波 · '+(this.pickup?'清敌拾星':'清敌');
    },
    progress(dt){
      if(this.lamp){
        if(!this.lamp.hp){this.finish('loss');return}
        if(this.actWave===1&&this.lamp.left<=(this.hard?19:16)){this.lamp.second=true;this.spawn(true)}
        if(this.actWave===2&&this.lamp.left<=(this.hard?10:8))this.spawn(true);
        if(!this.lamp.left){this.finish('win');return}
      }
      if(this.level.boss&&!this.has('hall')){
        if(!this.enemies.length)this.finish('win');
        return;
      }
      if(!this.level.boss&&!this.lamp&&!this.enemies.length&&this.actWave<this.scene.waves.length){
        if((this.waveWait+=dt)>=.75-1e-8)this.spawn();
        return;
      }
      if(this.lamp||this.enemies.length||this.pickup||this.nodes.some(o=>['pad','ring'].includes(o.kind)&&!o.on)||this.has('hall')&&this.elapsed<10)return;
      if(this.act===2){this.finish('win');return}
      if(!this.gate){this.gate=true;this.emit('gate')}
      if(this.solo?this.living[0]?.x>=584:this.team.every(h=>h.hp?h.x>=584:this.revivesLeft<=0))this.passage();
    },
    terrain(dt){
      this.elapsed+=dt;
      const t=this.elapsed;
      if(this.lamp)this.lamp.left=dec(this.lamp.left,dt);
      if(this.has('hall')&&!this.gate)this.hallAttack(t,dt);
      this.fog=this.index===8&&this.has('switchPads')&&this.nodes.some(o=>!o.on);
      this.gust=this.has('breeze')?Math.sin(t*1.55)*70:0;
      this.fountain=dec(this.fountain,dt);
      for(const p of this.platforms){
        const x=p.x,y=p.y;
        if(this.has('movingPlat')){
          const phase=t*1.6+p.k*Math.PI;
          if(this.has('tide'))p.y=p.by+Math.sin(phase)*18;
          else p.x=p.bx+Math.sin(phase)*64;
        }
        if(this.has('phasePlat')){
          p.off=Math.floor(t/3.2)%2!==p.k%2;p.blink=t%3.2>=2.4;
        }
        if(this.has('cloudPlat')&&p.expire){
          p.off=t+1e-8>=p.expire;p.blink=t>=p.expire-.55;
          if(t+1e-8>=p.expire+2.4){p.expire=0;p.off=p.blink=false}
        }
        for(const h of this.team)if(h.ride===p){
          if(p.off){h.ride=null;h.ground=false}
          else if(h.ground){h.x=clamp(h.x+p.x-x);h.y=p.y}
        }
        if(this.pickup?.platform===p)Object.assign(this.pickup,{x:center(p),y:p.y-28});
      }
      if(this.prison){
        const q=this.prison;q.left-=dt;
        if(!q.h.hp||q.left<=0)this.prison=null;
        else if(this.solo&&this.pet&&q.left<1.75)this.rescueIce();
      }
      if(this.padTime&&(this.padTime=dec(this.padTime,dt))===0&&this.barrier==='stag')this.createSeals();
      for(const o of this.nodes)o.cool=dec(o.cool,dt);
      for(const h of this.team){
        h.boost=dec(h.boost,dt);h.portal=dec(h.portal,dt);
        if(!h.hp||h.dash||this.prison?.h===h)continue;
        h.x=clamp(h.x+this.gust*dt);
        if((this.has('windColumn')||this.fountain)&&[202,395].some(x=>Math.abs(h.x-x)<25)&&h.y>133){
          h.vy=Math.min(h.vy,-252);h.ground=false;
        }
      }
    },
    onFloor(h,p){
      h.ride=p;h.extraDash=false;
      if(this.has('cloudPlat')&&p.k!=null&&!p.expire)p.expire=this.elapsed+1.6;
    },
    warp(o){
      if(!this.has('portalPair')||this.gate||o.portal||o.x>18&&o.x<622)return;
      o.x=o.x<320?600:40;o.portal=.45;this.emit('portal',o);
    },
    interact(h){
      if(!h.hp)return;
      this.warp(h);
      const c=body(h);
      for(const o of this.nodes){
        if(o.kind==='spring'&&h.vy>=0&&h.y>277&&Math.abs(o.x-h.x)<22){
          h.vy=-654;h.ground=false;h.dash=0;this.emit('spring',h);
        }
        if(o.kind==='ring'&&h.dash&&near(o,c,38)||o.kind==='pad'&&near(o,c,35))this.trigger(o,h.id);
      }
      if(this.prison&&this.solo&&this.prison.h!==h&&near(c,body(this.prison.h),74)&&this.prison.left<2.15)this.rescueIce();
      const e=this.enemies[0];
      if(e?.action?.illusion&&(h.dash||h.mirror)&&near(c,e,50))this.dispel(e);
      if(h.dash){
        this.pop(c,38,h.id);
        for(const e of this.enemies)if(e.kind==='crab'&&near(c,e,42))e.stun=1.4;
      }
      if(['whale','stag'].includes(this.barrier)&&h.kit[0]==='harp'&&(h.string||h.anchor)){
        for(const s of this.seals.slice())if(this.strings(h).some(([a,b])=>this.lineDist(s,a,b)<38))this.touch(s,h);
      }
      for(const s of this.seals.slice())if(near(c,s,35))this.touch(s,h);
    },
    trigger(o,id){
      if(o.on||o.cool)return;
      o.cool=.16;
      if(--o.n>0){this.emit('note','再击打 '+o.n+' 次');return}
      o.on=true;this.emit('chime',o);
      if(o.kind==='shell'){o.kind='spring';o.y=295}
      if(o.kind==='bellProp')this.freezeFor(2);
      if(o.kind==='bellProp'||o.kind==='lanternProp'||o.kind==='pad'&&this.nodes.filter(v=>v.kind==='pad').every(v=>v.on)){
        this.emit('shock',o);
        for(const e of this.enemies)this.hit(e,o.kind==='pad'?235:o.kind==='lanternProp'?93:15,'prop',id);
      }
      if(o.kind==='core'||o.kind==='sun'){
        const e=this.enemies[0];if(e)this.weaken(e,.7);
        if(o.kind==='core')this.nodes.push({kind:'pearl',x:o.x,y:o.y,n:1});
      }
    },
    strike(c,r,h){
      if(this.prison&&this.prison.h!==h&&near(c,body(this.prison.h),r))this.rescueIce();
      for(const o of this.nodes)if(!['spring','ring','pearl'].includes(o.kind)&&near(o,c,r))this.trigger(o,h.id);
      this.pop(c,r,h.id);
    },
    createSeals(){
      const e=this.barrier,ids=e==='whale'?[0,1,2]:e==='stag'?[0,2]:[];
      this.seals=ids.map(i=>{const p=this.platforms[i];return {x:center(p),y:p.y-27}});
      if(e==='phoenix'){
        this.charge=0;
        this.seals=[{x:16,y:275,side:1},{x:624,y:275,side:-1}];this.caught=[];
      }
    },
    touch(s,h){
      if(!this.seals.includes(s))return;
      if(this.barrier==='phoenix'){
        if(this.caught.includes(h.id)&&this.living.length>1)return;
        this.caught.push(h.id);
      }
      this.seals.splice(this.seals.indexOf(s),1);this.emit('seal',s);
      if(this.barrier==='stag')this.padTime=4;
      if(this.seals.length)return;
      if(this.barrier==='phoenix')this.charge=this.chargeNeed;
      else this.unseal();
    },
    guide(h,key,leader=this.team[1-h.id]){
      const q=this.prison?.h;
      if(q&&q!==h)return {dir:Math.sign(q.x-h.x),attack:true,jump:h.ground&&q.y<h.y-55};
      if(this.barrier==='phoenix'&&this.seals.length&&!this.caught.includes(h.id)){
        const s=this.seals.find(a=>a.side<0)||this.seals[0];
        return {dir:Math.sign(s.x-h.x)};
      }
      if(!this.barrier&&!this.gate){
        const pad=this.nodes.find(o=>o.kind==='pad'&&!o.on&&o.x>320);
        if(pad&&leader.x<292&&this.charge<this.chargeNeed-10&&leader.hp>0)key.dir=Math.sign(pad.x-h.x);
        if(this.has('portalPair')&&Math.abs(leader.x-h.x)>420)key.dir=Math.sign(h.x-leader.x);
        if(this.has('iceFloor')&&Math.abs(h.x-leader.x)<45&&!key.dir)key.dir=Math.abs(h.vx)>50?-Math.sign(h.vx):0;
        if(this.has('breeze')&&!key.dir&&Math.abs(leader.x-h.x)>35)key.dir=Math.sign(leader.x-h.x);
        if(this.has('windColumn')&&h.y<leader.y-82)key.dir=Math.sign(leader.x-h.x)||1;
      }
      if(this.has('hall')&&this.risks.some(r=>r.age>-.3&&r.age<0)&&h.ground)key.jump=true;
      if(h.ride?.blink&&h.ground)key.jump=true;
      if(this.gate)return {dir:h.x<588?1:0};
      return key;
    }
  });
  window.StarActs={hp,challengeHp};
})();
