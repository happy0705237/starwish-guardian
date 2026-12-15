/*
 * 媛媛与 dandan · 游戏角色
 * Coordinates follow the pixel grid of a 46 px doll. Each animation cel is
 * assembled only on first use, then drawn in a single nearest-neighbour blit.
 */
(() => {
  'use strict';
  const edge = '#2c1c33';
  const skin = ['#da7470', '#ffae8c', '#ffdbb4', '#fff0d4'];
  const silk = ['#916781','#cfa5a9','#ffeed8','#fffcef'];
  const denim = ['#394a73','#5879a2','#86b4d9','#bbe1f4'];
  const blue = ['#4f6297','#789ada','#a3ccfa','#d7ecff'];
  const ink = ['#231f35','#33304a','#494861','#6e718e'];
  const khaki = ['#594153','#a16d62','#d99e73','#ffd194'];
  const green = ['#36404b','#5e6252','#92905e','#ccc48b'];
  const violet = ['#422448','#643c76','#88569e','#bc80c1'];
  const mint = ['#39605e','#629983','#8dcaa6','#cdedbf'];
  const rose = ['#a73c68','#da6183','#ff90a0','#ffcab6'];
  const navy = ['#30224c','#3d396c','#53568d','#888bc4'];
  const sky = ['#2d4070','#405bbe','#587cea','#abc7ff'];
  const grey = ['#494056','#766c7a','#a59ca3','#dfd5c9'];
  const apricot = ['#973b38','#cd6135','#fb9a48','#ffde8a'];
  const girl = [
    {top:silk,sleeve:blue,legs:denim,print:'club'},
    {top:silk,legs:denim,tee:true,print:'ribbon'},
    {top:ink,legs:ink,zip:true},
    {top:silk,dress:true,print:'flower',bare:true},
    {top:navy,dress:true,bare:true},
    {top:blue,dress:true,sleeve:silk,tee:true,print:'lace'},
    {top:apricot,sleeve:silk,dress:true,kitten:true,print:'paw'},
    {top:silk,legs:ink,coat:true,scarf:silk},
    {top:silk,legs:denim,tee:true,print:'v'},
    {top:mint,dress:true,bare:true,print:'lace'},
    {top:violet,dress:true,sleeve:rose,tee:true,print:'star'},
    {top:rose,dress:true,sleeve:silk,tee:true,print:'lace'},
  ];
  const boy = [
    {top:violet,legs:green,boots:true,cargo:true},
    {top:silk,legs:khaki,tee:true,shorts:true,print:'heart'},
    {top:ink,legs:ink,zip:true},
    {top:sky,legs:ink,tee:true,shorts:true,print:'77'},
    {top:grey,legs:green,tee:true,boots:true,cargo:true,specs:true},
    {top:blue,legs:ink,tee:true,shorts:true},
    {top:apricot,sleeve:navy,legs:ink,kitten:true,print:'paw'},
    {top:green,legs:ink,coat:true,specs:true,scarf:grey},
    {top:silk,legs:ink,tee:true,shorts:true,print:'v'},
    {top:silk,legs:khaki,tee:true,specs:true,print:'collar'},
    {top:navy,legs:ink,print:'star'},
    {top:silk,legs:khaki,tee:true,print:'heart'},
  ];
  // 12–17 两人共用主题色，头饰、披风和裙摆随角色动作绘制。
  const gala=[
    ['#235478','#1185bc','#4bd5e4','#d3ffff'],['#935332','#d9933e','#ffdc88','#fff7de'],
    ['#221e62','#4035aa','#797bf4','#90eaff'],['#95253c','#e64721','#ff902b','#fff38b'],
    ['#360f55','#7f2175','#d950ac','#ffb4ed'],['#bc7725','#ffc43e','#fff59b','#fffde8']
  ];
  gala.forEach((top,i)=>{
    const trim=[silk,rose,blue,apricot,navy,sky][i],base={top,sleeve:trim,scarf:trim,emblem:i,print:i?'star':'v'};
    girl.push({...base,dress:true});boy.push({...base,legs:i===1?silk:ink,coat:true,boots:true});
  });
  const facePaint = {
    '#':edge, a:'#e77b77',b:'#ffb18d',c:'#ffd2ac',d:'#ffe2be',e:'#ffeacc',
    p:'#ff8a87',q:'#ffc0a1',t:'#fff4df',s:'#913959',v:'#ec6177',
    u:'#352039',n:'#29192c',r:'#572f40',w:'#ffffff',o:'#a15242',
    y:'#f39c5d',l:'#ad5f63',m:'#643451'
  };
  const hairPaint = {
    '#':edge,'0':'#25192c','1':'#342133','2':'#412b3a','3':'#513445',
    '4':'#694352','5':'#89565b','6':'#a96861','7':'#f29a75',
  };
  const shortPaint = {
    '#':edge,'0':'#24192e','1':'#2b2031','2':'#362838','3':'#473143',
    '4':'#5e414d','5':'#80545a','6':'#a3655e','7':'#e79271',
  };
  // Each row starts at x = -14. The parting, side locks and fringe are
  // kept separate from the eyes so a blink never erases a lock of hair.
  const longCrown = [
    '..........#########',
    '.......###655544433###',
    '.....##654433333332222##',
    '....#7543333322222111223#',
    '...#644332222222211223333#',
    '..#64332222223322121223333#',
    '..#43322334554211111122323#',
    '.#53322455433210aaaa0122223#',
    '.#432245322210a......a01222#',
    '.#3323432210a..........a122#',
    '#4322322210a............a12#',
    '#432223210a..............01#',
    '#33223210a...............01#',
    '#2322210a.................0#',
    '#2322210..................0#',
    '#1222100..................0#',
    '#1222100..................0#',
    '#1122100..................0#',
    '#1122100..................0#',
    '#1123210..................0#',
    '#1123210.................0#',
    '#1122310...............010#',
    '#11223210.............010#',
    '#11122310#...........#10#',
    '#111122210#.........#00#',
    '.#111102210#.......#0#',
    '..#1110##10#.......##',
    '...###...##',
  ];
  const crop = [
    '...........###..###',
    '............#3##2#',
    '.........####4222####',
    '......###654433333332##',
    '....##75443332222233233##',
    '...#754332222222212233223#',
    '..#54322233333221221222222#',
    '.#6432234544322122212233323#',
    '.#4332355322221221211222333#',
    '#432243222322122212110222223#',
    '###232222332122211210a0122122#',
    '.#232221231a12210a10a.a0112###',
    '#232221121a.1210a.0a...a0122#',
    '##2221110a..110a........a012#',
    '.#212110a...0a...........a01#',
    '.#12110a..................0#',
    '.#11110...................0#',
    '..#110....................0#',
    '...##.....................0#',
  ];
  const bow = [
    '..###.....##.',
    '.#fpp##.##fp#',
    '.#pwppp#ppwp#',
    '.#pprryyrrpp#',
    '..#prryorrr#.',
    '..####r####..',
    '...#pp#pr#...',
    '...#p###r#...',
    '...##...##...'
  ];
  const bowPaint = {'#':'#56233c',p:'#ff6589',f:'#ffb4b1',w:'#fff7db',r:'#cf3567',y:'#ffe489',o:'#ffa454'};
  const eyes = [
    ['#nnn.','nwwnn','nwnnn','nnnno','ronoy','.rrr.'],
    ['.nnn.','nwwnn','nwnnn','nnnno','ronoy','.rrr.']
  ];
  const faceRows = [
    // From y = 6 to 23, inclusive.
    [-4,8],[-5,9],[-6,10],[-6,11],[-7,11],[-7,11],[-7,12],[-7,12],
    [-7,12],[-7,12],[-7,12],[-7,12],[-7,12],[-6,12],[-5,11],[-4,10],[-2,8],[0,6]
  ];
  // Leg coordinates at ankle and knee, and arm endpoints, for each half step.
  const step = [
    [[-9,39,-3,38],[7,42,6,37],[-11,31],[8,28],0],
    [[-9,38,-3,38],[5,42,5,38],[-10,32],[7,29],1],
    [[-6,37,-2,37],[1,42,3,38],[-7,33],[5,31],1],
    [[-1,38,3,36],[-3,42,0,38],[-2,32],[2,32],0],
    [[4,39,5,36],[-6,41,-2,38],[4,30],[-7,31],-1],
    [[7,40,6,36],[-9,40,-4,37],[7,28],[-10,30],-1],
  ];
  const atlas = new Map();
  function makeCel(id, outfit, pose, frame, blink) {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 56;
    const g = canvas.getContext('2d');
    g.translate(32,6);
    const rect = (x,y,w,h,c) => {
      g.fillStyle = c;
      g.fillRect(x,y,w,h);
    };
    const dot = (x,y,c) => rect(x,y,1,1,c);
    function stamp(x,y,rows,pal) {
      rows.forEach((row,j) => {
        for(let i=0;i<row.length;i++) if (pal[row[i]]) dot(x+i,y+j,pal[row[i]]);
      });
    }
    function path(x0,y0,x1,y1) {
      const n = Math.max(1,Math.abs(x1-x0),Math.abs(y1-y0));
      const pts = [];
      for (let i=0; i<=n; i++) {
        pts.push([x0+Math.round((x1-x0)*i/n),y0+Math.round((y1-y0)*i/n)]);
      }
      return pts;
    }
    // Rounded knit sleeves and trouser legs follow a discrete two-bone chain.
    function tube(coords,r,pal) {
      for (const [x,y] of coords) {
        rect(x-r,y-r-1,r*2+1,r*2+3,edge);
        rect(x-r-1,y-r,r*2+3,r*2+1,edge);
      }
      for (const [x,y] of coords) rect(x-r,y-r,r*2+1,r*2+1,pal[1]);
      for (const [x,y] of coords) rect(x-r+1,y-r,r*2,r*2,pal[2]);
      for (const [x,y] of coords) dot(x+r,y-r,pal[3]);
    }
    const run = pose === 'run', hug = pose === 'hug';
    const jump = pose === 'jump', fall = pose === 'fall';
    const isAir = fall || jump;
    const gait = step[frame%step.length];
    const back = frame>=step.length ? 1 : 0;
    const bop = run ? gait[4] : (pose==='idle' ? frame : 0);
    const tilt = hug ? 2 : run ? 2 : jump ? 1 : 0;
    const hair = id ? shortPaint : hairPaint;
    const kit = outfit;
    const top = kit.top;
    const first = run ? gait[back] : jump ? [-8,38,-2,37] : fall ? [-5,40,-2,37] : [-4,42,-3,38];
    const second = run ? gait[1-back] : jump ? [6,39,6,36] : fall ? [4,42,3,38] : [3,42,3,38];
    const nearHand = run ? gait[3-back] : hug ? [12,29] : jump ? [-11,28] : fall ? [-13,26+frame] : [-7,34+bop];
    const farHand = run ? gait[2+back] : hug ? [13,27] : jump ? [12,23] : fall ? [12,26+frame] : [8,34+bop];

    function hairTail() {
      for (let y=12; y<=35; y++) {
        const d = y-12;
        const slope = run ? 6+(frame%3) : jump ? 8 : fall ? 4+frame : hug ? 2 : frame;
        const wind = Math.round(d*d*slope/525);
        const x0 = -13 + tilt - wind + (d>19 ? (d-19) : 0) - (d>14 && d<20?1:0);
        const x1 = 12 + tilt - wind - (d>18 ? d-18 : 0) - (d>12?1:0);
        const ly = y + bop - (fall ? Math.round(d/7) : 0);
        rect(x0,ly,x1-x0+1,1,edge);
        if(d<23) {
          rect(x0+1,ly,x1-x0-1,1,hair[0]);
          rect(x0+1,ly,3,1,hair[2]);
          rect(x0+4,ly,2,1,hair[1]);
          rect(x1-2,ly,2,1,hair[1]);
          if (d>10 && d<20) dot(x0+1,ly,hair[3]);
          if (d>10 && d<16) dot(x0+3,ly,hair[3]);
          if (d>16 && d<21) dot(x0-1,ly,hair[0]);
        }
      }
    }
    function leg(near,arr) {
      const [x,y,kx,ky]=arr;
      const pants=kit.legs||skin;
      const hip=near?-3:3;
      if(kit.shorts||kit.dress) {
        tube(path(kx,ky,x,y),1,skin);
        rect(x-1,y-1,3,2,silk[3]);
        if(kit.shorts) tube(path(hip,34,kx,ky-1),2,pants);
      } else {
        tube([...path(hip,34,kx,ky),...path(kx,ky,x,y-1)],2,pants);
        if(kit.cargo) {
          rect(kx-2,ky-2,3,1,green[0]);
          rect(kx-1,ky-1,3,1,green[3]);
          dot(kx+1,ky,green[0]);
          rect(x-1,y-2,2,1,green[0]);
        }
        rect(x-2,y-1,5,1,pants[0]);
      }
      const s=kit.boots ? ink : silk;
      stamp(x-3,y-1,[
        '.#####..',
        '#swhhw#.',
        '#mswhww#',
        '#ssssss#',
        '.######.'
      ],{'#':edge,s:s[1],m:s[0],w:s[2],h:s[3]});
    }
    function arm(near,hand) {
      const side=near?-1:1;
      const x0=5*side+Math.round(tilt/2), y0=26+bop;
      const [x1,y1]=hand;
      const mx = Math.round((x0+x1)/2) - (run||hug ? 1 : near?1:0);
      const my = Math.round((y0+y1)/2) + (run||hug?2:0);
      const cloth = kit.sleeve||top;
      const arm1 = path(x0,y0,mx,my);
      const arm2 = path(mx,my,x1,y1-1);
      if(kit.tee||kit.bare) {
        tube(arm1.concat(arm2),1,skin);
        if(kit.tee) tube(arm1.slice(0,Math.max(1,arm1.length-2)),2,cloth);
      } else {
        tube(arm1.concat(arm2.slice(0,-1)),2,cloth);
        if(!isAir && !hug && !run) {
          rect(x1-2,y1-3,5,1,cloth[1]);
          rect(x1-2,y1-2,5,1,cloth[0]);
          rect(x1-1,y1-2,3,1,cloth[2]);
        }
        if(kit.coat) rect(mx-2,my,5,1,cloth[1]);
      }
      stamp(x1-2,y1-1,['.###.','#cdd#','#bcd#','.###.'],facePaint);
    }
    function torso() {
      g.save();
      g.translate(0,bop);
      const xb = kit.coat?7:6;
      for (let y=22; y<=35; y++) {
        const shift = y<30 ? Math.round(tilt/2) : 0;
        const w = xb - (y===22?2:y===23||y===35?1:0);
        rect(shift-w,y,w*2+1,1,edge);
        if (y<35) {
          rect(shift-w+1,y,w*2-1,1,y===34?top[0]:top[1]);
          if (y<34) rect(shift-w+3,y,w*2-3,1,top[2]);
          if (y===33) rect(shift-w+2,y,4,1,top[1]);
          if (y===34) rect(shift-w+4,y,w*2-6,1,top[1]);
          if (y<32) rect(shift+w-2,y,1,1,top[3]);
        }
      }
      if(kit.dress) {
        for(let i=0; i<8; i++) {
          const width=5+Math.floor(i*.56), offset=run? -Math.round(i*.4):0;
          rect(offset-width,31+i,width*2+1,1,edge);
          if(i<7) {
            rect(offset-width+1,31+i,width*2-1,1,top[2]);
            rect(offset-width+1,31+i,3,1,top[1]);
            rect(offset-2,31+i,1,1,top[1]);
            rect(offset+3,31+i,2,1,top[3]);
            if(i===6) rect(offset-width+1,31+i,width*2-1,1,top[3]);
          }
        }
        rect(-4,31,10,1,top[0]);
        rect(-3,30,8,1,top[3]);
      }
      rect(0,23,5,2,skin[1]);
      rect(1,25,4,1,(kit.sleeve||top)[1]);
      if(kit.zip||kit.coat) {
        rect(2,25,1,10,top[0]);
        rect(3,25,1,9,top[3]);
        rect(2,26,1,2,silk[3]);
        if(kit.coat) {
          for(let y=29;y<34;y+=3) rect(-4,y,10,1,top[1]);
        } else {
          rect(-3,28,3,1,silk[2]);
          dot(-2,27,silk[2]);
          rect(-3,31,3,1,top[0]);
        }
      }
      if(kit.scarf) {
        const a=kit.scarf;
        rect(-5,23,13,5,edge);
        rect(-4,24,11,3,a[1]);
        rect(-4,24,11,2,a[2]);
        rect(0,24,5,1,a[3]);
        rect(-3,26,4,7,edge);
        rect(-2,26,2,6,a[2]);
        rect(-2,30,2,1,a[1]);
      }
      const marks = {
        'club':['.bb.b.b','b...bbb','.bb.b.b'],
        'ribbon':['.k...k.','kkkkkkk','.k...k.'],
        'heart':['.r.r.','rrrrr','.rrr.','..r..'],
        '77':['www.www','..w...w','.w...w.','.w...w.'],
        'v':['r...r','r...r','.b.b.','..b..'],
        'collar':['ww.ww','.wbw.','..b..','..b..'],
        'star':['..y..','yyyyy','.yyy.','y...y'],
        'paw':['.w.w.','w...w','..w..','.www.'],
        'flower':['.b..b','bybbyb','.b..b'],
        'lace':['ww..ww','.wwww.','..r...']
      };
      if(marks[kit.print]) stamp(kit.print==='77'||kit.print==='club'?-1:0,27,marks[kit.print],
        {r:rose[1],w:silk[3],y:'#ffd988',b:kit.print==='club'?blue[1]:sky[1],k:ink[1]});
      if (kit.print==='flower') {
        for (const [x,y] of [[-5,35],[0,34],[4,35]]) {
          stamp(x-1,y-1,['.b.','byb','.b.'],{b:sky[2],y:'#ffd988'});
        }
      }
      g.restore();
    }
    function head() {
      g.save();
      g.translate(tilt,bop+(hug?1:0));
      if(id) {
        rect(-10,9,23,11,hair[0]);
        rect(-8,18,17,4,hair[0]);
        rect(-7,21,13,2,hair[0]);
      } else {
        rect(-12,8,23,14,hair[0]);
      }
      faceRows.forEach(([x0,x1],j) => {
        const y = j+6;
        rect(x0,y,x1-x0+1,1,edge);
        if (j<17) {
          rect(x0+1,y,x1-x0-1,1,skin[1]);
          if(j<16) rect(x0+2,y,x1-x0-2,1,facePaint.d);
          if(j<15) rect(x0+3,y,x1-x0-4,1,facePaint.e);
        }
      });
      if(!id) {
        stamp(-14,0,longCrown,{...hairPaint,a:skin[1]});
      } else {
        stamp(-14,-2,crop,{...shortPaint,a:skin[1]});
      }
      stamp(-10,14,['.###.','#ddd#','#badc','#cbbc','.##b.'],facePaint);
      for(const [k,x] of [[0,-3],[1,6]]) {
        if(!kit.specs) rect(x+1,11,3,1,id?hair[2]:facePaint.l);
        if (hug || blink) {
          stamp(x,15,hug?['.nnn.','n...n']:['.....','nnnnn'],facePaint);
        } else {
          stamp(x,13,eyes[k],facePaint);
          if(!id) dot(x+(k?4:-1),13,facePaint.n);
        }
      }
      stamp(-5,18,['qppq','qppq'],facePaint);
      stamp(8,18,['qppq','qppq'],facePaint);
      if(kit.specs) {
        stamp(-7,12,[
          '...#######..######',
          '####w....#..#w...#',
          '...#.....####....#',
          '...#.....#..#....#',
          '...#.....#..#....#',
          '...#.....#..#....#',
          '....#####....####.'
        ],facePaint);
      }
      if(hug) stamp(2,18,['s..s','.ss.'],facePaint);
      else if (isAir || !id) stamp(3,19,['sss','.v.'],facePaint);
      else stamp(2,19,['l..l','.ss.'],facePaint);
      if(kit.emblem!=null){
        const badge=[['.wwwww.','wwwwwww','bbbbbbb'],['...y...','..yyy..','.ywyyy.','yyyyyyy','...w...'],
          ['....ww.','...ww..','..ww..w','.wwwww.','..y....'],['y..y..y','yy.y.yy','.yyyyy.','..ywy..'],
          ['..www..','.ww....','.ww..y.','..www..'],['...y...','y.ywy.y','yyyyyyy','.ywywy.','.yyyyy.']][kit.emblem];
        stamp(kit.emblem===5?-3:-10,-4,badge,{w:silk[3],y:'#ffc842',b:sky[1]});
      }else if(kit.kitten) {
        // Cat ear clips follow the same tilt as the fringe, including during hugs.
        const ear=['.##......','#hw#.....','#hwh#....','#hrrh#...','#hrrrh#..','#hrrrrh#.','#hoooohh#','.#######.'];
        const colors={'#':edge,h:apricot[2],w:apricot[3],o:apricot[1],r:rose[3]};
        stamp(-12,-5,ear,colors);
        stamp(4,-5,ear.map(row=>row.split('').reverse().join('')),colors);
      } else if(!id) stamp(-16,7,bow,bowPaint);
      g.restore();
    }
    if(kit.emblem!=null){
      for(let j=0;j<12+kit.emblem;j++){
        const x=-5-Math.floor(j*(.52+kit.emblem*.055));
        rect(x,24+j,7,1,top[1]);rect(x,24+j,2,1,kit.sleeve[2]);
        if(j%4===2)rect(x+3,24+j,1,1,top[3]);
      }
    }
    if(!id) hairTail();
    arm(false,farHand);
    leg(false,second);
    leg(true,first);
    torso();
    arm(true,nearHand);
    head();
    return canvas;
  }

  function draw(ctx,{id=0,x=0,y=0,dir=1,pose='idle',t=0,level=0}={}) {
    const wardrobe = id ? boy : girl;
    const outfit = wardrobe[level] || wardrobe[0];
    const blink = pose==='idle' && (t+id*1.28)%3.71>3.58;
    const frame = pose==='run' ? Math.floor(t*23)%12 :
      pose==='idle' ? Number(Math.sin(t*3.6+id)>0.22) :
      pose==='fall' ? Math.floor(t*6)%2 : 0;
    const key = [id,level,pose,frame,+blink].join(':');
    let image = atlas.get(key);
    if(!image) {
      image = makeCel(id,outfit,pose,frame,blink);
      atlas.set(key,image);
    }
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(Math.round(x), Math.round(y));
    if(dir<0) ctx.scale(-1,1);
    ctx.drawImage(image,-32,-52);
    ctx.restore();
  }
  function prewarm(id, level, pose, frame) {
    const wardrobe = id ? boy : girl;
    const outfit = wardrobe[level] || wardrobe[0];
    const key = [id,level,pose,frame,0].join(':');
    if(!atlas.has(key)) atlas.set(key, makeCel(id,outfit,pose,frame,false));
  }
  window.LoveSprites = {draw, prewarm};
})();
