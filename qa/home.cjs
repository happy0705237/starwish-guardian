const {root,openBrowser}=require('./browser.cjs');
const path=require('node:path');
(async()=>{
  const b=await openBrowser();
  try{
    const p=await b.newPage({viewport:{width:1280,height:920}});
    await p.setContent('<style>body{margin:0;background:#24274c}canvas{display:block;image-rendering:pixelated;width:1280px}img{margin:8px;image-rendering:pixelated}</style><canvas width="640" height="360"></canvas>');
    for(const file of ['sprites.js','star-home.js']) await p.addScriptTag({path:path.join(root,file)});
    await p.evaluate(()=>{
      window.homes=[
        {plots:['carrot','tomato','pumpkin'].map(crop=>({crop,stage:2})),decor:['swing','fountain','flowers'],pet:'cat'},
        {plots:[null,{crop:'carrot',stage:0},{crop:'tomato',stage:1}],decor:['lamp','tent','statue'],pet:'bunny'},
        {plots:[null,null,null],decor:[null,null,null],pet:'fox'}
      ];
      window.ctx=document.querySelector('canvas').getContext('2d');
      for(const id of ['cat','bunny','fox','carrot','tomato','pumpkin','swing','fountain','flowers','lamp','tent','statue']){
        const img=new Image();img.src=StarHome.icon(id);document.body.append(img);
      }
    });
    for(let i=0;i<3;i++){
      console.log(await p.evaluate(i=>{
        const start=performance.now();for(let j=0;j<180;j++)StarHome.draw(ctx,homes[i],j/30);
        return {elapsed:performance.now()-start,home:i};
      },i));
      await p.screenshot({path:path.join(__dirname,'home'+i+'.png')});
    }
  }finally{await b.close()}
})();
