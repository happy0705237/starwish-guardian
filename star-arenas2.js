'use strict';
(() => {
  const {sin,cos,PI,round:R}=Math;
  const {art}=DawnArt;
  const platCache=new Map(),groundCache=new Map(),lightCache=new Map();
  function cachedLight(c,x,y,r,col){
    let img=lightCache.get(col);
    if(!img){
      img=document.createElement('canvas');img.width=img.height=64;
      const gc=img.getContext('2d'),g=gc.createRadialGradient(32,32,0,32,32,32);
      g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');
      gc.fillStyle=g;gc.fillRect(0,0,64,64);
      lightCache.set(col,img);
    }
    const d=R(r*2);c.drawImage(img,R(x-r),R(y-r),d,d);
  }
  function getPlatSprite(zone,phase,cloud,boat,w,k){
    const key=[zone,+phase,+cloud,+boat,w,phase?k%2:0].join(':');
    let img=platCache.get(key);
    if(img)return img;
    const padX=6,padTop=14,h=40;
    img=document.createElement('canvas');img.width=w+padX*2;img.height=h;
    const pc=img.getContext('2d');pc.imageSmoothingEnabled=false;
    const {box,oval,star}=art(pc);
    const colors=phase?(k%2?['#492572','#ae75ff','#f3d4ff']:['#ab5425','#ffb532','#ffffb6']):
      cloud||zone===1?['#3f56aa','#79b9fc','#ebffff']:
      [['#71343d','#df5846','#ffdd92'],null,['#482f80','#8774de','#ffccff'],['#373b71','#30b4c7','#c9fff0'],['#35434e','#80af39','#fff8bb'],['#823f73','#e69d63','#fff5cf']][zone];
    const x=padX,y=padTop;
    for(let j=0;j<13;j++){
      const cut=j<4?0:(j-4)*(boat?3:1.19);
      box(x+cut,y+j,w-cut*2,1,colors[j<3?2:j<7?1:j===11?1:0]);
    }
    for(let j=8;j<w-5;j+=13){
      box(x+j,y+4,3,2,colors[0]);box(x+j,y+7,2,2,colors[2]);
      if(cloud)oval(x+j,y+11,9,5+j%4,colors[2]);
      else if(zone===1||zone===2)for(let l=0;l<7;l++)box(x+j+l*.5,y+12+l,7-l,1,colors[1]);
    }
    if(boat)for(const a of [x,x+w]){box(a-3,y-9,6,15,colors[0]);star(a,y-9,3)}
    star(x+w/2,y+7,4,colors[2]);
    platCache.set(key,img);
    return img;
  }
  function getGroundSprite(zone,ledge){
    const key=zone+':'+(ledge?1:0);
    let img=groundCache.get(key);
    if(img)return img;
    img=document.createElement('canvas');img.width=640;img.height=100;
    const gc=img.getContext('2d');gc.imageSmoothingEnabled=false;
    const {box,star,line}=art(gc);
    const p=[['#552d53','#a24b48','#ffb163','#ffed98'],['#48354e','#2b7053','#8fc64d','#ffeb75'],['#533661','#aa5861','#f99040','#ffefb8']][zone-3];
    const oy=260;
    for(let x=0;x<640;x+=40){
      box(x,300-oy,40,60,p[0]);box(x+1,300-oy,38,14,p[1]);box(x+1,301-oy,38,7,p[2]);
      box(x,300-oy,40,3,p[3]);box(x+3,305-oy,3,2,p[0]);box(x+35,305-oy,3,2,p[0]);
      if(zone===4)for(let j=0;j<9;j++)box(x+4*j,297-oy-j%4,3,6,p[2]);
      if(zone===5)star(x+20,311-oy,3);
      if(ledge&&x%80===0){box(x,268-oy,6,32,p[0]);box(x-1,267-oy,8,3,p[2]);line(x,273-oy,x+78,273-oy,p[0],3)}
    }
    groundCache.set(key,img);
    return img;
  }
  function conch(c,x,y){
    const {oval,box,star}=art(c);
    oval(x,y,13,11,'#7e385b');oval(x,y-1,12,10,'#ffb27c');
    for(let i=0;i<92;i++){
      const a=i*.14,r=i*.11;
      box(x+cos(a)*r,y-1+sin(a)*r,2,2,i%9?'#f07166':'#fff5c1');
    }
    star(x-6,y-8,4);
  }
  function prop(c,o){
    const {oval,box,line,star,light}=art(c),{x,y}=o;
    if(o.kind==='shell'){
      for(let j=-3;j<=3;j++){
        const a=j*.37;
        line(x,y+10,x+sin(a)*21,y+10-cos(a)*23,'#843457',10);
        line(x,y+9,x+sin(a)*21,y+9-cos(a)*23,'#ff9da0',7);
        line(x,y+9,x+sin(a)*21,y+9-cos(a)*23,'#fff2c3',3);
      }
      oval(x,y,8,8,'#7caeff');oval(x,y-2,7,6,'#ffefff');star(x-2,y-4,4);
    }else if(o.kind==='lanternProp'){
      box(x-1,y+6,3,19,'#ffb03e');oval(x,y,14,16,'#712049');
      oval(x,y,12,15,'#ff4333');oval(x,y,7,14,'#ffb138');
      for(const dy of [-16,13]){box(x-9,y+dy,18,4,'#833939');box(x-8,y+dy,16,1,'#ffdb55')}
      light(x,y,22,'#ff9f00aa');star(x,y,6);
    }else StarIcons.draw(c,({bellProp:'bell',pearl:'bond',core:'freeze'})[o.kind]||'spark',x,y,o.kind==='pearl'?17:30);
  }
  const draw=(c,g,t)=>{
    const {box,oval,star,wash,line}=art(c);
    const light=(x,y,r,col)=>cachedLight(c,x,y,r,col);
    const zone=g.index>>1;
    const ring=(x,y,w,h,k,weight=2)=>{
      c.save();c.strokeStyle=k;c.lineWidth=weight;c.beginPath();
      c.ellipse(R(x),R(y),Math.max(1,w),Math.max(1,h),0,0,PI*2);c.stroke();c.restore();
    };
    const icon=(k,x,y,s)=>StarIcons.draw(c,k,x,y,s);
    if(g.fog)for(let j=0;j<7;j++)light(j*110,195+20*sin(j+t),123,'#fff7d895');
    if(g.has('hall')){
      c.save();c.globalAlpha=.54;c.translate(427+sin(t*.75)*136,122+sin(t*1.8)*9);c.scale(1.38,1.38);
      StarCreatures.draw(c,{kind:g.level.boss,t,dir:cos(t*.75)>0?1:-1});c.restore();
    }
    if(zone<3)StarArenas.draw(c,g.index,[],t);
    else{
      const ledge=g.act===2&&zone===3;
      c.drawImage(getGroundSprite(zone,ledge),0,260);
    }
    if(g.has('iceFloor')){wash(0,298,640,13,['#edffff','#77daff','#4a77d9']);for(let i=0;i<39;i++)box(i*17,300+i%8,8,1,'#eaffff')}
    const phase=g.has('phasePlat'),cloud=g.has('cloudPlat'),boat=g.has('movingPlat')&&zone===0;
    for(const p of g.platforms){
      const {x,y,w,k}=p;
      const sprite=getPlatSprite(zone,phase,cloud,boat,w,k);
      const alpha=p.off?.2:p.blink&&sin(g.elapsed*30)>0?.42:1;
      if(alpha<1){c.save();c.globalAlpha=alpha;c.drawImage(sprite,R(x-6),R(y-14));c.restore()}
      else c.drawImage(sprite,R(x-6),R(y-14));
      if(p.expire&&!p.off)box(x,y-4,w*Math.max(0,p.expire-g.elapsed)/1.6,3,'#ff9670');
    }
    if(g.has('breeze')||g.risks.some(r=>r.type==='wind'))for(let j=0;j<19;j++){
      const side=g.gust>0?1:-1,x=(j*93+t*120*side%690+690)%690-24,y=85+j*47%212;
      box(x,y,41,1,'#dcffeb98');line(x+20+20*side,y,x+20+14*side,y-4,'#fff',2);
    }
    if(g.has('windColumn')||g.fountain)for(const x of [202,395]){
      wash(x-24,117,48,181,['#aaffef00','#77fffa5f','#bbffffa6']);
      for(let j=0;j<6;j++){
        const y=294-(t*87+j*30)%180;
        for(const d of [-1,1])line(x,y,x+d*11,y+6,'#e2ffff',2);
      }
    }
    if(g.has('portalPair')&&!g.gate)for(const x of [17,621]){
      light(x,189,70,'#cb7aff');ring(x,188,14,103,'#d990ff',3);ring(x,188,9,101,'#fff1fa');
      for(let i=0;i<6;i++)star(x+16*cos(t*2+i),190+100*sin(t*2+i),3);
    }
    if(g.gate){
      const x=606;light(x,253,78,'#ffe362');ring(x,250,23,46,'#ffbe3b',5);ring(x,250,21,45,'#fffbea',3);
      for(let i=0;i<13;i++)star(x+cos(t+i)*26,250+sin(t+i)*48,3);
      for(let j=0;j<2;j++)for(const d of [-1,1])line(551+sin(t*4)*5+j*11,245+d*9,562+sin(t*4)*5+j*11,245,'#fffb9a',4);
    }
    for(const o of g.nodes){
      const {x,y,kind,on}=o;
      if(kind==='spring'){
        if(zone===3){oval(x,y-7,17,13,'#55dcfe80');ring(x,y-7,18,13,'#aaffff');star(x-7,y-14,3)}
        else for(let j=0;j<9;j++)oval(x+14*cos(j*.7),y-5+8*sin(j*.7),6,4,j%2?'#ffb236':'#ffed67');
        oval(x,y-5,9,5,'#a35929');star(x,y-5,3);continue;
      }
      if(on&&kind!=='pad'&&kind!=='ring')continue;
      light(x,y,35,on?'#96ffcc':'#ffd251');
      if(kind==='pad'||kind==='ring'){
        const col=on?'#8bffb8':'#fff384';
        ring(x,y,kind==='pad'?27:14,kind==='pad'?7:24,col,3);
        if(kind==='pad')icon(zone===4?'bell':'spark',x,y-16,22);
        else star(x,y,on?8:3,col);
      }else{
        if(kind.endsWith('Prop'))line(x,175,x,y-12,'#ffd174',2);
        if(kind==='core'||kind==='sun'){oval(x,y,17,17,kind==='sun'?'#f96527':'#69359d');ring(x,y,19,19,'#ffeb9a')}
        prop(c,o);
        for(let i=0;i<o.n;i++)box(x-3*o.n+i*6,y+18,4,3,'#ffffa2');
      }
    }
    if(g.lamp){
      const {x,y,hp,left}=g.lamp;
      box(x-5,y,10,31,'#6f3143');light(x,y,48,'#ffcf51');icon('nova',x,y,40);
      box(x-32,y-36,64,12,'#361a46');box(x-30,y-34,hp*5,4,'#ff7280');box(x-30,y-29,60-left*60/(g.hard?28:24),3,'#ffe08d');
    }
    const beam=(a,b,k,w)=>{
      c.save();c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.lineWidth=w;c.strokeStyle=k;c.stroke();c.restore();
    };
    for(const e of g.enemies){
      const a=e.action;
      if(!a?.custom)continue;
      for(const [u,v] of a.lines){
        beam(u,v,'#ff124553',a.illusion?48:a.type==='prison'?80:34);
        beam(u,v,'#ac124d',4);beam(u,v,'#ffe2a6',1);
        if(a.type==='mirror'&&v!==a.lines[2][1])icon('reflect',v.x,v.y,28);
        if(a.type==='breach')ring(v.x,289,52,8,'#ffd343',3);
      }
      if(a.illusion)for(const p of a.images){
        if(p.real)continue;
        c.save();c.globalAlpha=.72;StarCreatures.draw(c,{kind:e.kind,...p,dir:p.x>320?-1:1,t,wind:.6,rage:e.rage});c.restore();
      }
      if(a.feathers)for(const p of a.feathers)icon('feather',p.x,p.y,23);
    }
    for(const r of g.risks){
      const {a,b,type,age}=r;
      if(type==='wind')continue;
      if(type==='volatile'||type==='starfall'){
        const w=r.width;ring(a.x,a.y,w,w,'#ff315d',3);
        if(age<0){const k=w*(1+age/(type==='volatile'?.85:1.1));ring(a.x,a.y,k,k,'#ffac71',2)}
        else light(a.x,a.y,w*1.5,'#ff6023');
        star(a.x,a.y,age<0?6:16);continue;
      }
      if(type==='vortex'){
        light(a.x,a.y,112,'#6f24a9');
        for(let j=0;j<150;j++)box(a.x+cos(t*4+j*.12)*j*.6,a.y+sin(t*4+j*.12)*j*.41,3,3,'#f0acff');
      }else if(type==='mine'){
        const y=a.y-(age<0?Math.abs(sin(age*6))*12:0);ring(a.x,y,age<0?12:42,age<0?12:42,'#ff315d');star(a.x,y,8);
      }else if(type==='feather')icon('feather',a.x,a.y,22);
      else if(age<0){
        beam(a,b,'#ff315840',r.width*2);beam(a,b,'#ff375a',3);
      }else if(r.travel){
        if(r.head&&!r.mover){
          if(r.ghost)StarCreatures.draw(c,{kind:r.ghost,...r.head,t,dir:b.x>a.x?1:-1});
          else icon('freeze',r.head.x,r.head.y,42);
        }
      }else{
        const col=type==='wheel'?'#ff9326':type==='mirror'||type==='ice'||type==='surf'?'#45dafa':type==='thorn'||type==='whip'?'#42bd68':'#ff425b';
        beam(a,b,col+'99',r.width*2);beam(a,b,col,10);beam(a,b,'#fffbd5',4);
        if(type==='wheel')light(a.x,a.y,55,'#ffad2a');
      }
    }
  };
  function shift(c,g,t){
    const q=1-g.shift.left/g.shift.total;
    const {line,box,light}=art(c);
    if(!g.shift.rift){
      const d=R(640*q*q*(3-2*q));
      c.drawImage(c.canvas,-d,0);c.save();c.translate(640-d,0);
      StarSkies.draw(c,g.index,t,g.act+1);
      const scene=g.level.acts[g.act+1];
      draw(c,{...g,scene,act:g.act+1,platforms:scene.plats.map(([x,y,w],k)=>({x,y,w,k})),nodes:[],enemies:[],risks:[],has:k=>scene.traits.includes(k),gate:false},t);
      c.restore();return;
    }
    const alpha=Math.min(1,1.45*q);
    for(let i=0;i<14;i++){
      let x=320,y=170;
      for(let j=0;j<10;j++){
        const a=i*.45+sin(i+j*7)*.33,u=x+cos(a)*53*q,v=y+sin(a)*53*q;
        line(x,y,u,v,'#c6f4ff',4);line(x,y,u,v,'#fff',2);x=u;y=v;
      }
    }
    light(320,170,q*390,'#fffce2');box(0,0,640,360,'rgba(255,255,255,'+alpha+')');
  }
  window.StarArenas2={draw,shift,conch};
})();
