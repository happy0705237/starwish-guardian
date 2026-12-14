'use strict';
// 家园按钮与 Canvas 共用一套 640 × 360 坐标。
(() => {
  const {icon,btn}=StarMenus;
  const {spots}=StarHome;
  const skies={day:'晴昼',dusk:'落霞',night:'星夜'};
  const palette={
    '#':'#191532',O:'#b75029',o:'#ff922e',y:'#ffcc3b',Y:'#ffed86',w:'#fffacd',
    r:'#b33057',R:'#f46082',p:'#ffaba0',b:'#3f5caa',B:'#62b5eb',a:'#abf7ff',m:'#8462a3'
  };
  const motifs={
    day:[
      '.......y.......','..y....w....y..','...Y.......Y...','.....oyyyo.....','....oywwwyo....',
      '...oywwYYYYo...','...ywwYYYYYy...','yw.ywYYYYYyy.wy','...yYYYYYyyy...','...oyYYyyyyo...',
      '....oyyyyyo....','.....oyyyo.....','...Y.......Y...','..y....w....y..','.......y.......'
    ],
    dusk:[
      '.......p.......','...p...Y...p...','....Y.....Y....','.....oyyyo.....','....oywwwyo....',
      '.y.oywwYYYyo.y.','...ywwYYYYyy...','ooooyyyyYYYoooo','RRRRRRRpppppppp','...R.pYYwwRR...',
      '.mmbbbpppRRbbm.','....mmpYRmm....','......mm.......'
    ],
    night:[
      '.....YYY.......','...YYyw........','..Ywww...y.....','.Ywww...ywy....','.Ywww....y.....',
      'oywwY.......a..','oywwY..........','oywwYY.........','oywwwYY......Y.','.oywwwYY....Yy.',
      '.oywwwwYYYYwy..','..oywwwwwwyo...','...ooyyyyyo....','.....oooo......'
    ],
    wardrobe:[
      '....##...##....','...#pp###pp#...','..#pwwpppwwp#..','.#ppwwwwwwwpp#.','#pRppwwwwwppRp#',
      '#RpRwwrwrwwRpR#','#rR#wwRRRww#Rr#','.##RwwwRwwwR##.','...#pwwwwwp#...','...#pwpwwpp#...',
      '...#ppppppp#...','...#RRRRRRR#...','...#rrrrrrr#...','....#######....'
    ],
    kitchen:[
      '.....a...w.....','....a...w......','.....a...w.....','......###......','.....#oYy#.....',
      '...##wwwww##...','..#wwwaaaaBB#..','.#############.','yy#RRpppppRR#yy','oo#ppRRRRRRr#oo',
      '..#ppRRRRRRr#..','..#pRRRRRRrr#..','...#Rrrrrrr#...','....#######....'
    ]
  };
  const urls=new Map();
  function picture(key){
    if(!urls.has(key)){
      const canvas=document.createElement('canvas');canvas.width=canvas.height=15;
      const g=canvas.getContext('2d');
      motifs[key].forEach((line,y)=>[...line].forEach((ch,x)=>{
        if(ch!=='.'){g.fillStyle=palette[ch];g.fillRect(x,y,1,1)}
      }));
      urls.set(key,canvas.toDataURL());
    }
    return '<img width="15" height="15" alt="" src="'+urls.get(key)+'">';
  }
  const spot=([x,y],cmd,label,kind,tip)=>
    `<button class="spot ${kind}" style="left:${x/6.4}%;top:${y/3.6}%" aria-label="${label}" data-cmd="${cmd}"><b>${tip}</b></button>`;
  function markup(save,data){
    const {sky='day',decor,plots,news,meal,pet,friends=[pet],levels={}}=data;
    const positions=spots.friends(friends.length);
    const inventory=Object.keys(StarSave.crops).map(k=>'<span>'+icon(k)+Math.min(999,save.d.bag[k])+(save.d.bag[k]>999?'+':'')+'</span>').join('');
    return '<div class="world-top garden-tools"><span>'+icon('home')+'星愿小院</span>'+
      `<button data-cmd="sky" title="切换天色" aria-label="切换天色，当前${skies[sky]}">${picture(sky)}${skies[sky]} ⇄</button>`+
      btn('full','退出全屏','leave-full')+btn('wardrobe',picture('wardrobe')+'衣橱')+
      btn('kitchen',picture('kitchen')+'厨房',meal?'packed':'')+btn('store',icon('carrot')+'仓库')+'</div>'+
      spot(spots.mail,'book',news?'星愿手账，有新信':'星愿手账','mail'+(news?' unread':''),'手账')+
      spots.plots.map((p,i)=>{
        const v=plots[i];
        return spot(p,'plot:'+i,'菜地 '+(i+1),'plot'+(v&&!v.sec?' ripe':''),v?v.sec?v.sec+' 秒':'收获':'＋ 种菜');
      }).join('')+
      spots.decor.map((p,i)=>spot(p,'deco:'+i,'装饰位 '+(i+1),'deco',decor[i]?'布置':'＋')).join('')+
      friends.map((id,i)=>{
        const name=StarSave.pets[id].name,level=levels[id]??save.petLevel(id);
        return spot(positions[i],'pat:'+id,'摸摸'+name+' Lv.'+level+(id===pet?'，出战中':''),
          'pet'+(id===pet?' leader':''),name+'<small> Lv.'+level+'</small>');
      }).join('')+
      '<div class="home-bottom pantry">'+icon('bond')+'<span><em>开局</em>同心 +'+save.cozy*5+'</span>'+inventory+'</div>';
  }
  window.StarGarden={markup};
})();
