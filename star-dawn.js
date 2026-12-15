'use strict';
// 新招式用延时场、投射物和可破坏物表达。线段端点同时供绘图和碰撞读取。
(() => {
  const patterns={
    fox:['phantom','boomerang','dash','fan','pillar'],dragon:['prison','mirror','wave','pillar','fan'],
    eclipse:['vortex','moon','cross','core','wave','fan','pillar'],
    whale:['springtide','breach','bubbles'],stag:['thorns','petals','cyclone'],phoenix:['feathers','dive','suns'],
    jelly:['bubble'],crab:['pincer'],bee:['sting'],vine:['whip'],cloudling:['link'],sentinel:['guard']
  };
  const rage={fox:['zig','pillar','boomerang','phantom','dash'],dragon:['wave','mirror','prison','pillar'],
    eclipse:['moon','cross','vortex','core','moon','wave','pillar'],phoenix:['wheel','feathers','dive','suns']};
  const labels={phantom:'九尾幻影斩',boomerang:'狐火回旋扇',zig:'回马斩',prison:'绝对零度冰牢',mirror:'冰镜折光息',vortex:'星轨引力井',cross:'双月交叉斩',core:'月影核心球',
    springtide:'潮汐喷泉柱',breach:'潜海破浪跃',bubbles:'泡泡囚笼阵',thorns:'森罗荆棘波',petals:'樱瓣分身闪',cyclone:'旋风樱雨阵',feathers:'千羽悬停齐射',dive:'烈焰俯冲墙',suns:'双翼日轮',wheel:'破晓天轮',
    bubble:'泡影',pincer:'钳击',sting:'蜂针',whip:'藤鞭',link:'协同光束',guard:'星盾'};
  const pt=(x,y)=>({x,y}),body=h=>pt(h.x,h.y-21),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const TAU=Math.PI*2;
  Object.assign(window.StarBattle.Battle.prototype,{
    lineDist(p,a,b){
      const x=b.x-a.x,y=b.y-a.y,t=Math.min(1,Math.max(0,((p.x-a.x)*x+(p.y-a.y)*y)/(x*x+y*y||1)));
      return Math.hypot(p.x-a.x-x*t,p.y-a.y-y*t);
    },
    risk(type,a,b,delay,life,width=14,damage=1,extra={}){
      const r={type,a,b,age:-delay,life,width,damage,resolved:0,...extra};
      this.risks.push(r);return r;
    },
    orb(e,angle,speed,extra={}){
      const b={type:'orb',x:e.x,y:e.y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,life:5,damage:1,kind:e.kind,sender:e.k,graze:0,...extra};
      if(this.hasContract('swift')){b.vx*=1.15;b.vy*=1.15}
      this.attacks.push(b);
    },
    hallAttack(t,dt){
      if(Math.floor(t/2.6)===Math.floor((t-dt)/2.6)&&t>dt)return;
      const x=this.living[0]?.x||320;
      if(this.has('surge')){
        this.risk('surf',pt(640,280),pt(0,280),.75,2.2,20,1,{travel:true});
      }else for(const px of [x,253,482]){
        const type=this.has('breath')?'ice':this.has('thorn')?'thorn':'fire';
        this.risk(type,pt(px,type==='ice'?55:248),pt(px,300),1,.48,21);
      }
    },
    special(e,target){
      const seq=e.rage&&rage[e.kind]||patterns[e.kind];
      if(!seq)return;
      const type=seq[e.turn%seq.length];if(!labels[type])return type;
      const x=target.x,y=target.y-21,origin=pt(e.x,e.y),end=pt(x,y);
      const duration=e.boss?1.12:.88;
      const a=e.action={type,label:labels[type],duration,left:duration,x,y,target,custom:true,origin,end,lines:[],risk:0,resolved:0};
      const line=(u,v)=>a.lines.push([u,v]);
      switch(type){
        case 'phantom':case 'petals':{
          a.illusion=true;
          a.images=(type==='phantom'?[133,202,273]:[115,169,222,278]).map((y,i)=>pt(type==='petals'&&i%2?55:585,y));
          const real=(e.turn+this.index)%a.images.length;
          Object.assign(e,a.images[real]);e.dir=e.x>320?-1:1;
          a.images.forEach((p,i)=>{p.real=i===real;line(p,pt(640-p.x,p.y))});break;
        }
        case 'zig':line(pt(570,100),pt(70,184));line(pt(70,184),pt(570,190));line(pt(570,190),pt(65,285));break;
        case 'mirror':{
          const m=pt(148,120),n=pt(389,230);
          line(origin,m);line(m,n);line(n,pt(568,85));break;
        }
        case 'cross':line(pt(12,76),pt(628,299));line(pt(628,76),pt(12,299));break;
        case 'dive':line(origin,pt(e.x>320?42:598,285));break;
        case 'sting':line(origin,pt(x,281));break;
        case 'whip':line(origin,pt(e.x+Math.sign(x-e.x)*195,283));break;
        case 'pincer':line(origin,pt(e.x+e.dir*85,e.y));break;
        case 'link':{
          const p=this.platforms[e.turn%this.platforms.length];e.x=e.bx=p.x+p.w/2;e.y=e.by=p.y-38;
          const peer=this.enemies.find(m=>m!==e&&m.kind==='cloudling');
          if(peer)line(pt(e.x,e.y),pt(peer.x,peer.y));
          break;
        }
        case 'breach':e.y=334;line(pt(x,290),pt(x,80));break;
        case 'thorns':for(let j=0;j<9;j++)line(pt(590-j*69,300),pt(590-j*69,243));break;
        case 'feathers':a.feathers=Array.from({length:e.rage?12:8},(_,i)=>pt(45+i*(550/(e.rage?11:7)),90+24*Math.sin(i*.9)));break;
        case 'prison':line(pt(x,65),pt(x,300));break;
        case 'boomerang':line(origin,end);break;
      }
      e.turn++;this.emit('warn',e);return 'custom';
    },
    launchSpecial(e,a){
      const {type,lines,end,x,y}=a,aim=Math.atan2(y-e.y,x-e.x);
      const ray=(k,u,v,delay=0,life=.32,w=14,n=1,extra)=>this.risk(k,u,v,delay,life,w,e.rage&&['cross','wheel','surf','dive','breach','ice','fire'].includes(k)?3:n,extra);
      switch(type){
        case 'phantom':case 'petals':case 'zig':case 'dive':case 'sting':
          lines.forEach(([u,v],i)=>ray(type,u,v,type==='zig'?i*.34:0,type==='zig'?.34:.6,e.boss?30:16,e.boss?2:1,{travel:true,mover:u.real||!a.illusion?e:null,ghost:e.kind}));
          if(type==='dive')ray('fire',pt(102,288),pt(536,288),.6,3,15);
          if(type==='sting')ray('mine',pt(x,280),pt(x,280),2.6,.28,45);
          break;
        case 'thorns':lines.forEach(([u,v],i)=>ray('thorn',u,v,.14*i,.36,23));break;
        case 'prison':
          if(e.rage)for(const dx of [-70,70])ray('ice',pt(x+dx,65),pt(x+dx,300),.65,.26,16);
          if(a.target.hp&&!a.target.grace&&!a.target.shield&&Math.abs(a.target.x-x)<44){
            this.prison={h:a.target,left:3};this.cancel(a.target);this.emit('iceLock',a.target);
          }
          break;
        case 'vortex':ray(type,pt(320,196),pt(320,196),0,3.8,0,0,{next:0});break;
        case 'suns':case 'core':
          for(let i=0;i<(type==='suns'?2:1);i++)this.nodes.push({kind:type==='core'?'core':'sun',n:2,angle:i*Math.PI,x:e.x,y:e.y,life:7});
          break;
        case 'springtide':this.fountain=6;this.emit('spring',e);break;
        case 'breach':
          ray('breach',pt(x,310),pt(x,78),0,.5,36,2,{travel:true,mover:e});
          ray('breach',pt(x,78),pt(x,292),.5,.53,36,2,{travel:true,mover:e});
          ray('surf',pt(0,285),pt(640,285),1.03,.46,19,2);break;
        case 'bubbles':case 'bubble':
          for(let i=0;i<(type==='bubble'?1:6);i++)this.orb(e,aim,70,{bubble:true,chain:e.boss,x:e.boss?106+i*86:e.x,y:e.boss?281:e.y,vx:e.boss?0:Math.sign(x-e.x)*65,vy:-36});
          break;
        case 'boomerang':this.orb(e,aim,372,{fireFan:true,life:2.7,damage:2});break;
        case 'cyclone':
          ray('wind',pt(0,0),pt(0,0),0,3.2,0,0);
          for(let i=-3;i<=3;i++)this.orb(e,aim+i*.32,160,{petal:true});break;
        case 'wheel':
          for(const side of [0,Math.PI])ray(type,pt(320,174),pt(320,174),0,5,12,2,{side});break;
        case 'feathers':a.feathers.forEach((p,i)=>ray('feather',p,end,.12*i,.03,0,0,{owner:e}));break;
        case 'guard':case 'link':if(!lines.length){this.orb(e,aim,156);break}
        // 两只云翼偶之间的连线锁定在预警时的位置。
        default:for(const [u,v] of lines)ray(type,u,v,0,.25,15,e.boss?2:1);
      }
      this.emit('dawnCast',e);this.recover(e);
    },
    weaken(e,fraction){
      if(!e?.hp||this.barrier)return;
      e.stagger+=e.limit*fraction*(this.bestiaryMastery.has(e.kind)?1.12:1);
      if(e.stagger>=e.limit)this.breakGuard(e);
    },
    dispel(e){
      e.action=null;e.wait=1.1;this.weaken(e,e.kind==='fox'?.4:.72);this.emit('chime',e);
    },
    rescueIce(){
      this.prison=null;
      for(const h of this.team){h.dashCD=0;h.airDash=false;h.extraDash=false}
      this.weaken(this.enemies[0],.55);this.emit('chime',this.team[0]);
    },
    pop(c,r,id){
      const first=this.attacks.find(b=>b.bubble&&dist(c,b)<r);if(!first)return;
      const burst=this.attacks.filter(b=>b===first||first.chain&&b.chain);
      this.attacks=this.attacks.filter(b=>!burst.includes(b));
      for(const b of burst){
        this.gain(4);this.emit('shock',b,76);
        for(const e of this.enemies)if(b.chain&&e.boss||dist(e,b)<119)this.hit(e,32,'bubble',id);
      }
    },
    armor(e,type,id){
      if(e.action?.illusion&&id!=null)this.dispel(e);
      let scale=e.weak>0?1.15:1;
      const h=this.team[id];
      if(!h||e.stun||!['crab','sentinel'].includes(e.kind))return scale;
      const heavy=type==='bell'||['charge','perfect','dash'].includes(h.last)||type==='nova';
      if(heavy||(h.x-e.x)*e.dir<0){e.stun=1.25;return scale}
      e.armor=(e.armor||0)+1;
      if(e.armor>=5){e.stun=1.5;e.armor=0}
      return scale*.4;
    },
    field(dt){
      if(this.barrier==='phoenix'){
        for(const s of this.seals){
          s.x+=Math.sign(320-s.x)*Math.min(Math.abs(320-s.x),dt*128);
          s.y=238+40*Math.sin(this.elapsed*3+s.side);
        }
      }
      if(this.barrier)return;
      for(const e of this.enemies)e.weak=Math.max(0,(e.weak||0)-dt);
      this.nodes=this.nodes.filter(o=>{
        if(o.kind==='pearl'){
          if(this.living.some(h=>dist(body(h),o)<38)){this.gain(12);this.emit('chime',o);return false}
          return true;
        }
        if(!o.life)return true;
        const e=this.enemies[0];if(!e||o.on)return false;
        o.angle+=dt*2;o.life-=dt;
        o.x=(o.kind==='core'?320:e.x)+Math.cos(o.angle)*(o.kind==='core'?205:90);o.y=188+Math.sin(o.angle)*81;
        for(const h of this.living)if(dist(body(h),o)<26)this.hurt(h,1);
        return o.life>0;
      });
      const pending=this.risks;this.risks=[];
      const active=pending.filter(r=>{
        r.age+=dt;
        if(r.age<0)return true;
        const {a,b,age,life,type}=r;
        if(type==='feather'){
          this.orb(r.owner,Math.atan2(b.y-a.y,b.x-a.x),365,{...a,feather:true});return false;
        }
        if(type==='wheel'){b.x=a.x+Math.cos(age*1.25+r.side)*365;b.y=a.y+Math.sin(age*1.25+r.side)*365}
        if(type==='vortex'&&age>=r.next){r.next+=.26;this.orb(a,age*4.1,136)}
        if(r.travel){
          const q=Math.min(1,age/life);
          r.head=pt(a.x+(b.x-a.x)*q,a.y+(b.y-a.y)*q);
          if(r.mover)Object.assign(r.mover,r.head);
        }
        for(const h of this.living){
          if(type==='wind'||type==='vortex'){
            if(!h.dash)h.x=Math.max(16,Math.min(624,h.x+dt*(type==='wind'?-85:(320-h.x)*.65)));
           }else if(type==='volatile'||type==='starfall'){
            if(dist(body(h),a)<=r.width&&!(r.resolved&(1<<h.id)))this.contact(h,r,r.damage);
          }else if((r.travel?dist(body(h),r.head):this.lineDist(body(h),a,b))<r.width+10){
            this.contact(h,r,r.damage);
          }
        }
        return age<life;
      });
      if(!this.barrier&&!this.shift)this.risks=active.concat(this.risks);
      if(this.lamp){
        for(const e of this.enemies){
          const l=this.lamp;
          e.x+=(l.x-e.x)*dt*.97;e.y+=(l.y-e.y)*dt*.95;
          if(dist(l,e)<54&&(e.nextBite||0)<=this.elapsed){l.hp=Math.max(0,l.hp-1);e.nextBite=this.elapsed+1.2}
        }
      }
    }
  });
})();
