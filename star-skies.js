'use strict';
// 六张独立远景。只在第一次进入时画细节，逐帧复用并补上水光、飞鸟与星芒。
(() => {
  const layers=[], R=Math.round, {sin,cos,abs,pow,sqrt,PI}=Math;
  const random=s=>()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
  let c,rand;
  const n=k=>Math.floor(rand()*k);
  const pick=a=>a[n(a.length)];
  const p=(x,y,w,h,k)=>{c.fillStyle=k;c.fillRect(R(x),R(y),R(w),R(h))};
  function line(x,y,X,Y,k,w=1){
    const count=Math.ceil(Math.max(1,abs(x-X),abs(y-Y)));
    for(let i=0;i<=count;i++)p(x+(X-x)*i/count,y+(Y-y)*i/count,w,w,k);
  }
  function oval(x,y,w,h,k){
    for(let i=-h;i<=h;i++){
      const f=R(w*sqrt(1-(i/(h+.13))**2));p(x-f,y+i,f*2+1,1,k);
    }
  }
  function glow(x,y,w,k){
    const shade=c.createRadialGradient(x,y,0,x,y,w);
    shade.addColorStop(0,k);shade.addColorStop(.34,k+'81');shade.addColorStop(1,k+'00');
    p(x-w,y-w,2*w,2*w,shade);
  }
  function gradient(y,Y,...colors){
    const g=c.createLinearGradient(0,y,0,Y);
    colors.forEach((k,j)=>g.addColorStop(j/(colors.length-1),k));
    return g;
  }
  function sky(...colors){p(0,0,640,360,gradient(0,246,...colors))}
  function star(x,y,w,k){
    p(x-w,y,2*w+1,1,k);p(x,y-w,1,2*w+1,k);p(x,y,1,1,'#fffada');
  }
  function stars(count,limit){
    const glowColors=['#ffcfed','#9ebcff','#a8ffff'];
    for(let j=0;j<count;j++){
      const x=n(640),y=n(limit);
      if(j%53===0){glow(x,y,3+n(5),pick(glowColors));star(x,y,1+n(2),'#c9eaff')}
      else p(x,y,1,1,pick(['#fff9ed','#a1c9e973','#b2aeffaa','#cbefff9a']));
    }
  }
  // 小片的斜切云团组成云带，亮边沿着底部的太阳光。
  function cloud(x,y,w,h,tones){
    const profile=[],N=9+R(w*.22);
    for(let i=0;i<N;i++){
      const dx=(rand()-.5)*w;
      const q=1-(dx*2/w)**2,r=R((.11+rand()*.46)*h*q);
      profile.push([x+dx,y-r*(.23+rand()),R(r*1.6+2),r]);
    }
    for(let i=0;i<tones.length;i++){
      for(const [u,v,a,b] of profile){
        const d=2-i;
        oval(u-d*1.5,v+d*Math.max(1,b*.21),Math.max(1,a-i),Math.max(1,b),tones[i]);
      }
    }
    for(let i=0;i<profile.length;i+=2){
      const [u,v,a,b]=profile[i];
      if(b>4){
        const k=tones[tones.length-2]+'81';
        oval(u-a*.25,v+b*.39,R(a*.43),R(b*.28),k);
        oval(u+a*.29,v+b*.28,R(a*.34),R(b*.19),k);
        p(u-a*.52,v+b*.72,a*.36,1,tones[1]);
      }
    }
    for(let j=0;j<30;j++){
      const dx=(rand()-.5)*w*1.38;
      p(x+dx,y+rand()*h*.24,1+n(9),1,pick(tones));
    }
  }
  function cloudbank(palette,heights,scale=1){
    for(const y of heights){
      for(let x=-55;x<665;){
        const width=(55+n(120))*scale,h=R((.08+rand()*.19)*width);
        cloud(x,y+n(16),width,h,palette);x+=width*(.77+rand()*.72);
      }
    }
  }
  function ridge(y,h,tones,frequency=.027,peaks=false){
    const phase=rand()*6,shift=rand()*6,k=gradient(y-h,y+h+20,...tones),results=[];
    let jitter=0;
    for(let x=0;x<640;x++){
      const u=x*frequency;
      jitter=jitter*.88+rand()*1.86-.93;
      const high=R(y+h*(sin(phase+u)*.59+.23*sin(2.7*u+shift)+.11*sin(u*6+phase)+.06*cos(u*11))+jitter);
      results.push(high);p(x,high,1,320-high,k);
      if(peaks){
        const d=R((y-high+14)*.58+rand()*3+sin(x*.17)*3);
        if(d>0){
          const side=high<results[x-3];
          p(x,high,1,d,side?'#b4d9ff':'#7394d8');
          p(x,high,1,Math.max(1,d*.46),side?'#e6ffff':'#b4d5ff');
        }
      }else p(x,high,1,1,tones[0]);
    }
    return results;
  }
  function pine(x,y,h,colors,ice){
    p(x-1,y-h,2,h,colors[0]);
    for(let j=0;j<5;j++){
      const w=R(h*(.06+.035*j)),py=y-h+h*(.18*j);
      for(let i=-w;i<=w;i++){
        const z=R(py+abs(i)*1.1+rand()*2);
        p(x+i,z,1,R((w-abs(i))*.85)+n(3)+1,colors[0]);
        p(x+i,z-1,1,n(3)+1,colors[1]);
        if(ice&&rand()>.29)p(x+i,z-2,1,2,colors[2]);
      }
    }
  }
  function canopy(x,y,w,colors){
    oval(x,y,w,R(w*.7),colors[0]);
    for(let i=0;i<w*3;i++){
      const a=rand()*6.28,f=rand(),u=x+w*f*cos(a),v=y+w*f*sin(a)*.75,k=n(2);
      p(u-3,v-1,6,3,colors[k]);p(u-2,v-2,4,3,colors[k+1]);
      if(rand()<.77)p(u-1,v-3,3,2,colors[k+2]);
    }
  }
  // 水面逐行映射岸上的景物，叠加反光碎片。使用独立快照，避免反馈。
  function water(y,colors,lightX,lamp){
    const b=document.createElement('canvas');b.width=640;b.height=y;
    b.getContext('2d').drawImage(c.canvas,0,0);
    p(0,y,640,360-y,gradient(y,304,...colors));c.globalAlpha=.38;
    for(let i=0;i<306-y;i++){
      const shift=R(sin(i*1.34)*2+rand()*7-3);
      c.drawImage(b,0,R(y-i*.79-1),640,1,shift,y+i,640,1);
    }
    c.globalAlpha=1;
    for(let j=0;j<920;j++){
      const x=n(640),v=y+n(304-y);
      p(x,v,1+n(14),1,pick(['#181c5826','#fbfaff30','#fff8df26']));
    }
    if(lightX){
      for(let j=0;j<200;j++){
        const v=y+n(303-y),x=lightX+(rand()-.5)*(24+rand()*100);
        p(x,v,n(13)+1,1,pick(lamp));
      }
    }
  }
  // 朱瓦檐、木格窗与层塔，第一、第二战共享建筑风格。
  function pavilion(x,y,w,stories,lit=true){
    for(let i=0;i<stories;i++){
      const h=R(w*.21),l=R(w*.36);
      p(x-l,y-h,l*2,h,'#783650');p(x-l+1,y-h+2,l*2-2,h-3,'#ce604e');
      p(x-l+1,y-h+3,l*2-2,h*.43,'#7b3447');
      for(let j=x-l+2;j<x+l-3;j+=5){
        p(j,y-h+2,3,h-4,lit?pick(['#ffc95d','#ffe690','#ff9f50']):'#743452');
        p(j-1,y-h*.46,5,1,'#843742');
      }
      p(x-l-2,y-2,l*2+4,2,'#74364d');p(x-l-3,y-3,l*2+6,1,'#ffbb58');
      for(let j=0;j<w;j++){
        const r=Math.abs(j-w*.5)/(w*.5),d=R(y-h+1-((1-r)**2*w*.19+Math.max(0,r-.79)*w*.35));
        const top=R(y-h-w*.18*(1-r));
        p(x-w/2+j,top,1,y-h+1-top,'#693757');
        p(x-w/2+j,d,1,3,'#4c3152');p(x-w/2+j,d+2,1,1,'#ff945d');
        p(x-w/2+j,d-2,1,2,j%3?'#753652':'#b95650');
        if(j%4===0)p(x-w/2+j,d+3,1,1,'#ffc362');
      }
      y-=h+R(.13*w);w=R(w*.904);
    }
    if(stories>1){
      p(x-1,y-16,2,19,'#63365a');
      for(let j=0;j<3;j++)oval(x,y-j*4,3-j,1,'#ffbb5c');
    }
  }
  function sunset(){
    sky('#5f448b','#c85b91','#ff8172','#ffb355','#ffe080','#ed94a0');
    glow(290,138,182,'#ffb222');glow(292,138,90,'#ffe259');
    oval(292,135,44,44,'#ffe75c');oval(292,134,43,43,gradient(97,169,'#fffde4','#fffbc2','#ffd062'));
    for(let i=0;i<3;i++)p(251,151+i*7,89,1,'#ffcc5070');
    cloudbank(['#ffb16b','#ff9070','#e7627e','#ad4479'],[23,63]);
    cloudbank(['#ffde7b','#ffa457','#ff8757'],[126,158],.65);
    for(let x=0;x<640;x+=n(23)+5)p(x,117+n(55),5+n(30),1,'#ffdc818e');
    ridge(184,25,['#dc6865','#ffa45b']);
    ridge(198,21,['#984d73','#dc6c68']);
    ridge(213,12,['#653d68','#974765']);
    for(let x=0;x<640;x+=6+n(6)){
      const h=4+n(14);
      p(x,226-h,10,h,'#773c56');p(x+1,228-h,4,2,'#ffbc65');
      p(x-1,226-h,13,2,'#49345d');
    }
    const autumn=['#663452','#a33a40','#e05a2e','#ff983e'];
    for(const side of [0,1]){
      for(let j=0;j<18;j++){
        const x=side?640-j*10:j*11;
        canopy(x,192+j*1.7+n(12),10+n(12),autumn);
      }
      for(let j=0;j<7;j++){
        const x=side?635-j*27:12+j*27;
        pavilion(x,234,33+n(20),1+n(2));
      }
      pavilion(side?503:141,215,side?53:70,side?3:5);
      for(let j=0;j<12;j++)canopy(side?640-j*13:j*13,222+n(15),8+n(6),autumn);
    }
    for(let j=0;j<229;j++){
      const x=200+j,v=R(237-Math.sin(j/228*PI)*26);
      p(x,v,1,7,'#63384a');p(x,v,1,2,'#f68b43');
      if(j%9===0)p(x,v-7,2,8,'#8d3940');p(x,v-5,1,1,'#ffe381');
    }
    for(const x of [192,436]){
      p(x-18,228,36,10,'#5e2a52');canopy(x,226,11,autumn);
      p(x+6,210,1,19,'#80344e');glow(x+6,210,10,'#ff9e3d');p(x+4,208,5,6,'#ffe680');
    }
    water(237,['#f58058','#bd5478','#662e62'],292,['#ffca54','#ffe979','#fff6a8']);
    c.globalAlpha=.38;glow(291,173,75,'#ffc55f');c.globalAlpha=1;
  }
  function shrine(){
    sky('#ac3049','#ef5030','#ff992e','#ffda51','#ffe68a','#ff9b4a');
    glow(319,160,246,'#ffc437');oval(319,141,65,65,'#fff7ac');
    cloudbank(['#ff9829','#ef4937','#ad344c','#883854'],[38,67]);
    cloudbank(['#ffd85e','#ffb341','#ed7541'],[139,164],.66);
    // 云海上孤峰。
    for(let j=-180;j<=180;j++){
      const h=R(99*pow(1-Math.max(0,abs(j)-13)/181,2)+n(3)),x=369+j;
      p(x,224-h,1,h,j>0?'#b04b58':'#dd7260');
      const ice=h-66+n(7)+R(sin(j*.48)*6);
      if(ice>0)p(x,224-h,1,ice,j>0?'#ffa35e':'#ffd686');
    }
    ridge(215,18,['#a84156','#df6f5d']);
    cloudbank(['#ec8a48','#ffae42','#ffe58f'],[218,243],1.3);
    for(const x of [182,582]){
      const h=x===182?179:216;
      for(let j=-70;j<71;j++){
        const y=h+R(44*(j/69)**2+rand()*6);
        p(x+j,y,1,90,['#97424a','#94384b','#853749','#702e4d'][Math.floor((j+70)/7)%4]);
        p(x+j,y+5,1,6+n(16),'#702e4d');
      }
      pavilion(x,h,71,2);
      for(let j=-64;j<=64;j+=13)canopy(x+j,h+R(j*j/138),12,['#6f253d','#9c2a32','#d93623','#ff741e']);
    }
    cloudbank(['#ee7546','#ffad3e','#ffd771','#fff5b4'],[248,279,311],1.45);
    const x=313,y=183;
    for(let i=-7;i<=7;i++){
      const h=R(Math.cos(i*.22)*8);
      p(x+i*7,y+6+h,7,1,'#ac5340');if(i%3===0)p(x+i*7,y+7+h,2,6,'#fff6b0');
    }
    for(const s of [-1,1]){
      const u=x+s*49;
      p(u-6,y-14,13,100,'#782035');p(u-4,y-11,8,92,'#c52e27');p(u-4,y-11,2,92,'#ff792a');
      p(u-7,y+68,15,24,'#542538');p(u-9,y+66,19,4,'#ff9228');
      p(u-9,y-14,19,5,'#733038');
    }
    p(x-69,y-4,139,7,'#87232e');p(x-69,y-4,139,2,'#ff6924');p(x-4,y-14,9,12,'#8b3034');
    for(let i=-79;i<=79;i++){
      const a=R(y-21-8*(i/79)**4);p(x+i,a,1,10,'#b72624');
      p(x+i,a,1,4,'#52243b');p(x+i,a,1,1,'#ffae35');p(x+i,a+9,1,1,'#ffe26f');
    }
    p(x-6,y-18,13,14,'#ffa72f');p(x-5,y-17,11,12,'#5d2540');star(x,y-12,3,'#ffbc37');
    for(let j=0;j<10;j++)p(x-74-j*4,267+4*j,149+8*j,4,j%2?'#be5b42':'#8d4148');
  }
  function cottage(x,y,w,h,tower=false){
    p(x-w/2,y-h,w,h,'#2c2f61');p(x-w/2+2,y-h,w*.65,h,'#58517c');
    p(x-w/2+4,y-h,w*.57,h,'#785d82');p(x-w/2,y-h,w,4,'#252452');
    for(let j=0;j<w-3;j+=8){
      for(let i=0;i<h-6;i+=11){
        const u=x-w/2+j+3,v=y-10-i;
        p(u-1,v-1,6,8,'#2a2759');
        p(u,v,4,6,pick(['#e39164','#ffb763','#fdd578','#573c65']));
        p(u+1,v+1,2,4,'#fff7ab');p(u,v+3,4,1,'#ba7955');p(u-1,v+6,6,1,'#ffe5d7');
        if(rand()>.52)glow(u+1,v+2,8,'#ffae39');
      }
    }
    if(tower){
      oval(x,y-h+9,9,9,'#282551');oval(x,y-h+9,7,7,'#ef9948');oval(x,y-h+9,6,6,'#fff0a7');
      line(x,y-h+9,x-3,y-h+5,'#733450');line(x,y-h+9,x+3,y-h+8,'#733450');
    }else{
      p(x+w*.22,y-h-15,6,15,'#433566');p(x+w*.22-1,y-h-16,8,2,'#d1e4ff');
    }
    const slope=tower?2.34:.67;
    for(let j=0;j<w+8;j++){
      const f=j/(w+8),r=1-abs(f*2-1),a=R(w*slope*.5*r),u=x-w/2-4+j;
      p(u,y-h-a,1,a+1,f<.5?'#6374b2':'#474d8b');
      p(u,y-h-a-2,1,3+n(3),f<.5?'#e5fbff':'#a8c8fa');
      p(u,y-h-a-2,1,2,'#e1f6ff');
      p(u,y-h,1,1+n(4),'#9eb5f1');p(u,y-h,1,2,'#f3fdff');
    }
    if(tower){
      const cap=y-h-w*slope*.5;
      p(x,cap-8,1,10,'#d7fcff');star(x,cap-8,3,'#ffffe0');
    }
  }
  const icePines=['#1b275a','#426bb2','#c2e9ff'];
  function village(){
    sky('#11194c','#1d3385','#547cc2','#aa97cf','#fdbaa5');
    stars(520,167);glow(342,89,67,'#ffdfd9');
    oval(342,89,24,24,'#fffbdd');
    for(let j=0;j<18;j++)oval(332+n(23),79+n(19),1+n(4),1+n(2),'#ffdae45f');
    cloudbank(['#ffccce','#e8a5cd','#998fce'],[135,162],.67);
    ridge(175,38,['#5f7cc0','#b69ad4'],.025,true);
    const forest=ridge(201,15,['#365397','#6c8aca']);
    for(let x=0;x<640;x+=3+n(4))pine(x,forest[x]+7,10+n(12),['#375293','#5d77b3','#b6caf1'],true);
    for(let i=0;i<20;i++)cottage(i*34,231,29+n(10),17+n(10));
    cottage(188,210,28,47,true);
    for(let x=0;x<640;x+=4+n(4)){
      const h=8+n(10);
      p(x,224,7,h,'#9cc1ff');p(x,224,7,3,'#dff4ff');
    }
    for(let i=0;i<11;i++){
      const x=i*59+15;
      if(i===3||i===6)pine(x,243,46,icePines,true);
      else cottage(x,243,39+n(14),26+n(10));
    }
    for(const x of [45,98,112,214,272,345,411,500,523,574,630])pine(x,245,28+n(25),icePines,true);
    for(let x=0;x<640;x+=3){
      const y=R(243+sin(x*.13)*1.5+rand()*2);
      p(x,y,4,8,'#738dd1');p(x,y,4,4,'#c7e2ff');p(x,y,4,2,'#eefeff');
    }
    water(250,['#415195','#5f7cc6','#334178'],423,['#adecff71','#ffdbb063']);
    for(let x=24;x<630;x+=48){
      glow(x,231,13,'#ff983a');p(x-1,229,4,6,'#fffaa4');
      for(let j=0;j<16;j++)p(x+n(12)-6,252+n(31),1+n(4),1,'#ffcb5988');
    }
  }
  function aurora(){
    sky('#0c1239','#11266a','#134784','#1c92af','#59dae5');
    stars(906,193);
    for(let pass=0;pass<3;pass++){
      const g=pass===1?'#97ffcb':pass===2?'#59d4ff':'#bd82ff';
      for(let x=0;x<640;x++){
        const a=x*.012+pass*.55;
        const y=R(106+sin(a)*27+sin(a*2.85)*9+pass*15+sin(a*4.5)*5);
        const h=46+rand()*17+sin(a*2)*13;
        const beam=gradient(y-h,y+7,g+'00',g+'25',g+'80',g+'00');
        p(x,y-h,1,h+9,beam);
        if(rand()<.31)p(x,y-n(13),1,11,g+'20');
      }
    }
    for(let x=0;x<640;x+=3)if(rand()<.16)star(x,55+n(86),1,'#b1fff8');
    ridge(183,43,['#37529e','#317fbe'],.031,true);
    const bank=ridge(206,20,['#19417f','#375ab4']);
    for(let x=0;x<640;x+=2+n(5)){
      const h=12+n(22);
      pine(x,bank[x]+10,h,['#142e68','#234c8b','#74b7da'],true);
    }
    for(let x=0;x<640;x+=4){
      const y=R(225+sin(x*.11)*2+rand()*2);
      p(x,y,4,12,'#2750a3');p(x,y,4,3,'#9cedff');
    }
    for(const x of [26,59,79,578,603,620])pine(x,230,50+n(25),icePines,true);
    water(232,['#75d7ff','#33b8dc','#3460ba'],197,['#a6ffec67','#cafaec42']);
    for(let i=0;i<130;i++){
      const x=n(640),y=232+n(60),w=n(22);
      line(x,y,x+w,y+R(w*.12),'#bcfaff70');
    }
    for(let i=0;i<56;i++){
      const x=n(640),y=232+n(30),w=n(22);
      p(x,y,w,1,'#fffaff9d');p(x+w,y+1,4,1,'#d3fcff66');
    }
  }
  function galaxy(){
    for(let k=0;k<2300;k++){
      const x=n(640),dy=(rand()+rand()+rand()-1.5)*61;
      const y=R(236-x*.41+sin(x*.014)*18+dy);
      const col=pick(['#6381ff','#cd9dff','#50bcff','#8255d2','#f5c4ff']);
      if(k%3===0)oval(x,y,3+n(10),2+n(8),col+'10');
      p(x+n(5),y,1,1,col+'82');
      if(k%12===0)p(x,y,1,1,'#f1dcff');
    }
  }
  function sailboat(x,y){
    // 船身上翘的船头和有横骨的星帆。
    for(let i=-52;i<=52;i++){
      const v=R(y-3-11*(i/52)**4);
      p(x+i,v,1,y-v,'#372159');p(x+i,v,1,2,'#ffbb64');
      p(x+i,v+3,1,1,'#da6075');
    }
    for(const [dx,h,w] of [[21,49,23],[-15,73,33]]){
      p(x+dx,y-h,2,h,'#5b396a');
      p(x+dx,y-h,1,h,'#f8bf73');
      for(let j=5;j<h-11;j++){
        const f=j/(h-11),u=x+dx+R(4*sin(f*PI)),width=R(w*pow(f,.59));
        p(u,y-h+j,width,1,j%8===5?'#ad4a68':'#f58678');p(u,y-h+j,width*.7,1,j%8===5?'#e6986f':'#ffcd7a');
        p(u,y-h+j,1,1,'#ffe292');p(u+width,y-h+j,1,1,'#d15460');
      }
      for(let i=0;i<21;i++){
        const f=R(4*sin(i*.22));
        p(x+dx-i,y-h+f,1,6-i*.23,'#ff7781');
      }
      star(x+dx,y-h,2,'#fff8a7');
    }
    for(let i=-39;i<43;i+=9){
      glow(x+i,y-5,7,'#ff9234');p(x+i-1,y-7,3,4,'#fff9a2');
    }
  }
  function ferry(){
    sky('#110f43','#2b1d77','#5644b7','#386eca','#f489b4');
    galaxy();stars(890,205);
    glow(473,96,73,'#b282ff');
    oval(473,96,36,36,gradient(60,132,'#f8c7ff','#a987ef','#5a58d7'));
    for(let j=-70;j<=70;j++){
      const v=R(96-j*.28+sqrt(1-(j/70)**2)*9);
      p(473+j,v,1,4,'#ffcf8976');p(473+j,v,1,1,'#ffddab');
      if(abs(j)>36)p(473+j,v-18*sqrt(1-(j/70)**2),1,2,'#fca1f4a5');
    }
    ridge(203,20,['#54347f','#9461bd']);
    ridge(217,19,['#33245d','#563979']);
    for(let j=0;j<65;j++){
      const x=n(640),h=3+n(12);
      p(x,228-h,8,h,'#352454');p(x+2,230-h,3,2,'#ffd688');
    }
    sailboat(243,228);
    water(229,['#a687ff','#6361c7','#353280'],243,['#fbd486a0','#ffc7b69d']);
    for(let j=0;j<50;j++){
      const x=n(640),y=237+n(36);
      oval(x,y,3,1,'#fff096');p(x,y-3,2,3,'#ff773e');glow(x,y,6,'#ffce5a');
    }
    for(const [x,y] of [[85,157],[245,104],[377,155],[561,136],[359,209],[291,132],[101,77]]){
      glow(x,y,12,'#eb7830');oval(x,y,4,5,'#ff8262');oval(x,y+1,3,4,'#ffc047');p(x-1,y,3,4,'#fff4a2');p(x-2,y+4,5,1,'#96345d');
    }
  }
  function spire(x,y,h,w){
    p(x-w,y-h,w*2,h,'#281840');p(x-w+1,y-h,w-1,h,'#5b3388');
    p(x-w+1,y-h,1,h,'#c1769b');p(x+w-2,y-h,1,h,'#a86194');
    for(let i=0;i<h-9;i+=14){
      for(let j=3;j<w*2-3;j+=5){
        const u=x-w+j,v=y-h+i+4;
        p(u-1,v+1,4,9,'#412050');p(u,v,2,8,pick(['#ffd68a','#ff927a','#cc6cb6']));
      }
    }
    for(let i=0;i<w*3;i++){
      const k=R((w+4)*pow(i/(w*3),1.6));
      p(x-k,y-h-w*3+i,k*2+1,1,'#392055');p(x-k,y-h-w*3+i,k,1,'#7741a5');
      p(x-k,y-h-w*3+i,1,1,'#eb92b6');p(x+k,y-h-w*3+i,1,1,'#feb453');
    }
    for(const v of [y-h,y-8]){
      p(x-w-3,v,2*w+6,4,'#9a4871');p(x-w-3,v,2*w+6,1,'#ffbc63');
    }
    star(x,y-h-w*3-1,2,'#ffcd79');
  }
  function eclipse(){
    sky('#210f39','#32105e','#733284','#be5389','#fc995f');
    stars(927,181);
    glow(317,112,124,'#f7612f');
    for(let i=0;i<630;i++){
      const a=i*.11,r=43+rand()*8;
      line(317+cos(a)*42,112+sin(a)*42,317+cos(a)*r,112+sin(a)*r,pick(['#ffd96f9c','#ff9e5b','#ffc65fb4']));
    }
    oval(317,112,44,44,'#fff094');oval(317,112,42,42,'#ffb644');
    oval(316,111,41,41,gradient(70,151,'#190e35','#2c104d','#5c1947'));
    glow(340,149,22,'#ffbc34');star(340,149,6,'#ffed92');
    cloudbank(['#ffaf5a','#ff7865','#b8437c','#7d2c75'],[182,211],.82);
    for(const x of [143,524]){
      const y=x===143?199:215;
      for(let j=0;j<13;j++){
        const u=x+j*12-74,h=16+n(26);
        spire(u,y,h,5+n(4));
      }
      spire(x,y,66,14);spire(x-33,y,49,9);spire(x+32,y,41,10);
      for(let j=0;j<155;j++){
        const v=R(4+54*sin(j/155*PI)+4*sin(j*.27)+n(8));
        p(x-78+j,y,1,v,'#32194e');p(x-78+j,y,1,3,'#e97865');
        if(j%9===1)p(x-78+j,y+3,2,v*.57,'#64275f');
        p(x-78+j,y+v*.79,1,v*.22,'#813169');
      }
    }
    for(let j=0;j<249;j++){
      const h=R(201+j*.06+sin(j/248*PI)*18);
      p(219+j,h,1,6,'#522250');p(219+j,h,1,2,'#f58b59');
      if(j%10===0)p(219+j,h-6,2,7,'#924267');
      p(219+j,h-6,1,1,'#ffb65c');
    }
    cloudbank(['#772863','#b94177','#ef7872'],[258,296,320],1.15);
  }
  const scenes=[sunset,shrine,village,aurora,ferry,eclipse];
  function draw(ctx,index,t=0){
    c=ctx;c.save();
    if(!layers[index]){
      const surface=document.createElement('canvas');surface.width=640;surface.height=360;
      c=surface.getContext('2d');rand=random(78215+index*12434);
      scenes[index]();layers[index]=surface;c=ctx;
    }
    c.drawImage(layers[index],0,0);
    if(index<2){
      for(let j=0;j<5;j++){
        const x=R((t*13+j*13)%810-86),y=R(92+sin(t*.86+j)*3+abs(j-2)*5),d=R(sin(t*4+j)*2);
        line(x-3,y-d,x,y,'#722c4d');line(x+3,y-d,x,y,'#722c4d');
      }
    }else{
      for(let j=0;j<32;j++){
        const k=sin(j*17+t*(1+j%4*.4));
        if(k>.54){c.globalAlpha=k;star(j*391%640,j*119%139+12,k>.96?2:1,'#f5f3ff')}
      }
    }
    if(index!==1&&index!==5){
      for(let j=0;j<29;j++){
        const k=sin(t*3+j*31);
        if(k>0){c.globalAlpha=k*.65;p(j*391%640+t%3,254+j*37%26,2+j%8,1,index?'#bcffff':'#ffdf8b')}
      }
    }
    c.restore();
  }
  window.StarSkies={draw};
})();
