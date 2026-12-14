// 星愿小筑。只在第一次进家园时绘制地形与木屋，动画与布置单独叠加。
'use strict';
(() => {
  const spots={
    plots:[[316,282],[416,282],[516,282]],decor:[[316,181],[416,181],[516,181]],
    mail:[92,228],pet:[149,282],
    // 热区和动物共用站位；小范围溜达时仍在按钮内。
    friends:count=>count===4?[[40,283],[103,283],[166,283],[229,283]]:count===3?[[65,283],[146,283],[224,283]]:count===2?[[121,283],[202,283]]:[[149,283]]
  };
  const {round:R, floor:F, sin, cos, PI}=Math;
  const ink='#4f303c',wood=['#57323d','#85423e','#ac5741','#dc8048','#f4ae5f','#ffdf96'];
  const gold=['#853f37','#ca6331','#ed8b28','#ffbc2d','#ffdf57','#fff7a3','#fffde1'];
  const leaf=['#275752','#34734c','#519740','#78b83c','#9dd742','#d2ee60'];
  const blossom=['#8b3a60','#bf4373','#e36689','#ff98a7','#ffbdbe','#ffe1ce'];
  const stone=['#504761','#81727d','#a68e8a','#ceb0a0','#e6d2b9','#fff2cf'];
  const pool=['#28496b','#3673a1','#38a7bf','#56dadd','#a0f9f2','#efffff'];
  const cropIds=['carrot','tomato','pumpkin','berry','melon'],petIds=['cat','bunny','fox','otter'];
  const sprites=new Map(),urls=new Map();
  const pats=new Map(),tones={dusk:new Map(),night:new Map()};
  let skyLight='day';
  let c,seed=1;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const n=max=>F(rand()*max);
  function layer(name,w,h,painter){
    if(!sprites.has(name)){
      const prev=c,state=seed,canvas=document.createElement('canvas');
      canvas.width=w;canvas.height=h;c=canvas.getContext('2d');seed=97;
      try{painter();sprites.set(name,canvas)}finally{c=prev;seed=state}
    }
    return sprites.get(name);
  }

  // 只在烘焙各时段的静态小院时换色。草木偏蓝绿，瓦片、木色和花瓣保留暖色。
  function tint(col){
    if(skyLight==='day'||typeof col!=='string'||col.length!==7)return col;
    const table=tones[skyLight];
    if(!table.has(col)){
      const rgb=parseInt(col.slice(1),16),r=rgb>>16,g=rgb>>8&255,b=rgb&255;
      const leaf=g>r&&g>b,water=b>r&&g>r;
      const values=skyLight==='night'?
        leaf?[11+.12*r,12+.46*g,49+.18*b+.29*g]:
        water?[13+.18*r,14+.48*g,60+.52*b]:
        [12+.37*r,10+.34*g,49+.31*b+.1*r]:
        leaf?[39+.96*r,11+.66*g,48+.38*b+.06*g]:
        [39+.89*r,7+.67*g,47+.52*b];
      table.set(col,'rgb('+values.map(R).join(',')+')');
    }
    return table.get(col);
  }
  function box(x,y,w,h,col){
    c.fillStyle=tint(col);c.fillRect(R(x),R(y),R(w),R(h));
  }
  function halo(x,y,r,light,edge='#ffa55200'){
    const glow=c.createRadialGradient(x,y,0,x,y,r);
    glow.addColorStop(0,light);glow.addColorStop(1,edge);
    box(x-r,y-r,2*r,2*r,glow);
  }
  function line(x,y,a,b,col,w=1){
    const count=Math.max(1,R(Math.max(Math.abs(x-a),Math.abs(y-b))));
    for(let i=0;i<=count;i++)box(x+(a-x)*i/count,y+(b-y)*i/count,w,w,col);
  }
  function oval(x,y,w,h,col){
    for(let j=-h;j<=h;j++){
      const span=R(w*Math.sqrt(1-(j/(h+.3))**2));
      box(x-span,y+j,span*2+1,1,col);
    }
  }
  function gem(x,y,s,col){
    for(let i=-s;i<=s;i++){
      const w=R((s-Math.abs(i))*.83);
      box(x-w,y+i,2*w+1,1,col);
    }
  }
  function glint(x,y,s=2,col='#fffdd0'){
    box(x-s,y,s*2+1,1,col);box(x,y-s,1,s*2+1,col);
    if(s>2)box(x-1,y-1,3,3,col);
    box(x,y,1,1,'white');
  }
  function rim(x,y,w,h,a,b){
    box(x,y+1,w,h-2,a);box(x+1,y,w-2,h,a);
    box(x+1,y+1,w-2,h-2,b);
  }
  function plank(x,y,w,h,v=false){
    rim(x,y,w,h,wood[0],wood[2]);
    box(x+1,y+1,w-2,h-3,wood[3]);
    box(x+1,y+1,w-2,v?h-2:1,wood[4]);
    if(v)box(x+w-3,y+1,2,h-2,wood[2]);
    if(v)box(x+2,y+2,1,h-4,wood[5]);
    for(let i=0;i<w*h/55;i++){
      const a=x+2+n(w-4),b=y+2+n(h-4);
      box(a,b,v?1:Math.min(5,x+w-a-1),v?Math.min(5,y+h-b-1):1,wood[2+n(2)]);
    }
  }
  function flower(x,y,i=0,s=1){
    const [a,b,d]=[['#995643','#fffde4','#ffb72c'],['#aa3c53','#ff696b','#ffeca0'],
      ['#a93c6a','#ffa9c2','#fff5af'],['#725899','#bfabff','#fffcd3'],['#c47726','#ffe13b','#a84d39']][i];
    const q=(j,k,w,h,col)=>box(x+j*s,y+k*s,w*s,h*s,col);
    q(0,1,1,5,leaf[1]);q(-2,3,2,1,leaf[2]);q(1,2,2,1,leaf[1]);
    q(-1,-1,3,5,a);q(-2,0,5,3,a);q(-1,-2,3,5,b);q(-2,-1,5,3,b);q(0,0,1,1,d);
  }
  function grass(x,y,h=4){
    line(x,y,x-3,y-h+2,leaf[2],2);line(x,y,x+1,y-h,leaf[1],2);
    line(x+1,y,x+4,y-h+2,leaf[3],2);line(x+1,y-1,x+1,y-h,leaf[4]);
  }
  function crown(x,y,r,p=leaf){
    // 以不同亮度的小叶群构造树冠，不规则边缘保留逆光。
    oval(x,y,r,R(r*.77),p[0]);
    for(let j=0;j<4;j++){
      for(let i=0;i<15;i++){
        const a=(i+rand())*.42,rx=(.51+rand()*.34)*r,ry=rx*.71;
        const s=R(r*(.16+rand()*.22)),u=x+cos(a)*rx,v=y+sin(a)*ry-j*r*.11;
        oval(u,v,s,R(s*.77),p[j]);
        if(j>1)oval(u-1,v-s*.23,R(s*.8),R(s*.56),p[j+1]);
      }
    }
    for(let j=0;j<r*4;j++){
      const u=n(r*2)-r,v=n(r*1.55)-r;
      if(u*u+v*v>r*r)continue;
      const col=p[Math.min(5,(v>0?1:3)+n(3))];
      box(x+u,y+v,2+n(3),2,col);box(x+u+2,y+v-1,2,2,col);
    }
  }
  function bush(x,y,w=18,flowers=false){
    for(let i=-w;i<w;i+=9){
      const s=7+n(6);
      crown(x+i,y-s*.6,s);
      if(flowers)flower(x+i+n(6),y-s-2,n(5));
    }
    for(let i=-w-7;i<w+5;i+=5)grass(x+i,y+3,5+n(6));
  }
  function tree(x,y,r,p){
    const bx=x>300?1:-1;
    for(let j=-15;j<15;j++){
      const a=x+j+bx*R(j*.15);
      line(a,y,a+bx*9,y-66,wood[j<-7?3:j<6?1:0],2);
      line(a+bx*9,y-66,a,y-100,wood[j<-7?3:j<6?1:0],2);
    }
    for(const s of [-1,1]){
      line(x-4,y-53,x+46*s,y-95,wood[0],12);
      line(x-3,y-54,x+46*s,y-95,wood[1],7);
      line(x-2,y-53,x+44*s,y-94,wood[3],2);
      for(let j=0;j<9;j++)line(x+11*s,y-j-9,x+29*s,y-j*.4,wood[j<5?0:2],3);
    }
    for(const [dx,dy,k] of [[-1,0,.75],[1,0,.74],[0,-.1,1],[-.66,-.85,.8],[.65,-.76,.9],[0,-1.32,.76]])
      crown(x+dx*r,y-99+dy*r,R(k*r),p);
    for(let j=0;j<6;j++)grass(x-28+n(52),y,6);
  }
  function fence(x,y,w){
    for(let dy of [-14,-6])plank(x,y+dy,w,6);
    for(let i=1;i<w-3;i+=19){
      plank(x+i,y-20,8,25,true);box(x+i+2,y-22,4,2,wood[1]);box(x+i+2,y-21,3,2,wood[5]);
      box(x+i+3,y-12,2,2,wood[1]);box(x+i+3,y-5,2,2,wood[1]);
      grass(x+i+2,y+4,4);
    }
  }
  function sky(time){
    const night=time==='night',dusk=time==='dusk';
    const tones=night?['#151b53','#484386','#cf94c0','#71689e','#554989','#b794cf']:
      dusk?['#965594','#ff9075','#ffe5a5','#ffe29a','#f68e7e','#ffe9a4']:
      ['#4ab5f4','#96ecff','#fff2ac','#fff9e6','#c0edff','#fffcdf'];
    const grad=c.createLinearGradient(0,0,0,115);
    grad.addColorStop(0,tones[0]);grad.addColorStop(.62,tones[1]);grad.addColorStop(1,tones[2]);
    box(0,0,640,360,grad);
    if(night){
      for(let i=0;i<113;i++){
        const x=(i*241+R(cos(i)*29))%610,y=(i*37+R(sin(i)*13))%85;
        if(i%13===0)glint(x,y,2,'#ffeeb0');
        else box(x,y,1+i%2,1,i%4?'#ece5ff':'#a3cfff');
      }
    }
    if(dusk)halo(328,64,145,'#ffeea1fc','#ffad5e00');
    for(const [x,y,s] of [[time==='day'?321:443,48,18],[500,26,11],[547,64,19],[231,29,8],[384,63,6]]){
      for(let i=0;i<18;i++){
        const dx=(rand()-.5)*s*6,r=R(s*(1-Math.abs(dx)/(4*s))*(.6+.7*rand()));
        const height=night?.45:dusk?.64:1;
        oval(x+dx,y-r*.25*height,r,R(r*.8*height),tones[3]);
        oval(x+dx,y+r*.21*height,r,R(r*.46*height),tones[4]);
      }
      for(let i=0;i<11;i++)box(x+(rand()-.7)*s*7,y+n(s),5+n(26),night?1:2,tones[5]);
    }
    if(dusk){
      halo(328,63,64,'#fff27bd1');
      oval(328,63,23,23,'#ffcd65');oval(328,63,21,21,'#fff8c0');
      box(298,64,34,1,'#ffdf8e');box(332,68,48,2,'#ffda8d');box(287,70,36,2,'#ffd48c');
    }
    if(night){
      // 用逐行月牙保留月亮背后的星空。
      halo(322,49,56,'#99bcff9a','#8bafff00');
      for(let y=-16;y<=16;y++){
        for(let x=-16;x<=16;x++){
          const r=x*x+y*y,d=(x-7)**2+(y+7)**2;
          if(r<=247&&d>205)box(322+x,49+y,1,1,r>=203||d<250?'#ffc87c':'#fffab9');
        }
      }
      glint(333,41,3,'#ffdb7a');glint(346,53,1);glint(298,43,1);
    }
    const ridge=night?['#494780','#343967','#272f61','#827bbe','#273665','#183455']:
      dusk?['#c57592','#a0567a','#743d68','#ffd19c','#86436c','#6f3967']:
      ['#89b7db','#70bbbd','#62af93','#d0edf1','#5caf91','#459575'];
    for(let k=0;k<3;k++){
      const col=ridge[k];
      for(let x=0;x<640;x+=2){
        const y=83+16*k+sin(x*.034+k*2)*11+sin(x*.065+k)*4+sin(x*.17)*2+n(3);
        box(x,y,2,90,col);
        if(k===0&&sin(x*.034)<-.66)box(x,y,2,3+n(5),ridge[3]);
        if(k===2){
          const h=4+n(13);
          line(x,y+4,x,y-h,ridge[4],3);box(x-2,y-h*.47,6,h*.7,ridge[4]);
        }
      }
    }
    for(let i=0;i<640;i+=9)oval(i,127+n(7),10,6+n(8),ridge[5]);
  }
  const bank=y=>588+R(11*sin(y*.039)+7*cos(y*.064));
  function land(){
    box(0,131,640,236,'#a9d952');
    for(let y=131;y<360;y+=2){
      const a=bank(y), b=a+47;
      const wave=n(5);
      box(a-5,y,58,2,'#608538');box(a,y,50,2,'#8d6044');box(a+2,y,46,2,pool[1]);
      box(a+6+wave,y,39,2,pool[2]);box(a+9+wave,y,29,2,'#55d9cf');
      box(a+n(28)+8,y,3+n(9),1,'#8dedd6');box(b+3,y,4,2,leaf[2]);
      if(n(3)===0){
        const side=!!n(2),x=side?b:a;
        oval(x,y,4,3,stone[1]);oval(x-1,y-1,3,2,stone[3]);box(x-2,y-2,3,1,stone[5]);
        grass(x+(side?5:-4),y+3,6);
      }
    }
    for(let i=0;i<600;i++){
      const x=n(576),y=139+n(225);
      if(x>bank(y)-18)continue;
      oval(x,y,4+n(13),1+n(3),['#afdb57','#b9e263','#9ed349','#95cc48'][n(4)]);
    }
    for(let i=0;i<1600;i++){
      const x=n(590),y=136+n(228);
      if(x>bank(y)-7)continue;
      const a=['#8fc345','#d7ed72','#daf092','#83b844'][n(4)];
      box(x,y,2+n(3),1,a);box(x+n(6),y-1,1,1,a);
      if(n(8)===0)grass(x,y,3);
      else if(!n(15))flower(x,y,n(5));
    }
    for(let j=0;j<150;j++){
      const y=212+j,x=192+sin(j*.025)*14+j*.22;
      const w=30+j*.053+Math.max(0,24-Math.abs(j-20)*1.9);
      for(const [dx,col] of [[3,'#94b33f'],[1,'#d4aa5d'],[-2,'#f2c978'],[-6,'#ffdb8d']])
        box(x-w-dx-n(3),y,w*2+dx*2+n(5),1,col);
      for(let i=0;i<3;i++)box(x+n(w*2)-w,y,1+n(4),1,['#f7bb64','#ffefa8','#dc9856'][i]);
    }
    for(let j=0;j<8;j++){
      const y=234+j*18,x=192+sin(j*.45+.55)*14+j*4.5;
      for(const d of [-1,1]){
        const a=x+d*(8+n(6)),b=y+n(4),w=7+n(6);
        oval(a,b+2,w,5,'#c58960');oval(a,b,w,5,'#efbc80');oval(a,b-1,w-1,4,'#ffe3a0');
        box(a-w+3,b-3,w,1,'#fff5c2');
      }
    }
    for(let k=0;k<5;k++){
      const y=226+k*2,x=232+k*70;
      for(let i=0;i<70;i+=13)oval(x+i,y,7,3,'#ecd072');
    }
    for(let i=0;i<7;i++){
      const x=570+i*9;
      plank(x,191+R((i-3)**2*.6),10,29,true);
    }
    for(let x=0;x<566;x+=19){
      crown(x,136+n(8),13+n(5));if(n(2))flower(x,133,n(4));
    }
    fence(0,150,575);
  }
  function panes(x,y,w,h){
    rim(x-4,y-4,w+8,h+8,wood[0],wood[2]);rim(x-2,y-2,w+4,h+4,wood[0],wood[5]);
    if(skyLight==='day'){
      box(x,y,w,h,'#47506e');box(x+1,y+1,w-2,h-2,'#73b8c9');
      for(let i=0;i<w;i++){
        const r=R(h*(.55+.17*sin(i*.19)));
        box(x+i,y+r,1,h-r,'#ffc56d');box(x+i,y+r+3,1,h-r-3,'#ffe78c');
      }
      for(let i=2;i<w*.5;i+=7)line(x+i,y+2,x+1,y+i+1,'#ccf9f3',2);
    }else{
      const glow=c.createLinearGradient(x,y,x,y+h);
      glow.addColorStop(0,'#ff943f');glow.addColorStop(.7,'#fffba6');glow.addColorStop(1,'#ffc26f');
      box(x,y,w,h,glow);
      for(let i=0;i<h;i++){
        const curtain=R(w*(.06+.25*(1-i/h)**3));
        box(x,y+i,curtain,1,'#e0584899');box(x+w-curtain,y+i,curtain,1,'#e0584899');
      }
    }
    box(x+w/2-1,y,3,h,wood[1]);box(x+w/2-1,y,1,h,wood[4]);
    box(x,y+h/2,w,3,wood[1]);box(x,y+h/2,w,1,wood[4]);plank(x-6,y+h+1,w+12,5);
  }
  function windowBox(x,y,w){
    plank(x,y,w,12);
    for(let i=x+3;i<x+w-2;i+=5)box(i,y+1,1,9,wood[1]);
    for(let i=x;i<x+w;i+=4){
      oval(i,y-2,5,5,leaf[1]);oval(i-1,y-4,4,4,leaf[3]);
      if(n(3))flower(i,y-6-n(5),n(5));
      if(!n(3))line(i,y,i-1,y+5,leaf[1],2);
    }
  }
  function tileRoof(x,y,w,h){
    for(let j=0;j<h;j+=6){
      const off=R(j*.38),width=w+2*off;
      box(x-off-2,y+j,width+5,10,'#663046');
      for(let i=0;i<width;i+=13){
        const a=x-off+i,b=y+j,k=Math.min(13,width-i+1);
        box(a,b,k,7,'#913145');box(a,b,k,5,'#cb4640');box(a,b,k,1,'#ffaf64');
        box(a+1,b+1,k-1,2,['#f6774f','#eb6641','#ef7247'][n(3)]);
        box(a,b,1,6,'#a63b3c');box(a+2,b+5,k-4,1,'#ea5a42');
        if(n(2))box(a+2,b+1,4,1,'#ff9958');
      }
    }
  }
  function lamp(x,y){
    box(x-1,y-11,3,7,ink);rim(x-6,y-6,13,14,wood[0],gold[2]);
    box(x-4,y-4,9,10,gold[4]);box(x-2,y-3,5,8,gold[5]);box(x-1,y-2,2,5,'white');
    box(x-6,y-6,13,2,wood[1]);box(x-4,y-8,9,2,ink);box(x-4,y+8,9,2,ink);
    box(x,y+10,1,4,gold[1]);box(x-1,y+13,3,5,'#d63c41');
  }
  function heart(x,y){
    for(const s of [-1,1]){
      oval(x+3*s,y-2,4,4,'#852640');oval(x+3*s,y-2,3,3,'#ff6265');
    }
    for(let i=0;i<6;i++){
      box(x-6+i,y+i,13-i*2,1,'#852640');
      if(i<5)box(x-5+i,y+i,11-i*2,1,'#fa4a61');
    }
    box(x-4,y-4,2,2,'#ffe8ca');
  }
  function cottage(){
    oval(163,207,118,15,'#78a43e');oval(156,207,98,11,'#597c39');
    // 砖烟囱与山墙后方的长屋顶。
    rim(195,34,22,39,ink,'#a74a45');
    for(let j=0;j<6;j++)for(let i=0;i<2;i++){
      const a=196+i*10,b=35+j*5;
      box(a,b,9,4,'#d76a4d');box(a,b,9,1,'#ffa873');
    }
    rim(192,29,28,9,ink,'#934039');box(194,30,24,3,'#fa9060');
    rim(68,102,182,108,ink,'#c68668');
    for(let j=0;j<11;j++){
      box(71,109+j*8,176,7,'#f5c481');box(71,109+j*8,176,4,'#ffe19d');
      for(let i=0;i<6;i++)box(73+n(165),110+j*8+n(5),4+n(5),1,'#eeb773');
    }
    for(let j=0;j<3;j++)for(let i=0;i<12;i++){
      const x=69+i*15,y=192+j*6;rim(x,y,15,6,stone[0],stone[2]);box(x+2,y+1,11,2,stone[3]);
    }
    for(const x of [69,141,205,240])plank(x,115,10,89,true);
    box(69,121,181,13,'#9f5342');plank(63,119,191,10);
    for(let i=73;i<247;i+=12)rim(i,128,7,9,wood[0],wood[2]);
    tileRoof(102,55,135,62);
    plank(97,51,145,8);
    panes(86,144,40,34);
    windowBox(80,185,53);
    panes(215,146,19,31);
    windowBox(212,182,27);
    // 门楣和圆拱蓝门。
    for(const [r,col] of [[23,ink],[21,wood[3]],[18,wood[1]],[16,ink],[14,'#35829a']]){
      oval(178,163,r,r,col);box(178-r,163,r*2+1,44,col);
    }
    for(let i=-12;i<=13;i+=5){
      const h=R(Math.sqrt(14**2-i*i));
      box(178+i,163-h,2,h+42,'#49a5ad');box(180+i,163-h+1,1,h+41,'#29637d');
    }
    for(let j=0;j<2;j++){
      plank(164,175+j*23,29,5);box(166,177+j*23,2,2,ink);
    }
    oval(178,161,10,10,ink);oval(178,161,9,9,gold[3]);oval(178,161,8,8,gold[5]);heart(178,162);
    oval(187,187,3,3,ink);oval(187,186,2,2,gold[3]);box(186,185,2,1,gold[6]);
    for(let j=0;j<3;j++){
      const x=153-5*j,y=205+5*j,w=50+10*j;
      rim(x,y,w,7,wood[0],wood[2]);box(x+1,y+1,w-2,2,wood[4]);box(x+2,y+1,w-4,1,wood[5]);
    }
    lamp(144,154);lamp(209,145);
    // 前坡屋顶及阁楼小窗。
    for(let i=0;i<83;i++){
      const k=R(i*.83);
      box(109-k,39+i,2*k+1,1,i%7===0?'#cc8448':'#ffe299');
    }
    for(let i=0;i<5;i++){
      const w=17+i*10;
      box(109-w,60+i*12,2*w,2,'#d98f51');
    }
    for(const s of [-1,1]){
      line(108,41,109+s*65,119,ink,7);
      line(108,41,109+s*65,118,wood[2],5);
      line(107,34,109+s*67,112,'#56273b',9);
      line(107,33,109+s*67,111,'#a63639',7);
      line(107,32,109+s*67,110,'#e65339',5);
      line(107,32,109+s*67,110,'#ffab60',2);
      plank(109+s*46,106,7,25,true);
    }
    for(let i=0;i<8;i++){
      const x=109+12*i;
      line(x,114,x+2,122,wood[1],2);
    }
    plank(52,118,118,9);
    oval(109,88,21,21,wood[0]);oval(109,88,19,19,wood[4]);oval(109,88,16,16,wood[1]);
    if(skyLight==='day'){
      oval(109,88,14,14,'#57a5b7');oval(109,92,11,10,'#ffe281');
      line(98,86,107,77,'#c5faff',2);line(98,90,111,77,'#c5faff');
    }else{
      oval(109,88,14,14,'#ffac4aff');oval(109,90,12,11,'#ffea85ff');oval(109,91,8,9,'#fffbd8ff');
    }
    box(107,73,4,30,wood[1]);box(94,86,30,4,wood[1]);box(108,74,1,26,wood[4]);box(96,87,26,1,wood[4]);
    windowBox(87,109,46);
    for(let i=0;i<21;i++){
      const x=229+n(28),y=118+n(15)+R((x-230)*.66);
      oval(x,y,4,4,leaf[1]);oval(x-1,y-2,3,3,leaf[3]);
      if(!n(3))flower(x,y-2,n(3));
    }
    for(let j=0;j<4;j++){
      const x=211+j*7;
      for(let i=0;i<4-j;i++)oval(x,124+i*6+n(4),3,3,leaf[1+i%3]);
    }
    bush(78,213,21,true);bush(119,216,16,true);bush(240,215,17,true);
  }
  function mailbox(){
    plank(90,235,7,30,true);rim(78,222,28,19,ink,'#af3639');rim(80,223,24,15,ink,'#fa6260');
    box(84,225,16,2,'#ffad7d');box(84,228,16,3,'#913043');box(86,229,12,2,ink);
    box(103,214,2,16,wood[0]);box(105,215,8,6,'#d4314b');box(105,215,7,2,'#ff7156');
    box(86,231,12,6,'#fff8e1');line(86,231,92,234,'#c27b5c');line(92,234,97,231,'#c27b5c');grass(95,263,7);
  }
  function landscape(){
    land();
    tree(15,183,47,blossom);tree(620,153,44,leaf);
    bush(26,197,32,true);bush(561,161,4,true);
    cottage();
    for(let x=2;x<117;x+=25)bush(x,245+n(12),10,true);
    const time=skyLight;
    skyLight='day';mailbox();skyLight=time;
    if(time==='night')halo(94,227,31,'#ff74444d');
    for(let i=0;i<20;i++)flower(274+n(283),229+n(6),n(5));
    for(let i=0;i<19;i++){
      const x=9+n(108),y=269+n(50);
      flower(x,y,n(5),n(2)+1);
    }
    for(let i=0;i<5;i++)crown(i*8,296-i*6,17);
    for(let i=0;i<16;i++)flower(n(60),282+n(42),n(5));
    for(let i=0;i<3;i++){
      const y=249+29*i,x=bank(y)+25;
      oval(x,y,8,4,leaf[1]);oval(x,y-1,7,3,leaf[3]);flower(x+2,y-5,2);
    }
    fence(0,351,196);fence(283,351,290);
    for(let x=0;x<640;x+=12){
      if(x>173&&x<303)continue;
      const y=355+n(20)-R(Math.max(0,105-Math.min(x,640-x))*.25);
      crown(x,y,15+n(9),n(7)?leaf:blossom);
      for(let j=0;j<2;j++)flower(x+n(13),y-13-n(8),n(5),1+n(2));
    }
  }
  function backdrop(time){
    sky(time);
    skyLight=time;
    try{landscape()}finally{skyLight='day'}
    if(time==='day')return;
    // 屋内的光照到花箱与台阶。暖色灯串沿着院墙弯下。
    for(const [x,y,r] of [[109,87,51],[105,163,58],[225,162,32],[178,192,62]]){
      halo(x,y,r,'#ffa95172');
    }
    for(const [x,y] of [[144,154],[209,145]]){
      lamp(x,y);halo(x,y,34,'#ffca53b5');
    }
    for(let i=0;i<3;i++){
      const start=234+114*i;
      for(let k=0;k<114;k++){
        const y=92+R(13*sin(k*PI/114));
        box(start+k,y,1,2,'#281d43');
        if(k%19===10){
          const x=start+k;
          box(x-1,y+1,3,4,'#3e2c55');
          oval(x,y+5,2,3,(k+i)%2?'#ffb364':'#ff7482');
          box(x-1,y+3,3,4,'#fffbb0');
          halo(x,y+5,12,'#ffbd6ab9');
        }
      }
      if(i!==2){
        const x=start+114;
        rim(x-2,91,5,48,'#342244','#764557');box(x-1,92,1,46,'#c37d65');
        gem(x,90,4,'#ed9969');gem(x,89,2,'#fff0a2');
      }
    }
  }
  function sprig(x,y,s){
    for(const d of [-1,1]){
      line(x,y,x+d*s,y-s,leaf[0],2);
      oval(x+d*(s-1),y-s,3,2,leaf[1]);
      oval(x+d*s,y-s-1,2,1,leaf[4]);
      box(x+d*s,y-s-2,2,1,leaf[5]);
    }
    line(x,y,x,y-s-3,leaf[2],2);box(x,y-s-3,1,4,leaf[5]);
  }
  function produce(id,x,y,stage){
    if(stage===0){sprig(x,y,4);return}
    if(stage===2&&(id==='berry'||id==='melon')){
      sprig(x,y,10);
      for(const dx of id==='melon'?[0]:[-5,4,0]){
        const r=id==='melon'?9:4,b=y-6+(dx?0:-5);
        oval(x+dx,b,r,r,id==='melon'?leaf[1]:'#5c418e');
        oval(x+dx,b-1,r-1,r-2,id==='melon'?leaf[4]:'#ad7bea');
        if(id==='melon')for(let k=-1;k<=1;k++)box(x+4*k,b-7,2,14,leaf[2]);
        glint(x+dx-2,b-2,1);
      }return;
    }
    const carrot=id==='carrot',pumpkin=id==='pumpkin';
    if(stage===1){
      if(id==='tomato')box(x-1,y-19,3,20,wood[2]);
      sprig(x,y,7);sprig(x,y-5,4);flower(x+3,y-9,pumpkin?4:0);return;
    }
    if(carrot){
      sprig(x-1,y-14,6);sprig(x,y-14,3);
      for(let j=0;j<17;j++){
        const w=R(Math.min(4+j,7,7-j*.41));
        box(x-w,y-16+j,2*w+1,1,gold[0]);
        if(w>0)box(x-w+1,y-16+j,2*w-1,1,'#f8731a');
        if(w>1)box(x-w+1,y-16+j,w,1,'#ffac25');
      }
      for(let j=0;j<3;j++)box(x+2-j,y-12+j*4,4-j,1,'#cc4a2a');
      box(x-4,y-14,3,2,'#fff68b');box(x-3,y-9,3,1,'#ffe674');
    }else if(pumpkin){
      sprig(x-2,y-12,5);
      for(const dx of [-6,6,-3,3,0]){
        const h=8-R(Math.abs(dx)*.33);
        oval(x+dx,y-7,5,h,'#9e3c23');oval(x+dx,y-7,4,h-1,'#f66b1f');
        oval(x+dx-1,y-8,2,h-3,'#ffac24');box(x+dx-2,y-10,2,2,'#ffe74f');
      }
      line(x-1,y-14,x+2,y-18,leaf[0],3);line(x,y-15,x+3,y-18,leaf[3]);
    }else{
      box(x-1,y-21,3,22,wood[2]);sprig(x,y-2,7);sprig(x,y-10,6);
      for(const [dx,dy] of [[-5,-10],[5,-6],[3,-16]]){
        const a=x+dx,b=y+dy;
        oval(a,b,6,5,'#912536');oval(a,b-1,5,4,'#f83a33');oval(a-1,b-2,3,2,'#ff7344');
        box(a-3,b-3,2,2,'#fff5ab');box(a-3,b-6,7,2,leaf[1]);box(a-1,b-7,2,4,leaf[2]);
      }
    }
  }
  function plot(id,stage){
    const x=48,y=40;
    rim(3,12,90,59,'#80703c','#864632');plank(4,10,88,7);
    rim(5,14,86,53,wood[0],'#b06c48');
    for(let i=0;i<3;i++){
      const a=10+i*26;
      rim(a,18,24,45,'#8a4a36','#da9050');
      box(a+2,19,20,2,'#efaa64');box(a+1,50,22,12,'#b97040');
      for(let j=0;j<50;j++)box(a+2+n(19),21+n(37),1+n(3),1,['#995537','#f3a754','#ae673c'][n(3)]);
      for(let j=0;j<2;j++)oval(a+11,30+j*23,8,3,'#8e4f35');
    }
    plank(3,13,5,54,true);plank(88,13,5,54,true);plank(2,64,92,8);
    for(let j=0;j<2;j++)for(let i=0;i<3;i++){
      const a=x-26+i*26,b=y-7+j*23;
      if(id)produce(id,a,b,stage);
    }
    for(const a of [3,86])for(const b of [10,65]){rim(a,b,7,7,wood[0],wood[4]);box(a+2,b+2,3,3,wood[1])}
    if(!id)plus(x,y-2);
  }
  function plus(x,y){
    oval(x,y+2,11,10,'#70453460');oval(x,y,11,11,wood[1]);oval(x,y,10,10,'#ffebaf');
    oval(x,y,8,8,'#fff9da');box(x-5,y-1,11,3,'#c47b3f');box(x-1,y-5,3,11,'#c47b3f');
  }
  function support(x,y,w,h){
    rim(x,y,w,h,stone[0],stone[2]);box(x+1,y+1,w-2,h-4,stone[3]);box(x+1,y+1,w-2,2,stone[5]);
    box(x+3,y+2,2,h-4,stone[4]);box(x+w-5,y+1,3,h-2,stone[1]);
  }
  function decor(id,t=0){
    // 布置坐标以正方形中心为原点，落脚线 y=29。
    if(!id){
      for(let i=0;i<32;i++){
        const a=i*.196;
        box(cos(a)*30-2,sin(a)*15+14,4,2,'#628941');
        box(cos(a)*30-2,sin(a)*15+13,4,2,'#fff8b4');
      }
      plus(0,2+R(sin(t*2)*2));return;
    }
    if(id==='arch'||id==='chime'){
      const pink=id==='arch';
      for(const i of [-1,1]){
        const x=i*24;box(x-3,-10,7,39,wood[1]);box(x-2,-10,3,37,wood[4]);
        oval(x,27,8,3,leaf[1]);
      }
      for(let i=-28;i<=28;i+=2){
        const y=-26+Math.round(i*i*.021);oval(i,y,6,5,pink?blossom[2]:pool[2]);
        oval(i,y-2,5,4,pink?blossom[4]:pool[4]);
        if(!(i%8))flower(i,y,2);
      }
      for(let j=-1;j<=1;j++){
        const x=j*14,y=(j?0:9)+sin(t+j)*2;
        box(x,-20,1,y+20,gold[4]);
        if(pink)glint(x,y,4);
        else{oval(x,y,7,6,blossom[2]);oval(x,y-2,6,5,blossom[5]);glint(x,y+6,3)}
      }return;
    }
    if(id==='swing'){
      for(const s of [-1,1]){
        const x=s*25;
        line(x-4,-21,x-11,27,wood[0],6);line(x-3,-20,x-10,27,wood[3],3);
        line(x-4,-21,x+5,27,wood[0],6);line(x-3,-20,x+6,27,wood[4],3);
      }
      plank(-36,-27,72,8);
      for(let i=-31;i<36;i+=5)oval(i,-26+(i%3),5,4,leaf[1+i%2+1]);
      for(let i=-30;i<34;i+=9)flower(i,-29+i%4,n(3));
      const dx=R(sin(t*2)*5),dy=R(cos(t*4));
      for(const x of [-13,13]){
        line(x,-21,x+dx,14+dy,wood[0],3);line(x+1,-21,x+1+dx,14+dy,wood[5]);
        box(x-1,-23,5,3,gold[2]);box(x,-23,2,2,gold[5]);
      }
      plank(dx-17,12+dy,36,7);
      for(let i=0;i<2;i++)flower(-32+i*5,23,2+i);
      grass(30,32,8);flower(27,25,4);
    }else if(id==='lamp'){
      plank(-5,-28,10,56,true);plank(-24,-27,49,6);
      for(let i=0;i<2;i++)support(-8-i*4,18+6*i,16+i*8,7);
      for(const s of [-1,1]){
        const k=s*17+R(sin(t*2+s)*1.8);
        line(0,-9,17*s,-22,wood[1],3);
        line(s*17,-22,k,-11,ink,2);lamp(k,-4);
        const glow=c.createRadialGradient(k,-4,1,k,-4,23);
        glow.addColorStop(0,'#fff695b0');glow.addColorStop(1,'#ffa13400');box(k-23,-27,46,46,glow);
      }
      heart(0,-27);flower(10,20,2);flower(-15,24,0);
    }else if(id==='flowers'){
      for(const x of [-23,19])plank(x,-22,5,54,true);
      for(let j=0;j<3;j++){
        const y=-10+j*17;
        plank(-30,y,60,5);
        for(let i=0;i<4;i++){
          const x=-21+i*14;rim(x-6,y-9,13,9,wood[1],wood[3]);box(x-5,y-7,2,6,wood[4]);
          rim(x-7,y-11,15,4,wood[0],wood[4]);
          oval(x,y-11,6,3,leaf[1]);oval(x,y-14,4,4,leaf[3]);
          for(let q=0;q<3;q++)flower(x-4+q*4,y-14-(q===1?3:0)+R(sin(t*2+i+j)),(j+i+q)%5);
        }
      }
      grass(-23,32,7);grass(20,32,6);
    }else if(id==='tent'){
      for(const side of [-1,1]){
        line(0,-24,side*36,28,ink,2);box(side*36,24,3,8,wood[1]);
        line(side*7,-32,-side*11,-2,ink,4);line(side*7,-32,-side*11,-2,wood[4],2);
      }
      for(let j=0;j<53;j++){
        const w=R(j*.59);
        box(-w,j-24,w*2+2,1,'#8f3748');box(1-w,j-24,w*2,1,'#f16159');
        if(j>1)box(1-w,j-24,R(w*1.4),1,'#ffb252');
        if(j>14)box(1-w,j-24,w,1,'#ffe195');
        if(j>25){
          const a=R((j-25)*.49);box(-a-4,j-24,a*2+2,1,'#93374d');
          box(-a-3,j-24,a*2-2,1,'#572e47');
        }
      }
      for(let j=0;j<5;j++){
        const x=-18+j*9,y=-R((j-2)**2)*2;
        line(x-4,y-2,x+4,y+1,ink);gem(x,y+3,3,j%2?'#e4404d':'#60d5ca');
      }
      heart(0,-12);lamp(24,14);
    }else if(id==='statue'){
      for(let j=0;j<4;j++){
        const w=[15,11,16,22][j];support(-w,4+j*6,2*w,7);
      }
      gem(0,15,6,ink);gem(0,15,5,gold[3]);gem(0,15,3,gold[5]);
      for(let j=0;j<3;j++){
        const r=23-j*2;
        for(let i=0;i<5;i++){
          const a=i*PI*.4,b=(i+1)*PI*.4;
          for(let k=0;k<r;k++){
            const dx=cos(a)*k;
            line(sin(a)*k,-11-dx,sin(a+PI*.2)*k*.56,-11-cos(a+PI*.2)*k*.56,gold[[0,2,4][j]],2);
            line(sin(b)*k,-11-cos(b)*k,sin(a+PI*.2)*k*.56,-11-cos(a+PI*.2)*k*.56,gold[[0,1,3][j]],2);
          }
        }
      }
      heart(0,-11);glint(-10,-16,2+R(sin(t*5)));
    }else if(id==='fountain'){
      for(let j=0;j<2;j++){
        const w=j?17:32,y=j?-6:19;
        oval(0,y+4,w,10,stone[0]);oval(0,y+2,w-1,10,stone[2]);oval(0,y,w,10,stone[5]);
        oval(0,y,w-3,8,pool[1]);oval(0,y+1,w-4,7,pool[3]);oval(0,y-1,w-7,5,pool[2]);
        support(j?-4:-8,y-(j?12:23),j?9:17,j?14:28);
      }
      oval(0,-19,5,5,stone[0]);oval(0,-20,4,4,gold[3]);glint(-1,-22,2);
      for(const d of [-1,1])for(let j=0;j<3;j++){
        const a=j===0?0:d*(j===1?13:9),b=j===0?-21:-4;
        for(let i=0;i<15;i++){
          const q=(i/15+t*10/(2*PI)+j*.18)%1;
          const x=a+d*q*(j===0?13:8),y=b-38*q+q*q*(j===0?55:65);
          box(x,y,3,3,pool[3]);box(x,y,1,2,pool[5]);
        }
      }
      glint(12,21);glint(-10,-4);
    }
  }

  // 小动物共用 32 像素网格，单独绘制耳朵、尾巴、围巾和眼睛。
  function pet(id,phase,blink){
    if(id==='otter'){
      const fur='#ad6247',cream='#ffdda3',dark='#522f44';
      oval(24,22,7,3,dark);oval(16,21,10,9,dark);oval(16,21,9,8,fur);
      for(const x of [7,25]){oval(x,7,4,4,dark);oval(x,7,3,3,fur)}
      oval(16,12,12,10,dark);oval(16,12,11,9,fur);oval(16,14,10,6,cream);
      for(const x of [10,21]){box(x,10,2,blink?1:3,dark);box(x-1,15,4,1,blossom[3]);oval(x,22,3,2,cream)}
      box(14,13,4,2,dark);box(15,15,2,2,dark);oval(16,23,4,4,pool[3]);glint(15,22,2);
      for(const x of [10,21])oval(x,28+sin(phase+x),3,2,dark);return;
    }
    const fox=id==='fox',bunny=id==='bunny';
    const [edge,shade,fur,lit,paw]=fox?['#312e60','#3967b3','#66b7ed','#a5ecff','#faffff']:
      bunny?['#59304b','#d09296','#ffefd5','#fffceb','#fffddd']:['#50263c','#bc5436','#ff9f39','#ffcb66','#fff4d5'];
    const h=R(sin(phase)*.86),w=R(cos(phase)*2);
    if(bunny){
      oval(24,24,5,4,edge);oval(24,23,4,3,lit);
    }else{
      for(let i=0;i<3;i++){
        const r=(fox?5:3)-i,a=[edge,shade,fur][i];
        line(20-r,24-r,26-r,22-r,a,r*2);
        oval(26,22,r,r,a);line(26-r,22-r,27-r,16+w-r,a,r*2);
        oval(27,16+w,r,r,a);
      }
      if(fox){oval(27,15+w,4,3,paw);box(24,12+w,3,3,paw)}
      else{box(26,15+w,3,3,shade);box(25,19+w,4,2,shade)}
    }
    oval(15,23,10,7,edge);oval(15,23,9,6,shade);oval(14,21,8,6,fur);
    oval(15,23,5,5,paw);
    for(let s of [-1,1]){
      const x=15+s*5;
      oval(x,28,4,2,edge);oval(x,28,3,1,paw);
      box(x-2,25,5,3,fur);box(x+2,25,1,3,shade);
    }
    box(8,20,14,3,edge);box(9,20,12,2,fox?'#a33ad0':'#ed3d55');
    box(12,22,5,4,edge);box(13,22,3,3,gold[3]);box(13,22,2,1,gold[5]);
    c.save();c.translate(0,h);
    if(!bunny){
      for(let s of [-1,1]){
        for(let i=0;i<10;i++){
          const a=14+s*(9-R(i*.38)),w=R(i*.49);
          box(a-w,2+i,w*2+2,1,edge);
          if(i>1)box(a-w+1,2+i,w*2,1,fur);
          if(i>3)box(a-w+2,2+i,w*2-2,1,'#ec7881');
        }
      }
    }
    oval(14,14,11,8,edge);oval(14,14,10,7,shade);oval(14,13,10,7,fur);oval(13,10,8,4,lit);
    if(bunny){
      for(const s of [-1,1]){
        const a=14+s*10;
        oval(a,13,4,8,edge);oval(a,13,3,7,lit);oval(a+s,14,2,5,'#ffb5bc');
        box(a-1,6,2,4,lit);
      }
      flower(21,8,2);box(19,10,2,4,fur);
    }else if(fox){
      for(let s of [-1,1]){
        const x=14+s*7;
        oval(x,16,4,3,paw);box(x+s*4,14,2,3,edge);box(x+s*4,15,2,1,paw);
      }
      gem(14,9,3,paw);
    }else{
      for(let i=0;i<3;i++)box(9+i*4,7,2,i===1?4:3,shade);
      for(const a of [4,21]){box(a,14,4,1,shade);box(a,16,4,1,shade)}
    }
    oval(14,18,6,3,paw);
    for(let s of [-1,1]){
      const x=14+s*5;
      if(blink){box(x-1,14,3,1,edge);box(x,13,2,1,edge)}
      else{box(x-1,12,3,4,edge);box(x-1,12,1,1,'#fff');box(x,15,1,1,'#ae6570')}
      box(x-1,16,3,2,'#ff98a0');
    }
    box(13,16,3,1,edge);box(14,17,1,2,edge);box(12,19,2,1,edge);box(15,19,2,1,edge);
    c.restore();
  }
  function drawPet(ctx,id,x,y,t=0,size=32,sleep=false){
    if(!petIds.includes(id))return;
    const phase=F(t*(sleep?2:8))%12,blink=sleep||t%3.3>3.13;
    const img=layer(id+phase+blink,32,32,()=>pet(id,phase*PI/6,blink));
    ctx.save();ctx.imageSmoothingEnabled=false;
    ctx.drawImage(img,R(x-size/2),R(y-size/2),size,size);
    ctx.restore();
  }
  function furnishing(id,t){
    const still=id==='tent',frame=still?0:F(t*12)%48;
    return layer('decor-'+id+'-'+frame,84,80,()=>{c.translate(42,40);decor(id,frame*PI/24)});
  }
  function icon(id){
    if(!urls.has(id)){
      const item=layer('item-'+id,80,80,()=>{
        c.imageSmoothingEnabled=false;
        if(petIds.includes(id))drawPet(c,id,40,40,0,80);
        else if(cropIds.includes(id)){c.translate(40,76);c.scale(3,3);produce(id,0,0,2)}
        else c.drawImage(furnishing(id,0),-2,0);
      });
      urls.set(id,item.toDataURL());
    }
    return urls.get(id);
  }
  function pat(id,t){
    if(petIds.includes(id))pats.set(id,t);
  }
  function petCrown(x,y,t){
    c.save();c.translate(R(x),R(y));
    line(-7,-3,-5,4,ink,2);line(6,-3,4,4,ink,2);
    rim(-6,1,13,5,ink,gold[3]);
    for(const k of [-1,0,1]){
      const h=k?-1:-3;
      gem(k*5,h,4,ink);gem(k*5,h,3,gold[4]);box(k*5-1,h-2,2,2,gold[6]);
    }
    box(-5,0,11,3,gold[4]);box(-5,3,11,1,gold[2]);gem(0,1,2,'#d73e55');
    if(sin(t*4)>.6)glint(6,-3,2);
    c.restore();
  }
  function doze(x,y,t){
    for(let i=0;i<2;i++){
      const f=(t*.6+i*.5)%1,xx=R(x+18+f*6),yy=R(y-17-f*15);
      const w=3+R(f*2);
      for(const d of [1,0]){
        const col=d?'#5a3875':'#fffbef';
        box(xx,yy+d,w+1,1,col);line(xx+w,yy+d,xx,yy+w+d,col);box(xx,yy+w+d,w+1,1,col);
      }
    }
  }
  function companion(id,i,home,t,position){
    const [cx,cy]=position,age=t-(pats.get(id)??-10);
    const touched=age>=0&&age<1.4;
    const phase=(t+5*i)%15,walk=phase<4;
    const asleep=!touched&&phase>(home.sky==='night'?8:12);
    const offset=walk?sin(phase*PI/2)*8:0;
    const hop=touched&&age<.52?16*sin(age*PI/.52):walk?3*Math.abs(sin(phase*PI*2)):0;
    const x=cx+R(offset),y=cy-R(hop),size=asleep?44:46;
    oval(x,cy+20,20-R(hop*.36),4,'#25163555');
    c.save();c.translate(x,cy+20);
    c.scale(walk&&cos(phase*PI/2)>0?-1:1,asleep?.8+sin(t*2)*.03:1);
    drawPet(c,id,0,-20-R(hop),t+i*.75,size,asleep);
    c.restore();
    if(home.levels?.[id]>=5)petCrown(x,y-(asleep?16:24),t);
    if(asleep)doze(x,y,t);
    if(touched){
      for(let j=0;j<3;j++){
        const f=(age-j*.13)/1.08;
        if(f<0||f>1)continue;
        const scale=.66+.26*sin(f*PI);
        c.save();c.globalAlpha=Math.min(1,(1-f)*4);
        c.translate(R(x+(j-1)*(12+f*12)),R(y-29-32*f));
        c.scale(scale,scale);heart(0,0);c.restore();
      }
    }
  }
  function lights(home,t){
    const night=home.sky==='night';
    for(let i=0;i<3;i++){
      const [x,y]=spots.decor[i],item=home.decor?.[i];
      if(item==='lamp'){
        for(const d of [-1,1]){
          const dx=d*17+R(sin(t*PI+d)*2);
          halo(x+dx,y-4,44+R(sin(t*3)*3),'#fff37bbe');glint(x+dx,y-5,2);
        }
        oval(x,y+29,39,8,'#ffdb6e40');
      }else if(item==='tent')halo(x+24,y+14,29,'#ffeb83a1');
      else if(item==='fountain')halo(x,y,43,'#97ffff5e','#3d72ff00');
    }
    if(night){
      for(let i=0;i<12;i++){
        const x=70+(i*157)%492,y=8+(i*37)%58;
        if(sin(t*2+i*7)>.25)glint(x,y,1+R(sin(t*2+i*7)),i%2?'#95ecff':'#fff8e3');
      }
    }
    const mote=layer('firefly',19,19,()=>halo(9,9,9,'#f9ff689a','#c6ff5500'));
    for(let i=0;i<(night?32:17);i++){
      const x=R(25+(i*71)%585+13*sin(t*.9+i*2)),y=R(119+(i*101)%220+8*cos(t*1.3+i));
      const light=.5+.5*sin(t*2.7+i*3);
      if(light<.16)continue;
      c.globalAlpha=light;c.drawImage(mote,x-9,y-9);
      box(x,y,2,2,'#fff995');box(x,y,1,1,'#ffffff');c.globalAlpha=1;
    }
  }
  function ambient(t,time){
    const night=time==='night',dusk=time==='dusk';
    for(let i=0;i<7;i++){
      const f=(i/7+t*.38)%1;
      oval(205+f*37,27-f*41+sin(f*10)*1.5,3+R(f*6),2+R(f*5),night?'#c5b8ff65':'#fff3d69a');
    }
    for(let i=0;i<24;i++){
      const y=151+((i*31+t*8)%185),x=bank(y)+16+sin(i*3+t)*9;
      if(y>188&&y<228)continue;
      box(x,y,7+sin(t)*3,1,night?'#9ac5ff':dusk?'#ffdf85':'#cbffe8');box(x+9,y,2,1,'#d1fffa');
      if(sin(i+t*3)>.88)glint(x+4,y,2);
    }
    if(night)return;
    for(let i=0;i<4;i++){
      const x=295+((t*6+i*22)%210),y=41+sin(i*4.1)*10+i*2;
      const a=R(sin(i*4+t*4)*2);
      line(x,y,x-4,y-1-a,dusk?'#603563':'#56819c');line(x,y,x+4,y-1-a,dusk?'#603563':'#56819c');
    }
    for(let i=0;i<25;i++){
      const x=(i*151+t*14+15*sin(i+t))%640,y=(t*14+i*117+sin(t*.5+i)*6)%360;
      box(x,y,3,2,'#ff9ca0');box(x+sin(t*5+i),y,2,1,'#ffe2ca');
    }
    for(let i=0;i<4;i++){
      const x=116+i*128+sin(t*.8+i)*32,y=232+cos(t+i)*13+cos(t*4+i)*3;
      const k=2+R(sin(t*18)*1.3),col=i%2?'#fff5a8':'#eef4ff';
      for(const d of [-1,1]){
        oval(x+d*k,y,k,2,'#b68b5d');oval(x+d*k,y-1,k,2,col);
        box(x+d*2-1,y+1,2,2,col);
      }
      box(x,y,1,3,ink);
    }
  }
  function draw(ctx,home,t=0){
    const prev=c;c=ctx;
    c.save();c.imageSmoothingEnabled=false;
    const time=home.sky||'day';
    c.drawImage(layer('scene-'+time,640,360,()=>backdrop(time)),0,0);
    for(let i=0;i<3;i++){
      const [x,y]=spots.decor[i],id=home.decor?.[i];
      if(id)oval(x,y+28,35,7,'#416b4c54');
      c.drawImage(furnishing(id,t),x-42,y-40);
      const [a,b]=spots.plots[i],p=home.plots?.[i],stage=p?.stage??0;
      c.drawImage(layer('plot-'+p?.crop+'-'+stage,96,80,()=>plot(p?.crop,stage)),a-48,b-40);
      if(stage===2){
        for(let j=0;j<3;j++){
          const s=sin(t*4+j*3+i*2);
          if(s>.05)glint(a-32+j*31,b-23+sin(t+j+i)*10,1+R(s*2));
        }
      }
    }
    if(time!=='day'){
      box(0,0,640,360,time==='night'?'#37227319':'#ed644912');
      lights(home,t);
    }
    if(home.news){
      const rise=R(2*sin(6*t));
      box(103,212+rise,2,8,wood[0]);box(105,212+rise,9,6,'#e33646');
      box(105,212+rise,8,2,'#ffae68');glint(114,212+rise,2);
    }
    for(let id=0;id<2;id++){
      const x=id?208:170,y=245;
      oval(x,y,15,3,'#71453a66');
      window.LoveSprites?.draw(c,{id,x,y,dir:id?-1:1,t,pose:'idle',level:home.outfits?.[id]??9});
    }
    const friends=home.friends??(home.pet?[home.pet]:[]);
    const positions=spots.friends(friends.length);
    if(!friends.length)plus(...spots.pet);
    friends.forEach((id,i)=>companion(id,i,home,t,positions[i]));
    ambient(t,time);c.restore();c=prev;
  }
  window.StarHome={spots,draw,drawPet,icon,pat};
})();

