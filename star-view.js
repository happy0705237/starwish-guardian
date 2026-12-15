'use strict';
(() => {
  const colors=['#ff719a','#58c4ff'],dark=['#942e63','#214181'];
  const {draw:icon}=StarIcons;
  const tau=Math.PI*2;
  const warm=['#ff411f','#ff902e','#ffe765','#fffad1'];
  const cool=['#2055cb','#27c1ff','#9bffff','#f6ffff'];
  const deep=['#7625ab','#db53f9','#ff98fc','#fffede'];
  const palette=kind=>['fox','bat'].includes(kind)?warm:['dragon','snow'].includes(kind)?cool:deep;
  const sign=x=>x<0?-1:1;
  let c,lastFont='';
  const glowCache=new Map(),dotCache=new Map();
  function rect(x,y,w,h,col){
    c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));
  }
  function star(x,y,k,color='#fff9bc'){
    rect(x-k,y,2*k+1,1,color);rect(x,y-k,1,2*k+1,color);
    if(k>=3)rect(x-1,y-1,3,3,color);
  }
  function dot(x,y,k,color){
    if(k<=1){rect(x-k,y,2*k+1,1,color);if(k)rect(x,y-1,1,3,color);return}
    const key=k+':'+color;
    let img=dotCache.get(key);
    if(!img){
      const s=k*2+1;
      img=document.createElement('canvas');img.width=img.height=s;
      const g=img.getContext('2d');g.fillStyle=color;
      for(let j=-k;j<=k;j++){
        const n=Math.round(Math.sqrt(k*k-j*j));
        g.fillRect(k-n,k+j,n*2+1,1);
      }
      dotCache.set(key,img);
    }
    c.drawImage(img,Math.round(x-k),Math.round(y-k));
  }
  function glow(x,y,r,color){
    let img=glowCache.get(color);
    if(!img){
      img=document.createElement('canvas');img.width=img.height=64;
      const gc=img.getContext('2d');
      const g=gc.createRadialGradient(32,32,0,32,32,32);
      g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
      gc.fillStyle=g;gc.fillRect(0,0,64,64);
      glowCache.set(color,img);
    }
    const d=Math.round(r*2);
    c.drawImage(img,Math.round(x-r),Math.round(y-r),d,d);
  }
  function circle(x,y,r,stroke,w=1){
    c.strokeStyle=stroke;c.lineWidth=w;c.beginPath();c.arc(x,y,r,0,tau);c.stroke();
  }
  function text(str,x,y,col='#fff',size=12,edge='#27193e'){
    const font=size+'px pixel, sans-serif';
    if(lastFont!==font){c.font=font;lastFont=font}
    c.textAlign='center';c.lineWidth=3;c.lineJoin='round';
    const tx=Math.round(x),ty=Math.round(y);
    c.strokeStyle=edge;c.strokeText(str,tx,ty);
    c.fillStyle=col;c.fillText(str,tx,ty);
  }
  function bar(x,y,w,n,col){
    rect(x-1,y-1,w+2,6,'#281537');rect(x,y,w,4,'#88415c');
    rect(x,y,n*w,4,col);rect(x,y,n*w,1,'#ffffff9c');
  }
  function ribbon(x,y,w,h,k,horiz=false){
    const color='#f02455',edge='#ff354b';
    c.save();c.translate(Math.round(x),Math.round(y));if(horiz){c.translate(w,0);c.rotate(Math.PI/2);[w,h]=[h,w]}
    rect(0,0,w,h,color+'30');
    rect(0,h*(1-k),w,h*k,color+'4f');
    rect(0,0,2,h,edge);rect(w-2,0,2,h,edge);
    for(let i=0;i<h-5;i+=14){
      rect(1,i,2,6,'#ffe681');rect(w-3,i,2,6,'#ffe681');
    }
    c.restore();
  }
  function danger(e,t,impact=false){
    const a=impact?e:e.action;if(!a||a.custom)return;
    const n=impact?1:1-a.left/a.duration;
    if(a.type==='pillar'){
      for(const x of a.xs){
        if(!impact){
          ribbon(x-a.w/2,0,a.w,301,n);
          text('!',x,81+Math.sin(t*12)*2,'#fff8ac',18,'#a21445');
        }else{
          rect(x-a.w/2,0,a.w,301,'#ff8a62be');rect(x-a.w*.33,0,a.w*.66,301,'#fffae1');
          glow(x,298,48,'#ffeb98');
        }
      }
    }else if(a.type==='moon'){
      const L=a.x-a.w/2,R=a.x+a.w/2;
      rect(0,0,L,306,impact?'#6634aaf0':'#300e63aa');rect(R,0,640-R,306,impact?'#6634aaf0':'#300e63aa');
      rect(L,0,a.w,302,'#ffdf7045');
      rect(L,0,3,302,'#ffe880');rect(R-3,0,3,302,'#ffe880');
      for(let i of [-1,1])text(i>0?'◀':'▶',a.x+i*(a.w/2+20),171,'#ffe862',14);
      text('安全区',a.x,112,'#fffbc2',12,'#825225');
    }else if(a.type==='fan'){
      const angle=Math.atan2(a.y-e.y,a.x-e.x);
      for(let j=0;j<a.n;j++){
        const r=angle+(j-(a.n-1)/2)*a.spread;
        for(let d=22;d<770;d+=9){
          const x=e.x+Math.cos(r)*d,y=e.y+Math.sin(r)*d;if(x<0||x>640||y>303||y<1)break;
          rect(x,y,3,3,'#bb134cbb');rect(x+1,y+1,1,1,'#fffce7');
        }
      }
      circle(a.x,a.y,10+(1-n)*10,'#fff8cf',3);circle(a.x,a.y,10+(1-n)*10,'#d31246',1);
    }else{
      const wave=a.type==='wave';
      const cy=wave?283:a.y,thick=wave?34:56;
      if(!a.run)ribbon(0,cy-thick/2,640,thick,n,true);
      for(let i=0;i<10;i++){
        const x=(i*72+Math.round(t*70)*a.dir)%714;
        for(let j=-4;j<=4;j++)rect(x-Math.abs(j)*a.dir,cy+j,3,1,'#fff1a9');
      }
    }
  }
  function drawEnemy(e,g,t){
    const a=e.action,wind=a?1-a.left/a.duration:0;
    const {x,y}=e;
    if(a?.run){
      for(let j=7;j>0;j--){
        rect(x-15*j*a.dir-11,y-28+j*3,24,56-j*6,'#ff862065');
      }
    }
    if(e.boss)glow(x,y,68,e.rage?'#ff578790':'#ffe69299');
    const elite=g.has('elite')&&(g.index!==8||e.kind==='bee');
    c.save();c.translate(Math.round(x),Math.round(y));
    if(elite)c.scale(1.4,1.4);
    StarCreatures.draw(c,{kind:e.kind,x:0,y:0,t:g.started?e.age:t,dir:e.dir,wind,flash:e.flash*6,rage:e.rage&&!g.barrier,down:e.stun>0});
    c.restore();
    if(a?.illusion)for(let j=0;j<8;j++)star(x+(e.kind==='fox'?-e.dir*36:0)+Math.sin(t*6+j)*14,y+(e.kind==='fox'?0:-35)+Math.cos(t*7+j)*9,3);
    if(e.weak)text('易伤',x,y-46,'#ffcf7e');
    if(g.barrier==='phoenix'){glow(x,y,62,'#ffbd4c');for(let j=0;j<5;j++)circle(x,y,39+j*3,'#ffe9a2',2)}
    if(g.barrier){
      circle(x,y,52,'#fff6bf',2);circle(x,y,54,'#8e57db',2);
      glow(x,y,54,'#e6c4ff88');
      for(let j=0;j<6;j++)star(x+53*Math.cos(t*2+j*1.047),y+53*Math.sin(t*2+j*1.047),3);
      text('护盾',x,y-37,'#fff59f',12);
    }
    if(g.freeze>0){
      glow(x,y,e.boss?58:28,'#99e8ffba');
      for(let i=0;i<8;i++)star(x+Math.sin(i*17)*(e.boss?42:16),y+Math.cos(i*17)*(e.boss?40:18),2,'#d8ffff');
    }
    if(!e.boss)bar(x-15,y-(elite?36:26),30,e.hp/e.max,'#fa516c');
  }
  function drawShot(b,enemy){
    const {x,y,vx,vy}=b;
    if(b.bubble||b.otter){glow(x,y,19,'#5ddfffcc');circle(x,y,b.chain?19:12,'#fff5e4',2);circle(x,y,b.chain?17:10,'#ffaaee',2);star(x-5,y-5,3);return}
    if(b.fireFan){glow(x,y,30,'#ff5922');icon(c,'fan',x,y,48);return}
    if(b.feather){icon(c,'feather',x,y,21);return}
    if(b.scar){rect(x-46,y,92,2,'#ffe993');return}
    const len=Math.hypot(vx,vy),dx=vx/len,dy=vy/len;
    if(enemy){
      const p=palette(b.kind);
      if(b.type==='wave'){
        for(let i=3;i>=0;i--){
          const h=[31,23,17,8][i],xx=x-vx/Math.abs(vx)*i*10;
          for(let j=0;j<h;j++){
            const w=1+Math.floor(j*.32);
            rect(xx-w,301-h+j,w*2,1,p[0]);rect(xx-w+1,301-h+j,w*2-2,1,p[1]);rect(xx-w+1,301-h+j,w,1,p[2]);
          }
        }
        star(x,274,4,'#fff');return;
      }
      for(let i=4;i>=1;i--)dot(x-dx*i*3,y-dy*i*3,5-i,p[1]+'a8');
      dot(x,y,7,'#611235');dot(x,y,6,p[0]);dot(x,y,5,p[1]);dot(x,y,3,p[2]);star(x,y,2,p[3]);return;
    }
    const col=b.id?cool:['#c31c62','#ff659a','#ffbed9','#fff6d2'];
    if(b.type==='reflect'||b.type==='echo'){
      const tint=b.type==='echo'?'#ffb653':'#89fffc';
      glow(x,y,15,tint+'b0');
      for(let i=7;i>0;i--)dot(x-dx*i*3,y-dy*i*3,i>4?1:2,tint+(i>4?'60':'ae'));
      dot(x,y,6,'#592e96');dot(x,y,5,tint);star(x,y,6,'#ffffff');return;
    }
    if(b.note){text('♪',x,y,'#ffde81',17);return}
    if(b.type==='bow'){
      c.save();c.translate(x,y);c.rotate(Math.atan2(vy,vx));rect(-22,-1,25,3,'#ffca65');
      rect(-17,0,24,1,'white');for(let j=-4;j<=4;j++)rect(5-Math.abs(j),j,2,1,'#fff');c.restore();return;
    }
    if(b.ice){glow(x,y,32,'#67cfffbe');for(let i=-3;i<=3;i++)rect(x+i*4,y+Math.abs(i)*7-26,4,42-Math.abs(i)*7,i%2?'#65ccff':'#dfffff');return}
    const fire=b.type==='meteor'||b.comet;
    if(fire){
      glow(x,y,25,'#ffdb56bc');
      for(let i=10;i>0;i--)dot(x-dx*i*4,y-dy*i*4,Math.ceil((11-i)*.63),i>4?'#ff6139ab':'#ffb332df');
      icon(c,'spark',x,y,22);return;
    }
    for(let j=5;j>=1;j--)rect(x-dx*j*3-1,y-dy*j*3-1,2+(j<3),2+(j<3),j>2?col[1]+'b9':col[2]);
    if(b.type==='fan'){
      c.save();c.translate(Math.round(x),Math.round(y));c.rotate(b.age*(b.back?-18:18));
      if(b.gold){glow(0,0,33,'#ffbd33ee');circle(0,0,18,'#ffde76',2);star(16,0,4)}
      icon(c,'fan',0,0,b.gold?36:b.catchable||b.slide?27:19);c.restore();
    }else if(b.type==='bell'){
      dot(x,y,6,'#317ede');dot(x,y,5,'#5ddbfa');star(x,y,4,'white');
    }else{
      star(x,y,b.damage>14?7:5,col[0]);star(x,y,b.damage>14?6:4,col[1]);star(x,y,2,col[3]);
    }
  }
  function drawRay(r){
    const q=r.life/.18;
    c.save();c.globalAlpha=Math.min(1,q*2);
    c.translate(Math.round(r.x),Math.round(r.y));c.rotate(Math.atan2(r.dy,r.dx));
    const hue=r.perfect?'#ffb634':r.id?'#55b5ff':'#fe86d4';
    rect(0,-4,r.length,9,hue+'54');
    rect(0,-2,r.length,5,hue);rect(0,-1,r.length,3,'#fff4a3');rect(0,0,r.length,1,'#ffffff');
    for(let i=22;i<r.length;i+=35){
      star(i+(1-q)*14,(i%2?1:-1)*(3+5*(1-q)),2,'#fff9c1');
    }
    const head=r.length*Math.min(1,(1-q)*2.2+.12);
    for(let j=-6;j<=6;j++)rect(head-Math.abs(j),j,3,1,'#ffffff');
    c.restore();
  }
  function drawMirror(x,y,h,t){
    const pink=h.flowerMirror>0,edge=pink?'#ffbee1':'#91fdff';
    glow(x,y,40,pink?'#ffa4c788':'#83efff88');
    for(let i=0;i<8;i++){
      const phase=i*Math.PI/4+t*1.4;
      c.save();c.translate(x+32*Math.cos(phase),y+32*Math.sin(phase));c.rotate(phase);
      rect(-1,-10,3,20,'#482582');rect(-2,-10,2,20,edge);rect(-2,-4,1,9,'#fff');
      if(!(i%2))star(0,0,4,'#fff4b8');
      c.restore();
    }
  }
  function trails(g,t){
    for(const h of g.living){
      if(h.dash){
        for(let i=1;i<=4;i++){
          const x=h.x-i*h.dashDir*13;
          c.save();c.globalAlpha=(5-i)*.13;
          LoveSprites.draw(c,{id:h.id,x,y:h.y,dir:h.dashDir,t,pose:'run',level:g.outfits[h.id]??g.level.outfit});
          c.restore();
          rect(x-9,h.y-6-i*7,19,2,i%2?'#b3ffff':'#ffe597');
        }
      }
      if((h.string||h.anchor)&&g.team[1-h.id].hp){
        const hue=h.taut?'#ffc14c':'#b994ff';
        for(const [a,b] of g.strings(h)){
          const dist=Math.hypot(b.x-a.x,b.y-a.y);
          for(let j=0;j<=dist;j+=4){
            const f=j/(dist||1),x=a.x+(b.x-a.x)*f;
            const y=a.y+(b.y-a.y)*f+Math.sin(f*18-t*11)*Math.sin(f*Math.PI)*(h.taut?1:4);
            rect(x-1,y-2,5,5,hue+'6a');rect(x,y-1,4,3,hue);rect(x,y,3,1,'#fffde7');
            if((j+Math.floor(t*22)*4)%64===0)star(x,y,3);
          }
        }
        if(h.anchor){
          const {x,y}=h.anchor;
          glow(x,y,29,'#ffcc62cf');icon(c,'spark',x,y,24);circle(x,y,17,hue);
        }
      }
      if(h.spin)circle(h.x,h.y-19,88,'#a6ffff',2);
      for(const b of h.bells){glow(b.x,b.y,16,'#90fcffcc');icon(c,'bell',b.x,b.y,16)}
      if(h.slam)for(let i=-2;i<=2;i++)rect(h.x+i*7,h.y-58,2,34+Math.abs(i)*7,'#aeffff');
    }
  }
  function actionBars(g,h,x,y,t){
    const length=24;
    rect(x-13,y+2,26,4,'#180e3b');
    rect(x-12,y+3,length*(1-h.dashCD/(1.1*g.dashRate)),2,h.dashCD||h.airDash?'#948acc':'#6cfff1');
    if(h.follow)star(x+15,y+4,3);
    if(h.gold)icon(c,'spark',x-20,y-42,16);
    if(!h.wind)return;
    const limit=StarBattle.items[h.kit[0]].hold*g.holdRate,q=Math.min(1,(h.wind+1e-8)/limit);
    const bow=h.kit[0]==='bow',perfect=bow&&q===1&&h.wind<limit+.18;
    const col=perfect?'#ffdc54':q===1?'#ffeeb3':'#a9faff';
    rect(x-13,y+6,26,4,'#201336');rect(x-12,y+7,length*q,2,col);
    const r=16+22*(1-q);
    if(bow){
      const {dx,dy,length}=g.aimArrow(h,{x:h.x,y:y-19},'charge');
      for(let i=30;i<length;i+=9){
        const xx=h.x+dx*i,yy=y-19+dy*i;
        rect(xx-1,yy-1,4,3,'#20133688');rect(xx,yy,2,1,col);
      }
      x=h.x+dx*28;y=y+dy*28+3;
    }
    const center=x;
    circle(center,y-22,r,col,perfect?3:1);
    if(perfect){glow(center,y-22,32,'#ffce6b88');circle(center,y-22,r+4,'#fff')}
    for(let j=0;j<6;j++){
      const a=t*4+j*tau/6;
      star(center+r*Math.cos(a),y-22+r*Math.sin(a),q===1?4:2,col);
    }
  }
  function flourish(f){
    const q=1-f.life/f.duration;
    c.save();c.globalAlpha=Math.min(1,(1-q)*2.4);
    c.translate(Math.round(f.x),Math.round(f.y));
    if(f.type==='arc'){
      c.scale(f.face,1);
      const wide=f.step===3,up=f.step===2||f.step===4;
      const start=wide?-Math.PI:up?-2.2:-1.08,sweep=wide?tau:2.15;
      for(let j=0;j<=100;j+=2){
        const u=j/100,a=start+sweep*u+(up?-.5:.5)*(q-.45);
        const r=f.r*(.58+.38*Math.sqrt(q)),w=Math.ceil(Math.sin(u*Math.PI)*9);
        for(let k=0;k<w;k+=2){
          const x=(r-k)*Math.cos(a),y=(r-k)*Math.sin(a)*(wide?.56:1);
          rect(x,y,4,4,k<2?'#fffdf0':k<5?'#ffdf73':'#ff749caa');
          if(!k&&j%14===0)star(x,y,4);
        }
      }
    }else if(f.type==='slam'){
      for(let i=-2;i<=2;i++){
        const height=Math.min(1,q*4)*(190-55*Math.abs(i));
        for(let j=0;j<height;j+=4){
          const w=1+Math.floor(j*.12);
          rect(24*i-w,16-height+j,2*w,5,'#55c6ffb8');rect(24*i-w,16-height+j,w,4,'#deffff');
        }
      }
    }else if(f.type==='boom'){
      for(let i=0;i<72;i++){
        const a=i*tau/72,r=3+7*q;
        const x=r*16*Math.sin(a)**3,y=-r*(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a));
        dot(x,y,4,'#ff6dad97');star(x,y,i%4?2:5,'#fff6ad');
      }
    }else if(f.type==='rupture'){
      for(const side of [-1,1])for(let i=-65;i<66;i+=2)rect(i,i*.56*side,5,4,'#ffe597');
    }
    c.restore();
  }
  function drawHeroes(g,t){
    const [a,b]=g.team;
    if(g.linked&&!g.hug){
      const l=Math.min(a.x,b.x),r=Math.max(a.x,b.x),y=Math.min(a.y,b.y)-8;
      const mid=(l+r)/2;
      for(let x=l;x<=r;x+=3){
        const f=(x-l)/Math.max(1,r-l);
        rect(x,y-Math.sin(f*Math.PI)*4,3,2,f<.5?'#ffb7d9':'#9fedff');
      }
      icon(c,'bond',mid,y-4+Math.sin(t*4),14);
    }
    for(const h of g.team){
      const {y,id,dir}=h;
      let x=h.x;
      if(!g.hug&&Math.abs(a.y-b.y)<22&&Math.abs(a.x-b.x)<29)x+=sign((a.x-b.x)||-1)*(id?-1:1)*(29-Math.abs(a.x-b.x))/2;
      x=Math.min(624,Math.max(16,x));
      if(h.ground)rect(x-14,y-1,28,3,'#170e3963');
      const pose=g.hug?'hug':!h.ground?h.vy<0?'jump':'fall':Math.abs(h.vx)>15?'run':'idle';
      c.save();
      if(h.mirror>0)drawMirror(x,y-21,h,t);
      else if(h.shield>0){
        glow(x,y-24,37,'#fffbd38c');circle(x,y-24,29,'#fffdc0',2);
        for(let j=0;j<6;j++)star(x+29*Math.sin(t*3+j*1.047),y-24+29*Math.cos(t*3+j*1.047),2);
      }
      if(!h.hp)c.globalAlpha=.54;else if(h.inv>0&&Math.sin(t*37)>0)c.globalAlpha=.45;
      LoveSprites.draw(c,{id,x,y,dir,pose,t,level:g.outfits[id]??g.level.outfit});
      if(h.hp&&!g.hug){
        const d=h.attack>0?4:0;
        c.save();c.translate(Math.round(x+dir*(17+d)),Math.round(y-20+Math.sin(t*4)*2-h.cast*29));
        c.scale(dir,1);icon(c,h.kit[0],0,0,21);c.restore();
        if(d)star(x+dir*27,y-24,3);
      }
      c.restore();
      if(h.wardHit&&h.hp)text('盾',x,y-57,'#83ffff',11);
      if(!h.hp){
        bar(x-17,y-55,34,h.rescue/g.currentRescueTime,'#62f1ab');text(g.revivesLeft?'救援':'次数耗尽',x,y-61,'#e6ffcb',11);
      }else if(!g.hug){
        if(g.started)actionBars(g,h,x,y,t);
        if(!g.started){
          const label=id?'dandan':'媛媛',w=id?44:34;
          rect(x-w/2-1,y-72,w+2,16,dark[id]);rect(x-w/2,y-71,w,14,id?'#4080d1':'#e94c7c');
          text(label,x,y-60,'#fff',11,dark[id]);
        }
        for(let i=0;i<5;i++)rect(x-5+i,y-56+i,11-i*2,1,i===0?'white':colors[id]);
      }
    }
    if(g.hug)icon(c,'bond',(a.x+b.x)/2,a.y-63,27);
    if(g.pet){
      const leader=a.hp?a:b;
      const mate=g.team[1-leader.id];
      const side=mate.x<leader.x?1:-1;
      const px=Math.max(15,Math.min(625,leader.x+side*44)),py=leader.y-(Math.abs(px-leader.x)<31?69:13)+Math.sin(t*4)*2;
      if(g.petPulse)glow(px,py,30,'#ffffa9');
      StarHome.drawPet(c,g.pet.id,px,py,t,26);
      if(g.talent)icon(c,'crown',px,py-17+Math.sin(t*3),15);
      if(g.petPulse)star(px+(g.talent?11:0),py-20,5);
    }
  }
  function drawAura(a,t){
    const {x,y,r}=a;
    c.save();c.globalAlpha=Math.min(1,a.left*3);
    glow(x,y,r,'#bcffaa65');circle(x,y,r,'#b8ffb4bb');
    for(let i=0;i<18;i++){
      const angle=i*tau/18+t*.28;
      const u=x+r*Math.cos(angle),v=y+r*Math.sin(angle);
      if(i%2)star(u,v,3,'#d0ffc1');
      else{
        for(let j=0;j<5;j++)dot(u+Math.cos(j*tau/5)*3,v+Math.sin(j*tau/5)*3,2,'#ffb4d5');
        dot(u,v,2,'#fff8be');
      }
      const lift=(t*.65+i*13.31)%1;
      if(i%3===0)star(x+r*.8*Math.sin(i*5),y+18-lift*75,lift>.5?2:3,'#ffedbf');
    }
    c.restore();
  }
  function drawIce(f,t){
    const {x,y,winter}=f,q=1-f.life/.8;
    c.save();c.globalAlpha=Math.min(1,f.life*3);
    glow(x,y,96,winter?'#ffe7a490':'#7be5ff9c');
    for(let i=0;i<12;i++){
      const angle=tau*i/12+(winter?t*.9:0),radius=winter?46+10*Math.sin(q*3):24+q*110;
      const u=x+radius*Math.cos(angle),v=y+radius*Math.sin(angle);
      if(winter){
        star(u,v,i%2?4:3,i%2?'#ecffff':'#ffd395');
        rect(u-2,v-2,1,1,'#ebffff');rect(u+2,v+2,1,1,'#ebffff');
        rect(u+2,v-2,1,1,'#ebffff');rect(u-2,v+2,1,1,'#ebffff');
      }else{
        c.save();c.translate(Math.round(u),Math.round(v));c.rotate(angle);
        for(let j=-3;j<=3;j++){
          const w=(4-Math.abs(j))*(i%2?2:3);rect(-w,j,w*2,1,j<0?'#8ef4ff':'#4481ff');
        }
        rect(-6,-1,15,2,'#fff');c.restore();
      }
    }
    c.restore();
  }
  function drawPrism(f){
    const q=1-f.life/.72;
    c.save();c.globalAlpha=Math.min(1,f.life*3);
    const hue=f.flower?'#ffb2d7':f.rewind?'#88fdff':'#ffe581';
    const radius=25+65*q;
    if(f.rewind){
      circle(f.x,f.y,radius,hue,2);
      for(let i=0;i<2;i++){
        c.save();c.translate(f.x,f.y);c.rotate(-q*tau*(i+1));
        rect(-1,-radius*(i?.65:.9),3,radius*(i?.65:.9),'#fff4c9');c.restore();
      }
    }
    for(let i=0;i<12;i++){
      const a=i*tau/12+(f.rewind?0:q),x=f.x+radius*Math.cos(a),y=f.y+radius*Math.sin(a);
      if(f.flower&&!(i%3))icon(c,'bloom',x,y,17);
      else star(x,y,i%3?3:5,hue);
    }
    c.restore();
  }
  function bubble(h,label,lift=0){
    if(!h.hp)return;
    const ink='#362046',fill=h.id?'#e1fcff':'#fff1de';
    const w=label.length*12+16;
    const side=h.y<171;
    const x=Math.round(Math.max(w/2+4,Math.min(636-w/2,h.x+(side?(h.x>320?-1:1)*(w/2+24):0))));
    const y=Math.round(Math.max(58,h.y-(side?31:78+lift)));
    rect(x-w/2-2,y-9,w+4,19,ink);rect(x-w/2,y-11,w,23,ink);
    rect(x-w/2,y-7,w,15,fill);rect(x-w/2+2,y-9,w-4,19,fill);
    if(!side){
      const at=Math.max(x-w/2+7,Math.min(x+w/2-7,Math.round(h.x)));
      for(let i=0;i<6;i++){
        rect(at-5+i,y+10+i,11-2*i,1,ink);
        if(i<4)rect(at-3+i,y+10+i,7-2*i,1,fill);
      }
    }
    c.font='12px pixel, sans-serif';c.textAlign='center';c.fillStyle=dark[h.id];
    c.fillText(label,x,y+5);
  }
  class View{
    constructor(canvas){this.ctx=canvas.getContext('2d');this.reset()}
    reset(){
      this.particles=[];this.flashes=[];this.shake=this.white=this.red=this.hold=this.impact=0;
      this.effects=[];this.rays=[];this.prism=this.ice=this.speech=null;
    }
    event(type,p,n,source){
      if(type==='passage'){this.reset();if(p.rift)this.shake=.48;return}
      if(type==='rift'){this.shake=.25;this.white=.9}
      if(['shock','chime','spring','nova','portal'].includes(type)){
        this.flashes.push({x:p.x,y:p.y-(p.kit?20:0),life:.44,col:'#ffe578',radius:type==='nova'?202:type==='shock'?n||420:42});
      }
      if(['arc','slam','rupture','boom'].includes(type)){
        const duration=type==='arc'?.2:.4;
        this.effects.push({...p,type,duration,life:duration});
        if(type==='arc'&&p.step===3&&p.hit||type==='slam'){this.impact=.045;this.shake=.1}
      }
      if(type==='frost'||type==='bounce'||type==='pass'||type==='catch'){
        this.flashes.push({x:p.x,y:p.y-(p.kit?14:0),life:.44,col:type==='frost'||type==='bounce'?'#afffff':'#ffdd69',radius:n||56});
      }
      if(type==='perfect')this.impact=.052;
      const call={perfect:'满月一击！',pass:'同心传扇 +5',catch:'金扇就绪',noteHit:'♪',boom:'心弦共鸣'}[type];
      if(call)this.particles.push({x:Math.max(48,Math.min(592,p.x)),y:Math.max(90,p.y-(p.kit?64:28)),vx:0,vy:-38,life:.68,size:15,label:call,color:'#ffe46f'});
      if(type==='ray'){this.rays.push({...p,life:.18});return}
      if(type==='rebound'||type==='fluff'){
        this.particles.push({x:Math.min(592,Math.max(48,p.x)),y:p.y-68,vx:0,vy:-32,life:.64,size:12,
          label:type==='fluff'?'暖绒盾 +'+n+' 秒':'弹反！',color:type==='fluff'?'#ffdffe':'#acffff'});
        this.flashes.push({x:p.x,y:p.y-22,life:.44,col:'#c2ffff',radius:39});
      }
      const hp=['heal','hurt'].includes(type);
      const big=['vanish','break','bond','pickup','revive','win','phase','freeze','bloom','meteor','seal'].includes(type);
      if(type==='hurt'){this.red=.28;this.shake=.13}
      if(type==='rush')this.shake=.14;
      if(type==='break'||type==='vanish'&&p.boss){
        this.impact=type==='break'?.066:.083;
        this.shake=.14;
        this.flashes.push({x:p.x,y:p.y,life:.29,col:'#fffdd4',radius:114});
      }
      if(type==='bond'){
        if(p.frost||p.winter)this.ice={...p,life:.8};
        if(p.flower||p.rewind||p.echo)this.prism={...p,life:.72};
        this.speech={id:0,line:'抱紧我！',life:1.12};
      }
      if(type==='revive')this.speech={id:1-p.id,line:'抓紧我！',life:1.16};
      if(type==='bento')this.speech={id:p.id,line:p.nightWard?'替身护住我了！':'便当救了我！',life:1.34};
      if(type==='dodge'){
        this.particles.push({x:Math.max(53,Math.min(587,p.x)),y:p.y-65-p.id*14,
          label:(p.grace?'极限闪避！+':'漂亮闪避！+')+(n||6),life:.72,vx:0,vy:-29,color:'#9affff',size:12});
      }
      if(type==='burst'){this.flashes.push({a:p,life:.33});return}
      if(type==='win')p={x:320,y:192};
      if(!p||typeof p!=='object')return;
      const {x,y}=p,cy=y-(p.kit?25:0);
      const glint=type==='hit'&&['bell','meteor'].includes(source);
      if(glint||big)this.flashes.push({x,y:cy,life:.44,col:type==='freeze'||source==='bell'?'#9cfaff':type==='bloom'?'#a6ffad':'#fff19d',radius:source==='bell'?112:big?70:31});
      if(hp||type==='hit'){
        const label=hp?(type==='heal'?'+':'−')+n:String(n);
        this.particles.push({x:x-12+Math.random()*24,y:cy-(p.boss?33:16),label,life:.56,vx:Math.random()*26-13,vy:-54,
          color:hp?(type==='heal'?'#99ffbb':'#ff98a3'):n>=18?'#ffeb6d':'#fff',size:hp||n>=18?15:11});
      }
      const count=type==='win'?72:big?20:type==='hit'||hp?4:type==='jump'?4:0;
      const room=Math.max(0,120-this.particles.length);
      const nPart=Math.min(count,room);
      for(let i=0;i<nPart;i++){
        const angle=tau*i/nPart,mag=type==='win'?Math.random()*310:Math.random()*(big?158:75);
        this.particles.push({x,y:type==='jump'?y:cy,life:.22+Math.random()*(type==='win'?1.2:big?.52:.17),
          vx:Math.cos(angle)*mag,vy:Math.sin(angle)*mag-29,color:['#fff797','#fff','#ff94af','#9cecff','#ffc25b'][i%5]});
      }
    }
    render(g,t,dt){
      // 保留破防/击败的命中画面。判定和输入仍按 120 Hz 推进，按键不会被吞掉。
      if(this.hold>0&&!this.impact){
        this.hold-=dt;
        if(this.hold>1e-6)return;
      }
      this.hold=this.impact;this.impact=0;
      c=this.ctx;lastFont='';c.imageSmoothingEnabled=false;c.clearRect(0,0,640,360);c.save();
      if(this.shake>0){c.translate(Math.round(Math.sin(t*92)*2),Math.round(Math.cos(t*86)*2));this.shake-=dt}
      StarSkies.draw(c,g.index,t,g.act||0);
      if(g.hard){
        rect(0,0,640,360,'#4f097942');
        for(let i=0;i<19;i++)star((i*83+Math.floor(t*35))%640,310-(i*33+Math.floor(t*22))%310,i%2+1,'#ffc4fd');
      }
      StarArenas2.draw(c,g,t);
      if(g.freeze>0)rect(0,0,640,360,'#48ceff30');
      if(g.aura)drawAura(g.aura,t);
      if(g.pickup){
        const {x,y}=g.pickup,cy=y+Math.sin(3*t)*4;
        glow(x,cy,33,'#ffe758c3');
        for(let i=0;i<4;i++)star(x+18*Math.sin(t*2+i*1.57),cy+17*Math.cos(t*2+i*1.57),2);
        icon(c,'spark',x,cy,31);
      }
      for(const e of g.enemies)danger(e,t);
      for(const f of this.flashes){
        c.globalAlpha=Math.min(1,f.life*4);
        if(f.a)danger(f.a,t,true);
        else circle(f.x,f.y,(1-f.life/.44)*f.radius,f.col,2);
        f.life-=dt;c.globalAlpha=1;
      }
      this.flashes=this.flashes.filter(f=>f.life>0);
      for(const e of g.enemies)drawEnemy(e,g,t);
      for(const s of g.seals){
        const y=s.y+Math.sin(t*4)*4;
        glow(s.x,y,35,'#ffda52fc');circle(s.x,y,20,'#ffe378',2);
        if(g.barrier==='whale')StarArenas2.conch(c,s.x,y);
        else icon(c,g.barrier==='fox'?'letter':g.barrier==='stag'?'bloom':g.barrier==='whale'?'pendant':g.barrier==='phoenix'?s.side===1?'freeze':'meteor':'bell',s.x,y,29);
        for(let i=0;i<5;i++)rect(s.x-5+i,y-33+i,11-i*2,1,'#ffef71');
      }
      if(this.ice){
        drawIce(this.ice,t);
        this.ice.life-=dt;if(this.ice.life<=0)this.ice=null;
      }
      if(this.prism){
        drawPrism(this.prism);
        this.prism.life-=dt;if(this.prism.life<=0)this.prism=null;
      }
      for(const r of this.rays){drawRay(r);r.life-=dt}
      this.rays=this.rays.filter(r=>r.life>0);
      trails(g,t);drawHeroes(g,t);
      if(g.prison){const h=g.prison.h;rect(h.x-20,h.y-52,40,52,'#63eaff80');circle(h.x,h.y-27,28,'#ceffff',3);icon(c,'freeze',h.x,h.y-53,19)}
      this.effects=this.effects.filter(f=>{flourish(f);f.life-=dt;return f.life>0});
      for(const b of g.bullets)drawShot(b,false);
      for(const b of g.attacks)drawShot(b,true);
      for(const p of this.particles){
        p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;
        if(!p.label)p.vy+=128*dt;
        c.globalAlpha=Math.min(1,Math.max(p.life*6,0));
        if(p.label)text(p.label,p.x,p.y,p.color,p.size);
        else star(p.x,p.y,p.life>.3?2:1,p.color);
      }
      this.particles=this.particles.filter(p=>p.life>0);
      c.globalAlpha=1;
      if(this.speech){
        bubble(g.team[this.speech.id],this.speech.line,g.hug?18:0);
        this.speech.life-=dt;if(this.speech.life<=0)this.speech=null;
      }else if(g.started&&g.time<1.15){
        bubble(g.team[g.retry?1:0],g.retry?'再来一次！':g.level.boss?'一起上！':'跟我来！');
      }
      c.restore();
      if(g.shift)StarArenas2.shift(c,g,t);
      if(this.white>0){c.globalAlpha=this.white;rect(0,0,640,360,'white');c.globalAlpha=1;this.white-=dt*5}
      if(this.red>0){
        c.globalAlpha=this.red;rect(0,0,640,360,'#f02958');c.globalAlpha=1;this.red-=dt;
      }
    }
  }
  window.StarView=View;
})();
