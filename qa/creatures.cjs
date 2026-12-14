const {openBrowser,root}=require('./browser.cjs');
const path=require('node:path');
(async()=>{
  const br=await openBrowser();
  try {
    const p=await br.newPage({viewport:{width:1440,height:1194}});
    p.on('pageerror',e=>console.log('browser error',e)); 
    await p.setContent('<style>body{margin:0}</style><canvas width="1440" height="1194"></canvas>');
    await p.addScriptTag({path:path.join(root,'star-creatures.js')});
    console.log(await p.evaluate(()=>{
      const cv=document.querySelector('canvas'),ctx=cv.getContext('2d');
      for(let j=0;j<4;j++){
        const y=j*330;ctx.fillStyle=['#352440','#20163f','#fdbca0','#7263aa'][j];ctx.fillRect(0,y,1440,330);
        for(let i=0;i<4;i++){
          const x=180+i*360;
          ctx.save();ctx.translate(x,y+(j===3?97:165));ctx.scale(j===3?2.5:3,j===3?2.5:3);
          const states=[{t:0},{t:.39,wind:1,rage:true},{t:1.2,down:true},{t:1.71,dir:1}];
          const kind=['fox','dragon','eclipse'][j];
          if(j!==3)StarCreatures.draw(ctx,{kind,...states[i]});
          else ['bat','snow','wisp'].forEach((kind,k)=>StarCreatures.draw(ctx,{kind,x:(k-1)*47,...states[i]}));
          ctx.restore();
        }
      }
      const test=document.createElement('canvas');test.width=120;test.height=104;
      const g=test.getContext('2d',{willReadFrequently:true});
      const results={};
      for(const kind of ['fox','dragon','eclipse','bat','snow','wisp']){
        let minX=120,minY=104,maxX=0,maxY=0;
        const start=performance.now();
        for(let i=0;i<32;i++){
          g.clearRect(0,0,120,104);
          StarCreatures.draw(g,{kind,x:60,y:52,t:i*.091,wind:i>=16?1:0,rage:i>=16});
          const p=g.getImageData(0,0,120,104).data;
          for(let y=0;y<104;y++)for(let x=0;x<120;x++)if(p[(y*120+x)*4+3]){
            minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
          }
        }
        results[kind]=[minX-60,maxX-60,minY-52,maxY-52,(performance.now()-start)/32];
      }
      return results;
    }));
    await p.screenshot({path:path.join(__dirname,'creatures.png')});
  }finally{await br.close()}
})();
