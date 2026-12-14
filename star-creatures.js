/* 星愿守护战 · 原创像素精灵。所有位置都以躯干中心为原点。
 * 小像素画布按动作帧缓存，边缘通过扫描相邻像素补线，镜像时保持整数坐标。
 */
(() => {
  'use strict';
  const frames=new Map(), twopi=Math.PI*2, round=Math.round;
  const ink='#251931',wine='#582044',amber='#aa5035',gold='#f29431',lemon='#ffdc61',ivory='#fff8ca',white='#fff';
  const colors=new Map();
  let g;
  function pixelColor(c){
    if(!colors.has(c)){
      const s=c.length===4?[...c.slice(1)].map(d=>d+d).join(''):c.slice(1);
      const n=parseInt(s,16);
      const a=new Uint8Array([n>>16,n>>8,n,255]);
      colors.set(c,new Uint32Array(a.buffer)[0]);
    }
    return colors.get(c);
  }
  function canvas(w,h){
    const cv=document.createElement('canvas');cv.width=w;cv.height=h;return cv;
  }
  function dot(c,x,y){
    x=round(x)*g.dir+g.x;y=round(y)+g.y;
    if(x>=0&&x<g.w&&y>=0&&y<g.h)g.data[y*g.w+x]=pixelColor(c);
  }
  function span(c,x1,x2,y){
    let a=round(x1)*g.dir+g.x,b=round(x2)*g.dir+g.x;
    if(a>b)[a,b]=[b,a];
    y=round(y)+g.y;
    if(y<0||y>=g.h)return;
    const i=y*g.w;
    g.data.fill(pixelColor(c),i+Math.max(0,a),i+Math.min(g.w,b+1));
  }
  function part(x,y,dir,draw){
    const {x:ox,y:oy,dir:d}=g;g.x+=round(x)*d;g.y+=round(y);g.dir*=dir;
    draw();g.x=ox;g.y=oy;g.dir=d;
  }
  function line(c,...p){
    for(let i=2;i<p.length;i+=2){
      const x=p[i-2],y=p[i-1],dx=p[i]-x,dy=p[i+1]-y;
      const n=Math.max(1,Math.abs(dx),Math.abs(dy));
      for(let j=0;j<=n;j++)dot(c,x+j*dx/n,y+j*dy/n);
    }
  }
  // 奇偶规则填充多边形，轮廓完全落在整数像素上。
  function poly(c,...p){
    let low=Infinity,high=-Infinity;
    for(let i=1;i<p.length;i+=2){low=Math.min(low,p[i]); high=Math.max(high,p[i])}
    for(let y=low;y<=high;y++){
      let cross=[];
      for(let k=0,j=p.length-2;k<p.length;j=k,k+=2){
        const x0=p[j],y0=p[j+1],x1=p[k],y1=p[k+1];
        if((y0>y)!==(y1>y))cross.push(x0+(x1-x0)*(y-y0)/(y1-y0));
      }
      cross.sort((a,b)=>a-b);
      for(let k=1;k<cross.length;k+=2)span(c,cross[k-1],cross[k],y);
    }
    line(c,...p,p[0],p[1]);
  }
  function oval(c,x,y,w,h=w){
    for(let j=-h;j<=h;j++){
      const r=Math.floor((w+.45)*Math.sqrt(1-(j/(h+.35))**2));
      span(c,x-r,x+r,y+j);
    }
  }
  function spark(x,y,r,c=ivory){
    if(r<1)return;
    line(c,x-r+1,y,x+r-1,y);line(c,x,y-r,x,y+r);
    if(r>2)oval(c,x,y,1);
    dot(white,x,y);
  }
  function gem(x,y,r,tones){
    const [a,b,c,d]=tones;
    poly(ink,x,y-r-2,x+r,y,x,y+r+2,x-r,y);
    poly(a,x,y-r,x+r-1,y,x,y+r+1,x-r+1,y);
    poly(b,x,y-r,x+r-1,y,x,y+r-1,x-r+1,y);
    poly(c,x,y-r,x+r-1,y,x,y+1,x-r+1,y);
    poly(d,x,y-r,x,y-1,x-r+2,y);
    dot(white,x-1,y-1);
  }
  const ruby=['#a31952','#f1396c','#ff7c68','#fff7c6'];
  const ice=['#3b36ab','#0e9ee2','#4cfff9','#f7ffff'];
  function bell(x,y,r,hot){
    oval(ink,x,y,r+1);
    oval(amber,x,y,r);
    oval(gold,x,y-1,r-1);
    oval(lemon,x-1,y-1,r-2);
    line(ink,x-r+1,y+1,x+r-1,y+1);
    oval(wine,x,y+1,1);line(ink,x,y+1,x,y+r);
    spark(x-1,y-2,hot?3:1);
  }
  function flame(x,y,s,shift,a,b,c){
    part(x,y,1,()=>{
      poly(a,0,s, -s,1, -s,-3, -s+2,-1,shift,-s-4, shift+1,-s, s,-2,s,1);
      poly(b,0,s-1, -s+1,0, -1,-2,shift,-s, s-1,-1,s-1,2);
      poly(c,0,s-1, -s+2,1,0,-2, s-2,1);
    });
  }

  function fox({q,wind,hot,down,blink}){
    const umber='#74203b',crimson='#bd2d39',red='#ed4932',fur=hot?'#ff9636':'#ff762d',light=hot?'#ffda5d':'#ffb947';
    const blush='#ed7867',rose='#cd5972',cream='#ffd795',snow='#fff3d0';
    // 尾巴由两条交错的曲线组成。末端以浅色火苗收尖。
    function tail(points,sway){
      const p=points.slice();
      p[1]+=sway;p[3]+=sway;p[5]+=sway;
      poly(ink,...p);
      const mx=p[10],my=p[11];
      const shrink=(a,n)=>a.map((v,i)=>v+round(((i%2?my:mx)-v)*n));
      poly(umber,...shrink(p,.065));
      poly(crimson,...shrink(p,.12));
      poly(red,...shrink(p,.23));
    }
    // 上翘的长尾
    const s=round(Math.sin(q)*3), f=round(Math.cos(q)*3);
    part(13,16,1,()=>{
      tail([10,-55, 20,-46, 23,-36, 23,-22, 17,-10, 2,-3, -5,-1, -6,-16, -1,-37, 7,-44],s);
      poly(fur,10,-52+s,18,-44+s,20,-33,18,-24,9,-14,3,-8,7,-21,4,-21,2,-32,9,-43);
      poly(light,10,-52+s,12,-38,7,-29,7,-35);
      poly(cream,10,-53+s,18,-45+s,21,-37+s,18,-33+s,15,-38+s,13,-29+s,9,-35+s,3,-31+s,4,-38+s,9,-45+s);
      poly(snow,10,-52+s,17,-45+s,15,-46+s,17,-40+s,12,-41+s,10,-37+s,6,-39+s,10,-46+s);
    });
    part(11,16,1,()=>{
      poly(ink,39,-42+f,40,-27+f,36,-14,32,-6,21,2,9,5,-5,0,6,-10,11,-22,20,-29+f,32,-33+f);
      poly(umber,38,-39+f,39,-27+f,34,-12,27,-4,16,2,3,2,6,-9,13,-23,24,-29+f,31,-31+f);
      poly(red,37,-37+f,37,-27+f,33,-14,25,-5,14,-1,5,1,13,-13,9,-12,15,-23,25,-28+f,31,-28+f);
      poly(fur,34,-31+f,31,-18,23,-10,24,-15,16,-8,9,-6,14,-18,19,-24,25,-25+f);
      poly(light,14,-18,19,-24,25,-25+f,24,-23+f);
      poly(cream,38,-39+f,39,-28+f,35,-16+f,30,-17+f,27,-11+f,25,-20+f,21,-18+f,22,-24+f,17,-23+f,23,-28+f,32,-32+f);
      poly(snow,38,-39+f,37,-28+f,34,-22+f,33,-27+f,27,-23+f,28,-26+f,23,-26+f,31,-30+f);
    });
    part(6,17,1,()=>{
      poly(ink,-4,-4,12,-6,22,-11+s,34,-11+s,41,-9+s,47,-12+s,43,-3+s,34,5+s,21,10,7,9,-1,4);
      poly(umber,-2,-4,15,-6,23,-10+s,33,-10+s,41,-8+s,45,-10+s,40,-1+s,28,6,15,9,2,7);
      poly(red,0,-3,15,-5,24,-9+s,34,-9+s,40,-7+s,34,1+s,24,5,10,5);
      poly(fur,2,-3,17,-5,25,-9+s,32,-9+s,33,-3+s,25,-1+s,26,-4+s,17,1,9,0);
      poly(light,18,-5,25,-9+s,32,-9+s,25,-6+s);
      poly(cream,25,-9+s,34,-10+s,41,-8+s,45,-10+s,41,-2+s,34,4+s,28,5+s,30,2+s,25,2+s,29,-3+s,23,-5+s,30,-6+s);
      poly(snow,28,-9+s,36,-9+s,41,-8+s,45,-10+s,40,-4+s,33,0+s,34,-3+s,30,-4+s,32,-6+s);
    });
    part(4,19,1,()=>{
      poly(ink,-2,-3,10,0,19,5,25,11+f,34,13+f,29,18+f,19,20+f,8,18,1,13);
      poly(crimson,-1,-2,12,2,19,7,24,12+f,32,14+f,25,18+f,14,18+f,5,15);
      poly(fur,1,-1,12,3,20,9,24,13+f,26,15+f,15,16+f,9,11,10,14,5,11);
      poly(cream,18,5,24,12+f,32,14+f,26,18+f,18,19+f,15,17+f,17,15+f,12,11,19,12+f);
      poly(snow,20,9,24,12+f,32,14+f,23,16+f,20,15+f,23,14+f);
    });
    if(!down){
      for(const [x,y,z] of [[-46,17,s],[36,-31,f],[49,30,-s]]){
        flame(x,y+z,3+wind,round(z*.5),crimson,light,ivory);
      }
    }
    // 身体和后爪
    oval(ink,-4,16,20,18);oval(umber,-4,16,19,17);oval(red,-5,14,18,16);
    oval(fur,-4,11,16,15);oval(ink,6,26,10,11);oval(crimson,6,26,9,10);
    oval(red,7,24,8,8);oval(fur,8,23,6,6);
    for(const [x,y] of [[-22,33],[3,35]]){
      oval(ink,x,y,7,5);oval(umber,x,y,6,4);oval(cream,x,y-1,5,3);
      oval(snow,x-1,y-1,4,2);line(amber,x-3,y,x-3,y+2);line(amber,x,y,x,y+2);
    }
    poly(ink,-34,4,-28,16,-30,17,-21,26,-22,29,-10,35,1,24,6,17,3,16,12,4);
    poly(rose,-32,6,-24,18,-28,17,-19,25,-20,28,-10,33,1,22,5,17,1,18,10,5);
    poly(cream,-31,6,-21,19,-25,18,-16,25,-17,28,-10,31,-4,24,2,14,0,14,6,5);
    poly(snow,-25,8,-16,19,-17,16,-9,27,-6,20,-4,21,0,13,-1,12,4,6);
    // 红绳悬铃
    poly(ink,-31,5,-28,12,-14,17,-3,16,6,11,9,4);
    poly('#c11b48',-30,6,-26,11,-14,15,-4,14,4,11,7,6);
    line(gold,-24,11,-14,14,-6,13,3,10);
    bell(-13,16,4,!!wind);

    // 媛媛的粉色信封露在爪间
    part(-13,26+round(s/3),1,()=>{
      poly(ink,-14,-4,8,-8,10,6,-12,10);
      poly('#f09097',-13,-3,7,-7,9,5,-11,9);
      poly('#ffe1bb',-12,-3,7,-6,8,3,-10,7);
      line(rose,-11,8,-4,0,0,-1,8,4);
      poly(rose,-13,-3,7,-7,-2,3);
      poly('#fffadf',-13,-3,7,-7,-3,1);
      poly('#ac1b4b',-6,1,-5,-1,-3,0,-1,-2,0,0,-2,4);
      line('#ff4e6e',-5,0,-3,2,-1,-1);dot(white,-4,1);
    });
    for(const [x,y] of [[-28,19],[0,19]]){
      oval(ink,x,y,6,7);oval(crimson,x,y,5,6);oval(fur,x,y-1,4,5);
      oval(cream,x-1,y+4,5,4);oval(snow,x-2,y+3,4,3);line(amber,x-3,y+4,x-3,y+6);
      line(amber,x,y+5,x,y+7);
    }
    // 面颊与双耳
    part(-13-wind,-7+Number(down)*5+round(s/3),1,()=>{
      for(const [x,d] of [[-16,-1],[13,1]]){
        const e=down?9:wind?1:0;
        part(x,0,d,()=>{
          poly(ink,-10,-13,1,-22,11,-32+e,14,-31+e,14,-16,9,0);
          poly(umber,-8,-13,2,-22,11,-31+e,13,-30+e,13,-17,8,0);
          poly(fur,-7,-13,1,-20,11,-30+e,12,-24+e,10,-11,6,-3);
          poly(light,-6,-15,10,-29+e,9,-24+e,3,-16);
          poly(umber,-3,-12,10,-25+e,10,-16,6,-6);
          poly(rose,0,-12,9,-22+e,8,-13,5,-7);
          poly(cream,1,-7,1,-15,4,-12,7,-16,7,-11,10,-12,7,-6);
          if(d>0){line(ink,9,-10,12,-9,14,-11);line(lemon,10,-11,12,-10,14,-12);bell(13,-6,3,false)}
        });
      }
      oval(ink,0,0,23,17);oval(crimson,0,0,22,16);oval(fur,-1,-2,21,14);
      poly(light,-19,-6,-10,-14,-3,-16,6,-15,14,-11,3,-13,-5,-11,-7,-13);
      for(const [x,d] of [[-13,-1],[11,1]]){
        part(x,0,d,()=>{
          poly(ink,6,-8,14,-4,13,-2,18,2,14,4,16,6,10,10,3,12,-1,9);
          poly(rose,6,-7,13,-4,11,-2,16,2,11,4,14,6,8,9,3,11,-1,9);
          poly(fur,4,-7,12,-4,9,-3,14,1,9,2,12,5,4,5);
          poly(cream,0,4,9,0,8,2,16,2,10,4,13,6,3,10,-7,12);
          poly(snow,0,5,9,1,7,4,13,3,8,6,10,7,0,10,-6,9);
        });
      }
      poly(cream,-17,2,-8,6,-3,2,3,5,14,3,16,7,8,13,0,16,-9,14,-15,10);
      poly(snow,-16,4,-9,7,-3,3,3,7,12,4,14,8,5,13,-4,14,-11,11);
      for(const [x,d] of [[-13,-1],[7,1]]){
        part(x,0,d,()=>{
          poly(crimson,-5,-3,1,-5,7,-7,4,-3,1,-2);
          poly(snow,-6,-5,-3,-9,2,-10,4,-9,-3,-7);
          poly(rose,-2,8,5,5,5,7,1,9);
          if(blink||down){line(ink,-3,2,1,1,5,3);line(ink,-3,3,1,2,5,4);return}
          oval(ink,0,1,4,5);poly(ink,-4,-2,1,-4,7,-5,4,-1,3,1);
          oval(hot?'#ee284f':'#b94924',0,2,3,3);oval(ink,-1,0,2,3);
          line(hot?'#ff8a77':lemon,-2,4,1,4,2,3);dot(white,-1,3);
          oval(white,1,-1,1);
        });
      }
      poly(ink,-6,5,0,5,-3,8);line('#a7515a',-4,5,-2,5);
      if(wind&&!down){
        oval(wine,-3,11,3,2);oval(blush,-3,12,2,1);line(white,-5,10,-5,11);line(white,-1,10,-1,11);
      }else line(umber,-7,9,-5,10,-3,9,-1,10,2,8);
      // 霞冠与额纹
      part(-3,-13,1,()=>{
        poly(ink,-10,-9,-5,-6,0,-15,5,-6,10,-9,8,-1,0,2,-8,-1);
        poly(amber,-9,-8,-4,-4,0,-13,4,-4,9,-8,7,-1,0,1,-7,-1);
        poly(lemon,-9,-8,-5,-2,0,-13,5,-2,9,-8,6,-1,0,0,-6,-1);
        line(ivory,-8,-6,-6,-3,-4,-3,0,-12);gem(0,-4,4,ruby);
        poly(crimson,-3,3,0,5,3,3,0,9);dot(ivory,0,6);
      });
    });
  }
  function dragon({q,wind,hot,down,blink}){
    const navy='#253766',shade='#354d9e',blue='#3677d8',sky='#52c1f3',mint='#9cf5ff';
    const silk='#aac4f7',frost='#e7ffff',lilac=hot?'#da8bff':'#7b9af4';
    const flap=round(Math.sin(q)*(down?1:6))+(down?13:0);
    const s=round(3*Math.cos(q));
    function wing(){
      poly(ink,-7,8, 11,-23+flap,26,-37+flap, 24,-32+flap,32,-30+flap,43,-22+flap,48,-11+flap,37,-15+flap,40,-1+flap,29,-7+flap,29,4+flap,20,1+flap,16,7+flap,6,8);
      poly(navy,-6,8, 12,-23+flap,24,-34+flap, 22,-31+flap,31,-29+flap,42,-21+flap,46,-13+flap,35,-17+flap,38,-4+flap,28,-8+flap,28,2+flap,20,0+flap,15,6+flap,6,7);
      poly(shade,1,6,16,-23+flap,26,-28+flap,33,-27+flap,41,-21+flap,45,-14+flap,35,-19+flap,37,-5+flap,27,-11+flap,26,-1+flap,19,-3+flap,14,4+flap);
      poly(blue,2,6,19,-24+flap,30,-27+flap,37,-23+flap,42,-18+flap,32,-22+flap,35,-9+flap,24,-15+flap,25,-4+flap,17,-8+flap,14,2+flap);
      poly(sky,4,2,18,-19+flap,23,-21+flap,23,-9+flap,17,-13+flap);
      poly(lilac,19,-21+flap,31,-26+flap,37,-23+flap,29,-23+flap,34,-13+flap);
      poly(mint,0,5,12,-22+flap,23,-34+flap,21,-29+flap,28,-29+flap,35,-26+flap,28,-27+flap,24,-26+flap,31,-20+flap,23,-23+flap,27,-11+flap,18,-20+flap,19,-14+flap,15,-15+flap,10,0);
      line(white,3,-5,13,-22+flap,23,-33+flap);line(frost,18,-23+flap,24,-26+flap,30,-27+flap);
      gem(20,-24+flap,3,ice);
      spark(33,-17+flap,2);dot(mint,34,-14+flap);dot(mint,20,-9+flap);
      if(hot)line(ivory,36,-24+flap,41,-21+flap,45,-14+flap);
    }
    part(-5,-2,-1,wing);
    // 尾部卷成新月，背棘顺着弧线排列。
    part(7,23+s,1,()=>{
      poly(ink,0,-9,20,-4,31,-7,30,-12,34,-10,41,-18,41,-11,46,-15,44,-5,40,3,31,10,22,12,10,12,0,8);
      poly(shade,1,-7,21,-3,32,-7,31,-10,34,-8,39,-14,39,-8,44,-12,42,-3,36,5,27,10,12,11,2,7);
      poly(blue,4,-6,25,-2,35,-6,38,-11,38,-8,43,-11,39,-2,32,5,20,7,4,5);
      poly(sky,5,-5,24,-1,31,-3,39,-8,37,-4,30,1,22,4,12,1);
      poly(mint,14,10,26,8,35,4,41,-2,38,2,31,8,22,10);
      line(white,17,-2,25,-2,30,-4);
      for(let k=0;k<3;k++){
        const x=10+k*7;
        poly(navy,x-3,-4,x+2,-10,x+3,-3);poly(mint,x-1,-5,x+2,-9,x+1,-4);
      }
      gem(41,-14,5,ice);
      spark(40,-17,3);
    });
    part(4,1,1,wing);
    // 身体、腹甲与爪子
    oval(ink,0,15,20,22);oval(navy,0,15,19,21);
    oval(blue,-1,14,18,20);oval(sky,0,13,16,18);oval(shade,-6,19,14,18);
    oval(silk,-7,19,13,17);oval(frost,-8,18,11,15);
    for(let j=0;j<3;j++)line(silk,-18+j*2,20+j*5,-9,23+j*5,3-j,19+j*5);
    for(const [x,y] of [[-22,32],[11,32]]){
      oval(ink,x+2,y-2,8,9);oval(shade,x+2,y-2,7,8);
      oval(blue,x+2,y-4,6,6);oval(sky,x+3,y-5,5,4);
      for(let k=0;k<3;k++){
        const xx=x-7+k*4;oval(ink,xx,y+3,3,4);oval(silk,xx,y+3,2,3);oval(frost,xx,y+2,2,2);
      }
    }
    // 云朵围脖
    const puffs=[[-27,11,6],[-22,15,6],[-15,16,6],[-7,15,7],[1,13,6],[9,11,7],[15,7,6],[18,2,5]];
    for(const [x,y,r] of puffs)oval(navy,x,y,r+1);
    for(const [x,y,r] of puffs){oval(silk,x,y,r);oval(frost,x,y-2,r-1);oval(white,x-1,y-2,r-3)}
    // 双臂
    for(const [x,y] of [[-30,17],[11,17]]){
      part(x,y+round(s/2),1,()=>{
        oval(ink,0,0,6,6);oval(blue,0,0,5,5);oval(sky,-1,-1,4,4);
        line(ink,-6,0,-1,3,5,3);line(lemon,-6,-1,-1,2,5,2);
        for(let i=-1;i<2;i++){
          oval(navy,i*3-2,5,2,3);oval(frost,i*3-2,5,1,2);
        }
      });
    }
    line(amber,-21,18,-12,22,0,18,4,15);line(lemon,-21,17,-12,21,0,17,4,14);
    bell(-12,24,6,!!wind);
    // 两根向后生长的晶角
    part(-11-wind,-7+round(s/3)+(down?6:0),1,()=>{
      for(const x of [-16,10]){
        part(x,-10,1,()=>{
          poly(ink,-6,1,-3,-10,3,-18,10,-26,9,-19,12,-21,6,-7,6,2);
          poly(blue,-5,0,-2,-10,9,-24,7,-16,10,-19,4,-5,5,1);
          poly(mint,-5,0,-2,-10,8,-23,3,-9,1,-5);
          poly(white,-4,-1,-2,-10,8,-23,1,-10);
          line(navy,-3,-5,2,-2,6,-2);line(lemon,-3,-6,2,-3,6,-3);
          line(shade,-1,-11,4,-9,6,-9);line(frost,-2,-12,3,-10,6,-10);
        });
      }
      poly(ink,8,-8,21,-15,33,-16,28,-10,36,-10,28,-3,34,-2,24,4,29,7,16,9,9,3);
      poly(shade,9,-7,21,-14,31,-15,26,-9,34,-9,26,-2,31,-2,21,4,26,6,15,7);
      poly(lilac,11,-6,23,-13,30,-15,20,-7,33,-9,20,0,30,-2,15,4);
      poly(mint,11,-7,24,-13,29,-14,17,-7,29,-8,16,-1,22,-1,13,5);
      oval(ink,-1,0,23,18);oval(navy,-1,0,22,17);oval(blue,-2,-1,21,16);
      oval(sky,-4,-2,19,14);oval(mint,-7,-6,14,9);
      poly(sky,-20,-5,-11,-13,3,-12,11,-6,12,-1,-4,3,-18,1);
      poly(frost,-17,-9,-12,-17,-6,-16,-4,-21,0,-18,7,-20,5,-14,10,-13,4,-9,-6,-10);
      gem(-5,-12,4,ice);
      for(const [x,d] of [[-17,-1],[3,1]]){
        part(x,0,d,()=>{
          poly(navy,-6,-4,1,-10,9,-11,4,-7,-4,-2);
          poly(white,-6,-6,1,-11,10,-12,3,-9,-3,-5);
          if(blink||down){
            line(navy,-4,1,0,0,4,2);line(ink,-4,2,0,1,4,3);return
          }
          oval(ink,0,0,5,6);poly(ink,-4,-3,5,-6,9,-7,4,0);
          oval(hot?'#d22d88':'#3651bc',0,1,4,5);oval(ink,-1,-1,2,4);
          line(hot?'#ffa67e':mint,-3,4,1,4,3,2);dot(white,-1,3);
          oval(white,1,-2,1);dot(white,2,-3);
        });
      }
      line(mint,13,-1,16,-3);line(mint,12,2,15,0);line(mint,15,3,18,1);
      line('#ee88a7',7,7,12,6);line('#fcafd0',9,8,12,7);
      oval(navy,-11,10,15,8);oval(silk,-11,10,14,7);oval(mint,-12,9,13,6);
      oval(frost,-13,9,12,5);oval(white,-14,8,9,4);
      line(navy,-21,8,-19,9);line(navy,-13,9,-11,8);
      if(wind&&!down){
        oval(ink,-13,14,8,4);oval('#8f3367',-13,14,7,3);oval('#f57998',-13,15,5,2);
        for(const x of [-19,-9])poly(white,x,11,x+2,11,x+1,14);
      }else{
        line(navy,-24,11,-19,13,-9,13,-3,10);
        poly(navy,-10,13,-6,12,-8,16);line(white,-9,13,-7,13);dot(white,-8,14);
      }
      gem(18,8,4,ice);
    });
    if(!down){
      spark(-40,14+s,3,mint);spark(31,11-s,2,mint);spark(46,-23+flap,2,mint);
    }
  }

  function eclipse({q,wind,hot,down,blink}){
    const black='#17132e',dark='#312353',shade='#4a327e',mid='#7040b4',lit='#9a62eb',pearl='#ebc4fc';
    const flare=hot?'#ff476f':'#ff77c8',blue=hot?'#ff9b55':'#5ce9fc';
    const lift=round(4*Math.sin(q))+(down?9:0),s=round(3*Math.cos(q));
    // 金色蚀环
    for(let j=0;j<144;j++){
      const a=j*twopi/144+q/6;
      const x=round(42*Math.cos(a)),y=round(34*Math.sin(a))-5;
      if(!down){
        oval(amber,x,y,1);dot(lemon,x,y);
        if(j%24===0)gem(x,y,4,hot?ruby:ice);
      }
    }
    for(const d of [-1,1]){
      part(0,0,d,()=>{
        // 三对羽翼自下向上展开
        for(let i=2;i>=0;i--){
          const a=lift+13*i;
          const x=54-i*3;
          poly(black,9,-8,24,-12+i*4,x-9,-23+a,x,-32+a,x-1,-18+a,x-4,-12+a,x-11,-5+a,x-9,-3+a,x-16,1+a,x-15,3+a,24,7+a,11,10);
          poly(shade,12,-6,24,-11+i*4,x-9,-21+a,x-1,-29+a,x-2,-18+a,x-6,-12+a,x-13,-5+a,x-11,-3+a,x-19,2+a,24,5+a,13,10);
          poly(mid,18,-4,30,-10+i*5,x-10,-19+a,x-2,-26+a,x-6,-14+a,x-16,-5+a,x-13,-5+a,x-24,2+a,19,7);
          poly(lit,21,-4,32,-10+i*6,x-10,-19+a,x-2,-26+a,x-9,-14+a,x-22,-5+a,x-10,-11+a,x-20,-4+a);
          poly(pearl,x-12,-20+a,x-1,-29+a,x-6,-21+a,x-11,-17+a);
          line(amber,24,-9+i*5,x-11,-20+a,x-2,-27+a);line(lemon,24,-10+i*5,x-11,-21+a,x-2,-28+a);
          line(black,x-4,-13+a,x-11,-7+a,x-19,-3+a);
          if(i!==0)spark(x-12,-11+a,2,blue);
        }
        // 宇宙斗篷
        poly(black,0,0,19,-2,26,18+s,37,24+s,29,26+s,33,31+s,19,30,16,38,-1,29);
        poly(shade,0,1,18,0,22,16+s,33,24+s,25,24+s,30,29+s,18,28,15,35,0,28);
        poly(dark,0,4,15,3,18,15+s,26,23+s,20,21+s,24,27+s,14,24,14,33,0,26);
        line(lit,17,1,21,15+s,26,20+s);line(gold,26,20+s,34,24+s,27,25+s);
        spark(18,20+s,2,ivory);
      });
    }
    // 悬浮的胸甲与星核
    oval(black,0,13,18,20);oval(shade,0,13,17,19);oval(dark,0,14,16,17);
    for(const d of [-1,1])part(0,0,d,()=>{
      poly(black,0,17,14,8,21,10,13,24,4,34,0,39);
      poly(amber,0,18,14,10,19,10,11,25,4,32,0,37);
      poly(lemon,0,19,18,11,11,21,0,36);
      poly(mid,0,21,15,14,6,24,0,33);
      line(white,1,32,14,15);
      // 两只独立的悬浮爪
      part(27+wind,11+s-wind,1,()=>{
        poly(black,-7,-5,-4,-10,6,-9,9,-3,7,5,3,9,2,5,-3,10,-4,4,-8,6);
        poly(mid,-6,-4,-3,-9,5,-8,8,-3,6,4,4,6,3,1,-2,7,-3,1,-7,4);
        poly(lit,-5,-4,-3,-9,5,-8,6,-3,3,1,-4,-2);
        line(lemon,-6,-3,1,-1,7,-4);gem(0,-3,3,ruby);
        line(pearl,-2,5,-2,7);line(pearl,4,4,4,6);
      });
    });
    gem(0,19,8,hot?ruby:ice);spark(-1,18,3+wind,white);
    gem(0,39-s,3,ruby);
    // 深紫色面具
    part(-2,down?0:-7+round(s/3),1,()=>{
      oval(black,0,0,23,20);oval(mid,0,0,22,19);oval(lit,-1,-1,20,18);
      oval(shade,0,1,20,17);oval(dark,0,3,19,15);
      for(const d of [-1,1])part(0,0,d,()=>{
        poly(black,2,-10,14,-11,22,-21,27,-32,29,-18,26,-7,17,1,12,-3);
        poly(amber,4,-9,14,-9,22,-19,27,-29,28,-17,25,-8,17,-1,12,-4);
        poly(gold,7,-8,16,-10,24,-20,27,-27,26,-15,21,-7,17,-3);
        poly(lemon,10,-7,16,-9,26,-24,22,-12,17,-6);
        line(ivory,13,-9,17,-10,23,-18,27,-27);
        poly(black,0,-1,10,-6,24,-7,18,6,7,13,0,15);
        poly(mid,1,4,15,8,23,0,19,9,12,12,13,16,1,14);
        poly(lit,3,8,10,10,17,8,21,4,16,10,12,12);
        line(pearl,4,8,9,10,16,9);
        poly(amber,0,-6,14,-11,25,-10,17,-4,11,-5,0,0);
        poly(lemon,0,-6,13,-10,23,-9,14,-7,8,-6,0,-1);
        line(ivory,2,-6,11,-9,22,-10);
        if(blink||down){line(pearl,4,5,10,3,14,4);return}
        poly('#ac267e',3,0,14,-3,17,-2,13,5,6,7);
        poly(flare,4,0,14,-2,12,4,7,6);
        poly(ivory,5,1,13,-1,11,3,7,4);
        line(white,7,2,11,0);
        dot(flare,16,1);
      });
      poly(black,0,-32,6,-22,13,-24,9,-11,0,-2,-9,-11,-13,-24,-6,-22);
      poly(amber,0,-30,5,-20,12,-23,8,-11,0,-4,-8,-11,-12,-23,-5,-20);
      poly(lemon,0,-28,5,-18,10,-21,7,-12,0,-5,-7,-12,-10,-21,-5,-18);
      poly(dark,0,-24,5,-16,8,-18,6,-13,0,-7,-6,-13,-8,-18,-5,-16);
      gem(0,-14,6,ruby);gem(0,1,3,hot?ruby:ice);
      if(wind)spark(0,-14,3+wind);
      poly(gold,-3,8,0,7,3,8,0,13);line(ivory,-2,8,0,11);
      spark(-14,-13,2);spark(12,-14,1);dot(pearl,16,-11);
    });
    if(!down){
      for(const d of [-1,1]){
        const x=43*d,y=27-s;
        if(wind||hot)gem(x,y,4,hot?ruby:ice);
        else spark(x,y,3,lemon);
      }
    }
  }
  function bat({q,wind,down,blink}){
    const f=round(6*Math.sin(q))+(down?7:0);
    const shadow='#c35666',blush='#ff9f9e';
    for(const d of [-1,1])part(0,0,d,()=>{
      poly(ink,4,-3,11,-7+f,20,-9+f,17,2+f,14,1+f,11,6+f,8,5+f,5,9);
      poly(shadow,5,-3,12,-6+f,19,-8+f,16,1+f,14,0+f,11,5+f,8,4+f,5,8);
      poly(blush,5,-2,12,-6+f,18,-7+f,13,-2+f,11,3+f);
      poly(ivory,5,-2,11,-6+f,19,-8+f,11,1+f);
      line(white,6,-2,12,-6+f,18,-7+f);
      line(amber,13,0+f,17,-4+f);
      poly(ink,1,-4,9,-13,8,-2);
      poly('#904068',3,-4,8,-11,7,-2);line(blush,5,-4,7,-8);
    });
    oval(ink,0,1,9,8);oval('#662955',0,1,8,7);oval('#8f3d65',0,-1,7,5);
    for(const x of [-4,3]){
      oval(ink,x,0,3,3);
      if(down||blink)line(blush,x-2,0,x+1,0);
      else{oval(wind?'#ff6f45':lemon,x,0,1,2);dot(white,x,-1)}
    }
    line(white,-3,4,-2,5);line(white,1,5,2,4);
    poly(ink,-7,6,6,6,6,14,-7,14);
    poly(blush,-6,7,5,7,5,13,-6,13);
    poly(ivory,-6,7,5,7,-1,11);
    line('#ba3355',-6,7,-1,11,5,7);oval('#e42f56',-1,10,1);
  }

  function snow({q,wind,down,blink}){
    const cyan='#83d7f9',sky='#4072bf',blue='#335291',pink='#ff839b';
    const s=round(2*Math.sin(q));
    part(0,0,1,()=>{
      poly(ink,-5,5,8,3,17,4-s,14,8-s,18,10-s,10,12,2,10);
      poly('#d13160',-5,6,8,4,16,5-s,12,8-s,16,10-s,10,11,2,9);
      line(pink,4,7,10,6,15,6-s);
    });
    for(const d of [-1,1])part(0,0,d,()=>{
      oval(ink,6,11,5,4);oval(sky,6,11,4,3);oval(cyan,7,10,3,2);
    });
    oval(ink,0,1,13,12);oval(sky,0,1,12,11);
    oval(cyan,-1,0,11,10);oval('#d2fbff',-2,-1,10,9);oval(white,-3,-1,8,7);
    for(const x of [-6,3]){
      if(blink||down){line(blue,x-2,0,x+2,0);continue}
      oval(ink,x,0,2,3);line(sky,x-1,2,x+1,2);dot(white,x,-1);
      line(pink,x-2,4,x+1,4);
    }
    poly('#b2533e',-5,2,-1,1,0,3,-2,4);line(gold,-4,2,-1,2);
    poly(ink,-11,6,-4,8,4,7,11,4,12,9,5,12,-4,13,-11,11);
    poly('#c62752',-10,7,-4,9,4,8,10,6,11,8,5,11,-4,12,-10,10);
    line('#ff5265',-10,8,-4,10,3,9,10,7);line(pink,-4,10,-4,11);
    for(const d of [-1,1])part(0,s*d,d,()=>{
      oval(ink,13,4,4,4);oval(cyan,13,4,3,3);oval(white,12,3,2,2);
    });
    // 晶莹的雪帽
    poly(ink,-11,-5,-5,-10,-4,-15,3,-13,7,-16,9,-9,12,-4);
    poly(sky,-9,-6,-4,-9,-3,-13,3,-11,6,-14,8,-8,11,-5);
    poly(cyan,-8,-6,-4,-9,-3,-13,2,-10,6,-14,5,-9,8,-6);
    line(white,-8,-6,-4,-9,-3,-13);gem(1,-9,3,ice);spark(1,-10,wind?4:1);
  }

  function wisp({q,wind,down,blink}){
    const shadow='#432454',purple='#7043ac',lilac='#a66fe5';
    const s=round(Math.sin(q)*3);
    for(const d of [-1,1])part(0,0,d,()=>{
      poly(ink,7,-7,13,-2,18,-6+s,16,4+s,12,7+s,7,6);
      poly(purple,8,-6,13,0,17,-4+s,15,3+s,11,6+s,8,5);
      poly(lilac,10,0,13,2,16,-2+s,14,4+s,11,4+s);
      spark(15,1+s,2);
    });
    oval(ink,0,-12,4,5);oval(lemon,0,-12,3,4);oval(shadow,0,-12,2,3);
    line(ink,0,8,s,15);gem(s,15,3,ruby);
    oval(ink,0,0,12,12);oval(shadow,0,0,11,11);oval(purple,-1,-1,10,10);
    oval(lilac,-2,-1,9,9);oval(ink,0,0,9,8);oval(shadow,0,0,8,7);
    for(const x of [-4,3]){
      if(blink||down){line(lemon,x-2,1,x+2,1);continue}
      oval(wind?'#ff5470':'#ff9049',x,0,2,4);oval(ivory,x,-1,1,2);dot(white,x,-2);
    }
    for(const d of [-1,1])part(0,0,d,()=>{
      line(amber,0,11,6,10,8,7);line(lemon,0,10,6,9,7,7);
      poly(ink,0,-14,8,-10,14,-10,10,-5,0,-6);
      poly(amber,0,-13,8,-9,12,-9,9,-6,0,-7);
      line(lemon,0,-12,8,-8,11,-8);line(ivory,0,-11,5,-9);
    });
    gem(0,-9,3,ruby);
    if(wind)spark(0,-11,3);
  }
  const painters={bat,snow,wisp,fox,dragon,eclipse};
  const accents={bat:'#ff7859',fox:'#ff7b27',snow:'#5adfff',dragon:'#5adfff',eclipse:'#db6bff',wisp:'#db6bff'};
  function makeFrame(kind,isBoss,state){
    const w=isBoss?120:48,h=isBoss?104:48;
    const cv=canvas(w,h),ctx=cv.getContext('2d');
    const image=ctx.createImageData(w,h);
    const data=new Uint32Array(image.data.buffer);
    g={w,h,data,x:w/2,y:h/2,dir:1};
    painters[kind](state);
    // 不覆盖精灵内部，外轮廓在二阶段亮起。
    const rim=pixelColor(state.hot?accents[kind]:ink),base=data.slice();
    for(let y=1;y<h-1;y++)for(let i=y*w+1;i<(y+1)*w-1;i++){
      if(!base[i]&&(base[i-1]||base[i+1]||base[i+w]||base[i-w]))data[i]=rim;
    }
    if(state.down){
      for(let i=0;i<image.data.length;i+=4){
        if(!image.data[i+3])continue;
        const grey=(image.data[i]*2+image.data[i+1]*3+image.data[i+2])/6;
        for(let j=0;j<3;j++)image.data[i+j]=image.data[i+j]*.35+grey*.65;
      }
    }
    ctx.putImageData(image,0,0);g=null;
    return cv;
  }
  let buffer;
  function draw(ctx,{kind,x=0,y=0,t=0,dir=-1,wind=0,flash=0,rage=false,down=false}){
    if(!Object.hasOwn(painters,kind))return;
    const boss=kind==='fox'||kind==='dragon'||kind==='eclipse';
    const count=boss?16:12;
    const frame=Math.floor(t*(boss?11:16))%count;
    const q=frame*twopi/count;
    const charge=down||wind<=0?0:Math.ceil(Math.min(1,wind)*2);
    const blink=!down&&!charge&&t%3.62>3.48;
    const key=[kind,frame,charge,+rage,+down,+blink].join(':');
    let sprite=frames.get(key);
    if(!sprite){
      sprite=makeFrame(kind,boss,{q,wind:charge,hot:rage,down,blink});
      frames.set(key,sprite);
    }
    ctx.save();
    ctx.translate(round(x),round(y));ctx.imageSmoothingEnabled=false;
    if(dir>0)ctx.scale(-1,1);
    const w=sprite.width,h=sprite.height;
    if(flash>0){
      if(!buffer)buffer=canvas(120,104).getContext('2d');
      buffer.globalCompositeOperation='source-over';buffer.globalAlpha=1;
      buffer.clearRect(0,0,w,h);buffer.drawImage(sprite,0,0);
      buffer.globalCompositeOperation='source-atop';buffer.globalAlpha=Math.min(1,flash)*.9;
      buffer.fillStyle=white;buffer.fillRect(0,0,w,h);
      ctx.drawImage(buffer.canvas,0,0,w,h,-w/2,-h/2,w,h);
    }else ctx.drawImage(sprite,-w/2,-h/2);
    if(down){
      const r=boss?18:9,dy=boss?-37:-15;
      for(let i=0;i<3;i++){
        const a=q+i*twopi/3,dx=round(Math.cos(a)*r),y=dy+round(Math.sin(a)*4);
        ctx.fillStyle=amber;ctx.fillRect(dx-3,y-1,7,3);ctx.fillRect(dx-1,y-4,3,9);
        ctx.fillStyle=lemon;ctx.fillRect(dx-2,y,5,1);ctx.fillRect(dx,y-3,1,7);
        ctx.fillStyle=white;ctx.fillRect(dx,y,1,1);
      }
    }
    ctx.restore();
  }
  function prewarm(kind,f=0){
    if(!Object.hasOwn(painters,kind))return;
    const boss=kind==='fox'||kind==='dragon'||kind==='eclipse';
    const count=boss?16:12,idx=f%count,q=idx*twopi/count;
    const key=[kind,idx,0,0,0,0].join(':');
    if(!frames.has(key))frames.set(key,makeFrame(kind,boss,{q,wind:0,hot:false,down:false,blink:false}));
  }
  window.StarCreatures={draw,prewarm};
})();
