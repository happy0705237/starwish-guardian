'use strict';
(() => {
  const {art,cached}=DawnArt;
  const {cos,sin,abs,PI}=Math;
  const nodes=[[72,211],[168,138],[259,213],[352,136],[450,208],[556,131]];
  function terrain(c){
    const {box,wash,rand,oval,star,line,light,tree,tower,coral,cloud}=art(c);
    wash(0,0,640,360,['#3761bf','#36bddc','#76dfdf','#1e6da1','#153972']);
    wash(278,0,362,360,['#ffc4b300','#ff987673','#ffc573'],false);
    light(516,83,140,'#fff4ab');oval(516,83,41,41,'#fffad5');
    for(let j=0;j<16;j++)cloud(rand(640),57+rand(64),23+rand(41),'#b8ddf7','#fff5db');
    for(let j=0;j<20;j++)cloud(441+rand(224),132+rand(169),42+rand(54),'#a584bf','#ffd2ad');
    for(let j=0;j<1250;j++)box(rand(434),111+rand(224),rand(9)+1,1,['#fff2c076','#44f5fe65','#8efffa7f'][j%3]);
    function island(x,y,w,h,grass=false){
      oval(x,y+12,w+8,h+8,'#387498');oval(x,y+6,w+7,h+7,'#8bf5df');
      for(let i=0;i<3;i++){
        oval(x,y-i*4,w-i*2,h-i*2,['#a47061','#f6af62','#ffefac'][i]);
      }
      if(grass)for(let i=0;i<3;i++)oval(x,y-12-i*3,w-4-i*3,h-4-i*2,['#267975','#63b855','#bbe260'][i]);
      for(let i=0;i<45;i++){
        const a=i*PI/22,b=x+(w-3)*cos(a),d=y-9+(h-4)*sin(a);
        box(b,d,rand(5)+2,2,grass?'#eaf886':'#fff7cd');
      }
    }
    island(57,202,66,58);island(155,137,60,34,true);island(172,283,59,29);
    for(const [x,y] of [[18,203],[79,177],[9,247],[34,158],[211,292]])coral(x,y,16+rand(16));
    tower(112,146,.88,'light');
    for(let i=0;i<24;i++){
      const x=66+i*3,y=186-i*1.5;box(x,y,4,15,'#864459');box(x,y,3,12,'#ebae67');box(x,y,3,2,'#ffe7a1');
    }
    island(309,198,112,96,true);island(359,115,74,42,true);
    for(let i=0;i<6;i++){
      const x=235+rand(144),y=137+rand(90);
      box(x,y,21,20,'#ffda99');box(x+7,y+8,6,12,'#813955');
      for(let j=0;j<13;j++)box(x+j-4,y-j,30-j*2,1,j%3?'#dc4356':'#f67f6a');
    }
    for(let i=0;i<48;i++){
      const a=i*2.4,r=47+rand(49);
      tree(310+r*cos(a),178+r*.84*sin(a),7+rand(9),i%3!==0);
    }
    for(let i=0;i<3;i++)tree(310+i*32,264,17,true);
    tower(288,151,.92,'mill');
    for(let i=0;i<102;i++)star(243+rand(145),159+rand(92),rand(2),i%3?'#fef484':'#fff');
    for(let j=0;j<3;j++)for(let i=0;i<10;i++){
      const x=408+6*j+rand(223),y=194+j*41+rand(42);
      cloud(x,y,18+rand(39),['#b296da','#966eb7','#644a99'][j],['#fff8de','#ffdbb6','#dfa1bc'][j]);
    }
    for(let j=0;j<19;j++){
      const x=411+j*6,y=232-j*5;
      box(x,y,29,9,'#945d8d');box(x,y,28,6,'#ed9268');box(x,y,27,4,'#ffedaf');box(x,y,24,2,'#fffeec');
    }
    tower(552,142,.88,'temple');
    for(const x of [433,605]){
      const y=x===433?174:186;
      box(x,y,12,51,'#ce7380');box(x,y,7,51,'#fff1c1');box(x-4,y,20,6,'#f9bc54');star(x+6,y-4,6);
      cloud(x,y+52,28,'#cca4dc','#fff5dc');
    }
    wash(0,247,640,113,['#21133a00','#20174dcb']);
  }
  function draw(c,t,done){
    cached(c,'chart',terrain);
    const {box,star,rotor,light,line}=art(c);
    rotor(288,83,36,t);
    for(let j=0;j<96;j++){
      const x=(j*79+t*14)%640,y=87+j*47%202;
      if(x<200)box(x,y+sin(t+j),6,1,'#ebfffddd');
      else if(x<400)box(x,(y+t*12)%274,2,2,'#ffdde6');
      else if(sin(j+t*3)>.45)star(x,y,j%3);
    }
    for(let j=0;j<3;j++){
      const x=[57,305,526][j],y=[169,118,124][j];
      if(done<8+2*j){
        for(let i=0;i<6;i++)light(x+sin(i*4+t*.18)*75,y+i*14,97,'#e2effa77');
      }else if(j===0)light(112,76,52,'#fff991');
      else if(j===1){
        for(let a=0;a<PI;a+=.012)for(let i=0;i<5;i++)box(346+cos(a)*(105+i*3),174-sin(a)*(103+3*i),4,3,['#c2a2fc','#94eafa','#90ff9d','#fff572','#ff8c89'][i]);
      }else for(let k=-3;k<=3;k++)line(552,74,552+29*k,17,'#fff9aa93',3);
    }
    const x=182,y=230+sin(t*2)*2;
    for(let j=0;j<8;j++)box(x-20+j,y+j,41-j*2,1,j%3?'#814858':'#ffb853');
    box(x,y-34,2,35,'#643550');
    for(let j=1;j<27;j++)box(x-j*.6,y-33+j,j*.57,1,j%8?'#fff1be':'#fc645d');
    box(x+2,y-34,11,5,'#fa5663');
  }
  function lights(c,t,done,page){
    if(page)return;
    const {box,light,star,line}=art(c);
    if(done>=2)for(let i=0;i<12;i++){
      const x=14+15*i,y=177+Math.sin(i*.5)*13;
      box(x,y,3,6,'#ff8930');light(x,y+1,10+sin(t*3+i)*2,'#ffe177');star(x,y+2,1);
    }
    if(done>=4){
      for(let x=214;x<427;x++){
        const h=63+sin(x*.043+t*.6)*12;
        box(x,h,1,14+cos(t+x*.1)*9,'#86ffbc55');
      }
      for(let i=0;i<9;i++)light(243+i*18,170+sin(i*2)*20,9,'#ffe889');
    }
    if(done>=6)for(let i=0;i<112;i++){
      const x=450+i,y=227-i*.72+14*sin(i*.028);
      box(x,y,2,4,'#ffbf36');box(x,y,2,1,'#fffada');if(!(i%9))star(x,y-6+sin(t+i)*3,2);
    }
  }
  const notes=['第一封漂流信里画着两只鞋印。一大一小，在沙滩上走了好远。','今天的风向正好。把你的名字写在帆上，我就知道往哪里走。','假如有一天我们都忘了时间，就听潮汐替我们数日子。'];
  function market(save){
    const {btn,row}=StarMenus,d=save.d;
    if(d.encounter==='bottle')return {title:'海面漂流瓶',ico:'letter',body:'<p>'+notes[Math.floor(d.visits/4)%3]+'</p>'+row(btn('trade:read','收藏短笺 · +18 金','primary'))};
    return {title:'星空商船',ico:'coin',body:'<p>随下次通关离港，本次限购一件。现有 '+d.gold+' 金，胡萝卜 '+d.bag.carrot+' 根。</p>'+
      row(btn('trade:seed','速生种子 · 4 金','',d.quickSeed||d.gold<4),btn('trade:coupon','强化券 · 16 金','',d.voucher||d.gold<16),btn('trade:lunch','星愿便当 · 2 根胡萝卜','',!!d.meal||d.bag.carrot<2))+
      '<p class="light">速生种子使下一次种植时间减半。强化券让下一次强化半价。</p>'};
  }
  function ending(c,t,g){
    c.save();c.scale(.5625,.5625);c.translate(0,-80);DawnArt.sky(c,11,t,2);c.restore();
    const {box,oval,star,light}=art(c);
    box(0,79,360,17,'#9d535c');box(0,79,360,3,'#ffea91');
    const x=180+sin(t*4)*6;
    box(179,0,2,29,'#703447');oval(x,40,18,21,'#d87535');oval(x-3,38,14,18,'#ffca46');
    box(x-22,51,44,7,'#ffdc65');box(x-22,56,44,3,'#974556');star(x,37,6);
    for(let i=0;i<2;i++)LoveSprites.draw(c,{id:i,x:180+(i?1:-1)*Math.max(34,95-t*25),y:80,dir:i?-1:1,t,level:g.outfits[i]??11});
    if(t>2.35)for(let i=0;i<3;i++){const r=((t-2.35)*57+i*37)%111;for(let j=0;j<88;j++)star(x+cos(j)*r,52+sin(j)*r*.38,1)}
    light(x,43,40,'#ffe37a55');
  }
  window.StarMap2={draw,nodes,lights,market,ending,notes};
})();
