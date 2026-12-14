/* 星愿大陆 · 640 × 360 原创俯瞰地图。静态地形按像素绘制一次。
 * 航线、关卡标记、玩家及文字由上层界面叠加。 */
(() => {
  'use strict';
  const {sin,cos,round,abs,floor,sqrt,PI}=Math;
  const tau=PI*2, fx=[], streams=[];
  let base,g,seed;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const int=(a,b)=>floor(rand()*(b-a+1))+a;
  const pick=a=>a[int(0,a.length-1)];
  const ink='#271e47',milk='#fffce9',butter='#ffe783',pumpkin='#f89034',brown='#652e42',violet='#332365';
  const dark='#202557',cyan='#5ff4ff';
  function r(x,y,w,h,c){
    g.fillStyle=c;
    g.fillRect(round(x),round(y),round(w),round(h));
  }
  function l(a,b,c,d,col,w=1){
    const n=Math.max(1,abs(c-a),abs(d-b));
    for(let k=0;k<=n;k++)r(a+(c-a)*k/n,b+(d-b)*k/n,w,w,col);
  }
  function path(c,...p){
    for(let i=2;i<p.length;i+=2)l(p[i-2],p[i-1],p[i],p[i+1],c);
  }
  function oval(x,y,w,h,c){
    for(let j=-h;j<=h;j++){
      const half=floor(w*sqrt(1-(j/(h+.45))**2));
      r(x-half,y+j,1+half*2,1,c);
    }
  }
  function slice(p,dy,fn){
    let top=Infinity,bottom=-Infinity;
    for(let i=1;i<p.length;i+=2){top=Math.min(top,p[i]);bottom=Math.max(bottom,p[i]);}
    for(let j=top;j<bottom;j++){
      let xs=[];
      for(let i=0,k=p.length-2;i<p.length;k=i,i+=2){
        if(p[i+1]>j!==p[k+1]>j){
          xs.push(round(p[i]+(p[k]-p[i])*(j-p[i+1])/(p[k+1]-p[i+1])));
        }
      }
      xs.sort((a,b)=>a-b);
      for(let i=1;i<xs.length;i+=2)fn(xs[i-1],j+dy,xs[i]-xs[i-1]+1);
    }
  }
  const poly=(c,...p)=>slice(p,0,(x,y,w)=>r(x,y,w,1,c));
  function at(x,y,f){g.save();g.translate(round(x),round(y));f();g.restore()}
  function grad(w,...pal){
    const a=g.createLinearGradient(0,0,w,0);
    pal.forEach(([k,c])=>a.addColorStop(k,c));
    return a;
  }
  function mist(x,y,s,c){
    const a=g.createRadialGradient(x,y,0,x,y,s);a.addColorStop(0,c);a.addColorStop(1,c.slice(0,7)+'00');
    r(x-s,y-s,s*2,s*2,a);
  }
  function cross(x,y,n,c=milk){
    r(x-n,y,n*2+1,1,c);r(x,y-n-1,1,n*2+3,c);
    if(n>2)r(x-1,y-1,3,3,c);
    r(x,y,1,1,'#fff');
  }
  const twinkle=(x,y,c=milk,k=1)=>fx.push([x,y,c,k,rand()*tau]);
  function cloud(x,y,w,c){
    let h=int(2,5);
    for(let i=0;i<w;i+=int(3,7)){
      const s=round((.4+.6*sin(i*PI/w))*int(2,9));
      oval(x+i,y-int(0,h)-round(s/4),s+4,s,c);
    }
    r(x,y,w,2,c);r(x+w*.2,y+4,w*.72,1,c);
  }
  function horizon(){
    r(0,0,640,360,grad(640,[0,'#ff986c'],[.23,'#ffc29a'],[.45,'#73c8f4'],[.62,'#4283d1'],[.78,'#473e94'],[1,'#251c64']));
    const haze=g.createLinearGradient(0,0,0,88);
    haze.addColorStop(0,'#ffdea600');haze.addColorStop(1,'#fff9dea8');r(0,0,640,88,haze);
    mist(70,42,98,'#ffef91dd');
    oval(70,42,22,22,'#fffac8');oval(68,40,20,20,'#fffde7');
    for(let j=0;j<195;j++){
      const x=int(375,639),y=int(0,85);
      r(x,y,1,1,pick(['#ffffffb0','#a6a4ff','#ffdfac','#fff']));
      if(j%12===0)twinkle(x,y,'#fff9b9',1);
    }
    for(let j=0;j<11;j++){
      const x=int(-40,630),y=int(6,58);
      cloud(x,y,int(27,86),x<240?'#fff7d7aa':x<416?'#e3fcff55':'#d79bfd45');
    }
    mist(557,64,87,'#ec8bffc4');
    oval(558,63,40,40,'#ffc2ec');oval(557,62,38,38,'#ffe6cb');oval(555,59,34,34,'#fff6d7');
    for(const [x,y,a,b] of [[543,38,6,3],[549,34,4,3],[534,44,4,5],[582,46,4,6],[571,39,3,2],[537,63,7,8],[550,71,5,4]])oval(x,y,a,b,'#ffdeb9');
    path('#fffcc8',2,48,67,48,87,47);r(19,51,66,1,'#fffcc8');r(66,40,44,1,'#fffbd2');
    for(let j=0;j<3;j++){
      let row=grad(640,[0,['#e38470','#ca6667','#984465'][j]],[.38,['#91b8e0','#749ada','#506eb1'][j]],[.66,['#6c87cd','#505dac','#374082'][j]],[1,['#8d6fcd','#663d98','#432c84'][j]]);
      for(let x=0;x<640;x++){
        const y=round(58+j*10+sin(x*.022+j*3)*9+sin(x*.083+j)*6+sin(x*.22+j)*2+int(-1,1));
        r(x,y,1,95-y,row);
      }
    }
    for(let j=0;j<5;j++)cloud(int(-26,590),int(61,77),int(65,100),'#fff9e966');
    for(const [x,y,w] of [[15,29,42],[80,57,59],[190,52,42],[234,29,70],[312,33,25],[463,37,61],[543,56,82]]){
      r(x,y,w,1,'#fffedc88');r(x+w/4,y+3,w*.44,1,'#fffedc88');
    }
  }
  function water(){
    r(0,86,640,274,grad(640,[0,'#62b4ca'],[.16,'#7bd7d9'],[.37,'#409dd0'],[.58,'#326bc1'],[.7,'#3d48ae'],[.89,'#412687'],[1,'#271c67']));
    const deep=g.createLinearGradient(0,86,0,360);
    deep.addColorStop(0,'#e2fbffa3');deep.addColorStop(.17,'#fff6de28');deep.addColorStop(.6,'#23186305');deep.addColorStop(1,'#0b18478c');
    r(0,86,640,274,deep);
    for(let i=0;i<2450;i++){
      const x=int(0,639),y=int(86,359);
      const col=x>415?pick(['#cabfff38','#8f65ff50','#4563de6b','#1b153a50']):
        pick(['#84e4ff56','#f8fcff6b','#355ea257','#1135733a']);
      r(x,y,int(1,10),1,col);
      if(i%6===0)r(x+3,y+2,int(2,11),1,col);
    }
    // 夜色中的群星与银河
    for(let i=0;i<680;i++){
      const x=int(414,639),y=round(282-(x-449)*.37+sin(x/27)*19+(rand()+rand()-1)*74);
      r(x,y,1,1,pick(['#ad81ff','#56cfff','#eee1ff','#e395f8']));
      if(i%50===0)twinkle(x,y,butter,2);
    }
    for(let i=0;i<65;i++){
      const x=int(1,639),y=int(90,357);
      twinkle(x,y,x<395?milk:'#ffd8eb',1);
    }
  }
  // 由上表面的折线找出每一列的近岸，再向下分层刻出峭壁。
  const shores=[
    ['#4b2b4d','#7f3b45','#a95547','#d88046','#ffb459','#ffde84','#e8a339','#ffed95','#f8bf51'],
    ['#152d73','#2552a5','#4279d5','#72b9f3','#a2e3ff','#fcffff','#c8edff','#fff','#93cefa'],
    ['#26184b','#3a2066','#523294','#8348c9','#ce7bf1','#c99eff','#a976db','#f0c3ff','#7955c0']
  ];
  function isle(p,i,depth,float=false){
    const pal=shores[i],edge=new Map();
    const rough=[];
    for(let j=0;j<p.length;j+=2){
      const x=p[j],y=p[j+1],a=p[(j+2)%p.length]-x,b=p[(j+3)%p.length]-y;
      const k=Math.max(1,round(Math.hypot(a,b)/8));
      for(let n=0;n<k;n++){
        rough.push(x+round(n*a/k)+(n?int(-2,2):0),y+round(n*b/k)+(n?int(-2,2):0));
      }
    }
    slice(rough,0,(x,y,w)=>{for(let col=x;col<x+w;col++)edge.set(col,y)});
    const left=Math.min(...edge.keys()),right=Math.max(...edge.keys()),width=right-left;
    // 折返的海湾有两层相互遮挡的岸线，同一列中靠后的岩壁单独着色。
    if(!float){
      for(let j=depth;j>0;j--){
        const tint=j===depth?pal[0]:j>=depth-3?pal[1]:j>=4?pal[2]:pal[4];
        slice(rough,j,(x,y,w)=>r(x,y,w,1,tint));
      }
      for(const [x,y] of edge){
        const h=int(3,6);
        r(x-3,y+depth-4,7,6+h,'#47d7eb59');
        r(x-1,y+depth-2,3,3+h*.5,'#cdffffa6');
        if(rand()<.11)r(x,y+depth+4,int(3,12),1,'#89ebfc');
      }
    }
    let shade=1,len=5;
    for(let x=left;x<=right;x++){
      const y=edge.get(x);if(!y)continue;
      if(rand()<.17){shade=int(1,3);len=int(2,9)}
      const height=depth===0?0:round(float?5+sin(PI*(x-left)/width)*depth+sin(x*.36)*3+len:depth);
      r(x,y,1,height+1,pal[0]);r(x,y+1,1,height-2,pal[1]);
      r(x,y+1,1,height*.6+sin(x*.35)*2,pal[shade]);
      if(height>9){
        if(rand()<.08)r(x,y+6,1,int(3,height-5),pal[0]);
        if(rand()<.14)r(x,y+int(3,10),2,2,pal[4]);
      }
      r(x,y,1,4,pal[2]);
      r(x,y,1,2,pal[4]);
      if(rand()<.2)r(x,y+2,1,int(1,5),pal[4]);
    }
    slice(rough,0,(x,y,w)=>{
      r(x,y,w,1,pal[5]);r(x+1,y,Math.max(1,w-2),1,pal[6]);
      for(let j=0;j<floor(w*.06+rand());j++){
        const a=int(x+1,x+w-2);
        r(a,y,int(1,4),1,pick([pal[5],pal[7],pal[8],pal[8],pal[6]]));
      }
    });
    for(const [x,y] of edge)r(x,y-int(1,2),1,2,pal[5]);
    path(pal[5],...rough,rough[0],rough[1]);
  }
  function iceLake(x,y,w,h){
    for(let j=-h;j<=h;j++){
      const a=round(w*sqrt(1-(j/(h+.5))**2));
      const start=x-a+(j<0?round(sin(j*.31)*6):0),len=a*2+int(0,3);
      r(start-2,y+j-2,len+2,3,'#668ede');r(start,y+j,len,1,j<0?'#3eb2e7':'#71e5fc');
      for(let k=0;k<5;k++)r(int(start,start+len),y+j,int(1,7),1,pick(['#317dd4a0','#caffffae']));
      if(j>2)r(start-1,y+j,3,1,milk);
    }
    for(let j=0;j<7;j++){
      const sx=x+int(-w+7,w-7),sy=y+int(-h+6,h-6);
      oval(sx,sy,4,2,'#4689d7');oval(sx,sy-1,4,2,'#efffff');
    }
    path('#97efff',x-21,y-7,x-9,y-3,x-12,y,x-4,y+4,x+8,y+4);
    twinkle(x+6,y-4);twinkle(x-16,y+7);
  }
  function mountain(x,y,w,h,far=false){
    const col=far?['#3e427b','#626bc7','#778de5','#95bde8','#d2f1ff']:['#2a427c','#4761aa','#688eda','#98c8fc','#fff'];

    for(let j=0;j<h;j++){
      const a=round(w*j/h+sin(j*.35)*2),m=round((sin(j*.17)+sin(j*.44))*.055*j-j*.21);
      const sy=y-h+j;
      r(x-a,sy,2*a+1,1,col[0]);r(x-a+1,sy,a+round(m),1,col[2]);
      if(j>5){
        r(x-a,sy,round(a/3),1,col[1]);r(x+m,sy,round(a*.27),1,col[1]);
        if(j>10)r(x+round(a*.53),sy,round(a*.2),1,col[1]);
      }
      if(j<h*.63){
        const root=Math.max(0,1-j/(h*.63));
        const drifts=[[-.9,.22],[-.57,.57],[-.13,.38],[.18,.58],[.6,.41],[.9,.16]];
        for(const [dx,len] of drifts){
          if(j/h>len)continue;
          r(x+dx*a-a*root*.62,sy,Math.max(1,a*root*1.5),1,dx<0?col[4]:col[3]);
        }
      }
      if(j<=3)r(x-a,sy,2*a+1,1,col[4]);
      if(j>h*.26&&j<h*.82){
        const dx=round(sin(j*.48)*2);
        r(x+round(a*.47)+dx,sy,round(a*.16),1,col[2]);
        r(x-round(a*.6)+dx,sy,round(a*.27),1,col[3]);
        r(x-round(a*.6)+dx-1,sy,2,1,col[4]);
      }
      if(j>h*.62&&j<h*.85)r(x+round(a*.71),sy,3,1,col[1]);
    }
  }
  function trees(list,type){
    list.sort((a,b)=>a[1]-b[1]);
    for(const [x,y,size=7] of list){
      if(type===1)pine(x,y,size);
      else crown(x,y,size,type);
    }
  }
  function grove(x,y,rx,ry,n,type=0,size=8){
    const list=[];
    for(let j=0;j<n;j++){
      const a=rand()*tau,m=sqrt(rand());list.push([round(x+rx*m*cos(a)),round(y+ry*m*sin(a)),int(size-2,size+2)]);
    }
    trees(list,type);
  }
  function pine(x,y,s){
    oval(x+1,y,s-1,2,'#749ce7');
    r(x-1,y-5,3,6,'#473368');r(x-1,y-5,1,6,'#976484');
    for(let k=0;k<3;k++){
      const w=s-k*2;
      if(w<1)break;
      const yy=y-3-k*(s-2);
      for(let h=0;h<=w+2;h++){
        const a=round(w*(1-h/(w+2))),u=yy-h;
        r(x-a,u,2*a+1,1,'#273868');
        if(h>0)r(x-a,u,a+1,1,'#267299');
        if(h>1){
          r(x-a,u,2*a+1,1,'#8ac4f4');r(x-a,u,a+1,1,'#efffff');
          if(h>4||h===3)r(x-a-1,u,1,1,'#fcffff');
        }
      }
      r(x-1,yy-1,2,1,'#c0fffb');
    }
  }
  function crown(x,y,s,i){
    const pal=i===2?pick([
      ['#291d56','#4c2786','#7643c4','#b25ef5','#ffabff'],
      ['#20225c','#3e3190','#6255d4','#958bfd','#91f5ff']
    ]):pick([
      ['#612646','#9f3136','#d94e23','#fd8626','#ffdf4d'],
      ['#752a44','#b12b45','#f04025','#ff6432','#ffab43'],
      ['#653139','#ae5228','#ed8324','#ffb52d','#ffeb69']
    ]);
    oval(x+2,y+1,s+2,3,i===2?'#6440ad':'#c97435');
    r(x-1,y-9,3,10,pal[0]);r(x-1,y-8,1,8,i===2?'#b27cca':'#e38646');
    l(x,y-2,x-s+1,y-8,pal[0]);l(x,y-3,x+s,y-9,pal[0]);
    const rows=[];
    for(let j=0;j<16;j++){
      const a=rand()*tau,k=sqrt(rand())*s;
      rows.push([round(x+cos(a)*k),round(y-s-4+sin(a)*k*.64),int(2,round(s*.56))]);
    }
    for(let j=0;j<4;j++){
      for(const [xx,yy,b] of rows){
        const m=Math.max(1,b-round(j*.64));
        const up=yy-j;
        if(j>=2&&yy>y-s-3&&rand()<.74)continue;
        oval(xx,up,m,Math.max(1,m-1),pal[j]);
        if(j===3)r(xx,up-1,2,1,pal[4]);
      }
    }
  }
  function house(x,y,ice=false){
    at(x,y,()=>{
      const eave=ice?'#daf8ff':'#315177',shingle=ice?'#739ecf':'#507591',tint=ice?'#7592d5':'#b94d38';
      oval(2,0,15,4,ice?'#89bee8':'#c86a35');
      r(-11,-12,23,13,ink);r(-10,-10,20,9,tint);r(-9,-10,15,8,'#f8bf74');
      poly(ink,-14,-9,-6,-20,8,-20,14,-9);
      poly(shingle,-13,-10,-6,-19,7,-19,13,-10);
      poly(eave,-13,-11,-6,-20,6,-20,0,-11);
      poly('#fff1c7',-1,-10,6,-18,12,-10);
      r(-13,-10,14,1,ice?'#6795c0':'#23244d');
      if(ice){path('#fff',-13,-11,-6,-20,7,-20,13,-11);r(-8,-16,6,2,'#fff')}
      else{r(-6,-20,14,1,butter);r(-11,-13,12,1,'#7896a7')}
      r(4,-13,3,3,ink);r(5,-12,1,1,butter);
      r(-8,-8,6,6,brown);r(-7,-7,4,3,butter);r(-5,-7,1,4,brown);
      r(2,-8,6,8,ink);r(3,-7,4,7,'#985348');r(3,-6,2,3,'#ffda6d');
      r(-4,-22,3,5,ink);r(-5,-23,5,2,ice?milk:pumpkin);
    });
  }
  function pagoda(x,y,levels){
    at(x,y,()=>{
      oval(0,0,25,5,'#9d5130');
      r(-19,-7,39,8,brown);r(-17,-6,35,6,'#945846');r(-17,-6,19,5,'#e29653');
      r(-18,-7,37,1,'#f9d78d');r(-8,-6,16,8,'#7a3e3b');
      for(let k=0;k<4;k++)r(-7-k,-6+k*2,14+2*k,1,'#ffc673');
      for(let j=0;j<levels;j++){
        const w=18-j*3,Y=-7-14*j;
        at(0,Y,()=>{
          r(-w,-13,2*w+1,14,ink);r(-w+1,-12,2*w-1,11,'#9b232e');
          for(let i=0;i<5;i++){
            const xx=round((w-3)*(i-2)/2);
            r(xx-1,-10,4,9,'#571f39');r(xx,-10,2,8,'#ffae47');
            r(xx,-4,2,2,'#ffda6c');r(xx,-7,2,1,'#a3462b');
            r(xx-3,-10,1,10,'#ff5435');
          }
          r(-w-1,-2,2*w+3,2,'#c23128');r(-w-1,-3,2*w+3,1,'#ffae3f');
          for(let i=-w-1;i<w;i+=5)r(i,-4,1,4,'#6c2e40');
          const v=w+7;
          poly(ink,-v,-16,-w,-15,-6,-22,6,-22,w,-15,v,-16,v-3,-11,0,-9,-v+3,-11);
          poly('#3c3155',-v+1,-15,-w,-14,-6,-21,6,-21,w,-14,v-1,-15,v-4,-12,0,-10,-v+4,-12);
          poly('#52768b',-w,-14,-6,-21,6,-21,w,-14,0,-12);
          for(let k=-4;k<=4;k++)l(k*1.5,-21,k*w*.23,-13,'#314064');
          path('#df7529',-v,-16,-v+4,-13,0,-11,v-4,-13,v,-16);
          path('#ffe18b',-v,-17,-v+4,-14,0,-12,v-4,-14,v,-17);
          for(const d of [-1,1]){
            r((v-3)*d,-11,1,6,brown);oval((v-3)*d,-7,2,3,'#b5232b');r((v-3)*d-1,-9,2,4,'#ff703a');
            r((v-3)*d-1,-9,1,2,butter);
          }
        });
      }
      const yTop=-14*levels-15;
      r(-10,yTop,21,2,'#dc6f24');r(-9,yTop,19,1,butter);
      r(-1,yTop-12,3,12,brown);r(0,yTop-12,1,12,butter);
      for(let j=0;j<3;j++){oval(0,yTop-j*3-2,3-j,1,pumpkin);r(-2+j,yTop-j*3-3,4-j,1,butter)}
      cross(0,yTop-13,2);
    });
  }
  function torii(x,y){
    at(x,y,()=>{
      oval(1,0,24,4,'#cf7c45');
      for(const d of [-1,1]){
        const u=12*d;
        r(u-3,-30,6,30,ink);r(u-2,-29,4,28,'#b7202b');r(u-2,-26,2,24,'#ff6031');
        r(u-3,-5,7,5,ink);r(u-3,-5,7,1,butter);
        r(u-4,-24,8,2,ink);r(u-4,-23,8,1,pumpkin);
      }
      r(-18,-20,37,3,brown);r(-18,-20,37,1,'#ff7930');
      r(-19,-28,39,4,brown);r(-19,-28,39,2,'#ee392c');
      poly(ink,-24,-33,-15,-31,15,-31,24,-33,21,-28,-21,-28);
      path(butter,-24,-33,-15,-31,15,-31,24,-33);
      r(-4,-27,9,10,brown);r(-3,-26,7,8,butter);r(-2,-25,5,6,ink);r(0,-24,1,4,butter);
      for(let j=-12;j<=12;j++){
        const h=round(-16+cos(j*.12)*4);
        r(j,h,1,2,'#954a26');r(j,h,1,1,butter);
        if(j%4===0)r(j,h+2,1,3,milk);
      }
    });
  }
  function tower(x,y,w,h,dusk=false){
    const wall=dusk?['#48236d','#a850ba','#fca9e3','#ffeddd']:['#2d4684','#7699d7','#b7dcfc','#f5fcff'];
    const roof=dusk?['#2b1542','#692f90','#ad54d4','#ffadce']:['#18285f','#264fba','#358fe5','#8bfcff'];
    at(x,y,()=>{
      r(-w,-h,w*2+1,h,wall[0]);r(-w+1,-h,w*2-1,h-1,wall[1]);
      r(-w+1,-h,w+1,h-2,wall[2]);r(-w+2,-h,2,h-3,wall[3]);
      for(let k=-h+4;k<-6;k+=10){
        r(-w,k+7,w*2+1,2,wall[0]);r(-w-1,k+6,w*2+3,1,dusk?butter:milk);
        r(-1,k,3,5,ink);r(0,k,1,4,butter);
        if(w>6)for(const d of [-1,1]){r(d*5-1,k,3,5,ink);r(d*5,k,1,4,butter)}
      }
      r(-w-2,-h-2,2*w+5,5,wall[0]);r(-w-2,-h,2*w+5,1,dusk?butter:milk);
      const height=round(w*2.5);
      for(let j=0;j<height;j++){
        const a=round((w+2)*(dusk?sin((j/height)**1.6*PI*.68):(j/height)**1.4));
        const b=j-h-height;
        r(-a-1,b,a*2+3,1,roof[0]);r(-a,b,2*a+1,1,roof[1]);
        r(-a,b,a+1,1,roof[2]);r(-a,b,round(a*.4)+1,1,roof[3]);
        if(a>2)r(round(a*.57),b,1,1,roof[2]);
        if(dusk&&j%7===0)r(-a+1,b,2*a-1,1,butter);
      }
      r(-w-3,-h-1,w*2+7,1,dusk?butter:milk);
      const top=-h-height;
      r(0,top-9,1,10,brown);
      if(dusk){
        oval(0,top-4,2,3,'#ffa949');cross(0,top-5,1);
      }else{
        poly('#b02958',1,top-9,8,top-8,5,top-6,9,top-4,1,top-4);
        path('#ff8294',1,top-9,7,top-8,5,top-7);
        r(-1,top-10,3,2,butter);
      }
    });
  }
  function palace(x,y,dusk=false){
    const wall=dusk?['#432256','#9850bb','#f29dea','#fed7fa']:['#273874','#6d8ecc','#a2caf3','#fff'];
    at(x,y,()=>{
      oval(0,1,41,6,dusk?'#7640b2':'#7cafee');
      for(const d of [-1,1])tower(d*19,-8,6,23,dusk);
      tower(0,-9,9,31,dusk);
      r(-28,-19,57,19,wall[0]);r(-27,-18,55,17,wall[1]);r(-26,-16,53,15,wall[2]);
      r(-27,-20,55,2,wall[3]);
      for(let j=-28;j<=28;j+=7){
        r(j-2,-23,5,5,wall[0]);r(j-1,-23,3,5,wall[3]);
        r(j-1,-13,3,7,wall[0]);r(j,-12,1,5,butter);
      }
      for(const d of [-1,1])tower(d*31,0,5,14,dusk);
      r(-10,-23,21,24,wall[0]);r(-9,-22,19,22,wall[1]);r(-8,-21,13,19,wall[2]);
      poly(wall[0],-12,-21,0,-34,12,-21);poly(dusk?'#9843ac':'#3672d9',-10,-22,0,-33,10,-22);
      path(dusk?butter:milk,-12,-21,0,-34,12,-21);
      oval(0,-8,7,8,wall[0]);r(-7,-8,15,8,wall[0]);r(-5,-7,11,7,ink);
      oval(0,-8,5,6,ink);r(-3,-9,7,9,dusk?'#ff8bdc':'#61c8ff');r(-2,-9,5,9,milk);
      for(let j=0;j<4;j++){r(-8-j,1+j*2,17+j*2,2,wall[0]);r(-8-j,1+j*2,17+j*2,1,wall[3])}
      if(dusk){
        oval(0,-23,6,6,pumpkin);oval(-1,-24,6,6,butter);
        oval(1,-26,5,5,'#8a48b5');cross(3,-25,1);
      }else{
        cross(0,-24,3,'#eafaff');path(cyan,-2,-26,2,-22);path(cyan,2,-26,-2,-22);
      }
    });
    twinkle(x,y-65,butter,2);
  }
  function crystal(x,y,w,h,tone=0){
    const c=tone?['#13428f','#276ac8','#40d9f5','#f9ffff']:['#442187','#8232d0','#f271ff','#fff4ff'];
    const k=int(-3,3);
    poly(c[0],x-w,y-3,x-w,y-h*.58,x+k,y-h,x+w,y-h*.58,x+w,y-2,x,y+1);
    poly(c[1],x-w+1,y-4,x-w+1,y-h*.58,x+k,y-h+2,x+w-1,y-h*.58,x+w-1,y-2,x,y);
    poly(c[2],x-w+1,y-3,x-w+1,y-h*.58,x+k,y-h+2,x,y-h*.47,x,y);
    poly(c[3],x+k,y-h+1,x-w+1,y-h*.58,x,y-h*.47);
    path(c[3],x+k,y-h,x+w,y-h*.58,x,y-h*.47);
    twinkle(x+k,y-h,c[3],1);
  }
  function crystals(x,y){
    oval(x,y,14,3,'#6a2baf');
    crystal(x,y,5,int(19,29),1);crystal(x+7,y+2,4,int(10,18));crystal(x-6,y+2,3,int(9,16));
  }
  function gate(x,y){
    at(x,y,()=>{
      oval(0,0,31,6,'#59289c');
      for(let i=0;i<3;i++){
        r(-26+i*2,-i*2,53-i*4,2,violet);r(-26+i*2,-i*2,53-i*4,1,'#f299ff');
      }
      oval(0,-19,19,20,ink);oval(0,-19,17,18,'#6848ac');oval(0,-19,15,16,cyan);
      oval(0,-19,13,14,'#375fcb');oval(0,-19,11,13,'#722fbb');
      mist(0,-18,16,'#30fcffb0');
      for(let j=0;j<35;j++)r(int(-8,8),int(-28,-11),1,1,'#fff');
      cross(0,-19,3);
      for(const d of [-1,1]){
        const xx=d*17;
        r(xx-4,-26,9,21,ink);r(xx-3,-25,7,20,'#9947ca');r(xx-3,-25,3,20,'#ce7fff');
        for(const yy of [-23,-11,-7])r(xx-4,yy,9,1,butter);
        poly(ink,xx-6,-25,xx,-40,xx+6,-25);poly('#dc75ff',xx-4,-26,xx,-38,xx+4,-26);
        path(butter,xx-5,-25,xx,-40,xx+5,-25);
        cross(xx,-39,2);
      }
      poly(ink,-7,-34,0,-47,7,-34,0,-29);
      poly(pumpkin,-6,-34,0,-45,6,-34,0,-30);cross(0,-36,3);
    });
    twinkle(x,y-19,milk,3);
  }
  function boat(x,y){
    at(x,y,()=>{
      oval(0,2,15,3,'#2c72b1');r(-13,2,28,1,'#afffff');
      poly(ink,-15,-6,16,-6,8,2,-8,2);poly('#a94c35',-12,-5,13,-5,8,0,-8,0);
      r(-12,-4,26,1,butter);
      r(-1,-30,2,25,brown);r(-9,-24,17,1,brown);
      poly('#eea576',-1,-27,-14,-9,-1,-9);poly(milk,-2,-25,-12,-10,-2,-12);
      poly('#d04042',1,-22,13,-10,1,-10);poly('#ff9f44',1,-20,9,-12,1,-12);
      poly('#b8254d',1,-31,12,-29,1,-26);
    });
  }
  function cascade(x,y,w,h){
    g.save();
    for(let j=0;j<w;j++){
      const height=h-int(0,18);
      const tint=pick(['#69efff','#a49aff','#a3fdff','#6398fa','#5a47e9']);
      g.globalAlpha=.77;
      r(x+j,y,1,height*.66,tint);
      g.globalAlpha=.44;
      r(x+j,y+round(height*.66),1,height*.34,tint);
    }
    g.restore();
    oval(x+w/2,y,w/2+2,2,'#8bceff');r(x,y,w,1,'#fff');
    streams.push({x,y,w,h});
  }
  function mapleCoast(){
    isle([-8,95,23,90,44,103,96,97,126,90,160,92,192,101,206,125,200,141,216,154,208,165,181,172,179,182,137,195,145,207,168,213,178,235,160,251,139,250,116,266,87,262,65,275,20,262,3,271,-6,267],0,12);
    grove(92,110,60,10,18,0,8);
    grove(22,112,30,9,7,0,8);
    pagoda(61,134,2);pagoda(98,122,1);
    grove(58,144,54,7,17);
    pagoda(164,126,3);
    grove(125,146,13,9,5);
    grove(197,139,7,9,5);
    for(const [x,y] of [[84,159],[48,164],[104,175],[23,180],[71,184],[47,192]])house(x,y);
    grove(11,160,13,33,14,0,9);grove(120,181,10,5,6,0,7);
    grove(151,176,12,3,6,0,6);
    // 城墙与灯市
    for(let j=-1;j<11;j++){
      const x=j*12;
      r(x,197,12,9,'#5f3143');r(x,198,12,6,'#cd6e41');r(x,198,12,2,'#f7a556');
      r(x,195,13,3,'#3c3155');r(x,195,13,1,'#87a2a3');
      r(x+3,199,1,5,'#8c4045');r(x+8,200,2,3,'#ffdc72');
    }
    for(const x of [20,39,100,113]){
      r(x-1,196,2,17,ink);r(x-2,196,4,1,butter);r(x-3,198,6,1,brown);
      oval(x,202,3,4,'#bd1e2e');oval(x,201,2,3,'#ff5728');r(x-1,199,1,5,'#ffdc57');
      r(x-2,206,5,1,brown);r(x-1,207,2,2,pumpkin);
    }
    torii(75,217);
    grove(18,218,22,10,12);
    grove(149,235,17,10,10);
    grove(116,243,7,7,4,0,7);
    grove(26,252,30,9,12,0,9);
    for(let i=0;i<25;i++){
      const x=int(3,165),y=int(217,255);
      if(abs(x-77)>25)r(x,y,2,1,pick(['#fe7b27','#ef4823','#ffffd2']));
    }
    boat(188,226);
    boat(111,312);
    isle([-16,302,16,298,51,304,65,317,60,326,83,334,98,365,-16,376],0,8);
    grove(25,331,46,17,14,0,12);grove(29,357,64,11,17,0,16);
  }
  function north(){
    isle([227,157,243,140,236,118,252,101,290,94,310,99,341,87,383,90,412,104,411,133,423,145,410,158,391,157,367,169,374,179,387,192,378,213,398,230,390,249,384,258,345,265,313,252,284,262,254,253,239,267,221,253,207,236,212,221,203,208,217,189,248,180,249,164],1,16);
    mountain(245,130,32,50,true);mountain(309,116,32,54,true);mountain(269,132,43,81);mountain(298,127,29,51);
    mountain(390,110,27,42,true);
    grove(277,124,48,9,17,1,7);
    palace(363,109);
    grove(409,132,6,14,6,1,7);
    iceLake(275,144,37,14);
    grove(324,150,6,15,7,1,7);
    grove(390,153,14,3,6,1,6);
    grove(286,174,31,6,14,1,7);
    grove(226,200,8,7,4,1,6);
    for(const [x,y] of [[239,182],[270,173],[291,187],[258,193],[331,213],[361,218]])house(x,y,true);
    grove(366,202,8,13,7,1,7);
    grove(321,231,27,11,10,1,7);
    grove(371,248,21,8,9,1,7);
    grove(229,245,11,6,6,1,7);
    iceLake(273,246,27,7);
    // 漂冰
    for(const [x,y] of [[198,269],[330,302],[216,324],[246,295],[369,284],[394,183],[225,138],[285,330],[183,299],[395,316]]){
      const w=int(6,14),h=int(2,6);
      oval(x,y+2,w+2,h,'#2a68b5');oval(x,y+1,w,h,'#80dcff');oval(x,y-1,w,h,'#efffff');r(x-2,y-2,w*.6,1,'#a0efff');
    }
    isle([238,366,247,343,269,344,276,333,296,337,317,323,348,331,379,340,394,364],1,8);
    grove(320,352,57,16,19,1,10);
    grove(302,365,61,12,16,1,12);
  }
  function moonlands(){
    mist(548,159,95,'#df8dff77');
    // 浮空岩层置于远云之后，瀑布从岛缘向下散成星屑。
    for(const [x,y,w] of [[426,128,67],[516,209,122],[574,126,99],[397,302,162],[481,331,96],[578,268,99]]){
      cloud(x,y,w,'#7761d0');cloud(x+7,y-6,w-9,'#9e7fec');cloud(x+12,y-10,w-15,'#dbb0fc');
    }
    isle([422,106,431,91,464,96,477,106,459,113,437,111],2,17,true);
    crystals(447,101);
    grove(463,102,5,3,4,2,5);
    isle([486,129,498,111,520,102,541,104,569,90,608,101,620,120,639,133,626,151,603,149,587,161,550,164,541,155,521,159,499,149],2,36,true);
    cascade(596,151,10,66);
    grove(513,129,18,7,7,2,7);
    grove(610,130,14,7,8,2,8);
    palace(560,115,true);
    crystals(507,144);crystals(611,144);
    // 星河渡口
    isle([410,190,430,178,437,167,465,157,483,174,502,173,517,196,509,210,520,221,500,232,492,250,465,247,446,254,429,246,407,245,400,227,411,208],2,36,true);
    cascade(478,246,12,62);cascade(494,238,4,44);
    grove(448,176,22,5,8,2,6);
    grove(497,197,8,7,5,2,7);
    gate(455,204);
    crystals(416,218);crystals(495,226);
    grove(411,240,5,7,5,2,6);
    // 星辰观测台
    isle([539,244,551,230,568,232,587,221,610,233,614,244,626,252,605,267,565,264,549,256],2,22,true);
    grove(598,250,13,3,6,2,7);
    tower(576,251,9,19,true);crystals(550,247);
    for(const [x,y] of [[549,305],[532,278],[622,187],[420,278],[437,318],[520,232]]){
      poly(ink,x-6,y,x,y-3,x+7,y,x+1,y+10);poly('#8346bd',x-5,y,x+5,y,x+1,y+8);
      oval(x,y,6,2,'#eea1ff');twinkle(x,y-5,cyan,2);
    }
    isle([535,363,547,338,590,332,611,310,649,308,658,380],2,10,true);
    grove(607,354,47,14,16,2,11);crystals(593,342);crystals(624,331);grove(602,369,63,13,20,2,12);
  }
  function paint(){
    seed=813033;base=document.createElement('canvas');base.width=640;base.height=360;
    g=base.getContext('2d');g.imageSmoothingEnabled=false;
    horizon();water();mapleCoast();north();moonlands();
    // 海面与星河中的倒影。
    for(let j=0;j<95;j++){
      const x=int(52,105),y=int(283,320);
      r(x,y,int(1,7),1,pick(['#fff8c96e','#fffcc96e','#87f2ed9c']));
    }
    for(let j=0;j<23;j++){
      const x=int(115,157),y=int(282,301);
      r(x,y,int(1,7),1,'#c7fff8ab');
    }
    mist(0,62,145,'#ff983536');mist(280,55,117,'#bbf9ff27');mist(629,80,140,'#ff9bff25');
    for(const [x,y,c] of [[455,181,'#99fcff86'],[561,103,'#ffeb9c65'],[74,195,'#ff7c372d']])mist(x,y,27,c);
    const vignette=g.createLinearGradient(0,266,0,360);
    vignette.addColorStop(0,'#26104b00');vignette.addColorStop(1,'#170c4480');r(0,266,640,94,vignette);
    g=null;
  }
  function draw(ctx,t=0){
    if(!base)paint();
    g=ctx;g.save();g.imageSmoothingEnabled=false;g.drawImage(base,0,0);
    for(const [x,y,c,k,a] of fx){
      const v=cos(t*2+a);
      if(v<.6)continue;
      g.globalAlpha=Math.min(1,(v-.6)*3);cross(x,y,v>.88?k:0,c);
    }
    g.globalAlpha=1;
    for(const {x,y,w,h} of streams){
      for(let i=0;i<w*2;i++){
        const dy=(i*31+t*(29+i%3*17))%h;
        g.globalAlpha=1-dy/h;r(x+i%w,y+dy,1,3+i%4,milk);
      }
    }
    g.globalAlpha=1;
    for(let i=0;i<4;i++){
      const x=(t*12+i*17)%362-52,y=45+sin(x*.035)*7+i%3*4;
      const a=round(sin(t*6+i)*2);path('#6b4366',x-3,y-a,x,y,x+3,y-a);
    }
    for(let i=0;i<26;i++){
      const x=(i*77+8*t)%227+sin(.8*t+i)*5,y=(92+i*61+t*(6+i%4))%233+47;
      const a=sin(2*t+i);
      r(x,y,2,1,a>0?'#ff6a30':'#ffb034');r(x+1,y+a,1,1,'#ffdb7b');
    }
    for(let i=0;i<47;i++){
      const x=220+(i*87%193)+sin(t+i)*7,y=60+(i*37+t*(6+i%8))%226;
      r(x,y,i%4===0?2:1,1,'#fff');
    }
    g.restore();g=null;
  }
  window.StarMap={draw};
})();

