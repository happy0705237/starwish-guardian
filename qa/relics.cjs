const {openBrowser,root}=require('./browser.cjs');
const path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
  const browser=await openBrowser();
  try {
    const p=await browser.newPage({viewport:{width:1200,height:738}});
    await p.setContent('<style>body{margin:0}canvas{display:block}</style><canvas width="1200" height="738"></canvas>');
    await p.addScriptTag({path:path.join(root,'star-icons.js')});
    const problems=await p.evaluate(async()=>{
      const ctx=document.querySelector('canvas').getContext('2d'),issues=[];
      const ids='wand fan bell scarf feather pendant meteor bloom freeze bond bag crown cross route spark'.split(' ');
      for (let i=0;i<ids.length;i++) {
        const id=ids[i], x=i%5*240, y=Math.floor(i/5)*246;
        const source=StarIcons.icon(id), image=new Image();
        image.src=source; await image.decode();
        if(!source.startsWith('data:image/png;base64,') || source!==StarIcons.icon(id) || image.width!==24 || image.height!==24)issues.push(id+' png');
        ctx.fillStyle='#272346';ctx.fillRect(x,y,240,185);
        ctx.fillStyle='#fff3d6';ctx.fillRect(x,y+185,240,61);
        StarIcons.draw(ctx,id,x+120,y+91,144);
        ctx.fillStyle='#fff';ctx.textAlign='center';ctx.font='14px monospace';ctx.fillText(id,x+120,y+179);
        for (const [j,s] of [18,20,22,24,32,48].entries()) StarIcons.draw(ctx,id,x+18+[0,30,62,95,134,186][j],y+215,s);
        const original=ctx.getImageData(x+101,y+203,24,24).data;
        ctx.drawImage(image,x+101,y+203);
        if(original.some((v,i)=>v!==ctx.getImageData(x+101,y+203,24,24).data[i]))issues.push(id+' draw');
      }
      return issues;
    });
    await p.screenshot({path:path.join(__dirname,'relics.png')});
    assert.deepEqual(problems,[]);
    console.log('15 icons, 24px transparent PNG and canvas previews verified');
  }finally{await browser.close()}
})();
