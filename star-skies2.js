'use strict';
(() => {
  const {round:R,sin,cos,sqrt,abs,PI}=Math;
  const layers=new Map();
  function art(c,seed=977){
    const rand=n=>Math.floor(n*((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296));
    const box=(x,y,w,h,k)=>{c.fillStyle=k;c.fillRect(R(x),R(y),R(w),R(h))};
    function oval(x,y,w,h,k){
      h=Math.max(1,R(h));
      for(let j=-h;j<=h;j++){const a=R(w*sqrt(1-(j/(h+.15))**2));box(x-a,y+j,2*a+1,1,k)}
    }
    function line(x,y,u,v,k,r=1){
      const n=Math.max(1,Math.ceil(Math.max(abs(u-x),abs(v-y))));
      for(let j=0;j<=n;j++)box(x+(u-x)*j/n-r/2,y+(v-y)*j/n-r/2,r,r,k);
    }
    function light(x,y,r,col){
      const g=c.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');box(x-r,y-r,r*2,r*2,g);
    }
    function wash(x,y,w,h,palette,vertical=true){
      const g=c.createLinearGradient(x,y,vertical?x:x+w,vertical?y+h:y);
      palette.forEach((col,i)=>g.addColorStop(i/(palette.length-1),col));box(x,y,w,h,g);
    }
    const star=(x,y,s,k='#fff9bb')=>{box(x-s,y,s*2+1,1,k);box(x,y-s,1,s*2+1,k);box(x,y,1,1,'#fff')};
    function cloud(x,y,w,shadow='#a2d4f1',lit='#fffdef'){
      for(let j=-4;j<=4;j++){
        const h=(.15+rand(9)*.01)*w*(1-abs(j)*.14),a=x+j*w*.19;
        oval(a,y-h*.6,w*.29,h,shadow);oval(a-2,y-h*.95,w*.28,h*.85,lit);
      }
      for(let i=0;i<12;i++)box(x-w+rand(w*1.75),y+rand(7),w*.3,1,lit);
    }
    function tree(x,y,s,pink=true){
      line(x,y,x-3,y-s*1.36,'#633c57',s*.27);
      for(const d of [-1,1])line(x,y-s*.5,x+d*s*.84,y-s*1.4,'#8d5158',s*.14);
      const colors=pink?['#994464','#dd5978','#fc8396','#ffb5b5','#ffe6ce']:['#17536a','#228379','#63af65','#b6d955','#e9ef82'];
      for(let i=0;i<30;i++){
        const a=x+(rand(201)-100)*s/100,h=y-(1.16+rand(91)/100)*s+abs(a-x)*.32,r=s*(.3+rand(16)/100);
        oval(a,h,r,r*.8,colors[0]);oval(a,h-2,r,r*.75,colors[2]);oval(a-1,h-4,r*.9,r*.65,colors[3]);
        for(let j=0;j<8;j++)box(a-r+rand(2*r),h-r*.6+rand(r),2,2,colors[rand(3)+2]);
      }
    }
    function tower(x,y,s,type){
      c.save();c.translate(R(x),R(y));c.scale(s,s);
      const white='#fff3d7',edge='#744659',gold='#ffb239';
      if(type==='temple'){
        for(let j=0;j<5;j++){box(-65+4*j,-j*4,130-8*j,4,'#ab7386');box(-65+4*j,-j*4,130-8*j,2,white)}
        box(-41,-66,82,49,'#a25f80');box(-30,-60,60,42,'#f89755');
        for(let i=-3;i<=3;i++)if(i){
          const a=i*14;box(a-4,-62,9,46,'#d69e9c');box(a-4,-62,6,46,white);
          for(const q of [-63,-22]){box(a-6,q,13,5,gold);box(a-5,q,11,2,white)}
        }
        for(let i=0;i<29;i++){const w=54-i*1.81;box(-w,-66-i,2*w,1,i<3?'#e58240':i<6?white:i%4===0?'#e08d48':gold)}
        for(let j=-1;j<=1;j++){const a=j*49,b=j?-75:-101;star(a,b,6);box(a-1,b,3,11,gold)}
        oval(0,-74,8,8,edge);star(0,-74,6);
      }else{
        const mill=type==='mill';
        for(let j=0;j<69;j++){
          const w=14-j*.104;
          const red=!mill&&Math.floor(j/13)%2;
          box(-w,-j,2*w+1,1,edge);box(-w+2,-j,2*w-3,1,red?'#bc4659':'#c8989a');
          box(-w+2,-j,w*1.13,1,red?'#ff7159':white);
        }
        box(-5,-16,10,17,edge);box(-3,-15,5,15,'#cb7641');
        for(const j of [27,46]){box(-3,-j,6,8,edge);box(-2,-j+1,3,5,'#8de8ee')}
        box(-13,-70,26,4,edge);box(-8,-83,16,13,edge);box(-6,-81,12,10,'#ffdc62');box(-4,-81,4,10,white);
        for(let j=0;j<13;j++)box(-12+j,-83-j,25-2*j,1,j<3?edge:'#ea5349');
        box(0,-104,1,11,edge);box(1,-104,12,5,'#ff4f62');
        if(!mill)light(0,-76,24,'#ffdd70');
      }
      c.restore();
    }
    function rotor(x,y,r,t){
      c.save();c.translate(R(x),R(y));
      for(let j=0;j<4;j++){
        c.save();c.rotate(t*.55+j*PI*.5);
        c.fillStyle='#fff1bc';c.fillRect(9,0,r-9,7);
        c.fillStyle='#d38761';for(let k=12;k<r;k+=6)c.fillRect(k,0,2,7);
        c.fillStyle='#693652';c.fillRect(0,-1,r,3);
        c.restore();
      }
      c.restore();
      oval(x,y,6,6,'#8b4253');oval(x,y,4,4,'#ffc567');star(x,y,2);
    }
    function coral(x,y,s){
      for(let i=0;i<6;i++){
        let a=x,b=y;
        for(let j=0;j<4;j++){
          const u=a+(i-2.5)*s*(.1+rand(10)/100),v=b-s*(.14+rand(25)/100);
          line(a,b,u,v,'#ad416c',5);line(a,b-1,u,v-1,'#ff7e76',3);
          if(j%2)line(u,v,u+6,v-7,'#ffaba0',3);a=u;b=v;
        }
        oval(a,b,2,2,'#fff398');
      }
    }
    return {box,oval,rand,line,light,wash,star,cloud,tree,tower,rotor,coral};
  }
  function cached(c,key,paint){
    if(!layers.has(key)){
      const el=document.createElement('canvas');el.width=640;el.height=360;
      const ctx=el.getContext('2d');ctx.imageSmoothingEnabled=false;paint(ctx);layers.set(key,el);
    }
    c.drawImage(layers.get(key),0,0);
  }
  const old=StarSkies.draw;
  function sky(c,index,t,act=0){
    const zone=index>>1,rift=index%2===1&&act===2;
    const sunX=[455,168,327][act],night=rift&&[0,3,4].includes(zone);
    if(zone<3&&!rift){
      c.save();
      if(act===1){c.translate(640,0);c.scale(-1,1)}
      old(c,index,t);c.restore();
      if(act===0&&!index)return;
    }
    cached(c,'sky'+index+':'+act,ctx=>{
      const {box,oval,rand,line,light,wash,star,cloud,tree,tower,coral}=art(ctx,index*31+act+101);
      const schemes=[
        ['#230f38','#811d4d','#eb4951','#ffa454'],['#0d1d54','#15537c','#59e1bf','#eeeaff'],
        ['#211c61','#a05499','#ff9669','#ffedac'],['#344ea0','#32b8de','#8ceadb','#fff5bf'],
        ['#4987ca','#7bd1e6','#ffdec2','#ffefe3'],['#7a6bc4','#ef98a2','#ffbc72','#fff4b9']
      ];
      if(zone>=3||rift){
        const colors=night&&zone!==0?['#121842','#29316f','#6d4788','#da79a2']:schemes[zone];
        wash(0,0,640,310,colors);
        if(act===1)box(0,0,640,310,'#ffdc8130');
        const radius=rift?zone===5?101:62:34,sy=rift&&zone===5?164:123;
        light(sunX,sy,radius*2.7,night?'#fd7291':'#fff590');
        if(zone===5||zone===2)for(let i=0;i<32;i++){
          const a=i*PI/16;
          for(let j=-4;j<=4;j++)line(sunX,sy,sunX+560*cos(a+j*.006),sy+560*sin(a+j*.006),'#fff0a415',3);
        }
        oval(sunX,sy,radius,radius,zone===0?'#fa4c52':night?'#ffdaeb':'#ffefab');
        oval(sunX-2,sy-3,radius-4,radius-4,zone===0?'#ff8263':'#fffde2');
        for(let j=0;j<90;j++)star(rand(640),rand(170),rand(2),'#fff6d9');
        for(let i=0;i<11;i++)cloud(rand(640),88+rand(114),18+rand(57),night?'#80548966':'#ffe4cb66',night?'#b7759266':'#fff7deaa');
        for(let j=0;j<3;j++)for(let x=0;x<640;x++){
          const y=184+j*29+sin(x*.026+act+j)*16+cos(x*.05)*6+sin(x*.013)*23+rand(4);
          box(x,y,1,311-y,night?['#794474','#512e61','#2a234b'][j]:zone===4?['#6ab5ac','#419993','#246875'][j]:['#9a8aba99','#826ea199','#545291aa'][j]);
        }
      }else box(0,0,640,300,['#7fe5fc0f','#eaa0722e','#430f553b'][act]);
      if(zone===0){
        if(act===2){
          for(const x of [52,556])for(let j=0;j<3;j++){
            const y=213-j*42,w=66-j*10;
            box(x-w/2,y,w,47,'#43203e');
            for(let k=0;k<4;k++)box(x-w*.4+k*w*.21,y+9,7,16,'#ff9d4f');
            for(let k=0;k<23;k++)box(x-w+k*2,y-k,w*2-k*4,2,k%6?'#541735':'#b8483c');
          }
        }else for(const x of [73,501]){box(x,127,13,175,'#752439');box(x-24,126,61,7,'#e45330');box(x-24,121,61,6,'#471b38')}
      }
      if(!rift&&zone===1&&act===1){
        for(const x of [115,520]){
          box(x-8,90,16,212,'#554473');box(x-5,90,6,212,'#a77488');
          for(let j=0;j<4;j++)box(x-15,90+j*46,29,7,'#bff9ff');
        }
        for(let x=115;x<=520;x++){
          const y=91+45*sin((x-115)*PI/405);
          box(x,y,2,4,'#50375a');box(x,y,2,2,'#fcdb86');
          if(x%34===0){box(x,y+3,1,10,'#ffe2c1');oval(x,y+15,4,5,'#81d8e3');star(x,y+14,2)}
        }
      }
      if(index===2&&act===2){
        for(let j=0;j<3;j++){
          const y=233-j*52,w=62-j*10;
          box(320-w,y,2*w,57,'#4a3d70');box(320-w+6,y,2*w-12,53,'#8c5473');
          for(let k=0;k<5;k++){box(330-w+k*(w-13)*.5,y+8,9,27,'#ff9f58');box(332-w+k*(w-13)*.5,y+9,4,19,'#fff4b1')}
          for(let k=0;k<25;k++)box(310-w+k*2,y-k,2*w+20-k*4,1,k<5?'#deffff':'#3b4472');
        }
        oval(320,153,26,26,'#582e5c');oval(320,153,22,22,'#ffdb88');line(320,153,320,136,'#8d4854',3);line(320,153,335,157,'#8d4854',3);
      }
      if(zone===1||zone===2){
        if(rift){
          for(let j=0;j<2;j++)for(let x=0;x<640;x++){
            const h=69+j*50+23*sin(.017*x+j*5)+7*cos(.04*x);
            wash(x,h-50,1,79,['#adb5ff00',zone===1?'#60ffd895':'#ffc56566','#94edff00']);
          }
        }else if(act===2)tower(315,239,.94,'temple');
      }
      if(zone===3){
        wash(0,202,640,105,rift?['#a994de','#3b5db1','#142c69']:['#78f9e9','#208ac4','#184882']);
        for(let i=0;i<470;i++)box(rand(640),202+rand(100),rand(17)+2,1,'#c8ffff75');
        const x=[513,107,529][act];oval(x,211,67,13,'#305580');tower(x,205,1.23,'lamp');
        for(const x of [40,583,624,10])coral(x,308,22+rand(26));
      }
      if(index===6&&act===2){
        for(const x of [109,528]){
          box(x-6,74,13,236,'#753d50');box(x-4,74,6,236,'#da8850');
          for(let j=0;j<92;j++){
            const w=35+sin(j*.03)*13;
            box(x-w,98+j,w*2,1,j%19===0?'#c28f7a':j%35<13?'#f5aaa0':'#fff4d1');
          }
          box(x-59,96,118,5,'#70304d');box(x-53,96,106,2,'#ffa474');
        }
        for(let x=109;x<528;x++)box(x,80+64*sin((x-109)*PI/419),2,2,'#98515b');
      }
      if(zone===4){
        for(let i=0;i<10;i++){
          const x=rand(620),y=208+rand(59);box(x,y,37,36,'#ffd18b');
          for(let j=0;j<20;j++)box(x+j-7,y-j,51-j*2,1,j%4?'#b8465f':'#f97565');
          box(x+3,y+4,8,12,'#562443');box(x+17,y+4,8,12,'#ffc45c');
        }
        for(let i=0;i<25;i++)tree(rand(640),263+rand(44),13+rand(12),i%3!==0);
        tower([493,125,439][act],260,1.36,'mill');
        for(const x of [27,612])tree(x,287,53);
        if(rift)box(0,0,640,300,'#24155369');
      }
      if(zone===5||zone===2&&rift){
        for(let j=0;j<20;j++)cloud(rand(640),233+rand(58),37+rand(80),'#e09398','#ffe9c6');
        tower([493,164,318][act],223,rift?1.11:.94,'temple');
        for(const x of [27,584])for(let i=0;i<5;i++){
          box(x+i,124-i*3,33-i*2,184+i*3,['#ad687e','#ebaa90','#fff8d5','#ffd67f','#fff4dc'][i]);
          box(x-9,107+i*5,52,5,i%2?'#e78f50':'#ffeba4');
        }
        for(let j=0;j<12;j++)cloud(rand(640),291+rand(20),72,'#ca839a','#fff1d4');
      }
      if(index===10&&act===1)for(let i=0;i<60;i++){
        const a=i*PI/30;
        line(320+cos(a)*99,165+sin(a)*99,320+cos(a)*(i%5?105:115),165+sin(a)*(i%5?105:115),'#fff2a8',i%5?2:5);
      }
      if(index===8&&act===1)for(let i=0;i<2;i++)for(let x=0;x<640;x++){
        const y=173+i*46+54*sin(PI*x/640);
        box(x,y,1,4,'#603c51');box(x,y,1,1,'#ebbf7f');
        if(x%31===0)box(x,y,2,49,'#a55352');
      }
      wash(0,142,640,162,['#20134200','#25193d45']);
    });
    const {rotor,box,star,line}=art(c);
    if(zone===4)rotor([493,125,439][act],159,65,t);
    if(zone===3&&rift)for(let j=0;j<14;j++)for(let i=0;i<84;i+=2){
      const a=i*.07+t+j*.4,r=11+j*16;box(320+cos(a)*r,245+sin(a)*r*.19,4,1,'#bafaff80');
    }
    for(let i=0;i<52;i++){
      const x=(i*89+t*(9+i%7))%646,y=(i*57+t*(zone===4||zone===0?19:7))%304;
      if(zone===4||zone===0){box(x,y,3,2,zone===4?'#ffbbcd':'#fa663f');if(rift&&zone===4)star(x+2,y+3,2)}
      else if(sin(t*3+i)>.36)star(x,y,1+i%2);
      if(zone===3)line(x,208+i%86,x+6+sin(i+t)*4,208+i%86,'#e3ffffa6');
    }
  }
  StarSkies.draw=sky;
  window.DawnArt={art,cached,sky};
})();
