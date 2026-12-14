'use strict';
// 晨光群岛精灵。按动作相位生成小画布，逐像素补轮廓，翻转、受击和眩晕在显示时合成。
(() => {
  const legacy=window.StarCreatures.draw,frames=new Map();
  const {sin,cos,round:R,PI}=Math,TAU=PI*2;
  const ink='#251833',snow='#fffbee',shine='#fff',gold='#ffcb48',sun='#fff59c',bronze='#bf5837';
  const aqua='#6bfafa',coral='#fa668a',pink='#ffcaba',mint='#8fffd1';
  const honey=['#8a333e','#dd702f',gold,sun],tide=['#271e6d','#3753bc','#329ee3','#70f6ff'];
  const pearl=['#5b5694','#ae9fe0','#ddedff',shine],bud=['#962657','#ec4675','#ff96a3','#fff4d7'];
  const leaf=['#214356','#138779','#60d389','#dbff9b'];
  let g,buf=null;
  const colors=new Map();
  function pixelColor(c){
    let v=colors.get(c);
    if(v===undefined){
      const s=c.length===4?c[1]+c[1]+c[2]+c[2]+c[3]+c[3]:c.slice(1);
      const n=parseInt(s,16);
      v=new Uint32Array(new Uint8Array([(n>>16)&255,(n>>8)&255,n&255,255]).buffer)[0];
      colors.set(c,v);
    }
    return v;
  }
  const box=(c,x,y,w=1,h=1)=>{
    if(buf){
      const col=pixelColor(c);
      let x0=R(x)+buf.ox,y0=R(y)+buf.oy,x1=x0+R(w),y1=y0+R(h);
      if(x0<0)x0=0;if(y0<0)y0=0;if(x1>buf.w)x1=buf.w;if(y1>buf.h)y1=buf.h;
      if(x0>=x1||y0>=y1)return;
      for(let yy=y0;yy<y1;yy++)buf.data.fill(col,yy*buf.w+x0,yy*buf.w+x1);
      return;
    }
    g.fillStyle=c;g.fillRect(R(x),R(y),w,h);
  };
  function oval(c,x,y,w,h=w){
    for(let j=-h;j<=h;j++){
      const dx=Math.floor((w+.4)*Math.sqrt(1-(j/(h+.3))**2));
      box(c,x-dx,y+j,2*dx+1);
    }
  }
  function bead(p,x,y,w,h=w){
    oval(ink,x,y,w,h);
    for(let k=0;k<4;k++){
      const rx=R((w-1)*[1,.91,.74,.43][k]),ry=R((h-1)*[1,.86,.66,.34][k]);
      oval(p[k],x-(w-1-rx)*.55,y-(h-1-ry)*.85,rx,ry);
    }
  }
  function line(c,...xy){
    for(let i=2;i<xy.length;i+=2){
      const x=xy[i-2],y=xy[i-1],a=xy[i]-x,b=xy[i+1]-y;
      const n=Math.ceil(Math.max(1,Math.abs(a),Math.abs(b)));
      for(let j=0;j<=n;j++)box(c,x+a*j/n,y+b*j/n);
    }
  }
  function poly(c,...xy){
    xy=xy.map(R);
    const ys=xy.filter((_,i)=>i%2);
    for(let y=Math.min(...ys);y<Math.max(...ys);y++){
      const xx=[];
      for(let i=0,k=xy.length-2;i<xy.length;k=i,i+=2){
        const a=xy[i+1],b=xy[k+1];
        if((a>y)!==(b>y))xx.push(R(xy[i]+(xy[k]-xy[i])*(y-a)/(b-a)));
      }
      xx.sort((a,b)=>a-b);
      for(let i=1;i<xx.length;i+=2)box(c,xx[i-1],y,1+xx[i]-xx[i-1]);
    }
    line(c,...xy,xy[0],xy[1]);
  }
  function star(x,y,r=2,c=sun){
    box(c,x-r,y,2*r+1);box(c,x,y-r,1,2*r+1);
    if(r>2)oval(c,x,y,1);
    box(shine,x,y);
  }
  function gem(x,y,r,p=tide){
    poly(ink,x,y-r-1,x+r,y,x,y+r+2,x-r,y);
    poly(p[0],x,y-r,x+r-1,y,x,y+r+1,x-r+1,y);
    poly(p[2],x,y-r,x+r-1,y,x,y+1,x-r+1,y);
    poly(p[1],x,y,x+r-1,y,x,y+r-1);
    line(p[3],x-r+2,y,x,y-r+1,x,y-1);
    box(shine,x-1,y);
  }
  function eye(s,x,y,r=2,c=aqua){
    if(s.blink||s.down){line(ink,x-r,y+1,x,y-1,x+r,y+1);return}
    oval(ink,x,y,r,r+1);
    line(s.wind?gold:c,x-r+1,y+r-1,x,y+r,x+r-1,y+r-1);
    oval(shine,x-R(r/3),y-R(r/2),r>=4?1:0);
    if(r>2)box(shine,x+1,y);
  }
  // 羽片沿弯曲的中轴收尖，用于鳍、长尾、翅膀和叶子。
  function plume(p,x,y,u,v,w,bend=0){
    const dx=u-x,dy=v-y,n=Math.max(1,Math.hypot(dx,dy)),a=-dy/n,b=dx/n;
    const at=(t,z)=>[x+dx*t+a*z,y+dy*t+b*z];
    const tail=at(.68,bend*.8);
    poly(ink,x,y,...at(.26,bend*.7+w),...at(.57,bend+w*.9),u,v,...at(.46,bend-w),...at(.19,bend*.6-w*.8));
    poly(p[0],x,y,...at(.28,bend*.7+w-1),...at(.57,bend+w*.9-1),...at(.96,bend*.12),...at(.46,bend-w+1),...at(.2,bend*.6-w*.8+1));
    poly(p[1],x,y,...at(.32,bend*.8+w-2),...at(.58,bend+w*.6),...at(.91,bend*.2),...at(.43,bend-w+2));
    poly(p[2],...at(.17,bend*.5),...at(.38,bend*.9+w-2),...at(.56,bend+w*.5),...at(.9,bend*.23),...tail);
    line(p[3],...at(.12,bend*.38),...at(.48,bend),...tail,...at(.85,bend*.4));
  }
  function blossom(x,y,r){
    for(let i=0;i<5;i++)oval(coral,x+cos(i*TAU/5)*r,y+sin(i*TAU/5)*r,r);
    for(let i=0;i<5;i++)oval(pink,x+cos(i*TAU/5)*r,y+sin(i*TAU/5)*r-1,r-1);
    oval(gold,x,y,1);box(snow,x,y);
  }
  function jelly(s){
    const {q,wind}=s;
    for(let k=-2;k<=2;k++){
      const x=k*5,y=13+(k%2===0?4:0),d=R(sin(q+k)*3);
      const pts=[x,1,x+d,9,x-d,y-3,x+1,y];
      line('#642784',...pts);line(k%2?pink:aqua,...pts.map((v,i)=>i%2?v:v+1));
      oval(coral,x+1,y,1);box(shine,x+1,y);
    }
    const y=-3+R(sin(q)*1.5);
    bead(['#4d318c','#8a55d9','#f180dd','#ffcbea'],0,y,14+wind,11);
    for(let i=-2;i<=2;i++)bead(pearl,i*6,y+6+Number(i%2===0),4,3);
    for(const x of [-5,4])eye(s,x,y+1);
    star(-8,y-6,2);gem(0,y-7,3);
    if(wind)bead(tide,-14,y+10,2+wind);
  }
  function crab(s){
    const {q,wind}=s;
    for(const d of [-1,1])for(let i=0;i<3;i++){
      const y=13-i*3+sin(q*2+i)*2;
      poly(ink,d*6,4,d*(12+i*2),y-5,d*(14+i*2),y+1,d*10,y-1);
      line(coral,d*7,5,d*(12+i*2),y-4,d*(13+i*2),y);
    }
    const red=['#98213f','#e33748','#ff7947','#ffcf74'];
    bead(red,0,2,13,9);oval(pink,-1,6,7,3);
    for(const d of [-1,1]){
      const y=-6+sin(q+d);
      bead(honey,d*6,y,4);eye(s,d*6,y);
      const x=d*15,z=1+d*3-wind*3;
      bead(red,x,z,6,7);
      poly(ink,x-5,z-3,x-6,z-11,x,z-7,x+5,z-10,x+4,z-3);
      poly('#ff633d',x-4,z-2,x-5,z-9,x,z-4,x+4,z-8,x+3,z-3);
      star(x-2,z-2,1);
    }
    gem(0,1,4,honey);
  }
  function bee(s){
    const {q,wind}=s;
    for(const d of [-1,1]){
      plume(pearl,2,-3,13*d,-15+sin(q*3)*5,6,-3*d);
      plume(pearl,4,1,20*d,2+sin(q*3)*4,4,-2*d);
    }
    poly(ink,6,0,20,10,8,9);line(gold,9,4,17,8);
    bead(honey,2,2,12,10);
    for(let i=0;i<3;i++)line('#752739',7+i,-4,6+i,3,2+i,9);
    bead(honey,-5,-1,10,9);
    for(const x of [-10,-2])eye(s,x,0,2);
    blossom(-6,-10,2);gem(-5,8,3+wind,honey);
  }
  function vine(s){
    const {q,wind}=s;
    for(let i=-1;i<=1;i++)line(leaf[i+1],i,14,i+4,8,i,1);
    for(const d of [-1,1]){
      plume(leaf,0,14,d*16,8,5,d*2);
      for(let i=0;i<3;i++)line(leaf[i],i,2,d*11+i,7,d*17+i,-2+sin(q)*4,d*17+i,-7-wind*3);
      gem(d*17,-7-wind*3+sin(q)*4,3,bud);
    }
    for(let i=0;i<7;i++){
      const a=q*.2+TAU*i/7;
      bead(bud,9*cos(a),9*sin(a)-4,6,6);
    }
    bead(honey,0,-4,8,8);
    for(const x of [-4,3])eye(s,x,-3,2);
    star(0,-10,2);
  }
  function cloudling(s){
    const {q,wind}=s;
    for(const d of [-1,1]){
      for(let i=2;i>=0;i--)plume(pearl,d*6,0,d*(21-i*3),-8+sin(q)*6+i*6,4,d*2);
      bead(pearl,d*7,7,5);
    }
    bead(pearl,0,0,11,12);
    oval(ink,0,-1,9,7);oval('#463c75',0,0,8,5);
    for(const x of [-4,3]){oval(wind?gold:aqua,x,0,1,s.down?0:3);box(shine,x,-1)}
    for(let k=-1;k<=1;k++)bead(pearl,k*7,-9-Math.abs(k-1),5);
    gem(0,-10,4,honey);star(0,10,2+wind);
  }
  function sentinel(s){
    const {q,wind}=s;
    const ring=(a)=>[R(cos(a)*20),R(sin(a)*6+cos(a)*5)];
    function arc(start){
      for(let i=0;i<44;i++){
        const a=start+PI*i/44,[x,y]=ring(a);
        oval(bronze,x,y,1);box(sun,x,y);
      }
      for(let i=0;i<2;i++)gem(...ring(start+(q%PI+i*PI/2)%PI),3,tide);
    }
    arc(PI);
    for(const d of [-1,1]){
      plume(honey,3*d,-3,d*15,-16,4,d*2);
      plume(pearl,2*d,1,d*9,15,5,-2*d);
    }
    bead(tide,0,0,12,12);oval(ink,0,-1,9,7);
    for(const d of [-1,1])poly(s.down?pink:sun,d*2,-2,d*8,-5,d*5,0,d*3,0);
    gem(0,-10,5,honey);gem(0,9,5,bud);arc(0);
    if(wind)star(0,-9,wind+1);
  }

  function whale(s){
    const {q,hot,wind}=s,tail=R(sin(q)*8);
    const sea=hot?['#25185c','#5336af','#a354ef','#ff98e6']:tide;
    const belly=hot?['#7760cc','#ce99ea','#ffe0e2','#fffacf']:pearl;
    // 分叉尾鳍、长尾柄以及远侧鳍都在躯干背后。
    plume(sea,36,-11+tail,16,-39+tail,9,-6);
    plume(sea,34,-10+tail,55,-31+tail,9,-4);
    poly(ink,-3,-19,15,-13,24,-8,34,-16+tail,39,-14+tail,37,1+tail,26,15,12,21,-12,23);
    poly(sea[0],-3,-18,15,-12,24,-7,35,-15+tail,38,-13+tail,36,1+tail,25,14,12,20,-11,22);
    poly(sea[1],0,-16,23,-5,35,-12+tail,33,0+tail,24,11,5,14);
    line(sea[3],16,-10,24,-7,34,-13+tail);
    poly(belly[1],7,18,25,9,36,-2+tail,30,10,16,18,6,20);
    plume(sea,-22,7,-34,34+tail*.5,9,-2);
    // 绣着星图的背甲和窄条鲸腹。
    bead(sea,-16,0,36,25);
    oval(belly[0],-20,11,29,14);
    oval(belly[1],-20,10,29,13);
    oval(belly[2],-20,9,28,12);
    oval(belly[3],-26,8,22,9);
    for(let i=0;i<6;i++)line(belly[1],-43+i*5,11,-37+i*6,16,-33+i*7,19+sin(i*.8)*3);
    oval(sea[1],-18,-5,31,15);
    oval(sea[2],-22,-9,26,12);
    oval(sea[3],-25,-15,17,5);
    line(shine,-44,-12,-39,-16,-29,-19,-22,-19);
    for(let i=0;i<5;i++)line(sea[3],-13+i*4,-6,-10+i*4,-4,-7+i*4,-6);
    line(ink,-49,5,-43,9,-36,10,-29,8);
    if(wind){oval(ink,-40,10,7,3);oval(coral,-40,11,5,1)}
    eye(s,-31,0,5,hot?gold:aqua);line(ink,-36,-4,-32,-6,-24,-7);
    line(pink,-30,7,-23,6);line(coral,-28,8,-24,7);
    plume(sea,-4,6,19+wind*3,36+tail*.6,11,5);
    line(gold,-7,8,-4,14,5,16,11,12);gem(1,14,4,honey);
    const stars=[[-20,-10],[-11,-14],[0,-8],[8,-10],[15,-3],[23,-1],[30,-6+tail]];
    line(hot?gold:aqua,...stars.flat());
    stars.forEach(([x,y],i)=>star(x,y,i%3===0?3:1));
    for(let i=0;i<32;i++)box(i%2?shine:sea[3],-16+i*23%32,-9+i*13%14);
    poly(ink,-29,-19,-36,-32,-25,-27,-20,-39,-15,-26,-5,-31,-10,-18);
    poly(gold,-28,-20,-34,-30,-24,-25,-20,-36,-15,-24,-7,-29,-11,-19);
    poly(bronze,-26,-20,-29,-26,-24,-23,-20,-31,-16,-22,-11,-25,-12,-20);
    gem(-20,-23,6,hot?bud:tide);
    if(!s.down){
      for(let i=0;i<6;i++){
        const a=TAU*i/6+q;
        if(hot)star(cos(a)*48,sin(a)*32,3,coral);
        else if(i<3)bead(tide,42+i*6,-10-sin(a)*7,2+i);
      }
    }
    star(-21,-24,wind+1);
  }
  function stag(s){
    const {q,hot,wind}=s,w=sin(q)*3;
    const fur=hot?['#693762','#ce5773','#ff9473','#ffdf99']:['#7b3545','#ce683b','#fda752','#fff7aa'];
    const coat=hot?['#47275c','#9464b4','#f9b6d8','#ffead9']:['#985061','#ebaaa3','#ffe5ba','#fffaf1'];
    // 远近四肢交替屈伸，蹄尖由肩胛和踝部的相位共同决定。
    function legs(side){
      for(const d of [-1,1]){
        const x=d*17+side*4,k=x+(d>0?7:-4)+w*side,j=23+side*d*3;
        const h=k-7+side*w*1.5,y=36+sin(q+side*d)*3;
        for(const [col,r] of [[ink,5],[side<0?fur[1]:coat[2],4]]){
          poly(col,x-r,8,x+r,8,k+r-2,j,h+r-3,y,h-r+3,y,k-r+2,j);
        }
        line(gold,k-2,j,k+2,j);
        poly(ink,h-2,y-3,h+2,y-3,h+1,y+2,h-6,y+2);
        line(gold,h-3,y,h+1,y);
      }
    }
    legs(-1);
    for(let i=2;i>=0;i--)plume(i===1?bud:coat,20,6,43+i*4,-20+i*8+w,7,-5);
    bead(fur,4,5,28,15);
    oval(coat[2],1,10,20,8);oval(coat[3],-3,11,14,5);
    oval(fur[2],5,2,23,9);
    legs(1);
    oval(fur[2],-14,7,7,9);oval(fur[2],21,6,9,10);
    for(let j=0;j<2;j++)for(let i=0;i<4;i++)star(i*6+6+j*3,j*6-2+sin(i),j===i?2:1,snow);
    plume(coat,-8,14,-25,-13,13,-3);
    // 系在颈侧的飘带和露珠。
    for(let i=0;i<2;i++)plume(bud,-14,0,24+i*8,-14-i*6+w,4,5);
    line(bronze,-27,-1,-23,5,-14,9,-6,0);line(gold,-27,0,-23,6,-14,10,-6,1);
    gem(-18,10,6,leaf);blossom(-10,0,3);
    const y=-10+w*.55+(s.down?6:0);
    for(const d of [-1,1]){
      const x=-18+d*7;
      const main=[x,y-7,x+5*d,y-18,x+16*d,y-24,x+22*d,y-34];
      const forks=[main,[x+5*d,y-18,x+2*d,y-26,x+4*d,y-34],[x+13*d,y-22,x+17*d,y-17,x+24*d,y-21],[x+15*d,y-23,x+13*d,y-32]];
      for(const [c,r] of [[ink,3],[bronze,2],[gold,1],[sun,0]])for(const a of forks){
        for(let i=2;i<a.length;i+=2)for(let j=0;j<=12;j++)oval(c,a[i-2]+(a[i]-a[i-2])*j/12,a[i-1]+(a[i+1]-a[i-1])*j/12,r);
      }
      for(const [u,v] of [[4,-31],[15,-24],[23,-22]])blossom(x+u*d,y+v,2);
      gem(x+17*d,y-12,3,leaf);
      if(!s.down)star(x+22*d,y-34,2+wind);
    }
    plume(fur,-10,y,11,y-16,8,0);plume(bud,-9,y,8,y-14,4,0);
    bead(fur,-20,y,17,14);
    oval(coat[2],-28,y+6,13,8);oval(coat[3],-32,y+6,9,6);
    oval(ink,-39,y+4,3,2);box(shine,-40,y+3);
    line(bronze,-39,y+9,-34,y+10,-30,y+8);
    eye(s,-20,y+1,4,leaf[2]);line(ink,-25,y-2,-20,y-4,-12,y-5,-16,y-3);
    line(coral,-16,y+7,-11,y+6);
    plume(coat,-18,y-10,-30,y-1,5,-3);gem(-26,y-7,4,leaf);
    blossom(-6,y-8,3);
    if(hot)for(let i=0;i<9;i++)star(49*cos(q+i*2.1),36*sin(q+i*2.1),i%2?2:1);
  }
  function phoenix(s){
    const {q,hot,wind}=s,f=sin(q)*7+(s.down?12:0)-wind*2;
    const fire=hot?['#ae1843','#ff5535','#ffc03d','#fffeca']:['#83184c','#df2843','#ff692b','#ffbe44'];
    const crest=hot?['#cf4f38','#ffad34','#fff788',shine]:honey;
    const blue=hot?bud:tide;
    if(!s.down)for(let i=0;i<160;i++){
      const a=i*TAU/160+q,x=cos(a)*38,y=sin(a)*33-3;
      oval(bronze,x,y,1);box(sun,x,y);
      if(!(i%20))star(x,y,hot?4:2);
    }
    for(let i=-3;i<=3;i++){
      const x=i*11+sin(q+i)*4,y=45-Math.abs(i)*5+cos(q+i)*2;
      plume(i%2?fire:crest,2,9,x,y,6,-5);
      if(!(i%2))gem(x,y-5,3,blue);
    }
    for(const d of [-1,1]){
      for(let i=5;i>=0;i--){
        const x=56-i*3,y=-39+i*10+f;
        plume(i%2?fire:crest,d*8,4,d*x,y,8,-10*d);
        line(sun,d*(x-6),y+2,d*(x-2),y+1);
      }
      for(let i=3;i>=0;i--)plume(hot?crest:fire,d*8,6,d*(36-i*3),-28+i*10+f*.7,7,-5*d);
      for(let i=2;i>=0;i--)plume(crest,d*6,8,d*(24-i*2),-18+i*9,6,-2*d);
      gem(26*d,-7+f*.5,5,blue);
    }
    bead(fire,0,6,15,18);
    for(let i=0;i<3;i++)for(const d of [-1,1])plume(crest,d*11,i*5-7,0,i*5+11,5,d*3);
    gem(0,12,7,blue);star(-2,10,2+wind);
    for(let i=0;i<3;i++)plume(i===1?fire:crest,-5,-13,6+i*9,-37+i*5+sin(q+i)*4,6,-5);
    bead(crest,-6,-9,14,13);
    poly(ink,-18,-12,-28,-6,-22,0,-9,-6);poly(gold,-17,-11,-26,-6,-22,-2,-10,-6);
    line(sun,-18,-10,-25,-6);line(bronze,-24,-4,-16,-6);
    for(let i=0;i<3;i++)plume(i===1?crest:fire,-3,-9,16-i,-15+i*8,5,i-2);
    eye(s,-10,-9,4,aqua);poly(ink,-16,-13,-2,-16,-6,-12,-12,-11);
    line(snow,-17,-14,-10,-16,-4,-16);gem(-13,-19,4,blue);
    if(hot)for(let i=0;i<8;i++)star(cos(q+i*PI/4)*51,sin(q+i*PI/4)*38,2);
  }
  const paint={whale,stag,phoenix,jelly,crab,bee,vine,cloudling,sentinel};
  function frame(kind,size,s){
    const h=size===48?48:104;
    const cv=document.createElement('canvas');cv.width=size;cv.height=h;
    const ctx=cv.getContext('2d');
    const pic=ctx.createImageData(size,h);
    const data=pic.data,u32=new Uint32Array(data.buffer);
    buf={w:size,h,data:u32,ox:size>>1,oy:h>>1};
    paint[kind](s);
    buf=null;
    const copy=u32.slice();
    const rimCol=pixelColor(s.hot?(kind==='whale'?'#4aecff':'#ffc23e'):'#201530');
    for(let y=1;y<h-1;y++){
      const row=y*size;
      for(let i=row+1;i<row+size-1;i++){
        if(!copy[i]&&(copy[i+1]||copy[i-1]||copy[i-size]||copy[i+size]))u32[i]=rimCol;
      }
    }
    if(s.down){
      for(let i=0;i<data.length;i+=4){
        if(!data[i+3])continue;
        const avg=(data[i]+data[i+1]+data[i+2])/3;
        data[i]=data[i]*.33+avg*.67;data[i+1]=data[i+1]*.33+avg*.67;data[i+2]=data[i+2]*.33+avg*.67;
      }
    }
    ctx.putImageData(pic,0,0);return cv;
  }
  const legacyPrewarm=window.StarCreatures.prewarm;
  function warmKind(kind,f){
    if(!Object.hasOwn(paint,kind))return legacyPrewarm?.(kind,f);
    const big=['whale','stag','phoenix'].includes(kind),n=big?16:12;
    const idx=f%n,q=idx*TAU/n;
    const key=[kind,idx,0,0,0,0].join(':');
    if(!frames.has(key))frames.set(key,frame(kind,big?120:48,{q,hot:false,wind:0,blink:false,down:false}));
  }
  let tint;
  window.StarCreatures.prewarm=warmKind;
  window.StarCreatures.draw=(ctx,o)=>{
    const {kind,x=0,y=0,t=0,dir=-1,wind=0,rage=false,flash=0}=o;
    if(!Object.hasOwn(paint,kind))return legacy(ctx,o);
    const big=['whale','stag','phoenix'].includes(kind),n=big?16:12;
    const f=Math.floor(t*(big?11:15))%n,q=f*TAU/n,down=!!(o.down||o.stun>0);
    const charge=down?0:Math.ceil(Math.min(1,wind)*2),blink=!charge&&!down&&t%3.5>3.35;
    const key=[kind,f,charge,+rage,+down,+blink].join(':');
    if(!frames.has(key))frames.set(key,frame(kind,big?120:48,{q,hot:rage,wind:charge,blink,down}));
    const img=frames.get(key),w=img.width,h=img.height;
    ctx.save();ctx.translate(R(x),R(y));ctx.imageSmoothingEnabled=false;
    if(dir>0)ctx.scale(-1,1);
    if(flash>0){
      if(!tint){const cv=document.createElement('canvas');cv.width=120;cv.height=104;tint=cv.getContext('2d')}
      tint.save();tint.clearRect(0,0,w,h);tint.drawImage(img,0,0);
      tint.globalCompositeOperation='source-atop';tint.globalAlpha=Math.min(1,flash)*.9;
      tint.fillStyle=shine;tint.fillRect(0,0,w,h);tint.restore();
      ctx.drawImage(tint.canvas,0,0,w,h,-w/2,-h/2,w,h);
    }else ctx.drawImage(img,-w/2,-h/2);
    if(down){
      g=ctx;
      for(let i=0;i<3;i++){const a=q+TAU*i/3;star(cos(a)*(big?19:10),(big?-36:-15)+sin(a)*4,3,gold)}
      g=null;
    }
    ctx.restore();
  };
})();

