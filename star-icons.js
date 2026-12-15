// 星愿守护战 · 24 × 24 像素图案。所有部件合成后沿轮廓加一格深色描边。
'use strict';
(() => {
  const palette = {
    '#':'#39213d', d:'#69557e', D:'#a39bbf', W:'#fffef6',
    h:'#732e43', w:'#a74d36', e:'#d3763f', E:'#f6a75c',
    o:'#fd882f', O:'#ffbd39', y:'#ffde55', Y:'#fff59f',
    x:'#982645', r:'#e33850', R:'#ff6767', p:'#ff87af', P:'#ffc4ce', v:'#cc3976',
    j:'#583294', m:'#9554ea', M:'#d890ff', L:'#eed1ff',
    b:'#354397', u:'#4279d8', U:'#82c5ff', c:'#79effc', C:'#dcffff',
    a:'#215476', g:'#13a08f', G:'#54ebb5', k:'#c2ffd1'
  };
  const bitmaps = new Map(), urls = new Map();
  const size = 24;
  function create(id) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    const grid = Array.from({length:size},()=>Array(size).fill(''));
    function dot(x,y,c) {
      if (y>=0 && y<size && x>=0 && x<size && palette[c]) grid[y][x] = c;
    }
    function stamp(x,y,rows) {
      rows.forEach((row,j)=>[...row].forEach((c,i)=>dot(x+i,y+j,c)));
    }
    function mirror(x,y,half) {
      stamp(x,y,half.map(row=>row.padEnd(12-x,'.')+[...row.padEnd(12-x,'.')].reverse().join('')));
    }
    function twinkle(x,y,c='y') {
      stamp(x-1,y-1,['.'+c,c+'W'+c,'.'+c]);
    }
    function star(x,y) {
      stamp(x-4,y-4,[
        '....Y','...YWy','...Yyy','YYWYyyyyO','.YyyyyyO',
        '..yyyyO','..yyyyO','.YyyOyyO','.yO...OO'
      ]);
    }
    function heart(x,y,blue=false) {
      stamp(x-5,y-4,blue ? [
        '.uuu...uuu','uCCcu.ucCCu','uCWUcccccUu','uCUcccccUUu','uUcccccUUub',
        '.uUcccUUub','..uUUUUub','...uUUub','....uub','.....b'
      ] : [
        '.vvv...vvv','vPPpv.vpPPv','vPWppppppRv','vPppppppRRv','vpRppppRRrx',
        '.vpRpRRrrx','..vRRRrrx','...vRrrx','....vrx','.....x'
      ]);
    }
    switch (id) {
      case 'core':
        mirror(4,4,['.......Y','......YO','.....YLM','....YLMm','...YLMmm','..YLMmmj','.OLMmmjj','OMmmmjjj','.OjmMMmm','..OjmMMm','...OjmMM','....OjmM','.....Ojm','......Oj','.......O']);twinkle(9,9,'Y');break;
      case 'dust':
        mirror(4,4,['....Oyyy','....wEEE','.....CCu','.....Ccu','....CCcu','...Ccc..','..Cc....','.Cc....U','.Cc.UUUu','.CUUuccu','.CUucWWc','.UucUGcu','..Uubuub','...Uubbb','....bbbb']);twinkle(17,7,'c');break;
      case 'seal':
        mirror(4,4,['.....YYY','...YYOOy','..YOoxxr','.YOxrrRR','.YOxrRRR','.Yoxrrrr','.Ooxrrrx','..Oowxxx','...OOooo','...rrxxr','..RRrx.r','..Rrx...','.Rrrx...','.rrx....','.rx.....']);star(12,9);break;
      case 'rune':
        mirror(4,4,['....cCCC','...cGUUU','..cGUubb','..GUubbc','.cUubbcc','.GUubccj','.GUuccjb','.GUucjbb','.GUuccjb','.GUubccj','.GUubbcc','..Uubbcc','..uubbcc','...uubbb','....bbbb']);twinkle(12,11,'k');break;
      case 'pact':
        stamp(4,4,['...YYYYYYYYYY','..YWWLLLMMMyO','..YWLLMMMmmYO','..YLLMmmjjjYO','..YLMMmjjjjYO','..YMMmjjjjjYO','..YMmmjjjjjYO','..YmmMjjjjjYO','..YmmmMMjjmYO','..YMmmmMMMmyO','..YLMmmmmmmYO','..YLLLMMMmmYO','..YYYYYYYYYYO','...OOOOOOOOO']);twinkle(14,10);twinkle(16,16,'R');break;
      case 'nova':
        mirror(3,4,['.......yy','.....yYYY','....OYWyy','...OyWYOO','...oyYYOo','..OOyYYOo','..OYYYOOo','.OyYYYOOo','OyyyyyyyO','OYYYYYYYY','..eOOOOOO','.......EE']);twinkle(4,4);twinkle(20,6);break;
      case 'compass':
        for(let i=0;i<100;i++)for(let k=7;k<=9;k++)dot(Math.round(11+k*Math.sin(i)),Math.round(11+k*Math.cos(i)),k===8?'Y':'O');
        for(let i=-6;i<=6;i++)for(let j=-2;j<=2;j++)if(Math.abs(i)+Math.abs(j)*2<7)dot(11+i,11-i+j,i>0?'R':'U');
        twinkle(11,11);break;
      case 'letter':
        mirror(2,5,['wwwwwwwwww','wWYYYYYYYY','wEWWWWWWWW','wYEWWWWWWW','wYYEWWWWWW','wYYYEWWWWW','wYYYYEWWWW','wYYYYYEWWW','wYYYYYWEWW','wYYYYWWWWW','wYYYWWWWWW','wYYWWWWWWW','wOOOOOOOOO','wwwwwwwwww']);
        heart(11,12);break;
      case 'coin':
        mirror(3,2,['.....wwww','...wOYYYY','..wYWWWYy','.wYWWyOOO','.wWYyOeee','wYWyOeOOy','wYyOeOyYY','wYyOeOyyY','wYyOeOoyy','wYyOeOoyy','wYyOeOoyy','wYyOeOoyy','wOyOeOoyy','wOyOeOOOO','wOOyOeeee','.woOyOOOO','.wooOyyyy','..wooOOOO','...wwwooo','.....wwww']);
        twinkle(5,6);break;
      case 'home':
        mirror(2,2,['.........O','........OY','.......OYy','......OYyR','.....OYyRR','....OYyRRR','...OYyRrrr','..OYyRRRRR','.OYyRRrrrr','OYyRRROOOO','ooooooeeee','..wYYYYYYY','..wYYccCYY','..wYYUUuYY','..wYYYYYww','..wYYYYYwE','..wYYOOYwE','..wYYYYYwE','..wwwwwwww']);
        stamp(2,17,['.G','GkG','gggg']);break;
      case 'note':
        stamp(3,2,['.wwwwwwwwwwwwwwww','wWYYYYYYYYYYYYYoow','wYyooooooooooooyOw','wooYYYYYYYYYYYYow','.eWWWYYYYYYYYYyw','.eYYeeeeeeeeYYyw','.eYYYYYYYYYYYYyw','.eYYeeeeeeYYYYyw','.eYYYYYYYYYYYYyw','.eYYeeeeeeeeYYyw','.eYYYYYYYYYYYYyw','.eYYeeeeYYYYYYyw','.eYYYYYYYYYYYYyw','.eYYYYYYYYYYYYyw','wOOOOOOOOOOOOOow','wyyyooooooOOoooo','wwwwwwwwwwwwwwww']);
        stamp(13,14,['.RRRR','RPPppR','RPYYpR','RpyypR','.rrrr','.r.rr','xx..xx']);break;
      case 'star':star(12,12);break;
      case 'lock':
        mirror(5,3,['....DDW','...DWWD','..DWD..','..DWD..','..DWD..','..DWD..','.yyyyyy','YOOOOOO','YOyOOOd','YOyOOOd','YOyOOOO','YOyOOOO','yOOOOOe','yOOOOOe','yOOOOOO','.eeeeee']);
        break;
      case 'pause': for(const x of [5,14])for(let y=4;y<20;y++)stamp(x,y,['WYYYy']);break;
      case 'expand': for(let j=0;j<3;j++)for(let k=0;k<7;k++)for(const x of [3+j,20-j])for(const y of [3+k,20-k]){dot(x,y,'Y');dot(y,x,'Y')}break;
      case 'reset':stamp(3,4,['.....YYYYYYYY','...YYYYYYYYYYYY','Y.YYY........YYY','YYYY..........YYY','YYY............YY','YYYY...........YYY','YYYYY..........YYY','...............YYY','...............YYY','...............YYY','.YY............YY','.YYY..........YYY','..YYYY......YYYY','....YYYYYYYYYYY','......YYYYYY']);break;
      case 'mute':case 'sound':
        stamp(2,4,['........Y','.......YY','......YYY','.....YYYY','YYYYYYYYY','YYYYYYYYY','YYYYYYYYY','YYYYYYYYY','YYYYYYYYY','YYYYYYYYY','YYYYYYYYY','.....YYYY','......YYY','.......YY','........Y']);
        if(id==='sound')stamp(13,5,['...YY','....YY','YY...YY','.YY...Y','..Y...YY','..Y...YY','..Y...YY','..Y...YY','..Y...YY','.YY...Y','YY...YY','....YY','...YY']);
        else stamp(13,8,['RR....RR','.RR..RR','..RRRR','...RR','..RRRR','.RR..RR','RR....RR']);break;
      case 'blade':
        for(let j=0;j<13;j++)stamp(7+j,14-j,['..CW','CWcu','Uub']);
        stamp(16,2,['...CW','..CWc','.CWcU','CWcUu']);
        for(let j=0;j<6;j++)stamp(2+j,19-j,['PmM','vj']);
        for(let j=0;j<9;j++)stamp(3+j,10+j,['YY','Oo']);
        twinkle(4,20);twinkle(7,15,'p');twinkle(10,4,'c');twinkle(18,13);
        break;
      case 'harp':
        for(let i=0;i<5;i++)for(let y=7;y<18;y++)dot(6+i*3,y,i%2?'p':'c');
        stamp(2,3,['.YO..............YO','YYy.....PP......YyyO','YyO....Pppv....YyOO','OYYyOO.Pppv.OOYYyOw','.OYYyyyyPPyyyyyOOw','..Oow..........Ow']);
        for(let i=0;i<8;i++){
          const off=Math.floor(i*i/18);
          stamp(2+off,9+i,['YOo']);stamp(18-off,9+i,['yOw']);
        }
        stamp(5,17,['YyOOOOPpOOOyO','.yYYYyPPyYYO','...OOyyyyOo','.....OyyO']);
        twinkle(12,5);twinkle(12,17,'p');break;
      case 'wand':
        for(let i=0;i<13;i++) stamp(2+i,19-i,[
          '.#'+(i%5<2?'O':'p'),'.'+(i%5<2?'Yy':'PR')+(i%5<2?'o':'v')
        ]);
        stamp(1,18,['.yy','YWyO','yyOo','.Oo']);
        stamp(3,10,[
          '...WW....P','..WCCW..Ppp','.WCUUu#pppR','WCCUu#vppR',
          'WWWu#yO##Pp','...#YO#CWPp','....#CWUCW','......CWUu','......Wu'
        ]);
        stamp(8,1,[
          '.......P','......Ppp','.....Ppppv','....PpWWppv','PPPPpWYYyppppp',
          'PpPWWYYYYYYYppv','.pPYYYYyyyyypv','..pPyyyyyyypv','...ppyyyyOpv',
          '...ppyOOOOpv','..pPyOOyOOpv','..pPppppppppv','..pv.vv.vpppv','..v.......vv'
        ]);
        twinkle(5,5);twinkle(19,17,'p');
        break;
      case 'fan':
        mirror(1,2,[
          '.......wwww','....wwOYYyy','...wYYo#xrr','..wYO#RR#RR','.wYO#pRR#pR',
          '.YO#RRRrr#r','YO#pR#rrR#R','O#RRpR#rRp#','y#rRrr#rRr#','O#rrrroxrrO',
          '.w#xrr#oxrO','..wo#xrxo#O','...wOo##xoO','....w#yO#oO','.....w#yOOO',
          '......w#yOy','.......w#yO','........w#O'
        ]);
        stamp(9,16,['..YY','.YWWy','.yyOo','..oo','..#','..Rr','..rx']);
        twinkle(5,9,'Y');twinkle(18,8,'Y');
        break;
      case 'bell':
        mirror(2,1,[
          '........bu','.......uCW','.......uC#','.bUUu..uC#',
          '.uWCcuuuUU','..ucUbYWWy','..bbuYYYYO','....bUUuub',
          '....uWCccc','...uWCcUUU','...uWcUUUc','...uCcUUcC','..uWCcUUUc',
          '..uCcUUUcc','.uCcUUUcCc','uCWWCCccUU','uCccccUUUU','buuuuuuuuu',
          '.bb#######','.......OYY','.......oOy','........ow'
        ]);
        stamp(7,8,['....C','.C..C..C','..C.C.C','...CCC','..CCWCC','...CCC','..C.C.C']);
        twinkle(3,11,'c');twinkle(20,3,'c');
        break;
      case 'bow':
        // 一对星翼和月牙弓弦。
        for(let i=0;i<=10;i++){
          const x=3+Math.round(i*.42),u=[9,10,12,14,15,16,16,15,14,14,14][i];
          for(const y of [1+i,22-i]){
            for(let p=x;p<=x+1;p++)dot(p,y,p===x?'m':'L');
            if(i<2)for(let p=x+1;p<u;p++)dot(p,y,i?'u':'C');
            for(let j=0;j<4;j++)dot(u+j,y,(i<2?'WYYO':i>7?'yOYw':'CUub')[j]);
          }
        }
        stamp(1,9,['MML..............Y','jMML............YWO','..WYYYYYYYYYYYYYYWWyO',
          '..OoooooouuuuuuuUUcyO','jMML............Uco','MML..............U']);
        stamp(12,9,['..Y','.YLyo','YWMLO','.yMO','..o']);
        twinkle(6,2);twinkle(5,21);twinkle(20,6,'c');
        break;
      case 'twin':{
        const band=(x,y,tones,foreground)=>{
          for(let j=-6;j<=6;j++)for(let i=-7;i<=7;i++){
            const d=(i/7)**2+(j/6)**2;
            if(d>1.14||d<.37||foreground&&(i<0||j<0))continue;
            const id=d>.91?(j<0?1:3):d<.54?(j<0?3:1):i<0&&j<0?0:2;
            dot(x+i,y+j,tones[id]);
          }
        };
        band(8,9,'WPpv');band(15,14,'WCcu');band(8,9,'WPpv',true);
        stamp(3,2,['..y','.YWY','YWMyO','.yyo','..o']);
        stamp(15,15,['..y','.YWY','YWcyO','.yyo','..o']);
        stamp(8,9,['.yy.yy','yYYyYyO','yWYYYYo','.yYYyo','..yyo','...o']);
        twinkle(19,4,'y');twinkle(4,18,'L');
        break;
      }
      case 'scarf':
        stamp(1,2,[
          '......rrrrrrrrr','....rRPPPRRRRRRrr','...rRRrxxxxxxrrrRr','..rRRxx######xxrRRr',
          '..Rrx##......##xrRR','..rx#..........#xRr','..rRRrxxxxxxxxrrRRr','..xRRPPRRRRRRRRRrrx',
          '...xrRRRRppRRRrrrx','..x#xxrrrRRRRrrxx','..rRr#xxxxxxxxx#rrr','..rRr#rr#....#rRRPRrr',
          '.rRRr#Rr#.....#rRRRRRr','.rRpr#Rr#......#xrrrRr','rRRpr#r#........#xrrr',
          'rRRPrrx#.......#rrRr','YOyORrx.......#rRRr','rROOOEr......#yYOr','rRrRrx.......#ROO',
          'r.r.rx........xxx','.....x'
        ]);
        break;
      case 'feather':
        stamp(2,1,[
          '................kGG','..............kkkGGg','............kkWkGGGg','..........kkWkkGGGGg',
          '.........kWWkkGGGGgg','........kWkkkGGGggg','.......kWkkGKGgggg','.....k.kGGGkWg..gg',
          '.....kGkGGkWgGGggg','....kGkGGkWgGgggg','....kGGGkWgGgggg','...kGGGkWggggg',
          '...kGGkWg..gg','...gGkWgGggg','..ggkWgGgga','..gkWgggaa','..kWggga',
          '.YWyO','YWyO','yOo','oo'
        ]);
        stamp(3,13,[
          '..wyyw','.yWYYyo','yYO##Oyo','yY#MW#yO','Oy#mj#yO','oOy##yOo','.oOyyOo','..woow'
        ]);
        twinkle(6,5,'G');twinkle(18,16,'y');
        break;
      case 'pendant':
        mirror(2,1,[
          'YY','Yyo','.oo#','..Oy','..yo#','...#Oy','....yO#','.....#yO',
          '......oyO#','.......oOY','.......#Oy'
        ]);
        stamp(5,8,[
          '.....YyO','....YO#yo','....Oy#Oo','...woyyyow','..yYYMMLyyO','.yYLMmmMMmyO',
          'yYLmmYmmjmmyO','yYLmYYmjjjmyO','yYMmYYjjYjmyO','OyMmYYYYYjmyo','oOmjmYYYjjmOo',
          '.oOmjjjjjmyo','..woyMmMyoO','...woyyyow','.....ooo'
        ]);
        twinkle(4,11,'M');twinkle(19,8,'L');
        break;
      case 'meteor':
        stamp(1,1,[
          '...................OYY','...............OOOYYYO','............OOYYYYYYO','........oOOYYYYYYyOO',
          '......oOYYYYYOooOOO','.....oOYYYOOOOOyyO','.....OYYYYYYyyOOO','....oOYYYyyOOOoo',
          '...rOYYyOOOoooo','..rOYYyOOOooooo','..oYYyOOOooooor','.oOyyOOOooorr','.oOyyOOOOorr',
          'rOyyyyyyOOr','rOyyyyyyOor','rOyyyyyOorr','roOyyyOorr','.roOOOorr','..rrrrrr'
        ]);
        star(6,15);
        stamp(1,1,['.....y','...Oy','..Oyo','.Oyor','OYYr','Yyr','rr']);
        stamp(14,15,['......Y','....Oy','...Oyo','..Oyor','.OYYr','OYYr','yyr','rr']);
        twinkle(12,21);twinkle(21,10,'Y');
        break;
      case 'bloom':
        stamp(3,2,[
          '.......p.pp','......pPpPPp','.....pWPppPpv','.....pPpppppv','..p...vpppRv..pp',
          '.pPpppvpRpRvpPPWp','pPWpppRvRRvpPppppv','vPpppRRPYYpRppppPv','.vpppRPYWWYPRRppv',
          '.vpppRPYYOyPRRppv','..vvvrrPOOPrrvvv','....pprRrrRrrp','...pPpppRrRppPp',
          '...pWppRv.vpppPp','...PppRv...vRppp','...vvv.......vv'
        ]);
        stamp(1,8,[
          '...k..............k','..k................k','.kG................Gk','.GG................GG',
          'kG..................Gk','kG..................Gk','Gg......GG............gG',
          'gkG.....GG........Gkg','.gkGG...kG...G..GGkg','..ggkkGGGkkGGGkkgg','....gggggggggggg',
          '...kkkk.Gggggg.kkk','....gGGGk..kGGGg','.....gggG..Gggg'
        ]);
        twinkle(4,5,'G');twinkle(20,4,'y');
        break;
      case 'freeze':
        stamp(1,1,[
          '........c','...U..U.c.U..U','..Uc...CcC...cU','.UccU...W...UccU','..UCCc..C..cCCU',
          '...UCCc.C.cCCU','.U...UCCCccU...U','..CC..CWWWc..CC','ccCCWWWWWWWWWCCcc',
          '..CC..CWWWc..CC','.U...UCCCccU...U','...UCCc.C.cCCU','..UCCc..C..cCCU',
          '.UccU...W...UccU','..Uc...CcC...cU','...U..U.c.U..U','........c'
        ]);
        stamp(10,10,[
          '....yyyO','..yYYWWyOo','.yYUUuuUUOo','.YUCWWWWCUo','yYUWW#WWWUOo','YyUWW#WWWUOo',
          'yyuWW##WWuOo','OyUWWWW#WUoo','.OUCWWWWCUo','.oOUUuuUUOo','..oOyYYyOo','....oooo'
        ]);
        twinkle(19,4,'c');twinkle(4,19,'U');
        break;
      case 'reflect':
        mirror(3,1,[
          '........Y','......YYW','..YYYYWyo','YYWyyOoob','YOoobbUcc','YoobUcccC',
          'yobUccCcU','yobUcCcUU','yobUcCUUU','yobUcUUuu','OobUUUuuu','OobUUuuuu',
          '.yobUuuuu','.yobUuuub','..OobUubb','..OobUubb','...OobUub','....OobUb',
          '.....Oobb','......Ooo','.......Oo','........O'
        ]);
        stamp(7,5,['....CC','....CW','...CWWC','...CWWC','..CWWWWC','CWWWWWWWWC',
          '..CWWWWC','...CWWC','...CWWC','....CC','....CC']);
        twinkle(3,3,'c');twinkle(20,17,'y');twinkle(3,19,'Y');
        break;
      case 'bond':
        stamp(2,2,[
          '.......OyyyyOOO','....OyyYWWWWYYyO','...YWWyo....oOyyO','..YYo.........oYyO',
          '.YYo...........oYyO','YYo.............oYyO','Yo...............oYO',
          'yo...............oYO','o..................O'
        ]);
        heart(16,10,true);heart(7,12);
        stamp(2,11,[
          'y..................Y','yo................yY','YO...............OYy','yYo.............oYyO',
          '.yYo...........oYyO','..yYo........oYyyO','...YYyoo...oYYyO','....OYYWWWWYyO','......OOyyyOO'
        ]);
        twinkle(17,18);twinkle(4,6,'Y');
        break;
      case 'bag':
        mirror(1,1,[
          '........www','.......wEYY','.......we##','....wweeEEe','...wEEEyEEE','..wEEYEEEEE',
          '..eEEEeeeee','..wEeeeeeee','..weeeeeeww','..hwweewwOy','.wwh#wwwoYY','wEEw#####OY',
          'wEewhEew#wo','weew#Eew###','hwwh#EEwwww','weew#EwwEEE','weew#ewEYEE','hwwh#eweeee',
          '.hhw#eweeee','...hhwwwwww','.....hhhhhh'
        ]);
        star(11,11);
        stamp(5,16,['.YYy','YOoo','ooo#']);stamp(16,16,['.YYy','YOoo','ooo#']);
        break;
      case 'crown':
        mirror(1,3,[
          '..........Y','.........YW','.........yY','..Y....rr.O','.YyO.rRRPry','..Oo#rRRroy',
          '...yoxrroyY','YY.yOOooyyY','YyoOYYYyyYY','.oyYYyyYYyO','.OYYYyOoOoj',
          '..yoOuhuOYj','..OOOupuOOo','...yyOOOOOO','...YO######','...yYYYYYYY','...OOyOyOyO','....wwwwwww'
        ]);
        stamp(9,11,['..OO','.OrrO','OrPpRO','OrRRrO','.OrrO','..OO']);
        twinkle(5,5);twinkle(18,5);
        break;
      case 'cross':
        for (const dir of [1,-1]) {
          const place = (x,y,c)=>dot(dir===1?x:23-x,y,c);
          for (let i=0;i<=19;i++) {
            const colors = i<=13?'#uUCW#':i===14?'#oyY#':dir===1?'#xrR#':'#buU#';
            for (let j=0;j<colors.length;j++) {
              const x=1+i+Math.ceil((j-2)/2), y=1+i-Math.floor((j-2)/2);
              if (x>0&&y>0) place(x,y,colors[j]);
            }
          }
          for (let i=0;i<9;i++) {
            const x=11+i, y=19-i;
            place(x,y-1,'#');place(x-1,y-1,'#');
            place(x,y,'Y');place(x+1,y,'O');place(x+1,y+1,'o');place(x+2,y+1,'#');
          }
          for(let y=19;y<23;y++) for(let x=19;x<23;x++)
            if (x+y!==38&&x+y!==44) place(x,y,x+y<41?'Y':'o');
        }
        break;
      case 'route':
        stamp(1,5,[
          '....EEE.........EEEEE','..EEYYYYEEE...EEYYYYY','EEYYYYYYYYYEEEYYYYYYY',
          'YYYYYYYEYYYYYYEYYYYYY','YYYYGGYEYYYYYYEYYGGGY','YYYGggGEYYYYYYEYGGGGY',
          'YYGGggYEYYYYYYEYYGGGY','YYYYYYYEYYYYYYEYYYYYY','YYYhhYYEYYYYhhEYYYYYY',
          'YYYYYYYEYYYhYYEhhYYYY','YGGYYhYEYYhYYYEYYhYYY','GGGGYYYEYYYYYYEYYYYYY',
          'YGGGYYhEYhYYYYEYYYhYY','YYYYYYYEYYYYYYEYGGGGY','YYYYYYYEhYYYYYEGGGGGY',
          'YYYYEEEEEYYYYYEYYGYYY','YYEE....EEEYYYEEEEEYY','EE.........EEEE....EE'
        ]);
        stamp(11,1,[
          'Yrrr','yRPPRRRrrr','wRRRrrrRRRr','wrrrxrrrRr','wxxx...xr','w','w','w','w','w'
        ]);
        stamp(4,10,['r..r','.rr','.rr','r..r']);
        break;
      case 'spark':
        mirror(1,2,[
          '..........Y','..........Y','.........YW','.........YY','........YYY','........YYy',
          'WWWW....YYy','WCCCWW.YYyy','WCCCCu#YYyy','.uUUU#YYyyy','.WCC#YYyyyy','..u#yYYYYyy',
          '..WCu#OyYyy','...uUU#oOyy','....WC#OOyy','.....U..OOy','.........Oy','.........Oo',
          '..........o'
        ]);
        stamp(3,7,[
          '.......YWy','......YWWy','.....YWYYy','...YYWYYYyyOOO','YYWYYYYYYyyyOOOO',
          '...OOYYyyyOoo','.....Oyyyyo','......OyyO','.......Oy'
        ]);
        twinkle(5,4,'y');twinkle(19,18,'O');
        break;
      default:throw new Error('Unknown star icon: '+id);
    }
    for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
      let c=grid[y][x];
      if(!c && (grid[y-1]?.[x] || grid[y+1]?.[x] || grid[y][x-1] || grid[y][x+1])) c='#';
      if(c){ctx.fillStyle=palette[c];ctx.fillRect(x,y,1,1)}
    }
    return canvas;
  }
  function bitmap(id) {
    if (!bitmaps.has(id)) bitmaps.set(id,create(id));
    return bitmaps.get(id);
  }
  function icon(id) {
    if (!urls.has(id)) urls.set(id,bitmap(id).toDataURL());
    return urls.get(id);
  }
  function draw(ctx,id,x,y,size=24) {
    const image=bitmap(id);
    ctx.save();
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(image,Math.round(x-size/2),Math.round(y-size/2),size,size);
    ctx.restore();
  }
  window.StarIcons={icon,draw};
})();
