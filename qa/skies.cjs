const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require(require.resolve('playwright-core',{paths:[__dirname,path.resolve(__dirname,'../../qa')]}));
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try{
   const page=await b.newPage({viewport:{width:1280,height:1080}});
   page.on('pageerror',e=>console.error(e));
   const src=['star-skies','star-arenas','star-battle','star-icons','star-creatures','sprites','star-view'];
   const html='<!DOCTYPE html><style>@font-face{font-family:pixel;src:url(assets/pixel.woff2)}body{margin:0;display:flex;flex-wrap:wrap}canvas{image-rendering:pixelated;display:block}</style>'+src.map(x=>'<script src="'+x+'.js"></script>').join('');
   await page.route('**/index.html',route=>route.fulfill({contentType:'text/html;charset=utf-8',body:html}));
   await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
   for(const preview of ['sky','layer','scene']){
     const bench=await page.evaluate(async preview=>{
       await document.fonts.load('12px pixel');
       document.body.replaceChildren();
       const times=[];
       for(let i=0;i<6;i++){
         const cv=document.createElement('canvas');cv.width=640;cv.height=360;
         document.body.append(cv);
         const g=new StarBattle.Battle(i),c=cv.getContext('2d'),t0=performance.now();
         StarSkies.draw(c,i,1);times.push(performance.now()-t0);
         if(preview==='layer')StarArenas.draw(c,i,g.platforms,1);
         if(preview==='scene')new StarView(cv).render(g,1,1/60);
       }
       return times;
     },preview);
     console.log(preview,bench);
     await page.screenshot({path:path.resolve(__dirname,'skies-'+preview+'.png')});
   }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
