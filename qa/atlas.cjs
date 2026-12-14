const {openBrowser,root}=require('./browser.cjs');
const path=require('node:path');
(async()=>{
  const br=await openBrowser();
  try{
    const p=await br.newPage({viewport:{width:1280,height:720}});
    p.on('pageerror',e=>console.error(e));
    await p.setContent('<style>body{margin:0}canvas{image-rendering:pixelated;width:1280px}</style><canvas width="640" height="360"></canvas>');
    await p.addScriptTag({path:path.join(root,'star-map.js')});
    console.log(await p.evaluate(()=>{
      const ctx=document.querySelector('canvas').getContext('2d');
      const intro=performance.now();StarMap.draw(ctx,0);const warm=performance.now();
      for(let i=0;i<70;i++)StarMap.draw(ctx,i/60);
      return [warm-intro,(performance.now()-warm)/70];
    }));
    await p.screenshot({path:path.join(__dirname,'atlas.png')});
    await p.evaluate(()=>{
      const g=document.querySelector('canvas').getContext('2d');
      const points=[[77,238],[168,153],[261,217],[361,134],[451,226],[559,142]];
      g.strokeStyle='#421532';g.lineWidth=3;g.setLineDash([6,4]);g.beginPath();points.forEach(([x,y])=>g.lineTo(x,y));g.stroke();
      g.setLineDash([]);g.fillStyle='#ffe26e';g.textAlign='center';
      points.forEach(([x,y],i)=>{g.beginPath();g.arc(x,y,12,0,2*Math.PI);g.fill();g.stroke();g.save();g.fillStyle='#341332';g.font='bold 16px sans-serif';g.fillText(i+1,x,y+5);g.restore()});
    });
    await p.screenshot({path:path.join(__dirname,'atlas-route.png')});
  }finally{await br.close()}
})();
