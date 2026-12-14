'use strict';
// 星愿守护战的透明场地层。地面和浮台的坐标都是脚底接触的上边缘。
(() => {
  const tau=Math.PI*2, round=Math.round;
  const rng=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const ember=['#401f39','#71253d','#9f323b','#d84932','#ff803d','#ffbd54','#ffe691','#fffee0'];
  const snow=['#182649','#303e79','#37569c','#5285d0','#65bbf3','#a3e7ff','#dcfaff','#ffffff'];
  const dusk=['#241b45','#392461','#543889','#7553be','#aa80ff','#f6a1ff','#ffdafa','#fff9ff'];
  const brass=['#462443','#7c4044','#bb6647','#ec9a50','#ffd36f','#fff5ab'];
  let c,rand,cache;
  const dot=(x,y,w,h,col)=>{
    c.fillStyle=col;c.fillRect(round(x),round(y),round(w),round(h));
  };
  function line(x,y,x2,y2,col,w=1){
    let n=Math.ceil(Math.max(1,Math.abs(x2-x),Math.abs(y2-y)));
    for(let i=0;i<=n;i++)dot(x+(x2-x)*i/n,y+(y2-y)*i/n,w,w,col);
  }
  function disc(x,y,r,h,col){
    for(let j=-h;j<=h;j++){
      const d=round(r*Math.sqrt(1-(j/(h+.15))**2));
      dot(x-d,y+j,d*2+1,1,col);
    }
  }
  function edge(dir,draw){
    c.save();if(dir<0){c.translate(640,0);c.scale(-1,1)}
    draw();c.restore();
  }
  function glow(x,y,r,rgb,strength){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,'rgba('+rgb+','+strength+')');
    g.addColorStop(.5,'rgba('+rgb+','+strength*.4+')');
    g.addColorStop(1,'rgba('+rgb+',0)');
    dot(x-r,y-r,r*2,r*2,g);
  }
  function spark(x,y,r,a,b=a){
    dot(x-r,y,r*2+1,1,a);dot(x,y-r,1,r*2+1,a);
    if(r>2)dot(x-1,y-1,3,3,a);
    dot(x,y,1,1,b);
  }
  function gem(x,y,r,p){
    for(let i=-r;i<=r;i++){
      const k=round((r-Math.abs(i))*.76);
      dot(x-k,y+i,k*2+1,1,p[0]);
      if(k>0)dot(x-k+1,y+i,2*k-1,1,p[i>0?3:5]);
      if(k>1)dot(x-k+1,y+i,k-1,1,p[i>0?4:p.length-1]);
    }
  }
  function chain(x,y,w,dip,dark,light){
    for(let j=0;j<=w;j++){
      const dy=round(Math.sin(j/w*Math.PI)*dip);
      dot(x+j,y+dy,1,2,dark);if(j%3)dot(x+j,y+dy,1,1,light);
    }
  }

  // 朱栏廊桥、金边瓦檐与随风轻摆的穗子。
  function tassel(x,y,n=9){
    const p=ember;
    dot(x-1,y,3,6,p[1]);dot(x,y,1,6,p[5]);
    gem(x,y+6,3,brass);dot(x-2,y+9,5,n-1,p[0]);
    dot(x-1,y+9,3,n-2,p[3]);dot(x-1,y+9,1,n-2,p[5]);
    dot(x-2,y+9,5,1,p[5]);dot(x,y+8+n,2,2,p[2]);
  }
  function lantern(x,y){
    const p=ember;
    dot(x-1,0,2,y-10,p[0]);dot(x-1,y-24,1,14,p[4]);
    glow(x,y,31,'255,117,37',.55);
    for(const s of [-1,1]){
      dot(x-7,y+s*12-1,15,4,p[0]);dot(x-6,y+s*12,13,2,brass[3]);
      dot(x-4,y+s*12,7,1,brass[5]);
    }
    disc(x,y,12,12,p[0]);disc(x,y,11,11,p[2]);disc(x-1,y-1,9,10,p[3]);
    disc(x-2,y-1,7,9,p[4]);disc(x-2,y-1,4,8,p[5]);
    for(let i=-9;i<=9;i++){
      const r=round(Math.sqrt(1-(i/11)**2)*7);
      dot(x-r,y+i,1,1,p[3]);dot(x+r,y+i,1,1,p[2]);dot(x-r+1,y+i,1,1,p[5]);
    }
    for(const j of [-10,10]){
      dot(x-6,y+j,13,1,p[1]);dot(x-5,y+j-1,11,1,p[5]);
    }
    spark(x-3,y-1,3,p[6],p[7]);tassel(x,y+14,11);
    glow(x-1,y-1,18,'255,183,41',.36);
  }
  function maple(){
    const bark=['#411f38','#643046','#8e423e','#cf6939'];
    const leaves=['#5c1c36','#8b2235','#b92e2b','#e94a20','#ff7d21','#ffb82f','#ffe164'];
    const clusters=[];
    function branch(x,y,len,a,w){
      const X=x+Math.cos(a)*len,Y=y+Math.sin(a)*len;
      for(let j=0;j<3;j++){
        if(w>j*2)line(x+j,y+j,X+j,Y+j,bark[j],w-2*j);
      }
      if(w<4){clusters.push([X,Y]);return}
      branch(X,Y,len*.79,a+.17+rand()*.25,w-2);
      branch(X,Y,len*.68,a-.48-rand()*.44,w-2);
    }
    branch(-18,149,47,-1.07,10);
    branch(-14,116,32,-.18,8);
    branch(-10,135,36,.62,7);
    for(const [x,y] of clusters){
      const r=9+round(rand()*12);
      disc(x,y,r,round(r*.42),leaves[1]);
      for(let i=0;i<40;i++){
        const a=rand()*tau,f=rand(),px=x+Math.cos(a)*r*f*1.42,py=y+Math.sin(a)*r*f*.69;
        const j=Math.max(0,Math.min(5,round(2.4-(py-y)/r*3.5+(rand()-.5)*2.7)));
        dot(px-2,py,5,3,leaves[j]);dot(px-1,py-1,3,4,leaves[j]);
        dot(px-1,py-1,3,2,leaves[j+1]);if(rand()<.6)dot(px+3,py-2,2,2,leaves[j+1]);
      }
    }
    for(let j=0;j<42;j++){
      const px=rand()*88,py=rand()*77+66;
      dot(px,py,3,1,leaves[round(rand()*3)+2]);dot(px+2,py-1,2,1,leaves[5]);
    }
  }
  function lacquer(){
    const p=ember;
    // 徽纹栏杆在角色后方，铺板顶端与碰撞线完全重合。
    for(let j=-8;j<640;j+=18){
      dot(j,278,4,22,p[0]);dot(j+1,279,2,21,p[2]);dot(j+1,280,1,20,p[4]);
      for(const d of [-1,1]){
        line(j+2,288,j+2+d*7,281,p[0],2);
        line(j+2,287,j+2+d*7,280,p[3]);
      }
    }
    for(const h of [277,292]){
      dot(0,h,640,6,p[0]);dot(0,h+1,640,4,p[2]);dot(0,h+1,640,2,p[3]);dot(0,h,640,1,p[5]);
    }
    for(let j=12;j<640;j+=56){
      dot(j-4,271,9,29,p[0]);dot(j-3,272,7,28,p[2]);dot(j-2,272,3,28,p[3]);dot(j-2,272,1,28,p[4]);
      for(const y of [271,294]){
        dot(j-6,y,13,5,p[0]);dot(j-5,y+1,11,2,p[4]);dot(j-4,y+1,7,1,p[6]);
      }
      gem(j,267,5,brass);
    }
    dot(0,300,640,60,p[0]);dot(0,308,640,5,p[3]);dot(0,313,640,1,p[5]);
    dot(0,315,640,14,p[2]);dot(0,316,640,2,p[3]);
    for(let j=-16;j<640;j+=32){
      dot(j,300,31,7,brass[3]);dot(j,300,31,2,brass[5]);
      dot(j,302,31,3,brass[4]);dot(j+1,306,30,1,p[2]);
      dot(j+1,308,3,3,p[1]);dot(j+1,308,2,2,p[6]);
      dot(j+4,303,7+rand()*15,1,brass[3]);
      dot(j+4,320,24,6,p[1]);dot(j+5,321,22,4,p[0]);
      dot(j,329,20,34,p[1]);dot(j+1,330,17,30,p[2]);
      if(j%64===16)gem(j,317,7,brass);
    }
  }
  function eaves({x,y,w}){
    const p=ember;
    for(const j of [12,w-13]){
      tassel(x+j,y+16,6);
      dot(x+j-6,y+10,13,10,p[0]);dot(x+j-5,y+11,11,6,p[2]);
      dot(x+j-1,y+11,3,7,p[4]);gem(x+j,y+15,4,brass);
    }
    dot(x+7,y+7,w-14,9,p[0]);dot(x+9,y+9,w-18,5,p[2]);
    dot(x+10,y+11,w-20,1,p[4]);
    for(let j=0;j<w;j++){
      const d=Math.min(j,w-j-1),u=Math.max(0,round((9-d)**2/15)*(d<9));
      dot(x+j,y-u,1,10,p[0]);dot(x+j,y-u+1,1,8,['#64304a','#873747','#ad4640','#7c2938'][j%4]);
      dot(x+j,y-u+1,1,3,p[4]);dot(x+j,y-u+1,1,2,p[6]);
      dot(x+j,y-u+7,1,1,p[4]);
    }
    for(const j of [2,w-3]){
      gem(x+j,y-3,4,brass);dot(x+j-1,y-4,2,2,p[7]);
    }
    const mid=x+round(w*.5);
    for(const d of [-1,1]){
      line(mid+d*5,y+11,mid+d*12,y+11,brass[4]);
      line(mid+d*12,y+11,mid+d*15,y+8,brass[4]);
    }
    gem(mid,y+11,6,brass);gem(mid,y+11,3,p);
  }

  // 积雪的冷暖面、冰晶和桥头灯。
  function pine(x,h){
    const p=snow;
    dot(x-3,300-h,7,h,p[0]);dot(x-1,300-h,3,h,p[2]);
    for(let j=0;j<7;j++){
      const y=298-j*h/8.1,w=round((1-j*.1)*h*.26);
      for(const d of [-1,1]){
        for(let i=0;i<=w;i+=2){
          const r=i/w,px=x+d*i,py=y+r*w*.66-12-w*.57;
          const f=round(1+Math.sin(i*1.4)*2+rand()*3);
          dot(px-2,py,5,(1-r)*16+f+5,p[0]);
          dot(px,py,3,(1-r)*10+f+6,'#205580');dot(px-1,py,3,(1-r)*8+f+4,p[2]);
          dot(px-2,py-4,5,f+7,p[3]);dot(px-2,py-4,5,f+4,p[4]);
          dot(px-1,py-5,4,f+3,p[5]);dot(px-1,py-6,4,f,p[6]);
          if(rand()>.38)dot(px-2,py-7,4,3,p[7]);
        }
      }
    }
    for(let i=0;i<13;i++)dot(x-i/3,300-h-6+i,1+i*.58,2,i%2?p[6]:p[7]);
  }
  function lamp(x){
    const p=snow,b=brass;
    dot(x-3,215,7,86,p[0]);dot(x-2,217,4,83,p[2]);dot(x-2,217,1,83,p[5]);
    dot(x-5,279,11,21,p[0]);dot(x-4,281,7,18,p[1]);dot(x-3,282,2,18,p[3]);
    dot(x-8,289,17,14,p[0]);dot(x-7,290,15,10,p[1]);dot(x-7,290,15,3,p[5]);
    for(const y of [222,232,276]){
      dot(x-5,y,11,5,p[0]);dot(x-4,y+1,9,2,b[3]);dot(x-4,y+1,6,1,b[5]);
    }
    glow(x,208,43,'255,182,75',.53);
    for(let i=0;i<=20;i++){
      const w=10-round(i/6);
      dot(x-w,198+i,w*2+1,1,p[0]);dot(x-w+2,198+i,w*2-3,1,b[3]);
      dot(x-w+3,198+i,w*2-6,1,b[4]);dot(x-w+4,198+i,w*2-9,1,b[5]);
      dot(x+2,198+i,1,1,b[1]);
    }
    for(let j=0;j<11;j++){
      const w=3+j;
      dot(x-w,188+j,w*2+1,1,p[0]);dot(x-w+2,188+j,w*2-4,1,p[2]);
      dot(x-w+1,187+j,3,1,p[6]);dot(x-w+2,187+j,3,1,p[4]);
    }
    dot(x-15,198,31,4,p[0]);dot(x-14,197,29,3,p[5]);dot(x-13,196,24,2,p[7]);
    disc(x,188,4,3,p[6]);disc(x-1,185,2,2,p[7]);
    glow(x-1,207,23,'255,204,97',.65);
    dot(x-4,203,3,10,'#fffefa');spark(x-3,207,3,'#fffcee');
  }
  function powder(x,y,w,depth){
    const p=snow;
    for(let i=0;i<w;i+=3){
      const h=depth+Math.sin(i*.23)*1.4+rand()*2,d=Math.min(w-i,3);
      dot(x+i,y,d,h+3,p[3]);dot(x+i,y,d,h+2,p[4]);dot(x+i,y,d,h,p[5]);
      dot(x+i,y,d,h-2,p[6]);dot(x+i,y,d,2,p[7]);
      if(rand()<.34)dot(x+i,y+h-1,2,1,p[7]);
    }
  }
  function frostBridge(){
    const p=snow;
    for(let x=-12;x<640;x+=38){
      for(let i=0;i<=38;i++){
        const off=round(Math.sin(i/38*Math.PI)*12);
        dot(x+i,279+off,1,4,p[0]);dot(x+i,279+off,1,2,p[4]);
      }
      dot(x-3,273,7,27,p[0]);dot(x-2,274,4,26,p[2]);
      dot(x-2,274,1,26,p[4]);gem(x,273,5,p);
      disc(x-1,270,4,2,p[6]);dot(x-3,269,5,1,p[7]);
    }
    dot(0,295,640,5,p[0]);dot(0,295,640,2,p[4]);
    dot(0,300,640,60,p[0]);
    for(let j=0;j<3;j++)for(let i=-j%2*13;i<640;i+=26){
      const y=303+j*13;
      dot(i,y,25,12,p[1]);dot(i+1,y,23,10,p[2]);dot(i+1,y,23,2,p[3]);
      dot(i+4+rand()*9,y+4,round(rand()*7+1),2,p[1]);
    }
    powder(0,300,640,7);
    for(let x=2;x<638;x+=3+rand()*11){
      const h=rand()*16+4;
      for(let j=0;j<h;j++){
        const w=round((1-j/h)*3);
        dot(x-w,307+j,2*w+1,1,p[3]);dot(x-w,307+j,w+1,1,p[5]);dot(x-w,307+j,1,1,p[6]);
      }
    }
  }
  function icicle({x,y,w}){
    const p=snow;
    dot(x,y+1,w,11,p[0]);dot(x+4,y+6,w-8,10,p[1]);
    for(let i=3;i<w-3;i+=4+rand()*4){
      const h=round((8+rand()*19)*(i<9||i>w-9?.6:1)),v=round(rand()*4+3);
      for(let k=0;k<h;k++){
        const r=round(v*(1-k/h)),px=x+i-r,py=y+7+k;
        dot(px-1,py,2*r+3,1,p[1]);dot(px,py,r*2+1,1,p[3]);
        dot(px,py,r+1,1,p[4]);dot(px,py,1,1,p[6]);
        if(k>h*.6)dot(px,py,r+1,1,p[5]);
      }
    }
    powder(x+1,y,w-2,6);dot(x+2,y+1,w-4,1,p[7]);
    for(const j of [7,w-11]){
      for(let k=0;k<4;k++){
        const px=x+j+rand()*7;
        disc(px,y,4,2+round(rand()*2),p[6]);dot(px-2,y-2,4,2,p[7]);
      }
      spark(x+j,y-3,3,p[5],p[7]);
    }
    for(let j=11;j<w-8;j+=23)spark(x+j,y+10+rand()*3,2,p[6],p[7]);
  }

  // 金色星轨与漂浮的紫晶石阶。
  function orbit(x,y,rx,ry,angle,col){
    const cs=Math.cos(angle),sn=Math.sin(angle);
    for(let i=0;i<270;i++){
      const u=rx*Math.cos(i*tau/270),v=ry*Math.sin(i*tau/270);
      dot(x+u*cs-v*sn,y+u*sn+v*cs,1,1,col);
    }
  }
  function armillary(x){
    const p=dusk,b=brass;
    for(let i=0;i<36;i++){
      const w=round(4+(i/12)**2);
      dot(x-w,264+i,w*2+1,1,p[0]);dot(x-w+2,264+i,w*2-3,1,p[2]);
      dot(x-w+3,264+i,3,1,p[3]);dot(x+w-3,264+i,1,1,b[3]);
    }
    for(const h of [264,271,291]){
      const w=h>285?14:9;
      dot(x-w,h,2*w+1,4,b[0]);dot(x-w+1,h+1,2*w-1,2,b[3]);dot(x-w+2,h+1,w,1,b[5]);
    }
    const y=237;
    glow(x,y,56,'166,77,255',.7);
    for(const r of [28,27,26,25,21])orbit(x,y,r,r,0,[b[4],b[1],b[3],b[5],b[1]][[28,27,26,25,21].indexOf(r)]);
    for(const a of [-.66,.72]){
      orbit(x,y,34,11,a,p[0]);orbit(x,y,33,10,a,b[4]);orbit(x,y,32,9,a,b[2]);
    }
    gem(x,y-28,6,brass);gem(x+22,y-18,4,p);gem(x+26,y+15,5,brass);
    spark(x-21,y-17,3,p[5],p[7]);
    glow(x,y,15,'255,145,190',.8);gem(x,y,12,brass);gem(x,y,9,p);
    spark(x,y,6,p[6],p[7]);
  }
  function crystal(x,y,h,lean){
    const p=dusk,w=round(h*.18);
    for(let i=0;i<h;i++){
      const k=round(Math.min(1,i/h*3)*w),cx=x+round(lean*(1-i/h));
      dot(cx-k-1,y-h+i,k*2+3,1,p[1]);dot(cx-k,y-h+i,k*2+1,1,p[i<h*.3?5:3]);
      dot(cx-k,y-h+i,k,1,p[i<h*.3?6:4]);dot(cx-k,y-h+i,1,1,p[6]);
    }
  }
  function astralBridge(){
    const p=dusk,b=brass;
    for(let x=-4;x<640;x+=72){
      chain(x,277,72,15,b[0],b[4]);
      dot(x-2,277,5,23,p[0]);dot(x-1,277,2,23,b[2]);dot(x-1,277,1,23,b[4]);
      dot(x-6,291,13,9,p[0]);dot(x-5,291,11,7,p[3]);dot(x-5,291,11,1,b[4]);
      gem(x,276,6,b);gem(x,276,4,p);glow(x,276,10,'248,169,250',.7);
      spark(x+36,292,2,b[5]);spark(x,267,2,p[6]);
    }
    dot(0,300,640,60,p[0]);dot(0,300,640,2,b[5]);dot(0,302,640,2,b[3]);
    for(let i=-10;i<640;i+=28){
      dot(i,305,27,9,p[2]);dot(i,305,26,5,p[3]);dot(i,305,26,2,p[5]);dot(i,305,11,1,p[6]);
      dot(i,315,28,1,b[4]);dot(i,316,28,1,b[2]);dot(i+7,318,27,25,p[1]);
      dot(i+8,318,19,11,p[2]);dot(i+9,319,6,3,p[3]);
      gem(i,310,4,brass);
    }
  }
  function astrolite({x,y,w}){
    const p=dusk,b=brass;
    for(let i=0;i<22;i++){
      const trim=round(Math.max(0,i-6)*1.14);
      dot(x+trim,y+i,w-trim*2,1,p[0]);dot(x+trim+2,y+i,w-trim*2-4,1,p[i>15?1:2]);
    }
    dot(x,y,w,3,b[3]);dot(x+1,y,w-2,1,b[5]);dot(x+2,y+3,w-4,4,p[4]);dot(x+2,y+3,w-4,2,p[6]);
    dot(x+3,y+7,w-6,2,p[1]);dot(x+4,y+9,w-8,1,b[4]);
    for(let j=9;j<w-5;j+=15){
      line(x+j,y+3,x+j-4,y+6,p[5],2);dot(x+j,y+13,3,2,p[4]);spark(x+j,y+13,1,p[6]);
    }
    const mid=x+round(w*.5);
    for(const d of [-1,1]){
      const tip=d<0?x+4:x+w-5;
      gem(tip,y+4,7,b);gem(tip,y+4,4,p);
      line(tip-d*4,y+9,tip-d*16,y+20,b[3]);
      line(mid+d*5,y+15,mid+d*20,y+15,b[4]);
      line(mid+d*20,y+15,mid+d*26,y+9,b[4]);
      const start=d<0?x+14:mid+9;
      chain(start,y+18,round(w*.5)-23,7,b[1],b[4]);
      gem(start+round((w*.5-23)/2),y+28,4,b);
    }
    gem(mid,y+15,10,b);gem(mid,y+15,7,p);spark(mid,y+15,3,p[7]);
    glow(mid,y+15,17,'255,140,233',.43);
  }

  function scenery(index,platforms){
    const theme=index>>1;
    rand=rng(35249+index*1323);
    const shade=c.createLinearGradient(0,0,0,310);
    shade.addColorStop(0,'#1d0c383d');shade.addColorStop(.38,'#2c164600');
    shade.addColorStop(1,['#58123e85','#34134f75','#14275178','#171e5ca5','#1f124a80','#36145e9e'][index]);
    dot(0,0,640,310,shade);
    if(theme===0){
      for(const d of [1,-1])edge(d,()=>{
        if(d>0||!index)maple();
        lantern(37,d>0?102:83);
        if(d===1)lantern(86,70);
      });
      lacquer();
      platforms.forEach(eaves);
    }else if(theme===1){
      for(const d of [1,-1])edge(d,()=>{
        pine(17,100);pine(44,index===3?78:59);pine(2,148);pine(6,62);
      });
      frostBridge();
      for(const d of [1,-1])edge(d,()=>lamp(28));
      platforms.forEach(icicle);
    }else{
      astralBridge();
      for(const d of [1,-1])edge(d,()=>{
        armillary(25);
        for(const [x,h,l] of [[4,48,-5],[8,23,8],[19,17,5],[48,24,6],[40,15,-2],[54,9,4]])crystal(x,300,h,l);
      });
      platforms.forEach(astrolite);
    }
  }
  const next=rng(417379);
  const dust=Array.from({length:68},()=>[next()*640,next()*318,next()*tau,next()]);
  function weather(index,t){
    const theme=index>>1;
    if(theme===0){
      for(let i=0;i<20;i++){
        const [x,y,a,s]=dust[i],u=(x+22*t+Math.sin(a+t)*8)%658-9,v=(y+(18+s*11)*t)%333-9;
        const k=Math.sin(a+t*4),w=k>0?1:-1;
        dot(u,v,3,2,ember[i%2?3:4]);dot(u+w,v-1,3,1,ember[5]);dot(u+2*w,v+1,1,1,ember[3]);
        if(Math.abs(k)>.5)dot(u-1,v-1,2,1,ember[4]);
      }
      for(const [x,y] of [[37,102],[86,70],[603,83]]){
        c.globalAlpha=.45+.15*Math.cos(x+3*t);spark(x-2,y-1,3,'#fffbd0');
      }
    }else if(theme===1){
      for(const [x,y,a,s] of dust){
        const i=s>.78?2:1;
        c.globalAlpha=.58+Math.sin(a+1.1*t)*.31;
        dot(x+Math.sin(a+t*.94)*13,(y+(11+s*13)*t)%325,i,i,snow[7]);
      }
    }else{
      for(const [x,y,a,s] of dust){
        const f=Math.sin(a+1.85*t);
        if(f>.23){
          c.globalAlpha=f;spark(x,y,1+round(s*f*1.4),s>.4?'#fff6bd':'#91f2ff');
        }
      }
      const z=(t+3)%6;
      if(z<1.3){
        const x=510-z*280,y=29+z*112;
        for(let i=0;i<42;i++){
          c.globalAlpha=(1-i/42)*Math.sin(z/1.3*Math.PI);
          dot(x+i,y-i*.4,2,1,'#fff2e6');
        }
        c.globalAlpha=Math.sin(z/1.3*Math.PI);spark(x,y,3,'#ffd3eb','#ffffff');
      }
      for(const d of [1,-1]){
        const a=t*1.38,x=d===1?25:615;
        c.globalAlpha=.92;spark(x+Math.cos(a)*28,237+Math.sin(a)*28,3,dusk[6],dusk[7]);
      }
    }
  }
  function draw(ctx,index,platforms,t=0){
    const key=index+'|'+platforms.map(p=>[p.x,p.y,p.w].join(',')).join('|');
    if(cache?.key!==key){
      const surface=document.createElement('canvas');surface.width=640;surface.height=360;
      c=surface.getContext('2d');scenery(index,platforms);cache={key,surface};
    }
    c=ctx;c.save();c.imageSmoothingEnabled=false;
    c.drawImage(cache.surface,0,0);weather(index,t);c.restore();
  }
  window.StarArenas={draw};
})();
